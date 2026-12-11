'use strict';
/**
 * The Tapestries pages' server reads answer from the graph: their own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0113-tapestries-pages-read-the-graph.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.test-plan.md
 *
 * Stack-free. Each route case runs the real handlers of src/api/concept-graph/index.js in a child
 * (test/helpers/conceptGraphRoutesChild.js) whose Neo4j driver answers from a graph state through the cypher engine. The
 * child's TAPESTRY_FIRMWARE_DIR is an empty folder: the files module throws there, so a read of the firmware's files fails
 * the case. The states:
 *   SEEDED_ONLY   seed-firmware alone on an empty graph (seedFirmwareFixtures.seededState): 41 headers labelled
 *                 ListHeader, ConceptHeader and TapestryNode, none NostrEvent, and the installed-firmware list
 *   SEEDED        today's install, then seed-firmware over it (seededOverTodayState)
 *   TODAY         today's install alone: the 41 headers and no list
 *   KERNEL_ONLY   installedFirmwareGraph.seedFirmware over an empty graph with no list: the reader's table of slugs
 *                 (KERNEL.slugs, tapestry among them), no json tags
 *   EMPTY         no nodes
 *   LISTED        the same headers with a list that names them
 *   minusTapestry(state)  that state with the tapestry header removed
 *
 *   TR1 to TR5 the headers read (AC1, AC2, AC7); TR6 to TR13 the node-json read (AC4, AC12); TR14 the files of these
 *   reads (AC9, AC10); TR15 the browser check's fixture (AC11); TC1 to TC9 the tapestry concept's address (AC12); NJ1 to
 *   NJ4 src/lib/nodeJson.js with its dependencies injected (AC4, AC9)
 *   Review round 1: TR16 node-json loads the reader first (finding 4, N8); TR17 concept-headers loads no reader (finding
 *   4, H1); TR18 the route builds no address (finding 3, F10); TR19 the OpenAPI limits are the route's (finding 7, D2);
 *   TR20 the edges of the limits (finding 7, N3, N6, N10); TC10 a header with the NostrEvent label alone (finding 7, F6);
 *   TC11 with the graph down the failure still gives the kernel rule's address (finding 1); NJ5 repeats are asked once
 *   (finding 7, J7)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const F = require('../helpers/seedFirmwareFixtures');
const CG = require('../helpers/cypherGraphFake');
const H = require('../helpers/installedFirmwareGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the Tapestries pages\' reads answer from the graph');

const CHILD = path.join(ROOT, 'test/helpers/conceptGraphRoutesChild.js');
const NODE_JSON = path.join(ROOT, 'src/lib/nodeJson.js');
const FIXTURE = path.join(ROOT, 'tests/brainstorm/fixtures/tapestries-seeded.json');
const READERS_TEST = path.join(ROOT, 'test/operations/firmware-files-readers.test.js');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(F.ACTIVE, 'manifest.json'), 'utf8'));
const MANIFEST_SLUGS = MANIFEST.concepts.map((c) => c.slug);
const OTHER = 'ee'.repeat(32);
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => show(a) === show(b);
const header = (slug, ta = TA) => `39998:${ta}:${slug}`;
const cg = (slug, ta = TA) => `39999:${ta}:${slug}-concept-graph`;
const sorted = (xs) => [...xs].sort();

// ── the states ──
const seededOnly = () => F.seededState();
const seeded = () => F.seededOverTodayState();
const today = () => F.todayState();
const kernelOnly = () => H.seedFirmware(F.emptyGraph()).state;
const empty = () => F.emptyGraph();
const listed = () => H.seedFirmware(F.emptyGraph(), { list: { version: '1.0.0' } }).state;
/** That state, with the tapestry header and its relationships gone. */
function minusTapestry(state) {
  const gone = new Set(state.nodes.filter((n) => n.props && n.props.uuid === header('tapestry')).map((n) => n.eid));
  assert(gone.size > 0, 'guard: the state holds a tapestry header to remove');
  return { ...state, nodes: state.nodes.filter((n) => !gone.has(n.eid)), rels: state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to)) };
}

/** A copy of `state` with a node added at `uuid`, with these labels (TapestryNode is added). */
function withNode(state, uuid, labels, props = {}) {
  const s = copy(state);
  if (!Number.isInteger(s.nextEid)) s.nextEid = 1 + Math.max(0, ...s.nodes.map((n) => n.eid), ...s.rels.map((r) => r.eid));
  F.addNode(s, labels, { uuid, name: uuid.split(':').pop(), kind: Number(uuid.split(':')[0]), pubkey: uuid.split(':')[1], ...props });
  return s;
}

