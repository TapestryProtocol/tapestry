'use strict';
/**
 * A loop in a class thread: graph link-set closes one and names it, the reach says its path, and unlink-set locks the
 * path it relies on — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.md (AC1 to AC11, AC16, AC17)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0102-link-set-allows-a-loop.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.test-plan.md (LP1 to LP25)
 *
 * Stack-free: the real catalog, over test/helpers/classThreadSeed.js's loopGraph() (its header draws it), through
 * test/helpers/operationsHarness.js with the spy on. The races (LP14, LP15) use test/helpers/graphFake.js's
 * failures.meanwhile with `after`: the graph this call sees once the other write committed, which already holds this
 * call's delete. The reach's path (LP21) is read in a child process over the fake's reader, as sets-reached.test.js
 * reads it.
 *
 *   LP1  a set under itself: linked, loop of one                                    LP13 word's superset, and a set over a
 *   LP2  Ring: linked, loop of two, each with key and name; the note                     firmware superset: firmware-prunes
 *   LP3  Tri: loop of three, from set down to parent; Side not named                LP14 two unlink-sets on Knot: the one that
 *   LP4  a superset under its own set                                                    waited is refused not-empty
 *   LP5  Waters: two concepts' supersets; concepts and the note's order            LP15 the path moved while it waited: a third
 *   LP6  a chain of fourteen closed: length 14, twelve named                             read, a lock on the new node
 *   LP7  a plain link and a repeat: loop null                                      LP16 to LP18 undoing Ring and Self
 *   LP8  the other refusals, for pairs that would close a loop                      LP19 the declaration: no guard, no cycle
 *   LP9  a firmware superset with a manifest under its own set: firmware-prunes     LP20 the rule's file is untouched [guard]
 *   LP10 a loop below that superset: linked                                         LP21 the reach's path
 *   LP11 a firmware superset without a manifest: refused too (story 110's widening)  LP22, LP23 unlink-set's locks, by the spy
 *   LP12 a superset already below itself: a second loop through it is linked        LP24, LP25 the words
 *   LP26 a set no superset reached before: the note names the undo it would refuse   LP27 two pruned supersets at once
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/graphFake');
const CT = require('../../helpers/classThreadSeed');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph link-set closes a loop, and unlink-set locks the path it relies on');

const GRAPH = '/api/tapestry/graph';
const PROP = CT.PROP;
const TASK_ID = /\b[A-Z]\d+\.\d+/;
const F = 'fw:nostr-relay/superset';
const OBM = 'fw:nostr-relay/sets/organization-by-monetization';
const FREE = 'fw:nostr-relay/sets/free-relays';
const KIND = 'fw:nostr-kind/superset';
const WORD = 'fw:word/superset';
const JDT = 'fw:json-data-type/superset';
const JDT_SET = `fw:json-data-type/sets/${CT.firmwareDefinition().bySlug['json-data-type'].sets[0].file}`;
/**
 * What firmware made is read from the installed-firmware list (story graph-operations-first-slice #110, ADR 0110
 * Decision 11): the list each run hands the harness names nostr-relay's and json-data-type's headers, as seed-firmware's
 * list of firmware 1.0.0 names all 41, beside the kernel's the harness names.
 */
const FIRMWARE_LIST = Object.freeze({ nodes: [`39998:${S.TA}:nostr-relay`, `39998:${S.TA}:json-data-type`] });
const PROPERTY = 'fw:property/superset';
// src/operations/rules/class-thread-acyclic.js at this story's base, with its comment since reworded: the story changes nothing in it (AC1, AC17).
const RULE_FILE_SHA256 = '27dbf5778d7b3633392518b15454322dcc61cd409dc5f3c57f6ed0402b51c264';

// ── the seed, once: every run starts from the same loopGraph(), with the same keys ──
let SEED = null;
function seed() {
  if (SEED) return SEED;
  const g = CT.loopGraph();
  SEED = { g, k: g.keys, state: JSON.parse(JSON.stringify(g.state)) };
  return SEED;
}
const keyOf = (n) => seed().k[n];
const nameOf = (key) => seed().g.names[key] || key;
const eidOf = (state, key) => (state.nodes.find((n) => n.props.tapestryKey === key) || {}).eid;
/** Take every class-thread link from `parent` to `set` out of a state. */
const cut = (state, parent, set) => {
  const from = eidOf(state, keyOf(parent));
  const to = eidOf(state, keyOf(set));
  state.rels = state.rels.filter((r) => !(r.type === PROP && r.from === from && r.to === to));
  return state;
};
/** Add a class-thread link from `parent` to `set` to a state. */
const add = (state, parent, set) => {
  state.rels.push({ eid: state.nextEid++, type: PROP, from: eidOf(state, keyOf(parent)), to: eidOf(state, keyOf(set)), props: {} });
  return state;
};
const copy = (x) => JSON.parse(JSON.stringify(x));
const graphPart = (s) => ({ nodes: s.nodes, rels: s.rels, nextEid: s.nextEid });
/** A copy of the seed, or of `state`, in a directory of its own. → the state file's path */
function stateFile(prefix, state = seed().state) {
  const dir = tmp(`loops-${prefix}-`);
  const file = path.join(dir, 'graph.json');
  G.writeState(file, copy(state));
  return file;
}

