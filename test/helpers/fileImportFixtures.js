'use strict';
/**
 * What import file's suites share (story firmware-from-file #2; ADR firmware-from-file/0002). Its test plan,
 * engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md, says what each suite holds.
 *
 * Generic dummy data only, never the real firmware (the story's Background).
 *
 * World A is export file's (test/helpers/fileExportFixtures.js): export nostr's world with the "Widgets and Gadgets"
 * tapestry, its assistant importFixtures' KEYS.ta. extended() adds, by the REAL graph operations on the Cypher engine:
 *   dimensions   graph add-property dimensions (an object) on widget; then depth (a number) under it, so depth's d-tag
 *                hashes a parent whose own d-tag is derived (ADR Decision 4: "recomputed if it has a dParent itself")
 *   Shelf        graph create-set Shelf under firmware's tapestry superset, then link-set Shelf under widget's
 *                superset, so Shelf is in the tapestry's scope while its d-tag hashes a node outside the file ("a parent
 *                outside the file is only substituted")
 * The tapestry then brings 32 nodes. exported() is world A's export of it, by the owner: { text, doc, ext }, the file
 * every import suite reads.
 *
 * World B is a second instance whose assistant is KEYS_B, a throwaway key made here from a fixed seed (importFixtures'
 * keyFrom), never an instance's: worldB() is firmware as an install leaves it under KEYS_B (exportFixtures' firmware),
 * so its supersets exist for the left-out links to be restored (story AC9). worldB({ withCat: true }) also holds
 * alice's cat concept, as world A does, for "another author's node already here" (story AC5).
 *
 * Runs: runB(opts) is export nostr's runExport as instance B: the child's TA_PUBKEY is KEYS_B's and the assistant-keys
 * hook answers KEYS_B's secret; opts.env may override (no-assistant-key). opts.maxNodes shrinks import file's MAX_NODES
 * for the call (relayFake.js's exportTiming IMPORT_FILE_MAX_NODES).
 * Requests: post(id, caller, bytes, { dryRun, contentType }) — POST /api/tapestry/import/file with the bytes as an
 * application/octet-stream body; bytesOf(doc) a document as export writes one.
 *
 * The oracle (what the ADR says B computes, worked out here from world A's real addresses, never from the file's
 * dParent): derivedOf(doc) → Map(file address → { parent, d, newD }) for each node whose d-tag ends in -<8 hex>; its
 * parent found by hash among the file's addresses and firmware's. hereOf(doc, pk) → (file address) → its address on B,
 * written with pk (B's key, or the placeholder for comparing two files). rewrite(s, map) replaces whole addresses only.
 */

const fs = require('fs');
const path = require('path');
const S = require('./graphOpsSuite');
const X = require('./exportFixtures');
const F = require('./importFixtures');
const D = require('./fileExportFixtures');
const CG = require('./cypherGraphFake');
const E = require('./cypherEngine');

const { ROOT, show } = S;
const { hash8, childDTag } = require(path.join(ROOT, 'src/lib/dtag.js'));

const ROUTE = '/api/tapestry/import/file';
const DECL = path.join(ROOT, 'src/operations/catalog/import/file.js');
const P = D.PUBKEY_PLACEHOLDER;
const TA_A = X.TA;
const KEYS_B = F.keyFrom('instance-b-assistant');
const B = KEYS_B.pubkey;
const B_SECRET = Buffer.from(KEYS_B.sk).toString('hex');
const ALICE = X.KEYS.alice;
const OCTET = 'application/octet-stream';

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/import/file.js does not exist yet (ADR firmware-from-file/0002 Decision 1)');
}

const copy = X.copy;
const setupData = (a, id, what) => X.setupData(a, id, `${what} (import file's extended dummy tapestry)`);
const setupFail = (what) => new Error(`import file's fixtures: ${what} (test/helpers/fileImportFixtures.js's setup, not the feature's)`);

// ── world A, extended ──
let EXT = null;
function extended() {
  if (!EXT) EXT = buildExtended().catch((e) => { EXT = null; throw e; });
  return EXT;
}

