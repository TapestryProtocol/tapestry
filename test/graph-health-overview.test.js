'use strict';
/**
 * The whole graph's Health Audit "Overview", drawn in Node: its rows, its result, its links, the stats, and what it shows
 * while it reads and when a read fails.
 *
 *   Story: engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.md (OU1 to OU10), and
 *          engineering-team/stories/graph-health-overview/3-node-status-on-the-overview.md (OU11 to OU17)
 *   ADR:   engineering-team/decisions/graph-health-overview/0001-the-overview-counts-with-the-sub-tabs-own-module.md
 *          engineering-team/decisions/graph-health-overview/0003-the-overview-runs-node-status-own-reader.md
 *   Plan:  beside each story, …test-plan.md
 *
 * Stack-free. ui/src/pages/explorer/HealthAuditOverview.jsx is mounted alone, through test/helpers/jsxRender.js, with
 * { onReadStatus }. The router and fetch are stand-ins. Its route, and a tapestry in view, are
 * test/tapestry-explorer-picture.test.js's (PP1a, PP1c).
 *
 * What the plan fixes for this suite to read the page: the five checks are the items of the page's one ordered list, each
 * with its name in a heading; a mark's element has the class explorer-mark, as Mark.jsx draws it.
 *
 *   OU1 [AC5]      each sub-tab's own reads, once, and nothing else
 *   OU2 [AC1, AC2] five rows in order; the placeholder's words are gone
 *   OU3 [AC3, AC4] the result: the mark, the sentence, the links, and where each leads
 *   OU4 [AC3]      each mark, and a graph with no JSON Schemas
 *   OU5 [AC5]      over one graph, the Overview and the sub-tab, both drawn, give the same sentence and counts
 *   OU6 [AC6]      while it reads: says so in the row, no mark, no count, until every page is in
 *   OU7 [AC6]      a read that fails, on the second page too; "Try again"; 401 and 403 go to the gate
 *   OU10 [AC6]     one status region stands in the row in every state (added at the review, finding 4)
 *   OU8 [AC7]      the stats, below the rows, not built
 *   OU9 [AC8]      it sends GETs alone, and has no button
 *
 *   Story #3:
 *   OU11 [AC1, AC2] the four rows: marks, sentences, links and where each leads
 *   OU12 [AC6]      over one graph, the Overview and Node Status, both drawn, say the same
 *   OU13 [AC3, AC4] each row shows as soon as it is in; validation counts on; the overall line, a status region
 *   OU14 [AC5]      the nodes can't be read: four rows say so, one alert, and any "Try again" reads once for all
 *   OU15 [AC5]      validation stops: the count stays, and "Try again" goes on from there
 *   OU16 [AC5, AC7] a 401 or a 403 of either of Node Status's reads goes to the gate, and no request follows
 *   OU17 [AC4]      the overall line's region stands empty for a render, so a screen reader hears "Checking…" (added at
 *                   the review, finding 1)
 *
 * EXPECTED NOW (before story #3's implementation): OU1, OU2 and OU11 to OU16 FAIL; OU3 to OU10 PASS. The Overview reads the
 * JSON Schemas alone, and four of its rows say "Not built yet".
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const PAGES = path.join(ROOT, 'ui/src/pages/explorer');
const TAB = path.join(PAGES, 'HealthAuditOverview.jsx');
const SUB_TAB = path.join(PAGES, 'JsonSchemasAudit.jsx');
const NODES_TAB = path.join(PAGES, 'NodeStatus.jsx');
const READ = '/api/tapestry/graph/check-json-schemas';
const ROWS = '/api/tapestry/graph/list-node-status';
const CHECK = '/api/tapestry/graph/check-validation';
const NODE_TABLE = '/explorer/health-audit/node-status';
const TABLE = '/explorer/health-audit/json-schemas';
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const READING = 'Reading the JSON Schemas of this graph…';
const FAILED = 'The Explorer could not read the JSON Schemas of this graph.';
const NAMES = ['Orphans', 'Validation', 'Uniqueness', 'JSON Schemas and Property Trees', 'Reduction'];

// ── the read's concepts, by hand ─────────────────────────────────────────────────────────────────────────────────

const PASS = { outcome: 'passes', cause: null };
const NONE = { schema: 0, tree: 0, type: 0 };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: NONE };
let made = 1000;
const js = (over = {}) => { made += 1; return { tapestryKey: uuid(made), name: `JSON schema ${made}`, tapestryJson: PASS, usable: { ...PASS, problem: null }, propertyTree: { ...PASS, primaryProperties: [uuid(4)] }, propertyTreeMatch: MATCH, fields: { named: 3, held: 3 }, ...over }; };
const concept = (n, name, schemas) => ({ tapestryKey: uuid(n), name, key: name, firmware: false, hasSuperset: true, schemas });
const DIFFERS = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: { ...NONE, schema: 3 } }, fields: { named: 5, held: 2 } };
const NO_SECTION = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'no-section' }, fields: null };
const NO_JSON = { tapestryJson: { outcome: 'fails', cause: 'missing' }, usable: { outcome: 'unchecked', cause: 'blocked', problem: null }, propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'blocked', blockedBy: 'tapestryJson' }, fields: null };
const TOO_LARGE = { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'too-large' }, fields: { named: 3, held: null } };

/** Sixty-four JSON Schemas, on two pages: 61 match; a problem of each kind stands on the second page. */
const plain = (n) => Array.from({ length: n }, (_, i) => concept(100 + i, `plain ${i + 1}`, [js()]));
const GRAPH = () => [...plain(60), concept(1, 'yak', [js(DIFFERS)]), concept(2, 'zebra', [js(NO_SECTION)]), concept(3, 'xerus', [js(), js(NO_JSON)]), concept(4, 'atom', [])];

