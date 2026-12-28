'use strict';
/**
 * The control on Settings → Accounts with which the owner opens and closes a brain (story security-auth-exposure #34, ADR
 * security-auth-exposure/0015). Browser half: tests/brainstorm/read-access-switch.spec.js.
 *
 * Stack-free. Who may ask the route is read from the route table and asked of the real app over HTTP
 * (test/helpers/builtApp.js). The Accounts tab and the notice of an upgrade run in Node (test/helpers/jsxRender.js) inside
 * the real ConfigProvider and AuthProvider, with the same app behind them and the cookie of whoever is signed in. The
 * providers' other requests get an empty answer.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { jsxEnv, text, all, lines, buttons, press } = require('./helpers/jsxRender');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const URL_PATH = '/api/read-access';
const GET = `GET ${URL_PATH}`;
const PUT = `PUT ${URL_PATH}`;

// Approved with the story, word for word.
const COPY = {
  label: 'Who can read this brain',
  private: 'Only me and my admins',
  public: 'Anyone with the address',
  starting: 'This is how this brain started. Change it here and your choice wins.',
  confirmPublic: 'Open this brain to anyone with its address? Anyone who has the address can read everything in it.',
  confirmPublicYes: 'Open it',
  confirmPublicNo: 'Keep it private',
  confirmPrivate: 'Make this brain private? Only you and your admins can read it after this.',
  confirmPrivateYes: 'Make it private',
  confirmPrivateNo: 'Keep it open',
  ownerOnly: 'Only the owner can change this.',
  unreadable: "This brain's settings can't be read, so it is staying private.",
  failedPrefix: "Couldn't change it: ",
  loadFailedPrefix: "Couldn't read this brain's setting: ",
};
const NOTICE_OPEN = 'This brain is open to anyone with its address.';
const NOTICE_SAVED = 'This brain is now private.';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
const said = (r) => `${r.status} ${r.text.slice(0, 200)}`;

const OWNER = makePerson();
const ADMIN = makePerson();
const STRANGER = makePerson();
const CONF = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`];

/** The real app on a brain that starts as `mode`, with the mark of an upgrade when `marked`, for as long as `fn` runs. */
async function brain({ mode, marked = false }, fn) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'read-access-switch-'));
  const at = { settings: path.join(data, 'settings.json') };
  /** As it started: no choice saved. */
  at.restart = () => {
    fs.rmSync(at.settings, { force: true });
    fs.writeFileSync(path.join(data, 'read-access.json'), show({ mode, leftPublicByUpgrade: marked, decidedAt: '2027-01-02T03:04:05.000Z' }));
  };
  at.restart();
  let app = null;
  try {
    app = await startBuiltApp({ conf: CONF, data });
    at.app = app;
    at.cookies = new Map([[null, undefined]]);
    for (const who of [OWNER, ADMIN, STRANGER]) at.cookies.set(who, (await app.signIn(who)).cookie);
    at.state = async () => {
      const { mode: now, source } = (await app.ask({ path: URL_PATH, direct: true })).json;
      return `${now}, ${source}`;
    };
    return await fn(at);
  } finally {
    if (app) await app.stop();
    fs.rmSync(data, { recursive: true, force: true });
  }
}

/**
 * The Accounts tab and the notice, as `who` sees them, for as long as `fn` runs. `onGet` and `onPut` stand between the page
 * and the app for the read access alone.
 */
