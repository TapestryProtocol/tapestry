'use strict';
/**
 * The owner's notice on a brain that an upgrade left public (story security-auth-exposure #31, ADR
 * security-auth-exposure/0012).
 *
 * Stack-free. The notice runs in Node (test/helpers/jsxRender.js) inside the real ConfigProvider and AuthProvider, as the
 * app mounts it. Its requests about the sign-in and the read access go to the real app (test/helpers/builtApp.js), with
 * the cookie of whoever is signed in; the providers' other requests get an empty answer.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { jsxEnv, text, all, buttons, press } = require('./helpers/jsxRender');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const SETTING = 'BRAINSTORM_READ_ACCESS';
const LEFT = 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC';
const OPEN = 'This brain is open to anyone with its address.';
const BUTTON = 'Make it private';
const SAVED = 'This brain is now private.';
const FAILED = "That didn't work. The brain is still open.";
const GET = 'GET /api/read-access';
const PUT = 'PUT /api/read-access';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const OWNER = makePerson();
const ADMIN = makePerson();
const STRANGER = makePerson();
const CONF = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`];

/** The real app on a brain whose first-start record holds the mark, for as long as `fn` runs. */
async function markedBrain({ env = {}, conf = [] }, fn) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'read-access-notice-'));
  const at = { settings: path.join(data, 'settings.json') };
  at.choose = (mode) => fs.writeFileSync(at.settings, show({ readAccess: { mode } }));
  // As the upgrade left it: no choice, and the record as the first start wrote it.
  at.unchoose = () => {
    fs.rmSync(at.settings, { force: true });
    fs.writeFileSync(path.join(data, 'read-access.json'), show({ mode: 'public', leftPublicByUpgrade: true, decidedAt: '2027-01-02T03:04:05.000Z' }));
  };
  at.unchoose();
  let app = null;
  try {
    app = await startBuiltApp({ conf: [...CONF, ...conf], env, data });
    at.app = app;
    at.cookies = new Map([[null, undefined]]);
    for (const who of [OWNER, ADMIN, STRANGER]) at.cookies.set(who, (await app.signIn(who)).cookie);
    at.answer = async () => (await app.ask({ path: '/api/read-access', cookie: at.cookies.get(OWNER) })).json;
    return await fn(at);
  } finally {
    if (app) await app.stop();
    fs.rmSync(data, { recursive: true, force: true });
  }
}

/**
 * One page load by `who`, for as long as `fn` runs. `onPut` stands between the notice's save and the app, and `onGet`
 * between the app and each question the notice asks after a save.
 */
async function page(at, who, fn, { onPut = (send) => send(), onGet = (send) => send() } = {}) {
  const saved = { fetch: globalThis.fetch, error: console.error };
  const state = { asked: [], bodies: [], logged: [] };
  globalThis.fetch = async (url, { method = 'GET', headers, body } = {}) => {
    const p = String(url);
    const send = async () => {
      const r = await at.app.ask({ method, path: p, headers, body, cookie: at.cookies.get(who) });
      return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => JSON.parse(r.text) };
    };
    if (p.startsWith('/api/read-access')) {
      state.asked.push(`${method} ${p}`);
      if (method === 'GET') return state.bodies.length ? onGet(send) : send();
      state.bodies.push(body);
      return onPut(send);
    }
    if (p.startsWith('/api/auth/')) return send();
    return { ok: true, status: 200, json: async () => ({}) };
  };
  console.error = (...a) => state.logged.push(a.join(' '));
  try {
    const env = jsxEnv();
    const { ConfigProvider } = env.load('ui/src/context/ConfigContext.jsx');
    const { AuthProvider } = env.load('ui/src/context/AuthContext.jsx');
    const Notice = env.load('ui/src/components/ReadAccessNotice.jsx').default;
    // The app's requests take real time: the page is still once none is under way after a settle.
    const real = globalThis.fetch;
    let open = 0;
    let done = 0;
    const pressed = [];
    globalThis.fetch = async (...a) => { open += 1; try { return await real(...a); } finally { open -= 1; done += 1; } };
    const still = async () => {
      const end = Date.now() + 20000;
      for (let before = -1; before !== done || open > 0;) {
        before = done;
        await new Promise((resolve) => setTimeout(resolve, 5));
        await env.settle();
        assert(Date.now() < end, 'the page never came to rest');
      }
    };
    await env.mount(env.h(ConfigProvider, {}, env.h(AuthProvider, {}, env.h(Notice, {}))));
    await still();
    const reads = (words, button, what) => {
      const b = buttons(env.tree);
      const got = `it reads ${show(text(env.tree))}`;
      assert(text(env.tree) === `${words}${button === null ? '' : BUTTON}`, `${what}: ${show(words)}; ${got}`);
      assert(all(env.tree, (n) => n.props && n.props.role === 'status').length === (words ? 1 : 0), `${what}: read out as a status`);
      if (button === null) assert(b.length === 0, `${what}: no button; ${got}`);
      else assert(b.length === 1 && !!b[0].props.disabled === (button === 'disabled'), `${what}: one button, ${button}; ${got}`);
    };
    // Presses the button and returns while the save may still be under way: press() itself waits for the save's end.
    const save = async () => { pressed.push(press(env, buttons(env.tree)[0])); await env.settle(); };
    await fn({ state, still, reads, save });
    await Promise.all(pressed);
    assert(env.errors.length === 0 && state.logged.length === 0, `no error in the page; got ${show([...env.errors.map(String), ...state.logged])}`);
  } finally {
    Object.assign(globalThis, { fetch: saved.fetch });
    console.error = saved.error;
  }
}

