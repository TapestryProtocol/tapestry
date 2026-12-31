'use strict';
/**
 * A private brain answers its owner, an admin and local callers; a short list is open to everyone; everything else gets
 * one closed answer (story security-auth-exposure #31, ADR security-auth-exposure/0012 Decisions 2 to 5).
 *
 * Stack-free. The real app over HTTP (test/helpers/builtApp.js), with real sign-ins. A test marked "guard" holds
 * something that worked before the gate and has to go on working.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const { spawnSync } = require('child_process');
const { startBuiltApp, makePerson, ECHO_API, ECHO_PAGE } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const HTML = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const OWNER = makePerson();
const ADMIN = makePerson();
const STRANGER = makePerson();
const CONF = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`];

let brain = null; // the app on a private brain
const cookies = {}; // who is signed in there

const CLOSED = { success: false, code: 'sign-in-required', error: 'Sign in as the owner or an admin to open this.' };
// Headers that say when, or how the connection goes on.
const PASSING = ['date', 'connection', 'keep-alive'];

/** An answer as one text that two answers can be compared by. */
function whole(r) {
  const headers = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !PASSING.includes(k)).sort());
  return show({ status: r.status, headers, text: r.text });
}
const said = (r) => `${r.status} ${show(r.headers.location || '')} ${r.text.slice(0, 160)}`;

function assertRefused(r, what, { head = false } = {}) {
  assert(r.status === 401, `${what}: 401; got ${said(r)}`);
  assert(head ? r.text === '' : show(r.json) === show(CLOSED), `${what}: the closed answer's words; got ${said(r)}`);
  assert(!r.headers.location, `${what}: no redirect`);
  assertQuiet(r, what);
}
function assertSentToSignIn(r, next, what) {
  assert(r.status === 302 && r.headers.location === `/sign-in?next=${encodeURIComponent(next)}`, `${what}: sent to the sign-in page with ${show(next)}; got ${said(r)}`);
  assert(r.text === '', `${what}: with no body; got ${show(r.text)}`);
  assertQuiet(r, what);
}
function assertQuiet(r, what) {
  assert(r.headers['cache-control'] === 'no-store', `${what}: is never cached; got ${show(r.headers['cache-control'])}`);
  assert(!('set-cookie' in r.headers), `${what}: sets no cookie`);
}
const isClosed = (r) => (r.status === 401 && !!r.json && r.json.code === CLOSED.code) || (r.status === 302 && /^\/sign-in/.test(r.headers.location || ''));

async function withApp(options, fn) {
  const app = await startBuiltApp({ conf: CONF, ...options });
  try { return await fn(app); } finally { await app.stop(); }
}

// ── Who passes ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('a stranger and a signed-in stranger get the closed answer; the owner, an admin and a local caller pass', async () => {
  const doors = [ECHO_API, ECHO_PAGE, '/css/common.css', '/llms.txt', '/.well-known/security.txt', '/docs/', '/libs/chart.js/chart.js'];
  for (const p of doors) {
    for (const [who, more] of [['a stranger', {}], ['a signed-in stranger', { cookie: cookies.stranger }]]) assertRefused(await brain.ask({ path: p, ...more }), `${who}, ${p}`);
    for (const [who, more] of [['the owner', { cookie: cookies.owner }], ['an admin', { cookie: cookies.admin }], ['a local caller', { direct: true }]]) {
      const r = await brain.ask({ path: p, ...more });
      assert(r.status === 200, `${who}, ${p}: passes; got ${said(r)}`);
    }
  }
  const { json } = await brain.ask({ path: ECHO_API, cookie: cookies.owner });
  assert(json.signedInAs === OWNER.pubkey && json.local === false, `the app finds the owner's session behind the gate; got ${show(json)}`);
});

test('a brain with nothing set is private', () => withApp({}, async (app) => {
  assertRefused(await app.ask({ path: ECHO_API }), 'a stranger');
}));

// ── The closed answer ─────────────────────────────────────────────────────────────────────────────────────────────────

