'use strict';
/**
 * The whole graph's Health Audit sub-tab "Node Reduction", drawn in Node: its counts, what is in the way, its table, its
 * panel, its links, what it shows while the words are checked, and when a read fails.
 *
 *   Story: engineering-team/stories/graph-node-reduction/1-node-reduction.md
 *   ADR:   engineering-team/decisions/graph-node-reduction/0001-one-set-of-rules-a-hundred-words-at-a-time.md
 *          (Decisions 4 to 6)
 *   Plan:  engineering-team/stories/graph-node-reduction/1-node-reduction.test-plan.md
 *
 * Stack-free. ui/src/pages/explorer/NodeReduction.jsx is mounted alone, through test/helpers/jsxRender.js, with
 * { onReadStatus }. The router and fetch are stand-ins. Its route, and a tapestry in view, are
 * test/tapestry-explorer-picture.test.js's (PP1a, PP1c). What each word and count says is graph-node-reduction-lib's.
 *
 * What the plan fixes for this suite to read the page: "What is in the way" is a table named by its heading; the four states
 * are the items of the one list outside the tables; the panel is as Node Status's.
 *
 *   RU1  [AC1, AC9]  what it reads: the words once, then each word's key once, 100 at a time, three requests at once
 *   RU2  [AC1, AC3, AC4, AC5]  the summary, what is in the way, the choices, the columns and the rows
 *   RU3  [AC3, AC5]  a count in "What is in the way", and "Show it", show those words alone, and focus goes to them
 *   RU4  [AC6]       a row's name opens the word's Node reduction; ready and reduced link to the Graphical View, by name
 *   RU5  [AC7]       the choices, 25 rows, 50 and 100, "that fit the filters"
 *   RU6  [AC7]       the panel: name, concept, reason, sort, order; the address keeps the view; nothing fits
 *   RU7  [AC8]       while the words are checked: counts so far, no row moves, results are no filter yet; then the order once
 *   RU8  [AC8]       an address that asks for a state, a reason and a page, while the words are checked
 *   RU9  [AC10]      while the words are read, and when that fails: "Try again"; 401 and 403 go to the gate
 *   RU10 [AC10]      the check stops partway: what arrived stays, and "Try again" asks only for the rest
 *   RU11 [AC11]      GETs alone, no button that writes; leaving the page stops the requests
 *   RU12 [AC8]       a screen reader hears the result once, and why a filter waits
 *   RU13             a graph with no words; too many to list; a word with no page
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no NodeReduction.jsx.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const TAB = path.join(ROOT, 'ui/src/pages/explorer/NodeReduction.jsx');
const ROWS = '/api/tapestry/graph/list-node-status';
const CHECK = '/api/tapestry/graph/check-reduction-states';
const HERE = '/explorer/health-audit/node-reduction';
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const READING = 'Reading the words of this graph…';
const FAILED = 'The Explorer could not read the words of this graph.';
const STOPPED = 'The Explorer could not check every word.';

// ── a graph of 350 words, and an orphan that is none ──────────────────────────────────────────────

const CONCEPTS = ['word', 'dog', 'cat'].map((name, i) => ({ tapestryKey: uuid(9000 + i), name }));
const wordRow = (n, name, over = {}) => ({ tapestryKey: uuid(n), name, kind: 'word', concepts: [1, 0], orphan: false, key: 'unique', holders: 1, reduced: false, ...over });
const pad = (n) => String(n).padStart(3, '0');
/** plain 001 to 345, the last ten in cat, are not ready: a list. zebra is out of date, yak ready, xerus reduced, wolf a set, viper has two reasons. */
const GRAPH = (over = {}) => {
  const rows = [
    ...Array.from({ length: 345 }, (_, i) => wordRow(i + 1, `plain ${pad(i + 1)}`, i >= 335 ? { concepts: [2] } : {})),
    wordRow(401, 'zebra'), wordRow(402, 'yak', { concepts: [2] }), wordRow(403, 'xerus'), wordRow(404, 'wolf'), wordRow(405, 'viper', { concepts: [2] }),
    wordRow(501, 'lone set', { kind: 'outside', concepts: [], orphan: true }),
  ];
  return { pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, total: 1000, words: 350, reduced: 1, orphans: {}, keys: {}, listed: true, concepts: CONCEPTS, rows, ...over };
};
const reason = (r, names = [], more = 0) => ({ reason: r, names, more });
const RESULT = {
  [uuid(401)]: { state: 'reduced', part: null, atoms: { count: 5, current: false }, reasons: [] },
  [uuid(402)]: { state: 'ready', part: null, atoms: null, reasons: [] },
  [uuid(403)]: { state: 'reduced', part: null, atoms: { count: 12, current: true }, reasons: [] },
  [uuid(404)]: { state: 'part', part: 'set', atoms: null, reasons: [] },
  [uuid(405)]: { state: 'not-ready', part: null, atoms: null, reasons: [reason('list', ['cat.toys', 'cat.beds', 'cat.toms'], 2), reason('no-json')] },
};
const resultOf = (node) => ({ node, ...(RESULT[node] || { state: 'not-ready', part: null, atoms: null, reasons: [reason('list', ['dog.tags'])] }) });

