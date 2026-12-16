'use strict';
/**
 * import file — which nodes' stored Tapestry JSON a real import rebuilds, worked out from its plan alone. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (AC2, AC3, AC5; owner
 *          decision 1)
 *   ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decision 1, the
 *          rebuild list; Decision 4, the answer's two new fields)
 *   Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Pure and stack-free: src/operations/catalog/import/_file.js's rebuildList(p, keyOf, { made, changed }) and answerOf,
 * required here, over plans written by hand in the shape plan() answers ({ toCreate, toChange, unchanged, reused, rels,
 * relsRemoved, relsChanged, restores }). Generic made-up names only.
 *
 *   RL1  rebuildList is exported, and answers one { key, name } per node, nothing else in an item
 *   RL2  the order: the keys made, in the order the writes returned them (not the plan's order); then the keys changed,
 *        in their order; then the ends of the relationships added, then of those removed, then of the links restored
 *   RL3  each key once, at its first place: a made node that also ends a new relationship, a changed node that also
 *        ends one, a node at the end of two relationships
 *   RL4  an end with no key here is skipped: a relationship end keyOf doesn't hold, a restored link with no otherKey
 *   RL5  left out on purpose: the ends of a relationship whose properties alone change, and an unchanged node no added,
 *        removed or restored relationship reaches
 *   RL6  the same file twice (all unchanged, no relationship to add, remove or restore): an empty list
 *   RL7  the names: a made, changed or unchanged file node's name as the plan reads it (its name, else tapestryValue,
 *        else its name tag), a reused node's name here, a restored link's far end its otherName, else null
 *   RL8  a restored link lists the file's node and the node outside the file at its far end, in either direction
 *   RL9  another author's node already here, at the end of a new relationship, is listed
 *   AO1  a real import's answer carries cacheRebuilt and cacheNotRebuilt as given, and cacheOutOfDate
 *   AO2  a dry run's answer carries none of cacheRebuilt, cacheNotRebuilt and cacheOutOfDate, even when given them
 *
 * EXPECTED at Test Design: RL1–RL9 and AO1 fail at the missing rebuildList or the missing answer fields; AO2 passes
 * today, as a guard (it also checks the answer was built, so it isn't vacuous).
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — the nodes whose stored JSON it rebuilds (the rebuild list)');

const TA = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);
const A = (slug, author = TA) => `39999:${author}:${slug}`;
const node = (slug, { name, tapestryValue, nameTag, author } = {}) => ({
  address: A(slug, author),
  kind: 39999,
  labels: ['ListItem'],
  properties: { ...(name ? { name } : {}), ...(tapestryValue ? { tapestryValue } : {}) },
  tags: [['d', slug], ...(nameTag ? [['name', nameTag]] : [])],
});
const rel = (from, type, to, properties = {}) => ({ from: from.address || from, type, to: to.address || to, properties, integers: [] });
const plan = (p) => ({ reused: [], toCreate: [], toChange: [], unchanged: [], rels: [], relsRemoved: [], relsChanged: [], restores: [], dropped: [], reports: [], ...p });

function F() {
  const mod = require(path.join(ROOT, 'src/operations/catalog/import/_file.js'));
  assert(typeof mod.rebuildList === 'function', 'src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)');
  return mod;
}
const keysOf = (list) => list.map((x) => x.key);

// ── a small world, by hand ──
const gear = node('gear', { name: 'Gear' });
const pulley = node('pulley', { tapestryValue: 'Pulley Value' });
const tagged = node('tagged', { nameTag: 'Tagged By Tag' });
const sprocket = node('sprocket', { name: 'Sprocket' });
const shelf = node('shelf', { name: 'Shelf' });
const blue = node('blue', { name: 'Blue Widgets' });
const cog = node('cog', { name: 'Cog' });
const widget = node('widget', { name: 'widget' });
const bench = node('bench', { name: 'Bench' });
const nameless = node('nameless');
const cat = node('cat', { name: 'cat, as the file has it', author: OTHER });
const OUTSIDE = A('concept-header-superset');
const K = {
  gear: 'k-gear', pulley: 'k-pulley', tagged: 'k-tagged', sprocket: 'k-sprocket', shelf: 'k-shelf', blue: 'k-blue', cog: 'k-cog',
  widget: 'k-widget', bench: 'k-bench', nameless: 'k-nameless', cat: 'k-cat', outside: 'k-outside',
};
const keyOf = new Map([
  [gear.address, K.gear], [pulley.address, K.pulley], [tagged.address, K.tagged], [sprocket.address, K.sprocket],
  [shelf.address, K.shelf], [blue.address, K.blue], [cog.address, K.cog], [widget.address, K.widget],
  [bench.address, K.bench], [nameless.address, K.nameless], [cat.address, K.cat],
]);
const changedOf = (n, key) => ({ node: n, key, name: n.properties.name || null, what: ['tags'] });
const restoreOf = (n, { direction = 'in', otherKey = K.outside, otherName = 'Shelf Of Concept Headers' } = {}) => ({
  node: n.address, name: n.properties.name || null, direction, type: 'HAS_ELEMENT', other: OUTSIDE, otherName, otherKey,
});

test('RL1 [Decision 1]: rebuildList is exported and answers one { key, name } per node', () => {
  const p = plan({ toCreate: [gear], toChange: [changedOf(sprocket, K.sprocket)] });
  const list = F().rebuildList(p, keyOf, { made: [K.gear], changed: [K.sprocket] });
  assert(Array.isArray(list), `it answers a list; got ${show(list)}`);
  assert(list.length === 2, `one item for each node made or changed; got ${show(list)}`);
  for (const x of list) assert(show(Object.keys(x).sort()) === show(['key', 'name']), `each item is { key, name } and nothing else; got ${show(x)}`);
});

test('RL2 [Decision 1]: made first in the order the writes returned them, then changed, then the ends of relationships added, removed and restored', () => {
  const p = plan({
    toCreate: [gear, pulley],
    toChange: [changedOf(sprocket, K.sprocket)],
    unchanged: [{ node: shelf, key: K.shelf }, { node: blue, key: K.blue }, { node: cog, key: K.cog }, { node: widget, key: K.widget }],
    rels: [rel(shelf, 'HAS_ELEMENT', sprocket)],
    relsRemoved: [rel(blue, 'HAS_ELEMENT', cog)],
    restores: [restoreOf(widget)],
  });
  // writeNodes groups by label, so the order it returns needn't be the plan's: pulley before gear here.
  const list = F().rebuildList(p, keyOf, { made: [K.pulley, K.gear], changed: [K.sprocket] });
  const keys = keysOf(list);
  assert(show(keys.slice(0, 3)) === show([K.pulley, K.gear, K.sprocket]), `the made, in the writes' order, then the changed; got ${show(keys)}`);
  const at = (k) => keys.indexOf(k);
  for (const k of [K.shelf, K.blue, K.cog, K.widget, K.outside]) assert(at(k) >= 3, `${k}, a relationship's end, comes after the made and changed; got ${show(keys)}`);
  assert(at(K.shelf) < Math.min(at(K.blue), at(K.cog)), `an added relationship's ends before a removed one's; got ${show(keys)}`);
  assert(Math.max(at(K.blue), at(K.cog)) < Math.min(at(K.widget), at(K.outside)), `a removed relationship's ends before a restored link's; got ${show(keys)}`);
  assert(keys.length === 8, `eight nodes in all; got ${show(keys)}`);
});

test('RL3 [Decision 1]: each key once, at its first place', () => {
  const p = plan({
    toCreate: [gear],
    toChange: [changedOf(sprocket, K.sprocket)],
    unchanged: [{ node: shelf, key: K.shelf }],
    rels: [rel(shelf, 'HAS_ELEMENT', gear), rel(shelf, 'HAS_ELEMENT', sprocket), rel(sprocket, 'CITES', gear)],
    relsRemoved: [rel(shelf, 'CITES', sprocket)],
  });
  const keys = keysOf(F().rebuildList(p, keyOf, { made: [K.gear], changed: [K.sprocket] }));
  assert(show(keys) === show([K.gear, K.sprocket, K.shelf]), `gear (made) and sprocket (changed) keep their first places, and shelf, at the end of three relationships, is listed once; got ${show(keys)}`);
});

test('RL4 [Decision 1]: an end with no key here is skipped', () => {
  const stray = A('not-keyed-here');
  const p = plan({
    unchanged: [{ node: shelf, key: K.shelf }, { node: widget, key: K.widget }],
    rels: [rel(shelf, 'HAS_ELEMENT', stray)],
    restores: [restoreOf(widget, { otherKey: null })],
  });
  const list = F().rebuildList(p, keyOf, { made: [], changed: [] });
  const keys = keysOf(list);
  assert(show(keys) === show([K.shelf, K.widget]), `the ends held here are listed and the rest skipped; got ${show(list)}`);
  assert(list.every((x) => typeof x.key === 'string' && x.key), `no item without a key; got ${show(list)}`);
});

test('RL5 [Decision 1]: the ends of a relationship whose properties alone change, and an unchanged node nothing reaches, are left out', () => {
  const p = plan({
    toCreate: [gear],
    unchanged: [{ node: cog, key: K.cog }, { node: sprocket, key: K.sprocket }, { node: bench, key: K.bench }],
    relsChanged: [rel(cog, 'CITES', sprocket, { weight: 9 })],
  });
  const keys = keysOf(F().rebuildList(p, keyOf, { made: [K.gear], changed: [] }));
  assert(show(keys) === show([K.gear]), `only the made node; not cog or sprocket (their relationship's weight alone changed), not bench; got ${show(keys)}`);
});

test('RL6 [AC3]: the same file twice gives an empty list', () => {
  const p = plan({ unchanged: [gear, sprocket, shelf, blue, cog].map((n) => ({ node: n, key: keyOf.get(n.address) })) });
  const list = F().rebuildList(p, keyOf, { made: [], changed: [] });
  assert(Array.isArray(list) && list.length === 0, `nothing to rebuild; got ${show(list)}`);
});

test('RL7 [Decision 1]: the names come from the plan', () => {
  const p = plan({
    toCreate: [gear, pulley, tagged],
    toChange: [changedOf(sprocket, K.sprocket)],
    unchanged: [{ node: shelf, key: K.shelf }, { node: nameless, key: K.nameless }, { node: widget, key: K.widget }],
    reused: [{ node: cat, key: K.cat, name: 'cat, as held here' }],
    rels: [rel(shelf, 'HAS_ELEMENT', nameless), rel(widget, 'CITES', cat)],
    restores: [restoreOf(widget, { otherName: 'Shelf Of Concept Headers' })],
  });
  const list = F().rebuildList(p, keyOf, { made: [K.gear, K.pulley, K.tagged], changed: [K.sprocket] });
  const nameOf = new Map(list.map((x) => [x.key, x.name]));
  const want = {
    [K.gear]: 'Gear', [K.pulley]: 'Pulley Value', [K.tagged]: 'Tagged By Tag', [K.sprocket]: 'Sprocket', [K.shelf]: 'Shelf',
    [K.nameless]: null, [K.widget]: 'widget', [K.cat]: 'cat, as held here', [K.outside]: 'Shelf Of Concept Headers',
  };
  for (const [k, name] of Object.entries(want)) {
    assert(nameOf.has(k), `${k} is listed; got ${show(list)}`);
    assert(nameOf.get(k) === name, `${k} is named ${show(name)}; got ${show(nameOf.get(k))}`);
  }
});

test('RL8 [Decision 1]: a restored link lists the file\'s node and the node outside the file, in either direction', () => {
  for (const direction of ['in', 'out']) {
    const p = plan({ unchanged: [{ node: widget, key: K.widget }], restores: [restoreOf(widget, { direction })] });
    const keys = keysOf(F().rebuildList(p, keyOf, { made: [], changed: [] }));
    assert(show([...keys].sort()) === show([K.outside, K.widget].sort()), `direction ${direction}: both ends; got ${show(keys)}`);
  }
});

test('RL9 [Decision 1]: another author\'s node already here, at the end of a new relationship, is listed', () => {
  const p = plan({ toCreate: [gear], reused: [{ node: cat, key: K.cat, name: 'cat, as held here' }], rels: [rel(gear, 'CITES', cat)] });
  const list = F().rebuildList(p, keyOf, { made: [K.gear], changed: [] });
  assert(show(keysOf(list)) === show([K.gear, K.cat]), `gear, then the reused cat at the far end of its new relationship; got ${show(list)}`);
});

const doc = { root: gear.address, nodes: [gear, sprocket] };
const answerExtra = (dryRun) => ({
  dryRun, keyOf, change: { id: 'change-1' }, landed: { nodes: 1, relationships: 0, nodesByLabel: {}, relationshipsByType: {} }, cacheOutOfDate: 1,
  cacheRebuilt: [{ key: K.gear, name: 'Gear' }],
  cacheNotRebuilt: [{ key: K.sprocket, name: 'Sprocket', outcome: 'failed', why: 'the store write broke' }],
});

test('AO1 [Decision 4]: a real import\'s answer carries cacheRebuilt, cacheNotRebuilt and cacheOutOfDate', () => {
  const { answerOf } = require(path.join(ROOT, 'src/operations/catalog/import/_file.js'));
  const out = answerOf(doc, plan({ toCreate: [gear], toChange: [changedOf(sprocket, K.sprocket)] }), answerExtra(false));
  assert(out.counts && out.counts.nodes === 1, `the answer was built; got ${show(out).slice(0, 300)}`);
  assert(show(out.cacheRebuilt) === show([{ key: K.gear, name: 'Gear' }]), `cacheRebuilt as given; got ${show(out.cacheRebuilt)}`);
  assert(show(out.cacheNotRebuilt) === show([{ key: K.sprocket, name: 'Sprocket', outcome: 'failed', why: 'the store write broke' }]), `cacheNotRebuilt as given; got ${show(out.cacheNotRebuilt)}`);
  assert(out.cacheOutOfDate === 1, `cacheOutOfDate as given; got ${show(out.cacheOutOfDate)}`);
});

test('AO2 [Decision 4]: a dry run\'s answer carries none of cacheRebuilt, cacheNotRebuilt and cacheOutOfDate', () => {
  const { answerOf } = require(path.join(ROOT, 'src/operations/catalog/import/_file.js'));
  const out = answerOf(doc, plan({ toCreate: [gear] }), answerExtra(true));
  assert(out.dryRun === true && out.counts && out.counts.nodes === 1, `the dry run's answer was built; got ${show(out).slice(0, 300)}`);
  for (const k of ['cacheRebuilt', 'cacheNotRebuilt', 'cacheOutOfDate', 'change', 'landed']) assert(!(k in out), `a dry run answers no ${k}; got ${show(out[k])}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
