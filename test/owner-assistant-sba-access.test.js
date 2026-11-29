'use strict';
/**
 * owner-assistant #4 (Loom G5.9.d): every route behind the SBA's Settings page is the owner's alone — the route table,
 * the route guard and the API document (AC-6; ADR owner-assistant/0004 decision 1).
 *
 * Story: engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md
 * ADR:   engineering-team/decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md
 * Plan:  engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.test-plan.md
 *
 * Stack-free. The route table is read in-process. The registration and what a request meets are run in a CHILD
 * PROCESS (test/helpers/sbaRouteChain.js), because register(app) has side effects the gate must not see: there the
 * real authMiddleware and each registered route's own stack run for an owner, an admin, a customer, a visitor and a
 * direct-local caller, up to the route's last handler, with every key lookup counted.
 *
 *   A1  the route table has exactly six /api/sba/ entries, each 'owner-only', read or action as decision 1's table says
 *   A2  resolveRouteAccess answers 'owner-only' for each, for HEAD as GET and in capitals
 *   A3  guard: the My Assistant twins keep today's entries (AC-8)
 *   A4  each of the six is registered once, behind adminApi.requireOwnerOnly, with the SBA module's ready handler last
 *   A5  an admin, a customer and a visitor are refused by the route table; with the guard, so is a direct-local caller;
 *       none reaches a handler, whatever the request names, and no key is read (AC-6)
 *   A6  the owner passes the table and the guard on every route and reaches its handler, still having read no key
 *   A7  guard: the harness's callers are what they say — the admin passes an owner's-side route, the customer reaches a
 *       My Assistant twin, the direct-local caller passes the table, and the conf names the owner
 *   O1  openapi.yaml documents each of the six under its method, answering 401 and 403, and none is on the gap list
 *
 * EXPECTED NOW (pre-implementation): A1, A2, A4, A5, A6 and O1 FAIL (no route exists); A3 and A7 PASS (what must not
 * change, and the harness's own controls).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');
const TABLE = path.join(ROOT, 'src/middleware/routeAccess.js');
const OPENAPI = path.join(ROOT, 'src/api/openapi.yaml');
const GAPS = path.join(ROOT, 'test/fixtures/openapi-known-gaps.json');
const CHAIN = path.join(ROOT, 'test/helpers/sbaRouteChain.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

const OWNER = 'a1'.repeat(32);
const ADMIN = 'c3'.repeat(32);
const CUSTOMER = 'b2'.repeat(32);
const SOMEONE = 'e5'.repeat(32);

/** ADR owner-assistant/0004 decision 1's table. */
const SBA_ROUTES = [
  { method: 'GET', path: '/api/sba/attention', kind: 'read', ready: 'handleSbaAttention' },
  { method: 'GET', path: '/api/sba/status', kind: 'read', ready: 'handleSbaStatus' },
  { method: 'POST', path: '/api/sba/publish-profile', kind: 'action', ready: 'handleSbaPublishProfile' },
  { method: 'POST', path: '/api/sba/outbox-relays/publish', kind: 'action', ready: 'handleSbaPublishRelayList' },
  { method: 'POST', path: '/api/sba/duty-menu/publish', kind: 'action', ready: 'handleSbaPublishDutyMenu' },
  { method: 'POST', path: '/api/sba/self-map', kind: 'action', ready: 'handleSbaSelfMap' },
];
const keyOf = (r) => `${r.method} ${r.path}`;

/** Today's entries for the six routes the SBA's are built from (src/middleware/routeAccess.js, as of 895308a80). */
const TWINS = {
  'GET /api/assistant/attention': { access: 'public', kind: 'read' },
  'GET /api/assistant/status': { access: 'public', kind: 'read' },
  'POST /api/assistant/publish-profile': { access: 'signed-in', kind: 'action' },
  'POST /api/assistant/outbox-relays/publish': { access: 'signed-in', kind: 'action' },
  'POST /api/assistant/duty-menu/publish': { access: 'signed-in', kind: 'action' },
  'POST /api/assistant/self-map': { access: 'signed-in', kind: 'action' },
};