// ── Node Status's two reads, by hand ─────────────────────────────────────────────────────────────────────────────

const node = (n, over = {}) => ({ tapestryKey: uuid(n), name: `node ${n}`, kind: 'word', concepts: [0], orphan: false, key: 'unique', holders: 1, reduced: false, ...over });
const NO_ORPHANS = { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 };
const FINE = { outcome: 'passes', missing: 0, shared: 0, sharers: 0 };
const nodesOf = (rows, over = {}) => ({ pov: { name: 'everyone' }, total: 5000, words: rows.filter((r) => r.kind === 'word').length, reduced: rows.filter((r) => r.reduced).length, orphans: NO_ORPHANS, keys: FINE, listed: true, concepts: [{ tapestryKey: uuid(4999), name: 'dog' }], rows, ...over });
/** 351 words, so four requests: 5001 and 5150 fail, 5002 can't be checked, 5003 is reduced, one has no tapestryKey; 2 of 50 orphans have a row. */
const NODES = () => nodesOf([
  ...Array.from({ length: 350 }, (_, i) => node(5001 + i, i === 2 ? { reduced: true } : {})), node(0, { tapestryKey: null, key: 'missing', holders: null }),
  ...[6001, 6002].map((n) => node(n, { kind: 'outside', concepts: [], orphan: true })),
], { orphans: { ...NO_ORPHANS, total: 50, tags: 48, others: 2 }, keys: { ...FINE, outcome: 'fails', missing: 1 } });
const SOUND = () => nodesOf([node(7001), node(7002)]);
const RESULT = { [uuid(5001)]: ['fails', ['no-json']], [uuid(5150)]: ['fails', ['no-json']], [uuid(5002)]: ['unchecked', ['unreadable-json']] };
const entryOf = (k) => { const [outcome, causes] = RESULT[k] || ['passes', []]; return { node: k, outcome, causes, concepts: [] }; };

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
const pageOf = (concepts, cursor = null, total = concepts.length) => ({ data: { pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, total, concepts, cursor } });
const pagesOf = (c) => (c.length > 50 ? [pageOf(c.slice(0, 50), 'c50', c.length), pageOf(c.slice(50), null, c.length)] : [pageOf(c)]);

/**
 * `file`'s tab over `concepts`, or over `replies` in turn: { data } | { status }, with `hold` a promise; and over `nodes`,
 * whose reads `rowReplies` (a status or { status, hold }, in turn) and `checkReplies(i)` (a status) answer. With `hold`,
 * each check-validation waits in p.held until it is let go. p.calls are check-json-schemas', p.nodeCalls the other two's.
 */
