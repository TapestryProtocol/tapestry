'use strict';
/**
 * tapestry-explorer-finish #18 (ADR tapestry-explorer-finish/0010): a concept and a word in two columns, down to a phone.
 *
 * Stack-free. The whole Explorer is rendered at a width of window as the tapestry suite renders it.
 * What only a browser can say (that a tab's words fit, that a table scrolls
 * and the page does not) is in the test plan.
 *
 *   CC1  [AC1]  the left column of a concept, of a concept with no superset, of a word and of a word's Advanced
 *   CC2  [AC1]  the tab in view, and a press on another
 *   CC3  [AC1]  the rename form stands in the content and keeps what was typed when the tabs' counts arrive
 *   CC4  [AC2]  the counts on the tabs, and the reads that were sent
 *   CC5  [AC3]  the heading, the line and the button over a tab's rows, then "Tree" and "Table", then the rows
 *   CC6  [AC4]  the facts beside the rest, after it in the document
 *   CC7  [AC5]  the list in the place of the name and the tabs, and where focus goes
 *   CC8  [AC6]  the list as a sheet in one column, "Close" and Escape
 *   CC9  [AC7]  the mark, and the boxes that scroll
 *   CC10 [AC8]  a node that is no word keeps its head and its row of tabs
 *   CC11 [AC1]  every state of a page has the trail once
 *   CC12 [AC7]  a row's preview in one column is a sheet
 *   CC13 [AC9]  a docked preview leaves the name and the tabs where they stand
 *   CC15 [AC11] more than four tabs beside the name stand two in a row
 *   CC14 [AC10] what a row opens under itself is as wide as the box, and stays while the table scrolls
 */

const fs = require('fs');
const path = require('path');
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WORDS, fill } = require('../src/lib/explorerWords.js');
const { GRAPHICAL_WORDS } = require('../src/lib/explorerConceptGraph.js');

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
const one = (tree, c) => { const found = byClass(tree, c); assert(found.length === 1, `one .${c}; got ${found.length}`); return found[0]; };
const settle = async (app) => { await new Promise((r) => setTimeout(r, 15)); await app.env.settle(); };
const button = (tree, words) => all(tree, (n) => n.type === 'button' && flat(n) === words)[0];
const plain = (s) => s.replace(/\*\*/g, '');

