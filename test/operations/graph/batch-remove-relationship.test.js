'use strict';
/**
 * graph batch's remove-relationship steps — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/2-batch-remove-relationship.md (AC1–AC6)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0002-batch-remove-relationship.md (Decisions 1–4)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/2-batch-remove-relationship.test-plan.md
 *
 * Stack-free. BASE is batch.test.js's: test/helpers/createElementGraph.js's seed with OWNS declared in the relationship
 * type concept and one OWNS link from rover to lucky, both made by the real operations. RUN is one harness run over a
 * copy of BASE: the refused batches first, which must write nothing, then the ones that change the graph. SINGLE is
 * graph remove-relationship called alone over another copy, to compare with. PROTECTED runs over
 * test/helpers/protectedGraph.js's world, where toy is protected and teddy is one of its elements.
 *
 *   BR1  a removal step answers what the single call answers, and records its entry with batch (AC1)
 *   BR2  a move (create, remove, add) lands whole, an entry for each step, one batch id (AC2)
 *   BR3  a move whose addition is refused is refused with its step, and the removal is not kept (AC2)
 *   BR4  a removal step's from and to take a reference to a node an earlier step made (AC3)
 *   BR5  as on a removal step is bad-label (AC3)
 *   BR6  unknown-node, undeclared-type and reserved-type are the single call's, plus step (AC4)
 *   BR7  an admin's removal out of a protected node is held as the single call is; a ruling lets it through (AC4)
 *   BR8  a removal of nothing is already-gone, no entry, counted unchanged; the same move again changes nothing (AC5)
 *   BR9  the refused batches wrote nothing (AC2, AC4)
 *   BR10 the table, the words, the catalog's row and the CLI skill's line name the third kind (AC6)
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const E = require('../../helpers/createElementGraph');
const W = require('../../helpers/protectedGraph');
const { writeState } = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph batch, remove-relationship steps');

const ROUTE = '/api/tapestry/graph/batch';
const NOBODY = '00000000-0000-4000-8000-0000000000ee';

const ce = (inputs, as) => ({ op: 'create-element', ...(as === undefined ? {} : { as }), inputs });
const ar = (inputs) => ({ op: 'add-relationship', inputs });
const rr = (inputs, as) => ({ op: 'remove-relationship', ...(as === undefined ? {} : { as }), inputs });
const ref = (label) => ({ ref: label });
const batch = (id, steps, caller = 'owner', extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body: { steps, ...extra } });
const single = (id, name, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller, body });

const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const err = (x) => String(x && x.body && x.body.error);

// ── BASE ──
let BASE = null;
function base() {
  if (BASE) return BASE;
  BASE = (async () => {
    const seed = await E.seedCreateElement();
    const k = seed.keys;
    const dir = tmp('batch-rr-base-');
    const file = seed.file(dir);
    const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
      single('owns', 'create-element', { concept: k.relationshipType, name: 'Owns', fields: { alias: 'OWNS' } }),
      single('link', 'add-relationship', { from: k.rover, to: k.lucky, type: 'OWNS' }),
    ] }] }, { dir }));
    for (const id of ['owns', 'link']) assert(a.req(id).status === 200, `BASE's ${id} must succeed; got ${a.req(id).status} ${show(a.req(id).body).slice(0, 300)}`);
    const state = S.readState(file);
    state.log = [];
    return { state, k };
  })();
  return BASE;
}
async function copyOfBase(prefix) {
  const b = await base();
  const f = path.join(tmp(prefix), 'graph.json');
  writeState(f, b.state);
  return f;
}
function runOn(file, requests) {
  return S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir: path.dirname(file) }));
}

// ── reading a state ──
const entryNodes = (s) => s.nodes.filter((n) => n.labels.includes('GraphChange'));
const eidOf = (s, key) => (s.nodes.find((n) => n.props.tapestryKey === key) || {}).eid;
const linked = (s, from, to, type) => s.rels.some((r) => r.type === type && r.from === eidOf(s, from) && r.to === eidOf(s, to));
const named = (s, name) => s.nodes.find((n) => n.props.name === name && !n.labels.includes('GraphChange') && !n.labels.includes('NostrEventTag'));

// ── RUN ──
let RUN = null;
function main() {
  if (RUN) return RUN;
  RUN = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-rr-run-');
    const before = S.readState(file);
    const owns = (from, to) => ({ from, to, type: 'OWNS' });
    const moveSteps = [ce({ concept: k.beagle, name: 'Biscuit', fields: { description: 'a moved-to beagle' } }, 'pup'), rr(owns(k.rover, k.lucky)), ar(owns(k.rover, ref('pup')))];
    const a = runOn(file, [
      // refused: each must write nothing (BR9)
      batch('label', [rr(owns(k.rover, k.lucky), 'gone')]),
      batch('unknown', [rr(owns(NOBODY, k.lucky))]),
      batch('undeclared', [rr({ from: k.rover, to: k.lucky, type: 'NOT_A_TYPE' })]),
      batch('reserved', [rr({ from: k.rover, to: k.lucky, type: 'HAS_ELEMENT' })]),
      single('s-unknown', 'remove-relationship', owns(NOBODY, k.lucky)),
      single('s-undeclared', 'remove-relationship', { from: k.rover, to: k.lucky, type: 'NOT_A_TYPE' }),
      single('s-reserved', 'remove-relationship', { from: k.rover, to: k.lucky, type: 'HAS_ELEMENT' }),
      batch('move-refused', [rr(owns(k.rover, k.lucky)), ar(owns(k.rover, NOBODY))]),
      // a removal of nothing (BR8)
      batch('nothing', [rr(owns(k.lucky, k.rover))]),
      // the move, then the same again (BR2, BR8)
      batch('move', moveSteps),
      batch('again', moveSteps),
      // a reference in from and to (BR4)
      batch('chain', [ce({ concept: k.beagle, name: 'Muffin', fields: { description: 'made, linked and unlinked' } }, 'm'), ar(owns(ref('m'), k.rover)), rr(owns(ref('m'), k.rover))]),
      // removed and added again in one batch (review: the add after a removal makes it anew)
      batch('readd', [ce({ concept: k.beagle, name: 'Pickle', fields: { description: 'linked, unlinked, linked' } }, 'p'), ar(owns(ref('p'), k.rover)), rr(owns(ref('p'), k.rover)), ar(owns(ref('p'), k.rover))]),
    ]);
    return { a, k, file, before, after: S.readState(file) };
  })();
  return RUN;
}
let ONE = null;
function singleRun() {
  if (ONE) return ONE;
  ONE = (async () => {
    const { k } = await base();
    const fileS = await copyOfBase('batch-rr-single-');
    const fileB = await copyOfBase('batch-rr-batch-');
    const owns = { from: k.rover, to: k.lucky, type: 'OWNS' };
    const s = runOn(fileS, [single('one', 'remove-relationship', owns)]);
    const b = runOn(fileB, [batch('one', [rr(owns)])]);
    return { s: s.req('one'), b: b.req('one'), k, afterS: S.readState(fileS), afterB: S.readState(fileB) };
  })();
  return ONE;
}

function refusedWith(x, status, code, step) {
  assert(x.status === status && x.body && x.body.code === code, `${x.id}: ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 500)}`);
  if (step) assert(same(x.body.step, step), `${x.id}: step ${show(step)}; got ${show(x.body.step)}`);
  return x.body;
}
/** A step's or single call's data without its change entry's id, at and batch. */
const sansEntry = (d) => ({ ...d, change: d.change ? (({ id, at, batch: b, ...rest }) => rest)(d.change) : d.change });

