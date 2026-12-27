'use strict';
/**
 * Checks that cypherEngine.js's incremental per-statement property index matches a full scan of
 * state.nodes (same nodes, same order) after every mutation, keeps handed-out lists immutable,
 * enforces uniqueness rules against current values, and never leaks across statements.
 *
 * Auto-discovered by the gate under test/operations/ (no registry entry needed).
 */

const S = require('../helpers/graphOpsSuite');
const E = require('../helpers/cypherEngine');

const { assert, show } = S;
const { test, run } = S.makeSuite('operations: cypherEngine incremental property index');
const { Graph, plainValue } = E;

const zeroCounters = () => ({
  nodesCreated: 0, nodesDeleted: 0, relationshipsCreated: 0, relationshipsDeleted: 0,
  propertiesSet: 0, labelsAdded: 0, labelsRemoved: 0,
});

function scanByProp(state, prop, value) {
  if (value === null || value === undefined || typeof value === 'object') return null;
  const want = `${typeof value}:${value}`;
  const out = [];
  for (const x of state.nodes) {
    const v = plainValue(x.props[prop]);
    if (v === null || typeof v === 'object') continue;
    if (`${typeof v}:${v}` === want) out.push(x);
  }
  return out;
}

function assertMatchesScan(g, state, prop, values, label) {
  for (const val of values) {
    const got = g.byProp(prop, val);
    const want = scanByProp(state, prop, val);
    if (want === null) {
      assert(got === null, `${label} ${prop}=${show(val)}: expected null, got ${show(got)}`);
      continue;
    }
    assert(Array.isArray(got) && got.length === want.length,
      `${label} ${prop}=${show(val)}: length mismatch got=${got && got.length} want=${want.length}`);
    for (let i = 0; i < want.length; i++) {
      assert(got[i] === want[i],
        `${label} ${prop}=${show(val)}[${i}]: node identity/order mismatch got=eid:${got[i] && got[i].eid} want=eid:${want[i].eid}`);
    }
  }
}

function makeBaseState() {
  return {
    nextEid: 10,
    nodes: [
      { eid: 1, labels: ['TapestryNode', 'Item'], props: { tapestryKey: 'k1', grp: 'a', num: 42, tags: ['x'] } },
      { eid: 2, labels: ['TapestryNode', 'Item'], props: { tapestryKey: 'k2', grp: 'b', num: { $int: '42' } } },
      { eid: 3, labels: ['TapestryNode', 'Item'], props: { tapestryKey: 'k3', grp: 'a', num: 7 } },
    ],
    rels: [
      { eid: 4, type: 'LINK', from: 1, to: 2, props: { grp: 'a', num: 42 } },
    ],
  };
}

test('CIX1: property set, change, same value, and remove stay equal to scan in exact state.nodes order', () => {
  const state = makeBaseState();
  const g = new Graph(state, zeroCounters());
  const [n1, n2, n3] = state.nodes;
  const grpVals = ['a', 'b', 'c', 'd', null, undefined, ['x']];
  const keyVals = ['k1', 'k2', 'k3', 'k4', 'k1-new'];

  assertMatchesScan(g, state, 'grp', grpVals, 'init');
  assertMatchesScan(g, state, 'tapestryKey', keyVals, 'init');

  // Set into empty bucket
  g.setProp(n2, 'grp', 'c');
  assertMatchesScan(g, state, 'grp', grpVals, 'set-empty-bucket');

  // Change earlier node into existing non-empty bucket: must stay before n3 in state.nodes order
  g.setProp(n2, 'grp', 'a');
  assertMatchesScan(g, state, 'grp', grpVals, 'move-earlier-into-nonempty-bucket');
  assert(g.byProp('grp', 'a').map((x) => x.eid).join(',') === '1,2,3',
    `expected eid order 1,2,3; got ${g.byProp('grp', 'a').map((x) => x.eid).join(',')}`);

  // Set to same value
  g.setProp(n1, 'grp', 'a');
  assertMatchesScan(g, state, 'grp', grpVals, 'set-same');

  // Change key and confirm old bucket drops it
  g.setProp(n1, 'tapestryKey', 'k1-new');
  assertMatchesScan(g, state, 'tapestryKey', keyVals, 'change-key');
  assert(g.byProp('tapestryKey', 'k1').length === 0, 'old tapestryKey bucket must be empty after change');

  // Remove property with null and undefined
  g.setProp(n2, 'grp', null);
  assertMatchesScan(g, state, 'grp', grpVals, 'remove-null');
  g.setProp(n3, 'grp', undefined);
  assertMatchesScan(g, state, 'grp', grpVals, 'remove-undefined');
});

