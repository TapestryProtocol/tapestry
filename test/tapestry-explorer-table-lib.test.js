'use strict';
/**
 * tapestry-explorer-read #2: the rules every Explorer table shares, as a pure module, and what the Concepts table adds
 * to the words and table modules under src/lib.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.test-plan.md
 *
 * Stack-free. The modules load under node; the words come from product-team/guides/tapestry-explorer-design-words.md,
 * read and parsed at run time, as test/tapestry-explorer-lib.test.js reads them.
 *
 *   TL1      src/lib/explorerTable.js is plain CommonJS with no require and no import (the wiring suite's S2 checks
 *            its @tapestry/explorerTable alias)
 *   TL2      PAGE_SIZE 25, FILTER_FROM 11 and GO_TO_FROM 41
 *   TL3, TL4 readView and viewParams: the address both ways, every part the Explorer cannot read at its default
 *   TL5      arrange: the filter by name (case ignored), the choice, the page and its clamp
 *   TL6      arrange: the sort, both directions, ties in the order given, rows with no value last either way
 *   TL7      totalLine: L20, X72, X73, X74, X75 and X77, and none for no rows or no match
 *   TL8      goToPage: a whole number from 1, the last page past the end, null for any other entry
 *   TL9      openBox, typeInBox and boxFollows: the filter box's own text while the address follows it late, and a
 *            change from outside (review round 1, Blocking 1)
 *   TL10     heldView: the order and page a table keeps while its sorted column reads (review round 1, Blocking 2)
 *   TL11     withView: the address with a view written in, every other part of it kept (review round 1, Non-blocking
 *            11)
 *   TL12     boxFollows with the address's key: the box follows the address only when the key changes, so a late
 *            render keeps the texts sent, and every write in clears them (review round 2, Non-blocking 2)
 *   TC1      explorerConcepts.js: mergePlacement, as mergeCounts merges counts
 *   TC2      choiceOf and choiceCounts: the four choices of X87 over the five readings
 *   TC3      sitsUnderParts and sitsUnderText: X88 to X92, a chain of one, two and three steps, bold names, a step
 *            with no name in plain X84 (review round 1, Non-blocking 1)
 *   TW1      WORDS gains this story's ids, each as the words file holds it
 *   TW2      FILLS gains thing and things
 *   TW3      parts(template, values): the slots filled and the bold marks taken out as bold parts
 *
 * The suite reads every expected string from the words file and retypes none.
 *
 * Review round 1 added TL9 to TL11 and TC3's steps with no name. Before the fix round, TL9 to TL11 FAIL, because
 * explorerTable.js exports none of the five functions. TC3 PASSES: the Implementer built a step with no name, and the
 * case guards it.
 *
 * Review round 2 added TL12. Before its fix round, TL12 FAILS: boxFollows takes no key, so a render with every write
 * in and the box's first text in the address keeps the texts sent, and a later change from outside to one of them
 * leaves the box as it was. The fix round added TL12's case of a key that repeats "default", after a browser check
 * found it. That case failed before the fix's last change and passes after it (the test plan's round 2 section).
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. TL1 to TL8 because src/lib/explorerTable.js does not exist;
 * TC1 to TC3 because explorerConcepts.js exports none of the five functions; TW1 to TW3 because explorerWords.js holds
 * none of the new ids, no thing or things, and no parts. No test here is a guard that passes now.
 *
 * Story 4 (tapestry-explorer-read #4) adds the Relationships table's two rules: the filter box that matches either
 * end, and the type filter whose chosen types live in the view.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md
 *
 *   TY1      readView, viewParams and withView carry `types` for a spec with typeOf: repeated type parameters, one
 *            empty type for none chosen, nothing for the opening set; a spec with no typeOf keeps five keys
 *   TY2      arrange keeps the chosen types, then filters; total counts the chosen rows; null types mean the
 *            opening set; whole counts every row given
 *   TY3      arrange with spec.matches keeps a row by the name at either end, with the filter lowercased
 *   TY4      typeCounts: one count for each type over the whole table, A to Z without case, then as written
 *   TY5      toggleType: the type turned on or off, sorted, page 1, and null for the opening set
 *   TY6      settleTypes: a stale type dropped, null for the opening set, and the same view object when settled
 *   TY7      totalLine reads L20 over the chosen types
 *
 * Story 4 also gives WORDS.L20 the words file's eight forms (its CW5 checks them). TW1 checks story 2's two, the first
 * two of the list, so it holds before and after.
 *
 * EXPECTED NOW (story 4 pre-implementation): TY1 to TY7 FAIL. TY1 fails because readView gives no `types`. TY2, TY3
 * and TY7 fail because arrange gives no `whole` and never calls spec.matches: it reads neither typeOf nor matches yet.
 * TY4 to TY6 fail because explorerTable.js exports no typeCounts, toggleType or settleTypes. Every message names what
 * is missing, with ADR 0004 Decision 8 and the plan's line. Every test from story 2 PASSES.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0002';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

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

function lib(id, name, fns = []) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${ADR}, Implementation notes: "Shared logic, testable by node")`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const f of fns) assert(typeof M[f] === 'function', `${id}: src/lib/${name}.js must export ${f}() (${PLAN})`);
  return M;
}
const tableModule = (id, ...fns) => lib(id, 'explorerTable', fns);
const conceptsModule = (id, ...fns) => lib(id, 'explorerConcepts', fns);
function wordsModule(id) {
  const M = lib(id, 'explorerWords');
  assert(M.WORDS && typeof M.WORDS === 'object', `${id}: src/lib/explorerWords.js exports WORDS`);
  return M;
}

// ── the words file, parsed at run time ─────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function words(id, column = 'Exact text') {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  const q = quoted(r.cells[column]);
  assert(q.length > 0, `the words file's row ${id} (line ${r.line}) holds no quoted string in its "${column}" column`);
  return q;
}
const cell = (id, column) => wordsFile().rows.get(id).cells[column];
/** Fill each {slot} as the page would; a slot with no value is a test bug. */
function fillLocal(template, values) {
  return template.replace(/\{([^{}]+)\}/g, (_, k) => {
    if (!Object.prototype.hasOwnProperty.call(values, k)) throw new Error(`fillLocal: no value for {${k}} in ${show(template)}`);
    return String(values[k]);
  });
}
/** Parts, merged where two neighbours share their boldness, and empty parts left out: [{ text, bold }]. */
function norm(parts) {
  const out = [];
  for (const p of parts || []) {
    if (!p || typeof p.text !== 'string') return [{ text: `not a part: ${show(p)}`, bold: null }];
    if (!p.text) continue;
    const bold = p.bold === true;
    if (out.length && out[out.length - 1].bold === bold) out[out.length - 1].text += p.text;
    else out.push({ text: p.text, bold });
  }
  return out;
}
/** A string with **bold** marks as parts: [{ text, bold }]. */
function marked(s) {
  return norm(String(s).split('**').map((text, i) => ({ text, bold: i % 2 === 1 })));
}

/** What WORDS must hold for this story's ids, read from the words file (plan, "The words"). */
function expectedWords() {
  return {
    X40: words('X40'),
    X70: words('X70'),
    X71: words('X71'),
    X72: words('X72')[0],
    X73: words('X73')[0],
    X74: words('X74')[0],
    X75: words('X75')[0],
    L20: words('L20').slice(0, 2),
    X76: words('X76')[0],
    X77: words('X77')[0],
    X78: words('X78'),
    X79: words('X79'),
    X80: words('X80')[0],
    X86: words('X86'),
    X87: words('X87'),
    X88: words('X88')[0],
    X89: words('X89')[0],
    X90: words('X90')[0],
    X91: words('X91')[0],
    X92: words('X92')[0],
    AN2: words('AN2', 'Accessible name'),
    AN3: words('AN3', 'Accessible name').slice(0, 2),
    B34: words('B34', 'Words')[0],
  };
}

// ── the spec arrange takes, built here for a small table ──────────────────────────────────────────────────────────

