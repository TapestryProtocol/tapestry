'use strict';
/**
 * The runtime half of test/read-access-sweep.test.js, run as a CHILD PROCESS and never required in-process:
 *
 *   node test/helpers/readAccessSweepChild.js <scenario.json>
 *
 * It builds the real app (buildApp in src/app.js), reads every door from the app itself, listens on 127.0.0.1 on a port
 * the system picks, and asks each door as each caller. It judges nothing: it writes down what it found and what each
 * request answered, and the suite judges.
 *
 * The scenario: { out, people: { owner, admin, stranger }, open }. `out` is where the result goes, `people` holds each
 * person's secret key in hex, made by the suite, and `open` the entries of the open list as [{ method, pattern, samples }].
 * The samples are asked besides the doors' own requests.
 *
 * The result: {
 *   error        why the child gave up, or null
 *   aboveGate    the names of the app's layers that stand above the gate; null when there is no gate
 *   doors        [{ kind: 'route' | 'folder' | 'mount', name, madeUp, meets }]; `madeUp` is false, 'plain', 'under an
 *                open entry' or 'with a taken name', and `meets` holds the indices of the open entries whose paths the door can answer. A route also has `real`, whether it kept its own
 *                handler, and a folder { root, file, sha }: a real file in it and that file's hash, or null for both
 *   unread       what the walk met and couldn't turn into a request, by name
 *   asks         [{ door, method, path, accept, what }]: the requests of one pass. `door` is an index into doors, or null
 *                for a request that belongs to none; `what` says which request of the door it is
 *   passes       [{ mode, caller, forwarded, above, answers }], answers being one per ask, in the same order:
 *                { status, headers, text, size, sha, reached }. `reached` names the route whose marker answered, or null
 *   outside      connections the app tried to open to anything but this server and the dead address the suite names
 *   processes    programs the app tried to start
 *   ms           how long it took
 * }
 *
 * In every route the last handler is replaced by a marker, which answers 200 and names the route. The guards before it
 * stay real. A few routes keep their own handler (REAL). So a request never does what the route does, and a guard that
 * lets a caller through is seen.
 *
 * Some doors are the child's own, which nothing else knows. They are added where a new route would be, by afterRegister.
 * Four are plain: a route under /api/, a page route, a folder and a mounted router. A last pass moves them above the gate.
 * Three stand under the open entry of the web app's code: a route, a folder and a mount. Two have the name of a door the
 * app has already: a second catch-all, which answers one path under that entry, and a second GET /robots.txt.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const crypto = require('crypto');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const SCENARIO = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const CONTAINER_PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const DEAD_PORT = 1; // where the suite points Neo4j and Redis
const FORWARDED = { 'X-Forwarded-For': '203.0.113.9' };
const REACHED = 'x-sweep-reached';
const HTML = 'text/html,application/xhtml+xml';
const ANY = '*/*';
const AT_ONCE = 8;
const ANSWER_MS = 20000;
const EVERY_METHOD = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

// What these answer is part of what the sweep judges, and none of them changes anything for a request without a body.
const REAL = new Set([
  'POST /api/auth/verify', 'POST /api/auth/verify-user', 'POST /api/auth/login', 'POST /api/auth/login-user',
  'GET /api/auth/status', 'GET /api/ready', 'GET /api/read-access/check', 'GET /robots.txt', 'GET *',
]);

const started = Date.now();
const result = { error: null, aboveGate: null, doors: [], unread: [], asks: [], passes: [], outside: [], processes: [], ms: 0 };
function finish(error) {
  result.error = error ? String((error && error.stack) || error) : null;
  result.ms = Date.now() - started;
  fs.writeFileSync(SCENARIO.out, JSON.stringify(result));
  process.exit(error ? 1 : 0);
}
process.on('uncaughtException', finish);
process.on('unhandledRejection', finish);

for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};
process.chdir(ROOT);

// ── Kept from the outside world ───────────────────────────────────────────────────────────────────────────────────────

let ownPort = null;
const realConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const o = Array.isArray(args[0]) ? args[0][0] : args[0];
  const port = Number(o && typeof o === 'object' ? o.port : o);
  if (ownPort !== null && port === ownPort) return realConnect.apply(this, args);
  if (port !== DEAD_PORT) result.outside.push(o && typeof o === 'object' ? `${o.host || o.path}:${o.port || ''}` : String(o));
  process.nextTick(() => this.destroy(Object.assign(new Error('refused by the test'), { code: 'ECONNREFUSED' })));
  return this;
};

const childProcess = require('child_process');
for (const fn of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
  childProcess[fn] = (program, args) => {
    result.processes.push(`${fn} ${[program, ...(Array.isArray(args) ? args : [])].join(' ').slice(0, 200)}`);
    throw new Error('refused by the test');
  };
}