// ── the page ─────────────────────────────────────────────────────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

/**
 * The tab over `graph`. `rowReplies` answers list-node-status in turn, and `checkReplies(i)` the i-th check-reduction-states:
 * a status, or nothing for the answer. With `hold`, every check waits in p.held until it is let go: p.held.shift()().
 */
async function open({ graph = GRAPH(), rowReplies = [200], checkReplies = () => 200, hold = false, holdRows = null, search = '' } = {}) {
  assert(fs.existsSync(TAB), 'ui/src/pages/explorer/NodeReduction.jsx does not exist yet (ADR graph-node-reduction/0001 Decision 4)');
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
const tables = (p) => find(p.env.tree, (x) => x.type === 'table');
const labelOf = (p, t) => find(p.env.tree, (x) => x.props.id && x.props.id === t.props['aria-labelledby']).map(said)[0];
const wayOf = (p) => tables(p).find((t) => labelOf(p, t) === 'What is in the way');
const isRow = (x) => x.type === 'tr' && find(x, (y) => y.type === 'td').length > 0;
const reasonRows = (p) => { const t = wayOf(p); return t ? find(t, isRow) : []; };
const rowsOf = (p) => { const way = wayOf(p); const t = tables(p).filter((x) => x !== way); return t.length ? find(t[0], isRow) : []; };
const cellsOf = (tr) => find(tr, (x) => x.type === 'td' || x.type === 'th').map(said);
const nameOf = (tr) => said(find(tr, (x) => x.type === 'th')[0]).replace(/ (dog · word|cat)$/, '');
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
const LIST = 'A field is a list';
const TOP = ['zebra', 'yak', 'xerus'];
const statesOf = (p) => { const u = find(p.env.tree, (x) => x.type === 'ul').filter((x) => !tables(p).some((t) => find(t, (y) => y === x).length)); assert(u.length === 1, `one list holds the states; got ${u.length}`); return find(u[0], (x) => x.type === 'li').map(said); };
const status = (p) => find(p.env.tree, (x) => x.props.role === 'status').map(said).join('');
const pressReason = async (p, words) => { const b = find(wayOf(p), (x) => x.type === 'button').find((x) => x.props['aria-label'] === words); assert(b, `a count named "${words}"; got ${show(find(wayOf(p), (x) => x.type === 'button').map((x) => x.props['aria-label']))}`); await press(p, b); };
const off = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';

// ── the tests ────────────────────────────────────────────────────────────────────────────────────

test('RU1 [AC1, AC9]: opening the tab reads graph list-node-status once, then sends each word\'s tapestryKey to graph check-reduction-states once, 100 a request and three requests at once, from everyone\'s point of view; no orphan is sent, and nothing else is read', async () => {
  await withTab({ hold: true }, async (p) => {
    assert(p.rows.length === 1 && same(p.rows[0].rest, [['pov', 'everyone']]), show(p.rows));
    assert(p.checks.length === 3, `three at once; got ${p.checks.length}`);
    await letGo(p, 4);
    assert(p.most === 3 && same(p.checks.map((c) => c.nodes.length), [100, 100, 100, 50]) && p.checks.every((c) => same(c.rest, [['pov', 'everyone']])), show([p.most, p.checks.map((c) => [c.nodes.length, c.rest])]));
    const sent = p.checks.flatMap((c) => c.nodes);
    assert(new Set(sent).size === 350 && !sent.includes(uuid(501)), 'each word once, and no orphan');
  });
});

test('RU2 [AC1, AC3, AC4, AC5]: under its title stand the headline, the word out of date, the four states with their counts, what is in the way with a row for each reason, the choices, and a table with three columns and a row for each word; the placeholder\'s words are gone', async () => {
  await withTab({}, async (p) => {
    const t = page(p);
    const at = [WORDS.HA2[3], '2 of 350 words are reduced. 1 more can be.', '1 reduced word is out of date.', 'They have their Atoms.', 'What is in the way', 'A word can have more than one reason, so these add up to more than 346.', LIST, 'All 350', "Word State Ready first What's in the way"].map((w) => t.indexOf(w));
    assert(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `in order: ${show(at)}; ${show(t.slice(0, 900))}`);
    assert(same(statesOf(p), ['2 Reduced They have their Atoms.', '1 Ready They can be reduced now.', '346 Not ready yet Something is in the way.', "1 Part of a concept's structure Such as its sets and properties. These aren't reduced."]), show(statesOf(p)));
    assert(same(find(wayOf(p), (x) => x.type === 'th' && x.props.scope === 'col').map(said), ['Reason', 'Words it stops', 'Words with no other reason']), 'its columns');
    assert(same(reasonRows(p).map(cellsOf), [[`${LIST} Lists can't be reduced yet.`, '346', '345'], ["It has no Tapestry JSON Its data can't be read, so it may have other reasons too.", '1', 'None']]), show(reasonRows(p).map(cellsOf)));
    assert(same(choices(p).map((b) => [said(b), b.props['aria-pressed']]), [['All 350', true], ['Ready 1', false], ['Not ready yet 346', false], ['Reduced 2', false], ['Out of date 1', false], ["Part of a concept's structure 1", false]]), show(choices(p).map(said)));
    const heads = find(p.env.tree, (x) => x.type === 'th' && x.props.scope === 'col').map(said).slice(3);
    assert(heads.length === 3 && ['Word', 'State', "What's in the way"].every((w, i) => heads[i].startsWith(w)), show(heads));
    assert(same(names(p), [...TOP, ...to(1, 22)]), show(names(p).slice(0, 5)));
    for (const [name, cells] of [
      ['zebra', ['zebra dog · word', 'Reduced, out of date', 'Its 5 Atoms no longer match its data or its JSON Schemas. Graphical View']],
      ['yak', ['yak cat', 'Ready', 'Nothing is in the way. Graphical View']],
      ['xerus', ['xerus dog · word', 'Reduced', 'Its 12 Atoms match its data. Graphical View']],
      ['plain 001', ['plain 001 dog · word', 'Not ready yet', 'A list : dog.tags']],
    ]) assert(same(cellsOf(rowNamed(p, name)), cells), `${name}: want ${show(cells)}; got ${show(cellsOf(rowNamed(p, name)))}`);
    await press(p, opener(p));
    await set(p, FILTER, 'viper');
    assert(same(cellsOf(rowNamed(p, 'viper')).slice(1), ['Not ready yet', 'A list : cat.toys, cat.beds, cat.toms and 2 more No Tapestry JSON']), show(cellsOf(rowNamed(p, 'viper'))));
    await set(p, FILTER, 'wolf');
    assert(same(cellsOf(rowNamed(p, 'wolf')).slice(1), ['Part of a concept', 'It is a set.']), show(cellsOf(rowNamed(p, 'wolf'))));
    assert(!t.includes(WORDS.HA1) && !t.includes(WORDS.HA9), 'no placeholder');
  });
});

test('RU3 [AC3, AC5]: a count in "What is in the way" is a button that says what it shows, and shows those words alone, from page 1, with every other filter gone; so does the count of words with no other reason, and "Show it"', async () => {
  await withTab({ search: 'choice=ready&filter=ya&page=2&sort=name' }, async (p) => {
    await pressReason(p, 'Show the 346 words');
    assert(same(names(p), [...to(1, 25)]) && foot(p) === '1 to 25 of 346 that fit the filters, of 350', show([names(p).slice(0, 3), foot(p)]));
    assert(p.params.get('also') === 'list' && !p.params.get('choice') && !p.params.get('filter') && !p.params.get('page'), p.params.toString());
    await pressReason(p, 'Show the 345 words with no other reason');
    assert(foot(p) === '1 to 25 of 345 that fit the filters, of 350', foot(p));
    await pressReason(p, 'Show the 1 word');
    assert(same(names(p), ['viper']), show(names(p)));
    await press(p, button(p, 'Show it'));
    assert(same(names(p), ['zebra']) && same(choices(p).filter((b) => b.props['aria-pressed']).map(said), ['Out of date 1']) && !p.params.get('also'), show([names(p), p.params.toString()]));
  });
});

test('RU4 [AC6]: a row\'s name opens the word\'s page at its Advanced tab "Node reduction"; a ready word and a reduced one have one more link, "Graphical View", named with the word, to that tab of its page; no other row has a second link, and the row takes no press', async () => {
  await withTab({}, async (p) => {
    for (const [name, n] of [['zebra', 401], ['yak', 402], ['xerus', 403]]) {
      const links = linksIn(rowNamed(p, name));
      assert(same(links.map((a) => [said(a), a.props.href, a.props['aria-label']]), [[name, `/explorer/node/${uuid(n)}?advanced=reduction`, undefined], ['Graphical View', `/explorer/node/${uuid(n)}/graphical`, `Graphical View of ${name}`]]), show(links.map((a) => [said(a), a.props.href, a.props['aria-label']])));
    }
    const plain = rowNamed(p, 'plain 001');
    assert(same(linksIn(plain).map((a) => a.props.href), [`/explorer/node/${uuid(1)}?advanced=reduction`]) && !plain.props.onClick, show(linksIn(plain).map((a) => a.props.href)));
    await press(p, linksIn(rowNamed(p, 'yak'))[1]);
    assert(same(p.went, [`/explorer/node/${uuid(402)}/graphical`]), show(p.went));
  });
});

test('RU5 [AC7]: 25 rows a page, and the next; each choice shows its rows alone; "Rows" offers 50 and 100', async () => {
  await withTab({}, async (p) => {
    assert(names(p).length === 25 && foot(p) === '1 to 25 of 350', foot(p));
    await press(p, button(p, 'Next'));
    assert(names(p)[0] === 'plain 023' && foot(p) === '26 to 50 of 350', show([names(p)[0], foot(p)]));
    for (const [choice, want] of [['Ready 1', ['yak']], ['Reduced 2', ['zebra', 'xerus']], ['Out of date 1', ['zebra']], ["Part of a concept's structure 1", ['wolf']]]) {
      await press(p, button(p, choice));
      assert(same(names(p), want), `${choice}: ${show(names(p))}`);
    }
    await press(p, button(p, 'Not ready yet 346'));
    assert(foot(p) === '1 to 25 of 346 that fit the filters, of 350', foot(p));
    await press(p, opener(p));
    assert(same(optionsOf(control(p, 'Rows')), ['25', '50', '100']), show(optionsOf(control(p, 'Rows'))));
    await set(p, 'Rows', '100');
    assert(names(p).length === 100, String(names(p).length));
  });
});

test('RU6 [AC7]: "Sort and filter" opens a panel with the name, the concepts, the reasons with each alone, the three sorts and the order; a heading sorts too; the view stands in the address, so opening it again shows the same rows; when nothing fits it says so, and "Clear the filters" brings the rows back', async () => {
  let address = '';
  await withTab({}, async (p) => {
    await press(p, opener(p));
    assert(same(optionsOf(control(p, 'Concept')), ['All concepts', 'cat', 'dog', 'word']) && same(optionsOf(control(p, 'Reason')), ['Any or none', LIST, `Only: ${LIST}`, 'It has no Tapestry JSON']) && same(optionsOf(control(p, 'Sort by')), ['State', 'Word', 'Number of reasons']) && same(optionsOf(control(p, 'Order')), ['Ready first', 'Ready last']), show(['Concept', 'Reason', 'Sort by', 'Order'].map((l) => optionsOf(control(p, l)))));
    await set(p, 'Reason', LIST);
    await set(p, 'Concept', 'cat');
    assert(same(names(p), [...to(336, 10), 'viper']) && page(p).includes('2 filters on'), show([names(p), page(p).slice(900, 1300)]));
    await set(p, 'Reason', `Only: ${LIST}`);
    assert(same(names(p), to(336, 10)), show(names(p)));
    await set(p, 'Reason', LIST);
    await set(p, 'Sort by', 'Number of reasons');
    assert(same(optionsOf(control(p, 'Order')), ['Fewest first', 'Most first']), show(optionsOf(control(p, 'Order'))));
    await set(p, 'Order', 'Most first');
    assert(names(p)[0] === 'viper', names(p)[0]);
    await press(p, find(find(p.env.tree, (x) => x.type === 'th' && x.props.scope === 'col').find((x) => said(x).startsWith('Word ') || said(x) === 'Word'), (x) => x.type === 'button')[0]);
    assert(names(p)[0] === 'plain 336' && p.params.get('sort') === 'name', show([names(p)[0], p.params.toString()]));
    address = p.params.toString();
  });
  await withTab({ search: address }, async (p) => {
    assert(same(names(p), [...to(336, 10), 'viper']) && page(p).includes('2 filters on'), `${address}: ${show(names(p))}`);
    await press(p, opener(p));
    await set(p, FILTER, 'no such word');
    assert(page(p).includes('No word fits these filters.') && !rowsOf(p).length, 'nothing fits');
    await press(p, button(p, 'Clear the filters'));
    assert(foot(p) === '1 to 25 of 350' && !p.params.get('also') && !p.params.get('which'), show([foot(p), p.params.toString()]));
  });
});

test('RU7 [AC8]: while the words are checked, every word has its row and says "Not checked yet" until it is; the headline and the reasons count so far, the progress says how many are checked, and no row moves; what reads a result is not a filter yet; then the order comes, once', async () => {
  await withTab({ hold: true }, async (p) => {
    const start = to(1, 25);
    assert(page(p).includes('0 of 350 words are reduced. 0 more can be, so far.') && page(p).includes('Checked 0 of 350 words.') && !wayOf(p), show(page(p).slice(0, 300)));
    assert(same(names(p), start) && same(cellsOf(rowNamed(p, 'plain 001')).slice(1), ['Not checked yet', '']), show(cellsOf(rowNamed(p, 'plain 001'))));
    await letGo(p, 1);
    const bar = find(p.env.tree, (x) => x.type === 'progress')[0];
    assert(page(p).includes('Checked 100 of 350 words.') && bar && bar.props.value === 100 && bar.props.max === 350 && bar.props['aria-label'] === 'Words checked', show(bar && bar.props));
    assert(same(reasonRows(p).map((r) => cellsOf(r).slice(1)), [['100', '100']]) && !find(wayOf(p), (x) => x.type === 'button').length, 'the reasons count so far, and a count is no button yet');
    assert(cellsOf(rowNamed(p, 'plain 001'))[1] === 'Not ready yet', 'its row says so');
    // The last request holds zebra, yak and xerus; let it go before another.
    assert(p.checks[3].nodes.includes(uuid(401)) && p.held.length === 3, 'guard');
    p.held.pop()();
    await p.settle();
    assert(page(p).includes('2 of 350 words are reduced. 1 more can be, so far.') && same(names(p), start), show([page(p).slice(0, 200), names(p).slice(0, 4)]));
    assert(off(button(p, 'Show it')), '"Show it" waits');
    await press(p, opener(p));
    assert(control(p, 'Reason').props.disabled === true && !control(p, 'Concept').props.disabled, 'the reason waits, the concept doesn\'t');
    await set(p, 'Concept', 'cat');
    assert(names(p).length === 12, 'a concept works meanwhile');
    await set(p, 'Concept', 'All concepts');
    await letGo(p, 2);
    assert(same(names(p), [...TOP, ...to(1, 22)]) && !page(p).includes('so far') && !page(p).includes('Checked ') && !find(p.env.tree, (x) => x.type === 'progress').length, show(names(p).slice(0, 5)));
    assert(!off(button(p, 'Show it')) && !control(p, 'Reason').props.disabled, 'and they wait no more');
  });
});

test('RU8 [AC8]: opened at a state, a reason and a page, the address keeps them while the words are checked, no row moves and nothing says that no word fits; once it is done, that page of those words shows', async () => {
  await withTab({ hold: true, search: 'choice=not-ready&also=only-list&page=2' }, async (p) => {
    const kept = p.params.toString();
    assert(!page(p).includes('No word fits these filters.') && rowsOf(p).length === 25, show(names(p).slice(0, 3)));
    const first = names(p);
    await letGo(p, 2);
    assert(same(names(p), first) && p.params.toString() === kept, show([names(p).slice(0, 3), p.params.toString()]));
    const waiting = choices(p).find((b) => said(b) === 'Not ready yet');
    assert(waiting && waiting.props['aria-pressed'] === true && off(waiting), show(choices(p).map((b) => [said(b), b.props['aria-pressed']])));
    await press(p, opener(p));
    assert(find(control(p, 'Reason'), (x) => x.type === 'option').some((x) => x.props.value === 'only-list' && said(x) === `Only: ${LIST}`), 'the panel names the reason asked for');
    await letGo(p, 2);
    assert(same(names(p), to(26, 25)) && p.params.toString() === kept && foot(p) === '26 to 50 of 345 that fit the filters, of 350', show([names(p).slice(0, 3), foot(p)]));
  });
});

test('RU9 [AC10]: until the words are read, the tab says "Reading the words of this graph…" with no count and no row, and sends no word; when the read fails it says so, and "Try again" reads them; a 401 and a 403 go to the gate, from either read', async () => {
  let go;
  await withTab({ holdRows: new Promise((r) => { go = r; }) }, async (p) => {
    assert(page(p).includes(READING) && !/\d/.test(page(p)) && !rowsOf(p).length && !p.checks.length, show(page(p)));
    go();
    await p.settle();
    assert(rowsOf(p).length === 25 && !page(p).includes(READING), 'then its rows');
  });
  await withTab({ rowReplies: [500, 200] }, async (p) => {
    assert(page(p).includes(FAILED) && !rowsOf(p).length && !p.checks.length, show(page(p)));
    await press(p, button(p, 'Try again'));
    assert(p.rows.length === 2 && rowsOf(p).length === 25 && !page(p).includes(FAILED), 'read again');
  });
  for (const s of [401, 403]) {
    await withTab({ rowReplies: [s] }, async (p) => assert(p.statusSeen.includes(s), `${s} from the rows: ${show(p.statusSeen)}`));
    await withTab({ checkReplies: () => s }, async (p) => assert(p.statusSeen.includes(s) && p.checks.length === 3, `${s} from the check: ${show([p.statusSeen, p.checks.length])}`));
  }
});

test('RU10 [AC10]: when a request of the check fails, no new one starts, what arrived stays, and the tab says "The Explorer could not check every word."; "Try again" asks only for the words with no result, then the result stands', async () => {
  await withTab({ checkReplies: (i) => (i === 2 ? 500 : 200), hold: true }, async (p) => {
    await letGo(p, 2);
    const sent = p.checks.length;
    while (p.held.length) await letGo(p, 1);
    assert(p.checks.length === sent, 'no new request');
    assert(page(p).includes(STOPPED) && /Checked \d+ of 350 words\./.test(page(p)) && page(p).includes('so far') && wayOf(p) && rowsOf(p).length === 25 && status(p) === '', show(page(p).slice(0, 400)));
    assert(!find(p.env.tree, (x) => x.type === 'progress').length, 'nothing moves');
    const known = new Set(p.checks.filter((_, i) => i !== 1).flatMap((c) => c.nodes));
    await press(p, button(p, 'Try again'));
    while (p.held.length) await letGo(p, 1);
    const again = p.checks.slice(sent).flatMap((c) => c.nodes);
    assert(again.length === 350 - known.size && again.every((k) => !known.has(k)), `only the rest: ${again.length} of ${350 - known.size}`);
    assert(!page(p).includes(STOPPED) && page(p).includes('2 of 350 words are reduced. 1 more can be.') && p.rows.length === 1, show(page(p).slice(0, 300)));
  });
});

test('RU11 [AC11]: every request is a GET, and its buttons are the counts, "Show it", the choices, the panel\'s, the headings\' and the pager\'s alone; once the page is left, no new request starts', async () => {
  await withTab({}, async (p) => {
    assert([...p.rows, ...p.checks].every((c) => c.method === 'GET'), 'GETs');
    const known = /^(\d+|Show it|All 350|Ready 1|Not ready yet 346|Reduced 2|Out of date 1|Part of a concept's structure 1|Sort and filter|Word|State Ready first|What's in the way|Previous|Next)$/;
    assert(buttons(p).every((b) => known.test(said(b))), show(buttons(p).map(said).filter((w) => !known.test(w))));
  });
  await withTab({ hold: true }, async (p) => {
    await p.env.mount(null);
    const sent = p.checks.length;
    while (p.held.length) { p.held.shift()(); await sleep(2); }
    assert(p.checks.length === sent, 'no request after the page is left');
  });
});

test('RU12 [AC8]: while the words are checked, the choices that read a result show no count, a press does nothing and a description says when they can be used; when it is done, a status region that stood all along says the headline', async () => {
  await withTab({ hold: true }, async (p) => {
    const waiting = choices(p).filter(off);
    assert(same(waiting.map(said), ['Ready', 'Not ready yet', 'Reduced', "Part of a concept's structure"]), show(choices(p).map(said)));
    // It is out of sight, so it is found through hidden parts too.
    const byId = (x, id) => (!x || typeof x === 'string' ? null : x.props && x.props.id === id ? x : (x.children || []).reduce((f, c) => f || byId(c, id), null));
    for (const b of waiting) {
      const d = byId(p.env.tree, b.props['aria-describedby']);
      assert(d && d.children.join('') === WORDS.HA55, `${said(b)} is described`);
      if (b.props.onClick) await b.props.onClick(EVENT());
    }
    await p.settle();
    assert(p.params.toString() === '' && status(p) === '' && find(p.env.tree, (x) => x.props.role === 'status').length > 0, show([p.params.toString(), status(p)]));
    await letGo(p, 4);
    assert(status(p) === '2 of 350 words are reduced. 1 more can be.' && !choices(p).some(off), status(p));
  });
});

test('RU13: a graph with no words sends nothing and says so, and one with too many to list says so, with no table; a word whose tapestryKey is missing, or is a value and not a UUID, has its row and no link', async () => {
  for (const [over, line] of [[{ words: 0, rows: [] }, 'This graph has no words.'], [{ words: 60000, listed: false, rows: [], concepts: [] }, 'This graph has too many words to check here.']]) {
    await withTab({ graph: GRAPH(over) }, async (p) => assert(page(p).includes(line) && !tables(p).length && !p.checks.length && !choices(p).length && !find(p.env.tree, (x) => x.type === 'progress').length, show(page(p))));
  }
  const rows = [wordRow(null, 'keyless', { tapestryKey: null, key: 'missing' }), wordRow(402, 'yak'), wordRow(0, 'valued', { tapestryKey: 'a value' })];
  RESULT['a value'] = { state: 'ready', part: null, atoms: null, reasons: [] };
  await withTab({ graph: GRAPH({ words: 3, rows }) }, async (p) => {
    assert(same(p.checks.flatMap((c) => c.nodes).sort(), [uuid(402), 'a value'].sort()), show(p.checks.map((c) => c.nodes)));
    assert(!linksIn(rowNamed(p, 'keyless')).length && !linksIn(rowNamed(p, 'valued')).length && linksIn(rowNamed(p, 'yak')).length === 2, 'links');
    assert(same(cellsOf(rowNamed(p, 'keyless')).slice(1), ['Not ready yet', "Can't be checked"]) && cellsOf(rowNamed(p, 'valued'))[1] === 'Ready', show(cellsOf(rowNamed(p, 'keyless'))));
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
  console.log(`\ngraph-node-reduction: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
