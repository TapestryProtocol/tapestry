'use strict';
/**
 * tapestry-explorer-finish #12 (ADR tapestry-explorer-finish/0007): the bar's second row, the page as wide as the
 * window, the line that names the graph, and the left column.
 *
 * Stack-free. The whole Explorer is rendered as the tapestry suite renders it, and the sheets are parsed with
 * appearance-setting's parseCss. What only a browser can say (that a table fits, that a row is one line) is not here.
 *
 *   PF1  [AC1]        row two on every page: tabs, picker, search, and one set of graph tabs in the document
 *   PF2  [AC2]        no row two on Set up, while the check runs, refused, signed out, or when the check failed
 *   PF3  [AC6]        six titles from the tabs, each under the line that names the graph
 *   PF4  [AC6]        the line while a tapestry's name is read, and when it has none
 *   PF5  [AC7]        the left column's order, and what stands beside it
 *   PF6  [AC8]        the filter and the choices work from the left column, and the table draws neither
 *   PF7  [AC8, AC9]   "New concept": a filled button, its form over the list, focus back on it
 *   PF8  [AC10]       every other page: trail and "Copy link" in one line, first in the page
 *   PF9  [AC4]        the widths: under explorer-wide alone, and Set up has no such class
 *   PF10 [AC5]        no table has a least width or keeps a cell on one line
 *   PF11 [AC9]        a deleted concept's focus lands on the text under the title
 *   PF12 [AC8]        the choices are one woven list, in a tapestry as well
 *   PF13 [AC11, AC12] the columns and their break widths, in both looks
 *   PF14 the picker's words keep the bar's ink under the pointer in Kilim
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, go, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { WORDS, FINDINGS, WEFTS, fill } = require('../src/lib/explorerWords.js');
const { FRAME_PAD_X } = require('../src/lib/explorerPanels.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const one = (tree, c) => { const found = byClass(tree, c); assert(found.length === 1, `one .${c}; got ${found.length}`); return found[0]; };
const buttons = (tree, words) => all(tree, (n) => n.type === 'button' && flat(n) === words);
/** Which of `marks` ({ name: test }) `tree` holds, in document order. */
function order(tree, marks) {
  const out = [];
  all(tree, (n) => { for (const [k, is] of Object.entries(marks)) if (is(n)) out.push(k); return false; });
  return out;
}

const IN = `?graph=${keys.physics}`;
const V2 = () => ({ 'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware: 'v2' }) } });
/** A whole graph of twelve concepts, enough for the filter to show. */
const twelve = () => physicsPayload().concepts.concat(Array.from({ length: 10 }, (_, i) => ({
  ...physicsPayload().concepts[0], tapestryKey: `00000000-0000-4000-8000-0000000009${10 + i}`, name: `colour ${i}`,
  placement: i % 2 ? { reading: 'reaches-word', chain: [], steps: [] } : { reading: 'under-none', chain: [], steps: [] },
})));
const concepts = (s) => (s.includes('/graph/list-concepts')
  ? jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, kept: 12, leftOut: 0, counted: true, cursor: null, word: keys.word, concepts: twelve() } })
  : null);
