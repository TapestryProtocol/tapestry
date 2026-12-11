'use strict';
/**
 * Readiness, install-status and the Firmware Explorer's routes read the installed firmware from the graph: their own
 * suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0096-status-and-explorer-read-the-graph.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.test-plan.md
 *
 * Stack-free. Each case runs the real handlers of src/api/firmware/index.js in a child (test/helpers/firmwareRoutesChild.js)
 * whose Neo4j driver answers from a graph state through the cypher engine. Unless a case says "carried", the child's
 * TAPESTRY_FIRMWARE_DIR is an empty folder: the files module throws there, so a read of the firmware's files fails the
 * case. The states:
 *   SEEDED            today's install, then lifecycle seed-firmware over it (seedFirmwareFixtures.seededOverTodayState):
 *                     41 headers labelled NostrEvent and the installed-firmware list, version 1.0.0
 *   SEEDED_ONLY       seed-firmware alone on an empty graph (seededState): 41 headers labelled TapestryNode, none
 *                     labelled NostrEvent, and the list
 *   TODAY             today's install alone: 41 headers labelled NostrEvent, no list
 *   EMPTY             no nodes
 *   minus(slugs)      SEEDED with those headers removed; unlabelled(slug) SEEDED with that header's NostrEvent label off
 *
 *   RG1 to RG5   install-status (AC1, AC3); RG6 to RG8 manifest (AC4); RG9, RG10 concept (AC5); RG11 versions (AC8);
 *   CV1 to CV3   src/api/firmware/carried.js (AC8, AC10); RG12 the page's fixture (AC9); RD1 to RD6 and a source check of
 *                src/api/firmware/ready.js (AC2)
 *   Review round 1: RG13 the routes registered with the real install module and no folder (finding 3); RG14 to RG17
 *   what the manifest and concept routes answer that RG1 to RG11 left loose (finding 4); RD8 a list that names no header
 *   (finding 2); RD9, RD10 and RD3 re-aimed, the owner's ruling of 2026-12-10: with a list, a header labelled
 *   TapestryNode counts, and with none the NostrEvent label alone does (finding 1)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const F = require('../helpers/seedFirmwareFixtures');
const CG = require('../helpers/cypherGraphFake');
const H = require('../helpers/installedFirmwareGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: readiness, install-status and the Firmware Explorer\'s routes read the graph');

const CHILD = path.join(ROOT, 'test/helpers/firmwareRoutesChild.js');
const CARRIED = path.join(ROOT, 'src/api/firmware/carried.js');
const READY = path.join(ROOT, 'src/api/firmware/ready.js');
const FIXTURE = path.join(ROOT, 'tests/brainstorm/fixtures/firmware-explorer-seeded.json');
const ACTIVE = F.ACTIVE;
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ACTIVE, 'manifest.json'), 'utf8'));
const SLUGS = MANIFEST.concepts.map((c) => c.slug).sort();
const KERNEL = [...H.SLUGS].sort();
// How many slugs the kernel table holds (17 since tapestry joined it); counted from the helper, never a literal.
const K = KERNEL.length;
const KERNEL_TYPES = H.TYPES.map((t) => t.slug);
const OTHER = 'ee'.repeat(32);
const copy = (x) => JSON.parse(JSON.stringify(x));
const headerOf = (slug, ta = TA) => `39998:${ta}:${slug}`;
const same = (a, b) => show(a) === show(b);

// ── the states ──
let SEEDED_P = null;
const seeded = () => { if (!SEEDED_P) SEEDED_P = F.seededOverTodayState(); return SEEDED_P; };
const seededOnly = () => F.seededState();
const today = () => F.todayState();
const empty = () => F.emptyGraph();
const minus = async (slugs) => F.withoutNodes(await seeded(), slugs.map((s) => headerOf(s)));
const unlabelled = async (slug) => F.withoutLabel(await seeded(), headerOf(slug));
/** The list's installedFirmware section in a state. */
const listOf = (state) => { const j = F.installedGraphJson(state); assert(j && j.installedFirmware, 'the state holds the installed-firmware list'); return j.installedFirmware; };

let FW11 = null;
/** firmware/active copied with its manifest's version made 1.1.0, and a 42nd concept, zebra. */
const firmware11 = () => {
  if (!FW11 || !fs.existsSync(FW11)) FW11 = F.copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '1.1.0', concepts: [...m.concepts, { ...m.concepts.find((c) => c.slug === 'dog'), slug: 'zebra' }] }) }, { label: 'firmware-routes-11-' });
  return FW11;
};

