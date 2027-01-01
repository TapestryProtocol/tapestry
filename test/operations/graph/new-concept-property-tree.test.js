'use strict';
/**
 * graph create-concept makes the new concept's property tree and stores its Tapestry JSON. Its own suite, found and run
 * by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/132-a-new-concept-starts-with-its-property-tree.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0132-create-concept-makes-the-property-tree.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/132-a-new-concept-starts-with-its-property-tree.test-plan.md
 *
 * Stack-free: every run starts from the graph a firmware install makes and a real Tapestry LMDB in a temporary folder,
 * with the real refresh (test/helpers/wordPropertyFixtures.js). No Neo4j, relay, network or instance.
 *
 *   NP1  [AC1] three property nodes under the primary property: type, required, description, links, tags, no event
 *   NP2  [AC1] the Properties Set holds those three and the primary property, and nothing else
 *   NP3  [AC2] graph check-concept passes straight after: the four rows, the core nodes and the orphans
 *   NP4  [AC2] graph describe-concept answers treeInLine true, and nothing wrong
 *   NP5  [AC2] the Tapestry LMDB holds the JSON and the links the graph has, for all eleven nodes and property's superset,
 *        and names no node without its slug
 *   NP6  [AC3] a failure while the second property node is written keeps nothing: no node, no entry, no change entry
 *   NP7  [AC3] a store write that fails leaves the concept standing, its node named once
 *   NP8  [AC3] when nothing can be refreshed, or the work after the commit breaks, each node is named once
 *   NP9  [AC4] the JSON Schema's text is what it was; set-schema with it answers unchanged and records nothing
 *   NP10 [AC5] one change entry, concept-created with its eight nodes and three property-added; history finds it by each
 *   NP11 [AC5] graph delete-concept leaves none of the eleven
 *   NP12 [AC6] a repeat answers already-exists, changes nothing and refreshes nothing, on a concept with no tree too
 *   NP13 [AC6] the refusals are the same list
 *   NP14 [AC6] a firmware install's target has no property node of this kind: its primary properties are as they were
 *   NP15 [Decision 1] a node made here is, field for field, the one graph add-property makes
 *   NP16 [Decision 6] each answer fits its declaration
 *   NP17 odd names: c++ beside c, web 3, an accented name and __proto__ each get a tree in line
 *   NP18 a property address already held takes the next nonce
 *   NP19 an instance whose property concept has no JSON Schema can still make a concept
 *   NP20 an element made from its name alone fits, and one with a description keeps it
 *   NP21 the Explorer's formFields gives one optional Description text area for a new concept
 *   NP22 after a rename check-concept still passes, and the tree is in line (story graph-operations-first-slice #133)
 *
 * From the review:
 *   NP23 a first store write that fails and a later one that doesn't leave no entry without a slug and unnamed
 *   NP24 add-property, update-property and remove-property on a new concept catch nothing up and leave it in line
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, assert, show, tmp } = S;
const { TA, post, get } = W;
const { test, run } = S.makeSuite("operations: a new concept starts with its property tree (story graph-operations-first-slice #132)");
const ADR = 'ADR graph-operations-first-slice/0132';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/create-concept.js');
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const FIELDS = ['name', 'slug', 'description'];
const ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
/** What the JSON Schema says about each field of a concept named gadget, as it said before this story. */
const SAID = {
  name: { type: 'string', name: 'name', slug: 'name', title: 'Name', description: 'The name of the gadget' },
  slug: { type: 'string', name: 'slug', slug: 'slug', title: 'Slug', description: 'A unique kebab-case identifier for this gadget' },
  description: { type: 'string', name: 'description', slug: 'description', title: 'Description', description: 'A brief description of the gadget' },
};
/** The JSON Schema node's json tag for a concept named gadget, as text, read off the code before this story. */
const SCHEMA_TEXT = `{"word":{"slug":"json-schema-for-the-concept-of-gadgets","name":"JSON schema for the concept of gadgets","title":"JSON Schema for the Concept of Gadgets","description":"the json schema for the concept of gadgets","wordTypes":["word","validationTool","jsonSchema"],"coreMemberOf":[{"slug":"concept-header-for-the-concept-of-gadgets","uuid":"39998:${TA}:gadget"}]},"jsonSchema":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","name":"gadget","title":"Gadget","description":"JSON Schema for the concept of gadgets","required":["gadget"],"definitions":{},"properties":{"gadget":{"type":"object","name":"gadget","title":"Gadget","slug":"gadget","description":"data about this gadget","required":["name","slug"],"x-tapestry":{"unique":["name","slug"]},"properties":${JSON.stringify(SAID)}}}}}`;

