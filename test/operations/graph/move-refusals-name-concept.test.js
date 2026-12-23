'use strict';
/**
 * The move's refusals name their concept as `other` — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md (AC6: CH444, CH445, CH447)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md (Amendment 1, chosen by David
 *          at Test Design, 2026-12-21)
 *   Plan:  engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md (MN1 to MN5)
 *
 * Stack-free: the real catalog over the seeds test/operations/graph/move-element.test.js and unlink-set.test.js use
 * (test/helpers/moveElementGraph.js, test/helpers/classThreadSeed.js, with test/helpers/propertiesSetGraph.js's
 * Properties Sets). Each refusal is one that suite already makes (ME40, ME41, ME46, UL22); this suite reads only what
 * Amendment 1 adds: `other: { tapestryKey, name }`, the concept header the move would take the node out of or put it
 * into, or whose Properties Set the set is. The expected name is the header node's own name in the seed.
 *
 *   MN1  leaves-concept names other: gadget, which sharedOwn would leave for lap pets; also when it would join one too
 *   MN2  joins-concept names other: gadget, which lapOnly would join in sharedSet
 *   MN3  properties-set, a Properties Set as to and as from: other names beagle, whose Properties Set it is
 *   MN4  the refusal is shared: unlink-set refuses a Properties Set as set with properties-set, other naming feline
 *   MN5  each refusal's `when` in its declaration says it names the concept as `other`
 *
 * EXPECTED at Test Design: MN1 to MN4 fail at the missing `other` in each refusal's body (the codes, statuses and inputs
 * are already right, which each case checks first, so a seed fault reads as one); MN5 at the `when` texts.
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const ME = require('../../helpers/moveElementGraph');
const MG = require('../../helpers/membershipGraph');
const CT = require('../../helpers/classThreadSeed');
const PSG = require('../../helpers/propertiesSetGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the move\'s refusals name their concept');

const MOVE = '/api/tapestry/graph/move-element';
const UNLINK = '/api/tapestry/graph/unlink-set';
const MOVE_DECL = path.join(ROOT, 'src/operations/catalog/graph/move-element.js');
const SETS = path.join(ROOT, 'src/operations/catalog/graph/_sets.js');
const ADR = 'ADR concept-sets-workspace/0004 Amendment 1';
const HAS_ELEMENT = 'HAS_ELEMENT';

const mv = (id, node, from, to) => ({ id, method: 'POST', url: MOVE, caller: 'owner', body: { node, from, to } });

function runOn(file, requests) {
  const dir = path.dirname(file);
  const r = S.runHarness({ firmwareList: MG.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir });
  return S.answered(r);
}
async function fresh(mutate = null) {
  const seed = await ME.seedMoveElement();
  if (mutate) mutate(seed.state, seed.keys);
  const file = seed.file(tmp('move-refusals-name-'));
  return { file, k: seed.keys, state: seed.state };
}
/** A concept header as Amendment 1 names it: { tapestryKey, name }, its name the header node's own. */
function headerRef(state, key) {
  const n = C.node(state, key);
  assert(n, `(the seed holds the concept header ${key})`);
  return { tapestryKey: key, name: typeof n.props.name === 'string' ? n.props.name : null };
}
/** The refusal, checked for its code, status and input first (move-element.test.js's), then its other. */
function otherOf(a, id, status, code, input) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: (the run: refused ${status} ${code}, as move-element's own suite says; got ${x.status} ${show(x.body).slice(0, 400)})`);
  if (input) assert(x.body.input === input, `${id}: (the run: ${code} names the input ${input}; got ${show(x.body.input)})`);
  return Object.prototype.hasOwnProperty.call(x.body, 'other') ? x.body.other : '(no other field)';
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, k, state } = await fresh();
    const a = runOn(file, [
      mv('leaves', k.sharedOwn, k.sharedSet, k.lapPets),
      mv('leaves-first', k.sharedOwn, k.sharedSet, k.walkers),
      mv('joins', k.lapOnly, k.lapPets, k.sharedSet),
    ]);
    return { a, k, state };
  })();
  return MAIN;
}

test('MN1 [AC6; ADR Amendment 1]: leaves-concept names other: gadget, the concept the move would take the node out of, also when the move would join one too', async () => {
  const { a, k, state } = await main();
  const want = headerRef(state, k.gadget);
  const wrong = [];
  for (const id of ['leaves', 'leaves-first']) {
    const other = otherOf(a, id, 409, 'leaves-concept', 'from');
    if (show(other) !== show(want)) wrong.push(`${id}: other ${show(want)}; got ${show(other)}`);
  }
  assert(!wrong.length, `MN1 (${ADR}): ${wrong.join('; ')}`);
});

