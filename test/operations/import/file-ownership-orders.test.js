'use strict';
/**
 * import file — who holds a node, whatever the order the files arrive in. Run by test/operations.test.js.
 *   Record: engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *
 * A base ("Own Alpha": the concept base-item and its element Base Elem), a layer that imports it ("Own Layer") and a
 * tapestry that doesn't ("Other Side"), on world B. Each step runs as a dry run and as a real import, and the two agree.
 * Each order runs on an instance with nothing else and on one that also holds a tapestry with nothing in common.
 *
 *   OO1  a layer that lists, or reaches through a core link or a plain graph, a node its base gathers is refused when it
 *        arrives together with that base; with the base imported first the same file is refused as a claim
 *   OO2  a tapestry that carries the base without importing it, and gathers the base's element
 *   OO3  an address listed before any node holds it goes to the tapestry whose concept the node arrives in
 *   OO4  the base's own node and its concept's header, listed before the base is here
 *   OO5  a tapestry between the two that comes to import the base moves nothing
 *   OO6  one tapestry encloses another only when it also holds what the other holds, and the other doesn't list it back
 *   OO7  a new hold two tapestries would share is refused, in the first version and in the next
 *   OO8  a base's concept that another tapestry gathers: the base still changes its property nodes
 *   OO9  the same rule on an instance that holds nothing at all, firmware included
 */

const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/importFixtures');
const I = require('../../helpers/fileImportFixtures');
const O = require('../../helpers/fileOwnershipFixtures');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — ownership in every order of files');
const { P, B } = I;
const { listNode, link, step, baseMoves } = O;

const BASE_HEADER = `39998:${P}:base-item`;
const BASE_SUPERSET = `39999:${P}:base-item-superset`;
const { BASE_TAPESTRY } = O;
const LAYER_HEADER = `39998:${P}:layer-item`;
const LAYER_SUPERSET = `39999:${P}:layer-item-superset`;
const SIDE_SUPERSET = `39999:${P}:side-item-superset`;

let CTX = null;
async function setup() {
  if (CTX) return CTX;
  const m = await O.main();
  const side = await O.buildPack({ dTag: 'tapestry-other-side', name: 'Other Side', concepts: [{ name: 'side-item', plural: 'side-items', description: 'Side v1.' }] });
  const garden = await O.buildPack({ dTag: 'tapestry-garden', name: 'Garden', concepts: [{ name: 'seedling', plural: 'seedlings' }] });
  CTX = { ...m, sideDoc: side.doc };
  const withGarden = step(m.b.state, 'garden', garden.doc, 200).state;
  CTX.places = [['nothing else here', m.b.state], ['an unrelated tapestry here', withGarden]];

  // Base Elem's address as this instance writes it (its d-tag ends in a hash of its parent's address here).
  const withBase = step(m.b.state, 'base', m.alphaDoc, 200).state;
  const elem = withBase.nodes.find((n) => n.props && n.props.uuid && n.props.name === 'Base Elem' && n.labels.includes('ListItem'));
  CTX.elemHere = elem.props.uuid;
  CTX.elemHereP = elem.props.uuid.split(B).join(P);
  // The base before it brings Base Elem.
  const early = I.copy(m.alphaDoc);
  early.nodes = early.nodes.filter((n) => n.address !== m.baseElemAddrP);
  early.relationships = early.relationships.filter((r) => r.from !== m.baseElemAddrP && r.to !== m.baseElemAddrP);
  early.reports = early.reports.filter((r) => r.node !== m.baseElemAddrP);
  CTX.alphaEarly = early;
  return CTX;
}

/** Other Side with every node and relationship of the base's file beside its own. */
function sideCarryingBase({ sideDoc, alphaDoc }) {
  const out = I.copy(sideDoc);
  const have = new Set(out.nodes.map((n) => n.address));
  for (const n of alphaDoc.nodes) if (!have.has(n.address)) out.nodes.push(I.copy(n));
  for (const r of alphaDoc.relationships) out.relationships.push(I.copy(r));
  return out;
}

const names = (body, address, holder) => body.clashes.some((c) => c.address === address && c.existingTapestry && c.existingTapestry.name === holder);

