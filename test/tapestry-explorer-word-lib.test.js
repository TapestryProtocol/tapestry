'use strict';
/**
 * tapestry-explorer-read #5: one word's page. The pure module that turns a check into a mark, reasons and lines
 * (src/lib/explorerWord.js), the words it adds to src/lib/explorerWords.js, and the word's address.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md
 *
 * Stack-free. The modules load under node. Every expected string comes from
 * product-team/guides/tapestry-explorer-design-words.md, read and parsed at run time as test/tapestry-explorer-lib.test.js
 * reads it, and FILLS' two new values come from the story's own criteria, read the same way. The answers of graph
 * check-node that the functions take are built by hand in the shapes the plan fixes ("graph check-node"), copying the
 * shapes of the story's check figures: dog's concept header against the old JSON Schema of the concept word, the record
 * with no section relationship, a word never built, a word whose build is gone, RS7's two forms and Rover's word
 * types. No figure from a live graph is pinned. explorerRoutes.jsx is read as source with the root "typescript"
 * dependency; test/tapestry-explorer-word.test.js mounts the page.
 *
 *   WA1   explorerAddress: NODE_PATH is /explorer/node (ADR Decision 6)
 *   WA2   nodePath(key, from): /explorer/node/{key}, then ?from={from} for a nonempty string, read back to both
 *   WA3   explorerRoutes.jsx holds node/:key with the WordPage it imports, among the Explorer's own routes
 *   WL1   explorerWord.js is plain CommonJS; markOf(check): the three marks from outcome, null for anything else
 *   WL2   D59's rules 1 and 3: cause schema gives RS11, cause unreadable-json RS10
 *   WL3   D59's rule 2: cause no-json gives RS4 with no build date and RS5 with dateText's date, as built gone and
 *         never built show them
 *   WL4   D59's order: rule 1 before rule 2, a cause before the outcome and its findings, RS1 for a pass
 *   WL5   RS2 and RS3, with mono: the record's missing section, graphContext as a section, a field in a section
 *   WL6   RS6's two forms: dog's concept header twice, the record's word types, a value, an empty list, an enum with
 *         oneOfText, an enum against a list as JSON; a list as JSON in mono (review round 1, Blocking 1)
 *   WL7   RS7: the first form with kindText, item findings folded before or after, the second form when the
 *         constant's concept passes, and the first when it fails, could not be checked or is no concept of the word
 *   WL8   "if" never shows; a fails left with no reason gives RS8
 *   WL9   RS8 with details: additionalProperties (cameFrom), type, a contains RS7 cannot fill, items folded
 *   WL10  lineOf and linesOf: RL6 once under the last; RL1, RL4, RL5; none for RS1
 *   WL11  sentenceOf: bold from the template, each mono slot a part of its own, every other fill plain
 *   WL12  titleFail: the first failing row of the concept seen from, its first reason and line; null otherwise
 *   WL13  kindLine: K5 for one concept, K6 with the count, null for none
 *   WL14  seenFrom: from when it names a concept, else the first, else null
 *   WL15  typesNote: Rover's two names, one name, none, each once in stored order, a word type that is no text
 *   WL25  the sentences of a word whose prepared copy is missing (ADR tapestry-explorer-finish/0006)
 *   WL16  valueText
 *   WL17  listText and joinNames
 *   WL18  kindText and dateText
 *   WL19  oneOfText up to five values and past five (X82), and RS6 for an enum of 47 (Decision 9, case 2)
 *   WL20  WORDS holds each id of Decision 8 equal to its row, a row of several strings as a list; RS9, RL2, RL3 out
 *   WL21  FILLS gains thisWord and wordConcepts, the fills of the story's X85 and X43
 *   WL22  wordOutcome: the page read's outcomes, as pageOutcome reads them: not-found only for a 404 unknown-node or a
 *         400 invalid-input naming node; a 404 with no code or another code, or a 400 naming another input, reads failed
 *         (review round 1, Non-blocking 1)
 *   WL23  orderChecks: each row's check by its JSON Schema node's tapestryKey and its concept's, null for a row with
 *         none; one JSON Schema node under two concepts gives each row its own concept's check (review round 1,
 *         Non-blocking 2)
 *   WL24  a value slot holding a list or an object is in mono, as JSON: RS6's {what it holds} and {value}; a text, a
 *         number, true, false or null stays plain; sentenceOf renders each such slot in mono (review round 1, Blocking 1)
 *
 * The words gap ADR 0005 Decision 5 names, RS6's {value} for a fixed list, has no row: the plan fixes its joiners
 * "one of " and " or " (ONE_OF and OR below), and the book's close sends them back to the product team.
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. WA1 and WA2 fail because src/lib/explorerAddress.js exports no
 * NODE_PATH and no nodePath() (ADR Decision 6). WA3 fails because explorerRoutes.jsx imports no ./WordPage and holds no
 * route node/:key (Decision 6, "The route"). WL1 to WL19, WL22 and WL23 fail because src/lib/explorerWord.js does not
 * exist yet (Decision 5). WL20 fails because WORDS holds none of Decision 8's ids. WL21 fails because FILLS holds no
 * thisWord and no wordConcepts (Decision 8). Each message names what is missing, with the ADR decision and the plan's
 * section. No test here is a guard that passes now.
 *
 * EXPECTED NOW (review round 1, on the built module): WL6 and WL24 fail because reasonsOf marks only path and name as
 * mono, so a list or an object as JSON reads in body text (Blocking 1; ADR Decision 5, "a list or an object as JSON in
 * mono"). WL22 fails because wordOutcome reads every 404 and every 400 as not-found (Non-blocking 1). WL23 fails
 * because orderChecks matches a row by its JSON Schema node alone, so both rows of a shared node take the first
 * concept's check (Non-blocking 2). Every other test passes.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const STORY_MD = path.join(ROOT, 'engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md');
const ROUTES = path.join(ROOT, 'ui/src/pages/explorer/explorerRoutes.jsx');
const ADR = 'ADR tapestry-explorer-read/0005';
const PLAN_WORD = 'the test plan, "The pure module src/lib/explorerWord.js"';
const PLAN_RULES = 'the test plan, "The reason rules"';
const PLAN_WORDS = 'the test plan, "The words"';
const PLAN_ADDRESS = 'the test plan, "The address"';
const NL = String.fromCharCode(10);
// The curly quotes the words file writes around a value, as in RS6's real sentences. WL16 holds them to the file.
const LQ = String.fromCharCode(0x201C);
const RQ = String.fromCharCode(0x201D);
const Q = (s) => `${LQ}${s}${RQ}`;
// The words gap (ADR Decision 5, "{value} for an enum"): the plan's joiners for RS6's fixed list.
const ONE_OF = 'one of ';
const OR = ' or ';
const WT = 'word.wordTypes';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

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

// ── the modules under test, loaded lazily so a missing file, export or id fails inside its test ────────────────────

function load(id, name, why) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${why})`);
  delete require.cache[require.resolve(file)];
  return require(file);
}
/** src/lib/explorerWord.js, with each named function. */
function wordLib(id, ...fns) {
  const M = load(id, 'explorerWord', `${ADR} Decision 5 and Implementation notes, Page: "src/lib/explorerWord.js: new"; ${PLAN_WORD}`);
  const missing = fns.filter((f) => typeof M[f] !== 'function');
  assert(missing.length === 0, `${id}: src/lib/explorerWord.js does not export ${missing.map((f) => `${f}()`).join(', ')} yet (${ADR} Decision 5; ${PLAN_WORD})`);
  return M;
}
/** src/lib/explorerWords.js, its WORDS holding each named id. */
function wordsLib(id, ...ids) {
  const M = load(id, 'explorerWords', `${ADR} Decision 8`);
  assert(M.WORDS && typeof M.WORDS === 'object', `${id}: src/lib/explorerWords.js exports WORDS`);
  const missing = ids.filter((k) => !(k in M.WORDS));
  assert(missing.length === 0, `${id}: WORDS in src/lib/explorerWords.js has no ${missing.join(', ')} yet (${ADR} Decision 8; ${PLAN_WORDS})`);
  return M;
}
/** src/lib/explorerAddress.js, with each wanted export; a name ending in "()" is a function. */
function addressLib(id, ...wanted) {
  const M = load(id, 'explorerAddress', `${ADR} Decision 6`);
  const missing = wanted.filter((w) => (w.endsWith('()') ? typeof M[w.slice(0, -2)] !== 'function' : M[w] === undefined));
  assert(missing.length === 0, `${id}: src/lib/explorerAddress.js does not export ${missing.join(', ')} yet (${ADR} Decision 6, "The word's address"; ${PLAN_ADDRESS})`);
  return M;
}

// ── the words file, parsed at run time (as test/tapestry-explorer-lib.test.js parses it) ────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  assert(fs.existsSync(WORDS_MD), `${path.relative(ROOT, WORDS_MD)} is missing; every expected string comes from it`);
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
const quoted = (text) => (String(text).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function rowOf(id) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  return r;
}
function cell(id, column) {
  const r = rowOf(id);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  return r.cells[column];
}
/** The quoted strings of one id's row, in one named column. */
function words(id, column = 'Exact text') {
  const q = quoted(cell(id, column));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
const fillLocal = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), String(template));
const plain = (s) => String(s).split('**').join('');
/** The value a sample puts in a template's one slot: the template's text before and after the slot must frame it. */
function slotValue(template, slot, sample, where) {
  const [pre, post, extra] = String(template).split(`{${slot}}`);
  assert(post !== undefined && extra === undefined, `${where}: the template ${show(template)} holds {${slot}} once; the words file changed`);
  assert(sample.startsWith(pre) && sample.endsWith(post) && sample.length >= pre.length + post.length,
    `${where}: ${show(sample)} is not ${show(template)} with {${slot}} filled; the words file changed`);
  return sample.slice(pre.length, sample.length - post.length);
}

/** The strings the words file gives for this story's sentences, each from its row. */
const RS = {
  sentence: (id) => words(id, 'Sentence'),
  samples: (id) => quoted(cell(id, 'Fill slots and source')),
};
/** RS5's sample date, "16 Nov 2026" (the row's fill column). */
function dateSample() {
  const q = RS.samples('RS5');
  assert(q.length === 1, `the words file's RS5 gives one sample date in its fill column; it gives ${show(q)}`);
  return q[0];
}
/** RS6's two real sentences, both of the second form. */
function rs6Samples() {
  const q = RS.samples('RS6');
  assert(q.length === 2, `the words file's RS6 gives two real sentences; it gives ${show(q)}`);
  return q;
}
/** RS7's two real sentences, the first form then the second. */
function rs7Samples() {
  const q = RS.samples('RS7');
  assert(q.length === 2, `the words file's RS7 gives two real sentences; it gives ${show(q)}`);
  return q;
}
/** X137's Rover sample, "word and goldenRetriever", from its fill column ("inferred: Rover: ..."). */
function roverNames() {
  const m = /Rover: (.+)$/.exec(cell('X137', 'Fill slots'));
  assert(m, `the words file's X137 names Rover's word types after "Rover: " in its fill column; it reads ${show(cell('X137', 'Fill slots'))}`);
  return m[1].trim();
}

