'use strict';
/**
 * The in-memory graph an install child runs over (test/helpers/firmwareInstallE2eChild.js), and the graph methods
 * over it, run by test/helpers/cypherEngine.js. test/firmware-install-graph.test.js holds it to its rollback.
 *
 *   state                    { nodes, rels, nextEid, … }; a caller may set another one (a graph loaded from a file)
 *   read(cypher, params)     the rows; a statement that writes throws
 *   write(cypher, params)    runs one write with the engine's full-graph JSON copy off (`atomic: false`) and puts the
 *                            graph back from a structural snapshot if it throws
 *   writeTransaction(work)   runs work({ read, run }). When it fails, the graph is as it was before the transaction.
 *
 * test/helpers/cypherEngine.js only mutates state.nodes, state.rels, state.nextEid, node.labels, node.props, and
 * rel.props (never eid, type, from, or to on existing objects). snapshotState copies those arrays and property maps
 * (cloning list and nested object values inside props) instead of serializing the whole graph to JSON and parsing it
 * back before every write.
 *
 * A transaction keeps one snapshot, made at its start, so every write inside it runs with `atomic: false`, as
 * test/helpers/cypherGraphFake.js's does. Neo4j ends a transaction at its first failed statement, so if work catches a
 * failed statement and goes on, later statements throw and the transaction is undone.
 */

const E = require('./cypherEngine');

function cloneValue(v) {
  if (Array.isArray(v)) return v.map(cloneValue);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) out[k] = cloneValue(v[k]);
    return out;
  }
  return v;
}

function cloneProps(props) {
  const out = {};
  if (!props || typeof props !== 'object') return out;
  for (const k of Object.keys(props)) out[k] = cloneValue(props[k]);
  return out;
}

function snapshotState(state) {
  const hasNodes = Object.prototype.hasOwnProperty.call(state, 'nodes');
  const hasRels = Object.prototype.hasOwnProperty.call(state, 'rels');
  const hasNextEid = Object.prototype.hasOwnProperty.call(state, 'nextEid');
  return {
    hasNodes,
    hasRels,
    hasNextEid,
    nodes: Array.isArray(state.nodes) ? state.nodes.map((n) => [n, [...n.labels], cloneProps(n.props)]) : state.nodes,
    rels: Array.isArray(state.rels) ? state.rels.map((r) => [r, cloneProps(r.props)]) : state.rels,
    nextEid: state.nextEid,
  };
}

function restoreState(state, snap) {
  if (snap.hasNodes) {
    if (Array.isArray(snap.nodes)) {
      state.nodes = snap.nodes.map(([n, labels, props]) => {
        n.labels = labels;
        n.props = props;
        return n;
      });
    } else {
      state.nodes = snap.nodes;
    }
  } else {
    delete state.nodes;
  }
  if (snap.hasRels) {
    if (Array.isArray(snap.rels)) {
      state.rels = snap.rels.map(([r, props]) => {
        r.props = props;
        return r;
      });
    } else {
      state.rels = snap.rels;
    }
  } else {
    delete state.rels;
  }
  if (snap.hasNextEid) state.nextEid = snap.nextEid;
  else delete state.nextEid;
}

function memoryGraph(start) {
  const graph = {
    state: start || { nodes: [], rels: [], nextEid: 1, failures: {}, log: [] },
    read: async (cypher, params = {}) => E.run(graph.state, cypher, params || {}, { write: false }).rows,
    write: async (cypher, params = {}) => {
      const before = snapshotState(graph.state);
      try {
        return E.run(graph.state, cypher, params || {}, { write: true, atomic: false });
      } catch (err) {
        restoreState(graph.state, before);
        throw err;
      }
    },
    writeTransaction: async (work) => {
      const before = snapshotState(graph.state);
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
        restoreState(graph.state, before);
        throw err;
      }
    },
  };
  return graph;
}

module.exports = { memoryGraph, snapshotState, restoreState };