// ── The stand-ins of test/helpers/routeWalk.js ────────────────────────────────────────────────────────────────────────

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(CONTAINER_PREFIX)) request = path.join(ROOT, request.slice(CONTAINER_PREFIX.length));
  return origResolve.call(this, request, ...rest);
};
const routerFiles = () => {
  const P = require(path.join(ROOT, 'src/lib/instance-paths'));
  return [P.routerConfigPath(), P.dataPath('router-state.json')];
};
for (const fn of ['writeFileSync', 'writeFile', 'appendFileSync']) {
  const real = fs[fn];
  fs[fn] = function (p, ...rest) {
    if (!routerFiles().includes(String(p))) return real.call(fs, p, ...rest);
    const cb = rest.find((x) => typeof x === 'function');
    if (cb) process.nextTick(cb, null);
    return undefined;
  };
}
require(path.join(ROOT, 'src/utils/assistantKeys')).getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
require(path.join(ROOT, 'src/api/strfry/routerConfig')).initRouter = async () => {};

// Each static folder's root, by the handler that serves it. Wrapped before the app loads.
const express = require('express');
const folders = new Map();
const realStatic = express.static;
express.static = function (root, options) {
  const handler = realStatic(root, options);
  folders.set(handler, path.resolve(root));
  return handler;
};

// ── The made-up doors ─────────────────────────────────────────────────────────────────────────────────────────────────

const MADE_UP = '/sweep-made-up';
const SECOND = '/assets/sweep-second'; // what the second catch-all answers
function addMadeUpDoors(app) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-made-up-'));
  process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'file.txt'), 'a file in a made-up folder');
  const answer = (req, res) => res.json({ madeUp: true });
  const router = express.Router();
  router.get('/inside', answer);
  const added = (add) => { const before = app._router.stack.length; add(); return app._router.stack.slice(before); };
  const plain = added(() => {
    app.get(`/api${MADE_UP}`, answer);
    app.get(`${MADE_UP}-page`, answer);
    app.use(`${MADE_UP}-folder`, express.static(root));
    app.use(`${MADE_UP}-mount`, router);
  });
  const underOpen = added(() => {
    app.get(`/assets${MADE_UP}`, answer);
    app.use('/assets', express.static(root));
    app.use(`/assets${MADE_UP}-mount`, answer);
  });
  const takenName = added(() => {
    app.get('*', (req, res, next) => (req.path === SECOND ? answer(req, res) : next()));
    app.get('/robots.txt', answer);
  });
  return { plain, underOpen, takenName };
}

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

// ── The doors, read from the app ──────────────────────────────────────────────────────────────────────────────────────

const fill = (routePath) => routePath.replace(/:[A-Za-z0-9_]+(\([^)]*\))?\??/g, 'sweep').replace(/\*/g, 'sweep');

/** The path a layer is mounted at, '' for the root. Null when a request made from it would not meet the layer. */
function mountPath(layer) {
  if (layer.regexp.fast_slash) return '';
  const p = layer.regexp.source.replace(/^\^/, '').replace(/\\\/\?\(\?=\\\/\|\$\)$/, '').replace(/\\(.)/g, '$1');
  return p.startsWith('/') && layer.regexp.test(p) ? p : null;
}

/** What is left of a path below `prefix`, as Express hands it to a layer mounted there; null when it isn't below it. */
function below(prefix, p) {
  if (prefix === '') return p;
  if (!p.toLowerCase().startsWith(prefix.toLowerCase())) return null;
  const rest = p.slice(prefix.length);
  return rest === '' ? '/' : rest.startsWith('/') ? rest : null;
}

/** Whether a layer below `prefix` would take a request for this path. */
function takes(layer, prefix, p) {
  const rest = below(prefix, p);
  return rest !== null && layer.regexp.test(rest);
}

/** Every file in a folder and then below it, as paths from it, without the dotfiles that express.static doesn't serve. */
function* filesBelow(root, at = '') {
  let entries = [];
  try { entries = fs.readdirSync(path.join(root, at), { withFileTypes: true }); } catch { return; }
  entries = entries.filter((e) => !e.name.startsWith('.')).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const e of entries) if (e.isFile()) yield path.posix.join(at, e.name);
  for (const e of entries) if (e.isDirectory()) yield* filesBelow(root, path.posix.join(at, e.name));
}

