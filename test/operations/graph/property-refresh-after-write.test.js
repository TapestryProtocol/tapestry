'use strict';
/**
 * The Tapestry LMDB kept up by the six property operations: add-property, update-property, remove-property, set-schema,
 * enumerate and unenumerate each refresh the nodes they wrote, after the commit. Its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/word-property-nodes/1-property-operations-accept-word.md (AC4; AC5's "a refused call
 *          changes neither the graph nor the Tapestry LMDB")
 *   ADR:   engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md
 *          (Decision 5, and Amendment 1, which the review brought)
 *   Plan:  engineering-team/stories/word-property-nodes/1-property-operations-accept-word.test-plan.md
 * The concept word itself is word-property-operations.test.js's.
 *
 * Stack-free, in two parts.
 *
 * With the stand-in (test/helpers/refreshFromGraphStub.js) over test/helpers/propertyGraph.js's seed, one harness run for
 * each write, so the graph can be read before and after it. The stand-in records each node asked for and the json tag the
 * graph held then. What must be refreshed isn't listed by hand: mustRefresh() works it out from the two graphs, as AC4
 * says it ("every node that write made or changed"), plus the two sets whose elements changed.
 *   PR1  each of the six, on tea house: exactly those nodes, once each, after the commit, in the ADR's order
 *   PR2  a write that changes nothing refreshes the concept's primary property, property nodes, JSON Schema node,
 *        property tree graph, property's superset and Properties Set, so a repeat retries a refresh that failed; the
 *        graph is as it was
 *   PR3  kept and failed: the write stands, cacheOutOfDate is true, and cacheNotRebuilt names those nodes and no other
 *   PR4  every refresh throws, or the derive step can't be loaded: the write stands and every node is named, with why
 *   PR5  the work after the commit never finishes: the answer still names every node that may be behind
 *   PR6  a dry run, and a removal already made: an empty list, and nothing refreshed
 *   PR7  a refused call refreshes nothing
 *   PR8  the internal command gets the same refresh and the same answer
 *   PR9  the declarations: cacheNotRebuilt and what cacheOutOfDate now means; every answer above fits its declaration
 *   PR10 the docs say it: BIBLE §29 and the operations' rows in docs/GRAPH_OPERATIONS_CATALOG.md
 *
 * With the REAL refresh, on a concept made on a fresh firmware install (test/helpers/wordPropertyFixtures.js):
 *   PR11 after each write, the Tapestry LMDB holds the JSON the graph has, for every node of the concept's property tree,
 *        its JSON Schema node, its property tree graph and both sets
 *   PR12 an entry the derive step didn't write is left byte for byte, and named kept; a store that can't be written leaves
 *        the write standing, and its node named failed; the same call again puts that right
 *   PR13 a write that puts the Properties Set in order (its label, its link under property's superset, or a property that
 *        was already there made its element) refreshes property's superset and every property node too (Amendment 1.1)
 *   PR14 a refresh of property's superset that failed is named, and the same call again puts it right; after a removal,
 *        set-schema with the concept's JSON Schema does (Amendment 1.2)
 *   PR15 a property taken out of a Properties Set another author wrote: that set's entry is refreshed (Amendment 1.4)
 *   PR16 a refresh whose store write landed and whose date write on the node failed is named, and the same call again
 *        leaves the node's tapestryJsonUpdatedAt equal to its entry's updatedAt; a further call writes nothing
 *
 * EXPECTED at round 2's Test Design: PR1 enumerate and unenumerate, PR2, PR13 and PR14 fail, since the lists of
 * Decision 5 lack those nodes, and PR9, at cacheOutOfDate's description. PR15 passes: it holds what no test held.
 *
 * EXPECTED at Test Design: all fail but PR7, a guard. PR1, PR2, PR6, PR8 and PR11 fail because no property operation
 * refreshes anything yet; PR3 to PR5 and PR12 at an answer with no cacheNotRebuilt; PR9 at the declaration; PR10 at the
 * docs.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const W = require('../../helpers/wordPropertyFixtures');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the Tapestry LMDB brought in line after the property operations (word-property-nodes #1)');
const ADR = 'ADR word-property-nodes/0001';
const SIX_OPS = ['add-property', 'update-property', 'remove-property', 'set-schema', 'enumerate', 'unenumerate'];
const DECL = (name) => path.join(ROOT, `src/operations/catalog/graph/${name}.js`);
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const post = W.post;

/* ───────────────────────── what a write must refresh ───────────────────────── */

const isTag = (n) => n.labels.includes('NostrEventTag');
const isOwnRecord = (n) => n.labels.includes('GraphChange');
const keyedNodes = (s) => new Map(s.nodes.filter((n) => !isTag(n) && !isOwnRecord(n) && n.props.tapestryKey).map((n) => [n.props.tapestryKey, n]));
const tagText = (s, n) => show(s.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => s.nodes.find((x) => x.eid === r.to)).map((t) => [t.props.type, t.props.value, t.props.value1 || '', t.props.value2 || '']).sort());
const elementsOf = (s, key) => { const n = P.node(s, key); return s.rels.filter((r) => n && r.from === n.eid && r.type === 'HAS_ELEMENT').map((r) => r.to).sort(); };
const coreKey = (s, header, type) => { const h = P.node(s, header); const r = s.rels.find((x) => x.to === h.eid && x.type === type); const n = r && s.nodes.find((x) => x.eid === r.from); return n ? n.props.tapestryKey : null; };
/** A concept's nodes the property writes keep, by role. */
const coreOf = (s, concept, propertySuperset) => ({
  primary: coreKey(s, concept, 'IS_THE_PRIMARY_PROPERTY_FOR'),
  schema: coreKey(s, concept, 'IS_THE_JSON_SCHEMA_FOR'),
  tree: coreKey(s, concept, 'IS_THE_PROPERTY_TREE_GRAPH_FOR'),
  propertiesSet: coreKey(s, concept, 'IS_THE_PROPERTIES_SET_FOR'),
  propertySuperset,
});

