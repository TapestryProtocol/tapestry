'use strict';
/**
 * The runtime half of story security-auth-exposure #14's test (ADR security-auth-exposure/0008 Decision 8). Run as a
 * CHILD PROCESS, never required in-process: `node test/helpers/failureWalkChild.js <scenario.json>`.
 *
 * It loads the real API registration (`register(app)` in src/api/index.js) into a bare Express app, as story 8's
 * walker (test/helpers/routeWalk.js) does and with the same stubs, after replacing child_process with
 * test/helpers/failingChildProcess.js. It serves the app on 127.0.0.1 and sends it requests, and writes what each one
 * answered, what it wrote to stdout and stderr, and which child processes it started, to the scenario's `out` file.
 *
 * The scenario (JSON): {
 *   out         where the result goes
 *   dir         a temp folder the parent made: HOME, the conf, the settings, the logs and the stores go under it
 *   marker      the marker every failing child process carries (failingChildProcess.js)
 *   kind        the failure kind, or null for success
 *   stderr      whether a failing child writes the marker to stderr
 *   rules       failingChildProcess rules, tried before `kind`
 *   people      { SIGNED_IN, OWNER }: each { pubkey, npub, assistant: { privkey, pubkey, npub, nsec } }; the
 *               signed-in person is not the owner, and each has a Tapestry Assistant
 *   eventId     the event id the filled parameters name
 *   walk        true: one request per route whose access resolveRouteAccess gives as public or signed-in, with its
 *               parameters filled (fill() and commonParams() below, then `inputs`). A public route is sent twice,
 *               with no session and as the signed-in person; a signed-in route once, as the signed-in person.
 *   inputs      { 'METHOD /route/path': { path, query, body } }: a route's own parameters, over the common ones
 *   only        [route]: walk only these routes ("METHOD /path" as registered)
 *   control     true: also register GET /api/__failure_walk_control__, which answers err.message of a failed
 *               exec, GET /api/__failure_walk_output_control__, which answers through answerOutput, and
 *               GET /api/__failure_walk_late_control__, which answers at once and logs a failed exec's message 300 ms
 *               later, and GET /api/__failure_walk_chunked_control__, which writes one event in two chunks, a tick
 *               apart, and send each one request as a public route (the walk's own controls)
 *   requests    [{ key, method, path, query, body, as }]: requests to send as well; `as` is 'public', 'signed-in'
 *               or 'owner'
 *   timeoutMs   how long a request may take before what it sent so far is recorded as its answer
 *   settleMs    how long to wait after the last request before each request's output and child processes are
 *               taken (default 1000), so what a handler logs or starts after it has answered is judged with it
 * }
 *
 * The result: { registerError, ms, routes, results: [{ key, route, method, path, access, as, status, contentType, body,
 * timedOut, chunked, complete, output, lateOutput, answeredOutput, calls, otherCalls }], unscoped }, answeredOutput
 * being true when the answer went through answerOutput, `chunked` when the answer was sent in chunks and `complete`
 * when its whole body arrived (the last chunk, or the socket's close for an answer that is not chunked). `output` is
 * everything the request wrote to stdout and stderr (followed through callbacks, promises and timers by an
 * AsyncLocalStorage), taken after the last request and the settle wait; `lateOutput` the part written after its answer
 * arrived. `calls` are the child processes the request started (failingChildProcess.js records), late ones included,
 * and `unscoped` what was written outside any request.
 *
 * Kept from the outside world: every TCP connection but the one to this server is refused, fetch and WebSocket fail
 * at once, and the Neo4j driver is a stand-in whose queries answer no rows. The conf, the settings, the stores and
 * HOME are under the scenario's temp folder.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const tls = require('tls');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const SCENARIO = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const CONTAINER_PREFIX = '/usr/local/lib/node_modules/brainstorm/';

const started = Date.now();
const result = { registerError: null, ms: 0, results: [], unscoped: '' };
let finished = false;
function finish(code) {
  if (finished) return;
  finished = true;
  result.ms = Date.now() - started;
  fs.writeFileSync(SCENARIO.out, JSON.stringify(result));
  process.exit(code);
}

/* ── the stand-in for child_process, before anything else loads ── */
const standIn = require('./failingChildProcess').install({
  marker: SCENARIO.marker,
  kind: SCENARIO.kind || null,
  stderr: SCENARIO.stderr !== false,
  rules: SCENARIO.rules || [],
});
const { context } = standIn;

