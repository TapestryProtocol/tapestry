'use strict';
/**
 * A parent's JSON holds the full definitions of the properties under it. Found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0138-a-parent-property-holds-its-properties-definitions.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.test-plan.md
 *
 * Stack-free: the graph a firmware install makes, and a real Tapestry LMDB in a temporary folder
 * (test/helpers/wordPropertyFixtures.js), changed by the real operations. No Neo4j, relay, network or instance.
 *
 * The scene (scene(), below): breed, with the elements Sable and Rex; and ferret, with breed (enumerated from breed),
 * coat, an object, which holds colour and under, an object, which holds length; and the element Fido. outlined() is the
 * same with every parent's list cut to types, as an operation left it before this story.
 *
 *   PD1  [AC1, AC2] after each property write, every parent at every depth holds what the JSON Schema holds
 *   PD2  [AC3] a new concept and a promoted element hold them from the start
 *   PD3  [AC4] one change deep in the tree shows in every node above it, in one change entry; a write that fails
 *        partway, and one that is refused, change nothing
 *   PD4  [AC5] what a field held before is nowhere above it: changed, given a format, unlinked, taken out
 *   PD5  [AC5, Decision 4] a rename brings the copies along, words written by hand included
 *   PD6  [Decision 4] a rename with another author's property, one in the older shape, and a tangled tree
 *   PD7  [AC6] the piece, the JSON Schema and what fits it are the same; a parent's copy decides nothing
 *   PD8  [AC7] describe-concept names each parent that is behind, with its fields, and changes nothing
 *   PD9  [AC8] align-properties brings a concept in line: the schema the same, recorded, nothing signed; again, unchanged
 *   PD10 [Decision 7] any property write brings the rest along and says so; one on a concept in line doesn't
 *   PD11 [AC9] align-properties refuses what the other property writes refuse, and changes nothing
 *   PD12 [Decision 6] its declaration, and the documents
 *   PD13 [Amendment 2] another author's object property whose copy is behind stops no write, and stays as it is
 *   PD14 [Amendment 2] a write that would change more than that copy is refused, as is one that adds, takes out or changes
 *        the type of a field right under it
 *   PD15 [Amendment 2] a rename leaves another author's object property as it is
 *   PD16 [Amendment 2] another order, and fields left where none are under the property, are behind
 *   PD17 [Amendment 2] align-properties declares the format refusals
 *   PD18 [Decision 6] align-properties takes the header's lock first
 *   PD19 [Amendment 2] nor does one stop a write when the tree right under it is behind a schema its list agrees with
 *   PD20 [Amendments 1 and 2] a field with no node isn't reported here, and a rename keeps it
 *   PD21 [Amendment 2] a rename follows the schema's order; an order wrong further down counts; a foreign node's tags do
 *   PD22 [Decision 5] describe-concept promises align-properties only where it would be taken
 *   PD23 [Amendment 2] a field with no node further down isn't reported either, and a rename never adds one to a copy
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const CG = require('../../helpers/cypherGraphFake');

const { ROOT, TA, assert, show } = S;
const { post, get } = W;
const { test, run } = S.makeSuite('operations: a parent holds its properties\' full definitions (story graph-operations-first-slice #138)');
const ADR = 'ADR graph-operations-first-slice/0138';
const quick = { real: false };
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (state) => W.graphOf(state, { stamps: false });
const propertyOf = (state, key) => W.jsonOf(state, key).property;
const listOf = (state, key) => propertyOf(state, key).properties;
const sectionOf = (state, nodes) => Object.values(W.jsonOf(state, nodes.jsonSchema).jsonSchema.properties)[0];
const jsonTag = (state, key) => W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode).find((n) => n.props.type === 'json');
function editJson(state, key, fn) { const t = jsonTag(state, key); const j = JSON.parse(t.props.value); fn(j); t.props.value = JSON.stringify(j); }
const ofKind = (x, kind) => ((x.change && x.change.changes) || []).filter((c) => c.change === kind);

/** Every parent of a concept's tree, the primary property first: [{ key, path, def }], def its definition in the JSON Schema. */
function parentsOf(state, nodes) {
  const out = [];
  const walk = (key, at, def) => {
    if (!isObject(def) || !isObject(def.properties)) return;
    out.push({ key, path: at, def });
    const kids = W.childrenOf(state, key);
    for (const [f, d] of Object.entries(def.properties)) if (kids[f]) walk(kids[f], [...at, f], d);
  };
  walk(nodes.primaryProperty, [], sectionOf(state, nodes));
  return out;
}
/** Each parent's list is what the JSON Schema holds there, in its order, and its piece keeps an empty one. */
function holds(what, state, nodes, count = null) {
  const parents = parentsOf(state, nodes);
  if (count !== null) assert(parents.length === count, `${what}: the setup: ${count} parents; got ${show(parents.map((p) => p.path))}`);
  for (const { key, path: at, def } of parents) {
    const p = propertyOf(state, key);
    const where = at.join('.') || 'the primary property';
    assert(W.same(p.properties, def.properties) && show(Object.keys(p.properties)) === show(Object.keys(def.properties)), `${what} (${ADR} Decision 1): ${where} holds each field's full definition, ${show(def.properties)}; got ${show(p.properties)}`);
    assert(show(p.schema.properties) === '{}', `${what} (${ADR} Decision 1): ${where} keeps an empty properties in its own piece; got ${show(p.schema.properties)}`);
  }
}

