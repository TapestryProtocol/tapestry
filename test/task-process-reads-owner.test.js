/**
 * Story 18 (epic: security-auth-exposure): the two task reads that answer process command lines are the owner's side's.
 *
 * Story: engineering-team/stories/security-auth-exposure/18-task-process-reads-are-the-owners.md
 *
 * Stack-free: the route table is read directly, and the auth middleware is called with mock req/res/next.
 *   P1, P2  the table gives each route 'owner' access, kind 'read'.
 *   P3, P4  a visitor (proxied, no session) is refused 401 and the handler is never reached.
 *   P5      a direct-local caller still reaches each route (the owner's side, as for every 'owner' route).
 *   P6      the other task reads keep their public access (the change is these two routes only).
 */

const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const AUTH = path.join(ROOT, 'src/middleware/auth.js');
const TABLE = path.join(ROOT, 'src/middleware/routeAccess.js');

const ROUTES = ['/api/task-dashboard/state', '/api/task-watchdog/orphaned-processes'];
const STILL_PUBLIC = ['/api/task-watchdog/status', '/api/task-explorer/data', '/api/task-analytics/analytics'];

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function mkRes() {
  return {
    statusCode: null, body: null,
    status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; return this; },
  };
}

function proxied(p) {
  return {
    method: 'GET', path: p, originalUrl: p, query: {}, body: {},
    headers: { 'x-forwarded-for': '203.0.113.7' },
    ip: '127.0.0.1', connection: { remoteAddress: '127.0.0.1' }, session: {},
  };
}

function directLocal(p) {
  return {
    method: 'GET', path: p, originalUrl: p, query: {}, body: {},
    headers: {}, ip: '127.0.0.1', connection: { remoteAddress: '127.0.0.1' }, session: {},
  };
}

async function callAuth(req) {
  const res = mkRes();
  let nextCalled = false;
  const { authMiddleware } = require(AUTH);
  await authMiddleware(req, res, () => { nextCalled = true; });
  return { res, nextCalled };
}

const tests = [];
function t(name, fn) { tests.push([name, fn]); }

ROUTES.forEach((p, i) => {
  t(`P${i + 1}: the table gives GET ${p} the owner's side, as a read`, () => {
    const { ROUTE_ACCESS, resolveRouteAccess } = require(TABLE);
    const entry = ROUTE_ACCESS[`GET ${p}`];
    assert(entry, `no table entry for GET ${p}`);
    assert(entry.access === 'owner', `GET ${p} access is '${entry.access}', expected 'owner'`);
    assert(entry.kind === 'read', `GET ${p} kind is '${entry.kind}', expected 'read'`);
    const resolved = resolveRouteAccess('GET', p);
    const access = typeof resolved === 'string' ? resolved : resolved && resolved.access;
    assert(access === 'owner', `resolveRouteAccess('GET', '${p}') gave '${access}', expected 'owner'`);
  });
});

ROUTES.forEach((p, i) => {
  t(`P${i + 3}: a visitor asking GET ${p} is refused 401 before the handler`, async () => {
    const { res, nextCalled } = await callAuth(proxied(p));
    assert(!nextCalled, `a visitor reached the handler of GET ${p}`);
    assert(res.statusCode === 401, `expected 401 for a visitor on GET ${p}, got ${res.statusCode}`);
  });
});

t('P5: a direct-local caller still reaches both routes', async () => {
  for (const p of ROUTES) {
    const { res, nextCalled } = await callAuth(directLocal(p));
    assert(nextCalled && res.statusCode === null, `direct-local GET ${p}: next=${nextCalled} status=${res.statusCode}`);
  }
});

t('P6: the other task reads keep their public access', () => {
  const { ROUTE_ACCESS } = require(TABLE);
  for (const p of STILL_PUBLIC) {
    const entry = ROUTE_ACCESS[`GET ${p}`];
    assert(entry && entry.access === 'public', `GET ${p} changed: ${JSON.stringify(entry)}`);
  }
});

async function run() {
  console.log('\n--- the task reads that answer process command lines are the owner\'s side\'s (security-auth-exposure, Story 18) ---');
  let pass = 0, fail = 0, skipped = 0;
  const failures = [];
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
  console.log(`\ntask-process-reads-owner: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
