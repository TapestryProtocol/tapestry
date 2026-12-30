'use strict';
/**
 * Four quiet faults on a brain's own pages: Home, Connect, Settings, and Advanced.
 *
 * Story: engineering-team/stories/brain-home/9-four-quiet-faults-on-a-brains-pages.md
 * Plan:  engineering-team/stories/brain-home/9-four-quiet-faults-on-a-brains-pages.test-plan.md
 *
 * Stack-free. Renders real providers and page components through test/helpers/jsxRender.js
 * with fake window, document, localStorage, timers, and fetch.
 */

const fs = require('fs');
const path = require('path');
const { nip19 } = require('nostr-tools');
const { jsxEnv, text, all, press } = require('./helpers/jsxRender');

const REPO = path.resolve(__dirname, '..');
const UI = (p) => path.join(REPO, 'ui/src', p);
const LIB = (p) => path.join(REPO, 'src/lib', p);

const HOST = 'my.brain.example';
const OWNER_PK = '11'.repeat(32);
const ADMIN_PK = '22'.repeat(32);
const GUEST_PK = '44'.repeat(32);
const CUSTOMER_PK = '55'.repeat(32);
const SETUP_URL = '/api/tapestry/lifecycle/setup-status';
const WEFTS_URL = '/api/tapestry/lifecycle/list-wefts';
const ADV_PREFIX = 'tapestry_show_advanced_';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      const s = String(v);
      writes.push({ key: k, value: s });
      map.set(k, s);
    },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
    writes,
    writesFor: (prefix) => writes.filter((w) => w.key.startsWith(prefix)),
    dump: () => Object.fromEntries(map),
  };
}

