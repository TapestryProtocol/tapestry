'use strict';
/**
 * The older routes read the installed firmware from the graph: their own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0112-older-routes-read-the-graph.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.test-plan.md
 *
 * Stack-free. Each case runs the real registrations of the audit, normalize and adoption routes and the class-thread
 * pull in a child (test/helpers/olderRoutesChild.js) whose Neo4j driver answers from a graph state through the cypher
 * engine. Unless a case says "carried", the child's TAPESTRY_FIRMWARE_DIR is an empty folder: the files module throws
 * there, so a read of the firmware's files fails the case. In the child the assistant signs letters, so its private key
 * is '11' × 32 and TA, below, is the public key nostr-tools derives from it; the states are seeded under that TA.
 *
 *   NR1 to NR8   the normalize routes (AC2, AC3, AC5)
 *   EN1 to EN4   the enumeration switch (AC4)
 *   ST1 to ST4   a server with no firmware folder starts (AC5)
 *   AU1 to AU7   the audit route (AC6)
 *   MK1 to MK7   the Firmware marker (AC7)
 *   PL1 to PL7   the class-thread pull (AC8)
 *   SL1 to SL3   source checks (AC2, AC8)
 *
 * Review round 1 adds: EN5 (a manifest with no version), AU8 to AU11 (the audit's loads, health at 0 of 0, the OpenAPI
 * entry), MK8 and MK9 (the two Dictionary reads), PL8 (another author's address), and read counts in PL1 and PL3.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const nt = require('nostr-tools');
const S = require('../helpers/graphOpsSuite');
const H = require('../helpers/installedFirmwareGraph');
const CG = require('../helpers/cypherGraphFake');
const F = require('../helpers/seedFirmwareFixtures');
const { emptyState } = require('../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the older routes read the installed firmware from the graph');

const CHILD = path.join(ROOT, 'test/helpers/olderRoutesChild.js');
const WALKER = path.join(ROOT, 'test/helpers/routeWalk.js');
const CARRIED = path.join(ROOT, 'src/api/firmware/carried.js');
const NORMALIZE = path.join(ROOT, 'src/api/normalize/index.js');
const NODES = path.join(ROOT, 'src/api/normalize/nodes.js');
const ADOPTION = path.join(ROOT, 'src/api/adoption/index.js');
const AUDIT = path.join(ROOT, 'src/api/audit/index.js');
const PULL = path.join(ROOT, 'src/api/concept/pullClassThread.js');
const SEVEN = [ADOPTION, AUDIT, PULL, NORMALIZE, NODES, path.join(ROOT, 'src/api/normalize/relationships.js'), path.join(ROOT, 'src/api/property/index.js')];

const TA = nt.getPublicKey(Uint8Array.from(Buffer.from('11'.repeat(32), 'hex')));
const CUR = 'cc'.repeat(32);
const REF = `39998:${CUR}:dog`;
const REF2 = `39998:${CUR}:hound`;
const ANCHOR = `39999:${CUR}:dog-superset`;
const LIST = { version: '1.0.0', at: '2026-12-01T00:00:00Z' };
const at = (slug, ta = TA) => `39998:${ta}:${slug}`;
const copy = (x) => JSON.parse(JSON.stringify(x));
const source = (abs) => S.stripComments(fs.readFileSync(abs, 'utf8'));

// ── the states ──
const empty = () => emptyState();
const kernel = () => { const s = emptyState(); H.seedFirmware(s, { ta: TA }); return s; };
const listed = (opts = {}) => { const s = emptyState(); H.seedFirmware(s, { ta: TA, list: { ...LIST }, ...opts }); return s; };
const renamed = (slug, alias) => listed({ change: { [slug]: { alias } } });
function addNode(state, labels, props) {
  const n = { eid: state.nextEid++, labels, props };
  state.nodes.push(n);
  return n;
}
/** A header node at `uuid`, labelled as a concept's header, signed by `pubkey`. */
const addHeader = (state, uuid, pubkey = TA) => addNode(state, ['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid, pubkey });
/** LISTED with the list naming 39998:<TA>:<slug> for each slug, and a header node at each. */
function listedPlus(slugs) {
  const s = emptyState();
  const nodes = slugs.map((slug) => at(slug));
  H.seedFirmware(s, { ta: TA, list: { ...LIST, nodes } });
  for (const uuid of nodes) addHeader(s, uuid);
  return s;
}
/** A pointer b on the header at `header`: one NostrEventTag joined from it by HAS_TAG. */
function addB(state, header, value, marker = 'pointer') {
  const h = state.nodes.find((n) => n.props && n.props.uuid === header && !n.labels.includes('NostrEventTag'));
  assert(h, `the state holds a node at ${header}`);
  const t = addNode(state, ['NostrEventTag'], { type: 'b', value, value1: marker });
  state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: h.eid, to: t.eid, props: {} });
  return state;
}

/**
 * The child's answer for `steps` over `state`. A step's setState may be a state, written to a file here. opts: carried
 * (a firmware folder; left out, an empty one), noAssistant, failReads, answers, fetch, lmdb, strfry, env (more variables).
 * → { loadErrors, relNameCallsAtLoad, registrations, results }.
 */
