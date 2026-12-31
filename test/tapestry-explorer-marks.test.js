'use strict';
/**
 * tapestry-explorer-read #7: the marks of a concept's Elements table, rendered in Node from the outside. The caption CP3
 * and the column of marks (X102), each cell's mark and reasons, the filter by mark (X103) and the marks sort (X78, then
 * X243), the table while the marks arrive (X104, X105, X111), the strip when they fail (X36 to X39), a concept with no
 * JSON Schema (X110), and the batched graph check-elements requests the page sends.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.test-plan.md
 *
 * Stack-free. The suite loads ui/src/pages/explorer/explorerRoutes.jsx through test/helpers/jsxRender.js and mounts its
 * routes under one route '/explorer', as App.jsx does, with a stand-in for ExplorerPage that renders
 * <Outlet context={{ onReadStatus }} /> and records each status the page hands it. The stand-in router, the design
 * system's Button and Card, the window, the layout and the tree readers are story 3's (test/tapestry-explorer-concept.test.js,
 * whose header describes them), copied here as story 5's word suite copied them. fetch answers the three reads the
 * concept page sends on its "Elements" tab, by kind, from a fake graph (makeGraph), and lets a test hold, fail or refuse
 * any of them:
 *   - 'page'      GET /api/tapestry/graph/list-concepts?concept=…   the concept's row, as story 3's fake gives it
 *   - 'elements'  GET /api/tapestry/graph/list-elements?…&sets=true  every element, 200 a page by an index cursor
 *   - 'marks'     GET /api/tapestry/graph/check-elements             { concept, pov, schemas, elements }: one entry for
 *                                                                    each distinct key of `nodes`, in the order asked,
 *                                                                    in the plan's shape ("The read graph check-elements")
 * Each check in an entry is in check-node's CHECK shape (src/operations/catalog/graph/check-node.js), so
 * src/lib/explorerWord.js's reasonsOf builds real sentences from it. The fake counts the check-elements requests on their
 * way (f.open, f.maxOpen), and a test holds each one (holdEach) to release it with the fake's answer, a 500, a 401 or a
 * 403.
 *
 * The concepts copy the shapes of the story's check figures. dog: Rover, which passes. graph: 284 elements, 5 passing
 * (bot team, firmware, infinite harness, installed firmware, physics) and 279 failing: 271 with RS2 alone
 * ("The field graph.graphType is missing."), "concept graph for the concept of class threads" first by name among them;
 * five property tree graphs with five reasons, the first "Its word types do not say it is a concept graph."; and
 * tapestry protocol, test ontology and validation with RS7's second form, each entry carrying the word's passing check
 * against the JSON Schema of tapestry. memory fact: 1,082 elements, 1,050 passing. club: one mark of each kind (RS3 and
 * RS8 with its details, RS8 alone, RS5 with a build date, RS10) and an element whose entry says it is no element any more
 * ("No mark"). broken schema: a JSON Schema that cannot be used (RS11). pair: two JSON Schema nodes, Twin passing A and
 * failing B. note and draft: no JSON Schema (draft with 350 elements, so four batches). image: no element.
 *
 * What the page is read by (plan, "The page"): the table card is the design system's Card with the class
 * explorer-table-card; its caption a p with the class explorer-table-head; its status region the card's role="status";
 * the marks column the third cell of each row; a mark an element with the class explorer-mark and one of
 * explorer-mark-passes, explorer-mark-fails or explorer-mark-unchecked, its shape an svg with aria-hidden="true" and its
 * word W3's; the choices the buttons with aria-pressed; a control that cannot be used yet aria-disabled="true", with
 * aria-describedby naming the one element of the class explorer-sr-only that reads X105; the strip an alert with the
 * class explorer-strip. Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read at
 * run time. A cell's reasons are worked out with src/lib/explorerWord.js (reasonsOf, linesOf, sentenceOf) over the
 * entry the fake gave, as the word page works them out; the check a cell shows is the plan's cellCheck, written out here
 * (CC16 pins the module's).
 *
 *   MK1  dog: CP3 with dog in bold; X102's three headings, the third with dog in bold; its sort button named by AN3 with
 *        the column's words as plain text; Rover's cell holds "Passes" alone
 *   MK2  the cells: a Fails with its first reason and "and 4 more reasons" (X106), no line while closed; pressed, every
 *        reason with its lines where linesOf puts them and "Show less" (X70); pressed again, closed; "and 1 more reason";
 *        a Could not be checked with its reason and its line (RS10, RS11); RS8 with "Show details"; a Passes alone
 *   MK3  each cell's mark and first reason are the word page's for that entry and this concept, word for word, bold and
 *        mono included: RS2, RS5 with its date, RS7's second form against the words file's own sentence
 *   MK4  once every mark is in, X103's four choices with counts over every element: graph 284, 5, 279, 0; memory fact
 *        1,082 with a comma; dog 1, 1, 0, 0; club's row with no mark under All alone; a choice of 0 cannot be pressed
 *   MK5  Fails lists 279 rows over 12 pages from page 1 and writes choice=fails; the filter box within the choice; the
 *        marks sort "Sort", then "Fails first" (ascending), then "Passes first", writing sort=marks and dir, AN3 with the
 *        state; name order within a mark; a row with no mark last both ways
 *   MK6  while the marks arrive: "Checking…" as plain text, never "Could not be checked"; X111 in the status region;
 *        "All 284" and "Checked {m} of {n}"; the mark choices and the marks sort aria-disabled, described by the one
 *        explorer-sr-only element reading X105, which is no visible text; pressing them changes nothing; the other
 *        columns sort and page as before
 *   MK7  an address with choice=fails&sort=marks while the marks arrive: name order under X77, Fails pressed, the
 *        address kept with no page written; once every mark is in, the 279 fails, fails first
 *   MK8  a request fails after others answered: the rows and the marks that arrived stay, "No mark" in the rest; the
 *        strip X36, X38, "Try again"; X37 when no mark arrived; the mark choices unusable, the sort usable; no new
 *        request after the failure; "Try again" asks for the keys with no mark alone, then the strip goes
 *   MK9  an address with choice=fails when the marks fail settles to all, with replace
 *   MK10 no JSON Schema: X110 in CP3's place, two headings, no choice row, no strip, one request; a mark choice and the
 *        marks sort in the address settle away; no request after an answer whose schemas is empty
 *   MK11 pair: Twin reads "Fails" with B's first reason, the worst mark (Decision 6)
 *   MK12 the requests: GET, concept, then nodes for each key, then pov=everyone; at most 100 keys; the rows on screen
 *        first; at most three on their way; every key once; after moving to a page none of whose keys is asked, the next
 *        request starts with that page's rows
 *   MK13 dog sends one check-elements request; a concept with no element sends none, and X107 stands as before
 *   MK14 a 401 or a 403 on a check-elements request goes to the gate through onReadStatus
 *   MK15 leaving for another concept while a request is held: its late answer paints nothing on the new table
 *   MK16 useMarks.js and MarkCell.jsx exist; ValidationNodes.jsx exports Reason; explorer.css defines .explorer-sr-only
 *
 * Added at review round 1 (engineering-team/reviews/tapestry-explorer-read/7-the-failing-words-of-a-concept.md):
 *   MK17 once every mark is in, an address holding a mark choice whose count is 0 opens "All", every row shown, the
 *        address written without the choice with replace, the sort kept: graph unchecked, dog fails, broken schema
 *        passes (Blocking 1; ADR 0002 Decision 5's rule, ADR 0007 Amendment 3)
 *   MK18 a mark choice held while the marks arrive waits, some marks in included, and once every mark is in a count of 0
 *        opens "All" the same way (Blocking 1)
 *   MK19 the strip's X36 carries explorer-failure-title alone, X37 or X38 outside it (Non-blocking 1)
 *   MK20 the one element holding X105 carries hidden, and every unusable control names it, while the marks arrive and
 *        after a failure (Non-blocking 2)
 *   MK21 "Try again" with two requests on their way: one new request, no key on its way asked again, at most three on
 *        their way, the open answer lands and counts, every key ends answered (Non-blocking 7)
 *   MK22 value nodes among the elements: their values as plain text, their keys never asked for (story
 *        node-reduction-verdict #2)
 *   MK23 value nodes alone: one request for the concept's own key says whether it has a JSON Schema, so X110 stands
 *        rather than CP3, which calls them words (node-reduction-verdict #2, "After staging")
 *
 * MK10 goes past the plan's line in two places, each from the ADR: the address settles away from a mark choice and the
 * marks sort for a concept with no JSON Schema (Decision 4), and an answer whose schemas is empty stops the requests
 * (Decision 3; the plan's "The requests"). MK12 moves to page 20 of memory fact rather than the plan's page 9: three
 * requests of 100 keys already cover its rows 1 to 300, so the next request can start with no row of page 9.
 *
 * EXPECTED at Test Design (story 7, before the build): every test failed. Each one first checked that the Elements table
 * shows the fake's rows, as story 3 built it, and then stopped at the first marks behaviour it names: MK1 at CP3, MK2 to
 * MK12, MK14 and MK15 at the first check-elements request the page did not send (ADR 0007 Decision 3), MK13 at dog's one
 * request, MK16 at the missing files (Implementation notes, Page).
 *
 * EXPECTED at review round 1's fixes, on the build as it stands: MK1 to MK16 pass. MK17 and MK18 FAIL: once every mark
 * is in, the choice whose count is 0 stays pressed over no row and stays in the address (ElementsTable.jsx's settle
 * returns a mark choice to "all" only after a failure or with no JSON Schema). MK19 FAILS: X36's span carries no
 * explorer-failure-title. MK20 FAILS: the span holding X105 carries no hidden. MK21 passes: it pins the Deviation "Try
 * again resumes the same schedule", which the build keeps; a build whose Try again frees every unanswered key, sends three
 * whatever is on its way, or drops the answers on their way fails it (the plan's Verification, "Review round 1").
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0007';
const STORY = 'story tapestry-explorer-read #7';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const CHECK_PATH = '/api/tapestry/graph/check-elements';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (key, tab) => `/explorer/concept/${key}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const elementsAt = (k, search) => `${conceptPath(k, 'elements')}${search ? `?${search}` : ''}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// The marks module and the words of story 5, as the word page reads them: a cell's reasons are built by these, over the
// entry the fake gave (criterion 3: the table's first reason is the word page's, word for word).
const EW = require(path.join(ROOT, 'src/lib/explorerWord.js'));
const { headingWords, orderWords } = require('./helpers/sortHeading');
const LW = require(path.join(ROOT, 'src/lib/explorerWords.js')).WORDS;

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
  const q = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const rs = (id) => words(id, 'Sentence')[0];
  const rl = (id) => words(id, 'Line')[0];
  const x33 = words('X33');
  wCache = {
    CP3: words('CP3', 'Caption')[0],
    AN3: words('AN3', 'Accessible name'),
    marks: words('W3', 'Words'),
    X33: x33[0], showDetails: x33[1],
    X36: words('X36')[0], X37: words('X37')[0], X38: words('X38')[0], X39: words('X39')[0],
    X70: words('X70'), X71: words('X71'), X72: words('X72')[0], X73: words('X73')[0], X74: words('X74')[0],
    X76: words('X76')[0], X77: words('X77')[0], X78: words('X78'), X79: words('X79'), X84: words('X84')[0],
    X102: words('X102'), X103: words('X103'), X104: words('X104'), X105: words('X105')[0], X106: words('X106'),
    X107: words('X107')[0], X108: words('X108')[0], X110: words('X110')[0], X111: words('X111')[0], X177: words('X177'),
    X243: words('X243'),
    RS1: rs('RS1'), RS2: rs('RS2'), RS3: rs('RS3'), RS5: rs('RS5'), RS7: words('RS7', 'Sentence'), RS8: rs('RS8'),
    RS10: rs('RS10'), RS11: rs('RS11'),
    RL1: rl('RL1'), RL4: rl('RL4'), RL5: rl('RL5'), RL6: rl('RL6'),
    // The words file's own real sentences: RS2's for graph, and RS7's two, the second against the JSON Schema of graph.
    RS2real: words('RS2', 'Fill slots and source')[0],
    RS7real: words('RS7', 'Fill slots and source'),
    // RS5's {date}, as the words file gives it: "16 Nov 2026".
    date: words('RS5', 'Fill slots and source')[0],
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);
const n = (x) => x.toLocaleString('en-US');
const pad = (i, w = 3) => String(i).padStart(w, '0');
const MARK_OF = { passes: 0, fails: 1, unchecked: 2 };

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const key = (slug) => `tk-${slug}`;
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const sup = (plural) => `superset for the concept of ${plural}`;
const nodeOf = (slug, name, kind = 39999) => ({ tapestryKey: key(slug), name, address: `${kind}:${AUTHOR}:${slug}`, author: AUTHOR, own: false });
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** The Elements table's order (explorerConcept.js's byName): name A to Z without case, then as written, then key. */
const byName = (a, b) => byCodePoint(a.name.toLowerCase(), b.name.toLowerCase()) || byCodePoint(a.name, b.name) || byCodePoint(a.tapestryKey, b.tapestryKey);
const byKey = (a, b) => byCodePoint(a.tapestryKey, b.tapestryKey);

// A check's parts (check-node's CHECK, less schema and concept): outcome, cause, problem and findings.
const PASSES = { outcome: 'passes', cause: null, problem: null, findings: [] };
const NO_JSON = { outcome: 'fails', cause: 'no-json', problem: null, findings: [] };
const BAD_SCHEMA = { outcome: 'unchecked', cause: 'schema', problem: "the JSON schema doesn't compile: schema is invalid: data/type must be equal to one of the allowed values", findings: [] };
const UNREADABLE = { outcome: 'unchecked', cause: 'unreadable-json', problem: null, findings: [] };
const failsWith = (...findings) => ({ outcome: 'fails', cause: null, problem: null, findings });
// Findings as check-node gives them: { keyword, path, schemaPath, params, words }, with holds and wants for contains.
const requiredIn = (section, name) => ({ keyword: 'required', path: section, schemaPath: `#/properties/${section}/required`, params: { missingProperty: name }, words: `\`${section}.${name}\` is required` });
const requiredTop = (name) => ({ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: name }, words: `\`${name}\` is required` });
const extraField = (name) => ({ keyword: 'additionalProperties', path: '', schemaPath: '#/additionalProperties', params: { additionalProperty: name }, words: `\`${name}\` isn't a field the schema takes` });
const wantsType = (i, wants, holds) => ({ keyword: 'contains', path: 'word.wordTypes', schemaPath: `#/allOf/${i}/then/properties/word/properties/wordTypes/contains`, params: { minContains: 1 }, words: '`word.wordTypes` must contain at least 1 valid item', holds, wants });
// A build date: the day the words file's RS5 sample names.
const BUILT_AT = '2026-11-16T09:08:00.000Z';
const LATER = '2026-12-10T08:00:00.000Z';

/** check-node's order: by concept name, then schema name, then the schema's tapestryKey. */
const checkOrder = (a, b) => byCodePoint(a.concept.name.toLowerCase(), b.concept.name.toLowerCase()) || byCodePoint(a.concept.name, b.concept.name)
  || byCodePoint(a.schema.name.toLowerCase(), b.schema.name.toLowerCase()) || byCodePoint(a.schema.tapestryKey, b.schema.tapestryKey);

/** The JSON Schema of the concept tapestry, against which tapestry protocol, test ontology and validation pass. */
const TAPESTRY = { key: key('tapestry'), name: 'tapestry', oKey: 'tapestry', schemas: [{ tapestryKey: key('tapestry-jsonSchema'), name: 'JSON schema for the concept of tapestries' }] };
const refOf = (c) => ({ tapestryKey: c.key, name: c.name, key: c.oKey });

/**
 * The graph the reads answer from. Each concept: its row, its superset, its JSON Schema nodes (schemas, by name), its
 * elements, and for each element the entry check-elements gives it (entries).
 */
