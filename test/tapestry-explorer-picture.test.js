'use strict';
/**
 * tapestry-explorer-search-tapestries #3: the whole graph's Picture page, rendered in Node through
 * test/helpers/jsxRender.js. The third tab "Picture" across Whole graph pages, its address and history, reading-size
 * layout, pairs and lone headers, internal and selected-concept lines, relationship-type choices, own-concept button
 * X184, filtering by name in place, fixed DOM/Tab order, "Fit all", zoom, drag pan, focused-only wheel zoom, foot, and
 * reading, failed, empty and 401/403 states.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0001-the-picture-of-a-graph.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.test-plan.md (PP1 to PP8)
 *
 * Stack-free. Every expected string is parsed at run time from product-team/guides/tapestry-explorer-design-words.md.
 *
 *   PP1  "Tabs of Whole graph" (L4) holds "Concepts", "Nodes", "Picture", "Health Audit" (X172) on the first three pages; /explorer/picture
 *        marks "Picture" aria-current="page", pushes history on tab switches, shows K1 head and Picture card with X185,
 *        and sends GET /api/tapestry/graph/picture?pov=everyone
 *   PP1a the fourth tab, "Health Audit" (X172), opens /explorer/health-audit on its sub-tab "Overview": the tab current,
 *        K1's head, and a card whose row "Tabs of Health Audit" (L4) holds "Overview", "Node Status", "JSON Schemas and
 *        Property Trees" and "Node Reduction" (HA2); each sub-tab opens its own address with "Health Audit" still
 *        current, and shows its name and no placeholder; "Node Status" (graph-health-overview #2) and "Node Reduction"
 *        (graph-node-reduction #1) each send one GET of graph list-node-status, and so does "Overview" (story #3);
 *        "Overview" (graph-health-overview #1) and "JSON Schemas and Property Trees" (graph-health-audit #1) each send
 *        one GET of graph check-json-schemas; the Overview shows its checks and the stats HA7, no longer HA3 to HA6
 *   PP1c with a tapestry in view, the four sub-tabs keep their placeholders and read nothing; for the whole graph, a 401 or a 403
 *        of each one's read goes to the page's gate
 *   PP1b the Health Audit's addresses, healthAuditPath and pageOf, for each sub-tab, with and without ?graph=
 *   PP2  reading-size view: focusable scroll region named "Picture of the whole graph" (L8), pairs and lone headers in
 *        answer order, 70-character name cut, internal IS_THE_CONCEPT_FOR lines/labels/targets (RT5), X184 own-concept
 *        button (L24), and fixed DOM order (lines, node cards, line labels, own-concept buttons, line targets)
 *   PP3  selection and X186 relationship-type choices: opening pressed states (IS_THE_CONCEPT_FOR and IS_A_SUPERSET_OF
 *        on, HAS_ELEMENT off) and zero inter-pair lines; pressing either card of a pair selects both cards and draws
 *        that concept's solid and dashed lines (suppressing dashed where solid draws); toggling X186 updates lines;
 *        pressing X184 selects the pair and marks X184 pressed; pressing a line target selects that line (3 px class)
 *   PP4  name filter (X79[0]): typing mutes non-matching pairs in place without changing card coordinates
 *   PP5  foot order: two-line X182 legend, X180 controls, L9 + X186 choices, X181 instructions, and X188 with "Open
 *        Concepts" navigating to /explorer/concepts
 *   PP6  "Fit all": switches to L11 SVG plot, paired vs lone marks, default/matched/selected looks, 24 px selected
 *        concept name band, and "Reading size" returns
 *   PP7  zoom buttons ("Zoom in", "Zoom out" and bounds), pointer-drag pan on scroll box, and wheel zoom active only
 *        when focus sits inside the scroll region
 *   PP8  designed states (B34): reading state (X189 in role="status" over three still aria-hidden bars), failed read
 *        (X45 in role="alert" with "Open Concepts" and secondary "Try again"), empty graph (L16 with "this graph" and
 *        "Open Concepts"), and 401/403 handed to onReadStatus
 *
 * EXPECTED NOW (pre-implementation): PP1 to PP8 FAIL because PicturePage.jsx, GraphPicture.jsx, PictureCard.jsx,
 * PictureCanvas.jsx, FitAllPlot.jsx, PictureFoot.jsx and src/lib/explorerPicture.js do not exist yet, and
 * explorerRoutes.jsx holds no `picture` route.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-search-tapestries/0001';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const ELLIPSIS = String.fromCharCode(0x2026);

const CONCEPTS = '/explorer/concepts';
const NODES = '/explorer/nodes';
const PICTURE = '/explorer/picture';
const HEALTH_AUDIT = '/explorer/health-audit';
const NODE_STATUS = '/explorer/health-audit/node-status';
const JSON_SCHEMAS = '/explorer/health-audit/json-schemas';
const NODE_REDUCTION = '/explorer/health-audit/node-reduction';

const PIECES = [
  ['src/lib/explorerPicture.js', path.join(ROOT, 'src/lib/explorerPicture.js')],
  ['ui/src/pages/explorer/PicturePage.jsx', path.join(EXPLORER, 'PicturePage.jsx')],
  ['ui/src/pages/explorer/GraphPicture.jsx', path.join(EXPLORER, 'GraphPicture.jsx')],
  ['ui/src/pages/explorer/PictureCard.jsx', path.join(EXPLORER, 'PictureCard.jsx')],
  ['ui/src/pages/explorer/PictureCanvas.jsx', path.join(EXPLORER, 'PictureCanvas.jsx')],
  ['ui/src/pages/explorer/FitAllPlot.jsx', path.join(EXPLORER, 'FitAllPlot.jsx')],
  ['ui/src/pages/explorer/PictureFoot.jsx', path.join(EXPLORER, 'PictureFoot.jsx')],
];

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── words file, parsed at run time ───────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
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
  const q = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `words file row ${id} holds no quoted string in "${column}"`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  wCache = {
    K1kind: words('K1', 'Kind line')[0].replace(/\*\*/g, ''),
    K1title: words('K1', 'Title')[0],
    L4: words('L4', 'Accessible name')[0],
    L8: words('L8', 'Accessible name')[0],
    L9: words('L9')[0],
    L10: words('L10', 'Accessible name')[0],
    L11: words('L11', 'Accessible name')[0],
    L16: words('L16'),
    L24: words('L24', 'Accessible name')[0],
    RT3: words('RT3', 'Sentence')[0],
    RT4: words('RT4', 'Sentence')[0],
    RT5: words('RT5', 'Sentence')[0],
    X33: words('X33')[0],
    X45: words('X45'),
    X79: words('X79'),
    X84: words('X84')[0],
    X172: words('X172'),
    X180: words('X180'),
    X181: words('X181')[0],
    X182: words('X182')[0],
    X183: words('X183'),
    X184: words('X184'),
    X185: words('X185')[0],
    HA1: words('HA1')[0],
    HA2: words('HA2'),
    HA3: words('HA3')[0], HA4: words('HA4'), HA5: words('HA5')[0], HA6: words('HA6')[0], HA7: words('HA7'), HA8: words('HA8')[0], HA9: words('HA9')[0], HA10: words('HA10')[0],
    X186: words('X186'),
    X188: words('X188')[0],
    X189: words('X189')[0],
    theWholeGraph: words('X189', 'Fill slots')[0],
    graph: words('L16', 'Fill slots')[0],
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);

