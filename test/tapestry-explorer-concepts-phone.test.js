'use strict';
/**
 * tapestry-explorer-finish #14 (ADR tapestry-explorer-finish/0009): the concepts page on a phone.
 *
 * Stack-free. The whole Explorer is rendered at a width of window as the tapestry suite renders it, the two measures are
 * plain functions, and the sheets are parsed with appearance-setting's parseCss. What only a browser can say (that a bar
 * fits, that a tab is in view, that the row and the sheet are) is in the test plan.
 *
 *   CP1  [AC1]       every state of the page has the mark that lets it go below 760 px, and no other page of a graph has
 *   CP2  [AC2, AC3]  the bar on a phone: tabs in one row that scrolls, then the picker and the search
 *   CP3  [AC2]       how far the row of tabs scrolls to show the current one
 *   CP4  [AC4, AC5]  a row folded into one bar, and the table a screen reader meets
 *   CP5  [AC4]       what is missing or still being read, in a bar
 *   CP6  [AC4]       where a row folds and where it does not
 *   CP7  [AC5]       every order can be chosen
 *   CP8  [AC6]       no scroll box of its own
 *   CP9  [AC7]       the sheet: where focus goes, Escape, and another row
 *   CP10 [AC7]       how far the window scrolls to show the row and the sheet
 *   CP11 [AC8]       a wider window has the preview it had
 *   CP12 [AC10]      the heading that sorts, its arrow and its words
 *   CP13 [AC2]       nothing watches a row of tabs that has gone
 *   CP14 [AC4]       "Preview" where a bar is too narrow for it to stand beside the name
 *   CP15 [AC7, AC8]  the sheet closes when the rows under it change, and where focus is then
 *   CP16 [AC2]       a bar too narrow for its links, which wrap and stay on its ground
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { headingWords, orderWords, arrow } = require('./helpers/sortHeading');
const { WORDS } = require('../src/lib/explorerWords.js');
const panels = require('../src/lib/explorerPanels.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const settle = async (app) => { await new Promise((r) => setTimeout(r, 10)); await app.env.settle(); };

const IN = `?graph=${keys.physics}`;
const own = physicsPayload().concepts;
/** The whole graph's concepts, with what a row can lack. */
const rows = (n = 0) => [
  ...own,
  { ...own[0], tapestryKey: 'k-old', name: 'an old one', retired: '2026-12-01', description: null, counts: { sets: 1, properties: 1, elements: 1234567 }, placement: { reading: 'under-none', chain: [], steps: [] } },
  { ...own[0], tapestryKey: 'k-none', name: null, description: null },
  ...Array.from({ length: n }, (_, i) => ({ ...own[0], tapestryKey: `k-${i}`, name: `zebra ${i}` })),
];
const concepts = (over = () => null, n = 0) => (s) => {
  const given = over(s);
  if (given) return given;
  return s.includes('/graph/list-concepts')
    ? jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, kept: 4, leftOut: 0, counted: true, cursor: null, word: keys.word, concepts: rows(n) } })
    : null;
};
async function on(start, opts, fn) {
  const app = await mountExplorer({ start, width: 390, answer: concepts(), ...opts });
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}
const phone = (tree) => all(tree, (n) => n.props && n.props['data-explorer-phone'] !== undefined).length;
const table = (tree) => byClass(tree, 'explorer-table')[0];
const bars = (tree) => all(all(table(tree), (n) => n.type === 'tbody')[0], (n) => n.type === 'tr');
const cells = (tr) => tr.children.filter((c) => c && typeof c === 'object');
const reads = (tr) => cells(tr).map(flat);
const barOf = (tree, words) => { const found = bars(tree).filter((r) => flat(cells(r)[0]).startsWith(words)); same(found.length, 1, `one bar for ${words}`); return found[0]; };

