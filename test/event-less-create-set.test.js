/**
 * Story 1 (epic: node-primitives) — Create a set with no event behind it
 * (POST /api/normalize/add-subset is now closed with 410; replaced by `graph create-set`).
 *
 * Story: engineering-team/stories/node-primitives/1-event-less-create-set.md
 * ADR:   engineering-team/decisions/node-primitives/0001-event-less-add-subset-primitive.md
 *
 * Three test classes:
 *
 *   U-class (stack-free, always gates CI) — drives the closed handler and the
 *     deployment probe with stubbed dependencies: owner gate (403 before any
 *     Cypher), 410 naming `graph create-set` with zero Cypher/writes/execs,
 *     and the probe's static empty `operations` response.
 *
 *   S-class (source assertions, stack-free) — nodes.js requires only
 *     middleware/auth and names no signing or strfry function; the probe module
 *     has zero requires; both routes are registered in registerNormalizeRoutes;
 *     every advertised operation is a registered POST.
 *
 *   H-class (live, per-test SKIP) — EVERY request rides container loopback on
 *     $TAPESTRY_CONTAINER (default `tapestry`). SKIPs unless that container
 *     serves GET /api/normalize/node-primitives. Verifies the probe body, that
 *     POST /api/normalize/add-subset answers 410 naming `graph create-set`
 *     with zero TA-authored events added in strfry and no node created, and
 *     that an unauthenticated host-side POST answers 401.
 *
 * Firmware safety note: live runs send write Cypher through POST /api/neo4j/query for
 * fixture set-up or clean-up, so turn firmware safety off as the owner (PUT /api/firmware-safety)
 * on the scratch instance before running them.
 */

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const Module = require('module');
const { loopbackRequest: stackRequest, describeResponse } = require('./helpers/stackHttp');

const ROOT = path.resolve(__dirname, '..');
const NODES_MODULE = path.join(ROOT, 'src/api/normalize/nodes.js');
const PROBE_MODULE = path.join(ROOT, 'src/api/normalize/nodePrimitivesProbe.js');
const NORMALIZE_INDEX = path.join(ROOT, 'src/api/normalize/index.js');
const DRIVER_PATH = path.join(ROOT, 'src/lib/neo4j-driver.js');
const FIRMWARE_PATH = path.join(ROOT, 'src/lib/routeFirmware.js');
const AUTH_PATH = path.join(ROOT, 'src/middleware/auth.js');
const DTAG_PATH = path.join(ROOT, 'src/lib/dtag.js');

const HOST_BASE = process.env.BRAINSTORM_BASE_URL || 'http://localhost:7778';
const CONTAINER = process.env.TAPESTRY_CONTAINER || 'tapestry';
const CONTAINER_BASE = `http://127.0.0.1:${process.env.TAPESTRY_CONTAINER_PORT || '7778'}`;

const ROUTE = '/api/normalize/add-subset';
const PROBE_ROUTE = '/api/normalize/node-primitives';

// The probe's exact static evidence body. `add-subset` is closed (410), so
// `operations` is empty.
const EXPECTED_PROBE = { success: true, surface: 'node-primitives', operations: [] };

// Closed nodes.js only imports the auth middleware — zero Neo4j, signing, or strfry imports.
const EXPECTED_REQUIRES = ['../../middleware/auth'];
const FORBIDDEN = ['child_process', 'nostr-tools', 'assistantKeys', 'publishToStrfry', 'signAndFinalize', 'strfry'];

const NODES_MISSING =
  'src/api/normalize/nodes.js does not exist yet — the event-less add-subset primitive ' +
  '(ADR node-primitives/0001 Option A) is not implemented.';
const PROBE_MISSING =
  'src/api/normalize/nodePrimitivesProbe.js does not exist yet — the node-primitives deployment ' +
  'probe (ADR node-primitives/0001 decision 1) is not implemented.';

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function readSafe(p) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch { return null; }
}

function short(x, n = 200) {
  const s = typeof x === 'string' ? x : JSON.stringify(x);
  return s == null ? String(s) : s.slice(0, n);
}

// Key-order-insensitive deep equality (the probe body).
function stable(x) {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
  if (x && typeof x === 'object') {
    return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${stable(x[k])}`).join(',')}}`;
  }
  return JSON.stringify(x);
}
function sameBody(a, b) { return stable(a) === stable(b); }

