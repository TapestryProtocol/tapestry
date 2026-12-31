'use strict';
/**
 * tapestry-explorer-read #5: one word's page, rendered in Node from the outside. Its head (K5 or K6, the name, T2), the
 * concept it is seen from and its address, the card "Validation nodes" with a row for each JSON Schema node, each row's
 * mark, reasons and line, the fail under the title, the card "Which concepts it belongs to", every part's designed
 * states, and the three reads it sends.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md
 *
 * Stack-free. The suite loads ui/src/pages/explorer/explorerRoutes.jsx through test/helpers/jsxRender.js and mounts its
 * routes under one route '/explorer', as App.jsx does, with a stand-in for ExplorerPage that renders
 * <Outlet context={{ onReadStatus }} /> and records each status the page hands it. The stand-in router, the design
 * system's Button and Card, the window and the layout are story 3's (test/tapestry-explorer-concept.test.js, whose
 * header describes them). fetch answers the three reads of ADR 0005 Decisions 2 to 4 by kind, from a fake graph of
 * words (makeWords) in the plan's shapes ("The three reads"), and lets a test hold, fail or refuse any of them:
 *   - 'page'      GET /api/tapestry/graph/list-validation-nodes  { node, pov, concepts, validationNodes }, B11's order
 *   - 'check'     GET /api/tapestry/graph/check-node              { node, pov, built, builtAt, json, checks }, the checks
 *                                                                 by concept name, then schema name
 *   - 'concepts'  GET /api/tapestry/graph/list-node-concepts      { node, pov, concepts, wordTypes }, by name
 * Story 6 adds a fourth, 'fields' (GET /api/tapestry/graph/list-node-fields), which this fake answers plainly so the page
 * that sends it still opens; test/tapestry-explorer-fields.test.js tests it. A key outside the fake's form (tk-…) is refused 400 invalid-input; a key no word holds, a change entry's among them,
 * 404 unknown-node. The words copy the shapes of the story's check figures: Rover, seen from dog; the concept header of
 * dog with two concepts, passing concept header's JSON Schema and failing word's twice with RS6's second form; tapestry
 * protocol, built and gone, failing graph, tapestry and word each with RS5 and RL1; Spot with four concepts, failing irish
 * setter's on a required field. Other words carry the rest: Lassie, never built (RS4); Westminster Kennel Club, one
 * mark of each kind, RS3, RS8 with its details, RS11 and X137's one-name form; grocery list, whose one concept has no
 * JSON Schema (X133); a tag node no concept reaches.
 *
 * What the page is read by (plan, "The page"; design guide, Mark row and Square tag): the card "Validation nodes" is
 * the design system's Card holding a heading that reads X130's title; it is a list, so each row is a list item (an li,
 * or role="listitem"); a mark is an element with the class explorer-mark and one of explorer-mark-passes,
 * explorer-mark-fails or explorer-mark-unchecked, holding an svg with aria-hidden="true" and the mark's word (W3); a
 * square tag carries the class explorer-square-tag, its text in mono; mono is a code element or the class mono or
 * explorer-mono; semibold is strong, b, the class explorer-name, or a class that names semibold. Every expected string
 * comes from product-team/guides/tapestry-explorer-design-words.md, read at run time; RS5's date is the words file's own
 * sample, "16 Nov 2026", and RS6's second form is checked against the words file's real sentence. FILLS' two new values
 * (thisWord, wordConcepts) are the plan's ("The words").
 *
 *   WP1  Rover from dog: K5 with dog in bold, the title, T2; one row, dog's JSON Schema, "Passes" with RS1; the address
 *        keeps the key and from, with no rewrite
 *   WP2  the concept header of dog with no from: K6 with 2; seen from concept header (X131 on its row); concept header
 *        "Passes", then word "Fails"; the address stays as opened
 *   WP3  a node no concept reaches: its name as title, nothing else, and "Go to Concepts", no rewrite with a from; a key
 *        that names no node, a change entry's and a key that is no tapestryKey: X49, X50 with the key, "Go to Concepts";
 *        no check-node read
 *   WP4  a from that names no concept of the word: seen from the first, the address rewritten with replace; a from that
 *        names a concept of the word stands, with no rewrite
 *   WP5  the card: X130's title and caption, the rows in the page read's order, each name a link to nodePath(schema),
 *        the concept semibold and plain, X131 on the seen-from row alone, each mark on its own row
 *   WP6  the three marks: the classes, the svg hidden, the words, no control; RS11 with RL5
 *   WP7  built gone: three rows "Fails", RS5 with the date, RL1 once under each; never built: RS4 with RL1
 *   WP8  the concept header of dog: word's row holds RS6's second form twice and RL6 once under the second, no "then"
 *        alone; RS3 with its name in mono, RS8 with "Show details", which shows the details in mono, RL6 once under it
 *   WP9  the fail under the title: the "Fails" mark, its first reason and that reason's line between the title and the
 *        cards, for built gone from tapestry and for Spot; nothing for Rover, a pass, an unchecked, or while marks read
 *   WP10 "Which concepts it belongs to": X134 after "Validation nodes", X135 with the concept in bold and its sets in
 *        B11's order, X136 with square tags in mono as stored, X137's two forms; X83 with no word types; L19 with no
 *        sets; set names plain
 *   WP11 the page read: X85 "Reading this word…" in the status region a render after it, over a bar for the title and a
 *        card of bars, and no check-node read; X43 "The Explorer could not read this word." with "Try again", which
 *        repeats the page read
 *   WP12 X104 "Checking…" in each mark's place while check-node reads, never "Could not be checked"; the rows stand
 *   WP13 check-node fails: X36 with "Try again" in the list's place, which repeats check-node alone; the head and the
 *        second card stay; nothing under the title
 *   WP14 no row: X133, and check-node is not called
 *   WP15 the second card's read: its status region right after its title, reading X85 "Reading the concepts this
 *        word belongs to…" a render after it stood empty, over bars; the region stays mounted, empty, once the read
 *        lands and when it fails; X43 "The Explorer could not read the concepts this word belongs to." with "Try
 *        again", which repeats that read alone while "Validation nodes" stays, and the caption lands again in the
 *        region that stood (review round 1, Blocking 2)
 *   WP16 a row whose check the marks read does not hold reads X39 "No mark"
 *   WP17 a 401 or a 403 on any of the three reads goes to the gate through onReadStatus
 *   WP18 the page's five files exist, the files that send the reads go through readAll.js and spell no Explorer
 *        address; each read is a GET whose query is node, then pov=everyone
 *
 * EXPECTED NOW (story 5, pre-implementation): every test FAILS. WP1 to WP17 stop at their first check, the route:
 * explorerRoutes.jsx holds no node/:key, so /explorer/node/{key} matches the Explorer's catch-all, which opens the
 * Concepts table with replace, and each test names the missing route (ADR 0005 Decision 6). WP18 stops at its first
 * check too: WordPage.jsx, ValidationNodes.jsx, WordConcepts.jsx, Mark.jsx and SquareTag.jsx do not exist (Decision 7).
 * The checks past that first one were run, while this suite was written, against a throwaway stand-in page outside the
 * repository (all 18 passed) and against broken copies of it (each break failed the tests that name it).
 *
 * EXPECTED NOW (review round 1, on the built page): WP15 fails because WordConcepts.jsx gives its card no status region,
 * so while the read runs a screen reader hears the title and then nothing (Blocking 2; design guide, Skeleton with its
 * caption, B34). Every other test passes.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0005';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const NODE_PATH = '/explorer/node';
/** ADR 0005 Decision 6: /explorer/node/{key}, then ?from={concept key} when a concept is named. */
const nodePath = (k, from) => `${NODE_PATH}/${k}${typeof from === 'string' && from !== '' ? `?from=${from}` : ''}`;
const LQ = String.fromCharCode(0x201C);
const RQ = String.fromCharCode(0x201D);
/** A value's words (ADR 0005 Decision 5): a string in curly quotes. */
const q = (s) => `${LQ}${s}${RQ}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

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
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r, `the words file has no row with the id ${id}`);
  assert(column in r.cells, `the words file's row ${id} has no column "${column}"`);
  const qs = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(qs.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return qs;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const rs = (id) => words(id, 'Sentence')[0];
  const rl = (id) => words(id, 'Line')[0];
  wCache = {
    K5: words('K5', 'Kind line')[0], K6: words('K6', 'Kind line')[0], T2: words('T2', 'Sentence')[0],
    marks: words('W3', 'Words'),
    X33: words('X33'), X36: words('X36')[0], X39: words('X39')[0], X43: words('X43')[0],
    X49: words('X49')[0], X50: words('X50')[0], X51: words('X51'), X83: words('X83')[0], X85: words('X85'),
    X104: words('X104'), X130: words('X130'), X131: words('X131')[0], X133: words('X133')[0], X134: words('X134')[0],
    X135: words('X135')[0], X136: words('X136')[0], X137: words('X137'), L19: words('L19')[0],
    RS1: rs('RS1'), RS2: rs('RS2'), RS3: rs('RS3'), RS4: rs('RS4'), RS5: rs('RS5'), RS6: words('RS6', 'Sentence'),
    RS8: rs('RS8'), RS10: rs('RS10'), RS11: rs('RS11'),
    RL1: rl('RL1'), RL4: rl('RL4'), RL5: rl('RL5'), RL6: rl('RL6'),
    // RS5's {date}, as the words file gives it: "16 Nov 2026" (ADR 0005 Decision 5: day, short month, year, in UTC).
    date: words('RS5', 'Fill slots and source')[0],
    // RS6's real sentences, both of the second form (the words file's last column).
    rs6Real: words('RS6', 'Fill slots and source'),
    // FILLS' two new values (plan, "The words"; ADR 0005 Decision 8).
    thisWord: 'this word',
    wordConcepts: 'the concepts this word belongs to',
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const MARK_OF = { passes: 0, fails: 1, unchecked: 2 };

// ── the fake graph of words ──────────────────────────────────────────────────────────────────────────────────────

const key = (slug) => `tk-${slug}`;
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeRow = (slug, name) => ({ address: `39999:${AUTHOR}:${slug}`, author: AUTHOR, name, own: false, tapestryKey: key(slug) });
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Text A to Z without case, then as written (nameOrder). */
const byLower = (a, b) => byCodePoint(String(a).toLowerCase(), String(b).toLowerCase()) || byCodePoint(a, b);

/** A concept as the reads give it: its header's tapestryKey, its name, its key (oKey), its superset and its one JSON
 *  Schema node (none with noSchema). */
function concept(slug, name, oKey, plural, o = {}) {
  return {
    slug, tapestryKey: key(slug), name, key: oKey,
    superset: { tapestryKey: key(`${slug}-superset`), name: `superset for the concept of ${plural}` },
    schema: o.noSchema ? null : { tapestryKey: key(`${slug}-jsonSchema`), name: `JSON schema for the concept of ${plural}` },
  };
}
const CPT = {
  dog: concept('dog', 'dog', 'dog', 'dogs'),
  conceptHeader: concept('concept-header', 'concept header', 'conceptHeader', 'concept headers'),
  word: concept('word', 'word', 'word', 'words'),
  graph: concept('graph', 'graph', 'graph', 'graphs'),
  tapestry: concept('tapestry', 'tapestry', 'tapestry', 'tapestries'),
  irishSetter: concept('irish-setter', 'irish setter', 'irishSetter', 'irish setters'),
  animal: concept('animal', 'animal', 'animal', 'animals'),
  club: concept('club', 'club', 'club', 'clubs'),
  organization: concept('organization', 'organization', 'organization', 'organizations'),
  note: concept('note', 'note', 'note', 'notes', { noSchema: true }),
};

// A check's parts (plan, "graph check-node"): outcome, cause, problem and findings.
const PASSES = { outcome: 'passes', cause: null, problem: null, findings: [] };
const NO_JSON = { outcome: 'fails', cause: 'no-json', problem: null, findings: [] };
const BAD_SCHEMA = { outcome: 'unchecked', cause: 'schema', problem: "the JSON schema doesn't compile: schema is invalid: data/type must be equal to one of the allowed values", findings: [] };
const failsWith = (...findings) => ({ outcome: 'fails', cause: null, problem: null, findings });
// Findings as check-node gives them: { keyword, path, schemaPath, params, words }, with holds for const, enum and contains.
const requiredIn = (section, name) => ({ keyword: 'required', path: section, schemaPath: `#/properties/${section}/required`, params: { missingProperty: name }, words: `\`${section}.${name}\` is required` });
const requiredTop = (name) => ({ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: name }, words: `\`${name}\` is required` });
const DETAILS = "`cameFrom` isn't a field the schema takes";
const extraField = (name) => ({ keyword: 'additionalProperties', path: '', schemaPath: '#/additionalProperties', params: { additionalProperty: name }, words: name === 'cameFrom' ? DETAILS : `\`${name}\` isn't a field the schema takes` });
// The concept word's old JSON Schema (the story's Planning evidence): if the word types contain X, they must be X alone.
const oneType = (i, value, holds) => ({ keyword: 'const', path: 'word.wordTypes', schemaPath: `#/allOf/${i}/then/properties/word/properties/wordTypes/const`, params: { allowedValue: value }, words: '`word.wordTypes` must be equal to constant', holds });
const ifThen = (i) => ({ keyword: 'if', path: '', schemaPath: `#/allOf/${i}/if`, params: { failingKeyword: 'then' }, words: "the element's JSON must match \"then\" schema" });

// tapestry protocol's build date: the day the words file's RS5 sample names.
const BUILT_AT = '2026-11-16T09:08:00.000Z';

/**
 * The words the reads answer from. Each word: its node row, its concepts in B11's order, the sets of each, a check for
 * each concept with a JSON Schema node, its build date and store state, its word types, and what each row of
 * "Validation nodes" should read (`want`: the mark, the reasons in order, each with its mono slots, and the line once
 * under the last).
 */
function makeWords() {
  const w = W();
  const words2 = new Map();
  const add = (slug, name, o) => {
    const wd = {
      slug, key: key(slug), node: nodeRow(slug, name), name,
      concepts: o.concepts || [], sets: o.sets || {}, checks: o.checks || {},
      built: o.built !== undefined ? o.built : true, builtAt: o.builtAt !== undefined ? o.builtAt : BUILT_AT,
      json: o.json || 'held', wordTypes: o.wordTypes === undefined ? null : o.wordTypes, want: o.want || {},
    };
    words2.set(wd.key, wd);
    return wd;
  };
  const pass = { mark: 'passes', reasons: [{ text: w.RS1, mono: [] }], line: null };
  const rs6 = (value, holds) => ({ text: fill(w.RS6[1], { path: 'word.wordTypes', value: q(value), items: holds.map(q).join(' and ') }), mono: ['word.wordTypes'] });
  const rs5 = { text: fill(w.RS5, { date: w.date }), mono: [] };

  // Rover: an element of dog alone, directly in dog's superset; passes; word types word, dog and goldenRetriever.
  add('rover', 'Rover', {
    concepts: [CPT.dog], checks: { [CPT.dog.tapestryKey]: PASSES },
    wordTypes: ['word', 'dog', 'goldenRetriever'], want: { [CPT.dog.tapestryKey]: pass },
  });
  // The concept header of dog: an element of concept header and of word; passes concept header's JSON Schema and fails
  // word's old one twice, each "then" with an "if" beside it.
  const holds = ['word', 'conceptHeader'];
  const dogHeader = {
    concepts: [CPT.conceptHeader, CPT.word],
    checks: { [CPT.conceptHeader.tapestryKey]: PASSES, [CPT.word.tapestryKey]: failsWith(oneType(12, 'conceptHeader', holds), ifThen(12), oneType(46, 'word', holds), ifThen(46)) },
    wordTypes: holds,
    want: {
      [CPT.conceptHeader.tapestryKey]: pass,
      [CPT.word.tapestryKey]: { mark: 'fails', reasons: [rs6('conceptHeader', holds), rs6('word', holds)], line: w.RL6 },
    },
  };
  // Its key is the concept dog's own.
  { const wd = add('dog', 'dog', dogHeader); assert(wd.key === CPT.dog.tapestryKey, 'the fake: the concept header of dog is dog\'s tapestryKey'); }
  // tapestry protocol: an element of graph, tapestry and word, built on 16 Nov 2026, and the store holds nothing.
  add('tapestry-protocol', 'tapestry protocol', {
    concepts: [CPT.graph, CPT.tapestry, CPT.word], json: 'missing', wordTypes: null,
    checks: { [CPT.graph.tapestryKey]: NO_JSON, [CPT.tapestry.tapestryKey]: NO_JSON, [CPT.word.tapestryKey]: NO_JSON },
    want: Object.fromEntries([CPT.graph, CPT.tapestry, CPT.word].map((c) => [c.tapestryKey, { mark: 'fails', reasons: [rs5], line: w.RL1 }])),
  });
  // Spot: irish setter, dog, animal, word, each under the next; directly in irish setter's superset, which each concept's
  // thread reaches; fails irish setter's JSON Schema on a required field.
  const SPOT = [CPT.irishSetter, CPT.dog, CPT.animal, CPT.word];
  add('spot', 'Spot', {
    concepts: SPOT, sets: Object.fromEntries(SPOT.map((c) => [c.tapestryKey, [CPT.irishSetter.superset]])),
    checks: Object.fromEntries(SPOT.map((c) => [c.tapestryKey, c === CPT.irishSetter ? failsWith(requiredIn('irishSetter', 'coatColor')) : PASSES])),
    wordTypes: ['word', 'animal', 'dog', 'irishSetter'],
    want: Object.fromEntries(SPOT.map((c) => [c.tapestryKey, c === CPT.irishSetter
      ? { mark: 'fails', reasons: [{ text: fill(w.RS2, { path: 'irishSetter.coatColor' }), mono: ['irishSetter.coatColor'] }], line: w.RL6 }
      : pass])),
  });
  // Lassie: an element of dog, never built, and the store holds nothing.
  add('lassie', 'Lassie', {
    concepts: [CPT.dog], built: false, builtAt: null, json: 'missing', wordTypes: null,
    checks: { [CPT.dog.tapestryKey]: NO_JSON }, want: { [CPT.dog.tapestryKey]: { mark: 'fails', reasons: [{ text: w.RS4, mono: [] }], line: w.RL1 } },
  });
  // Westminster Kennel Club: one mark of each kind. organization's JSON Schema takes no field it does not name, and the
  // build put cameFrom in (ADR 0005 Decision 9, case 3); word's JSON Schema does not compile.
  add('kennel-club', 'Westminster Kennel Club', {
    concepts: [CPT.club, CPT.organization, CPT.word], wordTypes: ['word', 'club', 'kennelClub'],
    checks: { [CPT.club.tapestryKey]: PASSES, [CPT.organization.tapestryKey]: failsWith(requiredTop('organization'), extraField('cameFrom')), [CPT.word.tapestryKey]: BAD_SCHEMA },
    want: {
      [CPT.club.tapestryKey]: pass,
      [CPT.organization.tapestryKey]: { mark: 'fails', reasons: [{ text: fill(w.RS3, { name: 'organization' }), mono: ['organization'] }, { text: w.RS8, mono: [], details: DETAILS }], line: w.RL6 },
      [CPT.word.tapestryKey]: { mark: 'unchecked', reasons: [{ text: w.RS11, mono: [] }], line: w.RL5 },
    },
  });
  // grocery list: an element of note, which has no JSON Schema node.
  add('grocery-list', 'grocery list', { concepts: [CPT.note], wordTypes: ['note'] });
  // A tag node: no concept reaches it.
  add('tag-node', 'a tag node', { concepts: [], json: 'missing', built: false, builtAt: null });
  return { words: words2 };
}

const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error, input) => ({ __status: status, body: { success: false, error, code, ...(input ? { input } : {}) } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

/** The answers of a word's three reads, in the plan's shapes ("The three reads"). */
function pageData(wd) {
  return {
    node: wd.node, pov: POV,
    concepts: wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name })),
    validationNodes: wd.concepts.filter((c) => c.schema).map((c) => ({ tapestryKey: c.schema.tapestryKey, name: c.schema.name, concept: c.tapestryKey })),
  };
}
function checkData(wd) {
  const checks = wd.concepts.filter((c) => c.schema && wd.checks[c.tapestryKey]).map((c) => ({
    schema: { tapestryKey: c.schema.tapestryKey, name: c.schema.name },
    concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key },
    ...wd.checks[c.tapestryKey],
  })).sort((a, b) => byLower(a.concept.name, b.concept.name) || byLower(a.schema.name, b.schema.name) || byCodePoint(a.schema.tapestryKey, b.schema.tapestryKey));
  return { node: wd.key, pov: POV, built: wd.built, builtAt: wd.builtAt, json: wd.json, checks };
}
function conceptsData(wd) {
  const concepts = wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key, sets: wd.sets[c.tapestryKey] || [c.superset] }))
    .sort((a, b) => byLower(a.name, b.name) || byCodePoint(a.tapestryKey, b.tapestryKey));
  return { node: wd.key, pov: POV, concepts, wordTypes: wd.wordTypes };
}
/** Story 6's fourth read, graph list-node-fields (ADR tapestry-explorer-read/0006 Decision 1), so the word page that
 *  sends it still opens here: a plain answer in its shape, with no Tapestry JSON. Story 6's own suite,
 *  test/tapestry-explorer-fields.test.js, tests what the page makes of it. */