test('an API request gets 401 and the code, with no redirect', async () => {
  for (const p of [ECHO_API, '/api/settings', '/API/settings', '/Api/nothing-here', '/api/']) {
    for (const accept of [HTML, 'application/json', '*/*', undefined]) {
      const r = await brain.ask({ path: p, headers: accept === undefined ? {} : { Accept: accept } });
      assertRefused(r, `${p}, Accept ${show(accept)}`);
    }
  }
});

test('a browser asking for a page is sent to the sign-in page; any other request gets 401', async () => {
  const pages = ['/', '/tapestry', ECHO_PAGE, '/tapestry/concepts?q=a%20b&tab=json&next=/x', '/no/such/page', '/docs/', '/apian', '/index.html'];
  for (const p of pages) {
    for (const accept of [HTML, 'TEXT/HTML']) {
      const headers = { Accept: accept, Host: 'elsewhere.example', 'X-Forwarded-Host': 'elsewhere.example' };
      assertSentToSignIn(await brain.ask({ path: p, headers }), p, `GET ${p}`);
      assertSentToSignIn(await brain.ask({ method: 'HEAD', path: p, headers }), p, `HEAD ${p}`);
      assertSentToSignIn(await brain.ask({ path: p, headers, cookie: cookies.stranger }), p, `GET ${p}, a signed-in stranger`);
    }
    for (const accept of [undefined, '*/*', 'application/json', 'image/avif,image/webp', 'text/htmlx']) {
      assertRefused(await brain.ask({ path: p, headers: accept === undefined ? {} : { Accept: accept } }), `GET ${p}, Accept ${show(accept)}`);
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) assertRefused(await brain.ask({ method, path: p, headers: { Accept: HTML } }), `${method} ${p}`);
  }
});

test('an address longer than 2,000 characters once encoded is sent to the sign-in page without it', async () => {
  const headers = { Accept: HTML };
  const ofLength = (n, start) => start + 'a'.repeat(n - encodeURIComponent(start).length);
  for (const start of ['/', '/tapestry?q=', `/tapestry?q=${'&'.repeat(600)}`]) {
    assertSentToSignIn(await brain.ask({ path: ofLength(2000, start), headers }), ofLength(2000, start), `2,000 characters from ${start.slice(0, 20)}`);
    for (const n of [2001, 9000]) {
      const r = await brain.ask({ path: ofLength(n, start), headers });
      assert(r.status === 302 && r.headers.location === '/sign-in', `${n} characters from ${start.slice(0, 20)}: sent to /sign-in alone; got ${r.status} ${String(r.headers.location).slice(0, 80)}`);
    }
  }
});

test('a request to open a WebSocket is judged like any other', async () => {
  const headers = { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': Buffer.alloc(16, 1).toString('base64') };
  for (const p of [ECHO_API, ECHO_PAGE, '/relay', '/api/nothing-here']) {
    for (const [who, cookie] of [['a stranger', undefined], ['a signed-in stranger', cookies.stranger]]) assertRefused(await brain.ask({ path: p, headers, cookie }), `${who}, ${p}`);
  }
  for (const p of [ECHO_API, ECHO_PAGE]) {
    const r = await brain.ask({ path: p, headers, cookie: cookies.owner });
    assert(r.status === 200 && r.json.signedInAs === OWNER.pubkey && r.json.local === false, `the owner passes on, ${p}; got ${said(r)}`);
  }
});

test('a path that does not exist gets the closed answer', async () => {
  const pairs = [['/api/settings', '/api/nothing-here'], ['/css/common.css', '/css/nothing-here.css'], [ECHO_PAGE, '/nothing-here'], ['/.well-known/security.txt', '/.env'], ['/llms.txt', '/%'],
    ['/generated/a.png', '/generated/nothing-here.png'], ['/.well-known/nostr.json', '/.well-known/nothing-here']];
  for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    let first = null;
    for (const p of pairs.flat()) {
      for (const cookie of [undefined, cookies.stranger]) {
        const r = await brain.ask({ method, path: p, cookie });
        assertRefused(r, `${method} ${p}`, { head: method === 'HEAD' });
        if (first === null) first = whole(r);
        assert(whole(r) === first, `${method} ${p}: the same answer as every other; got ${whole(r)}, not ${first}`);
      }
    }
  }
  for (const [there, missing] of pairs) {
    const [a, b] = [await brain.ask({ path: there, headers: { Accept: HTML } }), await brain.ask({ path: missing, headers: { Accept: HTML } })];
    assert(whole(a).replaceAll(encodeURIComponent(there), 'P') === whole(b).replaceAll(encodeURIComponent(missing), 'P'), `as pages, ${there} and ${missing} differ in nothing but the address; got ${whole(a)} and ${whole(b)}`);
  }
});

