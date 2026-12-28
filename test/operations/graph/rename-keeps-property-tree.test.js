'use strict';
/**
 * graph update-concept keeps a concept's property tree and its stored Tapestry JSON in line. Its own suite, found and
 * run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/133-a-rename-keeps-the-property-tree.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0133-a-rename-keeps-the-property-tree.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/133-a-rename-keeps-the-property-tree.test-plan.md
 *
 * Stack-free: every run starts from the graph a firmware install makes and a real Tapestry LMDB in a temporary folder,
 * with the real refresh (test/helpers/wordPropertyFixtures.js). No Neo4j, relay, network or instance.
 *
 *   RN1  [AC1] name and plural changed: the tree is in line, and no property node or primary property holds the old name
 *   RN2  [AC1] the plural alone: the tree is in line
 *   RN3  [AC1] a second rename: the tree is in line, and holds neither older name
 *   RN4  [AC2] a hand-written description that holds the old name stays, on the node and in the JSON Schema
 *   RN5  [AC3] the Tapestry LMDB holds what the graph holds for every node of the concept, and the answer names none behind
 *   RN6  [AC3] a rebuild that starts from the stored entries keeps the new name
 *   RN7  [AC3] a description alone, and a slug alone: only the header is refreshed, and it is in line
 *   RN8  [AC4] another author's property node stays as it is, and the rename lands
 *   RN9  [AC4] a tangled property tree stays as it is, and the rename lands
 *   RN10 [AC4] a store write that fails: the rename stands, and its node is named once
 *   RN11 [AC4] the refusals are the same list, and there is still no guard
 *   RN12 [AC5] one property-changed for each property node changed, was and now; history finds the entry by the node
 *   RN13 [AC6] a concept left as a rename left it before this story: the names it holds bring every entry in line and
 *        record nothing; with set-schema, its property tree too
 *   RN14 [AC7] the slug, the key, the labels, the addresses and the tapestryKeys are the same
 *   RN15 [AC7] a concept with no property nodes gains none, and its primary property follows
 *   RN16 a property node in the older shape, with no property.schema
 *   RN17 a nested property that shares a key and a text with a top-level one stays: its place counts, not its key
 *   RN18 a built-in concept, with firmware safety off
 *   RN19 each answer fits its declaration
 *
 * From the review:
 *   RN20 a property node whose json or description tag has no tapestryKey stays as it is, and the rename lands
 *   RN21 a description tag whose node's JSON says something else stays with it, and no change is recorded for it
 *   RN22 an admin's rename that would change an element of a protected concept is refused, and changes nothing
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, assert, show } = S;
const { TA, post, get } = W;
const { test, run } = S.makeSuite('operations: a rename keeps the property tree and the stored JSON right (story graph-operations-first-slice #133)');
const ADR = 'ADR graph-operations-first-slice/0133';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/update-concept.js');
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const FIELDS = ['name', 'slug', 'description'];
const ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const MINE = 'My own words about the lamp';
/** The default description of each field of a concept named `x`. */
const SAID = (x) => ({ name: `The name of the ${x}`, slug: `A unique kebab-case identifier for this ${x}`, description: `A brief description of the ${x}` });

