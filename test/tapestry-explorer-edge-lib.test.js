'use strict';
/**
 * tapestry-explorer-search-tapestries #5: pure edge-of-tapestry helpers and verbatim X67, X68, X241 strings.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/5-the-edge-of-a-tapestry.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0006-the-edge-of-a-tapestry.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/5-the-edge-of-a-tapestry.test-plan.md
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

test('EDGE-LIB-1: explorerWords.js holds X67, X68, and X241 verbatim from design-words.md', () => {
  const rows = wordsFile();
  const { mod: { WORDS } } = load('explorerWords');
  for (const id of ['X67', 'X68', 'X241']) {
    const row = rows.get(id);
    const cell = row['Exact text'] || Object.values(row)[2];
    const exp = quoted(cell)[0];
    assert(WORDS[id] === exp, `${id}: got ${show(WORDS[id])}, want ${show(exp)}`);
  }
});

test('EDGE-LIB-2: explorerTapestry.js edge helpers (heldKeySets, isOutsideTapestry, orderSeenFromConcepts, edgeNoticeParts)', () => {
  const { file, mod } = load('explorerTapestry');
  const { mod: { WORDS } } = load('explorerWords');
  const src = fs.readFileSync(file, 'utf8');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'explorerTapestry.js stays zero-require CJS');

  const emptySets = mod.heldKeySets({ status: 'loading', data: null });
  assert(emptySets.nodes === null && emptySets.concepts === null, 'unloaded tapestry gives null sets');
  assert(mod.isOutsideTapestry(null, 'k1') === false, 'null heldSet is never outside');

  const sets = mod.heldKeySets({
    status: 'loaded',
    data: {
      tapestry: { tapestryKey: 'tap-1' },
      concepts: [{ tapestryKey: 'c-in-1' }, { tapestryKey: 'c-in-2' }],
      nodes: [{ tapestryKey: 'n-in-1' }],
    },
  });
  assert(sets.nodes.has('tap-1') && sets.nodes.has('c-in-1') && sets.nodes.has('n-in-1'), 'held nodes populated');
  assert(sets.concepts.has('c-in-1') && !sets.concepts.has('n-in-1'), 'held concepts contains concepts only');
  assert(mod.isOutsideTapestry(sets.nodes, 'n-in-1') === false, 'held node is inside');
  assert(mod.isOutsideTapestry(sets.nodes, 'n-out') === true, 'unheld node is outside');

  const ordered = mod.orderSeenFromConcepts([
    { tapestryKey: 'c-out-1', name: 'dog' },
    { tapestryKey: 'c-in-2', name: 'physics stub' },
    { tapestryKey: 'c-out-2', name: 'word' },
    { tapestryKey: 'c-in-1', name: 'physics entry' },
  ], sets.concepts);
  assert(ordered.map((c) => c.tapestryKey).join(',') === 'c-in-2,c-in-1,c-out-1,c-out-2', 'outside concepts move last preserving B11 order');
  assert(ordered[0].outside === false && ordered[1].outside === false && ordered[2].outside === true && ordered[3].outside === true, 'outside flags accurate');

  const parts = mod.edgeNoticeParts('superset of physics documents', 'physics', WORDS);
  assert(parts.before === 'superset of physics documents is not in physics. You are reading the whole graph now. ', `before: ${show(parts.before)}`);
  assert(parts.linkText === 'Back to physics', `linkText: ${show(parts.linkText)}`);
  assert(parts.after === '.', `after: ${show(parts.after)}`);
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
  console.log(`tapestry-explorer-edge-lib: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