test('CIX2: addNode lands last, removeNode leaves every indexed list, labels and rel props leave indexes intact', () => {
  const state = makeBaseState();
  const g = new Graph(state, zeroCounters());
  const [n1, n2] = state.nodes;
  const rel = state.rels[0];
  const grpVals = ['a', 'b', 'c'];
  const keyVals = ['k1', 'k2', 'k3', 'k4', 'k5'];

  // Warm both indexes
  const grpMapRef = g.index.get('grp') || (g.byProp('grp', 'a'), g.index.get('grp'));
  g.byProp('tapestryKey', 'k1');
  const keyMapRef = g.index.get('tapestryKey');

  // Add node with and without indexed properties
  const n4 = g.addNode(['TapestryNode', 'Item'], { tapestryKey: 'k4', grp: 'a', num: 42 });
  const n5 = g.addNode(['TapestryNode'], { tapestryKey: 'k5' });
  assert(g.index.get('grp') === grpMapRef && g.index.get('tapestryKey') === keyMapRef,
    'addNode should update existing indexes without dropping them');
  assertMatchesScan(g, state, 'grp', grpVals, 'after-addNode');
  assertMatchesScan(g, state, 'tapestryKey', keyVals, 'after-addNode');
  const grpA = g.byProp('grp', 'a');
  assert(grpA[grpA.length - 1] === n4, 'newly added node must appear last in index list');
  assert(g.byProp('tapestryKey', 'k4')[0] === n4 && g.byProp('tapestryKey', 'k5')[0] === n5,
    'newly added nodes must be indexed by tapestryKey');

  // Label add/remove must not clear indexes
  g.addLabel(n1, 'Extra');
  g.removeLabel(n1, 'Extra');
  assert(g.index.get('grp') === grpMapRef && g.index.get('tapestryKey') === keyMapRef,
    'label add/remove must not clear node property indexes');
  assertMatchesScan(g, state, 'grp', grpVals, 'after-labels');

  // Relationship property write must not clear or pollute node indexes
  g.setProp(rel, 'grp', 'c');
  g.setProp(rel, 'tapestryKey', 'k1');
  assert(g.index.get('grp') === grpMapRef && g.index.get('tapestryKey') === keyMapRef,
    'relationship setProp must not clear node property indexes');
  assertMatchesScan(g, state, 'grp', grpVals, 'after-rel-setProp');
  assertMatchesScan(g, state, 'tapestryKey', keyVals, 'after-rel-setProp');

  // Delete node must remove it from every indexed property list
  g.removeNode(n1, true);
  assertMatchesScan(g, state, 'grp', grpVals, 'after-removeNode-n1');
  assertMatchesScan(g, state, 'tapestryKey', keyVals, 'after-removeNode-n1');
  g.removeNode(n2, true);
  assertMatchesScan(g, state, 'grp', grpVals, 'after-removeNode-n2');
  assertMatchesScan(g, state, 'tapestryKey', keyVals, 'after-removeNode-n2');
});