const post = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: `${GRAPH}/${op}`, caller, body });
const link = (id, set, parent) => post(id, 'link-set', { set: keyOf(set), parent: keyOf(parent) });
const unlink = (id, set, parent) => post(id, 'unlink-set', { set: keyOf(set), parent: keyOf(parent) });
const NOBODY = crypto.randomUUID();

// ── the main run: one loopGraph(), the calls in this order ──
const MAIN_REQUESTS = () => [
  link('lp1-self', 'Self', 'Self'),
  link('lp2-ring', 'Ring A', 'Ring B'),
  link('lp3-tri', 'Tri A', 'Tri C'),
  link('lp4-toys', 'Toys', 'Box'),
  link('lp5-fish', 'Fish', 'Birds'),
  link('lp5-birds', 'Birds', 'Fish'),
  link('lp6-strands', 'Strand 01', 'Strand 14'),
  link('lp7-plain', 'Side', 'Top'),
  link('lp7-again', 'Ring A', 'Ring B'),
  post('lp8-unknown', 'link-set', { set: NOBODY, parent: keyOf('Ring A') }),
  link('lp8-element-set', 'Tom', 'Ring B'),
  link('lp8-element-parent', 'Ring A', 'Tom'),
  link('lp8-unreached', 'Adrift A', 'Adrift A'),
  link('lp9-firmware', F, OBM),
  link('lp10-below', OBM, FREE),
  link('lp11-no-manifest', PROPERTY, 'Field notes'),
  link('lp12-already', KIND, 'Kind more'),
  link('lp13-word', WORD, 'Hats'),
  link('lp13-over', 'Over', JDT_SET),
  unlink('lp18-ring-b', 'Ring B', 'Ring A'),
  unlink('lp16-ring-a', 'Ring A', 'Ring B'),
  unlink('lp17-self', 'Self', 'Self'),
  unlink('lp17-cats', 'Self', 'Cats'),
  { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
];

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const file = stateFile('main');
  const r = S.runHarness({ spy: true, firmwareList: FIRMWARE_LIST, scenarios: [{ graphFake: { stateFile: file }, requests: MAIN_REQUESTS() }] }, { dir: path.dirname(file) });
  MAIN = { r, a: S.answered(r), file };
  return MAIN;
}

// ── one call alone over the seed, spied (LP22, LP23); or a few, over a state of their own (LP26, LP27) ──
const ALONE = {};
function alone(id, request, { state = seed().state, more = [] } = {}) {
  if (ALONE[id]) return ALONE[id];
  const file = stateFile(id, state);
  const r = S.runHarness({ spy: true, firmwareList: FIRMWARE_LIST, scenarios: [{ graphFake: { stateFile: file }, requests: [request, ...more] }] }, { dir: path.dirname(file) });
  ALONE[id] = { a: S.answered(r), file };
  return ALONE[id];
}

// ── the races: `first` runs alone, then `call` with failures.meanwhile at `at` ──
const RACE = {};
/**
 * `first(state)` gives the state the call starts from (a run of link-set over the seed, for LP14); `other(state)` the
 * graph the other write commits; `mine(state)` what this call wrote before the lock, applied to `other`'s graph.
 */
function race(id, { before = [], other, mine, at, call }) {
  if (RACE[id]) return RACE[id];
  let start = copy(seed().state);
  if (before.length) {
    const file = stateFile(`${id}-before`);
    const a = S.answered(S.runHarness({ firmwareList: FIRMWARE_LIST, scenarios: [{ graphFake: { stateFile: file }, requests: before }] }, { dir: path.dirname(file) }));
    for (const q of before) assert(a.req(q.id).status === 200, `${id}: ${q.id} must succeed first; got ${a.req(q.id).status} ${show(a.req(q.id).body).slice(0, 300)}`);
    start = S.readState(file);
  }
  const graph = graphPart(other(copy(start)));
  const after = graphPart(mine(copy(graph)));
  const s = copy(start);
  s.failures = { ...(s.failures || {}), meanwhile: { at: keyOf(at), graph, after } };
  const from = (s.log || []).length;
  const file = stateFile(id, s);
  const a = S.answered(S.runHarness({ spy: true, firmwareList: FIRMWARE_LIST, scenarios: [{ graphFake: { stateFile: file }, requests: [call] }] }, { dir: path.dirname(file) }));
  RACE[id] = { x: a.req(call.id), file, from, graph, start };
  return RACE[id];
}

