'use strict';
/**
 * The listen host and local trust as a setting — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/70-listen-host-and-local-trust.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/70-listen-host-and-local-trust.test-plan.md
 *
 * Stack-free and in-process. It loads src/lib/instance-access.js and the real src/middleware/auth.js once, and sets and
 * deletes CONTROL_PANEL_HOST and TAPESTRY_LOCAL_TRUST between cases, restoring both after each. authMiddleware is
 * called with a request and a response of the suite's own; the owner and an admin come from a conf and a settings
 * file in a temp folder. AC1's sockets are real, on ephemeral ports; bin/control-panel.js is read as text, since it
 * can't be loaded without starting the server.
 *
 *   R0       the five routes asked for are the kinds the suite names them
 *   LH1-LH3  the listen host                                                     [AC1]
 *   LT1-LT3  the trust setting, read on each request                             [AC2]
 *   LT4-LT5  with the setting unset or any value but `off`, today's answers      [AC3]
 *   LT4b     the same for signed-in requests from loopback, rule on and off       [AC3, AC4]
 *   LT6-LT9  with `off`, no request is local                                      [AC4]
 *   LB1-LB2  a value the server doesn't know stops the start                      [AC5]
 *   LB3-LB4  both logged at start                                                 [AC6]
 *   LD1-LD3  what leaned on the rule is listed                                    [AC8]
 *   LC1-LC2  no container file names either setting; nothing turns trust proxy on [AC9] (LC1's diff half retired 2026-12-09)
 */

const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const { filesUnder } = require('../helpers/discoverSuites');

const { ROOT, NL, OWNER, ADMIN, STRANGER, assert, show } = S;
const { test, run } = S.makeSuite('operations: the listen host and local trust as a setting');

const ACCESS = path.join(ROOT, 'src/lib/instance-access.js');
const AUTH = path.join(ROOT, 'src/middleware/auth.js');
const OPS_HTTP = path.join(ROOT, 'src/operations/http.js');
const ROUTES = path.join(ROOT, 'src/middleware/routeAccess.js');
const ENTRY = path.join(ROOT, 'bin/control-panel.js');
const QUERYPOST = path.join(ROOT, 'src/api/neo4j/queryPost.js');
const DRIVER = path.join(ROOT, 'src/lib/neo4j-driver.js');
const SETTINGS_MODULE = path.join(ROOT, 'src/config/settings.js');
const ADR = path.join(ROOT, 'engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md');
const CONFIG_DOC = path.join(ROOT, 'docs/CONFIGURATION.md');
const LIFECYCLE = path.join(ROOT, 'src/operations/catalog/lifecycle');

const HOST = 'CONTROL_PANEL_HOST';
const TRUST = 'TAPESTRY_LOCAL_TRUST';

const read = (abs) => fs.readFileSync(abs, 'utf8');
const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');

/** The module under test, or the reason it can't be used yet. */
function access() {
  if (!fs.existsSync(ACCESS)) throw new Error('src/lib/instance-access.js does not exist yet (ADR 0070 Decision 1)');
  return require(ACCESS);
}

/** Run fn with each of `vars` set in the environment (undefined deletes it), restoring each afterwards. */
async function withEnv(vars, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(vars)) {
    saved[k] = Object.prototype.hasOwnProperty.call(process.env, k) ? process.env[k] : undefined;
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}

/** Run fn with console.log silenced: the config reader logs every key it looks up. */
async function quietly(fn) {
  const log = console.log;
  console.log = () => {};
  try { return await fn(); } finally { console.log = log; }
}

// ── The routes, one of each kind (real entries of src/middleware/routeAccess.js) ─────────────────────────────────────

const ROUTE = Object.freeze({
  public: ['GET', '/api/auth/status'],
  signedIn: ['POST', '/api/assistant/provision-key'],
  // POST /api/firmware/install was this suite's owner's-side route until ADR graph-operations-first-slice/0125 made it
  // owner-only; a restore upload stays the owner's side's.
  ownerSide: ['POST', '/api/restore/upload'],
  ownerOnly: ['PUT', '/api/publish-policy'],
  unmatched: ['POST', '/api/story-seventy/no-such-route'],
});
const KINDS = Object.freeze({ public: 'public', signedIn: 'signed-in', ownerSide: 'owner', ownerOnly: 'owner-only', unmatched: 'owner' });
const OUTSIDE = ['GET', '/some/page.html'];

const session = (pubkey) => ({ authenticated: true, pubkey });

/** One request through the real central check: whether next() ran, the status and error sent, and the stamp. */
async function judge({ peer, headers = {}, sess = {}, route, body }) {
  const [method, p] = route;
  const req = {
    method, path: p, url: p, originalUrl: p,
    headers: { ...headers },
    ip: peer,
    connection: { remoteAddress: peer },
    socket: { remoteAddress: peer },
    session: { ...sess },
    body,
  };
  const res = { statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(o) { this.body = o; return this; } };
  let passed = false;
  const { authMiddleware } = require(AUTH);
  await quietly(() => authMiddleware(req, res, () => { passed = true; }));
  return { passed, status: res.statusCode, error: res.body ? res.body.error : null, stamped: req.localTrusted === true, req };
}
const answer = (j) => ({ passed: j.passed, status: j.status, error: j.error, stamped: j.stamped });

// The answers taken from the middleware before this story's change, written out (test plan, LT4).
const LOCAL = Object.freeze({ passed: true, status: null, error: null, stamped: true });
const PASS = Object.freeze({ passed: true, status: null, error: null, stamped: false });
const refused = (status, error) => Object.freeze({ passed: false, status, error, stamped: false });
const VISITOR = Object.freeze({
  public: PASS,
  signedIn: refused(401, 'Sign in to do this.'),
  ownerSide: refused(401, 'Sign in as the owner or an admin to do this.'),
  ownerOnly: refused(401, 'Sign in as the owner to do this.'),
  unmatched: refused(401, 'Sign in as the owner or an admin to do this.'),
});

