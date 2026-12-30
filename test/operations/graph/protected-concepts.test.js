'use strict';
/**
 * The owner's protected concepts, held on the write path: its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/100-protected-concepts-guard.md (AC1–AC11)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0100-protected-concepts-guard.md (Decisions 1–5)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/100-protected-concepts-guard.test-plan.md
 *
 * Stack-free: the real catalog through test/helpers/operationsHarness.js, every statement on the Cypher engine, over
 * test/helpers/protectedGraph.js's graphs (its header says what each node is for). WORLD has toy marked (ball below it)
 * and four rulings; PLAIN has neither a protected nor a ruling concept. Each run starts from a copy of one.
 *
 *   PC1  with nothing protected, an admin's write runs as before, its entry with no ruling
 *   PC2  an admin's write into a marked concept is refused 403 protected-concept, naming it, and nothing is kept
 *   PC3  the owner's and a local caller's same write pass, with no ruling; the owner's ruling is ignored
 *   PC4  a subconcept of a marked concept is protected
 *   PC5  a ruling that names the concept lets the write through; the entry and graph history name the ruling
 *   PC6  a key that is no ruling, a ruling that names another concept and a ruling with no concepts are refused
 *   PC7  a ruling on the marked concept opens its subconcept; one on the subconcept doesn't open the parent
 *   PC8  a relationship from an outside node to a protected node is free; one out of a protected node is held
 *   PC9  an admin's delete-node of a protected element and delete-concept of a protected subconcept are refused
 *   PC10 an admin can't mark, unmark, or make, change or delete a ruling, even with a good ruling
 *   PC11 an admin can't make a protected or a ruling concept where the owner has none
 *   PC12 the owner marks with add-to-concept and unmarks with remove-from-concept
 *   PC13 graph batch: a step is held as its own call; a step's ruling, and the batch's for a step that cites none
 *   PC14 a repeat that changes nothing passes with no ruling
 *   PC15 a ruling the owner deleted no longer passes
 *   PC16 a read of the protected state that fails is a failure, and nothing is kept
 *   PC17 changedKeys: the keys each kind of change names; a change's `to` is not among them
 *   PC18 the catalog: every write through the path takes ruling and lists protected-concept; no other operation does,
 *        but import nostr and export nostr, which take ruling and list no refusal (story graph-operations-first-slice
 *        #124, ADR graph-operations-first-slice/0124 Decisions 2 and 3); a declaration of its own ruling input is left out
 *   PC19 the external CLI's skill and README say what an agent does when refused: stop, ask the owner, --ruling <key>
 *   Review round 1 (engineering-team/reviews/graph-operations-first-slice/100-protected-concepts-guard.md):
 *   PC20 (finding 1) link-set and unlink-set: the set that moves counts as changed, both ways; a ruling on one protected
 *        concept can't put another under it; a control concept's superset can't be moved at all
 *   PC21 (finding 2) a node of two protected concepts needs a ruling that opens both, before the write and after it;
 *        a concept another of the node's concepts is below needs no opener of its own
 *   PC22 (finding 3) a marked header with no superset is protected
 *   PC23 (finding 4) a write out of a protected concept's core node, superset, set or property alone is held
 *   PC24 (finding 5) isGuarded: the owner and a local caller pass; an admin, signed-in, no role and no caller are held
 *   PC25 (finding 9) three levels: a ruling on the middle one opens the lowest, and so does one on the top
 *   PC26 (finding 9) a relationship out of a ruling is held; a ruling a write didn't need isn't recorded; a ruling that
 *        isn't a tapestryKey is invalid-input
 *   PC27 (finding 9) judge over hand-made states: a node only the state before holds, one only the state after holds, a
 *        control node only the state before holds, a concept only the state after puts below another, and a node of
 *        two concepts one below the other; an admin's delete-concept of an emptied ruling concept is held
 *   PC28 (finding 9) writeStep hands neither apply nor the declared guards the input ruling; apply's context has it
 *   PC29 (finding 9) recordChange refuses a ruling that isn't text; every key of an answered entry is in ENTRY's schema
 *   Review round 2:
 *   PC30 (finding 10) a protected concept whose place under protected concepts changes must be opened in each state:
 *        with marked toy under free shelf, crate's ruling can't link shelf under marked crate, nor then write into toy
 *        or unlink shelf; linking shelf under a free concept stays free
 *   PC31 (finding 11) a node in two protected concepts, neither below the other, in one state needs a ruling on both
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/protectedGraph');

const { ROOT, ADMIN, assert, show } = S;
const { post, get, go, put, world, plain, has, entries, entryCount, readState } = W;
const { test, run } = S.makeSuite('operations: the owner\'s protected concepts');

const CODE = 'protected-concept';
const err = (r) => String(r && r.body && r.body.error);
const data = (r) => r.body && r.body.data;
const el = (concept, name, extra = {}) => ({ ...W.element(concept, name), ...extra });

function refused(r, what, keys) {
  assert(r.status === 403, `${what}: 403; got ${r.status} ${show(r.body).slice(0, 500)}`);
  assert(r.body.code === CODE, `${what}: code ${CODE}; got ${show(r.body).slice(0, 500)}`);
  if (keys) assert(show([...r.body.concepts].sort()) === show([...keys].sort()), `${what}: concepts ${show(keys)}; got ${show(r.body.concepts)}`);
}
function passed(r, what) {
  assert(r.status === 200, `${what}: 200; got ${r.status} ${show(r.body).slice(0, 500)}`);
}

/** The first concept header named `name` in a state → its tapestryKey. */
function headerNamed(state, name) {
  const n = state.nodes.find((x) => x.labels.includes('ConceptHeader') && x.props.name === name);
  assert(n, `the graph has a header named ${name}`);
  return n.props.tapestryKey;
}

/** The owner's `setup` (each must answer 200), then `next(setupAnswers, k)`'s requests, over one copy of `graph`. */
async function after(graph, setup, next, spec) {
  const g = await graph();
  const { dir, file } = put(g.state);
  const s = go(file, dir, setup);
  for (const q of setup) passed(s.req(q.id), `setup ${q.id}`);
  const mid = readState(file);
  const a = go(file, dir, next(s, g.k), spec);
  return { a, k: g.k, s, mid, state: readState(file) };
}
const linked = (state, parent, set) => {
  const eid = (key) => (state.nodes.find((n) => n.props.tapestryKey === key) || {}).eid;
  return state.rels.some((r) => r.type === 'IS_A_SUPERSET_OF' && r.from === eid(parent) && r.to === eid(set));
};
const mark = (id, node, k) => post(id, 'add-to-concept', { node, concept: k.protected.conceptHeader, fields: { description: 'the owner keeps it' } });

/** One run over a copy of `graph` → { a, state (after), before (the state it began with) }. */
async function over(graph, requests, spec) {
  const g = await graph();
  const { dir, file } = put(g.state);
  const a = go(file, dir, requests, spec);
  return { a, k: g.k, state: readState(file), before: g.state };
}

// ── PC1 ──
test('PC1: with nothing protected, an admin\'s write runs as before, and its entry has no ruling', async () => {
  const { k } = await plain();
  const { a, state } = await over(plain, [
    post('make', 'create-element', el(k.shelf.conceptHeader, 'Pine'), 'admin'),
    post('link', 'add-relationship', { from: k.oak, to: k.shelf.conceptHeader, type: 'CITES' }, 'admin'),
  ]);
  for (const id of ['make', 'link']) passed(a.req(id), id);
  const change = data(a.req('make')).change;
  assert(change && change.by.role === 'admin' && change.by.pubkey === ADMIN, `the entry is the admin's; got ${show(change)}`);
  assert(!Object.prototype.hasOwnProperty.call(change, 'ruling'), `no ruling key; got ${show(change)}`);
  assert(entries(state).every((e) => e.ruling === undefined), 'no stored entry holds a ruling');
});

