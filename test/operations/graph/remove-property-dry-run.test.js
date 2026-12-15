'use strict';
/**
 * graph remove-property's dry run, and the node a property write's refusal names — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md (AC5, AC7)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0018-a-concepts-properties.md (Decisions 1 to 3)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.test-plan.md
 *
 * Stack-free, over test/helpers/propertyGraph.js's seed, as test/operations/graph/remove-property.test.js runs it. The
 * setup adds, as that suite does, tea house's address (a group) with city and street under it, opened and tags, and
 * lamp's wattage and lumens, wattage marked; and adds by hand a field `size` to beagle's JSON Schema with no property
 * node, so catching beagle up would make a node (the nullable `property` of Decision 1). Then:
 *   DRY   one run of dry runs and refusals, over a graph that must end as it began;
 *   PAIR  dry runs, each followed by the removal they preview, so the two answers compare;
 *   CLI   the command with --dryRun true beside the route;
 *   HELD  an admin's dry run and removal on a concept the owner protects, on the Cypher engine (protected.js's reads).
 *
 *   RD1  a dry run of address answers would-remove: address first, then city and street; chai still holds a value
 *        there; removal null, propertiesSet null, change null (AC5; Decision 1, step 5)
 *   RD2  the removal after it takes exactly what the dry run listed, and reports the same elements (AC5)
 *   RD3  a dry run takes no lock and writes nothing: its transaction runs reads alone; the removal after it writes (AC5;
 *        Decision 1, step 2; Decision 2)
 *   RD4  after the whole dry-run run the graph is as it began, and no change entry was recorded (AC5)
 *   RD5  each refusal is the same with dryRun as without, code, status and message: marked-field, not-own-node,
 *        tangled-tree, unknown-property (a nobody key and the primary property) (AC5; Decision 1, "Its refusals")
 *   RD6  with dryRun, a property whose removal an entry records is already-gone, naming that entry (Decision 1, step 1)
 *   RD7  a dry run on a concept whose tree catches up: beagle's stray, with `size` to be made: caughtUp as the removal
 *        gives it, the node catching up would make has property null, and the removal's has a key (Decision 1, 2)
 *   RD8  without dryRun, and with dryRun false, it removes as before; dryRun "yes" is refused invalid-input (AC5)
 *   RD9  an admin's dry run on a protected concept answers would-remove; the removal is then held, protected-concept
 *        (owner decision 1; Decision 1, "What a dry run does not judge")
 *   RD10 the declaration: dryRun an optional boolean, outcome's three, property nullable and described, propertiesSet's
 *        and removal's descriptions, the new paragraph, repeatKey [property], the header comments (Decision 1, 2)
 *   RD11 the catalog's §2 row and the CLI skill's Remove section say what remove-property's dry run does (Implementation
 *        notes, Server)
 *   RD12 the command takes --dryRun true, and its answer is the route's (Consequences: "the same preview")
 *   RN1  not-own-node from add-property, update-property and remove-property carries node: the node's tapestryKey, its
 *        field name and its author (Decision 3)
 *   RN2  marked-field from update-property and remove-property, with dryRun too, carries node: the marked field's
 *        tapestryKey and name, author null (Decision 3)
 *   RN3  Refusal keeps node only as { tapestryKey, name, author }, each name and author a string or null, and drops a
 *        node with no string tapestryKey (Decision 3)
 *   RN4  /docs documents node on a refusal (Decision 3: REFUSAL_SCHEMA.node)
 *
 * EXPECTED at Test Design: RD1 to RD3, RD6, RD7, RD9 and RD12 fail at the first dry run, refused unknown-input (dryRun
 * is not an input yet); RD4 fails as RD1 (the path under test did not run); RD5 at the first dry run, refused
 * unknown-input where the removal is refused marked-field; RD8 at dryRun false, refused unknown-input; RD10 at the
 * missing dryRun input; RD11 at the row that does not name dryRun; RN1 and RN2 at the refusal body with no node; RN3 at
 * the node Refusal does not keep; RN4 at the refusal schema with no node.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const W = require('../../helpers/protectedGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph remove-property, dry run');
const ADR = 'ADR tapestry-explorer-change/0018';
const add = P.post('add');
const upd = P.post('update');
const rem = P.post('remove');

const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const fieldsOf = (list) => (Array.isArray(list) ? list.map((x) => x.field) : list);
const keysOf = (list) => (Array.isArray(list) ? list.map((x) => x.property) : list);

/** The concepts and properties every run here starts from: { ctx, file, key, TH, LAMP, slugKey }. */
async function setup(label) {
  P.needDecls(['add-property', 'update-property', 'remove-property']);
  const ctx = await P.prepare(label);
  const { file, made } = ctx;
  const TH = made.teaHouse.conceptHeader;
  const LAMP = made.lamp.conceptHeader;
  const a = P.runOn(file, [
    add('address', 'owner', { concept: TH, name: 'address', type: 'object' }),
    add('opened', 'owner', { concept: TH, name: 'opened', type: 'string', required: true }),
    add('tags', 'owner', { concept: TH, name: 'tags', type: 'array', schema: { items: { type: 'string' } } }),
    add('wattage', 'owner', { concept: LAMP, name: 'wattage', type: 'integer' }),
    add('lumens', 'owner', { concept: LAMP, name: 'lumens', type: 'integer' }),
    P.post('mark')('mark', 'owner', { concept: LAMP, field: 'wattage' }),
  ]);
  const key = {};
  for (const id of ['address', 'opened', 'tags', 'wattage', 'lumens']) {
    const x = a.req(id);
    assert(x.status === 200, `the setup's add of ${id} must succeed; got ${x.status} ${show(x.body)}`);
    key[id] = x.body.data.property.property;
  }
  assert(a.req('mark').status === 200, `the setup's mark must succeed; got ${show(a.req('mark').body)}`);
  const b = P.runOn(file, [
    add('city', 'owner', { concept: TH, name: 'city', type: 'string', required: true, parent: key.address }),
    add('street', 'owner', { concept: TH, name: 'street', type: 'string', parent: key.address }),
  ]);
  for (const id of ['city', 'street']) {
    assert(b.req(id).status === 200, `the setup's add of ${id} must succeed; got ${show(b.req(id).body)}`);
    key[id] = b.req(id).body.data.property.property;
  }
  // beagle's JSON Schema gains `size`, which no property node stands for: catching beagle up would make one.
  const s = S.readState(file);
  const bo = P.over(s);
  bo.editJson(bo.coreOf(bo.byKey(ctx.k.beagle), 'IS_THE_JSON_SCHEMA_FOR'), (j) => {
    j.jsonSchema.properties.beagle.properties.size = { type: 'string', description: 'How big the beagle is' };
  });
  require('../../helpers/graphFake').writeState(file, s);
  return { ctx, file, key, TH, LAMP };
}