const scene = once(async () => {
  const where = W.start({ label: 'parents-' });
  const a = W.run(where, [post('breed', 'create-concept', { name: 'breed' }), post('ferret', 'create-concept', { name: 'ferret' })], quick);
  const breed = a.data('breed').concept.nodes;
  const ferret = a.data('ferret').concept.nodes;
  const add = (id, body) => post(id, 'add-property', { concept: ferret.conceptHeader, ...body });
  const b = W.run(where, [
    add('breed', { name: 'breed', type: 'string', description: 'The breed of this ferret', schema: { title: 'Ferret Breed', 'x-tapestry': { note: 'kept' } } }),
    add('coat', { name: 'coat', type: 'object', description: 'Its coat' }),
    post('Sable', 'create-element', { concept: breed.conceptHeader, name: 'Sable' }), post('Rex', 'create-element', { concept: breed.conceptHeader, name: 'Rex' }),
  ], quick);
  const f = { breed: b.data('breed').property.property, coat: b.data('coat').property.property };
  const c = W.run(where, [
    add('colour', { parent: f.coat, name: 'colour', type: 'string', schema: { enum: ['red', 'black'] } }), add('under', { parent: f.coat, name: 'under', type: 'object' }),
    post('link', 'enumerate', { property: f.breed, source: breed.conceptHeader }),
  ], quick);
  f.colour = c.data('colour').property.property;
  f.under = c.data('under').property.property;
  c.data('link');
  const d = W.run(where, [
    add('length', { parent: f.under, name: 'length', type: 'number', required: true, description: 'In millimetres', schema: { minimum: 0 } }),
    post('Fido', 'create-element', { concept: ferret.conceptHeader, name: 'Fido', fields: { breed: `tapestry:${b.data('Rex').element.tapestryKey}` } }),
  ]);
  f.length = d.data('length').property.property;
  return { where, breed, ferret, f, rex: b.data('Rex').element.tapestryKey, fido: d.data('Fido').element.tapestryKey, state: W.stateOf(where) };
});
const from = async (label, more = {}) => W.start({ from: (await scene()).where, label: `parents-${label}-`, ...more });
/** Each list cut to { type }, as before this story. */
function outline(state, nodes) {
  for (const { key } of parentsOf(state, nodes)) editJson(state, key, (j) => { j.property.properties = Object.fromEntries(Object.entries(j.property.properties).map(([k, v]) => [k, { type: Array.isArray(v.type) ? v.type[0] : v.type }])); });
}
const outlined = async (label) => { const s = await scene(); return from(label, { edit: (state) => outline(state, s.ferret) }); };

test('PD1 [AC1, AC2]: after each property write, every parent at every depth holds what the JSON Schema holds', async () => {
  const s = await scene();
  holds('PD1 add-property and enumerate', s.state, s.ferret, 3);
  assert(listOf(s.state, s.ferret.primaryProperty).coat.properties.under.properties.length.minimum === 0, 'PD1: the setup: length is three levels under the primary property');
  const w = await from('writes');
  const doc = W.copy(W.jsonOf(s.state, s.ferret.jsonSchema).jsonSchema);
  const section = Object.values(doc.properties)[0];
  section.properties.coat.properties.shine = { type: ['string', 'null'], description: 'How it shines' };
  section.properties.tail = { type: 'object', properties: { curl: { type: 'boolean' } }, required: ['curl'] };
  for (const [id, op, body] of [
    ['update-property', 'update-property', { property: s.f.length, description: 'In centimetres', schema: { maximum: 90 } }],
    ['a format', 'enumerate', { property: s.f.breed, source: s.breed.conceptHeader, format: 'breed.slug' }],
    ['unenumerate', 'unenumerate', { property: s.f.breed }],
    ['remove-property', 'remove-property', { property: s.f.colour }],
    ['set-schema', 'set-schema', { concept: s.ferret.conceptHeader, schema: doc }],
  ]) {
    // Fido's breed names Rex by its key, which a format would make a misfit; the write reports it and goes on.
    const r = W.run(w, [post(id, op, body)], quick);
    r.data(id);
    holds(`PD1 ${id}`, r.state(), s.ferret);
  }
  const end = W.stateOf(w);
  const top = listOf(end, s.ferret.primaryProperty);
  assert(show(top.coat.properties.shine.type) === show(['string', 'null']) && top.tail.properties.curl.type === 'boolean', `PD1: a list of types stays a list, and what set-schema added is there; got ${show(top)}`);
});

test('PD2 [AC3]: a new concept, and an element promoted to one, hold the full definitions from the start', async () => {
  const s = await scene();
  const w = await from('new');
  const r = W.run(w, [post('new', 'create-concept', { name: 'kettle' }), post('up', 'promote-to-concept', { node: s.rex })], quick);
  for (const id of ['new', 'up']) {
    const { nodes } = r.data(id).concept;
    holds(`PD2 ${id}`, r.state(), nodes, 1);
    assert(typeof listOf(r.state(), nodes.primaryProperty).name.description === 'string', `PD2 ${id}: name has its description; got ${show(listOf(r.state(), nodes.primaryProperty))}`);
  }
});

test('PD3 [AC4]: one deep change shows in every node above it, together; one that fails or is refused changes nothing', async () => {
  const s = await scene();
  const w = await from('deep');
  const change = { property: s.f.length, description: 'As long as a finger' };
  const r = W.run(w, [post('u', 'update-property', change)]);
  const x = r.data('u');
  const said = (state) => [propertyOf(state, s.f.length).schema, listOf(state, s.f.under).length, listOf(state, s.f.coat).under.properties.length, listOf(state, s.ferret.primaryProperty).coat.properties.under.properties.length,
    sectionOf(state, s.ferret).properties.coat.properties.under.properties.length].map((d) => d.description);
  assert(show(said(r.state())) === show(Array(5).fill(change.description)), `PD3 (${ADR} Decision 1): the property, the three above it and the JSON Schema say the same; got ${show(said(r.state()))}`);
  assert(show(ofKind(x, 'property-changed').map((c) => c.path)) === show([['coat', 'under', 'length']]), `PD3: one property changed, in one entry; got ${show(x.change)}`);
  assert(x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === '[]', `PD3: and the stored JSON of each node follows; got ${show(x.cacheNotRebuilt)}`);
  for (const key of [s.f.length, s.f.under, s.f.coat, s.ferret.primaryProperty]) assert(r.puts.includes(key), `PD3: ${W.nameOf(r.state(), key)} is stored again; got ${show(r.puts)}`);

  // The database refuses the write of the primary property's tag: nothing of the change stays.
  const broken = await from('broken', { edit: () => {} });
  const state = W.stateOf(broken);
  const was = text(state);
  CG.writeState(broken.file, { ...state, log: [], failures: { failWrite: [{ match: jsonTag(state, s.ferret.primaryProperty).props.tapestryKey, message: 'the primary property could not be written' }] } });
  const f = W.run(broken, [post('u', 'update-property', change)], quick);
  assert(f.req('u').status >= 400, `PD3: the path under test ran: the write failed; got ${f.req('u').status}`);
  assert(text(f.state()) === was, 'PD3: a write that fails at the primary property leaves every node as it was');
  const no = W.run(await from('refused'), [post('u', 'update-property', { property: s.f.under, type: 'string' })], quick);
  no.refused('u', 409, 'has-properties');
  assert(text(no.state()) === text(s.state), 'PD3: a refused write changes nothing');
});

