'use strict';
/**
 * graph remove-from-concept's dry run — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.md (AC1–AC6)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0001-remove-from-concept-dry-run.md (Decisions 1–6)
 *   Plan:  engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/membershipGraph.js's seed for test/helpers/graphFake.js, as
 * test/operations/graph/remove-from-concept.test.js runs it, with one set added: innerShow, a set under show beagles
 * that holds setItem too, so a take-out from show beagles takes out the links from a set and from a set below it. DRY
 * dry-runs that take-out twice, and by the command, over a graph that must end as it began; PAIRS dry-runs each kind of
 * take-out and then makes it, so the two answers compare; REF sends every refusal with dryRun and without; the re-check,
 * the keyless instance and the owner's protected concepts each have a run of their own.
 *
 *   RD1  a dry run from a set with a set below that also holds the node answers would-remove: both links, the concepts
 *        it would leave (none) and stay in, the note, and no change entry; the same dry run again answers the same (AC1)
 *   RD2  the take-out after each dry run takes out exactly the links the dry run listed, and its answer is the dry run's
 *        in every field but outcome, note and change: a set and a set below, a section and a z, two concepts left
 *        through a set, the owner's claim beside, a cached node, the marks' copies, a JSON in the store, firmware's own
 *        element; each dry note says, in the conditional, what its take-out's note says, and never names a change
 *        entry (AC2, ADR Decision 4)
 *   RD3  a dry run that would take the node out of the concept names it among those it leaves, and not among those it
 *        stays in; one from a set, where the concept still reaches the node, keeps the concept (AC3)
 *   RD4  every refusal is the same with dryRun as without: the same status, code, words and rule; a concept or a set
 *        that doesn't reach the node is already-removed with dryRun too; the refusal run changed nothing (AC4)
 *   RD5  the re-check after the deletes refuses a dry run too: another write took the node's other concept away while it
 *        ran, so last-concept, and nothing changed (AC4, ADR Decision 2)
 *   RD6  with no assistant key a dry run is refused not-installed, as the take-out is (AC4)
 *   RD7  an admin's dry run in a concept the owner protects is refused protected-concept as the take-out is; a ruling
 *        that opens it lets the dry run through, changing nothing; unmarking is refused even with a ruling (AC4, ADR
 *        Decisions 2 and 3)
 *   RD8  dryRun false takes out as before, with its change entry (AC5)
 *   RD9  a dry run holds the take-out's locks, the node's then the concept header's, and its transaction rolls back;
 *        the take-out's commits (ADR Decisions 1 and 3)
 *   RD10 the declaration: dryRun a boolean, not required; would-remove among the outcomes; its description says to run
 *        the dry run first, and its result's description speaks of a dry run too; /docs takes dryRun; dryRun must be a
 *        boolean (AC6)
 *   RD11 the catalog's §2 row and the CLI skill's Remove section say what the dry run does (AC6)
 *   RD12 the command takes --dryRun true, and its answer is the route's (AC6)
 *
 * No case here turns the firmware safety switch off: that belongs to A12.15's suites. With the switch at its default,
 * firmware-membership refuses as staging does today, on both branches (the story's Out of scope).
 *
 * EXPECTED at Test Design: every case fails, since remove-from-concept takes no dryRun yet. Each dry call is refused 400
 * unknown-input, and the declaration, the catalog row and the skill don't name it. RD8 fails the same way, since
 * dryRun: false is an unknown input too.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const M = require('../../helpers/membershipGraph');
const W = require('../../helpers/protectedGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph remove-from-concept, dry run');

const ROUTE = '/api/tapestry/graph/remove-from-concept';
const RULE = 'node-has-a-concept';
const HAS_ELEMENT = 'HAS_ELEMENT';
const NOBODY = '00000000-0000-4000-8000-0000000000e3';
const DRY_NOTE = 'Nothing changed: a dry run.';
/** The fields a dry run's answer may differ from the take-out's in (ADR Decision 4). */
const DIFFER = ['outcome', 'note', 'change'];
/** The statement that records a change entry (src/operations/changes.js); every other write names GraphChange only to skip one. */
const ENTRY = /\bCREATE\s*\(\w+:GraphChange\b/;

const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });
const rm = (id, node, concept, extra = {}, caller = 'owner') => post(id, caller, { node, concept, ...extra });
const dry = (id, node, concept, extra = {}, caller = 'owner') => rm(id, node, concept, { ...extra, dryRun: true }, caller);