const EX = parseCss(read('ui/src/pages/explorer/explorer.css'));
const decl = (selector, prop, context = '') => {
  let out;
  for (const r of EX) if (r.selector === selector && (context ? String(r.context || '').includes(context) : !r.context)) for (const [p, v] of r.decls) if (p === prop) out = v;
  return out;
};

test('CP1 [AC1]: the concepts page has the mark in each of its states, for the whole graph and for a tapestry, a concept\'s page and the picture have it too, and the other pages of a graph have none', async () => {
  const held = (part) => concepts((s) => (s.includes(part) ? new Promise(() => {}) : null));
  const states = {
    'the whole graph': ['/explorer/concepts', {}],
    'a tapestry': [`/explorer/concepts${IN}`, {}],
    reading: ['/explorer/concepts', { answer: held('/graph/list-concepts') }],
    'could not read': ['/explorer/concepts', { answer: concepts((s) => (s.includes('/graph/list-concepts') ? jsonResp(500, { success: false }) : null)) }],
    'graph not reached': ['/explorer/concepts', { answer: concepts((s) => (s.includes('/graph/list-concepts') ? jsonResp(503, { success: false, error: 'neo4j unavailable', code: 'service-unavailable' }) : null)) }],
    'no concepts': [`/explorer/concepts?graph=${keys.empty}`, {}],
    'a tapestry being read': [`/explorer/concepts${IN}`, { answer: held('/graph/describe-tapestry') }],
    'a key that finds nothing': [`/explorer/concepts?graph=${keys.missing}`, {}],
    'a tapestry that could not be read': [`/explorer/concepts?graph=${keys.error}`, {}],
    'a tapestry whose graph was not reached': [`/explorer/concepts?graph=${keys.down}`, {}],
  };
  for (const [name, [at, opts]] of Object.entries(states)) await on(at, opts, (app, tree) => same(phone(tree()), 1, name));
  for (const at of ['/explorer/nodes']) {
    await on(at, {}, (app, tree) => same(phone(tree()), 1, at));
  }
  for (const at of ['/explorer/health-audit', '/explorer/search?q=photon']) {
    await on(at, {}, (app, tree) => same(phone(tree()), 0, at));
  }
  await on(`/explorer/concept/${keys.manuscript}`, {}, (app, tree) => same(phone(tree()), 1, 'a concept'));
  await on('/explorer/picture', {}, (app, tree) => same(phone(tree()), 1, 'the picture'));
  same(decl('.explorer .explorer-phone-page', 'display'), 'contents', 'the element moves no block of the page');
});

test('CP2 [AC2, AC3]: on a page with the mark the tabs are one row that scrolls sideways, and the picker and the search part where they do not fit, by rules no other page takes', () => {
  const at = '.explorer.explorer-wide:has([data-explorer-phone])';
  const NARROW = 'max-width: 860px';
  same([decl(`${at} .explorer-context-row .explorer-tabs`, 'flex-wrap', NARROW), decl(`${at} .explorer-context-row .explorer-tabs`, 'overflow-x', NARROW)], ['nowrap', 'auto'], 'the tabs');
  same(decl(`${at} .explorer-context-row .explorer-tab`, 'flex', NARROW), '1 0 auto', 'no tab is squeezed');
  same(decl(`${at} .explorer-context-tools`, 'flex-wrap', NARROW), 'wrap', 'the picker and the search');
  same(decl(`${at} .explorer-search-field`, 'flex-wrap', NARROW), 'wrap', 'the label and the field');
  same(decl(`${at} .explorer-search-field`, 'gap', NARROW), 'var(--space-2)', 'a label over its field stands clear of it');
  same(decl('.explorer', 'min-width'), '760px', 'the least width of every other page');
});