test('PD4 [AC5]: what a field held before is nowhere above it', async () => {
  const s = await scene();
  const above = (state) => show([s.ferret.primaryProperty, s.f.coat, s.f.under].map((k) => propertyOf(state, k)));
  for (const [id, op, body, old, now] of [
    ['changed', 'update-property', { property: s.f.length, description: 'In inches' }, 'In millimetres', 'In inches'],
    ['a keyword taken out', 'update-property', { property: s.f.colour, schema: { enum: null } }, '"black"', null],
    ['taken out', 'remove-property', { property: s.f.colour }, '"colour"', null],
    ['given a format', 'enumerate', { property: s.f.breed, source: s.breed.conceptHeader, format: 'breed.slug' }, null, '"valuesFrom":"breed.slug"'],
  ]) {
    assert(old === null || above(s.state).includes(old), `PD4 ${id}: the setup: a node above holds ${old}; got ${above(s.state)}`);
    const w = await from('old');
    const r = W.run(w, [post('x', op, body)], quick);
    r.data('x');
    const got = above(r.state());
    assert((old === null || !got.includes(old)) && (now === null || got.includes(now)), `PD4 ${id}: nothing above it holds ${old}, and ${now} is there; got ${got}`);
    if (id === 'given a format') {
      const u = W.run(w, [post('u', 'unenumerate', { property: s.f.breed })], quick);
      u.data('u');
      assert(!above(u.state()).includes('valuesFrom') && above(u.state()).includes('"note":"kept"'), `PD4 unlinked: the format is gone from the nodes above, the rest of x-tapestry stays; got ${above(u.state())}`);
    }
  }
});

test('PD5 [AC5, Decision 4]: a rename brings the copies along, words written by hand included', async () => {
  const s = await scene();
  const w = await from('rename');
  const mine = 'My own words about the ferret';
  const kids = W.childrenOf(s.state, s.ferret.primaryProperty);
  const r = W.run(w, [post('mine', 'update-property', { property: kids.name, description: mine }), post('n', 'update-concept', { concept: s.ferret.conceptHeader, name: 'polecat', plural: 'polecats' })]);
  r.data('mine');
  const x = r.data('n');
  assert(x.outcome === 'updated', `PD5: the path under test ran; got ${show(x).slice(0, 200)}`);
  holds('PD5', r.state(), s.ferret, 3);
  const top = listOf(r.state(), s.ferret.primaryProperty);
  assert(top.name.description === mine && /polecat/.test(top.slug.description), `PD5 (${ADR} Decision 4): the hand-written words stay, and the default ones follow; got ${show(top)}`);
  assert(!ofKind(x, 'property-changed').some((c) => c.node === s.f.coat || c.node === s.f.under), `PD5 (${ADR} Decision 4): a node whose copy alone changed isn't listed; got ${show(x.change.changes)}`);
  assert(show(x.cacheNotRebuilt) === '[]' && ofKind(x, 'definitions-aligned').length === 0, `PD5: the stored JSON follows, and nothing was behind before; got ${show([x.cacheNotRebuilt, x.change])}`);

  // A concept from before this story: the rename brings every parent in line, stores each again and names them.
  const old = W.run(await outlined('rename-old'), [post('n', 'update-concept', { concept: s.ferret.conceptHeader, name: 'polecat', plural: 'polecats' })]);
  const y = old.data('n');
  holds('PD5 a concept that was behind', old.state(), s.ferret, 3);
  const all = [s.ferret.primaryProperty, s.f.coat, s.f.under];
  assert(all.every((k) => old.puts.includes(k)) && show(y.cacheNotRebuilt) === '[]', `PD5: each parent's stored JSON follows; got ${show(old.puts)}`);
  const c = ofKind(y, 'definitions-aligned');
  assert(c.length === 1 && show(c[0].nodes) === show(all), `PD5 (${ADR} Amendment 1): and they are named in the change entry; got ${show(y.change.changes)}`);
});

test("PD6 [Decision 4]: a rename with another author's property, one in the older shape, and a tangled tree", async () => {
  const s = await scene();
  const kids = W.childrenOf(s.state, s.ferret.primaryProperty);
  const rename = post('n', 'update-concept', { concept: s.ferret.conceptHeader, name: 'polecat', plural: 'polecats' });
  const theirs = W.run(await from('theirs', { edit: (st) => { W.nodeByKey(st, kids.slug).props.pubkey = 'e'.repeat(64); } }), [rename], quick);
  theirs.data('n');
  const t = theirs.state();
  assert(W.same(listOf(t, s.ferret.primaryProperty).slug, propertyOf(t, kids.slug).schema) && /ferret/.test(propertyOf(t, kids.slug).schema.description), `PD6 (${ADR} Decision 4): another author's node stays, and the copy above says what it says; got ${show(listOf(t, s.ferret.primaryProperty).slug)}`);
  const older = W.run(await from('older', { edit: (st) => editJson(st, kids.slug, (j) => { delete j.property.schema; }) }), [rename], quick);
  older.data('n');
  const o = listOf(older.state(), s.ferret.primaryProperty);
  assert(show(o.slug) === show({ type: 'string' }) && /polecat/.test(o.description.description), `PD6 (${ADR} Decision 1): one in the older shape is listed by its type, the others in full; got ${show(o)}`);
  const tangled = await from('tangled', { edit: (st) => {
    const eid = (k) => W.nodeByKey(st, k).eid;
    st.rels.push({ ...st.rels.find((q) => q.type === 'IS_A_PROPERTY_OF'), eid: 'parents-tangle', from: eid(kids.slug), to: eid(s.f.coat) });
  } });
  const was = listOf(W.stateOf(tangled), s.ferret.primaryProperty);
  const r = W.run(tangled, [rename], quick);
  r.data('n');
  assert(show(listOf(r.state(), s.ferret.primaryProperty)) === show(was), `PD6 (${ADR} Decision 4): a tangled tree's lists stay; got ${show(listOf(r.state(), s.ferret.primaryProperty))}`);
});

