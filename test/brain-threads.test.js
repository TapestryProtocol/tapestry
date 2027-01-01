'use strict';
/**
 * brain-home #8: threads beside the concepts list and Home's "Added lately".
 *
 * Story: engineering-team/stories/brain-home/8-threads-in-the-concepts-list-and-on-home.md
 *
 * Stack-free. The rules and the drawing are pure (src/lib/threads.js). The layer that puts a drawing on the page runs
 * through test/helpers/jsxRender.js with a stand-in document. No browser opens here.
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const lib = () => require('../src/lib/threads.js');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);

const BARS = '1';
const FINE = '2';
const rowsOf = (n, width = 600) => Array.from({ length: n }, (_, i) => ({ top: i * 49, bottom: i * 49 + 44, left: 0, width }));

/** The drawing as a list of marks, in the order they are painted: { cls, d, width }. */
const marks = (svg) => [...svg.matchAll(/<path class="([^"]*)"(?: stroke-width="([^"]*)")? d="([^"]*)"\/>/g)].map((m) => ({ cls: m[1], width: Number(m[2] || 0), d: m[3] }));
/** The points a path goes through, its curve's own ones too, since a curve stays inside them. */
const points = (d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const spans = (d) => { const y = [...points(d).map((p) => p[1]), ...[...d.matchAll(/V(-?[\d.]+)/g)].map((m) => Number(m[1]))]; return [Math.min(...y), Math.max(...y)]; };

// ── Which rows a thread passes over ───────────────────────────────────────────────────────────────────────────────

test('TH1: in the concepts list the first thread passes over the concept word and what sits under it, the second over what is outside it, and neither over a concept with no superset', () => {
  const got = lib().conceptThreads(['word', 'outside', 'no-superset', 'word']);
  same(got, { over: [[0], [1], [], [0]], threads: [true, true] }, 'the rows');
  same(lib().conceptThreads(['all', 'word', 'outside', 'no-superset']).over, [[0, 1], [0], [1], []], "the choices are the key: each has the threads of the rows it holds");
});

test('TH2: while the page does not know where one row belongs it draws no thread, since a thread behind a row says it does not belong', () => {
  same(lib().conceptThreads(['word', null, 'outside']), { over: [[], [], []], threads: [false, false] }, 'one row unread');
  same(lib().conceptThreads([]), { over: [], threads: [true, true] }, 'no rows');
});

test('TH3: the page and the list agree: each reading the placement read can give has the threads of its own choice', () => {
  const { choiceOf } = require('../src/lib/explorerConcepts.js');
  const over = (reading) => lib().conceptThreads([choiceOf({ placement: { reading } })]).over[0];
  same(['is-word', 'reaches-word', 'outside', 'under-none', 'no-superset'].map(over), [[0], [0], [1], [1], []], 'readings');
  same(lib().conceptThreads([choiceOf({ placement: null })]).threads, [false, false], 'a row whose placement is not in');
});

const row = (yours) => ({ yours });
const ME = 'aa'.repeat(32);
const OTHER = 'bb'.repeat(32);

test('TH4: on Home the first thread passes over what you added and the second over what another key added, so every row has exactly one', () => {
  same(lib().threadsByYouOrAnother([row(true), row(false), row(false)]), { over: [[0], [1], [1]], threads: [true, true] }, 'rows');
});

/** Home on a brain that is set up, its reads answered, and the props it gives the layer. */
async function homeGives(entries) {
  const { WORDS } = require('../src/lib/brainHomeWords.js');
  const nodes = entries.map((e) => ({ tapestryKey: e.id, exists: true, name: `thing ${e.id}` }));
  const answers = { '/api/tapestry/graph/history?limit=50': { entries: entries.map(({ id, pubkey }) => ({ id, at: '2026-12-29T00:00:00Z', by: { role: 'x', pubkey }, changes: [{ change: 'element-created', node: id }] })) }, '/api/tapestry/graph/lookup-nodes': { nodes }, '/api/tapestry/lifecycle/list-wefts': { on: true, wefts: [{ own: true, nodes: 3 }] } };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: async (url) => { const data = answers[url] || answers[url.split('?')[0]]; return { ok: !!data, status: data ? 200 : 404, json: async () => ({ success: !!data, data }) }; } });
  const setupData = { on: true, graph: 'ready', firmware: { configured: true, installed: true }, foundation: { configured: true, installed: true }, packs: [], job: null };
  let given = null;
  try {
    const env = jsxEnv({ stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ children }) => h('a', null, children), useNavigate: () => () => {} },
      'context/AuthContext': { __esModule: true, useAuth: () => ({ user: { pubkey: ME, classification: 'owner' }, loading: false }) },
      'context/BrainModeContext': { __esModule: true, useBrainMode: () => ({ setupData, setupError: null, refreshSetup: async () => ({ data: setupData }) }) },
      'components/BrainTopBar': { __esModule: true, default: () => null },
      'skins/Loom': { __esModule: true, default: (props) => { given = props; return null; } },
    }) });
    await env.mount(env.h(env.load(UI('pages/brain-home/BrainHome.jsx')).default, null));
    for (let i = 0; i < 5; i += 1) { await new Promise((r) => setTimeout(r, 2)); await env.settle(); }
    const says = all(env.tree, (n) => /\bbrain-lately-item\b/.test(n.props.className || '')).map((n) => text(n));
    return { given, yours: says.map((t) => t.includes(WORDS.inUse.byYou)), errors: env.errors };
  } finally { if (had) Object.defineProperty(globalThis, 'fetch', had); else delete globalThis.fetch; }
}