async function withTab({ concepts = GRAPH(), replies = pagesOf(concepts), nodes = NODES(), rowReplies = [200], checkReplies = () => 200, hold = false, onCommit = null, file = TAB } = {}, body) {
  assert(fs.existsSync(file), `ui/src/pages/explorer/${path.basename(file)} does not exist yet (ADR graph-health-overview/0001 Decision 4)`);
  const p = { calls: [], nodeCalls: [], held: [], statusSeen: [] };
  const reply = (status, data) => {
    const answer = status === 200 ? { success: true, data } : { success: false, error: 'no', code: 'failed' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => JSON.parse(show(answer)), text: async () => show(answer) };
  };
  const fetchFn = async (url, init = {}) => {
    const u = new URL(url, 'https://home.example');
    const call = { path: u.pathname, query: Object.fromEntries(u.searchParams), method: init.method || 'GET', nodes: u.searchParams.getAll('nodes') };
    if (u.pathname === READ) {
      const r = replies[Math.min(p.calls.length, replies.length - 1)];
      p.calls.push({ path: call.path, query: call.query, method: call.method });
      if (r.hold) await r.hold;
      return reply(r.status || 200, r.data);
    }
    p.nodeCalls.push(call);
    const nth = p.nodeCalls.filter((c) => c.path === u.pathname).length;
    if (u.pathname === ROWS) {
      const r = rowReplies[Math.min(nth, rowReplies.length) - 1];
      if (r.hold) await r.hold;
      return reply(r.status || r, nodes);
    }
    assert(u.pathname === CHECK, `only the three reads; got ${u.pathname}`);
    if (hold) await new Promise((r) => { p.held.push(r); });
    return reply(checkReplies(nth), { entries: call.nodes.map(entryOf) });
  };
  const listen = { addEventListener() {}, removeEventListener() {} };
  const close = install({ fetch: fetchFn, window: { ...listen, getSelection: () => ({ toString: () => '', isCollapsed: true }), matchMedia: () => ({ matches: false, ...listen }) }, document: { activeElement: null, ...listen } });
  const onReadStatus = (s) => p.statusSeen.push(s);
  const params = new URLSearchParams();
  const env = jsxEnv({
    onCommit,
    stubs: (h) => {
      const A = ({ to, children, state, replace, end, ...rest }) => h('a', { ...rest, href: typeof to === 'string' ? to : `${to.pathname}${to.search || ''}`, 'data-replace': replace ? 'yes' : undefined }, children);
      return { 'react-router-dom': {
        __esModule: true, Link: A, NavLink: A, Navigate: () => null, Outlet: () => null,
        useLocation: () => ({ pathname: '/explorer/health-audit', search: '', hash: '', state: null, key: 'k' }),
        useSearchParams: () => [params, () => {}], useParams: () => ({}), useNavigate: () => () => {}, useOutletContext: () => ({ role: 'owner', onReadStatus }),
      } };
    },
  });
  p.env = env;
  p.settle = async () => { await env.settle(); await sleep(3); await env.settle(); await sleep(1); await env.settle(); };
  try {
    await env.mount(env.h(env.load(file).default, { onReadStatus }));
    await p.settle();
    await body(p);
    assert(env.errors.length === 0, `the render raised no error; got ${show(env.errors.map((e) => String(e && e.message).split('\n')[0]))}`);
  } finally { close(); }
}

// ── reading it ───────────────────────────────────────────────────────────────────────────────────────────────────

