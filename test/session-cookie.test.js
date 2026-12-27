'use strict';
/**
 * The setting TAPESTRY_SECURE_COOKIE keeps the session cookie to HTTPS (story security-auth-exposure #33, ADR
 * security-auth-exposure/0014).
 *
 * Stack-free. The real app (test/helpers/builtApp.js) in child processes, asked over HTTP with real sign-ins by keys
 * made for the test. X-Forwarded-Proto says how a request arrived, as a proxy in front would. This file is also run as a
 * child of its own, `node test/session-cookie.test.js <mode> <result.json>`, for what no answer shows: the options the
 * sessions are built from, and the address the app sees. A child opens no connection, and listens on 127.0.0.1 only.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const { startBuiltApp, makePerson, signChallenge, ECHO_API } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const SETTING = 'TAPESTRY_SECURE_COOKIE';
const SECRET = 'session-cookie-test-secret';
const CHECKS = ['/api/auth/verify', '/api/auth/verify-user'];
const HTTPS = { 'X-Forwarded-Proto': 'https' };
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
const REFUSAL = { success: false, code: 'https-required', error: 'This instance keeps its session only over HTTPS.' };

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
const got = (r) => `${r.status} ${r.text.slice(0, 200)} ${show(r.headers['set-cookie'])}`;

const OWNER = makePerson();
const ADMIN = makePerson();
const STRANGER = makePerson();
let on = null;
let off = null;

const post = (app, p, body, headers, cookie) => app.ask({ method: 'POST', path: p, body, headers, cookie });
const signedInAs = async (app, cookie) => (await app.ask({ path: '/api/auth/status', cookie, headers: HTTPS })).json.pubkey;

/** The attributes of the one session cookie an answer sets, sorted, with its date checked and left out. */
function attributes(r) {
  const set = r.headers['set-cookie'] || [];
  assert(set.length === 1 && set[0].startsWith('connect.sid='), `one cookie, named connect.sid; got ${got(r)}`);
  const parts = set[0].split('; ').slice(1);
  const expires = parts.find((p) => p.startsWith('Expires='));
  assert(expires && Math.abs(Date.parse(expires.slice(8)) - Date.now() - DAYS_30) < 60000, `it lasts 30 days; got ${show(parts)}`);
  return parts.filter((p) => p !== expires).sort();
}

