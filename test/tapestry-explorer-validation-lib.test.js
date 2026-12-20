'use strict';
/**
 * tapestry-explorer-validation #1: the Nodes tab's marks, in their pure modules under src/lib. The story's three new
 * words; src/lib/explorerNodeMarks.js, which turns check-nodes entries into a word's cell, its mark, the counts by mark,
 * the page of a mark choice and the stitched page of the marks sort; and what src/lib/explorerNodes.js gains, the new
 * SPEC and requestOf's opts.
 *
 * Story: engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md
 * ADR:   engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md (Decisions 4, 6 and 7, Amendment 1)
 * Plan:  engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md
 *
 * Stack-free. The modules load under node. VN1 to VN3 come from the story file, read at run time: the n-th quoted
 * string that stands right before a *(new words mark, in the story's order (the column heading, the button, the strip
 * line). VL1 also checks that ADR Decision 7 gives the same three. Every other expected value comes from the plan's
 * "The pure modules":
 *   - the entries are check-nodes entries, { node, word, row, built, builtAt, json, checks }, in a Map from tapestryKey
 *     (Amendment 1, point 2);
 *   - each check is built by hand in check-node's CHECK shape (src/operations/catalog/graph/_check.js), as
 *     test/tapestry-explorer-word-lib.test.js and test/tapestry-explorer-concept-lib.test.js build theirs;
 *   - each row is in graph list-nodes' row shape, as test/tapestry-explorer-nodes-lib.test.js's nodeRow builds one.
 * A cell's expected reasons and lines come from src/lib/explorerWord.js's reasonsOf and linesOf, over the same check
 * and entry, so a cell reads word for word as the word page. Each fixture is first checked against the reason ids and
 * lines the plan names (RS2, RS4, RS5, RS10, RS11; RL1, RL4, RL5, RL6). That check holds now, so a broken fixture fails
 * on its own message. VL7's orders are written out by hand, as test/helpers/nodesTableGraph.js writes NAME_ORDER. Each
 * row's tapestryKey is fixed, so the order is the same on every run, and the hand lists are checked against the plan's
 * rule before the module loads.
 *
 *   VL1   the words: WORDS.VN1, VN2 and VN3 are the story's three new strings, and fill puts {m} and {n} in VN3
 *   VL2   the modules: explorerNodeMarks.js is plain CommonJS that requires only ./explorerWord, ./explorerWords,
 *         ./explorerConcept and ./explorerNodes, and exports the five functions. explorerNodes.js's SPEC is the new one
 *   VL3   nodeCell(entry, WORDS): the worst mark over the checks; a fail's reasons are every failing check's, each
 *         check's lines through linesOf and then joined; an unchecked cell gives the first unchecked check's reasons;
 *         a pass gives none. No check, word false and no entry each give null
 *   VL4   markOfEntry follows nodeCell's mark, and markCountsOf counts the entries with a mark
 *   VL5   requestOf(view, opts): sort=marks asks for name, held asks for name A to Z, words false adds words=false, the
 *         choice is never sent, and no opts keeps NL15's request
 *   VL6   markPage(entries, view, all): the choice, the labels, then the filter on the shown name without case
 *         (matched). total is `all` when it is a number, else every word entry carrying the labels, any mark or none
 *         (Amendment 1, point 6)
 *   VL7   markPage's orders, by hand: name both ways, labels both ways, marks as name A to Z
 *   VL8   markPage's paging: 610 rows in 25 pages, the last of 10 rows; a page past the end gives the last; 0 rows give
 *         offset 0; total both ways (all a number, and all null)
 *   VL9   stitchPage: the words by mark, then the tail of list-nodes' words=false read, page by page, with the story's
 *         figures (3,036 words, 26,672 other rows, 29,708 in all)
 *
 * EXPECTED NOW (pre-implementation): every test FAILS.
 *   - VL1 fails because WORDS holds none of VN1, VN2 and VN3 (ADR Decision 7).
 *   - VL2 fails because src/lib/explorerNodeMarks.js does not exist (Amendment 1, point 1), and because SPEC is still
 *     { choices: ['all'], sorts: ['name', 'labels'], labels }.
 *   - VL3, VL4 and VL6 to VL9 fail because src/lib/explorerNodeMarks.js does not exist. Each loads it lazily, so the
 *     message names the missing module inside its own test.
 *   - VL5 fails because requestOf takes no opts. It sends sort=marks as written, a held view keeps its own sort and dir,
 *     and words: false adds nothing. Its two guards hold now: the choice is never sent, and no opts keeps NL15's request.
 * No test here is a guard that passes now.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const STORY_MD = path.join(ROOT, 'engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md');
const ADR_MD = path.join(ROOT, 'engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md');
const ADR = 'ADR tapestry-explorer-validation/0001';
const A1 = `${ADR} Amendment 1`;
const PLAN = 'the test plan, "The pure modules"';
const NL = String.fromCharCode(10);
const PAGE = 25;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => (v instanceof URLSearchParams ? `URLSearchParams(${JSON.stringify(String(v))})` : v instanceof Map ? `Map(${v.size})` : JSON.stringify(v));
const rel = (f) => path.relative(ROOT, f);
const pad = (n, w) => String(n).padStart(w, '0');
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Deep equality that ignores key order and treats a key holding undefined as absent. */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

// ── the modules under test, loaded lazily so a missing file or export fails inside its test ───────────────────────

/**
 * A module under src/lib, loaded afresh. Each wanted name ending in "()" must be a function; any other must be
 * defined. A missing module or export fails with its name and where the ADR and the plan ask for it.
 */
function lib(id, name, why, wanted) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${why})`);
  delete require.cache[require.resolve(file)];
  let M;
  try { M = require(file); } catch (err) { throw new Error(`${id}: src/lib/${name}.js could not be loaded: ${err.message}`); }
  for (const w of wanted) {
    const fn = w.endsWith('()');
    const k = fn ? w.slice(0, -2) : w;
    const ok = fn ? typeof M[k] === 'function' : M[k] !== undefined;
    assert(ok, `${id}: src/lib/${name}.js does not export ${w} yet (${why})`);
  }
  return M;
}
const MARK_FUNCTIONS = ['nodeCell', 'markOfEntry', 'markCountsOf', 'markPage', 'stitchPage'];
const marksModule = (id, ...wanted) => lib(id, 'explorerNodeMarks',
  `${A1}, point 1: "explorerNodeMarks.js holds nodeCell, markOfEntry, markCountsOf, markPage and stitchPage"; ${PLAN}, src/lib/explorerNodeMarks.js`, wanted);
const nodesModule = (id, ...wanted) => lib(id, 'explorerNodes',
  `${ADR} Decision 6's last bullet, and ${A1}, point 1: "explorerNodes.js keeps SPEC and requestOf"; ${PLAN}, src/lib/explorerNodes.js`, wanted);
const wordsModule = (id, ...wanted) => lib(id, 'explorerWords', `${ADR} Decision 7`, ['WORDS', ...wanted]);
const wordModule = (id) => lib(id, 'explorerWord', 'ADR tapestry-explorer-read/0005 Decision 5: reasonsOf and linesOf', ['reasonsOf()', 'linesOf()']);

// ── the story's new words, read at run time ──────────────────────────────────────────────────────────────────────

/**
 * VN1 to VN3: the quoted strings that stand right before a *(new words mark, in the story's order. The strip line's mark
 * reads "*(new words; X38 says ...)*", so the match takes the mark's opening alone.
 */
