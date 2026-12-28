'use strict';
/**
 * import file — a tapestry that builds on firmware, on an instance whose firmware lifecycle seed-firmware installed. Run
 * by test/operations.test.js.
 *   Record: engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *
 * No file brought that firmware: which nodes are firmware's is read from the graph and from the installed-firmware list
 * the seed writes. The tapestry ("Kennel") is made with the graph operations on a seeded graph: an element and a set
 * under firmware's concept dog, one of firmware's own dogs in that set, and firmware's concept graph in graph.imports. It
 * is written by export file and imported into a seeded graph that has never seen it, as a dry run and for real.
 *
 *   SF1  the first version is taken with its element and its set its own; the next version changes both and puts more in
 *        the set
 *   SF2  the same with firmware named as a tapestry in graph.imports: one the file carries, and one that isn't here
 *   SF3  an element the tapestry doesn't list belongs to no tapestry: the next version that changes it is refused; a
 *        version that lists it is taken, and the one after changes it
 *   SF4  changing a node of firmware's is refused, in the first version and in the next
 *   SF5  two tapestries under one firmware concept: each is taken with the other here, and so is its next version
 *   SF6  the answer names each element and each set under a firmware concept that the tapestry doesn't list, over HTTP and
 *        from the command; the refusal of a later version that changes one says what to import first, and that is taken
 *   SF7  another tapestry's element that the file carries is named while that tapestry isn't here, and not once it is
 *   SF8  when the installed-firmware list is missing, no node that was here before is named
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const I = require('../../helpers/fileImportFixtures');
const CG = require('../../helpers/cypherGraphFake');
const O = require('../../helpers/fileOwnershipFixtures');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — a tapestry on seeded firmware');
const { P } = I;
const step = (state, label, doc, want) => O.step(state, label, doc, want, O.onSeeded);

const DOG = { header: `39998:${S.TA}:dog`, superset: `39999:${S.TA}:dog-superset`, graph: `39999:${S.TA}:dog-concept-graph` };
const neutral = (address) => address.split(S.TA).join(P);

let CTX = null;
async function setup() {
  if (CTX) return CTX;
  const { seeded } = await O.main();
  const keyAt = (address) => { const n = I.nodeAt(seeded, address); assert(n, `setup: the seeded graph holds ${address}`); return n.props.tapestryKey; };
  const isDog = F.relsOf(seeded, { type: 'HAS_ELEMENT' }).find((r) => r.fromNode && r.toNode && r.fromNode.props.uuid === DOG.superset);
  assert(isDog, 'setup: firmware has a dog');
  const firmwareDog = isDog.toNode.props.uuid;

  const file = path.join(S.tmp('kennel-'), 'graph.json');
  CG.writeState(file, I.copy(seeded));
  const ops = (requests) => {
    const r = O.runOnSeeded({ state: CG.readState(file), label: 'kennel', requests });
    const out = Object.fromEntries(requests.map((x) => [x.id, O.answered(r, x.id)]));
    CG.writeState(file, r.state());
    return out;
  };
  const made = ops([
    X.op('rex', 'create-element', { concept: keyAt(DOG.header), name: 'Rex', fields: {} }),
    X.op('set', 'create-set', { name: 'Kennel Dogs', parent: keyAt(DOG.superset), description: 'The dogs of the kennel.' }),
  ]);
  const into = (id, node) => X.op(id, 'add-to-concept', { node, concept: keyAt(DOG.header), set: made.set.set.tapestryKey });
  ops([into('a', made.rex.element.tapestryKey), into('b', keyAt(firmwareDog))]);

  const state = CG.readState(file);
  const own = [made.rex.element, made.set.set].map((x) => ({ slug: x.slug, uuid: x.address, name: x.name }));
  const tapestry = O.addLocalTapestry(state, S.TA, { dTag: 'tapestry-kennel', name: 'Kennel', nodes: own, imports: [{ slug: 'dog-concept-graph', uuid: DOG.graph }] });
  const { doc } = O.exportFromSeeded(state, tapestry.key, 'kennel-export');

  // The same tapestry importing one that lists firmware's concept, where the file was made.
  const other = CG.readState(file);
  const firmware = O.addLocalTapestry(other, S.TA, {
    dTag: 'tapestry-firmware', name: 'Firmware', nodes: [{ slug: 'dog', uuid: DOG.header, name: 'dog' }], imports: [{ slug: 'dog-concept-graph', uuid: DOG.graph }],
  });
  const onIt = O.addLocalTapestry(other, S.TA, { dTag: 'tapestry-kennel', name: 'Kennel', nodes: own, imports: [{ slug: 'tapestry-firmware', uuid: firmware.addr }] });
  const { doc: carrying } = O.exportFromSeeded(other, onIt.key, 'kennel-export-firmware');

  const named = (name) => { const n = doc.nodes.find((x) => x.properties.name === name); assert(n, `setup: the file holds ${name}`); return n.address; };
  CTX = { seeded, doc, carrying, firmwareTapestry: neutral(firmware.addr), firmwareDog, rex: named('Rex'), set: named('Kennel Dogs') };
  return CTX;
}

const heldNow = (state, address) => { const n = I.nodeAt(state, address); assert(n, `the graph holds ${address}`); return { name: n.props.name, props: n.props, tags: I.tagsAt(state, address) }; };
const inSet = (state, set, element) => I.relsBetween(state, set, 'HAS_ELEMENT', element).length === 1;
const here = (address) => address.split(P).join(S.TA);
const calls = (data) => ({ handedOver: data.handedOver, takenOverConcepts: data.takenOverConcepts, notListed: data.notListed });
const NONE = { handedOver: [], takenOverConcepts: [], notListed: [] };

/** The tapestry's next version: its element and its set renamed, and one more element of its own in the set. */
function nextVersion(c, doc) {
  const out = O.renameDocNode(O.renameDocNode(doc, c.rex, 'Rex the Second').doc, c.set, 'Kennel Dogs, all of them').doc;
  const fido = I.copy(out.nodes.find((n) => n.address === c.rex));
  fido.address = `39999:${P}:fido`;
  delete fido.dParent;
  fido.properties = { ...fido.properties, name: 'Fido', tapestryValue: 'Fido' };
  fido.tags = [['d', 'fido'], ['name', 'Fido'], ...fido.tags.filter((t) => t[0] === 'z')];
  out.nodes.push(fido);
  O.link(out, c.set, 'HAS_ELEMENT', fido.address);
  O.listNode(out, fido.address, 'Fido');
  return out;
}

