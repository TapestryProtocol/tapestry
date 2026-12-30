'use strict';
/**
 * brain-home #2: one top bar on a brain, and Linen on the brain's own pages.
 *
 * Story: engineering-team/stories/brain-home/2-one-bar-and-linen-on-a-brain.md
 * ADR:   engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md
 * Plan:  engineering-team/stories/brain-home/2-one-bar-and-linen-on-a-brain.test-plan.md (BB1-BB12)
 *        engineering-team/stories/brain-home/6-the-explorer-in-the-top-bar.test-plan.md (BB1, BB2, BB13)
 *
 * Stack-free. The components run through test/helpers/jsxRender.js with a stand-in window, and the stylesheets are
 * parsed. No browser opens, so how a page looks is outside this suite; the test plan says how that was checked.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, hexToRgb, contrast } = require('./appearance-setting.test.js').helpers;
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const HOST = 'my.brain.example';
const KEY = `tapestry_brain_v2_${HOST}`;
const PK = '11'.repeat(32);
const HERE = '[data-skin="2"]';
const SKIN = UI('skins/skin.js');
const BRAIN_LINEN = 'ui/src/skins/linen-brain.css';
const STATUS = '/api/tapestry/lifecycle/setup-status';
const X = require(path.join(ROOT, 'src/lib/explorerWords.js')).WORDS;
const W = require(path.join(ROOT, 'src/lib/brainHomeWords.js')).WORDS;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));

// ── A browser to stand in ─────────────────────────────────────────────────────────────────────────────────────────

/** Runs fn with a window at `pathname` whose browser holds `kept` ('yes', 'no' or null). `storage: 'blocked'` throws. */
async function inBrowser({ pathname = '/', kept = null, storage = null, fetchImpl = async () => { throw new Error('no network'); } }, fn) {
  const names = ['window', 'document', 'fetch'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const map = new Map(kept ? [[KEY, kept]] : []);
  const root = { skin: null, log: [], setAttribute(n, v) { if (n === 'data-skin') { root.skin = v; root.log.push(v); } }, removeAttribute(n) { if (n === 'data-skin') { root.skin = null; root.log.push(null); } }, getAttribute: () => null };
  const win = {
    location: { host: HOST, hostname: HOST, pathname, search: '', hash: '', origin: `https://${HOST}`, replace() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {},
  };
  const store = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  Object.defineProperty(win, 'localStorage', { get() { if (storage === 'blocked') throw new Error('blocked'); return store; } });
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('window', win); put('fetch', fetchImpl);
  put('document', { title: 'Brainstorm Search', documentElement: root, body: { contains: () => false }, activeElement: null, addEventListener() {}, removeEventListener() {} });
  try { return await fn({ root, win, kept: () => map.get(KEY) }); } finally {
    for (const k of names) { if (before[k]) Object.defineProperty(globalThis, k, before[k]); else delete globalThis[k]; }
  }
}

const person = (role) => (role ? { pubkey: PK, classification: role, profile: { name: 'Ann' } } : null);
const answer = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const setupSays = (on) => async (url) => (String(url) === STATUS ? answer({ success: true, data: { on, graph: 'ready' } }) : answer({ success: false }, 404));

/** An environment with the menu recorded, and the signed-in person, the brain's answer and the Advanced switch given. */
function envWith({ brain = null, advanced = false, advancedLoading = false, dark = false, auth, navigated = [], more = () => ({}) }) {
  const menus = [];
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ to, children, onClick, ...rest }) => h('a', { ...rest, href: to, onClick: () => navigated.push(to) }, children), useNavigate: () => () => {}, useLocation: () => ({ pathname: '/' }) },
      'context/AuthContext': { __esModule: true, useAuth: () => ({ login: async () => {}, logout: async () => {}, loading: false, user: null, ...auth }) },
      'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware: null }) },
      'context/PovContext': { __esModule: true, usePov: () => ({ selectedPov: 'nosfabrica', setSelectedPov() {} }) },
      'context/AppearanceContext': { __esModule: true, useAppearance: () => ({ choice: 'system', resolved: dark ? 'dark' : 'light', setChoice() {} }) },
      ...(brain ? { 'context/BrainModeContext': { __esModule: true, useSearchHref: () => '/', useBrainMode: () => ({ onBrain: false, checking: false, cachedYes: false, settled: true, setupData: null, setupError: null, refreshSetup: async () => ({}), ...brain }) } } : {}),
      'context/AdvancedToolsContext': { __esModule: true, useAdvancedTools: () => ({ showAdvanced: advanced, loading: advancedLoading, saveError: false, setShowAdvanced() {} }) },
      'components/BrainstormUserMenu': { __esModule: true, useHouseProfile: () => null, default: (props) => { menus.push(props); return h('div', { className: 'bs-usermenu' }, h('button', { type: 'button', 'aria-label': props.buttonLabel })); } },
      'components/AppearanceControl': { __esModule: true, default: () => h('div', null, 'APPEARANCE') },
      'pages/BrainstormSearch': { __esModule: true, default: () => h('div', null, 'BRAINSTORM SEARCH') },
      ...more(h),
    }),
  });
  return { env, menus, navigated };
}