async function page(at, who, fn, { onGet = (send) => send(), onPut = (send) => send() } = {}) {
  const kept = { fetch: globalThis.fetch, error: console.error };
  const state = { asked: [], cached: [], bodies: [], logged: [], focused: [] };
  let open = 0;
  let done = 0;
  const answer = async (url, { method = 'GET', headers, body, cache } = {}) => {
    const p = String(url);
    const send = async () => {
      const r = await at.app.ask({ method, path: p, headers, body, cookie: at.cookies.get(who) });
      return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => JSON.parse(r.text) };
    };
    if (p === URL_PATH) {
      state.asked.push(`${method} ${p}`);
      if (cache !== 'no-store') state.cached.push(`${method} ${p}`);
      if (method === 'GET') return onGet(send);
      state.bodies.push(body);
      return onPut(send);
    }
    if (p.startsWith('/api/auth/')) return send();
    return { ok: true, status: 200, json: async () => ({}) };
  };
  globalThis.fetch = async (...a) => { open += 1; try { return await answer(...a); } finally { open -= 1; done += 1; } };
  console.error = (...a) => state.logged.push(a.join(' '));
  try {
    // As React does when it commits a tree: a ref holds its element.
    const onCommit = (tree) => all(tree, (n) => n.props && n.props.ref)
      .forEach((n) => { n.props.ref.current = { focus: () => state.focused.push(n.props.value) }; });
    const env = jsxEnv({ onCommit });
    const { ConfigProvider } = env.load('ui/src/context/ConfigContext.jsx');
    const { AuthProvider } = env.load('ui/src/context/AuthContext.jsx');
    const Notice = env.load('ui/src/components/ReadAccessNotice.jsx').default;
    const Accounts = env.load('ui/src/pages/settings/AccountSettings.jsx').default;
    const tab = env.h(Accounts, { settings: { signUp: { open: false } }, onSave: async () => {} });
    const still = async () => {
      const end = Date.now() + 20000;
      for (let before = -1; before !== done || open > 0;) {
        before = done;
        await new Promise((resolve) => setTimeout(resolve, 5));
        await env.settle();
        assert(Date.now() < end, 'the page never came to rest');
      }
    };
    await env.mount(env.h(ConfigProvider, {}, env.h(AuthProvider, {}, env.h(Notice, {}), env.h('main', {}, tab))));
    await still();

    const main = () => all(env.tree, (n) => n.type === 'main')[0];
    const control = () => main().children[0];
    const notice = () => text(all(env.tree, (n) => n.props && n.props.className === 'bs-read-access-notice')[0]);
    const radio = (mode) => all(control(), (n) => n.type === 'input' && n.props.value === mode)[0];
    const has = (words) => text(control()).includes(words);
    const question = () => all(control(), (n) => n.props && n.props.role === 'alertdialog')[0] || null;
    /** What the control shows: which choice, whether it can be changed, and whether it asks. */
    const shows = (mode, { enabled = true, asks = null } = {}, what = '') => {
      const got = { private: !!radio('private').props.checked, public: !!radio('public').props.checked, enabled: !radio('private').props.disabled && !radio('public').props.disabled, asks: question() && text(question().children[0]) };
      const want = { private: mode === 'private', public: mode === 'public', enabled, asks };
      assert(show(got) === show(want), `${what}: the control shows ${show(want)}; got ${show(got)}`);
      const known = Object.values(COPY);
      const other = lines(control()).filter((l) => !known.includes(l) && !l.startsWith(COPY.failedPrefix) && !l.startsWith(COPY.loadFailedPrefix));
      assert(other.length === 0, `${what}: the control says nothing but its copy; got ${show(other)}`);
    };
    const choose = async (mode) => { radio(mode).props.onChange({ target: { value: mode, checked: true } }); await env.settle(); };
    const button = (words, inside = control()) => buttons(inside).find((b) => text(b) === words);
    const pressing = [];
    /** Presses a button and returns at once; still() waits for what it started. */
    const start = async (words, inside) => {
      const b = button(words, inside);
      assert(b, `there is a button that says ${show(words)}; got ${show(buttons(inside || control()).map(text))}`);
      pressing.push(press(env, b).then(() => null, (err) => err));
      await env.settle();
    };
    const answerWith = async (words, inside) => { await start(words, inside); await still(); };
    await fn({ env, state, main, control, notice, radio, has, question, shows, choose, button, start, answerWith, still });
    const failed = (await Promise.all(pressing)).filter(Boolean);
    assert(state.cached.length === 0, `no answer about the read access may come from a cache; got ${show(state.cached)}`);
    assert(env.errors.length === 0 && failed.length === 0 && state.logged.length === 0, `no error in the page; got ${show([...env.errors.map(String), ...failed.map(String), ...state.logged])}`);
  } finally {
    globalThis.fetch = kept.fetch;
    console.error = kept.error;
  }
}

const reply = (status, body) => async () => ({ ok: status < 300, status, json: async () => body });

// ── Who may ask the route ─────────────────────────────────────────────────────────────────────────────────────────────

test('the route table: the owner and admins read it, and the owner alone saves', () => {
  const { ROUTE_ACCESS, resolveRouteAccess } = require('../src/middleware/routeAccess');
  assert(show(ROUTE_ACCESS[GET]) === show({ access: 'owner', kind: 'read' }), `the read; got ${show(ROUTE_ACCESS[GET])}`);
  assert(show(ROUTE_ACCESS[PUT]) === show({ access: 'owner-only', kind: 'action' }), `the save; got ${show(ROUTE_ACCESS[PUT])}`);
  for (const [method, access] of [['GET', 'owner'], ['HEAD', 'owner'], ['PUT', 'owner-only']]) assert(resolveRouteAccess(method, URL_PATH) === access, `${method} resolves to ${access}`);
});

