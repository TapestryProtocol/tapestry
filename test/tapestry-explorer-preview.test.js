'use strict';
/**
 * tapestry-explorer-finish #19 and #20 (ADRs tapestry-explorer-finish/0011 and 0012): the preview stays in view, and what
 * it holds.
 *
 * Stack-free. The whole Explorer is rendered at a width of window as the tapestry suite renders it. What only a browser can
 * say (that the pressed row stays on its line, that a panel longer than the window scrolls) is in the test plans.
 *
 *   PV1  [19 AC1]  how high a docked preview can be, and where it stops
 *   PV2  [19 AC1]  the docked panel follows the page: its place is taken again as the page scrolls and as the bar grows
 *   PV3  [19 AC1, AC5]  the card over the page follows it too, and the sheet is left alone
 *   PV4  [19 AC2]  every page with a left column stands as it stood when a preview opens and closes
 *   PV5  [19 AC3]  the pressed row, and what a reader sees, are put back where they were
 *   PV6  [19 AC4]  a list of concepts with too little room beside a preview leaves out "Sits under", and no other column
 *   PV16 [19 AC6]  closing gives focus back, and Escape closes only from inside
 *   PV7  [20 AC1]  a concept's preview from top to bottom
 *   PV8  [20 AC2]  the bars of every reading of where a concept sits, and which thread passes over them
 *   PV9  [20 AC2]  a word's bars, only where the page holds its one concept, with no thread and no read added
 *   PV10 [20 AC3]  the figures and the line under each
 *   PV11 [20 AC4]  every other kind: what it said, in the order it said it, with no bars
 *   PV12 [20 AC5]  the tabs, the wide form, reading and failure
 *   PV13 [20 AC1]  the same inside docked, floating and as a sheet
 *   PV14 [20 AC6]  what both looks say of the block, and the ring of its tabs
 *   PV15 [20 AC7]  a count or a place that isn't in is no 0: it waits as its cell in the list does, and comes in by itself
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WORDS, fill } = require('../src/lib/explorerWords.js');
const panels = require('../src/lib/explorerPanels.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const EX = (f) => path.join(ROOT, 'ui/src/pages/explorer', f);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const settle = async (app) => { await new Promise((r) => setTimeout(r, 15)); await app.env.settle(); };

const k = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DOG = k(10); const MAMMAL = k(11); const WORD = k(2); const BARE = k(12); const ROVER = k(20);
const POV = { name: 'everyone' };
const ok = (data) => jsonResp(200, { success: true, data });
const ref = (key, name) => ({ tapestryKey: key, name });
const conceptRow = (over = {}) => ({
  tapestryKey: DOG, name: 'dog', names: { singular: 'dog', plural: 'dogs' }, description: 'A domesticated canine.', hasSuperset: true, own: true, firmware: false, nameKeyed: false, authorAs: 'assistant',
  counts: { elements: 1234567, sets: 2, properties: 1, leftOut: 0 }, placement: { reading: 'reaches-word', chain: [ref(MAMMAL, 'mammal'), ref(WORD, 'word')], steps: [] }, ...over,
});
const ROWS = [conceptRow(), conceptRow({ tapestryKey: BARE, name: 'orphan', hasSuperset: false, placement: { reading: 'no-superset', chain: [], steps: [] } })];
const wordRow = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });
/** A stand-in graph: `over(op, query)` answers first. Each read is kept in `sent`. */
const graph = (over = () => null, sent = []) => (s) => {
  if (!s.includes('/graph/')) return null;
  const u = new URL(s, 'https://x.example'); const q = u.searchParams; const op = u.pathname.split('/').pop();
  sent.push(`${op}?${q}`);
  const given = over(op, q);
  if (given) return given;
  switch (op) {
    case 'list-concepts': return ok({ pov: POV, concepts: q.get('concept') ? ROWS.filter((r) => r.tapestryKey === q.get('concept')) : ROWS, total: ROWS.length, cursor: null, word: WORD });
    case 'list-nodes': return ok({ pov: POV, wordKey: WORD, total: 1, matched: 1, offset: 0, nodes: [{ ...wordRow(ROVER, 'Rover'), labels: ['ListItem'], kind: 'word', workedOutName: null, concepts: [ref(DOG, 'dog')], description: null }], bound: 50000, held: 1, listed: true });
    case 'list-labels': return ok({ pov: POV, labels: [{ label: 'ListItem', count: 1 }], bound: 50000, stored: false });
    case 'list-validation-nodes': return ok({ pov: POV, node: wordRow(ROVER, 'Rover'), concepts: [ref(DOG, 'dog')], validationNodes: [], place: null, tapestry: false, relationshipRecord: false });
    case 'list-node-concepts': return ok({ node: q.get('node'), pov: POV, concepts: [{ ...ref(DOG, 'dog'), key: 'dog', sets: [] }], wordTypes: ['word', 'dog'] });
    default: return null;
  }
};
async function on(start, opts, fn) {
  const sent = [];
  const app = await mountExplorer({ start, width: 1440, ...opts, answer: graph(opts.over, sent) });
  app.sent = sent;
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}
const control = () => ({ isConnected: true, focus() {}, closest: () => null });
const preview = async (app, tree, name) => {
  const b = all(tree(), (n) => n.type === 'button' && n.props['aria-label'] === fill(WORDS.AN1, { name }))[0];
  assert(b, `the preview button of ${name}`);
  b.props.onClick({ currentTarget: control(), preventDefault() {}, stopPropagation() {} }); await settle(app);
};
const panel = (tree) => byClass(tree, 'explorer-preview-panel')[0];
const closeOf = (tree) => all(panel(tree), (n) => n.type === 'button' && n.props['aria-label'] === WORDS.AN5)[0];