test('BR1: a removal step answers what graph remove-relationship answers, and records its entry with batch', async () => {
  const { s, b, k, afterS, afterB } = await singleRun();
  assert(s.status === 200 && b.status === 200, `both 200; got ${s.status} ${b.status} ${show(b.body).slice(0, 400)}`);
  const step = b.body.data.steps[0];
  assert(step.op === 'remove-relationship' && step.index === 0 && step.as === null, `the step as the batch answers it; got ${show(step)}`);
  assert(step.data.outcome === 'removed' && same(sansEntry(step.data), sansEntry(s.body.data)), `the step's data is the single call's but for the entry's id, at and batch; got ${show(step.data)} against ${show(s.body.data)}`);
  const c = step.data.change;
  assert(c && c.operation === 'graph remove-relationship' && c.batch && typeof c.batch.id === 'string' && c.batch.index === 0, `its entry is under graph remove-relationship, with batch; got ${show(c)}`);
  assert(same(c.changes, s.body.data.change.changes), `its changes are the single call's; got ${show(c.changes)}`);
  assert(!linked(afterB, k.rover, k.lucky, 'OWNS') && !linked(afterS, k.rover, k.lucky, 'OWNS'), 'the relationship is gone, both ways of calling');
  assert(b.body.data.counts.changed === 1 && b.body.data.change === null, `counts one changed; the batch records none of its own; got ${show(b.body.data.counts)}`);
});

