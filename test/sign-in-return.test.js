'use strict';
/**
 * The sign-in page of a private brain, and the address it sends a visitor to afterwards (story security-auth-exposure
 * #31, ADR security-auth-exposure/0012).
 *
 * Stack-free. The address rule is asked directly. The page runs in Node (test/helpers/jsxRender.js) inside the real
 * ConfigProvider and AuthProvider, with a stand-in for the server that answers 401 to everything a visitor may not read.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, text, buttons, byText, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const ORIGIN = 'https://brain.example';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const safeNext = (...args) => require('../src/lib/signInReturn').safeNext(...args);

const WORDS = {
  title: 'Sign in',
  ask: 'This brain is private. Sign in as its owner or an admin.',
  signIn: 'Sign in',
  refused: "This account can't open this brain.",
  another: 'Use another account',
};
const OWNER = 'a'.repeat(64);
const STRANGER = 'b'.repeat(64);

/** The page at /sign-in<search>, for as long as `fn` runs. `signer`: whose key signs. `session`: who is signed in already.
 * `refuses`: a request the server answers 400, with this body. */
async function page({ search = '', hash = '', signer = OWNER, session = null, check = null, refuses = {} }, fn) {
  const saved = { fetch: globalThis.fetch, window: globalThis.window, document: globalThis.document, error: console.error };
  const state = { signer, session, requests: [], went: [], logged: [], reloads: 0, reloaded: null };
  const answer = (status, body) => ({ status, ok: status < 400, json: async () => { if (body === undefined) throw new SyntaxError('no body'); return body; } });
  const closed = () => answer(401, { success: false, code: 'sign-in-required', error: 'Sign in as the owner or an admin to open this.' });
  globalThis.fetch = async (url, options = {}) => {
    const request = `${options.method || 'GET'} ${url}`;
    state.requests.push(request);
    if (state.requests.length > 100) throw new Error('the page keeps asking');
    if (refuses[request]) return answer(400, refuses[request]);
    switch (request) {
      case 'GET /api/auth/status': return answer(200, { authenticated: !!state.session, pubkey: state.session });
      case 'POST /api/auth/verify-user': return answer(200, { authorized: true, challenge: 'c' });
      case 'POST /api/auth/login-user': state.session = JSON.parse(options.body).event.pubkey; return answer(200, { success: true });
      case 'POST /api/auth/logout': state.session = null; return answer(200, { success: true });
      case 'GET /api/read-access/check':
        if (check) return check(state, answer);
        return state.session === OWNER ? answer(204) : closed();
      default: return state.session === OWNER ? answer(200, { success: true, classification: 'owner', pubkey: OWNER }) : closed();
    }
  };
  globalThis.window = {
    location: { origin: ORIGIN, pathname: '/sign-in', search, hash, replace: (to) => state.went.push(to), reload: () => { state.reloads += 1; state.reloaded(); } },
    nostr: { getPublicKey: async () => state.signer, signEvent: async (event) => ({ ...event, id: 'i', sig: 's' }) },
  };
  // The page wears a skin on <html> (ADR tapestry-explorer-finish/0004; test/tapestry-explorer-linen.test.js).
  globalThis.document = { documentElement: { setAttribute() {}, removeAttribute() {} } };
  console.error = (...a) => state.logged.push(a.join(' '));
  try {
    let env;
    const load = async () => {
      env = jsxEnv();
      const { ConfigProvider } = env.load('ui/src/context/ConfigContext.jsx');
      const { AuthProvider } = env.load('ui/src/context/AuthContext.jsx');
      const SignIn = env.load('ui/src/pages/SignIn.jsx').default;
      await env.mount(env.h(ConfigProvider, {}, env.h(AuthProvider, {}, env.h(SignIn, {}))));
    };
    const noError = () => assert(env.errors.length === 0, `no error in the page; got ${show(env.errors.map(String))}`);
    await load();
    const button = (words) => {
      const found = buttons(env.tree).filter((b) => text(b) === words);
      assert(found.length === 1, `one button "${words}"; the page reads ${show(text(env.tree))}`);
      return found[0];
    };
    /** `words`: what the page says between its title and its button; null for nothing. */
    const reads = (words, buttonWords) => {
      assert(byText(env.tree, WORDS.title).some((n) => n.type === 'h1'), `the title is "${WORDS.title}"; the page reads ${show(text(env.tree))}`);
      if (words === null) assert(![WORDS.ask, WORDS.refused].some((w) => text(env.tree).includes(w)), `the page says neither sentence; it reads ${show(text(env.tree))}`);
      else assert(byText(env.tree, words).some((n) => n.type === 'p'), `the page says "${words}"; it reads ${show(text(env.tree))}`);
      assert(buttons(env.tree).length === 1 && !button(buttonWords).props.disabled, `its one button is "${buttonWords}", ready to press`);
    };
    /** Presses, and loads the page again when that is what the press led to. Its handler then never ends. */
    const pressOn = async (words) => {
      const { reloads } = state;
      await Promise.race([press(env, button(words)), new Promise((resolve) => { state.reloaded = resolve; })]);
      if (state.reloads === reloads) return;
      noError();
      await load();
    };
    await fn({ get env() { return env; }, state, reads, pressOn });
    noError();
    assert(state.logged.length === 0, `no error is logged; got ${show(state.logged)}`);
  } finally {
    Object.assign(globalThis, { fetch: saved.fetch, window: saved.window });
    if (saved.window === undefined) delete globalThis.window;
    if (saved.document === undefined) delete globalThis.document;
    else globalThis.document = saved.document;
    console.error = saved.error;
  }
}

