'use strict';
/**
 * tapestry-explorer-read #1: the Explorer page, rendered in Node. Its own role check, its frame and top bar, the two
 * refusals, its "Sign in" and "Sign out", reads that answer 401 or 403, and the first form of the Concepts table with
 * its designed states.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md
 *
 * Story tapestry-explorer-nodes #1 (ADR tapestry-explorer-nodes/0001 Decision 7) draws the whole graph's tabs, X172's
 * "Concepts" and "Nodes", under the title. P12 reads them between the title and CP1, and P16 allows them while the
 * names read. P12 fails until ConceptsPage draws GraphTabs; P16 passes before and after.
 *
 * Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 5) moves the Concepts table and K1's head into
 * ConceptsPage.jsx, which ExplorerPage renders through <Outlet>. The react-router-dom stand-in's Outlet renders
 * ConceptsPage with the outlet's context, and useOutletContext answers it, so every test here reads the same page.
 *
 * Stack-free, from the outside. ui/src/pages/explorer/ExplorerPage.jsx (a default export with no props) renders
 * through test/helpers/jsxRender.js. The product's own account menu renders as it is. The test stands in for:
 *   - the design system's Button, Card and Wordmark (stubbed by key, pages/explorer/ds/<name>, so no test depends on
 *     how they draw); the Button stub records `variant`, and one with no variant counts as 'primary';
 *   - AuthContext, PovContext and AppearanceContext, held in a small host component so a test can change them
 *     mid-test, with one stable object per value; ConfigContext; react-router-dom; SetupAlert and TopBarAlert;
 *   - window (location.host is 'graph.example.test'; 1280 px wide, or 800 px for P6, with matchMedia answering width
 *     queries for that width; window.fetch is the stand-in fetch) and document;
 *   - fetch, which answers by path, can hold an answer until the test releases it, counts calls by path and query,
 *     and refuses any address it does not serve.
 * Every expected string is read from the words file, product-team/guides/tapestry-explorer-design-words.md, at run
 * time. None is retyped and none comes from src/lib/explorerWords.js.
 *
 *   P0        the harness: useReducer's init argument and one stable dispatch, and a stable useId
 *   P1..P3    the role check: X21 while it runs, X212 and "Try again" when it fails, one check per visit
 *   P4..P7    the top bar and the account menu: order, the role line, the open menu, "Searching as" changes nothing
 *   P8, P9    the refusal for a signed-in reader (X22, X24, X25) and for a signed-out one (X26, X27, X28)
 *   P10, P11  the page's own "Sign in"
 *   P12..P20  the Concepts table: order, pov=everyone, counts by tapestryKey, and its designed states
 *   P21..P26  reads that answer 401 or 403, the menu's three reads, and the frame's own "Sign out"
 *   P28..P31  checks of every state, run inside each state's test and once more over a walk through every state:
 *             no alert outside the main area and no "Show details" (P28); one main and one h1 (P29); the class
 *             `explorer` on the frame's root and only data-skin on the document element (P30); at most one primary Button, X28
 *             where it shows, and "Try again" and every other Button secondary (P31)
 *   P32       from X29, "Sign in" as the same owner opens the table again
 *   P33       a graph read's answer that arrives after the page left the owner's or admin's state is dropped
 *   P34       an answer with the same role starts no graph read again, and gives the account menu no new user
 *   P35       an admin's flows: a sign-in that lands on admin, and an admin's "Sign out" to X29
 *   P36       a concept with no name: X84 alone in its name cell, and its counts by tapestryKey (review round 1)
 *   P37       counts that fail on a later page: the pages before keep their counts, the strip, and "Try again"
 *             filling the rest (review round 1)
 *   P38       a "Sign out" that failed, and whose check fails too: the page and its menu stay (ADR Amendment 3)
 * The plan names no P27, so this suite has none. The glyph rule (holdsGlyph) and the current entry's contract
 * (currentEntryProblems) are defined once here, as the menu suite defines them.
 *
 * EXPECTED NOW (pre-implementation): P0 checks the harness and PASSES now; it is a guard that must keep holding. Every
 * other test FAILS now, because ui/src/pages/explorer/ExplorerPage.jsx does not exist: each opens the page first and
 * fails with "ui/src/pages/explorer/ExplorerPage.jsx does not exist". No test can pass by accident: each one reads a
 * state only the page draws.
 *
 * ADDED AT REVIEW ROUNDS 1 AND 2 (ADR Amendment 2): P36, P37 and P20's check that an empty graph sends no counts read
 * pin behavior the build already has, so they PASS on arrival. Each fails when a scratch edit takes out what it
 * guards: X84 in the name cell, the merge by tapestryKey, the bar while the counts read is pending, the counts a later
 * page's failure keeps, the counts "Try again" keeps while it reads (round 2), or the names read's check for an empty
 * answer before it starts the counts read.
 *
 * CHANGED BY STORY tapestry-explorer-read #2 (ADR tapestry-explorer-read/0002; its test plan, "Story 1's suites"): the
 * table gains a fifth column, "Sits under", and a third read, the placement read (placement=true), beside the counts.
 * So W().X86 holds all five headings; the fake answers the placement read with every row the names read gave, each
 * placed under no other concept, so each row's fifth cell reads X91; SHOWN and the rows P14, P15, P18, P19, P36 and P37
 * expect carry that cell (P14's and P36's own rows gained it at Implementation); namesReads leaves the placement read
 * out; the column headers and P12's order read each heading's term outside its sort button.
 * test/tapestry-explorer-table.test.js tests the rest of story #2's table.
 * Until story #2's table is built, P12, P13, P15, P17, P18, P19, P32, P34, P35, P36 and P37 fail, each on the missing
 * fifth column. Every other test passes as before.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, text, all, lines, buttons } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'ui/src/pages/explorer/ExplorerPage.jsx');
// Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 5): ExplorerPage renders its child route
// through <Outlet>; at /explorer/concepts that child is ConceptsPage, which the Outlet stand-in renders.
const CONCEPTS_PAGE = path.join(ROOT, 'ui/src/pages/explorer/ConceptsPage.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const NL = String.fromCharCode(10);
const ELLIPSIS = String.fromCharCode(0x2026);
const HOST = 'graph.example.test';
// The window's width: wide by default; P6 opens the menu in a window under 1024 px, where headNote shows (ADR Decision 5).
const WIDE = 1280;
const NARROW = 800;
const CHECK = '/api/auth/user-classification';
const LIST = '/api/tapestry/graph/list-concepts';
const MENU_READS = ['/api/user-prefs', '/api/grapevine/preferences', '/api/profiles'];

// Fixture keys, built, never a live key.
const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const STRANGER = '6f'.repeat(32);
const HOUSE = '2b'.repeat(32);
const SBA = '7c'.repeat(32);
const DELEGATE = '8e'.repeat(32);
const AUTHOR_A = '3c'.repeat(32);
const AUTHOR_B = '5e'.repeat(32);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s || '').split(NL)[0];

// ── the words, read from the words file ─────────────────────────────────────────────────────────────────────────────

let wordsMemo = null;
/** Every string this suite expects, parsed from the words file (the parser of the Tester's guide, section 1.4). */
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
    if (rows.has(cells[0])) throw new Error(`words file: id ${cells[0]} starts two rows`);
    rows.set(cells[0], Object.assign({ line: i + 1 }, Object.fromEntries(header.map((h, k) => [h, cells[k]]))));
  });
  const quoted = (cell) => (cell.match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
  const words = (id, col = 'Exact text') => {
    const r = rows.get(id);
    if (!r) throw new Error(`words file: no row ${id}`);
    if (!(col in r)) throw new Error(`words file: row ${id} (line ${r.line}) has no column "${col}"`);
    const q = quoted(r[col]);
    if (!q.length) throw new Error(`words file: row ${id} holds no quoted string in "${col}"`);
    return q;
  };
  // §6.3, the account menu (B1): a numbered list, not a table.
  const s63 = md.slice(md.indexOf('### 6.3 The account menu'), md.indexOf('### 6.4 '));
  const item = (n) => {
    const l = s63.split(NL).find((x) => x.startsWith(`${n}. `));
    if (!l) throw new Error(`words file §6.3: no list item ${n}`);
    return l;
  };
  const destLine = item(4);
  const dest = quoted(destLine.slice(0, destLine.indexOf('. ', destLine.indexOf(':'))));
  const X85 = words('X85')[0];
  if (!X85.startsWith('Reading ') || X85.codePointAt(X85.length - 1) !== 0x2026) throw new Error(`words file: X85's first string is not "Reading … …": ${show(X85)}`);
  wordsMemo = {
    X13: words('X13')[0],
    K1: { kind: words('K1', 'Kind line')[0].replace(/\*\*/g, ''), title: words('K1', 'Title')[0] },
    CP1: words('CP1', 'Caption')[0],
    X1: words('X1')[0], X2: words('X2')[0], X3: words('X3')[0], X5: words('X5')[0], X6: words('X6')[0],
    X21: words('X21')[0], X212: words('X212')[0], X22: words('X22')[0], X24: words('X24')[0], X25: words('X25')[0],
    X26: words('X26')[0], X27: words('X27')[0], X28: words('X28')[0], X29: words('X29')[0],
    X33: words('X33')[0], SHOW_DETAILS: words('X33')[1],
    X40: words('X40')[0], X43: words('X43')[0], X84: words('X84')[0], X85,
    X86: words('X86'),
    // Story tapestry-explorer-nodes #1: the whole graph's tabs, under the title (ADR tapestry-explorer-nodes/0001
    // Decision 7). The page draws the first two: "Concepts" and "Nodes".
    X172: words('X172'),
    // Story #2: the fifth cell of a row the fake places under no other concept, its bold marks taken out.
    X91: words('X91')[0].split('**').join(''),
    L16: { title: words('L16')[0], body: words('L16')[1] },
    // Story tapestry-explorer-change #15 (ADR tapestry-explorer-change/0015 Decisions 5 and 10): the owner's and an admin's
    // Concepts card holds "New concept" (CH2) in its head, and their empty table reads CH158 in place of L16's body.
    CH2: words('CH2')[0], CH158: words('CH158')[0],
    FILLS: {
      concepts: X85.slice('Reading '.length, -1), // "the concepts of this graph": X85's first string, as the story ties them
      counts: words('B34', 'Words')[1], // "the counts"
      graph: words('L16', 'Fill slots')[0], // "this graph"
    },
    MENU: {
      owner: quoted(item(1))[0], admin: quoted(item(1))[1],
      searchingAs: quoted(item(2))[0], house: quoted(item(2))[1], myWot: quoted(item(2))[2],
      personal: quoted(item(3)),
      dest, dashboard: dest[1], explorer: dest[2],
      appearance: quoted(item(6)).slice(1, 4), // System, Light, Dark
      signOut: quoted(item(7))[2],
    },
  };
  return wordsMemo;
}
/** Fill each {slot}; a slot with no value is a test bug. */
function fill(template, values) {
  return template.replace(/\{([^}]+)\}/g, (_, k) => {
    if (!Object.prototype.hasOwnProperty.call(values, k)) throw new Error(`fill: no value for {${k}} in ${show(template)}`);
    return values[k];
  });
}

// ── the stand-in fetch ──────────────────────────────────────────────────────────────────────────────────────────────