test('CIX3: numeric values stored as number and $int share one bucket and objects stay unindexed', () => {
  const state = makeBaseState();
  const g = new Graph(state, zeroCounters());
  const numVals = [42, 7, 99, null, [1, 2]];

  assertMatchesScan(g, state, 'num', numVals, 'init-num');
  assert(g.byProp('num', 42).map((x) => x.eid).join(',') === '1,2',
    '42 and { $int: "42" } must land in the same bucket in state.nodes order');

  // Set same numeric value in alternate form
  g.setProp(state.nodes[0], 'num', { $int: '42' });
  assertMatchesScan(g, state, 'num', numVals, 'alt-form-same');

  // Change to object/array: must leave numeric bucket
  g.setProp(state.nodes[1], 'num', [1, 2]);
  assertMatchesScan(g, state, 'num', numVals, 'change-to-array');
  assert(g.byProp('num', 42).map((x) => x.eid).join(',') === '1', 'array value must not stay in numeric bucket');

  // Add node with $int
  const n4 = g.addNode(['TapestryNode'], { num: { $int: '42' } });
  assertMatchesScan(g, state, 'num', numVals, 'add-stored-int');
  assert(g.byProp('num', 42)[1] === n4, 'new $int node must appear last');
});

test('CIX4: previously handed-out list never mutates on subsequent addNode, setProp, or removeNode', () => {
  const state = makeBaseState();
  const g = new Graph(state, zeroCounters());
  const assertUnchanged = (list, snap, msg) => {
    assert(list.length === snap.length && list.every((n, i) => n === snap[i]), msg);
  };

  const held1 = g.byProp('grp', 'a');
  const snap1 = [...held1];
  assert(snap1.length === 2, `expected 2 nodes initially in grp=a; got ${snap1.length}`);

  g.addNode(['TapestryNode'], { tapestryKey: 'k9', grp: 'a' });
  assertUnchanged(held1, snap1, 'handed-out list mutated after addNode');

  const toChange = state.nodes[0];
  const held2 = g.byProp('grp', 'a');
  const snap2 = [...held2];
  assert(snap2.includes(toChange), 'list taken before setProp must hold the node whose property changes');

  g.setProp(toChange, 'grp', 'z');
  assertUnchanged(held2, snap2, 'fresh handed-out list mutated after setProp');
  assertUnchanged(held1, snap1, 'earlier handed-out list mutated after setProp');

  const toRemove = state.nodes[2];
  const held3 = g.byProp('grp', 'a');
  const snap3 = [...held3];
  assert(snap3.includes(toRemove), 'list taken before removeNode must hold the node to remove');

  g.removeNode(toRemove, true);
  assertUnchanged(held3, snap3, 'fresh handed-out list mutated after removeNode');
  assertUnchanged(held2, snap2, 'second handed-out list mutated after removeNode');
  assertUnchanged(held1, snap1, 'first handed-out list mutated after removeNode');

  assertMatchesScan(g, state, 'grp', ['a', 'b', 'z'], 'after-held-mutations');
});