const k = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DOG = k(10); const BARE = k(12); const ROVER = k(20); const SPOT = k(21); const TAG = k(60); const SCHEMA = k(30); const SUP = k(31);
const conceptRow = (over = {}) => ({
  tapestryKey: DOG, name: 'dog', names: { singular: 'dog', plural: 'dogs' }, description: 'A domesticated canine.', hasSuperset: true, own: true, firmware: false, nameKeyed: false, authorAs: 'assistant',
  counts: { elements: 1234567, sets: 2, properties: 1, leftOut: 0 }, placement: { reading: 'reaches-word', chain: [], steps: [] }, ...over,
});
const POV = { name: 'everyone' };
const ok = (data) => jsonResp(200, { success: true, data });
const wordRow = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });
/** A stand-in graph: `over(url)` answers first. Each url read is kept in `sent`. */
const graph = (over = () => null, sent = []) => (s) => {
  if (!s.includes('/graph/')) return null;
  const u = new URL(s, 'https://x.example'); const q = u.searchParams; const op = u.pathname.split('/').pop();
  sent.push(`${op}?${q}`);
  const given = over(op, q);
  if (given) return given;
  switch (op) {
    case 'list-concepts': {
      const at = q.get('concept');
      const rows = at === BARE ? [conceptRow({ tapestryKey: BARE, name: 'orphan', hasSuperset: false, placement: { reading: 'no-superset', chain: [], steps: [] } })] : [conceptRow()];
      return ok({ pov: POV, concepts: rows, total: 1, cursor: null, word: k(2) });
    }
    case 'list-elements': return ok({ pov: POV, elements: [ROVER, SPOT].map((e, i) => ({ ...wordRow(e, ['Rover', 'Spot'][i]), sets: [{ tapestryKey: SUP, name: 'superset for the concept of dogs' }] })), total: 2, cursor: null, addRefused: null });
    case 'check-elements': return ok({ concept: DOG, schemas: [{ tapestryKey: SCHEMA, name: 'JSON schema for the concept of dogs' }], elements: [ROVER, SPOT].map((node) => ({ node, element: true, built: true, json: 'held', checks: [] })) });
    case 'list-sets': return ok({ pov: POV, sets: [{ ...wordRow(SUP, 'superset for the concept of dogs'), superset: true, inside: [], elements: 2 }, { ...wordRow(k(40), 'working dogs'), superset: false, inside: [{ tapestryKey: SUP, name: 'superset for the concept of dogs' }], elements: 1 }], total: 2, cursor: null });
    case 'list-set-links': return ok({ pov: POV, sets: [], total: 0, cursor: null });
    case 'list-properties': return ok({ pov: POV, properties: [{ ...wordRow(k(50), 'breed'), primary: false, type: 'string', required: true, parents: [{ tapestryKey: DOG, name: 'dog' }], valuesFrom: [] }], schemaFields: { read: true, withNoNode: [] }, total: 1, cursor: null });
    case 'describe-concept': return ok({ firmware: false, properties: [] });
    case 'describe-properties': return ok({ node: wordRow(DOG, 'dog'), author: { as: 'assistant', pubkey: null }, properties: [] });
    case 'describe-node': return ok({ node: wordRow(q.get('node'), 'dog'), author: { as: 'assistant', pubkey: null }, labels: [], tags: { total: 0, items: [] }, properties: [] });
    case 'list-core-nodes': return ok({ pov: POV, coreNodes: [{ role: 'conceptHeader', ...wordRow(DOG, 'dog') }, { role: 'superset', ...wordRow(SUP, 'superset for the concept of dogs') }], missing: [], total: 2, cursor: null });
    case 'list-concept-relationships': return ok({ pov: POV, relationships: [{ type: 'IS_THE_CONCEPT_FOR', from: { ...wordRow(DOG, 'dog'), element: false }, to: { ...wordRow(SUP, 'superset for the concept of dogs'), element: false }, listedBy: [], classThread: true }], total: 1, cursor: null });
    case 'list-node-relationships': { const row = { type: 'IS_A_FRIEND_OF', from: ROVER, to: SPOT, node: { ...wordRow(SPOT, 'Spot'), kind: 'word', isWord: true } }; const none = { total: 0, matched: 0, offset: 0, relationships: [] }; return ok({ node: wordRow(ROVER, 'Rover'), pov: POV, types: [{ type: row.type, count: 1, out: 1, in: 0 }], tagCount: 0, hasAuthor: false, out: { total: 1, matched: 1, offset: 0, relationships: [row] }, in: none }); }
    case 'list-tapestries': return ok({ pov: POV, tapestries: [], total: 0, cursor: null });
    case 'list-validation-nodes':
      if (q.get('node') === TAG) return ok({ pov: POV, node: wordRow(TAG, null), concepts: [], validationNodes: [], place: null, tapestry: false, relationshipRecord: false });
      return ok({ pov: POV, node: wordRow(q.get('node'), q.get('node') === ROVER ? 'Rover' : 'Spot'), concepts: [{ tapestryKey: DOG, name: 'dog', key: 'dog' }], validationNodes: [{ tapestryKey: SCHEMA, name: 'JSON schema for the concept of dogs', concept: DOG }], place: null, tapestry: false, relationshipRecord: false });
    case 'check-node': return ok({ node: q.get('node'), pov: POV, built: true, json: 'held', checks: [{ schema: { tapestryKey: SCHEMA, name: 'JSON schema for the concept of dogs' }, concept: { tapestryKey: DOG, name: 'dog', key: 'dog' }, outcome: 'passes', cause: null, problem: null, findings: [] }] });
    case 'list-node-concepts': return ok({ node: q.get('node'), pov: POV, concepts: [{ tapestryKey: DOG, name: 'dog', key: 'dog', sets: [{ tapestryKey: SUP, name: 'superset for the concept of dogs' }] }], wordTypes: ['word', 'dog'] });
    case 'describe-non-word': return ok({ node: wordRow(TAG, null), kind: 'tag-node', workedOutName: 'json tag node of Rover', pov: POV, tag: { type: 'json', value: '{}', belongsTo: { tapestryKey: ROVER, name: 'Rover' } } });
    default: return null;
  }
};
async function on(start, opts, fn) {
  const sent = [];
  const app = await mountExplorer({ start, width: 1440, ...opts, answer: graph(opts.over, sent) });
  app.sent = sent;
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}
const CONCEPT = `/explorer/concept/${DOG}`; const WORD = `/explorer/node/${ROVER}?from=${DOG}`;
const listed = `/explorer/node/${ROVER}?from=${DOG}&route=${encodeURIComponent(`c-${DOG}.elements`)}`;
const side = (tree) => one(tree, 'explorer-side'); const main = (tree) => one(tree, 'explorer-columns-main');
const pageTabs = (tree) => all(side(tree), (n) => n.type === 'nav' && has(n, 'explorer-tabs'))[0];
const tabNames = (tree) => all(pageTabs(tree), (n) => n.type === 'a').map((a) => flat(byClass(a, 'explorer-tab-words')[0] || a));
const countOf = (tree, name) => { const a = all(pageTabs(tree), (n) => n.type === 'a' && flat(byClass(n, 'explorer-tab-words')[0] || n) === name)[0]; const c = byClass(a, 'explorer-tab-count')[0]; return c ? flat(c) : null; };
/** Which of `marks` ({ name: test }) `tree` holds, in document order. */
function order(tree, marks) {
  const out = [];
  all(tree, (n) => { for (const [name, is] of Object.entries(marks)) if (is(n)) out.push(name); return false; });
  return out;
}
const HEAD = {
  trail: (n) => has(n, 'explorer-trail'), copy: (n) => n.type === 'button' && flat(n) === WORDS.X13, title: (n) => n.type === 'h1', kind: (n) => has(n, 'explorer-kind-line'), tabs: (n) => n.type === 'nav' && has(n, 'explorer-tabs'),
};