function makeGraph() {
  const concepts = new Map();
  function concept(slug, name, oKey, plural, schemaNames) {
    const c = {
      slug, key: key(slug), name, oKey, plural, names: { singular: name, plural },
      superset: { tapestryKey: key(`${slug}-superset`), name: sup(plural) },
      schemas: schemaNames.map((s, i) => ({ tapestryKey: key(`${slug}-jsonSchema${i ? `-${i + 1}` : ''}`), name: s })).sort((a, b) => byCodePoint(a.name.toLowerCase(), b.name.toLowerCase())),
      elements: [], entries: new Map(),
    };
    concepts.set(c.key, c);
    return c;
  }
  /**
   * An element of c, directly in c's superset, and its entry: one check for each JSON Schema node of c (own, in
   * schemas' order; one parts object serves them all), then any check against another concept's JSON Schema (also), in
   * check-node's order. o.element false makes an entry with no check, as a node that left the concept between reads.
   */
  function element(c, slug, name, own, o = {}) {
    const e = { ...nodeOf(slug, name), sets: [c.superset] };
    c.elements.push(e);
    if (o.element === false) {
      c.entries.set(e.tapestryKey, { node: e.tapestryKey, element: false, built: false, builtAt: null, json: null, checks: [] });
      return e;
    }
    const parts = Array.isArray(own) ? own : c.schemas.map(() => own);
    const checks = [
      ...c.schemas.map((s, i) => ({ schema: { ...s }, concept: refOf(c), ...parts[i] })),
      ...(o.also || []).map((x) => ({ schema: { ...x.concept.schemas[0] }, concept: refOf(x.concept), ...x.parts })),
    ].sort(checkOrder);
    const built = o.built !== undefined ? o.built : true;
    c.entries.set(e.tapestryKey, {
      node: e.tapestryKey, element: true, built, builtAt: o.builtAt !== undefined ? o.builtAt : (built ? LATER : null),
      json: o.json || 'held', checks,
    });
    return e;
  }

  // dog: Rover, which passes (story, check figure).
  const dog = concept('dog', 'dog', 'dog', 'dogs', ['JSON schema for the concept of dogs']);
  element(dog, 'rover', 'Rover', PASSES);

  // graph: 284 elements, 5 passing and 279 failing (story, check figures).
  const graph = concept('graph', 'graph', 'graph', 'graphs', ['JSON schema for the concept of graphs']);
  const passing = ['bot team', 'firmware', 'infinite harness', 'installed firmware', 'physics'];
  passing.forEach((name, i) => element(graph, `g-pass-${i + 1}`, name, PASSES));
  const rs2 = ['concept graph for the concept of class threads', 'concept graph for the concept of dogs', 'concept graph for the concept of teams', 'property tree graph for the concept of written content',
    ...Array.from({ length: 267 }, (_, i) => `core nodes graph for the concept of item ${pad(i + 1)}`)];
  rs2.forEach((name, i) => element(graph, `g-rs2-${pad(i + 1)}`, name, failsWith(requiredIn('graph', 'graphType'))));
  // Five reasons each: four RS7 of the first form, then RS3; RL6 once under the last (story, check figure).
  const fiveReasons = ['deployments', 'github accounts', 'tapestry glossary entries', 'repositories', 'ngit repositories'];
  const kinds = ['conceptGraph', 'coreNodesGraph', 'propertyTreeGraph', 'tapestry'];
  fiveReasons.forEach((of, i) => element(graph, `g-ptg-${i + 1}`, `property tree graph for the concept of ${of}`,
    failsWith(...kinds.map((k, j) => wantsType(j, k, ['word', 'graph'])), requiredTop('graph'))));
  // RS7's second form: each passes the JSON Schema of tapestry, and its entry carries that check (ADR Decision 2).
  ['tapestry protocol', 'test ontology', 'validation'].forEach((name, i) => element(graph, `g-rs7-${i + 1}`, name,
    failsWith(wantsType(4, 'tapestry', ['word'])), { also: [{ concept: TAPESTRY, parts: PASSES }] }));

  // memory fact: 1,082 elements, every 33rd failing.
  const memory = concept('memory', 'memory fact', 'memoryFact', 'memory facts', ['JSON schema for the concept of memory facts']);
  for (let i = 1; i <= 1082; i++) element(memory, `mf-${pad(i, 4)}`, `memory fact ${pad(i, 4)}`, i % 33 === 0 ? failsWith(requiredIn('memoryFact', 'text')) : PASSES);

  // club: one mark of each kind, and a node that is no element any more by the time its marks are read.
  const club = concept('club', 'club', 'club', 'clubs', ['JSON schema for the concept of clubs']);
  element(club, 'akc', 'American Kennel Club', PASSES);
  element(club, 'crufts', 'Crufts', UNREADABLE);
  element(club, 'gone', 'Gone Club', null, { element: false });
  element(club, 'kci', 'Kennel Club of India', failsWith(extraField('motto')));
  element(club, 'old', 'Old Kennel', NO_JSON, { json: 'missing', builtAt: BUILT_AT });
  element(club, 'wkc', 'Westminster Kennel Club', failsWith(requiredTop('organization'), extraField('cameFrom')));

  // broken schema: its JSON Schema cannot be used, so no element can be checked (RS11).
  const broken = concept('broken', 'broken schema', 'brokenSchema', 'broken schemas', ['JSON schema for the concept of broken schemas']);
  element(broken, 'alpha', 'alpha', BAD_SCHEMA);
  element(broken, 'beta', 'beta', BAD_SCHEMA);

  // pair: two JSON Schema nodes, A and B (ADR Decision 6).
  const pair = concept('pair', 'pair', 'pair', 'pairs', ['JSON schema A for the concept of pairs', 'JSON schema B for the concept of pairs']);
  element(pair, 'duo', 'Duo', [failsWith(requiredIn('pair', 'left')), failsWith(requiredIn('pair', 'right'))]);
  element(pair, 'solo', 'Solo', [PASSES, PASSES]);
  element(pair, 'twin', 'Twin', [PASSES, failsWith(requiredIn('pair', 'size'))]);

  // note and draft: no JSON Schema (B33). draft holds 350 elements, so its keys take four requests.
  const note = concept('note', 'note', 'note', 'notes', []);
  ['grocery list', 'reading list', 'to do'].forEach((name, i) => element(note, `note-${i + 1}`, name, PASSES));
  const draft = concept('draft', 'draft', 'draft', 'drafts', []);
  for (let i = 1; i <= 350; i++) element(draft, `draft-${pad(i)}`, `draft ${pad(i)}`, PASSES);

  // tapestry value and only values: value nodes among their elements (story node-reduction-verdict #2, MK22). A value
  // node has no name and no address, and its key is the value itself.
  const value = (c, k) => c.elements.push({ tapestryKey: k, name: null, address: null, author: null, own: true, kind: 'tapestry-value', sets: [c.superset], value: true });
  const values = concept('tapestry-value', 'tapestry value', 'tapestryValue', 'tapestry values', []);
  ['4 lb', 'Holland Lop'].forEach((k) => value(values, k));
  element(values, 'burrow', 'burrow', PASSES);
  const only = concept('only-values', 'only value', 'onlyValue', 'only values', []);
  ['4 lb', 'Holland Lop'].forEach((k) => value(only, k));
  // checked values: value nodes alone, in a concept that has a JSON Schema (MK23).
  const checked = concept('checked-values', 'checked value', 'checkedValue', 'checked values', ['JSON schema for the concept of checked values']);
  ['4 lb', 'Holland Lop'].forEach((k) => value(checked, k));
  // atom: an Atom has no name and no address, and a UUID for its key.
  const atoms = concept('atom', 'atom', 'atom', 'atoms', []);
  const atom = '7c1e4a52-3b0d-4f6e-9a81-2d5c7e90b134';
  atoms.elements.push({ tapestryKey: atom, name: null, address: null, author: null, own: true, sets: [atoms.superset] });
  atoms.entries.set(atom, { node: atom, element: true, built: false, builtAt: null, json: null, checks: [] });

  // image: no element (X107).
  concept('image', 'image', 'image', 'images', ['JSON schema for the concept of images']);

  return { concepts };
}

const rowOf = (c) => ({ ...nodeOf(c.slug, c.name, 39998), description: null, names: c.names, hasSuperset: true });
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error, input) => ({ __status: status, body: { success: false, error, code, ...(input ? { input } : {}) } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

/** One page of `list` from the query's cursor (an index) and limit. */
function page(list, q) {
  const from = q.get('cursor') ? Number(q.get('cursor').slice(1)) : 0;
  const size = Number(q.get('limit') || 200);
  const rows = list.slice(from, from + size);
  return { rows, cursor: from + size < list.length ? `c${from + size}` : null };
}

/** The check-elements answer for the keys of a call: one entry for each distinct key, in the order first asked. */
function marksAnswer(G, call) {
  const c = G.concepts.get(call.query.get('concept'));
  if (!c) return refused(404, 'unknown-node', 'No node of this graph has that tapestryKey, which concept names.', 'concept');
  const keys = [...new Set(call.query.getAll('nodes'))];
  // As the operation answers a key that is no tapestryKey of a word, such as a value node's (MK22).
  if (keys.some((k) => c.elements.some((e) => e.value && e.tapestryKey === k))) return refused(400, 'invalid-input', 'nodes takes tapestryKeys.', 'nodes');
  const none = (k) => ({ node: k, element: false, built: false, builtAt: null, json: null, checks: [] });
  return ok({
    concept: c.key, pov: POV,
    schemas: c.schemas.map((s) => ({ tapestryKey: s.tapestryKey, name: s.name })),
    elements: keys.map((k) => JSON.parse(JSON.stringify(c.entries.get(k) || none(k)))),
  });
}

function defaultAnswer(G, call) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept'));
  if (call.kind === 'page') {
    if (!c) return refused(404, 'unknown-node', 'No node of this graph has that tapestryKey, which concept names.', 'concept');
    return ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [rowOf(c)], cursor: null });
  }
  if (call.kind === 'elements') {
    if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
    const list = c.elements.slice().sort(byKey).map((e) => (q.get('sets') === 'true' ? e : (({ sets, ...rest }) => rest)(e)));
    const pg = page(list, q);
    return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: list.length, leftOut: 0, elements: pg.rows, cursor: pg.cursor });
  }
  if (call.kind === 'marks') return marksAnswer(G, call);
  return R500;
}

function kindOf(op, q) {
  if (op === 'list-concepts' && q.get('concept') && q.get('counts') !== 'true' && q.get('placement') !== 'true') return 'page';
  return { 'list-elements': 'elements', 'check-elements': 'marks' }[op] || null;
}

/** An answer the test holds until it calls release(answer); release(null) gives the fake's own. */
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
/** An answer for every check-elements request that holds it, and keeps it in `held` as { call, keys, h, done }. */
function holdEach(held) {
  return (call) => {
    const h = hold();
    held.push({ call, keys: call.query.getAll('nodes'), h, done: false });
    return h;
  };
}

function makeFetch(G, answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  const f = { calls, unknown, open: 0, maxOpen: 0 };
  f.fetch = async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && kindOf(op, u.searchParams);
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length };
    calls.push(call);
    if (kind === 'marks') { f.open += 1; f.maxOpen = Math.max(f.maxOpen, f.open); }
    try {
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
    } finally {
      if (kind === 'marks') f.open -= 1;
    }
  };
  return f;
}

// ── the stand-in router ──────────────────────────────────────────────────────────────────────────────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
/** Every branch of the route tree, as React Router's flattenRoutes builds them: a route with no path and no index none. */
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
    const [p, q] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${q ? `?${q}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const press = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press(href, props.replace);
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
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: CONCEPTS, search: '', hash: '', href: `https://${HOST}${CONCEPTS}` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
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


// ── opening a concept's Elements tab ─────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Explorer's routes at o.at. o.answers replaces a read's answers by kind ('page', 'elements', 'marks'): an
 * answer, a queue, a function of the call, hold(), or null for the fake graph's.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist, so there are no routes to open (ADR tapestry-explorer-read/0003 Decision 5)');
  const p = { status: [], statuses: [], router: makeRouter(o.at), handlerErrors: [] };
  p.G = o.graph || makeGraph();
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

