'use strict';
/**
 * The whole graph's Health Audit sub-tab "Node Status", drawn in Node: its checks, its table, its panel, what it shows
 * while it reads and while validation runs, and when either fails.
 *
 *   Story: engineering-team/stories/graph-health-overview/2-node-status.md
 *   ADR:   engineering-team/decisions/graph-health-overview/0002-node-status-one-read-for-the-rows-and-one-for-validation.md
 *          (Decision 5)
 *   Plan:  engineering-team/stories/graph-health-overview/2-node-status.test-plan.md
 *
 * Stack-free. ui/src/pages/explorer/NodeStatus.jsx is mounted alone, through test/helpers/jsxRender.js, with
 * { onReadStatus }. The router and fetch are stand-ins. Its route, and a tapestry in view, are
 * test/tapestry-explorer-picture.test.js's (PP1a, PP1c). What each word and count says is graph-node-status-lib's.
 *
 * What the plan fixes for this suite to read the page: the four checks are the items of the page's one ordered list, each
 * with its name in a heading; a mark's element has the class explorer-mark, as Mark.jsx draws it; the panel is as the JSON
 * Schemas table's.
 *
 *   NU1  [AC1, AC3]  what it reads: the rows once, then each word's key once, 100 at a time, three requests at once
 *   NU2  [AC1, AC2]  the checks, the line, the choices, the columns and the rows
 *   NU3  [AC4]       while validation runs: the counts so far, no mark, the table usable, no row moves; then the order once
 *   NU4  [AC5]       the choices, 25 rows, 50 and 100, "that fit the filters"
 *   NU5  [AC5]       the panel: name, concept, sort, order; a heading sorts; the address keeps the view; nothing fits
 *   NU6  [AC6]       a row's name opens its node; a node with no page of its own opens nothing
 *   NU7  [AC7]       while the nodes are read, and when that fails: no count; "Try again"; 401 and 403 go to the gate
 *   NU8  [AC7]       validation stops partway: what arrived stays, no mark, and "Try again" asks only for the rest
 *   NU9  [AC8]       GETs alone; leaving the page stops the requests
 *   NU10             two rows with one tapestryKey; a graph with no words; too many to list
 *
 *   NU11 [AC4, AC5]  from the review: an address that asks for "Don't validate" on a page, while validation runs
 *   NU12 [AC4]       from the review: a screen reader hears that validation is done, and why a choice waits
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no NodeStatus.jsx.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const TAB = path.join(ROOT, 'ui/src/pages/explorer/NodeStatus.jsx');
const ROWS = '/api/tapestry/graph/list-node-status';
const CHECK = '/api/tapestry/graph/check-validation';
const HERE = '/explorer/health-audit/node-status';
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const READING = 'Reading the nodes of this graph…';
const FAILED = 'The Explorer could not read the nodes of this graph.';
const STOPPED = 'The Explorer could not check every word.';

// ── a graph of 350 words and two orphans ─────────────────────────────────────────────────────────────────────────

const CONCEPTS = ['word', 'dog', 'cat'].map((name, i) => ({ tapestryKey: uuid(9000 + i), name }));
const wordRow = (n, name, over = {}) => ({ tapestryKey: uuid(n), name, kind: 'word', concepts: [1, 0], orphan: false, key: 'unique', holders: 1, reduced: false, ...over });
const pad = (n) => String(n).padStart(3, '0');
const FINE = { outcome: 'passes', missing: 0, shared: 0, sharers: 0 };
/** plain 001 to 346, the last ten in cat; zebra fails, yak can't be checked, xerus has no JSON Schema, wolf is reduced. */
const GRAPH = (over = {}) => {
  const rows = [
    ...Array.from({ length: 346 }, (_, i) => wordRow(i + 1, `plain ${pad(i + 1)}`, i >= 336 ? { concepts: [2] } : {})),
    wordRow(401, 'zebra'), wordRow(402, 'yak', { concepts: [2] }), wordRow(403, 'xerus'), wordRow(404, 'wolf', { reduced: true }),
    wordRow(501, 'lone set', { kind: 'outside', concepts: [], orphan: true }), wordRow(502, 'left over', { kind: 'outside', concepts: [], orphan: true }),
  ];
  return { pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, total: 1000, words: 350, reduced: 1, orphans: { total: 600, tags: 598, changes: 0, people: 0, cards: 0, others: 2 }, keys: FINE, listed: true, concepts: CONCEPTS, rows, ...over };
};
const RESULT = {
  [uuid(401)]: { outcome: 'fails', causes: ['does-not-fit'], concepts: [CONCEPTS[1]] },
  [uuid(402)]: { outcome: 'unchecked', causes: ['schema'], concepts: [CONCEPTS[2]] },
  [uuid(403)]: { outcome: null, causes: [], concepts: [] },
};
const resultOf = (node) => ({ node, ...(RESULT[node] || { outcome: 'passes', causes: [], concepts: [] }) });

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

