'use strict';
/**
 * tapestry-explorer-read #2: the Concepts table in full, rendered in Node from the outside. "Sits under", the rows with
 * no superset, the four filter choices, the description, sorting, the total line and paging, the filter box, the view
 * in the address, the designed states, and the three reads.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.test-plan.md
 *
 * Stack-free. ui/src/pages/explorer/ConceptsTable.jsx is mounted alone, through test/helpers/jsxRender.js, with the
 * props story 1 gives it ({ onReadStatus }). The test stands in for:
 *   - react-router-dom's useSearchParams: the address's search, which a write changes and every write records with its
 *     options (plan, "The page suite's stand-ins"). With `nav.lag` set, a write waits until the test calls
 *     `nav.flush(n)`, as the router applies each write in a transition and the page reads the address late (CT19);
 *   - the design system's Card and Button (ds/), as story 1's page suite stubs them;
 *   - fetch, which answers graph list-concepts by its query: placement=true, counts=true, or else the names read;
 *   - layout: after each render, each element that takes a ref gets a stand-in node whose scrollHeight is 20 px a line
 *     of 60 characters of its text, and whose clientHeight stops at three lines, so a description over 180 characters
 *     overflows its clamp (ADR Decision 6: the measure defaults to scrollHeight against clientHeight). Each node logs
 *     where its scroll position is set and when it takes focus (LOG), for CT6, CT15 and CT19.
 * Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read at run time.
 *
 * What the plan fixes for this suite to read the page (plan, "Names this plan fixes"):
 *   - a bold name or word is a strong or b element, and the cell or button holds no link;
 *   - each heading cell is a th (or role columnheader) that holds its term and one button, the sort button; the term
 *     is the cell's visible text outside that button;
 *   - the choices are the buttons that carry aria-pressed; the triangle is the button with aria-expanded in a name cell;
 *   - the filter box and "Go to page" are input elements whose label reads X79 and X76: a label element whose htmlFor
 *     is the input's id, a label element around the input, or an element aria-labelledby names; neither has a
 *     placeholder;
 *   - "Go to page" acts on Enter, through the input's onKeyDown or its form's onSubmit;
 *   - the total line is the one visible text that reads as L20, X72, X73, X74, X75 or X77;
 *   - the table writes the address only when the view it shows differs from what the address says, each write with
 *     { replace: true }; a write the address already shows is no write.
 *
 *   CT1  "Sits under": the fifth heading, the five readings, each concept's name bold, no link
 *   CT2  rows with no superset: X92, 0, 0 and 0; two rows that share a name both show; no row shows its author
 *   CT3  the four choices: their words and counts, aria-pressed, All pressed at open, each choice's rows, counts over
 *        the whole table whatever the filter holds, a choice whose count is 0 disabled
 *   CT4  the description: the triangle's names and aria-expanded, the description in the name cell, "Show all" and
 *        "Show less" over a long one, none over a short one, no triangle on a row with no description
 *   CT5  sorting: the heading as the sort button, its arrow and AN3, aria-sort, the first press and the next, ties in
 *        name order, a nameless row and an unread value last either way, Sits under by its words
 *   CT6  the total line and paging: L20, X72 and X75; Previous and Next; thousands with a comma
 *   CT7  "Go to page": over more than 40 pages, after Next, with its label; Enter, past the end, and any other entry
 *   CT8  the filter box: over more than 10 rows, its label and no placeholder; case ignored, every page; X73 and X74;
 *        filtering, a choice or a sort returns to page 1
 *   CT9  the address: each change written with replace and the story's spelling; opening it again shows the same rows;
 *        a part the Explorer cannot read, a page past the end, and a choice whose count is 0, rewritten
 *   CT10 the first read follows the address: a choice waits for placement, a sort by a count for the counts; a failed
 *        placement read under a choice shows X43 with "the counts"
 *   CT11 the reads: names, then placement and counts beside each other, with the queries Decision 3 gives
 *   CT12 while placement reads: a bar in each "Sits under" cell and in the last three choice counts
 *   CT13 placement fails: "Not read", the strip X43 with "the counts", the last three counts absent; Try again repeats
 *        the placement read alone
 *   CT14 a sort that waits for its column: X77, Previous and Next not responding, then sorted
 *   CT15 a filter that matches nothing: X80 and "Clear the filter", which empties the box and keeps the choice; the
 *        filter row stays and the foot is absent
 *   CT16 a table with no rows: L16 and no total line; a click on a row does nothing
 *   CT17 the shape in CSS: the heading row sticky at the top of a box that scrolls both ways
 *   CT18 the wiring: ExplorerTable.jsx exists and ConceptsTable.jsx renders it and reads useSearchParams
 *   CT19 the filter box keeps what is typed while the address follows late, and takes the address only when it changes
 *        from outside
 *   CT20 (story 3) a Name cell is a link to the concept's Overview when its row has a superset, plain text otherwise
 *
 * Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 9; its test plan, "Story 1's and story 2's
 * suites") gives every row names and hasSuperset and the placement answer word, turns CT1's "no link" into a link for
 * each bold concept name, and adds CT20. CT1 and CT20 fail until ConceptsTable.jsx draws the links.
 *
 * Review round 1 added: CT4's "Show all" with aria-expanded, the 44 px space and the inset; CT6's scroll box back at
 * its top after a page turns, and "Next" on the last page still focusable; CT9's other parts of the address kept;
 * CT14 from page 2, with "Previous" checked; CT15's focus on the filter box after "Clear the filter"; and CT19. Before
 * the fix round, CT4, CT6, CT9, CT14, CT15 and CT19 FAIL on those checks.
 *
 * Review round 2 added CT14's filter typed and deleted while the sort waits, and CT19's two writes the page hears of
 * once, with a key for each navigation in the useLocation stand-in. Before its fix round, both FAIL: the held page
 * comes back, and the box stays empty over rows filtered by "concept 002".
 *
 * Corrected at Implementation: CT8 filtered by "concept 00", which every one of the 40 rows holds; it filters by
 * "concept 000", which nine hold.
 *
 * EXPECTED NOW (pre-implementation): every test but CT16 FAILS. Story 1's ConceptsTable.jsx shows four columns, reads
 * names and counts alone, and holds no choice, sort, filter, pager, triangle or address; ExplorerTable.jsx does not
 * exist. CT16 PASSES now and is a guard that must keep holding: story 1 already shows L16 for no rows with no total
 * line, and its rows take no click. The table this story builds must keep both.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, text, all } = require('./helpers/jsxRender');
const { headingWords, arrow } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const TABLE = path.join(ROOT, 'ui/src/pages/explorer/ConceptsTable.jsx');
const SHARED = path.join(ROOT, 'ui/src/pages/explorer/ExplorerTable.jsx');
const CSS = path.join(ROOT, 'ui/src/pages/explorer/explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0002';
const NL = String.fromCharCode(10);
const HOST = 'graph.example.test';
const LIST = '/api/tapestry/graph/list-concepts';
const AUTHOR = '3c'.repeat(32);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

let wordsMemo = null;
function W() {
  if (wordsMemo) return wordsMemo;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    rows.set(cells[0], Object.fromEntries(header.map((h, k) => [h, cells[k]])));
  });
  const words = (id, col = 'Exact text') => {
    const r = rows.get(id);
    if (!r || !(col in r)) throw new Error(`words file: no row ${id} with a column "${col}"`);
    const q = (r[col].match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
    if (!q.length) throw new Error(`words file: row ${id} holds no quoted string in "${col}"`);
    return q;
  };
  const x89 = words('X89')[0];
  const x90 = words('X90')[0];
  wordsMemo = {
    X33: words('X33')[0], X40: words('X40'), X43: words('X43')[0], X70: words('X70'), X71: words('X71'),
    X72: words('X72')[0], X73: words('X73')[0], X74: words('X74')[0], X75: words('X75')[0], L20: words('L20').slice(0, 2),
    X76: words('X76')[0], X77: words('X77')[0], X78: words('X78'), X79: words('X79')[0], X80: words('X80')[0],
    X84: words('X84')[0], X85: words('X85')[0], X86: words('X86'), X87: words('X87'),
    X88: words('X88')[0], X89: x89, X90: x90, X91: words('X91')[0], X92: words('X92')[0],
    AN2: words('AN2', 'Accessible name'), AN3: words('AN3', 'Accessible name').slice(0, 2),
    CLEAR: words('B34', 'Words')[0], COUNTS: words('B34', 'Words')[1],
    L16: words('L16')[0],
    // How X89 and X90 grow a chain (ADR Decision 7): the first step is the part before ", then ", each further step is
    // ", then **{concept}**", and X90 ends with what follows its slot.
    HEAD: x89.slice(0, x89.indexOf(', then ')),
    MORE: x89.slice(x89.indexOf(', then ')),
    OUTSIDE: x90.slice(x90.indexOf('**{concept}**') + '**{concept}**'.length),
  };
  return wordsMemo;
}
const plain = (s) => String(s).split('**').join('');
function fill(template, values) {
  return template.replace(/\{([^{}]+)\}/g, (_, k) => {
    if (!Object.prototype.hasOwnProperty.call(values, k)) throw new Error(`fill: no value for {${k}} in ${show(template)}`);
    return String(values[k]);
  });
}
const n = (x) => x.toLocaleString('en-US');
/** A "Sits under" cell's words, with ** around each bold part (ADR Decision 7). */
function sitsUnder(placement) {
  const w = W();
  const { reading, chain } = placement;
  if (reading === 'is-word') return w.X88;
  if (reading === 'under-none') return w.X91;
  if (reading === 'no-superset') return w.X92;
  const steps = chain.map((s, i) => (i === 0 ? w.HEAD : w.MORE).split('{concept}').join(s.name)).join('');
  return reading === 'outside' ? steps + w.OUTSIDE : steps;
}
/** The bold parts of a string with ** marks, in order. */
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);

