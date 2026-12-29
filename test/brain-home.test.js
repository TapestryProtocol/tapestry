'use strict';
/**
 * Brain front page, shared top bar, account menu trimming, Advanced switch & page, and Connect page.
 *
 * Story: engineering-team/stories/brain-home/1-brain-front-page-and-advanced-menu.md
 * Plan:  engineering-team/stories/brain-home/1-brain-front-page-and-advanced-menu.test-plan.md
 *
 * Stack-free. Renders React components through test/helpers/jsxRender.js with fake window,
 * document, localStorage, clipboard, timers, and fetch. Cases a through l match the test plan.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { nip19 } = require('nostr-tools');
const { jsxEnv, text, all, byText, buttons, press } = require('./helpers/jsxRender');

const REPO = path.resolve(__dirname, '..');
const UI = (p) => path.join(REPO, 'ui/src', p);
const LIB = (p) => path.join(REPO, 'src/lib', p);

const HOST = 'my.brain.example';
const OWNER_PK = '11'.repeat(32);
const ADMIN_PK = '22'.repeat(32);
const OTHER_PK = '33'.repeat(32);
const GUEST_PK = '44'.repeat(32);
const CUSTOMER_PK = '55'.repeat(32);
const OTHER_NPUB = nip19.npubEncode(OTHER_PK);
const OTHER_SHORT_NPUB = `${OTHER_NPUB.slice(0, 12)}…${OTHER_NPUB.slice(-4)}`;

const FORBIDDEN = /\b(stem|packs?|firmware|concepts?|nodes?|instances?|tapestry)\b/i;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const hasClass = (n, c) => String((n && n.props && n.props.className) || '').split(/\s+/).includes(c);

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
    dump: () => Object.fromEntries(map),
  };
}

function jsonResp(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function setupGlobals({ storage = makeStorage(), host = HOST, pathname = '/', fetchImpl, clipboardWrite, setTimeoutImpl } = {}) {
  const had = {};
  const keys = ['window', 'document', 'localStorage', 'fetch', 'navigator', 'URLSearchParams'];
  for (const k of keys) {
    had[k] = Object.prototype.hasOwnProperty.call(global, k);
  }
  const prev = Object.fromEntries(keys.map((k) => [k, global[k]]));

  const listeners = {};
  const doc = {
    body: { contains: () => false },
    activeElement: null,
    documentElement: { attrs: {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null },
    addEventListener(t, fn) { (listeners[t] || (listeners[t] = new Set())).add(fn); },
    removeEventListener(t, fn) { if (listeners[t]) listeners[t].delete(fn); },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  doc.activeElement = doc.body;

  const copied = [];
  const nav = {
    clipboard: {
      writeText: clipboardWrite || (async (val) => { copied.push(val); }),
    },
  };

  const win = {
    document: doc,
    localStorage: storage,
    location: { host, hostname: host, pathname, search: '', hash: '', origin: `https://${host}`, href: `https://${host}${pathname}` },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {},
    removeEventListener() {},
    navigator: nav,
    innerWidth: 1280,
    outerWidth: 1280,
  };

  global.window = win;
  global.document = doc;
  global.localStorage = storage;
  global.fetch = fetchImpl || (async (url) => { throw new Error(`Unexpected fetch: ${url}`); });
  Object.defineProperty(global, 'navigator', { value: nav, configurable: true, writable: true });

  const timers = [];
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;
  if (setTimeoutImpl) {
    global.setTimeout = (fn, ms, ...args) => {
      const id = timers.length + 1;
      timers.push({ id, fn, ms, args, cleared: false });
      return id;
    };
    global.clearTimeout = (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cleared = true;
    };
  }

  return {
    storage,
    copied,
    timers,
    restore() {
      for (const k of keys) {
        if (had[k]) {
          if (k === 'navigator') Object.defineProperty(global, 'navigator', { value: prev[k], configurable: true, writable: true });
          else global[k] = prev[k];
        } else {
          delete global[k];
        }
      }
      global.setTimeout = origSetTimeout;
      global.clearTimeout = origClearTimeout;
    },
  };
}

function userOf(classification, pubkey) {
  if (!classification) return null;
  return {
    pubkey,
    classification,
    assistantPubkey: 'aa'.repeat(32),
    ownAssistantPubkey: 'aa'.repeat(32),
    profile: { name: classification === 'owner' ? 'Owner' : classification === 'admin' ? 'Admin' : 'Reader' },
  };
}

function requireFresh(file) {
  assert(fs.existsSync(file), `Missing file: ${path.relative(REPO, file)}`);
  delete require.cache[require.resolve(file)];
  return require(file);
}

async function importMenuModule() {
  const file = UI('config/avatarMenuLinks.js');
  return import(`${pathToFileURL(file).href}?t=${Date.now()}-${Math.random()}`);
}

function routerStub(h, navigated = [], pathname = '/') {
  function Link({ to, children, replace, state, end, onClick, ...rest }) {
    const href = typeof to === 'string' ? to : '#';
    return h('a', { ...rest, href, onClick: (e) => { if (onClick) onClick(e); navigated.push(href); } }, children);
  }
  return {
    __esModule: true,
    Link,
    NavLink: ({ to, className, children, end, ...rest }) => {
      const active = to === pathname;
      const cls = typeof className === 'function' ? className({ isActive: active }) : className;
      return Link({ to, className: cls, children, ...rest });
    },
    useNavigate: () => (to) => { navigated.push(to); },
    useLocation: () => ({ pathname, search: '', hash: '' }),
    useOutletContext: () => ({ onReadStatus: () => {} }),
  };
}

function collectVisibleStrings(node, out = []) {
  if (node === null || node === undefined || node === false) return out;
  if (typeof node === 'string') {
    if (node.trim()) out.push(node.trim());
    return out;
  }
  if (node.props) {
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
      if (typeof node.props[a] === 'string' && node.props[a].trim()) out.push(node.props[a].trim());
    }
  }
  for (const c of node.children || []) collectVisibleStrings(c, out);
  return out;
}

function assertNoForbidden(tree, where) {
  const hits = [];
  for (const s of collectVisibleStrings(tree)) {
    const m = s.match(FORBIDDEN);
    if (m) hits.push(`${show(m[0])} in ${show(s)}`);
  }
  assert(hits.length === 0, `${where} uses forbidden word(s): ${hits.join('; ')}`);
}

function standardAliasStubs() {
  return {
    '@tapestry/brainHomeWords': requireFresh(LIB('brainHomeWords.js')),
    '@tapestry/brainHome': requireFresh(LIB('brainHome.js')),
    '@tapestry/brainAdvancedLinks': requireFresh(LIB('brainAdvancedLinks.js')),
    '@tapestry/explorerAddress': requireFresh(LIB('explorerAddress.js')),
    '@tapestry/explorerWords': requireFresh(LIB('explorerWords.js')),
    'nostr-tools': { __esModule: true, nip19 },
  };
}

function mountWithBrain(file, {
  user = userOf('owner', OWNER_PK),
  authLoading = false,
  firmware = 'v2',
  pathname = '/',
  onBrain = true,
  checking = false,
  setupData = null,
  setupError = null,
  refreshSetup = async () => ({}),
  showAdvanced = false,
  setShowAdvanced = () => {},
  navigated = [],
  extraStubs = () => ({}),
  props = {},
  useRealBrainProvider = false,
  useRealAdvancedProvider = false,
} = {}) {
  const env = jsxEnv({
    stubs: (h) => ({
      ...standardAliasStubs(),
      'react-router-dom': routerStub(h, navigated, pathname),
      'context/AuthContext': {
        __esModule: true,
        useAuth: () => ({ user, loading: authLoading, login: async () => {}, logout: async () => {} }),
      },
      'context/ConfigContext': {
        __esModule: true,
        useConfig: () => ({ firmware, taPubkey: 'aa'.repeat(32) }),
      },
      'context/PovContext': {
        __esModule: true,
        usePov: () => ({ selectedPov: 'nosfabrica', setSelectedPov: () => {} }),
      },
      'context/AppearanceContext': {
        __esModule: true,
        useAppearance: () => ({ choice: 'system', setChoice: () => {} }),
      },
      'components/SetupAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'setup-alert' }) },
      'components/TopBarAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'top-bar-alert' }) },
      'pages/BrainstormSearch': { __esModule: true, default: () => h('div', { 'data-stub': 'brainstorm-search' }, 'BRAINSTORM SEARCH') },
      ...(!useRealBrainProvider ? {
        'context/BrainModeContext': {
          __esModule: true,
          useBrainMode: () => ({ onBrain, checking, setupData, setupError, refreshSetup }),
          useSearchHref: () => (onBrain ? '/search' : '/'),
        },
      } : {}),
      ...(!useRealAdvancedProvider ? {
        'context/AdvancedToolsContext': {
          __esModule: true,
          useAdvancedTools: () => ({ showAdvanced, setShowAdvanced }),
        },
      } : {}),
      ...extraStubs(h),
    }),
  });
  const mod = env.load(file);
  let elem = env.h(mod.default, props);
  if (useRealAdvancedProvider) {
    const Adv = env.load(UI('context/AdvancedToolsContext.jsx'));
    elem = env.h(Adv.AdvancedToolsProvider, null, elem);
  }
  if (useRealBrainProvider) {
    const Bm = env.load(UI('context/BrainModeContext.jsx'));
    elem = env.h(Bm.BrainModeProvider, null, elem);
  }
  return { env, elem, navigated };
}

function setupBlank({ mayInstall = true, graph = 'blank', foundationInstalled = false } = {}) {
  return {
    on: true,
    mayInstall,
    graph,
    firmware: { configured: true, installed: graph === 'ready', nodes: graph === 'ready' ? 44 : 0 },
    foundation: { configured: true, installed: foundationInstalled, nodes: foundationInstalled ? 120 : 0, parts: [] },
    packs: [],
    job: null,
  };
}

function setupReady(mayInstall = true) {
  return setupBlank({ mayInstall, graph: 'ready', foundationInstalled: true });
}

// ── a. Non-brain unchanged & per-host cache ─────────────────────────────────────────────────────────────────────────

test('a: v1, signed-out, guest, and customer see search at /, today\'s menu, and no Advanced tools; per-host cache avoids delay on v1', async () => {
  const menu = await importMenuModule();
  // Verify destinationLinksFor with no options preserves today's list.
  assert(menu.destinationLinksFor('guest').map((l) => l.to).join(',') === '/,/tapestry/,/legacy/,/reading', 'guest destinations changed');
  assert(menu.destinationLinksFor('owner').map((l) => l.to).join(',') === '/,/tapestry/,/explorer,/legacy/,/reading', 'owner destinations changed');

  // 1. Signed-out, guest, customer -> search at /, no Home.
  for (const [cls, pk] of [[null, null], ['guest', GUEST_PK], ['customer', CUSTOMER_PK]]) {
    const g = setupGlobals({
      fetchImpl: async (url) => { throw new Error(`non-owner should not call ${url}`); },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf(cls, pk),
        firmware: 'v2',
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(env.errors.length === 0, `errors for ${cls}: ${env.errors.map((e) => e.message).join('; ')}`);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, `${cls} should see search at /`);
      assert(!/Looking at your brain|Set up your brain|Connect your assistant/.test(text(env.tree)), `${cls} saw Home copy`);
    } finally {
      g.restore();
    }
  }

  // 2. Owner on v1 -> setup-status answers on:false -> renders search and caches per host.
  {
    const storage = makeStorage();
    const g = setupGlobals({
      storage,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') return jsonResp({ success: true, data: { on: false, graph: 'other' } });
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf('owner', OWNER_PK),
        firmware: 'v1',
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'v1 owner should see search');
      assert(storage.getItem(`tapestry_brain_v2_${HOST}`) === 'no', `expected per-host cache 'no', got ${show(storage.dump())}`);
    } finally {
      g.restore();
    }
  }

  // 3. Second visit to cached v1 host: renders search IMMEDIATELY before setup-status resolves, then corrects to Home if live read says on:true.
  {
    const storage = makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'no' });
    const d = deferred();
    const g = setupGlobals({
      storage,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') return d.promise;
        if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [] } });
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf('owner', OWNER_PK),
        authLoading: true,
        firmware: null,
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'cached v1 host must show search immediately without waiting');
      // Now settle live read saying on:true (after auth finishes in a real mount).
      d.resolve(jsonResp({ success: true, data: setupReady(true) }));
    } finally {
      g.restore();
    }

    const d2 = deferred();
    const g2 = setupGlobals({
      storage,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') return d2.promise;
        if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [] } });
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf('owner', OWNER_PK),
        authLoading: false,
        firmware: null,
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'cached v1 host shows search while live read is pending');
      d2.resolve(jsonResp({ success: true, data: setupReady(true) }));
      await env.settle();
      assert(text(env.tree).includes('Connect your assistant'), 'live read on:true must correct cached v1 answer to Home');
      assert(storage.getItem(`tapestry_brain_v2_${HOST}`) === 'yes', 'cache must update to yes');
    } finally {
      g2.restore();
    }
  }
});

// ── b. Brain / is Home, /search is search, search links move ───────────────────────────────────────────────────────

test('b: on a brain / shows only Looking at your brain… while checking, then Home; /search routes to BrainstormSearch; search links move to /search', async () => {
  // 1. Unknown host shows ONLY "Looking at your brain…"
  const d = deferred();
  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/setup-status') return d.promise;
      if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [] } });
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
      user: userOf('owner', OWNER_PK),
      authLoading: false,
      firmware: null,
      useRealBrainProvider: true,
    });
    await env.mount(elem);
    assert(norm(text(env.tree)) === 'Looking at your brain…', `while checking, expected only 'Looking at your brain…', got ${show(norm(text(env.tree)))}`);
    assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 0, 'must not flash search while checking');

    d.resolve(jsonResp({ success: true, data: setupReady(true) }));
    await env.settle();
    assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 0, 'brain / must not draw Brainstorm search');
    assert(text(env.tree).includes('Connect your assistant'), `expected Home after check, got ${show(text(env.tree))}`);
  } finally {
    g.restore();
  }

  // 2. App.jsx routes / to HomeRoute and /search to BrainstormSearch
  const appSrc = fs.readFileSync(UI('App.jsx'), 'utf8');
  assert(/path:\s*'\/'\s*,\s*element:\s*<HomeRoute\s*\/>/.test(appSrc), 'App.jsx must route / to <HomeRoute />');
  assert(/path:\s*'\/search'\s*,\s*element:\s*<BrainstormSearch\s*\/>/.test(appSrc), 'App.jsx must route /search to <BrainstormSearch />');
  assert(/path:\s*'\/connect'\s*,\s*element:\s*<ConnectPage\s*\/>/.test(appSrc), 'App.jsx must route /connect to <ConnectPage />');
  assert(/path:\s*'\/advanced'\s*,\s*element:\s*<AdvancedPage\s*\/>/.test(appSrc), 'App.jsx must route /advanced to <AdvancedPage />');

  // 3. Search links point to /search on a brain, / elsewhere
  const menu = await importMenuModule();
  const advDest = menu.destinationLinksFor('owner', { onBrain: true, showAdvanced: true });
  const landing = advDest.find((l) => l.key === 'brainstorm-landing');
  assert(landing && landing.to === '/search', `on a brain with Advanced on, Brainstorm Landing Page must go to /search, got ${show(landing)}`);

  for (const [compFile, onBrain, wantHref] of [
    ['components/TopBar.jsx', true, '/search'],
    ['components/TopBar.jsx', false, '/'],
    ['components/BrainstormDesignShell.jsx', true, '/search'],
    ['components/BrainstormDesignShell.jsx', false, '/'],
  ]) {
    const g2 = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI(compFile), {
        onBrain,
        extraStubs: (h) => ({
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null) },
        }),
      });
      await env.mount(elem);
      const links = all(env.tree, (n) => n.type === 'a' && n.props.href === wantHref);
      assert(links.length >= 1, `${compFile} (onBrain=${onBrain}) must link logo to ${wantHref}`);
    } finally {
      g2.restore();
    }
  }
});

// ── c. Three states of Home ────────────────────────────────────────────────────────────────────────────────────────

test('c: Home draws New, Empty, and In use from reads with exact words, button targets, four parts in order, and check-wire started last', async () => {
  // 1. New (owner, mayInstall: true)
  {
    const g = setupGlobals();
    try {
      const { env, elem, navigated } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData: setupBlank({ mayInstall: true, graph: 'blank' }),
      });
      await env.mount(elem);
      assert(text(all(env.tree, (n) => n.type === 'h1')[0]) === 'Set up your brain', 'New heading mismatch');
      assert(text(env.tree).includes('Your brain is new. Install its two pieces and it is ready to use.'), 'New sentence mismatch');
      const btn = all(env.tree, (n) => (n.type === 'a' || n.type === 'button') && norm(text(n)) === 'Set up your brain')[0];
      assert(btn, 'New state must show Set up your brain button/link');
      if (btn.type === 'a') assert(btn.props.href === '/explorer/setup', `New target must be /explorer/setup, got ${show(btn.props.href)}`);
      else { await press(env, btn); assert(navigated.includes('/explorer/setup'), `New click must navigate to /explorer/setup`); }
    } finally {
      g.restore();
    }
  }

  // 2. Empty (set up, no own weft)
  {
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          return jsonResp({ success: true, data: { on: true, warp: { sha256: 'abc', inGraph: 44 }, wefts: [{ name: 'meaning', own: false, inGraph: 120 }] } });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem, navigated } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData: setupReady(true),
      });
      await env.mount(elem);
      assert(text(all(env.tree, (n) => n.type === 'h1')[0]) === 'Connect your assistant', 'Empty heading mismatch');
      assert(text(env.tree).includes('Your brain is ready and empty. Connect an assistant so it can add what you tell it and answer from it.'), 'Empty sentence mismatch');
      const btn = all(env.tree, (n) => (n.type === 'a' || n.type === 'button') && norm(text(n)) === 'How to connect')[0];
      assert(btn, 'Empty state must show How to connect button/link');
      if (btn.type === 'a') assert(btn.props.href === '/connect', `Empty target must be /connect, got ${show(btn.props.href)}`);
      else { await press(env, btn); assert(navigated.includes('/connect'), 'Empty click must navigate to /connect'); }
    } finally {
      g.restore();
    }
  }

  // 3. In use (4 parts in order, check-wire started last, no Brainstorm search or graph pictures)
  {
    const order = [];
    const checkD = deferred();
    const g = setupGlobals({
      fetchImpl: async (url) => {
        order.push(url);
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          return jsonResp({
            success: true,
            data: {
              on: true,
              warp: { sha256: 'abc', inGraph: 44 },
              wefts: [
                { name: 'meaning', own: false, inGraph: 120 },
                { name: 'local', own: true, inGraph: 7, nodes: 7 },
              ],
            },
          });
        }
        if (url.startsWith('/api/tapestry/graph/history')) {
          return jsonResp({
            success: true,
            data: {
              entries: [
                { id: 'c1', at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add', keys: ['local#10000001'], changes: [{ node: 'local#10000001' }] },
              ],
              cursor: null,
            },
          });
        }
        if (url.startsWith('/api/tapestry/graph/lookup-nodes')) {
          return jsonResp({
            success: true,
            data: {
              pov: 'everyone',
              nodes: [{ tapestryKey: 'local#10000001', exists: true, name: 'Coffee Notes', workedOutName: null, kind: 'word' }],
            },
          });
        }
        if (url === '/api/tapestry/rules/check-wire') return checkD.promise;
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem, navigated } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData: setupReady(true),
      });
      await env.mount(elem);
      const main = all(env.tree, (n) => n.type === 'main')[0];
      assert(main, 'Home must render <main>');
      const full = text(main);
      const iSearch = full.indexOf('Search your brain');
      const iFig = full.indexOf("Things you've added");
      const iLately = full.indexOf('Added lately');
      const iCheck = full.indexOf('Checking your brain…');
      assert(iSearch >= 0 && iFig > iSearch && iLately > iFig && iCheck > iLately, `4 parts out of order: ${show({ iSearch, iFig, iLately, iCheck, full })}`);
      assert(full.includes('7'), 'own count 7 missing');
      assert(full.includes('Coffee Notes'), 'Added lately item missing');
      assert(!/BRAINSTORM SEARCH|<svg|Search profiles/i.test(full), 'Brainstorm search or graph picture must stay off Home');

      // check-wire must be started LAST
      const wireIdx = order.indexOf('/api/tapestry/rules/check-wire');
      assert(wireIdx === order.length - 1 && wireIdx > 0, `check-wire must start last, fetch order was: ${show(order)}`);

      // Submit search -> Explorer search path
      const input = all(main, (n) => n.type === 'input' && n.props.type === 'search')[0];
      assert(input, 'Search input required');
      input.props.onChange({ target: { value: 'coffee beans' } });
      await env.settle();
      const formAfter = all(env.tree, (n) => n.type === 'form')[0];
      assert(formAfter, 'Search form required');
      await formAfter.props.onSubmit({ preventDefault() {} });
      assert(navigated.some((u) => u === '/explorer/search?q=coffee+beans' || u === '/explorer/search?q=coffee%20beans'), `expected Explorer search URL, got ${show(navigated)}`);

      checkD.resolve(jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } }));
      await env.settle();
      assert(text(env.tree).includes('Everything is in order'), 'expected check-wire ok after resolve');
    } finally {
      g.restore();
    }
  }
});

// ── d. Four edges of Requirement 4 ─────────────────────────────────────────────────────────────────────────────────

test('d: starting polls, admin sees no setup button, own count ignores other wefts, and failed reads never draw a state or zero', async () => {
  // 1. graph: 'starting' polls every few seconds
  {
    let refreshes = 0;
    const g = setupGlobals({ setTimeoutImpl: true });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData: setupBlank({ graph: 'starting' }),
        refreshSetup: async () => { refreshes += 1; return {}; },
      });
      await env.mount(elem);
      assert(text(env.tree).includes('Your brain is starting. This page looks again by itself.'), 'starting sentence mismatch');
      assert(g.timers.length >= 1, 'starting must schedule a retry poll');
      await g.timers[0].fn();
      assert(refreshes >= 1, 'poll timer must call refreshSetup');
    } finally {
      g.restore();
    }
  }

  // 2. mayInstall: false -> admin sees heading + owner-only sentence, NO button
  {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('admin', ADMIN_PK),
        onBrain: true,
        setupData: setupBlank({ mayInstall: false, graph: 'blank' }),
      });
      await env.mount(elem);
      assert(text(all(env.tree, (n) => n.type === 'h1')[0]) === 'Set up your brain', 'admin New heading mismatch');
      assert(text(env.tree).includes('This brain is not set up yet. Its owner can set it up.'), 'admin New sentence mismatch');
      const main = all(env.tree, (n) => n.type === 'main')[0];
      assert(all(main, (n) => n.type === 'button' || n.type === 'a').length === 0, 'admin New state must have no button or link');
    } finally {
      g.restore();
    }
  }

  // 3. own count ignores warp, foundation, and pack wefts
  {
    const lib = requireFresh(LIB('brainHome.js'));
    assert(lib.ownCountFromWefts({ warp: { inGraph: 44 }, wefts: [{ name: 'meaning', own: false, inGraph: 120 }, { name: 'dogs', own: false, inGraph: 11 }] }) === 0, 'no own weft => 0');
    assert(lib.ownCountFromWefts({ warp: { inGraph: 44 }, wefts: [{ name: 'meaning', own: false, inGraph: 120 }, { name: 'local', own: true, inGraph: 3, nodes: 3 }] }) === 3, 'own weft => 3');
    assert(lib.ownCountFromWefts({ wefts: 'bad' }) === null, 'invalid payload => null');
  }

  // 4. Failed reads -> Could not read your brain. + Look again (never a state or zero)
  for (const [label, opts] of [
    ['setup-status error', { setupError: 'HTTP 500', setupData: null }],
    ['list-wefts 500', { setupData: setupReady(true), fail: 'list-wefts' }],
    ['history 500', { setupData: setupReady(true), fail: 'history' }],
  ]) {
    let calls = 0;
    const g = setupGlobals({
      fetchImpl: async (url) => {
        calls += 1;
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          if (opts.fail === 'list-wefts') return jsonResp({ success: false, error: 'boom' }, 500);
          return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 2, nodes: 2 }] } });
        }
        if (url.startsWith('/api/tapestry/graph/history')) {
          if (opts.fail === 'history') return jsonResp({ success: false, error: 'boom' }, 500);
          return jsonResp({ success: true, data: { entries: [], cursor: null } });
        }
        return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
      },
    });
    try {
      let refreshed = 0;
      const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData: opts.setupData,
        setupError: opts.setupError || null,
        refreshSetup: async () => { refreshed += 1; return {}; },
      });
      await env.mount(elem);
      const mainText = text(all(env.tree, (n) => n.type === 'main')[0]);
      assert(mainText.includes('Could not read your brain.'), `${label}: missing error sentence, got ${show(mainText)}`);
      assert(!/Set up your brain|Connect your assistant|Things you've added|\b0\b/.test(mainText), `${label}: must never draw state or zero, got ${show(mainText)}`);
      const again = all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Look again')[0];
      assert(again, `${label}: missing Look again button`);
      const beforeCalls = calls;
      await press(env, again);
      assert(refreshed > 0 || calls > beforeCalls, `${label}: Look again must retry`);
    } finally {
      g.restore();
    }
  }
});

// ── e. Added lately ──────────────────────────────────────────────────────────────────────────────────────────────────

test('e: Added lately shows by you / by another key, short npub, relative time with title, skips unnameable, hides when none named', async () => {
  const nowIso = (minsAgo) => new Date(Date.now() - minsAgo * 60 * 1000).toISOString();
  const entries = [
    { id: '1', at: nowIso(120), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add', keys: ['local#1'], changes: [{ node: 'local#1' }] },
    { id: '2', at: nowIso(180), by: { role: 'admin', pubkey: OTHER_PK }, operation: 'graph add', keys: ['local#2'], changes: [{ node: 'local#2' }] },
    { id: '3', at: nowIso(240), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph delete', keys: ['local#3'], changes: [{ node: 'local#3' }] },
    { id: '4', at: nowIso(300), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add', keys: ['local#4'], changes: [{ node: 'local#4' }] },
    { id: '5', at: nowIso(360), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add', keys: ['local#5'], changes: [{ node: 'local#5' }] },
    { id: '6', at: nowIso(420), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add', keys: ['local#6'], changes: [{ node: 'local#6' }] },
    { id: '7', at: nowIso(480), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add', keys: ['local#7'], changes: [{ node: 'local#7' }] },
  ];
  const nodes = [
    { tapestryKey: 'local#1', exists: true, name: 'Item One', workedOutName: null },
    { tapestryKey: 'local#2', exists: true, name: 'Item Two', workedOutName: null },
    { tapestryKey: 'local#3', exists: false, name: null, workedOutName: null }, // skipped!
    { tapestryKey: 'local#4', exists: true, name: null, workedOutName: 'Item Four' },
    { tapestryKey: 'local#5', exists: true, name: 'Item Five', workedOutName: null },
    { tapestryKey: 'local#6', exists: true, name: 'Item Six', workedOutName: null },
    { tapestryKey: 'local#7', exists: true, name: 'Item Seven', workedOutName: null }, // 6th nameable -> trimmed to 5
  ];

  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 6 }] } });
      if (url.startsWith('/api/tapestry/graph/history')) return jsonResp({ success: true, data: { entries, cursor: null } });
      if (url.startsWith('/api/tapestry/graph/lookup-nodes')) return jsonResp({ success: true, data: { pov: 'everyone', nodes } });
      if (url === '/api/tapestry/rules/check-wire') return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      setupData: setupReady(true),
    });
    await env.mount(elem);
    const items = all(env.tree, (n) => n.type === 'li' && hasClass(n, 'brain-lately-item'));
    assert(items.length === 5, `expected 5 nameable items, got ${items.length}`);
    assert(text(items[0]).includes('Item One') && text(items[0]).includes('by you') && text(items[0]).includes('hours ago'), `item 0 wrong: ${show(text(items[0]))}`);
    assert(text(items[1]).includes('Item Two') && text(items[1]).includes(`by another key, ${OTHER_SHORT_NPUB}`), `item 1 wrong: ${show(text(items[1]))}`);
    assert(!text(env.tree).includes('Item Seven'), '6th nameable item should be omitted');
    const timeEl = all(items[0], (n) => n.type === 'time')[0];
    assert(timeEl && typeof timeEl.props.title === 'string' && timeEl.props.title.length > 5, 'time element must hold full date/time title');
  } finally {
    g.restore();
  }

  // When NO entries can be named, Added lately section is NOT drawn.
  const g2 = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 1 }] } });
      if (url.startsWith('/api/tapestry/graph/history')) return jsonResp({ success: true, data: { entries: [{ id: 'x', at: nowIso(5), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'op', keys: ['local#99'], changes: [{ node: 'local#99' }] }], cursor: null } });
      if (url.startsWith('/api/tapestry/graph/lookup-nodes')) return jsonResp({ success: true, data: { pov: 'everyone', nodes: [{ tapestryKey: 'local#99', exists: false, name: null, workedOutName: null }] } });
      if (url === '/api/tapestry/rules/check-wire') return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      setupData: setupReady(true),
    });
    await env.mount(elem);
    assert(!text(env.tree).includes('Added lately'), 'Added lately must not draw when no change can be named');
  } finally {
    g2.restore();
  }
});

// ── f. Check line four cases ───────────────────────────────────────────────────────────────────────────────────────

test('f: check line draws loading, tight ok, tight false link to /explorer/findings, and error', async () => {
  for (const [label, wire, check] of [
    ['loading', 'hold', (tree) => text(tree).includes('Checking your brain…')],
    ['ok', jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } }), (tree) => text(tree).includes('Everything is in order') && all(tree, (n) => n.type === 'a' && norm(text(n)) === 'Everything is in order').length === 0],
    ['look', jsonResp({ success: true, data: { tight: false, missing: [], brokenEnds: [{ rule: 'r1' }], rules: [] } }), (tree) => all(tree, (n) => n.type === 'a' && norm(text(n)) === 'Something needs a look' && n.props.href === '/explorer/findings').length === 1],
    ['error', jsonResp({ success: false, error: 'boom' }, 500), (tree) => text(tree).includes('Could not check your brain.')],
  ]) {
    const d = deferred();
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 2 }] } });
        if (url.startsWith('/api/tapestry/graph/history')) return jsonResp({ success: true, data: { entries: [], cursor: null } });
        if (url === '/api/tapestry/rules/check-wire') return wire === 'hold' ? d.promise : wire;
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData: setupReady(true),
      });
      await env.mount(elem);
      assert(text(env.tree).includes("Things you've added"), `${label}: parts 1-3 must render regardless of check state`);
      assert(check(env.tree), `${label}: check line assertion failed, text=${show(text(env.tree))}`);
    } finally {
      g.restore();
    }
  }
});

// ── g. Show advanced tools switch ──────────────────────────────────────────────────────────────────────────────────

test('g: Show advanced tools starts off, persists to /api/user-prefs, keeps second person off, and hides off a brain', async () => {
  const byPubkey = new Map();
  let currentUser = OWNER_PK;
  const puts = [];
  const storage = makeStorage();
  const g = setupGlobals({
    storage,
    fetchImpl: async (url, init = {}) => {
      if (url === '/api/user-prefs' && (!init.method || init.method === 'GET')) {
        return jsonResp({ success: true, preferences: byPubkey.get(currentUser) || {} });
      }
      if (url === '/api/user-prefs' && init.method === 'PUT') {
        const body = JSON.parse(init.body || '{}');
        puts.push({ who: currentUser, body });
        byPubkey.set(currentUser, { ...(byPubkey.get(currentUser) || {}), ...body });
        return jsonResp({ success: true, preferences: byPubkey.get(currentUser) });
      }
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    // 1. Owner starts off, toggles on -> PUT sent + cached + stored
    const a1 = mountWithBrain(UI('components/AdvancedToolsSection.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      useRealAdvancedProvider: true,
    });
    await a1.env.mount(a1.elem);
    assert(text(a1.env.tree).includes('Advanced tools'), 'missing heading');
    assert(text(a1.env.tree).includes('Show advanced tools'), 'missing switch label');
    assert(text(a1.env.tree).includes('Shows the Explorer and the older dashboards in the menu. Only you see this change.'), 'missing sentence');
    const sw = all(a1.env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
    assert(sw && sw.props.checked === false, 'switch must start off');
    sw.props.onChange({ target: { checked: true } });
    await a1.env.settle();
    assert(puts.some((p) => p.who === OWNER_PK && p.body.showAdvancedTools === true), `expected PUT showAdvancedTools:true, got ${show(puts)}`);

    // 2. Remount for owner -> stays ON
    const a2 = mountWithBrain(UI('components/AdvancedToolsSection.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      useRealAdvancedProvider: true,
    });
    await a2.env.mount(a2.elem);
    assert(all(a2.env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0].props.checked === true, 'owner switch must stay on after remount');

    // 3. Second person (admin) on same brain & browser -> starts OFF
    currentUser = ADMIN_PK;
    const b1 = mountWithBrain(UI('components/AdvancedToolsSection.jsx'), {
      user: userOf('admin', ADMIN_PK),
      onBrain: true,
      useRealAdvancedProvider: true,
    });
    await b1.env.mount(b1.elem);
    assert(all(b1.env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0].props.checked === false, 'second person must remain off');

    // 4. BrainstormSettings omits AdvancedToolsSection when not on a brain
    const sSrc = fs.readFileSync(UI('pages/BrainstormSettings.jsx'), 'utf8');
    assert(/onBrain\s*&&\s*<AdvancedToolsSection/.test(sSrc), 'BrainstormSettings must gate AdvancedToolsSection on onBrain');
  } finally {
    g.restore();
  }
});

// ── h. Account menu & BrainTopBar ──────────────────────────────────────────────────────────────────────────────────

test('h: account menu trims to Home, Settings, Appearance, Sign out when Advanced off on a brain; shows Home, Advanced + today when on; BrainTopBar marks current', async () => {
  const menu = await importMenuModule();
  const planOff = menu.accountMenuPlan({ onBrain: true, showAdvanced: false });
  assert(planOff.trimmed === true && planOff.brainLinks.map((l) => l.label).join(',') === 'Home,Settings', `bad planOff: ${show(planOff)}`);
  const planOn = menu.accountMenuPlan({ onBrain: true, showAdvanced: true });
  assert(planOn.trimmed === false && planOn.brainLinks.map((l) => l.label).join(',') === 'Home,Advanced', `bad planOn: ${show(planOn)}`);
  const planDef = menu.accountMenuPlan({ onBrain: false, showAdvanced: false });
  assert(planDef.trimmed === false && planDef.brainLinks.length === 0, `bad planDef: ${show(planDef)}`);

  const g = setupGlobals({
    fetchImpl: async () => jsonResp({ success: true, preferences: {} }),
  });
  try {
    // 1. BrainstormUserMenu on a brain with Advanced OFF (with extraSection like ExplorerFrame passes on /explorer/setup)
    const mOff = mountWithBrain(UI('components/BrainstormUserMenu.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      showAdvanced: false,
      props: {
        user: userOf('owner', OWNER_PK),
        login: async () => {},
        logout: async () => {},
        buttonLabel: 'Account menu',
        extraSection: { type: 'div', props: { 'data-stub': 'firmware-safety', children: 'Firmware safety' }, key: null },
      },
      extraStubs: (h) => ({
        'components/AppearanceControl': { __esModule: true, default: () => h('div', { 'data-stub': 'appearance' }, 'AppearanceControl') },
      }),
    });
    await mOff.env.mount(mOff.elem);
    const btnOff = all(mOff.env.tree, (n) => n.type === 'button' && hasClass(n, 'bs-usermenu-avatar-btn'))[0];
    await press(mOff.env, btnOff);
    const ddOff = all(mOff.env.tree, (n) => hasClass(n, 'bs-usermenu-dropdown'))[0];
    const itemsOff = all(ddOff, (n) => n.type === 'a' || n.type === 'button').map((n) => norm(text(n)));
    assert(show(itemsOff) === show(['Home', 'Settings', 'Sign out']), `trimmed menu items wrong: ${show(itemsOff)}`);
    assert(all(ddOff, (n) => n.props && n.props['data-stub'] === 'appearance').length === 1, 'Appearance choice must remain in trimmed menu');
    assert(!text(ddOff).includes('Advanced'), 'Advanced must not appear with switch off');
    assert(!text(ddOff).includes('Searching as'), 'Searching as must not appear in trimmed menu');
    assert(!text(ddOff).includes('Firmware safety'), 'extraSection must not appear in trimmed menu');

    // 2. BrainstormUserMenu on a brain with Advanced ON
    const mOn = mountWithBrain(UI('components/BrainstormUserMenu.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      showAdvanced: true,
      props: { user: userOf('owner', OWNER_PK), login: async () => {}, logout: async () => {}, buttonLabel: 'Account menu' },
      extraStubs: (h) => ({
        'components/AppearanceControl': { __esModule: true, default: () => h('div', { 'data-stub': 'appearance' }, 'AppearanceControl') },
      }),
    });
    await mOn.env.mount(mOn.elem);
    await press(mOn.env, all(mOn.env.tree, (n) => n.type === 'button' && hasClass(n, 'bs-usermenu-avatar-btn'))[0]);
    const ddOn = all(mOn.env.tree, (n) => hasClass(n, 'bs-usermenu-dropdown'))[0];
    const labelsOn = all(ddOn, (n) => n.type === 'a' || n.type === 'button').map((n) => norm(text(n)));
    assert(labelsOn.includes('Home') && labelsOn.includes('Advanced'), `Advanced ON menu missing Home/Advanced: ${show(labelsOn)}`);
    assert(labelsOn.some((l) => l.includes('Tapestry Dashboard')) && labelsOn.some((l) => l.includes('Explorer')), `Advanced ON menu missing today's items: ${show(labelsOn)}`);
    const searchLink = all(ddOn, (n) => n.type === 'a' && text(n).includes('Brainstorm Landing Page'))[0];
    assert(searchLink && searchLink.props.href === '/search', `Brainstorm Landing Page must point to /search on a brain, got ${show(searchLink && searchLink.props.href)}`);

    // 3. Header.jsx on a brain with Advanced OFF
    const hOff = mountWithBrain(UI('components/Header.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      showAdvanced: false,
      props: { onToggleSidebar: () => {} },
      extraStubs: (h) => ({
        'components/AppearanceControl': { __esModule: true, default: () => h('div', { 'data-stub': 'appearance' }, 'AppearanceControl') },
      }),
    });
    await hOff.env.mount(hOff.elem);
    await press(hOff.env, all(hOff.env.tree, (n) => n.type === 'button' && hasClass(n, 'user-button'))[0]);
    const hdd = all(hOff.env.tree, (n) => hasClass(n, 'user-dropdown'))[0];
    const hItems = all(hdd, (n) => n.type === 'a' || n.type === 'button').map((n) => norm(text(n)));
    assert(show(hItems) === show(['Home', 'Settings', 'Sign out']), `Header trimmed items wrong: ${show(hItems)}`);
    assert(all(hdd, (n) => n.props && n.props['data-stub'] === 'appearance').length === 1, 'Header trimmed menu must include Appearance');

    // 4. BrainTopBar off vs on and aria-current="page"
    for (const [adv, wantLinks] of [[false, ['Home', 'Settings']], [true, ['Home', 'Settings', 'Advanced']]]) {
      const tb = mountWithBrain(UI('components/BrainTopBar.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        showAdvanced: adv,
        props: { current: 'settings' },
        extraStubs: (h) => ({
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null) },
        }),
      });
      await tb.env.mount(tb.elem);
      const nav = all(tb.env.tree, (n) => n.type === 'nav')[0];
      const navLinks = all(nav, (n) => n.type === 'a');
      assert(show(navLinks.map((a) => norm(text(a)))) === show(wantLinks), `top bar links wrong for adv=${adv}`);
      assert(text(tb.env.tree).includes(HOST), 'top bar must show brain host');
      const cur = navLinks.find((a) => norm(text(a)) === 'Settings');
      assert(cur && cur.props['aria-current'] === 'page', 'current link must carry aria-current="page"');
    }
  } finally {
    g.restore();
  }
});

// ── i. Advanced page & completeness guard ──────────────────────────────────────────────────────────────────────────

test('i: Advanced page shows off notice when off, exact 7 groups when on, and includes every non-stub menu and sidebar destination', async () => {
  const g = setupGlobals();
  try {
    // OFF
    const off = mountWithBrain(UI('pages/brain-home/AdvancedPage.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      showAdvanced: false,
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await off.env.mount(off.elem);
    assert(text(off.env.tree).includes('Advanced tools are off. Turn them on in Settings.'), 'missing off notice');
    assert(all(off.env.tree, (n) => n.type === 'a' && n.props.href === '/settings').length >= 1, 'off view must link to /settings');
    assert(all(off.env.tree, (n) => n.type === 'h2').length === 0, 'off view must not draw groups');

    // ON
    const on = mountWithBrain(UI('pages/brain-home/AdvancedPage.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      showAdvanced: true,
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await on.env.mount(on.elem);
    const headings = all(on.env.tree, (n) => n.type === 'h2').map((h) => norm(text(h)));
    const wantGroups = ['Explorer', 'Graph database', 'Trust scores', 'Nostr', 'Connect by command', 'Administration', 'Other'];
    assert(show(headings) === show(wantGroups), `group order wrong: ${show(headings)}`);

    const hrefs = new Set(all(on.env.tree, (n) => n.type === 'a' && typeof n.props.href === 'string').map((a) => a.props.href));
    // Explorer first link -> /explorer
    const firstSection = all(on.env.tree, (n) => n.type === 'section' && hasClass(n, 'brain-advanced-group'))[0];
    const firstLink = all(firstSection, (n) => n.type === 'a')[0];
    assert(firstLink && firstLink.props.href === '/explorer', 'first Explorer link must be /explorer');
    // Nostr contains Brainstorm search (/search)
    const nostrSection = all(on.env.tree, (n) => n.type === 'section' && text(all(n, (c) => c.type === 'h2')[0]) === 'Nostr')[0];
    assert(all(nostrSection, (n) => n.type === 'a' && n.props.href === '/search').length === 1, 'Nostr group must contain /search');

    // Completeness guard against avatarMenuLinks.js + BrainstormUserMenu.jsx + Header.jsx + Layout.jsx
    const menu = await importMenuModule();
    const expected = new Set();
    for (const l of menu.personalLinks({ pubkey: OWNER_PK, assistantPubkey: 'aa'.repeat(32), classification: 'owner', profileBase: '/user' })) {
      if (l.to) expected.add(l.to);
    }
    for (const l of menu.destinationLinksFor('owner', { onBrain: true, showAdvanced: true })) {
      if (l.to) expected.add(l.to);
    }
    for (const l of menu.accountLinks) {
      if (l.to) expected.add(l.to);
    }
    expected.add('/pins');
    expected.add('/settings');
    expected.add('/tapestry/settings');
    expected.add('/legacy/manage-administrators.html');

    const layoutSrc = fs.readFileSync(UI('components/Layout.jsx'), 'utf8');
    for (const m of layoutSrc.matchAll(/to:\s*'([^']+)'/g)) {
      expected.add(m[1]);
    }
    // Omit Coming soon stub (/tapestry/about)
    expected.delete('/tapestry/about');

    const missing = [...expected].filter((to) => !hrefs.has(to));
    assert(missing.length === 0, `AdvancedPage is missing destination(s): ${missing.join(', ')}`);
  } finally {
    g.restore();
  }
});

// ── j. Two links (Req 9) ───────────────────────────────────────────────────────────────────────────────────────────

test('j: EXPLORER_PATH is /explorer; SETUP.open is Go to Home and SetupPage navigates to /', async () => {
  const menu = await importMenuModule();
  assert(menu.EXPLORER_PATH === '/explorer', `EXPLORER_PATH must be /explorer, got ${show(menu.EXPLORER_PATH)}`);
  const explorerEntry = menu.destinationLinksFor('owner').find((l) => l.key === 'explorer');
  assert(explorerEntry && explorerEntry.to === '/explorer', `Explorer menu link must go to /explorer, got ${show(explorerEntry)}`);

  const ew = requireFresh(LIB('explorerWords.js'));
  assert(ew.SETUP.open === 'Go to Home', `SETUP.open must be 'Go to Home', got ${show(ew.SETUP.open)}`);

  const g = setupGlobals();
  try {
    const navigated = [];
    const env = jsxEnv({
      stubs: (h) => ({
        ...standardAliasStubs(),
        'react-router-dom': routerStub(h, navigated, '/explorer/setup'),
        'pages/explorer/useSetup': {
          __esModule: true,
          default: () => ({ data: setupReady(true), error: null, busy: null, refused: null, refresh: async () => {}, install: async () => {} }),
        },
        'pages/explorer/SetupProgress': { __esModule: true, default: () => h('div', null) },
        'pages/explorer/FailurePanel': { __esModule: true, default: () => h('div', null) },
        'pages/explorer/ds/Button': { __esModule: true, Button: ({ children, onClick, ...rest }) => h('button', { type: 'button', onClick, ...rest }, children) },
        'pages/explorer/ds/Card': { __esModule: true, Card: ({ children, ...rest }) => h('div', rest, children) },
      }),
    });
    const mod = env.load(UI('pages/explorer/SetupPage.jsx'));
    await env.mount(env.h(mod.default, null));
    const btn = all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Go to Home')[0];
    assert(btn, 'SetupPage must render Go to Home button when ready');
    await press(env, btn);
    assert(navigated.includes('/'), `Go to Home must navigate to /, got ${show(navigated)}`);
  } finally {
    g.restore();
  }
});

// ── k. Connect page ────────────────────────────────────────────────────────────────────────────────────────────────

test('k: Connect page shows exact copy, Copy -> Copied, Add the key for owner, owner-only line for admin', async () => {
  // Owner
  const g1 = setupGlobals();
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await env.mount(elem);
    const full = norm(text(all(env.tree, (n) => n.type === 'main')[0]));
    const ordered = [
      'Connect your assistant',
      'For now an assistant is connected from your own computer, with a small kit. Ask the person who set you up with this brain for the kit.',
      'The kit asks you for two things from here.',
      "1. Your brain's address:",
      HOST,
      '2. The key it makes for your assistant, added here as an admin:',
      'Add the key',
      'Connecting by one link, with no kit, is not built yet.',
    ];
    let pos = -1;
    for (const s of ordered) {
      const next = full.indexOf(s, pos + 1);
      assert(next > pos, `Connect page missing or out of order: ${show(s)} in ${show(full)}`);
      pos = next;
    }
    const copyBtn = all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Copy')[0];
    assert(copyBtn, 'missing Copy button');
    await press(env, copyBtn);
    assert(g1.copied[0] === HOST, `expected clipboard write ${HOST}, got ${show(g1.copied)}`);
    assert(all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Copied').length === 1, 'button should read Copied after click');
    const addLink = all(env.tree, (n) => n.type === 'a' && norm(text(n)) === 'Add the key')[0];
    assert(addLink && addLink.props.href === '/legacy/manage-administrators.html', 'owner Add the key link wrong');
    assert(!full.includes("Only the brain's owner can add a key."), 'owner must not see admin-only note');
  } finally {
    g1.restore();
  }

  // Admin
  const g2 = setupGlobals();
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
      user: userOf('admin', ADMIN_PK),
      onBrain: true,
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await env.mount(elem);
    const full = norm(text(all(env.tree, (n) => n.type === 'main')[0]));
    assert(full.includes("Only the brain's owner can add a key."), 'admin must see owner-only note');
    assert(all(env.tree, (n) => n.type === 'a' && norm(text(n)) === 'Add the key').length === 0, 'admin must not see Add the key link');
  } finally {
    g2.restore();
  }
});

// ── l. Forbidden words & single source of words ────────────────────────────────────────────────────────────────────

test('l: no forbidden words on Home, Connect, top bar, or Advanced tools; every fixed sentence lives only in brainHomeWords.js', async () => {
  // Home states
  for (const [label, setupData, setupError, wefts, wire] of [
    ['starting', setupBlank({ graph: 'starting' }), null, null, null],
    ['error', null, 'HTTP 500', null, null],
    ['new-owner', setupBlank({ mayInstall: true }), null, null, null],
    ['new-admin', setupBlank({ mayInstall: false }), null, null, null],
    ['empty', setupReady(true), null, [], null],
    ['in-use-ok', setupReady(true), null, [{ name: 'local', own: true, inGraph: 1 }], { tight: true, missing: [], brokenEnds: [], rules: [] }],
    ['in-use-look', setupReady(true), null, [{ name: 'local', own: true, inGraph: 1 }], { tight: false, missing: [], brokenEnds: [{ rule: 'r1' }], rules: [] }],
  ]) {
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: wefts || [] } });
        if (url.startsWith('/api/tapestry/graph/history')) return jsonResp({ success: true, data: { entries: [], cursor: null } });
        if (url === '/api/tapestry/rules/check-wire') return jsonResp({ success: true, data: wire || { tight: true, missing: [], brokenEnds: [], rules: [] } });
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        setupData,
        setupError,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      await env.mount(elem);
      assertNoForbidden(env.tree, `Home (${label})`);
    } finally {
      g.restore();
    }
  }

  // Connect (owner & admin)
  for (const [cls, pk] of [['owner', OWNER_PK], ['admin', ADMIN_PK]]) {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
        user: userOf(cls, pk),
        onBrain: true,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      await env.mount(elem);
      assertNoForbidden(env.tree, `Connect (${cls})`);
    } finally {
      g.restore();
    }
  }

  // Top bar (Advanced off and on)
  for (const adv of [false, true]) {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('components/BrainTopBar.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        showAdvanced: adv,
        props: { current: 'home' },
        extraStubs: (h) => ({
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null) },
        }),
      });
      await env.mount(elem);
      assertNoForbidden(env.tree, `BrainTopBar (adv=${adv})`);
    } finally {
      g.restore();
    }
  }

  // Advanced tools section
  {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('components/AdvancedToolsSection.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
      });
      await env.mount(elem);
      assertNoForbidden(env.tree, 'AdvancedToolsSection');
    } finally {
      g.restore();
    }
  }

  // Single source of words: multi-word sentences in brainHomeWords.js appear nowhere else under ui/src or src/lib
  const wordsFile = LIB('brainHomeWords.js');
  const { WORDS } = requireFresh(wordsFile);
  const sentences = [];
  (function walkWords(obj) {
    for (const v of Object.values(obj)) {
      if (typeof v === 'string' && v.length >= 16) sentences.push(v);
      else if (v && typeof v === 'object') walkWords(v);
    }
  })(WORDS);

  function listFiles(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') listFiles(p, out); }
      else if (/\.(js|jsx)$/.test(e.name)) out.push(p);
    }
    return out;
  }
  const files = [...listFiles(UI('')), ...listFiles(LIB(''))].filter((f) => f !== wordsFile);
  const dupes = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const s of sentences) {
      if (src.includes(s)) dupes.push(`${path.relative(REPO, f)} repeats ${show(s)}`);
    }
  }
  assert(dupes.length === 0, `fixed sentences duplicated outside brainHomeWords.js: ${dupes.join('; ')}`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nbrain-home: front page, top bar, menu trimming, Advanced switch/page, and Connect page\n');
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      pass++;
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      console.log(`  FAIL  ${t.name}`);
      console.log(`        ${msg}`);
      fail++;
      failures.push({ name: t.name, message: msg });
    }
  }
  console.log(`\n${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0)).catch((err) => { console.error(err); process.exit(1); });
}
