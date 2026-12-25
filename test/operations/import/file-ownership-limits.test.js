'use strict';
/**
 * import file — the orders in which a base doesn't keep a node, what the answer says in each, and the way back. Run by
 * test/operations.test.js.
 *   Record: engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *
 * The holder is read from the graph's structure, so in five orders another tapestry holds a node of the base ("Own
 * Alpha") when the base arrives. Each test imports the files in that order, reads the answer, sees the base's next
 * version refused, and follows the way back the guide gives until the base's next versions are taken. Each step runs as a
 * dry run and for real.
 *
 *   LM1  a layer lists a node that only a later version of its base brings
 *   LM2  two tapestries that don't import each other share a node, or a concept graph
 *   LM3  a layer's file lists its base's node and leaves out the base's tapestry node
 *   LM4  another tapestry carries a node of the base (header, superset, schema, element) before the base is here: the
 *        refusal says who has to let go of it
 *   LM5  another tapestry lists the base and all it holds
 *   LM6  `why` in the HTTP answer: held, shared, base-first
 *   LM7  what the answer and each refusal say, word for word, with the tapestry each part of the sentence names
 *   LM8  a node that no tapestry lists, in a file for an instance that has no tapestry, is named
 */

const S = require('../../helpers/graphOpsSuite');
const I = require('../../helpers/fileImportFixtures');
const F = require('../../helpers/importFixtures');
const O = require('../../helpers/fileOwnershipFixtures');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — the orders in which a base doesn\'t keep a node');
const { P, B } = I;
const { BASE_TAPESTRY, listNode, link, step, baseMoves } = O;

const BASE_HEADER = `39998:${P}:base-item`;
const BASE_GRAPH = `39999:${P}:base-item-concept-graph`;

/** A copy of a file's document without the node at `address`. */
function without(doc, address) {
  const out = I.copy(doc);
  out.nodes = out.nodes.filter((n) => n.address !== address);
  out.relationships = out.relationships.filter((r) => r.from !== address && r.to !== address);
  out.reports = out.reports.filter((r) => r.node !== address);
  return out;
}
const nodeOf = (doc, address) => I.copy(doc.nodes.find((n) => n.address === address));

let CTX = null;
async function setup() {
  if (CTX) return CTX;
  const m = await O.main();
  const { doc: side } = await O.buildPack({ dTag: 'tapestry-other-side', name: 'Other Side', concepts: [{ name: 'side-item', plural: 'side-items' }] });
  const withBase = step(m.b.state, 'base', m.alphaDoc, 200).state;
  const elemHere = withBase.nodes.find((n) => n.props && n.props.name === 'Base Elem' && n.labels.includes('ListItem')).props.uuid;
  CTX = { ...m, side, withBase, elemHere, elemNeutral: elemHere.split(B).join(P), early: without(m.alphaDoc, m.baseElemAddrP), elemTwo: O.renameDocNode(m.alphaDoc, m.baseElemAddrP, 'Base Elem two').doc };
  return CTX;
}

const says = (data, address, from, to) => data.handedOver.filter((h) => h.address === address && h.from.name === from && h.to.name === to && h.words.includes(to)).length === 1;
/** The base arrives while `holder` holds its element: taken and named, each time it is imported, until the way back. */
function baseTold(c, state, label, holder, address = c.elemHere) {
  let now = state;
  for (const time of ['first', 'second']) {
    const taken = step(now, `${label}: the base, ${time} time`, c.alphaDoc, 200);
    assert(says(taken.data, address, 'Own Alpha', holder), `${label}: the base's ${time} import names the node, from Own Alpha to ${holder}, once; got ${show(taken.data.handedOver)}`);
    now = taken.state;
  }
  return now;
}

test('LM1: a layer lists a node that a later version of its base brings: the answer names it as the layer\'s; once the layer no longer lists it, the base changes it', async () => {
  const c = await setup();
  const start = step(c.b.state, 'later node: base without it', c.early, 200).state;
  const byAddress = without(c.layerDoc, c.baseElemAddrP);
  listNode(byAddress, c.elemNeutral, 'Base Elem');
  const carried = I.copy(c.layerDoc);
  listNode(carried, c.baseElemAddrP, 'Base Elem');
  for (const [how, layer] of [['by address', byAddress], ['with the node', carried]]) {
    const label = `later node, ${how}`;
    const layered = step(start, `${label}: layer`, layer, 200).state;
    const based = baseTold(c, layered, label, 'Own Layer');
    step(based, `${label}: the base changes it`, c.elemTwo, 409);
    const back = step(based, `${label}: layer that doesn't list it`, c.layerDoc, 200).state;
    baseMoves(back, label, c);
  }
});