/** Run a program in a temp folder of its own, with the setting as given; → { status, output, result }. */
function program(args, value) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'session-cookie-'));
  try {
    const data = path.join(dir, 'data');
    const conf = path.join(dir, 'brainstorm.conf');
    const out = path.join(dir, 'result.json');
    fs.mkdirSync(path.join(data, 'generated'), { recursive: true });
    fs.writeFileSync(conf, [`export SESSION_SECRET="${SECRET}"`, 'export TASK_QUEUE_ENABLED="false"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="1"', ''].join(NL));
    const env = {
      PATH: process.env.PATH, HOME: dir, TMPDIR: dir, BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: data,
      BRAINSTORM_LOG_DIR: path.join(dir, 'logs'), TAPESTRY_SETTINGS_PATH: path.join(data, 'settings.json'),
      BRAINSTORM_SECURE_STORAGE_ENV: path.join(dir, 'none.env'), TA_PUBKEY: '22'.repeat(32), NEO4J_URI: 'bolt://127.0.0.1:1',
      NEO4J_PASSWORD: 'none', REDIS_HOST: '127.0.0.1', REDIS_PORT: '1', BRAINSTORM_READ_ACCESS: 'public',
      ...(value === undefined ? {} : { [SETTING]: value }),
    };
    const r = spawnSync(process.execPath, args(out, dir), { cwd: ROOT, env, encoding: 'utf8', timeout: 60000 });
    return { status: r.status, output: `${r.stdout}${r.stderr}`, result: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** This file as a child, in a mode of its own; → what it reported. */
function child(mode, value) {
  const r = program((out) => [__filename, mode, out], value);
  assert(r.status === 0 && r.result, `the ${mode} child ends well; got exit ${r.status}: ${r.output.slice(-600)}`);
  return r.result;
}

/** What the options are for a server that ends TLS itself, or not, with the setting as given. */
const optionsWith = (secure, more = {}) => ({
  store: 'the store given', secret: SECRET, resave: false, saveUninitialized: false, ...more,
  cookie: { secure, maxAge: DAYS_30, sameSite: 'lax' },
});
const sorted = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o);
const same = (a, b) => show(sorted(a)) === show(sorted(b));

test('with the setting off the session cookie is what it was', async () => {
  for (const value of [undefined, '', 'off']) {
    const { plain, tls } = child('options', value);
    for (const o of plain.options) assert(same(o, optionsWith(false)), `${show(value)}: the options are ${show(optionsWith(false))}; got ${show(o)}`);
    for (const o of tls.options) assert(same(o, optionsWith(true)), `${show(value)}, USE_HTTPS=true: the same, and Secure; got ${show(o)}`);
  }
  for (const headers of [{}, HTTPS]) {
    const r = await off.signIn(OWNER, { headers });
    for (const a of [r.check, r.login]) assert(show(attributes(a)) === show(['HttpOnly', 'Path=/', 'SameSite=Lax']), `${show(headers)}: the cookie of before; got ${got(a)}`);
    assert(await signedInAs(off, r.cookie) === OWNER.pubkey, `${show(headers)}: the sign-in holds`);
  }
});

test('with the setting on, a sign-in that arrived over HTTPS gets a cookie marked Secure, HttpOnly and SameSite=Lax, for this host only', async () => {
  // As proxies write it: alone, in capitals, and with a second hop's value after it.
  for (const proto of ['https', 'HTTPS', 'https, http']) {
    for (const [person, routes] of [[OWNER, { check: '/api/auth/verify', login: '/api/auth/login' }], [ADMIN, {}]]) {
      const r = await on.signIn(person, { ...routes, headers: { 'X-Forwarded-Proto': proto } });
      for (const a of [r.check, r.login]) {
        assert(a.status === 200, `${proto}: answered 200; got ${got(a)}`);
        // No Domain among them: the cookie is for this host alone.
        assert(show(attributes(a)) === show(['HttpOnly', 'Path=/', 'SameSite=Lax', 'Secure']), `${proto}: the cookie's attributes; got ${got(a)}`);
      }
      assert(await signedInAs(on, r.cookie) === person.pubkey, `${proto}: the sign-in holds`);
      // The brain is private, so its gate reads the same cookie.
      const read = await on.ask({ path: ECHO_API, cookie: r.cookie, headers: HTTPS });
      assert(read.status === 200 && read.json.signedInAs === person.pubkey, `${proto}: the gate knows the caller; got ${got(read)}`);
    }
  }
});

test('with the setting on, a sign-in that did not arrive over HTTPS is told so, for every key alike, and begins nothing', async () => {
  const shapes = new Set();
  const bodies = { owner: OWNER.pubkey, admin: ADMIN.pubkey, stranger: STRANGER.pubkey, 'not 64 hex': 'abc', 'not a string': [1], none: undefined };
  for (const p of CHECKS) {
    for (const headers of [{}, { 'X-Forwarded-Proto': 'http' }, { 'X-Forwarded-Proto': '' }, { 'X-Forwarded-Proto': 'http, https' }]) {
      for (const [who, pubkey] of Object.entries(bodies)) {
        const r = await post(on, p, { pubkey }, headers);
        assert(r.status === 400 && show(r.json) === show(REFUSAL), `${p}, ${who}, ${show(headers)}: 400 ${show(REFUSAL)}; got ${got(r)}`);
        assert(!('set-cookie' in r.headers), `${p}, ${who}: no cookie; got ${got(r)}`);
        shapes.add(show({ ...r.headers, date: null }));
      }
    }
  }
  assert(shapes.size === 1, `one set of headers for every key; got ${[...shapes].join(NL)}`);

  // A sign-in that has begun over HTTPS keeps its own challenge when a second one is refused.
  for (const p of CHECKS) {
    const begun = await post(on, p, { pubkey: ADMIN.pubkey }, HTTPS);
    const second = await post(on, p, { pubkey: STRANGER.pubkey }, {}, begun.cookie);
    assert(second.status === 400 && show(second.json) === show(REFUSAL), `${p}: the second is refused; got ${got(second)}`);
    const end = await post(on, '/api/auth/login-user', { event: signChallenge(ADMIN, begun.json.challenge) }, HTTPS, begun.cookie);
    assert(end.status === 200 && end.json.success === true && end.json.pubkey === ADMIN.pubkey, `${p}: the first is finished; got ${got(end)}`);
  }

  // Both kinds of 400, judged against the API description: exactly one of its two bodies matches each.
  const doc = require('js-yaml').load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  const Ajv = require('ajv');
  const ajv = new Ajv({ strict: false, validateSchema: false });
  ajv.addSchema(doc, 'api');
  for (const p of CHECKS) {
    const described = ajv.compile({ $ref: `api#/paths/${p.split('/').join('~1')}/post/responses/400/content/application~1json/schema` });
    const missing = await post(on, p, {}, HTTPS);
    assert(missing.status === 400 && described(missing.json) && described(REFUSAL), `${p}: both answers are as described; got ${got(missing)}, ${ajv.errorsText(described.errors)}`);
    assert(!described({ ...REFUSAL, code: 'another' }), `control: ${p}: another code is not as described`);
  }
});

test('with the setting on, a local caller reads and writes as before', async () => {
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    const r = await on.ask({ method, path: ECHO_API, direct: true });
    assert(r.status === 200 && r.json.local === true && r.json.method === method, `${method}: a local caller, with no session; got ${got(r)}`);
    const visitor = await on.ask({ method, path: ECHO_API });
    assert(visitor.status === 401, `control: ${method}: a forwarded request with no session is refused; got ${got(visitor)}`);
  }
  // A sign-in is another matter: it asks for a session, and gets the answer everyone gets.
  for (const p of CHECKS) {
    const r = await on.ask({ method: 'POST', path: p, body: { pubkey: OWNER.pubkey }, direct: true });
    assert(r.status === 400 && show(r.json) === show(REFUSAL) && !('set-cookie' in r.headers), `${p}: ${show(REFUSAL)}; got ${got(r)}`);
  }
});