const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const FAR = '203.0.113.9';
const HEADERS = Object.freeze({
  'X-Forwarded-For': { 'x-forwarded-for': '203.0.113.7' },
  'X-Real-IP': { 'x-real-ip': '203.0.113.7' },
  'both headers': { 'x-forwarded-for': '203.0.113.7', 'x-real-ip': '203.0.113.7' },
  'X-Forwarded-For: 127.0.0.1': { 'x-forwarded-for': '127.0.0.1' },
});
/** Every row of LT4: [label, peer, headers, local today]. */
function rows() {
  const out = [];
  for (const peer of LOOPBACK) {
    out.push([`${peer}, no header`, peer, {}, true]);
    for (const [h, v] of Object.entries(HEADERS)) out.push([`${peer}, ${h}`, peer, v, false]);
  }
  out.push([`${FAR}, no header`, FAR, {}, false]);
  out.push([`${FAR}, X-Forwarded-For: 127.0.0.1`, FAR, HEADERS['X-Forwarded-For: 127.0.0.1'], false]);
  return out;
}
// The setting unset, and every value AC3 names that leaves the rule as it is.
const TODAY = [undefined, '', 'on', 'OFF', 'Off', 'false', '0', 'no', ' off', 'off '];
const label = (v) => (v === undefined ? 'unset' : show(v));

test('R0: the five routes the suite asks for are a public, a signed-in, an owner\'s side, an owner-only and an unmatched one', () => {
  const { resolveRouteAccess, ROUTE_ACCESS } = require(ROUTES);
  for (const [name, [method, p]] of Object.entries(ROUTE)) {
    assert(resolveRouteAccess(method, p) === KINDS[name], `${method} ${p} resolves to ${KINDS[name]}; got ${resolveRouteAccess(method, p)}`);
    if (name !== 'unmatched') assert(ROUTE_ACCESS[`${method} ${p}`], `${method} ${p} is an entry of the table`);
  }
  assert(!Object.keys(ROUTE_ACCESS).some((k) => k.toLowerCase().includes('story-seventy')), 'the unmatched path has no entry');
});

// ── AC1: the listen host ──────────────────────────────────────────────────────────────────────────────────────────────

test('LH1: listenHost() is null unset and empty, the value as given otherwise; listenArgs follows it; both follow the environment', async () => {
  const { listenHost, listenArgs } = access();
  await withEnv({ [HOST]: undefined }, () => {
    assert(listenHost() === null, `unset: null; got ${show(listenHost())}`);
    assert(show(listenArgs(7778)) === show([7778]), `unset: [7778]; got ${show(listenArgs(7778))}`);
  });
  await withEnv({ [HOST]: '' }, () => {
    assert(listenHost() === null, `empty: null; got ${show(listenHost())}`);
    assert(show(listenArgs(7778)) === show([7778]), `empty: [7778]; got ${show(listenArgs(7778))}`);
  });
  for (const h of ['127.0.0.1', '::1', 'localhost', 'brain.example.test', 'Brain.Example.Test', ' 127.0.0.1', '   ']) {
    await withEnv({ [HOST]: h }, () => {
      assert(listenHost() === h, `${show(h)}: as given; got ${show(listenHost())}`);
      assert(show(listenArgs(7778)) === show([7778, h]), `${show(h)}: [7778, host]; got ${show(listenArgs(7778))}`);
    });
  }
  await withEnv({ [HOST]: '127.0.0.1' }, async () => {
    assert(listenHost() === '127.0.0.1', 'set');
    delete process.env[HOST];
    assert(listenHost() === null && show(listenArgs(1)) === show([1]), 'deleted between two calls: the second answers unset');
    process.env[HOST] = '::1';
    assert(listenHost() === '::1' && show(listenArgs(1)) === show([1, '::1']), 'set again: the third answers the new value');
  });
});

/** 'open', or the error code a connection to host:port ends with. */
function connectOutcome(host, port) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const timer = setTimeout(() => { sock.destroy(); resolve('timeout'); }, 3000);
    sock.once('connect', () => { clearTimeout(timer); sock.destroy(); resolve('open'); });
    sock.once('error', (e) => { clearTimeout(timer); resolve(e.code || String(e)); });
  });
}
function listenBy(args) {
  const server = http.createServer((q, r) => r.end('ok'));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(...args, () => resolve(server));
  });
}
const closeServer = (s) => new Promise((resolve) => s.close(() => resolve()));

test('LH2: a server listening by listenArgs with CONTROL_PANEL_HOST=127.0.0.1 is bound to it alone; unset, to every interface', async () => {
  const { listenArgs } = access();
  const others = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' || a.family === 4) { if (!a.internal && !a.address.startsWith('127.')) others.push(a.address); }
  }
  await withEnv({ [HOST]: '127.0.0.1' }, async () => {
    const server = await listenBy(listenArgs(0));
    try {
      const { address, port } = server.address();
      assert(address === '127.0.0.1', `bound to 127.0.0.1; got ${address}`);
      const local = await connectOutcome('127.0.0.1', port);
      assert(local === 'open', `a connection to 127.0.0.1 opens; got ${local}`);
      // On a machine with no non-loopback IPv4 address only the bound address is asserted.
      for (const other of others) {
        const o = await connectOutcome(other, port);
        assert(o === 'ECONNREFUSED', `a connection to ${other} on that port is refused; got ${o}`);
      }
    } finally { await closeServer(server); }
  });
  await withEnv({ [HOST]: undefined }, async () => {
    const server = await listenBy(listenArgs(0));
    try {
      const { address } = server.address();
      assert(address === '::' || address === '0.0.0.0', `unset: every interface (:: or 0.0.0.0); got ${address}`);
    } finally { await closeServer(server); }
  });
});

