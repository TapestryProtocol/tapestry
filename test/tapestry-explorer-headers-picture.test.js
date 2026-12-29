'use strict';
/**
 * tapestry-explorer-concept-headers-only #1: the picture "Concept headers only" on a graph's tab "Picture", the whole
 * graph's and a tapestry's, rendered in Node through test/helpers/jsxRender.js with the whole ExplorerPage (its graph in
 * view, its panels and its preview panel), as test/tapestry-explorer-panels.test.js mounts it.
 *
 * Story: engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md
 * ADR:   engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md
 *        (Decision 5)
 * Plan:  engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.test-plan.md
 *        (HP1 to HP8; HP9 to HP15, and the changes to HP4 and HP7, added at review round 1)
 * Review: engineering-team/reviews/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md
 *        (Blocking 2, Non-blocking 4 to 10)
 *
 * Stack-free. Every expected string is parsed at run time from product-team/guides/tapestry-explorer-design-words.md.
 * The read GET /api/tapestry/graph/concept-integration is answered from the saved read of the owner's instance
 * (test/helpers/conceptHeadersFixture.js): the whole graph, and the tapestries bot team, physics and reading list.
 *
 *   HP1  two choice links (X248) under the card's title, 44 px, the one in view marked current; the tab opens on
 *        "Concepts with their supersets", unchanged, reading graph picture and not concept-integration; choosing "Concept
 *        headers only" pushes picture=headers and reads concept-integration?pov=everyone (with &tapestry= in a
 *        tapestry); Back returns; an address with picture=headers opens it; X249, the filter (X79), the box (L8)
 *   HP2  the whole graph: 92 cards with the role "concept header" (X183), 84 lines (27 SUBSUMES, 9 HAS_INSTANCE, 48
 *        PROVIDES_VALUES_FOR) each with its kind, a host of 5,304 by 3,856, X184 (L24) on seven cards and X258 (L28) on
 *        concept header, the band under X259 with X260; bot team 1,224 by 456 with nine lines and no band; physics
 *        816 by 444, physics stub alone under X259's singular, no X260; the CSS: dashes 2 4 and 6 6, tokens only, no
 *        transition and no animation
 *   HP3  the counts: word "subsumes 61 concepts" (L27) over X254, concept header "has 91 concepts as instances" over
 *        X255, toggle buttons, none arriving; concept header's rows run count, its line of names, X258
 *   HP4  selecting: a concept lights its lines, dims the rest, mutes the cards no lit line joins, and opens its preview
 *        with X265 (links), X267 for word's count, X266 for a card with no line; a line target lights its line alone
 *        and opens X264, RT14 to RT17 and X268 with each relationship (L30 link, RT1 to RT4); a count tints the cards
 *        it stands for and opens L27 with its names and links; X184 and X258 open the relationships behind them; every
 *        preview has "Close"; a selected concept's preview has "Open" (X194[0], named AN4) to its page, and the
 *        previews of a line, a count, X184 and X258 have none (review round 1, Blocking 2; ADR Amendment 2)
 *   HP5  the filter mutes cards in place; the foot in order: X250 with three sample lines, X181, X180, L9 over X251
 *        pressed, X263 with "Open Concepts"; unpressing HAS_INSTANCE hides its lines, its count with its line of names
 *        and X258, and every card keeps its size and place
 *   HP6  "Fit all": one image named L29 with a mark for each card and a line for each line, no head and no control, the
 *        selected concept's name under its mark; "Reading size" returns
 *   HP7  Tab order: the cards in name order (name, counts, own-line buttons), then the line targets in the lines'
 *        order; each target named L26 and no other name; the DOM's order of those controls is the lib's tabOrder
 *        (review round 1, N9)
 *   HP8  states: X189 over three bars while it reads; X262 with "Open Concepts" and "Try again" (X33), which reads
 *        again; X190 for a tapestry with no concept; L16 for a whole graph with none; X261 over every card, with no
 *        rule, when no line is drawn; 403 reaches the gate
 *   HP9  (review round 1, N5) the previews of a line and of X258 carry no kind caption, as the count's has none (B14)
 *   HP10 (review round 1, N7) X265's block, with its rows, shows in a selected concept's preview while the concept's
 *        own read (list-concepts) is pending, and after it fails, beside X195 or X43 (B34)
 *   HP11 (review round 1, N8) X184's preview lists the properties only, one row each, each a link: an ENUMERATES into
 *        the concept's own JSON Schema node gives no row
 *   HP12 (review round 1, N4) the three legend samples of this picture's foot carry explorer-headers-legend-sample, and
 *        explorer.css gives that class butt line ends, over the round ends of explorer-picture-legend-sample
 *   HP13 (review round 1, N10) arriving counts: X253 named L27, over X256 with its names, or over X257
 *   HP14 (review round 1, N10) plurals: a line with 2 properties takes RT16's plural in its target's name (L26) and
 *        its preview; a line to itself with 2 properties takes X184's plural on the button (L24)
 *   HP15 (review round 1, N10) the whole graph's box is 640 px high and scrolls, a tapestry's has no height limit; the
 *        wheel zooms only while focus sits in the box
 *
 * EXPECTED NOW (pre-implementation): HP1 to HP8 FAIL because HeadersPicture.jsx, HeadersCanvas.jsx, HeadersFitAll.jsx
 * and src/lib/explorerHeadersPicture.js do not exist yet.
 *
 * EXPECTED NOW (review round 1, before its fixes): HP4 FAILS because a selected concept's preview has no "Open"
 * (PreviewPanel.jsx, HEADERS_KINDS); HP9 because a line's and X258's previews carry K20; HP10 because X265's block
 * renders only once list-concepts answers; HP11 because X184's preview gives the JSON Schema node a row; HP12 because
 * the samples carry no explorer-headers-legend-sample and take round ends. HP7's tabOrder check, HP13, HP14 and HP15
 * cover gaps the review names (N9, N10), and pass on today's code.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all } = require('./helpers/jsxRender');
const FX = require('./helpers/conceptHeadersFixture');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const PAGE_FILE = path.join(EXPLORER, 'ExplorerPage.jsx');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const CSS_FILE = path.join(EXPLORER, 'explorer.css');
const TOKENS_FILE = path.join(EXPLORER, 'explorer-own-tokens.css');
const LIB_FILE = path.join(ROOT, 'src/lib/explorerHeadersPicture.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-concept-headers-only/0001';
const PLAN = 'the test plan, "Names this plan fixes"';
const REVIEW = 'review round 1';
const GUIDE = 'the design guide';
const HOST = 'home.tapestry.example';
const NL = String.fromCharCode(10);
const PICTURE = '/explorer/picture';
const CONCEPTS = '/explorer/concepts';
const CONCEPT = '/explorer/concept/';
const API = '/api/tapestry/graph/';

const PIECES = [
  ['src/lib/explorerHeadersPicture.js', path.join(ROOT, 'src/lib/explorerHeadersPicture.js')],
  ['ui/src/pages/explorer/HeadersPicture.jsx', path.join(EXPLORER, 'HeadersPicture.jsx')],
  ['ui/src/pages/explorer/HeadersCanvas.jsx', path.join(EXPLORER, 'HeadersCanvas.jsx')],
  ['ui/src/pages/explorer/HeadersFitAll.jsx', path.join(EXPLORER, 'HeadersFitAll.jsx')],
];

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const bare = (s) => String(s).replace(/\*\*/g, '');