test('the real app: who reads and who saves, on a private brain and on a public one', async () => {
  for (const [mode, other] of [['private', 'public'], ['public', 'private']]) {
    await brain({ mode }, async (at) => {
      const elsewhere = { Origin: 'https://elsewhere.example' };
      const callers = [
        // who, the request's own part, the read's status, the save's status
        ['the owner', { cookie: at.cookies.get(OWNER) }, 200, 200],
        ['a direct local caller', { direct: true }, 200, 200],
        ['an admin', { cookie: at.cookies.get(ADMIN) }, 200, 403],
        ['a guest', { cookie: at.cookies.get(STRANGER) }, mode === 'private' ? 401 : 403, mode === 'private' ? 401 : 403],
        ['a signed-out caller', {}, 401, 401],
        ["another origin with the owner's cookie", { cookie: at.cookies.get(OWNER), headers: elsewhere }, 401, 401],
        ["another origin with an admin's cookie", { cookie: at.cookies.get(ADMIN), headers: elsewhere }, 401, 401],
        ['another origin, called locally', { direct: true, headers: elsewhere }, 401, 401],
      ];
      for (const [who, caller, reads, saves] of callers) {
        const what = `${who}, on a ${mode} brain`;
        at.restart();
        const read = await at.app.ask({ path: URL_PATH, ...caller });
        assert(read.status === reads, `${what}, reads: ${reads}; got ${said(read)}`);
        if (reads === 200) assert(read.json.mode === mode && read.json.source === 'first-start', `${what}, sees the state; got ${said(read)}`);
        else assert(!read.text.includes('first-start') && !('mode' in read.json) && !('source' in read.json), `${what}, learns nothing; got ${said(read)}`);
        const save = await at.app.ask({ method: 'PUT', path: URL_PATH, body: { mode: other }, ...caller });
        assert(save.status === saves, `${what}, saves: ${saves}; got ${said(save)}`);
        const want = saves === 200 ? `${other}, owner` : `${mode}, first-start`;
        assert(await at.state() === want, `${what}: afterwards it is ${want}; got ${await at.state()}`);
      }
    });
  }
});

// ── The words and the place ───────────────────────────────────────────────────────────────────────────────────────────

test('the copy, word for word', () => {
  const { READ_ACCESS_COPY } = jsxEnv({ stubs: () => ({ 'context/AuthContext': { useAuth: () => ({}) } }) }).load('ui/src/pages/settings/ReadAccessSwitch.jsx');
  assert(show(Object.keys(READ_ACCESS_COPY).sort()) === show(Object.keys(COPY).sort()), `the same strings and no other; got ${show(Object.keys(READ_ACCESS_COPY))}`);
  for (const [k, words] of Object.entries(COPY)) assert(READ_ACCESS_COPY[k] === words, `${k}: ${show(words)}; got ${show(READ_ACCESS_COPY[k])}`);
});

test('it stands on the Accounts tab above Open sign-up: two labelled choices under one name', () => brain({ mode: 'private' }, (at) => page(at, OWNER, async ({ main, control, radio }) => {
  const blocks = main().children;
  assert(blocks.length === 2 && text(blocks[0]).startsWith(COPY.label) && text(blocks[1]).trim().startsWith('Open sign-up'), `first this control, then Open sign-up; got ${show(blocks.map(text))}`);
  const group = all(control(), (n) => n.props && n.props.role === 'radiogroup')[0];
  const label = all(control(), (n) => n.props && n.props.id === group.props['aria-labelledby'])[0];
  assert(text(label) === COPY.label, `the group is named; got ${show(text(label))}`);
  const labels = all(group, (n) => n.type === 'label');
  assert(show(labels.map((l) => text(l).trim())) === show([COPY.private, COPY.public]), `two choices; got ${show(labels.map(text))}`);
  assert(show(labels.map((l) => l.children[0].props.value)) === show(['private', 'public']), 'each label holds its own choice');
  assert(radio('private').props.type === 'radio' && radio('private').props.name === radio('public').props.name, 'one group of radio buttons');
  assert(all(control(), (n) => n.type === 'input').length === 2, 'and no other field');
})));

test('the starting line shows to the owner alone, while the source is neither the owner nor unreadable', () => brain({ mode: 'private' }, async (at) => {
  for (const [who, person] of [['the owner', OWNER], ['an admin', ADMIN]]) {
    for (const mode of ['private', 'public']) {
      for (const source of ['environment', 'conf', 'first-start', 'default', 'owner', ...(mode === 'private' ? ['unreadable'] : [])]) {
        await page(at, person, async ({ shows, has }) => {
          const what = `${who}, ${mode}, ${source}`;
          const starting = person === OWNER && source !== 'owner' && source !== 'unreadable';
          shows(mode, { enabled: person === OWNER }, what);
          assert(has(COPY.starting) === starting, `${what}: the starting line ${starting ? 'shows' : 'does not show'}`);
          assert(has(COPY.unreadable) === (source === 'unreadable'), `${what}: the unreadable line`);
          assert(has(COPY.ownerOnly) === (person === ADMIN), `${what}: only an admin is told that they can't`);
        }, { onGet: reply(200, { success: true, mode, source, leftPublicByUpgrade: false, leftPublicSince: null }) });
      }
    }
  }
}));

// ── What the owner does ───────────────────────────────────────────────────────────────────────────────────────────────