const hidden = (x) => x.props && (x.props.hidden === true || String(x.props['aria-hidden']) === 'true');
function seen(x) { return typeof x === 'string' ? x : !x || hidden(x) ? '' : (x.children || []).map(seen).join(' '); }
const said = (x) => seen(x).replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
function find(x, pred, out = []) {
  if (!x || typeof x === 'string' || hidden(x)) return out;
  if (pred(x)) out.push(x);
  for (const c of x.children || []) find(c, pred, out);
  return out;
}
const page = (p) => said(p.env.tree);
const buttons = (p) => find(p.env.tree, (x) => x.type === 'button');
const isHeading = (x) => /^h[1-6]$/.test(String(x.type));
function rowsOf(p) {
  const lists = find(p.env.tree, (x) => x.type === 'ol');
  assert(lists.length === 1, `one ordered list holds the checks; got ${lists.length}`);
  return lists[0].children.filter((x) => x.type === 'li').map((li) => ({
    li, name: find(li, isHeading).map(said).join('|'), marks: find(li, (x) => /(^| )explorer-mark( |$)/.test(String(x.props.className))).map(said), links: find(li, (x) => x.type === 'a').map((a) => [said(a), a.props.href]),
  }));
}
const jsonRow = (p) => { const r = rowsOf(p).find((x) => x.name === NAMES[3]); assert(r, `a row "${NAMES[3]}"`); return r; };
const rowNamed = (p, name) => { const r = rowsOf(p).find((x) => x.name === name); assert(r, `a row "${name}"`); return r; };
/** The overall line: the status region that stands in no row. */
function overall(p) {
  const inRows = new Set(rowsOf(p).flatMap((r) => find(r.li, (x) => x.props.role === 'status')));
  const got = find(p.env.tree, (x) => x.props.role === 'status').filter((x) => !inRows.has(x));
  assert(got.length === 1, `one status region outside the rows, the overall line; got ${got.length}`);
  return got[0];
}
const press = async (p, b) => { await b.props.onClick({ preventDefault() {}, stopPropagation() {} }); await p.settle(); };
const againIn = (r) => find(r.li, (x) => x.type === 'button' && said(x) === 'Try again');
const COUNT = /\d/;
const NODE_ROWS = [NAMES[0], NAMES[1], NAMES[2], NAMES[4]];
const NODES_READING = 'Reading the nodes of this graph…';
const NODES_FAILED = 'The Explorer could not read the nodes of this graph.';
const STOPPED = 'The Explorer could not check every word.';

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('OU1 [AC5; story #3 AC6]: it reads graph check-json-schemas as its sub-tab does, 50 concepts a page, to the end; and as Node Status does, graph list-node-status once, then each word\'s tapestryKey to graph check-validation once, 100 a request; all from everyone\'s point of view, and nothing else', async () => {
  await withTab({}, async (p) => {
    const q = { pov: 'everyone', limit: '50' };
    const want = [q, { ...q, cursor: 'c50' }].map((x) => [READ, 'GET', Object.entries(x).sort()]);
    const got = p.calls.map((c) => [c.path, c.method, Object.entries(c.query).sort()]);
    assert(same(got, want), `want ${show(want)}; got ${show(got)}`);
    assert(same(p.nodeCalls.map((c) => [c.path, c.query.pov, c.nodes.length]), [[ROWS, 'everyone', 0], ...[100, 100, 100, 50].map((n) => [CHECK, 'everyone', n])]), show(p.nodeCalls.map((c) => [c.path, c.query.pov, c.nodes.length])));
    assert(new Set(p.nodeCalls.flatMap((c) => c.nodes)).size === 350, 'each word once');
  });
});

test('OU2 [AC1]: under the title "Overview" stand five rows in the story\'s order, none "Not built yet"; HA1 and the planned checks, HA3 to HA6, are gone', async () => {
  await withTab({}, async (p) => {
    const rows = rowsOf(p);
    assert(same(rows.map((r) => r.name), NAMES), show(rows.map((r) => r.name)));
    assert(find(p.env.tree, isHeading).map(said)[0] === 'Overview', 'the first heading is "Overview"');
    for (const r of rows) assert(!said(r.li).includes('Not built yet'), `${r.name}: ${show(said(r.li))}`);
    const left = [WORDS.HA1, WORDS.HA3, ...WORDS.HA4, WORDS.HA5, WORDS.HA6].filter((w) => page(p).includes(w));
    assert(left.length === 0, `gone: ${show(left)}`);
  });
});

test('OU3 [AC3, AC4]: the result reads "Fails", "61 of 64 JSON Schemas match their property trees.", then a link for each problem to its own rows and one to the full table; each link is pushed, so Back returns', async () => {
  await withTab({}, async (p) => {
    const r = jsonRow(p);
    assert(same(r.marks, ['Fails']) && said(r.li).includes('61 of 64 JSON Schemas match their property trees.'), show([r.marks, said(r.li)]));
    const want = [['Differ 1', `${TABLE}?choice=differs`], ['No section 1', `${TABLE}?choice=no-section`], ["Can't be compared 1", `${TABLE}?choice=unchecked`], ['More than one on a concept 2', `${TABLE}?choice=several`], ['Open the full table', TABLE]];
    assert(same(r.links, want), `want ${show(want)}; got ${show(r.links)}`);
    assert(find(r.li, (x) => x.type === 'a' && x.props['data-replace']).length === 0, 'no link replaces the address');
    assert(!page(p).includes('atom'), 'the concept with no JSON Schema is not mentioned');
  });
});