/**
 * The routes' answers over `state`, in a child. calls: [{ route, params }] or route names. opts: carried (a firmware
 * folder; left out, an empty one), noAssistant, failReads, env (more variables), carriedFn, realInstall (the real
 * src/firmware/install.js, not the stand-in), lmdb ([[key, value]] put into the child's store). → { results, registered,
 * carried }.
 */
function routes(state, calls, { carried = null, noAssistant = false, failReads = false, env = {}, carriedFn = null, realInstall = false, lmdb = null } = {}) {
  const dir = tmp('firmware-routes-');
  const stateFile = path.join(dir, 'graph.json');
  CG.writeState(stateFile, { ...copy(state), failures: {}, log: [] });
  const specFile = path.join(dir, 'spec.json');
  const list = calls.map((c) => (typeof c === 'string' ? { route: c } : c));
  fs.writeFileSync(specFile, JSON.stringify({ stateFile, calls: list, failReads, carriedFn, realInstall, lmdb }));
  const e = S.childEnv(dir, { firmwareFolder: carried || 'empty' });
  if (noAssistant) delete e.TA_PUBKEY;
  delete e.TAPESTRY_FIRMWARE_ON_BOOT;
  delete e.FIRMWARE_ON_BOOT_MARKER;
  for (const [k, v] of Object.entries(env)) { if (v === null) delete e[k]; else e[k] = v; }
  const r = spawnSync(process.execPath, [CHILD, specFile], { cwd: ROOT, env: e, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the routes child printed no result (exit ${r.status}): ${String(r.stderr || '').slice(-600)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error, `the routes child failed: ${String(out.error).split('\n').slice(0, 6).join(' | ')}`);
  return out;
}
/** One call's body, asserting status 200. */
function body(state, call, opts) {
  const r = routes(state, [call], opts).results[0];
  assert(r.status === 200, `${show(call)} answers 200; got ${r.status} ${show(r.body).slice(0, 400)}`);
  return r.body;
}
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o ? o[k] : undefined]));

/** A copy of `state` with the json tag of the node at `address` set to fn(its JSON, parsed), or to fn's string as is. */
function withJson(state, address, fn) {
  const s = copy(state);
  const node = s.nodes.find((n) => n.props && n.props.uuid === address && !n.labels.includes('NostrEventTag'));
  assert(node, `the state has a node at ${address}`);
  const tags = new Set(s.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => r.to));
  const tag = s.nodes.find((n) => tags.has(n.eid) && n.props && n.props.type === 'json');
  assert(tag, `the node at ${address} has a json tag`);
  const next = fn(JSON.parse(tag.props.value));
  tag.props.value = typeof next === 'string' ? next : JSON.stringify(next);
  return s;
}
/** A copy of `state` with `label` taken off every header of the assistant's (39998:<TA>:*). */
function headersWithout(state, label) {
  const s = copy(state);
  for (const n of s.nodes) if (n.props && String(n.props.uuid || '').startsWith(`39998:${TA}:`) && !n.labels.includes('NostrEventTag')) n.labels = n.labels.filter((l) => l !== label);
  return s;
}

// ── install-status (AC1, AC3) ──

test('RG1 [AC1, AC3, AC7]: SEEDED, no folder: install-status counts the 41 headers the list names, all in the graph, and reports the installed version', async () => {
  const b = body(await seeded(), 'install-status');
  const want = { success: true, installed: true, partial: false, installedCount: 41, totalCount: 41, missing: [], activeVersion: '1.0.0', installedVersion: '1.0.0', carriedVersion: null, basis: 'list' };
  assert(same(pick(b, Object.keys(want)), want), `install-status is ${show(want)}; got ${show(b).slice(0, 600)}`);
  assert(same([...(b.installedSlugs || [])].sort(), SLUGS), `installedSlugs are the 41 slugs; got ${show(b.installedSlugs)}`);
});

test('RG2 [AC1, AC3, AC7]: TODAY (no list): the kernel\'s slugs are counted, basis kernel, no installed version, so activeVersion is null', async () => {
  const b = body(await today(), 'install-status');
  const want = { success: true, installed: true, installedCount: K, totalCount: K, basis: 'kernel', installedVersion: null, carriedVersion: null, activeVersion: null };
  assert(same(pick(b, Object.keys(want)), want), `install-status is ${show(want)}; got ${show(b).slice(0, 600)}`);
  assert(same([...(b.installedSlugs || [])].sort(), KERNEL), `installedSlugs are the kernel's slugs; got ${show(b.installedSlugs)}`);
});