// ── reading answers and states ──
const graphOf = (file = main().file) => S.readState(file);
const links = (state, parent, set) => CT.relsBetween(state, keyOf(parent), keyOf(set));
const entriesNaming = (state, parent, set) => CT.entriesNaming(state, keyOf(parent), keyOf(set));
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v));
const same = (a, b) => canon(a) === canon(b);
function said(x) { return typeof x.body === 'string' ? x.body.slice(0, 200) : show(x.body).slice(0, 600); }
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
const names = (text, n) => String(text).includes(keyOf(n)) || String(text).includes(String((seed().state.nodes.find((x) => x.props.tapestryKey === keyOf(n)) || { props: {} }).props.name || n));
/** Whether a not-empty refusal names `n` among what the set holds: "1 set ("<name>" (<key>)" or "1 element (…". */
const holds = (text, n, noun) => String(text).includes(`1 ${noun} ("${n}" (${keyOf(n)})`);
/** The command a note names to take the link from `parent` to `set` out again. */
const undo = (set, parent) => `graph unlink-set --set ${keyOf(set)} --parent ${keyOf(parent)}`;
/** The loop an answer should give: { length, sets: [{ tapestryKey, name }] } for these node names. */
const loopOf = (length, list) => ({ length, sets: list.map((n) => ({ tapestryKey: keyOf(n), name: seed().state.nodes.find((x) => x.props.tapestryKey === keyOf(n)).props.name })) });
function entryOf(list) {
  const ops = (list.body.data && list.body.data.operations) || [];
  return (group, name) => ops.find((o) => o.group === group && o.name === name) || null;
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
const isDelete = (s) => s.call === 'tx.run' && s.kind === 'delete';
const isMerge = (s) => s.call === 'tx.run' && s.kind === 'merge';
const readsReach = (s) => s.call === 'tx.read' && (s.rels || []).some((r) => /IS_THE_CONCEPT_FOR/.test(r.rel)) && (s.rels || []).some((r) => /IS_A_SUPERSET_OF/.test(r.rel));
/**
 * What an unlink-set's transaction does after its DELETE, in order: 'reach' for a run of reach reads, and the keys of
 * each lock statement, by name. Two statements make one lock (a set, then a removal of the property): both are listed.
 */
function afterDelete(steps) {
  const del = steps.findIndex(isDelete);
  const out = [];
  for (const s of steps.slice(del + 1)) {
    if (readsReach(s)) { if (out[out.length - 1] !== 'reach') out.push('reach'); } else if (isLock(s)) out.push((s.keys || []).map(nameOf));
  }
  return out;
}
const sortedByKey = (list) => [...list].sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0));

// ── AC2, AC3: a loop is linked, and the answer names it ──
test('LP1 [AC2, AC3]: Self under Self is linked, the link is in the graph, and loop names the set alone', () => {
  const d = mainOk('lp1-self');
  assert(d.outcome === 'linked', `linked; got ${show(d)}`);
  assert(same(d.loop, loopOf(1, ['Self'])), `loop { length: 1, sets: [Self] }; got ${show(d.loop)}`);
  assert(typeof d.note === 'string' && /under itself/.test(d.note) && d.note.includes(`${undo('Self', 'Self')} takes the link out again`), `the note says Self is under itself and names ${undo('Self', 'Self')}; got ${show(d.note)}`);
  // lp17-self later unlinks it, which records a set-unlinked entry of its own.
  const linked = entriesNaming(graphOf(), 'Self', 'Self').filter((e) => e.changes.some((c) => c.change === 'set-linked'));
  assert(linked.length === 1, `its change entry is kept; got ${show(entriesNaming(graphOf(), 'Self', 'Self').map((e) => e.changes))}`);
});

test('LP2 [AC2, AC3, AC4, AC5]: Ring A under Ring B is linked; loop is Ring A then Ring B, each by key and name; concepts is empty; the note names graph unlink-set', () => {
  const d = mainOk('lp2-ring');
  assert(d.outcome === 'linked', `linked; got ${show(d)}`);
  assert(same(d.loop, loopOf(2, ['Ring A', 'Ring B'])), `loop { length: 2, sets: [Ring A, Ring B] }; got ${show(d.loop)}`);
  assert(Array.isArray(d.concepts) && d.concepts.length === 0, `a loop inside one concept brings no concept; got ${show(d.concepts)}`);
  assert(typeof d.note === 'string' && /loop/i.test(d.note) && /holds?\b/.test(d.note), `the note says a loop was closed and that each set on it holds the others' elements; got ${show(d.note)}`);
  assert(d.note.includes(`${undo('Ring A', 'Ring B')} takes the link out again`), `the note names graph unlink-set with the same set and parent, in that order; got ${show(d.note)}`);
});

test('LP3 [AC3]: Tri A under Tri C answers the chain from set down to parent, Tri A, Tri B, Tri C; Side isn\'t named', () => {
  const d = mainOk('lp3-tri');
  assert(same(d.loop, loopOf(3, ['Tri A', 'Tri B', 'Tri C'])), `loop of three in that order; got ${show(d.loop)}`);
  assert(!show(d.loop).includes(keyOf('Side')), 'Side, below Tri A off the loop, isn\'t named');
});

test('LP4 [AC2, AC3]: Toys\' superset under Box, one of its own sets, is linked: a loop of two', () => {
  const d = mainOk('lp4-toys');
  assert(d.outcome === 'linked' && same(d.loop, loopOf(2, ['Toys', 'Box'])), `linked, loop Toys then Box; got ${show(d)}`);
  assert(links(graphOf(), 'Box', 'Toys') === 1, 'the link is in the graph');
});

test('LP5 [AC2, AC3, AC4, AC5]: Fish under Birds closes nothing and names bird; Birds under Fish closes a loop of two and names fish; the note speaks of the concepts first', () => {
  const fish = mainOk('lp5-fish');
  assert(fish.outcome === 'linked' && fish.loop === null, `Fish under Birds: linked, loop null; got ${show(fish)}`);
  assert(same((fish.concepts || []).map((c) => c.concept), [keyOf('bird')]), `it names bird; got ${show(fish.concepts)}`);
  assert(typeof fish.note === 'string' && !fish.note.includes('graph unlink-set'), `its note speaks of bird alone; got ${show(fish.note)}`);
  const birds = mainOk('lp5-birds');
  assert(birds.outcome === 'linked' && same(birds.loop, loopOf(2, ['Birds', 'Fish'])), `Birds under Fish: linked, loop Birds then Fish; got ${show(birds)}`);
  assert(same((birds.concepts || []).map((c) => c.concept), [keyOf('fish')]), `it names fish, the concept the nodes below Birds weren't in (L4); got ${show(birds.concepts)}`);
  const n = birds.note || '';
  const misfits = n.indexOf('graph list-misfits');
  const command = undo('Birds', 'Fish');
  const undoAt = n.indexOf('graph unlink-set');
  assert(misfits >= 0 && undoAt > misfits, `the note's sentence on the concepts comes first, then the one on the loop; got ${show(n)}`);
  assert(n.includes(command), `the loop's sentence names ${command}: set, then parent; got ${show(n)}`);
});

