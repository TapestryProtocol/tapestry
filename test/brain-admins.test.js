'use strict';
/**
 * brain-home #5: the owner adds an assistant's key, and sees and removes the brain's admins, on Connect and on Settings.
 *
 * Story: engineering-team/stories/brain-home/5-add-the-key-on-connect.md
 * ADR:   engineering-team/decisions/brain-home/0003-admins-on-connect-and-settings.md
 * Plan:  engineering-team/stories/brain-home/5-add-the-key-on-connect.test-plan.md (BA1-BA13)
 *        engineering-team/stories/brain-home/14-one-line-on-connect.test-plan.md, amendment 1 (BA14, BA15)
 *
 * Stack-free. The page runs through test/helpers/jsxRender.js. The admin calls are answered by the server's own handlers
 * (src/api/admin/index.js) over a conf and a settings file made for this suite, so a refusal the server words another way
 * fails here. No browser opens; the test plan says how the looks were checked.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { nip19 } = require('nostr-tools');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { parseCss } = require('./appearance-setting.test.js').helpers;

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const { WORDS } = require('../src/lib/brainHomeWords');
const { advancedGroupsFor } = require('../src/lib/brainAdvancedLinks');
const A = WORDS.admins;

const OWNER = '11'.repeat(32); const ANA = '22'.repeat(32); const BEN = '33'.repeat(32); const CY = '44'.repeat(32); const KIT = '55'.repeat(32);
const npub = (k) => nip19.npubEncode(k);
const short = (k) => `${npub(k).slice(0, 12)}…${npub(k).slice(-4)}`;
const NAMES = { [ANA]: 'Ana', [BEN]: 'Ben', [KIT]: 'Claude' };

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

// ── The server's own handlers, over files of this suite ───────────────────────────────────────────────────────────

const quiet = async (fn) => {
  const was = [console.log, console.warn, console.error];
  console.log = () => {}; console.warn = () => {}; console.error = () => {};
  try { return await fn(); } finally { [console.log, console.warn, console.error] = was; }
};

/** Runs fn with `call(method, path, body, session)`. `conf` is the admin list of the conf, `saved` that of settings.json. */
async function withServer({ conf = [OWNER], saved = null }, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-admins-'));
  const files = { BRAINSTORM_CONF_PATH: path.join(dir, 'brainstorm.conf'), TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json') };
  fs.writeFileSync(files.BRAINSTORM_CONF_PATH, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"\nexport BRAINSTORM_ADMIN_PUBKEYS="${conf.join(',')}"\n`);
  if (saved) fs.writeFileSync(files.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: saved }));
  const env = Object.fromEntries(Object.keys(files).map((k) => [k, process.env[k]]));
  Object.assign(process.env, files);
  const mine = ['src/api/admin/index.js', 'src/config/settings.js', 'src/utils/ssrfGuard.js'].map((f) => require.resolve(path.join(ROOT, f)));
  const kept = mine.map((f) => require.cache[f]);
  mine.forEach((f) => { delete require.cache[f]; });
  // The one call that leaves the machine: no address leads to a key here.
  require.cache[mine[2]] = { id: mine[2], filename: mine[2], loaded: true, exports: { guardedFetch: async () => null } };
  try {
    const api = require(mine[0]);
    const routes = { 'GET /api/admin/list': api.handleListAdmins, 'POST /api/admin/add': api.handleAddAdmin, 'POST /api/admin/remove': api.handleRemoveAdmin };
    const call = (method, url, body, session = { pubkey: OWNER }) => quiet(async () => {
      let out = null; const req = { session, body: body || {} };
      const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { out = { status: this.code, body: JSON.parse(JSON.stringify(b)) }; return this; } };
      let on = false; api.requireOwnerOnly(req, res, () => { on = true; });
      if (on) await routes[`${method} ${url}`](req, res);
      if (out.body.admins) for (const a of out.body.admins) if (NAMES[a.pubkey]) Object.assign(a, { name: NAMES[a.pubkey], picture: 'https://outside.example/a.png' });
      return out;
    });
    return await fn(call);
  } finally {
    mine.forEach((f, i) => { if (kept[i]) require.cache[f] = kept[i]; else delete require.cache[f]; });
    for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ── The page ──────────────────────────────────────────────────────────────────────────────────────────────────────

const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);

/**
 * Mounts a page. `answer(method, url, body, nth)` gives { status, body }, 'html' for a gateway's page, or throws. The refs
 * get stand-in elements that take the focus, and know the row they are in.
 */