/** A copy of `state` with the json tag of the node at `address` set to `value`, a string. */
function withJsonTag(state, address, value) {
  const s = copy(state);
  const node = s.nodes.find((n) => n.props && n.props.uuid === address && !n.labels.includes('NostrEventTag'));
  assert(node, `the state has a node at ${address}`);
  const tags = new Set(s.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => r.to));
  const tag = s.nodes.find((n) => tags.has(n.eid) && n.props && n.props.type === 'json');
  assert(tag, `the node at ${address} has a json tag`);
  tag.props.value = value;
  return s;
}

/**
 * The routes' answers over `state`, in a child. calls: [{ route, params, query }] or route names. opts: noAssistant,
 * failReads, lmdb ([[key, value]] put into the child's store). → { results, registered }.
 */
function routes(state, calls, { noAssistant = false, failReads = false, lmdb = null } = {}) {
  const dir = tmp('tapestries-routes-');
  const stateFile = path.join(dir, 'graph.json');
  CG.writeState(stateFile, { ...copy(state), failures: {}, log: [] });
  const specFile = path.join(dir, 'spec.json');
  const list = calls.map((c) => (typeof c === 'string' ? { route: c } : c));
  fs.writeFileSync(specFile, JSON.stringify({ stateFile, calls: list, failReads, lmdb }));
  const e = S.childEnv(dir, { firmwareFolder: 'empty' });
  if (noAssistant) delete e.TA_PUBKEY;
  const r = spawnSync(process.execPath, [CHILD, specFile], { cwd: ROOT, env: e, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the routes child printed no result (exit ${r.status}): ${String(r.stderr || '').slice(-600)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error, `the routes child failed: ${String(out.error).split('\n').slice(0, 6).join(' | ')}`);
  out.log = CG.readState(stateFile).log || [];
  return out;
}
/** One call's body, asserting status 200. */
function body(state, call, opts) {
  const r = routes(state, [call], opts).results[0];
  assert(r.status === 200, `${show(call)} answers 200; got ${r.status} ${show(r.body).slice(0, 400)}`);
  return r.body;
}
const nodeJson = (uuid) => ({ route: 'node-json', query: { uuid } });
const tapestryConcept = (slug = 'tapestry') => ({ route: 'firmware-concept', params: { slug } });
const handlesOf = (b) => (b.headers || []).map((h) => h.handle);
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o ? o[k] : undefined]));

// ── the headers read (AC2, AC7; Decisions 3 and 6) ──

test('TR1 [AC2]: SEEDED_ONLY, no folder: concept-headers answers one entry per manifest slug, named from its header\'s JSON', async () => {
  const b = body(seededOnly(), 'concept-headers');
  assert(b.success === true && b.count === b.headers.length, `success and count = headers.length; got ${show(pick(b, ['success', 'count']))}`);
  for (const slug of MANIFEST_SLUGS) {
    const hits = b.headers.filter((h) => h.handle === header(slug));
    assert(hits.length === 1, `one entry for ${slug}; got ${hits.length}`);
    const h = hits[0];
    assert(typeof h.name === 'string' && h.name.length > 0, `${slug} has a name; got ${show(h.name)}`);
    const singular = h.json && h.json.conceptHeader && h.json.conceptHeader.oSlugs && h.json.conceptHeader.oSlugs.singular;
    assert(typeof singular === 'string' && singular.length > 0, `${slug}'s json.conceptHeader.oSlugs.singular is a non-empty string; got ${show(singular)}`);
  }
  const dog = b.headers.find((h) => h.handle === header('dog'));
  assert(dog.json.word.slug === 'concept-header-for-the-concept-of-dogs' && dog.json.conceptHeader.oNames.singular === 'dog',
    `dog's word.slug and oNames.singular; got ${show(pick(dog.json.word, ['slug']))} ${show(dog.json.conceptHeader.oNames)}`);
});

test('TR2 [AC7]: TODAY and SEEDED answer the same handles of the assistant\'s, the manifest\'s 41: a list makes no difference', async () => {
  const mine = (b) => sorted(handlesOf(b).filter((h) => h.startsWith(`39998:${TA}:`)));
  const t = mine(body(await today(), 'concept-headers'));
  const s = mine(body(await seeded(), 'concept-headers'));
  assert(same(t, s), `TODAY and SEEDED answer the same handles; TODAY ${t.length}, SEEDED ${s.length}`);
  assert(same(t, sorted(MANIFEST_SLUGS.map((x) => header(x)))), `they are the manifest's 41; got ${t.length}`);
});

test('TR3 [AC7]: KERNEL_ONLY: the headers of the reader\'s table, each with json null', () => {
  const b = body(kernelOnly(), 'concept-headers');
  assert(b.count === H.SLUGS.length, `count ${H.SLUGS.length}; got ${b.count}`);
  assert(same(sorted(handlesOf(b)), sorted(H.SLUGS.map((x) => header(x)))), `the table's handles; got ${show(handlesOf(b))}`);
  assert(b.headers.every((h) => h.json === null), 'every json is null');
});