// ── words file, parsed at run time ───────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], Object.fromEntries(header.map((h, k) => [h, cells[k]])));
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r && column in r, `words file row ${id} lacks "${column}"`);
  const q = (String(r[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `words file row ${id} holds no quoted string in "${column}"`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const w = {};
  for (const id of ['X33', 'X43', 'X45', 'X79', 'X172', 'X180', 'X181', 'X183', 'X184', 'X185', 'X189', 'X190', 'X194', 'X195', 'L9', 'L16']) w[id] = words(id);
  for (let n = 248; n <= 268; n++) w[`X${n}`] = words(`X${n}`);
  for (const id of ['RT1', 'RT2', 'RT3', 'RT4', 'RT14', 'RT15', 'RT16', 'RT17']) w[id] = words(id, 'Sentence');
  for (const id of ['L8', 'L24', 'L26', 'L27', 'L28', 'L29', 'L30', 'AN4']) w[id] = words(id, 'Accessible name')[0];
  w.K20 = words('K20', 'Kind line')[0];
  w.theWholeGraph = words('X189', 'Fill slots')[0];
  w.graph = words('L16', 'Fill slots')[0];
  w.X22 = words('X22')[0];
  wCache = w;
  return w;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);

// ── the lines' words, worked out here from the fixture, not from the module ────────────────────────────────────────

const KIND = { SUBSUMES: 0, HAS_INSTANCE: 1, PROVIDES_VALUES_FOR: 2 };
function nameOfKey(answer) { const m = new Map(answer.concepts.map((c) => [c.tapestryKey, c.name])); return (k) => m.get(k); }
function headOf(w, l, nm) { return fill(w.X264[KIND[l.type]], { a: nm(l.from), b: nm(l.to) }); }
function sentenceOf(w, l, nm) {
  const a = nm(l.from);
  const b = nm(l.to);
  if (l.type === 'SUBSUMES') return fill(w.RT14[0], { a, b });
  if (l.type === 'HAS_INSTANCE') return fill(w.RT15[0], { a, b });
  if (l.properties === 0) return fill(w.RT17[0], { a, b });
  return l.properties === 1 ? fill(w.RT16[1], { a, b }) : fill(w.RT16[0], { a, n: l.properties, b });
}
const targetName = (w, l, nm) => fill(w.L26, { head: headOf(w, l, nm), sentence: sentenceOf(w, l, nm) });
function stepSentence(w, s, line, nm) {
  if (s.type === 'IS_A_SUPERSET_OF') return fill(w.RT3[0], { 'set B': s.to.name, 'set A': s.from.name });
  if (s.type === 'HAS_ELEMENT') return fill(w.RT4[0], { node: s.to.name, set: s.from.name });
  if (s.toKind === 'schema') return bare(fill(w.RT2[0], { B: nm(line.from), A: nm(line.to) }));
  return bare(fill(w.RT1[0], { property: s.to.name, concept: nm(line.from) }));
}
const ownWords = (w, own) => (own.type === 'HAS_INSTANCE' ? w.X258[0] : own.properties === 1 ? w.X184[1] : fill(w.X184[0], { n: own.properties }));
const ownName = (w, own, name) => fill(own.type === 'HAS_INSTANCE' ? w.L28 : w.L24, { words: ownWords(w, own), concept: name });

/** The whole graph's drawn lines: every line but those to itself and the two counts that fold (story check figures). */
function drawnLines(view) {
  const a = FX.answer(view);
  const wd = FX.headerKey('word');
  const ch = FX.headerKey('concept header');
  return a.lines.filter((l) => l.from !== l.to && !(view === 'whole' && ((l.type === 'SUBSUMES' && l.from === wd) || (l.type === 'HAS_INSTANCE' && l.from === ch))));
}

/**
 * A made-up answer of graph concept-integration (review round 1, N10): concepts c00 to c<n-1> in name order, and lines
 * [type, from, to, properties] by index, each with routes of its own in the answer's shape (ADR Decision 1). A
 * PROVIDES_VALUES_FOR line gets one ENUMERATES route for each of its properties.
 */
function madeUp(n, specs) {
  const nm = (i) => `c${String(i).padStart(2, '0')}`;
  const concepts = Array.from({ length: n }, (_, i) => ({ tapestryKey: FX.keyOf(`header:${nm(i)}`), name: nm(i), address: null, author: null, own: true }));
  const k = (i) => concepts[i].tapestryKey;
  const sup = (i) => ({ tapestryKey: FX.keyOf(`node:superset for the concept of ${nm(i)}s`), name: `superset for the concept of ${nm(i)}s` });
  const prop = (i, j) => ({ tapestryKey: FX.keyOf(`property:${nm(i)}:p${j}`), name: `p${j}` });
  const lines = specs.map(([type, a, b, properties = 1]) => {
    let routes;
    if (type === 'SUBSUMES') routes = [[{ type: 'IS_A_SUPERSET_OF', from: sup(a), to: sup(b) }]];
    else if (type === 'HAS_INSTANCE') routes = [[{ type: 'HAS_ELEMENT', from: sup(a), to: { tapestryKey: k(b), name: nm(b) } }]];
    else routes = Array.from({ length: properties }, (_, j) => [{ type: 'ENUMERATES', from: sup(a), to: prop(b, j + 1), toKind: 'property' }]);
    return { type, from: k(a), to: k(b), properties: type === 'PROVIDES_VALUES_FOR' ? properties : 0, routes, routesLeftOut: 0, a, b };
  })
    .sort((x, y) => x.a - y.a || KIND[x.type] - KIND[y.type] || x.b - y.b)
    .map(({ a, b, ...l }) => l);
  return { pov: FX.POV, kept: n, leftOut: 0, tapestry: null, concepts, lines };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ── the stylesheets, read as rules (HP12, HP15) ──────────────────────────────────────────────────────────────────────

function cssRules() {
  const text = [CSS_FILE, TOKENS_FILE].map((f) => fs.readFileSync(f, 'utf8')).join(NL).replace(/\/\*[\s\S]*?\*\//g, '');
  return [...text.matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((m, at) => ({ sel: m[1].trim(), body: m[2], at })).filter((r) => !r.sel.startsWith('@'));
}
const declOf = (body, prop) => { const m = body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`)); return m ? m[1].trim() : null; };
function resolveVar(value, rules) {
  const m = /^var\((--[\w-]+)\)$/.exec(String(value || '').trim());
  if (!m) return value;
  for (const r of rules) { const v = declOf(r.body, m[1]); if (v) return resolveVar(v, rules); }
  return null;
}
/** The selectors of a rule whose subject (the last compound) is made only of classes a node carries, with no pseudo-class. */
function subjectsOn(rule, classes) {
  return rule.sel.split(',').map((s) => s.trim()).filter((part) => {
    const last = part.split(/[\s>+~]+/).pop();
    return /^(\.[\w-]+)+$/.test(last) && last.split('.').filter(Boolean).every((c) => classes.includes(c));
  });
}
const classesOf = (x) => String((x && x.props && x.props.className) || '').split(/\s+/).filter(Boolean);
const specificity = (sel) => (sel.match(/\.[\w-]|\[|:(?!:)/g) || []).length;

// ── stand-in router and window (copied from test/tapestry-explorer-panels.test.js; navs and back as
// test/tapestry-explorer-picture.test.js records them) ─────────────────────────────────────────────────────────────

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
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, navs: [], listeners: new Set() };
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
    r.navs.push({ to: target, replace: !!opts.replace });
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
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
      if (!navigators.has(base)) navigators.set(base, (to, opts = {}) => (typeof to === 'number' ? (to === -1 ? r.back() : assert(false, `navigate(${to})`)) : r.go(resolveTo(to, c), opts)));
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
        // As test/tapestry-explorer-picture.test.js's: a stand-in for focus inside the box names it as __parentDom (HP15).
        contains(other) { return other === dom || Boolean(other && other.__parentDom === dom); },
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

// ── the fetch stand-in ───────────────────────────────────────────────────────────────────────────────────────────

const ok = (data) => ({ status: 200, body: { success: true, data } });
const FAIL = { status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const TAPESTRIES = { 'bot team': FX.tapestryKey('bot team'), physics: FX.tapestryKey('physics'), 'reading list': FX.tapestryKey('reading list'), empty: FX.keyOf('tapestry:empty') };

function describeTapestry(name) {
  const tk = TAPESTRIES[name];
  return {
    pov: FX.POV,
    tapestry: { tapestryKey: tk, name, address: null, author: null, own: true, description: null },
    word: FX.headerKey('word'), wordKey: FX.headerKey('word'),
    concepts: [], nodes: [], missing: [], labels: [],
    picture: { pov: FX.POV, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] },
  };
}
function integrationAnswer(tapestry) {
  if (!tapestry) return ok(FX.answer('whole'));
  const name = Object.keys(TAPESTRIES).find((n) => TAPESTRIES[n] === tapestry);
  if (name === 'empty') return ok({ pov: FX.POV, kept: 0, leftOut: 0, tapestry: { tapestryKey: tapestry, name: 'empty' }, concepts: [], lines: [] });
  return ok(FX.answer(name));
}
function conceptRow(k) {
  const a = FX.answer('whole');
  const c = a.concepts.find((x) => x.tapestryKey === k);
  return c && { ...c, names: { singular: c.name, plural: `${c.name}s` }, description: null, hasSuperset: true, counts: { elements: 0, sets: 1, properties: 0, leftOut: 0 }, placement: null };
}
/** list-concepts' answer for one concept, as the preview of a concept reads it. */
function conceptsAnswer(k) {
  const row = conceptRow(k);
  return { status: 200, body: { success: true, data: { pov: FX.POV, kept: row ? 1 : 0, leftOut: 0, concepts: row ? [row] : [], cursor: null } } };
}

function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { hold: true, promise, release: (x) => release(x) };
}

/**
 * opts.integration  the answers to concept-integration, in turn (the last repeats), each a response or a hold()
 * opts.picture      the answer to graph picture
 * opts.concept      the answer to every list-concepts read that names a concept (a concept's preview reads it), a
 *                   response or a hold(); by default the concept's row (review round 1, HP10)
 */
async function openApp(start, { integration = [], picture = null, concept = null } = {}) {
  const gone = PIECES.filter(([, abs]) => !fs.existsSync(abs)).map(([rel]) => rel);
  assert(gone.length === 0, `the picture "Concept headers only" needs ${gone.join(', ')}, which do not exist yet (${ADR} Decisions 4 and 5)`);
  const calls = [];
  const queue = integration.slice();
  const router = makeRouter(start);
  const domMap = new WeakMap();
  const resp = (status, body) => {
    const res = {
      ok: status >= 200 && status < 300, status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => JSON.parse(JSON.stringify(body)), text: async () => JSON.stringify(body),
    };
    res.clone = () => res;
    return res;
  };
  const fetchFn = async (url) => {
    const raw = typeof url === 'string' ? url : (url && url.url) || String(url);
    const u = new URL(raw, `https://${HOST}`);
    const op = u.pathname.startsWith(API) ? u.pathname.slice(API.length) : null;
    calls.push({ url: `${u.pathname}${u.search}`, op, query: u.searchParams });
    if (u.pathname === '/api/auth/user-classification') return resp(200, { success: true, classification: 'owner', pubkey: '11'.repeat(32) });
    if (op === 'list-graphs') {
      return resp(200, { success: true, data: { counts: { tapestry: 4, brain: 0, conceptGraph: 0, other: 0 }, tapestries: Object.entries(TAPESTRIES).map(([name, tapestryKey]) => ({ tapestryKey, name })) } });
    }
    if (op === 'describe-tapestry') {
      const name = Object.keys(TAPESTRIES).find((n) => TAPESTRIES[n] === u.searchParams.get('tapestry'));
      return name ? resp(200, { success: true, data: describeTapestry(name) }) : resp(404, { success: false, code: 'unknown-node' });
    }
    if (op === 'concept-integration') {
      let a = queue.length > 1 ? queue.shift() : queue[0];
      if (a && a.hold) a = await a.promise;
      if (!a) a = integrationAnswer(u.searchParams.get('tapestry'));
      return resp(a.status, a.body);
    }
    if (op === 'picture') {
      const a = picture || ok({ pov: FX.POV, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] });
      return resp(a.status, a.body);
    }
    if (op === 'list-concepts') {
      let a = concept && u.searchParams.has('concept') ? concept : null;
      if (a && a.hold) a = await a.promise;
      if (!a) a = conceptsAnswer(u.searchParams.get('concept'));
      return resp(a.status, a.body);
    }
    return resp(200, { success: true, data: { concepts: [], candidates: [], cursor: null } });
  };
  const { win, doc } = fakeWindow(fetchFn);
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
          'pages/explorer/ds/Button': {
            __esModule: true,
            default: ({ children, variant, ...p }) => h('button', { type: 'button', ...p, 'data-variant': variant || 'primary' }, children),
            Button: ({ children, variant, ...p }) => h('button', { type: 'button', ...p, 'data-variant': variant || 'primary' }, children),
          },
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
    const app = { env, router, calls, doc, domMap, handlerErrors: [], cleanup: () => restore() };
    await calm(app);
    assert(env.errors.length === 0, `mount errors: ${show(env.errors.map((e) => e.message))}`);
    return app;
  } catch (err) {
    restore();
    throw err;
  }
}
async function calm(app) {
  await app.env.settle();
  await sleep(8);
  await app.env.settle();
}
async function withApp(start, o, where, body) {
  const app = await openApp(start, o);
  try {
    await body(app);
    assert(app.env.errors.length === 0, `${where}: render raised ${show(app.env.errors.map((e) => String(e && e.message).split(NL)[0]))}`);
    assert(app.handlerErrors.length === 0, `${where}: a handler raised ${show(app.handlerErrors.map((e) => String(e && e.message).split(NL)[0]))}`);
  } finally { app.cleanup(); }
}
async function go(app, url) { app.router.go(url); await calm(app); }

// ── tree readers ─────────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x)) return '';
  return (x.children || []).map(vtext).join('');
}
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a';
const hasClass = (x, name) => !!x && typeof x !== 'string' && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s) || null;
const linkNamed = (scope, s) => visibleAll(scope, isLink).find((a) => nameOf(a) === s) || null;
const hasText = (scope, s) => visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0;
const pressed = (b) => Boolean(b) && String(b.props['aria-pressed']) === 'true';
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const px = (v) => (typeof v === 'number' ? v : Number(String(v).replace(/px$/, '')));
function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function walk(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) walk(c); })(tree);
  return at;
}

