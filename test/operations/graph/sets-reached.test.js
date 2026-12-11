'use strict';
/**
 * Whether a superset still reaches a set: unlink-set refuses by R6, and the writes that put something under a set refuse
 * or wait for one no superset reaches — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.md (AC1 to AC9, AC14, AC16)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.test-plan.md
 *
 * Stack-free: the real catalog, over test/helpers/classThreadSeed.js's reachGraph() (its header draws it), through
 * test/helpers/operationsHarness.js with the spy on. `rules check-brain`'s R6 runs in a child process over
 * test/helpers/cypherEngine.js, as check-brain.test.js runs it, since the harness's fake graph can't run its reads.
 * Each expectation names the case of the firmware specification's engine it takes its answer from (ADR 0101, Context 3;
 * the plan's table). The engine isn't in this repository, so no test loads it.
 *
 *   RS1  reachedBySuperset over REACH, called directly: reached or not, every parent of a level followed
 *   RS2  holdsOf: the elements and the sets a node holds, each counted once, and the first five of each by tapestryKey
 *   RS25 holdsOf reads the element link by the name the reader gives it
 *   RS23 the walk reads one level at a time, each node once, and ends on a loop
 *   RS3  (O1) an empty set leaves its last parent: unlinked, reached: false, the entry; the node stays as it was
 *   RS4  (O14) link-set puts it under a parent again, and create-element puts an element in it
 *   RS5  delete-set deletes a set under no parent, and one unlink-set left so
 *   RS6  check-brain's R6 over RS3's state names no Empties; over REACH it names the six the seed leaves unreached
 *   RS24 a set whose one element is a peer's node is refused not-empty, naming that element
 *   RS7  (O2, O3, O6, O7, O12) each refused not-empty, input set, no rule, naming what it holds; nothing changes
 *   RS8  a set of seven elements: the message counts seven and names the first five
 *   RS9  for each of RS7's cases, R6 over the graph with the link taken out by hand names the set
 *   RS10 (O4, O5, O9, O12b, O13) each unlinked, reached as the engine reads it
 *   RS11 the declaration: no guard, not-empty and no last-parent, repeatKey [set, parent]
 *   RS12 by the spy: the lock first, then the delete, then the reach is read; a refusal rolls it all back
 *   RS13 the race: another unlink took the set's other parent while this one waited for its lock: not-empty
 *   RS14 firmware-link and peer-link come before the reach is read
 *   RS15 reached on both outcomes, required by the result schema
 *   RS16 (O10) create-set under a parent no superset reaches: unreached-parent, nothing made
 *   RS17 (O10, O11) link-set under one: unreached-parent; under a reached parent: linked (O14)
 *   RS18 the repeats answer as before, ahead of unreached-parent                                   [guard]
 *   RS19 create-element, add-to-concept and move-element refuse such a set as they did before      [guard]
 *   RS20 by the spy: link-set, create-element, add-to-concept and move-element take the new locks
 *   RS21 the races: each write waits for the set's lock and sees the unlink; and the other way round
 *   RS22 the words: descriptions, the refusals' when, the catalog's rows, the skill
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/graphFake');
const CT = require('../../helpers/classThreadSeed');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph sets reached by a superset');

const GRAPH = '/api/tapestry/graph';
const PROP = CT.PROP;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TASK_ID = /\b[A-Z]\d+\.\d+/;
const FW_SET = 'fw:json-data-type/sets/numeric-types';
const FW_PARENT = 'fw:json-data-type/superset';

// ── the seed, once: every scenario starts from the same REACH, with the same keys ──
let SEED = null;
function seed() {
  if (SEED) return SEED;
  const g = CT.reachGraph();
  SEED = { g, k: g.keys, state: JSON.parse(JSON.stringify(g.state)) };
  return SEED;
}
const keyOf = (n) => seed().k[n];
const nameOf = (key) => seed().g.names[key] || key;
/** A copy of REACH in a directory of its own, `mutate(state, keys)` applied first. → the state file's path */
function reachFile(prefix, mutate = null) {
  const dir = tmp(`sets-reached-${prefix}-`);
  const state = JSON.parse(JSON.stringify(seed().state));
  if (mutate) mutate(state, seed().k);
  const file = path.join(dir, 'graph.json');
  G.writeState(file, state);
  return file;
}
const eidOf = (state, key) => (state.nodes.find((n) => n.props.tapestryKey === key) || {}).eid;
/** Take every class-thread link from `parent` to `set` out of a state, by hand. */
const cut = (parent, set) => (state, k) => {
  const from = eidOf(state, k[parent]);
  const to = eidOf(state, k[set]);
  state.rels = state.rels.filter((r) => !(r.type === PROP && r.from === from && r.to === to));
};

const post = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: `${GRAPH}/${op}`, caller, body });
const unlink = (id, set, parent) => post(id, 'unlink-set', { set: keyOf(set), parent: keyOf(parent) });
const linkSet = (id, set, parent) => post(id, 'link-set', { set: keyOf(set), parent: keyOf(parent) });

