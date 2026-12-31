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
    title: 'Brainstorm Search',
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
    '@tapestry/brainAdmins': requireFresh(LIB('brainAdmins.js')),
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
  cachedYes = false,
  settled = !checking,
  setupData = null,
  setupError = null,
  refreshSetup = async () => ({}),
  showAdvanced = false,
  advancedLoading = false,
  saveError = false,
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
          useBrainMode: () => ({ onBrain, checking, cachedYes, settled, setupData, setupError, refreshSetup }),
          useSearchHref: () => (onBrain ? '/search' : '/'),
        },
      } : {}),
      ...(!useRealAdvancedProvider ? {
        'context/AdvancedToolsContext': {
          __esModule: true,
          useAdvancedTools: () => ({ showAdvanced, loading: advancedLoading, saveError, setShowAdvanced }),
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

test('b: on a brain / shows search with no wait when uncached, shows top bar + Your brain + Looking at your brain… when cached yes, /search routes to BrainstormSearch, and search links move', async () => {
  // 1. Unknown host shows search immediately (no wait that staging does not have), then switches to Home when on:true arrives.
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
    assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'uncached host must draw search immediately without waiting');
    assert(!text(env.tree).includes('Looking at your brain…'), 'uncached host must not show loading line');

    d.resolve(jsonResp({ success: true, data: setupReady(true) }));
    await env.settle();
    assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 0, 'brain / must not draw Brainstorm search');
    assert(text(env.tree).includes('Connect your assistant'), `expected Home after check, got ${show(text(env.tree))}`);
  } finally {
    g.restore();
  }

  // 1b. Cached 'yes' host shows shared top bar + h1 Your brain + Looking at your brain… in content area while checking.
  const dCached = deferred();
  const gCached = setupGlobals({
    storage: makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'yes' }),
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/setup-status') return dCached.promise;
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
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
      }),
    });
    await env.mount(elem);
    assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 1, 'cached yes host must show shared top bar while checking');
    assert(text(all(env.tree, (n) => n.type === 'h1')[0]) === 'Your brain', 'cached yes checking state must show h1 Your brain');
    assert(text(all(env.tree, (n) => n.type === 'main')[0]).includes('Looking at your brain…'), 'cached yes checking state must show loading line in main');
    dCached.resolve(jsonResp({ success: true, data: setupReady(true) }));
    await env.settle();
    assert(text(env.tree).includes('Connect your assistant'), 'expected Home after cached yes check settles');
  } finally {
    gCached.restore();
  }

  // 2. App.jsx routes / to HomeRoute, /search to BrainstormSearch, and passes notFound={<NotFound />} to /connect and /advanced
  const appSrc = fs.readFileSync(UI('App.jsx'), 'utf8');
  assert(/path:\s*'\/'\s*,\s*element:\s*<HomeRoute\s*\/>/.test(appSrc), 'App.jsx must route / to <HomeRoute />');
  assert(/path:\s*'\/search'\s*,\s*element:\s*<BrainstormSearch\s*\/>/.test(appSrc), 'App.jsx must route /search to <BrainstormSearch />');
  assert(/path:\s*'\/connect'\s*,\s*element:\s*<ConnectPage\s+notFound=\{<NotFound\s*\/>\}\s*\/>/.test(appSrc), 'App.jsx must route /connect to <ConnectPage notFound={<NotFound />} />');
  assert(/path:\s*'\/advanced'\s*,\s*element:\s*<AdvancedPage\s+notFound=\{<NotFound\s*\/>\}\s*\/>/.test(appSrc), 'App.jsx must route /advanced to <AdvancedPage notFound={<NotFound />} />');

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
                { id: 'c1', at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#10000001'], changes: [{ change: 'element-created', node: 'local#10000001' }] },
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

// ── d. Starting, admin setup view, own count, and failed reads ─────────────────────────────────────────────────────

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
    { id: '1', at: nowIso(120), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#1'], changes: [{ change: 'element-created', node: 'local#1' }] },
    { id: '2', at: nowIso(180), by: { role: 'admin', pubkey: OTHER_PK }, operation: 'graph create-element', keys: ['local#2'], changes: [{ change: 'element-created', node: 'local#2' }] },
    { id: '3', at: nowIso(240), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#3'], changes: [{ change: 'element-created', node: 'local#3' }] },
    { id: '4', at: nowIso(300), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#4'], changes: [{ change: 'element-created', node: 'local#4' }] },
    { id: '5', at: nowIso(360), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#5'], changes: [{ change: 'element-created', node: 'local#5' }] },
    { id: '6', at: nowIso(420), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#6'], changes: [{ change: 'element-created', node: 'local#6' }] },
    { id: '7', at: nowIso(480), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#7'], changes: [{ change: 'element-created', node: 'local#7' }] },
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
        extraSection: { $el: true, type: 'div', props: { 'data-stub': 'firmware-safety', children: 'Firmware safety' }, key: null },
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
    for (const [adv, wantLinks] of [[false, ['Home', 'Explorer', 'Settings']], [true, ['Home', 'Explorer', 'Settings', 'Advanced']]]) {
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

// ── j. Explorer link and Go to Home ────────────────────────────────────────────────────────────────────────────────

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

const SCRIPT = 'https://raw.githubusercontent.com/aburra16/stem-releases/ea9779c523b8acdcf2e9f1bb09f25a8042bc7dda/assistant-setup/connect-assistant.sh';
const LINE = `bash <(curl -fsSL ${SCRIPT}) https://${HOST}`;
const ABOUT = [
  'What the line does on your computer',
  "It fetches one script from our public kit at a fixed version, so the same script runs every time. The script makes the folder ~/tapestry-assistant. It installs the tapestry command inside that folder and, unless you already have one, on your PATH. It makes a key for the assistant and keeps it in ~/.config/tapestry-assistant. It fetches from GitHub and npm, checks the two pages it fetches against fingerprints before it uses them, and sends only to your brain's address. To read the script before it runs, open the address inside the line in a browser.",
  'What your computer needs',
  'Claude Code, git, npm, curl, and Node 20 or newer. So far this has been tried on a Mac.',
];
const START = [
  'Connect your assistant',
  'An assistant is connected from your own computer. One line in Terminal sets it up.',
  'If you have not finished Set up yet, do that first.',
];
const STEP1 = ['1. Copy this line and paste it into Terminal:', LINE, 'Copy'];
const STEP2 = '2. After a minute or two the line shows a key for your assistant and waits. Add that key here as an admin:';
const WHERE = 'What your assistant reads from your brain goes to the company that runs the assistant. For Claude Code that is Anthropic.';
const STEP3 = [
  '3. Go back to Terminal and press Enter.',
  'If the line stopped, add the key here and paste the line again. With --no-wait at its end it skips the wait.',
];
const STEP3_ADMIN = [
  STEP3[0],
  'If the line stopped, paste the line again once the owner has added the key. With --no-wait at its end it skips the wait.',
];
const NO_LINE = "There is no line to copy here. This brain's address has a character that Terminal could misread.";
const OWNER_ONLY = "Only the brain's owner can add a key. Give them the key the line shows.";

/** Connect for `cls` at `host`, with the admins component of the page itself. */
async function onConnect({ cls = 'owner', host = HOST, ...globals }, fn) {
  const g = setupGlobals({ host, ...globals });
  const asked = [];
  const answer = global.fetch;
  global.fetch = (url, ...rest) => { asked.push(String(url)); return answer(url, ...rest); };
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
      user: userOf(cls, cls === 'owner' ? OWNER_PK : ADMIN_PK),
      onBrain: true,
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await env.mount(elem);
    const main = () => all(env.tree, (n) => n.type === 'main')[0];
    await fn({ g, env, asked, main, words: () => norm(text(main())), button: (w) => all(env.tree, (n) => n.type === 'button' && norm(text(n)) === w) });
  } finally {
    g.restore();
  }
}

function assertInOrder(full, ordered, who) {
  let pos = 0;
  for (const s of ordered) {
    const next = full.indexOf(s, pos);
    assert(next >= pos, `${who}: missing or out of order: ${show(s)} in ${show(full)}`);
    pos = next + s.length;
  }
}

test('k: Connect gives the owner the steps in order, with the line and the key box, and an admin the line without the box', async () => {
  await onConnect({}, async ({ g, env, words, button, main }) => {
    const full = words();
    assertInOrder(full, [...START, ...STEP1, STEP2, WHERE, "Your assistant's key", 'Add the key', ...STEP3, 'Admins of this brain', ...ABOUT], 'the owner');
    assert(full.replace(/\s/g, '').startsWith([...START, ...STEP1, STEP2, WHERE].join('').replace(/\s/g, '')), `nothing else stands among the first words; got ${show(full)}`);
    assert(!full.includes("Only the brain's owner") && !full.includes(STEP3_ADMIN[1]), 'the owner reads neither sentence meant for an admin');
    assert(show(all(env.tree, (n) => n.type === 'code').map(text)) === show([LINE]), 'the line stands whole, in one piece');
    assert(button('Add the key').length === 1, 'the owner has the button');
    assert(show(all(main(), (n) => n.type === 'a').map((n) => [n.props.href, text(n)])) === show([['/explorer/setup', 'Set up']]), 'the one link of the page is Set up');
    await press(env, button('Copy')[0]);
    assert(show(g.copied) === show([LINE]), `Copy takes the line and nothing else; got ${show(g.copied)}`);
    assert(button('Copied').length === 1, 'the button then reads Copied');
  });
  await onConnect({ cls: 'admin' }, async ({ g, env, words, button }) => {
    const full = words();
    assert(full.replace(/\s/g, '') === [...START, ...STEP1, STEP2, WHERE, OWNER_ONLY, ...STEP3_ADMIN, ...ABOUT].join('').replace(/\s/g, ''), `an admin reads these words and no others; got ${show(full)}`);
    assert(!full.includes(STEP3[1]), 'an admin is not told to add the key here');
    assert(all(env.tree, (n) => n.type === 'input').length === 0, 'and has no key box');
    await press(env, button('Copy')[0]);
    assert(show(g.copied) === show([LINE]), 'and can copy the line');
  });
});

test("k2: the line is the one constant and the brain's address, the page asks for nothing at the script's address, and the earlier words are gone", async () => {
  const { WORDS, CONNECT_SCRIPT, connectLine } = requireFresh(LIB('brainHomeWords.js'));
  assert(CONNECT_SCRIPT === SCRIPT, `the script's address; got ${show(CONNECT_SCRIPT)}`);
  assert(/\/[0-9a-f]{40}\//.test(CONNECT_SCRIPT), 'it names a whole commit, so what it leads to never changes');
  assert(connectLine('other.example:8443') === `bash <(curl -fsSL ${CONNECT_SCRIPT}) https://other.example:8443`, "another brain's line has that brain's address, its port included");
  await onConnect({ host: 'other.example:8443' }, async ({ env, asked }) => {
    assert(show(all(env.tree, (n) => n.type === 'code').map(text)) === show([connectLine('other.example:8443')]), 'and the page takes the address from where it is open');
    assert(asked.every((u) => u.startsWith('/api/')), `the page asks its own brain alone; got ${show(asked)}`);
  });
  for (const gone of ['kitIntro', 'twoThings', 'step1Label', 'step2Label', 'notBuiltYet']) assert(!(gone in WORDS.connect), `connect.${gone} is gone`);
  const named = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(f); } else if (/\.(js|jsx)$/.test(e.name) && fs.readFileSync(f, 'utf8').includes('stem-releases')) named.push(path.relative(REPO, f));
    }
  }(path.join(REPO, 'src')));
  assert(show(named) === show(['src/lib/brainHomeWords.js']) && !fs.readFileSync(UI('pages/brain-home/ConnectPage.jsx'), 'utf8').includes('stem-releases'), `the address is written once; got ${show(named)}`);
});

test('k3: an address with anything but letters, digits, dots, hyphens and a port gives no line, and the page says so', async () => {
  const { connectLine } = requireFresh(LIB('brainHomeWords.js'));
  for (const good of ['my.brain.example', 'a-b.example', 'xn--bcher-kva.example', '127.0.0.1', 'localhost:7778', `${'a'.repeat(60)}.example`]) assert(connectLine(good) === `bash <(curl -fsSL ${SCRIPT}) https://${good}`, `${good} has a line`);
  // A browser lets most of these stand in a host: the URL standard refuses only some of what a shell reads.
  const odd = [...'$`;&|()<>{}[]!*?~\'"\\#%=+,@/ \n\t_'].map((c) => `my${c}brain.example`);
  for (const bad of ['', '$(id).example', 'my.brain.example\n', '\nmy.brain.example', 'my.brain.example:', 'my.brain.example:80;id', '[::1]:7778', 'bücher.example', ...odd]) assert(connectLine(bad) === null, `${show(bad)} has none; got ${show(connectLine(bad))}`);
  for (const cls of ['owner', 'admin']) {
    await onConnect({ cls, host: "$(id).brain.example" }, async ({ env, words, button }) => {
      const full = words();
      assertInOrder(full, [...START, NO_LINE], cls);
      assert(!/bash|curl|\$\(/.test(full) && all(env.tree, (n) => n.type === 'code').length === 0 && button('Copy').length === 0, `${cls}: no line and no Copy; got ${show(full)}`);
      for (const s of [STEP2, WHERE, ...STEP3, STEP3_ADMIN[1], ...ABOUT]) assert(!full.includes(s), `${cls}: nothing speaks of a line that is not there: ${show(s)}`);
      assert(full.includes('Add the key') === (cls === 'owner') && full.includes('Admins of this brain') === (cls === 'owner'), `${cls}: the admins are the owner's, as elsewhere`);
    });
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
      // The line, the folders, the command and Node are names a person will meet on their computer. The words round them are held.
      const { connectLine } = requireFresh(LIB('brainHomeWords.js'));
      const names = [connectLine(HOST), '~/.config/tapestry-assistant', '~/tapestry-assistant', 'the tapestry command', 'Node 20'];
      const plain = collectVisibleStrings(env.tree).map((t) => names.reduce((out, n) => out.replace(n, ''), t));
      const hits = plain.filter((t) => FORBIDDEN.test(t));
      assert(hits.length === 0, `Connect (${cls}) uses a forbidden word in ${show(hits)}`);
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
  const explorerWordsFile = LIB('explorerWords.js');
  const files = [...listFiles(UI('')), ...listFiles(LIB(''))].filter((f) => f !== wordsFile && f !== explorerWordsFile);
  const dupes = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const s of sentences) {
      if (src.includes(s)) dupes.push(`${path.relative(REPO, f)} repeats ${show(s)}`);
    }
  }
  assert(dupes.length === 0, `fixed sentences duplicated outside brainHomeWords.js: ${dupes.join('; ')}`);
});

// ── m. Home re-reads setup status on re-open without reload ────────────────────────────────────────────────────────

test('m: Home re-reads setup status when opened again without a page reload', async () => {
  let setupCalls = 0;
  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/setup-status') {
        setupCalls += 1;
        return jsonResp({ success: true, data: setupCalls === 1 ? setupBlank({ mayInstall: true, graph: 'blank' }) : setupReady(true) });
      }
      if (url === '/api/tapestry/lifecycle/list-wefts') {
        return jsonResp({ success: true, data: { on: true, wefts: [] } });
      }
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    const env = jsxEnv({
      stubs: (h) => ({
        ...standardAliasStubs(),
        'react-router-dom': routerStub(h, [], '/'),
        'context/AuthContext': {
          __esModule: true,
          useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
        },
        'context/ConfigContext': {
          __esModule: true,
          useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
        },
        'context/AdvancedToolsContext': {
          __esModule: true,
          useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
        },
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    const Bm = env.load(UI('context/BrainModeContext.jsx'));
    const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
    let showHome = true;
    let toggle;
    function Harness() {
      const [on, setOn] = env.React.useState(showHome);
      toggle = setOn;
      return on ? env.h(Home, null) : env.h('div', { 'data-stub': 'setup-page' }, 'SETUP');
    }
    await env.mount(env.h(Bm.BrainModeProvider, null, env.h(Harness, null)));
    assert(text(env.tree).includes('Your brain is new. Install its two pieces and it is ready to use.'), `first visit should show New, got ${show(text(env.tree))}`);
    const callsAfterFirst = setupCalls;

    // Leave Home (to /explorer/setup) and come back without reload.
    toggle(false);
    await env.settle();
    toggle(true);
    await env.settle();

    assert(setupCalls > callsAfterFirst, `Home must re-read setup-status on remount (calls stayed ${setupCalls})`);
    assert(!text(env.tree).includes('Your brain is new. Install its two pieces and it is ready to use.'), 'Home must not show stale New state after setup completes');
    assert(text(env.tree).includes('Connect your assistant'), `Home should show Empty state after setup completes, got ${show(text(env.tree))}`);
  } finally {
    g.restore();
  }
});

// ── n. Non-owner / non-admin / non-brain never see loading line and write nothing to the host cache ──────────────

test('n: signed-out, guest, customer, and uncached hosts never show Looking at your brain… and write nothing to host cache', async () => {
  // 1. Uncached host while authLoading is pending -> search immediately, no loading line.
  {
    const storage = makeStorage();
    const g = setupGlobals({ storage });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: null,
        authLoading: true,
        firmware: null,
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'uncached host while authLoading must render search immediately');
      assert(!text(env.tree).includes('Looking at your brain…'), 'uncached host while authLoading must never show loading line');
    } finally {
      g.restore();
    }
  }

  // 2. Signed-out, guest, customer -> search immediately, no loading line, writes nothing to host cache.
  for (const [cls, pk] of [[null, null], ['guest', GUEST_PK], ['customer', CUSTOMER_PK]]) {
    const storage = makeStorage();
    const g = setupGlobals({ storage });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf(cls, pk),
        authLoading: false,
        firmware: 'v2',
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, `${cls} must see search`);
      assert(!text(env.tree).includes('Looking at your brain…'), `${cls} must never see loading line`);
      assert(storage.getItem(`tapestry_brain_v2_${HOST}`) === null, `${cls} must write nothing to host cache, got ${show(storage.dump())}`);
    } finally {
      g.restore();
    }
  }

  // 2b. Signed-out visitor on a host whose browser previously stored 'yes' leaves 'yes' intact.
  {
    const storage = makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'yes' });
    const g = setupGlobals({ storage });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: null,
        authLoading: false,
        firmware: 'v2',
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'signed-out visitor must see search once auth settles');
      assert(storage.getItem(`tapestry_brain_v2_${HOST}`) === 'yes', 'signed-out visitor must not overwrite stored yes with no');
    } finally {
      g.restore();
    }
  }

  // 2c. Guest or customer on a host holding 'no' never shows the loading line and leaves 'no' untouched.
  for (const [cls, pk] of [['guest', GUEST_PK], ['customer', CUSTOMER_PK]]) {
    const storage = makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'no' });
    const g = setupGlobals({ storage });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf(cls, pk),
        authLoading: false,
        firmware: 'v2',
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(!text(env.tree).includes('Looking at your brain…'), `${cls} on cached-no host must never see loading line`);
      assert(storage.getItem(`tapestry_brain_v2_${HOST}`) === 'no', `${cls} must leave existing host cache value intact`);
    } finally {
      g.restore();
    }
  }

  // 3. Uncached host with signed-in owner and pending setup-status -> search immediately, then Home and 'yes' on resolve.
  {
    const storage = makeStorage();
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
        authLoading: false,
        firmware: null,
        useRealBrainProvider: true,
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 1, 'uncached owner while setup-status pending must draw search');
      assert(!text(env.tree).includes('Looking at your brain…'), 'uncached owner must not see loading line');
      d.resolve(jsonResp({ success: true, data: setupReady(true) }));
      await env.settle();
      assert(text(env.tree).includes('Connect your assistant'), 'resolving on:true must switch to Home');
      assert(storage.getItem(`tapestry_brain_v2_${HOST}`) === 'yes', 'resolving on:true must store yes');
    } finally {
      g.restore();
    }
  }
});