test('a request that is refused says nothing of the brain', async () => {
  for (const headers of [{}, { Accept: HTML }]) {
    const text = whole(await brain.ask({ path: '/api/settings', headers }));
    for (const s of [OWNER.pubkey, ADMIN.pubkey, 'private', 'settings', 'read-access', ROOT]) assert(!text.includes(s), `names no ${s}; got ${text}`);
  }
});

// ── What is open to everyone ──────────────────────────────────────────────────────────────────────────────────────────

const OPEN = [
  ['GET', '/sign-in'], ['GET', '/assets/index-Ab_1.js'], ['GET', '/assets/index-Ab_1.css'], ['GET', '/brainstorm.svg'], ['GET', '/brand/tapestry-mark-small.svg'],
  ...['figtree-latin', 'figtree-latin-ext', 'ibm-plex-mono-500-latin', 'ibm-plex-mono-600-latin', 'instrument-sans-latin', 'red-hat-mono-500-latin', 'commissioner-latin'].map((f) => ['GET', `/fonts/${f}.woff2`]),
  ['GET', '/api/auth/status'], ['POST', '/api/auth/verify'], ['POST', '/api/auth/verify-user'], ['POST', '/api/auth/login'], ['POST', '/api/auth/login-user'],
  ['POST', '/api/auth/logout'], ['GET', '/api/ready'], ['GET', '/robots.txt'],
];
// Open only while passkeys are on, and they are off here. test/passkey-sign-in.test.js asks them with passkeys on.
const OPEN_WITH_PASSKEYS = ['sign-in/options', 'sign-in', 'setup/options', 'setup'].map((p) => ['POST', `/api/auth/passkey/${p}`]);

test('the page to sign in on, what it needs, the sign-in itself, the ready check and robots.txt are open, and nothing else is', async () => {
  for (const [method, p] of OPEN) {
    const asked = method === 'GET' ? ['GET', 'HEAD'] : [method];
    for (const m of asked) {
      for (const q of ['', '?next=/tapestry']) {
        const r = await brain.ask({ method: m, path: p + q, headers: { Accept: HTML } });
        assert(!isClosed(r), `${m} ${p}${q}: the app's own answer; got ${said(r)}`);
      }
    }
    for (const m of ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].filter((x) => !asked.includes(x))) {
      const r = await brain.ask({ method: m, path: p });
      assertRefused(r, `${m} ${p}`, { head: m === 'HEAD' });
    }
  }
  const { ALWAYS_OPEN } = require('../src/lib/readAccess');
  assert(Object.isFrozen(ALWAYS_OPEN) && ALWAYS_OPEN.every(Object.isFrozen), 'the list is frozen');
  for (const [method, p] of OPEN_WITH_PASSKEYS) assertRefused(await brain.ask({ method, path: p }), `${method} ${p}, with passkeys off`);
  const conditional = ALWAYS_OPEN.filter((e) => e.when);
  assert(show(conditional.map((e) => [e.method, e.path])) === show(OPEN_WITH_PASSKEYS), `the entries with a condition are the passkey ones; got ${show(conditional)}`);
  const unused = ALWAYS_OPEN.filter((e) => !e.when && !OPEN.some(([m, p]) => m === e.method && (e.pattern ? e.pattern.test(p) : e.path === p)));
  assert(unused.length === 0, `the list opens nothing that this test does not name; got ${show(unused)}`);
});