test('TH5: Home gives the layer the threads of the rows it shows, and each row says the same in words', async () => {
  const { given, yours, errors } = await homeGives([{ id: '1', pubkey: ME }, { id: '2', pubkey: OTHER }, { id: '3', pubkey: null }]);
  assert(errors.length === 0, `rendering raised ${errors.map((e) => e.message).join('; ')}`);
  same(yours, [true, false, false], 'the rows that say "by you"');
  same(given && [given.rows, given.over, given.threads], ['.brain-lately-item', [[0], [1], [1]], [true, true]], 'what the layer is given');
});

test('TH6: Home\'s rows carry whose they are beside the words that say it', () => {
  const { recentAddedFromHistory } = require('../src/lib/brainHome.js');
  const { WORDS } = require('../src/lib/brainHomeWords.js');
  const entry = (id, pubkey) => ({ id, at: '2026-12-29T00:00:00Z', by: { role: 'x', pubkey }, changes: [{ change: 'element-created', node: id }] });
  const got = recentAddedFromHistory([entry('1', ME.toUpperCase()), entry('2', OTHER.toUpperCase()), entry('3', null)], ['1', '2', '3'].map((k) => ({ tapestryKey: k, exists: true, name: k })), { viewerPubkey: ME, words: WORDS.inUse });
  same(got.map((r) => r.yours), [true, false, false], 'whose');
  assert(got.every((r) => r.yours === (r.who === WORDS.inUse.byYou)), `a row is yours where its words say so; got ${show(got.map((r) => r.who))}`);
});

// ── The drawing ───────────────────────────────────────────────────────────────────────────────────────────────────

test('TH7: skin 1 paints the threads, then the bars, then the pieces that pass over, so a thread is behind every bar it does not belong to', () => {
  for (const [count, over] of [[1, [[0]]], [3, [[0], [1], []]], [2, [[0, 1], [0]]], [200, Array.from({ length: 200 }, (_, i) => [[0], [1], []][i % 3])]]) {
    const rows = rowsOf(count);
    const m = marks(lib().drawing(BARS, { rows, over, threads: [true, true], slant: 11 }));
    same(m.slice(0, 2).map((x) => x.cls), ['t1', 't2'], 'both threads run first, behind');
    same(m.slice(2, 2 + count).map((x) => x.cls), rows.map(() => 'slab white'), 'then a bar a row');
    const front = m.slice(2 + count).filter((x) => /^t\d on-/.test(x.cls)).map((x) => [Number(x.cls[1]) - 1, ...spans(x.d)]);
    const covered = rows.map((r) => front.filter(([, a, b]) => a <= r.top && b >= r.bottom).map(([k]) => k));
    same(covered, over, `${count} rows: the threads that pass over each`);
    same(front.length, over.flat().length, 'and no other piece');
  }
});

test('TH8: a chosen bar and one that cannot be used say so, and the thread over them with them', () => {
  const m = marks(lib().drawing(BARS, { rows: rowsOf(3), over: [[0], [0], []], threads: [true, true], tone: ['black', 'white', 'off'], slant: 11 }));
  same(m.filter((x) => /slab/.test(x.cls)).map((x) => x.cls), ['slab black', 'slab white', 'slab off'], 'bars');
  same(m.filter((x) => /on-/.test(x.cls)).map((x) => x.cls), ['t1 on-black', 't1 on-white'], 'threads');
});