// ── o. Nothing drawn from an answer that has not arrived on a cached 'yes' host ────────────────────────────────────

test('o: on a host whose stored answer is yes, all four pages show shared top bar and loading line until answers arrive', async () => {
  const yesStorage = () => makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'yes' });

  // 1. HomeRoute while authLoading
  {
    const g = setupGlobals({ storage: yesStorage() });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: null,
        authLoading: true,
        firmware: null,
        useRealBrainProvider: true,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
        }),
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 1, 'HomeRoute loading must show BrainTopBar');
      assert(all(env.tree, (n) => hasClass(n, 'brain-loading')).length === 0, 'HomeRoute must not use centered .brain-loading without top bar');
      assert(text(all(env.tree, (n) => n.type === 'h1')[0]) === 'Your brain', 'HomeRoute loading must show h1 Your brain');
      assert(text(all(env.tree, (n) => n.type === 'main')[0]).includes('Looking at your brain…'), 'HomeRoute loading must show loading line in main');
    } finally {
      g.restore();
    }
  }

  // 2. ConnectPage while authLoading
  {
    const g = setupGlobals({ storage: yesStorage() });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
        user: null,
        authLoading: true,
        firmware: null,
        useRealBrainProvider: true,
        props: { notFound: { $el: true, type: 'div', props: { children: 'Page not found' }, key: null } },
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
        }),
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 1, 'ConnectPage loading must show BrainTopBar');
      assert(text(env.tree).includes('Looking at your brain…'), 'ConnectPage loading must show loading line');
      assert(!text(env.tree).includes("Only the brain's owner can add a key."), 'ConnectPage must not show owner-only message while authLoading');
    } finally {
      g.restore();
    }
  }

  // 3. AdvancedPage while GET /api/user-prefs is pending (returns true)
  {
    const prefsD = deferred();
    const g = setupGlobals({
      storage: yesStorage(),
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') return jsonResp({ success: true, data: setupReady(true) });
        if (url === '/api/user-prefs') return prefsD.promise;
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/AdvancedPage.jsx'), {
        user: userOf('owner', OWNER_PK),
        authLoading: false,
        firmware: 'v2',
        useRealBrainProvider: true,
        useRealAdvancedProvider: true,
        props: { notFound: { $el: true, type: 'div', props: { children: 'Page not found' }, key: null } },
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
        }),
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 1, 'AdvancedPage loading must show BrainTopBar');
      assert(text(env.tree).includes('Looking at your brain…'), 'AdvancedPage must show loading line while user-prefs pending');
      assert(!text(env.tree).includes('Advanced tools are off. Turn them on in Settings.'), 'AdvancedPage must not say off while user-prefs pending');

      prefsD.resolve(jsonResp({ success: true, preferences: { showAdvancedTools: true } }));
      await env.settle();
      assert(all(env.tree, (n) => n.type === 'h2').length === 7, 'AdvancedPage must render 7 groups once user-prefs resolves true');
    } finally {
      g.restore();
    }
  }

  // 4. BrainstormSettings while authLoading
  {
    const g = setupGlobals({ storage: yesStorage() });
    try {
      const { env, elem } = mountWithBrain(UI('pages/BrainstormSettings.jsx'), {
        user: null,
        authLoading: true,
        firmware: null,
        useRealBrainProvider: true,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null), useHouseProfile: () => null },
          'components/AppearanceControl': { __esModule: true, default: () => h('div', null) },
          'components/AdvancedToolsSection': { __esModule: true, default: () => h('div', null) },
          'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({ success: false }) },
          'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
          'utils/whichAssistant': { __esModule: true, WHICH_ASSISTANT_COPY: { settingsBeforeAsk: '', unreadable: '' } },
        }),
      });
      await env.mount(elem);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 1, 'Settings loading must show BrainTopBar');
      assert(text(env.tree).includes('Looking at your brain…'), 'Settings loading must show loading line');
      assert(!text(env.tree).includes('Sign in with nostr'), 'Settings loading must not flash signed-out page');
    } finally {
      g.restore();
    }
  }
});

