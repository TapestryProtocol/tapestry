'use strict';
/**
 * graph batch's create-concept and link-set steps: a concept made and put under another in one call. Its own suite,
 * found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/140-a-batch-makes-and-places-a-concept.md (AC1–AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0140-a-batch-makes-and-places-a-concept.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/140-a-batch-makes-and-places-a-concept.test-plan.md
 *
 * Stack-free, over test/helpers/wordPropertyFixtures.js: the graph a firmware install makes, a real Tapestry LMDB in a
 * temporary folder and the real refresh. MAIN is one batch: vehicle; car, put under vehicle; van, put under vehicle; and
 * beetle, an element of car. link-set's own suite holds a header at either end in a single call (LS6, LS7, LS33).
 *
 *   BC1  [AC1] the batch lands: each label is its concept's header, each link is between the two supersets, and the
 *        element is car's
 *   BC2  [AC1] each concept is whole: check-concept passes, and it is the concept the single calls make
 *   BC3  [AC2] a refused step keeps nothing: no concept, no link, no entry, nothing in the Tapestry LMDB
 *   BC4  [AC3] the same batch again: already-exists and already-linked, the labels the same, nothing changed or refreshed
 *   BC5  [AC3] a label on a create-concept step that answers already-exists names the concept that was there
 *   BC6  [AC4] a create-concept step's answer is the short one, each field at the path the single call has it
 *   BC7  [AC4] each step's change entry is in graph history, with the batch's id and the step's index
 *   BC8  [AC5] the Tapestry LMDB is in line with the graph for every node made and for property's superset, which was
 *        stored once for the whole batch
 *   BC9  [AC5] when that one store fails, each create-concept step says property's superset is behind
 *   BC10 [AC2] key-in-use is the single call's refusal, holder and all, plus step
 *   BC11 [AC6] the table's rows, the words, the catalog's row and the CLI skill
 *   BC12 refreshOnce: a node on several steps' lists is left to the last; one step's list, and a list of another kind,
 *        are untouched
 *   BC13 (ADR 0140 Amendment 1) ifExists refuse: a taken name refuses the whole batch, naming the concept; alone it does
 *        too; a free name is made; left out, the batch goes on as before
 *   BC14 (Amendment 1) add-relationship takes the labels of two concepts made in the same batch
 *   BC15 (Amendment 1) dryRun answers what the batch would do, close names included, and writes nothing
 *   BC16 (Amendment 1) a dry run is refused as the real call is
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');

const { ROOT, assert, show } = S;
const { post, get } = W;
const { test, run } = S.makeSuite('operations: graph batch makes and places a concept (story graph-operations-first-slice #140)');
const B = require(path.join(ROOT, 'src/operations/catalog/graph/_batch.js'));
const DECL = require(path.join(ROOT, 'src/operations/catalog/graph/batch.js'));
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };

const ref = (label) => ({ ref: label });
const cc = (name, as, more = {}) => ({ op: 'create-concept', ...(as ? { as } : {}), inputs: { name, ...more } });
const ls = (set, parent) => ({ op: 'link-set', inputs: { set, parent } });
const STEPS = Object.freeze([
  cc('vehicle', 'vehicle', { description: 'A thing that carries people or goods.' }),
  cc('car', 'car'),
  ls(ref('car'), ref('vehicle')),
  cc('van', 'van'),
  ls(ref('van'), ref('vehicle')),
  { op: 'create-element', as: 'beetle', inputs: { concept: ref('car'), name: 'Beetle' } },
]);
const NAMES = ['vehicle', 'car', 'van'];
const FIELDS = ['name', 'slug', 'description'];
const text = (state) => W.graphOf(state, { stamps: false });
const linked = (state, type, from, to) => W.relsOf(state, { type, from, to }).length;
const supersetAt = (state, header) => W.relsOf(state, { type: 'IS_THE_CONCEPT_FOR', from: header }).map((r) => r.toNode.props.tapestryKey);

const main = once(async () => {
  const f = W.fresh();
  const where = W.start({ label: 'batch-concepts-' });
  const before = W.stateOf(where);
  const r = W.run(where, [post('b', 'batch', { steps: STEPS })]);
  const d = r.data('b');
  const state = r.state();
  const store = r.store();
  const reads = W.run(where, [
    ...NAMES.map((n) => get(`check-${n}`, 'check-concept', { concept: d.labels[n] })),
    ...NAMES.map((n) => get(`history-${n}`, 'history', { node: d.labels[n] })),
  ]);
  return { f, where, before, r, d, state, store, reads };
});
/** The same graph made by single calls, each superset passed as its own key. */
const single = once(async () => {
  const where = W.start({ label: 'batch-concepts-single-' });
  const made = {};
  for (const s of STEPS.filter((x) => x.op === 'create-concept')) made[s.as] = W.run(where, [post('c', 'create-concept', s.inputs)]).data('c');
  const sup = (n) => made[n].concept.nodes.superset;
  const r = W.run(where, [
    post('l1', 'link-set', { set: sup('car'), parent: sup('vehicle') }),
    post('l2', 'link-set', { set: sup('van'), parent: sup('vehicle') }),
    post('e', 'create-element', { concept: made.car.concept.conceptHeader, name: 'Beetle' }),
  ]);
  for (const id of ['l1', 'l2', 'e']) r.data(id);
  return { made, state: r.state() };
});