// ── rows and answers ───────────────────────────────────────────────────────────────────────────────────────────────

const pl = (reading, ...names) => ({ reading, chain: names.map((name) => ({ tapestryKey: `tk-step-${name}`, name })) });
const UNDER_NONE = pl('under-none');
let made = 0;
/** A row of the fake graph: its node, its counts (null: the counts answer leaves it out) and its placement (likewise). */
function R(name, o = {}) {
  made += 1;
  return {
    key: o.key || `tk-${String(made).padStart(5, '0')}`,
    name,
    description: o.description === undefined ? null : o.description,
    counts: o.counts === undefined ? { sets: 1, properties: 0, elements: 2 } : o.counts,
    placement: o.placement === undefined ? UNDER_NONE : o.placement,
  };
}
const C = (sets, properties, elements) => ({ sets, properties, elements });
/** n rows named "concept 0001" and on, in name order; every third outside the word, the rest under it. */
function many(count, o = {}) {
  return Array.from({ length: count }, (_, i) => R(`concept ${String(i + 1).padStart(4, '0')}`, {
    counts: C(i % 5, i % 3, i),
    placement: i % 3 === 0 ? pl('outside', 'written content') : pl('reaches-word', 'word'),
    ...o,
  }));
}

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
// Story tapestry-explorer-read #3: every row carries names and hasSuperset, and the placement answer carries the concept
// word's key (ADR tapestry-explorer-read/0003 Decision 1).
const WORD_KEY = 'tk-the-word';
const hasSuperset = (r) => !(r.placement && r.placement.reading === 'no-superset');
const nodeOf = (r) => ({ tapestryKey: r.key, name: r.name, address: `39998:${AUTHOR}:${r.key}`, author: AUTHOR, own: false, description: r.description, names: { singular: r.name, plural: null }, hasSuperset: hasSuperset(r) });
/** The address of a concept's Overview (ADR tapestry-explorer-read/0003 Decision 5). */
const overviewOf = (key) => `/explorer/concept/${key}`;
/** The links a "Sits under" cell holds, as [text, href]: each step's name, and the bold "word" (Decision 9). */
function sitsLinks(placement) {
  const { reading, chain } = placement;
  const steps = (chain || []).filter((s) => s.name).map((s) => [s.name, overviewOf(s.tapestryKey)]);
  if (reading === 'is-word' || reading === 'under-none') return [['word', overviewOf(WORD_KEY)]];
  if (reading === 'reaches-word') return steps;
  if (reading === 'outside') return [...steps, ['word', overviewOf(WORD_KEY)]];
  return [];
}
function answer(rows, kind, cursor = null) {
  const concepts = kind === 'names' ? rows.map(nodeOf)
    : kind === 'counts' ? rows.filter((r) => r.counts).map((r) => ({ ...nodeOf(r), counts: { ...r.counts, leftOut: 0 } }))
      : rows.filter((r) => r.placement).map((r) => ({ ...nodeOf(r), placement: r.placement }));
  const data = { pov: { ...POV }, kept: rows.length, leftOut: 0, counted: kind === 'counts', concepts, cursor };
  if (kind === 'placement') data.word = WORD_KEY;
  return { success: true, data };
}
const R500 = { __status: 500, body: { success: false, error: 'graph list-concepts failed', code: 'failed' } };

/** An answer the test holds until it calls release(answer). */
function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
/** A queue of answers, the last one repeating; an item may be a function of the call. */
function seq(x) {
  if (typeof x === 'function') return x;
  const items = Array.isArray(x) ? x.slice() : [x];
  return (call) => {
    const item = items.length > 1 ? items.shift() : items[0];
    return typeof item === 'function' ? item(call) : item;
  };
}
const kindOf = (q) => (q.get('placement') === 'true' ? 'placement' : q.get('counts') === 'true' ? 'counts' : 'names');

function makeFetch(o) {
  const calls = [];
  const routes = {
    names: seq(o.names || (() => answer(o.rows, 'names'))),
    placement: seq(o.placement || (() => answer(o.rows, 'placement'))),
    counts: seq(o.counts || (() => answer(o.rows, 'counts'))),
  };
  async function fetch(input) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    if (u.pathname !== LIST) throw new TypeError(`the test's fetch serves no address ${raw}`);
    const call = { url: raw, query: u.searchParams, kind: kindOf(u.searchParams) };
    calls.push(call);
    let a = routes[call.kind](call);
    if (a && a.__hold) a = await a.promise;
    const s = a && typeof a === 'object' && a.__status !== undefined ? a : { __status: 200, body: a };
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
  return { fetch, calls };
}

// ── the address, the design system and the globals ──────────────────────────────────────────────────────────────────

/** The address's search, as react-router-dom's useSearchParams gives and changes it. */
function makeNav(search) {
  const nav = { params: new URLSearchParams(search), writes: [], version: 0, listeners: new Set() };
  nav.subscribe = (fn) => { nav.listeners.add(fn); return () => nav.listeners.delete(fn); };
  const tell = () => { for (const fn of nav.listeners) fn(); };
  const apply = (v, options, quiet) => {
    const p = new URLSearchParams(v);
    const before = nav.params.toString();
    if (p.toString() === before) return;
    nav.writes.push({ search: p.toString(), options: options === undefined ? null : options });
    nav.params = p;
    nav.version += 1;
    if (!quiet) tell();
  };
  // With lag set, a write waits in the queue; flush(n) applies the first n, or all, in order (CT19). With together,
  // the page hears of them once, after the last, as React renders only the last of several transitions.
  nav.lag = false;
  nav.queue = [];
  nav.set = (next, options) => {
    const v = typeof next === 'function' ? next(new URLSearchParams(nav.params)) : next;
    if (nav.lag) { nav.queue.push([new URLSearchParams(v).toString(), options]); return; }
    apply(v, options);
  };
  nav.flush = (n = Infinity, together = false) => {
    const from = nav.version;
    for (let i = 0; i < n && nav.queue.length; i++) { const [v, options] = nav.queue.shift(); apply(v, options, together); }
    if (together && nav.version !== from) tell();
  };
  return nav;
}
function stubMap(h, ref, nav) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  const anchor = ({ to, children, replace, state, end, ...rest }) => h('a', { ...rest, href: typeof to === 'string' ? to : '#' }, children);
  return {
    'react-router-dom': {
      __esModule: true,
      Link: anchor,
      NavLink: anchor,
      useSearchParams: () => {
        ref.React.useSyncExternalStore(nav.subscribe, () => nav.version);
        return [nav.params, nav.set];
      },
      // Every navigation gets a key of its own, as the router's createLocation gives one (review round 2).
      useLocation: () => ({ pathname: '/explorer/concepts', search: nav.params.toString() ? `?${nav.params}` : '', hash: '', state: null, key: nav.version ? `k${nav.version}` : 'default' }),
      useOutletContext: () => ({}),
      useNavigate: () => (to) => { throw new Error(`the Concepts table navigated to ${show(to)}`); },
    },
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}
/** Where a stand-in node's scroll position was set, and which took focus: { el, top } and { el }. */
const LOG = { scroll: [], focus: [] };
/** After each render, a stand-in node for each element that takes a ref (see the header). */
function attachRefs(tree) {
  for (const el of all(tree, (x) => x.props && x.props.ref)) {
    const t = text(el);
    const lines = Math.max(1, Math.ceil(t.length / 60));
    let top = 0;
    const node = {
      scrollHeight: 20 * lines, clientHeight: 20 * Math.min(lines, 3), offsetHeight: 20 * Math.min(lines, 3), scrollWidth: 300, clientWidth: 300,
      get scrollTop() { return top; },
      set scrollTop(v) { top = v; LOG.scroll.push({ el, top: v }); },
      scrollLeft: 0, value: el.props.value === undefined ? '' : String(el.props.value), style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      focus() { LOG.focus.push({ el }); }, blur() {}, select() {}, scrollIntoView() {},
      scrollTo(x, y) { const v = x && typeof x === 'object' ? x.top : y; top = v; LOG.scroll.push({ el, top: v }); },
      addEventListener() {}, removeEventListener() {},
      contains: () => false, getAttribute: () => null, setAttribute() {}, removeAttribute() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 300, bottom: 20 * Math.min(lines, 3), width: 300, height: 20 * Math.min(lines, 3) }),
    };
    if (typeof el.props.ref === 'function') el.props.ref(node);
    else if (typeof el.props.ref === 'object') el.props.ref.current = node;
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
  const win = {
    document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer/concepts', search: '', hash: '', href: `https://${HOST}/explorer/concepts` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}

// ── opening the table ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Concepts table. o.rows is the fake graph; o.names, o.placement and o.counts replace a read's answers (a
 * queue, a function of the call, or hold()); o.search is the address's search at opening.
 */
async function open(o = {}) {
  assert(fs.existsSync(TABLE), 'ui/src/pages/explorer/ConceptsTable.jsx exists (story 1)');
  const p = { status: [], nav: makeNav(o.search || ''), f: makeFetch({ rows: [], ...o }) };
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = {};
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref, p.nav), onCommit: attachRefs });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(TABLE); } catch (err) { throw new Error(`ConceptsTable.jsx did not load in the render harness: ${String(err.message).split(NL)[0]}`); }
    const Table = mod && mod.default;
    assert(typeof Table === 'function', 'ConceptsTable.jsx has a default export, the table (story 1)');
    p.onReadStatus = (s) => { p.status.push(s); };
    await p.env.mount(p.env.h(Table, { onReadStatus: p.onReadStatus }));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
