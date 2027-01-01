'use strict';
/**
 * The pages for a passkey (story security-auth-exposure #36, ADR security-auth-exposure/0016): the button on the sign-in
 * page, the page a one-time link opens, and the card in Settings.
 *
 * Stack-free. The pages run in Node (test/helpers/jsxRender.js) inside the real ConfigProvider and AuthProvider. Their
 * requests go to the real app in a child process, and a stand-in device answers behind navigator.credentials, so a refusal
 * the server words another way fails here. Every key is made for the run. The test plan says what a browser checked.
 */

const fs = require('fs');
const path = require('path');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');
const { createDevice } = require('./helpers/passkeyDevice');
const { jsxEnv, all, text, buttons, lines } = require('./helpers/jsxRender');
const { createStore } = require('../src/lib/passkeys/store');
const { createLinks } = require('../src/lib/passkeys/link');
const { WORDS } = require('../src/lib/brainHomeWords');

const ROOT = path.resolve(__dirname, '..');
const HOST = 'localhost:4001';
const ORIGIN = `http://${HOST}`;
const AT = '/api/auth/passkey';
const NL = String.fromCharCode(10);
const P = WORDS.passkeys || {};
const ADMIN_WORDS = WORDS.admins.refusals;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
function same(got, want, msg) { assert(show(got) === show(want), `${msg}: got ${show(got)}, want ${show(want)}`); }

const owner = makePerson();
const admin = makePerson();

// ── The app ───────────────────────────────────────────────────────────────────────────────────────────────────────────