function routes(state, steps, { carried = null, noAssistant = false, failReads = false, answers = [], fetch = [], lmdb = null, strfry = [], env = {} } = {}) {
  const dir = tmp('older-routes-');
  const stateFile = path.join(dir, 'graph.json');
  CG.writeState(stateFile, { ...copy(state), failures: {}, log: [] });
  let n = 0;
  const list = steps.map((s) => {
    if (!s.setState) return s;
    const f = path.join(dir, `graph-${++n}.json`);
    CG.writeState(f, { ...copy(s.setState), failures: {}, log: [] });
    return { setState: f };
  });
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ stateFile, steps: list, failReads, noAssistant, lmdb, answers, fetch, strfry }));
  const e = S.childEnv(dir, { firmwareFolder: carried || 'empty' });
  delete e.TAPESTRY_FIRMWARE_ON_BOOT;
  delete e.FIRMWARE_ON_BOOT_MARKER;
  for (const [k, v] of Object.entries(env)) { if (v === null) delete e[k]; else e[k] = v; }
  const r = spawnSync(process.execPath, [CHILD, specFile], { cwd: ROOT, env: e, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 180000 });
  const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the routes child printed no result (exit ${r.status}): ${String(r.stderr || '').slice(-600)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error, `the routes child failed: ${String(out.error).split('\n').slice(0, 6).join(' | ')}`);
  return out;
}
/** The results of `steps`, requiring that every route registered. */
function results(state, steps, opts) {
  const out = routes(state, steps, opts);
  assert(out.loadErrors.length === 0, `the routes register; got ${show(out.loadErrors).slice(0, 600)}`);
  return out.results;
}
const call = (c, extra = {}) => ({ call: c, ...extra });
/** The relationship types a statement names in square brackets: [:T], [r:T], [e:`T`], [:T*0..]. */
const relTypesIn = (text) => [...String(text).matchAll(/\[\s*\w*\s*:\s*`?([A-Z][A-Z0-9_]*)`?/g)].map((m) => m[1]);

// ── the normalize routes (AC2, AC3, AC5) ──

test('NR1 [AC2, AC5, AC10]: no folder, an empty graph: every route registers, and requiring them reads no relationship name', () => {
  const out = routes(empty(), []);
  assert(out.loadErrors.length === 0, `the routes register with no firmware folder; got ${show(out.loadErrors).slice(0, 600)}`);
  assert(out.relNameCallsAtLoad === 0, `requiring and registering them reads no relationship name; read ${out.relNameCallsAtLoad}`);
});

/** The routes under /api/normalize that answer 410. They read nothing, so they come ahead of the loader. */
const CLOSED = ['add-subset', 'enumerate', 'link-concepts', 'set-json-tag', 'set-slug'].map((r) => `/api/normalize/${r}`);

test('NR2 [AC2, AC5; Decisions 2 and 6]: registerNormalizeRoutes loads the reader on /api/normalize ahead of every route but the closed ones, registers only under it, and names no install route', () => {
  const out = routes(empty(), []);
  const mine = out.registrations.filter((r) => r.by === 'registerNormalizeRoutes');
  assert(mine.length > 1, `registerNormalizeRoutes registers its routes; got ${show(mine).slice(0, 300)}`);
  const loader = mine.findIndex((r) => r.kind === 'use');
  assert(show(mine[loader]) === show({ by: 'registerNormalizeRoutes', kind: 'use', path: '/api/normalize' }), `it registers app.use('/api/normalize', …); got ${show(mine[loader])}`);
  assert(show(mine.slice(0, loader).map((r) => r.path).sort()) === show(CLOSED), `ahead of it are the closed routes and no other; got ${show(mine.slice(0, loader))}`);
  const outside = mine.filter((r, i) => i !== loader).filter((r) => !r.path.startsWith('/api/normalize/'));
  assert(outside.length === 0, `every other route it registers is under /api/normalize/; got ${show(outside)}`);
  assert(!mine.some((r) => r.path === '/api/firmware/install'), 'it registers no /api/firmware/install');
  assert(!source(NORMALIZE).includes('installRoute'), 'src/api/normalize/index.js names no installRoute');
});

test('NR3 [AC2; Decision 3]: relationships.js reads its whitelist per request: a renamed alias is used, and changing it back is followed', () => {
  const add = (relType) => call('POST /api/normalize/add-relationship', { req: { localTrusted: true }, body: { fromUuid: 'a', toUuid: 'b', relType } });
  const [r1, r2, r4] = results(renamed('CLASS_THREAD_TERMINATION', 'HOLDS'), [
    add('HAS_ELEMENT'), add('CLASS_THREAD_TERMINATION'), { setState: listed() }, { invalidate: true }, add('HOLDS'),
  ]);
  assert(r1.status === 400 && r1.body.error === 'relType HAS_ELEMENT is not a known relationship type', `HAS_ELEMENT is unknown once renamed; got ${r1.status} ${show(r1.body)}`);
  assert(show([...(r1.body.allowed || [])].sort()) === show(['HOLDS', 'IS_A_SUPERSET_OF']), `allowed is HOLDS and IS_A_SUPERSET_OF; got ${show(r1.body.allowed)}`);
  assert(!(r2.body && typeof r2.body.error === 'string' && r2.body.error.startsWith('relType')), `the slug is accepted; got ${show(r2.body)}`);
  const named = [...r2.reads, ...r2.writes].map((x) => relTypesIn(x.text)).filter((t) => t.length);
  assert(named.length > 0, `the step's statements name a relationship type; got ${show([...r2.reads, ...r2.writes].map((x) => x.text))}`);
  assert(named.every((t) => t.includes('HOLDS') && !t.includes('HAS_ELEMENT')), `each holds HOLDS and never HAS_ELEMENT; got ${show(named)}`);
  assert(r4.status === 400 && r4.body.error === 'relType HOLDS is not a known relationship type', `back on the kernel, HOLDS is unknown; got ${r4.status} ${show(r4.body)}`);
  const [k] = results(listed(), [add('CLASS_THREAD_INITIATION')]);
  assert(k.status === 400 && k.body.error === 'relType CLASS_THREAD_INITIATION is not allowed', `a known type that isn't allowed is refused; got ${k.status} ${show(k.body)}`);
  assert(show([...(k.body.allowed || [])].sort()) === show(['HAS_ELEMENT', 'IS_A_SUPERSET_OF']), `and the answer lists what is allowed; got ${show(k.body.allowed)}`);
  assert(show([...(r4.body.allowed || [])].sort()) === show(['HAS_ELEMENT', 'IS_A_SUPERSET_OF']), `allowed is HAS_ELEMENT and IS_A_SUPERSET_OF; got ${show(r4.body.allowed)}`);
});

test('NR4 [AC2; Decision 3]: POST /api/normalize/add-subset is closed (410) naming graph create-set and reads or writes nothing', () => {
  const step = call('POST /api/normalize/add-subset', { req: { localTrusted: true }, body: { parentUuid: 'p', name: 'things' } });
  const [a] = results(renamed('CLASS_THREAD_INITIATION', 'STARTS'), [step]);
  assert(a.status === 410 && a.body && a.body.success === false && /graph create-set/i.test(String(a.body.error || '')), `410 naming graph create-set; got ${a.status} ${show(a.body)}`);
  assert(a.reads.length === 0 && a.writes.length === 0, `no reads or writes on closed route; got reads=${a.reads.length} writes=${a.writes.length}`);
});

test('NR5 [AC2; Decisions 2 and 3]: index.js reads its names per request, after the reader loaded', () => {
  const step = call('POST /api/normalize/add-node-as-element', { body: { conceptUuid: 'x', nodeUuid: 'y' } });
  const [a, b] = results(renamed('CLASS_THREAD_INITIATION', 'STARTS'), [step, { setState: listed() }, { invalidate: true }, step]);
  assert(a.reads.length && a.reads[0].text.includes('-[:STARTS]->(sup:Superset)'), `the first read holds -[:STARTS]->(sup:Superset); got ${show(a.reads[0] && a.reads[0].text)}`);
  assert(a.loadReads.length === 3, `the reader loaded first, three statements (F1 to F3 over a list); got ${a.loadReads.length}`);
  assert(a.status === 404 && a.body.error === 'Concept not found or missing superset', `404 Concept not found or missing superset; got ${a.status} ${show(a.body)}`);
  assert(b.reads.length && b.reads[0].text.includes('-[:IS_THE_CONCEPT_FOR]->(sup:Superset)'), `changed back, -[:IS_THE_CONCEPT_FOR]->(sup:Superset); got ${show(b.reads[0] && b.reads[0].text)}`);
});

test('NR6 [AC2, AC10; Decision 2]: a failed load fails no request; closed add-subset answers 410', () => {
  const [f] = results(empty(), [call('POST /api/normalize/add-node-as-element', { body: {} })], { failReads: true });
  assert(f.status === 400 && f.body.error === 'Missing conceptUuid', `400 Missing conceptUuid; got ${f.status} ${show(f.body)}`);
  assert(f.logged.length === 1 && /installed firmware/.test(f.logged[0]), `one line logged, naming the installed firmware; got ${show(f.logged)}`);
  const [n] = results(kernel(), [call('POST /api/normalize/add-subset', { req: { localTrusted: true }, body: { parentUuid: at('set'), name: 'things' } })], { noAssistant: true });
  assert(n.status === 410 && n.body && n.body.success === false && /graph create-set/i.test(String(n.body.error || '')), `410 naming graph create-set; got ${n.status} ${show(n.body)}`);
});

/** create-concept's answer for widget over an empty graph, and its letters' kinds and z tags in order. */
function createWidget(opts) {
  const [r] = results(empty(), [call('POST /api/normalize/create-concept', { body: { name: 'widget' } })], opts);
  assert(r.body && r.body.success === true, `create-concept succeeds; got ${r.status} ${show(r.body).slice(0, 600)}`);
  const d = (e) => (e.tags.find((t) => t[0] === 'd') || [])[1] || '';
  const zs = (e) => e.tags.filter((t) => t[0] === 'z').map((t) => t[1]);
  const superset = r.published.find((e) => d(e).endsWith('-superset'));
  assert(superset && zs(superset).includes(at('superset')), `the superset's letter carries z 39998:<TA>:superset; got ${show(superset && superset.tags)}`);
  assert(r.published.some((e) => zs(e).includes(at('json-schema'))), `the JSON schema's letter carries z 39998:<TA>:json-schema; got ${show(r.published.map(zs))}`);
  assert(r.writes.some((w) => w.text.includes('IS_THE_CONCEPT_FOR')), 'at least one write holds IS_THE_CONCEPT_FOR');
  return r.published.map((e) => ({ kind: e.kind, z: zs(e) }));
}

let NR7 = null;
test('NR7 [AC3, AC10]: no folder, an empty graph: create-concept succeeds with the kernel\'s names and addresses', () => {
  NR7 = createWidget();
});

test('NR8 [AC3]: the same call with files carried gives the same letters', () => {
  const fw = F.copyFirmware({}, { label: 'older-routes-fw-' });
  const carried = createWidget({ carried: fw });
  const noFolder = NR7 || createWidget();
  assert(show(carried) === show(noFolder), `the letters' kinds and z tags, in order, are the same; got ${show(carried).slice(0, 300)} and ${show(noFolder).slice(0, 300)}`);
});

// ── the enumeration switch (AC4) ──

const carriedModule = () => {
  delete require.cache[require.resolve(CARRIED)];
  const m = require(CARRIED);
  assert(typeof m.carriedEnumerations === 'function', 'src/api/firmware/carried.js exports carriedEnumerations (ADR 0112 Decision 5)');
  return m;
};
const ENUMS = { e1: { 'existing-nodes': [{ concept: 'dog', 'destination-path': 'dog.breed', 'enforce-wordType-conditionals': true }] } };
/** A folder whose manifest.json holds `text` (an object is written as JSON). */
function folderWith(text) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'older-routes-manifest-'));
  fs.writeFileSync(path.join(dir, 'manifest.json'), typeof text === 'string' ? text : JSON.stringify(text));
  return dir;
}

