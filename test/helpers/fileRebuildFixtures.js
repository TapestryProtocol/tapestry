'use strict';
/**
 * What story firmware-from-file #4's suites share (ADR firmware-from-file/0003): a newer import rebuilds each touched
 * node's stored Tapestry JSON from the graph. Its test plan,
 * engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md, says what each suite
 * holds.
 *
 * Generic dummy data only, never the real firmware: world A is import file's (test/helpers/fileImportFixtures.js, the
 * extended "Widgets and Gadgets" dummy), and instance B its second instance under KEYS_B.
 *
 * Versions of the tapestry (versions(), built once a process), each made on a copy of world A and exported by export
 * file, as the three people passing files will make them:
 *   v1        world A's export as it stands (fileImportFixtures' exported())
 *   edit      Sprocket edited by the REAL graph update-node, as the Explorer's "Edit Sprocket's fields" form sends it:
 *             size "large" (a field widget's add-property made) and a new description. Only Sprocket's json tag changes.
 *             The 2026-12-15 round trip's Eagle case (wingspan 200 → 220 and a new description).
 *   setDesc   Blue Widgets, a set, given a description in its json tag's set section, on the engine (no operation
 *             changes a set yet). Only Blue Widgets' json tag changes.
 *   in        Shelf HAS_ELEMENT Sprocket, on the engine: an existing element put into an existing set, neither node's own
 *             labels, properties or tags changed (owner decision 1). Importing v1 after it takes Sprocket out again.
 *   newInSet  Gear, a new element of widget, made in Blue Widgets by the REAL graph create-element.
 *   weight    Cog CITES Sprocket's weight 3 → 9, on the engine: a relationship's properties alone.
 *
 * Instance B: baseB(opts) imports v1 into a fresh B (firmware as an install leaves it, fileImportFixtures' worldB) and
 * keeps the run's folder: its graph.json and its LMDB store (<dir>/lmdb, the store graphOpsSuite's childEnv gives a
 * run). fork(base) copies both into a new folder, so each case starts from the same B. runOn(where, requests, opts) is
 * one harness run as B on that folder:
 *   opts.real true   the REAL derive step: spec.refreshStub 'real' and test/helpers/neo4jDriverOverGraphFake.js
 *                    preloaded, so refreshFromGraph and the derivers read the graph the import committed and write the
 *                    run's own LMDB; opts.driverOverGraph { failReadsHolding, failPutFor } passes to it
 *   opts.real false  the harness's refreshFromGraph stand-in (test/helpers/refreshFromGraphStub.js); opts.refreshStub
 *                    { outcome, byKey } passes to it, with stateFile set to the run's graph, so each call records the
 *                    json tags the node held when the refresh ran
 *   opts.preload     more preloads for the run (test/helpers/deriveModuleFailsToLoad.js, say)
 * seedStore(dir, entries) writes store entries before a run ([key, data, meta], through the real store's put, as POST
 * /api/tapestry-key/:key and the old offload wrote them); dumpStore(dir) reads every entry → { key: envelope }.
 *
 * Readers: keysOnB(state, doc) → (file address) → B's key; named(doc, re) the file address of the node whose address
 * matches; refreshCalls(r), storePuts(r) what the stand-in and the bridge recorded; fields(id, key) the request the
 * Explorer's element page makes (GET graph list-node-fields).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('./graphOpsSuite');
const X = require('./exportFixtures');
const D = require('./fileExportFixtures');
const I = require('./fileImportFixtures');
const E = require('./cypherEngine');
const CG = require('./cypherGraphFake');

const { ROOT, show } = S;
const BRIDGE = path.join(ROOT, 'test/helpers/neo4jDriverOverGraphFake.js');
const DERIVE_FAILS = path.join(ROOT, 'test/helpers/deriveModuleFailsToLoad.js');
const B = I.B;

const SPROCKET_OLD = 'a toothed wheel';
const SPROCKET_NEW = 'a toothed wheel, made bigger for version two';
const SPROCKET_SIZE = 'large';
const BLUE_DESCRIPTION = 'widgets painted blue, described in version two';
const GEAR_DESCRIPTION = 'a wheel with teeth, new in version two';
const NEW_WEIGHT = 9;

const setupFail = (what) => new Error(`firmware-from-file #4's fixtures: ${what} (test/helpers/fileRebuildFixtures.js's setup, not the feature's)`);
function one(s, q, p, what) {
  const r = E.run(s, q, p);
  if (!r.rows.length) throw setupFail(`${what} matched nothing`);
  return r.rows;
}

// ── the versions ──
async function exportOf(ex, state, label) {
  const r = D.runFile({ state, ownEvents: ex.ext.d.ownEvents, lmdb: ex.ext.d.lmdb, label, requests: [D.get('x', 'owner', ex.ext.keys.tapestry)] });
  const f = D.fileOf(r, 'x');
  return { doc: f.doc, text: f.text, bytes: Buffer.from(f.text, 'utf8') };
}

/** A copy of world A in a folder of its own: { file, state() }. */
function copyOfA(ex, label) {
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(ex.ext.state));
  return file;
}

