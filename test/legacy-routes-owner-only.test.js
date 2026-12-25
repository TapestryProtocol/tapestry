'use strict';
/**
 * The legacy routes that write the concept graph, run code or sign, owner-only.
 *   Story: engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.md (AC1 to AC9)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0125-legacy-routes-owner-only.md (Decisions 1 to 4,
 *          Amendment 2)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.test-plan.md (LR1 to LR22)
 *
 * Stack-free. The route cases run the REAL authMiddleware in front of marker handlers in a child process
 * (test/helpers/accessHarness.js), with the owner and an admin read through the conf seam, as the admin-action sweep
 * does: the owner and an admin come proxied, as nginx traffic does, and a direct-local caller comes with no forwarding
 * header. USE /admin/queues is outside the API prefix, so the middleware passes it on; there the guard src/api/index.js
 * mounts it behind is run instead. The write-Cypher cases run queryPost in this process with the Bolt driver stubbed
 * through the require cache, as test/neo4j-query-public-reads.test.js does, with a temporary conf and settings file
 * set before anything reads them and put back after.
 *
 *   LR1   each of the 51 routes of Decision 1 is an owner-only action in the table, and resolves owner-only     [AC1]
 *   LR2   an admin's call of each of the 51 is 403 "Only the owner can do this.", and the marker never runs      [AC1]
 *   LR3   the owner's session and a direct-local caller reach each of the 51                                     [AC1]
 *   LR4   on POST /api/neo4j/query an admin's write is 403, and the driver neither writes nor reads              [AC2]
 *   LR5   the owner's write and a direct-local write run                                                          [AC2]
 *   LR6   an admin's read is planned as a visitor's is: a plain read runs, and a procedure call or LOAD CSV
 *         the plan check refuses is 403 and nothing runs (Amendment 2)                                           [AC8]
 *   LR7   a visitor's write and a signed-in stranger's write are refused as today                                [AC2]
 *   LR8   each of the 21 routes of Decision 3 is an owner-only action in the table                               [AC3]
 *   LR9   an admin is refused 403 on each of the 21, and the marker never runs                                   [AC3]
 *   LR10  the owner's session reaches each of the 21; a direct-local caller each but USE /admin/queues            [AC3]
 *   LR11  every key of the table before this change is still a key, and every entry outside the 74 has the access
 *         and kind it had (test/fixtures/legacy-routes-owner-only/route-table-before.json, taken from staging);
 *         and the only other paths whose resolved access moved are the two POST /api/tapestry-key/:key also
 *         matches; a key a later ADR moved (MOVED_LATER) has, and resolves to, the access that ADR gives it    [AC4]
 *   LR12  the firmware install's in-process bridge request, as it builds it, passes the central check on every
 *         /api/normalize/ and /api/tapestry-key/ route the install posts to                                     [AC5]
 *   LR13  no operation's description or refusal names one of the 74 routes in a sentence that doesn't say only
 *         the owner can call it, or that names an admin or the owner's side, but for a sentence that is a rule's
 *         own words (src/operations/rules/ is left alone)                                                       [AC6]
 *   LR14  GET /api/backups/download and GET /api/get-customer-relay-keys are owner-only reads in the table, and
 *         resolve owner-only (Amendment 2)                                                                      [AC7]
 *   LR15  an admin's call of either is 403 "Only the owner can do this." and the handler never runs; the owner's
 *         session and a direct-local caller reach it                                                            [AC7]
 *   LR16  the owner's session and a direct-local caller read without the plan check, a procedure call included [AC8]
 *   LR17  a cypher that isn't a string (an array, an object, a number, true) is refused with 400, and nothing
 *         runs, for a visitor and for the owner (Amendment 2)                                                   [AC9]
 *   LR18  params that isn't an object (a string, an array, a number, and the falsy 0, false and '') is refused
 *         with 400, and nothing runs; absent or null, it is read as no params                                   [AC9]
 *   LR19  a session that holds the owner's pubkey but isn't authenticated is not the owner's: its write is 403
 *         and isOwnerSession answers false                                                                       [AC2]
 *   LR20  each of the 74 routes the API description describes names no admin as a caller, and its 403 is the
 *         NotOwner response or says "Signed in, but not the owner"                                              [AC6]
 *   LR21  the API description of POST /api/neo4j/query says an admin's read is planned, and documents its 400
 *         for a cypher that isn't a string and params that isn't an object                                      [AC8, AC9]
 *   LR22  the API description of POST /api/neo4j/query documents params as an object, and its 403             [AC8]
 *
 * The suite names each route of Decisions 1 and 3 and Amendment 2 as a literal, so a route that drops out of the
 * lists fails it. "The 74" is the 72 of Decisions 1 and 3 and the two reads of Amendment 2.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TABLE = path.join(ROOT, 'src/middleware/routeAccess.js');
const AUTH = path.join(ROOT, 'src/middleware/auth.js');
const HARNESS = path.join(ROOT, 'test/helpers/accessHarness.js');
const QUERYPOST = path.join(ROOT, 'src/api/neo4j/queryPost.js');
const DRIVER = path.join(ROOT, 'src/lib/neo4j-driver.js');
const API_INDEX = path.join(ROOT, 'src/api/index.js');
const INSTALL = path.join(ROOT, 'src/firmware/install.js');
const CATALOG = path.join(ROOT, 'src/operations/catalog');
const BEFORE = require('./fixtures/legacy-routes-owner-only/route-table-before.json').entries;
const OPENAPI = path.join(ROOT, 'src/api/openapi.yaml');
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);

const OWNER = 'a'.repeat(64);
const ADMIN = 'c'.repeat(64);
const STRANGER = 'b'.repeat(64);
const fill = (p) => p.replace(/:[A-Za-z0-9_]+/g, 'x');
const OWNER_ONLY_ACTION = { access: 'owner-only', kind: 'action' };
const OWNER_ONLY_WORDS = 'Only the owner can do this.';

// ── ADR 0125 Decision 1: the 51 routes that write the concept graph ──
const NORMALIZE = [
  'add-node-as-element', 'add-relationship', 'add-subset', 'add-to-set', 'adoption-disposition', 'apply-enumerations',
  'approve-proposal', 'create-child-goal', 'create-concept', 'create-element', 'create-property', 'create-resource',
  'create-set', 'create-work-record', 'delete-relationship', 'enumerate', 'fork-node', 'generate-property-tree', 'json',
  'link-concepts', 'make-proposal', 'migrate-primary-property-ztags', 'note-goal-idea', 'prune-superset-edges',
  'reconcile-primary-property', 'record-priority-signal', 'record-restore-drill', 'restore-brain', 'save-element-json',
  'save-schema', 'set-b-tag', 'set-json-tag', 'set-slug', 'skeleton', 'skip-proposal', 'trusted-dictionary-snapshot',
  'update-goal-intent', 'verify-resource', 'wire-implicit-elements',
];
const DECISION_1 = [
  ...NORMALIZE.map((n) => `POST /api/normalize/${n}`),
  'POST /api/concept/:handle/b-append',
  'POST /api/concept/:handle/b-defer',
  'POST /api/concept/:handle/pull-community-class-thread',
  'POST /api/concept/:handle/self-declare',
  'POST /api/io/imports/:tempId/execute',
  'POST /api/neo4j/event-update',
  'POST /api/property/generate-json-schema',
  'POST /api/delete-all-relationships',
  'POST /api/firmware/install',
  'POST /api/tapestry-key/initialize',
  'POST /api/run-script',
  'POST /api/tapestry-key/:key',
];

// ── ADR 0125 Decision 3: the 21 routes that run code, control services, sign or hold keys ──
const DECISION_3 = [
  // They run code.
  'POST /api/brainstorm-control', 'POST /api/run-task', 'POST /api/scheduled-tasks/create',
  'POST /api/scheduled-tasks/update', 'POST /api/post-blacklist-config', 'POST /api/post-graperank-config',
  'POST /api/post-whitelist-config',
  // They control services.
  'POST /api/service-management/control', 'GET /api/systemd-services', 'POST /api/streaming-etl/control',
  'POST /api/strfry/router-restart',
  // They sign or make keys.
  'POST /api/trusted-list/publish', 'POST /api/generate-nip85', 'POST /api/publish-kind30382',
  'POST /api/create-all-customer-relays',
  // They wipe.
  'POST /api/strfry/wipe', 'DELETE /api/search/profiles/meili/wipe', 'POST /api/search/profiles/meili/prune-unscored',
  // They hold customers' keys.
  'POST /api/backup-customers', 'POST /api/restore/customer',
  // The job queue.
  'USE /admin/queues',
];
const QUEUES = 'USE /admin/queues';
const ALL_72 = [...DECISION_1, ...DECISION_3];

// ── ADR 0125 Amendment 2: the two reads that hand over customers' keys: the download of the zips
// POST /api/backup-customers writes, and one customer's relay keys ──
const DOWNLOAD = 'GET /api/backups/download';
const RELAY_KEYS = 'GET /api/get-customer-relay-keys';
const AMENDMENT_2 = [DOWNLOAD, RELAY_KEYS];
const ALL_74 = [...ALL_72, ...AMENDMENT_2];

// The two POST paths that POST /api/tapestry-key/:key also matches, one segment under /api/tapestry-key/: the
// strictest matching entry wins, so they resolve as owner-only now, though their own entries don't change. Both
// handlers answer that the route is closed (src/api/tapestry-key/index.js, handleOffloadClosed).
const ALSO_MATCHED_BY_KEY = ['POST /api/tapestry-key/offload', 'POST /api/tapestry-key/offload-all'];

const split = (key) => { const sp = key.indexOf(' '); return { method: key.slice(0, sp), path: key.slice(sp + 1) }; };

function table() {
  delete require.cache[require.resolve(TABLE)];
  return require(TABLE);
}

/** The guard src/api/index.js hands mountBullBoard for /admin/queues, by name (adminApi.<name>). */
function queuesGuardName() {
  const src = fs.readFileSync(API_INDEX, 'utf8');
  const m = /mountBullBoard\s*\(\s*app\s*,\s*\{[\s\S]{0,300}?authMiddleware\s*:\s*adminApi\.(\w+)/.exec(src);
  return m ? m[1] : null;
}

// ── The middleware run, in a child process ──
let RUN = null;
function run_() {
  if (RUN) return RUN;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-routes-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const callers = {
    owner: { session: { authenticated: true, pubkey: OWNER }, proxied: true },
    admin: { session: { authenticated: true, pubkey: ADMIN }, proxied: true },
    local: { session: null, proxied: false },
  };
  const guard = queuesGuardName();
  const routes = [];
  const requests = [];
  for (const key of ALL_74) {
    const { method, path: p } = split(key);
    const url = fill(p);
    if (method === 'USE') {
      routes.push(guard ? { method, path: p, realGuard: guard } : { method, path: p });
      for (const c of Object.keys(callers)) requests.push({ id: `${c}|${key}`, method: 'GET', url: `${url}/`, caller: c });
      continue;
    }
    routes.push({ method, path: p });
    for (const c of Object.keys(callers)) requests.push({ id: `${c}|${key}`, method, url, caller: c });
  }
  const spec = { mode: 'middleware', callers, routes, requests, customers: [], timeoutMs: 60000 };
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = { ...process.env, TAPESTRY_SETTINGS_PATH: settings, BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: dir };
  delete env.TAPESTRY_LOCAL_TRUST;
  const child = spawnSync(process.execPath, [HARNESS, specFile, outFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 90000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported by the tests */ }
  fs.rmSync(dir, { recursive: true, force: true });
  const byId = new Map();
  if (data) for (const r of data.results) byId.set(r.id, r);
  RUN = { child, data, byId, guard };
  return RUN;
}
function get(caller, key) {
  const { data, child, byId } = run_();
  assert(data, `the access harness did not run: ${(child.stderr || '').slice(0, 400)}`);
  assert(!data.error, `the access harness failed: ${String(data.error).slice(0, 400)}`);
  assert(data.ownerFromConfig === OWNER, `the conf seam is missing: the harness read the owner as ${show(data.ownerFromConfig)}`);
  const r = byId.get(`${caller}|${key}`);
  assert(r, `no harness result for ${caller} on ${key}`);
  return r;
}
const shown = (r) => `${r.status}${r.reached ? ' (reached the handler)' : ''} ${r.body ? show(r.body) : ''}`.trim();

function tableIsOwnerOnly(keys, kind = 'action') {
  const { ROUTE_ACCESS, resolveRouteAccess } = table();
  const wrong = [];
  for (const key of keys) {
    const entry = ROUTE_ACCESS[key];
    if (!entry) { wrong.push(`${key}: no entry in the table`); continue; }
    if (entry.access !== 'owner-only' || entry.kind !== kind) wrong.push(`${key}: ${show({ access: entry.access, kind: entry.kind })}`);
    const { method, path: p } = split(key);
    if (method !== 'USE' && resolveRouteAccess(method, fill(p)) !== 'owner-only') wrong.push(`${key}: resolves ${resolveRouteAccess(method, fill(p))}`);
  }
  return wrong;
}
function adminRefused(keys) {
  const wrong = [];
  for (const key of keys) {
    const r = get('admin', key);
    if (r.reached || r.status !== 403) { wrong.push(`${key}: ${shown(r)}`); continue; }
    if (split(key).method !== 'USE' && !(r.body && r.body.success === false && r.body.error === OWNER_ONLY_WORDS)) {
      wrong.push(`${key}: 403 but not ${show(OWNER_ONLY_WORDS)}: ${show(r.body)}`);
    }
  }
  return wrong;
}
function reached(caller, keys) {
  return keys.map((key) => [key, get(caller, key)]).filter(([, r]) => !r.reached).map(([key, r]) => `${key}: ${shown(r)}`);
}

// ── AC1 ──

test('LR1 [AC1]: each of the 51 routes of Decision 1 is an owner-only action in the table, and resolves owner-only', () => {
  assert(DECISION_1.length === 51 && new Set(DECISION_1).size === 51, `Decision 1 names 51 routes; the list holds ${new Set(DECISION_1).size}`);
  const wrong = tableIsOwnerOnly(DECISION_1);
  assert(wrong.length === 0, `not owner-only:${NL}        ${wrong.join(NL + '        ')}`);
});

test('LR2 [AC1]: an admin\'s call of each of the 51 is 403 "Only the owner can do this.", and the handler never runs', () => {
  const wrong = adminRefused(DECISION_1);
  assert(wrong.length === 0, `an admin was not refused:${NL}        ${wrong.join(NL + '        ')}`);
});

test('LR3 [AC1]: the owner\'s session and a direct-local caller reach each of the 51', () => {
  const wrong = [...reached('owner', DECISION_1).map((w) => `owner ${w}`), ...reached('local', DECISION_1).map((w) => `direct-local ${w}`)];
  assert(wrong.length === 0, `did not reach the handler:${NL}        ${wrong.join(NL + '        ')}`);
});

// ── AC2: write Cypher on POST /api/neo4j/query ──

let driverCalls = [];
function loadQueryPost() {
  delete require.cache[require.resolve(QUERYPOST)];
  const id = require.resolve(DRIVER);
  require.cache[id] = {
    id, filename: id, loaded: true,
    exports: {
      runCypher: async (cypher) => { driverCalls.push({ fn: 'runCypher', cypher }); return []; },
      writeCypher: async (cypher) => { driverCalls.push({ fn: 'writeCypher', cypher }); return []; },
      explainCypher: async (cypher) => {
        driverCalls.push({ fn: 'explainCypher', cypher });
        // The step Neo4j plans for a procedure call or a LOAD CSV, under ProduceResults, as a real plan has it.
        const step = /^\s*CALL\s+([\w.]+)\s*\(/i.test(cypher)
          ? { operatorType: 'ProcedureCall@neo4j', arguments: { Details: `${/^\s*CALL\s+([\w.]+)/i.exec(cypher)[1]}(...)` }, children: [] }
          : /\bLOAD\s+CSV\b/i.test(cypher)
            ? { operatorType: 'LoadCSV@neo4j', arguments: {}, children: [] }
            : { operatorType: 'AllNodesScan@neo4j', arguments: {}, children: [] };
        return { operatorType: 'ProduceResults@neo4j', arguments: {}, children: [step] };
      },
      getDriver() { return null; },
      closeDriver() {},
      toJS(x) { return x; },
    },
  };
  return require(QUERYPOST).queryPost;
}
async function query(cypher, reqOver = {}) {
  driverCalls = [];
  const queryPost = loadQueryPost();
  const req = { method: 'POST', path: '/api/neo4j/query', headers: {}, session: {}, body: { cypher }, ...reqOver };
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(o) { this.body = o; return this; } };
  const log = console.log;
  console.log = () => {};
  try { await queryPost(req, res); } finally { console.log = log; }
  const fns = driverCalls.map((c) => c.fn);
  return { res, fns, wrote: fns.includes('writeCypher'), read: fns.includes('runCypher'), planned: fns.includes('explainCypher') };
}
const as = (pubkey) => ({ session: { authenticated: true, pubkey } });
const WRITE = "MATCH (n) WHERE n.uuid = 'x' DETACH DELETE n";
const CREATE = 'CREATE (n:Probe) RETURN n';
const READ = 'MATCH (n) RETURN n LIMIT 1';
const PROCEDURE_READ = "CALL apoc.load.json('http://x/') YIELD value RETURN value";
const LOAD_CSV_READ = "LOAD CSV FROM 'http://x/' AS row RETURN row";
const LABELS_READ = 'CALL db.labels() YIELD label RETURN label ORDER BY label';

test('LR4 [AC2]: an admin\'s write on POST /api/neo4j/query is 403, and nothing runs', async () => {
  for (const cypher of [WRITE, CREATE]) {
    const q = await query(cypher, as(ADMIN));
    assert(q.res.statusCode === 403 && q.res.body && q.res.body.success === false, `an admin's write must be 403; got ${q.res.statusCode} ${show(q.res.body)} for ${cypher}`);
    assert(!q.wrote && !q.read, `an admin's write reached the driver: ${show(q.fns)} for ${cypher}`);
  }
});

test('LR5 [AC2]: the owner\'s write and a direct-local write run', async () => {
  const settingsPath = process.env.TAPESTRY_SETTINGS_PATH;
  const origSettings = settingsPath && fs.existsSync(settingsPath) ? fs.readFileSync(settingsPath, 'utf8') : null;
  if (settingsPath) {
    const cur = origSettings ? JSON.parse(origSettings) : {};
    fs.writeFileSync(settingsPath, JSON.stringify({ ...cur, firmwareSafety: { on: false } }));
  }
  try {
    for (const [label, over] of [['the owner', as(OWNER)], ['a direct-local caller', { localTrusted: true }]]) {
      const q = await query(WRITE, over);
      assert(q.res.statusCode === 200 && q.res.body && q.res.body.success === true, `${label}'s write must run; got ${q.res.statusCode} ${show(q.res.body)}`);
      assert(q.wrote, `${label}'s write did not reach writeCypher: ${show(q.fns)}`);
    }
  } finally {
    if (settingsPath && origSettings !== null) fs.writeFileSync(settingsPath, origSettings);
  }
});

test('LR6 [AC8]: an admin\'s read is planned as a visitor\'s is: a plain read runs, and a read the plan check refuses is 403 and nothing runs', async () => {
  for (const cypher of [READ, LABELS_READ]) {
    const q = await query(cypher, as(ADMIN));
    assert(q.res.statusCode === 200 && q.res.body && q.res.body.success === true, `an admin's plain read must run; got ${q.res.statusCode} ${show(q.res.body)} for ${cypher}`);
    assert(q.planned, `an admin's read must be planned, as a visitor's is; it was not: ${cypher}`);
    assert(q.read && !q.wrote, `an admin's plain read did not reach runCypher: ${show(q.fns)}`);
  }
  for (const cypher of [PROCEDURE_READ, LOAD_CSV_READ]) {
    const q = await query(cypher, as(ADMIN));
    assert(q.res.statusCode === 403 && q.res.body && q.res.body.success === false, `an admin's ${cypher} must be 403; got ${q.res.statusCode} ${show(q.res.body)}`);
    assert(!q.read && !q.wrote, `an admin's refused read reached the driver past the plan: ${show(q.fns)}`);
  }
});

test('LR7 [AC2]: a visitor\'s write and a signed-in stranger\'s write are refused as today, and nothing runs', async () => {
  for (const [label, over] of [['a visitor', {}], ['a signed-in stranger', as(STRANGER)]]) {
    const q = await query(WRITE, over);
    assert(q.res.statusCode === 403, `${label}'s write must be 403; got ${q.res.statusCode} ${show(q.res.body)}`);
    assert(!q.wrote && !q.read, `${label}'s write reached the driver: ${show(q.fns)}`);
  }
  const visitorRead = await query(READ);
  assert(visitorRead.res.statusCode === 200 && visitorRead.read && visitorRead.planned, `a visitor's read is planned and runs, as today; got ${visitorRead.res.statusCode} ${show(visitorRead.fns)}`);
});

// ── AC3 ──

test('LR8 [AC3]: each of the 21 routes of Decision 3 is an owner-only action in the table', () => {
  assert(DECISION_3.length === 21 && new Set(DECISION_3).size === 21, `Decision 3 names 21 routes; the list holds ${new Set(DECISION_3).size}`);
  assert(!DECISION_3.some((k) => DECISION_1.includes(k)), 'Decisions 1 and 3 share a route');
  const wrong = tableIsOwnerOnly(DECISION_3);
  assert(wrong.length === 0, `not owner-only:${NL}        ${wrong.join(NL + '        ')}`);
});

test('LR9 [AC3]: an admin is refused 403 on each of the 21, and the handler never runs; the queue dashboard behind the guard src/api/index.js mounts', () => {
  const { guard } = run_();
  assert(guard, 'src/api/index.js mounts the queue dashboard with no adminApi guard this suite can find');
  const wrong = adminRefused(DECISION_3);
  assert(wrong.length === 0, `an admin was not refused:${NL}        ${wrong.join(NL + '        ')}`);
});

test('LR10 [AC3]: the owner\'s session reaches each of the 21; a direct-local caller reaches each but USE /admin/queues', () => {
  const wrong = reached('owner', DECISION_3).map((w) => `owner ${w}`);
  wrong.push(...reached('local', DECISION_3.filter((k) => k !== QUEUES)).map((w) => `direct-local ${w}`));
  const q = get('local', QUEUES);
  if (q.reached) wrong.push(`direct-local ${QUEUES}: reached the dashboard; its guard must refuse a caller with no session`);
  assert(wrong.length === 0, `wrong:${NL}        ${wrong.join(NL + '        ')}`);
});

// ── AC4 ──

/**
 * The keys of the table before that a later ADR moved, each with the access it must have now and the ADR that moved it.
 * The fixture stays the table as staging had it before this change; LR11 holds these to their new access.
 */
const MOVED_LATER = Object.freeze({
  'GET /api/tapestry/lifecycle/download-backup': { access: 'owner-only', by: 'ADR graph-operations-first-slice/0126 Decision 2' },
  'POST /api/tapestry/lifecycle/upload-backup': { access: 'owner-only', by: 'ADR graph-operations-first-slice/0126 Decision 2' },
});

test('LR11 [AC4]: every key of the table before is still a key, every entry outside the 74 has its access and kind (the two backup routes a later ADR moved at theirs), and only the two paths POST /api/tapestry-key/:key also matches resolve otherwise', () => {
  const { ROUTE_ACCESS, resolveRouteAccess } = table();
  const before = Object.keys(BEFORE);
  const missing = ALL_74.filter((k) => !before.includes(k));
  assert(missing.length === 0, `the fixture lacks ${missing.join(', ')}`);
  const wrong = [];
  for (const key of before) {
    const now = ROUTE_ACCESS[key];
    if (!now) { wrong.push(`${key}: no longer a key`); continue; }
    if (ALL_74.includes(key)) continue;
    const was = BEFORE[key];
    const later = MOVED_LATER[key];
    if (later) {
      if (now.access !== later.access || now.kind !== was.kind) wrong.push(`${key}: ${later.by} makes it ${later.access}, kind ${was.kind}; now ${show({ access: now.access, kind: now.kind })}`);
      continue;
    }
    if (now.access !== was.access || now.kind !== was.kind) wrong.push(`${key}: was ${show(was)}, now ${show({ access: now.access, kind: now.kind })}`);
  }
  // Resolved access of each other key's own path: the strictest matching entry wins, so a pattern among the 74 can
  // move a literal path beside it.
  const moved = [];
  for (const key of before) {
    if (ALL_74.includes(key)) continue;
    const { method, path: p } = split(key);
    if (method === 'USE') continue;
    const was = MOVED_LATER[key] ? MOVED_LATER[key].access : BEFORE[key].access;
    const nowResolved = resolveRouteAccess(method, fill(p));
    if (nowResolved !== was && !(ALSO_MATCHED_BY_KEY.includes(key) && nowResolved === 'owner-only')) moved.push(`${key}: was ${was}, resolves ${nowResolved}`);
  }
  for (const key of Object.keys(MOVED_LATER)) if (!before.includes(key)) wrong.push(`${key}: MOVED_LATER names it, but the fixture doesn't`);
  assert(wrong.length === 0 && moved.length === 0, `the table moved outside the 74:${NL}        ${[...wrong, ...moved].join(NL + '        ')}`);
});

// ── AC5 ──

test('LR12 [AC5]: the firmware install\'s in-process bridge request passes the central check on every route it posts to among the 72', async () => {
  const src = fs.readFileSync(INSTALL, 'utf8');
  const posted = [...new Set([...src.matchAll(/apiPost\(\s*['"`](\/api\/[^'"`$]+)['"`]/g)].map((m) => m[1]))];
  const ours = posted.filter((p) => ALL_72.includes(`POST ${p}`));
  for (const needed of ['/api/normalize/create-concept', '/api/normalize/create-element', '/api/normalize/save-schema', '/api/tapestry-key/initialize']) {
    assert(ours.includes(needed), `src/firmware/install.js no longer posts to ${needed}; this test reads the routes from its apiPost calls (found ${show(ours)})`);
  }
  // The request createInternalBridge builds (src/firmware/install.js): a loopback peer, no forwarding header, no session.
  const bridgeStart = src.indexOf('function createInternalBridge');
  const bridge = src.slice(bridgeStart, src.indexOf('async function handleFirmwareInstall'));
  assert(bridgeStart !== -1 && /ip:\s*'127\.0\.0\.1'/.test(bridge) && !/x-forwarded-for|x-real-ip/i.test(bridge),
    'createInternalBridge no longer builds a loopback request with no forwarding header; this test copies that shape');
  delete require.cache[require.resolve(AUTH)];
  const { authMiddleware } = require(AUTH);
  const wrong = [];
  for (const p of ours) {
    const req = {
      method: 'POST', url: p, path: p, query: {}, params: {}, body: {},
      headers: { 'content-type': 'application/json' },
      connection: { remoteAddress: '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' }, ip: '127.0.0.1', session: {},
    };
    let passed = false;
    const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(o) { this.body = o; return this; } };
    const log = console.log;
    console.log = () => {};
    try { await authMiddleware(req, res, () => { passed = true; }); } finally { console.log = log; }
    if (!passed || req.localTrusted !== true) wrong.push(`POST ${p}: ${res.statusCode} ${show(res.body)}`);
  }
  assert(wrong.length === 0, `the bridge's request was refused:${NL}        ${wrong.join(NL + '        ')}`);
});

// ── AC6 ──

/** Every .js file under src/operations/catalog. */
function catalogFiles(dir = CATALOG, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) catalogFiles(p, out); else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A pattern for a route's path as text names it: a :param is any one segment, `${key}` included. */
function pathPattern(p) {
  return p.split('/').map((seg) => (seg.startsWith(':') ? "[^\\s/'\"`]+" : escapeRe(seg))).join('/');
}
/** The sentence of `line` around index `at`: from the last sentence end before it to the next one after. */
function sentenceAround(line, at, length) {
  const ends = /[.!?](?=\s|['"`]|$)/g;
  let start = 0;
  let end = line.length;
  let m;
  while ((m = ends.exec(line))) {
    if (m.index < at) start = m.index + 1;
    else if (m.index >= at + length) { end = m.index + 1; break; }
  }
  return line.slice(start, end);
}

/** The text of every rule under src/operations/rules/, with its whitespace folded. */
function rulesText() {
  const dir = path.join(ROOT, 'src/operations/rules');
  return catalogFiles(dir).map((f) => fs.readFileSync(f, 'utf8')).join(NL).replace(/\s+/g, ' ');
}
/** The words of `sentence` from the last quote before the route on: a refusal's text, without the code before it. */
function wordsOf(sentence, route) {
  const at = sentence.indexOf(route);
  const before = sentence.slice(0, at);
  const q = Math.max(before.lastIndexOf('"'), before.lastIndexOf("'"), before.lastIndexOf('`'), before.lastIndexOf('; '), before.lastIndexOf(': '));
  return sentence.slice(q + 1).replace(/["'`;)}\s]+$/, '').replace(/\s+/g, ' ').trim();
}

/**
 * Whether a sentence says only the owner can call the route it names: it says "only the owner", and names neither an
 * admin nor the owner's side (the owner and admins), so "the owner or an admin can call it" and "the owner's side
 * calls it" don't pass.
 */
function saysOwnerOnly(sentence) {
  return /\bonly the owner\b/i.test(sentence) && !/\badmins?\b/i.test(sentence) && !/\bowner[\u2019']s side\b/i.test(sentence);
}

test('LR13 [AC6]: no operation\'s description or refusal names one of the 74 routes in a sentence that doesn\'t say only the owner can call it, or names an admin or the owner\'s side, but for a rule\'s own words', () => {
  for (const [sentence, ok] of [
    ['POST /api/normalize/skeleton, which only the owner can call, makes one.', true],
    ["The owner's side calls POST /api/normalize/skeleton.", false],
    ['The owner or an admin can call POST /api/normalize/skeleton.', false],
    ['Only the owner or an admin can call POST /api/normalize/skeleton.', false],
    ['POST /api/normalize/skeleton belongs to the owner.', false],
  ]) assert(saysOwnerOnly(sentence) === ok, `the check reads ${show(sentence)} as ${ok ? 'not ' : ''}saying only the owner can call it`);
  const patterns = ALL_74.filter((k) => split(k).method !== 'USE').map((key) => {
    const { method, path: p } = split(key);
    // The method is optional in text; when given, it must be the route's.
    return { key, method, re: new RegExp(`(?:\\b(GET|HEAD|POST|PUT|PATCH|DELETE) )?(?<![\\w./-])${pathPattern(p)}(?![\\w-])`, 'g') };
  });
  patterns.push({ key: QUEUES, method: null, re: /(?<![\w./-])\/admin\/queues(?![\w-])/g });
  const wrong = [];
  let named = 0;
  // graph mark-field's refusals are its rule's, word for word (field-mark-allowed, under src/operations/rules/, which
  // this story leaves alone; ADR 0125 Amendment 1): a sentence that is a rule's own is let through here.
  const rules = rulesText();
  for (const file of catalogFiles()) {
    const lines = fs.readFileSync(file, 'utf8').split(NL);
    lines.forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith('*') || t.startsWith('/*') || t.startsWith('//')) return;
      for (const { key, method, re } of patterns) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(line))) {
          if (m[1] && method && m[1] !== method) continue;
          named++;
          const sentence = sentenceAround(line, m.index, m[0].length);
          const words = wordsOf(sentence, m[0]);
          if (words.length > 40 && rules.includes(words)) continue;
          if (!saysOwnerOnly(sentence)) wrong.push(`${path.relative(ROOT, file)}:${i + 1} names ${key}: ${sentence.trim().slice(0, 240)}`);
        }
      }
    });
  }
  assert(named > 0, 'no operation names any of the 74 routes; this test reads src/operations/catalog');
  assert(wrong.length === 0, `a sentence names an owner-only route and doesn't say only the owner can call it:${NL}        ${wrong.join(NL + '        ')}`);
});

// ── AC7: the backup download (Amendment 2) ──

test('LR14 [AC7]: GET /api/backups/download and GET /api/get-customer-relay-keys are owner-only reads in the table, and resolve owner-only', () => {
  const wrong = tableIsOwnerOnly(AMENDMENT_2, 'read');
  assert(wrong.length === 0, `not owner-only:${NL}        ${wrong.join(NL + '        ')}`);
  const { ROUTE_ACCESS } = table();
  assert(ROUTE_ACCESS['GET /api/backups'] && ROUTE_ACCESS['GET /api/backups'].access === 'owner', 'GET /api/backups, the list of names, stays the owner\'s side\'s');
});

test('LR15 [AC7]: an admin\'s call of either is 403 "Only the owner can do this." and the handler never runs; the owner\'s session and a direct-local caller reach it', () => {
  const wrong = adminRefused(AMENDMENT_2);
  wrong.push(...reached('owner', AMENDMENT_2).map((w) => `owner ${w}`), ...reached('local', AMENDMENT_2).map((w) => `direct-local ${w}`));
  assert(wrong.length === 0, `wrong:${NL}        ${wrong.join(NL + '        ')}`);
});

// ── AC8: an admin's read on POST /api/neo4j/query (Amendment 2) ──

test('LR16 [AC8]: the owner\'s session and a direct-local caller read without the plan check, a procedure call included', async () => {
  for (const [label, over] of [['the owner', as(OWNER)], ['a direct-local caller', { localTrusted: true }]]) {
    for (const cypher of [READ, PROCEDURE_READ]) {
      const q = await query(cypher, over);
      assert(q.res.statusCode === 200 && q.res.body && q.res.body.success === true, `${label}'s read must run; got ${q.res.statusCode} ${show(q.res.body)} for ${cypher}`);
      assert(q.read && !q.wrote && !q.planned, `${label}'s read must reach runCypher with no plan check: ${show(q.fns)} for ${cypher}`);
    }
  }
});

// ── AC9: input checking on POST /api/neo4j/query (Amendment 2) ──

/** queryPost's answer to a body, or the error it rejected with. */
async function queryBody(body, over = {}) {
  try { return await query(undefined, { ...over, body }); } catch (err) { return { rejected: err }; }
}

test('LR17 [AC9]: a cypher that isn\'t a string is refused with 400, and nothing runs, for a visitor and for the owner', async () => {
  for (const [label, over] of [['a visitor', {}], ['the owner', as(OWNER)]]) {
    for (const cypher of [[READ], { text: READ }, 42, true]) {
      const q = await queryBody({ cypher }, over);
      assert(!q.rejected, `queryPost rejected on ${label}'s cypher ${show(cypher)} instead of answering: ${q.rejected && q.rejected.message}`);
      assert(q.res.statusCode === 400 && q.res.body && q.res.body.success === false && /cypher/.test(String(q.res.body.error)),
        `${label}'s cypher ${show(cypher)} must be refused with 400; got ${q.res.statusCode} ${show(q.res.body)}`);
      assert(q.fns.length === 0, `${label}'s cypher ${show(cypher)} reached the driver: ${show(q.fns)}`);
    }
  }
  const missing = await queryBody({});
  assert(!missing.rejected && missing.res.statusCode === 400 && missing.fns.length === 0, 'a body with no cypher is refused with 400, as today');
});

test('LR18 [AC9]: params that isn\'t an object is refused with 400, and nothing runs, the falsy 0, false and \'\' included', async () => {
  for (const params of ['x', [1], 7, 0, false, '']) {
    const q = await queryBody({ cypher: READ, params });
    assert(!q.rejected, `queryPost rejected on params ${show(params)} instead of answering: ${q.rejected && q.rejected.message}`);
    assert(q.res.statusCode === 400 && q.res.body && q.res.body.success === false && /params/.test(String(q.res.body.error)),
      `params ${show(params)} must be refused with 400; got ${q.res.statusCode} ${show(q.res.body)}`);
    assert(q.fns.length === 0, `params ${show(params)} reached the driver: ${show(q.fns)}`);
  }
  for (const params of [undefined, null, {}, { a: 1 }]) {
    const q = await queryBody(params === undefined ? { cypher: READ } : { cypher: READ, params });
    assert(!q.rejected && q.res.statusCode === 200 && q.read, `params ${show(params)} must be read as today; got ${q.rejected ? q.rejected.message : `${q.res.statusCode} ${show(q.res.body)}`}`);
  }
});

// ── AC2: the owner's session is an authenticated one ──

test('LR19 [AC2]: a session that holds the owner\'s pubkey but isn\'t authenticated is not the owner\'s', async () => {
  const unauthenticated = { session: { authenticated: false, pubkey: OWNER } };
  const q = await query(WRITE, unauthenticated);
  assert(q.res.statusCode === 403 && !q.wrote && !q.read, `a write from an unauthenticated session with the owner's pubkey must be 403; got ${q.res.statusCode} ${show(q.fns)}`);
  delete require.cache[require.resolve(AUTH)];
  const { isOwnerSession } = require(AUTH);
  assert(isOwnerSession(unauthenticated) === false, 'isOwnerSession must answer false for a session that is not authenticated');
  assert(isOwnerSession(as(OWNER)) === true, 'isOwnerSession must answer true for the owner\'s authenticated session');
});

// ── AC6: the API description ──

test('LR20 [AC6]: each of the 74 routes the API description describes names no admin as a caller, and its 403 is NotOwner or says "Signed in, but not the owner"', () => {
  const yaml = require('js-yaml');
  const doc = yaml.load(fs.readFileSync(OPENAPI, 'utf8'));
  const wrong = [];
  let described = 0;
  for (const key of ALL_74) {
    const { method, path: p } = split(key);
    if (method === 'USE') continue;
    const op = (doc.paths[p.replace(/:([A-Za-z0-9_]+)/g, '{$1}')] || {})[method.toLowerCase()];
    if (!op) continue;
    described++;
    // The words that say an admin may NOT call it are allowed; any other mention of an admin names one as a caller.
    const text = [op.summary, op.description].join(' ').replace(/never an admin|an admin gets 403|an admin included/gi, '');
    if (/\badmins?\b/i.test(text)) wrong.push(`${key}: its text names an admin: ${(/.{0,60}\badmins?\b.{0,40}/i.exec(text) || [''])[0].trim()}`);
    const r403 = op.responses && op.responses['403'];
    const okRef = r403 && r403.$ref && /\/NotOwner$/.test(r403.$ref);
    // Its first words are who is refused; what follows may quote a handler's own refusal, as run-task's does.
    const okText = r403 && typeof r403.description === 'string' && /^Signed in, but not the owner(?! or an admin)\b/.test(r403.description);
    if (!okRef && !okText) wrong.push(`${key}: its 403 is ${show(r403)}`);
  }
  assert(described >= 50, `the API description describes only ${described} of the 74; this test reads src/api/openapi.yaml`);
  assert(wrong.length === 0, `the API description says an admin may call:${NL}        ${wrong.join(NL + '        ')}`);
});

// ── AC8, AC9: POST /api/neo4j/query's own API description ──

function queryOp() {
  const yaml = require('js-yaml');
  const doc = yaml.load(fs.readFileSync(OPENAPI, 'utf8'));
  const op = doc.paths['/api/neo4j/query'] && doc.paths['/api/neo4j/query'].post;
  assert(op, 'src/api/openapi.yaml no longer describes POST /api/neo4j/query');
  return op;
}

test('LR21 [AC8, AC9]: the API description of POST /api/neo4j/query says an admin\'s read is planned, and documents its 400', () => {
  const op = queryOp();
  const text = [op.summary, op.description].join(' ');
  const sentences = text.split(/(?<=[.;:])\s+/);
  assert(sentences.some((x) => /\badmin\b/i.test(x) && /\bplanned\b/i.test(x)), `no sentence of its text says an admin's read is planned: ${show(text)}`);
  assert(!/\bowner's side\b|owner or an admin|owner, admin/i.test(text), `its text still lets an admin past the plan: ${show(text)}`);
  const r400 = op.responses && op.responses['400'];
  assert(r400 && typeof r400.description === 'string', `it documents no 400: ${show(op.responses && Object.keys(op.responses))}`);
  assert(/cypher that isn't a string/i.test(r400.description) && /params that isn't an object/i.test(r400.description),
    `its 400 must name a cypher that isn't a string and params that isn't an object: ${show(r400.description)}`);
});

test('LR22 [AC8]: the API description of POST /api/neo4j/query documents params as an object, and its 403', () => {
  const op = queryOp();
  const schema = op.requestBody && op.requestBody.content && op.requestBody.content['application/json'] && op.requestBody.content['application/json'].schema;
  assert(schema && schema.properties && schema.properties.cypher && schema.properties.cypher.type === 'string', 'its body documents no string cypher');
  assert(schema.properties.params && schema.properties.params.type === 'object', `its body documents params as ${show(schema.properties.params)}`);
  const r403 = op.responses && op.responses['403'];
  assert(r403 && /plain read/i.test(String(r403.description)) && /owner's session/i.test(String(r403.description)), `its 403 must say a read that isn't a plain read is refused to all but the owner's session and a direct-local caller: ${show(r403)}`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}=== legacy-routes-owner-only (story graph-operations-first-slice 125) ===`);
  // queryPost and the central check read the owner through the conf seam and the admins through the settings file,
  // which src/config/settings.js fixes when it loads: set both before anything loads it, and put them back after.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-routes-conf-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const saved = {};
  const env = { BRAINSTORM_CONF_PATH: conf, TAPESTRY_SETTINGS_PATH: settings, BRAINSTORM_BASE_DIR: dir, TAPESTRY_LOCAL_TRUST: undefined };
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  let pass = 0, fail = 0;
  const failures = [];
  try {
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(`${NL}legacy-routes-owner-only: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