test('BC1 [AC1]: one batch makes concepts, puts them under one of them and makes an element, by their labels', async () => {
  const { d, state } = await main();
  assert(show(d.steps.map((s) => [s.op, s.as])) === show(STEPS.map((s) => [s.op, s.as || null])), `BC1: a step each, in order; got ${show(d.steps.map((s) => [s.op, s.as]))}`);
  assert(show(d.counts) === show({ steps: 6, changed: 6, unchanged: 0 }), `BC1: all six changed the graph; got ${show(d.counts)}`);
  for (const n of NAMES) {
    const made = d.steps.find((s) => s.as === n).data;
    assert(made.outcome === 'created' && made.concept.conceptHeader === d.labels[n], `BC1 ${n}: created, its label naming its header; got ${show(made)}`);
    assert(show(supersetAt(state, d.labels[n])) === show([made.concept.nodes.superset]), `BC1 ${n}: the superset answered is the header's`);
  }
  const sup = Object.fromEntries(NAMES.map((n) => [n, supersetAt(state, d.labels[n])[0]]));
  for (const [i, n] of [[2, 'car'], [4, 'van']]) {
    const x = d.steps[i].data;
    assert(x.outcome === 'linked' && show(x.link) === show({ set: sup[n], parent: sup.vehicle }), `BC1 ${n}: linked, the answer naming the two supersets; got ${show(x)}`);
    assert(linked(state, 'IS_A_SUPERSET_OF', sup.vehicle, sup[n]) === 1, `BC1 ${n}: one link, from vehicle's superset to its own`);
    assert(linked(state, 'IS_A_SUPERSET_OF', d.labels.vehicle, d.labels[n]) === 0, `BC1 ${n}: and none between the headers`);
  }
  assert(linked(state, 'HAS_ELEMENT', sup.car, d.labels.beetle) === 1, 'BC1: Beetle is an element of car');
});

test('BC2 [AC1]: each concept passes check-concept, and the graph is the one the single calls make', async () => {
  const { reads, state } = await main();
  for (const n of NAMES) {
    const c = reads.data(`check-${n}`);
    assert(c.answer.outcome === 'passes', `BC2 ${n}: check-concept passes; got ${show(c.answer)}`);
  }
  // Keys are random and times differ, so a node is compared by its address, its labels and its tags' values.
  const shape = (s) => {
    const nodes = s.nodes.filter((n) => n.props.tapestryKey && n.props.uuid && !n.labels.includes('GraphChange') && !n.labels.includes('NostrEventTag'));
    const at = new Map(nodes.map((n) => [n.eid, n.props.uuid]));
    return {
      nodes: nodes.map((n) => [n.props.uuid, [...n.labels].sort(), n.props.name]).map(show).sort(),
      rels: s.rels.filter((r) => at.has(r.from) && at.has(r.to)).map((r) => show([at.get(r.from), r.type, at.get(r.to)])).sort(),
    };
  };
  const one = shape(state);
  const other = shape((await single()).state);
  for (const part of ['nodes', 'rels']) {
    const extra = one[part].filter((x) => !other[part].includes(x));
    const missing = other[part].filter((x) => !one[part].includes(x));
    assert(!extra.length && !missing.length && one[part].length === other[part].length, `BC2: the same ${part}; the batch alone has ${show(extra).slice(0, 400)}, the single calls alone ${show(missing).slice(0, 400)}`);
  }
});