test('EN1 [AC4; Decision 5]: carriedEnumerations answers {} for no folder, a manifest that doesn\'t parse, and no enumerations object; it never throws', () => {
  const { carriedEnumerations } = carriedModule();
  const cases = [
    ['a folder that does not exist', path.join(os.tmpdir(), 'no-such-firmware-folder-112')],
    ['a manifest that is not JSON', folderWith('{ not json')],
    ['no enumerations', folderWith({ version: '1.0.0' })],
    ['enumerations an array', folderWith({ version: '1.0.0', enumerations: [1, 2] })],
  ];
  for (const [label, activeDir] of cases) {
    let got;
    try { got = carriedEnumerations({ activeDir }); } catch (e) { got = `threw ${e.message}`; }
    assert(show(got) === '{}', `${label}: {}; got ${show(got)}`);
  }
});

test('EN2 [AC4; Decision 5]: carriedEnumerations answers the manifest\'s enumerations, given the folder or through TAPESTRY_FIRMWARE_DIR', () => {
  const { carriedEnumerations } = carriedModule();
  const dir = folderWith({ version: '1.0.0', enumerations: ENUMS });
  assert(show(carriedEnumerations({ activeDir: dir })) === show(ENUMS), `given the folder: the object; got ${show(carriedEnumerations({ activeDir: dir }))}`);
  const r = spawnSync(process.execPath, ['-e', `process.stdout.write(JSON.stringify(require(${show(CARRIED)}).carriedEnumerations()))`], { cwd: ROOT, env: { ...process.env, TAPESTRY_FIRMWARE_DIR: dir }, encoding: 'utf8' });
  assert(String(r.stdout) === show(ENUMS), `through TAPESTRY_FIRMWARE_DIR: the object; got ${String(r.stdout || r.stderr).slice(0, 300)}`);
});

const ENUM_ROW = { sourceUuid: 's', sourceName: 'dog breeds', sourcePath: null, destinationPath: 'dog.breed', schemaUuid: 'j', schemaName: 'JSON schema for dog', targetConcept: 'dog', targetKey: 'k' };

test('EN3 [AC4; Decision 5]: carried, apply-enumerations enforces what the carried manifest says', () => {
  const dir = folderWith({ version: '1.0.0', enumerations: ENUMS });
  const [r] = results(empty(), [call('POST /api/normalize/apply-enumerations', { body: {} })], { carried: dir, answers: [{ match: 'ENUMERATES', rows: [ENUM_ROW] }] });
  const log = (r.body && r.body.log) || [];
  assert(log.includes('  enforce-wordType-conditionals: true'), `the log holds "  enforce-wordType-conditionals: true"; got ${show(log).slice(0, 600)}`);
  assert(!log.some((l) => l.includes('carries no firmware files')), `no line says the instance carries no firmware files; got ${show(log)}`);
});