test('the setting does not change whose address the app sees', () => {
  for (const value of [undefined, 'on']) {
    for (const [what, seen] of Object.entries(child('address', value))) {
      assert(['127.0.0.1', '::ffff:127.0.0.1'].includes(seen.ip) && seen.ip === seen.peer, `${show(value)}, ${what}: the socket's other end; got ${show(seen)}`);
      assert(seen.protocol === 'http' && show(seen.ips) === '[]', `${show(value)}, ${what}: nothing else is read from the proxy's headers; got ${show(seen)}`);
    }
  }
});

// Loaded before bin/control-panel.js: the start ends with exit 7 where it would load the app, so nothing listens.
const STOP_AT_THE_APP = [
  "const Module = require('module');",
  'const load = Module._load;',
  "Module._load = function (request, ...rest) { if (request === '../src/app') process.exit(7); return load.call(this, request, ...rest); };",
].join(NL);

test('a value that is neither on nor off stops the server and is not printed', () => {
  const start = (value) => program((out, dir) => {
    const preload = path.join(dir, 'stop-at-the-app.js');
    fs.writeFileSync(preload, STOP_AT_THE_APP);
    return ['--require', preload, path.join(ROOT, 'bin/control-panel.js')];
  }, value);
  for (const value of ['ON', 'true', '1', 'on ', 'pasted-by-mistake']) {
    const r = start(value);
    const lines = r.output.split(NL).filter((l) => l.includes(SETTING));
    assert(r.status === 1, `${show(value)}: the start ends with exit 1; got ${r.status}: ${r.output.slice(-400)}`);
    assert(show(lines) === show([`${SETTING} must be "on" or "off" (unset means off). The server did not start.`]), `${show(value)}: one line; got ${show(lines)}`);
    if (value === 'pasted-by-mistake') assert(!r.output.includes(value), `the value is not printed; got ${r.output.slice(-400)}`);
  }
  for (const value of [undefined, '', 'on', 'off']) {
    const r = start(value);
    assert(r.status === 7 && !r.output.includes(SETTING), `${show(value)}: the start goes on to the app; got ${r.status}: ${r.output.slice(-400)}`);
    // The lines a start logs once it listens.
    const print = `console.log(JSON.stringify(require(${show(path.join(ROOT, 'src/lib/instance-access.js'))}).bootLines()))`;
    const said = JSON.parse(program(() => ['-e', print], value).output).filter((l) => l.includes(SETTING));
    const want = value === 'on' ? `The session cookie is kept to HTTPS (${SETTING}=on).` : `The session cookie's HTTPS setting is off (${SETTING} is not on).`;
    assert(show(said) === show([want]), `${show(value)}: one line at start says ${show(want)}; got ${show(said)}`);
  }
});

