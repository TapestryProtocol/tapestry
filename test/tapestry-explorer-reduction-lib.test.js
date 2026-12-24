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
 * Story node-reduction-verdict #1 adds the answer at the top, the group "This node's data" and the two property tree
 * rows, which were placeholders:
 *
 *   Story: engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.md
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0001-can-this-word-be-reduced.md (Decisions 6 and 7,
 *          Amendment 1)
 *   Plan:  engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.test-plan.md
 *
 * Story node-reduction-verdict #2 adds a sixth row about the word's data, "Every value can be a value node", and the words
 * of the section "Its Atoms", which test/tapestry-explorer-node-reduction.test.js reads on the tab:
 *
 *   Story: engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md (Decisions 4 and 9)
 *   Plan:  engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md
 *
 * Stack-free. The words are the ADR's Decision 7 table, which the owner approved with the ADR; RX1 holds the guide and
 * the words file to that table, and the rowsOf tests build what they expect from it, so a rowsOf test fails on
 * rowsOf, not on a missing guide row.
 *
 *   RX1  WORDS and the guide hold X270 to X278 and X280 to X300 exactly as the ADRs' tables give them, single
 *        strings as strings and groups as lists
 *   RX2  X269 and X279 are retired from WORDS and the guide; the guide has section 5.22 Node reduction with its line in
 *        the section list; X198 keeps its three tabs, and X104 still gives "Checking…"
 *   RX3  the first row: label X270, the mark of its outcome, and its line by cause (X271, RS9 for no-document, X274,
 *        X272 with n and m), none on a pass
 *   RX4  row 1: X276 by cause, none on a pass
 *   RX5  row 2: X277 by cause, {problem} filled; blocked: X278 naming row 1
 *   RX6  row 3: X272 with its own counts, X281 for no-schemas, X278 naming row 1; it carries its checks
 *   RX7  row 4: X282 on a fail; blocked: X278 naming row 1, row 2 or the first row by blockedBy; it carries its check
 *   RX8  six rows in order, labelled X275, each with its own id, the same in every entry
 *   RX9  one entry per JSON Schema node, in the answer's order, with its tapestryKey, name and concept; no entry for
 *        none; the answer is left as it was
 *   RX10 ui/vite.config.js aliases @tapestry/explorerReduction and lists it in build.commonjsOptions.include
 *   RX11 [verdict AC1] the answer: X283 by outcome and count, with its mark, from the answer's `reducible`
 *   RX12 [verdict AC2] the six data rows in order, labelled X285, each with an id; no line on a pass; X286 to X289 with
 *        their counts, "1" in its own words; X290 always, for the nostr facts
 *   RX13 [verdict AC2] a data row the first row stops reads X278 naming it; X294 for property nodes that can't say their
 *                    field, and for a property tree too large to check
 *   RX14 [verdict AC3] row 5: none and several (X291)
 *   RX15 [verdict AC4] row 6: X292 by cause and count; blocked, X278 naming row 1, 2 or 5; X294
 *   RX16 [verdict AC4, AC5] what "Show details" lists: a data row's fields; row 6's differences in X293; nothing else
 *
 *   RX17 [Atoms AC8] the fifth data row, textValues: X295 for each cause and count, both when both; X278 when blocked; its
 *                    fields under "Show details"
 *
 * EXPECTED before story node-reduction-verdict #2 is built: RX1, RX2, RX12, RX13, RX16 and RX17 FAIL, since the words
 * file and the guide lack the sixth label and X295 to X300, and rowsOf draws five data rows.
 *
 * EXPECTED at story node-reduction-verdict #1's review round 1 (Amendment 2, before its fixes): RX1, RX12, RX13 and RX15 FAIL, since the words
 * file and the guide hold the older X286 and X294, and rowsOf can't draw a part with no concept.
 *
 * EXPECTED before story node-reduction-verdict #1 (pre-implementation): RX1, RX2 and RX11 to RX16 FAIL, since the
 * words file and the guide hold no X283 to X294 and still hold X279, and rowsOf gives no `verdict` or `data` and still
 * draws rows 5 and 6 as placeholders. RX3 to RX10 pass: step 1's rows keep their words and results (AC5).
 *
 * EXPECTED before story node-reduction #1 (pre-implementation): RX1 to RX10 FAIL. explorerWords.js and the guide hold no X270 to X282 and still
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
  X280: 'Check again',
  X281: 'No JSON Schema has a validation thread to it.',
  X282: "This node's Tapestry JSON doesn't fit it.",
};
/** ADR node-reduction-verdict/0001 Decision 7's table, with Amendment 1's strings and Amendment 2's (X286's fourth, and X294). */
const VERDICT_ADR = 'ADR node-reduction-verdict/0001';
Object.assign(T, {
  X283: ['This node can be reduced.', "This node can't be reduced yet. {n} of {m} checks don't pass.", "This node can't be reduced yet. 1 of {m} checks doesn't pass."],
  X284: "This node's data",
  X285: ["It isn't part of a concept's own structure", 'Every field has a property node', 'No field is a list', 'No value is too long to be a key', 'Every value can be a value node', 'Its nostr facts have a place'],
  X286: ['It is the {role} of {concept}.', 'It is a set of {concept}.', 'It is a property of {concept}.', "It is a {role} that isn't joined to any concept."],
  X287: ['{n} fields have no property node.', '1 field has no property node.'],
  X288: ['{n} fields are lists.', '1 field is a list.'],
  X289: ['{n} values are over 1,978 bytes.', '1 value is over 1,978 bytes.'],
  X290: 'Not checked yet, and not counted above.',
  X291: ['No primary property is joined to it.', 'More than one primary property is joined to it.'],
  X292: ['{n} fields differ.', '1 field differs.', 'It has no section for its own concept.'],
  X293: ['{field}: only in the JSON Schema', '{field}: only in the property tree', '{field}: {type} in the JSON Schema, {type} in the property tree', 'no type', '{type} or {type}'],
  X294: ["{n} of its property nodes don't say which field they stand for.", "1 of its property nodes doesn't say which field it stands for.", 'Its property tree is too large to check.'],
});
/** ADR node-reduction-verdict/0002 Decision 9's table: its X ids. */
const ATOMS_ADR = 'ADR node-reduction-verdict/0002';
Object.assign(T, {
  X295: ["{n} values are empty, or aren't texts.", "1 value is empty, or isn't a text.", '{n} values are the key of this node, of one of its tags, or of a change entry.', '1 value is the key of this node, of one of its tags, or of a change entry.'],
  X296: ['Its Atoms', 'Its Atoms · {n}'],
  X297: 'It has no Atoms yet.',
  X298: ["The JSON rebuilt from its Atoms matches this node's data", 'The rebuilt JSON fits each of its JSON Schemas'],
  X299: ['{field}: only in this node', '{field}: only in its Atoms', '{field}: its Atom holds another value, or none'],
  X300: ["{n} of its Atoms don't say which field they hold.", "1 of its Atoms doesn't say which field it holds."],
});
/** ADR node-reduction-verdict/0002 Amendment 1, point 9. */
Object.assign(T, {
  X301: 'Advanced. This is the node as the graph stores it.',
  X302: '{n} fields share a property node.',
});
/** Its Amendment 2, point 10. */
Object.assign(T, { X303: 'It has no data of its own.' });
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
const R5 = {
  passes: { outcome: 'passes', cause: null, primaryProperties: [uuid(401)] },
  none: { outcome: 'fails', cause: 'none', primaryProperties: [] },
  several: { outcome: 'fails', cause: 'several', primaryProperties: [uuid(401), uuid(402)] },
};
const R6 = {
  passes: { outcome: 'passes', cause: null, blockedBy: null, unreadable: 0, differences: [] },
  differs: (...differences) => ({ outcome: 'fails', cause: 'differs', blockedBy: null, unreadable: 0, differences }),
  noSection: { outcome: 'fails', cause: 'no-section', blockedBy: null, unreadable: 0, differences: [] },
  unreadable: (n) => ({ outcome: 'unchecked', cause: 'unreadable', blockedBy: null, unreadable: n, differences: [] }),
  tooLarge: { outcome: 'unchecked', cause: 'too-large', blockedBy: null, unreadable: 0, differences: [] },
  blocked: (by) => ({ outcome: 'unchecked', cause: 'blocked', blockedBy: by, unreadable: 0, differences: [] }),
};
const diff = (p, only, schemaType, treeType) => ({ path: p, only, schemaType, treeType });
const PASS = { outcome: 'passes', cause: null };
const DATA = {
  structure: { ...PASS, as: 'element', concept: { tapestryKey: uuid(101), name: 'concept 1' } },
  propertyNodes: { ...PASS, fields: [], unreadable: 0 },
  noLists: { ...PASS, fields: [] },
  keyLengths: { ...PASS, fields: [] },
  textValues: { outcome: 'passes', causes: [] },
  nostrFacts: { outcome: 'unchecked', cause: 'not-worked-out' },
};
const GOOD = { tj: R1.passes, usable: R2.passes, own: R3.passes, fits: R4.passes, tree: R5.passes, match: R6.passes };
const entry = (n, rows = {}) => {
  const r = { ...GOOD, ...rows };
  return { tapestryKey: uuid(n), name: `JSON schema ${n}`, concept: conceptOf(n), tapestryJson: r.tj, usable: r.usable, ownSchemas: r.own, nodeFits: r.fits, propertyTree: r.tree, propertyTreeMatch: r.match };
};
const WORD_PASSES = { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1 };
const REDUCIBLE = { outcome: 'passes', notPassing: 0, total: 11 };
const NO_ATOMS = { count: 0, match: null, fits: null };
const answer = (schemas, word = WORD_PASSES, json = 'held', { reducible = REDUCIBLE, data = DATA } = {}) => ({ node: uuid(1000), pov: POV, json, reducible, word, data, schemas, atoms: NO_ATOMS });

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