/** One harness run over a state file; { r, a }. */
function runOn(file, requests, { cli = [], spy = false, env = null } = {}) {
  const dir = path.dirname(file);
  const r = S.runHarness({ spy, firmwareList: M.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir, env: env ? env(dir) : null });
  return { r, a: S.answered(r) };
}

/** innerShow: a set under show beagles that holds setItem too (keys.innerShow names it). */
function withInnerShow(s, keys) {
  const nodeOf = (key) => s.nodes.find((n) => n.props.tapestryKey === key);
  const inner = {
    eid: s.nextEid++,
    labels: ['ListItem', 'Set', 'TapestryNode'],
    props: { uuid: `39999:${M.TA}:inner-show-beagles`, kind: 39999, pubkey: M.TA, name: 'inner show beagles', tapestryValue: 'inner show beagles', created_at: 1763000000, tapestryKey: crypto.randomUUID() },
  };
  s.nodes.push(inner);
  s.rels.push({ eid: s.nextEid++, type: 'IS_A_SUPERSET_OF', from: nodeOf(keys.showBeagles).eid, to: inner.eid, props: {} });
  s.rels.push({ eid: s.nextEid++, type: HAS_ELEMENT, from: inner.eid, to: nodeOf(keys.setItem).eid, props: {} });
  keys.innerShow = inner.props.tapestryKey;
}

/** A fresh seed, innerShow added, in a directory of its own; { file, dir, k }. `mutate(state, keys)` changes it further. */
async function fresh(mutate = null, { store = false } = {}) {
  const seed = await M.seedMemberships();
  withInnerShow(seed.state, seed.keys);
  if (mutate) mutate(seed.state, seed.keys);
  const file = seed.file(tmp('remove-from-concept-dry-'));
  const dir = path.dirname(file);
  if (store) seed.storeEntries(dir);
  return { file, dir, k: seed.keys };
}

// ── reading a state and an answer ──
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const into = (g, key) => C.into(g, key, HAS_ELEMENT).sort();
const sameGraph = (after, before) => { const [x, y] = [M.withoutList(after), M.withoutList(before)]; return show(x.nodes) === show(y.nodes) && show(x.rels) === show(y.rels); };
const keysOf = (list) => (Array.isArray(list) ? list.map((c) => c && c.concept) : ['(not a list)']).sort();
const linkSort = (links) => (Array.isArray(links) ? links.map((l) => show({ type: l.type, from: l.from, to: l.to })).sort() : ['(not a list)']);
const linksAre = (d, want) => show(linkSort(d.links)) === show(linkSort(want));
/** A value with its objects' keys sorted and its arrays in a fixed order, so two answers compare whatever order a read gave. */
function canon(x) {
  if (Array.isArray(x)) return x.map(canon).map((v) => show(v)).sort().map((v) => JSON.parse(v));
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])]));
  return x;
}
const err = (body) => String(body && body.error);

function transactions(log, from = 0) {
  const out = [];
  let cur = null;
  for (const l of log.slice(from)) {
    if (l.call === 'begin') cur = { steps: [] };
    else if (l.call === 'commit' || l.call === 'rollback') { if (cur) out.push({ end: l.call, error: l.error || null, steps: cur.steps }); cur = null; } else if (cur) cur.steps.push(l);
  }
  return out;
}