/* ── U-class plumbing ──────────────────────────────────────────────────── */

// Every read and write answers no rows: U-class never scripts graph state
// (see the file header). The call log lets tests prove "no Cypher ran" and
// "no write statement ran".
const driverCalls = [];
async function noRows(cypher, params) {
  driverCalls.push({ cypher: String(cypher), params: params || {} });
  return [];
}
const driverStub = {
  runCypher: noRows,
  writeCypher: noRows,
  getDriver() { throw new Error('U-class tests must never open a real Neo4j driver'); },
  closeDriver: async () => {},
  toJS: (v) => v,
};

// A syntactically valid pubkey that is no deployment's TA — built at runtime
// so no 64-hex literal lives in this file (CLAUDE.md: never hardcode the TA).
const FAKE_TA = 'ab'.repeat(32);
const firmwareState = { ta: FAKE_TA, setConcept: true };
const REL_ALIASES = {
  CLASS_THREAD_INITIATION: 'IS_THE_CONCEPT_FOR',
  CLASS_THREAD_PROPAGATION: 'IS_A_SUPERSET_OF',
  CLASS_THREAD_TERMINATION: 'HAS_ELEMENT',
  IS_THE_CONCEPT_FOR: 'IS_THE_CONCEPT_FOR',
  IS_A_SUPERSET_OF: 'IS_A_SUPERSET_OF',
  HAS_ELEMENT: 'HAS_ELEMENT',
};
const firmwareStub = {
  getTAPubkey: () => firmwareState.ta,
  conceptUuid: (slug) => (slug === 'set' && firmwareState.setConcept && firmwareState.ta
    ? `39998:${firmwareState.ta}:set` : null),
  relAlias: (x) => {
    if (REL_ALIASES[x]) return REL_ALIASES[x];
    throw new Error(`unknown relationship type ${x}`);
  },
  // src/lib/routeFirmware.js's relNames: one getter per key, each read through relAlias when asked.
  relNames: (map) => Object.freeze(Object.defineProperties({}, Object.fromEntries(Object.entries(map).map(([k, slug]) => [k, { enumerable: true, get: () => firmwareStub.relAlias(slug) }])))),
};

// Put `exportsObj` in require.cache for `p`; returns a function restoring
// whatever was cached before (or nothing).
function stubModule(p, exportsObj) {
  const resolved = require.resolve(p);
  const saved = require.cache[resolved];
  const m = new Module(resolved, null);
  m.filename = resolved;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[resolved] = m;
  return () => {
    if (saved) require.cache[resolved] = saved;
    else delete require.cache[resolved];
  };
}

/**
 * Load a FRESH nodes.js with the firmware stub answering `state`, then put
 * the real driver/firmware cache entries back. Fresh per test, so the suite
 * holds whether the module resolves the TA pubkey at load or per request.
 * The real auth and dtag modules are loaded first, so they never capture a
 * stub. Throws a feature-missing error (not an opaque MODULE_NOT_FOUND) while
 * the module has not been implemented.
 */
function loadNodes(state = {}) {
  if (!fs.existsSync(NODES_MODULE)) throw new Error(NODES_MISSING);
  if (!fs.existsSync(FIRMWARE_PATH)) throw new Error('src/lib/routeFirmware.js does not exist yet (ADR graph-operations-first-slice/0112 Decision 1)');
  Object.assign(firmwareState, { ta: FAKE_TA, setConcept: true }, state);
  require(AUTH_PATH);
  require(DTAG_PATH);
  const restoreDriver = stubModule(DRIVER_PATH, driverStub);
  const restoreFirmware = stubModule(FIRMWARE_PATH, firmwareStub);
  const resolved = require.resolve(NODES_MODULE);
  try {
    delete require.cache[resolved];
    const mod = require(NODES_MODULE);
    assert(typeof mod.handleAddSubset === 'function',
      'nodes.js must export handleAddSubset (ADR Implementation notes).');
    return mod;
  } finally {
    delete require.cache[resolved];
    restoreFirmware();
    restoreDriver();
  }
}

