'use strict';
/**
 * A Tapestry instance for the external CLI's suite — run as a CHILD PROCESS, never required in-process:
 *
 *   node test/helpers/externalCliServer.js <spec.json>
 *
 * Story graph-operations-foundation #6, ADR graph-operations-foundation/0006.
 *
 * It serves, on an ephemeral loopback port, what the CLI talks to on a real instance:
 *   - express.json() and a real express-session (its MemoryStore, so the CLI's cookie is a real one);
 *   - the REAL central auth middleware (src/middleware/auth.js);
 *   - the REAL sign-in handlers: POST /api/auth/verify-user, /api/auth/login-user and /api/auth/logout;
 *   - registerOperationRoutes over the fixture catalog at spec.catalogDir (or the real one), over the graph kept in
 *     spec.graphFakeState when it is given (story graph-operations-foundation #4), through test/helpers/
 *     cypherGraphFake.js when spec.graphFakeEngine is 'cypher', and with the fake relays and DNS of
 *     test/helpers/relayFake.js over the fixture spec.relayFake names, when it is given (story
 *     graph-operations-first-slice #32, ADR graph-operations-first-slice/0032); with lifecycle's system replaced by
 *     test/helpers/lifecycleFakes.js's fakeSystem over spec.lifecycleFakeState, when it is given (story
 *     graph-operations-first-slice #37); and (story graph-operations-first-slice #34, ADR
 *     graph-operations-first-slice/0034) export nostr's fake strfry import over the fixture spec.strfry names
 *     (relayFake.js's installStrfry), and the assistant's key, spec.assistantKeys ({ privkey } or null), which
 *     src/utils/assistantKeys.js's getOwnerAssistantKeys answers from before anything loads it
 *     (test/helpers/assistantKeysFake.js); and (story dlist-watchlist #4, ADR dlist-watchlist/0004) graph adopt's
 *     rank reads over the fixture spec.rankFake names (test/helpers/rankFake.js's install).
 * (Story graph-operations-first-slice #93, ADR graph-operations-first-slice/0093 Decision 5.) callOperation loads the
 * installed-firmware reader before a graph, rules, import or export operation runs. As test/helpers/operationsHarness.js
 * does, the reader's ensure is replaced with one that calls the real ensure with a read of its own: over the graph kept
 * in spec.graphFakeState through that fake's exec, adding nothing to its log, or with no graph given, a read that
 * answers no rows, so the kernel table answers. The fixture catalog's graph operations read no graph. (Story
 * graph-operations-first-slice #111.) The reader's read of the rulebook answers firmware 1.0.0's twelve rules when the
 * graph holds none, unless spec.rulebook is 'graph'. spec.readerClock 'still' stops the reader's clock, so only a
 * different list, never the snapshot's age, makes it load again (ADR graph-operations-first-slice/0080, Amendment 1).
 * Every request carries X-Forwarded-For before the central check sees it, as nginx traffic does, so no request is
 * trusted as a direct-local caller: the CLI has to sign in, as it does on a real instance. spec.forwarded false (story
 * graph-operations-first-slice #70, ADR graph-operations-first-slice/0070) adds no such header: a request reaches the
 * central check with the headers the CLI sent, from a loopback peer. Absent or true, the header is added as before.
 *
 * Every request the instance receives is appended to spec.recordFile as one JSON line:
 *   { method, path, url, headers: { cookie, authorization, 'user-agent', 'content-type', accept }, body }
 *
 * A second loopback port takes the suite's own controls, which the CLI never sees:
 *   POST /forget          drop every session, as an instance does when its sign-ins expire or its store is lost
 *   POST /forget-always   ?on=1|0: drop every session before each call under /api/tapestry/, so a sign-in completes
 *                         but never sticks
 *   GET  /runs            how many times each fixture operation ran (globalThis.__opsRuns)
 *   POST /hide            ?op=<group name>&on=1|0: leave that operation out of GET /api/tapestry/operations, or put it
 *                         back, as an instance whose list changes while a client stays connected (mcp-server #1)
 *
 * spec.mode 'html' answers every request with an HTML page, and 'redirect' with a 302 to spec.redirectTo: stand-ins
 * for something that isn't a Tapestry instance.
 *
 * When both ports listen it prints `externalCliServer-ready { port, control }` on stdout, and keeps running until killed. The
 * parent sets BRAINSTORM_CONF_PATH (the owner, and dead Neo4j and Redis endpoints) and TAPESTRY_SETTINGS_PATH (the
 * admin list), as test/operations.test.js does. Nothing here reaches a live instance.
 */

const fs = require('fs');
const http = require('http');
const path = require('path');