test('BR2: a move (make, remove, add) lands whole, an entry for each step, one batch id', async () => {
  const { a, k, after } = await main();
  const x = a.req('move');
  assert(x.status === 200, `the move answers 200; got ${x.status} ${show(x.body).slice(0, 500)}`);
  const pup = x.body.data.labels.pup;
  assert(typeof pup === 'string' && named(after, 'Biscuit'), `pup names Biscuit; got ${show(x.body.data.labels)}`);
  assert(!linked(after, k.rover, k.lucky, 'OWNS') && linked(after, k.rover, pup, 'OWNS'), 'rover owns Biscuit now, and not lucky');
  const changes = x.body.data.steps.map((s) => s.data.change);
  assert(changes.every((c) => c && c.batch) && new Set(changes.map((c) => c.batch.id)).size === 1, `each step's entry holds the one batch id; got ${show(changes.map((c) => c && c.batch))}`);
  assert(same(changes.map((c) => c.operation), ['graph create-element', 'graph remove-relationship', 'graph add-relationship']), `the operations, in order; got ${show(changes.map((c) => c.operation))}`);
});

test('BR3: a move whose addition is refused is refused with that step, and the removal is not kept', async () => {
  const { a } = await main();
  const b = refusedWith(a.req('move-refused'), 404, 'unknown-node', { index: 1, op: 'add-relationship', as: null });
  assert(b.input === 'to' && err(a.req('move-refused')).includes(NOBODY), `the addition's own refusal, naming its to; got ${show(b)}`);
  // BR9 holds the graph; the move after it found rover → lucky there to remove (BR2's step 1 answered removed)
  const move = a.req('move');
  assert(move.status === 200 && move.body.data.steps[1].data.outcome === 'removed', `the later move still found rover → lucky to remove; got ${show(move.body).slice(0, 300)}`);
});

test('BR4: a removal step\'s from and to take a reference to a node an earlier step made', async () => {
  const { a, k, after } = await main();
  const x = a.req('chain');
  assert(x.status === 200, `the chain answers 200; got ${x.status} ${show(x.body).slice(0, 500)}`);
  const m = x.body.data.labels.m;
  const [, add, remove] = x.body.data.steps;
  assert(add.data.change && remove.data.outcome === 'removed' && remove.data.relationship.from === m && remove.data.relationship.to === k.rover, `the removal's from is m's key; got ${show(remove.data)}`);
  assert(named(after, 'Muffin') && !linked(after, m, k.rover, 'OWNS'), 'Muffin stays, with no OWNS to rover');
  const y = a.req('readd');
  assert(y.status === 200 && same(y.body.data.steps.map((st) => st.data.outcome || 'made'), ['created', 'added', 'removed', 'added']) && y.body.data.counts.changed === 4, `added, removed and added again, each recorded; got ${show(y.body.data && y.body.data.steps.map((st) => st.data.outcome))}`);
  assert(linked(after, y.body.data.labels.p, k.rover, 'OWNS') && after.rels.filter((r) => r.type === 'OWNS' && r.from === eidOf(after, y.body.data.labels.p)).length === 1, 'Pickle owns rover once');
});

test('BR5: as on a removal step is refused bad-label, naming the step', async () => {
  const { a } = await main();
  const b = refusedWith(a.req('label'), 400, 'bad-label', { index: 0, op: 'remove-relationship', as: 'gone' });
  assert(/makes no node/.test(String(b.error)) && /remove-relationship/.test(String(b.error)), `it says the step makes no node; got ${show(b)}`);
});

test('BR6: unknown-node, undeclared-type and reserved-type are the single call\'s, plus step', async () => {
  const { a } = await main();
  for (const [id, code, status] of [['unknown', 'unknown-node', 404], ['undeclared', 'undeclared-type', 409], ['reserved', 'reserved-type', 409]]) {
    const b = refusedWith(a.req(id), status, code, { index: 0, op: 'remove-relationship', as: null });
    const s = a.req(`s-${id}`);
    assert(s.status === status && s.body.code === code && b.error === `${s.body.error} The whole batch was refused, and no step of it was kept.` && b.rule === s.body.rule && b.input === s.body.input, `${id}: the single call's refusal, word for word, then that no step was kept; batch ${show(b).slice(0, 300)}, single ${show(s.body).slice(0, 300)}`);
  }
});

test('BR7: an admin\'s removal out of a protected node is held as the single call is; the batch\'s ruling lets it through', async () => {
  const g = await W.world();
  const k = g.k;
  const { dir, file } = W.put(g.state);
  const setup = W.go(file, dir, [W.post('link', 'add-relationship', { from: k.teddy, to: k.oak, type: 'CITES' })]);
  assert(setup.req('link').status === 200, `the owner links teddy to oak; got ${show(setup.req('link').body).slice(0, 300)}`);
  const cites = { from: k.teddy, to: k.oak, type: 'CITES' };
  const a = W.go(file, dir, [
    W.post('single', 'remove-relationship', cites, 'admin'),
    W.post('held', 'batch', { steps: [rr(cites)] }, 'admin'),
    W.post('ruled', 'batch', { steps: [rr(cites)], ruling: k.toyRuling }, 'admin'),
  ]);
  const s = a.req('single');
  const h = a.req('held');
  assert(s.status === 403 && s.body.code === 'protected-concept', `the single call is held; got ${s.status} ${show(s.body).slice(0, 300)}`);
  assert(h.status === 403 && h.body.code === 'protected-concept' && same(h.body.step, { index: 0, op: 'remove-relationship', as: null }) && same(h.body.concepts, s.body.concepts),
    `the step is held as the single call, with step; got ${h.status} ${show(h.body).slice(0, 400)}`);
  const r = a.req('ruled');
  assert(r.status === 200 && r.body.data.steps[0].data.outcome === 'removed' && r.body.data.steps[0].data.change.ruling === k.toyRuling, `with the ruling it removes, the entry naming the ruling; got ${r.status} ${show(r.body).slice(0, 400)}`);
});