// ── fixture picture answer ───────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const LONG_NAME = `${'long concept name '.repeat(4)}extra7890`; // 77 chars > 70
const mkNode = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });

function fixturePicture() {
  const pairs = [
    { concept: mkNode('c-ch', 'concept header'), superset: mkNode('s-ch', 'superset for the concept of concept headers'), ownProperties: [] },
    { concept: mkNode('c-dog', 'dog'), superset: mkNode('s-dog', 'superset for the concept of dogs'), ownProperties: [] },
    { concept: mkNode('c-breed', 'dog breed'), superset: mkNode('s-breed', 'superset for the concept of dog breeds'), ownProperties: [] },
    {
      concept: mkNode('c-bot', 'grok bot'),
      superset: mkNode('s-bot', 'superset for the concept of grok bots'),
      ownProperties: [{ tapestryKey: 'p-reports', name: 'reportsTo', superset: 's-bot' }],
    },
    { concept: mkNode('c-kennel', 'kennel club'), superset: null, ownProperties: [] },
    { concept: mkNode('c-long', LONG_NAME), superset: mkNode('s-long', 'superset for long concept'), ownProperties: [] },
    { concept: mkNode('c-word', 'word'), superset: mkNode('s-word', 'superset for the concept of words'), ownProperties: [] },
  ];
  const relationships = [
    { type: 'HAS_ELEMENT', from: 's-ch', to: 'c-ch', fromConcept: 'c-ch', toConcept: 'c-ch' },
    { type: 'HAS_ELEMENT', from: 's-ch', to: 'c-dog', fromConcept: 'c-ch', toConcept: 'c-dog' },
    { type: 'IS_A_SUPERSET_OF', from: 's-word', to: 's-dog', fromConcept: 'c-word', toConcept: 'c-dog' },
    ...pairs.filter((p) => p.superset).map((p) => ({
      type: 'IS_THE_CONCEPT_FOR',
      from: p.concept.tapestryKey,
      to: p.superset.tapestryKey,
      fromConcept: p.concept.tapestryKey,
      toConcept: p.concept.tapestryKey,
    })),
  ];
  const joins = [
    {
      concepts: ['c-dog', 'c-breed'],
      items: [{
        kind: 'schema',
        type: 'ENUMERATES',
        from: { tapestryKey: 's-breed', name: 'superset for the concept of dog breeds' },
        to: { tapestryKey: 'js-dog', name: 'JSON schema for the concept of dogs' },
        fromConcept: 'c-breed',
        toConcept: 'c-dog',
      }],
    },
    {
      concepts: ['c-dog', 'c-word'],
      items: [{
        kind: 'set',
        type: 'IS_A_SUPERSET_OF',
        from: { tapestryKey: 'set-words', name: 'inner words' },
        to: { tapestryKey: 'set-dogs', name: 'working dogs' },
        fromConcept: 'c-word',
        toConcept: 'c-dog',
      }],
    },
    {
      concepts: ['c-bot', 'c-dog'],
      items: [{
        kind: 'property',
        type: 'ENUMERATES',
        from: { tapestryKey: 's-dog', name: 'superset for the concept of dogs' },
        to: { tapestryKey: 'p-pet', name: 'mascot' },
        fromConcept: 'c-dog',
        toConcept: 'c-bot',
      }],
    },
  ];
  return { pov: POV, kept: pairs.length, leftOut: 0, pairs, relationships, joins };
}

const ok = (data) => ({ __status: 200, body: { success: true, data } });
const emptyPicture = () => ok({ pov: POV, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

function kindOf(op) {
  return { picture: 'picture', 'list-concepts': 'concepts', 'list-nodes': 'nodes', 'list-labels': 'labels', 'check-json-schemas': 'schemas', 'list-node-status': 'status', 'check-validation': 'validation', 'check-reduction-states': 'reduction', 'describe-tapestry': 'tapestry', 'list-graphs': 'graphs' }[op] || null;
}
function defaultAnswer(call) {
  if (call.kind === 'picture') return ok(fixturePicture());
  if (call.kind === 'concepts') return ok({ pov: POV, kept: 0, leftOut: 0, counted: false, concepts: [], cursor: null });
  if (call.kind === 'nodes') return ok({ pov: POV, wordKey: 'tk-word', total: 0, matched: 0, offset: 0, nodes: [], bound: 50000, held: 0, listed: true });
  if (call.kind === 'tapestry') return ok({ pov: POV, tapestry: { tapestryKey: call.query.get('tapestry'), name: 'garden', description: '' }, nodes: [], concepts: [] });
  if (call.kind === 'graphs') return ok({ pov: POV, counts: { tapestry: 0, brain: 0, conceptGraph: 0, other: 0 }, tapestries: [] });
  if (call.kind === 'schemas') return ok({ pov: POV, total: 0, concepts: [], cursor: null });
  if (call.kind === 'status') return ok({ pov: POV, total: 0, words: 0, reduced: 0, orphans: { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 }, keys: { outcome: 'passes', missing: 0, shared: 0, sharers: 0 }, listed: true, concepts: [], rows: [] });
  if (call.kind === 'labels') return ok({ pov: POV, labels: [], bound: 50000, stored: false });
  return R500;
}

function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
function seq(x) {
  const items = Array.isArray(x) ? x.slice() : [x];
  return (call) => {
    const item = items.length > 1 ? items.shift() : items[0];
    return typeof item === 'function' ? item(call) : item;
  };
}

function makeFetch(answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && kindOf(op);
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(call);
    const s = a && a.__status !== undefined ? a : { __status: 200, body: a };
    const response = {
      ok: s.__status >= 200 && s.__status < 300,
      status: s.__status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => JSON.parse(JSON.stringify(s.body)),
      text: async () => JSON.stringify(s.body),
    };
    response.clone = () => response;
    return response;
  }
  return { fetch, calls, unknown };
}

// ── stand-in router (same contract as test/tapestry-explorer-nodes.test.js) ──────────────────────────────────────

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
  const r = { entries: [{ path: start, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: no earlier history entry'); r.at -= 1; tell(); };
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
  const goLink = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = goLink(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = goLink(href, props.replace);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace }); }, [target]);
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
          r.writes.push({ pathname: r.location().pathname, search: qs, options: options === undefined ? null : options });
          r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, options || {});
        };
      }
      return [new URLSearchParams(r.location().search), ref.setSearch];
    },
    useNavigate: () => {
      const c = useRoute();
      const base = c.matches[c.depth].pathnameBase;
      if (!navigators.has(base)) navigators.set(base, (to, opts = {}) => (typeof to === 'number' ? (to === -1 ? r.back() : assert(false, `navigate(${to})`)) : r.go(resolveTo(to, c), opts)));
      return navigators.get(base);
    },
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) { ref.unmatched.push(r.location().pathname); return null; }
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}

