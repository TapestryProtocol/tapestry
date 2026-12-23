'use strict';
/**
 * tapestry-explorer-nodes #3: Nodes outside every concept, rendered in Node via test/helpers/jsxRender.js.
 * Covers no-superset concept header pages (P6/B30), Links in Concepts table, same-named row distinction with
 * hidden authorship, fifth non-word kind `'outside'` (P10/B20) reached from X242 or Nodes table (`route: false`),
 * B26 Relationships tab (`list-node-relationships`), trail rules, and designed loading/failure/refusal states.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0003-nodes-outside-every-concept.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.test-plan.md (ONP1-ONP8)
 *
 * Stack-free. Expected strings read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): ONP1 to ONP7 FAIL because no-superset headers render NotFound and 'outside'
 * nodes are not yet treated as non-word pages or linked from ConceptsTable / NodesTable.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const NL = String.fromCharCode(10);
const HOST = 'home.tapestry.example';
const TA = '11'.repeat(32);
const OTHER_AUTHOR = '22'.repeat(32);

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
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence);
  assert(raw !== undefined, `words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  wCache = {
    K4: words('K4')[0],
    K27: words('K27')[0],
    K28: 'Node · an Atom, which is not a word',
    NW9: 'This node is not a word. It is an Atom, which holds one field of a word.',
    X198: words('X198'),
    NW8: words('NW8')[0],
    X8: words('X8')[0],
    X33: words('X33')[0],
    X43: words('X43')[0],
    X83: words('X83')[0],
    X84: words('X84')[0],
    X85: words('X85'),
    X93: words('X93'),
    X100: words('X100')[0],
    X101: words('X101')[0],
    X126: words('X126'),
    X127: words('X127'),
    X138: words('X138'),
    X139: words('X139'),
    X140: words('X140')[0],
    X141: words('X141')[0],
    X169: words('X169'),
    X172: words('X172'),
    X178: words('X178'),
    X242: words('X242')[0],
  };
  return wCache;
}

const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => vals[k]);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  word: uuid(1),
  tagReal: uuid(10),
  tagNoSuperset: uuid(11),
  bareNameless: uuid(12),
  straySuperset: uuid(21),
  strayNameless: uuid(22),
  neighbor: uuid(30),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const R500 = refused(500, 'failed', 'failed');
const R401 = refused(401, 'unauthorized', 'sign in');
const R403 = refused(403, 'not-allowed', 'forbidden');

const nodeObj = (key, name, author = TA) => ({
  tapestryKey: key, name, address: `39999:${author}:${key}`, author, own: author === TA,
});

function makeFetch(overrides = {}) {
  const calls = [];
  const counts = {};
  const next = async (kind, fn) => {
    const ov = overrides[kind];
    if (ov !== undefined) {
      const idx = counts[kind] || 0;
      counts[kind] = idx + 1;
      const val = Array.isArray(ov) ? ov[Math.min(idx, ov.length - 1)] : ov;
      if (val && typeof val.then === 'function') {
        const res = await val;
        if (res !== undefined && res !== null) return res;
      } else if (typeof val === 'function') {
        const res = val(calls[calls.length - 1].query);
        if (res !== undefined && res !== null) return res;
      } else if (val !== null) return val;
    }
    return fn(calls[calls.length - 1].query);
  };

  const conceptRows = [
    {
      ...nodeObj(K.tagReal, 'tag', TA),
      names: { singular: 'tag', plural: 'tags' },
      hasSuperset: true,
      description: 'Canonical concept header with superset.',
      counts: { sets: 2, properties: 3, elements: 4, leftOut: 0 },
      placement: { reading: 'reaches-word', chain: [{ tapestryKey: K.word, name: 'word' }], steps: [] },
    },
    {
      ...nodeObj(K.tagNoSuperset, 'tag', OTHER_AUTHOR),
      names: { singular: 'tag', plural: 'tags' },
      hasSuperset: false,
      description: 'Other author concept header with no superset.',
      counts: { sets: 0, properties: 0, elements: 0, leftOut: 0 },
      placement: { reading: 'no-superset', chain: [], steps: [] },
    },
    {
      ...nodeObj(K.bareNameless, null, OTHER_AUTHOR),
      names: { singular: null, plural: null },
      hasSuperset: false,
      description: null,
      counts: { sets: 0, properties: 0, elements: 0, leftOut: 0 },
      placement: { reading: 'no-superset', chain: [], steps: [] },
    },
  ];

  function listConcepts(q) {
    const c = q.get('concept');
    if (c) {
      const hit = conceptRows.find((r) => r.tapestryKey === c);
      if (!hit) return refused(404, 'unknown-node');
      return ok({ pov: POV, kept: 1, leftOut: 0, counted: q.get('counts') === 'true', concepts: [hit], cursor: null, ...(q.get('placement') === 'true' ? { word: K.word } : {}) });
    }
    return ok({ pov: POV, kept: conceptRows.length, leftOut: 0, counted: q.get('counts') === 'true', concepts: conceptRows, cursor: null, ...(q.get('placement') === 'true' ? { word: K.word } : {}) });
  }

  function listNodes() {
    const rows = [
      { ...nodeObj(K.straySuperset, 'orphan superset'), kind: 'outside', workedOutName: null, labels: ['NostrEvent', 'ListItem', 'Superset'], concepts: [], description: 'Dangling superset outside every concept.' },
      { ...nodeObj(K.tagNoSuperset, 'tag', OTHER_AUTHOR), kind: 'outside', workedOutName: null, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader'], concepts: [], description: 'Other author concept header with no superset.' },
    ];
    return ok({ pov: POV, wordKey: K.word, total: rows.length, matched: rows.length, offset: 0, nodes: rows, bound: 50000, held: rows.length, listed: true });
  }

  function validationNodes(q) {
    const k = q.get('node');
    const hit = conceptRows.find((r) => r.tapestryKey === k);
    const name = hit ? hit.name : (k === K.straySuperset ? 'orphan superset' : null);
    return ok({ node: nodeObj(k, name), pov: POV, concepts: [], validationNodes: [], place: null });
  }

  function describeNonWord(q) {
    const k = q.get('node');
    if (k === K.tagNoSuperset) {
      return ok({
        node: nodeObj(K.tagNoSuperset, 'tag', OTHER_AUTHOR),
        kind: 'outside',
        workedOutName: null,
        pov: POV,
        outside: {
          isHeader: true,
          names: { singular: 'tag', plural: 'tags' },
          description: 'Other author concept header with no superset.',
        },
      });
    }
    if (k === K.bareNameless) {
      return ok({
        node: nodeObj(K.bareNameless, null, OTHER_AUTHOR),
        kind: 'outside',
        workedOutName: null,
        pov: POV,
        outside: { isHeader: true, names: { singular: null, plural: null }, description: null },
      });
    }
    if (k === K.straySuperset) {
      return ok({
        node: nodeObj(K.straySuperset, 'orphan superset'),
        kind: 'outside',
        workedOutName: null,
        pov: POV,
        outside: { isHeader: false, names: null, description: null },
      });
    }
    if (k === K.strayNameless) {
      return ok({
        node: nodeObj(K.strayNameless, null),
        kind: 'outside',
        workedOutName: null,
        pov: POV,
        outside: { isHeader: false, names: null, description: 'Stray item description.' },
      });
    }
    return refused(404, 'unknown-node');
  }

  function listNodeRelationships(q) {
    const k = q.get('node');
    if (k === K.tagNoSuperset) {
      return ok({
        node: nodeObj(K.tagNoSuperset, 'tag', OTHER_AUTHOR),
        pov: POV,
        types: [{ type: 'REFERENCES', count: 1, out: 1, in: 0 }],
        tagCount: 2,
        hasAuthor: true,
        out: {
          total: 1,
          matched: 1,
          offset: 0,
          relationships: [{
            type: 'REFERENCES',
            direction: 'out',
            from: K.tagNoSuperset,
            to: K.neighbor,
            node: { ...nodeObj(K.neighbor, 'Neighbor Header'), workedOutName: null, kind: 'outside', isWord: false },
          }],
        },
        in: { total: 0, matched: 0, offset: 0, relationships: [] },
      });
    }
    return ok({
      node: nodeObj(k, null),
      pov: POV,
      types: [],
      tagCount: 1,
      hasAuthor: false,
      out: { total: 0, matched: 0, offset: 0, relationships: [] },
      in: { total: 0, matched: 0, offset: 0, relationships: [] },
    });
  }

  const handlers = {
    'list-concepts': listConcepts,
    'list-nodes': listNodes,
    'list-labels': () => ok({ pov: POV, total: 2, labels: [] }),
    'list-tapestries': () => ok({ pov: POV, kept: 0, leftOut: 0, tapestries: [], cursor: null }),
    'list-validation-nodes': validationNodes,
    'describe-non-word': describeNonWord,
    'list-node-relationships': listNodeRelationships,
    'list-node-fields': (q) => ok({ node: q.get('node'), pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [], enumerated: [] }),
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'check-node': (q) => ok({ node: q.get('node'), pov: POV, checks: [] }),
    'list-node-links': (q) => ok({ node: q.get('node'), pov: POV, targets: [] }),
  };

  async function fetch(url, init = {}) {
    const u = new URL(url, `https://${HOST}`);
    const parts = u.pathname.split('/').filter(Boolean);
    const kind = parts[parts.length - 1];
    calls.push({ kind, method: init.method || 'GET', query: u.searchParams });
    const raw = await next(kind, handlers[kind] || (() => refused(404, 'unknown')));
    return {
      status: raw.__status,
      ok: raw.__status >= 200 && raw.__status < 300,
      json: async () => JSON.parse(JSON.stringify(raw.body)),
    };
  }
  return { fetch, calls };
}

function hold() {
  let resolve;
  const p = new Promise((r) => { resolve = r; });
  p.release = (v) => resolve(v);
  return p;
}

const segsOf = (p) => String(p || '/').split('/').filter(Boolean);
function matchRoute(pattern, segs, i) {
  if (pattern === '*') return { matched: true, params: { '*': segs.slice(i).join('/') }, used: segs.length - i };
  const p = segsOf(pattern);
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
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state || null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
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
  const press2 = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'end'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press2(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname === href.split('?')[0];
    const cls = typeof props.className === 'function' ? props.className({ isActive: cur }) : props.className;
    const go = press2(href, props.replace, props.state);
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
function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  return {
    doc,
    win: {
      document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
      location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer', search: '', hash: '', href: `https://${HOST}/explorer` },
      history: { length: 1, state: null, pushState() {}, replaceState() {} },
      matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {} }),
      addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
      requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
      getComputedStyle: () => ({ getPropertyValue: () => '' }),
      ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    },
  };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function open(o = {}) {
  const p = { status: [], router: makeRouter(o.at) };
  p.f = makeFetch(o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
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
  } catch (err) { p.restore(); throw err; }
}
async function withPage(o, body) {
  const p = await open(o);
  try { await body(p); } finally { p.restore(); }
}
const press = async (p, el) => {
  if (el && el.props && typeof el.props.onClick === 'function') {
    await el.props.onClick({ defaultPrevented: false, preventDefault() {} });
  }
  await calm(p);
};
const h1s = (tree) => all(tree, (x) => isNode(x) && x.type === 'h1').map((h) => flat(text(h)));
const linksNamed = (tree, s) => all(tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === s);
const buttonsNamed = (tree, s) => all(tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === s);
const trailText = (tree) => {
  const w = W();
  const nav = all(tree, (x) => isNode(x) && x.type === 'nav' && x.props && x.props['aria-label'] === 'Where you are')[0] || null;
  if (nav) return flat(text(nav));
  const navs = all(tree, (x) => isNode(x) && x.type === 'nav');
  return navs[0] ? flat(text(navs[0])) : flat(text(tree));
};

test('ONP1: Concepts table links same-named rows (superset vs no-superset) to distinct URLs and hides author', async () => {
  await withPage({ at: '/explorer/concepts' }, async (p) => {
    const tagLinks = linksNamed(p.env.tree, 'tag');
    assert(tagLinks.length === 2, `ONP1: two rows named "tag" must both be links; got ${tagLinks.length}`);
    assert(tagLinks[0].props.href.startsWith(`/explorer/concept/${K.tagReal}`) && tagLinks[1].props.href.startsWith(`/explorer/concept/${K.tagNoSuperset}`),
      `ONP1: distinct concept URLs expected; got ${show(tagLinks.map((a) => a.props.href))}`);
    const bodyText = flat(text(p.env.tree));
    assert(!bodyText.includes(OTHER_AUTHOR) && !bodyText.includes(OTHER_AUTHOR.slice(0, 8)), 'ONP1: author hidden');
  });
});

test('ONP2: no-superset concept header shows K4, X100, X101, X178 tabs, Names/Description, 0 counts as plain text, and X242', async () => {
  const w = W();
  await withPage({ at: `/explorer/concept/${K.tagNoSuperset}` }, async (p) => {
    const tree = p.env.tree;
    const bodyText = flat(text(tree));
    assert(bodyText.includes(w.K4), `ONP2: expected K4 (${show(w.K4)})`);
    assert(show(h1s(tree)) === show(['tag']), `ONP2: expected h1 ['tag']; got ${show(h1s(tree))}`);
    assert(bodyText.includes(w.X100) && bodyText.includes(w.X101), 'ONP2: expected X100 and X101');
    const tabLinks = all(tree, (x) => isNode(x) && x.type === 'nav' && x.props && String(x.props.className || '').includes('explorer-tabs'))
      .flatMap((nav) => all(nav, (x) => isNode(x) && x.type === 'a').map((a) => flat(text(a))));
    assert(show(tabLinks) === show(w.X178), `ONP2: expected X178 tabs; got ${show(tabLinks)}`);
    assert(bodyText.includes('tag (singular) · tags (plural)') && bodyText.includes('Other author concept header with no superset.'),
      'ONP2: Names and Description displayed');
    assert(bodyText.includes('0 sets') && bodyText.includes('0 properties') && bodyText.includes('0 elements'),
      'ONP2: 0 counts displayed');
    assert(linksNamed(tree, '0 sets').length === 0 && linksNamed(tree, '0 properties').length === 0 && linksNamed(tree, '0 elements').length === 0,
      'ONP2: 0 counts stay plain text (no links)');
    const nodeLinks = linksNamed(tree, w.X242);
    assert(nodeLinks.length === 1 && nodeLinks[0].props.href.startsWith(`/explorer/node/${K.tagNoSuperset}`),
      `ONP2: X242 links to header node page; got ${show(nodeLinks.map((a) => a.props.href))}`);
    assert(!p.f.calls.some((c) => c.kind === 'list-tapestries'), 'ONP2: no list-tapestries fetch for no-superset');
  });

  await withPage({ at: `/explorer/concept/${K.bareNameless}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(show(h1s(p.env.tree)) === show([w.X84]), 'ONP2: nameless no-superset header title reads X84');
    assert(bodyText.includes(w.X83), 'ONP2: missing Names/Description reads Not set');
  });
});

test('ONP3: no-superset sub-tabs redirect to Overview, while Relationships uses list-node-relationships', async () => {
  const w = W();
  await withPage({ at: `/explorer/concept/${K.tagNoSuperset}/sets` }, async (p) => {
    assert(p.router.location().pathname === `/explorer/concept/${K.tagNoSuperset}`,
      `ONP3: /sets on no-superset redirects to Overview; got ${p.router.location().pathname}`);
    assert(!p.f.calls.some((c) => c.kind === 'list-sets'), 'ONP3: no list-sets read sent');
  });

  await withPage({ at: `/explorer/concept/${K.tagNoSuperset}/relationships` }, async (p) => {
    const tree = p.env.tree;
    const bodyText = flat(text(tree));
    const relCalls = p.f.calls.filter((c) => c.kind === 'list-node-relationships');
    assert(relCalls.length === 1 && relCalls[0].query.get('node') === K.tagNoSuperset,
      'ONP3: Relationships tab fetches list-node-relationships for header key');
    assert(bodyText.includes('REFERENCES') && bodyText.includes('Neighbor Header'), 'ONP3: neighbor row rendered');
    assert(bodyText.includes('2 tag nodes') && bodyText.includes(w.X140), 'ONP3: X139 and X140 shown');
  });
});

test('ONP4: clicking X242 opens header as outside-every-concept node with K27, NW8, Names/Description, X126, zero checks', async () => {
  const w = W();
  await withPage({ at: `/explorer/concept/${K.tagNoSuperset}` }, async (p) => {
    await press(p, linksNamed(p.env.tree, w.X242)[0]);
    assert(p.router.location().pathname === `/explorer/node/${K.tagNoSuperset}`,
      `ONP4: navigated to /explorer/node/{key}; got ${p.router.location().pathname}`);
    const tree = p.env.tree;
    const bodyText = flat(text(tree));
    assert(bodyText.includes(w.K27) && bodyText.includes(w.NW8), 'ONP4: K27 and NW8 shown');
    assert(show(h1s(tree)) === show(['tag']), `ONP4: title is header own name; got ${show(h1s(tree))}`);
    assert(!bodyText.includes(w.X84), 'ONP4: no "no name of its own" caption on named header');
    assert(bodyText.includes(w.X93[0]) && bodyText.includes('tag (singular) · tags (plural)') && bodyText.includes('Other author concept header with no superset.'),
      'ONP4: header shows Names and Description');
    assert(bodyText.includes(w.X126[0]) && bodyText.includes(w.X126[1]) && bodyText.includes(w.X126[2]),
      'ONP4: Overview, Relationships, Advanced shown');
    const adv = linksNamed(tree, w.X126[2]);
    const advUrl = adv.length === 1 ? new URL(adv[0].props.href, 'https://explorer.test') : null;
    assert(advUrl && advUrl.pathname === p.router.location().pathname && advUrl.searchParams.get('advanced') === 'properties',
      `ONP4: Advanced is a link to the node's own address with advanced=properties (story tapestry-explorer-nodes #4, ADR tapestry-explorer-nodes/0004 Decision 8); got ${show(adv.map((a) => a.props.href))}`);
    assert(!p.f.calls.some((c) => c.kind === 'check-node' || c.kind === 'list-node-fields'),
      'ONP4: no check-node or list-node-fields calls');
  });
});

test('ONP5: non-header outside nodes show Name/Description with X83 fallback and B26 Relationships tab', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.straySuperset}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.K27) && bodyText.includes(w.NW8), 'ONP5: K27 and NW8 on stray superset');
    assert(show(h1s(p.env.tree)) === show(['orphan superset']), 'ONP5: title is node own name');
    assert(bodyText.includes(w.X127[0]) && bodyText.includes(w.X127[1]) && bodyText.includes(w.X83),
      'ONP5: non-header shows Name, Description, and X83 when description missing');
  });

  await withPage({ at: `/explorer/node/${K.strayNameless}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(show(h1s(p.env.tree)) === show([w.X84]), 'ONP5: nameless outside node title is X84');
    assert(bodyText.includes(w.X83) && bodyText.includes('Stray item description.'),
      'ONP5: nameless outside node shows X83 Name and saved Description');
  });

  await withPage({ at: `/explorer/node/${K.straySuperset}/relationships` }, async (p) => {
    const relCalls = p.f.calls.filter((c) => c.kind === 'list-node-relationships');
    assert(relCalls.length === 1 && relCalls[0].query.get('node') === K.straySuperset,
      'ONP5: outside node Relationships uses list-node-relationships');
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.X141) && bodyText.includes(w.X139[1]),
      'ONP5: empty relationships shows X141 and singular tag note');
  });
});

test('ONP6: Nodes table links outside-every-concept rows with no route, yielding trail Whole graph › Nodes › {name}', async () => {
  const w = W();
  await withPage({ at: '/explorer/nodes' }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.X169[5]), 'ONP6: kind column reads "outside every concept"');
    const strayLink = linksNamed(p.env.tree, 'orphan superset')[0];
    assert(strayLink && strayLink.props.href === `/explorer/node/${K.straySuperset}`,
      `ONP6: stray row links without ?route=; got ${show(strayLink && strayLink.props.href)}`);
    await press(p, strayLink);
    assert(p.router.here() === `/explorer/node/${K.straySuperset}`, 'ONP6: clicked link opens node page without route');
    const tr = trailText(p.env.tree);
    assert(tr.includes(w.X8) && tr.includes(w.X172[1]) && tr.includes('orphan superset'),
      `ONP6: trail shows Whole graph > Nodes > orphan superset; got ${show(tr)}`);
  });
});

test('ONP6b [node-reduction-verdict #2, AC10]: an Atom opens as a page of a node that is not a word, though the concept atom holds it: its kind line and sentence, "no name of its own", no checks and no "Node reduction"; its Relationships tab lists what it is tied to, the value as plain text', async () => {
  const w = W();
  const atom = uuid(790);
  const node = { tapestryKey: atom, name: null, address: null, author: null, own: true };
  const concept = { tapestryKey: uuid(792), name: 'atom' };
  const near = (type, direction, key, name, kind) => ({ type, direction, from: direction === 'out' ? atom : key, to: direction === 'out' ? key : atom, node: { tapestryKey: key, name, address: null, author: null, own: true, workedOutName: null, kind, isWord: kind === 'word' } });
  const answers = {
    'list-validation-nodes': ok({ node, pov: POV, concepts: [concept], validationNodes: [], place: { as: 'element', concept }, relationshipRecord: false, tapestry: false, isWord: false }),
    'describe-non-word': ok({ node, kind: 'atom', workedOutName: null, pov: POV }),
    'list-node-relationships': ok({
      node, pov: POV, tagCount: 0, hasAuthor: false,
      types: [{ type: 'HAS_TAPESTRY_VALUE', count: 1, out: 1, in: 0 }, { type: 'IS_ATOMIZED_INTO', count: 1, out: 0, in: 1 }],
      out: { total: 1, matched: 1, offset: 0, relationships: [near('HAS_TAPESTRY_VALUE', 'out', 'Holland Lop', null, 'tapestry-value')] },
      in: { total: 1, matched: 1, offset: 0, relationships: [near('IS_ATOMIZED_INTO', 'in', K.word, 'Holland Lop, the breed', 'word')] },
    }),
  };
  await withPage({ at: `/explorer/node/${atom}`, answers }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.K28) && bodyText.includes(w.NW9), `ONP6b: "${w.K28}" and "${w.NW9}" (ADR node-reduction-verdict/0002 Decisions 8 and 9); body ${show(bodyText.slice(0, 400))}`);
    assert(show(h1s(p.env.tree)) === show([w.X84]), `ONP6b: its title is "${w.X84}"; got ${show(h1s(p.env.tree))}`);
    assert(all(p.env.tree, (x) => isNode(x) && /\bcaption\b/.test(String((x.props || {}).className || '')) && flat(text(x)) === w.X84).length === 0, `ONP6b: "${w.X84}" is the title alone, with no caption under it`);
    assert(!bodyText.includes(w.X198[2]) && !p.f.calls.some((c) => ['check-node', 'list-node-fields'].includes(c.kind)), 'ONP6b: nothing checks it, and no "Node reduction"');
  });
  await withPage({ at: `/explorer/node/${atom}/relationships`, answers }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes('HAS_TAPESTRY_VALUE') && bodyText.includes('IS_ATOMIZED_INTO'), `ONP6b: both its relationships show; body ${show(bodyText.slice(0, 400))}`);
    assert(bodyText.includes('Holland Lop') && linksNamed(p.env.tree, 'Holland Lop').length === 0, 'ONP6b: the value stands as plain text');
    const word = linksNamed(p.env.tree, 'Holland Lop, the breed');
    assert(word.length === 1 && word[0].props.href.startsWith(`/explorer/node/${K.word}`), 'ONP6b: the word it is an Atom of links to its page');
  });
});

test('ONP7: loading X85, failure X43 + Try again, and 401/403 status forwarding', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: `/explorer/concept/${K.tagNoSuperset}`, answers: { 'list-concepts': h } }, async (p) => {
    assert(flat(text(p.env.tree)).includes(fill(w.X85[3], { name: 'this concept' })), 'ONP7: concept loading shows X85');
    h.release(R500);
    await calm(p);
    assert(flat(text(p.env.tree)).includes(fill(w.X43, { name: 'this concept' })) && buttonsNamed(p.env.tree, w.X33).length === 1,
      'ONP7: failed no-superset concept shows X43 and Try again');
  });

  await withPage({ at: `/explorer/node/${K.straySuperset}`, answers: { 'describe-non-word': R403 } }, async (p) => {
    assert(p.status.includes(403), 'ONP7: 403 forwarded on outside node');
  });
  await withPage({ at: `/explorer/concept/${K.tagNoSuperset}/relationships`, answers: { 'list-node-relationships': R401 } }, async (p) => {
    assert(p.status.includes(401), 'ONP7: 401 forwarded on no-superset relationships tab');
  });
});

test('ONP8: explorer.css obeys T8 dark-mode selector rule', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  assert(!/\.dark\s+\.explorer/.test(css), 'ONP8: never use .dark .explorer selector (T8)');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #3: outside nodes UI tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
