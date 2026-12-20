'use strict';
/**
 * tapestry-explorer-read #1: the Explorer's pure modules under src/lib, the words they hold, and the table's helpers.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md
 *
 * Stack-free. The modules load under node; the words come from product-team/guides/tapestry-explorer-design-words.md,
 * read and parsed at run time; the menu module loads as the ES module it is.
 *
 *   L1      src/lib/explorerGate.js, explorerConcepts.js and explorerWords.js are plain CommonJS with no require and no
 *           import, so the browser takes them through their @tapestry/* aliases (ADR Implementation notes)
 *   W1..W5  src/lib/explorerWords.js against the words file: WORDS, FILLS and fill as the plan names them, and the
 *           Explorer entry's label in ui/src/config/avatarMenuLinks.js (ADR Decision 8)
 *   C1, C2  src/lib/explorerConcepts.js: countText and mergeCounts as the plan names them (ADR Decision 2)
 *
 * The suite reads every expected string from the words file and retypes none. Where a test needs the ellipsis it reads
 * it from the file or builds it with String.fromCharCode, and compares by code point.
 *
 * Story tapestry-explorer-read #2 changes W1 (its test plan, "Story 1's suites"): WORDS.X40 holds both strings of X40 and
 * WORDS.X86 all five headings. test/tapestry-explorer-table-lib.test.js tests the rest of story #2's words.
 *
 * Story tapestry-explorer-nodes #1 changes W1 and W2 (its test plan, "The earlier stories' suites"). W1 also pins X168 to
 * X172, CP2, L17, W7 and B27, a row with several strings as a list. W7's five forms come from its row in section 1.1, as
 * W6's do. B27's row in section 1.1 quotes none of its words, so W1 reads its twelve plain meanings from section 6.1's
 * table, and W2 allows them for B27. test/tapestry-explorer-nodes-lib.test.js tests the rest of that story's words.
 * EXPECTED NOW (that story pre-implementation): W1 FAILS, because WORDS holds none of the nine ids. W2 PASSES: it checks
 * the ids WORDS holds, and reads section 6.1 first, so a change there fails it. Every other test PASSES.
 *
 * Story tapestry-explorer-validation #1 changes W2 (its test plan, "The earlier stories' suites"; ADR
 * tapestry-explorer-validation/0001 Decision 7). WORDS gains VN1, VN2 and VN3, the story's three strings marked *(new
 * words)*, which the words file does not hold yet. W2's GAPS gains each, derived from the story file at run time: the
 * n-th quoted string that stands right before a *(new words mark, in order: the column heading, the button, the strip
 * line. test/tapestry-explorer-validation-lib.test.js VL1 reads them the same way.
 * EXPECTED NOW (validation #1, pre-implementation): W2 PASSES, since WORDS holds none of VN1 to VN3 yet and GAPS reads
 * an id's derivation only when WORDS holds it. Every other test PASSES.
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. L1, W1 to W4, C1 and C2 fail because src/lib/explorerGate.js,
 * explorerWords.js and explorerConcepts.js do not exist yet; W5 fails because destinationLinks in
 * ui/src/config/avatarMenuLinks.js holds no entry keyed `explorer`. No test here is a guard that passes now.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const MENU = path.join(ROOT, 'ui/src/config/avatarMenuLinks.js');
const ADR = 'ADR tapestry-explorer-read/0001';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);
const ELLIPSIS_CP = 0x2026;
const HOST = 'graph.example.test';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (f) => path.relative(ROOT, f);

/** Deep equality that ignores key order and treats a key holding undefined as absent. */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

// ── the modules under test, loaded lazily so a missing file fails inside its test ──────────────────────────────────