function attachRefs(tree, domMap) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    let dom = domMap.get(x);
    if (!dom) {
      dom = {
        scrollLeft: 0,
        scrollTop: 0,
        scrollWidth: 1944,
        scrollHeight: 2000,
        clientWidth: 1000,
        clientHeight: 640,
        style: {},
        dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        focus() {}, blur() {}, setPointerCapture() {}, releasePointerCapture() {},
        addEventListener() {}, removeEventListener() {},
        contains(other) { return other === dom || Boolean(other && other.__parentDom === dom); },
        getBoundingClientRect: () => ({ top: 0, left: 0, right: 1000, bottom: 640, width: 1000, height: 640 }),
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
function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  doc.activeElement = doc.body;
  const win = {
    document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: PICTURE, search: '', hash: '', href: `https://${HOST}${PICTURE}` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}
function stubMap(h, ref) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  const router = routerModule(h, ref);
  ref.RouterRoot = router.RouterRoot;
  ref.routerModule = router.module;
  return {
    'react-router-dom': router.module,
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}

async function open(o = {}) {
  const gone = PIECES.filter(([, abs]) => !fs.existsSync(abs)).map(([rel]) => rel);
  assert(gone.length === 0, `the Picture page needs ${gone.join(', ')}, which do not exist yet (${ADR} Decision 4 and Implementation notes)`);
  const domMap = new WeakMap();
  const p = { status: [], router: makeRouter(o.at || PICTURE), handlerErrors: [], domMap };
  p.f = makeFetch(o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.doc = doc;
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(tree, domMap); } });
    ref.React = p.env.React;
    const mod = p.env.load(ROUTES);
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    p.routes = routes;
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); } };
    // With `graph`, the tapestry the address names is in view, as in ExplorerPage.
    const Graph = o.graph ? p.env.load(path.join(EXPLORER, 'GraphContext.jsx')).GraphProvider : null;
    // The bar's second row holds the graph's tabs (ADR tapestry-explorer-finish/0007 Decision 1).
    const Tabs = p.env.load(path.join(EXPLORER, 'GraphTabs.jsx')).default;
    const page = () => h('div', null, h(Tabs), h(Outlet, { context }));
    function ExplorerShell() { return Graph ? h(Graph, { onReadStatus: context.onReadStatus }, page()) : page(); }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function calm(p) {
  await p.env.settle();
  await sleep(2);
  await p.env.settle();
}
async function withPicture(o, where, body) {
  const p = await open(o);
  try {
    if ((o.at || PICTURE) === PICTURE) {
      assert(p.router.location().pathname === PICTURE, `${where}: ${PICTURE} opens PicturePage and stays there; went to ${p.router.location().pathname}`);
    }
    await body(p);
    assert(p.env.errors.length === 0, `${where}: render raised error ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `${where}: unknown fetch ${show(p.f.unknown)}`);
    assert(p.ref.unmatched.length === 0, `${where}: unmatched route ${show(p.ref.unmatched)}`);
    assert(p.handlerErrors.length === 0, `${where}: handler error ${show(p.handlerErrors.map((e) => firstLine(e && e.message)))}`);
  } finally { p.restore(); }
}

// ── tree readers ─────────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const isNav = (x) => x.type === 'nav' || x.props.role === 'navigation';
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
const hasText = (scope, s) => visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0;
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s) || null;
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s) || null;
const pressed = (b) => Boolean(b) && String(b.props['aria-pressed']) === 'true';
const isOff = (b) => Boolean(b) && (b.props.disabled === true || String(b.props['aria-disabled']) === 'true');

function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function go(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) go(c); })(tree);
  return at;
}
function graphTabs(tree) {
  const w = W();
  return visibleAll(tree, isNav).find((x) => linksIn(x).some((a) => w.X172.includes(flat(vtext(a))))) || null;
}
const tabState = (nav) => linksIn(nav).map((a) => [flat(vtext(a)), a.props.href, a.props['aria-current'] || null]);
function inputLabelled(tree, labelText) {
  const inputs = visibleAll(tree, (x) => x.type === 'input');
  const labels = visibleAll(tree, (x) => x.type === 'label');
  for (const input of inputs) {
    const id = input.props.id;
    const byFor = labels.find((l) => id && (l.props.htmlFor === id || l.props.for === id));
    const around = labels.find((l) => contains(l, input));
    for (const l of [byFor, around]) if (l && flat(vtext(l, (x) => x.type === 'input')) === labelText) return input;
  }
  return null;
}
function hiddenBars(scope) {
  const out = [];
  (function go(x, hidden) {
    if (!x || typeof x === 'string') return;
    const h = hidden || isHidden(x);
    const kids = x.children || [];
    if (h && !kids.some((c) => typeof c !== 'string' || c.trim()) && !['br', 'img', 'input', 'svg', 'line', 'path', 'rect', 'g'].includes(x.type)) out.push(x);
    kids.forEach((c) => go(c, h));
  })(scope, false);
  return out;
}

async function press(p, node, what) {
  assert(node, `${what}: not found on page`);
  assert(typeof node.props.onClick === 'function', `${what}: has no onClick`);
  const e = { defaultPrevented: false, button: 0, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await node.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'filter input takes onChange');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}

// ── PP1 to PP8 ───────────────────────────────────────────────────────────────────────────────────────────────────

test('PP1: "Tabs of Whole graph" (L4) renders "Concepts", "Nodes", "Picture", "Health Audit" (X172) on the first three pages; /explorer/picture marks "Picture" current, pushes history on tab switches, renders K1 and the Picture card head with X185, and fetches GET /api/tapestry/graph/picture?pov=everyone', async () => {
  const w = W();
  await withPicture({}, 'PP1', async (p) => {
    const tree = p.env.tree;
    assert(p.routes.some((r) => r.path === 'picture'), 'explorerRoutes.jsx holds { path: "picture" }');
    assert(hasText(tree, w.K1kind) && show(h1s(tree)) === show([w.X172[2]]), `K1 kind line and h1 "${w.X172[2]}" show`);
    const nav = graphTabs(tree);
    const navName = fill(w.L4, { name: w.K1title });
    assert(nav && nav.props['aria-label'] === navName, `nav carries aria-label "${navName}"`);
    const wantPic = [[w.X172[0], CONCEPTS, null], [w.X172[1], NODES, null], [w.X172[2], PICTURE, 'page'], [w.X172[3], HEALTH_AUDIT, null]];
    assert(show(tabState(nav)) === show(wantPic), `Picture tab is aria-current="page"; got ${show(tabState(nav))}`);
    assert(hasText(tree, w.X172[2]) && hasText(tree, w.X185), `Picture card shows title "${w.X172[2]}" and X185 "${w.X185}"`);

    const picCalls = p.f.calls.filter((c) => c.kind === 'picture');
    assert(picCalls.length === 1 && picCalls[0].method === 'GET' && picCalls[0].query.get('pov') === 'everyone',
      `fetches GET /api/tapestry/graph/picture?pov=everyone once; got ${show(picCalls.map((c) => `${c.method} ${c.url}`))}`);

    // Switch to Concepts, then Nodes, then Picture, then Back
    const before = p.router.navs.length;
    await press(p, linkNamed(nav, w.X172[0]), 'Concepts tab');
    assert(p.router.location().pathname === CONCEPTS && p.router.navs.slice(before).some((n) => n.to === CONCEPTS && !n.replace),
      'pressing Concepts pushes browser history');
    const navOnConcepts = graphTabs(p.env.tree);
    assert(show(tabState(navOnConcepts)) === show([[w.X172[0], CONCEPTS, 'page'], [w.X172[1], NODES, null], [w.X172[2], PICTURE, null], [w.X172[3], HEALTH_AUDIT, null]]),
      'Concepts page draws all four tabs with Concepts current');

    await press(p, linkNamed(navOnConcepts, w.X172[1]), 'Nodes tab');
    const navOnNodes = graphTabs(p.env.tree);
    assert(p.router.location().pathname === NODES && show(tabState(navOnNodes)) === show([[w.X172[0], CONCEPTS, null], [w.X172[1], NODES, 'page'], [w.X172[2], PICTURE, null], [w.X172[3], HEALTH_AUDIT, null]]),
      'Nodes page draws all four tabs with Nodes current');

    await press(p, linkNamed(navOnNodes, w.X172[2]), 'Picture tab');
    assert(p.router.location().pathname === PICTURE && show(tabState(graphTabs(p.env.tree))) === show(wantPic),
      'pressing Picture opens /explorer/picture with Picture current');
    p.router.back();
    await calm(p);
    assert(p.router.location().pathname === NODES, 'Back returns to /explorer/nodes');
  });
});

test('PP1a: the "Health Audit" tab (X172) opens /explorer/health-audit on "Overview" (HA2) with the tab current and K1\'s head; "Node Status", "JSON Schemas and Property Trees" and "Node Reduction" open their own addresses with "Health Audit" still current, each card showing its name, and HA1 on none; all four are built: "Overview" (graph-health-overview #1) and "JSON Schemas and Property Trees" (graph-health-audit #1) each send one GET of graph check-json-schemas, and "Node Status" (graph-health-overview #2) and "Node Reduction" (graph-node-reduction #1) one of graph list-node-status, which the Overview sends too (graph-health-overview #3); Back steps through them to /explorer/picture', async () => {
  const w = W();
  const subName = fill(w.L4, { name: w.X172[3] });
  const subTabs = (tree) => visibleAll(tree, isNav).find((x) => x.props['aria-label'] === subName) || null;
  const graphWant = (current) => [[w.X172[0], CONCEPTS, null], [w.X172[1], NODES, null], [w.X172[2], PICTURE, null], [w.X172[3], HEALTH_AUDIT, current]];
  const subWant = (at) => [[w.HA2[0], HEALTH_AUDIT], [w.HA2[1], NODE_STATUS], [w.HA2[2], JSON_SCHEMAS], [w.HA2[3], NODE_REDUCTION]].map(([t, to]) => [t, to, to === at ? 'page' : null]);
  await withPicture({}, 'PP1a', async (p) => {
    const healthRoute = p.routes.find((r) => r.path === 'health-audit');
    assert(healthRoute && (healthRoute.children || []).some((c) => c.index) && ['node-status', 'json-schemas', 'node-reduction'].every((x) => healthRoute.children.some((c) => c.path === x)),
      'explorerRoutes.jsx holds { path: "health-audit" } with an index child, "node-status", "json-schemas" and "node-reduction"');
    const callsBefore = p.f.calls.length;
    const before = p.router.navs.length;
    await press(p, linkNamed(graphTabs(p.env.tree), w.X172[3]), 'Health Audit tab');
    assert(p.router.location().pathname === HEALTH_AUDIT && p.router.navs.slice(before).some((n) => n.to === HEALTH_AUDIT && !n.replace),
      `pressing Health Audit pushes ${HEALTH_AUDIT}; at ${p.router.location().pathname}`);

    for (const [i, at] of [[0, HEALTH_AUDIT], [1, NODE_STATUS], [2, JSON_SCHEMAS], [3, NODE_REDUCTION]]) {
      if (i > 0) await press(p, linkNamed(subTabs(p.env.tree), w.HA2[i]), `${w.HA2[i]} sub-tab`);
      const tree = p.env.tree;
      assert(p.router.location().pathname === at, `the ${w.HA2[i]} sub-tab opens ${at}; at ${p.router.location().pathname}`);
      assert(show(tabState(graphTabs(tree))) === show(graphWant('page')), `at ${at}, Health Audit is the current graph tab; got ${show(tabState(graphTabs(tree)))}`);
      const sub = subTabs(tree);
      assert(sub && show(tabState(sub)) === show(subWant(at)), `at ${at}, the row "${subName}" holds HA2 with ${w.HA2[i]} current; got ${show(sub && tabState(sub))}`);
      assert(hasText(tree, w.HA2[i]) && !hasText(tree, w.HA1), `at ${at}, the card shows "${w.HA2[i]}", and not HA1 "${w.HA1}"`);
      assert(hasText(tree, w.K1kind) && show(h1s(tree)) === show([w.X172[3]]), `at ${at}, K1 kind line and h1 "${w.X172[3]}" show`);
      const plan = [w.HA3, ...w.HA4, w.HA5, w.HA6, ...w.HA7];
      const stays = i === 0 ? w.HA7 : [];
      assert(show(plan.filter((x) => hasText(tree, x))) === show(stays), `${w.HA2[i]} shows ${i === 0 ? 'the stats HA7 alone' : 'nothing'} of the plan HA3 to HA7; got ${show(plan.filter((x) => hasText(tree, x)))}`);
      assert(hasText(tree, 'This graph has no JSON Schemas.') === (i === 0), `the result stands on the Overview alone; at ${at}`);
      assert(!hasText(tree, w.HA8), `HA8, the placeholder's line, shows on no sub-tab of the whole graph; at ${at} it does`);
      assert(hasText(tree, 'Every node here is in some concept.') === (i < 2), `Node Status's result stands there and on the Overview alone; at ${at}`);
      assert(!hasText(tree, w.HA9), `HA9, the placeholder's line, shows on no sub-tab of the whole graph; at ${at} it does`);
      assert(hasText(tree, 'This graph has no words.') === (i !== 2), `Node Reduction's result stands there, as Node Status says of its words; at ${at}`);
      assert(!hasText(tree, w.HA10), `HA10, the placeholder's line, shows on no sub-tab of the whole graph; at ${at} it does`);
    }
    const read = p.f.calls.slice(callsBefore).map((c) => `${c.method} ${c.op}`);
    assert(show(read) === show(['GET check-json-schemas', 'GET list-node-status', 'GET list-node-status', 'GET check-json-schemas', 'GET list-node-status']), `the Overview sends both reads, and each other sub-tab its own, once; got ${show(read)}`);

    for (const back of [JSON_SCHEMAS, NODE_STATUS, HEALTH_AUDIT, PICTURE]) {
      p.router.back();
      await calm(p);
      assert(p.router.location().pathname === back, `Back returns to ${back}; at ${p.router.location().pathname}`);
    }
  });
});