test('MN2 [AC6; ADR Amendment 1]: joins-concept names other: gadget, the concept the move would put the node into', async () => {
  const { a, k, state } = await main();
  const other = otherOf(a, 'joins', 409, 'joins-concept', 'to');
  const want = headerRef(state, k.gadget);
  assert(show(other) === show(want), `MN2 (${ADR}): joins names other ${show(want)}; got ${show(other)}`);
});

test('MN3 [AC6; ADR Amendment 1]: properties-set, a Properties Set as to and as from: other names beagle, whose Properties Set it is', async () => {
  // As move-element.test.js ME46 builds them: beagle's Properties Set made a set (to), and one that holds an extra (from).
  let toPs = null;
  let beagleTo = null;
  const one = await fresh((s) => {
    beagleTo = C.byUuid(s, `39998:${ME.TA}:beagle`).props.tapestryKey;
    PSG.align(s, beagleTo, PSG.propertySupersetOf(s, ME.TA));
    toPs = PSG.propertiesSetsOf(s, beagleTo)[0];
  });
  let fromPs = null;
  let beagleFrom = null;
  const two = await fresh((s, keys) => {
    beagleFrom = C.byUuid(s, `39998:${ME.TA}:beagle`).props.tapestryKey;
    fromPs = PSG.propertiesSetsOf(s, beagleFrom)[0];
    const n = C.node(s, fromPs);
    if (!n.labels.includes('Set')) n.labels.splice(n.labels.indexOf('TapestryNode'), 0, 'Set');
    s.rels.push({ eid: s.nextEid++, type: HAS_ELEMENT, from: n.eid, to: C.node(s, keys.toCommon).eid, props: {} });
  });
  const wrong = [];
  const asTo = otherOf(runOn(one.file, [mv('ps-to', one.k.filer, one.k.beagleSuperset, toPs)]), 'ps-to', 409, 'properties-set');
  const wantTo = headerRef(one.state, beagleTo);
  if (show(asTo) !== show(wantTo)) wrong.push(`ps-to: other ${show(wantTo)}; got ${show(asTo)}`);
  const asFrom = otherOf(runOn(two.file, [mv('ps-from', two.k.toCommon, fromPs, two.k.showBeagles)]), 'ps-from', 409, 'properties-set');
  const wantFrom = headerRef(two.state, beagleFrom);
  if (show(asFrom) !== show(wantFrom)) wrong.push(`ps-from: other ${show(wantFrom)}; got ${show(asFrom)}`);
  assert(!wrong.length, `MN3 (${ADR}): ${wrong.join('; ')}`);
});

test('MN4 [ADR Amendment 1]: the properties-set refusal is shared: unlink-set refuses a Properties Set as set with other naming feline', () => {
  // As unlink-set.test.js UL22 builds it: feline's Properties Set under Felines and Canines; taking it from Felines.
  const g = CT.unlinkSetGraph();
  const k = g.keys;
  const ps = PSG.inLinePropertiesSet(g.state, { header: k.feline, parent: k.Felines, ta: CT.TA, d: 'feline-properties' });
  g.state.rels.push({ eid: g.state.nextEid++, type: CT.PROP, from: g.state.nodes.find((n) => n.props.tapestryKey === k.Canines).eid, to: g.state.nodes.find((n) => n.props.tapestryKey === ps).eid, props: {} });
  const dir = tmp('move-refusals-name-unlink-');
  const file = g.file(dir);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'ps-as-set', method: 'POST', url: UNLINK, caller: 'owner', body: { set: ps, parent: k.Felines } }] }] },
    { dir, env: S.childEnv(dir, { firmwareFolder: 'empty' }) }));
  const other = otherOf(a, 'ps-as-set', 409, 'properties-set');
  const want = headerRef(g.state, k.feline);
  assert(show(other) === show(want), `MN4 (${ADR}): refusePropertiesSet names the concept for every operation that throws it; unlink-set's other ${show(want)}; got ${show(other)}`);
});

test('MN5 [ADR Amendment 1]: each refusal\'s `when` says it names the concept as `other`', () => {
  delete require.cache[require.resolve(MOVE_DECL)];
  delete require.cache[require.resolve(SETS)];
  const refusals = require(MOVE_DECL).refusals || [];
  const { PROPERTIES_SET } = require(SETS);
  const wrong = [];
  for (const code of ['leaves-concept', 'joins-concept', 'properties-set']) {
    const r = code === 'properties-set' ? PROPERTIES_SET : refusals.find((y) => y.code === code);
    if (!r) { wrong.push(`${code}: (move-element lists it)`); continue; }
    if (typeof r.when !== 'string' || !r.when.includes('`other`')) wrong.push(`${code}: its when names \`other\`; got ${show(r.when)}`);
  }
  assert(!wrong.length, `MN5 (${ADR}): ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