const tagsOf = (state, key) => W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode.props);
const tagOf = (state, key, type) => tagsOf(state, key).filter((t) => t.type === type).map((t) => t.value);
const childrenOf = (state, d) => W.childrenOf(state, d.concept.nodes.primaryProperty);
const schemaOf = (state, d) => W.jsonOf(state, d.concept.nodes.jsonSchema).jsonSchema;
const sectionOf = (state, d) => schemaOf(state, d).properties[d.concept.key];
/** Every node of the concept: its core nodes and its property nodes at every level. */
function nodesOf(state, d) {
  const out = ROLES.map((r) => d.concept.nodes[r]);
  const below = (key) => { for (const k of Object.values(W.childrenOf(state, key))) { out.push(k); below(k); } };
  below(d.concept.nodes.primaryProperty);
  return out;
}
/** What the graph says of the nodes a rename may touch, by key: props but the refresh's time stamp, labels and tags. */
function saysOf(state, keys) {
  return Object.fromEntries(keys.map((key) => {
    const n = W.nodeByKey(state, key);
    const { tapestryJsonUpdatedAt, ...props } = n.props;
    return [key, show({ labels: n.labels, props, tags: tagsOf(state, key) })];
  }));
}
/** Where a node's stored entry differs from its json tag, in words, or null. */
function behindIn(state, store, key) {
  const entry = store[key];
  if (!entry || !entry.data) return `${W.nameOf(state, key)} has no entry`;
  const json = W.jsonOf(state, key);
  const plain = (s, x) => (s === 'word' && x && Array.isArray(x.wordTypes) ? { ...x, wordTypes: [...x.wordTypes].sort() } : x);
  const differs = Object.keys(json).filter((s) => s !== 'graphContext' && !W.same(plain(s, entry.data[s]), plain(s, json[s])));
  return differs.length ? `${W.nameOf(state, key)}'s entry differs from its json tag in ${differs.join(', ')}` : null;
}
const allBehind = (state, store, d) => nodesOf(state, d).map((k) => behindIn(state, store, k)).filter(Boolean);
/** The strings in `x` that hold the word `old`, what a rename keeps aside: slugs, keys (a required list holds one), addresses and labels. */
function holding(x, old, at = '') {
  if (typeof x === 'string') return new RegExp(`\\b${old}s?\\b`, 'i').test(x) ? [`${at}: ${x}`] : [];
  if (!x || typeof x !== 'object') return [];
  return Object.entries(x).filter(([k]) => !/^(key|slug|uuid|oKeys|oSlugs|oLabels|required|constituents|coreMemberOf|cypher)$/.test(k)).flatMap(([k, v]) => holding(v, old, `${at}.${k}`));
}
const inLine = (id, x) => assert(x.treeInLine === true && show(x.problems) === show([]), `${id} (${ADR} Decision 1): the property tree is in line, and nothing is wrong; got ${show(x.treeInLine)} ${show(x.problems)}`);
const ofKind = (d, kind) => ((d.change && d.change.changes) || []).filter((c) => c.change === kind);
/** The json tag of a node of `state`, to change by hand: fn(json) edits it in place. */
function editJson(state, key, fn) {
  const tag = W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode).find((t) => t.props.type === 'json');
  const json = JSON.parse(tag.props.value);
  fn(json);
  state.nodes.find((n) => n.eid === tag.eid).props.value = JSON.stringify(json);
}

/**
 * gadget, as create-concept makes it, and lamp, with words of its owner's: `name` described by hand, a field weight
 * whose hand-written description holds the old name, and box, an object holding a `name` with the default text.
 */
const before = once(async () => {
  const where = W.start({ label: 'rename-tree-' });
  const a = W.run(where, [post('gadget', 'create-concept', { name: 'gadget', description: 'A small useful thing.' }), post('lamp', 'create-concept', { name: 'lamp' })]);
  const [gadget, lamp] = [a.data('gadget'), a.data('lamp')];
  const c = lamp.concept.conceptHeader;
  const mine = lamp.properties.find((p) => p.field === 'name').property;
  const b = W.run(where, [
    post('mine', 'update-property', { property: mine, description: MINE }),
    post('weight', 'add-property', { concept: c, name: 'weight', type: 'number', description: 'The weight of the lamp' }),
    post('box', 'add-property', { concept: c, name: 'box', type: 'object' }),
  ]);
  b.data('mine'); b.data('weight');
  const box = b.data('box').property.property;
  const n = W.run(where, [post('nested', 'add-property', { concept: c, parent: box, name: 'name', type: 'string', description: SAID('lamp').name })]);
  const nested = n.data('nested').property.property;
  const [state, store] = [n.state(), n.store()];
  assert(show(allBehind(state, store, gadget)) === show([]), 'the setup: gadget starts with its stored JSON in line');
  return { where, gadget, lamp, box, nested, state, store };
});
/** Both renamed, name and plural, and read again. */
const main = once(async () => {
  const b = await before();
  const where = W.start({ from: b.where, label: 'rename-tree-main-' });
  const g = b.gadget.concept.conceptHeader;
  const l = b.lamp.concept.conceptHeader;
  const r = W.run(where, [post('gizmo', 'update-concept', { concept: g, name: 'gizmo', plural: 'gizmos' }), post('light', 'update-concept', { concept: l, name: 'light', plural: 'lights' })]);
  const [gizmo, light] = [r.data('gizmo'), r.data('light')];
  const [state, store] = [r.state(), r.store()];
  const reads = W.run(where, [get('g', 'describe-concept', { concept: g }), get('l', 'describe-concept', { concept: l }), get('check', 'check-concept', { concept: g })]);
  return { ...b, where, r, gizmo, light, state, store, was: b.state, store0: b.store, readG: reads.data('g'), readL: reads.data('l'), check: reads.data('check') };
});