function throwingMethodsStorage() {
  const boom = () => { throw new Error('SecurityError'); };
  return {
    getItem: boom,
    setItem: boom,
    removeItem: boom,
    clear: boom,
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

function setupReady() {
  return {
    on: true,
    mayInstall: true,
    graph: 'ready',
    firmware: { configured: true, installed: true },
    foundation: { configured: true, installed: true, parts: [] },
    packs: [],
    job: null,
  };
}

function setupStarting() {
  return {
    on: true,
    mayInstall: true,
    graph: 'starting',
    firmware: { configured: true, installed: false },
    foundation: { configured: true, installed: false, parts: [] },
    packs: [],
    job: null,
  };
}

function requireFresh(file) {
  delete require.cache[require.resolve(file)];
  return require(file);
}

function standardAliasStubs() {
  return {
    '@tapestry/brainHomeWords': requireFresh(LIB('brainHomeWords.js')),
    '@tapestry/brainHome': requireFresh(LIB('brainHome.js')),
    '@tapestry/brainAdmins': requireFresh(LIB('brainAdmins.js')),
    '@tapestry/brainAdvancedLinks': requireFresh(LIB('brainAdvancedLinks.js')),
    '@tapestry/explorerAddress': requireFresh(LIB('explorerAddress.js')),
    '@tapestry/explorerWords': requireFresh(LIB('explorerWords.js')),
    '@tapestry/appearance': requireFresh(LIB('appearance.js')),
    '@tapestry/look': requireFresh(LIB('look.js')),
    '@tapestry/threads': requireFresh(LIB('threads.js')),
    'nostr-tools': { __esModule: true, nip19 },
  };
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
  };
}

function setupGlobals({
  storageMode = 'normal',
  storage = makeStorage(),
  host = HOST,
  pathname = '/',
  fetchImpl,
  setTimeoutImpl = false,
} = {}) {
  const keys = ['window', 'document', 'localStorage', 'fetch', 'navigator', 'URLSearchParams', 'setTimeout', 'clearTimeout'];
  const had = Object.fromEntries(keys.map((k) => [k, Object.prototype.hasOwnProperty.call(globalThis, k)]));
  const prev = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));

  const attrs = {};
  const listeners = {};
  const rootEl = {
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
  };
  const doc = {
    title: 'Brainstorm Search',
    cookie: '',
    body: { contains: () => false },
    activeElement: null,
    documentElement: rootEl,
    fonts: {
      check: () => true,
      load: async () => [],
      ready: Promise.resolve(),
    },
    addEventListener(t, fn) { (listeners[t] || (listeners[t] = new Set())).add(fn); },
    removeEventListener(t, fn) { if (listeners[t]) listeners[t].delete(fn); },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  doc.activeElement = doc.body;

  const win = {
    document: doc,
    location: { host, hostname: host, pathname, search: '', hash: '', origin: `https://${host}`, href: `https://${host}${pathname}` },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    scrollBy() {},
    addEventListener() {},
    removeEventListener() {},
    navigator: { clipboard: { writeText: async () => {} } },
    innerWidth: 1280,
    outerWidth: 1280,
  };

  if (storageMode === 'getter') {
    const throwGetter = () => { throw new Error('SecurityError: blocked'); };
    Object.defineProperty(win, 'localStorage', { get: throwGetter, configurable: true });
    Object.defineProperty(globalThis, 'localStorage', { get: throwGetter, configurable: true });
  } else {
    const chosen = storageMode === 'methods' ? throwingMethodsStorage() : storage;
    win.localStorage = chosen;
    Object.defineProperty(globalThis, 'localStorage', { value: chosen, configurable: true, writable: true });
  }

  Object.defineProperty(globalThis, 'window', { value: win, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'fetch', {
    value: fetchImpl || (async (url) => { throw new Error(`Unexpected fetch: ${url}`); }),
    configurable: true,
    writable: true,
  });

  const timers = [];
  if (setTimeoutImpl) {
    Object.defineProperty(globalThis, 'setTimeout', {
      value: (fn, ms, ...args) => {
        const t = { id: timers.length + 1, fn, ms, args, cleared: false, fired: false };
        timers.push(t);
        return t.id;
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'clearTimeout', {
      value: (id) => {
        const t = timers.find((x) => x.id === id);
        if (t) t.cleared = true;
      },
      configurable: true,
      writable: true,
    });
  }

  return {
    storage,
    doc,
    rootEl,
    win,
    timers,
    activeTimers: () => timers.filter((t) => !t.cleared && !t.fired),
    restore() {
      for (const k of keys) {
        if (had[k] && prev[k]) Object.defineProperty(globalThis, k, prev[k]);
        else delete globalThis[k];
      }
    },
  };
}

function defaultBrainFetch(prefsBody = { success: true, preferences: {} }) {
  return async (url, init = {}) => {
    if (url === SETUP_URL) return jsonResp({ success: true, data: setupReady() });
    if (url === WEFTS_URL) return jsonResp({ success: true, data: { on: true, wefts: [] } });
    if (url === '/api/user-prefs' && (!init.method || init.method === 'GET')) return jsonResp(prefsBody);
    if (url === '/api/user-prefs' && init.method === 'PUT') return jsonResp({ success: true, preferences: JSON.parse(init.body || '{}') });
    if (url === '/api/admin/list') return jsonResp({ success: true, admins: [] });
    if (url === '/api/grapevine/preferences') return jsonResp({ success: true, preferences: {} });
    if (url.startsWith('/api/profiles')) return jsonResp({ success: true, profiles: {} });
    if (url.startsWith('/api/strfry/scan')) return jsonResp({ success: true, events: [] });
    if (url.startsWith('/api/relay/external')) return jsonResp({ success: true, events: [] });
    return jsonResp({ success: false }, 404);
  };
}

function mountFullRoot(pageFile, {
  user = userOf('owner', OWNER_PK),
  authLoading = false,
  firmware = 'v2',
  pathname = '/',
  probe = null,
  pageProps = {},
} = {}) {
  const navigated = [];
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
        useConfig: () => ({ firmware, ownerPubkey: OWNER_PK, taPubkey: 'aa'.repeat(32), aRelays: {} }),
      },
      'components/SetupAlert': { __esModule: true, default: () => null },
      'components/TopBarAlert': { __esModule: true, default: () => null },
      'pages/BrainstormSearch': { __esModule: true, default: () => h('div', { 'data-stub': 'brainstorm-search' }, 'BRAINSTORM SEARCH') },
      'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({ success: false }) },
      'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
      'utils/whichAssistant': { __esModule: true, WHICH_ASSISTANT_COPY: { settingsBeforeAsk: '', unreadable: '' } },
    }),
  });
  env.load(UI('skins/skin.js'));
  const { AppearanceProvider } = env.load(UI('context/AppearanceContext.jsx'));
  const { LookProvider } = env.load(UI('context/LookContext.jsx'));
  const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
  const { AdvancedToolsProvider } = env.load(UI('context/AdvancedToolsContext.jsx'));
  const { PovProvider, usePov } = env.load(UI('context/PovContext.jsx'));
  const { TrustProvider, useTrust } = env.load(UI('context/TrustContext.jsx'));
  const Page = env.load(UI(pageFile)).default;

  const children = [env.h(Page, pageProps)];
  if (probe) children.push(env.h(probe({ usePov, useTrust, env }), null));

  const elem = env.h(
    AppearanceProvider, null,
    env.h(
      LookProvider, null,
      env.h(
        BrainModeProvider, null,
        env.h(
          AdvancedToolsProvider, null,
          env.h(
            PovProvider, null,
            env.h(TrustProvider, null, ...children)
          )
        )
      )
    )
  );
  return { env, elem, navigated };
}

// ── Fault 1: blocked storage on all four brain pages ─────────────────────────────────────────────────────────────────