// ── parts ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Parts with empty ones dropped and neighbours of the same weight and face joined, each as { text, bold, mono }. */
function norm(parts) {
  if (!Array.isArray(parts)) return [{ text: `not a list of parts: ${show(parts)}`, bold: null, mono: null }];
  const out = [];
  for (const p of parts) {
    if (!p || typeof p.text !== 'string') return [{ text: `not a part: ${show(p)}`, bold: null, mono: null }];
    if (!p.text) continue;
    const bold = p.bold === true;
    const mono = p.mono === true;
    const last = out[out.length - 1];
    if (last && last.bold === bold && last.mono === mono) last.text += p.text;
    else out.push({ text: p.text, bold, mono });
  }
  return out;
}
/** A template's parts as the plan gives them: its ** marks bold, each slot in `mono` a mono part, every other fill plain. */
function partsOf(template, fills, mono = []) {
  const out = [];
  String(template).split('**').forEach((seg, i) => {
    const bold = i % 2 === 1;
    for (const piece of seg.split(/(\{[^{}]+\})/)) {
      const m = /^\{([^{}]+)\}$/.exec(piece);
      if (!m) out.push({ text: piece, bold, mono: false });
      else out.push({ text: String(fills[m[1]]), bold, mono: mono.includes(m[1]) });
    }
  });
  return norm(out);
}
/** A sentence with bold marks, as parts with no mono. */
const marked = (s) => norm(String(s).split('**').map((text, i) => ({ text, bold: i % 2 === 1, mono: false })));
const textOf = (parts) => norm(parts).map((p) => p.text).join('');
/** The words of a list, joined as the plan joins them: ", " and " and " before the last. */
const joined = (list) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);

// ── the answers of graph check-node, built by hand in the plan's shapes ───────────────────────────────────────────

const key = (n) => `5e1f0d00-0000-4000-8000-${String(n).padStart(12, '0')}`;
const concept = (n, name, k) => ({ tapestryKey: key(n), name, key: k });
const schemaNode = (n, name) => ({ tapestryKey: key(n), name });
/** The concepts, each { tapestryKey, name, key } as a check names its concept. */
const C = {
  irishSetter: concept(1, 'irish setter', 'irishSetter'),
  dog: concept(2, 'dog', 'dog'),
  animal: concept(3, 'animal', 'animal'),
  word: concept(4, 'word', 'word'),
  conceptHeader: concept(5, 'concept header', 'conceptHeader'),
  relationship: concept(6, 'relationship', 'relationship'),
  graph: concept(7, 'graph', 'graph'),
  tapestry: concept(8, 'tapestry', 'tapestry'),
  validationTool: concept(9, 'validation tool', 'validationTool'),
};
/** One JSON Schema node of each, { tapestryKey, name }. */
const S = {
  irishSetter: schemaNode(101, 'JSON schema for the concept of irish setters'),
  dog: schemaNode(102, 'JSON schema for the concept of dogs'),
  animal: schemaNode(103, 'JSON schema for the concept of animals'),
  word: schemaNode(104, 'JSON schema for the concept of words'),
  conceptHeader: schemaNode(105, 'JSON schema for the concept of concept headers'),
  relationship: schemaNode(106, 'JSON schema for the concept of relationships'),
  graph: schemaNode(107, 'JSON schema for the concept of graphs'),
  tapestry: schemaNode(108, 'JSON schema for the concept of tapestries'),
  validationTool: schemaNode(109, 'JSON schema for the concept of validation tools'),
  tapestry2: schemaNode(110, 'second JSON schema for the concept of tapestries'),
};
/** One check, { schema, concept, outcome, cause, problem, findings } (the plan, "graph check-node"). */
const check = (c, s, outcome, cause = null, findings = [], problem = null) => ({ schema: s, concept: c, outcome, cause, problem, findings });
/** The whole answer, { node, pov, built, builtAt, json, checks }. */
const answerOf = (checks, { built = true, builtAt = '2026-12-11T09:08:00.000Z', json = 'held' } = {}) => ({ node: key(900), pov: 'everyone', built, builtAt, json, checks });
/** A row of list-validation-nodes, { tapestryKey, name, concept }. */
const vnRow = (s, c) => ({ tapestryKey: s.tapestryKey, name: s.name, concept: c.tapestryKey });

/** Findings, { keyword, path, schemaPath, params, words } with holds for const, enum and contains and wants for contains. */
const F = {
  required: (at, name, schemaPath) => ({ keyword: 'required', path: at, schemaPath, params: { missingProperty: name }, words: `\`${at ? `${at}.${name}` : name}\` is required` }),
  constOf: (at, allowedValue, holds, schemaPath) => ({ keyword: 'const', path: at, schemaPath, params: { allowedValue }, words: `\`${at}\` must be equal to constant`, holds }),
  enumOf: (at, allowedValues, holds, schemaPath) => ({ keyword: 'enum', path: at, schemaPath, params: { allowedValues }, words: `\`${at}\` must be one of the allowed values`, holds }),
  ifOf: (n) => ({ keyword: 'if', path: '', schemaPath: `#/allOf/${n}/if`, params: { failingKeyword: 'then' }, words: 'the element\'s JSON must match "then" schema' }),
  contains: (at, wants, holds, schemaPath) => ({ keyword: 'contains', path: at, schemaPath, params: { minContains: 1 }, words: `\`${at}\` must contain at least 1 valid item(s)`, holds, wants }),
  /** A finding on one item under a contains: its schema path starts with the contains finding's and a slash. */
  item: (at, i, allowedValue, holds, containsPath) => ({ keyword: 'const', path: `${at}.${i}`, schemaPath: `${containsPath}/const`, params: { allowedValue }, words: `\`${at}.${i}\` must be equal to constant`, holds }),
  additional: (at, name) => ({ keyword: 'additionalProperties', path: at, schemaPath: '#/additionalProperties', params: { additionalProperty: name }, words: `\`${at ? `${at}.${name}` : name}\` isn't a field the schema takes` }),
  type: (at, type, schemaPath) => ({ keyword: 'type', path: at, schemaPath, params: { type }, words: `\`${at}\` must be a whole number` }),
};
const WT_CONTAINS = '#/properties/word/properties/wordTypes/contains';
const thenConst = (n) => `#/allOf/${n}/then/properties/word/properties/wordTypes/const`;

/** A reason as the plan fixes it: { id, form, fills, mono, details }. */
const R = (id, fills = {}, { form = 0, mono = [], details = null } = {}) => ({ id, form, fills, mono, details });

/**
 * The concept header of dog (the story's check figure): an element of concept header and of word. It passes concept
 * header's JSON Schema and fails word's old one twice, each on const word.wordTypes, each holding the list.
 */
function dogHeader() {
  const holds = ['word', 'conceptHeader'];
  const header = check(C.conceptHeader, S.conceptHeader, 'passes');
  const word = check(C.word, S.word, 'fails', null, [
    F.constOf(WT, 'conceptHeader', holds, thenConst(1)), F.ifOf(1),
    F.constOf(WT, 'word', holds, thenConst(3)), F.ifOf(3),
  ]);
  return {
    holds, header, word,
    answer: answerOf([header, word]),
    concepts: [C.conceptHeader, C.word],
    rows: [vnRow(S.conceptHeader, C.conceptHeader), vnRow(S.word, C.word)],
  };
}
/** The record: an element of relationship and word, with no section relationship and one word type. */
function record() {
  const relationship = check(C.relationship, S.relationship, 'fails', null, [F.required('', 'relationship', '#/required')]);
  const word = check(C.word, S.word, 'fails', null, [F.constOf(WT, 'word', ['word'], thenConst(1)), F.ifOf(1)]);
  return { relationship, word, answer: answerOf([relationship, word]) };
}
/** Built gone (tapestry protocol's shape): graph, tapestry and word, a build date, no Tapestry JSON in the store. */
function builtGone(builtAt = '2026-11-16T09:08:00.000Z') {
  const checks = [C.graph, C.tapestry, C.word].map((c) => check(c, S[c.key], 'fails', 'no-json'));
  return {
    checks,
    answer: answerOf(checks, { built: true, builtAt, json: 'missing' }),
    rows: [vnRow(S.graph, C.graph), vnRow(S.tapestry, C.tapestry), vnRow(S.word, C.word)],
  };
}
/** RS7's second form (the words file's sample): graph asks for "tapestry" among the word types, which hold "word". */
function rs7Second(tapestryChecks) {
  const holds = ['word'];
  const graph = check(C.graph, S.graph, 'fails', null, [
    F.item(WT, 0, 'tapestry', 'word', WT_CONTAINS),
    F.contains(WT, 'tapestry', holds, WT_CONTAINS),
  ]);
  const word = check(C.word, S.word, 'passes');
  const tapestry = tapestryChecks === undefined ? [check(C.tapestry, S.tapestry, 'passes')] : tapestryChecks;
  return { graph, answer: answerOf([graph, ...tapestry, word]) };
}

// ── WA: the address ────────────────────────────────────────────────────────────────────────────────────────────────

test('WA1: explorerAddress exports NODE_PATH, the word page\'s base address /explorer/node', () => {
  const A = addressLib('WA1', 'NODE_PATH');
  assert(A.NODE_PATH === '/explorer/node', `WA1: NODE_PATH is ${show(A.NODE_PATH)}, want "/explorer/node" (${ADR} Decision 6; ${PLAN_ADDRESS})`);
});

test('WA2: nodePath(key, from) is /explorer/node/{key}, with ?from={from} when from is a nonempty string, so the address carries the word and the concept it is seen from and reads back to both', () => {
  const A = addressLib('WA2', 'nodePath()');
  const word = key(9);
  const from = C.dog.tapestryKey;
  const base = `/explorer/node/${word}`;
  const cases = [
    [[word], base],
    [[word, undefined], base],
    [[word, null], base],
    [[word, ''], base],
    [[word, from], `${base}?from=${from}`],
  ];
  const wrong = [];
  for (const [args, want] of cases) {
    let got;
    try { got = A.nodePath(...args); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`nodePath(${args.map(show).join(', ')}) is ${show(got)}, want ${show(want)}`);
  }
  // Opening the address again shows the same word seen from the same concept (B24).
  let at = null;
  try { at = new URL(A.nodePath(word, from), 'http://explorer.example.test'); } catch (err) { wrong.push(`nodePath(word, from) gives no address a URL reads: ${err.message}`); }
  if (at) {
    if (at.pathname.split('/').pop() !== word) wrong.push(`the address ${show(at.pathname)} does not end with the word's key`);
    if (at.searchParams.get('from') !== from) wrong.push(`the address's from reads ${show(at.searchParams.get('from'))}, want ${show(from)}`);
  }
  assert(wrong.length === 0, `WA2: ${wrong.join('; ')} (${ADR} Decision 6: "/explorer/node/{key}, then ?from={conceptKey} when a concept is named"; ${PLAN_ADDRESS})`);
});