// child_process call counting — wrap-and-delegate, active only around one
// handler invocation. The primitive must never shell out (no strfry import).
const CP_FNS = ['exec', 'execFile', 'spawn', 'fork', 'execSync', 'execFileSync', 'spawnSync'];
async function countCpCalls(fn) {
  let count = 0;
  const originals = {};
  for (const k of CP_FNS) {
    originals[k] = cp[k];
    cp[k] = function (...args) { count++; return originals[k].apply(cp, args); };
  }
  try { await fn(); }
  finally { for (const k of CP_FNS) cp[k] = originals[k]; }
  return count;
}

function mkRes() {
  return {
    statusCode: null,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(o) { if (this.statusCode === null) this.statusCode = 200; this.body = o; return this; },
  };
}

const VALID_BODY = { parentUuid: 'u-parent', name: 'A subset', description: 'why it exists' };
const WRITE_RE = /\b(MERGE|CREATE|DELETE|SET)\b/;

async function invoke(mod, reqOverrides = {}) {
  const before = driverCalls.length;
  const res = mkRes();
  const req = { session: {}, localTrusted: false, body: {}, ...reqOverrides };
  const cpCalls = await countCpCalls(() => mod.handleAddSubset(req, res));
  const calls = driverCalls.slice(before);
  return {
    res,
    cypherCalls: calls.length,
    writeCalls: calls.filter((c) => WRITE_RE.test(c.cypher)).length,
    cpCalls,
  };
}

function requireProbe() {
  if (!fs.existsSync(PROBE_MODULE)) throw new Error(PROBE_MISSING);
  delete require.cache[require.resolve(PROBE_MODULE)];
  const mod = require(PROBE_MODULE);
  assert(typeof mod.handleNodePrimitivesProbe === 'function',
    'nodePrimitivesProbe.js must export handleNodePrimitivesProbe (ADR Implementation notes).');
  return mod;
}

/* ── H-class plumbing (container loopback only) ────────────────────────── */

// One request over container loopback — the local-operator path (req.localTrusted),
// through the shared helper: { status, json, raw, noResponse } with the real HTTP status,
// or noResponse — never a status made up when nothing answered (honest-test-gate #1,
// ADR honest-test-gate/0001 §6; guard C9).
function loopbackRequest(method, pathname, body, { maxSeconds = 60 } = {}) {
  return stackRequest({ container: CONTAINER, method, url: `${CONTAINER_BASE}${pathname}`, body, timeoutS: maxSeconds });
}

// Fixture and read-back Cypher through POST /api/neo4j/query on the same
// loopback (localTrusted passes its write gate).
function loopbackCypher(cypher, params = {}) {
  const res = loopbackRequest('POST', '/api/neo4j/query', { cypher, params });
  const { status, json, raw } = res;
  if (status !== 200 || !json || json.success !== true) {
    throw new Error(`Cypher via loopback /api/neo4j/query failed: ${describeResponse(res)} body=${short(json || raw)}`);
  }
  return json.data || [];
}

// This deployment's TA pubkey, resolved at runtime over loopback — it differs
// on every deployment (CLAUDE.md), and on a scratch container it is that
// container's own.
let taPubkey = null;
function resolveTaPubkey() {
  if (taPubkey) return taPubkey;
  const { json } = loopbackRequest('GET', '/api/assistant/pubkey');
  if (!json || !/^[0-9a-f]{64}$/.test(json.pubkey || '')) {
    throw new Error(
      `GET /api/assistant/pubkey on '${CONTAINER}' did not answer a TA pubkey (got ${short(json)}). The ` +
      'no-event bracket counts only TA-authored events and must not fall back to a whole-corpus count, ' +
      'which live strfry-router ingest races (ADR test-suite-hermeticity/0001).');
  }
  taPubkey = json.pubkey;
  return taPubkey;
}

// Counts ONLY events this instance could author — the one axis router ingest
// cannot move (ADR test-suite-hermeticity/0001).
function strfryTaCount(ta) {
  const filter = encodeURIComponent(JSON.stringify({ authors: [ta] }));
  const { json } = loopbackRequest('GET', `/api/strfry/scan/count?filter=${filter}`);
  if (!json || json.success !== true || typeof json.count !== 'number') {
    throw new Error(`GET /api/strfry/scan/count did not answer a count (got ${short(json)})`);
  }
  return json.count;
}

