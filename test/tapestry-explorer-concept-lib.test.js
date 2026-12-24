'use strict';
/**
 * tapestry-explorer-read #3, #4 and #7: the concept page's pure modules under src/lib, the words they hold, and the
 * links the Concepts table's "Sits under" cells carry.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *
 * Story 4 extends this suite with the cell words of the Properties, Core nodes and Relationships tables:
 *
 * Story: engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md
 *
 * Stack-free. The modules load under node; the words come from product-team/guides/tapestry-explorer-design-words.md,
 * read and parsed at run time, so no expected string is retyped where the words file holds it. B31's role words come
 * from product-team/guides/tapestry-explorer-design-guide.md the same way. One string comes from story 4's plan: the
 * singular form of X119 that the words file lacks (ADR 0004 Decision 10, case 5).
 *
 *   CL1     src/lib/explorerAddress.js and explorerConcept.js are plain CommonJS with no require and no import
 *   CA1     explorerAddress: CONCEPTS_PATH, TABS, conceptPath and tabOf (ADR Decision 5). Story 4 changes it: TABS
 *           gains properties, core and relationships, and each new tab's address reads back to it (ADR 0004
 *           Decision 4)
 *   CW1     WORDS.X85 holds X85's four strings and WORDS.X79 X79's six (ADR Decision 10)
 *   CW2     WORDS gains this story's ids verbatim
 *   CW3     FILLS gains thisConcept, under, tapestries, elementsOf, setsOf and the two tables' nouns; story 1's stay
 *   CW4     within(template, slot, inner) puts an inner template in a slot, its marks and slots kept
 *   CC1     countWords: X94 and W6, thousands with a comma
 *   CC2     namesLine: X93's second string, or the half of it the header holds, or null
 *   CC3     underLines: X96 for each step, then X97 for outside and under-none, X88 for is-word
 *   CC4     moreWords: the first two names, then X82
 *   CC5     pageOutcome: the four outcomes of Decision 7, a refusal for the gate, and a failure; a malformed key
 *           (400 invalid-input on concept) is not-found (review round 1, Blocking 2)
 *   CC6     byName: names A to Z without case, then as written, then tapestryKey, a row with no name last
 *   CS1     sitsUnderParts gives each bold concept name its tapestryKey, and the bold "word" the answer's word
 *   CC7     underLines gives each bold name of another concept its tapestryKey, and the bold "word" of X97 the
 *           answer's word; this concept's name and X88's "word" carry none (review round 1, Blocking 1)
 *
 * Story 4 (ADR 0004 Decisions 6 to 10; the plan's "Names this plan fixes"):
 *
 *   CW5     WORDS gains CP5 to CP7, X112 to X120, X122 and X123 verbatim, L20's eight forms, X81 and X119one
 *   CW6     FILLS gains propertiesOf, coreNodesOf, relationshipsOf and the nouns of two tables; within puts each of
 *           the three in X85's fourth form and in X43
 *   CC8     typeCell: X117's seven words, a word outside X117, and null
 *   CC9     requiredWords: X118's Yes and No, and an empty cell for null
 *   CC10    valuesFromParts: concepts as linked parts, a set with no concept as plain text, X84 for a null name,
 *           X118's "No concept" for none
 *   CC11    listedByWords: X113's words by role, a further graph by its own name or X84, the class thread for none
 *   CC12    ROLE_WORDS from B31, coreRows with a doubled and a missing role, and NOT_SET from X123
 *   CC13    propertyNotes: X120 then X119, X119one for one field, X120 only for one primary row
 *   CC14    openingTypes: every type the rows hold except HAS_ELEMENT, once each, A to Z
 *   CC15    the page's roles, behind coreRows and ROLE_WORDS, are _concepts.js's ROLES in order, read from its source
 *           text so no server module loads (story 4's review round 1, Non-blocking 3)
 *
 * Story 4's review round 1 added CC15. It guards the page's copy of the roles, so it passes now.
 *
 * Story 7 extends this suite with the marks of a concept's Elements table (ADR 0007 Decisions 5 and 7; the plan's
 * "The pure module" and "The words"):
 *
 * Story: engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.test-plan.md
 *
 *   CC16    cellCheck(checks, conceptKey): among this concept's checks in the order given, the first fail, else the
 *           first that could not be checked, else the first pass, else null; another concept's checks left out
 *   CC17    markRank(mark): 0 for fails, 1 for unchecked, 2 for passes, null for anything else
 *   CC18    markCounts(rows, marks): { all, passes, fails, unchecked } over every row; a row with no mark under all alone
 *   CC19    nextBatch(keys, shown, asked, size): the rows on screen first, then the rest in name order; nothing in
 *           asked, nothing twice, at most size; empty when every key is asked
 *   CC20    stripLine(total, missing): { id: 'X37' } when no mark arrived, else X38 with { m, n }
 *   CC21    WORDS gains CP3, X37, X38, X105, X110 and X111, and X103, X106 and X243 as lists, verbatim
 *
 * The checks CC16 hands cellCheck are in check-node's CHECK shape (src/operations/catalog/graph/check-node.js): { schema,
 * concept: { tapestryKey, name, key }, outcome, cause, problem, findings }. markCounts' `marks` is read both ways the
 * plan's words allow ("maps a key to its mark"): the suite passes a Map that also holds each key as its own property, so
 * a Map read and a plain-object read both see the same marks.
 *
 * EXPECTED NOW (story 7, pre-implementation): CC16 to CC21 FAIL. CC16 to CC20 stop at their first check: explorerConcept.js
 * exports none of cellCheck, markRank, markCounts, nextBatch and stripLine (ADR 0007 Decision 5). CC21 fails because
 * WORDS holds none of CP3, X37, X38, X103, X105, X106, X110, X111 and X243 (Decision 7). Every message names what is
 * missing, with the ADR decision and the plan's line. Every test from stories 3 and 4 PASSES.
 *
 * EXPECTED NOW (story 4 pre-implementation): CA1, CW5, CW6 and CC8 to CC14 FAIL. CA1 fails because TABS holds three
 * tabs and tabOf reads properties, core and relationships as null. CW5 fails because WORDS holds none of story 4's
 * ids, L20 holds two forms, and X81 and X119one are missing. CW6 fails because FILLS holds none of the seven new keys.
 * CC8 to CC14 fail because explorerConcept.js exports none of typeCell, requiredWords, valuesFromParts, listedByWords,
 * ROLE_WORDS, coreRows, NOT_SET, propertyNotes and openingTypes. Every message names what is missing, with the ADR
 * decision and the plan's line. Every test from story 3 other than CA1 PASSES.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);
const ELLIPSIS_CP = 0x2026;
// Story 4.
const GUIDE_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-guide.md');
const ADR4 = 'ADR tapestry-explorer-read/0004';
const PLAN4 = 'story 4\'s test plan, "Names this plan fixes"';
// The singular form of X119 that the words file lacks. Story 4's plan gives it, from ADR 0004 Decision 10, case 5.
const X119_ONE = 'The JSON Schema of the concept **{concept}** also names 1 field that has no property node: {names}.';
// _concepts.js' ROLES, the core roles in their order. Story 4's plan fixes these names.
const ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const HAS_ELEMENT = 'HAS_ELEMENT';
// The server's list of core roles, read as text (CC15): the test loads no server module.
const CONCEPTS_JS = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');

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

// ── the modules ──
function lib(id, name, ...fns) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${ADR} Implementation notes, Page)`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const f of fns) assert(typeof M[f] === 'function', `${id}: src/lib/${name}.js exports ${f}() (${PLAN})`);
  return M;
}

/**
 * A module with what story 4 adds to it. Each wanted name ending in "()" must be a function; any other must be
 * defined. A missing one fails with its name, the ADR decision and the plan's line.
 */
function lib4(id, name, decision, ...wanted) {
  const M = lib(id, name);
  for (const w of wanted) {
    const fn = w.endsWith('()');
    const k = fn ? w.slice(0, -2) : w;
    const ok = fn ? typeof M[k] === 'function' : M[k] !== undefined;
    assert(ok, `${id}: src/lib/${name}.js does not export ${w} yet (${ADR4} ${decision}; ${PLAN4}, src/lib/${name}.js)`);
  }
  return M;
}

// ── the words file, parsed at run time (as test/tapestry-explorer-lib.test.js parses it) ──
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
function cell(id, column) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  return r.cells[column];
}
function words(id, column = 'Exact text') {
  const q = quoted(cell(id, column));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
/** Parts with empty ones dropped and neighbours of the same weight joined, each as { text, bold }. */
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
const marked = (s) => norm(String(s).split('**').map((text, i) => ({ text, bold: i % 2 === 1 })));
const fillLocal = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(v), template);
const plain = (s) => String(s).split('**').join('');