test('QF1: Home, Connect, Settings, and Advanced render their usual content with no errors when storage throws', async () => {
  const pages = [
    ['Home', 'pages/brain-home/HomeRoute.jsx', '/', 'Connect your assistant', {}],
    ['Connect', 'pages/brain-home/ConnectPage.jsx', '/connect', HOST, { notFound: 'NOT FOUND' }],
    ['Settings', 'pages/BrainstormSettings.jsx', '/settings', 'Your Profile', {}],
    ['Advanced', 'pages/brain-home/AdvancedPage.jsx', '/advanced', 'Advanced tools are off. Turn them on in Settings.', { notFound: 'NOT FOUND' }],
  ];

  for (const mode of ['methods', 'getter']) {
    for (const [label, file, pathname, want, pageProps] of pages) {
      const g = setupGlobals({ storageMode: mode, pathname, fetchImpl: defaultBrainFetch() });
      try {
        const { env, elem } = mountFullRoot(file, { pathname, pageProps });
        await env.mount(elem);
        const body = text(env.tree);
        assert(env.errors.length === 0, `${label} (${mode}): uncaught error(s): ${env.errors.map((e) => e.message).join('; ')}`);
        assert(body.includes(want), `${label} (${mode}): expected ${show(want)}, got ${show(body)}`);
        if (label === 'Connect') {
          assert(body.includes('Copy'), `Connect (${mode}): expected Copy button, got ${show(body)}`);
        }
        if (label === 'Settings') {
          assert(body.includes('Appearance'), `Settings (${mode}): expected Appearance card`);
          assert(body.includes('Look'), `Settings (${mode}): expected Look control`);
          assert(body.includes('Advanced tools'), `Settings (${mode}): expected Advanced tools card`);
        }
      } finally {
        g.restore();
      }
    }
  }
});