test('CC1 [AC1]: the left column holds the trail, "Copy link", the title, what the head says and offers, and the tabs, on a concept, a concept with no superset, a word and a word\'s Advanced', async () => {
  const NINE = [...WORDS.X177, GRAPHICAL_WORDS.tab, WORDS.HA11];
  const cases = {
    concept: [CONCEPT, 'dog', NINE, [WORDS.K3.kind, fill(WORDS.CH12, { concept: 'dog' })]],
    'no superset': [`/explorer/concept/${BARE}`, 'orphan', WORDS.X178, [WORDS.K4, WORDS.X100, WORDS.X101]],
    word: [WORD, 'Rover', [WORDS.X126[0], WORDS.X126[1], GRAPHICAL_WORDS.tab, WORDS.X126[2]], [plain(fill(WORDS.X125, { concept: 'dog' }))]],
    advanced: [`/explorer/node/${ROVER}?advanced=properties`, 'Rover', WORDS.X198, [WORDS.X196, fill(WORDS.X197, { name: 'Rover' })]],
    'non-word': [`/explorer/node/${TAG}`, 'json tag node of Rover', [WORDS.X126[0], WORDS.X126[1], WORDS.X126[2]], [WORDS.K21]],
    'non-word advanced': [`/explorer/node/${TAG}?advanced=properties`, 'json tag node of Rover', null, [WORDS.X196, fill(WORDS.X197, { name: 'json tag node of Rover' })]],
  };
  for (const [name, [at, title, tabs, says]] of Object.entries(cases)) {
    await on(at, {}, (app, tree) => {
      const col = side(tree());
      same(order(col, HEAD), tabs ? ['trail', 'copy', 'title', 'kind', 'tabs'] : ['trail', 'copy', 'title', 'kind'], name);
      same(flat(all(col, (n) => n.type === 'h1')[0]), title, `${name}: the title`);
      if (tabs) same(tabNames(tree()), tabs, `${name}: the tabs`);
      else same(all(col, (n) => n.type === 'nav' && has(n, 'explorer-tabs')).length, 0, `${name}: no tab row`);
      for (const s of says) assert(flat(col).includes(s), `${name}: the column says ${show(s)}; got ${show(flat(col))}`);
      same([all(main(tree()), (n) => n.type === 'h1').length, byClass(main(tree()), 'explorer-page-line').length], [0, 0], `${name}: nothing of it in the content`);
    });
  }
});