/** First version, the same file again, and the next version, each taken with firmware's dog as the seed left it. */
function takenTwice(c, label, doc) {
  const dog = show(heldNow(c.seeded, c.firmwareDog));
  const first = step(c.seeded, `${label}: first version`, doc, 200);
  assert(show(calls(first.data)) === show(NONE), `${label}: the answer names nothing handed over or taken over; got ${show(calls(first.data))}`);
  assert(inSet(first.state, DOG.superset, here(c.rex)) && I.relsBetween(first.state, DOG.superset, 'IS_A_SUPERSET_OF', here(c.set)).length === 1, `${label}: its element and its set are under firmware's concept`);
  assert(inSet(first.state, here(c.set), here(c.rex)), `${label}: its element is in its set`);
  const again = step(first.state, `${label}: the same file again`, doc, 200);
  assert(again.data.counts.nodes === 0 && again.data.counts.changed === 0, `${label}: the same file again changes nothing; got ${show(again.data.counts)}`);
  const next = step(again.state, `${label}: next version`, nextVersion(c, doc), 200);
  assert(next.data.counts.nodes === 1 && next.data.counts.changed >= 2 && show(calls(next.data)) === show(NONE), `${label}: the next version changes its element and its set, adds one and hands nothing over; got ${show([next.data.counts, calls(next.data)])}`);
  assert(heldNow(next.state, here(c.rex)).name === 'Rex the Second' && heldNow(next.state, here(c.set)).name === 'Kennel Dogs, all of them', `${label}: both carry their new names`);
  assert(inSet(next.state, here(c.set), `39999:${S.TA}:fido`), `${label}: the set holds the new element`);
  assert(show(heldNow(next.state, c.firmwareDog)) === dog, `${label}: firmware's dog is as the seed left it`);
  return { first, next };
}

test('SF1: a tapestry with its own element and set under a seeded firmware concept is taken, both stay its own, and its next version changes them', async () => {
  const c = await setup();
  assert(c.doc.nodes.some((n) => here(n.address) === c.firmwareDog), 'setup: the file holds firmware\'s dog');
  const { first } = takenTwice(c, 'kennel', c.doc);
  assert(inSet(first.state, here(c.set), c.firmwareDog), 'firmware\'s dog is in the tapestry\'s set');
});

test('SF2: the same tapestry naming firmware as a tapestry in graph.imports is taken the same way, with that tapestry in the file and with none here', async () => {
  const c = await setup();
  assert(c.carrying.nodes.some((n) => n.address === c.firmwareTapestry), 'setup: the file holds the tapestry of firmware\'s concept');
  takenTwice(c, 'firmware carried', c.carrying);
  const absent = I.copy(c.carrying);
  absent.nodes = absent.nodes.filter((n) => n.address !== c.firmwareTapestry);
  absent.relationships = absent.relationships.filter((r) => r.from !== c.firmwareTapestry && r.to !== c.firmwareTapestry);
  absent.reports = absent.reports.filter((r) => r.node !== c.firmwareTapestry);
  takenTwice(c, 'firmware named, not here', absent);
});

