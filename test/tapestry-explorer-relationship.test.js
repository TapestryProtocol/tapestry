'use strict';
/**
 * tapestry-explorer-connections #7: a relationship's page, rendered in Node via test/helpers/jsxRender.js.
 * Covers AC1-AC7: R3-Relationship (HAS_ELEMENT), R3-RelationshipRecorded (IS_A_SUPERSET_OF + record link),
 * R3-RelationshipRecord (word record holding no JSON -> K19, TL3, W3[2], RS9, RL3), RT1-RT12 sentences vs
 * omitted sentence, own relationship values card (X160), navigation from WordRelationships & RelationshipsTable,
 * trail rules (B13 rule f, mono step, folding), B34 reading/failed/absent/not-found/401/403 states, and source
 * boundaries (token-only, zero-motion, readAll.js, useTrailLinks, no literal /explorer/relationship).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0003-a-relationships-page.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.test-plan.md (RP1-RP11)
 *
 * Stack-free. All shown strings read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): RP1 to RP11 FAIL because RelationshipPage.jsx does not exist yet,
 * explorerRoutes.jsx has no relationship/:type/:from/:to route, and WordRelationships/RelationshipsTable do not link
 * relationship types.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-connections/0003';
const NL = String.fromCharCode(10);
const HOST = 'home.tapestry.example';
const AUTHOR = '11'.repeat(32);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const isNode = (x) => x && typeof x === 'object' && 'type' in x;

// ── words parser ──
let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r && column in r.cells, `words file row ${id} lacks "${column}"`);
  return (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  wCache = {
    K19: { kind: words('K19', 'Kind line')[0], sentence: words('K19', 'Sentence under the title')[0] },
    K20: { kind: words('K20', 'Kind line')[0] },
    W3: words('W3', 'Words'),
    TL3: words('TL3', 'Line')[0],
    RS9: words('RS9', 'Sentence')[0],
    RL3: words('RL3', 'Line')[0],
    X12: words('X12')[0],
    X33: words('X33')[0],
    X40: words('X40'),
    X43: words('X43')[0],
    X49: words('X49')[0],
    X84: words('X84')[0],
    X85: words('X85'),
    X124: words('X124')[0],
    X126: words('X126'),
    X159: words('X159'),
    X160: words('X160')[0],
    X161: words('X161')[0],
    X83: words('X83')[0],
  };
  return wCache;
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  dog: uuid(1),
  dogSup: uuid(2),
  rover: uuid(3),
  relConcept: uuid(4),
  relSup: uuid(5),
  relSub: uuid(6),
  relRec: uuid(7),
  relSchema: uuid(8),
  dogSchema: uuid(9),
  breedProp: uuid(10),
  breedSup: uuid(11),
  breedConcept: uuid(12),
  tagNode: uuid(13),
  outside: uuid(14),
  step1: uuid(15),
  step2: uuid(16),
  step3: uuid(17),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const R500 = { __status: 500, body: { success: false, error: 'failed', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'sign in', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'forbidden', code: 'not-allowed' } };

const nodeObj = (key, name, extra = {}) => ({
  tapestryKey: key,
  name,
  workedOutName: null,
  address: `39999:${AUTHOR}:${key}`,
  author: AUTHOR,
  own: true,
  labels: ['NostrEvent', 'ListItem', 'TapestryNode'],
  concept: null,
  ...extra,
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

  function resolveAnswer(q) {
    const ref = q.get('ref');
    const names = {
      [K.dog]: 'dog',
      [K.dogSup]: 'superset for the concept of dogs',
      [K.rover]: 'Rover',
      [K.relConcept]: 'relationship',
      [K.relSup]: 'superset for the concept of relationship types',
      [K.relSub]: 'relationship types for class threads',
      [K.relRec]: 'superset for the concept of relationship types IS_A_SUPERSET_OF relationship types for class threads',
      [K.step1]: 'Step 1',
      [K.step2]: 'Step 2',
      [K.step3]: 'Step 3',
      [K.outside]: 'stray node',
    };
    const c = ref in names ? [{ tapestryKey: ref, name: names[ref] }] : [];
    return ok({ candidates: c });
  }

  function describeRelAnswer(q) {
    const type = q.get('type');
    const from = q.get('from');
    const to = q.get('to');
    if (type === 'HAS_ELEMENT' && from === K.dogSup && to === K.rover) {
      return ok({
        type, pov: POV,
        from: nodeObj(K.dogSup, 'superset for the concept of dogs', {
          labels: ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'],
          place: { as: 'superset', concept: { tapestryKey: K.dog, name: 'dog' } },
          concept: { tapestryKey: K.dog, name: 'dog' },
        }),
        to: nodeObj(K.rover, 'Rover'),
        properties: {},
      });
    }
    if (type === 'IS_A_SUPERSET_OF' && from === K.relSup && to === K.relSub) {
      return ok({
        type, pov: POV,
        from: nodeObj(K.relSup, 'superset for the concept of relationship types', {
          labels: ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'],
          place: { as: 'superset', concept: { tapestryKey: K.relConcept, name: 'relationship types' } },
        }),
        to: nodeObj(K.relSub, 'relationship types for class threads', { labels: ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'] }),
        properties: {},
      });
    }
    if (type === 'ENUMERATES' && from === K.breedSup && to === K.dogSchema) {
      return ok({
        type, pov: POV,
        from: nodeObj(K.breedSup, 'superset for dog breeds', { concept: { tapestryKey: K.breedConcept, name: 'dog breed' }, place: null }),
        to: nodeObj(K.dogSchema, 'JSON Schema for dogs', { concept: { tapestryKey: K.dog, name: 'dog' } }),
        properties: { note: 'custom value', emptyField: '', count: 2 },
      });
    }
    if (type === 'HAS_TAG' && from === K.rover && to === K.tagNode) {
      return ok({
        type, pov: POV,
        from: nodeObj(K.rover, 'Rover', { place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } } }),
        to: nodeObj(K.tagNode, null, { workedOutName: 't tag node of Rover', labels: ['NostrEventTag', 'TapestryNode'] }),
        properties: { listProp: ['a', 'b'], objProp: { x: 1 } },
      });
    }
    if (type === 'CITES' && from === K.outside && to === K.rover) {
      return ok({
        type, pov: POV,
        from: nodeObj(K.outside, 'stray node', { place: null }),
        to: nodeObj(K.rover, 'Rover'),
        properties: {},
      });
    }
    return { __status: 404, body: { success: false, code: 'unknown-relationship', error: 'no relationship' } };
  }

  function findRecordAnswer(q) {
    const type = q.get('type');
    const from = q.get('from');
    const to = q.get('to');
    if (type === 'IS_A_SUPERSET_OF' && from === K.relSup && to === K.relSub) {
      return ok({
        type, from, to, pov: POV,
        record: nodeObj(K.relRec, 'superset for the concept of relationship types IS_A_SUPERSET_OF relationship types for class threads'),
      });
    }
    return ok({ type, from, to, pov: POV, record: null });
  }

  function validationNodesAnswer(q) {
    const node = q.get('node');
    if (node === K.relRec) {
      return ok({
        node: nodeObj(K.relRec, 'superset for the concept of relationship types IS_A_SUPERSET_OF relationship types for class threads'),
        pov: POV,
        concepts: [{ tapestryKey: K.relConcept, name: 'relationship' }],
        validationNodes: [{ tapestryKey: K.relSchema, name: 'JSON schema for the concept of relationships', concept: K.relConcept }],
        place: { as: 'element', concept: { tapestryKey: K.relConcept, name: 'relationship' } },
        relationshipRecord: true,
      });
    }
    return ok({
      node: nodeObj(K.rover, 'Rover'),
      pov: POV,
      concepts: [{ tapestryKey: K.dog, name: 'dog' }],
      validationNodes: [{ tapestryKey: K.dogSchema, name: 'JSON Schema of dog', concept: K.dog }],
      place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } },
      relationshipRecord: false,
    });
  }

  function checkNodeAnswer(q) {
    const node = q.get('node');
    if (node === K.relRec) {
      return ok({
        node: K.relRec, pov: POV, built: false, builtAt: null, json: 'missing',
        checks: [{
          schema: { tapestryKey: K.relSchema, name: 'JSON schema for the concept of relationships' },
          concept: { tapestryKey: K.relConcept, name: 'relationship', key: 'relationship' },
          outcome: 'unchecked', cause: 'no-document', problem: null, findings: [],
        }],
      });
    }
    return ok({ node, pov: POV, built: true, builtAt: '2026-11-16T07:23:00.000Z', json: 'held', checks: [] });
  }

  function nodeRelsAnswer(q) {
    const node = q.get('node');
    return ok({
      node: nodeObj(node, 'Rover'), pov: POV,
      types: [{ type: 'HAS_ELEMENT', count: 1, out: 0, in: 1 }],
      tagCount: 4, hasAuthor: false,
      out: { total: 0, matched: 0, offset: 0, relationships: [] },
      in: {
        total: 1, matched: 1, offset: 0,
        relationships: [{
          type: 'HAS_ELEMENT', direction: 'in', from: K.dogSup, to: K.rover,
          node: { ...nodeObj(K.dogSup, 'superset for the concept of dogs'), kind: 'superset', isWord: true },
        }],
      },
    });
  }

  function conceptAnswer(q) {
    const concept = q.get('concept');
    return ok({
      pov: POV, total: 1, cursor: null,
      concepts: [{
        tapestryKey: concept,
        name: 'dog',
        names: { singular: 'dog', plural: 'dogs' },
        description: 'Dogs',
        hasSuperset: true,
        counts: { elements: 1, sets: 1, properties: 0, coreNodes: 0, relationships: 1 },
      }],
    });
  }

  function conceptRelsAnswer() {
    return ok({
      concept: K.dog, pov: POV, total: 1, leftOut: 0, cursor: null,
      relationships: [{
        type: 'HAS_ELEMENT',
        from: { tapestryKey: K.dogSup, name: 'superset for the concept of dogs', element: false },
        to: { tapestryKey: K.rover, name: 'Rover', element: true },
        listedBy: [{ role: 'coreNodesGraph', tapestryKey: K.dog, name: 'core nodes graph' }],
        classThread: true,
      }],
    });
  }

  const handlers = {
    'describe-relationship': describeRelAnswer,
    'find-relationship-record': findRecordAnswer,
    'list-validation-nodes': validationNodesAnswer,
    'check-node': checkNodeAnswer,
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'list-node-fields': (q) => ok({ node: q.get('node'), pov: POV, header: false, json: 'missing', concepts: [{ tapestryKey: K.relConcept, name: 'relationship', key: 'relationship' }], sections: {}, schemas: [] }),
    'list-node-relationships': nodeRelsAnswer,
    'list-concepts': conceptAnswer,
    'list-concept-relationships': conceptRelsAnswer,
    resolve: resolveAnswer,
  };

  async function fetch(url, init = {}) {
    const u = new URL(url, `https://${HOST}`);
    const parts = u.pathname.split('/').filter(Boolean);
    const kind = parts[parts.length - 1];
    calls.push({ kind, method: init.method || 'GET', query: u.searchParams });
    const raw = await next(kind, handlers[kind] || (() => ({ __status: 404, body: { success: false, code: 'unknown' } })));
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
  p.release = (val) => resolve(val);
  return p;
}

const segsOf = (p) => String(p || '/').split('/').filter(Boolean);
function matchRoute(pattern, segs, i) {
  if (pattern === '*') return { matched: true, params: { '*': segs.slice(i).join('/') }, used: segs.length - i };
  const p = segsOf(pattern);
  if (i + p.length > segs.length) return null;
  const params = {};
  for (let k = 0; k < p.length; k++) {
    if (p[k].startsWith(':')) params[p[k].slice(1)] = segs[i + k];
    else if (p[k] !== segs[i + k]) return null;
  }
  return { matched: true, params, used: p.length };
}
function matchRoutes(tree, pathname, i = 0, parentParams = {}) {
  const segs = segsOf(pathname);
  for (const r of tree) {
    if (r.index) { if (i === segs.length) return [{ route: r, params: parentParams, pathnameBase: `/${segs.slice(0, i).join('/')}` }]; continue; }
    const m = matchRoute(r.path, segs, i);
    if (!m) continue;
    const params = { ...parentParams, ...m.params };
    const next = i + m.used;
    const pathnameBase = `/${segs.slice(0, next).join('/')}`;
    if (r.children) {
      const sub = matchRoutes(r.children, pathname, next, params);
      if (sub) return [{ route: r, params, pathnameBase }, ...sub];
    } else if (next === segs.length || r.path === '*') {
      return [{ route: r, params, pathnameBase }];
    }
  }
  return null;
}

function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, state: null, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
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
    r.navs.push({ to: target, replace: !!opts.replace });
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
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const go = press2(href, props.replace, props.state);
    return h('a', { ...rest(props), 'aria-current': isActive ? 'page' : undefined, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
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
  assert(fs.existsSync(path.join(EXPLORER, 'RelationshipPage.jsx')),
    `ui/src/pages/explorer/RelationshipPage.jsx does not exist yet (${ADR} Decision 6)`);
  const p = { status: [], statuses: [], router: makeRouter(o.at) };
  p.f = makeFetch(o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.env = jsxEnv({
      stubs: (h) => {
        const router = routerModule(h, ref);
        return {
          'react-router-dom': router.module,
          'pages/explorer/ds/Button': { __esModule: true, Button: (pr) => h('button', pr, pr.children) },
          'pages/explorer/ds/Card': { __esModule: true, Card: (pr) => h('div', { ...pr, 'data-ds': 'Card' }, pr.children) },
        };
      },
      onCommit: (tree) => { p.statuses.push(all(tree, (x) => isNode(x) && x.props && x.props.role === 'status').map((x) => flat(text(x)))); },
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
  } catch (err) {
    p.restore();
    throw err;
  }
}

async function withPage(o, body) {
  const p = await open(o);
  try { return await body(p); } finally { p.restore(); }
}

async function press(p, el, label = 'control') {
  assert(el, `${label} missing`);
  if (el.props && typeof el.props.onClick === 'function') {
    await el.props.onClick({ defaultPrevented: false, preventDefault() {} });
  }
  await calm(p);
}

const readsOf = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const trailText = (tree) => flat(text(all(tree, (x) => isNode(x) && x.type === 'nav' && x.props && x.props['aria-label'] === W().X12)[0])).replace(/\s*›\s*/g, ' › ');