function fieldsData(wd) {
  const concepts = wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key }))
    .sort((a, b) => byLower(a.name, b.name) || byCodePoint(a.tapestryKey, b.tapestryKey));
  const schemas = checkData(wd).checks.map((c) => ({ schema: c.schema, concept: c.concept, fields: [] }));
  return { node: wd.key, pov: POV, header: false, json: 'missing', concepts, sections: {}, schemas };
}
function defaultAnswer(G, call) {
  const k = call.query.get('node');
  // A key outside the fake's form is no tapestryKey at all: the read refuses it before any lookup, as KEY_PATTERN does.
  if (!/^tk-/.test(String(k))) return refused(400, 'invalid-input', `'node' must match pattern "^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$".`, 'node');
  const wd = G.words.get(k);
  // A key that names no node, or a change entry, is unknown-node (ADR 0005 Decision 2, Refusals).
  if (!wd) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which node names.`, 'node');
  if (call.kind === 'describeNonWord') {
    if (!wd) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which node names.`, 'node');
    return ok({ node: wd.node, kind: wd.concepts.length ? 'word' : 'outside', workedOutName: null, pov: POV });
  }
  if (call.kind === 'page') return ok(pageData(wd));
  if (call.kind === 'check') return ok(checkData(wd));
  if (call.kind === 'concepts') return ok(conceptsData(wd));
  if (call.kind === 'fields') return ok(fieldsData(wd));
  return R500;
}
const KINDS = { 'list-validation-nodes': 'page', 'check-node': 'check', 'list-node-concepts': 'concepts', 'list-node-fields': 'fields', 'describe-non-word': 'describeNonWord' };

