'use strict';
/**
 * tapestry-explorer-connections #3: "Seen from", rendered in Node via test/helpers/jsxRender.js.
 * Covers single-concept X125 line, multi-concept W2/X124 switch menu (B11 order, aria-current, Esc/outside close),
 * concept-table entry, no-route entry, switching updates (TL1/TL2, Fields, X131, Back history, /relationships),
 * trail concept memory, stale ?from= replace fallback, pending TL6 never W3, non-word exclusion, and CSS rules.
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/3-seen-from.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0006-seen-from.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/3-seen-from.test-plan.md (SFP1-SFP10)
 *
 * Stack-free. Expected wording read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): SFP1-SFP10 FAIL because SeenFromSwitch.jsx does not exist and WordPage.jsx /
 * useTrail.js do not yet render the switch, X125, routeFrom fallback, or trail seen memory.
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
  const raw = r && (r['Exact text'] ?? r.Words ?? r.Label ?? r.Sentence ?? r.Line);
  assert(raw !== undefined, `words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  wCache = {
    W2: words('W2')[0],
    T2: words('T2')[0],
    X124: words('X124')[0],
    X125: words('X125')[0],
    X126: words('X126'),
    X131: words('X131')[0],
    TL1: words('TL1')[0],
    TL2: words('TL2')[0],
    TL6: words('TL6')[0],
    W3: words('W3'),
  };
  return wCache;
}

const plain = (s) => s.replace(/\*\*/g, '');
const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => vals[k]);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  dog: uuid(1),
  dogSchema: uuid(2),
  rover: uuid(3),
  nostrhub: uuid(10),
  nostrhubSchema: uuid(11),
  custom: uuid(12),
  customSchema: uuid(13),
  written: uuid(14),
  writtenSchema: uuid(15),
  lists: uuid(20),
  person: uuid(301),
  stale: uuid(999),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const nodeObj = (key, name) => ({ tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true });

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
        concepts: [{ tapestryKey: K.dog, name: 'dog' }],
        validationNodes: [{ tapestryKey: K.dogSchema, name: 'dog schema', concept: K.dog }],
        place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } },
      });
    }
    if (node === K.lists) {
      return ok({
        node: nodeObj(K.lists, 'Decentralized Lists'),
        pov: POV,
        concepts: [
          { tapestryKey: K.nostrhub, name: 'nostrhub nip' },
          { tapestryKey: K.custom, name: 'custom nip' },
          { tapestryKey: K.written, name: 'written content' },
        ],
        validationNodes: [
          { tapestryKey: K.nostrhubSchema, name: 'nostrhub schema', concept: K.nostrhub },
          { tapestryKey: K.customSchema, name: 'custom schema', concept: K.custom },
          { tapestryKey: K.writtenSchema, name: 'written schema', concept: K.written },
        ],
        place: { as: 'element', concept: { tapestryKey: K.nostrhub, name: 'nostrhub nip' } },
      });
    }
    if (node === K.customSchema) {
      return ok({
        node: nodeObj(K.customSchema, 'custom schema'),
        pov: POV,
        concepts: [{ tapestryKey: K.custom, name: 'custom nip' }],
        validationNodes: [],
        place: { as: 'jsonSchema', concept: { tapestryKey: K.custom, name: 'custom nip' } },
      });
    }
    if (node === K.person) {
      return ok({ node: nodeObj(K.person, null), pov: POV, concepts: [], validationNodes: [], place: null });
    }
    return refused(404, 'unknown-node');
  }

  function checkNode(q) {
    const node = q.get('node');
    if (node === K.rover) {
      return ok({
        node, pov: POV, built: true, builtAt: null, json: 'held',
        checks: [{ schema: { tapestryKey: K.dogSchema, name: 'dog schema' }, concept: { tapestryKey: K.dog, name: 'dog', key: 'dog' }, outcome: 'passes', cause: null, findings: [] }],
      });
    }
    if (node === K.lists) {
      return ok({
        node, pov: POV, built: true, builtAt: null, json: 'held',
        checks: [
          { schema: { tapestryKey: K.nostrhubSchema, name: 'nostrhub schema' }, concept: { tapestryKey: K.nostrhub, name: 'nostrhub nip', key: 'nostrhubNip' }, outcome: 'passes', cause: null, findings: [] },
          { schema: { tapestryKey: K.customSchema, name: 'custom schema' }, concept: { tapestryKey: K.custom, name: 'custom nip', key: 'customNip' }, outcome: 'passes', cause: null, findings: [] },
          { schema: { tapestryKey: K.writtenSchema, name: 'written schema' }, concept: { tapestryKey: K.written, name: 'written content', key: 'writtenContent' }, outcome: 'fails', cause: null, findings: [{ keyword: 'required', path: 'word.name', schemaPath: '#/required', params: { missingProperty: 'name' } }] },
        ],
      });
    }
    return ok({ node, pov: POV, built: false, builtAt: null, json: 'missing', checks: [] });
  }

  function nodeFields(q) {
    const node = q.get('node');
    if (node === K.lists) {
      return ok({
        node, pov: POV, header: false, json: 'held',
        concepts: [
          { tapestryKey: K.nostrhub, name: 'nostrhub nip', key: 'nostrhubNip' },
          { tapestryKey: K.custom, name: 'custom nip', key: 'customNip' },
          { tapestryKey: K.written, name: 'written content', key: 'writtenContent' },
        ],
        sections: {
          word: { name: 'Decentralized Lists', description: 'Short doc.' },
          nostrhubNip: { d: 'decentralized-lists' },
          customNip: { customSlug: 'custom-lists' },
          writtenContent: { title: 'Written Lists' },
        },
        schemas: [
          { schema: { tapestryKey: K.nostrhubSchema, name: 'nostrhub schema' }, concept: { tapestryKey: K.nostrhub, name: 'nostrhub nip', key: 'nostrhubNip' }, fields: ['d'] },
          { schema: { tapestryKey: K.customSchema, name: 'custom schema' }, concept: { tapestryKey: K.custom, name: 'custom nip', key: 'customNip' }, fields: ['customSlug'] },
          { schema: { tapestryKey: K.writtenSchema, name: 'written schema' }, concept: { tapestryKey: K.written, name: 'written content', key: 'writtenContent' }, fields: ['title'] },
        ],
      });
    }
    return ok({ node, pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [] });
  }

  const handlers = {
    'list-validation-nodes': validationNodes,
    'check-node': checkNode,
    'list-node-fields': nodeFields,
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'list-node-links': (q) => ok({ node: q.get('node'), pov: POV, targets: [] }),
    'list-node-relationships': (q) => ok({
      node: nodeObj(q.get('node'), 'Decentralized Lists'),
      pov: POV, types: [], tagCount: 0, hasAuthor: false,
      out: { total: 0, matched: 0, offset: 0, relationships: [] },
      in: { total: 0, matched: 0, offset: 0, relationships: [] },
    }),
    'describe-non-word': (q) => {
      if (q.get('node') === K.person) {
        return ok({ node: nodeObj(K.person, null), kind: 'person-node', workedOutName: 'person 9f8e7d6c…', pov: POV, person: { pubkeyPrefix: '9f8e7d6c' } });
      }
      return refused(404, 'unknown-node');
    },
    resolve: (q) => {
      const ref = q.get('ref');
      const map = { [K.nostrhub]: 'nostrhub nip', [K.custom]: 'custom nip', [K.written]: 'written content', [K.lists]: 'Decentralized Lists' };
      return ok({ candidate: map[ref] ? { tapestryKey: ref, name: map[ref] } : null, candidates: map[ref] ? [{ tapestryKey: ref, name: map[ref] }] : [] });
    },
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
  const r = { entries: [{ path: start, state: null, key: 'default' }], at: 0, version: 0, navs: [], listeners: new Set() };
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
    r.navs.push({ target, replace: !!opts.replace });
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
  const listeners = new Map();
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (listeners.has(type)) listeners.get(type).delete(fn);
    },
    fire(type, event) {
      for (const fn of [...(listeners.get(type) || [])]) fn(event);
    },
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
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
  p.doc = doc;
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
const navs = (tree) => all(tree, (x) => isNode(x) && x.type === 'nav');