test('PP1c: with a tapestry in view, "Overview" keeps its placeholder, HA1 and HA3 to HA7 with HA5 inside the fourth check\'s bullet, "JSON Schemas and Property Trees" keeps HA1 and HA10, "Node Status" HA1 and HA8, and "Node Reduction" HA1 and HA9; none reads anything for it (out of scope of graph-health-overview #1 and #2, graph-health-audit #1 and graph-node-reduction #1); for the whole graph, a 401 or a 403 of each one\'s read goes to the page\'s gate', async () => {
  const w = W();
  const graph = '0a1b2c3d-0000-4000-8000-00000000abcd';
  await withPicture({ at: `${JSON_SCHEMAS}?graph=${graph}`, graph: true }, 'PP1c', async (p) => {
    assert(p.f.calls.some((c) => c.op === 'describe-tapestry'), 'guard: the tapestry is in view');
    assert(hasText(p.env.tree, w.HA1) && hasText(p.env.tree, w.HA10), `the placeholder stands; the page reads ${show(text(p.env.tree)).slice(0, 700)}`);
    assert(!p.f.calls.some((c) => c.op === 'check-json-schemas'), 'and nothing is read for it');
  });
  await withPicture({ at: `${NODE_STATUS}?graph=${graph}`, graph: true }, 'PP1c', async (p) => {
    assert(hasText(p.env.tree, w.HA1) && hasText(p.env.tree, w.HA8), 'the placeholder stands on Node Status');
    assert(!p.f.calls.some((c) => ['list-node-status', 'check-validation'].includes(c.op)), 'and nothing is read for it');
  });
  await withPicture({ at: `${NODE_REDUCTION}?graph=${graph}`, graph: true }, 'PP1c', async (p) => {
    assert(hasText(p.env.tree, w.HA1) && hasText(p.env.tree, w.HA9), 'the placeholder stands on Node Reduction');
    assert(!p.f.calls.some((c) => ['list-node-status', 'check-reduction-states'].includes(c.op)), 'and nothing is read for it');
  });
  await withPicture({ at: `${HEALTH_AUDIT}?graph=${graph}`, graph: true }, 'PP1c', async (p) => {
    const plan = [w.HA1, w.HA3, ...w.HA4, w.HA5, w.HA6, ...w.HA7];
    const missing = plan.filter((x) => !hasText(p.env.tree, x));
    assert(plan.length === 16 && missing.length === 0, `the tapestry's Overview shows HA1 and its plan, HA3 to HA7; missing ${show(missing)}`);
    const fourth = visibleAll(p.env.tree, (x) => x.type === 'li').map((li) => flat(vtext(li))).find((t) => t.startsWith(w.HA4[3]));
    assert(fourth && fourth.includes(w.HA5), `the bullet HA5 stands inside the fourth check's bullet; got ${show(fourth)}`);
    assert(!p.f.calls.some((c) => ['check-json-schemas', 'list-node-status'].includes(c.op)), 'and nothing is read for it');
  });
  for (const [at, refused] of [HEALTH_AUDIT, JSON_SCHEMAS, NODE_STATUS, NODE_REDUCTION].flatMap((x) => [[x, R401], [x, R403]])) {
    await withPicture({ at, answers: { schemas: refused, status: refused } }, 'PP1c', async (p) => {
      // The Overview sends two reads, and each may say so.
      assert(p.status.length > 0 && p.status.length <= (at === HEALTH_AUDIT ? 2 : 1) && p.status.every((x) => x === refused.__status), `${refused.__status} goes to the gate; got ${show(p.status)}`);
    });
  }
});