function libFile(name) { return path.join(LIB_DIR, `${name}.js`); }
function lib(id, name) {
  const file = libFile(name);
  assert(fs.existsSync(file),
    `${id}: src/lib/${name}.js does not exist yet (${ADR}, Implementation notes: "Shared logic, testable by node")`);
  delete require.cache[require.resolve(file)];
  return require(file);
}
function wordsModule(id, ...needs) {
  const M = lib(id, 'explorerWords');
  for (const k of needs) {
    if (k === 'fill') assert(typeof M.fill === 'function', `${id}: src/lib/explorerWords.js must export fill(template, values) (${PLAN})`);
    else assert(M[k] && typeof M[k] === 'object', `${id}: src/lib/explorerWords.js must export ${k} as an object (${PLAN}); got ${show(M[k])}`);
  }
  return M;
}
function conceptsModule(id, fnName) {
  const M = lib(id, 'explorerConcepts');
  assert(typeof M[fnName] === 'function', `${id}: src/lib/explorerConcepts.js must export ${fnName}() (${PLAN})`);
  return M;
}

// ── the words file, parsed at run time ─────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  assert(fs.existsSync(WORDS_MD), `${rel(WORDS_MD)} is missing; every expected string comes from it`);
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows (lines ${rows.get(cells[0]).line} and ${i + 1})`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function row(id) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  return r;
}
/** The quoted strings of one id's row, in one named column. */
function words(id, column = 'Exact text') {
  const r = row(id);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  const q = quoted(r.cells[column]);
  assert(q.length > 0, `the words file's row ${id} (line ${r.line}) holds no quoted string in its "${column}" column`);
  return q;
}
// The columns that hold the strings a screen shows. The other columns say where a string stands or what fills it.
const WORDS_COLUMNS = ['Words', 'Kind line', 'Title', 'Sentence under the title', 'Caption', 'Exact text', 'Sentence', 'Line', 'Accessible name'];

/**
 * B27, section 6.1: the twelve plain meanings of the stored labels, in the table's order. Its row in section 1.1 names
 * them and quotes none, so they come from 6.1's table, whose words stand unquoted in its "Plain meaning" column.
 */
function storedLabelMeanings() {
  const lines = wordsFile().md.split(NL);
  const at = lines.findIndex((l) => l.startsWith('### 6.1 '));
  assert(at !== -1, 'the words file has no section "6.1"; B27 comes from its table');
  const table = [];
  for (let i = at + 1; i < lines.length && !/^#{1,3} /.test(lines[i]); i++) {
    if (lines[i].startsWith('|')) table.push(lines[i].split('|').slice(1, -1).map((s) => s.trim()));
    else if (table.length) break;
  }
  assert(table.length > 2 && table[0][0] === 'Stored label' && table[0][1] === 'Plain meaning',
    `section 6.1 of the words file should open a table "Stored label | Plain meaning"; it reads ${show(table[0])}`);
  const meanings = table.slice(2).map((c) => c[1]);
  assert(meanings.length === 12, `section 6.1 of the words file lists the twelve stored labels; it lists ${meanings.length}: ${show(meanings)}`);
  return meanings;
}
// Ids whose words stand outside a table of strings, each with where they stand (W2 allows these for the id).
const ELSEWHERE = {
  B27: { where: 'section 6.1\'s table', read: storedLabelMeanings },
  // Story tapestry-explorer-change #8 (ADR tapestry-explorer-change/0008 Decision 10): "Move" (CH95) has its accessible
  // name in its "Where it stands" column, the last string quoted there.
  CH95: { where: 'its "Where it stands" column, which ends with its accessible name', read: () => quoted(wordsFile().rows.get('CH95').cells['Where it stands']).slice(-1) },
};

/** B1, section 6.3 item 4: the destination links of the account menu, in order. */
function destinationLinksInWordsFile() {
  const { md } = wordsFile();
  const from = md.indexOf('### 6.3 The account menu');
  const to = md.indexOf('### 6.4 ', from);
  assert(from !== -1 && to !== -1, 'the words file has no section "6.3 The account menu" followed by 6.4');
  const item = md.slice(from, to).split(NL).find((l) => l.startsWith('4. The destination links:'));
  assert(item, 'section 6.3 of the words file has no item "4. The destination links:"');
  const listEnd = item.indexOf('. ', item.indexOf(':'));
  return quoted(listEnd === -1 ? item : item.slice(0, listEnd));
}