test('the notice shows to the owner alone, while the mark stands', () => markedBrain({}, async (at) => {
  await page(at, OWNER, async ({ state, reads }) => {
    reads(OPEN, 'ready', 'the owner');
    assert(show(state.asked) === show([GET]), `asked once; got ${show(state.asked)}`);
  });
  for (const [what, who] of [['an admin', ADMIN], ['a signed-in stranger', STRANGER], ['a visitor', null]]) {
    await page(at, who, async ({ state, reads }) => {
      reads('', null, what);
      assert(state.asked.length === 0, `${what}: nothing is asked; got ${show(state.asked)}`);
    });
  }
}));

test('with the mark set and the mode private, from any source, no notice shows', async () => {
  const none = async (at, source) => {
    const r = await at.answer();
    assert(r.mode === 'private' && r.source === source && r.leftPublicByUpgrade === false && r.leftPublicSince === null, `private, from ${source}, without the mark; got ${show(r)}`);
    await page(at, OWNER, async ({ state, reads }) => {
      reads('', null, `private, from ${source}`);
      assert(show(state.asked) === show([GET]), `control: it did ask; got ${show(state.asked)}`);
    });
  };
  const variable = { [LEFT]: '2027-05-06T07:08:09Z' };
  await markedBrain({ env: variable }, async (at) => {
    await page(at, OWNER, async ({ reads }) => reads(OPEN, 'ready', 'control: with the mark and no choice'));
    at.choose('private');
    await none(at, 'owner');
    fs.writeFileSync(at.settings, '{ broken');
    await none(at, 'unreadable');
  });
  await markedBrain({ env: { ...variable, [SETTING]: 'private' } }, (at) => none(at, 'environment'));
  await markedBrain({ env: variable, conf: [`export ${SETTING}="private"`] }, (at) => none(at, 'conf'));
});