test('TR4 [AC7]: EMPTY: { success: true, count: 0, headers: [] }', () => {
  const b = body(empty(), 'concept-headers');
  assert(same(b, { success: true, count: 0, headers: [] }), `the empty answer; got ${show(b)}`);
});

test('TR5 [AC1; Decision 3]: SEEDED_ONLY: no firmware mark and no basis; every header own; another author\'s not; with no assistant key none', () => {
  const b = body(seededOnly(), 'concept-headers');
  assert(!('basis' in b), `the body has no basis; got keys ${show(Object.keys(b))}`);
  assert(b.headers.every((h) => !('firmware' in h)), 'no entry has a firmware key');
  assert(b.headers.every((h) => h.own === true), `every entry has own: true; got ${show(b.headers.filter((h) => h.own !== true).map((h) => [h.handle, h.own]).slice(0, 4))}`);
  const withOther = withNode(seededOnly(), header('dog', OTHER), ['ConceptHeader']);
  const o = body(withOther, 'concept-headers');
  const theirs = o.headers.filter((h) => h.handle === header('dog', OTHER));
  assert(theirs.length === 1 && theirs[0].own === false, `the other author's dog has own: false; got ${show(theirs)}`);
  const rest = o.headers.filter((h) => h.handle !== header('dog', OTHER));
  assert(rest.length === 41 && rest.every((h) => h.own === true), `the 41 others own: true; got ${rest.length}, ${show(rest.filter((h) => h.own !== true).map((h) => h.handle))}`);
  const n = body(seededOnly(), 'concept-headers', { noAssistant: true });
  assert(n.headers.length > 0 && n.headers.every((h) => h.own === false), `with no assistant key every entry has own: false; got ${show(n.headers.slice(0, 2).map((h) => h.own))}`);
});

// ── the node-json read (AC4; Decision 4) ──

const graphHolds = (entry, uuid) => entry && entry.json && entry.json.graph && Array.isArray(entry.json.graph.nodes) && entry.json.graph.nodes.some((n) => n && n.uuid === uuid);

test('TR6 [AC4]: SEEDED_ONLY: word\'s and dog\'s concept graphs answer their graph blocks, in the order asked; one the graph lacks answers null', () => {
  const asked = [cg('word'), cg('dog'), cg('no-such-concept')];
  const b = body(seededOnly(), nodeJson(asked));
  assert(b.success === true && b.count === 3 && Array.isArray(b.nodes) && b.nodes.length === 3, `success, count 3, three nodes; got ${show(pick(b, ['success', 'count', 'error']))}`);
  assert(same(b.nodes.map((n) => n.uuid), asked), `the uuids in the order asked; got ${show(b.nodes.map((n) => n.uuid))}`);
  assert(graphHolds(b.nodes[0], header('word')) && graphHolds(b.nodes[1], header('dog')), 'word\'s and dog\'s graph blocks list their headers');
  for (const e of b.nodes.slice(0, 2)) assert(Array.isArray(e.json.graph.relationships) && e.json.graph.relationships.length > 0, `${e.uuid} has relationships`);
  assert(b.nodes[2].json === null, `the third is null; got ${show(b.nodes[2])}`);
});

test('TR7 [AC4]: one uuid as a string; a repeated address answered once, in the order first asked', () => {
  const one = body(seededOnly(), nodeJson(cg('dog')));
  assert(one.count === 1 && one.nodes.length === 1 && one.nodes[0].uuid === cg('dog') && graphHolds(one.nodes[0], header('dog')), `one entry for dog; got ${show(one).slice(0, 300)}`);
  const rep = body(seededOnly(), nodeJson([cg('dog'), cg('word'), cg('dog')]));
  assert(rep.count === 2 && same(rep.nodes.map((n) => n.uuid), [cg('dog'), cg('word')]), `two entries, dog then word; got ${show(rep.nodes && rep.nodes.map((n) => n.uuid))}`);
});

test('TR8 [AC4]: a header\'s address works as a concept graph\'s does, on a node with no NostrEvent label', () => {
  const s = seededOnly();
  const at = F.nodesAt(s, header('dog'));
  assert(at.length === 1 && !at[0].labels.includes('NostrEvent'), `dog's header has no NostrEvent label; got ${show(at.map((n) => n.labels))}`);
  const b = body(s, nodeJson([header('dog')]));
  const j = b.nodes && b.nodes[0] && b.nodes[0].json;
  assert(j && j.conceptHeader && j.conceptHeader.oNames.singular === 'dog', `dog's header JSON; got ${show(j).slice(0, 300)}`);
});