test('QF2: choices made on Settings hold within the page while storage is blocked', async () => {
  for (const mode of ['methods', 'getter']) {
    const puts = [];
    const baseFetch = defaultBrainFetch();
    const g = setupGlobals({
      storageMode: mode,
      pathname: '/settings',
      fetchImpl: async (url, init = {}) => {
        if (url === '/api/user-prefs' && init.method === 'PUT') {
          puts.push(JSON.parse(init.body || '{}'));
        }
        return baseFetch(url, init);
      },
    });
    try {
      let povApi;
      let trustApi;
      const probe = ({ usePov, useTrust }) => function Probe() {
        povApi = usePov();
        trustApi = useTrust();
        return null;
      };
      const { env, elem } = mountFullRoot('pages/BrainstormSettings.jsx', {
        pathname: '/settings',
        probe,
      });
      await env.mount(elem);
      assert(env.errors.length === 0, `(${mode}) mount errors: ${env.errors.map((e) => e.message).join('; ')}`);

      // Look -> Kilim
      const kilimBtn = all(env.tree, (n) => n.type === 'button' && n.props.role === 'radio' && norm(text(n)) === 'Kilim')[0];
      assert(kilimBtn, `(${mode}) missing Kilim radio button`);
      await press(env, kilimBtn);
      const kilimAfter = all(env.tree, (n) => n.type === 'button' && n.props.role === 'radio' && norm(text(n)) === 'Kilim')[0];
      assert(kilimAfter.props['aria-checked'] === true, `(${mode}) Kilim must be checked after click`);
      assert(g.rootEl.getAttribute('data-skin') === '1', `(${mode}) data-skin must be '1' for Kilim`);

      // Appearance -> Dark
      const isDarkRadio = (n) => n.type === 'button' && n.props.role === 'radio' && text(n).includes('Dark');
      const darkBtn = all(env.tree, isDarkRadio)[0];
      assert(darkBtn, `(${mode}) missing Dark radio button`);
      await press(env, darkBtn);
      const darkAfter = all(env.tree, isDarkRadio)[0];
      assert(darkAfter.props['aria-checked'] === true, `(${mode}) Dark must be checked after click`);
      assert(g.rootEl.getAttribute('data-appearance') === 'dark', `(${mode}) data-appearance must be 'dark'`);

      // Show advanced tools -> ON
      const sw = all(env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
      assert(sw && sw.props.checked === false, `(${mode}) Advanced switch must start off`);
      sw.props.onChange({ target: { checked: true } });
      await env.settle();
      const swAfter = all(env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
      assert(swAfter && swAfter.props.checked === true, `(${mode}) Advanced switch must read back checked`);
      assert(text(env.tree).includes('Web of Trust Pipeline'), `(${mode}) full Settings must show after turning Advanced on`);

      // POV -> user
      assert(povApi && typeof povApi.setSelectedPov === 'function', `(${mode}) missing PovContext API`);
      povApi.setSelectedPov('user');
      await env.settle();
      assert(povApi.selectedPov === 'user', `(${mode}) selectedPov must read back 'user', got ${show(povApi.selectedPov)}`);
      assert(puts.some((p) => p.pov === 'user'), `(${mode}) expected PUT { pov: 'user' }, got ${show(puts)}`);

      // Trust scoring method -> follow-list
      assert(trustApi && typeof trustApi.setScoringMethod === 'function', `(${mode}) missing TrustContext API`);
      trustApi.setScoringMethod('follow-list');
      await env.settle();
      assert(trustApi.scoringMethod === 'follow-list', `(${mode}) scoringMethod must read back 'follow-list', got ${show(trustApi.scoringMethod)}`);

      assert(env.errors.length === 0, `(${mode}) uncaught errors after changes: ${env.errors.map((e) => e.message).join('; ')}`);
    } finally {
      g.restore();
    }
  }
});

// ── Fault 2: visiting with default server answer writes nothing to advanced cache ───────────────────────────────────

test('QF3: a visit that changes nothing writes zero times to tapestry_show_advanced_* for every visitor role', async () => {
  const roles = [
    ['signed out', null],
    ['guest', userOf('guest', GUEST_PK)],
    ['customer', userOf('customer', CUSTOMER_PK)],
    ['admin', userOf('admin', ADMIN_PK)],
    ['owner', userOf('owner', OWNER_PK)],
  ];
  const answers = [
    ['empty prefs', { success: true, preferences: {} }],
    ['explicit false', { success: true, preferences: { showAdvancedTools: false } }],
  ];

  for (const [roleLabel, user] of roles) {
    for (const [ansLabel, prefsBody] of answers) {
      const storage = makeStorage();
      const g = setupGlobals({ storage, fetchImpl: defaultBrainFetch(prefsBody) });
      try {
        const env = jsxEnv({
          stubs: (h) => ({
            ...standardAliasStubs(),
            'react-router-dom': routerStub(h, [], '/'),
            'context/AuthContext': {
              __esModule: true,
              useAuth: () => ({ user, loading: false, login: async () => {}, logout: async () => {} }),
            },
            'context/ConfigContext': {
              __esModule: true,
              useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
            },
            'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
            'pages/BrainstormSearch': { __esModule: true, default: () => h('div', null, 'SEARCH') },
          }),
        });
        const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
        const { AdvancedToolsProvider } = env.load(UI('context/AdvancedToolsContext.jsx'));
        const HomeRoute = env.load(UI('pages/brain-home/HomeRoute.jsx')).default;
        await env.mount(env.h(BrainModeProvider, null, env.h(AdvancedToolsProvider, null, env.h(HomeRoute, null))));
        const advWrites = storage.writesFor(ADV_PREFIX);
        assert(env.errors.length === 0, `${roleLabel} (${ansLabel}): errors ${env.errors.map((e) => e.message).join('; ')}`);
        assert(advWrites.length === 0, `${roleLabel} (${ansLabel}): expected 0 writes to ${ADV_PREFIX}*, got ${show(advWrites)}`);
        if (user) {
          assert(storage.getItem(ADV_PREFIX + user.pubkey) === null, `${roleLabel} (${ansLabel}): key must stay absent`);
        }
      } finally {
        g.restore();
      }
    }
  }

  // Reading a missing value returns the default and writes nothing.
  const storage = makeStorage();
  const lib = requireFresh(LIB('brainHome.js'));
  assert(lib.readAdvancedCache(storage, OWNER_PK) === false, 'missing advanced cache must read false');
  assert(storage.writesFor(ADV_PREFIX).length === 0, 'readAdvancedCache must write nothing');
});

test('QF4: toggling Advanced writes once per change, and server sync writes only when stored value differs', async () => {
  // Part 1: empty storage + default server answer -> 0 writes on mount, 1 write on toggle ON, 1 write on toggle OFF.
  {
    const storage = makeStorage();
    const g = setupGlobals({ storage, fetchImpl: defaultBrainFetch({ success: true, preferences: {} }) });
    try {
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
          },
        }),
      });
      const { AdvancedToolsProvider } = env.load(UI('context/AdvancedToolsContext.jsx'));
      const AdvancedToolsSection = env.load(UI('components/AdvancedToolsSection.jsx')).default;
      await env.mount(env.h(AdvancedToolsProvider, null, env.h(AdvancedToolsSection, null)));
      assert(storage.writesFor(ADV_PREFIX).length === 0, `expected 0 writes on mount, got ${show(storage.writesFor(ADV_PREFIX))}`);

      const sw1 = all(env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
      sw1.props.onChange({ target: { checked: true } });
      await env.settle();
      const afterOn = storage.writesFor(ADV_PREFIX);
      assert(afterOn.length === 1 && afterOn[0].value === 'true', `expected 1 write 'true' after toggle ON, got ${show(afterOn)}`);

      const sw2 = all(env.tree, (n) => n.type === 'input' && n.props.role === 'switch')[0];
      sw2.props.onChange({ target: { checked: false } });
      await env.settle();
      const afterOff = storage.writesFor(ADV_PREFIX);
      assert(afterOff.length === 2 && afterOff[1].value === 'false', `expected 1 more write 'false' after toggle OFF, got ${show(afterOff)}`);
    } finally {
      g.restore();
    }
  }

  // Part 2: server answer vs stored value matrix through AdvancedToolsProvider.
  const cases = [
    ['empty + server true', {}, { showAdvancedTools: true }, 1, 'true'],
    ['stored true + server false', { [ADV_PREFIX + OWNER_PK]: 'true' }, { showAdvancedTools: false }, 1, 'false'],
    ['stored true + server empty', { [ADV_PREFIX + OWNER_PK]: 'true' }, {}, 1, 'false'],
    ['stored true + server true', { [ADV_PREFIX + OWNER_PK]: 'true' }, { showAdvancedTools: true }, 0, 'true'],
    ['stored false + server false', { [ADV_PREFIX + OWNER_PK]: 'false' }, { showAdvancedTools: false }, 0, 'false'],
  ];
  for (const [label, initial, prefs, wantWrites, wantVal] of cases) {
    const storage = makeStorage(initial);
    const g = setupGlobals({ storage, fetchImpl: defaultBrainFetch({ success: true, preferences: prefs }) });
    try {
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
          },
        }),
      });
      const { AdvancedToolsProvider } = env.load(UI('context/AdvancedToolsContext.jsx'));
      await env.mount(env.h(AdvancedToolsProvider, null, env.h('div', null, 'OK')));
      const advWrites = storage.writesFor(ADV_PREFIX);
      assert(advWrites.length === wantWrites, `${label}: expected ${wantWrites} writes, got ${show(advWrites)}`);
      assert(storage.getItem(ADV_PREFIX + OWNER_PK) === wantVal, `${label}: expected stored ${show(wantVal)}, got ${show(storage.getItem(ADV_PREFIX + OWNER_PK))}`);
    } finally {
      g.restore();
    }
  }

  // Part 3: direct pure helper check for syncAdvancedCache.
  const lib = requireFresh(LIB('brainHome.js'));
  assert(typeof lib.syncAdvancedCache === 'function', 'src/lib/brainHome.js must export syncAdvancedCache');
  const s = makeStorage();
  assert(lib.syncAdvancedCache(s, OWNER_PK, false) === false && s.writesFor(ADV_PREFIX).length === 0, 'syncAdvancedCache(false) on empty must not write');
  assert(lib.syncAdvancedCache(s, OWNER_PK, true) === true && s.writesFor(ADV_PREFIX).length === 1, 'syncAdvancedCache(true) on empty must write once');
  assert(lib.syncAdvancedCache(s, OWNER_PK, true) === false && s.writesFor(ADV_PREFIX).length === 1, 'syncAdvancedCache(true) matching must not write');
  assert(lib.syncAdvancedCache(s, OWNER_PK, false) === true && s.writesFor(ADV_PREFIX).length === 2, 'syncAdvancedCache(false) differing must write once');
});