test('LP6 [AC3]: a chain of fourteen closed answers length 14 and names the first twelve, from set down', () => {
  const d = mainOk('lp6-strands');
  const want = Array.from({ length: 12 }, (_, i) => `Strand ${String(i + 1).padStart(2, '0')}`);
  assert(d.outcome === 'linked' && d.loop && d.loop.length === 14, `linked, length 14; got ${show(d.loop)}`);
  assert(same(d.loop.sets, loopOf(14, want).sets), `the first twelve, Strand 01 to Strand 12; got ${show((d.loop.sets || []).map((x) => nameOf(x.tapestryKey)))}`);
});

test('LP7 [AC3, AC4]: a plain link inside one concept, and the repeat of Ring, answer loop null; the plain link\'s note is null', () => {
  const plain = mainOk('lp7-plain');
  assert(plain.outcome === 'linked' && plain.loop === null && same(plain.concepts, []) && plain.note === null, `Side under Top: linked, loop null, no concepts, note null; got ${show(plain)}`);
  const again = mainOk('lp7-again');
  assert(again.outcome === 'already-linked' && again.loop === null && again.note === null && again.change === null, `the repeat of Ring: already-linked, loop null, note null; got ${show(again)}`);
});

test('LP26 [AC4]: Adrift A, over Ring A by an old route\'s link and reached by nothing else, under Ring A: the note says this link is what reaches it, and the undo it would name is refused', () => {
  const state = add(copy(seed().state), 'Adrift A', 'Ring A');
  const { a } = alone('lp26', link('lp26', 'Adrift A', 'Ring A'), { state, more: [unlink('lp26-undo', 'Adrift A', 'Ring A')] });
  const d = ok(a, 'lp26');
  assert(d.outcome === 'linked' && same(d.loop, loopOf(2, ['Adrift A', 'Ring A'])), `linked, loop Adrift A then Ring A; got ${show(d)}`);
  const n = d.note || '';
  assert(!/takes the link out again/.test(n), `the note doesn't say ${undo('Adrift A', 'Ring A')} takes the link out: it would be refused; got ${show(n)}`);
  assert(n.includes(undo('Adrift A', 'Ring A')) && /no superset reached/i.test(n) && n.includes('graph link-set'), `it says no superset reached Adrift A before, names the undo it would refuse, and graph link-set as the way on; got ${show(n)}`);
  const b = refused(a, 'lp26-undo', 409, 'not-empty');
  assert(names(b.error, 'Adrift A'), `the undo is refused not-empty, naming Adrift A; got ${show(b.error)}`);
});

// ── AC6: the other refusals ──
test('LP8 [AC6]: for pairs that would close a loop, the older refusals answer as before, and the repeat makes no second MERGE', () => {
  const b1 = mainRefused('lp8-unknown', 404, 'unknown-node');
  assert(b1.input === 'set', `an unknown set: unknown-node naming set; got ${show(b1)}`);
  assert(mainRefused('lp8-element-set', 409, 'not-a-set').input === 'set', 'an element as set: not-a-set');
  assert(mainRefused('lp8-element-parent', 409, 'not-a-parent').input === 'parent', 'an element as parent: not-a-parent');
  const u = mainRefused('lp8-unreached', 409, 'unreached-parent');
  assert(u.input === 'parent', `Adrift A under itself, no superset reaching it: unreached-parent (story 101); got ${show(u)}`);
  const g = graphOf();
  assert(links(g, 'Ring B', 'Tom') === 0 && links(g, 'Tom', 'Ring A') === 0 && links(g, 'Adrift A', 'Adrift A') === 0, 'none of them wrote a link');
  assert(entriesNaming(g, 'Adrift A', 'Adrift A').length === 0, 'and none recorded an entry');
  const repeat = transactions(g.log).filter((t) => t.steps.some(isLock) && same((t.steps.find(isLock).keys || []), [keyOf('Ring B')]));
  // lp2-ring, then lp7-again, its repeat, are the first two calls that lock Ring B first; lp8-element-set and lp18-ring-b
  // come after them.
  assert(repeat.length >= 2 && repeat[0].steps.filter(isMerge).length === 1 && repeat[1].steps.filter(isMerge).length === 0, `the repeat of Ring takes no MERGE; got ${show(repeat.map((t) => t.steps.filter(isMerge).length))}`);
  assert(links(g, 'Ring B', 'Ring A') <= 1, 'Ring B to Ring A is one link at most');
});