test('RG3 [AC1, AC3]: SEEDED minus dog and word: partial, 39 installed, missing exactly dog and word', async () => {
  const b = body(await minus(['dog', 'word']), 'install-status');
  assert(b.installed === false && b.partial === true && b.installedCount === 39 && b.totalCount === 41, `partial, 39 of 41; got ${show(pick(b, ['installed', 'partial', 'installedCount', 'totalCount']))}`);
  assert(same([...b.missing].sort(), ['dog', 'word']), `missing holds exactly dog and word; got ${show(b.missing)}`);
});

test('RG4 [AC3]: SEEDED, carrying 1.1.0 with a 42nd concept: activeVersion and carriedVersion 1.1.0, installedVersion 1.0.0, and the count is of the installed firmware', async () => {
  const b = body(await seeded(), 'install-status', { carried: firmware11() });
  const want = { activeVersion: '1.1.0', carriedVersion: '1.1.0', installedVersion: '1.0.0', totalCount: 41, missing: [] };
  assert(same(pick(b, Object.keys(want)), want), `install-status is ${show(want)}; got ${show(b).slice(0, 600)}`);
});

test('RG5 [AC1, AC7]: EMPTY: none installed of the kernel\'s slugs; with no assistant key the same; with every read failing, success false and an error', async () => {
  const want = { success: true, installed: false, partial: false, installedCount: 0, totalCount: K, basis: 'kernel' };
  const b = body(empty(), 'install-status');
  assert(same(pick(b, Object.keys(want)), want), `EMPTY: ${show(want)}; got ${show(b).slice(0, 600)}`);
  const n = body(empty(), 'install-status', { noAssistant: true });
  assert(same(pick(n, Object.keys(want)), want), `EMPTY with no assistant key: ${show(want)}; got ${show(n).slice(0, 600)}`);
  const f = body(await seeded(), 'install-status', { failReads: true });
  assert(f.success === false && typeof f.error === 'string' && f.error.length > 0, `failing reads: success false with an error; got ${show(f)}`);
});

// ── manifest (AC4) ──

const WORD_HEADER = JSON.parse(fs.readFileSync(path.join(ACTIVE, 'concepts/word/concept-header.json'), 'utf8')).conceptHeader;
const WORD_WANT = { name: WORD_HEADER.oNames.singular, plural: WORD_HEADER.oNames.plural, pluralSlug: WORD_HEADER.oSlugs.plural, description: WORD_HEADER.description };

function manifestHoldsSeeded(b, state, label) {
  const list = listOf(state);
  assert(b.success === true && b.version === '1.0.0' && b.date === list.at && b.basis === 'list' && same(b.problems, []),
    `${label}: success, version 1.0.0, date the list's at, basis list, no problems; got ${show(pick(b, ['success', 'version', 'date', 'basis', 'problems']))}`);
  assert(Array.isArray(b.concepts) && b.concepts.length === 41, `${label}: 41 concepts; got ${b.concepts && b.concepts.length}`);
  const word = b.concepts.find((c) => c.slug === 'word');
  assert(word && same(pick(word, Object.keys(WORD_WANT)), WORD_WANT), `${label}: word's entry from its header's JSON in the graph is ${show(WORD_WANT)}; got ${show(word)}`);
  assert(b.concepts.every((c) => Array.isArray(c.categories) && c.categories.length === 0), `${label}: every entry has categories []`);
  assert(same(b.categories, []) && same(b.elements, {}) && same(b.enumerations, {}) && same(b.sets, {}), `${label}: categories [], elements, enumerations and sets {}; got ${show(pick(b, ['categories', 'elements', 'enumerations', 'sets']))}`);
}

test('RG6 [AC4, AC7]: SEEDED, no folder: the manifest route answers the installed version and date, and the 41 concepts from their headers\' JSON', async () => {
  const s = await seeded();
  manifestHoldsSeeded(body(s, 'manifest'), s, 'SEEDED');
  // AC7: the same over a graph seed-firmware filled alone.
  const o = seededOnly();
  manifestHoldsSeeded(body(o, 'manifest'), o, 'seed-firmware alone');
});