/** An answer the test holds until it calls release(answer). */
function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
/** A queue of answers, the last one repeating; an item may be a function of the call, or null for the default. */
function seq(x) {
  const items = Array.isArray(x) ? x.slice() : [x];
  return (call) => {
    const item = items.length > 1 ? items.shift() : items[0];
    return typeof item === 'function' ? item(call) : item;
  };
}
function makeFetch(G, answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && KINDS[op];
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    const s = a && a.__status !== undefined ? a : { __status: 200, body: a };
    const response = {
      ok: s.__status >= 200 && s.__status < 300,
      status: s.__status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => JSON.parse(JSON.stringify(s.body)),
      text: async () => JSON.stringify(s.body),
    };
    response.clone = () => response;
    return response;
  }
  return { fetch, calls, unknown };
}

// ── the stand-in router (story 3's, test/tapestry-explorer-concept.test.js) ─────────────────────────────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
function flatten(routes, parents = [], base = '') {
  const out = [];
  routes.forEach((route) => {
    const own = route.path || '';
    const full = own.startsWith('/') ? own : joinPaths(base, own);
    const chain = [...parents, { route, path: full }];
    if (route.children && route.children.length) out.push(...flatten(route.children, chain, full));
    if (route.path == null && !route.index) return;
    const segs = full.split('/');
    let score = segs.length + (segs.includes('*') ? -2 : 0) + (route.index ? 2 : 0);
    for (const s of segs) if (s !== '*') score += PARAM.test(s) ? 3 : s === '' ? 1 : 10;
    out.push({ path: full, chain, score });
  });
  return out;
}
function matchRoutes(tree, pathname) {
  const branches = flatten(tree).map((b, i) => ({ ...b, i })).sort((a, b) => b.score - a.score || a.i - b.i);
  const segs = segsOf(pathname).map(decodeURIComponent);
  for (const b of branches) {
    const pat = segsOf(b.path);
    const params = {};
    let ok2 = true;
    let splat = false;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); splat = true; break; }
      if (i >= segs.length) { ok2 = false; break; }
      if (PARAM.test(pat[i])) params[pat[i].slice(1)] = segs[i];
      else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) { ok2 = false; break; }
    }
    if (!ok2 || (!splat && segs.length !== pat.length)) continue;
    return b.chain.map((m) => {
      const fixed = segsOf(m.path).filter((s) => s !== '*').length;
      return { route: m.route, params, pathnameBase: `/${segs.slice(0, fixed).join('/')}`, splat: segsOf(m.path).includes('*') };
    });
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: there is no entry before this one'); r.at -= 1; tell(); };
  return r;
}
function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}${(to && to.hash) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    assert(!m.splat, `a relative address (${show(s)}) inside the splat route ${show(m.route.path)}: give an absolute one there (plan, "The stand-in router")`);
    const [p, qs] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${qs ? `?${qs}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const press2 = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press2(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press2(href, props.replace);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace }); }, [target]);
    return null;
  }
  const navigators = new Map();
  const module = {
    __esModule: true,
    Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => { const c = useRoute(); return { ...c.matches[c.depth].params }; },
    useLocation: () => r.location(),
    useSearchParams: () => {
      if (!ref.setSearch) {
        ref.setSearch = (next, options) => {
          const cur = new URLSearchParams(r.location().search);
          const v = typeof next === 'function' ? next(cur) : next;
          const qs = new URLSearchParams(v).toString();
          r.writes.push({ pathname: r.location().pathname, search: qs, options: options === undefined ? null : options });
          r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, options || {});
        };
      }
      return [new URLSearchParams(r.location().search), ref.setSearch];
    },
    useNavigate: () => {
      const c = useRoute();
      const base = c.matches[c.depth].pathnameBase;
      if (!navigators.has(base)) navigators.set(base, (to, opts = {}) => (typeof to === 'number' ? (to === -1 ? r.back() : assert(false, `navigate(${to})`)) : r.go(resolveTo(to, c), opts)));
      return navigators.get(base);
    },
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) { ref.unmatched.push(r.location().pathname); return null; }
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}

// ── the design system, layout and the globals ────────────────────────────────────────────────────────────────────

function attachRefs(tree) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    const lines = Math.max(1, Math.ceil(text(x).length / 60));
    let top = 0;
    const node = {
      scrollHeight: 20 * lines, clientHeight: 20 * Math.min(lines, 6), offsetHeight: 20 * Math.min(lines, 6), scrollWidth: 300, clientWidth: 300,
      get scrollTop() { return top; }, set scrollTop(v) { top = v; },
      scrollLeft: 0, value: x.props.value === undefined ? '' : String(x.props.value), style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      focus() {}, blur() {}, select() {}, scrollIntoView() {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
      contains: () => false, getAttribute: () => null, setAttribute() {}, removeAttribute() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 300, bottom: 20, width: 300, height: 20 * Math.min(lines, 6) }),
    };
    if (typeof x.props.ref === 'function') x.props.ref(node);
    else if (typeof x.props.ref === 'object') x.props.ref.current = node;
  }
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const win = {
    document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: NODE_PATH, search: '', hash: '', href: `https://${HOST}${NODE_PATH}` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}
function stubMap(h, ref) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  const router = routerModule(h, ref);
  ref.RouterRoot = router.RouterRoot;
  ref.routerModule = router.module;
  return {
    'react-router-dom': router.module,
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}

// ── opening a word ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Explorer's routes at o.at. o.answers replaces a read's answers by kind ('page', 'check', 'concepts'): an
 * answer, a queue, a function of the call, hold(), or null for the fake's.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), `ui/src/pages/explorer/explorerRoutes.jsx does not exist, so there are no routes to open (${ADR} Decision 6: "The route")`);
  const p = { status: [], statuses: [], router: makeRouter(o.at), handlerErrors: [] };
  p.G = o.graph || makeWords();
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(tree); p.statuses.push(statusTexts(tree)); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), `explorerRoutes.jsx exports the Explorer's child routes; got ${show(mod && Object.keys(mod))}`);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); } };
    // The stand-in for ExplorerPage: the frame and the gate are story 1's, tested by its page suite.
    function ExplorerShell() { return h(Outlet, { context }); }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `the page asked for an address the test does not serve: ${show(p.f.unknown)}`);
    assert(p.ref.unmatched.length === 0, `an address matched no route: ${show(p.ref.unmatched)}`);
    assert(p.handlerErrors.length === 0, `a press raised an error: ${show(p.handlerErrors.map((e) => firstLine(e && e.message)))}`);
  } finally { p.restore(); }
}
/** The page stayed on a word's address. Today /explorer/node/{key} matches the catch-all, which opens the Concepts
 *  table with replace, so every test fails here first and names what is missing. */
function onRoute(p, at, where) {
  const got = p.router.location().pathname;
  assert(got.startsWith(`${NODE_PATH}/`), `${where}: ${at} opens a word's page and stays under ${NODE_PATH}/; the page went to ${got}${p.router.navs.length ? ` (${show(p.router.navs)})` : ''}. explorerRoutes.jsx needs the route node/:key with WordPage, inside /explorer (${ADR} Decision 6: "The route")`);
}
async function onWord(o, where, body) {
  await withPage(o, async (p) => { onRoute(p, o.at, where); await body(p); });
}

// ── reading the tree ─────────────────────────────────────────────────────────────────────────────────────────────