test('WA3: explorerRoutes.jsx imports WordPage from ./WordPage and holds the route node/:key with <WordPage /> among the Explorer\'s own routes', () => {
  assert(fs.existsSync(ROUTES), `WA3: ui/src/pages/explorer/explorerRoutes.jsx is missing (${ADR} Decision 6, "The route")`);
  let ts;
  try { ts = require('typescript'); } catch (err) { throw new Error(`WA3 reads explorerRoutes.jsx with the root "typescript" dependency and could not load it (${err.message})`); }
  const sf = ts.createSourceFile(ROUTES, fs.readFileSync(ROUTES, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
  let local = null;
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.importClause && st.importClause.name && /^\.\/WordPage(\.jsx)?$/.test(st.moduleSpecifier.text)) local = st.importClause.name.text;
  }
  let list = null;
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'explorerRoutes' && n.initializer && ts.isArrayLiteralExpression(n.initializer)) list = n.initializer;
    ts.forEachChild(n, visit);
  };
  visit(sf);
  assert(list, `WA3: explorerRoutes.jsx declares no array explorerRoutes; the test cannot find the Explorer's routes`);
  const propOf = (obj, name) => obj.properties.find((p) => ts.isPropertyAssignment(p) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === name) || null;
  const route = list.elements.filter((e) => ts.isObjectLiteralExpression(e)).find((o) => {
    const p = propOf(o, 'path');
    return p && (ts.isStringLiteral(p.initializer) || ts.isNoSubstitutionTemplateLiteral(p.initializer)) && p.initializer.text === 'node/:key';
  });
  const wrong = [];
  if (!local) wrong.push('it imports no default export from ./WordPage');
  if (!route) wrong.push('it holds no route { path: \'node/:key\' } among the Explorer\'s own routes (the array explorerRoutes)');
  else {
    const el = propOf(route, 'element');
    const init = el && el.initializer;
    const tag = init && (ts.isJsxSelfClosingElement(init) ? init.tagName.getText() : ts.isJsxElement(init) ? init.openingElement.tagName.getText() : null);
    if (!tag) wrong.push(`the route node/:key renders ${init ? init.getText() : 'no element'}, want <WordPage />`);
    else if (!local || tag !== local) wrong.push(`the route node/:key renders <${tag} />, want the WordPage imported from ./WordPage`);
  }
  assert(wrong.length === 0, `WA3: explorerRoutes.jsx: ${wrong.join('; ')} (${ADR} Decision 6: "explorerRoutes.jsx adds node/:key with WordPage, inside /explorer"; ${PLAN_ADDRESS})`);
});

// ── WL: the module ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The source with comments and string literals blanked, so a word in a comment or a string cannot pass or fail WL1.
 * One pass, left to right, as test/tapestry-explorer-lib.test.js's L1 strips it.
 */
function codeOnly(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g,
    (m) => (m[0] === '/' ? ' ' : m[0] + m[0]));
}

test('WL1: explorerWord.js is plain CommonJS with no require and no import; markOf(check) gives passes, fails or unchecked from the check\'s outcome, and null for any other outcome or no check', () => {
  const M = wordLib('WL1', 'markOf');
  const code = codeOnly(fs.readFileSync(path.join(LIB_DIR, 'explorerWord.js'), 'utf8'));
  const wrong = [];
  if (!/\bmodule\.exports\b/.test(code)) wrong.push('explorerWord.js does not use module.exports');
  if (/^\s*export\b/m.test(code)) wrong.push('explorerWord.js uses an ES export; it is plain CommonJS');
  if (/\brequire\s*\(/.test(code)) wrong.push('explorerWord.js holds a require()');
  if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('explorerWord.js holds an import');
  const cases = [
    [check(C.dog, S.dog, 'passes'), 'passes'],
    [check(C.word, S.word, 'fails', null, [F.ifOf(1)]), 'fails'],
    [check(C.dog, S.dog, 'unchecked', 'schema', [], 'no JSON'), 'unchecked'],
    [check(C.dog, S.dog, 'fails', 'no-json'), 'fails'],
    [check(C.dog, S.dog, 'Passes'), null],
    [check(C.dog, S.dog, 'pass'), null],
    [check(C.dog, S.dog, null), null],
    [{ schema: S.dog, concept: C.dog }, null],
    [null, null],
  ];
  for (const [c, want] of cases) {
    let got;
    try { got = M.markOf(c); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`markOf(${c ? `outcome ${show(c.outcome)}` : show(c)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL1: ${wrong.join('; ')} (${ADR} Decision 5: "markOf(check)", and Constraints: "The pure modules stay CommonJS with no requires"; ${PLAN_WORD})`);
});

/** Reasons with each one's mono slots sorted: `mono` lists the slots shown in mono, in no order (the plan). */
const monoSorted = (rs) => (Array.isArray(rs) ? rs.map((r) => (r && Array.isArray(r.mono) ? { ...r, mono: [...r.mono].sort() } : r)) : rs);
/** reasonsOf over each case [what, check, answer, want], the wrongs pushed. */
function reasonsCases(M, WORDS, cases, wrong) {
  for (const [what, c, answer, want] of cases) {
    let got;
    try { got = M.reasonsOf(c, answer, WORDS); } catch (err) { wrong.push(`${what}: reasonsOf threw ${err.message}`); continue; }
    if (!same(monoSorted(got), monoSorted(want))) wrong.push(`${what}: reasonsOf gave ${show(got)}, want ${show(want)}`);
  }
}
/** sentenceOf's text for one reason, or a note of what went wrong. */
function sentenceText(M, reason, WORDS) {
  try { return textOf(M.sentenceOf(reason, WORDS)); } catch (err) { return `sentenceOf threw ${err.message}`; }
}

test('WL2: D59\'s rules 1 and 3: a check the Explorer cannot use the JSON Schema of (cause schema) gives RS11 alone, and one whose Tapestry JSON it cannot read (cause unreadable-json) gives RS10 alone, each in the words file\'s words', () => {
  const M = wordLib('WL2', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL2', 'RS10', 'RS11');
  const unusable = check(C.dog, S.dog, 'unchecked', 'schema', [], 'the JSON schema doesn\'t compile: unknown keyword');
  const notJson = check(C.dog, S.dog, 'unchecked', 'schema', [], 'its json tag holds no JSON');
  const unreadable = check(C.dog, S.dog, 'unchecked', 'unreadable-json');
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['a JSON Schema that does not compile', unusable, answerOf([unusable]), [R('RS11')]],
    ['a JSON Schema whose json tag is no JSON', notJson, answerOf([notJson]), [R('RS11')]],
    ['a Tapestry JSON that is no object', unreadable, answerOf([unreadable], { json: 'unreadable' }), [R('RS10')]],
  ], wrong);
  for (const id of ['RS11', 'RS10']) {
    const got = sentenceText(M, R(id), WORDS);
    if (got !== RS.sentence(id)[0]) wrong.push(`${id} reads ${show(got)}, want ${show(RS.sentence(id)[0])}`);
  }
  assert(wrong.length === 0, `WL2: ${wrong.join('; ')} (${ADR} Context, D59 rules 1 and 3, and Decision 5: "cause schema: RS11. unreadable-json: RS10"; ${PLAN_RULES}, 1)`);
});

test('WL3: D59\'s rule 2: a word whose store holds no Tapestry JSON (cause no-json) gives RS4 with no build date, RS4 for a build date the Explorer could not read, and RS5 with the date as "16 Nov 2026" when the node carries one; built gone reads RS5 and RL1 on each of its three rows', () => {
  const M = wordLib('WL3', 'reasonsOf', 'sentenceOf', 'linesOf', 'dateText');
  const { WORDS } = wordsLib('WL3', 'RS4', 'RS5');
  const date = dateSample();
  const never = check(C.dog, S.dog, 'fails', 'no-json');
  const gone = builtGone();
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['never built: no build date', never, answerOf([never], { built: false, builtAt: null, json: 'missing' }), [R('RS4')]],
    ['a build date the Explorer could not read (Decision 9, case 6)', never, answerOf([never], { built: true, builtAt: null, json: 'missing' }), [R('RS4')]],
    ...gone.checks.map((c) => [`built gone, the row of ${c.concept.name}`, c, gone.answer, [R('RS5', { date })]]),
  ], wrong);
  for (const c of gone.checks) {
    let lines;
    try { lines = M.linesOf(M.reasonsOf(c, gone.answer, WORDS)); } catch (err) { lines = `threw ${err.message}`; }
    if (!same(lines, ['RL1'])) wrong.push(`built gone, the row of ${c.concept.name}: linesOf gives ${show(lines)}, want ["RL1"]`);
  }
  const rs5 = sentenceText(M, R('RS5', { date }), WORDS);
  if (rs5 !== fillLocal(RS.sentence('RS5')[0], { date })) wrong.push(`RS5 reads ${show(rs5)}, want ${show(fillLocal(RS.sentence('RS5')[0], { date }))}`);
  const rs4 = sentenceText(M, R('RS4'), WORDS);
  if (rs4 !== RS.sentence('RS4')[0]) wrong.push(`RS4 reads ${show(rs4)}, want ${show(RS.sentence('RS4')[0])}`);
  assert(wrong.length === 0, `WL3: ${wrong.join('; ')} (${ADR} Context, D59 rule 2, Decision 5: "no-json: RS5 with {date} when answer.builtAt holds one, else RS4", and Decision 9, case 6; ${PLAN_RULES}, 1)`);
});

test('WL4: D59\'s rules run in order: an unusable JSON Schema reads RS11 on a word with no Tapestry JSON, a cause decides before the outcome and its findings, and only a check with no cause reads by its outcome, RS1 for a pass', () => {
  const M = wordLib('WL4', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL4', 'RS1', 'RS4', 'RS5', 'RS10', 'RS11');
  const date = dateSample();
  const broken = check(C.dog, S.dog, 'unchecked', 'schema', [], 'its json tag holds no JSON');
  const noJson = check(C.word, S.word, 'fails', 'no-json');
  const none = answerOf([broken, noJson], { built: true, builtAt: '2026-11-16T09:08:00.000Z', json: 'missing' });
  const passes = check(C.dog, S.dog, 'passes');
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['rule 1 before rule 2: a broken JSON Schema on a word with no Tapestry JSON', broken, none, [R('RS11')]],
    ['rule 2 beside it: the word\'s other row', noJson, none, [R('RS5', { date })]],
    ['rule 2 before rule 4: a no-json check that carries a finding', check(C.dog, S.dog, 'fails', 'no-json', [F.required('', 'dog', '#/required')]),
      answerOf([], { built: false, builtAt: null, json: 'missing' }), [R('RS4')]],
    ['rule 3 before rule 4: an unreadable Tapestry JSON', check(C.dog, S.dog, 'unchecked', 'unreadable-json'), answerOf([], { json: 'unreadable' }), [R('RS10')]],
    ['rule 4: a pass (Rover against dog)', passes, answerOf([passes]), [R('RS1')]],
  ], wrong);
  const rs1 = sentenceText(M, R('RS1'), WORDS);
  if (rs1 !== RS.sentence('RS1')[0]) wrong.push(`RS1 reads ${show(rs1)}, want ${show(RS.sentence('RS1')[0])}`);
  assert(wrong.length === 0, `WL4: ${wrong.join('; ')} (${ADR} Decision 3: "Rule 1 comes first for each check", and Decision 5; ${PLAN_RULES}, 1 and 2)`);
});

