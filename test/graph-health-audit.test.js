'use strict';
/**
 * The whole graph's Health Audit sub-tab "JSON Schemas and Property Trees", drawn in Node: its summary, its choices, its
 * panel, its table, and what it shows while it reads and when a read fails.
 *
 *   Story: engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.md
 *   ADR:   engineering-team/decisions/graph-health-audit/0001-one-paged-read-judges-every-json-schema.md (Decisions 3 to 6)
 *   Plan:  engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.test-plan.md
 *
 * Stack-free. ui/src/pages/explorer/JsonSchemasAudit.jsx is mounted alone, through test/helpers/jsxRender.js, with the
 * prop the Concepts table takes, { onReadStatus }. The router and fetch are stand-ins. The sub-tab's route, and a tapestry
 * in view, are test/tapestry-explorer-picture.test.js's (PP1a and PP1c).
 *
 * What the plan fixes for this suite to read the page: the panel's button carries aria-expanded; what the panel holds is
 * not drawn while it is closed, or is hidden; "Which concepts", "Sort by", "Order" and "Rows" are select elements with a
 * label; a row's name is its one link.
 *
 *   JU1  [AC1, AC7] one GET of graph check-json-schemas a page, 50 concepts each, to the end
 *   JU2  [AC1, AC5] the summary, the choices and the concepts with none stand above the table
 *   JU3  [AC2, AC3] the five columns, and what a row of each kind reads
 *   JU4  [AC4] two JSON Schemas: "1 of 2" and "More than one" beside the name on both rows
 *   JU5  [AC5] a choice shows its rows alone; the counts stay the whole graph's; the count line's words are the panel's
 *              (graph-health-overview #2, AC5)
 *   JU6  [AC6] problems first; 25 rows, Previous and Next; 50 or 100
 *   JU7  [AC6] the panel: closed at first, how many filters are on, the name, firmware or not, sort and order
 *   JU8  [AC6] a heading sorts; the address keeps the view
 *   JU9  [AC6] nothing fits: says so, and clears the filters
 *   JU10 [AC6] a row's name opens the concept's Health Audit tab, or Overview with no superset; the row is no control
 *   JU11 [AC7] while it reads: no count, no row, until every page is in
 *   JU12 [AC7] a read that fails, on the second page too: no count, no row, "Try again"; 401 and 403 go to the gate
 *   JU13 [AC7] it sends GETs alone, and has no button but the table's
 *   JU14       a graph with no JSON Schema, and one with a single row
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no JsonSchemasAudit.jsx.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const TAB = path.join(ROOT, 'ui/src/pages/explorer/JsonSchemasAudit.jsx');
const READ = '/api/tapestry/graph/check-json-schemas';
const HERE = '/explorer/health-audit/json-schemas';
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAME = 'the JSON Schemas of this graph';
const READING = WORDS.X85[3].replace('{name}', NAME);
const FAILED = WORDS.X43.replace('{name}', NAME);

// ── the read's concepts, by hand (ADR Decision 1) ────────────────────────────────────────────────────────────────

const PASS = { outcome: 'passes', cause: null };
const NONE = { schema: 0, tree: 0, type: 0 };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: NONE };
let made = 1000;
const js = (over = {}) => { made += 1; return { tapestryKey: uuid(made), name: `JSON schema ${made}`, tapestryJson: PASS, usable: { ...PASS, problem: null }, propertyTree: { ...PASS, primaryProperties: [uuid(4)] }, propertyTreeMatch: MATCH, fields: { named: 3, held: 3 }, ...over }; };
const concept = (n, name, schemas, over = {}) => ({ tapestryKey: uuid(n), name, key: name, firmware: false, hasSuperset: true, schemas, ...over });
const DIFFERS = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: { ...NONE, schema: 3 } }, fields: { named: 5, held: 2 } };
const NO_SECTION = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'no-section' }, fields: null };
const NO_JSON = { tapestryJson: { outcome: 'fails', cause: 'missing' }, usable: { outcome: 'unchecked', cause: 'blocked', problem: null }, propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'blocked', blockedBy: 'tapestryJson' }, fields: null };

/** Sixty-four JSON Schemas: sixty that match, plain 01 to 60, the first twenty firmware's; four with a problem. */
const pad = (n) => String(n).padStart(2, '0');
const plain = (n) => Array.from({ length: n }, (_, i) => concept(100 + i, `plain ${pad(i + 1)}`, [js()], { firmware: i < 20 }));
const GRAPH = () => [
  ...plain(60), concept(1, 'yak', [js(DIFFERS)]), concept(2, 'zebra', [js(NO_SECTION)], { hasSuperset: false }), concept(3, 'xerus', [js(), js(NO_JSON)]),
  concept(4, 'atom', []), concept(5, 'tapestry value', []),
];

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
const pageOf = (concepts, cursor = null, total = concepts.length) => ({ data: { pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, total, concepts, cursor } });