// ── AC7: a loop through a pruned firmware superset ──
test('LP9 [AC7]: nostr-relay\'s superset, a firmware concept with a manifest, under its own set is refused firmware-prunes, naming the superset; nothing is written', () => {
  const b = mainRefused('lp9-firmware', 409, 'firmware-prunes');
  assert(names(b.error, F), `the words name the superset; got ${show(b.error)}`);
  assert(/reinstall/.test(b.error), `they say a firmware reinstall would take out what is directly in it; got ${show(b.error)}`);
  const g = graphOf();
  assert(links(g, OBM, F) === 0 && entriesNaming(g, OBM, F).length === 0, 'no link, no change entry');
});

test('LP10 [AC7]: organization-by-monetization under free-relays, a loop below that superset that doesn\'t pass through it, is linked', () => {
  const d = mainOk('lp10-below');
  assert(d.outcome === 'linked' && same(d.loop, loopOf(2, [OBM, FREE])), `linked, loop of two; got ${show(d)}`);
});

test('LP11 [AC7; story 110]: property\'s superset, a firmware concept without a manifest, under its own set is refused firmware-prunes too, as story 110 widens the coverage; nothing is written', () => {
  // Story graph-operations-first-slice #110 (ADR 0110 Decision 3 and its Amendment): the installed-firmware list records
  // no manifests, so firmwareLoops covers every firmware concept's superset, as firmwarePrunes does, and errs toward
  // refusing. ADR 0110 Question 4 leaves the owner the choice to drop the refusal for the concepts with no manifest.
  const b = mainRefused('lp11-no-manifest', 409, 'firmware-prunes');
  assert(names(b.error, PROPERTY), `the words name the superset; got ${show(b.error)}`);
  const g = graphOf();
  assert(links(g, 'Field notes', PROPERTY) === 0 && entriesNaming(g, 'Field notes', PROPERTY).length === 0, 'no link, no change entry');
});

test('LP12 [AC7]: nostr-kind\'s superset, already below itself in the seed, under another of its sets is linked', () => {
  const d = mainOk('lp12-already');
  assert(d.outcome === 'linked', `a superset that was below itself before the link isn't refused for it; got ${show(d)}`);
  assert(links(graphOf(), 'Kind more', KIND) === 1, 'the link is in the graph');
});

test('LP13 [AC7]: word\'s superset under Hats, which it is over, and Over, a set over json-data-type\'s superset, under that superset\'s set, are refused firmware-prunes', () => {
  const w = mainRefused('lp13-word', 409, 'firmware-prunes');
  assert(names(w.error, WORD), `it names word's superset; got ${show(w.error)}`);
  const o = mainRefused('lp13-over', 409, 'firmware-prunes');
  assert(names(o.error, JDT), `the superset is above parent, not set: it names json-data-type's superset; got ${show(o.error)}`);
  const g = graphOf();
  assert(links(g, 'Hats', WORD) === 0 && links(g, JDT_SET, 'Over') === 0, 'neither link is in the graph');
});

test('LP27 [AC7]: a loop through two pruned firmware supersets at once is refused firmware-prunes, naming both in tapestryKey order', () => {
  // set's superset is over superset's superset, both concepts with a manifest. Linked under it, set's superset closes a
  // loop through both. The walk up from the parent meets superset's superset first; the two keys are swapped in this
  // copy when needed, so its key is the higher one and the order met isn't tapestryKey order.
  const state = copy(seed().state);
  const node = (n) => state.nodes.find((x) => x.props.tapestryKey === keyOf(n));
  const [x, y] = [node('fw:set/superset'), node('fw:superset/superset')];
  if (y.props.tapestryKey < x.props.tapestryKey) [x.props.tapestryKey, y.props.tapestryKey] = [y.props.tapestryKey, x.props.tapestryKey];
  const [xKey, yKey] = [x.props.tapestryKey, y.props.tapestryKey];
  const { a } = alone('lp27', post('lp27', 'link-set', { set: xKey, parent: yKey }), { state });
  const b = refused(a, 'lp27', 409, 'firmware-prunes');
  const list = b.error.slice(b.error.indexOf(' through '));
  assert(list.includes(xKey) && list.includes(yKey), `it names both supersets; got ${show(b.error)}`);
  assert(list.indexOf(xKey) < list.indexOf(yKey), `by tapestryKey: set's superset first; got ${show(b.error)}`);
});