test('WL5: RS3 for a name the top requires, its name in mono (the record\'s "The section relationship is missing.", and graphContext as one more section); RS2 for a name a section requires, its path in mono (the words file\'s "The field graph.graphType is missing.")', () => {
  const M = wordLib('WL5', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL5', 'RS2', 'RS3');
  const rec = record();
  const graphContext = check(C.word, S.word, 'fails', null, [F.required('', 'graphContext', '#/required')]);
  const graphType = check(C.graph, S.graph, 'fails', null, [F.required('graph', 'graphType', '#/properties/graph/required')]);
  const deep = check(C.dog, S.dog, 'fails', null, [F.required('dog.owner', 'name', '#/properties/dog/properties/owner/required')]);
  const both = check(C.irishSetter, S.irishSetter, 'fails', null, [
    F.required('', 'irishSetter', '#/required'), F.required('word', 'name', '#/properties/word/required'),
  ]);
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['the record against relationship', rec.relationship, rec.answer, [R('RS3', { name: 'relationship' }, { mono: ['name'] })]],
    ['graphContext missing at the top', graphContext, answerOf([graphContext]), [R('RS3', { name: 'graphContext' }, { mono: ['name'] })]],
    ['graph.graphType missing', graphType, answerOf([graphType]), [R('RS2', { path: 'graph.graphType' }, { mono: ['path'] })]],
    ['a name two sections down', deep, answerOf([deep]), [R('RS2', { path: 'dog.owner.name' }, { mono: ['path'] })]],
    ['two required findings, in the check\'s order', both, answerOf([both]),
      [R('RS3', { name: 'irishSetter' }, { mono: ['name'] }), R('RS2', { path: 'word.name' }, { mono: ['path'] })]],
  ], wrong);
  const recordWant = fillLocal(RS.sentence('RS3')[0], { name: 'relationship' });
  let recordParts;
  try { recordParts = norm(M.sentenceOf(R('RS3', { name: 'relationship' }, { mono: ['name'] }), WORDS)); } catch (err) { recordParts = `threw ${err.message}`; }
  const recordPartsWant = partsOf(RS.sentence('RS3')[0], { name: 'relationship' }, ['name']);
  if (!same(recordParts, recordPartsWant)) wrong.push(`the record's RS3 is ${show(recordParts)}, want ${show(recordPartsWant)} ("${recordWant}", the name in mono)`);
  const rs2Sample = RS.samples('RS2')[0];
  const rs2 = sentenceText(M, R('RS2', { path: 'graph.graphType' }, { mono: ['path'] }), WORDS);
  if (rs2 !== rs2Sample) wrong.push(`RS2 for graph.graphType reads ${show(rs2)}, want the words file's ${show(rs2Sample)}`);
  assert(wrong.length === 0, `WL5: ${wrong.join('; ')} (${ADR} Decision 5: "required at the top: RS3 ... required inside a section: RS2 ... graphContext is now one more section"; ${PLAN_RULES}, 3)`);
});

test('WL6: RS6\'s second form for a const whose word holds a list (dog\'s concept header twice, the record\'s one word type, each as the words file and the story read), its first form for a value or an empty list, and for an enum with oneOfText, an enum against a list as JSON; a list as JSON in mono (review round 1, Blocking 1)', () => {
  const M = wordLib('WL6', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL6', 'RS6', 'X82');
  const [sample1, sample2] = rs6Samples();
  const second = RS.sentence('RS6')[1];
  const listFills = (value, holds) => ({ path: WT, value: Q(value), items: joined(holds.map(Q)) });
  // The fills reproduce the words file's own real sentences, so the curly quotes and " and " are the file's.
  assert(plain(fillLocal(second, listFills('conceptHeader', ['word', 'conceptHeader']))) === sample1,
    `WL6: RS6's second form with “conceptHeader” and the list “word” and “conceptHeader” should read the words file's ${show(sample1)}; the words file changed`);
  assert(plain(fillLocal(second, listFills('word', ['word']))) === sample2,
    `WL6: RS6's second form with “word” and the list “word” should read the words file's ${show(sample2)}; the words file changed`);
  const dh = dogHeader();
  const rec = record();
  const scalar = check(C.dog, S.dog, 'fails', null, [F.constOf('dog.kind', 'dog', 'cat', '#/properties/dog/properties/kind/const')]);
  const number = check(C.dog, S.dog, 'fails', null, [F.constOf('dog.legs', 4, 3, '#/properties/dog/properties/legs/const')]);
  const empty = check(C.word, S.word, 'fails', null, [F.constOf(WT, 'word', [], thenConst(1)), F.ifOf(1)]);
  const sizes = ['small', 'medium', 'large'];
  const enumScalar = check(C.dog, S.dog, 'fails', null, [F.enumOf('dog.size', sizes, 'huge', '#/properties/dog/properties/size/enum')]);
  const enumList = check(C.dog, S.dog, 'fails', null, [F.enumOf('dog.tags', ['a', 'b'], ['a', 'b'], '#/properties/dog/properties/tags/enum')]);
  const R6 = (fills, form, mono = ['path']) => R('RS6', fills, { form, mono });
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['dog\'s concept header against word', dh.word, dh.answer,
      [R6(listFills('conceptHeader', dh.holds), 1), R6(listFills('word', dh.holds), 1)]],
    ['the record against word', rec.word, rec.answer, [R6(listFills('word', ['word']), 1)]],
    ['a const against a text', scalar, answerOf([scalar]), [R6({ path: 'dog.kind', value: Q('dog'), 'what it holds': Q('cat') }, 0)]],
    ['a const against a number', number, answerOf([number]), [R6({ path: 'dog.legs', value: '4', 'what it holds': '3' }, 0)]],
    // Review round 1, Blocking 1: a list as JSON is in mono, as ADR Decision 5 shows it ("a list or an object as JSON in mono").
    ['a const against an empty list, the list as JSON in mono (review round 1, Blocking 1)', empty, answerOf([empty]),
      [R6({ path: WT, value: Q('word'), 'what it holds': '[]' }, 0, ['path', 'what it holds'])]],
    ['an enum against a text', enumScalar, answerOf([enumScalar]),
      [R6({ path: 'dog.size', value: `${ONE_OF}${Q('small')}, ${Q('medium')}${OR}${Q('large')}`, 'what it holds': Q('huge') }, 0)]],
    ['an enum against a list: the first form, the list as JSON in mono (review round 1, Blocking 1)', enumList, answerOf([enumList]),
      [R6({ path: 'dog.tags', value: `${ONE_OF}${Q('a')}${OR}${Q('b')}`, 'what it holds': '["a","b"]' }, 0, ['path', 'what it holds'])]],
  ], wrong);
  // The sentences the story's check figures read.
  const figures = [
    ['dog\'s concept header, first', R6(listFills('conceptHeader', dh.holds), 1), sample1],
    ['dog\'s concept header, second', R6(listFills('word', dh.holds), 1), plain(fillLocal(second, listFills('word', dh.holds)))],
    ['the record', R6(listFills('word', ['word']), 1), sample2],
  ];
  for (const [what, reason, want] of figures) {
    let parts;
    try { parts = norm(M.sentenceOf(reason, WORDS)); } catch (err) { parts = `threw ${err.message}`; }
    const wantParts = partsOf(second, reason.fills, ['path']);
    if (textOf(parts) !== want) wrong.push(`${what}: reads ${show(textOf(parts))}, want ${show(want)}`);
    else if (!same(parts, wantParts)) wrong.push(`${what}: parts ${show(parts)}, want ${show(wantParts)} (the path in mono)`);
  }
  assert(wrong.length === 0, `WL6: ${wrong.join('; ')} (${ADR} Decision 5: "const and enum: RS6. The second form serves a const whose holds is a list with items", "{value} for an enum", and "a list or an object as JSON in mono"; ${PLAN_RULES}, 3; ${PLAN_WORD}, mono)`);
});

test('WL7: RS7 for "must contain" on the word types: its first form with kindText ("Its word types do not say it is a validation tool."), the item findings folded before or after it; its second form when the constant\'s concept passes (the words file\'s graph and tapestry); the first form when that concept fails, could not be checked, has a row that fails, or is no concept of the word', () => {
  const M = wordLib('WL7', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL7', 'RS7');
  const [first, secondSample] = rs7Samples();
  const kind = slotValue(RS.sentence('RS7')[0], 'kind', first, 'WL7');
  const holds = ['word', 'jsonSchema'];
  const items = [F.item(WT, 0, 'validationTool', 'word', WT_CONTAINS), F.item(WT, 1, 'validationTool', 'jsonSchema', WT_CONTAINS)];
  const contains = F.contains(WT, 'validationTool', holds, WT_CONTAINS);
  const before = check(C.validationTool, S.validationTool, 'fails', null, [...items, contains]);
  const after = check(C.validationTool, S.validationTool, 'fails', null, [contains, ...items]);
  const between = check(C.validationTool, S.validationTool, 'fails', null, [items[0], F.required('', 'validationTool', '#/required'), contains, items[1]]);
  const rs7First = (k) => R('RS7', { kind: k });
  const rs7Two = R('RS7', { concept: 'graph', constant: 'tapestry', 'what they hold': Q('word') }, { form: 1 });
  const ok = rs7Second();
  const fails = rs7Second([check(C.tapestry, S.tapestry, 'fails', null, [F.required('', 'tapestry', '#/required')])]);
  const unchecked = rs7Second([check(C.tapestry, S.tapestry, 'unchecked', 'schema', [], 'no JSON')]);
  const mixed = rs7Second([check(C.tapestry, S.tapestry, 'passes'), check(C.tapestry, S.tapestry2, 'fails', null, [F.required('', 'tapestry', '#/required')])]);
  const absent = rs7Second([]);
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['validation tool, the item findings before the contains', before, answerOf([before]), [rs7First(kind)]],
    ['validation tool, the item findings after it', after, answerOf([after]), [rs7First(kind)]],
    ['validation tool, a required finding between the items', between, answerOf([between]),
      [R('RS3', { name: 'validationTool' }, { mono: ['name'] }), rs7First(kind)]],
    ['graph, when tapestry passes: the second form', ok.graph, ok.answer, [rs7Two]],
    ['graph, when tapestry fails', fails.graph, fails.answer, [rs7First('tapestry')]],
    ['graph, when tapestry could not be checked', unchecked.graph, unchecked.answer, [rs7First('tapestry')]],
    ['graph, when one of tapestry\'s two rows fails', mixed.graph, mixed.answer, [rs7First('tapestry')]],
    ['graph, when tapestry is no concept of the word', absent.graph, absent.answer, [rs7First('tapestry')]],
  ], wrong);
  const one = sentenceText(M, rs7First(kind), WORDS);
  if (one !== first) wrong.push(`RS7's first form reads ${show(one)}, want the words file's ${show(first)}`);
  let two;
  try { two = norm(M.sentenceOf(rs7Two, WORDS)); } catch (err) { two = `threw ${err.message}`; }
  if (!same(two, marked(secondSample))) wrong.push(`RS7's second form is ${show(two)}, want the words file's ${show(marked(secondSample))}, graph in bold`);
  assert(wrong.length === 0, `WL7: ${wrong.join('; ')} (${ADR} Decision 5: "contains at word.wordTypes with a wants: RS7 ... A finding whose schema path starts with a contains finding's schema path and a slash folds into that finding", and Decision 9, case 5; ${PLAN_RULES}, 3)`);
});

