'use strict';
/**
 * tapestry-explorer-nodes #2: A node that is not a word, rendered in Node via test/helpers/jsxRender.js.
 * Covers tag nodes (json & non-json), change entries (Who, Nodes it touched with lookup states, What changed table,
 * no tab row / standalone Advanced), person nodes (8-char pubkey, NW7, no person names), placeholders (Stands for
 * cut address, NW6 linking concept header), Relationships tabs (`HAS_TAG`, `FOLLOWS`, `REFERENCES` via
 * list-relationships with cursor paging), trail rule F (`Whole graph › Nodes › {workedOutName}`), outside/word
 * preservation, loading/failure/refusal states, and CSS/word boundaries.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0002-a-node-that-is-not-a-word.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.test-plan.md (NWP1-NWP10)
 *
 * Stack-free. All expected strings read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): NWP1 to NWP10 FAIL because WordPage does not dispatch describe-non-word and
 * NonWordPage does not exist yet.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-nodes/0002';
const NL = String.fromCharCode(10);
const HOST = 'home.tapestry.example';
const AUTHOR = '11'.repeat(32);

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
    K21: words('K21')[0],
    K22: words('K22')[0],
    K23: words('K23')[0],
    K24: words('K24')[0],
    K27: words('K27')[0],
    NW1: words('NW1')[0],
    NW2: words('NW2')[0],
    NW3: words('NW3')[0],
    NW4: words('NW4')[0],
    NW5: words('NW5')[0],
    NW6: words('NW6')[0],
    NW7: words('NW7')[0],
    NW8: words('NW8')[0],
    X8: words('X8')[0],
    X33: words('X33')[0],
    X41: words('X41')[0],
    X43: words('X43')[0],
    X49: words('X49')[0],
    X50: words('X50')[0],
    X70: words('X70'),
    X71: words('X71'),
    X83: words('X83')[0],
    X84: words('X84')[0],
    X85: words('X85'),
    X126: words('X126'),
    X138: words('X138'),
    X145: words('X145')[0],
    X162: words('X162'),
    X163: words('X163'),
    X164: words('X164'),
    X165: words('X165')[0],
    X166: words('X166')[0],
    X167: words('X167'),
    X172: words('X172'),
  };
  return wCache;
}

const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => vals[k]);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  rover: uuid(1),
  dogHeader: uuid(2),
  jsonTag: uuid(101),
  longTag: uuid(102),
  change: uuid(201),
  changeBatch: uuid(202),
  person: uuid(301),
  friendOne: uuid(302),
  friendTwo: uuid(303),
  placeholder: uuid(401),
  outside: uuid(501),
  gone: uuid(998),
  missing: uuid(999),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const R500 = refused(500, 'failed', 'failed');
const R401 = refused(401, 'unauthorized', 'sign in');
const R403 = refused(403, 'not-allowed', 'forbidden');

const nodeObj = (key, name, extra = {}) => ({
  tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true, ...extra,
});

const LONG_VALUE = `${'v'.repeat(300)}TAIL_TEXT`;
const PUBKEY_HEX = '9f8e7d6c'.repeat(8);
const OTHER_PUBKEY = 'f23a1ed7'.repeat(8);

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

  function validationNodes(q) {
    const node = q.get('node');
    if (node === K.rover) {
      return ok({
        node: nodeObj(K.rover, 'Rover'),
        pov: POV,
        concepts: [{ tapestryKey: K.dogHeader, name: 'dog' }],
        validationNodes: [],
        place: { as: 'element', concept: { tapestryKey: K.dogHeader, name: 'dog' } },
      });
    }
    if (node === K.change || node === K.changeBatch || node === K.missing) {
      return refused(404, 'unknown-node');
    }
    return ok({
      node: nodeObj(node, node === K.outside ? 'Stray Item' : null),
      pov: POV,
      concepts: [],
      validationNodes: [],
      place: null,
    });
  }

  function describeNonWord(q) {
    const node = q.get('node');
    if (node === K.jsonTag) {
      return ok({
        node: nodeObj(K.jsonTag, null),
        kind: 'tag-node',
        workedOutName: 'json tag node of Rover',
        pov: POV,
        tag: {
          type: 'json',
          value: '{"word":{"name":"Rover"}}',
          belongsTo: nodeObj(K.rover, 'Rover'),
        },
      });
    }
    if (node === K.longTag) {
      return ok({
        node: nodeObj(K.longTag, null),
        kind: 'tag-node',
        workedOutName: 'description tag node of Rover',
        pov: POV,
        tag: {
          type: 'description',
          value: LONG_VALUE,
          belongsTo: nodeObj(K.rover, 'Rover'),
        },
      });
    }
    if (node === K.change) {
      return ok({
        node: nodeObj(K.change, null),
        kind: 'change-entry',
        workedOutName: 'graph update-node · 8 Dec 2026, 20:14 UTC',
        pov: POV,
        change: {
          at: '2026-12-08T20:14:00.000Z',
          date: '8 Dec 2026, 20:14 UTC',
          byRole: 'admin',
          operation: 'graph update-node',
          keys: [K.rover, K.gone],
          changes: [
            { change: 'field-changed', node: K.rover, field: 'dog.breed', was: 'golden', now: 'goldenRetriever' },
          ],
          batch: null,
          ruling: null,
        },
      });
    }
    if (node === K.person) {
      return ok({
        node: nodeObj(K.person, null),
        kind: 'person-node',
        workedOutName: 'person 9f8e7d6c…',
        pov: POV,
        person: { pubkeyPrefix: '9f8e7d6c' },
      });
    }
    if (node === K.placeholder) {
      return ok({
        node: nodeObj(K.placeholder, null, { address: `39998:${OTHER_PUBKEY}:rabbit-breed` }),
        kind: 'placeholder',
        workedOutName: 'placeholder for dog',
        pov: POV,
        placeholder: {
          address: `39998:${OTHER_PUBKEY}:rabbit-breed`,
          header: nodeObj(K.dogHeader, 'dog'),
        },
      });
    }
    if (node === K.outside) {
      return ok({
        node: nodeObj(K.outside, 'Stray Item'),
        kind: 'outside',
        workedOutName: null,
        pov: POV,
      });
    }
    return refused(404, 'unknown-node');
  }

  function lookupNodes(q) {
    const req = q.getAll('nodes');
    return ok({
      pov: POV,
      nodes: req.map((k) => {
        if (k === K.rover) return { tapestryKey: K.rover, exists: true, name: 'Rover', workedOutName: null, kind: 'word' };
        if (k === K.gone) return { tapestryKey: K.gone, exists: false, name: null, workedOutName: null, kind: null };
        return { tapestryKey: k, exists: false, name: null, workedOutName: null, kind: null };
      }),
    });
  }

  function listRelationships(q) {
    const node = q.get('node');
    const type = q.get('type');
    const dir = q.get('direction') || 'both';
    const cursor = q.get('cursor');
    if (node === K.jsonTag && type === 'HAS_TAG') {
      return ok({
        node: nodeObj(K.jsonTag, null),
        type: 'HAS_TAG',
        direction: 'in',
        pov: POV,
        kept: 1,
        leftOut: 0,
        tagsLeftOut: 0,
        relationships: [{
          type: 'HAS_TAG',
          direction: 'in',
          from: K.rover,
          to: K.jsonTag,
          node: nodeObj(K.rover, 'Rover'),
          properties: {},
        }],
        cursor: null,
      });
    }
    if (node === K.person && type === 'FOLLOWS') {
      if (!cursor) {
        return ok({
          node: nodeObj(K.person, null),
          type: 'FOLLOWS',
          direction: dir,
          pov: POV,
          kept: 2,
          leftOut: 0,
          tagsLeftOut: 0,
          relationships: [{
            type: 'FOLLOWS',
            direction: 'out',
            from: K.person,
            to: K.friendOne,
            node: nodeObj(K.friendOne, null),
            properties: {},
          }],
          cursor: 'page-2',
        });
      }
      return ok({
        node: nodeObj(K.person, null),
        type: 'FOLLOWS',
        direction: dir,
        pov: POV,
        kept: 2,
        leftOut: 0,
        tagsLeftOut: 0,
        relationships: [{
          type: 'FOLLOWS',
          direction: 'in',
          from: K.friendTwo,
          to: K.person,
          node: nodeObj(K.friendTwo, null),
          properties: {},
        }],
        cursor: null,
      });
    }
    if (node === K.placeholder && type === 'REFERENCES') {
      return ok({
        node: nodeObj(K.placeholder, null),
        type: 'REFERENCES',
        direction: 'in',
        pov: POV,
        kept: 1,
        leftOut: 0,
        tagsLeftOut: 0,
        relationships: [{
          type: 'REFERENCES',
          direction: 'in',
          from: K.dogHeader,
          to: K.placeholder,
          node: nodeObj(K.dogHeader, 'dog'),
          properties: {},
        }],
        cursor: null,
      });
    }
    return refused(404, 'unknown-node');
  }

  const handlers = {
    'list-validation-nodes': validationNodes,
    'describe-non-word': describeNonWord,
    'lookup-nodes': lookupNodes,
    'list-relationships': listRelationships,
    'list-node-fields': (q) => ok({ node: q.get('node'), pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [] }),
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'check-node': (q) => ok({ node: q.get('node'), pov: POV, checks: [] }),
    'list-node-links': (q) => ok({ node: q.get('node'), pov: POV, targets: [] }),
    resolve: (q) => ok({ candidate: { tapestryKey: q.get('node'), name: 'Rover' } }),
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
  el.props.onClick({ defaultPrevented: false, preventDefault() {} });
  await calm(p);
};
const linksNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === label);
const buttonsNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === label);
const h1s = (tree) => all(tree, (x) => isNode(x) && x.type === 'h1').map((h) => flat(text(h)));
const navs = (tree) => all(tree, (x) => isNode(x) && x.type === 'nav');

// ── NWP Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('NWP1: json tag node opens with K21, worked-out title, X84, NW1+NW2, Overview (X162 + Belongs to link), tabs, and trail', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.jsonTag}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K21), `NWP1: wants "${w.K21}"; got ${show(body)}`);
    assert(show(h1s(p.env.tree)) === show(['json tag node of Rover']), `NWP1: title mismatch ${show(h1s(p.env.tree))}`);
    assert(body.includes(w.X84), 'NWP1: wants X84 caption');
    assert(body.includes(fill(w.NW1, { name: 'Rover' })) && body.includes(fill(w.NW2, { name: 'Rover' })),
      'NWP1: json tag node shows NW1 and NW2');
    for (const lbl of w.X162) assert(body.includes(lbl), `NWP1: wants label ${lbl}`);
    const belongsLink = linksNamed(p.env.tree, 'Rover')[0];
    assert(belongsLink && belongsLink.props.href.startsWith(`/explorer/node/${K.rover}`),
      `NWP1: Belongs to links to Rover; got ${show(belongsLink && belongsLink.props)}`);
    const tabNav = navs(p.env.tree).find((n) => n.props['aria-label'] === `Tabs of json tag node of Rover`);
    assert(tabNav && linksNamed(tabNav, w.X126[0]).length === 1 && linksNamed(tabNav, w.X126[1]).length === 1,
      'NWP1: Overview and Relationships tabs present');
    const trailNav = navs(p.env.tree).find((n) => n.props['aria-label'] === 'Where you are');
    const trailTxt = flat(text(trailNav));
    assert(trailTxt.includes(w.X8) && trailTxt.includes(w.X172[1]) && trailTxt.includes('json tag node of Rover'),
      `NWP1: trail rule F reads Whole graph › Nodes › json tag node of Rover; got ${show(trailTxt)}`);
    assert(!p.f.calls.some((c) => c.kind === 'check-node' || c.kind === 'list-node-fields'),
      'NWP1: non-word page never sends check-node or list-node-fields');
  });
});

test('NWP2: non-json tag node shows NW1 without NW2 and toggles 300-char Value preview with Show all / Show less', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.longTag}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(fill(w.NW1, { name: 'Rover' })), 'NWP2: NW1 shown');
    assert(!body.includes('Its value is the JSON of'), 'NWP2: non-json tag omits NW2');
    assert(!body.includes('TAIL_TEXT'), 'NWP2: initial value truncated at 300 chars');
    const btn = buttonsNamed(p.env.tree, w.X70[0])[0];
    assert(btn, `NWP2: wants "${w.X70[0]}" button`);
    await press(p, btn);
    const expanded = flat(text(p.env.tree));
    assert(expanded.includes('TAIL_TEXT') && buttonsNamed(p.env.tree, w.X70[1]).length === 1,
      'NWP2: expanded shows TAIL_TEXT and "Show less"');
  });
});

test('NWP3: tag node Relationships tab reads HAS_TAG incoming via list-relationships and links owner', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.jsonTag}/relationships` }, async (p) => {
    const relCalls = p.f.calls.filter((c) => c.kind === 'list-relationships');
    assert(relCalls.length === 1 && relCalls[0].query.get('type') === 'HAS_TAG' && relCalls[0].query.get('direction') === 'in',
      `NWP3: wants list-relationships type=HAS_TAG&direction=in; got ${show(relCalls)}`);
    const body = flat(text(p.env.tree));
    assert(body.includes('HAS_TAG') && linksNamed(p.env.tree, 'Rover').length === 1,
      'NWP3: HAS_TAG row and Rover link shown');
    assert(linksNamed(p.env.tree, w.X126[1])[0].props['aria-current'] === 'page',
      'NWP3: Relationships tab has aria-current="page"');
  });
});

test('NWP4: change entry shows K22, NW3, a standalone link Advanced, X163 fields, X164 Who, X165 missing node, What changed table, and redirects /relationships', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.change}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K22) && body.includes(w.NW3), 'NWP4: K22 and NW3 present');
    assert(show(h1s(p.env.tree)) === show(['graph update-node · 8 Dec 2026, 20:14 UTC']), `NWP4: title ${show(h1s(p.env.tree))}`);
    assert(!navs(p.env.tree).some((n) => String(n.props['aria-label'] || '').startsWith('Tabs of')),
      'NWP4: change entry has NO tab row');
    const adv = linksNamed(p.env.tree, w.X126[2]);
    assert(adv.length === 1 && adv[0].props.href === `/explorer/node/${K.change}?advanced=properties`,
      `NWP4: a standalone link Advanced to the change entry's Advanced (story tapestry-explorer-nodes #4, ADR tapestry-explorer-nodes/0004 Decision 8); got ${show(adv.map((a) => a.props.href))}`);
    for (const lbl of w.X163) assert(body.includes(lbl), `NWP4: label ${lbl}`);
    assert(body.includes(w.X164[1]) && body.includes('graph update-node'), 'NWP4: Who=an admin & Operation');
    const roverLink = linksNamed(p.env.tree, 'Rover')[0];
    assert(roverLink && roverLink.props.href.startsWith(`/explorer/node/${K.rover}`), 'NWP4: existing touched node links by key');
    const gonePrefix = `${K.gone.slice(0, 8)}…`;
    assert(body.includes(gonePrefix) && body.includes(w.X165) && linksNamed(p.env.tree, gonePrefix).length === 0,
      `NWP4: missing node plain cut key + X165; got ${show(body)}`);
    const tables = all(p.env.tree, (x) => isNode(x) && x.type === 'table');
    assert(tables.length >= 2 && flat(text(tables[1])).includes('dog.breed') && flat(text(tables[1])).includes('goldenRetriever'),
      'NWP4: What changed renders as an HTML table');
  });

  await withPage({ at: `/explorer/node/${K.change}/relationships` }, async (p) => {
    assert(p.router.location().pathname === `/explorer/node/${K.change}`,
      `NWP4: change entry /relationships redirects to Overview; got ${p.router.here()}`);
  });
});

test('NWP5: Nodes it touched shows X145 while lookup-nodes is pending and X41 + X43/Try again on failure', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: `/explorer/node/${K.change}`, answers: { 'lookup-nodes': [h, ok({ pov: POV, nodes: [{ tapestryKey: K.rover, exists: true, name: 'Rover', workedOutName: null, kind: 'word' }, { tapestryKey: K.gone, exists: false, name: null, workedOutName: null, kind: null }] })] } }, async (p) => {
    const loadingText = flat(text(p.env.tree));
    assert(loadingText.includes(fill(w.X145, { '8 characters': K.rover.slice(0, 8) })),
      `NWP5: wants X145 loading caption; got ${show(loadingText)}`);
    h.release(R500);
    await calm(p);
    const failedText = flat(text(p.env.tree));
    assert(failedText.includes(w.X41), `NWP5: failed lookup shows "${w.X41}"`);
    assert(failedText.includes(fill(w.X43, { name: 'the nodes this change touched' })), 'NWP5: shows X43 failure strip');
    const retry = buttonsNamed(p.env.tree, w.X33)[0];
    assert(retry, 'NWP5: Try again button on lookup failure');
    await press(p, retry);
    assert(linksNamed(p.env.tree, 'Rover').length === 1, 'NWP5: retry resolves Rover link');
  });
});

test('NWP6: person node shows K23, NW4, 8-char Public key + NW7, no person name, and cursor-paged FOLLOWS Relationships tab', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.person}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K23) && body.includes(w.NW4), 'NWP6: K23 and NW4');
    assert(show(h1s(p.env.tree)) === show(['person 9f8e7d6c…']), 'NWP6: title');
    assert(body.includes(w.X166) && body.includes('9f8e7d6c…') && body.includes(w.NW7),
      'NWP6: Public key cut to 8 chars and NW7');
    assert(!body.includes(PUBKEY_HEX), 'NWP6: never prints full pubkey');
  });

  await withPage({ at: `/explorer/node/${K.person}/relationships` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes('FOLLOWS') && body.includes(K.friendOne.slice(0, 8)), 'NWP6: page 1 FOLLOWS');
    const nextBtn = buttonsNamed(p.env.tree, w.X71[1])[0];
    assert(nextBtn && !nextBtn.props.disabled, 'NWP6: Next enabled');
    await press(p, nextBtn);
    const p2 = flat(text(p.env.tree));
    assert(p2.includes(K.friendTwo.slice(0, 8)), 'NWP6: page 2 FOLLOWS');
    const prevBtn = buttonsNamed(p.env.tree, w.X71[0])[0];
    assert(prevBtn && !prevBtn.props.disabled, 'NWP6: Previous enabled');
  });
});

test('NWP7: placeholder shows K24, NW5, cut Stands for address, NW6 linking concept header, and incoming REFERENCES tab', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.placeholder}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes(w.K24) && body.includes(w.NW5), 'NWP7: K24 and NW5');
    assert(show(h1s(p.env.tree)) === show(['placeholder for dog']), 'NWP7: title');
    for (const lbl of w.X167) assert(body.includes(lbl), `NWP7: label ${lbl}`);
    assert(body.includes('39998:f23a1ed7…:rabbit-breed') && !body.includes(OTHER_PUBKEY),
      'NWP7: Stands for shows cut address');
    const hdrLink = linksNamed(p.env.tree, 'dog')[0];
    assert(hdrLink && hdrLink.props.href.startsWith(`/explorer/concept/${K.dogHeader}`),
      `NWP7: NW6 header links to concept page; got ${show(hdrLink && hdrLink.props)}`);
  });

  await withPage({ at: `/explorer/node/${K.placeholder}/relationships` }, async (p) => {
    const relCalls = p.f.calls.filter((c) => c.kind === 'list-relationships');
    assert(relCalls.length === 1 && relCalls[0].query.get('type') === 'REFERENCES' && relCalls[0].query.get('direction') === 'in',
      'NWP7: REFERENCES incoming queried');
    assert(linksNamed(p.env.tree, 'dog')[0].props.href.startsWith(`/explorer/node/${K.dogHeader}`),
      'NWP7: pointing concept header links to node page in Relationships');
  });
});

test('NWP8: outside node renders P10/B20 outside-every-concept page; missing key keeps X49/X50', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.outside}` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(show(h1s(p.env.tree)) === show(['Stray Item']), 'NWP8: outside node shows its name');
    assert(bodyText.includes(w.K27) && bodyText.includes(w.NW8), 'NWP8: outside node renders K27 and NW8');
    assert(bodyText.includes(w.X126[0]) && bodyText.includes(w.X126[1]) && bodyText.includes(w.X126[2]),
      'NWP8: outside node shows Overview, Relationships, Advanced');
  });
  await withPage({ at: `/explorer/node/${K.missing}` }, async (p) => {
    assert(show(h1s(p.env.tree)) === show([w.X49]) && flat(text(p.env.tree)).includes(fill(w.X50, { tapestryKey: K.missing })),
      'NWP8: missing key shows X49 and X50');
  });
});

test('NWP9: loading (X85), initial failure (X43+Try again), relationship failure, and 401/403 status forwarding', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: `/explorer/node/${K.jsonTag}`, answers: { 'describe-non-word': h } }, async (p) => {
    assert(flat(text(p.env.tree)).includes(fill(w.X85[3], { name: 'this word' }))
      || flat(text(p.env.tree)).includes(fill(w.X85[3], { name: 'this node' })),
    'NWP9: loading shows X85');
    h.release(R500);
    await calm(p);
    assert(flat(text(p.env.tree)).includes('The Explorer could not read'), 'NWP9: failure shows X43');
    const retry = buttonsNamed(p.env.tree, w.X33)[0];
    assert(retry, 'NWP9: Try again button');
  });

  await withPage({ at: `/explorer/node/${K.person}`, answers: { 'describe-non-word': R401 } }, async (p) => {
    assert(p.status.includes(401), 'NWP9: 401 forwarded to onReadStatus');
  });
  await withPage({ at: `/explorer/node/${K.person}`, answers: { 'describe-non-word': R403 } }, async (p) => {
    assert(p.status.includes(403), 'NWP9: 403 forwarded to onReadStatus');
  });
  await withPage({ at: `/explorer/node/${K.placeholder}/relationships`, answers: { 'list-relationships': R500 } }, async (p) => {
    assert(flat(text(p.env.tree)).includes(fill(w.X43, { name: "this node's relationships" })),
      'NWP9: relationship read failure shows X43');
  });
});

test('NWP10: NonWordPage.jsx exists and explorer.css obeys T8 dark-mode selector rule', () => {
  assert(fs.existsSync(path.join(EXPLORER, 'NonWordPage.jsx')), 'NWP10: NonWordPage.jsx missing');
  const css = fs.readFileSync(CSS, 'utf8');
  assert(!/\.dark\s+\.explorer/.test(css), 'NWP10: never use .dark .explorer selector (T8)');
});

/** Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decision 5). */
test('NWP11 [node-reduction-verdict #3, AC1]: a node that is no word has two tabs still, and the address of a word\'s "Graphical View" opens its Overview, the query kept, with no read of Atoms', async () => {
  const w = W();
  for (const key of [K.jsonTag, K.person]) {
    await withPage({ at: `/explorer/node/${key}/graphical?route=nodes` }, async (p) => {
      const l = p.router.location();
      assert(l.pathname === `/explorer/node/${key}` && new URLSearchParams(l.search).get('route') === 'nodes', `NWP11: on Overview; got ${l.pathname}${l.search}`);
      const tabNav = navs(p.env.tree).find((n) => String(n.props['aria-label'] || '').startsWith('Tabs of'));
      assert(tabNav && linksNamed(tabNav, w.X126[1]).length === 1 && linksNamed(tabNav, 'Graphical View').length === 0, 'NWP11: no such tab');
      assert(!p.f.calls.some((c) => c.kind === 'describe-atoms'), 'NWP11: and nothing asks for Atoms');
    });
  }
  const { NODE_TABS } = require(path.join(ROOT, 'src/lib/explorerAddress.js'));
  assert(NODE_TABS.includes('graphical'), 'NWP11: guard: a word has the tab');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #2: non-word node pages in Node${NL}`);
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