async function inApp({ passkeys = ORIGIN, readAccess = 'private' }, fn) {
  const app = await startBuiltApp({
    readAccess, env: { TAPESTRY_PASSKEYS: passkeys },
    conf: [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${admin.pubkey}"`],
  });
  try {
    const dir = path.join(app.data, 'passkeys');
    const store = createStore({ dir });
    const links = createLinks({ dir, store });
    const post = (p, body, cookie) => app.ask({ method: 'POST', path: AT + p, body, cookie });
    const t = {
      app, dir, store,
      hash: () => `#${links.make({ owner: owner.pubkey, address: ORIGIN, by: 'host' }).url.split('#')[1]}`,
      cookieOf: async (person) => (await app.signIn(person)).cookie,
      /** A passkey made through a link, without the page; → the cookie of the session it opened. */
      setUp: async (device, more = {}) => {
        const secret = t.hash().split('=')[1];
        const first = await post('/setup/options', { secret });
        const last = await post('/setup', { secret, answer: device.create(first.json.options, { origin: ORIGIN, ...more }) }, first.cookie);
        assert(last.status === 200, `a passkey is set up: ${last.text}`);
        return last.cookie;
      },
      removeAll: () => { for (const p of store.live(owner.pubkey, ORIGIN)) store.remove(p.n); },
    };
    return await fn(t);
  } finally { await app.stop(); }
}

// ── The browser ───────────────────────────────────────────────────────────────────────────────────────────────────────

const b64 = (bytes) => { assert(bytes instanceof ArrayBuffer || ArrayBuffer.isView(bytes), 'the browser is given bytes'); return Buffer.from(bytes.buffer || bytes).toString('base64url'); };
const bytes = (s) => { const b = Buffer.from(s, 'base64url'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const named = (list) => (list || []).map((c) => ({ ...c, id: b64(c.id) }));
const refusal = (name) => Object.assign(new Error(`The browser's own words for ${name}`), { name });

/** navigator.credentials over a stand-in device. `outcomes` holds what the next asks meet: an error's name, or null. */
function credentialsOf(device, outcomes, asked) {
  const next = (kind) => { asked.push(kind); const name = outcomes.shift(); if (name) throw refusal(name); };
  const credential = (a, response) => ({ id: a.id, rawId: bytes(a.rawId), type: a.type, authenticatorAttachment: a.authenticatorAttachment, getClientExtensionResults: () => ({}), response });
  return {
    create: async ({ publicKey: o }) => {
      next('create');
      if (named(o.excludeCredentials).some((c) => device.passkeys.some((p) => p.id === c.id))) throw refusal('InvalidStateError');
      const a = device.create({ ...o, challenge: b64(o.challenge), user: { ...o.user, id: b64(o.user.id) } }, { origin: ORIGIN });
      return credential(a, { clientDataJSON: bytes(a.response.clientDataJSON), attestationObject: bytes(a.response.attestationObject), getTransports: () => a.response.transports });
    },
    get: async ({ publicKey: o }) => {
      next('get');
      const allowed = named(o.allowCredentials);
      const chosen = [...device.passkeys].reverse().find((p) => !allowed.length || allowed.some((c) => c.id === p.id));
      if (!chosen) throw refusal('NotAllowedError');
      const a = device.get({ ...o, challenge: b64(o.challenge) }, { origin: ORIGIN, with: chosen });
      const r = a.response;
      return credential(a, { clientDataJSON: bytes(r.clientDataJSON), authenticatorData: bytes(r.authenticatorData), signature: bytes(r.signature), userHandle: bytes(r.userHandle) });
    },
  };
}

/**
 * One page in one browser. `page`: 'sign-in' or 'card'. `signer`: whose key a Nostr extension holds, if there is one.
 * `fail`: the paths that are not reached. `lose`: the paths that do their work and whose answer is lost on the way.
 */
async function browser(t, { page = 'sign-in', search = '', hash = '', cookie = null, device = createDevice(), canUse = true, signer = null, fail = new Set(), lose = new Set() }, fn) {
  const names = ['window', 'document', 'navigator', 'fetch', 'PublicKeyCredential'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const s = { cookie, outcomes: [], asked: [], requests: [], went: [], bar: [], copied: [], signed: [], copyFails: false };
  const doc = { title: '', activeElement: null, documentElement: { setAttribute() {}, removeAttribute() {} }, addEventListener() {}, removeEventListener() {} };
  const heard = {};
  const location = { origin: ORIGIN, host: HOST, pathname: page === 'sign-in' ? '/sign-in' : '/settings', search, hash, replace: (to) => s.went.push(to) };
  const nostr = signer && {
    getPublicKey: async () => signer.pubkey,
    signEvent: async (e) => { s.signed.push(e); return require('nostr-tools').finalizeEvent({ kind: e.kind, created_at: e.created_at, tags: e.tags, content: e.content }, signer.sk); },
  };
  put('window', {
    location, document: doc, nostr: nostr || undefined, isSecureContext: true,
    history: { state: { kept: 1 }, replaceState: (state, _, to) => { s.bar.push([state, to]); location.hash = to.includes('#') ? to.slice(to.indexOf('#')) : ''; } },
    addEventListener: (k, f) => { (heard[k] = heard[k] || new Set()).add(f); }, removeEventListener: (k, f) => { if (heard[k]) heard[k].delete(f); },
    ...(canUse ? { PublicKeyCredential: function PublicKeyCredential() {} } : {}),
  });
  put('document', doc);
  put('navigator', { ...(canUse ? { credentials: credentialsOf(device, s.outcomes, s.asked) } : {}), clipboard: { writeText: async (v) => { if (s.copyFails) throw new Error('no'); s.copied.push(v); } } });
  let pending = 0;
  put('fetch', async (url, { method = 'GET', body } = {}) => {
    s.requests.push({ line: `${method} ${url}`, body });
    pending += 1;
    try {
      if (fail.has(url)) throw new TypeError('Failed to fetch');
      const r = await t.app.ask({ method, path: url, body, cookie: s.cookie });
      if (lose.has(url)) throw new TypeError('Failed to fetch');
      if (r.cookie) s.cookie = r.cookie;
      return { status: r.status, ok: r.status < 400, json: async () => JSON.parse(r.text) };
    } finally { pending -= 1; }
  });
  const logged = [console.error, console.warn];
  console.error = () => {}; console.warn = () => {};
  // The refs get stand-in elements that take the focus and know the row they are in.
  const els = new Map();
  const attach = (n, row) => {
    if (!n || typeof n === 'string') return;
    const here = (n.props && n.props['data-passkey']) || row;
    if (n.props && n.props.ref) {
      const id = `${here || ''}:${n.type}`;
      if (!els.has(id)) els.set(id, { id, focus() { doc.activeElement = this; }, closest: (sel) => (sel === '[data-passkey]' && here ? { getAttribute: () => String(here) } : null) });
      if (typeof n.props.ref === 'function') n.props.ref(els.get(id)); else n.props.ref.current = els.get(id);
    }
    (n.children || []).forEach((c) => attach(c, here));
  };
  try {
    const env = jsxEnv({ onCommit: (tree) => attach(tree, null) });
    const { ConfigProvider } = env.load('ui/src/context/ConfigContext.jsx');
    const { AuthProvider } = env.load('ui/src/context/AuthContext.jsx');
    const Page = env.load(page === 'sign-in' ? 'ui/src/pages/SignIn.jsx' : 'ui/src/components/BrainPasskeys.jsx').default;
    const settle = async () => {
      for (let quiet = 0; quiet < 3;) {
        await env.settle();
        if (pending) { quiet = 0; await new Promise((r) => { setTimeout(r, 2); }); } else quiet += 1;
      }
    };
    await env.mount(env.h(ConfigProvider, {}, env.h(AuthProvider, {}, env.h(Page, {}))));
    await settle();
    const row = (n) => all(env.tree, (x) => x.props && x.props['data-passkey'] === n)[0];
    const button = (words, inside = env.tree) => {
      const found = buttons(inside).filter((b) => text(b) === words);
      assert(found.length === 1, `one button "${words}"; the page reads ${show(text(env.tree))}`);
      return found[0];
    };
    const start = (b) => { if (!b.props.disabled) b.props.onClick({ preventDefault() {} }); };
    const b = {
      s, env, device, settle, row, button, text: () => text(env.tree),
      labels: () => buttons(env.tree).map(text),
      press: async (words, inside) => { start(button(words, inside)); await settle(); },
      start: (words, inside) => start(button(words, inside)),
      rows: () => all(env.tree, (x) => x.props && x.props['data-passkey']).map((x) => x.props['data-passkey']),
      ask: async (n) => { els.get(`${n}:button`).focus(); await b.press(P.card.remove, row(n)); },
      says: (role) => all(env.tree, (x) => x.props && x.props.role === role).map(text).filter(Boolean),
      focus: () => doc.activeElement && doc.activeElement.id,
      passkeyRequests: () => s.requests.filter((r) => r.line.includes(AT)).map((r) => r.line.replace(AT, '')),
      /** A page looks for a signer for a second, since an extension can come late. */
      noSigner: async () => { await new Promise((r) => { setTimeout(r, 1100); }); await settle(); },
      hashChange: async (to) => { location.hash = to; for (const f of heard.hashchange || []) f(); await settle(); },
    };
    await fn(b);
    same(env.errors.map(String), [], 'no error in the page');
  } finally {
    [console.error, console.warn] = logged;
    for (const k of names) if (before[k]) Object.defineProperty(globalThis, k, before[k]); else delete globalThis[k];
  }
}

const ASK = 'This brain is private. Sign in as its owner or an admin.';
const secretIn = (hash) => hash.split('=')[1];

// ── Off ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('AC-1 off: the sign-in page and Settings are what they were, also at the address of a link', () => inApp({ passkeys: 'off' }, async (t) => {
  let plain;
  await browser(t, {}, async (b) => {
    same(b.labels(), ['Sign in'], 'one button'); assert(b.text() === `Sign in${ASK}Sign in`, `the same words; got ${show(b.text())}`);
    same(all(b.env.tree, (n) => n.props && n.props.role === 'status').length, 0, 'and no live line');
    plain = b.s.requests.map((r) => r.line).sort();
    same(plain, ['GET /api/assistant/pubkey', 'GET /api/auth/status', 'GET /api/owner/pubkey', 'GET /api/read-access/check', 'GET /api/relays', 'GET /api/status'], 'the requests it made before');
  });
  const hash = `#setup=${'A'.repeat(43)}`;
  await browser(t, { hash }, async (b) => {
    same(b.labels(), ['Sign in'], 'at a link\'s address too');
    same([b.s.requests.map((r) => r.line).sort(), b.s.bar], [plain, []], 'the same requests, and the address stays');
  });
  await browser(t, { page: 'card', cookie: await t.cookieOf(owner) }, async (b) => {
    same([b.text(), b.passkeyRequests()], ['', []], 'Settings has no card and asks nothing');
  });
}));

test('AC-1, AC-4 Settings shows the card after the admins, in its short and its long form, only with passkeys on', async () => {
  for (const passkeys of [false, true]) for (const showAdvanced of [false, true]) for (const onBrain of [true, false]) {
    const kept = globalThis.window;
    globalThis.window = { location: { pathname: '/settings', host: HOST, search: '', hash: '' }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} };
    const was = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ success: false }) });
    try {
      const env = jsxEnv({ stubs: (h) => ({
        'react-router-dom': { __esModule: true, Link: ({ to, children }) => h('a', { href: to }, children), useNavigate: () => () => {}, useLocation: () => ({ pathname: '/settings' }) },
        'context/AuthContext': { __esModule: true, useAuth: () => ({ user: { pubkey: owner.pubkey, classification: 'owner', profile: {} }, loading: false, passkeys, login() {}, logout() {} }) },
        'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }) },
        'context/PovContext': { __esModule: true, usePov: () => ({ selectedPov: 'nosfabrica', setSelectedPov() {} }) },
        'context/BrainModeContext': { __esModule: true, useBrainMode: () => ({ onBrain, cachedYes: false, settled: true }) },
        'context/AdvancedToolsContext': { __esModule: true, useAdvancedTools: () => ({ showAdvanced, loading: false, saveError: false, setShowAdvanced() {} }) },
        'components/BrainTopBar': { __esModule: true, default: () => null },
        'components/BrainAdmins': { __esModule: true, default: () => h('i', null, 'ADMINS') },
        'components/AdvancedToolsSection': { __esModule: true, default: () => h('i', null, 'TOOLS') },
        'components/BrainstormUserMenu': { __esModule: true, default: () => null, useHouseProfile: () => null },
        'components/AppearanceControl': { __esModule: true, default: () => null },
        'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({}) },
        'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
      }) });
      await env.mount(env.h(env.load('ui/src/pages/BrainstormSettings.jsx').default, {}));
      const said = text(env.tree);
      const at = said.indexOf('ADMINS') < 0 ? -1 : said.slice(said.indexOf('ADMINS') + 6).indexOf(P.card.heading);
      const heads = all(env.tree, (n) => n.type === 'h2' && text(n) === P.card.heading).length;
      same([at, heads], passkeys && onBrain ? [0, 1] : [-1, 0], `passkeys ${passkeys}, advanced ${showAdvanced}, brain ${onBrain}`);
    } finally {
      if (kept === undefined) delete globalThis.window; else globalThis.window = kept;
      globalThis.fetch = was;
    }
  }
});

