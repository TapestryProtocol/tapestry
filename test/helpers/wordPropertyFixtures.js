'use strict';
/**
 * What story word-property-nodes #1's two suites share (ADR word-property-nodes/0001): the concept word as a firmware
 * install leaves it, with a filled Tapestry LMDB, and harness runs over it. Its test plan,
 * engineering-team/stories/word-property-nodes/1-property-operations-accept-word.test-plan.md, says what each suite holds.
 *
 * fresh() builds the start once a process:
 *   - the graph lifecycle seed-firmware makes of firmware/active on an empty graph (seedFirmwareFixtures.js
 *     seededState()): word has its JSON Schema (word and graphContext), its primary property, its Properties Set and its
 *     property tree graph, and no property node, as on david.tapestry.ninja and on staging;
 *   - a Tapestry LMDB the REAL derive step filled for the nodes these suites read: every concept header and JSON Schema
 *     node (each a word, so a write on word has words to judge), word's four core nodes, and the property concept's
 *     superset. The derive reads the graph through test/helpers/cypherEngine.js; no Neo4j, no relay, no network.
 *   → { state, lmdb, keys, own }: keys, a tapestryKey by name (KEYS below); own, word's own JSON Schema document.
 *
 * start(opts) makes a folder with a graph and a store: a copy of fresh()'s, or of the folder opts.from's, the graph changed
 * by opts.edit(state, keys) and the store by opts.entries, [key, data, meta]. → { dir, file }
 * run(where, requests, opts) is one harness run over such a folder:
 *   opts.safety   'off' (the default), 'on', or 'absent' (on, by default): the owner's firmware safety switch
 *   opts.real     true (the default): the REAL refreshFromGraph runs over the graph the write committed and puts into the
 *                 folder's own store (test/helpers/neo4jDriverOverGraphFake.js); false: the stand-in, told opts.stub
 *   opts.driverOverGraph { failReadsHolding, failPutFor, failDateFor } passes to the bridge; opts.preload, more
 *                 preloads; opts.cli
 *   opts.noAssistant  the instance's assistant key can't be read
 *   opts.spy      true: the answer's `spy` lists every call of what signs, publishes or reads a key (operationsHarness.js)
 * → { req, cmd, data(id), refused(id, status, code), calls, puts, state(), store(), dir, file }
 *
 * Readers: jsonOf(state, key), a node's json tag, parsed; schemaDoc(state), word's JSON Schema document; outside(doc),
 * that document without its word section; childrenOf(state, key), the property nodes directly under a node, by field;
 * stateOf(where), a folder's graph;
 * graphOf(state, { stamps: false }), a graph's nodes and relationships as text, without the time stamp a refresh leaves
 * (tapestryJsonUpdatedAt) and the harness's own records; nameOf(state, key), a node's address without the author's key.
 */

const fs = require('fs');
const path = require('path');
const S = require('./graphOpsSuite');
const F = require('./seedFirmwareFixtures');
const CG = require('./cypherGraphFake');
const R = require('./fileRebuildFixtures');

const { ROOT, TA, assert, show } = S;
const BRIDGE = path.join(ROOT, 'test/helpers/neo4jDriverOverGraphFake.js');
const SIX = Object.freeze(['slug', 'name', 'title', 'description', 'wordTypes', 'coreMemberOf']);
const KEYS = Object.freeze({
  word: `39998:${TA}:word`,
  wordSuperset: `39999:${TA}:word-superset`,
  wordSchema: `39999:${TA}:word-schema`,
  wordPrimary: `39999:${TA}:word-primary-property`,
  wordProperties: `39999:${TA}:word-properties`,
  wordTree: `39999:${TA}:word-property-tree-graph`,
  propertySuperset: `39999:${TA}:property-superset`,
  dog: `39998:${TA}:dog`,
  dogSchema: `39999:${TA}:dog-schema`,
  graph: `39998:${TA}:graph`,
  image: `39998:${TA}:image`,
  imageSchema: `39999:${TA}:image-schema`,
});

const copy = (x) => JSON.parse(JSON.stringify(x));
const isTag = (n) => n.labels.includes('NostrEventTag');
const nodeByKey = (state, key) => F.byKey(state, key);
const jsonOf = (state, key) => { const n = nodeByKey(state, key); return n ? F.jsonTagOf(state, n) : null; };
const nameOf = (state, key) => { const n = nodeByKey(state, key); return n ? String(n.props.uuid).split(TA).join('<SBA>') : `no node keyed ${key}`; };
const canon = (x) => F.stable(x);
const same = (a, b) => canon(a) === canon(b);

/** What word's JSON Schema says outside its word section: every keyword but properties, and each other top-level property. */
function outside(doc) {
  const { properties, ...rest } = copy(doc);
  delete properties.word;
  return { ...rest, properties };
}
function graphOf(state, { stamps = true } = {}) {
  const nodes = state.nodes.map((n) => {
    if (stamps || n.props.tapestryJsonUpdatedAt === undefined) return n;
    const { tapestryJsonUpdatedAt, ...props } = n.props;
    return { ...n, props };
  });
  return JSON.stringify({ nodes, rels: state.rels });
}
function childrenOf(state, key) {
  const out = {};
  for (const r of F.relsOf(state, { type: 'IS_A_PROPERTY_OF', to: key })) out[r.fromNode.props.name] = r.fromNode.props.tapestryKey;
  return out;
}