test("PD7 [AC6, Decision 2]: the JSON Schema and what fits it are the same, and a parent's copy decides nothing", async () => {
  const s = await scene();
  const w = await from('same', { edit: (st) => editJson(st, s.ferret.primaryProperty, (j) => { j.property.properties.breed = { type: 'number', description: 'A lie' }; j.property.properties.ghost = { type: 'string' }; }) });
  const was = W.stateOf(w);
  const ask = (n) => [get(`d${n}`, 'describe-concept', { concept: s.ferret.conceptHeader }), get(`m${n}`, 'list-misfits', { concept: s.ferret.conceptHeader })];
  const r = W.run(w, [...ask(0), post('a', 'align-properties', { concept: s.ferret.conceptHeader }), ...ask(1)], quick);
  r.data('a');
  assert(jsonTag(r.state(), s.ferret.jsonSchema).props.value === jsonTag(was, s.ferret.jsonSchema).props.value, 'PD7: the JSON Schema is the same, to the letter');
  assert(show(r.data('d0').schema) === show(r.data('d1').schema) && show(r.data('d0').properties) === show(r.data('d1').properties), 'PD7: and it and the properties read the same');
  assert(show(r.data('m0')) === show(r.data('m1')) && r.data('m0').judged === 1, `PD7: and Fido fits as it did; got ${show(r.data('m0'))} then ${show(r.data('m1'))}`);
  holds(`PD7: what was written into the primary property's copy is gone`, r.state(), s.ferret, 3);
});

test('PD8 [AC7]: describe-concept names each parent that is behind, with its fields, and changes nothing', async () => {
  const s = await scene();
  const behind = (x) => x.problems.filter((p) => p.code === 'definitions-behind');
  const w = await outlined('behind');
  const was = text(W.stateOf(w));
  const r = W.run(w, [get('d', 'describe-concept', { concept: s.ferret.conceptHeader })], quick);
  const d = r.data('d');
  const all = behind(d).map((p) => p.message).join(' ');
  assert(behind(d).length >= 1, `PD8 (${ADR} Decision 5): definitions-behind is among its problems; got ${show(d.problems)}`);
  for (const f of ['breed', 'coat', 'colour', 'under', 'length']) assert(all.includes(f), `PD8: it names ${f}, whose definition a parent lacks; got ${all}`);
  assert(/align-properties/.test(all), `PD8: and it says what brings it in line; got ${all}`);
  assert(d.treeInLine === true, `PD8 (${ADR} Decision 5): treeInLine keeps its meaning; got ${show(d.treeInLine)}`);
  assert(text(r.state()) === was, 'PD8: asking changes nothing');
  const one = await from('one', { edit: (st) => editJson(st, s.f.coat, (j) => { j.property.properties.colour = { type: 'string' }; }) });
  const o = behind(W.run(one, [get('d', 'describe-concept', { concept: s.ferret.conceptHeader })], quick).data('d'));
  assert(o.length === 1 && /colour/.test(o[0].message) && !/breed|length/.test(o[0].message), `PD8: only what differs is named; got ${show(o)}`);
  // Another author's concept is read as well; and one in line has no such problem.
  const theirs = await from('theirs-behind', { edit: (st) => { outline(st, s.ferret); const h = W.nodeByKey(st, s.ferret.conceptHeader); h.props.pubkey = 'e'.repeat(64); } });
  const t = W.run(theirs, [get('d', 'describe-concept', { concept: s.ferret.conceptHeader }), get('b', 'describe-concept', { concept: s.breed.conceptHeader })], quick);
  assert(behind(t.data('d')).length >= 1 && !/align-properties/.test(behind(t.data('d'))[0].message), `PD8 [AC9]: another author's concept is reported, with no operation to change it; got ${show(t.data('d').problems)}`);
  assert(show(t.data('b').problems) === '[]', `PD8: a concept in line has no problem; got ${show(t.data('b').problems)}`);
});