test('saving either value ends it; a failed save says that the brain is still open', () => markedBrain({}, async (at) => {
  const failures = [
    ['a refusal', async () => ({ ok: false, status: 500, json: async () => ({ success: false }) })],
    ['no answer', async () => { throw new TypeError('no network'); }],
    ['an answer that names another mode', async () => ({ ok: true, status: 200, json: async () => ({ success: true, mode: 'public' }) })],
  ];
  for (const [what, fail] of failures) {
    let failing = true;
    await page(at, OWNER, async ({ state, still, reads, save }) => {
      await save();
      await still();
      reads(FAILED, 'ready', what);
      assert((await at.answer()).mode === 'public', `${what}: control: the brain is open`);
      failing = false;
      await save();
      await still();
      reads(SAVED, null, `${what}, then a save that works`);
      assert(show(state.bodies) === show([show({ mode: 'private' }), show({ mode: 'private' })]), `each save sends the one choice; got ${show(state.bodies)}`);
    }, { onPut: (send) => (failing ? fail() : send()) });
    assert((await at.answer()).source === 'owner', 'control: the choice is saved');
    at.unchoose();
  }

  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page(at, OWNER, async ({ state, still, reads, save }) => {
    await save();
    reads(OPEN, 'disabled', 'while the save is under way');
    release();
    await still();
    reads(SAVED, null, 'saved private');
    assert(show(state.asked) === show([GET, PUT]), `one question and one save; got ${show(state.asked)}`);
  }, { onPut: async (send) => { await held; return send(); } });
  await page(at, OWNER, async ({ reads }) => reads('', null, 'the next page load, saved private'));

  at.unchoose();
  await page(at, OWNER, async ({ reads }) => reads(OPEN, 'ready', 'control: the mark stands again'));
  const put = await at.app.ask({ method: 'PUT', path: '/api/read-access', body: { mode: 'public' }, cookie: at.cookies.get(OWNER) });
  assert(put.status === 200, `saved public; got ${put.status}`);
  await page(at, OWNER, async ({ reads }) => reads('', null, 'the next page load, saved public'));
}));

const LOST = [
  ['no answer', async () => { throw new TypeError('no network'); }],
  ['an answer that is not JSON', async () => ({ ok: false, status: 502, json: async () => JSON.parse('<html>') })],
  ['an answer that names no mode', async () => ({ ok: false, status: 502, json: async () => ({ error: 'bad gateway' }) })],
];

test('a save that went through is said to be private, also when its answer is lost', () => markedBrain({}, async (at) => {
  for (const [what, lose] of LOST) {
    await page(at, OWNER, async ({ state, still, reads, save }) => {
      await save();
      await still();
      assert((await at.answer()).mode === 'private', `${what}: control: the save went through`);
      reads(SAVED, null, what);
      assert(show(state.asked) === show([GET, PUT, GET]), `${what}: asked once after the save; got ${show(state.asked)}`);
    }, { onPut: async (send) => { await send(); return lose(); } });
    at.unchoose();
  }
}));

test('when the answer is lost and the brain is open, or nobody can say, the save is said to have failed', () => markedBrain({}, async (at) => {
  for (const [what, lose] of LOST) {
    for (const [then, onGet] of [['the brain is open', (send) => send()], ['the question is lost too', lose]]) {
      await page(at, OWNER, async ({ state, still, reads, save }) => {
        await save();
        await still();
        reads(FAILED, 'ready', `${what}, and ${then}`);
        assert(show(state.asked) === show([GET, PUT, GET]), `${what}, and ${then}: asked once after the save; got ${show(state.asked)}`);
      }, { onPut: lose, onGet });
    }
  }
}));

test('an answer that names the mode is gone by, whatever its status, and nothing more is asked', () => markedBrain({}, async (at) => {
  for (const [mode, words, button] of [['private', SAVED, null], ['public', FAILED, 'ready']]) {
    await page(at, OWNER, async ({ state, still, reads, save }) => {
      await save();
      await still();
      reads(words, button, `a 500 that says ${mode}`);
      assert(show(state.asked) === show([GET, PUT]), `nothing is asked after it; got ${show(state.asked)}`);
    }, { onPut: async () => ({ ok: false, status: 500, json: async () => ({ success: false, code: 'not-saved', mode }) }) });
  }
}));

test('it is mounted once', () => {
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const mounts = files(path.join(ROOT, 'ui/src')).filter((f) => /\.jsx?$/.test(f))
    .flatMap((f) => (fs.readFileSync(f, 'utf8').match(/<ReadAccessNotice\b/g) || []).map(() => path.relative(ROOT, f)));
  assert(show(mounts) === show(['ui/src/main.jsx']), `one mount, in main.jsx; got ${show(mounts)}`);
  const main = fs.readFileSync(path.join(ROOT, 'ui/src/main.jsx'), 'utf8');
  assert(/<AuthProvider>[^]*<ReadAccessNotice \/>[^]*<\/AuthProvider>/.test(main), 'inside AuthProvider, which knows who is signed in');
  assert(!/<App>[^]*<ReadAccessNotice/.test(main), 'and outside the pages');
});

async function run() {
  console.log(`${NL}=== the read access notice ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}the read access notice: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