// ── DRY: dry runs and refusals over a graph that must end as it began ──
let DRY = null;
function dry() {
  if (DRY) return DRY;
  DRY = (async () => {
    const base = await setup('remove-property-dry-');
    const { ctx, file, key, TH } = base;
    const before = S.readState(file);
    const a = P.runOn(file, [
      rem('dry-address', 'owner', { property: key.address, dryRun: true }),
      rem('dry-admin', 'admin', { property: key.tags, dryRun: true }),
      rem('dry-marked', 'owner', { property: key.wattage, dryRun: true }),
      rem('real-marked', 'owner', { property: key.wattage }),
      rem('dry-not-own', 'owner', { property: ctx.extra.theirName, dryRun: true }),
      rem('real-not-own', 'owner', { property: ctx.extra.theirName }),
      rem('dry-tangled', 'owner', { property: ctx.extra.roof, dryRun: true }),
      rem('real-tangled', 'owner', { property: ctx.extra.roof }),
      rem('dry-unknown', 'owner', { property: P.NOBODY, dryRun: true }),
      rem('real-unknown', 'owner', { property: P.NOBODY }),
      rem('dry-primary', 'owner', { property: ctx.made.teaHouse.nodes.primaryProperty, dryRun: true }),
      rem('real-primary', 'owner', { property: ctx.made.teaHouse.nodes.primaryProperty }),
      rem('in-type', 'owner', { property: key.tags, dryRun: 'yes' }),
      add('add-not-own', 'owner', { concept: ctx.made.cabin.conceptHeader, name: 'x', type: 'string' }),
      upd('upd-not-own', 'owner', { property: ctx.extra.theirName, description: 'x' }),
      upd('upd-marked', 'owner', { property: key.wattage, type: 'string' }),
    ]);
    return { ...base, a, before, after: S.readState(file), from: before.log.length, TH };
  })();
  return DRY;
}