test('TR9 [AC4]: an lmdb: reference is followed; with its entry missing the answer is null; neither answer holds the text lmdb:', () => {
  const want = { graph: { nodes: [{ slug: 'x', uuid: 'u' }] } };
  const s = withJsonTag(seededOnly(), cg('dog'), 'lmdb:tr9-key');
  const found = routes(s, [nodeJson([cg('dog')])], { lmdb: [['tr9-key', want]] }).results[0];
  assert(found.status === 200 && same(found.body.nodes[0].json, want), `the store's object; got ${show(found).slice(0, 300)}`);
  const missing = routes(s, [nodeJson([cg('dog')])]).results[0];
  assert(missing.status === 200 && missing.body.nodes[0].json === null, `null with no entry; got ${show(missing).slice(0, 300)}`);
  for (const r of [found, missing]) assert(!JSON.stringify(r.body).includes('lmdb:'), `no lmdb: in ${show(r.body).slice(0, 200)}`);
});

test('TR10 [AC4]: a json tag that isn\'t a JSON object answers null, with status 200', () => {
  for (const value of ['not json', '[1,2]', '"text"']) {
    const r = routes(withJsonTag(seededOnly(), cg('dog'), value), [nodeJson([cg('dog')])]).results[0];
    assert(r.status === 200 && r.body.success === true && r.body.nodes[0].json === null, `${value}: null with 200; got ${show(r).slice(0, 300)}`);
  }
});

test('TR11 [AC4]: refusals: no uuid, 51 distinct, the empty string, 513 characters; exactly 50 distinct answers 200 with count 50', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => `39999:${TA}:tr11-${i}`);
  const calls = [
    { route: 'node-json', query: {} },
    nodeJson(many(51)),
    nodeJson(['']),
    nodeJson(['x'.repeat(513)]),
    nodeJson(many(50)),
  ];
  const out = routes(empty(), calls).results;
  out.slice(0, 4).forEach((r, i) => {
    assert(r.status === 400 && r.body && r.body.success === false && typeof r.body.error === 'string' && r.body.error.length > 0,
      `refusal ${i + 1} answers 400 with an error; got ${show(r).slice(0, 300)}`);
  });
  const ok = out[4];
  assert(ok.status === 200 && ok.body.count === 50 && ok.body.nodes.length === 50, `50 distinct answers 200 with count 50; got ${ok.status} ${show(pick(ok.body, ['count', 'error']))}`);
});

test('TR12 [AC4]: with every read failing, node-json and concept-headers answer 500 with success false and an error', async () => {
  const out = routes(await seededOnly(), [nodeJson([cg('dog')]), 'concept-headers'], { failReads: true }).results;
  for (const r of out) {
    assert(r.status === 500 && r.body && r.body.success === false && typeof r.body.error === 'string', `500 with an error; got ${show(r).slice(0, 300)}`);
  }
});

test('TR13 [AC4, AC12]: the file registers node-json, firmware-concept/:slug and the six paths it registers today', () => {
  const { registered } = routes(empty(), []);
  const want = [
    '/api/concept-graph/node-json', '/api/concept-graph/firmware-concept/:slug',
    '/api/concept-graph/summaries', '/api/concept-graph/concept-headers', '/api/concept-graph/node/:handle/neighbors',
    '/api/concept-graph/node/:handle/core-nodes', '/api/concept-graph/node/:handle', '/api/concept-graph/subgraph/:handle',
  ];
  for (const p of want) assert(registered.includes(p), `${p} is registered; got ${show(registered)}`);
});

test('TR20 [AC4; review finding 7, N3, N6, N10]: exactly 512 characters is taken; 51 values of which 50 are distinct are taken; a value that is not a string is refused', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => `39999:${TA}:tr20-${i}`);
  const calls = [
    nodeJson(['x'.repeat(512)]),
    nodeJson([...many(50), many(50)[0]]),
    nodeJson(5),
    nodeJson({ a: 'b' }),
    nodeJson([cg('dog'), 7]),
    nodeJson([['nested']]),
    nodeJson({ length: '3' }),
  ];
  const out = routes(empty(), calls).results;
  assert(out[0].status === 200 && out[0].body.count === 1, `512 characters answers 200 with count 1; got ${out[0].status} ${show(out[0].body).slice(0, 200)}`);
  assert(out[1].status === 200 && out[1].body.count === 50, `51 values, 50 distinct, answers 200 with count 50: the limit counts distinct addresses; got ${out[1].status} ${show(pick(out[1].body, ['count', 'error']))}`);
  out.slice(2).forEach((r, i) => {
    assert(r.status === 400 && r.body && r.body.success === false, `non-string ${i + 1} answers 400; got ${show(r).slice(0, 300)}`);
  });
});