const NET = Symbol('a network failure');
const NOT_JSON = Symbol('a body that is not JSON');
const status = (code, body) => ({ __status: code, body });
/** An answer the test holds until it calls release(answer). */
function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
function deferred() {
  let resolve; let reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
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
/** Answers by the request's cursor; an unknown cursor is refused as the read conventions refuse it. */
function byCursor(map) {
  return (call) => {
    const c = call.query.get('cursor') || '';
    if (!Object.prototype.hasOwnProperty.call(map, c)) return status(400, { success: false, error: `unknown cursor ${c}`, code: 'invalid-cursor' });
    return map[c];
  };
}
const abortError = () => new DOMException('The operation was aborted.', 'AbortError');

function makeFetch(routes) {
  const calls = [];
  const unknown = [];
  async function fetch(input, init = {}) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const method = String((init && init.method) || 'GET').toUpperCase();
    let u;
    try { u = new URL(raw, `https://${HOST}`); } catch { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch cannot read the address ${raw}`); }
    if (u.host !== HOST || !Object.prototype.hasOwnProperty.call(routes, u.pathname)) {
      unknown.push(`${method} ${raw}`);
      throw new TypeError(`the test's fetch serves no address ${raw}`);
    }
    const call = { url: raw, path: u.pathname, query: u.searchParams, method };
    calls.push(call);
    let a = routes[u.pathname](call);
    const signal = init && init.signal;
    if (a && a.__hold) {
      a = await (signal ? new Promise((res, rej) => {
        if (signal.aborted) { rej(abortError()); return; }
        signal.addEventListener('abort', () => rej(abortError()), { once: true });
        a.promise.then(res, rej);
      }) : a.promise);
    } else if (signal && signal.aborted) throw abortError();
    if (a === NET) throw new TypeError('Failed to fetch');
    if (a instanceof Error) throw a;
    const s = a && typeof a === 'object' && a.__status !== undefined ? a : { __status: 200, body: a };
    const isJson = s.body !== NOT_JSON;
    const response = {
      ok: s.__status >= 200 && s.__status < 300,
      status: s.__status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? (isJson ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8') : null) },
      json: async () => { if (!isJson) throw new SyntaxError('Unexpected token \'<\', "<!doctype "... is not valid JSON'); return JSON.parse(JSON.stringify(s.body)); },
      text: async () => (isJson ? JSON.stringify(s.body) : '<!doctype html><html><body>Bad gateway</body></html>'),
    };
    response.clone = () => response;
    return response;
  }
  return { fetch, calls, unknown };
}

// ── fixtures, shaped as the server answers ───────────────────────────────────────────────────────────────────────────

/** The role check (src/api/auth/getUserClassification.js). */
const ROLE = {
  owner: { success: true, classification: 'owner', pubkey: OWNER },
  admin: { success: true, classification: 'admin', pubkey: ADMIN },
  guest: { success: true, classification: 'guest', pubkey: STRANGER },
  customer: { success: true, classification: 'customer', pubkey: STRANGER },
  out: { success: true, classification: 'unauthenticated', pubkey: null },
  s500: status(500, { success: false, error: 'Failed to determine user classification' }),
};
/** A refusal by the central check: a status and { success: false, error }, no code. */
const R401 = status(401, { success: false, error: 'Sign in first' });
const R403 = status(403, { success: false, error: 'Only the owner or an admin may do this' });
const R500 = status(500, { success: false, error: 'graph list-concepts failed', code: 'failed' });

const POV_EVERYONE = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ROWS = [
  { key: 'tk-apple', name: 'apple', author: AUTHOR_A, own: false, counts: { sets: 1, properties: 2, elements: 3 } },
  { key: 'tk-dog', name: 'dog', author: OWNER, own: true, counts: { sets: 1, properties: 2, elements: 3 } },
  { key: 'tk-mammal', name: 'mammal', author: AUTHOR_B, own: false, counts: { sets: 5, properties: 0, elements: 6 } },
];
const ZEBRA = { key: 'tk-zebra', name: 'zebra', author: AUTHOR_A, own: false, counts: { sets: 1, properties: 0, elements: 2 } };
const ROWS4 = [...ROWS, ZEBRA];
// Story #2: each row's fifth cell, "Sits under", reads X91, since the fake places every row under no other concept.
const SITS = W().X91;
const SHOWN = { apple: ['apple', '1', '2', '3', SITS], dog: ['dog', '1', '2', '3', SITS], mammal: ['mammal', '5', '0', '6', SITS], zebra: ['zebra', '1', '0', '2', SITS] };

/** A row as R.NODE answers it. */
const node = (r) => ({ tapestryKey: r.key, name: r.name, address: `39998:${r.author}:${r.name}`, author: r.author, own: r.own });
/** An operation read, { success: true, data: { pov, kept, leftOut, counted, concepts, cursor } }. */
function namesAnswer(rows, cursor = null, kept = rows.length) {
  return { success: true, data: { pov: { ...POV_EVERYONE }, kept, leftOut: 0, counted: false, concepts: rows.map(node), cursor } };
}
function countsAnswer(rows, cursor = null, kept = rows.length) {
  return { success: true, data: { pov: { ...POV_EVERYONE }, kept, leftOut: 0, counted: true, concepts: rows.map((r) => ({ ...node(r), counts: { ...r.counts, leftOut: 0 } })), cursor } };
}

/**
 * Story #2's placement read (ADR tapestry-explorer-read/0002 Decision 3): by default it answers, in one page, every row
 * the names read has answered so far, each placed under no other concept.
 */
function placementAnswer(served) {
  const concepts = [...served.values()].map((c) => ({ ...c, placement: { reading: 'under-none', chain: [] } }));
  return { success: true, data: { pov: { ...POV_EVERYONE }, kept: concepts.length, leftOut: 0, counted: false, concepts, cursor: null } };
}
function routesFor(o) {
  const namesQueue = seq(o.names || [namesAnswer(ROWS)]);
  const served = new Map();
  // Every row a names answer gives, kept for the placement read's default answer. A held answer stays held, so makeFetch
  // still drops it when its read is aborted.
  const record = (a) => {
    const rows = a && a.success && a.data && Array.isArray(a.data.concepts) ? a.data.concepts : [];
    for (const c of rows) served.set(c.tapestryKey, c);
    return a;
  };
  const names = (call) => {
    const a = namesQueue(call);
    return a && a.__hold ? { ...a, promise: a.promise.then(record) } : record(a);
  };
  const placement = seq(o.placement || [() => placementAnswer(served)]);
  const counts = seq(o.counts || [countsAnswer(ROWS)]);
  return {
    [CHECK]: seq(o.check || [ROLE.owner]),
    [LIST]: (call) => (call.query.get('placement') === 'true' ? placement(call) : call.query.get('counts') === 'true' ? counts(call) : names(call)),
    // The product's own account menu reads these three (ui/src/components/BrainstormUserMenu.jsx).
    '/api/user-prefs': () => ({ success: true, preferences: { rankAuthor: DELEGATE } }),
    '/api/grapevine/preferences': () => ({ success: true, preferences: { povPubkey: HOUSE } }),
    '/api/profiles': () => ({ success: true, profiles: { [HOUSE]: { name: W().MENU.house } } }),
    // The Explorer's firmware safety switch reads this as it opens and on each page (story firmware-safety-switch #3,
    // ADR firmware-safety-switch/0003 § 1); it answers as the route does with no switch set.
    '/api/firmware-safety': () => ({ success: true, on: true, source: 'default' }),
  };
}

// ── AuthContext and the other contexts, changeable mid-test ──────────────────────────────────────────────────────────

/** One stable object per AuthContext value; login and logout run what the test sets. */
function authKit() {
  const kit = { loginCalls: 0, logoutCalls: 0, loginImpl: async () => {}, logoutImpl: async () => {} };
  const login = () => { kit.loginCalls += 1; return kit.loginImpl(); };
  const logout = () => { kit.logoutCalls += 1; return kit.logoutImpl(); };
  const refreshUser = async () => {};
  const value = (user, loading) => ({ user, loading, login, logout, refreshUser, loginError: null });
  kit.LOADING = value(null, true);
  kit.NOBODY = value(null, false);
  kit.OWNER_ANN = value({ pubkey: OWNER, classification: 'owner', profile: { name: 'Ann' } }, false);
  kit.OWNER_AS_GUEST = value({ pubkey: OWNER, classification: 'guest', profile: { name: 'Ann' } }, false);
  kit.STRANGER_ANN = value({ pubkey: STRANGER, classification: 'guest', profile: { name: 'Ann' } }, false);
  kit.ADMIN_BEA = value({ pubkey: ADMIN, classification: 'admin', profile: { name: 'Bea' } }, false);
  // The same reader as a new object, as when an old AuthContext read sets the old user back after a sign-out.
  kit.OWNER_ANN_AGAIN = value({ pubkey: OWNER, classification: 'owner', profile: { name: 'Ann' } }, false);
  kit.STRANGER_ANN_AGAIN = value({ pubkey: STRANGER, classification: 'guest', profile: { name: 'Ann' } }, false);
  kit.ADMIN_BEA_AGAIN = value({ pubkey: ADMIN, classification: 'admin', profile: { name: 'Bea' } }, false);
  return kit;
}

function makeWorld(env, ref, { auth, pov, seen }) {
  const R = env.React;
  const h = env.h;
  const AuthCtx = R.createContext(undefined);
  const PovCtx = R.createContext(undefined);
  const LookCtx = R.createContext(undefined);
  const box = {};
  function World({ children }) {
    const [a, setA] = R.useState(() => auth);
    const [v, setV] = R.useState(() => pov);
    const [choice, setChoice] = R.useState('system');
    box.setAuth = setA;
    const povValue = R.useMemo(() => ({ selectedPov: v, setSelectedPov: (x) => { seen.pov.push(x); setV(x); } }), [v]);
    const lookValue = R.useMemo(() => ({ choice, resolved: choice === 'dark' ? 'dark' : 'light', setChoice: (x) => { seen.appearance.push(x); setChoice(x); } }), [choice]);
    return h(AuthCtx.Provider, { value: a }, h(PovCtx.Provider, { value: povValue }, h(LookCtx.Provider, { value: lookValue }, children)));
  }
  ref.useAuth = () => R.useContext(AuthCtx);
  ref.usePov = () => R.useContext(PovCtx);
  ref.useAppearance = () => R.useContext(LookCtx);
  return { World, setAuth: (x) => box.setAuth(() => x) };
}

function stubMap(h, ref, seen) {
  const location = { pathname: '/explorer/concepts', search: '', hash: '', state: null, key: 'default' };
  const params = {};
  const search = new URLSearchParams('');
  const setSearch = (x) => seen.navigated.push(`?${x}`);
  const navigate = (to) => seen.navigated.push(to);
  const anchor = ({ to, children, replace, state, end, ...rest }) => h('a', { ...rest, href: typeof to === 'string' ? to : '#' }, children);
  const config = { taPubkey: SBA, ownerOwnAssistantPubkey: null, refreshOwnerAssistant: async () => {} };
  // The design system's three pieces (Decision 7), stubbed so no test depends on how they draw.
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  function Wordmark(props) {
    const p = props || {};
    return h('img', { 'data-ds': 'Wordmark', 'data-variant': p.variant, 'data-base-path': p.basePath, alt: p.alt === undefined ? 'Brainstorm' : p.alt, src: `${p.basePath || ''}assets/logo/wordmark-${p.variant}.svg` });
  }
  const passThrough = ({ children }) => children;
  return {
    'react-router-dom': {
      __esModule: true,
      Link: anchor,
      NavLink: anchor,
      Navigate: ({ to }) => { seen.navigated.push(to); return null; },
      // Story 3: the page's child route at /explorer/concepts, with the context ExplorerPage gives its outlet.
      Outlet: (props) => {
        ref.outletContext = props && props.context;
        const mod = ref.env.load(CONCEPTS_PAGE);
        return h(mod.default, {});
      },
      useOutletContext: () => ref.outletContext,
      useNavigate: () => navigate,
      useLocation: () => location,
      useParams: () => params,
      useSearchParams: () => [search, setSearch],
    },
    'context/AuthContext': { __esModule: true, useAuth: () => ref.useAuth(), AuthProvider: passThrough },
    'context/PovContext': { __esModule: true, usePov: () => ref.usePov(), PovProvider: passThrough },
    'context/AppearanceContext': { __esModule: true, useAppearance: () => ref.useAppearance(), AppearanceProvider: passThrough },
    'context/ConfigContext': { __esModule: true, useConfig: () => config, ConfigProvider: passThrough },
    'components/SetupAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'setup-alert' }, 'SETUP-ALERT') },
    'components/TopBarAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'top-bar-alert' }, 'TOP-BAR-ALERT') },
    'components/LoginErrorModal': { __esModule: true, default: () => null },
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
    'pages/explorer/ds/Wordmark': { __esModule: true, default: Wordmark, Wordmark },
  };
}

// ── window and document ─────────────────────────────────────────────────────────────────────────────────────────────

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
/** A document whose document element records every class or attribute set on it (P30). */
function fakeDocument(width = WIDE) {
  const listeners = {};
  const touched = [];
  const note = (what) => (...args) => { touched.push([what, ...args]); };
  const classList = { add: note('classList.add'), remove: note('classList.remove'), toggle: note('classList.toggle'), replace: note('classList.replace'), contains: () => false };
  const recorder = (what) => new Proxy({}, {
    set(t, k, v) { touched.push([what, String(k), v]); return true; },
    deleteProperty(t, k) { touched.push([`delete ${what}`, String(k)]); return true; },
  });
  const documentElement = {
    tagName: 'HTML', classList, dataset: recorder('dataset'), style: recorder('style'),
    setAttribute: note('setAttribute'), removeAttribute: note('removeAttribute'), toggleAttribute: note('toggleAttribute'),
    getAttribute: () => null, hasAttribute: () => false, clientWidth: width, clientHeight: 900,
  };
  Object.defineProperty(documentElement, 'className', { get: () => '', set: (v) => touched.push(['className', v]) });
  const body = {
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {},
    setAttribute() {}, removeAttribute() {}, appendChild() {}, removeChild() {}, contains: () => false,
  };
  return {
    listeners, touched, documentElement, body, title: '', activeElement: null, visibilityState: 'visible', hidden: false,
    addEventListener(t, fn) { (listeners[t] ||= new Set()).add(fn); },
    removeEventListener(t, fn) { if (listeners[t]) listeners[t].delete(fn); },
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
}
/**
 * Whether a media query holds in a window `width` px wide: min-width, max-width and the range form (width < 1024px),
 * in px, em or rem (16 px), joined by "and" or listed with commas. Any other feature (prefers-color-scheme and the
 * rest) does not hold, so the window reads as Light, with no reduced motion.
 */
function mediaMatches(query, width) {
  const px = (v, unit) => Number(v) * (unit === 'px' ? 1 : 16);
  return String(query).toLowerCase().split(',').some((part) => {
    const conds = part.match(/\([^)]*\)/g) || [];
    if (!conds.length) return /^\s*(only\s+)?(all|screen)\s*$/.test(part);
    return conds.every((c) => {
      let m = c.match(/^\(\s*(min|max)-width\s*:\s*([\d.]+)(px|em|rem)\s*\)$/);
      if (m) return m[1] === 'min' ? width >= px(m[2], m[3]) : width <= px(m[2], m[3]);
      m = c.match(/^\(\s*width\s*(<=|>=|<|>)\s*([\d.]+)(px|em|rem)\s*\)$/);
      if (m) { const v = px(m[2], m[3]); return { '<': width < v, '<=': width <= v, '>': width > v, '>=': width >= v }[m[1]]; }
      return false;
    });
  });
}
/** A window `width` px wide (1280 unless a test asks for a narrow one); its fetch is the test's. */
function fakeWindow(doc, seen, { width = WIDE, fetch } = {}) {
  const mql = (q) => ({ matches: mediaMatches(q, width), media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  const location = {
    host: HOST, hostname: HOST, port: '', protocol: 'https:', origin: `https://${HOST}`,
    pathname: '/explorer/concepts', search: '', hash: '', href: `https://${HOST}/explorer/concepts`,
    assign: (u) => seen.navigated.push(String(u)), replace: (u) => seen.navigated.push(String(u)), reload: () => seen.navigated.push('reload'),
  };
  const history = {
    length: 1, state: null, back() {}, forward() {}, go() {},
    pushState: (...a) => seen.history.push(['pushState', ...a]), replaceState: (...a) => seen.history.push(['replaceState', ...a]),
  };
  return {
    document: doc, location, history, matchMedia: mql, innerWidth: width, outerWidth: width, innerHeight: 900, devicePixelRatio: 1, fetch,
    addEventListener() {}, removeEventListener() {},
    setTimeout: (...a) => setTimeout(...a), clearTimeout: (t) => clearTimeout(t),
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    localStorage: memoryStorage(), sessionStorage: memoryStorage(), scrollTo() {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
  };
}
/** Set globals; the function it returns puts each one back as it was. */
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  };
}

// ── opening the page ────────────────────────────────────────────────────────────────────────────────────────────────

const strays = [];
const onStray = (err) => { strays.push(err); };

function needPage() {
  if (!fs.existsSync(PAGE)) {
    throw new Error('ui/src/pages/explorer/ExplorerPage.jsx does not exist: the Explorer page, a default export with no props (ADR tapestry-explorer-read/0001 Decision 4 and Implementation notes, UI; plan "The page and its pieces")');
  }
}

/**
 * Mount the page. o.check, o.names and o.counts are answer queues (or functions of the call); o.auth names one of
 * authKit's values; o.pov is PovContext's selection; o.width is the window's width (WIDE unless given).
 */
async function openPage(o = {}) {
  needPage();
  const p = { seen: { navigated: [], history: [], appearance: [], pov: [] }, handlerErrors: [], strayMark: strays.length };
  p.kit = authKit();
  const auth = p.kit[o.auth || 'LOADING'];
  assert(auth, `test bug: no AuthContext value ${o.auth}`);
  p.doc = fakeDocument(o.width);
  p.f = makeFetch(routesFor(o));
  p.win = fakeWindow(p.doc, p.seen, { width: o.width, fetch: p.f.fetch });
  p.restore = install({ window: p.win, document: p.doc, fetch: p.f.fetch });
  try {
    const ref = {};
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref, p.seen) });
    ref.env = p.env;
    p.world = makeWorld(p.env, ref, { auth, pov: o.pov || 'nosfabrica', seen: p.seen });
    let mod;
    try { mod = p.env.load(PAGE); } catch (err) {
      throw new Error(`ui/src/pages/explorer/ExplorerPage.jsx did not load in the render harness: ${firstLine(err.message)} (plan "The page and its pieces")`);
    }
    const Page = mod && mod.default;
    assert(typeof Page === 'function', 'ui/src/pages/explorer/ExplorerPage.jsx has a default export, a component with no props (plan "The page and its pieces")');
    await p.env.mount(p.env.h(p.world.World, null, p.env.h(Page)));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
/** Let every render, effect, answer and timer of zero settle. */
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function release(p, held, answer) {
  held.release(answer);
  await calm(p);
}
async function setAuth(p, value) {
  p.world.setAuth(value);
  await calm(p);
}
const isDisabled = (n) => n.props.disabled === true || n.props.disabled === 'true' || n.props.disabled === '';
/**
 * Press as a browser does: a disabled button fires nothing. The handler is not awaited (it may await a held promise);
 * a rejection it returns is recorded, since in a browser it would be an unhandled rejection.
 */
async function click(p, n, what) {
  assert(n, `${what}: not on the page`);
  if (isDisabled(n)) return false;
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  let out;
  try { out = n.props.onClick({ preventDefault() {}, stopPropagation() {}, target: {}, currentTarget: {} }); } catch (err) { p.handlerErrors.push(err); }
  Promise.resolve(out).catch((err) => p.handlerErrors.push(err));
  await calm(p);
  return true;
}
/** What every test checks before it ends: nothing threw, nothing escaped, only known addresses were asked, by GET. */
function healthy(p, label = '') {
  const where = label ? ` (${label})` : '';
  assert(p.env.errors.length === 0, `an effect threw${where}: ${firstLine(p.env.errors[0] && (p.env.errors[0].stack || p.env.errors[0].message))}`);
  assert(p.f.unknown.length === 0, `the page asked for an address the test does not serve${where}: ${show(p.f.unknown)}; the Explorer reads only ${CHECK} and ${LIST} (ADR Decisions 2 and 3)`);
  const notGet = p.f.calls.filter((c) => c.method !== 'GET');
  assert(notGet.length === 0, `every request is a GET${where} (ADR Decision 2; D3, the Explorer reads only); got ${show(notGet.map((c) => `${c.method} ${c.url}`))}`);
  assert(p.handlerErrors.length === 0, `a press handler rejected${where}: ${firstLine(p.handlerErrors[0] && p.handlerErrors[0].message)}; in a browser that is an unhandled rejection`);
  assert(strays.length === p.strayMark, `an unhandled rejection escaped the page${where}: ${firstLine(strays[strays.length - 1] && strays[strays.length - 1].message)}`);
}

// ── reading the tree ────────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (n) => !!n && typeof n !== 'string' && (n.props['aria-hidden'] === true || n.props['aria-hidden'] === 'true');
const hasClass = (n, c) => String(n.props.className || '').split(/\s+/).includes(c);
const isMain = (n) => n.type === 'main' || n.props.role === 'main';
const isH1 = (n) => n.type === 'h1' || (n.props.role === 'heading' && String(n.props['aria-level']) === '1');
const isHeading = (n) => /^h[1-6]$/.test(n.type) || n.props.role === 'heading';
/** The text a reader with assistive technology gets: aria-hidden subtrees left out. */
function vtext(n) {
  if (n === null || n === undefined) return '';
  if (typeof n === 'string') return n;
  if (isHidden(n)) return '';
  return (n.children || []).map(vtext).join('');
}
/** Visible strings, in document order. */
function tokens(n, out = []) {
  if (n === null || n === undefined) return out;
  if (typeof n === 'string') { const s = n.trim(); if (s) out.push(s); return out; }
  if (isHidden(n)) return out;
  for (const c of n.children || []) tokens(c, out);
  return out;
}
/** Every string, hidden or not. */
function strings(n, out = []) {
  if (n === null || n === undefined) return out;
  if (typeof n === 'string') { out.push(n); return out; }
  for (const c of n.children || []) strings(c, out);
  return out;
}
/** Elements matching pred that are not aria-hidden and sit under no aria-hidden element. */
function visibleAll(n, pred, out = [], hidden = false) {
  if (!n || typeof n === 'string') return out;
  const h = hidden || isHidden(n);
  if (!h && pred(n)) out.push(n);
  for (const c of n.children || []) visibleAll(c, pred, out, h);
  return out;
}
const mainOf = (tree) => all(tree, isMain)[0];
/** The tree with every main element removed: the top bar and anything else outside the main area. */
function outsideMain(n) {
  if (typeof n === 'string') return n;
  return { ...n, children: (n.children || []).filter((c) => typeof c === 'string' || !isMain(c)).map(outsideMain) };
}
function accessibleName(n) {
  const al = n.props['aria-label'];
  if (typeof al === 'string' && al.trim()) return al.trim();
  const vis = (x) => (typeof x === 'string' ? x : isHidden(x) ? '' : x.type === 'img' ? (x.props.alt || '') : (x.children || []).map(vis).join(''));
  return vis(n).trim() || String(n.props.title || '').trim();
}
const accountButton = (scope) => buttons(scope).find((b) => accessibleName(b) === W().X5);
const dropdownOf = (tree) => all(tree, (n) => hasClass(n, 'bs-usermenu-dropdown'))[0];
const label = (s) => s.replace(/^[^\p{L}]+/u, '').trim();
/** The open menu's entries, in order: links, the current entry, and disabled entries. */
const entries = (scope) => all(scope, (n) => (n.type === 'a' && n.props.href) || n.props['aria-current'] === 'page' || n.props['aria-disabled'] === true || n.props['aria-disabled'] === 'true').map((n) => label(vtext(n)));
/**
 * The glyph rule, one definition shared with the menu suite: a string holds a glyph when it holds a character of the
 * Unicode category So (other symbols, such as the Appearance choices' glyphs) or an Extended_Pictographic one.
 */
const GLYPH = /[\p{So}\p{Extended_Pictographic}]/u;
const holdsGlyph = (s) => GLYPH.test(String(s));
/**
 * The current entry's contract, shared with the menu suite (U4): the element carrying aria-current="page" is plain text.
 * It is no <a>, with or without href, no button, and carries no role link, button or menuitem, nor holds an element that
 * is or carries one of those (ADR Decision 5, currentKey).
 */
const isAnchorOrControl = (x) => x.type === 'a' || x.type === 'button' || x.props.href !== undefined || ['link', 'button', 'menuitem'].includes(x.props.role);
function currentEntryProblems(n) {
  const out = [];
  if (n.type === 'a') out.push(`it is an <a>${n.props.href === undefined ? ' with no href' : ''}`);
  if (n.props.href !== undefined) out.push('it carries an href');
  if (n.type === 'button') out.push('it is a button');
  if (['link', 'button', 'menuitem'].includes(n.props.role)) out.push(`it carries role ${n.props.role}`);
  const inner = all(n, (x) => x !== n && isAnchorOrControl(x));
  if (inner.length) out.push(`it holds ${inner.map((x) => `<${x.type}>${x.props.href !== undefined ? ` href=${show(x.props.href)}` : ''}${x.props.role ? ` role=${show(x.props.role)}` : ''}`).join(', ')}`);
  return out;
}
const h1Texts = (tree) => all(tree, isH1).map((n) => vtext(n).trim());
const buttonsReading = (scope, s) => buttons(scope).filter((b) => vtext(b).trim() === s);
const withRole = (scope, role) => all(scope, (n) => n.props.role === role);

const isRow = (n) => n.type === 'tr' || n.props.role === 'row';
const isCell = (n) => n.type === 'td' || n.type === 'th' || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(n.props.role);
/** An element that holds no element and no text: a bar's shape. A table cell, an image and a line break are no bar. */
const isBarShape = (n) => !isCell(n) && !['br', 'wbr', 'img', 'input'].includes(n.type)
  && !(n.children || []).some((c) => typeof c !== 'string' || c.trim());
/** Every bar shape in `scope`, hidden or not. */
const barShapes = (scope) => all(scope, isBarShape);
/** The elements on the way from `root` down to `target`, root first and target last; null when `target` is not inside. */
function ancestry(root, target) {
  if (!root || typeof root === 'string') return null;
  if (root === target) return [root];
  for (const c of root.children || []) {
    const below = ancestry(c, target);
    if (below) return [root, ...below];
  }
  return null;
}
/** Where `n` stands in a depth-first walk of `root`, or -1. */
function preorderIndex(root, n) {
  let i = 0;
  let at = -1;
  (function go(x) {
    if (at >= 0 || !x || typeof x === 'string') return;
    if (x === n) { at = i; return; }
    i += 1;
    for (const c of x.children || []) go(c);
  })(root);
  return at;
}
/** An element's mark, for messages: its type, class, role and design system piece. */
const markOf = (n) => [n.type, String(n.props.className || ''), String(n.props.role || ''), String(n.props['data-ds'] || '')].join('|');
/** The mark two renders of one element share: markOf with the first class alone, so a later state modifier class is no change. */
const baseMarkOf = (n) => [n.type, String(n.props.className || '').trim().split(/\s+/)[0], String(n.props.role || ''), String(n.props['data-ds'] || '')].join('|');
/**
 * The table's card: of the elements between the main region and the table, the one nearest the main region that holds
 * neither the h1 nor K1's kind line, so the page head stands outside it (story: the head, "then one card: the caption
 * ... and a table"). It is returned with its path of marks from the main region, so an earlier render can be held to
 * the same card. The card is hand-built (ADR Decision 7; design guide, Table card), so no class or piece names it.
 */
function tableCard(tree) {
  const w = W();
  const main = mainOf(tree);
  const table = main && all(main, (n) => n.type === 'table' || n.props.role === 'table')[0];
  const chain = table && ancestry(main, table);
  if (!chain) return null;
  const below = chain.slice(1);
  const k = below.findIndex((n) => !all(n, isH1).length && !hasText(n, w.K1.kind));
  if (k < 0) return null;
  return { node: below[k], path: below.slice(0, k + 1).map(markOf).join(' > '), basePath: below.slice(0, k + 1).map(baseMarkOf).join(' > ') };
}
/** Whether `n` is, or stands inside, the element at the card's base path (tableCard's basePath) from the main region of `tree`. */
function insideCardAt(tree, basePath, n) {
  const main = mainOf(tree);
  const chain = main && ancestry(main, n);
  if (!chain) return false;
  const marks = chain.slice(1).map(baseMarkOf);
  return marks.some((_, i) => marks.slice(0, i + 1).join(' > ') === basePath);
}
/**
 * The card that holds `n` under the page head: of the elements strictly between the main region and `n`, the one nearest
 * the main region that holds neither the h1 nor K1's kind line, as tableCard finds the table's; null when there is none.
 * A failed first read has no table, so the card is found from the failure itself, in the same render.
 */
function cardAround(tree, n) {
  const w = W();
  const main = mainOf(tree);
  const chain = main && ancestry(main, n);
  if (!chain) return null;
  return chain.slice(1, -1).find((x) => !all(x, isH1).length && !hasText(x, w.K1.kind)) || null;
}
const isPreviewCell = (n) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((n && n.props && n.props.className) || ''));
const isDataCell = (n) => !isPreviewCell(n) && ((n.type === 'td' && !n.props.role) || n.props.role === 'cell' || n.props.role === 'gridcell');
/** The column headers: the cells of visible rows that hold no data cell. */
function columnHeaders(scope) {
  // The words of a heading that sorts stand in its button (story tapestry-explorer-finish #14); any other's, outside one.
  const term = (x) => (typeof x === 'string' ? x : isHidden(x) || x.type === 'button' || x.props.role === 'button' ? '' : (x.children || []).map(term).join(''));
  return visibleAll(scope, isRow)
    .filter((r) => all(r, isDataCell).length === 0 && all(r, isCell).length > 0)
    .flatMap((r) => all(r, isCell).filter((c) => !isPreviewCell(c)).map((c) => headingWords(c) ?? term(c).replace(/\s+/g, ' ').trim()));
}
/** Visible rows that hold a data cell, with their cells (hidden cells kept, so positions hold). */
function dataRows(scope) {
  return visibleAll(scope, isRow).filter((r) => all(r, isDataCell).length > 0).map((r) => ({ node: r, cells: all(r, isCell).filter((c) => !isPreviewCell(c)) }));
}
/** The rows a reader sees: each a list of its cells' text, rows with no text left out. */
const rowsText = (tree) => dataRows(mainOf(tree) || tree).map((r) => r.cells.map((c) => vtext(c).trim())).filter((cells) => cells.some(Boolean));
const rowNamed = (tree, name) => dataRows(mainOf(tree) || tree).find((r) => r.cells.length && vtext(r.cells[0]).trim() === name);