for (const [id, shape, build] of [
  ['a', 'a core link from the base\'s element to the layer\'s header', (doc, u) => link(doc, u, 'IS_THE_JSON_SCHEMA_FOR', LAYER_HEADER)],
  ['b', 'the base\'s element gathered and listed', (doc, u) => { link(doc, LAYER_SUPERSET, 'HAS_ELEMENT', u); listNode(doc, u, 'Base Elem'); }],
  ['c', 'a plain graph between that lists the base\'s element', (doc, u) => {
    const g = O.addPlainGraphNode(doc, { dTag: 'plain-between', name: 'Plain Between', listedNodes: [u] });
    O.setGraphJson(doc, doc.root, (j) => { j.graph.imports.push({ slug: 'plain-between', uuid: g }); });
  }],
]) {
  test(`OO1${id}: ${shape}: layer before base, and base before layer; the base keeps its element`, async () => {
    const c = await setup();
    const layer = I.copy(c.layerDoc);
    build(layer, c.baseElemAddrP);
    for (const [place, start] of c.places) {
      const first = step(start, `${id}, ${place}: layer with its base`, layer, 409);
      assert(names(first.body, c.elemHere, 'Own Alpha'), `${place}: the refusal names the element and Own Alpha; got ${show(first.body.clashes)}`);
      assert(/from a file of its own first/.test(first.body.error) && !/already here/.test(first.body.error), `${place}: it says to import the base first, and not that the base is here; got ${show(first.body.error)}`);
      const based = step(start, `${id}, ${place}: base`, c.alphaDoc, 200).state;
      const second = step(based, `${id}, ${place}: layer after its base`, layer, 409);
      assert(names(second.body, c.elemHere, 'Own Alpha'), `${place}: the element stays Own Alpha's; got ${show(second.body.clashes)}`);
      baseMoves(based, `${id}, ${place}`, c);
      // The plain layer first, then the base, then this layer as the layer's next version.
      const plain = step(start, `${id}, ${place}: plain layer`, c.layerDoc, 200).state;
      const both = step(plain, `${id}, ${place}: base after the plain layer`, c.alphaDoc, 200).state;
      step(both, `${id}, ${place}: the layer's next version`, layer, 409);
      baseMoves(both, `${id}, ${place}, plain layer first`, c);
    }
  });
}

test('OO2: a tapestry that carries the base without importing it can\'t share the base\'s element; importing the base, it can', async () => {
  const c = await setup();
  const other = sideCarryingBase(c);
  link(other, SIDE_SUPERSET, 'HAS_ELEMENT', c.baseElemAddrP);
  const importing = I.copy(other);
  O.setGraphJson(importing, importing.root, (j) => { j.graph.imports.push({ slug: 'tapestry-own-alpha', uuid: BASE_TAPESTRY }); });
  for (const [place, start] of c.places) {
    const first = step(start, `carried, ${place}`, other, 409);
    assert(names(first.body, c.elemHere, 'Own Alpha') && /graph\.imports/.test(first.body.error), `${place}: names Own Alpha and graph.imports; got ${show(first.body)}`);
    step(step(start, `carried, ${place}: base`, c.alphaDoc, 200).state, `carried, ${place}: after the base`, other, 409);
    // The step the refusal names: the same file, importing the base.
    const taken = step(start, `carried, ${place}: importing`, importing, 200).state;
    const both = step(taken, `carried, ${place}: base after it`, c.alphaDoc, 200).state;
    step(both, `carried, ${place}: a change to the base's element`, O.renameDocNode(importing, c.baseElemAddrP, 'Side Elem').doc, 409);
    baseMoves(both, `carried, ${place}`, c);
  }
});

