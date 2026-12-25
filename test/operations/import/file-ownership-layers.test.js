'use strict';
/**
 * import file — a layer that adds to its base's concepts, and what the answer names (`handedOver`). Run by
 * test/operations.test.js.
 *   Record: engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *
 * The layer files are made by the graph operations (graph create-set, add-to-concept, link-set) on the instance "Own
 * Layer" was built on, and written by export file. Each is imported as a dry run and for real, with its base here, with
 * only an unrelated tapestry here, and with nothing here.
 *
 *   OL1  a layer's own set under its base's concept, holding one of the base's elements
 *   OL2  a layer's concept below its base's concept
 *   OL3  a layer's first version and its next version name the same nodes handed over
 *   OL4  a layer's own set under its own concept stays the layer's
 *   OL5  a base's element in a set of the layer's own concept is named as the base's, once
 *   OL6  a layer that lists its own element under its base's concept: refused while the base isn't here; taken once the
 *        base is imported, and so is its next version
 *   OL7  a layer's own element under its base's concept that it doesn't list is the base's from the first import on
 *   OL8  a later version of a layer can't put one of the base's elements in the set it made under the base's concept
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const E = require('../../helpers/cypherEngine');
const CG = require('../../helpers/cypherGraphFake');
const O = require('../../helpers/fileOwnershipFixtures');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — a layer on its base\'s concepts');
const { step, baseMoves } = O;

/** Own Layer's file after `requests` ran on the instance it was built on; `lists` names the nodes its graph also lists. */
async function layerAfter(label, requestSets, lists = () => []) {
  const { source } = await O.main();
  const dir = S.tmp(`layer-${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(source.state));
  const made = {};
  for (const requests of requestSets) {
    const list = requests(source, made);
    const a = X.runOps(file, list);
    for (const r of list) made[r.id] = X.setupData(a, r.id, r.url);
  }
  const state = CG.readState(file);
  const uuidOf = (k) => X.nodeByKey(state, k).props.uuid;
  const added = lists(source, made).map((k) => ({ slug: X.nodeByKey(state, k).props.name, uuid: uuidOf(k), name: X.nodeByKey(state, k).props.name }));
  if (added.length) {
    const at = { u: source.layerTap.addr };
    const value = E.run(state, "MATCH (n:TapestryNode {uuid: $u})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'}) RETURN t.value AS v", at).rows[0].v;
    const json = JSON.parse(value);
    json.graph.nodes.push(...added);
    E.run(state, "MATCH (n:TapestryNode {uuid: $u})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'}) SET t.value = $v", { ...at, v: JSON.stringify(json) });
  }
  const r = D.runFile({ state, ownEvents: source.ownEvents, lmdb: null, label: `layer-exp-${label}`, requests: [D.get('ex', 'owner', source.layerTap.key)] });
  return { doc: D.fileOf(r, 'ex').doc, made };
}

const setUnder = (parentOf) => [
  (s) => [X.op('set', 'create-set', { name: 'Layer Picks', parent: parentOf(s), description: 'Picked by the layer.' })],
  (s, made) => [X.op('put', 'add-to-concept', { node: s.baseElemKey, concept: s.baseC.conceptHeader, set: made.set.set.tapestryKey })],
];
const underBase = () => layerAfter('set', setUnder((s) => s.baseC.nodes.superset), (s, made) => [made.set.set.tapestryKey]);
const linkedBelow = () => layerAfter('below', [(s) => [X.op('link', 'link-set', { set: s.layerC.nodes.superset, parent: s.baseC.nodes.superset })]]);

let PLACES = null;
async function places() {
  if (PLACES) return PLACES;
  const m = await O.main();
  const garden = await O.buildPack({ dTag: 'tapestry-garden', name: 'Garden', concepts: [{ name: 'seedling', plural: 'seedlings' }] });
  PLACES = [
    ['base here', step(m.b.state, 'base', m.alphaDoc, 200).state],
    ['an unrelated tapestry here', step(m.b.state, 'garden', garden.doc, 200).state],
    ['nothing here', m.b.state],
  ];
  return PLACES;
}

const handed = (data) => data.handedOver.map((h) => ({ address: h.address, name: h.name, from: h.from.name, to: h.to.name }));
const LAYER_SUPERSET = `39999:${I.P}:layer-item-superset`;
const byName = (doc, name) => doc.nodes.find((n) => n.properties.name === name);
const renamed = (doc, name, to) => O.renameDocNode(doc, byName(doc, name).address, to).doc;

test('OL1: a layer\'s set under its base\'s concept, with a base element in it, is taken with the base here, with only another tapestry here and with nothing here; the answer names the set as the base\'s', async () => {
  const m = await O.main();
  const { doc } = await underBase();
  assert(byName(doc, 'Layer Picks'), 'setup: the layer\'s file holds its set');
  const alone = I.copy(doc); // the same layer in a file that leaves out the base's tapestry node
  alone.nodes = alone.nodes.filter((n) => n.address !== O.BASE_TAPESTRY);
  alone.relationships = alone.relationships.filter((r) => r.from !== O.BASE_TAPESTRY && r.to !== O.BASE_TAPESTRY);
  alone.reports = alone.reports.filter((r) => r.node !== O.BASE_TAPESTRY);
  for (const [place, start] of await places()) {
    const taken = step(start, `set, ${place}`, doc, 200);
    const hit = taken.data.handedOver.find((h) => h.name === 'Layer Picks');
    assert(hit && hit.key && hit.from.name === 'Own Layer' && hit.to.name === 'Own Alpha', `${place}: names the set, from Own Layer to Own Alpha; got ${show(taken.data.handedOver)}`);
    assert(taken.data.notListed.length === 0, `${place}: the layer lists the set, so notListed names none; got ${show(taken.data.notListed)}`);
    assert(/Layer Picks/.test(hit.words) && /Own Alpha/.test(hit.words) && /only that tapestry's file can change it/.test(hit.words), `${place}: says who can change it; got ${show(hit.words)}`);
    if (place === 'base here') {
      const at = (state) => { const n = state.nodes.find((x) => x.props.name === 'Base Elem'); return [n.props.uuid, n.props, I.tagsAt(state, n.props.uuid)]; };
      assert(show(at(taken.state)) === show(at(start)), `${place}: the base's element is as it was; got ${show(at(taken.state))}, was ${show(at(start))}`);
      step(start, `set, ${place}, and the base's element renamed`, renamed(doc, 'Base Elem', 'Layer Elem'), 409);
    }
    const again = step(taken.state, `set again, ${place}`, doc, 200);
    assert(again.data.handedOver.length === 0, `${place}: the same file again hands nothing over; got ${show(again.data.handedOver)}`);
    const without = step(taken.state, `set again without the base's tapestry node, ${place}`, alone, 200);
    assert(without.data.handedOver.length === 0, `${place}: nor does a file that leaves out the base it imports; got ${show(without.data.handedOver)}`);
    step(taken.state, `set renamed by the layer, ${place}`, renamed(doc, 'Layer Picks', 'Other Picks'), 409);
    baseMoves(taken.state, `set, ${place}`, m);
  }
});