test('CC2 [AC1]: the tab in view is announced as current, and a press on another opens its address and moves the mark', async () => {
  await on(CONCEPT, {}, async (app, tree) => {
    const current = () => all(pageTabs(tree()), (n) => n.type === 'a' && n.props['aria-current'] === 'page').map((a) => flat(byClass(a, 'explorer-tab-words')[0] || a));
    same(current(), [WORDS.X177[0]], 'Overview');
    await press(app.env, all(pageTabs(tree()), (n) => n.type === 'a')[3]); await settle(app);
    same([app.router.here(), current()], [`${CONCEPT}/properties`, [WORDS.X177[3]]], 'Properties');
  });
});

test('CC3 [AC1]: the rename form opens at the top of the content, its control stays in the column, and what was typed stays when the counts arrive', async () => {
  let answer; const wait = new Promise((r) => { answer = r; });
  const over = (op, q) => (op === 'list-concepts' && q.get('counts') ? wait : null);
  await on(CONCEPT, { over }, async (app, tree) => {
    const words = fill(WORDS.CH12, { concept: 'dog' });
    await press(app.env, button(side(tree()), words)); await settle(app);
    const field = () => all(main(tree()), (n) => n.type === 'input')[0];
    assert(field(), 'the form is in the content');
    assert(button(side(tree()), words).props['aria-expanded'] === true, 'its control is in the column, and open');
    field().props.onChange({ target: { value: 'hound' }, currentTarget: { value: 'hound' } }); await settle(app);
    same(countOf(tree(), WORDS.X177[1]), null, 'no count yet');
    answer(ok({ pov: POV, concepts: [conceptRow()], total: 1, cursor: null, word: k(2) })); await settle(app); await settle(app);
    same([countOf(tree(), WORDS.X177[1]), field().props.value], ['1,234,567', 'hound'], 'the count, and what was typed');
  });
});

test('CC4 [AC2]: a tab has a count once the page holds it, from the Overview or from the tab\'s own rows, and no read is sent for one', async () => {
  const counts = (tree) => [1, 2, 3].map((i) => countOf(tree, WORDS.X177[i]));
  await on(CONCEPT, {}, async (app, tree) => {
    same(counts(tree()), ['1,234,567', '2', '1'], 'on the Overview');
    same([0, 4, 5, 6].map((i) => countOf(tree(), WORDS.X177[i])), [null, null, null, null], 'the tabs with no count');
    await press(app.env, all(pageTabs(tree()), (n) => n.type === 'a')[1]); await settle(app); await settle(app);
    same(counts(tree()), ['2', '2', '1'], 'Elements has its own table\'s total');
  });
  await on(`${CONCEPT}/properties`, {}, async (app, tree) => {
    same(counts(tree()), [null, null, '1'], 'opened on Properties');
    same(app.sent.filter((s) => /counts=true|list-elements|list-sets/.test(s)), [], 'reads for a count');
  });
  await on(WORD, {}, (app, tree) => same(byClass(pageTabs(tree()), 'explorer-tab-count').length, 0, 'a word\'s tabs'));
});

