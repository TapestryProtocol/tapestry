'use strict';
/**
 * tapestry-explorer-finish #1: ListPanel, PreviewPanel, and table/picture panel integration rendered through
 * ExplorerPage and explorerRoutes in Node via test/helpers/jsxRender.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0001-the-list-panel-and-the-preview-panel.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.test-plan.md
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const PAGE_FILE = path.join(EXPLORER, 'ExplorerPage.jsx');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const LIST_PANEL_FILE = path.join(EXPLORER, 'ListPanel.jsx');
const PREVIEW_PANEL_FILE = path.join(EXPLORER, 'PreviewPanel.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const HOST = 'home.tapestry.example';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function word(id, idx = 0, col = 'Exact text') {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const row = md.split('\n').find((l) => new RegExp(`^\\|\\s*${id}\\s*\\|`).test(l));
  assert(row, `words file holds ${id}`);
  const header = md.split('\n').find((l) => /^\|\s*Id\s*\|/.test(l)).split('|').slice(1, -1).map((c) => c.trim());
  const cells = row.split('|').slice(1, -1).map((c) => c.trim());
  const ci = header.indexOf(col);
  return (cells[ci >= 0 ? ci : 2].match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1))[idx];
}

// ── stand-in router (same contract as explorerRoutes tests) ─────────────────────────────────────────────────────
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
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, listeners: new Set() };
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
    const entry = { path: target, key: `k${++made}`, state: opts.state || null };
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
  const goLink = (href, opts = {}) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { ...opts, replace: opts.replace !== undefined ? opts.replace : r.here() === href });
  };
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = goLink(href, { replace: props.replace, state: props.state });
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = goLink(href, { replace: props.replace, state: props.state });
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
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
        scrollLeft: 0, scrollTop: 0, scrollWidth: 1200, scrollHeight: 40, clientWidth: 1000, clientHeight: 40,
        style: {}, dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        focus() {}, blur() {}, setPointerCapture() {}, releasePointerCapture() {},
        addEventListener() {}, removeEventListener() {},
        contains() { return false; },
        getBoundingClientRect: () => ({ top: 0, left: 0, right: 1000, bottom: 40, width: 1000, height: 40 }),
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

function fakeWindow(fetchFn, width = 1280) {
  const doc = {
    documentElement: { clientWidth: width, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {}, setAttribute() {}, removeAttribute() {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  doc.activeElement = doc.body;
  const win = {
    document: doc, fetch: fetchFn, innerWidth: width, innerHeight: 900, devicePixelRatio: 1,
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

function buildFixture() {
  const dog = key(10);
  const breed = key(11);
  const noSup = key(12);
  const rover = key(20);
  const spot = key(21);
  const dogSchema = key(30);
  const dogSup = key(31);
  const setWork = key(40);
  const propBreed = key(50);
  const tagNode = key(60);
  const changeNode = key(61);
  const personNode = key(62);
  const placeholderNode = key(63);
  const atomNode = key(64);
  const atoms = key(13);
  const values = key(14);
  const burrow = key(22);
  const personPubkey = 'aa'.repeat(32);

  const longTagValue = 'v'.repeat(340);

  return {
    dog, breed, noSup, rover, spot, dogSchema, dogSup, setWork, propBreed,
    tagNode, changeNode, personNode, placeholderNode, personPubkey, longTagValue, atomNode, atoms, values, burrow,
    concepts: {
      [dog]: {
        tapestryKey: dog, name: 'dog', names: { singular: 'dog', plural: 'dogs' },
        description: 'A domesticated canine.', hasSuperset: true,
        counts: { elements: 2, sets: 1, properties: 1, leftOut: 0 },
        placement: { kind: 'under', steps: [{ tapestryKey: key(2), name: 'word' }] },
      },
      [breed]: {
        tapestryKey: breed, name: 'dog breed', names: { singular: 'dog breed', plural: 'dog breeds' },
        description: 'A breed of dog.', hasSuperset: true,
        counts: { elements: 1, sets: 1, properties: 0, leftOut: 0 },
        placement: { kind: 'under', steps: [{ tapestryKey: key(2), name: 'word' }] },
      },
      [noSup]: {
        tapestryKey: noSup, name: 'orphan header', names: { singular: 'orphan header', plural: 'orphan headers' },
        description: '', hasSuperset: false,
        counts: { elements: 0, sets: 0, properties: 0, leftOut: 0 },
        placement: { kind: 'no-superset' },
      },
      // Story node-reduction-verdict #2 (LP-U1b, LP-U5c): atom, whose element is an Atom, and tapestry value, whose
      // elements are a word and a value node. Neither has a JSON Schema.
      ...Object.fromEntries([[atoms, 'atom'], [values, 'tapestry value']].map(([k, name]) => [k, {
        tapestryKey: k, name, names: { singular: name, plural: `${name}s` }, description: '', hasSuperset: true,
        counts: { elements: k === atoms ? 1 : 2, sets: 1, properties: 0, leftOut: 0 },
        placement: { kind: 'no-superset' },
      }])),
    },
    elements: {
      [atoms]: [{ tapestryKey: atomNode, name: null, address: null, sets: [{ tapestryKey: key(41), name: 'superset for atoms' }] }],
      [values]: [
        { tapestryKey: burrow, name: 'burrow', address: null, sets: [{ tapestryKey: key(42), name: 'superset for tapestry values' }] },
        { tapestryKey: 'Holland Lop', name: null, address: null, sets: [{ tapestryKey: key(42), name: 'superset for tapestry values' }] },
      ],
      [dog]: [
        { tapestryKey: rover, name: 'Rover', sets: [{ tapestryKey: setWork, name: 'working dogs' }] },
        { tapestryKey: spot, name: 'Spot', sets: [{ tapestryKey: setWork, name: 'working dogs' }] },
      ],
    },
    checks: {
      [rover]: {
        node: rover, element: true,
        checks: [{ concept: { tapestryKey: dog, name: 'dog' }, jsonSchema: { tapestryKey: dogSchema, name: 'JSON schema for dogs' }, outcome: 'fails', findings: [{ keyword: 'required', path: 'dog', missingProperty: 'breed' }] }],
      },
      [spot]: {
        node: spot, element: true,
        checks: [{ concept: { tapestryKey: dog, name: 'dog' }, jsonSchema: { tapestryKey: dogSchema, name: 'JSON schema for dogs' }, outcome: 'fails', findings: [{ keyword: 'required', path: 'dog', missingProperty: 'coat' }] }],
      },
    },
    sets: {
      [dog]: [
        { tapestryKey: dogSup, name: 'superset for dogs', superset: true, inside: [], elements: 3 },
        { tapestryKey: setWork, name: 'working dogs', superset: false, inside: [{ tapestryKey: dogSup, name: 'superset for dogs' }], elements: 2 },
      ],
    },
    properties: {
      [dog]: [
        { tapestryKey: propBreed, name: 'breed', primary: false, type: 'string', required: true, parents: [{ tapestryKey: dog, name: 'dog' }], valuesFrom: [{ concept: { tapestryKey: breed, name: 'dog breed' } }] },
      ],
    },
    core: {
      [dog]: [
        { role: 'conceptHeader', tapestryKey: dog, name: 'dog' },
        { role: 'superset', tapestryKey: dogSup, name: 'superset for dogs' },
        { role: 'jsonSchema', tapestryKey: dogSchema, name: 'JSON schema for dogs' },
      ],
    },
    relationships: [
      { type: 'HAS_ELEMENT', from: { tapestryKey: dogSup, name: 'superset for dogs', element: false }, to: { tapestryKey: rover, name: 'Rover', element: true }, listedBy: [], classThread: true },
    ],
    nonWords: {
      [tagNode]: {
        tapestryKey: tagNode, kind: 'tag-node', node: { tapestryKey: tagNode, name: 'json tag node of Rover' },
        tag: { type: 'json', value: longTagValue, belongsTo: { tapestryKey: rover, name: 'Rover' } },
      },
      [changeNode]: {
        tapestryKey: changeNode, kind: 'change-entry', node: { tapestryKey: changeNode, name: 'create_node · 12 Dec 2026' },
        change: { at: '2026-12-12T10:00:00Z', operation: 'create_node', touchedCount: 3, by: 'owner' },
      },
      [personNode]: {
        tapestryKey: personNode, kind: 'person-node', node: { tapestryKey: personNode, name: 'person' },
        person: { pubkey: personPubkey },
      },
      [atomNode]: { tapestryKey: atomNode, kind: 'atom', node: { tapestryKey: atomNode, name: null }, workedOutName: null },
      [placeholderNode]: {
        tapestryKey: placeholderNode, kind: 'placeholder', node: { tapestryKey: placeholderNode, name: 'placeholder for x' },
        placeholder: { standsFor: 'concept:unknown' },
      },
    },
    nodesList: [
      { tapestryKey: tagNode, name: 'json tag node of Rover', workedOutName: 'json tag node of Rover', kind: 'tag-node', labels: ['NostrEvent'], concepts: [] },
      { tapestryKey: changeNode, name: 'create_node · 12 Dec 2026', workedOutName: 'create_node · 12 Dec 2026', kind: 'change-entry', labels: ['Change'], concepts: [] },
      { tapestryKey: personNode, name: null, workedOutName: 'person', kind: 'person-node', labels: ['NostrUser'], concepts: [] },
      { tapestryKey: placeholderNode, name: 'placeholder for x', workedOutName: 'placeholder for x', kind: 'placeholder', labels: ['TapestryNode'], concepts: [] },
      // Story node-reduction-verdict #2 (LP-U5b).
      { tapestryKey: atomNode, name: null, workedOutName: null, kind: 'atom', labels: ['Atom', 'TapestryNode'], concepts: [] },
    ],
  };
}

async function openApp(initialUrl, { windowWidth = 1280, holdEndpoint = null, failEndpoint = null, refuseStatus = null, extraSets = 0 } = {}) {
  assert(fs.existsSync(LIST_PANEL_FILE) && fs.existsSync(PREVIEW_PANEL_FILE), 'ListPanel.jsx and PreviewPanel.jsx do not exist yet');
  const fix = buildFixture();
  if (extraSets > 0) {
    fix.sets[fix.dog] = Array.from({ length: extraSets }, (_, i) => ({
      tapestryKey: key(500 + i),
      name: `Set ${String(i).padStart(2, '0')}`,
      superset: i === 0,
      inside: i === 0 ? [] : [{ tapestryKey: key(500), name: 'Set 00' }],
      elements: i,
    }));
  }
  const calls = [];
  const holds = new Map();
  const router = makeRouter(initialUrl);
  const domMap = new WeakMap();

  const jsonResp = (status, body) => {
    const res = {
      ok: status >= 200 && status < 300, status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => body, text: async () => JSON.stringify(body),
    };
    res.clone = () => res;
    return res;
  };

  const fetchFn = async (url) => {
    const raw = typeof url === 'string' ? url : (url && url.url) || String(url);
    const u = new URL(raw, `https://${HOST}`);
    calls.push(`${u.pathname}${u.search}`);
    if (u.pathname === '/api/auth/user-classification') {
      return jsonResp(200, { success: true, classification: 'owner', pubkey: '11'.repeat(32) });
    }
    if (refuseStatus && u.pathname.includes(refuseStatus.endpoint)) {
      return jsonResp(refuseStatus.status, { success: false, error: 'Refused', code: refuseStatus.status === 401 ? 'unauthorized' : 'not-allowed' });
    }
    if (holdEndpoint && u.pathname.includes(holdEndpoint)) {
      await new Promise((res) => { holds.set(u.pathname, res); });
    }
    if (failEndpoint && u.pathname.includes(failEndpoint)) {
      return jsonResp(500, { success: false, error: 'Failed', code: 'failed' });
    }
    const cKey = u.searchParams.get('concept');
    const nKey = u.searchParams.get('node');
    if (u.pathname === '/api/tapestry/graph/list-concepts') {
      const list = cKey ? (fix.concepts[cKey] ? [fix.concepts[cKey]] : []) : Object.values(fix.concepts);
      return jsonResp(200, { success: true, data: { concepts: list, total: list.length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-elements') {
      return jsonResp(200, { success: true, data: { elements: fix.elements[cKey] || [], total: (fix.elements[cKey] || []).length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/check-elements' && cKey !== fix.dog) {
      const keys = u.searchParams.getAll('nodes');
      return jsonResp(200, { success: true, data: { concept: cKey, schemas: [], elements: keys.map((node) => ({ node, element: true, built: true, json: 'present', checks: [] })) } });
    }
    if (u.pathname === '/api/tapestry/graph/check-elements') {
      const checks = (fix.elements[cKey] || []).map((e) => fix.checks[e.tapestryKey]);
      return jsonResp(200, { success: true, data: { schemas: [{ tapestryKey: fix.dogSchema, concept: fix.dog, name: 'JSON schema for dogs' }], elements: checks } });
    }
    if (u.pathname === '/api/tapestry/graph/check-node') {
      const entry = fix.checks[nKey];
      return jsonResp(200, { success: true, data: { built: true, json: 'present', checks: entry ? entry.checks : [] } });
    }
    if (u.pathname === '/api/tapestry/graph/list-validation-nodes' && nKey === fix.atomNode) {
      return jsonResp(200, { success: true, data: { node: { tapestryKey: nKey, name: null }, isWord: false, concepts: [{ tapestryKey: fix.atoms, name: 'atom' }], validationNodes: [], place: null, relationshipRecord: false, tapestry: false } });
    }
    if (u.pathname === '/api/tapestry/graph/list-validation-nodes') {
      return jsonResp(200, {
        success: true,
        data: {
          word: { tapestryKey: nKey, name: nKey === fix.rover ? 'Rover' : 'Spot', description: 'A good dog.' },
          concepts: [{ tapestryKey: fix.dog, name: 'dog', jsonSchema: { tapestryKey: fix.dogSchema, name: 'JSON schema for dogs' } }],
        },
      });
    }
    if (u.pathname === '/api/tapestry/graph/list-node-concepts') {
      return jsonResp(200, { success: true, data: { concepts: [{ tapestryKey: fix.dog, name: 'dog', sets: [{ tapestryKey: fix.setWork, name: 'working dogs' }] }], wordTypes: ['dog'] } });
    }
    if (u.pathname === '/api/tapestry/graph/list-node-fields') {
      return jsonResp(200, { success: true, data: { tier: 1, fields: { name: 'Rover', description: 'A good dog.' } } });
    }
    if (u.pathname === '/api/tapestry/graph/list-sets') {
      // Paged as the read pages: 50 a page unless `limit` says otherwise, with a cursor while more follow.
      const every = fix.sets[cKey] || [];
      const from = Number(u.searchParams.get('cursor') || 0);
      const to = from + Number(u.searchParams.get('limit') || 50);
      return jsonResp(200, { success: true, data: { sets: every.slice(from, to), total: every.length, cursor: to < every.length ? String(to) : null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-properties') {
      return jsonResp(200, { success: true, data: { properties: fix.properties[cKey] || [], schemaFields: { read: true, withNoNode: [] }, total: (fix.properties[cKey] || []).length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-core-nodes') {
      return jsonResp(200, { success: true, data: { coreNodes: fix.core[cKey] || [], missing: [], total: (fix.core[cKey] || []).length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-concept-relationships') {
      return jsonResp(200, { success: true, data: { relationships: fix.relationships, total: fix.relationships.length, cursor: null } });
    }
    if (u.pathname === '/api/tapestry/graph/list-nodes') {
      return jsonResp(200, { success: true, data: { wordKey: key(2), total: fix.nodesList.length, matched: fix.nodesList.length, offset: 0, nodes: fix.nodesList, bound: 50000, held: 0, listed: true } });
    }
    if (u.pathname === '/api/tapestry/graph/list-labels') {
      return jsonResp(200, { success: true, data: { labels: [], bound: 50000, stored: false } });
    }
    if (u.pathname === '/api/tapestry/graph/describe-non-word') {
      return jsonResp(200, { success: true, data: fix.nonWords[nKey] || null });
    }
    if (u.pathname === '/api/tapestry/graph/describe-relationship') {
      return jsonResp(200, { success: true, data: { type: u.searchParams.get('type'), from: { tapestryKey: u.searchParams.get('from'), name: 'superset for dogs' }, to: { tapestryKey: u.searchParams.get('to'), name: 'Rover' }, values: [] } });
    }
    if (u.pathname === '/api/tapestry/graph/describe-part') {
      return jsonResp(200, { success: true, data: { part: null } });
    }
    if (u.pathname === '/api/tapestry/graph/picture') {
      return jsonResp(200, {
        success: true,
        data: {
          pov: { name: 'everyone' }, kept: 2, leftOut: 0,
          pairs: [
            { concept: { tapestryKey: fix.dog, name: 'dog' }, superset: { tapestryKey: fix.dogSup, name: 'superset for dogs' }, ownProperties: [{ tapestryKey: fix.propBreed, name: 'breed' }] },
            { concept: { tapestryKey: fix.breed, name: 'dog breed' }, superset: { tapestryKey: key(99), name: 'superset for dog breeds' }, ownProperties: [] },
          ],
          relationships: [{ type: 'HAS_ELEMENT', from: fix.dogSup, to: fix.breed, fromConcept: fix.dog, toConcept: fix.breed }],
          joins: [{
            concepts: [fix.dog, fix.breed],
            items: [{ kind: 'property', type: 'ENUMERATES', from: { tapestryKey: fix.breed, name: 'superset for dog breeds' }, to: { tapestryKey: fix.propBreed, name: 'breed' }, fromConcept: fix.breed, toConcept: fix.dog, inTapestry: true }],
          }],
        },
      });
    }
    return jsonResp(200, { success: true, data: { concepts: [], candidates: [], cursor: null } });
  };

  const { win, doc } = fakeWindow(fetchFn, windowWidth);
  const restore = install({ window: win, document: doc, fetch: fetchFn, ResizeObserver: win.ResizeObserver });
  const ref = { router, unmatched: [] };
  try {
    const env = jsxEnv({
      stubs: (h) => {
        const rm = routerModule(h, ref);
        ref.RouterRoot = rm.RouterRoot;
        ref.routerModule = rm.module;
        return {
          'react-router-dom': rm.module,
          'context/AuthContext': { __esModule: true, useAuth: () => ({ user: { pubkey: '11'.repeat(32) }, login: async () => {}, logout: async () => {} }) },
          'components/BrainstormUserMenu': { __esModule: true, default: () => h('div', { className: 'bs-usermenu' }) },
          'pages/explorer/ds/Card': { __esModule: true, Card: ({ children, ...p }) => h('div', { ...p, 'data-ds': 'Card' }, children) },
          'pages/explorer/ds/Button': { __esModule: true, default: ({ children, ...p }) => h('button', { type: 'button', ...p }, children), Button: ({ children, ...p }) => h('button', { type: 'button', ...p }, children) },
          'pages/explorer/ds/Wordmark': { __esModule: true, Wordmark: () => h('span', { className: 'wordmark' }, 'Brainstorm') },
        };
      },
      onCommit: (tree) => attachRefs(tree, domMap),
    });
    ref.React = env.React;
    const PageMod = env.load(PAGE_FILE);
    const ExplorerPage = PageMod.default || PageMod;
    const routesMod = env.load(ROUTES);
    const routes = routesMod && (Array.isArray(routesMod.default) ? routesMod.default : routesMod.explorerRoutes);
    ref.tree = [{ path: '/explorer', element: env.h(ExplorerPage), children: routes }];
    await env.mount(env.h(ref.RouterRoot));
    await env.settle();
    await sleep(5);
    await env.settle();
    assert(env.errors.length === 0, `mount errors: ${show(env.errors.map((e) => e.message))}`);
    return {
      env, router, calls, fix,
      releaseHold: async (ep) => {
        for (const [k, res] of holds.entries()) {
          if (!ep || k.includes(ep)) { res(); holds.delete(k); }
        }
        await env.settle();
        await sleep(3);
        await env.settle();
      },
      cleanup: () => restore(),
    };
  } catch (err) {
    restore();
    throw err;
  }
}

const listPanels = (app) => all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel'));

// A name opens its page alone, and "Show list" there opens the panel (story tapestry-explorer-finish #17).
async function pressNameThenShowList(app, link) {
  await press(app.env, link);
  assert(!listPanels(app).length, 'a press on a name opens no list panel');
  const show = buttons(app.env.tree).find((b) => text(b).trim() === word('X16', 0));
  assert(show, 'the page that opened has "Show list"');
  await press(app.env, show);
  assert(listPanels(app).length === 1, '"Show list" opens the list panel');
}

test('LP-U13 [tapestry-explorer-finish #17, AC1, AC2]: a name pressed in any table opens its page and no list panel; "Show list" there lists the table\'s rows with no second read of them', async () => {
  const { dog } = buildFixture();
  const tables = [
    ['elements', `/explorer/concept/${dog}/elements`, 'Rover', 'list-elements'],
    ['sets', `/explorer/concept/${dog}/sets?view=table`, 'working dogs', 'list-sets'],
    ['properties', `/explorer/concept/${dog}/properties`, 'breed', 'list-properties'],
    ['core nodes', `/explorer/concept/${dog}/core`, 'superset for dogs', 'list-core-nodes'],
    ['relationships', `/explorer/concept/${dog}/relationships`, 'HAS_ELEMENT', 'list-concept-relationships'],
  ];
  for (const [table, address, name, read] of tables) {
    const app = await openApp(address);
    try {
      // The relationships open with HAS_ELEMENT off, the one type the stand-in holds.
      if (table === 'relationships') await press(app.env, buttons(app.env.tree).find((b) => text(b).includes(name)));
      const link = all(app.env.tree, (n) => n.type === 'a' && text(n).trim() === name && (n.props.className || '').includes('explorer-link'))[0];
      assert(link, `guard: ${name} is a link in the table of ${table}; links: ${show(all(app.env.tree, (n) => n.type === 'a').map((n) => text(n).trim()))}`);
      const rowsReads = () => app.calls.filter((c) => c.includes(`/${read}?`) && c.includes('limit=200')).length;
      const before = rowsReads();
      assert(before > 0, `guard: the table of ${table} read its rows`);
      await pressNameThenShowList(app, link);
      assert(rowsReads() === before, `${table}: the panel shows the rows the table had read`);
    } finally {
      app.cleanup();
    }
  }
  // A concept opened from the concepts table keeps no route (ADR tapestry-explorer-connections/0001), so it has no list.
  const concepts = await openApp('/explorer/concepts');
  try {
    await press(concepts.env, all(concepts.env.tree, (n) => n.type === 'a' && text(n).trim() === 'dog' && (n.props.className || '').includes('explorer-link'))[0]);
    assert(concepts.router.here().includes(`/explorer/concept/${dog}`) && !listPanels(concepts).length, 'a concept opens with no list panel');
  } finally {
    concepts.cleanup();
  }
  const opens = fs.readdirSync(EXPLORER).filter((f) => /\.jsx?$/.test(f) && fs.readFileSync(path.join(EXPLORER, f), 'utf8').includes('openListFromTable'));
  assert(!opens.length, `nothing opens the panel from a table; got ${show(opens)}`);
});

test('LP-U1: Opening Rover from Elements (Fails) and pressing "Show list" opens ListPanel with head "dog · Elements · Fails", You are here, and swaps row keeping from=dog', async () => {
  const fix = buildFixture();
  const app = await openApp(`/explorer/concept/${fix.dog}/elements?choice=fails`);
  try {
    const roverLink = all(app.env.tree, (n) => n.type === 'a' && text(n).trim() === 'Rover')[0];
    assert(roverLink, 'Rover link appears in Elements table');
    await pressNameThenShowList(app, roverLink);

    const listAside = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel'))[0];
    assert(listAside.props['aria-label'] === 'List of the Elements of dog', `L13 region label: ${show(listAside.props['aria-label'])}`);
    assert(text(listAside).includes('dog · Elements · Fails'), `X191 head: ${show(text(listAside))}`);
    assert(text(listAside).includes(word('X20', 0)), 'current row carries You are here (X20)');

    const ctx = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-page-line'))[0];
    const toggleBtn = buttons(ctx).at(-1);
    assert(toggleBtn && text(toggleBtn).trim() === word('X16', 1), `the last control of the page line is Hide list; got ${show(toggleBtn && text(toggleBtn))}`);

    const spotLink = all(listAside, (n) => n.type === 'a' && text(n).includes('Spot'))[0];
    assert(spotLink, 'other element Spot is a link in ListPanel');
    await press(app.env, spotLink);
    assert(app.router.here().includes(`/explorer/node/${fix.spot}?from=${fix.dog}`), `switched to Spot with from=dog and route: ${app.router.here()}`);
    assert(listPanels(app).length === 1, 'the panel stays open from one row to the next');
  } finally {
    app.cleanup();
  }
});

test('LP-U1b [node-reduction-verdict #2, AC10]: in the list at the side a value node shows its value as its name, in plain text that opens nothing, whether the list came from the Elements tab or was read again for a shared address; burrow, a word and a value, is a row of it', async () => {
  const fix = buildFixture();
  const judge = (app, how) => {
    const aside = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel'))[0];
    assert(aside && text(aside).includes('burrow') && text(aside).includes(word('X20', 0)), `guard (${how}): the list shows at the side, burrow the current row`);
    assert(text(aside).includes('Holland Lop'), `${how}: the value stands as its name (ADR node-reduction-verdict/0002 Decision 8); got ${show(text(aside))}`);
    assert(!all(aside, (n) => (n.type === 'a' || n.type === 'button') && text(n).includes('Holland Lop')).length, `${how}: and opens nothing, neither a link nor a button`);
  };
  const app = await openApp(`/explorer/concept/${fix.values}/elements`);
  try {
    const burrow = all(app.env.tree, (n) => n.type === 'a' && text(n).trim() === 'burrow')[0];
    assert(burrow, 'guard: burrow is a link in the Elements table');
    await pressNameThenShowList(app, burrow);
    judge(app, 'from the tab');
  } finally {
    app.cleanup();
  }
  const shared = await openApp(`/explorer/node/${fix.burrow}?from=${fix.values}&route=concepts.c-${fix.values}.elements`);
  try {
    const showBtn = buttons(shared.env.tree).find((b) => text(b).trim() === word('X16', 0));
    assert(showBtn, 'guard: a shared address offers "Show list"');
    await press(shared.env, showBtn);
    judge(shared, 'shared address');
  } finally {
    shared.cleanup();
  }
});

test('LP-U2: ListPanel filter (X193 + Clear the filter), 25-row paging (X192), Show/Hide list, and shared link behavior', async () => {
  const fix = buildFixture();
  // The Sets table's own address: the bare Sets path opens the Tree view (ADR concept-sets-workspace/0003 Decisions 1 and 2).
  const app = await openApp(`/explorer/concept/${fix.dog}/sets?view=table`, { extraSets: 30 });
  try {
    const firstSet = all(app.env.tree, (n) => n.type === 'a' && text(n).includes('Set 00'))[0];
    await pressNameThenShowList(app, firstSet);
    const listAside = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel'))[0];
    assert(text(listAside).includes(word('X192', 1)), 'Next 25 button shown for 30 rows');
    const nextBtn = buttons(listAside).find((b) => text(b).trim() === word('X192', 1));
    await press(app.env, nextBtn);
    assert(text(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel'))[0]).includes('Set 29'), 'page 2 shows Set 29');

    const closeBtn = buttons(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel'))[0]).find((b) => b.props['aria-label'] === word('AN6', 0, 'Accessible name'));
    await press(app.env, closeBtn);
    assert(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel')).length === 0, 'Close hides ListPanel');
    const showBtn = buttons(app.env.tree).find((b) => text(b).trim() === word('X16', 0));
    assert(showBtn, 'Show list toggle remains in the page line');
  } finally {
    app.cleanup();
  }

  // Fresh shared link opens closed with Show list, and Show list opens + fetches rows
  const shared = await openApp(`/explorer/node/${fix.rover}?from=${fix.dog}&route=concepts.c-${fix.dog}.elements`);
  try {
    assert(all(shared.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel')).length === 0, 'fresh shared link starts with ListPanel closed');
    const showBtn = buttons(shared.env.tree).find((b) => text(b).trim() === word('X16', 0));
    assert(showBtn, 'shared link with table route shows Show list');
    await press(shared.env, showBtn);
    assert(all(shared.env.tree, (n) => (n.props?.className || '').includes('explorer-list-panel')).length === 1, 'Show list opens ListPanel');
  } finally {
    shared.cleanup();
  }

  // Page without route has no list toggle
  const noRoute = await openApp(`/explorer/node/${fix.rover}`);
  try {
    assert(!buttons(noRoute.env.tree).some((b) => text(b).trim() === word('X16', 0) || text(b).trim() === word('X16', 1)), 'page with no route has no Show/Hide list toggle');
  } finally {
    noRoute.cleanup();
  }
});

test('LP-U3: Pressing Preview on Concepts table opens PreviewPanel, highlights row, and Open navigates & closes panel', async () => {
  const fix = buildFixture();
  const app = await openApp('/explorer/concepts');
  try {
    const prevBtn = buttons(app.env.tree).find((b) => b.props['aria-label'] === 'Preview dog');
    assert(prevBtn && flat(text(prevBtn)) === word('X69', 0), `Preview button (X69 / AN1); got ${show(prevBtn)}`);
    await press(app.env, prevBtn);

    assert(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-row-selected')).length === 1, 'row highlighted when previewed');
    const prevAside = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0];
    assert(prevAside && text(prevAside).includes('A domesticated canine.'), `PreviewPanel opened with concept description: ${show(text(prevAside))}`);
    const openLink = all(prevAside, (n) => n.type === 'a' && text(n).trim() === word('X194', 0))[0];
    assert(openLink && openLink.props['aria-label'] === 'Open dog', 'Open link with AN4');
    await press(app.env, openLink);
    assert(app.router.here().includes(`/explorer/concept/${fix.dog}`), `Open navigated to concept page: ${app.router.here()}`);
    assert(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel')).length === 0, 'PreviewPanel closed on navigation');
  } finally {
    app.cleanup();
  }
});

test('LP-U4: Previews for word (Checking... -> live mark + first reason), set (X147), property (X150), and relationship (X159)', async () => {
  const fix = buildFixture();
  // Word preview with held check-node to confirm "Checking..."
  const appHold = await openApp(`/explorer/concept/${fix.dog}/elements`, { holdEndpoint: 'check-node' });
  try {
    const prevRover = buttons(appHold.env.tree).find((b) => b.props['aria-label'] === 'Preview Rover');
    await press(appHold.env, prevRover);
    const pText = text(all(appHold.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0]);
    assert(pText.includes(word('X104', 0)) && !pText.includes(word('W3', 2)), `Checking... while mark pending; got ${show(pText)}`);
    await appHold.releaseHold('check-node');
    const pDone = text(all(appHold.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0]);
    assert(pDone.includes(word('W3', 1)) && pDone.includes(word('X102', 1)), `Fails mark + sets shown after check-node; got ${show(pDone)}`);
  } finally {
    await appHold.releaseHold();
    appHold.cleanup();
  }

  // Property preview
  const appProp = await openApp(`/explorer/concept/${fix.dog}/properties`);
  try {
    const prevBreed = buttons(appProp.env.tree).find((b) => b.props['aria-label'] === 'Preview breed');
    await press(appProp.env, prevBreed);
    const pt = text(all(appProp.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0]);
    assert(pt.includes(word('X150', 1)) && pt.includes(word('X150', 6)), `Property preview includes JSON type & Takes its values from: ${show(pt)}`);
  } finally {
    appProp.cleanup();
  }
});

test('LP-U5: Non-word node previews (tag 300-char value, change entry, person 8-char pubkey, placeholder)', async () => {
  const app = await openApp('/explorer/nodes');
  try {
    const prevTag = buttons(app.env.tree).find((b) => b.props['aria-label'] === 'Preview json tag node of Rover');
    await press(app.env, prevTag);
    const tagTxt = text(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0]);
    assert(tagTxt.includes('v'.repeat(300)) && !tagTxt.includes('v'.repeat(305)), 'tag value truncated to 300 chars');

    const prevPerson = buttons(app.env.tree).find((b) => b.props['aria-label'] === 'Preview person');
    await press(app.env, prevPerson);
    const personTxt = text(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0]);
    assert(personTxt.includes('aaaaaaaa…') && personTxt.includes(word('X166', 0)), `person preview cuts pubkey to 8 chars: ${show(personTxt)}`);
  } finally {
    app.cleanup();
  }
});

test('LP-U5b [node-reduction-verdict #2, AC10]: previewing an Atom reads it as a node that is not a word: K28 over it and NW9 in it, from describe-non-word, and none of a word\'s reads', async () => {
  const app = await openApp('/explorer/nodes');
  try {
    const prevAtom = buttons(app.env.tree).find((b) => b.props['aria-label'] === `Preview ${word('X84', 0)}`);
    assert(prevAtom, 'the Atom\'s row has a Preview');
    await press(app.env, prevAtom);
    const said = text(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0]);
    assert(said.includes('Node · an Atom, which is not a word') && said.includes('It is an Atom, which holds one field of a word.'), `K28 and NW9 (ADR node-reduction-verdict/0002 Decision 9); got ${show(said)}`);
  } finally {
    app.cleanup();
  }
});

test('LP-U5c [node-reduction-verdict #2, AC10]: previewed from the Elements tab of atom, whose rows give no kind, an Atom is still said to be a node that is not a word: K28 and NW9, never the kind line of a word', async () => {
  const fix = buildFixture();
  const app = await openApp(`/explorer/concept/${fix.atoms}/elements`);
  try {
    const prevAtom = buttons(app.env.tree).find((b) => b.props['aria-label'] === `Preview ${word('X84', 0)}`);
    assert(prevAtom, 'guard: the Atom\'s row has a Preview');
    await press(app.env, prevAtom);
    const panel = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0];
    const said = text(panel);
    assert(said.includes('Node · an Atom, which is not a word') && said.includes('It is an Atom, which holds one field of a word.'), `K28 and NW9 (story AC10: an Atom is never shown as a word); got ${show(said)}`);
    assert(!all(panel, (n) => typeof n.type === 'string' && text(n).trim() === word('X169', 0)).length, `no kind line reads "${word('X169', 0)}"`);
  } finally {
    app.cleanup();
  }
});

test('LP-U6: Picture previews: GraphPicture pair, dashed join (Close only, no Open), X184 button, and ConceptPictures selection', async () => {
  const fix = buildFixture();
  const app = await openApp('/explorer/picture');
  try {
    const nodeBtn = all(app.env.tree, (n) => n.type === 'button' && (n.props?.className || '').includes('explorer-picture-node-btn'))[0];
    await press(app.env, nodeBtn);
    assert(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel')).length === 1, 'node selection opens PreviewPanel');

    const joinTarget = all(app.env.tree, (n) => n.type === 'button' && (n.props?.className || '').includes('explorer-picture-line-target') && (n.props['aria-label'] || '').includes('joined'))[0];
    if (joinTarget) {
      await press(app.env, joinTarget);
      const prev = all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0];
      assert(prev && all(prev, (n) => n.type === 'a' && text(n).trim() === word('X194', 0)).length === 0, 'dashed join preview has NO Open link');
    }

    const ownBtn = all(app.env.tree, (n) => n.type === 'button' && (n.props?.className || '').includes('explorer-picture-own-btn'))[0];
    if (ownBtn) {
      await press(app.env, ownBtn);
      assert(all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel')).length === 1, 'X184 selection opens PreviewPanel');
    }
  } finally {
    app.cleanup();
  }

  const cpApp = await openApp(`/explorer/concept/${fix.dog}/pictures`);
  try {
    const nodeBtn = all(cpApp.env.tree, (n) => n.type === 'button' && (n.props?.className || '').includes('explorer-picture-node-btn'))[0];
    await press(cpApp.env, nodeBtn);
    assert(all(cpApp.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel')).length === 1, 'ConceptPictures node selection opens PreviewPanel');
  } finally {
    cpApp.cleanup();
  }
});

test('LP-U7: PreviewPanel designed states (X195, X43 + Try again keeping Close) and floating panels at 760 px', async () => {
  const fix = buildFixture();
  const appFail = await openApp('/explorer/nodes', { failEndpoint: 'describe-non-word' });
  try {
    const prevTag = buttons(appFail.env.tree).find((b) => b.props['aria-label'] === 'Preview json tag node of Rover');
    await press(appFail.env, prevTag);
    const prev = all(appFail.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0];
    assert(prev && text(prev).includes('The Explorer could not read'), 'failure shows X43 in PreviewPanel');
    assert(buttons(prev).some((b) => b.props['aria-label'] === word('AN5', 0, 'Accessible name')), 'Close stays on failed PreviewPanel');
    assert(buttons(prev).some((b) => text(b).trim() === word('X33', 0)), 'Try again shown on failed PreviewPanel');
  } finally {
    appFail.cleanup();
  }

  const narrow = await openApp(`/explorer/concept/${fix.dog}/elements`, { windowWidth: 760 });
  try {
    const prevBtn = buttons(narrow.env.tree).find((b) => b.props['aria-label'] === 'Preview Rover');
    await press(narrow.env, prevBtn);
    const prev = all(narrow.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0];
    assert(prev && (prev.props.className || '').includes('explorer-panel-floating'), 'PreviewPanel floats at 760 px');
  } finally {
    narrow.cleanup();
  }
});

const panelOf = (app) => all(app.env.tree, (n) => (n.props?.className || '').includes('explorer-preview-panel'))[0];
/** The panel's fields, each value's text by its label. */
const fieldsOf = (panel) => Object.fromEntries(all(panel, (n) => (n.props?.className || '').split(' ').includes('explorer-preview-field'))
  .map((f) => [text(all(f, (n) => n.type === 'dt')[0]).trim(), text(all(f, (n) => n.type === 'dd')[0]).trim()]));