// ── DRY: dry runs only, over a graph that must end as it began ──
let DRY = null;
function dryRuns() {
  if (DRY) return DRY;
  DRY = (async () => {
    const { file, k } = await fresh();
    const before = S.readState(file);
    const from = before.log.length;
    const { a } = runOn(file, [
      dry('set-inner', k.setItem, k.beagle, { set: k.showBeagles }),
      dry('set-inner-again', k.setItem, k.beagle, { set: k.showBeagles }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], { cli: [{ id: 'cli', argv: ['graph', 'remove-from-concept', '--node', k.twoHome, '--concept', k.pet, '--dryRun', 'true'] }] });
    return { a, k, file, before, from };
  })();
  return DRY;
}
async function dryOk(id) {
  const x = (await dryRuns()).a.req(id);
  assert(x.status === 200, `${id}: a dry run answers 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

test('RD1 [AC1]: a dry run from a set with a set below that also holds the node answers would-remove with both links, the concepts it would stay in, the note, and no change entry', async () => {
  const d = await dryOk('set-inner');
  const { k, file, before } = await dryRuns();
  assert(d.outcome === 'would-remove', `outcome would-remove (ADR Decision 4); got ${show(d.outcome)}`);
  assert(linksAre(d, [{ type: HAS_ELEMENT, from: k.showBeagles, to: k.setItem }, { type: HAS_ELEMENT, from: k.innerShow, to: k.setItem }]),
    `links: the link from show beagles and the one from inner show beagles, the set below it that holds the node too; got ${show(d.links)}`);
  assert(show(keysOf(d.left)) === show([]), `left: none, since beagle's superset still reaches Set Item; got ${show(d.left)}`);
  assert(keysOf(d.concepts).includes(k.beagle), `concepts: beagle, which it would stay in; got ${show(d.concepts)}`);
  assert(typeof d.note === 'string' && d.note.startsWith(DRY_NOTE), `the note starts "${DRY_NOTE}"; got ${show(d.note)}`);
  assert(d.change === null, `change is null: no entry is recorded; got ${show(d.change)}`);
  const again = await dryOk('set-inner-again');
  assert(show(canon(again)) === show(canon(d)), `the same dry run again answers the same: a dry run changed nothing; first ${show(d).slice(0, 300)}, again ${show(again).slice(0, 300)}`);
  const after = S.readState(file);
  assert(sameGraph(after, before), 'the graph is as it began: both links, the n tag, the JSON and every copy');
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry was recorded; ${entriesIn(before).length} before, ${entriesIn(after).length} after`);
});

// ── PAIRS: each take-out dry-run first, then made ──
const CASES = [
  // [id, node key, concept key, extra]: each a take-out remove-from-concept.test.js's MAIN makes, but set-inner
  ['set-inner', 'setItem', 'beagle', { set: 'showBeagles' }],
  ['two-home', 'twoHome', 'pet', {}],
  ['shared-set', 'walkerBella', 'dog', { set: 'walkers' }],
  ['peer', 'peerItem', 'pet', {}],
  ['pair', 'pair', 'beagle', {}],
  ['marks', 'gadgetPet', 'gadget', {}],
  ['stored', 'storedPair', 'pet', {}],
  ['firmware-own', 'fwNumber', 'pet', {}],
];
let PAIRS = null;
function pairs() {
  if (PAIRS) return PAIRS;
  PAIRS = (async () => {
    const { file, k } = await fresh(null, { store: true });
    const before = S.readState(file);
    const requests = [];
    for (const [id, node, concept, extra] of CASES) {
      const x = Object.fromEntries(Object.entries(extra).map(([name, key]) => [name, k[key]]));
      requests.push(dry(`${id}-dry`, k[node], k[concept], x), rm(`${id}-real`, k[node], k[concept], x));
    }
    requests.push(rm('false-flag', k.adminPair, k.pet, { dryRun: false }));
    const { a } = runOn(file, requests);
    return { a, k, file, before };
  })();
  return PAIRS;
}
async function pairOf(id) {
  const { a } = await pairs();
  const [d, r] = [a.req(`${id}-dry`), a.req(`${id}-real`)];
  assert(d.status === 200 && d.body.data.outcome === 'would-remove', `${id}: the dry run answers 200 would-remove; got ${d.status} ${show(d.body).slice(0, 500)}`);
  assert(r.status === 200 && r.body.data.outcome === 'removed', `${id}: the take-out after it answers 200 removed, never already-removed: the dry run changed nothing it reads; got ${r.status} ${show(r.body).slice(0, 500)}`);
  return [d.body.data, r.body.data];
}

test('RD2 [AC2]: the take-out after each dry run takes out exactly the links it listed, and answers the dry run\'s answer but for outcome, note and change', async () => {
  for (const [id] of CASES) {
    const [d, r] = await pairOf(id);
    assert(show(linkSort(r.links)) === show(linkSort(d.links)) && Array.isArray(d.links) && d.links.length > 0, `${id}: the take-out's links are the dry run's; dry ${show(d.links)}, real ${show(r.links)}`);
    const fields = [...new Set([...Object.keys(d), ...Object.keys(r)])].filter((f) => !DIFFER.includes(f)).sort();
    for (const f of fields) {
      assert(show(canon(d[f])) === show(canon(r[f])), `${id}: ${f} is the same in the dry run and the take-out (ADR Decision 4: the answer is the take-out's but for ${DIFFER.join(', ')}); dry ${show(d[f]).slice(0, 300)}, real ${show(r[f]).slice(0, 300)}`);
    }
    assert(d.change === null && r.change && typeof r.change.id === 'string', `${id}: the dry run's change is null, the take-out's its entry; dry ${show(d.change)}, real ${show(r.change).slice(0, 120)}`);
    assert(typeof d.note === 'string' && d.note.startsWith(DRY_NOTE), `${id}: the dry run's note starts "${DRY_NOTE}"; got ${show(d.note)}`);
  }
  const { k, file } = await pairs();
  const g = S.readState(file);
  assert(show(into(g, k.setItem)) === show([k.beagleSuperset]), `set-inner: the take-out took out the two links the dry run listed and no other: only beagle's superset still holds Set Item; got ${show(into(g, k.setItem))}`);
  const [, copies] = await pairOf('marks');
  assert(Array.isArray(copies.copies) && copies.copies.length > 0, `the path under test ran: marks takes gadget's copies off, so the copies compared above aren't empty; got ${show(copies.copies)}`);

  // ADR Decision 4: the rest of the dry note, each sentence where its take-out's note has the matching one.
  const LEFT = ', and takes the node out of each concept in left.';
  const notes = {};
  for (const [id] of CASES) notes[id] = (await pairOf(id))[0].note;
  for (const [id] of CASES) assert(!/change entry/i.test(notes[id]), `${id}: a dry note never names a change entry, since a dry run records none; got ${show(notes[id])}`);
  const [twoDry] = await pairOf('two-home');
  const [innerDry] = await pairOf('set-inner');
  assert(twoDry.left.length > 0 && innerDry.left.length === 0, `the path under test ran: two-home leaves a concept and set-inner none; got ${show([twoDry.left, innerDry.left])}`);
  assert(notes['two-home'].includes(LEFT) && !notes['set-inner'].includes(LEFT), `the left clause is there when left isn't empty, and only then; two-home ${show(notes['two-home'])}, set-inner ${show(notes['set-inner'])}`);
  const [peerDry, peerReal] = await pairOf('peer');
  assert(peerDry.kept === 'beside' && /is left as it is/.test(peerReal.note), `the path under test ran: peer is kept beside, and its take-out's note says its JSON is left as it is; got ${show(peerDry.kept)} ${show(peerReal.note)}`);
  assert(/would be left as it is/.test(notes.peer) && /would be taken out/.test(notes.peer), `peer's dry note says, in the conditional, that its JSON would be left as it is and only this instance's sections would be taken out; got ${show(notes.peer)}`);
  const [, innerReal] = await pairOf('set-inner');
  assert(innerDry.letters.length > 0 && /still state/.test(innerReal.note), `the path under test ran: set-inner has letters that still state the membership, and its take-out's note says so; got ${show(innerDry.letters)} ${show(innerReal.note)}`);
  assert(/would still state/.test(notes['set-inner']), `set-inner's dry note says its letters would still state the membership; got ${show(notes['set-inner'])}`);
  const [pairDry, pairReal] = await pairOf('pair');
  assert(pairDry.cacheOutOfDate === true && /cache rebuild/.test(pairReal.note), `the path under test ran: pair is cached, and its take-out's note says so; got ${show(pairDry.cacheOutOfDate)} ${show(pairReal.note)}`);
  assert(/after the take-out/.test(notes.pair) && /cache rebuild/.test(notes.pair), `pair's dry note says readers of the cache may see the old JSON after the take-out; got ${show(notes.pair)}`);
});