function readDoors(app, madeUpDoors) {
  const { doors, unread, asks } = result;
  const roots = []; // [mount path, root] of each folder met, in the order a request meets them

  const addAsk = (door, method, p, what) => {
    for (const accept of method === 'GET' ? [ANY, HTML] : [ANY]) asks.push({ door, method, path: p, accept, what });
  };
  const addDoor = (door) => doors.push(door) - 1;
  /** The open entries that hold one of a door's own `paths`, or a sample that `answers(path)` says the door would take. */
  const meets = (method, paths, answers = () => false) => SCENARIO.open.flatMap((entry, i) => {
    const asked = method === 'HEAD' ? 'GET' : method;
    if (asked !== null && asked !== entry.method) return [];
    const holds = (p) => (entry.pattern ? new RegExp(entry.pattern).test(p) : entry.samples.includes(p));
    return paths.some(holds) || entry.samples.some(answers) ? [i] : [];
  });

  const addRoute = (layer, prefix, madeUp) => {
    const { route } = layer;
    const paths = Array.isArray(route.path) ? route.path : [route.path];
    for (const registered of paths) {
      const filled = typeof registered === 'string' ? fill(registered === '*' ? '/*' : registered) : null;
      if (filled === null || !layer.regexp.test(filled)) { unread.push(`the route ${prefix}${registered}`); continue; }
      const methods = route.methods._all ? EVERY_METHOD.filter((m) => m !== 'HEAD') : Object.keys(route.methods).map((m) => m.toUpperCase());
      for (const method of methods) {
        const name = `${method} ${prefix}${registered}`;
        const door = addDoor({ kind: 'route', name, madeUp, real: REAL.has(name), meets: meets(method, [prefix + filled], (p) => takes(layer, prefix, p)) });
        addAsk(door, method, prefix + filled, 'as registered');
        if (method === 'GET') addAsk(door, 'HEAD', prefix + filled, 'as HEAD');
        if (method === 'GET' && /^\/api\//.test(prefix + filled) && door % 10 === 0) addAsk(door, method, (prefix + filled).toUpperCase(), 'in capitals');
        if (REAL.has(name)) continue;
        const last = route.stack.filter((l) => l.method === undefined || l.method === method.toLowerCase()).pop();
        last.handle = (req, res) => { res.set(REACHED, name); res.json({ reached: name }); };
      }
    }
  };

  const addFolder = (at, root, madeUp) => {
    const urlOf = (file) => `${at}/${file.split('/').map(encodeURIComponent).join('/')}`;
    const hidden = (file) => roots.some(([p, r]) => p === at && fs.existsSync(path.join(r, file)));
    let file = null;
    for (const f of filesBelow(root)) if (!hidden(f)) { file = f; break; }
    roots.push([at, root]);
    const door = addDoor({ kind: 'folder', name: `${at || '/'} (${path.relative(ROOT, root).startsWith('..') ? path.basename(root) : path.relative(ROOT, root)})`, madeUp, root, file, sha: file && sha256(fs.readFileSync(path.join(root, file))), meets: meets('GET', [...filesBelow(root)].map(urlOf)) });
    if (file !== null) addAsk(door, 'GET', urlOf(file), 'a real file');
    addAsk(door, 'GET', `${at}/sweep-no-such-file.css`, 'a made-up file');
  };

  const walk = (stack, prefix, inMadeUp) => {
    for (const layer of stack) {
      const madeUp = inMadeUp || (madeUpDoors.plain.includes(layer) && 'plain') || (madeUpDoors.underOpen.includes(layer) && 'under an open entry')
        || (madeUpDoors.takenName.includes(layer) && 'with a taken name');
      if (layer.route) { addRoute(layer, prefix, madeUp); continue; }
      const at = mountPath(layer);
      if (at === null) { unread.push(`the mount ${layer.regexp}`); continue; }
      const here = prefix + at;
      if (folders.has(layer.handle)) { addFolder(here, folders.get(layer.handle), madeUp); continue; }
      const nested = Array.isArray(layer.handle.stack);
      // A function at the root is a middleware every request passes. `aboveGate` names those a stranger's request meets.
      if (at !== '') {
        const door = addDoor({ kind: 'mount', name: `${here} (${nested ? 'a router' : layer.name})`, madeUp, meets: meets(null, [here, `${here}/sweep-below`], (p) => takes(layer, prefix, p)) });
        addAsk(door, 'GET', here, 'the mount');
        addAsk(door, 'GET', `${here}/sweep-below`, 'below the mount');
      }
      if (nested) walk(layer.handle.stack, here, madeUp);
    }
  };
  walk(app._router.stack, '', false);

  addAsk(null, 'GET', SECOND, 'the second catch-all');

  // The task queue's pages, which are not mounted here because the queue is off.
  for (const p of ['/admin/queues', '/admin/queues/api/queues']) addAsk(null, 'GET', p, 'the task queue');
  for (const method of EVERY_METHOD) for (const p of ['/sweep-no-such-page', '/api/sweep-no-such-route']) addAsk(null, method, p, 'missing');
  for (const { method, samples } of SCENARIO.open) {
    for (const p of samples) {
      addAsk(null, method, p, 'open');
      if (method === 'GET') addAsk(null, 'HEAD', p, 'open');
    }
  }
}

// ── Asking ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const agent = new http.Agent({ keepAlive: true, maxSockets: AT_ONCE });

function send({ method, path: p, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const sent = body === undefined ? null : JSON.stringify(body);
    const all = { ...headers, ...(sent === null ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(sent) }) };
    const req = http.request({ host: '127.0.0.1', port: ownPort, method, path: p, headers: all, agent }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(chunks) }));
    });
    req.setTimeout(ANSWER_MS, () => req.destroy(new Error(`${method} ${p} gave no answer in ${ANSWER_MS} ms`)));
    req.on('error', reject);
    req.end(sent === null ? undefined : sent);
  });
}