/** Open, run `body`, and put the globals back whatever happens; the renderer's own errors fail the test. */
async function withTable(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => String(e && e.message).split(NL)[0]))}`);
  } finally { p.restore(); }
}

// ── reading the tree ──────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const outsideButtons = (x) => vtext(x, isButton).replace(/\s+/g, ' ').trim();
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isRow = (x) => x.type === 'tr' || x.props.role === 'row';
const isPreviewCell = (x) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((x && x.props && x.props.className) || ''));
const isCell = (x) => !isPreviewCell(x) && (['td', 'th'].includes(x.type) || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(x.props.role));
const isDataCell = (x) => !isPreviewCell(x) && ((x.type === 'td' && !x.props.role) || x.props.role === 'cell' || x.props.role === 'gridcell');
const isHeadCell = (x) => !isPreviewCell(x) && (x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col'));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const isDisabled = (b) => b.props.disabled === true || b.props.disabled === 'true' || b.props.disabled === '' || b.props['aria-disabled'] === true || b.props['aria-disabled'] === 'true';
function accessibleName(x) {
  const al = x.props['aria-label'];
  if (typeof al === 'string' && al.trim()) return al.trim();
  return vtext(x).replace(/\s+/g, ' ').trim();
}
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => vtext(x).trim());
const links = (scope) => visibleAll(scope, (x) => x.type === 'a' || x.props.href !== undefined);
const squash = (s) => String(s).replace(/\s+/g, '');
function hasText(scope, s) { return visibleAll(scope, (x) => vtext(x).replace(/\s+/g, ' ').trim() === s).length > 0; }

/** The body rows: { node, cells, name, sits, text }; name is the name cell's own text outside buttons and description. */
function bodyRows(tree) {
  return visibleAll(tree, isRow).filter((r) => all(r, isDataCell).length > 0).map((r) => {
    const cells = all(r, isCell);
    const first = cells[0];
    // The name is the first visible string of the name cell outside its buttons: the description stands under it.
    const strings = [];
    (function go(x) {
      if (x === null || x === undefined) return;
      if (typeof x === 'string') { if (x.trim()) strings.push(x.trim()); return; }
      if (isHidden(x) || isButton(x)) return;
      for (const c of x.children || []) go(c);
    })(first);
    return { node: r, cells, name: strings[0] || '', nameStrings: strings, sits: cells[4] ? vtext(cells[4]).trim() : null, counts: cells.slice(1, 4).map((c) => outsideButtons(c)) };
  });
}
const names = (tree) => bodyRows(tree).map((r) => r.name);
/** The heading cells: { node, term, button, sort }. */
function headings(tree) {
  return visibleAll(tree, isHeadCell).map((c) => {
    const bs = buttonsIn(c);
    return { node: c, term: headingWords(c) ?? outsideButtons(c), buttons: bs, button: bs[bs.length - 1] || null, sort: c.props['aria-sort'] };
  });
}
const heading = (tree, term) => headings(tree).find((x) => x.term === term);
/** The choice buttons, in order: the buttons that carry aria-pressed. */
const choices = (tree) => buttonsIn(tree).filter((b) => b.props['aria-pressed'] !== undefined);
const pressed = (b) => b.props['aria-pressed'] === true || b.props['aria-pressed'] === 'true';
/** Each visible text that reads as one of the total line's forms. */
function totalLines(tree) {
  const w = W();
  const forms = [...w.L20, w.X72, w.X73, w.X74, w.X75, w.X77].map((t) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{things\}/g, 'concepts').replace(/\{[a-z]+\}/g, '[0-9][0-9,]*')}$`));
  const out = [];
  visibleAll(tree, (x) => {
    const own = (x.children || []).filter((c) => typeof c === 'string').join('').replace(/\s+/g, ' ').trim();
    const whole = vtext(x).replace(/\s+/g, ' ').trim();
    for (const s of new Set([own, whole])) if (s && forms.some((re) => re.test(s))) out.push(s);
    return false;
  });
  return [...new Set(out)];
}
function total(tree) {
  const t = totalLines(tree);
  return t.length === 1 ? t[0] : t;
}
const pager = (tree) => {
  const w = W();
  const bs = buttonsIn(tree);
  return { prev: bs.find((b) => accessibleName(b) === w.X71[0]), next: bs.find((b) => accessibleName(b) === w.X71[1]) };
};
/** The input whose label reads `labelText`: a label element by htmlFor or around it, or aria-labelledby. */
function inputLabelled(tree, labelText) {
  const inputs = visibleAll(tree, (x) => x.type === 'input');
  const labels = visibleAll(tree, (x) => x.type === 'label');
  for (const input of inputs) {
    const id = input.props.id;
    const byFor = labels.find((l) => id && (l.props.htmlFor === id || l.props.for === id));
    const around = labels.find((l) => all(l, (x) => x === input).length > 0);
    const by = input.props['aria-labelledby'];
    const named = by ? visibleAll(tree, (x) => String(by).split(/\s+/).includes(x.props.id))[0] : null;
    for (const l of [byFor, around, named]) {
      if (l && vtext(l, (x) => x.type === 'input').replace(/\s+/g, ' ').trim() === labelText) return input;
    }
  }
  return null;
}
const filterBox = (tree) => inputLabelled(tree, W().X79);
const goToBox = (tree) => inputLabelled(tree, W().X76);