// The live class runs only against a container that is reachable over
// loopback AND serves this feature's probe. Anything else SKIPs, with one
// note saying why and how to run it.
let ready = null;
let noted = false;
function liveReady() {
  if (ready) return ready;
  try {
    const cls = loopbackRequest('GET', '/api/auth/user-classification', undefined, { maxSeconds: 5 });
    if (cls.status !== 200) {
      ready = { ok: false, reason: `container '${CONTAINER}' did not answer over loopback (${describeResponse(cls)})` };
      return ready;
    }
    const probe = loopbackRequest('GET', PROBE_ROUTE, undefined, { maxSeconds: 5 });
    if (probe.status !== 200 || !probe.json || probe.json.surface !== 'node-primitives') {
      ready = {
        ok: false,
        reason: `container '${CONTAINER}' does not serve GET ${PROBE_ROUTE} (${describeResponse(probe)}) — ` +
          'it runs code without this feature',
      };
      return ready;
    }
    ready = { ok: true, reason: '' };
  } catch (e) {
    ready = { ok: false, reason: `container '${CONTAINER}' is unreachable via docker exec (${String(e.message).split('\n')[0]})` };
  }
  return ready;
}
function skipUnlessLive() {
  const r = liveReady();
  if (!r.ok && !noted) {
    noted = true;
    console.log(`  NOTE  live matrix skipped: ${r.reason}. To run it against a throwaway instance: ` +
      'TAPESTRY_CONTAINER=$(bash scripts/scratch-stack.sh up)');
  }
  return r.ok;
}

function addressFor(ta, name, parentUuid) {
  const { childDTag } = require(DTAG_PATH);
  return `39999:${ta}:${childDTag(name, parentUuid)}`;
}

function nodeState(uuid) {
  const rows = loopbackCypher(
    'MATCH (n:NostrEvent|TapestryNode {uuid: $u}) RETURN n.id AS id, labels(n) AS labels, n.name AS name, n.pubkey AS pubkey',
    { u: uuid });
  if (rows.length === 0) return { exists: false, count: 0 };
  const r = rows[0];
  return {
    exists: true,
    count: rows.length,
    id: r.id,
    hasId: r.id !== null && r.id !== undefined,
    labels: r.labels || [],
    name: r.name,
    pubkey: r.pubkey,
  };
}

let fx = null;
function ensureFixtures() {
  if (fx) return fx;
  const ta = resolveTaPubkey();
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const p = `test-nodeprim-${stamp}`;
  const f = {
    ta,
    stamp,
    header: `${p}-header`,
    sup: `${p}-sup`,
    alphaName: `Nodeprim Closed ${stamp}`,
  };
  f.alpha = addressFor(ta, f.alphaName, f.sup);
  loopbackCypher(`
    CREATE (h:NostrEvent:ListHeader {uuid: $header, name: 'nodeprim fixture concept', pubkey: $ta, id: $hid, kind: 39998})
    CREATE (s:NostrEvent:ListItem:Superset {uuid: $sup, name: 'nodeprim fixture superset', pubkey: $ta, id: $sid, kind: 39999})
    CREATE (h)-[:IS_THE_CONCEPT_FOR]->(s)
  `, { ta, header: f.header, hid: `${p}-id-h`, sup: f.sup, sid: `${p}-id-s` });
  fx = f;
  return fx;
}

function teardownFixtures() {
  if (!fx) return;
  const uuids = [fx.header, fx.sup, fx.alpha];
  try {
    loopbackCypher(
      'MATCH (n:NostrEvent|TapestryNode) WHERE n.uuid IN $uuids OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag) DETACH DELETE t, n',
      { uuids });
  } catch (e) {
    console.log(`  WARN  fixture cleanup failed on '${CONTAINER}' (${e.message}); uuids: ${uuids.join(', ')}`);
  }
}

const tests = [];
function t(name, fn) { tests.push([name, fn]); }

/* ══════════════ U-class — the handler on stubbed dependencies ══════════════ */

t('U1 (AC-3): an authenticated NON-owner session gets 403 before any Cypher runs, with zero child_process calls', async () => {
  const mod = loadNodes();
  const { res, cypherCalls, cpCalls } = await invoke(mod, {
    session: { authenticated: true, pubkey: 'f'.repeat(64) }, localTrusted: false, body: { ...VALID_BODY },
  });
  assert(res.statusCode === 403,
    `an authenticated non-owner must get 403 from the in-handler gate (isOwner || localTrusted — ADR decision 3); got ${res.statusCode}.`);
  assert(res.body && res.body.success === false, `the 403 body must carry success:false (got ${short(res.body)}).`);
  assert(cypherCalls === 0, `the gate must fire BEFORE any Cypher (ADR decision 3); ${cypherCalls} driver call(s) ran.`);
  assert(cpCalls === 0, `the primitive must never shell out; ${cpCalls} child_process call(s) ran.`);
});