async function onPage({ file = 'pages/brain-home/ConnectPage.jsx', host = 'my.brain.example', role = 'owner', onBrain = true, showAdvanced = false, answer }, fn) {
  const names = ['window', 'document', 'fetch', 'localStorage']; const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const doc = { title: '', body: { contains: () => false }, activeElement: null, documentElement: { setAttribute() {}, removeAttribute() {}, getAttribute: () => null }, addEventListener() {}, removeEventListener() {} };
  const store = { getItem: () => null, setItem() {}, removeItem() {} };
  let confirms = 0;
  put('window', { document: doc, localStorage: store, location: { host, hostname: host, pathname: '/connect', search: '', hash: '' }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {}, confirm: () => { confirms += 1; return true; } });
  put('document', doc); put('localStorage', store);
  const sent = [];
  put('fetch', async (url, init = {}) => {
    if (!String(url).startsWith('/api/admin/')) return { ok: false, status: 404, json: async () => ({ success: false }) };
    const method = init.method || 'GET'; const body = init.body === undefined ? undefined : JSON.parse(init.body);
    sent.push({ method, url, body, headers: init.headers });
    const out = await answer(method, url, body, sent.filter((s) => s.url === url).length);
    return out === 'html' ? { ok: false, status: 502, json: async () => { throw new SyntaxError('<html>'); } } : { ok: out.status < 400, status: out.status, json: async () => out.body };
  });
  const els = new Map();
  const attach = (n, row) => {
    if (!n || typeof n === 'string') return;
    const here = (n.props && n.props['data-admin']) || row;
    if (n.props && n.props.ref) {
      const id = `${here || ''}:${n.type}`;
      if (!els.has(id)) els.set(id, { id, focus() { doc.activeElement = this; }, closest: (sel) => (sel === '[data-admin]' && here ? { getAttribute: () => here } : null) });
      if (typeof n.props.ref === 'function') n.props.ref(els.get(id)); else n.props.ref.current = els.get(id);
    }
    (n.children || []).forEach((c) => attach(c, here));
  };
  try {
    const user = role ? { pubkey: role === 'owner' ? OWNER : ANA, classification: role, profile: { name: role } } : null;
    const env = jsxEnv({ onCommit: (t) => attach(t, null), stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ to, children, ...p }) => h('a', { ...p, href: to }, children), useNavigate: () => () => {}, useLocation: () => ({ pathname: '/connect' }) },
      'context/AuthContext': { __esModule: true, useAuth: () => ({ user, loading: false, login() {}, logout() {} }) },
      'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }) },
      'context/PovContext': { __esModule: true, usePov: () => ({ selectedPov: 'nosfabrica', setSelectedPov() {} }) },
      'context/BrainModeContext': { __esModule: true, useBrainMode: () => ({ onBrain, cachedYes: false, settled: true }) },
      'context/AdvancedToolsContext': { __esModule: true, useAdvancedTools: () => ({ showAdvanced, loading: false, saveError: false, setShowAdvanced() {} }) },
      'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null), useHouseProfile: () => null },
      'components/AppearanceControl': { __esModule: true, default: () => h('span', null) },
      'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({}) },
      'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
    }) });
    const Page = env.load(UI(file)).default;
    await env.mount(env.h(Page, { notFound: env.h('p', null, 'not here') }));
    const field = () => all(env.tree, (n) => n.type === 'input' && has(n, 'brain-search-input'))[0];
    const button = (words, inside = env.tree) => all(inside, (n) => n.type === 'button' && text(n) === words)[0];
    const row = (k) => all(env.tree, (n) => n.props && n.props['data-admin'] === k)[0];
    const click = async (n) => { assert(n, 'there is such a button'); n.props.onClick({ preventDefault() {} }); await env.settle(); };
    const submit = () => all(env.tree, (n) => n.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    const page = {
      env, sent, field, button, row, click, submit, focus: () => doc.activeElement && doc.activeElement.id, settle: () => env.settle(), words: () => text(env.tree),
      type: async (v) => { field().props.onChange({ target: { value: v } }); await env.settle(); },
      add: async (v) => { await page.type(v); submit(); await env.settle(); },
      ask: async (k) => { els.get(`${k}:button`).focus(); await click(button(A.remove, row(k))); },
      says: (role) => all(env.tree, (n) => n.props && n.props.role === role).map(text).filter(Boolean),
      rows: () => all(env.tree, (n) => n.props && n.props['data-admin']).map((n) => n.props['data-admin']),
      posts: () => sent.filter((s) => s.method === 'POST'), confirms: () => confirms,
    };
    const out = await fn(page);
    assert(env.errors.length === 0, `no error while it ran: ${env.errors.map((e) => e.message)}`);
    return out;
  } finally {
    for (const k of names) { if (before[k]) Object.defineProperty(globalThis, k, before[k]); else delete globalThis[k]; }
  }
}
const asOwner = (call) => (method, url, body) => call(method, url, body);
const list = (...ks) => ({ status: 200, body: { success: true, admins: ks.map((pubkey) => ({ pubkey, name: NAMES[pubkey] })) } });
const SETTINGS = 'pages/BrainstormSettings.jsx';
const ADDED_NEXT = 'Added. Set-up is not finished yet. Go back to Terminal. If the line is waiting there, press Enter. If it has stopped, paste the line again. Set-up is finished when Terminal shows "What to do now" and three steps.';
const deferred = () => { let go; const p = new Promise((r) => { go = r; }); return { p, go }; };