test('RG7 [AC4]: SEEDED: one relationship type per relationship-type element in the list, each with its name and description from the graph', async () => {
  const s = await seeded();
  const b = body(s, 'manifest');
  const listed = F.installedGraphJson(s).graph.nodes.map((n) => n.slug);
  const elements = listed.filter((a) => { const n = F.nodesAt(s, a)[0]; const j = n ? F.jsonTagOf(s, n) : null; return j && typeof j === 'object' && j.relationshipType; });
  assert(elements.length > 0 && Array.isArray(b.relationshipTypes) && b.relationshipTypes.length === elements.length,
    `one entry per relationship-type element in the list (${elements.length}); got ${b.relationshipTypes && b.relationshipTypes.length}`);
  const file = JSON.parse(fs.readFileSync(path.join(ACTIVE, 'concepts/relationship-type/elements/class-thread-initiation.json'), 'utf8'));
  const want = { slug: 'CLASS_THREAD_INITIATION', alias: 'IS_THE_CONCEPT_FOR', name: file.relationshipType.name, description: file.word.description };
  const got = b.relationshipTypes.find((t) => t.slug === 'CLASS_THREAD_INITIATION');
  assert(got && same(Object.keys(got).sort(), Object.keys(want).sort()) && same(pick(got, Object.keys(want)), want), `CLASS_THREAD_INITIATION is ${show(want)}; got ${show(got)}`);
});

test('RG8 [AC4, AC7]: TODAY: no version or date, basis kernel, the kernel\'s slugs and fourteen; EMPTY: the kernel\'s slugs, each named by its slug; failing reads: success false', async () => {
  const t = body(await today(), 'manifest');
  assert(t.success === true && t.version === null && t.date === null && t.basis === 'kernel' && t.concepts.length === K,
    `TODAY: version and date null, basis kernel, ${K} concepts; got ${show(pick(t, ['success', 'version', 'date', 'basis']))} and ${t.concepts && t.concepts.length}`);
  assert(same(t.relationshipTypes.map((x) => x.slug).sort(), [...KERNEL_TYPES].sort()), `TODAY: the kernel table's fourteen relationship types; got ${show(t.relationshipTypes.map((x) => x.slug))}`);
  const e = body(empty(), 'manifest');
  assert(e.success === true && e.concepts.length === K, `EMPTY: success and ${K} concepts; got ${show(e).slice(0, 300)}`);
  for (const c of e.concepts) {
    assert(c.name === c.slug && c.plural === `${c.slug}s` && c.description === '', `EMPTY: ${c.slug} is named by its slug, plural slug+s, no description; got ${show(c)}`);
  }
  const f = body(await seeded(), 'manifest', { failReads: true });
  assert(f.success === false, `failing reads: success false; got ${show(f).slice(0, 300)}`);
});

// ── concept (AC5) ──

const EIGHT = ['header', 'superset', 'schema', 'primaryProperty', 'properties', 'ptGraph', 'coreGraph', 'conceptGraph'];

test('RG9 [AC5, AC7]: SEEDED, no folder: the concept route finds word\'s header at its address and names it from its JSON in the graph', async () => {
  for (const [label, state] of [['SEEDED', await seeded()], ['seed-firmware alone', seededOnly()]]) {
    const b = body(state, { route: 'concept', params: { slug: 'word' } });
    assert(b.success === true && b.slug === 'word' && b.installed === true && b.name === WORD_WANT.name && b.description === WORD_WANT.description,
      `${label}: success, word, installed, named from the header's JSON; got ${show(pick(b, ['success', 'slug', 'installed', 'name', 'description', 'error']))}`);
    assert(b.nodes && b.nodes.header && b.nodes.header.uuid === headerOf('word'), `${label}: nodes.header is the node at ${headerOf('word')}; got ${show(b.nodes && b.nodes.header && b.nodes.header.uuid)}`);
    assert(same(Object.keys(b.nodes).sort(), [...EIGHT].sort()), `${label}: nodes has the eight keys; got ${show(Object.keys(b.nodes))}`);
  }
});