test('OL2: a layer\'s concept below its base\'s concept is taken in the same three places; the answer names what is the base\'s, and the concept\'s header stays the layer\'s', async () => {
  const m = await O.main();
  const { doc } = await linkedBelow();
  const superset = `39999:${I.B}:layer-item-superset`;
  for (const [place, start] of await places()) {
    const taken = step(start, `below, ${place}`, doc, 200);
    assert(taken.data.handedOver.some((h) => h.address === superset && h.to.name === 'Own Alpha'), `${place}: names the layer's superset; got ${show(taken.data.handedOver)}`);
    assert(!taken.data.handedOver.some((h) => h.address === `39998:${I.B}:layer-item`), `${place}: the layer's header stays its own; got ${show(taken.data.handedOver)}`);
    step(taken.state, `below, ${place}: the layer changes its header`, O.mutateHeaderDesc(doc, 'layer-item', 'Layer v2.').doc, 200);
    baseMoves(taken.state, `below, ${place}`, m);
  }
});

test('OL3: a layer\'s first version and its next version name the same nodes handed over', async () => {
  const m = await O.main();
  const [[, based]] = await places();
  const plain = step(based, 'plain layer', m.layerDoc, 200);
  assert(plain.data.handedOver.length === 0, `a layer that adds nothing to its base hands nothing over; got ${show(plain.data.handedOver)}`);
  for (const [what, make] of [['set', underBase], ['below', linkedBelow]]) {
    const { doc } = await make();
    const first = step(based, `${what}: first version`, doc, 200);
    const next = step(plain.state, `${what}: next version`, doc, 200);
    assert(first.data.handedOver.length > 0 && show(handed(first.data)) === show(handed(next.data)), `${what}: both name the same; first ${show(handed(first.data))}, next ${show(handed(next.data))}`);
    baseMoves(next.state, `${what}, next version`, m);
  }
});

