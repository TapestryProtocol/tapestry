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
 *   PV3  [19 AC1]  the floating card and the sheet are left alone
 *   PV4  [19 AC2]  every page with a left column stands as it stood when a preview opens and closes
 *   PV5  [19 AC3]  the pressed row, and what a reader sees, are put back where they were
 *   PV6  [19 AC4]  a list of concepts with too little room beside a preview leaves out "Sits under", and no other column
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

test('PV3 [19 AC1]: only a preview that stands beside the page follows it: the floating card and the sheet are left as they are', async () => {
  for (const [width, want] of [[1440, true], [1024, true], [1023, false], [390, false]]) {
    let got = null;
    await on('/explorer/concepts', { width, stubs: () => ({ 'pages/explorer/useDocked': { __esModule: true, default: (o) => { got = o.on; } } }) }, async (app, tree) => {
      await preview(app, tree, 'dog');
      same(got, want, `${width}`);
    });
  }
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
  for (const f of ['NodesTable.jsx', 'TapestryNodesTable.jsx']) assert(/onPreview=\{\(row, pressed\)/.test(read(`ui/src/pages/explorer/${f}`)) && /\}, null, pressed\)/.test(read(`ui/src/pages/explorer/${f}`)), `${f} says which control was pressed`);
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