// ── It stays in view ──────────────────────────────────────────────────────────────────────────────────────────────

test('PV1 [19 AC1]: a docked preview stops under the bar, and is never higher than the window has room for from where it stands', () => {
  const { dockedPreview } = panels;
  const at = (o) => dockedPreview({ bar: 64, gap: 16, foot: 24, height: 900, ...o });
  same(at({ start: 138 }), { top: 80, room: 738 }, 'at the top of the page it starts where the content does');
  same(at({ start: 80 }), { top: 80, room: 796 }, 'at the bar');
  same(at({ start: -5000 }), { top: 80, room: 796 }, 'far down a list');
  same(at({ start: -5000, bar: 180 }), { top: 196, room: 680 }, 'a bar that wraps onto more rows');
  same(at({ start: 138, height: 120 }), { top: 80, room: 0 }, 'no room at all');
});

/** Stands globals in while `fn` runs. */
async function withGlobals(put, fn) {
  const had = Object.keys(put).map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  for (const [n, value] of Object.entries(put)) Object.defineProperty(globalThis, n, { value, configurable: true, writable: true });
  try { return await fn(); } finally { for (const [n, d] of had) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } }
}

/** A docked panel on a stand-in page, with the ways the page can change. */
async function dockedOn(fn) {
  const page = { bar: 64, start: 138, heard: {}, seen: [] };
  const header = { getBoundingClientRect: () => ({ bottom: page.bar }) };
  const body = { getBoundingClientRect: () => ({ top: page.start - 24 }), closest: () => ({ querySelector: () => header }) };
  const node = { style: {}, parentElement: body };
  const win = { innerHeight: 900, addEventListener: (n, f) => { page.heard[n] = f; }, removeEventListener: (n) => { delete page.heard[n]; } };
  await withGlobals({ window: win, getComputedStyle: () => ({ paddingTop: '24px', paddingBottom: '24px' }), ResizeObserver: class { constructor(f) { page.grew = f; } observe(e) { page.seen.push(e); } disconnect() { page.seen = []; } } }, async () => {
    const env = jsxEnv({ stubs: () => ({}) });
    const useDocked = env.load(EX('useDocked.js')).default;
    let set;
    const App = () => { const [dock, setDock] = env.React.useState(true); set = setDock; useDocked({ on: dock, panel: { current: node } }); return null; };
    await env.mount(env.h(App, {}));
    await fn({ page, node, win, header, off: async () => { set(false); await env.settle(); } });
    assert(env.errors.length === 0, `rendering raised ${env.errors.map((e) => e.message).join('; ')}`);
  });
}