test('TR16 [AC9; review finding 4, N8]: node-json loads the reader first: with HAS_TAG renamed by its element, a node tagged over the new name answers its JSON', () => {
  const s = H.seedFirmware(F.emptyGraph(), { change: { HAS_TAG: { alias: 'TAGGED_AS' } } }).state;
  const at = `39999:${TA}:renamed-tag-graph`;
  const node = F.addNode(s, ['NostrEvent'], { uuid: at, kind: 39999, pubkey: TA, name: 'renamed-tag-graph' });
  const tag = F.addNode(s, ['NostrEventTag'], { type: 'json', value: JSON.stringify({ graph: { nodes: [{ slug: 'renamed' }] } }) });
  tag.labels = tag.labels.filter((l) => l !== 'TapestryNode');
  s.rels.push({ eid: s.nextEid++, type: 'TAGGED_AS', from: node.eid, to: tag.eid, props: {} });
  const b = body(s, nodeJson([at]));
  assert(b.count === 1 && b.nodes[0].json && same(b.nodes[0].json.graph, { nodes: [{ slug: 'renamed' }] }),
    `the node's JSON is read over TAGGED_AS, the name the reader loaded; got ${show(b)}`);
});

test('TR17 [AC1; review finding 4, H1]: concept-headers loads no installed-firmware snapshot: it runs neither the reader\'s list read nor its elements read', () => {
  const out = routes(seededOnly(), ['concept-headers']);
  assert(out.results[0].status === 200, `concept-headers answers 200; got ${show(out.results[0]).slice(0, 200)}`);
  const reads = out.log.filter((e) => e.call === 'read').map((e) => e.query);
  assert(reads.length > 0, 'guard: the log holds the headers read');
  assert(!reads.some((q) => /AS installed\b/.test(q) || /relationshipType/.test(q)), `no read of the reader's; got ${show(reads)}`);
});

test('TR18 [AC12, AC13; review finding 3, F10]: src/api/concept-graph/index.js builds no address: no 39998, no TA_PUBKEY, no assistant key; firmware-concept asks conceptAddress', () => {
  const text = S.stripComments(fs.readFileSync(path.join(ROOT, 'src/api/concept-graph/index.js'), 'utf8'));
  for (const re of [/39998/, /TA_PUBKEY/, /getOwnerAssistantPubkey/, /assistantKeys/]) assert(!re.test(text), `the code matches none of ${re}`);
  const start = text.indexOf('async function handleFirmwareConcept');
  assert(start >= 0, 'the file has handleFirmwareConcept');
  const fn = text.slice(start, text.indexOf('\n}\n', start));
  assert(/installedFirmware\.conceptAddress\(\s*slug\s*\)/.test(fn), `handleFirmwareConcept calls installedFirmware.conceptAddress(slug); got ${fn.slice(0, 600)}`);
});

test('TR19 [AC4; review finding 7, D2]: the OpenAPI document gives node-json\'s limits as the route keeps them: maxItems 50, maxLength 512', () => {
  const yaml = require('js-yaml');
  const doc = yaml.load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  const op = doc.paths['/api/concept-graph/node-json'] && doc.paths['/api/concept-graph/node-json'].get;
  assert(op, 'the document has GET /api/concept-graph/node-json');
  const p = (op.parameters || []).find((x) => x.name === 'uuid');
  assert(p && p.schema, `a uuid parameter with a schema; got ${show(p)}`);
  const sch = p.schema.oneOf ? p.schema.oneOf.find((x) => x.type === 'array') : p.schema;
  assert(sch && sch.maxItems === 50, `maxItems 50; got ${show(p.schema)}`);
  const item = sch.items || {};
  assert(item.maxLength === 512 && item.minLength === 1, `items of 1 to 512 characters; got ${show(item)}`);
  // The route's own limits, read from its code, are the same numbers.
  const code = fs.readFileSync(path.join(ROOT, 'src/api/concept-graph/index.js'), 'utf8');
  assert(/NODE_JSON_MAX = 50;/.test(code) && /ADDRESS_MAX_LENGTH = 512;/.test(code), 'the route keeps 50 and 512');
});

// ── the files of these reads (AC9, AC10; Decisions 9 and 12) ──

test('TR14 [AC9, AC10]: the five files of these reads read none of the firmware\'s files, and none is on the allowed list', () => {
  const files = ['src/api/concept-graph/index.js', 'src/lib/conceptHeaders.js', 'src/lib/conceptCoreNodes.js', 'src/lib/nodeJson.js', 'src/lib/installedFirmware.js'];
  // The allowed list is the LISTED array of the readers suite, read as text; its comments name the reader's file.
  const text0 = fs.readFileSync(READERS_TEST, 'utf8');
  const start = text0.indexOf('const LISTED');
  assert(start >= 0, 'the readers suite has a LISTED array');
  const list = text0.slice(start, text0.indexOf(']);', start));
  for (const f of files) {
    const abs = path.join(ROOT, f);
    assert(fs.existsSync(abs), `${f} exists`);
    const text = fs.readFileSync(abs, 'utf8');
    assert(!/normalize\/firmware['"]/.test(text), `${f} does not require the files module`);
    assert(!/TAPESTRY_FIRMWARE_DIR|\.\.\/firmware\/(active|versions)\b/.test(text), `${f} does not read the firmware's folder`);
    assert(!list.includes(f), `${f} is not on the allowed list`);
  }
});

// ── the browser check's fixture (AC11; Decision 11) ──

/** A deep copy of x with every string equal to `at` made '<at>'. */
function maskAt(x, at) {
  if (!at) return x;
  if (typeof x === 'string') return x === at ? '<at>' : x;
  if (Array.isArray(x)) return x.map((y) => maskAt(y, at));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, maskAt(v, at)]));
  return x;
}