// ── The sign-in page and the link's page ──────────────────────────────────────────────────────────────────────────────

test('AC-2, AC-3 a private brain: a link sets up a passkey, and the button signs in with it', () => inApp({}, async (t) => {
  const device = createDevice();
  const hash = t.hash();
  await browser(t, { hash, device }, async (b) => {
    same(b.labels(), [P.link.button], 'the page of the link');
    assert(b.text().startsWith(`${P.link.heading}${P.link.sentenceBefore}${HOST}${P.link.sentenceAfter}`), `with the whole address; got ${show(b.text())}`);
    same(b.s.bar, [[{ kept: 1 }, '/sign-in']], 'the secret is out of the address bar, and the history entry keeps its state');
    same(b.passkeyRequests(), [], 'opening the page asks nothing: a link is used by a press alone');
    b.s.outcomes.push('NotAllowedError');
    await b.press(P.link.button);
    same([b.says('status'), b.labels(), b.focus()], [[P.link.cancelled], [P.link.button], ':button'], 'cancelled: it says so, and the button is there, with the focus');
    b.start(P.link.button);
    await b.env.settle();
    same(b.says('status'), [P.signIn.waiting], 'while the device asks');
    await b.settle();
    same(b.s.went, ['/'], 'then the first page, by a full page load');
    const spoken = b.s.requests.filter((r) => r.line.includes(secretIn(hash)));
    same(spoken.length, 0, 'the secret is in no address');
  });
  same(t.store.live(owner.pubkey, ORIGIN).length, 1, 'one passkey is kept');

  await browser(t, { hash, device: createDevice() }, async (b) => {
    await b.press(P.link.button);
    same([b.says('status'), b.labels(), b.focus()], [[P.link.dead], [], ':p'], 'the link again: it no longer works, and there is nothing to press');
  });
  await browser(t, { hash: t.hash(), device }, async (b) => {
    await b.press(P.link.button);
    same([b.says('status'), b.focus()], [[P.link.already], ':button'], 'another link on the same device');
  });

  await browser(t, { search: '?next=%2Ftapestry', device }, async (b) => {
    same(b.labels(), ['Sign in', P.signIn.button], 'the second button');
    assert(b.text().includes(ASK), 'under the same sentence');
    b.s.outcomes.push('NotAllowedError');
    await b.press(P.signIn.button);
    same([b.says('status'), b.focus()], [[P.signIn.cancelled], ':button'], 'cancelled');
    same(b.s.went, [], 'and stays');
    await b.press(P.signIn.button);
    same(b.s.went, ['/tapestry'], 'then on to the page asked for');
    same(b.passkeyRequests(), ['POST /sign-in/options', 'POST /sign-in/options', 'POST /sign-in'], 'each press asks a new question');
    const me = await t.app.ask({ path: '/api/auth/status', cookie: b.s.cookie });
    same(me.json.pubkey, owner.pubkey, 'as the owner');
  });

  await browser(t, { device: createDevice() }, async (b) => {
    await b.press(P.signIn.button);
    same(b.says('status'), [P.signIn.cancelled], 'a device with none');
    b.s.outcomes.push(null);
  });
  await browser(t, { device, fail: new Set([`${AT}/sign-in/options`]) }, async (b) => {
    await b.press(P.signIn.button);
    same([b.says('status'), b.focus()], [[ADMIN_WORDS.notReached], ':button'], 'no answer, and the focus is on the button that was pressed');
  });
  await browser(t, { canUse: false }, async (b) => same(b.labels(), ['Sign in'], 'a browser with no passkeys has the one button'));

  // Not reached: the link still works. Reached, with the answer lost: the passkey is saved and the link is used up, so the
  // next press leads to the page where that passkey signs in.
  const setup = new Set([`${AT}/setup`]);
  await browser(t, { hash: t.hash(), device: createDevice(), fail: setup }, async (b) => {
    await b.press(P.link.button);
    same([b.says('status'), b.labels()], [[ADMIN_WORDS.notReached], [P.link.button]], 'the last step not reached');
    setup.clear();
    await b.press(P.link.button);
    same(b.s.went, ['/'], 'and the next press adds one');
  });
  await browser(t, { hash: t.hash(), device: createDevice(), lose: new Set([`${AT}/setup`]) }, async (b) => {
    const had = t.store.live(owner.pubkey, ORIGIN).length;
    await b.press(P.link.button);
    same([b.says('status'), t.store.live(owner.pubkey, ORIGIN).length], [[ADMIN_WORDS.notReached], had + 1], 'saved, and the answer lost');
    await b.press(P.link.button);
    same(b.s.went, ['/sign-in'], 'on to the sign-in page, not a link that no longer works');
  });

  // A signed-in owner who opens a link stays on its page, and so does a page that is open already.
  const cookie = await t.cookieOf(owner);
  await browser(t, { hash: t.hash(), cookie }, async (b) => same([b.labels(), b.s.went], [[P.link.button], []], 'signed in already'));
  await browser(t, {}, async (b) => {
    const later = t.hash();
    await b.hashChange(later);
    same([b.labels(), b.s.bar.length], [[P.link.button], 1], 'the link opened in a tab that shows the sign-in page');
  });
  const kept = t.hash();
  await browser(t, { hash: kept, canUse: false }, async (b) => {
    assert(b.text().endsWith(P.link.browserCant), `a browser that can't save one says so; got ${show(b.text())}`);
    same([b.labels(), b.s.bar], [[], []], 'has no button, and keeps the address to open elsewhere');
  });

  t.removeAll();
  await browser(t, { device }, async (b) => {
    await b.press(P.signIn.button);
    same(b.says('status'), [P.signIn.removed], 'a removed passkey');
  });
  fs.writeFileSync(path.join(t.dir, 'passkeys.json'), '{');
  await browser(t, { device }, async (b) => {
    await b.press(P.signIn.button);
    same(b.says('status'), [P.signIn.unavailable], 'a file that can\'t be read');
  });
  await browser(t, { hash: t.hash() }, async (b) => {
    await b.press(P.link.button);
    same(b.says('status'), [P.signIn.unavailable], 'and on the link\'s page');
  });
}));