test('TH9: skin 2 draws no bar: a thread is violet beside the rows that belong and pale down the whole list, and one with no row here is left out', () => {
  const over = [[0], [0], [], [0]];
  const m = marks(lib().drawing(FINE, { rows: rowsOf(4), over, threads: [true, true] }));
  same(m.map((x) => x.cls), ['t0', 't1'], 'the second thread has no row, so it is not drawn');
  same((m[1].d.match(/M/g) || []).length, 2, 'one violet line for each run of rows');
  same(spans(m[0].d), [0, 3 * 49 + 44], 'the pale line runs from the first row to the last');
  same(lib().drawing(FINE, { rows: rowsOf(2), over: [[], []], threads: [true, true] }), '', 'no row belongs, nothing is drawn');
});

const NARROW = '@media (max-width: 860px)';
/** What a sheet declares for one property of one selector, outside any query or in the narrow one. */
const declared = (file, selector, prop, context = '') => parseCss(read(file)).filter((r) => r.selector === selector && (r.context || '') === context).flatMap((r) => r.decls).filter(([p]) => p === prop).map(([, v]) => parseFloat(v)).pop();
const LOOKS = [
  { skin: BARS, sheet: 'ui/src/skins/kilim.css' },
  { skin: FINE, sheet: 'ui/src/skins/linen.css' },
];
/** The lanes a list can have in a look: the look's own, and Home's where it has another. */
function lanesOf({ skin, sheet }) {
  const large = declared(sheet, `[data-skin="${skin}"]`, '--tp-lane');
  const small = declared(sheet, `[data-skin="${skin}"]`, '--tp-lane', NARROW);
  return { large, small, home: declared(sheet, `[data-skin="${skin}"] .brain-lately-woven`, '--tp-lane', NARROW) || small };
}

test('TH10: no thread comes further into a row than the lane its text starts after, in either look, at each lane', () => {
  for (const look of LOOKS) {
    const lanes = lanesOf(look);
    for (const [where, lane] of Object.entries(lanes)) {
      const m = marks(lib().drawing(look.skin, { rows: rowsOf(7), over: rowsOf(7).map(() => [0, 1]), threads: [true, true], small: where !== 'large', lane })).filter((x) => !/slab/.test(x.cls));
      const right = Math.max(...m.flatMap((x) => points(x.d).map((p) => p[0] + (x.width || 2.25) / 2)));
      assert(lane - right >= 6, `skin ${look.skin}, ${where}: a thread reaches ${right} px and the lane is ${lane}`);
    }
  }
});

test('TH11: the key draws each choice at its own place, with both threads: over it where it holds the rows, behind or pale where it does not', () => {
  const rows = [{ top: 0, bottom: 40, left: 0, width: 90 }, { top: 0, bottom: 40, left: 98, width: 200 }, { top: 48, bottom: 88, left: 0, width: 150 }];
  const over = [[0, 1], [0], []];
  for (const skin of [BARS, FINE]) {
    const svg = lib().drawing(skin, { rows, over, threads: [true, true], slant: 11, key: true });
    same([...svg.matchAll(/translate\((\S+) 0\)/g)].map((m) => Number(m[1])), [0, 98, 0], `skin ${skin}: places`);
    const groups = svg.split('<g ').slice(1).map(marks);
    same(groups.map((g) => g.filter((x) => (skin === BARS ? /on-/ : /^t[12]$/).test(x.cls)).map((x) => Number(x.cls[1]) - 1)), over, `skin ${skin}: over`);
    if (skin === FINE) same(groups.map((g) => g.filter((x) => x.cls === 't0').length), [2, 2, 2], 'pale threads');
  }
});

test('TH12: no skin, no rows, or rows and facts that do not match: nothing is drawn', () => {
  const two = { over: [[0], []], threads: [true, true] };
  same(lib().drawing(null, { rows: rowsOf(2), ...two }), '', 'no skin');
  same(lib().drawing(BARS, { rows: [], over: [], threads: [true, true] }), '', 'no rows');
  same(lib().drawing(BARS, { rows: rowsOf(3), ...two }), '', 'a row too many');
  const bare = marks(lib().drawing(BARS, { rows: rowsOf(2), over: [[], []], threads: [false, false] }));
  same(bare.map((x) => x.cls), ['slab white', 'slab white'], 'where no thread is known the bars still stand');
});