const checks = (p) => p.f.calls.filter((c) => c.path === CHECK).length;
const listCalls = (p) => p.f.calls.filter((c) => c.path === LIST);
// Story #2: the placement read (placement=true) is neither the names read nor the counts read.
const namesReads = (p) => listCalls(p).filter((c) => c.query.get('counts') !== 'true' && c.query.get('placement') !== 'true');
const countsReads = (p) => listCalls(p).filter((c) => c.query.get('counts') === 'true');
const callsTo = (p, pth) => p.f.calls.filter((c) => c.path === pth).length;

async function openMenu(p, id) {
  const b = accountButton(outsideMain(p.env.tree));
  assert(b, `${id}: no account button named "${W().X5}" (X5) in the top bar (ADR Decision 5, buttonLabel)`);
  await click(p, b, 'the account button');
  const dd = dropdownOf(p.env.tree);
  assert(dd, `${id}: pressing the account button opened no menu (the product's account menu, .bs-usermenu-dropdown)`);
  return dd;
}
const signInButton = (tree) => buttonsReading(mainOf(tree) || tree, W().X28)[0];
/** The role line, anywhere on the page. */
const roleLines = (tree) => [W().X2, W().X3].filter((s) => hasText(tree, s));
/** Any account control outside the main area: a button (the account button, "Sign in with nostr") or the Appearance radio group. */
function accountControls(tree) {
  const bar = outsideMain(tree);
  return [...buttons(bar).map((b) => `button ${show(accessibleName(b) || vtext(b).trim())}`), ...withRole(bar, 'radiogroup').map((g) => `radio group ${show(g.props['aria-label'] || '')}`)];
}
/**
 * The top bar's wordmark: the design shell's home link, a link to "/" named "Brainstorm home" holding the product's
 * /brainstorm-wordmark.svg with an empty alt, and no design-system Wordmark (ADR tapestry-explorer-read/0009 Decisions
 * 1 and 2, superseding ADR 0001 Decision 7's two Wordmarks).
 */
const ADR_0009 = 'ADR tapestry-explorer-read/0009';
function homeLinkProblems(tree, id) {
  const bar = outsideMain(tree);
  const out = [];
  const marks = all(bar, (n) => n.props['data-ds'] === 'Wordmark');
  if (marks.length) out.push(`${id}: the top bar mounts no design-system Wordmark (${ADR_0009} Decision 2); got ${show(marks.map((m) => m.props['data-variant']))}`);
  const homes = all(bar, (n) => n.type === 'a' && n.props.href === '/');
  if (homes.length !== 1) { out.push(`${id}: the top bar holds one link to the landing page "/" (${ADR_0009} Decision 1); got ${homes.length}`); return out; }
  const home = homes[0];
  if (home.props['aria-label'] !== 'Brainstorm home') out.push(`${id}: the home link is named "Brainstorm home", the design shell's name (${ADR_0009} Decision 1); got ${show(home.props['aria-label'])}`);
  const imgs = all(home, (n) => n.type === 'img');
  if (imgs.length !== 1 || imgs[0].props.src !== '/brainstorm-wordmark.svg' || imgs[0].props.alt !== '') {
    out.push(`${id}: the home link holds one image, /brainstorm-wordmark.svg with an empty alt (${ADR_0009} Decision 1); got ${show(imgs.map((i) => ({ src: i.props.src, alt: i.props.alt })))}`);
  }
  const wordmarks = all(bar, (n) => n.type === 'img' && /wordmark/i.test(String(n.props.src || '')));
  if (wordmarks.length !== 1) out.push(`${id}: the top bar shows one wordmark image in either look (${ADR_0009} Decision 2); got ${show(wordmarks.map((i) => i.props.src))}`);
  return out;
}
/** An element in the main area whose role is `role` and whose text holds `s`. */
function panel(tree, role, s) {
  const main = mainOf(tree);
  if (!main) return null;
  return withRole(main, role).find((n) => vtext(n).includes(s)) || null;
}
/** The "Try again" that goes with a failure: inside its alert element if one is there, else the main area's one. */
function tryAgainFor(tree, alert) {
  const w = W();
  return buttonsReading(alert, w.X33)[0] || (buttonsReading(mainOf(tree) || tree, w.X33).length === 1 ? buttonsReading(mainOf(tree) || tree, w.X33)[0] : undefined);
}
/** Whether some element in `scope` reads exactly `s`, inline markup inside it or not. */
const hasText = (scope, s) => !!scope && visibleAll(scope, (n) => vtext(n).trim() === s).length > 0;
/** The first visible element reading exactly `s` none of whose child elements reads `s` too: the text's own element. */
const innermostReading = (scope, s) => visibleAll(scope, (n) => vtext(n).trim() === s
  && !(n.children || []).some((c) => typeof c !== 'string' && !isHidden(c) && vtext(c).trim() === s))[0] || null;
/**
 * What `scope` holds in reading order, one entry per design-system Wordmark ({ wordmark: variant }), per image
 * ({ image: src }), per visible button ({ button: accessible name }) and per visible string ({ text }), each with the
 * elements it stands within.
 */
function readingOrder(scope) {
  const out = [];
  (function go(n, within, hidden) {
    if (n === null || n === undefined) return;
    if (typeof n === 'string') { if (n.trim() && !hidden) out.push({ text: n.trim(), within }); return; }
    if (n.props['data-ds'] === 'Wordmark') { out.push({ wordmark: n.props['data-variant'], within }); return; }
    if (n.type === 'img') { if (!hidden) out.push({ image: n.props.src, within }); return; }
    const h = hidden || isHidden(n);
    if (n.type === 'button') { if (!h) out.push({ button: accessibleName(n), within }); return; }
    for (const c of n.children || []) go(c, [...within, n], h);
  })(scope, [], false);
  return out;
}
/** Every visible string in `scope`, trimmed, in document order, each with the elements it stands within (buttons' too). */
function visibleStrings(scope) {
  const out = [];
  (function go(n, within) {
    if (n === null || n === undefined) return;
    if (typeof n === 'string') { if (n.trim()) out.push({ text: n.trim(), within }); return; }
    if (isHidden(n)) return;
    for (const c of n.children || []) go(c, [...within, n]);
  })(scope, []);
  return out;
}
/**
 * Where text `s` stands among the visible strings of `scope`: the place of the first and of the last string inside the
 * innermost element that reads `s`, inline markup inside it or not; -1 when no element reads it.
 */
function placeOf(scope, order, s) {
  const el = innermostReading(scope, s);
  if (!el) return { first: -1, last: -1 };
  const at = order.map((l, i) => (l.within.includes(el) ? i : -1)).filter((i) => i >= 0);
  return at.length ? { first: at[0], last: at[at.length - 1] } : { first: -1, last: -1 };
}

// ── the checks every state runs (P28, P29, P31) ─────────────────────────────────────────────────────────────────────

/** P28: no role="alert" element and no alert stub outside the main area, and no "Show details". */
function p28Problems(tree, where) {
  const w = W();
  const out = [];
  const bar = outsideMain(tree);
  const alerts = withRole(bar, 'alert');
  if (alerts.length) out.push(`P28 (${where}): ${alerts.length} role="alert" element(s) outside the main area, ${show(alerts.map(vtext))}; each failure shows in the page and no alert sits in the top bar (B1)`);
  const stubbed = all(bar, (n) => n.props['data-stub']);
  if (stubbed.length) out.push(`P28 (${where}): the product's ${stubbed.map((n) => n.props['data-stub']).join(' and ')} stands outside the main area; the Explorer passes showAlerts false (ADR Decision 5)`);
  if (lines(tree).some((l) => l.includes(w.SHOW_DETAILS))) out.push(`P28 (${where}): "${w.SHOW_DETAILS}" shows; no failure in this story carries it (ADR, States as the page shows them)`);
  return out;
}
/** P29: exactly one main region and exactly one h1, reading `want`. */
function p29Problems(tree, where, want) {
  const out = [];
  const mains = all(tree, isMain);
  if (mains.length !== 1) out.push(`P29 (${where}): the page has exactly one main region (ADR Decision 4); got ${mains.length}`);
  const h1 = h1Texts(tree);
  if (h1.length !== 1) out.push(`P29 (${where}): the page has exactly one h1 (ADR Decision 4: one main heading); got ${h1.length}: ${show(h1)}`);
  else if (want !== undefined && h1[0] !== want) out.push(`P29 (${where}): the h1 reads ${show(want)}; got ${show(h1[0])}`);
  return out;
}
/**
 * P31: at most one design system Button is primary, and it is X28 where X28 shows, or CH2 in the left column of the
 * Concepts page (ADR tapestry-explorer-finish/0007 Decision 4); every other mounted Button, "Try
 * again" included, is secondary (design guide: "One filled button to a page"; the failure panel mounts the Button
 * secondary for "Try again", and the refusal the Button primary for "Sign in").
 */
function p31Problems(tree, where) {
  const w = W();
  const out = [];
  const isDs = (b) => b.props['data-ds'] === 'Button';
  const variant = (b) => b.props['data-variant'];
  const form = (b) => (isDs(b) ? `variant ${show(variant(b))}` : 'a button that is not the design system\'s');
  const ds = all(tree, isDs);
  const primaries = ds.filter((b) => variant(b) === 'primary');
  if (primaries.length > 1) out.push(`P31 (${where}): at most one design system Button is primary (a Button with no variant counts as primary); got ${show(primaries.map((b) => vtext(b).trim()))}`);
  for (const b of buttonsReading(tree, w.X28)) {
    if (!isDs(b) || variant(b) !== 'primary') out.push(`P31 (${where}): "${w.X28}" (X28) is the design system's primary Button, the one filled button of the page (story; B2); got ${form(b)}`);
  }
  for (const b of buttonsReading(tree, w.X33)) {
    if (!isDs(b) || variant(b) !== 'secondary') out.push(`P31 (${where}): "${w.X33}" (X33) is the design system's Button secondary (the failure panel's source in the design guide); got ${form(b)}`);
  }
  const others = ds.filter((b) => ![w.X28, w.X33, w.CH2].includes(vtext(b).trim()) && variant(b) !== 'secondary');
  if (others.length) out.push(`P31 (${where}): every mounted Button other than "${w.X28}" is secondary; got ${show(others.map((b) => [vtext(b).trim(), variant(b)]))}`);
  return out;
}
function frameChecks(tree, where, h1Want) {
  const problems = [...p28Problems(tree, where), ...p29Problems(tree, where, h1Want), ...p31Problems(tree, where)];
  assert(problems.length === 0, problems.join('; '));
}

// ── P0: the harness ─────────────────────────────────────────────────────────────────────────────────────────────────

test('P0: the render harness gives useReducer a third init argument and one stable dispatch, useId one stable id per hook, unmount cleanup, memo, forwardRef, useSyncExternalStore and onCommit (plan "Harness changes")', async () => {
  const env = jsxEnv();
  const R = env.React;
  const seen = { dispatches: new Set(), ids: [], states: [], effectRuns: 0, renders: 0 };
  function Probe() {
    const [n, dispatch] = R.useReducer((s, a) => s + a, 4, (x) => x * 10);
    const id = R.useId();
    const other = R.useId();
    seen.renders += 1;
    seen.dispatches.add(dispatch);
    seen.ids.push([id, other]);
    seen.states.push(n);
    R.useEffect(() => { seen.effectRuns += 1; if (n === 40) dispatch(2); }, [n, dispatch]);
    return env.h('p', null, String(n));
  }
  const tree = await env.mount(env.h(Probe));
  assert(env.errors.length === 0, `the probe threw: ${firstLine(env.errors[0] && env.errors[0].message)}`);
  assert(seen.states[0] === 40, `useReducer(reducer, 4, (x) => x * 10) starts from init(4), 40; got ${show(seen.states[0])}`);
  assert(text(tree) === '42', `the dispatch from an effect reaches the reducer, 40 + 2; got ${show(text(tree))}`);
  assert(seen.renders >= 2 && seen.dispatches.size === 1, `the dispatch is one function across ${seen.renders} renders; got ${seen.dispatches.size} different ones`);
  assert(seen.effectRuns === 2, `an effect keyed on [state, dispatch] runs once per state, 2 runs, since the dispatch never changes; got ${seen.effectRuns}`);
  const [first] = seen.ids;
  assert(typeof first[0] === 'string' && first[0] && first[0] !== first[1], `useId gives each hook its own non-empty id; got ${show(first)}`);
  assert(seen.ids.every(([a, b]) => a === first[0] && b === first[1]), `useId gives the same id on every render; got ${show(seen.ids)}`);

  // The rest of the plan's "Harness changes": an effect's cleanup runs when its component leaves the tree; memo and
  // forwardRef render their inner component, and forwardRef's render gets the ref apart from the props;
  // useSyncExternalStore reads the store on each render and renders again on a change it hears of; onCommit sees each
  // tree before that render's effects run.
  const log = [];
  const committed = [];
  const env2 = jsxEnv({ onCommit: (t) => { committed.push(text(t)); log.push('commit'); } });
  const R2 = env2.React;
  const h2 = env2.h;
  const Inner = R2.forwardRef(function Inner(props, ref) { log.push(`ref:${ref === props.expect ? 'same' : 'other'}:${'ref' in props}`); return h2('b', null, props.label); });
  const Memo = R2.memo(function Shown({ label }) { return h2('i', null, label); });
  function Leaves() { R2.useEffect(() => { log.push('mount'); return () => log.push('cleanup'); }, []); return h2('span', null, 'child'); }
  const listeners = new Set();
  let snap = 1;
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  const getSnap = () => snap;
  let setShow = null;
  function App() {
    const [showChild, s] = R2.useState(true);
    setShow = s;
    const v = R2.useSyncExternalStore(subscribe, getSnap);
    const r = R2.useRef(null);
    R2.useEffect(() => { log.push(`effect:v${v}`); }, [v]);
    return h2('div', null, h2(Inner, { label: 'fwd', ref: r, expect: r }), h2(Memo, { label: 'memo' }), showChild ? h2(Leaves) : null, `v${v}`);
  }
  await env2.mount(h2(App));
  assert(env2.errors.length === 0, `the second probe threw: ${firstLine(env2.errors[0] && env2.errors[0].message)}`);
  assert(text(env2.tree) === 'fwdmemochildv1', `memo and forwardRef render their inner component; got ${show(text(env2.tree))}`);
  assert(log.includes('ref:same:false'), `forwardRef's render gets the ref as its second argument and not among the props; got ${show(log)}`);
  assert(committed[0] === 'fwdmemochildv1' && log.indexOf('commit') >= 0 && log.indexOf('commit') < log.indexOf('effect:v1'), `onCommit sees the first tree before that render's effects run; got commits ${show(committed)} and log ${show(log)}`);
  setShow(false);
  await env2.settle();
  assert(text(env2.tree) === 'fwdmemov1' && log.filter((x) => x === 'cleanup').length === 1, `a component that leaves the tree runs its effect's cleanup once; got ${show(text(env2.tree))} and log ${show(log)}`);
  snap = 2;
  for (const fn of listeners) fn();
  await env2.settle();
  assert(text(env2.tree) === 'fwdmemov2' && log.includes('effect:v2'), `useSyncExternalStore renders again on a change the store reports; got ${show(text(env2.tree))}`);
});

// ── P1 to P3: the role check ────────────────────────────────────────────────────────────────────────────────────────

