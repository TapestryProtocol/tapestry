'use strict';
/**
 * The in-memory graph an install child runs over (test/helpers/firmwareInstallE2eChild.js), and the two methods of
 * src/operations/graph.js over it, run by test/helpers/cypherEngine.js. test/firmware-install-graph.test.js holds it
 * to its rollback.
 *
 *   state                    { nodes, rels, nextEid, … }; a caller may set another one (a graph loaded from a file)
 *   read(cypher, params)     the rows; a statement that writes throws
 *   writeTransaction(work)   runs work({ read, run }). When it fails, the graph is as it was before the transaction.
 *
 * The transaction keeps one copy of the graph, made at its start. So a write inside it runs with the engine's own copy
 * off (`atomic: false`), as test/helpers/cypherGraphFake.js's does: the engine would otherwise copy the whole graph
 * again for every statement, to undo a statement the transaction's copy undoes anyway. The one thing the engine's copy
 * did besides is undo a failed statement whose error the work caught and went on from. Neo4j ends a transaction at its
 * first failed statement, so that is a failure here: later statements throw, and the transaction is undone.
 */

const E = require('./cypherEngine');

function memoryGraph(start) {
  const graph = {
    state: start || { nodes: [], rels: [], nextEid: 1, failures: {}, log: [] },
    read: async (cypher, params = {}) => E.run(graph.state, cypher, params || {}, { write: false }).rows,
    writeTransaction: async (work) => {
      const before = JSON.stringify(graph.state);
      let failed = null;
      const statement = (cypher, params, opts) => {
        if (failed) throw new Error(`the transaction already failed: ${failed.message}`);
        try { return E.run(graph.state, cypher, params || {}, opts); } catch (err) { failed = err; throw err; }
      };
      const tx = {
        read: async (cypher, params = {}) => statement(cypher, params, { write: false }).rows,
        run: async (cypher, params = {}) => statement(cypher, params, { write: true, atomic: false }),
      };
      try {
        const answer = await work(tx);
        if (failed) throw failed;
        return answer;
      } catch (err) {
        graph.state = JSON.parse(before);
        throw err;
      }
    },
  };
  return graph;
}

module.exports = { memoryGraph };