test('RN1 [AC1]: after a new name and plural the property tree is in line, and no part of it holds the old name', async () => {
  const { gadget, gizmo, state, readG, check } = await main();
  assert(gizmo.outcome === 'updated' && show(gizmo.changed) === show(['name', 'plural']), `RN1: the path under test ran; got ${show(gizmo).slice(0, 300)}`);
  inLine('RN1', readG);
  assert(check.propertyTree.outcome === 'passes', `RN1: and check-concept still passes; got ${show(check.propertyTree).slice(0, 300)}`);
  const keys = childrenOf(state, gadget);
  for (const f of FIELDS) {
    const p = W.jsonOf(state, keys[f]).property;
    assert(p.description === SAID('gizmo')[f] && p.schema.description === SAID('gizmo')[f] && show(tagOf(state, keys[f], 'description')) === show([SAID('gizmo')[f]]), `RN1 ${f}: its description follows, in its JSON and its tag; got ${show([p, tagOf(state, keys[f], 'description')])}`);
  }
  for (const key of nodesOf(state, gadget)) {
    const old = [...holding(W.jsonOf(state, key), 'gadget'), ...holding(tagsOf(state, key).filter((t) => ['name', 'names', 'description'].includes(t.type)).map((t) => [t.value, t.value1]), 'gadget')];
    assert(old.length === 0, `RN1: ${W.nameOf(state, key)} no longer holds gadget; got ${show(old)}`);
  }
  assert(W.same(W.jsonOf(state, gadget.concept.nodes.primaryProperty).property.schema, { ...sectionOf(state, gadget), properties: {} }), `RN1: the primary property's piece is the section the JSON Schema has; got ${show(W.jsonOf(state, gadget.concept.nodes.primaryProperty).property)}`);
});

test('RN2 [AC1]: after a new plural alone the property tree is in line', async () => {
  const b = await before();
  const w = W.start({ from: b.where, label: 'rename-tree-plural-' });
  const c = b.gadget.concept.conceptHeader;
  const r = W.run(w, [post('p', 'update-concept', { concept: c, plural: 'gadgetry' }), get('d', 'describe-concept', { concept: c })]);
  assert(show(r.data('p').changed) === show(['plural']), 'RN2: the path under test ran');
  inLine('RN2', r.data('d'));
  assert(show(allBehind(r.state(), r.store(), b.gadget)) === show([]), `RN2: and the stored JSON too; got ${show(allBehind(r.state(), r.store(), b.gadget))}`);
});

test('RN3 [AC1]: after a second rename the property tree is in line, with neither older name', async () => {
  const { where, gadget } = await main();
  const w = W.start({ from: where, label: 'rename-tree-second-' });
  const c = gadget.concept.conceptHeader;
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'doodad', plural: 'doodads' }), get('d', 'describe-concept', { concept: c })]);
  r.data('n');
  inLine('RN3', r.data('d'));
  const s = r.state();
  const old = nodesOf(s, gadget).flatMap((k) => ['gadget', 'gizmo'].flatMap((x) => holding(W.jsonOf(s, k), x)));
  assert(old.length === 0 && show(allBehind(s, r.store(), gadget)) === show([]), `RN3: and nothing holds gadget or gizmo; got ${show(old)}`);
});

test("RN4 [AC2]: words written by hand stay, though they hold the old name, and the others follow", async () => {
  const { lamp, state, readL } = await main();
  const keys = childrenOf(state, lamp);
  const section = sectionOf(state, lamp);
  for (const [f, text] of [['name', MINE], ['weight', 'The weight of the lamp'], ['slug', SAID('light').slug], ['description', SAID('light').description]]) {
    const p = W.jsonOf(state, keys[f]).property;
    assert(p.description === text && p.schema.description === text && show(tagOf(state, keys[f], 'description')) === show([text]) && section.properties[f].description === text, `RN4 ${f}: ${text}, on the node and in the JSON Schema; got ${show([p, section.properties[f]])}`);
  }
  inLine('RN4', readL);
});