async function press(app, node, what) {
  assert(node, `${what}: not found on the page`);
  assert(typeof node.props.onClick === 'function', `${what}: has no onClick`);
  const e = { defaultPrevented: false, button: 0, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await node.props.onClick(e); } catch (err) { app.handlerErrors.push(err); }
  await calm(app);
  return app.env.tree;
}
async function type(app, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the filter takes onChange');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(app);
}
function inputLabelled(tree, labelText) {
  const inputs = visibleAll(tree, (x) => x.type === 'input');
  const labels = visibleAll(tree, (x) => x.type === 'label');
  for (const input of inputs) {
    const byFor = labels.find((l) => input.props.id && l.props.htmlFor === input.props.id);
    const around = labels.find((l) => contains(l, input));
    for (const l of [byFor, around]) if (l && flat(vtext(l)) === labelText) return input;
  }
  return null;
}

// The picture's pieces, by the class names the plan fixes (Decision 5; the plan, "Names this plan fixes").
const boxOf = (tree, name) => all(tree, (x) => x.props && x.props['aria-label'] === name && Number(x.props.tabIndex) === 0)[0] || null;
const hostOf = (tree) => all(tree, (x) => hasClass(x, 'explorer-headers-host'))[0] || null;
const cardsOf = (scope) => all(scope, (x) => hasClass(x, 'explorer-headers-card'));
const linesOf = (scope) => all(scope, (x) => hasClass(x, 'explorer-headers-line'));
const targetsOf = (scope) => all(scope, (x) => hasClass(x, 'explorer-headers-target'));
const previewOf = (tree) => all(tree, (x) => hasClass(x, 'explorer-preview-panel'))[0] || null;
const placeOf = (c) => [px(c.props.style.left), px(c.props.style.top), px(c.props.style.width), px(c.props.style.height)];
function cardFor(scope, name) {
  const b = buttonNamed(scope, name);
  return b && cardsOf(scope).find((c) => contains(c, b));
}
const headersPath = (graphKey) => (graphKey ? `${PICTURE}?graph=${graphKey}&picture=headers` : `${PICTURE}?picture=headers`);
const integrationCalls = (app) => app.calls.filter((c) => c.op === 'concept-integration');

// ── HP1 to HP8 ───────────────────────────────────────────────────────────────────────────────────────────────────

test('HP1: two choice links (X248) under the title; the tab opens on "Concepts with their supersets" and reads graph picture; choosing "Concept headers only" pushes picture=headers and reads concept-integration; Back returns; the address reopens it; X249, X79 and L8', async () => {
  const w = W();
  await withApp(PICTURE, {}, 'HP1 whole graph', async (app) => {
    let tree = app.env.tree;
    assert(app.calls.some((c) => c.op === 'picture') && integrationCalls(app).length === 0,
      `with no picture in the address the tab opens "${w.X248[0]}" and reads graph picture only (D64, D76); got ${show(app.calls.map((c) => c.op).filter(Boolean))}`);
    assert(hasText(tree, w.X185[0]), `"${w.X248[0]}" keeps its line X185`);
    const current = all(tree, (x) => x.props && x.props['aria-current'] === 'page' && flat(vtext(x)) === w.X248[0])[0];
    const other = linkNamed(tree, w.X248[1]);
    assert(current && current.type !== 'button', `"${w.X248[0]}" stands as the choice in view, marked aria-current="page" (X248)`);
    assert(other && other.props.href === headersPath(null), `"${w.X248[1]}" links to ${headersPath(null)}; got ${show(other && other.props.href)}`);
    assert(hasClass(current, 'explorer-picture-choice') && hasClass(other, 'explorer-picture-choice'), `both choices carry explorer-picture-choice, the 44 px row (${PLAN})`);

    const before = app.router.navs.length;
    tree = await press(app, other, `"${w.X248[1]}"`);
    assert(app.router.here() === headersPath(null) && app.router.navs.slice(before).some((n) => n.to === headersPath(null) && !n.replace),
      `choosing "${w.X248[1]}" pushes a history entry to ${headersPath(null)}; at ${app.router.here()}`);
    const reads = integrationCalls(app);
    assert(reads.length === 1 && reads[0].query.get('pov') === 'everyone' && !reads[0].query.has('tapestry'),
      `it reads GET ${API}concept-integration?pov=everyone once; got ${show(reads.map((c) => c.url))}`);
    const cur2 = all(tree, (x) => x.props && x.props['aria-current'] === 'page' && flat(vtext(x)) === w.X248[1])[0];
    const back2 = linkNamed(tree, w.X248[0]);
    assert(cur2 && back2 && back2.props.href === PICTURE, `"${w.X248[1]}" is now current and "${w.X248[0]}" links to ${PICTURE}`);
    assert(hasText(tree, w.X249[0]) && !hasText(tree, w.X185[0]), `X249 "${w.X249[0]}" stands in the place of X185`);
    assert(inputLabelled(tree, w.X79[0]), `the filter "${w.X79[0]}" (X79) stands under it`);
    const box = boxOf(tree, fill(w.L8, { name: w.theWholeGraph }));
    assert(box && hostOf(box), `the focusable scroll box is named "${fill(w.L8, { name: w.theWholeGraph })}" (L8) and holds the host`);

    app.router.back();
    await calm(app);
    assert(app.router.here() === PICTURE && hasText(app.env.tree, w.X185[0]) && !hostOf(app.env.tree),
      `Back returns to "${w.X248[0]}"`);
  });

  await withApp(headersPath(null), {}, 'HP1 reopened', async (app) => {
    assert(integrationCalls(app).length === 1 && !app.calls.some((c) => c.op === 'picture') && hostOf(app.env.tree),
      `opening ${headersPath(null)} opens "${w.X248[1]}" at once and does not read graph picture; got ${show(app.calls.map((c) => c.op).filter(Boolean))}`);
  });

  const bot = TAPESTRIES['bot team'];
  await withApp(`${PICTURE}?graph=${bot}`, {}, 'HP1 tapestry', async (app) => {
    const link = linkNamed(app.env.tree, w.X248[1]);
    assert(link && link.props.href === headersPath(bot), `inside a tapestry "${w.X248[1]}" keeps graph: ${headersPath(bot)}; got ${show(link && link.props.href)}`);
    await press(app, link, `"${w.X248[1]}" in a tapestry`);
    const reads = integrationCalls(app);
    assert(reads.length === 1 && reads[0].query.get('pov') === 'everyone' && reads[0].query.get('tapestry') === bot,
      `inside a tapestry it reads concept-integration?pov=everyone&tapestry={key}; got ${show(reads.map((c) => c.url))}`);
    assert(boxOf(app.env.tree, fill(w.L8, { name: 'bot team' })), `the box is named "${fill(w.L8, { name: 'bot team' })}"`);
  });
});