test('PP1b: the Health Audit\'s addresses: healthAuditPath gives /explorer/health-audit for "Overview" and /explorer/health-audit/{part} for the rest, ?graph= kept; pageOf reads each as kind health-audit with its part, and reads an unknown part, or /overview, as no page', () => {
  const A = require(path.join(ROOT, 'src/lib/explorerAddress.js'));
  const key = '0a1b2c3d-0000-4000-8000-00000000abcd';
  assert(show(A.HEALTH_AUDIT_PARTS) === show(['overview', 'node-status', 'json-schemas', 'node-reduction']), `HEALTH_AUDIT_PARTS; got ${show(A.HEALTH_AUDIT_PARTS)}`);
  const paths = [A.healthAuditPath(), A.healthAuditPath(null, 'overview'), A.healthAuditPath(null, 'node-status'), A.healthAuditPath(null, 'json-schemas'), A.healthAuditPath(null, 'node-reduction'), A.healthAuditPath(null, 'nonsense'), A.healthAuditPath(key, 'node-status')];
  const wantPaths = [HEALTH_AUDIT, HEALTH_AUDIT, NODE_STATUS, JSON_SCHEMAS, NODE_REDUCTION, HEALTH_AUDIT, `${NODE_STATUS}?graph=${key}`];
  assert(show(paths) === show(wantPaths), `healthAuditPath; got ${show(paths)}, want ${show(wantPaths)}`);
  const read = (pathname, search = '') => { const pg = A.pageOf(pathname, search); return [pg.kind, pg.part || null, pg.graph]; };
  const got = [read(HEALTH_AUDIT), read(NODE_STATUS), read(JSON_SCHEMAS, `?graph=${key}`), read(NODE_REDUCTION), read(`${HEALTH_AUDIT}/overview`), read(`${HEALTH_AUDIT}/nonsense`)];
  const want = [['health-audit', 'overview', null], ['health-audit', 'node-status', null], ['health-audit', 'json-schemas', key], ['health-audit', 'node-reduction', null], [null, null, null], [null, null, null]];
  assert(show(got) === show(want), `pageOf; got ${show(got)}, want ${show(want)}`);
});