const hash8 = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 8);
const primaryAddress = (d) => `${d.concept.address.replace(/^39998:/, "39999:")}-primary-property`;
const addressIn = (d, field, n = null) => `39999:${TA}:${field}-${hash8(primaryAddress(d))}${n === null ? "" : `~${n}`}`;
const tagsOf = (state, key) => W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode.props);
const tagOf = (state, key, type) => tagsOf(state, key).filter((t) => t.type === type).map((t) => t.value);
const into = (state, key, type) => W.relsOf(state, { type, to: key }).map((r) => r.fromNode.props.tapestryKey).sort();
const outOf = (state, key, type) => W.relsOf(state, { type, from: key }).map((r) => r.toNode.props.tapestryKey).sort();
const isRecord = (n) => n.labels.includes('GraphChange');
const keyed = (state) => state.nodes.filter((n) => n.props.tapestryKey && !isRecord(n) && !n.labels.includes('NostrEventTag'));
const text = (state) => W.graphOf(state, { stamps: false });
/** The three property nodes' keys, by field, whatever else is there: fails when one is missing. */
function three(id, state, d) {
  const got = W.childrenOf(state, d.concept.nodes.primaryProperty);
  assert(show(Object.keys(got).sort()) === show([...FIELDS].sort()), `${id} (${ADR} Decision 1): a property node each for name, slug and description under the primary property; got ${show(Object.keys(got))}`);
  return got;
}
const eleven = (id, state, d) => [...ROLES.map((r) => d.concept.nodes[r]), ...FIELDS.map((f) => three(id, state, d)[f])];

/** gadget made on a fresh install, then read by check-concept, describe-concept and history. */
const main = once(async () => {
  const f = W.fresh();
  const where = W.start({ label: 'new-concept-tree-' });
  const before = W.stateOf(where);
  const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget', description: 'A small useful thing.' })]);
  const d = r.data('gadget');
  const state = r.state();
  const store = r.store();
  const c = d.concept.conceptHeader;
  const reads = W.run(where, [get('check', 'check-concept', { concept: c }), get('describe', 'describe-concept', { concept: c })]);
  return { f, where, before, r, d, state, store, check: reads.data('check'), describe: reads.data('describe') };
});

test('NP1 [AC1]: a new concept has a property node for name, slug and description, each as its JSON Schema says', async () => {
  const { f, d, state } = await main();
  const keys = three('NP1', state, d);
  const pp = d.concept.nodes.primaryProperty;
  for (const field of FIELDS) {
    const n = W.nodeByKey(state, keys[field]);
    assert(show([...n.labels].sort()) === show(['ListItem', 'Property', 'TapestryNode']), `NP1 ${field}: labelled ListItem and Property, with no event; got ${show(n.labels)}`);
    assert(n.props.pubkey === TA && n.props.kind === 39999 && n.props.id === undefined && n.props.uuid === addressIn(d, field), `NP1 ${field}: the assistant's, at ${addressIn(d, field)}; got ${show(n.props)}`);
    const json = W.jsonOf(state, keys[field]);
    assert(json.property.key === field && json.property.type === 'string' && W.same(json.property.schema, SAID[field]), `NP1 ${field}: its JSON holds what the JSON Schema says about it; got ${show(json.property)}`);
    assert(show(tagOf(state, keys[field], 'type')) === show(['string']) && show(tagOf(state, keys[field], 'description')) === show([SAID[field].description]) && show(tagOf(state, keys[field], 'name')) === show([field]), `NP1 ${field}: with its type, description and name tags; got ${show(tagsOf(state, keys[field]).map((t) => [t.type, t.value]))}`);
    assert(show(outOf(state, keys[field], 'IS_A_PROPERTY_OF')) === show([pp]), `NP1 ${field}: one link up, to the primary property`);
    assert(show(into(state, keys[field], 'HAS_ELEMENT')) === show([f.keys.propertySuperset, d.concept.nodes.properties].sort()), `NP1 ${field}: an element of property's superset and of the concept's Properties Set, and of nothing else; got ${show(into(state, keys[field], 'HAS_ELEMENT').map((k) => W.nameOf(state, k)))}`);
  }
  assert(show(W.jsonOf(state, pp).property.required) === show(['name', 'slug']), `NP1: name and slug are required and description isn't; got ${show(W.jsonOf(state, pp).property.required)}`);
  const tree = W.jsonOf(state, d.concept.nodes.propertyTreeGraph).graph;
  for (const field of FIELDS) assert(JSON.stringify(tree).includes(addressIn(d, field)), `NP1 (${ADR} Decision 2): the property tree graph lists ${field}; got ${show(tree).slice(0, 600)}`);
});