test('RX1: WORDS and the design words guide hold X270 to X278 and X280 to X303 exactly as the ADRs\' tables give them: a single string as a string, and X271, X272, X275 to X277, X283, X285 to X289, X291 to X296 and X298 to X300 as lists', () => {
  const wrong = [];
  for (const id of NEW_IDS) {
    const want = Array.isArray(T[id]) ? T[id] : [T[id]];
    const inGuide = guideWords(id);
    if (inGuide === null) wrong.push(`the guide has no row ${id} yet`);
    else if (show(inGuide) !== show(want)) wrong.push(`the guide's ${id} is ${show(inGuide)}, want ${show(want)}`);
  }
  const W = words('RX1');
  for (const id of NEW_IDS) if (show(W[id]) !== show(T[id])) wrong.push(`WORDS.${id} is ${show(W[id])}, want ${show(T[id])}`);
  assert(wrong.length === 0, `RX1: ${wrong.join('; ')} (${ADR} and ${VERDICT_ADR} Decision 7, ${ATOMS_ADR} Decision 9, section 5.22 of the guide)`);
});

test('RX2: X269, the placeholder tab\'s sentence, and X279, the placeholder rows\', are retired from WORDS and from the guide; the guide has "### 5.22 Node reduction" and the section list\'s line "5.22 Node reduction | X270 to X278, X280 to X303", and 5.19\'s line no longer names X269; X198 keeps "Node reduction" as its third tab and X104 still gives "Checking…"', () => {
  const W = words('RX2');
  const wrong = [];
  for (const id of ['X269', 'X279']) {
    if (Object.prototype.hasOwnProperty.call(W, id)) wrong.push(`WORDS still holds ${id} (${show(W[id])})`);
    if (guideRows().has(id)) wrong.push(`the guide still has a row ${id}`);
  }
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const lines = md.split(NL);
  if (!lines.some((l) => /^### 5\.22 Node reduction\s*$/.test(l))) wrong.push('the guide has no heading "### 5.22 Node reduction"');
  const groupLine = lines.find((l) => /^\|\s*5\.22 Node reduction\s*\|/.test(l));
  if (!groupLine) wrong.push('the guide\'s section list has no line for 5.22 Node reduction');
  else if (groupLine.split('|')[2].trim() !== 'X270 to X278, X280 to X303') wrong.push(`5.22's line gives ${show(groupLine.split('|')[2].trim())}, want "X270 to X278, X280 to X303"`);
  const familyLine = lines.find((l) => /^\|\s*X\s*\|/.test(l)) || '';
  if (!familyLine.includes('X270 to X278, X280 to X303')) wrong.push(`the family list's line for X names "X270 to X278, X280 to X303"; got ${show(familyLine)}`);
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
  assert(wrong.length === 0, `RX2: ${wrong.join('; ')} (${ADR} Decision 7: "X269 ... is retired before it ships"; ${VERDICT_ADR} Decision 7: X279 "is retired")`);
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

test('RX8: every entry has six rows in order, labelled by X275, each with an id of its own, the same in every entry', () => {
  const entries = [entry(1), entry(2, { tj: R1.missing, usable: R2.blocked, own: R3.blocked, fits: R4.blocked('tapestryJson'), match: R6.blocked('tapestryJson') }), entry(3, { usable: R2.noCompile, own: R3.fails, fits: R4.blocked('usable'), match: R6.blocked('usable') })];
  const M = reduction('RX8');
  const out = M.rowsOf(answer(entries, { outcome: 'unchecked', cause: 'schemas', failing: 0, unchecked: 2, total: 3 }), words('RX8'));
  assert(out && Array.isArray(out.schemas) && out.schemas.length === 3, `RX8: one entry for each JSON Schema node; got ${show(out).slice(0, 300)}`);
  out.schemas.forEach((e, i) => {
    const where = `RX8 (entry ${i + 1})`;
    assert(Array.isArray(e.rows) && e.rows.length === 6, `${where}: six rows (story AC4); got ${show(e.rows && e.rows.length)}`);
    assert(show(e.rows.map((r) => r.label)) === show(T.X275), `${where}: the rows in AC4's order, labelled X275; got ${show(e.rows.map((r) => r.label))}`);
    const ids = e.rows.map((r) => r.id);
    assert(ids.every((id) => typeof id === 'string' && id !== '') && new Set(ids).size === 6, `${where}: each row has an id of its own (${ADR} Decision 6); got ${show(ids)}`);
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

// ── RX11-RX16: the answer, the word's data and the property tree rows (story node-reduction-verdict #1) ───────────

const only = (rows, what) => rows.find((r) => r && r.label === what);
/** What a row's "Show details" lists, each line as text: rowsOf gives them as `details` (Amendment 1); none is []. */
const detailsOf = (row) => ((row && row.details) || []).map(lineText);
/** rowsOf of an answer whose data rows are `data` over the passing ones: the six rows. */
function dataRows(where, data) {
  const out = reduction(where).rowsOf(answer([entry(1)], WORD_PASSES, 'held', { data: { ...DATA, ...data } }), words(where));
  assert(out && Array.isArray(out.data), `${where}: rowsOf gives data, the rows of "${T.X284}" (${VERDICT_ADR} Decision 6); got ${show(out && Object.keys(out))}`);
  return out.data;
}
const FAIL = (cause, fields, extra = {}) => ({ outcome: 'fails', cause, fields, ...extra });
const STOPPED = { outcome: 'unchecked', cause: 'blocked', fields: [] };

test('RX11 [verdict AC1]: rowsOf\'s verdict is the answer at the top, read from `reducible`: X283\'s first string with "passes"; its second with n and m, with "fails" or "unchecked" as the outcome says; its third when one check doesn\'t pass', () => {
  const M = reduction('RX11');
  const W = words('RX11');
  for (const [reducible, line] of [
    [{ outcome: 'passes', notPassing: 0, total: 17 }, T.X283[0]],
    [{ outcome: 'fails', notPassing: 5, total: 17 }, fill(T.X283[1], { n: 5, m: 17 })],
    [{ outcome: 'unchecked', notPassing: 2, total: 11 }, fill(T.X283[1], { n: 2, m: 11 })],
    [{ outcome: 'fails', notPassing: 1, total: 23 }, fill(T.X283[2], { m: 23 })],
    [{ outcome: 'unchecked', notPassing: 1, total: 5 }, fill(T.X283[2], { m: 5 })],
  ]) {
    const v = M.rowsOf(answer([entry(1)], WORD_PASSES, 'held', { reducible }), W).verdict;
    assert(v && v.mark === reducible.outcome && lineText(v.line) === line, `RX11 (${show(reducible)}): verdict is { mark: "${reducible.outcome}", line: "${line}" } (${VERDICT_ADR} Decisions 2, 6 and 7); got ${show(v)}`);
  }
});

test('RX12 [verdict AC2]: rowsOf\'s data is six rows in order, labelled X285, each with an id of its own; a pass has no line; structure reads X286, with the part\'s word (B31) and its concept, "a set of" and "a property of" in their own words, and a part no concept holds with X286\'s fourth string and its kind; the next three read X287, X288 and X289 with how many, and one in its own words; the nostr facts row always reads X290, could not be checked', () => {
  const pass = dataRows('RX12', {});
  assert(show(pass.map((r) => r.label)) === show(T.X285), `RX12: six rows in AC2's order, "Every value can be a value node" the fifth (${ATOMS_ADR} Decision 9), labelled X285; got ${show(pass.map((r) => r.label))}`);
  const ids = pass.map((r) => r.id);
  assert(ids.every((id) => typeof id === 'string' && id !== '') && new Set(ids).size === 6, `RX12: each row has an id of its own; got ${show(ids)}`);
  pass.slice(0, 5).forEach((r, i) => rowIs(`RX12 (row ${i + 1} passes)`, r, { mark: 'passes', label: T.X285[i], line: null }));
  rowIs('RX12 (nostr facts)', pass[5], { mark: 'unchecked', label: T.X285[5], line: T.X290 });
  const concept = { tapestryKey: uuid(9), name: 'dog' };
  const roles = {
    conceptHeader: 'concept header', superset: 'superset', jsonSchema: 'JSON Schema', primaryProperty: 'primary property', properties: 'set of properties',
    propertyTreeGraph: 'property tree graph', conceptGraph: 'concept graph', coreNodesGraph: 'core nodes graph',
  };
  const lines = { ...Object.fromEntries(Object.entries(roles).map(([as, role]) => [as, fill(T.X286[0], { role, concept: 'dog' })])), set: fill(T.X286[1], { concept: 'dog' }), property: fill(T.X286[2], { concept: 'dog' }) };
  for (const [as, line] of Object.entries(lines)) {
    rowIs(`RX12 (structure, ${as})`, dataRows('RX12', { structure: { outcome: 'fails', cause: 'part', as, concept } })[0], { mark: 'fails', label: T.X285[0], line });
  }
  for (const [as, role] of [['superset', 'superset'], ['set', 'set'], ['property', 'property'], ['jsonSchema', 'JSON Schema']]) {
    rowIs(`RX12 (structure, a ${role} no concept holds)`, dataRows('RX12', { structure: { outcome: 'fails', cause: 'part', as, concept: null } })[0], { mark: 'fails', label: T.X285[0], line: fill(T.X286[3], { role }) });
  }
  for (const [i, member, cause, tmpl] of [[1, 'propertyNodes', 'no-node', T.X287], [2, 'noLists', 'lists', T.X288], [3, 'keyLengths', 'too-long', T.X289]]) {
    const extra = member === 'propertyNodes' ? { unreadable: 0 } : {};
    rowIs(`RX12 (${member}, three)`, dataRows('RX12', { [member]: FAIL(cause, ['dog.a', 'dog.b', 'dog.c.d'], extra) })[i], { mark: 'fails', label: T.X285[i], line: fill(tmpl[0], { n: 3 }) });
    rowIs(`RX12 (${member}, one)`, dataRows('RX12', { [member]: FAIL(cause, ['dog.a'], extra) })[i], { mark: 'fails', label: T.X285[i], line: tmpl[1] });
  }
});

test('RX13 [verdict AC2]: a data row the first row stops could not be checked, with X278 naming the first row (X270); property nodes that can\'t say which field they stand for give X294, with how many, and one in its own words; a property tree too large to check gives its third string', () => {
  const line = fill(T.X278, { row: T.X270 });
  const rows = dataRows('RX13', { propertyNodes: { ...STOPPED, unreadable: 0 }, noLists: STOPPED, keyLengths: STOPPED, textValues: { outcome: 'unchecked', causes: [{ cause: 'blocked', fields: [] }] } });
  for (const i of [1, 2, 3, 4]) rowIs(`RX13 (row ${i + 1} blocked)`, rows[i], { mark: 'unchecked', label: T.X285[i], line });
  for (const [n, want] of [[2, fill(T.X294[0], { n: 2 })], [1, T.X294[1]]]) {
    const row = dataRows('RX13', { propertyNodes: { outcome: 'unchecked', cause: 'unreadable', fields: [], unreadable: n } })[1];
    rowIs(`RX13 (unreadable, ${n})`, row, { mark: 'unchecked', label: T.X285[1], line: want });
  }
  rowIs('RX13 (too large)', dataRows('RX13', { propertyNodes: { outcome: 'unchecked', cause: 'too-large', fields: [], unreadable: 0 } })[1], { mark: 'unchecked', label: T.X285[1], line: T.X294[2] });
});

test('RX14 [verdict AC3]: row 5, "It has a property tree": passes with no line; none and several fail with X291\'s first and second strings', () => {
  for (const [tree, mark, line] of [[R5.passes, 'passes', null], [R5.none, 'fails', T.X291[0]], [R5.several, 'fails', T.X291[1]]]) {
    const rows = rowsOfEntry('RX14', entry(1, { tree, ...(tree === R5.passes ? {} : { match: R6.blocked('propertyTree') }) }));
    rowIs(`RX14 (row 5, ${tree.cause || 'passes'})`, rows[4], { mark, label: T.X275[4], line });
  }
});

test('RX15 [verdict AC4]: row 6, "Its property tree and it match": passes with no line; fails with X292: how many fields differ, one in its own words, or no section; could not be checked with X278 naming row 1, row 2 or row 5 (X275), or with X294', () => {
  const two = R6.differs(diff('dog.a', 'schema', 'string', null), diff('dog.b', 'tree', null, 'string'));
  const cases = [
    [R6.passes, 'passes', null],
    [two, 'fails', fill(T.X292[0], { n: 2 })],
    [R6.differs(two.differences[0]), 'fails', T.X292[1]],
    [R6.noSection, 'fails', T.X292[2]],
    [R6.blocked('tapestryJson'), 'unchecked', fill(T.X278, { row: T.X275[0] })],
    [R6.blocked('usable'), 'unchecked', fill(T.X278, { row: T.X275[1] })],
    [R6.blocked('propertyTree'), 'unchecked', fill(T.X278, { row: T.X275[4] })],
    [R6.unreadable(3), 'unchecked', fill(T.X294[0], { n: 3 })],
    [R6.unreadable(1), 'unchecked', T.X294[1]],
    [R6.tooLarge, 'unchecked', T.X294[2]],
  ];
  for (const [match, mark, line] of cases) rowIs(`RX15 (row 6, ${match.cause || 'passes'}${match.blockedBy ? ` by ${match.blockedBy}` : ''})`, rowsOfEntry('RX15', entry(1, { match }))[5], { mark, label: T.X275[5], line });
});

test('RX16 [verdict AC2, AC4, AC5]: `details` is what "Show details" lists: each field a data row names, in the answer\'s order and in mono; each difference in X293\'s words with both types, "no type" for none and "or" between several, its field in mono; a row that names nothing has none', () => {
  const fields = ['dog.b', 'dog.a.c'];
  const rows = dataRows('RX16', { propertyNodes: FAIL('no-node', fields, { unreadable: 0 }), noLists: FAIL('lists', fields), keyLengths: FAIL('too-long', fields) });
  const mono = (line, s) => Array.isArray(line) && line.some((p) => p && p.text === s && p.mono === true);
  for (const label of T.X285.slice(1, 4)) {
    const row = only(rows, label);
    assert(row && show(detailsOf(row)) === show(fields), `RX16: "${label}" lists its fields, ${show(fields)} (${VERDICT_ADR} Decision 6); got ${show(row && row.details)}`);
    assert(row.details.every((l, i) => mono(l, fields[i])), `RX16: "${label}": each field in mono; got ${show(row.details)}`);
  }
  assert(rows.length === 6 && detailsOf(rows[0]).length === 0 && detailsOf(rows[5]).length === 0, 'RX16: structure and the nostr facts row list nothing');
  const match = R6.differs(diff('dog.a', 'schema', 'string', null), diff('dog.b', 'tree', null, 'object'), diff('dog.c', null, 'number', 'string'), diff('dog.d', null, ['string', 'null'], null));
  const row6 = rowsOfEntry('RX16', entry(1, { match }))[5];
  const both = (field, x, y) => T.X293[2].replace('{field}', field).replace('{type}', x).replace('{type}', y);
  const want = [fill(T.X293[0], { field: 'dog.a' }), fill(T.X293[1], { field: 'dog.b' }), both('dog.c', 'number', 'string'), both('dog.d', 'string or null', T.X293[3])];
  assert(show(detailsOf(row6)) === show(want), `RX16: row 6 lists each difference, ${show(want)} (${VERDICT_ADR} Decision 7, X293); got ${show(detailsOf(row6))}`);
  assert(row6.details.every((l, i) => mono(l, match.differences[i].path)), `RX16: each difference's field in mono; got ${show(row6.details)}`);
  for (const r of rowsOfEntry('RX16', entry(1))) assert(detailsOf(r).length === 0, `RX16: a row that passes lists nothing; "${r.label}" lists ${show(r.details)}`);
});

test('RX17 [Atoms AC8]: the fifth data row, "Every value can be a value node": passes with no line; not-text gives X295\'s first string with how many, and its second for one; taken-key its third and fourth; with both causes, both sentences, not-text first; "Show details" lists each field in the answer\'s order, in mono', () => {
  const row = (causes) => dataRows('RX17', { textValues: { outcome: causes.length ? 'fails' : 'passes', causes } })[4];
  const text = (fields) => ({ cause: 'not-text', fields });
  const taken = (fields) => ({ cause: 'taken-key', fields });
  rowIs('RX17 (passes)', row([]), { mark: 'passes', label: T.X285[4], line: null });
  for (const [causes, line] of [
    [[text(['dog.a', 'dog.b.c'])], fill(T.X295[0], { n: 2 })], [[text(['dog.a'])], T.X295[1]],
    [[taken(['dog.a', 'dog.b', 'dog.c'])], fill(T.X295[2], { n: 3 })], [[taken(['dog.a'])], T.X295[3]],
  ]) {
    const r = row(causes);
    rowIs(`RX17 (${causes[0].cause}, ${causes[0].fields.length})`, r, { mark: 'fails', label: T.X285[4], line });
    assert(show(detailsOf(r)) === show(causes[0].fields) && r.details.every((l) => Array.isArray(l) && l.length === 1 && l[0].mono === true), `RX17: its fields under "Show details", in mono; got ${show(r.details)}`);
  }
  const both = row([text(['dog.z']), taken(['dog.a', 'dog.b'])]);
  const said = String(lineText(both.line)).replace(/\s+/g, ' ');
  const want = [T.X295[1], fill(T.X295[2], { n: 2 })];
  assert(both.mark === 'fails' && said.trim() === want.join(' '), `RX17 (both causes): "${want.join(' ')}" (${ATOMS_ADR} Decision 9, X295); got ${show(said)}`);
  assert(show(detailsOf(both)) === show(['dog.z', 'dog.a', 'dog.b']), `RX17 (both causes): the fields of the first cause, then the second's; got ${show(detailsOf(both))}`);
});

// ── review round 1 (ADR node-reduction-verdict/0002 Amendment 1) ──

test('RX19 [Atoms AC8]: "Every value can be a value node" fails with X303, and no field under "Show details", for a node with no data of its own', () => {
  const row = dataRows('RX19', { textValues: { outcome: 'fails', causes: [{ cause: 'no-data', fields: [] }] } })[4];
  rowIs('RX19', row, { mark: 'fails', label: T.X285[4], line: T.X303 });
  assert(show(row.details) === '[]', `RX19: no details; got ${show(row.details)}`);
});

test('RX18 [Atoms AC8]: "Every field has a property node" fails with X302 when fields share one: how many, and each under "Show details" in mono', () => {
  const fields = ['pet.name', 'rabbitBreed.name'];
  const row = dataRows('RX18', { propertyNodes: { outcome: 'fails', cause: 'shared', fields, unreadable: 0 } })[1];
  rowIs('RX18', row, { mark: 'fails', label: T.X285[1], line: fill(T.X302, { n: 2 }) });
  assert(show(detailsOf(row)) === show(fields) && row.details.every((l) => l.length === 1 && l[0].mono === true), `RX18: its fields, in mono; got ${show(row.details)}`);
});

test('RX19 [Atoms AC5]: for a word with Atoms and no JSON Schema, "The rebuilt JSON fits each of its JSON Schemas" reads X274, not a count of none', () => {
  const M = reduction('RX19');
  const atoms = { count: 3, match: { outcome: 'passes', cause: null, unplaced: 0, differences: [] }, fits: { outcome: 'unchecked', cause: 'no-schemas', failing: 0, unchecked: 0, total: 0, checks: [] } };
  const out = M.rowsOf({ ...answer([]), atoms }, words('RX19'));
  const row = out.atoms && out.atoms.rows[1];
  rowIs('RX19', row, { mark: 'unchecked', label: T.X298[1], line: T.X274 });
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
  console.log(`${NL}node-reduction #1 and node-reduction-verdict #1: Node reduction lib tests${NL}`);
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