test('HP2: the whole graph draws 92 cards and 84 lines by kind on a host of 5,304 by 3,856, X184 on seven cards and X258 on concept header, the band with X259 and X260; bot team and physics as the clickable page; the CSS dashes, tokens only, no transition', async () => {
  const w = W();
  await withApp(headersPath(null), {}, 'HP2 whole graph', async (app) => {
    const tree = app.env.tree;
    const host = hostOf(tree);
    assert(host && px(host.props.style.width) === 5304 && px(host.props.style.height) === 3856,
      `the host is 5,304 by 3,856 px (story check figures); got ${show(host && host.props.style)}`);
    const cards = cardsOf(host);
    assert(cards.length === 92 && cards.every((c) => hasText(c, w.X183[0]) && placeOf(c)[2] === 312),
      `92 cards, each 312 px wide with the role "${w.X183[0]}" (X183); got ${cards.length}`);
    const answer = FX.answer('whole');
    for (const c of answer.concepts) assert(cardFor(host, c.name), `a card for ${c.name}, its name a button`);
    const lines = linesOf(host);
    const by = (t) => lines.filter((l) => l.props['data-type'] === t).length;
    assert(lines.length === 84 && by('SUBSUMES') === 27 && by('HAS_INSTANCE') === 9 && by('PROVIDES_VALUES_FOR') === 48,
      `84 lines, each with its kind in data-type: 27 SUBSUMES, 9 HAS_INSTANCE, 48 PROVIDES_VALUES_FOR; got ${show({ n: lines.length, S: by('SUBSUMES'), H: by('HAS_INSTANCE'), P: by('PROVIDES_VALUES_FOR') })}`);
    assert(targetsOf(host).length === 84, `one line target for each line; got ${targetsOf(host).length}`);
    const own = answer.lines.filter((l) => l.from === l.to);
    for (const l of own) {
      const nm = nameOfKey(answer)(l.from);
      const b = buttonNamed(host, ownName(w, l, nm));
      assert(b && flat(vtext(b)) === ownWords(w, l), `${nm} carries "${ownWords(w, l)}" named "${ownName(w, l, nm)}" (X184 L24, X258 L28)`);
    }
    const band = fill(w.X259[0], { n: 28 });
    assert(hasText(host, band) && hasText(host, w.X260[0]), `the band stands under "${band}" (X259) and "${w.X260[0]}" (X260)`);
    assert(all(host, (x) => hasClass(x, 'explorer-headers-band-rule')).length === 1, 'a hairline rule stands over the band');
  });

  await withApp(headersPath(TAPESTRIES['bot team']), {}, 'HP2 bot team', async (app) => {
    const host = hostOf(app.env.tree);
    assert(host && px(host.props.style.width) === 1224 && px(host.props.style.height) === 456 && cardsOf(host).length === 6,
      `bot team: 1,224 by 456 px and six cards; got ${show(host && host.props.style)}, ${host && cardsOf(host).length}`);
    const lines = linesOf(host);
    assert(lines.length === 9 && lines.every((l) => l.props['data-type'] === 'PROVIDES_VALUES_FOR'), `bot team: nine PROVIDES_VALUES_FOR lines; got ${lines.length}`);
    for (const n of ['grok bot', 'memory fact', 'ruling']) assert(visibleAll(cardFor(host, n), (x) => isButton(x) && nameOf(x).endsWith(`, ${n}`)).length === 1, `${n} carries X184`);
    assert(all(host, (x) => hasClass(x, 'explorer-headers-band-rule')).length === 0, 'bot team has no band');
  });

  await withApp(headersPath(TAPESTRIES.physics), {}, 'HP2 physics', async (app) => {
    const host = hostOf(app.env.tree);
    assert(host && px(host.props.style.width) === 816 && px(host.props.style.height) === 444, `physics: 816 by 444 px; got ${show(host && host.props.style)}`);
    assert(linesOf(host).length === 2 && hasText(host, w.X259[1]) && !hasText(host, w.X260[0]),
      `physics: two lines, physics stub under "${w.X259[1]}" (X259, its singular), and no X260 since no count folds`);
  });

  const css = fs.readFileSync(CSS_FILE, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]*explorer-headers[^{}]*)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  assert(rules.length > 0, `explorer.css styles the picture under .explorer-headers-* classes (${ADR} Decision 5)`);
  const loose = rules.filter((r) => !r.sel.split(',').every((s) => /^\.explorer[\s.[:]/.test(s.trim())));
  assert(loose.length === 0, `every rule of the picture sits under .explorer; these do not: ${show(loose.map((r) => r.sel).slice(0, 3))}`);
  assert(rules.some((r) => /HAS_INSTANCE/.test(r.sel) && /stroke-dasharray:\s*2 4/.test(r.body)) && rules.some((r) => /PROVIDES_VALUES_FOR/.test(r.sel) && /stroke-dasharray:\s*6 6/.test(r.body)),
    'HAS_INSTANCE lines take stroke-dasharray 2 4 and PROVIDES_VALUES_FOR 6 6, by data-type (D70)');
  const bad = rules.filter((r) => /transition|animation/.test(r.body) || /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(r.body));
  assert(bad.length === 0, `the picture's rules hold tokens only and no transition or animation (B35); these do not: ${show(bad.map((r) => r.sel))}`);
});

test('HP3: word reads "subsumes 61 concepts" (L27) over X254 and concept header "has 91 concepts as instances" over X255, as toggle buttons; none arrives; concept header\'s rows run count, line of names, X258', async () => {
  const w = W();
  await withApp(headersPath(null), {}, 'HP3', async (app) => {
    const host = hostOf(app.env.tree);
    const word = buttonNamed(host, fill(w.L27, { name: 'word', words: fill(w.X252[0], { n: 61 }) }));
    assert(word && flat(vtext(word)) === fill(w.X252[0], { n: 61 }) && String(word.props['aria-pressed']) === 'false',
      `word's count reads "${fill(w.X252[0], { n: 61 })}", a toggle button named by L27; got ${show(word && word.props)}`);
    assert(hasClass(word, 'explorer-headers-count'), `a count carries explorer-headers-count (36 px, body-small, --text-link) (${PLAN})`);
    assert(hasText(cardFor(host, 'word'), fill(w.X254[0], { name: 'word', names: 'graperank, ruling, web of trust' })), 'word\'s card names the three it leaves out (X254)');
    const ch = buttonNamed(host, fill(w.L27, { name: 'concept header', words: fill(w.X252[1], { n: 91 }) }));
    const chCard = cardFor(host, 'concept header');
    const none = fill(w.X255[1], { name: 'concept header' });
    assert(ch && hasText(chCard, none), `concept header reads "${fill(w.X252[1], { n: 91 })}" over "${none}" (X255)`);
    const counts = all(host, (x) => hasClass(x, 'explorer-headers-count'));
    assert(counts.length === 2, `two counts and no arriving one; got ${counts.length}`);
    const at = orderOf(chCard);
    const names = visibleAll(chCard, (x) => flat(vtext(x)) === none && !(x.children || []).some((c) => typeof c !== 'string' && flat(vtext(c)) === none))[0];
    const self = buttonNamed(chCard, fill(w.L28, { words: w.X258[0], concept: 'concept header' }));
    assert(at.get(ch) < at.get(names) && at.get(names) < at.get(self), 'concept header\'s rows run: its count, its line of names, then X258');
  });
});