test('RD3 [AC3]: a dry run that would take the node out of a concept names it in left and not in concepts; one from a set where the concept still reaches the node keeps it', async () => {
  const { k } = await pairs();
  const [shared] = await pairOf('shared-set');
  assert(show(keysOf(shared.left)) === show([k.dog, k.pet].sort()), `shared-set: Bella would leave dog and pet, which reached it only through walkers; got ${show(shared.left)}`);
  const stays = keysOf(shared.concepts);
  assert(!stays.includes(k.dog) && !stays.includes(k.pet) && stays.includes(k.beagle), `shared-set: concepts has beagle and neither dog nor pet; got ${show(shared.concepts)}`);
  const [inner] = await pairOf('set-inner');
  assert(show(keysOf(inner.left)) === show([]) && keysOf(inner.concepts).includes(k.beagle), `set-inner: beagle's superset still reaches Set Item, so beagle stays in concepts and left is empty; got left ${show(inner.left)}, concepts ${show(inner.concepts)}`);
  const [two] = await pairOf('two-home');
  assert(show(keysOf(two.left)) === show([k.pet]) && !keysOf(two.concepts).includes(k.pet), `two-home: out of the whole concept, so pet is in left and not in concepts; got left ${show(two.left)}, concepts ${show(two.concepts)}`);
});