async function buildExtended() {
  const d = await D.dummy();
  const dir = S.tmp('import-file-extended-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, copy(d.state));
  const k = { ...d.keys };
  let a = X.runOps(file, [
    X.op('dims', 'add-property', { concept: k.widgetHeader, name: 'dimensions', type: 'object', description: 'its measurements' }),
    X.op('shelf', 'create-set', { parent: d.w.keys.fw_tapestrySuperset, name: 'Shelf' }),
  ]);
  k.dimensions = setupData(a, 'dims', 'graph add-property dimensions').property.property;
  k.shelf = setupData(a, 'shelf', 'graph create-set Shelf under the tapestry superset').set.tapestryKey;
  a = X.runOps(file, [
    X.op('depth', 'add-property', { concept: k.widgetHeader, parent: k.dimensions, name: 'depth', type: 'number' }),
    X.op('link', 'link-set', { set: k.shelf, parent: k.widgetSuperset }),
  ]);
  k.depth = setupData(a, 'depth', 'graph add-property depth under dimensions').property.property;
  setupData(a, 'link', 'graph link-set Shelf under widget\'s superset');
  const state = CG.readState(file);
  const addr = { ...d.addr };
  for (const name of ['dimensions', 'depth', 'shelf']) {
    const n = X.nodeByKey(state, k[name]);
    if (!n) throw setupFail(`no node ${name}`);
    addr[name] = n.props.uuid;
  }
  addr.tapestrySuperset = d.w.fw.superset('tapestry');
  return { d, state, keys: k, addr };
}

let EXPORTED = null;
/** World A's export of the extended dummy tapestry, by the owner: { text, doc, ext }. */
function exported() {
  if (!EXPORTED) EXPORTED = (async () => {
    const ext = await extended();
    const r = D.runFile({ state: copy(ext.state), ownEvents: ext.d.ownEvents, lmdb: ext.d.lmdb, label: 'import-file-export-a', requests: [D.get('a', 'owner', ext.keys.tapestry)] });
    const x = r.req('a');
    if (x.status !== 200) throw setupFail(`world A's export of the dummy tapestry answered ${x.status} ${show(x.body).slice(0, 400)}`);
    const f = D.fileOf(r, 'a');
    if (f.doc.nodes.length !== 32) throw setupFail(`world A's file holds ${f.doc.nodes.length} nodes, not the extended dummy's 32`);
    return { text: f.text, doc: f.doc, ext };
  })().catch((e) => { EXPORTED = null; throw e; });
  return EXPORTED;
}

// ── world B ──
/** Firmware under KEYS_B, as an install leaves it; withCat adds alice's cat concept as world A holds it. */
function worldB({ withCat = false } = {}) {
  const state = F.emptyGraph();
  const fw = X.firmware(state, { key: KEYS_B });
  const ownEvents = [...fw.letters];
  const addr = {};
  if (withCat) {
    const cat = F.conceptLetters(ALICE, 'cat', { at: 1690000700 });
    for (const e of cat.all) F.today(state, e);
    F.label(state, cat.addr.header, ['ConceptHeader']);
    F.label(state, cat.addr.superset, ['Superset']);
    for (const [f, t, to] of F.wiringOf(cat)) F.wire(state, f, t, to);
    Object.assign(addr, { catHeader: cat.addr.header, catSuperset: cat.addr.superset });
  }
  return { state, ownEvents, fw, addr };
}

/** One harness run as instance B (its key KEYS_B), on the Cypher engine with the fake relays and the spy. */
function runB({ maxNodes = null, exportTiming = {}, env = {}, ...opts } = {}) {
  const timing = Number.isFinite(maxNodes) ? { ...exportTiming, IMPORT_FILE_MAX_NODES: maxNodes } : exportTiming;
  return X.runExport({ label: 'import-file', assistantKeys: { privkey: B_SECRET }, ...opts, env: { TA_PUBKEY: B, ...env }, exportTiming: timing });
}

/** One harness run as world A (its own key), for importing back into the exporting instance. */
function runA(opts = {}) { return X.runExport({ label: 'import-file-a', ...opts }); }

const bytesOf = (doc) => Buffer.from(`${JSON.stringify(doc, null, 2)}\n`, 'utf8');
function post(id, caller, bytes, { dryRun = false, contentType = OCTET, extra = {} } = {}) {
  const url = dryRun ? `${ROUTE}?dryRun=true` : ROUTE;
  return { id, method: 'POST', url, caller, contentType, rawBase64: Buffer.from(bytes).toString('base64'), ...extra };
}

// ── the oracle ──
const DERIVED = /^(.*)-([0-9a-f]{8})(~\d+)?$/;
const parts = (address) => { const [kind, author, ...rest] = String(address).split(':'); return { kind, author, d: rest.join(':') }; };
/** Firmware's addresses, neutral: its headers, supersets and schemas. */
function firmwareAddresses() {
  const out = [];
  for (const [slug] of X.FIRMWARE) out.push(`39998:${P}:${slug}`, `39999:${P}:${slug}-superset`);
  for (const c of ['set', 'word', 'property', 'graph', 'tapestry']) out.push(`39999:${P}:${c}-schema`);
  return out;
}
const real = (address, pk) => String(address).split(P).join(pk);

/** Each derived node's parent, found by hash over world A's real addresses (never from dParent): Map(file address → parent). */
function parentsOf(doc) {
  const fileAddrs = doc.nodes.map((n) => n.address);
  const pool = [...fileAddrs, ...firmwareAddresses()];
  const out = new Map();
  for (const a of fileAddrs) {
    const m = DERIVED.exec(parts(a).d);
    if (!m) continue;
    const parent = pool.find((c) => c !== a && hash8(real(c, TA_A)) === m[2]);
    if (!parent) throw setupFail(`no address in the file or firmware hashes to ${a}'s ${m[2]}`);
    out.set(a, parent);
  }
  return out;
}

/** (file address) → its address on B, written with pk; the hash is always taken over B's real address of the parent. */
function hereOf(doc, pk = B) {
  const fileAddrs = new Set(doc.nodes.map((n) => n.address));
  const parents = parentsOf(doc);
  const memo = new Map();
  const realHere = (a, seen = new Set()) => {
    if (memo.has(a)) return memo.get(a);
    if (seen.has(a)) throw setupFail(`a cycle of parents at ${a}`);
    seen.add(a);
    let out = real(a, B);
    if (fileAddrs.has(a) && parents.has(a)) {
      const { kind, author, d } = parts(a);
      const m = DERIVED.exec(d);
      const parentHere = realHere(parents.get(a), seen);
      out = `${kind}:${real(author, B)}:${m[1]}-${hash8(parentHere)}${m[3] || ''}`;
    }
    memo.set(a, out);
    return out;
  };
  return (a) => { const r = realHere(a); return pk === B ? r : r.split(B).join(pk); };
}
/** The map file address (written with pk) → address on B (written with pk), for every node of the file that changes. */
function addressMap(doc, pk = B) {
  const here = hereOf(doc, pk);
  const m = new Map();
  for (const n of doc.nodes) { const from = real(n.address, pk); const to = here(n.address); if (from !== to) m.set(from, to); }
  return m;
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Each whole address in s replaced by its new one: never the front of a longer one (ADR Decision 2, step 5). */
function rewrite(s, map) {
  let out = String(s);
  for (const [from, to] of [...map].sort((x, y) => y[0].length - x[0].length)) out = out.replace(new RegExp(`${esc(from)}(?![A-Za-z0-9~_-])`, 'g'), to);
  return out;
}
/** Every string in x, rewritten by fn, however deep. */
function mapStrings(x, fn) {
  if (typeof x === 'string') return fn(x);
  if (Array.isArray(x)) return x.map((v) => mapStrings(v, fn));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mapStrings(v, fn)]));
  return x;
}

