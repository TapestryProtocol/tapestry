'use strict';
/**
 * tapestry-explorer-finish #1: pure module and design words for ListPanel and PreviewPanel.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0001-the-list-panel-and-the-preview-panel.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.test-plan.md
 *
 * Stack-free. Tests WORDS X16, X20, X69, X187, X191-X195, AN1, AN4-AN6, L13 and src/lib/explorerPanels.js.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const PANELS_JS = path.join(ROOT, 'src/lib/explorerPanels.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function wordQuotes(id, col = 'Exact text') {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const row = md.split('\n').find((l) => new RegExp(`^\\|\\s*${id}\\s*\\|`).test(l));
  assert(row, `words file holds row ${id}`);
  const header = md.split('\n').find((l) => /^\|\s*Id\s*\|/.test(l)).split('|').slice(1, -1).map((c) => c.trim());
  const cells = row.split('|').slice(1, -1).map((c) => c.trim());
  const ci = header.indexOf(col);
  return (cells[ci >= 0 ? ci : 2].match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

test('LP-L1: WORDS matches words file for X16, X20, X69, X187, X191-X195, AN1, AN4-AN6, L13; explorerPanels.js is plain CommonJS', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  const { WORDS } = require(WORDS_JS);
  const single = ['X20', 'X69', 'X191', 'X193', 'AN1', 'AN4', 'AN5', 'AN6', 'L13'];
  for (const id of single) {
    const col = id.startsWith('AN') || id.startsWith('L') ? 'Accessible name' : 'Exact text';
    const want = wordQuotes(id, col)[0];
    assert(WORDS[id] === want, `WORDS.${id}=${show(WORDS[id])}, want ${show(want)}`);
  }
  const arrays = ['X16', 'X187', 'X192', 'X194', 'X195'];
  for (const id of arrays) {
    const want = wordQuotes(id, 'Exact text');
    assert(show(WORDS[id]) === show(want), `WORDS.${id}=${show(WORDS[id])}, want ${show(want)}`);
  }
  assert(fs.existsSync(PANELS_JS), 'src/lib/explorerPanels.js exists');
  const src = fs.readFileSync(PANELS_JS, 'utf8');
  assert(/module\.exports\s*=/.test(src) && !/^\s*import\s/m.test(src), 'explorerPanels.js uses module.exports and no ESM import');
});

test('LP-L2: isTablePage, listSourceOf, and canShowList distinguish table/advanced pages from item pages with table routes', () => {
  delete require.cache[require.resolve(PANELS_JS)];
  const P = require(PANELS_JS);
  const dog = key(10);
  const rover = key(20);

  // Table pages and Advanced have no list toggle
  assert(P.canShowList({ kind: 'concepts', route: null }) === false, 'Concepts table has no list');
  assert(P.canShowList({ kind: 'nodes', route: null }) === false, 'Nodes table has no list');
  assert(P.canShowList({ kind: 'concept', key: dog, tab: 'elements', route: [{ table: 'concepts' }] }) === false, 'Concept table tab has no list');
  assert(P.canShowList({ kind: 'node', key: rover, tab: 'advanced', route: [{ table: 'concepts' }, { concept: dog }, { table: 'elements' }] }) === false, 'Advanced tab has no list');
  assert(P.canShowList({ kind: 'node', key: rover, tab: 'overview', route: null }) === false, 'No route = no list');

  // Word page opened from Elements table has list source
  const src = P.listSourceOf({
    kind: 'node',
    key: rover,
    tab: 'overview',
    route: [{ table: 'concepts' }, { concept: dog }, { table: 'elements' }],
  });
  assert(src && src.table === 'elements' && src.conceptKey === dog && src.nodeKey === null, `listSourceOf=${show(src)}`);
  assert(P.canShowList({ kind: 'node', key: rover, tab: 'relationships', route: [{ table: 'concepts' }, { concept: dog }, { table: 'elements' }] }) === true, 'Word Relationships tab keeps list toggle');

  // Concept overview opened from Concepts table
  const cSrc = P.listSourceOf({ kind: 'concept', key: dog, tab: 'overview', route: [{ table: 'concepts' }] });
  assert(cSrc && cSrc.table === 'concepts' && cSrc.conceptKey === null, `concept overview from concepts: ${show(cSrc)}`);
});

test('LP-L3: listHeadText (X191), listRegionLabel (L13), sliceListRows (25/page & X193), and isCurrentListRow', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(PANELS_JS)];
  const { WORDS, fill } = require(WORDS_JS);
  const P = require(PANELS_JS);

  assert(P.listHeadText({ conceptName: 'dog', tableLabel: 'Elements', choiceLabel: 'Fails', WORDS, fill }) === 'dog · Elements · Fails', 'X191 with choice');
  assert(P.listHeadText({ conceptName: 'dog', tableLabel: 'Elements', choiceLabel: null, WORDS, fill }) === 'dog · Elements', 'head without choice');
  assert(P.listRegionLabel({ conceptName: 'custom nip', tableLabel: 'Elements', WORDS, fill }) === 'List of the Elements of custom nip', 'L13 region label');

  const rows = Array.from({ length: 30 }, (_, i) => ({
    rowKey: key(100 + i),
    name: i === 0 ? 'Alpha Dog' : `Item ${String(i).padStart(2, '0')}`,
    target: { node: key(100 + i) },
  }));
  const page1 = P.sliceListRows(rows, '', 1);
  assert(page1.rows.length === 25 && page1.pages === 2 && page1.emptyFilter === false, `page 1 slice: ${show(page1.rows.length)}`);
  const page2 = P.sliceListRows(rows, '', 2);
  assert(page2.rows.length === 5 && page2.page === 2, `page 2 slice: ${page2.rows.length}`);
  const filtered = P.sliceListRows(rows, 'alpha', 2);
  assert(filtered.rows.length === 1 && filtered.rows[0].name === 'Alpha Dog' && filtered.page === 1, 'case-insensitive filter resets within pages');
  const none = P.sliceListRows(rows, 'zzz', 1);
  assert(none.rows.length === 0 && none.emptyFilter === true, 'empty filter sets emptyFilter=true');

  assert(P.isCurrentListRow({ rowKey: key(100), target: { node: key(100) } }, { kind: 'node', key: key(100) }) === true, 'node current match');
  assert(P.isCurrentListRow({ rowKey: key(101), target: { concept: key(101) } }, { kind: 'concept', key: key(101) }) === true, 'concept current match');
  const relTarget = { relationship: { type: 'HAS_ELEMENT', from: key(1), to: key(2) } };
  assert(P.isCurrentListRow({ rowKey: 'HAS_ELEMENT:1:2', target: relTarget }, { kind: 'relationship', type: 'HAS_ELEMENT', from: key(1), to: key(2) }) === true, 'rel current match');
});

test('LP-L4: listRowAddress replaces last step of trail, preserves tab when supported, and carries from when from Elements/Relationships', () => {
  delete require.cache[require.resolve(PANELS_JS)];
  const P = require(PANELS_JS);
  const dog = key(10);
  const n2 = key(22);
  const source = {
    table: 'elements',
    conceptKey: dog,
    nodeKey: null,
    route: [{ table: 'concepts' }, { concept: dog }, { table: 'elements' }],
  };
  const url = P.listRowAddress(
    { target: { node: n2 }, from: dog },
    source,
    { kind: 'node', key: key(21), tab: 'relationships' },
  );
  assert(url === `/explorer/node/${n2}/relationships?from=${dog}&route=concepts.c-${dog}.elements`, `got ${url}`);

  const urlRelToConcept = P.listRowAddress(
    { target: { concept: dog } },
    { table: 'concepts', conceptKey: null, nodeKey: null, route: [{ table: 'concepts' }] },
    { kind: 'concept', key: key(99), tab: 'overview' },
  );
  assert(urlRelToConcept === `/explorer/concept/${dog}`, `concept from concepts drops single concepts route step: ${urlRelToConcept}`);

  const rel = P.listRowAddress({ target: { relationship: { type: 'HAS_ELEMENT', from: 'local#700001', to: 'dogs#100100' } } }, {}, null);
  assert(rel === '/explorer/relationship/HAS_ELEMENT/local%23700001/dogs%23100100', `a weft node's # is written %23: ${rel}`);
  const node = P.listRowAddress({ target: { node: 'local#700001' } }, {}, null);
  assert(node === '/explorer/node/local%23700001', `and in a node's address: ${node}`);
});

test('LP-L5: panelLayoutMode docks when work column keeps >= 640 px beside panels and floats below 640 px', () => {
  delete require.cache[require.resolve(PANELS_JS)];
  const P = require(PANELS_JS);

  assert(P.panelLayoutMode({ windowWidth: 1280, listOpen: true, previewOpen: true }).floating === false, '1280 with both open: 1280-48-576 = 656 >= 640 docks');
  assert(P.panelLayoutMode({ windowWidth: 1024, listOpen: false, previewOpen: true }).floating === false, '1024 with preview alone: 1024-48-320 = 656 >= 640 docks');
  assert(P.panelLayoutMode({ windowWidth: 1024, listOpen: true, previewOpen: true }).floating === true, '1024 with both open: 1024-48-576 = 400 < 640 floats');
  assert(P.panelLayoutMode({ windowWidth: 760, listOpen: true, previewOpen: false }).floating === true, '760 with list open floats');
  assert(P.panelLayoutMode({ windowWidth: 760, listOpen: false, previewOpen: true }).floating === true, '760 with preview open floats');
});

test('LP-L6: previewRowKey and previewSummaryKind handle all 13 B14 preview kinds', () => {
  delete require.cache[require.resolve(PANELS_JS)];
  const P = require(PANELS_JS);

  assert(P.previewRowKey({ kind: 'concept', key: key(1) }) === `concept:${key(1)}`, 'concept key');
  assert(P.previewRowKey({ kind: 'dashed-join', id: 'j-1' }) === 'join:j-1', 'dashed-join key');
  assert(P.previewSummaryKind({ kind: 'concept', hasSuperset: false }) === 'concept-no-superset', 'no-superset concept kind');
  assert(P.previewSummaryKind({ kind: 'dashed-join' }) === 'dashed-join', 'dashed-join kind');
  assert(P.previewSummaryKind({ kind: 'own-properties' }) === 'own-properties', 'own-properties kind');
  assert(P.previewSummaryKind({ kind: 'tag-node' }) === 'tag-node', 'tag-node kind');
  assert(P.previewSummaryKind({ kind: 'person-node' }) === 'person-node', 'person-node kind');
});

test('LP-L7: pageArrangement follows the room a page has: the window, less each docked panel and the gap beside it', () => {
  delete require.cache[require.resolve(PANELS_JS)];
  const P = require(PANELS_JS);
  const at = (windowWidth, o = {}) => P.pageArrangement({ windowWidth, ...o });
  const wants = [
    [[1920, 1301, 1300, 861, 860, 760].map((w) => at(w)), ['beside', 'beside', 'over', 'over', 'one', 'one'], 'no panel: the window alone'],
    [[1637, 1636, 1440, 1197, 1196, 1024].map((w) => at(w, { previewOpen: true })), ['beside', 'over', 'over', 'over', 'one', 'one'], 'a docked preview takes 336'],
    [[1573, 1572, 1133, 1132].map((w) => at(w, { listOpen: true })), ['beside', 'over', 'over', 'one'], 'a docked list takes 272'],
    [[1909, 1908, 1469, 1468].map((w) => at(w, { listOpen: true, previewOpen: true })), ['beside', 'over', 'over', 'one'], 'both take 608'],
    [[1797, 1796, 1440, 1356].map((w) => at(w, { previewOpen: true, previewWide: true })), ['beside', 'over', 'over', 'one'], 'the wide preview takes 496'],
    [[1023, 861].map((w) => at(w, { previewOpen: true })).concat([1200].map((w) => at(w, { listOpen: true, previewOpen: true }))), ['over', 'over', 'over'], 'a floating panel takes nothing'],
  ];
  for (const [got, want, what] of wants) assert(JSON.stringify(got) === JSON.stringify(want), `${what}: want ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
});

async function run() {
  let passed = 0, failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\ntapestry-explorer-panels-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