test('NP2 [AC1]: the Properties Set holds the primary property and the three, and nothing else', async () => {
  const { d, state } = await main();
  const keys = three('NP2', state, d);
  const want = [d.concept.nodes.primaryProperty, ...FIELDS.map((x) => keys[x])].sort();
  assert(show(outOf(state, d.concept.nodes.properties, 'HAS_ELEMENT')) === show(want), `NP2 (${ADR} Decision 3): four elements; got ${show(outOf(state, d.concept.nodes.properties, 'HAS_ELEMENT').map((k) => W.nameOf(state, k)))}`);
});

test('NP3 [AC2]: graph check-concept passes straight after, with no other step', async () => {
  const { check, d } = await main();
  const s = check.propertyTree.schemas;
  assert(s.length === 1 && ['tapestryJson', 'usable', 'propertyTree', 'propertyTreeMatch'].every((k) => s[0][k].outcome === 'passes'), `NP3: its JSON Schema's four rows pass; got ${show(check.propertyTree)}`);
  assert(check.propertyTree.outcome === 'passes' && check.coreNodes.outcome === 'passes' && check.orphans.outcome === 'passes' && check.answer.outcome === 'passes', `NP3: each check passes; got ${show(check).slice(0, 800)}`);
  assert(check.orphans.judged === ROLES.length + FIELDS.length, `NP3: the orphan check judged the eight core nodes and the three property nodes; got ${check.orphans.judged}`);
  assert(check.concept.tapestryKey === d.concept.conceptHeader, 'NP3: of the concept made');
});

test('NP4 [AC2]: graph describe-concept says the property tree is in line, lists the three, and finds nothing wrong', async () => {
  const { describe } = await main();
  assert(describe.treeInLine === true, `NP4: treeInLine; got ${show(describe.treeInLine)} ${show(describe.problems)}`);
  assert(show(describe.problems) === show([]), `NP4: no problem, tree-behind-schema or another; got ${show(describe.problems)}`);
  assert(show(describe.properties.map((p) => p.name)) === show(FIELDS), `NP4: its properties are the three, in the JSON Schema's order; got ${show(describe.properties.map((p) => p.name))}`);
});

/** The links an entry's graphContext lists, and where the graph has them (as property-refresh-after-write.test.js reads them). */
const LINKS = [['elementOf', 'HAS_ELEMENT', 'to', 'fromNode'], ['elements', 'HAS_ELEMENT', 'from', 'toNode'], ['parentSets', 'IS_A_SUPERSET_OF', 'to', 'fromNode'], ['childSets', 'IS_A_SUPERSET_OF', 'from', 'toNode']];
/** Where a node's stored entry differs from the graph, in words, or null. */
function behindIn(state, store, key) {
  const name = W.nameOf(state, key);
  const entry = store[key];
  if (!entry || !entry.data) return `${name} has no entry`;
  const json = W.jsonOf(state, key);
  const plain = (section, x) => (section === 'word' && x && Array.isArray(x.wordTypes) ? { ...x, wordTypes: [...x.wordTypes].sort() } : x);
  const differs = Object.keys(json).filter((s) => s !== 'graphContext' && !W.same(plain(s, entry.data[s]), plain(s, json[s])));
  if (differs.length) return `${name}'s entry differs from its json tag in ${differs.join(', ')}`;
  const isSet = W.nodeByKey(state, key).labels.some((l) => l === 'Set' || l === 'Superset');
  for (const [list, type, end, other] of isSet ? LINKS : LINKS.slice(0, 1)) {
    const inGraph = W.relsOf(state, { type, [end]: key }).map((r) => r[other].props.tapestryKey).sort();
    const listed = (((entry.data.graphContext || {})[list] || {}).direct || []).map((x) => x.tapestryKey).sort();
    if (show(inGraph) !== show(listed)) return `${name}'s entry lists ${listed.length} in ${list} where the graph has ${inGraph.length}`;
  }
  return null;
}
/** The nodes of `own` an entry's graphContext names with no slug; `identifiers`, the entry's own key and address, has none. */
const unnamed = (entry, own) => {
  const out = [];
  const walk = (x) => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== 'object') return undefined;
    if (own.has(x.tapestryKey) && !x.slug) out.push(x);
    return Object.values(x).forEach(walk);
  };
  const { identifiers, ...rest } = (entry.data || {}).graphContext || {};
  walk(rest);
  return out;
};