/** What a bar holds, left to right. */
function reads(bar) {
  const out = [];
  (function go(n) {
    if (typeof n === 'string') { if (n.trim()) out.push(n.trim()); return; }
    if (!n || !n.type) return;
    if (n.type === 'a') { out.push(`${n.props['aria-label'] || text(n).trim()} -> ${n.props.href}${n.props['aria-current'] ? ' (current)' : ''}`); return; }
    if (n.type === 'button') { out.push(`[${n.props['aria-label']}]`); return; }
    for (const c of n.children || []) go(c);
  })(bar);
  return out;
}
const barsOf = (tree) => all(tree, (n) => n.type === 'header');
const noErrors = (env) => assert(env.errors.length === 0, `rendering raised ${env.errors.map((e) => e.message).join('; ')}`);

// ── The bar ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('BB1: on a brain each of its pages has the logo that goes home, the address, the links with the page in view marked, and the account button, in that order', async () => {
  for (const [current, advanced] of [['home', false], ['settings', false], ['connect', false], ['home', true], ['settings', true], ['advanced', true]]) {
    await inBrowser({}, async () => {
      const { env } = envWith({ brain: { onBrain: true }, advanced, auth: { user: person('owner') } });
      await env.mount(env.h(env.load(UI('components/BrainTopBar.jsx')).default, { current }));
      noErrors(env);
      const mark = (k) => (k === current ? ' (current)' : '');
      const want = [`${W.nav.home} -> /`, HOST, `${W.nav.home} -> /${mark('home')}`, 'Explorer -> /explorer', `${W.nav.settings} -> /settings${mark('settings')}`, ...(advanced ? [`${W.nav.advanced} -> /advanced${mark('advanced')}`] : []), `[${W.nav.accountMenu}]`];
      assert(show(reads(env.tree)) === show(want), `${current}, Advanced ${advanced ? 'on' : 'off'}: want ${show(want)}, got ${show(reads(env.tree))}`);
      const [logo] = byClass(env.tree, 'brain-top-bar-logo');
      const img = all(logo, (n) => n.type === 'img');
      assert(img.length === 1 && img[0].props.alt === '', `the logo is one picture with an empty alt, so the link's name is its label; got ${show(img.map((i) => i.props))}`);
      assert(byClass(env.tree, 'brain-top-bar-host')[0].props.title === HOST, 'the address carries its whole text as a title');
    });
  }
});

const GATES = [
  ...['checking', 'failed', 'signed-out'].map((state) => ({ state, pubkey: null, classification: null })),
  { state: 'refused', pubkey: PK, classification: 'guest' }, { state: 'owner', pubkey: PK, classification: 'owner' }, { state: 'admin', pubkey: PK, classification: 'admin' },
];

async function frame(gate, o) {
  const made = envWith({ auth: { user: person(gate.classification) }, ...o });
  const Frame = made.env.load(UI('pages/explorer/ExplorerFrame.jsx')).default;
  await made.env.mount(made.env.h(Frame, { gate, onSignedOut() {} }, 'BODY'));
  noErrors(made.env);
  return made;
}