// ── The address ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('a path in the app is kept, with its query and hash', () => {
  for (const next of ['/', '/tapestry', '/tapestry/concepts/abc?tab=json&q=a%20b#part', '/?q=x', '/#top', '/explorer?next=https://elsewhere.example/', '/sign-in-help', '/a//b', '/api/export']) {
    assert(safeNext(next, ORIGIN) === next, `${show(next)} is kept; got ${show(safeNext(next, ORIGIN))}`);
  }
  assert(safeNext('/a?x=1', 'http://127.0.0.1:7000') === '/a?x=1', 'on an origin with a port too');
});

test('an address on another site, or one that is not a path, leads to the first page', () => {
  const others = [
    undefined, null, '', 5, ['/a'], 'tapestry', '?q=x', '#top', ' /a', 'https://elsewhere.example/', `${ORIGIN}/a`, 'javascript:alert(1)',
    '//elsewhere.example', '///elsewhere.example', '/\\elsewhere.example', '\\\\elsewhere.example', '/a\\b', '/\t/elsewhere.example', '/a\nb', '/a\u0000', '/a\u007f',
    '/.//elsewhere.example', '/%2e//elsewhere.example', '/a/..//elsewhere.example',
    '/sign-in', '/sign-in?next=/a', '/sign-in#a', '/sign-in/', '/Sign-In', '/a/../sign-in', '/sign%2Din',
  ];
  for (const next of others) assert(safeNext(next, ORIGIN) === '/', `${show(next)} leads to "/"; got ${show(safeNext(next, ORIGIN))}`);
});

// ── The page ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the page says what to do, and asks for nothing that needs a sign-in', () => page({ search: '?next=/tapestry' }, async ({ state, reads }) => {
  reads(WORDS.ask, WORDS.signIn);
  assert(show(state.requests.slice().sort()) === show(['GET /api/assistant/pubkey', 'GET /api/auth/status', 'GET /api/owner/pubkey', 'GET /api/read-access/check', 'GET /api/relays', 'GET /api/status']),
    `before a sign-in the page asks once whether it may read, and the providers for the other five; got ${show(state.requests)}`);
  assert(state.went.length === 0, 'and it stays');
}));

test('after signing in, the visitor reaches the page asked for', async () => {
  await page({ search: `?next=${encodeURIComponent('/tapestry/concepts?q=a b#c')}` }, async ({ state, pressOn }) => {
    await pressOn(WORDS.signIn);
    assert(show(state.went) === show(['/tapestry/concepts?q=a%20b#c']), `one full page load, to the page asked for; got ${show(state.went)}`);
  });
  for (const search of ['', '?next=https%3A%2F%2Felsewhere.example%2F', '?next=//elsewhere.example', '?next=/sign-in']) {
    await page({ search }, async ({ state, pressOn }) => {
      await pressOn(WORDS.signIn);
      assert(show(state.went) === show(['/']), `${show(search)}: the first page; got ${show(state.went)}`);
    });
  }
});

test("the answer from before a sign-in says nothing about the account that signed in", async () => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const check = async (state, answer) => { if (state.session === null) return answer(401); await held; return answer(204); };
  await page({ search: '?next=/tapestry', check }, async ({ env, state, reads, pressOn }) => {
    reads(WORDS.ask, WORDS.signIn);
    await pressOn(WORDS.signIn);
    assert(text(env.tree) === '', `while the server is asked about the owner, the page is blank; it reads ${show(text(env.tree))}`);
    release();
    await env.settle();
    assert(show(state.went) === show(['/tapestry']), `then the owner goes on; got ${show(state.went)}`);
  });
});

test('someone already signed in who may read is sent on at once', () => page({ search: '?next=/tapestry', session: OWNER }, async ({ state }) => {
  assert(show(state.went) === show(['/tapestry']), `sent on without a press; got ${show(state.went)}`);
}));

test('a place after the # goes along to the page asked for: a browser keeps it through the redirect to this page', async () => {
  for (const [search, hash, to] of [['?next=%2Freading', '#/outline//b', '/reading#/outline//b'], ['?next=%2Freading%3Fq%3Da', '#b', '/reading?q=a#b'],
    ['?next=%2Freading%23a', '#b', '/reading#a'], ['', '#b', '/'], ['?next=%2Freading', '#setup=abc', '/reading'], ['?next=//elsewhere.example', '#b', '/']]) {
    await page({ search, hash, session: OWNER }, async ({ state }) => {
      assert(show(state.went) === show([to]), `${search}${hash} leads to ${to}; got ${show(state.went)}`);
    });
  }
});