test('WL8: a finding that says only that the JSON must match a "then" branch (if) never shows: dog\'s concept header reads two RS6 and nothing for its two if findings; a fails left with no reason gives RS8, so a Fails never stands alone', () => {
  const M = wordLib('WL8', 'reasonsOf');
  const { WORDS } = wordsLib('WL8', 'RS8');
  const dh = dogHeader();
  const wrong = [];
  let dhReasons;
  try { dhReasons = M.reasonsOf(dh.word, dh.answer, WORDS); } catch (err) { dhReasons = `threw ${err.message}`; }
  const ids = Array.isArray(dhReasons) ? dhReasons.map((r) => r && r.id) : dhReasons;
  if (!same(ids, ['RS6', 'RS6'])) wrong.push(`dog's concept header against word gives reasons ${show(ids)}, want ["RS6","RS6"]: an if finding gives none`);
  const ifThenRequired = check(C.word, S.word, 'fails', null, [F.ifOf(1), F.required('', 'word', '#/required')]);
  reasonsCases(M, WORDS, [
    ['an if, then a required finding', ifThenRequired, answerOf([ifThenRequired]), [R('RS3', { name: 'word' }, { mono: ['name'] })]],
    ['a fails with no finding', check(C.dog, S.dog, 'fails'), answerOf([]), [R('RS8')]],
  ], wrong);
  // Only if findings: the fails gives RS8 alone. Its details are the plan's to read: no single finding stands behind it.
  const ifOnly = check(C.word, S.word, 'fails', null, [F.ifOf(1), F.ifOf(3)]);
  let got;
  try { got = M.reasonsOf(ifOnly, answerOf([ifOnly]), WORDS); } catch (err) { got = `threw ${err.message}`; }
  const okIfOnly = Array.isArray(got) && got.length === 1 && got[0] && got[0].id === 'RS8' && got[0].form === 0
    && same(got[0].fills, {}) && same(got[0].mono, []) && (got[0].details === null || typeof got[0].details === 'string');
  if (!okIfOnly) wrong.push(`a fails whose findings are all if gives ${show(got)}, want one RS8 (form 0, no fills, no mono)`);
  assert(wrong.length === 0, `WL8: ${wrong.join('; ')} (${ADR} Decision 5: "if: dropped" and "A fails with no sentence left after these steps gives RS8"; ${PLAN_RULES}, 3 and 4)`);
});