/** The tab over `concepts`, fifty a page, or over `replies` in turn: { data } | { status }, with `hold` a promise. */
async function open({ concepts = GRAPH(), replies = null, search = '' } = {}) {
  assert(fs.existsSync(TAB), 'ui/src/pages/explorer/JsonSchemasAudit.jsx does not exist yet (ADR graph-health-audit/0001 Decision 5)');
  const p = { calls: [], went: [], statusSeen: [], params: new URLSearchParams(search), version: 0 };
  const listeners = new Set();
  const served = replies || (concepts.length > 50 ? [pageOf(concepts.slice(0, 50), 'c50', concepts.length), pageOf(concepts.slice(50), null, concepts.length)] : [pageOf(concepts)]);
  const fetchFn = async (url, init = {}) => {
    const u = new URL(url, 'https://home.example');
    const reply = served[Math.min(p.calls.length, served.length - 1)];
    p.calls.push({ path: u.pathname, query: Object.fromEntries(u.searchParams), method: init.method || 'GET' });
    if (reply.hold) await reply.hold;
    const status = reply.status || 200;
    const body = status === 200 ? { success: true, data: reply.data } : { success: false, error: 'no', code: 'failed' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => JSON.parse(show(body)), text: async () => show(body) };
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
      const A = ({ to, children, state, replace, end, onClick, ...rest }) => h('a', { ...rest, href: to, onClick: (e) => { if (onClick) onClick(e); if (!(e && e.defaultPrevented)) go(to); } }, children);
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
  p.settle = async () => { await env.settle(); await sleep(3); await env.settle(); await sleep(1); await env.settle(); };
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
const rowsOf = (p) => find(p.env.tree, (x) => x.type === 'tr' && find(x, (y) => y.type === 'td').length > 0);
const cellsOf = (tr) => find(tr, (x) => x.type === 'td' || x.type === 'th').map(said);
const linkIn = (tr) => { const a = find(tr, (x) => x.type === 'a'); assert(a.length === 1, `a row holds one link; got ${a.length}`); return a[0]; };
const names = (p) => rowsOf(p).map((tr) => said(linkIn(tr)));
const rowNamed = (p, name) => rowsOf(p).filter((tr) => said(linkIn(tr)) === name);
const opener = (p) => { const b = buttons(p).filter((x) => /sort and filter/i.test(said(x))); assert(b.length === 1, `one button opens the panel; got ${show(buttons(p).map(said))}`); return b[0]; };
function control(p, label) {
  const inputs = find(p.env.tree, (x) => ['input', 'select'].includes(x.type));
  const labels = find(p.env.tree, (x) => x.type === 'label');
  return inputs.find((i) => labels.some((l) => {
    const own = said({ children: (l.children || []).filter((c) => typeof c === 'string' || !['input', 'select'].includes(c.type)), props: {} });
    return own === label && ((i.props.id && l.props.htmlFor === i.props.id) || find(l, (x) => x === i).length > 0);
  })) || null;
}
const optionsOf = (s) => find(s, (x) => x.type === 'option').map(said);
const EVENT = (over = {}) => ({ defaultPrevented: false, button: 0, target: { closest: () => null }, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...over });
async function press(p, node) { assert(node && typeof node.props.onClick === 'function', 'the control takes a press'); await node.props.onClick(EVENT()); await p.settle(); }
async function set(p, label, value) {
  const c = control(p, label);
  assert(c, `"${label}" stands in the panel with its label`);
  const v = c.type === 'select' ? (() => { const o = find(c, (x) => x.type === 'option').find((x) => said(x) === value); assert(o, `"${label}" offers "${value}"; got ${show(optionsOf(c))}`); return o.props.value === undefined ? value : String(o.props.value); })() : value;
  await c.props.onChange(EVENT({ target: { value: v }, currentTarget: { value: v } }));
  await p.settle();
}
const FILTER = WORDS.X79[0];
const PROBLEMS = ['xerus', 'xerus', 'yak', 'zebra'];
const to = (from, n) => Array.from({ length: n }, (_, i) => `plain ${pad(from + i)}`);

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('JU1 [AC1, AC7]: opening the tab reads graph check-json-schemas from everyone\'s point of view, 50 concepts a page, following the cursor to the end, and nothing else', async () => {
  await withTab({}, async (p) => {
    const q = { pov: 'everyone', limit: '50' };
    const got = p.calls.map((c) => [c.path, c.method, Object.entries(c.query).sort()]);
    const want = [q, { ...q, cursor: 'c50' }].map((x) => [READ, 'GET', Object.entries(x).sort()]);
    assert(same(got, want), `want ${show(want)}; got ${show(got)}`);
  });
});

test('JU2 [AC1, AC5]: under its title the tab reads "61 of 64 JSON Schemas match their property trees.", the choices with their counts, All pressed, and the two concepts with no JSON Schema, all above the table; the placeholder\'s words are gone', async () => {
  await withTab({}, async (p) => {
    const t = page(p);
    const at = [WORDS.HA2[2], '61 of 64 JSON Schemas match their property trees.', 'All 64', '2 concepts have no JSON Schema, so they have no row: atom and tapestry value.', 'Primary property'].map((w) => t.indexOf(w));
    assert(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `in order: ${show(at)}; the page reads ${show(t.slice(0, 600))}`);
    assert(same(choices(p).map((b) => [said(b), b.props['aria-pressed']]), [['All 64', true], ['Match 61', false], ['Differ 1', false], ['No section 1', false], ["Can't be compared 1", false], ['More than one on a concept 2', false]]), show(choices(p).map((b) => [said(b), b.props['aria-pressed']])));
    assert(!t.includes(WORDS.HA1) && !t.includes(WORDS.HA10), 'no placeholder');
  });
});

test('JU3 [AC2, AC3]: the columns are Concept, JSON Schema, Primary property, Property tree and Match; a row that matches, one that differs, one with no section and one with nothing stored read as the design gives them', async () => {
  await withTab({}, async (p) => {
    const heads = find(p.env.tree, (x) => x.type === 'th' && x.props.scope === 'col').map((x) => said({ props: {}, children: find(x, (y) => /explorer-term/.test(String(y.props.className))) }));
    assert(same(heads, ['Concept', 'JSON Schema', 'Primary property', 'Property tree', 'Match']), show(heads));
    const cells = (name, i = 0) => cellsOf(rowNamed(p, name)[i]).slice(1);
    for (const [name, i, want] of [
      ['plain 01', 0, ['Present', 'Present', '3 of 3 fields', 'Match']],
      ['yak', 0, ['Present', 'Present', '2 of 5 fields', 'Differs 3 fields have no property node.']],
      ['zebra', 0, ['Present', 'Present', 'No fields to look for', 'No section It has no section for its own concept.']],
      ['xerus', 1, ['None', 'Present', 'No fields to look for', "Can't be compared The Tapestry LMDB holds no Tapestry JSON for this JSON Schema."]],
    ]) assert(same(cells(name, i), want), `${name}: want ${show(want)}; got ${show(cells(name, i))}`);
  });
});

test('JU4 [AC4]: a concept with two JSON Schemas has two rows, "1 of 2" and "2 of 2", each marked "More than one" beside the name, also the one that matches; no other row is', async () => {
  await withTab({}, async (p) => {
    assert(same(rowNamed(p, 'xerus').map((tr) => cellsOf(tr)[0]), ['xerus 1 of 2 More than one', 'xerus 2 of 2 More than one']), show(rowNamed(p, 'xerus').map((tr) => cellsOf(tr)[0])));
    assert(cellsOf(rowNamed(p, 'xerus')[0])[4] === 'Match', 'the first matches');
    assert(rowsOf(p).filter((tr) => said(tr).includes('More than one')).length === 2, 'and no other row is marked');
  });
});

test('JU5 [AC5]: pressing "Differ 1" shows yak alone, "More than one on a concept 2" the two rows of xerus, "Match 61" the 61 that match, xerus\'s first among them; the summary and every count stay the whole graph\'s', async () => {
  await withTab({}, async (p) => {
    const counts = choices(p).map(said);
    for (const [words, want, total] of [['Differ 1', ['yak'], '1 of 64 JSON Schemas'], ['More than one on a concept 2', ['xerus', 'xerus'], '2 of 64 JSON Schemas'], ['Match 61', ['xerus', ...to(1, 24)], '1 to 25 of 61 that fit the filters, of 64']]) {
      await press(p, button(p, words));
      assert(same(names(p), want), `${words}: want ${show(want)}; got ${show(names(p))}`);
      assert(button(p, words).props['aria-pressed'] === true && same(choices(p).map(said), counts) && page(p).includes('61 of 64 JSON Schemas match'), `${words}: pressed, and the counts stand`);
      assert(page(p).includes(total), `${words}: the total line reads ${show(total)}; got ${show(page(p).slice(-200))}`);
    }
  });
});

test('JU6 [AC6]: the table opens on the problems, by name, then the rest by name, 25 a page, "1 to 25 of 64"; Next shows the next; "Rows" offers 25, 50 and 100, and a new size opens page 1', async () => {
  await withTab({}, async (p) => {
    assert(same(names(p), [...PROBLEMS, ...to(1, 21)]) && page(p).includes('1 to 25 of 64'), show(names(p)));
    await press(p, button(p, WORDS.X71[1]));
    assert(same(names(p), to(22, 25)) && page(p).includes('26 to 50 of 64'), show(names(p)));
    await press(p, opener(p));
    assert(same(optionsOf(control(p, 'Rows')), ['25', '50', '100']), show(optionsOf(control(p, 'Rows'))));
    await set(p, 'Rows', '50');
    assert(same(names(p), [...PROBLEMS, ...to(1, 46)]) && page(p).includes('1 to 50 of 64'), `50 rows from the first; got ${names(p).length}`);
    await set(p, 'Rows', '100');
    assert(names(p).length === 64, `all 64; got ${names(p).length}`);
  });
});

test('JU7 [AC6]: "Sort and filter" opens the panel, closed at first, and "Hide sort and filter" closes it; the name filter, "Which concepts" and a choice each count as a filter, said while the panel is closed too; "Sort by" and "Order" act on every row; "Clear the filters" clears the filters and keeps the sort', async () => {
  await withTab({}, async (p) => {
    assert(said(opener(p)) === 'Sort and filter' && opener(p).props['aria-expanded'] === false, `closed at first; got ${show([said(opener(p)), opener(p).props['aria-expanded']])}`);
    for (const label of [FILTER, 'Which concepts', 'Sort by', 'Order', 'Rows']) assert(!control(p, label), `"${label}" is not drawn while it is closed`);
    assert(!page(p).includes('Clear the filters'), 'nothing to clear');
    await press(p, opener(p));
    assert(said(opener(p)) === 'Hide sort and filter' && opener(p).props['aria-expanded'] === true, 'open');
    assert(same(optionsOf(control(p, 'Which concepts')), ['All concepts', 'Firmware concepts', 'Not firmware']) && same(optionsOf(control(p, 'Sort by')), ['Any problem', 'Concept', 'JSON Schema', 'Primary property', 'Property tree', 'Match']) && same(optionsOf(control(p, 'Order')), ['Problems first', 'Problems last']), 'what each select offers');

    await set(p, 'Which concepts', 'Firmware concepts');
    assert(same(names(p), to(1, 20)) && page(p).includes('1 filter on') && page(p).includes('20 of 64 JSON Schemas'), `firmware's twenty; got ${show([names(p).length, page(p).slice(0, 700)])}`);
    await set(p, 'Which concepts', 'Not firmware');
    assert(same(names(p), [...PROBLEMS, ...to(21, 21)]), `the others; got ${show(names(p))}`);
    await set(p, FILTER, 'PLAIN 3');
    assert(same(names(p), to(30, 10)) && page(p).includes('2 filters on'), `the name, whatever its case; got ${show(names(p))}`);
    await set(p, 'Sort by', 'Concept');
    assert(same(optionsOf(control(p, 'Order')), ['A to Z', 'Z to A']), show(optionsOf(control(p, 'Order'))));
    await set(p, 'Order', 'Z to A');
    assert(same(names(p), to(30, 10).reverse()), show(names(p)));
    await press(p, opener(p));
    assert(!control(p, FILTER) && page(p).includes('2 filters on') && names(p).length === 10, 'closed, the filters stay on and are said');
    await press(p, button(p, 'Clear the filters'));
    assert(names(p)[0] === 'zebra' && page(p).includes('1 to 25 of 64') && !/filters? on/.test(page(p)), `all 64, still Z to A; got ${show(names(p).slice(0, 3))}`);
  });
});

test('JU8 [AC6]: a heading sorts by its column, and turns round when pressed again; the whole view stands in the address, so opening that address again shows the same rows, with the panel closed', async () => {
  let address = '';
  let rows = [];
  await withTab({}, async (p) => {
    const sort = (term) => { const th = find(p.env.tree, (x) => x.type === 'th' && x.props.scope === 'col').find((x) => said(x).startsWith(term)); return { th, b: find(th, (x) => x.type === 'button')[0] }; };
    assert(find(p.env.tree, (x) => x.type === 'th' && x.props['aria-sort']).length === 0, 'no column is the sorted one while any problem comes first');
    await press(p, sort('Concept').b);
    assert(sort('Concept').th.props['aria-sort'] === 'ascending' && names(p)[0] === 'plain 01', show(names(p).slice(0, 2)));
    await press(p, sort('Concept').b);
    assert(sort('Concept').th.props['aria-sort'] === 'descending' && names(p)[0] === 'zebra', show(names(p).slice(0, 2)));
    await press(p, sort('Match').b);
    assert(same(names(p).slice(0, 4), ['zebra', 'xerus', 'yak', 'plain 01']), `worst first; got ${show(names(p).slice(0, 4))}`);
    await press(p, opener(p));
    await set(p, 'Which concepts', 'Not firmware');
    await set(p, 'Rows', '50');
    await press(p, button(p, 'Match 61'));
    address = p.params.toString();
    rows = names(p);
  });
  await withTab({ search: address }, async (p) => {
    assert(rows.length === 41 && same(names(p), rows), `?${address} opens the same ${rows.length} rows; got ${names(p).length}`);
    assert(opener(p).props['aria-expanded'] === false && page(p).includes('2 filters on'), 'the panel closed, and the filters said');
  });
});

test('JU9 [AC6]: when no row fits, the table says "No JSON Schema fits these filters.", the summary, the choices and the panel stay, and the "Clear the filters" beside it brings every row back', async () => {
  await withTab({}, async (p) => {
    await press(p, opener(p));
    await press(p, button(p, 'Differ 1'));
    await set(p, FILTER, 'plain');
    assert(rowsOf(p).length === 0 && page(p).includes('No JSON Schema fits these filters.') && choices(p).length === 6 && control(p, FILTER), `got ${show(page(p).slice(0, 700))}`);
    await press(p, button(p, 'Clear the filters'));
    assert(names(p).length === 25 && page(p).includes('1 to 25 of 64') && control(p, FILTER).props.value === '', 'every row again, and an empty box');
  });
});

test('JU10 [AC6]: a row opens its concept by its name: the one link in it goes to that concept\'s Health Audit tab, or to its Overview where it has no superset, and pressing it opens that page once; the row itself is no control, as in every table of the Explorer (design guide, row 28 and B4)', async () => {
  await withTab({}, async (p) => {
    const at = (href) => String(href).split('?')[0];
    for (const [name, want] of [['yak', `/explorer/concept/${uuid(1)}/health-audit`], ['zebra', `/explorer/concept/${uuid(2)}`]]) {
      const [tr] = rowNamed(p, name);
      assert(at(linkIn(tr).props.href) === want, `${name} links to ${want}; got ${linkIn(tr).props.href}`);
      p.went.length = 0;
      await press(p, linkIn(tr));
      assert(same(p.went.map(at), [want]), `a press on ${name} opens ${want}, once; got ${show(p.went)}`);
      assert(tr.props.onClick === undefined, 'the row takes no press');
    }
    assert(p.params.toString() === '', 'and the view is as it was');
  });
});

test('JU11 [AC7]: until every page is in, the tab reads "Reading the JSON Schemas of this graph…" with no count, no choice and no row, also once the first page has come', async () => {
  let first;
  let second;
  const c = GRAPH();
  await withTab({ replies: [{ ...pageOf(c.slice(0, 50), 'c50', c.length), hold: new Promise((r) => { first = r; }) }, { ...pageOf(c.slice(50), null, c.length), hold: new Promise((r) => { second = r; }) }] }, async (p) => {
    const reading = (label) => {
      // The caption waits a moment in some of the Explorer's tables, so it is only asked for after that.
      assert(rowsOf(p).length === 0 && choices(p).length === 0 && !/\d+ of \d+/.test(page(p)) && !page(p).includes('Match'), `${label}: no count, no choice, no row; got ${show(page(p).slice(0, 300))}`);
    };
    reading('at first');
    await sleep(450);
    await p.settle();
    assert(page(p).includes(READING), `it reads ${show(READING)}; got ${show(page(p).slice(0, 300))}`);
    first();
    await p.settle();
    assert(p.calls.length === 2, 'the second page is asked for');
    reading('after the first page');
    second();
    await p.settle();
    assert(page(p).includes('61 of 64 JSON Schemas match') && names(p).length === 25 && !page(p).includes(READING), 'then everything');
  });
});

test('JU12 [AC7]: when a page fails, the first or the second, the tab says "The Explorer could not read the JSON Schemas of this graph.", with no count and no row, and "Try again" reads from the first page; a 401 and a 403 go to the gate', async () => {
  const c = GRAPH();
  const good = [pageOf(c.slice(0, 50), 'c50', c.length), pageOf(c.slice(50), null, c.length)];
  for (const [label, replies] of [['the first', [{ status: 500 }, ...good]], ['the second', [good[0], { status: 500 }, ...good]], ['an answer with no concepts in it', [{ data: {} }, ...good]]]) {
    await withTab({ replies }, async (p) => {
      assert(page(p).includes(FAILED) && rowsOf(p).length === 0 && choices(p).length === 0 && !/\d+ of \d+/.test(page(p)), `${label}: ${show(FAILED)} and no count; got ${show(page(p).slice(0, 300))}`);
      await press(p, button(p, WORDS.X33));
      assert(names(p).length === 25 && p.calls.length === replies.length && !p.calls[replies.length - 2].query.cursor, `${label}: "Try again" reads it all; got ${show(p.calls.map((x) => x.query))}`);
    });
  }
  for (const status of [401, 403]) await withTab({ replies: [{ status }] }, async (p) => { assert(same(p.statusSeen, [status]) && rowsOf(p).length === 0, `${status} goes to the gate; got ${show(p.statusSeen)}`); });
});

test('JU13 [AC7]: with every kind of problem on the page and the panel open, its buttons are the choices, the panel\'s, the headings\' and the pager\'s alone, and every request it has sent is a GET', async () => {
  await withTab({}, async (p) => {
    await press(p, opener(p));
    const sorts = find(p.env.tree, (x) => x.type === 'th').flatMap((x) => find(x, (y) => y.type === 'button'));
    const rest = buttons(p).filter((b) => !choices(p).includes(b) && !sorts.includes(b)).map(said).sort();
    assert(sorts.length === 5 && same(rest, ['Hide sort and filter', ...WORDS.X71].sort()), show(rest));
    assert(p.calls.length === 2 && p.calls.every((x) => x.method === 'GET'), show(p.calls));
  });
});

test('JU14: a graph whose concepts have no JSON Schema names them and shows no row; a graph with one row reads "1 JSON Schema"', async () => {
  await withTab({ concepts: [concept(4, 'atom', [])] }, async (p) => {
    assert(page(p).includes('1 concept has no JSON Schema, so it has no row: atom.') && rowsOf(p).length === 0, show(page(p).slice(0, 400)));
    assert(!page(p).includes('fits these filters'), 'and no filter is blamed');
  });
  await withTab({ concepts: [concept(1, 'dog', [js()])] }, async (p) => {
    const foot = find(p.env.tree, (x) => /explorer-total/.test(String(x.props.className))).map(said);
    assert(same(foot, ['1 JSON Schema']) && names(p).length === 1, show(foot));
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
  console.log(`\ngraph-health-audit: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
