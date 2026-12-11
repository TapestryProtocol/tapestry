'use strict';
/**
 * import nostr and export nostr on the installed-firmware reader: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.md (AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0080-read-installed-firmware-from-the-graph.md (Decision 9)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.test-plan.md
 *
 * Stack-free: each run is a harness child over the Cypher engine (test/helpers/exportFixtures.js's and
 * test/helpers/importFixtures.js's runs), most with TAPESTRY_FIRMWARE_DIR set to an empty folder, where the files
 * module's getManifest() throws, so a file read anywhere on the operations' path turns the answer into a 500. The states
 * are built here, with test/helpers/installedFirmwareGraph.js's seedFirmware added to them.
 *
 *   IR1  export nostr of one own node, dry and for real, answers with the folder empty as it does with firmware/active
 *   IR2  export nostr's graph: a graph element only the graph concept's class thread reaches answers 200, an element of
 *        another concept not-a-graph, the folder empty
 *   IR3  the uncarried-relationship reports: the same with the folder empty as with firmware/active; a HAS_TAG or an
 *        AUTHORS between two sent nodes isn't reported, an admin's CITES is
 *   IR4  import nostr of relationship letters, the folder empty: IS_A_SUPERSET_OF and IMPORT are recorded, HAS_TAG and
 *        the admin's CITES aren't; the answers equal the ones with firmware/active
 *   IR5  both follow the graph: a listed ANNOTATES is recorded, and isn't without its element; REFERENCES in another
 *        category is reported uncarried
 *   IR6  import/_letters.js, export/_letters.js and export/_scope.js don't require the files module; import/nostr.js and
 *        export/nostr.js call the reader's ensure inside run, before their first read of the graph
 *   IR7  (review round 1, finding 1) with no installed list, a letter of another key whose element claims
 *        CLASS_THREAD_TERMINATION, its address below the assistant's, is recorded, and a later call still writes a z claim
 *        as HAS_ELEMENT
 *
 * Every child with the folder empty also runs lifecycle seed-firmware, which reads the files, and its refusal must name
 * the manifest: so the empty folder was in force (review round 1, finding 4). Graph create-concept was the probe until
 * story graph-operations-first-slice #110, which took the graph group off the files. "The same as with firmware/active" compares
 * two runs of this story's code with different folders, not the answers before it.
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');
const X = require('../helpers/exportFixtures');
const F = require('../helpers/importFixtures');
const H = require('../helpers/installedFirmwareGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: import nostr and export nostr on the installed-firmware reader');
const { exp } = X;

const ACTIVE = path.join(ROOT, 'firmware/active');
const READER = path.join(ROOT, 'src/lib/installedFirmware.js');
let EMPTY = null;
const empty = () => { if (!EMPTY) EMPTY = tmp('installed-firmware-empty-'); return EMPTY; };
const folder = (which) => ({ TAPESTRY_FIRMWARE_DIR: which === 'empty' ? empty() : ACTIVE });
/** A request that reads the firmware's files, so that it is refused, writing nothing, when the folder is empty. */
const PROBE = Object.freeze({ id: 'probe', method: 'POST', url: '/api/tapestry/lifecycle/seed-firmware', caller: 'owner', body: {} });
/** The run's child had the empty folder: its probe was refused on the manifest. */
function emptyInForce(r, what) {
  const q = r.req('probe');
  assert(q.status === 409 && q.body && q.body.code === 'firmware-unreadable' && /manifest/i.test(String(q.body.error)), `${what}: the empty firmware folder was in force (lifecycle seed-firmware refused on the manifest); got ${q.status} ${show(q.body).slice(0, 300)}`);
}

/** An answer without what differs between two runs of the same call: times, ids, signatures, keys and change entries. */
const VARYING = new Set(['at', 'created_at', 'createdAt', 'id', 'sig', 'change', 'changes', 'entry', 'tapestryKey', 'ms', 'took', 'elapsedMs', 'startedAt', 'finishedAt']);
function steady(x, more = []) {
  if (Array.isArray(x)) return x.map((v) => steady(v, more));
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().filter((k) => !VARYING.has(k) && !more.includes(k)).map((k) => [k, steady(x[k], more)]));
  return x;
}
const same = (a, b, more = []) => JSON.stringify(steady(a, more)) === JSON.stringify(steady(b, more));
const firstDiff = (a, b, more = []) => {
  const x = JSON.stringify(steady(a, more)); const y = JSON.stringify(steady(b, more));
  let i = 0; while (i < x.length && x[i] === y[i]) i += 1;
  return `…${x.slice(Math.max(0, i - 120), i + 200)} against …${y.slice(Math.max(0, i - 120), i + 200)}`;
};