test('AC-3 a public brain: the link\'s page stays, and the sign-in page sends the visitor on as before', () => inApp({ readAccess: 'public' }, async (t) => {
  await browser(t, { hash: t.hash() }, async (b) => {
    same([b.labels(), b.s.went], [[P.link.button], []], 'the link');
    await b.press(P.link.button);
    same(b.s.went, ['/'], 'and in');
  });
  await browser(t, {}, async (b) => same([b.labels(), b.s.went], [[], ['/']], 'without a link'));
}));

// ── The card ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const idle = (b) => !buttons(b.env.tree).some((x) => x.props['aria-disabled']);

test('AC-4 to AC-8 the card: none, one, another here, a link, and removing', () => inApp({}, async (t) => {
  await browser(t, { page: 'card', cookie: await t.cookieOf(admin) }, async (b) => same([b.text(), b.passkeyRequests()], ['', []], 'an admin has no card'));
  const byNostr = await t.cookieOf(owner);
  await browser(t, { page: 'card', cookie: byNostr }, async (b) => {
    same([b.text(), b.labels()], [`${P.card.heading}${P.card.sentence}${P.card.none}`, []], 'none yet, while it looks for a signer');
    await b.noSigner();
    same([b.text(), b.labels()], [`${P.card.heading}${P.card.sentence}${P.card.noSigner}`, []], 'and with no signer in this browser');
  });

  const device = createDevice();
  const cookie = await t.setUp(device, { synced: true });
  await browser(t, { page: 'card', cookie, device }, async (b) => {
    same(b.rows(), [1], 'one row');
    same(lines(b.row(1)), [`${P.card.name}1`, `${P.card.added}${today}`, P.card.how['by-link'], P.card.syncs, P.card.thisOne, P.card.remove], 'with no last use, for it has had none');

    // Adding here: the browser refuses the second ask, and one more press makes the passkey with no new approval.
    device.passkeys.reverse();
    b.s.outcomes.push(null, 'NotAllowedError');
    b.start(P.card.add);
    await b.env.settle();
    same([b.says('status'), idle(b)], [[P.card.approveThenMake], false], 'while the device asks');
    assert(!buttons(b.env.tree).some((x) => x.props.disabled), 'a button that is off stays one the focus can be on, so the one pressed keeps it');
    await b.settle();
    same([b.says('status'), b.s.asked, idle(b)], [[P.card.cancelled], ['get', 'create'], true], 'the second ask refused');
    const other = createDevice();
    globalThis.navigator.credentials = credentialsOf(other, b.s.outcomes, b.s.asked);
    await b.press(P.card.add);
    same([b.says('status'), b.s.asked.slice(2), b.rows()], [[WORDS.admins.added], ['create'], [1, 2]], 'one more press makes it');
    same(lines(b.row(1)).slice(1, 3), [`${P.card.added}${today}`, `${P.card.lastUsed}${today}`], 'the approval is a use');
    assert(lines(b.row(2)).includes(P.card.how['by-passkey']), `and how it came; got ${show(lines(b.row(2)))}`);
    assert(lines(b.row(2)).includes(P.card.stays) && !lines(b.row(2)).includes(P.card.thisOne), 'the new one stays on its device and didn\'t open this session');

    // A kept question is dropped by any other step.
    globalThis.navigator.credentials = credentialsOf(device, b.s.outcomes, b.s.asked);
    b.s.outcomes.push(null, 'NotAllowedError');
    await b.press(P.card.add);
    b.s.outcomes.push('NotAllowedError');
    await b.press(P.card.makeLink);
    same(b.says('status'), [P.card.cancelled], 'a link cancelled');
    b.s.asked.length = 0;
    b.s.outcomes.push('NotAllowedError');
    await b.press(P.card.add);
    same(b.s.asked, ['get'], 'adding starts with an approval again');

    // The same device has one already.
    await b.press(P.card.add);
    same(b.says('status'), [P.link.already], 'already saved');

    // A link for another device.
    await b.press(P.card.makeLink);
    const url = all(b.env.tree, (n) => n.type === 'code').map(text)[0];
    assert(/^http:\/\/localhost:4001\/sign-in#setup=[\w-]{43}$/.test(url), `the link; got ${url}`);
    assert(b.text().includes(P.card.linkSentence) && b.focus() === ':div', 'under its sentence, which has the focus');
    b.s.copyFails = true;
    await b.press(WORDS.connect.copy);
    same(b.says('alert'), ['Could not copy. Select the address and copy it.'], 'a copy that fails says so');
    b.s.copyFails = false;
    await b.press(WORDS.connect.copy);
    same([b.s.copied, b.labels().includes(WORDS.connect.copied), b.says('alert')], [[url], true, []], 'copied');
    assert(!b.s.requests.some((r) => r.line.includes('setup=')), 'the page asks for no address that holds it');

    // Remove asks first.
    await b.ask(2);
    same(b.focus(), '2:div', 'the question has the focus');
    const q = text(b.row(2));
    assert(q.startsWith(`${P.card.questionBefore}${P.card.name}2${P.card.questionAfter}${P.card.effect}`) && !q.includes(P.card.only), `the question; got ${show(q)}`);
    same(buttons(b.row(2)).map(text), [P.card.remove, P.card.keep], 'no Nostr choice in a browser with no extension');
    await b.press(P.card.keep, b.row(2));
    same([b.focus(), b.rows()], ['2:button', [1, 2]], 'kept, and the focus is back');
    await b.ask(2);
    all(b.row(2), (n) => n.props && n.props.role === 'group')[0].props.onKeyDown({ key: 'Escape', stopPropagation() {} });
    await b.settle();
    same([b.focus(), buttons(b.row(2)).map(text)], ['2:button', [P.card.remove]], 'Escape keeps it too');
    await b.ask(2);
    b.s.outcomes.push('NotAllowedError');
    await b.press(P.card.remove, b.row(2));
    same([b.says('status'), b.rows()], [[P.card.cancelled], [1, 2]], 'the approval cancelled');
    await b.press(P.card.remove, b.row(2));
    same([b.says('status'), b.rows(), b.focus(), b.s.went], [[P.card.removed], [1], '1:button', []], 'removed, the focus is on the row beside it, and the page stays');
    assert(!all(b.env.tree, (n) => n.type === 'code').length, 'the link went with it');

    // The only one, which opened this session.
    await b.ask(1);
    assert(text(b.row(1)).includes(P.card.onlyAskLink), 'the only one says what is left');
    await b.press(P.card.remove, b.row(1));
    same((await t.app.ask({ path: '/api/auth/status', cookie: b.s.cookie })).json.authenticated, false, 'this session is over');
    same([b.says('status'), b.rows(), b.s.went], [[P.card.removed], [], ['/sign-in']], 'removed, and the page goes to where a person signs in');
  });
}));

test('AC-5 the kept question: its time runs from when it was asked, however long the device waited', () => inApp({}, async (t) => {
  const MINUTE = 60 * 1000;
  const device = createDevice();
  const cookie = await t.setUp(device);
  const now = Date.now;
  let moved = 0;
  Date.now = () => now() + moved;
  try {
    await browser(t, { page: 'card', cookie, device }, async (b) => {
      const credentials = globalThis.navigator.credentials;
      const timeouts = [];
      /** A person who leaves the device's window open for so many minutes, and then cancels. */
      const leftOpen = (minutes) => { credentials.create = async ({ publicKey }) => { b.s.asked.push('create'); timeouts.push(publicKey.timeout); moved += minutes * MINUTE; throw refusal('NotAllowedError'); }; };
      leftOpen(2);
      await b.press(P.card.add);
      same(b.s.asked, ['get', 'create'], 'approved, and the second ask cancelled after two minutes');
      leftOpen(1);
      await b.press(P.card.add);
      same(b.s.asked.slice(2), ['create'], 'the question is kept');
      assert(timeouts[0] <= 5 * MINUTE && timeouts[0] > 4.9 * MINUTE && timeouts[1] <= 3 * MINUTE && timeouts[1] > 2.9 * MINUTE, `the device gets only the time that is left; got ${timeouts}`);
      moved += 1.1 * MINUTE;
      b.s.asked.length = 0;
      b.start(P.card.add);
      await b.env.settle();
      same(b.says('status'), [P.card.approveThenMake], 'four minutes after it was asked it is not kept, and the page says so');
      await b.settle();
      same(b.s.asked, ['get', 'create'], 'a new approval, and a new question');
    });
  } finally { Date.now = now; }
}));

test('AC-6 removing with the Nostr key: the signed text names the brain and the passkey, and another account signs nothing', () => inApp({}, async (t) => {
  const device = createDevice();
  await t.setUp(device);
  const cookie = await t.cookieOf(owner);
  await browser(t, { page: 'card', cookie, signer: admin, canUse: false }, async (b) => {
    same(b.labels(), [P.card.remove], 'a browser with no passkeys can remove, and add nothing');
    await b.ask(1);
    same(buttons(b.row(1)).map(text), [P.card.keep, P.card.useNostr], 'by the Nostr key alone');
    await b.press(P.card.useNostr, b.row(1));
    same([b.says('status'), b.s.signed, b.rows()], [[P.card.cancelled], [], [1]], 'the extension is on another account: nothing is signed');
  });
  await browser(t, { page: 'card', cookie, signer: owner, device: createDevice() }, async (b) => {
    await b.ask(1);
    same(buttons(b.row(1)).map(text), [P.card.remove, P.card.keep, P.card.useNostr], 'three choices');
    await b.press(P.card.useNostr, b.row(1));
    same(b.s.signed.map((e) => [e.kind, e.content, e.tags.map((x) => x[0])]), [[22242, `Remove passkey 1 from ${ORIGIN}`, ['challenge']]], 'what is signed');
    same([b.says('status'), b.text().includes(P.card.none)], [[P.card.removed], true], 'removed');
  });
}));

test('#39 the card with none: the Nostr key approves, the device makes the first one, and the row says how it came', () => inApp({}, async (t) => {
  const device = createDevice();
  const cookie = await t.cookieOf(owner);
  await browser(t, { page: 'card', cookie, signer: owner, device }, async (b) => {
    same([b.text(), b.labels()], [`${P.card.heading}${P.card.sentence}${P.card.none}${P.card.add}`, [P.card.add]], 'none yet, and the one button');
    b.start(P.card.add);
    await b.env.settle();
    same([b.says('status'), idle(b)], [[P.card.signThenMake], false], 'while the two are asked');
    await b.settle();
    same(b.s.signed.map((e) => [e.kind, e.content, e.tags.map((x) => x[0])]), [[22242, `Add a passkey to ${ORIGIN}`, ['challenge']]], 'what is signed');
    same([b.s.asked, b.says('status'), b.rows(), b.focus()], [['create'], [WORDS.admins.added], [1], null], 'the device is asked once, and the focus stays where it was');
    same(lines(b.row(1)), [`${P.card.name}1`, `${P.card.added}${today}`, P.card.how['by-nostr-key'], P.card.stays, P.card.remove], 'its row');
    same(b.labels(), [P.card.remove, P.card.add, P.card.makeLink], 'and a link for another device can be made from here on');
    b.s.outcomes.push(null);
    await b.press(P.card.add);
    same([b.s.signed.length, b.says('status')], [1, [P.link.already]], 'the next one is approved with the passkey, and signs nothing');
    await b.ask(1);
    assert(text(b.row(1)).includes(P.card.only), 'and removing the only one says what is left');
  });
}));

test('#39 the first one, when a step goes wrong: nothing is added, and the next press starts where it can', () => inApp({}, async (t) => {
  const cookie = await t.cookieOf(owner);
  await browser(t, { page: 'card', cookie, signer: admin }, async (b) => {
    await b.press(P.card.add);
    same([b.says('status'), b.s.signed, b.s.asked], [[P.card.cancelled], [], []], 'the signer is on another account: nothing is signed, and the device isn\'t asked');
  });
  await browser(t, { page: 'card', cookie, signer: owner }, async (b) => {
    const { signEvent } = globalThis.window.nostr;
    globalThis.window.nostr.signEvent = async () => { throw new Error('User rejected'); };
    await b.press(P.card.add);
    same([b.says('status'), b.s.asked], [[P.card.cancelled], []], 'the signature refused');
    globalThis.window.nostr.signEvent = signEvent;
    b.s.outcomes.push('NotAllowedError');
    await b.press(P.card.add);
    same([b.says('status'), b.s.asked, b.s.signed.length], [[P.card.cancelled], ['create'], 1], 'signed, and the device\'s ask refused');
    b.start(P.card.add);
    await b.env.settle();
    same(b.says('status'), [P.signIn.waiting], 'the next press asks the device alone');
    await b.settle();
    same([b.says('status'), b.rows(), b.s.signed.length], [[WORDS.admins.added], [1], 1], 'and makes it with no second signature');
  });
  t.removeAll();
  const fail = new Set([`${AT}/add/options`]);
  await browser(t, { page: 'card', cookie, signer: owner, fail }, async (b) => {
    await b.press(P.card.add);
    same([b.says('alert'), b.says('status'), b.s.asked], [[ADMIN_WORDS.notReached], [], []], 'not reached');
  });
  // One added in another tab while this page shows none.
  await browser(t, { page: 'card', cookie, signer: owner }, async (b) => {
    await t.setUp(createDevice());
    await b.press(P.card.add);
    same([b.says('status'), b.rows().length, b.s.signed], [[P.card.notFirst], 1, []], 'the page looks again and shows it');
    assert(P.card.notFirst, 'in words of its own');
  });
  await browser(t, { page: 'card', cookie, signer: owner, lose: new Set([`${AT}/add`]) }, async (b) => {
    t.removeAll();
    await b.ask(b.rows()[0]);
    await b.press(P.card.useNostr);
    await b.press(P.card.add);
    same([b.says('alert'), b.rows()], [[ADMIN_WORDS.notReached], []], 'saved, and the answer lost');
    await b.press(P.card.add);
    same([b.says('alert'), b.says('status'), b.rows().length], [[], [P.card.notFirst], 1], 'the next press finds it');
  });
}));

test('#39 a browser that can\'t do it here has no button and says where to go', () => inApp({}, async (t) => {
  const cookie = await t.cookieOf(owner);
  for (const [what, can, words] of [
    ['no signer', { signer: null }, 'noSigner'],
    ['no passkeys', { signer: owner, canUse: false }, 'browserCant'],
    ['neither', { signer: null, canUse: false }, 'browserCant'],
  ]) {
    await browser(t, { page: 'card', cookie, ...can }, async (b) => {
      await b.noSigner();
      assert(P.card[words], `there are words for ${what}`);
      same([b.text(), b.labels()], [`${P.card.heading}${P.card.sentence}${P.card[words]}`, []], what);
    });
  }
  // Removing the only one names the ways back that this browser has.
  await t.setUp(createDevice());
  for (const [signer, canUse, words] of [[owner, true, 'only'], [null, true, 'onlyAskLink'], [owner, false, 'onlyAskLink']]) {
    await browser(t, { page: 'card', cookie, signer, canUse }, async (b) => {
      if (!signer) await b.noSigner();
      await b.ask(b.rows()[0]);
      assert(P.card[words] && text(b.row(b.rows()[0])).includes(P.card[words]), `${words}; got ${show(text(b.row(b.rows()[0])))}`);
    });
  }
}));

test('AC-4, AC-5 the card with ten, with no answer, with a damaged file, and after the session ended', () => inApp({}, async (t) => {
  const device = createDevice();
  let cookie;
  for (let i = 0; i < 9; i += 1) cookie = await t.setUp(createDevice());
  cookie = await t.setUp(device);
  await browser(t, { page: 'card', cookie, device }, async (b) => {
    same(b.rows(), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'ten, newest last');
    assert(b.text().includes(P.card.tenAlready) && !b.labels().includes(P.card.add) && !b.labels().includes(P.card.makeLink), 'no more can be added');
    // Removed elsewhere while this page was open.
    t.store.remove(4);
    await b.ask(4);
    await b.press(P.card.remove, b.row(4));
    same([b.says('status'), b.rows().length], [[P.card.removed], 9], 'it is gone, and the page says so');
    t.store.remove(10);
    await b.press(P.card.add);
    same(b.says('alert'), [ADMIN_WORDS.signedOut], 'after the passkey of this session was removed elsewhere');
  });
  const fail = new Set([`${AT}/list`]);
  const byNostr = await t.cookieOf(owner);
  await browser(t, { page: 'card', cookie: byNostr, fail }, async (b) => {
    same([b.says('alert'), b.labels()], [[ADMIN_WORDS.notReached], [WORDS.lookAgain]], 'no answer');
    fail.clear();
    await b.press(WORDS.lookAgain);
    same([b.says('alert'), b.rows().length], [[], 8], 'looked again');
  });
  fs.writeFileSync(path.join(t.dir, 'passkeys.json'), '{');
  await browser(t, { page: 'card', cookie: byNostr }, async (b) => {
    same([b.says('alert'), b.rows()], [[P.signIn.unavailable], []], 'a file that can\'t be read');
  });
}));

// ── Words and looks ───────────────────────────────────────────────────────────────────────────────────────────────────

test('AC-7 the words: none that only a builder knows, and none of them in a page\'s own code', () => {
  const words = [];
  (function walk(v) { if (typeof v === 'string') words.push(v); else Object.values(v).forEach(walk); }(P));
  assert(words.length > 25, 'the words are there');
  const wrong = words.filter((w) => /webauthn|credential|authenticator|origin|challenge|server|tapestry|\bstem\b|firmware|error/i.test(w));
  same(wrong, [], 'plain words');
  for (const file of ['components/BrainPasskeys.jsx', 'components/PasskeySetup.jsx']) {
    const src = fs.readFileSync(path.join(ROOT, 'ui/src', file), 'utf8');
    assert(!/>\s*[A-Z][a-z]+ [a-z]+[^<{]*</.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')), `${file} has no sentence of its own`);
  }
  for (const file of ['components/BrainPasskeys.jsx', 'components/PasskeySetup.jsx', 'pages/SignIn.jsx', 'utils/passkeys.js']) {
    assert(!/\.message\b/.test(fs.readFileSync(path.join(ROOT, 'ui/src', file), 'utf8')), `${file} shows no error's own message`);
  }
});

test('AC-9 the second button of the sign-in page is drawn in each look, by values of that look alone', () => {
  const { parseCss } = require('./appearance-setting.test.js').helpers;
  for (const [file, look] of [['skins/linen.css', '[data-skin="2"] '], ['skins/kilim.css', '[data-skin="1"] ']]) {
    const rules = parseCss(fs.readFileSync(path.join(ROOT, 'ui/src', file), 'utf8')).filter((r) => r.selector.includes('bs-login-error-btn-second'));
    for (const state of ['', ':hover']) {
      const mine = rules.filter((r) => r.selector.startsWith(`${look}.bs-login-error-btn-second${state}`) && (state || !r.selector.includes(':')));
      const decls = Object.fromEntries(mine.flatMap((r) => r.decls));
      assert(decls.background && decls.color && decls['border-color'], `${file} draws it${state}; got ${show(decls)}`);
      assert(Object.values(decls).every((v) => /^var\(--tp-|^none$/.test(v)), `${file}: only the look's own values; got ${show(decls)}`);
    }
    const pair = parseCss(fs.readFileSync(path.join(ROOT, 'ui/src', file), 'utf8')).find((r) => r.selector === `${look}.bs-login-error-choices`);
    same(pair && Object.fromEntries(pair.decls), { display: 'inline-grid', gap: '12px' }, `${file}: the two buttons are as wide as each other, with a gap`);
  }
});

async function run() {
  console.log(`${NL}=== the pages for a passkey ===`);
  let pass = 0; const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${process.env.TRACE ? err.stack : err.message}`);
      failures.push({ name, message: err.message });
    }
  }
  console.log(`${NL}the pages for a passkey: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