// ── reading the tree ─────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const squash = (s) => String(s).replace(/\s+/g, '');
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const isRow = (x) => x.type === 'tr' || x.props.role === 'row';
const isPreviewCell = (x) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((x && x.props && x.props.className) || ''));
const isCell = (x) => !isPreviewCell(x) && (['td', 'th'].includes(x.type) || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(x.props.role));
const isDataCell = (x) => !isPreviewCell(x) && ((x.type === 'td' && !x.props.role) || x.props.role === 'cell' || x.props.role === 'gridcell');
const isHeadCell = (x) => !isPreviewCell(x) && (x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col'));
const outsideButtons = (x) => flat(vtext(x, isButton));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s);
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s);
function pathTo(node, target, acc = []) {
  if (node === target) return [...acc, node];
  for (const c of node.children || []) {
    if (c && typeof c === 'object') { const found = pathTo(c, target, [...acc, node]); if (found) return found; }
  }
  return null;
}
/** The part a title heads: the nearest ancestor of the title that holds more than the title's own words. */
function cardOf(tree, title) {
  const hits = visibleAll(tree, (x) => flat(vtext(x)) === title);
  const deepest = hits.find((x) => !hits.some((y) => y !== x && contains(x, y)));
  if (!deepest) return null;
  const up = pathTo(tree, deepest);
  for (let i = up.length - 2; i >= 0; i--) {
    if (flat(vtext(up[i])) !== title || all(up[i], isHidden).length > 0) return up[i];
  }
  return null;
}
/** The visible strings of a part, in order, each trimmed. */
function strings(scope) {
  const out = [];
  (function go(x) {
    if (x === null || x === undefined) return;
    if (typeof x === 'string') { if (x.trim()) out.push(x.trim()); return; }
    if (isHidden(x)) return;
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
/** The still bars of a part: each empty element hidden from assistive technology, or under one that is. */
function hiddenBars(scope) {
  const out = [];
  (function go(x, hidden) {
    if (!x || typeof x === 'string') return;
    const h = hidden || isHidden(x);
    const kids = x.children || [];
    if (h && !kids.some((c) => typeof c !== 'string' || c.trim()) && !['br', 'img', 'input'].includes(x.type)) out.push(x);
    kids.forEach((c) => go(c, h));
  })(scope, false);
  return out;
}
/** Each status region of a tree as [where, words]: where is the title of the card that holds it, or "page" outside any
 *  card, so a region keeps its name from one render to the next while other regions come and go (corrected in the
 *  fix round: the first form compared the regions by count). */
function statusTexts(tree) {
  const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
  const cards = all(tree, (x) => isNode(x) && x.props['data-ds'] === 'Card');
  return all(tree, (x) => isNode(x) && x.props.role === 'status').map((x) => {
    const card = cards.filter((c) => contains(c, x)).pop();
    const h = card ? all(card, (y) => isNode(y) && /^h[1-6]$/.test(y.type))[0] : null;
    return [card ? (h ? flat(text(h)) : 'card') : 'page', flat(text(x))];
  });
}
/** Whether `caption` first stood in a status region, at render `from` or later, a render after that same region stood
 *  empty, so a screen reader hears it (B34; the tables do the same, ElementsTable.jsx). */
function heldBack(p, caption, from = 0) {
  const i = p.statuses.findIndex((s, j) => j >= from && s.some(([, words]) => words === caption));
  if (i < 1) return false;
  const where = p.statuses[i].find(([, words]) => words === caption)[0];
  return p.statuses[i - 1].some(([w, words]) => w === where && words === '');
}
/** A card's status regions: how many it holds, whether the first stands right after the card's title, and its words.
 *  A region that keeps its place keeps its node, so a caption that arrives later lands in a region that already stood
 *  (review round 2, Non-blocking 1; the tables' regions do the same, ElementsTable.jsx). */
function cardRegion(card, title) {
  const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
  const regions = all(card, (x) => isNode(x) && x.props.role === 'status');
  const kids = (card.children || []).filter(isNode);
  const afterTitle = kids.length > 1 && /^h[1-6]$/.test(kids[0].type) && flat(text(kids[0])) === title && kids[1].props.role === 'status';
  return { count: regions.length, afterTitle, words: regions.length ? flat(text(regions[0])) : null };
}
const regionWrong = (r, want) => (r.count === 1 && r.afterTitle && r.words === want ? null : `one status region right after the title, reading ${show(want)}; got ${r.count} region(s)${r.count ? `, ${r.afterTitle ? 'after the title' : 'not right after the title'}, reading ${show(r.words)}` : ''}`);
/** A card's title element: the heading whose words are `title`. */
const titleIn = (scope, title) => visibleAll(scope, (x) => /^h[1-6]$/.test(x.type) && flat(vtext(x)) === title)[0] || null;
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const cardsIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && x.props['data-ds'] === 'Card');

/** The alert that reads `sentence`, and its Try again. */
function failure(tree, sentence) {
  const alerts = visibleAll(tree, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33) : null };
}
function bodyRows(tree) {
  return visibleAll(tree, isRow).filter((r) => all(r, isDataCell).length > 0).map((r) => {
    const cells = all(r, isCell);
    // The wrapper carries props, as every node strings() reads does (corrected at Implementation, story #3's Deviations).
    const own = cells.length ? strings({ props: {}, children: [cells[0]] }).filter((s) => !buttonsIn(cells[0]).some((b) => flat(vtext(b)) === s)) : [];
    return { node: r, cells, name: own[0] || '', nameStrings: own, text: cells.map((c) => flat(vtext(c))) };
  });
}
function headings(tree) {
  return visibleAll(tree, isHeadCell).map((c) => {
    const bs = buttonsIn(c);
    return { node: c, term: headingWords(c) ?? outsideButtons(c), button: bs[bs.length - 1] || null, sort: c.props['aria-sort'] };
  });
}
const heading = (tree, term) => headings(tree).find((x) => x.term === term);
function inputLabelled(tree, labelText) {
  const inputs = visibleAll(tree, (x) => x.type === 'input');
  const labels = visibleAll(tree, (x) => x.type === 'label');
  for (const input of inputs) {
    const id = input.props.id;
    const byFor = labels.find((l) => id && (l.props.htmlFor === id || l.props.for === id));
    const around = labels.find((l) => contains(l, input));
    const by = input.props['aria-labelledby'];
    const named = by ? visibleAll(tree, (x) => String(by).split(/\s+/).includes(x.props.id))[0] : null;
    for (const l of [byFor, around, named]) if (l && flat(vtext(l, (x) => x.type === 'input')) === labelText) return input;
  }
  return null;
}
const tabsNav = (tree) => visibleAll(tree, (x) => x.type === 'nav' || x.props.role === 'navigation')
  .find((x) => linksIn(x).some((a) => W().X177.slice(0, 3).includes(flat(vtext(a))))) || null;

/** Press as a browser does: the handler with an event a link's default can be prevented on. */
async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function back(p) { p.router.back(); await calm(p); return p.env.tree; }
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
async function enter(p, value) {
  let box = inputLabelled(p.env.tree, W().X76);
  assert(box, `"${W().X76}" stands with its label`);
  if (typeof box.props.onChange === 'function') { await type(p, box, value); box = inputLabelled(p.env.tree, W().X76); }
  const target = { value };
  const k = { key: 'Enter', code: 'Enter', keyCode: 13, target, currentTarget: target, preventDefault() {}, stopPropagation() {} };
  if (typeof box.props.onKeyDown === 'function') await box.props.onKeyDown(k);
  else {
    const form = visibleAll(p.env.tree, (x) => x.type === 'form' && contains(x, box))[0];
    assert(form && typeof form.props.onSubmit === 'function', `"${W().X76}" acts on Enter`);
    await form.props.onSubmit({ preventDefault() {}, stopPropagation() {}, target: { elements: { 0: target } } });
  }
  await calm(p);
  return p.env.tree;
}
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const queryOf = (c) => Object.fromEntries([...c.query.entries()].filter(([k]) => k !== 'cursor').sort());
const sameQuery = (c, want) => show(queryOf(c)) === show(Object.fromEntries(Object.entries(want).sort()));
const C = (p, slug) => p.G.concepts.get(key(slug));


// ── reading the marks ────────────────────────────────────────────────────────────────────────────────────────────

const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const qs = (o) => new URLSearchParams(o).toString();
/** Each element's place in document order. */
function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function go(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) go(c); })(tree);
  return at;
}
/** The deepest visible elements whose words, a button's left out, are exactly `s`: one for each place they stand. */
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
const marksIn = (scope) => visibleAll(scope, (x) => hasClass(x, 'explorer-mark'));
const tableCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-table-card')) || null;
/** The words of the table card's status region, or null with no card or no region. */
function tableStatus(tree) {
  const card = tableCard(tree);
  const regions = card ? all(card, (x) => isNode(x) && x.props.role === 'status') : [];
  return regions.length ? flat(text(regions[0])) : null;
}
/** The table card's head: the p with the class explorer-table-head, where the Sets table's CP4 stands. */
function captionOf(tree) {
  const card = tableCard(tree);
  return card ? visibleAll(card, (x) => hasClass(x, 'explorer-table-head'))[0] || null : null;
}
const marksTerm = (name) => plain(fill(W().X102[2], { concept: name }));
const choiceButtons = (tree) => visibleAll(tree, (x) => isButton(x) && x.props['aria-pressed'] !== undefined);
const choiceWords = (tree) => choiceButtons(tree).map((b) => flat(vtext(b)));
const counted = (counts) => W().X103.map((t, i) => fill(t, { n: n(counts[i]) }));
/** A mark choice with no count: its words with "{n}" left out. */
const bare = (i) => flat(W().X103[i].replace('{n}', ''));
const pressedOf = (b) => String(b.props['aria-pressed']) === 'true';
const stripsIn = (tree) => visibleAll(tree, (x) => x.props.role === 'alert' && hasClass(x, 'explorer-strip'));
function totalOf(tree) {
  const t = visibleAll(tree, (x) => hasClass(x, 'explorer-total'));
  return t.length ? flat(vtext(t[0])) : null;
}
const names = (tree) => bodyRows(tree).map((r) => r.name);
const rowNamed = (tree, name) => bodyRows(tree).find((r) => r.name === name) || null;
const markCell = (row) => (row ? row.cells[2] || null : null);
const cellOf = (p, name) => markCell(rowNamed(p.env.tree, name));
const sortedByName = (c) => c.elements.slice().sort(byName);
const keysOf = (list) => list.map((e) => e.tapestryKey);
const pageOf = (list, pg) => list.slice((pg - 1) * 25, pg * 25);
const lastWrite = (p) => p.router.writes[p.router.writes.length - 1] || null;
const paramsOf = (write) => (write ? new URLSearchParams(write.search) : null);
const searchHere = (p) => new URLSearchParams(p.router.location().search);

/** The plan's cellCheck, written out (CC16 pins the module's): the first fail, else the first unchecked, else the
 *  first pass, among the checks of this concept, in the order given; null with none. */
function cellCheckLocal(checks, conceptKey) {
  const own = (checks || []).filter((x) => x && x.concept && x.concept.tapestryKey === conceptKey);
  return own.find((x) => x.outcome === 'fails') || own.find((x) => x.outcome === 'unchecked') || own.find((x) => x.outcome === 'passes') || null;
}
const RANK = { fails: 0, unchecked: 1, passes: 2 };
function markOfElement(c, e) {
  const entry = c.entries.get(e.tapestryKey);
  const chk = entry && entry.element === true ? cellCheckLocal(entry.checks, c.key) : null;
  return chk ? chk.outcome : null;
}
/** The rows the marks sort gives: by mark, Fails first (asc) or Passes first (desc), name order within a mark, a row
 *  with no mark last either way (D56; explorerTable.js's arrange). */
function marksOrder(c, dir) {
  const sign = dir === 'desc' ? -1 : 1;
  return sortedByName(c).map((e, at) => ({ e, at, r: markOfElement(c, e) === null ? null : RANK[markOfElement(c, e)] }))
    .sort((a, b) => {
      if (a.r === null || b.r === null) return ((a.r === null) - (b.r === null)) || a.at - b.at;
      return sign * (a.r - b.r) || a.at - b.at;
    })
    .map((x) => x.e);
}
const fails = (c) => sortedByName(c).filter((e) => markOfElement(c, e) === 'fails');
const partsText = (parts) => parts.map((x) => x.text).join('');

/** What a row's cell should read, from the entry the fake gives for it: the mark, and the reasons and lines the word
 *  page builds from that check and that entry (criterion 3). */
function want(c, name) {
  const e = c.elements.find((x) => x.name === name);
  assert(e, `the fake: ${c.name} holds an element named ${show(name)}`);
  const entry = c.entries.get(e.tapestryKey);
  const chk = entry && entry.element === true ? cellCheckLocal(entry.checks, c.key) : null;
  if (!chk) return { name, mark: null };
  const reasons = EW.reasonsOf(chk, entry, LW);
  return { name, mark: chk.outcome, check: chk, reasons, lines: EW.linesOf(reasons), sentences: reasons.map((r) => EW.sentenceOf(r, LW)) };
}

/** One mark's wrongs: the classes, the svg hidden from assistive technology, the word, and no control (story 5's). */
function markWrong(mark, outcome) {
  const w = W();
  const out = [];
  const word = w.marks[MARK_OF[outcome]];
  if (!hasClass(mark, `explorer-mark-${outcome}`)) out.push(`the mark carries explorer-mark-${outcome}; its classes read ${show(mark.props.className)}`);
  const svgs = all(mark, (x) => isNode(x) && x.type === 'svg');
  if (!svgs.length || !svgs.every(isHidden)) out.push(`the mark's shape is an svg with aria-hidden="true" (The three marks; Mark.jsx); got ${svgs.length} svg(s)`);
  if (flat(vtext(mark)) !== word) out.push(`the mark reads "${word}" (W3); got ${show(flat(vtext(mark)))}`);
  if (isButton(mark) || isLink(mark) || buttonsIn(mark).length || linksIn(mark).length) out.push('a mark is no control (The three marks)');
  return out;
}

/**
 * A marks cell's wrongs against what it should read (want): "No mark" as plain text; or the mark as Mark.jsx's pill,
 * and then for Passes nothing more; for Could not be checked its reason and its line; for Fails its first reason alone,
 * with X106 and no line while closed, and with o.open every reason in order, each line once under the last reason it
 * serves (linesOf), and "Show less". Each reason shown reads sentenceOf's words, its bold and its mono parts; an RS8
 * shown carries "Show details".
 */
function cellWrong(cell, wt, o = {}) {
  const w = W();
  const open = !!o.open;
  if (!cell) return ['the row has no third cell, the marks column (criterion 1; ' + ADR + ' Decision 4, "The column")'];
  const out = [];
  const marks = marksIn(cell);
  const words = flat(vtext(cell));
  if (wt.mark === null) {
    if (marks.length) out.push(`a row whose mark did not arrive holds no mark pill; got ${marks.length}`);
    if (words !== w.X39) out.push(`it reads "${w.X39}" (X39) as plain text; it reads ${show(words)}`);
    return out;
  }
  if (marks.length !== 1) return [`one mark (an element with the class explorer-mark); got ${marks.length}, the cell reading ${show(words)}`];
  out.push(...markWrong(marks[0], wt.mark));
  if (wt.mark === 'passes') {
    const rest = flat(vtext(cell, (x) => hasClass(x, 'explorer-mark')));
    if (rest) out.push(`a Passes cell shows the mark alone (criterion 2; settled at planning, Q1); besides the mark it reads ${show(rest)}`);
    return out;
  }
  const texts = wt.sentences.map(partsText);
  const shownCount = open || wt.mark === 'unchecked' ? texts.length : 1;
  const at = orderOf(cell);
  const placed = [];
  texts.forEach((t, i) => {
    const bs = blocks(cell, t);
    if (i >= shownCount) {
      placed.push(null);
      if (bs.length) out.push(`closed, the cell shows its first reason alone; "${t}" stands too`);
      return;
    }
    if (bs.length !== 1) { placed.push(null); out.push(`the reason "${t}" stands once; got ${bs.length}`); return; }
    placed.push(bs[0]);
    const before = placed.slice(0, i).filter(Boolean).pop();
    if (before && at.get(bs[0]) < at.get(before)) out.push(`the reason "${t}" follows the reason before it, in the check's order`);
    const wantBold = wt.sentences[i].filter((x) => x.bold).map((x) => x.text);
    const wantMono = wt.sentences[i].filter((x) => x.mono).map((x) => x.text);
    if (show(bolds(bs[0])) !== show(wantBold)) out.push(`in "${t}", ${wantBold.length ? `${show(wantBold)} stand${wantBold.length > 1 ? '' : 's'} in bold` : 'nothing stands in bold'}, as the word page shows it (sentenceOf); bold holds ${show(bolds(bs[0]))}`);
    if (show(monoTexts(bs[0])) !== show(wantMono)) out.push(`in "${t}", ${wantMono.length ? `${show(wantMono)} stand${wantMono.length > 1 ? '' : 's'} in mono` : 'nothing stands in mono'}, as the word page shows it (sentenceOf); mono holds ${show(monoTexts(bs[0]))}`);
  });
  const lineIds = open || wt.mark === 'unchecked' ? wt.lines : [];
  for (const id of ['RL1', 'RL4', 'RL5', 'RL6']) {
    const bs = blocks(cell, w[id]);
    const wantAt = lineIds.map((l, i) => (l === id ? i : -1)).filter((i) => i >= 0);
    if (bs.length !== wantAt.length) {
      out.push(wantAt.length
        ? `the line "${w[id]}" stands once, under the last reason it serves (words file §4.2; linesOf); got ${bs.length}`
        : `the cell holds no line "${w[id]}"${wt.mark === 'fails' && !open ? ` while closed (${ADR} Decision 4: "Closed, a Fails cell shows no line")` : ''}; got ${bs.length}`);
      continue;
    }
    wantAt.forEach((i, j) => {
      const r = placed[i];
      const next = placed.slice(i + 1).find(Boolean);
      if (r && (at.get(bs[j]) < at.get(r) || (next && at.get(bs[j]) > at.get(next)))) out.push(`the line "${w[id]}" stands under reason ${i + 1}, before the next reason`);
    });
  }
  const more = texts.length - 1;
  const wantButtons = [];
  if (wt.mark === 'fails' && more > 0) wantButtons.push(open ? w.X70[1] : more === 1 ? w.X106[0] : fill(w.X106[1], { n: n(more) }));
  wt.reasons.slice(0, shownCount).forEach((r) => { if (r.id === 'RS8' && r.details) wantButtons.push(w.showDetails); });
  const gotButtons = buttonsIn(cell).map(nameOf);
  if (show([...gotButtons].sort()) !== show([...wantButtons].sort())) out.push(`the cell's buttons are named ${show(wantButtons)} (X106, X70, and "Show details" under RS8); got ${show(gotButtons)}`);
  if (wt.mark === 'fails' && more > 0) {
    const toggle = buttonNamed(cell, wantButtons[0]);
    if (toggle && String(toggle.props['aria-expanded']) !== String(open)) out.push(`"${wantButtons[0]}" carries aria-expanded="${open}"; got ${show(toggle.props['aria-expanded'])}`);
  }
  return out;
}
/** A cell whose mark has not arrived: "Checking…" (X104) as plain text, no pill. */
function checkingWrong(cell) {
  const w = W();
  if (!cell) return ['the row has no third cell, the marks column'];
  const out = [];
  if (marksIn(cell).length) out.push('no mark pill');
  if (flat(vtext(cell)) !== w.X104[0]) out.push(`it reads "${w.X104[0]}" (X104) as plain text, never "${w.marks[2]}"; it reads ${show(flat(vtext(cell)))}`);
  return out;
}
/** A control that cannot be used yet: aria-disabled="true", still reachable, described by the one explorer-sr-only
 *  element that reads X105 (Q2: screen readers only). */
