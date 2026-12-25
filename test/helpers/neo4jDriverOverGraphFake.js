'use strict';
/**
 * A preload for the operations harness (test/helpers/operationsHarness.js, spec.preload) that lets the REAL derive step
 * run inside a harness run: src/lib/neo4j-driver.js is replaced, before anything loads it, by one whose runCypher and
 * writeCypher run every statement through test/helpers/cypherGraphFake.js's exec over the graph fake's own state file
 * (the first scenario's graphFake.stateFile), read fresh at each call; a write is saved back to that file. So
 * src/lib/tapestry-derive.js's refreshFromGraph and the derivers read the graph the operation just committed, and write
 * to the run's real LMDB store (TAPESTRY_LMDB_PATH, which graphOpsSuite's childEnv puts under the run's folder).
 *
 * Written for story firmware-from-file #4 (ADR firmware-from-file/0003, Implementation notes: "the end-to-end freshness
 * assertion (old entry in, the file's value out)"). A suite that uses it sets spec.refreshStub 'real', so the harness
 * leaves test/helpers/refreshFromGraphStub.js out and the real refreshFromGraph runs.
 *
 * It opens no Neo4j and no network. It never reaches a live store: the store is the run's own.
 *
 * spec.driverOverGraph (all optional), what a suite asks of it:
 *   failReadsHolding: [text]   a runCypher or writeCypher whose parameters hold one of these strings anywhere throws,
 *                              as a derive that breaks midway does (the import's own graph reads go through the seam,
 *                              src/operations/graph.js, never here, so they are untouched);
 *   failPutFor:       [key]    the store's put for one of these keys throws, as a store write that fails does;
 *   failDateFor:      [key]    the writeCypher that dates the node of one of these keys throws, after the store's put.
 * What it saw goes to globalThis.__opsRuns, which the harness writes to its result's `runs`:
 *   storePuts:    [{ key, rebuiltFrom, failed }]  every store.put, in order;
 *   driverCalls:  [{ fn, failed }]                 every runCypher and writeCypher, in order (count only, no text).
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

let spec = {};
try { spec = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8')); } catch { spec = {}; }
const conf = spec.driverOverGraph && typeof spec.driverOverGraph === 'object' ? spec.driverOverGraph : {};
const failReads = Array.isArray(conf.failReadsHolding) ? conf.failReadsHolding.filter((x) => typeof x === 'string' && x) : [];
const failPuts = new Set(Array.isArray(conf.failPutFor) ? conf.failPutFor : []);
const failDates = new Set(Array.isArray(conf.failDateFor) ? conf.failDateFor : []);
const stateFile = (() => {
  for (const s of spec.scenarios || []) if (s && s.graphFake && s.graphFake.stateFile) return s.graphFake.stateFile;
  return null;
})();

const runs = () => {
  globalThis.__opsRuns = globalThis.__opsRuns || {};
  return globalThis.__opsRuns;
};
const record = (list, entry) => { const r = runs(); (r[list] = r[list] || []).push(entry); };

function holds(value, needle) {
  if (typeof value === 'string') return value.includes(needle);
  if (Array.isArray(value)) return value.some((x) => holds(x, needle));
  if (value && typeof value === 'object') return Object.values(value).some((x) => holds(x, needle));
  return false;
}

function statement(fn, write) {
  return async (cypher, params) => {
    const failedDate = write && failDates.has((params || {}).key);
    const failed = failedDate || failReads.some((t) => holds(params || {}, t));
    record('driverCalls', { fn, failed });
    if (failedDate) throw new Error('the test failed this date write (driverOverGraph.failDateFor), as a write on the node that breaks does');
    if (failed) throw new Error('the test failed this read of the derive step (driverOverGraph.failReadsHolding), as a query that breaks does');
    if (!stateFile) throw new Error('neo4jDriverOverGraphFake: the spec names no graph fake state file');
    const CG = require('./cypherGraphFake');
    const s = CG.readState(stateFile);
    const r = CG.exec(s, cypher, params || {}, { write });
    if (write) {
      // Only the graph's nodes and relationships change: the log and the failures the seam keeps stay as they are.
      const now = CG.readState(stateFile);
      CG.writeState(stateFile, { ...now, nodes: s.nodes, rels: s.rels, nextEid: s.nextEid });
    }
    return r.rows;
  };
}

const DRIVER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
require.cache[DRIVER] = {
  id: DRIVER, filename: DRIVER, loaded: true, children: [], paths: [],
  exports: {
    runCypher: statement('runCypher', false),
    streamCypher: async (q, p, on) => { for (const row of await statement('runCypher', false)(q, p)) on(row); },
    writeCypher: statement('writeCypher', true),
    explainCypher: async () => { throw new Error('neo4jDriverOverGraphFake: the engine plans nothing'); },
    getDriver: () => { throw new Error('neo4jDriverOverGraphFake: there is no driver in a harness run'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  },
};

// The store's put, watched (and failed where the suite asks): the real store, at the run's own path, does the write.
const store = require(path.join(ROOT, 'src/lib/tapestry-store.js'));
const realPut = store.put;
store.put = async function watchedPut(key, data, meta = {}) {
  const failed = failPuts.has(key);
  record('storePuts', { key, rebuiltFrom: (meta && meta.rebuiltFrom) || null, failed });
  if (failed) throw new Error('the test failed this store write (driverOverGraph.failPutFor), as a store write that breaks does');
  return realPut.call(this, key, data, meta);
};

// Record each real refreshFromGraph call beside storePuts so suites can inspect both checked and written nodes.
const deriveMod = require(path.join(ROOT, 'src/lib/tapestry-derive.js'));
const realRefreshFromGraph = deriveMod.refreshFromGraph;
if (typeof realRefreshFromGraph === 'function') {
  deriveMod.refreshFromGraph = async function watchedRefreshFromGraph(key) {
    const res = await realRefreshFromGraph.call(this, key);
    record('refreshFromGraph', { key, outcome: res && res.outcome, unchanged: !!(res && res.unchanged) });
    return res;
  };
}

module.exports = { stateFile };