test('it asks once before each change, and only the answer that agrees sends the save', async () => {
  const cases = [
    ['private', 'public', COPY.confirmPublic, COPY.confirmPublicYes, COPY.confirmPublicNo],
    ['public', 'private', COPY.confirmPrivate, COPY.confirmPrivateYes, COPY.confirmPrivateNo],
  ];
  for (const [mode, other, words, yes, no] of cases) {
    await brain({ mode }, (at) => page(at, OWNER, async ({ env, state, question, shows, choose, answerWith, has }) => {
      shows(mode, {}, 'at first');
      await choose(mode);
      shows(mode, {}, 'its own value is no question');
      const key = async (k) => { question().props.onKeyDown({ key: k }); await env.settle(); };
      const quits = [['the other answer', () => answerWith(no)], ['Escape', () => key('Escape')]];
      for (const [how, quit] of quits) {
        await choose(other);
        shows(mode, { asks: words }, 'while it asks');
        const b = buttons(question());
        assert(show(b.map(text)) === show([yes, no]), `two answers; got ${show(b.map(text))}`);
        assert(!b[0].props.autoFocus && b[1].props.autoFocus === true, 'the answer that changes nothing has the focus');
        assert(all(question(), (n) => n.props.id === question().props['aria-labelledby']).map(text).join() === words, 'the question names the dialog');
        await key('a');
        shows(mode, { asks: words }, 'another key leaves it');
        assert(state.bodies.length === 0, 'nothing is sent while it asks');
        const before = state.focused.length;
        await quit();
        shows(mode, {}, how);
        assert(show(state.focused.slice(before)) === show([mode]), `${how}: the focus goes back to the choice in force; got ${show(state.focused)}`);
      }
      assert(state.bodies.length === 0 && await at.state() === `${mode}, first-start`, `nothing was sent or changed; got ${show(state.bodies)}`);

      await choose(other);
      const reads = state.asked.length;
      await answerWith(yes);
      shows(other, {}, 'saved');
      assert(show(state.bodies) === show([show({ mode: other })]), `one save; got ${show(state.bodies)}`);
      assert(show(state.asked.slice(reads)) === show([PUT, GET]), `the save, then the state again; got ${show(state.asked.slice(reads))}`);
      assert(state.focused.at(-1) === other, 'the focus is on the new choice');
      assert(!has(COPY.starting) && !has(COPY.failedPrefix), 'the choice is the owner\'s now');
      assert(await at.state() === `${other}, owner`, `the server has it; got ${await at.state()}`);
    }));
  }
});

test('it shows what the server says after a save, not what was asked for', () => brain({ mode: 'private' }, async (at) => {
  let gets = 0;
  await page(at, OWNER, async ({ choose, answerWith, shows, has }) => {
    await choose('public');
    await answerWith(COPY.confirmPublicYes);
    shows('private', {}, 'the state read after the save');
    assert(has(COPY.starting), 'with its source');
  }, { onGet: (send) => ((gets += 1) > 2 ? reply(200, { success: true, mode: 'private', source: 'environment' })() : send()) });
}));

test('of two reads the later one counts, whichever is answered first', () => brain({ mode: 'private' }, async (at) => {
  const queue = [];
  await page(at, OWNER, async ({ env, shows, still }) => {
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    queue.push(async () => { await held; return reply(200, { success: true, mode: 'private', source: 'owner' })(); }, reply(200, { success: true, mode: 'public', source: 'owner' }));
    const { sayReadAccessSaved } = env.load('ui/src/utils/readAccessSaved.js');
    sayReadAccessSaved();
    sayReadAccessSaved();
    await env.settle();
    shows('public', {}, 'the later read');
    release();
    await still();
    shows('public', {}, 'after the earlier one is answered');
  }, { onGet: (send) => (queue.shift() || send)() });
}));

test('while a save is under way nothing else can be pressed', () => brain({ mode: 'private' }, async (at) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page(at, OWNER, async ({ env, state, question, shows, choose, start, still }) => {
    await choose('public');
    await start(COPY.confirmPublicYes);
    shows('private', { enabled: false, asks: COPY.confirmPublic }, 'under way');
    assert(buttons(question()).every((b) => b.props.disabled), 'both answers wait');
    question().props.onKeyDown({ key: 'Escape' });
    const again = buttons(question())[0].props.onClick(); // not awaited: a second save would wait too
    await env.settle();
    assert(state.bodies.length === 1, `one save is sent; got ${state.bodies.length}`);
    shows('private', { enabled: false, asks: COPY.confirmPublic }, 'still under way');
    release();
    await still();
    await again;
    shows('public', {}, 'done');
    assert(state.bodies.length === 1, `one save; got ${state.bodies.length}`);
  }, { onPut: async (send) => { await held; return send(); } });
}));