async function press(p, b, what) {
  assert(b, `${what}: the control stands on the page`);
  assert(typeof b.props.onClick === 'function', `${what}: the control responds to a press (onClick)`);
  await b.props.onClick({ preventDefault() {}, stopPropagation() {}, target: {}, currentTarget: {} });
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', `the box takes typing (onChange); got ${show(input && input.props)}`);
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
/** Type `value` into "Go to page" and press Enter: the input's onKeyDown, else its form's onSubmit. */
async function enter(p, value) {
  let box = goToBox(p.env.tree);
  assert(box, `"${W().X76}" stands with its label`);
  if (typeof box.props.onChange === 'function') { await type(p, box, value); box = goToBox(p.env.tree); }
  const target = { value };
  const key = { key: 'Enter', code: 'Enter', keyCode: 13, target, currentTarget: target, preventDefault() {}, stopPropagation() {} };
  if (typeof box.props.onKeyDown === 'function') await box.props.onKeyDown(key);
  else {
    const form = visibleAll(p.env.tree, (x) => x.type === 'form' && all(x, (y) => y === box).length > 0)[0];
    assert(form && typeof form.props.onSubmit === 'function', `"${W().X76}" acts on Enter through its onKeyDown or its form's onSubmit (plan)`);
    await form.props.onSubmit({ preventDefault() {}, stopPropagation() {}, target: { elements: { 0: target } } });
  }
  await calm(p);
  return p.env.tree;
}
const readsOf = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const queryOf = (c) => Object.fromEntries([...c.query.entries()].filter(([k]) => k !== 'cursor').sort());

// ── CT1 to CT3: "Sits under", rows with no superset, the choices ──────────────────────────────────────────────────

const FIVE = () => [
  R('draft nip', { placement: pl('outside', 'custom nip', 'written content') }),
  R('graph', { placement: pl('reaches-word', 'word') }),
  R('language', { placement: pl('under-none') }),
  R('lone', { counts: C(0, 0, 0), placement: pl('no-superset') }),
  R('tapestry', { placement: pl('reaches-word', 'graph', 'word') }),
  R('word', { placement: pl('is-word') }),
];

test('CT1: the fifth heading reads "Sits under", and each row\'s cell reads one of X88 to X92, a chain step by step, each concept\'s name bold and a link to its Overview, the bold "word" a link to the word\'s (story 3)', async () => {
  const rows = FIVE();
  await withTable({ rows }, async (p) => {
    const w = W();
    const tree = p.env.tree;
    const terms = headings(tree).map((x) => x.term);
    assert(show(terms) === show(w.X86), `the headings read ${show(w.X86)} (X86), each term outside its sort button; got ${show(terms)}`);
    const got = bodyRows(tree);
    const wrong = [];
    for (const r of rows) {
      const row = got.find((x) => x.name === r.name);
      if (!row) { wrong.push(`${r.name}: no row`); continue; }
      const want = sitsUnder(r.placement);
      if (row.sits !== plain(want)) wrong.push(`${r.name}: want ${show(plain(want))}, got ${show(row.sits)}`);
      const b = bolds(row.cells[4]);
      if (show(b) !== show(boldParts(want))) wrong.push(`${r.name}: bold ${show(boldParts(want))} as strong or b, got ${show(b)}`);
      // Story 3 (ADR tapestry-explorer-read/0003 Decision 9): each bold concept name is a link to that concept's Overview.
      const got3 = links(row.cells[4]).map((a) => [vtext(a).replace(/\s+/g, ' ').trim(), a.props.href]);
      if (show(got3) !== show(sitsLinks(r.placement))) wrong.push(`${r.name}: links ${show(sitsLinks(r.placement))}, got ${show(got3)}`);
      if (buttonsIn(row.cells[4]).length) wrong.push(`${r.name}: the cell holds no button`);
    }
    assert(wrong.length === 0, `"Sits under" (${ADR} Decisions 6 and 7; ADR tapestry-explorer-read/0003 Decision 9; story, "Sits under", check figures tapestry and draft nip): ${wrong.join('; ')}`);
  });
});

test('CT2: a row with no superset reads 0, 0, 0 and X92; two concept headers that share a name are two rows; no row shows its author', async () => {
  const rows = [R('tag', { key: 'tk-tag-1' }), R('tag', { key: 'tk-tag-2', counts: C(0, 0, 0), placement: pl('no-superset') }), R('zebra')];
  await withTable({ rows }, async (p) => {
    const w = W();
    const got = bodyRows(p.env.tree);
    assert(show(got.map((r) => r.name)) === show(['tag', 'tag', 'zebra']), `both rows named tag show, in the order read; got ${show(got.map((r) => r.name))}`);
    const lone = got[1];
    assert(show(lone.counts) === show(['0', '0', '0']) && lone.sits === plain(w.X92), `the row with no superset reads 0, 0, 0 and "${w.X92}" (story, "Concept headers with no superset"); got ${show([...lone.counts, lone.sits])}`);
    const shown = vtext(p.env.tree);
    assert(!shown.includes(AUTHOR.slice(0, 8)), 'no row shows its author\'s key (D2, D41)');
  });
});

test('CT3: the four choices read X87 with their counts, the word bold; All is pressed at open; each choice lists its rows; counts count the whole table whatever the filter holds; a choice whose count is 0 cannot be pressed', async () => {
  // 12 rows, so the filter box stands; given in name order, as the read answers them.
  const rows = [...many(6, { placement: pl('outside', 'written content') }), ...FIVE()];
  await withTable({ rows }, async (p) => {
    const w = W();
    let tree = p.env.tree;
    const want = [12, 3, 8, 1].map((count, i) => fill(w.X87[i], { n: n(count) }));
    let cs = choices(tree);
    assert(cs.length === 4, `four choice buttons carry aria-pressed (${ADR} Decision 4, "Choices"); got ${cs.length}: ${show(cs.map(accessibleName))}`);
    const wrong = [];
    cs.forEach((b, i) => {
      if (squash(vtext(b)) !== squash(plain(want[i]))) wrong.push(`choice ${i + 1}: want ${show(plain(want[i]))}, got ${show(vtext(b))}`);
      if (show(bolds(b)) !== show(boldParts(want[i]))) wrong.push(`choice ${i + 1}: bold ${show(boldParts(want[i]))}, got ${show(bolds(b))}`);
    });
    assert(wrong.length === 0, `the choices (X87; story, "Filter choices"): ${wrong.join('; ')}`);
    assert(show(cs.map(pressed)) === show([true, false, false, false]), `All is pressed when the table opens; aria-pressed ${show(cs.map((b) => b.props['aria-pressed']))}`);
    tree = await press(p, cs[2], 'the choice "Outside"');
    cs = choices(tree);
    assert(show(cs.map(pressed)) === show([false, false, true, false]), `pressing Outside presses it alone; got ${show(cs.map((b) => b.props['aria-pressed']))}`);
    const outside = rows.filter((r) => ['outside', 'under-none'].includes(r.placement.reading)).map((r) => r.name);
    assert(show(names(tree)) === show(outside), `Outside lists the rows that read X90 or X91; want ${show(outside)}, got ${show(names(tree))}`);
    tree = await press(p, cs[1], 'the choice "The concept word and what sits under it"');
    const word = rows.filter((r) => ['is-word', 'reaches-word'].includes(r.placement.reading)).map((r) => r.name);
    assert(show(names(tree)) === show(word), `the second choice lists the word and the rows that read X89; want ${show(word)}, got ${show(names(tree))}`);
    tree = await press(p, choices(tree)[3], 'the choice "No superset in this graph"');
    assert(show(names(tree)) === show(['lone']), `the fourth choice lists the rows that read X92; got ${show(names(tree))}`);
    tree = await press(p, choices(tree)[0], 'the choice "All"');
    tree = await type(p, filterBox(tree), 'concept');
    cs = choices(tree);
    assert(cs.every((b, i) => squash(vtext(b)) === squash(plain(want[i]))), `with "concept" in the filter box, each count still counts the whole table; got ${show(cs.map((b) => vtext(b)))}`);
  });
  await withTable({ rows: FIVE().filter((r) => r.placement.reading !== 'no-superset') }, async (p) => {
    const cs = choices(p.env.tree);
    assert(cs.length === 4 && isDisabled(cs[3]) && !isDisabled(cs[0]) && !isDisabled(cs[1]) && !isDisabled(cs[2]), `a choice whose count is 0 is disabled, the others not (${ADR} Decision 4); got ${show(cs.map((b) => [vtext(b), b.props.disabled]))}`);
  });
});

// ── CT4 and CT5: the description and sorting ──────────────────────────────────────────────────────────────────────

const LONG = 'A domesticated canine kept as a companion, bred for herding, guarding and hunting, and found in every land where people live. '.repeat(3);

test('CT4: a row with a description has a triangle named AN2 with aria-expanded; pressing it shows the description in the name cell; a long one shows "Show all", then "Show less"; a row with none has no triangle', async () => {
  const rows = [R('cat', { description: 'A small domesticated feline.' }), R('dog', { description: LONG }), R('emu')];
  await withTable({ rows }, async (p) => {
    const w = W();
    let tree = p.env.tree;
    const triangle = (name) => { const r = bodyRows(p.env.tree).find((x) => x.name === name); return r && buttonsIn(r.cells[0]).find((b) => b.props['aria-expanded'] !== undefined); };
    const expanded = (b) => b.props['aria-expanded'] === true || b.props['aria-expanded'] === 'true';
    const cat = triangle('cat');
    assert(cat && accessibleName(cat) === fill(w.AN2[0], { name: 'cat' }) && !expanded(cat), `cat's triangle is named "${fill(w.AN2[0], { name: 'cat' })}" and is not expanded (AN2; ${ADR} Decision 6); got ${show(cat && [accessibleName(cat), cat.props['aria-expanded']])}`);
    assert(!vtext(tree).includes('A small domesticated feline.'), 'the description is hidden until the triangle is pressed');
    assert(!triangle('emu') && buttonsIn(bodyRows(tree).find((x) => x.name === 'emu').cells[0]).length === 0, 'a row with no description has no triangle');
    tree = await press(p, cat, 'cat\'s triangle');
    const opened = triangle('cat');
    assert(opened && expanded(opened) && accessibleName(opened) === fill(w.AN2[1], { name: 'cat' }), `pressed, the triangle is expanded and named "${fill(w.AN2[1], { name: 'cat' })}"; got ${show(opened && [accessibleName(opened), opened.props['aria-expanded']])}`);
    const catRow = bodyRows(tree).find((x) => x.name === 'cat');
    assert(catRow.nameStrings.includes('A small domesticated feline.'), `the description stands in the name cell, under the name; the cell reads ${show(catRow.nameStrings)}`);
    assert(!buttonsIn(catRow.cells[0]).some((b) => accessibleName(b) === w.X70[0]), `a description of three lines or fewer has no "${w.X70[0]}"`);
    tree = await press(p, triangle('dog'), 'dog\'s triangle');
    const dogCell = () => bodyRows(p.env.tree).find((x) => x.name === 'dog').cells[0];
    const showAll = buttonsIn(dogCell()).find((b) => accessibleName(b) === w.X70[0]);
    assert(showAll, `a description over three lines shows "${w.X70[0]}" (X70), measured by scrollHeight against clientHeight; dog's cell buttons ${show(buttonsIn(dogCell()).map(accessibleName))}`);
    assert(showAll.props['aria-expanded'] === false || showAll.props['aria-expanded'] === 'false', `"${w.X70[0]}" says it is not expanded (aria-expanded false; review round 1, Non-blocking 8); got ${show(showAll.props['aria-expanded'])}`);
    await press(p, showAll, `"${w.X70[0]}"`);
    const showLess = buttonsIn(dogCell()).find((b) => accessibleName(b) === w.X70[1]);
    assert(showLess, `"${w.X70[0]}" then reads "${w.X70[1]}"; dog's cell buttons ${show(buttonsIn(dogCell()).map(accessibleName))}`);
    assert(expanded(showLess), `"${w.X70[1]}" says it is expanded (aria-expanded true); got ${show(showLess.props['aria-expanded'])}`);
    // Rule 7 of the Table card: a row with no description keeps a 44 px space in the triangle's place, and the first
    // heading takes an inset, so the names and "Name" line up (review round 1, Non-blocking 5).
    const emu = bodyRows(p.env.tree).find((x) => x.name === 'emu');
    const spaces = all(emu.cells[0], (x) => isHidden(x) && String(x.props.className || '').split(' ').includes('explorer-triangle-space'));
    assert(spaces.length === 1, `emu, with no description, keeps one hidden explorer-triangle-space in the triangle's place; got ${spaces.length}`);
    const first = visibleAll(p.env.tree, isHeadCell)[0];
    assert(String(first.props.className || '').split(' ').includes('explorer-inset'), `the first heading takes the class explorer-inset; got ${show(first.props.className)}`);
  });
  await withTable({ rows: [R('cat'), R('dog')] }, async (p) => {
    const cells = bodyRows(p.env.tree).map((r) => r.cells[0]);
    assert(cells.every((c) => buttonsIn(c).length === 0), 'a table where no row has a description has no triangle');
    assert(cells.every((c) => all(c, (x) => String((x.props && x.props.className) || '').split(' ').includes('explorer-triangle-space')).length === 0), 'and no empty space in its place');
    const first = visibleAll(p.env.tree, isHeadCell)[0];
    assert(!String(first.props.className || '').split(' ').includes('explorer-inset'), `and no inset on the first heading; got ${show(first.props.className)}`);
  });
  const css = fs.readFileSync(CSS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const ruleOf = (cls) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => new RegExp(`\\.${cls}(?![\\w-])`).test(m[1])).map((m) => m[2]).join(';');
  assert(/(^|[;\s])width\s*:\s*var\(--control-h\)/.test(ruleOf('explorer-triangle-space')), `explorer.css gives .explorer-triangle-space the width var(--control-h), 44 px; got ${show(ruleOf('explorer-triangle-space'))}`);
  assert(/padding-left\s*:/.test(ruleOf('explorer-inset')), `explorer.css gives .explorer-inset a left padding; got ${show(ruleOf('explorer-inset'))}`);
});

test('CT5: each heading is one button that holds the column\'s words and an arrow, named AN3; Name A to Z at open with aria-sort; the first press sorts A to Z or Low to high and the next reverses; ties keep name order; a nameless row and an unread value come last either way; Sits under sorts by its words', async () => {
  // Given in name order, as the read answers them: no name comes last.
  const rows = [
    R('apple', { counts: C(3, 1, 9), placement: pl('reaches-word', 'word') }),
    R('banana', { counts: C(1, 1, 1), placement: pl('is-word') }),
    R('cherry', { counts: null, placement: pl('no-superset') }),
    R('damson', { counts: C(3, 0, 0), placement: pl('under-none') }),
    R(null, { counts: C(2, 2, 2), placement: pl('outside', 'written content') }),
  ];
  await withTable({ rows }, async (p) => {
    const w = W();
    const [Name, Sets, , , Sits] = w.X86;
    let tree = p.env.tree;
    const states = () => headings(p.env.tree).map((x) => [x.term, vtext(x.button).trim(), arrow(x.node), accessibleName(x.button), x.sort || 'none']);
    const name = (t) => (t === null ? w.X84 : t);
    const named = (term) => accessibleName(heading(p.env.tree, term).button);
    const by = (column, i) => fill(w.AN3[1], { column, state: w.X78[i] });
    const want0 = [[Name, Name, 'up', fill(w.AN3[1], { column: Name, state: w.X78[1] }), 'ascending'], ...w.X86.slice(1).map((t) => [t, t, 'up', fill(w.AN3[0], { column: t }), 'none'])];
    assert(show(states()) === show(want0), `at open: Name sorted A to Z, the rest not (AN3, aria-sort), and no "Sort" in view; want ${show(want0)}, got ${show(states())}`);
    assert(show(names(tree)) === show(rows.map((r) => name(r.name))), `at open the rows stand by name, A to Z, the nameless row last; got ${show(names(tree))}`);
    const sortBy = async (term) => press(p, heading(p.env.tree, term).button, `the sort button of ${term}`);
    tree = await sortBy(Sets);
    assert(show(heading(tree, Sets) && [named(Sets), arrow(heading(tree, Sets).node), heading(tree, Sets).sort]) === show([by(Sets, 3), 'up', 'ascending']) && named(Name) === fill(w.AN3[0], { column: Name }), `the first press on Sets sorts Low to high; Name is not sorted; got ${show(states())}`);
    assert(show(names(tree)) === show(['banana', w.X84, 'apple', 'damson', 'cherry']), `Sets, Low to high: 1, 2, then 3 and 3 in name order, the unread row last; got ${show(names(tree))}`);
    tree = await sortBy(Sets);
    assert(named(Sets) === by(Sets, 4) && arrow(heading(tree, Sets).node) === 'down' && heading(tree, Sets).sort === 'descending', `the next press reverses: High to low; got ${show(states())}`);
    assert(show(names(tree)) === show(['apple', 'damson', w.X84, 'banana', 'cherry']), `Sets, High to low: the ties still in name order, the unread row still last; got ${show(names(tree))}`);
    tree = await sortBy(Name);
    assert(named(Name) === by(Name, 1), `the first press on Name sorts A to Z; got ${show(states())}`);
    tree = await sortBy(Name);
    assert(named(Name) === by(Name, 2) && arrow(heading(tree, Name).node) === 'down', `the next press sorts Z to A; got ${show(states())}`);
    assert(show(names(tree)) === show(['damson', 'cherry', 'banana', 'apple', w.X84]), `Name, Z to A: the nameless row still last; got ${show(names(tree))}`);
    tree = await sortBy(Sits);
    const bySits = rows.map((r) => [name(r.name), plain(sitsUnder(r.placement)).toLowerCase()]).sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)).map((x) => x[0]);
    assert(named(Sits) === by(Sits, 1) && show(names(tree)) === show(bySits), `Sits under, A to Z, by the words its cells read; want ${show(bySits)}, got ${show(names(tree))}`);
  });
});