const SPEC = { choices: ['all', 'word', 'outside', 'no-superset'], sorts: ['name', 'sets', 'properties', 'elements', 'sits-under'] };
const VIEW = { filter: '', choice: 'all', sort: 'name', dir: 'asc', page: 1 };
/** A row of the small table: { key, name, choice, sets, words }; undefined stands for a value not read. */
const R = (key, name, choice, sets, words) => ({ key, name, choice, sets, words });
function arrangeSpec({ waiting = false } = {}) {
  return {
    name: (r) => r.name,
    choice: (r) => (r.choice === undefined ? null : r.choice),
    columns: {
      name: { kind: 'text', value: (r) => r.name },
      sets: { kind: 'number', value: (r) => (r.sets === undefined ? null : r.sets), waiting },
      'sits-under': { kind: 'text', value: (r) => (r.words === undefined ? null : r.words) },
    },
  };
}
const keysOf = (a) => (a && Array.isArray(a.rows) ? a.rows.map((r) => r.key) : a);
/** n rows named "row 001" and on, each with sets = its number, every third outside. */
function many(n) {
  return Array.from({ length: n }, (_, i) => R(`k${String(i + 1).padStart(4, '0')}`, `row ${String(i + 1).padStart(3, '0')}`, i % 3 === 0 ? 'outside' : 'word', i + 1, 'x'));
}

// ── TL: explorerTable.js ──────────────────────────────────────────────────────────────────────────────────────────

/** The source with comments and string literals blanked (test/tapestry-explorer-lib.test.js's L1). */
function codeOnly(src) {
  return src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g, (m) => (m[0] === '/' ? ' ' : m[0] + m[0]));
}