test('BR8: a removal of nothing is already-gone, no entry, counted unchanged; the same move again changes nothing', async () => {
  const { a } = await main();
  const n = a.req('nothing');
  assert(n.status === 200 && n.body.data.steps[0].data.outcome === 'already-gone' && n.body.data.steps[0].data.change === null, `already-gone, no entry; got ${show(n.body).slice(0, 300)}`);
  assert(same(n.body.data.counts, { steps: 1, changed: 0, unchanged: 1 }), `counted unchanged; got ${show(n.body.data.counts)}`);
  const again = a.req('again');
  assert(again.status === 200 && again.body.data.counts.changed === 0, `the move again changes nothing; got ${show(again.body).slice(0, 400)}`);
  assert(again.body.data.steps[1].data.outcome === 'already-gone' && again.body.data.labels.pup === a.req('move').body.data.labels.pup, `its removal is already-gone, and pup names the same Biscuit; got ${show(again.body.data.steps[1].data)}`);
});

test('BR9: the refused batches wrote nothing', async () => {
  const { a, before, after } = await main();
  for (const id of ['label', 'unknown', 'undeclared', 'reserved', 'move-refused']) assert(a.req(id).body.data === undefined, `${id} answers no data`);
  // the batches after them: only their changed steps may have recorded entries
  const recorded = entryNodes(after).length - entryNodes(before).length;
  const want = ['nothing', 'move', 'again', 'chain', 'readd'].reduce((n, id) => n + a.req(id).body.data.counts.changed, 0);
  assert(recorded === want, `the entries recorded are the changed steps', ${want}; got ${recorded}`);
});

test('BR10: the table, the words, the catalog\'s row and the CLI skill\'s line name the third kind', () => {
  const B = require(path.join(ROOT, 'src/operations/catalog/graph/_batch.js'));
  const d = require(path.join(ROOT, 'src/operations/catalog/graph/batch.js'));
  assert(B.KINDS['remove-relationship'] && B.KINDS['remove-relationship'].made === null && B.KINDS['remove-relationship'].declaration === require(path.join(ROOT, 'src/operations/catalog/graph/remove-relationship.js')),
    `the table's row: remove-relationship's declaration, making no node (ADR 0002 Decision 1); got ${show(Object.keys(B.KINDS))}`);
  assert(/create-element, add-relationship, remove-relationship, update-node, update-concept, create-concept and link-set/.test(B.STEP_NOT_ALLOWED.when), `step-not-allowed names each kind (ADR graph-operations-first-slice/0136 Amendment 1), as English joins them; got ${show(B.STEP_NOT_ALLOWED.when)}`);
  assert(/remove-relationship/.test(B.BAD_LABEL.when), `bad-label says a removal step takes no label; got ${show(B.BAD_LABEL.when)}`);
  const unknown = B.stepRefusals().find((r) => r.code === 'unknown-node');
  assert(unknown && unknown.status === 404 && /remove-relationship/.test(unknown.when), `unknown-node's when names remove-relationship; got ${show(unknown)}`);
  assert(/create-element, add-relationship, remove-relationship, update-node, update-concept, create-concept and link-set steps/.test(d.summary), `the summary; got ${show(d.summary)}`);
  assert(/remove-relationship/.test(d.description.split('\n\n')[0]) && /remove-relationship/.test(d.result.schema.properties.steps.items.properties.data.description), 'the description\'s first paragraph and the result\'s data name it');
  const all = JSON.stringify({ summary: d.summary, description: d.description, result: d.result, refusals: d.refusals.map((r) => r.when) });
  assert(!/\b[A-Z]\d+\.\d+\b/.test(all) && !/\bP-\d+\b/.test(all), 'no task id in the words');
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `batch` |')) || '';
  assert(row.includes('`remove-relationship`') && /move/.test(row), `the catalog's batch row names remove-relationship steps and the move; got ${show(row.slice(0, 300))}`);
  const line = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8').split('\n').find((l) => l.startsWith('- Many elements and relationships at once:')) || '';
  assert(/remove-relationship/.test(line) && /move/.test(line), `the CLI skill's batch line names remove-relationship and the move; got ${show(line)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