test('a visitor who may read without a sign-in is sent on, and never reads that the brain is private', async () => {
  for (const session of [null, STRANGER]) {
    for (const [search, to] of [['?next=%2Ftapestry%3Fq%3Da', '/tapestry?q=a'], ['', '/'], ['?next=//elsewhere.example', '/']]) {
      let release;
      const held = new Promise((resolve) => { release = resolve; });
      const check = async (state, answer) => { await held; return answer(204); };
      await page({ search, session, check }, async ({ env, state }) => {
        const blank = (when) => assert(text(env.tree) === '' && buttons(env.tree).length === 0, `${when}, the page is blank; it reads ${show(text(env.tree))}`);
        assert(state.requests.filter((r) => r.endsWith('/check')).length === 1, `asked once; got ${show(state.requests)}`);
        blank('before the answer');
        release();
        await env.settle();
        blank('after it');
        assert(show(state.went) === show([to]), `${show(search)}: sent on to ${to}; got ${show(state.went)}`);
      });
    }
  }
});

test("a signed-in stranger reads that this account can't open the brain, and can use another", () => page({ search: '?next=/tapestry', session: STRANGER, signer: STRANGER }, async ({ state, reads, pressOn }) => {
  reads(WORDS.refused, WORDS.another);
  const asked = state.requests.filter((r) => r.endsWith('/check')).length;
  assert(asked === 1 && state.went.length === 0, `asked once, and stays; asked ${asked}, went ${show(state.went)}`);
  await pressOn(WORDS.another);
  assert(state.session === null && state.reloads === 1, `the session is ended, and the page loads again; it did ${state.reloads} times`);
  reads(WORDS.ask, WORDS.signIn);
  // The signer still holds the same account, and then the owner's.
  await pressOn(WORDS.signIn);
  reads(WORDS.refused, WORDS.another);
  await pressOn(WORDS.another);
  state.signer = OWNER;
  await pressOn(WORDS.signIn);
  assert(show(state.went) === show(['/tapestry']), `the owner goes on; got ${show(state.went)}`);
}));

test('without an answer the visitor stays, and can sign in again', async () => {
  let failing = true;
  const check = (state, answer) => { if (failing) throw new TypeError('no network'); return answer(204); };
  await page({ session: OWNER, check }, async ({ state, reads, pressOn }) => {
    reads(null, WORDS.signIn);
    assert(state.went.length === 0, 'stays');
    failing = false;
    await pressOn(WORDS.signIn);
    assert(show(state.went) === show(['/']), `goes on; got ${show(state.went)}`);
  });
  await page({ session: OWNER, check: (state, answer) => answer(502) }, async ({ reads }) => reads(null, WORDS.signIn));
});

test('a sign-in refused for want of HTTPS shows the server\'s sentence, and any other refusal the usual words', async () => {
  const error = 'The sentence of the server.';
  for (const [step, usual] of [['POST /api/auth/verify-user', 'You’re not authorized to sign in here.'], ['POST /api/auth/login-user', 'Sign-in was rejected. Please try again.']]) {
    for (const [body, shown, hidden] of [
      [{ success: false, code: 'https-required', error }, error, usual],
      [{ success: false, code: 'another', error }, usual, error],
      [{ success: false, message: 'What the server says.' }, 'What the server says.', usual],
    ]) {
      await page({ refuses: { [step]: body } }, async ({ env, state, pressOn }) => {
        await pressOn(WORDS.signIn);
        assert(byText(env.tree, shown).length > 0 && !text(env.tree).includes(hidden), `${step}, ${show(body)}: the page says ${show(shown)}; it reads ${show(text(env.tree))}`);
        assert(state.went.length === 0 && state.session === null, 'and the visitor stays, signed out');
      });
    }
  }
});

test('the app has the sign-in route outside the data layouts', () => {
  const app = fs.readFileSync(path.join(ROOT, 'ui/src/App.jsx'), 'utf8');
  const routes = app.slice(app.indexOf('createBrowserRouter(['));
  // Two spaces open a top-level route; a route inside a layout stands deeper.
  assert(new RegExp(`${NL}  \\{${NL}(?: {4}//[^${NL}]*${NL})*    path: '/sign-in',${NL}    element: <SignIn />,${NL}  \\},${NL}`).test(routes), 'a top-level route of its own, with the page and nothing around it');
  assert((routes.match(/sign-in/g) || []).length === 1, 'and no other');
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/'@tapestry\/signInReturn': signInReturnCore/.test(vite) && /include: \[.*signInReturn\\\.js/.test(vite), 'the build resolves the address rule');
});

async function run() {
  console.log(`${NL}=== the sign-in page ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}the sign-in page: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