/** Sign in through the real handshake, as a caller from outside. Returns the session's cookie. */
async function signIn(secret) {
  const { getPublicKey } = require('nostr-tools');
  const { signChallenge } = require('./builtApp');
  const sk = Uint8Array.from(Buffer.from(secret, 'hex'));
  const cookieOf = (r) => ((r.headers['set-cookie'] || []).find((c) => c.startsWith('connect.sid=')) || '').split(';')[0];
  const first = await send({ method: 'POST', path: '/api/auth/verify-user', headers: FORWARDED, body: { pubkey: getPublicKey(sk) } });
  const event = signChallenge({ sk }, JSON.parse(first.bytes).challenge);
  const second = await send({ method: 'POST', path: '/api/auth/login-user', headers: { ...FORWARDED, Cookie: cookieOf(first) }, body: { event } });
  const cookie = cookieOf(second);
  if (second.status !== 200 || !cookie) throw new Error(`a sign-in failed: ${second.status} ${second.bytes}`);
  return cookie;
}

async function pass({ mode, caller, cookie, forwarded, above = false }) {
  process.env.BRAINSTORM_READ_ACCESS = mode;
  const answers = new Array(result.asks.length);
  let next = 0;
  const worker = async () => {
    while (next < answers.length) {
      const i = next++;
      const { method, path: p, accept } = result.asks[i];
      const r = await send({ method, path: p, headers: { Accept: accept, ...(forwarded ? FORWARDED : {}), ...(cookie ? { Cookie: cookie } : {}) } });
      const headers = { ...r.headers };
      for (const k of ['date', 'etag', 'connection', 'keep-alive']) delete headers[k];
      answers[i] = {
        status: r.status, headers, size: r.bytes.length, reached: r.headers[REACHED] || null,
        text: r.bytes.length <= 400 ? r.bytes.toString('utf8') : null,
        sha: sha256(r.bytes),
      };
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  result.passes.push({ mode, caller, forwarded, above, answers });
}

(async () => {
  const session = require('express-session');
  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  let madeUp = null;
  const app = await buildApp({ sessionStore: new session.MemoryStore(), afterRegister: (a) => { madeUp = addMadeUpDoors(a); } });

  const { stack } = app._router;
  const gate = stack.findIndex((l) => l.name === 'gate');
  result.aboveGate = gate === -1 ? null : stack.slice(0, gate).map((l) => l.name);
  readDoors(app, madeUp);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  ownPort = server.address().port;

  process.env.BRAINSTORM_READ_ACCESS = 'private';
  const cookies = {};
  for (const [who, secret] of Object.entries(SCENARIO.people)) cookies[who] = await signIn(secret);

  const outsiders = [{ caller: 'a stranger' }, { caller: 'a signed-in stranger', cookie: cookies.stranger }];
  for (const mode of ['private', 'public']) {
    for (const who of outsiders) await pass({ mode, ...who, forwarded: true });
    await pass({ mode, caller: 'an admin', cookie: cookies.admin, forwarded: true });
    await pass({ mode, caller: 'the owner', cookie: cookies.owner, forwarded: true });
    await pass({ mode, caller: 'a local caller', forwarded: false });
  }
  for (const who of outsiders) await pass({ mode: 'private', ...who, forwarded: false });

  // The plain made-up doors again, above everything the app has. Express's own two layers stay first.
  stack.splice(0, stack.length, ...stack.slice(0, 2), ...madeUp.plain, ...stack.slice(2).filter((l) => !madeUp.plain.includes(l)));
  for (const who of outsiders) await pass({ mode: 'private', ...who, forwarded: true, above: true });
  finish(null);
})().catch(finish);