test('RG10 [AC5]: a slug the reader doesn\'t know; a missing header; another author\'s header named word placed first; no slug', async () => {
  const nope = body(await seeded(), { route: 'concept', params: { slug: 'nope' } });
  assert(nope.success === false && nope.error === '"nope" is not a firmware concept', `nope: not a firmware concept; got ${show(nope)}`);
  const dog = body(await minus(['dog']), { route: 'concept', params: { slug: 'dog' } });
  assert(dog.success === true && dog.installed === false && same(dog.nodes, {}), `dog removed: success, not installed, no nodes; got ${show(dog)}`);
  // Another author's ListHeader whose names tag is word, first in the state.
  const s = copy(await seeded());
  const eid = s.nextEid || (1 + Math.max(...s.nodes.map((n) => n.eid), ...s.rels.map((r) => r.eid)));
  const h = { eid, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader'], props: { uuid: headerOf('word', OTHER), name: 'word', kind: 39998, pubkey: OTHER } };
  const t = { eid: eid + 1, labels: ['NostrEventTag'], props: { type: 'names', value: 'word' } };
  s.nodes.unshift(h, t);
  s.rels.unshift({ eid: eid + 2, type: 'HAS_TAG', from: h.eid, to: t.eid, props: {} });
  s.nextEid = eid + 3;
  const other = body(s, { route: 'concept', params: { slug: 'word' } });
  assert(other.nodes && other.nodes.header && other.nodes.header.uuid === headerOf('word'), `the assistant's header answers, not another author's; got ${show(other.nodes && other.nodes.header && other.nodes.header.uuid)}`);
  const none = routes(await seeded(), [{ route: 'concept', params: {} }]).results[0];
  assert(none.status === 400, `no slug: 400; got ${show(none)}`);
});

// ── versions and the carried folder (AC8, AC10) ──

test('RG11 [AC8]: versions adds what the list says was installed; with no files, no versions and no active folder; TODAY: installed null', async () => {
  const s = await seeded();
  const list = listOf(s);
  const b = body(s, 'versions');
  assert(b.success === true && same(b.installed, { version: '1.0.0', at: list.at, source: 'seed-firmware' }), `installed is { version, at, source } from the list; got ${show(b.installed)}`);
  assert(same(b.versions, []) && b.activeDir === null, `no files: versions [] and activeDir null; got ${show(pick(b, ['versions', 'activeDir']))}`);
  const t = body(await today(), 'versions');
  assert(t.success === true && t.installed === null, `TODAY: installed null; got ${show(t.installed)}`);
});

function needCarried() {
  if (!fs.existsSync(CARRIED)) throw new Error('src/api/firmware/carried.js does not exist yet (ADR 0096 Decision 5)');
  const m = require(CARRIED);
  if (typeof m.carried !== 'function') throw new Error('src/api/firmware/carried.js must export carried() (ADR 0096 Decision 5)');
  return m.carried;
}

test('CV1 [AC8; Decision 5]: carried() over folders that don\'t exist: no version, no versions, no active folder, and no throw', () => {
  const carried = needCarried();
  const d = tmp('carried-none-');
  const got = carried({ activeDir: path.join(d, 'no-active'), versionsDir: path.join(d, 'no-versions') });
  assert(same(got, { version: null, versions: [], activeDir: null }), `{ version: null, versions: [], activeDir: null }; got ${show(got)}`);
});

test('CV2 [AC8; Decision 5]: carried() over a versions folder: the active version, the active folder\'s name, each version as today, and one that doesn\'t parse as an error', () => {
  const carried = needCarried();
  const d = tmp('carried-some-');
  const v = path.join(d, 'versions');
  fs.mkdirSync(path.join(v, 'v1'), { recursive: true });
  fs.mkdirSync(path.join(v, 'v2'), { recursive: true });
  fs.writeFileSync(path.join(v, 'v1/manifest.json'), JSON.stringify({ version: '1.0.0', date: '2026-01-02', description: 'the first', concepts: [{ slug: 'a' }, { slug: 'b' }], relationshipTypes: [{ slug: 'X' }], elements: { things: {} } }));
  fs.writeFileSync(path.join(v, 'v2/manifest.json'), 'this is not JSON');
  fs.symlinkSync('versions/v1', path.join(d, 'active'));
  const got = carried({ activeDir: path.join(d, 'active'), versionsDir: v });
  assert(got.version === '1.0.0' && got.activeDir === 'v1', `version 1.0.0, activeDir v1; got ${show(pick(got, ['version', 'activeDir']))}`);
  const want0 = { dir: 'v1', version: '1.0.0', date: '2026-01-02', description: 'the first', conceptCount: 2, relationshipTypeCount: 1, elementCategories: ['things'] };
  assert(Array.isArray(got.versions) && got.versions.length === 2 && same(got.versions[0], want0), `versions[0] is ${show(want0)}; got ${show(got.versions)}`);
  assert(same(Object.keys(got.versions[1]).sort(), ['dir', 'error']) && got.versions[1].dir === 'v2' && typeof got.versions[1].error === 'string', `versions[1] is { dir: 'v2', error }; got ${show(got.versions[1])}`);
});

test('CV3 [AC8; Decision 5]: carried(), required in a child whose TAPESTRY_FIRMWARE_DIR is a copy at 9.9.9, answers 9.9.9', () => {
  needCarried();
  const fw = F.copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '9.9.9' }) }, { label: 'carried-999-' });
  const out = routes(empty(), [], { carried: fw, carriedFn: {} });
  assert(out.carried && out.carried.env && out.carried.env.version === '9.9.9', `carried().version is 9.9.9; got ${show(out.carried)}`);
});

// ── the page's fixture (AC9) ──

/** A deep copy of x with every string equal to `at` made '<at>'. */
function maskAt(x, at) {
  if (typeof x === 'string') return x === at ? '<at>' : x;
  if (Array.isArray(x)) return x.map((y) => maskAt(y, at));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, maskAt(v, at)]));
  return x;
}