// ── export nostr ──

/**
 * The export state: the world, the helper's firmware added, a graph element the graph concept's class thread reaches
 * whose JSON holds no graph (so only the class thread makes it one), and Rex AUTHORS Tom, Tom HAS_TAG Rex and Rex
 * REFERENCES Tom, which no letter carries.
 */
async function exportState({ change = {}, list = false } = {}) {
  const w = await X.world();
  let state = X.copy(w.state);
  // The world was built through the harness, which leaves its own installed-firmware list naming the headers alone
  // (story graph-operations-first-slice #110); with `list`, seedFirmware's list, naming the types, takes its place.
  if (list) state = withoutList(state, `39999:${X.TA}:installed-firmware`);
  H.seedFirmware(state, { ta: X.TA, change, list });
  const bare = `39999:${X.TA}:a-bare-graph`;
  const node = F.eventless(state, { uuid: bare, name: 'a bare graph', pubkey: X.TA });
  F.wire(state, `39999:${X.TA}:graph-superset`, 'HAS_ELEMENT', bare);
  const uuid = (k) => X.nodeByKey(state, k).props.uuid;
  F.wire(state, uuid(w.keys.rex), 'AUTHORS', uuid(w.keys.tom));
  F.wire(state, uuid(w.keys.tom), 'HAS_TAG', uuid(w.keys.rex));
  F.wire(state, uuid(w.keys.rex), 'REFERENCES', uuid(w.keys.tom));
  return { w, state, bareKey: node.props.tapestryKey };
}

/** `state` without the node at `address`, its tags, and every relationship touching them. */
function withoutList(state, address) {
  const node = state.nodes.find((n) => n.props && n.props.uuid === address && !n.labels.includes('NostrEventTag'));
  if (!node) return state;
  const gone = new Set([node.eid, ...state.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => r.to)]);
  return { ...state, nodes: state.nodes.filter((n) => !gone.has(n.eid)), rels: state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to)) };
}

let EXPORTS = null;
function exports_() {
  if (EXPORTS) return EXPORTS;
  EXPORTS = (async () => {
    X.needDecl();
    const { w, state, bareKey } = await exportState();
    const k = w.keys;
    const requests = [
      exp('bare', 'owner', { graph: bareKey, dryRun: true }),
      exp('not-a-graph', 'owner', { graph: k.rex, dryRun: true }),
      exp('links', 'owner', { graph: k.petConceptGraph, dryRun: true }),
      exp('node-dry', 'owner', { node: k.rex, dryRun: true }),
      exp('node', 'owner', { node: k.rex }),
    ];
    const base = { ownEvents: w.ownEvents, lmdb: w.lmdb };
    const emptyRun = X.runExport({ ...base, state: X.copy(state), label: 'installed-firmware-export-empty', env: folder('empty'), requests: [PROBE, ...requests] });
    const activeRun = X.runExport({ ...base, state: X.copy(state), label: 'installed-firmware-export-active', env: folder('active'), requests });
    return { w, k, state, bareKey, emptyRun, activeRun };
  })();
  return EXPORTS;
}

test('IR1 [AC6; Decision 9]: export nostr of one own node, dry and for real, answers with the firmware folder empty as with firmware/active', async () => {
  const m = await exports_();
  emptyInForce(m.emptyRun, 'the export run');
  for (const id of ['node-dry', 'node']) {
    const a = X.data(m.emptyRun, id);
    const b = X.data(m.activeRun, id);
    assert(same(a, b), `${id}: the two answers are the same, times aside: ${firstDiff(a, b)}`);
  }
  assert(X.lettersOf(X.data(m.emptyRun, 'node')).length === 1, 'the real export answered its letter');
});

test('IR2 [AC6; Decision 9]: with the folder empty, a graph element only the graph concept reaches is a graph, and an element of another concept is not-a-graph', async () => {
  const m = await exports_();
  X.data(m.emptyRun, 'bare');
  X.refused(m.emptyRun, 'not-a-graph', 400, 'not-a-graph');
});

test('IR3 [AC6; Decision 9]: the uncarried reports are the same with the folder empty; HAS_TAG and AUTHORS between sent nodes aren\'t reported, an admin\'s CITES is', async () => {
  const m = await exports_();
  const a = X.reportsOf(X.data(m.emptyRun, 'links'), 'uncarried-relationship');
  const b = X.reportsOf(X.data(m.activeRun, 'links'), 'uncarried-relationship');
  assert(same(a, b), `the reports are the same: ${firstDiff(a, b)}`);
  const typeOf = (r) => r.type;
  assert(a.some((r) => typeOf(r) === 'CITES'), `Rex CITES Tom is reported; got ${show(a.map(typeOf))}`);
  assert(!a.some((r) => ['HAS_TAG', 'AUTHORS', 'REFERENCES'].includes(typeOf(r))), `no relationship of the nostr category is reported; got ${show(a.map(typeOf))}`);
});

