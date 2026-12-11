'use strict';
/**
 * The graph states of story graph-operations-first-slice #110 (ADR graph-operations-first-slice/0110), in
 * test/helpers/graphFake.js's shape, which test/helpers/cypherEngine.js shares. Its test plan,
 * engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.test-plan.md, names
 * each node and relationship.
 *
 *   fw()        → Promise<{ state, keys, at }>: the seventeen kernel concepts (installedFirmwareGraph.seedFirmware), dog,
 *               toy and pet as today's create-concept makes them (test/helpers/todaysCreateConcept.js), their sets and
 *               elements, and the installed-firmware list naming dog's firmware part, two of its relationships kept.
 *               keys maps each name (H_DOG, S_DOG, WORKING, …) to its tapestryKey, at to its address. Memoized: copy the
 *               state before a change.
 *   fwNoList()  → the same nodes and relationships with no list
 *   empty()     → a state with no nodes
 *   withList(state, list)  a copy of the state with installedFirmwareGraph.addList's list added
 *
 *   LIST, U_MSG, R_MSG, F4, KERNEL_HEADERS, PEER, TA: the plan's names
 *   inChild(fn, { state, args, env, firmwareFolder })  runs fn(ctx, args) in a child process of its own, with the
 *               child environment of graphOpsSuite (TA set, every endpoint dead) and, unless firmwareFolder says
 *               otherwise, an empty firmware folder. ctx: { R (the reader), req(path under the checkout), read (the
 *               cypher engine over ctx.state, each statement logged), log (the statements, { cypher, params }), count(),
 *               state, TA, fail (an error read throws while set) }. → what fn returned, as JSON.
 *   opsRun({ state, requests, cli, firmwareList, keepFirmwareList, firmwareFolder, lifecycle, graphFailures, label, preload, firmwareLoad })  the real catalog in
 *               test/helpers/operationsHarness.js over the state through the cypher engine, lifecycle's system faked,
 *               no firmware folder unless given. → graphOpsSuite.answered's, with state() and dir.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('./graphOpsSuite');
const IF = require('./installedFirmwareGraph');
const CG = require('./cypherGraphFake');
const LF = require('./lifecycleFakes');
const { todaysConcept } = require('./todaysCreateConcept');

const { ROOT, TA, NL, show, assert } = S;
const PEER = 'ee'.repeat(32);
const LIST = `39999:${TA}:installed-firmware`;
const U_MSG = "This instance's firmware has no installed-firmware list, so its own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's. Run `tapestry lifecycle migrate --migration installed-firmware-list`, which writes the list with lifecycle seed-firmware.";
const R_MSG = "The installed firmware hasn't been read in this process, so this instance's own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's.";
const F4 = 'MATCH (h:NostrEvent|TapestryNode) WHERE h.uuid IN $uuids RETURN h.uuid AS uuid LIMIT 1';
const KERNEL_HEADERS = Object.freeze(IF.SLUGS.map((s) => `39998:${TA}:${s}`));
const copy = (x) => JSON.parse(JSON.stringify(x));

const A = Object.freeze({
  H_DOG: `39998:${TA}:dog`, S_DOG: `39999:${TA}:dog-superset`, WORKING: `39999:${TA}:working-dogs`, HERDING: `39999:${TA}:herding-dogs`,
  GUARD: `39999:${TA}:guard-dogs`, ROVER: `39999:${TA}:rover`, LASSIE: `39999:${TA}:lassie`, FIDO: `39999:${TA}:fido`,
  MY_DOGS: `39999:${TA}:my-dogs`, REX: `39999:${TA}:rex`, H_TOY: `39998:${TA}:toy`, S_TOY: `39999:${TA}:toy-superset`,
  SOFT: `39999:${TA}:soft-toys`, PLUSH: `39999:${TA}:plush-toys`, BALL: `39999:${TA}:ball`,
  H_PET: `39998:${TA}:pet`, S_PET: `39999:${TA}:pet-superset`,
});
const LISTED = Object.freeze(['H_DOG', 'S_DOG', 'WORKING', 'HERDING', 'GUARD', 'ROVER', 'LASSIE', 'FIDO']);
const row = (from, type, to) => ({ nodeFrom: { slug: A[from] }, relationshipType: { slug: type }, nodeTo: { slug: A[to] } });
const LISTED_RELS = Object.freeze([
  row('H_DOG', 'IS_THE_CONCEPT_FOR', 'S_DOG'), row('S_DOG', 'IS_A_SUPERSET_OF', 'WORKING'), row('WORKING', 'IS_A_SUPERSET_OF', 'HERDING'),
  row('S_DOG', 'HAS_ELEMENT', 'ROVER'), row('HERDING', 'HAS_ELEMENT', 'LASSIE'),
]);
const KEPT_RELS = Object.freeze([row('WORKING', 'IS_A_SUPERSET_OF', 'GUARD'), row('S_DOG', 'HAS_ELEMENT', 'FIDO')]);

/** The nodes and relationships of FW, with no list. */
async function build() {
  const s = { nodes: [], rels: [], failures: {}, log: [], nextEid: 1 };
  IF.seedFirmware(s, {});
  const byUuid = (uuid) => s.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels: [...labels], props: { ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (node, t) => {
    const props = { type: t[0], value: t[1] === undefined ? '' : t[1], tapestryKey: crypto.randomUUID() };
    if (t[2] !== undefined) props.value1 = t[2];
    link(node, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], props));
  };
  const lettered = (uuid, kind, labels, tags) => {
    const nameTag = tags.find((t) => t[0] === 'name') || tags.find((t) => t[0] === 'names') || [];
    const n = add(['NostrEvent', ...labels, 'TapestryNode'], { uuid, kind, pubkey: TA, name: nameTag[1] || '', created_at: 1763000000, id: crypto.createHash('sha256').update(uuid).digest('hex'), tapestryKey: crypto.randomUUID() });
    for (const t of tags) tag(n, t);
    return n;
  };
  // dog and toy, as today's create-concept makes them, made elements of the firmware supersets it names.
  for (const [name, plural] of [['dog', 'dogs'], ['toy', 'toys'], ['pet', 'pets']]) {
    const made = await todaysConcept({ name, plural, ta: TA });
    for (const e of made.events) {
      const labels = [e.kind === 39998 ? 'ListHeader' : 'ListItem', ...(made.labels[e.uuid] || []).filter((l) => l !== 'ListHeader')];
      lettered(e.uuid, e.kind, [...new Set(labels)], e.tags);
    }
    for (const w of made.wiring) link(byUuid(w.from), w.type, byUuid(w.to));
    for (const m of made.memberships) { const sup = byUuid(m.superset); if (sup) link(sup, 'HAS_ELEMENT', byUuid(m.node)); }
  }
  const setSuperset = byUuid(`39999:${TA}:set-superset`);
  const set = (key, d, name) => {
    const n = lettered(A[key], 39999, ['ListItem', 'Set'], [['d', d], ['name', name], ['json', JSON.stringify({ word: { slug: d, name, wordTypes: ['word', 'set'] }, set: { name, slug: d } })]]);
    link(setSuperset, 'HAS_ELEMENT', n);
    return n;
  };
  const element = (key, d, concept) => lettered(A[key], 39999, ['ListItem'], [['d', d], ['name', d], ['z', `39998:${TA}:${concept}`], ['json', JSON.stringify({ word: { slug: d, name: d, wordTypes: ['word', concept] }, [concept]: { name: d, slug: d, description: `${d}, a ${concept}` } })]]);
  const n = {
    H_DOG: byUuid(A.H_DOG), S_DOG: byUuid(A.S_DOG), H_TOY: byUuid(A.H_TOY), S_TOY: byUuid(A.S_TOY), H_PET: byUuid(A.H_PET), S_PET: byUuid(A.S_PET),
    WORKING: set('WORKING', 'working-dogs', 'working dogs'), HERDING: set('HERDING', 'herding-dogs', 'herding dogs'),
    GUARD: set('GUARD', 'guard-dogs', 'guard dogs'), MY_DOGS: set('MY_DOGS', 'my-dogs', 'my dogs'),
    SOFT: set('SOFT', 'soft-toys', 'soft toys'), PLUSH: set('PLUSH', 'plush-toys', 'plush toys'),
    ROVER: element('ROVER', 'rover', 'dog'), LASSIE: element('LASSIE', 'lassie', 'dog'), FIDO: element('FIDO', 'fido', 'dog'),
    REX: element('REX', 'rex', 'dog'), BALL: element('BALL', 'ball', 'toy'),
  };
  for (const [from, type, to] of [
    ['S_DOG', 'IS_A_SUPERSET_OF', 'WORKING'], ['WORKING', 'IS_A_SUPERSET_OF', 'HERDING'], ['WORKING', 'IS_A_SUPERSET_OF', 'GUARD'],
    ['S_DOG', 'IS_A_SUPERSET_OF', 'GUARD'], ['S_DOG', 'IS_A_SUPERSET_OF', 'MY_DOGS'], ['S_DOG', 'HAS_ELEMENT', 'ROVER'],
    ['HERDING', 'HAS_ELEMENT', 'LASSIE'], ['MY_DOGS', 'HAS_ELEMENT', 'FIDO'], ['S_DOG', 'HAS_ELEMENT', 'REX'],
    ['S_TOY', 'IS_A_SUPERSET_OF', 'SOFT'], ['SOFT', 'IS_A_SUPERSET_OF', 'PLUSH'], ['S_TOY', 'HAS_ELEMENT', 'BALL'],
    // So the guards an operation runs first let the firmware checks speak (the plan's note under FW).
    ['MY_DOGS', 'IS_A_SUPERSET_OF', 'WORKING'], ['S_PET', 'HAS_ELEMENT', 'ROVER'], ['S_PET', 'HAS_ELEMENT', 'LASSIE'], ['S_PET', 'HAS_ELEMENT', 'FIDO'],
  ]) link(n[from], type, n[to]);
  for (const k of Object.keys(A)) assert(n[k] || byUuid(A[k]), `firmwareListGraph: ${k} was made`);
  const keys = Object.fromEntries(Object.keys(A).map((k) => [k, (n[k] || byUuid(A[k])).props.tapestryKey]));
  return { state: s, keys, at: { ...A } };
}