test('P1: while the role check runs, the main area shows X21 as its one heading inside a role="status" element, as words with no bars; the top bar shows the home link holding the wordmark (ADR 0009), X1 and the host, with no role line and no account control, whether AuthContext still loads or already holds the owner; one role check went out and no list-concepts request', async () => {
  // AuthContext loading, and AuthContext already settled on the owner: the gate holds no pubkey either way, so the bar
  // holds no account control and no role line (ADR Decision 4: "During the first check ... the bar holds no account
  // control"; the account menu follows the gate's pubkey, not AuthContext's user).
  for (const [what, auth] of [['AuthContext loading', 'LOADING'], ['AuthContext already holding the owner', 'OWNER_ANN']]) {
    const held = hold();
    const p = await openPage({ check: [held], auth });
    try {
      const w = W();
      const tree = p.env.tree;
      const main = mainOf(tree);
      assert(main, `P1 (${what}): the page has a main region while the role check runs (ADR Decision 4)`);
      const heads = all(main, isHeading);
      assert(heads.length === 1 && vtext(heads[0]).trim() === w.X21, `P1 (${what}): the main area's one heading reads "${w.X21}" (X21) while the role check runs (ADR Decision 3, "What a check shows"); got ${show(heads.map((x) => vtext(x).trim()))}`);
      const statuses = withRole(main, 'status');
      assert(statuses.some((s) => all(s, isHeading).some((x) => vtext(x).trim() === w.X21)), `P1 (${what}): X21 stands inside a role="status" element (ADR, States: reading captions are announced as a status); status elements: ${show(statuses.map(vtext))}`);
      const bars = [...all(main, isHidden).map((n) => `an aria-hidden <${n.type}>`), ...barShapes(main).map((n) => `an empty <${n.type}>`)];
      const said = strings(main).join('').trim();
      assert(said === w.X21 && bars.length === 0, `P1 (${what}): the main area holds X21 alone, as words, and no bars (ADR, States: "X21 as words, no bars"; Decision 3: X21 alone in the main area); it holds the text ${show(said)} and ${show(bars)}`);
      const problems = homeLinkProblems(tree, `P1 (${what})`);
      const barTree = outsideMain(tree);
      const bar = tokens(barTree);
      if (!hasText(barTree, w.X1)) problems.push(`P1 (${what}): the top bar shows "${w.X1}" (X1); it shows ${show(bar)}`);
      if (!hasText(barTree, HOST)) problems.push(`P1 (${what}): the top bar shows the host ${HOST} (window.location.host, ADR Decision 4); it shows ${show(bar)}`);
      if (roleLines(tree).length) problems.push(`P1 (${what}): no role line while the check runs (ADR Decision 3); got ${show(roleLines(tree))}`);
      if (accountControls(tree).length) problems.push(`P1 (${what}): no account control while the gate holds no pubkey, whatever AuthContext holds (ADR Decision 4); got ${show(accountControls(tree))}`);
      assert(problems.length === 0, problems.join('; '));
      assert(checks(p) === 1, `P1 (${what}): one role check went out, GET ${CHECK} (ADR Decision 3, "The start"); got ${checks(p)}`);
      assert(listCalls(p).length === 0, `P1 (${what}): no list-concepts request before a check passes (ADR Decision 3, "The table's reads"); got ${show(listCalls(p).map((c) => c.url))}`);
      frameChecks(tree, `the role check running, ${what}`, w.X21);
      healthy(p, what);
    } finally { p.restore(); }
  }
});

/** X212's own checks: the bar holds no account control and no role line, and "Try again" is the main area's one button. */
function x212BarProblems(tree, where) {
  const w = W();
  const out = [];
  if (accountControls(tree).length) out.push(`${where}: no account control on X212, whatever AuthContext holds (ADR Decision 4: "on X212 ... the bar holds no account control"); got ${show(accountControls(tree))}`);
  if (roleLines(tree).length) out.push(`${where}: no role line on X212 (ADR Decision 4, the frame states); got ${show(roleLines(tree))}`);
  const mainButtons = buttons(mainOf(tree) || tree).map((b) => accessibleName(b) || vtext(b).trim());
  if (show(mainButtons) !== show([w.X33])) out.push(`${where}: X212's "${w.X33}" is the main area's one button (the failure stands alone in the main area); got ${show(mainButtons)}`);
  return out;
}

test('P2: a role check that answers 500, fails on the network, or answers text that is not JSON shows X212 with "Try again" inside a role="alert" element in the main area, "Try again" its one button, with no account control and no role line, AuthContext loading or holding the owner; pressing it sends one more check and shows X21 while it runs; an owner answer then opens the table', async () => {
  const w = W();
  const runs = [
    ['a 500', ROLE.s500, 'LOADING'],
    ['a network failure', NET, 'LOADING'],
    ['a 200 whose body is not JSON', NOT_JSON, 'LOADING'],
    ['a 500, AuthContext already holding the owner', ROLE.s500, 'OWNER_ANN'],
  ];
  for (const [what, bad, auth] of runs) {
    const again = hold();
    const p = await openPage({ check: [bad, again], auth });
    try {
      let tree = p.env.tree;
      const alert = panel(tree, 'alert', w.X212);
      assert(alert, `P2 (${what}): X212 "${w.X212}" stands inside a role="alert" element in the main area (ADR Decision 3; States: failure panels are announced as an alert); main reads ${show(tokens(mainOf(tree) || tree))}`);
      const again2 = tryAgainFor(tree, alert);
      assert(again2, `P2 (${what}): X212 comes with one "${w.X33}" button (X33) in the main area; main buttons ${show(buttons(mainOf(tree) || tree).map((b) => vtext(b).trim()))}`);
      const barProblems = x212BarProblems(tree, `P2 (${what})`);
      assert(barProblems.length === 0, barProblems.join('; '));
      frameChecks(tree, `the role check failed on ${what}`, w.X212);
      assert(checks(p) === 1 && listCalls(p).length === 0, `P2 (${what}): one check and no list-concepts request before "${w.X33}"; got ${checks(p)} checks and ${listCalls(p).length} list reads`);
      await click(p, again2, `"${w.X33}" on X212`);
      tree = p.env.tree;
      assert(checks(p) === 2, `P2 (${what}): pressing "${w.X33}" sends one more role check (ADR Decision 3: X212's "Try again" checks again); got ${checks(p)} checks`);
      const status21 = withRole(mainOf(tree) || tree, 'status').some((s) => all(s, isHeading).some((x) => vtext(x).trim() === w.X21));
      assert(status21, `P2 (${what}): while the new check runs the page shows X21 "${w.X21}" as a heading in a role="status" element (ADR Decision 3: a check that starts while the state is failed shows X21); main reads ${show(tokens(mainOf(tree) || tree))}`);
      frameChecks(tree, `the second check running after ${what}`, w.X21);
      await release(p, again, ROLE.owner);
      tree = p.env.tree;
      assert(h1Texts(tree)[0] === w.X172[0] && namesReads(p).length >= 1, `P2 (${what}): an owner answer opens the Concepts table ("${w.X172[0]}" and a names read); got h1 ${show(h1Texts(tree))} and ${namesReads(p).length} names reads`);
      healthy(p, what);
    } finally { p.restore(); }
  }
  // X212 reached after a refusal: on an admin's page a counts read answers 403, and the refusal's role check answers
  // 500. The page held a pubkey until then; a failure holds none (ADR Decision 3, "The check"), so the bar holds no
  // account control (Decision 4).
  {
    const p = await openPage({ check: [ROLE.admin, ROLE.s500], counts: [R403], auth: 'ADMIN_BEA' });
    try {
      const tree = p.env.tree;
      assert(checks(p) === 2, `P2 (after a refusal): the 403 sent one role check; got ${checks(p)} checks in all`);
      assert(panel(tree, 'alert', w.X212), `P2 (after a refusal): the refusal's check answering 500 shows X212 "${w.X212}" in a role="alert" element; h1 ${show(h1Texts(tree))}, main reads ${show(tokens(mainOf(tree) || tree))}`);
      const barProblems = x212BarProblems(tree, 'P2 (X212 after a refusal)');
      assert(barProblems.length === 0, barProblems.join('; '));
      frameChecks(tree, 'X212 after a refusal', w.X212);
      healthy(p, 'X212 after a refusal');
    } finally { p.restore(); }
  }
});

test('P3: an ordinary visit makes one role check, whether AuthContext settles before or after it answers, and a later change of AuthContext starts none (ADR Decision 3)', async () => {
  const w = W();
  {
    const held = hold();
    const p = await openPage({ check: [held], auth: 'LOADING' });
    try {
      await setAuth(p, p.kit.OWNER_ANN);
      assert(checks(p) === 1, `P3 (AuthContext settles first): AuthContext settling starts no check; got ${checks(p)} checks`);
      await release(p, held, ROLE.owner);
      assert(h1Texts(p.env.tree)[0] === w.X172[0], `P3 (AuthContext settles first): the owner answer opens the table; h1 ${show(h1Texts(p.env.tree))}`);
      await setAuth(p, p.kit.OWNER_AS_GUEST);
      await setAuth(p, p.kit.NOBODY);
      assert(checks(p) === 1, `P3 (AuthContext settles first): one role check for the whole visit, and none when AuthContext changes later; got ${checks(p)}`);
      healthy(p, 'AuthContext settles first');
    } finally { p.restore(); }
  }
  {
    const p = await openPage({ check: [ROLE.owner], auth: 'LOADING' });
    try {
      assert(h1Texts(p.env.tree)[0] === w.X172[0], `P3 (the check answers first): the owner answer opens the table; h1 ${show(h1Texts(p.env.tree))}`);
      await setAuth(p, p.kit.OWNER_ANN);
      await setAuth(p, p.kit.OWNER_AS_GUEST);
      await setAuth(p, p.kit.NOBODY);
      assert(checks(p) === 1, `P3 (the check answers first): one role check for the whole visit, and none when AuthContext settles or changes later; got ${checks(p)}`);
      healthy(p, 'the check answers first');
    } finally { p.restore(); }
  }
});

// ── P4 to P7: the top bar and the account menu ──────────────────────────────────────────────────────────────────────