test('BC3 [AC2]: a refused step keeps nothing of the batch', async () => {
  const where = W.start({ label: 'batch-concepts-refused-' });
  const was = text(W.stateOf(where));
  const storeWas = show(W.dumpStore(where.dir));
  const nobody = '00000000-0000-4000-8000-0000000000ab';
  const r = W.run(where, [post('b', 'batch', { steps: [...STEPS, ls(ref('van'), nobody)] })]);
  const x = r.req('b');
  assert(x.status === 404 && x.body.code === 'unknown-node' && x.body.input === 'parent' && show(x.body.step) === show({ index: 6, op: 'link-set', as: null }), `BC3: link-set's own refusal, with its step; got ${x.status} ${show(x.body)}`);
  const log = r.state().log || [];
  assert(log.some((e) => e.call === 'rollback') && !log.some((e) => e.call === 'commit'), 'BC3: the path under test ran: the transaction rolled back');
  assert(text(r.state()) === was, 'BC3: the graph is as it was: no concept, no link and no change entry');
  assert(r.puts.length === 0 && show(r.store()) === storeWas, `BC3: and nothing in the Tapestry LMDB; got ${r.puts.length} stores`);
});

test('BC4 [AC3]: the same batch again changes nothing, and its labels name the same nodes', async () => {
  const { d, state, where } = await main();
  const w = W.start({ from: where, label: 'batch-concepts-again-' });
  const r = W.run(w, [post('b', 'batch', { steps: STEPS })], { real: false });
  const x = r.data('b');
  assert(show(x.steps.map((s) => s.data.outcome)) === show(['already-exists', 'already-exists', 'already-linked', 'already-exists', 'already-linked', 'already-exists']), `BC4: each step answers by its own rule; got ${show(x.steps.map((s) => s.data.outcome))}`);
  assert(W.same(x.labels, d.labels) && show(x.counts) === show({ steps: 6, changed: 0, unchanged: 6 }), `BC4: the same labels, none changed; got ${show(x.counts)}`);
  assert(text(r.state()) === text(state), 'BC4: the graph is as it was');
  const conceptRefreshes = r.calls.filter((c) => !JSON.stringify(c).includes(d.labels.beetle));
  assert(conceptRefreshes.length === 0, `BC4: no concept's node was refreshed; got ${show(conceptRefreshes).slice(0, 300)}`);
});

test('BC5 [AC3]: a label on a name that is taken names the concept that was there', async () => {
  const { f } = await main();
  const where = W.start({ label: 'batch-concepts-taken-' });
  const r = W.run(where, [post('b', 'batch', { steps: [cc('image', 'image'), cc('photo', 'photo'), ls(ref('photo'), ref('image'))] })]);
  const x = r.data('b');
  const first = x.steps[0].data;
  assert(first.outcome === 'already-exists' && x.labels.image === f.keys.image && first.concept.conceptHeader === f.keys.image, `BC5: firmware's image; got ${show({ first, labels: x.labels })}`);
  assert(first.concept.firmware === true && /firmware/.test(first.note || ''), `BC5: said to be firmware's, with the note; got ${show(first)}`);
  assert(linked(r.state(), 'IS_A_SUPERSET_OF', supersetAt(r.state(), f.keys.image)[0], supersetAt(r.state(), x.labels.photo)[0]) === 1, 'BC5: and photo is under it');
});