test('NP5 [AC2]: the Tapestry LMDB holds what the graph has for each node made, and names each by its slug', async () => {
  const { f, d, state, store } = await main();
  const keys = three('NP5', state, d);
  const all = eleven('NP5', state, d);
  const problems = [...all, f.keys.propertySuperset].map((key) => behindIn(state, store, key)).filter(Boolean);
  assert(problems.length === 0, `NP5 (${ADR} Decision 7): ${problems.join('; ')}`);
  const own = new Set(all);
  for (const key of [d.concept.nodes.properties, d.concept.nodes.primaryProperty, ...FIELDS.map((x) => keys[x])]) {
    assert(show(unnamed(store[key], own)) === show([]), `NP5: ${W.nameOf(state, key)}'s entry names each of the concept's nodes with its slug; got ${show(unnamed(store[key], own))}`);
  }
  assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `NP5: and the answer says nothing is behind; got ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
});

test('NP6 [AC3]: a failure while the second property node is written keeps nothing', async () => {
  const { d } = await main();
  const address = addressIn(d, 'slug');
  const where = W.start({ label: 'new-concept-tree-fails-' });
  const set = W.stateOf(where);
  fs.writeFileSync(where.file, JSON.stringify({ ...set, failures: { failWrite: [{ match: address, code: 'Neo.TransientError.General.OutOfMemoryError', message: 'the test failed this write' }] } }));
  const storeWas = show(W.dumpStore(where.dir));
  const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })]);
  const x = r.req('gadget');
  assert(x.status === 500 && x.body.success === false, `NP6: the call fails, at the write of ${address}; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const log = r.state().log || [];
  assert(log.some((e) => e.call === 'rollback') && !log.some((e) => e.call === 'commit'), `NP6: the path under test ran: the transaction rolled back; got ${show(log.map((e) => e.call)).slice(-200)}`);
  assert(text(r.state()) === text(set), 'NP6: the graph is as it was: none of the eleven nodes, and no change entry');
  assert(r.puts.length === 0 && show(r.store()) === storeWas, `NP6: and no entry in the Tapestry LMDB; got ${show(r.puts)}`);
});

const named = (id, d, want) => {
  assert(Array.isArray(d.cacheNotRebuilt) && show(d.cacheNotRebuilt.map((n) => n.key).sort()) === show([...want].sort()), `${id} (${ADR} Decisions 6 and 7): cacheNotRebuilt names each node once, and no other; got ${show((d.cacheNotRebuilt || []).map((n) => n.name))}`);
  assert(d.cacheOutOfDate === true && d.cacheNotRebuilt.every((n) => n.outcome === 'failed' && n.name && n.why), `${id}: with its name and why; got ${show(d.cacheNotRebuilt).slice(0, 400)}`);
};

test('NP7 [AC3]: one store write that fails leaves the concept standing, and that node named', async () => {
  const { f } = await main();
  const where = W.start({ label: 'new-concept-tree-put-' });
  const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })], { driverOverGraph: { failPutFor: [f.keys.propertySuperset] } });
  const d = r.data('gadget');
  assert(d.outcome === 'created' && d.change, 'NP7: the concept stands, with its change entry');
  named('NP7', d, [f.keys.propertySuperset]);
  const problems = eleven('NP7', r.state(), d).map((key) => behindIn(r.state(), r.store(), key)).filter(Boolean);
  assert(problems.length === 0, `NP7: the others are in line; got ${problems.join('; ')}`);
});

for (const id of ['throws', 'unloaded', 'broken']) {
  test(`NP8 [AC3] ${id}: when nothing can be refreshed the concept stands, and the answer names each node once`, async () => {
    const { f } = await main();
    const where = W.start({ label: `new-concept-tree-${id}-` });
    // The hook itself fails, whatever it does inside: the declaration's afterCommit is one that throws.
    const broken = path.join(tmp('new-concept-tree-preload-'), 'afterCommitThrows.js');
    fs.writeFileSync(broken, `'use strict';\nconst d = require(${show(DECL)});\nd.afterCommit = async () => { throw new Error('the test made the work after the commit fail'); };\n`);
    const opts = { throws: { stub: { throws: true } }, unloaded: { preload: [W.DERIVE_FAILS] }, broken: { preload: [broken] } }[id];
    const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })], { real: false, ...opts });
    const d = r.data('gadget');
    assert(d.outcome === 'created', `NP8 ${id}: created; got ${d.outcome}`);
    named(`NP8 ${id}`, d, [...eleven(`NP8 ${id}`, r.state(), d), f.keys.propertySuperset]);
    if (id !== 'throws') assert(r.calls.length === 0, `NP8 ${id}: the path under test ran: nothing was refreshed`);
  });
}