test('CP3 [AC2]: the row of tabs scrolls so that the current tab is in its middle, and no further than its ends', () => {
  const { tabScroll } = panels;
  // A row 300 px wide that holds 700 px of tabs.
  same(tabScroll({ width: 300, content: 700, left: 0, tab: 100 }), 0, 'the first tab');
  same(tabScroll({ width: 300, content: 700, left: 300, tab: 100 }), 200, 'one in the middle');
  same(tabScroll({ width: 300, content: 700, left: 600, tab: 100 }), 400, 'the last tab');
  same(tabScroll({ width: 800, content: 700, left: 600, tab: 100 }), 0, 'a row that fits');
});

test('CP4 [AC4, AC5]: a folded row reads its name, the three counts in words, where the concept sits, and "Preview"; the table names its roles, and its rows are still the body\'s own', async () => {
  await on('/explorer/concepts', {}, (app, tree) => {
    const t = table(tree());
    assert(has(t, 'explorer-table-folded'), 'the table is folded');
    same(reads(barOf(tree(), 'physics glossary entry')), ['physics glossary entry', '1 set', '0 properties', '1 element', 'Under word', 'Preview'], 'a bar');
    same(reads(barOf(tree(), 'physics manuscript')).slice(1, 4), ['2 sets', '2 properties', '1 element'], 'counts of two');
    same(reads(barOf(tree(), 'an old one')).slice(1, 5), ['1 set', '1 property', '1,234,567 elements', 'Under no other concept. Outside the concept word'], 'seven figures, and under none');
    const role = (n) => n.props.role;
    same([role(t), t.children.filter((c) => c && c.type).map(role)], ['table', ['rowgroup', 'rowgroup']], 'the table');
    const [head] = all(t, (n) => n.type === 'thead'); const headRow = all(head, (n) => n.type === 'tr')[0];
    same([role(headRow), [...new Set(cells(headRow).map(role))]], ['row', ['columnheader']], 'its headings');
    for (const r of bars(tree())) same([role(r), cells(r).map(role)], ['row', ['rowheader', 'cell', 'cell', 'cell', 'cell', 'cell']], 'a row');
    same(all(headRow, (n) => n.type === 'th' && n.props.style).length, 0, 'no width of a column');
    same(all(tree(), (n) => n.type === 'svg' && has(n, 'skin-loom')).length, 2, 'the threads of the rows and of the choices');
  });
  await on(`/explorer/concepts${IN}`, {}, (app, tree) => same(reads(barOf(tree(), 'physics manuscript')), ['physics manuscript', '2 sets', '2 properties', '1 element', 'Under word', 'Preview'], 'a tapestry\'s'));
});

