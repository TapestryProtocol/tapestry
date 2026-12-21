'use strict';
/**
 * Unit tests for the tab "Node reduction" in src/lib (story node-reduction #1): its words in explorerWords.js and the
 * design words guide, the new pure module explorerReduction.js (rowsOf, the mapping from graph
 * check-reduction-readiness' answer to marks and words), and its Vite alias.
 *
 *   Story: engineering-team/stories/node-reduction/1-readiness-checklist.md
 *   ADR:   engineering-team/decisions/node-reduction/0001-readiness-checklist.md (Decisions 6 and 7, Amendment 1)
 *   Plan:  engineering-team/stories/node-reduction/1-readiness-checklist.test-plan.md (RX1-RX10)
 *
 * Stack-free. The words are the ADR's Decision 7 table, which the owner approved with the ADR; RX1 holds the guide and
 * the words file to that table, and the rowsOf tests build what they expect from it, so a rowsOf test fails on
 * rowsOf, not on a missing guide row.
 *
 *   RX1  WORDS and the guide hold X270 to X282 exactly as ADR Decision 7 gives them, single strings as strings and
 *        groups as lists
 *   RX2  X269 is retired from WORDS and the guide; the guide has section 5.22 Node reduction with its line in the
 *        section list; X198 keeps its three tabs, and X104 still gives "Checking…"
 *   RX3  the first row: label X270, the mark of its outcome, and its line by cause (X271, RS9 for no-document, X274,
 *        X272 with n and m), none on a pass
 *   RX4  row 1: X276 by cause, none on a pass
 *   RX5  row 2: X277 by cause, {problem} filled; blocked: X278 naming row 1
 *   RX6  row 3: X272 with its own counts, X281 for no-schemas, X278 naming row 1; it carries its checks
 *   RX7  row 4: X282 on a fail; blocked: X278 naming row 1, row 2 or the first row by blockedBy; it carries its check
 *   RX8  rows 5 and 6: always "Could not be checked" with X279; six rows in order, labelled X275, each with its own id
 *   RX9  one entry per JSON Schema node, in the answer's order, with its tapestryKey, name and concept; no entry for
 *        none; the answer is left as it was
 *   RX10 ui/vite.config.js aliases @tapestry/explorerReduction and lists it in build.commonjsOptions.include
 *
 * EXPECTED NOW (pre-implementation): RX1 to RX10 FAIL. explorerWords.js and the guide hold no X270 to X282 and still
 * hold X269, the guide has no section 5.22, src/lib/explorerReduction.js does not exist, and ui/vite.config.js has no
 * alias for it.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const LIB = (name) => path.join(ROOT, 'src/lib', `${name}.js`);
const VITE = path.join(ROOT, 'ui/vite.config.js');
const ADR = 'ADR node-reduction/0001';
const NL = String.fromCharCode(10);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => String(vals[k]));

/** ADR node-reduction/0001 Decision 7's table, as the owner approved it. */
const T = {
  X270: "This node's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas",
  X271: ['The Tapestry LMDB holds no Tapestry JSON for this node.', "The Tapestry LMDB holds something for this node that can't be read as JSON."],
  X272: ['It fails {n} of its {m} JSON Schemas.', '{n} of its {m} JSON Schemas could not be checked.'],
  X273: 'JSON Schemas with a validation thread to this node · {n}',
  X274: 'No JSON Schema has a validation thread to this node.',
  X275: ['Its Tapestry JSON is in the Tapestry LMDB', 'It is a usable JSON Schema', 'It fits its own JSON Schemas', 'This node fits it', 'It has a property tree', 'Its property tree and it match'],
  X276: ['The Tapestry LMDB holds no Tapestry JSON for this JSON Schema.', "The Tapestry LMDB holds something for this JSON Schema that can't be read as JSON."],
  X277: ['Its Tapestry JSON has no jsonSchema section.', "Its jsonSchema section can't be used as a JSON Schema: {problem}"],
  X278: 'Could not be checked until “{row}” passes.',
  X279: 'Not checked yet. This check is still to be worked out.',
  X280: 'Check again',
  X281: 'No JSON Schema has a validation thread to it.',
  X282: "This node's Tapestry JSON doesn't fit it.",
};
const NEW_IDS = Object.keys(T);