// ── Fault 3: "Look again" sends one read while a read is out ────────────────────────────────────────────────────────

test('QF5: pressing Look again five times while setup-status is out sends exactly one read, then one more after settle', async () => {
  let setupCalls = 0;
  let handler = async () => jsonResp({ success: false, error: 'down' }, 500);
  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === SETUP_URL) {
        setupCalls += 1;
        return handler();
      }
      if (url === WEFTS_URL) return jsonResp({ success: true, data: { on: true, wefts: [] } });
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
          useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
        },
        'context/ConfigContext': {
          __esModule: true,
          useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
        },
        'context/AdvancedToolsContext': {
          __esModule: true,
          useAdvancedTools: () => ({ showAdvanced: false, loading: false }),
        },
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        'pages/BrainstormSearch': { __esModule: true, default: () => h('div', null, 'SEARCH') },
      }),
    });
    const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
    const HomeRoute = env.load(UI('pages/brain-home/HomeRoute.jsx')).default;
    await env.mount(env.h(BrainModeProvider, null, env.h(HomeRoute, null)));

    const findBtn = () => all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Look again')[0];
    const btn = findBtn();
    assert(btn, 'expected Look again button after setup-status 500');
    assert(btn.props.type === 'button' && btn.props.className === 'brain-action', `button markup changed: ${show(btn.props)}`);
    assert(!btn.props.disabled && !btn.props['aria-disabled'], 'button must not gain disabled or aria-disabled');

    const slow1 = deferred();
    setupCalls = 0;
    handler = () => slow1.promise;

    for (let i = 0; i < 5; i++) {
      await press(env, findBtn());
    }
    assert(setupCalls === 1, `expected 1 setup-status request across 5 presses, got ${setupCalls}`);

    const btnDuring = findBtn();
    assert(btnDuring && btnDuring.props.type === 'button' && btnDuring.props.className === 'brain-action' && !btnDuring.props.disabled && !btnDuring.props['aria-disabled'], 'button markup must stay unchanged while waiting');

    slow1.resolve(jsonResp({ success: false, error: 'still down' }, 500));
    await env.settle();

    const slow2 = deferred();
    handler = () => slow2.promise;
    await press(env, findBtn());
    assert(setupCalls === 2, `expected 1 more setup-status request after settle (total 2), got ${setupCalls}`);

    slow2.resolve(jsonResp({ success: true, data: setupReady() }));
    await env.settle();
    assert(text(env.tree).includes('Connect your assistant'), `expected Empty after recovery, got ${show(text(env.tree))}`);
    assert(env.errors.length === 0, `uncaught errors: ${env.errors.map((e) => e.message).join('; ')}`);
  } finally {
    g.restore();
  }
});