/** What WORDS must hold, read from the words file (plan, "The words"). */
function expectedWords() {
  const single = ['CP1', 'X1', 'X2', 'X3', 'X5', 'X6', 'X21', 'X212', 'X22', 'X24', 'X25', 'X26', 'X27', 'X28', 'X29', 'X43'];
  const out = {
    K1: { kind: words('K1', 'Kind line')[0], title: words('K1', 'Title')[0] },
    X33: words('X33')[0],
    // Story #2 (ADR tapestry-explorer-read/0002 Decision 7; its test plan): X40 holds both its strings, "Not counted"
    // and "Not read", and X86 all five headings. Story #3 (ADR tapestry-explorer-read/0003 Decision 10): X85 holds
    // its four strings.
    X40: words('X40'),
    X85: words('X85'),
    X86: words('X86'),
    L16: { title: words('L16')[0], body: words('L16')[1] },
  };
  for (const id of single) out[id] = id === 'CP1' ? words('CP1', 'Caption')[0] : words(id)[0];
  // Story tapestry-explorer-nodes #1 (ADR tapestry-explorer-nodes/0001 Implementation notes, explorerWords.js; its test
  // plan, "Names this plan fixes"): a row with several strings is a list. W7 is the five forms of its row in section
  // 1.1, with no sample; B27 the twelve plain meanings of section 6.1, in its order.
  Object.assign(out, {
    X168: words('X168'),
    X169: words('X169'),
    X170: words('X170')[0],
    X171: words('X171')[0],
    X172: words('X172'),
    CP2: words('CP2', 'Caption')[0],
    L17: words('L17'),
    W7: words('W7', 'Words'),
    B27: storedLabelMeanings(),
  });
  return out;
}
/** FILLS as the words file gives them (plan, "The words"; test W3). */
function expectedFills() {
  const x85 = words('X85')[0];
  assert(x85.startsWith('Reading ') && x85.codePointAt(x85.length - 1) === ELLIPSIS_CP,
    `the words file's X85 first string should start with "Reading " and end in U+2026; it reads ${show(x85)}`);
  return {
    concepts: x85.slice('Reading '.length, -1),
    counts: words('B34', 'Words')[1],
    graph: words('L16', 'Fill slots')[0],
  };
}
const fillLocal = (template, slot, value) => template.split(`{${slot}}`).join(value);

/**
 * Story tapestry-explorer-validation #1's new words (ADR tapestry-explorer-validation/0001 Decision 7): the quoted strings
 * that stand right before a *(new words mark in the story, in its order (the column heading, the button, the strip
 * line). The strip line's mark reads "*(new words; X38 says ...)*", so the match takes the mark's opening alone.
 */
const VALIDATION_STORY = path.join(ROOT, 'engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md');
function validationNewWord(n) {
  assert(fs.existsSync(VALIDATION_STORY), `${rel(VALIDATION_STORY)} is missing; VN1 to VN3 come from it`);
  const found = [...fs.readFileSync(VALIDATION_STORY, 'utf8').matchAll(/"([^"]*)"\s*\*\(new words/g)].map((m) => m[1]);
  assert(found.length === 3, `the story ${rel(VALIDATION_STORY)} should mark three strings *(new words)*; it marks ${found.length}: ${show(found)}`);
  return found[n - 1];
}

// ── L: the three modules are plain CommonJS ────────────────────────────────────────────────────────────────────────

/**
 * The source with comments and string literals blanked, so a word in a comment or a string cannot pass or fail it.
 * One pass, left to right: a quote inside a string or a comment cannot open a string of its own. X25 holds an
 * apostrophe ("the instance's owner"), so a stripper that took each kind of quote in its own pass would pair that
 * apostrophe with the next single quote in the file and could hide a require, or module.exports.
 */
function codeOnly(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g,
    (m) => (m[0] === '/' ? ' ' : m[0] + m[0]));
}

