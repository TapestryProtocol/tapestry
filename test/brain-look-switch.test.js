'use strict';
/**
 * brain-home #4: choice of look inside a brain (Linen or Kilim).
 *
 * Story: engineering-team/stories/brain-home/4-choice-of-look-inside-a-brain.md
 * ADR:   engineering-team/decisions/brain-home/0002-look-choice-and-logo-ground.md
 * Plan:  engineering-team/stories/brain-home/4-choice-of-look-inside-a-brain.test-plan.md (LS1-LS13)
 *
 * Stack-free. Runs the pure look module directly and mounts React components through test/helpers/jsxRender.js with
 * stand-in window, document, localStorage, and document.fonts. Visual appearance cannot be judged without a browser.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const LOOK_LIB = path.join(ROOT, 'src/lib/look.js');
const SKIN = UI('skins/skin.js');
const HOST = 'my.brain.example';
const BRAIN_KEY = `tapestry_brain_v2_${HOST}`;
const LOOK_KEY = 'tapestry_look';
const PK = '11'.repeat(32);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const hasClass = (n, c) => String((n && n.props && n.props.className) || '').split(/\s+/).includes(c);

function filesUnder(rel, keep, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    const at = `${rel}/${e.name}`;
    if (e.isDirectory()) filesUnder(at, keep, out);
    else if (keep.test(e.name)) out.push(at);
  }
  return out;
}

function loadLookLib() {
  assert(fs.existsSync(LOOK_LIB), 'src/lib/look.js does not exist');
  delete require.cache[require.resolve(LOOK_LIB)];
  return require(LOOK_LIB);
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    dump: () => Object.fromEntries(map),
    _map: map,
  };
}

function throwingStorage() {
  return {
    getItem() { throw new Error('SecurityError: storage denied'); },
    setItem() { throw new Error('QuotaExceededError'); },
    removeItem() { throw new Error('SecurityError: storage denied'); },
  };
}

async function inBrowser({
  pathname = '/',
  kept = null,
  storedLook = null,
  storage = null,
  cookie = '',
  cookieThrows = false,
  fonts = null,
  scrollByImpl = null,
} = {}, fn) {
  const names = ['window', 'document', 'fetch'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const initial = {};
  if (kept !== null) initial[BRAIN_KEY] = kept;
  if (storedLook !== null) initial[LOOK_KEY] = storedLook;
  const store = memoryStorage(initial);
  const root = {
    skin: null,
    log: [],
    setAttribute(n, v) { root.log.push(['set', n, v]); if (n === 'data-skin') root.skin = v; },
    removeAttribute(n) { root.log.push(['remove', n, null]); if (n === 'data-skin') root.skin = null; },
    getAttribute(n) { return n === 'data-skin' ? root.skin : null; },
  };
  let scrollY = 0;
  const scrollCalls = [];
  const win = {
    location: { host: HOST, hostname: HOST, pathname, search: '', hash: '', origin: `https://${HOST}`, replace() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
    scrollBy(x, y) {
      scrollCalls.push([x, y]);
      if (scrollByImpl) scrollByImpl(x, y);
      else scrollY += Number(y) || 0;
    },
    get scrollY() { return scrollY; },
    set scrollY(v) { scrollY = v; },
  };
  Object.defineProperty(win, 'localStorage', {
    configurable: true,
    get() {
      if (storage === 'blocked') throw new Error('SecurityError: blocked');
      return store;
    },
  });
  let cookieValue = cookie;
  let cookieWrites = 0;
  const doc = {
    title: 'Brainstorm Search',
    documentElement: root,
    body: { contains: () => false },
    activeElement: null,
    addEventListener() {},
    removeEventListener() {},
  };
  if (fonts) doc.fonts = fonts;
  Object.defineProperty(doc, 'cookie', {
    configurable: true,
    get() {
      if (cookieThrows) throw new Error('SecurityError: cookies blocked');
      return cookieValue;
    },
    set(v) {
      cookieWrites += 1;
      cookieValue = v;
    },
  });
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('window', win);
  put('document', doc);
  put('fetch', async () => ({ ok: false, status: 404, json: async () => ({ success: false }) }));
  try {
    return await fn({
      root,
      win,
      doc,
      store,
      scrollCalls,
      getCookieWrites: () => cookieWrites,
      getScrollY: () => scrollY,
      setScrollY: (v) => { scrollY = v; },
    });
  } finally {
    for (const k of names) {
      if (before[k]) Object.defineProperty(globalThis, k, before[k]);
      else delete globalThis[k];
    }
  }
}

const person = (role) => (role ? { pubkey: PK, classification: role, profile: { name: 'Ann' } } : null);

function baseEnv({ onBrain = false, showAdvanced = false, dark = false, auth = {}, onCommit = null, more = () => ({}) } = {}) {
  return jsxEnv({
    onCommit,
    stubs: (h) => ({
      'react-router-dom': {
        __esModule: true,
        Link: ({ to, children, ...rest }) => h('a', { ...rest, href: to }, children),
        useNavigate: () => () => {},
        useLocation: () => ({ pathname: '/' }),
      },
      'context/AuthContext': {
        __esModule: true,
        useAuth: () => ({ login: async () => {}, logout: async () => {}, loading: false, user: null, ...auth }),
      },
      'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware: null, aRelays: [] }) },
      'context/PovContext': { __esModule: true, usePov: () => ({ pov: 'nosfabrica', selectedPov: 'nosfabrica', setPov() {}, setSelectedPov() {} }) },
      'context/AppearanceContext': { __esModule: true, useAppearance: () => ({ choice: 'system', resolved: dark ? 'dark' : 'light', setChoice() {} }) },
      'context/BrainModeContext': {
        __esModule: true,
        useSearchHref: () => '/',
        useBrainMode: () => ({ onBrain, checking: false, cachedYes: false, settled: true, setupData: null, setupError: null, refreshSetup: async () => ({}) }),
      },
      'context/AdvancedToolsContext': {
        __esModule: true,
        useAdvancedTools: () => ({ showAdvanced, loading: false, saveError: false, setShowAdvanced() {} }),
      },
      'components/BrainstormUserMenu': {
        __esModule: true,
        useHouseProfile: () => null,
        default: (props) => h('div', { className: 'bs-usermenu' }, h('button', { type: 'button', 'aria-label': props.buttonLabel || 'Account menu' })),
      },
      ...more(h),
    }),
  });
}

function keyEvent(key, mods = {}) {
  let prevented = false;
  return {
    key,
    altKey: Boolean(mods.altKey),
    ctrlKey: Boolean(mods.ctrlKey),
    metaKey: Boolean(mods.metaKey),
    shiftKey: Boolean(mods.shiftKey),
    preventDefault() { prevented = true; },
    get prevented() { return prevented; },
  };
}

function noErrors(env) {
  assert(env.errors.length === 0, `rendering raised errors: ${env.errors.map((e) => e.message).join('; ')}`);
}

// ── LS1: pure module & Vite alias ──────────────────────────────────────────────────────────────────────────────────

test('LS1: src/lib/look.js is a pure CJS module with no DOM or requires, and ui/vite.config.js aliases @tapestry/look', () => {
  const L = loadLookLib();
  const src = read('src/lib/look.js');
  assert(!/\brequire\s*\(/.test(src), 'src/lib/look.js must have zero require() calls');
  assert(!/\b(window|document|localStorage)\b/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), 'src/lib/look.js must contain no DOM references');
  assert(L.STORAGE_KEY === 'tapestry_look', `STORAGE_KEY got ${show(L.STORAGE_KEY)}`);
  assert(L.COOKIE_NAME === 'tapestry_look', `COOKIE_NAME got ${show(L.COOKIE_NAME)}`);
  assert(show(L.CHOICES) === show(['linen', 'kilim']), `CHOICES got ${show(L.CHOICES)}`);
  assert(L.DEFAULT_CHOICE === 'linen', `DEFAULT_CHOICE got ${show(L.DEFAULT_CHOICE)}`);
  assert(L.SKINS && L.SKINS.linen === '2' && L.SKINS.kilim === '1', `SKINS got ${show(L.SKINS)}`);
  assert(L.FONT_SPECS && typeof L.FONT_SPECS.linen === 'string' && typeof L.FONT_SPECS.kilim === 'string', `FONT_SPECS missing: ${show(L.FONT_SPECS)}`);
  assert(/Commissioner/.test(L.FONT_SPECS.kilim), `FONT_SPECS.kilim must request Commissioner; got ${show(L.FONT_SPECS.kilim)}`);

  const vite = read('ui/vite.config.js');
  assert(/'@tapestry\/look':\s*lookCore/.test(vite), "ui/vite.config.js must alias '@tapestry/look' to lookCore");
  assert(/\.\.\/src\/lib\/look\.js/.test(vite), "ui/vite.config.js must point lookCore to '../src/lib/look.js'");
  const incLine = vite.match(/include:\s*\[(.*)\]/);
  assert(incLine && /\/src\\\/lib\\\/look\\\.js\//.test(incLine[1]), 'build.commonjsOptions.include must include /src\\/lib\\/look\\.js/ on its single line');
});

// ── LS2: read precedence and hostile values ────────────────────────────────────────────────────────────────────────

test('LS2: read order is site storage, then cookie, then Linen; hostile storage and cookie values resolve safely', () => {
  const L = loadLookLib();

  for (const [input, want] of [
    ['linen', 'linen'],
    ['kilim', 'kilim'],
    ['', 'linen'],
    [null, 'linen'],
    [undefined, 'linen'],
    ['Linen', 'linen'],
    ['KILIM', 'linen'],
    [' kilim', 'linen'],
    ['kilim ', 'linen'],
    ['1', 'linen'],
    ['2', 'linen'],
    ['__proto__', 'linen'],
    ['constructor', 'linen'],
    ['toString', 'linen'],
    [42, 'linen'],
    [{}, 'linen'],
  ]) {
    assert(L.normalizeLook(input) === want, `normalizeLook(${show(input)}) got ${show(L.normalizeLook(input))}, want ${show(want)}`);
  }
  assert(L.skinForLook('linen') === '2' && L.skinForLook('kilim') === '1' && L.skinForLook('bogus') === '2', 'skinForLook mapping');

  // Hostile storage values fall through to valid cookie
  const hostileStorage = ['', null, undefined, 'Linen', 'KILIM', ' kilim', 'kilim ', '1', '2', '__proto__', 'constructor', 'toString', 42, {}];
  for (const bad of hostileStorage) {
    const store = bad === undefined ? memoryStorage() : { getItem: () => bad };
    assert(L.readStoredLook(store) === null, `readStoredLook(${show(bad)}) must be null`);
    assert(L.readLook(store, 'tapestry_look=kilim') === 'kilim', `bad storage ${show(bad)} must fall through to cookie kilim`);
    assert(L.readLook(store, '') === 'linen', `bad storage ${show(bad)} with empty cookie must fall back to linen`);
  }
  assert(L.readStoredLook(throwingStorage()) === null, 'throwing storage returns null');
  assert(L.readLook(throwingStorage(), 'tapestry_look=kilim') === 'kilim', 'throwing storage falls through to cookie');
  assert(L.readLook(null, 'tapestry_look=kilim') === 'kilim', 'null storage falls through to cookie');

  // Site storage wins over cookie in both directions
  assert(L.readLook(memoryStorage({ tapestry_look: 'linen' }), 'tapestry_look=kilim') === 'linen', 'stored linen beats cookie kilim');
  assert(L.readLook(memoryStorage({ tapestry_look: 'kilim' }), 'tapestry_look=linen') === 'kilim', 'stored kilim beats cookie linen');

  // Hostile cookie table
  const cookieTable = [
    ['tapestry_look=kilim', 'kilim'],
    ['tapestry_look=linen', 'linen'],
    ['a=1; tapestry_look=kilim; b=2', 'kilim'],
    ['  a=1 ;   tapestry_look=kilim  ; b=2', 'kilim'],
    ['tapestry_look = kilim', 'kilim'],
    ['tapestry_look=linen; tapestry_look=kilim', 'linen'],
    ['tapestry_look=kilim; tapestry_look=linen', 'kilim'],
    ['tapestry_look=bad; tapestry_look=kilim', null],
    ['tapestry_look=; tapestry_look=kilim', null],
    ['my_tapestry_look=kilim', null],
    ['xtapestry_look=kilim', null],
    ['foo=tapestry_look=kilim', null],
    ['tapestry_look=%6bilim', null],
    ['tapestry_look=kilim%20', null],
    ['tapestry_look=%E0%A4%A', null],
    ['tapestry_look=%', null],
    [`tapestry_look=${'a'.repeat(100000)}`, null],
    [`big=${'x'.repeat(100000)}; tapestry_look=kilim`, 'kilim'],
    ['tapestry_look=kilim\n', null],
    ['tapestry_look=kilim\r', null],
    ['tapestry_look=kilim=extra', null],
    ['tapestry_look=', null],
    ['tapestry_look', null],
    ['', null],
    [null, null],
    [undefined, null],
    [123, null],
    [{}, null],
  ];
  for (const [raw, want] of cookieTable) {
    const got = L.readCookieLook(raw);
    const label = typeof raw === 'string' && raw.length > 80 ? `${raw.slice(0, 30)}...(${raw.length})` : show(raw);
    assert(got === want, `readCookieLook(${label}) got ${show(got)}, want ${show(want)}`);
    assert(L.readLook(null, raw) === (want || 'linen'), `readLook(null, ${label}) must resolve to ${show(want || 'linen')}`);
  }
});

// ── LS3: site-only writes, never cookies ───────────────────────────────────────────────────────────────────────────

test('LS3: writeStoredLook writes normalized values to site storage only, never throws, and app code never assigns document.cookie', () => {
  const L = loadLookLib();
  const store = memoryStorage();
  assert(L.writeStoredLook(store, 'kilim') === true && store.getItem(LOOK_KEY) === 'kilim', 'write kilim');
  assert(L.writeStoredLook(store, 'linen') === true && store.getItem(LOOK_KEY) === 'linen', 'write linen');
  assert(L.writeStoredLook(store, 'bogus') === true && store.getItem(LOOK_KEY) === 'linen', 'invalid normalizes to linen');
  assert(L.writeStoredLook(throwingStorage(), 'kilim') === false, 'throwing storage returns false');
  assert(L.writeStoredLook(null, 'kilim') === false, 'null storage returns false');

  const files = ['src/lib/look.js', ...filesUnder('ui/src', /\.(js|jsx)$/)];
  const writers = files.filter((f) => /document\.cookie\s*=/.test(read(f)));
  assert(writers.length === 0, `no app file may assign document.cookie; found ${show(writers)}`);
});

// ── LS4: skinFor table ─────────────────────────────────────────────────────────────────────────────────────────────

test('LS4: skinFor(pathname, onBrain, look) answers the chosen skin on the same pages as before and null everywhere else', () => {
  const { skinFor, LINEN, KILIM } = jsxEnv().load(SKIN);
  assert(LINEN === '2' && KILIM === '1', `expected LINEN='2', KILIM='1'; got ${show([LINEN, KILIM])}`);

  const alwaysSkinned = ['/explorer', '/explorer/', '/explorer/setup', '/Explorer/Concepts', '/sign-in', '/sign-in/'];
  const brainOnly = ['/', '/connect', '/connect/', '/advanced', '/settings', '/Settings'];
  const neverSkinned = ['/search', '/pins', '/dictionary', '/tapestry', '/about', '/settings/relays'];
  const looks = [['linen', '2'], ['kilim', '1'], [undefined, '2'], ['bogus', '2']];

  const wrong = [];
  for (const [look, skin] of looks) {
    for (const onBrain of [false, true]) {
      for (const p of alwaysSkinned) {
        if (skinFor(p, onBrain, look) !== skin) wrong.push(`(${show(p)}, ${onBrain}, ${show(look)}) -> ${show(skinFor(p, onBrain, look))}, want ${show(skin)}`);
      }
      for (const p of brainOnly) {
        const want = onBrain ? skin : null;
        if (skinFor(p, onBrain, look) !== want) wrong.push(`(${show(p)}, ${onBrain}, ${show(look)}) -> ${show(skinFor(p, onBrain, look))}, want ${show(want)}`);
      }
      for (const p of neverSkinned) {
        if (skinFor(p, onBrain, look) !== null) wrong.push(`(${show(p)}, ${onBrain}, ${show(look)}) -> ${show(skinFor(p, onBrain, look))}, want null`);
      }
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── LS5: first wear at module load ─────────────────────────────────────────────────────────────────────────────────

test('LS5: loading skin.js wears the right skin from storage, cookie, blocked storage, throwing cookie, and kept brain cache', async () => {
  const cases = [
    { pathname: '/explorer', kept: null, storedLook: 'kilim', cookie: 'tapestry_look=linen', want: '1' },
    { pathname: '/explorer', kept: null, storedLook: 'linen', cookie: 'tapestry_look=kilim', want: '2' },
    { pathname: '/sign-in', kept: null, storedLook: null, cookie: 'tapestry_look=kilim', want: '1' },
    { pathname: '/sign-in', kept: null, storedLook: null, cookie: 'tapestry_look=linen', want: '2' },
    { pathname: '/explorer', kept: null, storage: 'blocked', cookie: 'tapestry_look=kilim', want: '1' },
    { pathname: '/explorer', kept: null, storedLook: null, cookieThrows: true, want: '2' },
    { pathname: '/settings', kept: 'yes', storedLook: null, cookie: 'tapestry_look=kilim', want: '1' },
    { pathname: '/settings', kept: 'yes', storedLook: 'linen', cookie: 'tapestry_look=kilim', want: '2' },
    { pathname: '/settings', kept: 'no', storedLook: 'kilim', cookie: 'tapestry_look=kilim', want: null },
    { pathname: '/settings', kept: null, storedLook: 'kilim', cookie: 'tapestry_look=kilim', want: null },
    { pathname: '/', kept: 'yes', storedLook: null, cookie: 'tapestry_look=kilim', want: '1' },
    { pathname: '/', kept: 'no', storedLook: 'kilim', cookie: 'tapestry_look=kilim', want: null },
    { pathname: '/search', kept: 'yes', storedLook: 'kilim', cookie: 'tapestry_look=kilim', want: null },
  ];
  for (const c of cases) {
    await inBrowser(c, async ({ root }) => {
      jsxEnv().load(SKIN);
      assert(root.skin === c.want, `${show(c)}: root.skin got ${show(root.skin)}, want ${show(c.want)}`);
    });
  }
});

// ── LS6: LookProvider live switch, no reload ───────────────────────────────────────────────────────────────────────

test('LS6: LookProvider switches immediately with no reload, persists to site storage only, never writes cookies, and is mounted in main.jsx', async () => {
  await inBrowser({ pathname: '/settings', kept: 'yes', cookie: 'tapestry_look=kilim' }, async ({ root, store, getCookieWrites }) => {
    const env = baseEnv();
    const { LookProvider, useLook } = env.load(UI('context/LookContext.jsx'));
    const { usePageSkin } = env.load(SKIN);
    let api;
    function Page({ onBrain }) {
      usePageSkin(onBrain);
      api = useLook();
      return env.h('div', { 'data-look': api.look }, api.look);
    }
    let setOnBrain;
    function App() {
      const [onBrain, set] = env.React.useState(true);
      setOnBrain = set;
      return env.h(LookProvider, null, env.h(Page, { onBrain }));
    }
    await env.mount(env.h(App, null));
    noErrors(env);
    assert(api.look === 'kilim' && root.skin === '1', `initial cookie kilim: look=${show(api.look)}, skin=${show(root.skin)}`);

    api.setLook('linen');
    await env.settle();
    assert(api.look === 'linen' && root.skin === '2', `after setLook('linen'): look=${show(api.look)}, skin=${show(root.skin)}`);
    assert(store.getItem(LOOK_KEY) === 'linen', 'site storage updated to linen');
    assert(getCookieWrites() === 0, 'document.cookie must never be written');
    assert(text(env.tree) === 'linen', 'consumer re-rendered with linen');

    api.setLook('kilim');
    await env.settle();
    assert(api.look === 'kilim' && root.skin === '1', `after setLook('kilim'): look=${show(api.look)}, skin=${show(root.skin)}`);
    assert(store.getItem(LOOK_KEY) === 'kilim', 'site storage updated to kilim');
    assert(getCookieWrites() === 0, 'document.cookie must never be written');

    // Off a brain on /settings, skin is removed and setLook must not put one on
    setOnBrain(false);
    await env.settle();
    assert(root.skin === null, `off brain /settings has no skin; got ${show(root.skin)}`);
    api.setLook('linen');
    await env.settle();
    assert(root.skin === null, `setLook on unskinned page leaves data-skin null; got ${show(root.skin)}`);
  });

  // On /explorer (usePageSkin with no arg), live switch also works
  await inBrowser({ pathname: '/explorer', cookie: 'tapestry_look=linen' }, async ({ root }) => {
    const env = baseEnv();
    const { LookProvider, useLook } = env.load(UI('context/LookContext.jsx'));
    const { usePageSkin } = env.load(SKIN);
    let api;
    function Explorer() { usePageSkin(); api = useLook(); return env.h('div', null, api.look); }
    await env.mount(env.h(LookProvider, null, env.h(Explorer, null)));
    assert(root.skin === '2', 'explorer starts in linen');
    api.setLook('kilim');
    await env.settle();
    assert(root.skin === '1', 'explorer switches to kilim with no reload');
  });

  const mainSrc = read('ui/src/main.jsx');
  assert(/LookProvider/.test(mainSrc), 'ui/src/main.jsx must mount LookProvider');
});

// ── LS7: LookControl structure, click, keyboard, modifier immunity ─────────────────────────────────────────────────

test('LS7: LookControl is a labelled radiogroup with one tab stop, arrow-key wrap, and modifier-key immunity', async () => {
  await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen' }, async ({ root, store }) => {
    const focused = [];
    const env = baseEnv({
      onCommit(tree) {
        const btns = all(tree, (n) => n.type === 'button' && n.props.role === 'radio');
        const group = all(tree, (n) => n.props && n.props.role === 'radiogroup')[0];
        if (group && group.props.ref) group.props.ref.current = { getBoundingClientRect: () => ({ top: 200 }) };
        btns.forEach((b, i) => {
          const mockEl = { focus: (opts) => focused.push([i, opts]) };
          if (typeof b.props.ref === 'function') b.props.ref(mockEl);
          else if (b.props.ref) b.props.ref.current = mockEl;
        });
      },
    });
    const { LookProvider } = env.load(UI('context/LookContext.jsx'));
    const { usePageSkin } = env.load(SKIN);
    const LookControl = env.load(UI('components/LookControl.jsx')).default;
    function Wrap() { usePageSkin(true); return env.h(LookControl, null); }
    await env.mount(env.h(LookProvider, null, env.h(Wrap, null)));
    noErrors(env);

    const group = () => all(env.tree, (n) => n.props && n.props.role === 'radiogroup')[0];
    const radios = () => all(env.tree, (n) => n.type === 'button' && n.props.role === 'radio');
    const g = group();
    assert(g, 'radiogroup exists');
    assert(hasClass(g, 'bs-appearance') && hasClass(g, 'bs-appearance-card'), 'reuses .bs-appearance and .bs-appearance-card');
    const labelId = g.props['aria-labelledby'];
    const label = labelId && all(env.tree, (n) => n.props && n.props.id === labelId)[0];
    assert(label && text(label).trim() === 'Look', `visible label "Look" linked via aria-labelledby; got ${show(label && text(label))}`);
    assert(show(radios().map((b) => text(b).trim())) === show(['Linen', 'Kilim']), 'two radio buttons Linen and Kilim');

    const checkState = (wantIdx) => {
      const r = radios();
      assert(r[0].props['aria-checked'] === (wantIdx === 0) && r[1].props['aria-checked'] === (wantIdx === 1), `aria-checked mismatch for ${wantIdx}`);
      assert(r[0].props.tabIndex === (wantIdx === 0 ? 0 : -1) && r[1].props.tabIndex === (wantIdx === 1 ? 0 : -1), `tabIndex mismatch for ${wantIdx}`);
      assert(hasClass(r[wantIdx], 'is-active') && !hasClass(r[1 - wantIdx], 'is-active'), `is-active mismatch for ${wantIdx}`);
      assert(hasClass(r[0], 'bs-appearance-option') && hasClass(r[1], 'bs-appearance-option'), 'reuses .bs-appearance-option');
    };
    checkState(0);

    // Click Kilim
    await press(env, radios()[1]);
    checkState(1);
    assert(root.skin === '1' && store.getItem(LOOK_KEY) === 'kilim', 'click switches to kilim');

    // Arrow keys move, choose, wrap, preventDefault, and focus
    for (const [key, wantIdx, wantLook, wantSkin] of [
      ['ArrowRight', 0, 'linen', '2'],
      ['ArrowDown', 1, 'kilim', '1'],
      ['ArrowLeft', 0, 'linen', '2'],
      ['ArrowUp', 1, 'kilim', '1'],
    ]) {
      focused.length = 0;
      const ev = keyEvent(key);
      group().props.onKeyDown(ev);
      await env.settle();
      assert(ev.prevented === true, `${key} must call preventDefault()`);
      checkState(wantIdx);
      assert(root.skin === wantSkin && store.getItem(LOOK_KEY) === wantLook, `${key} must switch to ${wantLook}`);
      assert(focused.length === 1 && focused[0][0] === wantIdx, `${key} must focus radio ${wantIdx}; got ${show(focused)}`);
    }

    // Modifier keys: do nothing and cancel nothing
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
        focused.length = 0;
        const ev = keyEvent(key, { [mod]: true });
        group().props.onKeyDown(ev);
        await env.settle();
        assert(ev.prevented === false, `${mod}+${key} must not call preventDefault()`);
        checkState(1);
        assert(root.skin === '1' && focused.length === 0, `${mod}+${key} must not switch or move focus`);
      }
    }
  });
});

// ── LS8: Settings Appearance card on vs off a brain ────────────────────────────────────────────────────────────────

test('LS8: Settings Appearance card shows Look above Appearance with updated copy on a brain, and is unchanged off a brain', async () => {
  const settingsStubs = (h) => ({
    'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'brain-top-bar' }) },
    'components/AdvancedToolsSection': { __esModule: true, default: () => h('section', { 'data-stub': 'advanced-tools' }, 'Advanced tools') },
    'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({ success: false }) },
    'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
    'utils/whichAssistant': { __esModule: true, WHICH_ASSISTANT_COPY: { settingsBeforeAsk: '', unreadable: '' } },
  });

  const brainCopy = 'Choose a look, and System, Light or Dark. Both are kept in this browser only.';
  const offBrainCopy = "Choose System, Light or Dark. It's kept in this browser only.";

  // On a brain: short Settings (Advanced off) and full Settings (Advanced on)
  for (const showAdvanced of [false, true]) {
    await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen' }, async ({ root }) => {
      const env = baseEnv({ onBrain: true, showAdvanced, auth: { user: person('owner') }, more: settingsStubs });
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const Settings = env.load(UI('pages/BrainstormSettings.jsx')).default;
      await env.mount(env.h(LookProvider, null, env.h(Settings, null)));
      noErrors(env);
      const card = all(env.tree, (n) => hasClass(n, 'bss-card') && text(n).includes('Appearance'))[0];
      assert(card, `onBrain adv=${showAdvanced}: Appearance card exists`);
      const body = all(card, (n) => hasClass(n, 'bss-card-body'))[0];
      assert(body && text(body).trim() === brainCopy, `onBrain adv=${showAdvanced}: body got ${show(body && text(body))}`);
      const groups = all(card, (n) => n.props && n.props.role === 'radiogroup');
      assert(groups.length === 2, `onBrain adv=${showAdvanced}: expected 2 radiogroups (Look, Appearance), got ${groups.length}`);
      assert(text(groups[0]).includes('Linen') && text(groups[0]).includes('Kilim'), 'Look radiogroup must come above Appearance');
      assert(groups[1].props['aria-label'] === 'Appearance', 'Appearance radiogroup must come second');
      const kilimBtn = all(groups[0], (n) => n.type === 'button' && text(n).trim() === 'Kilim')[0];
      await press(env, kilimBtn);
      assert(root.skin === '1', 'clicking Kilim in Settings switches skin to 1');
    });
  }

  // Off a brain: signed in and signed out
  for (const user of [person('owner'), null]) {
    await inBrowser({ pathname: '/settings', kept: 'no', storedLook: 'kilim' }, async () => {
      const env = baseEnv({ onBrain: false, showAdvanced: false, auth: { user }, more: settingsStubs });
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const Settings = env.load(UI('pages/BrainstormSettings.jsx')).default;
      await env.mount(env.h(LookProvider, null, env.h(Settings, null)));
      noErrors(env);
      const card = all(env.tree, (n) => hasClass(n, 'bss-card') && text(n).includes('Appearance'))[0];
      assert(card, `offBrain user=${Boolean(user)}: Appearance card exists`);
      const body = all(card, (n) => hasClass(n, 'bss-card-body'))[0];
      assert(body && text(body).trim() === offBrainCopy, `offBrain user=${Boolean(user)}: body got ${show(body && text(body))}`);
      const groups = all(card, (n) => n.props && n.props.role === 'radiogroup');
      assert(groups.length === 1 && groups[0].props['aria-label'] === 'Appearance', `offBrain: only Appearance radiogroup; got ${groups.length}`);
      assert(!/Look|Linen|Kilim/.test(text(card)), `offBrain: card must not mention Look, Linen, or Kilim; got ${show(text(card))}`);
    });
  }
});

// ── LS9: BrainTopBar logo table ────────────────────────────────────────────────────────────────────────────────────

test('LS9: BrainTopBar picks plain or reversed logo and small mark by bar ground across all four Look x Appearance combinations', async () => {
  const table = [
    ['linen', 'light', 'tapestry-logo.svg', 'tapestry-mark-small.svg'],
    ['linen', 'dark', 'tapestry-logo-reversed.svg', 'tapestry-mark-small-reversed.svg'],
    ['kilim', 'light', 'tapestry-logo-reversed.svg', 'tapestry-mark-small-reversed.svg'],
    ['kilim', 'dark', 'tapestry-logo.svg', 'tapestry-mark-small.svg'],
  ];
  for (const [look, appearance, wantLogo, wantMark] of table) {
    await inBrowser({ pathname: '/', kept: 'yes', storedLook: look }, async () => {
      const env = baseEnv({ onBrain: true, dark: appearance === 'dark', auth: { user: person('owner') } });
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const BrainTopBar = env.load(UI('components/BrainTopBar.jsx')).default;
      await env.mount(env.h(LookProvider, null, env.h(BrainTopBar, { current: 'home' })));
      noErrors(env);
      const img = all(env.tree, (n) => n.type === 'img')[0];
      const source = all(env.tree, (n) => n.type === 'source')[0];
      assert(img && img.props.src === `/brand/${wantLogo}`, `${look}+${appearance}: img src got ${show(img && img.props.src)}, want /brand/${wantLogo}`);
      assert(source && source.props.srcSet === `/brand/${wantMark}`, `${look}+${appearance}: source srcSet got ${show(source && source.props.srcSet)}, want /brand/${wantMark}`);
    });
  }

  // Live switch updates BrainTopBar logo immediately
  await inBrowser({ pathname: '/', kept: 'yes', storedLook: 'linen' }, async () => {
    const env = baseEnv({ onBrain: true, dark: false, auth: { user: person('owner') } });
    const { LookProvider, useLook } = env.load(UI('context/LookContext.jsx'));
    const BrainTopBar = env.load(UI('components/BrainTopBar.jsx')).default;
    let api;
    function Capture() { api = useLook(); return env.h(BrainTopBar, { current: 'home' }); }
    await env.mount(env.h(LookProvider, null, env.h(Capture, null)));
    assert(all(env.tree, (n) => n.type === 'img')[0].props.src === '/brand/tapestry-logo.svg', 'starts plain in Linen Light');
    api.setLook('kilim');
    await env.settle();
    assert(all(env.tree, (n) => n.type === 'img')[0].props.src === '/brand/tapestry-logo-reversed.svg', 'flips to reversed in Kilim Light');
    assert(all(env.tree, (n) => n.type === 'source')[0].props.srcSet === '/brand/tapestry-mark-small-reversed.svg', 'small mark flips to reversed in Kilim Light');
  });
});

// ── LS10: scroll pinning within 1px ────────────────────────────────────────────────────────────────────────────────

test('LS10: switching looks by pointer or keyboard keeps the Look control top within 1px after layout and font reflow', async () => {
  let resolveFontsReady;
  let extraShift = 0;
  const fonts = {
    check: () => true,
    load: async () => {},
    get ready() { return new Promise((r) => { resolveFontsReady = r; }); },
  };
  await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen', fonts }, async ({ root, getScrollY, setScrollY }) => {
    setScrollY(120);
    const focusCalls = [];
    const baseTop = () => (root.skin === '1' ? 542 : 500) + extraShift;
    const currentTop = () => baseTop() - getScrollY();

    const env = baseEnv({
      onCommit(tree) {
        const group = all(tree, (n) => n.props && n.props.role === 'radiogroup')[0];
        if (group && group.props.ref) group.props.ref.current = { getBoundingClientRect: () => ({ top: currentTop() }) };
        all(tree, (n) => n.type === 'button' && n.props.role === 'radio').forEach((b, i) => {
          const mockEl = { focus: (opts) => focusCalls.push([i, opts]) };
          if (typeof b.props.ref === 'function') b.props.ref(mockEl);
          else if (b.props.ref) b.props.ref.current = mockEl;
        });
      },
    });
    const { LookProvider } = env.load(UI('context/LookContext.jsx'));
    const { usePageSkin } = env.load(SKIN);
    const LookControl = env.load(UI('components/LookControl.jsx')).default;
    function Wrap() { usePageSkin(true); return env.h(LookControl, null); }
    await env.mount(env.h(LookProvider, null, env.h(Wrap, null)));

    const beforeClickTop = currentTop();
    const kilimBtn = all(env.tree, (n) => n.type === 'button' && text(n).trim() === 'Kilim')[0];
    await press(env, kilimBtn);
    assert(Math.abs(currentTop() - beforeClickTop) <= 1, `pointer switch drift: before=${beforeClickTop}, after=${currentTop()}`);

    // Simulate secondary reflow when fonts.ready resolves
    if (resolveFontsReady) {
      extraShift = 5;
      resolveFontsReady();
      await env.settle();
      assert(Math.abs(currentTop() - beforeClickTop) <= 1, `post-fonts.ready drift: before=${beforeClickTop}, after=${currentTop()}`);
    }

    // Keyboard switch preserves position and uses preventScroll
    extraShift = 0;
    const beforeKeyTop = currentTop();
    const group = all(env.tree, (n) => n.props && n.props.role === 'radiogroup')[0];
    group.props.onKeyDown(keyEvent('ArrowRight'));
    await env.settle();
    assert(Math.abs(currentTop() - beforeKeyTop) <= 1, `keyboard switch drift: before=${beforeKeyTop}, after=${currentTop()}`);
    assert(focusCalls.some(([, opts]) => opts && opts.preventScroll === true), 'focus must pass { preventScroll: true }');
  });
});

// ── LS11: font pre-warming and bounded wait ────────────────────────────────────────────────────────────────────────

test('LS11: LookControl warms Kilim font before switching skin, bounds the wait at 120ms, and cancels stale rapid switches', async () => {
  const L = loadLookLib();

  // Case A: pointer enter warms before click; click waits until load resolves
  {
    const loadCalls = [];
    let finishLoad;
    const fonts = {
      check: () => false,
      load(spec) {
        loadCalls.push(spec);
        return new Promise((resolve) => { finishLoad = resolve; });
      },
      ready: Promise.resolve(),
    };
    await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen', fonts }, async ({ root }) => {
      const env = baseEnv();
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const { usePageSkin } = env.load(SKIN);
      const LookControl = env.load(UI('components/LookControl.jsx')).default;
      function Wrap() { usePageSkin(true); return env.h(LookControl, null); }
      await env.mount(env.h(LookProvider, null, env.h(Wrap, null)));

      const group = all(env.tree, (n) => n.props && n.props.role === 'radiogroup')[0];
      group.props.onPointerEnter();
      assert(loadCalls.includes(L.FONT_SPECS.kilim), `onPointerEnter must load ${L.FONT_SPECS.kilim}; got ${show(loadCalls)}`);

      const kilimBtn = all(env.tree, (n) => n.type === 'button' && text(n).trim() === 'Kilim')[0];
      kilimBtn.props.onClick({ preventDefault() {} });
      await env.settle();
      assert(root.skin === '2', 'skin must wait for pending Kilim font load before switching');

      finishLoad();
      await env.settle();
      await new Promise((r) => setTimeout(r, 10));
      await env.settle();
      assert(root.skin === '1', 'skin switches to 1 once Kilim font resolves');
    });
  }

  // Before anything points at the control: a finger gives no warning, and its press alone is too short a wait.
  {
    const loadCalls = [];
    const fonts = { check: () => false, load: async (spec) => { loadCalls.push(spec); }, ready: Promise.resolve() };
    await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen', fonts }, async () => {
      const env = baseEnv();
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const LookControl = env.load(UI('components/LookControl.jsx')).default;
      await env.mount(env.h(LookProvider, null, env.h(LookControl, null)));
      assert(show([...new Set(loadCalls)].sort()) === show(Object.values(L.FONT_SPECS).sort()), `the control asks for both looks' faces once it is drawn; asked for ${show(loadCalls)}`);
    });
  }

  // Case B: stalled font load never blocks past the bounded cap
  {
    const fonts = {
      check: () => false,
      load: () => new Promise(() => {}),
      ready: Promise.resolve(),
    };
    await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen', fonts }, async ({ root }) => {
      const env = baseEnv();
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const { usePageSkin } = env.load(SKIN);
      const LookControl = env.load(UI('components/LookControl.jsx')).default;
      function Wrap() { usePageSkin(true); return env.h(LookControl, null); }
      await env.mount(env.h(LookProvider, null, env.h(Wrap, null)));

      const kilimBtn = all(env.tree, (n) => n.type === 'button' && text(n).trim() === 'Kilim')[0];
      kilimBtn.props.onClick({ preventDefault() {} });
      await new Promise((r) => setTimeout(r, 170));
      await env.settle();
      assert(root.skin === '1', `stalled font must still switch after bounded cap; got ${show(root.skin)}`);
    });
  }

  // Case C: rapid switch back to Linen cancels pending Kilim switch
  {
    let finishKilim;
    const fonts = {
      check: (spec) => spec === L.FONT_SPECS.linen,
      load: (spec) => (spec === L.FONT_SPECS.kilim ? new Promise((resolve) => { finishKilim = resolve; }) : Promise.resolve()),
      ready: Promise.resolve(),
    };
    await inBrowser({ pathname: '/settings', kept: 'yes', storedLook: 'linen', fonts }, async ({ root, store }) => {
      const env = baseEnv();
      const { LookProvider } = env.load(UI('context/LookContext.jsx'));
      const { usePageSkin } = env.load(SKIN);
      const LookControl = env.load(UI('components/LookControl.jsx')).default;
      function Wrap() { usePageSkin(true); return env.h(LookControl, null); }
      await env.mount(env.h(LookProvider, null, env.h(Wrap, null)));

      const kilimBtn = all(env.tree, (n) => n.type === 'button' && text(n).trim() === 'Kilim')[0];
      const linenBtn = all(env.tree, (n) => n.type === 'button' && text(n).trim() === 'Linen')[0];
      kilimBtn.props.onClick({ preventDefault() {} });
      linenBtn.props.onClick({ preventDefault() {} });
      if (finishKilim) finishKilim();
      await new Promise((r) => setTimeout(r, 20));
      await env.settle();
      assert(root.skin === '2' && store.getItem(LOOK_KEY) !== 'kilim', `stale Kilim switch must be cancelled; skin=${show(root.skin)}, stored=${show(store.getItem(LOOK_KEY))}`);
    });
  }
});

// ── LS12: only skin.js sets data-skin ──────────────────────────────────────────────────────────────────────────────

test('LS12: only ui/src/skins/skin.js sets or removes data-skin, and LookContext delegates to it', () => {
  const skinSrc = read('ui/src/skins/skin.js');
  assert(/export\s+function\s+applyLook\b/.test(skinSrc), 'skin.js must export applyLook');
  const ctxSrc = read('ui/src/context/LookContext.jsx');
  assert(/applyLook/.test(ctxSrc), 'LookContext.jsx must delegate skin updates to applyLook');
  const allowed = new Set([
    'ui/src/skins/skin.js',
    'ui/src/skins/worn.js', // reads it, and LN6 holds it to that (brain-home #8)
    'ui/src/skins/linen.css',
    'ui/src/skins/linen-brain.css',
    'ui/src/skins/kilim.css',
    'ui/src/skins/kilim-brain.css',
  ]);
  const code = filesUnder('ui/src', /\.(jsx|js|css)$/);
  const offenders = code.filter((f) => !allowed.has(f) && /data-skin|dataset\.skin/.test(read(f)));
  assert(offenders.length === 0 && !/data-skin/.test(read('ui/index.html')), `only skin.js sets data-skin; also named in ${show(offenders)}`);
});

// ── LS13: the look's faces are asked for before the bundle ─────────────────────────────────────────────────────────

test("LS13: ui/index.html asks for the chosen look's faces before the bundle, as its stylesheet declares them, only where a page wears a look", async () => {
  const L = loadLookLib();
  const head = read('ui/index.html').split('</head>')[0];
  assert(!/rel=["']?preload|'preload'/.test(head), 'no preload link: the browser drops its faces when a window changes size');
  const code = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const faces = (f) => [...read(f).matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
    const of = (k) => (new RegExp(`${k}:\\s*([^;]+);`).exec(m[1]) || [])[1];
    return [of('font-family').replace(/"/g, ''), of('src'), of('font-weight'), of('font-style'), of('font-display')].join(' | ');
  }).sort();
  const want = { linen: faces('ui/src/skins/linen.css'), kilim: faces('ui/src/skins/kilim.css') };
  assert(want.linen.length === 2 && want.kilim.length === 2, `each look has two faces; got ${show(want)}`);
  function asked({ pathname, stored = null, cookie = '', kept = null, blocked = false, noCookies = false }) {
    const added = [];
    const loaded = [];
    class FontFace {
      constructor(family, src, d) { this.says = [family, src, d.weight, d.style, d.display].join(' | '); }
      load() { loaded.push(this); return Promise.resolve(this); }
    }
    const document = {
      documentElement: { setAttribute() {} },
      fonts: { add: (f) => added.push(f) },
      get cookie() { if (noCookies) throw new Error('SecurityError'); return cookie; },
    };
    const window = { document, FontFace, matchMedia: () => ({ matches: false }), location: { pathname, host: HOST } };
    Object.defineProperty(window, 'localStorage', { get() { if (blocked) throw new Error('SecurityError'); return memoryStorage({ ...(stored === null ? {} : { [LOOK_KEY]: stored }), ...(kept === null ? {} : { [BRAIN_KEY]: kept }) }); } });
    window.window = window;
    vm.runInContext(code, vm.createContext(window), { timeout: 1000 });
    assert(added.length === loaded.length && added.every((f) => loaded.includes(f)), 'each face is added to the page and asked for at once');
    return added.map((f) => f.says).sort();
  }
  const values = [null, 'linen', 'kilim', 'KILIM', ' kilim ', '%6bilim', 'kilim'.repeat(2000), '"><script>'];
  const cookies = ['', ...values.slice(1).map((v) => `tapestry_look=${v}`), 'a=b; tapestry_look=kilim', 'xtapestry_look=kilim', 'tapestry_look=linen; tapestry_look=kilim', 'tapestry_look=no; tapestry_look=kilim', 'tapestry_look=kilim=x', 'tapestry_look', 'tapestry_look\t=\tkilim'];
  const wrong = [];
  for (const stored of values) for (const cookie of cookies) for (const pathname of ['/explorer/concepts', '/sign-in']) {
    const got = asked({ pathname, stored, cookie });
    const look = L.readLook(memoryStorage(stored === null ? {} : { [LOOK_KEY]: stored }), cookie);
    if (show(got) !== show(want[look])) wrong.push(`${pathname} stored=${show(stored).slice(0, 30)} cookie=${show(cookie).slice(0, 50)}: ${show(got)}, the library says ${look}`);
  }
  assert(wrong.length === 0, `${wrong.length} disagree: ${wrong.slice(0, 4).join(' | ')}`);
  assert(show(asked({ pathname: '/explorer', blocked: true, cookie: 'tapestry_look=kilim' })) === show(want.kilim), 'blocked storage: the cookie decides');
  assert(show(asked({ pathname: '/explorer', noCookies: true })) === show(want.linen), 'no cookies to read: Linen');
  await inBrowser({}, async () => {
    const { skinFor } = jsxEnv().load(SKIN);
    for (const pathname of ['/', '/connect', '/advanced/', '/Settings', '/explorer', '/explorerx', '/sign-in/', '/sign-in/x', '/search', '/about', '/settings/x', '/dictionary']) {
      const known = asked({ pathname, stored: 'kilim', kept: 'yes' });
      assert(show(known) === show(skinFor(pathname, true, 'kilim') ? want.kilim : []), `${pathname} on a brain: ${show(known)}`);
      const not = asked({ pathname, stored: 'kilim', kept: 'no' });
      assert(show(not) === show(skinFor(pathname, false, 'kilim') ? want.kilim : []), `${pathname} off a brain: ${show(not)}`);
    }
  });
  assert(show(asked({ pathname: '/', cookie: 'tapestry_look=kilim' })) === show(want.kilim), "a first visit with the launch page's cookie");
  assert(show(asked({ pathname: '/' })) === '[]', 'a first visit with nothing chosen asks for nothing');
});

async function run() {
  console.log('\nbrain-home #4: choice of look inside a brain');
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
  console.log(`\nbrain-look-switch: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