test('RG12 [AC9; Decision 10; review finding 7]: SEEDED: the four answers the Firmware page reads, and TODAY\'s manifest and install-status, equal tests/brainstorm/fixtures/firmware-explorer-seeded.json (UPDATE_FIXTURES=1 writes it)', async () => {
  const s = await seeded();
  const r = routes(s, ['manifest', 'versions', 'install-status', { route: 'concept', params: { slug: 'word' } }]).results;
  for (const x of r) assert(x.status === 200 && x.body && x.body.success === true, `each answers 200 with success; got ${show(x).slice(0, 300)}`);
  const at = listOf(s).at;
  // Review round 1, finding 7: the page's line for a graph with no list reads TODAY's answers too.
  const t = routes(await today(), ['manifest', 'install-status']).results;
  for (const x of t) assert(x.status === 200 && x.body && x.body.success === true, `TODAY: each answers 200 with success; got ${show(x).slice(0, 300)}`);
  const got = maskAt({ manifest: r[0].body, versions: r[1].body, installStatus: r[2].body, concept: { word: r[3].body }, today: { manifest: t[0].body, installStatus: t[1].body } }, at);
  if (process.env.UPDATE_FIXTURES === '1') {
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, `${JSON.stringify(got, null, 2)}\n`);
    return;
  }
  assert(fs.existsSync(FIXTURE), `${path.relative(ROOT, FIXTURE)} does not exist: run this suite with UPDATE_FIXTURES=1 to write it`);
  const want = maskAt(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')), at);
  assert(same(got, want), `the routes' answers differ from ${path.relative(ROOT, FIXTURE)}: if the change is meant, run this suite with UPDATE_FIXTURES=1 to write it again`);
});

// ── review round 1 (findings 3 and 4) ──

const HEADER_FILE = (slug) => JSON.parse(fs.readFileSync(path.join(ACTIVE, `concepts/${slug}/concept-header.json`), 'utf8')).conceptHeader;

