'use strict';
/**
 * tapestry-explorer-search-tapestries #4: pure module + verbatim design-words checks under src/lib.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0005-a-tapestry-as-the-graph-in-view-and-its-page.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.test-plan.md
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function load(name) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist`);
  delete require.cache[require.resolve(file)];
  return { file, mod: require(file) };
}

function wordsFile() {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], Object.fromEntries(header.map((h, k) => [h, cells[k]])));
  });
  return rows;
}
const quoted = (text) => (String(text).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));

test('TAP-LIB-1: explorerTapestry.js is zero-require CJS and formats URL, W5 graphPhrase, X173, X175, X176', () => {
  const { file, mod } = load('explorerTapestry');
  const { mod: { WORDS } } = load('explorerWords');
  const src = fs.readFileSync(file, 'utf8');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'explorerTapestry.js must have zero requires/imports');

  const k = '11111111-2222-4333-8444-555555555555';
  assert(mod.describeTapestryUrl(k) === `/api/tapestry/graph/describe-tapestry?tapestry=${k}&pov=everyone`, `describeTapestryUrl: ${mod.describeTapestryUrl(k)}`);
  assert(mod.graphPhrase(null, WORDS) === 'the whole graph', 'whole graph phrase');
  assert(mod.graphPhrase('physics', WORDS) === 'the tapestry physics', 'tapestry phrase');
  assert(mod.inByLabel('tapestry-list', WORDS) === "the tapestry's list", 'inBy tapestry-list');
  assert(mod.inByLabel('concept-graph', WORDS) === "a concept's graph", 'inBy concept-graph');
  assert(mod.inByLabel('class-thread', WORDS) === 'a class thread', 'inBy class-thread');
  assert(mod.missingLabel({ slug: 'relatedmanuscripts-4e280cae' }, WORDS) === 'Not in this graph · relatedmanuscripts-4e280cae', 'X175');
  assert(mod.tapestryNodesTotal(7, 1, WORDS) === '8 listed, 7 in this graph', 'X176');
});

test('TAP-LIB-2: explorerSearch.searchUrl includes optional tapestry query param', () => {
  const { mod } = load('explorerSearch');
  const k = '11111111-2222-4333-8444-555555555555';
  assert(!mod.searchUrl('photon').includes('tapestry='), 'whole search has no tapestry param');
  const scoped = mod.searchUrl('photon', { limit: 10, offset: 5, tapestry: k });
  assert(scoped === `/api/tapestry/graph/search-explorer?q=photon&tapestry=${k}&limit=10&offset=5&pov=everyone`, `scoped searchUrl: ${scoped}`);
});

test('TAP-LIB-3: explorerWords.js matches design-words.md verbatim for K2, CP9, L22, X173-X176, X190, FILLS.thisTapestry', () => {
  const rows = wordsFile();
  const { mod: { WORDS, FILLS, fill } } = load('explorerWords');

  for (const id of ['K2', 'CP9', 'L22', 'X174', 'X175', 'X176', 'X190']) {
    const row = rows.get(id);
    const cell = row['Exact text'] || row['Kind line'] || Object.values(row)[2];
    const exp = quoted(cell)[0];
    assert(WORDS[id] === exp, `${id}: got ${show(WORDS[id])}, want ${show(exp)}`);
  }
  const x173Exp = quoted(rows.get('X173')['Exact text']);
  assert(JSON.stringify(WORDS.X173) === JSON.stringify(x173Exp), `X173 mismatch: ${show(WORDS.X173)} vs ${show(x173Exp)}`);
  assert(FILLS.thisTapestry === 'this tapestry', 'FILLS.thisTapestry');
  assert(fill(WORDS.X85[3], { name: FILLS.thisTapestry }) === 'Reading this tapestry…', 'X85[3] + thisTapestry');
  assert(fill(WORDS.X43, { name: FILLS.thisTapestry }) === 'The Explorer could not read this tapestry.', 'X43 + thisTapestry');
});

test('TAP-LIB-4: filterTapestryNodes filters by label and name, keeps missing rows only when unfiltered by labels', () => {
  const { mod: { filterTapestryNodes, missingLabel } } = load('explorerTapestry');
  const { mod: { WORDS } } = load('explorerWords');
  const nodes = [
    { tapestryKey: 'k1', name: 'physics glossary entry', labels: ['ConceptHeader', 'TapestryNode'], inBy: 'tapestry-list' },
    { tapestryKey: 'k2', name: 'aliases', labels: ['ListItem', 'Property', 'TapestryNode'], inBy: 'concept-graph' },
    { tapestryKey: 'k3', name: 'Backscattering', labels: ['ListItem', 'TapestryNode'], inBy: 'class-thread' },
  ];
  const missing = [{ slug: 'missing-4e280cae', uuid: '39998:pk:missing' }];

  const all = filterTapestryNodes(nodes, missing, { WORDS });
  assert(all.heldCount === 3 && all.missingCount === 1 && all.totalCount === 4 && all.rows.length === 4, 'all includes missing at end');
  assert(all.rows[3]._missing && missingLabel(all.rows[3], WORDS) === 'Not in this graph · missing-4e280cae', 'missing row formatted');

  const propOnly = filterTapestryNodes(nodes, missing, { labels: ['Property'], WORDS });
  assert(propOnly.rows.length === 1 && propOnly.rows[0].tapestryKey === 'k2', 'label filter drops missing and non-matching');

  const nameMatch = filterTapestryNodes(nodes, missing, { filter: 'back', WORDS });
  assert(nameMatch.rows.length === 1 && nameMatch.rows[0].tapestryKey === 'k3', 'text filter keeps Backscattering');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
    } catch (err) {
      fail += 1;
      failures.push({ test: t.name, message: err.message || String(err) });
      console.error(`  FAIL: ${t.name}\n    ${err.message}`);
    }
  }
  console.log(`tapestry-explorer-tapestry-lib: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