// ── PAIR: each dry run, then the removal it previews ──
let PAIR = null;
function pair() {
  if (PAIR) return PAIR;
  PAIR = (async () => {
    const base = await setup('remove-property-pair-');
    const { ctx, file, key } = base;
    const from = S.readState(file).log.length;
    const a = P.runOn(file, [
      rem('dry', 'owner', { property: key.address, dryRun: true }),
      rem('real', 'owner', { property: key.address }),
      rem('again-dry', 'owner', { property: key.address, dryRun: true }),
      rem('dry-stray', 'owner', { property: ctx.tree.retired, dryRun: true }),
      rem('real-stray', 'owner', { property: ctx.tree.retired }),
      rem('false', 'owner', { property: key.opened, dryRun: false }),
    ]);
    return { ...base, a, from, after: S.readState(file) };
  })();
  return PAIR;
}

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

test('RD1: a dry run of address answers would-remove: address first, then city and street; the elements that still hold it; nothing recorded', async () => {
  const { a, key, ctx } = await dry();
  const d = ok(a, 'dry-address');
  assert(d.outcome === 'would-remove', `outcome would-remove (${ADR} Decision 1, step 5); got ${show(d.outcome)}`);
  assert(Array.isArray(d.removed) && d.removed.length === 3 && d.removed[0].property === key.address && d.removed[0].field === 'address',
    `removed names address first; got ${show(fieldsOf(d.removed))}`);
  assert(show(keysOf(d.removed).slice().sort()) === show([key.address, key.city, key.street].sort()), `and every property under it, city and street; got ${show(fieldsOf(d.removed))}`);
  const city = d.removed.find((x) => x.field === 'city');
  assert(city && show(city.path) === show(['address', 'city']) && city.parent === key.address, `each as it is, with its path and parent; got ${show(city)}`);
  assert(d.elements && d.elements.stillHold && d.elements.stillHold.count === 1 && d.elements.stillHold.elements[0].node === ctx.el.chai,
    `elements.stillHold: chai still holds address.city; got ${show(d.elements && d.elements.stillHold)}`);
  assert(d.removal === null && d.propertiesSet === null && d.change === null, `removal, propertiesSet and change null; got ${show({ removal: d.removal, propertiesSet: d.propertiesSet, change: d.change })}`);
  assert(d.caughtUp && Array.isArray(d.caughtUp.added) && Array.isArray(d.filledIn) && typeof d.letterOutOfDate === 'boolean' && typeof d.cacheOutOfDate === 'boolean',
    `caughtUp, filledIn, letterOutOfDate and cacheOutOfDate as the removal answers them; got the keys ${show(Object.keys(d))}`);
  const adm = ok(a, 'dry-admin');
  assert(adm.outcome === 'would-remove' && adm.removed[0].property === key.tags, `an admin's dry run answers too; got ${show(adm).slice(0, 300)}`);
});

test('RD2: the removal after a dry run takes exactly what the dry run listed, and reports the same elements', async () => {
  const { a } = await pair();
  const d = ok(a, 'dry');
  const r = ok(a, 'real');
  assert(d.outcome === 'would-remove' && r.outcome === 'removed', `would-remove, then removed; got ${show([d.outcome, r.outcome])}`);
  assert(show(keysOf(r.removed)) === show(keysOf(d.removed)) && show(fieldsOf(r.removed)) === show(fieldsOf(d.removed)),
    `the same properties, in the same order; dry ${show(fieldsOf(d.removed))}, real ${show(fieldsOf(r.removed))}`);
  const hold = (x) => ({ count: x.elements.stillHold.count, nodes: x.elements.stillHold.elements.map((e) => e.node), stopped: x.elements.stoppedFitting.count });
  assert(show(hold(r)) === show(hold(d)), `the same elements report; dry ${show(hold(d))}, real ${show(hold(r))}`);
  assert(r.letterOutOfDate === d.letterOutOfDate && r.cacheOutOfDate === d.cacheOutOfDate && show(r.filledIn) === show(d.filledIn),
    `the same letterOutOfDate, cacheOutOfDate and filledIn; dry ${show([d.letterOutOfDate, d.cacheOutOfDate, d.filledIn])}, real ${show([r.letterOutOfDate, r.cacheOutOfDate, r.filledIn])}`);
});