// ── Tests ──

test('RP1: R3-Relationship check figure (HAS_ELEMENT from superset of dog to Rover): K20, mono h1, RT4 sentence, Relationship card links, no Values/Record/tier/switch/tabs/Advanced', async () => {
  const w = W();
  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K20.kind), `RP1: kind line K20; got ${show(body)}`);
    const h1 = all(p.env.tree, (x) => isNode(x) && x.type === 'h1')[0];
    assert(h1 && flat(text(h1)) === 'HAS_ELEMENT' && String(h1.props.className || '').includes('mono'), 'RP1: mono h1 HAS_ELEMENT');
    assert(body.includes('Rover is directly in superset for the concept of dogs.'), `RP1: RT4 sentence; got ${show(body)}`);
    for (const label of w.X159) assert(body.includes(label), `RP1: X159 label ${label}`);
    assert(!body.includes(w.X160) && !body.includes(w.X161), 'RP1: no Values of its own and no record row');
    assert(!body.includes('Tier ') && !body.includes(w.X124) && !body.includes(w.X126[2]),
      'RP1: no tier line, no Seen from switch, and no Advanced link');
    const links = all(p.env.tree, (x) => isNode(x) && x.type === 'a');
    assert(links.some((a) => flat(text(a)) === 'superset for the concept of dogs' && a.props.href.includes(K.dogSup)), 'RP1: From links to dogSup');
    assert(links.some((a) => flat(text(a)) === 'Rover' && a.props.href.includes(K.rover)), 'RP1: To links to Rover');
  });
});