test('HP4: selecting a concept, a line, a count or an own-line button lights, dims, mutes or tints as the entry gives, and opens its preview: X265 with X266 and X267, X264 with RT14 to RT17 and X268 rows, L27 with its concepts; "Close" on each, and "Open" to the concept\'s page on a selected concept\'s preview alone (review round 1, Amendment 2)', async () => {
  const w = W();
  const answer = FX.answer('whole');
  const nm = nameOfKey(answer);
  const drawn = drawnLines('whole');
  const k = FX.headerKey;
  const lineIs = (l, t, a, b) => l.type === t && l.from === k(a) && l.to === k(b);
  // By visible text: the panel's Close is named AN5 ("Close the preview") and an Open link AN4 ("Open {name}").
  const shows = (panel, pred, s) => visibleAll(panel, (x) => pred(x) && flat(vtext(x)) === s).length > 0;
  const noOpen = (where, panel) => {
    assert(panel && shows(panel, isButton, w.X194[1]), `${where}: the preview has "${w.X194[1]}"`);
    assert(!shows(panel, isButton, w.X194[0]) && !shows(panel, isLink, w.X194[0]), `${where}: the preview has no "${w.X194[0]}" (X194)`);
  };
  // Review round 1, Blocking 2 (ADR Amendment 2; the design guide's Preview panel entry, and B14: a concept selected in
  // "Concept headers only" is "the same as a concept", whose preview has "Open"): the link leads to the concept's page.
  const hasOpen = (where, panel, name, key) => {
    assert(panel && shows(panel, isButton, w.X194[1]), `${where}: the preview has "${w.X194[1]}"`);
    const open = visibleAll(panel, (x) => isLink(x) && flat(vtext(x)) === w.X194[0]);
    assert(open.length === 1,
      `${where}: the preview has one link "${w.X194[0]}" (X194), as a concept's preview does (${REVIEW}, Blocking 2; ${ADR} Amendment 2; ${GUIDE}, Preview panel and B14); got ${open.length}`);
    assert(open[0].props['aria-label'] === fill(w.AN4, { name }),
      `${where}: "${w.X194[0]}" is named "${fill(w.AN4, { name })}" (AN4); got ${show(open[0].props['aria-label'])}`);
    const href = String(open[0].props.href || '');
    assert(href.split('?')[0] === `${CONCEPT}${key}`,
      `${where}: "${w.X194[0]}" leads to the concept's page ${CONCEPT}${key}, its overview (X194, B25); got ${show(href)}`);
  };
  await withApp(headersPath(null), {}, 'HP4', async (app) => {
    let tree = await press(app, buttonNamed(hostOf(app.env.tree), 'dog breed'), 'dog breed');
    let host = hostOf(tree);
    assert(pressed(buttonNamed(host, 'dog breed')), 'the card name is a toggle button, pressed once selected');
    const mine = drawn.map((l, i) => (l.from === k('dog breed') || l.to === k('dog breed') ? i : -1)).filter((i) => i >= 0);
    const lines = linesOf(host);
    assert(mine.length === 2 && mine.every((i) => hasClass(lines[i], 'is-lit')) && lines.filter((l, i) => !mine.includes(i)).every((l) => hasClass(l, 'is-dim')),
      `dog breed's two lines light (is-lit) and every other line dims (is-dim); lines are drawn in their order (${PLAN})`);
    for (const n of ['dog breed', 'dog', 'irish setter']) assert(!hasClass(cardFor(host, n), 'is-muted'), `${n} keeps its name`);
    assert(hasClass(cardFor(host, 'grok bot'), 'is-muted'), 'a card no lit line joins is muted (is-muted)');
    let panel = previewOf(tree);
    const block = (label, names) => {
      const lab = visibleAll(panel, (x) => flat(vtext(x)) === label)[0];
      assert(lab, `the preview's block names "${label}"`);
      for (const n of names) assert(linkNamed(panel, n), `under "${label}" stands the link ${n}`);
    };
    assert(panel && hasText(panel, w.X265[0]), `dog breed's preview holds "${w.X265[0]}" (X265)`);
    block(w.X265[3], ['irish setter']);
    block(w.X265[5], ['dog']);
    hasOpen('a selected concept, dog breed', panel, 'dog breed', k('dog breed'));

    tree = await press(app, buttonNamed(hostOf(tree), 'word'), 'word');
    panel = previewOf(tree);
    assert(hasText(panel, w.X265[1]) && hasText(panel, fill(w.X267[0], { n: 61 })), `word's preview puts "${fill(w.X267[0], { n: 61 })}" (X267) under "${w.X265[1]}"`);
    tree = await press(app, buttonNamed(hostOf(tree), 'class thread'), 'class thread');
    assert(hasText(previewOf(tree), w.X266[0]), `a concept with no line of its own reads "${w.X266[0]}" (X266)`);

    // A line: schema only, property, SUBSUMES, HAS_INSTANCE.
    const checkLine = async (t, a, b, sentenceId) => {
      const i = drawn.findIndex((l) => lineIs(l, t, a, b));
      assert(i >= 0, `the fixture draws ${t} from ${a} to ${b}`);
      const l = drawn[i];
      tree = await press(app, buttonNamed(hostOf(app.env.tree), targetName(w, l, nm)), `the target of ${a} ${t} ${b}`);
      host = hostOf(tree);
      const ls = linesOf(host);
      assert(hasClass(ls[i], 'is-lit') && ls.filter((x) => hasClass(x, 'is-lit')).length === 1, `${a} ${t} ${b}: its line alone lights`);
      panel = previewOf(tree);
      assert(hasText(panel, headOf(w, l, nm)) && hasText(panel, sentenceOf(w, l, nm)) && hasText(panel, w.X268[0]),
        `${a} ${t} ${b}: the preview holds X264 "${headOf(w, l, nm)}", ${sentenceId} "${sentenceOf(w, l, nm)}" and "${w.X268[0]}"`);
      for (const s of l.routes.flat()) {
        const label = fill(w.L30, { type: s.type, from: s.from.name, to: s.to.name });
        const link = linkNamed(panel, label);
        assert(link && flat(vtext(link)) === s.type && link.props.href === `/explorer/relationship/${s.type}/${s.from.tapestryKey}/${s.to.tapestryKey}`,
          `${a} ${t} ${b}: a row's link reads ${s.type}, named "${label}" (L30), to its relationship page; got ${show(link && link.props)}`);
        assert(hasText(panel, stepSentence(w, s, l, nm)), `${a} ${t} ${b}: the row's sentence "${stepSentence(w, s, l, nm)}"`);
      }
      noOpen(`a line ${t}`, panel);
    };
    await checkLine('PROVIDES_VALUES_FOR', 'dog breed', 'dog', 'RT17');
    await checkLine('PROVIDES_VALUES_FOR', 'grok bot', 'memory fact', 'RT16');
    await checkLine('SUBSUMES', 'dog', 'irish setter', 'RT14');
    await checkLine('HAS_INSTANCE', 'dog breed', 'irish setter', 'RT15');

    // A count.
    const countName = fill(w.L27, { name: 'word', words: fill(w.X252[0], { n: 61 }) });
    tree = await press(app, buttonNamed(hostOf(tree), countName), 'word\'s count');
    host = hostOf(tree);
    const stands = answer.lines.filter((l) => l.type === 'SUBSUMES' && l.from === k('word')).map((l) => nm(l.to));
    assert(pressed(buttonNamed(host, countName)) && stands.every((n) => hasClass(cardFor(host, n), 'is-tinted')),
      'the count is pressed and the 61 cards it stands for take the tint (is-tinted)');
    assert(cardsOf(host).filter((c) => hasClass(c, 'is-muted')).length === 92 - 61 - 1 && !hasClass(cardFor(host, 'word'), 'is-muted'),
      'every other card is muted but word\'s own');
    panel = previewOf(tree);
    assert(hasText(panel, countName) && hasText(panel, fill(w.X254[0], { name: 'word', names: 'graperank, ruling, web of trust' })),
      `the count's preview is titled "${countName}" (L27) over its line of names`);
    const links = visibleAll(panel, isLink).map((a) => flat(vtext(a))).filter((t2) => stands.includes(t2));
    assert(show(links) === show([...stands].sort((x, y) => x.localeCompare(y))), `then the 61 concepts it stands for in name order, each a link; got ${links.length}`);
    noOpen('a count', panel);

    // Own-line buttons.
    const gb = answer.lines.find((l) => l.from === k('grok bot') && l.to === k('grok bot'));
    tree = await press(app, buttonNamed(hostOf(tree), ownName(w, gb, 'grok bot')), 'grok bot\'s X184');
    panel = previewOf(tree);
    assert(hasText(panel, ownName(w, gb, 'grok bot')), 'X184\'s preview is titled by L24');
    for (const s of gb.routes.flat()) assert(hasText(panel, stepSentence(w, s, gb, nm)), `X184's preview shows "${stepSentence(w, s, gb, nm)}" (RT1)`);
    noOpen('X184', panel);
    const chl = answer.lines.find((l) => l.from === k('concept header') && l.to === k('concept header'));
    tree = await press(app, buttonNamed(hostOf(tree), ownName(w, chl, 'concept header')), 'concept header\'s X258');
    panel = previewOf(tree);
    const s0 = chl.routes[0][chl.routes[0].length - 1];
    assert(hasText(panel, ownName(w, chl, 'concept header')) && linkNamed(panel, fill(w.L30, { type: 'HAS_ELEMENT', from: s0.from.name, to: s0.to.name })) && hasText(panel, stepSentence(w, s0, chl, nm)),
      'X258\'s preview is titled by L28 and lists its HAS_ELEMENT (L30, RT4)');
    noOpen('X258', panel);
  });
});

test('HP5: the filter mutes cards in place; the foot runs X250 with three sample lines, X181, X180, L9 over X251 pressed, X263 with "Open Concepts"; unpressing HAS_INSTANCE hides its lines, its count with its names and X258, and keeps every card\'s place and size', async () => {
  const w = W();
  await withApp(headersPath(null), {}, 'HP5', async (app) => {
    const places = () => cardsOf(hostOf(app.env.tree)).map(placeOf);
    const before = places();
    await type(app, inputLabelled(app.env.tree, w.X79[0]), 'physics');
    let host = hostOf(app.env.tree);
    assert(show(places()) === show(before), 'filtering keeps every card in its place');
    assert(!hasClass(cardFor(host, 'physics note'), 'is-muted') && hasClass(cardFor(host, 'dog'), 'is-muted'), 'cards whose names do not match are muted (is-muted)');
    await type(app, inputLabelled(app.env.tree, w.X79[0]), '');

    const tree = app.env.tree;
    const foot = all(tree, (x) => hasClass(x, 'explorer-picture-foot'))[0];
    assert(foot, 'the foot stands under the box (explorer-picture-foot)');
    const at = orderOf(foot);
    const textAt = (s) => { const x = visibleAll(foot, (y) => flat(vtext(y)) === s).pop(); return x ? at.get(x) : -1; };
    const marks = [...w.X250, w.X181[0], w.L9[0]].map(textAt);
    assert(marks.every((m) => m >= 0) && marks.every((m, i) => i === 0 || marks[i - 1] < m), `the foot runs X250's four items, X181, then L9, in order; got ${show(marks)}`);
    const samples = all(foot, (x) => x.type === 'svg' && isHidden(x));
    assert(samples.length >= 3, 'a sample of each line, with its head, stands beside the first three items of X250');
    for (const b of w.X180.slice(0, 3)) assert(buttonNamed(foot, b), `"${b}" stands in the foot (X180)`);
    const kinds = w.X251.map((t) => buttonNamed(foot, t));
    assert(kinds.every((b) => pressed(b) && hasClass(b, 'mono')), `X251's three choice buttons stand in mono, all pressed as the picture opens; got ${show(kinds.map((b) => b && b.props['aria-pressed']))}`);
    const x263 = visibleAll(foot, (x) => flat(vtext(x)).startsWith(w.X263[0]))[0];
    const open = linkNamed(foot, fill(w.X45[1], { table: w.X172[0] }));
    assert(x263 && open && open.props.href === CONCEPTS && at.get(x263) > textAt(w.L9[0]), `last, "${w.X263[0]}" (X263) with the link "${fill(w.X45[1], { table: w.X172[0] })}" to ${CONCEPTS}`);

    const sizes = places();
    await press(app, buttonNamed(foot, 'HAS_INSTANCE'), 'HAS_INSTANCE');
    host = hostOf(app.env.tree);
    assert(!pressed(buttonNamed(app.env.tree, 'HAS_INSTANCE')), 'HAS_INSTANCE is unpressed');
    assert(linesOf(host).every((l) => l.props['data-type'] !== 'HAS_INSTANCE') && linesOf(host).length === 75, `its nine lines hide; ${linesOf(host).length} lines stay`);
    assert(!buttonNamed(host, fill(w.L27, { name: 'concept header', words: fill(w.X252[1], { n: 91 }) })) && !hasText(host, fill(w.X255[1], { name: 'concept header' })),
      'concept header\'s count hides with its line of names');
    assert(!buttonNamed(host, fill(w.L28, { words: w.X258[0], concept: 'concept header' })), 'X258 hides');
    assert(show(places()) === show(sizes), 'every card keeps its size and its place');
  });
});

