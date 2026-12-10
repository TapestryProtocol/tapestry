'use strict';
/**
 * SBA route chain — run as a CHILD PROCESS (`node test/helpers/sbaRouteChain.js <spec.json> <result.json>`), never
 * required in-process. owner-assistant #4 (Loom G5.9.d), ADR owner-assistant/0004 decision 1 ("an admin, a customer, a
 * visitor and a direct-local caller are all refused before any handler runs").
 *
 * It loads the real API registration (register(app) in src/api/index.js) into a bare Express app, the way
 * test/helpers/routeWalk.js does and with the same containment, then for every request in the spec runs what Express
 * would run for it, in order: the REAL authMiddleware (src/middleware/auth.js, judging the route table), then the route's
 * own stack as registered, stopping before its last handler. The last handler is never called, so no route's side
 * effects run; whether the chain reached it is the answer.
 *
 * Every key lookup in src/utils/assistantKeys.js is replaced before anything loads, and counted; the counts are reset
 * once registration is done, so `keyReads` is what each request's chain read.
 *
 *   spec  { prefix, callers: { name: { session|null, proxied } }, requests: [{ id, method, path, caller, body?, query? }],
 *           customers: [pubkey] }
 *   out   { routes: [{ method, path, names, stackLength, guard, sbaExport }],
 *           results: [{ id, registered, table: { nexted, status, body }, chain: { reached, status, body, stoppedAt },
 *                       keyReads: { name: n } }],
 *           ownerFromConfig, registerError, sbaExports }
 *
 *   guard      'requireOwnerOnly' when the stack's first handler IS src/api/admin's requireOwnerOnly, by identity
 *   sbaExport  the name under which src/api/sba exports the stack's last handler, by identity, or null
 *
 * The parent writes a temp conf and settings file and passes BRAINSTORM_CONF_PATH, TAPESTRY_SETTINGS_PATH and
 * BRAINSTORM_BASE_DIR in this process's own env, so nothing under /etc or /var/lib is read or written.
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const SPEC = process.argv[2] ? path.resolve(process.argv[2]) : null;
const OUT = process.argv[3] ? path.resolve(process.argv[3]) : null;
const CONTAINER_PREFIX = '/usr/local/lib/node_modules/brainstorm/';
// The router's two files, where instance-paths.js says they are for this run (ADR graph-operations-first-slice/0068
// Decision 5): the defaults unless the run sets BRAINSTORM_ROUTER_CONFIG_PATH or BRAINSTORM_BASE_DIR.
const routerFiles = () => {
  const P = require(path.join(ROOT, 'src/lib/instance-paths'));
  return [P.routerConfigPath(), P.dataPath('router-state.json')];
};

const out = { routes: [], results: [], ownerFromConfig: null, registerError: null, sbaExports: null, error: null };
function finish(code) {
  try { fs.writeFileSync(OUT, JSON.stringify(out)); } catch (e) { process.stderr.write(`sbaRouteChain: cannot write ${OUT}: ${e.message}\n`); code = 2; }
  process.exit(code);
}
if (!SPEC || !OUT) { process.stderr.write('usage: node test/helpers/sbaRouteChain.js <spec.json> <result.json>\n'); process.exit(2); }

for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(CONTAINER_PREFIX)) request = path.join(ROOT, request.slice(CONTAINER_PREFIX.length));
  return origResolve.call(this, request, ...rest);
};
for (const fn of ['writeFileSync', 'writeFile', 'appendFileSync']) {
  const real = fs[fn];
  fs[fn] = function (p, ...rest) {
    if (routerFiles().includes(String(p))) {
      const cb = rest.find((x) => typeof x === 'function');
      if (cb) process.nextTick(cb, null);
      return undefined;
    }
    return real.call(fs, p, ...rest);
  };
}
delete process.env.TASK_QUEUE_ENABLED;
process.chdir(ROOT);

const spec = JSON.parse(fs.readFileSync(SPEC, 'utf8'));
const timer = setTimeout(() => { out.error = 'the chain run did not finish within 60 s'; finish(1); }, 60000);

const LOOKUPS = ['getOwnerAssistantKeys', 'getOwnerAssistantPubkey', 'getAssistantKeys', 'getAssistantPubkeyFor', 'getOwnAssistantKeys',
  'getOwnAssistantPubkeyFor', 'getAuthoringKeys', 'hasAskedForOwnAssistant', 'askForOwnAssistant'];
const counts = {};
const resetCounts = () => { for (const n of LOOKUPS) counts[n] = 0; };

(async () => {
  resetCounts();
  const express = require(path.join(ROOT, 'node_modules/express'));
  const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
  const sk = nt.generateSecretKey();
  const fixture = { privkey: Buffer.from(sk).toString('hex'), pubkey: nt.getPublicKey(sk) };
  process.env.TA_PUBKEY = process.env.TA_PUBKEY || fixture.pubkey;

  // Every lookup counted, before any module that destructures them at load is required.
  const keys = require(path.join(ROOT, 'src/utils/assistantKeys'));
  for (const n of LOOKUPS) {
    const answer = n === 'getOwnerAssistantKeys' ? { ...fixture } : n === 'getOwnerAssistantPubkey' ? fixture.pubkey : null;
    keys[n] = n === 'getOwnerAssistantPubkey'
      ? () => { counts[n]++; return answer; }
      : async () => { counts[n]++; return answer; };
  }

  // The customer store answers from the spec (it is not the access check under test), as test/helpers/accessHarness.js does.
  const CM = require(path.join(ROOT, 'src/utils/customerManager'));
  const active = new Set(spec.customers || []);
  if (CM && CM.prototype) {
    CM.prototype.initialize = async function () {};
    CM.prototype.getCustomer = async function (pk) { return active.has(pk) ? { pubkey: pk, status: 'active' } : null; };
  }
  const router = require(path.join(ROOT, 'src/api/strfry/routerConfig'));
  router.initRouter = async () => {};
  const brainstormConfig = require(path.join(ROOT, 'src/utils/brainstormConfig'));
  if (brainstormConfig && typeof brainstormConfig.get === 'function') {
    const realGet = brainstormConfig.get.bind(brainstormConfig);
    brainstormConfig.get = (name) => (name === 'TASK_QUEUE_ENABLED' ? undefined : realGet(name));
  }

  try { out.ownerFromConfig = require(path.join(ROOT, 'src/utils/config')).getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', null); }
  catch (e) { out.ownerFromConfig = `error: ${e.message}`; }

  const adminApi = require(path.join(ROOT, 'src/api/admin'));
  const { authMiddleware } = require(path.join(ROOT, 'src/middleware/auth.js'));
  const app = express();
  try { await require(path.join(ROOT, 'src/api')).register(app); } catch (e) { out.registerError = String((e && e.message) || e); }

  let sba = null;
  try { sba = require(path.join(ROOT, 'src/api/sba')); out.sbaExports = Object.keys(sba).sort(); } catch { sba = null; }

  // Every registered route, flattened (routeWalk.js's walk), with its stack's functions.
  const routes = [];
  const walk = (stack, prefix) => {
    for (const layer of stack) {
      if (layer.route) {
        const methods = Object.keys(layer.route.methods).filter((m) => layer.route.methods[m] && m !== '_all');
        for (const m of methods) routes.push({ method: m.toUpperCase(), path: prefix + layer.route.path, layer });
      } else if (layer.handle && Array.isArray(layer.handle.stack)) {
        walk(layer.handle.stack, prefix);
      }
    }
  };
  walk((app._router && app._router.stack) || [], '');
  for (const r of routes.filter((x) => String(x.path).toLowerCase().startsWith(spec.prefix))) {
    const hs = r.layer.route.stack.map((l) => l.handle);
    const last = hs[hs.length - 1];
    out.routes.push({
      method: r.method,
      path: r.path,
      names: r.layer.route.stack.map((l) => l.name || '<anonymous>'),
      stackLength: hs.length,
      guard: hs[0] === adminApi.requireOwnerOnly ? 'requireOwnerOnly' : null,
      sbaExport: sba ? (Object.keys(sba).find((k) => sba[k] === last) || null) : null,
    });
  }

  /** One middleware step: did it call next, or did it answer? */
  const step = (fn, req, res) => new Promise((resolve) => {
    let done = false;
    const settle = (v) => { if (!done) { done = true; resolve(v); } };
    const next = (err) => settle({ nexted: !err, error: err ? String(err.message || err) : null });
    let ret;
    try { ret = fn(req, res, next); } catch (e) { settle({ nexted: false, error: `threw: ${e.message}` }); return; }
    Promise.resolve(ret).then(() => setImmediate(() => settle({ nexted: false })), (e) => settle({ nexted: false, error: `rejected: ${e && e.message}` }));
  });
  const mockReq = (q) => {
    const caller = spec.callers[q.caller];
    const headers = { 'content-type': 'application/json' };
    if (caller.proxied) headers['x-forwarded-for'] = '203.0.113.9';
    return {
      method: q.method, url: q.path, originalUrl: q.path, path: q.path, baseUrl: '', params: {},
      headers, ip: '127.0.0.1', connection: { remoteAddress: '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' },
      session: caller.session ? { ...caller.session } : {},
      body: q.body ? JSON.parse(JSON.stringify(q.body)) : {},
      query: q.query ? JSON.parse(JSON.stringify(q.query)) : {},
      get(h) { return this.headers[String(h).toLowerCase()]; },
    };
  };
  const mockRes = () => {
    const res = { statusCode: 200, body: undefined, headersSent: false, locals: {} };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; res.headersSent = true; return res; };
    res.send = (b) => { res.body = b; res.headersSent = true; return res; };
    res.end = () => { res.headersSent = true; return res; };
    res.set = () => res; res.setHeader = () => res; res.header = () => res;
    return res;
  };

  for (const q of spec.requests) {
    resetCounts();
    const route = routes.find((r) => r.method === q.method && r.path === q.path);
    const result = { id: q.id, registered: !!route, table: null, chain: null, keyReads: null };
    // The route table's judgement on its own.
    {
      const req = mockReq(q);
      const res = mockRes();
      const s = await step(authMiddleware, req, res);
      result.table = { nexted: s.nexted, status: s.nexted ? null : res.statusCode, body: s.nexted ? null : res.body, error: s.error || null };
    }
    // What Express runs: the table, then the route's own stack up to (not into) its last handler.
    if (route) {
      const req = mockReq(q);
      const res = mockRes();
      const chain = [authMiddleware, ...route.layer.route.stack.map((l) => l.handle).slice(0, -1)];
      let reached = true;
      let stoppedAt = null;
      for (let i = 0; i < chain.length; i++) {
        const s = await step(chain[i], req, res);
        if (!s.nexted) { reached = false; stoppedAt = i === 0 ? 'authMiddleware' : (chain[i].name || `handler ${i}`); break; }
      }
      result.chain = { reached, status: reached ? null : res.statusCode, body: reached ? null : res.body, stoppedAt };
    }
    result.keyReads = { ...counts };
    out.results.push(result);
  }
  clearTimeout(timer);
  finish(0);
})().catch((e) => { out.error = `the chain run failed: ${String((e && e.stack) || e)}`; finish(1); });