test('RG13 [AC7; review finding 3]: an empty firmware folder and the real install module: the five GETs and the POST register, each GET answers, and the POST refuses in plain words', async () => {
  const out = routes(await seeded(), ['manifest', 'versions', 'install-status', 'ready', { route: 'concept', params: { slug: 'word' } }, 'install'], { realInstall: true });
  for (const p of ['/api/firmware/manifest', '/api/firmware/versions', '/api/firmware/install-status', '/api/ready', '/api/firmware/concept/:slug', 'POST /api/firmware/install']) {
    assert(out.registered.includes(p), `${p} is registered; got ${show(out.registered)}`);
  }
  const [m, v, i, r, c, p] = out.results;
  assert(m.status === 200 && m.body.success === true && m.body.version === '1.0.0' && m.body.concepts.length === 41, `the manifest answers; got ${show(m).slice(0, 300)}`);
  assert(v.status === 200 && v.body.success === true && same(v.body.versions, []), `versions answers; got ${show(v).slice(0, 300)}`);
  assert(i.status === 200 && i.body.success === true && i.body.installedCount === 41, `install-status answers; got ${show(i).slice(0, 300)}`);
  assert(isReady(r), `ready answers 200; got ${show(r)}`);
  assert(c.status === 200 && c.body.success === true && c.body.installed === true, `the concept route answers; got ${show(c).slice(0, 300)}`);
  assert(p.status === 503 && p.body && p.body.success === false && /carries no firmware files/.test(String(p.body.error)),
    `the POST answers 503 and says the instance carries no firmware files; got ${show(p)}`);
  assert(!/manifest\.json|no-firmware|\/var\/|\/tmp\//.test(String(p.body.error)), `the refusal names no path; got ${show(p.body.error)}`);
});

test('RG14 [AC4; review finding 4, X31]: carrying 1.1.0, the manifest route still answers the installed version, 1.0.0, and the list\'s date', async () => {
  const s = await seeded();
  const b = body(s, 'manifest', { carried: firmware11() });
  assert(b.success === true && b.version === '1.0.0' && b.date === listOf(s).at && b.concepts.length === 41, `version 1.0.0, the list's date, 41 concepts; got ${show(pick(b, ['success', 'version', 'date']))} and ${b.concepts && b.concepts.length}`);
});

test('RG15 [AC4; review finding 4, X20]: a relationship-type element whose category differs from the kernel\'s: the manifest route answers the reader\'s problem', async () => {
  const s = await seeded();
  const authors = F.installedGraphJson(s).graph.nodes.map((n) => n.slug).find((a) => { const n = F.nodesAt(s, a)[0]; const j = n ? F.jsonTagOf(s, n) : null; return j && j.relationshipType && j.relationshipType.slug === 'AUTHORS'; });
  assert(authors, 'the list names the AUTHORS element');
  const changed = withJson(s, authors, (j) => ({ ...j, relationshipType: { ...j.relationshipType, category: 'custom' } }));
  const b = body(changed, 'manifest');
  const d = (b.problems || []).filter((p) => p.code === 'differs-from-kernel');
  assert(b.success === true && d.length === 1 && d[0].message.includes('AUTHORS'), `one differs-from-kernel problem naming AUTHORS; got ${show(b.problems)}`);
});

test('RG16 [AC4, AC5; Decision 8; review finding 4, X28]: a header whose json tag is a store reference: the manifest and concept routes name it from the store', async () => {
  const want = HEADER_FILE('concept-header');
  const key = 'firmware-routes-concept-header-json';
  let stored = null;
  const s = withJson(await seeded(), headerOf('concept-header'), (j) => { stored = j; return `lmdb:${key}`; });
  const out = routes(s, ['manifest', { route: 'concept', params: { slug: 'concept-header' } }], { lmdb: [[key, stored]] });
  const [m, c] = out.results.map((x) => x.body);
  const entry = (m.concepts || []).find((x) => x.slug === 'concept-header');
  assert(entry && entry.name === want.oNames.singular && entry.description === want.description, `the manifest names concept-header ${show(want.oNames.singular)} from the store; got ${show(entry)}`);
  assert(c.success === true && c.name === want.oNames.singular, `the concept route names it from the store; got ${show(pick(c, ['success', 'name', 'error']))}`);
});

test('RG17 [AC5; review finding 4, X23]: the concept route names concept-header from its header\'s JSON, which differs from its slug', async () => {
  const want = HEADER_FILE('concept-header');
  assert(want.oNames.singular !== 'concept-header', 'the header\'s name differs from its slug');
  const b = body(await seeded(), { route: 'concept', params: { slug: 'concept-header' } });
  assert(b.success === true && b.name === want.oNames.singular && b.plural === want.oNames.plural, `named ${show(want.oNames.singular)}; got ${show(pick(b, ['success', 'name', 'plural']))}`);
});

// ── readiness (AC2) ──

const ready = (state, opts) => routes(state, ['ready'], opts).results[0];
const isReady = (r) => r.status === 200 && same(r.body, { ready: true });
const unmet = (r, what) => r.status === 503 && same(r.body, { ready: false, unmet: what });

test('RD1 [AC2]: SEEDED: 200 { ready: true }', async () => {
  const r = ready(await seeded());
  assert(isReady(r), `200 { ready: true }; got ${show(r)}`);
});

test('RD2 [AC2]: SEEDED minus dog: 503 { ready: false, unmet: firmware }', async () => {
  const r = ready(await minus(['dog']));
  assert(unmet(r, 'firmware'), `503 firmware; got ${show(r)}`);
});

test('RD3 [AC2; the owner\'s ruling, 2026-12-10]: SEEDED, a list: dog\'s header without the NostrEvent label still counts as a TapestryNode, 200; with neither label, 503 firmware', async () => {
  const noLetter = await unlabelled('dog');
  const r = ready(noLetter);
  assert(isReady(r), `no NostrEvent label, a TapestryNode: 200; got ${show(r)}`);
  const neither = ready(F.withoutLabel(noLetter, headerOf('dog'), 'TapestryNode'));
  assert(unmet(neither, 'firmware'), `neither label: 503 firmware; got ${show(neither)}`);
});

test('RD4 [AC2, AC7]: TODAY: 200; EMPTY: 503 firmware; EMPTY with no assistant key: 503 firmware', async () => {
  const t = ready(await today());
  assert(isReady(t), `TODAY: 200 { ready: true }; got ${show(t)}`);
  const e = ready(empty());
  assert(unmet(e, 'firmware'), `EMPTY: 503 firmware; got ${show(e)}`);
  const n = ready(empty(), { noAssistant: true });
  assert(unmet(n, 'firmware'), `EMPTY, no assistant key: 503 firmware; got ${show(n)}`);
});

test('RD5 [AC2]: every read failing: 503 { ready: false, unmet: neo4j }, with nothing of the failure in the body', async () => {
  const r = ready(await seeded(), { failReads: true });
  assert(unmet(r, 'neo4j'), `503 neo4j; got ${show(r)}`);
  assert(!/bolt|secret/.test(JSON.stringify(r.body)), `the body holds neither bolt nor secret; got ${show(r.body)}`);
});

test('RD6 [AC2, AC3]: on boot, carried at 1.0.0 or with no folder: the marker 1.0.0 answers 200; 0.9.0 and no marker answer 503 firmware', async () => {
  const s = await seeded();
  for (const [label, carried] of [['carried', F.sharedFirmware()], ['no folder', null]]) {
    const dir = tmp('firmware-routes-marker-');
    const marker = path.join(dir, 'firmware-on-boot.installed');
    const env = { TAPESTRY_FIRMWARE_ON_BOOT: 'true', FIRMWARE_ON_BOOT_MARKER: marker };
    fs.writeFileSync(marker, '1.0.0\n');
    const ok = ready(s, { carried, env });
    assert(isReady(ok), `${label}, marker 1.0.0: 200; got ${show(ok)}`);
    fs.writeFileSync(marker, '0.9.0\n');
    const old = ready(s, { carried, env });
    assert(unmet(old, 'firmware'), `${label}, marker 0.9.0: 503 firmware; got ${show(old)}`);
    fs.rmSync(marker);
    const none = ready(s, { carried, env });
    assert(unmet(none, 'firmware'), `${label}, no marker: 503 firmware; got ${show(none)}`);
  }
});

test('RD8 [AC2; review finding 2]: a list that names no header, over a graph with nothing else: 503 firmware, and install-status counts the kernel\'s slugs', () => {
  const st = H.listAlone();
  const out = routes(st, ['ready', 'install-status']);
  assert(unmet(out.results[0], 'firmware'), `503 firmware; got ${show(out.results[0])}`);
  const b = out.results[1].body;
  assert(b.installedCount === 0 && b.totalCount === K && b.basis === 'kernel' && same(b.missing, KERNEL), `0 of the kernel's ${K}, basis kernel; got ${show(pick(b, ['installedCount', 'totalCount', 'basis', 'missing']))}`);
});

test('RD9 [AC2, AC3, AC7; the owner\'s ruling, 2026-12-10]: seed-firmware alone, no folder: 200, and install-status counts all 41 of the list\'s headers; status agrees', () => {
  const s = seededOnly();
  const out = routes(s, ['ready', 'install-status']);
  assert(isReady(out.results[0]), `200 { ready: true }; got ${show(out.results[0])}`);
  const want = { installed: true, partial: false, installedCount: 41, totalCount: 41, missing: [], basis: 'list', installedVersion: '1.0.0' };
  assert(same(pick(out.results[1].body, Object.keys(want)), want), `install-status is ${show(want)}; got ${show(out.results[1].body).slice(0, 400)}`);
  const p = F.statusFirmware(s, { firmwareDir: null }).part;
  assert(p.installed === 'all' && p.conceptsInGraph === 41 && p.withLetters === 0 && p.basis === 'list', `status: all 41, withLetters 0, basis list; got ${show(pick(p, ['installed', 'conceptsInGraph', 'withLetters', 'basis']))}`);
  assert(!/count (them|it) missing/.test(p.note), `status says no reader counts them missing; got ${show(p.note)}`);
});

test('RD10 [AC2; the owner\'s ruling, 2026-12-10]: no list, and every header a TapestryNode without the NostrEvent label: 503 firmware, and install-status counts none of the kernel\'s slugs', async () => {
  const st = headersWithout(await today(), 'NostrEvent');
  const out = routes(st, ['ready', 'install-status']);
  assert(unmet(out.results[0], 'firmware'), `503 firmware; got ${show(out.results[0])}`);
  const b = out.results[1].body;
  assert(b.installedCount === 0 && b.totalCount === K && b.basis === 'kernel', `0 of the kernel's ${K}, basis kernel; got ${show(pick(b, ['installedCount', 'totalCount', 'basis']))}`);
});

test('RD7 [AC2; Decision 4]: src/api/firmware/ready.js still exports createReadyHandler alone and answers its three bodies', () => {
  const text = fs.readFileSync(READY, 'utf8');
  const exportsLine = (text.match(/module\.exports\s*=\s*\{([^}]*)\}/) || [])[1] || '';
  assert(same(exportsLine.split(',').map((x) => x.trim()).filter(Boolean), ['createReadyHandler']), `ready.js exports createReadyHandler alone; got ${show(exportsLine)}`);
  for (const b of ['{ ready: true }', "unmet: 'neo4j'", "unmet: 'firmware'"]) assert(text.includes(b), `ready.js holds ${b}`);
  assert(text.includes('state.installedCount !== state.totalCount') && text.includes('String(state.activeVersion)'), 'ready.js still compares the counts and the marker with activeVersion');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