test('CP5 [AC4]: a bar still shows "retired", "no name of its own", the triangle and its description, a waiting bar for what is being read, and what could not be counted or read after its heading', async () => {
  await on('/explorer/concepts', {}, async (app, tree) => {
    same(flat(cells(barOf(tree(), 'an old one'))[0]), `an old one ${WORDS.CH505}`, 'a retired concept');
    barOf(tree(), WORDS.X84);
    const triangle = (r) => byClass(r, 'explorer-triangle');
    same([triangle(barOf(tree(), 'physics glossary')).length, triangle(barOf(tree(), 'an old one')).length], [1, 0], 'triangles');
    await press(app.env, triangle(barOf(tree(), 'physics glossary'))[0]);
    same(flat(byClass(cells(barOf(tree(), 'physics glossary'))[0], 'explorer-description-box')[0]), 'Glossary entries.', 'the description is in the bar');
  });
  // Each count cell has its words, for a screen reader that reads it under its heading; `seen` is what stands in view.
  const counted = (r, seen, what) => {
    const three = cells(r).slice(1, 4);
    const hidden = three.map((c) => byClass(c, 'explorer-sr-only').map(flat).join(''));
    same(three.map((c, i) => (hidden[i] === flat(c) ? '' : flat(c))), seen, `${what}, in view`);
    same(hidden, seen.map((w) => (w === '' ? WORDS.X40[0] : '')), `${what}, out of view`);
  };
  const bare = rows().map(({ counts, placement, ...r }) => r);
  const names = (then) => (s) => {
    if (!s.includes('/graph/list-concepts')) return null;
    if (/counts=|placement=/.test(s)) return then();
    return jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, kept: 4, leftOut: 0, cursor: null, word: keys.word, concepts: bare } });
  };
  await on('/explorer/concepts', { answer: names(() => new Promise(() => {})) }, (app, tree) => {
    const r = barOf(tree(), 'physics glossary');
    same([reads(r).slice(1, 5), cells(r).slice(1, 5).map((c) => byClass(c, 'explorer-bar').length)], [['sets', 'properties', 'elements', ''], [1, 1, 1, 1]], 'while it is read');
  });
  await on('/explorer/concepts', { answer: names(() => jsonResp(500, { success: false })) }, (app, tree) => {
    counted(barOf(tree(), 'physics glossary'), [WORDS.X40[0], '', ''], 'none of the three');
    same(reads(barOf(tree(), 'physics glossary'))[4], 'Sits under Not read', 'not read');
  });
  // A tapestry's list, and a row that lacks one count or two.
  const lacks = (counts) => (s) => (s.includes('/graph/describe-tapestry') ? jsonResp(200, { success: true, data: { ...physicsPayload(), concepts: own.map((c) => ({ ...c, counts })) } }) : null);
  for (const [counts, want] of [
    [null, ['Not counted', '', '']],
    [{ sets: null, properties: null, elements: null }, ['Not counted', '', '']],
    [{ sets: null, properties: 2, elements: null }, ['Sets Not counted', '2 properties', 'Elements Not counted']],
    [{ sets: 1, properties: 0, elements: null }, ['1 set', '0 properties', 'Elements Not counted']],
  ]) await on(`/explorer/concepts${IN}`, { answer: concepts(lacks(counts)) }, (app, tree) => counted(barOf(tree(), 'physics glossary'), want, show(counts)));
});

test('CP6 [AC4]: a row folds at 860 px and not at 861, not beside a docked preview, and in no other list', async () => {
  const folded = (tree) => byClass(tree, 'explorer-table-folded').length;
  for (const [width, want] of [[320, 1], [759, 1], [860, 1], [861, 0], [1440, 0]]) await on('/explorer/concepts', { width }, (app, tree) => same(folded(tree()), want, `${width}`));
  await on('/explorer/concepts', { width: 1100 }, async (app, tree) => {
    await press(app.env, all(tree(), (n) => n.type === 'button' && flat(n) === 'Preview')[0]);
    same([byClass(tree(), 'explorer-columns-over').length, byClass(tree(), 'explorer-columns-one').length, folded(tree())], [1, 0, 0], 'beside a docked preview the page stands as it did');
    same(reads(barOf(tree(), 'physics manuscript')).slice(1, 4), ['2', '2', '1'], 'its cells as they were');
    same(all(table(tree()), (n) => n.props.role).length, 0, 'and no role added');
  });
  await on(`/explorer/nodes${IN}`, {}, (app, tree) => same([byClass(tree(), 'explorer-table').length > 0, folded(tree())], [true, 1], 'the Nodes table'));
});

test('CP7 [AC5]: a folded list has a sort control for each of its five columns', async () => {
  await on('/explorer/concepts', {}, async (app, tree) => {
    const controls = () => byClass(table(tree()), 'explorer-sort');
    same(controls().map((b) => b.props['aria-label']), WORDS.X86.map((w, i) => (i ? `Sort by ${w}` : `Sort by ${w}, A to Z`)), 'the controls');
    await press(app.env, controls()[4]); await settle(app);
    same([app.router.location().search.includes('sort=sits-under'), all(table(tree()), (n) => n.type === 'th' && n.props['aria-sort']).map((n) => n.props['aria-sort'])], [true, ['ascending']], 'by "Sits under"');
  });
});