let FRESH = null;
function fresh() {
  if (FRESH) return FRESH;
  const seeded = F.seededState();
  const keyAt = (uuid) => { const n = F.nodesAt(seeded, uuid)[0]; assert(n, `a fresh firmware install holds a node at ${uuid}`); return n.props.tapestryKey; };
  const keys = Object.fromEntries(Object.entries(KEYS).map(([name, uuid]) => [name, keyAt(uuid)]));
  const derive = new Set(['wordSchema', 'wordPrimary', 'wordProperties', 'wordTree', 'propertySuperset'].map((k) => keys[k]));
  for (const n of F.live(seeded)) if (!isTag(n) && (n.labels.includes('ConceptHeader') || n.labels.includes('JSONSchema'))) derive.add(n.props.tapestryKey);
  const dir = S.tmp('word-fresh-');
  const lmdb = path.join(dir, 'lmdb');
  const { state } = F.offloadAndDerive(seeded, { lmdb, derive: [...derive] });
  const own = F.jsonTagOf(state, F.nodesAt(state, KEYS.wordSchema)[0]).jsonSchema;
  FRESH = { state, lmdb, keys, own };
  return FRESH;
}

/** A folder of its own with a copy of a graph and a store, the fresh ones or those of `from`: { dir, file }. */
function start({ from = null, edit = null, entries = null, label = 'word-run-' } = {}) {
  const f = fresh();
  const dir = S.tmp(label);
  const file = path.join(dir, 'graph.json');
  const state = from ? CG.readState(from.file) : copy(f.state);
  if (edit) edit(state, f.keys);
  CG.writeState(file, { ...state, log: [], failures: {} });
  fs.cpSync(from ? path.join(from.dir, 'lmdb') : f.lmdb, path.join(dir, 'lmdb'), { recursive: true });
  if (entries) R.seedStore(dir, entries);
  return { dir, file };
}

function settingsFile(dir, safety) {
  const file = path.join(dir, `settings-${safety}.json`);
  const o = { adminPubkeys: [S.ADMIN] };
  if (safety === 'off' || safety === 'on') o.firmwareSafety = { on: safety === 'on' };
  else if (safety !== 'absent') throw new Error(`wordPropertyFixtures: unknown safety ${safety}`);
  fs.writeFileSync(file, JSON.stringify(o));
  return file;
}

function run(where, requests, { safety = 'off', real = true, stub = {}, driverOverGraph, preload = [], cli = [], noAssistant = false, limitMs = null, spy = false } = {}) {
  const env = { ...S.childEnv(where.dir), TAPESTRY_SETTINGS_PATH: settingsFile(where.dir, safety) };
  if (noAssistant) delete env.TA_PUBKEY;
  const spec = {
    refreshStub: real ? 'real' : { ...stub, stateFile: where.file },
    preload: [...(real ? [BRIDGE] : []), ...preload],
    ...(driverOverGraph ? { driverOverGraph } : {}),
    ...(spy ? { spy: true } : {}),
    // A run over thousands of nodes takes longer than the harness's own limit on a busy machine.
    ...(limitMs ? { timeoutMs: limitMs } : {}),
    scenarios: [{ graphFake: { stateFile: where.file, engine: 'cypher' }, requests, cli }],
  };
  const raw = S.runHarness(spec, { dir: where.dir, env, ...(limitMs ? { timeout: limitMs + 20000 } : {}) });
  const a = S.answered(raw);
  const runs = (raw.data && raw.data.runs) || {};
  return {
    ...a,
    raw,
    dir: where.dir,
    file: where.file,
    calls: runs.refreshFromGraph || [],
    puts: (runs.storePuts || []).map((p) => p.key),
    state: () => CG.readState(where.file),
    store: () => R.dumpStore(where.dir),
    data: (id) => F.data(a, id),
    refused: (id, status, code) => F.refused(a, id, status, code),
  };
}

/** The graph a folder holds now. */
const stateOf = (where) => CG.readState(where.file);

const post = (id, name, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller, body });
const get = (id, name, query, caller = 'owner') => ({ id, method: 'GET', url: `/api/tapestry/graph/${name}?${new URLSearchParams(query)}`, caller });
const LIST = { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' };

module.exports = {
  ROOT, TA, SIX, KEYS, BRIDGE, assert, show, copy, canon, same,
  fresh, start, stateOf, run, post, get, LIST, nodeByKey, jsonOf, nameOf, outside, graphOf, childrenOf,
  entries: F.entries, relsOf: F.relsOf, live: F.live, dumpStore: R.dumpStore, seedStore: R.seedStore, DERIVE_FAILS: R.DERIVE_FAILS,
};