test('CC5 [AC3]: over a tab\'s rows stand its name as a heading and its line, with its button in the same row; then "Tree" and "Table", then the rows', async () => {
  const cases = [
    ['elements', WORDS.X177[1], WORDS.CP3, WORDS.CH1], ['sets?view=table', WORDS.X177[2], WORDS.CP4, WORDS.CH10], ['properties', WORDS.X177[3], WORDS.CP5, WORDS.CH7],
    ['core', WORDS.X177[4], WORDS.CP6, null], ['relationships', WORDS.X177[5], WORDS.CP7, null],
  ];
  for (const [tab, name, line, words] of cases) {
    await on(`${CONCEPT}/${tab}`, {}, (app, tree) => {
      const head = one(main(tree()), 'explorer-tab-head');
      same([flat(all(head, (n) => n.type === 'h2')[0]), flat(byClass(head, 'explorer-lead')[0])], [name, plain(fill(line, { concept: 'dog' }))], tab);
      // The view of the sets draws its button into the head's own place; the renderer shows what a portal holds where the portal is.
      const place = byClass(head, 'explorer-tab-head-slot').length ? all(main(tree()), (n) => n.type === 'portal-stand-in' && n.props.into)[0] : head;
      same(all(place, (n) => n.type === 'button').map(flat), words ? [words] : [], `${tab}: its button`);
      same(flat(main(tree())).split(plain(fill(line, { concept: 'dog' }))).length, 2, `${tab}: its line stands once`);
      const seen = order(main(tree()), { head: (n) => has(n, 'explorer-tab-head'), views: (n) => has(n, 'explorer-sets-switch'), rows: (n) => has(n, 'explorer-table') });
      same(seen, tab.startsWith('sets') ? ['head', 'views', 'rows'] : ['head', 'rows'], `${tab}: the order`);
    });
  }
  await on(`${CONCEPT}/sets`, {}, (app, tree) => {
    same(order(main(tree()), { head: (n) => has(n, 'explorer-tab-head'), views: (n) => has(n, 'explorer-sets-switch'), tree: (n) => has(n, 'explorer-sets-workspace') }), ['head', 'views', 'tree'], 'Tree');
    same(all(one(main(tree()), 'explorer-tab-head'), (n) => n.type === 'h2').map(flat), [WORDS.X177[2]], 'Tree has the same heading');
  });
  await on(`/explorer/node/${ROVER}/relationships`, {}, (app, tree) => {
    const head = one(main(tree()), 'explorer-tab-head');
    same([flat(all(head, (n) => n.type === 'h2')[0]), flat(byClass(head, 'explorer-lead')[0])], [WORDS.X126[1], WORDS.CP8], 'a word\'s relationships');
  });
});