// ── PC2, PC3 ──
test('PC2: an admin\'s create-element in a marked concept is refused 403 protected-concept, naming it, and nothing is kept', async () => {
  const { k } = await world();
  const { a, state, before } = await over(world, [post('rex', 'create-element', el(k.toy.conceptHeader, 'Rex'), 'admin')]);
  const r = a.req('rex');
  refused(r, 'rex', [k.toy.conceptHeader]);
  assert(err(r).includes('"toy"') && err(r).includes(k.toy.conceptHeader), `the words name toy and its key; got ${err(r)}`);
  assert(/cites no ruling/.test(err(r)), `the words say no ruling was cited; got ${err(r)}`);
  assert(/ask the owner for a ruling that names it/.test(err(r)) && /ruling set to that ruling's tapestryKey/.test(err(r)), `the words say how to get a ruling; got ${err(r)}`);
  assert(!state.nodes.some((n) => n.props.name === 'Rex' || n.props.tapestryValue === 'Rex'), 'no element Rex was kept');
  assert(entryCount(state) === entryCount(before), 'no entry was recorded');
  assert(state.nodes.length === before.nodes.length && state.rels.length === before.rels.length, 'the graph is as it was');
});

test('PC3: the owner\'s and a local caller\'s same write pass with no ruling, and an owner\'s ruling is ignored', async () => {
  const { k } = await world();
  const { a } = await over(world, [
    post('owner', 'create-element', el(k.toy.conceptHeader, 'Rex'), 'owner'),
    post('local', 'create-element', el(k.toy.conceptHeader, 'Dino'), 'local'),
    post('ownerBogus', 'create-element', el(k.toy.conceptHeader, 'Kite', { ruling: crypto.randomUUID() }), 'owner'),
  ]);
  for (const id of ['owner', 'local', 'ownerBogus']) {
    passed(a.req(id), id);
    const change = data(a.req(id)).change;
    assert(change && !Object.prototype.hasOwnProperty.call(change, 'ruling'), `${id}: its entry names no ruling; got ${show(change)}`);
  }
  assert(data(a.req('local')).change.by.role === 'local', 'the local write is recorded as local');
});

// ── PC4 ──
test('PC4: a subconcept of a marked concept is protected', async () => {
  const { k } = await world();
  const { a } = await over(world, [
    post('ball', 'create-element', el(k.ball.conceptHeader, 'Blue'), 'admin'),
    post('update', 'update-node', { node: k.red, concept: k.ball.conceptHeader, description: 'a red ball, bigger' }, 'admin'),
  ]);
  for (const id of ['ball', 'update']) {
    refused(a.req(id), id);
    assert(a.req(id).body.concepts.includes(k.ball.conceptHeader), `${id}: names ball; got ${show(a.req(id).body.concepts)}`);
  }
});

// ── PC5 ──
test('PC5: a ruling that names the concept lets the admin\'s write through; its entry and graph history name the ruling', async () => {
  const { k } = await world();
  const { a, state } = await over(world, [
    post('rex', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.toyRuling }), 'admin'),
  ]);
  const r = a.req('rex');
  passed(r, 'rex');
  const change = data(r).change;
  assert(change && change.ruling === k.toyRuling, `the entry names the ruling; got ${show(change)}`);
  const stored = entries(state).find((e) => e.tapestryKey === change.id);
  assert(stored && stored.ruling === k.toyRuling, `the stored entry holds ruling; got ${show(stored)}`);
  const key = data(r).element.tapestryKey;
  const { dir, file } = put(state);
  const h = go(file, dir, [get('history', `/api/tapestry/graph/history?node=${key}`)]).req('history');
  passed(h, 'history');
  const listed = data(h).entries.find((e) => e.id === change.id);
  assert(listed && listed.ruling === k.toyRuling, `graph history answers the ruling; got ${show(listed)}`);
  const others = data(h).entries.filter((e) => e.id !== change.id);
  assert(others.every((e) => !Object.prototype.hasOwnProperty.call(e, 'ruling')), 'an entry with no ruling has no ruling key');
});

// ── PC6 ──
test('PC6: a key that is no ruling, a ruling that names another concept and a ruling with no concepts are each refused', async () => {
  const { k } = await world();
  const nobody = crypto.randomUUID();
  const { a, state, before } = await over(world, [
    post('none', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: nobody }), 'admin'),
    post('element', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.teddy }), 'admin'),
    post('other', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.shelfRuling }), 'admin'),
    post('empty', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.emptyRuling }), 'admin'),
  ]);
  for (const id of ['none', 'element']) {
    refused(a.req(id), id, [k.toy.conceptHeader]);
    assert(/is no ruling of the owner's/.test(err(a.req(id))), `${id}: the words say it is no ruling; got ${err(a.req(id))}`);
  }
  for (const [id, ruling] of [['other', k.shelfRuling], ['empty', k.emptyRuling]]) {
    refused(a.req(id), id, [k.toy.conceptHeader]);
    assert(err(a.req(id)).includes(`the ruling it cites, ${ruling}, doesn't name it`), `${id}: the words say the ruling doesn't name it; got ${err(a.req(id))}`);
  }
  assert(entryCount(state) === entryCount(before), 'nothing was recorded');
});

// ── PC7 ──
test('PC7: a ruling on the marked concept opens its subconcept; a ruling on the subconcept opens it and not the parent', async () => {
  const { k } = await world();
  const { a } = await over(world, [
    post('toyOpensBall', 'create-element', el(k.ball.conceptHeader, 'Blue', { ruling: k.toyRuling }), 'admin'),
    post('ballOpensBall', 'create-element', el(k.ball.conceptHeader, 'Green', { ruling: k.ballRuling }), 'admin'),
    post('ballNotToy', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.ballRuling }), 'admin'),
    post('toyHeader', 'update-concept', { concept: k.ball.conceptHeader, description: 'round toys' }, 'admin'),
    post('toyHeaderRuled', 'update-concept', { concept: k.ball.conceptHeader, description: 'round toys', ruling: k.toyRuling }, 'admin'),
  ]);
  passed(a.req('toyOpensBall'), 'toyOpensBall');
  passed(a.req('ballOpensBall'), 'ballOpensBall');
  refused(a.req('ballNotToy'), 'ballNotToy', [k.toy.conceptHeader]);
  refused(a.req('toyHeader'), 'toyHeader');
  passed(a.req('toyHeaderRuled'), 'toyHeaderRuled: a ruling on toy opens ball\'s header');
  assert(data(a.req('toyHeaderRuled')).change.ruling === k.toyRuling, 'its entry names the ruling');
});

// ── PC8 ──
test('PC8: a relationship from an outside node to a protected node is free; one out of a protected node is held', async () => {
  const { k } = await world();
  const { a } = await over(world, [
    post('in', 'add-relationship', { from: k.oak, to: k.teddy, type: 'CITES' }, 'admin'),
    post('inSuperset', 'add-relationship', { from: k.oak, to: k.toy.nodes.superset, type: 'CITES' }, 'admin'),
    post('out', 'add-relationship', { from: k.teddy, to: k.oak, type: 'CITES' }, 'admin'),
  ]);
  passed(a.req('in'), 'in');
  passed(a.req('inSuperset'), 'inSuperset');
  assert(!Object.prototype.hasOwnProperty.call(data(a.req('in')).change, 'ruling'), 'a free write names no ruling');
  refused(a.req('out'), 'out', [k.toy.conceptHeader]);
});

// ── PC9 ──
test('PC9: an admin\'s delete-node of a protected element and delete-concept of a protected concept are refused, and the nodes stay', async () => {
  const { k } = await world();
  const { a, state } = await over(world, [
    post('node', 'delete-node', { node: k.red }, 'admin'),
    // The owner empties ball first, so delete-concept's own not-empty doesn't answer before the guard does.
    post('empty', 'delete-node', { node: k.red }, 'owner'),
    post('concept', 'delete-concept', { concept: k.ball.conceptHeader }, 'admin'),
  ]);
  refused(a.req('node'), 'node');
  assert(a.req('node').body.concepts.includes(k.ball.conceptHeader), `node: names ball; got ${show(a.req('node').body.concepts)}`);
  refused(a.req('concept'), 'concept');
  passed(a.req('empty'), 'empty');
  assert(has(state, k.ball.conceptHeader) && has(state, k.ball.nodes.superset), 'the nodes are still there');
});