function table() {
  delete require.cache[require.resolve(TABLE)];
  return require(TABLE);
}

// ── A: the route table ─────────────────────────────────────────────────────────────────────────────────────────────

test('A1: the route table has exactly six /api/sba/ entries, each owner-only — attention and status reads, the four publishes actions (ADR decision 1; Implementation notes)', () => {
  const { ROUTE_ACCESS } = table();
  const listed = Object.keys(ROUTE_ACCESS).filter((k) => / \/api\/sba\//i.test(k)).sort();
  const want = SBA_ROUTES.map(keyOf).sort();
  assert(show(listed) === show(want), `the table's /api/sba/ entries must be exactly ${show(want)}; got ${show(listed)}`);
  const wrong = SBA_ROUTES.filter((r) => {
    const e = ROUTE_ACCESS[keyOf(r)];
    return !e || e.access !== 'owner-only' || e.kind !== r.kind;
  }).map((r) => `${keyOf(r)}: want { access: 'owner-only', kind: '${r.kind}' }, got ${show(ROUTE_ACCESS[keyOf(r)])}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('A2: resolveRouteAccess answers owner-only for each /api/sba/ route — HEAD as GET, and in capitals', () => {
  const { resolveRouteAccess } = table();
  const wrong = [];
  for (const r of SBA_ROUTES) {
    const tries = [[r.method, r.path], [r.method, r.path.replace('/api/sba/', '/API/SBA/')]];
    if (r.method === 'GET') tries.push(['HEAD', r.path]);
    for (const [m, p] of tries) {
      const got = resolveRouteAccess(m, p);
      if (got !== 'owner-only') wrong.push(`${m} ${p} → ${got}`);
    }
  }
  assert(wrong.length === 0, `want owner-only for every one: ${wrong.join('; ')}`);
});

test('A3: guard — the six My Assistant routes the SBA\'s are built from keep today\'s entries (AC-8: "their routes … behave as they do today")', () => {
  const { ROUTE_ACCESS } = table();
  const wrong = Object.entries(TWINS)
    .filter(([k, want]) => !ROUTE_ACCESS[k] || ROUTE_ACCESS[k].access !== want.access || ROUTE_ACCESS[k].kind !== want.kind)
    .map(([k, want]) => `${k}: want ${show(want)}, got ${show(ROUTE_ACCESS[k] && { access: ROUTE_ACCESS[k].access, kind: ROUTE_ACCESS[k].kind })}`);
  assert(wrong.length === 0, wrong.join('; '));
});

// ── A: the registered chain, in a child process ───────────────────────────────────────────────────────────────────

const CALLERS = {
  owner: { session: { authenticated: true, pubkey: OWNER }, proxied: true },
  admin: { session: { authenticated: true, pubkey: ADMIN }, proxied: true },
  customer: { session: { authenticated: true, pubkey: CUSTOMER }, proxied: true },
  visitor: { session: null, proxied: true },
  local: { session: null, proxied: false },
};
const REFUSED = { admin: 403, customer: 403, visitor: 401, local: 401 };
/** A request that names the owner, or someone else, every way it can — none of it may open the route. */
const asking = (r) => (r.method === 'GET'
  ? { query: { customerPubkey: OWNER, pubkey: OWNER, assistantPubkey: SOMEONE, which: 'sba' } }
  : { body: { customerPubkey: OWNER, pubkey: OWNER, assistantPubkey: SOMEONE, which: 'sba', relays: ['wss://relay.example.com'], on: true, content: { name: 'x' } } });
const CONTROLS = [
  { id: 'control:admin-owner-route', method: 'GET', path: '/api/settings', caller: 'admin' },
  { id: 'control:local-owner-route', method: 'GET', path: '/api/settings', caller: 'local' },
  { id: 'control:customer-twin', method: 'POST', path: '/api/assistant/self-map', caller: 'customer', body: { on: true } },
  { id: 'control:visitor-twin', method: 'POST', path: '/api/assistant/self-map', caller: 'visitor', body: { on: true } },
];

let CHAIN_RUN = null;
function chainRun() {
  if (CHAIN_RUN) return CHAIN_RUN;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-assistant-sba-access-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"\n`);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const requests = [...CONTROLS];
  for (const r of SBA_ROUTES) {
    for (const caller of Object.keys(CALLERS)) requests.push({ id: `${caller}|${keyOf(r)}`, method: r.method, path: r.path, caller, ...asking(r) });
  }
  const spec = { prefix: '/api/sba/', callers: CALLERS, requests, customers: [CUSTOMER] };
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = { ...process.env, BRAINSTORM_CONF_PATH: conf, TAPESTRY_SETTINGS_PATH: settings, BRAINSTORM_BASE_DIR: dir };
  delete env.TASK_QUEUE_ENABLED;
  const child = spawnSync(process.execPath, [CHAIN, specFile, outFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 90000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported by the tests */ }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* a leftover temp folder is harmless */ }
  CHAIN_RUN = { child, data, byId: new Map(((data && data.results) || []).map((x) => [x.id, x])) };
  return CHAIN_RUN;
}
function chainData() {
  const { child, data } = chainRun();
  assert(data, `the chain harness wrote no result (exit ${child.status}): ${String(child.stderr || '').slice(0, 300)}`);
  assert(!data.error && !data.registerError, `the chain harness failed: ${data.error || data.registerError}`);
  return data;
}
const resultOf = (id) => {
  const r = chainRun().byId.get(id);
  assert(r, `no harness result for ${id}`);
  return r;
};
const sumReads = (k) => Object.values(k || {}).reduce((a, b) => a + b, 0);

test('A4: each /api/sba/ route is registered once, behind adminApi.requireOwnerOnly, with the SBA module\'s ready handler last — and no other /api/sba/ route exists (ADR decision 1; Implementation notes, src/api/index.js)', () => {
  const data = chainData();
  const wrong = [];
  for (const r of SBA_ROUTES) {
    const found = data.routes.filter((x) => x.method === r.method && x.path === r.path);
    if (found.length !== 1) { wrong.push(`${keyOf(r)} is registered ${found.length} times, want once`); continue; }
    const [x] = found;
    if (x.guard !== 'requireOwnerOnly') wrong.push(`${keyOf(r)}: its first handler must be adminApi.requireOwnerOnly; the stack is ${show(x.names)}`);
    if (x.stackLength < 2) wrong.push(`${keyOf(r)}: a guard and a handler, got ${show(x.names)}`);
    if (x.sbaExport !== r.ready) wrong.push(`${keyOf(r)}: its last handler must be src/api/sba's ${r.ready}; it is ${x.sbaExport ? `its ${x.sbaExport}` : `not one of its exports (${show(x.names)})`}`);
  }
  const extra = data.routes.filter((x) => !SBA_ROUTES.some((r) => r.method === x.method && r.path === x.path)).map((x) => `${x.method} ${x.path}`);
  if (extra.length) wrong.push(`unexpected /api/sba/ routes: ${show(extra)}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('A5: an admin, a customer and a visitor are refused by the route table, and with the guard so is a direct-local caller — on every /api/sba/ route, whatever the request names; none reaches a handler and no key is read (AC-6)', () => {
  chainData();
  const wrong = [];
  for (const r of SBA_ROUTES) {
    for (const [caller, status] of Object.entries(REFUSED)) {
      const x = resultOf(`${caller}|${keyOf(r)}`);
      if (caller !== 'local' && (x.table.nexted || x.table.status !== status)) {
        wrong.push(`${caller} ${keyOf(r)}: the route table must refuse ${status}; it ${x.table.nexted ? 'let the request through' : `answered ${x.table.status}`}`);
      }
      if (!x.registered) { wrong.push(`${keyOf(r)} is not registered, so the guard can't refuse the ${caller}`); continue; }
      if (x.chain.reached || x.chain.status !== status) wrong.push(`${caller} ${keyOf(r)}: refused ${status} before the handler; ${x.chain.reached ? 'it reached the handler' : `answered ${x.chain.status} at ${x.chain.stoppedAt}`}`);
      if (sumReads(x.keyReads) !== 0) wrong.push(`${caller} ${keyOf(r)}: no key may be read before the refusal; read ${show(x.keyReads)}`);
    }
  }
  assert(wrong.length === 0, `${wrong.length} problem(s): ${wrong.slice(0, 12).join('; ')}`);
});

test('A6: the owner passes the route table and the guard on every /api/sba/ route and reaches its handler — having read no key on the way (the path A5\'s refusals are measured against)', () => {
  chainData();
  const wrong = [];
  for (const r of SBA_ROUTES) {
    const x = resultOf(`owner|${keyOf(r)}`);
    if (!x.table.nexted) wrong.push(`${keyOf(r)}: the route table refused the owner ${x.table.status}`);
    if (!x.registered) { wrong.push(`${keyOf(r)} is not registered`); continue; }
    if (!x.chain.reached) wrong.push(`${keyOf(r)}: the owner was stopped at ${x.chain.stoppedAt} (${x.chain.status} ${show(x.chain.body)})`);
    if (sumReads(x.keyReads) !== 0) wrong.push(`${keyOf(r)}: nothing before the handler reads a key; read ${show(x.keyReads)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('A7: guard — the harness\'s callers are what they say: the conf names the owner, the admin passes an owner\'s-side route, the direct-local caller passes the table, and the customer reaches a My Assistant twin a visitor is refused', () => {
  const data = chainData();
  assert(data.ownerFromConfig === OWNER, `getConfigFromFile must see the temp owner through BRAINSTORM_CONF_PATH; got ${show(data.ownerFromConfig)}`);
  const wrong = [];
  if (!resultOf('control:admin-owner-route').table.nexted) wrong.push('the admin is refused GET /api/settings, so the admin is no admin here');
  if (!resultOf('control:local-owner-route').table.nexted) wrong.push('the direct-local caller is refused GET /api/settings, so it is not treated as direct-local');
  const twin = resultOf('control:customer-twin');
  if (!twin.table.nexted || !twin.registered || !twin.chain.reached) wrong.push(`the customer must reach POST /api/assistant/self-map: ${show({ table: twin.table, chain: twin.chain })}`);
  const visitor = resultOf('control:visitor-twin');
  if (visitor.table.nexted || visitor.table.status !== 401) wrong.push(`a visitor is refused POST /api/assistant/self-map 401: ${show(visitor.table)}`);
  assert(wrong.length === 0, wrong.join('; '));
});

// ── O: the API document ─────────────────────────────────────────────────────────────────────────────────────────────

test('O1: openapi.yaml documents each /api/sba/ route under its method, answering 401 and 403, and none of them is on the known-gaps list (ADR Implementation notes; the gap list only shrinks)', () => {
  const doc = yaml.load(fs.readFileSync(OPENAPI, 'utf8'));
  const gaps = JSON.parse(fs.readFileSync(GAPS, 'utf8'));
  const wrong = [];
  for (const r of SBA_ROUTES) {
    const item = (doc.paths || {})[r.path];
    const op = item && item[r.method.toLowerCase()];
    if (!op) { wrong.push(`no ${r.method.toLowerCase()} under ${r.path}`); continue; }
    const codes = Object.keys(op.responses || {}).map(String);
    for (const c of ['401', '403']) if (!codes.includes(c)) wrong.push(`${keyOf(r)} documents no ${c} (it is the owner's alone)`);
    if (gaps.includes(keyOf(r))) wrong.push(`${keyOf(r)} is on test/fixtures/openapi-known-gaps.json`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #4 — the SBA\'s routes are the owner\'s alone: the table, the guard and the document\n');
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