let VERSIONS = null;
function versions() {
  if (!VERSIONS) VERSIONS = buildVersions().catch((e) => { VERSIONS = null; throw e; });
  return VERSIONS;
}

async function buildVersions() {
  I.needDecl();
  const ex = await I.exported();
  const k = ex.ext.keys;
  const v1 = { doc: ex.doc, text: ex.text, bytes: Buffer.from(ex.text, 'utf8') };

  // edit: the Explorer's edit of Sprocket's fields, by the real update-node.
  let file = copyOfA(ex, 'rebuild-a-edit');
  let a = X.runOps(file, [X.op('edit', 'update-node', { node: k.sprocket, fields: { size: SPROCKET_SIZE, description: SPROCKET_NEW } })]);
  X.setupData(a, 'edit', 'graph update-node Sprocket (firmware-from-file #4\'s versions)');
  const edit = await exportOf(ex, CG.readState(file), 'rebuild-export-edit');

  // setDesc: Blue Widgets' json tag gains a description in its set section.
  let s = I.copy(ex.ext.state);
  const [blueJson] = one(s, "MATCH (n:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(t) WHERE t.type = 'json' RETURN t.uuid AS uuid, t.value AS value", { k: k.blueWidgets }, "Blue Widgets' json tag");
  const blue = JSON.parse(blueJson.value);
  blue.set = { ...(blue.set || {}), description: BLUE_DESCRIPTION };
  one(s, 'MATCH (t {uuid: $u}) SET t.value = $v RETURN t.uuid AS u', { u: blueJson.uuid, v: JSON.stringify(blue) }, "Blue Widgets' json tag, given a description");
  const setDesc = await exportOf(ex, s, 'rebuild-export-setdesc');

  // in: Shelf HAS_ELEMENT Sprocket, a link alone.
  s = I.copy(ex.ext.state);
  one(s, 'MATCH (a:TapestryNode {tapestryKey: $a}) MATCH (b:TapestryNode {tapestryKey: $b}) CREATE (a)-[r:HAS_ELEMENT]->(b) RETURN type(r) AS t', { a: k.shelf, b: k.sprocket }, 'Shelf HAS_ELEMENT Sprocket');
  const inSet = await exportOf(ex, s, 'rebuild-export-in');

  // newInSet: Gear made in Blue Widgets by the real create-element.
  file = copyOfA(ex, 'rebuild-a-gear');
  a = X.runOps(file, [X.op('gear', 'create-element', { concept: k.widgetHeader, name: 'Gear', set: k.blueWidgets, fields: { description: GEAR_DESCRIPTION } })]);
  X.setupData(a, 'gear', 'graph create-element Gear in Blue Widgets (firmware-from-file #4\'s versions)');
  const newInSet = await exportOf(ex, CG.readState(file), 'rebuild-export-gear');

  // weight: Cog CITES Sprocket's weight, alone.
  s = I.copy(ex.ext.state);
  one(s, 'MATCH (a:TapestryNode {tapestryKey: $a})-[r:CITES]->(b:TapestryNode {tapestryKey: $b}) SET r.weight = $w RETURN type(r) AS t', { a: k.cog, b: k.sprocket, w: NEW_WEIGHT }, 'Cog CITES Sprocket\'s weight');
  const weight = await exportOf(ex, s, 'rebuild-export-weight');

  const out = { ex, v1, edit, setDesc, in: inSet, newInSet, weight };
  checkVersions(out);
  return out;
}