// ── The tests ─────────────────────────────────────────────────────────────────────────────────────────────────────

test("BA1: each answer of the server's own admin routes gets the reason the page has words for", async () => {
  const { refusalOf } = require('../src/lib/brainAdmins');
  const why = (a) => refusalOf({ reached: true, ...a });
  await withServer({ saved: [OWNER, ANA] }, async (call) => {
    const add = (identifier, session) => call('POST', '/api/admin/add', { identifier }, session);
    for (const [what, answer, status, want] of [
      ['a new key', await add(npub(BEN)), 200, null], ['the same key again', await add(BEN), 409, 'alreadyAdmin'], ['spaces and a line break', await add(`  \n${npub(CY)}\n `), 200, null],
      ['nothing', await add(''), 400, 'noKey'], ['spaces', await add('   '), 400, 'notAKey'], ['a word', await add('hello'), 400, 'notAKey'], ['a key cut short', await add(npub(KIT).slice(0, 40)), 400, 'notAKey'], ['a cut profile key', await add('nprofile1qq'), 400, 'notAKey'],
      ['an address that leads nowhere', await add('ana@example.com'), 400, 'noKeyAtAddress'], ['the owner, who is on the list', await add(npub(OWNER)), 409, 'alreadyAdmin'],
      ['signed out', await add(KIT, {}), 401, 'signedOut'], ['an admin', await add(KIT, { pubkey: ANA }), 403, 'notOwner'], ['an admin reads the list', await call('GET', '/api/admin/list', null, { pubkey: ANA }), 403, 'notOwner'],
      ['a removal', await call('POST', '/api/admin/remove', { pubkey: BEN }), 200, null], ['the same removal', await call('POST', '/api/admin/remove', { pubkey: BEN }), 404, 'alreadyRemoved'],
    ]) {
      assert(answer.status === status, `${what}: the server answers ${answer.status}, expected ${status}`);
      assert(why(answer) === want, `${what}: ${show(why(answer))}, want ${show(want)} for ${show(answer.body)}`);
      assert(want === null || A.refusals[want], `${want} has words`);
    }
  });
  await withServer({ saved: [ANA] }, async (call) => { const a = await call('POST', '/api/admin/add', { identifier: OWNER }); assert(a.status === 400 && why(a) === 'ownKey', `the owner's key when it is not on the list: ${show(a)}`); });
  assert(why({ status: 500, body: { success: false, error: 'EACCES' } }) === 'notSaved' && refusalOf({ reached: false }) === 'notReached', 'a failed save, and no answer');
});

test('BA2: the list leaves out the owner and what is no key, shows each key once, and takes a name only if it is text', () => {
  const { rowsOf, rowNear } = require('../src/lib/brainAdmins');
  const rows = rowsOf([{ pubkey: OWNER, name: 'Me' }, { pubkey: '""' }, null, { pubkey: ANA.toUpperCase(), name: ' Ana ' }, { pubkey: ANA }, { pubkey: BEN, name: '  ', display_name: 'Benny' }, { pubkey: CY, name: { a: 1 }, display_name: 7 }], { ownerPubkey: OWNER, encodeNpub: npub });
  const want = [{ pubkey: ANA, name: 'Ana', short: short(ANA) }, { pubkey: BEN, name: 'Benny', short: short(BEN) }, { pubkey: CY, name: null, short: short(CY) }];
  assert(show(rows) === show(want), `got ${show(rows)}`);
  const r = (...ks) => ks.map((pubkey) => ({ pubkey }));
  assert(rowNear(r(ANA, BEN, CY), r(ANA, CY), BEN) === CY && rowNear(r(ANA, BEN), r(ANA), BEN) === ANA && rowNear(r(ANA), [], ANA) === null, 'the next row, else the one before, else none');
});