test('LM2: two tapestries that don\'t import each other share a node or a concept graph: the second is refused, the base too; once the first lets go, the base is taken', async () => {
  const c = await setup();
  const note = `39999:${P}:loose-note`;
  const noted = I.copy(c.alphaDoc);
  noted.nodes.push({ address: note, kind: 39999, labels: ['ListItem'], properties: { name: 'Loose note', pubkey: P, tapestryValue: 'Loose note' }, integers: [], tags: [['d', 'loose-note'], ['name', 'Loose note']] });
  listNode(noted, note, 'Loose note');
  const listing = I.copy(c.side);
  listNode(listing, note, 'Loose note');
  const importing = I.copy(c.side);
  O.setGraphJson(importing, importing.root, (j) => { j.graph.imports.push({ slug: 'base-item-concept-graph', uuid: BASE_GRAPH }); });
  for (const [what, other, base, address] of [['a node', listing, noted, note], ['a concept graph', importing, c.alphaDoc, BASE_HEADER]]) {
    const held = step(c.b.state, `shared ${what}: other`, other, 200).state;
    const { body } = step(held, `shared ${what}: base`, base, 409);
    const clash = body.clashes.find((x) => x.address === address.split(P).join(B));
    assert(clash && clash.why === 'shared' && clash.existingTapestry.name === 'Other Side', `shared ${what}: names the node and Other Side; got ${show(body.clashes)}`);
    const back = step(held, `shared ${what}: other lets go`, c.side, 200).state;
    baseMoves(step(back, `shared ${what}: base after it`, base, 200).state, `shared ${what}`, { ...c, alphaDoc: base });
  }
});

test('LM3: a layer\'s file lists its base\'s node and leaves out the base\'s tapestry node: the base\'s answer names it as the layer\'s; after a layer that doesn\'t list it, the base changes it', async () => {
  const c = await setup();
  const layer = without(c.layerDoc, BASE_TAPESTRY);
  listNode(layer, c.baseElemAddrP, 'Base Elem');
  const layered = step(c.b.state, 'base left out: layer', layer, 200).state;
  const based = baseTold(c, layered, 'base left out', 'Own Layer');
  step(based, 'base left out: the base changes it', c.elemTwo, 409);
  baseMoves(step(based, 'base left out: a full layer', c.layerDoc, 200).state, 'base left out', c);
});

test('LM4: another tapestry carries the base\'s header, superset, schema or element before the base is here: the refusal says that tapestry has to let go of it, and the base is taken once it has', async () => {
  const c = await setup();
  const superset = `39999:${P}:base-item-superset`;
  const schema = `39999:${P}:base-item-schema`;
  for (const [what, address, here = address.split(P).join(B)] of [['header', BASE_HEADER], ['superset', superset], ['schema', schema], ['element', c.baseElemAddrP, c.elemHere]]) {
    const other = I.copy(c.side);
    const carried = { header: [BASE_HEADER], superset: [superset], schema: [schema], element: [BASE_HEADER, superset, c.baseElemAddrP] }[what];
    for (const u of carried) other.nodes.push(nodeOf(c.alphaDoc, u));
    for (const r of c.alphaDoc.relationships) if (carried.includes(r.from) && carried.includes(r.to)) other.relationships.push(I.copy(r));
    listNode(other, address, what);
    const held = step(c.b.state, `carried ${what}: other`, other, 200).state;
    const { body } = step(held, `carried ${what}: base`, c.alphaDoc, 409);
    const clash = body.clashes.find((x) => x.address === here);
    assert(clash && clash.why === 'held' && clash.existingTapestry.name === 'Other Side', `carried ${what}: held by Other Side; got ${show(body.clashes)}`);
    assert(/part of a concept of "Own Alpha"/.test(body.error) && /"Other Side" \([^)]*\) held it here first/.test(body.error) && /no longer lists it/.test(body.error), `carried ${what}: says whose concept it is part of and who has to let go; got ${body.error}`);
    assert(!/instead of listing its concept/.test(body.error), `carried ${what}: doesn't send the base's importer to Other Side; got ${body.error}`);
    const back = step(held, `carried ${what}: other lets go`, c.side, 200).state;
    baseMoves(step(back, `carried ${what}: base after it`, c.alphaDoc, 200).state, `carried ${what}`, c);
  }
  // With the base here first, a tapestry that lists the base's header, or imports its concept graph, is told to import the base.
  const listing = I.copy(c.side);
  listing.nodes.push(nodeOf(c.alphaDoc, BASE_HEADER));
  listNode(listing, BASE_HEADER, 'base-item');
  const importing = I.copy(c.side);
  O.setGraphJson(importing, importing.root, (j) => { j.graph.imports.push({ slug: 'base-item-concept-graph', uuid: BASE_GRAPH }); });
  for (const [how, doc] of [['listed', listing], ['its concept graph imported', importing]]) {
    const { body } = step(c.withBase, `base first, header ${how}`, doc, 409);
    assert(/import "Own Alpha" \([^)]*\) instead of listing its concept/.test(body.error) && !/held it here first/.test(body.error), `header ${how}: told to import Own Alpha; got ${body.error}`);
  }
});

