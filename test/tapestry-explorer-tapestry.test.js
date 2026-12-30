'use strict';
/**
 * tapestry-explorer-search-tapestries #4: Tapestry page (`K2`, `Concepts`, `Nodes` + `In by`, `Picture` + `X187`,
 * tapestry-scoped Search + `X59`, `X157` link, 404 `<NoNode />`, and CSS tokens), and its Health Audit tab, rendered in Node via
 * `test/helpers/jsxRender.js`.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0005-a-tapestry-as-the-graph-in-view-and-its-page.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.test-plan.md
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const PAGE_FILE = path.join(EXPLORER, 'ExplorerPage.jsx');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORD_PART = path.join(EXPLORER, 'WordPartBlock.jsx');
const CSS_FILE = path.join(EXPLORER, 'explorer.css');
const HOST = 'home.tapestry.example';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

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
    const m = c && c.matches ? c.matches[c.depth] : { pathnameBase: '/explorer' };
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
  const module = {
    __esModule: true,
    Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => { const c = useRoute(); return { ...(c && c.matches[c.depth] ? c.matches[c.depth].params : {}) }; },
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
    useNavigate: () => (to, options) => {
      if (typeof to === 'number') { if (to < 0) r.back(); return; }
      r.go(resolveTo(to, useRoute()), options);
    },
  };
  function RouterRoot() {
    const [, setTick] = ref.React.useState(0);
    ref.React.useEffect(() => r.subscribe(() => setTick((n) => n + 1)), []);
    const loc = r.location();
    const matches = matchRoutes(ref.tree, loc.pathname);
    if (!matches || !matches.length) return null;
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}

function attachRefs(tree, domMap, doc, currentTab = null) {
  const stack = [tree];
  while (stack.length) {
    const x = stack.pop();
    if (!x || typeof x !== 'object') continue;
    if (Array.isArray(x.children)) x.children.forEach((c) => stack.push(c));
    if (!x.props || !x.props.ref) continue;
    const k = `${x.type}:${x.props.id || ''}:${x.props.className || ''}`;
    let dom = domMap.get(k);
    if (!dom) {
      dom = {
        scrollHeight: 20, clientHeight: 20, scrollTop: 0, value: x.props.value || '',
        focus() { doc.activeElement = dom; },
        blur() { if (doc.activeElement === dom) doc.activeElement = doc.body; },
        addEventListener() {}, removeEventListener() {},
        contains() { return false; },
        querySelector: (s) => (s === '[aria-current="page"]' ? currentTab : null),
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

function fakeWindow(fetchFn, width = 1280) {
  const listeners = new Map();
  const own = new Map();
  const doc = {
    documentElement: { clientWidth: width, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {}, setAttribute() {}, removeAttribute() {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null,
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener(type, fn) { const s = listeners.get(type); if (s) s.delete(fn); },
    dispatch(type, evt) { const s = listeners.get(type); if (s) for (const fn of [...s]) fn(evt); },
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  doc.activeElement = doc.body;
  const win = {
    document: doc, fetch: fetchFn, innerWidth: width, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer', search: '', hash: '', href: `https://${HOST}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }),
    addEventListener(type, fn) { if (!own.has(type)) own.set(type, new Set()); own.get(type).add(fn); },
    removeEventListener(type, fn) { const s = own.get(type); if (s) s.delete(fn); },
    dispatch(type, evt) { for (const fn of [...(own.get(type) || [])]) fn(evt); },
    setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}

const jsonResp = (status, body) => {
  const res = {
    ok: status >= 200 && status < 300, status,
    headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
  res.clone = () => res;
  return res;
};

const kPhysics = key(10);
const kEmpty = key(20);
const kMissingTap = key(30);
const kErrorTap = key(40);
const kDownTap = key(50);
const kWordRoot = key(1);
const kMs = key(101);
const kGl = key(102);
const kProp = key(201);
const kEl = key(301);

function physicsPayload() {
  return {
    pov: { name: 'everyone', observer: null, cutoff: null, scored: 0 },
    tapestry: {
      tapestryKey: kPhysics,
      name: 'physics',
      address: '39999:aa:physics',
      author: 'aa'.repeat(32),
      own: true,
      description: 'Physics program description.',
    },
    word: kWordRoot,
    wordKey: kWordRoot,
    concepts: [
      {
        tapestryKey: kGl, name: 'physics glossary entry', address: '39998:aa:gl', author: 'aa'.repeat(32), own: true,
        names: { singular: 'physics glossary entry', plural: 'physics glossary entries' },
        hasSuperset: true, description: 'Glossary entries.',
        counts: { sets: 1, properties: 0, elements: 1, leftOut: 0 },
        placement: { reading: 'reaches-word', chain: [{ tapestryKey: kWordRoot, name: 'word' }], steps: [] },
      },
      {
        tapestryKey: kMs, name: 'physics manuscript', address: '39998:aa:ms', author: 'aa'.repeat(32), own: true,
        names: { singular: 'physics manuscript', plural: 'physics manuscripts' },
        hasSuperset: true, description: 'Manuscripts.',
        counts: { sets: 2, properties: 2, elements: 1, leftOut: 0 },
        placement: { reading: 'reaches-word', chain: [{ tapestryKey: kWordRoot, name: 'word' }], steps: [] },
      },
    ],
    nodes: [
      {
        tapestryKey: kGl, name: 'physics glossary entry', address: '39998:aa:gl', author: 'aa'.repeat(32), own: true,
        labels: ['ConceptHeader', 'TapestryNode'], kind: 'word', workedOutName: null,
        concepts: [{ tapestryKey: kWordRoot, name: 'word' }], description: 'Glossary entries.', inBy: 'tapestry-list',
      },
      {
        tapestryKey: kProp, name: 'entryRef', address: '39999:aa:prop', author: 'aa'.repeat(32), own: true,
        labels: ['ListItem', 'Property', 'TapestryNode'], kind: 'word', workedOutName: null,
        concepts: [{ tapestryKey: kMs, name: 'physics manuscript' }], description: null, inBy: 'concept-graph',
      },
      {
        tapestryKey: kEl, name: 'Backscattering', address: '39999:aa:el', author: 'aa'.repeat(32), own: true,
        labels: ['ListItem', 'TapestryNode'], kind: 'word', workedOutName: null,
        concepts: [{ tapestryKey: kGl, name: 'physics glossary entry' }], description: null, inBy: 'class-thread',
      },
    ],
    missing: [{ slug: 'relatedmanuscripts-4e280cae', uuid: '39998:aa:missing' }],
    labels: [
      { label: 'ConceptHeader', count: 1 },
      { label: 'ListItem', count: 2 },
      { label: 'Property', count: 1 },
      { label: 'TapestryNode', count: 3 },
    ],
    picture: {
      pov: { name: 'everyone', observer: null, cutoff: null, scored: 0 },
      kept: 2,
      leftOut: 0,
      pairs: [
        { concept: { tapestryKey: kGl, name: 'physics glossary entry', own: true }, superset: { tapestryKey: key(501), name: 'gl sup', own: true }, ownProperties: [] },
        { concept: { tapestryKey: kMs, name: 'physics manuscript', own: true }, superset: { tapestryKey: key(502), name: 'ms sup', own: true }, ownProperties: [] },
      ],
      relationships: [],
      joins: [
        {
          concepts: [kGl, kMs],
          items: [
            { kind: 'property', type: 'ENUMERATES', from: { tapestryKey: key(501), name: 'gl sup' }, to: { tapestryKey: kProp, name: 'entryRef' }, fromConcept: kGl, toConcept: kMs, inTapestry: true },
            { kind: 'property', type: 'ENUMERATES', from: { tapestryKey: key(502), name: 'ms sup' }, to: { tapestryKey: key(202), name: 'glRef' }, fromConcept: kMs, toConcept: kGl, inTapestry: false },
          ],
        },
      ],
    },
  };
}

function emptyPayload() {
  return {
    pov: { name: 'everyone', observer: null, cutoff: null, scored: 0 },
    tapestry: { tapestryKey: kEmpty, name: 'empty tapestry', address: '39999:aa:empty', author: 'aa'.repeat(32), own: true, description: null },
    word: kWordRoot,
    wordKey: kWordRoot,
    concepts: [],
    nodes: [],
    missing: [],
    labels: [],
    picture: { pov: { name: 'everyone', observer: null, cutoff: null, scored: 0 }, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] },
  };
}

async function mountExplorer({ start = `/explorer/concepts?graph=${kPhysics}`, onSearch, physics = physicsPayload(), who = 'owner', stubs = () => ({}), answer = null, width = 1280, observer = null, currentTab = null } = {}) {
  const searchCalls = [];
  const fetchFn = async (url) => {
    const s = typeof url === 'string' ? url : (url && url.url) || String(url);
    const given = answer && answer(s);
    if (given) return given;
    if (s.includes('/api/auth/user-classification')) {
      return jsonResp(200, { success: true, classification: who, pubkey: 'aa'.repeat(32) });
    }
    if (s.includes('/api/tapestry/graph/list-graphs')) {
      return jsonResp(200, {
        success: true,
        data: {
          counts: { tapestry: 2, brain: 0, conceptGraph: 0, other: 0 },
          tapestries: [
            { tapestryKey: kEmpty, name: 'empty tapestry' },
            { tapestryKey: kPhysics, name: 'physics' },
          ],
        },
      });
    }
    if (s.includes('/api/tapestry/graph/describe-tapestry')) {
      if (s.includes(kPhysics)) return jsonResp(200, { success: true, data: physics });
      if (s.includes(kEmpty)) return jsonResp(200, { success: true, data: emptyPayload() });
      if (s.includes(kMissingTap)) return jsonResp(404, { success: false, error: { code: 'unknown-node' } });
      if (s.includes(kErrorTap)) return jsonResp(500, { success: false });
      if (s.includes(kDownTap)) return jsonResp(503, { success: false, error: 'neo4j unavailable', code: 'service-unavailable' });
    }
    if (s.includes('/api/tapestry/graph/search-explorer')) {
      searchCalls.push(s);
      if (onSearch) return onSearch(s);
      return jsonResp(200, { success: true, data: { q: 'photon', words: ['photon'], offset: 0, limit: 25, total: 0, complete: true, offloaded: 0, pov: { name: 'everyone' }, results: [] } });
    }
    return jsonResp(200, { success: true, data: {} });
  };

  const { win, doc } = fakeWindow(fetchFn, width);
  const router = makeRouter(start);
  const ref = { router, React: null, tree: null };
  const domMap = new Map();
  const restore = install({ window: win, document: doc, fetch: fetchFn, ResizeObserver: observer || win.ResizeObserver });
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
          ...stubs(h),
        };
      },
      onCommit: (tree) => attachRefs(tree, domMap, doc, currentTab),
    });
    ref.React = env.React;
    const PageMod = env.load(PAGE_FILE);
    const ExplorerPage = PageMod.default || PageMod;
    const routesMod = env.load(ROUTES);
    const routes = routesMod && (Array.isArray(routesMod.default) ? routesMod.default : routesMod.explorerRoutes);
    ref.tree = [{ path: '/explorer', element: env.h(ExplorerPage), children: routes }];
    await env.mount(env.h(ref.RouterRoot));
    await env.settle();
    await sleep(10);
    await env.settle();
    assert(env.errors.length === 0, `mount errors: ${show(env.errors.map((e) => e.message))}`);
    return { env, router, doc, win, searchCalls, cleanup: () => restore() };
  } catch (err) {
    restore();
    throw err;
  }
}

const go = async (app, url) => {
  app.router.go(url);
  await sleep(15);
  await app.env.settle();
};

test('TAP-UI-1: Tapestry Concepts page shows K2 head, tabs, member concepts, counts, and empty L16', async () => {
  const app = await mountExplorer({ start: `/explorer/concepts?graph=${kPhysics}` });
  try {
    const out = flat(text(app.env.tree));
    assert(out.includes('physics · a tapestry, a group of concepts woven together'), 'K2 kind line');
    assert(out.includes('Physics program description.'), 'tapestry description');
    assert(out.includes('2 concepts'), 'L20 2 concepts total');
    assert(out.includes('physics glossary entry') && out.includes('physics manuscript'), 'member concepts rendered');
    const navs = all(app.env.tree, (n) => n.type === 'nav' && n.props && n.props.className === 'explorer-tabs');
    assert(navs.length === 1 && navs[0].props['aria-label'] === 'Tabs of physics', `L4 aria-label: ${show(navs[0] && navs[0].props)}`);
    const tabTexts = all(navs[0], (n) => n.type === 'a').map((a) => flat(text(a)));
    assert(show(tabTexts) === show(['Concepts', 'Nodes', 'Picture', 'Health Audit']), `only 4 tabs: ${show(tabTexts)}`);

    await go(app, `/explorer/concepts?graph=${kEmpty}`);
    const emptyOut = flat(text(app.env.tree));
    assert(emptyOut.includes('No concepts yet.'), 'L16 empty title');
    assert(emptyOut.includes('The concepts of the tapestry empty tapestry will show here.'), 'L16 body');
  } finally {
    app.cleanup();
  }
});

test('TAP-UI-2: Tapestry Nodes tab shows CP9, L22 label buttons, In by hint, X175 missing row (no link/preview), and X176 total', async () => {
  const app = await mountExplorer({ start: `/explorer/nodes?graph=${kPhysics}` });
  try {
    const out = flat(text(app.env.tree));
    assert(out.includes('What this tapestry holds, and what brings each node in.'), 'CP9 caption');
    assert(out.includes("the tapestry's list") && out.includes("a concept's graph") && out.includes('a class thread'), 'X173 provenance values');
    assert(out.includes('Not in this graph · relatedmanuscripts-4e280cae'), 'X175 missing row');
    assert(out.includes('4 listed, 3 in this graph'), 'X176 total line');

    const labelBtns = all(app.env.tree, (n) => n.type === 'button' && n.props && n.props.className === 'explorer-choice body-small');
    const propBtn = labelBtns.find((b) => flat(text(b)).startsWith('Property'));
    assert(propBtn && flat(text(propBtn)) === 'Property · property nodes', `L22 no count: ${show(propBtn && flat(text(propBtn)))}`);

    const missingRow = all(app.env.tree, (n) => n.type === 'tr' && text(n).includes('Not in this graph'));
    assert(missingRow.length === 1, 'missing row present');
    assert(all(missingRow[0], (n) => n.type === 'a').length === 0, 'missing row has no link');
    assert(all(missingRow[0], (n) => n.type === 'button' && text(n).includes('Preview')).length === 0, 'missing row has no Preview button');

    const inByBtn = all(app.env.tree, (n) => n.type === 'button' && n.props && n.props.className === 'caption explorer-inby-btn');
    assert(inByBtn.length === 1, 'In by button present');
    await press(app.env, inByBtn[0]);
    await app.env.settle();
    assert(flat(text(app.env.tree)).includes("A tapestry holds the nodes its own list names, the nodes each concept's graphs list, and each concept's class thread to any depth."), 'X174 hint toggles open');

    await go(app, `/explorer/nodes?graph=${kEmpty}`);
    const emptyOut = flat(text(app.env.tree));
    assert(emptyOut.includes('No nodes yet.') && emptyOut.includes('The nodes of the tapestry empty tapestry will show here.'), 'L17 empty state');
  } finally {
    app.cleanup();
  }
});

test('TAP-UI-2b [node-reduction-verdict #2, AC10]: a tapestry\'s Nodes tab shows an Atom as "Atom", a link to its page, and a value node as "tapestry value", its value in plain text with no link and no "Preview"', async () => {
  const kAtom = key(790);
  const bare = (tapestryKey, kind, label) => ({ tapestryKey, name: null, address: null, author: null, own: true, labels: [label, 'TapestryNode'].sort(), kind, workedOutName: null, concepts: [], description: null, inBy: 'class-thread' });
  const physics = physicsPayload();
  physics.nodes.push(bare(kAtom, 'atom', 'Atom'), bare('Holland Lop', 'tapestry-value', 'TapestryValue'));
  const app = await mountExplorer({ start: `/explorer/nodes?graph=${kPhysics}`, physics });
  try {
    const rowOf = (words) => all(app.env.tree, (n) => n.type === 'tr' && flat(text(n)).includes(words))[0];
    const read = (row) => [all(row, (n) => n.type === 'a').map((a) => a.props.href.split('?')[0]), all(row, (n) => n.type === 'button' && flat(text(n)) === 'Preview').length];
    const [atom, value] = [rowOf('Atom'), rowOf('Holland Lop')];
    assert(atom && show(read(atom)) === show([[`/explorer/node/${kAtom}`], 1]), `the Atom's row: "Atom", a link to its page and a Preview (ADR node-reduction-verdict/0002 Decisions 8 and 9); got ${show(atom && [flat(text(atom)), read(atom)])}`);
    assert(value && flat(text(value)).includes('tapestry value') && show(read(value)) === show([[], 0]), `the value's row: its value as its name, "tapestry value", no link, no Preview; got ${show(value && [flat(text(value)), read(value)])}`);
  } finally {
    app.cleanup();
  }
});

test('TAP-UI-3: Tapestry Picture tab shows joins with X187 preview, empty X190, and failed X45', async () => {
  const app = await mountExplorer({ start: `/explorer/picture?graph=${kPhysics}` });
  try {
    const joinBtns = all(app.env.tree, (n) => n.type === 'button' && n.props && n.props['aria-label'] && n.props['aria-label'].includes('joined through'));
    assert(joinBtns.length >= 1, 'dashed join interactive target present');
    await press(app.env, joinBtns[0]);
    await app.env.settle();
    const panelOut = flat(text(app.env.tree));
    assert(panelOut.includes("The tapestry's own list names this relationship.") && panelOut.includes("The tapestry's own list does not name this relationship."), 'X187 both lines rendered in PreviewPanel');

    await go(app, `/explorer/picture?graph=${kEmpty}`);
    const emptyOut = flat(text(app.env.tree));
    assert(emptyOut.includes('Nothing to draw. This tapestry lists no concept.'), 'X190 empty picture');
    assert(emptyOut.includes('Open Concepts'), 'X45[1] Open Concepts link');

    await go(app, `/explorer/picture?graph=${kErrorTap}`);
    assert(flat(text(app.env.tree)).includes('The Explorer could not draw this picture. Concepts holds the same content.'), 'X45[0] failed picture');
  } finally {
    app.cleanup();
  }
});

test('TAP-UI-4: Scoped search, X59 whole-graph link, X157 link target, 404 NoNode, and CSS tokens', async () => {
  const app = await mountExplorer({ start: `/explorer/search?graph=${kPhysics}&q=photon` });
  try {
    const out = flat(text(app.env.tree));
    assert(app.searchCalls.some((u) => u.includes(`tapestry=${kPhysics}`)), 'search request includes tapestry key');
    assert(out.includes('Search · the tapestry physics'), 'K25 with W5[1]');
    assert(out.includes('0 results in the tapestry physics'), 'X53 with W5[1]');
    assert(out.includes('Nothing in the tapestry physics matches'), 'X58 with W5[1]');
    const wholeLinks = all(app.env.tree, (n) => n.type === 'a' && flat(text(n)) === 'Search the whole graph');
    assert(wholeLinks.length === 1 && wholeLinks[0].props.href === '/explorer/search?q=photon', `X59 link: ${show(wholeLinks[0] && wholeLinks[0].props)}`);

    // 404 unknown tapestry -> NoNode
    await go(app, `/explorer/concepts?graph=${kMissingTap}`);
    assert(flat(text(app.env.tree)).includes('No node in this graph has this tapestryKey.'), '404 renders NoNode');
  } finally {
    app.cleanup();
  }

  // WordPartBlock X157 check + CSS rules check
  const wordPartSrc = fs.readFileSync(WORD_PART, 'utf8');
  assert(wordPartSrc.includes('conceptsPath(nodeKey)'), 'X157 links to conceptsPath(nodeKey)');
  const css = fs.readFileSync(CSS_FILE, 'utf8');
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  assert(opens === closes, 'balanced braces in explorer.css');
  const addedCss = css.slice(css.lastIndexOf('/* Story tapestry-explorer-search-tapestries #4'));
  assert(addedCss.includes('.explorer-inby-btn') && !/transition:|animation:/.test(addedCss), 'zero motion in new CSS rules');
});

test('TAP-UI-5: the Health Audit tab on a tapestry: K2 head, each sub-tab keeps ?graph=, an unknown sub-path opens Overview with the query kept, 404 NoNode, and the graph-failure card', async () => {
  const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
  const HEALTH = '/explorer/health-audit';
  const query = `?graph=${kPhysics}`;
  const addresses = [HEALTH, `${HEALTH}/node-status`, `${HEALTH}/json-schemas`, `${HEALTH}/node-reduction`].map((a) => `${a}${query}`);
  const here = (app) => `${app.router.location().pathname}${app.router.location().search}`;
  const navNamed = (app, name) => all(app.env.tree, (n) => n.type === 'nav' && n.props && n.props['aria-label'] === name)[0];
  const links = (nav) => all(nav, (n) => n.type === 'a').map((a) => [flat(text(a)), a.props.href, a.props['aria-current'] || null]);
  const app = await mountExplorer({ start: `/explorer/picture${query}` });
  try {
    const tab = navNamed(app, 'Tabs of physics') && links(navNamed(app, 'Tabs of physics'))[3];
    assert(show(tab) === show(['Health Audit', addresses[0], null]), `the fourth tab keeps the tapestry: ${show(tab)}`);
    for (const [i, address] of addresses.entries()) {
      await go(app, address);
      assert(here(app) === address, `${address} stays; at ${here(app)}`);
      const out = flat(text(app.env.tree));
      assert(out.includes('physics · a tapestry, a group of concepts woven together') && out.includes('Physics program description.'), `K2 head at ${address}`);
      const sub = navNamed(app, 'Tabs of Health Audit');
      const want = WORDS.HA2.map((name, k) => [name, addresses[k], k === i ? 'page' : null]);
      assert(sub && show(links(sub)) === show(want), `the sub-tabs keep the tapestry at ${address}: ${show(sub && links(sub))}`);
      assert(out.includes(WORDS.HA1), `HA1 at ${address}`);
    }

    for (const other of ['nonsense', 'overview']) {
      await go(app, `${HEALTH}/${other}${query}`);
      assert(here(app) === addresses[0], `/${other} opens Overview with the query kept; at ${here(app)}`);
    }

    await go(app, `${HEALTH}?graph=${kMissingTap}`);
    assert(flat(text(app.env.tree)).includes('No node in this graph has this tapestryKey.'), '404 renders NoNode');
    assert(!navNamed(app, 'Tabs of Health Audit'), 'a missing tapestry shows no sub-tabs');

    await go(app, `${HEALTH}?graph=${kDownTap}`);
    const down = flat(text(app.env.tree));
    assert(down.includes(WORDS.X30) && !navNamed(app, 'Tabs of Health Audit'), `an unreachable graph shows X30 "${WORDS.X30}" and no sub-tabs; got ${show(down.slice(0, 300))}`);
  } finally {
    app.cleanup();
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
    } catch (err) {
      fail += 1;
      failures.push({ test: t.name, message: err.message || String(err) });
      console.error(`  FAIL: ${t.name}\n    ${err.message}`);
    }
  }
  console.log(`tapestry-explorer-tapestry: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run, helpers: { mountExplorer, go, physicsPayload, jsonResp, keys: { physics: kPhysics, empty: kEmpty, missing: kMissingTap, error: kErrorTap, down: kDownTap, word: kWordRoot, manuscript: kMs } } };