let rowsCache = null;
/** The guide's table rows by id, each { cells by header, line }. */
function guideRows() {
  if (!rowsCache) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    rowsCache = rows;
  }
  return rowsCache;
}
/** The guide's strings for `id`, or null when it has no row for it. */
function guideWords(id) {
  const r = guideRows().get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words ?? r.Line);
  if (raw === undefined || raw === null) return null;
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

/** A fresh require of a src/lib module, failing with what is missing when the module or a name is not there. */
function lib(where, name, wanted = []) {
  const file = LIB(name);
  assert(fs.existsSync(file), `${where}: src/lib/${name}.js does not exist yet (${ADR} Decision 6)`);
  for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}src${path.sep}lib${path.sep}`)) delete require.cache[k];
  const mod = require(file);
  const missing = wanted.filter((w) => typeof mod[w] === 'undefined');
  assert(missing.length === 0, `${where}: src/lib/${name}.js exports no ${missing.join(', ')} (${ADR} Decision 6)`);
  return mod;
}
const reduction = (where) => lib(where, 'explorerReduction', ['rowsOf']);
const words = (where) => lib(where, 'explorerWords', ['WORDS']).WORDS;

/** A line as text: rowsOf gives the reason's words with their fills, as a string or as parts { text }; null on a pass. */
function lineText(line) {
  if (line === null || line === undefined) return null;
  if (typeof line === 'string') return line;
  if (Array.isArray(line)) return line.map((p) => (typeof p === 'string' ? p : p && p.text)).join('');
  return `not a line: ${show(line)}`;
}

// ── an answer of graph check-reduction-readiness, by hand (ADR Decision 1) ───────────────────────────────────────

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const FINDING = { keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' }, words: '`graphContext` is required' };
const PROBLEM = "the JSON schema doesn't compile: schema is invalid: data/type must be equal to one of the allowed values";
const conceptOf = (n) => ({ tapestryKey: uuid(100 + n), name: `concept ${n}`, key: `concept${n}` });
const check = (n, outcome, extra = {}) => ({ schema: { tapestryKey: uuid(n), name: `JSON schema ${n}` }, concept: conceptOf(n), outcome, cause: null, problem: null, findings: [], olderWordSchema: false, ...extra });

const R1 = { passes: { outcome: 'passes', cause: null }, missing: { outcome: 'fails', cause: 'missing' }, unreadable: { outcome: 'fails', cause: 'unreadable' } };
const R2 = {
  passes: { outcome: 'passes', cause: null, problem: null },
  noSection: { outcome: 'fails', cause: 'no-section', problem: null },
  noCompile: { outcome: 'fails', cause: 'no-compile', problem: PROBLEM },
  blocked: { outcome: 'unchecked', cause: 'blocked', problem: null },
};
const R3 = {
  passes: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1, checks: [check(201, 'passes')] },
  fails: { outcome: 'fails', cause: 'checks', failing: 1, unchecked: 1, total: 3, checks: [check(202, 'fails', { findings: [FINDING] }), check(203, 'passes'), check(204, 'unchecked', { cause: 'schema', problem: 'its Tapestry JSON is missing' })] },
  unchecked: { outcome: 'unchecked', cause: 'checks', failing: 0, unchecked: 2, total: 3, checks: [check(205, 'passes'), check(206, 'unchecked', { cause: 'schema', problem: 'a' }), check(207, 'unchecked', { cause: 'schema', problem: 'b' })] },
  noSchemas: { outcome: 'unchecked', cause: 'no-schemas', failing: 0, unchecked: 0, total: 0, checks: [] },
  blocked: { outcome: 'unchecked', cause: 'blocked', failing: 0, unchecked: 0, total: 0, checks: [] },
};
const R4 = {
  passes: { outcome: 'passes', cause: null, blockedBy: null, check: check(301, 'passes') },
  fails: { outcome: 'fails', cause: null, blockedBy: null, check: check(302, 'fails', { findings: [FINDING] }) },
  blocked: (by) => ({ outcome: 'unchecked', cause: 'blocked', blockedBy: by, check: null }),
};
const GOOD = { tj: R1.passes, usable: R2.passes, own: R3.passes, fits: R4.passes };
const entry = (n, rows = {}) => {
  const r = { ...GOOD, ...rows };
  return { tapestryKey: uuid(n), name: `JSON schema ${n}`, concept: conceptOf(n), tapestryJson: r.tj, usable: r.usable, ownSchemas: r.own, nodeFits: r.fits };
};
const WORD_PASSES = { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1 };
const answer = (schemas, word = WORD_PASSES, json = 'held') => ({ node: uuid(1000), pov: POV, json, word, schemas });

/** rowsOf of one entry: the entry's rows. */
function rowsOfEntry(where, e) {
  const M = reduction(where);
  const out = M.rowsOf(answer([e]), words(where));
  assert(out && Array.isArray(out.schemas) && out.schemas.length === 1 && Array.isArray(out.schemas[0].rows), `${where}: rowsOf gives { word, schemas: [{ ..., rows }] } (${ADR} Decision 6); got ${show(out).slice(0, 400)}`);
  return out.schemas[0].rows;
}
function rowIs(where, row, { mark, label, line }) {
  assert(row && row.mark === mark, `${where}: the mark is ${mark} (${ADR} Decision 8: the word page's three marks); got ${show(row && row.mark)}`);
  assert(row.label === label, `${where}: the label is "${label}" (${ADR} Decision 7); got ${show(row.label)}`);
  assert(lineText(row.line) === line, `${where}: the line is ${line === null ? 'null, as on every pass' : `"${line}"`} (${ADR} Decisions 6 and 7); got ${show(row.line)}`);
}