test('WL9: RS8 for any other finding, with details its words: additionalProperties for cameFrom (Decision 9, case 3), a type, a contains elsewhere and a contains with no wants, each with its item findings folded into one RS8', () => {
  const M = wordLib('WL9', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL9', 'RS8');
  const cameFrom = F.additional('', 'cameFrom');
  const type = F.type('dog.age', 'integer', '#/properties/dog/properties/age/type');
  const tagsPath = '#/properties/dog/properties/tags/contains';
  const tags = F.contains('dog.tags', 'puppy', ['old'], tagsPath);
  const noWants = F.contains(WT, null, ['word'], WT_CONTAINS);
  const c1 = check(C.word, S.word, 'fails', null, [cameFrom]);
  const c2 = check(C.dog, S.dog, 'fails', null, [type]);
  const c3 = check(C.dog, S.dog, 'fails', null, [F.item('dog.tags', 0, 'puppy', 'old', tagsPath), tags]);
  const c4 = check(C.word, S.word, 'fails', null, [{ ...F.item(WT, 0, null, 'word', WT_CONTAINS), keyword: 'pattern', schemaPath: `${WT_CONTAINS}/pattern` }, noWants]);
  const c5 = check(C.word, S.word, 'fails', null, [F.required('', 'relationship', '#/required'), cameFrom]);
  const R8 = (f) => R('RS8', {}, { details: f.words });
  const wrong = [];
  reasonsCases(M, WORDS, [
    ['cameFrom, a field the JSON Schema does not take', c1, answerOf([c1]), [R8(cameFrom)]],
    ['a value of the wrong type', c2, answerOf([c2]), [R8(type)]],
    ['a contains on another field, its item folded', c3, answerOf([c3]), [R8(tags)]],
    ['a contains on the word types whose subschema is no const, its item folded', c4, answerOf([c4]), [R8(noWants)]],
    ['a required finding, then cameFrom', c5, answerOf([c5]), [R('RS3', { name: 'relationship' }, { mono: ['name'] }), R8(cameFrom)]],
  ], wrong);
  const got = sentenceText(M, R8(cameFrom), WORDS);
  if (got !== RS.sentence('RS8')[0]) wrong.push(`RS8 reads ${show(got)}, want ${show(RS.sentence('RS8')[0])}`);
  assert(wrong.length === 0, `WL9: ${wrong.join('; ')} (${ADR} Decision 5: "Anything else, and a contains that RS7 cannot fill: RS8, with details the finding's words", and Decision 9, case 3; ${PLAN_RULES}, 3)`);
});

test('WL10: lineOf gives RL1 for RS4 and RS5, RL4 for RS10, RL5 for RS11, RL6 for RS2, RS3, RS6, RS7 and RS8, and none for RS1; linesOf shows a line shared by several reasons of a row once, under the last of them (dog\'s concept header: RL6 under the second RS6)', () => {
  const M = wordLib('WL10', 'lineOf', 'linesOf', 'reasonsOf');
  const { WORDS } = wordsLib('WL10');
  const lines = { RS1: null, RS2: 'RL6', RS3: 'RL6', RS4: 'RL1', RS5: 'RL1', RS6: 'RL6', RS7: 'RL6', RS8: 'RL6', RS10: 'RL4', RS11: 'RL5' };
  const wrong = [];
  for (const [id, want] of Object.entries(lines)) {
    let got;
    try { got = M.lineOf(R(id)); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`lineOf(${id}) is ${show(got)}, want ${show(want)}`);
  }
  // The words file's own table of lines agrees: each line's "Under" names the reasons it serves.
  for (const [id, line] of Object.entries(lines)) {
    if (!line) continue;
    if (!new RegExp(`\\b${id}\\b`).test(cell(line, 'Under'))) wrong.push(`the words file's ${line} does not name ${id} under it; the words file changed`);
  }
  const dh = dogHeader();
  let dhLines;
  try { dhLines = M.linesOf(M.reasonsOf(dh.word, dh.answer, WORDS)); } catch (err) { dhLines = `threw ${err.message}`; }
  if (!same(dhLines, [null, 'RL6'])) wrong.push(`dog's concept header against word: linesOf gives ${show(dhLines)}, want [null,"RL6"]`);
  const cases = [
    [['RS3'], ['RL6']],
    [['RS5'], ['RL1']],
    [['RS10'], ['RL4']],
    [['RS11'], ['RL5']],
    [['RS1'], [null]],
    [['RS2', 'RS6', 'RS8'], [null, null, 'RL6']],
    [['RS6', 'RS4', 'RS8'], [null, 'RL1', 'RL6']],
    [[], []],
  ];
  for (const [ids, want] of cases) {
    let got;
    try { got = M.linesOf(ids.map((id) => R(id))); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`linesOf(${show(ids)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL10: ${wrong.join('; ')} (${ADR} Decision 5: "linesOf(reasons) ... A line that serves several reasons of one row shows once, under the last of them"; ${PLAN_WORD}, lineOf and linesOf)`);
});

test('WL11: sentenceOf(reason, WORDS) gives parts { text, bold, mono }: the template\'s ** marks give bold, each slot the reason names in mono is a part of its own in mono, and every other fill is plain text, a fill holding ** or a brace included', () => {
  const M = wordLib('WL11', 'sentenceOf');
  const { WORDS } = wordsLib('WL11', 'RS1', 'RS2', 'RS3', 'RS5', 'RS6', 'RS7');
  const date = dateSample();
  const cases = [
    ['RS1, no slot', R('RS1'), RS.sentence('RS1')[0]],
    ['RS2, the path in mono', R('RS2', { path: 'graph.graphType' }, { mono: ['path'] }), RS.sentence('RS2')[0]],
    ['RS3, the name in mono', R('RS3', { name: 'relationship' }, { mono: ['name'] }), RS.sentence('RS3')[0]],
    ['RS5, the date plain', R('RS5', { date }), RS.sentence('RS5')[0]],
    ['RS6\'s first form, a value holding ** and a brace stays plain', R('RS6', { path: 'dog.kind', value: Q('dog'), 'what it holds': Q('**a** {b}') }, { mono: ['path'] }), RS.sentence('RS6')[0]],
    ['RS6\'s second form', R('RS6', { path: WT, value: Q('word'), items: Q('word') }, { form: 1, mono: ['path'] }), RS.sentence('RS6')[1]],
    ['RS7\'s second form, the concept in bold', R('RS7', { concept: 'graph', constant: 'tapestry', 'what they hold': Q('word') }, { form: 1 }), RS.sentence('RS7')[1]],
  ];
  const wrong = [];
  for (const [what, reason, template] of cases) {
    const want = partsOf(template, reason.fills, reason.mono);
    let got;
    try { got = norm(M.sentenceOf(reason, WORDS)); } catch (err) { wrong.push(`${what}: sentenceOf threw ${err.message}`); continue; }
    if (!same(got, want)) wrong.push(`${what}: parts ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL11: ${wrong.join('; ')} (${ADR} Decision 5: "A path is shown in mono, as dots", and "It returns ids and fills, never markup"; ${PLAN_WORD}, sentenceOf)`);
});

test('WL12: titleFail(rows, seen, answer, WORDS) gives the first row of the concept seen from whose check reads fails, with its first reason and that reason\'s line (built gone from tapestry: RS5 and RL1); null when that row passes, could not be checked or has no check yet', () => {
  const M = wordLib('WL12', 'titleFail');
  const { WORDS } = wordsLib('WL12', 'RS1', 'RS3', 'RS5', 'RS6', 'RS11');
  const date = dateSample();
  const pair = (rows, checks) => rows.map((node, i) => ({ node, check: checks[i] }));
  const gone = builtGone();
  const goneRows = pair(gone.rows, gone.checks);
  const dh = dogHeader();
  const dhRows = pair(dh.rows, [dh.header, dh.word]);
  const rover = check(C.dog, S.dog, 'passes');
  const roverRows = pair([vnRow(S.dog, C.dog)], [rover]);
  const broken = check(C.dog, S.dog, 'unchecked', 'schema', [], 'no JSON');
  const brokenRows = pair([vnRow(S.dog, C.dog)], [broken]);
  const t1 = check(C.tapestry, S.tapestry, 'passes');
  const t2 = check(C.tapestry, S.tapestry2, 'fails', null, [F.required('', 'tapestry', '#/required')]);
  const twoRows = pair([vnRow(S.graph, C.graph), vnRow(S.tapestry, C.tapestry), vnRow(S.tapestry2, C.tapestry)], [check(C.graph, S.graph, 'fails', null, [F.required('', 'graph', '#/required')]), t1, t2]);
  const cases = [
    ['built gone, seen from tapestry', goneRows, C.tapestry.tapestryKey, gone.answer, { row: goneRows[1], reason: R('RS5', { date }), line: 'RL1' }],
    ['built gone, seen from graph', goneRows, C.graph.tapestryKey, gone.answer, { row: goneRows[0], reason: R('RS5', { date }), line: 'RL1' }],
    ['dog\'s concept header seen from word: its first RS6 and that reason\'s line', dhRows, C.word.tapestryKey, dh.answer,
      { row: dhRows[1], reason: R('RS6', { path: WT, value: Q('conceptHeader'), items: joined(dh.holds.map(Q)) }, { form: 1, mono: ['path'] }), line: 'RL6' }],
    ['tapestry\'s second row fails, its first passes', twoRows, C.tapestry.tapestryKey, answerOf([t1, t2]),
      { row: twoRows[2], reason: R('RS3', { name: 'tapestry' }, { mono: ['name'] }), line: 'RL6' }],
    ['dog\'s concept header seen from concept header, which it passes', dhRows, C.conceptHeader.tapestryKey, dh.answer, null],
    ['Rover seen from dog', roverRows, C.dog.tapestryKey, answerOf([rover]), null],
    ['a row that could not be checked', brokenRows, C.dog.tapestryKey, answerOf([broken]), null],
    ['no check yet', pair(gone.rows, [null, null, null]), C.tapestry.tapestryKey, null, null],
    ['a concept with no row', goneRows, C.dog.tapestryKey, gone.answer, null],
    ['no concept seen from', goneRows, null, gone.answer, null],
  ];
  const wrong = [];
  for (const [what, rows, seen, answer, want] of cases) {
    let got;
    try { got = M.titleFail(rows, seen, answer, WORDS); } catch (err) { wrong.push(`${what}: titleFail threw ${err.message}`); continue; }
    if (!same(got, want)) wrong.push(`${what}: titleFail gave ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL12: ${wrong.join('; ')} (${ADR} Decision 5: "titleFail ... the first row of that concept that reads Fails, with its first reason and that reason's line, or null", and Decision 7, "The head"; ${PLAN_WORD}, titleFail)`);
});

test('WL13: kindLine(concepts) gives K5 with the one concept\'s name ("Word · an element of **dog**" for Rover), K6 with the count ("... of 2 concepts" for dog\'s concept header), and null for none', () => {
  const M = wordLib('WL13', 'kindLine');
  const E = wordsLib('WL13', 'K5', 'K6');
  const k5 = words('K5', 'Kind line')[0];
  const k6 = words('K6', 'Kind line')[0];
  const node = (c) => ({ tapestryKey: c.tapestryKey, name: c.name });
  const wrong = [];
  const call = (concepts) => { try { return M.kindLine(concepts); } catch (err) { return `threw ${err.message}`; } };
  const one = call([node(C.dog)]);
  if (!same(one, { id: 'K5', fills: { concept: 'dog' } })) wrong.push(`Rover's kindLine is ${show(one)}, want { id: "K5", fills: { concept: "dog" } }`);
  else {
    const parts = norm(E.parts(E.WORDS[one.id], one.fills).map((p) => ({ ...p, mono: false })));
    if (!same(parts, marked(fillLocal(k5, { concept: 'dog' })))) wrong.push(`Rover's kind line reads ${show(parts)}, want ${show(marked(fillLocal(k5, { concept: 'dog' })))}`);
  }
  for (const [what, concepts, n] of [['dog\'s concept header', [node(C.conceptHeader), node(C.word)], 2], ['spot', [node(C.irishSetter), node(C.dog), node(C.animal), node(C.word)], 4]]) {
    const got = call(concepts);
    const ok = got && typeof got === 'object' && got.id === 'K6' && got.fills && Object.keys(got.fills).length === 1 && String(got.fills.n) === String(n);
    if (!ok) wrong.push(`${what}'s kindLine is ${show(got)}, want { id: "K6", fills: { n: ${n} } }`);
    else if (E.fill(E.WORDS.K6, got.fills) !== fillLocal(k6, { n: String(n) })) wrong.push(`${what}'s kind line reads ${show(E.fill(E.WORDS.K6, got.fills))}, want ${show(fillLocal(k6, { n: String(n) }))}`);
  }
  const none = call([]);
  if (none !== null) wrong.push(`kindLine([]) is ${show(none)}, want null`);
  assert(wrong.length === 0, `WL13: ${wrong.join('; ')} (${ADR} Decision 5: "kindLine(concepts): K5 with the one concept's name, K6 with the count"; ${PLAN_WORD}, kindLine)`);
});

test('WL14: seenFrom(concepts, from) gives from when it is the tapestryKey of a concept of the word, else the first concept\'s, else null', () => {
  const M = wordLib('WL14', 'seenFrom');
  const concepts = [C.conceptHeader, C.word].map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }));
  const cases = [
    ['from word', concepts, C.word.tapestryKey, C.word.tapestryKey],
    ['from concept header', concepts, C.conceptHeader.tapestryKey, C.conceptHeader.tapestryKey],
    ['from a concept the graph does not join the word to', concepts, C.dog.tapestryKey, C.conceptHeader.tapestryKey],
    ['with no from', concepts, undefined, C.conceptHeader.tapestryKey],
    ['with a null from', concepts, null, C.conceptHeader.tapestryKey],
    ['with an empty from', concepts, '', C.conceptHeader.tapestryKey],
    ['no concept, with a from', [], C.dog.tapestryKey, null],
    ['no concept, no from', [], undefined, null],
  ];
  const wrong = [];
  for (const [what, list, from, want] of cases) {
    let got;
    try { got = M.seenFrom(list, from); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`${what}: seenFrom gives ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL14: ${wrong.join('; ')} (${ADR} Decision 5: "seenFrom(concepts, from): from when it is one of the concepts, else the first", and Decision 6; ${PLAN_WORD}, seenFrom)`);
});

test('WL15: typesNote(wordTypes, keys) gives X137 for the word types that equal no concept\'s key, in stored order and each once: Rover\'s "word and goldenRetriever" in its several-names form, one name in its one-name form, a word type that is no text as JSON, and null when every word type is a key or there are none', () => {
  const M = wordLib('WL15', 'typesNote');
  const E = wordsLib('WL15', 'X137');
  const rover = roverNames();
  const x137 = words('X137');
  const cases = [
    ['Rover', ['word', 'dog', 'goldenRetriever'], ['dog'], { id: 'X137', form: 0, fills: { names: rover } }],
    ['one name', ['word', 'dog'], ['dog'], { id: 'X137', form: 1, fills: { name: 'word' } }],
    ['each once, in stored order', ['goldenRetriever', 'word', 'goldenRetriever', 'dog', 'word'], ['dog'], { id: 'X137', form: 0, fills: { names: 'goldenRetriever and word' } }],
    ['three names', ['a', 'b', 'c'], [], { id: 'X137', form: 0, fills: { names: 'a, b and c' } }],
    ['a word type that is no text never matches a key', ['dog', 7], ['dog', '7'], { id: 'X137', form: 1, fills: { name: '7' } }],
    ['dog\'s concept header: every word type is a key', ['word', 'conceptHeader'], ['conceptHeader', 'word'], null],
    ['a concept with no key', ['dog'], ['dog', null], null],
    ['no word types', [], ['dog'], null],
    ['no Tapestry JSON', null, ['dog'], null],
  ];
  const wrong = [];
  for (const [what, wordTypes, keys, want] of cases) {
    let got;
    try { got = M.typesNote(wordTypes, keys); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: typesNote gives ${show(got)}, want ${show(want)}`);
  }
  // Rover's note reads the story's sentence.
  let note;
  try { note = M.typesNote(['word', 'dog', 'goldenRetriever'], ['dog']); } catch { note = null; }
  if (note && Array.isArray(E.WORDS.X137)) {
    const got = E.fill(E.WORDS.X137[note.form], note.fills);
    const want = fillLocal(x137[0], { names: rover });
    if (got !== want) wrong.push(`Rover's note reads ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL15: ${wrong.join('; ')} (${ADR} Decision 5: "typesNote ... in stored order, each once. X137's one-name form for one, the other for several", and Decision 9, case 7; ${PLAN_WORD}, typesNote)`);
});

/** Each case [what, run, want], the wrongs pushed. */
function valueCases(cases, wrong) {
  for (const [what, run, want] of cases) {
    let got;
    try { got = run(); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`${what} is ${show(got)}, want ${show(want)}`);
  }
}

test('WL16: valueText(v) puts a string in the words file\'s curly quotes, “word”, and gives a number, true, false, null, a list or an object as JSON', () => {
  const M = wordLib('WL16', 'valueText');
  const [sample] = rs6Samples();
  assert(sample.includes(Q('conceptHeader')), `WL16: the words file's RS6 sample ${show(sample)} should hold “conceptHeader” in U+201C and U+201D; the words file changed`);
  const wrong = [];
  valueCases([
    ['valueText("word")', () => M.valueText('word'), Q('word')],
    ['valueText("")', () => M.valueText(''), Q('')],
    ['valueText(4)', () => M.valueText(4), '4'],
    ['valueText(2.5)', () => M.valueText(2.5), '2.5'],
    ['valueText(true)', () => M.valueText(true), 'true'],
    ['valueText(false)', () => M.valueText(false), 'false'],
    ['valueText(null)', () => M.valueText(null), 'null'],
    ['valueText(["word","dog"])', () => M.valueText(['word', 'dog']), '["word","dog"]'],
    ['valueText([])', () => M.valueText([]), '[]'],
    ['valueText({"a":1})', () => M.valueText({ a: 1 }), '{"a":1}'],
  ], wrong);
  assert(wrong.length === 0, `WL16: ${wrong.join('; ')} (${ADR} Decision 5, "The fills": "a string in curly quotes, “word”; a number, true, false or null as JSON; a list or an object as JSON"; ${PLAN_WORD}, valueText)`);
});

test('WL17: listText(values) joins each value\'s valueText by ", " with " and " before the last (RS6\'s “word” and “conceptHeader”); joinNames(names) joins the names as written the same way (X137\'s word and goldenRetriever)', () => {
  const M = wordLib('WL17', 'listText', 'joinNames');
  const [sample] = rs6Samples();
  const items = slotValue(RS.sentence('RS6')[1].split('{path}').join('word.wordTypes').split('{value}').join(Q('conceptHeader')), 'items', sample, 'WL17');
  const rover = roverNames();
  const wrong = [];
  valueCases([
    ['listText(["word","conceptHeader"])', () => M.listText(['word', 'conceptHeader']), items],
    ['listText(["word"])', () => M.listText(['word']), Q('word')],
    ['listText(["a", 2, null])', () => M.listText(['a', 2, null]), `${Q('a')}, 2 and null`],
    ['listText(["a","b","c","d"])', () => M.listText(['a', 'b', 'c', 'd']), `${Q('a')}, ${Q('b')}, ${Q('c')} and ${Q('d')}`],
    ['joinNames(["word","goldenRetriever"])', () => M.joinNames(['word', 'goldenRetriever']), rover],
    ['joinNames(["word"])', () => M.joinNames(['word']), 'word'],
    ['joinNames(["a","b","c"])', () => M.joinNames(['a', 'b', 'c']), 'a, b and c'],
    ['joinNames([])', () => M.joinNames([]), ''],
  ], wrong);
  assert(wrong.length === 0, `WL17: ${wrong.join('; ')} (${ADR} Decision 5, "The fills": "A list of values: commas, with "and" before the last"; ${PLAN_WORD}, listText and joinNames)`);
});

test('WL18: kindText(constant) gives the constant in lower-case words, a capital starting a new word ("validationTool" reads the words file\'s "validation tool"); dateText(iso) gives day, short month and year in UTC, as RS5\'s "16 Nov 2026"', () => {
  const M = wordLib('WL18', 'kindText', 'dateText');
  const [first] = rs7Samples();
  const kind = slotValue(RS.sentence('RS7')[0], 'kind', first, 'WL18');
  const date = dateSample();
  const wrong = [];
  valueCases([
    ['kindText("validationTool")', () => M.kindText('validationTool'), kind],
    ['kindText("conceptHeader")', () => M.kindText('conceptHeader'), 'concept header'],
    ['kindText("tapestry")', () => M.kindText('tapestry'), 'tapestry'],
    ['kindText("nostrRelayListElement")', () => M.kindText('nostrRelayListElement'), 'nostr relay list element'],
    ['dateText("2026-11-16T09:08:00.000Z")', () => M.dateText('2026-11-16T09:08:00.000Z'), date],
    // Just after midnight in UTC: a reader west of Greenwich still reads the UTC day.
    ['dateText("2026-11-16T00:30:00.000Z")', () => M.dateText('2026-11-16T00:30:00.000Z'), date],
    // Just before midnight in UTC: a reader east of Greenwich still reads the UTC day.
    ['dateText("2026-11-16T23:30:00.000Z")', () => M.dateText('2026-11-16T23:30:00.000Z'), date],
    ['dateText("2026-12-11T09:08:00.000Z")', () => M.dateText('2026-12-11T09:08:00.000Z'), date.replace(/^\d+ \S+/, '11 Dec')],
  ], wrong);
  assert(wrong.length === 0, `WL18: ${wrong.join('; ')} (${ADR} Decision 5, "The fills": "{kind} in RS7: the constant in plain lower-case words" and "{date} in RS5: day, short month, year, in UTC, as "16 Nov 2026""; ${PLAN_WORD}, kindText and dateText)`);
});

test('WL19: oneOfText(values, WORDS) gives "one of " and the values\' valueText with " or " before the last, up to five values; past five, the first five joined by ", ", then X82 with how many more ("... and 42 more" for 47); RS6 for an enum of 47 reads it (Decision 9, case 2)', () => {
  const M = wordLib('WL19', 'oneOfText', 'reasonsOf');
  const { WORDS } = wordsLib('WL19', 'X82', 'RS6');
  const x82 = words('X82')[0];
  const types = ['word', 'conceptHeader', 'superset', 'set', 'property'];
  const many = [...types, ...Array.from({ length: 42 }, (_, i) => `wordType${i + 6}`)];
  const firstFive = types.map(Q).join(', ');
  const wrong = [];
  const one = (values) => () => M.oneOfText(values, WORDS);
  valueCases([
    ['oneOfText(["small"])', one(['small']), `${ONE_OF}${Q('small')}`],
    ['oneOfText(["a","b"])', one(['a', 'b']), `${ONE_OF}${Q('a')}${OR}${Q('b')}`],
    ['oneOfText(["a","b","c"])', one(['a', 'b', 'c']), `${ONE_OF}${Q('a')}, ${Q('b')}${OR}${Q('c')}`],
    ['oneOfText(five values)', one(types), `${ONE_OF}${types.slice(0, 4).map(Q).join(', ')}${OR}${Q('property')}`],
    ['oneOfText(six values)', one([...types, 'item']), `${ONE_OF}${firstFive} ${fillLocal(x82, { n: '1' })}`],
    ['oneOfText(47 values)', one(many), `${ONE_OF}${firstFive} ${fillLocal(x82, { n: '42' })}`],
    ['oneOfText([1, 2])', one([1, 2]), `${ONE_OF}1${OR}2`],
    ['oneOfText([null, "x"])', one([null, 'x']), `${ONE_OF}null${OR}${Q('x')}`],
  ], wrong);
  const long = check(C.word, S.word, 'fails', null, [F.enumOf(`${WT}.2`, many, 'goldenRetriever', '#/properties/word/properties/wordTypes/items/enum')]);
  let got;
  try { got = M.reasonsOf(long, answerOf([long]), WORDS); } catch (err) { got = `threw ${err.message}`; }
  const want = [R('RS6', { path: `${WT}.2`, value: `${ONE_OF}${firstFive} ${fillLocal(x82, { n: '42' })}`, 'what it holds': Q('goldenRetriever') }, { mono: ['path'] })];
  if (!same(got, want)) wrong.push(`an enum of 47 gives reasons ${show(got)}, want ${show(want)}`);
  assert(wrong.length === 0, `WL19: ${wrong.join('; ')} (${ADR} Decision 5: "{value} for an enum: "one of", then its values, with "or" before the last. Past five values: the first five, then X82" (a words gap), and Decision 9, case 2; ${PLAN_WORD}, oneOfText)`);
});

/** What WORDS must gain, read from the words file (ADR Decision 8; the plan, "The words"). */
function expectedWords() {
  const strings = {
    K5: 'Kind line', K6: 'Kind line', T2: 'Sentence',
    X36: 'Exact text', X39: 'Exact text', X83: 'Exact text', X99: 'Exact text', X131: 'Exact text', X133: 'Exact text',
    X134: 'Exact text', X135: 'Exact text', X136: 'Exact text', L19: 'Exact text',
    RS1: 'Sentence', RS2: 'Sentence', RS3: 'Sentence', RS4: 'Sentence', RS5: 'Sentence', RS8: 'Sentence', RS10: 'Sentence', RS11: 'Sentence',
    RL1: 'Line', RL4: 'Line', RL5: 'Line', RL6: 'Line',
  };
  const lists = { X104: 'Exact text', X130: 'Exact text', X137: 'Exact text', RS6: 'Sentence', RS7: 'Sentence' };
  const out = {};
  for (const [id, col] of Object.entries(strings)) {
    const q = words(id, col);
    assert(q.length === 1, `the words file's ${id} holds one string in its "${col}" column; it holds ${q.length}: ${show(q)}; the words file changed`);
    out[id] = q[0];
  }
  for (const [id, col] of Object.entries(lists)) {
    const q = words(id, col);
    assert(q.length === 2, `the words file's ${id} holds two strings in its "${col}" column; it holds ${q.length}: ${show(q)}; the words file changed`);
    out[id] = q;
  }
  return out;
}

test('WL20: WORDS holds each id of Decision 8 as its row in the words file holds it, slots and bold marks kept: K5, K6, T2, X36, X39, X83, X99, X131, X133 to X136, L19, RS1 to RS5, RS8, RS10, RS11, RL1, RL4, RL5 and RL6 as strings, X104, X130, X137, RS6 and RS7 as lists in the file\'s order; RL2 added by story 8', () => {
  const want = expectedWords();
  const { WORDS } = wordsLib('WL20');
  const wrong = [];
  const missing = Object.keys(want).filter((id) => !(id in WORDS));
  if (missing.length) wrong.push(`WORDS has no ${missing.join(', ')}`);
  for (const [id, value] of Object.entries(want)) {
    if (id in WORDS && !same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)} (words file line ${rowOf(id).line})`);
  }
  assert(wrong.length === 0, `WL20: ${wrong.join('; ')} (${ADR} Decision 8: "WORDS gains, each by its id and verbatim"; ${PLAN_WORDS})`);
});

/** The story's quoted strings that carry an id, as "..." (X85). */
function storyQuotes(id) {
  assert(fs.existsSync(STORY_MD), `the story ${path.relative(ROOT, STORY_MD)} is missing; WL21 reads FILLS' values from its criteria`);
  const md = fs.readFileSync(STORY_MD, 'utf8');
  return [...new Set([...md.matchAll(new RegExp(`"([^"]*)" \\(${id}\\)`, 'g'))].map((m) => m[1]))];
}

test('WL21: FILLS gains thisWord, the fill of the story\'s "Reading this word…" (X85) and "The Explorer could not read this word." (X43), and wordConcepts, the fill of its other X43, "The Explorer could not read the concepts this word belongs to."', () => {
  const x85 = storyQuotes('X85');
  const x43 = storyQuotes('X43');
  assert(x85.length === 1, `WL21: the story quotes one X85 string; it quotes ${show(x85)}`);
  assert(x43.length === 2, `WL21: the story quotes two X43 strings; it quotes ${show(x43)}`);
  const thisWord = slotValue(words('X85')[3], 'name', x85[0], 'WL21, X85');
  const fills43 = x43.map((s) => slotValue(words('X43')[0], 'name', s, 'WL21, X43'));
  assert(fills43.includes(thisWord), `WL21: the story's X85 and one of its X43 fill the same words; they fill ${show(thisWord)} and ${show(fills43)}`);
  const wordConcepts = fills43.find((f) => f !== thisWord);
  const M = load('WL21', 'explorerWords', `${ADR} Decision 8`);
  const wrong = [];
  for (const [k, v] of [['thisWord', thisWord], ['wordConcepts', wordConcepts]]) {
    if (!M.FILLS || M.FILLS[k] !== v) wrong.push(`FILLS.${k} is ${show(M.FILLS && M.FILLS[k])}, want ${show(v)}`);
  }
  if (!wrong.length) {
    if (M.fill(M.WORDS.X85[3], { name: M.FILLS.thisWord }) !== x85[0]) wrong.push(`X85's fourth form with FILLS.thisWord does not read the story's ${show(x85[0])}`);
    for (const [k, s] of [['thisWord', x43.find((q) => q.endsWith(`${thisWord}.`))], ['wordConcepts', x43.find((q) => q.endsWith(`${wordConcepts}.`))]]) {
      if (M.fill(M.WORDS.X43, { name: M.FILLS[k] }) !== s) wrong.push(`X43 with FILLS.${k} does not read the story's ${show(s)}`);
    }
  }
  assert(wrong.length === 0, `WL21: ${wrong.join('; ')} (${ADR} Decision 8: "FILLS gains thisWord ("this word") ... and wordConcepts ("the concepts this word belongs to")"; ${PLAN_WORDS})`);
});

test('WL22: wordOutcome(status, body) reads the page read\'s answer as pageOutcome reads the concept page\'s: refused for 401 and 403; not-found only for a 404 unknown-node, or a 400 invalid-input naming the input node; word for a 200 with a concept, not-word for a 200 with none; failed for anything else, a 404 with no code or another code, and a 400 naming another input or with another code among them (review round 1, Non-blocking 1)', () => {
  const M = wordLib('WL22', 'wordOutcome');
  const ok = (concepts) => ({ success: true, data: { node: { tapestryKey: key(900) }, pov: 'everyone', concepts, validationNodes: [] } });
  const says = (concepts, isWord) => ({ success: true, data: { ...ok(concepts).data, isWord } });
  const cases = [
    [401, null, 'refused'],
    [403, { success: false, code: 'not-allowed' }, 'refused'],
    [404, { success: false, code: 'unknown-node', error: 'x' }, 'not-found'],
    [404, { success: false, code: 'unknown-node', error: 'x', input: 'node' }, 'not-found'],
    [400, { success: false, code: 'invalid-input', input: 'node', error: 'x' }, 'not-found'],
    // Review round 1, Non-blocking 1: a route that never loaded answers 404 with no code, which says nothing of the word.
    [404, null, 'failed'],
    [404, { success: false, error: 'Not found' }, 'failed'],
    [404, { success: false, code: 'unknown-concept', error: 'x' }, 'failed'],
    [400, { success: false, code: 'invalid-input', input: 'pov', error: 'x' }, 'failed'],
    [400, { success: false, code: 'unknown-input', input: 'from', error: 'x' }, 'failed'],
    [400, { success: false, code: 'missing-input', input: 'node', error: 'x' }, 'failed'],
    [400, null, 'failed'],
    [200, ok([{ tapestryKey: C.dog.tapestryKey, name: 'dog' }]), 'word'],
    [200, ok([{ tapestryKey: C.conceptHeader.tapestryKey, name: 'concept header' }, { tapestryKey: C.word.tapestryKey, name: 'word' }]), 'word'],
    [200, ok([]), 'not-word'],
    // Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decision 6): the answer's isWord decides, since the
    // concepts atom and tapestry value make no word; an answer without it reads as before.
    [200, says([{ tapestryKey: key(901), name: 'atom' }], false), 'not-word'],
    [200, says([{ tapestryKey: C.dog.tapestryKey, name: 'dog' }, { tapestryKey: key(902), name: 'tapestry value' }], true), 'word'],
    [200, says([], false), 'not-word'],
    [200, { success: true, data: {} }, 'failed'],
    [200, null, 'failed'],
    [500, null, 'failed'],
    [502, { success: false, code: 'neo4j-unavailable' }, 'failed'],
    [0, null, 'failed'],
  ];
  const wrong = [];
  for (const [status, body, want] of cases) {
    let got;
    try { got = M.wordOutcome(status, body); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`wordOutcome(${status}, ${show(body)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `WL22: ${wrong.join('; ')} (${ADR} Decision 5: "wordOutcome(status, body): the page read's outcomes, as pageOutcome gives the concept page's", and Decision 9, case 4; review round 1, Non-blocking 1: not-found only from unknown-node, or invalid-input naming node; ${PLAN_WORD}, wordOutcome)`);
});

test('WL23: orderChecks(validationNodes, checks) gives a list as long as the rows: for each row the check whose schema\'s tapestryKey and concept\'s tapestryKey equal the row\'s, null for a row with none, a check no row names left out; one JSON Schema node under two concepts is two rows, each with its own concept\'s check (review round 1, Non-blocking 2)', () => {
  const M = wordLib('WL23', 'orderChecks');
  const rows = [vnRow(S.irishSetter, C.irishSetter), vnRow(S.dog, C.dog), vnRow(S.animal, C.animal), vnRow(S.word, C.word)];
  const ch = {
    irishSetter: check(C.irishSetter, S.irishSetter, 'fails', null, [F.required('irishSetter', 'coatColor', '#/properties/irishSetter/required')]),
    dog: check(C.dog, S.dog, 'passes'),
    animal: check(C.animal, S.animal, 'passes'),
    word: check(C.word, S.word, 'passes'),
    other: check(C.graph, S.graph, 'passes'),
  };
  // check-node answers by concept name: animal, dog, irish setter, word.
  const byName = [ch.animal, ch.dog, ch.irishSetter, ch.word];
  // One JSON Schema node that points to the headers of dog and animal: list-validation-nodes gives two rows, check-node two
  // checks, animal's first by concept name (ADR Decision 2: "Every JSON Schema node is a row").
  const shared = schemaNode(111, 'JSON schema shared by dogs and animals');
  const sharedRows = [vnRow(shared, C.dog), vnRow(shared, C.animal)];
  const sharedDog = check(C.dog, shared, 'fails', null, [F.required('dog', 'name', '#/properties/dog/required')]);
  const sharedAnimal = check(C.animal, shared, 'passes');
  const cases = [
    ['spot, the checks by concept name', rows, byName, [ch.irishSetter, ch.dog, ch.animal, ch.word]],
    ['a row whose check is missing, and a check no row names', rows, [ch.other, ch.word, ch.irishSetter], [ch.irishSetter, null, null, ch.word]],
    ['no check', rows, [], [null, null, null, null]],
    ['no row', [], byName, []],
    ['one JSON Schema node under dog and animal: each row its own concept\'s check, though animal\'s comes first (review round 1, Non-blocking 2)',
      sharedRows, [sharedAnimal, sharedDog], [sharedDog, sharedAnimal]],
    ['a check of the row\'s JSON Schema node for another concept is no check of that row (review round 1, Non-blocking 2)',
      [vnRow(shared, C.dog)], [sharedAnimal], [null]],
  ];
  const label = (c) => (c ? `${c.schema && c.schema.name} for ${c.concept && c.concept.name}` : null);
  const wrong = [];
  for (const [what, vn, checks, want] of cases) {
    let got;
    try { got = M.orderChecks(vn, checks); } catch (err) { wrong.push(`${what}: orderChecks threw ${err.message}`); continue; }
    if (!same(got, want)) wrong.push(`${what}: orderChecks gives ${show(Array.isArray(got) ? got.map(label) : got)}, want ${show(want.map(label))}`);
  }
  assert(wrong.length === 0, `WL23: ${wrong.join('; ')} (${ADR} Decision 1: "the page places their rows by key", Decision 2: "Every JSON Schema node is a row", and Decision 7, "A row": "A row whose check the marks read does not hold ... reads No mark"; review round 1, Non-blocking 2: match the concept too; ${PLAN_WORD}, orderChecks)`);
});

test('WL24: a value slot whose value is a list or an object is in mono, as JSON (ADR Decision 5: "a list or an object as JSON in mono"): RS6\'s {what it holds} for an enum against a list or an object and for a const against an empty list, its {value} for a const whose constant is an object or a list; a text, a number, true, false or null stays plain; RS2\'s path and RS3\'s name stay in mono; sentenceOf renders each such slot as a part of its own in mono (review round 1, Blocking 1)', () => {
  const M = wordLib('WL24', 'reasonsOf', 'sentenceOf');
  const { WORDS } = wordsLib('WL24', 'RS2', 'RS3', 'RS6', 'X82');
  const at = (field, kw) => `#/properties/dog/properties/${field}/${kw}`;
  const R6 = (fills, mono, form = 0) => R('RS6', fills, { form, mono });
  const cases = [
    // A list or an object as JSON: in mono.
    ['an enum against a list', F.enumOf('dog.tags', ['a', 'b'], ['a', 'b'], at('tags', 'enum')),
      R6({ path: 'dog.tags', value: `${ONE_OF}${Q('a')}${OR}${Q('b')}`, 'what it holds': '["a","b"]' }, ['path', 'what it holds'])],
    ['an enum against an object', F.enumOf('dog.owner', ['ann', 'bob'], { name: 'Ann' }, at('owner', 'enum')),
      R6({ path: 'dog.owner', value: `${ONE_OF}${Q('ann')}${OR}${Q('bob')}`, 'what it holds': '{"name":"Ann"}' }, ['path', 'what it holds'])],
    ['a const against an empty list', F.constOf(WT, 'word', [], thenConst(1)),
      R6({ path: WT, value: Q('word'), 'what it holds': '[]' }, ['path', 'what it holds'])],
    ['a const whose constant is an object, against an object', F.constOf('dog.owner', { name: 'Ann' }, { name: 'Bob' }, at('owner', 'const')),
      R6({ path: 'dog.owner', value: '{"name":"Ann"}', 'what it holds': '{"name":"Bob"}' }, ['path', 'value', 'what it holds'])],
    ['a const whose constant is an object, against a text', F.constOf('dog.owner', { name: 'Ann' }, 'Ann', at('owner', 'const')),
      R6({ path: 'dog.owner', value: '{"name":"Ann"}', 'what it holds': Q('Ann') }, ['path', 'value'])],
    ['a const whose constant is a list, against a list: the second form, its items in words', F.constOf(WT, ['word', 'dog'], ['word', 'cat'], '#/properties/word/properties/wordTypes/const'),
      R6({ path: WT, value: '["word","dog"]', items: `${Q('word')} and ${Q('cat')}` }, ['path', 'value'], 1)],
    // A text, a number, true, false or null: plain.
    ['a const against a text', F.constOf('dog.kind', 'dog', 'cat', at('kind', 'const')),
      R6({ path: 'dog.kind', value: Q('dog'), 'what it holds': Q('cat') }, ['path'])],
    ['a const against a number', F.constOf('dog.legs', 4, 3, at('legs', 'const')),
      R6({ path: 'dog.legs', value: '4', 'what it holds': '3' }, ['path'])],
    ['a const true against false', F.constOf('dog.good', true, false, at('good', 'const')),
      R6({ path: 'dog.good', value: 'true', 'what it holds': 'false' }, ['path'])],
    ['a const against nothing held (null)', F.constOf('dog.name', 'Rex', null, at('name', 'const')),
      R6({ path: 'dog.name', value: Q('Rex'), 'what it holds': 'null' }, ['path'])],
    ['an enum against a number', F.enumOf('dog.legs', [3, 4], 5, at('legs', 'enum')),
      R6({ path: 'dog.legs', value: `${ONE_OF}3${OR}4`, 'what it holds': '5' }, ['path'])],
    ['an enum against a text', F.enumOf('dog.size', ['small', 'large'], 'huge', at('size', 'enum')),
      R6({ path: 'dog.size', value: `${ONE_OF}${Q('small')}${OR}${Q('large')}`, 'what it holds': Q('huge') }, ['path'])],
    // The path and the name, as before.
    ['RS2, the path', F.required('graph', 'graphType', '#/properties/graph/required'), R('RS2', { path: 'graph.graphType' }, { mono: ['path'] })],
    ['RS3, the name', F.required('', 'relationship', '#/required'), R('RS3', { name: 'relationship' }, { mono: ['name'] })],
  ];
  const wrong = [];
  for (const [what, finding, want] of cases) {
    const c = check(C.dog, S.dog, 'fails', null, [finding]);
    let got;
    try { got = M.reasonsOf(c, answerOf([c]), WORDS); } catch (err) { wrong.push(`${what}: reasonsOf threw ${err.message}`); continue; }
    if (!same(monoSorted(got), monoSorted([want]))) {
      const g = Array.isArray(got) && got[0] ? got[0] : {};
      wrong.push(`${what}: mono ${show(g.mono)}, want ${show(want.mono)}${same({ ...g, mono: null }, { ...want, mono: null }) ? '' : `; reasonsOf gave ${show(got)}, want ${show([want])}`}`);
      continue;
    }
    // sentenceOf over the reason reasonsOf gave: each such slot a part of its own in mono.
    const entry = WORDS[want.id];
    const template = Array.isArray(entry) ? entry[want.form] : entry;
    let parts;
    try { parts = norm(M.sentenceOf(got[0], WORDS)); } catch (err) { wrong.push(`${what}: sentenceOf threw ${err.message}`); continue; }
    const wantParts = partsOf(template, want.fills, want.mono);
    if (!same(parts, wantParts)) wrong.push(`${what}: sentenceOf gives ${show(parts)}, want ${show(wantParts)}`);
  }
  assert(wrong.length === 0, `WL24: ${wrong.join('; ')} (${ADR} Decision 5, "The fills": "A value: a string in curly quotes, “word”; a number, true, false or null as JSON; a list or an object as JSON in mono"; review round 1, Blocking 1; ${PLAN_WORD}, mono)`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('WL25 [ADR tapestry-explorer-finish/0006]: a word whose prepared copy is missing says what is known: the word is in the graph, the copy is missing, its details cannot be shown or checked here, and that does not mean the word is wrong. None of its sentences names a store, a build or the Dashboard, and no line says the Explorer only reads', () => {
  const { WORDS: w } = wordsLib('WL25', 'RS4', 'RS5', 'RL1', 'RL6', 'CH258');
  for (const id of ['RS4', 'RS5']) {
    for (const part of ['is saved in the graph', 'prepared copy|last prepared on \\{date\\}', 'is missing', 'cannot be shown or checked here', 'That does not mean the word is wrong\\.$']) {
      assert(new RegExp(part).test(w[id]), `${id} says ${part}; got ${show(w[id])}`);
    }
  }
  assert(/may still be preparing/.test(w.RL1), `RL1 says the copy may be on its way; got ${show(w.RL1)}`);
  const all = [w.RS4, w.RS5, w.RL1, w.RL6, ...w.CH258];
  for (const s of all) assert(!/LMDB|Tapestry JSON|\bbuil[dt]|Dashboard|Explorer only reads/i.test(s), `no store, build or Dashboard; got ${show(s)}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #5: one word's marks, reasons, words and address under src/lib${NL}`);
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