test('a refused or failed save leaves it as it was and says why; a lost answer is checked', () => brain({ mode: 'private' }, async (at) => {
  const lose = async () => { throw new TypeError('no network'); };
  const cases = [
    ['a refusal', reply(403, { success: false, error: 'Only the owner can do this.' }), 'Only the owner can do this.'],
    ['a 200 that names no mode', reply(200, {}), 'HTTP 200'],
    ['no answer', lose, 'no network'],
    ['an answer that is not JSON', async () => ({ ok: false, status: 502, json: async () => JSON.parse('<html>') }), 'HTTP 502'],
  ];
  for (const [what, onPut, why] of cases) {
    let failing = true;
    await page(at, OWNER, async ({ state, shows, choose, answerWith, has, control }) => {
      await choose('public');
      await answerWith(COPY.confirmPublicYes);
      shows('private', {}, what);
      const line = all(control(), (n) => n.props && n.props.role === 'status').map(text);
      assert(show(line) === show([`${COPY.failedPrefix}${why}`]), `${what}: says why; got ${show(line)}`);
      assert(await at.state() === 'private, first-start', `${what}: control: nothing changed`);
      failing = false;
      await choose('public');
      assert(!has(COPY.failedPrefix), `${what}: the line goes with the next question`);
      await answerWith(COPY.confirmPublicYes);
      shows('public', {}, `${what}, then a save that works`);
      assert(state.bodies.length === 2, 'two saves');
    }, { onPut: (send) => (failing ? onPut(send) : send()) });
    at.restart();
  }
  await page(at, OWNER, async ({ shows, choose, answerWith, has }) => {
    await choose('public');
    await answerWith(COPY.confirmPublicYes);
    shows('public', {}, 'the save went through and its answer was lost');
    assert(!has(COPY.failedPrefix), 'so nothing failed');
  }, { onPut: async (send) => { await send(); return lose(); } });
}));

test('a save whose answer is lost, and the read after it too, shows neither choice until a read goes well', () => brain({ mode: 'private' }, async (at) => {
  const lose = async () => { throw new TypeError('no network'); };
  for (const [what, onPut] of [['the answer is lost', async (send) => { await send(); return lose(); }], ['the answer comes', (send) => send()]]) {
    at.restart();
    let down = false;
    await page(at, OWNER, async ({ env, shows, choose, answerWith, has, still }) => {
      shows('private', {}, 'control: before');
      await choose('public');
      down = true;
      await answerWith(COPY.confirmPublicYes);
      assert(await at.state() === 'public, owner', `${what}: control: the brain is open`);
      shows(null, { enabled: false }, `${what}, and nothing can be read`);
      assert(has(`${COPY.loadFailedPrefix}no network`), `${what}: says so`);
      assert(!has(COPY.starting), `${what}: and claims nothing about the source`);
      down = false;
      env.load('ui/src/utils/readAccessSaved.js').sayReadAccessSaved();
      await still();
      shows('public', {}, `${what}, then a read that goes well`);
      assert(!has(COPY.loadFailedPrefix) && !has(COPY.failedPrefix), `${what}: no failure line is left`);
      await choose('private');
      shows('public', { asks: COPY.confirmPrivate }, 'control: a question');
      down = true;
      env.load('ui/src/utils/readAccessSaved.js').sayReadAccessSaved();
      await still();
      shows(null, { enabled: false }, `${what}, then a read that fails while a question is open`);
    }, { onPut, onGet: (send) => (down ? lose() : send()) });
  }
}));

test('a save whose answer is lost says that it failed only when the server says so', () => brain({ mode: 'private' }, async (at) => {
  const lose = async () => { throw new TypeError('no network'); };
  const refuse = reply(500, { success: false, error: 'no' });
  for (const [what, onPut, reads, line] of [
    ['the answer and the read are lost', lose, false, null],
    ['the answer is lost and the read shows the other mode', lose, true, 'no network'],
    ['the server refuses and the read is lost', refuse, false, 'no'],
  ]) {
    let down = false;
    await page(at, OWNER, async ({ shows, choose, answerWith, has }) => {
      await choose('public');
      down = !reads;
      await answerWith(COPY.confirmPublicYes);
      shows(reads ? 'private' : null, { enabled: reads }, what);
      assert(has(COPY.loadFailedPrefix) === !reads, `${what}: the load-failed line shows only when the read fails`);
      assert(line ? has(`${COPY.failedPrefix}${line}`) : !has(COPY.failedPrefix), `${what}: ${line ? 'says that the save failed' : "doesn't say that the save failed"}`);
    }, { onPut, onGet: (send) => (down ? lose() : send()) });
  }
}));

test('a refusal is a refusal, also when the state is already what was asked for', () => brain({ mode: 'private' }, (at) => page(at, OWNER, async ({ shows, choose, answerWith, has }) => {
  await choose('public');
  await answerWith(COPY.confirmPublicYes);
  shows('public', {}, 'the state in force');
  assert(has(`${COPY.failedPrefix}no`), 'and the refusal is said');
}, { onPut: async (send) => { await send(); return reply(500, { success: false, error: 'no' })(); } })));

