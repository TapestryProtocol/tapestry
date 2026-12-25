'use strict';
/**
 * The child process of test/operations/older-routes-read-graph.test.js (story graph-operations-first-slice #112): it
 * registers the older routes for real (the audit, normalize and adoption routes, and the class-thread pull) on a
 * stand-in app, with src/lib/neo4j-driver's runCypher answered by the cypher engine over a state file
 * (test/helpers/cypherGraphFake.js), and runs the steps it is given. A child of its own, so the stand-ins it puts in
 * require.cache never reach another suite, and the installed-firmware reader's snapshot starts empty.
 * src/firmware/install.js gets no stand-in: a route that loads it, loads the real one.
 *
 * argv[2]: a spec file, JSON { stateFile, steps, failReads, noAssistant, lmdb, answers, fetch, strfry }
 *   steps        in order, each one of:
 *                  { call: '<METHOD> <path as registered>', body, query, params, req }: every middleware the routes
 *                  registered with app.use whose prefix starts the path, in registration order, then the handlers;
 *                  req adds fields to the request, such as { localTrusted: true }
 *                  { setState: <file> }: the graph fake answers from that state from here on
 *                  { invalidate: true }: calls the reader's invalidate()
 *   answers      [{ match, rows }]: a read whose text contains match is answered with rows, before the fake is asked;
 *                [{ match, throws }]: such a read throws new Error(throws)
 *   fetch        [{ match, json }]: a fetch whose URL contains match resolves to a response whose json() answers json;
 *                any other answers { success: true, events: [] }. Every URL is recorded
 *   failReads    every runCypher call throws new Error('bolt://localhost secret detail')
 *   noAssistant  from the first step on, getOwnerAssistantPubkey answers null and getOwnerAssistantKeys rejects. The
 *                registration loads the assistant's key, as the server's start does, so the key is there while the
 *                routes register: the instance has lost it since
 *   lmdb         [[key, value]]: entries of the in-memory store
 *   strfry       [event]: the relay's events. spawn('strfry', ['scan', filter]) writes those the filter matches (kinds,
 *                authors, ids, and #<letter> tag filters), one JSON line each, and closes with 0
 *
 * The stand-ins, put in require.cache before any route file loads:
 *   src/lib/neo4j-driver     runCypher records { text, params } in the step's reads, or in loadReads when the statement
 *                            is one of the installed-firmware reader's loads, then answers from answers, else from the
 *                            engine over the state; a read the engine can't run answers no rows and is listed in
 *                            unread; writeCypher records { text, params } in writes and answers no rows
 *   src/utils/assistantKeys  the assistant whose private key is '11' × 32, its public key derived by nostr-tools
 *   src/lib/tapestry-store   in memory
 *   child_process            exec('strfry import') records each event written to it in published; spawn('strfry scan')
 *                            answers from strfry; every other launcher throws
 * Before any route file loads, the reader's relName is wrapped to count its calls.
 *
 * stdout: one line `RESULT:<json>`: { loadErrors, relNameCallsAtLoad, registrations: [{ by, kind, path }],
 *   results: [{ status, body, reads, loadReads, writes, published, fetched, unread, logged }], error? }. status is 200
 *   when the handler set none; logged holds the console.warn and console.error lines of the step.
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');
const childProcess = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const PRIVKEY = '11'.repeat(32);

function stubModule(file, exportsObj) {
  const resolved = require.resolve(file);
  const m = new Module(resolved, module);
  m.filename = resolved;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[resolved] = m;
}

/**
 * Whether a statement is one of the installed-firmware reader's loads (src/lib/installedFirmware.js): F1 and F2, story
 * 111's F3 (the rulebook) and story 110's F4 (a kernel header, read only when there is no list), or its read of the
 * list's stamp (ADR graph-operations-first-slice/0080, Amendment 1).
 */
const isLoadRead = (text) => /RETURN e\.uuid AS address, e\.pubkey AS author, t\.value AS json/.test(text)
  || /RETURN e\.uuid AS address, e\.pubkey AS author, e\.name AS name, t\.value AS json/.test(text)
  || /RETURN t\.value AS json, n\.installed AS installed/.test(text)
  || /\)\s+RETURN n\.installed AS installed\s*$/.test(text)
  || /WHERE h\.uuid IN \$uuids RETURN h\.uuid AS uuid LIMIT 1/.test(text);