// ── the main run: one REACH, the calls in this order, each test's sets its own ──
const MAIN_REQUESTS = () => {
  const k = seed().k;
  return [
    unlink('rs3', 'Empties', 'Cats'),
    linkSet('rs4-link', 'Empties', 'Shelf'),
    post('rs4-element', 'create-element', { concept: k.cat, name: 'Kit in empties', set: k.Empties }),
    unlink('rs24-nest', 'Nest', 'Cats'),
    unlink('rs7-holders', 'Holders', 'Cats'),
    unlink('rs7-keepers', 'Keepers', 'Cats'),
    unlink('rs7-self', 'Self', 'Cats'),
    unlink('rs7-ring-a', 'Ring A', 'Cats'),
    unlink('rs7-ghost', 'Ghost', 'Cats'),
    unlink('rs7-house-cats', 'House cats', 'Cats'),
    unlink('rs8-crowd', 'Crowd', 'Cats'),
    post('rs19-create-element', 'create-element', { concept: k.cat, name: 'Stray kit', set: k.Strays }),
    post('rs19-add-to-concept', 'add-to-concept', { node: k.Tom, concept: k.cat, set: k.Strays }),
    post('rs19-move-element', 'move-element', { node: k.Felix, from: k.Twice, to: k.Strays }),
    unlink('rs10-twice', 'Twice', 'Cats'),
    unlink('rs10-knot-a', 'Knot A', 'Cats'),
    unlink('rs10-d14', 'D14', 'Side'),
    unlink('rs10-dogs', 'Dogs', 'Cats'),
    unlink('rs10-hybrid', 'Hybrid', 'Cats'),
    unlink('rs14-firmware', FW_SET, FW_PARENT),
    unlink('rs14-peer', 'Songbirds', 'Birds'),
    unlink('rs15-strays', 'Strays', 'Cats'),
    unlink('rs15-twice-side', 'Twice', 'Side'),
    unlink('rs15-extra', 'Extra', 'Cats'),
    unlink('rs15-extra-again', 'Extra', 'Cats'),
    unlink('rs15-lost', 'Lost', 'Cats'),
    post('rs16-strays', 'create-set', { parent: k.Strays, name: 'Under strays' }),
    post('rs16-adrift', 'create-set', { parent: k['Adrift A'], name: 'Under adrift' }),
    linkSet('rs17-bin', 'Bin', 'Strays'),
    linkSet('rs17-dogs', 'Dogs', 'Strays'),
    linkSet('rs17-drift', 'Drift', 'Cats'),
    linkSet('rs18-link', 'Lost child', 'Lost'),
    post('rs18-create', 'create-set', { parent: k.Lost, name: 'Lost child' }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ];
};

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const file = reachFile('main');
  const rs6 = reachFile('rs6');
  // One harness run installs one graph fake, so each state file has a run of its own.
  // What firmware made is read from the installed-firmware list (story graph-operations-first-slice #110, ADR 0110
  // Decision 11): the list the harness adds names the firmware link RS14 unlinks.
  const u = seed().g.uuids;
  const firmwareList = { nodes: [u[FW_PARENT], u[FW_SET]], relationships: [{ nodeFrom: { slug: u[FW_PARENT] }, relationshipType: { slug: PROP }, nodeTo: { slug: u[FW_SET] } }] };
  const r = S.runHarness({ spy: true, firmwareList, scenarios: [{ graphFake: { stateFile: file }, requests: MAIN_REQUESTS() }] }, { dir: path.dirname(file) });
  const r6 = S.runHarness({ scenarios: [{ graphFake: { stateFile: rs6 }, requests: [unlink('rs6', 'Empties', 'Cats')] }] }, { dir: path.dirname(rs6) });
  // delete-set reads what the fake's own Cypher can't, so RS5 runs every statement on the Cypher engine, as
  // delete-set.test.js does.
  const rs5 = reachFile('rs5');
  const k = seed().k;
  const r5 = S.runHarness({ scenarios: [{ graphFake: { stateFile: rs5, engine: 'cypher' }, requests: [
    post('rs5-flotsam', 'delete-set', { set: k.Flotsam }),
    unlink('rs5-unlink-spare', 'Spare', 'Cats'),
    post('rs5-spare', 'delete-set', { set: k.Spare }),
  ] }] }, { dir: path.dirname(rs5) });
  MAIN = { r, a: S.answered(r), a6: S.answered(r6), a5: S.answered(r5), file, rs6, rs5 };
  return MAIN;
}

// ── the spied run: the calls below, in this order, over a fresh REACH; each commits one transaction that locks ──
const SPIED = () => {
  const k = seed().k;
  return [
    linkSet('rs20-link-set', 'Bin', 'Shelf'),
    post('rs20-create-element-bin', 'create-element', { concept: k.cat, name: 'Kit in bin', set: k.Bin }),
    post('rs20-create-element-none', 'create-element', { concept: k.cat, name: 'Kit at the top' }),
    post('rs20-create-element-superset', 'create-element', { concept: k.cat, name: 'Kit in cats', set: k.Cats }),
    post('rs20-add-to-concept', 'add-to-concept', { node: k.Fido, concept: k.cat, set: k.Bin }),
    post('rs20-move-element', 'move-element', { node: k.Felix, from: k.Twice, to: k.Bin }),
  ];
};
let SIDE = null;
function side() {
  if (SIDE) return SIDE;
  const file = reachFile('side');
  const r = S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: SPIED() }] }, { dir: path.dirname(file) });
  SIDE = { r, a: S.answered(r), file };
  return SIDE;
}

// ── the races (as move-element.test.js's meanwhileAt): another write, run alone on a copy first, commits as this call
//    waits for the lock on `at` ──
const RACES = () => {
  const k = seed().k;
  const unlinkSolo = [unlink('other-solo', 'Solo', 'Cats')];
  return [
    { id: 'rs13', at: 'Pair', other: [unlink('other-pair', 'Pair', 'Shelf')], call: unlink('rs13', 'Pair', 'Cats') },
    { id: 'rs21a', at: 'Solo', other: unlinkSolo, call: post('rs21a', 'create-element', { concept: k.cat, name: 'Solo kit', set: k.Solo }) },
    { id: 'rs21b', at: 'Solo', other: unlinkSolo, call: post('rs21b', 'add-to-concept', { node: k.Fido, concept: k.cat, set: k.Solo }) },
    { id: 'rs21c', at: 'Solo', other: unlinkSolo, call: post('rs21c', 'move-element', { node: k.Felix, from: k.Twice, to: k.Solo }) },
    { id: 'rs21d', at: 'Solo', other: unlinkSolo, call: linkSet('rs21d', 'Bin', 'Solo') },
    { id: 'rs21e', at: 'Solo', other: unlinkSolo, call: post('rs21e', 'create-set', { parent: k.Solo, name: 'Under solo' }) },
    { id: 'rs21f', at: 'Solo', other: [post('other-solo-kit', 'create-element', { concept: k.cat, name: 'Solo kit', set: k.Solo })], call: unlink('rs21f', 'Solo', 'Cats') },
  ];
};
let RACE = null;
function races() {
  if (RACE) return RACE;
  const list = RACES();
  // The other writes, each group alone on a copy of REACH: one harness run for each state file.
  const others = new Map();
  for (const x of list) {
    const tag = x.other.map((q) => q.id).join('+');
    if (!others.has(tag)) {
      const file = reachFile(`other-${others.size}`);
      const o = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: x.other }] }, { dir: path.dirname(file) }));
      for (const q of x.other) assert(o.req(q.id).status === 200, `${x.id}: the other write ${q.id} must succeed alone first; got ${o.req(q.id).status} ${show(o.req(q.id).body).slice(0, 300)}`);
      others.set(tag, file);
    }
    x.otherFile = others.get(tag);
  }
  const runs = {};
  const answers = {};
  for (const x of list) {
    const file = reachFile(x.id);
    const s = S.readState(file);
    const done = S.readState(x.otherFile);
    s.failures = { ...(s.failures || {}), meanwhile: { at: keyOf(x.at), graph: { nodes: done.nodes, rels: done.rels, nextEid: done.nextEid } } };
    G.writeState(file, s);
    const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [x.call] }] }, { dir: path.dirname(file) }));
    answers[x.id] = a.req(x.id);
    runs[x.id] = { ...x, file, from: s.log.length };
  }
  RACE = { a: { req: (id) => answers[id] }, runs };
  return RACE;
}