// ── SFP Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('SFP1: single-concept word shows X125 under T2 with bold concept and no switch button', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.rover}` }, async (p) => {
    const body = flat(text(p.env.tree));
    const expected = plain(fill(w.X125, { concept: 'dog' }));
    assert(body.includes(expected), `SFP1: wants X125 "${expected}"; got ${show(body)}`);
    assert(!body.includes(`${w.W2}:`), 'SFP1: no Seen from switch on single-concept word');
    assert(all(p.env.tree, (x) => isNode(x) && x.type === 'strong' && flat(text(x)) === 'dog').length >= 1,
      'SFP1: concept name in X125 is bold');
  });
});

test('SFP2: multi-concept word opened from custom nip shows W2 + X124 button, B11 menu order, aria-current, and Esc/outside close', async () => {
  const w = W();
  const route = `concepts.c-${K.custom}.elements`;
  await withPage({ at: `/explorer/node/${K.lists}?route=${route}` }, async (p) => {
    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    assert(btn, `SFP2: wants menu button with aria-label "${fill(w.X124, { concept: 'custom nip' })}"`);
    assert(btn.props['aria-expanded'] === false, 'SFP2: menu starts closed');
    assert(buttonsNamed(p.env.tree, w.W2).length === 0 && flat(text(p.env.tree)).includes(w.W2),
      'SFP2: W2 stands as plain text until hints ship (D58)');

    await press(p, btn);
    const openBtn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    assert(openBtn.props['aria-expanded'] === true, 'SFP2: pressing opens menu');

    const menuItems = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props.className && String(x.props.className).includes('explorer-seen-item'));
    assert(show(menuItems.map((i) => flat(text(i)))) === show(['nostrhub nip', 'custom nip', 'written content']),
      `SFP2: menu ordered in B11 order; got ${show(menuItems.map((i) => flat(text(i))))}`);
    assert(menuItems[1].props['aria-current'] === 'true' && !menuItems[0].props['aria-current'],
      'SFP2: active concept carries aria-current="true"');

    // Escape closes
    p.doc.fire('keydown', { key: 'Escape' });
    await calm(p);
    const afterEsc = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    assert(afterEsc.props['aria-expanded'] === false, 'SFP2: Escape closes open menu');

    // Reopen then outside mousedown closes
    await press(p, afterEsc);
    p.doc.fire('mousedown', { target: {} });
    await calm(p);
    const afterOut = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    assert(afterOut.props['aria-expanded'] === false, 'SFP2: outside click closes open menu');
  });
});