const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s);
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s);
const hasClass = (x, name) => isNode(x) && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const cardsIn = (scope) => all(scope, (x) => isNode(x) && x.props['data-ds'] === 'Card');
/** The still bars of a part: each empty element hidden from assistive technology, or under one that is. */
function hiddenBars(scope) {
  const out = [];
  (function go(x, hidden) {
    if (!x || typeof x === 'string') return;
    const h = hidden || isHidden(x);
    const kids = x.children || [];
    if (h && !kids.some((c) => typeof c !== 'string' || c.trim()) && !['br', 'img', 'input', 'svg', 'path', 'circle', 'rect', 'polygon'].includes(x.type)) out.push(x);
    kids.forEach((c) => go(c, h));
  })(scope, false);
  return out;
}
/** Each status region of a tree as [where, words]: where is the title of the card that holds it, or "page". */
function statusTexts(tree) {
  const cards = all(tree, (x) => isNode(x) && x.props['data-ds'] === 'Card');
  return all(tree, (x) => isNode(x) && x.props.role === 'status').map((x) => {
    const card = cards.filter((c) => contains(c, x)).pop();
    const h = card ? all(card, (y) => isNode(y) && /^h[1-6]$/.test(y.type))[0] : null;
    return [card ? (h ? flat(text(h)) : 'card') : 'page', flat(text(x))];
  });
}
/** Whether `caption` first stood in a status region a render after that same region stood empty (B34). */
function heldBack(p, caption, from = 0) {
  const i = p.statuses.findIndex((s, j) => j >= from && s.some(([, w]) => w === caption));
  if (i < 1) return false;
  const where = p.statuses[i].find(([, w]) => w === caption)[0];
  return p.statuses[i - 1].some(([w, ws]) => w === where && ws === '');
}
/** A card's status regions: how many it holds, whether the first stands right after the card's title, and its words
 *  (story 3's, test/tapestry-explorer-concept.test.js: a region that keeps its place keeps its node, so a caption that
 *  arrives later lands in a region that already stood). */
function cardRegion(card, title) {
  const regions = all(card, (x) => isNode(x) && x.props.role === 'status');
  const kids = (card.children || []).filter(isNode);
  // A title with {name} (X134) matches with any name: wordCard has already found the card by the page's own name.
  const [before, after] = String(title).split('{name}');
  const isTitle = (s) => (after === undefined ? s === title : s.startsWith(before) && s.endsWith(after) && s.length > before.length + after.length);
  const afterTitle = kids.length > 1 && /^h[1-6]$/.test(kids[0].type) && isTitle(flat(text(kids[0]))) && kids[1].props.role === 'status';
  return { count: regions.length, afterTitle, words: regions.length ? flat(text(regions[0])) : null };
}
const regionWrong = (r, want) => (r.count === 1 && r.afterTitle && r.words === want ? null : `one status region right after the title, reading ${show(want)}; got ${r.count} region(s)${r.count ? `, ${r.afterTitle ? 'after the title' : 'not right after the title'}, reading ${show(r.words)}` : ''}`);
/** The alert that reads `sentence`, and its Try again. */
function failure(scope, sentence) {
  const alerts = visibleAll(scope, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33[0]) : null };
}
/** Each element's place in document order. */
function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function go(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) go(c); })(tree);
  return at;
}
/** The deepest visible elements whose words, a button's left out, are exactly `s`: one for each place they stand. A
 *  sentence and the button that follows it in one paragraph (RS8 and "Show details") still read as the sentence. */