test('L1: explorerGate.js, explorerConcepts.js and explorerWords.js exist under src/lib, use module.exports, and hold no require and no import', () => {
  const probe = codeOnly(['const a = "the instance\'s owner";', "const b = require('./x');", 'module.exports = { a, b };'].join(NL));
  assert(/\brequire\s*\(/.test(probe) && /\bmodule\.exports\b/.test(probe),
    `L1: the suite's own stripper hides code after an apostrophe in a double-quoted string; it left ${show(probe)}`);
  const wrong = [];
  for (const name of ['explorerGate', 'explorerConcepts', 'explorerWords']) {
    const file = libFile(name);
    if (!fs.existsSync(file)) { wrong.push(`src/lib/${name}.js does not exist yet`); continue; }
    const code = codeOnly(fs.readFileSync(file, 'utf8'));
    if (!/\bmodule\.exports\b/.test(code)) wrong.push(`src/lib/${name}.js does not use module.exports`);
    if (/^\s*export\b/m.test(code)) wrong.push(`src/lib/${name}.js uses an ES export; it is plain CommonJS`);
    if (/\brequire\s*\(/.test(code)) wrong.push(`src/lib/${name}.js holds a require()`);
    if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push(`src/lib/${name}.js holds an import`);
  }
  assert(wrong.length === 0, `L1: ${wrong.join('; ')} (${ADR}, Implementation notes: "plain CommonJS, no requires")`);
});

// ── W: the words module against the words file ────────────────────────────────────────────────────────────────────

test('W1: each value of WORDS equals the words file\'s string, read from the right column of its id\'s row', () => {
  const want = expectedWords();
  const { WORDS } = wordsModule('W1', 'WORDS');
  const wrong = [];
  for (const [id, value] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)} (words file line ${row(id).line})`);
  }
  assert(wrong.length === 0, `W1: ${wrong.length} value(s) differ from the words file: ${wrong.join('; ')} (${ADR} Decision 8; ${PLAN}; for X168 to X172, CP2, L17, W7 and B27, ADR tapestry-explorer-nodes/0001 Implementation notes, src/lib/explorerWords.js)`);
});

test('W2: every string anywhere in WORDS appears among the quoted strings of its id\'s row', () => {
  const { WORDS } = wordsModule('W2', 'WORDS');
  const wrong = [];
  // Every leaf is collected, not only the strings, so a value that holds no string (a function, a number, null, an
  // empty object or array) is reported rather than passed over: W2 cannot hold vacuously for an id.
  const leaves = (v, at, out) => {
    if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${at}[${i}]`, out));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, `${at}.${k}`, out);
    else out.push([at, v]);
    return out;
  };
  const ids = Object.keys(WORDS);
  assert(ids.length > 0, 'W2: WORDS holds no id');
  // Each id's words that stand outside a table of strings are read first, so a change there fails W2 whether or not
  // WORDS holds the id yet.
  const elsewhere = Object.fromEntries(Object.entries(ELSEWHERE).map(([id, e]) => [id, e.read()]));
  // A words gap an ADR names: a string the words file lacks, held in WORDS until the product team adds a row. Each
  // must equal its own derivation from the words file, so the gap stays exactly as the ADR gives it.
  const GAPS = {
    // ADR tapestry-explorer-read/0004 Decision 10, case 5: X119's singular form, which the book's close sends back.
    X119one: () => quoted(wordsFile().rows.get('X119').cells['Exact text'])[0].replace('{n} fields that have', '1 field that has'),
    // ADR tapestry-explorer-change/0004 Decision 7, approved at its design gate: CH44's form for a new element, said of
    // one field (test/tapestry-explorer-change-lib.test.js CW2 derives it the same way).
    CH44one: () => quoted(wordsFile().rows.get('CH44').cells['Exact text'])[1]
      .replace('{n} fields do not fit', '1 field does not fit')
      .replace('Under each of those fields is', 'Under that field is')
      .replace('Change the {n} fields', 'Change the field'),
    // ADR tapestry-explorer-change/0020 Decision 10 (owner decision 3, worded 2026-12-15): CH44's form for an edit, said
    // of one field. The words file holds it in CH44's "Fill slots" cell, its first quoted string, which W2 does not read
    // as shown words. test/tapestry-explorer-edit-word-lib.test.js EW-W2 holds it the same way.
    CH44oneEdit: () => quoted(wordsFile().rows.get('CH44').cells['Fill slots'])[0],
    // ADR tapestry-explorer-change/0005 Decision 3: the frame of a row's line in the box under Name, which has no id in
    // the words file, quoted from the NameTaken drawing ("Word · an element of dog · made by 9a410c3d… · 0a1b2c3d…").
    // test/tapestry-explorer-change-lib.test.js CW4 holds it the same way.
    CH39line: () => {
      const drawn = fs.readFileSync(path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/NameTaken.dc.html'), 'utf8')
        .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
      return drawn.includes('· made by 9a410c3d… · 0a1b2c3d…') ? '{kind} · made by {who} · {key}' : 'the NameTaken drawing no longer writes a row line so';
    },
    // ADR tapestry-explorer-validation/0001 Decision 7: the story's three strings marked *(new words)*, as the story
    // approved them; the book's close sends them to the product team for the words file. VN1 is the column heading,
    // VN2 the button, VN3 the strip line (test/tapestry-explorer-validation-lib.test.js VL1 derives them the same way).
    VN1: () => validationNewWord(1),
    VN2: () => validationNewWord(2),
    VN3: () => validationNewWord(3),
  };
  for (const id of ids) {
    if (GAPS[id]) {
      const want = GAPS[id]();
      if (JSON.stringify(WORDS[id]) !== JSON.stringify(want)) wrong.push(`WORDS.${id} is the words gap an ADR names, so it reads ${show(want)}; got ${show(WORDS[id])}`);
      continue;
    }
    const r = wordsFile().rows.get(id);
    if (!r) { wrong.push(`WORDS.${id}: the words file has no row ${id}`); continue; }
    const cols = WORDS_COLUMNS.filter((c) => c in r.cells);
    if (!cols.length) { wrong.push(`WORDS.${id}: row ${id} (line ${r.line}) has no column of shown words`); continue; }
    const allowed = new Set([...cols.flatMap((c) => quoted(r.cells[c])), ...(elsewhere[id] || [])]);
    const found = leaves(WORDS[id], `WORDS.${id}`, []);
    if (!found.length) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, which holds no string`);
    for (const [at, s] of found) {
      if (typeof s !== 'string') wrong.push(`${at} is ${typeof s === 'function' ? 'a function' : show(s)}, not a string of the words file`);
      else if (!allowed.has(s)) wrong.push(`${at} is ${show(s)}, which row ${id} (line ${r.line}) does not hold in ${cols.map((c) => `"${c}"`).join(' or ')}${ELSEWHERE[id] ? `, nor ${ELSEWHERE[id].where}` : ''}`);
    }
  }
  assert(wrong.length === 0, `W2: ${wrong.join('; ')} (${ADR} Decision 8)`);
});

test('W3: FILLS equals what the words file gives: X85\'s first string without "Reading " and the closing ellipsis, B34\'s second string, L16\'s first fill', () => {
  const want = expectedFills();
  const x43fills = words('X43', 'Fill slots');
  assert(x43fills.includes(want.counts),
    `W3: the words file's B34 "${want.counts}" should stand among X43's fills ${show(x43fills)}; the words file changed`);
  const { FILLS } = wordsModule('W3', 'FILLS');
  const wrong = [];
  for (const [k, v] of Object.entries(want)) if (FILLS[k] !== v) wrong.push(`FILLS.${k} is ${show(FILLS[k])}, want ${show(v)}`);
  assert(wrong.length === 0, `W3: ${wrong.join('; ')} (${PLAN}: FILLS is { concepts, counts, graph })`);
});

test('W4: fill gives the strings the page shows (X22 and X26 with the host, X24 with "Ann", X43 with each fill, L16\'s body with "this graph") and throws on a missing slot', () => {
  const { WORDS, fill } = wordsModule('W4', 'WORDS', 'fill');
  const F = expectedFills();
  const cases = [
    ['X22 with the host', () => fill(WORDS.X22, { host: HOST }), fillLocal(words('X22')[0], 'host', HOST)],
    ['X26 with the host', () => fill(WORDS.X26, { host: HOST }), fillLocal(words('X26')[0], 'host', HOST)],
    ['X24 with "Ann"', () => fill(WORDS.X24, { 'account name': 'Ann' }), fillLocal(words('X24')[0], 'account name', 'Ann')],
    ['X43 with the concepts', () => fill(WORDS.X43, { name: F.concepts }), fillLocal(words('X43')[0], 'name', F.concepts)],
    ['X43 with the counts', () => fill(WORDS.X43, { name: F.counts }), fillLocal(words('X43')[0], 'name', F.counts)],
    ['L16\'s body with "this graph"', () => fill(WORDS.L16 && WORDS.L16.body, { graph: F.graph }), fillLocal(words('L16')[1], 'graph', F.graph)],
    ['X1, which has no slot', () => fill(words('X1')[0], {}), words('X1')[0]],
  ];
  const wrong = [];
  for (const [what, run, want] of cases) {
    assert(!/[{}]/.test(want), `W4: the expected string for ${what} still holds a brace: ${show(want)}; the words file changed`);
    let got;
    try { got = run(); } catch (err) { wrong.push(`${what}: fill threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`${what}: got ${show(got)}, want ${show(want)}`);
  }
  for (const [what, template, values] of [
    ['X22 with no values', words('X22')[0], {}],
    ['X24 with { name } in place of { "account name" }', words('X24')[0], { name: 'Ann' }],
  ]) {
    let threw = false;
    try { fill(template, values); } catch { threw = true; }
    if (!threw) wrong.push(`${what}: fill returned instead of throwing on a slot with no value`);
  }
  assert(wrong.length === 0, `W4: ${wrong.join('; ')} (${PLAN}: fill(template, values))`);
});