test("BC6 [AC4]: a create-concept step's answer is short, each field where the single call has it", async () => {
  const { d } = await main();
  const { made } = await single();
  for (const n of NAMES) {
    const got = d.steps.find((s) => s.as === n).data;
    const whole = made[n];
    assert(show(Object.keys(got).sort()) === show(['cacheNotRebuilt', 'cacheOutOfDate', 'concept', 'differs', 'moreSimilar', 'outcome', 'similar']), `BC6 ${n}: its fields; got ${show(Object.keys(got))}`);
    assert(show(Object.keys(got.concept).sort()) === show(['conceptHeader', 'firmware', 'key', 'light', 'names', 'nodes', 'slug']) && show(Object.keys(got.concept.nodes)) === show(['superset']), `BC6 ${n}: its concept's fields; got ${show(got.concept)}`);
    for (const f of ['names', 'slug', 'key', 'firmware', 'light']) assert(W.same(got.concept[f], whole.concept[f]), `BC6 ${n}: ${f} is the single call's; got ${show(got.concept[f])}, want ${show(whole.concept[f])}`);
    for (const f of ['outcome', 'differs', 'moreSimilar']) assert(W.same(got[f], whole[f]), `BC6 ${n}: ${f} is the single call's; got ${show(got[f])}`);
    assert(show(got.similar.map((s) => [s.names, s.match, s.firmware, s.own])) === show(whole.similar.map((s) => [s.names, s.match, s.firmware, s.own])), `BC6 ${n}: the same close concepts; got ${show(got.similar)}`);
    assert(show(got).length * 3 < show(whole).length, `BC6 ${n}: under a third of the whole answer; got ${show(got).length} of ${show(whole).length} characters`);
  }
});

test("BC7 [AC4]: each concept's change entry is in graph history, with the batch and the step", async () => {
  const { d, reads } = await main();
  const ids = new Set();
  for (const [i, n] of [[0, 'vehicle'], [1, 'car'], [3, 'van']]) {
    const e = reads.data(`history-${n}`).entries.find((x) => x.operation === 'graph create-concept');
    assert(e && e.batch && e.batch.index === i, `BC7 ${n}: create-concept's entry, at step ${i}; got ${show(e && e.batch)}`);
    assert(e.changes[0].change === 'concept-created' && e.changes[0].nodes.length === 8 && e.changes.length === 4, `BC7 ${n}: as the single call records it; got ${show(e.changes.map((c) => c.change))}`);
    ids.add(e.batch.id);
  }
  ids.add(d.steps[2].data.change.batch.id);
  assert(ids.size === 1, `BC7: one batch id; got ${show([...ids])}`);
});

/** Each list of an entry's graphContext, and where the graph has it. */
const LINKS = [['elementOf', 'HAS_ELEMENT', 'to', 'fromNode'], ['elements', 'HAS_ELEMENT', 'from', 'toNode'], ['parentSets', 'IS_A_SUPERSET_OF', 'to', 'fromNode'], ['childSets', 'IS_A_SUPERSET_OF', 'from', 'toNode']];
function behindIn(state, store, key) {
  const name = W.nameOf(state, key);
  const entry = store[key];
  if (!entry || !entry.data) return `${name} has no entry`;
  const isSet = W.nodeByKey(state, key).labels.some((l) => l === 'Set' || l === 'Superset');
  for (const [list, type, end, other] of isSet ? LINKS : LINKS.slice(0, 1)) {
    const inGraph = W.relsOf(state, { type, [end]: key }).map((r) => r[other].props.tapestryKey).sort();
    const listed = (((entry.data.graphContext || {})[list] || {}).direct || []).map((x) => x.tapestryKey).sort();
    if (show(inGraph) !== show(listed)) return `${name}'s entry lists ${listed.length} in ${list} where the graph has ${inGraph.length}`;
  }
  return null;
}
/** Every node a concept has, its eight and its three property nodes, from its change entry. */
function nodesOf(reads, name) {
  const { changes } = reads.data(`history-${name}`).entries.find((x) => x.operation === 'graph create-concept');
  return [...changes[0].nodes, ...changes.slice(1).map((c) => c.node)];
}