// ── p. /connect and /advanced show NotFound off a brain or for non-owner/non-admin ─────────────────────────────────

test('p: /connect and /advanced render NotFound off a brain or for signed-out, guest, and customer', async () => {
  const notFoundNode = { $el: true, type: 'div', props: { 'data-stub': 'not-found', children: 'Page not found' }, key: null };
  for (const page of ['pages/brain-home/ConnectPage.jsx', 'pages/brain-home/AdvancedPage.jsx']) {
    for (const [label, user, onFlag] of [
      ['signed-out', null, true],
      ['guest', userOf('guest', GUEST_PK), true],
      ['customer', userOf('customer', CUSTOMER_PK), true],
      ['owner-on-v1', userOf('owner', OWNER_PK), false],
    ]) {
      const g = setupGlobals({
        fetchImpl: async (url) => {
          if (url === '/api/tapestry/lifecycle/setup-status') return jsonResp({ success: true, data: { on: onFlag, graph: 'other' } });
          return jsonResp({ success: false }, 404);
        },
      });
      try {
        const { env, elem } = mountWithBrain(UI(page), {
          user,
          authLoading: false,
          firmware: onFlag ? 'v2' : 'v1',
          useRealBrainProvider: true,
          props: { notFound: notFoundNode },
          extraStubs: (h) => ({
            'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
          }),
        });
        await env.mount(elem);
        assert(text(env.tree).includes('Page not found'), `${page} (${label}) must render NotFound, got ${show(text(env.tree))}`);
        assert(!text(env.tree).includes('Looking at your brain…'), `${page} (${label}) must not show loading line`);
        assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 0, `${page} (${label}) must not show BrainTopBar`);
      } finally {
        g.restore();
      }
    }
  }
});