/* ── stdout and stderr, kept per request ── */
const writeTo = (chunk) => {
  const store = context.getStore();
  const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
  if (store && store.output) store.output.push(text); else result.unscoped += text;
  return true;
};
process.stdout.write = writeTo;
process.stderr.write = writeTo;

/* ── the outside world ── */
let SERVER_PORT = -1;
const refused = (host, port) => {
  const s = new net.Socket();
  process.nextTick(() => s.destroy(Object.assign(new Error(`connect ECONNREFUSED ${host}:${port}`), { code: 'ECONNREFUSED', errno: -61, syscall: 'connect', address: host, port })));
  return s;
};
const target = (args) => {
  const a = args[0];
  if (a && typeof a === 'object') return { host: a.host || a.hostname || 'localhost', port: Number(a.port), path: a.path };
  return { host: typeof args[1] === 'string' ? args[1] : 'localhost', port: Number(a), path: typeof a === 'string' && Number.isNaN(Number(a)) ? a : null };
};
const isOurs = (t) => !t.path && t.port === SERVER_PORT && ['127.0.0.1', 'localhost', '::1'].includes(t.host);
for (const [mod, name] of [[net, 'connect'], [net, 'createConnection'], [tls, 'connect']]) {
  const real = mod[name];
  mod[name] = function guarded(...args) {
    const t = target(args);
    if (isOurs(t)) return real.apply(this, args);
    return refused(t.host, t.port);
  };
}
globalThis.fetch = async (url) => {
  throw Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error(`connect ECONNREFUSED ${String(url).slice(0, 40)}`), { code: 'ECONNREFUSED' }) });
};
class RefusedWebSocket {
  constructor(url) {
    this.url = String(url);
    this.readyState = 3;
    this.listeners = {};
    setImmediate(() => {
      const e = { type: 'error', message: 'refused', error: new Error('refused') };
      if (this.onerror) this.onerror(e);
      for (const f of this.listeners.error || []) f(e);
      const c = { type: 'close', code: 1006, reason: '' };
      if (this.onclose) this.onclose(c);
      for (const f of this.listeners.close || []) f(c);
    });
  }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  on(t, f) { this.addEventListener(t, f); return this; }
  send() {}
  close() {}
}
RefusedWebSocket.CONNECTING = 0; RefusedWebSocket.OPEN = 1; RefusedWebSocket.CLOSING = 2; RefusedWebSocket.CLOSED = 3;
globalThis.WebSocket = RefusedWebSocket;

/* ── the Neo4j driver: queries answer no rows ── */
const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
const emptyResult = () => {
  const r = Promise.resolve({ records: [], summary: { counters: { updates: () => ({}), containsUpdates: () => false }, resultAvailableAfter: 0 } });
  r.subscribe = (o) => { setImmediate(() => o.onCompleted && o.onCompleted({})); };
  r.records = () => [];
  return r;
};
const fakeTx = () => ({ run: emptyResult, commit: async () => {}, rollback: async () => {}, close: async () => {}, isOpen: () => true });
const fakeSession = () => ({
  run: emptyResult,
  executeRead: async (fn) => fn(fakeTx()),
  executeWrite: async (fn) => fn(fakeTx()),
  readTransaction: async (fn) => fn(fakeTx()),
  writeTransaction: async (fn) => fn(fakeTx()),
  beginTransaction: fakeTx,
  lastBookmark: () => [],
  lastBookmarks: () => [],
  close: async () => {},
});
neo4j.driver = () => ({
  session: fakeSession,
  rxSession: fakeSession,
  executeQuery: async () => ({ records: [], summary: {}, keys: [] }),
  verifyConnectivity: async () => ({}),
  getServerInfo: async () => ({ address: 'stand-in', agent: 'stand-in' }),
  supportsMultiDb: async () => true,
  close: async () => {},
});