test('PP2: reading-size view draws focusable scroll region "Picture of the whole graph" (L8), pairs and lone headers in A to Z order, 70-character name cut, internal IS_THE_CONCEPT_FOR lines (RT5), X184 button (L24), and fixed host DOM order', async () => {
  const w = W();
  await withPicture({}, 'PP2', async (p) => {
    const tree = p.env.tree;
    const regionName = fill(w.L8, { name: w.theWholeGraph });
    const scrollBox = all(tree, (x) => x.props && x.props['aria-label'] === regionName)[0];
    assert(scrollBox && Number(scrollBox.props.tabIndex) === 0,
      `focusable scroll box carries aria-label "${regionName}" and tabIndex 0; got ${show(scrollBox && scrollBox.props)}`);

    // Long name (>70 chars) cut to 69 + ellipsis; lone header kennel club has no superset card
    const cutLong = `${LONG_NAME.slice(0, 69)}${ELLIPSIS}`;
    assert(buttonNamed(scrollBox, cutLong), `long concept name cuts to 69 chars + ellipsis: ${show(cutLong)}`);
    assert(buttonNamed(scrollBox, 'kennel club'), 'lone concept header kennel club shows');
    assert(hasText(scrollBox, w.X183[0]) && hasText(scrollBox, w.X183[1]), 'role captions "concept header" and "superset" show');

    // Internal IS_THE_CONCEPT_FOR accessible name (RT5 stripped of bold) on both SVG and target button
    const dogRt5 = fill(w.RT5, { superset: 'superset for the concept of dogs', concept: 'dog' }).replace(/\*\*/g, '');
    const dogInternalSvg = all(scrollBox, (x) => x.type === 'svg' && x.props['aria-label'] === dogRt5)[0];
    const dogInternalBtn = buttonNamed(scrollBox, dogRt5);
    assert(dogInternalSvg && dogInternalBtn, `dog pair carries internal IS_THE_CONCEPT_FOR svg and target named "${dogRt5}"`);

    // X184 own-concept button on grok bot with L24 accessible name
    const x184Words = w.X184[1];
    const x184Label = fill(w.L24, { words: x184Words, concept: 'grok bot' });
    const ownBtn = buttonNamed(scrollBox, x184Label);
    assert(ownBtn && flat(vtext(ownBtn)) === x184Words,
      `grok bot carries X184 button "${x184Words}" with aria-label "${x184Label}"`);

    // Fixed DOM order inside picture host: lines (svg) -> node cards -> line labels -> own-concept buttons -> line targets
    const at = orderOf(scrollBox);
    const svgs = all(scrollBox, (x) => x.type === 'svg');
    const cardEls = all(scrollBox, (x) => hasClass(x, 'explorer-picture-node'));
    const labelEls = all(scrollBox, (x) => hasClass(x, 'explorer-picture-line-label'));
    const ownEls = all(scrollBox, (x) => hasClass(x, 'explorer-picture-own-btn'));
    const targetEls = all(scrollBox, (x) => hasClass(x, 'explorer-picture-line-target'));
    assert(svgs.length === 6 && cardEls.length === 13 && labelEls.length === 6 && ownEls.length === 1 && targetEls.length === 6,
      `host holds 6 internal svgs, 13 cards (6 pairs + 1 lone), 6 labels, 1 own button, 6 targets; got ${show({ svgs: svgs.length, cards: cardEls.length, labels: labelEls.length, own: ownEls.length, targets: targetEls.length })}`);
    assert(
      at.get(svgs[svgs.length - 1]) < at.get(cardEls[0])
      && at.get(cardEls[cardEls.length - 1]) < at.get(labelEls[0])
      && at.get(labelEls[labelEls.length - 1]) < at.get(ownEls[0])
      && at.get(ownEls[ownEls.length - 1]) < at.get(targetEls[0]),
      'DOM order inside picture host is lines, node cards, line labels, own-concept buttons, line targets (B22, B35)',
    );
  });
});

test('PP3: selection and X186 relationship-type choices: opening state, selecting a pair from either card draws solid and non-suppressed dashed lines, toggling X186 updates lines, pressing X184 selects the pair, and pressing a line target selects that line', async () => {
  const w = W();
  await withPicture({}, 'PP3', async (p) => {
    let tree = p.env.tree;
    const regionName = fill(w.L8, { name: w.theWholeGraph });
    const boxOf = (t) => all(t, (x) => x.props && x.props['aria-label'] === regionName)[0];

    // X186 opening states: IS_THE_CONCEPT_FOR and IS_A_SUPERSET_OF pressed, HAS_ELEMENT unpressed
    const btnInit = buttonNamed(tree, w.X186[0]);
    const btnProp = buttonNamed(tree, w.X186[1]);
    const btnTerm = buttonNamed(tree, w.X186[2]);
    assert(pressed(btnInit) && pressed(btnProp) && !pressed(btnTerm),
      'IS_THE_CONCEPT_FOR and IS_A_SUPERSET_OF open pressed, HAS_ELEMENT opens unpressed (D57, call 12)');

    const rt3WordDog = fill(w.RT3, { 'set B': 'superset for the concept of dogs', 'set A': 'superset for the concept of words' });
    const rt4ChDog = fill(w.RT4, { node: 'dog', set: 'superset for the concept of concept headers' });
    const l10DogBreed = fill(w.L10, { a: 'dog', b: 'dog breed' });
    const l10DogWord = fill(w.L10, { a: 'dog', b: 'word' });
    const l10DogBot = fill(w.L10, { a: 'dog', b: 'grok bot' });

    // Before selecting any concept, no inter-pair line target exists
    assert(!buttonNamed(boxOf(tree), rt3WordDog) && !buttonNamed(boxOf(tree), l10DogBreed),
      'no inter-pair lines draw before a concept is selected (call 48)');

    // Press dog's header button -> selects BOTH cards of dog pair, draws solid IS_A_SUPERSET_OF (word->dog) and dashed
    // joins (dog-breed, dog-grok bot), and SUPPRESSES dashed join (dog-word) while IS_A_SUPERSET_OF is drawn!
    tree = await press(p, buttonNamed(boxOf(tree), 'dog'), 'dog header button');
    assert(pressed(buttonNamed(boxOf(tree), 'dog')) && pressed(buttonNamed(boxOf(tree), 'superset for the concept of dogs')),
      'both cards of the selected pair carry aria-pressed="true"');
    assert(buttonNamed(boxOf(tree), rt3WordDog), `solid IS_A_SUPERSET_OF line "${rt3WordDog}" draws`);
    assert(buttonNamed(boxOf(tree), l10DogBreed) && buttonNamed(boxOf(tree), l10DogBot), 'dashed joins to dog breed and grok bot draw');
    assert(!buttonNamed(boxOf(tree), l10DogWord), 'dashed join between dog and word is suppressed while solid IS_A_SUPERSET_OF joins them (B22)');
    assert(!buttonNamed(boxOf(tree), rt4ChDog), 'HAS_ELEMENT does not draw while HAS_ELEMENT choice is unpressed');

    // Select the dashed line target between dog and dog breed -> target gets aria-pressed="true" and line gets selected class, keeping dog's lines visible!
    tree = await press(p, buttonNamed(boxOf(tree), l10DogBreed), 'dog-dog breed dashed line target');
    assert(pressed(buttonNamed(boxOf(tree), l10DogBreed)), 'pressed line target carries aria-pressed="true"');
    assert(all(boxOf(tree), (x) => x.type === 'svg' && hasClass(x, 'explorer-picture-line-selected')).length >= 1,
      'selected line carries explorer-picture-line-selected class (3 px --text-link stroke)');
    assert(pressed(buttonNamed(boxOf(tree), 'dog')), 'selecting a line keeps selectedConcept active so inter-pair lines stay visible');

    // Toggle HAS_ELEMENT ON -> HAS_ELEMENT (ch-sup -> dog) draws!
    tree = await press(p, buttonNamed(tree, w.X186[2]), 'HAS_ELEMENT choice button');
    assert(pressed(buttonNamed(tree, w.X186[2])) && buttonNamed(boxOf(tree), rt4ChDog),
      'pressing HAS_ELEMENT draws solid HAS_ELEMENT line to dog');

    // Toggle IS_A_SUPERSET_OF OFF -> solid word->dog disappears, so suppressed dashed join [dog, word] now appears!
    tree = await press(p, buttonNamed(tree, w.X186[1]), 'IS_A_SUPERSET_OF choice button');
    assert(!pressed(buttonNamed(tree, w.X186[1])) && !buttonNamed(boxOf(tree), rt3WordDog) && buttonNamed(boxOf(tree), l10DogWord),
      'turning IS_A_SUPERSET_OF off hides solid line and reveals dashed join between dog and word');

    // Pressing dog's superset button clears dog's pair selection
    tree = await press(p, buttonNamed(boxOf(tree), 'superset for the concept of dogs'), 'dog superset button');
    assert(!pressed(buttonNamed(boxOf(tree), 'dog')) && !pressed(buttonNamed(boxOf(tree), 'superset for the concept of dogs')),
      'pressing superset card of selected pair clears selection of both cards');
    assert(!buttonNamed(boxOf(tree), l10DogBreed), 'inter-pair lines clear when no concept is selected');

    // Pressing grok bot's X184 button selects grok bot pair and marks X184 aria-pressed="true"
    const x184Label = fill(w.L24, { words: w.X184[1], concept: 'grok bot' });
    tree = await press(p, buttonNamed(boxOf(tree), x184Label), 'grok bot X184 button');
    assert(pressed(buttonNamed(boxOf(tree), x184Label)) && pressed(buttonNamed(boxOf(tree), 'grok bot')) && buttonNamed(boxOf(tree), l10DogBot),
      'pressing X184 selects grok bot pair, draws its inter-pair lines, and sets aria-pressed="true" on X184');
  });
});

