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
 *   PC18 the catalog: every write through the path takes ruling and lists protected-concept; no other operation does;
 *        a declaration of its own ruling input is left out
 *   PC19 the external CLI's skill and README say what an agent does when refused: stop, ask the owner, --ruling <key>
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
test('PC17: changedKeys gives node, from, concept and nodes, each once, and never a change\'s to alone', () => {
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const rows = [
    [{ change: 'relationship-added', type: 'CITES', from: 'a', to: 'b' }, ['a']],
    [{ change: 'relationship-removed', type: 'CITES', from: 'a', to: 'b', count: 2 }, ['a']],
    [{ change: 'element-created', node: 'e', from: 's', concept: 'h' }, ['e', 's', 'h']],
    [{ change: 'membership-added', type: 'HAS_ELEMENT', from: 's', to: 'e', concept: 'h' }, ['s', 'h']],
    [{ change: 'set-linked', from: 'p', to: 's' }, ['p']],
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
      assert(!op.inputs.ruling, `${op.command}: takes no ruling`);
      assert(!refusal, `${op.command}: lists no ${CODE}`);
    }
  }
  assert(writes === 29, `29 writes through the path; got ${writes}`);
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

module.exports = { run };
if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0)).catch((e) => { console.error(e); process.exit(1); });
}
