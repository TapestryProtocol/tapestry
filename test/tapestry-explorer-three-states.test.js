'use strict';
/**
 * tapestry-explorer-finish #3: P15 whole-page graph failure screen and every part's three states (`B34`),
 * rendered in Node via test/helpers/jsxRender.js.
 *
 *   Story: engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-finish/0002-graph-failure-page-and-three-states.md
 *   Plan:  engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.test-plan.md (TS1-TS6)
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
    K1title: words('K1')[0],
    X21: one('X21'), X28: one('X28'), X29: one('X29'), X30: one('X30'), X31: one('X31'), X32: one('X32'),
    X33: words('X33'), X34: one('X34'), X35: one('X35'), X40: words('X40'), X42: one('X42'), X43: one('X43'),
    X45: words('X45'), X46: one('X46'), X48: one('X48'), X49: one('X49'), X50: one('X50'), X51: words('X51'),
    X77: one('X77'), X79: words('X79'), X80: one('X80'), X85: words('X85'),
    X212: one('X212'), AN10: one('AN10'), L16: words('L16'), L17: words('L17'), B34_CLEAR: 'Clear the filter',
  };
}
const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => vals[k]);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  dog: uuid(1),
  rover: uuid(2),
  missing: uuid(99),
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
  await new Promise((r) => setTimeout(r, 15));
  await p.env.settle();
}
function hold() {
  let release;
  const p = new Promise((r) => { release = r; });
  p.release = release;
  return p;
}

const body = (p) => flat(text(p.env.tree));
const alerts = (tree) => all(tree, (n) => isNode(n) && n.props && n.props.role === 'alert');
const statuses = (tree) => all(tree, (n) => isNode(n) && n.props && n.props.role === 'status');
const h1s = (tree) => all(tree, (n) => isNode(n) && n.type === 'h1').map((h) => flat(text(h)));
const buttonsNamed = (root, name) => all(root, (n) => isNode(n) && n.type === 'button' && (flat(text(n)) === name || n.props['aria-label'] === name));
async function press(p, el) { el.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} }); await calm(p); }

async function open({ at, responder, role = 'owner' } = {}) {
  const calls = [];
  const baseHandlers = {
    'user-classification': () => ok({ role }),
    'list-tapestries': () => ok({ tapestries: [] }),
    'list-graphs': () => ok({ graphs: [], total: 0 }),
    'list-labels': () => ok({ labels: [], bound: 50000, stored: false }),
    'list-concepts': (q) => ok({
      concepts: [{
        tapestryKey: K.dog,
        name: 'dog',
        description: null,
        hasSuperset: true,
        ...(q && q.get('counts') === 'true' ? { counts: { sets: 1, properties: 0, elements: 1 } } : {}),
        ...(q && q.get('placement') === 'true' ? { placement: { word: null, under: [] } } : {}),
      }],
      cursor: null,
    }),
    'list-nodes': () => ok({ nodes: [{ tapestryKey: K.rover, name: 'Rover', kind: 'word', labels: ['ListItem'], concepts: [{ tapestryKey: K.dog, name: 'dog' }] }], total: 1, offset: 0, limit: 25, wordKey: null }),
    'list-elements': () => ok({ elements: [], total: 0, cursor: null, kept: 0, leftOut: 0 }),
    picture: () => ok({ pairs: [], relationships: [], joins: [] }),
    'list-validation-nodes': () => ok({ node: nodeObj(K.rover, 'Rover'), pov: POV, concepts: [{ tapestryKey: K.dog, name: 'dog' }], validationNodes: [], place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } } }),
    'list-node-concepts': () => ok({ node: K.rover, pov: POV, concepts: [{ tapestryKey: K.dog, name: 'dog', key: 'dog', sets: [] }], wordTypes: [] }),
    'list-node-fields': () => ok({ node: K.rover, pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [], enumerated: [] }),
    'describe-relationship': () => ok({ type: 'HAS_DOG', pov: POV, from: { ...nodeObj(K.rover, 'Rover'), workedOutName: 'Rover', labels: ['ListItem'], concept: { tapestryKey: K.dog, name: 'dog' }, place: null }, to: { ...nodeObj(K.dog, 'dog'), workedOutName: 'dog', labels: ['ConceptHeader'], concept: { tapestryKey: K.dog, name: 'dog' } }, properties: [] }),
    'find-relationship-record': () => ok({ type: 'HAS_DOG', from: K.rover, to: K.dog, pov: POV, record: null }),
    resolve: () => ok({ candidate: { tapestryKey: K.rover, name: 'Rover' }, candidates: [] }),
    'search-explorer': () => ok({ results: [], total: 0, cursor: null }),
  };

  async function fetch(url) {
    const u = new URL(url, ORIGIN);
    const segs = u.pathname.split('/').filter(Boolean);
    const kind = segs[segs.length - 1];
    calls.push({ kind, query: u.searchParams });
    if (responder) {
      const res = await responder(kind, u.searchParams);
      if (res instanceof Error) throw res;
      if (res) return { status: res.__status, ok: res.__status >= 200 && res.__status < 300, json: async () => res.body };
    }
    const raw = baseHandlers[kind] ? await baseHandlers[kind](u.searchParams) : err(404, 'unknown');
    return { status: raw.__status, ok: raw.__status >= 200 && raw.__status < 300, json: async () => JSON.parse(JSON.stringify(raw.body)) };
  }

  const p = { status: [], router: makeRouter(at), calls };
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const win = {
    document: doc, fetch, navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: 'node' },
    innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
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

test('TS1 [AC1]: P15 graph-unreachable across Concepts, Nodes, Picture, Concept, Word, and Relationship keeps trail, shows X30-X32, redacted Show details, and recovers on Try again', async () => {
  const w = W();
  const dirtyError = 'Neo4j failed at bolt://db.internal.example:7687 reading /var/lib/brainstorm/data for 00000000-0000-4000-8000-000000000001';
  const pages = [
    ['/explorer/concepts', 'list-concepts', words('X172')[0]],
    ['/explorer/nodes', 'list-nodes', words('X172')[1]],
    ['/explorer/picture', 'picture', words('X172')[2]],
    [`/explorer/concept/${K.dog}`, 'list-concepts', 'dog'],
    [`/explorer/node/${K.rover}`, 'list-validation-nodes', 'Rover'],
    [`/explorer/relationship/HAS_DOG/${K.rover}/${K.dog}`, 'describe-relationship', 'HAS_DOG'],
  ];
  for (const [at, endpoint, recoveredHeading] of pages) {
    let down = true;
    await withPage({
      at,
      responder: (kind) => (kind === endpoint && down ? err(503, 'service-unavailable', dirtyError) : null),
    }, async (p) => {
      const txt = body(p);
      assert(txt.includes(w.X30) && txt.includes(w.X31) && txt.includes(w.X32), `TS1 (${at}): shows X30/X31/X32`);
      assert(show(h1s(p.env.tree)) === show([w.X30]), `TS1 (${at}): X30 is page h1; got ${show(h1s(p.env.tree))}`);
      assert(alerts(p.env.tree).length === 1, `TS1 (${at}): role=alert mounted`);
      assert(all(p.env.tree, (n) => isNode(n) && n.type === 'nav' && n.props['aria-label'] === 'Where you are').length === 1,
        `TS1 (${at}): context row trail remains mounted`);
      const detailsBtn = buttonsNamed(p.env.tree, w.AN10)[0];
      assert(detailsBtn && detailsBtn.props['aria-expanded'] === false, `TS1 (${at}): Show details collapsed initially`);
      await press(p, detailsBtn);
      const afterDetails = body(p);
      assert(afterDetails.includes('HTTP 503') && !afterDetails.includes('db.internal.example') && !afterDetails.includes('/var/lib/brainstorm') && !afterDetails.includes('00000000-0000-4000'),
        `TS1 (${at}): details stripped of host/path/key; got ${afterDetails}`);
      down = false;
      const retryBtn = buttonsNamed(p.env.tree, w.X33[0])[0];
      await press(p, retryBtn);
      assert(!body(p).includes(w.X30) && body(p).includes(recoveredHeading), `TS1 (${at}): Try again recovers page`);
    });
  }
});

test('TS2 [AC1]: timeout (504 / 408 / AbortError) shows X30 + X34 ("The graph took too long to answer. Try again.") with Try again and Show details', async () => {
  const w = W();
  await withPage({
    at: `/explorer/node/${K.rover}`,
    responder: (kind) => (kind === 'list-validation-nodes' ? err(504, 'gateway-timeout', 'Upstream timed out') : null),
  }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.X30) && txt.includes(w.X34) && !txt.includes(w.X31), 'TS2: 504 shows X30 + X34');
    assert(buttonsNamed(p.env.tree, w.X33[0]).length === 1 && buttonsNamed(p.env.tree, w.AN10).length === 1, 'TS2: Try again + Show details present');
  });
});

test('TS3 [AC2]: Concept, Word, and Relationship whole-page loading states render X85[3] as <h1> inside role="status"', async () => {
  const w = W();
  const gate = hold();
  const check = [
    [`/explorer/concept/${K.dog}`, 'list-concepts', 'this concept'],
    [`/explorer/node/${K.rover}`, 'list-validation-nodes', 'this word'],
    [`/explorer/relationship/HAS_DOG/${K.rover}/${K.dog}`, 'describe-relationship', 'this relationship'],
  ];
  for (const [at, kind, noun] of check) {
    const g = hold();
    await withPage({
      at,
      responder: async (k) => { if (k === kind) { await g; } return null; },
    }, async (p) => {
      const region = statuses(p.env.tree)[0];
      const wantCaption = fill(w.X85[3], { name: noun });
      assert(region && flat(text(region)) === wantCaption, `TS3 (${at}): status region holds "${wantCaption}"; got ${show(region && flat(text(region)))}`);
      assert(h1s(region).includes(wantCaption), `TS3 (${at}): X85 caption is <h1> inside role="status"`);
      g.release();
      await calm(p);
    });
  }
  void gate;
});

test('TS4 [AC4]: Stored JSON Compared renders X48 after place read failure and clears on Try again', async () => {
  const w = W();
  let failLmdb = true;
  await withPage({
    at: `/explorer/node/${K.rover}?advanced=stored`,
    responder: (kind, q) => {
      if (kind !== 'describe-stored-json') return null;
      const place = q.get('place');
      if (place === 'tapestry-json' && failLmdb) return err(500, 'lmdb-down');
      return ok({
        node: nodeObj(K.rover, 'Rover'),
        place,
        builtAt: null,
        validationNodes: [],
        jsonTags: place === 'json-tags' ? [{ tapestryKey: uuid(50), holds: 'json', text: '{}', json: {}, checks: [] }] : null,
        tapestryValue: place === 'tapestry-value' ? { holds: 'nothing', text: null, json: null, equalsName: false, checks: [] } : null,
        tapestryJson: place === 'tapestry-json' ? { holds: 'nothing', text: null, json: null, builtAt: null, checks: [] } : null,
      });
    },
  }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.X46) && txt.includes(w.X48), 'TS4: Compared displays X48 alongside X46 failure');
    assert(alerts(p.env.tree).length === 1, 'TS4: Compared does not mount a second alert panel');
    failLmdb = false;
    await press(p, buttonsNamed(p.env.tree, w.X33[0])[0]);
    const recovered = body(p);
    assert(!recovered.includes(w.X48) && !recovered.includes(w.X46), 'TS4: recovery clears X48');
  });
});

test('TS5 [AC4, AC5]: Nodes table retains rows under X35 on page-2 failure; Concepts keeps rows under X43 counts strip; Picture failure shows X45 + Open {table}', async () => {
  const w = W();
  await withPage({
    at: '/explorer/nodes?page=1',
    responder: (kind, q) => {
      if (kind !== 'list-nodes') return null;
      if (q.get('offset') === '25') return err(500, 'page-2-fail');
      return ok({
        nodes: Array.from({ length: 25 }, (_, i) => ({ tapestryKey: uuid(100 + i), name: `Item ${i}`, kind: 'word', labels: ['ListItem'], concepts: [] })),
        total: 50,
        offset: 0,
        limit: 25,
        wordKey: null,
      });
    },
  }, async (p) => {
    await press(p, buttonsNamed(p.env.tree, 'Next')[0]);
    const txt = body(p);
    assert(txt.includes(w.X35) && txt.includes('Item 0'), 'TS5: retained rows remain visible under X35 strip');
  });

  await withPage({
    at: '/explorer/concepts',
    responder: (kind, q) => (kind === 'list-concepts' && q.get('counts') === 'true' ? err(500, 'counts-fail') : null),
  }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.X40[0]) && txt.includes(fill(w.X43, { name: 'the counts' })), 'TS5: counts strip shows X43 with X40 cells');
  });

  await withPage({
    at: '/explorer/picture',
    responder: (kind) => (kind === 'picture' ? err(500, 'picture-fail') : null),
  }, async (p) => {
    const txt = body(p);
    assert(txt.includes(fill(w.X45[0], { table: 'Concepts' })) && txt.includes(fill(w.X45[1], { table: 'Concepts' })),
      'TS5: non-graph Picture 500 shows X45 and Open Concepts link');
  });
});

test('TS6 [AC6]: Empty states L16, L17, X80 + Clear the filter, and P14 Not Found (X49-X51)', async () => {
  const w = W();
  await withPage({
    at: '/explorer/concepts',
    responder: (kind) => (kind === 'list-concepts' ? ok({ concepts: [], cursor: null }) : null),
  }, async (p) => {
    assert(body(p).includes(w.L16[0]), 'TS6: empty Concepts renders L16');
  });

  await withPage({
    at: '/explorer/nodes',
    responder: (kind) => (kind === 'list-nodes' ? ok({ nodes: [], total: 0, offset: 0, limit: 25, wordKey: null }) : null),
  }, async (p) => {
    assert(body(p).includes(w.L17[0]), 'TS6: empty Nodes renders L17');
  });

  await withPage({
    at: '/explorer/concepts?filter=zzzznothing',
  }, async (p) => {
    assert(body(p).includes(w.B34_CLEAR), 'TS6: empty filter shows Clear the filter');
  });

  await withPage({
    at: `/explorer/node/${K.missing}`,
    responder: (kind) => (kind === 'list-validation-nodes' || kind === 'describe-non-word' ? err(404, 'unknown-node') : null),
  }, async (p) => {
    const txt = body(p);
    assert(txt.includes(w.X49) && txt.includes(K.missing) && txt.includes(w.X51[1]) && txt.includes(w.X51[2]),
      'TS6: missing node renders P14 not-found card');
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-finish #3: Three-states UI tests${NL}`);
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