test("BB2: on a brain the Explorer has that same bar, with its own link marked, an admin's role line before the account button, and neither the wordmark nor the owner's line", async () => {
  for (const advanced of [false, true]) {
    for (const gate of GATES) {
      await inBrowser({ pathname: '/explorer' }, async () => {
        const { env } = await frame(gate, { brain: { onBrain: true }, advanced });
        const bars = barsOf(env.tree);
        assert(bars.length === 1 && has(bars[0], 'brain-top-bar'), `${gate.state}: one bar, the brain's own; got ${show(bars.map((b) => b.props.className))}`);
        const want = [`${W.nav.home} -> /`, HOST, `${W.nav.home} -> /`, 'Explorer -> /explorer (current)', `${W.nav.settings} -> /settings`, ...(advanced ? [`${W.nav.advanced} -> /advanced`] : []), ...(gate.state === 'admin' ? [X.X3] : []), ...(gate.pubkey ? [`[${X.X5}]`] : [])];
        assert(show(reads(bars[0])) === show(want), `${gate.state}: want ${show(want)}, got ${show(reads(bars[0]))}`);
        const marked = byClass(bars[0], 'brain-top-bar-link').filter((n) => has(n, 'is-current') || n.props['aria-current']);
        assert(marked.length === 1 && has(marked[0], 'is-current') && marked[0].props['aria-current'] === 'page' && text(marked[0]) === W.nav.explorer, `${gate.state}: the Explorer's link is drawn and named as the current one, and no other is; got ${show(marked.map((n) => n.props))}`);
        assert(!all(env.tree, (n) => /wordmark/.test(n.props.src || '')).length && !text(env.tree).includes(X.X2), `${gate.state}: no Brainstorm wordmark and no ${show(X.X2)}`);
      });
    }
  }
});

test('BB3: the Explorer gives its account menu the same props on a brain as off one', async () => {
  const kept = {};
  for (const onBrain of [false, true]) {
    await inBrowser({ pathname: '/explorer' }, async () => {
      const { menus } = await frame(GATES[4], { brain: { onBrain } });
      const p = menus.at(-1);
      assert(p.extraSection && p.searchingAsNote === X.X6 && p.headNote === HOST && p.currentKey === 'explorer' && p.showAlerts === false && p.showIcons === false && p.openSignal === 0 && p.closeSignal === 0 && typeof p.onMenuOpen === 'function' && p.user.pubkey === PK, `the menu keeps all it had; got ${show(Object.keys(p))}`);
      kept[onBrain] = Object.keys(p).sort();
    });
  }
  assert(show(kept[true]) === show(kept[false]), `the same props; got ${show(kept)}`);
});

test("BB4: off a brain the Explorer's bar is the one it had, element by element", async () => {
  await inBrowser({ pathname: '/explorer' }, async () => {
    for (const [gate, role] of [[GATES[4], X.X2], [GATES[5], X.X3], [GATES[0], null]]) {
      const { env } = await frame(gate, { brain: { onBrain: false } });
      const plain = (n) => (typeof n === 'string' ? n : [n.type, Object.fromEntries(Object.entries(n.props).filter(([, v]) => typeof v !== 'function' && v !== undefined)), ...n.children.map(plain)]);
      const want = ['header', { className: 'explorer-top-bar' }, ['div', { className: 'explorer-top-bar-inner' },
        ['div', { className: 'explorer-brand' },
          ['a', { className: 'explorer-home', 'aria-label': 'Brainstorm home', href: '/' }, ['img', { src: '/brainstorm-wordmark.svg', alt: '', draggable: 'false', 'aria-hidden': 'true' }]],
          ['span', { className: 'explorer-name body' }, 'Explorer']],
        ['span', { className: gate.pubkey ? 'explorer-host explorer-host-moves mono' : 'explorer-host mono' }, HOST],
        ...(role ? [['span', { className: 'explorer-role body-small' }, role]] : []),
        ['div', { className: 'explorer-account' }, ...(gate.pubkey ? [['div', { className: 'bs-usermenu' }, ['button', { type: 'button', 'aria-label': 'Account menu' }]]] : [])]]];
      assert(barsOf(env.tree).length === 1, 'one bar');
      assert(show(plain(barsOf(env.tree)[0])) === show(want), `${gate.state}: got ${show(plain(barsOf(env.tree)[0]))}`);
    }
  });
});

