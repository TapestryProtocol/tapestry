'use strict';
/**
 * The real app of src/app.js, on a port of its own, for a suite that asks it over HTTP and signs in for real.
 *
 *   const app = await startBuiltApp({ conf, env, data });   conf: lines of the instance's conf file; env: more variables;
 *                                                           data: a data folder of the caller's, kept when the app stops
 *   await app.ask({ method, path, headers, body, cookie })   → { status, headers, text, json, cookie }; a body that is a
 *                                                              string is sent as it is, any other as JSON
 *   await app.signIn(person, { check, login, headers })      → { check, login, cookie }: both answers, and the last cookie
 *   app.log()                       everything the app has written to stdout and stderr since the last clearLog()
 *   app.clearLog()
 *   await app.failNextSave(text)    the session store refuses its next save, with an error holding this text
 *   await app.stop()
 *   makePerson()                    { sk, pubkey }, keys made for the test
 *
 * Two routes are the helper's own, added by afterRegister for every method: ECHO_API, which no route table entry names,
 * and ECHO_PAGE, outside /api/, with every path below it. Each answers { method, signedInAs, local }: whose session the
 * request was found to have, and whether it was taken for a local caller's. The header X-Signed-In-As says the first
 * too, for a HEAD request.
 *
 * A request carries X-Forwarded-For, as every request that came through the web server does, unless `direct` is true.
 *
 * The app runs in a CHILD PROCESS (this file, run as a program): a temp folder holds all it reads and writes, its
 * session store is in memory, and every connection it tries to open is refused. It listens on 127.0.0.1, on a port the
 * system picks. The owner assistant's keys and the router's start are stand-ins, as in test/helpers/appBuildChild.js.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { fork } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const CONTAINER_PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const NL = String.fromCharCode(10);
const START_MS = 60000;
const ECHO_API = '/api/built-app-echo';
const ECHO_PAGE = '/built-app-echo';
const FORWARDED = { 'X-Forwarded-For': '203.0.113.9' };

// ── The parent's side ─────────────────────────────────────────────────────────────────────────────────────────────────

const nostr = () => require('nostr-tools');

function makePerson() {
  const sk = nostr().generateSecretKey();
  return { sk, pubkey: nostr().getPublicKey(sk) };
}

/** A signed sign-in event: the challenge tag, a kind both sign-ins accept, and now. */
function signChallenge(person, challenge) {
  const template = { kind: 22242, created_at: Math.floor(Date.now() / 1000), tags: [['challenge', String(challenge)]], content: '' };
  return JSON.parse(JSON.stringify(nostr().finalizeEvent(template, person.sk)));
}