// ── CT6 to CT8: the total line, paging, "Go to page" and the filter box ─────────────────────────────────────────────

test('CT6: the total line reads L20 for 25 rows or fewer, X72 for more, X75 on a last page of one row; Previous and Next turn the pages; thousands take a comma', async () => {
  const w = W();
  for (const [count, want] of [[3, fill(w.L20[0], { n: 3 })], [1, w.L20[1]], [25, fill(w.L20[0], { n: 25 })]]) {
    await withTable({ rows: many(count) }, async (p) => {
      assert(total(p.env.tree) === want, `${count} rows: the total line reads ${show(want)} (L20); got ${show(totalLines(p.env.tree))}`);
    });
  }
  const rows98 = many(98);
  await withTable({ rows: rows98 }, async (p) => {
    let tree = p.env.tree;
    assert(total(tree) === fill(w.X72, { a: 1, b: 25, n: 98 }) && names(tree).length === 25, `98 rows: 25 on a page and "1 to 25 of 98" (X72); got ${show(totalLines(tree))} over ${names(tree).length} rows`);
    const { prev, next } = pager(tree);
    assert(prev && next, `"${w.X71[0]}" and "${w.X71[1]}" stand under a table of more than 25 rows (X71)`);
    LOG.scroll.length = 0;
    tree = await press(p, next, `"${w.X71[1]}"`);
    assert(total(tree) === fill(w.X72, { a: 26, b: 50, n: 98 }) && show(names(tree)) === show(rows98.slice(25, 50).map((r) => r.name)), `"${w.X71[1]}" shows rows 26 to 50; got ${show(totalLines(tree))}`);
    const boxTop = LOG.scroll.filter((x) => all(x.el, (y) => y.type === 'table').length > 0);
    assert(boxTop.length > 0 && boxTop[boxTop.length - 1].top === 0, `turning the page puts the box that holds the table back at its top (review round 1, Non-blocking 6); got ${show(LOG.scroll.map((x) => [x.el.type, x.el.props.className, x.top]))}`);
    tree = await press(p, pager(tree).prev, `"${w.X71[0]}"`);
    assert(total(tree) === fill(w.X72, { a: 1, b: 25, n: 98 }), `"${w.X71[0]}" goes back; got ${show(totalLines(tree))}`);
  });
  await withTable({ rows: many(26) }, async (p) => {
    let tree = await press(p, pager(p.env.tree).next, `"${w.X71[1]}"`);
    assert(total(tree) === fill(w.X75, { n: 26 }), `the last page of one row reads "${fill(w.X75, { n: 26 })}" (X75); got ${show(totalLines(tree))}`);
    const { next } = pager(tree);
    assert(isDisabled(next) && next.props.disabled !== true && next.props.disabled !== '' && next.props.disabled !== 'true', `on the last page "${w.X71[1]}" is disabled with aria-disabled and stays focusable, so the press that reached the last page keeps its focus (review round 1, Non-blocking 11); got disabled ${show(next.props.disabled)}, aria-disabled ${show(next.props['aria-disabled'])}`);
    if (typeof next.props.onClick === 'function') tree = await press(p, next, `"${w.X71[1]}" on the last page`);
    assert(total(tree) === fill(w.X75, { n: 26 }), `a press on it opens no page; got ${show(totalLines(tree))}`);
  });
  await withTable({ rows: many(1001) }, async (p) => {
    const tree = p.env.tree;
    assert(total(tree) === fill(w.X72, { a: 1, b: 25, n: n(1001) }), `1,001 rows: the total writes its thousands with a comma, "1 to 25 of 1,001"; got ${show(totalLines(tree))}`);
    assert(squash(vtext(choices(tree)[0])) === squash(fill(w.X87[0], { n: n(1001) })), `"All 1,001"; got ${show(vtext(choices(tree)[0]))}`);
  });
});

test('CT7: "Go to page" stands after Next over more than 40 pages, with its visible label; Enter opens the page typed; past the end opens the last page; any other entry opens no page', async () => {
  const w = W();
  await withTable({ rows: many(1000) }, async (p) => {
    assert(!goToBox(p.env.tree) && !hasText(p.env.tree, w.X76), `40 pages: no "${w.X76}"`);
  });
  await withTable({ rows: many(1001) }, async (p) => {
    let tree = p.env.tree;
    const box = goToBox(tree);
    assert(box, `41 pages: "${w.X76}" stands as an input with its visible label (X76; ${ADR} Decision 4)`);
    assert(!box.props.placeholder, `"${w.X76}" holds no placeholder text; got ${show(box.props.placeholder)}`);
    const order = visibleAll(tree, () => true);
    assert(order.indexOf(box) > order.indexOf(pager(tree).next), `"${w.X76}" stands after "${w.X71[1]}"`);
    tree = await enter(p, '7');
    assert(total(tree) === fill(w.X72, { a: n(151), b: n(175), n: n(1001) }), `Enter on 7 opens page 7; got ${show(totalLines(tree))}`);
    for (const bad of ['0', 'seven', '2.5', '-3', '']) {
      tree = await enter(p, bad);
      assert(total(tree) === fill(w.X72, { a: n(151), b: n(175), n: n(1001) }), `Enter on ${show(bad)} opens no page and the table stays as it was (design call 88); got ${show(totalLines(tree))}`);
    }
    tree = await enter(p, '999');
    assert(total(tree) === fill(w.X75, { n: n(1001) }), `a number past the end opens the last page; got ${show(totalLines(tree))}`);
  });
});