test("BB5: the answer the browser kept picks the Explorer's bar before the first read answers, and the read then settles it", async () => {
  for (const [kept, on, first, last] of [['yes', true, 'brain-top-bar', 'brain-top-bar'], [null, true, 'explorer-top-bar', 'brain-top-bar'], ['no', true, 'explorer-top-bar', 'brain-top-bar'], ['yes', false, 'brain-top-bar', 'explorer-top-bar'], [null, false, 'explorer-top-bar', 'explorer-top-bar']]) {
    let let_go; const gate = new Promise((r) => { let_go = r; });
    await inBrowser({ pathname: '/explorer', kept, fetchImpl: async (url) => { await gate; return setupSays(on)(url); } }, async () => {
      const { env } = envWith({ auth: { user: person('owner') } });
      const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
      const Frame = env.load(UI('pages/explorer/ExplorerFrame.jsx')).default;
      await env.mount(env.h(BrainModeProvider, null, env.h(Frame, { gate: GATES[4], onSignedOut() {} }, 'BODY')));
      const now = () => barsOf(env.tree).map((b) => b.props.className).join();
      assert(now() === first, `kept ${kept}: before the answer the bar is ${first}; got ${now()}`);
      let_go(); await env.settle(); await env.settle();
      assert(now() === last, `kept ${kept}, the install says ${on}: then ${last}; got ${now()}`);
      noErrors(env);
    });
  }
});