test("BC8 [AC5]: the Tapestry LMDB is in line for all the batch made, and property's superset was stored once", async () => {
  const { f, r, d, state, store, reads } = await main();
  const all = NAMES.flatMap((n) => nodesOf(reads, n));
  assert(all.length === 3 * (8 + FIELDS.length), `BC8: the path under test ran: eleven nodes each; got ${all.length}`);
  const problems = [...all, f.keys.propertySuperset].map((key) => behindIn(state, store, key)).filter(Boolean);
  assert(!problems.length, `BC8: ${problems.join('; ')}`);
  assert(d.steps.filter((s) => s.op === 'create-concept').every((s) => s.data.cacheOutOfDate === false && !s.data.cacheNotRebuilt.length), 'BC8: and no step says anything is behind');
  const puts = r.puts.filter((key) => key === f.keys.propertySuperset).length;
  assert(puts === 1, `BC8 (ADR 0140 Decision 4): property's superset stored once for three concepts; got ${puts}`);
});

test("BC9 [AC5]: when property's superset can't be stored, each concept's step says so", async () => {
  const { f } = await main();
  const where = W.start({ label: 'batch-concepts-put-' });
  const r = W.run(where, [post('b', 'batch', { steps: STEPS })], { driverOverGraph: { failPutFor: [f.keys.propertySuperset] } });
  const d = r.data('b');
  for (const s of d.steps.filter((x) => x.op === 'create-concept')) {
    assert(s.data.cacheOutOfDate === true && show(s.data.cacheNotRebuilt.map((n) => n.key)) === show([f.keys.propertySuperset]) && s.data.cacheNotRebuilt[0].why, `BC9 ${s.as}: names it once, with why; got ${show(s.data.cacheNotRebuilt)}`);
  }
});

test("BC10 [AC2]: a key another concept holds is refused as the single call refuses it, plus step", async () => {
  const { where, d } = await main();
  const w = W.start({ from: where, label: 'batch-concepts-key-' });
  const r = W.run(w, [post('one', 'create-concept', { name: 'web 3' }), post('alone', 'create-concept', { name: 'web3' }), post('b', 'batch', { steps: [cc('lorry', 'lorry'), cc('web3', 'web3'), ls(ref('web3'), d.labels.vehicle)] })]);
  r.data('one');
  const alone = r.req('alone');
  const x = r.req('b');
  if (alone.status === 200) throw new Error(`BC10: the pair of names must clash; got ${show(alone.body).slice(0, 200)}`);
  const { step, ...rest } = x.body;
  assert(rest.error === `${alone.body.error} ${B.NOTHING_KEPT}`, `BC10: its words, then that no step was kept; got ${show(rest.error)}`);
  rest.error = alone.body.error;
  assert(x.status === alone.status && W.same(rest, alone.body) && show(step) === show({ index: 1, op: 'create-concept', as: 'web3' }), `BC10: got ${x.status} ${show(x.body)}, alone ${alone.status} ${show(alone.body)}`);
  assert(rest.code === 'key-in-use' && rest.holder, `BC10: key-in-use with its holder; got ${show(rest)}`);
});