test('QF6: pressing Look again five times after a content failure sends one read of each kind, then one more after all settle', async () => {
  let setupCalls = 0;
  let weftsCalls = 0;
  let setupHandler = async () => jsonResp({ success: true, data: setupReady() });
  let weftsHandler = async () => jsonResp({ success: false, error: 'boom' }, 500);
  const g = setupGlobals({
    fetchImpl: async (url) => {
      if (url === SETUP_URL) {
        setupCalls += 1;
        return setupHandler();
      }
      if (url === WEFTS_URL) {
        weftsCalls += 1;
        return weftsHandler();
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
          useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
        },
        'context/ConfigContext': {
          __esModule: true,
          useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
        },
        'context/AdvancedToolsContext': {
          __esModule: true,
          useAdvancedTools: () => ({ showAdvanced: false, loading: false }),
        },
        'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        'pages/BrainstormSearch': { __esModule: true, default: () => h('div', null, 'SEARCH') },
      }),
    });
    const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
    const HomeRoute = env.load(UI('pages/brain-home/HomeRoute.jsx')).default;
    await env.mount(env.h(BrainModeProvider, null, env.h(HomeRoute, null)));

    const findBtn = () => all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Look again')[0];
    const again = findBtn();
    assert(again, 'expected Look again button after list-wefts 500');

    const s1 = deferred();
    const w1 = deferred();
    setupCalls = 0;
    weftsCalls = 0;
    setupHandler = () => s1.promise;
    weftsHandler = () => w1.promise;

    for (let i = 0; i < 5; i++) {
      again.props.onClick({ preventDefault() {}, stopPropagation() {}, target: {} });
      await Promise.resolve();
    }
    await env.settle();
    assert(setupCalls === 1, `expected 1 setup-status call across 5 rapid presses, got ${setupCalls}`);
    assert(weftsCalls === 1, `expected 1 list-wefts call across 5 rapid presses, got ${weftsCalls}`);

    // list-wefts fails first while setup-status is still out: pressing Look again must still wait.
    w1.resolve(jsonResp({ success: false, error: 'still boom' }, 500));
    await env.settle();
    const againMid = findBtn();
    assert(againMid, 'expected Look again button while setup-status is still pending');
    await press(env, againMid);
    assert(setupCalls === 1, `must not start second setup-status while first is pending, got ${setupCalls}`);
    assert(weftsCalls === 1, `must not start second list-wefts while setup-status is pending, got ${weftsCalls}`);

    // Both settle now; next press sends exactly one more of each.
    s1.resolve(jsonResp({ success: true, data: setupReady() }));
    await env.settle();

    const s2 = deferred();
    const w2 = deferred();
    setupHandler = () => s2.promise;
    weftsHandler = () => w2.promise;
    await press(env, findBtn());
    assert(setupCalls === 2, `expected 2nd setup-status call after settle, got ${setupCalls}`);
    assert(weftsCalls === 2, `expected 2nd list-wefts call after settle, got ${weftsCalls}`);

    s2.resolve(jsonResp({ success: true, data: setupReady() }));
    w2.resolve(jsonResp({ success: true, data: { on: true, wefts: [] } }));
    await env.settle();
    assert(text(env.tree).includes('Connect your assistant'), `expected Empty after recovery, got ${show(text(env.tree))}`);
    assert(env.errors.length === 0, `uncaught errors: ${env.errors.map((e) => e.message).join('; ')}`);
  } finally {
    g.restore();
  }
});

// ── Fault 4: starting wait when a poll read never answers, and cleanup on leaving Home ──────────────────────────────