test('an open path in another case, with a slash or with an escape is not open', async () => {
  const others = ['/Sign-In', '/sign-in/', '/sign%2Din', '/%73ign-in', '//sign-in', '/sign-in/x', '/sign-in.html', '/./sign-in', '/ROBOTS.txt', '/robots.txt/', '/robots%2Etxt', '/brainstorm.SVG',
    '/brand', '/brand/', '/brand/tapestry-mark-small.SVG', '/brand/tapestry-mark-small.svg/', '/brand/tapestry-mark%2Dsmall.svg', '/brand/tapestry-mark-small-reversed.svg', '/brand/tapestry-logo.svg', '/tapestry-mark-small.svg',
    '/assets', '/assets/', '/assets/a/b.js', '/assets/a%2Fb.js', '/assets/%2e%2e/index.html', '/assets/../index.html', '/assets/..%2Findex.html', '/assets/.hidden', '/assets/a%0A', '/assets/a%00.js', '/ASSETS/a.js',
    '/fonts/README.md', '/fonts/', '/fonts/figtree-latin.woff', '/fonts/figtree-latinxwoff2',
    '/api/ready/', '/API/ready', '/api/Ready', '/api/ready%20', '/api/readyx', '/api/auth/status/', '/api/auth/Status', '/api/auth/status/x', '/api/auth/user-classification', '/api//ready'];
  for (const p of others) assertRefused(await brain.ask({ path: p }), `GET ${p}`);
  for (const p of ['/api/auth/login/', '/api/auth/LOGIN', '/api/auth/login-user/', '/api/auth/verify%2Duser', '/api/auth/logout/']) assertRefused(await brain.ask({ method: 'POST', path: p }), `POST ${p}`);
});