/** What WORDS must gain, read from the words file. */
function expectedWords() {
  return {
    K3: { kind: words('K3', 'Kind line')[0] },
    L4: words('L4', 'Accessible name')[0],
    W6: words('W6', 'Words'),
    X49: words('X49')[0],
    X50: words('X50')[0],
    X51: words('X51'),
    X79: words('X79'),
    X82: words('X82')[0],
    X85: words('X85'),
    X93: words('X93'),
    X94: words('X94'),
    X95: words('X95')[0],
    X96: words('X96')[0],
    X97: words('X97')[0],
    X98: words('X98'),
    X100: words('X100')[0],
    X102: words('X102'),
    X107: words('X107')[0],
    X108: words('X108')[0],
    X121: words('X121'),
    X148: words('X148')[0],
    X177: words('X177'),
    X183: words('X183'),
    CP4: words('CP4', 'Caption')[0],
  };
}

/** What WORDS gains in story 4, read from the words file (ADR 0004 Decision 9). A row with several strings is a list. */
function expectedWords4() {
  return {
    CP5: words('CP5', 'Caption')[0],
    CP6: words('CP6', 'Caption')[0],
    CP7: words('CP7', 'Caption')[0],
    X112: words('X112'),
    X113: words('X113'),
    X114: words('X114')[0],
    X115: words('X115')[0],
    X116: words('X116'),
    X117: words('X117'),
    X118: words('X118'),
    X119: words('X119')[0],
    X120: words('X120')[0],
    X122: words('X122'),
    X123: words('X123')[0],
    L20: words('L20'),
    X81: words('X81')[0],
  };
}

/**
 * B31's eight role words, from the design guide's Core nodes line: "Eight rows in this order: concept header, ...".
 * The guide is binding at review, so the suite reads them there.
 */
function b31RoleWords() {
  const md = fs.readFileSync(GUIDE_MD, 'utf8');
  const line = md.split(NL).find((l) => l.startsWith('- Core nodes. Caption CP6'));
  assert(line, 'the design guide holds no B31 line that starts "- Core nodes. Caption CP6"; the guide changed');
  const m = /Eight rows in this order: ([^.]+)\./.exec(line);
  assert(m, `the design guide's B31 Core nodes line names no "Eight rows in this order: ..."; it reads ${show(line)}`);
  const list = m[1].split(', ');
  assert(list.length === 8, `the design guide's B31 names 8 roles; it names ${list.length}: ${show(list)}`);
  return list;
}

/** Story 4's ids: tapestryKeys shaped as UUIDs, and the nodes and rows a concept's tables hold. */
const key = (n) => `0a1b2c3d-0000-4000-8000-${String(n).padStart(12, '0')}`;
const end = (n, name) => ({ tapestryKey: key(n), name });
/** dog's nodes, named as the owner's instance names them (the story's check figures). */
const DOG = {
  header: end(1, 'dog'),
  superset: end(2, 'superset for the concept of dogs'),
  schema: end(3, 'JSON schema for the concept of dogs'),
  primary: end(4, 'primary property for the concept of dogs'),
  properties: end(5, 'properties for the concept of dogs'),
  treeGraph: end(6, 'property tree graph for the concept of dogs'),
  conceptGraph: end(7, 'concept graph for the concept of dogs'),
  coreGraph: end(8, 'core nodes graph for the concept of dogs'),
  rover: end(9, 'Rover'),
};
const listedIn = (role, node) => ({ role, tapestryKey: node.tapestryKey, name: node.name });
const rel = (type, from, to, listedBy) => ({ type, from, to, listedBy, classThread: listedBy.length === 0 || type === 'IS_THE_CONCEPT_FOR' });
/** dog's nine Relationships rows, as list-concept-relationships answers them: by type, then the from key, then the to key. */
function dogRelationships() {
  const core = listedIn('coreNodesGraph', DOG.coreGraph);
  return [
    rel(HAS_ELEMENT, DOG.superset, DOG.rover, []),
    rel('IS_A_PROPERTY_OF', DOG.primary, DOG.schema, [listedIn('propertyTreeGraph', DOG.treeGraph)]),
    rel('IS_THE_CONCEPT_FOR', DOG.header, DOG.superset, [listedIn('conceptGraph', DOG.conceptGraph), core]),
    rel('IS_THE_CONCEPT_GRAPH_FOR', DOG.conceptGraph, DOG.header, [core]),
    rel('IS_THE_CORE_GRAPH_FOR', DOG.coreGraph, DOG.header, [core]),
    rel('IS_THE_JSON_SCHEMA_FOR', DOG.schema, DOG.header, [core]),
    rel('IS_THE_PRIMARY_PROPERTY_FOR', DOG.primary, DOG.header, [core]),
    rel('IS_THE_PROPERTIES_SET_FOR', DOG.properties, DOG.header, [core]),
    rel('IS_THE_PROPERTY_TREE_GRAPH_FOR', DOG.treeGraph, DOG.header, [core]),
  ];
}
/** A Properties row, as list-properties answers it. */
const propertyRow = (n, name, primary = false) => ({
  address: null, author: null, name, own: true, tapestryKey: key(n),
  primary, parents: [], type: null, required: null, description: null, valuesFrom: [],
});
/** A Core nodes row, as list-core-nodes answers it. */
const coreNode = (role, node, labels) => ({ role, address: null, author: null, name: node.name, own: true, tapestryKey: node.tapestryKey, labels });

/** The source with comments taken out. */
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

// ── CL ──
test('CL1: src/lib/explorerAddress.js and explorerConcept.js are plain CommonJS: module.exports, no require and no import, so the browser takes each through its @tapestry/* alias', () => {
  const wrong = [];
  for (const name of ['explorerAddress', 'explorerConcept']) {
    const file = path.join(LIB_DIR, `${name}.js`);
    if (!fs.existsSync(file)) { wrong.push(`src/lib/${name}.js does not exist yet`); continue; }
    const code = codeOf(fs.readFileSync(file, 'utf8'));
    if (!/module\.exports\s*=/.test(code)) wrong.push(`${name}.js has no module.exports`);
    if (/\brequire\s*\(/.test(code)) wrong.push(`${name}.js requires a module`);
    if (/^\s*(import|export)\b/m.test(code)) wrong.push(`${name}.js is an ES module`);
  }
  assert(wrong.length === 0, `CL1: ${wrong.join('; ')} (${ADR} Implementation notes, Page: "pure CommonJS, each with its alias")`);
});

// ── CA ──
test('CA1: explorerAddress holds CONCEPTS_PATH /explorer/concepts and TABS overview, elements, sets, properties, core, relationships, pictures, graphical and health-audit; conceptPath(key, tab) spells each tab\'s address; tabOf reads each tab back from its address, an empty segment as overview and an unknown one as null', () => {
  const A = lib('CA1', 'explorerAddress', 'conceptPath', 'tabOf');
  const k = key(1);
  const base = `/explorer/concept/${k}`;
  const tabs = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships', 'pictures', 'graphical', 'health-audit'];
  const wrong = [];
  if (A.CONCEPTS_PATH !== '/explorer/concepts') wrong.push(`CONCEPTS_PATH is ${show(A.CONCEPTS_PATH)}`);
  if (!same(A.TABS, tabs)) wrong.push(`TABS is ${show(A.TABS)}, want ${show(tabs)}`);
  const paths = [[[k], base], [[k, 'overview'], base], ...tabs.slice(1).map((t) => [[k, t], `${base}/${t}`])];
  for (const [args, want] of paths) {
    const got = A.conceptPath(...args);
    if (got !== want) wrong.push(`conceptPath(${args.map(show).join(', ')}) is ${show(got)}, want ${show(want)}`);
  }
  const segments = [
    [undefined, 'overview'], ['', 'overview'], [null, 'overview'],
    ...tabs.slice(1).map((t) => [t, t]),
    ['Properties', null], ['core-nodes', null], ['Elements', null], ['nope', null],
  ];
  for (const [seg, want] of segments) {
    const got = A.tabOf(seg);
    if (got !== want) wrong.push(`tabOf(${show(seg)}) is ${show(got)}, want ${show(want)}`);
  }
  // Opening a tab's address again opens the same tab (B24): its last segment reads back to the tab.
  for (const t of tabs.slice(1)) {
    const at = A.conceptPath(k, t);
    const back = A.tabOf(String(at).split('/').pop());
    if (back !== t) wrong.push(`the address ${show(at)} reads back as ${show(back)}, want ${show(t)}`);
  }
  assert(wrong.length === 0, `CA1: ${wrong.join('; ')} (${ADR4} Decision 4: TABS becomes ${show(tabs)}; ${PLAN4}, src/lib/explorerAddress.js; ${ADR} Decision 5)`);
});

// ── CW ──
test('CW1: WORDS.X85 holds X85\'s four strings and WORDS.X79 X79\'s six, as WORDS.X40 holds two', () => {
  const { WORDS } = lib('CW1', 'explorerWords');
  assert(same(WORDS.X85, words('X85')) && WORDS.X85.length === 4, `WORDS.X85 is X85's four strings (${ADR} Decision 10); got ${show(WORDS.X85)}`);
  assert(same(WORDS.X79, words('X79')) && WORDS.X79.length === 6, `WORDS.X79 is X79's six strings (${ADR} Decision 10); got ${show(WORDS.X79)}`);
});

test('CW2: WORDS gains K3 as { kind } (its sentence removed at the owner\'s word, 2026-12-20), L4, W6, X49 to X51, X82, X93 to X98, X100, X102, X107, X108, X121, X148, X177, X183 and CP4, each as the words file holds it, bold marks and slots kept', () => {
  const { WORDS } = lib('CW2', 'explorerWords');
  const wrong = [];
  for (const [id, value] of Object.entries(expectedWords())) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)}`);
  }
  assert(wrong.length === 0, `CW2: ${wrong.length} value(s) differ from the words file: ${wrong.join('; ')} (${ADR} Decision 10)`);
});

test('CW3: FILLS gains thisConcept, under, tapestries (X43\'s own example), elementsOf (X85\'s third form without "Reading " and the ellipsis), setsOf, and the nouns element, elements, set and sets; story 1\'s and story 2\'s fills keep their values', () => {
  const x85 = words('X85')[2];
  assert(x85.startsWith('Reading ') && x85.codePointAt(x85.length - 1) === ELLIPSIS_CP, `the words file's X85 third string starts with "Reading " and ends in U+2026; it reads ${show(x85)}`);
  // The cell quotes "the" before its example, so the example is the quoted string that names tapestries (corrected at
  // Implementation, story #3's Deviations).
  const example = quoted(cell('X43', 'Fill slots')).find((q) => q.includes('tapestries'));
  assert(example === 'the tapestries that list this concept', `X43's Fill slots give "the tapestries that list this concept" as their example; got ${show(example)}`);
  const things = cell('X80', 'Fill slots');
  assert(/\belement\b/.test(things) && /\bset\b/.test(things), `X80's Fill slots name element and set; got ${show(things)}`);
  const want = {
    thisConcept: 'this concept',
    under: 'the concepts this concept sits under',
    tapestries: example,
    elementsOf: x85.slice('Reading '.length, -1),
    setsOf: 'the sets of the concept **{concept}**',
    elementThing: 'element',
    elementThings: 'elements',
    setThing: 'set',
    setThings: 'sets',
    concepts: words('X85')[0].slice('Reading '.length, -1),
    counts: words('B34', 'Words')[1],
    graph: 'this graph',
    thing: 'concept',
    things: 'concepts',
  };
  const { FILLS } = lib('CW3', 'explorerWords');
  const wrong = Object.entries(want).filter(([k, v]) => FILLS[k] !== v).map(([k, v]) => `FILLS.${k} is ${show(FILLS[k])}, want ${show(v)}`);
  assert(wrong.length === 0, `CW3: ${wrong.join('; ')} (${ADR} Decision 10; ${PLAN})`);
});