// ── PC10 ──
test('PC10: an admin can\'t mark, unmark, or make, change or delete a ruling, even citing a good ruling', async () => {
  const { k } = await world();
  const P = k.protected.conceptHeader;
  const R = k.ruling.conceptHeader;
  const { a, state, before } = await over(world, [
    post('mark', 'add-to-concept', { node: k.shelf.conceptHeader, concept: P, fields: { description: 'x' }, ruling: k.shelfRuling }, 'admin'),
    post('unmark', 'remove-from-concept', { node: k.toy.conceptHeader, concept: P, ruling: k.toyRuling }, 'admin'),
    post('make', 'create-element', { ...W.element(R, 'my ruling', { concepts: [k.toy.conceptHeader] }), ruling: k.toyRuling }, 'admin'),
    post('change', 'update-node', { node: k.shelfRuling, fields: { concepts: [k.toy.conceptHeader] }, ruling: k.toyRuling }, 'admin'),
    post('delete', 'delete-node', { node: k.toyRuling, ruling: k.toyRuling }, 'admin'),
    post('rename', 'update-concept', { concept: P, description: 'mine now', ruling: k.toyRuling }, 'admin'),
  ]);
  for (const [id, control] of [['mark', P], ['unmark', P], ['make', R], ['change', R], ['delete', R], ['rename', P]]) {
    refused(a.req(id), id);
    assert(a.req(id).body.concepts.includes(control), `${id}: names the control concept; got ${show(a.req(id).body.concepts)}`);
    assert(/Only the owner changes them, and no ruling opens them/.test(err(a.req(id))), `${id}: the owner-only words; got ${err(a.req(id))}`);
  }
  assert(entryCount(state) === entryCount(before) && state.nodes.length === before.nodes.length, 'nothing was kept');
});

// ── PC11 ──
test('PC11: an admin can\'t make a protected or a ruling concept where the owner has none; the owner can', async () => {
  const { a, state, before } = await over(plain, [
    post('protected', 'create-concept', { name: 'protected' }, 'admin'),
    post('ruling', 'create-concept', { name: 'ruling' }, 'admin'),
    post('owner', 'create-concept', { name: 'protected' }, 'owner'),
  ]);
  refused(a.req('protected'), 'protected');
  refused(a.req('ruling'), 'ruling');
  assert(/Only the owner changes them/.test(err(a.req('protected'))), `the owner-only words; got ${err(a.req('protected'))}`);
  passed(a.req('owner'), 'owner');
  assert(entryCount(state) === entryCount(before) + 1, 'only the owner\'s concept was recorded');
});

// ── PC12 ──
test('PC12: the owner marks with add-to-concept and unmarks with remove-from-concept', async () => {
  const { k } = await world();
  const P = k.protected.conceptHeader;
  const { a } = await over(world, [
    post('free', 'create-element', el(k.shelf.conceptHeader, 'Pine'), 'admin'),
    post('mark', 'add-to-concept', { node: k.shelf.conceptHeader, concept: P, fields: { description: 'the owner keeps it' } }, 'owner'),
    post('held', 'create-element', el(k.shelf.conceptHeader, 'Birch'), 'admin'),
    post('ruled', 'create-element', el(k.shelf.conceptHeader, 'Birch', { ruling: k.shelfRuling }), 'admin'),
    post('unmarkToy', 'remove-from-concept', { node: k.toy.conceptHeader, concept: P }, 'owner'),
    post('toyFree', 'create-element', el(k.toy.conceptHeader, 'Rex'), 'admin'),
    post('ballFree', 'create-element', el(k.ball.conceptHeader, 'Blue'), 'admin'),
  ]);
  for (const id of ['free', 'mark', 'ruled', 'unmarkToy', 'toyFree', 'ballFree']) passed(a.req(id), id);
  refused(a.req('held'), 'held', [k.shelf.conceptHeader]);
  assert(data(a.req('ruled')).change.ruling === k.shelfRuling, 'the ruled write names its ruling');
});

// ── PC13 ──
test('PC13: graph batch holds a step as its own call; a step\'s ruling, and the batch\'s for a step that cites none', async () => {
  const { k } = await world();
  const step = (concept, name, extra = {}) => ({ op: 'create-element', inputs: el(concept, name, extra) });
  const { a, state } = await over(world, [
    post('held', 'batch', { steps: [step(k.shelf.conceptHeader, 'Pine'), step(k.toy.conceptHeader, 'Rex')] }, 'admin'),
    post('stepRuled', 'batch', { steps: [step(k.shelf.conceptHeader, 'Pine'), step(k.toy.conceptHeader, 'Rex', { ruling: k.toyRuling })] }, 'admin'),
    post('batchRuled', 'batch', { steps: [step(k.ball.conceptHeader, 'Blue'), step(k.toy.conceptHeader, 'Dino')], ruling: k.toyRuling }, 'admin'),
    post('stepWins', 'batch', { steps: [step(k.toy.conceptHeader, 'Kite', { ruling: k.shelfRuling })], ruling: k.toyRuling }, 'admin'),
  ]);
  const held = a.req('held');
  refused(held, 'held', [k.toy.conceptHeader]);
  assert(show(held.body.step) === show({ index: 1, op: 'create-element', as: null }), `the refusal names the step; got ${show(held.body.step)}`);
  passed(a.req('stepRuled'), 'stepRuled');
  const steps = data(a.req('stepRuled')).steps;
  assert(!Object.prototype.hasOwnProperty.call(steps[0].data.change, 'ruling'), `step 0, outside, names no ruling; got ${show(steps[0].data.change)}`);
  assert(steps[1].data.change.ruling === k.toyRuling && steps[1].data.change.batch.index === 1, `step 1 names the ruling and its batch; got ${show(steps[1].data.change)}`);
  passed(a.req('batchRuled'), 'batchRuled');
  for (const s of data(a.req('batchRuled')).steps) assert(s.data.change.ruling === k.toyRuling, `each step passed by the batch's ruling; got ${show(s.data.change)}`);
  refused(a.req('stepWins'), 'stepWins: a step\'s own ruling stands over the batch\'s', [k.toy.conceptHeader]);
  assert(data(a.req('held')) === undefined, 'a refused batch answers no data');
  const made = (name) => state.nodes.filter((n) => n.props.name === name || n.props.tapestryValue === name).length;
  assert(made('Pine') === 1, `the refused batch kept nothing: Pine was made once, by stepRuled; got ${made('Pine')}`);
  assert(made('Kite') === 0, 'stepWins kept nothing');
});

// ── PC14, PC15 ──
test('PC14: a repeat that changes nothing passes for an admin with no ruling', async () => {
  const { k } = await world();
  const { a } = await over(world, [post('again', 'create-element', el(k.toy.conceptHeader, 'Teddy'), 'admin')]);
  passed(a.req('again'), 'again');
  assert(data(a.req('again')).outcome === 'already-exists' && data(a.req('again')).change === null, `already-exists, no entry; got ${show(data(a.req('again')))}`);
});

test('PC15: a ruling the owner deleted no longer passes', async () => {
  const { k } = await world();
  const { a } = await over(world, [
    post('before', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.toyRuling }), 'admin'),
    post('withdraw', 'delete-node', { node: k.toyRuling }, 'owner'),
    post('after', 'create-element', el(k.toy.conceptHeader, 'Dino', { ruling: k.toyRuling }), 'admin'),
  ]);
  passed(a.req('before'), 'before');
  passed(a.req('withdraw'), 'withdraw');
  refused(a.req('after'), 'after', [k.toy.conceptHeader]);
  assert(/is no ruling of the owner's/.test(err(a.req('after'))), `the words; got ${err(a.req('after'))}`);
});