test('SF3: an element under a firmware concept that the tapestry doesn\'t list belongs to no tapestry; a version that lists it makes it the tapestry\'s', async () => {
  const c = await setup();
  const unlisted = I.copy(c.doc);
  O.setGraphJson(unlisted, unlisted.root, (j) => { j.graph.nodes = j.graph.nodes.filter((n) => n.uuid !== c.rex); });
  const first = step(c.seeded, 'unlisted: first version', unlisted, 200);
  const changed = step(first.state, 'unlisted: next version changes it', O.renameDocNode(unlisted, c.rex, 'Rex the Second').doc, 409);
  const clash = changed.body.clashes.find((x) => x.address === here(c.rex));
  assert(clash && clash.existingTapestry === null && !clash.firmware && /belongs to no tapestry/.test(changed.body.error), `it belongs to no tapestry; got ${show(changed.body)}`);
  const listed = step(first.state, 'unlisted: a version that lists it', c.doc, 200);
  step(listed.state, 'unlisted: the version after changes it', O.renameDocNode(c.doc, c.rex, 'Rex the Second').doc, 200);
});

test('SF4: a file that changes firmware\'s own node is refused in its first version and in its next, naming the installed firmware', async () => {
  const c = await setup();
  const changing = O.renameDocNode(c.doc, neutral(c.firmwareDog), 'Another name').doc;
  const taken = step(c.seeded, 'firmware changed: plain first version', c.doc, 200);
  for (const [label, state] of [['first version', c.seeded], ['next version', taken.state]]) {
    const { body } = step(state, `firmware changed: ${label}`, changing, 409);
    assert(body.clashes.length === 1 && body.clashes[0].address === c.firmwareDog && body.clashes[0].firmware === true && /part of the installed firmware/.test(body.error) && !/import a version of/.test(body.error), `${label}: names firmware's dog; got ${show(body)}`);
  }
});

let POUND = null;
/** Another tapestry's file ("Pound"), with an element of its own ("Spot") under firmware's dog. */
function poundOf(c) {
  if (POUND) return POUND;
  const r = O.runOnSeeded({ state: c.seeded, label: 'pound', requests: [X.op('spot', 'create-element', { concept: I.nodeAt(c.seeded, DOG.header).props.tapestryKey, name: 'Spot', fields: {} })] });
  const spot = O.answered(r, 'spot').element;
  const state = r.state();
  const pound = O.addLocalTapestry(state, S.TA, { dTag: 'tapestry-pound', name: 'Pound', nodes: [{ slug: spot.slug, uuid: spot.address, name: spot.name }], imports: [{ slug: 'dog-concept-graph', uuid: DOG.graph }] });
  const { doc: poundDoc } = O.exportFromSeeded(state, pound.key, 'pound-export');
  const spotAt = poundDoc.nodes.find((n) => n.properties.name === 'Spot').address;
  POUND = { poundDoc, spotAt };
  return POUND;
}

test('SF5: two tapestries with elements under one firmware concept are each taken with the other here, hold only their own, and each one\'s next version is taken', async () => {
  const c = await setup();
  const { poundDoc, spotAt } = poundOf(c);
  const next = { Kennel: nextVersion(c, c.doc), Pound: O.renameDocNode(poundDoc, spotAt, 'Spot the Second').doc };
  for (const [first, a, second, b] of [['Kennel', c.doc, 'Pound', poundDoc], ['Pound', poundDoc, 'Kennel', c.doc]]) {
    let now = step(c.seeded, `${first} first: ${first}`, a, 200).state;
    for (const [what, doc] of [[second, b], [`${first}'s next version`, next[first]], [`${second}'s next version`, next[second]]]) {
      const taken = step(now, `${first} first: ${what}`, doc, 200);
      assert(show(calls(taken.data)) === show(NONE), `${first} first, ${what}: names nothing handed over or taken over; got ${show(calls(taken.data))}`);
      now = taken.state;
    }
  }
});