test('OO3: an address listed before a node holds it goes to the base whose concept the node arrives in, listed by the base or not', async () => {
  const c = await setup();
  const other = I.copy(c.sideDoc);
  listNode(other, c.elemHereP, 'Base Elem');
  const elemNode = I.copy(c.alphaDoc.nodes.find((n) => n.address === c.baseElemAddrP));
  const withNode = I.copy(other);
  withNode.nodes.push({ ...elemNode, address: c.elemHereP, dParent: undefined, tags: elemNode.tags.map((t) => (t[0] === 'd' ? ['d', I.parts(c.elemHereP).d] : t)) });
  const listing = I.copy(c.alphaDoc);
  listNode(listing, c.baseElemAddrP, 'Base Elem');
  for (const [place, start] of c.places) {
    for (const [how, v2] of [['gathered', c.alphaDoc], ['gathered and listed', listing]]) {
      const label = `early list, ${place}, ${how}`;
      const s1 = step(start, `${label}: base`, c.alphaEarly, 200).state;
      const s2 = step(s1, `${label}: other`, other, 200).state;
      const s3 = step(s2, `${label}: base brings it`, v2, 200).state;
      const refusal = step(s3, `${label}: other changes it`, O.renameDocNode(withNode, c.elemHereP, 'Side Elem').doc, 409);
      assert(names(refusal.body, c.elemHere, 'Own Alpha'), `${label}: held by Own Alpha; got ${show(refusal.body.clashes)}`);
      const importing = I.copy(other);
      O.setGraphJson(importing, importing.root, (j) => { j.graph.imports.push({ slug: 'tapestry-own-alpha', uuid: BASE_TAPESTRY }); });
      // Once Other Side imports the base, its listing stands above the base's set, and below the base's own listing.
      const related = step(s3, `${label}: other comes to import the base`, importing, v2 === listing ? 200 : 409).state;
      baseMoves(related, label, { ...c, alphaDoc: v2 });
    }
  }
});

test('OO4: the base\'s tapestry node and its header, listed before the base is here, stay the base\'s', async () => {
  const c = await setup();
  const at = (doc, address) => I.copy(doc.nodes.find((n) => n.address === address));
  for (const [place, start] of c.places) {
    for (const [what, listed] of [['header', [BASE_HEADER]], ['tapestry node', [BASE_TAPESTRY]], ['tapestry node and header', [BASE_TAPESTRY, BASE_HEADER]]]) {
      const label = `early ${what}, ${place}`;
      const other = I.copy(c.sideDoc);
      for (const u of listed) listNode(other, u, u.split(':').pop());
      const s1 = step(start, `${label}: other`, other, 200).state;
      const s2 = step(s1, `${label}: base`, c.alphaDoc, 200).state;
      const withNodes = I.copy(other);
      for (const u of listed) withNodes.nodes.push(at(c.alphaDoc, u));
      step(s2, `${label}: other, unchanged nodes`, withNodes, 200);
      for (const u of listed) {
        const refusal = step(s2, `${label}: other changes ${u.split(':').pop()}`, O.renameDocNode(withNodes, u, 'Side name').doc, 409);
        assert(names(refusal.body, u.split(P).join(B), 'Own Alpha'), `${label}: held by Own Alpha; got ${show(refusal.body.clashes)}`);
      }
      baseMoves(s2, label, c);
    }
  }
});

test('OO5: a tapestry between two others that comes to import the base moves no node of the base', async () => {
  const c = await setup();
  const between = await O.buildPack({ dTag: 'tapestry-between', name: 'Between', concepts: [{ name: 'mid-item', plural: 'mid-items' }] });
  const other = I.copy(c.sideDoc);
  listNode(other, c.elemHereP, 'Base Elem');
  O.setGraphJson(other, other.root, (j) => { j.graph.imports.push({ slug: 'tapestry-between', uuid: between.doc.root }); });
  let s = c.b.state;
  for (const [label, doc] of [['base', c.alphaEarly], ['between', between.doc], ['other', other], ['base brings the element', c.alphaDoc]]) s = step(s, `between: ${label}`, doc, 200).state;
  const next = I.copy(between.doc);
  O.setGraphJson(next, next.root, (j) => { j.graph.imports.push({ slug: 'tapestry-own-alpha', uuid: BASE_TAPESTRY }); });
  const refusal = step(s, 'between: comes to import the base', next, 409);
  assert(names(refusal.body, c.elemHere, 'Own Alpha'), `held by Own Alpha; got ${show(refusal.body.clashes)}`);
  baseMoves(s, 'between', c);
});