test('an always-open entry without a reason stops the module loading', () => {
  const file = path.join(ROOT, 'src/lib/readAccess.js');
  const src = fs.readFileSync(file, 'utf8');
  const load = (text) => {
    const m = new Module(file, module);
    m.filename = file;
    m.paths = Module._nodeModulePaths(path.dirname(file));
    m._compile(text, file);
    return m.exports;
  };
  assert(load(src).ALWAYS_OPEN.length > 0, 'control: it loads as it is');
  const whys = [...src.matchAll(/, why: (?:'[^']*'|"[^"]*")(?= \},)/g)].map((m) => m[0]);
  assert(whys.length === load(src).ALWAYS_OPEN.length, `control: every entry's reason is found; got ${whys.length}`);
  for (const why of whys) {
    for (const instead of ['', ", why: ''", ", why: 'nineteen characters'", ', why: 20']) {
      let message = null;
      try { load(src.replace(why, instead)); } catch (err) { message = err.message; }
      assert(message && /needs a reason of 20 characters or more/.test(message), `${why} replaced by ${show(instead)}: the module does not load; got ${show(message)}`);
    }
  }
});

test('robots.txt keeps crawlers out of a private brain whatever the indexing setting says', async () => {
  const CLOSED_ROBOTS = `User-agent: *${NL}Disallow: /${NL}`;
  for (const indexing of ['true', 'false', undefined]) {
    const env = indexing === undefined ? {} : { ALLOW_INDEXING: indexing };
    await withApp({ readAccess: 'private', env }, async (app) => {
      const r = await app.ask({ path: '/robots.txt' });
      assert(r.status === 200 && r.text === CLOSED_ROBOTS, `private, ALLOW_INDEXING ${show(indexing)}; got ${said(r)}`);
    });
  }
});

test('a visitor reaches the sign-in page, signs in, and goes on', async () => {
  const page = await brain.ask({ path: '/tapestry?x=1', headers: { Accept: HTML } });
  assertSentToSignIn(page, '/tapestry?x=1', 'a visitor');
  assert((await brain.ask({ path: '/api/auth/status' })).json.authenticated === false, 'the sign-in page learns that nobody is signed in');
  for (const paths of [{}, { check: '/api/auth/verify', login: '/api/auth/login' }]) {
    const { cookie, login } = await brain.signIn(OWNER, paths);
    assert(login.status === 200 && login.json.success === true, `the owner signs in; got ${said(login)}`);
    assert((await brain.ask({ path: '/api/read-access/check', cookie })).status === 204, 'and may read');
    assert((await brain.ask({ path: ECHO_PAGE, cookie, headers: { Accept: HTML } })).status === 200, 'and gets the page');
    assert((await brain.ask({ method: 'POST', path: '/api/auth/logout', cookie })).status === 200, 'signs out');
    assertRefused(await brain.ask({ path: ECHO_API, cookie }), 'and is a stranger again');
  }
});

// ── The check route ───────────────────────────────────────────────────────────────────────────────────────────────────

const CHECK = '/api/read-access/check';
const UPGRADES = [{}, { Upgrade: 'websocket', Connection: 'Upgrade' }];

function assertMayRead(r, what) {
  assert(r.status === 204 && r.text === '', `${what}: 204 with no body; got ${said(r)}`);
  assertQuiet(r, what);
}

test('the check route answers 204 or 401 for each kind of caller, in both modes, with no reason given', async () => {
  const callers = (c) => [['a stranger', {}, false], ['a signed-in stranger', { cookie: c.stranger }, false], ['the owner', { cookie: c.owner }, true], ['an admin', { cookie: c.admin }, true], ['a local caller', { direct: true }, true]];
  for (const headers of UPGRADES) {
    let refused = null;
    for (const [who, more, may] of callers(cookies)) {
      for (const accept of [undefined, HTML]) {
        const r = await brain.ask({ path: CHECK, ...more, headers: { ...headers, ...(accept ? { Accept: accept } : {}) } });
        if (may) { assertMayRead(r, `private, ${who}`); continue; }
        assertRefused(r, `private, ${who}`);
        refused = refused || whole(r);
        assert(whole(r) === refused, `private, ${who}: the same refusal for each; got ${whole(r)}`);
      }
    }
  }
  await withApp({ readAccess: 'public' }, async (app) => {
    const c = { owner: (await app.signIn(OWNER)).cookie, admin: (await app.signIn(ADMIN)).cookie, stranger: (await app.signIn(STRANGER)).cookie };
    for (const headers of UPGRADES) for (const [who, more] of callers(c)) assertMayRead(await app.ask({ path: CHECK, ...more, headers }), `public, ${who}`);
  });
});

test('the check route judges the session as every other route does', async () => {
  const { cookie } = await brain.signIn(OWNER);
  const own = 'http://127.0.0.1';
  const cases = [
    ['no Origin', {}, true],
    ["the brain's own Origin", { Origin: own }, true],
    ['another Origin', { Origin: 'https://elsewhere.example' }, false],
    ['an Origin of null', { Origin: 'null' }, false],
    ['a browser that says same-origin', { 'Sec-Fetch-Site': 'same-origin' }, true],
    ['a browser that says cross-site', { 'Sec-Fetch-Site': 'cross-site' }, false],
  ];
  for (const upgrade of UPGRADES) {
    for (const [what, headers, may] of cases) {
      const more = { cookie, headers: { ...headers, ...upgrade } };
      const [check, other] = [await brain.ask({ path: CHECK, ...more }), await brain.ask({ path: ECHO_API, ...more })];
      if (may) assertMayRead(check, what); else assertRefused(check, what);
      assert((other.status === 200) === may, `${what}: another route agrees; got ${said(other)}`);
      // A local caller from another origin is not local.
      const local = await brain.ask({ path: CHECK, direct: true, headers: { ...headers, ...upgrade } });
      assert(local.status === (may ? 204 : 401), `${what}, a local caller; got ${said(local)}`);
    }
  }
  for (const [what, bad] of [['a cookie with another signature', `${cookie.slice(0, -4)}AAAA`], ['a cookie nobody signed', 'connect.sid=abc']]) assertRefused(await brain.ask({ path: CHECK, cookie: bad }), what);
  await brain.ask({ method: 'POST', path: '/api/auth/logout', cookie });
  assertRefused(await brain.ask({ path: CHECK, cookie }), 'a session that has ended');
});

// ── The mode, and what fails ──────────────────────────────────────────────────────────────────────────────────────────

test('the mode takes effect on the next request', () => withApp({ readAccess: 'private' }, async (app) => {
  const { cookie } = await app.signIn(OWNER);
  const set = async (mode) => {
    const r = await app.ask({ method: 'PUT', path: '/api/read-access', cookie, body: { mode } });
    assert(r.status === 200 && r.json.mode === mode, `the owner sets ${mode}; got ${said(r)}`);
  };
  for (let i = 0; i < 2; i++) {
    assertRefused(await app.ask({ path: ECHO_API }), 'private');
    await set('public');
    const [read, robots] = [await app.ask({ path: ECHO_PAGE }), await app.ask({ path: '/robots.txt' })];
    assert(read.status === 200, `public: a visitor reads; got ${said(read)}`);
    assert(/^Allow: \/llms\.txt$/m.test(robots.text), `and robots.txt is a public brain's; got ${said(robots)}`);
    await set('private');
  }
  assertRefused(await app.ask({ path: ECHO_API }), 'private again');
}));

test('a session store that fails leaves the brain closed', async () => {
  const { cookie } = await brain.signIn(OWNER);
  assert(cookie, 'control: the owner signed in, so the request below reads the store');
  brain.clearLog();
  await brain.failNextRead('the store has gone: redis://secret-place');
  assertRefused(await brain.ask({ path: ECHO_API, cookie }), "the owner's request while the store fails");
  const log = await brain.logged(/a session could not be read[^\n]*\n/);
  assert(/a session could not be read/.test(log) && !/secret-place/.test(log), `one line says so, without the store's own words; got ${log}`);
  await brain.failNextRead('again');
  assertSentToSignIn(await brain.ask({ path: ECHO_PAGE, cookie, headers: { Accept: HTML } }), ECHO_PAGE, 'a page while the store fails');
  assert((await brain.ask({ path: ECHO_API, cookie })).status === 200, 'and the owner passes once it answers');
  assert(!/secret-place/.test(brain.log()), `nor do the store's words come later; got ${brain.log()}`);
});

// ── What goes on working ──────────────────────────────────────────────────────────────────────────────────────────────

test('the health check answers its own answer to a stranger', async () => { // guard
  for (const more of [{}, { cookie: cookies.stranger }, { headers: { Accept: HTML } }]) {
    const r = await brain.ask({ path: '/api/ready', ...more });
    assert((r.status === 200 || r.status === 503) && r.json && typeof r.json.ready === 'boolean', `the ready route's own answer, through a proxy; got ${said(r)}`);
  }
});

test('the command-line client signs in again after a closed answer', async () => { // guard
  // Its requests carry no forwarding header, so with local trust on they would be a local caller's.
  await withApp({ readAccess: 'private', env: { TAPESTRY_LOCAL_TRUST: 'off' } }, async (app) => {
    const { finalizeEvent } = require('nostr-tools');
    const { signIn, authed } = require('../clients/cli/src/signin');
    const sessions = require('../clients/cli/src/sessions');
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'read-access-cli-'));
    try {
      const identity = { pubkey: OWNER.pubkey, npub: 'the owner', sign: async (t) => finalizeEvent({ kind: t.kind, created_at: t.created_at, tags: t.tags, content: t.content }, OWNER.sk) };
      const ctx = { origin: app.url, identity, home, http: { timeout: 30000, version: 'test' }, io: {} };
      const kept = await signIn(ctx);
      assert((await authed(ctx, 'GET', '/api/read-access')).status === 200 && !ctx.signedInAgain, 'control: the kept sign-in is enough');
      await app.ask({ method: 'POST', path: '/api/auth/logout', cookie: kept });
      assertRefused(await app.ask({ path: '/api/read-access', cookie: kept }), 'control: the server has dropped the session');
      const r = await authed(ctx, 'GET', '/api/read-access');
      assert(r.status === 200 && r.json.mode === 'private', `the call succeeds; got ${r.status} ${show(r.json)}`);
      assert(ctx.signedInAgain === true && sessions.get(home, app.url, OWNER.pubkey).cookie !== kept, 'after one new sign-in, which is kept');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});

test("the firmware install's own requests and a scheduled job pass", async () => { // guard
  const before = await brain.sessionReads();
  for (const [method, body] of [['get', undefined], ['post', { a: 1 }]]) {
    const answer = await brain.viaInstaller(method, ECHO_API, body);
    assert(answer.method === method.toUpperCase() && answer.local === true && answer.signedInAs === null, `an install's ${method} reaches the route as a local caller's; got ${show(answer)}`);
  }
  // The gate passes a local caller before it touches the session or the response: here, touching either throws.
  const untouchable = (what) => new Proxy({}, { get(_, k) { throw new Error(`the gate read ${what}.${String(k)}`); }, set(_, k) { throw new Error(`the gate set ${what}.${String(k)}`); } });
  const request = { method: 'POST', url: ECHO_API, path: ECHO_API, headers: {}, ip: '127.0.0.1', get session() { throw new Error('the gate read the session'); } };
  let passed = 0;
  const store = Object.assign(new (require('events').EventEmitter)(), { get() { throw new Error('the gate read the store'); } });
  require('../src/middleware/readAccessGate').readAccessGate({ store, secret: 'x', resave: false, saveUninitialized: false })(request, untouchable('the response'), () => { passed += 1; });
  assert(passed === 1, `the gate passes it on once; got ${passed}`);
  // A job on loopback sends no forwarding header and has no session.
  const read = await brain.ask({ path: '/api/read-access', direct: true });
  assert(read.status === 200 && read.json.mode === 'private', `a read; got ${said(read)}`);
  const action = await brain.ask({ method: 'PUT', path: '/api/publish-policy', direct: true, body: {} });
  assert(action.status === 400, `an action reaches its handler, which refuses this body; got ${said(action)}`);
  assert(await brain.sessionReads() === before, 'and no session is read for any of them');
});

/**
 * The address the class-thread pull asks, and what a brain answers it: { asked: [url], answers: [{ status, json }] }. A
 * process of its own, since the module reads its settings when it loads. Its two request helpers aren't exported, so its
 * text is loaded with one more export. `live` sends the requests; otherwise they are only written down.
 */
function classThreadRequests(env, { live = false } = {}) {
  const file = path.join(ROOT, 'src/api/concept/pullClassThread.js');
  const program = `
    const fs = require('fs'); const Module = require('module'); const file = ${show(file)};
    const m = new Module(file); m.filename = file; m.paths = Module._nodeModulePaths(${show(path.dirname(file))});
    m._compile(fs.readFileSync(file, 'utf8') + ${show(`${NL}module.exports.ask = { apiGet, apiPost };${NL}`)}, file);
    const out = { asked: [], answers: [] }; const real = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      out.asked.push(String(url));
      if (!${live}) return { json: async () => ({}) };
      const r = await real(url, init); const json = await r.json(); out.answers.push({ status: r.status, json });
      return { json: async () => json };
    };
    (async () => {
      await m.exports.ask.apiGet('/api/relay/external', { strict: '1' });
      await m.exports.ask.apiPost('/api/strfry/publish', {});
      process.stdout.write(${show(NL)} + JSON.stringify(out), () => process.exit(0));
    })();`;
  const all = { ...process.env, ...env };
  for (const k of ['TAPESTRY_API_BASE', 'CONTROL_PANEL_PORT']) if (env[k] === undefined) delete all[k];
  const r = spawnSync(process.execPath, ['-e', program], { cwd: ROOT, env: all, encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `the pull's process ended (exit ${r.status}): ${r.stderr.slice(-600)}`);
  return JSON.parse(r.stdout.slice(r.stdout.lastIndexOf(NL) + 1));
}

test('pulling a class thread asks the app on its own port, and a base that is set still wins', async () => {
  const paths = ['/api/relay/external?strict=1', '/api/strfry/publish'];
  for (const [env, base] of [
    [{}, 'http://127.0.0.1:7778'],
    [{ CONTROL_PANEL_PORT: '17001' }, 'http://127.0.0.1:17001'],
    [{ CONTROL_PANEL_PORT: '17001', TAPESTRY_API_BASE: '' }, 'http://127.0.0.1:17001'],
    [{ CONTROL_PANEL_PORT: '17001', TAPESTRY_API_BASE: 'http://elsewhere.example:81' }, 'http://elsewhere.example:81'],
  ]) {
    const { asked } = classThreadRequests(env);
    assert(show(asked) === show(paths.map((p) => base + p)), `with ${show(env)}, it asks ${base}; got ${show(asked)}`);
  }
  // A private brain lets both requests through to their handlers, which refuse them for what they lack.
  const { answers } = classThreadRequests({ CONTROL_PANEL_PORT: new URL(brain.url).port }, { live: true });
  assert(answers.length === 2 && answers.every((a) => a.status === 400), `a private brain's own handlers answer; got ${show(answers)}`);
  assert(/filter is required/.test(answers[0].json.error) && /Missing event/.test(answers[1].json.error), `each in its own words; got ${show(answers)}`);
});

test('with local trust off, a loopback caller is judged by its sign-in', () => withApp({ readAccess: 'private', env: { TAPESTRY_LOCAL_TRUST: 'off' } }, async (app) => {
  assertRefused(await app.ask({ path: ECHO_API, direct: true }), 'a loopback caller with no session');
  const { cookie } = await app.signIn(OWNER);
  assert((await app.ask({ path: ECHO_API, direct: true, cookie })).status === 200, "the owner's session passes");
}));

test('the deploy-safety read is closed to a caller without a session', async () => {
  assertRefused(await brain.ask({ path: '/api/deploy-safety/status' }), 'a caller from outside');
  assert(!isClosed(await brain.ask({ path: '/api/deploy-safety/status', cookie: cookies.owner })), 'the owner gets the route\'s own answer');
});

test('a fixed set of public answers is unchanged', () => withApp({ readAccess: 'public', env: { DOMAIN_NAME: 'brain.example', ALLOW_INDEXING: 'true' } }, async (app) => { // guard
  const { cookie } = await app.signIn(STRANGER);
  const before = await app.sessionReads();
  const TEXT = 'text/plain; charset=utf-8';
  for (const [p, status, type, holds] of [
    ['/robots.txt', 200, TEXT, `User-agent: *${NL}Allow: /${NL}`],
    ['/.well-known/security.txt', 200, TEXT, 'brain.example'],
    ['/llms.txt', 200, TEXT, 'Start here'],
    ['/information-for-agents.md', 200, TEXT, 'brain'],
    ['/css/common.css', 200, 'text/css', '{'],
    ['/libs/chart.js/chart.js', 200, 'application/javascript', 'Chart'],
  ]) {
    for (const more of [{}, { cookie }]) {
      const r = await app.ask({ path: p, ...more });
      assert(r.status === status && (r.headers['content-type'] || '').startsWith(type) && r.text.includes(holds), `${p}: ${status}, ${type}, holding ${show(holds)}; got ${r.status} ${r.headers['content-type']} ${show(r.text.slice(0, 120))}`);
      assert(!('set-cookie' in r.headers), `${p}: sets no cookie`);
      assert(r.headers['cache-control'] !== 'no-store', `${p}: may be cached as before`);
    }
  }
  assert(await app.sessionReads() === before, 'and no session is read for them');
  const echo = await app.ask({ path: ECHO_PAGE, headers: { Origin: 'https://elsewhere.example' } });
  assert(echo.status === 200 && echo.headers['access-control-allow-origin'] === '*', `another origin reads what a visitor may; got ${said(echo)}`);
  const preflight = await app.ask({ method: 'OPTIONS', path: ECHO_PAGE, headers: { Origin: 'https://elsewhere.example', 'Access-Control-Request-Method': 'GET' } });
  assert(preflight.status === 204, `and its browser may ask first; got ${said(preflight)}`);
  const missing = await app.ask({ path: '/.env' });
  assert(missing.status === 404 && missing.text === `Not found${NL}`, `a missing file is a 404; got ${said(missing)}`);
  const refused = await app.ask({ method: 'PUT', path: '/api/publish-policy', body: {} });
  assert(refused.status === 401 && refused.json.code === undefined, `a visitor's owner-only write gets the central check's own 401; got ${said(refused)}`);
}));

async function run() {
  console.log(`${NL}=== read access: the gate ===`);
  let pass = 0, fail = 0;
  const failures = [];
  try {
    brain = await startBuiltApp({ readAccess: 'private', conf: CONF });
    for (const [k, person] of [['owner', OWNER], ['admin', ADMIN], ['stranger', STRANGER]]) cookies[k] = (await brain.signIn(person)).cookie;
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    if (brain) await brain.stop();
    brain = null;
  }
  console.log(`${NL}read access, the gate: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0), (err) => { console.error(err); process.exit(1); });

module.exports = { run };