test('PV2 [19 AC1]: a docked preview takes its place and its height again when the page scrolls, when the window changes and when the bar grows, and leaves nothing behind', async () => {
  await dockedOn(async ({ page, node, win, header, off }) => {
    const at = () => [node.style.top, node.style.maxHeight];
    same(at(), ['80px', '738px'], 'as it opens');
    page.start = -900; page.heard.scroll();
    same(at(), ['80px', '796px'], 'scrolled');
    win.innerHeight = 500; page.heard.resize();
    same(at(), ['80px', '396px'], 'a lower window');
    assert(page.seen.includes(header), 'the bar is watched');
    page.bar = 120; page.grew();
    same(at(), ['136px', '340px'], 'a bar of two rows');
    await off();
    same([at(), Object.keys(page.heard), page.seen], [['', ''], [], []], 'closed');
  });
  const css = read('ui/src/pages/explorer/explorer.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = /\.explorer \.explorer-preview-panel:not\(\.explorer-panel-floating\):not\(\.explorer-preview-sheet\) \{([^}]*)\}/.exec(css);
  assert(rule, 'a rule for the docked preview alone');
  for (const d of ['position: sticky', 'overflow-y: auto', 'overscroll-behavior: contain']) assert(rule[1].includes(`${d};`), `it has ${d}; got ${rule[1]}`);
});

test('PV3 [19 AC1, AC5]: a preview beside the page and one over it both follow the window, and the sheet under a row is left as it is', async () => {
  for (const [width, want] of [[1440, true], [1024, true], [1023, true], [861, true], [860, false], [390, false]]) {
    let got = null;
    await on('/explorer/concepts', { width, stubs: () => ({ 'pages/explorer/useDocked': { __esModule: true, default: (o) => { got = o.on; } } }) }, async (app, tree) => {
      await preview(app, tree, 'dog');
      same(got, want, `${width}`);
    });
  }
  const css = read('ui/src/pages/explorer/explorer.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = /\.explorer \.explorer-preview-panel\.explorer-panel-floating \{([^}]*)\}/.exec(css);
  for (const d of ['position: sticky', 'overflow-y: auto', 'margin-left: calc(-1 * (var(--panel-w) + var(--space-4)))']) assert(rule && rule[1].includes(`${d};`), `the one over the page has ${d}, so it takes no width; got ${rule && rule[1]}`);
});

test('PV4 [19 AC2]: on every page with a left column a preview that opens beside it, and closes, leaves the arrangement as it was', async () => {
  const stands = (tree) => String(byClass(tree, 'explorer-columns')[0].props.className);
  for (const [at, name] of [['/explorer/concepts', 'dog'], ['/explorer/nodes', 'Rover']]) {
    for (const [width, want] of [[1920, []], [1440, []], [1301, []], [1300, ['explorer-columns-over']], [1024, ['explorer-columns-over']]]) {
      await on(at, { width }, async (app, tree) => {
        const was = stands(tree());
        same(['explorer-columns-over', 'explorer-columns-one'].filter((c) => was.split(' ').includes(c)), want, `${at} at ${width}`);
        await preview(app, tree, name);
        same(stands(tree()), was, `${at} at ${width}, open`);
        await press(app.env, closeOf(tree())); await settle(app);
        same([stands(tree()), panel(tree())], [was, undefined], `${at} at ${width}, closed`);
      });
    }
  }
});

/** A page of rows in a stand-in window: `at` gives each part's upper edge, and a scroll moves them. */
function rowsPage() {
  const page = { y: 0, box: 0, shift: 0, high: 600, end: 1e4 };
  const part = (own, up, extra = {}) => ({ isConnected: true, parentElement: up, matches: (s) => s.split(', ').includes(own.is), closest(s) { for (let e = this; e; e = e.parentElement) if (e.matches(s)) return e; return null; }, contains(e) { for (let x = e; x; x = x.parentElement) if (x === this) return true; return false; }, getBoundingClientRect: () => ({ top: own.top(), bottom: own.top() + (own.high ? own.high() : 40), left: 0, width: 800 }), ...extra });
  const main = part({ is: '.explorer-main', top: () => 100 - page.y }, null, { style: {} });
  main.parentElement = { matches: () => false, getBoundingClientRect: () => ({ bottom: 900 }) };
  const box = part({ is: '.box', top: () => 200 - page.y, high: () => page.high }, main, { scrollHeight: 4000, clientHeight: 600, scrolls: true });
  Object.defineProperty(box, 'scrollTop', { get: () => page.box, set: (v) => { page.box = v; } });
  const row = part({ is: 'tr', top: () => 200 - page.y + 1000 + page.shift - page.box }, box);
  const button = part({ is: 'button', top: () => row.getBoundingClientRect().top + 5 }, row);
  main.scrollHeight = main.clientHeight = row.scrollHeight = row.clientHeight = button.scrollHeight = button.clientHeight = 40;
  const win = { innerHeight: 900, scrollBy: (_, by) => { page.y = Math.min(page.y + by, page.end + parseFloat(main.style.paddingBottom || 0)); } };
  const doc = { querySelector: () => main, elementFromPoint: () => button };
  return { page, main, box, row, button, win, doc };
}

test('PV5 [19 AC3]: when the content gets narrower and its rows higher, the pressed row is put back on the line it was on, in its own scroll box and in the window; so is what is in view when the pressed row is not', async () => {
  const p = rowsPage();
  await withGlobals({ window: p.win, document: p.doc, getComputedStyle: (e) => ({ overflowY: e.scrolls ? 'auto' : 'visible' }) }, async () => {
    const { marksOf, putBack } = jsxEnv({ stubs: () => ({}) }).load(EX('useStill.js'));
    const top = () => p.row.getBoundingClientRect().top;
    p.page.box = 700; p.page.y = 50;
    const was = top();
    let marks = marksOf(p.button);
    p.page.shift = 220; putBack(marks);
    same([top(), p.page.box, p.page.y], [was, 920, 50], 'a row that scrolls in a box: the box moves, not the window');
    marks = marksOf(null); p.page.shift = 0; putBack(marks);
    same([top(), p.page.box], [was, 700], 'no control is known: what is in the middle of the window stays');
    marks = marksOf(p.button); p.page.high = 200; putBack(marks);
    same([top(), p.page.box, p.page.y], [was, 840, -90], 'a box that got lower: its row comes up into view in it, and stays on its line');
    p.page.high = 600; p.page.box = 700; p.page.y = 50; p.box.scrolls = false;
    marks = marksOf(p.button); p.page.shift = 90; putBack(marks);
    same([top(), p.page.box, p.page.y], [was, 700, 140], 'a page with no box: the window moves');
    p.page.end = 150; marks = marksOf(p.button); p.page.shift = 130; putBack(marks);
    same([top(), p.page.y, p.main.style.paddingBottom], [was, 180, '30px'], 'a page too short to scroll that far gets the room it lacks');
    marks = marksOf(p.button); p.row.isConnected = false; p.button.isConnected = false; p.page.shift = 0; putBack(marks);
    same(p.page.y, 180, 'the row is gone: what held it did not move, so nothing does');
  });
  same([fs.existsSync(EX('useStill.js')), /useStill\(preview\)/.test(read('ui/src/pages/explorer/PanelsContext.jsx'))], [true, true], 'the panels ask for it');
  // Both Nodes tables pass the pressed control as the second argument so the preview opens as a sheet under its row on narrow windows.
  for (const f of ['NodesTable.jsx', 'TapestryNodesTable.jsx']) assert(/onPreview=\{\(row, pressed\)/.test(read(`ui/src/pages/explorer/${f}`)) && /\}, pressed\)/.test(read(`ui/src/pages/explorer/${f}`)), `${f} passes the pressed control as the sheet opener`);
});

test('PV6 [19 AC4]: in a box of 700 px or less beside a docked preview, a list of concepts leaves out "Sits under", its fifth column, and no other', async () => {
  const css = read('ui/src/pages/explorer/explorer.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert(/@container \(max-width: 700px\) \{\s*\.explorer \.explorer-body:has\(\.explorer-preview-panel:not\(\.explorer-panel-floating\):not\(\.explorer-preview-sheet\)\) \.explorer-concepts-table tr > :nth-child\(5\) \{\s*display: none;/.test(css), 'the rule');
  await on('/explorer/concepts', {}, (app, tree) => {
    const table = byClass(tree(), 'explorer-concepts-table');
    same(table.length, 1, 'the class');
    same(flat(all(table[0], (n) => n.type === 'th' && n.props.scope === 'col')[4]), WORDS.X86[4], 'the fifth column');
  });
});

/** An element for the page to focus: `inside` says whether it is in the preview. */
const thing = (doc, inside = false) => { const e = { isConnected: true, attrs: {}, closest: (s) => (inside && s === '.explorer-preview-panel' ? {} : /button/.test(s) && !inside ? e : null), hasAttribute: (n) => n in e.attrs, setAttribute(n, v) { e.attrs[n] = v; }, focus(o) { e.asked = o; doc.activeElement = e; } }; return e; };

test('PV16 [19 AC6]: closing a preview beside or over the page gives focus back to what opened it, or to the page\'s heading; Escape closes it from inside and not from elsewhere', async () => {
  for (const width of [1440, 900]) {
    await on('/explorer/concepts', { width }, async (app, tree) => {
      const { doc, win } = app; const h1 = thing(doc); const field = thing(doc); const within = thing(doc, true);
      const was = doc.querySelector; doc.querySelector = (s) => (s === '.explorer-main h1' ? h1 : was(s));
      const show1 = async () => { const row = thing(doc); all(tree(), (n) => n.type === 'button' && n.props['aria-label'] === fill(WORDS.AN1, { name: 'dog' }))[0].props.onClick({ currentTarget: row, preventDefault() {}, stopPropagation() {} }); await settle(app); return row; };
      const esc = async () => { win.dispatch('keydown', { key: 'Escape' }); await settle(app); return Boolean(panel(tree())); };
      let row = await show1(); doc.activeElement = within; await press(app.env, closeOf(tree())); await settle(app);
      same([doc.activeElement === row, row.asked, Boolean(panel(tree()))], [true, { preventScroll: true }, false], `${width}: "Close"`);
      row = await show1(); doc.activeElement = field;
      same([await esc(), doc.activeElement === field], [true, true], `${width}: Escape with focus elsewhere`);
      doc.activeElement = within;
      same([await esc(), doc.activeElement === row], [false, true], `${width}: Escape inside`);
      row = await show1(); row.isConnected = false; doc.activeElement = within; await esc();
      same([doc.activeElement === h1, h1.attrs.tabindex], [true, '-1'], `${width}: the row is gone`);
    });
  }
  await showing({ kind: 'concept', key: DOG, name: 'dog', row: conceptRow() }, {}, async (app) => {
    const { doc, win } = app; const node = thing(doc); const within = thing(doc, true);
    win.dispatch('click', { target: node }); grabbed.openPreview({ kind: 'concept', key: DOG, name: 'dog', row: conceptRow() }); await settle(app);
    doc.activeElement = node; grabbed.closePreview(); await settle(app);
    same(node.asked, undefined, 'focus that is on the page stays there');
    win.dispatch('click', { target: node }); grabbed.openPreview({ kind: 'concept', key: DOG, name: 'dog', row: conceptRow() }); await settle(app);
    doc.activeElement = within; grabbed.closePreview(); await settle(app);
    same(doc.activeElement === node, true, 'a page that names no control: the one that was pressed last');
  });
});

// ── What it holds ─────────────────────────────────────────────────────────────────────────────────────────────────

const inside = (tree) => byClass(tree, 'explorer-preview-panel')[0];
const bars = (tree) => byClass(inside(tree), 'explorer-preview-bars').map((ol) => all(ol, (n) => n.type === 'li').map(flat))[0] || null;
/** What the panel's thread layer was asked to draw. */
const loomStub = (asked) => (h) => ({ 'skins/Loom': { __esModule: true, default: (p) => { asked.push(p); return h('svg', { className: 'skin-loom', 'aria-hidden': 'true' }); } } });
const ofPreview = (asked) => asked.filter((p) => p.rows === '.explorer-preview-bars > li').pop() || null;
/** The parts of the block, in the order a reader meets them. */
const partsOf = (tree) => all(inside(tree), (n) => ['explorer-preview-kind', 'explorer-preview-name', 'explorer-text-control', 'explorer-preview-bars', 'explorer-preview-under', 'explorer-preview-dl', 'explorer-preview-counts', 'explorer-open-link'].some((c) => has(n, c)))
  .map((n) => String(n.props.className).split(' ').find((c) => c.startsWith('explorer-preview-') || c === 'explorer-open-link' || c === 'explorer-text-control'));
const figures = (tree) => byClass(inside(tree), 'explorer-preview-count').map((d) => [flat(all(d, (n) => n.type === 'dt')[0]), flat(byClass(d, 'explorer-preview-figure')[0]), byClass(d, 'explorer-preview-soft').map(flat).join('')]);
const fields = (tree) => byClass(inside(tree), 'explorer-preview-field').map((d) => [flat(all(d, (n) => n.type === 'dt')[0]), flat(all(d, (n) => n.type === 'dd')[0])]);
const ask = (path) => (s) => s.includes(path);

/** A preview opened on `target` from the concepts page, as any page opens one. */
async function showing(target, opts, fn) {
  let panelsNow = null; const asked = []; grab = () => null;
  const { over, ...rest } = opts;
  await on('/explorer/concepts', { ...rest, over, stubs: (h) => ({ ...loomStub(asked)(h), 'pages/explorer/PageLine': { __esModule: true, default: () => { panelsNow = grab(); grabbed = panelsNow; return null; } } }) }, async (app, tree) => {
    const { usePanels } = app.env.load(EX('PanelsContext.jsx'));
    grab = usePanels; app.env.rerender?.(); await settle(app);
    if (!panelsNow) { await press(app.env, all(tree(), (n) => n.type === 'button' && n.props['aria-sort-key'])[0] || all(tree(), (n) => n.type === 'button' && flat(n) === WORDS.X86[1])[0]); await settle(app); }
    panelsNow.openPreview(target); await settle(app);
    await fn(app, tree, asked);
  });
}
let grab = () => null;
let grabbed = null;

test('PV7 [20 AC1]: a concept\'s preview has its kind, its name, "Close", its bars, where it sits, its names and description, its counts, then "Open"', async () => {
  await on('/explorer/concepts', {}, async (app, tree) => {
    await preview(app, tree, 'dog');
    same(partsOf(tree()), ['explorer-preview-kind', 'explorer-preview-name', 'explorer-text-control', 'explorer-preview-bars', 'explorer-preview-under', 'explorer-preview-dl', 'explorer-preview-counts', 'explorer-open-link'], 'the order');
    same(bars(tree()), ['word', 'mammal', 'dog'], 'the bars, the concept itself last');
    const under = byClass(inside(tree()), 'explorer-preview-under')[0];
    same([flat(under), all(under, (n) => n.type === 'a').length, all(under, (n) => n.type === 'strong').map(flat)], ['Under mammal, then word', 0, ['mammal', 'word']], 'where it sits');
    same(byClass(inside(tree()), 'explorer-preview-bars')[0].props['aria-label'], WORDS.X86[4], 'the bars have the name of the column');
    same(fields(tree()), [[WORDS.X93[0], fill(WORDS.X93[1], { singular: 'dog', plural: 'dogs' })], [WORDS.X93[2], 'A domesticated canine.']], 'the lines');
    await press(app.env, closeOf(tree())); await settle(app);
    await preview(app, tree, 'orphan');
    same([flat(inside(tree())).includes(WORDS.X92), flat(inside(tree())).includes(WORDS.X100), bars(tree()), figures(tree()), byClass(inside(tree()), 'explorer-open-link').length], [true, true, null, [], 1], 'a concept with no superset');
  });
});

test('PV8 [20 AC2]: the bars go from the top concept to the concept itself, for every reading, and the thread over them is the one its row has in the list', async () => {
  const six = ['one', 'two', 'three', 'four', 'five', 'word'];
  const cases = [
    [{ reading: 'reaches-word', chain: [ref(MAMMAL, 'mammal'), ref(WORD, 'word')], steps: [] }, ['word', 'mammal', 'dog'], [0]],
    [{ reading: 'reaches-word', chain: six.map((n, i) => ref(k(40 + i), n)), steps: [] }, [...six].reverse().concat('dog'), [0]],
    [{ reading: 'outside', chain: [ref(MAMMAL, 'mammal')], steps: [] }, ['mammal', 'dog'], [1]],
    [{ reading: 'under-none', chain: [], steps: [] }, ['dog'], [1]],
    [{ reading: 'is-word', chain: [], steps: [] }, ['dog'], [0]],
    [{ reading: 'outside', chain: [ref(MAMMAL, null)], steps: [] }, [WORDS.X84, 'dog'], [1]],
  ];
  for (const [placement, want, thread] of cases) {
    const asked = [];
    await on('/explorer/concepts', { stubs: loomStub(asked), over: (op) => (op === 'list-concepts' ? ok({ pov: POV, concepts: [conceptRow({ placement })], total: 1, cursor: null, word: WORD }) : null) }, async (app, tree) => {
      await preview(app, tree, 'dog');
      same(bars(tree()), want, placement.reading);
      const drawn = ofPreview(asked);
      same([drawn.over, drawn.threads, drawn.tone], [want.map(() => thread), [true, true], want.map((_, i) => (i === want.length - 1 ? 'black' : 'white'))], `${placement.reading}: the threads`);
    });
  }
});

test('PV9 [20 AC2]: a word\'s preview has the bar of its concept where the page holds one, with no thread and no read added, and none where it belongs to several', async () => {
  const asked = [];
  await on('/explorer/nodes', { stubs: loomStub(asked) }, async (app, tree) => {
    await preview(app, tree, 'Rover');
    same([bars(tree()), ofPreview(asked).over, ofPreview(asked).threads], [['dog', 'Rover'], [[], []], [false, false]], 'one concept');
    same(app.sent.filter((s) => /^(list-concepts|describe-concept)/.test(s)).length, 0, 'no read of the concept');
  });
  const two = (op) => (op === 'list-nodes' ? ok({ pov: POV, wordKey: WORD, total: 1, matched: 1, offset: 0, nodes: [{ ...wordRow(ROVER, 'Rover'), labels: ['ListItem'], kind: 'word', workedOutName: null, concepts: [ref(DOG, 'dog'), ref(MAMMAL, 'mammal')], description: null }], bound: 50000, held: 1, listed: true }) : null);
  await on('/explorer/nodes', { over: two }, async (app, tree) => { await preview(app, tree, 'Rover'); same(bars(tree()), null, 'two concepts'); });
});

test('PV10 [20 AC3]: a concept\'s sets, properties and elements are large figures, each with its label and a line that says what it counts', async () => {
  await on('/explorer/concepts', {}, async (app, tree) => {
    await preview(app, tree, 'dog');
    same(figures(tree()), [[WORDS.X86[1], '2', 'Named groups of those elements'], [WORDS.X86[2], '1', 'The fields those elements have'], [WORDS.X86[3], '1,234,567', 'The words that belong to it']], 'the figures');
  });
});

test('PV11 [20 AC4]: every other kind says what it said, in its order, with no bars; a set\'s counts are large', async () => {
  const nonWord = (data) => (op) => (op === 'describe-non-word' ? ok(data) : null);
  const cases = [
    [{ kind: 'set', key: k(30), name: 'puppies', row: { inside: [ref(k(31), 'pets')], elements: 12, setsInside: 3 } }, null, [[WORDS.X147[0], 'pets']], [[WORDS.X147[2], '12', ''], [WORDS.X147[1], '3', '']], 1],
    [{ kind: 'relationship', name: 'IS_A', relationship: { type: 'IS_A', from: ROVER, to: DOG }, sentence: 'Rover is a dog.', row: { type: 'IS_A', from: ref(ROVER, 'Rover'), to: ref(DOG, 'dog') } }, null, [[WORDS.X159[2], 'Rover'], [WORDS.X159[1], 'IS_A'], [WORDS.X159[3], 'dog']], [], 1],
    [{ kind: 'tag-node', key: k(32), name: 'json tag' }, nonWord({ tag: { type: 'json', value: '{}', belongsTo: ref(ROVER, 'Rover') } }), [[WORDS.X162[0], 'json'], [WORDS.X162[1], '{}'], [WORDS.X162[2], 'Rover']], [], 1],
    [{ kind: 'change-entry', key: k(33), name: 'rename' }, nonWord({ change: { at: '2026-12-01', operation: 'rename', touchedCount: 1200 } }), [[WORDS.X163[0], '2026-12-01'], [WORDS.X163[2], 'rename'], [WORDS.X163[3], '1,200']], [], 1],
    [{ kind: 'placeholder', key: k(34), name: 'placeholder' }, nonWord({ placeholder: { standsFor: 'a cat' } }), [[WORDS.X167[0], 'a cat']], [], 1],
    [{ kind: 'word-atom', key: k(35), name: 'breed', field: 'dog.breed', value: 'collie', opens: false }, null, [[WORDS.AT11[0], 'dog.breed'], [WORDS.AT11[1], 'collie']], [], 0],
    [{ kind: 'dashed-join', id: 'j', name: 'a join', items: [{ sentence: 'One provides values for the other.', type: 'IS_A', fromKey: ROVER, toKey: DOG, linkLabel: 'breed' }] }, null, [], [], 0],
  ];
  for (const [target, over, lines, counts, opens] of cases) {
    await showing(target, { over: over || undefined }, async (app, tree) => {
      same([fields(tree()), figures(tree()), bars(tree()), byClass(inside(tree()), 'explorer-open-link').length], [lines, counts, null, opens], target.kind);
      if (target.sentence) same(flat(byClass(inside(tree()), 'explorer-preview-fields')[0]).startsWith(target.sentence), true, 'its sentence first');
      if (target.items) same(all(inside(tree()), (n) => n.type === 'a').map(flat), ['breed'], 'its links');
    });
  }
});

test('PV12 [20 AC5]: the wide form has its tabs under the name and the same block under them; reading and failure stand under the name with "Close"', async () => {
  await showing({ kind: 'concept', key: DOG, name: 'dog', wide: true, json: true, atoms: true, row: conceptRow() }, {}, async (app, tree) => {
    same([has(inside(tree()), 'explorer-preview-wide'), all(inside(tree()), (n) => n.props && n.props.role === 'tab').map(flat).length, bars(tree()), figures(tree()).length], [true, 3, ['word', 'mammal', 'dog'], 3], 'wide');
  });
  await showing({ kind: 'concept', key: DOG, name: 'dog' }, { over: (op, q) => (op === 'list-concepts' && q.get('concept') ? jsonResp(500, { success: false }) : null) }, async (app, tree) => {
    const alert = all(inside(tree()), (n) => n.props && n.props.role === 'alert');
    same([alert.length, flat(alert[0]).includes(fill(WORDS.X43, { name: 'dog' })), all(alert[0], (n) => n.type === 'button').map(flat), Boolean(closeOf(tree())), bars(tree())], [1, true, [WORDS.X33], true, null], 'failure');
  });
});

test('PV13 [20 AC1]: docked, floating and as a sheet the block holds the same', async () => {
  let first = null;
  for (const width of [1440, 900, 390]) {
    await on('/explorer/concepts', { width }, async (app, tree) => {
      await preview(app, tree, 'dog');
      const now = [partsOf(tree()), flat(inside(tree()))];
      first = first || now;
      same(now, first, `${width}`);
    });
  }
});

test('PV14 [20 AC6]: both looks paint the bars, the figures and one ring round a tab of the block', () => {
  for (const [skin, file] of [[1, 'ui/src/skins/kilim.css'], [2, 'ui/src/skins/linen.css']]) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const part of ['.explorer-preview-name', '.explorer-preview-bars > li', '.explorer-preview-figure', '.explorer-preview-count', '.explorer-tab:focus-visible']) assert(css.includes(`[data-skin="${skin}"] .explorer .explorer-preview-panel ${part}`), `${file} says nothing of ${part}`);
  }
});