test('OU4 [AC3]: a graph whose JSON Schemas all match reads "Passes" and links the full table alone; one with a property tree too large to check reads "Could not be checked"; one with no JSON Schemas says so, with no mark', async () => {
  const full = ['Open the full table', TABLE];
  for (const [concepts, marks, line, links] of [
    [[concept(1, 'dog', [js()]), concept(2, 'cat', [js()])], ['Passes'], '2 of 2 JSON Schemas match their property trees.', [full]],
    [[concept(1, 'dog', [js()]), concept(2, 'cat', [js(TOO_LARGE)])], ['Could not be checked'], '1 of 2 JSON Schemas match their property trees.', [["Can't be compared 1", `${TABLE}?choice=unchecked`], full]],
    [[concept(4, 'atom', [])], [], 'This graph has no JSON Schemas.', [full]],
    [[], [], 'This graph has no JSON Schemas.', [full]],
  ]) await withTab({ concepts }, async (p) => {
    const r = jsonRow(p);
    assert(same(r.marks, marks) && said(r.li).includes(line) && same(r.links, links), `${line}: got ${show([r.marks, said(r.li), r.links])}`);
  });
});

test('OU5 [AC5]: over one graph, the sentence and each count that the Overview links are what the sub-tab shows, and the Overview leaves out none of its problems', async () => {
  const concepts = GRAPH();
  let sub;
  await withTab({ concepts, file: SUB_TAB }, async (p) => {
    sub = { text: page(p), choices: buttons(p).filter((b) => b.props['aria-pressed'] !== undefined).map(said).filter((w) => !/^(All|Match) /.test(w)) };
  });
  await withTab({ concepts }, async (p) => {
    const r = jsonRow(p);
    const line = '61 of 64 JSON Schemas match their property trees.';
    assert(said(r.li).includes(line) && sub.text.includes(line), 'the same sentence');
    assert(sub.choices.length === 4 && same(r.links.slice(0, -1).map(([w]) => w), sub.choices), `the sub-tab ${show(sub.choices)}; the Overview ${show(r.links)}`);
  });
});

test('OU6 [AC6]: until every page is in, the row says "Reading the JSON Schemas of this graph…", with no mark, no count and no link, and the other rows and the stats show', async () => {
  let first;
  let second;
  const [a, b] = pagesOf(GRAPH());
  await withTab({ replies: [{ ...a, hold: new Promise((r) => { first = r; }) }, { ...b, hold: new Promise((r) => { second = r; }) }] }, async (p) => {
    const reading = (label) => {
      const r = jsonRow(p);
      assert(!r.marks.length && !r.links.length && !COUNT.test(said(r.li)), `${label}: ${show(said(r.li))}`);
      assert(same(rowsOf(p).map((x) => x.name), NAMES) && page(p).includes('Not built yet') && page(p).includes('Database stats'), `${label}: the rest shows`);
    };
    reading('at first');
    // The caption may wait a moment, as in the Explorer's tables.
    await sleep(450);
    await p.settle();
    assert(said(jsonRow(p).li).includes(READING), show(said(jsonRow(p).li)));
    first();
    await p.settle();
    assert(p.calls.length === 2, 'the second page is asked for');
    reading('after the first page');
    second();
    await p.settle();
    assert(same(jsonRow(p).marks, ['Fails']) && !page(p).includes(READING), 'then the result');
  });
});