test('EN5 [AC4; Decision 5; review round 1, finding 6]: a carried manifest with no version still has its switches enforced, and no line says no files are carried', () => {
  const dir = folderWith({ enumerations: ENUMS });
  const [r] = results(empty(), [call('POST /api/normalize/apply-enumerations', { body: {} })], { carried: dir, answers: [{ match: 'ENUMERATES', rows: [ENUM_ROW] }] });
  const log = (r.body && r.body.log) || [];
  assert(log.includes('  enforce-wordType-conditionals: true'), `the switch is enforced, as before this story; got ${show(log).slice(0, 600)}`);
  assert(!log.some((l) => l.includes('carries no firmware files')), `no line says the instance carries no firmware files; got ${show(log)}`);
});

test('EN4 [AC4, AC10; Decision 5]: with no folder, apply-enumerations enforces nothing and says the instance carries no firmware files', () => {
  const [r] = results(empty(), [call('POST /api/normalize/apply-enumerations', { body: {} })], { answers: [{ match: 'ENUMERATES', rows: [ENUM_ROW] }] });
  const log = (r.body && r.body.log) || [];
  assert(log.includes('  enforce-wordType-conditionals: false'), `the log holds "  enforce-wordType-conditionals: false"; got ${show(r.body).slice(0, 600)}`);
  assert(log.filter((l) => l.includes('carries no firmware files')).length === 1, `one line says the instance carries no firmware files; got ${show(log)}`);
  assert(!r.logged.some((l) => /manifest/i.test(l)), `nothing logged names a manifest; got ${show(r.logged)}`);
});

// ── a server with no firmware folder (AC5) ──