/** What stands in the place of each figure: the figure, the words, or 'bar' while it is read. */
const counted = (tree) => byClass(inside(tree), 'explorer-preview-count').map((d) => {
  const dd = all(d, (n) => n.type === 'dd')[0];
  return byClass(dd, 'explorer-bar').length ? 'bar' : `${flat(dd)}${has(dd, 'explorer-preview-figure') ? '' : ' (words)'}`;
});

test('PV15 [20 AC7]: a count or a place that is not in is not drawn as 0 or "Not set": it waits as its cell does, comes in while the preview is open, and says it when it could not be read', async () => {
  const bare = ({ counts, placement, ...r }) => r; // eslint-disable-line no-unused-vars
  for (const [end, want, place] of [['in', ['2', '1', '1,234,567'], null], ['failed', Array(3).fill(`${WORDS.X40[0]} (words)`), [[WORDS.X86[4], WORDS.X40[1]]]]]) {
    const wait = {};
    const later = (what, data) => new Promise((r) => { wait[what] = () => r(end === 'in' ? ok(data) : jsonResp(500, { success: false })); });
    const over = (op, q) => {
      if (op !== 'list-concepts' || q.get('concept')) return null;
      const say = (rows) => ({ pov: POV, concepts: rows, total: rows.length, cursor: null, word: WORD });
      if (q.get('counts')) return later('counts', say(ROWS));
      if (q.get('placement')) return later('placement', say(ROWS));
      return ok(say(ROWS.map(bare)));
    };
    await on('/explorer/concepts', { over }, async (app, tree) => {
      await preview(app, tree, 'dog');
      const sits = () => byClass(inside(tree()), 'explorer-preview-field').filter((d) => flat(all(d, (n) => n.type === 'dt')[0]) === WORDS.X86[4]);
      same([counted(tree()), sits().length, sits().map((d) => byClass(d, 'explorer-bar').length), bars(tree())], [['bar', 'bar', 'bar'], 1, [1], null], `${end}: while it is read`);
      wait.counts(); await settle(app); await settle(app);
      same(counted(tree()), want, `${end}: the counts`);
      wait.placement(); await settle(app); await settle(app);
      same(place || bars(tree()), place ? fields(tree()).filter(([l]) => l === WORDS.X86[4]) : ['word', 'mammal', 'dog'], `${end}: the place`);
    });
  }
  await showing({ kind: 'set', key: k(30), name: 'puppies', row: { inside: [], elements: null, setsInside: 0 } }, {}, async (app, tree) => {
    same(counted(tree()), [`${WORDS.X40[0]} (words)`, '0'], 'a set: a real 0 stays a figure');
  });
});

async function run() {
  console.log('\ntapestry-explorer-finish #19 and #20: the preview');
  let pass = 0; let fail = 0; const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\ntapestry-explorer-preview: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