/** Every node a write made or changed (its labels, its properties or its tags), and each set whose elements changed. */
function mustRefresh(before, after, core) {
  const a = keyedNodes(before);
  const must = new Set();
  for (const [key, n] of keyedNodes(after)) {
    const was = a.get(key);
    if (!was || show([...was.labels].sort()) !== show([...n.labels].sort()) || !P.same(was.props, n.props) || tagText(before, was) !== tagText(after, n)) must.add(key);
  }
  for (const set of [core.propertySuperset, core.propertiesSet]) if (set && show(elementsOf(before, set)) !== show(elementsOf(after, set))) must.add(set);
  return must;
}
/** Decision 5's order: the primary property and property nodes, parents first; JSON Schema, tree graph; the two sets. */
function inOrder(keys, after, concept, core) {
  const tree = P.treeOf(after, concept);
  const place = (key) => {
    if (key === core.primary) return 0;
    const p = tree.find((x) => x.key === key);
    if (p) return p.path.length;
    const last = [core.schema, core.tree, core.propertySuperset, core.propertiesSet].indexOf(key);
    return last < 0 ? NaN : 1000 + last;
  };
  const places = keys.map(place);
  return { ok: places.every((x, i) => Number.isFinite(x) && (i === 0 || places[i - 1] <= x)), places };
}
const jsonTags = (s, key) => P.tags(s, key).filter((t) => (t.props || t).type === 'json').map((t) => (t.props || t).value);
const nameIn = (s, key) => { const n = P.node(s, key); return n ? n.props.name : null; };

/* ───────────────────────── runs with the stand-in ───────────────────────── */