test('NP9 [AC4]: the JSON Schema says what it said, to the letter, and set-schema with it answers unchanged', async () => {
  const { d, state, where } = await main();
  assert(show(tagOf(state, d.concept.nodes.jsonSchema, 'json')) === show([SCHEMA_TEXT]), `NP9: its json tag's text is as before; got ${show(tagOf(state, d.concept.nodes.jsonSchema, 'json'))}`);
  const w = W.start({ from: where, label: 'new-concept-tree-same-' });
  const r = W.run(w, [post('same', 'set-schema', { concept: d.concept.conceptHeader, schema: JSON.parse(SCHEMA_TEXT).jsonSchema })]);
  const x = r.data('same');
  assert(x.outcome === 'unchanged' && x.change === null && show(x.caughtUp) === show({ added: [], changed: [], removed: [] }), `NP9: unchanged, nothing caught up and nothing recorded; got ${show({ o: x.outcome, c: x.caughtUp, e: x.change })}`);
  assert(text(r.state()) === text(state), 'NP9: and the graph is as it was');
});

test('NP10 [AC5]: one change entry, with the eight core nodes and each property node, and history finds it by any of them', async () => {
  const { d, state, where } = await main();
  const keys = three('NP10', state, d);
  const cs = d.change.changes;
  assert(show(cs.map((c) => c.change)) === show(['concept-created', 'property-added', 'property-added', 'property-added']), `NP10 (${ADR} Decision 5): concept-created, then three property-added; got ${show(cs.map((c) => c.change))}`);
  assert(show(cs[0].nodes) === show(ROLES.map((r) => d.concept.nodes[r])) && cs[0].count === 8, `NP10: concept-created names the eight, as before; got ${show(cs[0])}`);
  assert(show(cs.slice(1).map((c) => [c.concept, c.node, c.field, c.path, c.now.schema, c.now.required])) === show(FIELDS.map((x) => [d.concept.conceptHeader, keys[x], x, [x], SAID[x], x !== 'description'])), `NP10: each property-added says what was added; got ${show(cs.slice(1))}`);
  assert(W.entries(state).length === W.entries((await main()).before).length + 1, 'NP10: one entry in all');
  const r = W.run(where, FIELDS.map((x) => get(x, 'history', { node: keys[x] })));
  for (const x of FIELDS) assert(show(r.data(x).entries.map((e) => e.key)) === show([d.change.key]), `NP10: history by ${x}'s node finds it; got ${show(r.data(x).entries).slice(0, 300)}`);
});

test('NP11 [AC5]: graph delete-concept leaves none of the eleven nodes', async () => {
  const { d, state, where, before } = await main();
  const all = eleven('NP11', state, d);
  const w = W.start({ from: where, label: 'new-concept-tree-delete-' });
  const r = W.run(w, [post('gone', 'delete-concept', { concept: d.concept.conceptHeader })]);
  r.data('gone');
  const left = keyed(r.state()).map((n) => n.props.tapestryKey);
  assert(show(all.filter((k) => left.includes(k))) === show([]), `NP11: none is left; got ${show(all.filter((k) => left.includes(k)).map((k) => W.nameOf(state, k)))}`);
  assert(show([...left].sort()) === show(keyed(before).map((n) => n.props.tapestryKey).sort()), 'NP11: and every other node is as it was before the concept was made');
});

test('NP12 [AC6]: a repeat answers already-exists, changes nothing and refreshes nothing, on a concept with no tree too', async () => {
  const { d, where, state } = await main();
  const keys = three('NP12', state, d);
  const bare = (s) => { const t = F.withoutNodes(s, FIELDS.map((x) => W.nodeByKey(s, keys[x]).props.uuid)); s.nodes = t.nodes; s.rels = t.rels; };
  for (const [id, edit, body] of [['new', null, { name: 'Gadget' }], ['bare', bare, { name: 'gadget' }], ['firmware', null, { name: 'image' }]]) {
    const w = W.start({ from: where, edit, label: `new-concept-tree-again-${id}-` });
    const at = text(W.stateOf(w));
    const r = W.run(w, [post('again', 'create-concept', body)], { real: false });
    const x = r.data('again');
    assert(x.outcome === 'already-exists' && x.change === null, `NP12 ${id}: already-exists; got ${show({ o: x.outcome, c: x.change })}`);
    assert(show(x.properties) === show([]) && x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === show([]), `NP12 ${id} (${ADR} Decision 6): with empty lists and false; got ${show({ p: x.properties, c: x.cacheOutOfDate, n: x.cacheNotRebuilt })}`);
    assert(r.calls.length === 0 && text(r.state()) === at, `NP12 ${id} (Decision 8): nothing changed or refreshed; got ${r.calls.length} refreshes`);
  }
});