// ── a child process: _sets.js's reads called directly over REACH, each call's reads counted ──
let DIRECT = null;
function direct() {
  if (DIRECT) return DIRECT;
  const file = reachFile('direct');
  const k = seed().k;
  const nobody = crypto.randomUUID();
  const reach = ['Empties', 'Holders', 'Twice', 'Ring A', 'Ring B', 'Knot A', 'Self', 'D14', 'House cats', 'Ghost', 'Hybrid', 'Cats', 'Dogs', 'Strays', 'Lost', 'Lost child', 'Adrift A', 'Adrift B', 'Card set C', 'Old note', 'Headless', 'G'];
  const holds = ['Holders', 'Keepers', 'Crowd', 'Self', 'Empties', 'Kittens', 'Nest'];
  const script = `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
(async () => {
  const out = { reach: {}, holds: {} };
  try {
    const { readerOver } = require(ROOT + '/test/helpers/graphFake.js');
    const Sets = require(ROOT + '/src/operations/catalog/graph/_sets.js');
    const state = JSON.parse(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8'));
    const over = readerOver(state);
    let reads = 0;
    const read = async (c, p) => { reads++; return over(c, p); };
    const keys = ${JSON.stringify(Object.fromEntries([...reach, ...holds].map((n) => [n, k[n]])))};
    keys['(no node)'] = ${JSON.stringify(nobody)};
    out.has = { reachedBySuperset: typeof Sets.reachedBySuperset, holdsOf: typeof Sets.holdsOf };
    if (typeof Sets.reachedBySuperset === 'function') {
      for (const n of [...${JSON.stringify(reach)}, '(no node)']) { reads = 0; const r = await Sets.reachedBySuperset(read, keys[n]); out.reach[n] = { ...r, reads }; }
    }
    if (typeof Sets.holdsOf === 'function') {
      for (const n of ${JSON.stringify(holds)}) out.holds[n] = await Sets.holdsOf(read, keys[n]);
    }
  } catch (err) { out.error = String(err && err.stack || err); }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(path.dirname(file)), timeout: 120000, maxBuffer: 1 << 26 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child wrote no result: ${(child.stderr || '').slice(-800)}`);
  DIRECT = JSON.parse(line);
  return DIRECT;
}
function needDirect(what) {
  const d = direct();
  assert(!d.error, `${what}: the child failed: ${d.error}`);
  assert(d.has.reachedBySuperset === 'function' && d.has.holdsOf === 'function', `${what}: _sets.js exports reachedBySuperset and holdsOf (ADR 0101 Decisions 2 and 3); got ${show(d.has)}`);
  return d;
}

// ── rules check-brain's R6, in a child process over the cypher engine ──
/** Each state file's check-brain answer for `rules`: { label: { violations, error } }. */
function brain(files, rules) {
  const script = `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const E = require(ROOT + '/test/helpers/cypherEngine');
const OPS = require(ROOT + '/src/operations');
const graph = require(ROOT + '/src/operations/graph.js');
const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
const files = ${JSON.stringify(files)};
(async () => {
  const out = {};
  for (const [label, file] of Object.entries(files)) {
    const state = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    graph.read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [KEY_RULE] : E.run(state, q, p || {}, { write: false }).rows);
    try {
      const o = OPS.findOperation('rules', 'check-brain');
      const got = await OPS.callOperation(o, { scope: 'graph', rules: ${JSON.stringify(rules)}, limit: '200' }, { via: 'http', caller: { role: 'admin', pubkey: null } }, { source: 'query' });
      out[label] = got.status === 200 ? { violations: got.body.data.violations.map((v) => ({ rule: v.rule, code: v.code, key: v.subject && v.subject.key })) } : { error: JSON.stringify(got.body).slice(0, 500) };
    } catch (err) { out[label] = { error: String(err && err.stack || err) }; }
  }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('sets-reached-brain-')), timeout: 240000, maxBuffer: 1 << 26 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the check-brain child wrote no result: ${(child.stderr || '').slice(-800)}`);
  const out = JSON.parse(line);
  for (const [label, x] of Object.entries(out)) assert(!x.error, `check-brain over ${label} failed: ${x.error}`);
  return out;
}
const r6Names = (x) => x.violations.filter((v) => v.rule === 'r6').map((v) => nameOf(v.key)).sort();

// ── reading answers and states ──
const graphOf = (file = main().file) => S.readState(file);
const links = (state, parent, set) => CT.relsBetween(state, keyOf(parent), keyOf(set));
const elementLinks = (state, parent, child) => CT.relsBetween(state, keyOf(parent), keyOf(child), 'HAS_ELEMENT');
const nodeIn = (state, key) => state.nodes.find((n) => n.props.tapestryKey === key) || null;
const entriesNaming = (state, ...names) => S.entriesOf(state).filter((e) => names.every((n) => (e.keys || []).includes(keyOf(n))));
const canon = (x) => JSON.stringify(x, (key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v));
const same = (a, b) => canon(a) === canon(b);
function said(x) { return typeof x.body === 'string' ? x.body.slice(0, 200) : show(x.body).slice(0, 500); }
function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} must answer 200; got ${x.status} ${said(x)}`);
  return x.body.data;
}
function refused(a, id, status, code) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: ${status} ${code}; got ${x.status} ${said(x)}`);
  assert(typeof x.body.error === 'string' && x.body.error.trim(), `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}
const mainOk = (id) => ok(main().a, id);
const mainRefused = (id, status, code) => refused(main().a, id, status, code);
/** Whether `text` names the node `n`: its tapestryKey, or its name. */
const names = (text, n) => String(text).includes(keyOf(n)) || String(text).includes(String(nodeIn(seed().state, keyOf(n)).props.name || n));
/** Whether `text` says `count` of `noun` (element, set), as digits: "no sets", "1 element", "7 elements". */
function counts(text, count, noun) {
  const t = String(text);
  if (count === 0) return new RegExp(`\\bno ${noun}s\\b|\\b0 ${noun}s\\b`).test(t);
  return new RegExp(`\\b${count} ${noun}${count === 1 ? '' : 's'}\\b`).test(t);
}
/** The steps of each transaction in a log: [{ end, error, steps }]. */
function transactions(log, from = 0) {
  const out = [];
  let cur = null;
  for (const l of log.slice(from)) {
    if (l.call === 'begin') cur = { steps: [] };
    else if (l.call === 'commit' || l.call === 'rollback') { if (cur) out.push({ end: l.call, error: l.error || null, steps: cur.steps }); cur = null; } else if (cur) cur.steps.push(l);
  }
  return out;
}
const isLock = (s) => s.call === 'tx.run' && s.kind === 'copies';
const lockKeys = (steps) => steps.filter(isLock).map((s) => (Array.isArray(s.keys) && s.keys.length === 1 ? nameOf(s.keys[0]) : show(s.keys)));
const isDelete = (s) => s.call === 'tx.run' && s.kind === 'delete';
const readsInit = (s) => s.call === 'tx.read' && (s.rels || []).some((r) => /IS_THE_CONCEPT_FOR/.test(r.rel));
// The reach's read walks up by IS_A_SUPERSET_OF and asks of each node whether an IS_THE_CONCEPT_FOR link ends at it: it
// reads both. requireEnds and the firmware-link check read IS_THE_CONCEPT_FOR alone, before the DELETE.
const readsReach = (s) => readsInit(s) && (s.rels || []).some((r) => /IS_A_SUPERSET_OF/.test(r.rel));
const readsHolds = (s) => s.call === 'tx.read' && (s.rels || []).some((r) => r.dir === 'down' && /HAS_ELEMENT/.test(r.rel) && /IS_A_SUPERSET_OF/.test(r.rel));
const metAt = (state, from, at) => transactions(state.log, from).some((t) => t.steps.some((st) => st.call === 'meanwhile' && st.at === at));

// ── AC1: reached, and what a node holds ──
test('RS1 [AC1]: reachedBySuperset reads reached as the engine does: an IS_THE_CONCEPT_FOR link at the node or above it, no label read', () => {
  const d = needDirect('RS1');
  // The answer is { reached, path } and nothing else: no operation reads which superset the walk met (ADR 0101 Decision
  // 2); path is story #102's (ADR 0102 Decision 7), an array when reached and null when not. loops.test.js LP21 holds
  // what each path is.
  const only = (r) => r && same(Object.keys(r).filter((x) => x !== 'reads').sort(), ['path', 'reached']) && (r.reached ? Array.isArray(r.path) : r.path === null);
  // Ghost and Hybrid list Old note, an element under nothing, as their first parent and Cats as their second: a walk
  // that follows only the first parent of a level reads them as unreached.
  for (const n of ['Empties', 'Holders', 'Twice', 'Ring B', 'Knot A', 'Self', 'D14', 'House cats', 'Ghost', 'Hybrid']) {
    const r = d.reach[n];
    assert(only(r) && r.reached === true, `${n} is reached, and the answer says only that and its path; got ${show(r)}`);
  }
  for (const n of ['Cats', 'Dogs']) {
    const r = d.reach[n];
    assert(only(r) && r.reached === true, `${n}, a concept's superset, is reached at itself (O9); got ${show(r)}`);
  }
  for (const n of ['Strays', 'Lost', 'Lost child', 'Adrift A', 'Adrift B', 'Card set C', 'Old note', 'Headless', '(no node)', 'G']) {
    const r = d.reach[n];
    assert(only(r) && r.reached === false, `${n} is not reached${n === 'Headless' ? ' (labelled Superset, which isn\'t read: no header points to it)' : ''}; got ${show(r)}`);
  }
});