test('SFP3: word opened with no route picks B11 first concept and rule F trail', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.lists}` }, async (p) => {
    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'nostrhub nip' }))[0];
    assert(btn, 'SFP3: no-route entry opens seen from B11 first concept (nostrhub nip)');
    const trailTxt = flat(text(navs(p.env.tree).find((n) => n.props['aria-label'] === 'Where you are')));
    assert(trailTxt.includes('nostrhub nip') && trailTxt.includes('Elements') && trailTxt.includes('Decentralized Lists'),
      `SFP3: rule F trail runs through nostrhub nip; got ${show(trailTxt)}`);
  });
});

test('SFP4: switching concept updates tier (TL1 -> TL2), Fields card, X131, URL ?from=, Back history, while trail and kind stay', async () => {
  const w = W();
  const route = `concepts.c-${K.custom}.elements`;
  await withPage({ at: `/explorer/node/${K.lists}?route=${route}` }, async (p) => {
    const beforeTrail = flat(text(navs(p.env.tree).find((n) => n.props['aria-label'] === 'Where you are')));
    assert(flat(text(p.env.tree)).includes(plain(fill(w.TL1, { concept: 'custom nip' }))), 'SFP4: starts on TL1 for custom nip');
    assert(flat(text(p.env.tree)).includes('customSlug'), 'SFP4: Fields shows customNip fields');

    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    await press(p, btn);
    const writtenOpt = buttonsNamed(p.env.tree, 'written content')[0];
    await press(p, writtenOpt);

    assert(p.router.here() === `/explorer/node/${K.lists}?route=${route}&from=${K.written}`,
      `SFP4: address carries new ?from= and keeps ?route=; got ${p.router.here()}`);
    const body = flat(text(p.env.tree));
    assert(body.includes(plain(fill(w.TL2, { concept: 'written content' }))), 'SFP4: switches to TL2 for written content');
    assert(!body.includes('customSlug') && body.includes('Short doc.'), 'SFP4: Fields switches from customNip TL1 to TL2 Name/Description');
    assert(body.includes(w.X131), 'SFP4: X131 stands on new concept');
    const afterTrail = flat(text(navs(p.env.tree).find((n) => n.props['aria-label'] === 'Where you are')));
    assert(afterTrail === beforeTrail, `SFP4: trail stays unchanged; before=${beforeTrail} after=${afterTrail}`);

    // Back returns to previous concept
    p.router.back();
    await calm(p);
    assert(flat(text(p.env.tree)).includes(plain(fill(w.TL1, { concept: 'custom nip' }))), 'SFP4: browser Back restores custom nip');
  });
});

test('SFP5: switching concept on Relationships tab stays on /relationships', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.lists}/relationships?from=${K.custom}` }, async (p) => {
    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    await press(p, btn);
    const nostrOpt = buttonsNamed(p.env.tree, 'nostrhub nip')[0];
    await press(p, nostrOpt);
    assert(p.router.here() === `/explorer/node/${K.lists}/relationships?from=${K.nostrhub}`,
      `SFP5: stays on /relationships with new ?from=; got ${p.router.here()}`);
  });
});