test('PP4: typing into "Filter these concepts by name" (X79[0]) mutes non-matching pairs in place without shifting card coordinates', async () => {
  const w = W();
  await withPicture({}, 'PP4', async (p) => {
    const regionName = fill(w.L8, { name: w.theWholeGraph });
    const boxOf = (t) => all(t, (x) => x.props && x.props['aria-label'] === regionName)[0];
    const coordsOf = (t) => all(boxOf(t), (x) => hasClass(x, 'explorer-picture-node')).map((c) => [c.props.style && c.props.style.left, c.props.style && c.props.style.top]);

    const beforeCoords = coordsOf(p.env.tree);
    const filterInput = inputLabelled(p.env.tree, w.X79[0]);
    assert(filterInput && !filterInput.props.placeholder, `filter input labeled "${w.X79[0]}" with no placeholder`);

    const tree = await type(p, filterInput, 'dog');
    assert(show(coordsOf(tree)) === show(beforeCoords), 'filtering keeps every card at its exact coordinates');

    const cardFor = (btnText) => {
      const btn = buttonNamed(boxOf(tree), btnText);
      return all(boxOf(tree), (x) => hasClass(x, 'explorer-picture-node') && contains(x, btn))[0];
    };
    assert(!hasClass(cardFor('dog'), 'explorer-picture-node-muted') && !hasClass(cardFor('dog breed'), 'explorer-picture-node-muted'),
      'matching concepts dog and dog breed stay unmuted');
    assert(hasClass(cardFor('grok bot'), 'explorer-picture-node-muted') && hasClass(cardFor('word'), 'explorer-picture-node-muted'),
      'non-matching concepts grok bot and word take explorer-picture-node-muted');
  });
});

test('PP5: picture foot shows two-line X182 legend, X180 controls, L9 + X186 choices, X181 instructions, and X188 with "Open Concepts" navigating to /explorer/concepts', async () => {
  const w = W();
  await withPicture({}, 'PP5', async (p) => {
    const tree = p.env.tree;
    const [solidLegend, dashedLegend] = w.X182.split('. ').map((s, i) => (i === 0 ? `${s}.` : s));
    const x188 = fill(w.X188, { table: w.X172[0] });
    const openConcepts = fill(w.X45[1], { table: w.X172[0] });

    assert(hasText(tree, solidLegend) && hasText(tree, dashedLegend), 'two-line legend X182 renders both sentences');
    assert(hasText(tree, w.X181), 'instruction sentence X181 shows');
    assert(buttonNamed(tree, w.X180[0]) && buttonNamed(tree, w.X180[1]) && buttonNamed(tree, w.X180[2]),
      '"Zoom in", "Zoom out" and "Fit all" stand as buttons at reading size');
    assert(buttonNamed(tree, w.X180[3]) && buttonNamed(tree, w.X180[3]).props['aria-current'] === 'true',
      '"Reading size" is marked as the one in effect at reading size');
    assert(hasText(tree, w.L9), 'heading "Relationship types" (L9) shows');
    assert(flat(vtext(tree)).includes(x188), `foot shows "${x188}" (X188)`);

    const openLink = linkNamed(tree, openConcepts);
    assert(openLink && openLink.props.href === CONCEPTS, `"${openConcepts}" links to ${CONCEPTS}`);
    await press(p, openLink, openConcepts);
    assert(p.router.location().pathname === CONCEPTS, `"${openConcepts}" opens ${CONCEPTS}`);
  });
});

test('PP6: "Fit all" renders the L11 SVG plot with paired and lone marks, matched and selected looks, and 24 px selected concept name band, and "Reading size" switches back', async () => {
  const w = W();
  await withPicture({}, 'PP6', async (p) => {
    // Select dog and filter by "dog" first, then switch to "Fit all"
    await type(p, inputLabelled(p.env.tree, w.X79[0]), 'dog');
    await press(p, buttonNamed(p.env.tree, 'dog'), 'dog header');
    const tree = await press(p, buttonNamed(p.env.tree, w.X180[2]), '"Fit all" button');

    const now = (t) => w.X180.slice(2).map((n) => buttonNamed(t, n).props['aria-current'] || null);
    assert(JSON.stringify(now(tree)) === '["true",null]', 'at Fit all, "Fit all" is marked as the one in effect');
    const plotName = fill(w.L11, { n: '7', name: w.theWholeGraph });
    const plotSvg = all(tree, (x) => x.type === 'svg' && x.props['aria-label'] === plotName)[0];
    assert(plotSvg && plotSvg.props.role === 'img', `Fit all draws <svg role="img" aria-label="${plotName}">`);

    // 7 concepts: 6 paired (2 rects each) + 1 lone (1 rect) = 13 mark rects
    const rects = all(plotSvg, (x) => x.type === 'rect' && hasClass(x, 'explorer-picture-fit-rect'));
    assert(rects.length === 13, `6 pairs + 1 lone header draw 13 mark rects; got ${rects.length}`);
    assert(all(plotSvg, (x) => hasClass(x, 'explorer-picture-fit-selected')).length >= 1, 'selected mark carries selected class');
    assert(all(plotSvg, (x) => hasClass(x, 'explorer-picture-fit-matched')).length >= 1, 'filter-matched mark carries matched class');
    assert(hasText(tree, 'dog'), 'selected concept name "dog" shows in the 24 px band');

    const back = await press(p, buttonNamed(tree, w.X180[3]), '"Reading size" button');
    assert(JSON.stringify(now(back)) === '[null,"true"]', '"Reading size" returns to reading-size mode');
  });
});