test('OU7 [AC6]: when a page fails, the first or the second, the row says "The Explorer could not read the JSON Schemas of this graph.", with no mark and no count, the rest shows, and "Try again" reads from the first page; a 401 and a 403 go to the gate', async () => {
  const good = pagesOf(GRAPH());
  for (const [label, replies] of [['the first', [{ status: 500 }, ...good]], ['the second', [good[0], { status: 500 }, ...good]]]) await withTab({ replies }, async (p) => {
    const r = jsonRow(p);
    assert(said(r.li).includes(FAILED) && !r.marks.length && !r.links.length && !/\d+ of \d+/.test(said(r.li)), `${label}: ${show(said(r.li))}`);
    assert(same(rowsOf(p).map((x) => x.name), NAMES) && page(p).includes('Database stats'), `${label}: the rest shows`);
    const again = find(r.li, (x) => x.type === 'button' && said(x) === 'Try again');
    assert(again.length === 1, `${label}: the row offers "Try again"`);
    assert(find(r.li, (x) => x.props.role === 'alert').length === 1, `${label}: a screen reader hears it`);
    await again[0].props.onClick({ preventDefault() {}, stopPropagation() {} });
    await p.settle();
    assert(same(jsonRow(p).marks, ['Fails']) && p.calls.length === replies.length && !p.calls[replies.length - 2].query.cursor, `${label}: it reads it all; got ${show(p.calls.map((x) => x.query))}`);
  });
  for (const status of [401, 403]) await withTab({ replies: [{ status }] }, async (p) => { assert(same(p.statusSeen, [status]), `${status} goes to the gate; got ${show(p.statusSeen)}`); });
});

test('OU10 [AC6]: the row holds one status region in every state, so that a screen reader hears it reads again after "Try again": the one that stands when the read fails says "Reading…" on the retry, and is empty once the result is in', async () => {
  const good = pagesOf(GRAPH());
  let go;
  const region = (p) => { const r = find(jsonRow(p).li, (x) => x.props.role === 'status'); assert(r.length === 1, `one status region; got ${r.length}`); return r[0]; };
  await withTab({ replies: [{ status: 500 }, { ...good[0], hold: new Promise((r) => { go = r; }) }, good[1]] }, async (p) => {
    assert(said(jsonRow(p).li).includes(FAILED) && said(region(p)) === '', 'after a failure it stands, empty');
    await find(jsonRow(p).li, (x) => x.type === 'button')[0].props.onClick({ preventDefault() {}, stopPropagation() {} });
    await p.env.settle();
    assert(said(region(p)) === READING, `on the retry it says so; got ${show(said(region(p)))}`);
    go();
    await p.settle();
    assert(same(jsonRow(p).marks, ['Fails']) && said(region(p)) === '', 'with the result it stands, empty');
  });
});

test('OU8 [AC7]: below the rows stand "Database stats", "Not built yet", then the seven stats planned (HA7), in order', async () => {
  await withTab({}, async (p) => {
    const t = page(p);
    const from = t.indexOf('Database stats');
    assert(from > t.lastIndexOf('Reduction'), 'under the rows');
    const at = ['Database stats', 'Not built yet', ...WORDS.HA7].map((w) => t.indexOf(w, from));
    assert(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `in order: ${show(at)}; ${show(t.slice(from))}`);
    assert(find(p.env.tree, isHeading).some((x) => said(x) === 'Database stats'), 'a heading of its own');
  });
});

test('OU9 [AC8]: with a problem of each kind on the page it has no button, and every request it sent is a GET', async () => {
  await withTab({}, async (p) => {
    assert(buttons(p).length === 0, show(buttons(p).map(said)));
    assert(p.calls.length === 2 && [...p.calls, ...p.nodeCalls].every((x) => x.method === 'GET'), show(p.calls));
  });
});

test('OU11 [AC1, AC2, AC3]: "Orphans", "Validation", "Uniqueness" and "Reduction" show their mark, but for Reduction, their sentence, and a link for each kind of row there is, to Node Status on those rows alone; each link is pushed; over them, under the title, the overall line counts four checks', async () => {
  await withTab({}, async (p) => {
    const at = (words, choice) => [words, `${NODE_TABLE}?choice=${choice}`];
    for (const [name, marks, line, links] of [
      ['Orphans', ['Fails'], '50 nodes are in no concept: 48 tags and 2 others.', [at('Orphans 2', 'orphan')]],
      ['Validation', ['Fails'], "2 of 351 words don't validate. 2 can't be checked.", [at("Don't validate 2", 'fails'), at("Can't be checked 2", 'unchecked')]],
      ['Uniqueness', ['Fails'], 'This graph has 5,000 nodes. 1 node has no tapestryKey.', [at('tapestryKey problems 1', 'key')]],
      ['Reduction', [], '1 of 351 words is in its reduced state.', [at('Reduced 1', 'reduced')]],
    ]) {
      const r = rowNamed(p, name);
      assert(same(r.marks, marks) && said(r.li).includes(line) && same(r.links, links), `${name}: got ${show([r.marks, said(r.li), r.links])}`);
      assert(find(r.li, (x) => x.type === 'a' && x.props['data-replace']).length === 0, 'no link replaces the address');
    }
    const line = "4 of 4 checks don't pass.";
    assert(said(overall(p)) === line && page(p).startsWith(`Overview ${line}`), show(page(p).slice(0, 120)));
  });
  await withTab({ concepts: [concept(1, 'dog', [js()])], nodes: SOUND() }, async (p) => {
    assert(said(overall(p)) === 'All 4 checks pass.' && same(rowsOf(p).map((r) => r.marks), [['Passes'], ['Passes'], ['Passes'], ['Passes'], []]) && NODE_ROWS.every((n) => !rowNamed(p, n).links.length), show(page(p)));
  });
});