test('NP13 [AC6]: the refusals are the same list, with the four of story #136 and ifExists's (#140), and there is still no guard', async () => {
  const d = require(DECL);
  assert(show(d.refusals.map((r) => r.code)) === show(['bad-name', 'bad-description', 'not-installed', 'no-free-address', 'key-in-use', 'concept-exists', 'format-in-use', 'value-missing', 'value-taken', 'value-in-use']), `NP13: got ${show(d.refusals.map((r) => r.code))}`);
  assert(show(d.guards) === show([]), `NP13: got ${show(d.guards)}`);
});

test("NP14 [AC6]: a firmware install's target is as it was: no primary property written as a property write leaves it, and no property node", async () => {
  const target = await F.buildTarget(F.ACTIVE, TA);
  const nodes = F.nodesOf(target);
  const pps = nodes.filter((n) => /-primary-property$/.test(n.address)).map((n) => JSON.parse(F.tagValue(n.tags, 'json')));
  assert(pps.length === F.census(F.ACTIVE).concepts, `NP14: the path under test ran: a primary property for each concept; got ${pps.length}`);
  assert(pps.every((j) => j.property && !('schema' in j.property)), 'NP14: none has property.schema, which a property write adds');
  const made = nodes.filter((n) => FIELDS.some((f) => new RegExp(`:${f}-[0-9a-f]{8}$`).test(n.address)));
  assert(made.length === 0, `NP14: and no property node for name, slug or description; got ${show(made.map((n) => n.address))}`);
});

test('NP15 [Decision 1]: a node made here is, field for field, the one graph add-property makes', async () => {
  const { d, state, where } = await main();
  const keys = three('NP15', state, d);
  const w = W.start({ from: where, label: 'new-concept-tree-equal-' });
  // Taken out and added again, by the operations a person would use.
  const { type, description, ...rest } = SAID.description;
  const r = W.run(w, [post('out', 'remove-property', { property: keys.description }), post('in', 'add-property', { concept: d.concept.conceptHeader, name: 'description', type, description, schema: rest })]);
  r.data('out');
  const x = r.data('in');
  const after = r.state();
  const theirs = W.childrenOf(after, d.concept.nodes.primaryProperty).description;
  assert(x.outcome === 'added' && theirs && theirs !== keys.description, "NP15: the path under test ran: add-property's own node");
  const canon = (j) => JSON.stringify(W.copy(j));
  const whole = (s, key) => {
    const n = W.nodeByKey(s, key);
    const { tapestryKey, created_at, tapestryJsonUpdatedAt, ...props } = n.props;
    return {
      labels: [...n.labels].sort(),
      props: Object.fromEntries(Object.entries(props).sort()),
      has: [typeof tapestryKey, typeof created_at],
      tags: tagsOf(s, key).map((t) => { const { tapestryKey: _k, ...p } = t; return p.type === 'json' ? { ...p, uuid: null, value: canon(W.canon(JSON.parse(p.value))) } : p; }).map((t) => JSON.stringify(Object.fromEntries(Object.entries(t).sort()))).sort(),
      links: s.rels.filter((q) => q.type !== 'HAS_TAG' && (q.from === n.eid || q.to === n.eid)).map((q) => `${q.type} ${q.from === n.eid ? 'to' : 'from'} ${s.nodes.find((m) => m.eid === (q.from === n.eid ? q.to : q.from)).props.uuid} ${show(q.props || {})}`).sort(),
    };
  };
  const [mine, their] = [whole(state, keys.description), whole(after, theirs)];
  for (const k of Object.keys(their)) assert(show(mine[k]) === show(their[k]), `NP15 ${k}: got ${show(mine[k])}, where add-property makes ${show(their[k])}`);
  const change = (e) => { const { node, ...c } = e.changes.find((q) => q.change === 'property-added' && q.field === 'description'); return W.canon(c); };
  assert(change(d.change) === change(x.change), `NP15: and its change is recorded in the same shape; got ${change(d.change)}, where add-property records ${change(x.change)}`);
  const listed = d.properties.find((p) => p.field === 'description');
  const { property: _a, ...a } = listed; const { property: _b, ...b } = x.property;
  assert(listed.property === keys.description && W.same(a, b), `NP15: and answered in the same shape; got ${show(a)}, where add-property answers ${show(b)}`);
});