test('OO6: a tapestry that lists another and holds its concepts encloses it; one that only lists it doesn\'t', async () => {
  const c = await setup();
  const build = (concepts) => O.buildPack({
    dTag: 'tapestry-outer', name: 'Outer', concepts: [{ name: 'gauge', plural: 'gauges' }],
    subTapestries: [{ d: 'tapestry-inner', name: 'Inner', concepts }],
  });
  const outer = (await build(['gauge'])).doc;
  const inner = `39999:${P}:tapestry-inner`;
  const s = step(c.b.state, 'outer', outer, 200).state;
  step(s, 'outer changes the node it encloses', O.renameDocNode(outer, inner, 'Inner two').doc, 200);
  // Two that list each other enclose neither: a concept both hold would have two holders.
  const mutual = I.copy(outer);
  listNode(mutual, mutual.root, 'Outer', inner);
  const { body } = step(c.b.state, 'outer and inner list each other', mutual, 409);
  assert(body.clashes.length > 0 && body.clashes.every((x) => x.why === 'shared'), `each clash is a node two would share; got ${show(body.clashes)}`);
  const only = I.copy(outer);
  O.setGraphJson(only, only.root, (j) => { j.graph.nodes = j.graph.nodes.filter((n) => n.uuid === inner); j.graph.imports = []; });
  const s2 = step(c.b.state, 'outer that only lists', only, 200);
  assert((s2.data.handedOver || []).some((h) => h.address === inner.split(P).join(B) && h.to.name === 'Inner'), `the answer names the node Inner holds; got ${show(s2.data.handedOver)}`);
  step(s2.state, 'outer that only lists changes the node', O.renameDocNode(only, inner, 'Inner two').doc, 409);
});

test('OO7: a new hold two tapestries would share is refused, in a first version and in the next', async () => {
  const c = await setup();
  const based = step(c.b.state, 'shared: base', c.alphaDoc, 200).state;
  const linked = I.copy(c.sideDoc);
  linked.nodes.push(I.copy(c.alphaDoc.nodes.find((n) => n.address === BASE_SUPERSET)));
  link(linked, BASE_SUPERSET, 'IS_A_SUPERSET_OF', SIDE_SUPERSET);
  const first = step(based, 'shared: first version', linked, 409);
  const plain = step(based, 'shared: plain first version', c.sideDoc, 200).state;
  const next = step(plain, 'shared: next version', linked, 409);
  for (const x of [first, next]) assert(names(x.body, `39999:${B}:side-item-superset`, 'Own Alpha') && /graph\.imports/.test(x.body.error), `names the superset, Own Alpha and graph.imports; got ${show(x.body)}`);
  baseMoves(plain, 'shared', c);
});

test('OO8: another tapestry gathers the base\'s concept header; the base still changes its concept\'s property nodes', async () => {
  const c = await setup();
  const based = step(c.b.state, 'gathered header: base', c.alphaDoc, 200).state;
  const other = I.copy(c.sideDoc);
  other.nodes.push(I.copy(c.alphaDoc.nodes.find((n) => n.address === BASE_HEADER)));
  link(other, SIDE_SUPERSET, 'HAS_ELEMENT', BASE_HEADER);
  const s = step(based, 'gathered header: other', other, 200).state;
  const property = c.alphaDoc.nodes.find((n) => n.labels.includes('Property') && n.properties.name === 'description');
  assert(property, 'setup: the base\'s concept has a property node named description');
  const next = step(s, 'gathered header: the base changes a property node', O.renameDocNode(c.alphaDoc, property.address, 'about').doc, 200);
  assert(next.data.counts.changed === 1, `the property node changes; got ${show(next.data.counts)}`);
});

test('OO9: on an empty graph a file that brings a layer and its base together is held to the same rule', async () => {
  const c = await setup();
  const layer = I.copy(c.layerDoc);
  link(layer, LAYER_SUPERSET, 'HAS_ELEMENT', c.baseElemAddrP);
  listNode(layer, c.baseElemAddrP, 'Base Elem');
  const refusal = step(F.emptyGraph(), 'empty graph: layer with its base', layer, 409);
  assert(names(refusal.body, c.elemHere, 'Own Alpha'), `names the element and Own Alpha; got ${show(refusal.body.clashes)}`);
  baseMoves(step(F.emptyGraph(), 'empty graph: base', c.alphaDoc, 200).state, 'empty graph', c);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