test('QF7: while starting, a poll read that never answers ends at 10s with the failed state and Look again', async () => {
  const cases = [
    ['honours AbortSignal', 'abort', 'v2', 'normal'],
    ['ignores AbortSignal', 'ignore-fetch', 'v2', 'normal'],
    ['body json() hangs', 'hang-json', 'v2', 'normal'],
    ['blocked storage and firmware null', 'abort', null, 'getter'],
  ];

  for (const [label, hangMode, firmware, storageMode] of cases) {
    let setupCalls = 0;
    let pollSignal = null;
    const g = setupGlobals({
      storageMode,
      setTimeoutImpl: true,
      fetchImpl: (url, init = {}) => {
        if (url !== SETUP_URL) return Promise.resolve(jsonResp({ success: false }, 404));
        setupCalls += 1;
        if (setupCalls <= 2) return Promise.resolve(jsonResp({ success: true, data: setupStarting() }));
        pollSignal = init.signal || null;
        if (hangMode === 'abort') {
          return new Promise((_, reject) => {
            if (init.signal) init.signal.addEventListener('abort', () => reject(new Error('aborted')));
          });
        }
        if (hangMode === 'ignore-fetch') {
          return new Promise(() => {});
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => new Promise(() => {}),
        });
      },
    });
    try {
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware, taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
          'pages/BrainstormSearch': { __esModule: true, default: () => h('div', null, 'SEARCH') },
        }),
      });
      const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
      const HomeRoute = env.load(UI('pages/brain-home/HomeRoute.jsx')).default;
      await env.mount(env.h(BrainModeProvider, null, env.h(HomeRoute, null)));
      assert(text(env.tree).includes('Your brain is starting. This page looks again by itself.'), `${label}: expected starting message`);

      const pollTimer = g.activeTimers().find((t) => t.ms === 3000);
      assert(pollTimer, `${label}: expected 3000 ms poll timer`);
      pollTimer.fired = true;
      pollTimer.fn();
      await env.settle();
      assert(setupCalls === 3 && pollSignal, `${label}: expected poll #3 with AbortSignal`);

      const limitTimer = g.activeTimers().find((t) => t.ms === 10000);
      assert(limitTimer, `${label}: expected 10000 ms limit timer`);
      limitTimer.fired = true;
      limitTimer.fn();
      await env.settle();

      assert(pollSignal.aborted === true, `${label}: poll AbortSignal must be aborted at limit`);
      assert(!text(env.tree).includes('Your brain is starting.'), `${label}: must leave starting state`);
      assert(text(env.tree).includes('Could not read your brain.'), `${label}: expected failed-read sentence, got ${show(text(env.tree))}`);
      assert(all(env.tree, (n) => n.type === 'button' && norm(text(n)) === 'Look again').length === 1, `${label}: expected Look again button`);
      assert(g.activeTimers().length === 0, `${label}: expected zero active timers after limit, got ${show(g.activeTimers().map((t) => t.ms))}`);
      assert(env.errors.length === 0, `${label}: uncaught errors: ${env.errors.map((e) => e.message).join('; ')}`);
    } finally {
      g.restore();
    }
  }
});