// ── q. Long unbroken names wrap in Added lately ────────────────────────────────────────────────────────────────────

test('q: long URL and 64-character id wrap inside Added lately without breaking short words into letters', async () => {
  const longUrl = 'https://example.org/very/long/unbroken/path/without/any/spaces/at/all/1234567890';
  const hexId = 'a'.repeat(64);
  const nowIso = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();
  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 3 }] } });
      if (url.startsWith('/api/tapestry/graph/history')) {
        return jsonResp({
          success: true,
          data: {
            entries: [
              { id: '1', at: nowIso(10), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#1'], changes: [{ change: 'element-created', node: 'local#1' }] },
              { id: '2', at: nowIso(20), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#2'], changes: [{ change: 'element-created', node: 'local#2' }] },
              { id: '3', at: nowIso(30), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#3'], changes: [{ change: 'element-created', node: 'local#3' }] },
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
            nodes: [
              { tapestryKey: 'local#1', exists: true, name: longUrl, workedOutName: null },
              { tapestryKey: 'local#2', exists: true, name: hexId, workedOutName: null },
              { tapestryKey: 'local#3', exists: true, name: 'Coffee Notes', workedOutName: null },
            ],
          },
        });
      }
      if (url === '/api/tapestry/rules/check-wire') return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      setupData: setupReady(true),
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await env.mount(elem);
    const names = all(env.tree, (n) => hasClass(n, 'brain-lately-name')).map((n) => text(n));
    assert(names.includes(longUrl) && names.includes(hexId) && names.includes('Coffee Notes'), `expected all three names, got ${show(names)}`);
  } finally {
    g.restore();
  }

  const css = fs.readFileSync(UI('pages/brain-home/brain.css'), 'utf8');
  const itemRule = css.match(/\.brain-lately-item\s*\{[^}]*\}/);
  const nameRule = css.match(/\.brain-lately-name\s*\{[^}]*\}/);
  assert(itemRule && /min-width:\s*0/.test(itemRule[0]) && /max-width:\s*100%/.test(itemRule[0]), '.brain-lately-item must set min-width: 0 and max-width: 100%');
  assert(nameRule && /overflow-wrap:\s*anywhere/.test(nameRule[0]) && !/word-break:\s*break-all/.test(nameRule[0]), '.brain-lately-name must use overflow-wrap: anywhere and not word-break: break-all');
  assert(/min-width:\s*0/.test(nameRule[0]) && /max-width:\s*100%/.test(nameRule[0]), '.brain-lately-name must set min-width: 0 and max-width: 100%');
});

// ── r. Copy failure and Advanced save failure show words and revert ────────────────────────────────────────────────

test('r: copy failure shows error with selectable line; failed Advanced save reverts switch and shows error', async () => {
  // 1a. Missing clipboard API
  {
    const g = setupGlobals();
    Object.defineProperty(global, 'navigator', { value: {}, configurable: true, writable: true });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      await env.mount(elem);
      const copyBtn = all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Copy')[0];
      await press(env, copyBtn);
      assert(text(env.tree).includes('Could not copy. Select the line and copy it.'), 'missing clipboard must show copy error');
      assert(all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Copy').length === 1, 'button must stay Copy on failure');
    } finally {
      g.restore();
    }
  }

  // 1b. writeText rejects
  {
    const g = setupGlobals({ clipboardWrite: async () => { throw new Error('denied'); } });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/ConnectPage.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      await env.mount(elem);
      const copyBtn = all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Copy')[0];
      await press(env, copyBtn);
      assert(text(env.tree).includes('Could not copy. Select the line and copy it.'), 'rejected clipboard must show copy error');
    } finally {
      g.restore();
    }
  }

  const css = fs.readFileSync(UI('pages/brain-home/brain.css'), 'utf8');
  const addrRule = css.match(/\.brain-connect-address\s*\{[^}]*\}/);
  assert(addrRule && /user-select:\s*all/.test(addrRule[0]), '.brain-connect-address must be selectable with user-select: all');

  // 2. Advanced save failure reverts switch and localStorage and shows error (both off->on and on->off)
  for (const [label, initialVal, nextVal] of [['off->on', false, true], ['on->off', true, false]]) {
    const storage = makeStorage({ [`tapestry_show_advanced_${OWNER_PK}`]: String(initialVal) });
    const g = setupGlobals({
      storage,
      fetchImpl: async (url, init = {}) => {
        if (url === '/api/user-prefs' && (!init.method || init.method === 'GET')) {
          return jsonResp({ success: true, preferences: { showAdvancedTools: initialVal } });
        }
        if (url === '/api/user-prefs' && init.method === 'PUT') {
          return jsonResp({ success: false, error: 'boom' }, 500);
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const a = mountWithBrain(UI('components/AdvancedToolsSection.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        useRealAdvancedProvider: true,
      });
      await a.env.mount(a.elem);
      const sw = all(a.env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
      assert(sw.props.checked === initialVal, `${label}: unexpected initial switch state`);
      await sw.props.onChange({ target: { checked: nextVal } });
      await a.env.settle();
      const swAfter = all(a.env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
      assert(swAfter.props.checked === initialVal, `${label}: failed PUT must revert switch to ${initialVal}`);
      assert(storage.getItem(`tapestry_show_advanced_${OWNER_PK}`) === String(initialVal), `${label}: failed PUT must revert localStorage to ${initialVal}`);
      assert(text(a.env.tree).includes('Could not save. Try again.'), `${label}: failed PUT must show save error`);
    } finally {
      g.restore();
    }
  }
});

// ── s. Focus ring, single-row top bar, contrast token, sizes & accent button ───────────────────────────────────────

test('s: BrainTopBar carries host title; brain.css sets focus ring, 320px single row, >=4.5:1 grey token, sizes, and accent button', async () => {
  const g = setupGlobals();
  try {
    const { env, elem } = mountWithBrain(UI('components/BrainTopBar.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      showAdvanced: true,
      props: { current: 'home' },
      extraStubs: (h) => ({
        'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null) },
      }),
    });
    await env.mount(elem);
    const hostEl = all(env.tree, (n) => hasClass(n, 'brain-top-bar-host'))[0];
    assert(hostEl && hostEl.props.title === HOST, `host span must carry title=${HOST}`);
  } finally {
    g.restore();
  }

  const css = fs.readFileSync(UI('pages/brain-home/brain.css'), 'utf8');
  // Focus ring scoped to .brain-top-bar
  assert(/\.brain-top-bar\s+\.bs-usermenu-avatar-btn:focus-visible\s*\{[^}]*outline:\s*2px\s+solid\s+var\(--bsp-accent,\s*var\(--accent\)\)/.test(css), 'account button is missing a :focus-visible outline scoped to .brain-top-bar');
  // Single row down to 320px
  const barInner = css.match(/\.brain-top-bar-inner\s*\{[^}]*\}/);
  const hostRule = css.match(/\.brain-top-bar-host\s*\{[^}]*\}/);
  assert(barInner && /flex-wrap:\s*nowrap/.test(barInner[0]), '.brain-top-bar-inner must use flex-wrap: nowrap so the top bar stays on one row');
  assert(hostRule && /overflow:\s*hidden/.test(hostRule[0]) && /text-overflow:\s*ellipsis/.test(hostRule[0]) && /white-space:\s*nowrap/.test(hostRule[0]) && /min-width:\s*0/.test(hostRule[0]), '.brain-top-bar-host must truncate with ellipsis');
  // No --bsp-muted in brain.css; use --bsp-ink-2
  assert(!/--bsp-muted/.test(css), 'brain.css must not use --bsp-muted (4.25:1 in light)');
  assert(/--bsp-ink-2/.test(css), 'brain.css must use --bsp-ink-2 for muted grey text');
  // Sizes and accent button
  assert(/\.brain-top-bar\s*\{[^}]*height:\s*4rem/.test(css), 'top bar must be 4rem (64px) tall');
  assert(/\.brain-main\s*\{[^}]*max-width:\s*38rem/.test(css) && !/max-width:\s*75ch/.test(css), 'column must use max-width: 38rem instead of 75ch');
  assert(/\.brain-heading\s*\{[^}]*font-size:\s*2rem/.test(css), '.brain-heading must be 2rem (32px)');
  assert(/@media\s*\(max-width:\s*699px\)[\s\S]*\.brain-heading\s*\{[^}]*font-size:\s*1\.75rem/.test(css), '.brain-heading must be 1.75rem (28px) below 700px');
  assert(/font-size:\s*1\.375rem/.test(css), 'section headings must be 1.375rem (22px)');
  assert(/\.brain-figure-value\s*\{[^}]*font-size:\s*1\.25rem/.test(css) && /\.brain-figure-value\s*\{[^}]*font-weight:\s*600/.test(css), 'figure value must be 1.25rem (20px) weight 600');
  const actionRule = css.match(/\.brain-action\s*\{[^}]*\}/);
  assert(actionRule && /min-height:\s*2\.75rem/.test(actionRule[0]) && /background:\s*var\(--bsp-accent,\s*var\(--accent\)\)/.test(actionRule[0]) && /color:\s*var\(--bsp-on-accent,\s*var\(--bg\)\)/.test(actionRule[0]), '.brain-action must be 2.75rem tall filled with accent token');
  // Advanced tools card heading on /settings matches sibling .bss-card-header size and weight
  assert(!/\.brain-advanced-tools\s+\.bss-card-header/.test(css), 'brain.css must not override .brain-advanced-tools .bss-card-header size on /settings');
  // BrainHome must not use .brain-error, which collides with an older padded rule in ui/src/styles.css
  const homeSrc = fs.readFileSync(UI('pages/brain-home/BrainHome.jsx'), 'utf8');
  const stylesCss = fs.readFileSync(UI('styles.css'), 'utf8');
  assert(!/brain-error/.test(homeSrc), 'BrainHome.jsx must not use the colliding .brain-error class');
  assert(/brain-read-error/.test(homeSrc) && !/\.brain-read-error\b/.test(stylesCss), 'BrainHome.jsx must use an uncolliding .brain-read-error class absent from styles.css');
});