t('U2 (AC-3): an unauthenticated-shaped caller (empty session, not localTrusted) gets 403 before any Cypher runs', async () => {
  const mod = loadNodes();
  const { res, cypherCalls, cpCalls } = await invoke(mod, { session: {}, localTrusted: false, body: { ...VALID_BODY } });
  assert(res.statusCode === 403, `expected 403 from the gate (got ${res.statusCode}).`);
  assert(cypherCalls === 0, `the gate must fire BEFORE any Cypher; ${cypherCalls} driver call(s) ran.`);
  assert(cpCalls === 0, `zero child_process calls expected; got ${cpCalls}.`);
});

t('U3 (AC-3): a trusted local operator (req.localTrusted) gets 410 naming graph create-set with zero Cypher or child_process calls', async () => {
  const mod = loadNodes();
  const { res, cypherCalls, cpCalls } = await invoke(mod, { session: {}, localTrusted: true, body: { ...VALID_BODY } });
  assert(res.statusCode === 410,
    `closed add-subset must answer 410 for localTrusted callers; got ${res.statusCode} ${short(res.body)}.`);
  assert(res.body && res.body.success === false && /graph create-set/i.test(res.body.error || ''),
    `410 answer must name graph create-set; got ${short(res.body)}.`);
  assert(cypherCalls === 0, `closed route must run zero Cypher; ${cypherCalls} call(s) ran.`);
  assert(cpCalls === 0, `zero child_process calls expected; got ${cpCalls}.`);
});

t('U4 (AC-3): closed add-subset answers 410 regardless of body fields and runs zero Cypher', async () => {
  const mod = loadNodes();
  for (const body of [{}, { name: 'x' }, { parentUuid: 'p' }, { ...VALID_BODY }]) {
    const { res, cypherCalls, cpCalls } = await invoke(mod, { session: {}, localTrusted: true, body });
    assert(res.statusCode === 410 && res.body && res.body.success === false && /graph create-set/i.test(res.body.error || ''),
      `body ${short(body)} must answer 410 naming graph create-set; got ${res.statusCode} ${short(res.body)}.`);
    assert(cypherCalls === 0 && cpCalls === 0, `closed route must touch nothing; cypher=${cypherCalls} cp=${cpCalls}.`);
  }
});

t('U5 (AC-1): closed add-subset answers 410 with no TA pubkey and writes nothing', async () => {
  const mod = loadNodes({ ta: null });
  const { res, cypherCalls, writeCalls, cpCalls } = await invoke(mod, { session: {}, localTrusted: true, body: { ...VALID_BODY } });
  assert(res.statusCode === 410 && res.body && res.body.success === false && /graph create-set/i.test(res.body.error || ''),
    `closed add-subset must answer 410 naming graph create-set; got ${res.statusCode} ${short(res.body)}.`);
  assert(cypherCalls === 0 && writeCalls === 0 && cpCalls === 0, 'closed route must write nothing');
});

t('U6 (AC-1): closed add-subset answers 410 with no set concept and writes nothing', async () => {
  const mod = loadNodes({ setConcept: false });
  const { res, cypherCalls, writeCalls } = await invoke(mod, { session: {}, localTrusted: true, body: { ...VALID_BODY } });
  assert(res.statusCode === 410 && res.body && res.body.success === false && /graph create-set/i.test(res.body.error || ''),
    `closed add-subset must answer 410 naming graph create-set; got ${res.statusCode} ${short(res.body)}.`);
  assert(cypherCalls === 0 && writeCalls === 0, 'closed route must write nothing');
});

t('U7 (AC-1): closed add-subset does not consult Neo4j and answers 410', async () => {
  const mod = loadNodes();
  const { res, cypherCalls, writeCalls } = await invoke(mod, { session: {}, localTrusted: true, body: { ...VALID_BODY } });
  assert(res.statusCode === 410 && res.body && res.body.success === false && /graph create-set/i.test(res.body.error || ''),
    `closed add-subset must answer 410 naming graph create-set; got ${res.statusCode} ${short(res.body)}.`);
  assert(cypherCalls === 0 && writeCalls === 0, 'closed route must write nothing');
});