async function startBuiltApp({ conf = [], env: more = {}, data: given } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'built-app-'));
  const data = given || path.join(dir, 'data');
  fs.mkdirSync(path.join(data, 'generated'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'logs'));
  const confFile = path.join(dir, 'brainstorm.conf');
  const fixed = ['export SESSION_SECRET="built-app-test-secret"', 'export TASK_QUEUE_ENABLED="false"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="1"'];
  fs.writeFileSync(confFile, [...fixed, ...conf, ''].join(NL));
  const env = {
    ...process.env,
    HOME: dir, BRAINSTORM_CONF_PATH: confFile, BRAINSTORM_BASE_DIR: data, BRAINSTORM_LOG_DIR: path.join(dir, 'logs'),
    TAPESTRY_SETTINGS_PATH: path.join(data, 'settings.json'), BRAINSTORM_SECURE_STORAGE_ENV: path.join(dir, 'none.env'),
    TA_PUBKEY: '22'.repeat(32), NEO4J_URI: 'bolt://127.0.0.1:1', NEO4J_PASSWORD: 'none', REDIS_HOST: '127.0.0.1', REDIS_PORT: '1',
  };
  for (const k of ['USE_HTTPS', 'TASK_QUEUE_ENABLED', 'SESSION_SECRET', 'TAPESTRY_LOCAL_TRUST', 'CONTROL_PANEL_HOST', 'DOMAIN_NAME',
    'BRAINSTORM_OWNER_PUBKEY', 'BRAINSTORM_ADMIN_PUBKEYS', 'BRAINSTORM_READ_ACCESS', 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC']) delete env[k];
  Object.assign(env, more);

  const child = fork(__filename, [], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], execArgv: [] });
  let log = '';
  for (const s of [child.stdout, child.stderr]) { s.setEncoding('utf8'); s.on('data', (c) => { log += c; }); }
  const cleanUp = () => fs.rmSync(dir, { recursive: true, force: true });
  const reply = () => new Promise((resolve, reject) => {
    const over = (fn, v) => { clearTimeout(timer); child.off('message', onMessage); child.off('exit', onExit); fn(v); };
    const onMessage = (m) => over(resolve, m);
    const onExit = (code) => over(reject, new Error(`the app's process ended (exit ${code}): ${log.slice(-800)}`));
    const timer = setTimeout(() => over(reject, new Error(`the app's process gave no answer in ${START_MS} ms: ${log.slice(-800)}`)), START_MS);
    child.on('message', onMessage);
    child.on('exit', onExit);
  });

  let port;
  try {
    ({ port } = await reply());
  } catch (err) {
    child.kill('SIGKILL');
    cleanUp();
    throw err;
  }

  const ask = ({ method = 'GET', path: p, headers = {}, body, cookie, direct = false }) => new Promise((resolve, reject) => {
    const sent = body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body);
    const all = {
      ...(direct ? {} : FORWARDED),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(sent === null ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(sent) }),
      Connection: 'close',
      ...headers,
    };
    http.request({ host: '127.0.0.1', port, method, path: p, headers: all }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { text += c; });
      res.on('error', reject);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(text); } catch { /* not JSON */ }
        const set = (res.headers['set-cookie'] || []).find((c) => c.startsWith('connect.sid='));
        resolve({ status: res.statusCode, headers: res.headers, text, json, cookie: set ? set.split(';')[0] : null });
      });
    }).on('error', reject).end(sent === null ? undefined : sent);
  });

  const signIn = async (person, { check = '/api/auth/verify-user', login = '/api/auth/login-user', headers = {} } = {}) => {
    const first = await ask({ method: 'POST', path: check, headers, body: { pubkey: person.pubkey } });
    const event = signChallenge(person, first.json && first.json.challenge);
    const second = await ask({ method: 'POST', path: login, headers, body: { event }, cookie: first.cookie });
    return { check: first, login: second, event, cookie: second.cookie || first.cookie };
  };

  return {
    ask,
    signIn,
    log: () => log,
    clearLog: () => { log = ''; },
    failNextSave: (text) => { const done = reply(); child.send({ failNextSave: text }); return done; },
    stop: async () => {
      if (child.exitCode === null && child.signalCode === null) {
        const ended = new Promise((resolve) => child.once('exit', resolve));
        child.kill('SIGKILL');
        await ended;
      }
      cleanUp();
    },
  };
}

// ── The child's side ──────────────────────────────────────────────────────────────────────────────────────────────────

async function serve() {
  const net = require('net');
  const Module = require('module');
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) {
    if (typeof request === 'string' && request.startsWith(CONTAINER_PREFIX)) request = path.join(ROOT, request.slice(CONTAINER_PREFIX.length));
    return origResolve.call(this, request, ...rest);
  };
  net.Socket.prototype.connect = function () {
    process.nextTick(() => this.destroy(Object.assign(new Error('refused by the test'), { code: 'ECONNREFUSED' })));
    return this;
  };

  const session = require('express-session');
  require(path.join(ROOT, 'src/utils/assistantKeys')).getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
  require(path.join(ROOT, 'src/api/strfry/routerConfig')).initRouter = async () => {};

  const store = new session.MemoryStore();
  let refusal = null;
  const set = store.set.bind(store);
  store.set = (id, sess, done) => {
    if (refusal === null) return set(id, sess, done);
    const err = new Error(refusal);
    refusal = null;
    return done(err);
  };
  process.on('message', (m) => { refusal = m.failNextSave; process.send({ ready: true }); });
  // The suite that started this process has gone.
  process.on('disconnect', () => process.exit(0));

  const { buildApp } = require(path.join(ROOT, 'src/app.js'));
  const echo = (req, res) => {
    const signedInAs = req.session && req.session.authenticated ? req.session.pubkey : null;
    if (signedInAs) res.set('X-Signed-In-As', signedInAs);
    res.json({ method: req.method, signedInAs, local: req.localTrusted === true });
  };
  const app = await buildApp({
    sessionStore: store,
    afterRegister: (a) => { a.all(ECHO_API, echo); a.use(ECHO_PAGE, echo); },
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.send({ port: server.address().port });
}

if (require.main === module) serve().catch((err) => { console.error(err); process.exit(1); });

module.exports = { startBuiltApp, makePerson, signChallenge, ECHO_API, ECHO_PAGE };
