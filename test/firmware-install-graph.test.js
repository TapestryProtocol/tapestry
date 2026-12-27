'use strict';
/**
 * The graph an install child runs over (test/helpers/firmwareInstallGraph.js), held on its own because the firmware
 * install suites (test/firmware-install-e2e*.test.js) take minutes. Stack-free: in-memory cypherEngine only.
 *
 *   IG1  a write that fails partway in a transaction leaves the graph as it was before the transaction
 *   IG2  so does work that throws after its writes; work that resolves keeps them
 *   IG3  work that catches a failed statement and goes on is undone too, as Neo4j does
 *   IG4  a transaction copies the graph once: its writes run with the engine's own copy off
 *   IG5  a single write() runs with atomic: false and undoes changed/added/deleted properties, labels, lists, and new or deleted nodes and links on failure, matching atomic: true
 *   IG6  writeTransaction undoes added/removed labels, changed/deleted properties (including lists and stored integers), created nodes/links, and deleted nodes/links
 *   IG7  in-place mutation of a list inside a node property before a failure is undone by restoreState
 *   IG8  a single write() that succeeds keeps its changes and returns rows/counters matching atomic: true
 */

const S = require('./helpers/graphOpsSuite');
const E = require('./helpers/cypherEngine');
const { memoryGraph } = require('./helpers/firmwareInstallGraph');

const { assert, show } = S;
const { test, run } = S.makeSuite('firmware install suites: their graph');

async function messageOf(promise) {
  try { await promise; return null; } catch (err) { return (err && err.message) || String(err); }
}

const start = () => {
  const g = memoryGraph();
  E.run(g.state, "CREATE (a:Thing {uuid: 'a', name: 'before', count: 1, tags: ['x', 'y']})-[:NEXT {weight: 2}]->(b:Thing {uuid: 'b', name: 'before'}) RETURN a.uuid AS u");
  return g;
};
/** Changes one node, makes another, then fails on its second row: a list that holds a map is no property value. */
const HALF = "UNWIND $rows AS row MATCH (n:Thing {uuid: row.uuid}) CREATE (:Thing {uuid: 'half'}) SET n.name = row.name RETURN n.uuid AS u";
const HALF_ROWS = { rows: [{ uuid: 'a', name: 'half' }, { uuid: 'b', name: [{ no: 'property' }] }] };

/** Mutates properties, labels, lists, adds nodes/rels, deletes nodes/rels, then fails on invalid property value. */
const COMPLEX_HALF = `
  UNWIND $rows AS row
  MATCH (a:Thing {uuid: 'a'})-[r:NEXT]->(b:Thing {uuid: 'b'})
  SET a.name = 'changed', a.added = 'yes', a.count = NULL, a.tags = ['z'], a:Extra, r.weight = 9, r.note = 'edited'
  REMOVE a:Keep
  CREATE (c:Added {uuid: row.u})-[:LINKED]->(a)
  WITH a, b, r, row
  DETACH DELETE b
  SET a.bad = row.bad
  RETURN a.uuid AS u
`;
const COMPLEX_ROWS = { rows: [{ u: 'c', bad: [{ not: 'allowed' }] }] };

test('IG1: a write that fails partway inside a transaction leaves the graph as it was before the transaction, its earlier writes undone', async () => {
  const plain = start();
  const untouched = show(plain.state);
  let threw = null;
  try { E.run(plain.state, HALF, HALF_ROWS, { write: true, atomic: false }); } catch (e) { threw = e; }
  assert(threw && show(plain.state) !== untouched, `guard: on its own, with no copy, the statement fails and leaves half its writes; got ${threw && threw.message}`);

  const g = start();
  const before = show(g.state);
  const message = await messageOf(g.writeTransaction(async (tx) => {
    await tx.run("CREATE (n:Thing {uuid: 'c'})");
    assert((await tx.read('MATCH (n:Thing) RETURN count(n) AS c'))[0].c === 3, 'the transaction reads its own write');
    await tx.run(HALF, HALF_ROWS);
  }));
  assert(message === threw.message, `the caller gets the statement's own failure; got ${message}`);
  assert(show(g.state) === before, `the graph is as it was; got ${show(g.state).slice(0, 600)}`);
  assert((await g.read('MATCH (n:Thing) RETURN count(n) AS c'))[0].c === 2, 'a later read sees the graph as it was');
});

test('IG2: work that throws after its writes leaves the graph as it was, and work that resolves keeps them', async () => {
  const g = start();
  const before = show(g.state);
  assert(await messageOf(g.writeTransaction(async (tx) => { await tx.run("CREATE (n:Thing {uuid: 'c'})"); throw new Error('changed its mind'); })) === 'changed its mind', 'the work\'s own error reaches the caller');
  assert(show(g.state) === before, 'its write is undone');
  const answer = await g.writeTransaction(async (tx) => (await tx.run("CREATE (n:Thing {uuid: 'c'}) RETURN n.uuid AS u")).rows[0].u);
  assert(answer === 'c' && (await g.read('MATCH (n:Thing) RETURN count(n) AS c'))[0].c === 3, 'a transaction that resolves answers, and keeps its write');
  assert(/must write nothing/.test(await messageOf(g.read("CREATE (n:Thing {uuid: 'd'})"))), 'a read that writes is refused');
});

