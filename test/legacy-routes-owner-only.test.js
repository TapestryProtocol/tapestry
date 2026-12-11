'use strict';
/**
 * The legacy routes that write the concept graph, run code or sign, owner-only.
 *   Story: engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.md (AC1 to AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0125-legacy-routes-owner-only.md (Decisions 1 to 4)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.test-plan.md (LR1 to LR13)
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
 *   LR6   an admin's read runs as today: no plan check, a procedure call included                                [AC2]
 *   LR7   a visitor's write and a signed-in stranger's write are refused as today                                [AC2]
 *   LR8   each of the 21 routes of Decision 3 is an owner-only action in the table                               [AC3]
 *   LR9   an admin is refused 403 on each of the 21, and the marker never runs                                   [AC3]
 *   LR10  the owner's session reaches each of the 21; a direct-local caller each but USE /admin/queues            [AC3]
 *   LR11  every key of the table before this change is still a key, and every entry outside the 72 has the access
 *         and kind it had (test/fixtures/legacy-routes-owner-only/route-table-before.json, taken from staging);
 *         and the only other paths whose resolved access moved are the two POST /api/tapestry-key/:key also
 *         matches                                                                                                [AC4]
 *   LR12  the firmware install's in-process bridge request, as it builds it, passes the central check on every
 *         /api/normalize/ and /api/tapestry-key/ route the install posts to                                     [AC5]
 *   LR13  no operation's description or refusal names one of the 72 routes in a sentence that doesn't say it is
 *         the owner's, but for a sentence that is a rule's own words (src/operations/rules/ is left alone)       [AC6]
 *
 * The suite names each route of Decisions 1 and 3 as a literal, so a route that drops out of the lists fails it.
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
  for (const key of ALL_72) {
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

function tableIsOwnerOnly(keys) {
  const { ROUTE_ACCESS, resolveRouteAccess } = table();
  const wrong = [];
  for (const key of keys) {
    const entry = ROUTE_ACCESS[key];
    if (!entry) { wrong.push(`${key}: no entry in the table`); continue; }
    if (entry.access !== 'owner-only' || entry.kind !== 'action') wrong.push(`${key}: ${show({ access: entry.access, kind: entry.kind })}`);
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
        return { operatorType: 'ProduceResults@neo4j', arguments: {}, children: [{ operatorType: 'AllNodesScan@neo4j', arguments: {}, children: [] }] };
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

test('LR4 [AC2]: an admin\'s write on POST /api/neo4j/query is 403, and nothing runs', async () => {
  for (const cypher of [WRITE, CREATE]) {
    const q = await query(cypher, as(ADMIN));
    assert(q.res.statusCode === 403 && q.res.body && q.res.body.success === false, `an admin's write must be 403; got ${q.res.statusCode} ${show(q.res.body)} for ${cypher}`);
    assert(!q.wrote && !q.read, `an admin's write reached the driver: ${show(q.fns)} for ${cypher}`);
  }
});

test('LR5 [AC2]: the owner\'s write and a direct-local write run', async () => {
  for (const [label, over] of [['the owner', as(OWNER)], ['a direct-local caller', { localTrusted: true }]]) {
    const q = await query(WRITE, over);
    assert(q.res.statusCode === 200 && q.res.body && q.res.body.success === true, `${label}'s write must run; got ${q.res.statusCode} ${show(q.res.body)}`);
    assert(q.wrote, `${label}'s write did not reach writeCypher: ${show(q.fns)}`);
  }
});

test('LR6 [AC2]: an admin\'s read runs as today, with no plan check, a procedure call included', async () => {
  for (const cypher of [READ, PROCEDURE_READ]) {
    const q = await query(cypher, as(ADMIN));
    assert(q.res.statusCode === 200 && q.res.body && q.res.body.success === true, `an admin's read must run; got ${q.res.statusCode} ${show(q.res.body)} for ${cypher}`);
    assert(q.read && !q.wrote, `an admin's read did not reach runCypher alone: ${show(q.fns)}`);
    assert(!q.planned, `an admin's read must skip the public plan check, as today; it was planned: ${cypher}`);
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

test('LR11 [AC4]: every key of the table before is still a key, every entry outside the 72 has its access and kind, and only the two paths POST /api/tapestry-key/:key also matches resolve otherwise', () => {
  const { ROUTE_ACCESS, resolveRouteAccess } = table();
  const before = Object.keys(BEFORE);
  const missing72 = ALL_72.filter((k) => !before.includes(k));
  assert(missing72.length === 0, `the fixture lacks ${missing72.join(', ')}`);
  const wrong = [];
  for (const key of before) {
    const now = ROUTE_ACCESS[key];
    if (!now) { wrong.push(`${key}: no longer a key`); continue; }
    if (ALL_72.includes(key)) continue;
    const was = BEFORE[key];
    if (now.access !== was.access || now.kind !== was.kind) wrong.push(`${key}: was ${show(was)}, now ${show({ access: now.access, kind: now.kind })}`);
  }
  // Resolved access of each other key's own path: the strictest matching entry wins, so a pattern among the 72 can
  // move a literal path beside it.
  const moved = [];
  for (const key of before) {
    if (ALL_72.includes(key)) continue;
    const { method, path: p } = split(key);
    if (method === 'USE') continue;
    const was = BEFORE[key].access;
    const nowResolved = resolveRouteAccess(method, fill(p));
    if (nowResolved !== was && !(ALSO_MATCHED_BY_KEY.includes(key) && nowResolved === 'owner-only')) moved.push(`${key}: was ${was}, resolves ${nowResolved}`);
  }
  assert(wrong.length === 0 && moved.length === 0, `the table moved outside the 72:${NL}        ${[...wrong, ...moved].join(NL + '        ')}`);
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

test('LR13 [AC6]: no operation\'s description or refusal names one of the 72 routes in a sentence that doesn\'t say it is the owner\'s, but for a rule\'s own words', () => {
  const patterns = ALL_72.filter((k) => split(k).method !== 'USE').map((key) => {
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
          if (!/\bowner\b/i.test(sentence)) wrong.push(`${path.relative(ROOT, file)}:${i + 1} names ${key}: ${sentence.trim().slice(0, 240)}`);
        }
      }
    });
  }
  assert(named > 0, 'no operation names any of the 72 routes; this test reads src/operations/catalog');
  assert(wrong.length === 0, `a sentence names an owner-only route and doesn't say only the owner can call it:${NL}        ${wrong.join(NL + '        ')}`);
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