test('SFP6: trail step remembers switched concept when visiting another node and returning via trail', async () => {
  const w = W();
  const route = `concepts.c-${K.custom}.elements`;
  await withPage({ at: `/explorer/node/${K.lists}?route=${route}` }, async (p) => {
    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    await press(p, btn);
    await press(p, buttonsNamed(p.env.tree, 'written content')[0]);

    const schemaLink = linksNamed(p.env.tree, 'custom schema')[0];
    assert(schemaLink, 'SFP6: validation node link present');
    await press(p, schemaLink);

    const trailNav = navs(p.env.tree).find((n) => n.props['aria-label'] === 'Where you are');
    const listsStep = linksNamed(trailNav, 'Decentralized Lists')[0];
    assert(listsStep && listsStep.props.href.includes(`from=${K.written}`),
      `SFP6: trail step remembers chosen written content (${K.written}); got ${show(listsStep && listsStep.props)}`);
    await press(p, listsStep);
    await calm(p);
    assert(flat(text(p.env.tree)).includes(plain(fill(w.TL2, { concept: 'written content' }))),
      `SFP6: clicking trail step returns to word seen from written content; got ${show(flat(text(p.env.tree)))}`);
  });
});

test('SFP7: stale ?from= falls back to route concept when joined else B11 first, rewriting with replace', async () => {
  const route = `concepts.c-${K.custom}.elements`;
  await withPage({ at: `/explorer/node/${K.lists}?from=${K.stale}&route=${route}` }, async (p) => {
    assert(p.router.here() === `/explorer/node/${K.lists}?from=${K.custom}&route=${route}`,
      `SFP7: stale from falls back to route concept (${K.custom}); got ${p.router.here()}`);
    assert(p.router.navs.some((n) => n.replace && n.target.includes(`from=${K.custom}`)),
      'SFP7: fallback rewrites address with replace');
  });

  await withPage({ at: `/explorer/node/${K.lists}?from=${K.stale}` }, async (p) => {
    assert(p.router.here() === `/explorer/node/${K.lists}?from=${K.nostrhub}`,
      `SFP7: stale from with no concept route falls back to B11 first (${K.nostrhub}); got ${p.router.here()}`);
  });
});

test('SFP8: while check-node is pending after switching, tier reads TL6 and pending mark never reads Could not be checked (W3)', async () => {
  const w = W();
  const held = hold();
  await withPage({ at: `/explorer/node/${K.lists}?from=${K.custom}`, answers: { 'check-node': held } }, async (p) => {
    const btn = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['aria-label'] === fill(w.X124, { concept: 'custom nip' }))[0];
    await press(p, btn);
    await press(p, buttonsNamed(p.env.tree, 'written content')[0]);
    const body = flat(text(p.env.tree));
    assert(body.includes(w.TL6), `SFP8: pending check shows TL6 after switch; got ${show(body)}`);
    assert(!body.includes(w.W3[2]), 'SFP8: pending check never shows "Could not be checked"');
    held.release(ok({ node: K.lists, pov: POV, built: false, builtAt: null, json: 'missing', checks: [] }));
    await calm(p);
  });
});

test('SFP9: non-word page renders neither Seen from switch nor X125', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.person}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(!body.includes(`${w.W2}:`) && !body.includes('The graph joins this word to no other concept.'),
      'SFP9: person node has no Seen from switch or X125');
  });
});

test('SFP10: SeenFromSwitch.jsx exists, obeys S7 words rules, and explorer.css obeys T8 dark-mode rules', () => {
  assert(fs.existsSync(path.join(EXPLORER, 'SeenFromSwitch.jsx')), 'SFP10: SeenFromSwitch.jsx missing');
  const css = fs.readFileSync(CSS, 'utf8');
  assert(!/\.dark\s+\.explorer/.test(css), 'SFP10: no .dark .explorer selector (T8)');
  assert(css.includes('.explorer-seen-switch') && css.includes('.explorer-seen-line'),
    'SFP10: explorer.css defines .explorer-seen-switch and .explorer-seen-line');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #3: Seen from rendered in Node${NL}`);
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
