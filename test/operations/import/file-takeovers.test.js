'use strict';
/**
 * import file — which hand-made concepts the answer names as taken over (`takenOverConcepts`), whole and in part. Run by
 * test/operations.test.js.
 *   Record: engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *
 * "pebble" is made by hand with graph create-concept and belongs to no tapestry; "Side Pack" is a tapestry file with a
 * concept of its own.
 *
 *   TK1  a file that lists one part of the concept (its superset, a set, a core node, a property) names it, and the part
 *   TK2  a file that puts the concept's superset below its own names it
 *   TK3  a concept whose header the file doesn't carry, reached only through a restored link, is named whole
 *   TK4  a hand-made concept one tapestry lists and has in a set, and another has in a set: the first still changes its
 *        property nodes
 *   TK5  the same words made by hand on another instance: refused, naming the property tree graph
 */

const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const I = require('../../helpers/fileImportFixtures');
const O = require('../../helpers/fileOwnershipFixtures');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — hand-made concepts taken over');
const { post, P, TA_A, B } = I;

const PEBBLE = { name: 'pebble', plural: 'pebbles', description: 'A pebble.' };
const SIDE_SUPERSET = `39999:${P}:side-item-superset`;
const HERE = (address) => address.split(P).join(TA_A);

let WORLD = null;
/** World A with pebble and a set under it made by hand, Side Pack's file, and a file that carries pebble. */
async function world() {
  if (WORLD) return WORLD;
  I.needDecl();
  const empty = F.emptyGraph();
  const common = { ownEvents: [...X.firmware(empty, { key: X.KEYS.ta }).letters] };
  const made = I.runA({ ...common, state: empty, label: 'tk-pebble', requests: [X.op('c', 'create-concept', PEBBLE)] });
  const { concept } = X.setupData(made, 'c', 'pebble');
  const withSet = I.runA({ ...common, state: made.state(), label: 'tk-set', requests: [X.op('s', 'create-set', { name: 'Smooth pebbles', parent: concept.nodes.superset })] });
  const setKey = X.setupData(withSet, 's', 'the set').set.tapestryKey;
  const state = withSet.state();
  const side = await O.buildPack({ dTag: 'tapestry-side-pack', name: 'Side Pack', concepts: [{ name: 'side-item', plural: 'side-items' }] });
  const carrier = await O.buildPack({ dTag: 'tapestry-carrier', name: 'Carrier', concepts: [PEBBLE] });
  const property = state.nodes.find((n) => n.labels.includes('Property') && String(n.props.uuid).includes(TA_A) && n.props.name === 'description');
  WORLD = {
    common, state, sideDoc: side.doc, carrierDoc: carrier.doc, header: `39998:${TA_A}:pebble`,
    parts: { set: X.nodeByKey(state, setKey).props.uuid, property: property && property.props.uuid },
  };
  return WORLD;
}

/** `doc` as a dry run, for real, and again on the hand-made world → the first import's takenOverConcepts, the same in both. */
async function takes(label, doc) {
  const { common, state } = await world();
  const bytes = I.bytesOf(doc);
  const r = I.runA({
    ...common, state: I.copy(state), label: `tk-${label}`,
    requests: [post('dry', 'owner', bytes, { dryRun: true }), post('imp', 'owner', bytes), post('again', 'owner', bytes)],
  });
  const [dry, real, again] = ['dry', 'imp', 'again'].map((id) => O.answered(r, id).takenOverConcepts);
  assert(show(dry) === show(real), `${label}: dry run and real run name the same; got ${show(dry)} and ${show(real)}`);
  assert(again.length === 0, `${label}: the same file again names none; got ${show(again)}`);
  return real;
}

test('TK1: a file that lists one part of a hand-made concept names the concept and the part', async () => {
  const { sideDoc, header, parts } = await world();
  assert(parts.set && parts.property, `setup: pebble has a set and a property; got ${show(parts)}`);
  for (const [part, address] of [['superset', `39999:${TA_A}:pebble-superset`], ['set', parts.set], ['core node', `39999:${TA_A}:pebble-schema`], ['property', parts.property]]) {
    const doc = I.copy(sideDoc);
    O.listNode(doc, address.split(TA_A).join(P), part);
    const named = await takes(part.replace(' ', '-'), doc);
    assert(named.length === 1 && named[0].address === header && named[0].name === 'pebble' && named[0].tapestry.name === 'Side Pack', `${part}: names pebble, held by Side Pack; got ${show(named)}`);
    assert(named[0].parts.some((p) => p.address === address && p.part === part && p.key), `${part}: names the part; got ${show(named[0].parts)}`);
    assert(/pebble/.test(named[0].words) && /Side Pack/.test(named[0].words) && /later version/.test(named[0].words), `${part}: says so in words; got ${show(named[0].words)}`);
  }
});