test('RD3: a dry run takes no lock and writes nothing: its transaction holds reads alone; the removal after it writes', async () => {
  const { file, from, a } = await pair();
  assert(ok(a, 'dry').outcome === 'would-remove', 'the path under test ran: the dry run answered would-remove');
  const txns = P.transactions(S.readState(file).log, from);
  assert(txns.length >= 2, `a transaction for each call; got ${txns.length}`);
  const [dryT, realT] = txns;
  assert(dryT.steps.some((x) => x.call === 'tx.read'), `the dry run read the graph; got ${show(dryT.steps.slice(0, 3))}`);
  const writes = dryT.steps.filter((x) => x.call === 'tx.run');
  assert(writes.length === 0, `the dry run runs no write statement, the header's lock among them (${ADR} Decision 1, step 2); got ${show(writes).slice(0, 400)}`);
  assert(realT.steps.some((x) => x.call === 'tx.run'), 'and the removal after it takes its lock and writes');
});

test('RD4: after the whole dry-run run the graph is as it began, and no change entry was recorded', async () => {
  const { a, before, after } = await dry();
  assert(a.req('dry-address').status === 200 && a.req('dry-address').body.data.outcome === 'would-remove', `the path under test ran: dry-address answered would-remove; got ${a.req('dry-address').status} ${show(a.req('dry-address').body).slice(0, 300)}`);
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry; ${entriesIn(before).length} before, ${entriesIn(after).length} after`);
  assert(P.same(P.graphOf(after), P.graphOf(before)), 'every node and relationship is as it was');
});

test('RD5: each refusal is the same with dryRun as without: marked-field, not-own-node, tangled-tree, unknown-property', async () => {
  const { a } = await dry();
  for (const [id, status, code] of [['marked', 409, 'marked-field'], ['not-own', 409, 'not-own-node'], ['tangled', 409, 'tangled-tree'], ['unknown', 404, 'unknown-property'], ['primary', 404, 'unknown-property']]) {
    const real = a.req(`real-${id}`);
    const x = a.req(`dry-${id}`);
    assert(real.status === status && real.body.code === code, `setup: ${id} without dryRun is refused ${status} ${code}; got ${real.status} ${show(real.body).slice(0, 300)}`);
    assert(x.status === real.status && x.body.code === real.body.code && x.body.error === real.body.error,
      `${id} with dryRun is refused as without, word for word (${ADR} Decision 1, "Its refusals"); dry ${x.status} ${show(x.body).slice(0, 300)}, real ${real.status} ${show(real.body).slice(0, 200)}`);
  }
});

test('RD6: with dryRun, a property whose removal an entry records is already-gone, naming that entry', async () => {
  const { a } = await pair();
  const r = ok(a, 'real');
  const g = ok(a, 'again-dry');
  assert(g.outcome === 'already-gone' && g.change === null && g.removal && g.removal.id === r.change.id && show(g.removed) === show([]),
    `already-gone, nothing recorded, the removal's entry named; got ${show(g).slice(0, 400)}`);
});

test('RD7: a dry run on a concept whose tree catches up: caughtUp as the removal gives it, and the node catching up would make has property null', async () => {
  const { a, ctx } = await pair();
  const d = ok(a, 'dry-stray');
  const r = ok(a, 'real-stray');
  assert(d.outcome === 'would-remove' && d.removed[0].property === ctx.tree.retired && d.removed[0].field === 'retired', `would-remove, retired named first; got ${show(d).slice(0, 400)}`);
  assert(show(fieldsOf(d.caughtUp.removed)) === show(fieldsOf(r.caughtUp.removed)) && show(fieldsOf(d.caughtUp.changed).sort()) === show(fieldsOf(r.caughtUp.changed).sort()) && show(fieldsOf(d.caughtUp.added)) === show(fieldsOf(r.caughtUp.added)),
    `caughtUp lists what the removal's does; dry ${show({ a: fieldsOf(d.caughtUp.added), c: fieldsOf(d.caughtUp.changed), r: fieldsOf(d.caughtUp.removed) })}, real ${show({ a: fieldsOf(r.caughtUp.added), c: fieldsOf(r.caughtUp.changed), r: fieldsOf(r.caughtUp.removed) })}`);
  const madeDry = d.caughtUp.added.find((x) => x.field === 'size');
  const madeReal = r.caughtUp.added.find((x) => x.field === 'size');
  assert(madeDry && madeDry.property === null, `size, which catching up would make, has property null in the dry run (${ADR} Decision 1); got ${show(madeDry)}`);
  assert(madeReal && typeof madeReal.property === 'string' && madeReal.property, `and a key once the removal made it; got ${show(madeReal)}`);
  assert(d.letterOutOfDate === r.letterOutOfDate, `letterOutOfDate as the removal's; dry ${d.letterOutOfDate}, real ${r.letterOutOfDate}`);
});