test('TH17: a thread over two rows that follow each other has no seam between them: each piece begins half a pixel before the line between its rows and ends half a pixel after it', () => {
  const rows = rowsOf(3).map((r) => ({ ...r, top: r.top + 0.3, bottom: r.bottom + 0.3 }));
  const over = marks(lib().drawing(BARS, { rows, over: [[0], [0], [0]], threads: [true, false], slant: 11 })).filter((x) => /on-/.test(x.cls)).map((x) => spans(x.d));
  for (const i of [0, 1]) {
    const line = (rows[i].bottom + rows[i + 1].top) / 2;
    assert(over[i][1] >= line + 0.5 - 0.01 && over[i + 1][0] <= line - 0.5 + 0.01, `the line at ${line}; the pieces end at ${over[i][1]} and begin at ${over[i + 1][0]}`);
  }
});

test('TH18: in a narrow window each list has the lane the launch page gives a name of its size, and the threads narrow with the lane', () => {
  const PAGE = 'deploy/launcher/public/page.css';
  const names = { [BARS]: { home: 16, small: 18 }, [FINE]: { home: 15.5, small: 15.5 } }; // the size of a name on Home, and in the concepts list
  for (const look of LOOKS) {
    const lanes = lanesOf(look);
    const lane = parseCss(read(PAGE)).filter((r) => r.selector === `[data-skin="${look.skin}"]` && /max-width:\s*860px/.test(r.context || '')).flatMap((r) => r.decls).filter(([p]) => p === '--tp-lane').map(([, v]) => parseFloat(v))[0];
    const name = parseCss(read(PAGE)).filter((r) => r.selector.includes(`[data-skin="${look.skin}"] .brains .brain-name`) && /max-width:\s*699px/.test(r.context || '')).flatMap((r) => r.decls).filter(([p]) => p === 'font-size').map(([, v]) => parseFloat(v))[0];
    assert(lane > 0 && name > 0, `the launch page's lane and name were read; got ${lane} and ${name}`);
    for (const [where, size] of Object.entries(names[look.skin])) assert(Math.abs(lanes[where] - (size * lane) / name) <= 0.5, `skin ${look.skin}, ${where}: a ${size} px name wants ${(size * lane) / name}, and the lane is ${lanes[where]}`);
    const at = (l) => marks(lib().drawing(look.skin, { rows: rowsOf(1), over: [[1]], threads: [true, true], small: true, lane: l })).filter((x) => /^t2/.test(x.cls)).map((x) => points(x.d)[0][0])[0];
    assert(Math.abs(at(lane / 2) / at(lane) - 0.5) < 0.01, `skin ${look.skin}: half the lane, half the way in; got ${at(lane / 2)} and ${at(lane)}`);
  }
});

// ── The layer on the page ─────────────────────────────────────────────────────────────────────────────────────────

/** Mounts Loom beside `count` rows on a stand-in page in `skin`, and gives the drawing and the ways the page can change. */
async function onPage({ skin = BARS, count = 2 } = {}, fn) {
  const keep = ['window', 'document', 'getComputedStyle', 'ResizeObserver', 'MutationObserver'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const page = { skin, count, height: 44, lane: 62, watched: new Set(), told: [], open: 0 };
  const els = Array.from({ length: 300 }, (_, i) => ({ i, getBoundingClientRect: () => ({ top: 100 + i * (page.height + 5), bottom: 100 + i * (page.height + 5) + page.height, left: 20, width: 500 }) }));
  const svg = { innerHTML: '', parentElement: { querySelectorAll: () => els.slice(0, page.count) }, getBoundingClientRect: () => ({ top: 100, left: 20 }) };
  put('window', { matchMedia: () => ({ matches: false }) });
  put('document', { documentElement: { getAttribute: (k) => (k === 'data-skin' ? page.skin : null), setAttribute() {}, removeAttribute() {} } });
  put('getComputedStyle', () => ({ getPropertyValue: (k) => ({ '--tp-slant': '11px', '--tp-lane': `${page.lane}px`, '--tp-narrow': page.narrow }[k] || '') }));
  put('ResizeObserver', class { constructor(cb) { page.resized = cb; } observe(e) { page.watched.add(e); } unobserve(e) { page.watched.delete(e); } disconnect() { page.watched.clear(); } });
  put('MutationObserver', class { constructor(cb) { this.cb = cb; } observe(_, o) { page.open += 1; page.told.push([this.cb, o]); } disconnect() { page.open -= 1; } });
  try {
    const env = jsxEnv({ onCommit: (tree) => all(tree, (n) => n.type === 'svg').forEach((n) => { n.props.ref.current = svg; }) });
    const Loom = env.load(UI('skins/Loom.jsx')).default;
    let set;
    const App = () => { const [props, setProps] = env.React.useState({ over: Array.from({ length: count }, () => [0]), threads: [true, true] }); set = setProps; return props && env.h(Loom, { rows: 'li', ...props }); };
    await env.mount(env.h(App, {}));
    const say = async (props) => { set(props); await env.settle(); };
    await fn({ page, svg, env, say });
    assert(env.errors.length === 0, `rendering raised ${env.errors.map((e) => e.message).join('; ')}`);
  } finally { for (const [k, d] of keep) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } }
}
const bars = (svg) => marks(svg.innerHTML).filter((x) => /slab/.test(x.cls)).length;