function storyNewWords() {
  assert(fs.existsSync(STORY_MD), `${rel(STORY_MD)} is missing; VN1 to VN3 come from it`);
  const md = fs.readFileSync(STORY_MD, 'utf8');
  const found = [...md.matchAll(/"([^"]*)"\s*\*\(new words/g)].map((m) => m[1]);
  assert(found.length === 3, `the story should mark three strings *(new words)*: the column heading, the button and the strip line; it marks ${found.length}: ${show(found)}; the story changed`);
  return { VN1: found[0], VN2: found[1], VN3: found[2] };
}
/** ADR Decision 7's three strings, each on a line "- `VNn`: "..."". */
function adrNewWords() {
  assert(fs.existsSync(ADR_MD), `${rel(ADR_MD)} is missing`);
  const out = {};
  for (const m of fs.readFileSync(ADR_MD, 'utf8').matchAll(/^- `(VN[1-3])`: "([^"]*)"$/gm)) out[m[1]] = m[2];
  return out;
}
/** Fill each {slot} as the page would; a slot with no value is a test bug. */
function fillLocal(template, values) {
  return String(template).replace(/\{([^{}]+)\}/g, (_, k) => {
    if (!Object.prototype.hasOwnProperty.call(values, k)) throw new Error(`fillLocal: no value for {${k}} in ${show(template)}`);
    return String(values[k]);
  });
}

// ── rows, checks and entries, built by hand ──────────────────────────────────────────────────────────────────────

// tapestryKeys shaped as UUIDs. The number is the last twelve digits, so the order by key is the order by number.
const vk = (n) => `0a1b2c3d-0000-4000-8000-${pad(n, 12)}`;
const nOf = (r) => (r && typeof r.tapestryKey === 'string' ? Number(r.tapestryKey.slice(-12)) : r);
const WORD_REF = { tapestryKey: vk(1), name: 'word' };
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const BUILT_AT = '2026-12-11T09:08:00.000Z';

// Labels as graph list-nodes answers them: A to Z without case, then as written, TapestryNode included.
const ITEM = ['ListItem', 'NostrEvent', 'TapestryNode'];
const HEADER = ['ConceptHeader', 'ListHeader', 'NostrEvent', 'TapestryNode'];
const SCORECARD = ['ListItem', 'NostrEvent', 'ScoreCard', 'TapestryNode'];

/** A word's row as graph list-nodes answers it: R.NODE's five facts, then labels, kind, workedOutName, concepts, description. */
const wordRow = (n, name, labels = ITEM, more = {}) => ({
  address: null, author: null, name, own: true, tapestryKey: vk(n),
  labels: [...labels], kind: 'word', workedOutName: null, concepts: [WORD_REF], description: null, ...more,
});
/** A row of the tail, a node that is not a word, as list-nodes answers it with words=false. */
const tailRow = (i) => ({
  address: null, author: null, name: null, own: true, tapestryKey: vk(500000 + i),
  labels: ['NostrEventTag', 'TapestryNode'], kind: 'tag-node', workedOutName: `json tag node of tail ${pad(i, 5)}`, concepts: [], description: null,
});

// The concepts and their JSON Schema nodes, as a check names them.
const concept = (n, name, key) => ({ tapestryKey: vk(n), name, key });
const C = {
  word: concept(11, 'word', 'word'),
  dog: concept(12, 'dog', 'dog'),
  coreNodesGraph: concept(13, 'core nodes graph', 'coreNodesGraph'),
  graph: concept(14, 'graph', 'graph'),
  ruling: concept(15, 'ruling', 'ruling'),
};
const SCHEMA = Object.fromEntries(Object.entries(C).map(([k, c], i) => [k, { tapestryKey: vk(21 + i), name: `JSON schema for the concept of ${c.name}` }]));
/** One check in check-node's CHECK shape. */
const check = (c, outcome, cause = null, findings = [], problem = null) => ({ schema: SCHEMA[c.key], concept: c, outcome, cause, problem, findings, olderWordSchema: false });
const missing = (section, name) => ({ keyword: 'required', path: section, schemaPath: `#/properties/${section}/required`, params: { missingProperty: name }, words: `\`${section}.${name}\` is required` });
const passes = (c) => check(c, 'passes');
const fails = (c, ...findings) => check(c, 'fails', null, findings);
const noJson = (c) => check(c, 'fails', 'no-json');
const unusable = (c) => check(c, 'unchecked', 'schema', [], "the JSON schema doesn't compile");
const unreadable = (c) => check(c, 'unchecked', 'unreadable-json');

/** A check-nodes entry for a word, { node, word, row, built, builtAt, json, checks }. */
const wordEntry = (row, checks, more = {}) => ({ node: row.tapestryKey, word: true, row, built: true, builtAt: BUILT_AT, json: 'held', checks, ...more });
/** A check-nodes entry for a key that is no word. */
const notWord = (n) => ({ node: vk(n), word: false, row: null, built: false, builtAt: null, json: null, checks: [] });
/** A word whose checks give one mark, or none ('none': a word with no check). */
function marked(row, mark) {
  const checks = {
    passes: () => [passes(C.dog), passes(C.word)],
    fails: () => [passes(C.word), fails(C.dog, missing('dog', 'name'))],
    unchecked: () => [unusable(C.dog), passes(C.word)],
    none: () => [],
  }[mark];
  if (!checks) throw new Error(`marked: no mark ${show(mark)}`);
  return wordEntry(row, checks());
}
/** The hook's Map, from tapestryKey to entry (Amendment 1, point 2). */
const mapOf = (entries) => new Map(entries.map((e) => [e.node, e]));

/** A view as useTableView gives it, with the new SPEC. */
const view = (more = {}) => ({ filter: '', choice: 'all', sort: 'name', dir: 'asc', page: 1, labels: [], ...more });

/** What a row reads as in a message: its name, else its key's number. */
const label = (r) => (r && typeof r === 'object' ? (r.name || r.workedOutName || `#${nOf(r)}`) : show(r));
/** Where two lists of rows first differ, or null when they are the same rows in the same order. */
function firstDiff(got, want) {
  if (!Array.isArray(got)) return `is ${show(got)}, not a list`;
  const n = Math.max(got.length, want.length);
  for (let i = 0; i < n; i++) {
    if (!same(got[i], want[i])) return `hold ${got.length} rows, want ${want.length}; the first difference is at ${i}: ${label(got[i])} where ${label(want[i])} belongs`;
  }
  return null;
}

// ── VL1: the words ───────────────────────────────────────────────────────────────────────────────────────────────