test('PD9 [AC8]: align-properties brings a concept in line, recorded, with nothing signed; again changes nothing', async () => {
  const s = await scene();
  const w = await outlined('align');
  const was = W.stateOf(w);
  const r = W.run(w, [post('a', 'align-properties', { concept: s.ferret.conceptHeader }), get('d', 'describe-concept', { concept: s.ferret.conceptHeader })], { spy: true });
  const x = r.data('a');
  assert(x.outcome === 'aligned', `PD9 (${ADR} Decision 6): aligned; got ${show(x).slice(0, 300)}`);
  holds('PD9', r.state(), s.ferret, 3);
  assert(show(r.data('d').problems) === '[]', `PD9: nothing is wrong after it; got ${show(r.data('d').problems)}`);
  assert(show(x.aligned.map((a) => [a.node, a.fields])) === show([[s.ferret.primaryProperty, ['name', 'slug', 'description', 'breed', 'coat']], [s.f.coat, ['colour', 'under']], [s.f.under, ['length']]]), `PD9 (${ADR} Decision 6): each node brought in line, with its fields; got ${show(x.aligned)}`);
  const c = ofKind(x, 'definitions-aligned');
  assert(c.length === 1 && c[0].concept === s.ferret.conceptHeader && show(c[0].nodes) === show([s.ferret.primaryProperty, s.f.coat, s.f.under]) && x.change.changes.length === 1, `PD9 (${ADR} Decision 7): one definitions-aligned names the concept and the nodes; got ${show(x.change)}`);
  assert(jsonTag(r.state(), s.ferret.jsonSchema).props.value === jsonTag(was, s.ferret.jsonSchema).props.value, 'PD9: the JSON Schema is the same');
  assert(show(r.a ? r.a.spy : r.spy) === '[]', `PD9: nothing signs, publishes or reads a key; got ${show(r.spy)}`);
  assert(x.cacheOutOfDate === false && [s.ferret.primaryProperty, s.f.coat, s.f.under].every((k) => r.puts.includes(k)), `PD9: their stored JSON follows; got ${show([x.cacheNotRebuilt, r.puts])}`);
  const at = text(r.state());
  const again = W.run(w, [post('a', 'align-properties', { concept: s.ferret.conceptHeader })]);
  const y = again.data('a');
  assert(y.outcome === 'unchanged' && y.change === null && show(y.aligned) === '[]' && text(again.state()) === at, `PD9: again changes nothing; got ${show(y).slice(0, 300)}`);
});

test('PD10 [Decision 7]: any property write brings the rest along and records it; one on a concept in line does not', async () => {
  const s = await scene();
  const change = post('u', 'update-property', { property: s.f.breed, description: 'Which breed' });
  const r = W.run(await outlined('along'), [change], quick);
  holds('PD10', r.state(), s.ferret, 3);
  const c = ofKind(r.data('u'), 'definitions-aligned');
  assert(c.length === 1 && show(c[0].nodes) === show([s.ferret.primaryProperty, s.f.coat, s.f.under]), `PD10: the nodes that were behind are named; got ${show(r.data('u').change)}`);
  const plain = W.run(await from('in-line'), [change], quick).data('u');
  assert(ofKind(plain, 'definitions-aligned').length === 0 && ofKind(plain, 'property-changed').length === 1, `PD10: a copy that changes with the write's own change isn't named; got ${show(plain.change)}`);
});

test('PD11 [AC9]: align-properties refuses what the other property writes refuse, and changes nothing', async () => {
  const s = await scene();
  const word = W.nodeByKey(s.state, W.fresh().keys.word).props.tapestryKey;
  const ask = (id, concept, caller) => post(id, 'align-properties', { concept }, caller);
  const on = W.run(await outlined('locked'), [ask('firmware', word), ask('unknown', '00000000-0000-4000-8000-000000000000'), ask('visitor', s.ferret.conceptHeader, 'visitor'), ask('stranger', s.ferret.conceptHeader, 'stranger')], { ...quick, safety: 'on' });
  on.refused('firmware', 409, 'firmware-concept');
  on.refused('unknown', 404, 'unknown-concept');
  assert(on.req('visitor').status === 401 && on.req('stranger').status === 403, `PD11: 401 and 403; got ${on.req('visitor').status} ${on.req('stranger').status}`);
  const theirs = await from('theirs-align', { edit: (st) => { outline(st, s.ferret); W.nodeByKey(st, s.ferret.conceptHeader).props.pubkey = 'e'.repeat(64); } });
  const was = text(W.stateOf(theirs));
  const t = W.run(theirs, [ask('a', s.ferret.conceptHeader)], quick);
  t.refused('a', 409, 'not-own-concept');
  assert(text(t.state()) === was, 'PD11: and their concept is as it was');
});

const theirsIs = (key) => (st) => { W.nodeByKey(st, key).props.pubkey = 'e'.repeat(64); };
const behindIn = (x) => x.problems.filter((p) => p.code === 'definitions-behind').map((p) => p.message);

test("PD13 [AC9; Amendment 2]: another author's object property whose copy is behind stops no write, and stays as it is", async () => {
  const s = await scene();
  const c = s.ferret.conceptHeader;
  const older = (label) => from(label, { edit: (st) => { outline(st, s.ferret); theirsIs(s.f.coat)(st); } });
  const coatIn = (state) => jsonTag(state, s.f.coat).props.value;
  const was = coatIn(W.stateOf(await older('theirs-was')));
  for (const [what, call, outcome] of [
    ['a change elsewhere', post('x', 'update-property', { property: s.f.breed, description: 'Which breed' }), 'updated'],
    ['a new field elsewhere', post('x', 'add-property', { concept: c, name: 'age', type: 'integer' }), 'added'],
    ['the description of a field under it', post('x', 'update-property', { property: s.f.colour, description: 'Its shade' }), 'updated'],
    ['align-properties', post('x', 'align-properties', { concept: c }), 'aligned'],
  ]) {
    const r = W.run(await older('theirs-parent'), [call, get('d', 'describe-concept', { concept: c }), post('again', 'align-properties', { concept: c })], quick);
    const x = r.data('x');
    assert(x.outcome === outcome, `PD13: ${what} goes through; got ${show(x).slice(0, 300)}`);
    const st = r.state();
    assert(coatIn(st) === was, `PD13: ${what} leaves coat, another author's, as it was; got ${coatIn(st)}`);
    const def = sectionOf(st, s.ferret).properties;
    assert(show(listOf(st, s.ferret.primaryProperty)) === show(def) && show(listOf(st, s.f.under)) === show(def.coat.properties.under.properties), `PD13: ${what} leaves the others right; got ${show(listOf(st, s.ferret.primaryProperty))}`);
    assert(!ofKind(x, 'definitions-aligned').some((e) => e.nodes.includes(s.f.coat)), `PD13: and doesn't name coat as brought in line; got ${show(x.change)}`);
    const said = behindIn(r.data('d'));
    assert(said.length === 1 && said[0].includes(s.f.coat) && /another author/.test(said[0]) && !/align-properties|next property write/.test(said[0]), `PD13: describe-concept says that coat stays behind, and promises nothing; got ${show(said)}`);
    assert(r.data('again').outcome === 'unchanged' && r.data('again').change === null, `PD13: align-properties then has nothing to do; got ${show(r.data('again')).slice(0, 300)}`);
  }
});