test("BC11 [AC6]: the table, the words, the catalog's row and the CLI skill name the two kinds", () => {
  const row = B.KINDS['create-concept'];
  assert(row && row.declaration === require(path.join(ROOT, 'src/operations/catalog/graph/create-concept.js')) && typeof row.made === 'function', 'BC11: create-concept is a kind that makes a node');
  assert(row.made({ concept: { conceptHeader: 'h' } }) === 'h' && row.made({}) === null, 'BC11: its key is the header');
  assert(B.KINDS['link-set'] && B.KINDS['link-set'].made === null, 'BC11: link-set makes none');
  assert(show([...B.LABELLED].sort()) === show(['create-concept', 'create-element']), `BC11: the kinds that take a label; got ${show(B.LABELLED)}`);
  for (const t of [DECL.summary, DECL.description, B.STEP_NOT_ALLOWED.when]) assert(t.includes('create-concept') && t.includes('link-set'), `BC11: named in ${show(t).slice(0, 80)}`);
  assert(/link-set/.test(B.BAD_LABEL.when) && !/create-concept/.test(B.BAD_LABEL.when), `BC11: bad-label names the kinds that make no node; got ${show(B.BAD_LABEL.when)}`);
  const cat = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `batch` |')) || '';
  assert(cat.includes('create-concept') && cat.includes('link-set'), `BC11: the catalog's row; got ${show(cat).slice(0, 300)}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8').split('\n').filter((l) => l.includes('graph batch'));
  assert(skill.some((l) => l.includes('create-concept') && l.includes('link-set')), 'BC11: a line of the skill on graph batch names both');
});

test('BC12: refreshOnce leaves a shared node to the last step that owes it, and touches nothing else', () => {
  const n = (key) => ({ key, name: key, outcome: 'failed', why: 'not yet' });
  const c = (...keys) => ({ op: 'create-concept', data: { cacheOutOfDate: true, cacheNotRebuilt: keys.map(n) } });
  const other = { op: 'update-concept', data: { cacheNotRebuilt: [n('shared'), n('a')] } };
  const steps = [c('a', 'shared'), other, c(), c('b', 'shared'), { op: 'link-set', data: {} }];
  const { data, settle } = B.refreshOnce(steps);
  assert(show(data.map((d) => (d.cacheNotRebuilt || []).map((x) => x.key))) === show([['a'], ['shared', 'a'], [], ['b', 'shared'], []]), `BC12: got ${show(data)}`);
  assert(show(steps[0].data.cacheNotRebuilt.map((x) => x.key)) === show(['a', 'shared']), 'BC12: the lists given are left as they were');
  const clean = settle([{ cacheOutOfDate: false, cacheNotRebuilt: [] }, {}, {}, { cacheOutOfDate: false, cacheNotRebuilt: [] }, {}]);
  assert(clean[0].cacheOutOfDate === false && !clean[0].cacheNotRebuilt.length, `BC12: nothing behind, nothing put back; got ${show(clean[0])}`);
  const behind = settle([{ cacheOutOfDate: false, cacheNotRebuilt: [] }, {}, {}, { cacheOutOfDate: true, cacheNotRebuilt: [n('shared')] }, {}]);
  assert(behind[0].cacheOutOfDate === true && show(behind[0].cacheNotRebuilt.map((x) => x.key)) === show(['shared']) && behind[3].cacheNotRebuilt.length === 1, `BC12: still behind, on each step that owed it; got ${show(behind)}`);
  const alone = B.refreshOnce([c('a', 'shared')]);
  assert(alone.data[0].cacheNotRebuilt.length === 2, 'BC12: one step alone keeps its list');
});

test('BC13: with ifExists refuse, a taken name refuses the whole batch and names the concept there', async () => {
  const { where, d } = await main();
  const w = W.start({ from: where, label: 'batch-concepts-refuse-' });
  const was = text(W.stateOf(w));
  const steps = (more) => [cc('lorry', 'lorry', more), cc('car', 'car', more), ls(ref('car'), ref('lorry'))];
  const r = W.run(w, [post('alone', 'create-concept', { name: 'car', ifExists: 'refuse' }), post('b', 'batch', { steps: steps({ ifExists: 'refuse' }) })]);
  for (const id of ['alone', 'b']) {
    const x = r.req(id);
    assert(x.status === 409 && x.body.code === 'concept-exists' && x.body.input === 'name' && x.body.holder && x.body.holder.tapestryKey === d.labels.car, `BC13 ${id}: refused, naming car; got ${x.status} ${show(x.body)}`);
  }
  const x = r.req('b').body;
  assert(show(x.step) === show({ index: 1, op: 'create-concept', as: 'car' }) && x.error.endsWith(B.NOTHING_KEPT), `BC13: with its step, and that no step was kept; got ${show(x)}`);
  assert(text(r.state()) === was, 'BC13: lorry, made before it, was not kept');
  const go = W.run(w, [post('b', 'batch', { steps: steps({}) })]);
  const y = go.data('b');
  assert(show(y.steps.map((s) => s.data.outcome)) === show(['created', 'already-exists', 'linked']), `BC13: left out, the batch goes on; got ${show(y.steps.map((s) => s.data.outcome))}`);
  const made = W.run(w, [post('c', 'create-concept', { name: 'tram', ifExists: 'refuse' })]).data('c');
  assert(made.outcome === 'created', `BC13: a free name is made; got ${show(made.outcome)}`);
});

test('BC14: add-relationship takes the labels of two concepts made in the same batch', async () => {
  const where = W.start({ label: 'batch-concepts-rel-' });
  const types = W.stateOf(where).nodes.find((n) => n.props.uuid === `39998:${S.TA}:relationship-type`);
  const type = { op: 'create-element', inputs: { concept: types.props.tapestryKey, name: 'subsumes', fields: { alias: 'SUBSUMES', description: 'a wide concept to a narrower one' } } };
  const steps = [type, cc('vehicle', 'wide'), cc('car', 'narrow'), ls(ref('narrow'), ref('wide')), { op: 'add-relationship', inputs: { from: ref('wide'), to: ref('narrow'), type: 'SUBSUMES' } }];
  const r = W.run(where, [post('b', 'batch', { steps })]);
  const d = r.data('b');
  const state = r.state();
  const x = d.steps[4].data;
  assert(linked(state, 'SUBSUMES', d.labels.wide, d.labels.narrow) === 1, `BC14: SUBSUMES runs from the wide header to the narrow one; got ${show(x)}`);
  assert(linked(state, 'SUBSUMES', d.labels.narrow, d.labels.wide) === 0, 'BC14: and not the other way');
  assert(linked(state, 'IS_A_SUPERSET_OF', supersetAt(state, d.labels.wide)[0], supersetAt(state, d.labels.narrow)[0]) === 1, 'BC14: beside the link between their supersets');
});

test('BC15: a dry run answers what the batch would do, close names included, and writes nothing', async () => {
  const { where, d } = await main();
  const w = W.start({ from: where, label: 'batch-concepts-dry-' });
  const was = text(W.stateOf(w));
  const storeWas = show(W.dumpStore(w.dir));
  const steps = [cc('racing car', 'racing'), ls(ref('racing'), d.labels.car), cc('van', 'van'), { op: 'create-element', as: 'e', inputs: { concept: ref('racing'), name: 'Lotus' } }];
  const r = W.run(w, [post('b', 'batch', { steps, dryRun: true })]);
  const x = r.data('b');
  assert(x.dryRun === true && x.change === null && show(x.counts) === show({ steps: 4, changed: 3, unchanged: 1 }), `BC15: a dry run, three of four would change the graph; got ${show([x.dryRun, x.change, x.counts])}`);
  assert(show(x.steps.map((s) => s.data.outcome)) === show(['created', 'linked', 'already-exists', 'created']), `BC15: each step's outcome; got ${show(x.steps.map((s) => s.data.outcome))}`);
  const first = x.steps[0].data;
  assert(first.similar.some((s) => s.concept === d.labels.car && s.match === 'shares-word'), `BC15: car is a close name; got ${show(first.similar)}`);
  assert(first.cacheOutOfDate === false && !first.cacheNotRebuilt.length && x.steps.every((s) => !s.data.change), 'BC15: nothing behind, and no change entry named');
  assert(show(x.labels) === show({ van: d.labels.van }), `BC15: only the label of a node that is there; got ${show(x.labels)}`);
  assert(text(r.state()) === was && !r.puts.length && show(r.store()) === storeWas, 'BC15: the graph and the Tapestry LMDB are as they were');
  const real = W.run(w, [post('b', 'batch', { steps })]).data('b');
  assert(real.dryRun === false && show(real.steps.map((s) => s.data.outcome)) === show(x.steps.map((s) => s.data.outcome)) && show(real.counts) === show(x.counts), `BC15: the real call does what it said; got ${show(real.counts)}`);
});

test('BC16: a dry run is refused as the real call is', async () => {
  const { where } = await main();
  const w = W.start({ from: where, label: 'batch-concepts-dry-refused-' });
  const steps = [cc('lorry', 'lorry'), cc('car', 'car', { ifExists: 'refuse' })];
  const r = W.run(w, [post('dry', 'batch', { steps, dryRun: true }), post('real', 'batch', { steps })]);
  const [a, b] = [r.req('dry'), r.req('real')];
  assert(a.status === 409 && a.body.code === 'concept-exists' && a.status === b.status && W.same(a.body, b.body), `BC16: the same refusal; got ${show(a.body)}, ${show(b.body)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