// ── t. Tab titles & Home h1 Your brain ─────────────────────────────────────────────────────────────────────────────

test('t: Home has h1 Your brain in checking, starting, failed-read, and in-use states; tab titles match each brain page', async () => {
  // Home states with h1 Your brain
  for (const [label, setupData, setupError, wefts, expectedH1] of [
    ['checking', null, null, null, 'Your brain'],
    ['starting', setupBlank({ graph: 'starting' }), null, null, 'Your brain'],
    ['setup-error', null, 'HTTP 500', null, 'Your brain'],
    ['wefts-error', setupReady(true), null, 'fail', 'Your brain'],
    ['in-use', setupReady(true), null, [{ name: 'local', own: true, inGraph: 2 }], 'Your brain'],
    ['new', setupBlank({ mayInstall: true }), null, null, 'Set up your brain'],
    ['empty', setupReady(true), null, [], 'Connect your assistant'],
  ]) {
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          if (wefts === 'fail') return jsonResp({ success: false, error: 'boom' }, 500);
          return jsonResp({ success: true, data: { on: true, wefts: wefts || [] } });
        }
        if (url.startsWith('/api/tapestry/graph/history')) return jsonResp({ success: true, data: { entries: [], cursor: null } });
        if (url === '/api/tapestry/rules/check-wire') return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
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
      const h1s = all(env.tree, (n) => n.type === 'h1');
      assert(h1s.length === 1 && norm(text(h1s[0])) === expectedH1, `Home (${label}): expected single h1 ${show(expectedH1)}, got ${show(h1s.map((h) => norm(text(h))))}`);
      assert(global.document.title === 'Your brain', `Home (${label}): expected document.title 'Your brain', got ${show(global.document.title)}`);
    } finally {
      g.restore();
    }
  }

  // Connect, Advanced, Settings titles on a brain; Settings off a brain unchanged.
  for (const [label, file, onBrain, wantTitle] of [
    ['Connect', 'pages/brain-home/ConnectPage.jsx', true, 'Connect your assistant'],
    ['Advanced', 'pages/brain-home/AdvancedPage.jsx', true, 'Advanced'],
    ['Settings-on', 'pages/BrainstormSettings.jsx', true, 'Settings'],
    ['Settings-off', 'pages/BrainstormSettings.jsx', false, 'Brainstorm Search'],
  ]) {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI(file), {
        user: userOf('owner', OWNER_PK),
        onBrain,
        showAdvanced: false,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null), useHouseProfile: () => null },
          'components/AppearanceControl': { __esModule: true, default: () => h('div', null) },
          'components/AdvancedToolsSection': { __esModule: true, default: () => h('div', null) },
          'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({ success: false }) },
          'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
          'utils/whichAssistant': { __esModule: true, WHICH_ASSISTANT_COPY: { settingsBeforeAsk: '', unreadable: '' } },
        }),
      });
      await env.mount(elem);
      assert(global.document.title === wantTitle, `${label}: expected document.title ${show(wantTitle)}, got ${show(global.document.title)}`);
    } finally {
      g.restore();
    }
  }
});

// ── u. No placement labels, Docker e2e updated, plain prose in docs ────────────────────────────────────────────────

test('u: brainAdvancedLinks drops placement, setup.ui.e2e uses Go to Home and /, and docs use plain sentences', async () => {
  const advSrc = fs.readFileSync(LIB('brainAdvancedLinks.js'), 'utf8');
  assert(!/placement/.test(advSrc), 'brainAdvancedLinks.js must not contain placement field');
  const advMod = requireFresh(LIB('brainAdvancedLinks.js'));
  const wordsMod = requireFresh(LIB('brainHomeWords.js'));
  const groups = advMod.advancedGroupsFor({ pubkey: OWNER_PK, words: wordsMod.WORDS.advancedPage, assistantManagementPath: '/assistants/manage' });
  for (const grp of groups) {
    for (const item of grp.items) {
      assert(!('placement' in item), `link ${item.to} still carries placement`);
    }
  }

  const e2eSrc = fs.readFileSync(path.join(REPO, 'test/fiber/setup.ui.e2e.js'), 'utf8');
  assert(!e2eSrc.includes('Open the Explorer'), 'setup.ui.e2e.js still references Open the Explorer');
  assert(e2eSrc.includes('Go to Home'), 'setup.ui.e2e.js must reference Go to Home');
  assert(/button\('Go to Home'\)\.click\(\)[\s\S]*pathname\s*===\s*'\/'/.test(e2eSrc), 'after clicking Go to Home, setup.ui.e2e.js must wait for /');

  for (const rel of [
    'engineering-team/epics/brain-home.md',
    'engineering-team/stories/brain-home/1-brain-front-page-and-advanced-menu.md',
    'engineering-team/stories/brain-home/1-brain-front-page-and-advanced-menu.test-plan.md',
  ]) {
    const doc = fs.readFileSync(path.join(REPO, rel), 'utf8');
    assert(!/[—–]/.test(doc), `${rel} contains em-dash or en-dash`);
    assert(!/ - /.test(doc), `${rel} contains spaced hyphen as punctuation`);
    assert(!/^\s*-\s+\*\*/m.test(doc), `${rel} has bold lead-in on a bullet`);
    assert(!/\btrivial\b/i.test(doc), `${rel} contains the word trivial`);
  }
});

// ── v. Short Settings when Advanced is off on a brain ──────────────────────────────────────────────────────────────