t('U8 (AC-1): closed nodes.js no longer exports write helpers', () => {
  const mod = loadNodes();
  assert(typeof mod.handleAddSubset === 'function', 'nodes.js must still export handleAddSubset');
  assert(mod.buildSubsetTags === undefined, 'retired nodes.js should drop buildSubsetTags');
});

t('U9 (AC-1): closed add-subset message names graph create-set', () => {
  const mod = loadNodes();
  assert(typeof mod.ADD_SUBSET_CLOSED === 'string' && /graph create-set/i.test(mod.ADD_SUBSET_CLOSED),
    `ADD_SUBSET_CLOSED must name graph create-set; got ${short(mod.ADD_SUBSET_CLOSED)}`);
});

t('U10 (book frame "shipped"): the probe handler answers 200 with the exact static evidence body, byte-identical on repeat', async () => {
  const mod = requireProbe();
  const a = mkRes();
  const b = mkRes();
  await mod.handleNodePrimitivesProbe({}, a);
  await mod.handleNodePrimitivesProbe({}, b);
  assert(a.statusCode === 200 && sameBody(a.body, EXPECTED_PROBE),
    `the probe must answer 200 ${JSON.stringify(EXPECTED_PROBE)} to a bare request (ADR decision 1); got ${a.statusCode} ${short(a.body)}.`);
  assert(JSON.stringify(a.body) === JSON.stringify(b.body),
    'repeated probes must be byte-identical — a static literal, nothing computed (ADR relationship-primitives/0002 contract).');
});

/* ══════════════ S-class — structural event-less guarantee + registration ══════════════ */

t('S1 (closed): nodes.js requires only ../../middleware/auth — structurally unable to query, sign, or touch strfry', () => {
  const src = readSafe(NODES_MODULE);
  assert(src !== null, NODES_MISSING);
  const specifiers = [];
  const re = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(src)) !== null) specifiers.push(m[1].replace(/^node:/, ''));
  const got = [...new Set(specifiers)].sort();
  assert(JSON.stringify(got) === JSON.stringify(EXPECTED_REQUIRES),
    `nodes.js must require EXACTLY ${JSON.stringify(EXPECTED_REQUIRES)} — the import boundary IS the ` +
    `no-event guarantee (ADR Option A); got ${JSON.stringify(got)}.`);
  for (const bad of FORBIDDEN) {
    assert(!specifiers.some((s) => s.includes(bad)),
      `nodes.js must never require anything matching "${bad}" — no event is signed or stored (story criterion 1).`);
  }
  assert(!/publishToStrfry|signAndFinalize|finalizeEvent/.test(src),
    'nodes.js must not reference publishToStrfry, signAndFinalize or finalizeEvent at all.');
});