test('RS2 [AC1]: holdsOf counts the elements and the sets a node holds, whoever wrote them, and names the first five of each by tapestryKey', () => {
  const d = needDirect('RS2');
  const h = d.holds;
  const firstNames = (x) => (x.first || []).map((f) => f.name);
  const firstKeys = (x) => (x.first || []).map((f) => f.tapestryKey);
  assert(h.Holders.elements.count === 1 && h.Holders.sets.count === 0 && same(firstNames(h.Holders.elements), ['Tom']) && same(firstKeys(h.Holders.elements), [keyOf('Tom')]), `Holders: one element, Tom, counted once though two copies of its link run to it, and no set; got ${show(h.Holders)}`);
  assert(h.Keepers.elements.count === 0 && h.Keepers.sets.count === 1 && same(firstNames(h.Keepers.sets), ['Kittens']), `Keepers: no element, one set, Kittens; got ${show(h.Keepers)}`);
  assert(h.Crowd.elements.count === 7 && h.Crowd.sets.count === 0 && same(firstNames(h.Crowd.elements), ['C1', 'C2', 'C3', 'C4', 'C5']), `Crowd: seven elements, C1 to C5 named; got ${show(h.Crowd)}`);
  assert(h.Self.elements.count === 0 && h.Self.sets.count === 1 && same(firstNames(h.Self.sets), ['Self']), `Self: one set, itself (O7); got ${show(h.Self)}`);
  assert(h.Empties.elements.count === 0 && h.Empties.sets.count === 0 && !firstNames(h.Empties.elements).length && !firstNames(h.Empties.sets).length, `Empties: nothing; got ${show(h.Empties)}`);
  assert(h.Kittens.elements.count === 0 && h.Kittens.sets.count === 0, `Kittens: its link to G, a change entry, counts for nothing; got ${show(h.Kittens)}`);
  assert(h.Nest.elements.count === 1 && same(firstNames(h.Nest.elements), ['Wren']), `Nest: Wren, a peer's node, counts (ADR 0101 Decision 21); got ${show(h.Nest)}`);
});

test('RS23 [AC1]: the walk reads a level at a time, each node once, and ends on a loop', () => {
  const d = needDirect('RS23');
  assert(d.reach['Adrift A'].reads <= 3, `Adrift A, a loop of two nothing reaches: at most one read for each node and one more; got ${d.reach['Adrift A'].reads}`);
  assert(d.reach.D14.reads <= 15, `D14, two levels below Cats through Side and fourteen through D01: at most fifteen reads; got ${d.reach.D14.reads}`);
  assert(d.reach.Cats.reads === 1, `Cats' superset: one read; got ${d.reach.Cats.reads}`);
  for (const n of ['Ring A', 'Knot A', 'Self']) assert(d.reach[n] && d.reach[n].reached === true, `${n}, on a loop under Cats, ends reached; got ${show(d.reach[n])}`);
});