// ── AC8: the reach's path ──
let DIRECT = null;
function direct() {
  if (DIRECT) return DIRECT;
  const k = seed().k;
  const files = {
    seed: stateFile('direct'),
    lowCut: stateFile('direct-low', cut(copy(seed().state), 'Cats', 'Low')),
  };
  const tie = add(add(cut(copy(seed().state), 'Cats', 'Low'), 'Ring A', 'Low'), 'Knot A', 'Low');
  files.tie = stateFile('direct-tie', tie);
  const reversed = copy(tie);
  reversed.rels.reverse();
  reversed.nodes.reverse();
  files.tieReversed = stateFile('direct-tie-reversed', reversed);
  // Low under Ring A and Box, cut from Cats: two supersets, Cats and Toys, are met at one level.
  files.twoTops = stateFile('direct-two-tops', add(add(cut(copy(seed().state), 'Cats', 'Low'), 'Ring A', 'Low'), 'Box', 'Low'));
  const asks = [['seed', 'Cats'], ['seed', 'Ring A'], ['seed', 'Ring B'], ['seed', 'Adrift A'], ['lowCut', 'Low'], ['tie', 'Low'], ['tieReversed', 'Low'], ['twoTops', 'Low']];
  const script = `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
(async () => {
  const out = { answers: [] };
  try {
    const { readerOver } = require(ROOT + '/test/helpers/graphFake.js');
    const Sets = require(ROOT + '/src/operations/catalog/graph/_sets.js');
    const files = ${JSON.stringify(files)};
    const keys = ${JSON.stringify(Object.fromEntries(['Cats', 'Ring A', 'Ring B', 'Adrift A', 'Low'].map((n) => [n, k[n]])))};
    for (const [which, n] of ${JSON.stringify(asks)}) {
      const read = readerOver(JSON.parse(require('fs').readFileSync(files[which], 'utf8')));
      const first = await Sets.reachedBySuperset(read, keys[n]);
      const second = await Sets.reachedBySuperset(read, keys[n]);
      // Neo4j gives a statement's rows in no set order: the same graph, its rows given last first.
      const backwards = await Sets.reachedBySuperset(async (q, p) => [...(await read(q, p))].reverse(), keys[n]);
      out.answers.push({ which, n, first, second, backwards });
    }
  } catch (err) { out.error = String(err && err.stack || err); }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('loops-direct-')), timeout: 120000, maxBuffer: 1 << 26 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child wrote no result: ${(child.stderr || '').slice(-800)}`);
  DIRECT = JSON.parse(line);
  assert(!DIRECT.error, `the child failed: ${DIRECT.error}`);
  return DIRECT;
}

test('LP21 [AC8]: reachedBySuperset answers path: empty at a superset and directly under one, the keys between otherwise, null when unreached; the same graph gives the same path', () => {
  const d = direct();
  const of = (which, n) => d.answers.find((x) => x.which === which && x.n === n);
  const keys = (list) => list.map(keyOf);
  const want = [
    ['seed', 'Cats', true, []],
    ['seed', 'Ring A', true, []],
    ['seed', 'Ring B', true, keys(['Ring A'])],
    ['seed', 'Adrift A', false, null],
    ['lowCut', 'Low', true, keys(['Lower', 'Mid', 'Top'])],
    ['tie', 'Low', true, [sortedByKey(['Ring A', 'Knot A']).map(keyOf)[0]]],
    ['tieReversed', 'Low', true, [sortedByKey(['Ring A', 'Knot A']).map(keyOf)[0]]],
    // Of the two supersets met at one level, the one with the lower key is the top, and the path is the set under it.
    ['twoTops', 'Low', true, [sortedByKey(['Cats', 'Toys'])[0] === 'Cats' ? keyOf('Ring A') : keyOf('Box')]],
  ];
  const problems = [];
  for (const [which, n, reached, p] of want) {
    const x = of(which, n);
    if (!x || !same(x.first, { reached, path: p })) problems.push(`${n} (${which}): want ${show({ reached, path: p })}; got ${show(x && x.first)}`);
    else if (!same(x.first, x.second)) problems.push(`${n} (${which}): a second call answered ${show(x.second)}`);
    else if (!same(x.first, x.backwards)) problems.push(`${n} (${which}): with the rows given last first it answered ${show(x.backwards)}`);
  }
  assert(!problems.length, problems.join(' | '));
});

// ── AC9: unlink-set locks the path it relies on ──
// Low's path, cut from Cats, nearest first; and the order the locks take it in. loopGraph() fixes the four keys so that
// order is neither the path's nor its reverse, so a lock taken nearest first or farthest first fails LP22 and LP15.
const LOW_PATH = ['Lower', 'Mid', 'Top'];
const LOCK_ORDER = ['Mid', 'Top', 'Lower'];

test('LP22 [AC9]: unlink-set of Low from Cats: the DELETE, a reach read, the locks on Lower, Mid and Top in tapestryKey order, a second reach read; no superset locked', () => {
  assert(same(sortedByKey(LOW_PATH), LOCK_ORDER) && !same(LOCK_ORDER, LOW_PATH) && !same(LOCK_ORDER, [...LOW_PATH].reverse()), `(the seed's keys put the path in the order Mid, Top, Lower; got ${show(sortedByKey(LOW_PATH))})`);
  const { a, file } = alone('lp22', unlink('lp22', 'Low', 'Cats'));
  const d = ok(a, 'lp22');
  assert(d.outcome === 'unlinked' && d.reached === true, `unlinked, reached: true; got ${show(d)}`);
  const t = transactions(S.readState(file).log).find((x) => x.end === 'commit' && x.steps.some(isDelete));
  assert(t, 'the call\'s transaction commits');
  const want = ['reach', LOCK_ORDER, LOCK_ORDER, 'reach'];
  assert(same(afterDelete(t.steps), want), `after the DELETE: ${show(want)}; got ${show(afterDelete(t.steps))}`);
  const locked = t.steps.filter(isLock).flatMap((s) => (s.keys || []).map(nameOf));
  assert(!locked.includes('Cats'), `no superset is locked; got ${show(locked)}`);
});