test('P4: on the owner\'s page the top bar reads in order: the home link to "/" holding the wordmark (ADR 0009), "Explorer", the host, "Your instance", then the button named "Account menu"; the host is no link; no alert and no setup alert sit outside the main area', async () => {
  const p = await openPage({ auth: 'OWNER_ANN' });
  try {
    const w = W();
    const tree = p.env.tree;
    const bar = outsideMain(tree);
    // Places in reading order: each image, each button and each visible string counts once. A text's place is its
    // first string, so an element that wraps the wordmark and "Explorer" together (a brand group, whose image adds no
    // text) does not move "Explorer" ahead of the wordmark.
    const order = readingOrder(bar);
    const at = (pred) => order.findIndex(pred);
    const textAt = (s) => { const el = innermostReading(bar, s); return el ? at((l) => l.text !== undefined && l.within.includes(el)) : -1; };
    const pos = {
      home: at((l) => l.image === '/brainstorm-wordmark.svg' && l.within.some((n) => n.type === 'a' && n.props.href === '/')),
      x1: textAt(w.X1),
      host: textAt(HOST),
      x2: textAt(w.X2),
      account: at((l) => l.button === w.X5),
    };
    const problems = homeLinkProblems(tree, 'P4');
    for (const [k, v] of Object.entries(pos)) if (v < 0) problems.push(`P4: the top bar holds no ${k === 'account' ? `button named "${w.X5}" (X5)` : k === 'host' ? `host ${HOST}` : k === 'x1' ? `"${w.X1}" (X1)` : k === 'x2' ? `"${w.X2}" (X2)` : 'home link holding the wordmark'}`);
    if (!problems.length && !(pos.home < pos.x1 && pos.x1 < pos.host && pos.host < pos.x2 && pos.x2 < pos.account)) {
      problems.push(`P4: the top bar reads, left to right, the home link, "${w.X1}", ${HOST}, "${w.X2}", then the account button (ADR Decision 4, ${ADR_0009} Decision 1); positions ${show(pos)}`);
    }
    const hostLinks = all(tree, (n) => n.type === 'a' && text(n).includes(HOST));
    if (hostLinks.length) problems.push(`P4: the host stands as plain text, no link (ADR Decision 4); got ${hostLinks.length} link(s) holding it`);
    assert(problems.length === 0, problems.join('; '));
    frameChecks(tree, "the owner's page", w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P5: an admin\'s page shows the role line "You are an admin here" (X3) in the top bar, and not "Your instance" (X2)', async () => {
  const p = await openPage({ check: [ROLE.admin], auth: 'ADMIN_BEA' });
  try {
    const w = W();
    const tree = p.env.tree;
    assert(h1Texts(tree)[0] === w.X172[0], `P5: an admin answer opens the table; h1 ${show(h1Texts(tree))}`);
    assert(hasText(outsideMain(tree), w.X3), `P5: the top bar reads "${w.X3}" (X3) for an admin (ADR Decision 4); it reads ${show(tokens(outsideMain(tree)))}`);
    assert(!hasText(tree, w.X2), `P5: an admin's page does not read "${w.X2}" (X2)`);
    frameChecks(tree, "an admin's page", w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P6: the open menu on the owner\'s page, in a window narrower than 1024 px, shows the host as its first line, X6 after "Searching as", "Explorer" as the current entry (aria-current="page" on plain text: no <a>, no button, no role link, button or menuitem, on it or inside it) right after "Tapestry Dashboard", no glyph, the Appearance choices, of which "Light", "Dark" and "System" each set their own value, and, for an owner whose AuthContext read gave guest, the Owner badge and the "Explorer" entry', async () => {
  // headNote shows below 1024 px only (ADR Decision 5; B23), by CSS or by a width check: the window is 800 px wide, and
  // matchMedia answers a max-width query under 1024 px true and a min-width query of 1024 px false.
  const p = await openPage({ auth: 'OWNER_AS_GUEST', width: NARROW });
  try {
    const w = W();
    const M = w.MENU;
    assert(h1Texts(p.env.tree)[0] === w.X172[0], `P6: the owner answer opens the table; h1 ${show(h1Texts(p.env.tree))}`);
    let dd = await openMenu(p, 'P6');
    const problems = [];
    const t = tokens(dd);
    if (t[0] !== HOST) problems.push(`P6: in a window ${NARROW} px wide the open menu's first line is the host ${HOST} (headNote, ADR Decision 5; B23); its lines begin ${show(t.slice(0, 3))}`);
    const iAs = t.indexOf(M.searchingAs);
    const iX6 = t.indexOf(w.X6);
    const iMine = t.indexOf(M.personal[0]);
    if (!(iAs >= 0 && iX6 > iAs && (iMine < 0 || iX6 < iMine))) problems.push(`P6: X6 "${w.X6}" stands under "${M.searchingAs}", before "${M.personal[0]}" (searchingAsNote, ADR Decision 5); positions ${show({ searchingAs: iAs, X6: iX6, firstPersonalLink: iMine })}`);
    const current = all(dd, (n) => n.props['aria-current'] === 'page');
    const currentProblems = current.length === 1 ? currentEntryProblems(current[0]) : [];
    if (current.length !== 1 || vtext(current[0]).trim() !== M.explorer || currentProblems.length) {
      problems.push(`P6: exactly one entry carries aria-current="page", reads "${M.explorer}" and is plain text: no <a> (with or without href), no button, and no role link, button or menuitem, on it or inside it (currentKey 'explorer', ADR Decision 5); got ${show(current.map((n) => ({ type: n.type, role: n.props.role, text: vtext(n), href: n.props.href })))}${currentProblems.length ? `: ${currentProblems.join(', ')}` : ''}`);
    }
    const e = entries(dd);
    if (e.indexOf(M.explorer) < 0 || e.indexOf(M.explorer) !== e.indexOf(M.dashboard) + 1) problems.push(`P6: "${M.explorer}" stands right after "${M.dashboard}" (ADR Decision 6; B1); entries ${show(e)}`);
    const glyphs = strings(dd).filter(holdsGlyph);
    if (glyphs.length) problems.push(`P6: the open menu shows words alone, no glyph (showIcons false, ADR Decision 5); got ${show(glyphs)}`);
    const radios = withRole(dd, 'radio').map((r) => vtext(r).trim());
    if (show(radios) !== show(M.appearance)) problems.push(`P6: the open menu holds the Appearance choices ${show(M.appearance)}; got ${show(radios)}`);
    if (!all(dd, (n) => vtext(n).trim() === M.owner).length) problems.push(`P6: the open menu shows the "${M.owner}" badge, from the gate's own answer, though AuthContext's read gave guest (menuUser, ADR Decision 4)`);
    assert(problems.length === 0, problems.join('; '));
    // Each choice in turn, Light, Dark, then System, writes its own value (the story: "Light" or "Dark" shows that look,
    // and "System" follows the device). The world starts at 'system', so System comes last, after a change.
    const wanted = [[M.appearance[1], 'light'], [M.appearance[2], 'dark'], [M.appearance[0], 'system']];
    for (const [choice, value] of wanted) {
      dd = dropdownOf(p.env.tree) || await openMenu(p, `P6 (${choice})`);
      const radio = withRole(dd, 'radio').find((r) => vtext(r).trim() === choice);
      const before = p.seen.appearance.length;
      await click(p, radio, `the Appearance choice "${choice}"`);
      const written = p.seen.appearance.slice(before);
      assert(written.length > 0 && written.every((v) => v === value), `P6: pressing "${choice}" sets the Appearance choice '${value}' and no other; it set ${show(written)} (all choices set: ${show(p.seen.appearance)})`);
    }
    dd = dropdownOf(p.env.tree) || dd;
    frameChecks(p.env.tree, "the owner's page with the account menu open", w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P7: pressing "My WoT" or the house choice sends no list-concepts request and leaves every row and count as it was; pages mounted with the point of view nosfabrica and user send the same requests and show the same rows (ADR Decision 2)', async () => {
  const w = W();
  const M = w.MENU;
  let firstUrls;
  let firstRows;
  {
    const p = await openPage({ auth: 'OWNER_ANN', pov: 'nosfabrica' });
    try {
      firstRows = rowsText(p.env.tree);
      firstUrls = listCalls(p).map((c) => c.url);
      assert(firstRows.length === ROWS.length, `P7: the owner's table shows ${ROWS.length} rows before the switch; got ${show(firstRows)}`);
      let dd = await openMenu(p, 'P7');
      const mine = buttonsReading(dd, M.myWot)[0];
      assert(mine && !isDisabled(mine), `P7: the open menu offers "${M.myWot}" (the reader has a delegate); got ${show(buttons(dd).map((b) => [vtext(b).trim(), b.props.disabled]))}`);
      await click(p, mine, `"${M.myWot}"`);
      assert(p.seen.pov.includes('user'), `P7: the press reached "Searching as"; selections: ${show(p.seen.pov)}`);
      dd = dropdownOf(p.env.tree) || await openMenu(p, 'P7');
      await click(p, buttonsReading(dd, M.house)[0], `the house choice "${M.house}"`);
      assert(p.seen.pov.includes('nosfabrica'), `P7: the house press reached "Searching as"; selections: ${show(p.seen.pov)}`);
      assert(listCalls(p).length === firstUrls.length, `P7: switching "Searching as" sends no list-concepts request (no Explorer module reads PovContext); got ${show(listCalls(p).map((c) => c.url).slice(firstUrls.length))}`);
      assert(show(rowsText(p.env.tree)) === show(firstRows), `P7: every row and count stays as it was; before ${show(firstRows)}, after ${show(rowsText(p.env.tree))}`);
      healthy(p, 'switching on one page');
    } finally { p.restore(); }
  }
  {
    const p = await openPage({ auth: 'OWNER_ANN', pov: 'user' });
    try {
      const urls = listCalls(p).map((c) => c.url);
      assert(show(urls) === show(firstUrls), `P7: a page mounted with the point of view "user" sends the same list-concepts requests as one with "nosfabrica"; ${show(urls)} against ${show(firstUrls)}`);
      assert(show(rowsText(p.env.tree)) === show(firstRows), `P7: and shows the same rows; ${show(rowsText(p.env.tree))} against ${show(firstRows)}`);
      healthy(p, 'mounted as user');
    } finally { p.restore(); }
  }
});

// ── P8, P9: the refusals ────────────────────────────────────────────────────────────────────────────────────────────

test('P8: a guest or customer answer shows X22 with the host as the main heading, X24 and X25, no role line, nothing of the table and no list-concepts request; X24 names the account by its profile name, else by the pubkey\'s first eight characters and "…"; the account menu holds "Sign out" and no badge and no "Explorer" entry', async () => {
  const w = W();
  const M = w.MENU;
  const x22 = fill(w.X22, { host: HOST });
  const cases = [
    ['guest, AuthContext with the same pubkey and the name Ann', ROLE.guest, 'STRANGER_ANN', fill(w.X24, { 'account name': 'Ann' })],
    ['guest, AuthContext still loading', ROLE.guest, 'LOADING', fill(w.X24, { 'account name': STRANGER.slice(0, 8) + ELLIPSIS })],
    ['customer, AuthContext with no user', ROLE.customer, 'NOBODY', fill(w.X24, { 'account name': STRANGER.slice(0, 8) + ELLIPSIS })],
  ];
  for (const [what, answer, auth, x24] of cases) {
    const p = await openPage({ check: [answer], auth });
    try {
      const tree = p.env.tree;
      const main = mainOf(tree) || tree;
      const problems = [];
      if (h1Texts(tree)[0] !== x22) problems.push(`the main heading reads X22 ${show(x22)}; got ${show(h1Texts(tree))}`);
      if (!hasText(main, x24)) problems.push(`X24 reads ${show(x24)} (ADR Decision 4: the name the account menu shows); main reads ${show(lines(main))}`);
      if (!hasText(main, w.X25)) problems.push(`X25 ${show(w.X25)} shows`);
      if (roleLines(tree).length) problems.push(`no role line on a refusal; got ${show(roleLines(tree))}`);
      const table = [w.X172[0], w.K1.kind, w.CP1, ...w.X86].filter((s) => hasText(tree, s));
      if (table.length) problems.push(`no name of the thing asked for: nothing of the Concepts table; got ${show(table)}`);
      if (listCalls(p).length) problems.push(`no list-concepts request for a refused reader; got ${show(listCalls(p).map((c) => c.url))}`);
      assert(problems.length === 0, `P8 (${what}): ${problems.join('; ')}`);
      frameChecks(tree, `the refusal, ${what}`, x22);
      if (auth === 'STRANGER_ANN') {
        const dd = await openMenu(p, `P8 (${what})`);
        const menuProblems = [];
        if (!buttonsReading(dd, M.signOut).length) menuProblems.push(`the open menu holds "${M.signOut}"`);
        const badges = all(dd, (n) => [M.owner, M.admin].includes(vtext(n).trim()));
        if (badges.length) menuProblems.push(`no "${M.owner}" or "${M.admin}" badge; got ${show(badges.map(vtext))}`);
        if (entries(dd).includes(M.explorer)) menuProblems.push(`no "${M.explorer}" entry for a refused reader (ADR Decision 6)`);
        assert(menuProblems.length === 0, `P8 (${what}): ${menuProblems.join('; ')}`);
      }
      healthy(p, what);
    } finally { p.restore(); }
  }
});

test('P9: an unauthenticated answer shows X26 with the host as the main heading, X27 and "Sign in"; no role line and no account control in the bar; no list-concepts request', async () => {
  const p = await openPage({ check: [ROLE.out], auth: 'NOBODY' });
  try {
    const w = W();
    const tree = p.env.tree;
    const x26 = fill(w.X26, { host: HOST });
    const problems = [];
    if (h1Texts(tree)[0] !== x26) problems.push(`the main heading reads X26 ${show(x26)}; got ${show(h1Texts(tree))}`);
    if (!hasText(mainOf(tree), w.X27)) problems.push(`X27 ${show(w.X27)} shows in the main area`);
    if (!signInButton(tree)) problems.push(`the main area holds the button "${w.X28}" (X28)`);
    if (roleLines(tree).length) problems.push(`no role line; got ${show(roleLines(tree))}`);
    if (accountControls(tree).length) problems.push(`no account control in the bar: no "Sign in with nostr", no compact Appearance control, no account button (ADR Decision 4); got ${show(accountControls(tree))}`);
    if (listCalls(p).length) problems.push(`no list-concepts request; got ${show(listCalls(p).map((c) => c.url))}`);
    assert(problems.length === 0, `P9: ${problems.join('; ')}`);
    frameChecks(tree, 'the refusal, signed out', x26);
    healthy(p);
  } finally { p.restore(); }
});

// ── P10, P11: "Sign in" from the page ───────────────────────────────────────────────────────────────────────────────

test('P10: pressing "Sign in" calls login() once and disables "Sign in" until the sign-in\'s check answers, so a second press calls nothing; when login() resolves one check goes out; an owner answer opens the table with no navigation (ADR Decision 3, "Sign in" from the page)', async () => {
  const signInCheck = hold();
  const p = await openPage({ check: [ROLE.out, signInCheck], auth: 'NOBODY' });
  try {
    const w = W();
    const pending = deferred();
    p.kit.loginImpl = () => pending.promise;
    await click(p, signInButton(p.env.tree), `"${w.X28}"`);
    assert(p.kit.loginCalls === 1, `P10: pressing "${w.X28}" calls login() once; got ${p.kit.loginCalls}`);
    let b = signInButton(p.env.tree);
    assert(b && isDisabled(b), `P10: "${w.X28}" is disabled while login() is pending; got ${b ? show(b.props.disabled) : 'no button'}`);
    await click(p, b, `"${w.X28}" a second time`);
    assert(p.kit.loginCalls === 1, `P10: a second press calls nothing; login() ran ${p.kit.loginCalls} times`);
    assert(checks(p) === 1, `P10: no check goes out while login() is pending; got ${checks(p)} checks`);
    pending.resolve();
    await calm(p);
    assert(checks(p) === 2, `P10: when login() resolves, one check goes out; got ${checks(p)} checks`);
    b = signInButton(p.env.tree);
    assert(b && isDisabled(b), `P10: "${w.X28}" stays disabled until the sign-in's check answers; got ${b ? show(b.props.disabled) : 'no button'}`);
    frameChecks(p.env.tree, 'the sign-in\'s check running', fill(w.X26, { host: HOST }));
    await release(p, signInCheck, ROLE.owner);
    const tree = p.env.tree;
    assert(h1Texts(tree)[0] === w.X172[0] && namesReads(p).length >= 1, `P10: the owner answer opens the table in place; h1 ${show(h1Texts(tree))}, ${namesReads(p).length} names reads`);
    assert(p.seen.navigated.length === 0 && p.seen.history.length === 0, `P10: the table opens with no navigation, at the same address (ADR Decision 4); got ${show({ navigated: p.seen.navigated, history: p.seen.history })}`);
    healthy(p);
  } finally { p.restore(); }
});

test('P11: when login() throws, no check goes out, "Sign in" is enabled again and the page stays as it was (ADR Decision 3)', async () => {
  const p = await openPage({ check: [ROLE.out], auth: 'NOBODY' });
  try {
    const w = W();
    const before = lines(p.env.tree);
    p.kit.loginImpl = async () => { const err = new Error('The signer declined'); err.code = 'SIGNER_DECLINED'; throw err; };
    await click(p, signInButton(p.env.tree), `"${w.X28}"`);
    assert(p.kit.loginCalls === 1, `P11: pressing "${w.X28}" calls login() once; got ${p.kit.loginCalls}`);
    assert(checks(p) === 1, `P11: a login() that throws starts no check; got ${checks(p)} checks`);
    const b = signInButton(p.env.tree);
    assert(b && !isDisabled(b), `P11: "${w.X28}" is enabled again; got ${b ? show(b.props.disabled) : 'no button'}`);
    assert(show(lines(p.env.tree)) === show(before), `P11: the page stays as it was; before ${show(before)}, after ${show(lines(p.env.tree))}`);
    frameChecks(p.env.tree, 'the refusal, signed out, after a failed sign-in', fill(w.X26, { host: HOST }));
    healthy(p);
  } finally { p.restore(); }
});

// ── P12 to P20: the Concepts table ──────────────────────────────────────────────────────────────────────────────────

/** A row's tree with its own name and key replaced, and keys, refs and handlers left out: what marks it apart. */
function shapeOf(n, subs) {
  const fix = (s) => subs.reduce((acc, [from, to]) => acc.split(from).join(to), s);
  const go = (x) => (typeof x === 'string' ? fix(x) : {
    type: x.type,
    props: Object.fromEntries(Object.entries(x.props).filter(([k]) => k !== 'key' && k !== 'ref').map(([k, v]) => [k, typeof v === 'function' ? 'fn' : typeof v === 'string' ? fix(v) : v])),
    children: (x.children || []).map(go),
  });
  return JSON.stringify(go(n));
}

test('P12: the owner\'s page opens on the Concepts table at /explorer/concepts; the main area reads K1\'s kind line, "Concepts" (its one h1), CP1 under it, the column headers "Name", "Sets", "Properties" and "Elements", then the rows; the table stands in one card beside the page head; no row shows its author\'s key or marks who owns it', async () => {
  const p = await openPage({ auth: 'LOADING' });
  try {
    const w = W();
    const tree = p.env.tree;
    const main = mainOf(tree);
    assert(main, 'P12: the page has a main region');
    const t = tokens(main);
    // Each text's place is its first string inside the innermost element that reads it, so inline markup inside a text
    // (the kind word set semibold, design guide: "Kind line ... with the kind word at 600") does not move or hide it.
    const order = visibleStrings(main);
    // Story #2: a heading's term is a string of its own in its sort button, so its place is the first visible string that reads it.
    // Story tapestry-explorer-finish #12: the tabs stand in the bar, over main, and CP1 comes right after the title.
    const h1At = order.findIndex((l, i) => i > placeOf(main, order, w.K1.kind).last && l.text === w.X172[0]);
    const pos = [w.K1.kind, w.X172[0], w.CP1, ...w.X86, ROWS[0].name].map((s) => (s === w.X172[0] ? h1At : w.X86.includes(s) ? order.findIndex((l) => l.text === s) : placeOf(main, order, s).first));
    assert(pos.every((v, i) => v >= 0 && (i === 0 || v > pos[i - 1])), `P12: the main area reads, in order, ${show([w.K1.kind, w.X172[0], w.CP1, ...w.X86, 'the rows'])} (story, The Concepts table; P1 and B5); positions ${show(pos)} in ${show(t)}`);
    assert(placeOf(main, order, w.CP1).first === h1At + 1, `P12: CP1 comes right after the title (ADR tapestry-explorer-finish/0007 Decision 4); after it comes ${show(order[h1At + 1] && order[h1At + 1].text)}`);
    assert(show(columnHeaders(main)) === show(w.X86), `P12: the table's column headers are ${show(w.X86)} (X86, all five since story #2); got ${show(columnHeaders(main))}`);
    const card = tableCard(tree);
    assert(card, `P12: the table stands in one card under the page head: an element inside the main region, holding the table, and holding neither the h1 "${w.X172[0]}" nor the kind line (story, "then one card"); the main region holds ${all(main, (n) => n.type === 'table' || n.props.role === 'table').length} table(s)`);
    assert(!hasText(card.node, w.CP1), `P12: CP1 stands in the left column, and the card holds the table alone; the card (${card.path}) reads ${show(tokens(card.node).slice(0, 6))}`);
    const names = rowsText(tree).map((r) => r[0]);
    assert(show(names) === show(ROWS.map((r) => r.name)), `P12: the rows come in the answer's name order; got ${show(names)}`);
    const shown = lines(main);
    const leaked = [OWNER, AUTHOR_A, AUTHOR_B].map((k) => k.slice(0, 8)).filter((k8) => shown.some((s) => s.includes(k8)));
    assert(leaked.length === 0, `P12: no row shows its author's key or its first eight characters (D2); found ${show(leaked)}`);
    const own = rowNamed(tree, 'dog');
    const other = rowNamed(tree, 'apple');
    assert(own && other, 'P12: the rows "dog" and "apple" show');
    assert(shapeOf(own.node, [['tk-dog', '<key>'], ['dog', '<name>']]) === shapeOf(other.node, [['tk-apple', '<key>'], ['apple', '<name>']]), 'P12: a row the owner wrote and a row another author wrote, with the same counts, look the same: no row marks who owns it (D2)');
    assert(p.seen.navigated.length === 0 && p.seen.history.length === 0, `P12: the page stays at /explorer/concepts; got ${show({ navigated: p.seen.navigated, history: p.seen.history })}`);
    frameChecks(tree, "the owner's table", w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P13: every list-concepts request carries pov=everyone; the names read at limit 200 and the counts read (counts=true) at limit 50 each follow their cursor to null, and the counts wait until the names are in (ADR Decision 2)', async () => {
  const namesTwo = hold();
  const p = await openPage({
    auth: 'LOADING',
    names: byCursor({ '': namesAnswer(ROWS4.slice(0, 2), 'n-1', 4), 'n-1': namesTwo }),
    counts: byCursor({ '': countsAnswer(ROWS4.slice(0, 2), 'c-1', 4), 'c-1': countsAnswer(ROWS4.slice(2), null, 4) }),
  });
  try {
    const w = W();
    assert(namesReads(p).length === 2, `P13: the names read follows its cursor: two names reads; got ${show(namesReads(p).map((c) => c.url))}`);
    assert(countsReads(p).length === 0, `P13: no counts read while the names are still coming in; got ${show(countsReads(p).map((c) => c.url))}`);
    await release(p, namesTwo, namesAnswer(ROWS4.slice(2), null, 4));
    const problems = [];
    for (const c of listCalls(p)) if (c.query.get('pov') !== 'everyone') problems.push(`${c.url} carries no pov=everyone`);
    const names = namesReads(p);
    const counts = countsReads(p);
    if (names.length !== 2) problems.push(`two names reads; got ${names.length}`);
    if (counts.length !== 2) problems.push(`two counts reads; got ${counts.length}`);
    for (const c of names) {
      if (c.query.get('limit') !== '200') problems.push(`a names read asks limit=200; ${c.url}`);
      if (c.query.has('counts') && c.query.get('counts') !== 'false') problems.push(`a names read asks no counts; ${c.url}`);
    }
    for (const c of counts) if (c.query.get('limit') !== '50') problems.push(`a counts read asks counts=true&limit=50; ${c.url}`);
    if (names[0] && names[0].query.has('cursor')) problems.push(`the first names read carries no cursor; ${names[0].url}`);
    if (names[1] && names[1].query.get('cursor') !== 'n-1') problems.push(`the second names read carries the first answer's cursor n-1; ${names[1].url}`);
    if (counts[0] && counts[0].query.has('cursor')) problems.push(`the first counts read carries no cursor; ${counts[0].url}`);
    if (counts[1] && counts[1].query.get('cursor') !== 'c-1') problems.push(`the second counts read carries the first answer's cursor c-1; ${counts[1].url}`);
    assert(problems.length === 0, `P13: ${problems.join('; ')}`);
    assert(show(rowsText(p.env.tree)) === show(ROWS4.map((r) => SHOWN[r.name])), `P13: all four rows show with their counts; got ${show(rowsText(p.env.tree))}`);
    frameChecks(p.env.tree, 'the owner\'s table over two pages', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P14: counts that arrive over two pages in an order other than the names\' reach the rows with the same tapestryKey; 1234 shows "1,234" and 0 shows "0" (ADR Decision 2; B34)', async () => {
  const rows = [
    { key: 'tk-apple', name: 'apple', author: AUTHOR_A, own: false, counts: { sets: 1234, properties: 0, elements: 7 } },
    { key: 'tk-dog', name: 'dog', author: OWNER, own: true, counts: { sets: 3, properties: 29320, elements: 0 } },
    { key: 'tk-mammal', name: 'mammal', author: AUTHOR_B, own: false, counts: { sets: 5, properties: 1, elements: 1234567 } },
    { key: 'tk-zebra', name: 'zebra', author: AUTHOR_A, own: false, counts: { sets: 1, properties: 0, elements: 2 } },
  ];
  const [apple, dog, mammal, zebra] = rows;
  const p = await openPage({
    names: [namesAnswer(rows)],
    counts: byCursor({ '': countsAnswer([zebra, apple], 'c-1', 4), 'c-1': countsAnswer([mammal, dog], null, 4) }),
  });
  try {
    const w = W();
    const want = [['apple', '1,234', '0', '7', SITS], ['dog', '3', '29,320', '0', SITS], ['mammal', '5', '1', '1,234,567', SITS], ['zebra', '1', '0', '2', SITS]];
    assert(show(rowsText(p.env.tree)) === show(want), `P14: each row shows the counts answered for its tapestryKey, whatever their order and page, as text in the en-US form (countText); want ${show(want)}, got ${show(rowsText(p.env.tree))}`);
    frameChecks(p.env.tree, 'the owner\'s table with counts by key', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P15: while the counts read is held, the names show and no count cell holds a digit or "Not counted"; every bar is hidden from assistive technology (ADR, States: one still bar in each count cell)', async () => {
  const p = await openPage({ counts: [hold()] });
  try {
    const w = W();
    const tree = p.env.tree;
    const rows = dataRows(mainOf(tree) || tree).filter((r) => r.cells.length && vtext(r.cells[0]).trim());
    assert(show(rows.map((r) => vtext(r.cells[0]).trim())) === show(ROWS.map((r) => r.name)), `P15: the names show while the counts read; got ${show(rows.map((r) => r.cells.map(vtext)))}`);
    const problems = [];
    for (const r of rows) {
      const name = vtext(r.cells[0]).trim();
      if (r.cells.length !== 5) { problems.push(`${name}: five cells (story #2 adds "Sits under"); got ${r.cells.length}`); continue; }
      for (const c of r.cells.slice(1, 4)) {
        const all_ = text(c);
        if (/\d/.test(all_) || all_.includes(w.X40)) problems.push(`${name}: a count cell holds no digit and no "${w.X40}" while the counts read; got ${show(all_)}`);
        const inside = all(c, (n) => n !== c).length;
        const seenInside = visibleAll(c, (n) => n !== c).length;
        if (!(isHidden(c) || (inside > 0 && seenInside === 0))) problems.push(`${name}: a count cell holds a bar, hidden from assistive technology (aria-hidden); it holds ${inside} element(s), ${seenInside} not hidden`);
      }
    }
    assert(problems.length === 0, `P15: ${problems.join('; ')}`);
    frameChecks(tree, 'the counts reading', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

/**
 * The skeleton's rows, read every way a builder may draw them, as lists of elements: the rows inside the hidden part
 * (table rows or role="row"); the children of one hidden block, read past any wrapper that holds a lone element; the
 * hidden elements themselves (hidden rows, or one hidden bar per row); their parents (visible rows whose bars are
 * hidden); the table rows that hold hidden bars; and, under the nearest element that holds every hidden one, the
 * branches that hold one (visible rows whose bars, each in a cell of its own, are hidden).
 */
function skeletonReadings(main) {
  const roots = [];
  (function go(n) {
    if (!n || typeof n === 'string') return;
    if (isHidden(n)) { roots.push(n); return; }
    for (const c of n.children || []) go(c);
  })(main);
  const elementsOf = (n) => (n.children || []).filter((c) => typeof c !== 'string');
  const parentOf = (n) => { const chain = ancestry(main, n); return chain && chain.length > 1 ? chain[chain.length - 2] : null; };
  const rowAbove = (n) => { const chain = ancestry(main, n) || []; return chain.slice(0, -1).reverse().find(isRow) || null; };
  const distinct = (xs) => [...new Set(xs.filter(Boolean))];
  const pastWrappers = (n) => { let x = n; while (elementsOf(x).length === 1) [x] = elementsOf(x); return x; };
  const branches = () => {
    const chains = roots.map((r) => ancestry(main, r));
    let k = 0;
    while (chains.every((c) => c.length > k + 1 && c[k] === chains[0][k])) k += 1;
    const top = chains[0][k - 1];
    return elementsOf(top).filter((c) => roots.some((r) => r === c || ancestry(c, r)));
  };
  const readings = {
    'rows inside the hidden part': roots.flatMap((r) => all(r, isRow)),
    'the children of one hidden block': roots.length === 1 ? elementsOf(roots[0]) : [],
    'the children of one hidden block, past lone wrappers': roots.length === 1 ? elementsOf(pastWrappers(roots[0])) : [],
    'the hidden elements': roots,
    'the parents of the hidden elements': distinct(roots.map(parentOf)),
    'the table rows above hidden bars': distinct(roots.map(rowAbove)),
    'the branches that hold hidden elements, under the nearest element that holds them all': roots.length > 1 ? branches() : [],
  };
  return { roots, readings };
}

test('P16: while the names read is held, a role="status" element holds X85 and nothing else, X85 stands under no aria-hidden element, five skeleton rows stand hidden from assistive technology (each row, or every bar in it, aria-hidden), the skeleton reads nothing to a screen reader, and no row shows (ADR, States: X85 over five still skeleton rows; bars are hidden from assistive technology)', async () => {
  const p = await openPage({ names: [hold()] });
  try {
    const w = W();
    const tree = p.env.tree;
    const main = mainOf(tree);
    assert(main, 'P16: the page has a main region');
    const statuses = withRole(main, 'status');
    assert(statuses.some((s) => vtext(s).trim() === w.X85), `P16: a role="status" element holds "${w.X85}" (X85) and nothing else a reader hears; status elements: ${show(statuses.map((s) => vtext(s).trim()))}`);
    assert(innermostReading(main, w.X85), `P16: X85 "${w.X85}" stands under no aria-hidden element, so assistive technology announces it (ADR, States: reading captions are announced as a status); the main area reads ${show(tokens(main))}`);
    const { roots, readings } = skeletonReadings(all(main, (n) => /(^|\s)explorer-columns-main(\s|$)/.test(String(n.props.className || '')))[0] || main);
    const five = Object.entries(readings).filter(([, rows]) => rows.length === 5);
    assert(roots.length > 0 && five.length > 0, `P16: five skeleton rows stand under X85, each row or every bar in it carrying aria-hidden="true" (ADR, States: "X85 over five still skeleton rows ... Bars are hidden from assistive technology"); the main area holds ${roots.length} aria-hidden element(s), read as rows: ${show(Object.fromEntries(Object.entries(readings).map(([k, v]) => [k, v.length])))}`);
    const shownBars = visibleAll(main, isBarShape).filter((n) => !/explorer-copy/.test(String(n.props.className || '')) && !(ancestry(main, n) || []).some((x) => /explorer-page-line/.test(String((x.props && x.props.className) || ''))));
    assert(shownBars.length === 0, `P16: every bar is hidden from assistive technology: no empty element stands outside an aria-hidden element; got ${show(shownBars.map((n) => `<${n.type} class=${show(n.props.className || '')}>`))}`);
    // A string counts as one of these texts when it stands inside an element whose whole visible text is that text, so
    // inline markup inside a text (the kind word set semibold) is no extra text.
    // Story tapestry-explorer-nodes #1 and tapestry-explorer-search-tapestries #3: the tabs of X172 stand in the bar (tapestry-explorer-finish #12).
    // Story tapestry-explorer-change #15: the owner (this page's reader) also has "New concept" (CH2) in the left column,
    // as a button, never as text in a skeleton row.
    assert(buttonsReading(main, w.CH2).length === 1, `P16: the owner's Concepts page holds one "${w.CH2}" button (CH2) while the names read; main buttons ${show(buttons(main).map((b) => vtext(b).trim()))}`);
    // The trail and "Copy link" (X13) head the left column (tapestry-explorer-finish #12).
    const allowed = [w.K1.kind, w.K1.title, w.X13, ...w.X172, w.CP1, w.CH2, w.X85, ...w.X86];
    const allowedEls = new Set(visibleAll(main, (n) => allowed.includes(vtext(n).trim())));
    const heard = visibleStrings(main).filter((l) => !l.within.some((el) => allowedEls.has(el))).map((l) => l.text);
    assert(heard.length === 0, `P16: the skeleton rows hold no text a screen reader reads: while the names read, the main area reads only the page head, CP1, "New concept" (CH2), X85 and the column headings; it also reads ${show(heard)}`);
    assert(rowsText(tree).length === 0, `P16: no row shows while the names read; got ${show(rowsText(tree))}`);
    assert(countsReads(p).length === 0, `P16: no counts read before the names are in (ADR Decision 2); got ${countsReads(p).length}`);
    frameChecks(tree, 'the names reading', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P17: a names read that answers 500 or fails on the network shows "The Explorer could not read the concepts of this graph." in a role="alert" element with "Try again", both inside the table\'s card, and no table row; pressing it sends one names read and then the counts, and no role check; a second names page that fails is read again by "Try again", with each row shown once (ADR Decisions 2 and 3)', async () => {
  const w = W();
  const x43 = fill(w.X43, { name: w.FILLS.concepts });
  for (const [what, bad] of [['a 500', R500], ['a network failure', NET]]) {
    const p = await openPage({ names: [bad, namesAnswer(ROWS)] });
    try {
      let tree = p.env.tree;
      const alert = panel(tree, 'alert', x43);
      assert(alert, `P17 (${what}): ${show(x43)} stands in a role="alert" element in the main area (X43; ADR, States); main reads ${show(tokens(mainOf(tree) || tree))}`);
      const again17 = tryAgainFor(tree, alert);
      assert(again17, `P17 (${what}): the failure comes with one "${w.X33}" button; main buttons ${show(buttons(mainOf(tree) || tree).map((b) => vtext(b).trim()))}`);
      assert(countsReads(p).length === 0, `P17 (${what}): no counts read after a failed names read; got ${countsReads(p).length}`);
      // The column headings may stay or go: the guide puts the panel "in the card under the head" and says no more. A
      // row of the body may not render, empty or skeleton, since the first read gave no row.
      const isHeadingRow = (r) => { const cells = all(r, isCell); return cells.length > 0 && cells.every((c) => c.type === 'th' || c.props.role === 'columnheader'); };
      const rowsWhileFailed = all(mainOf(tree) || tree, (n) => isRow(n) && !isHeadingRow(n)).length;
      assert(rowsWhileFailed === 0, `P17 (${what}): no row of the table's body renders while the first read has failed (design guide, Table card, "Failed, first read": "The failure panel stands in the card under the head"); got ${rowsWhileFailed} row(s)`);
      // X43 and its "Try again" stand in the table's card, under the page head (story: "a failed first read shows ...
      // (X43) in the table's card"; design guide, Table card: "The failure panel stands in the card under the head").
      // The card is found from the failure, in this render. CP1 stands in the left column, outside it (story
      // tapestry-explorer-finish #12).
      const card43 = cardAround(tree, alert);
      const cp1Shows = hasText(mainOf(tree), w.CP1);
      assert(card43 && ancestry(card43, again17) && cp1Shows && !hasText(card43, w.CP1), `P17 (${what}): X43 and its "${w.X33}" stand inside the table's card under the page head${cp1Shows ? '' : ', with CP1 in the left column'}, not beside it or in a card of their own; X43 stands within ${show((ancestry(mainOf(tree), alert) || []).slice(1).map(markOf))}${card43 ? `, in an element reading ${show(tokens(card43))}` : ''}`);
      frameChecks(tree, `the names failed on ${what}`, w.X172[0]);
      const failedTree = tree;
      await click(p, again17, `"${w.X33}" on X43`);
      tree = p.env.tree;
      assert(namesReads(p).length === 2, `P17 (${what}): "${w.X33}" sends one names read; got ${namesReads(p).length} names reads in all`);
      assert(countsReads(p).length === 1 && p.f.calls.indexOf(countsReads(p)[0]) > p.f.calls.indexOf(namesReads(p)[1]), `P17 (${what}): then the counts, after the names; got ${countsReads(p).length} counts reads`);
      assert(checks(p) === 1, `P17 (${what}): the table's "${w.X33}" never reaches the gate: no role check; got ${checks(p)} checks`);
      assert(show(rowsText(tree)) === show(ROWS.map((r) => SHOWN[r.name])) && !panel(tree, 'alert', x43), `P17 (${what}): the rows and counts then show and the failure leaves; got ${show(rowsText(tree))}`);
      const card = tableCard(tree);
      assert(card, `P17 (${what}): once the rows show, the table stands in one card under the page head (as P12)`);
      if (!cp1Shows) assert(insideCardAt(failedTree, card.basePath, card43), `P17 (${what}): with no CP1 on the failure, X43's card is the element the table then stands in (${card.path}); X43 stood within ${show((ancestry(mainOf(failedTree), alert) || []).slice(1).map(markOf))}`);
      healthy(p, what);
    } finally { p.restore(); }
  }
  // A names read that fails on its second page: the first page answered 200 with a cursor. "Try again" repeats the
  // names read (ADR Decision 3: "it repeats the names read and then the counts"), whether from the start or from the
  // failed page; either way it asks for no page but those of the names read, sends no role check, shows each row once,
  // and reads the counts after the last names page.
  {
    let pageTwoAsked = 0;
    const names = (call) => {
      const c = call.query.get('cursor') || '';
      if (c === '') return namesAnswer(ROWS4.slice(0, 2), 'n-1', 4);
      if (c === 'n-1') { pageTwoAsked += 1; return pageTwoAsked === 1 ? R500 : namesAnswer(ROWS4.slice(2), null, 4); }
      return status(400, { success: false, error: `unknown cursor ${c}`, code: 'invalid-cursor' });
    };
    const p = await openPage({ names, counts: [countsAnswer(ROWS4)] });
    try {
      let tree = p.env.tree;
      const alert = panel(tree, 'alert', x43);
      assert(alert, `P17 (page 2 failed): a names page that answers 500 after a first page with a cursor shows ${show(x43)} in a role="alert" element; main reads ${show(tokens(mainOf(tree) || tree))}`);
      assert(countsReads(p).length === 0, `P17 (page 2 failed): no counts read after a failed names read; got ${countsReads(p).length}`);
      const again = tryAgainFor(tree, alert);
      assert(again, `P17 (page 2 failed): the failure comes with one "${w.X33}" button`);
      const before = p.f.calls.length;
      await click(p, again, `"${w.X33}" after page 2 failed`);
      tree = p.env.tree;
      const after = p.f.calls.slice(before);
      const bad = after.filter((c) => c.path === LIST && c.query.get('counts') !== 'true' && !['', 'n-1'].includes(c.query.get('cursor') || ''));
      assert(bad.length === 0, `P17 (page 2 failed): "${w.X33}" asks only for pages of the names read, from the start or from the failed page's cursor n-1; got ${show(bad.map((c) => c.url))}`);
      assert(after.some((c) => c.path === LIST && c.query.get('cursor') === 'n-1' && c.query.get('counts') !== 'true'), `P17 (page 2 failed): "${w.X33}" reads the page that failed again; it asked for ${show(after.map((c) => c.url))}`);
      assert(after.filter((c) => c.path === CHECK).length === 0, `P17 (page 2 failed): the table's "${w.X33}" sends no role check; got ${after.filter((c) => c.path === CHECK).length}`);
      const lastNames = Math.max(...namesReads(p).map((c) => p.f.calls.indexOf(c)));
      assert(countsReads(p).length >= 1 && countsReads(p).every((c) => p.f.calls.indexOf(c) > lastNames), `P17 (page 2 failed): the counts read follows the last names page; got ${show(after.map((c) => c.url))}`);
      assert(show(rowsText(tree)) === show(ROWS4.map((r) => SHOWN[r.name])) && !panel(tree, 'alert', x43), `P17 (page 2 failed): every row then shows once, in name order, with its counts, and the failure leaves; want ${show(ROWS4.map((r) => SHOWN[r.name]))}, got ${show(rowsText(tree))}`);
      healthy(p, 'page 2 failed');
    } finally { p.restore(); }
  }
});

test('P18: a counts read that answers 500 or fails on the network fills every count cell with "Not counted" under a role="alert" strip "The Explorer could not read the counts." with "Try again", the strip before the table body\'s first row; the names stay; pressing it sends counts reads only, then the counts show and the strip leaves (ADR Decision 2; B34; PRD 5.19)', async () => {
  for (const [what, bad] of [['a 500', R500], ['a network failure (a TypeError)', NET]]) {
    const p = await openPage({ counts: [bad, countsAnswer(ROWS)] });
    try {
      const w = W();
      const x43 = fill(w.X43, { name: w.FILLS.counts });
      let tree = p.env.tree;
      const want = ROWS.map((r) => [r.name, w.X40, w.X40, w.X40, SITS]);
      assert(show(rowsText(tree)) === show(want), `P18 (${what}): each count cell reads "${w.X40}" (X40) and the names stay; want ${show(want)}, got ${show(rowsText(tree))}`);
      const strip = panel(tree, 'alert', x43);
      assert(strip, `P18 (${what}): a role="alert" strip reads ${show(x43)} (X43 with B34's "the counts"); main reads ${show(tokens(mainOf(tree) || tree))}`);
      const again18 = tryAgainFor(tree, strip);
      assert(again18, `P18 (${what}): the strip comes with one "${w.X33}" button; main buttons ${show(buttons(mainOf(tree) || tree).map((b) => vtext(b).trim()))}`);
      const firstRow = dataRows(mainOf(tree))[0].node;
      const at = { strip: preorderIndex(tree, strip), firstRow: preorderIndex(tree, firstRow) };
      assert(at.strip >= 0 && at.strip < at.firstRow, `P18 (${what}): the strip stands before the table body's first row in document order ("Not counted" under the strip, story and B34; PRD 5.19: the strip stands over the card); positions in a depth-first walk ${show(at)}`);
      frameChecks(tree, `the counts failed on ${what}`, w.X172[0]);
      await click(p, again18, `"${w.X33}" on the strip`);
      tree = p.env.tree;
      assert(namesReads(p).length === 1 && checks(p) === 1, `P18 (${what}): "${w.X33}" repeats the counts alone: no names read and no role check; got ${namesReads(p).length} names reads and ${checks(p)} checks`);
      assert(countsReads(p).length === 2, `P18 (${what}): "${w.X33}" sends a counts read; got ${countsReads(p).length} counts reads in all`);
      assert(show(rowsText(tree)) === show(ROWS.map((r) => SHOWN[r.name])), `P18 (${what}): the counts then show; got ${show(rowsText(tree))}`);
      assert(!panel(tree, 'alert', x43), `P18 (${what}): the strip leaves once the counts are in`);
      healthy(p, what);
    } finally { p.restore(); }
  }
});

test('P19: a row the counts answer misses reads "Not counted" in its count cells, under the strip; the other rows show their counts (ADR Decision 2)', async () => {
  const p = await openPage({ counts: [countsAnswer([ROWS[0], ROWS[2]])] });
  try {
    const w = W();
    const tree = p.env.tree;
    const want = [SHOWN.apple, ['dog', w.X40, w.X40, w.X40, SITS], SHOWN.mammal];
    assert(show(rowsText(tree)) === show(want), `P19: the row the counts answer misses reads "${w.X40}" and the others show their counts; want ${show(want)}, got ${show(rowsText(tree))}`);
    const x43 = fill(w.X43, { name: w.FILLS.counts });
    const strip = panel(tree, 'alert', x43);
    assert(strip && tryAgainFor(tree, strip), `P19: the missed row stands under the strip ${show(x43)} with "${w.X33}", as a failed count does (ADR Decision 2); main reads ${show(tokens(mainOf(tree) || tree))}`);
    frameChecks(tree, 'a row the counts missed', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P20: an empty names answer shows "No concepts yet." (L16\'s title) and, for the owner and an admin, CH158 in place of L16\'s body, and sends no counts read (story tapestry-explorer-change #15; any other reader still reads L16, held in tapestry-explorer-new-concept.test.js NC17)', async () => {
  for (const [who, o] of [['the owner', {}], ['an admin', { check: [ROLE.admin], auth: 'ADMIN_BEA' }]]) {
    const p = await openPage({ ...o, names: [namesAnswer([])], counts: [countsAnswer([])] });
    try {
      const w = W();
      const tree = p.env.tree;
      const body = fill(w.L16.body, { graph: w.FILLS.graph });
      assert(hasText(mainOf(tree), w.L16.title) && hasText(mainOf(tree), w.CH158), `P20 (${who}): the main area reads ${show(w.L16.title)} (L16) and ${show(w.CH158)} (CH158, ADR tapestry-explorer-change/0015 Decision 10); it reads ${show(lines(mainOf(tree) || tree))}`);
      assert(!hasText(mainOf(tree), body), `P20 (${who}): not L16's body ${show(body)}, which sends a writer to the Dashboard`);
      assert(rowsText(tree).length === 0, `P20 (${who}): no row shows; got ${show(rowsText(tree))}`);
      assert(countsReads(p).length === 0, `P20 (${who}): an empty names answer sends no counts read (story Deviations: "An empty names answer sends no counts read"); got ${countsReads(p).length}`);
      frameChecks(tree, `no concept, ${who}`, w.X172[0]);
      healthy(p);
    } finally { p.restore(); }
  }
});

// ── P21 to P26: 401, 403, the menu's reads, and "Sign out" ──────────────────────────────────────────────────────────

test('P21: a names read that answers 401 on the owner\'s page shows X29 as the main heading and "Sign in" as the main area\'s one button; no role line, no account control, no table, and no new role check (ADR Decision 3, "After the page opened")', async () => {
  const p = await openPage({ names: [R401], auth: 'OWNER_ANN' });
  try {
    const w = W();
    const tree = p.env.tree;
    const main = mainOf(tree) || tree;
    const problems = [];
    if (h1Texts(tree)[0] !== w.X29) problems.push(`the main heading reads X29 ${show(w.X29)}; got ${show(h1Texts(tree))}`);
    const mainButtons = buttons(main).map((b) => vtext(b).trim());
    if (show(mainButtons) !== show([w.X28])) problems.push(`"${w.X28}" is the main area's one button; got ${show(mainButtons)}`);
    if (roleLines(tree).length) problems.push(`no role line; got ${show(roleLines(tree))}`);
    if (accountControls(tree).length) problems.push(`no account control: the gate holds no pubkey (ADR Decision 4); got ${show(accountControls(tree))}`);
    const table = [w.X172[0], w.CP1, ...w.X86].filter((s) => hasText(tree, s));
    if (table.length || rowsText(tree).length) problems.push(`no table; got ${show(table)} and ${rowsText(tree).length} rows`);
    if (checks(p) !== 1) problems.push(`a 401 starts no role check; got ${checks(p)} checks`);
    assert(problems.length === 0, `P21: ${problems.join('; ')}`);
    frameChecks(tree, 'signed out during a visit', w.X29);
    healthy(p);
  } finally { p.restore(); }
});

test('P22: a counts read that answers 403 on an admin\'s page shows the refusal and sends one role check; while it runs the open menu shows no badge and no "Explorer" and still holds "Sign out", whose press calls logout() once and whose check waits for the running one, then goes out alone; the running check\'s answer names the reader in X24 (ADR Decision 3, "After the page opened"; Decision 4, menuUser)', async () => {
  const recheck = hold();
  const p = await openPage({ check: [ROLE.admin, recheck], counts: [R403], auth: 'ADMIN_BEA' });
  try {
    const w = W();
    const M = w.MENU;
    const x22 = fill(w.X22, { host: HOST });
    let tree = p.env.tree;
    assert(h1Texts(tree)[0] === x22, `P22: a 403 shows the refusal, X22 ${show(x22)}; h1 ${show(h1Texts(tree))}`);
    assert(checks(p) === 2, `P22: a 403 sends one role check; got ${checks(p)} checks in all`);
    assert(!roleLines(tree).length, `P22: the refusal shows no role line; got ${show(roleLines(tree))}`);
    frameChecks(tree, 'refused after a 403, its check running', x22);
    const dd = await openMenu(p, 'P22');
    const badges = all(dd, (n) => [M.owner, M.admin].includes(vtext(n).trim()));
    assert(badges.length === 0, `P22: while the check runs the open menu shows no "${M.owner}" or "${M.admin}" badge (a 403 drops the classification); got ${show(badges.map(vtext))}`);
    assert(!entries(dd).includes(M.explorer), `P22: while the check runs the open menu shows no "${M.explorer}" entry; entries ${show(entries(dd))}`);
    await release(p, recheck, ROLE.guest);
    tree = p.env.tree;
    const x24 = fill(w.X24, { 'account name': STRANGER.slice(0, 8) + ELLIPSIS });
    assert(hasText(mainOf(tree), x24), `P22: the check's answer names the reader in X24, ${show(x24)} (its pubkey is not AuthContext's); main reads ${show(lines(mainOf(tree) || tree))}`);
    assert(checks(p) === 2, `P22: that answer starts no further check; got ${checks(p)}`);
    healthy(p);
  } finally { p.restore(); }
  // While the refusal's check runs, the 403 kept the pubkey "so 'Sign out' stays" (ADR Decision 3). Pressing it awaits
  // logout(), and its check waits for the running one: one more check goes out once the running one answers.
  {
    const recheck2 = hold();
    const p2 = await openPage({ check: [ROLE.admin, recheck2, ROLE.out], counts: [R403], auth: 'ADMIN_BEA' });
    try {
      const w = W();
      const M = w.MENU;
      assert(checks(p2) === 2, `P22 (Sign out during the refusal's check): the 403 sent one role check; got ${checks(p2)} checks in all`);
      const dd = await openMenu(p2, 'P22 (Sign out during the refusal\'s check)');
      const out = buttonsReading(dd, M.signOut)[0];
      assert(out, `P22: while the refusal's check runs, the open menu still holds "${M.signOut}" (ADR Decision 3: a 403 "keeps the pubkey so 'Sign out' stays"); its buttons ${show(buttons(dd).map((b) => vtext(b).trim()))}`);
      await click(p2, out, `"${M.signOut}" during the refusal's check`);
      assert(p2.kit.logoutCalls === 1, `P22: "${M.signOut}" calls AuthContext's logout() once; got ${p2.kit.logoutCalls}`);
      assert(checks(p2) === 2, `P22: no further role check goes out while the refusal's check runs; the sign-out's check waits (ADR Decision 3, one check at a time); got ${checks(p2)} checks`);
      await release(p2, recheck2, ROLE.guest);
      assert(checks(p2) === 3, `P22: once the refusal's check answers, exactly one more check goes out, the sign-out's; got ${checks(p2)} checks`);
      await calm(p2);
      assert(checks(p2) === 3, `P22: and no further one; got ${checks(p2)} checks`);
      const x26 = fill(w.X26, { host: HOST });
      assert(h1Texts(p2.env.tree)[0] === x26, `P22: the sign-out's check answers unauthenticated and a refused reader ends at X26 ${show(x26)}; h1 ${show(h1Texts(p2.env.tree))}`);
      healthy(p2, 'Sign out during the refusal\'s check');
    } finally { p2.restore(); }
  }
});

test('P23: with AuthContext loading throughout, through the gate\'s pass, two names pages and two counts pages, /api/user-prefs, /api/grapevine/preferences and /api/profiles are each read once (ADR Decision 4: menuUser through useMemo)', async () => {
  const p = await openPage({
    auth: 'LOADING',
    names: byCursor({ '': namesAnswer(ROWS4.slice(0, 2), 'n-1', 4), 'n-1': namesAnswer(ROWS4.slice(2), null, 4) }),
    counts: byCursor({ '': countsAnswer(ROWS4.slice(0, 2), 'c-1', 4), 'c-1': countsAnswer(ROWS4.slice(2), null, 4) }),
  });
  try {
    const w = W();
    assert(namesReads(p).length === 2 && countsReads(p).length === 2 && rowsText(p.env.tree).length === 4, `P23: the page read two names pages and two counts pages and shows four rows; got ${namesReads(p).length}, ${countsReads(p).length} and ${rowsText(p.env.tree).length}`);
    const reads = Object.fromEntries(MENU_READS.map((m) => [m, callsTo(p, m)]));
    assert(MENU_READS.every((m) => reads[m] === 1), `P23: the account menu reads each of its three addresses once; got ${show(reads)}`);
    frameChecks(p.env.tree, 'the owner\'s table over two pages', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

/**
 * After a sign-out's check answered unauthenticated: AuthContext sets the old user back (a new object, the same reader),
 * the page renders again, and the bar still holds no account control and no role line; the heading stays and no check
 * goes out (ADR Decision 3: "The gate then holds no pubkey, so the account menu leaves the bar, even if AuthContext
 * later sets the old user back"; Decision 4).
 */
async function signedOutBarAfterOldUser(p, id, oldUser, h1Want, checksWant) {
  await setAuth(p, oldUser);
  const tree = p.env.tree;
  const problems = [];
  if (accountControls(tree).length) problems.push(`no account control once AuthContext sets the old user back, as a new object; got ${show(accountControls(tree))}`);
  if (roleLines(tree).length) problems.push(`no role line; got ${show(roleLines(tree))}`);
  if (h1Texts(tree)[0] !== h1Want) problems.push(`the main heading stays ${show(h1Want)}; got ${show(h1Texts(tree))}`);
  if (checks(p) !== checksWant) problems.push(`AuthContext starts no check: ${checksWant} in all; got ${checks(p)}`);
  assert(problems.length === 0, `${id} (AuthContext sets the old user back after the sign-out): ${problems.join('; ')}`);
}

test('P24: "Sign out" on the owner\'s page with the logout request held sends no role check until it answers, then one; that check answers unauthenticated and the page shows X29 with no account button and no role line, which stay away when AuthContext sets the old user back (ADR Decision 3, "Sign out" from the account menu)', async () => {
  const p = await openPage({ check: [ROLE.owner, ROLE.out], auth: 'OWNER_ANN' });
  try {
    const w = W();
    const M = w.MENU;
    const loggingOut = deferred();
    p.kit.logoutImpl = () => loggingOut.promise;
    const dd = await openMenu(p, 'P24');
    await click(p, buttonsReading(dd, M.signOut)[0], `"${M.signOut}"`);
    assert(p.kit.logoutCalls === 1, `P24: "${M.signOut}" calls AuthContext's logout() once; got ${p.kit.logoutCalls}`);
    assert(checks(p) === 1, `P24: no role check while the logout request is pending; got ${checks(p)} checks`);
    loggingOut.resolve();
    await calm(p);
    assert(checks(p) === 2, `P24: one role check once logout() settles; got ${checks(p)} checks`);
    const tree = p.env.tree;
    assert(h1Texts(tree)[0] === w.X29, `P24: the unauthenticated answer shows X29 ${show(w.X29)} for a reader who stood in the page as the owner; h1 ${show(h1Texts(tree))}`);
    assert(!accountButton(tree) && accountControls(tree).length === 0, `P24: no account button, and no other account control, once the gate holds no pubkey, though AuthContext still holds the user (ADR Decisions 3 and 4); got ${show(accountControls(tree))}`);
    assert(!roleLines(tree).length, `P24: no role line on X29; got ${show(roleLines(tree))}`);
    frameChecks(tree, 'signed out from the account menu', w.X29);
    await signedOutBarAfterOldUser(p, 'P24', p.kit.OWNER_ANN_AGAIN, w.X29, 2);
    healthy(p);
  } finally { p.restore(); }
});

test('P25: "Sign out" on the refusal ends at X26 with no account control and no role line, though AuthContext still holds the user and later sets the old user back (ADR Decision 3: a refused reader who signs out gets the refusal\'s advice to sign in; Decision 4)', async () => {
  const p = await openPage({ check: [ROLE.guest, ROLE.out], auth: 'STRANGER_ANN' });
  try {
    const w = W();
    const dd = await openMenu(p, 'P25');
    await click(p, buttonsReading(dd, w.MENU.signOut)[0], `"${w.MENU.signOut}"`);
    const x26 = fill(w.X26, { host: HOST });
    assert(p.kit.logoutCalls === 1 && checks(p) === 2, `P25: "${w.MENU.signOut}" calls logout() once, then one role check; got ${p.kit.logoutCalls} and ${checks(p)} checks`);
    assert(h1Texts(p.env.tree)[0] === x26, `P25: the page ends at X26 ${show(x26)}; h1 ${show(h1Texts(p.env.tree))}`);
    assert(accountControls(p.env.tree).length === 0 && !roleLines(p.env.tree).length, `P25: on X26 the bar holds no account control and no role line, though AuthContext still holds the user (ADR Decision 4: "while the reader is signed out ... the bar holds no account control"); got ${show(accountControls(p.env.tree))} and ${show(roleLines(p.env.tree))}`);
    frameChecks(p.env.tree, 'signed out from the refusal', x26);
    await signedOutBarAfterOldUser(p, 'P25', p.kit.STRANGER_ANN_AGAIN, x26, 2);
    healthy(p);
  } finally { p.restore(); }
});

test('P26: a held counts read, then "Sign out" starts a held check, then the counts read answers 401, which gives X29; "Sign in" with a login() that resolves at once sends no check while the first runs and exactly one after it answers, and stays disabled until that one answers (ADR Decision 3, one check at a time)', async () => {
  const signOutCheck = hold();
  const signInCheck = hold();
  const countsHeld = hold();
  const p = await openPage({ check: [ROLE.owner, signOutCheck, signInCheck], counts: [countsHeld], auth: 'OWNER_ANN' });
  try {
    const w = W();
    const M = w.MENU;
    const dd = await openMenu(p, 'P26');
    await click(p, buttonsReading(dd, M.signOut)[0], `"${M.signOut}"`);
    assert(checks(p) === 2, `P26: "${M.signOut}" starts one check; got ${checks(p)} checks`);
    await release(p, countsHeld, R401);
    assert(h1Texts(p.env.tree)[0] === w.X29, `P26: the counts read's 401 gives X29 while the sign-out check runs; h1 ${show(h1Texts(p.env.tree))}`);
    await click(p, signInButton(p.env.tree), `"${w.X28}" on X29`);
    assert(p.kit.loginCalls === 1, `P26: "${w.X28}" calls login() once; got ${p.kit.loginCalls}`);
    assert(checks(p) === 2, `P26: no check goes out while the sign-out check runs; the sign-in's check waits; got ${checks(p)} checks`);
    let b = signInButton(p.env.tree);
    assert(b && isDisabled(b), `P26: "${w.X28}" is disabled while its check waits; got ${b ? show(b.props.disabled) : 'no button'}`);
    await release(p, signOutCheck, ROLE.out);
    assert(checks(p) === 3, `P26: exactly one check goes out after the sign-out check answers; got ${checks(p)} checks`);
    assert(h1Texts(p.env.tree)[0] === w.X29, `P26: the sign-out check's unauthenticated answer keeps X29; h1 ${show(h1Texts(p.env.tree))}`);
    b = signInButton(p.env.tree);
    assert(b && isDisabled(b), `P26: "${w.X28}" stays disabled while the sign-in's check runs; got ${b ? show(b.props.disabled) : 'no button'}`);
    frameChecks(p.env.tree, 'X29 with the sign-in\'s check running', w.X29);
    await release(p, signInCheck, ROLE.out);
    b = signInButton(p.env.tree);
    assert(b && !isDisabled(b), `P26: "${w.X28}" is enabled again once the sign-in's check answers; got ${b ? show(b.props.disabled) : 'no button'}`);
    assert(checks(p) === 3, `P26: no further check; got ${checks(p)}`);
    healthy(p);
  } finally { p.restore(); }
});

// ── P28 to P31: every state ─────────────────────────────────────────────────────────────────────────────────────────

let walkMemo = null;
/** One snapshot of every state this story draws, for P28 to P31. */
function walk() {
  if (!walkMemo) walkMemo = buildWalk();
  return walkMemo;
}
async function buildWalk() {
  const w = W();
  const x22 = fill(w.X22, { host: HOST });
  const out = [];
  async function at(where, h1, opts, act) {
    const p = await openPage(opts);
    try {
      if (act) await act(p);
      out.push({ where, h1, tree: p.env.tree, touched: p.doc.touched.slice() });
      healthy(p, where);
    } finally { p.restore(); }
  }
  // A state "with the account menu open" is one only if the menu opened; openMenu fails the walk otherwise.
  const menuOpen = async (p) => { await openMenu(p, 'the walk'); };
  await at('the role check running (X21)', w.X21, { check: [hold()] });
  await at('the role check failed (X212)', w.X212, { check: [ROLE.s500] });
  await at('the refusal, signed in (X22)', x22, { check: [ROLE.guest], auth: 'STRANGER_ANN' });
  await at('the refusal with its account menu open', x22, { check: [ROLE.guest], auth: 'STRANGER_ANN' }, menuOpen);
  await at('the refusal, signed out (X26)', fill(w.X26, { host: HOST }), { check: [ROLE.out], auth: 'NOBODY' });
  await at('the names reading (X85)', w.X172[0], { names: [hold()] });
  await at('the names failed (X43)', w.X172[0], { names: [R500] });
  await at('no concept (L16)', w.X172[0], { names: [namesAnswer([])], counts: [countsAnswer([])] });
  await at('the counts reading', w.X172[0], { counts: [hold()] });
  await at('the counts failed', w.X172[0], { counts: [R500] });
  await at("the owner's table", w.X172[0], {});
  await at("the owner's table with the account menu open", w.X172[0], { auth: 'OWNER_ANN' }, menuOpen);
  await at("an admin's table", w.X172[0], { check: [ROLE.admin], auth: 'ADMIN_BEA' });
  await at('signed out during a visit (X29)', w.X29, { names: [R401] });
  await at('refused after a 403, its check running', x22, { check: [ROLE.admin, hold()], counts: [R403], auth: 'ADMIN_BEA' });
  return out;
}
function overWalk(snaps, problemsOf) {
  const problems = snaps.flatMap((s) => problemsOf(s));
  assert(problems.length === 0, problems.join('; '));
}

test('P28: in every state no role="alert" element and no alert stub stands outside the main area, and no "Show details" shows (B1; ADR, States)', async () => {
  overWalk(await walk(), (s) => p28Problems(s.tree, s.where));
});

test('P29: every state has exactly one main region and exactly one h1: "Whole graph" on the table, and the state\'s first line on X21, X212, X22, X26 and X29 (ADR Decision 4)', async () => {
  overWalk(await walk(), (s) => p29Problems(s.tree, s.where, s.h1));
});

test('P30: in every state the frame\'s root element carries the class explorer, and the one thing the page sets on the document element is its skin (ADR Decision 7: the Explorer follows <html data-appearance> through CSS alone; data-skin="2" is ADR tapestry-explorer-finish/0004 Decision 1)', async () => {
  overWalk(await walk(), (s) => {
    const out = [];
    const roots = (s.tree.children || []).filter((c) => typeof c !== 'string');
    if (roots.length !== 1 || !hasClass(roots[0], 'explorer')) out.push(`P30 (${s.where}): the page renders one root element carrying the class explorer; got ${show(roots.map((r) => ({ type: r.type, className: r.props.className })))}`);
    const skin = ['setAttribute', 'data-skin', '2'];
    if (!s.touched.length || s.touched.some((t) => show(t) !== show(skin))) out.push(`P30 (${s.where}): the page sets ${show(skin)} on the document element, and nothing else; got ${show(s.touched)}`);
    return out;
  });
});

test('P31: in every state at most one design system Button is primary, and it is "Sign in" (X28) where X28 shows; every other mounted Button, "Try again" included, is secondary', async () => {
  overWalk(await walk(), (s) => p31Problems(s.tree, s.where));
});

// ── P32: from X29, the same owner signs in again ────────────────────────────────────────────────────────────────────

test('P32: from X29, "Sign in" and an owner answer with the same pubkey open the table again (ADR Decision 3: the sign-in\'s check covers a sign-in from X29 with the same pubkey)', async () => {
  const p = await openPage({ check: [ROLE.owner, ROLE.owner], counts: [R401, countsAnswer(ROWS)], auth: 'OWNER_ANN' });
  try {
    const w = W();
    assert(h1Texts(p.env.tree)[0] === w.X29, `P32: the counts read's 401 shows X29; h1 ${show(h1Texts(p.env.tree))}`);
    await click(p, signInButton(p.env.tree), `"${w.X28}" on X29`);
    const tree = p.env.tree;
    assert(p.kit.loginCalls === 1 && checks(p) === 2, `P32: "${w.X28}" calls login() once, then one role check; got ${p.kit.loginCalls} and ${checks(p)} checks`);
    assert(h1Texts(tree)[0] === w.X172[0], `P32: the owner answer with the same pubkey opens the table again; h1 ${show(h1Texts(tree))}`);
    assert(namesReads(p).length === 2, `P32: the table reads its names again (opensTable from signed-out-during-visit into owner); got ${namesReads(p).length} names reads in all`);
    assert(show(rowsText(tree)) === show(ROWS.map((r) => SHOWN[r.name])), `P32: the rows and counts show again; got ${show(rowsText(tree))}`);
    assert(accountButton(outsideMain(tree)), `P32: the account button stands in the bar again`);
    frameChecks(tree, "the owner's table, signed in again", w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

// ── P33 to P35: late answers, an answer with the same role, and an admin's flows ────────────────────────────────────

/** Press the open menu's "Sign out" (logout() settles at once unless the test set otherwise). */
async function signOutFromMenu(p, id) {
  const M = W().MENU;
  const dd = await openMenu(p, id);
  const b = buttonsReading(dd, M.signOut)[0];
  assert(b, `${id}: the open menu holds "${M.signOut}"`);
  await click(p, b, `"${M.signOut}"`);
}

test('P33: a graph read\'s answer that arrives after the page left the owner\'s state is dropped: a late names 200 after X29 draws no table and starts no counts read; a late names 403 after X29 starts no role check; a late counts 200 after a refusal changes nothing in the main area and starts no further read (ADR Decision 3, "The table\'s reads")', async () => {
  const w = W();
  const tableWords = [w.X172[0], w.K1.kind, w.CP1, ...w.X86];
  // The names read is held; "Sign out" ends at X29; then the names read answers 200 with rows.
  for (const [what, late] of [['a names read answering 200 with rows', namesAnswer(ROWS)], ['a names read answering 403', R403]]) {
    const namesHeld = hold();
    const p = await openPage({ check: [ROLE.owner, ROLE.out], names: [namesHeld], auth: 'OWNER_ANN' });
    try {
      assert(namesReads(p).length === 1 && h1Texts(p.env.tree)[0] === w.X172[0], `P33 (${what}): the owner's table reads its names; h1 ${show(h1Texts(p.env.tree))}, ${namesReads(p).length} names reads`);
      await signOutFromMenu(p, `P33 (${what})`);
      assert(h1Texts(p.env.tree)[0] === w.X29 && checks(p) === 2, `P33 (${what}): "Sign out" and an unauthenticated answer give X29; h1 ${show(h1Texts(p.env.tree))}, ${checks(p)} checks`);
      const mainBefore = lines(mainOf(p.env.tree) || p.env.tree);
      const readsBefore = listCalls(p).length;
      await release(p, namesHeld, late);
      const tree = p.env.tree;
      const problems = [];
      if (h1Texts(tree)[0] !== w.X29) problems.push(`X29 stays the main heading; got ${show(h1Texts(tree))}`);
      const drawn = tableWords.filter((s) => hasText(tree, s));
      if (drawn.length || all(tree, (n) => n.type === 'table' || n.props.role === 'table').length || rowsText(tree).length) problems.push(`no table and no row render; got ${show(drawn)} and ${show(rowsText(tree))}`);
      if (listCalls(p).length !== readsBefore) problems.push(`no graph read goes out (no counts read); got ${show(listCalls(p).slice(readsBefore).map((c) => c.url))}`);
      if (checks(p) !== 2) problems.push(`no role check goes out; got ${checks(p)} checks in all`);
      if (show(lines(mainOf(tree) || tree)) !== show(mainBefore)) problems.push(`the main area stays as it was; before ${show(mainBefore)}, after ${show(lines(mainOf(tree) || tree))}`);
      assert(problems.length === 0, `P33 (${what}, arriving after X29): the answer is dropped: ${problems.join('; ')}`);
      healthy(p, what);
    } finally { p.restore(); }
  }
  // The counts read is held; "Sign out" is pressed and its check names a reader who may not open the Explorer (the
  // session changed in another tab), so the page shows the refusal; then the counts read answers 200, with a cursor.
  {
    const countsHeld = hold();
    // The first counts page is held; its cursor c-1 would lead to a last page, so a page that follows it shows.
    const counts = (call) => (call.query.get('cursor') === 'c-1' ? countsAnswer(ROWS.slice(2), null, ROWS.length) : countsHeld);
    const p = await openPage({ check: [ROLE.owner, ROLE.guest], counts, auth: 'OWNER_ANN' });
    try {
      const x22 = fill(w.X22, { host: HOST });
      assert(countsReads(p).length === 1 && rowsText(p.env.tree).length === ROWS.length, `P33 (late counts): the owner's table shows its rows and reads its counts; got ${show(rowsText(p.env.tree))} and ${countsReads(p).length} counts reads`);
      await signOutFromMenu(p, 'P33 (late counts)');
      assert(h1Texts(p.env.tree)[0] === x22 && checks(p) === 2, `P33 (late counts): a check answering guest shows the refusal X22; h1 ${show(h1Texts(p.env.tree))}, ${checks(p)} checks`);
      const mainBefore = lines(mainOf(p.env.tree) || p.env.tree);
      const readsBefore = listCalls(p).length;
      await release(p, countsHeld, countsAnswer(ROWS.slice(0, 2), 'c-1', ROWS.length));
      const tree = p.env.tree;
      const problems = [];
      if (show(lines(mainOf(tree) || tree)) !== show(mainBefore)) problems.push(`nothing in the main area changes; before ${show(mainBefore)}, after ${show(lines(mainOf(tree) || tree))}`);
      if (listCalls(p).length !== readsBefore) problems.push(`no further graph read goes out (the answer's cursor is not followed); got ${show(listCalls(p).slice(readsBefore).map((c) => c.url))}`);
      if (checks(p) !== 2) problems.push(`no role check goes out; got ${checks(p)} checks in all`);
      assert(problems.length === 0, `P33 (late counts, arriving after the refusal): the answer is dropped: ${problems.join('; ')}`);
      healthy(p, 'late counts');
    } finally { p.restore(); }
  }
});

test('P34: an answer with the same role starts no graph read again: "Sign out" on the owner\'s page whose logout() leaves the session in place, so its check answers owner with the same pubkey, sends no names or counts read, keeps the rows and counts while the check runs and after it answers, and leaves the account menu\'s three reads at one each (ADR Decision 3, "An answer with the same role changes nothing"; Decision 4, the menu\'s user through useMemo keyed on the held pubkey and classification)', async () => {
  const held = hold();
  const p = await openPage({ check: [ROLE.owner, held], auth: 'OWNER_ANN' });
  try {
    const w = W();
    const want = ROWS.map((r) => SHOWN[r.name]);
    assert(show(rowsText(p.env.tree)) === show(want), `P34: the owner's table shows its rows and counts; got ${show(rowsText(p.env.tree))}`);
    const readsBefore = listCalls(p).map((c) => c.url);
    const menuBefore = Object.fromEntries(MENU_READS.map((m) => [m, callsTo(p, m)]));
    assert(MENU_READS.every((m) => menuBefore[m] === 1), `P34: the account menu read each of its three addresses once; got ${show(menuBefore)}`);
    // logout() settles but the session stays (its request failed), so the role check answers the same owner.
    await signOutFromMenu(p, 'P34');
    assert(p.kit.logoutCalls === 1 && checks(p) === 2, `P34: "Sign out" calls logout() once, then one role check; got ${p.kit.logoutCalls} and ${checks(p)} checks`);
    let tree = p.env.tree;
    assert(h1Texts(tree)[0] === w.X172[0] && show(rowsText(tree)) === show(want), `P34: while that check runs the page stays as it was (ADR Decision 3: "Any other check leaves the page as it is until it answers"); h1 ${show(h1Texts(tree))}, rows ${show(rowsText(tree))}`);
    await release(p, held, ROLE.owner);
    tree = p.env.tree;
    const problems = [];
    const readsAfter = listCalls(p).map((c) => c.url);
    if (show(readsAfter) !== show(readsBefore)) problems.push(`no names or counts read goes out again; got ${show(readsAfter.slice(readsBefore.length))}`);
    if (h1Texts(tree)[0] !== w.X172[0] || show(rowsText(tree)) !== show(want)) problems.push(`the rows and counts stay; h1 ${show(h1Texts(tree))}, rows ${show(rowsText(tree))}`);
    if (!accountButton(outsideMain(tree)) || !hasText(outsideMain(tree), w.X2)) problems.push(`the account button and the role line "${w.X2}" stay in the bar; it reads ${show(tokens(outsideMain(tree)))}`);
    if (checks(p) !== 2) problems.push(`no further check; got ${checks(p)}`);
    const menuAfter = Object.fromEntries(MENU_READS.map((m) => [m, callsTo(p, m)]));
    if (!MENU_READS.every((m) => menuAfter[m] === 1)) problems.push(`a check that starts and answers with the same pubkey and classification gives the account menu no new user, so it reads none of its three addresses again (ADR Decision 4: the object changes only when AuthContext's user or the held pubkey or classification does); got ${show(menuAfter)}`);
    assert(problems.length === 0, `P34 (the check answered owner with the same pubkey): ${problems.join('; ')}`);
    frameChecks(tree, "the owner's table after a check with the same role", w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P35: an admin\'s flows: "Sign in" from X26 whose check answers admin opens the table, with names and counts reads, the rows and the role line "You are an admin here"; an admin\'s "Sign out" ends at X29 with no account control and no role line, which stay away when AuthContext sets the old user back (ADR Decisions 3 and 4: owner and admin enter alike)', async () => {
  const w = W();
  {
    const p = await openPage({ check: [ROLE.out, ROLE.admin], auth: 'NOBODY' });
    try {
      const x26 = fill(w.X26, { host: HOST });
      assert(h1Texts(p.env.tree)[0] === x26, `P35 (sign-in as admin): the page opens on X26 ${show(x26)}; h1 ${show(h1Texts(p.env.tree))}`);
      await click(p, signInButton(p.env.tree), `"${w.X28}"`);
      const tree = p.env.tree;
      const problems = [];
      if (p.kit.loginCalls !== 1 || checks(p) !== 2) problems.push(`"${w.X28}" calls login() once, then one role check; got ${p.kit.loginCalls} and ${checks(p)} checks`);
      if (h1Texts(tree)[0] !== w.X172[0]) problems.push(`the admin answer opens the table, h1 "${w.X172[0]}"; got ${show(h1Texts(tree))}`);
      if (namesReads(p).length !== 1 || countsReads(p).length !== 1) problems.push(`a names read and then a counts read go out; got ${namesReads(p).length} and ${countsReads(p).length}`);
      if (show(rowsText(tree)) !== show(ROWS.map((r) => SHOWN[r.name]))) problems.push(`the rows and counts show; got ${show(rowsText(tree))}`);
      if (!hasText(outsideMain(tree), w.X3)) problems.push(`the bar reads "${w.X3}" (X3); it reads ${show(tokens(outsideMain(tree)))}`);
      if (!accountButton(outsideMain(tree))) problems.push(`the account button stands in the bar`);
      assert(problems.length === 0, `P35 (sign-in as admin): ${problems.join('; ')}`);
      frameChecks(tree, "an admin's table after sign-in", w.X172[0]);
      healthy(p, 'sign-in as admin');
    } finally { p.restore(); }
  }
  {
    const p = await openPage({ check: [ROLE.admin, ROLE.out], auth: 'ADMIN_BEA' });
    try {
      assert(h1Texts(p.env.tree)[0] === w.X172[0], `P35 (an admin signs out): the admin's table opens; h1 ${show(h1Texts(p.env.tree))}`);
      await signOutFromMenu(p, 'P35 (an admin signs out)');
      const tree = p.env.tree;
      const problems = [];
      if (p.kit.logoutCalls !== 1 || checks(p) !== 2) problems.push(`"${w.MENU.signOut}" calls logout() once, then one role check; got ${p.kit.logoutCalls} and ${checks(p)} checks`);
      if (h1Texts(tree)[0] !== w.X29) problems.push(`an admin who stood in the page and signs out gets X29 ${show(w.X29)}, as an owner does (ADR Decision 3), not X26; h1 ${show(h1Texts(tree))}`);
      if (accountControls(tree).length) problems.push(`no account control on X29; got ${show(accountControls(tree))}`);
      if (roleLines(tree).length) problems.push(`no role line on X29; got ${show(roleLines(tree))}`);
      assert(problems.length === 0, `P35 (an admin signs out): ${problems.join('; ')}`);
      frameChecks(tree, 'an admin signed out from the account menu', w.X29);
      await signedOutBarAfterOldUser(p, 'P35', p.kit.ADMIN_BEA_AGAIN, w.X29, 2);
      healthy(p, 'an admin signs out');
    } finally { p.restore(); }
  }
});

// ── P36, P37: added at review round 1 ───────────────────────────────────────────────────────────────────────────────

/** Whether a count cell holds a bar: no digit and no X40, and every element inside it hidden from assistive technology. */
function holdsBar(c, w) {
  const t = text(c);
  if (/\d/.test(t) || t.includes(w.X40)) return false;
  const inside = all(c, (n) => n !== c).length;
  return isHidden(c) || (inside > 0 && visibleAll(c, (n) => n !== c).length === 0);
}
/** Each row's cells as the reader meets them: a count cell that holds a bar reads "bar". */
function rowsWithBars(tree, w) {
  return dataRows(mainOf(tree) || tree).map((r) => r.cells.map((c, i) => (i > 0 && i < 4 && holdsBar(c, w) ? 'bar' : vtext(c).trim())))
    .filter((cells) => cells.some(Boolean));
}

test('P36: a concept with no name shows "no name of its own" (X84) alone in its name cell, last, and its counts reach it by tapestryKey (ADR Amendment 1 item 2; review round 1)', async () => {
  const NAMELESS = { key: 'tk-nameless', name: null, author: AUTHOR_B, own: false, counts: { sets: 4, properties: 0, elements: 1 } };
  const p = await openPage({ names: [namesAnswer([...ROWS, NAMELESS])], counts: [countsAnswer([NAMELESS, ...ROWS])] });
  try {
    const w = W();
    const tree = p.env.tree;
    const want = [SHOWN.apple, SHOWN.dog, SHOWN.mammal, [w.X84, '4', '0', '1', SITS]];
    assert(show(rowsText(tree)) === show(want), `P36: the concept with no name reads "${w.X84}" (X84) alone in its name cell, where the server put it, and shows the counts answered for its tapestryKey; want ${show(want)}, got ${show(rowsText(tree))}`);
    assert(!panel(tree, 'alert', fill(w.X43, { name: w.FILLS.counts })), 'P36: every row holds its counts, so no strip shows');
    frameChecks(tree, 'a concept with no name', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P37: a counts read that fails on a later page keeps the counts of the pages before it; the other rows hold a bar while that page is pending and read "Not counted" after, under the strip; "Try again" sends counts reads only, the rows with counts keep them meanwhile, and the rest fill (story Deviations: "A counts read that fails partway"; review round 1)', async () => {
  const [apple, dog, mammal, zebra] = ROWS4;
  const later = hold();
  const againFirst = hold();
  const again = hold();
  let firstCalls = 0;
  let laterCalls = 0;
  // The first counts page answers apple and dog at once. The later page is held, then fails. Asked again, each page is
  // held: the first, so the test reads the rows before any page of "Try again" answers; then the later one, which
  // answers mammal and zebra. A "Try again" that starts from the first page, or resumes at the later one, meets a held
  // page either way.
  const p = await openPage({
    names: [namesAnswer(ROWS4)],
    counts: (call) => {
      const cursor = call.query.get('cursor') || '';
      if (cursor === '') { firstCalls += 1; return firstCalls === 1 ? countsAnswer([apple, dog], 'c-1', 4) : againFirst; }
      if (cursor !== 'c-1') return status(400, { success: false, error: `unknown cursor ${cursor}`, code: 'invalid-cursor' });
      laterCalls += 1;
      return laterCalls === 1 ? later : again;
    },
  });
  try {
    const w = W();
    const x43 = fill(w.X43, { name: w.FILLS.counts });
    const bars = (name) => [name, 'bar', 'bar', 'bar', SITS];
    const notCounted = (name) => [name, w.X40, w.X40, w.X40, SITS];
    let tree = p.env.tree;
    let want = [SHOWN.apple, SHOWN.dog, bars('mammal'), bars('zebra')];
    assert(show(rowsWithBars(tree, w)) === show(want), `P37: while the later page is pending, the rows the first page answered show their counts and the others hold a bar in each count cell; want ${show(want)}, got ${show(rowsWithBars(tree, w))}`);
    assert(!panel(tree, 'alert', x43), 'P37: no strip shows while the later page is pending');
    await release(p, later, R500);
    tree = p.env.tree;
    want = [SHOWN.apple, SHOWN.dog, notCounted('mammal'), notCounted('zebra')];
    assert(show(rowsText(tree)) === show(want), `P37: once the later page fails, apple and dog keep their counts and the others read "${w.X40}"; want ${show(want)}, got ${show(rowsText(tree))}`);
    const strip = panel(tree, 'alert', x43);
    const button = strip && tryAgainFor(tree, strip);
    assert(button, `P37: the strip ${show(x43)} stands with "${w.X33}"; main reads ${show(tokens(mainOf(tree) || tree))}`);
    frameChecks(tree, 'counts that failed on a later page', w.X172[0]);
    const before = countsReads(p).length;
    await click(p, button, `"${w.X33}" on the strip`);
    tree = p.env.tree;
    want = [SHOWN.apple, SHOWN.dog, bars('mammal'), bars('zebra')];
    assert(firstCalls + laterCalls === 3, `P37: "${w.X33}" asks for one counts page, which the test holds; got ${firstCalls} first-page and ${laterCalls} later-page reads in all`);
    assert(show(rowsWithBars(tree, w)) === show(want), `P37: while "${w.X33}" reads and no page of it has answered, apple and dog keep their counts and the others hold a bar again; want ${show(want)}, got ${show(rowsWithBars(tree, w))}`);
    assert(!panel(tree, 'alert', x43), 'P37: the strip leaves while the counts read again');
    await release(p, againFirst, countsAnswer([apple, dog], 'c-1', 4));
    await release(p, again, countsAnswer([mammal, zebra], null, 4));
    tree = p.env.tree;
    want = ROWS4.map((r) => SHOWN[r.name]);
    assert(show(rowsText(tree)) === show(want), `P37: "${w.X33}" fills the rest; want ${show(want)}, got ${show(rowsText(tree))}`);
    assert(!panel(tree, 'alert', x43), 'P37: the strip leaves once every row holds its counts');
    assert(countsReads(p).length > before && namesReads(p).length === 1 && checks(p) === 1, `P37: "${w.X33}" sends counts reads only: no names read and no role check; got ${countsReads(p).length - before} counts reads, ${namesReads(p).length} names reads and ${checks(p)} checks`);
    frameChecks(tree, 'counts filled after "Try again"', w.X172[0]);
    healthy(p);
  } finally { p.restore(); }
});

test('P38: with the server out of reach, "Sign out" leaves the owner\'s table, a refusal and the account menu as they were, reads nothing again, and can be pressed again (ADR Amendment 3)', async () => {
  const w = W();
  for (const [what, role, auth, h1] of [["the owner's table", ROLE.owner, 'OWNER_ANN', w.X172[0]], ['the refusal', ROLE.guest, 'STRANGER_ANN', fill(w.X22, { host: HOST })]]) {
    // logout() settles without having signed anyone out, and the check after it doesn't reach the server either.
    const p = await openPage({ check: [role, NET, ROLE.out], auth });
    try {
      const before = show(lines(mainOf(p.env.tree)));
      const reads = listCalls(p).length;
      await signOutFromMenu(p, `P38 (${what})`);
      const tree = p.env.tree;
      const problems = [];
      if (h1Texts(tree)[0] !== h1) problems.push(`the main heading stays ${show(h1)}; got ${show(h1Texts(tree))}`);
      if (show(lines(mainOf(tree))) !== before) problems.push(`the main area stays as it was; got ${show(lines(mainOf(tree)))}`);
      if (!accountButton(outsideMain(tree))) problems.push('the account button stays in the bar');
      if (listCalls(p).length !== reads) problems.push('no graph read goes out again');
      if (checks(p) !== 2) problems.push(`one role check after the sign-out; got ${checks(p)} in all`);
      assert(problems.length === 0, `P38 (${what}): ${problems.join('; ')}`);
      await signOutFromMenu(p, `P38 (${what}, again)`);
      assert(p.kit.logoutCalls === 2 && accountControls(p.env.tree).length === 0, `P38 (${what}): the second press signs out; got ${p.kit.logoutCalls} calls and ${show(accountControls(p.env.tree))}`);
      healthy(p, what);
    } finally { p.restore(); }
  }
});

// ── runner ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\ntapestry-explorer-read #1: the Explorer page, rendered in Node\n');
  const log = console.log;
  const warn = console.warn;
  const error = console.error;
  process.on('unhandledRejection', onStray);
  try {
    for (const t of tests) {
      console.warn = () => {};
      console.error = () => {};
      try {
        await t.fn();
        console.log = log;
        pass++;
        console.log(`  ✓ ${t.name}`);
      } catch (err) {
        console.log = log;
        fail++;
        failures.push({ name: t.name, message: err.message });
        console.log(`  ✗ ${t.name}\n      ${err.message}`);
      } finally {
        console.warn = warn;
        console.error = error;
      }
    }
  } finally {
    process.off('unhandledRejection', onStray);
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