test('LM5: another tapestry lists the base and all it holds: the base\'s answer names each node as the other\'s; once the other lets go, the base changes them', async () => {
  const c = await setup();
  const outer = I.copy(c.side);
  const have = new Set(outer.nodes.map((n) => n.address));
  for (const n of c.alphaDoc.nodes) {
    if (!have.has(n.address)) outer.nodes.push(I.copy(n));
    listNode(outer, n.address, n.properties.name);
  }
  for (const r of c.alphaDoc.relationships) outer.relationships.push(I.copy(r));
  const taken = step(c.b.state, 'whole base: other', outer, 200);
  assert(says(taken.data, c.elemHere, 'Own Alpha', 'Other Side'), `the file that brings both names the base's element as Other Side's; got ${show(taken.data.handedOver)}`);
  const again = step(taken.state, 'whole base: other again', outer, 200);
  assert(again.data.handedOver.length === 0, `the same file again names none; got ${show(again.data.handedOver)}`);
  const based = baseTold(c, taken.state, 'whole base', 'Other Side');
  step(based, 'whole base: the base changes it', c.elemTwo, 409);
  baseMoves(step(based, 'whole base: other lets go', c.side, 200).state, 'whole base', c);
});

test('LM6: each clash over a holder says why in the HTTP answer: held, shared or base-first', async () => {
  const c = await setup();
  const whys = (body, address) => body.clashes.filter((x) => x.address === address).map((x) => x.why);
  const listing = I.copy(c.side);
  listing.nodes.push(nodeOf(c.alphaDoc, BASE_HEADER));
  listNode(listing, BASE_HEADER, 'base-item');
  const held = step(c.withBase, 'why held', listing, 409).body;
  const both = I.copy(c.side);
  for (const n of c.alphaDoc.nodes) if (!both.nodes.some((x) => x.address === n.address)) both.nodes.push(I.copy(n));
  for (const r of c.alphaDoc.relationships) both.relationships.push(I.copy(r));
  link(both, `39999:${P}:side-item-superset`, 'HAS_ELEMENT', c.baseElemAddrP);
  const shared = step(c.b.state, 'why shared', both, 409).body;
  const layer = I.copy(c.layerDoc);
  listNode(layer, c.baseElemAddrP, 'Base Elem');
  const first = step(c.b.state, 'why base-first', layer, 409).body;
  assert(show([whys(held, BASE_HEADER.split(P).join(B)), whys(shared, c.elemHere), whys(first, c.elemHere)]) === show([['held'], ['shared'], ['base-first']]), `held, shared and base-first; got ${show([held.clashes, shared.clashes, first.clashes])}`);
});