/** The route walker's answer, as test/admin-action-sweep.test.js runs it; firmwareDir null leaves TAPESTRY_FIRMWARE_DIR unset. */
function walk(firmwareDir) {
  const dir = tmp('older-routes-walk-');
  const outFile = path.join(dir, 'out.json');
  const env = { ...process.env, TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json'), BRAINSTORM_BASE_DIR: dir, BRAINSTORM_CONF_PATH: path.join(dir, 'brainstorm.conf') };
  delete env.TASK_QUEUE_ENABLED;
  delete env.TAPESTRY_FIRMWARE_DIR;
  if (firmwareDir) env.TAPESTRY_FIRMWARE_DIR = firmwareDir;
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, '');
  const r = spawnSync(process.execPath, [WALKER, outFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 120000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(data, `the route walker wrote no result (exit ${r.status}): ${String(r.stderr || '').slice(-600)}`);
  return data;
}
let EMPTY_WALK = null;
const emptyWalk = () => { if (!EMPTY_WALK) { const d = tmp('older-routes-nofw-'); EMPTY_WALK = walk(d); } return EMPTY_WALK; };
const installRoutes = (w) => w.routes.filter((r) => r.method === 'POST' && r.path === '/api/firmware/install');

test('ST1 [AC5, AC10; Decision 6]: with an empty firmware folder, the real register(app) completes', () => {
  const w = emptyWalk();
  assert(w.registerError === null, `register(app) completes; got ${show(w.registerError)}`);
});

test('ST2 [AC5; Decision 6]: with no files, POST /api/firmware/install is registered once, the refusal', () => {
  const w = emptyWalk();
  const posts = installRoutes(w);
  assert(posts.length === 1 && posts[0].names.includes('refuseInstall'), `one POST /api/firmware/install, refuseInstall; got ${show(posts)}`);
});

test('ST3 [AC5; Decision 6]: with the checkout\'s firmware/active, register(app) completes and the install route is registered once', () => {
  const w = walk(null);
  assert(w.registerError === null, `register(app) completes; got ${show(w.registerError)}`);
  const posts = installRoutes(w);
  assert(posts.length === 1 && posts[0].names.includes('firmwareInstallRoute'), `one POST /api/firmware/install, firmwareInstallRoute; got ${show(posts)}`);
});

test('ST4 [AC5]: the route walker puts no stand-in in place of the install, so it loads the real one or none', () => {
  assert(!fs.readFileSync(WALKER, 'utf8').includes('firmware/install'), 'test/helpers/routeWalk.js does not name firmware/install');
});

// ── the audit route (AC6) ──

const FIRMWARE_CONCEPTS = [
  ['node type', 'node-type'], ['superset', 'superset'], ['set', 'set'], ['relationship', 'relationship'],
  ['relationship type', 'relationship-type'], ['property', 'property'], ['JSON schema', 'json-schema'], ['list', 'list'],
  ['JSON data type', 'json-data-type'], ['graph type', 'graph-type'], ['graph', 'graph'], ['primary property', 'primary-property'],
];
const OUTSIDE = ['node-type', 'list', 'json-data-type', 'graph-type'];
const UNWIND = { match: 'UNWIND $concepts', rows: [] };
const unwindRead = (r) => { const x = r.reads.find((q) => q.text.includes('UNWIND $concepts')); assert(x, `the step ran the firmware check's read; got ${show(r.reads.map((q) => q.text.slice(0, 80)))}`); return x; };

test('AU1 [AC6, AC10; Decision 7]: with no list, the firmware check covers the eight the reader gives an address for, and lists the four others', () => {
  const [r] = results(kernel(), [call('GET /api/audit/firmware')], { answers: [UNWIND] });
  assert(r.body.success === true, `success; got ${show(r.body)}`);
  const want = FIRMWARE_CONCEPTS.filter(([, slug]) => !OUTSIDE.includes(slug)).map(([name, slug]) => ({ name, uuid: at(slug) }));
  assert(show(unwindRead(r).params.concepts) === show(want), `the read asks for the eight, in order; got ${show(unwindRead(r).params.concepts)}`);
  assert(show(r.body.notChecked) === show([{ concept: 'node type', slug: 'node-type' }, { concept: 'list', slug: 'list' }, { concept: 'JSON data type', slug: 'json-data-type' }, { concept: 'graph type', slug: 'graph-type' }]), `notChecked names the four; got ${show(r.body.notChecked)}`);
  assert(r.body.summary && r.body.summary.total === 8, `summary.total is 8; got ${show(r.body.summary)}`);
  assert(r.body.basis === 'kernel', `basis is kernel; got ${show(r.body.basis)}`);
});

test('AU2 [AC6; Decision 7]: with a list naming all twelve headers, the check covers twelve; the bios alias answers the same', () => {
  const [r, b] = results(listedPlus(OUTSIDE), [call('GET /api/audit/firmware'), call('GET /api/audit/bios')], { answers: [UNWIND] });
  const got = unwindRead(r).params.concepts || [];
  assert(show(got.map((c) => c.name)) === show(FIRMWARE_CONCEPTS.map(([name]) => name)), `the read asks for the twelve in the audit's order; got ${show(got)}`);
  assert(got.every((c, i) => c.uuid === at(FIRMWARE_CONCEPTS[i][1])), `each at its address; got ${show(got)}`);
  assert(show(r.body.notChecked) === '[]' && r.body.summary.total === 12 && r.body.basis === 'list', `notChecked [], total 12, basis list; got ${show(r.body).slice(0, 400)}`);
  assert(show(b.body) === show(r.body), `the bios alias answers the same; got ${show(b.body).slice(0, 400)}`);
});

const STATS = { match: 'WITH count(n) AS nodes', rows: [{ nodes: 0, relationships: 0 }] };
const biosOf = (r) => ((r.body && r.body.checks) || []).find((c) => c.name === 'BIOS');

test('AU3 [AC6, AC10; Decision 7]: with no assistant key, the check covers none', () => {
  const [r] = results(kernel(), [call('GET /api/audit/firmware')], { noAssistant: true, answers: [UNWIND] });
  assert(r.body.success === true, `success; got ${show(r.body)}`);
  assert(Array.isArray(r.body.notChecked) && r.body.notChecked.length === 12, `notChecked holds twelve; got ${show(r.body.notChecked)}`);
  assert(r.body.summary.total === 0 && r.body.firmwareReady === false, `total 0, firmwareReady false; got ${show(r.body)}`);
});

test('AU4 [AC6; Decision 7]: the health route counts the firmware check over the concepts checked, after it loaded the reader', () => {
  // The stats read is given a row, so the route reaches its answer whether or not the engine runs it.
  const [r] = results(kernel(), [call('GET /api/audit/health')], { answers: [UNWIND, STATS] });
  assert((unwindRead(r).params.concepts || []).length === 8, `the read asks for eight; got ${show(unwindRead(r).params.concepts)}`);
  assert(biosOf(r) && biosOf(r).summary.startsWith('0/8 complete'), `the BIOS check's summary begins 0/8 complete; got ${show(biosOf(r))} (${show(r.body).slice(0, 300)})`);
  const [t] = results(listedPlus(OUTSIDE), [call('GET /api/audit/health')], { answers: [UNWIND, STATS] });
  assert(t.loadReads.length === 3, `the route loaded the reader, three statements (F1 to F3 over a list); got ${t.loadReads.length}`);
  assert((unwindRead(t).params.concepts || []).length === 12, `over a list naming all twelve, the read asks for twelve; got ${show(unwindRead(t).params.concepts)}`);
  assert(biosOf(t) && biosOf(t).summary.startsWith('0/12 complete'), `the summary begins 0/12 complete; got ${show(biosOf(t))}`);
});

test('AU8 [AC6, AC10; Decision 7; review round 1, finding 5]: with no assistant key the health route\'s BIOS check, at 0 of 0, does not pass', () => {
  const [r] = results(kernel(), [call('GET /api/audit/health')], { noAssistant: true, answers: [UNWIND, STATS] });
  const bios = biosOf(r);
  assert(bios && bios.status === 'fail' && bios.summary.startsWith('0/0 complete'), `the BIOS check fails at 0/0; got ${show(bios)} (${show(r.body).slice(0, 300)})`);
});

test('AU9 [AC6; Decision 7; review round 1, finding 3]: the labels route loads the reader and asks for the addresses it gives', () => {
  const [r] = results(listed(), [call('GET /api/audit/labels')]);
  assert(r.body && r.body.success === true, `success; got ${show(r.body)}`);
  assert(r.loadReads.length === 3, `the route loaded the reader, three statements (F1 to F3 over a list); got ${r.loadReads.length}`);
  const asked = r.reads.map((q) => q.params.uuid).filter(Boolean);
  const want = ['superset', 'set', 'property', 'json-schema', 'relationship'].map((slug) => at(slug));
  assert(show(asked) === show(want), `its reads ask for the five label concepts' addresses, in order; got ${show(asked)}`);
});

test('AU10 [AC6; review round 1, finding 7]: the OpenAPI entry of the firmware check names notChecked and basis', () => {
  const yaml = fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8');
  const i = yaml.indexOf('\n  /api/audit/firmware:');
  assert(i >= 0, 'src/api/openapi.yaml documents /api/audit/firmware');
  const entry = yaml.slice(i, yaml.indexOf('\n  /api/', i + 5));
  for (const key of ['notChecked:', 'basis:', 'firmwareReady:', 'total:']) assert(entry.includes(key), `the entry names ${key.slice(0, -1)}`);
});

const SCHEMA = { jsonSchema: { type: 'object', required: ['conceptHeader'] } };
/** KERNEL with a JSON schema J for concept-header, its json tag `value`. */
function withHeaderSchema(value, s = kernel(), relType = 'IS_THE_JSON_SCHEMA_FOR') {
  const h = s.nodes.find((n) => n.props && n.props.uuid === at('concept-header'));
  const j = addNode(s, ['JSONSchema', 'TapestryNode'], { uuid: `39999:${TA}:concept-header-schema` });
  const t = addNode(s, ['NostrEventTag'], { type: 'json', value });
  s.rels.push({ eid: s.nextEid++, type: relType, from: j.eid, to: h.eid, props: {} });
  s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: j.eid, to: t.eid, props: {} });
  return s;
}
/** GET /api/audit/concept?concept=widget, the header's JSON `jsonText`, its reads given through answers. → the step and the header's node. */
function auditWidget(state, jsonText, opts = {}) {
  const answers = [
    { match: 'toLower(t.value) = toLower($conceptName)', rows: [{ uuid: at('widget'), name: 'widget', pubkey: TA, isCTH: true, hasJson: true }] },
    { match: 'UNWIND $uuids AS nodeUuid', rows: [{ uuid: at('widget'), jsonText, zTags: [] }] },
  ];
  const [r] = results(state, [call('GET /api/audit/concept', { query: { concept: 'widget' } })], { answers, ...opts });
  const node = r.body && r.body.skeleton && r.body.skeleton.nodes.find((n) => n.role === 'Concept Header');
  assert(node, `the answer has a Concept Header node; got ${show(r.body).slice(0, 400)}`);
  return { r, node };
}

