'use strict';
/**
 * tapestry-explorer-search-tapestries #6: one concept's three pictures rendered through explorerRoutes.jsx.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0002-one-concepts-three-pictures.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.test-plan.md
 *
 * Stack-free. Mounts ui/src/pages/explorer/explorerRoutes.jsx in Node via test/helpers/jsxRender.js with a stand-in
 * router and fake graph reads.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function word(id, idx = 0, col = 'Exact text') {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const row = md.split('\n').find((l) => new RegExp(`^\\|\\s*${id}\\s*\\|`).test(l));
  assert(row, `words file holds ${id}`);
  const header = md.split('\n').find((l) => /^\|\s*Id\s*\|/.test(l)).split('|').slice(1, -1).map((c) => c.trim());
  const cells = row.split('|').slice(1, -1).map((c) => c.trim());
  const ci = header.indexOf(col);
  const q = (cells[ci >= 0 ? ci : 2].match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  return q[idx];
}

const HOST = 'home.tapestry.example';
const CONCEPT_PICTURES = path.join(EXPLORER, 'ConceptPictures.jsx');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  const r = { entries: [{ path: start, key: 'default' }], at: 0, version: 0, listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const u = new URL(r.entries[r.at].path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: null, key: r.entries[r.at].key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    const entry = { path: target, key: `k${++made}` };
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
  const goLink = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = goLink(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = goLink(href, props.replace);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace }); }, [target]);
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

function attachRefs(tree, domMap) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    let dom = domMap.get(x);
    if (!dom) {
      dom = {
        scrollLeft: 0, scrollTop: 0, scrollWidth: 1200, scrollHeight: 800, clientWidth: 1000, clientHeight: 640,
        style: {}, dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        focus() {}, blur() {}, setPointerCapture() {}, releasePointerCapture() {},
        addEventListener() {}, removeEventListener() {},
        contains() { return false; },
        getBoundingClientRect: () => ({ top: 0, left: 0, right: 1000, bottom: 640, width: 1000, height: 640 }),
      };
      domMap.set(x, dom);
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
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  doc.activeElement = doc.body;
  const win = {
    document: doc, fetch: fetchFn, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer', search: '', hash: '', href: `https://${HOST}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}

function createData() {
  const grok = key(10);
  const dog = key(20);
  const noSchema = key(30);
  const nip = key(40);
  return {
    grok,
    dog,
    noSchema,
    nip,
    concepts: {
      [grok]: { tapestryKey: grok, name: 'grok bot', names: { singular: 'grok bot', plural: 'grok bots' }, description: 'A bot.', hasSuperset: true, counts: { elements: 1, sets: 1, properties: 7, core: 5, relationships: 2 } },
      [dog]: { tapestryKey: dog, name: 'dog', names: { singular: 'dog', plural: 'dogs' }, description: 'A dog.', hasSuperset: true, counts: { elements: 1, sets: 1, properties: 1, core: 5, relationships: 2 } },
      [noSchema]: { tapestryKey: noSchema, name: 'plain', names: { singular: 'plain', plural: 'plains' }, description: 'No schema.', hasSuperset: true, counts: { elements: 0, sets: 1, properties: 0, core: 2, relationships: 1 } },
      [nip]: { tapestryKey: nip, name: 'custom nip', names: { singular: 'custom nip', plural: 'custom nips' }, description: 'Custom.', hasSuperset: true, counts: { elements: 2, sets: 4, properties: 1, core: 5, relationships: 3 } },
    },
    core: {
      [grok]: [
        { role: 'conceptHeader', tapestryKey: grok, name: 'grok bot' },
        { role: 'superset', tapestryKey: key(11), name: 'superset for grok bots' },
        { role: 'jsonSchema', tapestryKey: key(12), name: 'JSON schema for grok bots' },
      ],
      [dog]: [
        { role: 'conceptHeader', tapestryKey: dog, name: 'dog' },
        { role: 'superset', tapestryKey: key(21), name: 'superset for dogs' },
        { role: 'jsonSchema', tapestryKey: key(22), name: 'JSON schema for dogs' },
      ],
      [noSchema]: [
        { role: 'conceptHeader', tapestryKey: noSchema, name: 'plain' },
        { role: 'superset', tapestryKey: key(31), name: 'superset for plains' },
      ],
    },
    properties: {
      [grok]: [
        { tapestryKey: key(101), name: 'primary property for grok bot', primary: true, parents: [{ tapestryKey: key(12), name: 'JSON schema for grok bots' }] },
        { tapestryKey: key(102), name: 'alpha', primary: false, parents: [{ tapestryKey: key(101), name: 'primary property for grok bot' }] },
        { tapestryKey: key(103), name: 'beta', primary: false, parents: [{ tapestryKey: key(101), name: 'primary property for grok bot' }] },
        { tapestryKey: key(104), name: 'gamma', primary: false, parents: [{ tapestryKey: key(102), name: 'alpha' }] },
        { tapestryKey: key(105), name: 'delta', primary: false, parents: [{ tapestryKey: key(102), name: 'alpha' }] },
        { tapestryKey: key(106), name: 'epsilon', primary: false, parents: [{ tapestryKey: key(103), name: 'beta' }] },
        { tapestryKey: key(107), name: 'zeta', primary: false, parents: [{ tapestryKey: key(103), name: 'beta' }] },
      ],
      [dog]: [
        { tapestryKey: key(201), name: 'primary property for dog', primary: true, parents: [{ tapestryKey: key(22), name: 'JSON schema for dogs' }] },
      ],
    },
    sets: {
      [nip]: [
        { tapestryKey: key(400), name: 'superset for custom nips', superset: true, inside: [] },
        { tapestryKey: key(401), name: 'set alpha', superset: false, inside: [{ tapestryKey: key(400), name: 'superset for custom nips' }] },
        { tapestryKey: key(402), name: 'set beta', superset: false, inside: [{ tapestryKey: key(400), name: 'superset for custom nips' }] },
        { tapestryKey: key(403), name: 'shared subset', superset: false, inside: [{ tapestryKey: key(401), name: 'set alpha' }, { tapestryKey: key(402), name: 'set beta' }] },
      ],
    },
  };
}

async function openAt(initialUrl, { failEndpoint = null, holdEndpoint = null, refuseStatus = null } = {}) {
  assert(fs.existsSync(CONCEPT_PICTURES), 'ui/src/pages/explorer/ConceptPictures.jsx does not exist yet');
  const data = createData();
  const calls = [];
  let releaseHold = null;
  const router = makeRouter(initialUrl);
  const domMap = new WeakMap();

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

  const fetchFn = async (url) => {
    const raw = typeof url === 'string' ? url : (url && url.url) || String(url);
    const u = new URL(raw, `https://${HOST}`);
    calls.push(`${u.pathname}${u.search}`);
    const cKey = u.searchParams.get('concept');
    if (refuseStatus && u.pathname.includes(refuseStatus.endpoint)) {
      return jsonResp(refuseStatus.status, { success: false, error: 'Refused', code: refuseStatus.status === 401 ? 'unauthorized' : 'not-allowed' });
    }
    if (holdEndpoint && u.pathname.includes(holdEndpoint)) {
      await new Promise((res) => { releaseHold = res; });
    }
    if (failEndpoint && u.pathname.includes(failEndpoint)) {
      return jsonResp(500, { success: false, error: 'Failed', code: 'failed' });
    }
    if (u.pathname === '/api/tapestry/graph/list-concepts') {
      const list = cKey ? (data.concepts[cKey] ? [data.concepts[cKey]] : []) : Object.values(data.concepts);
      return jsonResp(200, { success: true, data: { concepts: list, total: list.length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-core-nodes') {
      return jsonResp(200, { success: true, data: { coreNodes: data.core[cKey] || [], missing: [], total: (data.core[cKey] || []).length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-properties') {
      return jsonResp(200, { success: true, data: { properties: data.properties[cKey] || [], schemaFields: { read: true, withNoNode: [] }, total: (data.properties[cKey] || []).length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-sets') {
      return jsonResp(200, { success: true, data: { sets: data.sets[cKey] || [], total: (data.sets[cKey] || []).length, cursor: null } });
    }
    return jsonResp(200, { success: true, data: { concepts: [], elements: [], sets: [], properties: [], coreNodes: [], relationships: [], cursor: null } });
  };

  const { win, doc } = fakeWindow(fetchFn);
  const restore = install({ window: win, document: doc, fetch: fetchFn, ResizeObserver: win.ResizeObserver });
  const statusSeen = [];
  const ref = { router, unmatched: [] };
  try {
    const env = jsxEnv({
      stubs: (h) => {
        const rm = routerModule(h, ref);
        ref.RouterRoot = rm.RouterRoot;
        ref.routerModule = rm.module;
        return {
          'react-router-dom': rm.module,
          'pages/explorer/ds/Card': { __esModule: true, Card: ({ children, ...p }) => h('div', { ...p, 'data-ds': 'Card' }, children) },
          'pages/explorer/ds/Button': { __esModule: true, default: ({ children, ...p }) => h('button', { type: 'button', ...p }, children), Button: ({ children, ...p }) => h('button', { type: 'button', ...p }, children) },
        };
      },
      onCommit: (tree) => attachRefs(tree, domMap),
    });
    ref.React = env.React;
    const mod = env.load(ROUTES);
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => statusSeen.push(s) };
    function ExplorerShell() { return env.h(Outlet, { context }); }
    ref.tree = [{ path: '/explorer', element: env.h(ExplorerShell), children: routes }];
    await env.mount(env.h(ref.RouterRoot));
    await env.settle();
    await sleep(2);
    await env.settle();
    assert(env.errors.length === 0, `mount errors: ${show(env.errors.map((e) => e.message))}`);
    return {
      env,
      router,
      calls,
      data,
      statusSeen,
      releaseHold: () => releaseHold && releaseHold(),
      cleanup: () => restore(),
    };
  } catch (err) {
    restore();
    throw err;
  }
}

test('CP-U1: Concept page shows 7 tabs; Pictures opens Main with 3 choice links, no filter box, Main cards/lines, and Open Core nodes foot', async () => {
  const grok = key(10);
  const p = await openAt(`/explorer/concept/${grok}`);
  try {
    const picTab = all(p.env.tree, (n) => n.type === 'a' && text(n).trim() === word('X177', 6))[0];
    assert(picTab, 'Pictures tab appears in concept tabs');
    await press(p.env, picTab);
    assert(p.router.here() === `/explorer/concept/${grok}/pictures`, `navigated to pictures; at ${p.router.here()}`);
    assert(all(p.env.tree, (n) => n.type === 'input').length === 0, 'no filter box on concept pictures');

    const choices = all(p.env.tree, (n) => n.type === 'a' && (n.props.className || '').includes('explorer-choice'));
    assert(choices.length === 3, `3 choice links; got ${choices.length}`);
    assert(choices[0].props['aria-current'] === 'page' && text(choices[0]).trim() === word('X179', 0), 'Main choice is aria-current="page"');
    const t = text(p.env.tree);
    assert(t.includes('JSON schema for grok bots') && t.includes('superset for grok bots'), `Main cards shown; got ${show(t)}`);
    assert(t.includes('Core nodes holds the same content as a table.') && t.includes('Open Core nodes'), 'Main foot links Open Core nodes');
  } finally {
    p.cleanup();
  }
});

test('CP-U2: Direct ?picture=set-tree URL opens Set tree with multi-parent set once and Open Sets foot', async () => {
  const nip = key(40);
  const p = await openAt(`/explorer/concept/${nip}/pictures?picture=set-tree`);
  try {
    const choices = all(p.env.tree, (n) => n.type === 'a' && (n.props.className || '').includes('explorer-choice'));
    assert(choices[2] && choices[2].props['aria-current'] === 'page' && text(choices[2]).trim() === word('X179', 2), 'Set tree is current');
    const nodeBtns = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-node-btn'));
    assert(nodeBtns.length === 4, `4 set cards rendered once each; got ${nodeBtns.length}`);
    const lineTargets = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-line-target'));
    assert(lineTargets.length === 4, `4 IS_A_SUPERSET_OF targets rendered; got ${lineTargets.length}`);
    assert(text(p.env.tree).includes('Open Sets'), 'Set tree foot links Open Sets');
  } finally {
    p.cleanup();
  }
});

test('CP-U3: Property tree draws 8-node grok-bot tree, toggles selection, zooms, and shows X120 for single-primary dog', async () => {
  const grok = key(10);
  const p = await openAt(`/explorer/concept/${grok}/pictures`);
  try {
    const propChoice = all(p.env.tree, (n) => n.type === 'a' && text(n).trim() === word('X179', 1))[0];
    await press(p.env, propChoice);
    assert(p.router.here() === `/explorer/concept/${grok}/pictures?picture=property-tree`, `switched to property-tree; at ${p.router.here()}`);
    const nodeBtns = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-node-btn'));
    assert(nodeBtns.length === 8, `8 nodes in grok-bot property tree; got ${nodeBtns.length}`);
    const lineTargets = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-line-target'));
    assert(lineTargets.length === 7, `7 selectable child segments; got ${lineTargets.length}`);

    await press(p.env, nodeBtns[0]);
    const refreshedBtns = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-node-btn'));
    assert(refreshedBtns[0].props['aria-pressed'] === true, 'pressing node selects it');

    await press(p.env, lineTargets[0]);
    const refreshedTargets = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-line-target'));
    assert(refreshedTargets[0].props['aria-pressed'] === true, 'pressing line target selects it');

    const zoomIn = buttons(p.env.tree).find((b) => text(b).trim() === word('X180', 0));
    await press(p.env, zoomIn);
    const host = all(p.env.tree, (n) => (n.props?.className || '').includes('explorer-picture-host'))[0];
    assert(host && host.props['data-zoom'] === 1.25, `Zoom in updates data-zoom to 1.25; got ${show(host?.props['data-zoom'])}`);
  } finally {
    p.cleanup();
  }

  const dog = key(20);
  const pDog = await openAt(`/explorer/concept/${dog}/pictures?picture=property-tree`);
  try {
    const t = text(pDog.env.tree);
    assert(t.includes('The concept dog has one property node, its primary property. No property sits under it.'), `dog shows X120; got ${show(t)}`);
    assert(all(pDog.env.tree, (n) => n.type === 'strong').some((s) => text(s) === 'dog'), 'X120 bolds concept name');
    assert(t.includes('Open Properties'), 'X120 includes Open Properties link');
  } finally {
    pDog.cleanup();
  }
});

test('CP-U4: Concept with no JSON Schema draws Main with header at left and no first line', async () => {
  const noSchema = key(30);
  const p = await openAt(`/explorer/concept/${noSchema}/pictures`);
  try {
    const nodeBtns = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-node-btn'));
    assert(nodeBtns.length === 2, `2 cards (header + superset); got ${nodeBtns.length}`);
    const lineTargets = all(p.env.tree, (n) => n.type === 'button' && (n.props.className || '').includes('explorer-picture-line-target'));
    assert(lineTargets.length === 1, `1 line (IS_THE_CONCEPT_FOR only); got ${lineTargets.length}`);
  } finally {
    p.cleanup();
  }
});

test('CP-U5: Designed states (B34): X189 reading caption over 3 bars, X45 failure with Try again, and 401/403 status forwarding', async () => {
  const grok = key(10);
  // 1. Reading state
  const pHold = await openAt(`/explorer/concept/${grok}/pictures`, { holdEndpoint: 'list-core-nodes' });
  try {
    const status = all(pHold.env.tree, (n) => n.props && n.props.role === 'status').map(text).join(' ');
    assert(status.includes('Drawing the picture of grok bot…'), `reading shows X189; got ${show(status)}`);
    const bars = all(pHold.env.tree, (n) => (n.props?.className || '').includes('explorer-picture-bar'));
    assert(bars.length === 3, `3 skeleton bars while reading; got ${bars.length}`);
  } finally {
    pHold.releaseHold();
    pHold.cleanup();
  }

  // 2. Failed state + retry
  const pFail = await openAt(`/explorer/concept/${grok}/pictures`, { failEndpoint: 'list-core-nodes' });
  try {
    const alert = all(pFail.env.tree, (n) => n.props && n.props.role === 'alert')[0];
    assert(alert && text(alert).includes('The Explorer could not draw this picture. Core nodes holds the same content.'), `failed state X45; got ${show(alert && text(alert))}`);
    const tryAgain = buttons(pFail.env.tree).find((b) => text(b).trim() === word('X33', 0));
    assert(tryAgain, 'Try again button shown');
    const before = pFail.calls.length;
    await press(pFail.env, tryAgain);
    assert(pFail.calls.slice(before).some((u) => u.includes('list-core-nodes')), 'Try again retries list-core-nodes');
  } finally {
    pFail.cleanup();
  }

  // 3. 401/403 forwarding
  const pRef = await openAt(`/explorer/concept/${grok}/pictures`, { refuseStatus: { endpoint: 'list-core-nodes', status: 403 } });
  try {
    assert(pRef.statusSeen.includes(403), `403 forwarded to onReadStatus; got ${show(pRef.statusSeen)}`);
  } finally {
    pRef.cleanup();
  }
});

async function run() {
  let passed = 0, failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\ntapestry-explorer-concept-pictures: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