test('HP6: "Fit all" draws one image named L29 with a mark for each card and a line for each line, no head and no control, the selected concept\'s name under its mark; "Reading size" returns', async () => {
  const w = W();
  await withApp(headersPath(null), {}, 'HP6', async (app) => {
    await press(app, buttonNamed(hostOf(app.env.tree), 'dog'), 'dog');
    const tree = await press(app, buttonNamed(app.env.tree, w.X180[2]), `"${w.X180[2]}"`);
    const name = fill(w.L29, { n: 92, name: w.theWholeGraph });
    const plot = all(tree, (x) => x.type === 'svg' && x.props['aria-label'] === name)[0];
    assert(plot && plot.props.role === 'img', `"${w.X180[2]}" draws <svg role="img" aria-label="${name}"> (L29)`);
    const marks = all(plot, (x) => hasClass(x, 'explorer-headers-fit-mark'));
    const lines = all(plot, (x) => hasClass(x, 'explorer-headers-fit-line'));
    assert(marks.length === 92 && lines.length === 84, `a mark for each card and a line for each drawn line; got ${marks.length} and ${lines.length}`);
    assert(all(plot, (x) => hasClass(x, 'explorer-headers-head') || x.type === 'marker').length === 0, 'its lines have no head (D72)');
    assert(all(plot, (x) => isButton(x) || isLink(x) || x.props.tabIndex !== undefined).length === 0, 'its marks and lines are no controls');
    assert(lines.filter((l) => hasClass(l, 'is-lit')).length === drawnLines('whole').filter((l) => l.from === FX.headerKey('dog') || l.to === FX.headerKey('dog')).length,
      'the selected concept\'s lines are lit');
    assert(all(plot, (x) => x.type === 'text' && flat(vtext(x)) === 'dog').length === 1, 'the selected concept\'s name stands under its mark');
    assert(!buttonNamed(tree, w.X180[2]) && buttonNamed(tree, w.X180[3]), `"${w.X180[2]}" is current text and "${w.X180[3]}" a button`);
    const back = await press(app, buttonNamed(tree, w.X180[3]), `"${w.X180[3]}"`);
    assert(hostOf(back) && buttonNamed(back, w.X180[2]), `"${w.X180[3]}" returns to the cards`);
  });
});

test('HP7: Tab runs through the cards in name order (name, counts, own-line buttons), then the line targets in the lines\' order, each named L26; that order is the lib\'s tabOrder (review round 1, N9)', async () => {
  const w = W();
  const answer = FX.answer('whole');
  const nm = nameOfKey(answer);
  const want = [];
  for (const c of answer.concepts) {
    want.push(c.name);
    if (c.name === 'concept header') want.push(fill(w.L27, { name: c.name, words: fill(w.X252[1], { n: 91 }) }));
    if (c.name === 'word') want.push(fill(w.L27, { name: c.name, words: fill(w.X252[0], { n: 61 }) }));
    for (const l of answer.lines.filter((x) => x.from === c.tapestryKey && x.to === c.tapestryKey)) want.push(ownName(w, l, c.name));
  }
  for (const l of drawnLines('whole')) want.push(targetName(w, l, nm));
  await withApp(headersPath(null), {}, 'HP7', async (app) => {
    const host = hostOf(app.env.tree);
    const got = buttonsIn(host).filter((b) => b.props.tabIndex === undefined || Number(b.props.tabIndex) >= 0).map(nameOf);
    const first = want.findIndex((x, i) => got[i] !== x);
    assert(got.length === want.length && first === -1, `Tab order inside the host (B22, B35): ${want.length} stops; ${got.length} found, first difference at ${first}: want ${show(want[first])}, got ${show(got[first])}`);
    assert(all(host, (x) => x.props && Number(x.props.tabIndex) > 0).length === 0, 'no piece sets a positive tabIndex');
    const t = targetsOf(host)[0];
    assert(t && nameOf(t) === want[want.length - drawnLines('whole').length] && !vtext(t).trim() && placeOf(t)[2] === 44 && placeOf(t)[3] === 44,
      'a line target is 44 by 44 px, named L26 and no other name');

    // Review round 1, N9: the lib's tabOrder (Decision 4), from the answer the page renders, is the DOM's order.
    delete require.cache[require.resolve(LIB_FILE)];
    const M = require(LIB_FILE);
    assert(typeof M.tabOrder === 'function', `src/lib/explorerHeadersPicture.js exports tabOrder (${ADR} Decision 4; ${REVIEW}, N9)`);
    const folds = M.foldHubs(answer.concepts, answer.lines);
    const layout = M.layoutHeadersPicture({ concepts: answer.concepts, lines: answer.lines, folds });
    const stops = M.tabOrder({ concepts: answer.concepts, folds, layout });
    const stopName = (s) => {
      if (s.kind === 'concept') return nm(s.key);
      if (s.kind === 'count') {
        const c = folds.counts.find((x) => x.concept === s.concept && x.type === s.type && x.dir === s.dir);
        const words = c && fill((c.dir === 'leaving' ? w.X252 : w.X253)[KIND[c.type]], { n: c.n.toLocaleString('en-US') });
        return c ? fill(w.L27, { name: nm(c.concept), words }) : `(no count ${show(s)})`;
      }
      if (s.kind === 'own') {
        const o = folds.own.find((x) => x.concept === s.concept && x.type === s.type);
        return o ? ownName(w, o.line, nm(o.concept)) : `(no own line ${show(s)})`;
      }
      if (s.kind === 'line') return folds.drawn[s.index] ? targetName(w, folds.drawn[s.index], nm) : `(no line ${show(s)})`;
      return `(unknown stop ${show(s)})`;
    };
    const fromLib = stops.map(stopName);
    const firstLib = fromLib.findIndex((x, i) => got[i] !== x);
    assert(fromLib.length === got.length && firstLib === -1,
      `the DOM's order of the picture's controls is tabOrder's (${ADR} Decision 4; ${REVIEW}, N9): ${fromLib.length} stops from tabOrder, ${got.length} in the DOM, first difference at ${firstLib}: tabOrder ${show(fromLib[firstLib])}, DOM ${show(got[firstLib])}`);
  });
});

test('HP8: X189 over three bars while it reads; X262 with "Open Concepts" and "Try again", which reads again; X190 for a tapestry with no concept; L16 for a whole graph with none; X261 with no rule when no line is drawn; 403 reaches the gate', async () => {
  const w = W();
  const held = hold();
  await withApp(headersPath(null), { integration: [held] }, 'HP8 reading', async (app) => {
    const tree = app.env.tree;
    const drawing = fill(w.X189[0], { name: w.theWholeGraph });
    assert(visibleAll(tree, (x) => x.props.role === 'status').some((s) => flat(vtext(s)) === drawing), `role="status" holds "${drawing}" (X189)`);
    assert(all(tree, (x) => hasClass(x, 'explorer-picture-bar')).length === 3, 'over three still bars');
    assert(!inputLabelled(tree, w.X79[0]) && !hostOf(tree) && !hasText(tree, w.L9[0]), 'the filter row, the box and the foot wait');
    assert(hasText(tree, w.X172[2]) && all(tree, (x) => x.props && x.props['aria-current'] === 'page' && flat(vtext(x)) === w.X248[1]).length === 1, 'the head stays, with the choice links');
    held.release(ok(FX.answer('whole')));
    await calm(app);
    assert(hostOf(app.env.tree), 'the picture draws once the read answers');
  });

  await withApp(headersPath(null), { integration: [FAIL, ok(FX.answer('whole'))] }, 'HP8 failed', async (app) => {
    const alert = visibleAll(app.env.tree, (x) => x.props.role === 'alert').find((a) => flat(vtext(a)).includes(w.X262[0]));
    assert(alert, `role="alert" holds "${w.X262[0]}" (X262)`);
    const open = linkNamed(app.env.tree, fill(w.X45[1], { table: w.X172[0] }));
    assert(open && open.props.href === CONCEPTS, `with the link "${fill(w.X45[1], { table: w.X172[0] })}"`);
    await press(app, buttonNamed(alert, w.X33[0]), `"${w.X33[0]}"`);
    assert(integrationCalls(app).length === 2 && hostOf(app.env.tree), `"${w.X33[0]}" reads again and draws the picture`);
  });

  await withApp(headersPath(TAPESTRIES.empty), {}, 'HP8 empty tapestry', async (app) => {
    assert(flat(vtext(app.env.tree)).includes(w.X190[0]) && !hostOf(app.env.tree), `a tapestry with no concept reads "${w.X190[0]}" (X190)`);
  });
  await withApp(headersPath(null), { integration: [ok({ pov: FX.POV, kept: 0, leftOut: 0, tapestry: null, concepts: [], lines: [] })] }, 'HP8 empty graph', async (app) => {
    const tree = app.env.tree;
    assert(hasText(tree, w.L16[0]) && hasText(tree, fill(w.L16[1], { graph: w.graph })) && linkNamed(tree, fill(w.X45[1], { table: w.X172[0] })),
      'a whole graph with no concept shows L16 with "this graph" and "Open Concepts"');
  });
  await withApp(headersPath(TAPESTRIES['reading list']), {}, 'HP8 no lines', async (app) => {
    const host = hostOf(app.env.tree);
    assert(host && hasText(host, w.X261[0]) && linesOf(host).length === 0 && cardsOf(host).length === 3, `three cards under "${w.X261[0]}" (X261) and no line`);
    assert(all(host, (x) => hasClass(x, 'explorer-headers-band-rule')).length === 0 && !hasText(host, fill(w.X259[0], { n: 3 })), 'with no rule and no X259 (D74)');
    assert(show(cardsOf(host).map((c) => placeOf(c)[0])) === show([48, 408, 768]), 'every card in name order, in one row');
  });
  await withApp(headersPath(null), { integration: [{ status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } }] }, 'HP8 403', async (app) => {
    assert(flat(vtext(app.env.tree)).includes(fill(w.X22, { host: HOST })), `a 403 reaches the gate, which reads "${fill(w.X22, { host: HOST })}" (X22)`);
  });
});