test('PP7: "Zoom in" and "Zoom out" step scale within bounds, pointer drag pans scrollLeft/scrollTop, and wheel scrolling zooms only when focus sits inside the picture scroll region', async () => {
  const w = W();
  await withPicture({}, 'PP7', async (p) => {
    const regionName = fill(w.L8, { name: w.theWholeGraph });
    const boxOf = (t) => all(t, (x) => x.props && x.props['aria-label'] === regionName)[0];
    const scaleOf = (t) => {
      const scaled = all(boxOf(t), (x) => x.props && x.props['data-zoom'] !== undefined)[0];
      return scaled ? Number(scaled.props['data-zoom']) : null;
    };

    assert(scaleOf(p.env.tree) === 1, `opens at 1x zoom; got ${show(scaleOf(p.env.tree))}`);
    await press(p, buttonNamed(p.env.tree, w.X180[0]), 'Zoom in');
    assert(scaleOf(p.env.tree) === 1.25, `Zoom in steps to 1.25x; got ${show(scaleOf(p.env.tree))}`);
    await press(p, buttonNamed(p.env.tree, w.X180[1]), 'Zoom out');
    assert(scaleOf(p.env.tree) === 1, 'Zoom out steps back to 1x');

    // Drag pan on scroll box
    const box = boxOf(p.env.tree);
    const dom = p.domMap.get(box);
    assert(dom && typeof box.props.onPointerDown === 'function' && typeof box.props.onPointerMove === 'function',
      'scroll box handles pointer drag');
    dom.scrollLeft = 100;
    dom.scrollTop = 150;
    await box.props.onPointerDown({ button: 0, pointerId: 1, clientX: 400, clientY: 300, target: { tagName: 'DIV', closest: () => null }, preventDefault() {} });
    await box.props.onPointerMove({ pointerId: 1, clientX: 340, clientY: 250, preventDefault() {} });
    if (typeof box.props.onPointerUp === 'function') await box.props.onPointerUp({ pointerId: 1 });
    assert(dom.scrollLeft === 160 && dom.scrollTop === 200, `dragging (-60, -50) pans scroll box to (160, 200); got (${dom.scrollLeft}, ${dom.scrollTop})`);

    // Wheel outside focus: does NOT zoom and does NOT preventDefault (page scrolls normally, B22)
    p.doc.activeElement = p.doc.body;
    let prevented = false;
    await boxOf(p.env.tree).props.onWheel({ deltaY: -100, preventDefault() { prevented = true; } });
    await calm(p);
    assert(!prevented && scaleOf(p.env.tree) === 1, 'wheel event while focus is outside picture region leaves zoom unchanged and lets page scroll');

    // Wheel with focus inside picture region: zooms and calls preventDefault
    p.doc.activeElement = { __parentDom: dom };
    await boxOf(p.env.tree).props.onWheel({ deltaY: -100, preventDefault() { prevented = true; } });
    await calm(p);
    assert(prevented && scaleOf(p.env.tree) === 1.25, `wheel event while focus is inside picture region zooms to 1.25x; got ${show(scaleOf(p.env.tree))}`);
  });
});

test('PP8: designed states (B34): reading (X189 in status over three aria-hidden bars), failed (X45 in alert with "Open Concepts" and secondary "Try again"), empty graph (L16 + "Open Concepts"), and 401/403 gate handoff', async () => {
  const w = W();
  const drawing = fill(w.X189, { name: w.theWholeGraph });
  const failedText = fill(w.X45[0], { table: w.X172[0] });
  const openConcepts = fill(w.X45[1], { table: w.X172[0] });
  const emptyBody = fill(w.L16[1], { graph: w.graph });

  // 1. Reading state
  const held = hold();
  await withPicture({ answers: { picture: held } }, 'PP8 (reading)', async (p) => {
    const tree = p.env.tree;
    assert(hasText(tree, w.X172[2]) && hasText(tree, w.X185), 'card head ("Picture" and X185) stays visible while reading');
    const statuses = visibleAll(tree, (x) => x.props.role === 'status');
    assert(statuses.some((s) => flat(vtext(s)) === drawing), `role="status" holds "${drawing}" (X189)`);
    assert(hiddenBars(tree).length === 3, `three aria-hidden skeleton bars show under X189 (R3-LoadingPicture); got ${hiddenBars(tree).length}`);
    assert(!inputLabelled(tree, w.X79[0]) && !hasText(tree, w.L9), 'filter row and foot stay hidden while reading');
    held.release(ok(fixturePicture()));
    await calm(p);
    assert(buttonNamed(p.env.tree, 'dog'), 'releasing read draws the picture');
  });

  // 2. Failed state + Try again
  await withPicture({ answers: { picture: [R500, ok(fixturePicture())] } }, 'PP8 (failed)', async (p) => {
    const tree = p.env.tree;
    const alert = visibleAll(tree, (x) => x.props.role === 'alert').find((a) => flat(vtext(a)).includes(failedText));
    assert(alert, `role="alert" holds "${failedText}" (X45)`);
    const link = linkNamed(alert, openConcepts) || linkNamed(tree, openConcepts);
    assert(link && link.props.href === CONCEPTS, `failed state offers "${openConcepts}" linking to ${CONCEPTS}`);
    const retry = buttonNamed(alert, w.X33);
    assert(retry && retry.props['data-variant'] === 'secondary', `"${w.X33}" is a secondary Button`);
    await press(p, retry, w.X33);
    assert(p.f.calls.filter((c) => c.kind === 'picture').length === 2 && buttonNamed(p.env.tree, 'dog'),
      '"Try again" repeats GET /api/tapestry/graph/picture?pov=everyone and draws the picture');
  });

  // 3. Empty graph (0 concepts)
  await withPicture({ answers: { picture: emptyPicture() } }, 'PP8 (empty)', async (p) => {
    const tree = p.env.tree;
    assert(hasText(tree, w.L16[0]) && hasText(tree, emptyBody), `empty graph shows L16 "${w.L16[0]}" and "${emptyBody}"`);
    const link = linkNamed(tree, openConcepts);
    assert(link && link.props.href === CONCEPTS, `empty graph offers "${openConcepts}" linking to ${CONCEPTS}`);
    assert(!inputLabelled(tree, w.X79[0]) && !hasText(tree, w.L9), 'empty graph hides filter row and foot');
  });

  // 4. 401 and 403 forwarded to onReadStatus
  await withPicture({ answers: { picture: R401 } }, 'PP8 (401)', async (p) => {
    assert(show(p.status) === show([401]), `401 forwards to onReadStatus; got ${show(p.status)}`);
  });
  await withPicture({ answers: { picture: R403 } }, 'PP8 (403)', async (p) => {
    assert(show(p.status) === show([403]), `403 forwards to onReadStatus; got ${show(p.status)}`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-search-tapestries #3: the whole graph's Picture page${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