/* ── the walker's own stubs (test/helpers/routeWalk.js) ── */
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

/* ── who is who ── */
const { SIGNED_IN, OWNER } = SCENARIO.people;

/** Path parameters, filled by name. */
function fillParam(name) {
  const n = name.toLowerCase();
  if (/npub/.test(n)) return SIGNED_IN.npub;
  if (/pubkey|author|owner|viewer|observer|customer|user|ratee|rater|signer|pk$/.test(n)) return SIGNED_IN.pubkey;
  if (/uuid|atag|address|coordinate|naddr|handle|coord|^a$/.test(n)) return `39998:${SIGNED_IN.pubkey}:wf-slug`;
  if (/id$|event|hash|sha/.test(n)) return SCENARIO.eventId;
  if (/kind/.test(n)) return '1';
  if (/slug|dtag|^d$|name|tag|word/.test(n)) return 'wf-slug';
  if (/limit|count|depth|hops|page|n$/.test(n)) return '5';
  return 'wf-x';
}
function fill(routePath) {
  return routePath.replace(/:([A-Za-z0-9_]+)(\([^)]*\))?\??/g, (m, name) => encodeURIComponent(fillParam(name))).replace(/\*/g, 'wf-x');
}

/** The query and body every walked request carries: the parameter names the handlers read, filled. */
function commonParams() {
  const pk = SIGNED_IN.pubkey;
  return {
    pubkey: pk, author: pk, authors: pk, viewerPubkey: pk, observerPubkey: pk, observer: pk, customerPubkey: pk,
    target: pk, targetPubkey: pk, pov: pk, npub: SIGNED_IN.npub, owner: pk, userPubkey: pk,
    tagAuthor: pk, authorPubkey: pk, authoredBy: pk,
    id: SCENARIO.eventId, eventId: SCENARIO.eventId, ids: SCENARIO.eventId, pinEventId: SCENARIO.eventId,
    tagEventId: SCENARIO.eventId, basedOn: SCENARIO.eventId,
    uuid: `39998:${pk}:wf-slug`, aTag: `39998:${pk}:wf-slug`, coord: `39998:${pk}:wf-slug`, coordinate: `39998:${pk}:wf-slug`,
    kind: '1', kinds: '1', limit: '5', slug: 'wf-slug', dTag: 'wf-slug', d: 'wf-slug', tag: 'wf-slug', name: 'wf-slug',
    type: 'pubkey', searchType: 'kind0', service: 'neo4j',
    q: 'wf-search', search: 'wf-search', searchString: 'wf-search', keyword: 'wf-search', term: 'wf-search',
    filter: JSON.stringify({ kinds: [1], limit: 5 }), threshold: '0.5', hops: '2', since: '1700000000', until: '1700000100',
  };
}

/* ── the app ── */
const timer = setTimeout(() => { result.registerError = 'did not finish within 280 s'; finish(1); }, 280000);