function blocks(scope, s) {
  const hits = visibleAll(scope, (x) => !isButton(x) && flat(vtext(x, isButton)) === s);
  return hits.filter((x) => !hits.some((y) => y !== x && contains(x, y)));
}
const textAt = (scope, s) => blocks(scope, s)[0] || null;
const isMono = (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono');
/** The words of each outermost element in mono. */
function monoTexts(scope) {
  const out = [];
  (function go(x) {
    if (!x || typeof x === 'string' || isHidden(x)) return;
    if (isMono(x)) { out.push(flat(vtext(x))); return; }
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
const isSemibold = (x) => x.type === 'strong' || x.type === 'b' || hasClass(x, 'explorer-name') || /semibold/.test(String(x.props.className || ''));
/** The design system's Card that holds a heading reading `title`. */
/** A card by its title. A title with {name} (X134 since the design round of tapestry-explorer-change: "Concepts {name} is an
 *  element of") is filled with the page's own title, the word's name, so the card must name the word it stands on. */
const titled = (tree, title) => (String(title).includes('{name}') ? fill(title, { name: h1s(tree)[0] }) : title);
function wordCard(tree, title) {
  const want = titled(tree, title);
  const hits = cardsIn(tree).filter((c) => visibleAll(c, (x) => /^h[1-6]$/.test(x.type) && flat(vtext(x)) === want).length > 0);
  return hits.find((c) => !hits.some((d) => d !== c && contains(c, d))) || null;
}
/** The rows of "Validation nodes": the outermost list items of its card (design guide, Mark row: "It is a list"). */
function rowsOf(tree) {
  const card = wordCard(tree, W().X130[0]);
  if (!card) return null;
  const items = visibleAll(card, (x) => x.type === 'li' || x.props.role === 'listitem');
  return items.filter((x) => !items.some((y) => y !== x && contains(y, x)));
}
const marksIn = (scope) => visibleAll(scope, (x) => hasClass(x, 'explorer-mark'));
const outsideCards = (tree, list) => list.filter((x) => !cardsIn(tree).some((c) => contains(c, x)));
async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const wordOf = (p, slug) => p.G.words.get(key(slug));
function wayBack(tree) {
  const a = linkNamed(tree, W().X51[2]);
  return a && a.props.href === CONCEPTS ? a : null;
}

// ── a row of "Validation nodes", checked against the fake ────────────────────────────────────────────────────────

/** One mark's wrongs: the classes, the svg hidden from assistive technology, the word, and no control. */
function markWrong(mark, outcome) {
  const w = W();
  const out = [];
  const word = w.marks[MARK_OF[outcome]];
  if (!hasClass(mark, `explorer-mark-${outcome}`)) out.push(`the mark carries explorer-mark-${outcome}; its classes read ${show(mark.props.className)}`);
  const svgs = all(mark, (x) => isNode(x) && x.type === 'svg');
  if (!svgs.length || !svgs.every(isHidden)) out.push(`the mark's shape is an svg with aria-hidden="true", so its word alone names it (${ADR} Decision 7); got ${svgs.length} svg(s)${svgs.length ? `, aria-hidden ${show(svgs.map((s) => s.props['aria-hidden']))}` : ''}`);
  if (flat(vtext(mark)) !== word) out.push(`the mark reads "${word}" (W3); got ${show(flat(vtext(mark)))}`);
  if (isButton(mark) || isLink(mark) || buttonsIn(mark).length || linksIn(mark).length) out.push('a mark is no control (design guide, The three marks)');
  return out;
}
/**
 * A row's wrongs against its concept and its fake answer: the JSON Schema node's name as a link to nodePath(schema),
 * the concept's name semibold and plain, X131 on the seen-from row alone, the mark, and (with o.reasons) every reason in
 * order, each once, its mono slots, then the line once under the last.
 */
function rowWrong(row, c, want, seen, o = { reasons: true }) {
  const w = W();
  const out = [];
  const links = linksIn(row);
  const href = nodePath(c.schema.tapestryKey);
  if (links.length !== 1 || flat(vtext(links[0])) !== c.schema.name || links[0].props.href !== href) out.push(`one link, "${c.schema.name}", to ${href} (${ADR} Decision 7: "The JSON Schema node's name as a link ... to its page (nodePath(key))"); got ${show(links.map((a) => [flat(vtext(a)), a.props.href]))}`);
  const named = blocks(row, c.name).filter((x) => !links.some((a) => contains(a, x)));
  const semibold = named.some((x) => isSemibold(x) || visibleAll(x, isSemibold).some((y) => flat(vtext(y)) === c.name));
  if (!named.length || !semibold) out.push(`the concept's name "${c.name}" stands alone as semibold plain text, no link (Mark row; story, the Product Owner's calls); ${named.length ? 'it is not semibold' : 'no element reads it alone outside a link'}`);
  const tag = blocks(row, w.X131).length;
  if (tag !== (seen ? 1 : 0)) out.push(`${seen ? 'the seen-from row carries' : 'a row not seen from carries no'} "${w.X131}" (X131); got ${tag}`);
  const marks = marksIn(row);
  if (marks.length !== 1) out.push(`one mark (an element with the class explorer-mark); got ${marks.length}${marks.length ? '' : `, the row reading ${show(flat(vtext(row)))}`}`);
  else out.push(...markWrong(marks[0], want.mark));
  if (!o.reasons) return out;
  const at = orderOf(row);
  let last = -1;
  for (const r of want.reasons) {
    const bs = blocks(row, r.text);
    if (bs.length !== 1) { out.push(`the reason "${r.text}" stands once; got ${bs.length}`); continue; }
    if (at.get(bs[0]) < last) out.push(`the reason "${r.text}" follows the one before it, in the check's order`);
    last = at.get(bs[0]);
    const mono = monoTexts(bs[0]);
    if (show(mono) !== show(r.mono)) out.push(`in "${r.text}", ${r.mono.length ? `${show(r.mono)} stand${r.mono.length > 1 ? '' : 's'} in mono` : 'no part stands in mono'} (plan, reasonsOf: mono); mono holds ${show(mono)}`);
  }
  const lines = [w.RL1, w.RL4, w.RL5, w.RL6];
  for (const l of lines) {
    const n = blocks(row, l).length;
    if (l === want.line) {
      if (n !== 1) out.push(`the line "${l}" stands once, under the last reason it serves (words file §4.2); got ${n}`);
      else if (at.get(blocks(row, l)[0]) < last) out.push(`the line "${l}" stands under the last reason`);
    } else if (n) out.push(`the row holds no line "${l}"; got ${n}`);
  }
  // Every reason the row may show, so that one the check did not ask for fails: an "if" alone reads RS8 (words file
  // §4.2: a finding that says only that the JSON must match a "then" branch never shows alone).
  const shown = [w.RS1, w.RS4, w.RS8, w.RS10, w.RS11].filter((s) => blocks(row, s).length && !want.reasons.some((r) => r.text === s));
  if (shown.length) out.push(`the row shows no reason the check did not give; got ${show(shown)}`);
  return out;
}
/** Check every row of a word against the fake, in the page read's order, seen from `seen`. */
function rowsWrong(tree, wd, seen, o) {
  const rows = rowsOf(tree);
  if (!rows) return [`the card "${W().X130[0]}" stands, the design system's Card with a heading that reads it (${ADR} Decision 7)`];
  const want = wd.concepts.filter((c) => c.schema);
  if (rows.length !== want.length) return [`one row for each JSON Schema node, ${want.length} in all; got ${rows.length} row(s): ${show(rows.map((r) => flat(vtext(r))))}`];
  return rows.flatMap((row, i) => rowWrong(row, want[i], wd.want[want[i].tapestryKey], want[i].tapestryKey === seen, o).map((x) => `row ${i + 1} (${want[i].name}): ${x}`));
}

// ── WP1 to WP4: opening a word, its head and its address ─────────────────────────────────────────────────────────

test('WP1: Rover opened from dog reads the kind line K5 with dog in bold, its name as the one h1 and T2 under it; "Validation nodes" holds one row, the JSON Schema of dog, with "Passes" and RS1; the address keeps the word\'s key and the concept it is seen from, with no rewrite', async () => {
  const w = W();
  const at = nodePath(key('rover'), CPT.dog.tapestryKey);
  await onWord({ at }, 'WP1', async (p) => {
    const tree = p.env.tree;
    const k5 = fill(w.K5, { concept: 'dog' });
    const line = textAt(tree, plain(k5));
    assert(line && show(bolds(line)) === show(['dog']), `WP1: the kind line reads "${plain(k5)}", dog in bold (K5; story, "Opening a word", check figure Rover)`);
    assert(show(h1s(tree)) === show(['Rover']), `WP1: the page's one h1 is the word's name; got ${show(h1s(tree))}`);
    assert(hasText(tree, w.T2), `WP1: the sentence under the title reads T2: "${w.T2}"`);
    const order = orderOf(tree);
    const title = visibleAll(tree, (x) => x.type === 'h1')[0];
    assert(order.get(title) < order.get(line) && order.get(line) < order.get(textAt(tree, w.T2)), 'WP1: the title, then the kind line, then T2 (ADR tapestry-explorer-finish/0010 Decision 2)');
    const wrong = rowsWrong(tree, wordOf(p, 'rover'), CPT.dog.tapestryKey);
    assert(wrong.length === 0, `WP1: ${wrong.join('; ')} (story, check figure: Rover holds one row, the JSON Schema of dog, with "Passes")`);
    assert(p.router.here() === at && p.router.navs.length === 0, `WP1: the address keeps the key and from=dog, as opened, with no rewrite (B24; ${ADR} Decision 6); at ${p.router.here()}, navigations ${show(p.router.navs)}`);
  });
});

test('WP2: the concept header of dog opened with no concept to be seen from reads K6 with 2, is seen from concept header, the first concept of B11\'s order, whose row carries "seen from here", and reads concept header "Passes", then word "Fails"; the address stays as opened', async () => {
  const w = W();
  const at = nodePath(CPT.dog.tapestryKey);
  await onWord({ at }, 'WP2', async (p) => {
    const tree = p.env.tree;
    const k6 = fill(w.K6, { n: 2 });
    assert(hasText(tree, k6), `WP2: the kind line reads "${k6}" (K6; story, check figure: the concept header of dog)`);
    assert(show(h1s(tree)) === show(['dog']) && hasText(tree, w.T2), `WP2: the title reads dog and T2 stands; got ${show(h1s(tree))}`);
    const wrong = rowsWrong(tree, wordOf(p, 'dog'), CPT.conceptHeader.tapestryKey, { reasons: false });
    assert(wrong.length === 0, `WP2: ${wrong.join('; ')} (story, check figure: concept header with "Passes", then word with "Fails"; seen from concept header)`);
    assert(p.router.here() === at && p.router.navs.length === 0, `WP2: with no from, the address stays as opened (${ADR} Decision 6: "With no from, it ... leaves the address alone"); at ${p.router.here()}, navigations ${show(p.router.navs)}`);
  });
});

test('WP3: a node no concept reaches renders its outside-every-concept page with no word line, no check-node read and no rewrite of a from; a key that names no node, a change entry\'s key and a key that is no tapestryKey show X49, X50 with the key as written and "Go to Concepts"; neither reads check-node', async () => {
  const w = W();
  const kindStart = plain(w.K5).split('{')[0];
  for (const at of [nodePath(key('tag-node')), nodePath(key('tag-node'), CPT.dog.tapestryKey)]) {
    await onWord({ at }, 'WP3', async (p) => {
      const tree = p.env.tree;
      assert(show(h1s(tree)) === show(['a tag node']), `WP3 (${at}): the title reads the node's name; got ${show(h1s(tree))}`);
      const said = [w.T2, w.X130[0], titled(tree, w.X134), w.X49, w.X133].filter((s) => hasText(tree, s));
      assert(!flat(vtext(tree)).includes(kindStart) && said.length === 0, `WP3 (${at}): no word kind line, no T2, no word cards; got ${show(said)}`);
      assert(reads(p, 'check').length === 0, `WP3 (${at}): no check-node read; got ${reads(p, 'check').length}`);
      assert(p.router.here() === at && p.router.navs.length === 0, `WP3 (${at}): no rewrite of the address; navigations ${show(p.router.navs)}`);
    });
  }
  for (const k of [key('missing'), key('change-entry'), 'dog']) {
    await onWord({ at: nodePath(k) }, 'WP3', async (p) => {
      const tree = p.env.tree;
      assert(show(h1s(tree)) === show([w.X49]), `WP3 (${k}): the title reads X49 (story, "Designed states"; ${ADR} Decision 9, case 4); got ${show(h1s(tree))}`);
      assert(hasText(tree, fill(w.X50, { tapestryKey: k })), `WP3 (${k}): the line reads X50 with the key: "${fill(w.X50, { tapestryKey: k })}"`);
      assert(wayBack(tree) && !failure(tree, fill(w.X43, { name: w.thisWord })).alert, `WP3 (${k}): "${w.X51[2]}" stands, and no X43`);
      assert(reads(p, 'check').length === 0 && !hasText(tree, w.X130[0]), `WP3 (${k}): no check-node read and no card`);
    });
  }
});

test('WP4: an address whose from names no concept of the word shows it seen from the first concept of B11\'s order and rewrites the address with replace; a from that names a concept of the word, not the first, stands with no rewrite', async () => {
  const w = W();
  const dog = CPT.dog.tapestryKey;
  const at = nodePath(dog, CPT.graph.tapestryKey);
  await onWord({ at }, 'WP4', async (p) => {
    const wrong = rowsWrong(p.env.tree, wordOf(p, 'dog'), CPT.conceptHeader.tapestryKey, { reasons: false });
    assert(wrong.length === 0, `WP4: from=graph names no concept of the concept header of dog, so it is seen from concept header (${ADR} Decision 6; story, the Product Owner's calls); ${wrong.join('; ')}`);
    const navs = p.router.navs;
    const okAt = [nodePath(dog, CPT.conceptHeader.tapestryKey), nodePath(dog)];
    assert(navs.length >= 1 && navs.every((x) => x.replace) && okAt.includes(p.router.here()), `WP4: the address is rewritten with replace, to the word seen from concept header (${ADR} Decision 6: "rewrites the address with replace, as B24 asks"); want ${show(okAt)} by replace, at ${p.router.here()}, navigations ${show(navs)}`);
  });
  const spot = nodePath(key('spot'), dog);
  await onWord({ at: spot }, 'WP4', async (p) => {
    const wrong = rowsWrong(p.env.tree, wordOf(p, 'spot'), dog, { reasons: false });
    assert(wrong.length === 0, `WP4: Spot opened from dog is seen from dog, not irish setter (B11: "A word opened from a concept's table ... opens seen from that concept"); ${wrong.join('; ')}`);
    assert(p.router.here() === spot && p.router.navs.length === 0, `WP4: and the address stands; at ${p.router.here()}, navigations ${show(p.router.navs)}`);
  });
});

// ── WP5 to WP8: "Validation nodes", its marks and its reasons ────────────────────────────────────────────────────

test('WP5: "Validation nodes" is a card titled X130 with its caption, one row for each JSON Schema node in the page read\'s order, though check-node answers by concept name; each row\'s name is a link to nodePath(schema), its concept\'s name semibold plain text, "seen from here" on the seen-from row alone, and each mark on its own row', async () => {
  const w = W();
  await onWord({ at: nodePath(key('spot')) }, 'WP5', async (p) => {
    const tree = p.env.tree;
    const card = wordCard(tree, w.X130[0]);
    assert(card, `WP5: the card "${w.X130[0]}" (X130) is the design system's Card with that heading (${ADR} Decision 7; design guide, Mark row)`);
    assert(hasText(card, w.X130[1]), `WP5: the card's caption reads "${w.X130[1]}" (X130)`);
    const wd = wordOf(p, 'spot');
    const byName = checkData(wd).checks.map((c) => c.concept.name);
    assert(show(byName) === show(['animal', 'dog', 'irish setter', 'word']), `WP5: the fake's check-node answers by concept name; got ${show(byName)}`);
    const wrong = rowsWrong(tree, wd, CPT.irishSetter.tapestryKey);
    assert(wrong.length === 0, `WP5: Spot's rows read irish setter, dog, animal, word, B11's order (${ADR} Decision 1), each mark placed by its schema's key (plan, orderChecks): ${wrong.join('; ')}`);
  });
});

test('WP6: the three marks: "Passes", "Fails" and "Could not be checked", each an element with explorer-mark and its own class, its shape an svg hidden from assistive technology, its word alone naming it, and no control; "Could not be checked" for a JSON Schema the Explorer cannot use reads RS11 with RL5', async () => {
  await onWord({ at: nodePath(key('kennel-club')) }, 'WP6', async (p) => {
    const wd = wordOf(p, 'kennel-club');
    const wrong = rowsWrong(p.env.tree, wd, CPT.club.tapestryKey);
    assert(wrong.length === 0, `WP6: club "Passes", organization "Fails", word "Could not be checked" (story, "The card Validation nodes"; plan, "The page": the mark's classes and svg): ${wrong.join('; ')}`);
    const kinds = marksIn(p.env.tree).map((m) => ['passes', 'fails', 'unchecked'].find((k) => hasClass(m, `explorer-mark-${k}`)));
    assert(show(kinds) === show(['passes', 'fails', 'unchecked']), `WP6: the page holds the three marks, one of each; got ${show(kinds)}`);
  });
});

test('WP7: a word built and gone reads "Fails" on each of its three rows, graph, tapestry and word, each with RS5 and its date as "16 Nov 2026", and RL1 once under each; a word never built reads RS4 with RL1', async () => {
  const w = W();
  const d = new Date(BUILT_AT);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  assert(`${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}` === w.date, `WP7: the fake's build date ${BUILT_AT} is the words file's RS5 sample, "${w.date}"`);
  await onWord({ at: nodePath(key('tapestry-protocol')) }, 'WP7', async (p) => {
    const wrong = rowsWrong(p.env.tree, wordOf(p, 'tapestry-protocol'), CPT.graph.tapestryKey);
    assert(wrong.length === 0, `WP7: ${wrong.join('; ')} (story, "How a mark is worked out", rule 2 and check figure tapestry protocol)`);
  });
  await onWord({ at: nodePath(key('lassie')) }, 'WP7', async (p) => {
    const wrong = rowsWrong(p.env.tree, wordOf(p, 'lassie'), CPT.dog.tapestryKey);
    assert(wrong.length === 0, `WP7: Lassie, never built: ${wrong.join('; ')} (story, rule 2: RS4 when the node carries no build date)`);
  });
});

test('WP8: the concept header of dog: word\'s row holds RS6\'s second form twice, "conceptHeader" then "word", each with word.wordTypes in mono, and RL6 once under the second, with no sentence for the "then" findings; a row with RS3 and RS8 shows RS3\'s name in mono, "Show details" under RS8, which shows the check\'s own words in mono, and RL6 once under RS8', async () => {
  const w = W();
  const holds = `${q('word')} and ${q('conceptHeader')}`;
  const first = fill(w.RS6[1], { path: 'word.wordTypes', value: q('conceptHeader'), items: holds });
  assert(first === w.rs6Real[0], `WP8: RS6's second form, filled, reads the words file's real sentence: want ${show(w.rs6Real[0])}, got ${show(first)}`);
  await onWord({ at: nodePath(CPT.dog.tapestryKey) }, 'WP8', async (p) => {
    const wrong = rowsWrong(p.env.tree, wordOf(p, 'dog'), CPT.conceptHeader.tapestryKey);
    assert(wrong.length === 0, `WP8: ${wrong.join('; ')} (story, "Reasons built by rule", check figure: the concept header of dog)`);
  });
  await onWord({ at: nodePath(key('kennel-club')) }, 'WP8', async (p) => {
    const rowOf = () => (rowsOf(p.env.tree) || [])[1];
    const wd = wordOf(p, 'kennel-club');
    const wrong = rowsWrong(p.env.tree, wd, CPT.club.tapestryKey);
    assert(wrong.length === 0, `WP8: ${wrong.join('; ')}`);
    assert(!flat(vtext(rowOf())).includes(DETAILS) && !monoTexts(rowOf()).includes(DETAILS), 'WP8: the details stay hidden until "Show details" is pressed');
    const more = buttonNamed(rowOf(), w.X33[1]);
    assert(more, `WP8: RS8 carries "${w.X33[1]}" (X33's second string; ${ADR} Decision 7)`);
    const at = orderOf(rowOf());
    assert(at.get(more) > at.get(textAt(rowOf(), w.RS8)), `WP8: "${w.X33[1]}" stands under RS8`);
    await press(p, more, `"${w.X33[1]}"`);
    assert(monoTexts(rowOf()).includes(DETAILS), `WP8: the press shows the finding's own words in mono: ${show(DETAILS)}; mono holds ${show(monoTexts(rowOf()))}`);
  });
});

// ── WP9: the fail under the title ────────────────────────────────────────────────────────────────────────────────

/** What stands between the title and the cards: a mark, a reason and a line outside every card. */
function underTitle(tree) {
  const w = W();
  const marks = outsideCards(tree, marksIn(tree));
  // Each reason and line, by its words before its first slot; RS6 opens with a slot, so its words after it.
  const sentences = [w.RS1, w.RS2, w.RS3, w.RS4, w.RS5, w.RS8, w.RS10, w.RS11, w.RL1, w.RL4, w.RL5, w.RL6, w.X104[0], w.X39, w.marks[2]]
    .map((s) => s.split('{')[0]).concat(w.RS6.map((s) => s.split('}')[1].split('{')[0]));
  const outside = flat(vtext(tree, (x) => x.props['data-ds'] === 'Card'));
  return { marks, said: sentences.filter((s) => s.trim() && outside.includes(s.trim())) };
}
function failUnderTitle(p, reason, line) {
  const tree = p.env.tree;
  const out = [];
  const at = orderOf(tree);
  const title = visibleAll(tree, (x) => x.type === 'h1')[0];
  const firstCard = cardsIn(tree)[0];
  const marks = outsideCards(tree, marksIn(tree));
  if (marks.length !== 1) out.push(`one mark under the title, outside the cards; got ${marks.length}`);
  else out.push(...markWrong(marks[0], 'fails'));
  const r = outsideCards(tree, blocks(tree, reason));
  const l = outsideCards(tree, blocks(tree, line));
  if (r.length !== 1) out.push(`the first reason "${reason}" once under the title; got ${r.length}`);
  if (l.length !== 1) out.push(`its line "${line}" once under the title; got ${l.length}`);
  if (!out.length) {
    const seq2 = [title, marks[0], r[0], l[0], firstCard].map((x) => at.get(x));
    if (!seq2.every((v, i) => i === 0 || seq2[i - 1] < v)) out.push('the title, then the mark, the reason and its line, then the cards (B10)');
  }
  return out;
}

test('WP9: a word that fails the JSON Schema of the concept it is seen from shows the "Fails" mark, its first reason and that reason\'s line under the title, above the cards: tapestry protocol from tapestry, and Spot seen from irish setter; nothing stands there for Rover, for the concept header of dog, for a word whose seen-from row could not be checked, or while the marks read', async () => {
  const w = W();
  await onWord({ at: nodePath(key('tapestry-protocol'), CPT.tapestry.tapestryKey) }, 'WP9', async (p) => {
    const wrong = failUnderTitle(p, fill(w.RS5, { date: w.date }), w.RL1);
    assert(wrong.length === 0, `WP9 (tapestry protocol from tapestry): ${wrong.join('; ')} (story, "A fail under the title", check figure)`);
  });
  await onWord({ at: nodePath(key('spot')) }, 'WP9', async (p) => {
    const wrong = failUnderTitle(p, fill(w.RS2, { path: 'irishSetter.coatColor' }), w.RL6);
    assert(wrong.length === 0, `WP9 (Spot, seen from irish setter): ${wrong.join('; ')} (${ADR} Decision 5: titleFail)`);
  });
  for (const [at, what] of [[nodePath(key('rover'), CPT.dog.tapestryKey), 'Rover'], [nodePath(CPT.dog.tapestryKey), 'the concept header of dog'], [nodePath(key('kennel-club'), CPT.word.tapestryKey), 'a word seen from a row that could not be checked']]) {
    await onWord({ at }, 'WP9', async (p) => {
      assert(rowsOf(p.env.tree) && marksIn(p.env.tree).length > 0, `WP9 (${what}): the marks are in`);
      const u = underTitle(p.env.tree);
      assert(u.marks.length === 0 && u.said.length === 0, `WP9 (${what}): nothing stands under the title (story, "A fail under the title"); got ${u.marks.length} mark(s) and ${show(u.said)}`);
    });
  }
  const held = hold();
  await onWord({ at: nodePath(key('tapestry-protocol'), CPT.tapestry.tapestryKey), answers: { check: held } }, 'WP9', async (p) => {
    const u = underTitle(p.env.tree);
    assert(reads(p, 'check').length === 1 && u.marks.length === 0 && u.said.length === 0, `WP9: while the marks read, nothing stands under the title (${ADR} Decision 7); check reads ${reads(p, 'check').length}, got ${u.marks.length} mark(s) and ${show(u.said)}`);
    held.release(null);
    await calm(p);
    assert(failUnderTitle(p, fill(w.RS5, { date: w.date }), w.RL1).length === 0, 'WP9: once they arrive, the fail stands under the title');
  });
});

// ── WP10: "Which concepts it belongs to" ─────────────────────────────────────────────────────────────────────────

test('WP10: "Which concepts it belongs to" stands after "Validation nodes" and holds X135 for each concept in B11\'s order, the concept in bold and its sets as plain text, though the read answers by name; then X136 with each word type as stored, a square tag in mono; then X137, or its one-name form; "Not set" (X83) with no word types; L19 for a concept the read gives no sets', async () => {
  const w = W();
  const x135 = (concept2, sets) => fill(w.X135, { concept: concept2, sets });
  /** The card's wrongs: its rows in order, each with its bold concept, set links, the tags, and the notes. */
  function cardWrong(tree, rowsWant, linksWant, tags, note) {
    const card = wordCard(tree, w.X134);
    if (!card) return [`the card "${w.X134}" (X134) is the design system's Card with that heading`];
    const out = [];
    const vn = wordCard(tree, w.X130[0]);
    const at = orderOf(tree);
    if (vn && at.get(vn) > at.get(card)) out.push(`the card stands after "${w.X130[0]}" (B10)`);
    let last = -1;
    for (const [line, bold] of rowsWant) {
      const b = blocks(card, plain(line));
      if (b.length !== 1) { out.push(`a row reads "${plain(line)}"; got ${b.length}`); continue; }
      if (show(bolds(b[0])) !== show([bold])) out.push(`"${plain(line)}": ${bold} in bold; got ${show(bolds(b[0]))}`);
      if (at.get(b[0]) < last) out.push(`"${plain(line)}" follows the row before it, in B11's order (${ADR} Decision 1: "the page places their rows by key")`);
      last = at.get(b[0]);
    }
    const gotLinks = linksIn(card).map((a) => [flat(vtext(a)), a.props.href]);
    if (show(gotLinks) !== show(linksWant)) out.push(`each set links to its node page ${show(linksWant)}; got ${show(gotLinks)}`);
    if (!hasText(card, w.X136)) out.push(`the label "${w.X136}" (X136)`);
    const tagEls = visibleAll(card, (x) => hasClass(x, 'explorer-square-tag'));
    const got = tagEls.map((x) => flat(vtext(x)));
    if (show(got) !== show(tags || [])) out.push(`the square tags read ${show(tags || [])}, as stored; got ${show(got)}`);
    const notMono = tagEls.filter((x) => monoTexts({ props: {}, children: [x] }).join('') !== flat(vtext(x)));
    if (notMono.length) out.push(`each square tag's text in mono (plan, "The page"); not in mono: ${show(notMono.map((x) => flat(vtext(x))))}`);
    const notSet = hasText(card, w.X83);
    if (notSet !== !tags) out.push(tags ? `no "${w.X83}" with word types` : `"${w.X83}" (X83) with no word types`);
    const notes = [fill(w.X137[0], { names: '{names}' }).split('{names}')[0]];
    const noteShown = visibleAll(card, (x) => flat(vtext(x)).startsWith(notes[0])).length > 0;
    if (note && !hasText(card, note)) out.push(`the note reads "${note}" (X137)`);
    if (!note && noteShown) out.push('no X137 note: every word type is a concept key of the word');
    return out;
  }
  const setLink = (s) => [s.name, nodePath(s.tapestryKey)];
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey) }, 'WP10', async (p) => {
    const wrong = cardWrong(p.env.tree, [[x135('dog', 'superset for the concept of dogs'), 'dog']], [setLink(CPT.dog.superset)], ['word', 'dog', 'goldenRetriever'], fill(w.X137[0], { names: 'word and goldenRetriever' }));
    assert(wrong.length === 0, `WP10 (Rover): ${wrong.join('; ')} (story, check figure Rover)`);
  });
  await onWord({ at: nodePath(key('spot')) }, 'WP10', async (p) => {
    const sets = CPT.irishSetter.superset.name;
    const byName = conceptsData(wordOf(p, 'spot')).concepts.map((c) => c.name);
    assert(show(byName) === show(['animal', 'dog', 'irish setter', 'word']), `WP10: the fake's list-node-concepts answers by name; got ${show(byName)}`);
    const wrong = cardWrong(p.env.tree, [CPT.irishSetter, CPT.dog, CPT.animal, CPT.word].map((c) => [x135(c.name, sets), c.name]), [CPT.irishSetter, CPT.dog, CPT.animal, CPT.word].map(() => setLink(CPT.irishSetter.superset)), ['word', 'animal', 'dog', 'irishSetter'], null);
    assert(wrong.length === 0, `WP10 (Spot): ${wrong.join('; ')}`);
  });
  await onWord({ at: nodePath(key('tapestry-protocol')) }, 'WP10', async (p) => {
    const list = [CPT.graph, CPT.tapestry, CPT.word];
    const wrong = cardWrong(p.env.tree, list.map((c) => [x135(c.name, c.superset.name), c.name]), list.map((c) => setLink(c.superset)), null, null);
    assert(wrong.length === 0, `WP10 (tapestry protocol, no Tapestry JSON): ${wrong.join('; ')}`);
  });
  await onWord({ at: nodePath(key('kennel-club')) }, 'WP10', async (p) => {
    const list = [CPT.club, CPT.organization, CPT.word];
    const wrong = cardWrong(p.env.tree, list.map((c) => [x135(c.name, c.superset.name), c.name]), list.map((c) => setLink(c.superset)), ['word', 'club', 'kennelClub'], fill(w.X137[1], { name: 'kennelClub' }));
    assert(wrong.length === 0, `WP10 (one word type no concept key names): ${wrong.join('; ')} (X137's one-name form)`);
  });
  // L19 is X135 with no "Directly in" (words file, L19): the words X135 holds past L19's, before its sets.
  assert(w.X135.startsWith(w.L19), `WP10: X135 opens with L19's words, as the words file says; X135 ${show(w.X135)}, L19 ${show(w.L19)}`);
  const directly = w.X135.slice(w.L19.length).split('{sets}')[0].trim();
  const noSets = (call) => { const d = conceptsData(makeWords().words.get(key('rover'))); d.concepts = d.concepts.map((c) => ({ ...c, sets: [] })); return call.query.get('node') === key('rover') ? ok(d) : null; };
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey), answers: { concepts: noSets } }, 'WP10', async (p) => {
    const card = wordCard(p.env.tree, w.X134);
    const l19 = plain(fill(w.L19, { concept: 'dog' }));
    const b = card ? blocks(card, l19) : [];
    assert(b.length === 1 && show(bolds(b[0])) === show(['dog']) && !flat(vtext(card)).includes(directly), `WP10: a concept the read gives no sets reads "${l19}" (L19), dog in bold, with no "${directly}" (${ADR} Decision 7); got ${card ? show(flat(vtext(card))) : 'no card'}`);
  });
});