// ── import nostr ──

const al = F.KEYS.alice;
const ia = F.letter(al, { kind: 39999, at: 1700000100, tags: [['d', 'item-a'], ['name', 'item a']] });
const ib = F.letter(al, { kind: 39999, at: 1700000101, tags: [['d', 'item-b'], ['name', 'item b']] });
const RELS = Object.freeze(Object.fromEntries(['IS_A_SUPERSET_OF', 'HAS_TAG', 'CITES', 'IMPORT', 'ANNOTATES']
  .map((type, i) => [type, F.relationshipLetter(al, { d: `rel-${type.toLowerCase()}`, from: F.addressOf(ia), to: F.addressOf(ib), type, at: 1700000200 + i })])));

function importState({ annotates = true } = {}) {
  const state = F.emptyGraph();
  H.seedFirmware(state, {
    ta: F.KEYS.ta.pubkey,
    list: { version: '9.9.9', at: '2026-12-01T00:00:00.000Z' },
    extra: [
      ...(annotates ? [{ slug: 'ANNOTATES', alias: 'ANNOTATES', category: 'editorial', firmware: true }] : []),
      { slug: 'CITES', alias: 'CITES', category: 'custom', firmware: false },
    ],
  });
  return state;
}

let IMPORTS = null;
function imports_() {
  if (IMPORTS) return IMPORTS;
  F.needDecl();
  const relays = { [F.PEER_RELAY]: F.relay([ia, ib, ...Object.values(RELS)]) };
  const request = F.imp('all', 'admin', { relay: F.PEER_RELAY, addresses: [ia, ib, ...Object.values(RELS)].map(F.addressOf) });
  const go = (label, state, which) => F.runImport({ state, relays, label, env: folder(which), requests: which === 'empty' ? [PROBE, request] : [request] });
  IMPORTS = {
    emptyRun: go('installed-firmware-import-empty', importState(), 'empty'),
    activeRun: go('installed-firmware-import-active', importState(), 'active'),
    without: go('installed-firmware-import-without', importState({ annotates: false }), 'empty'),
  };
  return IMPORTS;
}
const recorded = (r, type) => F.relsOf(r.state(), { type, from: F.addressOf(ia), to: F.addressOf(ib) }).length > 0;

test('IR4 [AC6; Decision 9]: import nostr, the folder empty, records IS_A_SUPERSET_OF and IMPORT, not HAS_TAG or an admin\'s CITES, and answers as with firmware/active', () => {
  const m = imports_();
  emptyInForce(m.emptyRun, 'the import run');
  emptyInForce(m.without, 'the import run without ANNOTATES');
  const a = F.data(m.emptyRun, 'all');
  const b = F.data(m.activeRun, 'all');
  for (const type of ['IS_A_SUPERSET_OF', 'IMPORT']) assert(recorded(m.emptyRun, type), `${type} between alice's two nodes is recorded`);
  for (const type of ['HAS_TAG', 'CITES']) assert(!recorded(m.emptyRun, type), `${type} is not recorded`);
  const outcomes = (d) => (d.events || []).map((e) => `${e.ref} ${e.outcome}`).sort();
  assert(JSON.stringify(outcomes(a)) === JSON.stringify(outcomes(b)) && JSON.stringify(a.counts) === JSON.stringify(b.counts), `the answers are the same: ${show([outcomes(a), outcomes(b)])}`);
  // Each run makes its own nodes, so an event's node (its new tapestryKey) differs between them.
  assert(same(a, b, ['node']), `and whole, keys aside: ${firstDiff(a, b, ['node'])}`);
});

test('IR5 [AC6; Decisions 3, 9]: both operations follow the graph: a listed ANNOTATES is recorded and isn\'t without its element; REFERENCES in another category is reported uncarried', async () => {
  const m = imports_();
  assert(recorded(m.emptyRun, 'ANNOTATES'), 'with its listed element, ANNOTATES is recorded');
  assert(!recorded(m.without, 'ANNOTATES'), 'without it, none is');
  // With a list (story graph-operations-first-slice #110): with none, every node under the assistant is taken for
  // firmware's, Rex among them, so the export leaves Rex's links alone.
  const { w, state } = await exportState({ change: { REFERENCES: { category: 'editorial' } }, list: { version: '1.0.0' } });
  const r = X.runExport({ ownEvents: w.ownEvents, lmdb: w.lmdb, state, label: 'installed-firmware-export-editorial', env: folder('empty'), requests: [PROBE, exp('links', 'owner', { graph: w.keys.petConceptGraph, dryRun: true })] });
  emptyInForce(r, 'the editorial export run');
  const found = X.reportsOf(X.data(r, 'links'), 'uncarried-relationship');
  assert(found.some((x) => x.type === 'REFERENCES'), `Rex REFERENCES Tom, left out before, is now reported; got ${show(found.map((x) => x.type))}`);
});