test('v: Settings shows only Your Profile, Appearance, and Advanced tools when Advanced is off on a brain', async () => {
  const settingsStubs = (h) => ({
    'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
    'components/BrainstormUserMenu': { __esModule: true, default: () => h('span', null), useHouseProfile: () => null },
    'components/AppearanceControl': { __esModule: true, default: () => h('div', { 'data-stub': 'appearance' }) },
    'components/AdvancedToolsSection': { __esModule: true, default: () => h('section', { 'data-stub': 'advanced-tools' }, 'Advanced tools') },
    'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({ success: false }) },
    'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
    'utils/whichAssistant': { __esModule: true, WHICH_ASSISTANT_COPY: { settingsBeforeAsk: '', unreadable: '' } },
  });

  // 1. On a brain, Advanced OFF
  {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('pages/BrainstormSettings.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        showAdvanced: false,
        extraStubs: settingsStubs,
      });
      await env.mount(elem);
      const t = text(env.tree);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brain-top-bar').length === 1, 'short Settings must show BrainTopBar');
      assert(text(all(env.tree, (n) => n.type === 'h1')[0]) === 'Settings', 'short Settings must have h1 Settings');
      for (const keep of ['Your Profile', 'Appearance', 'Advanced tools']) {
        assert(t.includes(keep), `short Settings must include ${keep}`);
      }
      for (const hide of ['Dashboard', 'Personalize your Experience', 'Your pinned tags', 'Your Tapestry Assistant', 'Web of Trust Pipeline', 'Available Trust Metrics', 'Filter & Sort', 'Point of View']) {
        assert(!t.includes(hide), `short Settings must hide ${hide}`);
      }
    } finally {
      g.restore();
    }
  }

  // 2. On a brain, Advanced ON
  {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('pages/BrainstormSettings.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: true,
        showAdvanced: true,
        extraStubs: settingsStubs,
      });
      await env.mount(elem);
      const t = text(env.tree);
      for (const showItem of ['Dashboard', 'Your Profile', 'Appearance', 'Advanced tools', 'Your pinned tags', 'Your Tapestry Assistant', 'Web of Trust Pipeline', 'Point of View']) {
        assert(t.includes(showItem), `full brain Settings must include ${showItem}`);
      }
    } finally {
      g.restore();
    }
  }

  // 3. Off a brain
  {
    const g = setupGlobals();
    try {
      const { env, elem } = mountWithBrain(UI('pages/BrainstormSettings.jsx'), {
        user: userOf('owner', OWNER_PK),
        onBrain: false,
        showAdvanced: false,
        extraStubs: settingsStubs,
      });
      await env.mount(elem);
      const t = text(env.tree);
      assert(all(env.tree, (n) => hasClass(n, 'bss-top-bar')).length === 1, 'non-brain Settings must keep .bss-top-bar');
      assert(!t.includes('Advanced tools'), 'non-brain Settings must omit Advanced tools');
      for (const showItem of ['Dashboard', 'Your Profile', 'Appearance', 'Your pinned tags', 'Your Tapestry Assistant', 'Web of Trust Pipeline', 'Point of View']) {
        assert(t.includes(showItem), `non-brain Settings must keep ${showItem}`);
      }
    } finally {
      g.restore();
    }
  }
});

// ── w. Added lately lists additions only ───────────────────────────────────────────────────────────────────────────