test("PD14 [AC9; Amendment 2]: a write that would change more than the copy in another author's object property is refused", async () => {
  const s = await scene();
  for (const older of [true, false]) {
    const w = await from('theirs-refused', { edit: (st) => { if (older) outline(st, s.ferret); theirsIs(s.f.coat)(st); } });
    const was = text(W.stateOf(w));
    const r = W.run(w, [
      post('own', 'update-property', { property: s.f.coat, description: 'Another coat' }),
      post('add', 'add-property', { concept: s.ferret.conceptHeader, parent: s.f.coat, name: 'sheen', type: 'string' }),
      post('remove', 'remove-property', { property: s.f.colour }),
      post('type', 'update-property', { property: s.f.colour, type: 'integer', schema: { enum: null } }),
      post('required', 'update-property', { property: s.f.colour, required: true }),
    ], quick);
    for (const id of ['own', 'add', 'remove', 'type', 'required']) r.refused(id, 409, 'not-own-node');
    assert(text(r.state()) === was, 'PD14: and nothing changed');
  }
});

test("PD15 [Decision 4; Amendment 2]: a rename leaves another author's object property as it is", async () => {
  const s = await scene();
  const w = await from('theirs-rename', { edit: (st) => { outline(st, s.ferret); theirsIs(s.f.coat)(st); } });
  const was = jsonTag(W.stateOf(w), s.f.coat).props.value;
  const r = W.run(w, [post('n', 'update-concept', { concept: s.ferret.conceptHeader, name: 'polecat', plural: 'polecats' })], quick);
  const x = r.data('n');
  assert(jsonTag(r.state(), s.f.coat).props.value === was, `PD15: coat is as it was; got ${jsonTag(r.state(), s.f.coat).props.value}`);
  const c = ofKind(x, 'definitions-aligned');
  assert(c.length === 1 && show(c[0].nodes) === show([s.ferret.primaryProperty, s.f.under]), `PD15: the others are brought in line, and named; got ${show(c)}`);
});

test("PD16 [Amendment 2]: a list in another order, and one with fields left on a property with none under it, are behind", async () => {
  const s = await scene();
  const c = s.ferret.conceptHeader;
  const turned = (st) => editJson(st, s.f.coat, (j) => { j.property.properties = Object.fromEntries(Object.entries(j.property.properties).reverse()); });
  const left = (st) => editJson(st, s.f.breed, (j) => { j.property.properties = { ghost: { type: 'string' } }; });
  for (const [what, edit, key, fields] of [['another order', turned, s.f.coat, ['colour', 'under']], ['a leftover', left, s.f.breed, ['ghost']]]) {
    const w = await from('odd-list', { edit });
    const r = W.run(w, [get('d', 'describe-concept', { concept: c }), post('a', 'align-properties', { concept: c }), get('e', 'describe-concept', { concept: c }), post('b', 'align-properties', { concept: c })], quick);
    const said = behindIn(r.data('d'));
    assert(said.length === 1 && said[0].includes(key) && fields.every((f) => said[0].includes(f)), `PD16: ${what} is reported; got ${show(said)}`);
    const x = r.data('a');
    assert(x.outcome === 'aligned' && x.aligned.length === 1 && x.aligned[0].node === key && show(x.aligned[0].fields) === show(fields), `PD16: ${what} is brought in line, and named; got ${show(x.aligned)}`);
    assert(show(r.data('e').problems) === '[]' && r.data('b').outcome === 'unchanged' && r.data('b').change === null, `PD16: ${what}: then nothing is wrong, and again changes nothing; got ${show([r.data('e').problems, r.data('b').change])}`);
    holds(`PD16: ${what}`, r.state(), s.ferret, 3);
  }
  // A schema given with its fields in another order, beside a change: every list follows the schema's order.
  const doc = W.copy(W.jsonOf(s.state, s.ferret.jsonSchema).jsonSchema);
  const section = Object.values(doc.properties)[0];
  section.properties.coat.properties = Object.fromEntries(Object.entries(section.properties.coat.properties).reverse());
  section.properties.breed.description = 'Which breed';
  const r = W.run(await from('given-order'), [post('g', 'set-schema', { concept: c, schema: doc }), get('d', 'describe-concept', { concept: c })], quick);
  r.data('g');
  holds('PD16: a schema given in another order', r.state(), s.ferret, 3);
  assert(show(r.data('d').problems) === '[]', `PD16: and nothing is wrong after it; got ${show(r.data('d').problems)}`);
  // The order alone: the schema stays as it is, and so do the lists.
  section.properties.breed.description = 'The breed of this ferret';
  const o = W.run(await from('order-alone'), [post('g', 'set-schema', { concept: c, schema: doc })], quick);
  assert(o.data('g').outcome === 'unchanged' && o.data('g').change === null, `PD16: the order alone changes nothing; got ${show(o.data('g')).slice(0, 300)}`);
  holds('PD16: the order alone', o.state(), s.ferret, 3);
});

test("PD17 [Amendment 2]: align-properties refuses a schema that names a format its source can't give, and declares it", async () => {
  const s = await scene();
  const w = await from('format', { edit: (st) => editJson(st, s.ferret.jsonSchema, (j) => { Object.values(j.jsonSchema.properties)[0].properties.breed['x-tapestry'] = { valuesFrom: 'breed.nosuch' }; }) });
  const was = text(W.stateOf(w));
  const r = W.run(w, [post('a', 'align-properties', { concept: s.ferret.conceptHeader })], quick);
  r.refused('a', 409, 'format-in-use');
  assert(text(r.state()) === was, 'PD17: and nothing changed');
  const codes = require('../../../src/operations/catalog/graph/align-properties').refusals.map((x) => x.code);
  for (const f of require('../../../src/operations/formats').REFUSALS) assert(codes.includes(f.code), `PD17: it declares ${f.code}; got ${show(codes)}`);
});