test('OU12 [AC6]: over one graph, each mark and sentence of the four rows is what Node Status shows, and the links are its buttons, "All" apart, with the same counts', async () => {
  let there;
  await withTab({ file: NODES_TAB }, async (p) => {
    there = { rows: rowsOf(p).map((r) => [r.name, r.marks, said(r.li)]), buttons: buttons(p).filter((b) => b.props['aria-pressed'] !== undefined).map(said).filter((w) => !/^All /.test(w)) };
  });
  assert(there.rows.length === 4 && there.buttons.length === 5, `guard: ${show(there)}`);
  await withTab({}, async (p) => {
    for (const [name, marks, words] of there.rows) {
      const r = rowNamed(p, name);
      assert(same(r.marks, marks) && said(r.li).startsWith(words), `${name}: there ${show([marks, words])}; here ${show([r.marks, said(r.li)])}`);
    }
    assert(same(NODE_ROWS.flatMap((n) => rowNamed(p, n).links.map(([w]) => w)), there.buttons), `there ${show(there.buttons)}`);
  });
});

test('OU13 [AC3, AC4]: each row shows its result as soon as it is in, whichever read ends first; the four say "Reading the nodes of this graph…" until then; Validation counts on, with no mark and no link until it is done; one status region holds the overall line all along, "Checking…" until every check has ended', async () => {
  let rowsIn;
  let schemasIn;
  const [a, b] = pagesOf(GRAPH());
  await withTab({ hold: true, rowReplies: [{ status: 200, hold: new Promise((r) => { rowsIn = r; }) }], replies: [a, { ...b, hold: new Promise((r) => { schemasIn = r; }) }] }, async (p) => {
    const checking = (label) => assert(said(overall(p)) === 'Checking…', `${label}: ${show(said(overall(p)))}`);
    for (const n of NODE_ROWS) { const r = rowNamed(p, n); assert(said(r.li) === `${n} ${NODES_READING}` && !r.marks.length && !r.links.length, `${n}: ${show(said(r.li))}`); }
    checking('at first');
    rowsIn();
    await p.settle();
    assert(same(NODE_ROWS.map((n) => rowNamed(p, n).marks), [['Fails'], [], ['Fails'], []]) && !jsonRow(p).marks.length, 'the nodes\' results stand while the JSON Schemas are read');
    for (const words of ["Checked 1 of 351 words. 0 don't validate so far.", "Checked 101 of 351 words. 1 doesn't validate so far."]) {
      const r = rowNamed(p, 'Validation');
      assert(said(r.li) === `Validation ${words}` && !r.marks.length && !r.links.length, `want ${show(words)}; got ${show(said(r.li))}`);
      checking(words);
      p.held.shift()();
      await p.settle();
    }
    schemasIn();
    await p.settle();
    assert(same(jsonRow(p).marks, ['Fails']), 'the JSON Schemas\' result stands while validation runs');
    checking('while validation runs');
    while (p.held.length) { p.held.shift()(); await p.settle(); }
    assert(same(rowNamed(p, 'Validation').marks, ['Fails']) && rowNamed(p, 'Validation').links.length === 2 && said(overall(p)) === "4 of 4 checks don't pass.", show(page(p).slice(0, 300)));
  });
});