test('AU5 [AC6; Decision 7]: a concept header with no z tag is validated against the concept-header schema installed in the graph', () => {
  const { r, node } = auditWidget(withHeaderSchema(JSON.stringify(SCHEMA)), '{"word":{}}');
  assert(node.valid === false && node.validationNote === 'Validated via firmware fallback (concept-header)', `invalid, through the fallback; got ${show(node)}`);
  assert(Array.isArray(node.validationErrors) && node.validationErrors.length === 1 && node.validationErrors[0].keyword === 'required', `one required error; got ${show(node.validationErrors)}`);
  assert(r.reads.some((q) => show(q.params).includes(at('concept-header')) && q.text.includes('IS_THE_JSON_SCHEMA_FOR')), `a read names 39998:<TA>:concept-header and holds IS_THE_JSON_SCHEMA_FOR; got ${show(r.reads.map((q) => q.params))}`);
  assert(r.loadReads.length === 4, `the route loaded the reader, four statements (F1 to F3, and F4 with no list); got ${r.loadReads.length}`);
});

test('AU11 [AC6; Decision 7; review round 1, finding 3]: the concept-header schema is joined by the installed name of its relationship', () => {
  const s = withHeaderSchema(JSON.stringify(SCHEMA), renamed('CORE_NODE_JSON_SCHEMA', 'SCHEMA_OF'), 'SCHEMA_OF');
  const { r, node } = auditWidget(s, '{"word":{}}');
  assert(node.valid === false && node.validationNote === 'Validated via firmware fallback (concept-header)', `the renamed join finds the schema; got ${show(node)}`);
  const schemaReads = r.reads.filter((q) => show(q.params).includes(at('concept-header')));
  assert(schemaReads.length === 1, `one schema read; got ${schemaReads.length}`);
  assert(schemaReads[0].text.includes('[:SCHEMA_OF]') && !schemaReads[0].text.includes('IS_THE_JSON_SCHEMA_FOR'), `it joins by SCHEMA_OF; got ${show(schemaReads[0].text)}`);
});

test('AU6 [AC6; Decision 7]: a header that fits the schema is valid; a schema offloaded to the store is read through it', () => {
  const { node } = auditWidget(withHeaderSchema(JSON.stringify(SCHEMA)), '{"conceptHeader":{}}');
  assert(node.valid === true, `valid; got ${show(node)}`);
  const { node: off } = auditWidget(withHeaderSchema('lmdb:k1'), '{"word":{}}', { lmdb: [['k1', SCHEMA]] });
  assert(off.valid === false && Array.isArray(off.validationErrors) && off.validationErrors[0].keyword === 'required', `the store's schema is used; got ${show(off)}`);
});

test('AU7 [AC6; Decision 7]: with no schema in the graph the header answers valid null, as with no file; a dead graph fails the firmware check as today', () => {
  const { node } = auditWidget(kernel(), '{"word":{}}');
  assert(node.valid === null && String(node.validationNote).startsWith('No z-tag'), `valid null, the note No z-tag …; got ${show(node)}`);
  const [r] = results(kernel(), [call('GET /api/audit/firmware')], { failReads: true });
  assert(r.body.success === false && typeof r.body.error === 'string', `success false with an error; got ${show(r.body)}`);
});

// ── the Firmware marker (AC7) ──

const MARKER = 'GET /api/dictionaries/concepts/firmware';
const marks = (state, coords, opts) => results(state, coords.map((coord) => call(MARKER, { query: { coord } })), opts);
/** For each coord, the marker's firmware answer, asserting success. */
function firmwareOf(state, coords, opts) {
  const rs = marks(state, coords, opts);
  return Object.fromEntries(coords.map((c, i) => {
    assert(rs[i].status === 200 && rs[i].body && rs[i].body.success === true, `${c}: success; got ${rs[i].status} ${show(rs[i].body)}`);
    return [c, rs[i].body.firmware];
  }));
}
const expectMarks = (got, want) => {
  const wrong = Object.entries(want).filter(([c, v]) => got[c] !== v).map(([c, v]) => `${c} should be ${v}, got ${show(got[c])}`);
  assert(wrong.length === 0, wrong.join('; '));
};

test('MK1 [AC7; Decision 8]: with a list, the installed headers and the addresses their pointer b tags name are firmware', () => {
  const s = addB(listedPlus(['dog']), at('dog'), REF);
  const got = firmwareOf(s, [at('set'), at('dog'), REF, at('cat'), REF2]);
  expectMarks(got, { [at('set')]: true, [at('dog')]: true, [REF]: true, [at('cat')]: false, [REF2]: false });
});

test('MK2 [AC7, AC10; Decision 8]: with no list, the kernel\'s slugs are marked; a header outside them, and its reference, are not', () => {
  const s = kernel();
  addHeader(s, at('dog'));
  addB(s, at('dog'), REF);
  expectMarks(firmwareOf(s, [at('dog'), REF, at('set')]), { [at('dog')]: false, [REF]: false, [at('set')]: true });
});

test('MK3 [AC7; Decision 8]: only a pointer b counts', () => {
  const s = listed();
  addB(s, at('set'), REF2, 'inherit');
  addB(s, at('set'), REF);
  expectMarks(firmwareOf(s, [REF, REF2]), { [REF]: true, [REF2]: false });
});

test('MK4 [AC7; Decision 8]: after seed-firmware, every concept of firmware/active and each of its community references is marked', () => {
  const seeded = JSON.parse(JSON.stringify(F.seededState()).split(S.TA).join(TA));
  const manifest = JSON.parse(fs.readFileSync(path.join(F.ACTIVE, 'manifest.json'), 'utf8'));
  const coords = [];
  let references = 0;
  for (const c of manifest.concepts) {
    coords.push(at(c.slug));
    const ref = c.communityReference && c.communityReference.headerATag;
    if (ref) { coords.push(ref); references++; }
  }
  assert(references === 6, `firmware/active carries six community references; got ${references}`);
  const got = firmwareOf(seeded, coords);
  const unmarked = coords.filter((c) => got[c] !== true);
  assert(unmarked.length === 0, `each is marked; ${unmarked.length} are not: ${show(unmarked.slice(0, 8))}`);
});

test('MK5 [AC7]: a coord that isn\'t a header address answers today\'s 400; one by another author that no header points at is not firmware', () => {
  const [bad, other] = marks(listed(), ['nonsense', `39998:${'ee'.repeat(32)}:thing`]);
  assert(bad.status === 400 && bad.body.error === "coord must be a list header's address (39998:pubkey:d-tag)", `400 with today's error; got ${bad.status} ${show(bad.body)}`);
  assert(other.body.success === true && other.body.firmware === false, `false; got ${show(other.body)}`);
});

test('MK6 [AC7, AC10; Decision 8]: with no assistant key nothing is marked; a dead graph marks nothing and fails no read', () => {
  expectMarks(firmwareOf(kernel(), [at('set')], { noAssistant: true }), { [at('set')]: false });
  const [r] = marks(kernel(), [at('set')], { failReads: true });
  assert(r.status === 200 && r.body.success === true && r.body.firmware === false, `200, success, firmware false; got ${r.status} ${show(r.body)}`);
});