// ── PC16 ──
test('PC16: a read of the protected state that fails is a failure (500), and nothing is kept', async () => {
  const g = await world();
  const { k } = g;
  const { dir, file } = put(g.state);
  const preload = path.join(dir, 'fail-state.js');
  fs.writeFileSync(preload, `'use strict';
const PC = require(${JSON.stringify(path.join(ROOT, 'src/operations/protected.js'))});
let n = 0;
const real = PC.stateOf;
PC.stateOf = async (read) => { n += 1; if (n === 2) throw new Error('the protected state could not be read'); return real(read); };
`);
  const a = go(file, dir, [post('rex', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.toyRuling }), 'admin')], { preload: [preload] });
  const r = a.req('rex');
  assert(r.status === 500 && r.body.code === 'failed' && /the protected state could not be read/.test(err(r)), `500 failed; got ${r.status} ${show(r.body)}`);
  const after = readState(file);
  assert(entryCount(after) === entryCount(g.state) && after.nodes.length === g.state.nodes.length, 'nothing was kept');
});

// ── PC17 ──
test('PC17: changedKeys gives node, from, concept and nodes, each once, and a change\'s to only when a set is linked or unlinked', () => {
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const rows = [
    [{ change: 'relationship-added', type: 'CITES', from: 'a', to: 'b' }, ['a']],
    [{ change: 'relationship-removed', type: 'CITES', from: 'a', to: 'b', count: 2 }, ['a']],
    [{ change: 'element-created', node: 'e', from: 's', concept: 'h' }, ['e', 's', 'h']],
    [{ change: 'membership-added', type: 'HAS_ELEMENT', from: 's', to: 'e', concept: 'h' }, ['s', 'h']],
    [{ change: 'set-linked', from: 'p', to: 's' }, ['p', 's']],
    [{ change: 'set-unlinked', from: 'p', to: 's' }, ['p', 's']],
    [{ change: 'node-deleted', node: 'e', nodes: ['x', 'y'] }, ['e', 'x', 'y']],
    [{ change: 'concept-created', concept: 'h', nodes: ['h', 'c1', 'c2'] }, ['h', 'c1', 'c2']],
    [{ change: 'copies-set', nodes: ['e1', 'e2'], concept: 'h' }, ['h', 'e1', 'e2']],
    [{ change: 'field-changed', node: 'e', field: 'description', was: 'a', now: 'b' }, ['e']],
    [{ change: 'tag-added', node: 'h', to: 'z' }, ['h']],
  ];
  for (const [c, want] of rows) {
    const got = PC.changedKeys([c]);
    assert(show([...got].sort()) === show([...want].sort()), `${c.change}: ${show(want)}; got ${show(got)}`);
  }
  assert(show(PC.changedKeys([rows[2][0], rows[3][0]])) === show(['e', 's', 'h']), 'each key once');
  assert(show(PC.changedKeys(null)) === '[]' && show(PC.changedKeys([null, 5])) === '[]', 'nothing from nothing');
});

// ── PC18 ──
test('PC18: every write through the path takes ruling and lists protected-concept at 403; no other operation does; a declared ruling input is a problem', () => {
  const I = require(path.join(ROOT, 'src/operations/index.js'));
  const D = require(path.join(ROOT, 'src/operations/declaration.js'));
  const { operations, problems } = I.loadOperations();
  assert(!problems.length, `the shipped catalog loads clean; got ${show(problems)}`);
  let writes = 0;
  for (const op of operations) {
    const applies = typeof op.declaration.apply === 'function';
    const refusal = op.refusals.find((r) => r.code === CODE);
    if (applies) {
      writes += 1;
      assert(op.inputs.ruling && op.inputs.ruling.schema.type === 'string' && !op.inputs.ruling.required, `${op.command}: takes ruling, optional; got ${show(op.inputs.ruling)}`);
      assert(refusal && refusal.status === 403, `${op.command}: lists ${CODE} at 403; got ${show(refusal)}`);
      assert(!op.declaration.inputs || !op.declaration.inputs.ruling, `${op.command}: its declaration names no ruling of its own`);
      assert(I.listEntry(op).inputs.ruling, `${op.command}: the list shows ruling`);
    } else {
      // import nostr and export nostr hold an item, not the call: they take ruling and answer protected (ADR 0124).
      const holdsItems = ['import nostr', 'export nostr'].includes(`${op.group} ${op.name}`);
      assert(holdsItems ? op.inputs.ruling && !op.inputs.ruling.required : !op.inputs.ruling, `${op.command}: ${holdsItems ? 'takes ruling, optional' : 'takes no ruling'}`);
      assert(!refusal, `${op.command}: lists no ${CODE}`);
    }
  }
  assert(writes === 32, `32 writes through the path, graph promote-to-concept the last to come (story graph-operations-first-slice #135); got ${writes}`);
  const decl = {
    group: 'graph', name: 'own-ruling', kind: 'write', access: 'owner-and-admins', summary: 'x',
    inputs: { node: { schema: { type: 'string' } }, ruling: { schema: { type: 'string' } } },
    result: { schema: { type: 'object', properties: { change: { type: 'object', nullable: true } } } },
    repeatKey: ['node'], apply: async () => ({ data: {}, changes: [] }),
  };
  const issues = D.validateDeclaration(decl, { group: 'graph', name: 'own-ruling' });
  assert(issues.some((x) => /input named ruling/.test(x)), `a declared ruling input is a problem; got ${show(issues)}`);
  const plainRun = { ...decl, apply: undefined, run: async () => ({}), repeatKey: undefined };
  delete plainRun.apply;
  assert(!D.validateDeclaration(plainRun, { group: 'graph', name: 'own-ruling' }).some((x) => /input named ruling/.test(x)), 'an operation with run may name an input ruling');
  const refusesOwn = { ...decl, inputs: { node: decl.inputs.node }, refusals: [{ code: CODE, status: 403, when: 'x' }] };
  assert(D.validateDeclaration(refusesOwn, { group: 'graph', name: 'own-ruling' }).some((x) => x.includes(`'${CODE}' repeats a built-in code`)), 'protected-concept is a built-in code no declaration lists');
});

// ── PC19 ──
test('PC19: the external CLI\'s skill and README say what an agent does when refused protected-concept', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const skill = read('clients/cli/skill/SKILL.md');
  const heading = '## A concept the owner protects';
  assert(skill.split('\n').filter((l) => l === heading).length === 1, `the skill has one heading "${heading.slice(3)}"`);
  const at = skill.indexOf(heading);
  // Before the answers and refusals: help-matches-answers.test.js's HM18 keeps the four headings from there to Never together.
  assert(at > skill.indexOf('## Find and call an operation') && at < skill.indexOf('## Answers, refusals and exit codes'), 'it sits after finding and calling an operation, before the answers and refusals');
  const section = skill.slice(at, skill.indexOf('\n## ', at + heading.length));
  const order = ['`protected-concept`', '`concepts`', 'Stop', 'ask for a ruling', '--ruling <key>'];
  let from = 0;
  for (const word of order) {
    const i = section.indexOf(word, from);
    assert(i >= 0, `the section names ${word} after what came before; got ${show(section.slice(0, 1200))}`);
    from = i;
  }
  assert(/no ruling opens/i.test(section), 'the section says no ruling opens the owner\'s list and rulings');
  const readme = read('clients/cli/README.md');
  assert(readme.includes('`protected-concept`') && readme.includes('--ruling <key>') && /ask the owner/.test(readme), 'the README says the same in brief');
});