test('RD8 [AC5]: dryRun false takes out as before, with its change entry', async () => {
  const { a, k, file, before } = await pairs();
  const x = a.req('false-flag');
  assert(x.status === 200 && x.body.data.outcome === 'removed', `dryRun: false is no dry run: removed; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(x.body.data.change && x.body.data.change.operation === 'graph remove-from-concept', `with its change entry; got ${show(x.body.data.change).slice(0, 200)}`);
  const g = S.readState(file);
  assert(!into(g, k.adminPair).includes(k.petSuperset) && into(before, k.adminPair).includes(k.petSuperset), `pet's superset no longer holds Admin Pair; got ${show(into(g, k.adminPair))}`);
});

// ── REF: every refusal with dryRun and without, over a graph that must end as it began ──
const REFUSALS = [
  // [id, node key or literal, concept key or literal, extra, the status and code the take-out gets today]
  ['u-node', NOBODY, 'pet', {}, 404, 'unknown-node'],
  ['tag', 'luckyJsonTag', 'beagle', {}, 409, 'tag-node'],
  ['men-set', 'walkers', 'pet', {}, 409, 'made-elsewhere'],
  ['uc-random', 'twoHome', NOBODY, {}, 404, 'unknown-concept'],
  ['rk-word', 'wordOnly', 'word', {}, 409, 'reserved-key'],
  ['no-superset', 'twoHome', ['widgets', 0], {}, 409, 'no-superset'],
  ['nas-element', 'lucky', 'beagle', { set: 'rover' }, 409, 'not-a-set'],
  ['lap', 'lucky', 'dog', { set: 'lapPets' }, 409, 'not-in-class-thread'],
  ['uj-double', 'doubleJson', 'pet', {}, 409, 'unreadable-json'],
  ['fw-file', 'fwNumber', 'jsonDataType', {}, 409, 'firmware-membership'],
  ['claim-z', 'peerItem', 'beagle', {}, 409, 'author-claim'],
  ['other-sub', 'goldie', 'dog', {}, 409, 'other-concept'],
  ['last', 'whiskers', 'pet', {}, 409, 'last-concept'],
];
let REF = null;
function ref() {
  if (REF) return REF;
  REF = (async () => {
    const { file, k } = await fresh();
    const before = S.readState(file);
    const key = (x) => (Array.isArray(x) ? k[x[0]][x[1]] : k[x] || x);
    const requests = [];
    for (const [id, node, concept, extra] of REFUSALS) {
      const x = Object.fromEntries(Object.entries(extra).map(([name, v]) => [name, key(v)]));
      requests.push(rm(`${id}-real`, key(node), key(concept), x), dry(`${id}-dry`, key(node), key(concept), x));
    }
    requests.push(dry('not-there', k.lucky, k.pet), dry('not-in-set', k.rover, k.beagle, { set: k.showBeagles }));
    requests.push(post('type', 'owner', { node: k.twoHome, concept: k.pet, dryRun: 'yes' }));
    const { a } = runOn(file, requests, { spy: true });
    return { a, k, file, before };
  })();
  return REF;
}

test('RD4 [AC4]: every refusal is the same with dryRun as without, a concept or set that doesn\'t reach the node is already-removed, and the run changed nothing', async () => {
  const { a, file, before } = await ref();
  for (const [id, , , , status, code] of REFUSALS) {
    const [real, dr] = [a.req(`${id}-real`), a.req(`${id}-dry`)];
    assert(real.status === status && real.body.code === code, `the path under test ran: ${id} without dryRun is refused ${status} ${code} today; got ${real.status} ${show(real.body).slice(0, 300)}`);
    assert(dr.status === real.status && dr.body.code === real.body.code, `${id}: with dryRun it is refused as without, ${status} ${code} (AC4); got ${dr.status} ${show(dr.body).slice(0, 400)}`);
    assert(err(dr.body) === err(real.body) && dr.body.rule === real.body.rule && dr.body.input === real.body.input, `${id}: the same words, rule and input with dryRun as without; dry ${show(dr.body).slice(0, 300)}, real ${show(real.body).slice(0, 300)}`);
  }
  for (const id of ['not-there', 'not-in-set']) {
    const x = a.req(id);
    assert(x.status === 200 && x.body.data.outcome === 'already-removed' && x.body.data.change === null, `${id}: a dry run whose concept or set doesn't reach the node is already-removed, as the take-out is (the story's open question 2); got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  const t = a.req('type');
  assert(t.status === 400 && t.body.code === 'invalid-input', `dryRun must be a boolean: "yes" is 400 invalid-input; got ${t.status} ${show(t.body)}`);
  const after = S.readState(file);
  assert(sameGraph(after, before) && entriesIn(after).length === entriesIn(before).length, 'the refusal run changed nothing and recorded nothing');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `and signed nothing; the spy saw ${show(a.spy)}`);
});

test('RD5 [AC4, ADR Decision 2]: the re-check after the deletes refuses a dry run too: last-concept, and nothing changed', async () => {
  // As remove-from-concept.test.js's RM18: just before the call's first DETACH DELETE, the fake takes Pair's link from
  // pet's superset out of the transaction's graph, what a second removal committed meanwhile would leave. A dry run runs
  // the take-out's deletes and its re-check, so it meets the same race and is refused the same way.
  const { file, k } = await fresh((s, keys) => { s.failures = { shrinkBeforeDetach: keys.pair }; });
  const before = S.readState(file);
  const { a } = runOn(file, [dry('race', k.pair, k.beagle)]);
  const x = a.req('race');
  assert(x.status === 409 && x.body.code === 'last-concept' && x.body.rule === RULE, `the dry run's re-check finds the node in no concept but word: 409 last-concept, by ${RULE}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(/another write/i.test(err(x.body)) && /while/i.test(err(x.body)), `it says another write took the node's other concept away while the call ran; got ${err(x.body)}`);
  assert(sameGraph(S.readState(file), before), 'and nothing changed');
});

test('RD6 [AC4]: with no assistant key a dry run is refused not-installed, as the take-out is', async () => {
  const { file, k } = await fresh();
  const before = S.readState(file);
  const { a } = runOn(file, [dry('ni-dry', k.twoHome, k.pet), rm('ni-real', k.twoHome, k.pet)], { env: (dir) => { const env = S.childEnv(dir); delete env.TA_PUBKEY; return env; } });
  const [d, r] = [a.req('ni-dry'), a.req('ni-real')];
  assert(r.status === 409 && r.body.code === 'not-installed', `the path under test ran: the take-out is refused not-installed; got ${r.status} ${show(r.body)}`);
  assert(d.status === 409 && d.body.code === 'not-installed' && err(d.body) === err(r.body), `the dry run is refused not-installed with the same words; got ${d.status} ${show(d.body)}`);
  assert(sameGraph(S.readState(file), before), 'and nothing changed');
});

// ── the owner's protected concepts (ADR Decision 3: judged on the dry run's real changes, before the rollback) ──
test('RD7 [AC4, ADR Decisions 2 and 3]: an admin\'s dry run in a protected concept is refused protected-concept as the take-out is; a ruling lets it through, changing nothing; unmarking is refused even with one', async () => {
  const g = await W.world();
  const k = g.k;
  const { dir, file } = W.put(g.state);
  // The owner puts teddy, toy's element, in shelf too, so taking it out of toy leaves it a concept (no last-concept).
  const s = W.go(file, dir, [W.post('teddy-shelf', 'add-to-concept', { node: k.teddy, concept: k.shelf.conceptHeader, fields: { description: 'on the shelf' } })]);
  assert(s.req('teddy-shelf').status === 200, `setup: the owner puts teddy in shelf; got ${s.req('teddy-shelf').status} ${show(s.req('teddy-shelf').body).slice(0, 300)}`);
  const mid = W.readState(file);
  const P = k.protected.conceptHeader;
  const op = 'remove-from-concept';
  const a = W.go(file, dir, [
    W.post('held-real', op, { node: k.teddy, concept: k.toy.conceptHeader }, 'admin'),
    W.post('held-dry', op, { node: k.teddy, concept: k.toy.conceptHeader, dryRun: true }, 'admin'),
    W.post('ruled-dry', op, { node: k.teddy, concept: k.toy.conceptHeader, dryRun: true, ruling: k.toyRuling }, 'admin'),
    W.post('unmark-real', op, { node: k.toy.conceptHeader, concept: P, ruling: k.toyRuling }, 'admin'),
    W.post('unmark-dry', op, { node: k.toy.conceptHeader, concept: P, ruling: k.toyRuling, dryRun: true }, 'admin'),
  ]);
  for (const id of ['held', 'unmark']) {
    const [real, dr] = [a.req(`${id}-real`), a.req(`${id}-dry`)];
    assert(real.status === 403 && real.body.code === 'protected-concept', `the path under test ran: the admin's ${id} take-out is refused 403 protected-concept; got ${real.status} ${show(real.body).slice(0, 300)}`);
    assert(dr.status === 403 && dr.body.code === 'protected-concept' && err(dr.body) === err(real.body) && show([...(dr.body.concepts || [])].sort()) === show([...(real.body.concepts || [])].sort()),
      `${id}: the admin's dry run is refused as the take-out is, the same words and concepts (ADR Decision 3: the path judges the dry run's real changes before it rolls back); got ${dr.status} ${show(dr.body).slice(0, 400)}`);
  }
  const ruled = a.req('ruled-dry');
  assert(ruled.status === 200 && ruled.body.data.outcome === 'would-remove' && ruled.body.data.change === null, `a ruling that names toy lets the admin's dry run through: would-remove, change null; got ${ruled.status} ${show(ruled.body).slice(0, 400)}`);
  const after = W.readState(file);
  assert(W.entryCount(after) === W.entryCount(mid) && after.nodes.length === mid.nodes.length && after.rels.length === mid.rels.length, 'and none of the five calls changed or recorded anything');
});

// ── the locks and the rollback ──
test('RD9 [ADR Decisions 1 and 3]: a dry run holds the take-out\'s locks, the node\'s then the concept header\'s, and its transaction rolls back; the take-out\'s commits', async () => {
  const { file, k } = await fresh();
  const from = S.readState(file).log.length;
  const { a } = runOn(file, [dry('dry', k.twoHome, k.pet), rm('real', k.twoHome, k.pet)]);
  assert(a.req('dry').status === 200 && a.req('dry').body.data.outcome === 'would-remove' && a.req('real').status === 200 && a.req('real').body.data.outcome === 'removed',
    `the path under test ran: would-remove, then removed; got ${show(['dry', 'real'].map((id) => a.req(id).body)).slice(0, 400)}`);
  const txns = transactions(S.readState(file).log, from);
  assert(txns.length === 2, `one transaction for each call; got ${txns.length}: ${show(txns.map((t) => t.end))}`);
  assert(txns[0].end === 'rollback' && txns[1].end === 'commit', `the dry run's transaction rolls back, the take-out's commits (ADR Decision 3); got ${show(txns.map((t) => t.end))}`);
  const four = txns[0].steps.filter((x) => x.call === 'tx.run').slice(0, 4);
  const keys = four.map((x) => (Array.isArray(x.keys) ? x.keys.join(',') : null));
  assert(four.length === 4 && four.every((x) => x.kind === 'copies') && show(keys) === show([k.twoHome, k.twoHome, k.pet, k.pet]),
    `the dry run's first writes are the take-out's two locks, the node's then pet's header's (ADR Decision 2: steps 1 to 9 as today); got ${show(four)}`);
  assert(txns[0].steps.some((x) => x.call === 'tx.run' && x.kind === 'delete'), `and it runs the take-out's deletes, which the rollback undoes; got ${show(txns[0].steps.map((x) => x.kind || x.call))}`);
  assert(!txns[0].steps.some((x) => x.call === 'tx.run' && ENTRY.test(String(x.query || ''))), `it records no change entry before it rolls back; its writes: ${show(txns[0].steps.filter((x) => x.call === 'tx.run').map((x) => x.query)).slice(0, 600)}`);
  assert(txns[1].steps.some((x) => x.call === 'tx.run' && ENTRY.test(String(x.query || ''))), `the path under test ran: the take-out's transaction does record its entry, so the check above can see one; its writes: ${show(txns[1].steps.filter((x) => x.call === 'tx.run').map((x) => x.query)).slice(0, 600)}`);
});

// ── the declaration, the docs and the command ──
test('RD10 [AC6, ADR Decisions 1 and 5]: the declaration lists dryRun, a boolean, not required; would-remove among the outcomes; its description says to run the dry run first; /docs takes dryRun', async () => {
  const { a } = await dryRuns();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'remove-from-concept');
  assert(e, `graph remove-from-concept is listed; problems: ${show((a.req('list').body.data || {}).problems)}`);
  const input = (e.inputs || {}).dryRun;
  assert(input && input.schema && input.schema.type === 'boolean' && !input.required, `inputs.dryRun: a boolean, not required (ADR Decision 1); got ${show(input)}`);
  const outcome = (((e.result || {}).schema || {}).properties || {}).outcome || {};
  assert(Array.isArray(outcome.enum) && ['removed', 'already-removed', 'would-remove'].every((o) => outcome.enum.includes(o)), `outcome's enum holds removed, already-removed and would-remove (ADR Decision 5); got ${show(outcome.enum)}`);
  const text = String(e.description || '');
  assert(/`dryRun: true`/.test(text) && /first/i.test(text) && /would-remove/.test(text), `the description says to call it with dryRun: true first, and that it answers would-remove; got ${show(text).slice(0, 600)}`);
  assert(/same with `dryRun` as without/.test(text), `and that every refusal is the same with dryRun as without; got ${show(text).slice(0, 600)}`);
  const said = String((e.result || {}).description || '');
  assert(said.length > 0, `the path under test ran: the listed entry carries its result's description; got ${show(e.result).slice(0, 200)}`);
  assert(/dry run/.test(said) && /would/.test(said), `the result's description says what a dry run answers, not only what the call did (review round 1, finding 3); got ${show(said)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const props = p && p.post && p.post.requestBody && p.post.requestBody.content['application/json'].schema.properties;
    process.stdout.write('RESULT:' + JSON.stringify(props ? Object.keys(props) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('remove-from-concept-dry-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && JSON.parse(line) && JSON.parse(line).includes('dryRun'), `/docs: POST ${ROUTE} takes dryRun; got ${line} ${(child.stderr || '').slice(-300)}`);
});

test('RD11 [AC6]: the catalog\'s §2 row and the CLI skill\'s Remove section say what remove-from-concept\'s dry run does', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const row = lines.find((l) => l.startsWith('| `remove-from-concept` |')) || '';
  for (const word of ['`dryRun`', '`would-remove`']) assert(row.includes(word), `remove-from-concept's §2 row names ${word}; got ${show(row).slice(0, 400)}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  const remove = (skill.split('\n## Remove')[1] || '').split('\n## ')[0];
  const bullet = remove.split('\n').find((l) => l.includes('`graph remove-from-concept`')) || '';
  assert(/dryRun/.test(bullet) && /would-remove/.test(bullet), `the Remove section's remove-from-concept line says what its dry run answers; got ${show(bullet)}`);
});

test('RD12 [AC6]: the command takes --dryRun true, and its answer is would-remove, changing nothing', async () => {
  const { a, k, file, before } = await dryRuns();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const out = JSON.parse(c.stdout);
  const data = out.data || out;
  assert(data.outcome === 'would-remove' && data.change === null && linksAre(data, [{ type: HAS_ELEMENT, from: k.petSuperset, to: k.twoHome }]), `the command answers would-remove, with pet's superset's link and change null; got ${show(data).slice(0, 400)}`);
  assert(show(into(S.readState(file), k.twoHome)) === show(into(before, k.twoHome)), 'and Two Home is still in pet');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