test('RP2: RT2 sentence with bold concept names renders for ENUMERATES superset -> schema, and no sentence renders for HAS_TAG', async () => {
  await withPage({ at: `/explorer/relationship/ENUMERATES/${K.breedSup}/${K.dogSchema}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes('An ENUMERATES relationship runs from the superset of the concept dog breed to the JSON Schema of the concept dog.'),
      `RP2: RT2 sentence; got ${show(body)}`);
  });
  await withPage({ at: `/explorer/relationship/HAS_TAG/${K.rover}/${K.tagNode}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes('t tag node of Rover') && body.includes(W().X84), 'RP2: workedOutName + X84 on tag node');
    assert(!all(p.env.tree, (x) => isNode(x) && String((x.props && x.props.className) || '').includes('explorer-sentence')).length,
      'RP2: HAS_TAG shows no sentence');
  });
});

test('RP3: Values of its own card appears with sorted fields when properties exist and disappears when {}', async () => {
  const w = W();
  await withPage({ at: `/explorer/relationship/ENUMERATES/${K.breedSup}/${K.dogSchema}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.X160) && body.includes('custom value') && body.includes('emptyField') && body.includes(w.X83) && body.includes('2'),
      `RP3: Values of its own rendered; got ${show(body)}`);
  });
  await withPage({ at: `/explorer/relationship/HAS_TAG/${K.rover}/${K.tagNode}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes('{"x":1}') && body.includes('listProp'), 'RP3: object and list property values rendered');
  });
});