test('TR15 [AC11]: the answers the browser check serves equal tests/brainstorm/fixtures/tapestries-seeded.json (UPDATE_FIXTURES=1 writes it)', () => {
  const s = seededOnly();
  const pair = [cg('word'), cg('dog')];
  const r = routes(s, ['concept-headers', tapestryConcept(), nodeJson(pair), { route: 'core-nodes', params: { handle: header('dog') } }]).results;
  const k = routes(kernelOnly(), ['concept-headers', tapestryConcept()]).results;
  const e = routes(empty(), ['concept-headers', tapestryConcept(), nodeJson(pair)]).results;
  for (const x of [...r, ...k, ...e]) assert(x.status === 200 && x.body && x.body.success === true, `each answers 200 with success; got ${show(x).slice(0, 300)}`);
  // Neo4j down (review finding 2): what the handlers answer when every read fails, status and body.
  const d = routes(s, ['concept-headers', tapestryConcept(), nodeJson(pair)], { failReads: true }).results;
  for (const x of d) assert(x.status === 500 && x.body && x.body.success === false, `with the reads failing each answers 500; got ${show(x).slice(0, 300)}`);
  const list = F.installedGraphJson(s);
  const at = list && list.installedFirmware ? list.installedFirmware.at : null;
  const got = maskAt({
    ta: TA,
    seeded: { conceptHeaders: r[0].body, tapestryConcept: r[1].body, nodeJson: r[2].body, coreNodes: { [header('dog')]: r[3].body } },
    kernel: { conceptHeaders: k[0].body, tapestryConcept: k[1].body },
    empty: { conceptHeaders: e[0].body, tapestryConcept: e[1].body, nodeJson: e[2].body },
    down: { conceptHeaders: d[0], tapestryConcept: d[1], nodeJson: d[2] },
  }, at);
  if (process.env.UPDATE_FIXTURES === '1') {
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, `${JSON.stringify(got, null, 2)}\n`);
    return;
  }
  assert(fs.existsSync(FIXTURE), `${path.relative(ROOT, FIXTURE)} does not exist: run this suite with UPDATE_FIXTURES=1 to write it`);
  const want = maskAt(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')), at);
  assert(same(got, want), `the routes' answers differ from ${path.relative(ROOT, FIXTURE)}: if the change is meant, run this suite with UPDATE_FIXTURES=1 to write it again`);
});

// ── the tapestry concept's address (AC12; Decision 12) ──

const want = (o) => ({ success: true, slug: 'tapestry', ...o });
const installedAt = (basis, address = header('tapestry')) => want({ installed: true, address, basis });
const notInstalled = (basis) => want({ installed: false, address: null, basis });

test('TC1 [AC12]: SEEDED_ONLY: tapestry is installed at the address the list names, basis list', () => {
  const b = body(seededOnly(), tapestryConcept());
  assert(same(b, installedAt('list')), `${show(installedAt('list'))}; got ${show(b)}`);
});

test('TC2 [AC12]: TODAY: installed at the kernel rule\'s address, basis kernel', async () => {
  const b = body(await today(), tapestryConcept());
  assert(same(b, installedAt('kernel')), `${show(installedAt('kernel'))}; got ${show(b)}`);
});

test('TC3 [AC12]: KERNEL_ONLY: installed at the kernel rule\'s address, basis kernel; without its tapestry header, and EMPTY: not installed', () => {
  const k = body(kernelOnly(), tapestryConcept());
  assert(same(k, installedAt('kernel')), `KERNEL_ONLY: ${show(installedAt('kernel'))}; got ${show(k)}`);
  for (const [label, s] of [['KERNEL_ONLY without the tapestry header', minusTapestry(kernelOnly())], ['EMPTY', empty()]]) {
    const b = body(s, tapestryConcept());
    assert(same(b, notInstalled('kernel')), `${label}: ${show(notInstalled('kernel'))}; got ${show(b)}`);
  }
});

test('TC4 [AC12]: LISTED: installed, basis list; LISTED without its tapestry header: not installed, basis list', () => {
  const l = body(listed(), tapestryConcept());
  assert(same(l, installedAt('list')), `LISTED: ${show(installedAt('list'))}; got ${show(l)}`);
  const m = body(minusTapestry(listed()), tapestryConcept());
  assert(same(m, notInstalled('list')), `LISTED without the header: ${show(notInstalled('list'))}; got ${show(m)}`);
});