test('TK2: a file that puts a hand-made concept\'s superset below its own names the concept', async () => {
  const { sideDoc, carrierDoc, header } = await world();
  const doc = I.copy(sideDoc);
  const superset = `39999:${P}:pebble-superset`;
  doc.nodes.push(I.copy(carrierDoc.nodes.find((n) => n.address === superset)));
  O.link(doc, SIDE_SUPERSET, 'IS_A_SUPERSET_OF', superset);
  const named = await takes('below', doc);
  assert(named.length === 1 && named[0].address === header && named[0].parts.some((p) => p.address === HERE(superset) && p.part === 'superset'), `names pebble and its superset; got ${show(named)}`);
});

test('TK3: a hand-made concept whose header the file doesn\'t carry, reached through a restored link, is named whole', async () => {
  const { sideDoc, header } = await world();
  const doc = I.copy(sideDoc);
  doc.reports.push({ report: 'left-out-link', node: SIDE_SUPERSET, name: 'superset', direction: 'out', type: 'HAS_ELEMENT', other: `39998:${P}:pebble`, otherName: 'pebble', words: 'left out' });
  const named = await takes('restored', doc);
  assert(named.length === 1 && named[0].address === header && named[0].name === 'pebble' && named[0].parts === undefined, `names pebble whole; got ${show(named)}`);
});

test('TK4: a concept one tapestry lists and has in a set, and a second has in a set, is the first\'s, its property nodes too', async () => {
  const { common, state, sideDoc, carrierDoc, header, parts } = await world();
  const inSet = (doc, superset) => doc.reports.push({ report: 'left-out-link', node: superset, name: 'superset', direction: 'out', type: 'HAS_ELEMENT', other: `39998:${P}:pebble`, otherName: 'pebble', words: 'left out' });
  const first = I.copy(sideDoc);
  inSet(first, SIDE_SUPERSET);
  O.listNode(first, `39998:${P}:pebble`, 'pebble');
  const second = I.copy((await O.buildPack({ dTag: 'tapestry-third-pack', name: 'Third Pack', concepts: [{ name: 'third-item', plural: 'third-items' }] })).doc);
  inSet(second, `39999:${P}:third-item-superset`);
  const property = I.copy(carrierDoc.nodes.find((n) => HERE(n.address) === parts.property));
  assert(property && header, 'setup: the carrier file holds the property node');
  const next = I.copy(first);
  next.nodes.push(property);
  const r = I.runA({
    ...common, state: I.copy(state), label: 'tk-two-sets',
    requests: [post('first', 'owner', I.bytesOf(first)), post('second', 'owner', I.bytesOf(second)), post('next', 'owner', O.renameDocNode(next, property.address, 'about').bytes)],
  });
  O.answered(r, 'first');
  O.answered(r, 'second');
  assert(O.answered(r, 'next').counts.changed === 1, `the first tapestry's next version changes the property node; got ${show(r.req('next').body)}`);
});

test('TK5: the same words made by hand on another instance: refused 409, naming the property tree graph, which belongs to no tapestry', async () => {
  const { carrierDoc } = await world();
  const b = I.worldB();
  const made = I.runB({ ownEvents: b.ownEvents, state: I.copy(b.state), label: 'tk-other', requests: [X.op('c', 'create-concept', PEBBLE)] });
  X.setupData(made, 'c', 'pebble');
  const state = made.state();
  const bytes = I.bytesOf(carrierDoc);
  const r = I.runB({ ownEvents: b.ownEvents, state: I.copy(state), label: 'tk-other-imp', requests: [post('dry', 'owner', bytes, { dryRun: true }), post('imp', 'owner', bytes)] });
  const [dry, real] = ['dry', 'imp'].map((id) => O.refused(r, id, 409, O.CLASH));
  assert(show(dry) === show(real), 'dry run and real run give the same refusal');
  assert(show(real.clashes.map((c) => [c.address, c.existingTapestry])) === show([[`39999:${B}:pebble-property-tree-graph`, null]]), `names the property tree graph alone; got ${show(real.clashes)}`);
  assert(/belongs to no tapestry/.test(real.error), `says it belongs to no tapestry; got ${show(real.error)}`);
  assert(F.sameGraph(state, r.state()), 'the refusal leaves the graph as it was');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