test('RP4: R3-RelationshipRecorded links X161 to the record word and clicking opens the record page', async () => {
  const w = W();
  await withPage({ at: `/explorer/relationship/IS_A_SUPERSET_OF/${K.relSup}/${K.relSub}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.X161), `RP4: X161 shown; got ${show(body)}`);
    const recLink = all(p.env.tree, (x) => isNode(x) && x.type === 'a' && x.props.href.includes(`/explorer/node/${K.relRec}`))[0];
    assert(recLink, 'RP4: record link targets node page');
    await press(p, recLink, 'record link');
    assert(p.router.location().pathname === `/explorer/node/${K.relRec}`, `RP4: navigated to record word page; got ${p.router.here()}`);
  });
});

test('RP5: R3-RelationshipRecord word page renders K19, TL3, Could not be checked, RS9, RL3 and no title-fail block', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.relRec}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K19.kind) && body.includes(w.K19.sentence), `RP5: K19; got ${show(body)}`);
    assert(body.includes(w.TL3), `RP5: TL3; got ${show(body)}`);
    assert(body.includes(w.W3[2]) && body.includes(w.RS9) && body.includes(w.RL3), `RP5: W3[2], RS9, RL3; got ${show(body)}`);
    assert(!all(p.env.tree, (x) => isNode(x) && String((x.props && x.props.className) || '').includes('explorer-title-fail')).length,
      'RP5: Could not be checked shows no title-fail block');
  });
});

test('RP6: pressing relationship type in WordRelationships and Concept RelationshipsTable opens its page with trail and back-link', async () => {
  await withPage({ at: `/explorer/node/${K.rover}/relationships?from=${K.dog}&route=concepts.c-${K.dog}.elements` }, async (p) => {
    const relLink = all(p.env.tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === 'HAS_ELEMENT')[0];
    assert(relLink && relLink.props.href.includes(`/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`),
      `RP6 (word): type link targets relationship page; got ${show(relLink && relLink.props.href)}`);
    await press(p, relLink, 'HAS_ELEMENT in WordRelationships');
    assert(p.router.location().pathname === `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`, 'RP6: navigated to relationship page');
    const navText = trailText(p.env.tree);
    assert(navText.includes('Rover › Relationships › HAS_ELEMENT'), `RP6: trail; got ${show(navText)}`);
    const back = all(p.env.tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === 'Relationships')[0];
    assert(back && back.props.href.includes(`/explorer/node/${K.rover}/relationships?from=${K.dog}`),
      `RP6: trail Relationships step links back preserving from; got ${show(back && back.props.href)}`);
  });

  await withPage({ at: `/explorer/concept/${K.dog}/relationships` }, async (p) => {
    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)).startsWith('HAS_ELEMENT'))[0];
    await press(p, btn, 'HAS_ELEMENT button');
    const relLink = all(p.env.tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === 'HAS_ELEMENT')[0];
    assert(relLink && relLink.props.href.includes(`/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`),
      'RP6 (concept): type link targets relationship page');
    await press(p, relLink, 'HAS_ELEMENT in RelationshipsTable');
    assert(trailText(p.env.tree).includes('dog › Relationships › HAS_ELEMENT'), 'RP6: concept trail includes Relationships › HAS_ELEMENT');
  });
});

test('RP7: cold load with no route builds B13 rule (f) trail from from.place and folds past 6 steps', async () => {
  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}` }, async (p) => {
    const t = trailText(p.env.tree);
    assert(t === 'Whole graph › Concepts › dog › Sets › superset for the concept of dogs › Relationships › HAS_ELEMENT'
      || t.includes('more ›'), `RP7: superset rule (f) trail; got ${show(t)}`);
    const last = all(p.env.tree, (x) => isNode(x) && x.props && x.props['aria-current'] === 'page')[0];
    assert(last && String(last.props.className || '').includes('mono'), 'RP7: relationship step in trail is mono');
  });
  await withPage({ at: `/explorer/relationship/CITES/${K.outside}/${K.rover}` }, async (p) => {
    const t = trailText(p.env.tree);
    assert(t === 'Whole graph › Nodes › stray node › Relationships › CITES', `RP7: outside rule (f); got ${show(t)}`);
  });
  const longRoute = `concepts.c-${K.dog}.elements.${K.step1}.${K.step2}.${K.step3}`;
  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}?route=${longRoute}` }, async (p) => {
    const t = trailText(p.env.tree);
    assert(t.includes('more ›'), `RP7: folds past 6 steps; got ${show(t)}`);
  });
});

test('RP8: B34 independent record states: skeleton bar while reading, Not read + alert strip + Try again on failure', async () => {
  const w = W();
  const heldRec = hold();
  await withPage({ at: `/explorer/relationship/IS_A_SUPERSET_OF/${K.relSup}/${K.relSub}`, answers: { 'find-relationship-record': heldRec } }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K20.kind) && body.includes(w.X161), 'RP8: Relationship card and X161 label already visible while record reads');
    assert(all(p.env.tree, (x) => isNode(x) && String((x.props && x.props.className) || '').includes('explorer-bar-record')).length === 1,
      'RP8: 1 record skeleton bar in flight');
    heldRec.release(ok({ type: 'IS_A_SUPERSET_OF', from: K.relSup, to: K.relSub, pov: POV, record: nodeObj(K.relRec, 'Recorded Link') }));
    await calm(p);
    assert(flat(text(p.env.tree)).includes('Recorded Link'), 'RP8: record link renders when resolved');
  });

  await withPage({ at: `/explorer/relationship/IS_A_SUPERSET_OF/${K.relSup}/${K.relSub}`, answers: { 'find-relationship-record': [R500, null] } }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.X40[1]), `RP8: failed record cell shows X40[1] "Not read"; got ${show(body)}`);
    const alert = all(p.env.tree, (x) => isNode(x) && x.props && x.props.role === 'alert')[0];
    assert(alert && flat(text(alert)).includes('The Explorer could not read the word that records this relationship.'),
      `RP8: alert strip X43; got ${show(alert && text(alert))}`);
    const retry = all(alert, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === w.X33)[0];
    await press(p, retry, 'record Try again');
    assert(readsOf(p, 'describe-relationship').length === 1 && readsOf(p, 'find-relationship-record').length === 2,
      'RP8: retry repeats only find-relationship-record');
    assert(flat(text(p.env.tree)).includes(K.relRec.slice(0, 8)) || all(p.env.tree, (x) => isNode(x) && x.type === 'a' && x.props.href.includes(K.relRec)).length === 1,
      'RP8: retry succeeds and shows record link');
  });
});

test('RP9: B34 page reading, page failure + Try again, and 404 NotFound falling back trail to Whole graph', async () => {
  const w = W();
  const heldPage = hold();
  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`, answers: { 'describe-relationship': heldPage } }, async (p) => {
    assert(readsOf(p, 'find-relationship-record').length === 0, 'RP9: record read does not start while page read runs');
    assert(p.statuses.some((s) => s.some((x) => x.includes('Reading this relationship'))), 'RP9: reading status');
    heldPage.release(null);
    await calm(p);
    assert(readsOf(p, 'find-relationship-record').length === 1, 'RP9: record read starts once page lands');
  });

  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`, answers: { 'describe-relationship': [R500, null] } }, async (p) => {
    const alert = all(p.env.tree, (x) => isNode(x) && x.props && x.props.role === 'alert')[0];
    assert(alert && flat(text(alert)).includes('The Explorer could not read this relationship.'), 'RP9: page X43');
    const retry = all(alert, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === w.X33)[0];
    await press(p, retry, 'page Try again');
    assert(readsOf(p, 'describe-relationship').length === 2 && flat(text(p.env.tree)).includes('HAS_ELEMENT'), 'RP9: retry succeeds');
  });

  await withPage({ at: `/explorer/relationship/MISSING_REL/${K.dogSup}/${K.rover}` }, async (p) => {
    assert(flat(text(p.env.tree)).includes(w.X49), 'RP9: unknown relationship shows NotFound X49');
    assert(trailText(p.env.tree) === 'Whole graph', `RP9: gone trail falls back to Whole graph; got ${show(trailText(p.env.tree))}`);
  });
});

test('RP10: 401 and 403 from describe-relationship or find-relationship-record forward to onReadStatus', async () => {
  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`, answers: { 'describe-relationship': R401 } }, async (p) => {
    assert(p.status.includes(401), 'RP10: describe-relationship 401');
  });
  await withPage({ at: `/explorer/relationship/HAS_ELEMENT/${K.dogSup}/${K.rover}`, answers: { 'find-relationship-record': R403 } }, async (p) => {
    assert(p.status.includes(403), 'RP10: find-relationship-record 403');
  });
});