test('CT8: the filter box stands over more than 10 rows with its visible label X79 and no placeholder; it lists the rows whose name holds the text, case ignored, across every page; the total reads X73, then X74 above 25 matches; typing, a choice or a sort returns to page 1', async () => {
  const w = W();
  await withTable({ rows: many(10) }, async (p) => {
    assert(!filterBox(p.env.tree) && !hasText(p.env.tree, w.X79), `10 rows: no filter box; got ${visibleAll(p.env.tree, (x) => x.type === 'input').length} input(s)`);
  });
  // In name order, as the read answers them: phylum before Physics without case, the nameless row last.
  const rows = [...many(40), R('phylum'), R('Physics'), R(null)];
  await withTable({ rows }, async (p) => {
    let tree = p.env.tree;
    let box = filterBox(tree);
    assert(box, `43 rows: the box "${w.X79}" stands with its visible label (X79)`);
    assert(!box.props.placeholder, `the filter box holds no placeholder; got ${show(box.props.placeholder)}`);
    tree = await type(p, box, 'PHY');
    assert(show(names(tree)) === show(['phylum', 'Physics']), `"PHY" lists phylum and Physics, case ignored, the nameless row never; got ${show(names(tree))}`);
    assert(total(tree) === fill(w.X73, { m: 2, n: 43, things: 'concepts' }), `the total reads X73; got ${show(totalLines(tree))}`);
    // "concept 000" holds concept 0001 to concept 0009 alone (corrected at Implementation: "concept 00" holds all 40).
    tree = await type(p, filterBox(tree), 'concept 000');
    assert(total(tree) === fill(w.X73, { m: 9, n: 43, things: 'concepts' }), `nine matches read X73, "9 of 43 concepts"; got ${show(totalLines(tree))}`);
    tree = await type(p, filterBox(tree), 'concept');
    assert(total(tree) === fill(w.X74, { a: 1, b: 25, m: 40, n: 43 }), `40 matches read X74, "1 to 25 of 40 that match, of 43"; got ${show(totalLines(tree))}`);
    tree = await press(p, pager(tree).next, `"${w.X71[1]}"`);
    assert(total(tree) === fill(w.X74, { a: 26, b: 40, m: 40, n: 43 }) && names(tree)[0] === 'concept 0026', `the filter holds across pages; page 2 reads "26 to 40 of 40 that match, of 43"; got ${show(totalLines(tree))}`);
    tree = await type(p, filterBox(tree), 'concep');
    assert(total(tree) === fill(w.X74, { a: 1, b: 25, m: 40, n: 43 }), `typing returns the table to page 1; got ${show(totalLines(tree))}`);
    tree = await type(p, filterBox(tree), '');
    tree = await press(p, pager(tree).next, `"${w.X71[1]}"`);
    tree = await press(p, heading(tree, w.X86[3]).button, 'the sort button of Elements');
    assert(total(tree) === fill(w.X72, { a: 1, b: 25, n: 43 }), `sorting returns the table to page 1; got ${show(totalLines(tree))}`);
  });
  await withTable({ rows: many(90) }, async (p) => {
    let tree = await press(p, pager(p.env.tree).next, `"${w.X71[1]}"`);
    tree = await press(p, choices(tree)[2], 'the choice "Outside"');
    assert(total(tree) === fill(w.X74, { a: 1, b: 25, m: 30, n: 90 }), `pressing a choice returns the table to page 1: "1 to 25 of 30 that match, of 90"; got ${show(totalLines(tree))}`);
  });
});

// ── CT9 and CT10: the address, and the first read ─────────────────────────────────────────────────────────────────

test('CT9: the address carries filter, choice, sort, dir and page, written with replace; opening it again shows the same rows; an unreadable part, a page past the end and a choice whose count is 0 open at their defaults and are written back; an address that shows the view is not written', async () => {
  const w = W();
  const rows = many(90);
  let seen = null;
  await withTable({ rows }, async (p) => {
    assert(p.nav.writes.length === 0, `opening at an address that shows the view writes none; got ${show(p.nav.writes)}`);
    let tree = await press(p, choices(p.env.tree)[2], 'the choice "Outside"');
    tree = await press(p, heading(tree, w.X86[3]).button, 'the sort button of Elements');
    tree = await press(p, heading(tree, w.X86[3]).button, 'the sort button of Elements, again');
    tree = await type(p, filterBox(tree), 'conc');
    tree = await press(p, pager(tree).next, `"${w.X71[1]}"`);
    const last = p.nav.writes[p.nav.writes.length - 1];
    assert(last && last.search === 'filter=conc&choice=outside&sort=elements&dir=desc&page=2', `the address reads filter=conc&choice=outside&sort=elements&dir=desc&page=2 (${ADR} Decision 5); got ${show(last && last.search)}`);
    assert(p.nav.writes.every((x) => x.options && x.options.replace === true), `every write replaces the address, adding no history entry (B24); got ${show(p.nav.writes)}`);
    seen = { names: names(tree), total: total(tree) };
  });
  await withTable({ rows, search: 'filter=conc&choice=outside&sort=elements&dir=desc&page=2' }, async (p) => {
    assert(show({ names: names(p.env.tree), total: total(p.env.tree) }) === show(seen), `opening the address again shows the same rows, in the same order, on the same page (B24); want ${show(seen)}, got ${show({ names: names(p.env.tree), total: total(p.env.tree) })}`);
    assert(p.nav.writes.length === 0, `and writes nothing; got ${show(p.nav.writes)}`);
  });
  await withTable({ rows, search: 'choice=bogus&sort=size&dir=down&page=0' }, async (p) => {
    assert(total(p.env.tree) === fill(w.X72, { a: 1, b: 25, n: 90 }) && pressed(choices(p.env.tree)[0]), `unreadable parts open as the table opens: All, by name, page 1; got ${show(totalLines(p.env.tree))}`);
    const last = p.nav.writes[p.nav.writes.length - 1];
    assert(last && last.search === '' && last.options && last.options.replace === true, `the table writes back the address it shows, with replace; got ${show(p.nav.writes)}`);
  });
  await withTable({ rows, search: 'page=9' }, async (p) => {
    assert(total(p.env.tree) === fill(w.X72, { a: 76, b: 90, n: 90 }), `a page past the end opens the last page; got ${show(totalLines(p.env.tree))}`);
    const last = p.nav.writes[p.nav.writes.length - 1];
    assert(last && last.search === 'page=4', `and writes page=4 back; got ${show(p.nav.writes)}`);
  });
  await withTable({ rows, search: 'choice=no-superset' }, async (p) => {
    assert(pressed(choices(p.env.tree)[0]) && names(p.env.tree).length === 25, `a choice whose count is 0 opens All; got ${show(choices(p.env.tree).map((b) => b.props['aria-pressed']))}`);
    const last = p.nav.writes[p.nav.writes.length - 1];
    assert(last && last.search === '', `and writes the address back without it; got ${show(p.nav.writes)}`);
  });
  // A part of the address outside the table's view stays (review round 1, Non-blocking 11).
  await withTable({ rows, search: 'tab=x&page=9' }, async (p) => {
    let last = p.nav.writes[p.nav.writes.length - 1];
    assert(last && last.search === 'tab=x&page=4', `a page past the end is written back with the other part kept; got ${show(p.nav.writes)}`);
    const tree = await press(p, choices(p.env.tree)[2], 'the choice "Outside"');
    last = p.nav.writes[p.nav.writes.length - 1];
    assert(last && last.search === 'tab=x&choice=outside' && total(tree) === fill(w.X74, { a: 1, b: 25, m: 30, n: 90 }), `a choice keeps it too; got ${show(last && last.search)}`);
  });
});