function offWrong(tree, b, what) {
  if (!b) return [`${what}: not on the page`];
  const out = [];
  if (String(b.props['aria-disabled']) !== 'true') out.push(`${what} carries aria-disabled="true"; it carries ${show(b.props['aria-disabled'])}`);
  if (b.props.disabled === true) out.push(`${what} stays reachable: aria-disabled, not disabled (${ADR} Decision 4: "each is aria-disabled, so a reader can still reach it")`);
  const id = b.props['aria-describedby'];
  const targets = id ? all(tree, (x) => isNode(x) && x.props.id !== undefined && String(id).split(/\s+/).includes(String(x.props.id))) : [];
  if (targets.length !== 1) out.push(`${what}'s aria-describedby names one element; it names ${show(id)}, and ${targets.length} element(s) carry that id`);
  else {
    if (flat(text(targets[0])) !== W().X105) out.push(`${what} is described by X105, "${W().X105}"; its description reads ${show(flat(text(targets[0])))}`);
    if (!hasClass(targets[0], 'explorer-sr-only')) out.push(`${what}'s description carries the class explorer-sr-only (the plan's "The page"); its classes read ${show(targets[0].props.className)}`);
  }
  return out;
}
async function pressIfAny(p, b) {
  if (b && typeof b.props.onClick === 'function') await press(p, b, flat(vtext(b)));
}
async function release(p, item, answer = null) {
  item.h.release(answer);
  item.done = true;
  await calm(p);
}
async function releaseAll(p, held, answer = null) {
  for (let k = 0; k < 60; k++) {
    const waiting = held.filter((x) => !x.done);
    if (!waiting.length) return;
    for (const x of waiting) { x.h.release(answer); x.done = true; }
    await calm(p);
  }
  assert(false, 'the harness released 60 rounds of check-elements requests and more kept coming');
}

/** The Elements table shows the fake's rows, as story 3 built it, before any mark: the harness reads the table first. */
function shown(p, c, where, wanted = null) {
  const got = names(p.env.tree);
  const exp = wanted || pageOf(sortedByName(c), 1).map((e) => e.name);
  assert(show(got) === show(exp), `${where}: the Elements table of ${c.name} shows the fake's rows (story 3), the check this test makes before any mark; want ${show(exp.slice(0, 3))}… (${exp.length} rows), got ${show(got.slice(0, 3))}… (${got.length} rows)`);
}
/** The page asked graph check-elements for the marks once the rows were in. */
function asked(p, where) {
  assert(reads(p, 'marks').length > 0, `${where}: once the rows are in, the page asks graph check-elements for their marks (${ADR} Decision 3; the plan's "The requests"); it sent no check-elements request`);
}
const rowsWrong = (p, c, list, o) => list.flatMap((name) => cellWrong(cellOf(p, name), want(c, name), o).map((x) => `${name}: ${x}`));

// ── MK1 to MK3: the caption, the column and the cells ────────────────────────────────────────────────────────────

test('MK1: dog\'s Elements table reads the caption CP3 with dog in bold, X102\'s three headings, the third "Checked against the JSON Schema of dog" with dog in bold and its sort button named by AN3 with those words as plain text; Rover\'s cell holds the mark "Passes" alone', async () => {
  const w = W();
  await withPage({ at: elementsAt(key('dog')) }, async (p) => {
    const c = C(p, 'dog');
    shown(p, c, 'MK1');
    const cp3 = fill(w.CP3, { concept: 'dog' });
    const cap = captionOf(p.env.tree);
    assert(cap && flat(vtext(cap)) === plain(cp3) && show(bolds(cap)) === show(boldParts(cp3)), `MK1: the table card's head reads CP3, "${plain(cp3)}", dog in bold, in a p with the class explorer-table-head, as the Sets table's CP4 stands (criterion 1; ${ADR} Decision 4, "The caption"; the plan's "The page"); got ${cap ? show([flat(vtext(cap)), bolds(cap)]) : 'no explorer-table-head in the table card'}`);
    const hs = headings(p.env.tree);
    const third = marksTerm('dog');
    assert(show(hs.map((x) => x.term)) === show([w.X102[0], w.X102[1], third]), `MK1: the headings read X102's three strings, the third "${third}" (criterion 1; ${ADR} Decision 4, "The column"); got ${show(hs.map((x) => x.term))}`);
    assert(show(bolds(hs[2].node)) === show(['dog']), `MK1: in the third heading dog stands in bold (X102: "**{concept}**"); bold holds ${show(bolds(hs[2].node))}`);
    const b = hs[2].button;
    const name = fill(w.AN3[0], { column: third });
    assert(b && nameOf(b) === name && orderWords(b) === null, `MK1: the marks column's sort button shows no order's words and is named "${name}" (AN3, its {column} the column's words as plain text; ${ADR} Decision 4); got ${b ? show([flat(vtext(b)), nameOf(b)]) : 'no sort button'}`);
    const wrong = rowsWrong(p, c, ['Rover'], {});
    assert(wrong.length === 0, `MK1: ${wrong.join('; ')} (criterion 1, check figure: dog's one row, Rover, reads "Passes"; criterion 2: a Passes cell shows the mark alone)`);
  });
});

test('MK2: a Fails cell shows its mark, its first reason and "and 4 more reasons" (X106), with no line; pressed, every reason with its line once under the last it serves and "Show less" (X70), aria-expanded; pressed again, closed; "and 1 more reason"; a Could not be checked cell shows its reason and its line; an RS8 reason carries "Show details"; a Passes cell the mark alone', async () => {
  const w = W();
  const name = 'property tree graph for the concept of deployments';
  await withPage({ at: elementsAt(key('graph'), qs({ filter: 'deployments' })) }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK2', [name]);
    asked(p, 'MK2');
    const wt = want(c, name);
    const five = [...['concept graph', 'core nodes graph', 'property tree graph', 'tapestry'].map((kind) => fill(w.RS7[0], { kind })), fill(w.RS3, { name: 'graph' })];
    assert(show(wt.sentences.map(partsText)) === show(five) && show(wt.lines) === show([null, null, null, null, 'RL6']), `MK2 (the fake): the row's check gives the story's five reasons and RL6 once under the last; got ${show(wt.sentences.map(partsText))}, ${show(wt.lines)}`);
    let wrong = cellWrong(cellOf(p, name), wt);
    assert(wrong.length === 0, `MK2 (closed): ${wrong.join('; ')} (criterion 2: a "Fails" cell shows its first reason, then "and {n} more reasons", and no line; ${ADR} Decision 4, "The column")`);
    const more = buttonNamed(cellOf(p, name), fill(w.X106[1], { n: 4 }));
    const writes = p.router.writes.length;
    await press(p, more, `"${fill(w.X106[1], { n: 4 })}"`);
    wrong = cellWrong(cellOf(p, name), wt, { open: true });
    assert(wrong.length === 0, `MK2 (pressed): ${wrong.join('; ')} (criterion 2, check figure: pressed, the cell reads the five reasons, with "${w.RL6}" (RL6) once, under the last; the button reads "${w.X70[1]}")`);
    await press(p, buttonNamed(cellOf(p, name), w.X70[1]), `"${w.X70[1]}"`);
    wrong = cellWrong(cellOf(p, name), wt);
    assert(wrong.length === 0 && p.router.writes.length === writes, `MK2 (pressed again): the cell closes, and which cells are open stays out of the address, as MoreList's; ${wrong.join('; ') || `${p.router.writes.length - writes} write(s)`}`);
  });
  await withPage({ at: elementsAt(key('club')) }, async (p) => {
    const c = C(p, 'club');
    shown(p, c, 'MK2 (club)');
    asked(p, 'MK2 (club)');
    const fake = [
      ['Westminster Kennel Club', [fill(w.RS3, { name: 'organization' }), w.RS8]],
      ['Kennel Club of India', [w.RS8]],
      ['Crufts', [w.RS10]],
      ['Old Kennel', [fill(w.RS5, { date: w.date })]],
    ].filter(([nm, texts]) => show(want(c, nm).sentences.map(partsText)) !== show(texts));
    assert(fake.length === 0, `MK2 (the fake): club's checks give the reasons the words file holds; ${show(fake.map(([nm]) => [nm, want(c, nm).sentences.map(partsText)]))}`);
    let wrong = rowsWrong(p, c, ['American Kennel Club', 'Crufts', 'Kennel Club of India', 'Old Kennel', 'Westminster Kennel Club'], {});
    assert(wrong.length === 0, `MK2 (club, closed): ${wrong.join('; ')} (criterion 2: "and 1 more reason" (X106); a "Could not be checked" cell shows its reason and its line; RS8 carries "Show details" (${ADR} Decision 4); a "Passes" cell the mark alone)`);
    await press(p, buttonNamed(cellOf(p, 'Westminster Kennel Club'), w.X106[0]), `"${w.X106[0]}"`);
    wrong = rowsWrong(p, c, ['Westminster Kennel Club'], { open: true });
    assert(wrong.length === 0, `MK2 (club, pressed): ${wrong.join('; ')} (criterion 2: every reason in the cell, each with its line as the word page shows them)`);
  });
  await withPage({ at: elementsAt(key('broken')) }, async (p) => {
    const c = C(p, 'broken');
    shown(p, c, 'MK2 (broken schema)');
    asked(p, 'MK2 (broken schema)');
    const wrong = rowsWrong(p, c, ['alpha', 'beta'], {});
    assert(wrong.length === 0, `MK2 (broken schema): ${wrong.join('; ')} (criterion 2: a "Could not be checked" cell shows its reason, RS11, and its line, RL5)`);
  });
});

test('MK3: each cell\'s mark and first reason are those the word page builds from the same entry for this concept, word for word with its bold and mono: every row on screen of graph by name, Fails first and Passes first, its RS7 rows and its five-reason rows, club, broken schema, pair, dog and memory fact\'s fails; RS7\'s second form reads the words file\'s own sentence', async () => {
  const w = W();
  const views = [
    ['graph', {}], ['graph', { sort: 'marks' }], ['graph', { sort: 'marks', dir: 'desc' }], ['graph', { filter: 'tapestry protocol' }],
    ['graph', { filter: 'test ontology' }], ['graph', { filter: 'validation' }], ['graph', { filter: 'property tree graph' }],
    ['club', {}], ['broken', {}], ['pair', {}], ['dog', {}], ['memory', { choice: 'fails' }],
  ];
  const wrong = [];
  let checked = 0;
  for (const [slug, view] of views) {
    await withPage({ at: elementsAt(key(slug), qs(view)) }, async (p) => {
      const c = C(p, slug);
      const where = `MK3 (${c.name}${Object.keys(view).length ? ` ?${qs(view)}` : ''})`;
      assert(bodyRows(p.env.tree).length > 0, `${where}: the Elements table shows rows (story 3)`);
      asked(p, where);
      for (const name of names(p.env.tree)) {
        checked++;
        wrong.push(...cellWrong(cellOf(p, name), want(c, name)).map((x) => `${where} ${name}: ${x}`));
      }
      if (slug === 'graph' && view.filter === 'tapestry protocol') {
        const real = w.RS7real[1];
        const at = textAt(cellOf(p, 'tapestry protocol') || { props: {}, children: [] }, plain(real));
        if (!at || show(bolds(at)) !== show(boldParts(real))) wrong.push(`${where}: tapestry protocol's cell reads the words file's own RS7 sentence, "${plain(real)}", graph in bold (criterion 2, check figure); ${at ? `bold holds ${show(bolds(at))}` : 'it does not stand'}`);
      }
      if (slug === 'graph' && !Object.keys(view).length) {
        const at = textAt(cellOf(p, 'concept graph for the concept of class threads') || { props: {}, children: [] }, w.RS2real);
        if (!at) wrong.push(`${where}: concept graph for the concept of class threads reads "${w.RS2real}", the words file's own RS2 sentence (criterion 2, check figure)`);
      }
    });
  }
  assert(wrong.length === 0, `MK3: ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''} over ${checked} cells (criterion 3: the table's mark and first reason are the word page's, word for word; ${ADR} Decision 3, "An answer": the entry is the answer reasonsOf reads, and Decision 5, cellCheck)`);
});

// ── MK4 and MK5: the filter by mark and the sort ─────────────────────────────────────────────────────────────────

test('MK4: once every mark is in, the choices read X103\'s four with counts over every element, thousands with a comma: graph "All 284", "Passes 5", "Fails 279", "Could not be checked 0"; memory fact "All 1,082"; dog 1, 1, 0, 0; club\'s row with no mark counts under All alone; "All" is pressed and equals the total, and a choice of 0 cannot be pressed', async () => {
  const w = W();
  const cases = [
    ['graph', [284, 5, 279, 0], fill(w.X72, { a: 1, b: 25, n: '284' })],
    ['memory', [1082, 1050, 32, 0], fill(w.X72, { a: 1, b: 25, n: '1,082' })],
    ['dog', [1, 1, 0, 0], null],
    ['club', [6, 1, 3, 1], null],
  ];
  for (const [slug, counts, total] of cases) {
    await withPage({ at: elementsAt(key(slug)) }, async (p) => {
      const c = C(p, slug);
      shown(p, c, `MK4 (${c.name})`);
      asked(p, `MK4 (${c.name})`);
      const got = choiceWords(p.env.tree);
      assert(show(got) === show(counted(counts)), `MK4 (${c.name}): the choices read ${show(counted(counts))} (criterion 4, X103; ${ADR} Decision 4, "The choices"; check figures: dog "All 1", "Passes 1", "Fails 0", "Could not be checked 0", graph "All 284", "Passes 5", "Fails 279", "Could not be checked 0"); got ${show(got)}`);
      const bs = choiceButtons(p.env.tree);
      const wrong = [];
      bs.forEach((b, i) => {
        if (pressedOf(b) !== (i === 0)) wrong.push(`${show(got[i])} ${i === 0 ? 'is' : 'is not'} pressed`);
        if (isOff(b) !== (counts[i] === 0)) wrong.push(`${show(got[i])} ${counts[i] === 0 ? 'cannot be pressed: its count is 0' : 'can be pressed'}`);
      });
      if (total && totalOf(p.env.tree) !== total) wrong.push(`"All ${n(counts[0])}" equals the table's total, "${total}"; the total line reads ${show(totalOf(p.env.tree))}`);
      assert(wrong.length === 0, `MK4 (${c.name}): ${wrong.join('; ')} (criterion 4; the story, the Product Owner's call: a row with no mark counts under "All" alone)`);
    });
  }
});