test('CP8 [AC6]: a folded list has no scroll box of its own', async () => {
  const at = '.explorer .explorer-scroll.explorer-scroll-folded';
  same([decl(at, 'overflow'), decl(at, 'max-height')], ['visible', 'none'], 'the box');
  await on('/explorer/concepts', {}, (app, tree) => same(byClass(tree(), 'explorer-scroll-folded').length, 1, 'the class'));
  await on('/explorer/concepts', { width: 1440 }, (app, tree) => same(byClass(tree(), 'explorer-scroll-folded').length, 0, 'a wide window'));
});

/** Press a row's "Preview" as a browser does, with the button as the event's own. */
async function preview(app, name) {
  const b = all(app.env.tree, (n) => n.type === 'button' && n.props['aria-label'] === `Preview ${name}`)[0];
  const button = { name, isConnected: true, focus() { app.doc.activeElement = button; }, closest: () => null };
  b.props.onClick({ currentTarget: button, preventDefault() {}, stopPropagation() {} });
  await settle(app);
  return button;
}
const closeOf = (tree) => all(byClass(tree, 'explorer-preview-panel')[0], (n) => n.type === 'button' && n.props['aria-label'] === WORDS.AN5)[0];

test('CP9 [AC7]: on a folded list the preview is a sheet; focus goes to "Close", and back to the row\'s "Preview" from "Close" and from Escape; another row\'s "Preview" moves it', async () => {
  for (const at of ['/explorer/concepts', `/explorer/concepts${IN}`]) {
    await on(at, {}, async (app, tree) => {
      const sheet = () => byClass(tree(), 'explorer-preview-panel');
      const first = await preview(app, 'physics glossary entry');
      same([sheet().length, has(sheet()[0], 'explorer-preview-sheet'), has(sheet()[0], 'explorer-panel-floating')], [1, true, false], 'a sheet, and no floating card');
      same(app.doc.activeElement === closeOf(tree()).props.ref.current, true, 'focus is on Close');
      await press(app.env, closeOf(tree())); await settle(app);
      same([sheet().length, app.doc.activeElement === first], [0, true], 'Close');
      const again = await preview(app, 'physics glossary entry');
      const other = await preview(app, 'physics manuscript');
      same([sheet().length, sheet()[0].props['aria-label'], app.doc.activeElement === closeOf(tree()).props.ref.current], [1, 'physics manuscript', true], 'another row');
      app.win.dispatch('keydown', { key: 'Escape' }); await settle(app);
      same([sheet().length, app.doc.activeElement === other, app.doc.activeElement === again], [0, true, false], 'Escape');
    });
  }
});

test('CP10 [AC7]: the window scrolls only when the row and the sheet are not both in view, and the row never goes under the bar', () => {
  const { sheetScroll } = panels;
  const at = (o) => sheetScroll({ bar: 64, height: 800, gap: 8, ...o });
  same(at({ top: 200, bottom: 700 }), 0, 'both in view');
  same(at({ top: 500, bottom: 1000 }), 208, 'the sheet ends below the window');
  same(at({ top: 500, bottom: 1600 }), 428, 'a sheet longer than the window: the row stops under the bar');
  same(at({ top: 40, bottom: 500 }), -32, 'a row under the bar');
});

test('CP11 [AC8]: in a window of 861 px or more the preview is the card or the column it was, focus stays where it was when it opens, and goes to the pressed "Preview" when it closes', async () => {
  for (const [width, floating] of [[861, true], [1023, true], [1024, false], [1440, false]]) {
    await on('/explorer/concepts', { width }, async (app, tree) => {
      const before = app.doc.activeElement;
      const pressed = await preview(app, 'physics manuscript');
      const p = byClass(tree(), 'explorer-preview-panel')[0];
      same([p.props.className, app.doc.activeElement === before], [`explorer-card explorer-preview-panel${floating ? ' explorer-panel-floating' : ''}`, true], `${width}`);
      await press(app.env, closeOf(tree())); await settle(app);
      same([byClass(tree(), 'explorer-preview-panel').length, app.doc.activeElement === pressed], [0, true], `${width}, closed`);
    });
  }
  await on(`/explorer/nodes${IN}`, {}, async (app, tree) => {
    await press(app.env, all(tree(), (n) => n.type === 'button' && flat(n) === 'Preview')[0]);
    same(byClass(tree(), 'explorer-preview-panel').map((p) => [has(p, 'explorer-preview-sheet'), has(p, 'explorer-panel-floating')]), [[false, true]], 'another page keeps the floating card');
  });
});