test("PD18 [Decision 6]: align-properties takes the lock on the concept's header before it writes anything else", async () => {
  const s = await scene();
  const r = W.run(await outlined('lock'), [post('a', 'align-properties', { concept: s.ferret.conceptHeader })], quick);
  r.data('a');
  const writes = r.state().log.filter((l) => l.call === 'tx.run');
  const locks = writes.slice(0, 2);
  assert(locks.length === 2 && locks.every((l) => show(l).includes(s.ferret.conceptHeader)), `PD18: its first two statements that write set and clear the header's lock; got ${show(writes.slice(0, 3))}`);
});

/** Take a property node out by hand, its tags too. */
function drop(state, key) {
  const { eid } = W.nodeByKey(state, key);
  const gone = new Set([eid, ...state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === eid).map((r) => r.to)]);
  state.nodes = state.nodes.filter((n) => !gone.has(n.eid));
  state.rels = state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
}
const editSection = (st, nodes, fn) => editJson(st, nodes.jsonSchema, (j) => fn(Object.values(j.jsonSchema.properties)[0].properties));
const polecat = (s) => post('n', 'update-concept', { concept: s.ferret.conceptHeader, name: 'polecat', plural: 'polecats' });

test("PD19 [AC9; Amendment 2]: another author's object property stops no write when what is under it catches up to what it lists", async () => {
  const s = await scene();
  const c = s.ferret.conceptHeader;
  const scenes = {
    'a field with no node': (st) => { outline(st, s.ferret); theirsIs(s.f.coat)(st); drop(st, s.f.colour); },
    'a node the schema lost': (st) => { outline(st, s.ferret); theirsIs(s.f.coat)(st); editSection(st, s.ferret, (p) => { delete p.coat.properties.colour; }); editJson(st, s.f.coat, (j) => { delete j.property.properties.colour; }); },
  };
  for (const [what, edit] of Object.entries(scenes)) {
    for (const call of [post('x', 'update-property', { property: s.f.breed, description: 'Which breed' }), post('x', 'align-properties', { concept: c })]) {
      const w = await from('theirs-catch-up', { edit });
      const was = jsonTag(W.stateOf(w), s.f.coat).props.value;
      const r = W.run(w, [call, post('again', 'align-properties', { concept: c })], quick);
      r.data('x');
      assert(jsonTag(r.state(), s.f.coat).props.value === was, `PD19: ${what}: coat is as it was`);
      assert(show(listOf(r.state(), s.ferret.primaryProperty)) === show(sectionOf(r.state(), s.ferret).properties), `PD19: ${what}: the primary property is right; got ${show(listOf(r.state(), s.ferret.primaryProperty))}`);
      assert(r.data('again').outcome === 'unchanged', `PD19: ${what}: then nothing is left to do; got ${show(r.data('again')).slice(0, 300)}`);
    }
  }
});

test("PD20 [Amendments 1 and 2]: a field with no node of its own isn't definitions-behind, and a rename keeps it in the list", async () => {
  const s = await scene();
  const c = s.ferret.conceptHeader;
  const none = await from('no-nodes', { edit: (st) => { outline(st, s.ferret); for (const k of [s.f.length, s.f.under, s.f.colour, ...Object.values(W.childrenOf(st, s.ferret.primaryProperty))]) drop(st, k); } });
  const was = show(listOf(W.stateOf(none), s.ferret.primaryProperty));
  const r = W.run(none, [get('d', 'describe-concept', { concept: c }), polecat(s)], quick);
  assert(show(r.data('d').problems.map((p) => p.code)) === show(['tree-behind-schema']), `PD20: with no property nodes it reports tree-behind-schema alone, as before; got ${show(r.data('d').problems)}`);
  assert(ofKind(r.data('n'), 'definitions-aligned').length === 0 && show(listOf(r.state(), s.ferret.primaryProperty)) === was, `PD20: a rename leaves its list as it was, and records no repair; got ${show(listOf(r.state(), s.ferret.primaryProperty))}`);
  for (const older of [true, false]) {
    const one = W.run(await from('one-missing', { edit: (st) => { if (older) outline(st, s.ferret); drop(st, s.f.breed); } }), [get('d', 'describe-concept', { concept: c }), polecat(s)], quick);
    if (!older) assert(behindIn(one.data('d')).length === 0, `PD20: with breed's node missing and full lists, only the tree is behind; got ${show(one.data('d').problems)}`);
    one.data('n');
    const def = sectionOf(one.state(), s.ferret).properties;
    assert(show(listOf(one.state(), s.ferret.primaryProperty)) === show(def), `PD20: the rename keeps breed, as the JSON Schema says it; got ${show(listOf(one.state(), s.ferret.primaryProperty))}`);
  }
});

test("PD21 [Amendment 2]: a rename follows the schema's order, an order wrong further down counts, and so do a foreign node's tags", async () => {
  const s = await scene();
  const reversed = (o) => Object.fromEntries(Object.entries(o).reverse());
  const r = W.run(await from('rename-order', { edit: (st) => editJson(st, s.f.coat, (j) => { j.property.properties = reversed(j.property.properties); }) }), [polecat(s)], quick);
  const c = ofKind(r.data('n'), 'definitions-aligned');
  assert(c.length === 1 && c[0].nodes.includes(s.f.coat), `PD21: a list only out of order is brought in line, and named; got ${show(c)}`);
  holds('PD21: a rename', r.state(), s.ferret, 3);
  const deep = W.run(await from('deep-order', { edit: (st) => editJson(st, s.ferret.primaryProperty, (j) => { const coat = j.property.properties.coat; coat.properties = reversed(coat.properties); }) }), [post('a', 'align-properties', { concept: s.ferret.conceptHeader })], quick);
  assert(show(deep.data('a').aligned) === show([{ node: s.ferret.primaryProperty, field: 'ferret', fields: ['coat'] }]), `PD21: the primary property's copy of coat has its fields out of order; got ${show(deep.data('a').aligned)}`);
  holds('PD21: further down', deep.state(), s.ferret, 3);
  const tagged = await from('theirs-tags', { edit: (st) => { outline(st, s.ferret); theirsIs(s.f.coat)(st); W.relsOf(st, { type: 'HAS_TAG', from: s.f.coat }).map((q) => q.toNode).find((n) => n.props.type === 'description').props.value = 'Another text'; } });
  const t = W.run(tagged, [post('u', 'update-property', { property: s.f.breed, description: 'Which breed' })], quick);
  t.refused('u', 409, 'not-own-node');
});