test('MK5: "Fails 279" lists only the fails from page 1, writes choice=fails with replace, and its address opens the same rows, 279 over 12 pages; the filter box works within the choice; the marks sort reads "Sort", then "Fails first" (ascending), then "Passes first" (descending), named by AN3 with its state, writing sort=marks and dir; rows keep name order within a mark; a row with no mark comes last both ways', async () => {
  const w = W();
  const term = marksTerm('graph');
  await withPage({ at: elementsAt(key('graph'), 'page=3') }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK5 (page 3)', pageOf(sortedByName(c), 3).map((e) => e.name));
    asked(p, 'MK5');
    const b = choiceButtons(p.env.tree).find((x) => flat(vtext(x)) === fill(w.X103[2], { n: 279 }));
    assert(b, `MK5: the choice "${fill(w.X103[2], { n: 279 })}" stands once every mark is in (criterion 4, X103); the choices read ${show(choiceWords(p.env.tree))}`);
    await press(p, b, `"${fill(w.X103[2], { n: 279 })}"`);
    const last = lastWrite(p);
    const params = paramsOf(last);
    assert(last && params.get('choice') === 'fails' && !params.has('page') && last.options && last.options.replace === true, `MK5: the choice writes choice=fails into the address with replace, and the table returns to its first page (B4, B24; the plan's "The page"); got ${show(last)}`);
    const want1 = pageOf(fails(c), 1).map((e) => e.name);
    const line = fill(w.X74, { a: 1, b: 25, m: 279, n: 284 });
    assert(show(names(p.env.tree)) === show(want1) && totalOf(p.env.tree) === line, `MK5: the table lists only the fails, by name, from page 1, under "${line}" (criterion 4); got ${show(names(p.env.tree).slice(0, 3))}… under ${show(totalOf(p.env.tree))}`);
  });
  await withPage({ at: elementsAt(key('graph'), 'choice=fails&page=12') }, async (p) => {
    const c = C(p, 'graph');
    asked(p, 'MK5 (choice=fails&page=12)');
    const line = fill(w.X74, { a: 276, b: 279, m: 279, n: 284 });
    const want12 = pageOf(fails(c), 12).map((e) => e.name);
    const pressed = choiceButtons(p.env.tree).filter(pressedOf).map((x) => flat(vtext(x)));
    assert(show(names(p.env.tree)) === show(want12) && totalOf(p.env.tree) === line && show(pressed) === show([fill(w.X103[2], { n: 279 })]), `MK5: the address choice=fails&page=12 opens the last of 12 pages of fails, "${line}", with Fails pressed (criterion 4, check figure: "Fails 279" lists 279 rows over 12 pages; B24); got ${show(names(p.env.tree))} under ${show(totalOf(p.env.tree))}, pressed ${show(pressed)}`);
  });
  await withPage({ at: elementsAt(key('graph'), 'choice=fails') }, async (p) => {
    const c = C(p, 'graph');
    asked(p, 'MK5 (the filter box)');
    const box = inputLabelled(p.env.tree, w.X79[2]);
    assert(box, `MK5: the box "${w.X79[2]}" stands (X79)`);
    await type(p, box, 'team');
    assert(show(names(p.env.tree)) === show(['concept graph for the concept of teams']), `MK5: under Fails, the box keeps the fails whose name holds "team" alone, not bot team, which passes (criterion 4: "the box ... works within the choice"); got ${show(names(p.env.tree))}`);
    assert(show(choiceWords(p.env.tree)) === show(counted([284, 5, 279, 0])), `MK5: the counts cover every element whatever the box holds (criterion 4); got ${show(choiceWords(p.env.tree))}`);
    await press(p, choiceButtons(p.env.tree)[0], `"${fill(w.X103[0], { n: 284 })}"`);
    assert(show(names(p.env.tree)) === show(['bot team', 'concept graph for the concept of teams']), `MK5: under All, the box keeps both (criterion 4); got ${show(names(p.env.tree))}`);
    assert(c.elements.length === 284, 'MK5 (the fake)');
  });
  await withPage({ at: elementsAt(key('graph')) }, async (p) => {
    const c = C(p, 'graph');
    asked(p, 'MK5 (the sort)');
    let h = heading(p.env.tree, term);
    assert(h && h.button && orderWords(h.button) === null && nameOf(h.button) === fill(w.AN3[0], { column: term }) && h.sort === undefined && !isOff(h.button), `MK5: the marks column carries a sort button like every other column, with no words of an order until pressed, named "${fill(w.AN3[0], { column: term })}", usable once every mark is in (criterion 4); got ${h && h.button ? show([flat(vtext(h.button)), nameOf(h.button), h.sort, h.button.props['aria-disabled']]) : 'no marks column with a sort button'}`);
    await press(p, h.button, `the sort button of "${term}"`);
    h = heading(p.env.tree, term);
    let last = lastWrite(p);
    const asc = marksOrder(c, 'asc');
    assert(asc[0].name === 'concept graph for the concept of class threads' && show(asc.slice(-5).map((e) => e.name)) === show(['bot team', 'firmware', 'infinite harness', 'installed firmware', 'physics']), `MK5 (the fake): Fails first opens on concept graph for the concept of class threads and ends on the five passes; got ${show([asc[0].name, asc.slice(-5).map((e) => e.name)])}`);
    assert(h.button && orderWords(h.button) === w.X243[0] && h.sort === 'ascending' && nameOf(h.button) === fill(w.AN3[1], { column: term, state: w.X243[0] }), `MK5: its first press reads "${w.X243[0]}" (X243), aria-sort ascending, named "${fill(w.AN3[1], { column: term, state: w.X243[0] })}" (AN3; criterion 4); got ${h.button ? show([flat(vtext(h.button)), h.sort, nameOf(h.button)]) : 'no button'}`);
    assert(last && paramsOf(last).get('sort') === 'marks' && !paramsOf(last).has('dir') && last.options && last.options.replace === true, `MK5: the address carries the sort, sort=marks, with replace (B24; the plan's "The page"); got ${show(last)}`);
    assert(show(names(p.env.tree)) === show(pageOf(asc, 1).map((e) => e.name)), `MK5: Fails first orders the rows Fails, then Could not be checked, then Passes, name order within each, opening on concept graph for the concept of class threads (criterion 4, D56, check figure); got ${show(names(p.env.tree).slice(0, 3))}…`);
    await press(p, h.button, `the sort button of "${term}"`);
    h = heading(p.env.tree, term);
    last = lastWrite(p);
    const desc = marksOrder(c, 'desc');
    assert(h.button && orderWords(h.button) === w.X243[1] && h.sort === 'descending' && nameOf(h.button) === fill(w.AN3[1], { column: term, state: w.X243[1] }), `MK5: the next press reads "${w.X243[1]}" (X243), aria-sort descending (criterion 4); got ${h.button ? show([flat(vtext(h.button)), h.sort, nameOf(h.button)]) : 'no button'}`);
    assert(last && paramsOf(last).get('sort') === 'marks' && paramsOf(last).get('dir') === 'desc', `MK5: the address carries sort=marks&dir=desc; got ${show(last)}`);
    const top = names(p.env.tree);
    assert(show(top) === show(pageOf(desc, 1).map((e) => e.name)) && show(top.slice(0, 6)) === show(['bot team', 'firmware', 'infinite harness', 'installed firmware', 'physics', 'concept graph for the concept of class threads']), `MK5: Passes first opens on the five passes, then concept graph for the concept of class threads (criterion 4, check figure); got ${show(top.slice(0, 6))}`);
  });
  await withPage({ at: elementsAt(key('graph'), 'sort=marks&page=12') }, async (p) => {
    const c = C(p, 'graph');
    asked(p, 'MK5 (sort=marks&page=12)');
    const got = names(p.env.tree);
    assert(show(got) === show(pageOf(marksOrder(c, 'asc'), 12).map((e) => e.name)) && show(got.slice(-5)) === show(['bot team', 'firmware', 'infinite harness', 'installed firmware', 'physics']), `MK5: Fails first ends on bot team, firmware, infinite harness, installed firmware and physics (criterion 4, check figure); got ${show(got)}`);
  });
  await withPage({ at: elementsAt(key('club'), 'sort=marks') }, async (p) => {
    const c = C(p, 'club');
    asked(p, 'MK5 (club)');
    const ascClub = ['Kennel Club of India', 'Old Kennel', 'Westminster Kennel Club', 'Crufts', 'American Kennel Club', 'Gone Club'];
    const descClub = ['American Kennel Club', 'Crufts', 'Kennel Club of India', 'Old Kennel', 'Westminster Kennel Club', 'Gone Club'];
    assert(show(marksOrder(c, 'asc').map((e) => e.name)) === show(ascClub) && show(marksOrder(c, 'desc').map((e) => e.name)) === show(descClub), 'MK5 (the fake): club\'s orders');
    assert(show(names(p.env.tree)) === show(ascClub), `MK5: club Fails first: ${show(ascClub)}, Gone Club, whose mark did not arrive, last (criterion 4: "a row with no mark comes last either way", D56); got ${show(names(p.env.tree))}`);
    await press(p, heading(p.env.tree, marksTerm('club')).button, 'the marks sort');
    assert(show(names(p.env.tree)) === show(descClub), `MK5: club Passes first: ${show(descClub)}, Gone Club still last (D56); got ${show(names(p.env.tree))}`);
  });
});

// ── MK6 and MK7: while the marks arrive ──────────────────────────────────────────────────────────────────────────

test('MK6: while the marks arrive, each cell with no mark reads "Checking…" as plain text, never "Could not be checked"; the status region reads X111 for the rows on screen that wait; the choices read "All 284" and the three marks with no count, then "Checked {m} of {n}"; the mark choices and the marks sort carry aria-disabled, described by the one explorer-sr-only element reading X105, which shows nothing on screen, and pressing them changes nothing; the other columns sort and page as before', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('graph')), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'graph');
    const byNameList = sortedByName(c);
    shown(p, c, 'MK6');
    asked(p, 'MK6');
    let wrong = bodyRows(p.env.tree).flatMap((r) => checkingWrong(markCell(r)).map((x) => `${r.name}: ${x}`));
    assert(wrong.length === 0, `MK6: ${wrong.slice(0, 3).join('; ')} (criterion 5: each cell with no mark yet reads "${w.X104[0]}" (X104), plain text and no pill, never "${w.marks[2]}"; ${ADR} Decision 4)`);
    assert(tableStatus(p.env.tree) === fill(w.X111, { n: 25 }), `MK6: the table card's status region reads "${fill(w.X111, { n: 25 })}" (X111, {n} the rows on screen whose marks have not arrived; criterion 5; ${ADR} Decision 4, "The caption over the table"); it reads ${show(tableStatus(p.env.tree))}`);
    const want0 = [fill(w.X103[0], { n: 284 }), bare(1), bare(2), bare(3)];
    assert(show(choiceWords(p.env.tree)) === show(want0), `MK6: the choices read ${show(want0)}: "All {n}", and the three marks with no count (criterion 5); got ${show(choiceWords(p.env.tree))}`);
    const cs = choiceButtons(p.env.tree);
    const sortButton = heading(p.env.tree, marksTerm('graph')) && heading(p.env.tree, marksTerm('graph')).button;
    wrong = [
      ...[1, 2, 3].flatMap((i) => offWrong(p.env.tree, cs[i], `"${bare(i)}"`)),
      ...offWrong(p.env.tree, sortButton, 'the marks sort button'),
      ...(cs[0] && !isOff(cs[0]) && pressedOf(cs[0]) ? [] : [`"${want0[0]}" stands pressed and usable`]),
    ];
    const ids = [cs[1], cs[2], cs[3], sortButton].filter(Boolean).map((b) => b.props['aria-describedby']);
    if (new Set(ids).size !== 1) wrong.push(`the four controls name one description; they name ${show(ids)}`);
    assert(wrong.length === 0, `MK6: ${wrong.join('; ')} (criterion 5: the three mark choices and the sort on the marks column cannot be used yet, each with X105 as its accessible description; settled at planning, Q2; ${ADR} Decision 4)`);
    const hidden = all(p.env.tree, (x) => isNode(x) && hasClass(x, 'explorer-sr-only') && flat(text(x)) === w.X105);
    const seen = flat(vtext(p.env.tree, (x) => hasClass(x, 'explorer-sr-only')));
    assert(hidden.length === 1 && !seen.includes(w.X105), `MK6: X105 stands in one element of the class explorer-sr-only and nowhere else, so nothing more shows on screen (Q2: "Screen readers only"); ${hidden.length} such element(s), and outside them X105 ${seen.includes(w.X105) ? 'shows' : 'does not show'}`);
    const checked = (m) => fill(w.X104[1], { m: n(m), n: n(284) });
    let line = textAt(p.env.tree, checked(0));
    const at = orderOf(p.env.tree);
    assert(line && cs.length && at.get(line) > at.get(cs[cs.length - 1]) && !cs.some((b) => contains(b, line)), `MK6: "${checked(0)}" (X104) follows the choice buttons (criterion 5; ${ADR} Decision 4, "The choices"); ${line ? 'it stands before them or inside one' : 'it does not stand'}`);
    const writes = p.router.writes.length;
    for (const b of [cs[1], cs[2], cs[3], sortButton]) await pressIfAny(p, b);
    assert(p.router.writes.length === writes && show(names(p.env.tree)) === show(pageOf(byNameList, 1).map((e) => e.name)) && show(choiceButtons(p.env.tree).map(pressedOf)) === show([true, false, false, false]), `MK6: pressing a control that cannot be used yet changes nothing: no write, the same rows, All still pressed (the plan's "The page"); ${p.router.writes.length - writes} write(s)`);

    await release(p, held[0]);
    const arrived = new Set(held[0].keys);
    line = textAt(p.env.tree, checked(arrived.size));
    assert(line, `MK6: once the first request answers, the filter reads "${checked(arrived.size)}", {m} the elements whose mark has arrived (criterion 5); the page reads ${show(visibleAll(p.env.tree, (x) => /^Checked /.test(flat(vtext(x)))).map((x) => flat(vtext(x)))[0] || null)}`);
    const waitOn = (list) => list.filter((e) => !arrived.has(e.tapestryKey)).length;
    const statusFor = (list) => (waitOn(list) ? fill(w.X111, { n: waitOn(list) }) : '');
    const rowsNow = () => names(p.env.tree).map((nm) => c.elements.find((e) => e.name === nm));
    wrong = rowsNow().flatMap((e) => (arrived.has(e.tapestryKey) ? cellWrong(cellOf(p, e.name), want(c, e.name)) : checkingWrong(cellOf(p, e.name))).map((x) => `${e.name}: ${x}`));
    assert(wrong.length === 0 && tableStatus(p.env.tree) === statusFor(rowsNow()), `MK6: a row whose mark arrived shows it, the others still read "${w.X104[0]}", and the status region reads ${show(statusFor(rowsNow()))}, empty once the rows on screen have every mark (criterion 5; the story, the Product Owner's call on X111's {n}); ${wrong.slice(0, 3).join('; ') || `it reads ${show(tableStatus(p.env.tree))}`}`);

    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page2 = pageOf(byNameList, 2);
    assert(show(names(p.env.tree)) === show(page2.map((e) => e.name)) && totalOf(p.env.tree) === fill(w.X72, { a: 26, b: 50, n: 284 }) && tableStatus(p.env.tree) === statusFor(page2), `MK6: "${w.X71[1]}" pages as before while the marks arrive, and X111 counts the rows now on screen (criterion 5: "The other columns sort, filter and page as before"); got ${show(names(p.env.tree).slice(0, 2))}… under ${show(totalOf(p.env.tree))}, status ${show(tableStatus(p.env.tree))}`);
    await press(p, heading(p.env.tree, w.X102[0]).button, `the sort button of "${w.X102[0]}"`);
    const za = byNameList.slice().reverse();
    assert(show(names(p.env.tree)) === show(pageOf(za, 1).map((e) => e.name)) && paramsOf(lastWrite(p)).get('dir') === 'desc', `MK6: "${w.X102[0]}" sorts Z to A as before while the marks arrive (criterion 5); got ${show(names(p.env.tree).slice(0, 2))}…`);

    await releaseAll(p, held);
    const done = choiceButtons(p.env.tree);
    const sortNow = heading(p.env.tree, marksTerm('graph')).button;
    assert(show(choiceWords(p.env.tree)) === show(counted([284, 5, 279, 0])) && !visibleAll(p.env.tree, (x) => /^Checked \d/.test(flat(vtext(x)))).length && !isOff(done[1]) && !isOff(done[2]) && sortNow && !isOff(sortNow) && tableStatus(p.env.tree) === '', `MK6: once every element is checked the counts show, "Checked {m} of {n}" goes, the mark choices and the marks sort can be used, and the status region stands empty (criterion 5); got ${show(choiceWords(p.env.tree))}, status ${show(tableStatus(p.env.tree))}`);
  });
});

