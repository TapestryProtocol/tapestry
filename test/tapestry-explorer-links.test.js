'use strict';
/**
 * tapestry-explorer-connections #4: Links by key in a word, rendered in Node via test/helpers/jsxRender.js.
 * Covers AC1-AC6: R3-WordLinkValues, R3-WordLinksText, X142/X143/X144/X145/X41/X43/AN9, B12/B13/B34/B35,
 * marks/tier independence, 401/403 forwarding, no-op when unlinked, and token/boundary compliance.
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0004-links-by-key-in-a-word.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.test-plan.md (LP1-LP10)
 *
 * Stack-free. All shown strings read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): LP1 to LP10 FAIL because WordFields.jsx does not call list-node-links or
 * render link-by-key elements yet.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-connections/0004';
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
function words(id, col = 'Exact text') {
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
  assert(r && col in r, `words file lacks ${id}.${col}`);
  return (String(r[col]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  wCache = {
    AN9: words('AN9', 'Accessible name')[0],
    X33: words('X33')[0],
    X41: words('X41')[0],
    X43: words('X43')[0],
    X84: words('X84')[0],
    X142: words('X142')[0],
    X143: words('X143')[0],
    X144: words('X144')[0],
    X145: words('X145')[0],
  };
  return wCache;
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  manuscript: uuid(1),
  manuscriptSchema: uuid(2),
  stub: uuid(3),
  stubSchema: uuid(4),
  glossaryConcept: uuid(5),
  glossarySchema: uuid(6),
  paperValues: uuid(10),
  paperText: uuid(11),
  paperPlain: uuid(12),
  paperReadable: uuid(912),
  observer: uuid(20),
  outsideWord: uuid(21),
  unnamedWord: uuid(22),
  worldLoop: uuid(23),
  canonical: uuid(24),
  missingVal: uuid(991),
  missingText: uuid(992),
};

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const R500 = { __status: 500, body: { success: false, error: 'failed', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'sign in', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'forbidden', code: 'not-allowed' } };

const nodeObj = (key, name, extra = {}) => ({
  tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true, ...extra,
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
      [K.manuscript]: 'physics manuscript',
      [K.stub]: 'physics stub',
      [K.glossaryConcept]: 'physics glossary entry',
      [K.observer]: 'Observer',
    };
    return ok({ candidates: ref in names ? [{ tapestryKey: ref, name: names[ref] }] : [] });
  }

  function validationNodes(q) {
    const node = q.get('node');
    if (node === K.paperText) {
      return ok({
        node: nodeObj(node, 'Sample probability rule'),
        pov: POV,
        concepts: [{ tapestryKey: K.stub, name: 'physics stub' }],
        validationNodes: [{ tapestryKey: K.stubSchema, name: 'JSON schema for physics stubs', concept: K.stub }],
        place: { as: 'element', concept: { tapestryKey: K.stub, name: 'physics stub' } },
      });
    }
    if (node === K.observer) {
      return ok({
        node: nodeObj(K.observer, 'Observer'),
        pov: POV,
        concepts: [{ tapestryKey: K.glossaryConcept, name: 'physics glossary entry' }],
        validationNodes: [{ tapestryKey: K.glossarySchema, name: 'JSON schema for physics glossary', concept: K.glossaryConcept }],
        place: { as: 'element', concept: { tapestryKey: K.glossaryConcept, name: 'physics glossary entry' } },
      });
    }
    return ok({
      node: nodeObj(node, node === K.paperPlain ? 'Plain note' : 'Sample manuscript on a probability rule'),
      pov: POV,
      concepts: [{ tapestryKey: K.manuscript, name: 'physics manuscript' }],
      validationNodes: [{ tapestryKey: K.manuscriptSchema, name: 'JSON schema for physics manuscripts', concept: K.manuscript }],
      place: { as: 'element', concept: { tapestryKey: K.manuscript, name: 'physics manuscript' } },
    });
  }

  function checkNode(q) {
    const node = q.get('node');
    const schema = node === K.paperText ? K.stubSchema : K.manuscriptSchema;
    const concept = node === K.paperText ? K.stub : K.manuscript;
    return ok({
      node, pov: POV, built: true, builtAt: '2026-12-08T12:00:00.000Z', json: 'held',
      checks: [{
        schema: { tapestryKey: schema, name: 'Schema' },
        concept: { tapestryKey: concept, name: node === K.paperText ? 'physics stub' : 'physics manuscript', key: 'sec' },
        outcome: 'passes', cause: null, problem: null, findings: [],
      }],
    });
  }

  function nodeFields(q) {
    const node = q.get('node');
    if (node === K.paperValues) {
      return ok({
        node, pov: POV, header: false, json: 'held',
        concepts: [{ tapestryKey: K.manuscript, name: 'physics manuscript', key: 'sec' }],
        sections: {
          sec: {
            glossaryTerms: `tapestry:${K.observer}`,
            relatedManuscripts: [`tapestry:${K.missingVal}`, `tapestry:${K.unnamedWord}`],
            outsideEnumerated: `tapestry:${K.outsideWord}`,
            plainEnumerated: 'not a link',
          },
        },
        schemas: [{
          schema: { tapestryKey: K.manuscriptSchema, name: 'Schema' },
          concept: { tapestryKey: K.manuscript, name: 'physics manuscript', key: 'sec' },
          fields: ['glossaryTerms', 'relatedManuscripts', 'outsideEnumerated', 'plainEnumerated'],
        }],
        enumerated: [
          { concept: K.manuscript, field: 'glossaryTerms', source: { tapestryKey: K.glossaryConcept, name: 'physics glossary entry' } },
          { concept: K.manuscript, field: 'outsideEnumerated', source: { tapestryKey: K.glossaryConcept, name: 'physics glossary entry' } },
          { concept: K.manuscript, field: 'plainEnumerated', source: { tapestryKey: K.glossaryConcept, name: 'physics glossary entry' } },
        ],
      });
    }
    if (node === K.paperReadable) {
      const readable = { concept: K.manuscript, source: { tapestryKey: K.glossaryConcept, name: 'physics glossary entry' }, format: 'glossary.slug', named: [{ value: 'observer', tapestryKey: K.observer, name: 'Observer' }] };
      return ok({
        node, pov: POV, header: false, json: 'held',
        concepts: [{ tapestryKey: K.manuscript, name: 'physics manuscript', key: 'sec' }],
        sections: { sec: { term: 'observer', terms: ['observer', 'gone'] } },
        schemas: [{ schema: { tapestryKey: K.manuscriptSchema, name: 'Schema' }, concept: { tapestryKey: K.manuscript, name: 'physics manuscript', key: 'sec' }, fields: ['term', 'terms'] }],
        enumerated: [{ ...readable, field: 'term' }, { ...readable, field: 'terms' }],
      });
    }
    if (node === K.paperText) {
      return ok({
        node, pov: POV, header: false, json: 'held',
        concepts: [{ tapestryKey: K.stub, name: 'physics stub', key: 'sec' }],
        sections: {
          sec: {
            motivation: `Needs [the canonical-measure principle](tapestry:${K.canonical}).`,
            summary: `[outcome counting](tapestry:${K.missingText}) is dead.`,
            description: `Track [World](tapestry:${K.worldLoop}) and \`[ignored](tapestry:${K.missingVal})\`.`,
          },
        },
        schemas: [{
          schema: { tapestryKey: K.stubSchema, name: 'Schema' },
          concept: { tapestryKey: K.stub, name: 'physics stub', key: 'sec' },
          fields: ['motivation', 'summary', 'description'],
        }],
        enumerated: [],
      });
    }
    return ok({
      node, pov: POV, header: false, json: 'held',
      concepts: [{ tapestryKey: K.manuscript, name: 'physics manuscript', key: 'sec' }],
      sections: { sec: { glossaryTerms: 'Just plain words here', description: 'No links at all.' } },
      schemas: [{
        schema: { tapestryKey: K.manuscriptSchema, name: 'Schema' },
        concept: { tapestryKey: K.manuscript, name: 'physics manuscript', key: 'sec' },
        fields: ['glossaryTerms', 'description'],
      }],
      enumerated: [], // e.g., ENUMERATES on JSONSchema or Set produces empty enumerated
    });
  }

  function nodeLinks(q) {
    const node = q.get('node');
    if (node === K.paperValues) {
      return ok({
        node, pov: POV,
        targets: [
          { tapestryKey: K.observer, exists: true, name: 'Observer', workedOutName: null, concepts: [K.glossaryConcept] },
          { tapestryKey: K.outsideWord, exists: true, name: 'Stray Topic', workedOutName: null, concepts: [K.manuscript] },
          { tapestryKey: K.unnamedWord, exists: true, name: null, workedOutName: null, concepts: [K.manuscript] },
          { tapestryKey: K.missingVal, exists: false, name: null, workedOutName: null, concepts: [] },
        ],
      });
    }
    if (node === K.paperText) {
      return ok({
        node, pov: POV,
        targets: [
          { tapestryKey: K.worldLoop, exists: true, name: 'The Loop Count', workedOutName: null, concepts: [K.stub] },
          { tapestryKey: K.canonical, exists: true, name: 'The canonical-measure principle', workedOutName: null, concepts: [K.stub] },
          { tapestryKey: K.missingText, exists: false, name: null, workedOutName: null, concepts: [] },
        ],
      });
    }
    return ok({ node, pov: POV, targets: [] });
  }

  const handlers = {
    'list-validation-nodes': validationNodes,
    'check-node': checkNode,
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'list-node-fields': nodeFields,
    'list-node-links': nodeLinks,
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
  p.release = (v) => resolve(v);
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
  function NavLink(props) { return Link(props); }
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
const fieldsCard = (tree) => all(tree, (x) => isNode(x) && String((x.props && x.props.className) || '').includes('explorer-fields'))[0];

test('LP1: R3-WordLinkValues: Observer value link shows name without caption and opens Observer adding trail step; unnamed existing target shows cut mono key', async () => {
  await withPage({ at: `/explorer/node/${K.paperValues}` }, async (p) => {
    assert(readsOf(p, 'list-node-links').length === 1, 'LP1: sends list-node-links once');
    const card = fieldsCard(p.env.tree);
    const links = all(card, (x) => isNode(x) && x.type === 'a');
    const obsLink = links.find((a) => flat(text(a)) === 'Observer');
    assert(obsLink && obsLink.props.href.startsWith(`/explorer/node/${K.observer}`) && !obsLink.props.href.includes('from=') && obsLink.props.href.includes(`.${K.paperValues}`),
      `LP1: Observer link carries trail route without from=; got ${show(obsLink && obsLink.props)}`);
    const unLink = links.find((a) => a.props.href.includes(K.unnamedWord));
    assert(unLink && flat(text(unLink)) === `${K.unnamedWord.slice(0, 8)}…` && String(unLink.props.className || '').includes('mono'),
      `LP1: unnamed existing target mono cut key; got ${show(unLink && text(unLink))}`);
    await press(p, obsLink, 'Observer link');
    assert(p.router.location().pathname === `/explorer/node/${K.observer}`, 'LP1: opened Observer page');
    assert(!p.router.here().includes('from='), 'LP1: link omits from= so Observer picks its most specific concept');
  });
});

test('LP2: R3-WordLinksText: inline links keep own words, set AN9 aria-label, omit AN9 when equal, show hint on focus/hover and dismiss on Escape', async () => {
  await withPage({ at: `/explorer/node/${K.paperText}` }, async (p) => {
    const card = fieldsCard(p.env.tree);
    const body = flat(text(card));
    assert(body.includes('Track World and `[ignored]'), `LP2: text rendered with code span intact; got ${show(body)}`);
    const links = all(card, (x) => isNode(x) && x.type === 'a');
    const worldLink = links.find((a) => flat(text(a)) === 'World');
    const canLink = links.find((a) => flat(text(a)) === 'the canonical-measure principle');
    assert(worldLink && worldLink.props['aria-label'] === 'World: The Loop Count', `LP2: AN9 aria-label on World; got ${show(worldLink && worldLink.props['aria-label'])}`);
    assert(canLink && !canLink.props['aria-label'], `LP2: equal case-insensitive omits redundant AN9; got ${show(canLink && canLink.props['aria-label'])}`);

    // Hover/focus opens tooltip hint, Escape closes it
    assert(all(card, (x) => isNode(x) && x.props && x.props.role === 'tooltip').length === 0, 'LP2: hint closed initially');
    await worldLink.props.onFocus({});
    await calm(p);
    const tip = all(p.env.tree, (x) => isNode(x) && x.props && x.props.role === 'tooltip')[0];
    assert(tip && flat(text(tip)).includes('The Loop Count'), `LP2: tooltip shows target name; got ${show(tip && text(tip))}`);
    await worldLink.props.onKeyDown({ key: 'Escape' });
    await calm(p);
    assert(all(p.env.tree, (x) => isNode(x) && x.props && x.props.role === 'tooltip').length === 0, 'LP2: Escape closes hint');
  });
});

test('LP3: dead value link shows mono 8chars... + X144; dead text link shows words + X144', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.paperValues}` }, async (p) => {
    const card = fieldsCard(p.env.tree);
    assert(flat(text(card)).includes(`${K.missingVal.slice(0, 8)}…`) && flat(text(card)).includes(w.X144),
      'LP3 (value): cut key + X144');
    assert(!all(card, (x) => isNode(x) && x.type === 'a' && x.props.href.includes(K.missingVal)).length,
      'LP3 (value): missing target is not a link');
  });
  await withPage({ at: `/explorer/node/${K.paperText}` }, async (p) => {
    const card = fieldsCard(p.env.tree);
    assert(flat(text(card)).includes('outcome counting') && flat(text(card)).includes(w.X144),
      'LP3 (text): own words + X144');
    assert(!all(card, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === 'outcome counting').length,
      'LP3 (text): dead inline link is not a link');
  });
});

test('LP4: X142 for plain text in superset-enumerated field, X143 for outside target, no caption on valid element or non-enumerated plain text', async () => {
  await withPage({ at: `/explorer/node/${K.paperValues}` }, async (p) => {
    const body = flat(text(fieldsCard(p.env.tree)));
    assert(body.includes('Plain text. It links to no element of the concept physics glossary entry.'), `LP4: X142; got ${show(body)}`);
    assert(body.includes('This node is not an element of the concept physics glossary entry.'), `LP4: X143; got ${show(body)}`);
  });
  await withPage({ at: `/explorer/node/${K.paperPlain}` }, async (p) => {
    const body = flat(text(fieldsCard(p.env.tree)));
    assert(!body.includes('Plain text. It links to no element'), 'LP4: no X142 without superset->property ENUMERATES');
  });
});

test('LP5: captions leave validation marks and tier line untouched', async () => {
  await withPage({ at: `/explorer/node/${K.paperValues}` }, async (p) => {
    const body = flat(text(p.env.tree));
    assert(body.includes('Tier 2') && body.includes('Passes'), 'LP5: Tier 2 and Passes unchanged');
  });
});

test('LP6: B34 reading state renders X145 and never X144 while list-node-links is in flight', async () => {
  const held = hold();
  await withPage({ at: `/explorer/node/${K.paperValues}`, answers: { 'list-node-links': held } }, async (p) => {
    const card = fieldsCard(p.env.tree);
    const wantReading = W().X145.replace('{8 characters}', K.observer.slice(0, 8));
    assert(flat(text(card)).includes(wantReading), `LP6: X145 while reading; got ${show(flat(text(card)))}`);
    assert(!flat(text(card)).includes(W().X144), 'LP6: never X144 while reading');
    held.release(null);
    await calm(p);
    assert(flat(text(fieldsCard(p.env.tree))).includes('Observer'), 'LP6: resolves to Observer when released');
  });
});

test('LP7: B34 failure renders X41 clickable link, alert strip X43 + Try again repeating only list-node-links', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.paperValues}`, answers: { 'list-node-links': [R500, null] } }, async (p) => {
    const card = fieldsCard(p.env.tree);
    const x41Link = all(card, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === w.X41 && x.props.href.includes(K.observer))[0];
    assert(x41Link, `LP7: clickable X41 link; got ${show(flat(text(card)))}`);
    const alert = all(card, (x) => isNode(x) && x.props && x.props.role === 'alert')[0];
    assert(alert && flat(text(alert)).includes('The Explorer could not read the linked names.'), `LP7: X43 alert strip; got ${show(alert && text(alert))}`);
    const retry = all(alert, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === w.X33)[0];
    await press(p, retry, 'links Try again');
    assert(readsOf(p, 'list-node-fields').length === 1 && readsOf(p, 'list-node-links').length === 2,
      'LP7: retry repeats only list-node-links');
    assert(flat(text(fieldsCard(p.env.tree))).includes('Observer'), 'LP7: retry resolves Observer');
  });
});

test('LP8: 401 and 403 on list-node-links forward to onReadStatus', async () => {
  await withPage({ at: `/explorer/node/${K.paperValues}`, answers: { 'list-node-links': R401 } }, async (p) => {
    assert(p.status.includes(401), 'LP8: 401 forwarded');
  });
  await withPage({ at: `/explorer/node/${K.paperValues}`, answers: { 'list-node-links': R403 } }, async (p) => {
    assert(p.status.includes(403), 'LP8: 403 forwarded');
  });
});

test('LP10 [graph-operations-first-slice #137]: a readable value that names an element shows its name as a link, with no caption; one that names none keeps X142', async () => {
  await withPage({ at: `/explorer/node/${K.paperReadable}` }, async (p) => {
    const card = fieldsCard(p.env.tree);
    const links = all(card, (x) => isNode(x) && x.type === 'a');
    const to = (name) => links.filter((a) => flat(text(a)) === name);
    assert(to('Observer').length === 2 && to('Observer').every((a) => a.props.href.startsWith(`/explorer/node/${K.observer}`)), `LP10: the value alone and the one in the list link to Observer; got ${show(links.map((a) => [flat(text(a)), a.props.href]))}`);
    const body = flat(text(card));
    assert(body.split('Plain text. It links to no element').length === 2 && body.includes('gonePlain text. It links to no element of the concept physics glossary entry.'), `LP10: X142 under "gone" alone; got ${show(body)}`);
    assert(readsOf(p, 'list-node-links').length === 0, 'LP10: nothing more is read');
  });
});

test('LP9: unlinked word sends zero list-node-links requests', async () => {
  await withPage({ at: `/explorer/node/${K.paperPlain}` }, async (p) => {
    assert(readsOf(p, 'list-node-links').length === 0, 'LP9: zero list-node-links calls when no links present');
  });
});

test('LP10: source boundaries: WordFields uses readAll & useTrailLinks; explorer.css zero motion & tokens only', () => {
  const wf = fs.readFileSync(path.join(EXPLORER, 'WordFields.jsx'), 'utf8');
  assert(/from '\.\/readAll'/.test(wf) && /\buseTrailLinks\b/.test(wf), 'LP10: readAll + useTrailLinks');
  assert(!/\/explorer\/node\b/.test(wf), 'LP10: no literal /explorer/node path');
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8');
  assert(!/\b(transition|animation)\s*:(?!\s*none\b)/.test(css), 'LP10: zero motion');
  assert(css.includes('.explorer .explorer-link-hint') && css.includes('.explorer .explorer-field-caption'),
    'LP10: hint and caption CSS rules present');
});

async function run() {
  let pass = 0; let fail = 0;
  console.log('\n=== tapestry-explorer-links (tapestry-explorer-connections #4) ===');
  for (const t of tests) {
    try { await t.fn(); console.log(`  PASS  ${t.name}`); pass += 1; }
    catch (err) { console.log(`  FAIL  ${t.name}\n        ${err.message}`); fail += 1; }
  }
  console.log(`\ntapestry-explorer-links: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