test('QF8: leaving Home during starting clears timers, aborts any in-flight poll without clobbering context, and provider unmount aborts active reads', async () => {
  // Sub-case A: leave while 3000 ms poll timer is waiting.
  {
    let setupCalls = 0;
    const g = setupGlobals({
      setTimeoutImpl: true,
      fetchImpl: async (url) => {
        if (url === SETUP_URL) {
          setupCalls += 1;
          return jsonResp({ success: true, data: setupStarting() });
        }
        return jsonResp({ success: false }, 404);
      },
    });
    try {
      let setOnHome;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
      const BrainHome = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      function App() {
        const [onHome, update] = env.React.useState(true);
        setOnHome = update;
        return env.h(BrainModeProvider, null, onHome ? env.h(BrainHome, null) : env.h('div', null, 'AWAY'));
      }
      await env.mount(env.h(App, null));
      assert(g.activeTimers().some((t) => t.ms === 3000), 'sub-case A: expected 3000 ms poll timer');
      setOnHome(false);
      await env.settle();
      assert(g.activeTimers().length === 0, `sub-case A: expected no active timers after unmount, got ${show(g.activeTimers().map((t) => t.ms))}`);
      assert(setupCalls === 1, `sub-case A: expected 1 read total, got ${setupCalls}`);
    } finally {
      g.restore();
    }
  }

  // Sub-case B: leave AFTER 3000 ms poll timer fired, while poll #2 is in flight with 10000 ms limit timer active.
  {
    let setupCalls = 0;
    let pollSignal = null;
    let ctxSnapshot = null;
    const g = setupGlobals({
      setTimeoutImpl: true,
      fetchImpl: (url, init = {}) => {
        if (url !== SETUP_URL) return Promise.resolve(jsonResp({ success: false }, 404));
        setupCalls += 1;
        if (setupCalls === 1) return Promise.resolve(jsonResp({ success: true, data: setupStarting() }));
        pollSignal = init.signal || null;
        return new Promise((_, reject) => {
          if (init.signal) init.signal.addEventListener('abort', () => reject(new Error('aborted')));
        });
      },
    });
    try {
      let setOnHome;
      const env = jsxEnv({
        stubs: (h) => ({
          ...standardAliasStubs(),
          'react-router-dom': routerStub(h, [], '/'),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
          'context/AdvancedToolsContext': {
            __esModule: true,
            useAdvancedTools: () => ({ showAdvanced: false, loading: false }),
          },
          'components/BrainTopBar': { __esModule: true, default: () => h('header', null) },
        }),
      });
      const { BrainModeProvider, useBrainMode } = env.load(UI('context/BrainModeContext.jsx'));
      const BrainHome = env.load(UI('pages/brain-home/BrainHome.jsx')).default;
      function Away() {
        ctxSnapshot = useBrainMode();
        return env.h('div', null, 'AWAY');
      }
      function App() {
        const [onHome, update] = env.React.useState(true);
        setOnHome = update;
        return env.h(BrainModeProvider, null, onHome ? env.h(BrainHome, null) : env.h(Away, null));
      }
      await env.mount(env.h(App, null));
      const pollTimer = g.activeTimers().find((t) => t.ms === 3000);
      assert(pollTimer, 'sub-case B: expected 3000 ms poll timer');
      pollTimer.fired = true;
      pollTimer.fn();
      await env.settle();
      assert(setupCalls === 2 && pollSignal, 'sub-case B: expected in-flight poll #2');
      assert(g.activeTimers().some((t) => t.ms === 10000), 'sub-case B: expected 10000 ms limit timer');

      setOnHome(false);
      await env.settle();
      assert(pollSignal.aborted === true, 'sub-case B: leaving Home must abort in-flight starting poll');
      assert(g.activeTimers().length === 0, `sub-case B: leaving Home must clear all timers, left ${show(g.activeTimers().map((t) => t.ms))}`);
      assert(ctxSnapshot && ctxSnapshot.setupError === null, `sub-case B: aborting starting poll must not clobber context with error, got ${show(ctxSnapshot && ctxSnapshot.setupError)}`);
    } finally {
      g.restore();
    }
  }

  // Sub-case C: unmount BrainModeProvider while initial setup-status read is in flight.
  {
    let initialSignal = null;
    const g = setupGlobals({
      setTimeoutImpl: true,
      fetchImpl: (url, init = {}) => {
        if (url === SETUP_URL) {
          initialSignal = init.signal || null;
          return new Promise((_, reject) => {
            if (init.signal) init.signal.addEventListener('abort', () => reject(new Error('aborted')));
          });
        }
        return Promise.resolve(jsonResp({ success: false }, 404));
      },
    });
    try {
      let setMounted;
      const env = jsxEnv({
        stubs: () => ({
          ...standardAliasStubs(),
          'context/AuthContext': {
            __esModule: true,
            useAuth: () => ({ user: userOf('owner', OWNER_PK), loading: false }),
          },
          'context/ConfigContext': {
            __esModule: true,
            useConfig: () => ({ firmware: 'v2', taPubkey: 'aa'.repeat(32) }),
          },
        }),
      });
      const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
      function App() {
        const [mounted, update] = env.React.useState(true);
        setMounted = update;
        return mounted ? env.h(BrainModeProvider, null, env.h('div', null, 'ON')) : env.h('div', null, 'OFF');
      }
      await env.mount(env.h(App, null));
      assert(initialSignal && g.activeTimers().some((t) => t.ms === 10000), 'sub-case C: expected initial read with 10000 ms limit timer');
      setMounted(false);
      await env.settle();
      assert(initialSignal.aborted === true, 'sub-case C: provider unmount must abort active read');
      assert(g.activeTimers().length === 0, `sub-case C: provider unmount must clear limit timer, left ${show(g.activeTimers().map((t) => t.ms))}`);
    } finally {
      g.restore();
    }
  }
});

// ── Source-level guards ─────────────────────────────────────────────────────────────────────────────────────────────

test('QF9: PovContext has no direct localStorage call and BrainHome keeps both Look again buttons unchanged', () => {
  const povSrc = fs.readFileSync(UI('context/PovContext.jsx'), 'utf8');
  assert(!/\blocalStorage\.(getItem|setItem|removeItem|clear)\s*\(/.test(povSrc), 'PovContext.jsx must not call localStorage.* directly outside guarded helpers');

  const homeSrc = fs.readFileSync(UI('pages/brain-home/BrainHome.jsx'), 'utf8');
  const btnMatches = homeSrc.match(/<button type="button" className="brain-action" onClick=\{retryAll\}>\{WORDS\.lookAgain\}<\/button>/g) || [];
  assert(btnMatches.length === 2, `BrainHome.jsx must keep both Look again buttons unchanged, found ${btnMatches.length}`);
});

async function run() {
  console.log('\nbrain-home #9: four quiet faults on a brain\'s pages');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}\n        ${e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`\nbrain-pages-quiet-faults: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