let FW = null;
let NO_LIST = null;
/** FW: the list names the eight "yes" nodes, five relationships and two kept ones. */
async function fw() {
  if (FW) return FW;
  const b = await build();
  IF.seedFirmware(b.state, { list: { version: '1.0.0', at: '2026-12-01T00:00:00.000Z', nodes: LISTED.map((k) => A[k]), relationships: [...LISTED_RELS], kept: [...KEPT_RELS] } });
  FW = { state: b.state, keys: b.keys, at: b.at };
  return FW;
}
/** FW-NOLIST: FW's nodes and relationships, no list. */
async function fwNoList() {
  if (NO_LIST) return NO_LIST;
  NO_LIST = await build();
  return NO_LIST;
}
const empty = () => ({ nodes: [], rels: [], failures: {}, log: [], nextEid: 1 });
/** A copy of `state` with a list added (installedFirmwareGraph.addList). */
function withList(state, list) {
  const s = copy(state);
  IF.addList(s, list);
  return s;
}

// ── runs ──
const SPAWN = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180000 };
const ENGINE = path.join(ROOT, 'test/helpers/cypherEngine.js');
const MODULE = path.join(ROOT, 'src/lib/installedFirmware.js');

function inChild(fn, { state = empty(), args = null, env = {}, firmwareFolder = 'empty' } = {}) {
  const dir = S.tmp('firmware-list-');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ state, args, fn: fn.toString() }));
  const script = `
    for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
    const fs = require('fs');
    const path = require('path');
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const spec = JSON.parse(fs.readFileSync(${show(specFile)}, 'utf8'));
      const E = require(${show(ENGINE)});
      const log = [];
      const ctx = {
        state: spec.state, TA: process.env.TA_PUBKEY || null, fail: null, log,
        read: async (cypher, params) => { log.push({ cypher, params: params || {} }); if (ctx.fail) throw ctx.fail; return E.run(ctx.state, cypher, params || {}).rows; },
        count: () => log.length,
        req: (p) => require(path.join(${show(ROOT)}, p)),
      };
      ctx.R = require(${show(MODULE)});
      const fn = eval('(' + spec.fn + ')');
      out({ ok: await fn(ctx, spec.args) });
    })().catch((e) => out({ error: String((e && e.stack) || e) }));`;
  const childEnv = S.childEnv(dir, { firmwareFolder });
  for (const [k, v] of Object.entries(env)) { if (v === null) delete childEnv[k]; else childEnv[k] = v; }
  const r = spawnSync(process.execPath, ['-e', script], { ...SPAWN, cwd: ROOT, env: childEnv });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split(NL).slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.error) throw new Error(`the child failed: ${res.error.split(NL).slice(0, 4).join(' | ')}`);
  return res.ok;
}