/** A kind-39998 event by `pubkey` with d `d`, more tags after. */
const header = (pubkey, d, more = [], at0 = 1700000000) => ({ id: `${pubkey.slice(0, 8)}${d}`.padEnd(64, '0').slice(0, 64), kind: 39998, pubkey, created_at: at0, content: '', tags: [['d', d], ['names', d, `${d}s`], ...more], sig: '' });
const FILER_A = 'a1'.repeat(32);
const FILER_B = 'b2'.repeat(32);
/** Two items by two trusted authors filed under each of `coords`. */
const filed = (coords) => coords.flatMap((c, i) => [FILER_A, FILER_B].map((pk, j) => ({ id: `${i}${j}`.padEnd(64, 'e'), kind: 39999, pubkey: pk, created_at: 1700000000, content: '', tags: [['d', `item-${i}-${j}`], ['z', c]], sig: '' })));
const TRUSTED = { match: 'MATCH (u:NostrUser) WHERE u.pubkey IN $authors', rows: [{ pubkey: FILER_A, influence: 1 }, { pubkey: FILER_B, influence: 1 }] };
const REFS_FAIL = { match: "t.value1 = 'pointer'", throws: 'the references read failed' };

test('MK8 [AC7; Decision 8; review round 1, finding 4]: the trusted Dictionary marks an installed header firmware, and a failed references read fails no Dictionary read', () => {
  const s = listedPlus(['dog']);
  const strfry = [header(TA, 'dog'), header(CUR, 'cat'), ...filed([at('dog'), `39998:${CUR}:cat`])];
  const [r] = results(s, [call('GET /api/trusted-dictionary')], { strfry, answers: [TRUSTED] });
  const entries = (r.body && r.body.entries) || [];
  const mark = Object.fromEntries(entries.map((e) => [e.coord, e.isFirmware]));
  assert(mark[at('dog')] === true && mark[`39998:${CUR}:cat`] === false, `dog is firmware and cat is not; got ${show(mark)} (${r.status} ${show(r.body).slice(0, 400)})`);
  const [f] = results(s, [call('GET /api/trusted-dictionary')], { strfry, answers: [TRUSTED, REFS_FAIL] });
  assert(f.body && f.body.success === true && f.body.entries.length === 2 && f.body.entries.every((e) => e.isFirmware === false), `with the references read failing it answers, marking nothing; got ${f.status} ${show(f.body).slice(0, 400)}`);
});

test('MK9 [AC7; Decision 8; review round 1, finding 4]: a person\'s concept Dictionary marks a row firmware by its own header or its reference, and a failed references read fails no read', () => {
  const s = addB(listedPlus(['dog']), at('dog'), REF);
  // The person's headers: one that is the installed dog, one that points at dog's community reference, one that points elsewhere.
  const strfry = [
    header(TA, 'dog', [['b', at('dog')]]),
    header(TA, 'hound', [['b', REF]]),
    header(TA, 'moth', [['b', `39998:${CUR}:moth`]]),
  ];
  const step = call('GET /api/dictionaries/concepts', { query: { authors: TA } });
  const [r] = results(s, [step], { strfry, answers: [TRUSTED] });
  const rows = Object.fromEntries(((r.body && r.body.entries) || []).map((e) => [e.coord.split(':')[2], [e.isFirmware, e.firmwareHeader]]));
  assert(show(rows) === show({ dog: [true, true], hound: [true, false], moth: [false, false] }), `dog's own header, hound by its reference, moth neither; got ${show(rows)} (${r.status} ${show(r.body).slice(0, 400)})`);
  const [f] = results(s, [step], { strfry, answers: [TRUSTED, REFS_FAIL] });
  assert(f.body && f.body.success === true && f.body.entries.length === 3 && f.body.entries.every((e) => e.isFirmware === false && e.firmwareHeader === false), `with the references read failing it answers, marking nothing; got ${f.status} ${show(f.body).slice(0, 400)}`);
});

test('MK7 [AC7, AC11]: the adoption routes read no manifest, and firmwareCoords writes no address', () => {
  const text = source(ADOPTION);
  assert(!text.includes('getManifest'), 'src/api/adoption/index.js does not name getManifest');
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^(async\s+)?function firmwareCoords\b/.test(l));
  assert(start >= 0, 'src/api/adoption/index.js defines firmwareCoords');
  const end = lines.findIndex((l, i) => i > start && l.startsWith('}'));
  assert(!lines.slice(start, end + 1).join('\n').includes('39998'), 'firmwareCoords names no 39998');
});

// ── the class-thread pull (AC8) ──

const PULL_CALL = (handle) => call('POST /api/concept/:handle/pull-community-class-thread', { params: { handle } });
/** LISTED-PLUS(dog), dog's header pointing at REF, the community superset at ANCHOR. */
function pullState({ anchor = true } = {}) {
  const s = addB(listedPlus(['dog']), at('dog'), REF);
  if (anchor) addNode(s, ['Superset', 'TapestryNode'], { uuid: ANCHOR });
  return s;
}
const NO_REF = (handle) => `no communityReference for handle "${handle}"`;
const relayUrls = (r) => r.fetched.filter((u) => u.includes('/api/relay/external'));
/** The reads that ask which of several references' community supersets are in the graph. */
const anchorChoices = (r) => r.reads.filter((q) => Array.isArray(q.params.u)).length;

test('PL1 [AC8; Decision 9]: the pull finds the concept by slug, its reference in the graph, and walks the community relay', () => {
  const [r] = results(pullState(), [PULL_CALL('dog')]);
  assert(r.body && r.body.success === true && r.body.supersetUuid === ANCHOR && r.body.fetched === 0, `success from ${ANCHOR}, nothing fetched; got ${r.status} ${show(r.body)}`);
  assert(relayUrls(r).length > 0, `the walk asked the relay; got ${show(r.fetched)}`);
  assert(relayUrls(r).every((u) => u.includes('relays=wss%3A%2F%2Fdcosl.brainstorm.world')), `each asks wss://dcosl.brainstorm.world; got ${show(relayUrls(r))}`);
  assert(anchorChoices(r) === 0, `with one reference it runs no read to choose among references; ran ${anchorChoices(r)}`);
});

test('PL2 [AC8; Decision 9]: the address of the concept\'s header finds it too', () => {
  const [r] = results(pullState(), [PULL_CALL(at('dog'))]);
  assert(r.body && r.body.success === true && r.body.supersetUuid === ANCHOR && r.body.fetched === 0, `the same answer as PL1; got ${r.status} ${show(r.body)}`);
});