test('RN5 [AC3]: the Tapestry LMDB holds what the graph holds for every node, and the answer names none behind', async () => {
  const { gadget, lamp, gizmo, light, state, store, r } = await main();
  for (const [name, d, x] of [['gadget', gadget, gizmo], ['lamp', lamp, light]]) {
    assert(x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === show([]), `RN5 ${name} (${ADR} Decision 5): nothing is behind; got ${show(x.cacheNotRebuilt)}`);
    assert(show(allBehind(state, store, d)) === show([]), `RN5 ${name}: each entry is in line; got ${show(allBehind(state, store, d))}`);
  }
  const own = new Set(nodesOf(state, gadget));
  assert(r.puts.filter((k) => own.has(k)).length === own.size, `RN5: each of gadget's nodes is stored once; got ${r.puts.filter((k) => own.has(k)).length} for ${own.size}`);
});

test('RN6 [AC3]: a rebuild that starts from the stored entries keeps the new name', async () => {
  const { where, gadget, state } = await main();
  const w = W.start({ from: where, label: 'rename-tree-derive-' });
  const keys = nodesOf(state, gadget);
  const { derived } = F.offloadAndDerive(state, { lmdb: path.join(w.dir, 'lmdb'), derive: keys });
  for (const key of keys) {
    const { graphContext, ...data } = derived[key];
    assert(holding(data, 'gadget').length === 0, `RN6: ${W.nameOf(state, key)} rebuilt keeps the new name; got ${show(holding(data, 'gadget'))}`);
  }
  assert(derived[gadget.concept.conceptHeader].conceptHeader.oNames.singular === 'gizmo', 'RN6: the header says gizmo');
});

test('RN7 [AC3]: a description alone, or a slug alone, refreshes the header alone and leaves it in line', async () => {
  const b = await before();
  const c = b.gadget.concept.conceptHeader;
  for (const [id, body] of [['description', { description: 'New words.' }], ['slug', { slug: 'gadg' }]]) {
    const w = W.start({ from: b.where, label: `rename-tree-${id}-` });
    const r = W.run(w, [post('u', 'update-concept', { concept: c, ...body })]);
    const x = r.data('u');
    const called = r.calls.map((y) => y.key);
    const expectedPuts = r.calls.filter((y) => y.outcome === 'refreshed' && !y.unchanged).map((y) => y.key);
    const wantPuts = id === 'description' ? 1 : 0;
    assert(show(x.changed) === show([id]) && x.cacheOutOfDate === false && show(called) === show([c]) && show(r.puts) === show(expectedPuts) && r.puts.length === wantPuts, `RN7 ${id}: the header alone is refreshed, and stored only when its derived JSON changed; got ${show({ c: x.changed, calls: called.length, p: r.puts.length })}`);
    assert(show(allBehind(r.state(), r.store(), b.gadget)) === show([]), `RN7 ${id}: in line; got ${show(allBehind(r.state(), r.store(), b.gadget))}`);
  }
});