/** One harness run over `state`; see the header. */
function opsRun({ state, requests = [], cli = [], firmwareList, keepFirmwareList = false, firmwareFolder = 'empty', lifecycle = {}, graphFailures = null, label = 'firmware-list-ops-', preload = null, firmwareLoad = null, env: extraEnv = null } = {}) {
  const dir = S.tmp(label);
  const graphFile = path.join(dir, 'graph.json');
  const base = copy(state);
  base.log = [];
  base.failures = graphFailures || {};
  CG.writeState(graphFile, base);
  const lifecycleFile = path.join(dir, 'lifecycle.json');
  LF.newFakeState(lifecycleFile, lifecycle);
  const env = { ...S.childEnv(dir, { firmwareFolder }), ...(extraEnv || {}) };
  const spec = { scenarios: [{ lifecycleFake: { stateFile: lifecycleFile }, graphFake: { stateFile: graphFile, engine: 'cypher' }, requests, cli }] };
  if (firmwareList !== undefined) spec.firmwareList = firmwareList;
  if (keepFirmwareList) spec.keepFirmwareList = true;
  if (preload) spec.preload = preload;
  if (firmwareLoad) spec.firmwareLoad = firmwareLoad;
  const r = S.runHarness(spec, { dir, env });
  return { ...S.answered(r), state: () => CG.readState(graphFile), lifecycle: () => LF.readState(lifecycleFile), dir, env, raw: r };
}

module.exports = {
  TA, PEER, LIST, U_MSG, R_MSG, F4, KERNEL_HEADERS, A, LISTED, LISTED_RELS, KEPT_RELS,
  fw, fwNoList, empty, withList, inChild, opsRun,
};