test('CW4: within(template, slot, inner) puts inner in the slot as written, its bold marks and slots kept, for parts to fill: X43 with elementsOf and dog gives "dog" in bold; X85\'s fourth form with setsOf; an inner holding $& stays as written', () => {
  const M = lib('CW4', 'explorerWords', 'within', 'parts');
  const x43 = words('X43')[0];
  const elementsOf = words('X85')[2].slice('Reading '.length, -1);
  const setsOf = 'the sets of the concept **{concept}**';
  const wrong = [];
  const t1 = M.within(x43, 'name', elementsOf);
  if (t1 !== fillLocal(x43, { name: elementsOf })) wrong.push(`within(X43, 'name', elementsOf) is ${show(t1)}`);
  const p1 = norm(M.parts(t1, { concept: 'dog' }));
  if (!same(p1, marked(fillLocal(x43, { name: elementsOf.replace('{concept}', 'dog') })))) wrong.push(`parts of it with dog are ${show(p1)}`);
  const t2 = M.within(words('X85')[3], 'name', setsOf);
  if (t2 !== fillLocal(words('X85')[3], { name: setsOf })) wrong.push(`within(X85's fourth, 'name', setsOf) is ${show(t2)}`);
  const t3 = M.within('a {x} b', 'x', '$& and $1');
  if (t3 !== 'a $& and $1 b') wrong.push(`within keeps $& as written; got ${show(t3)}`);
  assert(wrong.length === 0, `CW4: ${wrong.join('; ')} (${ADR} Decision 10: "A fill that holds bold and a slot")`);
});

test('CW5: WORDS gains CP5, CP6, CP7, X112 to X120, X122 and X123 as the words file holds them, a row with several strings as a list; L20 holds its eight forms; X81 holds its string; X119one holds the singular form of X119', () => {
  const want = expectedWords4();
  // The words file's rows hold what story 4 reads from them.
  const sizes = { X112: 4, X113: 4, X116: 5, X117: 7, X118: 3, X122: 3, L20: 8 };
  for (const [id, n] of Object.entries(sizes)) assert(want[id].length === n, `the words file's ${id} holds ${n} strings; it holds ${want[id].length}: ${show(want[id])}; the words file changed`);
  const one = want.X119.split('{n} fields that have').join('1 field that has');
  assert(one === X119_ONE, `X119one reads X119 with one field: ${show(one)}; the plan gives ${show(X119_ONE)}; the words file changed X119`);
  want.X119one = X119_ONE;
  const { WORDS } = lib('CW5', 'explorerWords');
  const wrong = [];
  for (const [id, value] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)}`);
  }
  assert(wrong.length === 0, `CW5: ${wrong.length} of ${Object.keys(want).length} value(s) missing or different: ${wrong.join('; ')} (${ADR4} Decision 9, and Decision 10 case 5 for X119one; ${PLAN4}, src/lib/explorerWords.js)`);
});

test('CW6: FILLS gains propertiesOf, coreNodesOf and relationshipsOf, each "the {noun} of the concept **{concept}**", and the nouns property, properties, relationship and relationships; within puts each of the three in X85\'s fourth form and in X43, its bold name and its slot kept', () => {
  const x85 = words('X85');
  const x43 = words('X43')[0];
  // X85's third string without "Reading " and the ellipsis: "the elements of the concept **{concept}**".
  const elementsOf = x85[2].slice('Reading '.length, -1);
  assert(elementsOf.startsWith('the elements of the concept '), `X85's third string reads "Reading the elements of the concept ..."; it reads ${show(x85[2])}`);
  const nounOf = (noun) => elementsOf.replace('the elements ', `the ${noun} `);
  // Each noun as the words file writes it: X94 and W6 for properties, L20 for relationships, X177 for core nodes.
  const properties = words('X94')[1].replace('{n} ', '');
  const property = words('W6', 'Words')[1].replace('1 ', '');
  const relationships = words('L20')[4].replace('{n} ', '');
  const relationship = words('L20')[5].replace('1 ', '');
  const coreNodes = words('X177')[4].toLowerCase();
  const want = {
    propertiesOf: nounOf(properties),
    coreNodesOf: nounOf(coreNodes),
    relationshipsOf: nounOf(relationships),
    propertyThing: property,
    propertyThings: properties,
    relationshipThing: relationship,
    relationshipThings: relationships,
  };
  const M = lib('CW6', 'explorerWords', 'within', 'parts');
  const wrong = Object.entries(want).filter(([k, v]) => M.FILLS[k] !== v).map(([k, v]) => `FILLS.${k} is ${show(M.FILLS[k])}, want ${show(v)}`);
  for (const k of ['propertiesOf', 'coreNodesOf', 'relationshipsOf']) {
    if (typeof M.FILLS[k] !== 'string') continue;
    for (const [what, template] of [['X85\'s fourth form', x85[3]], ['X43', x43]]) {
      const got = norm(M.parts(M.within(template, 'name', M.FILLS[k]), { concept: 'dog' }));
      const wantParts = marked(fillLocal(template, { name: want[k].split('{concept}').join('dog') }));
      if (!same(got, wantParts)) wrong.push(`${what} with FILLS.${k} and dog gives ${show(got)}, want ${show(wantParts)}`);
    }
  }
  assert(wrong.length === 0, `CW6: ${wrong.join('; ')} (${ADR4} Decision 9: "FILLS gains"; ${PLAN4}, src/lib/explorerWords.js)`);
});