t('S2 (book frame "shipped"): nodePrimitivesProbe.js has ZERO requires or imports — the empty import surface is its zero-side-effect guarantee', () => {
  const src = readSafe(PROBE_MODULE);
  assert(src !== null, PROBE_MISSING);
  assert(!/require\s*\(/.test(src), 'nodePrimitivesProbe.js must contain no require calls (ADR decision 1).');
  assert(!/^\s*import\b/m.test(src) && !/\bimport\s*\(/.test(src),
    'nodePrimitivesProbe.js must not use import statements or dynamic import() either.');
});

t('S3 (AC-1, AC-3): POST /api/normalize/add-subset and GET /api/normalize/node-primitives are registered in registerNormalizeRoutes, and every advertised operation is a registered POST', () => {
  const src = readSafe(NORMALIZE_INDEX);
  assert(src !== null, 'src/api/normalize/index.js missing — re-baseline this sentinel.');
  const fnStart = src.indexOf('function registerNormalizeRoutes');
  const fnEnd = src.indexOf('module.exports = { registerNormalizeRoutes }');
  assert(fnStart !== -1 && fnEnd !== -1 && fnStart < fnEnd,
    'could not locate registerNormalizeRoutes in normalize/index.js — re-baseline this sentinel.');
  const block = src.slice(fnStart, fnEnd);
  assert(/require\(\s*['"]\.\/nodes['"]\s*\)/.test(block),
    'registerNormalizeRoutes must require ./nodes inline (ADR Implementation notes).');
  assert(/require\(\s*['"]\.\/nodePrimitivesProbe['"]\s*\)/.test(block),
    'registerNormalizeRoutes must require ./nodePrimitivesProbe inline (ADR Implementation notes).');
  assert(/app\.post\(\s*['"]\/api\/normalize\/add-subset['"]/.test(block),
    `POST ${ROUTE} is not registered — the primitive is not reachable (ADR decision 1).`);
  assert(/app\.get\(\s*['"]\/api\/normalize\/node-primitives['"]/.test(block),
    `GET ${PROBE_ROUTE} is not registered — staging and production would have no deployment evidence (ADR decision 1).`);
  for (const op of EXPECTED_PROBE.operations) {
    assert(new RegExp(`app\\.post\\(\\s*['"]/api/normalize/${op}['"]`).test(src),
      `the probe advertises "${op}" but POST /api/normalize/${op} is not registered — the evidence would lie.`);
  }
});

t('S4 (AC-1): the nodes.js header documents the event-less contract and its durability note', () => {
  const src = readSafe(NODES_MODULE);
  assert(src !== null, NODES_MISSING);
  const header = (src.match(/^\s*\/\*\*?[\s\S]*?\*\//) || [''])[0];
  assert(/event-less|eventless|no event/i.test(header),
    'the module header must state the event-less contract: no event is signed or stored (ADR Implementation notes).');
  assert(/backup/i.test(header) && /§30|BIBLE/.test(header),
    'the module header must carry the durability fact — only a Neo4j backup preserves an event-less set (BIBLE §30).');
});

/* ══════════════ H-class — live matrix over container loopback ══════════════ */

t('H0: the probe answers 200 with the static empty operations body over loopback', async () => {
  if (!skipUnlessLive()) return 'SKIP';
  const r = loopbackRequest('GET', PROBE_ROUTE);
  assert(r.status === 200 && r.json && sameBody(r.json, EXPECTED_PROBE),
    `GET ${PROBE_ROUTE} must answer 200 ${JSON.stringify(EXPECTED_PROBE)}; got ${describeResponse(r)} ${short(r.json || r.raw)}.`);
});

t('H1: closed add-subset answers 410 naming graph create-set over loopback, creates no node, and publishes no TA-authored event', async () => {
  if (!skipUnlessLive()) return 'SKIP';
  const f = ensureFixtures();
  const before = strfryTaCount(f.ta);
  const r = loopbackRequest('POST', ROUTE, { parentUuid: f.sup, name: f.alphaName, description: 'closed route probe' });
  const after = strfryTaCount(f.ta);
  assert(r.status === 410 && r.json && r.json.success === false && /graph create-set/i.test(String(r.json.error || '')),
    `POST ${ROUTE} must answer 410 naming graph create-set; got ${describeResponse(r)} ${short(r.json || r.raw)}.`);
  assert(before === after, `closed add-subset must publish no event: TA-authored strfry count went ${before} -> ${after}.`);
  assert(!nodeState(f.alpha).exists, `closed add-subset must create no node at ${f.alpha}.`);
});

t('H2: an unauthenticated host-side POST to closed add-subset is denied 401 (default-deny, before the handler)', async () => {
  if (!skipUnlessLive()) return 'SKIP';
  if (CONTAINER !== 'tapestry') return 'SKIP';
  const r = await fetch(`${HOST_BASE}${ROUTE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ parentUuid: 'x', name: 'y' }),
    signal: AbortSignal.timeout(8000),
  });
  assert(r.status === 401, `an unauthenticated host-side POST ${ROUTE} must be denied 401 by default-deny; got ${r.status}.`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- event-less-create-set tests (epic node-primitives, Story 1 — closed route) ---');
  let pass = 0, fail = 0, skipped = 0;
  const failures = [];
  try {
    for (const [name, fn] of tests) {
      try {
        const r = await fn();
        if (r === 'SKIP') { console.log(`  SKIP  ${name}`); skipped++; }
        else { console.log(`  PASS  ${name}`); pass++; }
      } catch (err) {
        console.log(`  FAIL  ${name}\n        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    if (fx) teardownFixtures();
  }
  console.log(`\nevent-less-create-set: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