// The statements unlink-set of Low from Lower runs, as story 101 built it, counted on its code: Low is directly under
// Cats, so the path is empty, and the call takes no lock and no read beyond them. Story graph-operations-first-slice
// #127 (ADR 0127 Decision 4, the properties-set refusal) adds one read per end, K.isPropertiesSet on set and on parent,
// before the DELETE: 11 became 13. Story #136 (ADR 0136 Decision 6) adds the write path's one read of the properties whose
// values have a format, after the DELETE: 13 became 14.
const DIRECT_UNLINK_STATEMENTS = 14;
test('LP23 [AC9]: unlink-set of Low from Lower, Low directly under Cats: story 101\'s statements and no more, no lock after the DELETE', () => {
  const { a, file } = alone('lp23', unlink('lp23', 'Low', 'Lower'));
  const d = ok(a, 'lp23');
  assert(d.outcome === 'unlinked' && d.reached === true, `unlinked, reached: true; got ${show(d)}`);
  const t = transactions(S.readState(file).log).find((x) => x.end === 'commit' && x.steps.some(isDelete));
  assert(same(afterDelete(t.steps), ['reach']), `after the DELETE, one run of reach reads and no lock; got ${show(afterDelete(t.steps))}`);
  const n = t.steps.filter((s) => s.call === 'tx.read' || s.call === 'tx.run').length;
  assert(n === DIRECT_UNLINK_STATEMENTS, `${DIRECT_UNLINK_STATEMENTS} statements, as story 101 ran them story 127's two properties-set reads and story 136's one read of formats; got ${n}: ${show(t.steps.map((s) => `${s.call} ${s.kind}`))}`);
  assert(t.steps.filter((s) => s.call === 'tx.read' && /valuesFrom/.test(s.query || '')).length === 1, 'one of them reads the properties with a format');
  const psReads = t.steps.filter((s) => s.call === 'tx.read' && /IS_THE_PROPERTIES_SET_FOR/.test(s.query || ''));
  assert(psReads.length === 2, `the two added statements are the properties-set refusal's reads, one per end (ADR 0127 Decision 4); got ${show(psReads.map((s) => s.query))}`);
});

test('LP14 [AC10]: Knot made; unlink-set of Knot A from Cats, while another write takes Cats from over Knot B at Knot B\'s lock, is refused not-empty naming Knot B; the graph is the other write\'s', () => {
  const r = race('lp14', {
    before: [link('lp14-knot', 'Knot A', 'Knot B')],
    other: (s) => cut(s, 'Cats', 'Knot B'),
    mine: (s) => cut(s, 'Cats', 'Knot A'),
    at: 'Knot B',
    call: unlink('lp14', 'Knot A', 'Cats'),
  });
  assert(r.x.status === 409 && r.x.body.code === 'not-empty', `refused not-empty; got ${r.x.status} ${said(r.x)}`);
  assert(holds(r.x.body.error, 'Knot B', 'set'), `the words name Knot B as the set Knot A holds; got ${show(r.x.body.error)}`);
  const s = S.readState(r.file);
  assert(transactions(s.log, r.from).some((t) => t.steps.some((st) => st.call === 'meanwhile' && st.at === keyOf('Knot B'))), 'the call waited for Knot B\'s lock (failures.meanwhile fired)');
  assert(same(graphPart(s), r.graph), 'the graph is the one the other write committed: Knot A still under Cats, Knot B not');
  assert(entriesNaming(s, 'Cats', 'Knot A').length === 0, 'no change entry');
});

test('LP15 [AC9]: unlink-set of Low from Cats while another write moves Mid from under Top to under Ring A: a third reach read, a lock on Ring A, reached: true', () => {
  const r = race('lp15', {
    other: (s) => cut(add(s, 'Ring A', 'Mid'), 'Top', 'Mid'),
    mine: (s) => cut(s, 'Cats', 'Low'),
    at: 'Mid',
    call: unlink('lp15', 'Low', 'Cats'),
  });
  assert(r.x.status === 200 && r.x.body.data.outcome === 'unlinked' && r.x.body.data.reached === true, `unlinked, reached: true; got ${r.x.status} ${said(r.x)}`);
  const s = S.readState(r.file);
  const t = transactions(s.log, r.from).find((x) => x.end === 'commit' && x.steps.some(isDelete));
  const want = ['reach', LOCK_ORDER, LOCK_ORDER, 'reach', ['Ring A'], ['Ring A'], 'reach'];
  assert(t && same(afterDelete(t.steps), want), `after the DELETE: ${show(want)}; got ${show(t && afterDelete(t.steps))}`);
  assert(links(s, 'Cats', 'Low') === 0 && links(s, 'Ring A', 'Mid') === 1, 'the link is gone, and Mid is under Ring A');
});

// ── AC11: undoing a loop ──
test('LP16 [AC11]: Ring made; unlink-set of Ring A from Ring B, the link that closed it: unlinked, reached: true, Ring as seeded', () => {
  const d = mainOk('lp16-ring-a');
  assert(d.outcome === 'unlinked' && d.reached === true, `unlinked, reached: true; got ${show(d)}`);
  const g = graphOf();
  assert(links(g, 'Ring B', 'Ring A') === 0 && links(g, 'Ring A', 'Ring B') === 1 && links(g, 'Cats', 'Ring A') === 1, 'Ring is as seeded');
});

test('LP18 [AC11]: Ring made; unlink-set of Ring B from Ring A, the loop\'s other link, is refused not-empty, naming Ring A as what Ring B would hold', () => {
  const b = mainRefused('lp18-ring-b', 409, 'not-empty');
  assert(holds(b.error, 'Ring A', 'set'), `it names Ring A as the set Ring B holds; got ${show(b.error)}`);
});