// ADR 0093: a statement reads its relationship types from the reader. A firmware that calls the element link HOLDS, over
// the Cypher engine in a child of its own, so the reader loads fresh.
test('RS25 [AC1, AC3]: holdsOf counts the element link by the name the reader gives it, not HAS_ELEMENT', () => {
  const dir = tmp('sets-reached-term-');
  const script = `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
(async () => {
  const out = {};
  try {
    const E = require(ROOT + '/test/helpers/cypherEngine');
    const H = require(ROOT + '/test/helpers/installedFirmwareGraph');
    const { emptyState } = require(ROOT + '/test/helpers/graphFake');
    const R = require(ROOT + '/src/lib/installedFirmware.js');
    const Sets = require(ROOT + '/src/operations/catalog/graph/_sets.js');
    const state = emptyState();
    H.seedFirmware(state, { change: { CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } } });
    const add = (name, labels) => { const n = { eid: state.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode', ...labels], props: { tapestryKey: name + '-key', name, uuid: '39999:' + H.TA + ':' + name } }; state.nodes.push(n); return n; };
    const link = (a, type, b) => state.rels.push({ eid: state.nextEid++, type, from: a.eid, to: b.eid, props: {} });
    const box = add('Box', ['Set']);
    link(box, 'HOLDS', add('Pebble', []));
    link(box, 'IS_A_SUPERSET_OF', add('Inner', ['Set']));
    const read = async (cypher, params) => E.run(state, cypher, params || {}, { write: false }).rows;
    await R.ensure(read);
    out.term = Sets.aliases().TERM;
    out.held = await Sets.holdsOf(read, 'Box-key');
  } catch (err) { out.error = String(err && err.stack || err); }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`;
  const env = { ...S.childEnv(dir), TAPESTRY_FIRMWARE_DIR: path.join(ROOT, 'firmware/active') };
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env, timeout: 120000, maxBuffer: 1 << 26 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child wrote no result: ${(child.stderr || '').slice(-800)}`);
  const out = JSON.parse(line);
  assert(!out.error, `the child failed: ${out.error}`);
  assert(out.term === 'HOLDS', `(the reader names the element link HOLDS after its load; got ${show(out.term)})`);
  const h = out.held;
  assert(h.elements.count === 1 && same(h.elements.first.map((x) => x.name), ['Pebble']), `Box holds one element, Pebble, by its HOLDS link; got ${show(h)}`);
  assert(h.sets.count === 1 && same(h.sets.first.map((x) => x.name), ['Inner']), `and one set, Inner; got ${show(h)}`);
});

// ── AC2: an empty set leaves its last parent ──
test('RS3 [AC2, O1]: the owner unlinks Empties from Cats, its last parent: unlinked, reached false, the entry; the node stays as it was', () => {
  const d = mainOk('rs3');
  const k = seed().k;
  assert(d.outcome === 'unlinked' && d.reached === false, `unlinked, reached: false; got ${show(d)}`);
  assert(d.change && UUID.test(d.change.id) && same(d.change.changes, [{ change: 'set-unlinked', type: PROP, from: k.Cats, to: k.Empties }]), `its set-unlinked entry; got ${show(d.change)}`);
  const after = graphOf(main().rs6);
  const was = nodeIn(seed().state, k.Empties);
  const is = nodeIn(after, k.Empties);
  assert(is && same(is.labels, was.labels) && same(is.props, was.props), `Empties is there with its labels, address, key and properties as they were; was ${show(was)}, is ${show(is)}`);
  assert(links(after, 'Cats', 'Empties') === 0 && CT.parentsOf(after, k.Empties).length === 0, 'it is under no parent');
  assert(elementLinks(after, 'fw:set/superset', 'Empties') === 1, 'and still an element of the set concept\'s superset');
  const tags = (s) => s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === eidOf(s, k.Empties)).map((r) => r.to).sort();
  assert(same(tags(after), tags(seed().state)), 'its tags are as they were');
});

test('RS4 [AC2, O14]: link-set puts the unreached Empties under Shelf, and create-element then puts an element in it', () => {
  mainOk('rs3');
  const l = mainOk('rs4-link');
  assert(l.outcome === 'linked', `linked; got ${show(l)}`);
  const e = mainOk('rs4-element');
  assert(e.outcome === 'created' && same(e.element.parents, [keyOf('Empties')]), `an element of cat is made in Empties; got ${show(e)}`);
});

test('RS5 [AC2]: delete-set deletes Flotsam, a set under no parent, and Spare once unlink-set took it out from under Cats', () => {
  const g = graphOf(main().rs5);
  ok(main().a5, 'rs5-flotsam');
  assert(!nodeIn(g, keyOf('Flotsam')), 'Flotsam is gone (a guard: it passes before the build)');
  const u = ok(main().a5, 'rs5-unlink-spare');
  assert(u.outcome === 'unlinked' && u.reached === false, `Spare leaves Cats, unreached; got ${show(u)}`);
  ok(main().a5, 'rs5-spare');
  assert(!nodeIn(g, keyOf('Spare')), 'Spare is gone');
});

test('RS6 [AC2, AC16]: check-brain\'s R6 names no Empties once RS3 unlinked it, and over REACH names the six the seed leaves unreached', () => {
  ok(main().a6, 'rs6');
  const b = brain({ rs3: main().rs6, reach: reachFile('rs6-reach') }, ['r6', 'r9', 'r1']);
  const empties = b.rs3.violations.filter((v) => v.key === keyOf('Empties'));
  assert(!empties.length, `no finding names Empties (O1); got ${show(empties)}`);
  assert(same(r6Names(b.reach), ['Adrift A', 'Adrift B', 'Card set C', 'D13', 'Lost', 'Old note']), `over REACH, R6 names Lost, Adrift A, Adrift B, Old note, Card set C and D13 (thirteen sets below Cats, past check-brain's twelve), and no other; got ${show(r6Names(b.reach))}`);
});

// ── AC3: refused when the set would hold something no superset reaches ──
const REFUSED = [
  // [id, set, case, elements held, sets held, names held]
  ['rs7-holders', 'Holders', 'O2', 1, 0, ['Tom']],
  ['rs7-keepers', 'Keepers', 'O3', 0, 1, ['Kittens']],
  ['rs7-self', 'Self', 'O7', 0, 1, ['Self']],
  ['rs7-ring-a', 'Ring A', 'O6', 0, 1, ['Ring B']],
  ['rs7-ghost', 'Ghost', 'O12', 1, 0, ['Casper']],
  ['rs7-house-cats', 'House cats', 'O12', 1, 0, ['Mittens']],
];

test('RS24 [AC3, Decision 21]: Nest, whose one element is a peer\'s node, is refused not-empty from Cats, naming that element', () => {
  const b = mainRefused('rs24-nest', 409, 'not-empty');
  assert(names(b.error, 'Wren'), `it names Wren; got ${show(b.error)}`);
  assert(links(graphOf(), 'Cats', 'Nest') === 1, 'Nest is still under Cats');
});

test('RS7 [AC3]: each set that would hold something no superset reaches is refused not-empty, input set, no rule, naming what it holds', () => {
  const g = graphOf();
  for (const [id, set, ocase, elements, sets, held] of REFUSED) {
    const b = mainRefused(id, 409, 'not-empty');
    assert(b.input === 'set' && b.rule === undefined, `${id} (${ocase}): input set and no rule; got ${show(b)}`);
    assert(names(b.error, set) && names(b.error, 'Cats'), `${id}: it names the set, ${set}, and Cats, the parent it stays under; got ${show(b.error)}`);
    assert(counts(b.error, elements, 'element') && counts(b.error, sets, 'set'), `${id}: it counts ${elements} element(s) and ${sets} set(s); got ${show(b.error)}`);
    for (const n of held) assert(names(b.error, n), `${id}: it names ${n}; got ${show(b.error)}`);
    assert(/link-set/.test(b.error), `${id}: it gives the way on, graph link-set; got ${show(b.error)}`);
    assert(links(g, 'Cats', set) === 1 && !entriesNaming(g, 'Cats', set).length, `${id}: ${set} is still under Cats, and nothing was recorded`);
  }
});

test('RS8 [AC3]: Crowd, seven elements: the message counts seven and names C1 to C5, and not C6 or C7', () => {
  const b = mainRefused('rs8-crowd', 409, 'not-empty');
  assert(counts(b.error, 7, 'element'), `it counts seven elements; got ${show(b.error)}`);
  for (const n of ['C1', 'C2', 'C3', 'C4', 'C5']) assert(names(b.error, n), `it names ${n}; got ${show(b.error)}`);
  for (const n of ['C6', 'C7']) assert(!names(b.error, n), `it doesn't name ${n}; got ${show(b.error)}`);
  assert(/the first 5 by tapestryKey/.test(b.error), `it says it names only the first 5 by tapestryKey; got ${show(b.error)}`);
});

test('RS9 [AC3, AC16]: for each refused case, R6 over the graph with the link taken out by hand names the set; over REACH it doesn\'t', () => {
  const files = { reach: reachFile('rs9-reach') };
  for (const [id, set] of REFUSED) files[id] = reachFile(`rs9-${id}`, cut('Cats', set));
  files['rs24-nest'] = reachFile('rs9-nest', cut('Cats', 'Nest'));
  const b = brain(files, ['r6']);
  for (const [id, set] of [...REFUSED, ['rs24-nest', 'Nest']]) {
    const v = b[id].violations.filter((x) => x.rule === 'r6' && x.key === keyOf(set));
    assert(v.length && v.every((x) => x.code === 'not-a-set'), `${id}: R6 names ${set}, not-a-set, once the link from Cats is gone; got ${show(r6Names(b[id]))}`);
    assert(!b.reach.violations.some((x) => x.key === keyOf(set)), `over REACH, R6 doesn't name ${set}`);
  }
});

// ── AC4: allowed when the set stays reached ──
test('RS10 [AC4]: each set that stays reached is unlinked, reached as the engine reads it', () => {
  const g = graphOf();
  const cases = [
    ['rs10-twice', 'Twice', 'Cats', true, 'O4'],
    ['rs10-knot-a', 'Knot A', 'Cats', true, 'O5'],
    ['rs10-d14', 'D14', 'Side', true, 'O13'],
    ['rs10-dogs', 'Dogs', 'Cats', true, 'O9'],
    ['rs10-hybrid', 'Hybrid', 'Cats', false, 'O12b'],
  ];
  for (const [id, set, parent, reached, ocase] of cases) {
    const d = mainOk(id);
    assert(d.outcome === 'unlinked' && d.reached === reached, `${id} (${ocase}): unlinked, reached ${reached}; got ${show(d)}`);
    assert(links(g, parent, set) === 0, `${id}: the link from ${parent} is gone`);
  }
  assert(elementLinks(g, 'Twice', 'Felix') === 1 && elementLinks(g, 'Dogs', 'Fido') === 1 && elementLinks(g, 'D14', 'Deep') === 1, 'Felix, Fido and Deep are where they were');
  assert(links(g, 'Old note', 'Hybrid') === 1, 'Old note ─▶ Hybrid is still there');
});

// ── AC5: one judging, after the delete ──
function entryOf(list) {
  const ops = (list.body.data && list.body.data.operations) || [];
  return (group, name) => ops.find((o) => o.group === group && o.name === name) || null;
}

test('RS11 [AC5]: unlink-set declares no guard, refuses not-empty and no longer last-parent, and repeats by set and parent', () => {
  const e = entryOf(main().a.req('list'))('graph', 'unlink-set');
  assert(e, 'graph unlink-set is listed for an admin');
  assert(Array.isArray(e.guards) && e.guards.length === 0, `no guard; got ${show(e.guards)}`);
  const codes = e.refusals.map((x) => x.code);
  for (const c of ['unknown-node', 'not-a-set', 'not-a-parent', 'firmware-link', 'peer-link', 'not-empty']) assert(codes.includes(c), `its refusals hold ${c}; got ${show(codes)}`);
  assert(!codes.includes('last-parent'), `and not last-parent; got ${show(codes)}`);
  assert(e.refusals.find((x) => x.code === 'not-empty').status === 409, 'not-empty is a 409');
  assert(same(e.repeatKey, ['set', 'parent']), `repeatKey [set, parent]; got ${show(e.repeatKey)}`);
});

test('RS12 [AC5]: by the spy, the lock first, then the delete, then the reach is read; a refusal rolls it all back', () => {
  const g = graphOf();
  const txs = transactions(g.log);
  const holders = txs.filter((t) => t.end === 'rollback' && lockKeys(t.steps)[0] === 'Holders');
  assert(holders.length === 1, `one rolled-back transaction starts with the lock on Holders; got ${holders.length}`);
  const steps = holders[0].steps;
  assert(isLock(steps[0]), `its first statement is the lock; got ${show(steps[0])}`);
  const del = steps.findIndex(isDelete);
  const reach = steps.findIndex(readsReach);
  assert(del >= 0 && reach > del && !steps.slice(0, del).some(readsReach), `the DELETE comes before the read of whether Holders is reached; got ${show(steps.map((s) => (s.call === 'tx.run' ? s.kind : `read ${(s.rels || []).map((r) => r.rel).join(',')}`)))}`);
  assert(same(nodeIn(g, keyOf('Holders')).props, nodeIn(seed().state, keyOf('Holders')).props), 'Holders\' properties are as they were');
  const empties = txs.find((t) => t.end === 'commit' && lockKeys(t.steps)[0] === 'Empties' && t.steps.some(isDelete));
  assert(empties, 'RS3\'s transaction is in the log');
  const d2 = empties.steps.findIndex(isDelete);
  assert(!empties.steps.slice(0, d2).some(readsHolds), `no read of what Empties holds comes before the DELETE; got ${show(empties.steps.slice(0, d2).map((s) => s.query))}`);
});

test('RS13 [AC5]: another unlink took Pair out from under Shelf while this one waited for Pair\'s lock: refused not-empty, naming Luna and Cats', () => {
  const { a, runs } = races();
  const x = runs.rs13;
  const b = refused(a, 'rs13', 409, 'not-empty');
  assert(names(b.error, 'Luna') && names(b.error, 'Cats'), `it names Luna and Cats; got ${show(b.error)}`);
  const s = S.readState(x.file);
  assert(metAt(s, x.from, keyOf('Pair')), 'the call waited for Pair\'s lock (failures.meanwhile fired in its transaction)');
  assert(links(s, 'Cats', 'Pair') === 1 && links(s, 'Shelf', 'Pair') === 0, 'Pair is still under Cats, and under nothing else');
});

test('RS14 [AC5]: firmware-link and peer-link come before the reach is read', () => {
  mainRefused('rs14-firmware', 409, 'firmware-link');
  mainRefused('rs14-peer', 409, 'peer-link');
  const g = graphOf();
  assert(links(g, FW_PARENT, FW_SET) === 1 && links(g, 'Birds', 'Songbirds') === 1, 'both links are still there');
});

// ── AC6: reached on both outcomes ──
test('RS15 [AC6]: reached is declared, required, and answered on both outcomes', () => {
  const e = entryOf(main().a.req('list'))('graph', 'unlink-set');
  const sch = e.result.schema;
  assert(sch.required.includes('reached') && sch.properties.reached && sch.properties.reached.type === 'boolean', `the result declares reached, a boolean, required; got ${show({ required: sch.required, reached: sch.properties.reached })}`);
  const cases = [
    ['rs15-strays', 'already-unlinked', false],
    ['rs15-twice-side', 'already-unlinked', true],
    ['rs15-extra', 'unlinked', false],
    ['rs15-extra-again', 'already-unlinked', false],
    // Lost, which an old route left under no superset, holds Waif and Lost child: reached false need not mean empty.
    ['rs15-lost', 'already-unlinked', false],
  ];
  for (const [id, outcome, reached] of cases) {
    const d = mainOk(id);
    assert(d.outcome === outcome && d.reached === reached, `${id}: ${outcome}, reached ${reached}; got ${show(d)}`);
  }
  assert(mainOk('rs15-extra-again').change === null, 'the repeat records nothing');
});

// ── AC7: create-set and link-set refuse a parent no superset reaches ──
test('RS16 [AC7, O10]: create-set under Strays, and under Adrift A, is refused unreached-parent; nothing is made', () => {
  const g = graphOf();
  for (const [id, parent, made] of [['rs16-strays', 'Strays', 'Under strays'], ['rs16-adrift', 'Adrift A', 'Under adrift']]) {
    const b = mainRefused(id, 409, 'unreached-parent');
    assert(b.input === 'parent' && names(b.error, parent), `${id}: input parent, naming ${parent}; got ${show(b)}`);
    assert(/graph link-set/.test(b.error) && /graph delete-set/.test(b.error), `${id}: the way on names graph link-set and graph delete-set; got ${show(b.error)}`);
    assert(!g.nodes.some((n) => n.props.name === made), `${id}: no node named ${made} was made`);
  }
  assert(!S.entriesOf(g).some((e) => (e.keys || []).includes(keyOf('Strays')) || (e.keys || []).includes(keyOf('Adrift A'))), 'and no entry names either parent');
});

test('RS17 [AC7, O10, O11, O14]: link-set under Strays is refused unreached-parent, for a set and for a concept\'s superset; under Cats it links', () => {
  const g = graphOf();
  for (const [id, set] of [['rs17-bin', 'Bin'], ['rs17-dogs', 'Dogs']]) {
    const b = mainRefused(id, 409, 'unreached-parent');
    assert(b.input === 'parent' && names(b.error, 'Strays'), `${id}: input parent, naming Strays; got ${show(b)}`);
    assert(links(g, 'Strays', set) === 0, `${id}: nothing is linked under Strays`);
  }
  const d = mainOk('rs17-drift');
  assert(d.outcome === 'linked' && links(g, 'Cats', 'Drift') === 1, `Drift, unreached, is linked under Cats (a guard); got ${show(d)}`);
});

test('RS18 [AC7] (guard): the repeats answer as before, ahead of unreached-parent', () => {
  assert(mainOk('rs18-link').outcome === 'already-linked', 'link-set of Lost child under Lost answers already-linked');
  assert(mainOk('rs18-create').outcome === 'already-exists', 'create-set of "Lost child" under Lost answers already-exists');
});

// ── AC8: create-element, add-to-concept and move-element refuse as they did ──
/**
 * Each refusal as the same call gave it on the tests commit, before the build (the plan's RS19 snapshot), tapestryKeys
 * written <name>.
 */
const RS19_SNAPSHOT = {
  'rs19-create-element': {
    status: 409, code: 'not-in-class-thread', input: 'set',
    error: '"Strays" (<Strays>), which set names, isn\'t in the class thread of "cat" (39998:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:cat): no chain of class-thread links runs down to it from that concept\'s superset, <Cats>. Pass a set below that superset, or link this one under it first (graph link-set). Nothing changed.',
  },
  'rs19-add-to-concept': {
    status: 409, code: 'not-in-class-thread', input: 'set',
    error: '"Strays" (<Strays>), which set names, isn\'t in the class thread of "cat" (39998:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:cat): no chain of class-thread links runs down to it from that concept\'s superset, <Cats>. Pass a set below that superset, or link this one under it first (graph link-set). Nothing changed.',
  },
  'rs19-move-element': {
    status: 409, code: 'different-concepts', input: 'to',
    error: '"Twice" (39999:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:twice, tapestryKey <Twice>), which from names, is in the class thread of "cat" (39998:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:cat, tapestryKey <cat>); "Strays" (39999:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:strays, tapestryKey <Strays>), which to names, is in no concept\'s class thread. No concept but word has both in its class thread, so moving "Felix" (39999:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:felix, tapestryKey <Felix>) between them would change its concepts, which a move never does. Nothing changed. No concept a node can be put in has <Strays> in its class thread, so pass as to a set or superset of a concept the node is in.',
  },
};
/** A text with each seeded tapestryKey written <name>, so a snapshot holds across seeds. */
function byName(text) {
  let t = String(text);
  for (const [n, key] of Object.entries(seed().k)) t = t.split(key).join(`<${n}>`);
  return t;
}

test('RS19 [AC8] (guard): create-element, add-to-concept and move-element refuse a set no superset reaches as they did before the build', () => {
  for (const [id, want] of Object.entries(RS19_SNAPSHOT)) {
    const x = main().a.req(id);
    const got = { status: x.status, code: x.body && x.body.code, input: x.body && x.body.input, error: byName(x.body && x.body.error) };
    assert(same(got, want), `${id}: the refusal is the one given before the build; got ${show(got)}, wanted ${show(want)}`);
  }
});

// ── AC9: the locks ──
/** The transaction the spied call `id` committed: the i-th that takes a lock is the i-th call's. */
function spiedTx(id) {
  const s = side();
  const g = S.readState(s.file);
  const ids = SPIED().map((q) => q.id);
  const txs = transactions(g.log).filter((t) => t.end === 'commit' && t.steps.some(isLock));
  assert(txs.length === ids.length, `each spied call commits one transaction that locks; got ${txs.length} for ${ids.length} calls: ${show(ids.map((i) => `${i} ${s.a.req(i).status}`))}`);
  return { steps: txs[ids.indexOf(id)].steps, g, x: s.a.req(id) };
}
const leavesProps = (g, n) => same(nodeIn(g, keyOf(n)).props, nodeIn(seed().state, keyOf(n)).props);

// create-element and add-to-concept read the concept's superset before they lock the set, since they lock it only when
// it isn't that superset (ADR 0101 Decision 11); what they read before the lock names the header or the node, not the set.
test('RS20 [AC9]: by the spy, link-set locks parent first; create-element, add-to-concept and move-element lock the set they put into', () => {
  const ls = spiedTx('rs20-link-set');
  assert(ls.x.status === 200, `link-set of Bin under Shelf answers 200; got ${ls.x.status} ${said(ls.x)}`);
  const firstRun = ls.steps.find((s) => s.call === 'tx.run');
  assert(isLock(firstRun) && same(firstRun.keys, [keyOf('Shelf')]), `link-set's first statement is the lock on parent, Shelf (its guard reads before it); got ${show(ls.steps.slice(0, 4))}`);
  assert(leavesProps(ls.g, 'Shelf'), 'and the lock leaves Shelf\'s properties as they were');

  const ce = spiedTx('rs20-create-element-bin');
  assert(ce.x.status === 200, `create-element with set Bin answers 200; got ${ce.x.status} ${said(ce.x)}`);
  assert(same(lockKeys(ce.steps), ['cat', 'cat', 'Bin', 'Bin']), `create-element with set Bin locks the header, then Bin; got ${show(lockKeys(ce.steps))}`);
  const binLock = ce.steps.findIndex((s) => isLock(s) && same(s.keys, [keyOf('Bin')]));
  assert(!ce.steps.slice(0, binLock).some((s) => s.call === 'tx.read' && Object.values(s.params || {}).includes(keyOf('Bin'))), `and reads nothing of Bin before Bin's lock; got ${show(ce.steps.slice(0, binLock + 1).map((s) => s.query || s.call))}`);
  assert(leavesProps(ce.g, 'Bin') && leavesProps(ce.g, 'cat'), 'each lock leaves the node\'s properties as they were');
  for (const id of ['rs20-create-element-none', 'rs20-create-element-superset']) {
    const t = spiedTx(id);
    assert(t.x.status === 200 && same(lockKeys(t.steps), ['cat', 'cat']), `${id}: the header's lock alone; got ${t.x.status} ${show(lockKeys(t.steps))}`);
  }

  const at = spiedTx('rs20-add-to-concept');
  assert(at.x.status === 200, `add-to-concept of Fido with set Bin answers 200; got ${at.x.status} ${said(at.x)}`);
  // The six locks come first; the node's mark copies, a write of the same shape, come later.
  assert(same(lockKeys(at.steps).slice(0, 6), ['Fido', 'Fido', 'cat', 'cat', 'Bin', 'Bin']), `add-to-concept locks the node, the header, then Bin; got ${show(lockKeys(at.steps))}`);
  const atBin = at.steps.findIndex((s) => isLock(s) && same(s.keys, [keyOf('Bin')]));
  assert(!at.steps.slice(0, atBin).some((s) => s.call === 'tx.read' && Object.values(s.params || {}).includes(keyOf('Bin'))), 'it reads nothing of Bin before Bin\'s lock');
  assert(leavesProps(at.g, 'Bin'), 'the lock leaves Bin\'s properties as they were');

  const mv = spiedTx('rs20-move-element');
  assert(mv.x.status === 200, `move-element of Felix to Bin answers 200; got ${mv.x.status} ${said(mv.x)}`);
  assert(same(lockKeys(mv.steps), ['Felix', 'Felix', 'Bin', 'Bin']), `move-element locks the node, then to; got ${show(lockKeys(mv.steps))}`);
  const mvBin = mv.steps.findIndex((s) => isLock(s) && same(s.keys, [keyOf('Bin')]));
  assert(!mv.steps.slice(0, mvBin).some((s) => s.call === 'tx.read' && Object.values(s.params || {}).includes(keyOf('Bin'))), 'it reads nothing of Bin before Bin\'s lock');
  assert(leavesProps(mv.g, 'Bin') && leavesProps(mv.g, 'Felix'), 'each lock leaves the node\'s properties as they were');
});

test('RS21 [AC9]: each write that waited for Solo\'s lock while an unlink left Solo unreached is refused; and the other way round', () => {
  const { a, runs } = races();
  const cases = [
    ['rs21a', 'not-in-class-thread', 'create-element'],
    ['rs21b', 'not-in-class-thread', 'add-to-concept'],
    ['rs21c', 'different-concepts', 'move-element'],
    ['rs21d', 'unreached-parent', 'link-set'],
    ['rs21e', 'unreached-parent', 'create-set'],
  ];
  const problems = [];
  for (const [id, code, op] of cases) {
    const x = a.req(id);
    const s = S.readState(runs[id].file);
    if (x.status !== 409 || !x.body || x.body.code !== code) problems.push(`${id} (${op}): wanted 409 ${code}; got ${x.status} ${said(x)}`);
    if (!metAt(s, runs[id].from, keyOf('Solo'))) problems.push(`${id} (${op}): it never waited for Solo's lock`);
    const under = s.rels.filter((r) => (r.type === PROP || r.type === 'HAS_ELEMENT') && r.from === eidOf(s, keyOf('Solo')));
    if (under.length) problems.push(`${id} (${op}): something is under Solo: ${under.length} link(s)`);
  }
  const f = a.req('rs21f');
  if (f.status !== 409 || !f.body || f.body.code !== 'not-empty') problems.push(`rs21f (unlink-set): wanted 409 not-empty; got ${f.status} ${said(f)}`);
  else if (!metAt(S.readState(runs.rs21f.file), runs.rs21f.from, keyOf('Solo'))) problems.push('rs21f: it never waited for Solo\'s lock');
  assert(!problems.length, problems.join(' | '));
});

// ── AC14: the words ──
test('RS22 [AC14]: the descriptions, the refusals\' when, the catalog\'s rows and the skill say the new refusals, and no task id', () => {
  const of = entryOf(main().a.req('list'));
  const ul = of('graph', 'unlink-set');
  assert(/`not-empty`/.test(ul.description) && /`reached`/.test(ul.description), `unlink-set's description names not-empty and reached; got ${show(ul.description)}`);
  assert(/last parent once it holds nothing|holds nothing/.test(ul.description), `it says a set may leave its last parent once it holds nothing; got ${show(ul.description)}`);
  assert(!/set-has-a-parent|last-parent/.test(ul.description), `it names neither set-has-a-parent nor last-parent; got ${show(ul.description)}`);
  // reached: false means the set holds nothing only after `unlinked`: a set an old route left unreached can hold something.
  const reachedWords = ul.result.schema.properties.reached.description;
  for (const [what, text] of [['the description', ul.description], ['the result\'s reached', reachedWords]]) {
    assert(/after `?unlinked`?/.test(text) && /old route/.test(text) && /link-set/.test(text), `${what} says false means it holds nothing after unlinked, and that a set an old route left unreached may hold something, which graph link-set mends; got ${show(text)}`);
  }
  for (const n of ['link-set', 'create-set']) {
    const e = of('graph', n);
    assert(/`unreached-parent`/.test(e.description), `${n}'s description names unreached-parent; got ${show(e.description)}`);
    const r = e.refusals.find((x) => x.code === 'unreached-parent');
    assert(r && r.status === 409 && !TASK_ID.test(r.when), `${n} declares unreached-parent, 409, its when with no task id; got ${show(r)}`);
  }
  const ne = ul.refusals.find((x) => x.code === 'not-empty');
  assert(ne && !TASK_ID.test(ne.when) && !TASK_ID.test(ul.description), `not-empty's when and unlink-set's description hold no task id; got ${show(ne)}`);
  for (const id of ['rs7-holders', 'rs16-strays']) {
    const x = main().a.req(id);
    assert(x.body && !TASK_ID.test(String(x.body.error)), `${id}'s message holds no task id; got ${show(x.body)}`);
  }
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = (n) => catalog.split('\n').find((l) => l.startsWith(`| \`${n}\` |`)) || '';
  assert(/`not-empty`/.test(row('unlink-set')) && !/set-has-a-parent|last-parent/.test(row('unlink-set')), `the catalog's unlink-set row names not-empty and not the old rule; got ${show(row('unlink-set'))}`);
  for (const n of ['link-set', 'create-set']) assert(/`unreached-parent`/.test(row(n)), `the catalog's ${n} row names unreached-parent; got ${show(row(n))}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  assert(!/last-parent|set-has-a-parent/.test(skill), 'the skill names neither last-parent nor set-has-a-parent (a guard)');
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