// ── RX1-RX2: the words ────────────────────────────────────────────────────────────────────────────────────────────

test('RX1: WORDS and the design words guide hold X270 to X282 exactly as ADR Decision 7 gives them: X270, X273, X274, X278 to X282 as strings, and X271 (two), X272 (two), X275 (six), X276 (two) and X277 (two) as lists', () => {
  const wrong = [];
  for (const id of NEW_IDS) {
    const want = Array.isArray(T[id]) ? T[id] : [T[id]];
    const inGuide = guideWords(id);
    if (inGuide === null) wrong.push(`the guide has no row ${id} yet`);
    else if (show(inGuide) !== show(want)) wrong.push(`the guide's ${id} is ${show(inGuide)}, want ${show(want)}`);
  }
  const W = words('RX1');
  for (const id of NEW_IDS) if (show(W[id]) !== show(T[id])) wrong.push(`WORDS.${id} is ${show(W[id])}, want ${show(T[id])}`);
  assert(wrong.length === 0, `RX1: ${wrong.join('; ')} (${ADR} Decision 7, section 5.22 of the guide)`);
});

test('RX2: X269, the placeholder\'s sentence, is retired from WORDS and from the guide; the guide has "### 5.22 Node reduction" and the section list\'s line "5.22 Node reduction | X270 to X282", and 5.19\'s line no longer names X269; X198 keeps "Node reduction" as its third tab and X104 still gives "Checking…"', () => {
  const W = words('RX2');
  const wrong = [];
  if (Object.prototype.hasOwnProperty.call(W, 'X269')) wrong.push(`WORDS still holds X269 (${show(W.X269)})`);
  if (guideRows().has('X269')) wrong.push('the guide still has a row X269');
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const lines = md.split(NL);
  if (!lines.some((l) => /^### 5\.22 Node reduction\s*$/.test(l))) wrong.push('the guide has no heading "### 5.22 Node reduction"');
  const groupLine = lines.find((l) => /^\|\s*5\.22 Node reduction\s*\|/.test(l));
  if (!groupLine) wrong.push('the guide\'s section list has no line for 5.22 Node reduction');
  else if (groupLine.split('|')[2].trim() !== 'X270 to X282') wrong.push(`5.22's line gives ${show(groupLine.split('|')[2].trim())}, want "X270 to X282"`);
  const advancedLine = lines.find((l) => /^\|\s*5\.19 Advanced\s*\|/.test(l)) || '';
  if (/X269/.test(advancedLine)) wrong.push(`5.19's line still names X269: ${show(advancedLine)}`);
  const heading = lines.findIndex((l) => /^### 5\.22 Node reduction\s*$/.test(l));
  if (heading >= 0) {
    const end = lines.findIndex((l, i) => i > heading && /^#{2,3} /.test(l));
    const section = lines.slice(heading, end < 0 ? lines.length : end).join(NL);
    const missing = NEW_IDS.filter((id) => !section.includes(`| ${id} |`));
    if (missing.length) wrong.push(`section 5.22 lacks the rows ${missing.join(', ')}`);
  }
  if (show(W.X198) !== show(['Neo4j properties', 'Stored JSON', 'Node reduction'])) wrong.push(`WORDS.X198 is ${show(W.X198)}, want its three tabs`);
  if (!Array.isArray(W.X104) || W.X104[0] !== 'Checking…') wrong.push(`WORDS.X104[0] is ${show(W.X104 && W.X104[0])}, want "Checking…", which the tab uses while it reads`);
  assert(wrong.length === 0, `RX2: ${wrong.join('; ')} (${ADR} Decision 7: "X269 ... is retired before it ships"; Implementation notes)`);
});

// ── RX3-RX8: rowsOf ───────────────────────────────────────────────────────────────────────────────────────────────

test('RX3: rowsOf\'s first row is labelled X270 with the mark of its outcome; its line is null on a pass, X271\'s first string for no-json, its second for unreadable-json, the word page\'s RS9 for no-document (Amendment 1, point 1), X274 for no-schemas, X272\'s first string with failing and total for schemas fails, and its second with unchecked and total for schemas could not be checked', () => {
  const RS9 = (guideWords('RS9') || [])[0];
  assert(RS9 === 'This word holds no JSON document.', `test bug: the guide's RS9 is ${show(RS9)}`);
  const M = reduction('RX3');
  const W = words('RX3');
  const cases = [
    [{ outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 2 }, 'passes', null],
    [{ outcome: 'fails', cause: 'no-json', failing: 0, unchecked: 2, total: 2 }, 'fails', T.X271[0]],
    [{ outcome: 'unchecked', cause: 'unreadable-json', failing: 0, unchecked: 2, total: 2 }, 'unchecked', T.X271[1]],
    [{ outcome: 'unchecked', cause: 'no-document', failing: 0, unchecked: 2, total: 2 }, 'unchecked', RS9],
    [{ outcome: 'unchecked', cause: 'no-schemas', failing: 0, unchecked: 0, total: 0 }, 'unchecked', T.X274],
    [{ outcome: 'fails', cause: 'schemas', failing: 2, unchecked: 1, total: 4 }, 'fails', fill(T.X272[0], { n: 2, m: 4 })],
    [{ outcome: 'unchecked', cause: 'schemas', failing: 0, unchecked: 3, total: 5 }, 'unchecked', fill(T.X272[1], { n: 3, m: 5 })],
  ];
  for (const [word, mark, line] of cases) {
    const out = M.rowsOf(answer([entry(1)], word), W);
    assert(out && out.word, `RX3: rowsOf gives { word: { mark, label, line }, schemas } (${ADR} Decision 6); got ${show(out).slice(0, 300)}`);
    rowIs(`RX3 (first row, ${word.outcome}, cause ${word.cause})`, out.word, { mark, label: T.X270, line });
  }
});

test('RX4: row 1 is labelled X275[0]: passes with no line; fails, cause missing, with X276\'s first string; fails, cause unreadable, with its second', () => {
  for (const [tj, mark, line] of [[R1.passes, 'passes', null], [R1.missing, 'fails', T.X276[0]], [R1.unreadable, 'fails', T.X276[1]]]) {
    const rows = rowsOfEntry('RX4', entry(1, { tj }));
    rowIs(`RX4 (row 1, ${tj.cause || 'passes'})`, rows[0], { mark, label: T.X275[0], line });
  }
});

test('RX5: row 2 is labelled X275[1]: passes with no line; no-section gives X277\'s first string; no-compile its second with {problem} filled; blocked could not be checked with X278 naming row 1 (X275[0])', () => {
  const cases = [
    [R2.passes, 'passes', null],
    [R2.noSection, 'fails', T.X277[0]],
    [R2.noCompile, 'fails', fill(T.X277[1], { problem: PROBLEM })],
    [R2.blocked, 'unchecked', fill(T.X278, { row: T.X275[0] })],
  ];
  for (const [usable, mark, line] of cases) {
    const rows = rowsOfEntry('RX5', entry(1, { usable, ...(usable === R2.blocked ? { tj: R1.missing } : {}) }));
    rowIs(`RX5 (row 2, ${usable.cause || 'passes'})`, rows[1], { mark, label: T.X275[1], line });
  }
});

test('RX6: row 3 is labelled X275[2] and carries its checks: passes with no line; fails, cause checks, with X272\'s first string (failing of total); could not be checked, cause checks, with its second (unchecked of total); no-schemas with X281; blocked with X278 naming row 1', () => {
  const cases = [
    [R3.passes, 'passes', null],
    [R3.fails, 'fails', fill(T.X272[0], { n: 1, m: 3 })],
    [R3.unchecked, 'unchecked', fill(T.X272[1], { n: 2, m: 3 })],
    [R3.noSchemas, 'unchecked', T.X281],
    [R3.blocked, 'unchecked', fill(T.X278, { row: T.X275[0] })],
  ];
  for (const [own, mark, line] of cases) {
    const rows = rowsOfEntry('RX6', entry(1, { own, ...(own === R3.blocked ? { tj: R1.missing, usable: R2.blocked, fits: R4.blocked('tapestryJson') } : {}) }));
    const where = `RX6 (row 3, ${own.outcome}, cause ${own.cause})`;
    rowIs(where, rows[2], { mark, label: T.X275[2], line });
    assert(show(rows[2].checks) === show(own.checks), `${where}: the row carries the answer's checks, for its fold (${ADR} Decision 6); got ${show(rows[2].checks).slice(0, 300)}`);
  }
});

test('RX7: row 4 is labelled X275[3] and carries its check: passes with no line; fails with X282; blocked with X278 naming row 1 for tapestryJson, row 2 (X275[1]) for usable, and the first row (X270) for word', () => {
  const cases = [
    [R4.passes, {}, 'passes', null],
    [R4.fails, {}, 'fails', T.X282],
    [R4.blocked('tapestryJson'), { tj: R1.missing, usable: R2.blocked, own: R3.blocked }, 'unchecked', fill(T.X278, { row: T.X275[0] })],
    [R4.blocked('usable'), { usable: R2.noSection }, 'unchecked', fill(T.X278, { row: T.X275[1] })],
    [R4.blocked('word'), {}, 'unchecked', fill(T.X278, { row: T.X270 })],
  ];
  for (const [fits, rest, mark, line] of cases) {
    const rows = rowsOfEntry('RX7', entry(1, { fits, ...rest }));
    const where = `RX7 (row 4, ${fits.outcome}${fits.blockedBy ? `, blocked by ${fits.blockedBy}` : ''})`;
    rowIs(where, rows[3], { mark, label: T.X275[3], line });
    if (fits.check) assert(show(rows[3].check) === show(fits.check), `${where}: the row carries the answer's check, for its fold (${ADR} Decision 6); got ${show(rows[3].check).slice(0, 300)}`);
  }
});

test('RX8: every entry has six rows in order, labelled by X275, each with an id of its own; rows 5 and 6 always read "Could not be checked" with X279, whatever the other rows say', () => {
  const entries = [entry(1), entry(2, { tj: R1.missing, usable: R2.blocked, own: R3.blocked, fits: R4.blocked('tapestryJson') }), entry(3, { usable: R2.noCompile, own: R3.fails, fits: R4.blocked('usable') })];
  const M = reduction('RX8');
  const out = M.rowsOf(answer(entries, { outcome: 'unchecked', cause: 'schemas', failing: 0, unchecked: 2, total: 3 }), words('RX8'));
  assert(out && Array.isArray(out.schemas) && out.schemas.length === 3, `RX8: one entry for each JSON Schema node; got ${show(out).slice(0, 300)}`);
  out.schemas.forEach((e, i) => {
    const where = `RX8 (entry ${i + 1})`;
    assert(Array.isArray(e.rows) && e.rows.length === 6, `${where}: six rows (story AC4); got ${show(e.rows && e.rows.length)}`);
    assert(show(e.rows.map((r) => r.label)) === show(T.X275), `${where}: the rows in AC4's order, labelled X275; got ${show(e.rows.map((r) => r.label))}`);
    const ids = e.rows.map((r) => r.id);
    assert(ids.every((id) => typeof id === 'string' && id !== '') && new Set(ids).size === 6, `${where}: each row has an id of its own (${ADR} Decision 6); got ${show(ids)}`);
    for (const r of [e.rows[4], e.rows[5]]) rowIs(`${where}, "${r.label}"`, r, { mark: 'unchecked', label: r.label, line: T.X279 });
  });
  const ids = out.schemas.map((e) => show(e.rows.map((r) => r.id)));
  assert(new Set(ids).size === 1, `RX8: a row's id is the same in every entry; got ${show(ids)}`);
});

test('RX9: one entry for each JSON Schema node, in the answer\'s order, with its tapestryKey, name and concept as the answer gives them; an answer with none gives no entry; rowsOf leaves the answer as it was', () => {
  const M = reduction('RX9');
  const W = words('RX9');
  const a = answer([entry(3), entry(1, { tj: R1.unreadable, usable: R2.blocked, own: R3.blocked, fits: R4.blocked('tapestryJson') }), entry(2, { fits: R4.fails })], { outcome: 'fails', cause: 'schemas', failing: 1, unchecked: 1, total: 3 });
  const before = show(a);
  const out = M.rowsOf(a, W);
  assert(show(a) === before, 'RX9: rowsOf changes nothing in the answer it is given (a pure module)');
  assert(out && Array.isArray(out.schemas), `RX9: rowsOf gives schemas; got ${show(out).slice(0, 300)}`);
  const wrong = [];
  out.schemas.forEach((e, i) => {
    const want = a.schemas[i];
    if (e.tapestryKey !== want.tapestryKey || e.name !== want.name || show(e.concept) !== show(want.concept)) wrong.push(`entry ${i + 1} is ${show({ tapestryKey: e.tapestryKey, name: e.name, concept: e.concept })}, want ${show({ tapestryKey: want.tapestryKey, name: want.name, concept: want.concept })}`);
  });
  if (out.schemas.length !== 3) wrong.push(`three entries; got ${out.schemas.length}`);
  const none = M.rowsOf(answer([], { outcome: 'unchecked', cause: 'no-schemas', failing: 0, unchecked: 0, total: 0 }), W);
  if (!none || show(none.schemas) !== '[]') wrong.push(`an answer with no JSON Schema node gives schemas []; got ${show(none && none.schemas)}`);
  else rowIs('RX9 (no entry, first row)', none.word, { mark: 'unchecked', label: T.X270, line: T.X274 });
  assert(wrong.length === 0, `RX9: ${wrong.join('; ')} (${ADR} Decision 6)`);
});

// ── RX10: the alias ─────────────────────────────────────────────────────────────────────────────────────────────

test('RX10: ui/vite.config.js aliases @tapestry/explorerReduction to src/lib/explorerReduction.js and lists it in build.commonjsOptions.include', () => {
  const vite = fs.readFileSync(VITE, 'utf8');
  assert(/'@tapestry\/explorerReduction':/.test(vite), `RX10: no alias '@tapestry/explorerReduction' in ui/vite.config.js (${ADR} Decision 6)`);
  const include = (vite.match(/include:\s*\[([^\]]*)\]/) || [])[1] || '';
  assert(include.includes('explorerReduction'), `RX10: build.commonjsOptions.include lists no src/lib/explorerReduction (${ADR} Decision 6)`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}node-reduction #1: Node reduction lib tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