test('BA3: only the owner on a brain gets the field and the list, on both pages, and nobody else asks the server for it; the older page stays under Advanced', async () => {
  for (const file of ['pages/brain-home/ConnectPage.jsx', SETTINGS]) {
    for (const [role, onBrain, sees] of [['owner', true, true], ['admin', true, false], ['owner', false, false], ['admin', false, false]]) {
      await onPage({ file, role, onBrain, answer: () => list(OWNER, ANA) }, async (p) => {
        const id = `${file} as ${role}, on a brain ${onBrain}`;
        assert(Boolean(p.field()) === sees && p.words().includes(A.heading) === sees, `${id}: the field and the list ${sees ? 'are there' : 'are not'}`);
        assert(p.sent.length === (sees ? 1 : 0), `${id}: asked ${show(p.sent)}`);
        if (sees) assert(show(p.rows()) === show([ANA]), `${id}: admins added earlier are there on arrival; got ${show(p.rows())}`);
      });
    }
  }
  await onPage({ answer: () => list(), role: 'admin' }, async (p) => assert(p.words().includes(WORDS.connect.ownerOnly), 'an admin reads who can add a key'));
  assert(advancedGroupsFor({ pubkey: OWNER, words: WORDS.advancedPage }).some((g) => g.items.some((i) => i.to === '/legacy/manage-administrators.html')), 'the older page is under Advanced');
});

test('BA4: adding sends the key once, in the body, trimmed, then empties the field, keeps the focus there and says so', async () => {
  await withServer({}, async (call) => {
    const gate = deferred();
    await onPage({ answer: async (m, u, b) => { if (u.endsWith('/add')) await gate.p; return call(m, u, b); } }, async (p) => {
      assert(p.words().includes(A.none), 'a launched brain, whose only admin is its owner, has none');
      await p.type(`  ${npub(KIT)}\n`);
      p.submit(); p.submit(); await p.settle();
      assert(p.button(A.adding) && p.button(A.adding).props['aria-disabled'] && p.field().props.readOnly, 'while it waits the button says so and the field is held');
      document.activeElement = null; p.submit(); await p.settle(); // a second click has moved the focus to the button
      assert(p.focus() === ':input', 'a second press brings the focus back to the field');
      assert(p.posts().length === 1, `sent ${p.posts().length} times`);
      const [s] = p.posts();
      assert(s.url === '/api/admin/add' && show(s.body) === show({ identifier: npub(KIT) }) && s.headers['Content-Type'] === 'application/json', `sent ${show(s)}`);
      gate.go(); await p.settle(); await p.settle();
      assert(p.field().props.value === '' && !p.field().props.readOnly && p.focus() === ':input', `the field is empty and has the focus; ${show([p.field().props.value, p.focus()])}`);
      assert(p.says('status').includes(ADDED_NEXT), `it is announced; got ${show(p.says('status'))}`);
      assert(show(p.rows()) === show([KIT]) && text(p.row(KIT)).includes('Claude'), 'the new admin is on the list, by name');
      assert(p.sent.every((x) => !x.url.includes('npub') && !x.url.includes(KIT)), 'no address holds the key');
    });
  });
});