(async () => {
  const express = require(path.join(ROOT, 'node_modules/express'));
  const keys = require(path.join(ROOT, 'src/utils/assistantKeys'));
  keys.getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
  // Each person here has a Tapestry Assistant, so a signed-in route gets past "you have no Assistant".
  const assistantOf = (pk) => ([SIGNED_IN, OWNER].find((p) => p.pubkey === pk) || {}).assistant || null;
  keys.getAssistantKeys = async (pk) => assistantOf(pk);
  keys.getAuthoringKeys = async (pk) => assistantOf(pk);
  keys.getAssistantPubkeyFor = async (pk) => (assistantOf(pk) || {}).pubkey || null;
  keys.getOwnAssistantKeys = async (pk) => assistantOf(pk);
  process.env.TA_PUBKEY = process.env.TA_PUBKEY || '22'.repeat(32);
  const router = require(path.join(ROOT, 'src/api/strfry/routerConfig'));
  router.initRouter = async () => {};
  const brainstormConfig = require(path.join(ROOT, 'src/utils/brainstormConfig'));
  if (brainstormConfig && typeof brainstormConfig.get === 'function') {
    const realGet = brainstormConfig.get.bind(brainstormConfig);
    brainstormConfig.get = (name) => (name === 'TASK_QUEUE_ENABLED' ? undefined : realGet(name));
  }
  const { resolveRouteAccess } = require(path.join(ROOT, 'src/middleware/routeAccess.js'));

  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  if (SCENARIO.control) {
    app.get('/api/__failure_walk_output_control__', (req, res) => {
      require(path.join(ROOT, 'src/lib/answer-failure')).answerOutput(res, 'wf-output', { success: true });
    });
    app.get('/api/__failure_walk_chunked_control__', (req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write('event: fa\n');
      setImmediate(() => { res.write('data: {"fa":1}\n\n'); res.end(); });
    });
    app.get('/api/__failure_walk_late_control__', (req, res) => {
      res.json({ success: true });
      setTimeout(() => {
        try {
          require('child_process').exec('wf-late', (err) => { if (err) console.error(`late: ${err.message}`); });
        } catch (e) {
          console.error(`late: ${e.message}`);
        }
      }, 300);
    });
    app.get('/api/__failure_walk_control__', (req, res) => {
      require('child_process').exec('wf-control', (err) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json({ success: true });
      });
    });
  }
  app.use((req, res, next) => {
    const as = req.headers['x-walk-as'] || 'public';
    const who = as === 'owner' ? OWNER : as === 'signed-in' ? SIGNED_IN : null;
    const noop = (cb) => { if (typeof cb === 'function') cb(); };
    req.session = who
      ? { authenticated: true, pubkey: who.pubkey, save: noop, regenerate: noop, destroy: noop, touch: noop, reload: noop }
      : { save: noop, regenerate: noop, destroy: noop, touch: noop, reload: noop };
    const store = context.getStore();
    if (store) { store.reachedHandler = true; }
    next();
  });
  // Every call to answerOutput, by the request it answered: only the owner's side may get a program's output
  // (ADR security-auth-exposure/0008 Decision 5). Patched before the handlers load, since they take it when they do.
  const answerFailureModule = require(path.join(ROOT, 'src/lib/answer-failure'));
  const realAnswerOutput = answerFailureModule.answerOutput;
  answerFailureModule.answerOutput = function answerOutput(...args) {
    const store = context.getStore();
    if (store) store.answeredOutput = true;
    return realAnswerOutput.apply(this, args);
  };
  try {
    await require(path.join(ROOT, 'src/api')).register(app);
  } catch (e) {
    result.registerError = String((e && e.message) || e);
  }
  // A failure that reaches Express's own handler answers a status line only, as under NODE_ENV=production.
  app.use((err, req, res, next) => { void next; res.status(500).end(); });

  const routes = [];
  const walkStack = (stack, prefix) => {
    for (const layer of stack) {
      if (layer.route) {
        const methods = Object.keys(layer.route.methods).filter((m) => layer.route.methods[m] && m !== '_all');
        if (layer.route.methods._all) methods.push('get');
        for (const m of methods) routes.push({ method: m.toUpperCase(), path: prefix + layer.route.path });
      } else if (layer.handle && Array.isArray(layer.handle.stack)) {
        const re = layer.regexp;
        const p = !re || re.fast_slash ? '/' : String(re.source).replace(/^\^/, '').replace(/\\\/\?\(\?=\\\/\|\$\)$/, '').replace(/\\\//g, '/');
        walkStack(layer.handle.stack, p === '/' ? prefix : prefix + p);
      }
    }
  };
  walkStack((app._router && app._router.stack) || [], '');

  const server = http.createServer((req, res) => {
    const key = req.headers['x-walk-key'];
    const store = { scope: key, output: [] };
    stores.set(key, store);
    context.run(store, () => app(req, res));
  });
  const stores = new Map();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  SERVER_PORT = server.address().port;

  /** The data of a chunked body that starts at byte `from`: every whole chunk, and what arrived of the last one. */
  const dechunk = (buf, from) => {
    const parts = [];
    let at = from;
    for (;;) {
      const eol = buf.indexOf('\r\n', at, 'latin1');
      if (eol < 0) break;
      const size = /^[0-9a-f]+/i.exec(buf.toString('latin1', at, eol));
      if (!size) break;
      const n = parseInt(size[0], 16);
      if (n === 0) break;
      parts.push(buf.subarray(eol + 2, Math.min(eol + 2 + n, buf.length)));
      at = eol + 2 + n + 2;
      if (at > buf.length) break;
    }
    return Buffer.concat(parts).toString('utf8');
  };

  // A raw HTTP/1.1 exchange, so an answer Node's own client would refuse to parse (a handler that sets both
  // Transfer-Encoding and Content-Length, say) is still read and judged. The body is everything after the headers,
  // less a chunked answer's size lines.
  const send = (req) => new Promise((resolve) => {
    const query = new URLSearchParams(req.query || {}).toString();
    const bodyText = req.body === undefined ? '' : JSON.stringify(req.body);
    const head = [
      `${req.method} ${req.path}${query ? `?${query}` : ''} HTTP/1.1`, `host: 127.0.0.1:${SERVER_PORT}`, 'connection: close',
      `x-walk-key: ${req.key}`, `x-walk-as: ${req.as || 'public'}`,
      ...(req.body === undefined ? [] : ['content-type: application/json', `content-length: ${Buffer.byteLength(bodyText)}`]),
    ];
    const out = { key: req.key, route: req.route || req.key, method: req.method, path: req.path, access: req.access || null, as: req.as || 'public', status: null, contentType: null, body: '', timedOut: false, chunked: false, complete: false };
    const chunks = [];
    let text = '';
    // Where the next chunk's size line starts once the headers are read; -1 before then, -2 for an answer not chunked.
    let next = -1;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(t);
      const bytes = Buffer.concat(chunks);
      const raw = bytes.toString('utf8');
      const split = raw.indexOf('\r\n\r\n');
      const headers = split < 0 ? raw : raw.slice(0, split);
      const status = /^HTTP\/1\.[01] (\d{3})/.exec(headers);
      out.status = status ? Number(status[1]) : null;
      const type = /\r\ncontent-type:\s*([^\r\n]*)/i.exec(headers);
      out.contentType = type ? type[1] : null;
      // A chunked answer's body is its chunks' data, without the size lines: how Node splits a body into chunks
      // differs between versions, and a client sees the same bytes either way.
      out.body = split < 0 ? '' : (out.chunked ? dechunk(bytes, bytes.indexOf('\r\n\r\n') + 4) : raw.slice(split + 4));
      if (!out.chunked && !out.timedOut && split >= 0) out.complete = true;
      const store = stores.get(req.key);
      out.answeredAt = store ? store.output.length : 0;
      out.answeredOutput = Boolean(store && store.answeredOutput);
      resolve(out);
    };
    const sock = net.connect({ host: '127.0.0.1', port: SERVER_PORT });
    const t = setTimeout(() => { out.timedOut = true; sock.destroy(); end(); }, SCENARIO.timeoutMs || 4000);
    // The answer is whole when the socket closes, or, for a chunked answer, at its last chunk: a handler that sets its
    // own `Connection: keep-alive` (a stream) keeps the socket open after it ends the answer. The chunks are read one by
    // one (a size line, that many bytes, a line end), so data that holds a line of `0` does not end the answer.
    sock.on('data', (d) => {
      chunks.push(d);
      if (next === -2) return;
      text += d.toString('latin1');
      if (next === -1) {
        const split = text.indexOf('\r\n\r\n');
        if (split < 0) return;
        if (!/\r\ntransfer-encoding:\s*chunked/i.test(text.slice(0, split))) { next = -2; return; }
        out.chunked = true;
        next = split + 4;
      }
      for (;;) {
        const eol = text.indexOf('\r\n', next);
        if (eol < 0) return;
        const size = /^[0-9a-f]+/i.exec(text.slice(next, eol));
        if (!size) return;
        const n = parseInt(size[0], 16);
        if (n === 0) {
          const rest = text.slice(eol + 2);
          if (rest.startsWith('\r\n') || rest.includes('\r\n\r\n')) { out.complete = true; end(); sock.destroy(); }
          return;
        }
        if (text.length < eol + 2 + n + 2) return;
        next = eol + 2 + n + 2;
      }
    });
    sock.on('end', end);
    sock.on('close', end);
    sock.on('error', end);
    sock.write(`${head.join('\r\n')}\r\n\r\n${bodyText}`);
  });

  const requests = [];
  if (SCENARIO.walk) {
    const seen = new Set();
    for (const rt of routes) {
      if (!rt.path.startsWith('/api/') && !rt.path.startsWith('/.well-known')) continue;
      const filled = fill(rt.path);
      const access = resolveRouteAccess(rt.method, filled);
      if (access !== 'public' && access !== 'signed-in') continue;
      const route = `${rt.method} ${rt.path}`;
      if (seen.has(route)) continue;
      if (SCENARIO.only && !SCENARIO.only.includes(route)) continue;
      seen.add(route);
      const own = (SCENARIO.inputs || {})[route] || {};
      const params = commonParams();
      const withBody = !['GET', 'HEAD', 'DELETE'].includes(rt.method);
      const query = own.query ? (own.replace ? own.query : { ...params, ...own.query }) : params;
      const body = own.body ? (own.replace ? own.body : { ...params, ...own.body }) : (withBody ? params : undefined);
      for (const as of access === 'public' ? ['public', 'signed-in'] : ['signed-in']) {
        requests.push({ key: `${route} as ${as}`, route, method: rt.method, path: own.path || filled, access, as, query, body });
      }
    }
  }
  if (SCENARIO.control) {
    for (const control of ['__failure_walk_late_control__', '__failure_walk_chunked_control__', '__failure_walk_control__', '__failure_walk_output_control__']) {
      requests.push({ key: `GET /api/${control} as public`, route: `GET /api/${control}`, method: 'GET', path: `/api/${control}`, access: 'public', as: 'public' });
    }
  }
  for (const r of SCENARIO.requests || []) requests.push({ route: r.key, ...r, access: r.as || 'public' });

  // Sequential, so each child process and each line of output belongs to the request that is being handled.
  const allCalls = [];
  for (const r of requests) {
    const answer = await send(r);
    await new Promise((res) => setTimeout(res, 20));
    const calls = standIn.takeCalls();
    allCalls.push(...calls);
    answer.otherCalls = calls.filter((c) => c.scope !== r.key).length;
    result.results.push(answer);
  }
  // What a handler logs or starts after it has answered belongs to it too: wait, then take each request's whole output
  // and every child process it started.
  await new Promise((res) => setTimeout(res, SCENARIO.settleMs === undefined ? 1000 : SCENARIO.settleMs));
  allCalls.push(...standIn.takeCalls());
  for (const answer of result.results) {
    const store = stores.get(answer.key);
    const lines = store ? store.output : [];
    answer.output = lines.join('');
    answer.lateOutput = lines.slice(answer.answeredAt).join('');
    delete answer.answeredAt;
    answer.calls = allCalls.filter((c) => c.scope === answer.key).map((c) => ({ fn: c.fn, command: c.command, file: c.file, args: c.args, shell: c.shell, outcome: c.outcome, from: c.from }));
  }
  result.routes = routes.length;
  clearTimeout(timer);
  server.close();
  finish(0);
})().catch((e) => { result.registerError = `walker failed: ${String((e && e.stack) || e)}`; finish(1); });

process.on('uncaughtException', (e) => { result.unscoped += `uncaught: ${String((e && e.stack) || e)}\n`; });
process.on('unhandledRejection', (e) => { result.unscoped += `unhandled rejection: ${String((e && e.stack) || e)}\n`; });