test('VL1: the words. WORDS.VN1, VN2 and VN3 are the story\'s three strings marked *(new words)*, in its order (the column heading, the button, the strip line), and fill(WORDS.VN3, { m: "3", n: "3,036" }) gives the sentence with both filled', () => {
  const want = storyNewWords();
  const adr = adrNewWords();
  assert(same(adr, want), `VL1: ${ADR} Decision 7 and the story should give the same three strings; the ADR gives ${show(adr)}, the story ${show(want)}`);
  assert(want.VN3.includes('{m}') && want.VN3.includes('{n}'), `VL1: the story's strip line should hold {m} and {n}; it reads ${show(want.VN3)}; the story changed`);
  const filled = fillLocal(want.VN3, { m: '3', n: '3,036' });
  const M = wordsModule('VL1', 'fill()');
  const wrong = [];
  for (const [id, value] of Object.entries(want)) {
    if (!(id in M.WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (M.WORDS[id] !== value) wrong.push(`WORDS.${id} is ${show(M.WORDS[id])}, want ${show(value)}`);
  }
  if (typeof M.WORDS.VN3 === 'string') {
    let got;
    try { got = M.fill(M.WORDS.VN3, { m: '3', n: '3,036' }); } catch (err) { got = `threw "${err.message}"`; }
    if (got !== filled) wrong.push(`fill(WORDS.VN3, { m: "3", n: "3,036" }) is ${show(got)}, want ${show(filled)}`);
  }
  assert(wrong.length === 0, `VL1: ${wrong.join('; ')} (${ADR} Decision 7: "src/lib/explorerWords.js gains, as the story approved them: VN1, VN2, VN3"; the test plan, "The words")`);
});

// ── VL2: the modules ─────────────────────────────────────────────────────────────────────────────────────────────

const SOURCE_PARTS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g;
/** The source with comments and string literals blanked (test/tapestry-explorer-lib.test.js's L1). */
const codeOnly = (src) => src.replace(SOURCE_PARTS, (m) => (m[0] === '/' ? ' ' : m[0] + m[0]));
/** The source with comments blanked and string literals kept, so a require's module name can be read. */
const withoutComments = (src) => src.replace(SOURCE_PARTS, (m) => (m[0] === '/' ? ' ' : m));
const MAY_REQUIRE = ['./explorerWord', './explorerWords', './explorerConcept', './explorerNodes'];
const NEW_SPEC_PARTS = { choices: ['all', 'passes', 'fails', 'unchecked'], sorts: ['name', 'labels', 'marks'] };

test('VL2: the modules. explorerNodeMarks.js is plain CommonJS that requires only ./explorerWord, ./explorerWords, ./explorerConcept and ./explorerNodes, and exports nodeCell, markOfEntry, markCountsOf, markPage and stitchPage. explorerNodes.js\'s SPEC is { choices: [all, passes, fails, unchecked], sorts: [name, labels, marks], labels }', () => {
  const probe = codeOnly(['const a = "the instance\'s owner";', "const b = require('./x');", 'module.exports = { a, b };'].join(NL));
  assert(/\brequire\s*\(/.test(probe) && /\bmodule\.exports\b/.test(probe), `VL2: the suite's own stripper hides code after an apostrophe in a double-quoted string; it left ${show(probe)}`);
  const wrong = [];
  const file = path.join(LIB_DIR, 'explorerNodeMarks.js');
  if (!fs.existsSync(file)) wrong.push(`src/lib/explorerNodeMarks.js does not exist yet (${A1}, point 1)`);
  else {
    const src = fs.readFileSync(file, 'utf8');
    const code = codeOnly(src);
    if (!/\bmodule\.exports\b/.test(code)) wrong.push('explorerNodeMarks.js does not use module.exports');
    if (/^\s*export\b/m.test(code)) wrong.push('explorerNodeMarks.js uses an ES export');
    if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('explorerNodeMarks.js holds an import');
    const named = [...withoutComments(src).matchAll(/\brequire\s*\(\s*(['"])([^'"]*)\1\s*\)/g)].map((m) => m[2]);
    const calls = (code.match(/\brequire\s*\(/g) || []).length;
    if (calls !== named.length) wrong.push(`explorerNodeMarks.js holds ${calls} require() call(s), ${named.length} of them naming one module as a string literal`);
    const outside = named.filter((r) => !MAY_REQUIRE.includes(r.replace(/\.js$/, '')));
    if (outside.length) wrong.push(`explorerNodeMarks.js requires ${show(outside)}, outside ${show(MAY_REQUIRE)}`);
    let M = null;
    try { delete require.cache[require.resolve(file)]; M = require(file); } catch (err) { wrong.push(`explorerNodeMarks.js could not be loaded: ${err.message}`); }
    if (M) for (const f of MARK_FUNCTIONS) if (typeof M[f] !== 'function') wrong.push(`explorerNodeMarks.js does not export ${f}()`);
  }
  const N = nodesModule('VL2', 'SPEC', 'LABELS');
  const want = { ...NEW_SPEC_PARTS, labels: N.LABELS.map((l) => l && l.label) };
  if (!same(N.SPEC, want)) wrong.push(`explorerNodes.js's SPEC is ${show(N.SPEC)}, want ${show(want)} (${ADR} Decision 4, "The view")`);
  assert(wrong.length === 0, `VL2: ${wrong.join('; ')} (${A1}, point 1: "plain CommonJS that may require ./explorerWord, ./explorerWords, ./explorerConcept and ./explorerNodes, and nothing else"; ${PLAN})`);
});

// ── VL3 and VL4: a word's cell, its mark and the counts ──────────────────────────────────────────────────────────

/**
 * VL3's cases. `from` names the checks whose reasons the cell gives, by place in the entry. `ids` and `lines` are the
 * reason ids and lines the plan's rule gives, written by hand, and checked against reasonsOf and linesOf first.
 */
function cellCases() {
  const row = (n, name) => wordRow(n, name);
  return [
    {
      what: 'every check passes',
      entry: wordEntry(row(201, 'Rover'), [passes(C.dog), passes(C.word)]),
      mark: 'passes', from: [], ids: [], lines: [],
    },
    {
      what: 'one failing check (RS2)',
      entry: wordEntry(row(202, 'Spot'), [fails(C.dog, missing('dog', 'name'))]),
      mark: 'fails', from: [0], ids: ['RS2'], lines: ['RL6'],
    },
    {
      what: 'two failing checks after a passing one: the first failing check\'s reasons, then the second\'s, the lines joined in that order',
      entry: wordEntry(row(203, 'core nodes graph for the concept of class threads'), [
        passes(C.word), fails(C.coreNodesGraph, missing('coreNodesGraph', 'slug')), fails(C.graph, missing('graph', 'graphType')),
      ]),
      mark: 'fails', from: [1, 2], ids: ['RS2', 'RS2'], lines: ['RL6', 'RL6'],
    },
    {
      what: 'two failing checks, the first with two findings: each check\'s lines through linesOf, then joined',
      entry: wordEntry(row(204, 'twin findings'), [
        fails(C.coreNodesGraph, missing('coreNodesGraph', 'slug'), missing('coreNodesGraph', 'graphContext')), fails(C.graph, missing('graph', 'graphType')),
      ]),
      mark: 'fails', from: [0, 1], ids: ['RS2', 'RS2', 'RS2'], lines: [null, 'RL6', 'RL6'],
    },
    {
      what: 'no Tapestry JSON and never built (RS4)',
      entry: wordEntry(row(205, 'Stop asking me how to do it. You figure it out.'), [noJson(C.ruling)], { built: false, builtAt: null, json: 'missing' }),
      mark: 'fails', from: [0], ids: ['RS4'], lines: ['RL1'],
    },
    {
      what: 'no Tapestry JSON with a build date (RS5 with the entry\'s builtAt: the entry is reasonsOf\'s answer)',
      entry: wordEntry(row(206, 'built gone'), [noJson(C.dog), noJson(C.word)], { builtAt: '2026-11-16T09:08:00.000Z', json: 'missing' }),
      mark: 'fails', from: [0, 1], ids: ['RS5', 'RS5'], lines: ['RL1', 'RL1'],
    },
    {
      what: 'one check that could not be checked (RS11) and one passing',
      entry: wordEntry(row(207, 'broken schema'), [passes(C.word), unusable(C.dog)]),
      mark: 'unchecked', from: [1], ids: ['RS11'], lines: ['RL5'],
    },
    {
      what: 'two checks that could not be checked: the first one\'s reasons alone',
      entry: wordEntry(row(208, 'spoil'), [passes(C.word), unreadable(C.dog), unusable(C.coreNodesGraph)]),
      mark: 'unchecked', from: [1], ids: ['RS10'], lines: ['RL4'],
    },
    {
      what: 'one check that could not be checked, then one failing: fails, with the failing check\'s reasons alone',
      entry: wordEntry(row(209, 'mixed'), [unusable(C.dog), fails(C.word, missing('word', 'slug'))]),
      mark: 'fails', from: [1], ids: ['RS2'], lines: ['RL6'],
    },
  ];
}
/** The entries whose cell is null. */
const NULL_CASES = () => [
  ['a word with no check (no validation node, nothing to check)', wordEntry(wordRow(210, 'no validation node'), [])],
  ['an entry with word: false', notWord(211)],
  ['no entry (undefined)', undefined],
  ['no entry (null)', null],
];
/** The cell the plan's rule gives, its reasons and lines through reasonsOf and linesOf; checked against the hand ids. */
function expectedCell(E, W, c) {
  const per = c.from.map((i) => E.reasonsOf(c.entry.checks[i], c.entry, W));
  const want = { mark: c.mark, reasons: per.flat(), lines: per.flatMap((reasons) => E.linesOf(reasons)) };
  const ids = want.reasons.map((r) => r && r.id);
  assert(same(ids, c.ids) && same(want.lines, c.lines), `the fixture "${c.what}" should give the reasons ${show(c.ids)} and the lines ${show(c.lines)} through explorerWord.js; it gives ${show(ids)} and ${show(want.lines)}; the fixture or explorerWord.js changed`);
  return want;
}
const cellText = (cell) => (cell && typeof cell === 'object' ? `${show(cell.mark)} with the reasons ${show((cell.reasons || []).map((r) => r && r.id))} and the lines ${show(cell.lines)}` : show(cell));

test('VL3: nodeCell(entry, WORDS). Fails when any check fails, its reasons every failing check\'s reasonsOf in the entry\'s order, its lines each such check\'s linesOf, joined; unchecked when any could not be checked, with the first such check\'s reasons and lines; passes with none. A word with no check, an entry with word: false, and no entry each give null', () => {
  const E = wordModule('VL3');
  const { WORDS } = wordsModule('VL3');
  const cases = cellCases().map((c) => ({ ...c, want: expectedCell(E, WORDS, c) }));
  assert(E.reasonsOf(cases[2].entry.checks[1], cases[2].entry, WORDS)[0].fills.path === 'coreNodesGraph.slug', 'VL3: the fixture for core nodes graph should give "coreNodesGraph.slug" as its first reason\'s path');
  const M = marksModule('VL3', 'nodeCell()');
  const wrong = [];
  for (const c of cases) {
    const before = show(c.entry);
    let got;
    try { got = M.nodeCell(c.entry, WORDS); } catch (err) { wrong.push(`${c.what}: nodeCell threw "${err.message}"`); continue; }
    if (!same(got, c.want)) wrong.push(`${c.what}: nodeCell gives ${cellText(got)}, want ${cellText(c.want)}${got && c.want.reasons.length && !same(got.reasons, c.want.reasons) ? ` (the reasons: got ${show(got.reasons)}, want ${show(c.want.reasons)}, reasonsOf over the same check and entry)` : ''}`);
    if (show(c.entry) !== before) wrong.push(`${c.what}: nodeCell changed the entry`);
  }
  for (const [what, entry] of NULL_CASES()) {
    let got;
    try { got = M.nodeCell(entry, WORDS); } catch (err) { got = `threw "${err.message}"`; }
    if (got !== null) wrong.push(`${what}: nodeCell gives ${cellText(got)}, want null`);
  }
  assert(wrong.length === 0, `VL3: ${wrong.join('; ')} (${ADR} Decision 6: "The mark is the worst over every check", "For fails: the reasons of every failing check, in the entry's order ... The lines go through linesOf per check, then join", "For unchecked: the first unchecked check's reasons and lines", "A word with no check ... null"; ${PLAN}, nodeCell)`);
});

test('VL4: markOfEntry follows nodeCell\'s mark on VL3\'s cases, null on its null cases. markCountsOf over a Map of 3 failing entries, 2 unchecked, 4 passing, an entry with word: false and a word with no check gives { passes: 4, fails: 3, unchecked: 2 }; an empty Map gives zeros', () => {
  const cases = cellCases();
  const M = marksModule('VL4', 'markOfEntry()', 'markCountsOf()');
  const wrong = [];
  for (const c of cases) {
    let got;
    try { got = M.markOfEntry(c.entry); } catch (err) { got = `threw "${err.message}"`; }
    if (got !== c.mark) wrong.push(`markOfEntry, ${c.what}: ${show(got)}, want ${show(c.mark)}`);
  }
  for (const [what, entry] of NULL_CASES()) {
    let got;
    try { got = M.markOfEntry(entry); } catch (err) { got = `threw "${err.message}"`; }
    if (got !== null) wrong.push(`markOfEntry, ${what}: ${show(got)}, want null`);
  }
  let n = 300;
  const some = (mark, count) => range(1, count).map(() => { n += 1; return marked(wordRow(n, `${mark} word ${n}`), mark); });
  const entries = mapOf([...some('fails', 3), ...some('unchecked', 2), ...some('passes', 4), notWord(399), marked(wordRow(398, 'no check'), 'none')]);
  const sizeBefore = entries.size;
  const counts = [
    ['the Map of eleven entries', entries, { passes: 4, fails: 3, unchecked: 2 }],
    ['an empty Map', new Map(), { passes: 0, fails: 0, unchecked: 0 }],
  ];
  for (const [what, map, want] of counts) {
    let got;
    try { got = M.markCountsOf(map); } catch (err) { got = `threw "${err.message}"`; }
    if (!same(got, want)) wrong.push(`markCountsOf, ${what}: ${show(got)}, want ${show(want)}`);
  }
  if (entries.size !== sizeBefore) wrong.push('markCountsOf changed the Map');
  assert(wrong.length === 0, `VL4: ${wrong.join('; ')} (${ADR} Decision 6: "markOfEntry(entry): nodeCell's mark, or null"; "markCountsOf(entries) → { passes, fails, unchecked } over the entries whose mark is not null"; ${A1}, point 2: entries is the hook's Map; ${PLAN})`);
});

// ── VL5: requestOf with opts ─────────────────────────────────────────────────────────────────────────────────────

test('VL5: requestOf(view, opts). sort=marks asks for sort=name with the view\'s dir. held asks for sort=name&dir=asc whatever the view\'s sort and dir. words: false adds words=false alone; words: true and no opts add none. The choice is never sent, and no opts keeps NL15\'s request', () => {
  const { requestOf } = nodesModule('VL5', 'requestOf()');
  const BASE = ['dir', 'limit', 'offset', 'pov', 'sort'];
  const keysOf = (q) => [...new Set([...q.keys()])].sort();
  const cases = [
    ['the marks sort, Passes first (dir desc), no opts', [view({ page: 2, sort: 'marks', dir: 'desc' })], { sort: 'name', dir: 'desc', offset: '25' }, {}, BASE],
    ['the marks sort, Fails first, with {}', [view({ sort: 'marks', dir: 'asc' }), {}], { sort: 'name', dir: 'asc' }, {}, BASE],
    ['the marks sort with words: false', [view({ sort: 'marks', dir: 'desc', choice: 'all' }), { words: false }], { sort: 'name', dir: 'desc', words: 'false' }, {}, [...BASE, 'words']],
    ['held: a Fails view by labels, Z to A, with a filter and a label', [view({ page: 3, choice: 'fails', sort: 'labels', dir: 'desc', filter: 'rover', labels: ['NostrEventTag'] }), { held: true }],
      { sort: 'name', dir: 'asc', offset: '50', filter: 'rover', limit: '25', pov: 'everyone' }, { labels: ['NostrEventTag'] }, [...BASE, 'filter', 'labels']],
    ['held: the marks sort, Passes first', [view({ choice: 'passes', sort: 'marks', dir: 'desc' }), { held: true }], { sort: 'name', dir: 'asc' }, {}, BASE],
    ['held and words: false together', [view({ sort: 'marks', dir: 'desc' }), { held: true, words: false }], { sort: 'name', dir: 'asc', words: 'false' }, {}, [...BASE, 'words']],
    ['words: false alone, on page 1 by name', [view(), { words: false }], { pov: 'everyone', limit: '25', offset: '0', sort: 'name', dir: 'asc', words: 'false' }, {}, [...BASE, 'words']],
    ['words: true adds no words', [view({ sort: 'labels', dir: 'desc' }), { words: true }], { sort: 'labels', dir: 'desc' }, {}, BASE],
    ['a mark choice with no opts: the choice is not sent', [view({ choice: 'unchecked', page: 4 })], { sort: 'name', dir: 'asc', offset: '75' }, {}, BASE],
    // NL15's own views, with no opts: today's request.
    ['NL15: page 3, no opts', [view({ page: 3 })], { pov: 'everyone', limit: '25', offset: '50', sort: 'name', dir: 'asc' }, {}, BASE],
    ['NL15: by labels, Z to A, with a filter and two labels, no opts', [view({ sort: 'labels', dir: 'desc', filter: 'rover', labels: ['NostrEventTag', 'GraphChange'] })],
      { sort: 'labels', dir: 'desc', filter: 'rover', offset: '0' }, { labels: ['NostrEventTag', 'GraphChange'] }, [...BASE, 'filter', 'labels']],
  ];
  const wrong = [];
  for (const [what, args, singles, lists, wantKeys] of cases) {
    let q;
    try { q = requestOf(...args); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!(q instanceof URLSearchParams)) { wrong.push(`${what}: requestOf gives ${show(q)}, not a URLSearchParams`); continue; }
    for (const [k, want] of Object.entries(singles)) if (q.get(k) !== want) wrong.push(`${what}: ${k} is ${show(q.get(k))}, want ${show(want)} (${show(String(q))})`);
    for (const [k, want] of Object.entries(lists)) if (!same(q.getAll(k), want)) wrong.push(`${what}: the ${k} values are ${show(q.getAll(k))}, want ${show(want)}`);
    if (q.has('choice')) wrong.push(`${what}: the request sends choice=${q.get('choice')}; the choice is never sent`);
    if (!same(keysOf(q), [...wantKeys].sort())) wrong.push(`${what}: the request's parameters are ${show(keysOf(q))}, want ${show([...wantKeys].sort())} (${show(String(q))})`);
    for (const k of ['pov', 'sort', 'dir', 'words']) if (q.getAll(k).length > 1) wrong.push(`${what}: ${k} stands ${q.getAll(k).length} times`);
  }
  // No opts, undefined and {} ask the same.
  const sorted = (q) => [...q.entries()].map(([k, v]) => `${k}=${v}`).sort().join('&');
  const v = view({ page: 2, filter: 'apple', labels: ['ListItem'] });
  const plain = sorted(requestOf(v));
  for (const [what, opts] of [['undefined', undefined], ['{}', {}], ['{ words: true }', { words: true }], ['{ held: false, words: true }', { held: false, words: true }]]) {
    const got = sorted(requestOf(v, opts));
    if (got !== plain) wrong.push(`opts ${what} should ask what no opts asks, ${show(plain)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `VL5: ${wrong.join('; ')} (${ADR} Decision 6: "requestOf(view, { held, words }): today's request, but sort=marks asks for name, a held view asks with no mark, and words: false adds words=false"; Decision 4: the stitched read sends words=false, sort=name, dir=asc; ${PLAN}, requestOf(view, opts))`);
});

// ── VL6: markPage's choice, labels and filter ────────────────────────────────────────────────────────────────────

test('VL6: markPage(entries, view, all). A mark choice lists only its words; a word with no mark and an entry with word: false never show. matched counts the mark\'s words carrying any asked label whose shown name holds the filter without case; a row with no shown name matches only \'\'. total is all when it is a number (0 included), else every word entry carrying the labels, any mark or none. ScoreCard lists the one word carrying it', () => {
  const rows = {
    fa: wordRow(601, 'Apple pie'),
    fb: wordRow(602, 'Crab apple'),
    fc: wordRow(603, null),
    // A name of '' with a worked-out name: the shown name is the worked-out name.
    fd: wordRow(604, '', ITEM, { workedOutName: 'Applesauce worked' }),
    pa: wordRow(611, 'apple tart'),
    pb: wordRow(612, 'Plum', SCORECARD),
    pc: wordRow(613, 'Fig', HEADER),
    ua: wordRow(621, 'Quince'),
    nm: wordRow(631, 'Apple with no check'),
  };
  const MARKS = { fa: 'fails', fb: 'fails', fc: 'fails', fd: 'fails', pa: 'passes', pb: 'passes', pc: 'passes', ua: 'unchecked', nm: 'none' };
  const entries = mapOf([...Object.keys(rows).reverse().map((id) => marked(rows[id], MARKS[id])), notWord(641), notWord(642)]);
  const idOf = new Map(Object.entries(rows).map(([id, r]) => [r.tapestryKey, id]));
  const idsOf = (list) => (Array.isArray(list) ? list.map((r) => (r && idOf.get(r.tapestryKey)) || label(r)).sort() : show(list));
  // The word entries carry: ITEM (fa, fb, fc, fd, pa, ua, nm), SCORECARD (pb, which also carries ListItem) and HEADER
  // (pc). So with all null, total is 9 with no label, 8 for ListItem, 1 for ScoreCard and 2 for ScoreCard or
  // ConceptHeader: every word entry carrying the labels, whatever its mark, the word with no mark included.
  // `all` is what list-nodes gives for the view's labels with no filter: 29,708 is the owner's instance with no label.
  const OMIT = Symbol('all left out');
  const cases = [
    // [what, view, all, rows, total, matched]
    ['Fails, all 29,708: its four words, total all', view({ choice: 'fails' }), 29708, ['fa', 'fb', 'fc', 'fd'], 29708, 4],
    ['Fails, all null: total every word entry, 9, the other marks and the word with no mark included', view({ choice: 'fails' }), null, ['fa', 'fb', 'fc', 'fd'], 9, 4],
    ['Passes, all null: its three words, total 9', view({ choice: 'passes' }), null, ['pa', 'pb', 'pc'], 9, 3],
    ['Could not be checked, all 29,708: its one word', view({ choice: 'unchecked' }), 29708, ['ua'], 29708, 1],
    ['Fails with the filter APPLE, all 29,708: the shown name, without case, the worked-out name for a name of \'\'', view({ choice: 'fails', filter: 'APPLE' }), 29708, ['fa', 'fb', 'fd'], 29708, 3],
    ['Fails with the filter APPLE, all null: the filter leaves total alone', view({ choice: 'fails', filter: 'APPLE' }), null, ['fa', 'fb', 'fd'], 9, 3],
    ['Fails with the filter x, all null: the row with no shown name matches no filter but \'\'', view({ choice: 'fails', filter: 'x' }), null, [], 9, 0],
    ['Passes with the label ScoreCard, all 12 (list-nodes\' count for it): the one word carrying it', view({ choice: 'passes', labels: ['ScoreCard'] }), 12, ['pb'], 12, 1],
    ['Passes with the label ScoreCard, all null: the one word entry carrying it', view({ choice: 'passes', labels: ['ScoreCard'] }), null, ['pb'], 1, 1],
    ['Passes with ScoreCard and ConceptHeader, all null: a row carrying any of them', view({ choice: 'passes', labels: ['ScoreCard', 'ConceptHeader'] }), null, ['pb', 'pc'], 2, 2],
    ['Passes with TapestryNode, which every row carries, all null', view({ choice: 'passes', labels: ['TapestryNode'] }), null, ['pa', 'pb', 'pc'], 9, 3],
    ['Fails with ListItem, all null: every word entry carrying it, of any mark or none', view({ choice: 'fails', labels: ['ListItem'] }), null, ['fa', 'fb', 'fc', 'fd'], 8, 4],
    ['Fails with ListItem, all 0: a number, so total 0 though word entries carry the label', view({ choice: 'fails', labels: ['ListItem'] }), 0, ['fa', 'fb', 'fc', 'fd'], 0, 4],
    ['Passes with ScoreCard and the filter apple, all 12: total 12, matched 0', view({ choice: 'passes', labels: ['ScoreCard'], filter: 'apple' }), 12, [], 12, 0],
    ['Fails with the label NostrUser, which no word carries, all null', view({ choice: 'fails', labels: ['NostrUser'] }), null, [], 0, 0],
    ['Fails with all left out: as null, total 9', view({ choice: 'fails' }), OMIT, ['fa', 'fb', 'fc', 'fd'], 9, 4],
  ];
  const M = marksModule('VL6', 'markPage()');
  const wrong = [];
  for (const [what, v, all, ids, total, matched] of cases) {
    let got;
    try { got = all === OMIT ? M.markPage(entries, v) : M.markPage(entries, v, all); } catch (err) { wrong.push(`${what}: markPage threw "${err.message}"`); continue; }
    if (!got || typeof got !== 'object') { wrong.push(`${what}: markPage gives ${show(got)}`); continue; }
    if (!same(Object.keys(got).sort(), ['matched', 'offset', 'rows', 'total'])) wrong.push(`${what}: markPage's keys are ${show(Object.keys(got).sort())}, want rows, total, matched and offset`);
    if (!same(idsOf(got.rows), [...ids].sort())) wrong.push(`${what}: the rows are ${show(idsOf(got.rows))}, want ${show([...ids].sort())}`);
    if (got.total !== total) wrong.push(`${what}: total is ${show(got.total)}, want ${total}`);
    if (got.matched !== matched) wrong.push(`${what}: matched is ${show(got.matched)}, want ${matched}`);
    if (got.offset !== 0) wrong.push(`${what}: offset is ${show(got.offset)}, want 0`);
    if (Array.isArray(got.rows) && got.rows.some((r) => !Object.values(rows).includes(r))) wrong.push(`${what}: a row is not an entry's own row (entry.row)`);
  }
  if (entries.size !== 11) wrong.push(`markPage changed the Map: it holds ${entries.size} entries, want 11`);
  assert(wrong.length === 0, `VL6: ${wrong.join('; ')} (${ADR} Decision 6, markPage steps 1 to 3, and ${A1}, point 6: "Its matched is the mark's words that carry the labels and hold the filter"; "Its total is all when that is a number. Otherwise ... it is the count of word entries carrying the labels, every mark included"; ${PLAN}, markPage(entries, view, all): "The choice", "The labels", "The filter ... The shown name is the row.name that is a non-empty string, else the non-empty workedOutName, else none, and a row with no shown name matches only an empty filter. Their count is matched")`);
});

// ── VL7: markPage's orders, by hand ──────────────────────────────────────────────────────────────────────────────

// id: [key number, name, labels]. Keys are fixed, so the order by key is the same on every run; the two named apple
// have keys in the reverse of the order they are written, and so do the two with no name.
const ORDER_ROWS = {
  'zebra-upper': [30, 'Zebra', ITEM],
  'zebra-lower': [10, 'zebra', ITEM],
  'apple-upper': [50, 'Apple', ITEM],
  'apple-a': [41, 'apple', ITEM],
  'apple-b': [40, 'apple', ITEM],
  'no-name-b': [60, null, ITEM],
  'no-name-a': [20, null, ITEM],
  banana: [70, 'Banana', SCORECARD],
  // Three more, for the labels order: a header word, a label equal to ScoreCard without case, and a label between.
  dog: [80, 'dog', HEADER],
  cherry: [5, 'cherry', ['ListItem', 'NostrEvent', 'Scorecard', 'TapestryNode']],
  mango: [90, 'mango', ['ListItem', 'NostrEvent', 'Property', 'TapestryNode']],
};
// Written out by hand. Name: the rows with a name by the name lowercased, then as written, then key, all three reversed
// by desc; then the rows with none, by key, reversed by desc. Labels: the labels other than TapestryNode joined with a
// space, lowercased, then as written, both reversed by desc, ties in the name order A to Z.
const NAME_ASC = ['apple-upper', 'apple-b', 'apple-a', 'banana', 'cherry', 'dog', 'mango', 'zebra-upper', 'zebra-lower', 'no-name-a', 'no-name-b'];
const NAME_DESC = ['zebra-lower', 'zebra-upper', 'mango', 'dog', 'cherry', 'banana', 'apple-a', 'apple-b', 'apple-upper', 'no-name-b', 'no-name-a'];
const LABELS_ASC = ['dog', 'apple-upper', 'apple-b', 'apple-a', 'zebra-upper', 'zebra-lower', 'no-name-a', 'no-name-b', 'mango', 'banana', 'cherry'];
const LABELS_DESC = ['cherry', 'banana', 'mango', 'apple-upper', 'apple-b', 'apple-a', 'zebra-upper', 'zebra-lower', 'no-name-a', 'no-name-b', 'dog'];

/** The plan's rule as a comparator, used only to check the hand lists above. */
function ruleOrder(rows, sort, dir) {
  const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const d = dir === 'desc' ? -1 : 1;
  const byName = (dd) => (a, b) => {
    const na = a.name || null;
    const nb = b.name || null;
    if ((na === null) !== (nb === null)) return na === null ? 1 : -1;
    if (na === null) return dd * byCode(a.tapestryKey, b.tapestryKey);
    return dd * (byCode(na.toLowerCase(), nb.toLowerCase()) || byCode(na, nb) || byCode(a.tapestryKey, b.tapestryKey));
  };
  const cell = (r) => r.labels.filter((l) => l !== 'TapestryNode').join(' ');
  const byLabels = (a, b) => d * (byCode(cell(a).toLowerCase(), cell(b).toLowerCase()) || byCode(cell(a), cell(b))) || byName(1)(a, b);
  return [...rows].sort(sort === 'labels' ? byLabels : sort === 'marks' ? byName(1) : byName(d));
}

test('VL7: markPage\'s orders, written out by hand over Zebra, zebra, Apple, two named apple, two with no name, Banana carrying ScoreCard, and three more. name A to Z and Z to A: lowercased, then as written, then key, the rows with no name last both ways, by key reversed under desc. labels both ways, ties in name order A to Z. marks: name order A to Z both ways', () => {
  const rows = Object.fromEntries(Object.entries(ORDER_ROWS).map(([id, [n, name, labels]]) => [id, wordRow(n, name, labels)]));
  const idOf = new Map(Object.entries(rows).map(([id, r]) => [r.tapestryKey, id]));
  const ids = (list) => (Array.isArray(list) ? list.map((r) => (r && idOf.get(r.tapestryKey)) || label(r)) : show(list));
  const all = Object.values(rows);
  const orders = [
    ['name, A to Z', 'name', 'asc', NAME_ASC],
    ['name, Z to A', 'name', 'desc', NAME_DESC],
    ['labels, A to Z', 'labels', 'asc', LABELS_ASC],
    ['labels, Z to A', 'labels', 'desc', LABELS_DESC],
    ['marks, Fails first: name order A to Z', 'marks', 'asc', NAME_ASC],
    ['marks, Passes first: name order A to Z', 'marks', 'desc', NAME_ASC],
  ];
  for (const [what, sort, dir, want] of orders) {
    const rule = ids(ruleOrder(all, sort, dir));
    assert(same(rule, want), `VL7: the hand order for ${what} should be the plan's rule; the rule gives ${show(rule)}, the hand list ${show(want)}; a row or the rule changed`);
  }
  const entries = mapOf(all.map((r) => marked(r, 'passes')));
  const M = marksModule('VL7', 'markPage()');
  const wrong = [];
  for (const [what, sort, dir, want] of orders) {
    let got;
    // all null: total falls back to the word entries, all eleven (Amendment 1, point 6).
    try { got = M.markPage(entries, view({ choice: 'passes', sort, dir }), null); } catch (err) { wrong.push(`${what}: markPage threw "${err.message}"`); continue; }
    if (!got || !same(ids(got.rows), want)) wrong.push(`${what}: the rows are ${got ? show(ids(got.rows)) : show(got)}, want ${show(want)}`);
    if (got && (got.total !== all.length || got.matched !== all.length || got.offset !== 0)) wrong.push(`${what}: total, matched and offset are ${show([got.total, got.matched, got.offset])}, want ${show([all.length, all.length, 0])}`);
  }
  assert(wrong.length === 0, `VL7: ${wrong.join('; ')} (${ADR} Decision 6, markPage step 4, and "The Tester pins markPage's name and label orders against list-nodes' on the same rows, including names that differ only in case and names with no name"; ${PLAN}, markPage, "The order")`);
});

// ── VL8: markPage's paging ───────────────────────────────────────────────────────────────────────────────────────

test('VL8: markPage\'s paging. 610 failing rows give 25 pages: page 1 holds rows 1 to 25, page 25 the last 10 at offset 600. Page 26 and page 99 give the last page. 600 rows (a label) give page 24 for page 25. A filter matching 9 gives page 1 for page 3. 0 rows give offset 0. total both ways: all a number (29,708) gives all, all null gives the word entries carrying the labels (610, or 600 for ListItem), and a choice with no word keeps that total', () => {
  const N = 610;
  // Every 61st row is a header word, so 600 rows carry ListItem.
  const rows = range(1, N).map((i) => wordRow(1000 + i, `failing word ${pad(i, 4)}`, i % 61 === 0 ? HEADER : ITEM));
  const entries = mapOf(rows.slice().reverse().map((r) => marked(r, 'fails')));
  const items = rows.filter((_, i) => (i + 1) % 61 !== 0);
  assert(items.length === 600, `VL8: the case should hold 600 rows carrying ListItem; it holds ${items.length}`);
  const slice = (list, a, b) => list.slice(a, b);
  // `all` is list-nodes' count for the view's labels with no filter: 29,708 on the owner's instance with no label.
  const ALL = 29708;
  const cases = [
    // [what, view, all, want]
    ['page 1, all 29,708', view({ choice: 'fails', page: 1 }), ALL, { rows: slice(rows, 0, 25), total: ALL, matched: N, offset: 0 }],
    ['page 2, all null: total the 610 word entries', view({ choice: 'fails', page: 2 }), null, { rows: slice(rows, 25, 50), total: N, matched: N, offset: 25 }],
    ['page 25, the last: 10 rows, all 29,708', view({ choice: 'fails', page: 25 }), ALL, { rows: slice(rows, 600, 610), total: ALL, matched: N, offset: 600 }],
    ['page 26, past the end: the last page, all null', view({ choice: 'fails', page: 26 }), null, { rows: slice(rows, 600, 610), total: N, matched: N, offset: 600 }],
    ['page 99: the last page, all 29,708', view({ choice: 'fails', page: 99 }), ALL, { rows: slice(rows, 600, 610), total: ALL, matched: N, offset: 600 }],
    ['ListItem, 600 rows, page 25, all null: offset 600 is at matched, so page 24; total the 600 word entries carrying ListItem', view({ choice: 'fails', labels: ['ListItem'], page: 25 }), null, { rows: slice(items, 575, 600), total: 600, matched: 600, offset: 575 }],
    ['ListItem, page 25, all 25,431 (list-nodes\' count for ListItem)', view({ choice: 'fails', labels: ['ListItem'], page: 25 }), 25431, { rows: slice(items, 575, 600), total: 25431, matched: 600, offset: 575 }],
    ['the filter 000, 9 rows, page 3, all null: page 1, total 610', view({ choice: 'fails', filter: '000', page: 3 }), null, { rows: slice(rows, 0, 9), total: N, matched: 9, offset: 0 }],
    ['Passes, which no word has, page 1, all null: offset 0, total still the 610 word entries', view({ choice: 'passes', page: 1 }), null, { rows: [], total: N, matched: 0, offset: 0 }],
    ['Passes, page 99, all 29,708: offset 0', view({ choice: 'passes', page: 99 }), ALL, { rows: [], total: ALL, matched: 0, offset: 0 }],
  ];
  const M = marksModule('VL8', 'markPage()');
  const wrong = [];
  for (const [what, v, all, want] of cases) {
    let got;
    try { got = M.markPage(entries, v, all); } catch (err) { wrong.push(`${what}: markPage threw "${err.message}"`); continue; }
    if (!got || typeof got !== 'object') { wrong.push(`${what}: markPage gives ${show(got)}`); continue; }
    for (const k of ['total', 'matched', 'offset']) if (got[k] !== want[k]) wrong.push(`${what}: ${k} is ${show(got[k])}, want ${want[k]}`);
    const d = firstDiff(got.rows, want.rows);
    if (d) wrong.push(`${what}: the rows ${d}`);
  }
  assert(wrong.length === 0, `VL8: ${wrong.join('; ')} (${ADR} Decision 6, markPage step 5: "Paged by 25, an offset past the end giving the last page", and ${A1}, point 6: total is all when it is a number, else the word entries carrying the labels; ${PLAN}, markPage(entries, view, all), "The page: offset = (page - 1) x 25, and an offset at or past matched gives the last page (offset 0 when matched is 0)")`);
});

// ── VL9: stitchPage ──────────────────────────────────────────────────────────────────────────────────────────────

/** list-nodes' answer with words=false: the tail rows from offset, at most limit, up to matched. */
function tailAnswer({ total, matched, offset, limit }) {
  const end = Math.min(offset + limit, matched);
  return { pov: POV, wordKey: vk(1), total, matched, offset, nodes: range(offset, end - 1).map(tailRow), listed: true, held: total, bound: 50000 };
}
/** list-nodes' answer on a graph past the bound, with no labels (ADR tapestry-explorer-nodes/0001 Amendment 3). */
const OVER = { pov: POV, wordKey: vk(1), total: null, matched: null, offset: 0, nodes: [], listed: false, held: 3883481, bound: 50000 };

/** stitchPage's answer against the hand one: words (all of them, in order), tail, and paged or null. */
function checkStitch(wrong, what, got, want) {
  if (!got || typeof got !== 'object') { wrong.push(`${what}: stitchPage gives ${show(got)}`); return; }
  if (want.words) {
    const d = firstDiff(got.words, want.words);
    if (d) wrong.push(`${what}: words ${d}`);
  }
  if (want.tail && !same(got.tail, want.tail)) wrong.push(`${what}: tail is ${show(got.tail)}, want ${show(want.tail)}`);
  if (want.paged === null) {
    if (got.paged !== null) wrong.push(`${what}: paged is ${got.paged && typeof got.paged === 'object' ? `a page at offset ${show(got.paged.offset)}` : show(got.paged)}, want null`);
    return;
  }
  if (!want.paged) return;
  const p = got.paged;
  if (!p || typeof p !== 'object') { wrong.push(`${what}: paged is ${show(p)}, want a page at offset ${want.paged.offset}`); return; }
  if (!same(Object.keys(p).sort(), ['matched', 'offset', 'rows', 'total'])) wrong.push(`${what}: paged's keys are ${show(Object.keys(p).sort())}, want rows, total, matched and offset`);
  for (const k of ['total', 'matched', 'offset']) if (p[k] !== want.paged[k]) wrong.push(`${what}: paged.${k} is ${show(p[k])}, want ${want.paged[k]}`);
  const d = firstDiff(p.rows, want.paged.rows);
  if (d) wrong.push(`${what}: paged.rows ${d}`);
}

test('VL9: stitchPage(view, entries, tailAnswer), with the story\'s figures: 3,036 words (610 fail, 2,426 pass), 26,672 other rows, 29,708 in all. The order: Fails, Could not be checked, Passes, each A to Z, then a word with no mark; desc reverses the marks, not the name order. Page 1: 25 words, the tail asked as { offset: 0, limit: 1 }. Page 122: 11 words, then 14 tail rows. Page 123: the tail at 14. Page 1,189: the last, 8 rows. Page 5,000: clamped to 1,189, paged null until the right tail arrives. A tail at another offset: paged null. listed false: the words alone. Labels and a filter apply to the words before W is counted', () => {
  const FAILS = 610;
  const PASSES = 2426;
  const W = 3036;
  const T = 26672;
  const ALL = 29708;
  assert(FAILS + PASSES === W && W + T === ALL && Math.ceil(ALL / PAGE) === 1189 && ALL - 1188 * PAGE === 8 && W - 121 * PAGE === 11,
    'VL9: the story\'s figures should add up: 610 + 2,426 = 3,036; 3,036 + 26,672 = 29,708 in 1,189 pages, the last of 8; page 122 holds 11 words');

  // ── the small case, for the order: every mark, case in names, a word with no name, a word with no mark ──
  const SMALL = [['f1', 3, 'Beta', 'fails'], ['f2', 7, 'alpha', 'fails'], ['f3', 1, null, 'fails'], ['u1', 5, 'Gamma', 'unchecked'],
    ['p1', 2, 'delta', 'passes'], ['p2', 9, 'Delta', 'passes'], ['n1', 4, 'Aardvark', 'none']];
  const smallRows = Object.fromEntries(SMALL.map(([id, n, name]) => [id, wordRow(n, name)]));
  const small = mapOf([...SMALL.map(([id, , , mark]) => marked(smallRows[id], mark)), notWord(6)]);
  const smallAsc = ['f2', 'f1', 'f3', 'u1', 'p2', 'p1', 'n1'].map((id) => smallRows[id]);
  const smallDesc = ['p2', 'p1', 'u1', 'f2', 'f1', 'f3', 'n1'].map((id) => smallRows[id]);

  // ── the large case: the story's figures. Into the Map passes first, each list reversed, then three entries that are
  // no word, so the order is stitchPage's own. Every 10th failing word and every 100th passing word is a header word.
  const failRows = range(1, FAILS).map((i) => wordRow(10000 + i, `Fail word ${pad(i, 4)}`, i % 10 === 0 ? HEADER : ITEM));
  const passRows = range(1, PASSES).map((i) => wordRow(20000 + i, `Pass word ${pad(i, 4)}`, i % 100 === 0 ? HEADER : ITEM));
  const big = mapOf([...passRows.slice().reverse().map((r) => marked(r, 'passes')), ...failRows.slice().reverse().map((r) => marked(r, 'fails')), notWord(30001), notWord(30002), notWord(30003)]);
  const ASC = [...failRows, ...passRows];
  const DESC = [...passRows, ...failRows];
  const isHeader = (r) => r.labels.includes('ConceptHeader');
  const HEADERS = ASC.filter(isHeader);
  const HEADERS_01 = HEADERS.filter((r) => r.name.toLowerCase().includes('word 01'));
  const F01 = ASC.filter((r) => r.name.includes('word 01'));
  assert(HEADERS.length === 85 && HEADERS_01.length === 11 && F01.length === 200, `VL9: the case should hold 85 header words, 11 of them with "word 01" in the name, and 200 words with "word 01"; it holds ${HEADERS.length}, ${HEADERS_01.length} and ${F01.length}`);

  const at = (page, more = {}) => view({ sort: 'marks', dir: 'asc', page, ...more });
  /** paged as the plan builds it: the words from o, k of them, then the tail answer's first 25 - k rows. */
  const pageOf = (words, o, k, answer, total, matched) => ({ rows: [...words.slice(o, o + k), ...(answer ? answer.nodes.slice(0, PAGE - k) : [])], total, matched, offset: o });
  const tail = (offset, limit) => ({ offset, limit });
  const full = (offset, limit) => tailAnswer({ total: T, matched: T, offset, limit });

  const a1 = full(0, 1);
  const a122 = full(0, 14);
  const a123 = full(14, 25);
  const aLast = full(26664, 25);
  // A read at page 5,000's unclamped offset: list-nodes answers its own last page, 25 x floor((26,672 - 1) / 25).
  const aClampedByListNodes = full(26650, 25);
  const hTail = tailAnswer({ total: 7, matched: 7, offset: 0, limit: 15 });
  const h01Tail = tailAnswer({ total: 7, matched: 2, offset: 0, limit: 14 });
  const hEmpty = tailAnswer({ total: 7, matched: 0, offset: 0, limit: 14 });
  const fEmpty = tailAnswer({ total: T, matched: 0, offset: 0, limit: 1 });
  const H01 = { labels: ['ConceptHeader'], filter: 'WORD 01' };

  const cases = [
    // The order.
    ['the order, Fails first: Fails, Could not be checked, Passes, each A to Z, then the word with no mark', at(1), small, null, { words: smallAsc, tail: tail(0, 18), paged: null }],
    ['the order, Passes first: Passes, Could not be checked, Fails, each A to Z, then the word with no mark', at(1, { dir: 'desc' }), small, null, { words: smallDesc, tail: tail(0, 18), paged: null }],
    // The story's figures.
    ['page 1 before its tail answer', at(1), big, null, { words: ASC, tail: tail(0, 1), paged: null }],
    ['page 1: 25 words, the tail asked for one row, for its counts', at(1), big, a1, { words: ASC, tail: tail(0, 1), paged: pageOf(ASC, 0, 25, a1, ALL, ALL) }],
    ['page 1, Passes first: 25 passing words', at(1, { dir: 'desc' }), big, a1, { words: DESC, tail: tail(0, 1), paged: pageOf(DESC, 0, 25, a1, ALL, ALL) }],
    ['page 122 before its tail answer', at(122), big, null, { tail: tail(0, 14), paged: null }],
    ['page 122: 11 words, then 14 rows of the tail at offset 0', at(122), big, a122, { tail: tail(0, 14), paged: pageOf(ASC, 3025, 11, a122, ALL, ALL) }],
    ['page 123: the tail at offset 14, limit 25', at(123), big, a123, { tail: tail(14, 25), paged: pageOf(ASC, 3050, 0, a123, ALL, ALL) }],
    ['page 123 with page 122\'s tail answer (offset 0): paged null', at(123), big, a122, { tail: tail(14, 25), paged: null }],
    ['page 1,189, the last: 8 rows of the tail', at(1189), big, aLast, { tail: tail(26664, 25), paged: pageOf(ASC, 29700, 0, aLast, ALL, ALL) }],
    ['page 5,000 before any tail answer: paged null', at(5000), big, null, { paged: null }],
    ['page 5,000 with list-nodes\' answer at its own last page (offset 26,650): clamped to page 1,189, its tail asked, paged null', at(5000), big, aClampedByListNodes, { tail: tail(26664, 25), paged: null }],
    ['page 5,000 with the tail at page 1,189\'s offset: page 1,189', at(5000), big, aLast, { tail: tail(26664, 25), paged: pageOf(ASC, 29700, 0, aLast, ALL, ALL) }],
    // A graph past the bound: list-nodes answers listed false with no labels.
    ['listed false, page 1: the words alone, total Wt and matched W', at(1), big, OVER, { words: ASC, tail: tail(0, 1), paged: pageOf(ASC, 0, 25, OVER, W, W) }],
    ['listed false, page 122: 11 words and no tail', at(122), big, OVER, { tail: tail(0, 14), paged: pageOf(ASC, 3025, 11, OVER, W, W) }],
    ['listed false, page 200: clamped to page 122', at(200), big, OVER, { tail: tail(0, 14), paged: pageOf(ASC, 3025, 11, OVER, W, W) }],
    // Labels and a filter apply to the words before W is counted.
    ['the label ConceptHeader, page 4: 10 of its 85 words, then its 7 tail rows', at(4, { labels: ['ConceptHeader'] }), big, hTail, { words: HEADERS, tail: tail(0, 15), paged: pageOf(HEADERS, 75, 10, hTail, 85 + 7, 85 + 7) }],
    ['ConceptHeader and the filter WORD 01, page 1: 11 words (Wt 85), then 2 tail rows', at(1, H01), big, h01Tail, { words: HEADERS_01, tail: tail(0, 14), paged: pageOf(HEADERS_01, 0, 11, h01Tail, 85 + 7, 11 + 2) }],
    ['ConceptHeader and WORD 01, page 3, with an empty tail: clamped to page 1', at(3, H01), big, hEmpty, { words: HEADERS_01, tail: tail(0, 14), paged: pageOf(HEADERS_01, 0, 11, hEmpty, 85 + 7, 11) }],
    ['the filter word 01 alone, page 1: W 200, Wt 3,036', at(1, { filter: 'word 01' }), big, fEmpty, { words: F01, tail: tail(0, 1), paged: pageOf(F01, 0, 25, fEmpty, W + T, 200) }],
  ];
  const M = marksModule('VL9', 'stitchPage()');
  const wrong = [];
  for (const [what, v, entries, answer, want] of cases) {
    let got;
    try { got = M.stitchPage(v, entries, answer); } catch (err) { wrong.push(`${what}: stitchPage threw "${err.message}"`); continue; }
    checkStitch(wrong, what, got, want);
  }
  assert(wrong.length === 0, `VL9: ${wrong.length} difference(s): ${wrong.slice(0, 12).join('; ')} (${ADR} Decision 6, stitchPage; ${A1}, point 3: the tail's limit at least 1, a page past the end clamped once the tail answer gives the counts, no page until the right tail is in, paged.offset the page's o; ${PLAN}, stitchPage)`);
});

// ── runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-validation #1: the Nodes tab's marks under src/lib${NL}`);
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