test('TC5 [AC12]: a node at the tapestry header\'s address that isn\'t a ConceptHeader: not installed', () => {
  const s = withNode(minusTapestry(kernelOnly()), header('tapestry'), ['ListItem']);
  const b = body(s, tapestryConcept());
  assert(b.installed === false && b.address === null, `not installed; got ${show(b)}`);
});

test('TC6 [AC12]: a kernel slug works: word over SEEDED_ONLY is installed at its header', () => {
  const b = body(seededOnly(), tapestryConcept('word'));
  assert(b.success === true && b.slug === 'word' && b.installed === true && b.address === header('word'), `word installed at its header; got ${show(b)}`);
});

test('TC7 [AC12]: dog, which the kernel table doesn\'t name, answers 404 over SEEDED_ONLY and over EMPTY', () => {
  for (const s of [seededOnly(), empty()]) {
    const r = routes(s, [tapestryConcept('dog')]).results[0];
    assert(r.status === 404 && r.body && r.body.success === false && typeof r.body.error === 'string', `404 with an error; got ${show(r)}`);
  }
});

test('TC8 [AC12]: with no assistant key, not installed and address null; with every read failing, 500', () => {
  const n = body(seededOnly(), tapestryConcept(), { noAssistant: true });
  assert(n.success === true && n.installed === false && n.address === null, `not installed with no key; got ${show(n)}`);
  const f = routes(seededOnly(), [tapestryConcept()], { failReads: true }).results[0];
  assert(f.status === 500 && f.body && f.body.success === false, `500 when the reads fail; got ${show(f)}`);
});

test('TC11 [AC12, AC14; review finding 1]: with every read failing, the 500 still gives the kernel rule\'s address from the reader, and with no assistant key none', () => {
  for (const state of [seededOnly(), empty()]) {
    const f = routes(state, [tapestryConcept()], { failReads: true }).results[0];
    assert(f.status === 500 && f.body && f.body.success === false && typeof f.body.error === 'string', `500 with an error; got ${show(f)}`);
    assert(f.body.slug === 'tapestry' && f.body.address === header('tapestry'), `the answer gives slug tapestry and the kernel rule's address, so the directory can still ask the relay; got ${show(f.body)}`);
    assert(!('installed' in f.body) || f.body.installed === null, `whether it is installed is not known; got ${show(f.body.installed)}`);
  }
  // With no assistant key there is nothing to read: not installed, and no address either way.
  const n = routes(seededOnly(), [tapestryConcept()], { failReads: true, noAssistant: true }).results[0];
  assert(n.body && n.body.address === null, `with no assistant key the answer gives no address; got ${show(n)}`);
});

test('TC10 [AC12; review finding 7, F6]: a concept header with the NostrEvent label and no TapestryNode is installed', () => {
  const s = minusTapestry(kernelOnly());
  const node = F.addNode(s, ['NostrEvent', 'ConceptHeader'], { uuid: header('tapestry'), kind: 39998, pubkey: TA, name: 'tapestry' });
  node.labels = node.labels.filter((l) => l !== 'TapestryNode');
  const b = body(s, tapestryConcept());
  assert(same(b, installedAt('kernel')), `installed at the kernel rule's address; got ${show(b)}`);
});

test('TC9 [AC12; Decision 3]: the reader: tapestry is in its table, conceptAddress answers it; ownsHeader', async () => {
  const q = {
    conceptAddress: ['tapestry', 'dog'],
    owns: [header('dog'), header('dog', OTHER), `39999:${TA}:dog`, `39998:${TA}:`, 7],
  };
  const at = (state) => {
    const r = routes(state, [{ route: 'reader', query: q }]).results[0];
    assert(r.status === 200, `the reader answers; got ${show(r)}`);
    return r.body;
  };
  const t = at(await today());
  const o = at(seededOnly());
  const e = at(empty());
  for (const [label, b] of [['TODAY', t], ['SEEDED_ONLY', o], ['EMPTY', e]]) {
    assert(b.slugs.includes('tapestry') && same(sorted(b.slugs), sorted(H.SLUGS)), `${label}: KERNEL.slugs holds tapestry, as the helper's SLUGS do; got ${show(b.slugs)}`);
    assert(b.conceptAddress.tapestry === header('tapestry'), `${label}: conceptAddress('tapestry'); got ${show(b.conceptAddress.tapestry)}`);
    assert(same(b.owns, [true, false, false, false, false]), `${label}: ownsHeader over the five; got ${show(b.owns)}`);
  }
  assert(t.conceptAddress.dog === null, `conceptAddress('dog') over TODAY is null; got ${show(t.conceptAddress.dog)}`);
  assert(t.concepts.length === t.slugs.length && o.concepts.length === 41, `concepts(): the table's over TODAY and 41 over SEEDED_ONLY; got ${t.concepts.length} and ${o.concepts.length}`);
  const n = routes(seededOnly(), [{ route: 'reader', query: q }], { noAssistant: true }).results[0].body;
  assert(same(n.owns, [false, false, false, false, false]), `with no assistant key, ownsHeader is false for all; got ${show(n.owns)}`);
});