// ── WP11 to WP17: the designed states and the gate ───────────────────────────────────────────────────────────────

test('WP11: while the page read runs, the main area reads "Reading this word…" (X85) a render after its status region, over a bar for the title and a mounted card of bars, and check-node waits; a failed page read reads "The Explorer could not read this word." (X43) with "Try again", which repeats it', async () => {
  const w = W();
  const reading = fill(w.X85[3], { name: w.thisWord });
  const held = hold();
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey), answers: { page: held } }, 'WP11', async (p) => {
    const tree = p.env.tree;
    assert(hasText(tree, reading), `WP11: while the page read runs, "${reading}" (X85, FILLS.thisWord; story, "Designed states")`);
    assert(heldBack(p, reading), `WP11: the caption arrives in its status region a render after the region (B34; ${ADR} Decision 7: "X85 ... in the status region"); the regions read ${show(p.statuses.slice(0, 3))}`);
    const cards = cardsIn(tree);
    const titleBars = hiddenBars(tree).filter((b) => !cards.some((c) => contains(c, b)));
    assert(titleBars.length >= 1 && cards.length === 1 && hiddenBars(cards[0]).length >= 1, `WP11: a bar for the title on the page ground and one mounted card of bars, as the concept page (${ADR} Decision 7); got ${titleBars.length} bar(s) outside a card, ${cards.length} card(s)`);
    assert(show(h1s(tree)) === show([reading]) && reads(p, 'check').length === 0, `WP11: X85 caption stands as h1 while reading, and check-node waits for the page read (${ADR} Decision 7: X133 "and check-node is not called"); check reads ${reads(p, 'check').length}`);
    held.release(null);
    await calm(p);
    assert(show(h1s(p.env.tree)) === show(['Rover']) && !hasText(p.env.tree, reading) && reads(p, 'check').length === 1, 'WP11: once it answers, the head and the cards follow, and check-node reads');
  });
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey), answers: { page: [R500, null] } }, 'WP11', async (p) => {
    const sentence = fill(w.X43, { name: w.thisWord });
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry, `WP11: a failed page read shows "${sentence}" (X43) with "${w.X33[0]}" (story, the Product Owner's calls)`);
    assert(!hasText(p.env.tree, w.X130[0]) && reads(p, 'check').length === 0, 'WP11: and no card and no check-node read');
    await press(p, f.retry, `"${w.X33[0]}"`);
    assert(reads(p, 'page').length === 2 && show(h1s(p.env.tree)) === show(['Rover']), `WP11: Try again repeats the page read, and the page shows; page reads ${reads(p, 'page').length}`);
  });
});