test('OL4: a layer\'s set under its own concept stays the layer\'s, with its base here or not; its next version changes it', async () => {
  const { doc } = await layerAfter('own-set', [(s) => [X.op('set', 'create-set', { name: 'Layer Shelf', parent: s.layerC.nodes.superset })]], (s, made) => [made.set.set.tapestryKey]);
  for (const [place, start] of await places()) {
    const taken = step(start, `own set, ${place}`, doc, 200);
    assert(taken.data.handedOver.length === 0, `${place}: nothing is handed over; got ${show(taken.data.handedOver)}`);
    const next = step(taken.state, `own set renamed, ${place}`, renamed(doc, 'Layer Shelf', 'Layer Ledge'), 200);
    assert(next.data.counts.changed === 1, `${place}: the set changes; got ${show(next.data.counts)}`);
    // A set tag alone, on the layer's own node, is a change of the layer's own.
    const tagged = I.copy(doc);
    byName(tagged, 'Layer Shelf').tags.push(['n', LAYER_SUPERSET]);
    const retagged = step(taken.state, `own set given a set tag, ${place}`, tagged, 200);
    const shelf = retagged.state.nodes.find((n) => n.props.name === 'Layer Shelf').props.uuid;
    assert(retagged.data.counts.changed === 1 && I.tagsAt(retagged.state, shelf).some((t) => t[0] === 'n' && t[1] === LAYER_SUPERSET.split(I.P).join(I.B)), `${place}: the set gets its tag; got ${show([retagged.data.counts, I.tagsAt(retagged.state, shelf)])}`);
  }
});

test('OL5: a base\'s element in a set of the layer\'s own concept is named as the base\'s by the import that puts it there, with the base here or not, and not again', async () => {
  const m = await O.main();
  const layer = I.copy(m.layerDoc);
  O.link(layer, LAYER_SUPERSET, 'HAS_ELEMENT', m.baseElemAddrP);
  for (const [place, start] of await places()) {
    const taken = step(start, `gathered, ${place}`, layer, 200);
    assert(show(taken.data.handedOver.map((h) => [h.name, h.from.name, h.to.name])) === show([['Base Elem', 'Own Layer', 'Own Alpha']]), `${place}: names the base's element alone; got ${show(taken.data.handedOver)}`);
    const again = step(taken.state, `gathered again, ${place}`, layer, 200);
    assert(again.data.handedOver.length === 0, `${place}: the same file again names none; got ${show(again.data.handedOver)}`);
  }
});

const EXTRA = `39999:${I.P}:layer-extra`;
/** Own Layer's file with an element of its own under the base's concept, listed by the layer or not. */
function withElement({ layerDoc }, { listed }) {
  const doc = I.copy(layerDoc);
  doc.nodes.push({ address: EXTRA, kind: 39999, labels: ['ListItem'], properties: { name: 'Layer Extra', pubkey: I.P, tapestryValue: 'Layer Extra' }, integers: [], tags: [['d', 'layer-extra'], ['name', 'Layer Extra'], ['z', `39998:${I.P}:base-item`]] });
  O.link(doc, `39999:${I.P}:base-item-superset`, 'HAS_ELEMENT', EXTRA);
  if (listed) O.listNode(doc, EXTRA, 'Layer Extra');
  return doc;
}

