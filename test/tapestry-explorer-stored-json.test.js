'use strict';
/**
 * tapestry-explorer-nodes #5: Advanced, "Stored JSON", rendered in Node via test/helpers/jsxRender.js.
 * Covers tab navigation (?advanced=stored) with preserved route and trail, non-word fallback,
 * R3-StoredToday / R3-StoredBuilt / R3-StoredThree / R3-StoredBuiltGone / R3-StoredInvalid /
 * R3-StoredTwoTags / R3-StoredView states, independent per-place loading and failure states
 * (X46, X47, X210, X211, L15) with targeted retry, 20-row diff cap with "Show all {n}", and
 * inline read-only JSON viewer with line numbers and untouched URL.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.test-plan.md (SP1-SP7)
 *
 * Stack-free.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const NL = String.fromCharCode(10);
const HOST = 'home.tapestry.example';
const ORIGIN = `https://${HOST}`;
const ASSISTANT = 'a7173e2c'.repeat(8);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const isNode = (x) => x && typeof x === 'object' && 'type' in x;

let wc = null;
function words(id) {
  if (!wc) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    wc = rows;
  }
  const r = wc.get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words ?? r.Line);
  assert(raw !== undefined, `test bug: words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

function W() {
  const one = (id) => words(id)[0];
  return {
    RA1: one('RA1'), RA2: words('RA2'), RA3: one('RA3'), RA4: one('RA4'), RA5: one('RA5'), RA6: one('RA6'),
    RA7: one('RA7'), RA8: one('RA8'), RA9: one('RA9'), RA10: one('RA10'), RA11: one('RA11'), RA12: one('RA12'),
    RA13: words('RA13'), RA14: words('RA14'), RA15: words('RA15'),
    AN8: words('AN8'), L4: one('L4'), L7: one('L7'), L15: one('L15'),
    X8: one('X8'), X33: words('X33'), X46: one('X46'), X47: one('X47'), X48: one('X48'), X83: one('X83'), X133: one('X133'),
    X196: one('X196'), X197: one('X197'), X198: words('X198'), X199: words('X199'),
    X205: words('X205'), X206: words('X206'), X207: words('X207'), X208: words('X208'), X209: words('X209'), X210: words('X210'), X211: one('X211'),
  };
}
const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => vals[k]);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  writtenSchema: uuid(1),
  writtenConcept: uuid(2),
  rover: uuid(3),
  dog: uuid(4),
  outside: uuid(5),
  schemaDogs: uuid(10),
  schemaWords: uuid(11),
  tag1: uuid(21),
  tag2: uuid(22),
  missing: uuid(99),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const err = (status, code) => ({ __status: status, body: { success: false, code, error: code } });
const nodeObj = (key, name) => ({ tapestryKey: key, name, address: `39999:${ASSISTANT}:${key}`, author: ASSISTANT, own: true });

function checkPass(schemaKey, schemaName, conceptKey, conceptName, conceptKeyName) {
  return {
    schema: { tapestryKey: schemaKey, name: schemaName },
    concept: { tapestryKey: conceptKey, name: conceptName, key: conceptKeyName },
    outcome: 'passes',
    cause: null,
    problem: null,
    olderWordSchema: false,
    findings: [],
  };
}

function checkMissingGc(schemaKey, schemaName, conceptKey, conceptName, conceptKeyName) {
  return {
    schema: { tapestryKey: schemaKey, name: schemaName },
    concept: { tapestryKey: conceptKey, name: conceptName, key: conceptKeyName },
    outcome: 'fails',
    cause: null,
    problem: null,
    olderWordSchema: false,
    findings: [{ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' }, words: 'must have required property graphContext' }],
  };
}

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
  r.back = () => { if (r.at > 0) { r.at -= 1; tell(); } };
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
  await new Promise((r) => setTimeout(r, 15));
  await p.env.settle();
}

function makeHarness({ responder, role = 'owner' } = {}) {
  const calls = [];
  const baseHandlers = {
    'user-classification': () => ok({ role }),
    'list-tapestries': () => ok({ tapestries: [] }),
    'list-graphs': () => ok({ graphs: [], total: 0 }),
    resolve: (q) => ok({ candidate: { tapestryKey: q.get('node'), name: 'Rover' } }),
    'describe-properties': (q) => ok({
      node: nodeObj(q.get('node'), q.get('node') === K.outside ? 'Stray' : 'Rover'),
      labels: ['TapestryNode'],
      author: { as: 'assistant', pubkey: ASSISTANT },
      tags: { total: 0, items: [] },
      properties: [{ name: 'tapestryKey', value: q.get('node'), type: 'STRING NOT NULL' }],
      neo4jId: '4:abc:1',
    }),
    'describe-non-word': (q) => ok({
      node: nodeObj(q.get('node'), q.get('node') === K.outside ? 'Stray' : 'Node'),
      kind: 'outside',
      workedOutName: null,
      pov: POV,
      outside: { isHeader: false, names: null, description: null },
    }),
    'list-validation-nodes': (q) => {
      const n = q.get('node');
      if (n === K.outside) return ok({ node: nodeObj(n, 'Stray'), pov: POV, concepts: [], validationNodes: [], place: null });
      const name = n === K.writtenSchema ? 'written content schema' : 'Rover';
      return ok({
        node: nodeObj(n, name),
        pov: POV,
        concepts: [{ tapestryKey: K.dog, name: 'dog' }],
        validationNodes: [{ tapestryKey: K.schemaDogs, name: 'JSON schema for the concept of dogs', concept: K.dog }],
        place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } },
      });
    },
  };

  async function fetch(url) {
    const u = new URL(url, ORIGIN);
    const segs = u.pathname.split('/').filter(Boolean);
    const kind = segs[segs.length - 1];
    calls.push({ kind, query: u.searchParams });
    if (kind === 'describe-stored-json' && responder) {
      const custom = await responder(u.searchParams);
      if (custom) return { status: custom.__status, ok: custom.__status >= 200 && custom.__status < 300, json: async () => custom.body };
    }
    const raw = baseHandlers[kind] ? await baseHandlers[kind](u.searchParams) : err(404, 'unknown');
    return { status: raw.__status, ok: raw.__status >= 200 && raw.__status < 300, json: async () => JSON.parse(JSON.stringify(raw.body)) };
  }

  return { fetch, calls };
}

async function open({ at, responder, role = 'owner' } = {}) {
  const { fetch, calls } = makeHarness({ responder, role });
  const p = { status: [], router: makeRouter(at), calls };
  const clipboard = { writeText: () => Promise.resolve() };
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const win = {
    document: doc, fetch, navigator: { clipboard, userAgent: 'node' }, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: ORIGIN, pathname: '/explorer', search: '', hash: '', href: `${ORIGIN}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  p.router.subscribe(() => { const l = p.router.location(); win.location.pathname = l.pathname; win.location.search = l.search; win.location.href = `${ORIGIN}${l.pathname}${l.search}`; });
  { const l = p.router.location(); win.location.pathname = l.pathname; win.location.search = l.search; win.location.href = `${ORIGIN}${l.pathname}${l.search}`; }
  p.restore = install({ window: win, document: doc, navigator: win.navigator, fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router };
    p.env = jsxEnv({
      stubs: (h) => {
        const router = routerModule(h, ref);
        return {
          'react-router-dom': router.module,
          'pages/explorer/ds/Button': { __esModule: true, Button: (pr) => h('button', pr, pr.children) },
          'pages/explorer/ds/Card': { __esModule: true, Card: (pr) => h('div', { ...pr, 'data-ds': 'Card' }, pr.children) },
        };
      },
    });
    ref.React = p.env.React;
    const mod = p.env.load(ROUTES);
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    const trailMod = p.env.load(path.join(EXPLORER, 'useTrail.js'));
    const Trail = p.env.load(path.join(EXPLORER, 'Trail.jsx')).default;
    const router = routerModule(p.env.h, ref);
    const { Outlet } = router.module;
    const context = { onReadStatus: (s) => { p.status.push(s); } };
    function Shell() {
      const t = trailMod.useTrail({ active: true, onReadStatus: context.onReadStatus });
      return p.env.h('div', { className: 'explorer' },
        p.env.h(Trail, { items: t.items, onMore: t.onMore }),
        p.env.h(trailMod.TrailContext.Provider, { value: t.links }, p.env.h(Outlet, { context })));
    }
    ref.tree = [{ path: '/explorer', element: p.env.h(Shell), children: routes }];
    await p.env.mount(p.env.h(router.RouterRoot));
    await calm(p);
    return p;
  } catch (err2) {
    p.restore();
    throw err2;
  }
}

async function withPage(opts, fn) {
  const p = await open(opts);
  try {
    await fn(p);
    assert(p.env.errors.length === 0, `render errors: ${show(p.env.errors)}`);
  } finally {
    p.restore();
  }
}

function hold() {
  let release;
  const p = new Promise((r) => { release = r; });
  p.release = release;
  return p;
}

const body = (p) => flat(text(p.env.tree));
const navNamed = (tree, name) => all(tree, (n) => isNode(n) && n.type === 'nav' && n.props['aria-label'] === name)[0] || null;
const linksNamed = (root, name) => all(root, (n) => isNode(n) && n.type === 'a' && (flat(text(n)) === name || n.props['aria-label'] === name));
const buttonsNamed = (root, name) => all(root, (n) => isNode(n) && n.type === 'button' && (flat(text(n)) === name || n.props['aria-label'] === name));
const regionsNamed = (root, name) => all(root, (n) => isNode(n) && n.props && n.props.role === 'region' && n.props['aria-label'] === name);
const here = (p) => p.router.here();
const qOf = (href) => new URL(href, ORIGIN).searchParams;
async function press(p, el) { el.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} }); await calm(p); }

const storedBase = (nodeKey, builtAt = null) => ({
  node: nodeObj(nodeKey, 'Rover'),
  place: 'all',
  builtAt,
  validationNodes: [{ schema: { tapestryKey: K.schemaDogs, name: 'JSON schema for the concept of dogs' }, concept: { tapestryKey: K.dog, name: 'dog', key: 'dog' } }],
});

test('SP1: clicking "Stored JSON" opens ?advanced=stored with aria-current="page" and keeps route & trail; non-word ignores ?advanced=stored', async () => {
  const w = W();
  const route = `concepts.c-${K.dog}.elements`;
  const responder = (q) => {
    const place = q.get('place');
    return ok({
      ...storedBase(K.rover),
      place,
      jsonTags: place === 'json-tags' ? [] : null,
      tapestryValue: place === 'tapestry-value' ? { holds: 'nothing', text: null, json: null, equalsName: false, checks: [] } : null,
      tapestryJson: place === 'tapestry-json' ? { holds: 'nothing', text: null, json: null, builtAt: null, checks: [] } : null,
    });
  };
  await withPage({ at: `/explorer/node/${K.rover}?from=${K.dog}&advanced=properties&route=${route}`, responder }, async (p) => {
    const tabs = navNamed(p.env.tree, fill(w.L4, { name: 'Rover' }));
    const link = linksNamed(tabs, w.X198[1])[0];
    assert(link && qOf(link.props.href).get('advanced') === 'stored' && qOf(link.props.href).get('route') === route,
      'SP1: Stored JSON tab link preserves route & from');
    await press(p, link);
    assert(qOf(here(p)).get('advanced') === 'stored', `SP1: navigated to ?advanced=stored; at ${here(p)}`);
    const tabsAfter = navNamed(p.env.tree, fill(w.L4, { name: 'Rover' }));
    const cur = linksNamed(tabsAfter, w.X198[1])[0];
    assert(cur && cur.props['aria-current'] === 'page', 'SP1: Stored JSON has aria-current="page"');
    const back = linksNamed(p.env.tree, fill(w.X197, { name: 'Rover' }))[0];
    assert(back && qOf(back.props.href).get('advanced') === null, 'SP1: Back to {name} clears advanced parameter');
  });

  await withPage({ at: `/explorer/node/${K.outside}?advanced=stored` }, async (p) => {
    assert(!navNamed(p.env.tree, fill(w.L4, { name: 'Stray' })), 'SP1: non-word has no tab row');
    assert(body(p).includes(w.X199[0]) && !body(p).includes(w.RA1), 'SP1: non-word opens Neo4j properties on ?advanced=stored');
  });
});

test('SP2 [R3-StoredToday]: json tag RA4 failure, tapestryValue equalsName (RA3 + RA5), never-built Tapestry JSON (RA12 + RA6), and RA14 single-place Compared', async () => {
  const w = W();
  const responder = (q) => {
    const place = q.get('place');
    return ok({
      ...storedBase(K.writtenSchema),
      place,
      jsonTags: place === 'json-tags'
        ? [{ tapestryKey: K.tag1, holds: 'json', text: '{"word":{}}', json: { word: {} }, checks: [checkMissingGc(K.schemaWords, 'JSON schema for the concept of words', K.writtenConcept, 'word', 'word')] }]
        : null,
      tapestryValue: place === 'tapestry-value'
        ? { holds: 'non-json', text: 'Rover', json: null, equalsName: true, checks: [] }
        : null,
      tapestryJson: place === 'tapestry-json'
        ? { holds: 'nothing', text: null, json: null, builtAt: null, checks: [] }
        : null,
    });
  };
  await withPage({ at: `/explorer/node/${K.writtenSchema}?advanced=stored`, responder }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.RA1), 'SP2: RA1 present');
    assert(txt.includes(w.RA4), 'SP2: RA4 graphContext missing sentence present');
    assert(txt.includes(w.RA2[1]) && txt.includes(w.RA3) && txt.includes(w.RA5), 'SP2: tapestryValue shows RA2[1], RA3, and RA5');
    assert(txt.includes(w.RA2[2]) && txt.includes(w.RA12) && txt.includes(w.RA6), 'SP2: Tapestry JSON shows RA2[2], RA12, and RA6');
    assert(txt.includes(w.RA14[0]) && txt.includes(w.RA14[1]), 'SP2: Compared shows RA14 one-place message');
  });
});

test('SP3 [R3-StoredBuilt, R3-StoredThree]: strict pairs, Not set (X83), RA15 forms, and 20-row cap with Show all {n}', async () => {
  const w = W();
  const bigLeft = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`k${i}`, `a${i}`]));
  const bigRight = Object.fromEntries(Array.from({ length: 23 }, (_, i) => [`k${i}`, `b${i}`]));
  const responder = (q) => {
    const place = q.get('place');
    return ok({
      ...storedBase(K.rover, '2026-11-16T07:21:00.000Z'),
      place,
      jsonTags: place === 'json-tags'
        ? [{ tapestryKey: K.tag1, holds: 'json', text: JSON.stringify(bigLeft), json: bigLeft, checks: [checkPass(K.schemaDogs, 'JSON schema for the concept of dogs', K.dog, 'dog', 'dog')] }]
        : null,
      tapestryValue: place === 'tapestry-value'
        ? { holds: 'json', text: JSON.stringify(bigLeft), json: bigLeft, equalsName: false, checks: [checkPass(K.schemaDogs, 'JSON schema for the concept of dogs', K.dog, 'dog', 'dog')] }
        : null,
      tapestryJson: place === 'tapestry-json'
        ? { holds: 'json', text: JSON.stringify(bigRight), json: bigRight, builtAt: '2026-11-16T07:21:00.000Z', checks: [checkPass(K.schemaDogs, 'JSON schema for the concept of dogs', K.dog, 'dog', 'dog')] }
        : null,
    });
  };
  await withPage({ at: `/explorer/node/${K.rover}?advanced=stored`, responder }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.RA10.replace('{date}', '16 Nov 2026, 07:21 UTC')), 'SP3: RA10 build date shown');
    assert(txt.includes(w.X208[0]) && txt.includes(w.RA13[0]), 'SP3: json tag node and tapestryValue strictly equal');
    assert(txt.includes(w.X208[1]) && txt.includes(w.RA15[0]), 'SP3: json tag node and Tapestry JSON shows RA15 form 0');
    assert(txt.includes(w.X208[2]) && txt.includes(fill(w.RA15[1], { place: w.X205[1] })), 'SP3: tapestryValue and Tapestry JSON shows RA15 form 1');
    assert(txt.includes(fill(w.RA13[2], { n: '24' })), 'SP3: shows 24 differences');
    assert(!txt.includes('k23'), 'SP3: 24th diff row capped behind Show all 24');
    const showAllBtn = buttonsNamed(p.env.tree, fill(w.X209[3], { n: '24' }))[0];
    assert(showAllBtn, 'SP3: Show all 24 button rendered');
    await press(p, showAllBtn);
    const expanded = body(p);
    assert(expanded.includes('k23') && expanded.includes(w.X83), 'SP3: clicking Show all 24 reveals k23 and Not set');
  });
});

test('SP4 [R3-StoredBuiltGone, R3-StoredInvalid]: RA11 built-gone and non-JSON without RA3', async () => {
  const w = W();
  const responder = (q) => {
    const place = q.get('place');
    return ok({
      ...storedBase(K.rover, '2026-11-16T07:23:00.000Z'),
      place,
      jsonTags: place === 'json-tags' ? [] : null,
      tapestryValue: place === 'tapestry-value' ? { holds: 'non-json', text: '{broken', json: null, equalsName: false, checks: [] } : null,
      tapestryJson: place === 'tapestry-json' ? { holds: 'nothing', text: null, json: null, builtAt: '2026-11-16T07:23:00.000Z', checks: [] } : null,
    });
  };
  await withPage({ at: `/explorer/node/${K.rover}?advanced=stored`, responder }, async (p) => {
    const txt = body(p);
    assert(txt.includes(fill(w.RA11, { date: '16 Nov 2026, 07:23 UTC' })), 'SP4: RA11 shown');
    assert(!txt.includes(w.RA3), 'SP4: equalsName false omits RA3');
    assert(txt.includes(w.RA14[2]), 'SP4: No place holds JSON');
  });
});

test('SP5 [R3-StoredTwoTags]: two json tag nodes show X206 cards and X208[3] strictly equal comparison', async () => {
  const w = W();
  const doc = { dog: { name: 'Rover' } };
  const responder = (q) => {
    const place = q.get('place');
    return ok({
      ...storedBase(K.rover),
      place,
      jsonTags: place === 'json-tags'
        ? [
          { tapestryKey: K.tag1, holds: 'json', text: '{"dog":{"name":"Rover"}}', json: doc, checks: [checkPass(K.schemaDogs, 'JSON schema for the concept of dogs', K.dog, 'dog', 'dog')] },
          { tapestryKey: K.tag2, holds: 'json', text: '{"dog":{"name":"Rover"}}', json: doc, checks: [checkPass(K.schemaDogs, 'JSON schema for the concept of dogs', K.dog, 'dog', 'dog')] },
        ]
        : null,
      tapestryValue: place === 'tapestry-value' ? { holds: 'nothing', text: null, json: null, equalsName: false, checks: [] } : null,
      tapestryJson: place === 'tapestry-json' ? { holds: 'nothing', text: null, json: null, builtAt: null, checks: [] } : null,
    });
  };
  await withPage({ at: `/explorer/node/${K.rover}?advanced=stored`, responder }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.X206[0]) && txt.includes(w.X206[1]), 'SP5: two json tag node cards shown');
    assert(txt.includes(w.X208[3]) && txt.includes(w.RA13[0]), 'SP5: X208[3] strictly equal comparison shown');
  });
});

test('SP6 [R3-StoredView]: View toggles Hide, shows region L7 with aria-hidden line numbers and full text without changing URL; nothing omits View', async () => {
  const w = W();
  const sampleText = Array.from({ length: 45 }, (_, i) => `line-${i + 1}`).join('\n');
  const responder = (q) => {
    const place = q.get('place');
    return ok({
      ...storedBase(K.rover),
      place,
      jsonTags: place === 'json-tags'
        ? [{ tapestryKey: K.tag1, holds: 'json', text: sampleText, json: { ok: true }, checks: [] }]
        : null,
      tapestryValue: place === 'tapestry-value' ? { holds: 'nothing', text: null, json: null, equalsName: false, checks: [] } : null,
      tapestryJson: place === 'tapestry-json' ? { holds: 'nothing', text: null, json: null, builtAt: null, checks: [] } : null,
    });
  };
  await withPage({ at: `/explorer/node/${K.rover}?advanced=stored`, responder }, async (p) => {
    const urlBefore = here(p);
    const viewButtons = buttonsNamed(p.env.tree, fill(w.AN8[0], { place: w.X205[0], name: 'Rover' }));
    assert(viewButtons.length === 1 && viewButtons[0].props['aria-expanded'] === false, 'SP6: only place with text has View button');
    assert(all(p.env.tree, (n) => isNode(n) && n.type === 'button' && flat(text(n)) === w.X207[0]).length === 1, 'SP6: nothing cards omit View button');
    await press(p, viewButtons[0]);
    assert(here(p) === urlBefore, 'SP6: viewer state is not stored in URL (B24)');
    const region = regionsNamed(p.env.tree, fill(w.L7, { place: w.X205[0], name: 'Rover' }))[0];
    assert(region, 'SP6: named region L7 mounted when open');
    assert(flat(text(region)).includes('line-45'), 'SP6: all 45 lines shown without truncation');
    assert(all(region, (n) => isNode(n) && n.props['aria-hidden'] === 'true' && flat(text(n)).includes('45')).length >= 1,
      'SP6: line numbers sit in aria-hidden column');
    assert(all(p.env.tree, (n) => isNode(n) && String(n.props.className || '').includes('explorer-stored-card-open')).length === 1,
      'SP6: open card spans full row');
    const hideBtn = buttonsNamed(p.env.tree, fill(w.AN8[1], { place: w.X205[0], name: 'Rover' }))[0];
    assert(hideBtn && hideBtn.props['aria-expanded'] === true && flat(text(hideBtn)) === w.X207[1], 'SP6: button updates to Hide');
    await press(p, hideBtn);
    assert(regionsNamed(p.env.tree, fill(w.L7, { place: w.X205[0], name: 'Rover' })).length === 0, 'SP6: Hide closes viewer');
  });
});

test('SP7: independent loading (L15, X210) and independent LMDB/Neo4j failures (X211, X46, X47) with targeted Try again recovery', async () => {
  const w = W();
  const lmdbGate = hold();
  let lmdbTries = 0;
  const responder = async (q) => {
    const place = q.get('place');
    if (place === 'json-tags') {
      return ok({ ...storedBase(K.rover), place, jsonTags: [{ tapestryKey: K.tag1, holds: 'json', text: '{}', json: {}, checks: [] }], tapestryValue: null, tapestryJson: null });
    }
    if (place === 'tapestry-value') {
      return err(500, 'neo4j-down');
    }
    lmdbTries += 1;
    if (lmdbTries === 1) {
      await lmdbGate;
      return err(500, 'lmdb-down');
    }
    return ok({ ...storedBase(K.rover, '2026-11-16T07:21:00.000Z'), place, jsonTags: null, tapestryValue: null, tapestryJson: { holds: 'nothing', text: null, json: null, builtAt: '2026-11-16T07:21:00.000Z', checks: [] } });
  };

  await withPage({ at: `/explorer/node/${K.rover}?advanced=stored`, responder }, async (p) => {
    const loadingText = body(p);
    assert(loadingText.includes(fill(w.L15, { place: w.X205[2] })), 'SP7: Tapestry JSON shows L15 while loading');
    assert(loadingText.includes(w.X210[0]) && loadingText.includes(fill(w.X210[1], { place: w.X205[2] })), 'SP7: Compared shows Comparing + Waiting');
    assert(loadingText.includes(w.X211) && loadingText.includes(w.X47), 'SP7: tapestryValue failure shows X211 + X47 independently');

    lmdbGate.release();
    await calm(p);
    const failedText = body(p);
    assert(failedText.includes(w.X46) && failedText.includes(w.X47) && failedText.includes(w.X48), 'SP7: both X46 and X47 plus X48 on Compared');
    const retryButtons = buttonsNamed(p.env.tree, w.X33[0]);
    assert(retryButtons.length === 2, 'SP7: each failed card has its own Try again button');
    await press(p, retryButtons[1]);
    const recovered = body(p);
    assert(!recovered.includes(w.X46) && recovered.includes(fill(w.RA11, { date: '16 Nov 2026, 07:21 UTC' })), 'SP7: Try again recovers Tapestry JSON alone');
    assert(recovered.includes(w.X47) && recovered.includes(w.X48), 'SP7: untouched failed card stays failed and Compared keeps X48');
  });

  await withPage({ at: `/explorer/node/${K.rover}?advanced=stored`, responder: () => err(401, 'unauthorized'), role: 'visitor' }, async (p) => {
    assert(p.status.includes(401), `SP7: 401 calls onReadStatus; got ${show(p.status)}`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #5: Stored JSON UI tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err2) {
      fail += 1;
      failures.push({ name: t.name, message: err2.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err2.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