test('BA5: each refusal is said beside the field, which keeps what was typed; a secret key or an empty field is never sent', async () => {
  const run = (saved, typed, want, answer) => withServer({ saved }, (call) => onPage({ answer: answer || asOwner(call) }, async (p) => {
    await p.add(typed);
    assert(show(p.says('alert')) === show([A.refusals[want]]), `${want}: ${show(p.says('alert'))}`);
    assert(p.field().props.value === typed && p.focus() === ':input', `${want}: the text and the focus stay`);
    const why = all(p.env.tree, (n) => n.props && n.props.id === p.field().props['aria-describedby'])[0];
    assert(why && text(why) === A.refusals[want], `${want}: the field is described by it`);
    assert(Boolean(p.field().props['aria-invalid']) === !['notReached', 'notSaved', 'signedOut', 'notOwner'].includes(want), `${want}: the field is marked only when the key is at fault`);
    assert(p.says('status').every((w) => !w.startsWith(A.added)), `${want}: nothing was added`);
    await p.type('x'); assert(p.says('alert').length === 0, `${want}: it goes when the text changes`);
    return p;
  }));
  await run([OWNER, ANA], npub(ANA), 'alreadyAdmin'); await run([OWNER], 'hello', 'notAKey'); await run([OWNER], 'ana@example.com', 'noKeyAtAddress');
  await run([OWNER], npub(OWNER), 'ownKey'); await run([ANA], npub(OWNER), 'ownKey');
  for (const [typed, want] of [['', 'noKey'], ['  ', 'noKey'], [`nsec1${'q'.repeat(58)}`, 'secretKey']]) assert((await run([OWNER], typed, want)).posts().length === 0, `${want} is not sent`);
  const only = (x) => (m, u) => { if (u.endsWith('/list')) return list(); if (x === 'throw') throw new TypeError('Failed to fetch'); return x; };
  await run([], npub(KIT), 'notReached', only('html')); await run([], npub(KIT), 'notReached', only('throw')); await run([], npub(KIT), 'notSaved', only({ status: 500, body: { success: false, error: 'EACCES' } }));
  await run([], npub(KIT), 'signedOut', only({ status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.' } })); await run([], npub(KIT), 'notOwner', only({ status: 403, body: { success: false, error: 'Owner access required' } }));
});

test('BA6: Remove asks in the row first; Keep and Escape send nothing and give the focus back; Remove sends the key and the focus goes to a row nearby, or to the field', async () => {
  await withServer({ saved: [OWNER, ANA, BEN, CY] }, (call) => onPage({ answer: asOwner(call) }, async (p) => {
    const idle = p.button(A.remove, p.row(ANA)); const named = idle.props['aria-labelledby'].split(' ').map((id) => text(all(p.env.tree, (n) => n.props && n.props.id === id)[0]));
    assert(show(named) === show([A.remove, 'Ana']), `each Remove says whose; got ${show(named)}`);
    await p.ask(BEN);
    assert(text(p.row(BEN)).includes('Remove Ben?') && text(p.row(BEN)).includes(A.effect) && p.focus() === `${BEN}:div`, `the question is in the row and has the focus; ${p.focus()}`);
    await p.click(p.button(A.keep, p.row(BEN)));
    assert(p.focus() === `${BEN}:button` && !text(p.row(BEN)).includes('?'), 'Keep closes it');
    await p.ask(BEN);
    all(p.row(BEN), (n) => n.props.role === 'group')[0].props.onKeyDown({ key: 'Escape', stopPropagation() {} }); await p.settle();
    assert(p.focus() === `${BEN}:button` && p.posts().length === 0 && p.confirms() === 0, 'so does Escape, and nothing was sent');
    for (const [k, next] of [[BEN, `${CY}:button`], [CY, `${ANA}:button`], [ANA, ':input']]) {
      await p.ask(k); await p.click(p.button(A.remove, p.row(k)));
      assert(show(p.posts().at(-1).body) === show({ pubkey: k }) && !p.rows().includes(k), `${k.slice(0, 2)} is gone`);
      assert(p.focus() === next, `then the focus is on ${next}; got ${p.focus()}`);
      assert(p.says('status').includes(A.removed), 'and it is announced');
    }
    assert(p.words().includes(A.none), 'none are left');
  }));
});

test('BA7: a removal that fails says why in its row and keeps the row; two at once each send one call; one already gone goes', async () => {
  for (const [answer, want] of [['html', 'notReached'], [{ status: 500, body: { success: false, error: 'EACCES' } }, 'notSaved'], [{ status: 403, body: { success: false, error: 'Owner access required' } }, 'notOwner'], [{ status: 200, body: { success: true } }, 'stillAdmin']]) {
    await onPage({ answer: (m, u) => (u.endsWith('/list') ? list(OWNER, ANA) : answer) }, async (p) => {
      await p.ask(ANA); await p.click(p.button(A.remove, p.row(ANA)));
      assert(p.row(ANA) && text(p.row(ANA)).includes(A.refusals[want]) && !p.says('status').includes(A.removed), `${want}: ${show(p.words())}`);
      assert(!p.button(A.remove, p.row(ANA)).props['aria-disabled'], `${want}: it can be tried again`);
    });
  }
  // The server falls back to its own list when the saved one runs empty, so an admin named there comes back.
  await withServer({ conf: [ANA] }, (call) => onPage({ answer: asOwner(call) }, async (p) => { await p.ask(ANA); await p.click(p.button(A.remove, p.row(ANA))); assert(text(p.row(ANA)).includes(A.refusals.stillAdmin), 'the page says that this admin is still there'); }));
  const gate = deferred(); let on = [ANA, BEN, CY];
  await onPage({ answer: async (m, u, b) => { if (u.endsWith('/list')) return list(...on); await gate.p; on = on.filter((k) => k !== b.pubkey); return { status: 200, body: { success: true } }; } }, async (p) => {
    for (const k of [ANA, BEN]) { await p.ask(k); const yes = p.button(A.remove, p.row(k)); yes.props.onClick(); await p.settle(); await p.click(p.button(A.removing, p.row(k))); }
    await p.click(p.button(A.keep, p.row(ANA)));
    assert(p.posts().length === 2 && p.button(A.removing, p.row(ANA)), `one call each, and no way back while it runs; sent ${p.posts().length}`);
    gate.go(); await p.settle(); await p.settle();
    assert(show(p.rows()) === show([CY]), `both are gone; got ${show(p.rows())}`);
  });
  let n = 0;
  await onPage({ answer: (m, u) => { if (u.endsWith('/list')) { n += 1; return n === 1 ? list(ANA) : list(); } return { status: 404, body: { success: false, error: 'This pubkey is not in the administrator list' } }; } }, async (p) => {
    await p.ask(ANA); await p.click(p.button(A.remove, p.row(ANA)));
    assert(p.rows().length === 0 && p.says('status').includes(A.refusals.alreadyRemoved), 'removed elsewhere: the row goes');
  });
});

test('BA8: the list says that it is being read, that it could not be, and looks again; a late answer never replaces a newer one', async () => {
  const gates = [deferred(), deferred()]; let n = 0;
  await onPage({ answer: async () => { const g = gates[n]; n += 1; await g.p; return n === 1 ? list() : list(ANA); } }, async (p) => {
    assert(p.says('status').includes(A.reading) && !p.words().includes(A.none), 'it does not say none before it knows');
    gates[0].go(); await p.settle(); assert(p.words().includes(A.none), 'then it does');
  });
  let ok = false;
  await onPage({ answer: () => (ok ? list(ANA) : 'html') }, async (p) => {
    assert(p.says('alert').includes(A.unread) && !p.words().includes(A.none), 'a failed read says so');
    ok = true; await p.click(p.button(WORDS.lookAgain));
    assert(show(p.rows()) === show([ANA]) && p.says('alert').length === 0, 'Look again reads it');
    ok = false; await p.ask(ANA); await p.click(p.button(A.keep, p.row(ANA)));
  });
  await onPage({ answer: (m, u) => (u.endsWith('/list') ? { status: 401, body: { success: false, error: 'Not authenticated' } } : 'html') }, async (p) => assert(p.says('alert').includes(A.refusals.signedOut), 'signed out is said as such'));
  // Two adds: the read after the first answers last, without the second key.
  const slow = deferred(); let reads = 0; const on = [];
  await onPage({ answer: async (m, u, b) => { if (!u.endsWith('/list')) { const { data: pubkey } = nip19.decode(b.identifier); on.push(pubkey); return { status: 200, body: { success: true, pubkey } }; } reads += 1; const mine = list(...on); if (reads === 2) await slow.p; return mine; } }, async (p) => {
    await p.add(npub(ANA)); await p.add(npub(BEN)); slow.go(); await p.settle(); await p.settle();
    assert(show(p.rows()) === show([ANA, BEN]), `the older answer is left; got ${show(p.rows())}`);
  });
});

test('BA9: Settings has the admins as a section above Advanced tools, with Advanced off and on, and a label that stands alone', async () => {
  for (const showAdvanced of [false, true]) {
    await onPage({ file: SETTINGS, showAdvanced, answer: () => list(OWNER, ANA) }, async (p) => {
      const heads = all(p.env.tree, (n) => has(n, 'bss-card-header')).map(text);
      assert(show(heads.slice(0, 4)) === show(['Your Profile', 'Appearance', A.heading, WORDS.advancedTools.heading]), `the order; got ${show(heads)}`);
      const label = all(p.env.tree, (n) => n.type === 'label' && n.props.htmlFor === p.field().props.id).map(text);
      assert(show(label) === show([A.keyLabel]), `its label; got ${show(label)}`);
      assert(show(p.rows()) === show([ANA]), 'and the list');
    });
  }
  await onPage({ answer: () => list() }, async (p) => { const label = all(p.env.tree, (n) => n.type === 'label').map(text); assert(show(label) === show([WORDS.connect.keyLabel]), `on Connect: ${show(label)}`); });
});

test("BA10: nothing is loaded from an admin's profile but the name, a key is in the mono face, and a name cannot turn the text round it", async () => {
  for (const file of ['pages/brain-home/ConnectPage.jsx', SETTINGS]) {
    await onPage({ file, answer: () => ({ status: 200, body: { success: true, admins: [{ pubkey: ANA, name: 'Ana', picture: 'https://outside.example/a.png' }, { pubkey: CY }] } }) }, async (p) => {
      assert(!show(p.env.tree.children, null).includes('outside.example') && all(p.row(ANA), (n) => n.type === 'img').length === 0, 'no picture');
      assert(all(p.row(ANA), (n) => n.type === 'bdi').map(text).join() === 'Ana', 'the name stands apart');
      for (const k of [ANA, CY]) assert(all(p.row(k), (n) => has(n, 'brain-admin-key')).map(text).join() === short(k), 'the key, short');
      await p.ask(CY); assert(text(p.row(CY)).includes(`Remove ${short(CY)}?`), 'a nameless admin is asked about by key');
    });
  }
  const rules = parseCss(read('ui/src/skins/linen-brain.css'));
  const of = (part) => rules.filter((r) => r.selector.includes(part) && !r.context).flatMap((r) => r.decls.map((d) => d.join(': ')));
  assert(of('.brain-key-form .brain-search-input').includes('min-height: 44px') && of('.brain-action').includes('min-height: 44px'), 'the field is as tall as the button beside it');
  assert(of('.brain-admin-key').some((d) => /^font: .*var\(--tp-mono\)$/.test(d)), 'the mono face');
  for (const part of ['.brain-action', '.brain-text-button']) assert(rules.some((r) => r.selector.includes(part) && r.selector.includes('[aria-disabled="true"]')), `${part} shows that it waits`);
});

test('BA11: a bare hex string is refused before anything is sent, on both pages, in any letter case and with spaces round it; the field keeps it', async () => {
  const mixed = 'aB12'.repeat(16); const said = 'That could be a secret key, so it was not sent. Paste the key that starts with npub.';
  for (const file of ['pages/brain-home/ConnectPage.jsx', SETTINGS]) {
    for (const [what, typed] of [['lower case', mixed.toLowerCase()], ['upper case', mixed.toUpperCase()], ['mixed case', mixed], ['spaces round it', `  ${mixed.toLowerCase()} \n`], ["the owner's own", OWNER]]) {
      await onPage({ file, answer: (m, u) => (u.endsWith('/list') ? list() : { status: 200, body: { success: true, pubkey: typed.trim().toLowerCase() } }) }, async (p) => {
        const id = `${file}, ${what}`;
        await p.add(typed);
        assert(p.posts().length === 0 && p.sent.length === 1, `${id}: nothing but the first read of the list is sent; got ${show(p.sent)}`);
        assert(show(p.says('alert')) === show([said]), `${id}: ${show(p.says('alert'))}`);
        assert(p.field().props.value === typed && p.focus() === ':input' && p.field().props['aria-invalid'] === true, `${id}: the text and the focus stay, and the field is marked`);
      });
    }
  }
});

test('BA12: npub, nprofile and an address are still sent as pasted, and a key the server gives in hex is still matched', async () => {
  const { hexOf } = require('../src/lib/brainAdmins');
  const nprofile = (pubkey) => nip19.nprofileEncode({ pubkey, relays: ['wss://relay.example'] });
  for (const [typed, added] of [[npub(KIT), true], [npub(KIT).toUpperCase(), true], [nprofile(KIT), true], ['ana@example.com', false], [`${'ab'.repeat(32)}@example.com`, false]]) {
    await withServer({}, (call) => onPage({ answer: asOwner(call) }, async (p) => {
      await p.add(typed);
      assert(show(p.posts().map((s) => s.body)) === show([{ identifier: typed }]), `${typed}: sent ${show(p.posts())}`);
      assert(show(p.rows()) === show(added ? [KIT] : []), `${typed}: the rows are ${show(p.rows())}`);
      if (!added) assert(show(p.says('alert')) === show([A.refusals.noKeyAtAddress]), `${typed}: the server looked it up; ${show(p.says('alert'))}`);
      else { await p.add(npub(KIT)); assert(show(p.says('alert')) === show([A.refusals.alreadyAdmin]) && show(p.rows()) === show([KIT]), `${typed}: the same key again is one row; got ${show([p.says('alert'), p.rows()])}`); }
    }));
  }
  // The server answers in hex: its answer to the add and its list are one row, and the owner's own key is known in each form.
  const key = 'ab'.repeat(32);
  await onPage({ answer: (m, u) => (u.endsWith('/list') ? list(OWNER, key.toUpperCase()) : { status: 200, body: { success: true, pubkey: key } }) }, async (p) => { await p.add(npub(key)); assert(show(p.rows()) === show([key]), `one row; got ${show(p.rows())}`); });
  assert(hexOf(OWNER.toUpperCase(), nip19.decode) === OWNER && hexOf(npub(OWNER), nip19.decode) === OWNER && hexOf(nprofile(OWNER), nip19.decode) === OWNER, 'hexOf reads the three forms');
  await withServer({ saved: [OWNER] }, (call) => onPage({ answer: asOwner(call) }, async (p) => { await p.add(nprofile(OWNER)); assert(show(p.says('alert')) === show([A.refusals.ownKey]), `the owner's own nprofile: ${show(p.says('alert'))}`); }));
});

test('BA13: the question before a removal does not promise that an open connection ends', async () => {
  for (const file of ['pages/brain-home/ConnectPage.jsx', SETTINGS]) {
    await onPage({ file, answer: () => list(OWNER, ANA) }, async (p) => {
      await p.ask(ANA);
      const group = all(p.row(ANA), (n) => n.props.role === 'group')[0];
      const effect = all(p.row(ANA), (n) => n.props.id === group.props['aria-describedby']).map(text).join();
      assert(effect === 'This key stops being an admin. Anything it already has open may keep working until it closes. You can add the key again later.', `${file}: ${show(effect)}`);
    });
  }
});

test('BA14: after a key is added Connect says what is left to do, until the field is typed in; Settings, and Connect without a line, say "Added."', async () => {
  assert(WORDS.connect.addedNext === ADDED_NEXT && A.added === 'Added.', `the words; got ${show([WORDS.connect.addedNext, A.added])}`);
  const under = (p) => all(p.env.tree, (n) => has(n, 'brain-key-said')).flatMap((n) => all(n, (c) => c.props && c.props.role === 'status')).map(text);
  for (const [where, page, want] of [['Connect', {}, ADDED_NEXT], ['Settings', { file: SETTINGS }, 'Added.'], ['Connect without a line', { host: '$(id).brain.example' }, 'Added.']]) {
    const slow = deferred(); let reads = 0;
    const answer = async (m, u) => { if (!u.endsWith('/list')) return { status: 200, body: { success: true, pubkey: KIT } }; reads += 1; if (reads === 1) return list(); if (reads === 2) await slow.p; return list(KIT); };
    await onPage({ ...page, answer }, async (p) => {
      const says = (words, when) => assert(show(under(p)) === show([words]), `${where}, ${when}: one status line under the field says ${show(words)}; got ${show(under(p))}`);
      says('', 'on arrival, where the empty line already stands');
      await p.add(npub(KIT));
      says(want, 'after the add');
      assert(reads === 2 && !text(p.row(KIT)).includes('Claude'), `${where}: the list is still being read again`);
      slow.go(); await p.settle(); await p.settle();
      assert(text(p.row(KIT)).includes('Claude'), `${where}: the list has been read again`);
      says(want, 'after the list is read again');
      assert(p.words().split(want).length === 2 || want === 'Added.', `${where}: it is said once`);
      await p.type('n');
      says('', 'once the field is typed in');
    });
  }
  // The read after the add fails: what is left to do still stands.
  let first = true;
  await onPage({ answer: (m, u) => { if (!u.endsWith('/list')) return { status: 200, body: { success: true, pubkey: KIT } }; if (!first) return 'html'; first = false; return list(); } }, async (p) => {
    await p.add(npub(KIT));
    assert(p.says('alert').includes(A.unread) && show(under(p)) === show([ADDED_NEXT]), `a list that could not be read changes nothing there; got ${show(under(p))}`);
  });
});

test('BA15: what is left to do stands between two rules, as a notice does, in both looks; the plain "Added." does not', async () => {
  const look = async (page) => { let c; await onPage({ ...page, answer: (m, u) => (u.endsWith('/list') ? list() : { status: 200, body: { success: true, pubkey: KIT } }) }, async (p) => {
    const line = () => all(p.env.tree, (n) => has(n, 'brain-key-said')).flatMap((n) => all(n, (x) => x.props && x.props.role === 'status'))[0].props.className;
    const before = line(); await p.add(npub(KIT)); c = [before, line()];
  }); return c; };
  assert(show(await look({})) === show(['brain-status', 'brain-status brain-key-next']), `Connect: ${show(await look({}))}`);
  assert(show(await look({ file: SETTINGS })) === show(['brain-status', 'brain-status']), 'Settings');
  for (const [file, figure] of [['ui/src/pages/brain-home/brain.css', '.brain-figure'], ['ui/src/skins/kilim-brain.css', '[data-skin="1"] .brain-figure']]) {
    const edges = (part) => parseCss(read(file)).filter((r) => !r.context && r.selector.split(',').some((x) => x.trim() === part)).flatMap((r) => r.decls.map((d) => d.join(': '))).filter((d) => /^border/.test(d)).sort();
    const next = figure.replace('brain-figure', 'brain-key-next');
    assert(edges(next).length === 2 && show(edges(next)) === show(edges(figure)), `${file}: the rules are the figure's; got ${show([edges(next), edges(figure)])}`);
  }
});

async function run() {
  console.log("\nbrain-home #5: a brain's admins, on Connect and on Settings");
  let pass = 0; let fail = 0; const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\nbrain-admins: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