test('CIX5: uniqueness rules stay enforced within one statement, across UNWIND rows, and allow reusing a vacated value', () => {
  const state = {
    nextEid: 1,
    nodes: [
      { eid: 1, labels: ['NostrEvent', 'TapestryNode'], props: { id: 'ev1', uuid: 'u1', tapestryKey: 't1' } },
    ],
    rels: [],
  };
  state.nextEid = 2;

  // Duplicate id inside one CREATE statement (after another write in same statement)
  let caught1 = null;
  try {
    E.run(state, "CREATE (a:NostrEvent:TapestryNode {id: 'ev2', uuid: 'u2', tapestryKey: 't2'}) CREATE (b:NostrEvent:TapestryNode {id: 'ev2', uuid: 'u3', tapestryKey: 't3'})");
  } catch (e) { caught1 = e; }
  assert(caught1 && caught1.code === 'Neo.ClientError.Schema.ConstraintValidationFailed',
    `expected ConstraintValidationFailed for duplicate NostrEvent.id; got ${show(caught1 && caught1.code)}`);
  assert(state.nodes.length === 1, 'failed statement must leave state unchanged');

  // Duplicate tapestryKey across two UNWIND rows
  let caught2 = null;
  try {
    E.run(state, "UNWIND ['dup', 'dup'] AS k CREATE (n:TapestryNode {tapestryKey: k})");
  } catch (e) { caught2 = e; }
  assert(caught2 && caught2.code === 'Neo.ClientError.Schema.ConstraintValidationFailed',
    `expected ConstraintValidationFailed for duplicate TapestryNode.tapestryKey across UNWIND; got ${show(caught2 && caught2.code)}`);
  assert(state.nodes.length === 1, 'failed UNWIND statement must leave state unchanged');

  // Reusing a value vacated earlier in the same statement must succeed (uniqueness must not see old value)
  E.run(state, "MATCH (n:TapestryNode {tapestryKey: 't1'}) SET n.tapestryKey = 't1-moved', n.id = 'ev1-moved' CREATE (m:NostrEvent:TapestryNode {id: 'ev1', uuid: 'u-new', tapestryKey: 't1'})");
  assert(state.nodes.length === 2, `expected 2 nodes after vacate-and-reuse; got ${state.nodes.length}`);
  const t1Owner = E.run(state, "MATCH (n:TapestryNode {tapestryKey: 't1'}) RETURN n.uuid AS u", {}, { write: false }).rows;
  assert(t1Owner.length === 1 && t1Owner[0].u === 'u-new', `expected u-new to hold t1; got ${show(t1Owner)}`);
});

test('CIX6: UNWIND write-and-lookup batches match scan order, and external state edits are seen by the next statement', () => {
  const state = { nextEid: 1, nodes: [], rels: [] };
  const rows = Array.from({ length: 40 }, (_, i) => ({ k: `k-${i}`, g: i % 3 === 0 ? 'hot' : 'cold' }));
  E.run(state, 'UNWIND $rows AS r CREATE (n:TapestryNode {tapestryKey: r.k, grp: r.g})', { rows });
  const got = E.run(state, "MATCH (n:TapestryNode {grp: 'hot'}) RETURN n.tapestryKey AS k", {}, { write: false }).rows.map((r) => r.k);
  const want = rows.filter((r) => r.g === 'hot').map((r) => r.k);
  assert(JSON.stringify(got) === JSON.stringify(want), `UNWIND batch order mismatch: got=${show(got)} want=${show(want)}`);

  // Mutate state outside cypherEngine between two statements
  state.nodes[0].props.grp = 'cold';
  state.nodes.push({ eid: state.nextEid++, labels: ['TapestryNode'], props: { tapestryKey: 'ext-1', grp: 'hot' } });
  const gotAfter = E.run(state, "MATCH (n:TapestryNode {grp: 'hot'}) RETURN n.tapestryKey AS k", {}, { write: false }).rows.map((r) => r.k);
  const wantAfter = [...want.slice(1), 'ext-1'];
  assert(JSON.stringify(gotAfter) === JSON.stringify(wantAfter),
    `second statement must see external edits: got=${show(gotAfter)} want=${show(wantAfter)}`);

  // Statement failing halfway leaves no index or state mutation behind
  let err = null;
  try {
    E.run(state, "MATCH (n:TapestryNode {tapestryKey: 'k-1'}) SET n.grp = 'hot' CREATE (b:TapestryNode {tapestryKey: 'ext-1', grp: 'hot'})");
  } catch (e) { err = e; }
  assert(err && err.code === 'Neo.ClientError.Schema.ConstraintValidationFailed', 'expected constraint failure');
  const gotPostFail = E.run(state, "MATCH (n:TapestryNode {grp: 'hot'}) RETURN n.tapestryKey AS k", {}, { write: false }).rows.map((r) => r.k);
  assert(JSON.stringify(gotPostFail) === JSON.stringify(wantAfter),
    `post-failure query must match pre-failure state: got=${show(gotPostFail)} want=${show(wantAfter)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