test('OU14 [AC5]: when the nodes can\'t be read, the four rows say so, each with "Try again", no mark, count or link, one of them an alert; the rest stands, and the overall line counts three checks that couldn\'t be checked; "Try again" in any row reads once more, for all four', async () => {
  for (const name of NODE_ROWS) await withTab({ rowReplies: [500, 200] }, async (p) => {
    for (const n of NODE_ROWS) { const r = rowNamed(p, n); assert(said(r.li) === `${n} ${NODES_FAILED} Try again` && !r.marks.length && !r.links.length && againIn(r).length === 1, `${n}: ${show(said(r.li))}`); }
    assert(find(p.env.tree, (x) => x.props.role === 'alert').length === 1, 'a screen reader hears it once');
    assert(same(jsonRow(p).marks, ['Fails']) && page(p).includes('Database stats') && said(overall(p)) === "1 of 4 checks doesn't pass. 3 couldn't be checked.", show(said(overall(p))));
    await press(p, againIn(rowNamed(p, name))[0]);
    assert(p.nodeCalls.filter((c) => c.path === ROWS).length === 2 && p.calls.length === 2, 'one read more, and none of the JSON Schemas');
    assert(!page(p).includes(NODES_FAILED) && said(overall(p)) === "4 of 4 checks don't pass.", show(page(p).slice(0, 300)));
  });
});

test('OU15 [AC5]: when validation stops partway, its row keeps the count so far, with no mark and no link, and says "The Explorer could not check every word."; the other rows keep their results, and the overall line counts it as one that couldn\'t be checked; "Try again" sends only the words not checked, then all is as if it had never stopped', async () => {
  await withTab({ checkReplies: (i) => (i === 2 ? 500 : 200) }, async (p) => {
    const r = rowNamed(p, 'Validation');
    assert(/^Validation Checked \d+ of 351 words\./.test(said(r.li)) && said(r.li).endsWith(`${STOPPED} Try again`) && !r.marks.length && !r.links.length, show(said(r.li)));
    assert(same(['Orphans', 'Uniqueness', NAMES[3]].map((n) => rowNamed(p, n).marks), [['Fails'], ['Fails'], ['Fails']]) && said(overall(p)) === "3 of 4 checks don't pass. 1 couldn't be checked.", show(said(overall(p))));
    assert(find(r.li, (x) => x.props.role === 'alert').length === 1, 'a screen reader hears that it stopped');
    const before = p.nodeCalls.filter((c) => c.path === CHECK);
    const kept = Number(said(r.li).match(/Checked (\d+)/)[1]) - 1;
    await press(p, againIn(r)[0]);
    const more = p.nodeCalls.filter((c) => c.path === CHECK).slice(before.length).flatMap((c) => c.nodes);
    assert(kept > 0 && more.length === 350 - kept && p.nodeCalls.filter((c) => c.path === ROWS).length === 1, `it had ${kept}, and sent ${more.length} more`);
    assert(same(rowNamed(p, 'Validation').marks, ['Fails']) && said(overall(p)) === "4 of 4 checks don't pass.", show(said(overall(p))));
  });
});

test('OU16 [AC5, AC7]: a 401 or a 403 of either of Node Status\'s reads goes to the gate, and no request follows', async () => {
  for (const status of [401, 403]) for (const o of [{ rowReplies: [status] }, { checkReplies: () => status }]) {
    await withTab(o, async (p) => { assert(p.statusSeen.length > 0 && p.statusSeen.every((x) => x === status), `${status} goes to the gate; got ${show(p.statusSeen)}`); assert(p.nodeCalls.length === (o.rowReplies ? 1 : 4), `only what was on its way; got ${p.nodeCalls.length}`); });
  }
});

test('OU17 [AC4]: the overall line\'s status region first stands empty, then takes "Checking…", so a screen reader hears it', async () => {
  const lines = [];
  const onCommit = (tree) => { const [x] = find(tree, (y) => /(^| )explorer-audit-line( |$)/.test(String(y.props.className))); lines.push(x && x.props.role === 'status' ? said(x) : 'no region'); };
  await withTab({ hold: true, onCommit }, async () => { assert(lines[0] === '' && lines[1] === 'Checking…', show(lines.slice(0, 4))); });
});

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); passed++; } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\ngraph-health-overview: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