test('CT10: the first read follows the address: a choice waits for the placement read, a sort by a count for the counts read, under the first-read skeleton; a failed placement read under a choice shows X43 with "the counts" and Try again', async () => {
  const w = W();
  const rows = many(12);
  const held = hold();
  await withTable({ rows, search: 'choice=outside', placement: [held] }, async (p) => {
    assert(names(p.env.tree).length === 0 && hasText(p.env.tree, w.X85), `with choice=outside, no row shows until the placement read ends, and X85 reads; got ${show(names(p.env.tree))}`);
    held.release(answer(rows, 'placement'));
    await calm(p);
    const outside = rows.filter((r) => r.placement.reading === 'outside').map((r) => r.name);
    assert(show(names(p.env.tree)) === show(outside), `then the rows of Outside show; got ${show(names(p.env.tree))}`);
  });
  const heldCounts = hold();
  await withTable({ rows, search: 'sort=sets', counts: [heldCounts] }, async (p) => {
    assert(names(p.env.tree).length === 0, `with sort=sets, no row shows until the counts read ends; got ${show(names(p.env.tree))}`);
    heldCounts.release(answer(rows, 'counts'));
    await calm(p);
    const bySets = rows.map((r, i) => [r.name, r.counts.sets, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
    assert(show(names(p.env.tree)) === show(bySets), `then the rows show by Sets, Low to high; got ${show(names(p.env.tree))}`);
  });
  await withTable({ rows }, async (p) => {
    assert(names(p.env.tree).length === 12, 'with no choice or sort in the address, the rows show once the names are in');
  });
  await withTable({ rows, search: 'choice=outside', placement: [R500, () => answer(rows, 'placement')] }, async (p) => {
    const want = fill(w.X43, { name: w.COUNTS });
    const alert = visibleAll(p.env.tree, (x) => x.props.role === 'alert' && vtext(x).includes(want))[0];
    assert(alert && names(p.env.tree).length === 0, `a failed placement read under a choice shows "${want}" and no row (${ADR} Decision 5); got ${show(vtext(p.env.tree).slice(0, 300))}`);
    const again = buttonsIn(p.env.tree).find((b) => accessibleName(b) === w.X33);
    await press(p, again, `"${w.X33}"`);
    assert(names(p.env.tree).length > 0 && readsOf(p, 'placement').length === 2, `"${w.X33}" reads the placement again and the rows show; ${readsOf(p, 'placement').length} placement reads`);
  });
});

// ── CT11 to CT15: the reads and the designed states ───────────────────────────────────────────────────────────────

test('CT11: the names read comes first; the placement read and the counts read follow it, beside each other, with the queries Decision 3 gives', async () => {
  const rows = many(5);
  const held = hold();
  await withTable({ rows, counts: [held] }, async (p) => {
    const [first] = p.f.calls;
    assert(first && first.kind === 'names' && show(queryOf(first)) === show({ limit: '200', pov: 'everyone' }), `the first read is the names read, pov=everyone&limit=200; got ${show(first && first.url)}`);
    const placement = readsOf(p, 'placement');
    const counts = readsOf(p, 'counts');
    assert(placement.length === 1 && show(queryOf(placement[0])) === show({ limit: '200', placement: 'true', pov: 'everyone' }), `one placement read, placement=true&pov=everyone&limit=200; got ${show(placement.map((c) => c.url))}`);
    assert(counts.length === 1 && show(queryOf(counts[0])) === show({ counts: 'true', limit: '50', pov: 'everyone' }), `one counts read, counts=true&pov=everyone&limit=50; got ${show(counts.map((c) => c.url))}`);
    assert(p.f.calls.indexOf(placement[0]) > 0 && p.f.calls.indexOf(counts[0]) > 0, 'both follow the names read');
    const want = rows.map((r) => plain(sitsUnder(r.placement)));
    assert(show(bodyRows(p.env.tree).map((r) => r.sits)) === show(want), `the placement read does not wait behind the held counts: every "Sits under" cell reads; want ${show(want)}, got ${show(bodyRows(p.env.tree).map((r) => r.sits))}`);
    held.release(answer(rows, 'counts'));
    await calm(p);
  });
});

test('CT12: while the placement read runs, each "Sits under" cell holds one still bar and the last three choices one each, hidden from assistive technology, while "All {n}" reads its count', async () => {
  const w = W();
  const rows = many(3);
  const held = hold();
  await withTable({ rows, placement: [held] }, async (p) => {
    const tree = p.env.tree;
    const isBar = (x) => !isCell(x) && !['br', 'img', 'input'].includes(x.type) && !(x.children || []).some((c) => typeof c !== 'string' || c.trim());
    const bars = (scope) => all(scope, isBar).filter((b) => isHidden(b) || all(scope, (x) => isHidden(x) && all(x, (y) => y === b).length > 0).length > 0);
    const got = bodyRows(tree);
    assert(got.length === 3 && got.every((r) => r.sits === '' && bars(r.cells[4]).length === 1), `each "Sits under" cell holds one hidden bar and no text; got ${show(got.map((r) => [r.sits, bars(r.cells[4]).length]))}`);
    const cs = choices(tree);
    assert(squash(vtext(cs[0])) === squash(fill(w.X87[0], { n: 3 })), `"All 3" reads its count; got ${show(vtext(cs[0]))}`);
    assert(cs.slice(1).every((b, i) => bars(b).length === 1 && !/[0-9]/.test(vtext(b)) && squash(vtext(b)) === squash(plain(w.X87[i + 1].replace(' {n}', '')))), `the last three choices hold a bar where their count stands; got ${show(cs.slice(1).map((b) => [vtext(b), bars(b).length]))}`);
    assert(cs.slice(1).every(isDisabled), 'a choice still reading is disabled');
    held.release(answer(rows, 'placement'));
    await calm(p);
  });
});

test('CT13: a failed placement read leaves each "Sits under" cell reading "Not read" under the strip X43 with "the counts"; the last three counts are absent; Try again repeats the placement read alone', async () => {
  const w = W();
  const rows = many(3);
  await withTable({ rows, placement: [R500, () => answer(rows, 'placement')] }, async (p) => {
    let tree = p.env.tree;
    const got = bodyRows(tree);
    assert(got.every((r) => r.sits === w.X40[1]), `each "Sits under" cell reads "${w.X40[1]}" (X40); got ${show(got.map((r) => r.sits))}`);
    assert(got.every((r) => show(r.counts) !== show([w.X40[0], w.X40[0], w.X40[0]])), 'the counts, which the counts read answered, still show');
    const want = fill(w.X43, { name: w.COUNTS });
    const strip = visibleAll(tree, (x) => x.props.role === 'alert' && vtext(x).includes(want))[0];
    assert(strip, `the strip reads "${want}"`);
    const cs = choices(tree);
    assert(cs.slice(1).every((b) => !/[0-9]/.test(vtext(b)) && isDisabled(b)), `a choice count the Explorer could not read is absent, and its choice disabled; got ${show(cs.map((b) => vtext(b)))}`);
    const before = { names: readsOf(p, 'names').length, counts: readsOf(p, 'counts').length };
    const again = buttonsIn(strip).find((b) => accessibleName(b) === w.X33) || buttonsIn(tree).find((b) => accessibleName(b) === w.X33);
    tree = await press(p, again, `"${w.X33}" on the strip`);
    assert(readsOf(p, 'placement').length === 2 && readsOf(p, 'names').length === before.names && readsOf(p, 'counts').length === before.counts, `"${w.X33}" repeats the placement read alone (PRD §5.19); reads ${show(p.f.calls.map((c) => c.kind))}`);
    const want2 = rows.map((r) => plain(sitsUnder(r.placement)));
    assert(show(bodyRows(tree).map((r) => r.sits)) === show(want2), `the cells then read; want ${show(want2)}, got ${show(bodyRows(tree).map((r) => r.sits))}`);
    assert(!visibleAll(tree, (x) => x.props.role === 'alert' && vtext(x).includes(want)).length, 'and the strip leaves');
  });
});

test('CT14: a sort pressed while its column\'s read runs keeps the rows shown under X77, with Previous and Next not responding, and sorts once the read ends', async () => {
  const w = W();
  const rows = many(30);
  const held = hold();
  await withTable({ rows, counts: [held] }, async (p) => {
    let tree = p.env.tree;
    const before = names(tree);
    tree = await press(p, heading(tree, w.X86[1]).button, 'the sort button of Sets');
    assert(total(tree) === fill(w.X77, { a: 1, b: 25 }), `the total line reads "${fill(w.X77, { a: 1, b: 25 })}" (X77; ${ADR} Decision 4); got ${show(totalLines(tree))}`);
    assert(show(names(tree)) === show(before), 'the rows already shown stay');
    const { next } = pager(tree);
    if (!isDisabled(next)) {
      tree = await press(p, next, `"${w.X71[1]}" while the sort waits`);
      assert(show(names(tree)) === show(before), `"${w.X71[1]}" does not respond while the sort waits`);
    }
    held.release(answer(rows, 'counts'));
    await calm(p);
    tree = p.env.tree;
    const bySets = rows.map((r, i) => [r.name, r.counts.sets, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
    assert(show(names(tree)) === show(bySets.slice(0, 25)) && total(tree) === fill(w.X72, { a: 1, b: 25, n: 30 }), `then the table sorts by Sets; got ${show(totalLines(tree))} and ${show(names(tree).slice(0, 5))}`);
  });
  // From page 2 (review round 1, Blocking 2): the rows of page 2 stay, the total line names the rows the sort will
  // show, and "Previous" and "Next" both stand disabled. Then the table opens page 1 of the new order.
  const held2 = hold();
  await withTable({ rows, counts: [held2] }, async (p) => {
    let tree = await press(p, pager(p.env.tree).next, `"${w.X71[1]}"`);
    const before = names(tree);
    assert(show(before) === show(rows.slice(25).map((r) => r.name)), `page 2 shows rows 26 to 30; got ${show(before)}`);
    tree = await press(p, heading(tree, w.X86[1]).button, 'the sort button of Sets, on page 2');
    assert(show(names(tree)) === show(before), `the rows of page 2 stay while the sort waits (${ADR} Decision 4, "keeps the rows already shown"); got ${show(names(tree))}`);
    assert(total(tree) === fill(w.X77, { a: 1, b: 25 }), `the total line reads "${fill(w.X77, { a: 1, b: 25 })}", the rows the sort will show; got ${show(totalLines(tree))}`);
    const { prev, next } = pager(tree);
    assert(prev && next && isDisabled(prev) && isDisabled(next), `"${w.X71[0]}" and "${w.X71[1]}" both stand disabled; got ${show([prev && [prev.props.disabled, prev.props['aria-disabled']], next && [next.props.disabled, next.props['aria-disabled']]])}`);
    for (const [b, label] of [[prev, w.X71[0]], [next, w.X71[1]]]) {
      if (typeof b.props.onClick === 'function') tree = await press(p, b, `"${label}" while the sort waits`);
      assert(show(names(tree)) === show(before), `"${label}" does not respond while the sort waits; got ${show(names(tree))}`);
    }
    const page = p.nav.params.get('page');
    assert(page === null, `the address names page 1 of the new order, and nothing writes page 2 back while the sort waits; got page=${show(page)} after ${show(p.nav.writes.map((x) => x.search))}`);
    held2.release(answer(rows, 'counts'));
    await calm(p);
    tree = p.env.tree;
    const bySets = rows.map((r, i) => [r.name, r.counts.sets, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
    assert(show(names(tree)) === show(bySets.slice(0, 25)) && total(tree) === fill(w.X72, { a: 1, b: 25, n: 30 }), `then the table shows page 1 sorted by Sets; got ${show(totalLines(tree))} and ${show(names(tree).slice(0, 5))}`);
  });
  // A filter typed and deleted while the sort waits (review round 2, Non-blocking 1): typing opens page 1, and
  // deleting the text leaves page 1. The page held when the sort began does not come back.
  const held3 = hold();
  await withTable({ rows, counts: [held3] }, async (p) => {
    let tree = await press(p, pager(p.env.tree).next, `"${w.X71[1]}"`);
    tree = await press(p, heading(tree, w.X86[1]).button, 'the sort button of Sets, on page 2');
    await type(p, filterBox(p.env.tree), 'c');
    await type(p, filterBox(p.env.tree), '');
    tree = p.env.tree;
    const first = rows.slice(0, 25).map((r) => r.name);
    assert(show(names(tree)) === show(first), `typed c and deleted it while the sort waits: the table shows page 1 in the order shown, as the address names page 1 (${ADR} Decision 4, "Typing in the filter box ... returns to page 1"); got ${show(names(tree).slice(0, 3))}… (${names(tree).length} rows), the address ${show(p.nav.params.toString())}`);
    held3.release(answer(rows, 'counts'));
    await calm(p);
  });
});

test('CT15: a filter that matches nothing reads X80 with "Clear the filter", which empties the box and keeps the choice; the filter row stays, and the foot is absent', async () => {
  const w = W();
  const rows = many(12);
  await withTable({ rows }, async (p) => {
    let tree = await press(p, choices(p.env.tree)[2], 'the choice "Outside"');
    tree = await type(p, filterBox(tree), 'zzz');
    const x80 = fill(w.X80, { thing: 'concept', text: 'zzz' });
    assert(hasText(tree, x80) || vtext(tree).includes(x80), `the table reads "${x80}" (X80); got ${show(vtext(tree).slice(0, 300))}`);
    assert(names(tree).length === 0 && totalLines(tree).length === 0 && !pager(tree).next, `no row, no total line and no pager: the foot is absent; got ${show(totalLines(tree))}`);
    assert(filterBox(tree) && choices(tree).length === 4, 'the filter row stays: the box and the choices');
    const clear = buttonsIn(tree).find((b) => accessibleName(b) === w.CLEAR);
    LOG.focus.length = 0;
    tree = await press(p, clear, `"${w.CLEAR}"`);
    const box = filterBox(tree);
    assert(box && (box.props.value === '' || box.props.value === undefined), `"${w.CLEAR}" empties the box; got ${show(box && box.props.value)}`);
    assert(LOG.focus.some((x) => x.el.type === 'input' && x.el.props.id === box.props.id), `"${w.CLEAR}" leaves the page, and focus goes to the filter box (review round 1, Non-blocking 11); focus went to ${show(LOG.focus.map((x) => [x.el.type, x.el.props.id]))}`);
    assert(pressed(choices(tree)[2]) && names(tree).length === rows.filter((r) => r.placement.reading === 'outside').length, `and keeps the choice Outside; got ${show(names(tree))}`);
  });
});

test('CT19: the filter box keeps what is typed while the address follows late; a choice pressed meanwhile keeps the typed text; a text typed and deleted leaves no filter in the address; "Clear the filter" empties the box at once; an address changed from outside fills the box', async () => {
  const w = W();
  const rows = many(40);
  const value = (p) => { const b = filterBox(p.env.tree); return b ? b.props.value : undefined; };
  const filterIn = (p) => p.nav.params.get('filter') || '';
  const flush = async (p, n) => { p.nav.flush(n); await calm(p); };
  await withTable({ rows }, async (p) => {
    p.nav.lag = true;
    await type(p, filterBox(p.env.tree), 'c');
    await type(p, filterBox(p.env.tree), 'co');
    assert(value(p) === 'co' && filterIn(p) === '', `typed c, then co, before the address follows: the box reads "co"; got the box ${show(value(p))} over the address's filter ${show(filterIn(p))} (review round 1, Blocking 1)`);
    await flush(p, 1);
    assert(value(p) === 'co', `the address catches up to "c": the box still reads "co"; got ${show(value(p))}`);
    await flush(p);
    assert(value(p) === 'co' && filterIn(p) === 'co', `every write in: the box and the address read "co"; got ${show([value(p), filterIn(p)])}`);
  });
  await withTable({ rows }, async (p) => {
    p.nav.lag = true;
    await type(p, filterBox(p.env.tree), 'c');
    await type(p, filterBox(p.env.tree), '');
    await flush(p);
    assert(value(p) === '' && filterIn(p) === '' && total(p.env.tree) === fill(w.X72, { a: 1, b: 25, n: 40 }), `typed c, then deleted it, before the address followed: no filter in the box, in the address or on the rows; got ${show([value(p), filterIn(p), totalLines(p.env.tree)])} after ${show(p.nav.writes.map((x) => x.search))}`);
  });
  await withTable({ rows }, async (p) => {
    p.nav.lag = true;
    await type(p, filterBox(p.env.tree), 'concept 001');
    await press(p, choices(p.env.tree)[2], 'the choice "Outside", before the address follows');
    await flush(p);
    assert(filterIn(p) === 'concept 001' && p.nav.params.get('choice') === 'outside' && value(p) === 'concept 001', `a choice pressed while the address follows keeps the typed text: filter=concept 001 with choice=outside; got ${show(p.nav.params.toString())}, the box ${show(value(p))}`);
  });
  await withTable({ rows }, async (p) => {
    await type(p, filterBox(p.env.tree), 'zzz');
    p.nav.lag = true;
    const clear = buttonsIn(p.env.tree).find((b) => accessibleName(b) === w.CLEAR);
    await press(p, clear, `"${w.CLEAR}", before the address follows`);
    assert(value(p) === '', `"${w.CLEAR}" empties the box at once; got ${show(value(p))}`);
    await flush(p);
    assert(value(p) === '' && filterIn(p) === '' && names(p.env.tree).length === 25, `then the address and the rows follow; got ${show([value(p), filterIn(p), names(p.env.tree).length])}`);
    p.nav.lag = false;
    p.nav.set(new URLSearchParams('filter=concept 002'), { replace: true });
    await calm(p);
    assert(value(p) === 'concept 002', `an address changed from outside (Back, or one opened by hand) fills the box; got ${show(value(p))}`);
    assert(total(p.env.tree) === fill(w.X73, { m: 10, n: 40, things: 'concepts' }), `and filters the rows; got ${show(totalLines(p.env.tree))}`);
  });
  // Typed and deleted, and the page renders only the last of the two writes (review round 2, Non-blocking 2). A later
  // change from outside to the text the box once sent fills the box.
  await withTable({ rows }, async (p) => {
    p.nav.lag = true;
    await type(p, filterBox(p.env.tree), 'concept 002');
    await type(p, filterBox(p.env.tree), '');
    p.nav.flush(Infinity, true);
    await calm(p);
    assert(value(p) === '' && filterIn(p) === '', `both writes in, the page told once: no filter in the box or the address; got ${show([value(p), filterIn(p)])} after ${show(p.nav.writes.map((x) => x.search))}`);
    p.nav.lag = false;
    p.nav.set(new URLSearchParams('filter=concept 002'), { replace: true });
    await calm(p);
    assert(value(p) === 'concept 002' && total(p.env.tree) === fill(w.X73, { m: 10, n: 40, things: 'concepts' }), `then an address changed from outside to "concept 002" fills the box and filters the rows; got the box ${show(value(p))} over ${show(totalLines(p.env.tree))}`);
  });
});

// ── CT16 to CT18: no rows, the shape, the wiring ──────────────────────────────────────────────────────────────────

test('CT20: every row Name cell links to the concept\'s Overview (including headers with no superset, story nodes #3)', async () => {
  const rows = FIVE();
  await withTable({ rows }, async (p) => {
    const got = bodyRows(p.env.tree);
    const wrong = [];
    for (const r of rows) {
      const row = got.find((x) => x.name === r.name);
      if (!row) { wrong.push(`${r.name}: no row`); continue; }
      const a = links(row.cells[0]).map((x) => [vtext(x).replace(/\s+/g, ' ').trim(), x.props.href]);
      const want = [[r.name, overviewOf(r.key)]];
      if (show(a) !== show(want)) wrong.push(`${r.name}: want ${show(want)}, got ${show(a)}`);
    }
    assert(wrong.length === 0, `Name cells (story nodes #3: every row links to its concept page): ${wrong.join('; ')}`);
  });
});

test('CT16: a table with no rows shows L16 and no total line; a row and its cells take no click outside their controls', async () => {
  await withTable({ rows: [] }, async (p) => {
    const w = W();
    assert(hasText(p.env.tree, w.L16), `no rows: "${w.L16}" (L16, story 1)`);
    assert(totalLines(p.env.tree).length === 0, `and no total line; got ${show(totalLines(p.env.tree))}`);
  });
  await withTable({ rows: many(3, { description: 'A short description.' }) }, async (p) => {
    const clickable = bodyRows(p.env.tree).flatMap((r) => [r.node, ...r.cells]).filter((x) => typeof x.props.onClick === 'function' || typeof x.props.onMouseDown === 'function');
    assert(clickable.length === 0, `a click on a row outside its controls does nothing: no row or cell takes onClick (design call 28); got ${clickable.length}`);
  });
});

test('CT17: in explorer.css, the heading row sticks to the top of a box that scrolls both ways', () => {
  const css = fs.readFileSync(CSS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const sticky = rules.filter((r) => /position\s*:\s*sticky/.test(r.body) && /(^|[;\s])top\s*:\s*0(px)?\s*(;|$)/.test(r.body) && /\b(th|thead)\b/.test(r.sel));
  assert(sticky.length > 0, `a rule over th or thead holds position: sticky and top: 0 (${ADR} Decision 6, "The scroll box"); none found`);
  const both = rules.filter((r) => /(^|[;\s])overflow\s*:\s*auto\s*(;|$)/.test(r.body) || (/overflow-x\s*:\s*auto/.test(r.body) && /overflow-y\s*:\s*auto/.test(r.body)));
  assert(both.length > 0, 'a rule lets the scroll box scroll both ways (overflow: auto); none found');
});

test('CT18: ui/src/pages/explorer/ExplorerTable.jsx exists, and ConceptsTable.jsx renders it and reads the address with useSearchParams', () => {
  assert(fs.existsSync(SHARED), `ui/src/pages/explorer/ExplorerTable.jsx exists (${ADR} Decision 4)`);
  const src = fs.readFileSync(TABLE, 'utf8');
  assert(/import\s+(?:ExplorerTable(?:,\s*\{[^}]*\})?|\{[^}]*\bExplorerTable\b[^}]*\})\s+from\s+['"]\.\/ExplorerTable(?:\.jsx)?['"]/.test(src) && /<ExplorerTable\b/.test(src), 'ConceptsTable.jsx imports ExplorerTable from ./ExplorerTable and renders it');
  assert(/\buseSearchParams\b/.test(src) && /from\s+['"]react-router-dom['"]/.test(src), `ConceptsTable.jsx reads the view with react-router-dom's useSearchParams (${ADR} Decision 5)`);
});

// ── runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #2: the Concepts table in full${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${String(err.message).split(NL)[0]}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