test('TL1: src/lib/explorerTable.js is plain CommonJS with no require and no import (test/tapestry-explorer-wiring.test.js\'s S2 checks its alias)', () => {
  const file = path.join(LIB_DIR, 'explorerTable.js');
  assert(fs.existsSync(file), `TL1: src/lib/explorerTable.js does not exist yet (${ADR} Decision 4)`);
  const code = codeOnly(fs.readFileSync(file, 'utf8'));
  const wrong = [];
  if (!/\bmodule\.exports\b/.test(code)) wrong.push('it does not use module.exports');
  if (/^\s*export\b/m.test(code)) wrong.push('it uses an ES export');
  if (/\brequire\s*\(/.test(code)) wrong.push('it holds a require()');
  if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('it holds an import');
  assert(wrong.length === 0, `TL1: ${wrong.join('; ')} (${ADR} Implementation notes, "Shared logic")`);
});

test('TL2: PAGE_SIZE is 25, FILTER_FROM is 11 (the box stands over more than 10 rows) and GO_TO_FROM is 41 (the box stands over more than 40 pages)', () => {
  const T = tableModule('TL2');
  assert(T.PAGE_SIZE === 25 && T.FILTER_FROM === 11 && T.GO_TO_FROM === 41, `TL2: got ${show({ PAGE_SIZE: T.PAGE_SIZE, FILTER_FROM: T.FILTER_FROM, GO_TO_FROM: T.GO_TO_FROM })} (story: 25 rows to a page; the filter box over more than 10 rows; "Go to page" over more than 40 pages)`);
});

test('TL3: readView reads the address\'s filter, choice, sort, dir and page, and opens every part it cannot read at its default', () => {
  const { readView } = tableModule('TL3', 'readView');
  const cases = [
    ['an empty address', '', VIEW],
    ['every part', 'filter=phys&choice=outside&sort=elements&dir=desc&page=2', { filter: 'phys', choice: 'outside', sort: 'elements', dir: 'desc', page: 2 }],
    ['each choice and each sort', 'choice=no-superset&sort=sits-under', { ...VIEW, choice: 'no-superset', sort: 'sits-under' }],
    ['the word choice and sets', 'choice=word&sort=sets', { ...VIEW, choice: 'word', sort: 'sets' }],
    ['the filter as typed, its spaces and case kept', 'filter=%20Dog%20Breed', { ...VIEW, filter: ' Dog Breed' }],
    ['dir with no sort: by name, Z to A', 'dir=desc', { ...VIEW, dir: 'desc' }],
    ['a choice, a sort and a dir it cannot read', 'choice=bogus&sort=size&dir=down', VIEW],
    ['a page of 0', 'page=0', VIEW],
    ['a negative page', 'page=-1', VIEW],
    ['a page with a decimal', 'page=2.5', VIEW],
    ['a page in words', 'page=two', VIEW],
    ['a page with an exponent', 'page=1e2', VIEW],
    ['a page with a space', 'page=%203', VIEW],
    ['an empty page', 'page=', VIEW],
    ['a large page', 'page=12', { ...VIEW, page: 12 }],
  ];
  const wrong = [];
  for (const [what, search, want] of cases) {
    let got;
    try { got = readView(new URLSearchParams(search), SPEC); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what} (${show(search)}): want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `TL3: ${wrong.join('; ')} (${ADR} Decision 5; story: "An address that names a choice, a sort or a page the Explorer cannot read opens that part as the table opens")`);
});

test('TL4: viewParams writes only the parts away from their defaults, in the order filter, choice, sort, dir, page, and readView reads back what it wrote', () => {
  const { readView, viewParams } = tableModule('TL4', 'readView', 'viewParams');
  const cases = [
    ['the default view', VIEW, ''],
    ['every part', { filter: 'phys', choice: 'outside', sort: 'elements', dir: 'desc', page: 2 }, 'filter=phys&choice=outside&sort=elements&dir=desc&page=2'],
    ['by name, Z to A', { ...VIEW, dir: 'desc' }, 'dir=desc'],
    ['a filter with a space', { ...VIEW, filter: 'Dog Breed' }, 'filter=Dog+Breed'],
    ['page 1 is left out', { ...VIEW, sort: 'sits-under', page: 1 }, 'sort=sits-under'],
  ];
  const wrong = [];
  for (const [what, view, want] of cases) {
    let got;
    try { got = viewParams(view, SPEC); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    const text = got instanceof URLSearchParams ? got.toString() : `not a URLSearchParams: ${show(got)}`;
    if (text !== want) wrong.push(`${what}: want ${show(want)}, got ${show(text)}`);
    else if (!same(readView(new URLSearchParams(text), SPEC), view)) wrong.push(`${what}: readView does not read back ${show(view)} from ${show(text)}`);
  }
  assert(wrong.length === 0, `TL4: ${wrong.join('; ')} (${ADR} Decision 5: "A part at its default is left out")`);
});

test('TL5: arrange filters by name with case ignored, across the whole table, a row with no name never matching typed text; the choice keeps its rows, "all" every row; 25 rows a page, a page past the end the last page', () => {
  const { arrange } = tableModule('TL5', 'arrange');
  // Given in name order, as the read answers them.
  const rows = [
    R('a', 'Apple', 'word', 1, 'x'), R('b', 'apple', undefined, 2, 'x'), R('c', 'banana', 'outside', 3, 'x'),
    R('d', 'grapple', 'no-superset', 4, 'x'), R('e', 'pineAPPLE', 'outside', 5, 'x'), R('f', null, 'no-superset', 6, 'x'),
  ];
  const before = show(rows);
  const wrong = [];
  const check = (what, view, wantKeys, extra = {}) => {
    let got;
    try { got = arrange(rows, { ...VIEW, ...view }, arrangeSpec()); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); return; }
    if (!same(keysOf(got), wantKeys)) wrong.push(`${what}: want rows ${show(wantKeys)}, got ${show(keysOf(got))}`);
    for (const [k, v] of Object.entries(extra)) if (!got || got[k] !== v) wrong.push(`${what}: want ${k} ${show(v)}, got ${show(got && got[k])}`);
  };
  check('no filter', {}, ['a', 'b', 'c', 'd', 'e', 'f'], { total: 6, matched: 6, page: 1, pages: 1, start: 1, end: 6, waiting: false });
  check('"app"', { filter: 'app' }, ['a', 'b', 'd', 'e'], { total: 6, matched: 4 });
  check('"APP", case ignored', { filter: 'APP' }, ['a', 'b', 'd', 'e'], { matched: 4 });
  check('" app", the space kept', { filter: ' app' }, [], { matched: 0, start: 0, end: 0 });
  check('the choice outside', { choice: 'outside' }, ['c', 'e'], { matched: 2 });
  check('the choice no-superset, the nameless row in it', { choice: 'no-superset' }, ['d', 'f'], { matched: 2 });
  check('a choice and a filter: the nameless row matches no text', { choice: 'no-superset', filter: 'p' }, ['d'], { matched: 1 });
  check('a row whose choice is not known is in "all" alone', { choice: 'word' }, ['a'], { matched: 1 });
  const big = many(60);
  const page = (view) => arrange(big, { ...VIEW, ...view }, arrangeSpec());
  const p2 = page({ page: 2 });
  if (!same(keysOf(p2), big.slice(25, 50).map((r) => r.key)) || p2.start !== 26 || p2.end !== 50 || p2.pages !== 3 || p2.page !== 2) wrong.push(`60 rows, page 2: rows 26 to 50 of 3 pages; got ${show({ start: p2.start, end: p2.end, pages: p2.pages, page: p2.page })}`);
  const p9 = page({ page: 9 });
  if (p9.page !== 3 || p9.start !== 51 || p9.end !== 60 || p9.rows.length !== 10) wrong.push(`60 rows, page 9: the last page, 51 to 60; got ${show({ page: p9.page, start: p9.start, end: p9.end, rows: p9.rows.length })}`);
  const filtered = page({ filter: 'row 0', page: 1 });
  if (filtered.matched !== 60 || filtered.pages !== 3) wrong.push(`"row 0" matches all 60 across pages; got ${filtered.matched} in ${filtered.pages} pages`);
  const none = arrange([], VIEW, arrangeSpec());
  if (!none || none.total !== 0 || none.matched !== 0 || none.pages !== 1 || none.page !== 1 || none.rows.length !== 0) wrong.push(`no rows: total 0, one empty page; got ${show(none)}`);
  if (show(rows) !== before) wrong.push('arrange changed its rows');
  assert(wrong.length === 0, `TL5: ${wrong.join('; ')} (${ADR} Decision 4: filter by name, choices, paging)`);
});

test('TL6: arrange sorts by the view\'s column: text without case then as written, numbers as numbers; the second direction reverses; ties keep the order given; a row with no value comes last either way', () => {
  const { arrange } = tableModule('TL6', 'arrange');
  // Given in name order, as the read answers them; Apple and apple tie without case, two rows tie on sets.
  const rows = [
    R('APPLE', 'APPLE', 'word', 3, 'Under word'), R('Apple', 'Apple', 'word', 1, 'under graph, then word'),
    R('apple', 'apple', 'word', 3, 'This is the concept word'), R('cat', 'cat', 'outside', undefined, undefined),
    R('dog', 'dog', 'outside', 2, 'No superset in this graph'), R('none', null, 'outside', 0, 'Under no other concept'),
  ];
  const sorted = (view, waiting) => keysOf(arrange(rows, { ...VIEW, ...view }, arrangeSpec({ waiting })));
  const cases = [
    ['by name, A to Z: the order given, no name last', { sort: 'name' }, ['APPLE', 'Apple', 'apple', 'cat', 'dog', 'none']],
    ['by name, Z to A: without case, then as written, reversed; no name still last', { sort: 'name', dir: 'desc' }, ['dog', 'cat', 'apple', 'Apple', 'APPLE', 'none']],
    ['by sets, low to high: ties in the order given, the unread row last', { sort: 'sets' }, ['none', 'Apple', 'dog', 'APPLE', 'apple', 'cat']],
    ['by sets, high to low: ties still in the order given, the unread row still last', { sort: 'sets', dir: 'desc' }, ['APPLE', 'apple', 'dog', 'Apple', 'none', 'cat']],
    ['by the words of Sits under, A to Z without case', { sort: 'sits-under' }, ['dog', 'apple', 'Apple', 'none', 'APPLE', 'cat']],
    ['by the words of Sits under, Z to A', { sort: 'sits-under', dir: 'desc' }, ['APPLE', 'none', 'Apple', 'apple', 'dog', 'cat']],
  ];
  const wrong = [];
  for (const [what, view, want] of cases) {
    let got;
    try { got = sorted(view); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  const w = arrange(rows, { ...VIEW, sort: 'sets' }, arrangeSpec({ waiting: true }));
  if (!w || w.waiting !== true) wrong.push(`a sort by a column whose read still runs: waiting is true; got ${show(w && w.waiting)}`);
  const n = arrange(rows, { ...VIEW, sort: 'name' }, arrangeSpec({ waiting: true }));
  if (!n || n.waiting !== false) wrong.push(`a sort by name waits for no read, while another column's does; got ${show(n && n.waiting)}`);
  assert(wrong.length === 0, `TL6: ${wrong.join('; ')} (${ADR} Decision 4, "Sort"; story: "Rows that tie keep name order, A to Z. A row with no name, and a row whose value in the sorted column the Explorer could not read, come last in either direction")`);
});

test('TL7: totalLine gives L20 for 25 rows or fewer, X72 above, X75 for a last page of one row; X73 for a filter or a choice with 25 matches or fewer, X74 above and for a filtered last page of one row; X77 while a sort waits; none for no rows or no match', () => {
  const { arrange, totalLine } = tableModule('TL7', 'arrange', 'totalLine');
  const line = (n, view, waiting) => {
    const v = { ...VIEW, ...view };
    return totalLine(arrange(many(n), v, arrangeSpec({ waiting })), v);
  };
  const cases = [
    ['3 rows', [3, {}], { id: 'L20', values: { n: 3 } }],
    ['1 row', [1, {}], { id: 'L20', values: { n: 1 } }],
    ['25 rows', [25, {}], { id: 'L20', values: { n: 25 } }],
    ['98 rows, page 1', [98, {}], { id: 'X72', values: { a: 1, b: 25, n: 98 } }],
    ['98 rows, page 4', [98, { page: 4 }], { id: 'X72', values: { a: 76, b: 98, n: 98 } }],
    ['26 rows, page 2', [26, { page: 2 }], { id: 'X75', values: { n: 26 } }],
    ['a filter of 10 matches in 40', [40, { filter: 'row 01' }], { id: 'X73', values: { m: 10, n: 40 } }],
    ['the choice outside, 14 of 40', [40, { choice: 'outside' }], { id: 'X73', values: { m: 14, n: 40 } }],
    ['40 matches in 40, page 1', [40, { filter: 'row 0', page: 1 }], { id: 'X74', values: { a: 1, b: 25, m: 40, n: 40 } }],
    ['27 matches in 80, page 2', [80, { choice: 'outside', page: 2 }], { id: 'X74', values: { a: 26, b: 27, m: 27, n: 80 } }],
    ['26 matches of a filter, page 2: a filtered last page of one row, X74 with a equal to b, since X75 names no matches', [26, { filter: 'row', page: 2 }], { id: 'X74', values: { a: 26, b: 26, m: 26, n: 26 } }],
    ['a sort that waits, page 2 of 60', [60, { sort: 'sets', page: 2 }, true], { id: 'X77', values: { a: 26, b: 50 } }],
    ['no rows', [0, {}], null],
    ['no match', [40, { filter: 'zzz' }], null],
  ];
  const wrong = [];
  for (const [what, args, want] of cases) {
    let got;
    try { got = line(...args); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `TL7: ${wrong.join('; ')} (${ADR} Decision 4, "The total line"; plan TL7)`);
});

test('TL8: goToPage takes a whole number from 1, gives the last page for a number past the end, and null for any other entry', () => {
  const { goToPage } = tableModule('TL8', 'goToPage');
  const cases = [['7', 7], ['1', 1], ['41', 41], ['999', 41], [' 7 ', 7], ['07', 7], ['0', null], ['-3', null], ['2.5', null], ['1e3', null], ['seven', null], ['', null], ['7a', null]];
  const wrong = [];
  for (const [entry, want] of cases) {
    let got;
    try { got = goToPage(entry, 41); } catch (err) { wrong.push(`${show(entry)} threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`${show(entry)} of 41 pages: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `TL8: ${wrong.join('; ')} (${ADR} Decision 4, "Paging"; story: design call 88)`);
});

test('TL9: the filter box keeps its own text: typing adds to what it sent; the address catching up to any text it sent keeps the box as it is; the address naming a text it never sent replaces the box (review round 1, Blocking 1)', () => {
  const { openBox, typeInBox, boxFollows } = tableModule('TL9', 'openBox', 'typeInBox', 'boxFollows');
  const text = (b) => (b && typeof b === 'object' ? b.text : b);
  const wrong = [];
  const check = (what, box, want) => { if (text(box) !== want) wrong.push(`${what}: the box should read ${show(want)}, got ${show(text(box))}`); };
  let b = openBox('abc');
  check('opened on an address with filter=abc', b, 'abc');
  b = boxFollows(b, 'abc');
  check('the address still says abc', b, 'abc');
  // Typing faster than the address follows: each write lands late, and the router may skip one in between.
  b = typeInBox(openBox(''), 'c');
  b = typeInBox(b, 'co');
  b = typeInBox(b, 'con');
  check('typed c, co, con, the address still empty', b, 'con');
  b = boxFollows(b, 'c');
  check('the address catches up to c', b, 'con');
  b = boxFollows(b, 'con');
  check('the address skips co and lands on con', b, 'con');
  b = boxFollows(b, 'zeta');
  check('then the address names zeta, which the box never sent (Back, or an address opened by hand)', b, 'zeta');
  // A text typed and deleted: the box sent c, then the empty text.
  b = typeInBox(openBox(''), 'c');
  b = typeInBox(b, '');
  b = boxFollows(b, 'c');
  check('typed c then deleted it; the address catches up to c', b, '');
  b = boxFollows(b, '');
  check('and then to the empty text', b, '');
  b = boxFollows(b, 'q');
  check('every write in, the address names q', b, 'q');
  // Once every write is in, a text the box sent earlier is a change from outside.
  b = typeInBox(openBox(''), 'a');
  b = typeInBox(b, 'ab');
  b = boxFollows(b, 'ab');
  b = boxFollows(b, 'a');
  check('every write in at ab, the address names a again', b, 'a');
  assert(wrong.length === 0, `TL9: ${wrong.join('; ')} (review round 1, Blocking 1: the box keeps the filter text in its own state and takes the address's only when it changes from outside)`);
});

test('TL12: boxFollows with the address\'s key follows the address only when the key changes: a render with the key unchanged keeps every text sent, and a new key ends the texts the address has passed (review round 2, Non-blocking 2)', () => {
  const { openBox, typeInBox, boxFollows } = tableModule('TL12', 'openBox', 'typeInBox', 'boxFollows');
  const wrong = [];
  const check = (what, box, want) => {
    const got = box && typeof box === 'object' ? { text: box.text, sent: box.sent } : box;
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  };
  // The address read co (key k0). The reader deleted o, then typed it again, faster than the router follows.
  let b = openBox('co', 'k0');
  b = typeInBox(b, 'c');
  b = typeInBox(b, 'co');
  const kept = boxFollows(b, 'co', 'k0');
  if (kept !== b) wrong.push(`a render before the router applies a write (key k0 still) returns the box itself; got ${show(kept)}`);
  check('the key unchanged, the address still co', kept, { text: 'co', sent: ['c', 'co'] });
  b = boxFollows(kept, 'c', 'k1');
  check('the router applies c (key k1)', b, { text: 'co', sent: ['co'] });
  b = boxFollows(b, 'co', 'k2');
  check('then co (key k2)', b, { text: 'co', sent: [] });
  // Typed a, then deleted it. The router applied both writes and the page rendered only the last (key k2).
  b = typeInBox(typeInBox(openBox('', 'k0'), 'a'), '');
  b = boxFollows(b, '', 'k2');
  check('both writes in at once, the address back at the empty text under a new key', b, { text: '', sent: [] });
  b = boxFollows(b, 'a', 'k3');
  check('then Back to an entry whose filter is a (key k3): a change from outside', b, { text: 'a', sent: [] });
  // A key the address repeats: the page opens under the key "default", and an entry the router did not make reads
  // "default" too. A filter the box has not seen under that key is still a change from outside.
  b = boxFollows(openBox('concept 002', 'default'), '', 'default');
  check('the key repeats "default" over a new filter', b, { text: '', sent: [] });
  // Without a key, the rules stay TL9's.
  b = boxFollows(typeInBox(typeInBox(openBox(''), 'a'), ''), '');
  check('no key: the address at the box\'s first text keeps the texts sent', b, { text: '', sent: ['a', ''] });
  assert(wrong.length === 0, `TL12: ${wrong.join('; ')} (review round 2, Non-blocking 2: the box takes the address only when the address has moved, and a text the address has passed is no longer the box's own)`);
});

test('TL10: heldView, while the sorted column reads, keeps the order and the page the table last showed; a filter or a choice changed since applies at once, on the page the view names', () => {
  const { heldView } = tableModule('TL10', 'heldView');
  const last = { filter: '', choice: 'all', sort: 'name', dir: 'asc', page: 3 };
  const wrong = [];
  const cases = [
    ['a press on Sets from page 3', { ...last, sort: 'sets', dir: 'asc', page: 1 }, last],
    ['a second press on the same column', { ...last, sort: 'sets', dir: 'desc', page: 1 }, last],
    ['a filter typed while it waits', { ...last, filter: 'co', sort: 'sets', page: 1 }, { ...last, filter: 'co', page: 1 }],
    ['a choice pressed while it waits', { ...last, choice: 'word', sort: 'sets', page: 1 }, { ...last, choice: 'word', page: 1 }],
  ];
  for (const [what, view, want] of cases) {
    let got;
    try { got = heldView(view, last); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `TL10: ${wrong.join('; ')} (${ADR} Decision 4: a press while the column reads "keeps the rows already shown"; review round 1, Blocking 2)`);
});

test('TL11: withView writes a view into an address and keeps every other part of it: the view\'s parts in the order filter, choice, sort, dir, page, after the others', () => {
  const { withView } = tableModule('TL11', 'withView');
  const wrong = [];
  const cases = [
    ['no other part', '', { ...VIEW, filter: 'co', page: 2 }, 'filter=co&page=2'],
    ['another part kept', 'tab=elements', { ...VIEW, sort: 'sets', dir: 'desc' }, 'tab=elements&sort=sets&dir=desc'],
    ['the old view replaced', 'filter=old&tab=x&page=4', { ...VIEW, choice: 'word' }, 'tab=x&choice=word'],
    ['the default view', 'tab=x&sort=sets', VIEW, 'tab=x'],
  ];
  for (const [what, search, view, want] of cases) {
    let got;
    try { got = String(withView(new URLSearchParams(search), view, SPEC)); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`${what}: ${show(search)} with ${show(view)} should read ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `TL11: ${wrong.join('; ')} (review round 1, Non-blocking 11: the address write drops nothing outside the table's view)`);
});

// ── TC: explorerConcepts.js ───────────────────────────────────────────────────────────────────────────────────────

const pl = (reading, ...names) => ({ reading, chain: names.map((name, i) => ({ tapestryKey: `step-${i}-${name}`, name })) });

test('TC1: mergePlacement gives each row its placement by tapestryKey, in the order and length of the rows, leaves the rest and both inputs unchanged, and keeps every page\'s placements', () => {
  const { mergePlacement } = conceptsModule('TC1', 'mergePlacement');
  const node = (tapestryKey, name) => ({ tapestryKey, name, address: null, author: null, own: true, description: null });
  const rows = [node('k-a', 'a'), node('k-b', 'b'), node('k-c', 'c')];
  const page1 = [{ ...node('k-c', 'c renamed'), placement: pl('is-word') }, { ...node('k-x', 'not here'), placement: pl('outside', 'x') }];
  const page2 = [{ ...node('k-a', 'a'), placement: pl('reaches-word', 'word') }];
  const before = show([rows, page1, page2]);
  const one = mergePlacement(rows, page1);
  const two = mergePlacement(one, page2);
  const wrong = [];
  if (one === rows || two === one) wrong.push('mergePlacement returns a new array');
  if (!same(two, [{ ...rows[0], placement: pl('reaches-word', 'word') }, rows[1], { ...rows[2], placement: pl('is-word') }])) wrong.push(`after two pages: got ${show(two)}`);
  if (show([rows, page1, page2]) !== before) wrong.push('an input changed');
  assert(wrong.length === 0, `TC1: ${wrong.join('; ')} (${ADR} Implementation notes: mergePlacement, as story #1's mergeCounts)`);
});

test('TC2: choiceOf maps each reading to its choice, and choiceCounts counts the four choices over the whole table, a row whose placement is not in counted in "all" alone', () => {
  const { choiceOf, choiceCounts } = conceptsModule('TC2', 'choiceOf', 'choiceCounts');
  const rows = [
    { placement: pl('is-word') }, { placement: pl('reaches-word', 'word') }, { placement: pl('reaches-word', 'graph', 'word') },
    { placement: pl('outside', 'written content') }, { placement: pl('under-none') }, { placement: pl('under-none') },
    { placement: pl('no-superset') }, {},
  ];
  const want = ['word', 'word', 'word', 'outside', 'outside', 'outside', 'no-superset', null];
  const wrong = [];
  rows.forEach((r, i) => { const got = choiceOf(r); if (got !== want[i]) wrong.push(`${show(r.placement && r.placement.reading)}: want ${show(want[i])}, got ${show(got)}`); });
  const counts = choiceCounts(rows);
  if (!same(counts, { all: 8, word: 3, outside: 3, 'no-superset': 1 })) wrong.push(`choiceCounts: want { all: 8, word: 3, outside: 3, no-superset: 1 }, got ${show(counts)}`);
  assert(wrong.length === 0, `TC2: ${wrong.join('; ')} (story, "Filter choices": X88 and X89 in the second, X90 and X91 in the third, X92 in the fourth)`);
});

test('TC3: sitsUnderParts gives a cell\'s words as parts, each concept\'s name bold: X88, X89 and X90 with one, two and three steps, X91, X92; sitsUnderText the same words, plain', () => {
  const { sitsUnderParts, sitsUnderText } = conceptsModule('TC3', 'sitsUnderParts', 'sitsUnderText');
  const { WORDS } = wordsModule('TC3');
  const x89 = words('X89')[0];
  const x90 = words('X90')[0];
  // The words file's own examples (X89, X90 "Fill slots") give the reading of one step and of each further step.
  const head = x89.slice(0, x89.indexOf(', then '));
  const more = x89.slice(x89.indexOf(', then '));
  const outsideTail = x90.slice(x90.indexOf('**{concept}**') + '**{concept}**'.length);
  const chainOf = (names) => names.map((n, i) => {
    const piece = i === 0 ? head : more;
    return n === null ? piece.split('**{concept}**').join(WORDS.X84) : piece.split('{concept}').join(n);
  }).join('');
  const cases = [
    ['the concept word', pl('is-word'), words('X88')[0]],
    ['one step to the word', pl('reaches-word', 'word'), chainOf(['word'])],
    ['two steps to the word', pl('reaches-word', 'graph', 'word'), chainOf(['graph', 'word'])],
    ['three steps to the word', pl('reaches-word', 'noun phrase', 'graph', 'word'), chainOf(['noun phrase', 'graph', 'word'])],
    ['one step, outside', pl('outside', 'written content'), chainOf(['written content']) + outsideTail],
    ['two steps, outside', pl('outside', 'custom nip', 'written content'), chainOf(['custom nip', 'written content']) + outsideTail],
    ['no concept above', pl('under-none'), words('X91')[0]],
    ['no superset', pl('no-superset'), words('X92')[0]],
    // A step with no name reads X84 in plain text where its name would stand (review round 1, Non-blocking 1).
    ['a step with no name, reaching the word', pl('reaches-word', null, 'word'), chainOf([null, 'word'])],
    ['a step with no name, outside', pl('outside', 'custom nip', null), chainOf(['custom nip', null]) + outsideTail],
  ];
  const example89 = quoted(cell('X89', 'Fill slots'))[0];
  const example90 = quoted(cell('X90', 'Fill slots'))[2];
  assert(chainOf(['graph', 'word']) === example89 && chainOf(['custom nip', 'written content']) + outsideTail === example90,
    `TC3: the words file's examples should read ${show(chainOf(['graph', 'word']))} and ${show(chainOf(['custom nip', 'written content']) + outsideTail)}; they read ${show(example89)} and ${show(example90)}; the words file changed`);
  const wrong = [];
  for (const [what, placement, want] of cases) {
    let parts;
    let text;
    try { parts = sitsUnderParts(placement, WORDS); text = sitsUnderText(placement, WORDS); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(norm(parts), marked(want))) wrong.push(`${what}: want parts ${show(marked(want))}, got ${show(norm(parts))}`);
    if (text !== want.split('**').join('')) wrong.push(`${what}: want text ${show(want.split('**').join(''))}, got ${show(text)}`);
  }
  assert(wrong.length === 0, `TC3: ${wrong.join('; ')} (${ADR} Decision 7; story, "Sits under")`);
});

// ── TW: explorerWords.js ─────────────────────────────────────────────────────────────────────────────────────────

test('TW1: WORDS holds this story\'s ids as the words file holds them, bold marks kept: X40\'s two strings, X70 to X80, L20\'s two concept forms, X86\'s five headings, X87 to X92, AN2, AN3\'s two forms and B34\'s "Clear the filter"', () => {
  const want = expectedWords();
  const { WORDS } = wordsModule('TW1');
  const wrong = [];
  for (const [id, value] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    // Story 4 adds L20's other six forms after these two (tapestry-explorer-concept-lib.test.js's CW5).
    const got = id === 'L20' && Array.isArray(WORDS.L20) ? WORDS.L20.slice(0, 2) : WORDS[id];
    if (!same(got, value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)}`);
  }
  assert(wrong.length === 0, `TW1: ${wrong.length} value(s) differ from the words file: ${wrong.join('; ')} (${ADR} Decision 7; ${PLAN})`);
});

test('TW2: FILLS gains thing, "concept" (X80\'s first fill), and things, "concepts" (L20\'s first string without "{n} ")', () => {
  const thingCell = cell('X80', 'Fill slots');
  const thing = thingCell.slice(thingCell.indexOf('{thing}:') + '{thing}:'.length).split(',')[0].trim();
  const things = words('L20')[0].replace('{n} ', '');
  assert(thing === 'concept' && things === 'concepts', `TW2: the words file should give "concept" and "concepts"; it gives ${show(thing)} and ${show(things)}`);
  const { FILLS } = wordsModule('TW2');
  assert(FILLS && FILLS.thing === thing && FILLS.things === things, `TW2: FILLS.thing is ${show(FILLS && FILLS.thing)} and FILLS.things ${show(FILLS && FILLS.things)}, want ${show(thing)} and ${show(things)} (${PLAN})`);
});

test('TW3: parts(template, values) fills each slot and gives the bold marks as bold parts; a template with no mark is one plain part; a missing slot throws', () => {
  const M = wordsModule('TW3');
  assert(typeof M.parts === 'function', `TW3: src/lib/explorerWords.js exports parts(template, values) (${ADR} Decision 7)`);
  const x87 = words('X87');
  const cases = [
    ['X87\'s second with 27', x87[1], { n: '27' }],
    ['X88', words('X88')[0], {}],
    ['X91', words('X91')[0], {}],
    ['X80 with "zzz"', words('X80')[0], { thing: 'concept', text: 'zzz' }],
    ['X87\'s first with 98', x87[0], { n: '98' }],
  ];
  const wrong = [];
  for (const [what, template, values] of cases) {
    let got;
    try { got = M.parts(template, values); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    const want = marked(fillLocal(template, values));
    if (!same(norm(got), want)) wrong.push(`${what}: want ${show(want)}, got ${show(norm(got))}`);
  }
  let threw = false;
  try { M.parts(x87[1], {}); } catch { threw = true; }
  if (!threw) wrong.push('parts returned instead of throwing on a slot with no value');
  assert(wrong.length === 0, `TW3: ${wrong.join('; ')} (${ADR} Decision 7)`);
});

// ── TY: the Relationships table's rules in explorerTable.js (story 4) ─────────────────────────────────────────────

const ADR4 = 'ADR tapestry-explorer-read/0004';
const PLAN4 = 'story 4\'s test plan, "Names this plan fixes", src/lib/explorerTable.js';
const HAS_ELEMENT = 'HAS_ELEMENT';
const has = (o, k) => Boolean(o) && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
/** explorerTable.js with the functions story 4 adds; a missing one fails with its name, the ADR decision and the plan's line. */
function tableModule4(id, ...fns) {
  const T = tableModule(id);
  for (const f of fns) assert(typeof T[f] === 'function', `${id}: src/lib/explorerTable.js does not export ${f}() yet (${ADR4} Decision 8, "The type filter"; ${PLAN4}, ${f})`);
  return T;
}

// tapestryKeys shaped as UUIDs, and dog's nodes, named as the owner's instance names them (the story's check figures).
const tkey = (n) => `0a1b2c3d-0000-4000-8000-${String(n).padStart(12, '0')}`;
const node = (n, name) => ({ tapestryKey: tkey(n), name });
const DOG = {
  header: node(1, 'dog'),
  superset: node(2, 'superset for the concept of dogs'),
  schema: node(3, 'JSON schema for the concept of dogs'),
  primary: node(4, 'primary property for the concept of dogs'),
  properties: node(5, 'properties for the concept of dogs'),
  treeGraph: node(6, 'property tree graph for the concept of dogs'),
  conceptGraph: node(7, 'concept graph for the concept of dogs'),
  coreGraph: node(8, 'core nodes graph for the concept of dogs'),
  rover: node(9, 'Rover'),
};
const graph = (role, n) => ({ role, tapestryKey: n.tapestryKey, name: n.name });
/** A row as list-concept-relationships answers it, with `key` for the suite to name it by. */
const relRow = (type, from, to, listedBy) => ({
  key: `${type} ${from.name} > ${to.name}`, type, from, to, listedBy, classThread: listedBy.length === 0 || type === 'IS_THE_CONCEPT_FOR',
});
/** dog's nine rows: the core nodes graph lists seven, the concept graph one of them, the property tree graph one more, and the class thread adds Rover. */
function dogRows() {
  const core = graph('coreNodesGraph', DOG.coreGraph);
  return [
    relRow(HAS_ELEMENT, DOG.superset, DOG.rover, []),
    relRow('IS_A_PROPERTY_OF', DOG.primary, DOG.schema, [graph('propertyTreeGraph', DOG.treeGraph)]),
    relRow('IS_THE_CONCEPT_FOR', DOG.header, DOG.superset, [graph('conceptGraph', DOG.conceptGraph), core]),
    relRow('IS_THE_CONCEPT_GRAPH_FOR', DOG.conceptGraph, DOG.header, [core]),
    relRow('IS_THE_CORE_GRAPH_FOR', DOG.coreGraph, DOG.header, [core]),
    relRow('IS_THE_JSON_SCHEMA_FOR', DOG.schema, DOG.header, [core]),
    relRow('IS_THE_PRIMARY_PROPERTY_FOR', DOG.primary, DOG.header, [core]),
    relRow('IS_THE_PROPERTIES_SET_FOR', DOG.properties, DOG.header, [core]),
    relRow('IS_THE_PROPERTY_TREE_GRAPH_FOR', DOG.treeGraph, DOG.header, [core]),
  ];
}
const keyOf = (type, rows = dogRows()) => rows.find((r) => r.type === type).key;
/** n more elements in dog's superset, each a HAS_ELEMENT row along the class thread. */
const elements = (n) => Array.from({ length: n }, (_, i) => relRow(HAS_ELEMENT, DOG.superset, node(100 + i, `dog ${String(i + 1).padStart(2, '0')}`), []));
/** The opening set of dog's rows: every type but HAS_ELEMENT, A to Z. */
const OPENING = ['IS_A_PROPERTY_OF', 'IS_THE_CONCEPT_FOR', 'IS_THE_CONCEPT_GRAPH_FOR', 'IS_THE_CORE_GRAPH_FOR', 'IS_THE_JSON_SCHEMA_FOR', 'IS_THE_PRIMARY_PROPERTY_FOR', 'IS_THE_PROPERTIES_SET_FOR', 'IS_THE_PROPERTY_TREE_GRAPH_FOR'];
const ALL_TYPES = [HAS_ELEMENT, ...OPENING];
const openingOf = (rows) => [...new Set(rows.map((r) => r.type).filter((t) => t !== HAS_ELEMENT))].sort();
const endName = (e) => (e && typeof e.name === 'string' ? e.name : null);

/**
 * The Relationships table's spec, as ADR 0004 Decision 8 sets it: no choice but "all", sorts by From, type, To and
 * Listed by, typeOf and opening for the type filter, and matches for the filter box. `seen` collects each text that
 * arrange gives matches. With `matches: false`, the spec keeps story 2's name test, the From name.
 */
function relSpec({ matches = true, seen = null } = {}) {
  const spec = {
    choices: ['all'],
    sorts: ['from', 'type', 'to', 'listed'],
    name: (r) => endName(r.from),
    choice: () => null,
    typeOf: (r) => r.type,
    opening: openingOf,
    columns: {
      from: { kind: 'text', value: (r) => endName(r.from) },
      type: { kind: 'text', value: (r) => r.type },
      to: { kind: 'text', value: (r) => endName(r.to) },
      listed: { kind: 'text', value: (r) => r.listedBy.map((g) => g.name).join(', ') },
    },
  };
  if (matches) {
    spec.matches = (r, text) => {
      if (seen) seen.push(text);
      return [r.from, r.to].some((e) => { const n = endName(e); return n !== null && n.toLowerCase().includes(text); });
    };
  }
  return spec;
}
const REL_VIEW = { filter: '', choice: 'all', sort: 'from', dir: 'asc', page: 1, types: null };
const typesShown = (a) => (a && Array.isArray(a.rows) ? a.rows.map((r) => r.type).sort() : a);
/** arrange's answer, checked for `whole` first: without it, arrange does not read spec.typeOf yet. */
function arrangeTypes(id, arrange, rows, view, spec) {
  const got = arrange(rows, view, spec);
  assert(has(got, 'whole'), `${id}: arrange gives no \`whole\` for a spec with typeOf, so it does not keep the chosen types yet; it gave total ${show(got && got.total)} of ${rows.length} rows (${ADR4} Decision 8: arrange "keeps the rows of the chosen types before the filter box"; ${PLAN4}, arrange with spec.typeOf)`);
  return got;
}

test('TY1: with spec.typeOf, readView reads the chosen types from repeated type parameters, once each and sorted by code point, one empty type as none chosen and no type as the opening set; viewParams and withView write them between choice and sort, one empty type for none, nothing for the opening set; a spec with no typeOf keeps its five keys', () => {
  const { readView, viewParams, withView } = tableModule('TY1', 'readView', 'viewParams', 'withView');
  const spec = relSpec();
  const opened = readView(new URLSearchParams(''), spec);
  assert(has(opened, 'types'), `TY1: readView gives no \`types\` for a spec with typeOf, so the view does not carry the chosen types yet; got ${show(opened)} (${ADR4} Decision 8, "The chosen types live in the view"; ${PLAN4}, readView with spec.typeOf)`);
  const wrong = [];
  const reads = [
    ['no type parameter: the opening set', '', REL_VIEW],
    ['one empty type: none chosen', 'type=', { ...REL_VIEW, types: [] }],
    ['two empty types: none chosen', 'type=&type=', { ...REL_VIEW, types: [] }],
    ['two types, sorted', 'type=IS_THE_CONCEPT_FOR&type=HAS_ELEMENT', { ...REL_VIEW, types: [HAS_ELEMENT, 'IS_THE_CONCEPT_FOR'] }],
    ['a type twice, kept once', 'type=HAS_ELEMENT&type=HAS_ELEMENT', { ...REL_VIEW, types: [HAS_ELEMENT] }],
    ['an empty type beside a type', 'type=&type=HAS_ELEMENT', { ...REL_VIEW, types: [HAS_ELEMENT] }],
    ['by code point, capitals first', 'type=custom_link&type=ZZ_CUSTOM&type=HAS_ELEMENT', { ...REL_VIEW, types: [HAS_ELEMENT, 'ZZ_CUSTOM', 'custom_link'] }],
    ['a type the table may not hold, kept for settleTypes', 'type=STALE_TYPE', { ...REL_VIEW, types: ['STALE_TYPE'] }],
    ['every part', 'filter=rover&type=HAS_ELEMENT&sort=to&dir=desc&page=2', { filter: 'rover', choice: 'all', sort: 'to', dir: 'desc', page: 2, types: [HAS_ELEMENT] }],
  ];
  for (const [what, search, want] of reads) {
    let got;
    try { got = readView(new URLSearchParams(search), spec); } catch (err) { wrong.push(`readView, ${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`readView, ${what} (${show(search)}): want ${show(want)}, got ${show(got)}`);
  }
  // A spec with a second choice shows where type stands among the parts.
  const twoChoices = { ...spec, choices: ['all', 'thread'] };
  const writes = [
    ['the opening set writes nothing', REL_VIEW, spec, ''],
    ['none chosen writes one empty type', { ...REL_VIEW, types: [] }, spec, 'type='],
    ['two types, each its own parameter', { ...REL_VIEW, types: [HAS_ELEMENT, 'IS_A_PROPERTY_OF'] }, spec, 'type=HAS_ELEMENT&type=IS_A_PROPERTY_OF'],
    ['the order filter, choice, type, sort, dir, page', { filter: 'dog', choice: 'thread', sort: 'type', dir: 'desc', page: 2, types: [HAS_ELEMENT] }, twoChoices, 'filter=dog&choice=thread&type=HAS_ELEMENT&sort=type&dir=desc&page=2'],
  ];
  for (const [what, view, s, want] of writes) {
    let got;
    try { got = viewParams(view, s); } catch (err) { wrong.push(`viewParams, ${what}: threw "${err.message}"`); continue; }
    const text = got instanceof URLSearchParams ? got.toString() : `not a URLSearchParams: ${show(got)}`;
    if (text !== want) wrong.push(`viewParams, ${what}: want ${show(want)}, got ${show(text)}`);
    else if (!same(readView(new URLSearchParams(text), s), view)) wrong.push(`viewParams, ${what}: readView does not read back ${show(view)} from ${show(text)}`);
  }
  const rewrites = [
    ['the old types dropped and the new written', 'tab=x&type=OLD_ONE&type=OLD_TWO&page=4', { ...REL_VIEW, types: [HAS_ELEMENT, 'IS_A_PROPERTY_OF'] }, 'tab=x&type=HAS_ELEMENT&type=IS_A_PROPERTY_OF'],
    ['the opening set drops every type', 'type=HAS_ELEMENT&tab=x', REL_VIEW, 'tab=x'],
    ['none chosen', 'tab=x&type=HAS_ELEMENT', { ...REL_VIEW, types: [] }, 'tab=x&type='],
  ];
  for (const [what, search, view, want] of rewrites) {
    let got;
    try { got = String(withView(new URLSearchParams(search), view, spec)); } catch (err) { wrong.push(`withView, ${what}: threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`withView, ${what}: ${show(search)} with ${show(view.types)} should read ${show(want)}, got ${show(got)}`);
  }
  const plainView = readView(new URLSearchParams('type=HAS_ELEMENT&sort=sets'), SPEC);
  if (!same(Object.keys(plainView).sort(), Object.keys(VIEW).sort()) || !same(plainView, { ...VIEW, sort: 'sets' })) wrong.push(`a spec with no typeOf reads the five keys of story 2's view; got ${show(plainView)}`);
  assert(wrong.length === 0, `TY1: ${wrong.join('; ')} (${ADR4} Decision 8, "The chosen types live in the view"; ${PLAN4}, readView with spec.typeOf, viewParams and withView)`);
});

test('TY2: arrange with spec.typeOf keeps the rows of the chosen types, then filters them; null types mean the opening set; total counts the chosen rows and the pages run over them; whole counts every row given; a spec with no typeOf gives no whole', () => {
  const { arrange } = tableModule('TY2', 'arrange');
  const spec = relSpec();
  const dog = dogRows();
  const big = [...dog, ...elements(30)];
  arrangeTypes('TY2', arrange, dog, REL_VIEW, spec);
  const cases = [
    ['dog as it opens: every type but HAS_ELEMENT', dog, {}, OPENING, { total: 8, matched: 8, whole: 9 }],
    ['HAS_ELEMENT pressed', dog, { types: ALL_TYPES }, ALL_TYPES, { total: 9, matched: 9, whole: 9 }],
    ['HAS_ELEMENT alone', dog, { types: [HAS_ELEMENT] }, [HAS_ELEMENT], { total: 1, matched: 1, whole: 9 }],
    ['none chosen', dog, { types: [] }, [], { total: 0, matched: 0, whole: 9 }],
    ['the chosen types, then the filter', dog, { filter: 'json' }, ['IS_A_PROPERTY_OF', 'IS_THE_JSON_SCHEMA_FOR'], { total: 8, matched: 2, whole: 9 }],
    ['a filter that only a row of a type left out matches', dog, { filter: 'rover' }, [], { total: 8, matched: 0, whole: 9 }],
    ['30 more elements, as dog opens: one page', big, {}, OPENING, { total: 8, matched: 8, pages: 1, whole: 39 }],
    ['30 more elements with HAS_ELEMENT pressed, page 2', big, { types: ALL_TYPES, page: 2 }, null, { total: 39, matched: 39, pages: 2, page: 2, start: 26, end: 39, whole: 39 }],
  ];
  const wrong = [];
  for (const [what, rows, view, wantTypes, extra] of cases) {
    let got;
    try { got = arrange(rows, { ...REL_VIEW, ...view }, spec); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (wantTypes && !same(typesShown(got), [...wantTypes].sort())) wrong.push(`${what}: want the types ${show(wantTypes)}, got ${show(typesShown(got))}`);
    for (const [k, v] of Object.entries(extra)) if (!got || got[k] !== v) wrong.push(`${what}: want ${k} ${show(v)}, got ${show(got && got[k])}`);
  }
  const before = arrange(many(3), VIEW, arrangeSpec());
  if (has(before, 'whole')) wrong.push(`a spec with no typeOf gives no whole; got ${show(before.whole)}`);
  assert(wrong.length === 0, `TY2: ${wrong.join('; ')} (${ADR4} Decision 8, "The chosen types live in the view"; ${PLAN4}, arrange with spec.typeOf)`);
});

test('TY3: arrange with spec.matches keeps a row when matches gives true for the filter lowercased, so the Relationships filter keeps a row by the name in From or in To with case ignored; a spec with no matches keeps the name test', () => {
  const { arrange } = tableModule('TY3', 'arrange');
  const dog = dogRows();
  const seen = [];
  arrange(dog, { ...REL_VIEW, types: ALL_TYPES, filter: 'ROVER' }, relSpec({ seen }));
  assert(seen.length > 0, `TY3: arrange never calls spec.matches, so the filter box cannot match a row by either end yet (${ADR4} Decision 8, "The filter box matches either end"; ${PLAN4}, arrange with spec.matches)`);
  const wrong = [];
  const texts = [...new Set(seen)];
  if (!same(texts, ['rover'])) wrong.push(`arrange gives matches the text ${show(texts)} for the filter "ROVER", want the filter lowercased, ["rover"]`);
  const spec = relSpec();
  const cases = [
    ['"ROVER" keeps the row whose To is Rover', spec, { types: ALL_TYPES, filter: 'ROVER' }, [keyOf(HAS_ELEMENT)]],
    ['"superset" keeps a row by its To and a row by its From', spec, { types: ALL_TYPES, filter: 'superset' }, [keyOf(HAS_ELEMENT), keyOf('IS_THE_CONCEPT_FOR')]],
    ['"Json Schema" keeps a row by either end, case ignored', spec, { filter: 'Json Schema' }, [keyOf('IS_A_PROPERTY_OF'), keyOf('IS_THE_JSON_SCHEMA_FOR')]],
    ['"zebra" keeps no row', spec, { types: ALL_TYPES, filter: 'zebra' }, []],
    ['with no matches, "rover" keeps no row: the name is From\'s', relSpec({ matches: false }), { types: ALL_TYPES, filter: 'rover' }, []],
    ['with no matches, "superset" keeps the row whose From is the superset', relSpec({ matches: false }), { types: ALL_TYPES, filter: 'superset' }, [keyOf(HAS_ELEMENT)]],
  ];
  for (const [what, s, view, want] of cases) {
    let got;
    try { got = arrange(dog, { ...REL_VIEW, ...view }, s); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    const keys = Array.isArray(keysOf(got)) ? [...keysOf(got)].sort() : keysOf(got);
    if (!same(keys, [...want].sort())) wrong.push(`${what}: want ${show(want)}, got ${show(keys)}`);
  }
  assert(wrong.length === 0, `TY3: ${wrong.join('; ')} (${ADR4} Decision 8, "The filter box matches either end"; ${PLAN4}, arrange with spec.matches)`);
});

test('TY4: typeCounts(rows, typeOf) gives one { type, count } for each type the table holds, counted over every row, A to Z without case, then as written', () => {
  const { typeCounts } = tableModule4('TY4', 'typeCounts');
  const typeOf = (r) => r.type;
  const alpha = graph(null, node(80, 'alpha graph'));
  const rows = [
    ...dogRows(), ...elements(2),
    relRow('ZZ_CUSTOM', DOG.header, DOG.schema, [alpha]),
    relRow('custom_link', DOG.schema, DOG.primary, [alpha]),
    relRow('Custom_Link', DOG.primary, DOG.schema, [alpha]),
  ];
  const before = show(rows);
  const one = (type) => ({ type, count: 1 });
  const cases = [
    ['dog\'s nine rows: "HAS_ELEMENT 1" first', dogRows(), typeOf, [one(HAS_ELEMENT), ...OPENING.map(one)]],
    ['two more elements and three types the reader does not know', rows, typeOf, [one('Custom_Link'), one('custom_link'), { type: HAS_ELEMENT, count: 3 }, ...OPENING.map(one), one('ZZ_CUSTOM')]],
    ['the type read through typeOf', [{ kind: 'B' }, { kind: 'A' }, { kind: 'B' }], (r) => r.kind, [one('A'), { type: 'B', count: 2 }]],
    ['no row', [], typeOf, []],
  ];
  const wrong = [];
  for (const [what, list, of, want] of cases) {
    let got;
    try { got = typeCounts(list, of); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  if (show(rows) !== before) wrong.push('typeCounts changed its rows');
  assert(wrong.length === 0, `TY4: ${wrong.join('; ')} (${ADR4} Decision 8, "The type filter": each button counts "its count of rows in the whole table"; ${PLAN4}, typeCounts)`);
});

test('TY5: toggleType(view, type, rows, spec) gives a new view with the type turned on or off, the types sorted, on page 1, the rest of the view kept; a set equal to the opening set is null', () => {
  const { toggleType } = tableModule4('TY5', 'toggleType');
  const spec = relSpec();
  const dog = dogRows();
  const at = { ...REL_VIEW, filter: 'dogs', sort: 'type', dir: 'desc', page: 3 };
  const without = (t) => OPENING.filter((x) => x !== t);
  const cases = [
    ['HAS_ELEMENT pressed as dog opens: turned on', null, HAS_ELEMENT, ALL_TYPES],
    ['HAS_ELEMENT pressed again: the opening set', ALL_TYPES, HAS_ELEMENT, null],
    ['IS_A_PROPERTY_OF pressed as dog opens: turned off', null, 'IS_A_PROPERTY_OF', without('IS_A_PROPERTY_OF')],
    ['IS_A_PROPERTY_OF pressed again: the opening set', without('IS_A_PROPERTY_OF'), 'IS_A_PROPERTY_OF', null],
    ['a type turned on takes its sorted place', [HAS_ELEMENT, 'IS_THE_JSON_SCHEMA_FOR'], 'IS_A_PROPERTY_OF', [HAS_ELEMENT, 'IS_A_PROPERTY_OF', 'IS_THE_JSON_SCHEMA_FOR']],
    ['HAS_ELEMENT pressed with none chosen', [], HAS_ELEMENT, [HAS_ELEMENT]],
    ['the last chosen type turned off: none chosen', [HAS_ELEMENT], HAS_ELEMENT, []],
  ];
  const wrong = [];
  for (const [what, types, type, wantTypes] of cases) {
    const view = { ...at, types };
    const before = show(view);
    let got;
    try { got = toggleType(view, type, dog, spec); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    const want = { ...at, types: wantTypes, page: 1 };
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
    if (got === view || show(view) !== before) wrong.push(`${what}: toggleType changed the view it was given`);
  }
  assert(wrong.length === 0, `TY5: ${wrong.join('; ')} (${ADR4} Decision 8: "A press turns its type on or off and returns the table to page 1"; ${PLAN4}, toggleType)`);
});

test('TY6: settleTypes(view, rows, spec) drops each chosen type the rows do not hold and gives null for a set equal to the opening set; it gives the same view object back when nothing changes', () => {
  const { settleTypes } = tableModule4('TY6', 'settleTypes');
  const spec = relSpec();
  const dog = dogRows();
  const at = { ...REL_VIEW, filter: 'dogs', sort: 'to', dir: 'desc' };
  const SAME = 'the same view';
  const cases = [
    ['the opening set', dog, null, SAME],
    ['HAS_ELEMENT alone, which the rows hold', dog, [HAS_ELEMENT], SAME],
    ['none chosen', dog, [], SAME],
    ['a stale type beside a held one', dog, [HAS_ELEMENT, 'STALE_TYPE'], [HAS_ELEMENT]],
    ['the opening set written out', dog, OPENING, null],
    ['the opening set and a stale type', dog, [...OPENING, 'STALE_TYPE'], null],
    ['a stale type alone: none chosen', dog, ['STALE_TYPE'], []],
    ['none chosen, where the rows hold HAS_ELEMENT alone: the opening set', elements(2), [], null],
  ];
  const wrong = [];
  for (const [what, rows, types, want] of cases) {
    const view = { ...at, types };
    const before = show(view);
    let got;
    try { got = settleTypes(view, rows, spec); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (show(view) !== before) wrong.push(`${what}: settleTypes changed the view it was given`);
    if (want === SAME) {
      if (got !== view) wrong.push(`${what}: want the same view object back, got ${show(got)}`);
      continue;
    }
    if (!got || !same(got.types, want)) wrong.push(`${what}: want types ${show(want)}, got ${show(got && got.types)}`);
    else if (got.filter !== at.filter || got.sort !== at.sort || got.dir !== at.dir) wrong.push(`${what}: the filter, sort and dir stay; got ${show(got)}`);
  }
  assert(wrong.length === 0, `TY6: ${wrong.join('; ')} (${ADR4} Decision 8: the page "writes back with replace a list that equals the opening set as null, and drops a type the table does not hold"; ${PLAN4}, settleTypes)`);
});

test('TY7: totalLine reads L20 with the count of the chosen rows: 8 as dog opens, 9 with HAS_ELEMENT pressed, 1 for HAS_ELEMENT alone; X73 over the chosen rows with a filter; X72 past one page; no line when no row is of the chosen types', () => {
  const { arrange, totalLine } = tableModule('TY7', 'arrange', 'totalLine');
  const spec = relSpec();
  const dog = dogRows();
  const big = [...dog, ...elements(30)];
  arrangeTypes('TY7', arrange, dog, REL_VIEW, spec);
  const line = (rows, view) => {
    const v = { ...REL_VIEW, ...view };
    return totalLine(arrange(rows, v, spec), v);
  };
  const cases = [
    ['dog as it opens', dog, {}, { id: 'L20', values: { n: 8 } }],
    ['HAS_ELEMENT pressed', dog, { types: ALL_TYPES }, { id: 'L20', values: { n: 9 } }],
    ['HAS_ELEMENT alone', dog, { types: [HAS_ELEMENT] }, { id: 'L20', values: { n: 1 } }],
    ['a filter over the chosen rows', dog, { filter: 'json' }, { id: 'X73', values: { m: 2, n: 8 } }],
    ['39 rows chosen', big, { types: ALL_TYPES }, { id: 'X72', values: { a: 1, b: 25, n: 39 } }],
    ['the same 39 rows as they open', big, {}, { id: 'L20', values: { n: 8 } }],
    ['none chosen', dog, { types: [] }, null],
  ];
  const wrong = [];
  for (const [what, rows, view, want] of cases) {
    let got;
    try { got = line(rows, view); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `TY7: ${wrong.join('; ')} (${ADR4} Decision 8: "the total line reads {n} relationships over the chosen types", and "No row of the chosen types": no total line; ${PLAN4}, arrange with spec.typeOf)`);
});

// ── runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #2 and #4: the table rules and the Concepts table's modules under src/lib${NL}`);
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