test('a save the server refuses for its own reason shows its sentence and the state in force', () => brain({ mode: 'private' }, (at) => page(at, OWNER, async ({ shows, choose, answerWith, has }) => {
  fs.writeFileSync(at.settings, '{ broken');
  await choose('public');
  await answerWith(COPY.confirmPublicYes);
  shows('private', {}, 'the settings file can\'t be read');
  assert(has(`${COPY.failedPrefix}This instance's settings file can't be read, so nothing was changed.`), 'the server\'s sentence');
  assert(has(COPY.unreadable), 'and the state says it too');
})));

test("a setting that can't be read is said, and nothing can be chosen", () => brain({ mode: 'private' }, async (at) => {
  const cases = [
    [reply(500, { success: false, error: "The read access can't be shown." }), "The read access can't be shown."],
    [reply(200, { success: true, mode: 'other' }), 'HTTP 200'],
    [async () => { throw new TypeError('no network'); }, 'no network'],
  ];
  for (const [onGet, why] of cases) {
    // The notice asks the same route and says nothing when it gets no answer.
    await page(at, OWNER, async ({ state, shows, choose, has }) => {
      shows(null, { enabled: false }, why);
      assert(has(`${COPY.loadFailedPrefix}${why}`), `says why: ${why}`);
      assert(!has(COPY.starting), 'and claims nothing about the source');
      await choose('public');
      shows(null, { enabled: false }, `${why}, after a press`);
      assert(state.bodies.length === 0, 'nothing is sent');
    }, { onGet });
  }
}));

test('the owner who closes the brain stays signed in and stays on the page', () => brain({ mode: 'public' }, (at) => page(at, OWNER, async ({ choose, answerWith, shows, main }) => {
  await choose('private');
  await answerWith(COPY.confirmPrivateYes);
  shows('private', {}, 'closed');
  assert(text(main()).includes('Open sign-up'), 'the tab is still there');
  const cookie = at.cookies.get(OWNER);
  const status = await at.app.ask({ path: '/api/auth/status', cookie });
  assert(status.json.authenticated === true && status.json.pubkey === OWNER.pubkey, `signed in; got ${said(status)}`);
  assert((await at.app.ask({ path: '/api/settings', cookie })).status === 200, 'and may read');
  assert((await at.app.ask({ path: '/api/settings' })).status === 401, 'control: a visitor may not');
})));

// ── What an admin sees ────────────────────────────────────────────────────────────────────────────────────────────────

test('an admin sees the state, disabled, and can send nothing', async () => {
  for (const [mode, other] of [['private', 'public'], ['public', 'private']]) {
    await brain({ mode }, (at) => page(at, ADMIN, async ({ state, shows, choose, has }) => {
      shows(mode, { enabled: false }, 'an admin');
      assert(has(COPY.ownerOnly), 'told that only the owner can change it');
      await choose(other);
      shows(mode, { enabled: false }, 'after a press');
      assert(show(state.asked) === show([GET]), `one read and nothing more; got ${show(state.asked)}`);
    }));
  }
});

/** The component of `file` alone, with `who.user` signed in and a server that answers `mode`; `fn` gets the requests so far. */
async function alone(file, who, fn, { mode = 'private', stubs = {} } = {}) {
  const kept = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url, { method = 'GET' } = {}) => { asked.push(`${method} ${url}`); return reply(200, { success: true, mode, source: 'owner', leftPublicByUpgrade: false })(); };
  const env = jsxEnv({ stubs: () => ({ 'context/AuthContext': { useAuth: () => who }, ...stubs }) });
  try {
    await env.mount(env.h(env.load(file).default, {}));
    await fn({ env, asked });
    assert(env.errors.length === 0, `no error; got ${env.errors.map(String)}`);
  } finally { globalThis.fetch = kept; }
}
const CONTROL = 'ui/src/pages/settings/ReadAccessSwitch.jsx';
const NOTICE = 'ui/src/components/ReadAccessNotice.jsx';

test('an answer to an open question sends nothing once the person is no longer the owner', async () => {
  const who = { user: { classification: 'owner' } };
  await alone(CONTROL, who, async ({ env, asked }) => {
    all(env.tree, (n) => n.type === 'input' && n.props.value === 'public')[0].props.onChange();
    await env.settle();
    who.user = { classification: 'admin' };
    env.load('ui/src/utils/readAccessSaved.js').sayReadAccessSaved(); // it reads, so it draws itself anew
    await env.settle();
    const yes = buttons(env.tree).find((b) => text(b) === COPY.confirmPublicYes);
    assert(yes && text(env.tree).includes(COPY.ownerOnly), 'control: the question is open and the person is an admin');
    await press(env, yes);
    assert(!asked.includes(PUT), `nothing is sent; got ${show(asked)}`);
  });
});