test('the app\'s session and the gate\'s are built from one set of options', () => {
  for (const value of [undefined, 'on']) {
    for (const [what, built] of Object.entries(child('options', value))) {
      assert(built.options.length === 2, `${show(value)}, ${what}: two sessions, the gate's and the app's; got ${built.options.length}`);
      assert(built.oneObject, `${show(value)}, ${what}: both are given the same options; got ${show(built.options)}`);
    }
  }
  const { plain, tls } = child('options', 'on');
  for (const o of [...plain.options, ...tls.options]) assert(same(o, optionsWith(true, { proxy: true })), `on, with USE_HTTPS=true or without: Secure, and the session alone reads the proxy's header; got ${show(o)}`);
});

// ── The child's side ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The options each session of the app is given, for a server that ends TLS itself and one that doesn't. */
async function options() {
  const id = require.resolve('express-session');
  const session = require(id);
  let given = [];
  require.cache[id].exports = Object.assign((o) => { given.push(o); return session(o); }, session);
  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  const out = {};
  for (const [what, parts] of [['plain', {}], ['tls', { useHTTPS: true }]]) {
    given = [];
    const store = new session.MemoryStore();
    // Both sessions are made before the routes are, so the build ends there.
    const ended = new Error('the sessions are built');
    await buildApp({ ...parts, sessionStore: store, beforeRegister: () => { throw ended; } }).catch((err) => { if (err !== ended) throw err; });
    out[what] = {
      oneObject: given.every((o) => o === given[0]),
      options: given.map((o) => ({ ...o, store: o.store === store ? 'the store given' : 'another store' })),
    };
  }
  return out;
}

// The port of the child's own server, once it listens: the one address it may connect to.
let ownPort = null;

/** What the whole app takes for the caller's address, for requests with and without a proxy's headers. */
async function address() {
  const session = require('express-session');
  require(path.join(ROOT, 'src/utils/assistantKeys')).getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
  require(path.join(ROOT, 'src/api/strfry/routerConfig')).initRouter = async () => {};
  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  const app = await buildApp({
    sessionStore: new session.MemoryStore(),
    afterRegister: (a) => a.get('/session-cookie-address', (req, res) => res.json({ ip: req.ip, ips: req.ips, protocol: req.protocol, peer: req.socket.remoteAddress })),
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  ownPort = server.address().port;
  const out = {};
  for (const [what, headers] of [['direct', {}], ['forwarded', { 'X-Forwarded-For': '203.0.113.9', ...HTTPS }], ['two hops', { 'X-Forwarded-For': '203.0.113.9, 198.51.100.7', ...HTTPS }]]) {
    out[what] = await askAddress(headers);
  }
  return out;
}

function askAddress(headers) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: ownPort, path: '/session-cookie-address', headers: { ...headers, Connection: 'close' } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { text += c; });
      res.on('end', () => { try { resolve(JSON.parse(text)); } catch (err) { reject(err); } });
    }).on('error', reject);
  });
}

async function runChild(mode, out) {
  const net = require('net');
  const Module = require('module');
  const CONTAINER_PREFIX = '/usr/local/lib/node_modules/brainstorm/';
  const resolve = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) {
    const ours = typeof request === 'string' && request.startsWith(CONTAINER_PREFIX);
    return resolve.call(this, ours ? path.join(ROOT, request.slice(CONTAINER_PREFIX.length)) : request, ...rest);
  };
  // Every connection is refused but the child's own to its server.
  const connect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    const o = Array.isArray(args[0]) ? args[0][0] : args[0];
    if (ownPort !== null && o && Number(o.port) === ownPort) return connect.apply(this, args);
    process.nextTick(() => this.destroy(Object.assign(new Error('refused by the test'), { code: 'ECONNREFUSED' })));
    return this;
  };
  const result = await { options, address }[mode]();
  fs.writeFileSync(out, JSON.stringify(result));
  process.exit(0);
}

async function run() {
  console.log(`${NL}=== session cookie ===`);
  let pass = 0, fail = 0;
  const failures = [];
  try {
    const conf = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`];
    on = await startBuiltApp({ readAccess: 'private', conf, env: { [SETTING]: 'on' } });
    off = await startBuiltApp({ readAccess: 'private', conf, env: { [SETTING]: 'off' } });
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    for (const app of [on, off]) if (app) await app.stop();
  }
  console.log(`${NL}session cookie: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  const [, , mode, out] = process.argv;
  if (mode) runChild(mode, out).catch((err) => { console.error(err); process.exit(1); });
  else run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