test('MK7: an address that carries choice=fails&sort=marks opened while the marks arrive shows the rows in name order under "Reading rows 1 to 25…" (X77), the Fails choice pressed, and keeps the address; once every element is checked, the 279 fails, Fails first', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('graph'), 'choice=fails&sort=marks'), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK7');
    asked(p, 'MK7');
    const x77 = fill(w.X77, { a: 1, b: 25 });
    const pressed = () => choiceButtons(p.env.tree).filter(pressedOf).map((b) => flat(vtext(b)));
    const kept = () => searchHere(p).get('choice') === 'fails' && searchHere(p).get('sort') === 'marks' && !p.router.writes.some((x) => new URLSearchParams(x.search).has('page'));
    assert(totalOf(p.env.tree) === x77 && show(pressed()) === show([bare(2)]) && kept(), `MK7: while the marks arrive, the rows stay in name order under "${x77}" (X77), the choice "${bare(2)}" shows pressed, and the address keeps choice=fails&sort=marks with no page written (criterion 5: "An address that already carries a mark choice or the marks sort shows it, and the table keeps the rows in name order under X77"; ${ADR} Decision 4); got ${show(totalOf(p.env.tree))}, pressed ${show(pressed())}, at ${p.router.here()}`);
    await release(p, held[0]);
    if (held.some((x) => !x.done)) {
      shown(p, c, 'MK7 (one request in)');
      assert(totalOf(p.env.tree) === x77 && kept(), `MK7: with some marks in and not all, the rows stay in name order under X77 (criterion 5: "until every element is checked"); got ${show(totalOf(p.env.tree))}`);
    }
    await releaseAll(p, held);
    const line = fill(w.X74, { a: 1, b: 25, m: 279, n: 284 });
    const got = names(p.env.tree);
    assert(show(got) === show(pageOf(marksOrder({ ...c, elements: fails(c) }, 'asc'), 1).map((e) => e.name)) && got[0] === 'concept graph for the concept of class threads' && totalOf(p.env.tree) === line && kept(), `MK7: once every element is checked, the 279 fails, Fails first, under "${line}" (criterion 5: "then shows the rows that choice and sort give"); got ${show(got.slice(0, 2))}… under ${show(totalOf(p.env.tree))} at ${p.router.here()}`);
  });
});

// ── MK8 and MK9: when the marks fail ─────────────────────────────────────────────────────────────────────────────

test('MK8: a request fails after another answered: the rows and the marks that arrived stay, every other cell reads "No mark" (X39) as plain text; the strip X36, X38 with the rows with no mark and every row, and "Try again" stands between the filter row and the table; with no mark arrived, X37; the mark choices cannot be used, the marks sort can; no new request starts; "Try again" asks for the keys with no mark alone, and then the strip goes', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('graph')), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK8');
    asked(p, 'MK8');
    await release(p, held[0]);
    assert(held.length >= 2, `MK8: 284 keys take more than one request of at most 100 (${ADR} Decision 3); ${held.length} request(s) went out`);
    const sent = held.length;
    await release(p, held[1], R500);
    for (const x of held.slice(2, sent)) await release(p, x);
    assert(held.length === sent, `MK8: after a failure no new request starts; those on their way still land (${ADR} Decision 3, "A failure"); ${held.length - sent} new request(s)`);
    const answered = new Set([...held[0].keys, ...held.slice(2, sent).flatMap((x) => x.keys)]);
    const missing = 284 - answered.size;
    const strips = stripsIn(p.env.tree);
    const x38 = fill(w.X38, { m: n(missing), n: n(284) });
    const s = strips[0];
    const sText = s ? flat(vtext(s)) : '';
    assert(strips.length === 1 && sText.includes(w.X36) && sText.includes(x38) && sText.indexOf(w.X36) < sText.indexOf(x38) && buttonNamed(s, w.X33), `MK8: one strip (role="alert", class explorer-strip) reads "${w.X36}" (X36), then "${x38}" (X38), with "${w.X33}" (criterion 6; ${ADR} Decision 4, "The strip"); got ${strips.length} strip(s)${s ? ` reading ${show(sText)}` : ''}`);
    const at = orderOf(p.env.tree);
    const tableEl = visibleAll(p.env.tree, (x) => x.type === 'table')[0];
    const cs = choiceButtons(p.env.tree);
    assert(tableEl && at.get(s) < at.get(tableEl) && cs.length && at.get(s) > at.get(cs[cs.length - 1]), `MK8: the strip stands between the filter row and the table (${ADR} Decision 4: "ExplorerTable's strip")`);
    const wrong = [];
    for (let pg = 1; pg <= 12; pg++) {
      if (pg > 1) await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
      for (const r of bodyRows(p.env.tree)) {
        const e = c.elements.find((x) => x.name === r.name);
        const wt = answered.has(e.tapestryKey) ? want(c, e.name) : { name: e.name, mark: null };
        wrong.push(...cellWrong(markCell(r), wt).map((x) => `page ${pg}, ${e.name}: ${x}`));
      }
    }
    assert(wrong.length === 0, `MK8: ${wrong.slice(0, 4).join('; ')}${wrong.length > 4 ? `; and ${wrong.length - 4} more` : ''} (criterion 6: "the rows stay, and each cell whose mark did not arrive reads No mark"; the marks that arrived stay, ${ADR} Decision 3)`);
    const now = choiceButtons(p.env.tree);
    const sortButton = heading(p.env.tree, marksTerm('graph')).button;
    const off = [1, 2, 3].flatMap((i) => offWrong(p.env.tree, now[i], `"${bare(i)}"`));
    assert(show(choiceWords(p.env.tree)) === show([fill(w.X103[0], { n: 284 }), bare(1), bare(2), bare(3)]) && off.length === 0, `MK8: after a failure the three mark choices show no count and cannot be used (criterion 6, X105); ${off.join('; ') || show(choiceWords(p.env.tree))}`);
    assert(sortButton && !isOff(sortButton), `MK8: after a failure the marks sort stays usable (criterion 6); it carries ${show(sortButton && [sortButton.props.disabled, sortButton.props['aria-disabled']])}`);
    const before = held.length;
    await press(p, buttonNamed(stripsIn(p.env.tree)[0], w.X33), `"${w.X33}"`);
    const again = held.slice(before);
    const askedAgain = again.flatMap((x) => x.keys);
    const noMark = keysOf(c.elements).filter((k) => !answered.has(k));
    assert(again.length > 0 && askedAgain.length === new Set(askedAgain).size && show([...askedAgain].sort()) === show([...noMark].sort()), `MK8: "${w.X33}" asks again for the ${missing} keys with no mark alone, each once (criterion 6: "which works the marks out again while the rows stay"; ${ADR} Decision 3); it asked ${askedAgain.length} key(s) in ${again.length} request(s)`);
    await releaseAll(p, held);
    assert(stripsIn(p.env.tree).length === 0 && show(choiceWords(p.env.tree)) === show(counted([284, 5, 279, 0])), `MK8: once they land, the strip goes and the counts show; ${stripsIn(p.env.tree).length} strip(s), choices ${show(choiceWords(p.env.tree))}`);
  });
  await withPage({ at: elementsAt(key('dog')), answers: { marks: [R500, null] } }, async (p) => {
    const c = C(p, 'dog');
    shown(p, c, 'MK8 (dog)');
    asked(p, 'MK8 (dog)');
    const s = stripsIn(p.env.tree)[0];
    const sText = s ? flat(vtext(s)) : '';
    assert(s && sText.includes(w.X36) && sText.includes(w.X37) && !sText.includes(fill(w.X38, { m: 1, n: 1 })) && buttonNamed(s, w.X33), `MK8 (dog): with no mark arrived the strip reads "${w.X36}", then "${w.X37}" (X37), with "${w.X33}" (criterion 6); got ${show(sText)}`);
    const wrong = rowsWrong(p, { ...c, entries: new Map() }, ['Rover'], {});
    assert(wrong.length === 0, `MK8 (dog): ${wrong.join('; ')} (criterion 6, X39)`);
    await press(p, buttonNamed(s, w.X33), `"${w.X33}"`);
    const rs = reads(p, 'marks');
    assert(rs.length === 2 && show(rs[1].query.getAll('nodes')) === show([key('rover')]), `MK8 (dog): "${w.X33}" asks for Rover's mark again; ${rs.length} request(s)`);
    const again = rowsWrong(p, c, ['Rover'], {});
    assert(again.length === 0 && stripsIn(p.env.tree).length === 0 && show(choiceWords(p.env.tree)) === show(counted([1, 1, 0, 0])), `MK8 (dog): then Rover reads "Passes", the strip goes and the counts show; ${again.join('; ') || show(choiceWords(p.env.tree))}`);
  });
  const held2 = [];
  await withPage({ at: elementsAt(key('memory')), answers: { marks: holdEach(held2) } }, async (p) => {
    const c = C(p, 'memory');
    shown(p, c, 'MK8 (memory fact)');
    asked(p, 'MK8 (memory fact)');
    const first = held2.length;
    await release(p, held2[0]);
    assert(held2.length === first + 1 || held2.length > first, `MK8 (memory fact): an answer lets the next request go (${ADR} Decision 3); ${held2.length} request(s) went out`);
    const sent = held2.length;
    await release(p, held2[1], R500);
    for (const x of held2.slice(2, sent)) await release(p, x);
    assert(held2.length === sent && stripsIn(p.env.tree).length === 1, `MK8 (memory fact): of 1,082 keys, after a failure no new request starts, and the strip stands (${ADR} Decision 3, "A failure"); ${held2.length - sent} new request(s), ${stripsIn(p.env.tree).length} strip(s)`);
  });
});

test('MK9: an address that carries choice=fails settles to "All" when the marks fail, written with replace', async () => {
  await withPage({ at: elementsAt(key('graph'), 'choice=fails'), answers: { marks: R500 } }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK9');
    asked(p, 'MK9');
    assert(stripsIn(p.env.tree).length === 1, `MK9: the marks failed, so the strip stands (criterion 6); ${stripsIn(p.env.tree).length} strip(s)`);
    const settled = p.router.writes.find((x) => !new URLSearchParams(x.search).has('choice') && x.options && x.options.replace === true);
    const pressed = choiceButtons(p.env.tree).filter(pressedOf).map((b) => flat(vtext(b)));
    assert(settled && !searchHere(p).has('choice') && show(pressed) === show([fill(W().X103[0], { n: 284 })]), `MK9: the view settles to "All" and the address follows, with replace (${ADR} Decision 4: "After a failure ... the view settles to all"); writes ${show(p.router.writes)}, at ${p.router.here()}, pressed ${show(pressed)}`);
  });
});

// ── MK10 and MK11: no JSON Schema, and two ───────────────────────────────────────────────────────────────────────

test('MK10: a concept with no JSON Schema shows X110 in CP3\'s place, two headings, no choice row and no strip, after one request; a mark choice and the marks sort in its address settle away with replace; an answer whose schemas is empty sends no further request', async () => {
  const w = W();
  await withPage({ at: elementsAt(key('note')) }, async (p) => {
    const c = C(p, 'note');
    shown(p, c, 'MK10');
    asked(p, 'MK10');
    const rs = reads(p, 'marks');
    assert(rs.length === 1 && show(rs[0].query.getAll('nodes')) === show(keysOf(sortedByName(c))), `MK10: one check-elements request for note's three keys (${ADR} Decision 3); got ${rs.length} request(s)`);
    const x110 = fill(w.X110, { concept: 'note' });
    const cap = captionOf(p.env.tree);
    assert(cap && flat(vtext(cap)) === plain(x110) && show(bolds(cap)) === show(['note']), `MK10: "${plain(x110)}" (X110), note in bold, stands in the table card's head in CP3's place (criterion 6, B33; ${ADR} Decision 4, "The caption"); got ${cap ? show(flat(vtext(cap))) : 'no explorer-table-head'}`);
    assert(!hasText(p.env.tree, plain(fill(w.CP3, { concept: 'note' }))), 'MK10: CP3 does not stand: it says each word has a check');
    const terms = headings(p.env.tree).map((x) => x.term);
    const cells = bodyRows(p.env.tree).map((r) => r.cells.length);
    assert(show(terms) === show(w.X102.slice(0, 2)) && cells.every((x) => x === 2), `MK10: no marks column: the headings read ${show(w.X102.slice(0, 2))} and each row two cells (criterion 6); got ${show(terms)}, ${show(cells)}`);
    assert(choiceButtons(p.env.tree).length === 0 && stripsIn(p.env.tree).length === 0, `MK10: no mark filter and no strip (criterion 6); ${choiceButtons(p.env.tree).length} choice(s), ${stripsIn(p.env.tree).length} strip(s)`);
  });
  await withPage({ at: elementsAt(key('note'), 'choice=fails&sort=marks') }, async (p) => {
    const c = C(p, 'note');
    shown(p, c, 'MK10 (choice=fails&sort=marks)');
    asked(p, 'MK10 (choice=fails&sort=marks)');
    const here = searchHere(p);
    const last = lastWrite(p);
    assert(!here.has('choice') && !here.has('sort') && last && last.options && last.options.replace === true, `MK10: for a concept with no JSON Schema the view settles to "all" and away from the marks sort, and the address follows with replace (${ADR} Decision 4); at ${p.router.here()}, last write ${show(last)}`);
  });
  const held = [];
  await withPage({ at: elementsAt(key('draft')), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'draft');
    shown(p, c, 'MK10 (draft)');
    asked(p, 'MK10 (draft)');
    const sent = held.length;
    await release(p, held[0]);
    assert(held.length === sent, `MK10 (draft): after an answer whose schemas is empty, no further request goes out (${ADR} Decision 3: "With none, the hook asks for nothing more"; the plan's "The requests"); ${held.length - sent} more went out`);
    await releaseAll(p, held);
    const keys = held.flatMap((x) => x.keys);
    assert(held.length === sent && keys.length < 350 && hasText(p.env.tree, plain(fill(w.X110, { concept: 'draft' }))), `MK10 (draft): of its 350 keys, ${keys.length} were asked in ${held.length} request(s), all sent before the first answer, and X110 stands`);
  });
});

test('MK11: pair has two JSON Schema nodes: Twin, passing A and failing B, reads "Fails" with B\'s first reason; Duo, failing both, reads A\'s; Solo, passing both, reads "Passes" (the worst mark, from the first row that carries it)', async () => {
  const w = W();
  await withPage({ at: elementsAt(key('pair')) }, async (p) => {
    const c = C(p, 'pair');
    shown(p, c, 'MK11');
    asked(p, 'MK11');
    const twin = want(c, 'Twin');
    const duo = want(c, 'Duo');
    assert(twin.check && twin.check.schema.name === 'JSON schema B for the concept of pairs' && partsText(twin.sentences[0]) === fill(w.RS2, { path: 'pair.size' }) && partsText(duo.sentences[0]) === fill(w.RS2, { path: 'pair.left' }), 'MK11 (the fake): Twin\'s cell check is B\'s fail, Duo\'s A\'s');
    const wrong = rowsWrong(p, c, ['Duo', 'Solo', 'Twin'], {});
    assert(wrong.length === 0, `MK11: ${wrong.join('; ')} (${ADR} Decision 6, chosen by the owner: "the worst mark, from the first row that carries it"; Decision 5, cellCheck)`);
  });
});

// ── MK12 to MK15: the requests ───────────────────────────────────────────────────────────────────────────────────