test('NP16 [Decision 6]: the answer fits its declaration, made or already there, and its properties are the three', async () => {
  const { d, state, where } = await main();
  const keys = three('NP16', state, d);
  assert(show((d.properties || []).map((p) => [p.property, p.field, p.required, p.address])) === show(FIELDS.map((x) => [keys[x], x, x !== 'description', addressIn(d, x)])), `NP16: properties; got ${show(d.properties)}`);
  assert(show(Object.keys(d.concept.nodes)) === show(ROLES), `NP16: concept.nodes stays the eight; got ${show(Object.keys(d.concept.nodes))}`);
  const schema = require(DECL).result.schema;
  for (const k of ['properties', 'cacheOutOfDate', 'cacheNotRebuilt']) assert(schema.required.includes(k), `NP16: ${k} is always answered`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const again = W.run(W.start({ from: where }), [post('again', 'create-concept', { name: 'gadget' })]).data('again');
  for (const x of [d, again]) assert(valid(x), `NP16: its ${x.outcome} answer fits; got ${show(valid.errors).slice(0, 400)}`);
});

test('NP17: names such as c++, web 3, naïve Café and __proto__ each get a property tree in line', async () => {
  const where = W.start({ label: 'new-concept-tree-odd-' });
  const names = ['c', 'c++', 'web 3', 'naïve Café', '__proto__'];
  const made = W.run(where, names.map((name, i) => post(`n${i}`, 'create-concept', { name })));
  const ds = names.map((_, i) => made.data(`n${i}`));
  const reads = W.run(where, ds.flatMap((d, i) => [get(`c${i}`, 'check-concept', { concept: d.concept.conceptHeader }), get(`d${i}`, 'describe-concept', { concept: d.concept.conceptHeader })]));
  names.forEach((name, i) => {
    assert(ds[i].outcome === 'created', `NP17 ${name}: created; got ${ds[i].outcome}`);
    three(`NP17 ${name}`, made.state(), ds[i]);
    assert(ds[i].cacheOutOfDate === false, `NP17 ${name}: nothing behind; got ${show(ds[i].cacheNotRebuilt)}`);
    // The Tapestry LMDB can't hold a key named __proto__ (its encoder writes __proto_ instead), whatever writes it, so
    // check-concept can't find that concept's section there. Its nodes in the graph are as every other's.
    if (name !== '__proto__') assert(reads.data(`c${i}`).answer.outcome === 'passes', `NP17 ${name}: check-concept passes; got ${show(reads.data(`c${i}`)).slice(0, 600)}`);
    assert(reads.data(`d${i}`).treeInLine === true, `NP17 ${name}: its tree is in line; got ${show(reads.data(`d${i}`).problems)}`);
  });
});

test('NP18: a property address already held takes the next nonce', async () => {
  const { d } = await main();
  const held = [addressIn(d, 'slug'), addressIn(d, 'slug', 1)];
  const where = W.start({ label: 'new-concept-tree-held-', edit: (s) => { for (const uuid of held) s.nodes.push({ eid: s.nextEid++, labels: ['ListItem', 'TapestryNode'], props: { uuid, name: 'in the way', kind: 39999, pubkey: TA, tapestryKey: crypto.randomUUID() } }); } });
  const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })]);
  const x = r.data('gadget');
  const keys = three('NP18', r.state(), x);
  const at = (f) => W.nodeByKey(r.state(), keys[f]).props.uuid;
  assert(at('slug') === addressIn(d, 'slug', 2) && at('name') === addressIn(d, 'name'), `NP18: slug at ~2, name at its plain address; got ${show([at('slug'), at('name')])}`);
  assert(show(tagOf(r.state(), keys.slug, 'd')) === show([at('slug').split(':').slice(2).join(':')]), 'NP18: and its d tag says so');
  const c = W.run(where, [get('c', 'check-concept', { concept: x.concept.conceptHeader })]).data('c');
  assert(c.answer.outcome === 'passes', `NP18: and check-concept passes; got ${show(c.answer)}`);
});

test("NP19: an instance whose property concept has no JSON Schema can still make a concept", async () => {
  const uuid = `39999:${TA}:property-schema`;
  const where = W.start({ label: 'new-concept-tree-noschema-', edit: (s) => { const t = F.withoutNodes(s, [uuid]); s.nodes = t.nodes; s.rels = t.rels; } });
  const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })]);
  const d = r.data('gadget');
  assert(d.outcome === 'created', `NP19: created; got ${d.outcome}`);
  three('NP19', r.state(), d);
});

test('NP20: an element made from its name alone fits, and one with a description keeps it', async () => {
  const { d, where } = await main();
  const w = W.start({ from: where, label: 'new-concept-tree-elements-' });
  const r = W.run(w, [
    post('plain', 'create-element', { concept: d.concept.conceptHeader, name: 'whisk' }),
    post('told', 'create-element', { concept: d.concept.conceptHeader, name: 'ladle', fields: { description: 'For soup.' } }),
  ]);
  for (const id of ['plain', 'told']) assert(r.data(id).outcome === 'created', `NP20 ${id}: created; got ${show(r.data(id)).slice(0, 300)}`);
  const told = keyed(r.state()).find((n) => n.props.name === 'ladle');
  assert(W.jsonOf(r.state(), told.props.tapestryKey).gadget.description === 'For soup.', `NP20: its description is kept; got ${show(W.jsonOf(r.state(), told.props.tapestryKey))}`);
});