test('the control and the notice stop listening when they leave the page', async () => {
  const who = { user: { classification: 'owner' } };
  await alone(CONTROL, who, async ({ env, asked }) => {
    const { sayReadAccessSaved } = env.load('ui/src/utils/readAccessSaved.js');
    sayReadAccessSaved();
    await env.settle();
    assert(show(asked) === show([GET, GET]), `control: on the page it reads again; got ${show(asked)}`);
    await env.mount(env.h('p', {}));
    sayReadAccessSaved();
    await env.settle();
    assert(asked.length === 2, `the control has left and asks nothing; got ${show(asked)}`);
  });
  // The notice asks nothing when it hears a save, so what it listens with is counted.
  const listening = new Set();
  const stubs = { 'utils/readAccessSaved': { onReadAccessSaved: (fn) => { listening.add(fn); return () => listening.delete(fn); }, sayReadAccessSaved() {} } };
  await alone(NOTICE, who, async ({ env, asked }) => {
    assert(listening.size === 1 && show(asked) === show([GET]), `control: on the page it listens; got ${listening.size}, ${show(asked)}`);
    await env.mount(env.h('p', {}));
    assert(listening.size === 0 && asked.length === 1, `the notice has left and listens no more; got ${listening.size}, ${show(asked)}`);
  }, { stubs });
});

test('the choice in force stands out when the control is disabled, and the question wears the classes of the app', () => brain({ mode: 'private' }, async (at) => {
  const css = ['ui/src/styles.css', 'ui/src/pages/settings/ReadAccessSwitch.css'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join(NL);
  const classes = (n) => (n.props.className || '').split(' ').filter(Boolean);
  const styled = (n) => {
    const bare = classes(n).filter((c) => !new RegExp(`\\.${c}(?![\\w-])[^{}]*\\{`).test(css));
    assert(classes(n).length > 0 && bare.length === 0, `every class has a rule in the stylesheets; got ${show(classes(n))}, without one ${show(bare)}`);
  };
  const looks = (control, want, what) => {
    const labels = all(control(), (n) => n.type === 'label');
    labels.forEach(styled);
    assert(labels.every((l) => classes(l).includes('radio-label')), `${what}: both choices are the app's radio labels`);
    const got = labels.map((l) => classes(l).filter((c) => c.startsWith('is-')).join(' '));
    assert(show(got) === show(want), `${what}: private, public look ${show(want)}; got ${show(got)}`);
  };
  await page(at, ADMIN, async ({ control }) => looks(control, ['is-in-force', 'is-dimmed'], 'an admin'));
  await page(at, OWNER, async ({ control }) => looks(control, ['is-dimmed', 'is-dimmed'], 'a state that is not known'), { onGet: reply(500, { success: false, error: 'no' }) });
  await page(at, OWNER, async ({ control, choose, button }) => {
    looks(control, ['is-in-force', ''], 'the owner');
    await choose('public');
    const [yes, no] = [button(COPY.confirmPublicYes), button(COPY.confirmPublicNo)];
    assert(show([classes(yes), classes(no)]) === show([['btn'], ['btn', 'btn-primary']]), `the answer that changes nothing is the primary one; got ${show([classes(yes), classes(no)])}`);
    const row = all(control(), (n) => n.children && n.children.includes(yes) && n.children.includes(no))[0];
    [yes, no, row].forEach(styled);
  });
}));

// ── The notice of an upgrade ──────────────────────────────────────────────────────────────────────────────────────────

test('the notice follows a save of either value, and the control follows a save in the notice', () => brain({ mode: 'public', marked: true }, async (at) => {
  await page(at, OWNER, async ({ notice, choose, answerWith, shows }) => {
    assert(notice().startsWith(NOTICE_OPEN), `control: the notice stands; got ${show(notice())}`);
    await choose('private');
    assert(notice().startsWith(NOTICE_OPEN), 'and stands while the control asks');
    await answerWith(COPY.confirmPrivateYes);
    shows('private', {}, 'closed in Settings');
    assert(notice() === '', `the notice is gone; got ${show(notice())}`);
    await choose('public');
    await answerWith(COPY.confirmPublicYes);
    shows('public', {}, 'opened by the owner');
    assert(notice() === '', `an owner who opened the brain is not told that it is open; got ${show(notice())}`);
  });
  at.restart();

  let refuse = true;
  await page(at, OWNER, async ({ env, notice, choose, answerWith, shows, has }) => {
    await choose('private');
    await answerWith(COPY.confirmPrivateYes);
    assert(notice().startsWith(NOTICE_OPEN), 'a refused save leaves the notice');
    assert(has(`${COPY.failedPrefix}no`), 'and the control says that it failed');
    refuse = false;
    await answerWith('Make it private', all(env.tree, (n) => n.props && n.props.className === 'bs-read-access-notice')[0]);
    shows('private', {}, 'saved in the notice');
    assert(!has(COPY.failedPrefix), 'and the control no longer says that a save failed');
  }, { onPut: (send) => (refuse ? reply(500, { success: false, error: 'no' })() : send()) });
  at.restart();

  await page(at, OWNER, async ({ env, state, notice, choose, answerWith, shows }) => {
    await choose('private');
    const inNotice = all(env.tree, (n) => n.props && n.props.className === 'bs-read-access-notice')[0];
    await answerWith('Make it private', inNotice);
    assert(notice() === NOTICE_SAVED, `the notice says so; got ${show(notice())}`);
    shows('private', {}, 'the control follows, and drops the question that has no point now');
    assert(state.bodies.length === 1, 'one save');
    await choose('public');
    await answerWith(COPY.confirmPublicYes);
    assert(notice() === '', `the notice no longer says that it is private; got ${show(notice())}`);
  });
}));

test("a notice's question that is answered after a save says nothing", async () => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const env = jsxEnv({ stubs: () => ({ 'context/AuthContext': { useAuth: () => ({ user: { classification: 'owner' } }) } }) });
  const kept = globalThis.fetch;
  globalThis.fetch = async () => {
    await held;
    return { ok: true, status: 200, json: async () => ({ success: true, mode: 'public', source: 'first-start', leftPublicByUpgrade: true }) };
  };
  try {
    await env.mount(env.h(env.load('ui/src/components/ReadAccessNotice.jsx').default, {}));
    env.load('ui/src/utils/readAccessSaved.js').sayReadAccessSaved();
    release();
    await env.settle();
    assert(text(env.tree) === '', `nothing is said; got ${show(text(env.tree))}`);
  } finally { globalThis.fetch = kept; }
});

