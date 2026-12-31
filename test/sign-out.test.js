'use strict';
/**
 * Signing out in the UI (story security-auth-exposure #37): the page loads again once the session has ended, and a
 * sign-out that failed says so and leaves the person signed in on screen.
 *
 * Stack-free. The real ConfigProvider, AuthProvider and SignIn run in Node (test/helpers/jsxRender.js) against the real
 * app in a child process, so a changed answer of the sign-out route fails here. What the server then answers to the
 * loaded page is asked of the app itself. The test plan says what a browser checked.
 */

const { startBuiltApp, makePerson } = require('./helpers/builtApp');
const { jsxEnv, all, text, buttons } = require('./helpers/jsxRender');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function same(got, want, msg) { assert(show(got) === show(want), `${msg}: got ${show(got)}, want ${show(want)}`); }

const OUT = '/api/auth/logout';
const FAILED = 'Couldn’t sign outYou may still be signed in on this device. Check your connection, then try again.Got it';
const owner = makePerson();
const stranger = makePerson();

async function inApp(readAccess, fn) {
  const app = await startBuiltApp({ readAccess, conf: [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`] });
  try { return await fn(app); } finally { await app.stop(); }
}

/**
 * One page in one browser: a probe with a Sign out button, or the sign-in page. `meets` holds what the next sign-outs
 * meet on the way: 'unreached', 'held' (no answer at all), 'lost' (it does its work and the answer is lost), a status in
 * place of the app's, or null. The wait for an answer ends after 30 ms here; `s.limit` is the time the app asked for.
 */
async function browser(app, { page = 'probe', cookie, meets = [] }, fn) {
  const names = ['window', 'document', 'fetch'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const s = { reloads: 0, went: [], outs: 0, drawn: [], settled: 0 };
  const doc = { title: '', documentElement: { setAttribute() {}, removeAttribute() {} }, addEventListener() {}, removeEventListener() {} };
  const location = {
    origin: 'http://localhost:4001', host: 'localhost:4001', pathname: page === 'probe' ? '/settings' : '/sign-in', search: '', hash: '',
    reload: () => { s.reloads += 1; }, replace: (to) => s.went.push(to),
  };
  put('window', { location, document: doc, history: { state: null, replaceState() {} }, addEventListener() {}, removeEventListener() {} });
  put('document', doc);
  let pending = 0;
  const { timeout } = AbortSignal;
  AbortSignal.timeout = (ms) => { s.limit = ms; return timeout.call(AbortSignal, 30); };
  put('fetch', async (url, { method = 'GET', body, signal } = {}) => {
    pending += 1;
    try {
      const meet = url === OUT ? (s.outs += 1, meets.shift()) : null;
      if (meet === 'held') await new Promise((_, no) => { signal.addEventListener('abort', () => no(signal.reason)); });
      if (meet === 'unreached') throw new TypeError('Failed to fetch');
      if (typeof meet === 'number') return { status: meet, ok: false, json: async () => ({ error: 'Error logging out' }) };
      const r = await app.ask({ method, path: url, body, cookie });
      if (meet === 'lost') throw new TypeError('Failed to fetch');
      return { status: r.status, ok: r.status < 400, json: async () => JSON.parse(r.text) };
    } finally { pending -= 1; }
  });
  const logged = [console.error, console.warn];
  console.error = () => {}; console.warn = () => {};
  try {
    const env = jsxEnv();
    const { ConfigProvider } = env.load('ui/src/context/ConfigContext.jsx');
    const { AuthProvider, useAuth } = env.load('ui/src/context/AuthContext.jsx');
    const { getSessionPubkey } = env.load('ui/src/utils/signerGuard.js');
    function Probe() {
      const { user, loading, logout } = useAuth();
      if (!loading) s.drawn.push(user ? 'in' : 'out');
      return env.h('button', { onClick: () => logout().then(() => { s.settled += 1; }) }, 'Sign out');
    }
    const Page = page === 'probe' ? Probe : env.load('ui/src/pages/SignIn.jsx').default;
    const settle = async () => {
      for (let quiet = 0; quiet < 3;) {
        await env.settle();
        if (pending) { quiet = 0; await new Promise((r) => { setTimeout(r, 2); }); } else quiet += 1;
      }
    };
    await env.mount(env.h(ConfigProvider, {}, env.h(AuthProvider, {}, env.h(Page, {}))));
    await settle();
    const button = (words) => {
      const found = buttons(env.tree).filter((b) => text(b) === words);
      assert(found.length === 1, `one button "${words}"; the page reads ${show(text(env.tree))}`);
      return found[0];
    };
    const told = () => all(env.tree, (n) => n.props && n.props.role === 'alertdialog');
    await fn({
      s, button, signsFor: getSessionPubkey, told: () => told().map(text), names: () => told().map((n) => n.props['aria-label']),
      press: async (words) => { button(words).props.onClick({ preventDefault() {} }); await settle(); },
    });
    same(env.errors.map(String), [], 'no error in the page');
  } finally {
    [console.error, console.warn] = logged;
    AbortSignal.timeout = timeout;
    for (const k of names) if (before[k]) Object.defineProperty(globalThis, k, before[k]); else delete globalThis[k];
  }
}

const PAGE = { accept: 'text/html' };
const signedIn = async (app, cookie) => (await app.ask({ path: '/api/auth/status', cookie })).json.authenticated;

test('AC-1 a good sign-out loads the page again, and nothing is drawn as signed out before it', () => inApp('private', async (app) => {
  const { cookie } = await app.signIn(owner);
  await browser(app, { cookie }, async (b) => {
    same([b.s.drawn.at(-1), b.signsFor()], ['in', owner.pubkey], 'signed in at first');
    await b.press('Sign out');
    same([b.s.outs, b.s.reloads, b.s.went], [1, 1, []], 'one request, then the same address again');
    assert(!b.s.drawn.includes('out'), `the page never draws itself signed out; got ${show(b.s.drawn)}`);
    same(b.signsFor(), null, 'a save still waiting for its signature has nobody left to sign for');
    same([b.s.settled, b.told()], [0, []], 'whoever waits for it draws nothing more either, and nothing is said');
  });
  same(await signedIn(app, cookie), false, 'the session has ended');
}));

test('AC-1 the server then answers for this address: a private install its sign-in page, a public one the page', async () => {
  for (const [mode, want] of [['private', [true, '/sign-in?next=%2Fsettings']], ['public', [false, undefined]]]) {
    await inApp(mode, async (app) => {
      const { cookie } = await app.signIn(owner);
      await browser(app, { cookie }, async (b) => { await b.press('Sign out'); same(b.s.reloads, 1, `${mode}: it loads again`); });
      const r = await app.ask({ path: '/settings', cookie, headers: PAGE });
      // Whether the page itself is there depends on a build of the UI, so a public install is asked only for no redirect.
      same([r.status === 302, r.headers.location], want, mode);
    });
  }
});

test('AC-2 a sign-out that failed says so, and the person stays signed in on screen', () => inApp('private', async (app) => {
  const { cookie } = await app.signIn(owner);
  for (const meet of [500, 502, 'unreached', 'held']) {
    await browser(app, { cookie, meets: [meet] }, async (b) => {
      await b.press('Sign out');
      same([b.told(), b.names()], [[FAILED], ['Couldn’t sign out']], `${meet}: what is said, and the window's name`);
      same([b.s.reloads, b.s.drawn.at(-1), b.s.settled], [0, 'in', 1], `${meet}: no reload, signed in, and whoever waits goes on`);
      same([b.signsFor(), b.s.limit], [owner.pubkey, 15000], `${meet}: a save under way goes on, and the wait has an end`);
      await b.press('Got it');
      same(b.told(), [], `${meet}: it closes`);
    });
    same(await signedIn(app, cookie), true, `${meet}: and the session does stand`);
  }
}));