test('CC6 [AC4]: the facts of an Overview stand in a column of their own, after the rest in the document', async () => {
  const parts = { rest: (n) => has(n, 'explorer-split-rest'), facts: (n) => n.type === 'aside' && has(n, 'explorer-split-facts') };
  await on(CONCEPT, {}, (app, tree) => {
    same(order(one(main(tree()), 'explorer-split'), parts), ['rest', 'facts'], 'a concept');
    const facts = flat(one(tree(), 'explorer-split-facts')); const rest = flat(one(tree(), 'explorer-split-rest'));
    for (const s of [WORDS.X93[0], 'A domesticated canine.', '1,234,567', WORDS.X95]) assert(facts.includes(s), `the facts hold ${show(s)}; got ${show(facts)}`);
    assert(rest.includes(WORDS.X98[0]), 'the rest holds the tapestries');
  });
  await on(WORD, {}, (app, tree) => {
    same(order(one(main(tree()), 'explorer-split'), parts), ['rest', 'facts'], 'a word');
    assert(flat(one(tree(), 'explorer-split-rest')).includes(WORDS.X130[0]), 'the rest holds the validation nodes');
    const facts = flat(one(tree(), 'explorer-split-facts'));
    for (const s of [WORDS.L1, WORDS.X136]) assert(facts.includes(s), `the facts hold ${show(s)}; got ${show(facts)}`);
  });
  assert(/@container \(min-width: 760px\) \{\s*\.explorer \.explorer-split \{\s*grid-template-columns: minmax\(0, 1fr\) 280px;/.test(read('ui/src/pages/explorer/explorer.css')), 'the column of facts is 280 px, by the room of the content');
});

const list = (tree) => byClass(tree, 'explorer-list-panel');
const toggle = (tree) => byClass(tree, 'explorer-list-toggle')[0];
const closeOf = (tree) => all(list(tree)[0], (n) => n.type === 'button' && n.props['aria-label'] === WORDS.AN6)[0];

test('CC7 [AC5]: on a wide window the list takes the place of the name and the tabs; focus goes to "Close" and back to "Show list"; the list stays from row to row', async () => {
  for (const width of [1440, 1024]) {
    await on(listed, { width }, async (app, tree) => {
      same(list(tree()).length, 0, 'closed');
      await press(app.env, toggle(tree())); await settle(app);
      same([list(tree()).length, has(list(tree())[0], 'explorer-panel-floating'), has(list(tree())[0], 'explorer-list-sheet')], [1, false, false], `${width}: the list, in the page`);
      same([byClass(tree(), 'explorer-side').length, has(one(tree(), 'explorer-columns'), 'explorer-columns-listed')], [0, true], 'the column is put away');
      same(all(tree(), (n) => n.type === 'h1' && has(n, 'explorer-sr-only')).map(flat), ['Rover'], 'the page keeps its title');
      assert(app.doc.activeElement === closeOf(tree()).props.ref.current, 'focus is on "Close"');
      await press(app.env, all(list(tree())[0], (n) => n.type === 'a' && flat(n) === 'Spot')[0]); await settle(app);
      same([list(tree()).length, byClass(tree(), 'explorer-side').length], [1, 0], 'still there on the next word');
      await press(app.env, closeOf(tree())); await settle(app);
      same([list(tree()).length, byClass(tree(), 'explorer-side').length], [0, 1], 'closed again');
      assert(app.doc.activeElement === toggle(tree()).props.ref.current, 'focus is on "Show list"');
    });
  }
});

test('CC8 [AC6]: in one column the list is a sheet, with the column still there; "Close" and Escape put focus on "Show list"', async () => {
  await on(listed, { width: 390 }, async (app, tree) => {
    for (const how of ['close', 'escape']) {
      await press(app.env, toggle(tree())); await settle(app);
      same([list(tree()).length, has(list(tree())[0], 'explorer-list-sheet'), has(list(tree())[0], 'explorer-panel-floating'), byClass(tree(), 'explorer-side').length], [1, true, false, 1], `${how}: a sheet`);
      assert(app.doc.activeElement === closeOf(tree()).props.ref.current, `${how}: focus is on "Close"`);
      if (how === 'close') await press(app.env, closeOf(tree())); else app.win.dispatch('keydown', { key: 'Escape' });
      await settle(app);
      same(list(tree()).length, 0, how);
      assert(app.doc.activeElement === toggle(tree()).props.ref.current, `${how}: focus is on "Show list"`);
    }
  });
});

test('CC9 [AC7]: a concept and a word have the mark that lets them go below 760 px, in every tab; each box that scrolls sideways is a region named by its heading', async () => {
  const phone = (tree) => all(tree, (n) => n.props && n.props['data-explorer-phone'] !== undefined).length;
  for (const at of [CONCEPT, `${CONCEPT}/elements`, `${CONCEPT}/core`, `/explorer/concept/${BARE}`, WORD, `/explorer/node/${ROVER}/relationships`, `/explorer/node/${ROVER}?advanced=stored`, `/explorer/node/${TAG}`]) await on(at, { width: 390 }, (app, tree) => same(phone(tree()), 1, at));
  const src = (f) => read(`ui/src/pages/explorer/${f}`);
  for (const f of ['ExplorerTable.jsx', 'CoreNodesTable.jsx', 'WordRelationships.jsx', 'WordPartBlock.jsx', 'StoredJsonTab.jsx']) assert(/<ScrollBox\b/.test(src(f)), `${f} uses the box a keyboard reaches`);
  assert(/scrollWidth/.test(src('ScrollBox.jsx')) && /tabIndex/.test(src('ScrollBox.jsx')) && /aria-label/.test(src('ScrollBox.jsx')), 'the box takes focus only when it scrolls, and has a name');
});

test('CC10 [AC8]: a non-word node puts its head and tabs in the left column, and its Advanced puts its head there with no tab row', async () => {
  await on(`/explorer/node/${TAG}`, {}, (app, tree) => {
    const col = side(tree());
    same([byClass(tree(), 'explorer-side').length, byClass(tree(), 'explorer-trail').length], [1, 1], `/explorer/node/${TAG}`);
    assert(byClass(col, 'explorer-head').length === 1, 'non-word head sits in left column');
    assert(all(col, (n) => n.type === 'nav' && has(n, 'explorer-tabs')).length === 1, 'non-word tabs sit in left column');
  });
  await on(`/explorer/node/${TAG}?advanced=properties`, {}, (app, tree) => {
    const col = side(tree());
    same([byClass(tree(), 'explorer-side').length, byClass(tree(), 'explorer-trail').length], [1, 1], `/explorer/node/${TAG}?advanced=properties`);
    assert(byClass(col, 'explorer-head').length === 1, 'non-word Advanced head sits in left column');
    same(all(col, (n) => n.type === 'nav' && has(n, 'explorer-tabs')).length, 0, 'non-word Advanced has no tab row');
  });
});

test('CC11 [AC1]: reading, not read and not found each have the trail once, and one title at most', async () => {
  const never = () => new Promise(() => {}); const down = () => jsonResp(500, { success: false, error: 'no answer' });
  const none = () => jsonResp(404, { success: false, error: 'none', code: 'unknown-node' });
  for (const [name, answer] of Object.entries({ reading: never, failed: down, 'not found': none })) {
    for (const [at, op] of [[CONCEPT, 'list-concepts'], [WORD, 'list-validation-nodes']]) {
      await on(at, { over: (o) => (o === op || (name === 'not found' && o === 'describe-non-word') ? answer() : null) }, (app, tree) => {
        same([byClass(tree(), 'explorer-trail').length, all(tree(), (n) => n.type === 'h1').length], [1, 1], `${name}: ${op}`);
      });
    }
  }
});

const preview = async (app, tree, name) => {
  const b = all(tree(), (n) => n.type === 'button' && n.props['aria-label'] === fill(WORDS.AN1, { name }))[0];
  assert(b, `the preview button of ${name}`);
  b.props.onClick({ currentTarget: { isConnected: true, focus() {}, closest: () => null }, preventDefault() {}, stopPropagation() {} }); await settle(app);
};

test('CC12 [AC7]: a row\'s preview on a tab in one column is a sheet, and a floating card no more', async () => {
  await on(`${CONCEPT}/elements`, { width: 390 }, async (app, tree) => {
    await preview(app, tree, 'Rover');
    const p = one(tree(), 'explorer-preview-panel');
    same([has(p, 'explorer-preview-sheet'), has(p, 'explorer-panel-floating')], [true, false], 'the preview');
  });
});

test('CC13 [AC9]: a preview that docks beside a concept\'s or a word\'s page leaves the arrangement as it was', async () => {
  const stands = (tree) => String(one(tree, 'explorer-columns').props.className);
  for (const [at, first] of [[`${CONCEPT}/elements`, 'Rover'], [WORD.replace('?', '/relationships?'), 'IS_A_FRIEND_OF']]) {
    for (const [width, want] of [[1440, []], [1301, []], [1280, ['explorer-columns-over']], [1024, ['explorer-columns-over']]]) {
      await on(at, { width }, async (app, tree) => {
        const was = stands(tree());
        same(['explorer-columns-over', 'explorer-columns-one'].filter((c) => was.split(' ').includes(c)), want, `${at} at ${width}, with no preview`);
        await preview(app, tree, first);
        const p = one(tree(), 'explorer-preview-panel');
        same([has(p, 'explorer-preview-sheet'), has(p, 'explorer-panel-floating')], [false, false], `${at} at ${width}: the preview is docked`);
        same(stands(tree()), was, `${at} at ${width}: how the page stands with the preview docked`);
      });
    }
  }
  await on(listed.replace('?', '/relationships?'), { width: 1440 }, async (app, tree) => {
    await press(app.env, toggle(tree())); await settle(app);
    const was = String(list(tree())[0].props.className);
    await preview(app, tree, 'IS_A_FRIEND_OF');
    same([byClass(tree(), 'explorer-preview-panel').length, String(list(tree())[0].props.className)], [1, was], 'the list in the column\'s place, with the preview docked');
  });
});

test('CC14 [AC10]: every form or card a row opens in a row under it is marked, and on these pages it is as wide as the box and stays in place while the table scrolls', async () => {
  const dir = path.join(ROOT, 'ui/src/pages/explorer');
  const cells = fs.readdirSync(dir).filter((f) => f.endsWith('.jsx')).flatMap((f) => (read(`ui/src/pages/explorer/${f}`).match(/<td\b[^>]*colSpan[^>]*>/g) || []).map((td) => [f, td]));
  same(cells.map(([f]) => f), ['MoveRelationship.jsx', 'PropertiesTable.jsx', 'SetWhere.jsx', 'SetsTable.jsx'], 'the cells that span a table');
  for (const [f, td] of cells) assert(/className="explorer-row-under"/.test(td), `${f}: the cell has the mark; got ${td}`);
  const css = read('ui/src/pages/explorer/explorer.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (sel) => { const at = css.indexOf(`${sel} {`); assert(at >= 0, `a rule for ${sel}`); return css.slice(at, css.indexOf('}', at)); };
  const held = rule('.explorer .explorer-columns-tabs .explorer-table .explorer-row-under > *');
  for (const d of ['position: sticky', 'left: 0', 'box-sizing: border-box', 'width: 100cqi']) assert(held.includes(`${d};`), `what stands in it has ${d}; got ${held}`);
});

test('CC15 [AC11]: where the tabs stand beside the name, a concept\'s nine stand two in a row by the rule of one column, and the few of a word one under the other', async () => {
  const nav = [[CONCEPT, 9], [`/explorer/concept/${BARE}`, 2], [WORD, 4], [`/explorer/node/${ROVER}?advanced=properties`, 3]];
  for (const [at, n] of nav) await on(at, { width: 1280 }, (app, tree) => { same([tabNames(tree()).length, has(pageTabs(tree()), 'explorer-tabs-many')], [n, n > 4], at); assert(has(one(tree(), 'explorer-columns'), 'explorer-columns-over'), `${at}: the tabs stand beside the name`); });
  const css = read('ui/src/pages/explorer/explorer.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert(/\.explorer \.explorer-columns-over \.explorer-side \.explorer-tabs-many,\s*\.explorer \.explorer-columns-one \.explorer-side \.explorer-tabs \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);\s*\}/.test(css), 'one rule: five tabs or more beside the name, and any number in one column');
});

async function run() {
  let pass = 0; const failures = [];
  for (const t of tests) {
    try { await t.fn(); pass += 1; } catch (err) { failures.push({ test: t.name, message: err.message || String(err) }); console.error(`  FAIL: ${t.name}\n    ${err.message}`); }
  }
  console.log(`tapestry-explorer-concept-columns: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
module.exports = { run };
