'use strict';
/**
 * tapestry-explorer-search-tapestries #1: SearchBox, SearchPanel, SearchResultRow, SearchResultsPage, and NoNode
 * focus handoff rendered through ExplorerPage and explorerRoutes in Node via test/helpers/jsxRender.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0003-search-and-the-results-page.md (Decisions 3 & 4)
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.test-plan.md
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const PAGE_FILE = path.join(EXPLORER, 'ExplorerPage.jsx');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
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
    const params = {};
    let ok2 = true;
    let splat = false;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); splat = true; break; }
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
    const key = x.props.id ? `id:${x.props.id}` : x;
    let dom = domMap.get(key);
    if (!dom) {
      dom = {
        value: x.props.value || '',
        focus() { doc.activeElement = dom; },
        blur() { if (doc.activeElement === dom) doc.activeElement = doc.body; },
        addEventListener() {}, removeEventListener() {},
        contains() { return false; },
        getBoundingClientRect: () => ({ top: 0, left: 0, right: 240, bottom: 44, width: 240, height: 44 }),
      };
      domMap.set(key, dom);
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
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {}, setAttribute() {}, removeAttribute() {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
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

function buildResults(n, q) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push({
      tapestryKey: key(1000 + i),
      address: `item:${i}`,
      author: 'aa'.repeat(32),
      name: i === 1 ? 'Physics' : `Physics term ${i}`,
      own: true,
      kind: i === 1 ? 'concept' : 'word',
      hasSuperset: true,
      concepts: i === 1 ? [] : [{ tapestryKey: key(1001), name: 'physics' }],
      places: i === 1 ? ['Description', 'definition', 'aliases'] : ['Name'],
      passage: i === 1 ? 'Physics studies matter and geons.' : `Physics term ${i} holds ${q}.`,
    });
  }
  return out;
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

async function mountExplorer({ start = '/explorer/concepts', responder } = {}) {
  const searchBoxFile = path.join(EXPLORER, 'SearchBox.jsx');
  assert(fs.existsSync(searchBoxFile), 'ui/src/pages/explorer/SearchBox.jsx does not exist yet');

  const fetchFn = async (url) => {
    const s = typeof url === 'string' ? url : (url && url.url) || String(url);
    if (s.includes('/api/auth/user-classification')) {
      return jsonResp(200, { success: true, classification: 'owner', pubkey: 'aa'.repeat(32) });
    }
    if (s.includes('/api/tapestry/graph/list-concepts')) {
      return jsonResp(200, { success: true, data: { conceptCount: 1, concepts: [{ tapestryKey: key(1001), name: 'physics', own: true, sets: 1, properties: 1, elements: 30, description: 'Physics concept.' }], counts: { total: 1, underWord: 1, outsideWord: 0, noSuperset: 0 }, cursor: null } });
    }
    if (s.includes('/api/tapestry/graph/list-tapestries')) {
      return jsonResp(200, { success: true, data: { tapestries: [] } });
    }
    if (s.includes('/api/tapestry/graph/describe-concept')) {
      return jsonResp(200, { success: true, data: { concept: { tapestryKey: key(1001), name: 'physics', description: 'Physics concept.' } } });
    }
    if (s.includes('/api/tapestry/graph/list-core-nodes')) {
      return jsonResp(200, { success: true, data: { coreNodes: [], missing: [], total: 0, cursor: null } });
    }
    if (s.includes('/api/tapestry/graph/list-validation-nodes')) {
      return jsonResp(404, { code: 'unknown-node', error: 'missing' });
    }
    if (s.includes('/api/tapestry/graph/resolve')) {
      return jsonResp(200, { success: true, data: { candidates: [] } });
    }
    if (s.includes('/api/tapestry/graph/search-explorer')) {
      if (responder) return responder(s);
      const u = new URL(s, `https://${HOST}`);
      const q = u.searchParams.get('q') || '';
      const limit = Number(u.searchParams.get('limit') || 25);
      const offset = Number(u.searchParams.get('offset') || 0);
      if (q === 'zzzempty') return jsonResp(200, { success: true, data: { q, words: [q], offset, limit, total: 0, complete: true, offloaded: 0, pov: { name: 'everyone' }, results: [] } });
      const allRows = buildResults(30, q);
      return jsonResp(200, { success: true, data: { q, words: [q], offset, limit, total: allRows.length, complete: true, offloaded: 0, pov: { name: 'everyone' }, results: allRows.slice(offset, offset + limit) } });
    }
    if (s.includes('/api/tapestry/graph/check-node') || s.includes('/api/tapestry/graph/describe-non-word')) {
      return jsonResp(404, { code: 'unknown-node', error: 'Not found' });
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

const hasClass = (n, cls) => String(n && n.props && n.props.className || '').split(/\s+/).includes(cls);

async function typeIntoSearch(app, value) {
  const input = all(app.env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
  assert(input, 'context row holds search input');
  input.props.onChange({ target: { value } });
  await app.env.settle();
  await sleep(10);
  await app.env.settle();
  return all(app.env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
}

test('SE-UI-1: context row has X10 label, no placeholder, X56 for 1 char, up to 8 rows + X213, keyboard navigation & Esc', async () => {
  const app = await mountExplorer();
  try {
    const label = all(app.env.tree, (n) => n.type === 'label' && n.props.htmlFor === 'explorer-search-input')[0];
    assert(label && text(label).trim() === word('X10'), `X10 visible label: ${show(label && text(label))}`);
    const input = all(app.env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
    assert(input && input.props.placeholder === undefined, 'search box holds NO placeholder attribute');

    await typeIntoSearch(app, 'p');
    const panel1 = all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel'))[0];
    assert(panel1 && text(panel1).includes(word('X56')), `1 char shows X56: ${show(panel1 && text(panel1))}`);

    await typeIntoSearch(app, 'phys');
    await app.env.settle();
    const panel2 = all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel'))[0];
    assert(panel2 && panel2.props['aria-label'] === 'Search results for “phys”', `L6 accessible name: ${show(panel2 && panel2.props['aria-label'])}`);
    const rows = all(panel2, (n) => hasClass(n, 'explorer-search-row'));
    assert(rows.length === 8, `panel lists up to 8 rows; got ${rows.length}`);
    assert(text(panel2).includes(word('X213')), 'panel ends with Open the results page (X213)');

    // ArrowDown marks first row, Esc closes panel
    const inp2 = all(app.env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
    inp2.props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
    await app.env.settle();
    const marked = all(app.env.tree, (n) => hasClass(n, 'explorer-search-row-marked'));
    assert(marked.length === 1, 'ArrowDown marks first result row');
    inp2.props.onKeyDown({ key: 'Escape', preventDefault() {} });
    await app.env.settle();
    assert(all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel')).length === 0, 'Esc closes panel');
  } finally {
    app.cleanup();
  }
});

test('SE-UI-2 & SE-UI-3: result row displays X54 all places, highlighted passage, no route & rule(f) destination trail', async () => {
  const app = await mountExplorer();
  try {
    await typeIntoSearch(app, 'phys');
    await app.env.settle();
    const panel = all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel'))[0];
    assert(text(panel).includes('Found in: Description, definition, aliases'), `X54 lists all places: ${show(text(panel))}`);
    const hits = all(panel, (n) => n.type === 'mark' && hasClass(n, 'explorer-search-hit'));
    assert(hits.length > 0, 'matched term wrapped in <mark class="explorer-search-hit">');
    assert(!text(panel).includes(word('X69')), 'no Preview button on search rows');
    const firstLink = all(panel, (n) => n.type === 'a' && hasClass(n, 'explorer-search-row-name'))[0];
    assert(firstLink && !String(firstLink.props.href).includes('route='), `no route on search result href: ${show(firstLink && firstLink.props.href)}`);
    await press(app.env, firstLink);
    assert(!app.router.here().includes('route='), 'destination opened without route');
  } finally {
    app.cleanup();
  }
});

test('SE-UI-4: Results page P12 (/explorer/search?q=phys) renders K25, X52, X53, 25 rows + Previous/Next, trail Whole graph > Search', async () => {
  const app = await mountExplorer({ start: '/explorer/search?q=phys' });
  try {
    const main = all(app.env.tree, (n) => n.type === 'main')[0];
    const mt = text(main);
    assert(mt.includes('Search · the whole graph'), `K25 kind line: ${show(mt)}`);
    assert(mt.includes('Results for “phys”'), `X52 heading: ${show(mt)}`);
    assert(mt.includes('30 results in the whole graph'), `X53 total: ${show(mt)}`);
    const rows = all(main, (n) => hasClass(n, 'explorer-search-row'));
    assert(rows.length === 25, `25 rows on page 1; got ${rows.length}`);
    assert(mt.includes('Previous') && mt.includes('Next'), 'X71 pager controls shown');
    assert(!mt.includes(word('X69')), 'no Preview on results page rows');
    const toggle = all(app.env.tree, (n) => hasClass(n, 'explorer-list-toggle'));
    assert(toggle.length === 0, 'list toggle absent on results page');
    const nav = all(app.env.tree, (n) => n.type === 'nav' && n.props['aria-label'] === word('X12'))[0];
    assert(text(nav).includes('Whole graph') && text(nav).includes('Search “phys”'), `trail reads Whole graph > Search “phys”: ${show(text(nav))}`);

    const nextBtn = buttons(main).find((b) => text(b).trim() === 'Next');
    assert(nextBtn, 'Next button present');
    await press(app.env, nextBtn);
    await app.env.settle();
    await sleep(10);
    await app.env.settle();
    const rows2 = all(all(app.env.tree, (n) => n.type === 'main')[0], (n) => hasClass(n, 'explorer-search-row'));
    assert(rows2.length === 5, `5 remaining rows on page 2; got ${rows2.length}`);
  } finally {
    app.cleanup();
  }
});

test('SE-UI-5 & SE-UI-6: pasted tapestryKey shows X55 first row opening without route; NoNode "Search the whole graph" focuses input without moving', async () => {
  const sampleKey = 'deadbeef-cafe-4bad-8f00-0000000abcde';
  const app = await mountExplorer({ start: `/explorer/node/${sampleKey}` });
  try {
    const noNode = all(app.env.tree, (n) => hasClass(n, 'explorer-no-node'))[0];
    assert(noNode, 'NoNode card rendered');
    const searchFocusBtn = buttons(noNode).find((b) => text(b).trim() === word('X51', 1));
    assert(searchFocusBtn, 'X51[1] "Search the whole graph" button rendered on NoNode');
    await press(app.env, searchFocusBtn);
    assert(app.router.here() === `/explorer/node/${sampleKey}`, 'D56: address stays on not-found page');
    const input = all(app.env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
    const dom = app.domMap.get(`id:${input.props.id}`);
    assert(app.doc.activeElement === dom, 'D56: cursor focus placed in context-row search box');

    await typeIntoSearch(app, `tapestry:${sampleKey}`);
    const panel = all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel'))[0];
    const firstKeyLink = all(panel, (n) => n.type === 'a' && text(n).includes(word('X55')))[0];
    assert(firstKeyLink && firstKeyLink.props.href === `/explorer/node/${sampleKey}`, `X55 key link without route: ${show(firstKeyLink && firstKeyLink.props.href)}`);
  } finally {
    app.cleanup();
  }
});

test('SE-UI-7: designed states B34 — loading (X57 + 3 skeletons keeping previous results), failure (X42 + X33), and empty (X58)', async () => {
  let mode = 'fail';
  let pendingResolve = null;
  const app = await mountExplorer({
    start: '/explorer/search?q=phys',
    responder: async (url) => {
      if (mode === 'hold') {
        return new Promise((resolve) => { pendingResolve = resolve; });
      }
      if (mode === 'ok') {
        const u = new URL(url, `https://${HOST}`);
        const q = u.searchParams.get('q') || '';
        const rows = buildResults(2, q);
        return jsonResp(200, { success: true, data: { q, words: [q], offset: 0, limit: 25, total: 2, results: rows } });
      }
      if (mode === 'fail') return jsonResp(503, { error: 'Graph unavailable' });
      return jsonResp(200, { success: true, data: { q: 'zzzempty', words: ['zzzempty'], offset: 0, limit: 25, total: 0, results: [] } });
    },
  });
  try {
    const mainFail = all(app.env.tree, (n) => n.type === 'main')[0];
    assert(text(mainFail).includes(word('X42')) && text(mainFail).includes(word('X33')), `X42 + Try again shown on failure: ${show(text(mainFail))}`);
    mode = 'ok';
    await typeIntoSearch(app, 'ph');
    mode = 'hold';
    const inp = all(app.env.tree, (n) => n.type === 'input' && n.props.type === 'search')[0];
    inp.props.onChange({ target: { value: 'phys' } });
    await app.env.settle();
    const panelLoading = all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel'))[0];
    assert(text(panelLoading).includes('Searching the whole graph…'), `X57 shown while loading: ${show(text(panelLoading))}`);
    assert(all(panelLoading, (n) => hasClass(n, 'explorer-search-skeleton-row')).length === 3, '3 skeleton rows shown while loading');
    assert(all(panelLoading, (n) => hasClass(n, 'explorer-search-row')).length === 2, 'earlier results stay visible while loading');
    if (pendingResolve) pendingResolve(jsonResp(200, { success: true, data: { q: 'phys', words: ['phys'], offset: 0, limit: 8, total: 2, results: buildResults(2, 'phys') } }));
    await app.env.settle();

    mode = 'empty';
    await typeIntoSearch(app, 'zzzempty');
    const panelEmpty = all(app.env.tree, (n) => hasClass(n, 'explorer-search-panel'))[0];
    assert(text(panelEmpty).includes('Nothing in the whole graph matches “zzzempty”'), `X58 empty state shown: ${show(text(panelEmpty))}`);
  } finally {
    app.cleanup();
  }
});

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${err.message}`);
      failures.push({ name: t.name, message: err.message });
      failed++;
    }
  }
  console.log(`\ntapestry-explorer-search: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