// ── readers ──
const codeOf = (r) => (r ? r.report || r.code || null : null);
const reportsOf = (d, code) => ((d && Array.isArray(d.reports)) ? d.reports : []).filter((r) => !code || codeOf(r) === code);
const live = (s) => F.live(s);
const nodeAt = (s, address) => F.nodesAt(s, address).filter((n) => !n.labels.includes('NostrEventTag'))[0] || null;
const keyAt = (s, address) => { const n = nodeAt(s, address); return n ? n.props.tapestryKey : null; };
/** A node's tags as arrays [type, value, value1…value4], trailing empties dropped. */
const tagsAt = (s, address) => { const n = nodeAt(s, address); return n ? X.tagArrays(s, n) : []; };
/** The relationships (not HAS_TAG) from the node at one address to the node at another, of a type. */
const relsBetween = (s, from, type, to) => F.relsOf(s, { type }).filter((r) => r.fromNode && r.toNode && r.fromNode.props.uuid === from && r.toNode.props.uuid === to);
/** Every string anywhere in the graph's nodes' and relationships' properties. */
function graphStrings(s) {
  const out = [];
  for (const n of s.nodes) for (const v of Object.values(n.props || {})) X.strings(v, out);
  for (const r of s.rels) for (const v of Object.values(r.props || {})) X.strings(v, out);
  return out;
}
const entriesOf = (s) => S.entriesOf(s);
const importEntries = (s) => entriesOf(s).filter((e) => e.operation === 'import file');
const tally = (xs) => xs.reduce((o, x) => { o[x] = (o[x] || 0) + 1; return o; }, {});
const canon = (o) => JSON.stringify(Object.keys(o || {}).sort().reduce((m, k) => { m[k] = o[k]; return m; }, {}));
/** A deep copy with every object's keys sorted, for comparing two records. */
function sortKeys(x) {
  if (Array.isArray(x)) return x.map(sortKeys);
  if (x && typeof x === 'object') return Object.keys(x).sort().reduce((m, k) => { m[k] = sortKeys(x[k]); return m; }, {});
  return x;
}

module.exports = {
  ROOT, ROUTE, DECL, P, TA_A, KEYS_B, B, B_SECRET, ALICE, OCTET, hash8, childDTag,
  needDecl, copy, extended, exported, worldB, runB, runA, bytesOf, post,
  DERIVED, parts, firmwareAddresses, parentsOf, hereOf, addressMap, rewrite, mapStrings, real,
  codeOf, reportsOf, live, nodeAt, keyAt, tagsAt, relsBetween, graphStrings, entriesOf, importEntries, tally, canon, sortKeys, show,
};