// ── HP9 to HP15: review round 1 ──────────────────────────────────────────────────────────────────────────────────

test('HP9 (review round 1): the previews of a line and of X258 carry no kind caption, as the count\'s carries none', async () => {
  const w = W();
  const answer = FX.answer('whole');
  const nm = nameOfKey(answer);
  const k = FX.headerKey;
  const noKind = (where, panel) => {
    const kinds = all(panel, (x) => hasClass(x, 'explorer-preview-kind'));
    assert(kinds.length === 0 && !hasText(panel, w.K20),
      `${where}: the preview carries no kind caption; B14 gives these lines, worked out and never stored (D63), no kind word, as the count's preview has none (${REVIEW}, N5); got ${show(kinds.map((x) => flat(vtext(x))))}`);
  };
  await withApp(headersPath(null), {}, 'HP9', async (app) => {
    const l = drawnLines('whole').find((x) => x.type === 'SUBSUMES' && x.from === k('dog') && x.to === k('irish setter'));
    let tree = await press(app, buttonNamed(hostOf(app.env.tree), targetName(w, l, nm)), 'the target of dog SUBSUMES irish setter');
    let panel = previewOf(tree);
    assert(panel && hasText(panel, headOf(w, l, nm)), `the line's preview opens under "${headOf(w, l, nm)}" (X264)`);
    noKind('a line', panel);

    const chl = answer.lines.find((x) => x.from === k('concept header') && x.to === k('concept header'));
    tree = await press(app, buttonNamed(hostOf(tree), ownName(w, chl, 'concept header')), 'concept header\'s X258');
    panel = previewOf(tree);
    assert(panel && hasText(panel, ownName(w, chl, 'concept header')), `X258's preview opens under "${ownName(w, chl, 'concept header')}" (L28)`);
    noKind('X258', panel);

    const countName = fill(w.L27, { name: 'word', words: fill(w.X252[0], { n: 61 }) });
    tree = await press(app, buttonNamed(hostOf(tree), countName), 'word\'s count');
    panel = previewOf(tree);
    assert(panel && hasText(panel, countName), `the count's preview opens under "${countName}" (L27)`);
    noKind('a count', panel);
  });
});

test('HP10 (review round 1): X265\'s block shows in a selected concept\'s preview while the concept\'s own read is pending, and after it fails', async () => {
  const w = W();
  const k = FX.headerKey;
  const block = (where, panel) => {
    assert(panel && hasText(panel, w.X265[0]),
      `${where}: "${w.X265[0]}" (X265) stands in the preview; it comes from the picture's own answer, and a failure of one part leaves the rest readable (B34; ${REVIEW}, N7)`);
    for (const [label, n] of [[w.X265[3], 'irish setter'], [w.X265[5], 'dog']]) {
      assert(hasText(panel, label) && linkNamed(panel, n), `${where}: under "${w.X265[0]}" the label "${label}" with the link ${n} (X265)`);
    }
  };
  const reads = (app) => app.calls.filter((c) => c.op === 'list-concepts' && c.query.get('concept') === k('dog breed'));

  const held = hold();
  await withApp(headersPath(null), { concept: held }, 'HP10 pending', async (app) => {
    try {
      const tree = await press(app, buttonNamed(hostOf(app.env.tree), 'dog breed'), 'dog breed');
      const panel = previewOf(tree);
      assert(reads(app).length === 1, `the preview reads the concept (list-concepts?concept={key}) once; got ${show(reads(app).map((c) => c.url))}`);
      const reading = fill(w.X195[0], { name: 'dog breed' });
      assert(panel && flat(vtext(panel)).includes(reading), `while that read is pending the preview shows "${reading}" (X195)`);
      block('while the concept\'s read is pending', panel);
    } finally {
      held.release(conceptsAnswer(k('dog breed')));
      await calm(app);
    }
  });

  await withApp(headersPath(null), { concept: FAIL }, 'HP10 failed', async (app) => {
    const tree = await press(app, buttonNamed(hostOf(app.env.tree), 'dog breed'), 'dog breed');
    const panel = previewOf(tree);
    assert(reads(app).length === 1, `the preview reads the concept once; got ${show(reads(app).map((c) => c.url))}`);
    const failed = fill(w.X43[0], { name: 'dog breed' });
    assert(panel && flat(vtext(panel)).includes(failed), `after that read fails the preview shows "${failed}" (X43)`);
    block('after the concept\'s read fails', panel);
  });
});

test('HP11 (review round 1): X184\'s preview lists the properties only, one row each, each a link; an ENUMERATES into the concept\'s own JSON Schema node gives no row', async () => {
  const w = W();
  const answer = JSON.parse(JSON.stringify(FX.answer('whole')));
  const nm = nameOfKey(answer);
  const gbKey = FX.headerKey('grok bot');
  const gb = answer.lines.find((l) => l.type === 'PROVIDES_VALUES_FOR' && l.from === gbKey && l.to === gbKey);
  const props = gb.routes.flat().filter((s) => s.toKind === 'property');
  const schemaName = 'JSON schema for the concept of grok bots';
  const schema = { type: 'ENUMERATES', from: gb.routes[0][0].from, to: { tapestryKey: FX.nodeKey(schemaName), name: schemaName }, toKind: 'schema' };
  gb.routes.push([schema]);
  assert(props.length === 1 && gb.properties === 1, 'the crafted answer keeps grok bot\'s one property');
  await withApp(headersPath(null), { integration: [ok(answer)] }, 'HP11', async (app) => {
    const title = ownName(w, gb, 'grok bot');
    const tree = await press(app, buttonNamed(hostOf(app.env.tree), title), 'grok bot\'s X184');
    const panel = previewOf(tree);
    assert(panel && hasText(panel, title), `X184's preview opens under "${title}" (L24)`);
    const rows = visibleAll(panel, (x) => x.type === 'li');
    assert(rows.length === props.length,
      `X184's preview lists each property, one row each, and nothing else (X184 counts properties only; B14; ${REVIEW}, N8): ${props.length} row(s) for ${show(props.map((s) => s.to.name))}; got ${rows.length}: ${show(rows.map((r) => flat(vtext(r))))}`);
    for (const s of props) {
      const link = visibleAll(panel, (x) => isLink(x) && flat(vtext(x)) === s.to.name)[0];
      assert(link && String(link.props.href || '').includes(s.to.tapestryKey), `the property ${s.to.name} is a link to its page (B14: "each property is a link"); got ${show(link && link.props.href)}`);
      assert(hasText(panel, stepSentence(w, s, gb, nm)), `with its sentence "${stepSentence(w, s, gb, nm)}" (RT1)`);
    }
    assert(!visibleAll(panel, isLink).some((a) => flat(vtext(a)) === schemaName || String(a.props.href || '').includes(schema.to.tapestryKey)),
      `the JSON Schema node "${schemaName}" is no row and no link in X184's preview (${REVIEW}, N8; ${ADR} Decision 2: X184 counts properties only)`);
    assert(!flat(vtext(panel)).includes(schemaName) && !hasText(panel, stepSentence(w, schema, gb, nm)), 'and its RT2 sentence does not stand there');
  });
});