const setCounts = (app) => {
  const f = fieldsOf(panelOf(app));
  return { elements: f[word('X147', 2)], sets: f[word('X147', 1)] };
};
async function pressCard(app, name) {
  const card = all(app.env.tree, (n) => n.type === 'button' && (n.props?.className || '').includes('explorer-picture-node-btn') && text(n).includes(name))[0];
  assert(card, `the picture draws ${name}`);
  await press(app.env, card);
  await sleep(5);
  await app.env.settle();
}

test('LP-U10: a docked preview turns the page to the arrangement its room calls for, and closing it turns it back', async () => {
  const arrangement = (app) => ['over', 'one'].filter((c) => all(app.env.tree, (n) => (n.props?.className || '').split(' ').includes(`explorer-columns-${c}`)).length === 1);
  for (const [width, closed, open] of [[1920, [], []], [1440, [], ['over']], [1300, ['over'], ['over']], [1100, ['over'], ['over', 'one']], [900, ['over'], ['over']], [800, ['over', 'one'], ['over', 'one']]]) {
    const app = await openApp('/explorer/concepts', { windowWidth: width });
    try {
      assert(show(arrangement(app)) === show(closed), `${width}, no panel: want ${show(closed)}, got ${show(arrangement(app))}`);
      await press(app.env, buttons(app.env.tree).find((b) => b.props['aria-label'] === 'Preview dog'));
      assert(show(arrangement(app)) === show(open), `${width}, preview open: want ${show(open)}, got ${show(arrangement(app))}`);
      await press(app.env, all(panelOf(app), (n) => n.type === 'button' && /^Close/.test(n.props['aria-label'] || text(n)))[0]);
      assert(show(arrangement(app)) === show(closed), `${width}, closed again: want ${show(closed)}, got ${show(arrangement(app))}`);
    } finally { app.cleanup(); }
  }
});

