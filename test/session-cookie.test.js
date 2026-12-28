'use strict';
/**
 * The setting TAPESTRY_SECURE_COOKIE keeps the session cookie to HTTPS (story security-auth-exposure #33, ADR
 * security-auth-exposure/0014).
 *
 * Stack-free. The real app (test/helpers/builtApp.js) in child processes, asked over HTTP with real sign-ins by keys
 * made for the test. X-Forwarded-Proto says how a request arrived, as a proxy in front would. This file is also run as a
 * child of its own, `node test/session-cookie.test.js <mode> <result.json>`, for what no answer shows: the options the
 * sessions are built from, the address the app sees, and what one session store's sessions are to an app started again
 * with another value, and a server that ends TLS itself. A child listens on 127.0.0.1 and connects to its own server only.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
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
function program(args, value, more = {}) {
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
      ...(value === undefined ? {} : { [SETTING]: value }), ...more,
    };
    const r = spawnSync(process.execPath, args(out, dir), { cwd: ROOT, env, encoding: 'utf8', timeout: 60000 });
    return { status: r.status, output: `${r.stdout}${r.stderr}`, result: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** This file as a child, in a mode of its own; → what it reported. */
function child(mode, value, more) {
  const r = program((out) => [__filename, mode, out], value, more);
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
  for (const proto of ['https', 'HTTPS', 'https, http', 'https , http']) {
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

test('with the setting on, each of the four sign-in routes refuses a request that did not arrive over HTTPS', async () => {
  const doc = require('js-yaml').load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  const Ajv = require('ajv');
  const ajv = new Ajv({ strict: false, validateSchema: false });
  ajv.addSchema(doc, 'api');
  for (const [check, login] of [['/api/auth/verify', '/api/auth/login'], ['/api/auth/verify-user', '/api/auth/login-user']]) {
    const begun = await post(on, check, { pubkey: OWNER.pubkey }, HTTPS);
    const event = signChallenge(OWNER, begun.json.challenge);
    for (const p of [check, login]) {
      const described = ajv.compile({ $ref: `api#/paths/${p.split('/').join('~1')}/post/responses/400/content/application~1json/schema` });
      for (const headers of [{}, { 'X-Forwarded-Proto': 'http' }]) {
        for (const body of [{ pubkey: OWNER.pubkey, event }, { event: 'not an event' }, {}]) {
          const r = await post(on, p, body, headers, begun.cookie);
          assert(r.status === 400 && show(r.json) === show(REFUSAL) && !('set-cookie' in r.headers), `${p}, ${show(headers)}: 400 ${show(REFUSAL)} and no cookie; got ${got(r)}`);
        }
      }
      const other = await post(on, p, {}, HTTPS, begun.cookie);
      assert(other.status === 400 && described(other.json) && described(REFUSAL), `${p}: both 400s are as described; got ${got(other)}, ${ajv.errorsText(described.errors)}`);
    }
    // The refusals spent nothing: the same signed challenge signs the owner in over HTTPS.
    const end = await post(on, login, { event }, HTTPS, begun.cookie);
    assert(end.status === 200 && end.json.success === true && await signedInAs(on, end.cookie) === OWNER.pubkey, `${login}: over HTTPS it still signs in; got ${got(end)}`);
    const out = await post(on, '/api/auth/logout', {}, {}, end.cookie);
    assert(out.status === 200 && await signedInAs(on, end.cookie) === null, `signing out is not refused; got ${got(out)}`);
  }
});

test('with the setting on, a caller who is already signed in is refused too when a sign-in step did not arrive over HTTPS', async () => {
  const { cookie, event } = await on.signIn(OWNER, { headers: HTTPS });
  for (const p of [...CHECKS, '/api/auth/login', '/api/auth/login-user']) {
    for (const headers of [{}, { 'X-Forwarded-Proto': 'http' }]) {
      const r = await post(on, p, { pubkey: OWNER.pubkey, event }, headers, cookie);
      assert(r.status === 400 && show(r.json) === show(REFUSAL) && !('set-cookie' in r.headers), `${p}, ${show(headers)}: 400 ${show(REFUSAL)} and no cookie; got ${got(r)}`);
    }
    assert(await signedInAs(on, cookie) === OWNER.pubkey, `${p}: the caller stays signed in`);
  }
});

test('with the setting on, a server that ends TLS itself gives a Secure cookie and refuses nothing', () => {
  for (const value of ['on', undefined]) {
    for (const [what, r] of Object.entries(child('endsTls', value, { BRAINSTORM_READ_ACCESS: 'private' }))) {
      assert(r.encrypted === true, `control: ${what}: the request came over TLS; got ${show(r)}`);
      assert(r.signIn.check === 200 && r.signIn.login === 200 && r.signIn.secure, `${show(value)}, ${what}: both steps are answered 200, each with a Secure cookie; got ${show(r.signIn)}`);
      assert(same(r.asked, SIGNED_IN), `${show(value)}, ${what}: the sign-in holds; got ${show(r.asked)}`);
    }
  }
});

test('the setting does not change which caller counts as local', async () => {
  const PEER = '127.0.0.1';
  for (const [app, value] of [[on, 'on'], [off, 'off']]) {
    for (const headers of [{}, HTTPS, { 'X-Forwarded-Proto': 'http' }]) {
      const r = await app.ask({ path: ECHO_API, direct: true, headers });
      assert(r.status === 200 && r.json.local === true, `${value}, ${show(headers)}: asked on the machine itself, local; got ${got(r)}`);
    }
    for (const headers of [{ 'X-Forwarded-For': PEER, ...HTTPS }, { 'X-Real-IP': PEER, ...HTTPS }]) {
      const r = await app.ask({ path: ECHO_API, direct: true, headers });
      assert(r.status === 401, `${value}, ${show(headers)}: passed on by a proxy, not local; got ${got(r)}`);
    }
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
  for (const p of [...CHECKS, '/api/auth/login', '/api/auth/login-user']) {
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

// What a session is to an app started again: one child tells the whole story, and three tests read it.
let told = null;
const story = () => { told = told || child('restarts', undefined, { BRAINSTORM_READ_ACCESS: 'private' }); return told; };
const SIGNED_IN = { status: 'the owner', check: 204, data: 200, cookie: null };
const SIGNED_OUT = { status: null, check: 401, data: 401, cookie: null };

test('with the setting on, a session made without it is signed out, and a new sign-in works', () => {
  const { madeOff, turnedOn } = story();
  assert(same(madeOff.asked, SIGNED_IN), `control: with the setting off, it is signed in; got ${show(madeOff.asked)}`);
  assert(same(turnedOn.old, SIGNED_OUT), `turned on: signed out for the app and for the gate, with no cookie set; got ${show(turnedOn.old)}`);
  assert(turnedOn.local === 200, `a local caller that sends the old cookie still reads; got ${turnedOn.local}`);
  // The browser still sends the old cookie with both steps of the new sign-in.
  assert(turnedOn.signIn.check === 200 && turnedOn.signIn.login === 200 && turnedOn.signIn.secure, `the new sign-in works, and each of its cookies is Secure; got ${show(turnedOn.signIn)}`);
  assert(same(turnedOn.new, SIGNED_IN), `and holds; got ${show(turnedOn.new)}`);
  assert(same(turnedOn.oldAfter, SIGNED_OUT), `the old cookie stays signed out; got ${show(turnedOn.oldAfter)}`);
});

test('a session made with the setting on stays signed in', () => {
  const { startedAgain, turnedOff } = story();
  assert(same(startedAgain.new, SIGNED_IN), `after another start; got ${show(startedAgain.new)}`);
  assert(startedAgain.loggedOut.status === 200 && same(startedAgain.after, SIGNED_OUT), `until it is ended; got ${show(startedAgain)}`);
  assert(same(turnedOff.madeOn, SIGNED_IN), `and with the setting off again; got ${show(turnedOff.madeOn)}`);
});

test('a session ended this way stays ended when the setting is turned off again', async () => {
  const { turnedOff } = story();
  assert(same(turnedOff.old, SIGNED_OUT), `the old cookie is signed out, with the setting off too; got ${show(turnedOff.old)}`);

  // Ended in the store itself, before the answer. A store that can't end it doesn't make it count, nor fail the read.
  const { SecureSessionStore } = require('../src/middleware/secureSessionStore');
  const { error } = console;
  for (const failure of [null, Object.assign(new Error('a text not for the log'), { code: 'ECONNRESET' })]) {
    const steps = [];
    const logged = [];
    const store = {
      on() {},
      get: (id, done) => done(null, { cookie: { secure: false } }),
      destroy: (id, done) => { steps.push(`ended ${id}`); done(failure); },
    };
    console.error = (...a) => logged.push(a.join(' '));
    try { new SecureSessionStore(store).get('one', (err, session) => steps.push([err, session])); } finally { console.error = error; }
    assert(show(steps) === show(['ended one', [null, null]]), `ended, then none; got ${show(steps)}`);
    assert(logged.length === (failure ? 1 : 0) && logged.every((l) => l.includes('ECONNRESET') && !l.includes('not for the log')), `a failure is logged by its code; got ${show(logged)}`);
  }
});

/** Read session `id` through the setting's store, over a stand-in for the real one; → what the caller is given, the ids ended, the log. */
function readThrough(id, { err = null, stored, failure = null }) {
  const { SecureSessionStore } = require('../src/middleware/secureSessionStore');
  const out = { answers: [], ended: [], logged: [] };
  const store = {
    on() {},
    get: (_, done) => done(err, stored),
    destroy: (ended, done) => { out.ended.push(ended); done(failure); },
  };
  const { error } = console;
  console.error = (...a) => out.logged.push(require('util').format(...a));
  try { new SecureSessionStore(store).get(id, (...answer) => out.answers.push(answer)); } finally { console.error = error; }
  return out;
}

test('with the setting on, a stored session counts only when its cookie\'s secure is true itself', () => {
  const kept = { cookie: { secure: true }, pubkey: 'a' };
  const held = readThrough('one', { stored: kept });
  assert(held.answers.length === 1 && held.answers[0][0] === null && held.answers[0][1] === kept && held.ended.length === 0, `true: the session as stored, and nothing ended; got ${show(held)}`);
  for (const stored of [{ cookie: { secure: 'true' } }, { cookie: { secure: 1 } }, { cookie: { secure: 'auto' } }, { cookie: { secure: false } }, { cookie: {} }, { cookie: null }, {}]) {
    const r = readThrough('one', { stored });
    assert(show(r) === show({ answers: [[null, null]], ended: ['one'], logged: [] }), `${show(stored)}: ended, then none; got ${show(r)}`);
  }
  for (const stored of [undefined, null]) {
    const r = readThrough('one', { stored });
    assert(r.answers.length === 1 && !r.answers[0][0] && !r.answers[0][1] && r.ended.length === 0, `no session stored: none, and nothing ended; got ${show(r)}`);
  }
});

test('with the setting on, a session the store fails to read is a failed read, and is not ended', async () => {
  const err = new Error('the store is away');
  for (const stored of [undefined, { cookie: { secure: false } }]) {
    const r = readThrough('one', { err, stored });
    assert(r.answers.length === 1 && r.answers[0][0] === err && !r.answers[0][1], `the failure is passed up as it is; got ${show(r.answers)}`);
    assert(r.ended.length === 0, `nothing is ended; got ${show(r.ended)}`);
  }
  // The app answers it as it does with the setting off, and the session is there at the next request.
  for (const app of [on, off]) {
    const { cookie } = await app.signIn(OWNER, { headers: HTTPS });
    await app.failNextRead('the store is away');
    const r = await app.ask({ path: '/api/auth/status', cookie, headers: HTTPS });
    assert(r.status === 500, `a failed read is a failure, not a signed-out caller; got ${got(r)}`);
    assert(await signedInAs(app, cookie) === OWNER.pubkey, 'and the caller is still signed in');
  }
});

test('the log line for a session that could not be ended holds no session id', () => {
  const id = 'an-id-made-for-this-test';
  for (const more of [{ code: 'ECONNRESET' }, {}]) {
    const r = readThrough(id, { stored: { cookie: { secure: false } }, failure: Object.assign(new Error(`no answer for sess:${id}`), more) });
    assert(r.logged.length === 1 && r.logged[0].startsWith('Session cookie: '), `control: one line is logged; got ${show(r.logged)}`);
    assert(!r.logged[0].includes(id), `it does not hold the id; got ${show(r.logged)}`);
  }
});

test('with the setting off, nothing changes for an existing session', () => {
  const { stayedOff } = story();
  for (const [value, asked] of Object.entries(stayedOff)) assert(same(asked, SIGNED_IN), `${value}, after another start: signed in, and no cookie set; got ${show(asked)}`);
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
  for (const o of [...plain.options, ...tls.options]) assert(same(o, optionsWith(true, { proxy: true, store: 'a store around the store given' })), `on, with USE_HTTPS=true or without: Secure, the session alone reads the proxy's header, and the store given is asked through another; got ${show(o)}`);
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
      options: given.map((o) => ({ ...o, store: o.store === store ? 'the store given' : o.store.store === store ? 'a store around the store given' : 'another store' })),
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

/** Requests to the child's own server, and the sign-in of `owner` made of them. usual: the headers of a request that names none. */
function askedBy(owner, { request = http.request, tls = {}, usual = { 'X-Forwarded-For': '203.0.113.9', ...HTTPS } } = {}) {
  const send = (method, p, cookie, body, headers = usual) => new Promise((resolve, reject) => {
    const sent = body === undefined ? undefined : JSON.stringify(body);
    const all = { ...headers, ...(cookie ? { Cookie: cookie } : {}), ...(sent ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(sent) } : {}), Connection: 'close' };
    request({ ...tls, host: '127.0.0.1', port: ownPort, method, path: p, headers: all }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { text += c; });
      res.on('end', () => resolve({ status: res.statusCode, text, set: (res.headers['set-cookie'] || [null])[0] }));
    }).on('error', reject).end(sent);
  });
  const signIn = async (old) => {
    const check = await send('POST', '/api/auth/verify-user', old, { pubkey: owner.pubkey });
    const pending = check.set ? check.set.split(';')[0] : old;
    const login = await send('POST', '/api/auth/login-user', pending, { event: signChallenge(owner, JSON.parse(check.text).challenge) });
    return { cookie: login.set.split(';')[0], check: check.status, login: login.status, secure: [check, login].every((r) => /; Secure(;|$)/.test(r.set || '')) };
  };
  // The app's own session answers the first; the gate's judges the other two.
  const asked = async (cookie) => {
    const [status, check, data] = [await send('GET', '/api/auth/status', cookie), await send('GET', '/api/read-access/check', cookie), await send('GET', ECHO_API, cookie)];
    const { pubkey } = JSON.parse(status.text);
    return { status: pubkey === owner.pubkey ? 'the owner' : pubkey, check: check.status, data: data.status, cookie: status.set || check.set || data.set };
  };
  return { send, signIn, asked };
}

/** The owner's sessions in one store, asked of an app that is started again and again with the setting as given. */
async function restarts() {
  const session = require('express-session');
  const owner = makePerson();
  fs.appendFileSync(process.env.BRAINSTORM_CONF_PATH, `export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"${NL}`);
  require(path.join(ROOT, 'src/utils/assistantKeys')).getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
  require(path.join(ROOT, 'src/api/strfry/routerConfig')).initRouter = async () => {};
  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  const sessionStore = new session.MemoryStore();
  let server = null;
  const start = async (value) => {
    if (server) server.close();
    if (value === undefined) delete process.env[SETTING]; else process.env[SETTING] = value;
    const app = await buildApp({ sessionStore, afterRegister: (a) => a.all(ECHO_API, (req, res) => res.json({})) });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    ownPort = server.address().port;
  };
  const { send, signIn, asked } = askedBy(owner);

  await start(undefined);
  const old = (await signIn(null)).cookie;
  const out = { madeOff: { asked: await asked(old) }, stayedOff: {} };
  for (const value of [undefined, '', 'off']) {
    await start(value);
    out.stayedOff[String(value)] = await asked(old);
  }
  await start('on');
  out.turnedOn = { old: await asked(old), local: (await send('GET', ECHO_API, old, undefined, {})).status };
  const { cookie: made, ...how } = await signIn(old);
  Object.assign(out.turnedOn, { signIn: how, new: await asked(made), oldAfter: await asked(old) });
  await start('off');
  out.turnedOff = { madeOn: await asked(made), old: await asked(old) };
  await start('on');
  out.startedAgain = { new: await asked(made), loggedOut: { status: (await send('POST', '/api/auth/logout', made)).status }, after: await asked(made) };
  return out;
}

/** The owner's sign-in at a server that ends TLS itself, with and without a proxy's header that says otherwise. */
async function endsTls() {
  const session = require('express-session');
  const owner = makePerson();
  fs.appendFileSync(process.env.BRAINSTORM_CONF_PATH, `export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"${NL}`);
  require(path.join(ROOT, 'src/utils/assistantKeys')).getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
  require(path.join(ROOT, 'src/api/strfry/routerConfig')).initRouter = async () => {};
  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  let encrypted = null;
  const app = await buildApp({
    useHTTPS: true,
    sessionStore: new session.MemoryStore(),
    afterRegister: (a) => a.all(ECHO_API, (req, res) => { encrypted = req.socket.encrypted; res.json({}); }),
  });
  // Real TLS by a key both ends hold, so the test needs no certificate.
  const psk = require('crypto').randomBytes(32);
  const kind = { ciphers: 'PSK', maxVersion: 'TLSv1.2' };
  const server = https.createServer({ ...kind, pskCallback: () => psk }, app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  ownPort = server.address().port;
  const tls = { ...kind, pskCallback: () => ({ psk, identity: 'the test' }), checkServerIdentity: () => undefined };
  const out = {};
  for (const [what, more] of [['no header', {}], ['X-Forwarded-Proto: http', { 'X-Forwarded-Proto': 'http' }]]) {
    const { signIn, asked } = askedBy(owner, { request: https.request, tls, usual: { 'X-Forwarded-For': '203.0.113.9', ...more } });
    const { cookie, ...how } = await signIn(null);
    out[what] = { signIn: how, asked: await asked(cookie), encrypted };
  }
  return out;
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
  const result = await { options, address, restarts, endsTls }[mode]();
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