test('HP12 (review round 1): the three legend samples of this picture\'s foot carry explorer-headers-legend-sample, and explorer.css gives them butt line ends over the round ends of explorer-picture-legend-sample', async () => {
  await withApp(headersPath(null), {}, 'HP12', async (app) => {
    const foot = all(app.env.tree, (x) => hasClass(x, 'explorer-picture-foot'))[0];
    const samples = all(foot, (x) => x.type === 'svg' && isHidden(x));
    assert(samples.length === 3, `three sample lines stand in the foot (X250); got ${samples.length}`);
    const bad = samples.filter((s) => !hasClass(s, 'explorer-headers-legend-sample') || !hasClass(s, 'explorer-picture-legend-sample'));
    assert(bad.length === 0,
      `each sample <svg> carries explorer-headers-legend-sample beside explorer-picture-legend-sample, so its ends can be butt and the dotted and dashed samples read apart (D70; ${REVIEW}, N4); got ${show(samples.map((s) => s.props.className))}`);
  });
  const rules = cssRules();
  const butt = rules.flatMap((r) => (declOf(r.body, 'stroke-linecap') === 'butt' ? subjectsOn(r, ['explorer-headers-legend-sample', 'explorer-picture-legend-sample']).filter((s) => s.includes('.explorer-headers-legend-sample')).map((sel) => ({ sel, at: r.at })) : []));
  assert(butt.length > 0, `explorer.css has a rule on .explorer-headers-legend-sample with stroke-linecap: butt (${REVIEW}, N4; the canvas's samples take butt ends)`);
  const round = rules.flatMap((r) => (declOf(r.body, 'stroke-linecap') === 'round' ? subjectsOn(r, ['explorer-headers-legend-sample', 'explorer-picture-legend-sample']).map((sel) => ({ sel, at: r.at })) : []));
  const wins = butt.some((b) => round.every((r) => specificity(b.sel) > specificity(r.sel) || (specificity(b.sel) === specificity(r.sel) && b.at > r.at)));
  assert(wins, `the butt rule wins over the round one on the samples: more specific, or as specific and later in the file; butt ${show(butt)}, round ${show(round)}`);
  assert(butt.every((b) => /^\.explorer[\s.]/.test(b.sel)), `the rule sits under .explorer (${ADR} Decision 5); got ${show(butt.map((b) => b.sel))}`);
});

test('HP13 (review round 1): lines of one kind arriving at one concept fold into a count, X253 named L27, over X256 with the names it leaves out, or over X257 when it leaves out none', async () => {
  const w = W();
  // 16 concepts: c01 to c12 each provide values for c00, so c13, c14 and c15 are left out (X256).
  const some = madeUp(16, range(1, 12).map((i) => ['PROVIDES_VALUES_FOR', i, 0]));
  await withApp(headersPath(null), { integration: [ok(some)] }, 'HP13 X256', async (app) => {
    const host = hostOf(app.env.tree);
    const words = fill(w.X253[2], { n: 12 });
    const label = fill(w.L27, { name: 'c00', words });
    const count = buttonNamed(host, label);
    assert(count && flat(vtext(count)) === words && String(count.props['aria-pressed']) === 'false',
      `c00 carries the count "${words}" (X253), a toggle button named "${label}" (L27; ${REVIEW}, N10); got ${show(count && count.props)}`);
    const card = cardFor(host, 'c00');
    assert(card && contains(card, count), 'the count stands on c00\'s card');
    const names = fill(w.X256[2], { name: 'c00', names: 'c13, c14, c15' });
    const line = visibleAll(card, (x) => flat(vtext(x)) === names && !(x.children || []).some((c) => typeof c !== 'string' && flat(vtext(c)) === names))[0];
    const at = orderOf(card);
    assert(line && at.get(count) < at.get(line), `under it stands "${names}" (X256: 5 or fewer in view left out, in name order)`);
    const tree = await press(app, count, 'c00\'s count');
    const panel = previewOf(tree);
    assert(panel && hasText(panel, label) && hasText(panel, names), `its preview is titled "${label}" (L27) over "${names}" (B14)`);
    const links = visibleAll(panel, isLink).map((a) => flat(vtext(a))).filter((t) => /^c\d\d$/.test(t));
    assert(show(links) === show(range(1, 12).map((i) => `c${String(i).padStart(2, '0')}`)), `then the 12 concepts it stands for, in name order, each a link; got ${show(links)}`);
  });

  // 13 concepts: c01 to c12 each have c00 as an instance, and none is left out (X257).
  const none = madeUp(13, range(1, 12).map((i) => ['HAS_INSTANCE', i, 0]));
  await withApp(headersPath(null), { integration: [ok(none)] }, 'HP13 X257', async (app) => {
    const host = hostOf(app.env.tree);
    const words = fill(w.X253[1], { n: 12 });
    const label = fill(w.L27, { name: 'c00', words });
    const count = buttonNamed(host, label);
    assert(count && flat(vtext(count)) === words, `c00 carries the count "${words}" (X253) named "${label}" (L27); got ${show(count && count.props)}`);
    const card = cardFor(host, 'c00');
    const all257 = fill(w.X257[1], { name: 'c00' });
    const line = visibleAll(card, (x) => flat(vtext(x)) === all257 && !(x.children || []).some((c) => typeof c !== 'string' && flat(vtext(c)) === all257))[0];
    const at = orderOf(card);
    assert(card && contains(card, count) && line && at.get(count) < at.get(line), `under c00's count stands "${all257}" (X257: no concept in view left out)`);
  });
});

test('HP14 (review round 1): a line with 2 properties takes RT16\'s plural in its target\'s name (L26) and its preview; a line to itself with 2 properties takes X184\'s plural on the button (L24)', async () => {
  const w = W();
  const answer = madeUp(3, [['PROVIDES_VALUES_FOR', 0, 1, 2], ['PROVIDES_VALUES_FOR', 0, 0, 2]]);
  const nm = nameOfKey(answer);
  const between = answer.lines.find((l) => l.from !== l.to);
  const self = answer.lines.find((l) => l.from === l.to);
  const plural = fill(w.RT16[0], { a: 'c00', n: 2, b: 'c01' });
  await withApp(headersPath(null), { integration: [ok(answer)] }, 'HP14', async (app) => {
    const host = hostOf(app.env.tree);
    const name = targetName(w, between, nm);
    const target = buttonNamed(host, name);
    assert(target && name.endsWith(plural), `the target of c00 PROVIDES_VALUES_FOR c01 is named "${name}" (L26), with RT16's plural "${plural}" (${REVIEW}, N10)`);
    let tree = await press(app, target, 'the target of c00 PROVIDES_VALUES_FOR c01');
    let panel = previewOf(tree);
    assert(panel && hasText(panel, headOf(w, between, nm)) && hasText(panel, plural), `its preview holds "${headOf(w, between, nm)}" (X264) and "${plural}" (RT16)`);
    for (const s of between.routes.flat()) assert(hasText(panel, stepSentence(w, s, between, nm)), `and the row "${stepSentence(w, s, between, nm)}" (RT1)`);

    const words = fill(w.X184[0], { n: 2 });
    const ownLabel = fill(w.L24, { words, concept: 'c00' });
    const own = buttonNamed(hostOf(tree), ownLabel);
    assert(own && flat(vtext(own)) === words, `c00 carries "${words}" (X184's plural), named "${ownLabel}" (L24); got ${show(own && own.props)}`);
    tree = await press(app, own, 'c00\'s X184');
    panel = previewOf(tree);
    assert(panel && hasText(panel, ownLabel), `X184's preview is titled "${ownLabel}" (L24)`);
    for (const s of self.routes.flat()) {
      assert(visibleAll(panel, (x) => isLink(x) && flat(vtext(x)) === s.to.name).length === 1, `X184's preview lists the property ${s.to.name} as a link`);
    }
  });
});

test('HP15 (review round 1): the whole graph\'s box is 640 px high and scrolls, a tapestry\'s has no height limit; the wheel zooms only while focus sits in the box', async () => {
  const w = W();
  const rules = cssRules();
  const declsOn = (box, prop) => rules.filter((r) => subjectsOn(r, classesOf(box)).length).map((r) => declOf(r.body, prop)).filter(Boolean).map((v) => resolveVar(v, rules));
  await withApp(headersPath(null), {}, 'HP15 whole graph', async (app) => {
    const name = fill(w.L8, { name: w.theWholeGraph });
    let box = boxOf(app.env.tree, name);
    assert(box, `the box "${name}" (L8) stands`);
    assert(declsOn(box, 'max-height').includes('640px'),
      `for the whole graph at reading size the box is 640 px high and no higher (${GUIDE}, Picture card, the scroll box; ${REVIEW}, N10): its classes ${show(classesOf(box))} take max-height ${show(declsOn(box, 'max-height'))}`);
    assert(declsOn(box, 'overflow').includes('auto'), `and it scrolls (overflow: auto); got ${show(declsOn(box, 'overflow'))}`);

    const zoomOf = () => { const h = hostOf(app.env.tree); return h ? Number(h.props['data-zoom']) : null; };
    assert(zoomOf() === 1, `the picture opens at 1x; got ${show(zoomOf())}`);
    assert(typeof box.props.onWheel === 'function', 'the box handles the wheel');
    app.doc.activeElement = app.doc.body;
    let prevented = false;
    await box.props.onWheel({ deltaY: -100, preventDefault() { prevented = true; } });
    await calm(app);
    assert(!prevented && zoomOf() === 1, `with focus outside the box the wheel leaves the zoom at 1x and lets the page scroll (B22; ${REVIEW}, N10); got ${show({ prevented, zoom: zoomOf() })}`);
    box = boxOf(app.env.tree, name);
    app.doc.activeElement = { __parentDom: app.domMap.get(box) };
    try {
      await box.props.onWheel({ deltaY: -100, preventDefault() { prevented = true; } });
      await calm(app);
    } finally { app.doc.activeElement = app.doc.body; }
    assert(prevented && zoomOf() === 1.25, `with focus in the box the wheel zooms in a step, to 1.25x, and keeps the page still; got ${show({ prevented, zoom: zoomOf() })}`);
  });

  await withApp(headersPath(TAPESTRIES['bot team']), {}, 'HP15 tapestry', async (app) => {
    const box = boxOf(app.env.tree, fill(w.L8, { name: 'bot team' }));
    assert(box && declsOn(box, 'max-height').length === 0,
      `a tapestry's picture has no height limit (${GUIDE}, "Concept headers only", Size); its box's classes ${show(classesOf(box))} take max-height ${show(box && declsOn(box, 'max-height'))}`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-concept-headers-only #1: the picture "Concept headers only"${NL}`);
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