test('WP12: while check-node reads, the rows stand, and "Checking…" (X104) stands in each mark\'s place; no row reads "Could not be checked" or "No mark" for a mark that has not arrived; then the marks arrive', async () => {
  const w = W();
  const held = hold();
  await onWord({ at: nodePath(key('spot')), answers: { check: held } }, 'WP12', async (p) => {
    const rows = rowsOf(p.env.tree);
    assert(rows && rows.length === 4, `WP12: the four rows stand while the marks read (${ADR} Decision 7: "the rows stand"); got ${rows ? rows.length : 'no card'}`);
    const wrong = rows.map((r, i) => (blocks(r, w.X104[0]).length === 1 && marksIn(r).length === 0 ? null : `row ${i + 1} holds ${blocks(r, w.X104[0]).length} "${w.X104[0]}" and ${marksIn(r).length} mark(s)`)).filter(Boolean);
    assert(wrong.length === 0, `WP12: "${w.X104[0]}" (X104) in each mark's place, and no mark yet: ${wrong.join('; ')}`);
    const all2 = flat(vtext(p.env.tree));
    assert(!all2.includes(w.marks[2]) && !all2.includes(w.X39), `WP12: a mark that has not arrived never reads "${w.marks[2]}" or "${w.X39}" (story, "Designed states"; design guide, The three marks)`);
    held.release(null);
    await calm(p);
    const after = rowsWrong(p.env.tree, wordOf(p, 'spot'), CPT.irishSetter.tapestryKey, { reasons: false });
    assert(after.length === 0 && !hasText(p.env.tree, w.X104[0]), `WP12: then the marks stand in place of "${w.X104[0]}": ${after.join('; ')}`);
  });
});

test('WP13: when check-node fails, "Validation nodes" holds "The Explorer could not work out the marks." (X36) with "Try again" in the list\'s place, the head and "Which concepts it belongs to" stay, and nothing stands under the title; "Try again" repeats check-node alone', async () => {
  const w = W();
  await onWord({ at: nodePath(key('spot')), answers: { check: [R500, null] } }, 'WP13', async (p) => {
    const tree = p.env.tree;
    const card = wordCard(tree, w.X130[0]);
    const f = card ? failure(card, w.X36) : { alert: null };
    assert(f.alert && f.retry, `WP13: the card "${w.X130[0]}" holds "${w.X36}" (X36) in an alert with "${w.X33[0]}" (${ADR} Decision 7)`);
    assert((rowsOf(tree) || []).length === 0, `WP13: the failure panel takes the list's place (design guide, Mark row: "After a failure the failure panel takes the list's place in the card"); got ${(rowsOf(tree) || []).length} row(s)`);
    assert(show(h1s(tree)) === show(['Spot']) && hasText(tree, fill(w.K6, { n: 4 })), 'WP13: the head stays');
    assert(hasText(tree, plain(fill(w.X135, { concept: 'irish setter', sets: CPT.irishSetter.superset.name }))), `WP13: "${w.X134}" stays with its rows (B34)`);
    const u = underTitle(tree);
    assert(u.marks.length === 0 && u.said.length === 0, `WP13: nothing stands under the title when the marks fail (${ADR} Decision 7); got ${u.marks.length} mark(s) and ${show(u.said)}`);
    await press(p, f.retry, `"${w.X33[0]}"`);
    assert(reads(p, 'check').length === 2 && reads(p, 'page').length === 1 && reads(p, 'concepts').length === 1, `WP13: Try again repeats check-node alone; page ${reads(p, 'page').length}, check ${reads(p, 'check').length}, concepts ${reads(p, 'concepts').length}`);
    const wrong = rowsWrong(p.env.tree, wordOf(p, 'spot'), CPT.irishSetter.tapestryKey, { reasons: false });
    assert(wrong.length === 0 && !failure(p.env.tree, w.X36).alert, `WP13: then the rows and their marks stand: ${wrong.join('; ')}`);
  });
});