// ── PC20 (review round 1, finding 1) ──
test('PC20: link-set and unlink-set count the set that moves: a ruling on one protected concept can\'t put another under it, and a control concept\'s superset can\'t move', async () => {
  // shelf marked too; the admin holds shelfRuling only.
  const { k } = await world();
  const { a, mid, state } = await after(world, [mark('markShelf', k.shelf.conceptHeader, k)], () => [
    post('inToy', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.shelfRuling }), 'admin'),
    post('linkToy', 'link-set', { set: k.toy.nodes.superset, parent: k.shelf.nodes.superset, ruling: k.shelfRuling }, 'admin'),
    post('inToyAgain', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.shelfRuling }), 'admin'),
    post('linkRuling', 'link-set', { set: k.ruling.nodes.superset, parent: k.shelf.nodes.superset, ruling: k.shelfRuling }, 'admin'),
  ]);
  for (const id of ['inToy', 'linkToy', 'inToyAgain']) refused(a.req(id), id, [k.toy.conceptHeader]);
  refused(a.req('linkRuling'), 'linkRuling', [k.ruling.conceptHeader]);
  assert(!linked(state, k.shelf.nodes.superset, k.toy.nodes.superset) && !linked(state, k.shelf.nodes.superset, k.ruling.nodes.superset), 'neither superset was linked under shelf\'s');
  assert(entryCount(state) === entryCount(mid), 'no entry was recorded');

  // shelf free: with no ruling, toy's superset can't go under shelf's, nor ruling's; shelf's under toy's needs toy's ruling.
  const two = await over(world, [
    post('toyUnderShelf', 'link-set', { set: k.toy.nodes.superset, parent: k.shelf.nodes.superset }, 'admin'),
    post('rulingUnderShelf', 'link-set', { set: k.ruling.nodes.superset, parent: k.shelf.nodes.superset }, 'admin'),
    post('shelfUnderToy', 'link-set', { set: k.shelf.nodes.superset, parent: k.toy.nodes.superset }, 'admin'),
    post('shelfUnderToyShelfRuling', 'link-set', { set: k.shelf.nodes.superset, parent: k.toy.nodes.superset, ruling: k.shelfRuling }, 'admin'),
    post('shelfUnderToyRuled', 'link-set', { set: k.shelf.nodes.superset, parent: k.toy.nodes.superset, ruling: k.toyRuling }, 'admin'),
  ]);
  refused(two.a.req('toyUnderShelf'), 'toyUnderShelf', [k.toy.conceptHeader]);
  refused(two.a.req('rulingUnderShelf'), 'rulingUnderShelf', [k.ruling.conceptHeader]);
  // Under toy's superset, shelf's would be protected: the refusal names shelf as well as toy.
  refused(two.a.req('shelfUnderToy'), 'shelfUnderToy', [k.toy.conceptHeader, k.shelf.conceptHeader]);
  refused(two.a.req('shelfUnderToyShelfRuling'), 'shelfUnderToyShelfRuling', [k.toy.conceptHeader]);
  passed(two.a.req('shelfUnderToyRuled'), 'shelfUnderToyRuled');
  assert(data(two.a.req('shelfUnderToyRuled')).change.ruling === k.toyRuling, `the link's entry names toy's ruling; got ${show(data(two.a.req('shelfUnderToyRuled')).change)}`);
  assert(linked(two.state, k.toy.nodes.superset, k.shelf.nodes.superset) && !linked(two.state, k.shelf.nodes.superset, k.toy.nodes.superset), 'only shelf\'s superset went under toy\'s');

  // unlink: the owner put toy's superset under free shelf's; taking it out again changes toy.
  const three = await after(world, [post('ownerLink', 'link-set', { set: k.toy.nodes.superset, parent: k.shelf.nodes.superset })], () => [
    post('unlink', 'unlink-set', { set: k.toy.nodes.superset, parent: k.shelf.nodes.superset }, 'admin'),
    post('unlinkShelfRuling', 'unlink-set', { set: k.toy.nodes.superset, parent: k.shelf.nodes.superset, ruling: k.shelfRuling }, 'admin'),
    post('unlinkRuled', 'unlink-set', { set: k.toy.nodes.superset, parent: k.shelf.nodes.superset, ruling: k.toyRuling }, 'admin'),
  ]);
  refused(three.a.req('unlink'), 'unlink', [k.toy.conceptHeader]);
  refused(three.a.req('unlinkShelfRuling'), 'unlinkShelfRuling', [k.toy.conceptHeader]);
  passed(three.a.req('unlinkRuled'), 'unlinkRuled');
  assert(!linked(three.state, k.shelf.nodes.superset, k.toy.nodes.superset), 'the ruled unlink took toy\'s superset out');
});