test('PL3 [AC8; Decision 9]: with two references, the first whose community superset is in the graph; with none, the first\'s anchor is named', () => {
  const other = `39998:${'bb'.repeat(32)}:dog`;
  const [r] = results(addB(pullState(), at('dog'), other), [PULL_CALL('dog')]);
  assert(r.body && r.body.supersetUuid === ANCHOR, `the reference with an anchor is used; got ${r.status} ${show(r.body)}`);
  assert(anchorChoices(r) === 1, `one read chose among the two references; ran ${anchorChoices(r)}`);
  const [n] = results(addB(pullState({ anchor: false }), at('dog'), other), [PULL_CALL('dog')]);
  // With no anchor in the graph, the anchor step (story graph-operations-first-slice #98, ADR 0098) asks the relay for
  // the first reference's; the relay route holds nothing, so it refuses anchor-not-found, naming that anchor.
  assert(n.status === 409 && n.body.code === 'anchor-not-found' && n.body.supersetUuid === `39999:${'bb'.repeat(32)}:dog-superset` && String(n.body.error).includes(`39999:${'bb'.repeat(32)}:dog-superset`), `409 anchor-not-found naming the first reference's anchor; got ${n.status} ${show(n.body)}`);
});

test('PL4 [AC8, AC10; Decision 9]: with no list, a concept outside the kernel has no reference, and nothing is fetched', () => {
  const s = kernel();
  addHeader(s, at('dog'));
  addB(s, at('dog'), REF);
  addNode(s, ['Superset', 'TapestryNode'], { uuid: ANCHOR });
  const [r] = results(s, [PULL_CALL('dog')]);
  assert(r.status === 400 && String(r.body.error).startsWith(NO_REF('dog')) && String(r.body.error).includes('installed firmware'), `400 ${NO_REF('dog')} …installed firmware; got ${r.status} ${show(r.body)}`);
  assert(r.fetched.length === 0, `nothing fetched; got ${show(r.fetched)}`);
});

test('PL5 [AC8, AC10; Decision 9]: with no assistant key, and for a concept with no reference, the same 400', () => {
  const [n] = results(pullState(), [PULL_CALL('dog')], { noAssistant: true });
  assert(n.status === 400 && String(n.body.error).startsWith(NO_REF('dog')), `no key: 400 ${NO_REF('dog')}; got ${n.status} ${show(n.body)}`);
  const [s] = results(listed(), [PULL_CALL('set')]);
  assert(s.status === 400 && String(s.body.error).startsWith(NO_REF('set')), `set: 400 ${NO_REF('set')}; got ${s.status} ${show(s.body)}`);
});

test('PL6 [AC8; Decision 9]: a b that is not a header address is not a reference', () => {
  const s = addB(listedPlus(['dog']), at('dog'), `30023:${CUR}:dog`);
  const [r] = results(s, [PULL_CALL('dog')]);
  assert(r.status === 400 && String(r.body.error).startsWith(NO_REF('dog')), `400 ${NO_REF('dog')}; got ${r.status} ${show(r.body)}`);
});

test('PL8 [AC8; Decision 9; review round 1, finding 2]: another author\'s address with an installed concept\'s slug finds no concept', () => {
  const other = `39998:${'ee'.repeat(32)}:dog`;
  const [r] = results(pullState(), [PULL_CALL(other)]);
  assert(r.status === 400 && String(r.body.error).startsWith(NO_REF(other)), `400 ${NO_REF(other)}; got ${r.status} ${show(r.body)}`);
  assert(r.fetched.length === 0, `nothing fetched; got ${show(r.fetched)}`);
});

test('PL7 [AC8; Decisions 2 and 9]: a failed load leaves the kernel\'s concepts: 400, one line logged, nothing fetched', () => {
  const [r] = results(pullState(), [PULL_CALL('dog')], { failReads: true });
  assert(r.status === 400 && String(r.body.error).startsWith(NO_REF('dog')), `400 ${NO_REF('dog')}; got ${r.status} ${show(r.body)}`);
  assert(r.logged.length === 1 && /installed firmware/.test(r.logged[0]), `one line logged, naming the installed firmware; got ${show(r.logged)}`);
  assert(r.fetched.length === 0, `nothing fetched; got ${show(r.fetched)}`);
});

// ── source checks ──

test('SL1 [AC2; Decision 4]: every slug the normalize routes and the audit pass for an address is one of the kernel\'s slugs', () => {
  const { KERNEL } = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  const index = source(NORMALIZE);
  const found = new Set();
  for (const text of [index, source(NODES)]) for (const m of text.matchAll(/firmware\.conceptUuid\('([^']+)'\)/g)) found.add(m[1]);
  const block = (text, from, close) => { const i = text.indexOf(from); assert(i >= 0, `the source holds ${from}`); return text.slice(i, text.indexOf(close, i)); };
  for (const m of block(index, 'const skeletonRoleToFirmwareSlug = {', '};').matchAll(/:\s*'([^']+)'/g)) found.add(m[1]);
  for (const m of block(index, 'const coreNodeFirmwareMappings = [', '];').matchAll(/slug:\s*'([^']+)'/g)) found.add(m[1]);
  for (const m of block(source(AUDIT), 'const LABEL_CHECKS = [', '];').matchAll(/slug:\s*'([^']+)'/g)) found.add(m[1]);
  assert(found.size >= 12, `at least twelve distinct slugs found; got ${show([...found])}`);
  const outside = [...found].filter((s) => !KERNEL.slugs.includes(s));
  assert(outside.length === 0, `each is a kernel slug; these are not: ${show(outside)}`);
});

test('SL2 [AC2, AC11; Decisions 4 and 13]: the seven files name none of the files module\'s reads; index.js has no roleFromZTag', () => {
  const names = ['getManifest', 'getConceptSchema', 'conceptSlugFromUuid', 'firmwareDir', 'allRelationshipTypes'];
  const wrong = [];
  for (const f of SEVEN) { const text = source(f); for (const n of names) if (text.includes(n)) wrong.push(`${path.relative(ROOT, f)} names ${n}`); }
  assert(wrong.length === 0, wrong.join('; '));
  assert(!source(NORMALIZE).includes('roleFromZTag'), 'src/api/normalize/index.js does not name roleFromZTag');
});

test('SL3 [AC8; Decision 9]: the pull holds the community relay as a constant and reads no relay hint and no manifest', () => {
  const text = source(PULL);
  assert(text.includes('COMMUNITY_RELAY'), 'pullClassThread.js holds COMMUNITY_RELAY');
  for (const n of ['relayHints', 'knownGoodEventId', 'manifest']) assert(!text.includes(n), `pullClassThread.js does not name ${n}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