test('LM7: the words of handedOver and of each refusal name the right tapestry in each place', async () => {
  const c = await setup();
  const at = (address) => address.split(P).join(B);
  const [alpha, layer, other] = [`"Own Alpha" (${at(BASE_TAPESTRY)})`, `"Own Layer" (${at(c.layerDoc.root)})`, `"Other Side" (${at(c.side.root)})`];
  const elem = `"Base Elem" (${c.elemHere})`;
  const saysWhole = (what, body, address, ending) => {
    const said = body.error.replace(/\. Nothing was imported\.$/, '').split(/; (?=3999[89]:)/).map((x) => x.replace(/^.*?: (?=3999[89]:)/, '')).find((x) => x.startsWith(`${address} (key `));
    assert(said && said.endsWith(ending), `${what}: ${address} ends "${ending}"; got ${body.error}`);
  };

  // Handed over by the layer that lists a later node of the base's: from the base to the layer.
  const listing = I.copy(c.layerDoc);
  listNode(listing, c.baseElemAddrP, 'Base Elem');
  const early = step(c.b.state, 'words: base without it', c.early, 200).state;
  const based = step(step(early, 'words: layer', listing, 200).state, 'words: base', c.alphaDoc, 200);
  const words = based.data.handedOver.filter((h) => h.address === c.elemHere).map((h) => h.words);
  assert(show(words) === show([`${alpha} and ${layer} both hold ${elem}; it belongs to ${layer}, so only that tapestry's file can change it later.`]), `handedOver's words; got ${show(words)}`);

  // Held by another first, and the node is part of the arriving tapestry's concept.
  const carrying = I.copy(c.side);
  carrying.nodes.push(nodeOf(c.alphaDoc, BASE_HEADER));
  listNode(carrying, BASE_HEADER, 'base-item');
  const held = step(c.b.state, 'words: other', carrying, 200).state;
  saysWhole('held first', step(held, 'words: base after other', c.alphaDoc, 409).body, at(BASE_HEADER), `held by ${other}; arriving in ${alpha}; it is part of a concept of ${alpha}, and ${other} held it here first: import a version of ${other} that no longer lists it or places it among its own, then this file again)`);
  // Held by the base, listed by another.
  saysWhole('held', step(c.withBase, 'words: other after base', carrying, 409).body, at(BASE_HEADER), `held by ${alpha}; arriving in ${other}; import ${alpha} instead of listing its concept)`);
  // A layer that lists the base's node, with the base in the same file.
  saysWhole('base first', step(c.b.state, 'words: layer that brings its base', listing, 409).body, c.elemHere, `also held by ${alpha}; arriving in ${layer}; import ${alpha} from a file of its own first, so this instance can tell which of the two brought the node)`);
  // Shared by two that don't import each other.
  const importing = I.copy(c.side);
  O.setGraphJson(importing, importing.root, (j) => { j.graph.imports.push({ slug: 'base-item-concept-graph', uuid: BASE_GRAPH }); });
  const sharing = step(c.b.state, 'words: other imports the graph', importing, 200).state;
  saysWhole('shared', step(sharing, 'words: base shares it', c.alphaDoc, 409).body, at(BASE_HEADER), `also held by ${other}; arriving in ${alpha}; neither tapestry imports the other, so neither could change the node later: name ${other} in graph.imports, or leave the node to it)`);
});

test('LM8: a node of the file that its tapestry doesn\'t list is named on an instance that has no tapestry', async () => {
  const c = await setup();
  const doc = I.copy(c.alphaDoc);
  doc.nodes.push({ address: `39999:${P}:loose-note`, kind: 39999, labels: ['ListItem'], properties: { name: 'Loose note', pubkey: P, tapestryValue: 'Loose note' }, integers: [], tags: [['d', 'loose-note'], ['name', 'Loose note']] });
  const onNothing = (state, label, requests) => O.runOnSeeded({ state, label, requests, firmwareList: false });
  for (const [what, start, on] of [['with firmware', c.b.state, undefined], ['with no node at all', F.emptyGraph(), onNothing]]) {
    const { data } = step(start, `loose note, ${what}`, doc, 200, on);
    assert(show(data.notListed.map((n) => [n.name, n.holder])) === show([['Loose note', null]]), `${what}: names the note alone; got ${show(data.notListed)}`);
  }
  assert(step(c.b.state, 'no loose note', c.alphaDoc, 200).data.notListed.length === 0, 'and none without it');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