test("NP21: the Explorer's formFields gives a new concept's \"New element\" form one optional Description text area", async () => {
  const { describe } = await main();
  const { formFields } = require(path.join(ROOT, 'src/lib/explorerChange.js'));
  const got = formFields(describe.properties, describe.schema && (describe.schema.jsonSchema || describe.schema.schema || describe.schema), 'gadget');
  assert(got.length === 1 && got[0].field === 'description' && got[0].required === false && got[0].input === 'textarea', `NP21: got ${show(got)}`);
  assert(got[0].description === SAID.description.description, `NP21: with what the JSON Schema says about it; got ${show(got[0].description)}`);
});

test('NP22: after a rename check-concept still passes, and describe-concept says the property tree is in line', async () => {
  const { d, where } = await main();
  const w = W.start({ from: where, label: 'new-concept-tree-rename-' });
  const c = d.concept.conceptHeader;
  const r = W.run(w, [post('rename', 'update-concept', { concept: c, name: 'gizmo' }), get('check', 'check-concept', { concept: c }), get('describe', 'describe-concept', { concept: c })]);
  r.data('rename');
  assert(r.data('check').propertyTree.outcome === 'passes', `NP22: the check goes by fields, places and types; got ${show(r.data('check').propertyTree).slice(0, 500)}`);
  assert(r.data('describe').treeInLine === true && show(r.data('describe').problems) === show([]), `NP22 (ADR graph-operations-first-slice/0133): the property nodes follow the rename; got ${show(r.data('describe').problems)}`);
});

test("NP23 [AC3; review, finding 3]: when only the first store write fails, nothing is left incomplete and reported fine", async () => {
  const flaky = path.join(tmp('new-concept-tree-flaky-'), 'firstPutFails.js');
  fs.writeFileSync(flaky, `'use strict';\nconst store = require(${show(path.join(ROOT, 'src/lib/tapestry-store.js'))});\nconst real = store.put;\nlet n = 0;\nstore.put = async function put(...a) { n += 1; if (n === 1) throw new Error('the test failed the first store write'); return real.apply(this, a); };\n`);
  const where = W.start({ label: 'new-concept-tree-first-put-' });
  const r = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })], { preload: [flaky] });
  const d = r.data('gadget');
  const [state, store] = [r.state(), r.store()];
  const all = eleven('NP23', state, d);
  const own = new Set(all);
  assert(r.puts.length > 13, `NP23: the path under test ran: the set's elements were refreshed again; got ${r.puts.length} store writes`);
  assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `NP23: nothing is named; got ${show(d.cacheNotRebuilt)}`);
  const problems = all.map((key) => behindIn(state, store, key)).filter(Boolean);
  const blank = all.filter((key) => key !== d.concept.nodes.conceptHeader && unnamed(store[key], new Set([d.concept.nodes.properties])).length && own.has(key));
  assert(problems.length === 0 && blank.length === 0, `NP23: and nothing is behind or names the Properties Set without its slug; got ${show([problems, blank.map((k) => W.nameOf(state, k))])}`);
});

test('NP24 [AC1, AC4]: a property write on a new concept catches nothing up, and leaves its tree in line', async () => {
  const { d, state, where } = await main();
  const keys = three('NP24', state, d);
  const w = W.start({ from: where, label: 'new-concept-tree-writes-' });
  const c = d.concept.conceptHeader;
  const r = W.run(w, [
    post('add', 'add-property', { concept: c, name: 'weight', type: 'number' }),
    post('update', 'update-property', { property: keys.name, description: 'What it is called.' }),
    post('remove', 'remove-property', { property: keys.description }),
    get('check', 'check-concept', { concept: c }),
    get('describe', 'describe-concept', { concept: c }),
  ]);
  for (const id of ['add', 'update', 'remove']) {
    const x = r.data(id);
    assert(show(x.caughtUp) === show({ added: [], changed: [], removed: [] }) && x.cacheOutOfDate === false, `NP24 ${id}: nothing to catch up, and nothing behind; got ${show({ c: x.caughtUp, n: x.cacheNotRebuilt })}`);
  }
  assert(show(r.data('describe').properties.map((p) => p.name).sort()) === show(['name', 'slug', 'weight']) && r.data('describe').treeInLine === true, `NP24: name, slug and weight, in line; got ${show(r.data('describe').problems)}`);
  assert(r.data('check').answer.outcome === 'passes', `NP24: and check-concept passes; got ${show(r.data('check').answer)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