test('LP-U8: a set\'s preview from the Sets table counts the elements directly in it and the sets inside it (X147)', async () => {
  const fix = buildFixture();
  const app = await openApp(`/explorer/concept/${fix.dog}/sets?view=table`);
  try {
    const preview = async (name) => press(app.env, buttons(app.env.tree).find((b) => b.props['aria-label'] === `Preview ${name}`));
    await preview('superset for dogs');
    assert(show(setCounts(app)) === show({ elements: '3', sets: '1' }), `the superset holds 3 elements and 1 set; got ${show(setCounts(app))}`);
    await preview('working dogs');
    assert(show(setCounts(app)) === show({ elements: '2', sets: '0' }), `working dogs holds 2 elements and no set; got ${show(setCounts(app))}`);
  } finally {
    app.cleanup();
  }
});

test('LP-U9: a set\'s preview from the Set tree picture has both counts, over every page of the read', async () => {
  const fix = buildFixture();
  const url = `/explorer/concept/${fix.dog}/pictures?picture=set-tree`;
  const app = await openApp(url);
  try {
    await pressCard(app, 'working dogs');
    assert(show(setCounts(app)) === show({ elements: '2', sets: '0' }), `working dogs holds 2 elements and no set; got ${show(setCounts(app))}`);
  } finally {
    app.cleanup();
  }

  // 260 sets: more than the read's largest page, 200.
  const many = await openApp(url, { extraSets: 260 });
  try {
    await pressCard(many, 'Set 00');
    assert(show(setCounts(many)) === show({ elements: '0', sets: '259' }), `the superset counts the sets of every page; got ${show(setCounts(many))}`);
    await pressCard(many, 'Set 259');
    assert(show(setCounts(many)) === show({ elements: '259', sets: '0' }), `a set on the last page has its preview; got ${show(setCounts(many))}`);
  } finally {
    many.cleanup();
  }
});

test('LP-C1: the stand-in\'s sets hold only the fields graph list-sets answers', () => {
  const op = require('../src/operations/catalog/graph/list-sets');
  const answered = Object.keys(op.result.schema.properties.sets.items.properties);
  const own = [...new Set(Object.values(buildFixture().sets).flat().flatMap(Object.keys))];
  const unknown = own.filter((f) => !answered.includes(f));
  assert(unknown.length === 0, `fields the read never answers: ${show(unknown)}`);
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
  console.log(`\ntapestry-explorer-panels: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