test('IG3: work that catches a failed statement and goes on is undone too: later statements are refused and the transaction fails', async () => {
  const g = start();
  const before = show(g.state);
  let later = null;
  const message = await messageOf(g.writeTransaction(async (tx) => {
    try { await tx.run(HALF, HALF_ROWS); } catch { /* it goes on */ }
    later = await messageOf(tx.run("CREATE (n:Thing {uuid: 'c'})"));
    return 'done';
  }));
  assert(/the transaction already failed/.test(later || ''), `a statement after the failed one is refused; got ${later}`);
  assert(message !== null, 'the transaction fails');
  assert(show(g.state) === before, `the graph is as it was; got ${show(g.state).slice(0, 600)}`);
});

test('IG4: a transaction copies the graph once: each write inside it runs with the engine\'s own copy off', async () => {
  const g = start();
  const seen = [];
  const real = E.run;
  E.run = (state, cypher, params, opts) => { seen.push(opts); return real(state, cypher, params, opts); };
  try {
    await g.writeTransaction(async (tx) => { await tx.read('MATCH (n) RETURN count(n) AS c'); await tx.run("CREATE (n:Thing {uuid: 'c'})"); await tx.run("CREATE (n:Thing {uuid: 'd'})"); });
  } finally { E.run = real; }
  assert(show(seen) === show([{ write: false }, { write: true, atomic: false }, { write: true, atomic: false }]), `the engine is asked for no copy of its own; got ${show(seen)}`);
});

test('IG5: write() uses atomic: false and restores identically to atomic: true on failure across props, labels, lists, created and deleted nodes and links', async () => {
  const ref = start();
  ref.state.nodes[0].props.big = { $int: '42' };
  ref.state.nodes[0].labels.push('Keep');
  const refBefore = show(ref.state);
  let refErr = null;
  try { E.run(ref.state, COMPLEX_HALF, COMPLEX_ROWS, { write: true, atomic: true }); } catch (e) { refErr = e; }
  assert(refErr && show(ref.state) === refBefore, 'guard: engine atomic: true fails and restores');

  const g = start();
  g.state.nodes[0].props.big = { $int: '42' };
  g.state.nodes[0].labels.push('Keep');
  const before = show(g.state);
  const seen = [];
  const real = E.run;
  E.run = (state, cypher, params, opts) => { seen.push(opts); return real(state, cypher, params, opts); };
  let msg = null;
  try {
    msg = await messageOf(g.write(COMPLEX_HALF, COMPLEX_ROWS));
  } finally {
    E.run = real;
  }
  assert(show(seen) === show([{ write: true, atomic: false }]), `write() passes atomic: false; got ${show(seen)}`);
  assert(msg === refErr.message, `same error message: got ${msg}, want ${refErr.message}`);
  assert(show(g.state) === before && show(g.state) === show(ref.state), `restored state matches atomic: true exactly; got ${show(g.state).slice(0, 600)}`);
});

test('IG6: writeTransaction undoes changed/added/deleted properties, stored integers, labels, lists, created and deleted nodes and links', async () => {
  const g = start();
  g.state.nodes[0].props.big = { $int: '99' };
  g.state.nodes[0].props.intList = [{ $int: '1' }, { $int: '2' }];
  const before = show(g.state);
  const msg = await messageOf(g.writeTransaction(async (tx) => {
    await tx.run("MATCH (a:Thing {uuid: 'a'})-[r:NEXT]->(b:Thing {uuid: 'b'}) SET a.name = 'tx', a.extra = 1, a.count = NULL, a.big = 0, a.intList = [9], a.tags = ['only'], a:Temp, r.weight = 77 REMOVE a:Thing DETACH DELETE b CREATE (:New {uuid: 'n'})-[:R]->(a)");
    throw new Error('rollback all');
  }));
  assert(msg === 'rollback all', `got ${msg}`);
  assert(show(g.state) === before, `graph must match pre-tx state; got ${show(g.state).slice(0, 600)}`);
});

test('IG7: in-place mutation of a list inside a node property before a failure is undone', async () => {
  const g = start();
  const before = show(g.state);
  const msg = await messageOf(g.writeTransaction(async () => {
    g.state.nodes[0].props.tags.push('mutated');
    g.state.nodes[0].labels.push('MutatedLabel');
    g.state.rels[0].props.added = true;
    throw new Error('boom');
  }));
  assert(msg === 'boom', `got ${msg}`);
  assert(show(g.state) === before, `in-place mutations must be undone; got ${show(g.state).slice(0, 600)}`);
});

test('IG8: a successful write() keeps its changes and matches atomic: true', async () => {
  const ref = start();
  const g = start();
  const q = "MATCH (a:Thing {uuid: 'a'}) SET a.name = 'after', a.tags = ['k'], a:Done CREATE (c:New {uuid: 'c'})<-[:MADE]-(a) RETURN a.name AS n, c.uuid AS u";
  const rRef = E.run(ref.state, q, {}, { write: true, atomic: true });
  const rGot = await g.write(q, {});
  assert(show(rGot) === show(rRef), `result mismatch: ${show(rGot)} vs ${show(rRef)}`);
  assert(show(g.state) === show(ref.state), `state mismatch: ${show(g.state)} vs ${show(ref.state)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