test('W5: the explorer entry\'s label in avatarMenuLinks.js equals the third destination link of the words file\'s section 6.3, the one after "Tapestry Dashboard"', async () => {
  const dest = destinationLinksInWordsFile();
  const after = dest.indexOf('Tapestry Dashboard');
  assert(after !== -1 && after + 1 < dest.length, `W5: section 6.3's destination links ${show(dest)} hold no entry after "Tapestry Dashboard"; the words file changed`);
  const want = dest[after + 1];
  assert(after + 1 === 2, `W5: section 6.3 should name "${want}" as its third destination link; it reads ${show(dest)}`);
  let mod;
  try { mod = await import(`${pathToFileURL(MENU).href}?w5=${Date.now()}`); } catch (err) {
    throw new Error(`W5: ui/src/config/avatarMenuLinks.js could not be imported in Node: ${err.message}`);
  }
  assert(Array.isArray(mod.destinationLinks), 'W5: ui/src/config/avatarMenuLinks.js exports no destinationLinks array');
  const entry = mod.destinationLinks.find((l) => l && l.key === 'explorer');
  assert(entry, `W5: destinationLinks in ui/src/config/avatarMenuLinks.js holds no entry keyed "explorer"; its keys are ${show(mod.destinationLinks.map((l) => l.key))} (${ADR} Decisions 6 and 8)`);
  assert(entry.label === want, `W5: the explorer entry's label is ${show(entry.label)}, want ${show(want)} from the words file's section 6.3 (${ADR} Decision 8)`);
});