test('LP17 [AC11]: Self made; unlink-set of Self from Self: unlinked, reached: true; then Self from Cats is refused not-empty, naming Felix', () => {
  const d = mainOk('lp17-self');
  assert(d.outcome === 'unlinked' && d.reached === true, `unlinked, reached: true; got ${show(d)}`);
  const b = mainRefused('lp17-cats', 409, 'not-empty');
  assert(holds(b.error, 'Felix', 'element'), `it names Felix as the element Self holds; got ${show(b.error)}`);
  assert(links(graphOf(), 'Self', 'Self') === 0 && links(graphOf(), 'Cats', 'Self') === 1, 'Self is as seeded');
});

// ── AC1, AC17: no rule ──
test('LP19 [AC1]: link-set\'s declaration has no guard and no cycle, and its file requires no rule', () => {
  const e = entryOf(main().a.req('list'))('graph', 'link-set');
  assert(e, 'graph link-set is listed');
  assert(same(e.guards, []), `guards []; got ${show(e.guards)}`);
  assert(!e.refusals.some((x) => x.code === 'cycle'), `no cycle among its refusals; got ${show(e.refusals.map((x) => x.code))}`);
  const src = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/link-set.js'), 'utf8');
  assert(!/findRule/.test(src) && !/require\(['"]\.\.\/\.\.\/rules['"]\)/.test(src), 'link-set.js requires no rule and calls no findRule');
  for (const id of ['lp8-unknown', 'lp8-element-set', 'lp8-element-parent', 'lp8-unreached', 'lp9-firmware', 'lp13-word']) {
    assert(!('rule' in main().a.req(id).body), `${id}'s refusal carries no rule; got ${show(main().a.req(id).body)}`);
  }
});

test('LP20 [AC1, AC17]: src/operations/rules/class-thread-acyclic.js is the file at this story\'s base, its comment aside   [guard]', () => {
  const sum = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'src/operations/rules/class-thread-acyclic.js'))).digest('hex');
  assert(sum === RULE_FILE_SHA256, `the rule's file is unchanged; its sha256 is ${sum}`);
});

// ── AC16: the words ──
test('LP24 [AC16]: link-set\'s description names loop and graph unlink-set, says no cycle and names no rule; the result declares loop', () => {
  const e = entryOf(main().a.req('list'))('graph', 'link-set');
  assert(/`loop`/.test(e.description) && e.description.includes('graph unlink-set'), `it names loop and graph unlink-set; got ${show(e.description)}`);
  assert(!/cycle/i.test(e.description) && !/class-thread-acyclic/.test(e.description), `it says no cycle and names no rule; got ${show(e.description)}`);
  assert(/own subsets?/.test(e.description), `it says a set may go under one of its own subsets; got ${show(e.description)}`);
  const sch = e.result.schema;
  assert(sch.required.includes('loop') && sch.properties.loop && sch.properties.loop.nullable === true, `the result requires loop, nullable; got ${show(sch.properties.loop)}`);
  assert(sch.properties.loop.properties && sch.properties.loop.properties.length && sch.properties.loop.properties.sets, `loop is { length, sets }; got ${show(sch.properties.loop)}`);
  assert(!TASK_ID.test(e.description) && !TASK_ID.test(sch.properties.loop.description || ''), 'no task id in the new words');
  const prunes = (e.refusals.find((x) => x.code === 'firmware-prunes') || {}).when || '';
  assert(/loop/.test(prunes) && /below itself/.test(prunes), `firmware-prunes' when says a loop that puts such a superset below itself; got ${show(prunes)}`);
  const sets = (sch.properties.loop.properties.sets || {}).description || '';
  assert(/\bfirst 12\b/.test(sets), `loop's sets say the first 12 are named; got ${show(sets)}`);
  const note = sch.properties.note.description || '';
  assert(/loop/.test(note) && note.includes('graph unlink-set'), `note's description says what it holds when loop isn't null; got ${show(note)}`);
  const ul = entryOf(main().a.req('list'))('graph', 'unlink-set');
  assert(/loop/.test(ul.description), `unlink-set's description says which link of a loop to take out; got ${show(ul.description)}`);
});

test('LP25 [AC16]: the catalog\'s link-set and unlink-set rows and the CLI skill\'s paragraph say a link may close a loop, name loop and graph unlink-set, and no cycle', () => {
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = (n) => catalog.split('\n').find((l) => l.startsWith(`| \`${n}\` |`)) || '';
  const ls = row('link-set');
  assert(/`loop`/.test(ls) && /unlink-set/.test(ls) && /loop/.test(ls), `the link-set row names loop and how to undo it; got ${show(ls)}`);
  assert(!/cycle/i.test(ls) && !/Refuses by the rule/.test(ls) && !/class-thread-acyclic/.test(ls), `the link-set row says no cycle and no rule; got ${show(ls)}`);
  assert(/loop/.test(row('unlink-set')), `the unlink-set row says which link of a loop to take out; got ${show(row('unlink-set'))}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  const para = skill.split('\n\n').find((p) => p.startsWith('To put one concept under a broader one')) || '';
  assert(/loop/.test(para) && para.includes('`loop`') && para.includes('graph unlink-set'), `the skill's paragraph says a link may close a loop, named by loop, which graph unlink-set takes out; got ${show(para)}`);
  assert(!/cycle/i.test(para), `and says no cycle; got ${show(para)}`);
  for (const t of [ls, row('unlink-set'), para]) assert(!TASK_ID.test(t), `no task id: ${show(t)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