test('OL6: a layer that lists its own element under its base\'s concept is refused while the base isn\'t here; after the base from a file of its own, as the refusal says, it and its next version are taken', async () => {
  const m = await O.main();
  const layer = withElement(m, { listed: true });
  for (const [place, start] of (await places()).slice(1)) {
    const { body } = step(start, `own element, ${place}`, layer, 409);
    assert(body.clashes.length === 1 && body.clashes[0].why === 'base-first' && /import "Own Alpha" \([^)]*\) from a file of its own first/.test(body.error), `${place}: says to import the base first; got ${show(body)}`);
    const based = step(start, `own element, ${place}: base`, m.alphaDoc, 200).state;
    const taken = step(based, `own element, ${place}: layer after its base`, layer, 200).state;
    const next = step(taken, `own element, ${place}: the layer's next version`, renamed(layer, 'Layer Extra', 'Layer Extra two'), 200);
    assert(next.data.counts.changed === 1, `${place}: the layer changes its element; got ${show(next.data.counts)}`);
    baseMoves(next.state, `own element, ${place}`, m);
  }
});

test('OL7: a layer\'s own element under its base\'s concept that the layer doesn\'t list is taken, with the base here or not, and is the base\'s: the layer\'s next version can\'t change it or come to list it', async () => {
  const m = await O.main();
  const layer = withElement(m, { listed: false });
  for (const [place, start] of await places()) {
    const { state: taken, data } = step(start, `unlisted element, ${place}`, layer, 200);
    const [named] = data.notListed;
    if (place === 'base here') {
      const at = (address) => address.split(I.P).join(I.B);
      const [base, own, extra] = [`"Own Alpha" (${at(O.BASE_TAPESTRY)})`, `"Own Layer" (${at(layer.root)})`, `"Layer Extra" (${named && named.address})`];
      assert(data.notListed.length === 1 && named.name === 'Layer Extra' && named.key && show(named.holder) === show({ address: at(O.BASE_TAPESTRY), name: 'Own Alpha' }), `${place}: names the element alone, as Own Alpha's; got ${show(data.notListed)}`);
      assert(named.words === `${extra} belongs to ${base}: ${own} doesn't list it in graph.nodes, so only the file of ${base} can change it later, and a version of this file that comes to list it will be refused.`, `${place}: in whole words; got ${named.words}`);
    } else {
      assert(!named, `${place}: a file that brings the base too can't tell the element from the base's own, so none is named; got ${show(data.notListed)}`);
    }
    for (const [what, doc] of [['changes it', renamed(layer, 'Layer Extra', 'Layer Extra two')], ['lists it', withElement(m, { listed: true })]]) {
      const { body } = step(taken, `unlisted element, ${place}: the next version ${what}`, doc, 409);
      assert(body.clashes.some((c) => c.name === 'Layer Extra' && c.existingTapestry && c.existingTapestry.name === 'Own Alpha'), `${place}: held by Own Alpha when the layer ${what}; got ${show(body.clashes)}`);
    }
    baseMoves(taken, `unlisted element, ${place}`, m);
  }
});

test('OL8: a layer\'s next version that puts one of the base\'s elements in the set it made under the base\'s concept is refused, naming the base', async () => {
  const { doc: empty } = await layerAfter('empty-set', [setUnder((s) => s.baseC.nodes.superset)[0]], (s, made) => [made.set.set.tapestryKey]);
  const { doc: filled } = await underBase();
  const [[place, start]] = await places();
  const taken = step(start, `empty set, ${place}`, empty, 200).state;
  const { body } = step(taken, `empty set, ${place}: filled by the next version`, filled, 409);
  assert(body.clashes.length > 0 && body.clashes.every((c) => c.existingTapestry && c.existingTapestry.name === 'Own Alpha'), `held by Own Alpha; got ${show(body.clashes)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