// ── PC21 (review round 1, finding 2) ──
test('PC21: a node of two protected concepts needs a ruling that opens both, before the write and after it; a concept another of its concepts is below needs no opener', async () => {
  const k0 = (await world()).k;
  const fields = { description: 'one more section' };
  const { a, s } = await after(world, [
    mark('markShelf', k0.shelf.conceptHeader, k0),
    post('both', 'create-element', W.element(k0.ruling.conceptHeader, 'toy and shelf ruling', { concepts: [k0.toy.conceptHeader, k0.shelf.conceptHeader] })),
  ], (setup, k) => [
    post('oakIntoToy', 'add-to-concept', { node: k.oak, concept: k.toy.conceptHeader, fields, ruling: k.toyRuling }, 'admin'),
    post('teddyIntoShelf', 'add-to-concept', { node: k.teddy, concept: k.shelf.conceptHeader, fields, ruling: k.shelfRuling }, 'admin'),
    post('oakIntoToyBoth', 'add-to-concept', { node: k.oak, concept: k.toy.conceptHeader, fields, ruling: setup.req('both').body.data.element.tapestryKey }, 'admin'),
  ]);
  const k = k0;
  refused(a.req('oakIntoToy'), 'oakIntoToy', [k.shelf.conceptHeader]);
  assert(/doesn't name it/.test(err(a.req('oakIntoToy'))), `the words say the ruling doesn't name shelf; got ${err(a.req('oakIntoToy'))}`);
  refused(a.req('teddyIntoShelf'), 'teddyIntoShelf', [k.toy.conceptHeader]);
  passed(a.req('oakIntoToyBoth'), 'oakIntoToyBoth');
  assert(data(a.req('oakIntoToyBoth')).change.ruling === s.req('both').body.data.element.tapestryKey, 'the entry names the ruling on both');

  const two = await over(world, [
    post('teddyIntoBall', 'add-to-concept', { node: k.teddy, concept: k.ball.conceptHeader, fields, ruling: k.ballRuling }, 'admin'),
    post('redByBall', 'update-node', { node: k.red, concept: k.ball.conceptHeader, description: 'a red ball, rounder', ruling: k.ballRuling }, 'admin'),
    post('teddyIntoBallByToy', 'add-to-concept', { node: k.teddy, concept: k.ball.conceptHeader, fields, ruling: k.toyRuling }, 'admin'),
  ]);
  refused(two.a.req('teddyIntoBall'), 'teddyIntoBall', [k.toy.conceptHeader]);
  passed(two.a.req('redByBall'), 'redByBall: Red is in ball and, through the thread, in toy; ball is below toy, so ballRuling opens it');
  passed(two.a.req('teddyIntoBallByToy'), 'teddyIntoBallByToy: toyRuling opens toy and ball below it');
});

// ── PC22 (review round 1, finding 3) ──
test('PC22: a marked header with no superset is protected', async () => {
  const { k, state } = await world();
  const widget = headerNamed(state, 'widget');
  const { a, mid, state: end } = await after(world, [mark('markWidget', widget, k)], () => [
    post('outOfWidget', 'add-relationship', { from: widget, to: k.oak, type: 'CITES' }, 'admin'),
    post('intoWidget', 'add-relationship', { from: k.oak, to: widget, type: 'CITES' }, 'admin'),
  ]);
  refused(a.req('outOfWidget'), 'outOfWidget', [widget]);
  passed(a.req('intoWidget'), 'intoWidget: pointing at it is free');
  assert(entryCount(end) === entryCount(mid) + 1, 'only the free write recorded an entry');
});

// ── PC23 (review round 1, finding 4) ──
test('PC23: a write out of a protected concept\'s core node, superset, set or property alone is held', async () => {
  const g = await world();
  const k = g.k;
  const { state, keys } = W.withParts(g.state, k);
  const { dir, file } = put(state);
  const from = { schema: k.toy.nodes.jsonSchema, superset: k.toy.nodes.superset, set: keys.set, wheels: keys.wheels };
  const a = go(file, dir, Object.entries(from).map(([id, key]) => post(id, 'add-relationship', { from: key, to: k.oak, type: 'CITES' }, 'admin')));
  for (const id of Object.keys(from)) refused(a.req(id), id, [k.toy.conceptHeader]);
  const b = go(file, dir, [post('ruled', 'add-relationship', { from: keys.wheels, to: k.oak, type: 'CITES', ruling: k.toyRuling }, 'admin')]);
  passed(b.req('ruled'), 'ruled');
});

// ── PC24 (review round 1, finding 5) ──
test('PC24: isGuarded: the owner and a local caller pass; an admin, a signed-in caller, a caller with no role and no caller are held', () => {
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  for (const c of [{ role: 'owner', pubkey: 'x' }, { role: 'local' }]) assert(PC.isGuarded(c) === false, `${show(c)} passes`);
  for (const c of [{ role: 'admin', pubkey: ADMIN }, { role: 'signed-in', pubkey: 'y' }, {}, null, undefined]) assert(PC.isGuarded(c) === true, `${show(c)} is held`);
});

// ── PC25 (review round 1, finding 9: P18) ──
test('PC25: three levels: a ruling on the middle concept opens the lowest, and so does one on the top', async () => {
  const k0 = (await world()).k;
  const { a, s } = await after(world, [post('marble', 'create-concept', { name: 'marble' })], (setup, k) => {
    const marble = setup.req('marble').body.data.concept;
    return [
      post('link', 'link-set', { set: marble.nodes.superset, parent: k.ball.nodes.superset }, 'owner'),
      post('byBall', 'create-element', el(marble.conceptHeader, 'Glassy', { ruling: k.ballRuling }), 'admin'),
      post('byToy', 'create-element', el(marble.conceptHeader, 'Steely', { ruling: k.toyRuling }), 'admin'),
      post('byShelf', 'create-element', el(marble.conceptHeader, 'Clay', { ruling: k.shelfRuling }), 'admin'),
    ];
  });
  const marble = s.req('marble').body.data.concept.conceptHeader;
  passed(a.req('link'), 'link');
  passed(a.req('byBall'), 'byBall');
  passed(a.req('byToy'), 'byToy');
  refused(a.req('byShelf'), 'byShelf', [marble]);
  assert(data(a.req('byBall')).change.ruling === k0.ballRuling, 'the entry names ball\'s ruling');
});

// ── PC26 (review round 1, finding 9: P20, P41, P47) ──
test('PC26: a relationship out of a ruling is held; a ruling a write didn\'t need isn\'t recorded; a ruling that isn\'t a tapestryKey is invalid-input', async () => {
  const { k } = await world();
  const { a } = await over(world, [
    post('outOfRuling', 'add-relationship', { from: k.toyRuling, to: k.oak, type: 'CITES', ruling: k.toyRuling }, 'admin'),
    post('notNeeded', 'create-element', el(k.shelf.conceptHeader, 'Pine', { ruling: k.shelfRuling }), 'admin'),
    post('notAKey', 'create-element', el(k.shelf.conceptHeader, 'Birch', { ruling: 'x' }), 'admin'),
  ]);
  refused(a.req('outOfRuling'), 'outOfRuling', [k.ruling.conceptHeader]);
  passed(a.req('notNeeded'), 'notNeeded');
  const change = data(a.req('notNeeded')).change;
  assert(change && !Object.prototype.hasOwnProperty.call(change, 'ruling'), `shelf isn't protected, so the entry names no ruling; got ${show(change)}`);
  const r = a.req('notAKey');
  assert(r.status === 400 && r.body.code === 'invalid-input' && r.body.input === 'ruling', `ruling "x" is invalid-input, naming ruling; got ${r.status} ${show(r.body).slice(0, 300)}`);
});

// ── PC27 (review round 1, finding 9: P33 to P37) ──
test('PC27: judge reads both states: a node only before, only after, a control node only before, a concept only the state after puts below another, a node of two concepts one below the other', async () => {
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const read = async () => [];
  const st = ({ control = {}, byNode = {}, up = {} } = {}) => {
    const m = (o) => new Map(Object.entries(o).map(([key, xs]) => [key, new Set(xs)]));
    return { empty: false, control: m(control), byNode: m(byNode), up: m(up), rulings: new Set(), rulingKeys: [] };
  };
  const none = st();
  const ruled = (...cs) => ({ key: 'r', concepts: new Set(cs) });
  async function refusedBy(args, keys, what) {
    let e = null;
    try { await PC.judge({ read, operation: 'graph x', cited: undefined, ruling: null, ...args }); } catch (x) { e = x; }
    assert(e && e.code === CODE && show(e.extra.concepts) === show(keys), `${what}: refused naming ${show(keys)}; got ${show(e && { code: e.code, concepts: e.extra && e.extra.concepts, message: e.message })}`);
  }
  const c = st({ byNode: { n: ['c'] }, up: { c: ['c'] } });
  await refusedBy({ changed: ['n'], before: c, after: none }, ['c'], 'a node the write deleted');
  await refusedBy({ changed: ['n'], before: none, after: c }, ['c'], 'a node the write made');
  await refusedBy({ changed: ['n'], before: st({ control: { n: ['r'] } }), after: none }, ['r'], 'a control node the write deleted');
  const below = st({ byNode: { n: ['c2'] }, up: { c2: ['c2', 'c1'] } });
  assert(await PC.judge({ read, operation: 'graph x', changed: ['n'], before: none, after: below, cited: 'r', ruling: ruled('c1') }) === true, 'a concept the state after puts below c1 is opened by a ruling on c1');
  await refusedBy({ changed: ['n'], before: none, after: below, cited: 'r', ruling: ruled('c3') }, ['c2'], 'the same with a ruling on another concept');
  const two = st({ byNode: { n: ['ball', 'toy'] }, up: { ball: ['ball', 'toy'], toy: ['toy'] } });
  assert(await PC.judge({ read, operation: 'graph x', changed: ['n'], before: two, after: two, cited: 'r', ruling: ruled('ball') }) === true, 'a ruling on ball opens a node in ball and, through it, in toy');
  await refusedBy({ changed: ['n'], before: two, after: two }, ['ball'], 'with no ruling only ball, the lower, is named');
  assert(await PC.judge({ read, operation: 'graph x', changed: ['m'], before: two, after: two, cited: 'r', ruling: ruled('toy') }) === false, 'a node of no protected concept opens nothing');

  // An admin's delete-concept of the ruling concept, emptied by the owner, is held: it is a control concept.
  const { k } = await world();
  const { a, state } = await after(world, ['toyRuling', 'ballRuling', 'shelfRuling', 'emptyRuling'].map((r) => post(`del-${r}`, 'delete-node', { node: k[r] })), () => [
    post('dropRuling', 'delete-concept', { concept: k.ruling.conceptHeader }, 'admin'),
  ]);
  refused(a.req('dropRuling'), 'dropRuling', [k.ruling.conceptHeader]);
  assert(has(state, k.ruling.conceptHeader), 'the ruling concept is still there');
});

// ── PC28 (review round 1, finding 9: W7, W8) ──
test('PC28: writeStep hands neither apply nor the declared guards the input ruling; apply\'s context has it', async () => {
  const { writeStep } = require(path.join(ROOT, 'src/operations/write.js'));
  const seen = {};
  const op = {
    group: 'graph',
    name: 'fixture',
    declaration: {
      guards: [{ rule: 'concept-slug-unique', items: (inputs) => { seen.guard = Object.keys(inputs).sort(); return []; } }],
      apply: async (inputs, context) => { seen.apply = Object.keys(inputs).sort(); seen.context = context.ruling; return { data: { ok: true }, changes: [] }; },
    },
  };
  const tx = { read: async () => [], run: async () => ({ rows: [] }) };
  const key = crypto.randomUUID();
  const data_ = await writeStep(tx, op, { a: 1, ruling: key }, { caller: { role: 'admin', pubkey: ADMIN } }, new Date().toISOString());
  assert(show(seen.guard) === show(['a']), `the guard's items get the inputs without ruling; got ${show(seen.guard)}`);
  assert(show(seen.apply) === show(['a']), `apply gets the inputs without ruling; got ${show(seen.apply)}`);
  assert(seen.context === key, `apply's context has the ruling cited; got ${show(seen.context)}`);
  assert(data_.ok === true && data_.change === null, `it answers apply's data, with no change; got ${show(data_)}`);
});

// ── PC29 (review round 1, finding 9: C5, C6) ──
test('PC29: recordChange refuses a ruling that isn\'t text; every key of an answered entry is in the entry schema', async () => {
  const C = require(path.join(ROOT, 'src/operations/changes.js'));
  let ran = 0;
  const tx = { run: async () => { ran += 1; return { rows: [{ id: crypto.randomUUID() }] }; } };
  const what = { at: new Date().toISOString(), caller: { role: 'admin', pubkey: ADMIN }, operation: 'graph x', changes: [{ change: 'field-changed', node: crypto.randomUUID() }] };
  for (const bad of [5, '', {}, ['k']]) {
    let e = null;
    try { await C.recordChange(tx, { ...what, ruling: bad }); } catch (x) { e = x; }
    assert(e && /ruling is a tapestryKey/.test(e.message), `a ruling of ${show(bad)} is refused; got ${show(e && e.message)}`);
  }
  assert(ran === 0, 'nothing was written for a bad ruling');
  const key = crypto.randomUUID();
  const entry = await C.recordChange(tx, { ...what, ruling: key });
  assert(entry.ruling === key, `the entry answers the ruling; got ${show(entry)}`);
  for (const f of Object.keys(entry)) assert(Object.prototype.hasOwnProperty.call(C.ENTRY.properties, f), `the entry's ${f} is described in its schema`);
  assert(C.ENTRY.properties.ruling.type === 'string', 'ruling is text in the entry schema');
});

// ── PC30 (review round 2, finding 10) ──
test('PC30: with marked toy under free shelf, a ruling on crate can\'t link shelf under crate, write into toy after it, or unlink shelf from crate', async () => {
  const k0 = (await world()).k;
  const setup = [
    post('toyUnderShelf', 'link-set', { set: k0.toy.nodes.superset, parent: k0.shelf.nodes.superset }),
    post('crate', 'create-concept', { name: 'crate' }),
  ];
  const { a, s, state } = await after(world, setup, (st, k) => {
    const crate = st.req('crate').body.data.concept;
    return [
      mark('markCrate', crate.conceptHeader, k),
      post('crateRuling', 'create-element', W.element(k.ruling.conceptHeader, 'crate ruling', { concepts: [crate.conceptHeader] })),
    ];
  });
  passed(a.req('markCrate'), 'markCrate');
  passed(a.req('crateRuling'), 'crateRuling');
  const k = k0;
  const crate = s.req('crate').body.data.concept;
  const crateRuling = a.req('crateRuling').body.data.element.tapestryKey;
  const { dir, file } = put(state);
  const b = go(file, dir, [
    post('inToy', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: crateRuling }), 'admin'),
    post('shelfUnderCrate', 'link-set', { set: k.shelf.nodes.superset, parent: crate.nodes.superset, ruling: crateRuling }, 'admin'),
    post('inToyAfter', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: crateRuling }), 'admin'),
    post('toyDescription', 'update-concept', { concept: k.toy.conceptHeader, description: 'Toys, kept in a crate.', ruling: crateRuling }, 'admin'),
  ]);
  refused(b.req('inToy'), 'inToy', [k.toy.conceptHeader]);
  refused(b.req('shelfUnderCrate'), 'shelfUnderCrate', [k.toy.conceptHeader]);
  refused(b.req('inToyAfter'), 'inToyAfter', [k.toy.conceptHeader]);
  refused(b.req('toyDescription'), 'toyDescription', [k.toy.conceptHeader]);
  const afterB = readState(file);
  assert(!linked(afterB, crate.nodes.superset, k.shelf.nodes.superset), 'shelf\'s superset was not linked under crate\'s');

  // A ruling that opens toy and crate links shelf under crate; linking shelf under a free concept stays free.
  const both = go(file, dir, [
    post('both', 'create-element', W.element(k.ruling.conceptHeader, 'toy and crate ruling', { concepts: [k.toy.conceptHeader, crate.conceptHeader] })),
    post('pine', 'create-concept', { name: 'pine' }),
  ]);
  passed(both.req('both'), 'both');
  passed(both.req('pine'), 'pine');
  const bothRuling = both.req('both').body.data.element.tapestryKey;
  const pine = both.req('pine').body.data.concept;
  const c = go(file, dir, [
    post('shelfUnderPine', 'link-set', { set: k.shelf.nodes.superset, parent: pine.nodes.superset }, 'admin'),
    post('ballUnderPine', 'link-set', { set: k.ball.nodes.superset, parent: pine.nodes.superset, ruling: k.ballRuling }, 'admin'),
    post('shelfUnderCrateBoth', 'link-set', { set: k.shelf.nodes.superset, parent: crate.nodes.superset, ruling: bothRuling }, 'admin'),
  ]);
  passed(c.req('shelfUnderPine'), 'shelfUnderPine: toy keeps the protected concepts above it');
  passed(c.req('ballUnderPine'), 'ballUnderPine: ball\'s ruling, and no protected concept above ball changes');
  passed(c.req('shelfUnderCrateBoth'), 'shelfUnderCrateBoth');

  // Shelf under crate now: unlinking it changes what toy is under, so it needs a ruling that opens toy in both states.
  const d = go(file, dir, [
    post('unlinkCrateRuling', 'unlink-set', { set: k.shelf.nodes.superset, parent: crate.nodes.superset, ruling: crateRuling }, 'admin'),
    post('unlinkNoRuling', 'unlink-set', { set: k.shelf.nodes.superset, parent: crate.nodes.superset }, 'admin'),
    post('unlinkBoth', 'unlink-set', { set: k.shelf.nodes.superset, parent: crate.nodes.superset, ruling: bothRuling }, 'admin'),
  ]);
  refused(d.req('unlinkCrateRuling'), 'unlinkCrateRuling', [k.toy.conceptHeader]);
  refused(d.req('unlinkNoRuling'), 'unlinkNoRuling');
  assert(d.req('unlinkNoRuling').body.concepts.includes(k.toy.conceptHeader), `unlinkNoRuling names toy; got ${show(d.req('unlinkNoRuling').body.concepts)}`);
  passed(d.req('unlinkBoth'), 'unlinkBoth');
});