test("BB6: the bar's markup stands in one file", () => {
  const under = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? under(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const holds = under(UI('')).filter((f) => /\.jsx?$/.test(f) && /brain-top-bar/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(UI(''), f));
  assert(show(holds) === show(['components/BrainTopBar.jsx']), `only BrainTopBar.jsx names the bar's classes; got ${show(holds)}`);
});

test('BB7: the logo is the drawing the launch page shows, each part in the colours it gives for the ground, and under 700 px the small mark that page has as its icon', async () => {
  const launch = read('deploy/launcher/public/index.html'); const css = read('deploy/launcher/public/page.css');
  const drawing = (svg) => [...svg.matchAll(/<path d="([^"]+)" fill="([^"]+)"/g)].map((m) => ({ d: m[1], fill: m[2] }));
  const shapes = (svg) => show(drawing(svg).map((x) => x.d));
  const inline = launch.match(/<a class="logo"[^>]*>(<svg[\s\S]*?<\/svg>)/)[1];
  const icon = decodeURIComponent(launch.match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/)[1]);
  // The name is the last path, painted with a gradient. The paths before it are the mark, each one solid colour.
  const gradient = (svg) => { const all = [...svg.matchAll(/<linearGradient id="([^"]+)" ([^>]*)>([\s\S]*?)<\/linearGradient>/g)]; return all.length === 1 ? { id: all[0][1], line: all[0][2], stops: [...all[0][3].matchAll(/<stop offset="([^"]+)" stop-color="([^"]+)"/g)].map((m) => [m[1], m[2]]) } : null; };
  const nameIn = (svg) => svg.match(/ fill="([^"]+)" stroke="([^"]+)" stroke-width="0\.9" stroke-linejoin="round"><\/path><\/g><\/svg>$/).slice(1);
  const drawn = drawing(inline).map((x) => x.fill); const parts = drawn.slice(0, -1).map((f) => f.match(/^var\(--logo-(.+)\)$/)[1]); const woven = gradient(inline);
  assert(show(parts) === show(['ink', 'thread-1', 'thread-2']) && drawing(icon).length === 3, `rows and two threads were read; got ${show(parts)}`);
  assert(woven && show(woven.stops) === show([['0', 'var(--logo-name-1)'], ['1', 'var(--logo-name-2)']]) && show(nameIn(inline)) === show([`url(#${woven.id})`, `url(#${woven.id})`]), `the name has the page's one gradient; got ${show(woven)}`);
  const colour = (ground, part) => css.match(new RegExp(`--logo-${ground}-${part}: (#[0-9a-f]{6})`))[1];
  const files = [];
  for (const [ground, end] of [['light', ''], ['dark', '-reversed']]) {
    const logo = `tapestry-logo${end}.svg`; const mark = `tapestry-mark-small${end}.svg`; files.push(logo, mark);
    const [logoSvg, markSvg] = [logo, mark].map((f) => read(`ui/public/brand/${f}`));
    assert(shapes(logoSvg) === shapes(inline), `${logo}: rows, threads and name are the launch page's own`);
    assert(shapes(markSvg) === shapes(icon), `${mark}: rows and threads are those of the launch page's icon`);
    assert(show(drawing(logoSvg).slice(0, -1).map((x) => x.fill)) === show(parts.map((k) => colour(ground, k))), `${logo}: the mark in the launch page's colours on a ${ground} ground, none of them a gradient; got ${show(drawing(logoSvg).map((x) => x.fill))}`);
    const name = gradient(logoSvg);
    assert(name && show(nameIn(logoSvg)) === show([`url(#${name.id})`, `url(#${name.id})`]), `${logo}: a gradient on the name; got ${show(name)}`);
    assert(name.line === woven.line && show(name.stops) === show([['0', colour(ground, 'name-1')], ['1', colour(ground, 'name-2')]]), `${logo}: the launch page's gradient, in its colours on a ${ground} ground; got ${show(name)}`);
    assert(!/gradient|url\(/i.test(markSvg), `${mark}: no gradient`);
    assert(show(drawing(markSvg).map((x) => x.fill)) === show(['ink', 'thread-1', 'thread-2'].map((k) => colour(ground, k))), `${mark}: the same colours`);
    for (const [f, svg] of [[logo, logoSvg], [mark, markSvg]]) assert(!/#7237ff|#a78bfa/i.test(svg), `${f} is not the earlier logo`);
    await inBrowser({}, async () => {
      const { env } = envWith({ brain: { onBrain: true }, dark: ground === 'dark', auth: { user: person('owner') } });
      await env.mount(env.h(env.load(UI('components/BrainTopBar.jsx')).default, { current: 'home' }));
      const [img] = all(env.tree, (n) => n.type === 'img'); const [source] = all(env.tree, (n) => n.type === 'source');
      assert(img && img.props.src === `/brand/${logo}`, `on a ${ground} ground: the logo; got ${show(img && img.props.src)}`);
      assert(source && source.props.srcSet === `/brand/${mark}` && /max-width: 699px/.test(source.props.media), `and the mark under 700 px; got ${show(source && source.props)}`);
      for (const [el, svg] of [[img, logoSvg], [source, markSvg]]) {
        const size = svg.match(/width="([\d.]+)" height="([\d.]+)"/).slice(1).map((n) => String(Math.round(Number(n))));
        assert(show([el.props.width, el.props.height]) === show(size), `it keeps its room while it loads: ${show(size)}; got ${show([el.props.width, el.props.height])}`);
      }
    });
  }
  const served = fs.readdirSync(path.join(ROOT, 'ui/public/brand')).sort();
  assert(show(served) === show(files.sort()), `those four files and no other are served; got ${show(served)}`);
});

// ── Which pages wear Linen ────────────────────────────────────────────────────────────────────────────────────────

test("BB8: Home, Connect, Advanced and Settings wear Linen on a brain only; the Explorer and sign-in wear it everywhere; nothing else does", () => {
  const { skinFor } = jsxEnv().load(SKIN);
  const wrong = [];
  const say = (p, onBrain, want) => { if (skinFor(p, onBrain) !== want) wrong.push(`${p} ${onBrain ? 'on' : 'off'} a brain: ${show(skinFor(p, onBrain))}, want ${show(want)}`); };
  for (const p of ['/', '/connect', '/connect/', '/advanced', '/settings', '/Settings']) { say(p, true, '2'); say(p, false, null); }
  for (const p of ['/explorer', '/explorer/setup', '/sign-in']) { say(p, true, '2'); say(p, false, '2'); }
  for (const p of ['/search', '/pins', '/tapestry', '/tapestry/settings', '/settings/relays', '/connected', '/user/x', '/about', '/dictionary']) { say(p, true, null); say(p, false, null); }
  assert(wrong.length === 0, wrong.join('; '));
});

test('BB9: loading the app is enough for a browser that kept "yes", on this address alone; with no answer, "no" or no storage the page starts without a skin', async () => {
  for (const [at, want] of [['/', '2'], ['/settings', '2'], ['/connect', '2'], ['/advanced', '2'], ['/search', null], ['/pins', null]]) {
    await inBrowser({ pathname: at, kept: 'yes' }, async ({ root }) => { jsxEnv().load(SKIN); assert(root.skin === want, `${at} with "yes": ${show(root.skin)}, want ${show(want)}`); });
    for (const o of [{ kept: null }, { kept: 'no' }, { kept: 'yes', storage: 'blocked' }]) {
      await inBrowser({ pathname: at, ...o }, async ({ root }) => { jsxEnv().load(SKIN); assert(root.skin === null, `${at} with ${show(o)}: ${show(root.skin)}, want none`); });
    }
  }
  await inBrowser({ pathname: '/', kept: 'yes' }, async ({ root, win }) => { win.location.host = 'other.example'; jsxEnv().load(SKIN); assert(root.skin === null, "another address's answer does not count"); });
});

const PAGES = [['/', 'pages/brain-home/HomeRoute.jsx'], ['/connect', 'pages/brain-home/ConnectPage.jsx'], ['/advanced', 'pages/brain-home/AdvancedPage.jsx'], ['/settings', 'pages/BrainstormSettings.jsx']];

test('BB10: each of the four pages puts Linen on when the install turns out to be a brain, never on one that is not or for a visitor who does not see the brain, and takes it off on the way out', async () => {
  for (const [at, file] of PAGES) {
    for (const [who, kept, on, first, last] of [
      ['owner', null, true, null, '2'], ['owner', 'yes', true, '2', '2'], ['owner', 'no', true, null, '2'], ['admin', null, true, null, '2'],
      ['owner', null, false, null, null], ['owner', 'yes', false, '2', null], ['guest', 'yes', true, null, null], [null, 'yes', true, null, null],
    ]) {
      const id = `${at}, ${who || 'signed out'}, kept ${kept}, install says ${on}`;
      let let_go; const gate = new Promise((r) => { let_go = r; });
      await inBrowser({ pathname: at, kept, fetchImpl: async (url) => { await gate; return setupSays(on)(url); } }, async ({ root }) => {
        const { env } = envWith({ auth: { user: person(who) } });
        const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
        const Page = env.load(UI(file)).default;
        let leave;
        const App = () => { const [here, set] = env.React.useState(true); leave = () => set(false); return env.h(BrainModeProvider, null, here ? env.h(Page, null) : null); };
        await env.mount(env.h(App, null));
        assert(root.skin === first, `${id}: before the answer ${show(root.skin)}, want ${show(first)}`);
        let_go(); await env.settle(); await env.settle();
        assert(root.skin === last, `${id}: after it ${show(root.skin)}, want ${show(last)}`);
        const drawn = byClass(env.tree, 'brain-top-bar').length === 1;
        assert(drawn === (last === '2'), `${id}: Linen and the brain's bar go together`);
        leave(); await env.settle();
        assert(root.skin === null, `${id}: gone when the page goes; got ${show(root.skin)}`);
        noErrors(env);
      });
    }
  }
});

// ── The stylesheet ────────────────────────────────────────────────────────────────────────────────────────────────

test("BB11: every rule of linen-brain.css needs the attribute and one of the brain's own parts, and takes each colour, font and shadow from Linen's values", () => {
  const css = read(BRAIN_LINEN); const rules = parseCss(css);
  assert(rules.length > 40, 'the stylesheet was read');
  const loose = (c) => parseCss(c).map((r) => r.selector).filter((s) => !s.startsWith(HERE) || !/\.brain-|\.bss-page/.test(s));
  assert(loose(css).length === 0, `each selector starts with ${HERE} and names a part of the brain's pages; these don't: ${show(loose(css))}`);
  for (const leak of ['.brain-page { color: red }', `${HERE} .bsp-page { color: red }`, `@media (max-width: 9px) { .brain-main { color: red } }`]) assert(loose(`${css}\n${leak}`).length === 1, `the check finds ${leak}`);
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert([...new Set(bare.match(/@[\w-]+/g) || [])].every((a) => a === '@media'), 'no @import, @layer or @font-face');
  assert(!/url\(/.test(bare), 'it loads no file');
  const own = rules.flatMap((r) => r.decls.map(([p, v]) => [r.selector, p, v]));
  const literal = own.filter(([, , v]) => /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(v));
  assert(literal.length === 0, `no colour of its own; got ${show(literal)}`);
  const other = own.filter(([, p, v]) => (/^(font|font-family)$/.test(p) && !/var\(--tp-(sans|mono)\)|^inherit$/.test(v)) || (p === 'box-shadow' && !/var\(--tp-|^none$/.test(v)) || (/radius/.test(p) && !/var\(--tp-round|^0$|^50%$/.test(v)));
  assert(other.length === 0, `no font, shadow or corner of its own; got ${show(other)}`);
  const linen = new Set(read('ui/src/skins/linen.css').match(/--tp-[\w-]+(?=:)/g));
  const unknown = [...new Set(bare.match(/--tp-[\w-]+/g))].filter((t) => !linen.has(t));
  assert(unknown.length === 0, `each value is one linen.css declares; not ${show(unknown)}`);
const bar = read('ui/src/components/BrainTopBar.jsx');
  assert(/import '\.\.\/skins\/linen-brain\.css';/.test(bar), "the brain's bar brings it, so each page that has the bar has the rules");
  assert(!/import '\.\.\/skins\/linen\.css'/.test(bar), "and leaves linen.css to the Explorer, whose own stylesheets have to come before it");
});

test("BB12: on the brain's pages text reads at 4.5:1 or more, a control's edge at 3:1 against what it holds, and focus at 3:1, in light and in dark", () => {
  const linen = parseCss(read('ui/src/skins/linen.css'));
  const of = (sel) => Object.fromEntries(linen.filter((r) => r.selector === sel && !r.context).flatMap((r) => r.decls));
  const light = of(HERE); const dark = { ...light, ...of(`${HERE}[data-appearance="dark"]`) };
  const low = [];
  for (const [look, v] of [['light', light], ['dark', dark]]) {
    for (const [ink, on, least] of [['text', 'ground', 4.5], ['text', 'ground-top', 4.5], ['text', 'bar', 4.5], ['text', 'block', 4.5], ['text-soft', 'ground', 4.5], ['text-soft', 'ground-top', 4.5], ['text-soft', 'bar', 4.5], ['text-soft', 'block', 4.5], ['on-solid', 'solid', 4.5], ['bar', 'thread-1', 4.5], ['fail', 'ground', 4.5], ['fail', 'bar', 4.5], ['edge', 'bar', 3], ['thread-1', 'ground', 3], ['thread-1', 'ground-top', 3], ['thread-1', 'bar', 3]]) {
      const got = contrast(hexToRgb(v[`--tp-${ink}`]), hexToRgb(v[`--tp-${on}`]));
      if (!(got >= least)) low.push(`${look}: ${ink} on ${on} is ${got.toFixed(2)}, under ${least}`);
    }
  }
  assert(low.length === 0, low.join('; '));
  // An edge on the pale ground is under 3:1 against it, so whatever has one is filled with the sheet's colour, or stands on a sheet.
  const rules = parseCss(read(BRAIN_LINEN));
  const bareEdge = rules.filter((r) => r.decls.some(([p, x]) => /^border/.test(p) && /--tp-edge/.test(x)) && !r.decls.some(([p, x]) => p === 'background' && /--tp-bar/.test(x)));
  assert(bareEdge.length === 0, `these have an edge and no ground of their own: ${show(bareEdge.map((r) => r.selector))}`);
  // Today's styles dim text by opacity; Linen says it in a colour, so no text of these pages is see-through.
  const page = Object.fromEntries(rules.filter((r) => /\.brain-page/.test(r.selector) && /\.bss-page/.test(r.selector)).flatMap((r) => r.decls));
  assert(page['--bsp-opacity-dim'] === '1' && page['--bsp-opacity-soft'] === '1', `dimmed text is whole again; got ${show([page['--bsp-opacity-dim'], page['--bsp-opacity-soft']])}`);
});

// The widths of the words in Linen's font at 14 px, measured in Chromium. No browser opens here, so the room is added up.
const WORD_PX = { [W.nav.home]: 39.5, Explorer: 55.3, [W.nav.settings]: 55, [W.nav.advanced]: 65.9 };

test('BB13: from 320 to 699 px the mark, the links, the account button and the gaps between them fit in the window, the address stands only where 58 px or more are left for it, and the focus ring is clear of the word', async () => {
  const rules = parseCss(read(BRAIN_LINEN)).filter((r) => /\.brain-top-bar/.test(r.selector) && !/:hover/.test(r.selector));
  const holds = (context, w) => [...context.matchAll(/\((min|max)-width: (\d+)px\)/g)].every(([, side, n]) => (side === 'min' ? w >= Number(n) : w <= Number(n)));
  const bare = (sel) => { const out = sel.replace(/:[\w-]+\([^()]*\)/g, ''); return out === sel ? sel : bare(out); };
  const px = (v) => Number(v.split(' ').at(-1).replace('px', ''));
  const wrong = [];
  for (const advanced of [false, true]) {
    let words;
    await inBrowser({}, async () => {
      const { env } = envWith({ brain: { onBrain: true }, advanced, auth: { user: person('owner') } });
      await env.mount(env.h(env.load(UI('components/BrainTopBar.jsx')).default, { current: 'home' }));
      words = byClass(env.tree, 'brain-top-bar-link').map(text);
    });
    assert(words.every((x) => WORD_PX[x]), `each word's width is known; got ${show(words)}`);
    for (let w = 320; w < 700; w += 1) {
      const said = (part, prop, focused = false) => rules.filter((r) => (focused || !/:focus/.test(r.selector)) && holds(r.context, w) && (advanced || !/nth-child\(4\)/.test(r.selector)) && !/:has\(\.brain-top-bar-note\)/.test(r.selector) && bare(r.selector).replace(':focus-visible', '').endsWith(part)).flatMap((r) => r.decls).filter(([k]) => k === prop).map(([, v]) => v).at(-1);
      const address = said('.brain-top-bar-host', 'display') !== 'none';
      const parts = 32 + 40 + words.reduce((sum, x) => sum + WORD_PX[x] + 2 * px(said('.brain-top-bar-link', 'padding')), 0);
      const gaps = 2 * px(said('.brain-top-bar-inner', 'padding')) + (address ? 3 : 2) * px(said('.brain-top-bar-inner', 'gap')) + (words.length - 1) * px(said('.brain-top-bar-nav', 'gap'));
      const left = w - parts - gaps;
      if (!(left >= (address ? 58 : 0))) wrong.push(`${w} px, ${words.length} links: ${left.toFixed(1)} px left${address ? ' for the address' : ''}`);
      if (px(said('.brain-top-bar-link', 'padding')) + px(said('.brain-top-bar-link', 'outline-offset', true)) < 1) wrong.push(`${w} px, ${words.length} links: the focus ring reaches the word`);
      if (parseFloat(said('.brain-top-bar-link', 'font-size')) < 14 || parseFloat(said('.brain-top-bar-link', 'min-height')) < 44) wrong.push(`${w} px: a link is under 14 px type or 44 px high`);
    }
  }
  assert(wrong.length === 0, `${wrong.length} widths, the first: ${wrong.slice(0, 3).join('; ')}`);
});

async function run() {
  console.log("\nbrain-home #2: one bar and Linen on a brain's own pages");
  let pass = 0; let fail = 0; const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\nbrain-bar-and-linen: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