test("RN8 [AC4]: another author's property node stays as it is, and the rename lands", async () => {
  const b = await before();
  const key = childrenOf(b.state, b.gadget).slug;
  const w = W.start({ from: b.where, label: 'rename-tree-theirs-', edit: (s) => { s.nodes.find((n) => n.props.tapestryKey === key).props.pubkey = 'e'.repeat(64); } });
  const was = saysOf(W.stateOf(w), [key]);
  const r = W.run(w, [post('n', 'update-concept', { concept: b.gadget.concept.conceptHeader, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('n');
  assert(x.outcome === 'updated' && show(saysOf(r.state(), [key])) === show(was), `RN8 (${ADR} Decision 3): their node is untouched; got ${show(saysOf(r.state(), [key]))}`);
  assert(W.jsonOf(r.state(), childrenOf(r.state(), b.gadget).name).property.description === SAID('gizmo').name && show(ofKind(x, 'property-changed').map((c) => c.field).sort()) === show(['description', 'name']), `RN8: and the instance's own follow; got ${show(ofKind(x, 'property-changed').map((c) => c.field))}`);
});

test('RN9 [AC4]: a tangled property tree stays as it is, and the rename lands', async () => {
  const b = await before();
  const keys = childrenOf(b.state, b.gadget);
  // slug hangs under name as well as under the primary property.
  const w = W.start({ from: b.where, label: 'rename-tree-tangled-', edit: (s) => {
    const eid = (k) => s.nodes.find((n) => n.props.tapestryKey === k).eid;
    const like = s.rels.find((q) => q.type === 'IS_A_PROPERTY_OF');
    s.rels.push({ ...like, eid: 'rename-tree-tangle', from: eid(keys.slug), to: eid(keys.name) });
  } });
  const own = FIELDS.map((f) => keys[f]);
  const was = saysOf(W.stateOf(w), own);
  const c = b.gadget.concept.conceptHeader;
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmos' }), post('again', 'update-concept', { concept: c, name: 'gizmo' })]);
  const x = r.data('n');
  assert(x.outcome === 'updated' && x.concept.names.singular === 'gizmo' && x.cacheOutOfDate === false, `RN9 (${ADR} Decision 3): the rename lands; got ${show(x).slice(0, 300)}`);
  assert(show(saysOf(r.state(), own)) === show(was) && ofKind(x, 'property-changed').length === 0, 'RN9: and the property nodes are untouched');
  assert(r.data('again').outcome === 'unchanged' && r.data('again').cacheOutOfDate === false, 'RN9: the same names again answer unchanged');
});

test('RN10 [AC4]: a store write that fails leaves the rename standing, and its node named once', async () => {
  const b = await before();
  const key = childrenOf(b.state, b.gadget).slug;
  const w = W.start({ from: b.where, label: 'rename-tree-put-' });
  const c = b.gadget.concept.conceptHeader;
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmos' })], { driverOverGraph: { failPutFor: [key] } });
  const x = r.data('n');
  assert(x.outcome === 'updated' && x.change && x.cacheOutOfDate === true, `RN10: the rename stands, with its change entry; got ${show(x).slice(0, 300)}`);
  assert(show(x.cacheNotRebuilt.map((n) => [n.key, n.name, n.outcome])) === show([[key, 'slug', 'failed']]) && x.cacheNotRebuilt[0].why, `RN10: that node is named once, with why; got ${show(x.cacheNotRebuilt)}`);
  assert(allBehind(r.state(), r.store(), b.gadget).length === 1, `RN10: the others are in line; got ${show(allBehind(r.state(), r.store(), b.gadget))}`);
  // ADR Decision 6: the same names again retry it.
  const again = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmos' })]);
  assert(again.data('n').outcome === 'unchanged' && again.data('n').cacheOutOfDate === false && show(allBehind(again.state(), again.store(), b.gadget)) === show([]), `RN10: and the same names again bring it in line; got ${show(again.data('n').cacheNotRebuilt)}`);
});

test('RN11 [AC4]: the refusals are the same list, with the four of story #136, and there is still no guard', async () => {
  const decl = require(DECL);
  assert(show(decl.refusals.map((x) => [x.code, x.status])) === show([['nothing-to-change', 400], ['bad-name', 400], ['bad-description', 400], ['unknown-concept', 404], ['not-own-concept', 409], ['firmware-concept', 409], ['load-bearing', 409], ['firmware-slug', 409], ['name-keyed', 409], ['key-in-use', 409], ['not-installed', 409], ['format-in-use', 409], ['value-missing', 409], ['value-taken', 409], ['value-in-use', 409]]), `RN11: as before this story, and ADR 0136 Decision 6's four; got ${show(decl.refusals.map((x) => [x.code, x.status]))}`);
  assert(show(decl.guards) === show([]), 'RN11: no guard');
  assert(typeof decl.afterCommit === 'function', `RN11 (${ADR} Decision 5): the work after the commit is declared`);
});

test('RN12 [AC5]: one property-changed for each property node changed, was and now, and history finds it by the node', async () => {
  const { gadget, gizmo, light, state, was, where } = await main();
  const keys = childrenOf(state, gadget);
  const c = gadget.concept.conceptHeader;
  const listed = ofKind(gizmo, 'property-changed');
  assert(show(listed.map((x) => [x.concept, x.node, x.field, x.path])) === show(FIELDS.map((f) => [c, keys[f], f, [f]])), `RN12 (${ADR} Decision 7): the three, in the JSON Schema's order; got ${show(listed)}`);
  for (const x of listed) {
    const required = x.field !== 'description';
    assert(W.same(x.was, { schema: W.jsonOf(was, x.node).property.schema, required }) && W.same(x.now, { schema: W.jsonOf(state, x.node).property.schema, required }) && x.was.schema.description === SAID('gadget')[x.field], `RN12 ${x.field}: was and now, as a property write says them; got ${show(x)}`);
  }
  assert(show(ofKind(light, 'property-changed').map((x) => x.field)) === show(['slug', 'description']), `RN12: a node with words of its own isn't named; got ${show(ofKind(light, 'property-changed').map((x) => x.field))}`);
  assert(show(gizmo.change.changes.map((x) => x.change)) === show(['concept-updated', 'concept-updated', 'core-nodes-renamed', ...FIELDS.map(() => 'property-changed')]), `RN12: beside what a rename recorded before; got ${show(gizmo.change.changes.map((x) => x.change))}`);
  const h = W.run(where, [get('h', 'history', { node: keys.slug })]).data('h');
  assert(h.entries.some((e) => e.key === gizmo.change.key), `RN12: history by slug's node finds it; got ${show(h.entries).slice(0, 300)}`);
});

test('RN13 [AC6]: a concept left as a rename left it before is mended by its own names, and by set-schema', async () => {
  const m = await main();
  const { gadget } = m;
  const c = gadget.concept.conceptHeader;
  const kept = [...FIELDS.map((f) => childrenOf(m.was, gadget)[f])];
  const pp = gadget.concept.nodes.primaryProperty;
  // As it was left: the core nodes renamed; the property nodes, the primary property's piece and every entry not.
  const w = W.start({
    from: m.where,
    label: 'rename-tree-older-',
    edit: (s) => {
      for (const key of kept) {
        editJson(s, key, (j) => { j.property = W.jsonOf(m.was, key).property; });
        const old = tagOf(m.was, key, 'description')[0];
        const t = W.relsOf(s, { type: 'HAS_TAG', from: key }).map((q) => q.toNode).find((q) => q.props.type === 'description');
        s.nodes.find((n) => n.eid === t.eid).props.value = old;
      }
      editJson(s, pp, (j) => { const p = W.jsonOf(m.was, pp).property; j.property.schema = p.schema; j.property.description = p.description; });
    },
    entries: ROLES.map((r) => gadget.concept.nodes[r]).map((key) => [key, m.store0[key].data, { rebuiltFrom: 'derive:test' }]),
  });
  const start = W.stateOf(w);
  const r = W.run(w, [post('same', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('same');
  assert(x.outcome === 'unchanged' && x.change === null && x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === show([]), `RN13 (${ADR} Decision 6): unchanged, nothing recorded, nothing behind; got ${show(x).slice(0, 400)}`);
  assert(W.graphOf(r.state(), { stamps: false }) === W.graphOf(start, { stamps: false }), 'RN13: the graph says what it said');
  const all = nodesOf(r.state(), gadget);
  assert(show([...r.puts].sort()) === show([...all].sort()), `RN13: each of its nodes is stored once; got ${r.puts.length} for ${all.length}`);
  assert(show(allBehind(r.state(), r.store(), gadget)) === show([]), `RN13: every entry is in line; got ${show(allBehind(r.state(), r.store(), gadget))}`);
  const s = W.run(w, [get('was', 'describe-concept', { concept: c }), post('set', 'set-schema', { concept: c, schema: schemaOf(start, gadget) }), get('now', 'describe-concept', { concept: c })]);
  assert(s.data('was').treeInLine === false, 'RN13: the path under test ran: the property tree was behind');
  s.data('set');
  inLine('RN13', s.data('now'));
  assert(show(allBehind(s.state(), s.store(), gadget)) === show([]), `RN13: and its entries; got ${show(allBehind(s.state(), s.store(), gadget))}`);
});

test('RN14 [AC7]: the slug, the key, the labels, the addresses and the tapestryKeys are the same', async () => {
  const { gadget, gizmo, was, state } = await main();
  assert(gizmo.concept.slug === gadget.concept.slug && gizmo.concept.key === gadget.concept.key && gizmo.concept.address === gadget.concept.address && show(gizmo.concept.nodes) === show(gadget.concept.nodes), `RN14: as the answer says; got ${show(gizmo.concept)}`);
  assert(show(nodesOf(state, gadget)) === show(nodesOf(was, gadget)), 'RN14: the same nodes, with the same tapestryKeys');
  for (const key of nodesOf(was, gadget)) {
    const [a, b] = [W.nodeByKey(was, key), W.nodeByKey(state, key)];
    assert(a.props.uuid === b.props.uuid && show(a.labels) === show(b.labels) && show(tagOf(was, key, 'd')) === show(tagOf(state, key, 'd')) && show(tagOf(was, key, 'z')) === show(tagOf(state, key, 'z')), `RN14: ${W.nameOf(was, key)} keeps its address, labels, d and z tags`);
  }
  const ids = (s) => { const ch = W.jsonOf(s, gadget.concept.conceptHeader).conceptHeader; return show([ch.oSlugs, ch.oKeys, ch.oLabels]); };
  assert(ids(was) === ids(state), `RN14: its slugs, keys and labels stay; got ${ids(state)}`);
  assert(show(Object.keys(schemaOf(state, gadget).properties)) === show(['gadget']), "RN14: and its elements' section keeps its key");
});

test('RN15 [AC7]: a concept with no property nodes gains none, and its primary property follows', async () => {
  const f = W.fresh();
  // image is a built-in concept a firmware install gives no property node; renamed with firmware safety off.
  const pp = F.nodesAt(f.state, `39999:${TA}:image-primary-property`)[0].props.tapestryKey;
  const w = W.start({ label: 'rename-tree-none-' });
  const r = W.run(w, [post('n', 'update-concept', { concept: f.keys.image, name: 'photo', plural: 'photos' })]);
  const x = r.data('n');
  const s = r.state();
  assert(x.outcome === 'updated' && show(W.childrenOf(s, pp)) === show({}) && ofKind(x, 'property-changed').length === 0, `RN15: no property node is made; got ${show(W.childrenOf(s, pp))}`);
  assert(W.live(s).filter((n) => !n.labels.includes('GraphChange')).length === W.live(f.state).filter((n) => !n.labels.includes('GraphChange')).length, 'RN15: and no node at all');
  assert(W.jsonOf(s, pp).property.title === 'Photo' && !('schema' in W.jsonOf(s, pp).property), `RN15: the primary property follows as before, and gains no piece; got ${show(W.jsonOf(s, pp).property).slice(0, 300)}`);
  assert(x.cacheOutOfDate === false && behindIn(s, r.store(), pp) === null, `RN15: its stored JSON is in line; got ${show(x.cacheNotRebuilt)}`);
});

test('RN16: a property node in the older shape follows, and gains no piece', async () => {
  const b = await before();
  const key = childrenOf(b.state, b.gadget).slug;
  const w = W.start({ from: b.where, label: 'rename-tree-shape-', edit: (s) => editJson(s, key, (j) => { delete j.property.schema; }) });
  const r = W.run(w, [post('n', 'update-concept', { concept: b.gadget.concept.conceptHeader, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('n');
  const p = W.jsonOf(r.state(), key).property;
  assert(p.description === SAID('gizmo').slug && !('schema' in p) && show(tagOf(r.state(), key, 'description')) === show([SAID('gizmo').slug]), `RN16 (${ADR} Decision 1): its description follows, in its JSON and its tag; got ${show(p)}`);
  const c = ofKind(x, 'property-changed').find((q) => q.field === 'slug');
  assert(c && c.was.schema === null && c.now.schema === null && c.was.description === SAID('gadget').slug && c.now.description === SAID('gizmo').slug, `RN16: and the change entry says what it said, before and after; got ${show(c)}`);
});

test('RN17: a nested property that shares a key and a text with a top-level one stays', async () => {
  const { lamp, nested, was, state } = await main();
  assert(show(saysOf(state, [nested])) === show(saysOf(was, [nested])), `RN17: box.name says what it said; got ${show(W.jsonOf(state, nested).property)}`);
  assert(sectionOf(state, lamp).properties.box.properties.name.description === SAID('lamp').name, 'RN17: as the JSON Schema does');
});

test('RN18: a built-in concept with its property tree filled in is in line after a rename, firmware safety off', async () => {
  const relay = F.nodesAt(W.fresh().state, `39998:${TA}:nostr-relay`)[0].props.tapestryKey;
  const doc = W.jsonOf(W.fresh().state, F.nodesAt(W.fresh().state, `39999:${TA}:nostr-relay-schema`)[0].props.tapestryKey).jsonSchema;
  const w = W.start({ label: 'rename-tree-firmware-' });
  const r = W.run(w, [post('fill', 'set-schema', { concept: relay, schema: doc }), post('n', 'update-concept', { concept: relay, name: 'nostr server', plural: 'nostr servers' }), get('d', 'describe-concept', { concept: relay })]);
  assert(r.data('fill').caughtUp.added.length > 0, 'RN18: the path under test ran: its property nodes were made');
  assert(show(ofKind(r.data('n'), 'property-changed').map((c) => c.field)) === show(['slug']), `RN18: the one field whose text holds the name; got ${show(ofKind(r.data('n'), 'property-changed').map((c) => c.field))}`);
  inLine('RN18', r.data('d'));
});

test('RN19 [Decision 5]: each answer fits its declaration', async () => {
  const { where, gadget, gizmo } = await main();
  const schema = require(DECL).result.schema;
  for (const k of ['cacheOutOfDate', 'cacheNotRebuilt']) assert(schema.required.includes(k), `RN19: ${k} is always answered`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const again = W.run(W.start({ from: where }), [post('again', 'update-concept', { concept: gadget.concept.conceptHeader, name: 'gizmo' })]).data('again');
  assert(again.outcome === 'unchanged', 'RN19: the path under test ran');
  for (const x of [gizmo, again]) assert(valid(x), `RN19: its ${x.outcome} answer fits; got ${show(valid.errors).slice(0, 400)}`);
});

/** gadget's rename over a copy of the start whose graph edit(state, slug's key) changed → { x, state, was, key }. */
async function renamedAfter(label, edit) {
  const b = await before();
  const key = childrenOf(b.state, b.gadget).slug;
  const w = W.start({ from: b.where, label, edit: (s) => edit(s, key) });
  const was = saysOf(W.stateOf(w), [key]);
  const r = W.run(w, [post('n', 'update-concept', { concept: b.gadget.concept.conceptHeader, name: 'gizmo', plural: 'gizmos' })]);
  return { x: r.data('n'), state: r.state(), was, key, gadget: b.gadget };
}
const tagNode = (s, key, type) => { const t = W.relsOf(s, { type: 'HAS_TAG', from: key }).map((q) => q.toNode).find((q) => q.props.type === type); return s.nodes.find((n) => n.eid === t.eid); };

for (const type of ['json', 'description']) {
  test(`RN20 [AC4; review, finding 1] ${type}: a property node whose ${type} tag has no tapestryKey stays, and the rename lands`, async () => {
    const { x, state, was, key, gadget } = await renamedAfter(`rename-tree-keyless-${type}-`, (s, k) => { delete tagNode(s, k, type).props.tapestryKey; });
    assert(x.outcome === 'updated' && show(saysOf(state, [key])) === show(was), `RN20 (${ADR} Decision 3): it is untouched; got ${show(saysOf(state, [key]))}`);
    assert(W.jsonOf(state, childrenOf(state, gadget).name).property.description === SAID('gizmo').name, 'RN20: and the others follow');
  });
}

test("RN21 [AC2; review, finding 3]: a description tag stays with a node's JSON that says something else, and nothing is recorded for it", async () => {
  const { x, state, was, key } = await renamedAfter('rename-tree-apart-', (s, k) => editJson(s, k, (j) => { j.property.description = MINE; j.property.schema.description = MINE; }));
  assert(show(saysOf(state, [key])) === show(was) && !ofKind(x, 'property-changed').some((c) => c.node === key), `RN21: untouched, and not named; got ${show(ofKind(x, 'property-changed'))}`);
});

test("RN22 [review, finding 2]: an admin's rename that would change an element of a protected concept is refused, and the owner's lands", async () => {
  const b = await before();
  const key = childrenOf(b.state, b.gadget).slug;
  const w0 = W.start({ from: b.where, label: 'rename-tree-protected-' });
  const made = W.run(w0, [post('p', 'create-concept', { name: 'protected' }), post('v', 'create-concept', { name: 'vault' })]);
  const [p, v] = [made.data('p'), made.data('v')];
  const w = W.start({ from: w0, label: 'rename-tree-protected-', edit: (s) => {
    const eid = (k) => s.nodes.find((n) => n.props.tapestryKey === k).eid;
    const like = s.rels.find((q) => q.type === 'HAS_ELEMENT');
    s.rels.push({ ...like, eid: 'rename-tree-protected-1', from: eid(p.concept.nodes.superset), to: eid(v.concept.conceptHeader) });
    s.rels.push({ ...like, eid: 'rename-tree-protected-2', from: eid(v.concept.nodes.superset), to: eid(key) });
  } });
  const was = W.graphOf(W.stateOf(w));
  const body = { concept: b.gadget.concept.conceptHeader, name: 'gizmo', plural: 'gizmos' };
  const r = W.run(w, [post('admin', 'update-concept', body, 'admin')]);
  r.refused('admin', 403, 'protected-concept');
  assert(W.graphOf(r.state()) === was, 'RN22: nothing changed');
  assert(W.run(w, [post('owner', 'update-concept', body)]).data('owner').outcome === 'updated', "RN22: the owner's lands");
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
