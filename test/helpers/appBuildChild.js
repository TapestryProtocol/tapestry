'use strict';
/**
 * The runtime half of test/app-build.test.js, run as a CHILD PROCESS and never required in-process:
 *
 *   node test/helpers/appBuildChild.js build <result.json>    builds the real app with src/app.js and asks it things
 *   node test/helpers/appBuildChild.js entry <result.json>    requires bin/control-panel.js and reports what it did
 *
 * The parent points HOME, the conf, the data folder, the settings and the logs at a temp folder. Every connection and
 * every listen is recorded and refused, except the test's own server on 127.0.0.1 with an ephemeral port. The owner
 * assistant's keys and the router's start are stand-ins, as in test/helpers/routeWalk.js.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const [, , MODE, OUT_ARG] = process.argv;
const OUT = path.resolve(OUT_ARG);
const CONTAINER_PREFIX = '/usr/local/lib/node_modules/brainstorm/';

const out = { error: null, connections: [], listens: [] };
const write = () => fs.writeFileSync(OUT, JSON.stringify(out));
const done = (code) => { write(); process.exit(code); };

for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(CONTAINER_PREFIX)) request = path.join(ROOT, request.slice(CONTAINER_PREFIX.length));
  return origResolve.call(this, request, ...rest);
};
process.chdir(ROOT);

let ownServer = null;
const realConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const o = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (ownServer && o && Number(o.port) === ownServer.address().port) return realConnect.apply(this, args);
  out.connections.push(o && typeof o === 'object' ? `${o.host || o.path}:${o.port || ''}` : String(o));
  process.nextTick(() => this.destroy(Object.assign(new Error('refused by the test'), { code: 'ECONNREFUSED' })));
  return this;
};
const realListen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  if (this === ownServer) return realListen.apply(this, args);
  out.listens.push(String(args[0]));
  return this;
};

/** Requiring the entry point: what it loaded, connected to, listened on and left running. */
function entry() {
  const E = require(path.join(ROOT, 'bin/control-panel.js'));
  out.exports = Object.keys(E).filter((k) => typeof E[k] === 'function').sort();
  out.builderLoaded = Object.keys(require.cache).includes(path.join(ROOT, 'src/app.js'));
  out.signalHandlers = process.listenerCount('SIGTERM') + process.listenerCount('SIGINT');
  out.lingered = false;
  // Nothing is left running when the process ends by itself. The timer does not hold it open, so it runs only when
  // something else does.
  setTimeout(() => { out.lingered = true; done(0); }, 3000).unref();
  process.on('exit', write);
}

async function build() {
  const session = require('express-session');
  const signature = require('cookie-signature');
  require(path.join(ROOT, 'src/utils/assistantKeys')).getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
  require(path.join(ROOT, 'src/api/strfry/routerConfig')).initRouter = async () => {};
  const events = out.events = [];
  const api = require(path.join(ROOT, 'src/api'));
  const register = api.register;
  api.register = async (app) => { events.push('register begins'); await register(app); events.push('register ends'); };

  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  const pause = () => new Promise((resolve) => setImmediate(resolve));

  out.withoutStore = [];
  for (const parts of [undefined, {}, { useHTTPS: true }]) {
    out.withoutStore.push(await buildApp(parts).then(() => 'built', (e) => e.message));
  }

  const signals = () => ['SIGTERM', 'SIGINT'].map((s) => process.listenerCount(s)).join();
  const before = signals();
  const store = new session.MemoryStore();
  let reads = 0;
  const get = store.get.bind(store);
  store.get = (...a) => { reads++; return get(...a); };
  const app = await buildApp({
    sessionStore: store,
    beforeRegister: async () => { await pause(); events.push('beforeRegister'); },
    afterRegister: async (a) => {
      await pause();
      events.push('afterRegister');
      a.get('/app-build-made-up-page', (req, res) => res.send('made up'));
      a.get('/app-build-made-up.txt', (req, res) => res.send('made up'));
    },
  });
  out.signalHandlersAdded = signals() !== before;
  // Taken before the test's own server is there.
  out.openedByBuild = { connections: out.connections.slice(), listens: out.listens.slice() };

  ownServer = http.createServer(app);
  await new Promise((resolve) => ownServer.listen(0, '127.0.0.1', resolve));
  const cookie = `connect.sid=${encodeURIComponent(`s:${signature.sign('app-build', process.env.APP_BUILD_SECRET)}`)}`;
  const FORWARDED = { 'X-Forwarded-For': '203.0.113.9' };
  const ask = (p, { method = 'GET', headers = { ...FORWARDED, Cookie: cookie }, body: sent } = {}) => new Promise((resolve, reject) => {
    const readsBefore = reads;
    http.request({ host: '127.0.0.1', port: ownServer.address().port, method, path: p, headers: { ...headers, Connection: 'close' } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'] || '', setsCookie: 'set-cookie' in res.headers, sessionReads: reads - readsBefore, body: body.slice(0, 200) }));
    }).on('error', reject).end(sent);
  });
  out.answers = {};
  for (const p of JSON.parse(process.env.APP_BUILD_PATHS)) out.answers[p] = await ask(p);
  // An owner-only write with no sign-in, forwarded and from a local caller. Its handler refuses this body with a 400 and
  // changes nothing.
  const write = { method: 'PUT', body: '{}' };
  const json = { 'Content-Type': 'application/json', 'Content-Length': 2 };
  out.ownerOnly = {
    forwarded: await ask('/api/publish-policy', { ...write, headers: { ...json, ...FORWARDED } }),
    local: await ask('/api/publish-policy', { ...write, headers: json }),
  };
  done(0);
}

process.on('unhandledRejection', (e) => { out.error = String((e && e.stack) || e); done(1); });
if (MODE === 'entry') entry();
else build().catch((e) => { out.error = String((e && e.stack) || e); done(1); });