test('MK12: each check-elements request is a GET of concept, then one nodes value a key, then pov=everyone, with at most 100 keys; the first starts with the rows on screen; at most three are on their way at once; every row\'s key is asked once; after moving to a page none of whose keys is asked, the next request starts with that page\'s rows', async () => {
  const held = [];
  await withPage({ at: elementsAt(key('memory')), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'memory');
    const list = sortedByName(c);
    shown(p, c, 'MK12');
    asked(p, 'MK12');
    const screen = keysOf(pageOf(list, 1));
    assert(show(held[0].keys.slice(0, 25)) === show(screen), `MK12: the first request's keys start with the 25 rows on screen, in their order (${ADR} Decision 3, "Batches"); its first keys are ${show(held[0].keys.slice(0, 3))}`);
    assert(p.f.open <= 3 && p.f.open === held.filter((x) => !x.done).length, `MK12: at most three requests are on their way at once (${ADR} Decision 3); ${p.f.open} are`);
    const asked0 = new Set(held.flatMap((x) => x.keys));
    let target = null;
    for (let pg = 20; pg <= 44 && target === null; pg++) if (keysOf(pageOf(list, pg)).every((k) => !asked0.has(k))) target = pg;
    assert(target !== null, `MK12: a page from 20 on whose keys none is asked yet; ${asked0.size} keys are asked`);
    await enter(p, String(target));
    assert(show(names(p.env.tree)) === show(pageOf(list, target).map((e) => e.name)), `MK12: "Go to page" ${target} opens page ${target} while the marks arrive (criterion 5: the other columns page as before); got ${show(names(p.env.tree).slice(0, 2))}…`);
    const before = held.length;
    await release(p, held.find((x) => !x.done));
    const next = held[before];
    assert(next && show(next.keys.slice(0, 25)) === show(keysOf(pageOf(list, target))), `MK12: once a request lands, the next one starts with the rows now on screen, page ${target}'s (${ADR} Decision 3: "When the reader moves to another page ... the next request starts from the rows then shown"); ${next ? `its first keys are ${show(next.keys.slice(0, 3))}` : 'no request went out'}`);
    await releaseAll(p, held);
    const wrong = [];
    held.forEach((x, i) => {
      const entries = [...x.call.query.entries()];
      const u = new URL(x.call.url, `https://${HOST}`);
      if (u.pathname !== CHECK_PATH || x.call.method !== 'GET') wrong.push(`request ${i + 1} is ${x.call.method} ${u.pathname}`);
      const mid = entries.slice(1, -1);
      if (!entries.length || show(entries[0]) !== show(['concept', c.key]) || show(entries[entries.length - 1]) !== show(['pov', 'everyone']) || !mid.every(([k]) => k === 'nodes') || mid.length !== x.keys.length) wrong.push(`request ${i + 1}'s query reads ${show(entries.slice(0, 2).map(([k]) => k))}…${show(entries.slice(-1).map(([k]) => k))}`);
      if (x.keys.length < 1 || x.keys.length > 100) wrong.push(`request ${i + 1} asks ${x.keys.length} keys`);
    });
    const all1 = held.flatMap((x) => x.keys);
    if (all1.length !== new Set(all1).size) wrong.push(`${all1.length - new Set(all1).size} key(s) asked twice`);
    if (show([...new Set(all1)].sort()) !== show(keysOf(c.elements).sort())) wrong.push(`the requests ask ${new Set(all1).size} of 1,082 keys`);
    if (p.f.maxOpen > 3) wrong.push(`${p.f.maxOpen} requests were on their way at once`);
    assert(wrong.length === 0, `MK12: ${wrong.join('; ')} (the plan's "The requests": concept, then one nodes value for each key, then pov=everyone, at most 100 keys each, at most three open at once, no key asked twice; ${ADR} Decisions 2 and 3)`);
    assert(show(choiceWords(p.env.tree)) === show(counted([1082, 1050, 32, 0])), `MK12: once every request lands, the counts show; got ${show(choiceWords(p.env.tree))}`);
  });
});

test('MK13: dog, with one element, sends one check-elements request; a concept with no element sends none and shows X107 and X108 as before', async () => {
  const w = W();
  await withPage({ at: elementsAt(key('dog')) }, async (p) => {
    shown(p, C(p, 'dog'), 'MK13 (dog)');
    const rs = reads(p, 'marks');
    assert(rs.length === 1 && show(rs[0].query.getAll('nodes')) === show([key('rover')]), `MK13: dog sends one check-elements request, for Rover (${ADR} Decision 3), so the next check is not a page that sends none at all; got ${rs.length} request(s)`);
  });
  await withPage({ at: elementsAt(key('image')) }, async (p) => {
    assert(hasText(p.env.tree, w.X107) && hasText(p.env.tree, plain(fill(w.X108, { concept: 'image' }))), `MK13: image, with no element, reads "${w.X107}" and X108 (story 3)`);
    assert(reads(p, 'marks').length === 0, `MK13: a concept with no element sends no check-elements request (${ADR} Decision 3: "once the Elements read is in and the concept has elements"); got ${reads(p, 'marks').length}`);
  });
});

test('MK14: a 401 or a 403 on a check-elements request goes to the gate through onReadStatus', async () => {
  for (const [answer, status] of [[R401, 401], [R403, 403]]) {
    await withPage({ at: elementsAt(key('dog')), answers: { marks: answer } }, async (p) => {
      shown(p, C(p, 'dog'), `MK14 (${status})`);
      asked(p, `MK14 (${status})`);
      assert(p.status.includes(status), `MK14: a ${status} on check-elements goes to the gate: onReadStatus(${status}) (${ADR} Decision 3: "A 401 or a 403 goes to the gate, as every read does"); got ${show(p.status)}`);
    });
  }
});

test('MK15: leaving graph for dog while graph\'s marks are on their way: their late answer paints nothing on dog\'s table, whose own request then gives Rover its mark', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('graph')), answers: { marks: holdEach(held) } }, async (p) => {
    shown(p, C(p, 'graph'), 'MK15');
    asked(p, 'MK15');
    const late = held.filter((x) => x.call.query.get('concept') === key('graph'));
    p.router.go(elementsAt(key('dog')));
    await calm(p);
    const dog = C(p, 'dog');
    shown(p, dog, 'MK15 (dog)');
    const own = held.find((x) => x.call.query.get('concept') === key('dog'));
    assert(own, `MK15: dog's table asks for its own marks (${ADR} Decision 3); the requests name ${show(held.map((x) => x.call.query.get('concept')))}`);
    // An answer that would paint Rover "Fails" if it reached dog's table.
    const leak = (x) => ok({
      concept: key('graph'), pov: POV, schemas: [{ tapestryKey: key('dog-jsonSchema'), name: 'JSON schema for the concept of dogs' }],
      elements: [...new Set([key('rover'), ...x.keys])].map((k) => ({ node: k, element: true, built: true, builtAt: LATER, json: 'held', checks: [{ schema: { tapestryKey: key('dog-jsonSchema'), name: 'JSON schema for the concept of dogs' }, concept: refOf(dog), ...failsWith(requiredIn('dog', 'breed')) }] })),
    });
    for (const x of late) await release(p, x, leak(x));
    const wrong = checkingWrong(cellOf(p, 'Rover'));
    assert(wrong.length === 0 && textAt(p.env.tree, fill(w.X104[1], { m: 0, n: 1 })), `MK15: graph's late answers paint nothing on dog's table: Rover still reads "${w.X104[0]}" and the filter "${fill(w.X104[1], { m: 0, n: 1 })}" (${ADR} Decision 3, "Leaving": "A new concept ... drops every answer still on its way"); ${wrong.join('; ') || 'the filter reads otherwise'}`);
    await releaseAll(p, held);
    const done = rowsWrong(p, dog, ['Rover'], {});
    assert(done.length === 0, `MK15: dog's own answer then gives Rover "Passes"; ${done.join('; ')}`);
  });
});

// ── MK16: the files ──────────────────────────────────────────────────────────────────────────────────────────────

test('MK16: the page\'s new files exist, useMarks.js and MarkCell.jsx; ValidationNodes.jsx exports Reason beside Sentence; explorer.css defines .explorer-sr-only', () => {
  const missing = ['useMarks.js', 'MarkCell.jsx'].filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  const code = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const wrong = [];
  if (missing.length) wrong.push(`ui/src/pages/explorer/ holds no ${missing.join(' and ')} (${ADR} Implementation notes, Page; the plan's "The page")`);
  const vn = code('ValidationNodes.jsx');
  if (!/export\s+function\s+Reason\b/.test(vn) && !/export\s*{[^}]*\bReason\b[^}]*}/.test(vn)) wrong.push('ValidationNodes.jsx exports Reason, so a marks cell shows a reason as the word page does (Decision 4: "RS8 carries Show details, as on the word page"; Implementation notes: "export on Reason")');
  if (!/export\s+function\s+Sentence\b/.test(vn)) wrong.push('ValidationNodes.jsx still exports Sentence');
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8');
  if (!/\.explorer-sr-only\s*[,{]/.test(css)) wrong.push('explorer.css defines .explorer-sr-only, text kept for screen readers and not shown (the plan\'s "The page"; Q2)');
  assert(wrong.length === 0, `MK16: ${wrong.join('; ')}`);
});

// ── MK17 to MK21: review round 1's findings ──────────────────────────────────────────────────────────────────────

const ZERO_RULE = `ADR tapestry-explorer-read/0002 Decision 5: "A choice whose count turns out 0 opens "All" ... the page then writes the address it shows, with replace"; ${ADR} Amendment 3; review round 1, Blocking 1`;
const sortedEntries = (params) => [...params.entries()].sort((a, b) => byCodePoint(a[0], b[0]) || byCodePoint(a[1], b[1]));
/** The wrongs of a table that should show "All" after a mark choice whose count is 0 left it: All pressed, page 1 of
 *  `order`, and the address `left` (its parts in any order), written with replace and no choice. */
function settledWrong(p, c, counts, order, left) {
  const w = W();
  const wrong = [];
  const pressed = choiceButtons(p.env.tree).filter(pressedOf).map((b) => flat(vtext(b)));
  const all1 = fill(w.X103[0], { n: n(counts[0]) });
  if (show(pressed) !== show([all1])) wrong.push(`"${all1}" is pressed; pressed ${show(pressed)}`);
  const want1 = pageOf(order, 1).map((e) => e.name);
  const got = names(p.env.tree);
  if (show(got) !== show(want1)) wrong.push(`every row shows, ${show(want1.slice(0, 2))}… (${want1.length} on page 1); got ${got.length ? `${show(got.slice(0, 2))}…` : 'no row'} (${got.length})`);
  if (counts[0] > 25 && totalOf(p.env.tree) !== fill(w.X72, { a: 1, b: 25, n: n(counts[0]) })) wrong.push(`the total line reads "${fill(w.X72, { a: 1, b: 25, n: n(counts[0]) })}"; it reads ${show(totalOf(p.env.tree))}`);
  const here = searchHere(p);
  if (show(sortedEntries(here)) !== show(sortedEntries(new URLSearchParams(left)))) wrong.push(`the address reads ${show(left || '(no view part)')}: the choice leaves it and the rest stays; it reads ${show(here.toString())}`);
  const last = lastWrite(p);
  if (!(last && !paramsOf(last).has('choice') && last.options && last.options.replace === true)) wrong.push(`the page writes the address it shows, with replace; last write ${show(last)}`);
  return wrong;
}

test('MK17: once every mark is in, an address holding a mark choice whose count is 0 opens "All": graph at choice=unchecked&sort=marks&dir=desc, dog at choice=fails (its one word passes) and broken schema at choice=passes; "All" is pressed, every row shows, and the address is written again without the choice, with replace, the sort kept', async () => {
  const cases = [
    ['graph', 'choice=unchecked&sort=marks&dir=desc', [284, 5, 279, 0], (c) => marksOrder(c, 'desc'), 'sort=marks&dir=desc'],
    ['dog', 'choice=fails', [1, 1, 0, 0], sortedByName, ''],
    ['broken', 'choice=passes', [2, 0, 0, 2], sortedByName, ''],
  ];
  for (const [slug, search, counts, order, left] of cases) {
    await withPage({ at: elementsAt(key(slug), search) }, async (p) => {
      const c = C(p, slug);
      const where = `MK17 (${c.name} ?${search})`;
      asked(p, where);
      assert(show(choiceWords(p.env.tree)) === show(counted(counts)), `${where}: every mark is in, so the choices read ${show(counted(counts))}, the check this test makes before the rule (MK4); got ${show(choiceWords(p.env.tree))}`);
      const wrong = settledWrong(p, c, counts, order(c), left);
      assert(wrong.length === 0, `${where}: ${wrong.join('; ')} (${ZERO_RULE}; story criterion 4: "opening it again shows the same rows")`);
    });
  }
});

test('MK18: a mark choice held while the marks arrive whose count turns out 0 settles once every mark is in: graph opened at choice=unchecked keeps "Could not be checked" pressed, the rows by name under X77 and the choice in the address while the marks arrive, with some in and not all too; once every mark is in, "All 284" is pressed, the 284 rows show by name, and the address is written without the choice, with replace', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('graph'), 'choice=unchecked'), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK18');
    asked(p, 'MK18');
    const x77 = fill(w.X77, { a: 1, b: 25 });
    const waits = (where) => {
      const pressed = choiceButtons(p.env.tree).filter(pressedOf).map((b) => flat(vtext(b)));
      const dropped = p.router.writes.filter((x) => !new URLSearchParams(x.search).has('choice'));
      assert(totalOf(p.env.tree) === x77 && show(pressed) === show([bare(3)]) && searchHere(p).get('choice') === 'unchecked' && dropped.length === 0, `${where}: while the marks arrive their counts are not known, so the rule waits: the rows by name under "${x77}" (X77), "${bare(3)}" pressed, and the address keeps choice=unchecked with no write leaving it out (${ADR} Decision 4 and Amendment 3: "While the marks arrive ... the rule waits"); got ${show(totalOf(p.env.tree))}, pressed ${show(pressed)}, at ${p.router.here()}, ${dropped.length} write(s) without the choice`);
    };
    waits('MK18 (no mark in)');
    await release(p, held[0]);
    assert(held.some((x) => !x.done), `MK18: 284 keys take more than one request, so some marks are in and not all; ${held.length} request(s)`);
    shown(p, c, 'MK18 (some marks in)');
    waits('MK18 (some marks in)');
    await releaseAll(p, held);
    assert(show(choiceWords(p.env.tree)) === show(counted([284, 5, 279, 0])), `MK18: every mark is in, so the choices read ${show(counted([284, 5, 279, 0]))}, "Could not be checked 0" among them; got ${show(choiceWords(p.env.tree))}`);
    const wrong = settledWrong(p, c, [284, 5, 279, 0], sortedByName(c), '');
    assert(wrong.length === 0, `MK18: ${wrong.join('; ')} (${ZERO_RULE}: "a choice ... held while the marks arrived, whose count is then 0 opens All")`);
  });
});

test('MK19: the strip\'s first line, X36, has the failure title\'s look, as R3-FailurePart, R3-DarkFailurePart and R3-States draw it: one element of the strip carries explorer-failure-title and reads X36 alone, so X37 or X38 keeps the body text; the stylesheet gives the class the red text tone at semibold weight', async () => {
  const w = W();
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = css.match(/\.explorer\s+\.explorer-failure-title\s*\{([^}]*)\}/);
  assert(rule && /color:\s*var\(--tone-red-text\)/.test(rule[1]) && /font-weight:\s*var\(--font-weight-semibold\)/.test(rule[1]), `guard: explorer.css gives .explorer .explorer-failure-title the red text tone (--tone-red-text) at semibold weight, the look R3-FailurePart draws X36 in, so the class carries it; got ${show(rule && rule[1])}`);
  const cases = [
    ['dog', [R500, null], w.X37],
    ['graph', [null, R500, null], fill(w.X38, { m: n(100), n: n(284) })],
  ];
  for (const [slug, answers, second] of cases) {
    await withPage({ at: elementsAt(key(slug)), answers: { marks: answers } }, async (p) => {
      const c = C(p, slug);
      const where = `MK19 (${c.name})`;
      shown(p, c, where);
      asked(p, where);
      const s = stripsIn(p.env.tree)[0];
      const sText = s ? flat(vtext(s)) : '';
      assert(s && sText.includes(w.X36) && sText.includes(second), `${where}: the strip stands with "${w.X36}" (X36) and "${second}", the check this test makes before the look (MK8); got ${s ? show(sText) : 'no strip'}`);
      const titled = visibleAll(s, (x) => hasClass(x, 'explorer-failure-title')).map((x) => flat(vtext(x)));
      assert(titled.length === 1 && titled[0] === w.X36, `${where}: one element of the strip carries the class explorer-failure-title and reads "${w.X36}" (X36) alone, red and semibold as R3-FailurePart, R3-DarkFailurePart and R3-States draw it, with "${second}" outside it in the body text (review round 1, Non-blocking 1; design guide, the failure panel's title); ${titled.length} element(s) carry it${titled.length ? `, reading ${show(titled)}` : ''}`);
    });
  }
});