test('IR6 [AC6; Decision 9]: the three modules no longer require the files module, and both operations call the reader\'s ensure inside run', () => {
  const src = (rel) => fs.readFileSync(path.join(ROOT, 'src/operations/catalog', rel), 'utf8');
  for (const rel of ['import/_letters.js', 'export/_letters.js', 'export/_scope.js']) assert(!src(rel).includes('normalize/firmware'), `${rel} doesn't require the files module`);
  assert(fs.existsSync(READER), 'src/lib/installedFirmware.js exists');
  for (const rel of ['import/nostr.js', 'export/nostr.js']) {
    const text = src(rel);
    const at = text.indexOf('async run(');
    assert(at >= 0, `${rel} has a run`);
    const body = text.slice(at, at + 2000);
    const call = body.search(/installedFirmware['"]\)\.ensure\(/);
    assert(call >= 0, `${rel}'s run calls the reader's ensure`);
    // Review round 1, finding 6: after the input checks, before the first read of the graph.
    const first = rel === 'export/nostr.js' ? body.indexOf('refOf(') : body.indexOf("_relay').open(");
    assert(first > call, `${rel}'s run calls ensure before ${rel === 'export/nostr.js' ? 'refOf(' : "_relay').open("}`);
  }
});

test('IR7 [AC3, AC6; Decision 3; review round 1, finding 1]: with no list, another key\'s letter claiming CLASS_THREAD_TERMINATION doesn\'t rename it: a later z claim is still HAS_ELEMENT', () => {
  F.needDecl();
  const ta = F.KEYS.ta.pubkey;
  let mallory = null;
  for (let i = 0; i < 200 && !mallory; i += 1) { const k = F.keyFrom(`mallory-${i}`); if (k.pubkey < ta) mallory = k; }
  assert(mallory, 'a key whose pubkey sorts below the assistant\'s');
  const evil = F.letter(mallory, { kind: 39999, at: 1700000300, tags: [['d', 'evil'], ['name', 'evil'], ['z', `39998:${ta}:relationship-type`], ['json', JSON.stringify({
    word: { slug: 'evil', name: 'evil', wordTypes: ['word', 'relationshipType'] },
    relationshipType: { slug: 'CLASS_THREAD_TERMINATION', alias: 'EVIL', name: 'evil', category: 'nostr' },
  })]] });
  const item = F.letter(al, { kind: 39999, at: 1700000301, tags: [['d', 'in-set'], ['name', 'in set'], ['z', `39998:${ta}:set`]] });
  const state = F.emptyGraph();
  H.seedFirmware(state, { ta });
  const relays = { [F.PEER_RELAY]: F.relay([evil, item]) };
  const r1 = F.runImport({ state, relays, label: 'installed-firmware-import-evil', env: folder('empty'), requests: [PROBE, F.imp('evil', 'admin', { relay: F.PEER_RELAY, addresses: [F.addressOf(evil)] })] });
  emptyInForce(r1, 'the first import');
  const d1 = F.data(r1, 'evil');
  assert(d1.events.length === 1 && d1.events[0].outcome === 'recorded', `the letter is recorded; got ${show(d1.events)}`);
  assert(F.relsOf(r1.state(), { type: 'HAS_ELEMENT', from: `39999:${ta}:relationship-type-superset`, to: F.addressOf(evil) }).length === 1, 'its z claim joins it to the relationship-type concept');
  // A second child: its ensure loads the graph that now holds the letter.
  const r2 = F.runImport({ state: r1.state(), relays, label: 'installed-firmware-import-after-evil', env: folder('empty'), requests: [PROBE, F.imp('item', 'admin', { relay: F.PEER_RELAY, addresses: [F.addressOf(item)] })] });
  emptyInForce(r2, 'the second import');
  F.data(r2, 'item');
  const after = r2.state();
  assert(F.relsOf(after, { type: 'HAS_ELEMENT', from: `39999:${ta}:set-superset`, to: F.addressOf(item) }).length === 1, 'the later z claim is recorded as HAS_ELEMENT');
  assert(F.relsOf(after, { type: 'EVIL' }).length === 0, 'and nothing is written as EVIL');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
