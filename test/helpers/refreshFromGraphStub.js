'use strict';
/**
 * A stand-in for src/lib/tapestry-derive.js's refreshFromGraph in the operations harness (story tapestry-explorer-change
 * #20, ADR tapestry-explorer-change/0020 Decisions 1 and 2, Consequences: "Those suites run over graphFake, and
 * refreshFromGraph reads through neo4j-driver, so the harness stubs it as other suites stub tapestry-store").
 *
 * test/helpers/graphOpsSuite.js's runHarness preloads this file in every run unless the spec says refreshStub: 'real'.
 * It loads nothing itself. It wraps Module._load, and the first time anything loads src/lib/tapestry-derive.js it sets
 * that module's exported refreshFromGraph to the stand-in, before the loader hands the exports on, so a module that takes
 * refreshFromGraph out of them at load time gets the stand-in too. Until tapestry-derive exports a refreshFromGraph of
 * its own, the stand-in only adds a property nothing reads.
 *
 * What it answers comes from the spec (process.argv[2], as test/helpers/operationsHarness.js reads it):
 *   spec.refreshStub = {
 *     outcome:  'refreshed' (the default), 'kept', 'none' or 'failed': what every call answers;
 *     byKey:    { <tapestryKey>: outcome }: what a call for that key answers instead;
 *     throws:   true: every call throws, as a refresh that broke outside its own catch would;
 *     stateFile: the graph fake's state file, read at each call, so a suite can see what the graph held when the
 *               refresh ran (after the write's commit, or not);
 *   }
 * It answers { outcome, why }, why a short sentence for kept and failed and null otherwise, and records each call in
 * globalThis.__opsRuns.refreshFromGraph, which the harness writes to its result's `runs`:
 *   { key, outcome, at, json }   json: the json tag values of the node keyed `key` in stateFile when the call ran
 *                                (null with no stateFile, [] for a node with none).
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const DERIVE = path.join(ROOT, 'src/lib/tapestry-derive.js');

let spec = {};
try { spec = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8')); } catch { spec = {}; }
const conf = spec.refreshStub && typeof spec.refreshStub === 'object' ? spec.refreshStub : {};
const WHY = {
  kept: 'the stand-in kept the stored entry, as the guard keeps one that may hold what the graph does not',
  failed: 'the stand-in failed, as a derive that throws does',
};

/** The json tag values of the node keyed `key` in the graph fake's state file. */
function jsonTagsIn(stateFile, key) {
  if (!stateFile) return null;
  let g;
  try { g = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { return null; }
  const node = (g.nodes || []).find((n) => n.props && n.props.tapestryKey === key);
  if (!node) return [];
  const tagEids = (g.rels || []).filter((r) => r.type === 'HAS_TAG' && r.from === node.eid).map((r) => r.to);
  return (g.nodes || []).filter((n) => tagEids.includes(n.eid) && n.props && n.props.type === 'json').map((n) => n.props.value);
}

async function refreshFromGraph(key) {
  globalThis.__opsRuns = globalThis.__opsRuns || {};
  const calls = (globalThis.__opsRuns.refreshFromGraph = globalThis.__opsRuns.refreshFromGraph || []);
  const outcome = (conf.byKey && conf.byKey[key]) || conf.outcome || 'refreshed';
  calls.push({ key, outcome: conf.throws ? 'threw' : outcome, at: Date.now(), json: jsonTagsIn(conf.stateFile, key) });
  if (conf.throws) throw new Error('the refresh stand-in threw, as a refresh that broke outside its own catch would');
  return { outcome, why: WHY[outcome] || null };
}

let derivePath = null;
try { derivePath = require.resolve(DERIVE); } catch { derivePath = null; }
if (derivePath) {
  const load = Module._load;
  let patched = false;
  Module._load = function loadWithRefreshStub(request, parent, isMain) {
    const out = load.apply(this, arguments);
    if (!patched && out && typeof out === 'object' && typeof request === 'string' && request.includes('tapestry-derive')) {
      let file = null;
      try { file = Module._resolveFilename(request, parent, isMain); } catch { file = null; }
      if (file === derivePath) {
        out.refreshFromGraph = refreshFromGraph;
        patched = true;
      }
    }
    return out;
  };
}

module.exports = { refreshFromGraph };