test('SF6: an element and a set under a firmware concept that the tapestry doesn\'t list are named by the import, over HTTP and from the command; the later refusal says what to import first, and that is taken', async () => {
  const c = await setup();
  const kennel = `"Kennel" (${here(c.doc.root)})`;
  const label = (name, address) => `"${name}" (${here(address)})`;
  const both = [['Kennel Dogs', c.set], ['Rex', c.rex]];
  const named = both.map(([name, address]) => ({
    address: here(address), name, holder: null,
    words: `${label(name, address)} belongs to no tapestry: ${kennel} doesn't list it in graph.nodes, so a later version of this file that changes it will be refused. If it is meant to be that tapestry's own, import a version that lists it and leaves it unchanged, then the version that changes it.`,
  })).sort((a, b) => (a.address < b.address ? -1 : 1));
  const plain = (data) => data.notListed.map(({ key, ...n }) => n);
  const unlisted = I.copy(c.doc);
  O.setGraphJson(unlisted, unlisted.root, (j) => { j.graph.nodes = j.graph.nodes.filter((n) => n.uuid !== c.rex && n.uuid !== c.set); });

  const first = step(c.seeded, 'named: first version', unlisted, 200);
  assert(show(plain(first.data)) === show(named), `the answer names the element and the set, and no node of firmware's; got ${show(first.data.notListed)}`);
  assert(first.data.notListed.every((n) => n.key && n.key === I.nodeAt(first.state, n.address).props.tapestryKey), `each with its key here; got ${show(first.data.notListed)}`);
  const again = step(first.state, 'named: the same file again', unlisted, 200);
  assert(show(plain(again.data)) === show(named), `named again while it is so; got ${show(again.data.notListed)}`);
  const stdinBase64 = I.bytesOf(unlisted).toString('base64');
  const r = O.runOnSeeded({ state: c.seeded, label: 'named-command', requests: [], cli: [{ id: 'dry', argv: ['import', 'file', '--dryRun'], stdinBase64 }, { id: 'real', argv: ['import', 'file'], stdinBase64 }] });
  for (const id of ['dry', 'real']) {
    const out = r.cmd(id);
    assert(out.code === 0 && show(plain(JSON.parse(out.stdout).data)) === show(named), `the command names the same (${id}); got ${show(out)}`);
  }

  const renamed = (doc) => O.renameDocNode(O.renameDocNode(doc, c.rex, 'Rex the Second').doc, c.set, 'Kennel Dogs, all of them').doc;
  for (const [what, doc] of [['changed, still not listed', renamed(unlisted)], ['listed and changed at once', renamed(c.doc)]]) {
    const { body } = step(first.state, `named: ${what}`, doc, 409);
    for (const [name, address] of both) {
      const key = I.nodeAt(first.state, here(address)).props.tapestryKey;
      const said = `${here(address)} (key ${key}, "${name}", belongs to no tapestry; arriving in ${kennel}; import a version of ${kennel} that lists it in graph.nodes and leaves it and its links as they are here, then the version that changes it: one version that does both is refused)`;
      assert(body.error.includes(said), `${what}: says what to import first for ${name}; expected ${said}; got ${body.error}`);
    }
  }
  const listed = step(first.state, 'named: listed, unchanged', c.doc, 200);
  assert(listed.data.notListed.length === 0, `a version that lists both names none; got ${show(listed.data.notListed)}`);
  step(listed.state, 'named: then changed', renamed(c.doc), 200);
});

test('SF7: another tapestry\'s element that the file carries is named while that tapestry isn\'t here, and not once it is', async () => {
  const c = await setup();
  const { poundDoc, spotAt } = poundOf(c);
  const carrying = I.copy(c.doc);
  carrying.nodes.push(I.copy(poundDoc.nodes.find((n) => n.address === spotAt)));
  O.link(carrying, neutral(DOG.superset), 'HAS_ELEMENT', spotAt);
  const alone = step(c.seeded, 'carried along: pound not here', carrying, 200);
  assert(show(alone.data.notListed.map((n) => [n.name, n.holder])) === show([['Spot', null]]), `names Spot alone, held by nobody; got ${show(alone.data.notListed)}`);
  const pound = step(c.seeded, 'carried along: pound', poundDoc, 200).state;
  const beside = step(pound, 'carried along: pound here', carrying, 200);
  assert(beside.data.notListed.length === 0, `Spot is Pound's here, so none is named; got ${show(beside.data.notListed)}`);
});

test('SF8: when the installed-firmware list is missing, the import names no node that was here before', async () => {
  const c = await setup();
  const { poundDoc } = poundOf(c);
  const state = I.copy(c.seeded);
  const gone = new Set(state.nodes.filter((n) => n.props && n.props.uuid === `39999:${S.TA}:installed-firmware`).map((n) => n.eid));
  assert(gone.size === 1, 'setup: the seeded graph holds the list');
  for (const r of state.rels) if (r.type === 'HAS_TAG' && gone.has(r.from)) gone.add(r.to);
  state.nodes = state.nodes.filter((n) => !gone.has(n.eid));
  state.rels = state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  const doc = I.copy(poundDoc); // it carries firmware's dogs, and nothing in it holds them
  O.setGraphJson(doc, doc.root, (j) => { j.graph.imports = []; j.graph.nodes = []; });
  const { data } = O.step(state, 'no list', doc, 200, (st, label, requests) => O.runOnSeeded({ state: st, label, requests, firmwareList: false }));
  assert(show(data.notListed.map((n) => n.name)) === show(['Spot']), `names Spot, which it makes, and none of the nodes that were here; got ${show(data.notListed)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