test('WP14: a word whose concepts have no JSON Schema node: "Validation nodes" holds "Nothing checks this word." (X133), and check-node is not called', async () => {
  const w = W();
  await onWord({ at: nodePath(key('grocery-list')) }, 'WP14', async (p) => {
    const card = wordCard(p.env.tree, w.X130[0]);
    assert(card && hasText(card, w.X133), `WP14: the card "${w.X130[0]}" holds "${w.X133}" (X133; ${ADR} Decision 7)`);
    assert((rowsOf(p.env.tree) || []).length === 0 && reads(p, 'check').length === 0, `WP14: no row, and check-node is not called; got ${reads(p, 'check').length} check read(s)`);
    assert(hasText(p.env.tree, plain(fill(w.K5, { concept: 'note' }))) && reads(p, 'concepts').length === 1, 'WP14: the head and the second card stand');
  });
});

test('WP15: while "Which concepts it belongs to" reads, its title stands over its status region and still bars, the region reading "Reading the concepts this word belongs to…" (X85, FILLS.wordConcepts) a render after it stood empty; the region stays mounted, empty, once the read lands and when it fails; a failed read shows "The Explorer could not read the concepts this word belongs to." (X43) with "Try again", which repeats that read alone while "Validation nodes" stays, and the caption lands again in the region that stood (review round 1, Blocking 2)', async () => {
  const w = W();
  const held = hold();
  const rover = nodePath(key('rover'), CPT.dog.tapestryKey);
  const row = plain(fill(w.X135, { concept: 'dog', sets: 'superset for the concept of dogs' }));
  // B34: "The caption always says what the Explorer is reading, and assistive technology announces it as a status"
  // (design guide, Skeleton with its caption); X85's fourth form with FILLS.wordConcepts, as Overview's cards fill it.
  const caption = plain(fill(w.X85[3], { name: w.wordConcepts }));
  const B2 = `B34; design guide, Skeleton with its caption; review round 1, Blocking 2: the card keeps a status region as ConceptOverview.jsx's cards do`;
  await onWord({ at: rover, answers: { concepts: held } }, 'WP15', async (p) => {
    const card = wordCard(p.env.tree, w.X134);
    assert(card && hiddenBars(card).length >= 1 && !hasText(card, row) && !hasText(card, w.X136), `WP15: while it reads, the card holds its title "${w.X134}" over still bars hidden from assistive technology, and no row (${ADR} Decision 7: "the title, then bars"); got ${card ? `${hiddenBars(card).length} bar(s)` : 'no card'}`);
    const at = orderOf(p.env.tree);
    const title = visibleAll(card, (x) => /^h[1-6]$/.test(x.type))[0];
    assert(hiddenBars(card).every((b) => at.get(b) > at.get(title)), 'WP15: the bars stand under the title');
    const reading = regionWrong(cardRegion(card, w.X134), caption);
    assert(!reading, `WP15: while it reads, the card "${w.X134}" holds ${reading} (${B2})`);
    assert(heldBack(p, caption), `WP15: the caption "${caption}" arrives in the card's status region a render after the region stood empty, so a screen reader hears it (${B2}); the regions read ${show(p.statuses.slice(-4))}`);
    held.release(null);
    await calm(p);
    assert(hasText(p.env.tree, row), 'WP15: then the row shows');
    const landed = regionWrong(cardRegion(wordCard(p.env.tree, w.X134), w.X134), '');
    assert(!landed, `WP15: once the read lands, the card keeps ${landed} (${B2})`);
  });
  const again = hold();
  await onWord({ at: rover, answers: { concepts: [R500, again] } }, 'WP15', async (p) => {
    const sentence = fill(w.X43, { name: w.wordConcepts });
    const card = wordCard(p.env.tree, w.X134);
    const f = card ? failure(card, sentence) : { alert: null };
    assert(f.alert && f.retry, `WP15: the card "${w.X134}" shows "${sentence}" (X43, FILLS.wordConcepts) with "${w.X33[0]}"`);
    const keep = rowsWrong(p.env.tree, wordOf(p, 'rover'), CPT.dog.tapestryKey, { reasons: false });
    assert(keep.length === 0 && show(h1s(p.env.tree)) === show(['Rover']), `WP15: the head and "Validation nodes" stay (B34): ${keep.join('; ')}`);
    const failed = regionWrong(cardRegion(card, w.X134), '');
    assert(!failed, `WP15: the failed card keeps ${failed} (${B2})`);
    const from = p.statuses.length;
    await press(p, f.retry, `"${w.X33[0]}"`);
    const retried = regionWrong(cardRegion(wordCard(p.env.tree, w.X134), w.X134), caption);
    assert(!retried && heldBack(p, caption, from), `WP15: after Try again, the card's region right after its title takes the caption "${caption}" a render after it stood empty (${B2}); ${retried || `the regions read ${show(p.statuses.slice(from - 1))}`}`);
    again.release(null);
    await calm(p);
    assert(reads(p, 'concepts').length === 2 && reads(p, 'page').length === 1 && reads(p, 'check').length === 1 && hasText(p.env.tree, row), `WP15: Try again repeats that read alone, and the row shows; page ${reads(p, 'page').length}, check ${reads(p, 'check').length}, concepts ${reads(p, 'concepts').length}`);
  });
});

test('WP16: a row whose check the marks read does not hold, because the graph changed between the two reads, reads "No mark" (X39) as plain text in its mark\'s place; the other rows keep their marks', async () => {
  const w = W();
  const lessDog = (call) => { const d = checkData(makeWords().words.get(key('spot'))); d.checks = d.checks.filter((c) => c.concept.tapestryKey !== CPT.dog.tapestryKey); return call.query.get('node') === key('spot') ? ok(d) : null; };
  await onWord({ at: nodePath(key('spot')), answers: { check: lessDog } }, 'WP16', async (p) => {
    const rows = rowsOf(p.env.tree) || [];
    assert(rows.length === 4, `WP16: the four rows stand; got ${rows.length}`);
    const dog = rows[1];
    assert(blocks(dog, w.X39).length === 1 && marksIn(dog).length === 0, `WP16: dog's row reads "${w.X39}" (X39; ${ADR} Decision 7), no mark; got ${show(flat(vtext(dog)))}`);
    assert(!flat(vtext(dog)).includes(w.marks[2]) && !flat(vtext(dog)).includes(w.RS1), `WP16: and no "${w.marks[2]}" and no reason`);
    const kinds = [0, 2, 3].map((i) => marksIn(rows[i]).map((m) => ['passes', 'fails', 'unchecked'].find((k) => hasClass(m, `explorer-mark-${k}`))));
    assert(show(kinds) === show([['fails'], ['passes'], ['passes']]), `WP16: irish setter, animal and word keep their marks; got ${show(kinds)}`);
  });
});

test('WP17: a 401 or a 403 from any of the three reads goes to the gate through onReadStatus', async () => {
  const at = nodePath(key('rover'), CPT.dog.tapestryKey);
  for (const [kind, answer, status] of [['page', R401, 401], ['page', R403, 403], ['check', R403, 403], ['check', R401, 401], ['concepts', R401, 401], ['concepts', R403, 403]]) {
    await onWord({ at, answers: { [kind]: answer } }, `WP17 (${kind} ${status})`, async (p) => {
      assert(reads(p, kind).length >= 1, `WP17: the ${kind} read ran`);
      assert(p.status.includes(status), `WP17: a ${status} from the ${kind} read goes to the gate: onReadStatus(${status}) (${ADR} Decisions 2 to 4: "401 and 403 from the route"; ADR tapestry-explorer-read/0003 Decision 6); got ${show(p.status)}`);
    });
  }
});

// ── WP18: the files and the queries ──────────────────────────────────────────────────────────────────────────────

const PAGE_FILES = ['WordPage.jsx', 'ValidationNodes.jsx', 'WordConcepts.jsx', 'Mark.jsx', 'SquareTag.jsx'];
const READ_ADDRESSES = ['/api/tapestry/graph/list-validation-nodes', '/api/tapestry/graph/check-node', '/api/tapestry/graph/list-node-concepts'];

test('WP18: the page\'s five files exist; each file that names one of the three reads goes through readAll.js, and none spells an Explorer address that explorerAddress.js holds; each read is a GET whose query is node, then pov=everyone, and nothing else', async () => {
  const missing = PAGE_FILES.filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  assert(missing.length === 0, `WP18: ui/src/pages/explorer/ holds no ${missing.join(', ')} (${ADR} Decision 7 and Implementation notes, Page; plan, "The page")`);
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const files = fs.readdirSync(EXPLORER).filter((f) => /\.(jsx?|mjs)$/.test(f));
  const wrong = [];
  const naming = files.filter((f) => READ_ADDRESSES.some((a) => src(f).includes(a)));
  const unnamed = READ_ADDRESSES.filter((a) => !files.some((f) => src(f).includes(a)));
  if (unnamed.length) wrong.push(`no file names ${unnamed.join(', ')}`);
  for (const f of naming) if (!/from\s*'\.\/readAll(\.js)?'/.test(src(f))) wrong.push(`${f} names a read, so it reads through './readAll' (plan, "The page": readAnswer or readPage)`);
  const spelled = files.filter((f) => /\/explorer\/node\b/.test(src(f)));
  if (spelled.length) wrong.push(`${spelled.join(', ')} spell${spelled.length > 1 ? '' : 's'} /explorer/node, which explorerAddress.js holds as NODE_PATH (${ADR} Decision 6)`);
  assert(wrong.length === 0, `WP18: ${wrong.join('; ')}`);
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey) }, 'WP18', async (p) => {
    const bad = [];
    for (const kind of ['page', 'check', 'concepts']) {
      const rs = reads(p, kind);
      if (rs.length !== 1) { bad.push(`${kind}: one read; got ${rs.length}`); continue; }
      const c = rs[0];
      const got = [...c.query.entries()];
      if (show(got) !== show([['node', key('rover')], ['pov', 'everyone']])) bad.push(`${kind}: the query reads node=${key('rover')}, then pov=everyone, and nothing else; got ${show(got)}`);
      if (c.method !== 'GET') bad.push(`${kind}: a GET; got ${c.method}`);
    }
    assert(bad.length === 0, `WP18: ${bad.join('; ')} (plan, "The page": "Each read sends node then pov=everyone"; D3; D57)`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #5: one word's page, rendered in Node${NL}`);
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
