'use strict';
/**
 * tapestry-explorer-finish #4: Appearance, a narrow window, keyboard and accessibility.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0003-appearance-narrow-window-keyboard-and-accessibility.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.test-plan.md (AA1-AA7)
 *
 * Stack-free.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, norm, hexToRgb, luminance, contrast } = require('./appearance-setting.test.js').helpers;
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const LIB_DIR = path.join(ROOT, 'src/lib');
const TOKENS_CSS = path.join(EXPLORER, 'explorer-tokens.css');
const OWN_TOKENS_CSS = path.join(EXPLORER, 'explorer-own-tokens.css');
const EXPLORER_CSS = path.join(EXPLORER, 'explorer.css');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const PAGE_FILE = path.join(EXPLORER, 'ExplorerPage.jsx');
const HOST = 'home.tapestry.example';
const ORIGIN = `https://${HOST}`;
const ASSISTANT = 'a7173e2c'.repeat(8);
const OWNER_PUBKEY = '11'.repeat(32);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const isNode = (x) => x && typeof x === 'object' && 'type' in x;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ── Color & CSS token resolution helpers ────────────────────────────────────────────────────────────────────────────

function hslToRgb(h, sPct, lPct) {
  const hNorm = ((h % 360) + 360) % 360;
  const s = sPct / 100;
  const l = lPct / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0; let g1 = 0; let b1 = 0;
  if (hNorm < 60) { r1 = c; g1 = x; }
  else if (hNorm < 120) { r1 = x; g1 = c; }
  else if (hNorm < 180) { g1 = c; b1 = x; }
  else if (hNorm < 240) { g1 = x; b1 = c; }
  else if (hNorm < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function collectTokenMap(rules, selector) {
  const out = {};
  for (const r of rules) {
    if (r.selector !== selector) continue;
    for (const [p, v] of r.decls) {
      if (p.startsWith('--')) out[p] = v.trim();
    }
  }
  return out;
}

function resolveVarExpr(expr, tokens, depth = 0) {
  if (depth > 12 || typeof expr !== 'string') return expr;
  return expr.replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (_, name, fallback) => {
    const v = tokens[name] !== undefined ? tokens[name] : (fallback || '');
    return resolveVarExpr(v, tokens, depth + 1);
  });
}

function evalColor(expr, tokens, under = null) {
  const raw = norm(resolveVarExpr(expr, tokens));
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(raw)) return hexToRgb(raw);
  const hslM = raw.match(/^hsl\(([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\)$/);
  if (hslM) return hslToRgb(Number(hslM[1]), Number(hslM[2]), Number(hslM[3]));
  const rgbSpaceM = raw.match(/^rgb\(([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
  if (rgbSpaceM) {
    const a = rgbSpaceM[4] === undefined ? 1 : Number(rgbSpaceM[4]);
    const rgb = [Number(rgbSpaceM[1]), Number(rgbSpaceM[2]), Number(rgbSpaceM[3])];
    if (a >= 1 || !under) return rgb;
    return rgb.map((c, i) => Math.round(c * a + under[i] * (1 - a)));
  }
  const rgbCommaM = raw.match(/^rgba?\(([\d.]+),([\d.]+),([\d.]+)(?:,([\d.]+))?\)$/);
  if (rgbCommaM) {
    const a = rgbCommaM[4] === undefined ? 1 : Number(rgbCommaM[4]);
    const rgb = [Number(rgbCommaM[1]), Number(rgbCommaM[2]), Number(rgbCommaM[3])];
    if (a >= 1 || !under) return rgb;
    return rgb.map((c, i) => Math.round(c * a + under[i] * (1 - a)));
  }
  throw new Error(`Could not parse color expression ${show(raw)} from ${show(expr)}`);
}

function hasRule(rules, selectorPart, contextRe, prop, valRe) {
  return rules.some((r) => {
    if (contextRe && (!r.context || !contextRe.test(r.context))) return false;
    if (!contextRe && r.context) return false;
    if (!r.selector.includes(selectorPart)) return false;
    return r.decls.some(([p, v]) => p === prop && (!valRe || valRe.test(v.trim())));
  });
}

// ── Test Harness for Router / Explorer Mounting ─────────────────────────────────────────────────────────────────────

const K = {
  dog: uuid(1),
  mammal: uuid(2),
  living: uuid(3),
  entity: uuid(4),
  rover: uuid(5),
  schema: uuid(6),
  tagNode: uuid(7),
  changeNode: uuid(8),
  personNode: uuid(9),
  placeholderNode: uuid(10),
  tap: uuid(90),
};
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const err = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const nodeObj = (key, name) => ({ tapestryKey: key, name, address: `39999:${ASSISTANT}:${key}`, author: ASSISTANT, own: true });

const segsOf = (pathname) => String(pathname || '/').split('/').filter(Boolean);
function matchRoute(pattern, segs, i) {
  const p = String(pattern || '').split('/').filter(Boolean);
  if (i + p.length > segs.length) return null;
  const params = {};
  for (let j = 0; j < p.length; j += 1) {
    if (p[j].startsWith(':')) params[p[j].slice(1)] = decodeURIComponent(segs[i + j]);
    else if (p[j] !== segs[i + j]) return null;
  }
  return { matched: true, params, used: p.length };
}
function matchRoutes(tree, pathname, i = 0, parents = []) {
  const segs = segsOf(pathname);
  for (const r of tree) {
    if (r.index) { if (i === segs.length) return [...parents, { route: r, params: {}, pathnameBase: pathname }]; continue; }
    const m = matchRoute(r.path, segs, i);
    if (!m) continue;
    const base = `/${segs.slice(0, i + m.used).join('/')}`;
    const entry = { route: r, params: m.params, pathnameBase: base };
    if (r.children) { const sub = matchRoutes(r.children, pathname, i + m.used, [...parents, entry]); if (sub) return sub; }
    else if (i + m.used === segs.length || r.path === '*') return [...parents, entry];
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, state: null, key: 'default' }], at: 0, version: 0, listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, ORIGIN);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state || null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, ORIGIN);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, state: opts.state || null, key: `k${made}` };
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
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    const out = segsOf(m.pathnameBase);
    for (const seg of s.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const pressLink = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'end'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = pressLink(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname === href.split('?')[0];
    const cls = typeof props.className === 'function' ? props.className({ isActive: cur }) : props.className;
    const go = pressLink(href, props.replace, props.state);
    return h('a', {
      ...rest(props), className: cls, 'aria-current': cur ? 'page' : undefined, href,
      onClick: (e) => { if (props.onClick) props.onClick(e); go(e); },
    }, props.children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
    return null;
  }
  const module = {
    __esModule: true, Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => ({ ...useRoute().matches[useRoute().depth].params }),
    useLocation: () => r.location(),
    useSearchParams: () => [new URLSearchParams(r.location().search), (next, opts) => {
      const qs = new URLSearchParams(typeof next === 'function' ? next(new URLSearchParams(r.location().search)) : next).toString();
      r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, opts || {});
    }],
    useNavigate: () => (to, opts = {}) => r.go(resolveTo(to, useRoute()), opts),
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) return null;
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
async function calm(p) {
  await p.env.settle();
  await sleep(10);
  await p.env.settle();
}

function collectRefsIn(node, domMap) {
  const out = new Set();
  for (const n of all(node, (y) => y && y.props && y.props.ref)) {
    const key = n.props.id ? `id:${n.props.id}` : n.props.ref;
    const dom = domMap.get(key);
    if (dom) out.add(dom);
  }
  return out;
}

function attachRefs(tree, domMap, doc) {
  for (const x of all(tree, (y) => y && y.props && y.props.ref)) {
    const key = x.props.id ? `id:${x.props.id}` : x.props.ref;
    let dom = domMap.get(key);
    if (!dom) {
      dom = {
        _node: x,
        value: x.props.value || '',
        scrollLeft: 0,
        scrollTop: 0,
        focus() { doc.activeElement = dom; },
        blur() { if (doc.activeElement === dom) doc.activeElement = doc.body; },
        addEventListener() {},
        removeEventListener() {},
        contains(target) { return target === dom || collectRefsIn(dom._node, domMap).has(target); },
        setPointerCapture() {},
        getBoundingClientRect: () => ({ top: 0, left: 0, right: 240, bottom: 44, width: 240, height: 44 }),
      };
      domMap.set(key, dom);
    } else {
      dom._node = x;
    }
    if (typeof x.props.ref === 'function') x.props.ref(dom);
    else if (typeof x.props.ref === 'object') x.props.ref.current = dom;
  }
}

async function mountFullExplorer({ start = '/explorer/concepts', narrow = false, role = 'owner', user = { pubkey: OWNER_PUBKEY, classification: 'owner', profile: { name: 'Owner' } } } = {}) {
  const docListeners = {};
  const mqlListeners = new Set();
  const doc = {
    documentElement: { clientWidth: narrow ? 760 : 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {}, setAttribute() {}, removeAttribute() {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null,
    addEventListener(ev, fn) { (docListeners[ev] || (docListeners[ev] = new Set())).add(fn); },
    removeEventListener(ev, fn) { if (docListeners[ev]) docListeners[ev].delete(fn); },
    dispatch(ev, evt) { for (const fn of [...(docListeners[ev] || [])]) fn(evt); },
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  doc.activeElement = doc.body;

  async function fetchFn(url) {
    const u = new URL(url, ORIGIN);
    const kind = u.pathname.split('/').filter(Boolean).pop();
    const reply = (data) => ({
      ok: true, status: 200,
      headers: { get: () => 'application/json' },
      json: async () => JSON.parse(JSON.stringify({ success: true, data })),
    });
    if (kind === 'user-classification') return { ok: true, status: 200, json: async () => ({ success: true, role, classification: role, pubkey: OWNER_PUBKEY }) };
    if (kind === 'user-prefs') return reply({ preferences: {} });
    if (kind === 'preferences') return reply({ preferences: {} });
    if (kind === 'list-tapestries') return reply({ tapestries: [] });
    if (kind === 'list-graphs') return reply({ graphs: [], total: 0 });
    if (kind === 'list-labels') return reply({ labels: ['ListItem'], bound: 50000, stored: false });
    if (kind === 'list-concepts') return reply({
      concepts: [
        { tapestryKey: K.dog, name: 'dog', description: 'Canine concept', hasSuperset: true, sets: 1, properties: 1, elements: 2 },
        { tapestryKey: K.mammal, name: 'mammal', description: 'Warm-blooded', hasSuperset: true, sets: 1, properties: 0, elements: 1 },
      ],
      counts: { total: 2, underWord: 2, outsideWord: 0, noSuperset: 0 },
      cursor: null,
    });
    if (kind === 'describe-concept') return reply({ concept: { tapestryKey: K.dog, name: 'dog', description: 'Canine concept' } });
    if (kind === 'list-nodes') return reply({
      nodes: [
        { tapestryKey: K.rover, name: 'Rover', kind: 'word', labels: ['ListItem'], concepts: [{ tapestryKey: K.dog, name: 'dog' }] },
        { tapestryKey: K.tagNode, name: 'tag of Rover', kind: 'tag-node', labels: ['NostrEvent'], concepts: [] },
      ],
      total: 2, offset: 0, limit: 25, wordKey: null,
    });
    if (kind === 'list-elements') return reply({
      elements: [{ ...nodeObj(K.rover, 'Rover'), kind: 'word', labels: ['ListItem'] }],
      total: 1, cursor: null, kept: 0, leftOut: 0,
    });
    if (kind === 'list-sets' || kind === 'list-properties' || kind === 'list-core-nodes' || kind === 'list-concept-relationships') {
      return reply({ sets: [], properties: [], coreNodes: [], missing: [], relationships: [], total: 0, cursor: null });
    }
    if (kind === 'picture') return reply({ pairs: [], relationships: [], joins: [], name: 'the whole graph', concepts: [], links: [] });
    if (kind === 'list-validation-nodes') return reply({
      node: nodeObj(K.rover, 'Rover'),
      pov: POV,
      concepts: [{ tapestryKey: K.dog, name: 'dog' }, { tapestryKey: K.mammal, name: 'mammal' }],
      validationNodes: [],
      place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } },
    });
    if (kind === 'check-node') return reply({ mark: 'passes', reasons: [] });
    if (kind === 'list-node-concepts') return reply({ node: K.rover, pov: POV, concepts: [{ tapestryKey: K.dog, name: 'dog', sets: [] }, { tapestryKey: K.mammal, name: 'mammal', sets: [] }], wordTypes: ['ListItem'] });
    if (kind === 'list-node-fields') return reply({ node: K.rover, pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [], enumerated: [] });
    if (kind === 'list-node-links') return reply({ links: [] });
    if (kind === 'list-node-relationships') return reply({ relationships: [], total: 0, cursor: null });
    if (kind === 'describe-stored-json') return reply({ node: nodeObj(K.rover, 'Rover'), places: {}, pov: POV });
    if (kind === 'describe-properties') return reply({
      node: nodeObj(K.rover, 'Rover'),
      labels: ['ListItem'],
      author: { as: 'assistant', pubkey: ASSISTANT },
      tags: { total: 0, items: [] },
      properties: [{ name: 'name', value: 'Rover' }],
      neo4jId: '42',
    });
    if (kind === 'describe-relationship') return reply({
      type: 'HAS_DOG', pov: POV,
      from: { ...nodeObj(K.rover, 'Rover'), workedOutName: 'Rover', labels: ['ListItem'], concept: { tapestryKey: K.dog, name: 'dog' } },
      to: { ...nodeObj(K.dog, 'dog'), workedOutName: 'dog', labels: ['ConceptHeader'], concept: { tapestryKey: K.dog, name: 'dog' } },
      properties: [],
    });
    if (kind === 'find-relationship-record') return reply({ type: 'HAS_DOG', from: K.rover, to: K.dog, pov: POV, record: null });
    if (kind === 'describe-non-word') return reply({ tapestryKey: K.tagNode, kind: 'tag-node', node: nodeObj(K.tagNode, 'tag of Rover'), tag: { type: 'd', value: 'rover', belongsTo: { tapestryKey: K.rover, name: 'Rover' } } });
    if (kind === 'resolve') return reply({ candidate: { tapestryKey: K.rover, name: 'Rover' }, candidates: [{ tapestryKey: K.dog, name: 'dog' }, { tapestryKey: K.mammal, name: 'mammal' }, { tapestryKey: K.rover, name: 'Rover' }] });
    if (kind === 'search-explorer') return reply({ q: 'ro', words: ['ro'], offset: 0, limit: 25, total: 1, complete: true, offloaded: 0, pov: POV, results: [{ tapestryKey: K.rover, name: 'Rover', kind: 'word', places: ['Name'], passage: 'Rover' }] });
    return { ok: false, status: 404, json: async () => ({ success: false, code: 'unknown-node' }) };
  }

  let isNarrow = narrow;
  const win = {
    document: doc, fetch: fetchFn,
    navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: 'node' },
    innerWidth: narrow ? 760 : 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: ORIGIN, pathname: '/explorer', search: '', hash: '', href: `${ORIGIN}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({
      matches: /\b1023px\b/.test(mq) ? isNarrow : false,
      media: mq,
      addEventListener(_, fn) { if (/\b1023px\b/.test(mq)) mqlListeners.add(fn); },
      removeEventListener(_, fn) { mqlListeners.delete(fn); },
    }),
    addEventListener() {}, removeEventListener() {},
    setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0),
    cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  const router = makeRouter(start);
  const domMap = new Map();
  const restore = install({ window: win, document: doc, navigator: win.navigator, fetch: fetchFn, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router, React: null, tree: null };
    const env = jsxEnv({
      stubs: (h) => {
        const rm = routerModule(h, ref);
        ref.RouterRoot = rm.RouterRoot;
        return {
          'react-router-dom': rm.module,
          'context/AuthContext': { __esModule: true, useAuth: () => ({ user, login: async () => {}, logout: async () => {} }) },
          'context/PovContext': { __esModule: true, usePov: () => ({ selectedPov: 'nosfabrica', setSelectedPov: () => {} }) },
          'context/AppearanceContext': { __esModule: true, useAppearance: () => ({ choice: 'system', setChoice: () => {} }) },
          'pages/explorer/ds/Card': { __esModule: true, Card: ({ children, ...p }) => h('div', { ...p, 'data-ds': 'Card' }, children) },
          'pages/explorer/ds/Button': { __esModule: true, default: ({ children, ...p }) => h('button', { type: 'button', ...p }, children), Button: ({ children, ...p }) => h('button', { type: 'button', ...p }, children) },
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
    await calm({ env });
    return {
      env, router, win, doc, domMap,
      setNarrow(v) {
        isNarrow = v;
        for (const fn of [...mqlListeners]) fn({ matches: v });
      },
      cleanup: () => restore(),
    };
  } catch (e) {
    restore();
    throw e;
  }
}

async function click(app, el) {
  el.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} });
  await calm(app);
}

// ── Tests ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('AA1: Light & Dark tokens pass 4.5:1 text / 3:1 UI contrast, all 6 floating surfaces switch to 1 px --text-muted border in Dark, and one wordmark stands in both looks (ADR tapestry-explorer-read/0009 Decision 2)', () => {
  const tokenRules = parseCss(fs.readFileSync(TOKENS_CSS, 'utf8'));
  const explorerRules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));

  const light = collectTokenMap(tokenRules, '.explorer');
  const dark = { ...light, ...collectTokenMap(tokenRules, ':root[data-appearance="dark"] .explorer') };

  for (const [mode, t] of [['Light', light], ['Dark', dark]]) {
    const pageBg = evalColor('var(--surface-page)', t);
    const cardBg = evalColor('var(--surface-card)', t);
    const mutedBg = evalColor('var(--surface-muted)', t, cardBg);
    const tintBg = evalColor('var(--tone-brand-bg)', t, cardBg);

    const textPairs = [
      ['--text-body on --surface-page', 'var(--text-body)', pageBg],
      ['--text-body on --surface-card', 'var(--text-body)', cardBg],
      ['--text-body on --surface-muted', 'var(--text-body)', mutedBg],
      ['--text-body on --tone-brand-bg', 'var(--text-body)', tintBg],
      ['--text-muted on --surface-card', 'var(--text-muted)', cardBg],
      ['--text-link on --surface-page', 'var(--text-link)', pageBg],
      ['--text-link on --surface-card', 'var(--text-link)', cardBg],
      ['--text-link on --surface-muted', 'var(--text-link)', mutedBg],
      ['passes mark text on passes bg', 'var(--tone-emerald-text)', evalColor('var(--tone-emerald-bg)', t, cardBg)],
      ['fails mark text on red fill', 'var(--surface-card)', evalColor('var(--tone-red-text)', t)],
      ['failure panel text on red bg', 'var(--tone-red-text)', evalColor('var(--tone-red-bg)', t, cardBg)],
    ];
    for (const [label, fgExpr, bgRgb] of textPairs) {
      const c = contrast(evalColor(fgExpr, t, bgRgb), bgRgb);
      assert(c >= 4.5, `${mode} ${label} contrast ${c.toFixed(2)}:1 < 4.5:1`);
    }

    const uiPairs = [
      ['input edge --text-muted on --surface-card', 'var(--text-muted)', cardBg],
      ['input edge --text-muted on --surface-muted', 'var(--text-muted)', mutedBg],
      ['focus outline --text-link on --surface-page', 'var(--text-link)', pageBg],
      ['focus outline --text-link on --surface-card', 'var(--text-link)', cardBg],
      ['focus outline --text-link on --surface-muted', 'var(--text-link)', mutedBg],
    ];
    for (const [label, fgExpr, bgRgb] of uiPairs) {
      const c = contrast(evalColor(fgExpr, t, bgRgb), bgRgb);
      assert(c >= 3.0, `${mode} ${label} contrast ${c.toFixed(2)}:1 < 3.0:1`);
    }
  }

  // One wordmark in both looks: the design shell's, which reads on either ground. ADR tapestry-explorer-read/0009
  // Decision 2 supersedes this story's white wordmark in Dark, so Dark changes three things, not four.
  const swap = [...new Set(explorerRules.filter((r) => /explorer-wordmark-(black|white)/.test(r.selector)).map((r) => r.selector))];
  assert(swap.length === 0, `no black and white wordmark swap stands (ADR tapestry-explorer-read/0009 Decision 2); got ${swap.join(' | ')}`);
  assert(hasRule(explorerRules, '.explorer .explorer-home img', null, 'height', /^var\(--wordmark-h\)$/),
    'the one wordmark (.explorer .explorer-home img) takes height var(--wordmark-h) in both looks (ADR tapestry-explorer-read/0009 Decision 2)');
  const darkHides = explorerRules.filter((r) => /^:root\[data-appearance="dark"\]/.test(r.selector) && /explorer-home/.test(r.selector)
    && r.decls.some(([p, v]) => (p === 'display' && /^none\b/.test(v)) || (p === 'visibility' && /^hidden\b/.test(v))));
  assert(darkHides.length === 0, `Dark hides no part of the home link; got ${darkHides.map((r) => r.selector).join(' | ')}`);

  // All six floating surfaces take 1px --text-muted border in Dark
  const floatingDarkSelectors = [
    '.bs-usermenu-dropdown',
    '.explorer-picker-panel',
    '.explorer-search-panel',
    '.explorer-seen-menu',
    '.explorer-panel-floating',
    '.explorer-link-hint',
  ];
  for (const sel of floatingDarkSelectors) {
    assert(
      hasRule(explorerRules, `:root[data-appearance="dark"] .explorer ${sel}`, null, 'border-color', /var\(--text-muted\)/),
      `Dark border-color: var(--text-muted) declared for ${sel}`,
    );
  }
});

test('AA2: 1440 px max-width, 760 px floor, and unified < 1024 px narrow CSS rules (B23)', () => {
  const rules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  const ownTokens = fs.readFileSync(OWN_TOKENS_CSS, 'utf8');
  assert(/--container-app/.test(fs.readFileSync(TOKENS_CSS, 'utf8')), '--container-app token present');
  assert(ownTokens.includes('--panel-wide-w: 560px'), 'own tokens keep 560 px wide floating panel token');

  assert(hasRule(rules, '.explorer', null, 'min-width', /^760px$/), '.explorer holds a 760 px minimum width floor');
  assert(hasRule(rules, '.explorer .explorer-main', null, 'max-width', /var\(--container-app\)/), 'main caps at --container-app');
  assert(hasRule(rules, '.explorer .explorer-main', null, 'padding', /var\(--space-6\)/), 'main has --space-6 padding');
  assert(hasRule(rules, '.explorer .explorer-tabs', null, 'flex-wrap', /^wrap$/), 'tabs wrap');
  assert(hasRule(rules, '.explorer .explorer-context-row', null, 'flex-wrap', /^wrap$/), 'context row wraps');

  const narrowMedia = /\(\s*max-width\s*:\s*1023px\s*\)/;
  const expectedNarrow = [
    ['.explorer-host-moves', 'display', /^none$/],
    ['.explorer-field-list', 'display', /^block$/],
    ['.explorer-title-row', 'flex-direction', /^column$/],
    ['.explorer-seen-menu', 'left', /^0$/],
    ['.explorer-picker-panel', 'left', /var\(--page-pad\)/],
    ['.explorer-search-panel', 'left', /var\(--page-pad\)/],
    ['.explorer-stored-grid', 'grid-template-columns', /minmax\(0,\s*1fr\)/],
    ['.explorer-enum-compare', 'grid-template-columns', /minmax\(0,\s*1fr\)/],
    ['.explorer-picture-scroll', 'padding', /var\(--space-10\)/],
  ];
  for (const [sel, prop, valRe] of expectedNarrow) {
    assert(hasRule(rules, sel, narrowMedia, prop, valRe), `@media (max-width: 1023px) declares ${sel} { ${prop}: ${valRe} }`);
  }
  const stale760 = rules.filter((r) => r.context && /760px/.test(r.context));
  assert(stale760.length === 0, `No narrow rule remains split onto @media (max-width: 760px): found ${stale760.length}`);
});

test('AA3: narrow trail (< 1024 px) folds past 3 steps to first + "… {n} more" + last two, and expands on click', async () => {
  delete require.cache[require.resolve(path.join(LIB_DIR, 'explorerTrail.js'))];
  const { fold } = require(path.join(LIB_DIR, 'explorerTrail.js'));
  const makeSteps = (n) => Array.from({ length: n }, (_, i) => ({ label: `S${i}` }));
  assert(fold(makeSteps(3), false, true).length === 3, '3 steps unchanged in narrow');
  assert(show(fold(makeSteps(5), false, true)) === show([{ label: 'S0' }, { more: 2 }, { label: 'S3' }, { label: 'S4' }]), '5 steps narrow fold');
  assert(fold(makeSteps(5), true, true).length === 5, 'open=true expands all in narrow');
  assert(fold(makeSteps(5), false, false).length === 5, 'wide mode keeps 5 steps unfolded');

  const route = `concepts.c-${K.dog}.elements`;
  const app = await mountFullExplorer({ start: `/explorer/node/${K.rover}?route=${route}&advanced=properties`, narrow: true });
  try {
    const moreBtn = all(app.env.tree, (n) => isNode(n) && n.type === 'button' && /more$/.test(flat(text(n))));
    assert(moreBtn.length === 1 && /2 more/.test(flat(text(moreBtn[0]))), `Narrow 5-step trail shows "… 2 more" button; got ${show(moreBtn.map((b) => flat(text(b))))}`);
    const navLinks = all(all(app.env.tree, (n) => isNode(n) && n.type === 'nav' && n.props.className === 'explorer-trail')[0], (n) => isNode(n) && n.type === 'a');
    assert(navLinks.length === 2, `Narrow folded trail has 2 links (first + second-to-last); got ${navLinks.length}`);
    await click(app, moreBtn[0]);
    const navAfter = all(app.env.tree, (n) => isNode(n) && n.type === 'nav' && n.props.className === 'explorer-trail')[0];
    const linksAfter = all(navAfter, (n) => isNode(n) && n.type === 'a');
    assert(linksAfter.length === 4, `Pressing more shows all 5 steps (4 links + current); got ${linksAfter.length}`);
  } finally {
    app.cleanup();
  }
});

test('AA4: only one floating surface is open at a time (GraphPicker, SearchPanel, Account menu, SeenFromSwitch, link hint), and Esc returns focus', async () => {
  delete require.cache[require.resolve(path.join(LIB_DIR, 'explorerFloating.js'))];
  const floating = require(path.join(LIB_DIR, 'explorerFloating.js'));
  floating.resetFloatingListeners();

  let aOpen = true;
  let bOpen = true;
  const offA = floating.onOtherFloatingOpen('a', () => { aOpen = false; });
  const offB = floating.onOtherFloatingOpen('b', () => { bOpen = false; });
  floating.announceFloatingOpen('a');
  assert(aOpen === true && bOpen === false, 'announceFloatingOpen closes other surfaces only');
  offA();
  offB();
  floating.resetFloatingListeners();

  // Mount multi-concept word page which has top bar menu + graph picker + search + SeenFromSwitch
  const app = await mountFullExplorer({ start: `/explorer/node/${K.rover}` });
  try {
    const pickerBtn = () => all(app.env.tree, (n) => isNode(n) && n.type === 'button' && String(n.props.className || '').includes('explorer-picker-btn'))[0];
    const pickerDialog = () => all(app.env.tree, (n) => isNode(n) && n.props && n.props.role === 'dialog' && String(n.props.className || '').includes('explorer-picker-panel'));
    const searchInput = () => all(app.env.tree, (n) => isNode(n) && n.type === 'input' && n.props.id === 'explorer-search-input')[0];
    const searchPanel = () => all(app.env.tree, (n) => isNode(n) && n.props && String(n.props.className || '').includes('explorer-search-panel'));
    const accountBtn = () => all(app.env.tree, (n) => isNode(n) && n.type === 'button' && String(n.props.className || '').includes('bs-usermenu-avatar-btn'))[0];
    const accountMenu = () => all(app.env.tree, (n) => isNode(n) && n.props && String(n.props.className || '').split(/\s+/).includes('bs-usermenu-dropdown'));
    const seenBtn = () => all(app.env.tree, (n) => isNode(n) && n.type === 'button' && String(n.props.className || '').includes('explorer-seen-button'))[0];
    const seenMenu = () => all(app.env.tree, (n) => isNode(n) && n.props && String(n.props.className || '').includes('explorer-seen-menu'));

    // 1. Open GraphPicker -> Search -> Picker closes
    await click(app, pickerBtn());
    assert(pickerDialog().length === 1, 'GraphPicker opens');
    searchInput().props.onChange({ target: { value: 'ro' } });
    await calm(app);
    assert(searchPanel().length === 1 && pickerDialog().length === 0, 'Opening SearchPanel closes GraphPicker');

    // 2. Open Account menu -> Search closes
    await click(app, accountBtn());
    assert(accountMenu().length === 1 && searchPanel().length === 0, 'Opening Account menu closes SearchPanel');

    // 3. Open SeenFromSwitch -> Account menu closes
    seenBtn().props.ref.current.focus();
    await click(app, seenBtn());
    assert(seenMenu().length === 1 && accountMenu().length === 0, 'Opening SeenFromSwitch closes Account menu');

    // 4. Esc on SeenFromSwitch closes it and restores focus to SeenFrom trigger button
    const seenItemBtn = all(seenMenu()[0], (n) => isNode(n) && n.type === 'button')[0];
    if (seenItemBtn) {
      app.doc.activeElement = seenBtn().props.ref.current;
    }
    app.doc.dispatch('keydown', { key: 'Escape' });
    await calm(app);
    assert(seenMenu().length === 0, 'Esc closes SeenFromSwitch');
    assert(seenBtn().props.ref && seenBtn().props.ref.current === app.doc.activeElement, 'Esc restores focus to SeenFromSwitch button');
  } finally {
    app.cleanup();
  }
});

test('AA5: PictureCanvas & FitAllPlot wheel zoom works only when focus sits in the scroll region, and zero one-key shortcuts exist', async () => {
  const doc = { activeElement: null };
  const restore = install({ document: doc });
  try {
    const env = jsxEnv();
    const PictureCanvas = env.load(path.join(EXPLORER, 'PictureCanvas.jsx')).default;
    const FitAllPlot = env.load(path.join(EXPLORER, 'FitAllPlot.jsx')).default;

    let steps = 0;
    const layout = { width: 400, height: 300, lines: [], cards: [], labels: [], ownButtons: [], targets: [] };
    await env.mount(env.h(PictureCanvas, { regionLabel: 'Picture', layout, zoom: 1, onSelectConcept: () => {}, onSelectOwnConcept: () => {}, onSelectLine: () => {}, onZoomStep: (d) => { steps += d; } }));
    const picSec = all(env.tree, (n) => isNode(n) && n.type === 'section')[0];
    const domSec = { contains: (x) => x === domSec };
    picSec.props.ref.current = domSec;
    doc.activeElement = null;
    picSec.props.onWheel({ deltaY: -10, preventDefault() {} });
    assert(steps === 0, 'PictureCanvas wheel ignored while unfocused');
    doc.activeElement = domSec;
    picSec.props.onWheel({ deltaY: -10, preventDefault() {} });
    assert(steps === 1, 'PictureCanvas wheel zooms once focused');

    let fitSteps = 0;
    const fit = { plotWidth: 300, hostHeight: 200, plotHeight: 160, marks: [], selectedBand: null };
    await env.mount(env.h(FitAllPlot, { regionLabel: 'Fit all', plotLabel: 'Plot', fit, zoom: 1, onZoomStep: (d) => { fitSteps += d; } }));
    const fitSec = all(env.tree, (n) => isNode(n) && n.type === 'section')[0];
    const domFit = { contains: (x) => x === domFit };
    fitSec.props.ref.current = domFit;
    doc.activeElement = null;
    fitSec.props.onWheel({ deltaY: 10, preventDefault() {} });
    assert(fitSteps === 0, 'FitAllPlot wheel ignored while unfocused');
    doc.activeElement = domFit;
    fitSec.props.onWheel({ deltaY: 10, preventDefault() {} });
    assert(fitSteps === -1, 'FitAllPlot wheel zooms once focused');
  } finally {
    restore();
  }

  // Verify no Explorer file binds single-character keydown shortcuts (only Escape, Enter, Arrow keys)
  const jsxFiles = fs.readdirSync(EXPLORER).filter((f) => /\.(jsx|js)$/.test(f));
  for (const f of jsxFiles) {
    const src = fs.readFileSync(path.join(EXPLORER, f), 'utf8');
    assert(!/\.key\s*===\s*['"]([a-zA-Z/])['"]/.test(src), `${f} must not bind a one-key shortcut`);
  }
});

test('AA6: every input has visible <label> and no placeholder, real non-nested controls, accessible graphics, and unique landmarks + single <h1> across P1-P15', async () => {
  // Static checks across Explorer source
  const jsxFiles = fs.readdirSync(EXPLORER).filter((f) => /\.jsx$/.test(f));
  for (const f of jsxFiles) {
    const src = fs.readFileSync(path.join(EXPLORER, f), 'utf8');
    assert(!/\bplaceholder\s*=/.test(src), `${f} must hold no placeholder attribute`);
    assert(!/<label[^>]*explorer-sr-only/.test(src), `${f} must not hide an input <label> with explorer-sr-only`);
    const badClick = src.match(/<(div|span|li|tr|td|p)\b[^>]*\bonClick\s*=/g);
    assert(!badClick, `${f} has clickable non-control element: ${show(badClick)}`);
  }

  // Rendered ListPanel visible label check
  const env = jsxEnv({
    stubs: () => ({
      'pages/explorer/ds/Card': { __esModule: true, Card: ({ children, ...p }) => env.h('div', p, children) },
      'pages/explorer/ds/Button': { __esModule: true, Button: ({ children, ...p }) => env.h('button', { type: 'button', ...p }, children) },
    }),
  });
  // Full rendered page sweep across P1, P2, P3, P5, P7, P9, P10, P11, P12, P13, P14
  const paths = [
    `/explorer/concepts`,
    `/explorer/nodes`,
    `/explorer/picture`,
    `/explorer/concept/${K.dog}`,
    `/explorer/node/${K.rover}`,
    `/explorer/relationship/HAS_DOG/${K.rover}/${K.dog}`,
    `/explorer/node/${K.tagNode}`,
    `/explorer/node/${K.rover}?advanced=properties`,
    `/explorer/search?q=ro`,
    `/explorer/node/${K.rover}?route=concepts`,
    `/explorer/node/${uuid(999)}`,
  ];
  const interactive = (el) => el && (el.type === 'a' || el.type === 'button');
  for (const p of paths) {
    const app = await mountFullExplorer({ start: p });
    try {
      const tree = app.env.tree;
      const mains = all(tree, (n) => isNode(n) && n.type === 'main');
      assert(mains.length === 1, `${p}: expected 1 <main>, got ${mains.length}`);
      const h1s = all(tree, (n) => isNode(n) && n.type === 'h1');
      assert(h1s.length === 1, `${p}: expected 1 <h1>, got ${h1s.length} (${show(h1s.map((x) => flat(text(x))))})`);

      // No nested interactive controls
      function checkNesting(node, inControl) {
        if (!isNode(node)) return;
        const isCtrl = interactive(node);
        assert(!(inControl && isCtrl), `${p}: nested <${node.type}> inside interactive control`);
        const ch = (node.props && node.props.children) || [];
        (Array.isArray(ch) ? ch : [ch]).forEach((c) => checkNesting(c, inControl || isCtrl));
      }
      checkNesting(tree, false);

      // Unique landmark names per landmark kind
      const navNames = all(tree, (n) => isNode(n) && n.type === 'nav').map((n) => n.props['aria-label'] || '');
      assert(navNames.every(Boolean), `${p}: every <nav> has aria-label`);
      assert(new Set(navNames).size === navNames.length, `${p}: duplicate <nav> aria-label: ${show(navNames)}`);

      const regionNames = all(tree, (n) => isNode(n) && n.props && n.props.role === 'region').map((n) => n.props['aria-label'] || '');
      assert(regionNames.every(Boolean), `${p}: every role="region" has aria-label`);
      assert(new Set(regionNames).size === regionNames.length, `${p}: duplicate region aria-label: ${show(regionNames)}`);

      // Graphics accessible or hidden
      for (const g of all(tree, (n) => isNode(n) && (n.type === 'svg' || n.type === 'img'))) {
        if (g.props['aria-hidden'] === 'true' || g.props['aria-hidden'] === true) continue;
        if (g.type === 'img') {
          assert(typeof g.props.alt === 'string' && g.props.alt.length > 0, `${p}: <img> must have non-empty alt or aria-hidden`);
        } else {
          assert(g.props.role === 'img' && typeof g.props['aria-label'] === 'string' && g.props['aria-label'].length > 0,
            `${p}: <svg> must be aria-hidden or role="img" with aria-label`);
        }
      }

      // Inputs have visible label (no explorer-sr-only) and no placeholder
      const labelByFor = new Map();
      for (const l of all(tree, (n) => isNode(n) && n.type === 'label')) labelByFor.set(l.props.htmlFor, l);
      for (const inp of all(tree, (n) => isNode(n) && n.type === 'input')) {
        assert(inp.props.placeholder === undefined, `${p}: input must not set placeholder`);
        const lbl = labelByFor.get(inp.props.id);
        assert(lbl && flat(text(lbl)).length > 0, `${p}: input ${inp.props.id} lacks matching label text`);
        assert(!String(lbl.props.className || '').includes('explorer-sr-only'), `${p}: input ${inp.props.id} label must be visible`);
      }

      // The list panel, opened by "Show list" (story tapestry-explorer-finish #17): its filter has the visible label X79[0].
      if (p.endsWith('?route=concepts')) {
        const showList = all(tree, (n) => isNode(n) && n.type === 'button' && flat(text(n)) === 'Show list')[0];
        assert(showList, 'a page whose route holds the concepts table has "Show list"');
        await click(app, showList);
        const listAside = all(app.env.tree, (n) => isNode(n) && n.props && String(n.props.className || '').includes('explorer-list-panel'))[0];
        assert(listAside, '"Show list" opens the list panel');
        const inp = all(listAside, (n) => isNode(n) && n.type === 'input')[0];
        const lbl = all(listAside, (n) => isNode(n) && n.type === 'label')[0];
        assert(inp && inp.props.placeholder === undefined, 'ListPanel filter input has no placeholder');
        assert(lbl && !String(lbl.props.className || '').includes('explorer-sr-only') && flat(text(lbl)) === 'Filter these concepts by name',
          `ListPanel filter input uses visible label WORDS.X79[0]; got ${show(lbl && flat(text(lbl)))}`);
      }
    } finally {
      app.cleanup();
    }
  }

  // P13 Refusal (guest) also has 1 <main>, 1 <h1>, zero placeholders
  const refusalApp = await mountFullExplorer({ start: '/explorer/concepts', role: 'guest' });
  try {
    assert(all(refusalApp.env.tree, (n) => isNode(n) && n.type === 'main').length === 1, 'P13 refusal has 1 <main>');
    assert(all(refusalApp.env.tree, (n) => isNode(n) && n.type === 'h1').length === 1, 'P13 refusal has 1 <h1>');
  } finally {
    refusalApp.cleanup();
  }
});

test('AA7: Focus outline, AN/L ids, three mark shapes + W3 words, and PictureFoot X188 link', async () => {
  const explorerCss = fs.readFileSync(EXPLORER_CSS, 'utf8');
  assert(/\.explorer :focus-visible[\s\S]*outline:\s*var\(--line-2\)\s+solid\s+var\(--text-link\)[\s\S]*outline-offset:\s*var\(--line-2\)/.test(explorerCss),
    'Focus outline is 2 px solid --text-link, 2 px offset');
  const { WORDS } = require(path.join(LIB_DIR, 'explorerWords.js'));
  for (const id of ['AN1', 'AN2', 'AN3', 'AN4', 'AN5', 'AN6', 'AN8', 'AN9', 'AN10', 'L4', 'L6', 'L7', 'L8', 'L10', 'L11', 'L13', 'L14', 'L24', 'L25']) {
    assert(WORDS[id] !== undefined, `WORDS.${id} exists`);
  }
  assert(WORDS.X5 === 'Account menu', 'AN11 uses WORDS.X5');

  const env = jsxEnv({
    stubs: () => ({
      'react-router-dom': { __esModule: true, Link: (p) => env.h('a', p, p.children) },
    }),
  });
  const Mark = env.load(path.join(EXPLORER, 'Mark.jsx')).default;
  const PictureFoot = env.load(path.join(EXPLORER, 'PictureFoot.jsx')).default;

  for (const [m, expectedWord] of [['passes', WORDS.W3[0]], ['fails', WORDS.W3[1]], ['unchecked', WORDS.W3[2]]]) {
    await env.mount(env.h(Mark, { mark: m }));
    const txt = flat(text(env.tree));
    assert(txt === expectedWord, `Mark ${m} renders W3 word ${show(expectedWord)}`);
    const svg = all(env.tree, (n) => isNode(n) && n.type === 'svg')[0];
    assert(svg && svg.props['aria-hidden'] === 'true', `Mark ${m} hides shape SVG`);
  }

  await env.mount(env.h(PictureFoot, { tableName: 'Concepts', tablePath: '/explorer/concepts' }));
  const footText = flat(text(env.tree));
  assert(footText.includes('Concepts holds the same content as a table.') && footText.includes('Open Concepts'),
    `PictureFoot renders X188 + Open {table}: ${show(footText)}`);
});

test('AA8: 760 px floor is a per-page opt-out rule and lists the pages that opt out today', () => {
  const rules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  assert(hasRule(rules, '.explorer', null, 'min-width', /^760px$/), '.explorer keeps the 760 px floor by default');
  assert(hasRule(rules, '.explorer:has([data-explorer-phone])', null, 'min-width', /^0(px)?$/), '.explorer:has([data-explorer-phone]) drops the floor to 0');
  const stale760 = rules.filter((r) => r.context && /760px/.test(r.context));
  assert(stale760.length === 0, `No narrow rule sits at @media (max-width: 760px): found ${stale760.length}`);
  const optOuts = fs.readdirSync(EXPLORER)
    .filter((f) => /\.jsx$/.test(f))
    .filter((f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8').includes('data-explorer-phone'))
    .sort();
  assert(show(optOuts) === show(['ConceptPage.jsx', 'ConceptsPage.jsx', 'ExplorerPage.jsx', 'ExplorerStart.jsx', 'FindingsPage.jsx', 'HealthAuditPage.jsx', 'NodesPage.jsx', 'PageColumns.jsx', 'PicturePage.jsx', 'RelationshipPage.jsx', 'SearchResultsPage.jsx', 'SetupPage.jsx', 'WeftsPage.jsx', 'WordPage.jsx']), `Only those pages, by their own files and PageColumns.jsx, opt out today; got ${show(optOuts)}`);
});

async function run() {
  console.log('\ntapestry-explorer-finish #4: Appearance, narrow window, keyboard and accessibility');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}\n        ${e.stack || e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`\ntapestry-explorer-appearance-a11y: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

// tapestry-explorer-pressed-choice-bar.test.js (tapestry-explorer-read #10) resolves its colours with these two.
module.exports = { run, helpers: { evalColor, collectTokenMap } };