test('w: Added lately lists only additions and omits edits, deletes, links, and exports', async () => {
  const nowIso = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();
  const entries = [
    { id: '1', at: nowIso(10), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#e1', 'local#parent'], changes: [{ change: 'element-created', node: 'local#e1', from: 'local#parent' }] },
    { id: '2', at: nowIso(20), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph update-node', keys: ['local#edit'], changes: [{ change: 'field-changed', node: 'local#edit' }] },
    { id: '3', at: nowIso(30), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph delete-node', keys: ['local#del'], changes: [{ change: 'node-deleted', node: 'local#del' }] },
    { id: '4', at: nowIso(40), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-concept', keys: ['local#c1'], changes: [{ change: 'concept-created', concept: 'local#c1', nodes: ['local#c1', 'local#c1core'] }] },
    { id: '5', at: nowIso(50), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph adopt', keys: ['local#ad1'], changes: [{ change: 'item-adopted', element: 'local#ad1', concept: 'local#parent' }] },
    { id: '6', at: nowIso(60), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add-relationship', keys: ['local#rel1'], changes: [{ change: 'relationship-added', from: 'local#rel1', to: 'local#parent' }] },
    { id: '7', at: nowIso(70), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'export send', keys: ['local#exp1'], changes: [{ change: 'letter-sent', node: 'local#exp1' }] },
    { id: '8', at: nowIso(80), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-set', keys: ['local#s1'], changes: [{ change: 'set-created', node: 'local#s1', from: 'local#parent' }] },
    { id: '9', at: nowIso(90), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'import file', keys: ['local#imp1'], changes: [{ change: 'nodes-added', nodes: ['local#imp1'] }] },
    { id: '10', at: nowIso(100), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#gone', 'local#parent'], changes: [{ change: 'element-created', node: 'local#gone', from: 'local#parent' }] },
    { id: '11', at: nowIso(110), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-atoms', keys: ['local#atom1'], changes: [{ change: 'atom-created', node: 'local#atom1' }] },
    { id: '12', at: nowIso(120), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-atoms', keys: ['local#val1'], changes: [{ change: 'value-node-created', node: 'local#val1' }] },
    { id: '13', at: nowIso(130), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph add-property', keys: ['local#prop1'], changes: [{ change: 'property-added', node: 'local#prop1' }] },
    { id: '14', at: nowIso(140), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-concept', keys: ['local#cgone', 'local#c1core'], changes: [{ change: 'concept-created', concept: 'local#cgone', nodes: ['local#cgone', 'local#c1core'] }] },
  ];
  const nodes = [
    { tapestryKey: 'local#e1', exists: true, name: 'New Element' },
    { tapestryKey: 'local#parent', exists: true, name: 'Parent Set' },
    { tapestryKey: 'local#edit', exists: true, name: 'Edited Thing' },
    { tapestryKey: 'local#del', exists: true, name: 'Deleted Thing' },
    { tapestryKey: 'local#c1', exists: true, name: 'New Concept' },
    { tapestryKey: 'local#ad1', exists: true, name: 'Adopted Item' },
    { tapestryKey: 'local#rel1', exists: true, name: 'Linked Thing' },
    { tapestryKey: 'local#exp1', exists: true, name: 'Exported Thing' },
    { tapestryKey: 'local#s1', exists: true, name: 'New Set' },
    { tapestryKey: 'local#imp1', exists: true, name: 'Imported Thing' },
    { tapestryKey: 'local#gone', exists: false, name: null },
    { tapestryKey: 'local#atom1', exists: true, name: 'Atom Part' },
    { tapestryKey: 'local#val1', exists: true, name: 'Value Part' },
    { tapestryKey: 'local#prop1', exists: true, name: 'Property Part' },
    { tapestryKey: 'local#cgone', exists: false, name: null },
    { tapestryKey: 'local#c1core', exists: true, name: 'Concept Core Part' },
  ];

  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 10 }] } });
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
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await env.mount(elem);
    const names = all(env.tree, (n) => hasClass(n, 'brain-lately-name')).map((n) => text(n));
    assert(show(names) === show(['New Element', 'New Concept', 'Adopted Item', 'New Set']), `expected only whole-thing additions in order, got ${show(names)}`);
    assert(!names.includes('Parent Set'), 'deleted created element must not fall back to parent set name');
    assert(!names.includes('Concept Core Part'), 'deleted created concept must not fall back to internal core part node');
    assert(!names.includes('Atom Part') && !names.includes('Value Part') && !names.includes('Property Part') && !names.includes('Imported Thing'), 'parts and mixed import batches must not appear in Added lately');
  } finally {
    g.restore();
  }

  // Only edits/deletes/links -> Added lately omitted.
  const g2 = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/list-wefts') return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 2 }] } });
      if (url.startsWith('/api/tapestry/graph/history')) {
        return jsonResp({
          success: true,
          data: {
            entries: [
              { id: 'u1', at: nowIso(10), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph update-node', keys: ['local#edit'], changes: [{ change: 'field-changed', node: 'local#edit' }] },
            ],
            cursor: null,
          },
        });
      }
      if (url.startsWith('/api/tapestry/graph/lookup-nodes')) return jsonResp({ success: true, data: { pov: 'everyone', nodes: [{ tapestryKey: 'local#edit', exists: true, name: 'Edited Thing' }] } });
      if (url === '/api/tapestry/rules/check-wire') return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    const { env, elem } = mountWithBrain(UI('pages/brain-home/BrainHome.jsx'), {
      user: userOf('owner', OWNER_PK),
      onBrain: true,
      setupData: setupReady(true),
      extraStubs: (h) => ({
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    await env.mount(elem);
    assert(!text(env.tree).includes('Added lately'), 'Added lately must hide when history holds only edits/deletes/links');
  } finally {
    g2.restore();
  }
});

// ── x. Late firmware does not suppress setup re-read, and opening Home starts a fresh read that supersedes old ones ──

test('x: late firmware still lets Home re-read after setup, and an earlier slow read cannot overwrite a newer opening', async () => {
  // Part 1: firmware arrives after Home draws New; leaving and returning after setup must re-read and draw Empty.
  {
    let setupCalls = 0;
    let phase = 'blank';
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') {
          setupCalls += 1;
          return jsonResp({ success: true, data: phase === 'blank' ? setupBlank({ mayInstall: true, graph: 'blank' }) : setupReady(true) });
        }
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          return jsonResp({ success: true, data: { on: true, wefts: [] } });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      let currentFirmware = null;
      let setFw;
      let setRoute;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: currentFirmware, taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const Bm = env.load(UI('context/BrainModeContext.jsx'));
      const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      function App() {
        const [fw, updateFw] = env.React.useState(null);
        const [onHome, updateRoute] = env.React.useState(true);
        currentFirmware = fw;
        setFw = updateFw;
        setRoute = updateRoute;
        return env.h(Bm.BrainModeProvider, null, onHome ? env.h(Home, null) : env.h('div', null, 'SETUP'));
      }
      await env.mount(env.h(App, null));
      assert(text(env.tree).includes('Your brain is new. Install its two pieces and it is ready to use.'), 'expected initial New state');
      assert(setupCalls === 1, `expected 1 setup-status call on initial load, got ${setupCalls}`);

      // Deliver firmware='v2' late while Home is open; must not trigger a redundant setup-status read or poison next visit.
      setFw('v2');
      await env.settle();
      assert(setupCalls === 1, `late firmware arrival must not re-fetch setup-status (got ${setupCalls} calls)`);

      // Navigate to setup, complete setup, and return to Home without a reload.
      setRoute(false);
      await env.settle();
      phase = 'ready';
      setRoute(true);
      await env.settle();
      assert(setupCalls === 2, `returning to Home after setup must re-read setup-status (got ${setupCalls} calls)`);
      assert(!text(env.tree).includes('Your brain is new. Install its two pieces and it is ready to use.'), 'Home must not stay on stale New after late firmware');
      assert(text(env.tree).includes('Connect your assistant'), `expected Empty state after setup, got ${show(text(env.tree))}`);
    } finally {
      g.restore();
    }
  }

  // Part 2a: opening Home starts a fresh read even if an earlier read is still open; the earlier answer is dropped in both orders (including stale failures).
  for (const [label, resolveOrder, firstAnswer] of [
    ['newer ready finishes before older new', 'B-then-A', jsonResp({ success: true, data: setupBlank({ mayInstall: true, graph: 'blank' }) })],
    ['newer ready finishes before older failure', 'B-then-A', jsonResp({ success: false, error: 'stale failure' }, 500)],
    ['older new finishes before newer ready', 'A-then-B', jsonResp({ success: true, data: setupBlank({ mayInstall: true, graph: 'blank' }) })],
    ['older failure finishes before newer ready', 'A-then-B', jsonResp({ success: false, error: 'stale failure' }, 500)],
  ]) {
    const readA = deferred();
    const readB = deferred();
    let setupCalls = 0;
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') {
          setupCalls += 1;
          return setupCalls === 1 ? readA.promise : readB.promise;
        }
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          return jsonResp({ success: true, data: { on: true, wefts: [] } });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      let setRoute;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const Bm = env.load(UI('context/BrainModeContext.jsx'));
      const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      function App() {
        const [onHome, updateRoute] = env.React.useState(true);
        setRoute = updateRoute;
        return env.h(Bm.BrainModeProvider, null, onHome ? env.h(Home, null) : env.h('div', null, 'SETUP'));
      }
      // Initial mount of provider + Home in the same tick still shares one read.
      await env.mount(env.h(App, null));
      assert(setupCalls === 1, `${label}: initial mount in one tick must share 1 read, got ${setupCalls}`);

      // Leave Home (to setup) while read A is still open, then return to Home.
      setRoute(false);
      await env.settle();
      setRoute(true);
      await env.settle();
      assert(setupCalls === 2, `${label}: returning to Home while an earlier read is open must start a fresh read (got ${setupCalls})`);

      if (resolveOrder === 'B-then-A') {
        readB.resolve(jsonResp({ success: true, data: setupReady(true) }));
        await env.settle();
        assert(text(env.tree).includes('Connect your assistant'), `${label}: newer ready answer must draw Empty`);
        readA.resolve(firstAnswer);
        await env.settle();
        assert(text(env.tree).includes('Connect your assistant'), `${label}: late older answer must not overwrite newer Empty state`);
        assert(!text(env.tree).includes('Set up your brain'), `${label}: late older new answer must not show New`);
        assert(!text(env.tree).includes('Could not read your brain.'), `${label}: late older failure must not overwrite newer Empty state`);
      } else {
        readA.resolve(firstAnswer);
        await env.settle();
        assert(!text(env.tree).includes('Set up your brain'), `${label}: superseded older answer must be dropped before newer read arrives`);
        assert(!text(env.tree).includes('Could not read your brain.'), `${label}: superseded older failure must be dropped before newer read arrives`);
        readB.resolve(jsonResp({ success: true, data: setupReady(true) }));
        await env.settle();
        assert(text(env.tree).includes('Connect your assistant'), `${label}: newer ready answer must draw Empty`);
      }
    } finally {
      g.restore();
    }
  }

  // Part 2b: leaving / while first read is in flight, first read finishes blank while away, returning starts a fresh read.
  {
    const first = deferred();
    let setupCalls = 0;
    const g = setupGlobals({
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') {
          setupCalls += 1;
          if (setupCalls === 1) return first.promise;
          return jsonResp({ success: true, data: setupReady(true) });
        }
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          return jsonResp({ success: true, data: { on: true, wefts: [] } });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      let setRoute;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const Bm = env.load(UI('context/BrainModeContext.jsx'));
      const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      function App() {
        const [onHome, updateRoute] = env.React.useState(true);
        setRoute = updateRoute;
        return env.h(Bm.BrainModeProvider, null, onHome ? env.h(Home, null) : env.h('div', null, 'AWAY'));
      }
      await env.mount(env.h(App, null));
      setRoute(false);
      await env.settle();
      first.resolve(jsonResp({ success: true, data: setupBlank({ mayInstall: true, graph: 'blank' }) }));
      await env.settle();
      setRoute(true);
      await env.settle();
      assert(setupCalls === 2, `returning after the first read completed must start a fresh read (got ${setupCalls})`);
      assert(text(env.tree).includes('Connect your assistant'), 'fresh read returning ready must draw Empty, never stale New');
    } finally {
      g.restore();
    }
  }
});

// ── y. Drawn Home stays on screen and keeps search input intact during late firmware and later reads ───────────────

test('y: once Home has drawn, late firmware and later reads keep the page and search value on screen until the answer differs', async () => {
  let setupCalls = 0;
  let nextSetup = null;
  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === '/api/tapestry/lifecycle/setup-status') {
        setupCalls += 1;
        if (nextSetup) return nextSetup.promise;
        return jsonResp({ success: true, data: setupReady(true) });
      }
      if (url === '/api/tapestry/lifecycle/list-wefts') {
        return jsonResp({ success: true, data: { on: true, wefts: [{ name: 'local', own: true, inGraph: 5 }] } });
      }
      if (url.startsWith('/api/tapestry/graph/history')) {
        return jsonResp({
          success: true,
          data: {
            entries: [{ id: '1', at: new Date().toISOString(), by: { role: 'owner', pubkey: OWNER_PK }, operation: 'graph create-element', keys: ['local#1'], changes: [{ change: 'element-created', node: 'local#1' }] }],
            cursor: null,
          },
        });
      }
      if (url.startsWith('/api/tapestry/graph/lookup-nodes')) {
        return jsonResp({ success: true, data: { pov: 'everyone', nodes: [{ tapestryKey: 'local#1', exists: true, name: 'George Eliot' }] } });
      }
      if (url === '/api/tapestry/rules/check-wire') {
        return jsonResp({ success: true, data: { tight: true, missing: [], brokenEnds: [], rules: [] } });
      }
      return jsonResp({ success: false }, 404);
    },
  });
  try {
    let currentFirmware = null;
    let setFw;
    let triggerRefresh;
    const env = jsxEnv({
      stubs: (h) => ({
        ...standardAliasStubs(),
        'react-router-dom': routerStub(h, [], '/'),
        'context/AuthContext': {
          __esModule: true,
          useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
        },
        'context/ConfigContext': {
          __esModule: true,
          useConfig: () => ({ firmware: currentFirmware, taPubkey: 'aa'.repeat(32) }),
        },
        'context/AdvancedToolsContext': {
          __esModule: true,
          useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
        },
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
      }),
    });
    const Bm = env.load(UI('context/BrainModeContext.jsx'));
    const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
    function Spy() {
      const bm = Bm.useBrainMode();
      triggerRefresh = bm.refreshSetup;
      return env.h(Home, null);
    }
    function App() {
      const [fw, updateFw] = env.React.useState(null);
      currentFirmware = fw;
      setFw = updateFw;
      return env.h(Bm.BrainModeProvider, null, env.h(Spy, null));
    }
    await env.mount(env.h(App, null));
    const searchInput = () => all(env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
    assert(searchInput(), 'expected in-use search input');
    searchInput().props.onChange({ target: { value: 'George' } });
    await env.settle();
    assert(searchInput().props.value === 'George', 'search value should be George');
    assert(setupCalls === 1, `expected 1 setup-status call on initial load, got ${setupCalls}`);

    // Late firmware arrival must not blank Home, drop the search field, or re-fetch setup-status.
    setFw('v2');
    await env.settle();
    assert(setupCalls === 1, `late firmware must not trigger another setup-status read (got ${setupCalls})`);
    assert(!text(env.tree).includes('Looking at your brain…'), 'late firmware must not replace drawn Home with loading line');
    assert(searchInput() && searchInput().props.value === 'George', 'search input and value must stay mounted across late firmware');

    // A later refresh whose answer matches keeps Home and the typed query on screen.
    nextSetup = deferred();
    const p1 = triggerRefresh();
    await env.settle();
    assert(!text(env.tree).includes('Looking at your brain…'), 'in-flight refresh must not blank drawn Home');
    assert(searchInput() && searchInput().props.value === 'George', 'search input must remain while refresh is pending');
    nextSetup.resolve(jsonResp({ success: true, data: setupReady(true) }));
    await p1;
    await env.settle();
    assert(searchInput() && searchInput().props.value === 'George', 'matching refresh must keep search input and value');

    // A later refresh whose answer differs transitions Home to the new state.
    nextSetup = deferred();
    const p2 = triggerRefresh();
    nextSetup.resolve(jsonResp({ success: true, data: setupBlank({ mayInstall: true, graph: 'blank' }) }));
    await p2;
    await env.settle();
    assert(text(env.tree).includes('Set up your brain'), 'refresh with a different answer must update Home');
  } finally {
    g.restore();
  }
});

// ── z. Failed setup read on firmware v2 shows error even when host cache holds 'no' ────────────────────────────────

test('z: failed setup-status read for owner or admin on firmware v2 draws read error regardless of stored no', async () => {
  // 1. firmware='v2' already known when setup-status fails, host cache holds 'no'.
  {
    const storage = makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'no' });
    const g = setupGlobals({
      storage,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') return jsonResp({ success: false, error: 'down' }, 500);
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const { env, elem } = mountWithBrain(UI('pages/brain-home/HomeRoute.jsx'), {
        user: userOf('owner', OWNER_PK),
        authLoading: false,
        firmware: 'v2',
        useRealBrainProvider: true,
        extraStubs: (h) => ({
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      await env.mount(elem);
      assert(text(env.tree).includes('Could not read your brain.'), `owner on v2 with failed read and stored no must see error, got ${show(text(env.tree))}`);
      assert(all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Look again').length === 1, 'error must show Look again button');
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 0, 'owner on v2 with failed read must not fall back to Brainstorm search');
    } finally {
      g.restore();
    }
  }

  // 2. firmware starts null when setup-status fails, then 'v2' arrives late while host cache holds 'no'.
  {
    const storage = makeStorage({ [`tapestry_brain_v2_${HOST}`]: 'no' });
    const g = setupGlobals({
      storage,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') return jsonResp({ success: false, error: 'down' }, 500);
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      let currentFirmware = null;
      let setFw;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: currentFirmware, taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
          'pages/BrainstormSearch': { __esModule: true, default: () => h('div', { 'data-stub': 'brainstorm-search' }, 'BRAINSTORM SEARCH') },
        }),
      });
      const Bm = env.load(UI('context/BrainModeContext.jsx'));
      const HomeRoute = env.load(UI('pages/brain-home/HomeRoute.jsx')).default;
      function App() {
        const [fw, updateFw] = env.React.useState(null);
        currentFirmware = fw;
        setFw = updateFw;
        return env.h(Bm.BrainModeProvider, null, env.h(HomeRoute, null));
      }
      await env.mount(env.h(App, null));
      setFw('v2');
      await env.settle();
      assert(text(env.tree).includes('Could not read your brain.'), `late firmware v2 after failed read must draw error even with stored no, got ${show(text(env.tree))}`);
      assert(all(env.tree, (n) => n.props && n.props['data-stub'] === 'brainstorm-search').length === 0, 'late firmware v2 after failed read must not keep Brainstorm search');
    } finally {
      g.restore();
    }
  }
});

// ── Starting poll keeps looking across repeated identical starting answers and stops on unmount ───────────────────

test('starting state polls repeatedly across identical starting answers until ready, and stops when Home leaves the screen', async () => {
  // 1. Four identical starting answers followed by ready -> at least 5 setup-status reads, ends on Empty.
  {
    let setupCalls = 0;
    const g = setupGlobals({
      setTimeoutImpl: true,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') {
          setupCalls += 1;
          if (setupCalls <= 4) {
            return jsonResp({ success: true, data: setupBlank({ graph: 'starting' }) });
          }
          return jsonResp({ success: true, data: setupReady(true) });
        }
        if (url === '/api/tapestry/lifecycle/list-wefts') {
          return jsonResp({ success: true, data: { on: true, wefts: [] } });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const Bm = env.load(UI('context/BrainModeContext.jsx'));
      const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      await env.mount(env.h(Bm.BrainModeProvider, null, env.h(Home, null)));
      assert(text(env.tree).includes('Your brain is starting. This page looks again by itself.'), 'expected initial starting message');

      const fired = new Set();
      for (let i = 0; i < 10; i++) {
        const next = g.timers.find((t) => !t.cleared && !fired.has(t.id));
        if (!next) break;
        fired.add(next.id);
        await next.fn();
        await env.settle();
      }

      assert(setupCalls >= 5, `Home must keep polling across repeated identical starting answers (expected at least 5 reads, got ${setupCalls})`);
      assert(!text(env.tree).includes('Your brain is starting.'), 'Home must leave the starting message once setup-status reports ready');
      assert(text(env.tree).includes('Connect your assistant'), `Home must show Empty after brain finishes starting, got ${show(text(env.tree))}`);
    } finally {
      g.restore();
    }
  }

  // 2. Unmounting Home during starting clears the scheduled timer and prevents any later read.
  {
    let setupCalls = 0;
    const g = setupGlobals({
      setTimeoutImpl: true,
      fetchImpl: async (url) => {
        if (url === '/api/tapestry/lifecycle/setup-status') {
          setupCalls += 1;
          return jsonResp({ success: true, data: setupBlank({ graph: 'starting' }) });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      let setRoute;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false, login: async () => {}, logout: async () => {} }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false, saveError: false, setShowAdvanced: () => {} }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const Bm = env.load(UI('context/BrainModeContext.jsx'));
      const Home = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      function App() {
        const [onHome, updateRoute] = env.React.useState(true);
        setRoute = updateRoute;
        return env.h(Bm.BrainModeProvider, null, onHome ? env.h(Home, null) : env.h('div', null, 'AWAY'));
      }
      await env.mount(env.h(App, null));
      assert(setupCalls === 1, `expected 1 initial read, got ${setupCalls}`);
      assert(g.timers.length >= 1, 'starting must schedule a poll timer');

      setRoute(false);
      await env.settle();
      assert(g.timers.every((t) => t.cleared), 'unmounting Home during starting must clear every pending poll timer');
      assert(setupCalls === 1, `no follow-up read should run after Home unmounts (got ${setupCalls})`);
    } finally {
      g.restore();
    }
  }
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