/** Each version differs from v1 as it says, and only so (setup: a version that differs more tests something else). */
function checkVersions(v) {
  const rec = (doc, re) => doc.nodes.find((n) => re.test(n.address));
  const jsonOf = (n) => { const t = n && n.tags.find((x) => x[0] === 'json'); return t ? t[1] : ''; };
  const relIds = (doc) => doc.relationships.map((r) => `${r.from} ${r.type} ${r.to} ${JSON.stringify(r.properties || {})}`).sort();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const nodesBut = (doc, re) => JSON.stringify(I.sortKeys(doc.nodes.filter((n) => !re.test(n.address)).map((n) => ({ ...n }))));
  if (!jsonOf(rec(v.edit.doc, /:sprocket-/)).includes(SPROCKET_NEW) || !jsonOf(rec(v.edit.doc, /:sprocket-/)).includes(SPROCKET_SIZE)) throw setupFail('version edit\'s Sprocket holds no new description and size');
  if (!jsonOf(rec(v.v1.doc, /:sprocket-/)).includes(SPROCKET_OLD) || jsonOf(rec(v.v1.doc, /:sprocket-/)).includes(SPROCKET_SIZE)) throw setupFail('v1\'s Sprocket isn\'t "a toothed wheel" with no size');
  if (nodesBut(v.edit.doc, /:sprocket-/) !== nodesBut(v.v1.doc, /:sprocket-/) || !same(relIds(v.edit.doc), relIds(v.v1.doc))) throw setupFail('version edit changes more than Sprocket\'s json tag');
  if (!jsonOf(rec(v.setDesc.doc, /:blue-widgets-/)).includes(BLUE_DESCRIPTION)) throw setupFail('version setDesc\'s Blue Widgets holds no description');
  if (nodesBut(v.setDesc.doc, /:blue-widgets-/) !== nodesBut(v.v1.doc, /:blue-widgets-/) || !same(relIds(v.setDesc.doc), relIds(v.v1.doc))) throw setupFail('version setDesc changes more than Blue Widgets\' json tag');
  if (nodesBut(v.in.doc, /^$/) !== nodesBut(v.v1.doc, /^$/)) throw setupFail('version in changes a node\'s record');
  const added = relIds(v.in.doc).filter((x) => !relIds(v.v1.doc).includes(x));
  if (added.length !== 1 || !/:shelf-\S+ HAS_ELEMENT \S+:sprocket-/.test(added[0]) || relIds(v.in.doc).length !== relIds(v.v1.doc).length + 1) throw setupFail(`version in adds Shelf HAS_ELEMENT Sprocket and nothing else; added ${show(added)}`);
  if (!rec(v.newInSet.doc, /:gear-/)) throw setupFail('version newInSet holds no Gear');
  if (nodesBut(v.weight.doc, /^$/) !== nodesBut(v.v1.doc, /^$/)) throw setupFail('version weight changes a node\'s record');
  const w = v.weight.doc.relationships.find((r) => r.type === 'CITES' && /:cog-/.test(r.from) && /:sprocket-/.test(r.to));
  if (!w || w.properties.weight !== NEW_WEIGHT) throw setupFail(`version weight's Cog CITES Sprocket weighs ${show(w && w.properties)}`);
}

// ── instance B ──
const named = (doc, re) => { const n = doc.nodes.find((x) => re.test(x.address)); if (!n) throw setupFail(`no node matching ${re} in the file`); return n.address; };
/** (file address) → B's key for the node at that file address, in `state`. */
function keysOnB(state, doc) {
  const here = I.hereOf(doc, B);
  return (fileAddress) => I.keyAt(state, here(fileAddress));
}

function harnessOf(file, { real, refreshStub = {}, driverOverGraph = {}, preload = [] }) {
  if (real) return { refreshStub: 'real', preload: [BRIDGE, ...preload], driverOverGraph };
  return { refreshStub: { ...refreshStub, stateFile: file }, ...(preload.length ? { preload } : {}) };
}