const ROUTES = Object.fromEntries(SIX_OPS.map((n) => [n, n]));
function runOn(file, requests, { stub = {}, cli = [], preload = [] } = {}) {
  const raw = S.runHarness({ refreshStub: { ...stub, stateFile: file }, ...(preload.length ? { preload } : {}), scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  const a = S.answered(raw);
  return { ...a, calls: (raw.data && raw.data.runs && raw.data.runs.refreshFromGraph) || [] };
}
const dataOf = (r, id) => {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200; got ${x.status} ${show(x.body).slice(0, 500)}`);
  return x.body.data;
};
/** A copy of a state file in a folder of its own. */
function forkFile(file, label) {
  const to = path.join(tmp(label), 'graph.json');
  fs.copyFileSync(file, to);
  return to;
}

const ANSWERS = []; // [operation, answer's data], for PR9

/** The six on tea house, each a run of its own over the graph the one before left. */
const steps = once(async () => {
  const ctx = await P.prepare('property-refresh');
  const file = forkFile(ctx.file, 'property-refresh-steps-');
  const T = ctx.made.teaHouse.conceptHeader;
  const core = coreOf(S.readState(file), T, ctx.k.supersets.property);
  for (const [role, key] of Object.entries(core)) assert(key, `the setup's tea house has its ${role}`);
  const keyOf = (dotted) => { const p = P.treeOf(S.readState(file), T).find((x) => x.path.join('.') === dotted); return p ? p.key : P.NOBODY; };
  const out = {};
  const files = {};
  const step = (id, op, body) => {
    files[id] = forkFile(file, `property-refresh-${id}-`);
    const before = S.readState(file);
    const r = runOn(file, [post(id, ROUTES[op], body)]);
    out[id] = { op, before, after: S.readState(file), r, d: null };
    out[id].d = dataOf(r, id);
    ANSWERS.push([op, out[id].d]);
  };
  step('add', 'add-property', { concept: T, name: 'origin', type: 'object' });
  step('add-under', 'add-property', { concept: T, name: 'place', type: 'string', parent: keyOf('origin') });
  step('update', 'update-property', { property: keyOf('origin.place'), description: 'Where the leaves grew.' });
  step('update-required', 'update-property', { property: keyOf('origin'), required: true });
  step('enumerate', 'enumerate', { property: keyOf('origin.place'), source: ctx.made.gadget.conceptHeader });
  step('unenumerate', 'unenumerate', { property: keyOf('origin.place') });
  const given = P.copy(P.schemaDoc(S.readState(file), T));
  given.properties.teaHouse.properties.name.description = 'What the tea house is called';
  given.properties.teaHouse.properties.opened = { type: 'string' };
  delete given.properties.teaHouse.properties.description;
  given.properties.teaHouse.required = given.properties.teaHouse.required.filter((x) => x !== 'description');
  step('set', 'set-schema', { concept: T, schema: given });
  step('remove', 'remove-property', { property: keyOf('origin') });
  return { ctx, T, core, out, files, file, given };
});

const EXPECTED = {
  add: 'the first write on a concept: its fields caught up to nodes, and one added',
  'add-under': 'a field under another',
  update: "a field's description",
  'update-required': 'a field made required, which its parent says',
  set: 'a whole JSON Schema: one field added, one changed, one taken out',
  remove: 'a field and the one under it',
};
for (const [id, what] of Object.entries(EXPECTED)) {
  test(`PR1 [AC4] ${id} (${what}): every node the write made or changed is refreshed, once, after the commit, in order`, async () => {
    const { T, core, out } = await steps();
    const { before, after, r, d } = out[id];
    const must = mustRefresh(before, after, core);
    assert(must.size >= 2, `PR1 ${id}: the path under test ran: the write changed nodes; got ${must.size}`);
    const asked = r.calls.map((c) => c.key);
    const missing = [...must].filter((key) => !asked.includes(key));
    assert(missing.length === 0, `PR1 ${id} (${ADR} Decision 5): each node the write made or changed is refreshed; nobody refreshed ${show(missing.map((key) => nameIn(after, key)))} (asked for ${show(asked.map((key) => nameIn(after, key)))})`);
    assert(new Set(asked).size === asked.length && asked.length === must.size, `PR1 ${id}: once each, and no other node; got ${show(asked.map((key) => nameIn(after, key)))}`);
    const o = inOrder(asked, after, T, core);
    assert(o.ok, `PR1 ${id}: the primary property and property nodes, parents first, then the JSON Schema node, the property tree graph, property's superset and the Properties Set; got ${show(asked.map((key) => nameIn(after, key)))}`);
    for (const c of r.calls) assert(show([...c.json].sort()) === show(jsonTags(after, c.key).sort()), `PR1 ${id}: when ${nameIn(after, c.key)} is refreshed, the committed graph already holds its new JSON`);
    assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `PR1 ${id}: nothing is behind; got ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
  });
}

/** The concept's whole list, for a write that changed none of its nodes. */
function wholeList(state, T, core) {
  return new Set([core.primary, ...P.treeOf(state, T).map((p) => p.key), core.schema, core.tree, core.propertySuperset, core.propertiesSet]);
}
function refreshedWhole(id, r, after, T, core, d) {
  const want = wholeList(after, T, core);
  const asked = r.calls.map((c) => c.key);
  assert(show([...asked].sort()) === show([...want].sort()), `${id} (${ADR} Decision 5, "When the write changed none of these", and Amendment 1.2): it refreshes the concept's own nodes and property's superset, once each: ${show([...want].map((key) => nameIn(after, key)))}; got ${show(asked.map((key) => nameIn(after, key)))}`);
  assert(inOrder(asked, after, T, core).ok, `${id}: in the same order; got ${show(asked.map((key) => nameIn(after, key)))}`);
  assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `${id}: nothing is behind; got ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
}

for (const id of ['enumerate', 'unenumerate']) {
  test(`PR1 [AC4] ${id}: it changes a link and none of the concept's nodes, and still refreshes them`, async () => {
    const { T, core, out } = await steps();
    const { before, after, r, d } = out[id];
    assert(before.rels.length !== after.rels.length && mustRefresh(before, after, core).size === 0, `PR1 ${id}: the path under test ran: a link changed, and no node`);
    refreshedWhole(`PR1 ${id}`, r, after, T, core, d);
  });
}

/* ───────────────────────── a repeat, and what is left behind ───────────────────────── */

const repeats = once(async () => {
  const { ctx, T, core, files } = await steps();
  // The graph as it stood before the whole-schema step: origin (required) with place under it.
  const base = files.set;
  const s = S.readState(base);
  const place = P.treeOf(s, T).find((p) => p.path.join('.') === 'origin.place');
  const origin = P.treeOf(s, T).find((p) => p.path.join('.') === 'origin');
  const linked = files.unenumerate; // place takes its values from gadget here
  const cases = {
    'add-property': [base, { concept: T, name: 'place', type: 'string', description: 'Where the leaves grew.', parent: origin.key }, 'already-exists'],
    'update-property': [base, { property: place.key, description: 'Where the leaves grew.' }, 'unchanged'],
    'set-schema': [base, { concept: T, schema: P.schemaDoc(s, T) }, 'unchanged'],
    enumerate: [linked, { property: place.key, source: ctx.made.gadget.conceptHeader }, 'already-enumerated'],
    unenumerate: [base, { property: place.key }, 'not-enumerated'],
  };
  const out = {};
  for (const [op, [from, body, outcome]] of Object.entries(cases)) {
    const file = forkFile(from, `property-refresh-again-${op}-`);
    const before = S.readState(file);
    const r = runOn(file, [post(op, op, body)]);
    out[op] = { r, before, after: S.readState(file), outcome };
  }
  return { T, core, out, base, place, origin };
});
for (const op of ['add-property', 'update-property', 'set-schema', 'enumerate', 'unenumerate']) {
  test(`PR2 [AC4] ${op} again: it changes nothing, and refreshes the concept's nodes, so it retries a refresh that failed`, async () => {
    const { T, core, out } = await repeats();
    const { r, before, after, outcome } = out[op];
    const d = dataOf(r, op);
    ANSWERS.push([op, d]);
    assert(d.outcome === outcome && d.change === null, `PR2 ${op}: ${outcome}, with no change entry; got ${show({ outcome: d.outcome, change: d.change })}`);
    assert(P.same(P.graphOf(before), P.graphOf(after)), `PR2 ${op}: the graph is as it was`);
    refreshedWhole(`PR2 ${op}`, r, after, T, core, d);
  });
}

/** update-property on place, over the same graph each time, the refresh told how to go. */
const behind = once(async () => {
  const { T, core, base, place } = await repeats();
  const go = (id, opts, name = 'update-property', body = { property: place.key, description: `Changed, and ${id}.` }) => {
    const file = forkFile(base, `property-refresh-${id}-`);
    const before = S.readState(file);
    const r = runOn(file, [post(id, name, body)], opts);
    return { r, before, after: S.readState(file) };
  };
  // The hook itself fails, whatever it does inside: the declaration's afterCommit is one that throws.
  const broken = path.join(tmp('property-refresh-preload-'), 'afterCommitThrows.js');
  fs.writeFileSync(broken, `'use strict';\nconst d = require(${show(DECL('update-property'))});\nd.afterCommit = async () => { throw new Error('the test made the work after the commit fail'); };\n`);
  return {
    T,
    core,
    place,
    some: go('some', { stub: { byKey: { [core.schema]: 'kept', [place.key]: 'failed', [core.tree]: 'none' } } }),
    throws: go('throws', { stub: { throws: true } }),
    unloaded: go('unloaded', { preload: [W.DERIVE_FAILS] }),
    broken: go('broken', { preload: [broken] }),
  };
});
/** An entry of cacheNotRebuilt for each key, in `keys`' order: { key, name, outcome, why }. */
function named(id, d, after, want) {
  const got = d.cacheNotRebuilt;
  assert(Array.isArray(got), `${id} (${ADR} Decision 5): the answer has cacheNotRebuilt, a list; got ${show(got)}`);
  assert(show(got.map((x) => [x.key, x.outcome])) === show(want), `${id}: it names ${show(want.map(([key, o]) => [nameIn(after, key), o]))} and no other node; got ${show(got.map((x) => [x.name, x.outcome]))}`);
  for (const x of got) assert(show(Object.keys(x).sort()) === show(['key', 'name', 'outcome', 'why']) && x.name === nameIn(after, x.key) && typeof x.why === 'string' && x.why, `${id}: each with its key, its name, its outcome and why; got ${show(x)}`);
}
const saved = (id, x, place, words) => {
  const d = dataOf(x.r, id);
  ANSWERS.push(['update-property', d]);
  assert(d.outcome === 'updated' && d.change && P.json(x.after, place.key).property.schema.description === words, `${id}: the write stands, with its change entry; got ${show({ outcome: d.outcome, json: P.json(x.after, place.key) }).slice(0, 300)}`);
  return d;
};

test('PR3 [AC4]: an entry kept or not rebuilt leaves the write standing, and the answer names those nodes alone', async () => {
  const { place, core, some } = await behind();
  const d = saved('some', some, place, 'Changed, and some.');
  named('PR3', d, some.after, [[place.key, 'failed'], [core.schema, 'kept']]);
  assert(d.cacheOutOfDate === true, `PR3: cacheOutOfDate is true; got ${show(d.cacheOutOfDate)}`);
});

for (const id of ['throws', 'unloaded']) {
  test(`PR4 [AC4] ${id}: when nothing can be refreshed the write stands, and the answer names every node, with why`, async () => {
    const x = await behind();
    const d = saved(id, x[id], x.place, `Changed, and ${id}.`);
    const must = mustRefresh(x[id].before, x[id].after, x.core);
    assert(Array.isArray(d.cacheNotRebuilt), `PR4 ${id} (${ADR} Decision 5): the answer has cacheNotRebuilt, a list; got ${show(d.cacheNotRebuilt)}`);
    named(`PR4 ${id}`, d, x[id].after, d.cacheNotRebuilt.map((n) => [n.key, 'failed']));
    assert(show(d.cacheNotRebuilt.map((n) => n.key).sort()) === show([...must].sort()), `PR4 ${id}: every node it made or changed; got ${show(d.cacheNotRebuilt.map((n) => n.name))}`);
    assert(d.cacheOutOfDate === true, `PR4 ${id}: cacheOutOfDate is true; got ${show(d.cacheOutOfDate)}`);
  });
}

test('PR5 [Decision 5]: when the work after the commit breaks, the answer still names every node that may be behind', async () => {
  const x = await behind();
  const d = saved('broken', x.broken, x.place, 'Changed, and broken.');
  assert(x.broken.r.calls.length === 0, 'PR5: the path under test ran: nothing was refreshed');
  assert(Array.isArray(d.cacheNotRebuilt), `PR5: the answer has cacheNotRebuilt; got ${show(d.cacheNotRebuilt)}`);
  const must = mustRefresh(x.broken.before, x.broken.after, x.core);
  assert(show(d.cacheNotRebuilt.map((n) => n.key).sort()) === show([...must].sort()), `PR5: every node it made or changed is named; got ${show(d.cacheNotRebuilt.map((n) => n.name))}`);
});

/* ───────────────────────── when nothing is refreshed ───────────────────────── */

const quiet = once(async () => {
  const { T, base, origin, place } = await repeats();
  const file = forkFile(base, 'property-refresh-quiet-');
  const dry = runOn(file, [post('dry', 'remove-property', { property: origin.key, dryRun: true })]);
  const removed = runOn(file, [post('gone', 'remove-property', { property: place.key })]);
  const again = runOn(file, [post('again', 'remove-property', { property: place.key }), post('again-dry', 'remove-property', { property: place.key, dryRun: true })]);
  const at = S.readState(file);
  const refused = runOn(file, [
    post('r-add', 'add-property', { concept: T, name: 'name', type: 'number' }),
    post('r-update', 'update-property', { property: P.NOBODY, description: 'nobody' }),
    post('r-remove', 'remove-property', { property: P.NOBODY }),
    post('r-set', 'set-schema', { concept: T, schema: { type: 'object', properties: { teaHouse: { type: 'object' }, word: { type: 'object' } } } }),
    post('r-enumerate', 'enumerate', { property: origin.key, source: T }),
    post('r-unenumerate', 'unenumerate', { property: P.NOBODY }),
  ]);
  return { dry, removed, again, refused, at, after: S.readState(file) };
});

test('PR6 [Decision 5]: a dry run and a removal already made answer an empty list, and refresh nothing', async () => {
  const { dry, removed, again } = await quiet();
  assert(dataOf(removed, 'gone').outcome === 'removed' && removed.calls.length > 0, `PR6: the path under test ran: a real removal does refresh; got ${removed.calls.length} calls`);
  for (const [r, id, outcome] of [[dry, 'dry', 'would-remove'], [again, 'again', 'already-gone'], [again, 'again-dry', 'already-gone']]) {
    const d = dataOf(r, id);
    ANSWERS.push(['remove-property', d]);
    assert(d.outcome === outcome && show(d.cacheNotRebuilt) === show([]), `PR6 ${id}: ${outcome}, with an empty cacheNotRebuilt; got ${show({ outcome: d.outcome, n: d.cacheNotRebuilt })}`);
    assert(r.calls.length === 0, `PR6 ${id}: nothing is refreshed; got ${show(r.calls.map((c) => c.key))}`);
  }
});

test('PR7 [AC5]: a refused call refreshes nothing and changes nothing', async () => {
  const { refused, at, after } = await quiet();
  for (const id of ['r-add', 'r-update', 'r-remove', 'r-set', 'r-enumerate', 'r-unenumerate']) {
    const x = refused.req(id);
    assert(x.status >= 400 && x.body.success === false && x.body.code, `PR7 ${id}: refused; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  assert(refused.calls.length === 0, `PR7: nothing is refreshed; got ${show(refused.calls.map((c) => c.key))}`);
  assert(P.same(P.graphOf(at), P.graphOf(after)), 'PR7: the graph is as it was');
});

test('PR8 [AC4]: the internal command gets the same refresh and the same answer', async () => {
  const { core, base, place } = await repeats();
  const file = forkFile(base, 'property-refresh-cli-');
  const before = S.readState(file);
  const r = runOn(file, [], { stub: { byKey: { [core.schema]: 'kept' } }, cli: [{ id: 'cli', argv: ['graph', 'update-property', '--property', place.key, '--description', 'from the command'] }] });
  const c = r.cmd('cli');
  assert(c.code === 0, `PR8: the command answers; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(0, 200)}`);
  const body = JSON.parse(c.stdout);
  const d = body.data || body;
  const after = S.readState(file);
  assert(show(r.calls.map((x) => x.key).sort()) === show([...mustRefresh(before, after, core)].sort()), `PR8: the same nodes are refreshed; got ${show(r.calls.map((x) => nameIn(after, x.key)))}`);
  named('PR8', d, after, [[core.schema, 'kept']]);
  assert(d.cacheOutOfDate === true, 'PR8: and cacheOutOfDate is true');
});

/* ───────────────────────── what is declared and written down ───────────────────────── */

test('PR9 [Decision 5]: the six declare what they answer, and each answer above fits its declaration', async () => {
  await steps();
  await repeats();
  await behind();
  await quiet();
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  for (const name of SIX_OPS) {
    const schema = require(DECL(name)).result.schema;
    const c = schema.properties.cacheNotRebuilt;
    assert(c && c.type === 'array' && schema.required.includes('cacheNotRebuilt'), `PR9 ${name}: it declares cacheNotRebuilt, a list it always answers; got ${show(c)}`);
    assert(show(Object.keys(c.items.properties).sort()) === show(['key', 'name', 'outcome', 'why']) && show([...c.items.properties.outcome.enum].sort()) === show(['failed', 'kept']), `PR9 ${name}: each { key, name, outcome, why }, kept or failed, as import file's; got ${show(c.items)}`);
    assert(!/cache rebuild/.test(schema.properties.cacheOutOfDate.description), `PR9 ${name}: cacheOutOfDate no longer promises a cache rebuild to come; got ${show(schema.properties.cacheOutOfDate.description)}`);
    assert(/\bthis call refreshes\b/.test(schema.properties.cacheOutOfDate.description), `PR9 ${name} (${ADR} Amendment 1.3): cacheOutOfDate speaks for the nodes this call refreshes, not for every entry; got ${show(schema.properties.cacheOutOfDate.description)}`);
    const ajv = new Ajv({ allErrors: true, strict: false });
    const valid = ajv.compile(schema);
    const mine = ANSWERS.filter(([op]) => op === name);
    assert(mine.length > 0, `PR9 ${name}: the path under test ran: an answer to check`);
    for (const [, d] of mine) assert(valid(d), `PR9 ${name}: its ${d.outcome} answer fits its declaration; got ${show(valid.errors).slice(0, 400)}`);
  }
});

test('PR10 [ADR, Implementation notes "Docs"]: BIBLE §29 and the operations catalog say what the six now do', async () => {
  const bible = fs.readFileSync(path.join(ROOT, 'BIBLE.md'), 'utf8').split('\n').find((l) => l.includes('**What a write does after it commits.**'));
  assert(bible, 'PR10: BIBLE §29 has its paragraph "What a write does after it commits."');
  for (const name of SIX_OPS) assert(bible.includes(`\`${name}\``), `PR10: BIBLE §29 names ${name} among the operations that refresh after they commit`);
  const rows = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const row = (name) => { const l = rows.find((x) => x.startsWith(`| \`${name}\` |`)); assert(l, `PR10: the catalog has a row for ${name}`); return l; };
  for (const name of SIX_OPS) assert(row(name).includes('cacheNotRebuilt'), `PR10: the catalog's row for ${name} says what cacheNotRebuilt is`);
  assert(row('set-schema').includes('graph-context-kept'), "PR10: set-schema's row says what it refuses for word (graph-context-kept)");
  for (const name of ['set-schema', 'describe-concept']) assert(row(name).includes('graphContext'), `PR10: ${name}'s row says word's graphContext stands beside its section`);
});

/* ───────────────────────── the real refresh ───────────────────────── */

const real = once(async () => {
  const f = W.fresh();
  const where = W.start({ label: 'property-refresh-real-' });
  const made = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' }), post('widget', 'create-concept', { name: 'widget' })]);
  const G = made.data('gadget').concept;
  const go = (id, op, body) => { const r = W.run(where, [post(id, op, body)]); return { r, d: r.data(id), state: r.state(), store: r.store() }; };
  const at = (state, name) => W.childrenOf(state, G.nodes.primaryProperty)[name] || P.NOBODY;
  const out = {};
  out['add-property'] = go('add', 'add-property', { concept: G.conceptHeader, name: 'coat', type: 'string' });
  const coat = at(out['add-property'].state, 'coat');
  out['update-property'] = go('update', 'update-property', { property: coat, description: 'What it wears.', required: true });
  out.enumerate = go('enumerate', 'enumerate', { property: coat, source: made.data('widget').concept.conceptHeader });
  out.unenumerate = go('unenumerate', 'unenumerate', { property: coat });
  const doc = P.copy(W.jsonOf(out.unenumerate.state, G.nodes.jsonSchema).jsonSchema);
  doc.properties.gadget.properties.size = { type: 'object', properties: { width: { type: 'number' } } };
  delete doc.properties.gadget.properties.description;
  out['set-schema'] = go('set', 'set-schema', { concept: G.conceptHeader, schema: doc });
  out['remove-property'] = go('remove', 'remove-property', { property: coat });
  return { f, G, coat, where, out };
});

/** The links an entry's graphContext lists, and where the graph has them. */
const LINKS = [
  ['elementOf', 'HAS_ELEMENT', 'to', 'fromNode'],
  ['elements', 'HAS_ELEMENT', 'from', 'toNode'],
  ['parentSets', 'IS_A_SUPERSET_OF', 'to', 'fromNode'],
  ['childSets', 'IS_A_SUPERSET_OF', 'from', 'toNode'],
];
/** Where a node's stored entry differs from the graph: its json tag, the sets that hold it and, for a set, its elements and the sets above and below it. Words, or null. */
function behindIn(state, store, key) {
  const name = W.nameOf(state, key);
  const entry = store[key];
  if (!entry || !entry.data) return `${name} has no entry`;
  const json = W.jsonOf(state, key);
  // A set's deriver writes its wordTypes in an order of its own: the same types, so no difference here.
  const plain = (section, x) => (section === 'word' && x && Array.isArray(x.wordTypes) ? { ...x, wordTypes: [...x.wordTypes].sort() } : x);
  const differs = Object.keys(json).filter((section) => section !== 'graphContext' && !W.same(plain(section, entry.data[section]), plain(section, json[section])));
  if (differs.length) return `${name}'s entry differs from its json tag in ${differs.join(', ')}: ${show(entry.data[differs[0]]).slice(0, 200)} where the graph has ${show(json[differs[0]]).slice(0, 200)}`;
  const isSet = W.nodeByKey(state, key).labels.some((l) => l === 'Set' || l === 'Superset');
  for (const [list, type, end, other] of isSet ? LINKS : LINKS.slice(0, 1)) {
    const inGraph = W.relsOf(state, { type, [end]: key }).map((r) => r[other].props.tapestryKey).sort();
    const listed = (((entry.data.graphContext || {})[list] || {}).direct || []).map((x) => x.tapestryKey).sort();
    if (show(inGraph) !== show(listed)) return `${name}'s entry lists ${listed.length} in ${list} where the graph has ${inGraph.length}`;
  }
  return null;
}
for (const op of SIX_OPS) {
  test(`PR11 [AC4] ${op}, with the real refresh: the Tapestry LMDB holds the JSON the graph now has`, async () => {
    const { f, G, coat, out } = await real();
    const { d, state, store } = out[op];
    const walk = (key) => Object.values(W.childrenOf(state, key)).flatMap((x) => [x, ...walk(x)]);
    const tree = walk(G.nodes.primaryProperty);
    assert(tree.length >= 3 && tree.includes(coat) === (op !== 'remove-property'), `PR11 ${op}: the path under test ran: the concept has its property nodes; got ${tree.length}`);
    const problems = [G.nodes.primaryProperty, ...tree, G.nodes.jsonSchema, G.nodes.propertyTreeGraph, f.keys.propertySuperset, G.nodes.properties].map((key) => behindIn(state, store, key)).filter(Boolean);
    assert(problems.length === 0, `PR11 ${op}: ${problems.join('; ')}`);
    assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `PR11 ${op}: and the answer says nothing is behind; got ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
  });
}

test('PR12 [AC4]: the real guard leaves an entry that may hold what the graph doesn\'t, a failed store write is named, and a repeat puts it right', async () => {
  const { G, where } = await real();
  const w = W.start({ from: where, label: 'property-refresh-guard-' });
  // An entry nothing derived: what POST /api/tapestry-key/:key wrote, holding a note the graph doesn't have.
  const theirs = { word: { slug: 'gadget-schema', wordTypes: ['word', 'jsonSchema'] }, note: 'kept only here' };
  W.seedStore(w.dir, [[G.nodes.jsonSchema, theirs]]);
  const was = W.dumpStore(w.dir)[G.nodes.jsonSchema];
  const body = { concept: G.conceptHeader, name: 'hat', type: 'string' };
  const first = W.run(w, [post('hat', 'add-property', body)], { driverOverGraph: { failPutFor: [G.nodes.primaryProperty] } });
  const d = first.data('hat');
  const state = first.state();
  const hat = W.childrenOf(state, G.nodes.primaryProperty).hat;
  assert(d.outcome === 'added' && hat, 'PR12: the write stands');
  assert(Array.isArray(d.cacheNotRebuilt) && show(d.cacheNotRebuilt.map((x) => [x.key, x.outcome])) === show([[G.nodes.primaryProperty, 'failed'], [G.nodes.jsonSchema, 'kept']]), `PR12: the answer names the primary property (failed) and the JSON Schema node (kept), and no other; got ${show(d.cacheNotRebuilt)}`);
  assert(d.cacheOutOfDate === true && /derive step/.test(d.cacheNotRebuilt[1].why), `PR12: with why; got ${show(d.cacheNotRebuilt)}`);
  const store = first.store();
  assert(show(store[G.nodes.jsonSchema]) === show(was), `PR12: the entry that may hold what the graph doesn't is left byte for byte; got ${show(store[G.nodes.jsonSchema]).slice(0, 300)}`);
  assert(behindIn(state, store, hat) === null, `PR12: the others are in line; got ${behindIn(state, store, hat)}`);
  assert(behindIn(state, store, G.nodes.primaryProperty) !== null, "PR12's setup: the primary property's entry is behind");

  const again = W.run(w, [post('again', 'add-property', body)]);
  const e = again.data('again');
  assert(e.outcome === 'already-exists' && show(e.cacheNotRebuilt.map((x) => [x.key, x.outcome])) === show([[G.nodes.jsonSchema, 'kept']]), `PR12: the same call again leaves only the kept one behind; got ${show(e.cacheNotRebuilt)}`);
  assert(behindIn(again.state(), again.store(), G.nodes.primaryProperty) === null, 'PR12: and the primary property\'s entry is in line');
});

/* ───────────────────────── a Properties Set put in order, and property's superset (Amendment 1) ───────────────────────── */

/** gadget with coat, its entries in line, and the keys of its nodes. */
const settled = once(async () => {
  const f = W.fresh();
  const where = W.start({ label: 'property-refresh-settled-' });
  const G = W.run(where, [post('gadget', 'create-concept', { name: 'gadget' })]).data('gadget').concept;
  W.run(where, [post('coat', 'add-property', { concept: G.conceptHeader, name: 'coat', type: 'string' })]).data('coat');
  const again = W.run(where, [post('all', 'set-schema', { concept: G.conceptHeader, schema: W.jsonOf(W.stateOf(where), G.nodes.jsonSchema).jsonSchema })]);
  again.data('all');
  const N = G.nodes;
  const S0 = f.keys.propertySuperset;
  const props = (state) => W.childrenOf(state, N.primaryProperty);
  const doc = W.jsonOf(again.state(), N.jsonSchema).jsonSchema;
  return { f, G, N, S0, where, props, doc, coat: props(again.state()).coat };
});
/** `settled` with its Properties Set as a concept made before story graph-operations-first-slice #127 has it, in the parts named; the entries agree. */
function outOfOrder({ where, N, S0, props }, { label = false, link = false, elements = [] }) {
  const w = W.start({
    from: where,
    label: 'property-refresh-order-',
    edit: (state) => {
      const ps = W.nodeByKey(state, N.properties);
      if (label) ps.labels = ps.labels.filter((l) => l !== 'Set');
      const gone = new Set(elements.map((key) => W.nodeByKey(state, key).eid));
      const sup = W.nodeByKey(state, S0).eid;
      state.rels = state.rels.filter((r) => !(link && r.type === 'IS_A_SUPERSET_OF' && r.from === sup && r.to === ps.eid) && !(r.type === 'HAS_ELEMENT' && r.from === ps.eid && gone.has(r.to)));
    },
  });
  const store = W.dumpStore(w.dir);
  const without = (key, list, out) => { const data = P.copy(store[key].data); data.graphContext[list].direct = data.graphContext[list].direct.filter((x) => !out.includes(x.tapestryKey)); return [key, data, { rebuiltFrom: store[key].rebuiltFrom }]; };
  const entries = elements.map((key) => without(key, 'elementOf', [N.properties]));
  if (link) entries.push(without(S0, 'childSets', [N.properties]));
  if (elements.length) entries.push(without(N.properties, 'elements', elements));
  if (entries.length) W.seedStore(w.dir, entries);
  return w;
}
const everyNode = (x, state) => [x.N.primaryProperty, ...Object.values(x.props(state))];

const ORDER = {
  'set-schema, the same JSON Schema': [{ label: true, link: true, all: true }, (x) => ['set-schema', { concept: x.G.conceptHeader, schema: x.doc }], []],
  'update-property': [{ label: true, link: true, all: true }, (x) => ['update-property', { property: x.coat, description: 'What it wears.' }], ['jsonSchema']],
  'add-property': [{ label: true, link: true, all: true }, (x) => ['add-property', { concept: x.G.conceptHeader, name: 'hat', type: 'string' }], ['jsonSchema', 'propertyTreeGraph']],
  'set-schema, only the link missing': [{ link: true }, (x) => ['set-schema', { concept: x.G.conceptHeader, schema: x.doc }], []],
  'set-schema, only the label missing': [{ label: true }, (x) => ['set-schema', { concept: x.G.conceptHeader, schema: x.doc }], []],
  'set-schema, one property not yet its element': [{ one: true }, (x) => ['set-schema', { concept: x.G.conceptHeader, schema: x.doc }], []],
  'add-property, beside one property not yet its element': [{ one: true }, (x) => ['add-property', { concept: x.G.conceptHeader, name: 'hat', type: 'string' }], ['jsonSchema', 'propertyTreeGraph']],
};
for (const [what, [lacks, call, core]] of Object.entries(ORDER)) {
  test(`PR13 [AC4, Amendment 1.1] ${what}: putting the Properties Set in order leaves every entry in line`, async () => {
    const x = await settled();
    const w = outOfOrder(x, { ...lacks, elements: lacks.all ? everyNode(x, W.stateOf(x.where)) : lacks.one ? [x.coat] : [] });
    const [op, body] = call(x);
    const r = W.run(w, [post('go', op, body)]);
    const d = r.data('go');
    const state = r.state();
    const store = r.store();
    const ps = d.propertiesSet;
    const made = everyNode(x, state).length - everyNode(x, W.stateOf(x.where)).length;
    const joined = lacks.all ? everyNode(x, state).length : (lacks.one ? 1 : 0) + made;
    assert(ps && ps.labelled === !!lacks.label && ps.linked === !!lacks.link && ps.elementsAdded === joined, `PR13 ${what}: the path under test ran: the write put the set in order; got ${show(ps)}`);
    const nodes = everyNode(x, state);
    const problems = [...nodes, x.N.jsonSchema, x.N.propertyTreeGraph, x.S0, x.N.properties].map((key) => behindIn(state, store, key)).filter(Boolean);
    assert(problems.length === 0, `PR13 ${what} (${ADR} Amendment 1.1): ${problems.join('; ')}; the answer said ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
    const want = [...nodes, ...core.map((k) => x.N[k]), x.S0, x.N.properties];
    const names = (keys) => show(keys.map((key) => W.nameOf(state, key)));
    const called = r.calls.map((c) => c.key);
    assert(names([...called].sort()) === names([...want].sort()), `PR13 ${what}: refreshed once each, and no other node: ${names(want)}; got ${names(called)}`);
    assert(called[0] === x.N.primaryProperty && names(called.slice(nodes.length)) === names(want.slice(nodes.length)), `PR13 ${what}: the property nodes first, the primary property before them; then ${names(want.slice(nodes.length))}; got ${names(called)}`);
    const expectedPuts = r.calls.filter((c) => c.outcome === 'refreshed' && !c.unchanged).map((c) => c.key);
    assert(names(r.puts) === names(expectedPuts), `PR13 ${what}: writes only changed entries, in refresh order: ${names(expectedPuts)}; got ${names(r.puts)}`);
    assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `PR13 ${what}: nothing is behind; got ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
  });
}

test('PR14 [AC4, Amendment 1.2]: a refresh of property\'s superset that failed is named, and a repeat puts it right', async () => {
  const x = await settled();
  const w = W.start({ from: x.where, label: 'property-refresh-superset-' });
  const NAME = 'superset for the concept of properties';
  const failing = { driverOverGraph: { failPutFor: [x.S0] } };
  const isNamed = (id, d) => assert(show(d.cacheNotRebuilt.map((n) => [n.key, n.name, n.outcome])) === show([[x.S0, NAME, 'failed']]) && d.cacheOutOfDate === true, `PR14 ${id}: the answer names property's superset, by its name, and no other; got ${show(d.cacheNotRebuilt)}`);
  const inLine = (id, r, d) => {
    assert(show(d.cacheNotRebuilt) === show([]) && d.cacheOutOfDate === false, `PR14 ${id}: the answer says nothing is behind; got ${show(d.cacheNotRebuilt)}`);
    const problem = behindIn(r.state(), r.store(), x.S0);
    assert(problem === null, `PR14 ${id} (${ADR} Amendment 1.2): and it is so; got ${problem}`);
  };
  const body = { concept: x.G.conceptHeader, name: 'hat', type: 'string' };
  const first = W.run(w, [post('hat', 'add-property', body)], failing);
  isNamed('add-property', first.data('hat'));
  assert(behindIn(first.state(), first.store(), x.S0) !== null, "PR14's setup: the superset's entry is behind");
  const still = W.run(w, [post('still', 'add-property', body)], failing);
  isNamed('add-property again, failing again', still.data('still'));
  const again = W.run(w, [post('again', 'add-property', body)]);
  assert(again.data('again').outcome === 'already-exists', 'PR14: the path under test ran: a repeat');
  inLine('add-property again', again, again.data('again'));

  const hat = x.props(again.state()).hat;
  const gone = W.run(w, [post('gone', 'remove-property', { property: hat })], failing);
  isNamed('remove-property', gone.data('gone'));
  const doc = W.jsonOf(gone.state(), x.N.jsonSchema).jsonSchema;
  const set = W.run(w, [post('set', 'set-schema', { concept: x.G.conceptHeader, schema: doc })]);
  assert(set.data('set').outcome === 'unchanged', `PR14: the path under test ran: the same JSON Schema; got ${set.data('set').outcome}`);
  inLine('set-schema after a removal', set, set.data('set'));
});

test('PR15 [AC4, Amendment 1.4]: a property taken out of a Properties Set another author wrote leaves that set\'s entry in line', async () => {
  const x = await settled();
  const w = W.start({ from: x.where, label: 'property-refresh-other-', edit: (state) => { W.nodeByKey(state, x.N.properties).props.pubkey = 'e'.repeat(64); } });
  const r = W.run(w, [post('gone', 'remove-property', { property: x.coat })]);
  const d = r.data('gone');
  assert(d.outcome === 'removed' && d.propertiesSet === null, `PR15: the path under test ran: the write left another author's set as it is; got ${show({ o: d.outcome, ps: d.propertiesSet })}`);
  const problems = [x.S0, x.N.properties].map((key) => behindIn(r.state(), r.store(), key)).filter(Boolean);
  assert(problems.length === 0, `PR15 (${ADR} Amendment 1.4): ${problems.join('; ')}`);
});

test('PR16 [AC4, Decision 5]: a refresh whose date write failed is named, and a repeat dates the node as its entry is dated', async () => {
  const x = await settled();
  const key = x.N.primaryProperty;
  const OLD = 1600000000; // before any date this run writes, so the node's date and its entry's differ
  const w = W.start({ from: x.where, label: 'property-refresh-date-', edit: (state) => { W.nodeByKey(state, key).props.tapestryJsonUpdatedAt = OLD; } });
  const dates = (r) => ({ node: W.nodeByKey(r.state(), key).props.tapestryJsonUpdatedAt, entry: r.store()[key].updatedAt });
  const body = { concept: x.G.conceptHeader, name: 'hat', type: 'string' };
  const first = W.run(w, [post('hat', 'add-property', body)], { driverOverGraph: { failDateFor: [key] } });
  const d = first.data('hat');
  assert(d.outcome === 'added' && d.cacheOutOfDate === true && show(d.cacheNotRebuilt.map((n) => [n.key, n.outcome])) === show([[key, 'failed']]), `PR16: the write stands and names the primary property, failed; got ${show({ o: d.outcome, n: d.cacheNotRebuilt })}`);
  const was = dates(first);
  assert(behindIn(first.state(), first.store(), key) === null && was.node === OLD && was.entry > OLD, `PR16's setup: the entry is written and the node keeps its date; got ${show(was)}`);

  const again = W.run(w, [post('again', 'add-property', body)]);
  const e = again.data('again');
  assert(e.outcome === 'already-exists' && e.cacheOutOfDate === false && show(e.cacheNotRebuilt) === show([]), `PR16: the same call again says nothing is behind; got ${show({ o: e.outcome, n: e.cacheNotRebuilt })}`);
  const now = dates(again);
  assert(now.node === now.entry, `PR16: and the node's date is its entry's; got ${show(now)}`);

  const third = W.run(w, [post('third', 'add-property', body)]);
  assert(third.data('third').outcome === 'already-exists' && third.calls.some((c) => c.key === key), 'PR16: the path under test ran: a further call refreshes the primary property');
  assert(show(third.puts) === show([]) && show(dates(third)) === show(now), `PR16: a further call writes nothing; got ${show({ puts: third.puts.length, dates: dates(third) })}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