test('RP11: source boundaries: RelationshipPage reads via readAll.js, links via useTrailLinks, zero literal paths, CSS zero motion & token weights', async () => {
  const file = path.join(EXPLORER, 'RelationshipPage.jsx');
  assert(fs.existsSync(file), `RP11: RelationshipPage.jsx missing (${ADR} Decision 6)`);
  for (const f of ['RelationshipPage.jsx', 'WordRelationships.jsx', 'RelationshipsTable.jsx']) {
    const src = fs.readFileSync(path.join(EXPLORER, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert(/\buseTrailLinks\b/.test(src), `RP11: ${f} uses useTrailLinks`);
    assert(!/\/explorer\/(node|relationship)\b/.test(src), `RP11: ${f} spells no /explorer/ literal`);
    assert(!/\b(nodePath|relationshipPath|conceptPath)\s*\(/.test(src), `RP11: ${f} builds links via useTrailLinks`);
  }
  const relSrc = fs.readFileSync(file, 'utf8');
  assert(/from '\.\/readAll'/.test(relSrc), 'RP11: RelationshipPage reads through readAll');
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8');
  assert(!/\b(transition|animation)\s*:(?!\s*none\b)/.test(css), 'RP11: explorer.css zero motion');
  assert(css.includes('.explorer .explorer-bar-record'), 'RP11: explorer-bar-record rule present');
});

async function run() {
  let pass = 0, fail = 0;
  const failures = [];
  console.log(`${NL}=== tapestry-explorer-relationship (tapestry-explorer-connections #7) ===`);
  for (const t of tests) {
    try { await t.fn(); pass++; console.log(`  PASS  ${t.name}`); }
    catch (err) { fail++; failures.push({ name: t.name, message: err.message }); console.log(`  FAIL  ${t.name}${NL}        ${err.message}`); }
  }
  console.log(`${NL}tapestry-explorer-relationship: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0, failures };
}
module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