test('TH19: the sheets say where a list is drawn narrow, in the same places as they narrow its lane: a narrow window, and an Explorer page in one column', async () => {
  for (const { skin, sheet } of LOOKS) {
    const says = parseCss(read(sheet)).filter((r) => r.decls.some(([p]) => p === '--tp-narrow')).map((r) => [r.context || '', r.selector, r.decls.filter(([p]) => /^--tp-(lane|narrow)$/.test(p))]);
    const small = `${lanesOf({ skin, sheet }).small}px`;
    const want = [['--tp-lane', small], ['--tp-narrow', '1']];
    same(says, [[NARROW, `[data-skin="${skin}"]`, want], ['', `[data-skin="${skin}"] .explorer .explorer-columns-one`, want]], `skin ${skin}`);
  }
  await onPage({}, async ({ page, svg, say }) => {
    const over = [[1], [1]]; const threads = [true, true];
    const want = (small) => lib().drawing(BARS, { rows: [0, 1].map((i) => ({ top: i * 49, bottom: i * 49 + 44, left: 0, width: 500 })), over, threads, slant: 11, lane: 50, small });
    page.lane = 50; await say({ over, threads });
    same(svg.innerHTML === want(false), true, 'wide');
    page.narrow = '1'; await say({ over, threads: [...threads] });
    same([svg.innerHTML === want(true), want(true) === want(false)], [true, false], 'narrow');
  });
});

test('TH13: the drawing is hidden from a screen reader and takes no pointer and no room', async () => {
  await onPage({}, async ({ env }) => {
    const [svg] = all(env.tree, (n) => n.type === 'svg');
    assert(svg.props['aria-hidden'] === 'true' && svg.props.focusable === 'false', show(svg.props));
    assert(svg.props.style.position === 'absolute' && svg.props.style.pointerEvents === 'none', show(svg.props.style));
  });
});

test('TH14: it is drawn again when the rows, what they say, their size or the look change, and nothing is left of the last drawing', async () => {
  await onPage({ count: 2 }, async ({ page, svg, say }) => {
    same(bars(svg), 2, 'two rows'); same(page.watched.size, 3, 'the rows and their box are watched');
    page.count = 5;
    await say({ over: Array.from({ length: 5 }, () => [1]), threads: [true, true] });
    same(bars(svg), 5, 'five rows'); same(page.watched.size, 6, 'each of them watched');
    assert(!/t1 on-/.test(svg.innerHTML), 'no piece of the first thread is left');
    const before = svg.innerHTML; page.height = 88; page.resized();
    assert(svg.innerHTML !== before && bars(svg) === 5, 'a row that grew');
    const wide = svg.innerHTML; page.lane = 31; page.resized();
    assert(svg.innerHTML !== wide, 'a lane that narrowed');
    const [tell, how] = page.told[0];
    assert(how.attributes && show(how.attributeFilter) === show(['data-skin']), `the look's own attribute is watched; got ${show(how)}`);
    page.skin = FINE; tell();
    assert(bars(svg) === 0 && /class="t2"/.test(svg.innerHTML), 'the other look has no bars');
    page.skin = null; tell();
    same(svg.innerHTML, '', 'and no look has no drawing');
    page.skin = BARS; tell(); page.count = 1; await say({ over: [[0]], threads: [true, true] });
    same([bars(svg), page.watched.size], [1, 2], 'one row, and rows that left are not watched');
    await say(null);
    same([page.watched.size, page.open], [0, 0], 'a list that goes stops watching');
  });
});