// ── C: the table's helpers ─────────────────────────────────────────────────────────────────────────────────────────

test('C1: countText shows a count as the table does: 0 is "0", 7 is "7", 1234 is "1,234", 29320 is the words file\'s "29,320", 1234567 is "1,234,567"', () => {
  const line = wordsFile().md.split(NL).find((l) => l.includes('Thousands take a comma'));
  assert(line, 'C1: the words file has no line "Thousands take a comma"; it changed');
  const example = quoted(line)[0];
  assert(example && example.replace(/,/g, '') === '29320', `C1: the words file's example of a thousands comma reads ${show(example)}; it changed`);
  const { countText } = conceptsModule('C1', 'countText');
  const wrong = [];
  for (const [n, want] of [[0, '0'], [7, '7'], [1234, '1,234'], [29320, example], [1234567, '1,234,567']]) {
    let got;
    try { got = countText(n); } catch (err) { wrong.push(`countText(${n}) threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`countText(${n}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `C1: ${wrong.join('; ')} (${ADR} Implementation notes: toLocaleString('en-US'), 0 as "0"; ${PLAN})`);
});

test('C2: mergeCounts gives each row its counts by tapestryKey, in the order and length of the rows, leaves the rest and both inputs unchanged, and keeps every page\'s counts', () => {
  const { mergeCounts } = conceptsModule('C2', 'mergeCounts');
  const A = '1a'.repeat(32);
  const B = '2b'.repeat(32);
  const node = (tapestryKey, name, author, own) => ({ tapestryKey, name, address: null, author, own });
  const rows = [
    node('key-apple', 'apple', A, true),
    node('key-bat', 'bat', B, false),
    node('key-cat', 'cat', A, true),
    node('key-dog', 'dog', null, true),
  ];
  const c = (sets, properties, elements, leftOut) => ({ sets, properties, elements, leftOut });
  // The counts read pages in its own order. A row may come back under a new name; only its counts are taken.
  const page1 = [
    { ...node('key-cat', 'cat', A, true), counts: c(1, 0, 1234, 0) },
    { ...node('key-apple', 'Apple, renamed since', A, true), counts: c(4, 6, 5, 1) },
    { ...node('key-elsewhere', 'not a row here', B, false), counts: c(9, 9, 9, 9) },
  ];
  const page2 = [{ ...node('key-bat', 'bat', B, false), counts: c(0, 0, 0, 0) }];
  const before = show([rows, page1, page2]);

  const wrong = [];
  const check = (label, got, want) => {
    if (!Array.isArray(got)) { wrong.push(`${label}: returned ${show(got)}, not an array`); return; }
    if (got.length !== want.length) wrong.push(`${label}: ${got.length} rows, want ${want.length}`);
    want.forEach((w, i) => { if (!same(got[i], w)) wrong.push(`${label}: row ${i} is ${show(got[i])}, want ${show(w)}`); });
  };

  const one = mergeCounts(rows, page1);
  if (one === rows) wrong.push('mergeCounts returned the rows array itself; it returns a new array');
  check('after page 1', one, [
    { ...rows[0], counts: c(4, 6, 5, 1) },
    rows[1],
    { ...rows[2], counts: c(1, 0, 1234, 0) },
    rows[3],
  ]);
  const two = mergeCounts(one, page2);
  if (two === one) wrong.push('mergeCounts returned its rows array itself on page 2; it returns a new array');
  check('after pages 1 and 2', two, [
    { ...rows[0], counts: c(4, 6, 5, 1) },
    { ...rows[1], counts: c(0, 0, 0, 0) },
    { ...rows[2], counts: c(1, 0, 1234, 0) },
    rows[3],
  ]);
  const none = mergeCounts(rows, []);
  if (none === rows) wrong.push('mergeCounts(rows, []) returned the rows array itself; it returns a new array');
  check('with no answer rows', none, rows);
  check('with no rows', mergeCounts([], page1), []);
  if (show([rows, page1, page2]) !== before) wrong.push('mergeCounts changed an input; neither input may change');
  assert(wrong.length === 0, `C2: ${wrong.join('; ')} (${PLAN}: mergeCounts(rows, answerRows))`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #1: the words, gate and table modules under src/lib${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