// ── CC: explorerConcept ──
test('CC1: countWords(which, n, WORDS): X94 for sets, properties and elements, W6 for one, thousands with a comma', () => {
  const C = lib('CC1', 'explorerConcept', 'countWords');
  const { WORDS } = lib('CC1', 'explorerWords');
  const x94 = words('X94');
  const w6 = words('W6', 'Words');
  const cases = [
    [['sets', 49], fillLocal(x94[0], { n: '49' })],
    [['properties', 16], fillLocal(x94[1], { n: '16' })],
    [['elements', 1408], fillLocal(x94[2], { n: '1,408' })],
    [['elements', 0], fillLocal(x94[2], { n: '0' })],
    [['sets', 1], w6[0]],
    [['properties', 1], w6[1]],
    [['elements', 1], w6[2]],
    [['sets', 20000], fillLocal(x94[0], { n: '20,000' })],
  ];
  const wrong = [];
  for (const [args, want] of cases) {
    let got;
    try { got = C.countWords(args[0], args[1], WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`countWords(${args.map(show).join(', ')}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC1: ${wrong.join('; ')} (${ADR} Decision 10; story, "Overview": thousands written with a comma)`);
});

test('CC2: namesLine(names, WORDS): both forms fill X93\'s second string; one form alone is its half of it; no form is null', () => {
  const C = lib('CC2', 'explorerConcept', 'namesLine');
  const { WORDS } = lib('CC2', 'explorerWords');
  const x93 = words('X93')[1];
  const [one, two] = x93.split(' · ');
  const cases = [
    [{ singular: 'dog', plural: 'dogs' }, fillLocal(x93, { singular: 'dog', plural: 'dogs' })],
    [{ singular: 'image', plural: null }, fillLocal(one, { singular: 'image' })],
    [{ singular: null, plural: 'nips' }, fillLocal(two, { plural: 'nips' })],
    [{ singular: null, plural: null }, null],
    [null, null],
  ];
  const wrong = [];
  for (const [names, want] of cases) {
    let got;
    try { got = C.namesLine(names, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`namesLine(${show(names)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC2: ${wrong.join('; ')} (${ADR} Decision 10: "the Names row (X93, the forms the header holds)")`);
});

test('CC3: underLines(placement, name, WORDS): one X96 line a step, A this concept then each step before, the concept names bold and the set names plain; X97 for this concept after an outside chain and alone for under-none; X88 for the word; none for no superset; X84 for a name not read', () => {
  const C = lib('CC3', 'explorerConcept', 'underLines');
  const { WORDS } = lib('CC3', 'explorerWords');
  const x96 = words('X96')[0];
  const x97 = words('X97')[0];
  const x88 = words('X88')[0];
  const x84 = words('X84')[0];
  const node = (tapestryKey, name) => ({ tapestryKey, name });
  const step = (sup, set) => ({ superset: node('s', sup), set: node('t', set) });
  const line = (A, B, sup, set) => fillLocal(x96, { A, B, 'superset of A': sup, 'set of B': set });
  const cases = [
    ['custom nip, outside', { reading: 'outside', chain: [node('w', 'written content')], steps: [step('superset for the concept of custom nips', 'superset for the concept of written content')] }, 'custom nip',
      [line('custom nip', 'written content', 'superset for the concept of custom nips', 'superset for the concept of written content'), fillLocal(x97, { concept: 'custom nip' })]],
    ['json schema, two steps to the word', { reading: 'reaches-word', chain: [node('v', 'validation tool'), node('w', 'word')], steps: [step('superset for the concept of json schemas', 'superset for the concept of validation tools'), step('superset for the concept of validation tools', 'superset for the concept of words')] }, 'json schema',
      [line('json schema', 'validation tool', 'superset for the concept of json schemas', 'superset for the concept of validation tools'), line('validation tool', 'word', 'superset for the concept of validation tools', 'superset for the concept of words')]],
    ['dog, under none', { reading: 'under-none', chain: [], steps: [] }, 'dog', [fillLocal(x97, { concept: 'dog' })]],
    ['the word', { reading: 'is-word', chain: [], steps: [] }, 'word', [x88]],
    ['no superset', { reading: 'no-superset', chain: [], steps: [] }, 'bare', []],
  ];
  const wrong = [];
  for (const [what, placement, name, want] of cases) {
    let got;
    try { got = C.underLines(placement, name, WORDS); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (!Array.isArray(got) || got.length !== want.length) { wrong.push(`${what}: want ${want.length} line(s), got ${show(got)}`); continue; }
    want.forEach((w, i) => { if (!same(norm(got[i]), marked(w))) wrong.push(`${what}, line ${i + 1}: want ${show(marked(w))}, got ${show(norm(got[i]))}`); });
  }
  let nameless;
  try { nameless = C.underLines({ reading: 'outside', chain: [node('p', null)], steps: [{ superset: node('s', null), set: node(null, null) }] }, null, WORDS); } catch (err) { nameless = `threw ${err.message}`; }
  const text = Array.isArray(nameless) ? nameless.map((l) => norm(l).map((p) => p.text).join('')) : nameless;
  const wantText = [plain(line(x84, x84, x84, x84)), plain(fillLocal(x97, { concept: x84 }))];
  if (!same(text, wantText)) wrong.push(`names not read: want ${show(wantText)}, got ${show(text)}`);
  assert(wrong.length === 0, `CC3: ${wrong.join('; ')} (${ADR} Decision 10; story, "Under which concepts")`);
});

test('CC4: moreWords(names, WORDS): none is empty; one or two names joined by a comma and a space; more give the first two and X82 with the rest\'s number; a name not read is X84', () => {
  const C = lib('CC4', 'explorerConcept', 'moreWords');
  const { WORDS } = lib('CC4', 'explorerWords');
  const x82 = words('X82')[0];
  const x84 = words('X84')[0];
  const cases = [
    [[], ''],
    [['superset for the concept of dogs'], 'superset for the concept of dogs'],
    [['A', 'B'], 'A, B'],
    [['A', 'B', 'C'], `A, B ${fillLocal(x82, { n: '1' })}`],
    [['A', 'B', 'C', 'D', 'E'], `A, B ${fillLocal(x82, { n: '3' })}`],
    [[null, 'B'], `${x84}, B`],
  ];
  const wrong = [];
  for (const [names, want] of cases) {
    let got;
    try { got = C.moreWords(names, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`moreWords(${show(names)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC4: ${wrong.join('; ')} (${ADR} Decision 8: "the first two names in the read's order, joined by a comma and a space, then X82 when more stand")`);
});

test('CC5: pageOutcome(status, body): a row with hasSuperset is concept, one without no-superset; 404 unknown-node and 400 invalid-input on concept are not-found; 409 not-a-concept other-kind; 401 and 403 refused; anything else failed', () => {
  const C = lib('CC5', 'explorerConcept', 'pageOutcome');
  const ok = (row) => ({ success: true, data: { concepts: row ? [row] : [], cursor: null } });
  const cases = [
    [200, ok({ tapestryKey: 'k', name: 'dog', hasSuperset: true }), 'concept'],
    [200, ok({ tapestryKey: 'k', name: 'bare', hasSuperset: false }), 'no-superset'],
    [404, { success: false, code: 'unknown-node', error: 'x' }, 'not-found'],
    [409, { success: false, code: 'not-a-concept', error: 'x' }, 'other-kind'],
    [401, null, 'refused'],
    [403, { success: false, code: 'not-allowed' }, 'refused'],
    [500, null, 'failed'],
    [404, null, 'failed'],
    // A key that is no tapestryKey at all: the read refuses it before any lookup (corrected in review round 1; the
    // owner ruled for the criterion "Addresses" at the round 1 gate).
    [400, { success: false, code: 'invalid-input', input: 'concept', error: 'x' }, 'not-found'],
    [400, { success: false, code: 'invalid-input', input: 'pov', error: 'x' }, 'failed'],
    [400, { success: false, code: 'invalid-input', error: 'x' }, 'failed'],
    [400, { success: false, code: 'unknown-input', input: 'concept', error: 'x' }, 'failed'],
    [200, ok(null), 'failed'],
    [200, null, 'failed'],
    [0, null, 'failed'],
  ];
  const wrong = [];
  for (const [status, body, want] of cases) {
    let got;
    try { got = C.pageOutcome(status, body); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`pageOutcome(${status}, ${show(body)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC5: ${wrong.join('; ')} (${ADR} Decision 7; ${PLAN})`);
});

test('CC7: underLines(placement, name, WORDS, wordKey) gives each bold name of another concept its step\'s tapestryKey as key, and the bold "word" of X97 the word\'s key; this concept\'s name, X88\'s "word" and a name or key the read could not give carry none; a plain part carries none', () => {
  const C = lib('CC7', 'explorerConcept', 'underLines');
  const { WORDS } = lib('CC7', 'explorerWords');
  const W = 'wkey-0000';
  const node = (tapestryKey, name) => ({ tapestryKey, name });
  const step = (sup, set) => ({ superset: node('s', sup), set: node('t', set) });
  const x84 = words('X84')[0];
  // Each case: the bold parts of every line, in order, as [text, key], a part with no key as [text].
  const cases = [
    ['custom nip, outside', { reading: 'outside', chain: [node('w', 'written content')], steps: [step('cn', 'wc')] }, 'custom nip',
      [['custom nip'], ['written content', 'w'], ['custom nip'], ['word', W], ['word', W]]],
    ['json schema, two steps to the word', { reading: 'reaches-word', chain: [node('v', 'validation tool'), node(W, 'word')], steps: [step('js', 'vt'), step('vt', 'ws')] }, 'json schema',
      [['json schema'], ['validation tool', 'v'], ['validation tool', 'v'], ['word', W]]],
    ['dog, under none', { reading: 'under-none', chain: [], steps: [] }, 'dog', [['dog'], ['word', W], ['word', W]]],
    ['the word', { reading: 'is-word', chain: [], steps: [] }, 'word', [['word']]],
    ['no superset', { reading: 'no-superset', chain: [], steps: [] }, 'bare', []],
    ['a step with no name, then one with no key', { reading: 'outside', chain: [node('p', null), node(null, 'keyless')], steps: [step('a', 'b'), step('c', 'd')] }, 'custom nip',
      [['custom nip'], [x84], [x84], ['keyless'], ['custom nip'], ['word', W], ['word', W]]],
  ];
  const wrong = [];
  const boldOf = (lines) => lines.flat().filter((p) => p && p.bold === true && p.text !== '').map((p) => (p.key === undefined || p.key === null ? [p.text] : [p.text, p.key]));
  for (const [what, placement, name, want] of cases) {
    let got;
    try { got = C.underLines(placement, name, WORDS, W); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (!Array.isArray(got)) { wrong.push(`${what}: not a list of lines: ${show(got)}`); continue; }
    const bold = boldOf(got);
    if (!same(bold, want)) wrong.push(`${what}: bold parts want ${show(want)}, got ${show(bold)}`);
    const keyed = got.flat().filter((p) => p && p.bold !== true && p.key !== undefined && p.key !== null);
    if (keyed.length) wrong.push(`${what}: a plain part carries a key: ${show(keyed)}`);
  }
  let none;
  try { none = C.underLines({ reading: 'under-none', chain: [], steps: [] }, 'dog', WORDS, null); } catch (err) { none = `threw ${err.message}`; }
  if (!Array.isArray(none) || boldOf(none).some((b) => b.length > 1)) wrong.push(`with no word key, the bold "word" carries no key; got ${show(none)}`);
  assert(wrong.length === 0, `CC7: ${wrong.join('; ')} (story, planning call Q3: "Concept names, the counts of sets and elements, and the tabs are links now"; review round 1, Blocking 1)`);
});

test('CC6: byName(rows) gives a new list by name A to Z without case, then as written, then by tapestryKey, a row with no name last, and leaves its input as it was', () => {
  const C = lib('CC6', 'explorerConcept', 'byName');
  const rows = [
    { tapestryKey: 'k5', name: 'validation' },
    { tapestryKey: 'k4', name: null },
    { tapestryKey: 'k3', name: 'Firmware' },
    { tapestryKey: 'k2', name: 'firmware' },
    { tapestryKey: 'k7', name: 'physics' },
    { tapestryKey: 'k1', name: 'physics' },
    { tapestryKey: 'k6', name: 'alpha' },
  ];
  const before = show(rows);
  const got = C.byName(rows);
  const want = ['k6', 'k3', 'k2', 'k1', 'k7', 'k5', 'k4'];
  assert(Array.isArray(got) && same(got.map((r) => r.tapestryKey), want), `CC6: byName gives ${show(want)}; got ${show(got && got.map((r) => r.tapestryKey))} (${ADR} Decision 6: "compared as the Concepts table compares names")`);
  assert(show(rows) === before, 'CC6: byName leaves its input as it was');
});

// ── CS: explorerConcepts.sitsUnderParts ──
test('CS1: sitsUnderParts(placement, WORDS, wordKey) gives each bold concept name its step\'s tapestryKey as key and the bold "word" of X88, X90 and X91 the word\'s key; a plain part has none; the words are story 2\'s', () => {
  const C = lib('CS1', 'explorerConcepts', 'sitsUnderParts');
  const { WORDS } = lib('CS1', 'explorerWords');
  const W = 'wkey-0000';
  const step = (tapestryKey, name) => ({ tapestryKey, name });
  const cases = [
    ['is-word', { reading: 'is-word', chain: [] }, [['word', W]]],
    ['under-none', { reading: 'under-none', chain: [] }, [['word', W]]],
    ['no-superset', { reading: 'no-superset', chain: [] }, []],
    ['reaches-word', { reading: 'reaches-word', chain: [step('g', 'graph'), step(W, 'word')] }, [['graph', 'g'], ['word', W]]],
    ['outside', { reading: 'outside', chain: [step('c', 'custom nip'), step('w', 'written content')] }, [['custom nip', 'c'], ['written content', 'w'], ['word', W]]],
    ['a parent with no name', { reading: 'outside', chain: [step('n', null)] }, [['word', W]]],
  ];
  const wrong = [];
  for (const [what, placement, want] of cases) {
    let parts;
    try { parts = C.sitsUnderParts(placement, WORDS, W); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    const bold = parts.filter((p) => p.bold === true && p.text !== '').map((p) => [p.text, p.key]);
    if (!same(bold, want)) wrong.push(`${what}: bold parts want ${show(want)}, got ${show(bold)}`);
    const keyed = parts.filter((p) => p.bold !== true && p.key !== undefined && p.key !== null);
    if (keyed.length) wrong.push(`${what}: a plain part carries a key: ${show(keyed)}`);
    const before = C.sitsUnderText(placement, WORDS);
    if (parts.map((p) => p.text).join('') !== before) wrong.push(`${what}: the words differ from sitsUnderText's`);
  }
  let none;
  try { none = C.sitsUnderParts({ reading: 'is-word', chain: [] }, WORDS, null); } catch (err) { none = `threw ${err.message}`; }
  const noKey = Array.isArray(none) && none.filter((p) => p.bold === true).every((p) => p.key === null || p.key === undefined);
  if (!noKey) wrong.push(`with no word key, the bold "word" carries no key; got ${show(none)}`);
  assert(wrong.length === 0, `CS1: ${wrong.join('; ')} (${ADR} Decision 9)`);
});

// ── CC: explorerConcept, story 4 ──
test('CC8: typeCell(type, WORDS) gives X117\'s string, its plain word and the stored word for each of X117\'s seven words; a word outside X117 as its own text and stored word with no plain word; and an empty cell for null', () => {
  const C = lib4('CC8', 'explorerConcept', 'Decisions 6 and 9', 'typeCell()');
  const { WORDS } = lib('CC8', 'explorerWords');
  const x117 = words('X117');
  const cases = x117.map((s) => {
    const stored = /\(([^()]+)\)$/.exec(s)[1];
    return [stored, { text: s, plain: s.slice(0, s.indexOf(' (')), stored }];
  });
  cases.push(
    ['uuid', { text: 'uuid', plain: null, stored: 'uuid' }],
    // X117 stores its words in lower case, so "String" is a word outside X117.
    ['String', { text: 'String', plain: null, stored: 'String' }],
    [null, { text: '', plain: null, stored: null }],
  );
  const wrong = [];
  for (const [type, want] of cases) {
    let got;
    try { got = C.typeCell(type, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`typeCell(${show(type)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC8: ${wrong.join('; ')} (${ADR4} Decision 6, "JSON type"; ${PLAN4}, typeCell)`);
});

test('CC9: requiredWords(required, WORDS) reads X118\'s "Yes" for true and "No" for false, and leaves the cell empty for null', () => {
  const C = lib4('CC9', 'explorerConcept', 'Decisions 6 and 9', 'requiredWords()');
  const { WORDS } = lib('CC9', 'explorerWords');
  const x118 = words('X118');
  const wrong = [];
  for (const [required, want] of [[true, x118[0]], [false, x118[1]], [null, '']]) {
    let got;
    try { got = C.requiredWords(required, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`requiredWords(${show(required)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC9: ${wrong.join('; ')} (${ADR4} Decision 6, "Required", and Decision 10 case 7; ${PLAN4}, requiredWords)`);
});

test('CC10: valuesFromParts(valuesFrom, WORDS) gives one part for each source in the answer\'s order: a concept\'s name with its tapestryKey, a set with no concept as its own name with no key, X84 for a null name; with no source, X118\'s "No concept"; its text joins the parts with a comma and a space', () => {
  const C = lib4('CC10', 'explorerConcept', 'Decisions 6, 9 and 10', 'valuesFromParts()');
  const { WORDS } = lib('CC10', 'explorerWords');
  const noConcept = words('X118')[2];
  const x84 = words('X84')[0];
  const source = (start, concept) => ({ start, concept });
  const part = (text, k) => ({ text, key: k });
  const glossary = end(20, 'physics glossary entry');
  const ant = end(21, 'ant');
  const zebra = end(22, 'zebra');
  const colors = end(23, 'colors');
  const nameless = { tapestryKey: key(24), name: null };
  const cases = [
    ['one concept, as relatedTerms takes it', [source(end(30, 'superset for the concept of physics glossary entries'), glossary)],
      [part(glossary.name, glossary.tapestryKey)]],
    ['two concepts, then a set with no concept', [source(end(31, 'superset for the concept of ants'), ant), source(end(32, 'superset for the concept of zebras'), zebra), source(colors, null)],
      [part('ant', ant.tapestryKey), part('zebra', zebra.tapestryKey), part('colors', null)]],
    ['a set with no concept alone (Decision 10, case 4)', [source(colors, null)], [part('colors', null)]],
    ['a concept with a null name, then a start with a null name and no concept', [source(end(33, 'superset'), nameless), source({ tapestryKey: key(34), name: null }, null)],
      [part(x84, nameless.tapestryKey), part(x84, null)]],
    ['no source', [], [part(noConcept, null)]],
  ];
  const wrong = [];
  for (const [what, valuesFrom, parts] of cases) {
    const want = { text: parts.map((p) => p.text).join(', '), parts };
    let got;
    try { got = C.valuesFromParts(valuesFrom, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `CC10: ${wrong.join('; ')} (${ADR4} Decision 6, "Takes its values from", and Decision 10 case 4; ${PLAN4}, valuesFromParts)`);
});

test('CC11: listedByWords(listedBy, WORDS) reads X113\'s words for the concept graph, the core nodes graph and the property tree graph by role, a further graph by its own name or X84, joined by a comma and a space, and "the class thread" for a row no graph lists', () => {
  const C = lib4('CC11', 'explorerConcept', 'Decisions 8 and 9', 'listedByWords()');
  const { WORDS } = lib('CC11', 'explorerWords');
  const x113 = words('X113');
  const x84 = words('X84')[0];
  const concept = listedIn('conceptGraph', DOG.conceptGraph);
  const core = listedIn('coreNodesGraph', DOG.coreGraph);
  const tree = listedIn('propertyTreeGraph', DOG.treeGraph);
  const further = (n, name) => ({ role: null, tapestryKey: key(n), name });
  const cases = [
    ['dog\'s IS_THE_CONCEPT_FOR', [concept, core], `${x113[0]}, ${x113[1]}`],
    ['dog\'s IS_A_PROPERTY_OF', [tree], x113[2]],
    ['the three role graphs', [concept, core, tree], `${x113[0]}, ${x113[1]}, ${x113[2]}`],
    ['the core nodes graph, then two further graphs by name', [core, further(40, 'alpha graph'), further(41, 'beta graph')], `${x113[1]}, alpha graph, beta graph`],
    ['a further graph with no name', [further(42, null)], x84],
    ['a role graph with no name reads its role\'s words', [{ role: 'conceptGraph', tapestryKey: key(43), name: null }], x113[0]],
    ['no graph lists the row', [], x113[3]],
  ];
  const wrong = [];
  for (const [what, listedBy, want] of cases) {
    let got;
    try { got = C.listedByWords(listedBy, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `CC11: ${wrong.join('; ')} (${ADR4} Decision 8, "Listed by", and Decision 10 case 3; ${PLAN4}, listedByWords)`);
});

test('CC12: ROLE_WORDS maps each core role to B31\'s words; coreRows(coreNodes, missing) gives one row for each node in role order then by tapestryKey, two rows for a doubled role, and a row with no node for each missing role; NOT_SET is X123\'s half after the dot', () => {
  const C = lib4('CC12', 'explorerConcept', 'Decisions 7 and 9', 'ROLE_WORDS', 'coreRows()', 'NOT_SET');
  const roleWords = b31RoleWords();
  const [x123Role, x123Value] = words('X123')[0].split(' · ');
  assert(x123Role === roleWords[2], `X123's first half reads B31's word for the JSON Schema role, ${show(roleWords[2])}; it reads ${show(x123Role)}; a guide changed`);
  const wantWords = Object.fromEntries(ROLES.map((r, i) => [r, roleWords[i]]));
  const wrong = [];
  if (!same(C.ROLE_WORDS, wantWords)) wrong.push(`ROLE_WORDS is ${show(C.ROLE_WORDS)}, want ${show(wantWords)}`);
  if (C.NOT_SET !== x123Value) wrong.push(`NOT_SET is ${show(C.NOT_SET)}, want ${show(x123Value)}`);
  const labels = ['ListItem', 'NostrEvent', 'TapestryNode'];
  const dog = {
    conceptHeader: coreNode('conceptHeader', DOG.header, labels),
    superset: coreNode('superset', DOG.superset, labels),
    jsonSchema: coreNode('jsonSchema', DOG.schema, labels),
    primaryProperty: coreNode('primaryProperty', DOG.primary, labels),
    properties: coreNode('properties', DOG.properties, labels),
    propertyTreeGraph: coreNode('propertyTreeGraph', DOG.treeGraph, labels),
    conceptGraph: coreNode('conceptGraph', DOG.conceptGraph, labels),
    coreNodesGraph: coreNode('coreNodesGraph', DOG.coreGraph, labels),
  };
  const row = (role, node) => ({ role, words: wantWords[role], node });
  // A second concept graph whose tapestryKey sorts before dog's own.
  const second = coreNode('conceptGraph', { tapestryKey: key(0), name: 'second concept graph for the concept of dogs' }, labels);
  const shuffled = (list) => [list[5], list[0], list[7], list[2], ...list.filter((_, i) => ![0, 2, 5, 7].includes(i))];
  const all = ROLES.map((r) => dog[r]);
  const cases = [
    ['dog\'s eight nodes, given out of order', shuffled(all), [], ROLES.map((r) => row(r, dog[r]))],
    ['a doubled concept graph (Decision 10, case 1): both rows under the role, by tapestryKey', [...shuffled(all), second], [],
      [...ROLES.slice(0, 6).map((r) => row(r, dog[r])), row('conceptGraph', second), row('conceptGraph', dog.conceptGraph), row('coreNodesGraph', dog.coreNodesGraph)]],
    ['no JSON Schema (B33): its row holds no node, in its place', all.filter((n) => n.role !== 'jsonSchema'), ['jsonSchema'],
      ROLES.map((r) => row(r, r === 'jsonSchema' ? null : dog[r]))],
    ['a header alone (Decision 10, case 2): seven rows hold no node', [dog.conceptHeader], ROLES.slice(1),
      ROLES.map((r) => row(r, r === 'conceptHeader' ? dog.conceptHeader : null))],
  ];
  for (const [what, coreNodes, missing, want] of cases) {
    const before = show(coreNodes);
    let got;
    try { got = C.coreRows(coreNodes, missing); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want.map((r) => [r.role, r.node && r.node.tapestryKey]))}, got ${show(Array.isArray(got) ? got.map((r) => (r && typeof r === 'object' ? [r.role, r.words, r.node && r.node.tapestryKey] : r)) : got)}`);
    if (show(coreNodes) !== before) wrong.push(`${what}: coreRows changed its input`);
  }
  assert(wrong.length === 0, `CC12: ${wrong.join('; ')} (${ADR4} Decision 7, "The rows" and "Role", and Decision 10 cases 1 and 2; ${PLAN4}, ROLE_WORDS, coreRows and NOT_SET)`);
});

test('CC13: propertyNotes(rows, schemaFields, concept, WORDS) gives X120 first when the one row is a primary property, then X119 with the count and the names joined by a comma and a space, X119one for one field; no note when neither holds; X120 for no other set of rows', () => {
  const C = lib4('CC13', 'explorerConcept', 'Decisions 6, 9 and 10', 'propertyNotes()');
  const { WORDS } = lib('CC13', 'explorerWords');
  const x119 = words('X119')[0];
  const x120 = words('X120')[0];
  const note119 = (concept, names) => (names.length === 1
    ? fillLocal(X119_ONE, { concept, names: names[0] })
    : fillLocal(x119, { concept, n: String(names.length), names: names.join(', ') }));
  const note120 = (concept) => fillLocal(x120, { concept });
  const fields = (withNoNode, read = true) => ({ read, withNoNode });
  const dogPrimary = propertyRow(50, 'primary property for the concept of dogs', true);
  const place = [propertyRow(51, 'primary property for the concept of places', true), propertyRow(52, 'name'), propertyRow(53, 'address'), propertyRow(54, 'tags')];
  const nip = [propertyRow(55, 'primary property for the concept of custom nips', true), propertyRow(56, 'name'), propertyRow(57, 'slug'), propertyRow(58, 'description'), propertyRow(59, 'kinds')];
  const cases = [
    ['dog: X120, then X119 for slug, breed and name', [dogPrimary], fields(['slug', 'breed', 'name']), 'dog', [note120('dog'), note119('dog', ['slug', 'breed', 'name'])]],
    ['X120 alone', [dogPrimary], fields([]), 'dog', [note120('dog')]],
    ['X120 and X119one for one field', [dogPrimary], fields(['breed']), 'dog', [note120('dog'), note119('dog', ['breed'])]],
    ['X119 for four fields, dotted paths in the answer\'s order', place, fields(['phone', 'address.zip', 'contact', 'contact.email']), 'place', [note119('place', ['phone', 'address.zip', 'contact', 'contact.email'])]],
    ['X119one for one field', place, fields(['phone']), 'place', [note119('place', ['phone'])]],
    ['no note for no field', nip, fields([]), 'custom nip', []],
    ['a schema the read could not read (Decision 10, case 8): X120 alone', [dogPrimary], fields([], false), 'dog', [note120('dog')]],
    ['one row that is no primary property: no X120', [propertyRow(60, 'name')], fields([]), 'odd', []],
    ['two primary properties (Decision 10, case 6): no X120', [propertyRow(61, 'primary property one', true), propertyRow(62, 'primary property two', true)], fields([]), 'two pp', []],
    ['no row: no X120, and X119 still stands', [], fields(['x', 'y']), 'no pp', [note119('no pp', ['x', 'y'])]],
  ];
  const wrong = [];
  for (const [what, rows, schemaFields, concept, want] of cases) {
    let got;
    try { got = C.propertyNotes(rows, schemaFields, concept, WORDS); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (!Array.isArray(got) || got.length !== want.length) { wrong.push(`${what}: want ${want.length} note(s), got ${show(got)}`); continue; }
    want.forEach((w, i) => { if (!same(norm(got[i]), marked(w))) wrong.push(`${what}, note ${i + 1}: want ${show(marked(w))}, got ${show(norm(got[i]))}`); });
  }
  assert(wrong.length === 0, `CC13: ${wrong.join('; ')} (${ADR4} Decision 6, "The notes", and Decision 10 cases 5, 6 and 8; ${PLAN4}, propertyNotes)`);
});

test('CC14: openingTypes(rows) gives every type the rows hold except HAS_ELEMENT, once each, A to Z', () => {
  const C = lib4('CC14', 'explorerConcept', 'Decision 8, "The type filter"', 'openingTypes()');
  const dog = dogRelationships();
  const extra = [
    rel(HAS_ELEMENT, DOG.superset, end(70, 'Bella'), []),
    rel('IS_A_SUPERSET_OF', DOG.superset, end(71, 'small dogs'), []),
    rel('IS_A_SUPERSET_OF', end(71, 'small dogs'), end(72, 'tiny dogs'), []),
    rel('ZZ_CUSTOM', DOG.header, DOG.schema, [listedIn(null, end(73, 'alpha graph'))]),
  ];
  const cases = [
    ['dog\'s nine rows', dog, ['IS_A_PROPERTY_OF', 'IS_THE_CONCEPT_FOR', 'IS_THE_CONCEPT_GRAPH_FOR', 'IS_THE_CORE_GRAPH_FOR', 'IS_THE_JSON_SCHEMA_FOR', 'IS_THE_PRIMARY_PROPERTY_FOR', 'IS_THE_PROPERTIES_SET_FOR', 'IS_THE_PROPERTY_TREE_GRAPH_FOR']],
    ['types held twice, and a type the reader does not know', [...extra].reverse(), ['IS_A_SUPERSET_OF', 'ZZ_CUSTOM']],
    ['HAS_ELEMENT alone', [dog[0], extra[0]], []],
    ['no row', [], []],
  ];
  const wrong = [];
  for (const [what, rows, want] of cases) {
    let got;
    try { got = C.openingTypes(rows); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `CC14: ${wrong.join('; ')} (${ADR4} Decision 8: the opening set is "every type the rows hold except HAS_ELEMENT"; ${PLAN4}, openingTypes)`);
});

test('CC15: the page\'s roles are _concepts.js\'s ROLES, in order: coreRows gives one row a role for a node in each of them and for each of them missing, in that order, each with its ROLE_WORDS; ROLE_WORDS maps those roles and no other', () => {
  const C = lib4('CC15', 'explorerConcept', 'Decisions 7 and 9', 'ROLE_WORDS', 'coreRows()');
  const source = fs.readFileSync(CONCEPTS_JS, 'utf8');
  const m = /\bconst\s+ROLES\s*=\s*(?:Object\.freeze\(\s*)?\[([^\]]*)\]/.exec(source);
  const server = m ? [...m[1].matchAll(/'([^']*)'|"([^"]*)"/g)].map((x) => (x[1] !== undefined ? x[1] : x[2])) : [];
  assert(server.length > 0, `CC15: src/operations/catalog/graph/_concepts.js declares its core roles as const ROLES = [...] (or Object.freeze([...])) of quoted names; the test could not read them, so the comparison has nothing to hold to`);
  const labels = ['ListItem', 'NostrEvent', 'TapestryNode'];
  const nodes = server.map((role, i) => coreNode(role, { tapestryKey: key(900 + i), name: `node ${i}` }, labels)).reverse();
  const wrong = [];
  const rowsOf = (what, coreNodes, missing) => {
    let got;
    try { got = C.coreRows(coreNodes, missing); } catch (err) { wrong.push(`${what}: coreRows threw ${err.message}`); return []; }
    return Array.isArray(got) ? got : [];
  };
  const held = rowsOf('a node in each server role', nodes, []);
  if (!same(held.map((r) => r.role), server)) wrong.push(`a node in each of the server's roles gives rows for ${show(held.map((r) => r.role))}, want ${show(server)}`);
  const empty = rowsOf('every server role missing', [], server);
  if (!same(empty.map((r) => r.role), server)) wrong.push(`every server role missing gives rows for ${show(empty.map((r) => r.role))}, want ${show(server)}`);
  const unworded = [...held, ...empty].filter((r) => typeof r.words !== 'string' || r.words === '' || r.words !== C.ROLE_WORDS[r.role]).map((r) => r.role);
  if (unworded.length) wrong.push(`rows with no ROLE_WORDS words: ${show([...new Set(unworded)])}`);
  if (!same(Object.keys(C.ROLE_WORDS).sort(), [...server].sort())) wrong.push(`ROLE_WORDS maps ${show(Object.keys(C.ROLE_WORDS))}, want the server's ${show(server)}`);
  assert(wrong.length === 0, `CC15: the page copies _concepts.js's ROLES (src/lib/explorerConcept.js takes no require), so a role the server answers outside the copy would drop its row and "{n} nodes" would count one too few (${ADR4} Decision 2, Rows, and Decision 7; story 4's review round 1, Non-blocking 3): ${wrong.join('; ')}`);
});

// ── story 7: the marks of a concept's elements (ADR tapestry-explorer-read/0007 Decisions 5 and 7) ──

const ADR7 = 'ADR tapestry-explorer-read/0007';
const PLAN7 = 'story 7\'s test plan, "The pure module"';

/** explorerConcept.js with the functions story 7 adds; a missing one fails with its name, the decision and the plan. */
function lib7(id, ...wanted) {
  const M = lib(id, 'explorerConcept');
  for (const w of wanted) assert(typeof M[w] === 'function', `${id}: src/lib/explorerConcept.js does not export ${w}() yet (${ADR7} Decision 5; ${PLAN7}, ${w})`);
  return M;
}

// Checks in check-node's CHECK shape: the JSON Schema node, the concept it is the JSON Schema of, and the outcome.
const conceptRef = (n, name, oKey) => ({ tapestryKey: key(n), name, key: oKey });
const schemaRef = (n, name) => ({ tapestryKey: key(n), name });
const GRAPH = conceptRef(300, 'graph', 'graph');
const TAPESTRY = conceptRef(301, 'tapestry', 'tapestry');
const PAIR = conceptRef(302, 'pair', 'pair');
const SCHEMA = {
  graph: schemaRef(310, 'JSON schema for the concept of graphs'),
  tapestry: schemaRef(311, 'JSON schema for the concept of tapestries'),
  pairA: schemaRef(312, 'JSON schema A for the concept of pairs'),
  pairB: schemaRef(313, 'JSON schema B for the concept of pairs'),
};
const missingField = (section, name) => ({ keyword: 'required', path: section, schemaPath: `#/properties/${section}/required`, params: { missingProperty: name }, words: `\`${section}.${name}\` is required` });
const wantsType = (i, wants, holds) => ({ keyword: 'contains', path: 'word.wordTypes', schemaPath: `#/allOf/${i}/then/properties/word/properties/wordTypes/contains`, params: { minContains: 1 }, words: '`word.wordTypes` must contain at least 1 valid item', holds, wants });
const checkBy = (concept, schema, outcome, more = {}) => ({ schema, concept, outcome, cause: null, problem: null, findings: [], ...more });
const passes = (concept, schema) => checkBy(concept, schema, 'passes');
const fails = (concept, schema, ...findings) => checkBy(concept, schema, 'fails', { findings });
const unusable = (concept, schema) => checkBy(concept, schema, 'unchecked', { cause: 'schema', problem: "the JSON schema doesn't compile" });
const unreadable = (concept, schema) => checkBy(concept, schema, 'unchecked', { cause: 'unreadable-json' });
/** A Map that also holds each key as its own property, so either way of reading "maps a key to its mark" reads it. */
function marksOf(entries) {
  const m = new Map(entries);
  for (const [k, v] of entries) Object.defineProperty(m, k, { value: v, enumerable: true, configurable: true, writable: true });
  return m;
}

test('CC16: cellCheck(checks, conceptKey) gives, among the checks of that concept in the order given, the first that fails, else the first that could not be checked, else the first that passes, and null when there is none; the checks of another concept are left out (Decision 6: the worst mark, from the first row that carries it)', () => {
  const C = lib7('CC16', 'cellCheck');
  const pA = passes(PAIR, SCHEMA.pairA);
  const pB = passes(PAIR, SCHEMA.pairB);
  const fA = fails(PAIR, SCHEMA.pairA, missingField('pair', 'left'));
  const fB = fails(PAIR, SCHEMA.pairB, missingField('pair', 'right'));
  const uA = unusable(PAIR, SCHEMA.pairA);
  const uB = unreadable(PAIR, SCHEMA.pairB);
  const gFail = fails(GRAPH, SCHEMA.graph, wantsType(3, 'tapestry', ['word']));
  const tPass = passes(TAPESTRY, SCHEMA.tapestry);
  const gPass = passes(GRAPH, SCHEMA.graph);
  const odd = checkBy(PAIR, SCHEMA.pairA, 'skipped');
  const cases = [
    ['one check that passes', [pA], PAIR, pA],
    ['one check that fails', [fA], PAIR, fA],
    ['one check that could not be checked', [uA], PAIR, uA],
    ['a pass, then a fail: the fail', [pA, fB], PAIR, fB],
    ['a fail, then a pass: the fail', [fA, pB], PAIR, fA],
    ['a pass, then one that could not be checked: that one', [pA, uB], PAIR, uB],
    ['one that could not be checked, then a pass: that one', [uA, pB], PAIR, uA],
    ['two fails: the first', [fA, fB], PAIR, fA],
    ['one that could not be checked, then a fail: the fail', [uA, fB], PAIR, fB],
    ['two passes: the first', [pA, pB], PAIR, pA],
    ['RS7\'s second form (tapestry protocol): graph\'s fail, with tapestry\'s pass left out', [gFail, tPass], GRAPH, gFail],
    ['another concept\'s fail left out, this concept\'s pass given', [fails(TAPESTRY, SCHEMA.tapestry, missingField('tapestry', 'x')), gPass], GRAPH, gPass],
    ['only another concept\'s checks: null', [tPass, fA], GRAPH, null],
    ['an outcome that is none of the three: null', [odd], PAIR, null],
    ['no check: null', [], PAIR, null],
  ];
  const wrong = [];
  for (const [what, checks, concept, want] of cases) {
    const before = show(checks);
    let got;
    try { got = C.cellCheck(checks, concept.tapestryKey); } catch (err) { got = `threw ${err.message}`; }
    if (want === null ? got !== null : !same(got, want)) wrong.push(`${what}: want ${want === null ? 'null' : show([want.schema.name, want.outcome])}, got ${got && typeof got === 'object' ? show([got.schema && got.schema.name, got.outcome]) : show(got)}`);
    if (show(checks) !== before) wrong.push(`${what}: cellCheck changed its input`);
  }
  assert(wrong.length === 0, `CC16: ${wrong.join('; ')} (${ADR7} Decisions 5 and 6; ${PLAN7}, cellCheck)`);
});

test('CC17: markRank(mark) gives 0 for "fails", 1 for "unchecked", 2 for "passes", and null for anything else, so the marks sort reads Fails, then Could not be checked, then Passes (D56)', () => {
  const C = lib7('CC17', 'markRank');
  const cases = [['fails', 0], ['unchecked', 1], ['passes', 2], [null, null], [undefined, null], ['', null], ['Fails', null], ['no-mark', null], [0, null]];
  const wrong = [];
  for (const [mark, want] of cases) {
    let got;
    try { got = C.markRank(mark); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`markRank(${show(mark)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC17: ${wrong.join('; ')} (${ADR7} Decision 4, "The sort", and Decision 5; ${PLAN7}, markRank)`);
});

test('CC18: markCounts(rows, marks) counts every row under all, and each row with a mark under its mark; a row with no mark counts under all alone; a mark for a key outside the rows counts nowhere', () => {
  const C = lib7('CC18', 'markCounts');
  const row = (n) => ({ tapestryKey: key(400 + n), name: `row ${n}` });
  const graphRows = Array.from({ length: 284 }, (_, i) => row(i));
  const graphMarks = graphRows.map((r, i) => [r.tapestryKey, i < 5 ? 'passes' : 'fails']);
  const club = Array.from({ length: 6 }, (_, i) => row(1000 + i));
  const clubMarks = [[club[0].tapestryKey, 'passes'], [club[1].tapestryKey, 'unchecked'], [club[3].tapestryKey, 'fails'], [club[4].tapestryKey, 'fails'], [club[5].tapestryKey, 'fails']];
  const cases = [
    ['graph: 5 pass and 279 fail', graphRows, graphMarks, { all: 284, passes: 5, fails: 279, unchecked: 0 }],
    ['six rows, one with no mark: under all alone', club, clubMarks, { all: 6, passes: 1, fails: 3, unchecked: 1 }],
    ['no mark yet: all only', club, [], { all: 6, passes: 0, fails: 0, unchecked: 0 }],
    ['a mark for a key outside the rows', club.slice(0, 2), [...clubMarks, [key(9999), 'fails']], { all: 2, passes: 1, fails: 0, unchecked: 1 }],
    ['no row', [], [], { all: 0, passes: 0, fails: 0, unchecked: 0 }],
  ];
  const wrong = [];
  for (const [what, rows, entries, want] of cases) {
    let got;
    try { got = C.markCounts(rows, marksOf(entries)); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `CC18: ${wrong.join('; ')} (${ADR7} Decision 4, "The choices", and Decision 5; the story, the Product Owner's call "A row whose mark did not arrive ... counts under All alone"; ${PLAN7}, markCounts)`);
});

test('CC19: nextBatch(keys, shown, asked, size) gives up to size keys, none in asked: first the keys shown, in their order, then the rest of keys, in their order, none twice; empty when every key is asked; asked is left as it was', () => {
  const C = lib7('CC19', 'nextBatch');
  const k = (n) => key(500 + n);
  const ten = Array.from({ length: 10 }, (_, i) => k(i + 1));
  const many = Array.from({ length: 284 }, (_, i) => k(i + 1));
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => k(a + i));
  const cases = [
    ['the rows on screen first, then the first key in name order', ten, [k(5), k(6), k(7)], [], 4, [k(5), k(6), k(7), k(1)]],
    ['keys already asked left out, shown or not', ten, [k(5), k(6), k(7)], [k(6), k(1)], 4, [k(5), k(7), k(2), k(3)]],
    ['nothing on screen: name order', ten, [], [], 3, [k(1), k(2), k(3)]],
    ['the rows on screen in their own order, as a sort shows them', ten, [k(9), k(3), k(7)], [], 5, [k(9), k(3), k(7), k(1), k(2)]],
    ['fewer keys left than size', ten, [k(2)], range(1, 8), 100, [k(9), k(10)]],
    ['every key asked: empty', ten, [k(4)], ten, 100, []],
    ['page 3 of 284 rows, 100 a request', many, range(51, 75), [], 100, [...range(51, 75), ...range(1, 50), ...range(76, 100)]],
    ['page 3 again, its rows and the first 100 asked', many, range(51, 75), range(1, 100), 100, range(101, 200)],
  ];
  const wrong = [];
  for (const [what, keys, shown, askedList, size, want] of cases) {
    const asked = new Set(askedList);
    const before = show([keys, shown, [...asked]]);
    let got;
    try { got = C.nextBatch(keys, shown, asked, size); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want.map((x) => x.slice(-3)))}, got ${Array.isArray(got) ? show(got.map((x) => String(x).slice(-3))) : show(got)}`);
    if (Array.isArray(got) && new Set(got).size !== got.length) wrong.push(`${what}: a key stands twice`);
    if (show([keys, shown, [...asked]]) !== before) wrong.push(`${what}: nextBatch changed its input`);
  }
  assert(wrong.length === 0, `CC19: ${wrong.join('; ')} (${ADR7} Decision 3, "Batches": "first those of the rows the table shows now, then the rest in the table's name order"; ${PLAN7}, nextBatch)`);
});

test('CC20: stripLine(total, missing) gives { id: "X37" } when no mark arrived (missing equals total), and { id: "X38", fills: { m: missing, n: total } } when some did, numbers both', () => {
  const C = lib7('CC20', 'stripLine');
  const cases = [
    ['no mark of 284 arrived', 284, 284, { id: 'X37' }],
    ['dog, its one mark missing', 1, 1, { id: 'X37' }],
    ['100 of 284 have no mark', 284, 100, { id: 'X38', fills: { m: 100, n: 284 } }],
    ['1 of 1,082 has no mark', 1082, 1, { id: 'X38', fills: { m: 1, n: 1082 } }],
  ];
  const wrong = [];
  for (const [what, total, missing, want] of cases) {
    let got;
    try { got = C.stripLine(total, missing); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `CC20: ${wrong.join('; ')} (${ADR7} Decision 4, "The strip", and Decision 5; ${PLAN7}, stripLine)`);
});

test('CC21: WORDS gains CP3, X37, X38, X105, X110 and X111 as the words file holds them, and X103 (four strings), X106 (two) and X243 (two) as lists in its order; X36, X39, X70, X102 and X104 stay', () => {
  const want = {
    CP3: words('CP3', 'Caption')[0],
    X37: words('X37')[0],
    X38: words('X38')[0],
    X105: words('X105')[0],
    X110: words('X110')[0],
    X111: words('X111')[0],
    X103: words('X103'),
    X106: words('X106'),
    X243: words('X243'),
  };
  const sizes = { X103: 4, X106: 2, X243: 2 };
  for (const [id, size] of Object.entries(sizes)) assert(want[id].length === size, `the words file's ${id} holds ${size} strings; it holds ${want[id].length}: ${show(want[id])}; the words file changed`);
  const kept = { X36: words('X36')[0], X39: words('X39')[0], X70: words('X70'), X102: words('X102'), X104: words('X104') };
  const { WORDS } = lib('CC21', 'explorerWords');
  const wrong = [];
  for (const [id, value] of Object.entries({ ...want, ...kept })) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)}`);
  }
  assert(wrong.length === 0, `CC21: ${wrong.length} value(s) missing or different: ${wrong.join('; ')} (${ADR7} Decision 7; story 7's test plan, "The words")`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #3, #4 and #7: the concept page's modules under src/lib${NL}`);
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