test('TH15: only the lists named here ask for threads, each by one of its two rules, only a graph\'s three pictures draw the one along their own lines, and nothing else on an Explorer page has a layer', () => {
  const files = fs.readdirSync(UI('pages/explorer')).filter((f) => /\.jsx$/.test(f) && /<ExplorerTable\b/.test(read(`ui/src/pages/explorer/${f}`)));
  assert(files.length > 5, `the tables were found; got ${files.length}`);
  const asks = (prop) => files.filter((f) => new RegExp(`\\s${prop}=`).test(read(`ui/src/pages/explorer/${f}`)));
  same(asks('threads'), ['ConceptsTable.jsx', 'TapestryConceptsTable.jsx'], 'whose choices are the key');
  same(asks('rowThreads'), ['ElementsTable.jsx', 'JsonSchemasAudit.jsx', 'NodeReduction.jsx', 'NodeStatus.jsx', 'NodesTable.jsx', 'PropertiesTable.jsx', 'RelationshipsTable.jsx', 'SetsTable.jsx', 'TapestryNodesTable.jsx', 'WordPartBlock.jsx'], 'whose rows say it in words');
  const whole = fs.readdirSync(UI('pages/explorer')).filter((f) => /\.jsx$/.test(f) && /<Loom\b/.test(read(`ui/src/pages/explorer/${f}`))).sort();
  same(whole, ['ConceptHealthAudit.jsx', 'CoreNodesTable.jsx', 'ExplorerTable.jsx', 'HealthAuditOverview.jsx', 'NodeReduction.jsx', 'NodeStatus.jsx', 'NonWordPage.jsx', 'PreviewBars.jsx', 'ValidationNodes.jsx', 'WordPartBlock.jsx', 'WordRelationships.jsx'], 'who draws the layer');
  // The thread to the chosen node (ADR tapestry-explorer-finish/0018): the three drawings that take one, and the three that
  // say which lines it runs along. A concept's and a word's "Graphical View" use the third drawing and give it none.
  const named = (re) => fs.readdirSync(UI('pages')).flatMap((d) => (fs.statSync(UI(`pages/${d}`)).isDirectory() ? fs.readdirSync(UI(`pages/${d}`)).map((f) => `${d}/${f}`) : [d])).filter((f) => /\.jsx$/.test(f) && re.test(read(`ui/src/pages/${f}`))).sort();
  same(named(/<PictureThread\b/), ['explorer/ConceptGraphCanvas.jsx', 'explorer/HeadersCanvas.jsx', 'explorer/PictureCanvas.jsx'], 'who draws the thread of a picture');
  same(named(/\bwayTo\(/), ['explorer/GraphPicture.jsx', 'explorer/HeadersPicture.jsx', 'explorer/WholePicture.jsx'], 'who says the way');
  same(named(/\bthreadType=/), ['explorer/GraphGraphical.jsx'], 'which whole picture has one');
});

// ── The sheets ────────────────────────────────────────────────────────────────────────────────────────────────────

test('TH16: neither sheet moves a drawing, both paint each class the drawing uses, and a window with its own forced colours has none', () => {
  for (const [skin, file] of [[BARS, 'ui/src/skins/kilim.css'], [FINE, 'ui/src/skins/linen.css']]) {
    const own = parseCss(read(file)).filter((r) => r.selector.includes('.skin-loom'));
    assert(own.length > 3, `${file} paints the drawing`);
    assert(own.every((r) => r.decls.every(([p]) => !/animation|transition/.test(p))), 'nothing moves');
    const used = new Set(marks(lib().drawing(skin, { rows: rowsOf(3), over: [[0], [1], [0, 1]], threads: [true, true], tone: ['white', 'black', 'off'] })).flatMap((m) => m.cls.split(' ')));
    const painted = own.map((r) => r.selector).join(' ');
    const bare = [...used].filter((c) => !['on-white', 'on-off'].includes(c) && !painted.includes(`.${c}`));
    assert(bare.length === 0, `${file} says nothing of ${show(bare)}`);
    assert(own.some((r) => /forced-colors: active/.test(r.context || '') && r.decls.some(([p, v]) => p === 'display' && v === 'none')), `${file}: forced colours`);
  }
});

async function run() {
  console.log('\nbrain-home #8: threads beside the concepts list and on Home');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\nbrain-threads: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