async function main() {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const real = { warn: console.warn, error: console.error };
  let logged = [];
  console.log = () => {};
  console.info = () => {};
  console.debug = () => {};
  console.warn = (...a) => { logged.push(a.map(String).join(' ')); };
  console.error = (...a) => { logged.push(a.map((x) => (x && x.message ? `${x.message}` : String(x))).join(' ')); };

  // ── the step's record ──
  let rec = null;
  const fresh = () => ({ reads: [], loadReads: [], writes: [], published: [], fetched: [], unread: [] });
  rec = fresh();

  // ── the driver ──
  const CG = require('./cypherGraphFake');
  let fake = CG.fakeGraph(spec.stateFile);
  const answers = Array.isArray(spec.answers) ? spec.answers : [];
  const runCypher = async (text, params) => {
    const q = String(text);
    const entry = { text: q, params: params || {} };
    (isLoadRead(q) ? rec.loadReads : rec.reads).push(entry);
    if (spec.failReads) throw new Error('bolt://localhost secret detail');
    const a = answers.find((x) => q.includes(x.match));
    if (a && a.throws) throw new Error(a.throws);
    if (a) return JSON.parse(JSON.stringify(a.rows));
    try {
      return await fake.read(q, params || {});
    } catch (err) {
      rec.unread.push({ text: q, error: String((err && err.message) || err) });
      return [];
    }
  };
  const writeCypher = async (text, params) => { rec.writes.push({ text: String(text), params: params || {} }); return []; };
  stubModule(path.join(ROOT, 'src/lib/neo4j-driver'), {
    runCypher,
    writeCypher,
    streamCypher: async (q, p, on) => { for (const r of await runCypher(q, p)) on(r); },
    explainCypher: async () => [],
    getDriver: () => { throw new Error('the stand-in driver has no driver (test/helpers/olderRoutesChild.js)'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });

  // ── the assistant ──
  const nt = require('nostr-tools');
  const TA = nt.getPublicKey(Uint8Array.from(Buffer.from(PRIVKEY, 'hex')));
  const keys = { gone: false };
  const keyPair = () => (keys.gone ? Promise.reject(new Error('the stand-in assistant has no key')) : Promise.resolve({ privkey: PRIVKEY, pubkey: TA }));
  stubModule(path.join(ROOT, 'src/utils/assistantKeys'), {
    getOwnerAssistantPubkey: () => (keys.gone ? null : TA),
    getOwnerAssistantKeys: keyPair,
    getAssistantKeys: keyPair,
    getAuthoringKeys: keyPair,
    getOwnAssistantKeys: keyPair,
    getAssistantPubkeyFor: () => (keys.gone ? null : TA),
    getOwnAssistantPubkeyFor: async () => (keys.gone ? null : TA),
    listInstanceAssistants: async () => [],
    countInstanceCustomers: async () => 0,
    isInstanceOwner: () => false,
    hasAskedForOwnAssistant: async () => false,
    isOwnKeySlotUnreadable: async () => false,
    askForOwnAssistant: async () => { throw new Error('the stand-in assistant asks for nothing'); },
    OWNER_ASSISTANT_ROLE: 'owner',
  });

  // ── the store ──
  const cache = new Map();
  for (const [k, v] of Array.isArray(spec.lmdb) ? spec.lmdb : []) cache.set(k, { updatedAt: 1700000000, data: v });
  stubModule(path.join(ROOT, 'src/lib/tapestry-store'), {
    get: (key) => cache.get(key) || null,
    put: async (key, data) => { const e = { updatedAt: 1700000000, data }; cache.set(key, e); return e; },
    remove: async (key) => { cache.delete(key); },
    stats: () => ({ entries: cache.size }),
    listKeys: () => [...cache.keys()],
    close: async () => {},
    getDb: () => null,
  });

  // ── the launchers ──
  for (const name of ['spawnSync', 'execFile', 'execFileSync', 'execSync', 'fork']) {
    childProcess[name] = () => { throw new Error(`child_process.${name} is refused by the test`); };
  }
  const relay = Array.isArray(spec.strfry) ? spec.strfry : [];
  const matches = (f, ev) => Object.entries(f).every(([k, v]) => {
    if (k === 'kinds') return v.includes(ev.kind);
    if (k === 'authors') return v.includes(ev.pubkey);
    if (k === 'ids') return v.includes(ev.id);
    if (k.startsWith('#')) return (ev.tags || []).some((t) => t[0] === k.slice(1) && v.includes(t[1]));
    return true;
  });
  childProcess.spawn = (cmd, args) => {
    if (cmd !== 'strfry' || !Array.isArray(args) || args[0] !== 'scan') throw new Error(`child_process.spawn(${cmd}) is refused by the test`);
    const { EventEmitter } = require('events');
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    child.stderr.setEncoding = () => {};
    const filter = JSON.parse(args[1]);
    setImmediate(() => {
      const text = relay.filter((ev) => matches(filter, ev)).map((ev) => JSON.stringify(ev)).join('\n');
      if (text) child.stdout.emit('data', `${text}\n`);
      child.emit('close', 0);
    });
    return child;
  };
  childProcess.exec = (cmd, opts, cb) => {
    const done = typeof opts === 'function' ? opts : cb;
    if (!/^strfry import\b/.test(String(cmd))) throw new Error(`child_process.exec(${cmd}) is refused by the test`);
    let text = '';
    return {
      stdin: {
        on() { return this; }, // the caller drops a failed write's 'error'; this stand-in never fails one
        write: (s) => { text += String(s); return true; },
        end: () => {
          for (const line of text.split('\n').filter(Boolean)) rec.published.push(JSON.parse(line));
          setImmediate(() => { if (done) done(null, '', ''); });
        },
      },
      on: () => {},
    };
  };

  // ── the network ──
  const fetches = Array.isArray(spec.fetch) ? spec.fetch : [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    rec.fetched.push(u);
    const f = fetches.find((x) => u.includes(x.match));
    const json = f ? f.json : { success: true, events: [] };
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(json)), text: async () => JSON.stringify(json) };
  };

  // ── the reader, its relName counted ──
  const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  let relNameCalls = 0;
  const relName0 = reader.relName;
  reader.relName = (...a) => { relNameCalls++; return relName0(...a); };

  // ── the registrations ──
  const registrations = [];
  const uses = [];
  const routes = new Map();
  let by = null;
  const app = {
    use: (p, ...fns) => {
      if (typeof p === 'function') { fns = [p, ...fns]; p = '/'; }
      registrations.push({ by, kind: 'use', path: p });
      uses.push({ path: p, fns });
    },
    get: (p, ...fns) => { registrations.push({ by, kind: 'get', path: p }); routes.set(`GET ${p}`, fns); },
    post: (p, ...fns) => { registrations.push({ by, kind: 'post', path: p }); routes.set(`POST ${p}`, fns); },
    put: (p, ...fns) => { registrations.push({ by, kind: 'put', path: p }); routes.set(`PUT ${p}`, fns); },
    delete: (p, ...fns) => { registrations.push({ by, kind: 'delete', path: p }); routes.set(`DELETE ${p}`, fns); },
    patch: (p, ...fns) => { registrations.push({ by, kind: 'patch', path: p }); routes.set(`PATCH ${p}`, fns); },
  };
  const loadErrors = [];
  const register = async (name, fn) => {
    by = name;
    try { await fn(); } catch (err) { loadErrors.push(`${name}: ${String((err && err.message) || err)}`); }
    by = null;
  };
  await register('registerAuditRoutes', () => require(path.join(ROOT, 'src/api/audit')).registerAuditRoutes(app));
  await register('registerNormalizeRoutes', () => require(path.join(ROOT, 'src/api/normalize')).registerNormalizeRoutes(app));
  await register('registerAdoptionRoutes', () => require(path.join(ROOT, 'src/api/adoption/index.js')).registerAdoptionRoutes(app));
  await register('handlePullCommunityClassThread', () => {
    const { handlePullCommunityClassThread } = require(path.join(ROOT, 'src/api/concept/pullClassThread.js'));
    app.post('/api/concept/:handle/pull-community-class-thread', handlePullCommunityClassThread);
  });
  const relNameCallsAtLoad = relNameCalls;
  if (spec.noAssistant) keys.gone = true;

  // ── the steps ──
  /** Run fn as Express would: → true when it called next, false when it ended without. */
  const step = (fn, req, res) => new Promise((resolve, reject) => {
    let called = false;
    const next = (err) => { if (called) return; called = true; if (err) reject(err); else resolve(true); };
    let out;
    try { out = fn(req, res, next); } catch (err) { reject(err); return; }
    Promise.resolve(out).then(() => { if (!called) resolve(false); }, reject);
  });

  const results = [];
  for (const s of spec.steps || []) {
    if (s.setState) { fake = CG.fakeGraph(s.setState); continue; }
    if (s.invalidate) { reader.invalidate(); continue; }
    rec = fresh();
    logged = [];
    const [method, routePath] = String(s.call).split(' ');
    const fns = routes.get(`${method} ${routePath}`);
    if (!fns) { results.push({ status: null, body: { error: `no handler registered for ${s.call}` }, ...rec, logged }); continue; }
    const chain = [...uses.filter((u) => u.path === '/' || routePath === u.path || routePath.startsWith(`${u.path}/`)).flatMap((u) => u.fns), ...fns];
    const res = {
      statusCode: null, body: undefined, headersSent: false,
      status(code) { this.statusCode = code; return this; },
      json(o) { this.body = o; this.headersSent = true; return this; },
      send(x) { this.body = x; this.headersSent = true; return this; },
      end(x) { if (x !== undefined) this.body = x; this.headersSent = true; return this; },
      setHeader() {}, set() { return this; }, type() { return this; },
    };
    const req = {
      method, path: routePath, url: routePath, originalUrl: routePath,
      params: s.params || {}, query: s.query || {}, body: s.body === undefined ? {} : s.body, headers: {},
      app: { handle: () => {} }, get: () => undefined,
      ...(s.req || {}),
    };
    try {
      for (const fn of chain) { if (!(await step(fn, req, res))) break; }
    } catch (err) {
      logged.push(`the step threw: ${String((err && err.message) || err)}`);
    }
    results.push({
      status: res.statusCode === null ? 200 : res.statusCode,
      body: res.body === undefined ? null : JSON.parse(JSON.stringify(res.body)),
      ...rec,
      logged,
    });
  }
  console.warn = real.warn;
  console.error = real.error;
  return { loadErrors, relNameCallsAtLoad, registrations, results };
}

/** Print the result, then end: a route may leave a timer or a socket open, and a pipe takes large output in parts. */
const finish = (out, code) => process.stdout.write(`RESULT:${JSON.stringify(out)}\n`, () => process.exit(code));
main().then((out) => finish(out, 0), (err) => finish({ error: String((err && err.stack) || err) }, 1));
