'use strict';
/**
 * The graph an install child runs over (test/helpers/firmwareInstallGraph.js), held on its own because the firmware
 * install suites (test/firmware-install-e2e*.test.js) take minutes. Stack-free: in-memory cypherEngine only.
 *
 *   IG1  a write that fails partway in a transaction leaves the graph as it was before the transaction
 *   IG2  so does work that throws after its writes; work that resolves keeps them
 *   IG3  work that catches a failed statement and goes on is undone too, as Neo4j does
 *   IG4  a transaction copies the graph once: its writes run with the engine's own copy off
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
  E.run(g.state, "CREATE (a:Thing {uuid: 'a', name: 'before'})-[:NEXT]->(b:Thing {uuid: 'b', name: 'before'}) RETURN a.uuid AS u");
  return g;
};
/** Changes one node, makes another, then fails on its second row: a list that holds a map is no property value. */
const HALF = "UNWIND $rows AS row MATCH (n:Thing {uuid: row.uuid}) CREATE (:Thing {uuid: 'half'}) SET n.name = row.name RETURN n.uuid AS u";
const HALF_ROWS = { rows: [{ uuid: 'a', name: 'half' }, { uuid: 'b', name: [{ no: 'property' }] }] };

test('IG1: a write that fails partway inside a transaction leaves the graph as it was before the transaction, its earlier writes undone', async () => {
  // The guard: the statement does change the graph before it fails.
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

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