// ── PC31 (review round 2, finding 11) ──
test('PC31: a node in two protected concepts, neither below the other, needs a ruling on both', async () => {
  const k0 = (await world()).k;
  const { a } = await after(world, [
    mark('markShelf', k0.shelf.conceptHeader, k0),
    post('oakInToy', 'add-to-concept', { node: k0.oak, concept: k0.toy.conceptHeader, fields: { description: 'a toy shelf' } }),
  ], (st, k) => [
    post('byToy', 'add-relationship', { from: k.oak, to: k.teddy, type: 'CITES', ruling: k.toyRuling }, 'admin'),
    post('byShelf', 'add-relationship', { from: k.oak, to: k.teddy, type: 'CITES', ruling: k.shelfRuling }, 'admin'),
  ]);
  refused(a.req('byToy'), 'byToy', [k0.shelf.conceptHeader]);
  refused(a.req('byShelf'), 'byShelf', [k0.toy.conceptHeader]);
});

// ── Review round 4: a loop of protected concepts (ADR Amendment 3) ──
test('PC32: an admin closes a loop of toy and ball only with a ruling that names both: toy\'s ruling alone is refused naming ball', async () => {
  const k0 = (await world()).k;
  const both = W.element(k0.ruling.conceptHeader, 'toy and ball ruling', { concepts: [k0.toy.conceptHeader, k0.ball.conceptHeader] });
  const { a, s, state } = await after(world, [post('bothRuling', 'create-element', both)], (st, k) => [
    post('byToy', 'link-set', { set: k.toy.nodes.superset, parent: k.ball.nodes.superset, ruling: k.toyRuling }, 'admin'),
    post('byBall', 'link-set', { set: k.toy.nodes.superset, parent: k.ball.nodes.superset, ruling: k.ballRuling }, 'admin'),
    post('byBoth', 'link-set', { set: k.toy.nodes.superset, parent: k.ball.nodes.superset, ruling: st.req('bothRuling').body.data.element.tapestryKey }, 'admin'),
  ]);
  const k = k0;
  refused(a.req('byToy'), 'byToy', [k.ball.conceptHeader]);
  refused(a.req('byBall'), 'byBall', [k.toy.conceptHeader]);
  passed(a.req('byBoth'), 'byBoth');
  assert(linked(state, k.ball.nodes.superset, k.toy.nodes.superset), 'the ruling on both made the loop');
  assert(data(a.req('byBoth')).change.ruling === s.req('bothRuling').body.data.element.tapestryKey, 'the entry names the ruling on both');
});