test("PD22 [Decision 5]: describe-concept promises align-properties only where it would be taken", async () => {
  const s = await scene();
  const c = s.ferret.conceptHeader;
  const w = await from('no-type', { edit: (st) => { outline(st, s.ferret); editSection(st, s.ferret, (p) => { delete p.breed.type; }); } });
  const r = W.run(w, [get('d', 'describe-concept', { concept: c }), post('a', 'align-properties', { concept: c })], quick);
  r.refused('a', 409, 'unreadable-schema');
  const said = behindIn(r.data('d'));
  assert(said.length === 1 && !/align-properties/.test(said[0]) && /set-schema/.test(said[0]), `PD22: it names graph set-schema instead; got ${show(said)}`);
  // Another author's node in the older shape can't be brought in line, so align-properties is refused: it says so.
  const t = W.run(await from('theirs-older', { edit: (st) => { outline(st, s.ferret); theirsIs(s.f.coat)(st); editJson(st, s.f.coat, (j) => { delete j.property.schema; }); } }), [get('d', 'describe-concept', { concept: c }), post('a', 'align-properties', { concept: c })], quick);
  t.refused('a', 409, 'not-own-node');
  assert(behindIn(t.data('d')).some((m) => /align-properties/.test(m) && /refused where it would have to change another author's node/.test(m)), `PD22: and it says when another author's node may stand in the way; got ${show(behindIn(t.data('d')))}`);
});

test("PD23 [Amendment 2]: a field with no node further down isn't reported either, and a rename never adds one to a copy", async () => {
  const s = await scene();
  const c = s.ferret.conceptHeader;
  const gained = {
    'a field gained under coat': [(p) => { p.coat.properties.sheen = { type: 'string' }; }, (list) => !('sheen' in list.coat.properties)],
    'breed made an object': [(p) => { p.breed = { type: 'object', properties: { a: { type: 'string' } } }; }, (list) => list.breed.type === 'string' && !('properties' in list.breed)],
  };
  for (const [what, [edit, right]] of Object.entries(gained)) {
    const r = W.run(await from('gained', { edit: (st) => editSection(st, s.ferret, edit) }), [get('d', 'describe-concept', { concept: c }), polecat(s)], quick);
    assert(show(r.data('d').problems.map((p) => p.code)) === show(['tree-behind-schema']), `PD23: ${what}: the tree is behind, no copy is; got ${show(r.data('d').problems)}`);
    assert(ofKind(r.data('n'), 'definitions-aligned').length === 0, `PD23: ${what}: a rename records no repair; got ${show(r.data('n').change)}`);
    const list = listOf(r.state(), s.ferret.primaryProperty);
    assert(right(list) && /polecat/.test(list.description.description), `PD23: ${what}: and adds nothing no node holds; got ${show(list)}`);
  }
  // One that a copy does hold, further down, stays, as the JSON Schema says it.
  const r = W.run(await from('kept', { edit: (st) => drop(st, s.f.colour) }), [get('d', 'describe-concept', { concept: c }), polecat(s)], quick);
  assert(behindIn(r.data('d')).length === 0, `PD23: colour's node missing leaves no copy behind; got ${show(r.data('d').problems)}`);
  r.data('n');
  assert(show(listOf(r.state(), s.ferret.primaryProperty)) === show(sectionOf(r.state(), s.ferret).properties), `PD23: a rename keeps colour in the primary property's copy of coat; got ${show(listOf(r.state(), s.ferret.primaryProperty))}`);
});

test('PD12 [Decisions 6 and 9]: the declaration, the catalog, the skill and BIBLE', () => {
  const file = path.join(ROOT, 'src/operations/catalog/graph/align-properties.js');
  assert(fs.existsSync(file), `PD12 (${ADR} Decision 6): src/operations/catalog/graph/align-properties.js declares graph align-properties`);
  const decl = require(file);
  assert(decl.group === 'graph' && decl.name === 'align-properties' && decl.kind === 'write' && decl.access === 'owner-and-admins' && show(Object.keys(decl.inputs)) === show(['concept']), `PD12: a write for the owner and admins that takes a concept; got ${show([decl.kind, decl.access, Object.keys(decl.inputs)])}`);
  const others = new Set(require('../../../src/operations/catalog/graph/set-schema').refusals.concat(require('../../../src/operations/catalog/graph/update-property').refusals).map((r) => r.code));
  assert(decl.refusals.every((r) => others.has(r.code)), `PD12 (${ADR} Decision 6): it adds no refusal of its own; got ${show(decl.refusals.map((r) => r.code).filter((c) => !others.has(c)))}`);
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const row = read('docs/GRAPH_OPERATIONS_CATALOG.md').split('\n').find((l) => l.startsWith('| `align-properties`'));
  assert(row && /graph-operations-first-slice\/0138/.test(row), 'PD12: the catalog has its row, with its ADR');
  assert(/graph align-properties/.test(read('clients/cli/skill/SKILL.md')), 'PD12: the skill names it');
  const said = read('BIBLE.md').split('\n').find((l) => l.includes("Each property node holds its **piece**"));
  assert(said && /each child's full definition/.test(said) && !said.includes("each child's `{ type }`"), `PD12 [AC11] (${ADR} Decision 9): BIBLE §9 says a parent holds each child's full definition; got ${said}`);
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r && r.fail ? 1 : 0));