// ── the lib, with injected dependencies (AC9; Decision 4) ──

function loadNodeJson() {
  assert(fs.existsSync(NODE_JSON), 'src/lib/nodeJson.js does not exist yet (ADR 0113 Decision 4)');
  delete require.cache[require.resolve(NODE_JSON)];
  const m = require(NODE_JSON);
  assert(typeof m.readNodeJson === 'function' && typeof m.nodeJsonCypher === 'function', `src/lib/nodeJson.js exports readNodeJson and nodeJsonCypher; got ${show(Object.keys(m))}`);
  return m;
}

test('NJ1 [AC9]: readNodeJson writes the relationship name relName gives, and asks once per address', async () => {
  const { readNodeJson } = loadNodeJson();
  const calls = [];
  const asked = [];
  await readNodeJson(['a', 'b'], {
    relName: (slug) => { asked.push(slug); return 'TAGGED_X'; },
    runCypher: async (q, p) => { calls.push({ q, p }); return []; },
    resolveValue: (v) => v,
  });
  assert(calls.length === 2, `two statements; got ${calls.length}`);
  assert(calls.every((c) => c.q.includes('[:TAGGED_X]') && !c.q.includes('HAS_TAG')), `each statement holds [:TAGGED_X] and not HAS_TAG; got ${show(calls.map((c) => c.q))}`);
  assert(same(sorted(calls.map((c) => c.p && c.p.uuid)), ['a', 'b']), `the parameters hold the two addresses as uuid; got ${show(calls.map((c) => c.p))}`);
  assert(asked.includes('HAS_TAG'), `relName was asked for HAS_TAG; got ${show(asked)}`);
});

test('NJ2 [AC9]: nodeJsonCypher(T) matches by address on either label, follows [:T] to the json tag, and returns json', () => {
  const { nodeJsonCypher } = loadNodeJson();
  const q = nodeJsonCypher('T');
  for (const part of ['NostrEvent|TapestryNode', '{uuid: $uuid}', '[:T]', "type: 'json'"]) assert(q.includes(part), `the statement holds ${part}; got ${q}`);
  assert(/AS\s+json\b/.test(q), `it returns the alias json; got ${q}`);
});

test('NJ3 [AC4]: rows become { uuid, json }: inline JSON parsed, no row null, an lmdb: reference resolved', async () => {
  const { readNodeJson } = loadNodeJson();
  const out = await readNodeJson(['a', 'b'], {
    relName: () => 'HAS_TAG',
    runCypher: async (q, p) => (p.uuid === 'a' ? [{ json: '{"graph":{"nodes":[]}}' }] : []),
    resolveValue: (v) => v,
  });
  assert(same(out, [{ uuid: 'a', json: { graph: { nodes: [] } } }, { uuid: 'b', json: null }]), `the two entries; got ${show(out)}`);
  const obj = { graph: { nodes: [{ slug: 'k' }] } };
  const viaStore = await readNodeJson(['c'], {
    relName: () => 'HAS_TAG',
    runCypher: async () => [{ json: 'lmdb:k' }],
    resolveValue: (v) => (v === 'lmdb:k' ? obj : v),
  });
  assert(same(viaStore, [{ uuid: 'c', json: obj }]), `the store's object; got ${show(viaStore)}`);
});

test('NJ5 [AC4; review finding 7, J7]: readNodeJson asks once per distinct address, given repeats, and answers each once', async () => {
  const { readNodeJson } = loadNodeJson();
  const calls = [];
  const out = await readNodeJson(['a', 'b', 'a', 'b', 'a'], {
    relName: () => 'HAS_TAG',
    runCypher: async (q, p) => { calls.push(p.uuid); return []; },
    resolveValue: (v) => v,
  });
  assert(same(calls, ['a', 'b']), `two statements, a then b; got ${show(calls)}`);
  assert(same(out.map((x) => x.uuid), ['a', 'b']), `two entries in the order first asked; got ${show(out)}`);
});

test('NJ4 [AC9]: src/lib/nodeJson.js writes no relationship name and builds no address', () => {
  loadNodeJson();
  const code = S.stripComments(fs.readFileSync(NODE_JSON, 'utf8'));
  for (const re of [/\[:[A-Z_]+\]/, /39998/, /39999/]) assert(!re.test(code), `the code matches none of ${re}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