test('MK20: X105 stands in one element that carries the hidden attribute, so a screen reader moving line by line never reaches it, and every control that cannot be used names it by aria-describedby: the three mark choices and the marks sort while the marks arrive, the three mark choices after a failure', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('graph')), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'graph');
    shown(p, c, 'MK20');
    asked(p, 'MK20');
    const describedWrong = (where, controls) => {
      const out = [];
      const ids = controls.map(([what, b]) => [what, b ? b.props['aria-describedby'] : undefined]);
      if (ids.some(([, id]) => !id) || new Set(ids.map(([, id]) => id)).size !== 1) return [`the controls name one description by aria-describedby; they name ${show(ids)}`];
      const targets = all(p.env.tree, (x) => isNode(x) && x.props.id !== undefined && String(x.props.id) === String(ids[0][1]));
      if (targets.length !== 1) return [`one element carries the id ${show(ids[0][1])}; ${targets.length} do`];
      const t = targets[0];
      if (flat(text(t)) !== w.X105) out.push(`the description reads X105, "${w.X105}"; it reads ${show(flat(text(t)))}`);
      const h = t.props.hidden;
      if (!(h === true || h === '' || h === 'hidden')) out.push(`the element holding X105 carries the hidden attribute, out of the reading order, and aria-describedby still reads it (review round 1, Non-blocking 2; settled at planning, Q2: X105 is each unusable control's description and nothing more); its hidden is ${show(h)}, its classes ${show(t.props.className)}`);
      const x105s = all(p.env.tree, (x) => isNode(x) && flat(text(x)) === w.X105 && !(x.children || []).some((k) => isNode(k) && flat(text(k)) === w.X105));
      if (x105s.length !== 1) out.push(`X105 stands in that one element alone; it stands in ${x105s.length}`);
      return out.map((x) => `${where}: ${x}`);
    };
    const cs = choiceButtons(p.env.tree);
    const sortButton = heading(p.env.tree, marksTerm('graph')) && heading(p.env.tree, marksTerm('graph')).button;
    const wrong = describedWrong('while the marks arrive', [['"Passes"', cs[1]], ['"Fails"', cs[2]], ['"Could not be checked"', cs[3]], ['the marks sort', sortButton]]);
    await release(p, held[0]);
    await release(p, held[1], R500);
    await releaseAll(p, held);
    assert(stripsIn(p.env.tree).length === 1, `MK20: the second request failed, so the strip stands; ${stripsIn(p.env.tree).length} strip(s)`);
    const now = choiceButtons(p.env.tree);
    wrong.push(...describedWrong('after a failure', [['"Passes"', now[1]], ['"Fails"', now[2]], ['"Could not be checked"', now[3]]]));
    assert(wrong.length === 0, `MK20: ${wrong.join('; ')}`);
  });
});

test('MK21: "Try again" pressed while two requests are still on their way sends one request, so no more than three are ever on their way, and asks no key on its way again; an answer still on its way then lands and counts in "Checked {m} of {n}"; every key ends answered, each asked once and the failed request\'s keys twice', async () => {
  const w = W();
  const held = [];
  await withPage({ at: elementsAt(key('memory')), answers: { marks: holdEach(held) } }, async (p) => {
    const c = C(p, 'memory');
    shown(p, c, 'MK21');
    asked(p, 'MK21');
    assert(held.length === 3 && p.f.open === 3, `MK21: of 1,082 keys, three requests go out at once (${ADR} Decision 3), the start this test needs; ${held.length} went out, ${p.f.open} on their way`);
    const [r1, r2, r3] = held;
    await release(p, r1, R500);
    assert(held.length === 3 && stripsIn(p.env.tree).length === 1 && p.f.open === 2, `MK21: the first request fails while two are on their way: no request starts and the strip stands (${ADR} Decision 3, "A failure"); ${held.length - 3} new request(s), ${stripsIn(p.env.tree).length} strip(s), ${p.f.open} on their way`);
    await press(p, buttonNamed(stripsIn(p.env.tree)[0], w.X33), `"${w.X33}"`);
    const onWay = new Set([...r2.keys, ...r3.keys]);
    const fresh = held.slice(3);
    const again = fresh.flatMap((x) => x.keys);
    const wrong = [];
    if (fresh.length !== 1 || p.f.open !== 3) wrong.push(`with two on their way, "${w.X33}" sends one request, so three are on their way and no more; it sent ${fresh.length}, ${p.f.open} on their way`);
    const twice = again.filter((k) => onWay.has(k));
    if (twice.length) wrong.push(`no key on its way is asked again; ${twice.length} of the new request's keys are on their way`);
    if (again.some((k) => !r1.keys.includes(k))) wrong.push(`the new request asks the failed request's keys, the first of those with no answer by the schedule; it asks ${again.filter((k) => !r1.keys.includes(k)).length} other key(s)`);
    if (stripsIn(p.env.tree).length) wrong.push('the strip goes while the marks are worked out again');
    assert(wrong.length === 0, `MK21 (just after "${w.X33}"): ${wrong.join('; ')} (${ADR} Decision 3: "Try again asks again for the keys with no answer, by the same schedule", at most three on their way; the story's Deviation "Try again resumes the same schedule"; review round 1, Non-blocking 7)`);
    await release(p, r2);
    const checked = fill(w.X104[1], { m: n(r2.keys.length), n: n(1082) });
    assert(textAt(p.env.tree, checked) && p.f.open <= 3, `MK21: the answer that was on its way when "${w.X33}" was pressed lands and counts: the filter reads "${checked}" (X104) (${ADR} Decision 3: "those on their way still land"); it reads ${show(visibleAll(p.env.tree, (x) => /^Checked \d/.test(flat(vtext(x)))).map((x) => flat(vtext(x)))[0] || null)}, ${p.f.open} on their way`);
    await releaseAll(p, held);
    const tally = new Map();
    for (const k of held.flatMap((x) => x.keys)) tally.set(k, (tally.get(k) || 0) + 1);
    const fails = new Set(r1.keys);
    const off = keysOf(c.elements).filter((k) => (tally.get(k) || 0) !== (fails.has(k) ? 2 : 1));
    const end = [];
    if (off.length) end.push(`each key is asked once, and each of the failed request's ${fails.size} keys twice; ${off.length} key(s) were not, as ${show(off.slice(0, 3).map((k) => [k, tally.get(k) || 0]))}`);
    if (p.f.maxOpen > 3) end.push(`${p.f.maxOpen} requests were on their way at once`);
    if (show(choiceWords(p.env.tree)) !== show(counted([1082, 1050, 32, 0])) || stripsIn(p.env.tree).length) end.push(`every key ends answered: the counts show and the strip is gone; choices ${show(choiceWords(p.env.tree))}, ${stripsIn(p.env.tree).length} strip(s)`);
    assert(end.length === 0, `MK21 (at the end): ${end.join('; ')} (${ADR} Decision 3; the plan's "The requests": "No key is asked twice unless Try again asks for it after a failure")`);
  });
});

// ── runner ──
// ── MK22: value nodes among the elements (story node-reduction-verdict #2) ───────────────────────────────────────

test('MK22 [node-reduction-verdict #2, AC10]: a value node among the elements shows its value as its name, in plain text that opens nothing: no link and no "Preview"; its key is never sent to check-elements, so the marks of the others still arrive; a concept with value nodes alone sends none of their keys and is not left "Checking…"', async () => {
  const w = W();
  const VERDICT_ADR = 'ADR node-reduction-verdict/0002 Decision 8';
  const rowsRead = (p) => bodyRows(p.env.tree).map((r) => [r.name, linksIn(r.cells[0]).length > 0, buttonsIn(r.node).some((b) => String(b.props['aria-label'] || '').includes(r.name))]).sort((a, b) => byCodePoint(a[0], b[0]));
  const plainRows = [['4 lb', false, false], ['Holland Lop', false, false]];
  await withPage({ at: elementsAt(key('tapestry-value')) }, async (p) => {
    const asks = reads(p, 'marks').map((c) => c.query.getAll('nodes'));
    assert(show(asks) === show([[key('burrow')]]), `MK22: one check-elements request, for burrow alone (${VERDICT_ADR}: "asks for marks only for keys that check-elements takes"); got ${show(asks)}`);
    assert(show(rowsRead(p)) === show([...plainRows, ['burrow', true, true]]), `MK22: [name, a link, a Preview] of each row (${VERDICT_ADR}: "its value stands as plain text and opens nothing"); want ${show([...plainRows, ['burrow', true, true]])}, got ${show(rowsRead(p))}`);
    assert(hasText(p.env.tree, plain(fill(w.X110, { concept: 'tapestry value' }))) && stripsIn(p.env.tree).length === 0, 'MK22: the answer arrived: X110, since the concept has no JSON Schema, and no failure strip');
  });
  await withPage({ at: elementsAt(key('only-values')) }, async (p) => {
    assert(show(rowsRead(p)) === show(plainRows), `MK22 (only values): the rows show, in plain text; got ${show(rowsRead(p))}`);
    const sent = reads(p, 'marks').flatMap((c) => c.query.getAll('nodes'));
    assert(!sent.includes('4 lb') && !sent.includes('Holland Lop') && stripsIn(p.env.tree).length === 0, `MK22 (only values): no value node's key is asked for, and no failure strip; asked ${show(sent)}`);
    assert(!hasText(p.env.tree, fill(w.X104[1], { m: '0', n: '0' })), 'MK22 (only values): no "Checked 0 of 0"');
    assert(!hasText(p.env.tree, 'Checking…'), 'MK22 (only values): nothing reads "Checking…", since nothing is being checked');
  });
  // An Atom has no name either, and its key is no value to show.
  await withPage({ at: elementsAt(key('atom')) }, async (p) => {
    const [row] = bodyRows(p.env.tree);
    assert(row && row.name === w.X84 && linksIn(row.cells[0]).length === 1, `MK22 (atom): an Atom reads "${w.X84}" and is a link to its page; got ${show(row && row.name)}`);
  });
});

test('MK23 [node-reduction-verdict #2, AC10]: a concept with value nodes alone still learns whether it has a JSON Schema, by one check-elements request for its own key: with none, X110 stands in CP3\'s place, which calls the elements words, over two headings with no choice row; with one, CP3 and the marks column stay; a request that fails shows the strip with X37, and "Try again" asks once more', async () => {
  const w = W();
  const STORY = 'story node-reduction-verdict #2, "After staging"';
  const asks = (p) => reads(p, 'marks').map((c) => [c.query.getAll('concept'), c.query.getAll('nodes'), c.query.getAll('pov')]);
  const own = (slug) => [[key(slug)], [key(slug)], ['everyone']];
  const names = (p) => bodyRows(p.env.tree).map((r) => r.name).sort(byCodePoint);
  const x110 = (p, slug, name, when) => {
    const cap = captionOf(p.env.tree);
    assert(cap && flat(vtext(cap)) === plain(fill(w.X110, { concept: name })) && show(bolds(cap)) === show([name]), `MK23 (${when}): "${plain(fill(w.X110, { concept: name }))}" (X110), ${name} in bold, stands in the table card's head, not CP3, which calls value nodes words (${STORY}); got ${cap ? show(flat(vtext(cap))) : 'no explorer-table-head'}`);
    const terms = headings(p.env.tree).map((x) => x.term);
    const cells = bodyRows(p.env.tree).map((r) => r.cells.length);
    assert(show(terms) === show(w.X102.slice(0, 2)) && show(cells) === show([2, 2]) && choiceButtons(p.env.tree).length === 0, `MK23 (${when}): two headings, two cells a row and no choice row, as for any concept with no JSON Schema; got ${show(terms)}, ${show(cells)}, ${choiceButtons(p.env.tree).length} choice(s)`);
    assert(show(names(p)) === show(['4 lb', 'Holland Lop']) && stripsIn(p.env.tree).length === 0, `MK23 (${when}): both value nodes stay, and no strip; got ${show(names(p))}, ${stripsIn(p.env.tree).length} strip(s)`);
  };

  await withPage({ at: elementsAt(key('only-values')) }, async (p) => {
    assert(show(asks(p)) === show([own('only-values')]), `MK23: one check-elements request, for the concept's own key, which check-elements takes and answers with the concept's JSON Schemas (${STORY}); got ${show(asks(p))}`);
    x110(p, 'only-values', 'only value', 'no JSON Schema');
  });

  // While the answer is on its way, nothing says a check is running: no value node is ever checked.
  const held = [];
  await withPage({ at: elementsAt(key('only-values')), answers: { marks: holdEach(held) } }, async (p) => {
    assert(held.length === 1 && show(names(p)) === show(['4 lb', 'Holland Lop']), `MK23 (on its way): the rows show and one request is out; got ${show(names(p))}, ${held.length} request(s)`);
    assert(!hasText(p.env.tree, 'Checking…') && !hasText(p.env.tree, fill(w.X104[1], { m: '0', n: '1' })), 'MK23 (on its way): neither "Checking…" nor "Checked 0 of 1" shows');
    await releaseAll(p, held);
    x110(p, 'only-values', 'only value', 'answered');
  });

  await withPage({ at: elementsAt(key('checked-values')) }, async (p) => {
    assert(show(asks(p)) === show([own('checked-values')]), `MK23 (a JSON Schema): one request, for the concept's own key; got ${show(asks(p))}`);
    const cap = captionOf(p.env.tree);
    assert(cap && flat(vtext(cap)) === plain(fill(w.CP3, { concept: 'checked value' })), `MK23 (a JSON Schema): X110 would be untrue, so CP3 stays; got ${cap ? show(flat(vtext(cap))) : 'no explorer-table-head'}`);
    const cells = bodyRows(p.env.tree).map((r) => r.cells[2] && flat(vtext(r.cells[2])));
    assert(show(cells) === show([w.X39, w.X39]), `MK23 (a JSON Schema): each value node reads "${w.X39}" (X39); got ${show(cells)}`);
  });

  await withPage({ at: elementsAt(key('only-values')), answers: { marks: [R500, null] } }, async (p) => {
    const [strip] = stripsIn(p.env.tree);
    assert(strip && flat(vtext(strip)).includes(w.X37) && show(names(p)) === show(['4 lb', 'Holland Lop']), `MK23 (failed): the rows stay under the strip, which reads "${w.X37}" (X37); got ${strip ? show(flat(vtext(strip))) : 'no strip'}, ${show(names(p))}`);
    await press(p, buttonNamed(strip, w.X33), `"${w.X33}"`);
    assert(show(asks(p)) === show([own('only-values'), own('only-values')]), `MK23 (failed): "Try again" asks for the concept's own key once more; got ${show(asks(p))}`);
    x110(p, 'only-values', 'only value', 'asked again');
  });

  // A mark choice in the address: no mark will come, so the rows don't wait for one.
  const late = [];
  await withPage({ at: elementsAt(key('only-values'), 'choice=fails&sort=marks'), answers: { marks: holdEach(late) } }, async (p) => {
    assert(late.length === 1 && show(names(p)) === show(['4 lb', 'Holland Lop']), `MK23 (choice=fails, on its way): both rows show while the request is out; got ${show(names(p))}, ${late.length} request(s)`);
    await releaseAll(p, late);
    x110(p, 'only-values', 'only value', 'choice=fails, answered');
    assert(!searchHere(p).has('choice') && !searchHere(p).has('sort'), `MK23 (choice=fails, answered): the address settles away from the mark choice and the marks sort; at ${p.router.here()}`);
  });

  for (const [answer, status] of [[R401, 401], [R403, 403]]) {
    await withPage({ at: elementsAt(key('only-values')), answers: { marks: answer } }, async (p) => {
      assert(p.status.includes(status) && reads(p, 'marks').length === 1, `MK23 (${status}): the refusal goes to the gate, as every read's does, and nothing is asked again; got ${show(p.status)}, ${reads(p, 'marks').length} request(s)`);
    });
  }
});


async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #7: the marks of a concept's Elements table${NL}`);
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