/**
 * The tab over `graph`. `rowReplies` answers list-node-status in turn, and `checkReplies(i)` the i-th check-validation:
 * a status, or nothing for the answer. With `hold`, every check waits in p.held until it is let go: p.held.shift()().
 */
async function open({ graph = GRAPH(), rowReplies = [200], checkReplies = () => 200, hold = false, holdRows = null, search = '' } = {}) {
  assert(fs.existsSync(TAB), 'ui/src/pages/explorer/NodeStatus.jsx does not exist yet (ADR graph-health-overview/0002 Decision 5)');
  const p = { rows: [], checks: [], held: [], most: 0, onWay: 0, went: [], statusSeen: [], params: new URLSearchParams(search), version: 0 };
  const listeners = new Set();
  const reply = (status, data) => {
    const body = status === 200 ? { success: true, data } : { success: false, error: 'no', code: 'failed' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => JSON.parse(show(body)), text: async () => show(body) };
  };
  const fetchFn = async (url, init = {}) => {
    const u = new URL(url, 'https://home.example');
    const call = { path: u.pathname, method: init.method || 'GET', nodes: u.searchParams.getAll('nodes'), rest: [...u.searchParams].filter(([k]) => k !== 'nodes') };
    if (u.pathname === ROWS) {
      p.rows.push(call);
      const status = rowReplies[Math.min(p.rows.length, rowReplies.length) - 1];
      if (holdRows) await holdRows;
      return reply(status, graph);
    }
    assert(u.pathname === CHECK, `only the two reads; got ${u.pathname}`);
    p.checks.push(call);
    const status = checkReplies(p.checks.length);
    p.onWay += 1;
    p.most = Math.max(p.most, p.onWay);
    if (hold) await new Promise((r) => { p.held.push(r); });
    p.onWay -= 1;
    return reply(status, { pov: graph.pov, entries: call.nodes.map(resultOf) });
  };
  const listen = { addEventListener() {}, removeEventListener() {} };
  p.close = install({ fetch: fetchFn, window: { ...listen, getSelection: () => ({ toString: () => '', isCollapsed: true }), matchMedia: () => ({ matches: false, ...listen }) }, document: { activeElement: null, ...listen } });
  const go = (to) => p.went.push(typeof to === 'string' ? to : `${to.pathname}${to.search || ''}`);
  const setParams = (next) => {
    const v = new URLSearchParams(typeof next === 'function' ? next(new URLSearchParams(p.params)) : next);
    if (v.toString() === p.params.toString()) return;
    p.params = v;
    p.version += 1;
    for (const fn of [...listeners]) fn();
  };
  const onReadStatus = (s) => p.statusSeen.push(s);
  const env = jsxEnv({
    stubs: (h) => {
      const A = ({ to, children, state, replace, end, onClick, ...rest }) => h('a', { ...rest, href: typeof to === 'string' ? to : `${to.pathname}${to.search || ''}`, onClick: (e) => { if (onClick) onClick(e); if (!(e && e.defaultPrevented)) go(to); } }, children);
      const follow = () => env.React.useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => p.version);
      return { 'react-router-dom': {
        __esModule: true, Link: A, NavLink: A, Navigate: () => null, Outlet: () => null,
        useLocation: () => { follow(); return { pathname: HERE, search: p.params.toString() ? `?${p.params}` : '', hash: '', state: null, key: `k${p.version}` }; },
        useSearchParams: () => { follow(); return [p.params, setParams]; },
        useParams: () => ({}), useNavigate: () => go, useOutletContext: () => ({ role: 'owner', onReadStatus }),
      } };
    },
  });
  p.env = env;
  p.settle = async () => { for (let i = 0; i < 4; i++) { await env.settle(); await sleep(2); } await env.settle(); };
  try {
    await env.mount(env.h(env.load(TAB).default, { onReadStatus }));
    await p.settle();
  } catch (e) { p.close(); throw e; }
  return p;
}
async function withTab(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => String(e && e.message).split('\n')[0]))}`);
  } finally { p.close(); }
}
/** Lets `n` checks go, one after another. */
async function letGo(p, n) { for (let i = 0; i < n; i++) { assert(p.held.length > 0, 'a check waits'); p.held.shift()(); await p.settle(); } }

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
const button = (p, words) => { const b = buttons(p).find((x) => said(x) === words); assert(b, `a button "${words}"; got ${show(buttons(p).map(said))}`); return b; };
const choices = (p) => buttons(p).filter((b) => b.props['aria-pressed'] !== undefined);
const isMark = (x) => /(^| )explorer-mark( |$)/.test(String(x.props.className));
function checksOf(p) {
  const lists = find(p.env.tree, (x) => x.type === 'ol');
  assert(lists.length === 1, `one ordered list holds the checks; got ${lists.length}`);
  return lists[0].children.filter((x) => x.type === 'li').map((li) => ({ li, name: find(li, (x) => /^h[1-6]$/.test(String(x.type))).map(said).join('|'), marks: find(li, isMark).map(said) }));
}
const validation = (p) => checksOf(p)[1];
const rowsOf = (p) => find(p.env.tree, (x) => x.type === 'tr' && find(x, (y) => y.type === 'td').length > 0);
const cellsOf = (tr) => find(tr, (x) => x.type === 'td' || x.type === 'th').map(said);
const nameOf = (tr) => { const first = cellsOf(tr)[0]; const at = [' dog · word', ' cat', ' Outside every concept'].find((x) => first.endsWith(x)); assert(at, `under the name stand its concepts, or that it has none; got ${show(first)}`); return first.slice(0, -at.length); };
const names = (p) => rowsOf(p).map(nameOf);
const rowNamed = (p, name) => { const tr = rowsOf(p).find((x) => nameOf(x) === name); assert(tr, `a row ${name}; got ${show(names(p).slice(0, 8))}`); return tr; };
const linksIn = (x) => find(x, (y) => y.type === 'a');
const foot = (p) => find(p.env.tree, (x) => /explorer-total/.test(String(x.props.className))).map(said).join('|');
const opener = (p) => { const b = buttons(p).filter((x) => /sort and filter/i.test(said(x))); assert(b.length === 1, `one button opens the panel; got ${show(buttons(p).map(said))}`); return b[0]; };
function control(p, label) {
  const inputs = find(p.env.tree, (x) => ['input', 'select'].includes(x.type));
  const l = find(p.env.tree, (x) => x.type === 'label').find((x) => said(x) === label);
  return (l && inputs.find((i) => i.props.id && i.props.id === l.props.htmlFor)) || null;
}
const optionsOf = (s) => find(s, (x) => x.type === 'option').map(said);
const EVENT = (over = {}) => ({ defaultPrevented: false, button: 0, target: { closest: () => null }, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...over });
async function press(p, node) { assert(node && typeof node.props.onClick === 'function', 'the control takes a press'); await node.props.onClick(EVENT()); await p.settle(); }
async function set(p, label, value) {
  const c = control(p, label);
  assert(c, `"${label}" stands in the panel with its label`);
  let v = value;
  if (c.type === 'select') { const o = find(c, (x) => x.type === 'option').find((x) => said(x) === value); assert(o, `"${label}" offers "${value}"; got ${show(optionsOf(c))}`); v = String(o.props.value); }
  await c.props.onChange(EVENT({ target: { value: v }, currentTarget: { value: v } }));
  await p.settle();
}
const FILTER = WORDS.X79[1];
const to = (from, n) => Array.from({ length: n }, (_, i) => `plain ${pad(from + i)}`);
const ORPHANS = ['left over', 'lone set'];

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('NU1 [AC1, AC3]: opening the tab reads graph list-node-status once, then sends each word\'s tapestryKey to graph check-validation once, 100 a request and three requests at once, from everyone\'s point of view; no orphan is sent, and nothing else is read', async () => {
  await withTab({ hold: true }, async (p) => {
    assert(p.rows.length === 1 && same(p.rows[0].rest, [['pov', 'everyone']]), show(p.rows));
    assert(p.checks.length === 3, `three at once; got ${p.checks.length}`);
    await letGo(p, 1);
    assert(p.checks.length === 4, 'the next goes when one is back');
    await letGo(p, 3);
    assert(p.most === 3 && p.checks.length === 4 && same(p.checks.map((c) => c.nodes.length), [100, 100, 100, 50]) && p.checks.every((c) => same(c.rest, [['pov', 'everyone']])), show([p.most, p.checks.map((c) => [c.nodes.length, c.rest])]));
    const sent = p.checks.flatMap((c) => c.nodes);
    assert(new Set(sent).size === 350 && !sent.includes(uuid(501)), 'each word once, and no orphan');
  });
});

test('NU2 [AC1, AC2]: under its title stand the four checks with their marks and sentences, Reduction with none; then the line that says what is left out, the choices, and a table with the five columns and a row for each word and orphan; the placeholder\'s words are gone', async () => {
  await withTab({}, async (p) => {
    const checks = checksOf(p);
    assert(same(checks.map((c) => [c.name, c.marks]), [['Orphans', ['Fails']], ['Validation', ['Fails']], ['Uniqueness', ['Passes']], ['Reduction', []]]), show(checks.map((c) => [c.name, c.marks])));
    for (const [i, line] of ['600 nodes are in no concept: 598 tags and 2 others.', "1 of 350 words doesn't validate. 1 can't be checked.", 'All 1,000 nodes have a tapestryKey, and each is unique.', '1 of 350 words is in its reduced state.'].entries()) assert(said(checks[i].li).includes(line), `${line}; got ${show(said(checks[i].li))}`);
    const t = page(p);
    const at = [WORDS.HA2[1], 'Reduction', 'The table leaves out 648 nodes', 'All 352', 'Validation tapestryKey Reduced'].map((w) => t.indexOf(w));
    assert(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `in order: ${show(at)}; ${show(t.slice(0, 900))}`);
    assert(same(choices(p).map((b) => [said(b), b.props['aria-pressed']]), [['All 352', true], ['Orphans 2', false], ["Don't validate 1", false], ["Can't be checked 1", false], ['Reduced 1', false]]), show(choices(p).map(said)));
    const heads = find(p.env.tree, (x) => x.type === 'th' && x.props.scope === 'col').map(said);
    assert(heads.length === 5 && ['Node', 'Orphan', 'Validation', 'tapestryKey', 'Reduced'].every((w, i) => heads[i].startsWith(w)), show(heads));
    for (const [name, cells] of [
      ['lone set', ['lone set Outside every concept', 'Orphan', 'No JSON Schema to check against', 'Unique', 'Not reduced']],
      ['zebra', ['zebra dog · word', 'No', "Fails Doesn't fit dog.", 'Unique', 'Not reduced']],
      ['yak', ['yak cat', 'No', "Can't be checked The JSON Schema of cat can't be used.", 'Unique', 'Not reduced']],
      ['plain 001', ['plain 001 dog · word', 'No', 'Passes', 'Unique', 'Not reduced']],
    ]) assert(same(cellsOf(rowNamed(p, name)), cells), `${name}: want ${show(cells)}; got ${show(cellsOf(rowNamed(p, name)))}`);
    assert(!t.includes(WORDS.HA1) && !t.includes(WORDS.HA8), 'no placeholder');
  });
});

test('NU3 [AC4]: while validation runs, Validation says how many words are checked and how many failed so far, with no mark; the other three stand, and the table can be sorted and filtered; a row not reached says "Not checked yet"; no row moves until the last answer, and then the failures come up, once', async () => {
  await withTab({ hold: true }, async (p) => {
    const start = [...ORPHANS, ...to(1, 23)];
    const line = () => said(validation(p).li);
    assert(!validation(p).marks.length && line().includes("Checked 0 of 350 words. 0 don't validate so far."), show(line()));
    assert(same(checksOf(p).map((c) => c.marks), [['Fails'], [], ['Passes'], []]), 'the others stand');
    assert(same(names(p), start) && cellsOf(rowNamed(p, 'plain 001'))[2] === 'Not checked yet', show(names(p).slice(0, 4)));
    await letGo(p, 1);
    assert(line().includes("Checked 100 of 350 words. 0 don't validate so far.") && cellsOf(rowNamed(p, 'plain 001'))[2] === 'Passes', show(line()));
    await press(p, button(p, 'Orphans 2'));
    assert(same(names(p), ORPHANS), 'a choice works meanwhile');
    await press(p, button(p, 'All 352'));
    // The last request holds zebra; let it go before another, so that a failure is known while one is still out.
    assert(p.checks[3].nodes.includes(uuid(401)) && p.held.length === 3, 'guard');
    p.held.pop()();
    await p.settle();
    assert(line().includes("Checked 150 of 350 words. 1 doesn't validate so far.") && !validation(p).marks.length && same(names(p), start), show([line(), names(p).slice(0, 4)]));
    await letGo(p, 2);
    assert(same(validation(p).marks, ['Fails']) && same(names(p), [...ORPHANS, 'zebra', 'yak', ...to(1, 21)]), show([validation(p).marks, names(p).slice(0, 6)]));
  });
});

test('NU4 [AC5]: 25 rows a page, and the next; each choice shows its rows alone; "Rows" offers 50 and 100; with a filter on, the count reads "1 to 25 of 346 that fit the filters, of 352"', async () => {
  await withTab({}, async (p) => {
    assert(names(p).length === 25 && foot(p) === '1 to 25 of 352', show(foot(p)));
    await press(p, button(p, WORDS.X71[1]));
    assert(same(names(p), to(22, 25)) && foot(p) === '26 to 50 of 352', show([names(p)[0], foot(p)]));
    for (const [words, want] of [['Orphans 2', ORPHANS], ["Don't validate 1", ['zebra']], ["Can't be checked 1", ['yak']], ['Reduced 1', ['wolf']]]) {
      await press(p, button(p, words));
      assert(same(names(p), want) && foot(p) === `${want.length} of 352 nodes`, `${words}: got ${show([names(p), foot(p)])}`);
    }
    await press(p, button(p, 'All 352'));
    await press(p, opener(p));
    assert(same(optionsOf(control(p, 'Rows')), ['25', '50', '100']), show(optionsOf(control(p, 'Rows'))));
    await set(p, FILTER, 'PLAIN');
    assert(foot(p) === '1 to 25 of 346 that fit the filters, of 352', show(foot(p)));
    await set(p, 'Rows', '100');
    assert(names(p).length === 100 && foot(p) === '1 to 100 of 346 that fit the filters, of 352', show(foot(p)));
  });
});

test('NU5 [AC5]: "Sort and filter" opens a panel with the name, the concepts A to Z, every column and "Any problem", and the order; a heading sorts too; the view stands in the address, so opening it again shows the same rows; when nothing fits it says so, and "Clear the filters" brings the rows back', async () => {
  let address = '';
  let rows = [];
  await withTab({}, async (p) => {
    assert(opener(p).props['aria-expanded'] === false && !control(p, 'Concept'), 'closed at first');
    await press(p, opener(p));
    assert(same(['Concept', 'Sort by', 'Order'].map((l) => optionsOf(control(p, l))), [['All concepts', 'cat', 'dog', 'word'], ['Any problem', 'Node', 'Orphan', 'Validation', 'tapestryKey', 'Reduced'], ['Problems first', 'Problems last']]), show(['Concept', 'Sort by', 'Order'].map((l) => optionsOf(control(p, l)))));
    await set(p, 'Concept', 'cat');
    assert(same(names(p), ['yak', ...to(337, 10)]) && page(p).includes('1 filter on'), show(names(p)));
    await set(p, 'Sort by', 'Node');
    assert(same(optionsOf(control(p, 'Order')), ['A to Z', 'Z to A']), show(optionsOf(control(p, 'Order'))));
    await set(p, 'Sort by', 'Reduced');
    assert(same(optionsOf(control(p, 'Order')), ['Reduced first', 'Reduced last']), show(optionsOf(control(p, 'Order'))));
    const head = () => find(p.env.tree, (x) => x.type === 'th' && x.props.scope === 'col')[0];
    await press(p, find(head(), (x) => x.type === 'button')[0]);
    await press(p, find(head(), (x) => x.type === 'button')[0]);
    assert(head().props['aria-sort'] === 'descending' && same(names(p), ['yak', ...to(337, 10).reverse()]), show(names(p)));
    address = p.params.toString();
    rows = names(p);
    await set(p, FILTER, 'zebra');
    assert(rowsOf(p).length === 0 && page(p).includes('No node fits these filters.'), show(page(p).slice(-300)));
    await press(p, button(p, 'Clear the filters'));
    assert(foot(p) === '1 to 25 of 352', show(foot(p)));
  });
  await withTab({ search: address }, async (p) => { assert(rows.length === 11 && same(names(p), rows), `?${address}; got ${show(names(p))}`); });
});

test('NU6 [AC6]: a row\'s name is its one link, to that node\'s own page; the row takes no press; a node with no tapestryKey, and one whose tapestryKey is a value and not a UUID, have no page, so no link', async () => {
  const graph = GRAPH({ words: 3, rows: [wordRow(1, 'rex'), wordRow(null, 'gorse', { tapestryKey: null, key: 'missing', holders: null }), wordRow(null, 'odd', { tapestryKey: 'collie' })], keys: { ...FINE, outcome: 'fails', missing: 1 } });
  await withTab({ graph }, async (p) => {
    const [a] = linksIn(rowNamed(p, 'rex'));
    const page1 = require(path.join(ROOT, 'src/lib/explorerAddress.js')).pageOf(...String(a.props.href).split('?').concat(''));
    assert(linksIn(rowNamed(p, 'rex')).length === 1 && page1.kind === 'node' && page1.key === uuid(1), `got ${a.props.href}: ${show(page1)}`);
    await press(p, a);
    assert(p.went.length === 1 && rowNamed(p, 'rex').props.onClick === undefined, show(p.went));
    for (const name of ['gorse', 'odd']) assert(linksIn(rowNamed(p, name)).length === 0, `${name} opens nothing`);
  });
});

test('NU7 [AC7]: until the nodes are read, the tab says "Reading the nodes of this graph…" with no check, no count and no row, and sends no word; when the read fails it says so, and "Try again" reads them; a 401 and a 403 go to the gate, from either read', async () => {
  let go;
  await withTab({ holdRows: new Promise((r) => { go = r; }) }, async (p) => {
    await sleep(450);
    await p.settle();
    assert(page(p).includes(READING) && !/\d/.test(page(p)) && rowsOf(p).length === 0 && choices(p).length === 0 && p.checks.length === 0, show(page(p).slice(0, 300)));
    go();
    await p.settle();
    assert(checksOf(p).length === 4 && names(p).length === 25 && !page(p).includes(READING), 'then everything');
  });
  await withTab({ rowReplies: [500, 200] }, async (p) => {
    assert(page(p).includes(FAILED) && !/\d/.test(page(p)) && rowsOf(p).length === 0 && p.checks.length === 0, show(page(p).slice(0, 300)));
    await press(p, button(p, WORDS.X33));
    assert(names(p).length === 25 && p.rows.length === 2 && same(validation(p).marks, ['Fails']), show(page(p).slice(0, 300)));
  });
  for (const status of [401, 403]) {
    await withTab({ rowReplies: [status] }, async (p) => { assert(same(p.statusSeen, [status]) && p.checks.length === 0, show(p.statusSeen)); });
    await withTab({ checkReplies: () => status }, async (p) => { assert(p.statusSeen.length > 0 && p.statusSeen.every((s) => s === status) && p.checks.length === 3, `no request follows; got ${show([p.statusSeen, p.checks.length])}`); });
  }
});

test('NU8 [AC7]: when a request of validation fails, no new one starts, what arrived stays, the other three results and the table stay, Validation has no mark and says "The Explorer could not check every word."; "Try again" asks only for the words with no result, then the result stands', async () => {
  let fail = true;
  await withTab({ checkReplies: (i) => (fail && i === 2 ? 500 : 200), hold: true }, async (p) => {
    await letGo(p, 3);
    const got = p.checks.length;
    while (p.held.length) await letGo(p, 1);
    assert(got === 4 && p.checks.length === 4, `the fourth was sent when the first came back, and none after; got ${show([got, p.checks.length])}`);
    const v = validation(p);
    assert(!v.marks.length && said(v.li).includes(STOPPED) && said(v.li).includes('Checked 250 of 350 words.'), show(said(v.li)));
    assert(same(checksOf(p).map((c) => c.marks), [['Fails'], [], ['Passes'], []]) && names(p).length === 25, 'the rest stands');
    fail = false;
    await press(p, find(v.li, (x) => x.type === 'button' && said(x) === WORDS.X33)[0]);
    assert(!page(p).includes(STOPPED) && p.checks.length === 5 && same(p.checks[4].nodes, p.checks[1].nodes) && p.rows.length === 1, `the hundred that failed; got ${show(p.checks.map((c) => c.nodes.length))}`);
    await letGo(p, 1);
    assert(same(validation(p).marks, ['Fails']) && said(validation(p).li).includes("1 of 350 words doesn't validate."), show(said(validation(p).li)));
  });
  await withTab({ checkReplies: () => 500 }, async (p) => { assert(p.checks.length === 3 && buttons(p).filter((b) => said(b) === WORDS.X33).length === 1, 'when all three fail, one "Try again"'); });
});

test('NU9 [AC8]: every request is a GET, and its buttons are the choices, the panel\'s, the headings\' and the pager\'s alone; once the page is left, no new request starts', async () => {
  await withTab({}, async (p) => {
    assert([...p.rows, ...p.checks].every((c) => c.method === 'GET'), 'GETs alone');
    const sorts = find(p.env.tree, (x) => x.type === 'th').flatMap((x) => find(x, (y) => y.type === 'button'));
    const rest = buttons(p).filter((b) => !choices(p).includes(b) && !sorts.includes(b)).map(said).sort();
    assert(sorts.length === 5 && same(rest, ['Sort and filter', ...WORDS.X71].sort()), show(rest));
  });
  await withTab({ hold: true }, async (p) => {
    await p.env.mount(p.env.h('p', null, 'another page'));
    p.held.splice(0).forEach((r) => r());
    await sleep(20);
    assert(p.checks.length === 3, `got ${p.checks.length}`);
  });
});

test('NU10: two words with one tapestryKey are two rows with one result; a graph with no words sends nothing and says so; one with too many to list says so, with its counts and no table', async () => {
  const two = GRAPH({ words: 2, rows: [wordRow(401, 'one', { key: 'shared', holders: 2 }), wordRow(401, 'two', { key: 'shared', holders: 2 })], keys: { outcome: 'fails', missing: 0, shared: 1, sharers: 2 } });
  await withTab({ graph: two }, async (p) => {
    assert(same(p.checks.map((c) => c.nodes), [[uuid(401)]]) && same(names(p), ['one', 'two']) && rowsOf(p).every((tr) => cellsOf(tr)[2].startsWith('Fails') && cellsOf(tr)[3] === 'Not unique 2 nodes have it.'), show(rowsOf(p).map(cellsOf)));
  });
  await withTab({ graph: GRAPH({ words: 0, rows: [], total: 598 }) }, async (p) => {
    assert(p.checks.length === 0 && said(validation(p).li).includes('This graph has no words.') && !validation(p).marks.length, show(said(validation(p).li)));
  });
  await withTab({ graph: GRAPH({ words: 60000, rows: [], concepts: [], listed: false }) }, async (p) => {
    assert(p.checks.length === 0 && page(p).includes('too many to list here.') && rowsOf(p).length === 0 && choices(p).length === 0 && !buttons(p).length, show(page(p)));
    assert(same(checksOf(p).map((c) => c.marks), [['Fails'], [], ['Passes'], []]) && said(validation(p).li).includes('Not checked, because'), 'the counts stand');
  });
});

test('NU11 [AC4, AC5]: opened at "Don\'t validate" on page 2, the address keeps both while validation runs, that button stands pressed, no row moves and nothing says that no node fits; once it is done, page 2 of the failures shows', async () => {
  const graph = GRAPH();
  const failing = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [uuid(5 * i + 1), { outcome: 'fails', causes: ['no-json'], concepts: [] }]));
  const kept = { ...RESULT };
  Object.assign(RESULT, failing);
  try {
    await withTab({ graph, hold: true, search: 'choice=fails&page=2' }, async (p) => {
      const pressed = () => choices(p).filter((b) => String(b.props['aria-pressed']) === 'true').map(said);
      const start = names(p);
      for (let i = 0; i < 4; i++) {
        assert(p.params.toString() === 'choice=fails&page=2' && same(pressed(), ["Don't validate"]) && start.length === 25 && same(names(p), start) && !page(p).includes(WORDS.HA51[3]), `after ${i} answers: ${show([p.params.toString(), pressed(), names(p).slice(0, 3)])}`);
        await letGo(p, 1);
      }
      assert(p.params.toString() === 'choice=fails&page=2' && same(pressed(), ["Don't validate 61"]) && foot(p) === '26 to 50 of 61 that fit the filters, of 352', show([p.params.toString(), pressed(), foot(p)]));
      assert(rowsOf(p).every((tr) => cellsOf(tr)[2].startsWith('Fails')), 'failures alone');
    });
    // Stopped partway, the choice shows what is known, and the page's own line says that not every word was checked.
    await withTab({ graph, checkReplies: (i) => (i === 2 ? 500 : 200), search: 'choice=fails' }, async (p) => {
      assert(page(p).includes(STOPPED) && rowsOf(p).length > 0 && rowsOf(p).every((tr) => cellsOf(tr)[2].startsWith('Fails')), show(names(p).slice(0, 4)));
    });
  } finally { for (const k of Object.keys(RESULT)) delete RESULT[k]; Object.assign(RESULT, kept); }
});

test('NU12 [AC4]: while validation runs, "Don\'t validate" and "Can\'t be checked" show no count, a press does nothing, and a description says when they can be used; when it is done, a status region that stood all along says its sentence', async () => {
  await withTab({ hold: true }, async (p) => {
    const regions = () => find(p.env.tree, (x) => x.props.role === 'status').map(said).filter(Boolean);
    const b = button(p, "Don't validate");
    assert(String(b.props['aria-disabled']) === 'true' && !b.props.disabled && button(p, "Can't be checked"), show(b.props));
    // The description is hidden, so it is looked for in the whole tree.
    const all = (x) => (!x || typeof x === 'string' ? [] : [x, ...(x.children || []).flatMap(all)]);
    const note = all(p.env.tree).filter((x) => x.props && x.props.id !== undefined && x.props.id === b.props['aria-describedby']);
    assert(note.length === 1 && show(note[0].children).includes('You can use this when the Explorer has checked every word.'), show(note));
    const start = names(p);
    if (b.props.onClick) await press(p, b);
    assert(p.params.toString() === '' && same(names(p), start) && !regions().length, show([p.params.toString(), regions()]));
    const stood = find(p.env.tree, (x) => x.props.role === 'status').length;
    await letGo(p, 4);
    const sentence = "1 of 350 words doesn't validate. 1 can't be checked.";
    assert(same(regions(), [sentence]) && find(p.env.tree, (x) => x.props.role === 'status').length === stood, show(regions()));
  });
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
  console.log(`\ngraph-node-status: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