/** One harness run as B on `where` ({ dir, file }); seed: store entries written first. */
function runOn(where, requests, { real = true, refreshStub, driverOverGraph, preload = [], seed = null, label = 'rebuild-b' } = {}) {
  if (seed) seedStore(where.dir, seed);
  const b = I.worldB();
  return I.runB({ ownEvents: b.ownEvents, file: where.file, label, requests, harness: harnessOf(where.file, { real, refreshStub, driverOverGraph, preload }) });
}

/** A fresh B, v1 imported: { dir, file, run, answer, state, key(fileAddress) }. */
async function baseB({ real = true, refreshStub = {}, label = 'rebuild-b1' } = {}) {
  const v = await versions();
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(I.worldB().state));
  const run = runOn({ dir, file }, [I.post('v1', 'owner', v.v1.bytes)], { real, refreshStub, label });
  const x = run.req('v1');
  if (x.status !== 200 || !x.body || x.body.success !== true) throw setupFail(`the import of v1 into B answered ${x.status} ${show(x.body).slice(0, 600)}`);
  const state = CG.readState(file);
  return { dir, file, run, answer: x.body.data, state, key: keysOnB(state, v.v1.doc) };
}

/** A copy of a base's folder (its graph and its store) to run one case on: { dir, file }. */
function fork(base, label = 'rebuild-fork') {
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  fs.copyFileSync(base.file, file);
  const lmdb = path.join(base.dir, 'lmdb');
  if (fs.existsSync(lmdb)) fs.cpSync(lmdb, path.join(dir, 'lmdb'), { recursive: true });
  return { dir, file };
}

// ── the store ──
function storeScript(dir, body) {
  const script = `
    const store = require(${JSON.stringify(path.join(ROOT, 'src/lib/tapestry-store.js'))});
    (async () => { ${body} })().then(() => store.close()).catch((e) => { process.stderr.write(String(e && e.stack || e)); process.exit(1); });`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw setupFail(`the store script failed: ${(r.stderr || '').slice(-600)}`);
  return r.stdout;
}
/** Write [key, data, meta] entries through the store's own put, as POST /api/tapestry-key/:key and the old offload did. */
function seedStore(dir, entries) {
  const out = storeScript(dir, `for (const [k, d, m] of ${JSON.stringify(entries)}) await store.put(k, d, m || {}); process.stdout.write('SEEDED');`);
  if (!out.includes('SEEDED')) throw setupFail('the store entries weren\'t written');
}
/** Every entry of a folder's store → { key: envelope }. */
function dumpStore(dir) {
  if (!fs.existsSync(path.join(dir, 'lmdb'))) return {};
  const out = storeScript(dir, "const o = {}; for (const k of store.listKeys(10000)) o[k] = store.get(k); process.stdout.write('RESULT:' + JSON.stringify(o));");
  const line = out.split('\n').find((l) => l.startsWith('RESULT:'));
  if (!line) throw setupFail('the store dump printed nothing');
  return JSON.parse(line.slice('RESULT:'.length));
}

// ── readers ──
const runsOf = (r) => (r && r.raw && r.raw.data && r.raw.data.runs) || {};
const refreshCalls = (r) => runsOf(r).refreshFromGraph || [];
const storePuts = (r) => runsOf(r).storePuts || [];
const fields = (id, key) => ({ id, method: 'GET', url: `/api/tapestry/graph/list-node-fields?node=${encodeURIComponent(key)}`, caller: 'owner' });
/** The json tag values B's graph holds for the node keyed `key`. */
function jsonTagsOf(state, key) {
  const n = X.nodeByKey(state, key);
  if (!n) return [];
  return X.tagArrays(state, n).filter((t) => t[0] === 'json').map((t) => t[1]);
}
/** The tapestryKeys a stored set or word names under graphContext[part].direct. */
const directOf = (envelope, part) => (((envelope && envelope.data && envelope.data.graphContext && envelope.data.graphContext[part]) || {}).direct || []).map((x) => x && x.tapestryKey);

module.exports = {
  SPROCKET_OLD, SPROCKET_NEW, SPROCKET_SIZE, BLUE_DESCRIPTION, GEAR_DESCRIPTION, NEW_WEIGHT, BRIDGE, DERIVE_FAILS, B,
  versions, baseB, fork, runOn, seedStore, dumpStore, named, keysOnB, refreshCalls, storePuts, fields, jsonTagsOf, directOf, setupFail,
};