const SPEC = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (!SPEC) { process.stderr.write('usage: node test/helpers/externalCliServer.js <spec.json>\n'); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(SPEC, 'utf8'));
const ROOT = path.resolve(spec.root || path.join(__dirname, '..', '..'));
const fromRoot = (name) => require(require.resolve(name, { paths: [ROOT] }));
// Story graph-operations-first-slice #34: the assistant's key, before anything loads the module that answers it.
if (Object.prototype.hasOwnProperty.call(spec, 'assistantKeys')) require(path.join(__dirname, 'assistantKeysFake.js')).install({ root: ROOT, keys: spec.assistantKeys });

function record(req) {
  if (!spec.recordFile) return;
  const h = req.headers || {};
  const line = {
    method: req.method,
    path: req.path,
    url: req.originalUrl,
    headers: { cookie: h.cookie || null, authorization: h.authorization || null, 'user-agent': h['user-agent'] || null, 'content-type': h['content-type'] || null, accept: h.accept || null },
    body: req.body === undefined ? null : req.body,
  };
  fs.appendFileSync(spec.recordFile, `${JSON.stringify(line)}\n`);
}

let forgetAlways = false;
let deploySafetyState = null;
const hidden = new Set();

async function main() {
  const express = fromRoot('express');
  const session = fromRoot('express-session');
  const app = express();
  const store = new session.MemoryStore();

  if (spec.mode === 'html' || spec.mode === 'redirect') {
    app.use(express.json({ limit: '1mb', strict: false }));
    app.use((req, res) => {
      record(req);
      if (spec.mode === 'redirect') return res.redirect(302, spec.redirectTo);
      return res.status(200).type('html').send('<!doctype html><html><body>Not a Tapestry instance</body></html>');
    });
  } else {
    const { authMiddleware, handleAuthVerifyUser, handleAuthLoginUser, handleAuthLogout } = require(path.join(ROOT, 'src/middleware/auth.js'));
    const { registerOperationRoutes } = require(path.join(ROOT, 'src/operations/http.js'));
    app.use(express.json({ limit: '1mb', strict: false }));
    app.use((req, res, next) => { record(req); next(); });
    // Every request arrives as nginx forwards it, so the central check never trusts it as direct-local; unless
    // spec.forwarded is false, when it arrives as the CLI sent it (story graph-operations-first-slice #70).
    if (spec.forwarded !== false) app.use((req, res, next) => { req.headers['x-forwarded-for'] = '203.0.113.7'; next(); });
    // forget-always drops the sessions before each operation call only, so a sign-in itself still completes.
    app.use((req, res, next) => (forgetAlways && req.path.startsWith('/api/tapestry/') ? store.clear(() => next()) : next()));
    app.use(session({ store, secret: 'external-cli-suite', resave: false, saveUninitialized: false, cookie: { secure: false } }));
    app.use(authMiddleware);
    app.post('/api/auth/verify-user', handleAuthVerifyUser);
    app.post('/api/auth/login-user', handleAuthLoginUser);
    app.post('/api/auth/logout', handleAuthLogout);
    app.get('/api/deploy-safety/status', (_req, res) => {
      if (deploySafetyState && deploySafetyState.raw !== undefined) {
        return res.status(deploySafetyState.status || 500).type(deploySafetyState.contentType || 'text/plain').send(deploySafetyState.raw);
      }
      if (deploySafetyState && deploySafetyState.body !== undefined) {
        return res.status(deploySafetyState.status || 200).json(deploySafetyState.body);
      }
      return res.json({
        success: true,
        safeToDeploy: true,
        verdict: 'safe',
        reasons: [],
        firmware: { installCount: 0, installs: [] },
      });
    });
    // spec.graphFakeState (story graph-operations-foundation #4, ADR graph-operations-foundation/0004 Decision 9): the
    // graph operations read and write the graph kept in that file, through test/helpers/graphFake.js.
    let graphFakeHandle = null;
    if (spec.graphFakeState) {
      const seamFile = path.join(ROOT, 'src/operations/graph.js');
      if (!fs.existsSync(seamFile)) throw new Error('src/operations/graph.js does not exist yet (ADR graph-operations-foundation/0004 Decision 9)');
      const seam = require(seamFile);
      const fakeFile = spec.graphFakeEngine === 'cypher' ? 'cypherGraphFake.js' : 'graphFake.js';
      // Story graph-operations-first-slice #110 (ADR 0110 Decision 11): the installed-firmware list, as
      // test/helpers/operationsHarness.js adds it, so a graph the kernel's headers are in isn't unlisted.
      // spec.firmwareList false adds none; an object adds its nodes and relationships.
      const ta = require(path.join(ROOT, 'src/utils/assistantKeys.js')).getOwnerAssistantPubkey() || null;
      if (ta) require(path.join(__dirname, 'installedFirmwareGraph.js')).addDefaultList(require(path.join(__dirname, fakeFile)), spec.graphFakeState, { ta, given: spec.firmwareList });
      const fake = require(path.join(__dirname, fakeFile)).fakeGraph(
        spec.graphFakeState,
        spec.graphFakeMemory ? { memory: true, log: false } : undefined,
      );
      graphFakeHandle = fake;
      for (const k of ['writeTransaction', 'read']) seam[k] = fake[k];
    }
    // Story graph-operations-first-slice #93 (ADR 0093 Decision 5): the reader's load, kept out of the fake's log.
    if (fs.existsSync(path.join(ROOT, 'src/lib/installedFirmware.js'))) {
      const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
      const real = reader.ensure;
      const fake = spec.graphFakeState ? require(path.join(__dirname, spec.graphFakeEngine === 'cypher' ? 'cypherGraphFake.js' : 'graphFake.js')) : null;
      const rows = (cypher, params) => {
        if (!fake) return [];
        const st = graphFakeHandle && typeof graphFakeHandle.currentState === 'function'
          ? graphFakeHandle.currentState()
          : fake.readState(spec.graphFakeState);
        return fake.exec(st, cypher, params || {}, { write: false }).rows;
      };
      // Story graph-operations-first-slice #111 (ADR 0111 Decision 9): firmware 1.0.0's rulebook when the graph holds
      // none, as the operations harness answers it; spec.rulebook 'graph' answers the graph's rows alone.
      const quiet = async (cypher, params) => {
        const got = rows(cypher, params);
        const handle = params && typeof params.handle === 'string' ? params.handle : '';
        if (spec.rulebook === 'graph' || got.length || !/^39998:[^:]+:graph-rule$/.test(handle)) return got;
        return require(path.join(__dirname, 'installedFirmwareGraph.js')).rulebookRows(handle.split(':')[1]);
      };
      // spec.readerClock 'still': the reader's clock stands at the moment the server started, so its snapshot never
      // grows old by itself, however long a command run beside it takes.
      const still = spec.readerClock === 'still' ? { now: Date.now() } : {};
      reader.ensure = (read, opts) => real(quiet, { ...opts, ...still });
    }
    // Story graph-operations-first-slice #32: the fake relays and DNS, before the catalog loads.
    if (spec.relayFake) require(path.join(__dirname, 'relayFake.js')).install({ root: ROOT, file: spec.relayFake });
    // Story graph-operations-first-slice #37 (ADR 0037 Decision 1): lifecycle's system (the lock's check that the
    // graph answers) over test/helpers/lifecycleFakes.js's fake, kept in spec.lifecycleFakeState, as the operations
    // harness installs it for a scenario's lifecycleFake.
    if (spec.lifecycleFakeState) {
      const sys = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_system.js'));
      const fake = require(path.join(__dirname, 'lifecycleFakes.js')).fakeSystem(spec.lifecycleFakeState);
      for (const k of Object.keys(fake)) sys[k] = fake[k];
    }
    // Story graph-operations-first-slice #34: export nostr's fake strfry import, before the catalog loads.
    if (spec.strfry) require(path.join(__dirname, 'relayFake.js')).installStrfry({ root: ROOT, file: spec.strfry });
    // Story dlist-watchlist #4: graph adopt's rank reads, before the catalog loads.
    if (spec.rankFake) require(path.join(__dirname, 'rankFake.js')).install({ root: ROOT, file: spec.rankFake });
    // POST /hide on the control port: the list as the real handler answers it, less the hidden operations.
    app.get('/api/tapestry/operations', (req, res, next) => {
      if (!hidden.size) return next();
      const send = res.json.bind(res);
      res.json = (body) => {
        const ops = body && body.data && Array.isArray(body.data.operations) ? body.data.operations : null;
        return send(ops ? { ...body, data: { ...body.data, operations: ops.filter((o) => !hidden.has(`${o.group} ${o.name}`)) } } : body);
      };
      return next();
    });
    registerOperationRoutes(app, { dir: spec.catalogDir });
  }

  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });

  const control = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://control');
    const done = (body) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.method === 'POST' && url.pathname === '/forget') return store.clear(() => done({ forgotten: true }));
    if (req.method === 'POST' && url.pathname === '/forget-always') { forgetAlways = url.searchParams.get('on') === '1'; return done({ forgetAlways }); }
    if (req.method === 'GET' && url.pathname === '/runs') return done(globalThis.__opsRuns || {});
    if (req.method === 'POST' && url.pathname === '/hide') {
      const op = url.searchParams.get('op') || '';
      if (url.searchParams.get('on') === '1') hidden.add(op); else hidden.delete(op);
      return done({ hidden: [...hidden] });
    }
    if (req.method === 'POST' && url.pathname === '/deploy-safety') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        try { deploySafetyState = body ? JSON.parse(body) : null; } catch { deploySafetyState = null; }
        done({ deploySafetyState });
      });
      return;
    }
    res.writeHead(404); return res.end();
  });
  await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));

  // Prefixed, because the modules above may log to stdout too.
  process.stdout.write(`externalCliServer-ready ${JSON.stringify({ port: server.address().port, control: control.address().port })}\n`);
}

main().catch((err) => {
  process.stderr.write(`externalCliServer: ${(err && err.stack) || err}\n`);
  process.exit(1);
});