test('PC33: once the owner loops toy under ball, ball\'s ruling opens neither toy\'s header nor its elements, toy\'s opens nothing of ball\'s, and a ruling on both opens each', async () => {
  const k0 = (await world()).k;
  const both = W.element(k0.ruling.conceptHeader, 'toy and ball ruling', { concepts: [k0.toy.conceptHeader, k0.ball.conceptHeader] });
  const { a } = await after(world, [
    post('loop', 'link-set', { set: k0.toy.nodes.superset, parent: k0.ball.nodes.superset }),
    post('bothRuling', 'create-element', both),
  ], (st, k) => [
    post('toyByBall', 'update-concept', { concept: k.toy.conceptHeader, description: 'Toys, in a ball.', ruling: k.ballRuling }, 'admin'),
    post('inToyByBall', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: k.ballRuling }), 'admin'),
    post('teddyByBall', 'add-relationship', { from: k.teddy, to: k.oak, type: 'CITES', ruling: k.ballRuling }, 'admin'),
    post('inBallByToy', 'create-element', el(k.ball.conceptHeader, 'Blue', { ruling: k.toyRuling }), 'admin'),
    post('ballByToy', 'update-concept', { concept: k.ball.conceptHeader, description: 'Balls, round a toy.', ruling: k.toyRuling }, 'admin'),
    post('inToyByBoth', 'create-element', el(k.toy.conceptHeader, 'Rex', { ruling: st.req('bothRuling').body.data.element.tapestryKey }), 'admin'),
  ]);
  const k = k0;
  for (const id of ['toyByBall', 'inToyByBall', 'teddyByBall']) refused(a.req(id), id, [k.toy.conceptHeader]);
  for (const id of ['inBallByToy', 'ballByToy']) refused(a.req(id), id, [k.ball.conceptHeader]);
  passed(a.req('inToyByBoth'), 'inToyByBoth');
});

test('PC34: once the owner loops marked toy with free shelf, a ruling written for shelf opens nothing of toy\'s, and toy\'s opens nothing of shelf\'s', async () => {
  const k0 = (await world()).k;
  const { a } = await after(world, [
    post('toyUnderShelf', 'link-set', { set: k0.toy.nodes.superset, parent: k0.shelf.nodes.superset }),
    post('shelfUnderToy', 'link-set', { set: k0.shelf.nodes.superset, parent: k0.toy.nodes.superset }),
  ], (st, k) => [
    post('inShelfByShelf', 'create-element', el(k.shelf.conceptHeader, 'Pine', { ruling: k.shelfRuling }), 'admin'),
    post('toyByShelf', 'update-concept', { concept: k.toy.conceptHeader, description: 'Toys, on a shelf.', ruling: k.shelfRuling }, 'admin'),
    post('teddyByShelf', 'add-relationship', { from: k.teddy, to: k.oak, type: 'CITES', ruling: k.shelfRuling }, 'admin'),
    post('inShelfByToy', 'create-element', el(k.shelf.conceptHeader, 'Pine', { ruling: k.toyRuling }), 'admin'),
  ]);
  const k = k0;
  for (const id of ['inShelfByShelf', 'toyByShelf', 'teddyByShelf']) refused(a.req(id), id, [k.toy.conceptHeader]);
  refused(a.req('inShelfByToy'), 'inShelfByToy', [k.shelf.conceptHeader]);
});

// Toy and ball on one loop, under free shelf, under marked crate. Taking shelf out from under crate moves toy and ball,
// both, out from under crate; neither is in a changed key's concepts, so the moved check alone judges them.
test('PC35: with toy and ball on one loop under free shelf under marked crate, unlinking shelf from crate needs a ruling that names toy and ball: crate\'s ruling is refused naming both', async () => {
  const k0 = (await world()).k;
  const { a, state } = await after(world, [
    post('crate', 'create-concept', { name: 'crate' }),
    post('loop', 'link-set', { set: k0.toy.nodes.superset, parent: k0.ball.nodes.superset }),
    post('toyUnderShelf', 'link-set', { set: k0.toy.nodes.superset, parent: k0.shelf.nodes.superset }),
  ], (st, k) => {
    const crate = st.req('crate').body.data.concept;
    return [
      mark('markCrate', crate.conceptHeader, k),
      post('shelfUnderCrate', 'link-set', { set: k.shelf.nodes.superset, parent: crate.nodes.superset }),
      post('crateRuling', 'create-element', W.element(k.ruling.conceptHeader, 'crate ruling', { concepts: [crate.conceptHeader] })),
      post('allRuling', 'create-element', W.element(k.ruling.conceptHeader, 'crate, toy and ball ruling', { concepts: [crate.conceptHeader, k.toy.conceptHeader, k.ball.conceptHeader] })),
    ];
  });
  for (const id of ['markCrate', 'shelfUnderCrate', 'crateRuling', 'allRuling']) passed(a.req(id), id);
  const k = k0;
  const crateKey = headerNamed(state, 'crate');
  const crateSuperset = state.nodes.find((n) => n.labels.includes('Superset') && state.rels.some((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.to === n.eid && (state.nodes.find((h) => h.eid === r.from) || {}).props.tapestryKey === crateKey)).props.tapestryKey;
  const { dir, file } = put(state);
  const unlink = (id, ruling) => post(id, 'unlink-set', { set: k.shelf.nodes.superset, parent: crateSuperset, ruling }, 'admin');
  const b = go(file, dir, [unlink('byCrate', a.req('crateRuling').body.data.element.tapestryKey), unlink('byAll', a.req('allRuling').body.data.element.tapestryKey)]);
  refused(b.req('byCrate'), 'byCrate', [k.ball.conceptHeader, k.toy.conceptHeader]);
  passed(b.req('byAll'), 'byAll');
  assert(!linked(readState(file), crateSuperset, k.shelf.nodes.superset), 'the ruling on all three took shelf out from under crate');
});

module.exports = { run };
if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0)).catch((e) => { console.error(e); process.exit(1); });
}