// ── The papers ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the record gives every word of the copy, and nothing says that some of it waits for approval', () => {
  const record = 'engineering-team/decisions/security-auth-exposure/0015-the-owner-opens-and-closes-a-brain-in-settings.md';
  const story = 'engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings';
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const [, words] = read(record).match(/\n4\. \*\*The words\*\*, all approved with this story:\n([^]*?)\n5\. /) || [];
  assert(words, 'Decision 4 says that all the words are approved');
  for (const w of Object.values(COPY)) assert(words.includes(w.trim()), `Decision 4 gives ${show(w)}`);
  // The record's own status line says Proposed, which is about the record.
  for (const f of [record, `${story}.md`, `${story}.test-plan.md`, 'ui/src/pages/settings/ReadAccessSwitch.jsx', 'tests/brainstorm/read-access-switch.spec.js']) {
    const text = read(f).replace(/^\*\*Status:\*\*.*$/m, '');
    assert(!/\bproposed\b|\b(?:not|un)(?: yet)? ?approved\b/i.test(text), `${f} calls no word of the copy unapproved`);
  }
});

// ── The docs ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the docs say where it is, who sees it and who can change it', () => {
  const api = fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8');
  const section = api.slice(api.indexOf(`${NL}  ${URL_PATH}:${NL}`), api.indexOf(`${NL}  ${URL_PATH}/check:${NL}`));
  const [read, save] = section.split(`${NL}    put:${NL}`).map((s) => s.replace(/\s+/g, ' '));
  assert(/The owner, admins and direct-local callers/.test(read) && !/an admin gets 403|owner-only/.test(read), 'the read answers admins');
  assert(/an admin gets 403/.test(save), 'the save does not');
  assert(/Settings → Accounts shows it to the owner, who can change it there, and to an admin, who can't\./.test(read), 'and where the control is, and for whom');
  const refusals = (part) => [...part.matchAll(/'(40[13])': description: (.*?)(?= '\d{3}':| put:|$)/g)].map((m) => `${m[1]} ${m[2].trim()}`);
  const signIn = '401 Not signed in or, on a private brain, signed in as neither the owner nor an admin';
  assert(show(refusals(read)) === show([signIn, '403 On a public brain, signed in as neither the owner nor an admin']), `the read's refusals; got ${show(refusals(read))}`);
  assert(show(refusals(save)) === show([signIn, '403 Signed in as an admin or, on a public brain, as anyone else who is not the owner']), `the save's refusals; got ${show(refusals(save))}`);
  const conf = fs.readFileSync(path.join(ROOT, 'docs/CONFIGURATION.md'), 'utf8');
  const part = conf.slice(conf.indexOf('### Read access'), conf.indexOf('### Where the server keeps its files'));
  assert(part.includes('**Settings → Accounts**') && part.includes(COPY.label), 'the configuration page names the control and its place');
  assert(/An admin sees it and can't change it/.test(part) && /`GET \/api\/read-access` answers the owner, admins and direct-local callers/.test(part), 'and who sees it');
  // The control's words don't take the place of the warning (ADR 0015, Consequences).
  assert(part.includes("On a brain the launcher makes, the brain's web server and the edge ask the app before the relay path and the database paths too."), 'and where the relay path and the database paths ask too');
  assert(part.includes('On any other install, treat what is in the instance as readable by anyone who can reach it.'), 'and what the setting does not cover yet');
  const record = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/security-auth-exposure/0015-the-owner-opens-and-closes-a-brain-in-settings.md'), 'utf8').replace(/\s+/g, ' ');
  assert(record.includes('This control reaches `staging` before the relay path and the database pages ask.'), 'the record says which comes first');
});

async function run() {
  console.log(`${NL}=== the read access control ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}the read access control: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
