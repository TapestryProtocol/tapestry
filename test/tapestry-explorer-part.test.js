'use strict';
/**
 * tapestry-explorer-connections #6: A set, a property, a JSON Schema node and a graph node rendered in Node
 * via test/helpers/jsxRender.js. Covers P8/B17 kind lines, sentences, X146 blocks above tier line, direct set
 * elements table with marks, property ENUMERATES (RT1, 12+more, X151, X152), JSON Schema summary & ENUMERATES
 * side-by-side comparison (RT13, RT2, X153-X155), graph node counts (X156), conceptHeader (X158), tapestry (X157),
 * loading/failure/refusal states, and CSS T8 rules.
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0007-a-set-a-property-a-json-schema-node-and-a-graph-node.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.test-plan.md (PP1-PP6)
 *
 * Stack-free. Expected strings read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): PP1 to PP6 FAIL because WordPartBlock.jsx does not exist and WordPage /
 * WordOverview do not render part heads or part blocks yet.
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
    T5: words('T5')[0], T6: words('T6')[0], T7: words('T7')[0], T8: words('T8')[0],
    T9: words('T9')[0], T11: words('T11')[0], T31: words('T31')[0],
    K8: words('K8')[0], K9: words('K9')[0], K10: words('K10')[0], K11: words('K11')[0],
    K12: words('K12')[0], K13: words('K13')[0], K14: words('K14')[0],
    K17: words('K17')[0], K18: words('K18')[0],
    X33: words('X33')[0], X43: words('X43')[0], X85: words('X85'),
    X109: words('X109')[0], X146: words('X146')[0], X147: words('X147'), X148: words('X148')[0],
    X149: words('X149')[0], X150: words('X150'), X151: words('X151')[0], X152: words('X152')[0],
    X153: words('X153'), X154: words('X154'), X155: words('X155'),
    X156: words('X156')[0], X157: words('X157')[0], X158: words('X158')[0],
    RT1: words('RT1')[0], RT2: words('RT2')[0], RT11: words('RT11')[0],
  };
  return wCache;
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  dogHeader: uuid(1),
  dogSup: uuid(2),
  dogSet: uuid(3),
  emptySet: uuid(4),
  rover: uuid(5),
  grokHeader: uuid(10),
  grokBotHeader: uuid(11),
  reportsTo: uuid(12),
  grokPrimary: uuid(13),
  relHeader: uuid(20),
  relSchema: uuid(21),
  relTypeHeader: uuid(22),
  coreGraph: uuid(30),
  propsSet: uuid(31),
  tapestryWord: uuid(40),
  tapConceptHeader: uuid(41),
  slugProp: uuid(50),
  setSchema: uuid(60),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const R500 = refused(500, 'failed', 'failed');
const R401 = refused(401, 'unauthorized', 'sign in');
const nodeObj = (key, name) => ({ tapestryKey: key, name, address: `39999:${TA}:${key}`, author: TA, own: true });

function makeFetch(overrides = {}) {
  const calls = [];
  const counts = {};
  const next = async (kind, fn) => {
    const ov = overrides[kind];
    if (ov !== undefined) {
      const idx = counts[kind] || 0;
      counts[kind] = idx + 1;
      const val = Array.isArray(ov) ? ov[Math.min(idx, ov.length - 1)] : ov;
      if (val && typeof val.then === 'function') { const res = await val; if (res !== undefined && res !== null) return res; }
      else if (typeof val === 'function') { const res = val(calls[calls.length - 1].query); if (res !== undefined && res !== null) return res; }
      else if (val !== null) return val;
    }
    return fn(calls[calls.length - 1].query);
  };

  function validationNodes(q) {
    const node = q.get('node');
    const byNode = {
      [K.dogSup]: { name: 'superset for the concept of dogs', place: { as: 'superset', concept: { tapestryKey: K.dogHeader, name: 'dog' } }, concept: { tapestryKey: K.dogHeader, name: 'set' } },
      [K.dogSet]: { name: 'established dog entries', place: { as: 'set', concept: { tapestryKey: K.dogHeader, name: 'dog' } }, concept: { tapestryKey: K.dogHeader, name: 'set' } },
      [K.emptySet]: { name: 'empty dog set', place: { as: 'set', concept: { tapestryKey: K.dogHeader, name: 'dog' } }, concept: { tapestryKey: K.dogHeader, name: 'set' } },
      [K.reportsTo]: { name: 'reportsTo', place: { as: 'property', concept: { tapestryKey: K.grokHeader, name: 'grok bot' } }, concept: { tapestryKey: K.grokHeader, name: 'property' } },
      [K.grokPrimary]: { name: 'primary property for the concept of grok bots', place: { as: 'primaryProperty', concept: { tapestryKey: K.grokHeader, name: 'grok bot' } }, concept: { tapestryKey: K.grokHeader, name: 'property' } },
      [K.relSchema]: { name: 'JSON schema for the concept of relationships', place: { as: 'jsonSchema', concept: { tapestryKey: K.relHeader, name: 'relationship' } }, concept: { tapestryKey: K.relHeader, name: 'json schema' } },
      [K.coreGraph]: { name: 'core nodes graph of dog', place: { as: 'coreNodesGraph', concept: { tapestryKey: K.dogHeader, name: 'dog' } }, concept: { tapestryKey: K.dogHeader, name: 'graph' } },
      [K.propsSet]: { name: 'properties set of dog', place: { as: 'properties', concept: { tapestryKey: K.dogHeader, name: 'dog' } }, concept: { tapestryKey: K.dogHeader, name: 'set' } },
      [K.dogHeader]: { name: 'dog', place: { as: 'conceptHeader', concept: { tapestryKey: K.dogHeader, name: 'dog' } }, concept: { tapestryKey: K.dogHeader, name: 'concept header' } },
      [K.tapestryWord]: { name: 'physics', place: { as: 'element', concept: { tapestryKey: K.tapConceptHeader, name: 'tapestry' } }, concept: { tapestryKey: K.tapConceptHeader, name: 'tapestry' }, tapestry: true },
    };
    const spec = byNode[node];
    if (!spec) return refused(404, 'unknown-node');
    return ok({
      node: nodeObj(node, spec.name),
      pov: POV,
      concepts: [spec.concept],
      validationNodes: [],
      place: spec.place,
      relationshipRecord: false,
      tapestry: spec.tapestry === true,
    });
  }

  function describePart(q) {
    const node = q.get('node');
    if (node === K.dogSet || node === K.dogSup || node === K.emptySet) {
      return ok({
        node: nodeObj(node, node),
        pov: POV,
        role: node === K.dogSup ? 'superset' : 'set',
        concept: { tapestryKey: K.dogHeader, name: 'dog' },
        set: {
          parents: node === K.dogSet ? [{ tapestryKey: K.dogSup, name: 'superset for the concept of dogs' }] : [],
          children: node === K.dogSup ? Array.from({ length: 14 }, (_, i) => ({ tapestryKey: uuid(700 + i), name: `set-${String(i + 1).padStart(2, '0')}` })) : [],
          indirectCount: node === K.dogSet ? 5 : 0,
        },
      });
    }
    if (node === K.reportsTo) {
      return ok({
        node: nodeObj(K.reportsTo, 'reportsTo'),
        pov: POV,
        role: 'property',
        concept: { tapestryKey: K.grokHeader, name: 'grok bot' },
        property: {
          fieldName: 'reportsTo',
          type: 'string',
          required: false,
          title: 'Reports to',
          description: 'The bot it reports to.',
          parents: [{ tapestryKey: K.grokPrimary, name: 'primary property for the concept of grok bots' }],
          enumerates: [{
            relationship: { type: 'ENUMERATES', from: uuid(110), to: K.reportsTo },
            start: { tapestryKey: uuid(110), name: 'superset for the concept of grok bots', isSuperset: true },
            concept: { tapestryKey: K.grokBotHeader, name: 'grok bot' },
            totalElements: 14,
            elements: Array.from({ length: 12 }, (_, i) => ({ tapestryKey: uuid(800 + i), name: `Bot ${String(i + 1).padStart(2, '0')}` })),
          }],
        },
      });
    }
    if (node === K.grokPrimary) {
      return ok({
        node: nodeObj(K.grokPrimary, 'primary property'),
        pov: POV,
        role: 'primaryProperty',
        concept: { tapestryKey: K.grokHeader, name: 'grok bot' },
        property: { fieldName: 'grokBot', type: 'object', required: true, title: null, description: null, parents: [], enumerates: [] },
      });
    }
    if (node === K.relSchema) {
      return ok({
        node: nodeObj(K.relSchema, 'JSON schema for the concept of relationships'),
        pov: POV,
        role: 'jsonSchema',
        concept: { tapestryKey: K.relHeader, name: 'relationship' },
        schema: {
          conceptKey: 'relationship',
          elementsCount: 22,
          summary: { conceptKey: 'relationship', required: ['slug', 'nodeFrom', 'relationshipType', 'nodeTo'], optional: ['note'] },
          fields: [
            { name: 'slug', type: 'string', required: true, property: { tapestryKey: K.slugProp, name: 'slug' } },
            { name: 'nodeFrom', type: 'string', required: true, property: null },
            { name: 'note', type: 'string', required: false, property: null },
          ],
          enumerations: [{
            sourceConcept: { tapestryKey: K.relTypeHeader, name: 'relationship type' },
            fixedValues: ['AUTHORS', 'ENUMERATES', 'HAS_ELEMENT'],
            elementsCount: 19,
            elements: [{ tapestryKey: uuid(901), name: 'AUTHORS' }],
          }],
        },
      });
    }
    if (node === K.coreGraph) {
      return ok({
        node: nodeObj(K.coreGraph, 'core nodes graph of dog'),
        pov: POV,
        role: 'coreNodesGraph',
        concept: { tapestryKey: K.dogHeader, name: 'dog' },
        graph: { nodes: 8, relationships: 7 },
      });
    }
    return ok({ node: nodeObj(node, node), pov: POV, role: null, concept: null });
  }

  function listElements(q) {
    if (q.get('set') === K.emptySet) return ok({ concept: null, set: K.emptySet, direct: true, pov: POV, kept: 0, leftOut: 0, elements: [], cursor: null });
    return ok({
      concept: null,
      set: K.dogSet,
      direct: true,
      pov: POV,
      kept: 1,
      leftOut: 0,
      elements: [{ ...nodeObj(K.rover, 'Rover'), sets: [{ tapestryKey: K.dogSet, name: 'established dog entries' }] }],
      cursor: null,
    });
  }

  const handlers = {
    'list-validation-nodes': validationNodes,
    'describe-part': describePart,
    'list-elements': listElements,
    'check-elements': () => ok({ concept: K.dogHeader, jsonSchema: K.setSchema, pov: POV, checks: [{ node: K.rover, element: true, checks: [{ schema: { tapestryKey: K.setSchema, name: 'schema' }, concept: { tapestryKey: K.dogHeader, key: 'dog', name: 'dog' }, outcome: 'passes', findings: [], cause: null }] }] }),
    'list-node-fields': (q) => ok({ node: q.get('node'), pov: POV, header: false, json: 'missing', concepts: [{ tapestryKey: K.dogHeader, name: 'dog', key: 'dog' }], sections: {}, schemas: [], enumerated: [] }),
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
    return { status: raw.__status, ok: raw.__status >= 200 && raw.__status < 300, json: async () => JSON.parse(JSON.stringify(raw.body)) };
  }
  return { fetch, calls };
}

function hold() { let resolve; const p = new Promise((r) => { resolve = r; }); p.release = (v) => resolve(v); return p; }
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
  r.location = () => { const e = r.entries[r.at]; const u = new URL(e.path, `https://${HOST}`); return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state || null, key: e.key }; };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`); const target = `${u.pathname}${u.search}${u.hash}`; made += 1;
    const entry = { path: target, state: opts.state || null, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry; else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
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
    const m = c.matches[c.depth]; const out = segsOf(m.pathnameBase);
    for (const seg of s.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute(); const next = c && c.matches[c.depth + 1]; if (!next) return null;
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
  function Link(props) { const href = resolveTo(props.to, useRoute()); const go = press2(href, props.replace, props.state); return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children); }
  function NavLink(props) { const href = resolveTo(props.to, useRoute()); const cur = r.location().pathname === href.split('?')[0]; const cls = typeof props.className === 'function' ? props.className({ isActive: cur }) : props.className; const go = press2(href, props.replace, props.state); return h('a', { ...rest(props), className: cls, 'aria-current': cur ? 'page' : undefined, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children); }
  function Navigate({ to, replace, state }) { const target = resolveTo(to, useRoute()); ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]); return null; }
  const module = {
    __esModule: true, Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => ({ ...useRoute().matches[useRoute().depth].params }),
    useLocation: () => r.location(),
    useSearchParams: () => [new URLSearchParams(r.location().search), (next, opts) => { const qs = new URLSearchParams(typeof next === 'function' ? next(new URLSearchParams(r.location().search)) : next).toString(); r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, opts || {}); }],
    useNavigate: () => (to, opts = {}) => r.go(resolveTo(to, useRoute()), opts),
  };
  function RouterRoot() { ref.React.useSyncExternalStore(r.subscribe, () => r.version); const matches = matchRoutes(ref.tree, r.location().pathname); if (!matches) return null; return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route)); }
  return { module, RouterRoot };
}
function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  return { doc, win: { document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1, location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer', search: '', hash: '', href: `https://${HOST}/explorer` }, history: { length: 1, state: null, pushState() {}, replaceState() {} }, matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t), getComputedStyle: () => ({ getPropertyValue: () => '' }), ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } } };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
async function calm(p) { await p.env.settle(); await new Promise((r) => setTimeout(r, 2)); await p.env.settle(); }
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
async function withPage(o, body) { const p = await open(o); try { await body(p); } finally { p.restore(); } }
const linksNamed = (tree, s) => all(tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === s);
const buttonsNamed = (tree, s) => all(tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === s);

test('PP1: set and superset show K9/K10, T6/T5, X146, X147, direct elements table, X149, and empty set X109', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.dogSet}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes('Word · set of dog · a named group of its elements') && bodyText.includes(w.T5),
      'PP1: K10 kind line and T5 sentence shown');
    assert(bodyText.includes('Part of the concept dog'), 'PP1: X146 block title shown');
    assert(w.X147.every((lbl) => bodyText.includes(lbl)), 'PP1: X147 set labels shown');
    const roverLinks = linksNamed(p.env.tree, 'Rover');
    assert(roverLinks.length >= 1 && roverLinks[0].props.href.includes(`from=${K.dogHeader}`),
      `PP1: Rover link carries from=${K.dogHeader}; got ${show(roverLinks.map((a) => a.props.href))}`);
    assert(bodyText.includes('5 more elements sit in the sets inside it.'), 'PP1: X149 indirect count shown');
  });

  await withPage({ at: `/explorer/node/${K.emptySet}` }, async (p) => {
    assert(flat(text(p.env.tree)).includes(w.X109), 'PP1: empty set shows X109');
  });
});

test('PP1b [node-reduction-verdict #2, AC10]: in the elements table on a set\'s page a value node shows its value as its name, in plain text that opens nothing, and its key is never sent to check-elements; Rover stays a link', async () => {
  const superset = [{ tapestryKey: K.dogSet, name: 'established dog entries' }];
  const elements = [{ ...nodeObj(K.rover, 'Rover'), sets: superset }, { tapestryKey: 'Holland Lop', name: null, address: null, author: null, own: true, sets: superset }];
  const answer = () => ok({ concept: null, set: K.dogSet, direct: true, pov: POV, kept: 2, leftOut: 0, elements, cursor: null });
  await withPage({ at: `/explorer/node/${K.dogSet}`, answers: { 'list-elements': [answer, answer, answer] } }, async (p) => {
    assert(linksNamed(p.env.tree, 'Rover').length >= 1, 'guard: the table shows, Rover a link');
    assert(flat(text(p.env.tree)).includes('Holland Lop'), 'PP1b: the value stands as its name (ADR node-reduction-verdict/0002 Decision 8)');
    assert(!linksNamed(p.env.tree, 'Holland Lop').length, 'PP1b: and is no link');
    const asked = p.f.calls.filter((c) => c.kind === 'check-elements').flatMap((c) => c.query.getAll('nodes'));
    assert(asked.includes(K.rover) && !asked.includes('Holland Lop'), `PP1b: check-elements is asked for Rover alone; got ${show(asked)}`);
  });
});

test('PP2: property shows K12/K13, X150 rows, Parent property link, ENUMERATES RT1/X151/12 elements/relationship link, and X152', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.reportsTo}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes('Word · property of grok bot · a field its elements can have') && bodyText.includes(w.T7),
      'PP2: K13 and T7 shown');
    assert(w.X150.every((lbl) => bodyText.includes(lbl)), 'PP2: X150 labels shown');
    assert(bodyText.includes('reportsTo is set to take its values from the concept grok bot.'), 'PP2: RT1 shown');
    assert(linksNamed(p.env.tree, w.X151).length === 1 && linksNamed(p.env.tree, w.X151)[0].props.href.includes(`/explorer/concept/${K.grokBotHeader}/elements`),
      'PP2: X151 links to source concept elements');
    assert(bodyText.includes('and 2 more'), 'PP2: first 12 elements + X82 shown');
    const relLink = all(p.env.tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)).includes('ENUMERATES'))[0];
    assert(relLink && relLink.props.href.startsWith('/explorer/relationship/ENUMERATES/'), 'PP2: ENUMERATES relationship link shown');
  });

  await withPage({ at: `/explorer/node/${K.grokPrimary}` }, async (p) => {
    assert(flat(text(p.env.tree)).includes(w.X152), 'PP2: primary property with no ENUMERATES shows X152');
  });
});

test('PP3: JSON Schema shows K11/T11, RT13, X153, RT2 + X155 comparison lists, and X154 Fields it names table', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.relSchema}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes('Word · JSON Schema of relationship · the rules its elements must meet') && bodyText.includes(w.T11),
      'PP3: K11 and T11 shown');
    assert(bodyText.includes('In the section relationship, it requires 4 fields: slug, nodeFrom, relationshipType and nodeTo. It names 1 more: note.'),
      'PP3: RT13 summary shown');
    assert(linksNamed(p.env.tree, 'Words it checks · 22').length === 1, 'PP3: X153 Words it checks link');
    assert(bodyText.includes('An ENUMERATES relationship runs from the superset of the concept relationship type to the JSON Schema of the concept relationship.'),
      'PP3: RT2 sentence shown');
    assert(bodyText.includes('Fixed list in this JSON Schema · 3 values') && bodyText.includes('Elements of the concept relationship type · 19'),
      'PP3: X155 side-by-side comparison shown');
    assert(w.X154.every((h) => bodyText.includes(h)) && bodyText.includes('3 fields'),
      'PP3: X154 Fields it names headings and 3 fields total shown');
    assert(linksNamed(p.env.tree, 'Yes').length === 1 && linksNamed(p.env.tree, 'Yes')[0].props.href.startsWith(`/explorer/node/${K.slugProp}`),
      'PP3: Yes links to property node');
  });
});

test('PP4: graph node, set of properties, concept header, and tapestry opened as word show their kind lines and actions', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.coreGraph}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes('Word · core nodes graph of dog') && bodyText.includes('core nodes graph of dog is the core nodes graph of the concept dog.') && bodyText.includes('It lists 8 nodes and 7 relationships.'),
      'PP4: coreNodesGraph K17/RT11/X156 shown');
  });

  await withPage({ at: `/explorer/node/${K.propsSet}` }, async (p) => {
    assert(flat(text(p.env.tree)).includes('Word · set of properties of dog'), 'PP4: K14 shown');
  });

  await withPage({ at: `/explorer/node/${K.dogHeader}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes('Word · concept header of dog · the node the concept starts from') && bodyText.includes(w.T9),
      'PP4: conceptHeader K8/T9 shown');
    const x158Links = linksNamed(p.env.tree, 'Open the concept dog');
    assert(x158Links.length === 1, 'PP4: X158 link shown');
    const innerSpans = (x158Links[0].children || []).filter((c) => c && typeof c === 'object' && c.type === 'span');
    assert(innerSpans.length === 1 && (x158Links[0].children || []).length === 1,
      'PP4: X158 wraps <Parts> in one span so inline-flex .explorer-text-control keeps the space before strong');
    assert(!bodyText.includes('Part of the concept dog'), 'PP4: no X146 block title on conceptHeader');
  });

  await withPage({ at: `/explorer/node/${K.tapestryWord}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.K18) && bodyText.includes(w.T31) && bodyText.includes(w.X157),
      'PP4: tapestry K18/T31/X157 shown');
    assert(!bodyText.includes('Part of the concept'), 'PP4: no X146 block title on tapestry');
  });
});

test('PP5: loading X85, failure X43 + Try again, and 401 forwarding on describe-part', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: `/explorer/node/${K.dogSet}`, answers: { 'describe-part': h } }, async (p) => {
    assert(flat(text(p.env.tree)).includes('Reading this part…'), 'PP5: loading shows X85');
    h.release(R500);
    await calm(p);
    assert(flat(text(p.env.tree)).includes('The Explorer could not read this part.') && buttonsNamed(p.env.tree, w.X33).length >= 1,
      'PP5: failure shows X43 and Try again');
  });

  await withPage({ at: `/explorer/node/${K.dogSet}`, answers: { 'describe-part': R401 } }, async (p) => {
    assert(p.status.includes(401), 'PP5: 401 forwarded to onReadStatus');
  });
});

test('PP6: WordPartBlock.jsx exists and explorer.css obeys T8 dark-mode selector rule', () => {
  assert(fs.existsSync(path.join(EXPLORER, 'WordPartBlock.jsx')), 'PP6: WordPartBlock.jsx missing');
  const css = fs.readFileSync(CSS, 'utf8');
  assert(!/\.dark\s+\.explorer/.test(css), 'PP6: never use .dark .explorer selector (T8)');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #6: part UI tests${NL}`);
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