const setup = (s) => (s.includes('setup-status') ? jsonResp(500, { success: false }) : null);
async function on(start, opts, fn) {
  const app = await mountExplorer({ start, ...opts });
  try { return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}
const settle = async (app) => { await new Promise((r) => setTimeout(r, 10)); await app.env.settle(); };

const ROW = { tabs: (n) => n.type === 'nav' && has(n, 'explorer-tabs'), picker: (n) => has(n, 'explorer-picker-wrap'), search: (n) => has(n, 'explorer-search-wrap'), trail: (n) => has(n, 'explorer-trail') };
const graphTabs = (tree) => all(tree, (n) => n.type === 'nav' && has(n, 'explorer-tabs') && /^Tabs of (Whole graph|physics)$/.test(n.props['aria-label']));

test('PF1 [AC1]: row two holds the tabs, the picker and the search, in that order, on graph pages, on the search results and on a node\'s page, and the page itself has no second set', async () => {
  for (const at of [`/explorer/concepts${IN}`, `/explorer/picture${IN}`, '/explorer/health-audit', '/explorer/search?q=photon', `/explorer/concept/${keys.manuscript}`, `/explorer/node/${keys.manuscript}`]) {
    await on(at, {}, (app, tree) => {
      same(order(one(tree(), 'explorer-context-row'), ROW), ['tabs', 'picker', 'search'], at);
      same(graphTabs(tree()).length, 1, `${at}: sets of graph tabs`);
    });
  }
  await on('/explorer/concepts', { stubs: V2 }, (app, tree) => {
    same(all(graphTabs(tree())[0], (n) => n.type === 'a').map(flat), [...WORDS.X172, FINDINGS.tab, WEFTS.tab], 'six tabs of a whole graph with newer firmware');
  });
});

test('PF2 [AC2]: Set up, the check, a refusal, a reader signed out and a failed check have no row two', async () => {
  const cases = {
    'set up': ['/explorer/setup', { answer: setup }],
    refused: ['/explorer/concepts', { who: 'guest' }],
    'signed out': ['/explorer/concepts', { answer: (s) => (s.includes('user-classification') ? jsonResp(401, { success: false }) : null) }],
    failed: ['/explorer/concepts', { answer: (s) => (s.includes('user-classification') ? jsonResp(500, { success: false }) : null) }],
    checking: ['/explorer/concepts', { answer: (s) => (s.includes('user-classification') ? new Promise(() => {}) : null) }],
  };
  for (const [name, [at, opts]] of Object.entries(cases)) {
    await on(at, opts, (app, tree) => same([byClass(tree(), 'explorer-context-row').length, graphTabs(tree()).length], [0, 0], name));
  }
});

const PAGES = [['concepts', WORDS.X172[0]], ['nodes', WORDS.X172[1]], ['picture', WORDS.X172[2]], ['health-audit', WORDS.X172[3]], ['findings', FINDINGS.tab], ['wefts', WEFTS.tab]];
const heading = (tree) => { const side = one(tree, 'explorer-side'); const h = all(side, (n) => n.type === 'h1'); same(h.length, 1, 'one h1 in the left column'); const head = one(side, 'explorer-head'); return [flat(all(head, (n) => n.type === 'p')[0]), flat(h[0])]; };

test('PF3 [AC6]: the title of each graph page is its tab\'s name, under the line that names the graph', async () => {
  for (const [at, name] of PAGES) {
    await on(`/explorer/${at}`, { stubs: V2 }, (app, tree) => {
      same(heading(tree()), ['Whole graph · everything this instance holds', name], at);
      same(all(tree(), (n) => n.type === 'h1').length, 1, `${at}: headings of the first level`);
    });
  }
  for (const [at, name] of PAGES.slice(0, 4)) {
    await on(`/explorer/${at}${IN}`, {}, (app, tree) => same(heading(tree()), ['physics · a tapestry, a group of concepts woven together', name], at));
  }
});

test('PF4 [AC6]: while a tapestry\'s name is read the line has the first 8 characters of its key, and one with no name says so', async () => {
  const held = (s) => (/describe-tapestry|list-graphs/.test(s) ? new Promise(() => {}) : null);
  await on(`/explorer/concepts${IN}`, { answer: held }, (app, tree) => same(heading(tree()), [fill(WORDS.K2, { name: keys.physics.slice(0, 8) }).replace(/\*\*/g, ''), WORDS.X172[0]], 'reading'));
  const data = physicsPayload(); data.tapestry.name = null;
  const nameless = (s) => (s.includes('list-graphs') ? jsonResp(200, { success: true, data: { counts: { tapestry: 1 }, tapestries: [{ tapestryKey: keys.physics, name: null }] } }) : null);
  await on(`/explorer/concepts${IN}`, { physics: data, answer: nameless }, (app, tree) => same(heading(tree()), [fill(WORDS.K2, { name: WORDS.X84 }).replace(/\*\*/g, ''), WORDS.X172[0]], 'no name'));
});

test('PF5 [AC7]: the left column holds the trail, "Copy link", the graph\'s line, the title, the text and the description, then the controls; the table is beside it', async () => {
  const words = (w) => (n) => n.type === 'p' && flat(n) === w;
  await on(`/explorer/concepts${IN}`, {}, (app, tree) => {
    const side = one(tree(), 'explorer-side');
    same(order(side, {
      trail: ROW.trail, copy: (n) => n.type === 'button' && flat(n) === WORDS.X13, line: words(fill(WORDS.K2, { name: 'physics' }).replace(/\*\*/g, '')), title: (n) => n.type === 'h1',
      lead: words(WORDS.CP1), description: words('Physics program description.'), choices: (n) => has(n, 'explorer-choices'),
    }), ['trail', 'copy', 'line', 'title', 'lead', 'description', 'choices'], 'the concepts of a tapestry');
    const main = one(tree(), 'explorer-columns-main');
    same([byClass(main, 'explorer-table').length, byClass(side, 'explorer-table').length, flat(main).includes(WORDS.CP1)], [1, 0, false], 'the table, and no second copy of the text');
  });
  await on(`/explorer/nodes${IN}`, {}, (app, tree) => {
    assert(flat(one(tree(), 'explorer-side')).includes(WORDS.CP9), 'the Nodes page\'s text is in the left column');
    same([byClass(one(tree(), 'explorer-columns-main'), 'explorer-choice').length > 0, flat(one(tree(), 'explorer-columns-main')).includes(WORDS.CP9)], [true, false], 'its controls stay with the table');
  });
  await on('/explorer/search?q=photon', {}, (app, tree) => {
    const side = one(tree(), 'explorer-side');
    same(order(side, { trail: ROW.trail, title: (n) => n.type === 'h1', total: (n) => has(n, 'explorer-search-total') }), ['trail', 'title', 'total'], 'the search results');
  });
  await on(`/explorer/concepts?graph=${keys.down}`, {}, (app, tree) => {
    same([byClass(tree(), 'explorer-trail').length, byClass(tree(), 'explorer-side').length], [1, 0], 'a graph that cannot be read keeps its trail');
  });
});

test('PF6 [AC8]: in the left column the filter narrows the table and a choice changes it, "Clear the filter" empties the box and takes the reader back to it, and the table draws neither', async () => {
  await on('/explorer/concepts', { answer: concepts }, async (app, tree) => {
    await settle(app);
    const side = () => one(tree(), 'explorer-side'); const main = () => one(tree(), 'explorer-columns-main');
    const names = () => all(one(main(), 'explorer-table'), (n) => n.type === 'th' && n.props.scope === 'row').length;
    const box = () => { const b = all(side(), (n) => n.type === 'input'); same(b.length, 1, 'one box in the left column'); return b[0]; };
    same([names(), byClass(main(), 'explorer-filter').length, byClass(main(), 'explorer-choices').length], [12, 0, 0], 'the table');
    const type = async (v) => { box().props.onChange({ target: { value: v } }); await settle(app); };
    await type('manuscript'); same([names(), box().props.value], [1, 'manuscript'], 'a filter');
    await type('zzz'); await press(app.env, buttons(main(), WORDS.B34)[0]); await settle(app);
    same([names(), box().props.value, app.doc.activeElement && app.doc.activeElement === box().props.ref.current], [12, '', true], 'cleared');
    const choice = byClass(side(), 'explorer-choice'); same(choice.length, 4, 'choices'); assert(flat(choice[2]).endsWith('5'), `a count beside its words: ${flat(choice[2])}`);
    await press(app.env, choice[2]); await settle(app);
    same([names(), byClass(side(), 'explorer-choice')[2].props['aria-pressed'], app.router.location().search.includes('outside')], [5, true, true], 'a choice');
  });
});

test('PF7 [AC8, AC9]: "New concept" is a filled button in the left column, its form opens over the list, and focus comes back to the button', async () => {
  await on('/explorer/concepts', { answer: concepts }, async (app, tree) => {
    await settle(app);
    const side = () => one(tree(), 'explorer-side');
    const make = () => buttons(side(), WORDS.CH2);
    same([make().length, make()[0].props.variant], [1, 'primary'], 'the button');
    await press(app.env, make()[0]); await settle(app);
    const main = one(tree(), 'explorer-columns-main');
    same([make().length, order(main, { form: (n) => n.type === 'form' || has(n, 'explorer-edit-form'), table: (n) => n.type === 'table' }).slice(0, 1)], [0, ['form']], 'the form first');
    await press(app.env, buttons(main, WORDS.CH5 || 'Cancel')[0] || buttons(main, 'Cancel')[0]); await settle(app);
    same([make().length, app.doc.activeElement === (make()[0].props.ref && make()[0].props.ref.current)], [1, true], 'closed');
  });
  await on(`/explorer/concepts${IN}`, {}, (app, tree) => same(buttons(tree(), WORDS.CH2).length, 0, 'a tapestry has no such button, as before'));
});

test('PF8 [AC10]: a concept\'s page and a node\'s have the trail and "Copy link" in one line, before everything else on the page, where there is no left column', async () => {
  for (const at of [`/explorer/concept/${keys.manuscript}`, `/explorer/node/${keys.manuscript}`]) {
    await on(at, {}, (app, tree) => {
      const main = one(tree(), 'explorer-main'); const line = one(main, 'explorer-page-line');
      assert(!text(main).slice(0, text(main).indexOf(text(line))).trim(), `${at}: the line is first`);
      same(order(line, { trail: ROW.trail, copy: (n) => n.type === 'button' && flat(n) === WORDS.X13 }), ['trail', 'copy'], at);
      same([byClass(tree(), 'explorer-trail').length, byClass(tree(), 'explorer-side').length], [1, 0], at);
    });
  }
});

const rules = (f) => parseCss(read(f));
const EX = rules('ui/src/pages/explorer/explorer.css');
const decl = (list, selector, prop, context = '') => {
  let out;
  for (const r of list) if (r.selector === selector && (context ? String(r.context || '').includes(context) : !r.context)) for (const [p, v] of r.decls) if (p === prop) out = v;
  return out;
};

test('PF9 [AC4]: the bar and the page have no greatest width under explorer-wide alone, one padding for all three, which the panels count on, and Set up has no such class', async () => {
  for (const inner of ['.explorer-top-bar .explorer-top-bar-inner', '.brain-top-bar .brain-top-bar-inner', '.explorer-body']) {
    same(decl(EX, `.explorer.explorer-wide ${inner}`, 'max-width'), 'none', inner);
    assert(/var\(--page-pad\)/.test(decl(EX, `.explorer.explorer-wide ${inner}`, 'padding')), `${inner} has the page's side padding`);
  }
  assert(/var\(--page-pad\)/.test(decl(EX, '.explorer .explorer-context-row', 'padding')), 'row two has it too');
  same(decl(EX, '.explorer .explorer-context-row', 'max-width'), undefined, 'row two\'s width');
  same([decl(rules('ui/src/pages/explorer/explorer-own-tokens.css'), '.explorer', '--page-pad'), decl(EX, '.explorer', '--page-pad', 'max-width: 860px')], ['var(--space-8)', 'var(--space-4)'], 'the padding');
  same(FRAME_PAD_X, 64, 'the panels\' measure of it');
  await on('/explorer/concepts', {}, (app, tree) => same(byClass(tree(), 'explorer-wide').length, 1, 'a graph page'));
  await on('/explorer/setup', { answer: setup }, (app, tree) => same(byClass(tree(), 'explorer-wide').length, 0, 'Set up'));
});

test('PF10 [AC5]: no Explorer table has a least width, and no cell is kept on one line', () => {
  const wide = EX.filter((r) => /explorer-table-wide/.test(r.selector) && r.decls.some(([p]) => p === 'min-width'));
  const line = EX.filter((r) => /explorer-one-line/.test(r.selector) && r.decls.some(([p, v]) => p === 'white-space' && v === 'nowrap'));
  same([wide.length, line.length], [0, 0], 'rules');
});

test('PF11 [AC9]: a move that asks for the head of the concepts puts focus on the text under the title', async () => {
  for (const at of ['/explorer/concepts', `/explorer/concepts${IN}`]) {
    await on(`/explorer/concept/${keys.manuscript}`, { answer: concepts }, async (app, tree) => {
      app.router.go(at, { state: { focus: 'concepts-head' } }); await settle(app);
      const lead = all(one(tree(), 'explorer-side'), (n) => n.type === 'p' && flat(n) === WORDS.CP1)[0];
      same([lead.props.tabIndex, app.doc.activeElement === lead.props.ref.current], [-1, true], at);
    });
  }
});

test('PF12 [AC8]: the four choices are one woven list, in a tapestry as well, and so are a tapestry\'s rows', async () => {
  for (const at of ['/explorer/concepts', `/explorer/concepts${IN}`]) {
    await on(at, { answer: concepts }, async (app, tree) => {
      await settle(app);
      const stack = one(one(tree(), 'explorer-side'), 'explorer-choices');
      assert(has(stack, 'explorer-woven') && has(stack, 'explorer-choices-stacked'), `${at}: the choices' classes`);
      same([byClass(stack, 'skin-loom').length, byClass(one(tree(), 'explorer-columns-main'), 'skin-loom').length], [1, 1], `${at}: drawings`);
    });
  }
  assert(!/asKey/.test(read('ui/src/pages/explorer/ConceptsTable.jsx') + read('ui/src/pages/explorer/TapestryConceptsTable.jsx')), 'one list, so a thread runs from a choice to the next');
});

test('PF13 [AC11, AC12]: the column is 332 px and 36 px from the content in Kilim, 300 px and 64 px in Linen; it goes over the content and becomes one column by the page\'s own classes and by no width of window; Kilim\'s content has no sheet and Linen\'s is one', () => {
  const K = rules('ui/src/skins/kilim.css'); const L = rules('ui/src/skins/linen.css');
  const at = (n) => `[data-skin="${n}"] .explorer`;
  same([decl(K, at(1), '--side-w'), decl(K, at(1), '--side-gap'), decl(L, at(2), '--side-w'), decl(L, at(2), '--side-gap')], ['332px', '36px', '300px', '64px'], 'measures');
  same(decl(EX, '.explorer .explorer-columns', 'grid-template-columns'), 'var(--side-w) minmax(0, 1fr)', 'wide');
  same(decl(EX, '.explorer .explorer-columns-over', 'display'), 'block', 'over the content');
  same(decl(EX, '.explorer .explorer-columns-over .explorer-side-controlled', 'grid-template-columns'), 'minmax(0, 1fr) minmax(0, 1fr)', 'two columns over the content');
  same(decl(EX, '.explorer .explorer-columns-one .explorer-side-controlled', 'display'), 'block', 'one column');
  same(decl(L, `${at(2)} .explorer-columns-one .explorer-columns-main`, 'padding'), '14px', 'Linen\'s sheet in one column');
  same([...EX, ...K, ...L].filter((r) => /explorer-(side|columns|lead)/.test(r.selector) && /width/.test(r.context || '')).map((r) => `${r.context} ${r.selector}`), [], 'rules that read the window');
  same(decl(L, `${at(2)} .explorer-columns-main`, 'background'), 'var(--tp-bar)', 'Linen\'s sheet');
  same(decl(K, `${at(1)} .explorer-columns-main`, 'background'), undefined, 'Kilim has none');
  const hides = [...EX, ...K, ...L].filter((r) => /explorer-(side|columns|page-line)/.test(r.selector) && r.decls.some(([p, v]) => p === 'display' && v === 'none'));
  same(hides.map((r) => r.selector), [], 'nothing is hidden');
});

test('PF14: under the pointer the graph picker\'s words keep the ink of the bar in Kilim, where a text control elsewhere takes the ink of the page', () => {
  same(decl(rules('ui/src/skins/kilim.css'), '[data-skin="1"] .explorer .explorer-context-row .explorer-picker-btn:hover:not(:disabled)', 'color'), 'var(--tp-on-block)', 'the ink');
});

test('PF15 [AC3]: the picker and the search box stand in one part of row two, which goes under the tabs whole, by the room its words and a field of 240 px need and by no width of window', async () => {
  for (const at of ['/explorer/concepts', `/explorer/concepts${IN}`, `/explorer/node/${keys.manuscript}`]) {
    await on(at, { answer: concepts }, (app, tree) => {
      const row = one(tree(), 'explorer-context-row'); const tools = one(row, 'explorer-context-tools');
      same([order(tools, ROW), all(row, (n) => n.type === 'nav').length], [['picker', 'search'], 1], at);
    });
  }
  same([decl(EX, '.explorer .explorer-context-row', 'flex-wrap'), decl(EX, '.explorer .explorer-context-tools', 'flex'), decl(EX, '.explorer .explorer-context-tools', 'flex-wrap')], ['wrap', '1 1 auto', undefined], 'how the row flows');
  same([decl(EX, '.explorer .explorer-search-input', 'min-width'), decl(EX, '.explorer .explorer-search-label', 'max-width')], ['var(--basis-pane)', undefined], 'the field and its label');
  const byWindow = EX.filter((r) => /explorer-context-(row|tools)|explorer-picker-wrap/.test(r.selector) && /max-width:\s*999px/.test(r.context || ''));
  same(byWindow.map((r) => r.selector), [], 'rules that wait for 999 px');
});

async function run() {
  let pass = 0; const failures = [];
  for (const t of tests) {
    try { await t.fn(); pass += 1; } catch (err) { failures.push({ test: t.name, message: err.message || String(err) }); console.error(`  FAIL: ${t.name}\n    ${err.message}`); }
  }
  console.log(`tapestry-explorer-page-frame: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
module.exports = { run };