test('LH3: bin/control-panel.js has two .listen( calls, each .listen(...listenArgs(port), () =>, and reads neither setting itself', () => {
  const src = read(ENTRY);
  const callers = [...src.matchAll(/(\w+)\.listen\(/g)].map((m) => m[1]).sort();
  assert(show(callers) === show(['httpServer', 'httpsServer']), `one .listen( on httpsServer and one on httpServer; got ${show(callers)}`);
  for (const s of ['httpsServer', 'httpServer']) {
    assert(src.includes(`${s}.listen(...listenArgs(port), () =>`), `${s}.listen(...listenArgs(port), () =>`);
  }
  for (const name of [HOST, TRUST]) {
    assert(!new RegExp(`env\\s*(\\.\\s*${name}|\\[\\s*['"\`]${name})`).test(src), `bin/control-panel.js reads ${name} nowhere itself`);
  }
  assert(/require\(\s*['"]\.\.\/src\/lib\/instance-access['"]\s*\)/.test(src), 'bin/control-panel.js asks src/lib/instance-access.js');
});

// ── AC2: the trust setting ────────────────────────────────────────────────────────────────────────────────────────────

test('LT1: localTrustOn() is false for exactly `off`, true unset and for every other value; it follows the environment', async () => {
  const { localTrustOn } = access();
  await withEnv({ [TRUST]: 'off' }, () => assert(localTrustOn() === false, '`off`: false'));
  for (const v of TODAY) await withEnv({ [TRUST]: v }, () => assert(localTrustOn() === true, `${label(v)}: true`));
  await withEnv({ [TRUST]: undefined }, () => {
    assert(localTrustOn() === true, 'unset: true');
    process.env[TRUST] = 'off';
    assert(localTrustOn() === false, 'set to off between two calls: false');
    delete process.env[TRUST];
    assert(localTrustOn() === true, 'deleted again: true');
  });
});

test('LT2: one loaded auth.js, one request: stamped unset, 401 after the setting turns off, stamped again after it is deleted', async () => {
  const ask = () => judge({ peer: '127.0.0.1', route: ROUTE.ownerSide });
  await withEnv({ [TRUST]: undefined }, async () => {
    const a = await ask();
    assert(show(answer(a)) === show(LOCAL), `unset: local; got ${show(answer(a))}`);
    process.env[TRUST] = 'off';
    const b = await ask();
    assert(show(answer(b)) === show(VISITOR.ownerSide), `off: a visitor, 401; got ${show(answer(b))}`);
    delete process.env[TRUST];
    const c = await ask();
    assert(show(answer(c)) === show(LOCAL), `deleted: local again; got ${show(answer(c))}`);
  });
});

test('LT3: auth.js holds one call of localTrustOn(), inside authMiddleware\'s step 2, and reads TAPESTRY_LOCAL_TRUST nowhere itself', async () => {
  const src = read(AUTH);
  // The rule itself is isDirectLocal(req) in instance-access.js, which asks localTrustOn(); auth.js asks that
  // function, once.
  const calls = src.match(/isDirectLocal\(req\)/g) || [];
  assert(calls.length === 1, `one call of isDirectLocal(req); got ${calls.length}`);
  const start = src.indexOf('async function authMiddleware(');
  const end = src.indexOf('\nfunction handleAuthVerifyUser(');
  assert(start >= 0 && end > start, 'authMiddleware is where it was');
  const at = src.indexOf('isDirectLocal(req)');
  assert(at > start && at < end, 'the call is inside authMiddleware');
  const rule = read(path.join(ROOT, 'src/lib/instance-access.js'));
  assert(rule.split('return isLoopbackPeer && !viaProxy && localTrustOn();').length === 2, 'isDirectLocal answers, once: isLoopbackPeer && !viaProxy && localTrustOn()');
  assert(!src.includes(TRUST) && !src.includes('localTrustOn'), 'auth.js names TAPESTRY_LOCAL_TRUST nowhere, nor asks for it');
  assert(!/x-forwarded-for|x-real-ip/i.test(src), 'auth.js names no forwarding header');
  assert(/require\(\s*['"]\.\.\/lib\/instance-access['"]\s*\)/.test(src), 'auth.js asks src/lib/instance-access.js');
  await withEnv({ [TRUST]: undefined }, () => {
    const { isDirectLocal } = access();
    const peer = { ip: '127.0.0.1' };
    const unreadable = { ...peer, get headers() { throw new Error('unreadable'); } };
    assert(isDirectLocal({ ...peer, headers: {} }) === true && isDirectLocal(unreadable) === false && isDirectLocal(null) === false, 'a request it cannot read is not local');
  });
});

// ── AC3: with the setting unset, or any value but `off`, every decision is today's ─────────────────────────────────────

test('LT4: for the setting unset and every value but `off`, each peer and header answers each route as it does today', async () => {
  const wrong = [];
  for (const v of TODAY) {
    await withEnv({ [TRUST]: v }, async () => {
      for (const [lab, peer, headers, local] of rows()) {
        for (const name of Object.keys(ROUTE)) {
          const got = answer(await judge({ peer, headers, route: ROUTE[name] }));
          const want = local ? LOCAL : VISITOR[name];
          if (show(got) !== show(want)) wrong.push(`${label(v)} / ${lab} / ${name}: want ${show(want)}, got ${show(got)}`);
        }
      }
    });
  }
  assert(wrong.length === 0, `${wrong.length} answers differ from today's:${NL}        ${wrong.slice(0, 12).join(`${NL}        `)}`);
});

test('LT5: a path outside /api/ passes unstamped in every row, for every value, `off` included', async () => {
  const wrong = [];
  for (const v of [...TODAY, 'off']) {
    await withEnv({ [TRUST]: v }, async () => {
      for (const [lab, peer, headers] of rows()) {
        const got = answer(await judge({ peer, headers, route: OUTSIDE }));
        if (show(got) !== show(PASS)) wrong.push(`${label(v)} / ${lab}: got ${show(got)}`);
      }
    });
  }
  assert(wrong.length === 0, `outside /api/ must pass unstamped:${NL}        ${wrong.slice(0, 12).join(`${NL}        `)}`);
});

// The customer-or-owner quirk's routes (CUSTOMER_OR_OWNER_ROUTES in auth.js), each public in the table.
const QUIRK = Object.freeze({
  quirkQuery: ['POST', '/api/neo4j/query'],
  quirkCustomers: ['GET', '/api/get-customers'],
  quirkCustomer: ['GET', '/api/get-customer'],
});
const QUIRK_REFUSED = refused(403, 'Proper authentication required. Only the system owner or a customer can perform this action.');
const SIGNED = Object.freeze({ owner: OWNER, admin: ADMIN, stranger: STRANGER });
// With `off`, the answer for each signed-in caller from loopback, written out from the middleware before the change
// for a request that came through nginx (the same session with a forwarding header).
const SIGNED_OFF = Object.freeze({
  owner: { public: PASS, signedIn: PASS, ownerSide: PASS, ownerOnly: PASS, unmatched: PASS, quirkQuery: PASS, quirkCustomers: PASS, quirkCustomer: PASS },
  admin: {
    public: PASS, signedIn: PASS, ownerSide: PASS, ownerOnly: refused(403, 'Only the owner can do this.'), unmatched: PASS,
    quirkQuery: PASS, quirkCustomers: PASS, quirkCustomer: PASS,
  },
  stranger: {
    public: PASS, signedIn: PASS, ownerSide: refused(403, 'Only the owner or an admin can do this.'),
    ownerOnly: refused(403, 'Only the owner can do this.'), unmatched: refused(403, 'Only the owner or an admin can do this.'),
    quirkQuery: QUIRK_REFUSED, quirkCustomers: QUIRK_REFUSED, quirkCustomer: QUIRK_REFUSED,
  },
});

/**
 * Run fn with CustomerManager answering "no such customer" from memory, counting each time it is asked. The real one
 * makes /var/lib/brainstorm/customers on its first use; auth.js holds the class, so its prototype is the seam.
 */
async function withNoCustomers(fn) {
  const CustomerManager = require(path.join(ROOT, 'src/utils/customerManager.js'));
  const proto = CustomerManager.prototype;
  const saved = { initialize: proto.initialize, getCustomer: proto.getCustomer };
  const asked = { count: 0 };
  proto.initialize = async function initialize() {};
  proto.getCustomer = async function getCustomer() { asked.count += 1; return null; };
  try { return await fn(asked); } finally { Object.assign(proto, saved); }
}

test('LT4b: a signed-in request from loopback with no header is local for every value but `off`, on every route and the three quirk routes; with `off` it is judged by its key', async () => {
  const routes = { ...ROUTE, ...QUIRK };
  const wrong = [];
  await withNoCustomers(async (asked) => {
    for (const v of TODAY) {
      await withEnv({ [TRUST]: v }, async () => {
        for (const peer of LOOPBACK) {
          for (const [who, key] of Object.entries(SIGNED)) {
            for (const name of Object.keys(routes)) {
              const got = answer(await judge({ peer, sess: session(key), route: routes[name] }));
              if (show(got) !== show(LOCAL)) wrong.push(`${label(v)} / ${peer} / ${who} / ${name}: want local, got ${show(got)}`);
            }
          }
        }
      });
    }
    if (asked.count !== 0) wrong.push(`with the rule on, the customer check is never reached from loopback; it was asked ${asked.count} times`);
    await withEnv({ [TRUST]: 'off' }, async () => {
      for (const peer of LOOPBACK) {
        for (const [who, key] of Object.entries(SIGNED)) {
          for (const name of Object.keys(routes)) {
            const got = answer(await judge({ peer, sess: session(key), route: routes[name] }));
            const want = SIGNED_OFF[who][name];
            if (show(got) !== show(want)) wrong.push(`off / ${peer} / ${who} / ${name}: want ${show(want)}, got ${show(got)}`);
            // The same session through nginx answers the same: with `off` the peer decides nothing in the central check.
            const proxied = answer(await judge({ peer, headers: HEADERS['X-Forwarded-For'], sess: session(key), route: routes[name] }));
            if (show(proxied) !== show(want)) wrong.push(`off / ${peer} via X-Forwarded-For / ${who} / ${name}: want ${show(want)}, got ${show(proxied)}`);
          }
        }
      }
    });
  });
  assert(wrong.length === 0, `${wrong.length} signed-in answers are wrong:${NL}        ${wrong.slice(0, 12).join(`${NL}        `)}`);
});

// ── AC4: with `off`, no request is local ───────────────────────────────────────────────────────────────────────────────

test('LT6: with `off`, each loopback peer with no header and no session is a visitor on every route', async () => {
  const wrong = [];
  await withEnv({ [TRUST]: 'off' }, async () => {
    for (const peer of LOOPBACK) {
      for (const name of Object.keys(ROUTE)) {
        const got = answer(await judge({ peer, route: ROUTE[name] }));
        if (show(got) !== show(VISITOR[name])) wrong.push(`${peer} / ${name}: want ${show(VISITOR[name])}, got ${show(got)}`);
      }
    }
  });
  assert(wrong.length === 0, `with off, a loopback caller with no session is a visitor:${NL}        ${wrong.join(`${NL}        `)}`);
});

test('LT7: with `off`, a signed-in admin, the owner and a stranger from loopback are judged by their keys, and so is callerOf', async () => {
  const { callerOf, gate } = require(OPS_HTTP);
  const wrong = [];
  const expect = (cond, msg) => { if (!cond) wrong.push(msg); };
  await withEnv({ [TRUST]: 'off' }, async () => {
    for (const peer of LOOPBACK) {
      // The admin.
      const side = await judge({ peer, sess: session(ADMIN), route: ROUTE.ownerSide });
      expect(show(answer(side)) === show(PASS), `${peer} admin, the owner's side: passes unstamped; got ${show(answer(side))}`);
      const only = await judge({ peer, sess: session(ADMIN), route: ROUTE.ownerOnly });
      expect(show(answer(only)) === show(refused(403, 'Only the owner can do this.')), `${peer} admin, owner-only: 403; got ${show(answer(only))}`);
      const c = await quietly(() => callerOf(side.req));
      expect(show(c) === show({ role: 'admin', pubkey: ADMIN }), `${peer} admin: callerOf is { role: 'admin', pubkey }; got ${show(c)}`);
      expect(gate('owner-and-admins', c) === null, `${peer} admin: gate('owner-and-admins') admits; got ${show(gate('owner-and-admins', c))}`);
      // The owner.
      for (const name of Object.keys(ROUTE)) {
        const o = await judge({ peer, sess: session(OWNER), route: ROUTE[name] });
        expect(show(answer(o)) === show(PASS), `${peer} owner, ${name}: passes unstamped; got ${show(answer(o))}`);
        if (name === 'ownerSide') {
          const oc = await quietly(() => callerOf(o.req));
          expect(oc && oc.role === 'owner' && oc.pubkey === OWNER, `${peer} owner: callerOf is the owner; got ${show(oc)}`);
        }
      }
      // A stranger.
      const s = await judge({ peer, sess: session(STRANGER), route: ROUTE.ownerSide });
      expect(show(answer(s)) === show(refused(403, 'Only the owner or an admin can do this.')), `${peer} stranger, the owner's side: 403; got ${show(answer(s))}`);
      const sc = await quietly(() => callerOf(s.req));
      expect(sc && sc.role === 'signed-in' && sc.pubkey === STRANGER, `${peer} stranger: callerOf is signed-in; got ${show(sc)}`);
    }
  });
  assert(wrong.length === 0, wrong.join(`${NL}        `));
});

test('LT8: with `off`, every row of LT4 that carries a header or comes from a non-loopback peer answers as it does today', async () => {
  const wrong = [];
  await withEnv({ [TRUST]: 'off' }, async () => {
    for (const [lab, peer, headers, local] of rows()) {
      if (local) continue;
      for (const name of Object.keys(ROUTE)) {
        const got = answer(await judge({ peer, headers, route: ROUTE[name] }));
        if (show(got) !== show(VISITOR[name])) wrong.push(`${lab} / ${name}: want ${show(VISITOR[name])}, got ${show(got)}`);
      }
    }
  });
  assert(wrong.length === 0, wrong.slice(0, 12).join(`${NL}        `));
});

test('LT9: with `off`, POST /api/neo4j/query: a write from loopback with no session is 403 from the handler, and so is an admin\'s (ADR graph-operations-first-slice/0125 Decision 2); the owner\'s reaches the write', async () => {
  const driverId = require.resolve(DRIVER);
  const queryId = require.resolve(QUERYPOST);
  const saved = { driver: require.cache[driverId], query: require.cache[queryId] };
  const calls = [];
  require.cache[driverId] = {
    id: driverId, filename: driverId, loaded: true,
    exports: {
      runCypher: async (cypher) => { calls.push(['read', cypher]); return []; },
      writeCypher: async (cypher) => { calls.push(['write', cypher]); return []; },
      explainCypher: async () => ({ operatorType: 'ProduceResults@neo4j', arguments: {}, children: [] }),
      getDriver() { return null; },
      closeDriver() {},
      toJS(x) { return x; },
    },
  };
  delete require.cache[queryId];
  const route = ['POST', '/api/neo4j/query'];
  const body = { cypher: 'MERGE (n:StorySeventy {id: 1}) RETURN n' };
  const suiteSettingsPath = process.env.TAPESTRY_SETTINGS_PATH;
  const origSettingsText = suiteSettingsPath && fs.existsSync(suiteSettingsPath) ? fs.readFileSync(suiteSettingsPath, 'utf8') : null;
  if (suiteSettingsPath) {
    const cur = origSettingsText ? JSON.parse(origSettingsText) : {};
    fs.writeFileSync(suiteSettingsPath, JSON.stringify({ ...cur, firmwareSafety: { on: false } }));
  }
  try {
    const { queryPost } = require(QUERYPOST);
    const handle = async (req) => {
      const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(o) { this.body = o; return this; } };
      await quietly(() => queryPost(req, res));
      return res;
    };
    await withEnv({ [TRUST]: 'off' }, async () => {
      for (const peer of LOOPBACK) {
        calls.length = 0;
        const v = await judge({ peer, route, body });
        assert(v.passed && !v.stamped, `${peer}, no session: the central check passes it (a public route), unstamped; got ${show(answer(v))}`);
        const vr = await handle(v.req);
        assert(vr.statusCode === 403 && calls.length === 0, `${peer}, no session: the handler refuses the write 403 and runs nothing; got ${vr.statusCode} ${show(vr.body)}, calls ${show(calls)}`);
        const a = await judge({ peer, route, body, sess: session(ADMIN) });
        assert(a.passed && !a.stamped, `${peer}, admin: the central check passes it, unstamped; got ${show(answer(a))}`);
        const ar = await handle(a.req);
        assert(ar.statusCode === 403 && calls.length === 0, `${peer}, admin: the handler refuses the write 403 and runs nothing; got ${ar.statusCode} ${show(ar.body)}, calls ${show(calls)}`);
        const o = await judge({ peer, route, body, sess: session(OWNER) });
        assert(o.passed && !o.stamped, `${peer}, owner: the central check passes it, unstamped; got ${show(answer(o))}`);
        const or = await handle(o.req);
        assert(or.statusCode === 200 && or.body && or.body.success === true, `${peer}, owner: the write answers; got ${or.statusCode} ${show(or.body)}`);
        assert(calls.length === 1 && calls[0][0] === 'write' && calls[0][1] === body.cypher, `${peer}, owner: the write reached the driver; got ${show(calls)}`);
      }
    });
  } finally {
    if (suiteSettingsPath && origSettingsText !== null) fs.writeFileSync(suiteSettingsPath, origSettingsText);
    if (saved.driver) require.cache[driverId] = saved.driver; else delete require.cache[driverId];
    if (saved.query) require.cache[queryId] = saved.query; else delete require.cache[queryId];
  }
});

// ── AC5: a value the server doesn't know stops the start ─────────────────────────────────────────────────────────────

test('LB1: problems() is [] unset, empty, `on` and `off`; any other value is one line naming the setting and its values, never the value', async () => {
  const { problems } = access();
  for (const v of [undefined, '', 'on', 'off']) {
    await withEnv({ [TRUST]: v }, () => assert(show(problems()) === '[]', `${label(v)}: no problem; got ${show(problems())}`));
  }
  const long = `x${'Q7'.repeat(99)}z`;
  for (const v of ['OFF', 'true', 'false', '0', 'off ', ' on', 'secret-pasted-here', long]) {
    await withEnv({ [TRUST]: v }, () => {
      const p = problems();
      assert(Array.isArray(p) && p.length === 1 && typeof p[0] === 'string' && !p[0].includes(NL), `${label(v)}: one line; got ${show(p)}`);
      assert(p[0].includes(TRUST) && p[0].includes('"on"') && p[0].includes('"off"'), `${label(v)}: names ${TRUST}, "on" and "off"; got ${show(p[0])}`);
      // The words of the line itself (on, off) can't show whether the value leaked; every other value is looked for.
      if (!['on', 'off'].includes(v.trim().toLowerCase())) assert(!p[0].includes(v.trim()), `${label(v)}: never the value given; got ${show(p[0])}`);
    });
  }
  await withEnv({ [TRUST]: 'false' }, () => assert(problems()[0] === 'TAPESTRY_LOCAL_TRUST must be "on" or "off" (unset means on). The server did not start.', `the line of ADR Decision 4; got ${show(problems()[0])}`));
});

// The check at start, whole (ADR 0070 Decision 4), as it stands in start(): on stderr, exit 1, and the app made only
// after it.
const START_CHECK = [
  '  const accessProblems = problems();',
  '  if (accessProblems.length) {',
  '    for (const line of accessProblems) console.error(line);',
  '    process.exit(1);',
  '  }',
].join(NL);

test('LB2: bin/control-panel.js asks problems() and exits 1 after its configuration is loaded, where it reads the port, before either listen', () => {
  const src = read(ENTRY);
  const config = src.indexOf("require('../lib/config')");
  const at = src.indexOf(START_CHECK);
  const listens = [src.indexOf('httpsServer.listen('), src.indexOf('httpServer.listen(')];
  assert(config >= 0, "require('../lib/config') is still there");
  assert(at >= 0, `the check reads, whole:${NL}${START_CHECK}`);
  assert(at > config, 'problems() is asked after the configuration is loaded');
  const build = src.indexOf('buildApp(');
  assert(build > at, 'the check comes before buildApp(');
  const port = src.indexOf(`${NL}  const port = process.env.CONTROL_PANEL_PORT || 7778;${NL}`);
  assert(port > at && port < build, 'the port is CONTROL_PANEL_PORT, else 7778, read after the check and before buildApp(');
  assert(listens.every((l) => l > at), 'the check comes before either .listen(');
  assert((src.match(/problems\(\)/g) || []).length === 1, 'asked once');
  assert((src.match(/accessProblems/g) || []).length === 3, 'accessProblems is read nowhere else');
});

// ── AC6: both logged at start ──────────────────────────────────────────────────────────────────────────────────────────

const HOST_SET = (h) => `Listening on ${h} (CONTROL_PANEL_HOST).`;
const HOST_UNSET = 'Listening on every interface (CONTROL_PANEL_HOST is not set).';
const TRUST_ON = 'Local trust is on: a loopback request with no X-Forwarded-For or X-Real-IP is a local caller.';
const TRUST_OFF = 'Local trust is off (TAPESTRY_LOCAL_TRUST=off): every request is judged by its sign-in.';

test('LB3: bootLines() is three lines for each of the four pairs, in the ADR\'s words, with the host as given and nothing else from the environment', async () => {
  const { bootLines } = access();
  const COOKIE_OFF = "The session cookie's HTTPS setting is off (TAPESTRY_SECURE_COOKIE is not on).";
  const cases = [
    [{ [HOST]: '127.0.0.1', [TRUST]: 'off' }, [HOST_SET('127.0.0.1'), TRUST_OFF, COOKIE_OFF]],
    [{ [HOST]: '::1', [TRUST]: undefined }, [HOST_SET('::1'), TRUST_ON, COOKIE_OFF]],
    [{ [HOST]: undefined, [TRUST]: 'off' }, [HOST_UNSET, TRUST_OFF, COOKIE_OFF]],
    [{ [HOST]: '', [TRUST]: 'on' }, [HOST_UNSET, TRUST_ON, COOKIE_OFF]],
  ];
  for (const [vars, want] of cases) {
    await withEnv(vars, () => assert(show(bootLines()) === show(want), `${show(vars)}: ${show(want)}; got ${show(bootLines())}`));
  }
  // A marker in every other variable of the environment, and in a few a server reads; no line holds it.
  const MARK = 'MARKER-story-seventy-boot';
  const extra = { BRAINSTORM_OWNER_PUBKEY: MARK, NEO4J_PASSWORD: MARK, SESSION_SECRET: MARK, CONTROL_PANEL_PORT: MARK };
  const before = { ...process.env };
  try {
    for (const k of Object.keys(process.env)) if (k !== HOST && k !== TRUST) process.env[k] = MARK;
    Object.assign(process.env, extra);
    for (const [vars] of cases) {
      await withEnv(vars, () => {
        const lines = bootLines();
        assert(lines.every((l) => !l.includes(MARK)), `${show(vars)}: no line holds another variable's value; got ${show(lines)}`);
      });
    }
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in before)) delete process.env[k];
    for (const [k, v] of Object.entries(before)) process.env[k] = v;
  }
});

/** Each listen call with its callback, whole: today's running-on line, then the two boot lines, and nothing else. */
const LISTEN_CALL = (server, proto) => [
  `    ${server}.listen(...listenArgs(port), () => {`,
  `      console.log(\`Brainstorm Control Panel running on ${proto} port \${port}\`);`,
  '      for (const line of bootLines()) console.log(line);',
  '    });',
].join(NL);

test('LB4: bin/control-panel.js logs bootLines() inside each listen callback, after today\'s running-on line, kept as written, and nothing else', () => {
  const src = read(ENTRY);
  for (const [s, proto] of [['httpsServer', 'HTTPS'], ['httpServer', 'HTTP']]) {
    const want = LISTEN_CALL(s, proto);
    assert(src.split(want).length === 2, `the ${s} listen call and its callback read, whole, once:${NL}${want}`);
  }
  assert((src.match(/bootLines\(\)/g) || []).length === 2, 'bootLines() is logged in the two callbacks and nowhere else');
});

// ── AC8: what leaned on the rule is listed ─────────────────────────────────────────────────────────────────────────────

/** Every file under src/operations/ that `file` requires, at any depth, with `file` itself. */
function requiredUnderOperations(file, seen = new Set()) {
  const OPS = path.join(ROOT, 'src/operations') + path.sep;
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const m of read(file).matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    if (!m[1].startsWith('.')) continue;
    let target;
    try { target = require.resolve(path.resolve(path.dirname(file), m[1])); } catch { continue; }
    if (target.startsWith(OPS)) requiredUnderOperations(target, seen);
  }
  return seen;
}

test('LD1: lifecycle seed-firmware and status, and each file under src/operations/ they require, call no server; status is open to the owner and admins, seed-firmware to the owner', () => {
  // seed-firmware is owner-only since story graph-operations-first-slice #124 (ADR graph-operations-first-slice/0124
  // Decision 1); a local caller still runs it.
  const WANT = { 'seed-firmware.js': 'owner-only', 'status.js': 'owner-and-admins' };
  for (const name of ['seed-firmware.js', 'status.js']) {
    const file = path.join(LIFECYCLE, name);
    const decl = read(file);
    const acc = [...decl.matchAll(/\baccess:\s*'([^']+)'/g)].map((m) => m[1]);
    assert(show(acc) === show([WANT[name]]), `lifecycle ${name}: access '${WANT[name]}'; got ${show(acc)}`);
    for (const f of requiredUnderOperations(file)) {
      const text = read(f);
      for (const bad of ['fetch(', 'http://', 'TAPESTRY_API_BASE']) {
        assert(!text.includes(bad), `${rel(f)} (required by lifecycle ${name}) holds ${bad}`);
      }
    }
  }
});

/**
 * Files under src/ that read the stamp in code, whatever the request is named: `x.localTrusted` or `x?.localTrusted`
 * that isn't assigned, `x['localTrusted']`, and a destructuring `{ localTrusted } =`. Comments, the middleware's own
 * stamp and an object built with `localTrusted: true` are left out.
 */
const STAMP_READS = [
  /[\w$)\]]\s*\??\.\s*localTrusted\b(?!\s*=(?!=))/,
  /\[\s*['"`]localTrusted['"`]\s*\](?!\s*=(?!=))/,
  /\{[^{}]*\blocalTrusted\b[^{}:]*\}\s*=(?!=)/,
];
function readersOfLocalTrusted() {
  const out = new Set();
  for (const f of filesUnder(path.join(ROOT, 'src'))) {
    if (!f.endsWith('.js')) continue;
    for (const line of read(f).split(NL)) {
      const t = line.trim();
      if (t.startsWith('*') || t.startsWith('//') || t.startsWith('/*')) continue;
      if (STAMP_READS.some((re) => re.test(t))) { out.add(rel(f)); break; }
    }
  }
  return [...out].sort();
}
// The readers ADR 0070 Decision 5 lists. A new reader fails LD2 until this list and the ADR name it.
const READERS = [
  'src/api/assistant/avatar.js',
  'src/api/assistant/index.js',
  'src/api/brain/index.js',
  'src/api/concept/bDisposition.js',
  'src/api/concept/selfDeclare.js',
  'src/api/neo4j/queryPost.js',
  'src/api/neo4j/wipe.js',
  'src/api/normalize/index.js',
  'src/api/normalize/nodes.js',
  'src/api/normalize/relationships.js',
  'src/api/owner-scores/index.js',
  'src/api/settings/settingsApi.js',
  'src/api/strfry/commands/publishEvent.js',
  'src/api/strfry/negentropyAccess.js',
  'src/api/strfry/routerConfig.js',
  'src/api/strfry/wipe.js',
  'src/api/tagging-edges/pass.js',
  'src/operations/http.js',
];

/** The files the ADR's table of readers names, each resolved against the full path before it in its cell. */
function readersTheAdrNames() {
  const text = read(ADR);
  const start = text.indexOf('**Readers of `req.localTrusted`.**');
  const end = text.indexOf('**Callers that reach the server over loopback');
  assert(start >= 0 && end > start, 'the ADR has its table of readers, then its table of callers');
  const out = new Set();
  for (const line of text.slice(start, end).split(NL)) {
    if (!line.startsWith('| `') && !line.startsWith('| `callerOf')) continue;
    const cell = line.split('|')[1];
    let dir = null;
    for (const m of cell.matchAll(/`([^`]+)`/g)) {
      const tok = m[1];
      if (!tok.endsWith('.js')) continue;
      if (tok.startsWith('src/')) { dir = path.posix.dirname(tok); out.add(tok); } else if (dir) out.add(path.posix.join(dir, tok));
    }
  }
  return [...out].sort();
}

// The files under src/ that name the peer's address or a forwarding header in code: isDirectLocal, which the central
// check asks, the firmware bridge's request (which sets them) and isLoopbackRequest, which ADR 0070 Decision 5 names.
// A new one fails LD2.
const PEER_READERS = ['src/api/trustedList/index.js', 'src/firmware/install.js', 'src/lib/instance-access.js'];

// remoteAddress, req.ip or req.ips, or a forwarding header read by name (`h['x-forwarded-for']`, `req.get('x-real-ip')`).
const PEER_READS = /remoteAddress|\breq\.ips?\b|\[\s*['"`]x-(?:forwarded-for|real-ip)['"`]\s*\]|\.(?:get|header)\(\s*['"`]x-(?:forwarded-for|real-ip)/i;

function readersOfThePeer() {
  const out = new Set();
  for (const f of filesUnder(path.join(ROOT, 'src'))) {
    if (!f.endsWith('.js')) continue;
    for (const line of read(f).split(NL)) {
      const t = line.trim();
      if (t.startsWith('*') || t.startsWith('//') || t.startsWith('/*')) continue;
      if (PEER_READS.test(t)) { out.add(rel(f)); break; }
    }
  }
  return [...out].sort();
}

test('LD2: every file under src/ that reads req.localTrusted is named in the ADR\'s Decision 5, and the ADR names none that doesn\'t; so is the other loopback check', () => {
  // A reader is found whatever it names the request (`request.localTrusted`, `r?.localTrusted`, a destructuring).
  const probe = ['if (request.localTrusted) next();', 'const ok = r?.localTrusted;', "if (q['localTrusted']) x();", 'const { localTrusted } = req;'];
  for (const line of probe) assert(STAMP_READS.some((re) => re.test(line)), `the search finds ${show(line)}`);
  for (const line of ['req.localTrusted = true;', 'const req = { body, localTrusted: true, params: {}, query: {} };']) {
    assert(!STAMP_READS.some((re) => re.test(line)), `the search leaves out ${show(line)}`);
  }
  const found = readersOfLocalTrusted();
  assert(show(found) === show(READERS), `the readers under src/ are the suite's list; found ${show(found)}`);
  const named = readersTheAdrNames();
  assert(show(named) === show(READERS), `the ADR's table names exactly these; it names ${show(named)}`);
  const peer = readersOfThePeer();
  assert(show(peer) === show(PEER_READERS), `the files under src/ that name the peer's address or a forwarding header are the suite's list; found ${show(peer)}`);
  const adr = read(ADR);
  assert(adr.includes('`isLoopbackRequest` in `src/api/trustedList/index.js`'), 'the ADR names isLoopbackRequest in src/api/trustedList/index.js');
});

test('LD3: docs/CONFIGURATION.md names both settings, their values, what unset means, and what `off` is for', () => {
  const doc = read(CONFIG_DOC);
  const row = (name) => doc.split(NL).find((l) => l.startsWith(`| \`${name}\``));
  const host = row(HOST);
  assert(host, `a row for ${HOST}`);
  assert(/every interface/i.test(host) && /unset/i.test(host), `${HOST}: unset means every interface; got ${show(host)}`);
  const trust = row(TRUST);
  assert(trust, `a row for ${TRUST}`);
  assert(trust.includes('`on`') && trust.includes('`off`'), `${TRUST}: \`on\` and \`off\`; got ${show(trust)}`);
  assert(/unset[^|]*\bon\b/i.test(trust), `${TRUST}: unset means on; got ${show(trust)}`);
  assert(/checkout/i.test(trust) && /container/i.test(trust) && /jobs/i.test(trust), `${TRUST}: \`off\` is for a run from a checkout and stops a container's jobs; got ${show(trust)}`);
});

// ── AC9: the container is unchanged ────────────────────────────────────────────────────────────────────────────────────

const CONTAINER_DIRS = ['docker', 'setup'];
const CONTAINER_FILES = ['Dockerfile', 'docker-compose.yml', 'config/brainstorm.conf.template'];
// Every file a container or a deployed host reads its environment from: none may name either setting.
const NAMING_DIRS = [...CONTAINER_DIRS, 'systemd', 'deploy'];
const NAMING_FILES = [...CONTAINER_FILES, 'docker-compose.dev.yml', 'docker-compose.override-example.yml'];
// LC1's first half (nothing changed under the container's files, the rules, firmware or lifecycle's _seed.js, by a diff
// against the branch's base) is retired, 2026-12-09: once this story merged, it judged every later branch, and failed
// any that touches docker/ for its own reasons (dlist-watchlist #5's supervisord program). See ledger
// 2026-12-09-branch-scope-guards-outlive-their-branch. The naming check stays.

test('LC1: no container file names either setting', () => {
  for (const d of NAMING_DIRS) assert(filesUnder(path.join(ROOT, d)).length > 0, `${d}/ is there to read`);
  for (const f of NAMING_FILES) assert(fs.existsSync(path.join(ROOT, f)), `${f} is there to read`);
  const files = [
    ...NAMING_DIRS.flatMap((d) => filesUnder(path.join(ROOT, d))),
    ...NAMING_FILES.map((f) => path.join(ROOT, f)),
  ];
  const naming = files.filter((f) => { const t = read(f); return t.includes(HOST) || t.includes(TRUST); }).map(rel);
  assert(naming.length === 0, `no container file names ${HOST} or ${TRUST}; these do: ${show(naming)}`);
});

test('LC2: no file under src/ or bin/ turns trust proxy on', () => {
  const hits = [];
  for (const d of ['src', 'bin']) {
    for (const f of filesUnder(path.join(ROOT, d))) {
      if (!f.endsWith('.js')) continue;
      const src = read(f);
      if (/\.set\(\s*['"]trust proxy['"]/.test(src) || /['"]trust proxy['"]\s*,\s*(true|1)/.test(src) || /\.enable\(\s*['"]trust proxy['"]/.test(src)) hits.push(rel(f));
    }
  }
  assert(hits.length === 0, `trust proxy stays off; set in ${show(hits)}`);
});

// ── The suite's own environment ────────────────────────────────────────────────────────────────────────────────────────

/**
 * The owner and an admin from a conf and a settings file in a temp folder. src/config/settings.js reads
 * TAPESTRY_SETTINGS_PATH when it loads, and other suites in this process may have loaded it already, so its cached copy
 * is set aside for this suite and put back afterwards; so is every variable the suite sets.
 */
async function runAll() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'listen-trust-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, [`export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"'].join(NL) + NL);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const settingsId = require.resolve(SETTINGS_MODULE);
  const cached = require.cache[settingsId];
  delete require.cache[settingsId];
  try {
    return await withEnv({ BRAINSTORM_CONF_PATH: conf, TAPESTRY_SETTINGS_PATH: settings, [HOST]: undefined, [TRUST]: undefined }, () => run());
  } finally {
    if (cached) require.cache[settingsId] = cached; else delete require.cache[settingsId];
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