test('AC-2 the next press tries again, also when the first one ended the session and its answer was lost', () => inApp('private', async (app) => {
  for (const meet of [500, 'lost']) {
    const { cookie } = await app.signIn(owner);
    await browser(app, { cookie, meets: [meet] }, async (b) => {
      await b.press('Sign out');
      same(b.told(), [FAILED], `${meet}: it says that it isn't known to have worked`);
      await b.press('Sign out');
      same([b.s.reloads, b.told()], [1, []], `${meet}: the second one works, and the window is gone`);
    });
    same(await signedIn(app, cookie), false, `${meet}: the session has ended`);
  }
}));

test('AC-3 "Use another account" on the sign-in page: the page loads again at its own address, and the button stays off', () => inApp('private', async (app) => {
  const { cookie } = await app.signIn(stranger);
  await browser(app, { page: 'sign-in', cookie, meets: [500] }, async (b) => {
    await b.press('Use another account');
    same([b.told(), b.s.reloads, Boolean(b.button('Use another account').props.disabled)], [[FAILED], 0, false], 'refused: it says so, and the button is on');
    await b.press('Use another account');
    same([b.s.reloads, b.s.went, b.button('Use another account').props.disabled], [1, [], true], 'done');
  });
}));

async function run() {
  console.log('Signing out in the UI (sign-out.test.js)');
  let pass = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (err) {
      console.log(`  FAIL  ${name}\n        ${process.env.TRACE ? err.stack : err.message}`);
      failures.push({ name, message: err.message });
    }
  }
  console.log(`\nsigning out: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