test('CP12 [AC10]: the heading is the button: its words, an arrow, and the order\'s words only where an arrow can\'t say them; an arrow shows at rest on the sorted column alone', async () => {
  const cellsOf = (tree) => all(tree, (n) => n.type === 'th' && n.props.scope === 'col' && byClass(n, 'explorer-sort').length > 0);
  await on('/explorer/concepts', { width: 1440 }, (app, tree) => {
    for (const th of cellsOf(tree())) {
      const [b] = all(th, (n) => n.type === 'button');
      same([all(th, (n) => n.type === 'button').length, flat(th), flat(b), headingWords(b), orderWords(b)], [1, headingWords(b), headingWords(b), headingWords(b), null], flat(th));
      same(byClass(b, 'explorer-sort-arrow').map((a) => a.props['aria-hidden']), ['true'], 'a drawing a screen reader is not told of');
    }
    same(cellsOf(tree()).map((th) => arrow(th)), ['up', 'up', 'up', 'up', 'up'], 'each points the way a first press sorts');
  });
  const arrowAt = (selector) => decl(selector, 'opacity');
  same([arrowAt('.explorer .explorer-sort-arrow'), arrowAt('.explorer .explorer-sort:hover .explorer-sort-arrow'), arrowAt('.explorer .explorer-sort:focus-visible .explorer-sort-arrow'), arrowAt('.explorer th[aria-sort] .explorer-sort .explorer-sort-arrow')], ['0', '0.5', '0.5', '1'], 'when an arrow shows');
  same(decl('.explorer .explorer-sort-arrow-down', 'transform'), 'rotate(180deg)', 'the reverse');
  // Beside a docked preview a heading has less room than its words and its arrow take on one line.
const [, narrow] = read('ui/src/pages/explorer/explorer.css').match(/\n@container \(max-width: 900px\) \{\n([\s\S]*?)\n\}/);
  same([/\.explorer-heading \{\s*white-space: normal;/.test(narrow), /\.explorer-sort \{\s*flex-wrap: wrap;/.test(narrow)], [true, true], 'in a narrow box the words break and the arrow goes under them');
});

test('CP13 [AC2]: once an address turns out to hold no tapestry its tabs are gone, and nothing watches their row any more', async () => {
  const tab = { getBoundingClientRect: () => ({ left: 0, width: 80 }) };
  const tabs = (tree) => byClass(tree, 'explorer-tabs')[0];
  const watching = new Set();
  class Observer { observe(node) { if (node === tab) watching.add(this); } unobserve() {} disconnect() { watching.delete(this); } }
  const slow = concepts((s) => (s.includes('/graph/describe-tapestry') ? new Promise((done) => { answerNow = () => done(jsonResp(404, { success: false, error: 'not found', code: 'not-found' })); }) : null));
  let answerNow;
  await on(`/explorer/concepts?graph=${keys.missing}`, { answer: slow, observer: Observer, currentTab: tab }, async (app, tree) => {
    same([!!tabs(tree()), watching.size], [true, 1], 'while the tapestry is read');
    answerNow();
    await settle(app);
    same([!!tabs(tree()), watching.size], [false, 0], 'once it is not found');
  });
});

test('CP14 [AC4]: under 280 px, as a phone zoomed to 200% is, "Preview" is the last line of its bar and takes no room beside the name', () => {
  const NARROW = 'max-width: 279px';
  const preview = '.explorer .explorer-table.explorer-table-folded tbody .explorer-cell-preview';
  same([decl(preview, 'position'), decl(preview, 'position', NARROW)], ['absolute', 'static'], 'the button');
  same(decl('.explorer .explorer-table-folded .explorer-name-line', 'padding-right', NARROW), '0', 'the name');
});

test('CP15 [AC7, AC8]: another order, page, filter or choice closes the sheet and leaves focus where it was; an order that arrives late closes it too, and focus in it goes to that order\'s heading; a wide window keeps the preview then', async () => {
  const open = (tree) => byClass(tree(), 'explorer-preview-panel').length;
  const button = (tree, name) => all(tree(), (n) => n.type === 'button' && (n.props['aria-label'] === name || flat(n) === name))[0];
  const elsewhere = { focus() {}, isConnected: true };
  const changes = {
    order: (app, tree) => press(app.env, button(tree, 'Sort by Sets')),
    page: (app, tree) => press(app.env, button(tree, WORDS.X71[1])),
    choice: (app, tree) => press(app.env, byClass(tree(), 'explorer-choice').filter((c) => c.props['aria-pressed'] === false && !c.props.disabled)[0]),
    filter: async (app, tree) => { all(tree(), (n) => n.type === 'input' && !has(n, 'explorer-search-input') && n.props.value === '')[0].props.onChange({ target: { value: 'zebra' } }); },
  };
  for (const [name, change] of Object.entries(changes)) {
    await on('/explorer/concepts', { answer: concepts(() => null, 40) }, async (app, tree) => {
      await preview(app, 'an old one');
      same(open(tree), 1, `${name}: a sheet`);
      app.doc.activeElement = elsewhere;
      await change(app, tree); await settle(app);
      same([open(tree), app.doc.activeElement === elsewhere], [0, true], name);
    });
  }
  // A sort by a count waits for the counts, and the rows move when they arrive.
  for (const [width, left] of [[390, 0], [1440, 1]]) {
    let arrive;
    const bare = rows(3).map(({ counts, placement, ...r }) => r);
    const late = concepts((s) => {
      if (!s.includes('/graph/list-concepts')) return null;
      if (/counts=/.test(s)) return new Promise((done) => { arrive = () => done(jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, kept: 4, leftOut: 0, counted: true, cursor: null, word: keys.word, concepts: rows(3) } })); });
      return /placement=/.test(s) ? null : jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, kept: 4, leftOut: 0, cursor: null, word: keys.word, concepts: bare } });
    });
    await on('/explorer/concepts', { width, answer: late }, async (app, tree) => {
      await press(app.env, button(tree, 'Sort by Sets')); await settle(app);
      await preview(app, 'an old one');
      same(open(tree), 1, `${width}: open while the counts are read`);
      arrive(); await settle(app);
      same(open(tree), left, `${width}: once the rows have moved`);
    });
  }
});

test('CP16 [AC2]: under 280 px the first row of the bar takes a second line, so no link stands outside the bar on the page\'s ground', () => {
  const at = '.explorer.explorer-wide:has([data-explorer-phone]) .brain-top-bar';
  const NARROW = 'max-width: 279px';
  same([decl(at, 'height', NARROW), decl(`${at} .brain-top-bar-inner`, 'height', NARROW), decl(`${at} .brain-top-bar-inner`, 'flex-wrap', NARROW)], ['auto', 'auto', 'wrap'], 'the bar is as high as its lines');
  same(decl(`${at} .brain-top-bar-nav`, 'display', NARROW), 'contents', 'each link takes a place of its own');
});

async function run() {
  let pass = 0; const failures = [];
  for (const t of tests) {
    try { await t.fn(); pass += 1; } catch (err) { failures.push({ test: t.name, message: err.message || String(err) }); console.error(`  FAIL: ${t.name}\n    ${err.message}`); }
  }
  console.log(`tapestry-explorer-concepts-phone: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
module.exports = { run };
