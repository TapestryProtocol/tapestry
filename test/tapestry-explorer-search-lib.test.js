'use strict';
/**
 * tapestry-explorer-search-tapestries #1: pure search modules under src/lib.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0003-search-and-the-results-page.md (Decisions 2 & 3)
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.test-plan.md
 *
 * Stack-free. Every expected design string is parsed from product-team/guides/tapestry-explorer-design-words.md at run time.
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
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist yet`);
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

test('SE-LIB-1: explorerSearch.js is zero-require CJS and parseKeyInput accepts bare UUID or tapestry:<uuid>', () => {
  const { file, mod } = load('explorerSearch');
  const src = fs.readFileSync(file, 'utf8');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'explorerSearch.js has zero requires/imports');
  const uuid = 'A1B2C3D4-E5F6-4A7B-8C9D-0E1F2A3B4C5D';
  assert(mod.parseKeyInput(uuid) === uuid.toLowerCase(), 'upper UUID -> lower');
  assert(mod.parseKeyInput(`  tapestry:${uuid} `) === uuid.toLowerCase(), 'tapestry:<uuid> -> lower');
  assert(mod.parseKeyInput(`TAPESTRY: ${uuid}`) === null, 'space after colon rejected');
  assert(mod.parseKeyInput('physics') === null, 'plain word returns null');
  for (const text of ['2026', '99004', 'nostr#200000']) assert(mod.parseKeyInput(text) === null, `${text} is text to search for on firmware v1`);
  const v2 = (text) => mod.parseKeyInput(text, { v2: true });
  for (const key of ['99004', 'nostr#200000', 'local#700001']) assert(v2(key) === key && v2(`tapestry:${key}`) === key, `${key} is a key on v2`);
  for (const text of ['2026', '100004', 'nostr#', 'nostr#0']) assert(v2(text) === null, `${text} is text on v2 too`);
  assert(v2(uuid) === uuid.toLowerCase(), 'an older key still reads on v2');
  assert(mod.MIN_CHARS === 2 && mod.PANEL_LIMIT === 8 && mod.PAGE_SIZE === 25, 'constants match design');
});

test('SE-LIB-2: highlightPassage marks whole words and word prefixes, never letters in the middle of a word', () => {
  const { mod } = load('explorerSearch');
  const runs1 = mod.highlightPassage('Studies physics and philosophy.', ['phys']);
  assert(runs1.some((r) => r.hit && r.text === 'phys'), `matches "physics" prefix: ${show(runs1)}`);
  const runs2 = mod.highlightPassage('A loyal dog runs.', ['og']);
  assert(runs2.every((r) => !r.hit), `never matches mid-word "og" in "dog": ${show(runs2)}`);
  const runs3 = mod.highlightPassage('Geon / 4-geon and geons', ['geon']);
  const hits3 = runs3.filter((r) => r.hit).map((r) => r.text);
  assert(show(hits3) === show(['Geon', 'geon', 'geon']), `highlights start of each matching word token: ${show(runs3)}`);
});

test('SE-LIB-3: resultHref produces no route; resultKindParts builds K3, K4, K5, K6; moveMark cycles ArrowDown/ArrowUp', () => {
  const { mod } = load('explorerSearch');
  const { WORDS } = load('explorerWords').mod;
  const k1 = '00000000-0000-4000-8000-000000000001';
  const k2 = '00000000-0000-4000-8000-000000000002';
  assert(mod.resultHref({ kind: 'concept', tapestryKey: k1 }) === `/explorer/concept/${k1}`, 'concept href has no route');
  assert(mod.resultHref({ kind: 'word', tapestryKey: k2, concepts: [{ tapestryKey: k1, name: 'dog' }] }) === `/explorer/node/${k2}`, 'word href is short path with no route');
  assert(mod.resultHref({ kind: 'concept', tapestryKey: 'local#700000' }) === '/explorer/concept/local%23700000', 'a weft node\'s # is written %23');
  assert(mod.resultHref({ kind: 'word', tapestryKey: 'local#700001' }) === '/explorer/node/local%23700001', 'and in a word\'s address');

  const k3 = mod.resultKindParts({ kind: 'concept', hasSuperset: true }, WORDS);
  assert(k3.map((p) => p.text).join('') === WORDS.K3.kind, 'K3');
  const k4 = mod.resultKindParts({ kind: 'concept', hasSuperset: false }, WORDS);
  assert(k4.map((p) => p.text).join('') === WORDS.K4, 'K4');
  const k5 = mod.resultKindParts({ kind: 'word', concepts: [{ tapestryKey: k1, name: 'dog' }] }, WORDS);
  assert(k5.some((p) => p.bold && p.text === 'dog') && k5.map((p) => p.text).join('') === 'Word · an element of dog', 'K5 bolds concept');
  const k6 = mod.resultKindParts({ kind: 'word', concepts: [{ tapestryKey: k1, name: 'dog' }, { tapestryKey: k2, name: 'word' }] }, WORDS);
  assert(k6.map((p) => p.text).join('') === 'Word · an element of 2 concepts', 'K6 count');

  assert(mod.moveMark(-1, 3, 'ArrowDown') === 0, 'ArrowDown from unmarked -> 0');
  assert(mod.moveMark(2, 3, 'ArrowDown') === 0, 'ArrowDown wraps');
  assert(mod.moveMark(-1, 3, 'ArrowUp') === 2, 'ArrowUp from unmarked -> last');
  assert(mod.moveMark(0, 3, 'ArrowUp') === 2, 'ArrowUp wraps');
  assert(mod.moveMark(0, 0, 'ArrowDown') === -1, 'empty stays -1');
});

test('SE-LIB-4: explorerAddress & explorerTrail handle /explorer/search?q=... and Search “{words}”', () => {
  const addr = load('explorerAddress').mod;
  const trail = load('explorerTrail').mod;
  const { WORDS } = load('explorerWords').mod;
  assert(addr.SEARCH_PATH === '/explorer/search', 'SEARCH_PATH exported');
  assert(addr.searchPath('phys') === '/explorer/search?q=phys', 'searchPath page 1');
  assert(addr.searchPath('phys', 2) === '/explorer/search?q=phys&page=2', 'searchPath page 2');
  const p = addr.pageOf('/explorer/search', '?q=random+walk&page=3');
  assert(p && p.kind === 'search' && p.q === 'random walk' && p.page === 3 && p.route === null, `pageOf search: ${show(p)}`);
  assert(trail.stepLabel({ search: 'phys' }, new Map(), WORDS) === 'Search “phys”', 'trail stepLabel');
});

test('SE-LIB-5: explorerWords carries all search word IDs verbatim from tapestry-explorer-design-words.md', () => {
  const { WORDS } = load('explorerWords').mod;
  const table = wordsFile();
  const cols = ['Words', 'Kind line', 'Exact text', 'Exact label', 'Accessible name'];
  const ids = ['B13', 'K25', 'L6', 'W5', 'X10', 'X42', 'X52', 'X53', 'X54', 'X55', 'X56', 'X57', 'X58', 'X59', 'X213'];
  for (const id of ids) {
    assert(WORDS[id] !== undefined, `WORDS lacks ${id}`);
    const row = table.get(id);
    assert(row, `words file has ${id}`);
    const allowed = new Set(cols.filter((c) => c in row).flatMap((c) => quoted(row[c])));
    const vals = Array.isArray(WORDS[id]) ? WORDS[id] : [WORDS[id]];
    for (const v of vals) assert(allowed.has(v), `WORDS.${id} value ${show(v)} must appear verbatim in ${show([...allowed])}`);
  }
});

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${err.message}`);
      failures.push({ name: t.name, message: err.message });
      failed++;
    }
  }
  console.log(`\ntapestry-explorer-search-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
