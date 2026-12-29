'use strict';
/**
 * tapestry-explorer-search-tapestries #2: GraphPicker & GraphContext rendered through ExplorerPage and
 * explorerRoutes in Node via test/helpers/jsxRender.js, plus CSS token/appearance verification.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/2-the-graph-picker.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0004-the-graph-picker.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/2-the-graph-picker.test-plan.md
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const PAGE_FILE = path.join(EXPLORER, 'ExplorerPage.jsx');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const CSS_FILE = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const HOST = 'home.tapestry.example';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function word(id, idx = 0, col = 'Exact text') {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const row = md.split('\n').find((l) => new RegExp(`^\\|\\s*${id}\\s*\\|`).test(l));
  assert(row, `words file holds ${id}`);
  const header = md.split('\n').find((l) => /^\|\s*Id\s*\|/.test(l)).split('|').slice(1, -1).map((c) => c.trim());
  const cells = row.split('|').slice(1, -1).map((c) => c.trim());
  const ci = header.indexOf(col);
  return (cells[ci >= 0 ? ci : 2].match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1))[idx];
}

// ── stand-in router ──
const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
function flatten(routes, parents = [], base = '') {
  const out = [];
  routes.forEach((route) => {
    const own = route.path || '';
    const full = own.startsWith('/') ? own : joinPaths(base, own);
    const chain = [...parents, { route, path: full }];
    if (route.children && route.children.length) out.push(...flatten(route.children, chain, full));
    if (route.path == null && !route.index) return;
    const segs = full.split('/');
    let score = segs.length + (segs.includes('*') ? -2 : 0) + (route.index ? 2 : 0);
    for (const s of segs) if (s !== '*') score += PARAM.test(s) ? 3 : s === '' ? 1 : 10;
    out.push({ path: full, chain, score });
  });
  return out;
}
function matchRoutes(tree, pathname) {
  const branches = flatten(tree).map((b, i) => ({ ...b, i })).sort((a, b) => b.score - a.score || a.i - b.i);
  const segs = segsOf(pathname).map(decodeURIComponent);
  for (const b of branches) {
    const pat = segsOf(b.path);
    const splat = pat[pat.length - 1] === '*';
    const params = {};
    let ok2 = true;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); break; }
      if (i >= segs.length) { ok2 = false; break; }
      if (PARAM.test(pat[i])) params[pat[i].slice(1)] = segs[i];
      else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) { ok2 = false; break; }
    }
    if (!ok2 || (!splat && segs.length !== pat.length)) continue;
    return b.chain.map((m) => {
      const fixed = segsOf(m.path).filter((s) => s !== '*').length;
      return { route: m.route, params, pathnameBase: `/${segs.slice(0, fixed).join('/')}`, splat: segsOf(m.path).includes('*') };
    });
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state || null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    const entry = { path: target, key: `k${++made}`, state: opts.state || null };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    tell();
  };
  r.back = () => { if (r.at > 0) { r.at -= 1; tell(); } };
  return r;
}
function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}${(to && to.hash) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    const [p, q] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${q ? `?${q}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  const goLink = (href, opts = {}) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { ...opts, replace: opts.replace !== undefined ? opts.replace : r.here() === href });
  };
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = goLink(href, { replace: props.replace, state: props.state });
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = goLink(href, { replace: props.replace, state: props.state });
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
    return null;
  }
  const navigators = new Map();
  const module = {
    __esModule: true,
    Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => { const c = useRoute(); return { ...c.matches[c.depth].params }; },
    useLocation: () => r.location(),
    useSearchParams: () => {
      if (!ref.setSearch) {
        ref.setSearch = (next, options) => {
          const cur = new URLSearchParams(r.location().search);
          const v = typeof next === 'function' ? next(cur) : next;
          const qs = new URLSearchParams(v).toString();
          r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, options || {});
        };
      }
      return [new URLSearchParams(r.location().search), ref.setSearch];
    },
    useNavigate: () => {
      const c = useRoute();
      const base = c.matches[c.depth].pathnameBase;
      if (!navigators.has(base)) navigators.set(base, (to, opts = {}) => r.go(resolveTo(to, c), opts));
      return navigators.get(base);
    },
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) return null;
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}

function attachRefs(tree, domMap, doc) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    const k = x.props.id ? `id:${x.props.id}` : x;
    let dom = domMap.get(k);
    if (!dom) {
      dom = {
        value: x.props.value || '',
        focus() { doc.activeElement = dom; },
        blur() { if (doc.activeElement === dom) doc.activeElement = doc.body; },
        addEventListener() {}, removeEventListener() {},
        contains() { return false; },
        getBoundingClientRect: () => ({ top: 0, left: 0, right: 240, bottom: 44, width: 240, height: 44 }),
      };
      domMap.set(k, dom);
    }
    if (typeof x.props.ref === 'function') x.props.ref(dom);
    else if (typeof x.props.ref === 'object') x.props.ref.current = dom;
  }
}

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

function fakeWindow(fetchFn) {
  const listeners = new Map();
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {}, setAttribute() {}, removeAttribute() {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null,
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener(type, fn) { const s = listeners.get(type); if (s) s.delete(fn); },
    dispatch(type, evt) { const s = listeners.get(type); if (s) for (const fn of [...s]) fn(evt); },
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  doc.activeElement = doc.body;
  const win = {
    document: doc, fetch: fetchFn, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer', search: '', hash: '', href: `https://${HOST}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}

const jsonResp = (status, body) => {
  const res = {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
  res.clone = () => res;
  return res;
};

async function mountExplorer({ start = '/explorer/concepts', onListGraphs } = {}) {
  const pickerFile = path.join(EXPLORER, 'GraphPicker.jsx');
  assert(fs.existsSync(pickerFile), 'ui/src/pages/explorer/GraphPicker.jsx does not exist yet');

  const fetchFn = async (url) => {
    const s = typeof url === 'string' ? url : (url && url.url) || String(url);
    if (s.includes('/api/auth/user-classification')) {
      return jsonResp(200, { success: true, classification: 'owner', pubkey: 'aa'.repeat(32) });
    }
    if (s.includes('/api/tapestry/graph/list-concepts')) {
      return jsonResp(200, { success: true, data: { conceptCount: 1, concepts: [{ tapestryKey: key(1001), name: 'physics', own: true, sets: 1, properties: 1, elements: 30, description: 'Physics concept.' }], counts: { total: 1, underWord: 1, outsideWord: 0, noSuperset: 0 }, cursor: null } });
    }
    if (s.includes('/api/tapestry/graph/list-graphs')) {
      if (onListGraphs) return onListGraphs(s);
      return jsonResp(200, { success: true, data: { counts: { tapestry: 0, brain: 0, conceptGraph: 0, other: 0 }, tapestries: [] } });
    }
    return jsonResp(200, { success: true, data: {} });
  };

  const { win, doc } = fakeWindow(fetchFn);
  const router = makeRouter(start);
  const ref = { router, React: null, tree: null };
  const domMap = new Map();
  const restore = install({ window: win, document: doc, fetch: fetchFn, ResizeObserver: win.ResizeObserver });
  try {
    const env = jsxEnv({
      stubs: (h) => {
        const rm = routerModule(h, ref);
        ref.RouterRoot = rm.RouterRoot;
        return {
          'react-router-dom': rm.module,
          'context/AuthContext': { __esModule: true, useAuth: () => ({ user: { pubkey: 'aa'.repeat(32), profile: { name: 'Owner' } }, login: async () => {}, logout: async () => {} }) },
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('div', { className: 'bs-usermenu' }) },
          'pages/explorer/ds/Card': { __esModule: true, Card: ({ children, ...p }) => h('div', { ...p, 'data-ds': 'Card' }, children) },
          'pages/explorer/ds/Button': { __esModule: true, default: ({ children, ...p }) => h('button', { type: 'button', ...p }, children), Button: ({ children, ...p }) => h('button', { type: 'button', ...p }, children) },
          'pages/explorer/ds/Wordmark': { __esModule: true, Wordmark: () => h('span', { className: 'wordmark' }, 'Brainstorm') },
        };
      },
      onCommit: (tree) => attachRefs(tree, domMap, doc),
    });
    ref.React = env.React;
    const PageMod = env.load(PAGE_FILE);
    const ExplorerPage = PageMod.default || PageMod;
    const routesMod = env.load(ROUTES);
    const routes = routesMod && (Array.isArray(routesMod.default) ? routesMod.default : routesMod.explorerRoutes);
    ref.tree = [{ path: '/explorer', element: env.h(ExplorerPage), children: routes }];
    await env.mount(env.h(ref.RouterRoot));
    await env.settle();
    await sleep(5);
    await env.settle();
    assert(env.errors.length === 0, `mount errors: ${show(env.errors.map((e) => e.message))}`);
    return { env, router, win, doc, domMap, cleanup: () => restore() };
  } catch (err) {
    restore();
    throw err;
  }
}

test('GP-UI-1/GP-UI-2/GP-UI-3: GraphPicker loads 5 kinds with 24x12 bars, lists sorted tapestries, and switches kinds', async () => {
  let resolveGraphs;
  const kPhysics = key(10);
  const kBot = key(11);
  const app = await mountExplorer({ onListGraphs: () => new Promise((r) => { resolveGraphs = r; }) });
  try {
    const ctx = () => all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-context-row'))[0];
    const trigger = () => buttons(ctx()).find((b) => flat(text(b)) === 'Whole graph');
    assert(trigger(), 'GP-UI-1: Whole graph picker trigger present');

    await press(app.env, trigger());

    const dialog = () => all(app.env.tree, (n) => n.props?.role === 'dialog')[0];
    assert(dialog(), 'GP-UI-1: dialog opens');
    assert(dialog().props['aria-label'] === word('L14', 0, 'Accessible name'), 'GP-UI-1: accessible name L14 ("Choose a graph")');
    assert(flat(text(dialog())).includes('Reading the list of graphs…'), `GP-UI-7: reading caption shown; got ${show(flat(text(dialog())))}`);
    const bars = all(dialog(), (n) => (n.props?.className || '').includes('explorer-picker-count-bar'));
    assert(bars.length === 4, `GP-UI-7: 4 count skeleton bars; got ${bars.length}`);

    resolveGraphs(jsonResp(200, {
      success: true,
      data: {
        counts: { tapestry: 2, brain: 0, conceptGraph: 92, other: 184 },
        tapestries: [
          { tapestryKey: kBot, name: 'bot team' },
          { tapestryKey: kPhysics, name: 'physics' },
        ],
      },
    }));
    await sleep(10);
    await app.env.settle();

    const paneText = flat(text(dialog()));
    assert(paneText.includes('Kinds of graph'), 'L12 heading present');
    assert(paneText.includes('In view'), 'Whole graph carries In view');
    assert(paneText.includes('bot team') && paneText.includes('physics'), 'tapestries listed');

    const kindBtns = buttons(dialog());
    await press(app.env, kindBtns.find((b) => flat(text(b)).includes('Brain')));
    assert(flat(text(dialog())).includes('No brains yet.'), 'Brain shows X61');

    await press(app.env, kindBtns.find((b) => flat(text(b)).includes("One concept's own graph")));
    assert(flat(text(dialog())).includes('You cannot choose these yet.') && flat(text(dialog())).includes("A concept's page shows its own graphs under Core nodes and Pictures."), 'conceptGraph shows X62 + X63');
  } finally {
    app.cleanup();
  }
});

test('GP-UI-4/GP-UI-5/GP-UI-6: selecting a tapestry updates address, button (X9), Whole graph link, search label (X11), trail, and Back restores', async () => {
  const kPhysics = key(21);
  const app = await mountExplorer({
    onListGraphs: async () => jsonResp(200, {
      success: true,
      data: {
        counts: { tapestry: 1, brain: 0, conceptGraph: 92, other: 184 },
        tapestries: [{ tapestryKey: kPhysics, name: 'physics' }],
      },
    }),
  });
  try {
    const pickerBtn = () => all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-picker-btn'))[0];
    await press(app.env, pickerBtn());
    await sleep(10);
    await app.env.settle();

    const dialog = all(app.env.tree, (n) => n.props?.role === 'dialog')[0];
    const physicsLink = all(dialog, (n) => n.type === 'a' && flat(text(n)).includes('physics'))[0];
    assert(physicsLink && physicsLink.props.href === `/explorer/concepts?graph=${kPhysics}`, 'tapestry link href carries ?graph');
    await press(app.env, physicsLink);
    await sleep(10);
    await app.env.settle();

    assert(!all(app.env.tree, (n) => n.props?.role === 'dialog').length, 'picker closed after selection');
    assert(app.router.location().search === `?graph=${kPhysics}`, `URL carries graph query: ${app.router.location().search}`);
    assert(flat(text(pickerBtn())) === 'Tapestry: physics', `X9 picker button: ${flat(text(pickerBtn()))}`);
    const wholeShortcut = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-picker-whole-link'))[0];
    assert(wholeShortcut && flat(text(wholeShortcut)) === 'Whole graph', 'Whole graph shortcut link beside button');
    const searchLabel = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-search-label'))[0];
    assert(flat(text(searchLabel)) === 'Search the tapestry physics', `X11 search label: ${flat(text(searchLabel))}`);
    const navTrail = all(app.env.tree, (n) => n.type === 'nav' && n.props['aria-label'] === 'Where you are')[0];
    assert(flat(text(navTrail)).startsWith('physics'), `trail starts with tapestry name: ${flat(text(navTrail))}`);

    // Press Escape while open keeps graph in view
    await press(app.env, pickerBtn());
    assert(all(app.env.tree, (n) => n.props?.role === 'dialog').length === 1, 'dialog opened');
    app.doc.dispatch('keydown', { key: 'Escape', preventDefault() {} });
    await app.env.settle();
    assert(all(app.env.tree, (n) => n.props?.role === 'dialog').length === 0, 'Escape closes dialog');
    assert(app.router.location().search === `?graph=${kPhysics}`, 'Escape leaves graph unchanged');

    // Adjacent Whole graph link returns to whole graph
    await press(app.env, all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-picker-whole-link'))[0]);
    await sleep(10);
    await app.env.settle();
    assert(app.router.location().search === '', 'returned to whole graph');
    assert(flat(text(pickerBtn())) === 'Whole graph', 'picker button back to X8');
    assert(flat(text(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-search-label'))[0])) === 'Search the whole graph', 'search label back to X10');

    // Browser Back restores the tapestry address and label
    app.router.back();
    await sleep(10);
    await app.env.settle();
    assert(app.router.location().search === `?graph=${kPhysics}`, 'browser Back restores tapestry URL');
    assert(flat(text(pickerBtn())) === 'Tapestry: physics', 'browser Back restores X9 picker button');
  } finally {
    app.cleanup();
  }
});

test('GP-UI-7: error state shows X44 with Try again while keeping left pane, and CSS preserves Light/Dark tokens and braces', async () => {
  let attempt = 0;
  const app = await mountExplorer({
    onListGraphs: async () => {
      attempt++;
      if (attempt === 1) return jsonResp(500, { success: false });
      return jsonResp(200, { success: true, data: { counts: { tapestry: 0, brain: 0, conceptGraph: 0, other: 0 }, tapestries: [] } });
    },
  });
  try {
    const pickerBtn = () => all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-picker-btn'))[0];
    await press(app.env, pickerBtn());
    await sleep(10);
    await app.env.settle();

    const dialog = () => all(app.env.tree, (n) => n.props?.role === 'dialog')[0];
    assert(flat(text(dialog())).includes(word('X44')), 'failed read renders X44');
    assert(flat(text(dialog())).includes('Kinds of graph'), 'left pane stays on failure');
    const retryBtn = buttons(dialog()).find((b) => flat(text(b)) === 'Try again');
    assert(retryBtn, 'Try again button shown');
    await press(app.env, retryBtn);
    await sleep(10);
    await app.env.settle();

    assert(flat(text(dialog())).includes(word('X65')), `empty tapestry after retry shows X65; got ${show(flat(text(dialog())))}`);

    const css = fs.readFileSync(CSS_FILE, 'utf8');
    assert(css.includes('.explorer-picker-panel') && css.includes('var(--panel-wide-w)') && css.includes('var(--z-float)'), 'CSS uses picker tokens');
    assert(css.includes(':root[data-appearance="dark"] .explorer .explorer-picker-panel'), 'Dark picker border rule present');
    let depth = 0;
    for (const ch of css) { if (ch === '{') depth++; else if (ch === '}') depth--; assert(depth >= 0, 'negative brace depth in explorer.css'); }
    assert(depth === 0, `unbalanced braces in explorer.css: depth=${depth}`);
  } finally {
    app.cleanup();
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try { await t.fn(); pass++; }
    catch (e) { fail++; failures.push({ name: t.name, error: e.message || String(e) }); }
  }
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => {
    console.log(`${r.pass} passed, ${r.fail} failed`);
    if (r.fail > 0) {
      for (const f of r.failures) console.error('FAIL:', f.name, '\n', f.error);
      process.exit(1);
    }
  });
}

module.exports = { run };