test('RD8: without dryRun, and with dryRun false, it removes as before; dryRun "yes" is refused invalid-input', async () => {
  const { a, key, after } = await pair();
  for (const id of ['real', 'false']) {
    const x = a.req(id);
    assert(x.status === 200 && x.body.data.outcome === 'removed' && x.body.data.change && x.body.data.change.id && x.body.data.removal === null,
      `${id}: removed, its entry recorded; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  assert(P.node(after, key.address) === null && P.node(after, key.opened) === null, 'address and opened are gone');
  const t = (await dry()).a.req('in-type');
  assert(t.status === 400 && t.body.code === 'invalid-input' && /dryRun/.test(String(t.body.error)), `dryRun "yes" is refused invalid-input, naming dryRun; got ${t.status} ${show(t.body).slice(0, 300)}`);
});

test('RD9: an admin\'s dry run on a concept the owner protects answers would-remove; the removal is then held, protected-concept', async () => {
  P.needDecls(['add-property', 'remove-property']);
  const ctx = await P.prepare('remove-property-held-');
  const { file, dir, made } = ctx;
  const go = (reqs) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: reqs }] }, { dir }));
  let a = go([W.post('protected', 'create-concept', { name: 'protected' })]);
  assert(a.req('protected').status === 200, `setup: the owner makes the concept protected; got ${show(a.req('protected').body).slice(0, 300)}`);
  const prot = a.req('protected').body.data.concept;
  a = go([
    W.post('mark', 'add-to-concept', { node: made.lamp.conceptHeader, concept: prot.conceptHeader, fields: { description: 'the owner keeps it' } }),
    W.post('add', 'add-property', { concept: made.lamp.conceptHeader, name: 'wattage', type: 'integer' }),
  ]);
  assert(a.req('mark').status === 200 && a.req('add').status === 200, `setup: lamp is protected and has wattage; got ${show([a.req('mark').body, a.req('add').body]).slice(0, 400)}`);
  const key = a.req('add').body.data.property.property;
  const before = S.readState(file);
  a = go([
    W.post('dry', 'remove-property', { property: key, dryRun: true }, 'admin'),
    W.post('real', 'remove-property', { property: key }, 'admin'),
  ]);
  const d = a.req('dry');
  assert(d.status === 200 && d.body.data.outcome === 'would-remove' && d.body.data.removed[0].property === key,
    `an admin's dry run on lamp answers would-remove, as delete-node's does (owner decision 1; ${ADR} Decision 1); got ${d.status} ${show(d.body).slice(0, 300)}`);
  const r = a.req('real');
  assert(r.status === 403 && r.body.code === 'protected-concept', `the admin's removal is held, protected-concept; got ${r.status} ${show(r.body).slice(0, 300)}`);
  const after = S.readState(file);
  assert(P.node(after, key) && entriesIn(after).length === entriesIn(before).length, 'wattage is still there, and nothing was recorded');
});

test('RD10: the declaration takes dryRun, names would-remove, a nullable property, and says what a dry run answers', () => {
  const decl = require(path.join(ROOT, 'src/operations/catalog/graph/remove-property.js'));
  const wrong = [];
  const input = decl.inputs && decl.inputs.dryRun;
  if (!input || !input.schema || input.schema.type !== 'boolean' || input.required === true) wrong.push(`dryRun: an optional boolean; got ${show(input)}`);
  else if (!/would-remove/.test(String(input.description))) wrong.push(`dryRun's description names would-remove; got ${show(input.description)}`);
  if (show(decl.repeatKey) !== show(['property'])) wrong.push(`repeatKey stays [property]; got ${show(decl.repeatKey)}`);
  const props = decl.result.schema.properties;
  if (show(props.outcome.enum) !== show(['removed', 'already-gone', 'would-remove'])) wrong.push(`outcome's enum is removed, already-gone, would-remove; got ${show(props.outcome.enum)}`);
  const prop = props.removed && props.removed.items && props.removed.items.properties && props.removed.items.properties.property;
  if (!prop || prop.nullable !== true || !/dry run/.test(String(prop.description))) wrong.push(`a property's tapestryKey is nullable, described for a dry run; got ${show(prop)}`);
  const added = props.caughtUp && props.caughtUp.properties && props.caughtUp.properties.added;
  const addedProp = added && added.items && added.items.properties && added.items.properties.property;
  if (!addedProp || addedProp.nullable !== true) wrong.push(`caughtUp.added's property is nullable too; got ${show(addedProp)}`);
  if (!/null for a dry run/.test(String(props.propertiesSet && props.propertiesSet.description))) wrong.push(`propertiesSet's description says "null for a dry run"; got ${show(props.propertiesSet && props.propertiesSet.description)}`);
  if (!/null for would-remove/.test(String(props.removal && props.removal.description))) wrong.push(`removal's description says "null for would-remove"; got ${show(props.removal && props.removal.description)}`);
  const paras = String(decl.description).split('\n\n');
  if (!(paras[1] && /dryRun: true/.test(paras[1]) && /would-remove/.test(paras[1]) && /elements\.stillHold/.test(paras[1]))) wrong.push(`the description's second paragraph says to call it with dryRun: true first, answering would-remove with removed and elements.stillHold; got ${show(paras[1]).slice(0, 300)}`);
  const header = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/remove-property.js'), 'utf8').split('*/')[0];
  if (!/tapestry-explorer-change\/0018/.test(header)) wrong.push('remove-property.js\'s header comment names ADR tapestry-explorer-change/0018');
  const ph = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/_properties.js'), 'utf8').split('*/')[0];
  const commitLine = ph.split('\n').find((l) => /commit\(tx, read, state, change\)/.test(l)) || '';
  if (!/dryRun/.test(ph.slice(ph.indexOf(commitLine), ph.indexOf(commitLine) + 400))) wrong.push(`_properties.js's header says commit, with dryRun, plans and checks and writes nothing; got ${show(commitLine)}`);
  assert(wrong.length === 0, `RD10 (${ADR} Decisions 1 and 2, Implementation notes): ${wrong.join('; ')}`);
});

test('RD11: the catalog\'s §2 row and the CLI skill\'s Remove section say what remove-property\'s dry run does', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const row = lines.find((l) => l.startsWith('| `remove-property` |')) || '';
  const wrong = [];
  for (const word of ['`dryRun?`', '`would-remove`', 'tapestry-explorer-change/0018']) if (!row.includes(word)) wrong.push(`remove-property's §2 row names ${word}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  const remove = (skill.split('\n## Remove')[1] || '').split('\n## ')[0];
  const bullet = remove.split('\n').find((l) => /`graph remove-property`/.test(l)) || '';
  if (!/dryRun/.test(bullet)) wrong.push(`the Remove section's remove-property line says what its dry run answers; got ${show(bullet)}`);
  if (!/^Each delete takes `dryRun`/m.test(remove)) wrong.push('the section still says each delete takes dryRun');
  assert(wrong.length === 0, `RD11 (${ADR} Implementation notes, Server): ${wrong.join('; ')}; the row reads ${show(row).slice(0, 300)}`);
});

test('RD12: the command takes --dryRun true, and its answer is the route\'s', async () => {
  const { file, key } = await setup('remove-property-cli-');
  const before = S.readState(file);
  const a = P.runOn(file, [rem('route', 'owner', { property: key.address, dryRun: true })], [{ id: 'cli', argv: ['graph', 'remove-property', '--property', key.address, '--dryRun', 'true'] }]);
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const out = JSON.parse(c.stdout);
  const data = out.data || out;
  const route = a.req('route');
  assert(route.status === 200, `the route answers; got ${route.status} ${show(route.body).slice(0, 300)}`);
  assert(data.outcome === 'would-remove' && data.change === null && show(keysOf(data.removed)) === show(keysOf(route.body.data.removed)), `the command answers would-remove, as the route; got ${show(data).slice(0, 300)}`);
  const after = S.readState(file);
  assert(P.same(P.graphOf(after), P.graphOf(before)), 'and nothing changed');
});

// ── the node a refusal names (Decision 3) ──

test('RN1: not-own-node from add-property, update-property and remove-property carries node: its tapestryKey, field name and author', async () => {
  const { a, ctx } = await dry();
  const want = { tapestryKey: ctx.extra.theirName, name: 'name', author: P.OTHER };
  const wrong = [];
  for (const id of ['add-not-own', 'upd-not-own', 'real-not-own', 'dry-not-own']) {
    const x = a.req(id);
    if (x.status !== 409 || x.body.code !== 'not-own-node') { wrong.push(`${id} is refused 409 not-own-node; got ${x.status} ${show(x.body).slice(0, 200)}`); continue; }
    if (show(x.body.node) !== show(want)) wrong.push(`${id}'s refusal carries node ${show(want)}; got ${show(x.body.node)}`);
    if (typeof x.body.error !== 'string' || !x.body.error.includes('Nothing changed.')) wrong.push(`${id}'s message is unchanged; got ${show(x.body.error)}`);
  }
  assert(wrong.length === 0, `RN1 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

test('RN2: marked-field from update-property and remove-property, with dryRun too, carries node: the field\'s tapestryKey and name, author null', async () => {
  const { a, key } = await dry();
  const want = { tapestryKey: key.wattage, name: 'wattage', author: null };
  const wrong = [];
  for (const id of ['upd-marked', 'real-marked', 'dry-marked']) {
    const x = a.req(id);
    if (x.status !== 409 || x.body.code !== 'marked-field') { wrong.push(`${id} is refused 409 marked-field; got ${x.status} ${show(x.body).slice(0, 200)}`); continue; }
    if (show(x.body.node) !== show(want)) wrong.push(`${id}'s refusal carries node ${show(want)}; got ${show(x.body.node)}`);
    if (!/unmark-field/.test(String(x.body.error))) wrong.push(`${id}'s message still names graph unmark-field; got ${show(x.body.error)}`);
  }
  assert(wrong.length === 0, `RN2 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

test('RN3: Refusal keeps node only as { tapestryKey, name, author }, and drops a node with no string tapestryKey', () => {
  const { refusal } = require(path.join(ROOT, 'src/operations/refusal.js'));
  const wrong = [];
  const kept = refusal('not-own-node', 'm', { node: { tapestryKey: 'tk-a', name: 'breed', author: 'ab'.repeat(32), extra: 1, error: 'x' } }).extra.node;
  if (show(kept) !== show({ tapestryKey: 'tk-a', name: 'breed', author: 'ab'.repeat(32) })) wrong.push(`a node is kept as its three fields alone; got ${show(kept)}`);
  const bare = refusal('marked-field', 'm', { node: { tapestryKey: 'tk-b' } }).extra.node;
  if (show(bare) !== show({ tapestryKey: 'tk-b', name: null, author: null })) wrong.push(`name and author missing are null; got ${show(bare)}`);
  const odd = refusal('marked-field', 'm', { node: { tapestryKey: 'tk-c', name: 7, author: {} } }).extra.node;
  if (show(odd) !== show({ tapestryKey: 'tk-c', name: null, author: null })) wrong.push(`a name or author that is not a string is null; got ${show(odd)}`);
  for (const [what, node] of [['no tapestryKey', { name: 'x' }], ['a key that is not a string', { tapestryKey: 5 }], ['a string', 'tk-d'], ['a list', [{ tapestryKey: 'tk-e' }]], ['null', null]]) {
    const e = refusal('marked-field', 'm', { node }).extra;
    if ('node' in e) wrong.push(`a node with ${what} is dropped; got ${show(e.node)}`);
  }
  const header = fs.readFileSync(path.join(ROOT, 'src/operations/refusal.js'), 'utf8').split('*/')[0];
  if (!/`node`/.test(header)) wrong.push('refusal.js\'s header comment lists `node`');
  assert(wrong.length === 0, `RN3 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

test('RN4: /docs documents node on a refusal', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths['/api/tapestry/graph/remove-property'];
    const r = p && p.post && p.post.responses && p.post.responses['409'];
    const s = r && r.content && r.content['application/json'] && r.content['application/json'].schema;
    process.stdout.write('RESULT:' + JSON.stringify(s ? s.properties.node || null : 'no 409 schema'));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('remove-property-docs-node-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const node = line ? JSON.parse(line) : null;
  assert(node && typeof node === 'object' && node.type === 'object' && node.properties && ['tapestryKey', 'name', 'author'].every((k) => k in node.properties),
    `the refusal schema documents node: an object with tapestryKey, name and author (${ADR} Decision 3: REFUSAL_SCHEMA.node); got ${line} ${(child.stderr || '').slice(-300)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
