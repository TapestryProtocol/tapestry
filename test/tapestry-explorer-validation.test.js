'use strict';
/**
 * tapestry-explorer-validation #1: the Nodes table's marks, rendered in Node from the outside. The fifth column, "Checked
 * against its validation nodes" (VN1), each word's cell (one mark over every check, its first reason, X106's toggle), the
 * marks of the page in view worked out on every visit with nothing to press, the button "Check every word" (VN2) with
 * "Checked {m} of {n}" while it runs, X103's four choices once every word is checked, the filter by mark and the marks
 * sort (X78, then X243) across every page, the stitched page under "All", the strips when the marks fail (X36 with X37,
 * or with VN3), an address that carries a mark choice or the marks sort, and the graph check-nodes and graph list-words
 * requests the page sends.
 *
 * Story: engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md
 * ADR:   engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md (Decisions 4, 6 and 7,
 *        Amendment 1)
 * Plan:  engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md (NV1 to NV21)
 *
 * Stack-free. The harness is the Nodes suite's (test/tapestry-explorer-nodes.test.js), copied as each page suite copies
 * story 3's: the suite loads ui/src/pages/explorer/explorerRoutes.jsx through test/helpers/jsxRender.js and mounts its
 * routes under one route '/explorer', with a stand-in for ExplorerPage that renders <Outlet context={{ onReadStatus }} />
 * and records each status handed to it; story 3's stand-in router; the design system's Button and Card; the window and
 * the tree readers. The readers of marks, cells, X106's toggle, choices, the strip and the batched requests are story 7's
 * (test/tapestry-explorer-marks.test.js). fetch answers five reads by kind from a fake graph (makeGraph), and a test can
 * hold, fail or refuse any of them:
 *   - 'nodes'     GET /api/tapestry/graph/list-nodes     a page by offset, filtered by label and name, sorted by name or
 *                                                        labels; words=false leaves every word out (ADR Decision 3)
 *   - 'labels'    GET /api/tapestry/graph/list-labels    each stored label with its count
 *   - 'concepts'  GET /api/tapestry/graph/list-concepts  no concept (the Concepts page is opened only for its tabs)
 *   - 'words'     GET /api/tapestry/graph/list-words     { pov, total, words: [{ tapestryKey }], cursor }, pages of up
 *                                                        to 200 by an opaque cursor, by tapestryKey (ADR Decision 1)
 *   - 'checks'    GET /api/tapestry/graph/check-nodes    { pov, entries }: one entry { node, word, row, built, builtAt,
 *                                                        json, checks } for each distinct asked key, in the order first
 *                                                        asked (ADR Decision 2)
 * Each check is in check-node's CHECK shape (src/operations/catalog/graph/_check.js), so src/lib/explorerWord.js's
 * reasonsOf builds real sentences from it. The fake counts the check-nodes requests on their way (f.open, f.maxOpen),
 * and a test holds each one (holdEach) to release it with the fake's answer, a 500, a 401 or a 403.
 *
 * The fake's figures copy the story's check figures: 29,708 nodes, 3,036 of them words (2,426 pass every check, 610 fail
 * one at least, none could not be checked), so 26,672 rows are not words. Its words by name open on
 * "Relative Histories" Formulation of Quantum Mechanics I: Introduction (passes, first by name among the passing words)
 * and "Stop asking me how to do it. You figure it out." (one check, no Tapestry JSON: RS4), both names with literal
 * double quotes; then Adopt CTCs (fails); core nodes graph for the concept of class threads (three checks, two failing:
 * RS2 for coreNodesGraph.slug, then RS2 for graph.graphType, in the card's order); Rover (two passing checks, dog and
 * word); then 3,031 fillers, "word 0001" to "word 3031", every fifth from the first failing, the forty from "word 2000"
 * headers that carry ConceptHeader and ListHeader. A word's key runs against its name order, so list-words' key order is
 * not the table's. list-nodes' name order is the fake's own: the opening page holds the five named words, a tag node, a
 * change entry, a person node, a placeholder and a node outside every concept, then fillers; every word stands on pages 1
 * to 122, and the rest are tag nodes, change entries and person nodes. Every expected string comes from
 * product-team/guides/tapestry-explorer-design-words.md, read at run time, except VN1, VN2 and VN3, which come from each
 * "…" before a *(new words)* mark in the story, read lazily so a parse failure names itself. A cell's mark and reasons
 * are worked out here over the entry the fake gave, as the plan's nodeCell does: the worst outcome, then every failing
 * check's reasonsOf, its lines by linesOf over each check's reasons (VL3 pins the module's).
 *
 *   NV1  the headings: X168's four, then VN1; the fifth has no sort button before the full check
 *   NV2  the cells of the first page: Rover "Passes" alone; "Stop asking…" "Fails" with RS4 and no X106; core nodes graph
 *        "Fails", RS2 for coreNodesGraph.slug, "and 1 more reason"; every other row's fifth cell empty
 *   NV3  the toggle: pressed, every reason with its line and "Show less"; pressed again, closed; an unchecked check (RS11)
 *        shows the mark, its reason and RL5; every first reason is reasonsOf's, word for word
 *   NV4  the first request: one check-nodes on open, GET, the page's word keys in row order, pov=everyone and nothing
 *        else; the rows show before it answers, each word's cell "Checking…" as plain text
 *   NV5  when the rows change: a label, page 2, back on page 1, the filter box, a sort and a page of no words; one
 *        request for the new rows' word keys with no entry, or none
 *   NV6  a new visit: leaving for the Concepts tab and coming back asks again; a changed word shows its new mark; the
 *        button shows with no choices
 *   NV7  the page request fails: the rows stay, "No mark" as plain text, the strip X36, X37, "Try again", which asks for
 *        the shown word keys again
 *   NV8  "Check every word": VN2 in the card's head; list-words 200 at a time by cursor with pov=everyone; check-nodes
 *        batches of at most 100, the shown keys first, each key once, at most three on their way
 *   NV9  while it runs: the button cannot be pressed and a press sends nothing; "Checked {m} of {n}" beside it; the table
 *        pages and sorts meanwhile, and a new page's marks are asked first
 *   NV10 the choices: "All 29,708", "Passes 2,426", "Fails 610", "Could not be checked 0", the last unusable; the marks
 *        sort reads "Sort" with AN3's name
 *   NV11 pressed again: the choices and the marks sort go while it runs; list-words again from its first page, every word
 *        checked again once; the choices and the marks sort come back, the counts following the new marks
 *   NV12 Fails: 610 rows from page 1, choice=fails with replace, under "1 to 25 of 610 that match, of 29,708" (X74, B4);
 *        no list-nodes read but one with limit=1, the view's labels and no filter; the filter box and a label within the
 *        choice (X73, {n} the table's total for the labels); a node that is not a word under "All" only
 *   NV13 the marks sort under "All": sort=marks, "Fails first" with AN3's name, opening on "Stop asking…", then "Adopt
 *        CTCs"; the tail read for page 1's counts; page 122 with 11 words, then 14 rows of words=false at offset 0;
 *        the last page of 8 rows that are not words
 *   NV14 the second press: dir=desc, "Passes first", opening on the "Relative Histories" word
 *   NV15 the marks sort within Fails keeps name order, both ways
 *   NV16 an address with choice=fails&sort=marks starts the full check on mount; meanwhile no choice row and no marks
 *        sort, name order under X77, the address kept; then the choice row with "Fails 610" pressed, and its 610 words
 *   NV17 the full check fails after some batches answered: the rows and marks stay, the strip X36, VN3, "Try again"; no
 *        choices and no marks sort; no request after the failure; "Try again" asks only for the keys with no entry
 *   NV18 an address with choice=fails&sort=marks settles to "All" with replace when the full check fails
 *   NV19 the large graph: the button stands beside the label buttons over X244; "All" with no count; "Fails 610" lists its
 *        words in a table, {n} of its total line the words; the marks sort under "All" lists the words alone
 *   NV20 a 401 or a 403 on check-nodes or list-words goes to the gate through onReadStatus
 *   NV21 the files: useNodeMarks.js and explorerNodeMarks.js exist; MarkCell.jsx takes a cell prop
 * Review round 1 (2026-12-20) added NV22 to NV31, one for each finding the owner asked fixed:
 *   NV22 Blocking 1: once every word is checked, an address holding a mark choice whose count is 0 opens "All", written
 *        with replace, the sort kept (?choice=unchecked, and ?choice=unchecked&sort=marks&dir=desc)
 *   NV23 Blocking 1: a mark choice held through a second "Check every word" whose count turns out 0 does the same
 *   NV24 Non-blocking 1: "All" counts every node with labels pressed too, from a count read with no labels; the total
 *        line keeps point 6 ("8 of 41 nodes · …"); on a large graph "All" shows no count, a label pressed or not
 *   NV25 Non-blocking 2: a full check that ends with no mark in (list-words failing first, or every request failing)
 *        reads X37 under X36, not VN3
 *   NV26 Non-blocking 3: an answered word entry with no check has an empty cell
 *   NV27 Non-blocking 4: after a failed full check, a word whose mark is on its way reads "Checking…"
 *   NV28 Non-blocking 5: while checking, "Check every word" carries aria-disabled="true", not disabled; a press does nothing
 *   NV29 Non-blocking 6: an earlier run's request that fails after a new "Check every word" does not fail the new run
 *   NV30 Non-blocking 6: a failed page request that frees a place sends the page in view's waiting keys at once
 *   NV31 Non-blocking 7: a failed count read (with the labels, or with none) shows X35 with "Try again", which reads again
 * Review round 2 (2026-12-20) added NV32 to NV35, one for each finding the owner asked fixed with a test:
 *   NV32 R2-B1: after the full check fails, the page in view's request, which waited for a place, goes out with nothing
 *        pressed; its cells read "Checking…" until it lands, then their marks, or "No mark" when it fails; no request of
 *        the full job follows
 *   NV33 R2-N1: the page strip goes on a page with no word (page 122's request fails, then page 123)
 *   NV34 R2-N1: the page strip goes once every mark is in (the full check fails, a page request fails, then the full
 *        strip's "Try again" runs to the end)
 *   NV35 R2-N2: lifting the last label under a mark choice reads no count again; "All" keeps its count in every tree the
 *        page builds, and the total line goes straight to "of 29,708" (p.onCommit sees each tree)
 * Review round 3 (2026-12-20) added NV36, for the one finding the owner asked fixed with a test:
 *   NV36 R3-N1: while the count read behind "All" runs, a skeleton bar stands in its count's place (the design guide's
 *        Choice button, line 805); once it lands, the count; when it fails, "All" alone under X35. Two paths: pressing
 *        ConceptHeader under "All" after the check, and the choices first appearing on a view opened with a label
 *
 * Rules from the ADR's Amendment 1 (settled at Test Design), and choices made where the plan leaves room:
 *   - NV12, NV16 and NV19 (Amendment 1, point 6): a mark view's total line follows B4, as the Elements table's MK5 does.
 *     {m} counts the mark's words that carry the labels and hold the filter; {n} is the list-nodes total for the view's
 *     labels with no filter ("All" when no label is pressed), or, where that is no number (a large graph), the word
 *     entries carrying the labels. To learn {n} the table may send one list-nodes read with limit=1, the view's labels
 *     and no filter. Review round 1 (Non-blocking 1, Decision 4) adds one more such read with no labels, for "All";
 *     under a mark choice those two count reads (one read when no label is pressed) are the only list-nodes reads
 *     allowed, each with no words and pov=everyone.
 *   - NV16 (Amendment 1, point 7): while a check started by an address runs, no choice row shows, nor the marks sort.
 *   - NV11 (Amendment 1, point 8): pressing "Check every word" again drops every entry, so the choices and the marks sort
 *     go until the new check ends.
 *   - NV13: the stitched page's tail read asks for the rows the words leave on the page, at least 1 (Amendment 1, point
 *     3): limit 1 on page 1, 14 on page 122, 25 on the last page.
 *   - NV19: on a large graph the button and, once every word is checked, the four choices stand over X244; the marks
 *     sort under "All" is reached through the address, since X244 draws no heading to press.
 *   - At Implementation, NV19 part 2 holds check-nodes, so its guard sees the held state (X244, no choice row, the
 *     address kept) before the check the address started finishes; the fake answers at once otherwise.
 *
 * EXPECTED NOW (pre-implementation): every test FAILS, each after it checks that the Nodes page shows the fake's rows as
 * tapestry-explorer-nodes #1 built it (NV19: X244 on the large graph). NV1 fails at its headings, which read X168's four
 * and no fifth (ADR Decision 4, "The column"). NV2 to NV7, NV16, NV18 and NV20 fail at the first check-nodes request
 * the page does not send (Decision 4, "The page in view"). NV8 to NV15, NV17 and NV19 fail at the button "Check every
 * word", which the table card does not hold (Decision 4, "The button"). NV21 fails at the missing files (Implementation
 * notes; Amendment 1). No test is a guard that passes now.
 *
 * EXPECTED NOW (review round 1, against 89dc01e86): NV1 to NV21 pass; NV22 to NV31 FAIL, each at the finding it pins:
 * NV22 and NV23 on "Could not be checked 0" or "Fails 0" left pressed over no row; NV24 on "All 41"; NV25 on VN3's
 * "0 of 0"; NV26 on "No mark"; NV27 on "No mark" for a mark on its way; NV28 on the disabled attribute; NV29 on the
 * strip an earlier run's failure brings back; NV30 on no request for page 4; NV31 on no strip for the failed count read.
 *
 * EXPECTED NOW (review round 2, against c5179d12c): NV1 to NV31 pass; NV32 to NV35 FAIL, each at the finding it pins:
 * NV32 on no request for page 2 after the three full requests fail (both its cases); NV33 and NV34 on the page strip
 * that stays, X36 with X37; NV35 on the count read with no labels sent again, "All" with no count and "… of 3,036" in the
 * trees between.
 *
 * EXPECTED NOW (review round 3, against 0fe1c81d3): NV1 to NV35 pass; NV36 FAILS at "All" with no bar while its count
 * read runs (its first path; the reviewer's probe R2 shows the second path the same).
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const NODES_LIB = path.join(ROOT, 'src/lib/explorerNodes.js');
const MARKS_LIB = path.join(ROOT, 'src/lib/explorerNodeMarks.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const STORY_MD = path.join(ROOT, 'engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md');
const PIECES = [
  ['ui/src/pages/explorer/NodesPage.jsx', path.join(EXPLORER, 'NodesPage.jsx')],
  ['ui/src/pages/explorer/NodesTable.jsx', path.join(EXPLORER, 'NodesTable.jsx')],
  ['ui/src/pages/explorer/GraphTabs.jsx', path.join(EXPLORER, 'GraphTabs.jsx')],
  ['src/lib/explorerNodes.js', NODES_LIB],
];
const ADR = 'ADR tapestry-explorer-validation/0001';
const STORY = 'story tapestry-explorer-validation #1';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const CHECKS_PATH = '/api/tapestry/graph/check-nodes';
const WORDS_PATH = '/api/tapestry/graph/list-words';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const PERSON = 'ab'.repeat(32);
const NODES = '/explorer/nodes';
const CONCEPTS = '/explorer/concepts';
const nodesAt = (search) => (search ? `${NODES}?${search}` : NODES);
const PAGE = 25;
/** The most nodes one list-nodes read works through (ADR tapestry-explorer-nodes/0001 Amendment 3). */
const BOUND = 50000;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The marks module and the words of story 5, as the word page reads them: a cell's reasons are built by these, over the
// entry the fake gave (criterion 1: the cell's first reason reads word for word as on the word page).
const EW = require(path.join(ROOT, 'src/lib/explorerWord.js'));
const { headingWords, orderWords } = require('./helpers/sortHeading');
const LW = require(path.join(ROOT, 'src/lib/explorerWords.js')).WORDS;

// ── the words file and the story's new words, read at run time ───────────────────────────────────────────────────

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
    AN3: words('AN3', 'Accessible name'),
    marks: words('W3', 'Words'),
    X33: x33[0], showDetails: x33[1],
    X35: words('X35')[0], X36: words('X36')[0], X37: words('X37')[0], X39: words('X39')[0],
    X70: words('X70'), X71: words('X71'), X72: words('X72')[0], X73: words('X73')[0], X74: words('X74')[0],
    X76: words('X76')[0], X77: words('X77')[0], X78: words('X78'), X79: words('X79'), X84: words('X84')[0],
    X103: words('X103'), X104: words('X104'), X106: words('X106'), X168: words('X168'), X169: words('X169'), X171: words('X171')[0],
    X172: words('X172'), X243: words('X243'), X244: words('X244'),
    RS2: rs('RS2'), RS3: rs('RS3'), RS4: rs('RS4'), RS11: rs('RS11'),
    RL1: rl('RL1'), RL4: rl('RL4'), RL5: rl('RL5'), RL6: rl('RL6'),
    // X73's {things} on the Nodes table (ADR tapestry-explorer-nodes/0001, FILLS.nodeThings).
    nodeThings: 'nodes',
  };
  return wCache;
}
/** The story's three strings marked *(new words)*, in order: the column heading, the button, the strip line (plan,
 *  "The words"). Read lazily, so a story that holds other than three names itself in the test that reads it. */
let vnCache = null;
function VN() {
  if (vnCache) return vnCache;
  const md = fs.readFileSync(STORY_MD, 'utf8');
  const got = [...md.matchAll(/"([^"]+)"\s*\*\(new words/g)].map((m) => m[1]);
  assert(got.length === 3, `the story marks three strings *(new words)*: the column heading, the button and the strip line (plan, "The words"); it marks ${got.length}: ${show(got)}`);
  vnCache = { VN1: got[0], VN2: got[1], VN3: got[2] };
  return vnCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const n = (x) => x.toLocaleString('en-US');
const pad = (i, w = 2) => String(i).padStart(w, '0');
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byLower = (a, b) => byCodePoint(a.toLowerCase(), b.toLowerCase()) || byCodePoint(a, b);
const partsText = (parts) => parts.map((x) => x.text).join('');
const esc = (t) => String(t).replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
/** The total line's labels tail (X171 after its {n}), as the Nodes suite builds it: none with no label pressed. */
function tailOf(labels) {
  const x = W().X171;
  const after = x.slice(x.indexOf('{n}') + 3);
  const [lead, or, end] = after.split('{label}');
  if (!labels.length) return '';
  if (labels.length === 1) return `${lead}${labels[0]}${end}`;
  return `${lead}${labels.slice(0, -1).join(', ')}${or}${labels[labels.length - 1]}${end}`;
}
/** A mark view's total line (B4; ADR Amendment 1, point 6): X73 at 25 matches or fewer, else X74; {m} the mark's words
 *  that carry the labels and hold the filter, {n} the table's total for the labels; then the labels tail. */
function markLine(page, m, total, labels = []) {
  const w = W();
  const base = m <= PAGE
    ? fill(w.X73, { m: n(m), n: n(total), things: w.nodeThings })
    : fill(w.X74, { a: n((page - 1) * PAGE + 1), b: n(Math.min(page * PAGE, m)), m: n(m), n: n(total) });
  return `${base}${tailOf(labels)}`;
}
/** A count read: list-nodes with limit=1, no filter, no words and pov=everyone. */
const countRead = (c) => c.query.get('limit') === '1' && !c.query.get('filter') && !c.query.has('words') && show(c.query.getAll('pov')) === show(['everyone']);
/** The list-nodes reads since `from` that a mark choice does not allow. Two count reads are allowed, one of each: one
 *  with the view's labels, which learns {n} (ADR Amendment 1, point 6), and one with no labels, which learns "All"
 *  (Decision 4: "all counts every node: the total of a list-nodes read with no labels"; review round 1, Non-blocking 1).
 *  With no label pressed the two are one read. Null when there are none. */
function markReadsWrong(p, from, labels) {
  const rs = reads(p, 'nodes').slice(from);
  const want = show(labels.slice().sort());
  const own = (c) => show(c.query.getAll('labels').slice().sort()) === want;
  const none = (c) => c.query.getAll('labels').length === 0;
  const bad = rs.filter((c) => !countRead(c) || !(own(c) || none(c)));
  if (bad.length) return `a list-nodes read other than a count read (limit=1, no filter, no words, pov=everyone) with the labels ${want} or with none: ${show(bad.map(queryList))}`;
  const ownN = rs.filter(own).length;
  const noneN = rs.filter((c) => none(c) && !own(c)).length;
  if (ownN > 1 || noneN > 1) return `${rs.length} count reads, where one with the view's labels learns {n} and one with no labels learns "All": ${show(rs.map(queryList))}`;
  return null;
}

/** FILTER_PAUSE from src/lib/explorerNodes.js (300), held to 2 s so the suite stays short. */
function filterPause() {
  try {
    delete require.cache[require.resolve(NODES_LIB)];
    const v = require(NODES_LIB).FILTER_PAUSE;
    return typeof v === 'number' && v > 0 ? Math.min(v, 2000) : 300;
  } catch { return 300; }
}

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const N_NODES = 29708;
const N_WORDS = 3036;
const N_PASS = 2426;
const N_FAIL = 610;
const N_OTHER = N_NODES - N_WORDS;
/** Staging's TapestryNode count, for the large graph (ADR tapestry-explorer-nodes/0001 Amendment 3). */
const LARGE_ALL = 3883481;
const RELATIVE = '"Relative Histories" Formulation of Quantum Mechanics I: Introduction';
const STOP = '"Stop asking me how to do it. You figure it out."';
const ADOPT = 'Adopt CTCs';
const CORE = 'core nodes graph for the concept of class threads';
const ROVER = 'Rover';
const fillerName = (i) => `word ${pad(i, 4)}`;
/** Fillers 1, 6, 11, … 3031 fail: 607 of 3,031, so 610 words fail with the three named ones. */
const fillerFails = (i) => (i - 1) % 5 === 0;
/** The forty fillers from "word 2000" are headers: they carry ConceptHeader and ListHeader, and sort first by labels. */
const isHeader = (i) => i >= 2000 && i <= 2039;
const key = (slug) => `tk-${slug}`;
/** A word's key from its place by name, r: the key order runs against the name order. */
const wordKeyOf = (r) => key(`w-${pad(N_WORDS - 1 - r, 4)}`);
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const BUILT_AT = '2026-12-10T08:00:00.000Z';

function concept(slug, name, plural, oKey) {
  return { tapestryKey: key(slug), name, key: oKey, schema: { tapestryKey: key(`${slug}-jsonSchema`), name: `JSON schema for the concept of ${plural}` } };
}
const C_WORD = concept('word', 'word', 'words', 'word');
const C_DOG = concept('dog', 'dog', 'dogs', 'dog');
const C_GRAPH = concept('graph', 'graph', 'graphs', 'graph');
const C_CORE = concept('core-nodes-graph', 'core nodes graph', 'core nodes graphs', 'coreNodesGraph');
const C_WRITTEN = concept('written-content', 'written content', 'written content', 'writtenContent');
const C_PRACTICE = concept('practice', 'practice', 'practices', 'practice');
const C_NOTE = concept('note', 'note', 'notes', 'note');
const C_HEADER = concept('concept-header', 'concept header', 'concept headers', 'conceptHeader');
const conceptRef = (c) => ({ tapestryKey: c.tapestryKey, name: c.name });

// A check's parts (check-node's CHECK, less schema, concept and olderWordSchema): outcome, cause, problem and findings.
const PASSES = { outcome: 'passes', cause: null, problem: null, findings: [] };
const NO_JSON = { outcome: 'fails', cause: 'no-json', problem: null, findings: [] };
const BAD_SCHEMA = { outcome: 'unchecked', cause: 'schema', problem: "the JSON schema doesn't compile: schema is invalid: data/type must be equal to one of the allowed values", findings: [] };
const failsWith = (...findings) => ({ outcome: 'fails', cause: null, problem: null, findings });
// Findings as check-node gives them: { keyword, path, schemaPath, params, words }.
const requiredIn = (section, name) => ({ keyword: 'required', path: section, schemaPath: `#/properties/${section}/required`, params: { missingProperty: name }, words: `\`${section}.${name}\` is required` });
const requiredTop = (name) => ({ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: name }, words: `\`${name}\` is required` });
/** One check in check-node's CHECK shape: the node against the JSON Schema node of `c`. */
const checkOf = (c, parts) => ({ schema: { ...c.schema }, concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key }, ...parts, olderWordSchema: false });

/** The word at place r by name: its name, its concepts in B11's order and its checks in the card's order. */
function wordSpec(r) {
  if (r === 0) return { name: RELATIVE, concepts: [C_WRITTEN, C_WORD], checks: [checkOf(C_WRITTEN, PASSES), checkOf(C_WORD, PASSES)] };
  if (r === 1) return { name: STOP, concepts: [C_WORD], checks: [checkOf(C_WORD, NO_JSON)], built: false, json: 'missing' };
  if (r === 2) return { name: ADOPT, concepts: [C_PRACTICE, C_WORD], checks: [checkOf(C_PRACTICE, failsWith(requiredTop('practice'))), checkOf(C_WORD, PASSES)] };
  if (r === 3) {
    return {
      name: CORE,
      concepts: [C_CORE, C_GRAPH, C_WORD],
      checks: [checkOf(C_CORE, failsWith(requiredIn('coreNodesGraph', 'slug'))), checkOf(C_GRAPH, failsWith(requiredIn('graph', 'graphType'))), checkOf(C_WORD, PASSES)],
    };
  }
  if (r === 4) return { name: ROVER, concepts: [C_DOG, C_WORD], checks: [checkOf(C_DOG, PASSES), checkOf(C_WORD, PASSES)] };
  const i = r - 4;
  const header = isHeader(i);
  const fails = fillerFails(i);
  const own = header ? C_HEADER : fails ? C_GRAPH : C_NOTE;
  const parts = !fails ? PASSES : failsWith(header ? requiredIn('conceptHeader', 'oNames') : requiredIn('graph', 'graphType'));
  return { name: fillerName(i), header, concepts: [own, C_WORD], checks: [checkOf(own, parts), checkOf(C_WORD, PASSES)] };
}
const WORD_LABELS = ['ListItem', 'NostrEvent', 'TapestryNode'];
const HEADER_LABELS = ['ConceptHeader', 'ListHeader', 'ListItem', 'NostrEvent', 'TapestryNode'];
/** A row of graph list-nodes for the word at place r: R.NODE, then labels, kind, workedOutName, concepts, description. */
function wordRow(r) {
  const s = wordSpec(r);
  return {
    address: `39999:${AUTHOR}:w-${r}`, author: AUTHOR, name: s.name, own: false, tapestryKey: wordKeyOf(r),
    labels: s.header ? HEADER_LABELS : WORD_LABELS, kind: 'word', workedOutName: null, concepts: s.concepts.map(conceptRef), description: null,
  };
}
function otherRow(slug, kind, worked, labels, name = null) {
  const evented = ['outside', 'placeholder'].includes(kind);
  return {
    address: evented ? `39999:${AUTHOR}:${slug}` : null, author: evented ? AUTHOR : null, name, own: false, tapestryKey: key(slug),
    labels, kind, workedOutName: worked, concepts: [], description: null,
  };
}
/** The rows of other kinds on the opening page (plan, "Other rows"). */
const firstOthers = () => [
  otherRow('rover-json', 'tag-node', 'json tag node of Rover', ['NostrEventTag', 'TapestryNode']),
  otherRow('change-1', 'change-entry', 'graph update-node · 8 Dec 2026, 20:14 UTC', ['GraphChange', 'TapestryNode']),
  otherRow('person-1', 'person-node', `person ${PERSON.slice(0, 8)}…`, ['NostrUser', 'TapestryNode']),
  otherRow('placeholder-1', 'placeholder', 'placeholder for rabbit breed', ['NostrEvent', 'TapestryNode']),
  otherRow('kennel-club', 'outside', null, ['ConceptHeader', 'ListHeader', 'NostrEvent', 'TapestryNode'], 'kennel club'),
];
function fillerOther(j) {
  const d = j % 10;
  const slug = `o-${pad(j, 5)}`;
  if (d <= 6) return otherRow(slug, 'tag-node', `tag node ${pad(j, 5)}`, ['NostrEventTag', 'TapestryNode']);
  if (d <= 8) return otherRow(slug, 'change-entry', `change entry ${pad(j, 5)}`, ['GraphChange', 'TapestryNode']);
  return otherRow(slug, 'person-node', `person node ${pad(j, 5)}`, ['NostrUser', 'TapestryNode']);
}
const TWELVE = ['TapestryNode', 'NostrEventTag', 'GraphChange', 'ListItem', 'NostrUser', 'NostrEvent', 'Property', 'Set', 'ListHeader', 'Superset', 'ConceptHeader', 'JSONSchema'];
/** Staging's stored counts on 2026-12-12 (ADR tapestry-explorer-nodes/0001 Amendment 3), for the large graph. */
const STAGING = { TapestryNode: LARGE_ALL, NostrEventTag: 3354, GraphChange: 17, ListItem: 491, NostrUser: 3138805, NostrEvent: 551, Property: 49, Set: 370405, ListHeader: 57, Superset: 54, ConceptHeader: 46, JSONSchema: 50 };
const markOfChecks = (checks) => (!checks || !checks.length ? null
  : checks.some((c) => c.outcome === 'fails') ? 'fails' : checks.some((c) => c.outcome === 'unchecked') ? 'unchecked' : 'passes');
/** list-nodes' name order for words (ADR Decision 6): the name lowercased, then as written, then tapestryKey. */
const byNameRule = (a, b) => byLower(a.name, b.name) || byCodePoint(a.tapestryKey, b.tapestryKey);

/** Every node of the fake, in list-nodes' name order, built once and never changed. */
let uCache = null;
function universe() {
  if (uCache) return uCache;
  const words = Array.from({ length: N_WORDS }, (_, r) => wordRow(r));
  const rows = [...words.slice(0, 5), ...firstOthers(), ...words.slice(5)];
  for (let j = 0; rows.length < N_NODES; j++) rows.push(fillerOther(j));
  const byKey = new Map(rows.map((row) => [row.tapestryKey, { row, r: null }]));
  words.forEach((row, r) => { byKey.get(row.tapestryKey).r = r; });
  const counts = Object.fromEntries(TWELVE.map((l) => [l, 0]));
  for (const row of rows) for (const l of row.labels) if (l in counts) counts[l] += 1;
  const marks = words.map((_, r) => markOfChecks(wordSpec(r).checks));
  const wrong = [];
  if (rows.length !== N_NODES || byKey.size !== N_NODES) wrong.push(`${rows.length} rows, ${byKey.size} keys`);
  if (rows.filter((x) => x.kind !== 'word').length !== N_OTHER) wrong.push('the rows of other kinds');
  if (marks.filter((m) => m === 'passes').length !== N_PASS || marks.filter((m) => m === 'fails').length !== N_FAIL) wrong.push(`the marks: ${show([marks.filter((m) => m === 'passes').length, marks.filter((m) => m === 'fails').length])}`);
  if (words.slice().sort(byNameRule).some((x, i) => x !== words[i])) wrong.push("the words' names do not run in their places' order by list-nodes' name rule");
  if (wrong.length) throw new Error(`the test's fake graph is wrong: ${wrong.join('; ')}`);
  uCache = { rows, words, byKey, counts, keysAsc: words.map((x) => x.tapestryKey).sort(byCodePoint), orders: new Map() };
  return uCache;
}
/** A graph for one page: the fixed nodes, and the checks a test sets for a key (over), which check-nodes then gives. */
function makeGraph(o = {}) {
  const G = { U: universe(), large: !!o.large, over: new Map() };
  G.entryOf = (k) => entryOf(G, k);
  return G;
}
/** check-nodes' entry for a key: a word's row and checks, else word false with the empty fields (ADR Decision 2). */
function entryOf(G, k) {
  const hit = G.U.byKey.get(k);
  if (!hit || hit.r === null) return { node: k, word: false, row: null, built: false, builtAt: null, json: null, checks: [] };
  const s = wordSpec(hit.r);
  const built = s.built !== false;
  return JSON.parse(JSON.stringify({ node: k, word: true, row: hit.row, built, builtAt: built ? BUILT_AT : null, json: s.json || 'held', checks: G.over.has(k) ? G.over.get(k) : s.checks }));
}
/** The fake's list-nodes order for a sort: name keeps the rows' order (desc reversed); labels by the labels other than
 *  TapestryNode joined, lowercased, then as written, ties in name order. */
function ordered(U, sort, dir) {
  const k = `${sort} ${dir}`;
  if (U.orders.has(k)) return U.orders.get(k);
  let list;
  if (sort === 'labels') {
    const at = new Map(U.rows.map((row, i) => [row, i]));
    const lk = new Map(U.rows.map((row) => { const t = row.labels.filter((l) => l !== 'TapestryNode').join(' '); return [row, [t.toLowerCase(), t]]; }));
    const sign = dir === 'desc' ? -1 : 1;
    list = U.rows.slice().sort((a, b) => sign * (byCodePoint(lk.get(a)[0], lk.get(b)[0]) || byCodePoint(lk.get(a)[1], lk.get(b)[1])) || at.get(a) - at.get(b));
  } else list = dir === 'desc' ? U.rows.slice().reverse() : U.rows;
  U.orders.set(k, list);
  return list;
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error, input) => ({ __status: status, body: { success: false, error, code, ...(input ? { input } : {}) } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

/** graph list-nodes: { pov, wordKey, total, matched, offset, nodes, bound, held, listed }, the offset past the end clamped
 *  to the last page; words=false leaves every word out; on the large graph, no label lists nothing. */
function nodesAnswer(G, q) {
  const labels = q.getAll('labels');
  const filter = (q.get('filter') || '').toLowerCase();
  const limit = Number(q.get('limit') || 50);
  let offset = Number(q.get('offset') || 0);
  const every = !labels.length || labels.includes('TapestryNode');
  if (G.large && every) return ok({ pov: POV, wordKey: C_WORD.tapestryKey, total: null, matched: null, offset: 0, nodes: [], bound: BOUND, held: LARGE_ALL, listed: false });
  let list = ordered(G.U, q.get('sort') || 'name', q.get('dir') || 'asc');
  if (q.get('words') === 'false') list = list.filter((row) => row.kind !== 'word');
  if (!every) list = list.filter((row) => row.labels.some((l) => labels.includes(l)));
  const total = list.length;
  const hits = filter ? list.filter((row) => String(row.name || row.workedOutName || '').toLowerCase().includes(filter)) : list;
  const matched = hits.length;
  if (matched === 0) offset = 0;
  else if (offset >= matched) offset = limit * Math.floor((matched - 1) / limit);
  return ok({ pov: POV, wordKey: C_WORD.tapestryKey, total, matched, offset, nodes: hits.slice(offset, offset + limit), bound: BOUND, held: G.large ? LARGE_ALL : G.U.rows.length, listed: true });
}
function labelsAnswer(G) {
  const counts = G.large ? STAGING : G.U.counts;
  const list = Object.entries(counts).filter(([, c]) => c > 0).map(([label, count]) => ({ label, count })).sort((a, b) => byLower(a.label, b.label));
  return ok({ pov: POV, labels: list, bound: BOUND, stored: G.large });
}
/** graph list-words: every word's key, by tapestryKey, up to 200 a page by an opaque cursor. */
function wordsAnswer(G, q) {
  const list = G.U.keysAsc;
  const c = q.get('cursor');
  if (c !== null && !/^w[0-9]+$/.test(c)) return refused(400, 'invalid-cursor', 'This read did not give that cursor.', 'cursor');
  const limit = Number(q.get('limit') || 200);
  if (!(limit >= 1 && limit <= 200)) return refused(400, 'invalid-input', 'limit runs from 1 to 200.', 'limit');
  const from = c ? Number(c.slice(1)) : 0;
  const next = from + limit;
  return ok({ pov: POV, total: list.length, words: list.slice(from, next).map((k) => ({ tapestryKey: k })), cursor: next < list.length ? `w${next}` : null });
}
/** graph check-nodes: one entry for each distinct asked key, in the order first asked. */
function checksAnswer(G, q) {
  const asked = q.getAll('nodes');
  if (!asked.length) return refused(400, 'missing-input', 'nodes is required.', 'nodes');
  if (asked.length > 100) return refused(400, 'invalid-input', 'nodes holds at most 100 keys.', 'nodes');
  return ok({ pov: POV, entries: [...new Set(asked)].map((k) => G.entryOf(k)) });
}
function defaultAnswer(G, call) {
  if (call.kind === 'nodes') return nodesAnswer(G, call.query);
  if (call.kind === 'labels') return labelsAnswer(G);
  if (call.kind === 'words') return wordsAnswer(G, call.query);
  if (call.kind === 'checks') return checksAnswer(G, call.query);
  if (call.kind === 'concepts') return ok({ pov: POV, kept: 0, leftOut: 0, counted: false, concepts: [], cursor: null });
  return R500;
}
function kindOf(op) {
  return { 'list-nodes': 'nodes', 'list-labels': 'labels', 'list-concepts': 'concepts', 'list-words': 'words', 'check-nodes': 'checks' }[op] || null;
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
/** An answer for every request that holds it, and keeps it in `held` as { call, keys, h, done }. */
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
    const kind = op && kindOf(op);
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length, at: Date.now(), done: false, answer: null, status: null };
    calls.push(call);
    if (kind === 'checks') { f.open += 1; f.maxOpen = Math.max(f.maxOpen, f.open); }
    try {
      let a = routes[kind] ? routes[kind](call) : null;
      if (a === null || a === undefined) a = defaultAnswer(G, call);
      if (a && a.__hold) a = await a.promise;
      if (a === null || a === undefined) a = defaultAnswer(G, call);
      const s = a && a.__status !== undefined ? a : { __status: 200, body: a };
      call.answer = s.body;
      call.status = s.__status;
      call.done = true;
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
      if (kind === 'checks') f.open -= 1;
    }
  };
  return f;
}

// ── the stand-in router (story 3's, test/tapestry-explorer-concept.test.js) ──────────────────────────────────────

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
    assert(!m.splat, `a relative address (${show(s)}) inside the splat route ${show(m.route.path)}: give an absolute one there`);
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
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: NODES, search: '', hash: '', href: `https://${HOST}${NODES}` },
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

// ── opening a page ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Explorer's routes at o.at. o.graph is the fake graph (makeGraph), o.large a large one; o.answers replaces a
 * read's answers by kind ('nodes', 'labels', 'concepts', 'words', 'checks'): an answer, a queue, a function of the
 * call, hold(), holdEach(held), or null for the fake's. A test may set p.onCommit(tree) to see every tree the page
 * builds, not only the one each calm leaves (review round 2, NV35); it is null unless a test sets it.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist, so there are no routes to open');
  const p = { status: [], router: makeRouter(o.at || NODES), handlerErrors: [], onCommit: null };
  p.G = o.graph || makeGraph({ large: !!o.large });
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(tree); if (p.onCommit) p.onCommit(tree); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), `explorerRoutes.jsx exports the Explorer's child routes, an array of route objects; got ${show(mod && Object.keys(mod))}`);
    p.routes = routes;
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); } };
    // The stand-in for ExplorerPage: the frame and the gate are story 1's, tested by its page suite.
    // The bar's second row holds the graph's tabs (ADR tapestry-explorer-finish/0007 Decision 1).
    const Tabs = p.env.load(path.join(EXPLORER, 'GraphTabs.jsx')).default;
    function ExplorerShell() { return h('div', null, h(Tabs), h(Outlet, { context })); }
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
  await sleep(2);
  await p.env.settle();
}
/** Calm the page until cond() holds, at most `rounds` times; returns cond(). */
async function until(p, cond, rounds = 60) {
  for (let i = 0; i < rounds && !cond(); i++) await calm(p);
  return cond();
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
/** Open the Nodes page at o.at (NODES by default), after checking its pieces exist and its route holds. */
async function onNodes(o, where, body) {
  const gone = PIECES.filter(([, abs]) => !fs.existsSync(abs)).map(([rel]) => rel);
  assert(gone.length === 0, `${where}: the Nodes page needs ${gone.join(', ')}, which tapestry-explorer-nodes #1 built`);
  await withPage({ ...o, at: o.at || NODES }, async (p) => {
    const got = p.router.location().pathname;
    assert(got === NODES, `${where}: ${NODES} opens the Nodes page and stays there, as tapestry-explorer-nodes #1 built it; the page went to ${got}`);
    await body(p);
  });
}

// ── reading the tree (story 3's readers, and story 7's for marks) ────────────────────────────────────────────────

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
const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const isRow = (x) => x.type === 'tr' || x.props.role === 'row';
const isPreviewCell = (x) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((x && x.props && x.props.className) || ''));
const isCell = (x) => !isPreviewCell(x) && (['td', 'th'].includes(x.type) || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(x.props.role));
const isDataCell = (x) => !isPreviewCell(x) && ((x.type === 'td' && !x.props.role) || x.props.role === 'cell' || x.props.role === 'gridcell');
const isHeadCell = (x) => !isPreviewCell(x) && (x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col'));
const isNav = (x) => x.type === 'nav' || x.props.role === 'navigation';
const isTable = (x) => x.type === 'table' || x.props.role === 'table';
const outsideButtons = (x) => flat(vtext(x, isButton));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => (scope ? buttonsIn(scope).find((b) => nameOf(b) === s) : undefined);
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s);
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const isMono = (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono');
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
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
/** Each element's place in document order. */
function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function go(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) go(c); })(tree);
  return at;
}
/** The deepest visible elements whose words, a button's left out, are exactly `s`: one for each place they stand. */
function blocks(scope, s) {
  if (!scope) return [];
  const hits = visibleAll(scope, (x) => !isButton(x) && flat(vtext(x, isButton)) === s);
  return hits.filter((x) => !hits.some((y) => y !== x && contains(x, y)));
}
const textAt = (scope, s) => blocks(scope, s)[0] || null;
function bodyRows(tree) {
  return visibleAll(tree, isRow).filter((r) => all(r, isDataCell).length > 0).map((r) => {
    const cells = all(r, isCell);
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
/** The whole graph's tabs: the nav whose links read X172's first two. */
function graphTabs(tree) {
  const two = W().X172.slice(0, 2);
  return visibleAll(tree, isNav).find((x) => linksIn(x).some((a) => two.includes(flat(vtext(a))))) || null;
}
/** The label buttons: the buttons with aria-pressed whose first mono part is a label. */
const labelButtons = (scope) => visibleAll(scope, (x) => isButton(x) && x.props['aria-pressed'] !== undefined && monoTexts(x).length > 0);
const labelButton = (scope, label) => labelButtons(scope).find((b) => monoTexts(b)[0] === label) || null;
const pressed = (b) => String(b.props['aria-pressed']) === 'true';
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const cardsIn = (scope) => all(scope, (x) => isNode(x) && x.props['data-ds'] === 'Card');
const tableCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-table-card')) || null;
const marksIn = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-mark')) : []);
const stripsIn = (tree) => visibleAll(tree, (x) => x.props.role === 'alert' && hasClass(x, 'explorer-strip'));
function totalOf(tree) {
  const t = visibleAll(tree, (x) => hasClass(x, 'explorer-total'));
  return t.length ? flat(vtext(t[0])) : null;
}
/** X103's four choices: the buttons with aria-pressed whose words are a choice's, with a count or with none. */
let choiceRes = null;
function choicePatterns() {
  if (!choiceRes) choiceRes = W().X103.map((t) => { const [a, b] = t.split('{n}'); return new RegExp(`^${esc(a.trim())}(?: [0-9][0-9,]*)?${esc((b || '').trim())}$`); });
  return choiceRes;
}
const choiceButtons = (tree) => visibleAll(tree, (x) => isButton(x) && x.props['aria-pressed'] !== undefined && choicePatterns().some((re) => re.test(flat(vtext(x)))));
const choiceWords = (tree) => choiceButtons(tree).map((b) => flat(vtext(b)));
const counted = (counts) => W().X103.map((t, i) => fill(t, { n: n(counts[i]) }));
/** A choice with no count: its words with "{n}" left out. */
const bare = (i) => flat(W().X103[i].replace('{n}', ''));
/** Whether the three mark choices show their counts: every word is checked. */
const countedChoices = (tree) => choiceButtons(tree).filter((b) => /[0-9]/.test(flat(vtext(b)))).length >= 3;
const names = (tree) => bodyRows(tree).map((r) => r.name);
const cellNamed = (p, name) => { const r = bodyRows(p.env.tree).find((x) => x.name === name); return r ? r.cells[4] || null : null; };

/** Press as a browser does: the handler with an event a link's default can be prevented on. */
async function press(p, node, what) {
  assert(node, `${what}: not on the page`);
  assert(typeof node.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await node.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
async function enter(p, value) {
  let box = inputLabelled(p.env.tree, W().X76);
  assert(box, `"${W().X76}" (X76) stands with its label`);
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
async function release(p, item, answer = null) {
  item.h.release(answer);
  item.done = true;
  await calm(p);
}
async function releaseAll(p, held, answer = null) {
  for (let k = 0; k < 150; k++) {
    const waiting = held.filter((x) => !x.done);
    if (!waiting.length) {
      await calm(p);
      if (!held.some((x) => !x.done)) return;
      continue;
    }
    for (const x of waiting) { x.h.release(answer); x.done = true; }
    await calm(p);
  }
  assert(false, 'the harness released 150 rounds of check-nodes requests and more kept coming');
}
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const lastRead = (p, kind) => { const r = reads(p, kind); return r[r.length - 1] || null; };
/** A request's query as [name, value] pairs, by name, each name's values in the order sent. */
const queryList = (c) => [...c.query.entries()].sort((a, b) => byCodePoint(a[0], b[0]));
/** The request requestOf(view) builds (ADR tapestry-explorer-nodes/0001): pov everyone, limit 25, the page's offset, sort
 *  and dir, the filter when there is one, and one labels value for each pressed label. */
function wantQuery({ page = 1, sort = 'name', dir = 'asc', filter = '', labels = [] } = {}) {
  const out = [['dir', dir]];
  if (filter) out.push(['filter', filter]);
  for (const l of labels) out.push(['labels', l]);
  out.push(['limit', String(PAGE)], ['offset', String((page - 1) * PAGE)], ['pov', 'everyone'], ['sort', sort]);
  return out;
}
const sameQuery = (c, want) => !!c && show(queryList(c)) === show(wantQuery(want));
const lastWrite = (p) => p.router.writes[p.router.writes.length - 1] || null;
const writtenParams = (write) => new URLSearchParams(write ? write.search : '');
const searchHere = (p) => new URLSearchParams(p.router.location().search);

// ── the fake's answers, as the page should show them ─────────────────────────────────────────────────────────────

/** A row's name as the Name cell shows it: its own, else its worked-out name, else X84. */
const shownOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name
  : typeof row.workedOutName === 'string' && row.workedOutName !== '' ? row.workedOutName : W().X84);
/** The list-nodes answer the fake gives a view (plan, requestOf). */
function serverPage(G, view = {}) {
  const q = new URLSearchParams(wantQuery(view));
  if (view.words === false) q.set('words', 'false');
  return nodesAnswer(G, q).body.data;
}
const wordKeysOf = (data) => data.nodes.filter((x) => x.kind === 'word').map((x) => x.tapestryKey);
const keyNamed = (G, name) => { const x = G.U.words.find((w) => w.name === name); assert(x, `the fake holds a word named ${show(name)}`); return x.tapestryKey; };
const markOfKey = (G, k) => { const hit = G.U.byKey.get(k); return !hit || hit.r === null ? null : markOfChecks(G.over.has(k) ? G.over.get(k) : wordSpec(hit.r).checks); };
const RANK = { fails: 0, unchecked: 1, passes: 2 };
/** The words by mark, Fails first (asc) or Passes first (desc), name order A to Z within a mark, a word with no mark last
 *  either way (D56; ADR Decision 6); with `choice`, the words of that mark alone, by name. */
function marksOrder(G, dir = 'asc', choice = null) {
  const sign = dir === 'desc' ? -1 : 1;
  return G.U.words.map((row, r) => ({ row, r, m: markOfKey(G, row.tapestryKey) }))
    .filter((x) => !choice || x.m === choice)
    .sort((a, b) => {
      if (a.m === null || b.m === null) return ((a.m === null) - (b.m === null)) || a.r - b.r;
      return sign * (RANK[a.m] - RANK[b.m]) || a.r - b.r;
    })
    .map((x) => x.row);
}
/** The plan's nodeCell, written out (VL3 pins the module's): the worst outcome over every check; for fails every failing
 *  check's reasonsOf in the entry's order, the lines by linesOf over each check's reasons, joined; for unchecked the
 *  first unchecked check's; for passes none. Null for no entry, word false or a word with no check. */
function cellOfEntry(entry) {
  if (!entry || entry.word !== true || !Array.isArray(entry.checks) || !entry.checks.length) return null;
  const failing = entry.checks.filter((c) => c.outcome === 'fails');
  if (failing.length) {
    const per = failing.map((c) => EW.reasonsOf(c, entry, LW));
    return { mark: 'fails', reasons: per.flat(), lines: per.flatMap((rs) => EW.linesOf(rs)) };
  }
  const un = entry.checks.find((c) => c.outcome === 'unchecked');
  if (un) { const rs = EW.reasonsOf(un, entry, LW); return { mark: 'unchecked', reasons: rs, lines: EW.linesOf(rs) }; }
  return { mark: 'passes', reasons: [], lines: [] };
}
/** What a word's fifth cell should read, from the entry the fake gives for its key. */
function cellWant(G, k) {
  const c = cellOfEntry(G.entryOf(k));
  if (!c) return { mark: null };
  return { ...c, sentences: c.reasons.map((r) => EW.sentenceOf(r, LW)) };
}

// ── reading the marks (story 7's readers) ────────────────────────────────────────────────────────────────────────

const MARK_OF = { passes: 0, fails: 1, unchecked: 2 };
/** One mark's wrongs: the classes, the svg hidden from assistive technology, the word, and no control. */
function markWrong(mark, outcome) {
  const w = W();
  const out = [];
  const word = w.marks[MARK_OF[outcome]];
  if (!hasClass(mark, `explorer-mark-${outcome}`)) out.push(`the mark carries explorer-mark-${outcome}; its classes read ${show(mark.props.className)}`);
  const svgs = all(mark, (x) => isNode(x) && x.type === 'svg');
  if (!svgs.length || !svgs.every(isHidden)) out.push(`the mark's shape is an svg with aria-hidden="true" (The three marks); got ${svgs.length} svg(s)`);
  if (flat(vtext(mark)) !== word) out.push(`the mark reads "${word}" (W3); got ${show(flat(vtext(mark)))}`);
  if (isButton(mark) || isLink(mark) || buttonsIn(mark).length || linksIn(mark).length) out.push('a mark is no control (The three marks)');
  return out;
}
/**
 * A fifth cell's wrongs against what it should read (cellWant): "No mark" as plain text; or the mark as Mark.jsx's pill,
 * and then for Passes nothing more; for Could not be checked its reason and its line; for Fails its first reason alone,
 * with X106 and no line while closed, and with o.open every reason in order, each with its line where the lines put it,
 * and "Show less". Each reason shown reads sentenceOf's words, its bold and its mono parts.
 */
function cellWrong(cell, wt, o = {}) {
  const w = W();
  const open = !!o.open;
  if (!cell) return [`the row has no fifth cell, the marks column (${STORY}, criterion 1; ${ADR} Decision 4, "The column")`];
  const out = [];
  const marks = marksIn(cell);
  const said = flat(vtext(cell));
  if (wt.mark === null) {
    if (marks.length) out.push(`a word whose mark did not arrive holds no mark pill; got ${marks.length}`);
    if (said !== w.X39) out.push(`it reads "${w.X39}" (X39) as plain text; it reads ${show(said)}`);
    return out;
  }
  if (marks.length !== 1) return [`one mark (an element with the class explorer-mark); got ${marks.length}, the cell reading ${show(said)}`];
  out.push(...markWrong(marks[0], wt.mark));
  if (wt.mark === 'passes') {
    const rest = flat(vtext(cell, (x) => hasClass(x, 'explorer-mark')));
    if (rest) out.push(`a Passes cell shows the mark alone (${STORY}, criterion 1); besides the mark it reads ${show(rest)}`);
    return out;
  }
  const texts = wt.sentences.map(partsText);
  const shownCount = open || wt.mark === 'unchecked' ? texts.length : 1;
  const at = orderOf(cell);
  const placed = [];
  texts.forEach((t, i) => {
    const bs = blocks(cell, t).filter((b) => !placed.includes(b));
    if (i >= shownCount) {
      placed.push(null);
      if (bs.length) out.push(`closed, the cell shows its first reason alone; "${t}" stands too`);
      return;
    }
    if (bs.length < 1) { placed.push(null); out.push(`the reason "${t}" stands; it does not`); return; }
    placed.push(bs[0]);
    const before = placed.slice(0, i).filter(Boolean).pop();
    if (before && at.get(bs[0]) < at.get(before)) out.push(`the reason "${t}" follows the reason before it, in the checks' order`);
    const wantBold = wt.sentences[i].filter((x) => x.bold).map((x) => x.text);
    const wantMono = wt.sentences[i].filter((x) => x.mono).map((x) => x.text);
    if (show(bolds(bs[0])) !== show(wantBold)) out.push(`in "${t}", ${wantBold.length ? `${show(wantBold)} stand in bold` : 'nothing stands in bold'}, as the word page shows it (sentenceOf); bold holds ${show(bolds(bs[0]))}`);
    if (show(monoTexts(bs[0])) !== show(wantMono)) out.push(`in "${t}", ${wantMono.length ? `${show(wantMono)} stand in mono` : 'nothing stands in mono'}, as the word page shows it (sentenceOf); mono holds ${show(monoTexts(bs[0]))}`);
  });
  const lineIds = open || wt.mark === 'unchecked' ? wt.lines : [];
  for (const id of ['RL1', 'RL4', 'RL5', 'RL6']) {
    const bs = blocks(cell, w[id]);
    const wantAt = lineIds.map((l, i) => (l === id ? i : -1)).filter((i) => i >= 0);
    if (bs.length !== wantAt.length) {
      out.push(wantAt.length
        ? `the line "${w[id]}" stands ${wantAt.length} time(s), under each reason it serves (${ADR} Decision 6: "The lines go through linesOf per check, then join"); got ${bs.length}`
        : `the cell holds no line "${w[id]}"${wt.mark === 'fails' && !open ? ' while closed, as the Elements table\'s cell (ADR tapestry-explorer-read/0007 Decision 4)' : ''}; got ${bs.length}`);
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
  if (show([...gotButtons].sort()) !== show([...wantButtons].sort())) out.push(`the cell's buttons are named ${show(wantButtons)} (X106, X70); got ${show(gotButtons)}`);
  if (wt.mark === 'fails' && more > 0) {
    const toggle = buttonNamed(cell, wantButtons[0]);
    if (toggle && String(toggle.props['aria-expanded']) !== String(open)) out.push(`"${wantButtons[0]}" carries aria-expanded="${open}"; got ${show(toggle.props['aria-expanded'])}`);
  }
  return out;
}
/** A word's cell whose mark has not arrived: "Checking…" (X104) as plain text, no pill. */
function checkingWrong(cell) {
  const w = W();
  if (!cell) return ['the row has no fifth cell, the marks column'];
  const out = [];
  if (marksIn(cell).length) out.push('no mark pill');
  if (flat(vtext(cell)) !== w.X104[0]) out.push(`it reads "${w.X104[0]}" (X104) as plain text, never "${w.marks[2]}"; it reads ${show(flat(vtext(cell)))}`);
  return out;
}
/** The fifth cell of a row that is not a word: empty, as its Concepts cell is (Q2). */
function emptyWrong(cell) {
  if (!cell) return ['the row has no fifth cell, the marks column'];
  const said = flat(vtext(cell));
  return said === '' && marksIn(cell).length === 0 ? [] : [`a node that is not a word has an empty fifth cell, as its "Concepts" cell is (${STORY}, criterion 1; Q2); it reads ${show(said)}`];
}
/** A check-nodes request's wrongs: GET to its route, its query nodes and pov=everyone alone, and its keys when given. */
function requestWrong(c, keys) {
  const out = [];
  const u = new URL(c.url, `https://${HOST}`);
  if (u.pathname !== CHECKS_PATH || c.method !== 'GET') out.push(`it is ${c.method} ${u.pathname}`);
  const namesIn = [...new Set([...c.query.keys()])].sort();
  if (show(namesIn) !== show(['nodes', 'pov'])) out.push(`its query holds nodes and pov alone; it holds ${show(namesIn)}`);
  if (show(c.query.getAll('pov')) !== show(['everyone'])) out.push(`it carries pov=everyone once; got ${show(c.query.getAll('pov'))}`);
  const got = c.query.getAll('nodes');
  if (keys && show(got) !== show(keys)) out.push(`its nodes are ${show(keys.slice(0, 3))}… (${keys.length}), the word rows on screen with no mark and none on its way, in row order; got ${show(got.slice(0, 3))}… (${got.length})`);
  return out;
}

// ── the steps every test takes first ─────────────────────────────────────────────────────────────────────────────

/** The Nodes table shows the fake's rows, as tapestry-explorer-nodes #1 built it: the check each test makes first. */
function rendered(p, where, data) {
  const got = names(p.env.tree);
  const exp = data.nodes.map(shownOf);
  assert(show(got) === show(exp), `${where}: the Nodes table shows the fake's rows, as tapestry-explorer-nodes #1 built it, the check this test makes before any mark; want ${show(exp.slice(0, 3))}… (${exp.length} rows), got ${show(got.slice(0, 3))}… (${got.length} rows)`);
}
/** The page asked graph check-nodes for marks. */
async function asked(p, where, why = 'once the rows are in, the page asks graph check-nodes for the marks of the words on screen, with nothing to press') {
  await until(p, () => reads(p, 'checks').length > 0, 20);
  assert(reads(p, 'checks').length > 0, `${where}: ${why} (${STORY}, criterion 2; ${ADR} Decision 4, "The page in view"; plan, "The page in view"); it sent no check-nodes request`);
}
/** Wait until no word on screen reads "Checking…". */
async function marksShown(p, rounds = 40) {
  await until(p, () => reads(p, 'checks').some((c) => c.done) && !bodyRows(p.env.tree).some((r) => r.cells[4] && flat(vtext(r.cells[4])) === W().X104[0]), rounds);
}
/** The button "Check every word" in the table card's head. */
function checkButton(p, where) {
  const vn2 = VN().VN2;
  const card = tableCard(p.env.tree);
  const b = buttonNamed(card, vn2);
  if (!b) {
    const tables = card ? visibleAll(card, isTable) : [];
    const head = card ? buttonsIn(card).filter((x) => !tables.some((t) => contains(t, x))).map(nameOf).filter((s) => !s.includes(' · ')) : [];
    assert(false, `${where}: the table card's head holds a button "${vn2}" (VN2; ${STORY}, criterion 3; ${ADR} Decision 4, "The button"; plan, "Check every word"); ${card ? `the buttons outside the table, the label buttons left out, read ${show(head)}` : 'there is no table card'}`);
  }
  return b;
}
/** Press "Check every word" and wait until every word is checked: the three mark choices show their counts. */
async function checkAll(p, where, rounds = 400) {
  const b = checkButton(p, where);
  await press(p, b, `"${VN().VN2}"`);
  await until(p, () => countedChoices(p.env.tree), rounds);
  assert(countedChoices(p.env.tree), `${where}: once every word is checked, X103's four choices stand in the table card's head with their counts (${STORY}, criterion 3; ${ADR} Decision 4, "The choices"); the choices read ${show(choiceWords(p.env.tree))}, after ${reads(p, 'words').length} list-words and ${reads(p, 'checks').length} check-nodes request(s)`);
}

// ── NV1 to NV3: the column and a word's cell ─────────────────────────────────────────────────────────────────────

test('NV1: the Nodes table\'s headings read X168\'s four, "Name", "Kind", "Labels" and "Concepts", then a fifth, "Checked against its validation nodes" (VN1), with a fifth cell in each row; before every word is checked the fifth carries no sort button and no aria-sort', async () => {
  const w = W();
  await onNodes({}, 'NV1', async (p) => {
    rendered(p, 'NV1', serverPage(p.G, {}));
    const vn1 = VN().VN1;
    const hs = headings(p.env.tree);
    const want = [...w.X168, vn1];
    assert(show(hs.map((x) => x.term)) === show(want), `NV1: the headings read ${show(want)}: X168's four, then VN1 (${STORY}, criterion 1; ${ADR} Decision 4, "The column": "A fifth column, after Concepts, headed VN1"); got ${show(hs.map((x) => x.term))}`);
    const fifth = hs[4];
    assert(buttonsIn(fifth.node).length === 0 && fifth.sort === undefined, `NV1: before every word is checked the fifth heading holds its words alone, with no sort button and no aria-sort (${STORY}, criterion 4: "Before every word is checked, the marks column has no sort button"; ${ADR} Decision 4: "Until state is in, the column is sortable: false"); got ${buttonsIn(fifth.node).length} button(s), aria-sort ${show(fifth.sort)}`);
    const cells = bodyRows(p.env.tree).map((r) => r.cells.length);
    assert(cells.length === PAGE && cells.every((c) => c === 5), `NV1: each of the 25 rows holds five cells, the fifth under VN1; got ${show(cells)}`);
  });
});

test('NV2: once the first page\'s marks arrive, Rover\'s fifth cell reads "Passes" alone; "Stop asking me how to do it. You figure it out." reads "Fails" with RS4\'s sentence and nothing more; core nodes graph for the concept of class threads reads "Fails" with "The field coreNodesGraph.slug is missing." and "and 1 more reason" (X106); every word\'s cell holds the mark over every check; the fifth cell of every row that is not a word holds no text', async () => {
  const w = W();
  const rs2 = (at) => fill(w.RS2, { path: at });
  await onNodes({}, 'NV2', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV2', first);
    await asked(p, 'NV2');
    await marksShown(p);
    const stop = cellWant(G, keyNamed(G, STOP));
    const core = cellWant(G, keyNamed(G, CORE));
    const rover = cellWant(G, keyNamed(G, ROVER));
    assert(stop.mark === 'fails' && show(stop.sentences.map(partsText)) === show([w.RS4])
      && core.mark === 'fails' && show(core.sentences.map(partsText)) === show([rs2('coreNodesGraph.slug'), rs2('graph.graphType')])
      && rover.mark === 'passes' && G.entryOf(keyNamed(G, ROVER)).checks.length === 2,
      `NV2 (the fake): its entries give the story's check figures; got ${show([stop.mark, stop.sentences && stop.sentences.map(partsText), core.mark, core.sentences && core.sentences.map(partsText), rover.mark])}`);
    const rows = bodyRows(p.env.tree);
    const wrong = [];
    first.nodes.forEach((x, i) => {
      const cell = rows[i] ? rows[i].cells[4] : null;
      if (x.kind === 'word') wrong.push(...cellWrong(cell, cellWant(G, x.tapestryKey)).map((m) => `${shownOf(x)}: ${m}`));
      else wrong.push(...emptyWrong(cell).map((m) => `${shownOf(x)} (${x.kind}): ${m}`));
    });
    assert(wrong.length === 0, `NV2: ${wrong.slice(0, 6).join('; ')}${wrong.length > 6 ? `; and ${wrong.length - 6} more` : ''} (${STORY}, criterion 1: a word's cell holds one mark, taken over every check, "Fails" with its first reason then X106, "Passes" alone; ${ADR} Decision 6, nodeCell)`);
    const roverCell = cellNamed(p, ROVER);
    assert(roverCell && flat(vtext(roverCell)) === w.marks[0], `NV2: Rover reads "${w.marks[0]}" alone: both its checks, against dog and against word, pass (${STORY}, criterion 1, check figure); it reads ${show(roverCell && flat(vtext(roverCell)))}`);
    const stopCell = cellNamed(p, STOP);
    assert(stopCell && blocks(stopCell, w.RS4).length === 1 && buttonsIn(stopCell).length === 0, `NV2: ${STOP} reads "${w.marks[1]}" with "${w.RS4}" (RS4) and nothing more, no "${w.X106[0]}" (${STORY}, criterion 1, check figure); it reads ${show(stopCell && flat(vtext(stopCell)))}`);
    const coreCell = cellNamed(p, CORE);
    assert(coreCell && blocks(coreCell, rs2('coreNodesGraph.slug')).length === 1 && buttonNamed(coreCell, w.X106[0]) && blocks(coreCell, rs2('graph.graphType')).length === 0, `NV2: ${CORE} reads "${w.marks[1]}" with "${rs2('coreNodesGraph.slug')}", then "${w.X106[0]}" (X106), and not yet "${rs2('graph.graphType')}" (${STORY}, criterion 1, check figure); it reads ${show(coreCell && flat(vtext(coreCell)))}`);
  });
});

test('NV3: pressed, "and 1 more reason" in core nodes graph\'s cell shows every reason of every failing check, "The field graph.graphType is missing." among them, each with its line, and the button reads "Show less" (X70); pressed again, the cell closes; an answer giving a word an unchecked check (RS11) shows the mark, the reason and its line; every first reason reads word for word as reasonsOf builds it for the word page', async () => {
  const w = W();
  const rs2 = (at) => fill(w.RS2, { path: at });
  await onNodes({}, 'NV3', async (p) => {
    const G = p.G;
    rendered(p, 'NV3', serverPage(G, {}));
    await asked(p, 'NV3');
    await marksShown(p);
    const wt = cellWant(G, keyNamed(G, CORE));
    assert(show(wt.lines) === show(['RL6', 'RL6']), `NV3 (the fake): each of core nodes graph's two failing checks gives RS2 with its line RL6, by linesOf over each check's reasons (${ADR} Decision 6); got ${show(wt.lines)}`);
    let wrong = cellWrong(cellNamed(p, CORE), wt);
    assert(wrong.length === 0, `NV3 (closed): ${wrong.join('; ')} (${STORY}, criterion 1)`);
    const writes = p.router.writes.length;
    await press(p, buttonNamed(cellNamed(p, CORE), w.X106[0]), `"${w.X106[0]}"`);
    wrong = cellWrong(cellNamed(p, CORE), wt, { open: true });
    assert(wrong.length === 0 && blocks(cellNamed(p, CORE), rs2('graph.graphType')).length === 1, `NV3 (pressed): ${wrong.join('; ') || `"${rs2('graph.graphType')}" does not stand once`} (${STORY}, criterion 1, check figure: pressed, the cell shows every reason of every failing check, each with its line as the word page shows them, adding "${rs2('graph.graphType')}", and the button reads "${w.X70[1]}" (X70))`);
    await press(p, buttonNamed(cellNamed(p, CORE), w.X70[1]), `"${w.X70[1]}"`);
    wrong = cellWrong(cellNamed(p, CORE), wt);
    assert(wrong.length === 0 && p.router.writes.length === writes, `NV3 (pressed again): the cell closes, and which cells are open stays out of the address; ${wrong.join('; ') || `${p.router.writes.length - writes} write(s)`}`);
    const off = [];
    for (const r of bodyRows(p.env.tree)) {
      const hit = G.U.words.find((x) => x.name === r.name);
      if (!hit) continue;
      const entry = G.entryOf(hit.tapestryKey);
      const chk = entry.checks.find((c) => c.outcome === 'fails') || entry.checks.find((c) => c.outcome === 'unchecked');
      if (!chk) continue;
      const firstReason = partsText(EW.sentenceOf(EW.reasonsOf(chk, entry, LW)[0], LW));
      if (blocks(r.cells[4], firstReason).length !== 1) off.push(`${r.name}: "${firstReason}"`);
    }
    assert(off.length === 0, `NV3: each first reason reads word for word as reasonsOf builds it over the entry, as the word page builds it (${STORY}, criterion 1: "built by story 5's rules so that it reads word for word as on the word page"; ${ADR} Decision 6); these do not stand: ${show(off.slice(0, 3))}`);
  });
  const G2 = makeGraph();
  const target = keyNamed(G2, fillerName(2));
  G2.over.set(target, [checkOf(C_NOTE, BAD_SCHEMA), checkOf(C_WORD, PASSES)]);
  await onNodes({ graph: G2 }, 'NV3 (unchecked)', async (p) => {
    rendered(p, 'NV3 (unchecked)', serverPage(G2, {}));
    await asked(p, 'NV3 (unchecked)');
    await marksShown(p);
    const wt = cellWant(G2, target);
    assert(wt.mark === 'unchecked' && show(wt.sentences.map(partsText)) === show([w.RS11]) && show(wt.lines) === show(['RL5']), `NV3 (the fake): ${fillerName(2)} gives RS11 and RL5; got ${show([wt.mark, wt.sentences && wt.sentences.map(partsText), wt.lines])}`);
    const cell = cellNamed(p, fillerName(2));
    const wrong = cellWrong(cell, wt);
    assert(wrong.length === 0 && blocks(cell, w.RS11).length === 1 && blocks(cell, w.RL5).length === 1, `NV3 (unchecked): ${wrong.join('; ') || 'RS11 or RL5 does not stand once'} (${STORY}, criterion 1: "A Could not be checked cell shows its reason and its line")`);
  });
});

// ── NV4 to NV7: the page in view ─────────────────────────────────────────────────────────────────────────────────

test('NV4: one check-nodes request goes out on open: a GET carrying one nodes value for each word row on screen, in row order, and pov=everyone, and nothing else; the rows show before it answers, each word\'s cell reading "Checking…" (X104) as plain text, never "Could not be checked", and every other row\'s cell empty', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: holdEach(held) } }, 'NV4', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV4', first);
    await asked(p, 'NV4');
    await calm(p);
    await calm(p);
    const rs = reads(p, 'checks');
    assert(rs.length === 1, `NV4: one check-nodes request goes out on open for the page in view (${ADR} Decision 4; Amendment 1, point 5: "The page in view asks once for at most 25 keys"); ${rs.length} went out`);
    const wrong = requestWrong(rs[0], wordKeysOf(first));
    assert(wrong.length === 0, `NV4: the request: ${wrong.join('; ')} (plan, "The page in view")`);
    rendered(p, 'NV4 (while it reads)', first);
    const rows = bodyRows(p.env.tree);
    const cells = [];
    first.nodes.forEach((x, i) => {
      const cell = rows[i] ? rows[i].cells[4] : null;
      cells.push(...(x.kind === 'word' ? checkingWrong(cell) : emptyWrong(cell)).map((m) => `${shownOf(x)}: ${m}`));
    });
    assert(cells.length === 0, `NV4: the rows do not wait for the marks: each word's cell reads "${w.X104[0]}" (X104) as plain text and no pill, never "${w.marks[2]}", and every other row's cell is empty (${STORY}, criterion 2); ${cells.slice(0, 4).join('; ')}`);
    await releaseAll(p, held);
    const after = bodyRows(p.env.tree);
    const done = first.nodes.flatMap((x, i) => (x.kind === 'word' ? cellWrong(after[i] && after[i].cells[4], cellWant(G, x.tapestryKey)).map((m) => `${shownOf(x)}: ${m}`) : []));
    assert(done.length === 0, `NV4: once it answers, each word's mark shows; ${done.slice(0, 3).join('; ')}`);
  });
});

test('NV5: each time the rows on screen change, one check-nodes request goes out for their word keys that have no entry: pressing a label, going to page 2, typing in the filter box (after the pause) and sorting; releasing the label, going back to page 1 and clearing the filter send nothing, and neither does a page of no words', async () => {
  const w = W();
  const pause = filterPause();
  await onNodes({}, 'NV5', async (p) => {
    const G = p.G;
    rendered(p, 'NV5', serverPage(G, {}));
    await asked(p, 'NV5');
    await marksShown(p);
    const askedKeys = () => new Set(reads(p, 'checks').flatMap((c) => c.query.getAll('nodes')));
    /** One step: the rows it shows, then the one request for their word keys with no entry, or none. */
    async function step(where, act, view) {
      const before = reads(p, 'checks').length;
      const had = askedKeys();
      await act();
      const data = serverPage(G, view);
      await until(p, () => show(names(p.env.tree)) === show(data.nodes.map(shownOf)), 40);
      rendered(p, where, data);
      const fresh = wordKeysOf(data).filter((k) => !had.has(k));
      await until(p, () => reads(p, 'checks').length > before, fresh.length ? 20 : 4);
      await calm(p);
      const sent = reads(p, 'checks').slice(before);
      if (!fresh.length) {
        assert(sent.length === 0, `${where}: every word now on screen has its mark, or none is a word, so no check-nodes request goes out (${ADR} Amendment 1, point 5: "A page with no such row sends no request"); ${sent.length} went out, of ${show(sent.map((c) => c.query.getAll('nodes').length))} key(s)`);
        return;
      }
      assert(sent.length === 1, `${where}: one check-nodes request goes out for the rows then shown (${STORY}, criterion 2: "Going to another page, pressing a label, typing in the filter box or sorting works out the marks of the rows then shown"; ${ADR} Decision 4); ${sent.length} went out`);
      const wrong = requestWrong(sent[0], fresh);
      assert(wrong.length === 0, `${where}: the request: ${wrong.join('; ')}`);
      await marksShown(p);
    }
    await step('NV5 (a label)', () => press(p, labelButton(p.env.tree, 'ListItem'), 'the label ListItem'), { labels: ['ListItem'] });
    await step('NV5 (the label released)', () => press(p, labelButton(p.env.tree, 'ListItem'), 'the label ListItem, again'), {});
    await step('NV5 (page 2)', () => press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`), { page: 2 });
    await step('NV5 (back on page 1)', () => press(p, buttonNamed(p.env.tree, w.X71[0]), `"${w.X71[0]}"`), {});
    await step('NV5 (the filter box)', async () => { await type(p, inputLabelled(p.env.tree, w.X79[1]), 'word 1'); await sleep(pause + 150); await calm(p); }, { filter: 'word 1' });
    await step('NV5 (the filter cleared)', async () => { await type(p, inputLabelled(p.env.tree, w.X79[1]), ''); await sleep(pause + 150); await calm(p); }, {});
    await step('NV5 (a sort)', () => press(p, heading(p.env.tree, w.X168[2]).button, `the sort button of "${w.X168[2]}"`), { sort: 'labels' });
    const none = serverPage(G, { sort: 'labels', page: 200 });
    assert(wordKeysOf(none).length === 0 && none.nodes.length === PAGE, 'NV5 (the fake): page 200 by labels holds no word');
    await step('NV5 (a page of no words)', () => enter(p, '200'), { sort: 'labels', page: 200 });
  });
});

test('NV6: leaving the Nodes tab for the Concepts tab and coming back asks again for the marks of the page in view; a word whose answer changed between the two visits shows its new mark; the button "Check every word" shows with no choices', async () => {
  const w = W();
  await onNodes({}, 'NV6', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV6', first);
    await asked(p, 'NV6');
    await marksShown(p);
    const rover = keyNamed(G, ROVER);
    let wrong = cellWrong(cellNamed(p, ROVER), cellWant(G, rover));
    assert(wrong.length === 0, `NV6: Rover reads "${w.marks[0]}" on the first visit; ${wrong.join('; ')}`);
    await checkAll(p, 'NV6');
    await press(p, linkNamed(graphTabs(p.env.tree), w.X172[0]), `the tab "${w.X172[0]}"`);
    assert(p.router.location().pathname === CONCEPTS, `NV6: the tab "${w.X172[0]}" opens ${CONCEPTS}; at ${p.router.here()}`);
    G.over.set(rover, [checkOf(C_DOG, failsWith(requiredIn('dog', 'breed'))), checkOf(C_WORD, PASSES)]);
    const before = reads(p, 'checks').length;
    await press(p, linkNamed(graphTabs(p.env.tree), w.X172[1]), `the tab "${w.X172[1]}"`);
    await until(p, () => show(names(p.env.tree)) === show(first.nodes.map(shownOf)), 40);
    rendered(p, 'NV6 (back)', first);
    await until(p, () => reads(p, 'checks').length > before, 20);
    const again = reads(p, 'checks').slice(before);
    const againWrong = again.length ? requestWrong(again[0], wordKeysOf(first)) : ['no check-nodes request went out'];
    assert(againWrong.length === 0, `NV6: coming back to the Nodes tab asks again for the marks of the page in view: leaving dropped every mark (${STORY}, criterion 3: "Leaving the Nodes tab drops every mark"; D57; ${ADR} Decision 4: the hook drops its Map when the Nodes table unmounts); ${againWrong.join('; ')}`);
    await marksShown(p);
    const wt = cellWant(G, rover);
    wrong = cellWrong(cellNamed(p, ROVER), wt);
    assert(wt.mark === 'fails' && wrong.length === 0, `NV6: Rover, changed since the first visit, shows its mark as it stands now, "${w.marks[1]}" (${STORY}, criterion 2: "A word changed since an earlier visit shows its mark as it stands now"); ${wrong.join('; ')}`);
    const b = checkButton(p, 'NV6 (back)');
    assert(!isOff(b) && choiceButtons(p.env.tree).length === 0, `NV6: coming back shows "${VN().VN2}", usable, with no choices (${STORY}, criterion 3: "coming back shows the button with no choices"); ${choiceButtons(p.env.tree).length} choice(s): ${show(choiceWords(p.env.tree))}`);
  });
});

test('NV7: when the page\'s check-nodes request fails (500) the rows stay, each word\'s cell reads "No mark" (X39) as plain text, and a strip over the table reads X36, then X37, with "Try again", which asks for the shown word keys again; once they answer the strip goes and the marks show', async () => {
  const w = W();
  await onNodes({ answers: { checks: [R500, null] } }, 'NV7', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV7', first);
    await asked(p, 'NV7');
    await until(p, () => stripsIn(p.env.tree).length > 0, 20);
    rendered(p, 'NV7 (after the failure)', first);
    const strips = stripsIn(p.env.tree);
    const s = strips[0];
    const sText = s ? flat(vtext(s)) : '';
    assert(strips.length === 1 && sText.includes(w.X36) && sText.includes(w.X37) && sText.indexOf(w.X36) < sText.indexOf(w.X37) && buttonNamed(s, w.X33), `NV7: one strip over the table (role="alert", class explorer-strip) reads "${w.X36}" (X36), then "${w.X37}" (X37), with "${w.X33}" (X33) (${STORY}, criterion 2; ${ADR} Decision 4, "The strips"); got ${strips.length} strip(s)${s ? ` reading ${show(sText)}` : ''}`);
    const at = orderOf(p.env.tree);
    const table = visibleAll(p.env.tree, isTable)[0];
    assert(table && at.get(s) < at.get(table), `NV7: the strip stands over the table (${STORY}, criterion 2)`);
    const rows = bodyRows(p.env.tree);
    const wrong = first.nodes.flatMap((x, i) => (x.kind === 'word' ? cellWrong(rows[i].cells[4], { mark: null }) : emptyWrong(rows[i].cells[4])).map((m) => `${shownOf(x)}: ${m}`));
    assert(wrong.length === 0, `NV7: the rows stay, each word's cell reads "${w.X39}" (X39) as plain text and no pill, and every other row's cell stays empty (${STORY}, criterion 2); ${wrong.slice(0, 4).join('; ')}`);
    const before = reads(p, 'checks').length;
    await press(p, buttonNamed(s, w.X33), `"${w.X33}"`);
    await until(p, () => reads(p, 'checks').length > before && stripsIn(p.env.tree).length === 0, 20);
    const again = reads(p, 'checks').slice(before);
    const againWrong = again.length ? requestWrong(again[0], wordKeysOf(first)) : ['no request went out'];
    assert(again.length === 1 && againWrong.length === 0, `NV7: "${w.X33}" asks again, in one request, for the shown word keys with no mark (${STORY}, criterion 2: "which works them out again while the rows stay"; ${ADR} Decision 4: retryPage); ${again.length} request(s): ${againWrong.join('; ')}`);
    await marksShown(p);
    const after = bodyRows(p.env.tree);
    const done = first.nodes.flatMap((x, i) => (x.kind === 'word' ? cellWrong(after[i].cells[4], cellWant(G, x.tapestryKey)).map((m) => `${shownOf(x)}: ${m}`) : []));
    assert(stripsIn(p.env.tree).length === 0 && done.length === 0, `NV7: once they answer the strip goes and the marks show; ${stripsIn(p.env.tree).length} strip(s); ${done.slice(0, 3).join('; ')}`);
  });
});

// ── NV8 to NV11: "Check every word" ──────────────────────────────────────────────────────────────────────────────

test('NV8: "Check every word" (VN2) stands in the table card\'s head, over the table beside the label buttons; pressed, it reads graph list-words 200 keys a page with pov=everyone, then by each page\'s cursor until it is null; then check-nodes batches of at most 100 keys, the word keys on screen first, every word key once, at most three on their way', async () => {
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV8', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV8', first);
    const b = checkButton(p, 'NV8');
    const card = tableCard(p.env.tree);
    const at = orderOf(p.env.tree);
    const table = visibleAll(card, isTable)[0];
    assert(table && at.get(b) < at.get(table) && labelButtons(card).length === 12 && !isOff(b), `NV8: "${VN().VN2}" stands in the table card's head, over the table, beside the twelve label buttons, and can be pressed (${ADR} Decision 4, "The button"); over the table: ${table ? at.get(b) < at.get(table) : 'no table'}, ${labelButtons(card).length} label button(s), ${isOff(b) ? 'disabled' : 'usable'}`);
    await asked(p, 'NV8');
    await marksShown(p);
    await press(p, b, `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 1, 100);
    const lw = reads(p, 'words');
    const lwWrong = [];
    lw.forEach((c, i) => {
      const u = new URL(c.url, `https://${HOST}`);
      if (u.pathname !== WORDS_PATH || c.method !== 'GET') lwWrong.push(`read ${i + 1} is ${c.method} ${u.pathname}`);
      if (c.query.get('limit') !== '200' || c.query.get('pov') !== 'everyone') lwWrong.push(`read ${i + 1} asks limit=${c.query.get('limit')}, pov=${c.query.get('pov')}`);
      const prev = i > 0 && lw[i - 1].answer && lw[i - 1].answer.data ? lw[i - 1].answer.data.cursor : null;
      if (c.query.get('cursor') !== (i === 0 ? null : prev)) lwWrong.push(`read ${i + 1} carries the cursor ${show(c.query.get('cursor'))}, want ${show(i === 0 ? null : prev)}`);
      const extra = [...new Set(c.query.keys())].filter((k) => !['limit', 'pov', 'cursor'].includes(k));
      if (extra.length) lwWrong.push(`read ${i + 1} also carries ${show(extra)}`);
    });
    const end = lw.length && lw[lw.length - 1].answer && lw[lw.length - 1].answer.data ? lw[lw.length - 1].answer.data.cursor : 'unread';
    assert(lw.length === 16 && lwWrong.length === 0 && end === null, `NV8: pressed, it reads graph list-words 200 keys a page with pov=everyone, the first with no cursor and each next with the cursor the last answer gave, until it is null: 16 reads for 3,036 words (${ADR} Decision 4, "Check every word", step 1; Amendment 1, point 4); ${lw.length} read(s); ${lwWrong.slice(0, 3).join('; ')}`);
    const screen = wordKeysOf(first);
    assert(held.length >= 1 && show(held[0].keys.slice(0, screen.length)) === show(screen), `NV8: the full check's first check-nodes request starts with the word keys on screen, in row order (${ADR} Decision 4, step 2: "The keys on screen go first, then the queue in list order"); its first keys are ${show(held[0] ? held[0].keys.slice(0, 3) : null)}`);
    assert(p.f.open <= 3, `NV8: at most three check-nodes requests are on their way at once (${ADR} Decision 4, step 2); ${p.f.open} are`);
    await releaseAll(p, held);
    const wrong = [];
    held.forEach((x, i) => {
      const m = requestWrong(x.call, null);
      if (m.length) wrong.push(`request ${i + 1}: ${m.join(', ')}`);
      if (x.keys.length < 1 || x.keys.length > 100) wrong.push(`request ${i + 1} asks ${x.keys.length} keys`);
    });
    const keys = held.flatMap((x) => x.keys);
    if (keys.length !== new Set(keys).size) wrong.push(`${keys.length - new Set(keys).size} key(s) asked twice`);
    if (show([...new Set(keys)].sort(byCodePoint)) !== show(G.U.keysAsc)) wrong.push(`the requests ask ${new Set(keys).size} of the 3,036 word keys, and ${keys.filter((k) => !G.U.byKey.has(k) || G.U.byKey.get(k).r === null).length} key(s) that are no word`);
    if (p.f.maxOpen > 3) wrong.push(`${p.f.maxOpen} check-nodes requests were on their way at once`);
    assert(wrong.length === 0, `NV8: ${wrong.join('; ')} (${ADR} Decision 4, step 2: batches of up to 100 keys with no entry and no request on its way, at most three on their way, the page in view's request included; plan, "Check every word": "Each key is asked once")`);
    assert(countedChoices(p.env.tree), `NV8: once every batch answers, the choices show their counts; they read ${show(choiceWords(p.env.tree))}`);
  });
});

test('NV9: while the check of every word runs, "Check every word" cannot be pressed and a press sends nothing; "Checked {m} of {n}" (X104) stands beside it, {n} 3,036 with a comma and {m} the words answered; the table pages and sorts meanwhile, and after a move to page 2 the next request starts with that page\'s word keys', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV9', async (p) => {
    const G = p.G;
    rendered(p, 'NV9', serverPage(G, {}));
    const b0 = checkButton(p, 'NV9');
    await asked(p, 'NV9');
    await marksShown(p);
    await press(p, b0, `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 1, 100);
    const vn2 = () => buttonNamed(tableCard(p.env.tree), VN().VN2);
    const b = vn2();
    assert(b && isOff(b), `NV9: while the check runs "${VN().VN2}" cannot be pressed: it carries disabled or aria-disabled="true" (${STORY}, criterion 3: "the button cannot be pressed again"; ${ADR} Decision 4, "The button"); it carries ${show(b && [b.props.disabled, b.props['aria-disabled']])}`);
    const lw = reads(p, 'words').length;
    if (b.props.disabled !== true && typeof b.props.onClick === 'function') await press(p, b, `"${VN().VN2}" while it runs`);
    assert(reads(p, 'words').length === lw, `NV9: a press while it runs sends nothing; ${reads(p, 'words').length - lw} list-words read(s) went out`);
    const progress = (m) => fill(w.X104[1], { m: n(m), n: n(N_WORDS) });
    const besideWrong = (m) => {
      const line = textAt(tableCard(p.env.tree), progress(m));
      const bb = vn2();
      const order = orderOf(p.env.tree);
      if (line && bb && order.get(line) > order.get(bb) && !contains(bb, line)) return null;
      const seen = visibleAll(p.env.tree, (x) => /^Checked /.test(flat(vtext(x)))).map((x) => flat(vtext(x)));
      return `"${progress(m)}" (X104) stands beside the button, after it; ${line ? 'it stands before it or inside it' : `it does not stand; the page reads ${show(seen[seen.length - 1] || null)}`}`;
    };
    let bw = besideWrong(0);
    assert(!bw, `NV9: ${bw} ({m} the words whose mark has arrived, none yet; {n} every word in the graph; ${STORY}, criterion 3; ${ADR} Decision 4, "The button")`);
    await release(p, held[0]);
    bw = besideWrong(new Set(held[0].keys).size);
    assert(!bw, `NV9: once the first request answers, ${bw}`);
    const before = held.length;
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page2 = serverPage(G, { page: 2 });
    await until(p, () => show(names(p.env.tree)) === show(page2.nodes.map(shownOf)), 20);
    rendered(p, 'NV9 (page 2, while the check runs)', page2);
    if (held.length === before) await release(p, held.find((x) => !x.done));
    await until(p, () => held.length > before, 20);
    const onWay = new Set(held.slice(0, before).flatMap((x) => x.keys));
    const want2 = wordKeysOf(page2).filter((k) => !onWay.has(k));
    const next = held[before];
    assert(want2.length === PAGE && next && show(next.keys.slice(0, want2.length)) === show(want2), `NV9: after a move to page 2 while the check runs, the next check-nodes request starts with page 2's word keys that have no mark and none on its way, in row order (${STORY}, criterion 3: "the page in view keeps getting its own marks first"; ${ADR} Decision 4); ${next ? `its first keys are ${show(next.keys.slice(0, 3))}` : 'no request went out'}`);
    await press(p, heading(p.env.tree, w.X168[2]).button, `the sort button of "${w.X168[2]}"`);
    const byLabels = serverPage(G, { sort: 'labels' });
    await until(p, () => show(names(p.env.tree)) === show(byLabels.nodes.map(shownOf)), 20);
    rendered(p, 'NV9 (sorted by labels, while the check runs)', byLabels);
    await releaseAll(p, held);
    await until(p, () => countedChoices(p.env.tree), 60);
    assert(countedChoices(p.env.tree) && p.f.maxOpen <= 3, `NV9: once every word is checked the choices show, and no more than three requests were ever on their way; choices ${show(choiceWords(p.env.tree))}, ${p.f.maxOpen} at most`);
  });
});

test('NV10: once every word is checked, the choices read "All 29,708", "Passes 2,426", "Fails 610" and "Could not be checked 0" (X103), "All" pressed and the last unusable; the marks column carries a sort button named "Sort by Checked against its validation nodes" (AN3)', async () => {
  const w = W();
  await onNodes({}, 'NV10', async (p) => {
    rendered(p, 'NV10', serverPage(p.G, {}));
    await checkAll(p, 'NV10');
    const want = counted([N_NODES, N_PASS, N_FAIL, 0]);
    const got = choiceWords(p.env.tree);
    assert(show(got) === show(want), `NV10: the choices read ${show(want)}, counts written with a comma past a thousand: "All" counts every node the table holds, each mark every word with it (${STORY}, criterion 3, check figures; ${ADR} Decision 4, "The choices"); got ${show(got)}`);
    const cs = choiceButtons(p.env.tree);
    const card = tableCard(p.env.tree);
    const wrong = [];
    cs.forEach((b, i) => {
      if (pressed(b) !== (i === 0)) wrong.push(`${show(got[i])} ${i === 0 ? 'is' : 'is not'} pressed`);
      if (isOff(b) !== (i === 3)) wrong.push(`${show(got[i])} ${i === 3 ? 'cannot be pressed: its count is 0' : 'can be pressed'}`);
      if (!card || !contains(card, b)) wrong.push(`${show(got[i])} stands in the table card`);
    });
    assert(wrong.length === 0, `NV10: ${wrong.join('; ')} (${STORY}, criterion 3: each a Choice button; ${ADR} Decision 4: "A choice whose count is 0 cannot be pressed")`);
    const vn1 = VN().VN1;
    const h = heading(p.env.tree, vn1);
    const name = fill(w.AN3[0], { column: vn1 });
    assert(h && h.button && orderWords(h.button) === null && nameOf(h.button) === name && h.sort === undefined && !isOff(h.button), `NV10: the marks column carries a sort button like every other column, with no words of an order until pressed, named "${name}" (AN3) (${STORY}, criterion 4; ${ADR} Decision 4, "The marks sort"); got ${h && h.button ? show([flat(vtext(h.button)), nameOf(h.button), h.sort]) : 'no sort button on the marks column'}`);
    const again = buttonNamed(card, VN().VN2);
    assert(again && !isOff(again), `NV10: once every word is checked "${VN().VN2}" can be pressed again (${ADR} Decision 4: it cannot be pressed only while state is checking)`);
  });
});

test('NV11: pressing "Check every word" again drops every mark: while the second check runs the choices and the marks sort are gone; it reads graph list-words again from its first page and checks every word again, each key once; once the new marks are in, the choices come back with counts that follow a word changed between the two checks, and the marks sort with them', async () => {
  const w = W();
  const held = [];
  let holding = false;
  await onNodes({ answers: { checks: (call) => (holding ? holdEach(held)(call) : null) } }, 'NV11', async (p) => {
    const G = p.G;
    rendered(p, 'NV11', serverPage(G, {}));
    await checkAll(p, 'NV11');
    assert(show(choiceWords(p.env.tree)) === show(counted([N_NODES, N_PASS, N_FAIL, 0])), `NV11: the first check's choices read the check figures; got ${show(choiceWords(p.env.tree))}`);
    const vn1 = VN().VN1;
    const h0 = heading(p.env.tree, vn1);
    assert(h0 && h0.button, `NV11: once every word is checked the marks column carries its sort button (${STORY}, criterion 4); ${h0 ? 'it carries none' : `there is no heading "${vn1}"`}`);
    const changed = keyNamed(G, fillerName(2));
    G.over.set(changed, [checkOf(C_NOTE, failsWith(requiredTop('note'))), checkOf(C_WORD, PASSES)]);
    const lw = reads(p, 'words').length;
    const ck = reads(p, 'checks').length;
    holding = true;
    await press(p, checkButton(p, 'NV11 (again)'), `"${VN().VN2}", again`);
    await until(p, () => reads(p, 'words').slice(lw).filter((c) => c.done).length >= 16 && held.length >= 1, 100);
    const h1 = heading(p.env.tree, vn1);
    assert(held.length >= 1 && choiceButtons(p.env.tree).length === 0 && h1 && !h1.button, `NV11: while the second check runs the choices and the marks sort are gone, since pressing "${VN().VN2}" again drops every mark (${ADR} Amendment 1, point 8; Decision 4: choices and the marks sort only once state is in); ${held.length} check-nodes request(s) on their way, choices ${show(choiceWords(p.env.tree))}, marks sort ${h1 && h1.button ? show(nameOf(h1.button)) : 'none'}`);
    holding = false;
    await releaseAll(p, held);
    const want = counted([N_NODES, N_PASS - 1, N_FAIL + 1, 0]);
    await until(p, () => show(choiceWords(p.env.tree)) === show(want), 400);
    const again = reads(p, 'words').slice(lw);
    assert(again.length === 16 && again[0].query.get('cursor') === null, `NV11: pressed again, it reads graph list-words again from its first page (${STORY}, criterion 3: "Pressing Check every word again works every mark out again"; ${ADR} Decision 4, step 1); ${again.length} read(s)${again.length ? `, the first with the cursor ${show(again[0].query.get('cursor'))}` : ''}`);
    const keys = reads(p, 'checks').slice(ck).flatMap((c) => c.query.getAll('nodes'));
    assert(keys.length === N_WORDS && new Set(keys).size === N_WORDS, `NV11: it checks every word again, each key once, since it drops every entry first (${ADR} Decision 4, step 1); the requests after the press ask ${new Set(keys).size} distinct key(s) of 3,036, ${keys.length} in all`);
    assert(show(choiceWords(p.env.tree)) === show(want), `NV11: once the new marks are in, the counts follow them: ${fillerName(2)} now fails, so ${show(want)}; got ${show(choiceWords(p.env.tree))}`);
    const wrong = cellWrong(cellNamed(p, fillerName(2)), cellWant(G, changed));
    assert(wrong.length === 0, `NV11: ${fillerName(2)}'s cell reads its new mark, "${w.marks[1]}"; ${wrong.join('; ')}`);
    const h2 = heading(p.env.tree, vn1);
    assert(h2 && h2.button && orderWords(h2.button) === null && nameOf(h2.button) === fill(w.AN3[0], { column: vn1 }), `NV11: once the new marks are in the marks sort comes back, with AN3's name (${ADR} Amendment 1, point 8); ${h2 && h2.button ? show([flat(vtext(h2.button)), nameOf(h2.button)]) : 'no sort button'}`);
  });
});

// ── NV12 to NV16: the filter by mark and the sort ────────────────────────────────────────────────────────────────

test('NV12: "Fails 610" lists only the words that fail, 610 over 25 pages from page 1, writing choice=fails with replace, under "1 to 25 of 610 that match, of 29,708" (X74, B4); no list-nodes read goes out but one with limit=1, the view\'s labels and no filter; the filter box and a label work within the choice (X73, {n} the table\'s total for the labels); a node that is not a word shows under "All" only', async () => {
  const w = W();
  const pause = filterPause();
  await onNodes({}, 'NV12', async (p) => {
    const G = p.G;
    const opening = serverPage(G, {});
    rendered(p, 'NV12', opening);
    await checkAll(p, 'NV12');
    const fails = marksOrder(G, 'asc', 'fails');
    assert(fails.length === N_FAIL, `NV12 (the fake): ${N_FAIL} words fail; got ${fails.length}`);
    const nodesBefore = reads(p, 'nodes').length;
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => flat(vtext(b)) === failsWords), `"${failsWords}"`);
    const page1 = fails.slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(page1), 40);
    const write = lastWrite(p);
    assert(write && writtenParams(write).get('choice') === 'fails' && !writtenParams(write).has('page') && write.options && write.options.replace === true, `NV12: "${failsWords}" writes choice=fails into the address with replace, and the table returns to its first page (${STORY}, criterion 4; B4, B24; plan, "The choices"); got ${show(write)}`);
    assert(show(names(p.env.tree)) === show(page1), `NV12: under "Fails" the table lists only the words that fail, by name, from page 1, ${show(page1.slice(0, 3))}… (${STORY}, criterion 4; ${ADR} Decision 4, the source "Marks"); got ${show(names(p.env.tree).slice(0, 3))}… (${names(p.env.tree).length} rows)`);
    // Each step under the choice: its rows, its total line, and the list-nodes reads it sent (ADR Amendment 1, point 6).
    const readsNote = (from, labels, where) => {
      const bad = markReadsWrong(p, from, labels);
      assert(!bad, `${where}: under a mark choice the rows come from the marks held in the page (${ADR} Decision 4: "markPage(entries, view) gives the page, with no server read"), and the one list-nodes read allowed learns {n}, with limit=1, the view's labels and no filter (${ADR} Amendment 1, point 6); got ${bad}`);
    };
    const lineNote = async (want, where) => {
      await until(p, () => totalOf(p.env.tree) === want, 20);
      assert(totalOf(p.env.tree) === want, `${where}: the total line reads "${want}": B4 as the Elements table's MK5 has it, {m} the failing words that carry the labels and hold the filter, {n} the table's total for the labels with no filter (${STORY}, criterion 4; ${ADR} Amendment 1, point 6); it reads ${show(totalOf(p.env.tree))}`);
    };
    readsNote(nodesBefore, [], 'NV12 ("Fails")');
    await lineNote(markLine(1, N_FAIL, N_NODES), 'NV12 ("Fails", page 1; check figure: "Fails 610 lists 610 rows over 25 pages")');
    const kinds = bodyRows(p.env.tree).map((r) => r.text[1]);
    assert(kinds.every((k) => k === w.X169[0]), `NV12: every row under "Fails" is a word: a node that is not a word shows only under "All" (${STORY}, criterion 4); the kinds read ${show([...new Set(kinds)])}`);
    let from = reads(p, 'nodes').length;
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page2 = fails.slice(PAGE, 2 * PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(page2), 20);
    assert(show(names(p.env.tree)) === show(page2), `NV12: "${w.X71[1]}" pages within the choice (${STORY}, criterion 4: "across every page"); got ${show(names(p.env.tree).slice(0, 2))}…`);
    await lineNote(markLine(2, N_FAIL, N_NODES), 'NV12 ("Fails", page 2)');
    readsNote(from, [], 'NV12 ("Fails", page 2)');
    from = reads(p, 'nodes').length;
    await type(p, inputLabelled(p.env.tree, w.X79[1]), 'word 01');
    await sleep(pause + 150);
    const filtered = fails.filter((x) => shownOf(x).toLowerCase().includes('word 01')).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(filtered), 40);
    assert(filtered.length === 20 && show(names(p.env.tree)) === show(filtered), `NV12: under "Fails", the filter box keeps the failing words whose name holds "word 01", 20 of them (${STORY}, criterion 4: "The label buttons and the filter box work within the choice"); got ${show(names(p.env.tree).slice(0, 3))}… (${names(p.env.tree).length})`);
    await lineNote(markLine(1, 20, N_NODES), 'NV12 ("Fails", filtered: X73 at 25 matches or fewer)');
    readsNote(from, [], 'NV12 ("Fails", filtered)');
    await type(p, inputLabelled(p.env.tree, w.X79[1]), '');
    await sleep(pause + 150);
    await until(p, () => show(names(p.env.tree)) === show(page1), 40);
    from = reads(p, 'nodes').length;
    await press(p, labelButton(p.env.tree, 'ConceptHeader'), 'the label ConceptHeader');
    const headed = fails.filter((x) => x.labels.includes('ConceptHeader')).map(shownOf);
    const headerTotal = serverPage(G, { labels: ['ConceptHeader'] }).total;
    assert(headerTotal === 41, `NV12 (the fake): list-nodes gives 41 nodes for ConceptHeader; got ${headerTotal}`);
    await until(p, () => show(names(p.env.tree)) === show(headed), 40);
    assert(headed.length === 8 && show(names(p.env.tree)) === show(headed), `NV12: under "Fails", the label ConceptHeader keeps the 8 failing words that carry it (${STORY}, criterion 4; ${ADR} Decision 6, markPage step 2); got ${show(names(p.env.tree).slice(0, 3))}… (${names(p.env.tree).length})`);
    await lineNote(markLine(1, headed.length, headerTotal, ['ConceptHeader']), 'NV12 ("Fails" with ConceptHeader: {n} the list-nodes total for that label, with its labels tail, X171)');
    readsNote(from, ['ConceptHeader'], 'NV12 ("Fails" with ConceptHeader)');
    from = reads(p, 'nodes').length;
    await press(p, labelButton(p.env.tree, 'ConceptHeader'), 'the label ConceptHeader, again');
    await until(p, () => show(names(p.env.tree)) === show(page1), 40);
    await lineNote(markLine(1, N_FAIL, N_NODES), 'NV12 ("Fails", the label released)');
    readsNote(from, [], 'NV12 ("Fails", the label released)');
    const allWords = fill(w.X103[0], { n: n(N_NODES) });
    await press(p, choiceButtons(p.env.tree).find((b) => flat(vtext(b)) === allWords), `"${allWords}"`);
    await until(p, () => show(names(p.env.tree)) === show(opening.nodes.map(shownOf)), 40);
    rendered(p, 'NV12 (under "All")', opening);
    const others = bodyRows(p.env.tree).filter((r) => r.text[1] !== w.X169[0]).length;
    assert(others === opening.nodes.filter((x) => x.kind !== 'word').length && others > 0, `NV12: under "All" the nodes that are not words show again (${STORY}, criterion 4: "A node that is not a word shows only under All"); ${others} row(s) that are not words`);
  });
});

test('NV13: the marks sort under "All": its first press writes sort=marks, reads "Fails first" (X243), named "Sort by Checked against its validation nodes, Fails first" (AN3), and opens on "Stop asking me how to do it. You figure it out.", then "Adopt CTCs"; page 1 still reads list-nodes with words=false for its counts; page 122 holds the last 11 words, then the first 14 rows of a words=false read at offset 0; the last page holds 8 rows that are not words', async () => {
  const w = W();
  await onNodes({}, 'NV13', async (p) => {
    const G = p.G;
    rendered(p, 'NV13', serverPage(G, {}));
    await checkAll(p, 'NV13');
    const order = marksOrder(G, 'asc');
    const tail = G.U.rows.filter((x) => x.kind !== 'word');
    assert(order.length === N_WORDS && tail.length === N_OTHER && shownOf(order[0]) === STOP && shownOf(order[1]) === ADOPT, `NV13 (the fake): Fails first opens on ${STOP}, then ${ADOPT}; got ${show(order.slice(0, 2).map(shownOf))}`);
    const vn1 = VN().VN1;
    await press(p, heading(p.env.tree, vn1).button, `the sort button of "${vn1}"`);
    const page1 = order.slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(page1), 60);
    const write = lastWrite(p);
    assert(write && writtenParams(write).get('sort') === 'marks' && [null, 'asc'].includes(writtenParams(write).get('dir')) && write.options && write.options.replace === true, `NV13: the first press writes sort=marks into the address, Fails first (no dir, or dir=asc), with replace (B24; plan, "The marks sort"); got ${show(write)}`);
    const h = heading(p.env.tree, vn1);
    const name = fill(w.AN3[1], { column: vn1, state: w.X243[0] });
    assert(h && h.button && orderWords(h.button) === w.X243[0] && nameOf(h.button) === name && h.sort === 'ascending', `NV13: pressed once, the button reads "${w.X243[0]}" (X243), the heading aria-sort ascending, the button named "${name}" (AN3; ${STORY}, criterion 4); got ${h && h.button ? show([flat(vtext(h.button)), h.sort, nameOf(h.button)]) : 'no button'}`);
    assert(show(names(p.env.tree)) === show(page1), `NV13: Fails first opens on "${STOP}", then "${ADOPT}": the words by mark, Fails, then Could not be checked, then Passes, name order within each (${STORY}, criterion 4, check figure; D56; ${ADR} Decision 6, stitchPage); got ${show(names(p.env.tree).slice(0, 3))}…`);
    const tails = () => reads(p, 'nodes').filter((c) => c.query.get('words') === 'false');
    const tailQuery = (offset, limit) => [['dir', 'asc'], ['limit', String(limit)], ['offset', String(offset)], ['pov', 'everyone'], ['sort', 'name'], ['words', 'false']];
    assert(tails().some((c) => show(queryList(c)) === show(tailQuery(0, 1))), `NV13: page 1, all of it words, still reads graph list-nodes with words=false&sort=name&dir=asc&offset=0&limit=1, for its counts (${ADR} Decision 4, "Stitched": "That read runs for every stitched page, for its counts"; Amendment 1, point 3: "Its limit is at least 1"); the words=false reads: ${show(tails().map(queryList))}`);
    assert(totalOf(p.env.tree) === fill(w.X72, { a: '1', b: '25', n: n(N_NODES) }), `NV13: the total line reads "${fill(w.X72, { a: '1', b: '25', n: n(N_NODES) })}": the words and the nodes of the words=false read (${ADR} Decision 6, stitchPage); it reads ${show(totalOf(p.env.tree))}`);
    await enter(p, '122');
    const page122 = [...order.slice(121 * PAGE).map(shownOf), ...tail.slice(0, 14).map(shownOf)];
    await until(p, () => show(names(p.env.tree)) === show(page122), 60);
    assert(show(names(p.env.tree)) === show(page122), `NV13: page 122 holds the last 11 words, then the first 14 nodes that are not words (${ADR} Decision 6, stitchPage; plan, NV13); got ${show(names(p.env.tree))}`);
    assert(tails().some((c) => show(queryList(c)) === show(tailQuery(0, 14))), `NV13: page 122 reads list-nodes with words=false&sort=name&dir=asc&offset=0&limit=14 (${ADR} Decision 4, "Stitched"); the last words=false reads: ${show(tails().slice(-3).map(queryList))}`);
    assert(totalOf(p.env.tree) === fill(w.X72, { a: n(3026), b: n(3050), n: n(N_NODES) }), `NV13: page 122's total line reads "${fill(w.X72, { a: n(3026), b: n(3050), n: n(N_NODES) })}"; it reads ${show(totalOf(p.env.tree))}`);
    await enter(p, '1189');
    const last = tail.slice(N_OTHER - 8).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(last), 60);
    assert(show(names(p.env.tree)) === show(last) && bodyRows(p.env.tree).every((r) => r.text[1] !== w.X169[0]), `NV13: the last page, 1,189, holds the last 8 nodes that are not words: the order ends on them (${STORY}, criterion 4, check figure: "ends on the 26,672 nodes that are not words"); got ${show(names(p.env.tree))}`);
    assert(tails().some((c) => show(queryList(c)) === show(tailQuery(N_OTHER - 8, PAGE))), `NV13: the last page reads list-nodes with words=false at offset 26,664, limit 25 (${ADR} Decision 6, stitchPage); the last words=false reads: ${show(tails().slice(-3).map(queryList))}`);
  });
});

test('NV14: the marks sort\'s second press writes dir=desc, reads "Passes first" (X243) with AN3\'s name, and opens on the first word that passes by name, "Relative Histories" Formulation of Quantum Mechanics I: Introduction', async () => {
  const w = W();
  await onNodes({}, 'NV14', async (p) => {
    const G = p.G;
    rendered(p, 'NV14', serverPage(G, {}));
    await checkAll(p, 'NV14');
    const vn1 = VN().VN1;
    await press(p, heading(p.env.tree, vn1).button, `the sort button of "${vn1}"`);
    await until(p, () => names(p.env.tree)[0] === STOP, 60);
    await press(p, heading(p.env.tree, vn1).button, `the sort button of "${vn1}", again`);
    const desc = marksOrder(G, 'desc');
    const page1 = desc.slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(page1), 60);
    const write = lastWrite(p);
    assert(write && writtenParams(write).get('sort') === 'marks' && writtenParams(write).get('dir') === 'desc' && write.options && write.options.replace === true, `NV14: the next press writes sort=marks&dir=desc into the address, with replace (B24; plan, "The marks sort"); got ${show(write)}`);
    const h = heading(p.env.tree, vn1);
    const name = fill(w.AN3[1], { column: vn1, state: w.X243[1] });
    assert(h && h.button && orderWords(h.button) === w.X243[1] && nameOf(h.button) === name && h.sort === 'descending', `NV14: the next press reads "${w.X243[1]}" (X243), aria-sort descending, named "${name}" (AN3; ${STORY}, criterion 4); got ${h && h.button ? show([flat(vtext(h.button)), h.sort, nameOf(h.button)]) : 'no button'}`);
    assert(desc[0].name === RELATIVE && show(names(p.env.tree)) === show(page1), `NV14: Passes first opens on the first word that passes by name, ${RELATIVE}, then the passing words by name (${STORY}, criterion 4, check figure; D56); got ${show(names(p.env.tree).slice(0, 3))}…`);
  });
});

test('NV15: under "Fails" the marks sort keeps the rows in name order both ways: "Fails first" and "Passes first" each list the failing words by name', async () => {
  const w = W();
  await onNodes({}, 'NV15', async (p) => {
    const G = p.G;
    rendered(p, 'NV15', serverPage(G, {}));
    await checkAll(p, 'NV15');
    const fails = marksOrder(G, 'asc', 'fails').slice(0, PAGE).map(shownOf);
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => flat(vtext(b)) === failsWords), `"${failsWords}"`);
    await until(p, () => show(names(p.env.tree)) === show(fails), 40);
    const vn1 = VN().VN1;
    for (const [i, dir] of [[0, 'asc'], [1, 'desc']]) {
      await press(p, heading(p.env.tree, vn1).button, `the sort button of "${vn1}" (${dir})`);
      await until(p, () => { const h = heading(p.env.tree, vn1); return !!(h && h.button && orderWords(h.button) === w.X243[i]); }, 40);
      const h = heading(p.env.tree, vn1);
      assert(h && h.button && orderWords(h.button) === w.X243[i] && show(names(p.env.tree)) === show(fails) && searchHere(p).get('choice') === 'fails', `NV15: under "Fails", "${w.X243[i]}" keeps the failing words in name order, since one mark holds every row (${STORY}, criterion 4: "Within each mark the rows keep the table's name order"; ${ADR} Decision 6, markPage: "marks: name order A to Z"); got ${h && h.button ? show(flat(vtext(h.button))) : 'no button'}, ${show(names(p.env.tree).slice(0, 3))}…, at ${p.router.here()}`);
    }
  });
});

test('NV16: an address that carries choice=fails&sort=marks starts the check of every word on mount; until it ends no choice row and no marks sort show, the rows stand in name order under "Reading rows 1 to 25…" (X77) and the address is kept; then the choice row shows with "Fails 610" pressed, and the 610 failing words under "1 to 25 of 610 that match, of 29,708"', async () => {
  const w = W();
  const held = [];
  await onNodes({ at: nodesAt('choice=fails&sort=marks'), answers: { checks: holdEach(held) } }, 'NV16', async (p) => {
    const G = p.G;
    const opening = serverPage(G, {});
    rendered(p, 'NV16', opening);
    await asked(p, 'NV16');
    await until(p, () => reads(p, 'words').length > 0, 20);
    assert(reads(p, 'words').length > 0, `NV16: an address that carries a mark choice or the marks sort starts the check of every word on mount, as if "${VN().VN2}" were pressed: it reads graph list-words (${STORY}, criterion 4; ${ADR} Decision 4, "On mount"); no list-words read went out`);
    const rowReads = reads(p, 'nodes').filter((c) => c.query.get('limit') !== '1');
    assert(rowReads.length >= 1 && sameQuery(rowReads[0], {}) && rowReads.every((c) => !c.query.has('choice') && c.query.get('sort') !== 'marks'), `NV16: while the check runs the table reads its rows in name order with no mark, sort=name&dir=asc (${ADR} Decision 4, the source "Server", holdChoice; Decision 6, requestOf with held); got ${show(rowReads.map(queryList))}`);
    const x77 = fill(w.X77, { a: '1', b: '25' });
    const kept = () => searchHere(p).get('choice') === 'fails' && searchHere(p).get('sort') === 'marks';
    const vn1 = VN().VN1;
    const h = heading(p.env.tree, vn1);
    assert(choiceButtons(p.env.tree).length === 0 && h && !h.button, `NV16: while the check the address started runs, no choice row shows and the marks column carries no sort button (${STORY}, criterion 4: "no mark choices show" before every word is checked; ${ADR} Amendment 1, point 7); choices ${show(choiceWords(p.env.tree))}, marks sort ${h && h.button ? show(nameOf(h.button)) : 'none'}`);
    assert(totalOf(p.env.tree) === x77 && kept(), `NV16: until every word is checked the rows stay in name order under "${x77}" (X77), and the address keeps choice=fails&sort=marks (${STORY}, criterion 4; ${ADR} Amendment 1, point 7); got ${show(totalOf(p.env.tree))}, at ${p.router.here()}`);
    rendered(p, 'NV16 (while the check runs)', opening);
    await releaseAll(p, held);
    const fails = marksOrder(G, 'asc', 'fails').slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(fails) && countedChoices(p.env.tree), 60);
    const wantChoices = counted([N_NODES, N_PASS, N_FAIL, 0]);
    const on = choiceButtons(p.env.tree).filter(pressed).map((b) => flat(vtext(b)));
    assert(show(choiceWords(p.env.tree)) === show(wantChoices) && show(on) === show([wantChoices[2]]), `NV16: once every word is checked the choice row shows, ${show(wantChoices)}, with "${wantChoices[2]}" alone pressed (${ADR} Amendment 1, point 7: "the choice row shows with that choice pressed"); got ${show(choiceWords(p.env.tree))}, pressed ${show(on)}`);
    const line = totalOf(p.env.tree);
    const wantLine = markLine(1, N_FAIL, N_NODES);
    assert(show(names(p.env.tree)) === show(fails) && line === wantLine && kept(), `NV16: once every word is checked, the 610 failing words, Fails first, under "${wantLine}" (B4; ${ADR} Amendment 1, point 6), and the address still carries choice=fails&sort=marks (${STORY}, criterion 4: "then shows the rows that choice and sort give"); got ${show(names(p.env.tree).slice(0, 2))}… under ${show(line)}, at ${p.router.here()}`);
  });
});

// ── NV17 and NV18: when "Check every word" fails ─────────────────────────────────────────────────────────────────

test('NV17: a check of every word that fails after some batches answered: the rows and the marks that arrived stay; a strip reads X36, then "The checks did not finish. {m} of {n} words have no mark." (VN3) with {n} 3,036, and "Try again"; no choices and no marks sort show; no request starts after the failure; "Try again" checks again only the words with no mark', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV17', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV17', first);
    const b = checkButton(p, 'NV17');
    await asked(p, 'NV17');
    await marksShown(p);
    await press(p, b, `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 2, 100);
    assert(held.length >= 2 && reads(p, 'words').length === 16, `NV17: 3,036 keys take more than one request, and every page of list-words is read (${ADR} Decision 4); ${held.length} request(s), ${reads(p, 'words').length} list-words read(s)`);
    await release(p, held[0]);
    await release(p, held[1], R500);
    const at = held.length;
    for (const x of held.slice(2, at)) if (!x.done) await release(p, x);
    await calm(p);
    assert(held.length === at, `NV17: after a failure no new request starts; those on their way still land (${ADR} Decision 4, step 3); ${held.length - at} new request(s)`);
    const answered = new Set([held[0], ...held.slice(2, at)].flatMap((x) => x.keys));
    const missing = N_WORDS - answered.size;
    const vn3 = fill(VN().VN3, { m: n(missing), n: n(N_WORDS) });
    const strips = stripsIn(p.env.tree);
    const s = strips.find((x) => flat(vtext(x)).includes(vn3)) || null;
    const sText = s ? flat(vtext(s)) : '';
    assert(s && sText.includes(w.X36) && sText.indexOf(w.X36) < sText.indexOf(vn3) && buttonNamed(s, w.X33), `NV17: a strip over the table reads "${w.X36}" (X36), then "${vn3}" (VN3: {m} the listed words with no mark, {n} the listed words), and "${w.X33}" (${STORY}, criterion 5; ${ADR} Decision 4, "The strips"); got ${strips.length} strip(s): ${show(strips.map((x) => flat(vtext(x))))}`);
    rendered(p, 'NV17 (after the failure)', first);
    const rows = bodyRows(p.env.tree);
    const cells = first.nodes.flatMap((x, i) => (x.kind === 'word' ? cellWrong(rows[i].cells[4], answered.has(x.tapestryKey) ? cellWant(G, x.tapestryKey) : { mark: null }) : emptyWrong(rows[i].cells[4])).map((m) => `${shownOf(x)}: ${m}`));
    assert(cells.length === 0, `NV17: the rows stay, and the marks of the page in view stay (${STORY}, criterion 5); ${cells.slice(0, 3).join('; ')}`);
    const h = heading(p.env.tree, VN().VN1);
    assert(choiceButtons(p.env.tree).length === 0 && h && !h.button, `NV17: no mark choices show, and the marks column carries no sort button (${STORY}, criterion 5: "no mark choices show"; "The sort on the marks column does not appear"); ${choiceButtons(p.env.tree).length} choice(s) ${show(choiceWords(p.env.tree))}, sort button ${h && h.button ? show(nameOf(h.button)) : 'none'}`);
    const before = held.length;
    await press(p, buttonNamed(s, w.X33), `"${w.X33}"`);
    await releaseAll(p, held);
    const again = held.slice(before).flatMap((x) => x.keys);
    const noMark = G.U.keysAsc.filter((k) => !answered.has(k));
    assert(again.length === new Set(again).size && show([...again].sort(byCodePoint)) === show(noMark), `NV17: "${w.X33}" checks again the ${n(missing)} words with no mark, each once, and no other (${STORY}, criterion 5: "which checks again the words with no mark"; ${ADR} Decision 4, retry()); it asked ${again.length} key(s), ${again.filter((k) => answered.has(k)).length} of them with a mark`);
    await until(p, () => countedChoices(p.env.tree), 60);
    assert(stripsIn(p.env.tree).length === 0 && show(choiceWords(p.env.tree)) === show(counted([N_NODES, N_PASS, N_FAIL, 0])), `NV17: once they land the strip goes and the choices show; ${stripsIn(p.env.tree).length} strip(s), choices ${show(choiceWords(p.env.tree))}`);
  });
});

test('NV18: an address that carries choice=fails&sort=marks keeps them while the check it started runs, and when that check fails settles to "All" and away from the marks sort, the address written with replace; no choice and no marks sort show', async () => {
  const held = [];
  await onNodes({ at: nodesAt('choice=fails&sort=marks'), answers: { checks: holdEach(held) } }, 'NV18', async (p) => {
    rendered(p, 'NV18', serverPage(p.G, {}));
    await asked(p, 'NV18');
    await until(p, () => reads(p, 'words').length > 0, 20);
    const kept = searchHere(p).get('choice') === 'fails' && searchHere(p).get('sort') === 'marks';
    assert(kept && reads(p, 'words').length > 0, `NV18: while the check the address started runs, the address keeps choice=fails&sort=marks (${ADR} Decision 4, "On mount"); at ${p.router.here()}, ${reads(p, 'words').length} list-words read(s)`);
    const writes = p.router.writes.length;
    await releaseAll(p, held, R500);
    await until(p, () => !searchHere(p).has('choice'), 20);
    const settled = p.router.writes.slice(writes).find((x) => !writtenParams(x).has('choice') && writtenParams(x).get('sort') !== 'marks' && x.options && x.options.replace === true);
    assert(settled && !searchHere(p).has('choice') && searchHere(p).get('sort') !== 'marks', `NV18: once the check of every word fails, the view settles to "All" and away from the marks sort, and the address follows, with replace (${STORY}, criterion 5: "An address that carried a mark choice or the marks sort settles to All, and the address follows"; ${ADR} Decision 4, "The strips"); writes ${show(p.router.writes.slice(writes))}, at ${p.router.here()}`);
    const h = heading(p.env.tree, VN().VN1);
    assert(choiceButtons(p.env.tree).length === 0 && h && !h.button && stripsIn(p.env.tree).length >= 1, `NV18: no choice and no marks sort show, and the strip stands (${STORY}, criterion 5); ${choiceButtons(p.env.tree).length} choice(s), sort button ${h && h.button ? 'shown' : 'none'}, ${stripsIn(p.env.tree).length} strip(s)`);
  });
});

// ── NV19 to NV21: the large graph, the gate and the files ────────────────────────────────────────────────────────

test('NV19: on a graph of more than 50,000 nodes, where list-nodes answers listed false with no labels, "Check every word" stands beside the label buttons over X244; once every word is checked "All" shows no count, and "Fails 610" lists its words in a table though the plain table cannot list; the marks sort under "All" lists the words alone', async () => {
  const w = W();
  await onNodes({ large: true }, 'NV19', async (p) => {
    const G = p.G;
    assert(textAt(p.env.tree, w.X244[0]) && bodyRows(p.env.tree).length === 0, `NV19: on a graph of more than 50,000 nodes with no label pressed, the table's place reads X244 "${w.X244[0]}", as tapestry-explorer-nodes #1 built it (ADR tapestry-explorer-nodes/0001 Amendment 3), the check this test makes first; got ${show(strings(p.env.tree).slice(0, 30))}`);
    checkButton(p, 'NV19');
    assert(labelButtons(tableCard(p.env.tree)).length === 12, `NV19: the button stands in the table card's head with the twelve label buttons (${ADR} Decision 4, "The button")`);
    await checkAll(p, 'NV19');
    const want = [bare(0), ...counted([0, N_PASS, N_FAIL, 0]).slice(1)];
    assert(show(choiceWords(p.env.tree)) === show(want), `NV19: once every word is checked, "All" shows no count, since list-nodes answers listed false with no labels, and each mark counts its words (${ADR} Decision 4, "The choices": "On a large graph that read answers listed false, and All shows no count"); want ${show(want)}, got ${show(choiceWords(p.env.tree))}`);
    const nodesBefore = reads(p, 'nodes').length;
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => flat(vtext(b)) === failsWords), `"${failsWords}"`);
    const fails = marksOrder(G, 'asc', 'fails').slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(fails), 40);
    const bad = markReadsWrong(p, nodesBefore, []);
    assert(show(names(p.env.tree)) === show(fails) && !textAt(p.env.tree, w.X244[0]) && !bad, `NV19: "${failsWords}" lists its words in a table, from the marks held in the page, though the plain table cannot list there (${ADR} Decision 4: "The mark views work on staging too, since they list held rows"; Amendment 1, point 6: one list-nodes read with limit=1 at most); got ${show(names(p.env.tree).slice(0, 3))}… (${names(p.env.tree).length} rows), X244 ${textAt(p.env.tree, w.X244[0]) ? 'still stands' : 'gone'}${bad ? `, ${bad}` : ''}`);
    const wantLine = markLine(1, N_FAIL, N_WORDS);
    await until(p, () => totalOf(p.env.tree) === wantLine, 20);
    assert(totalOf(p.env.tree) === wantLine, `NV19: on a large graph, where list-nodes gives no total with no label, {n} of the Fails total line is the word entries, every mark included: "${wantLine}" (${ADR} Amendment 1, point 6); it reads ${show(totalOf(p.env.tree))}`);
  });
  const held = [];
  await onNodes({ large: true, at: nodesAt('sort=marks'), answers: { checks: holdEach(held) } }, 'NV19 (the marks sort)', async (p) => {
    const G = p.G;
    await asked(p, 'NV19 (the marks sort)', 'an address that carries the marks sort starts the check of every word on mount, which asks graph check-nodes');
    const kept = searchHere(p).get('sort') === 'marks';
    assert(textAt(p.env.tree, w.X244[0]) && bodyRows(p.env.tree).length === 0 && choiceButtons(p.env.tree).length === 0 && kept, `NV19 (the marks sort): while the check the address started runs, the view is held in name order with no mark, so the table's place reads X244 "${w.X244[0]}" with no rows, as tapestry-explorer-nodes #1 built it; no choice row shows; and the address keeps sort=marks (${ADR} Amendment 1, point 7); got ${show(strings(p.env.tree).slice(0, 30))}, ${choiceButtons(p.env.tree).length} choice(s), at ${p.router.here()}`);
    await releaseAll(p, held);
    const order = marksOrder(G, 'asc').slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(order), 400);
    const tails = reads(p, 'nodes').filter((c) => c.query.get('words') === 'false');
    assert(show(names(p.env.tree)) === show(order) && totalOf(p.env.tree) === fill(w.X72, { a: '1', b: '25', n: n(N_WORDS) }) && tails.length > 0, `NV19: under "All", the marks sort lists the words alone, by mark, and the total line counts them, since the words=false read answers listed false (${ADR} Decision 4, "Stitched": "When it answers listed false ... the page holds the words alone and the total line counts them"); got ${show(names(p.env.tree).slice(0, 3))}… under ${show(totalOf(p.env.tree))}, ${tails.length} words=false read(s)`);
  });
});

test('NV20: a 401 or a 403 on graph check-nodes or graph list-words goes to the gate through onReadStatus', async () => {
  for (const [answer, status] of [[R401, 401], [R403, 403]]) {
    await onNodes({ answers: { checks: answer } }, `NV20 (check-nodes ${status})`, async (p) => {
      rendered(p, `NV20 (check-nodes ${status})`, serverPage(p.G, {}));
      await asked(p, `NV20 (check-nodes ${status})`);
      await until(p, () => p.status.includes(status), 10);
      assert(p.status.includes(status), `NV20: a ${status} on graph check-nodes goes to the gate: onReadStatus(${status}) (${ADR} Decision 4, step 4: "A 401 or a 403 goes to the gate through onReadStatus"); got ${show(p.status)}`);
    });
  }
  for (const [answer, status] of [[R401, 401], [R403, 403]]) {
    await onNodes({ answers: { words: answer } }, `NV20 (list-words ${status})`, async (p) => {
      rendered(p, `NV20 (list-words ${status})`, serverPage(p.G, {}));
      const b = checkButton(p, `NV20 (list-words ${status})`);
      await press(p, b, `"${VN().VN2}"`);
      await until(p, () => reads(p, 'words').length > 0 && p.status.includes(status), 20);
      assert(reads(p, 'words').length > 0 && p.status.includes(status), `NV20: a ${status} on graph list-words goes to the gate: onReadStatus(${status}) (${ADR} Decision 4, step 4); ${reads(p, 'words').length} list-words read(s), statuses ${show(p.status)}`);
    });
  }
});

test('NV21: the page\'s new files exist, ui/src/pages/explorer/useNodeMarks.js and src/lib/explorerNodeMarks.js, and MarkCell.jsx takes a `cell` prop; the Elements table\'s cells do not change (test/tapestry-explorer-marks.test.js, run beside this suite, is their guard)', () => {
  const wrong = [];
  const files = [['ui/src/pages/explorer/useNodeMarks.js', path.join(EXPLORER, 'useNodeMarks.js')], ['src/lib/explorerNodeMarks.js', MARKS_LIB]];
  const missing = files.filter(([, abs]) => !fs.existsSync(abs)).map(([rel]) => rel);
  if (missing.length) wrong.push(`${missing.join(' and ')} ${missing.length > 1 ? 'do' : 'does'} not exist (${ADR} Decision 4: "A new hook, ui/src/pages/explorer/useNodeMarks.js"; Amendment 1, point 1: "The mark rules get a module of their own: src/lib/explorerNodeMarks.js")`);
  const src = fs.readFileSync(path.join(EXPLORER, 'MarkCell.jsx'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const sig = src.match(/function\s+MarkCell\s*\(\s*\{([^}]*)\}/);
  const takesCell = (sig && /\bcell\b/.test(sig[1])) || /\bprops\.cell\b/.test(src);
  if (!takesCell) wrong.push(`MarkCell.jsx takes a cell prop, { mark, reasons, lines }, which it draws as it draws today's check (${ADR} Decision 4: "MarkCell.jsx gains a second way in: a cell prop"); its props read ${show(sig ? sig[1].trim() : null)}`);
  assert(wrong.length === 0, `NV21: ${wrong.join('; ')}`);
});

// ── NV22 to NV31: review round 1's findings ──────────────────────────────────────────────────────────────────────

const ROUND1 = 'review round 1';
const ZERO_RULE = `ADR tapestry-explorer-read/0002 Decision 5: "A choice whose count turns out 0 opens "All" ... the page then writes the address it shows, with replace"; ADR tapestry-explorer-read/0007 Amendment 3; ${ADR} Decision 4: the choices work "as in the Elements table"; ${ROUND1}, Blocking 1`;
const ALL_RULE = `${ADR} Decision 4: "all counts every node: the total of a list-nodes read with no labels, the one on screen when the view has no labels, else one more read with limit=1"; ${ROUND1}, Non-blocking 1`;
const textOf = (x) => flat(vtext(x));
const sortedEntries = (params) => [...params.entries()].sort((a, b) => byCodePoint(a[0], b[0]) || byCodePoint(a[1], b[1]));
/** The wrongs of a table that should show "All" after a mark choice whose count is 0 left it: "All" alone pressed, the
 *  rows `rows`, the total line `line`, and the address `left` (its parts in any order), written with replace and no
 *  choice (story 7's MK17). */
function settledWrong(p, counts, rows, left, line) {
  const wrong = [];
  const on = choiceButtons(p.env.tree).filter(pressed).map(textOf);
  const all1 = fill(W().X103[0], { n: n(counts[0]) });
  if (show(on) !== show([all1])) wrong.push(`"${all1}" alone is pressed; pressed ${show(on)}`);
  const got = names(p.env.tree);
  if (show(got) !== show(rows)) wrong.push(`the rows read ${show(rows.slice(0, 2))}… (${rows.length} on page 1); got ${got.length ? `${show(got.slice(0, 2))}…` : 'no row'} (${got.length})`);
  if (totalOf(p.env.tree) !== line) wrong.push(`the total line reads "${line}"; it reads ${show(totalOf(p.env.tree))}`);
  const here = searchHere(p);
  if (show(sortedEntries(here)) !== show(sortedEntries(new URLSearchParams(left)))) wrong.push(`the address reads ${show(left || '(no view part)')}: the choice leaves it and the sort stays; it reads ${show(here.toString())}`);
  const last = lastWrite(p);
  if (!(last && !writtenParams(last).has('choice') && last.options && last.options.replace === true)) wrong.push(`the page writes the address it shows, with replace; the last write is ${show(last)}`);
  return wrong;
}
/** The strip over the table that reads `words`, or null. */
const stripWith = (p, words) => stripsIn(p.env.tree).find((s) => textOf(s).includes(words)) || null;

test('NV22: once every word is checked, an address holding a mark choice whose count is 0 opens "All": ?choice=unchecked ("Could not be checked 0") shows every node by name, and ?choice=unchecked&sort=marks&dir=desc the stitched page by mark, Passes first; "All 29,708" alone is pressed, and the address is written again without the choice, with replace, the sort kept', async () => {
  const w = W();
  const counts = [N_NODES, N_PASS, N_FAIL, 0];
  const cases = [
    ['choice=unchecked', '', (G) => serverPage(G, {}).nodes.map(shownOf)],
    ['choice=unchecked&sort=marks&dir=desc', 'sort=marks&dir=desc', (G) => marksOrder(G, 'desc').slice(0, PAGE).map(shownOf)],
  ];
  for (const [search, left, rowsOf] of cases) {
    const where = `NV22 (?${search})`;
    await onNodes({ at: nodesAt(search) }, where, async (p) => {
      await until(p, () => countedChoices(p.env.tree), 400);
      assert(show(choiceWords(p.env.tree)) === show(counted(counts)), `${where}: the address starts the check of every word on mount, and once it ends the choices read ${show(counted(counts))}, "Could not be checked 0" among them: the check this test makes before the rule (NV10, NV16); got ${show(choiceWords(p.env.tree))}`);
      const rows = rowsOf(p.G);
      await until(p, () => show(names(p.env.tree)) === show(rows), 40);
      const wrong = settledWrong(p, counts, rows, left, fill(w.X72, { a: '1', b: '25', n: n(N_NODES) }));
      assert(wrong.length === 0, `${where}: "Could not be checked" has a count of 0, so the view opens "All": ${wrong.join('; ')} (${ZERO_RULE}; ${STORY}, criterion 4)`);
    });
  }
});

test('NV23: a mark choice held through a second "Check every word" whose count turns out 0 opens "All" once that check ends: "Fails 610" pressed, every failing word then made to pass, "Check every word" pressed again; while it runs the address keeps choice=fails and no choice row shows; once every word is checked again, "Fails 0" stands among the choices, "All 29,708" alone is pressed over every node by name, and the address is written without the choice, with replace', async () => {
  const w = W();
  const held = [];
  let holding = false;
  await onNodes({ answers: { checks: (call) => (holding ? holdEach(held)(call) : null) } }, 'NV23', async (p) => {
    const G = p.G;
    const opening = serverPage(G, {});
    rendered(p, 'NV23', opening);
    await checkAll(p, 'NV23');
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => textOf(b) === failsWords), `"${failsWords}"`);
    const fails = marksOrder(G, 'asc', 'fails');
    await until(p, () => show(names(p.env.tree)) === show(fails.slice(0, PAGE).map(shownOf)), 40);
    assert(searchHere(p).get('choice') === 'fails' && show(names(p.env.tree)) === show(fails.slice(0, PAGE).map(shownOf)), `NV23: "${failsWords}" lists the failing words and writes choice=fails, as NV12 pins; at ${p.router.here()}, rows ${show(names(p.env.tree).slice(0, 2))}…`);
    fails.forEach((row) => G.over.set(row.tapestryKey, [checkOf(C_WORD, PASSES)]));
    holding = true;
    await press(p, checkButton(p, 'NV23 (again)'), `"${VN().VN2}", again`);
    await until(p, () => held.length >= 1, 100);
    assert(held.length >= 1 && searchHere(p).get('choice') === 'fails' && choiceButtons(p.env.tree).length === 0, `NV23: while the second check runs, the choice is held: the address keeps choice=fails and no choice row shows (${ADR} Amendment 1, points 7 and 8); ${held.length} request(s) held, at ${p.router.here()}, choices ${show(choiceWords(p.env.tree))}`);
    holding = false;
    await releaseAll(p, held);
    const counts = [N_NODES, N_WORDS, 0, 0];
    await until(p, () => show(choiceWords(p.env.tree)) === show(counted(counts)), 400);
    assert(show(choiceWords(p.env.tree)) === show(counted(counts)), `NV23: once every word is checked again, every word passes, so the choices read ${show(counted(counts))}; got ${show(choiceWords(p.env.tree))}`);
    const rows = opening.nodes.map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(rows), 40);
    const wrong = settledWrong(p, counts, rows, '', fill(w.X72, { a: '1', b: '25', n: n(N_NODES) }));
    assert(wrong.length === 0, `NV23: the held choice "Fails" turned out to have a count of 0, so the view opens "All": ${wrong.join('; ')} (${ZERO_RULE}: a choice held while the marks arrived, whose count is then 0, opens All)`);
  });
});

test('NV24: "All" counts every node, also with labels pressed: opened at ?label=ConceptHeader, once every word is checked "All 29,708", from one list-nodes count read with no labels; under "Fails" with ConceptHeader pressed "All 29,708" stays, over "8 of 41 nodes · nodes with ConceptHeader", and the only list-nodes reads are one count read with the labels and one with none; on a large graph "All" shows no count, a label pressed or not', async () => {
  const w = W();
  const want = counted([N_NODES, N_PASS, N_FAIL, 0]);
  await onNodes({ at: nodesAt('label=ConceptHeader') }, 'NV24 (?label=ConceptHeader)', async (p) => {
    rendered(p, 'NV24 (?label=ConceptHeader)', serverPage(p.G, { labels: ['ConceptHeader'] }));
    await checkAll(p, 'NV24 (?label=ConceptHeader)');
    await until(p, () => show(choiceWords(p.env.tree)) === show(want), 20);
    const noLabels = reads(p, 'nodes').filter((c) => countRead(c) && c.query.getAll('labels').length === 0);
    assert(show(choiceWords(p.env.tree)) === show(want) && noLabels.length >= 1, `NV24: under "All" with ConceptHeader pressed, "All" counts every node, 29,708, from one more list-nodes read with limit=1, no labels, no filter, no words and pov=everyone (${ALL_RULE}); the choices read ${show(choiceWords(p.env.tree))}, after ${noLabels.length} such read(s)`);
  });
  await onNodes({}, 'NV24 ("Fails" with ConceptHeader)', async (p) => {
    const G = p.G;
    rendered(p, 'NV24 ("Fails" with ConceptHeader)', serverPage(G, {}));
    await checkAll(p, 'NV24 ("Fails" with ConceptHeader)');
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => textOf(b) === failsWords), `"${failsWords}"`);
    const fails = marksOrder(G, 'asc', 'fails');
    await until(p, () => show(names(p.env.tree)) === show(fails.slice(0, PAGE).map(shownOf)), 40);
    const from = reads(p, 'nodes').length;
    await press(p, labelButton(p.env.tree, 'ConceptHeader'), 'the label ConceptHeader');
    const headed = fails.filter((x) => x.labels.includes('ConceptHeader')).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(headed), 40);
    const line = markLine(1, headed.length, serverPage(G, { labels: ['ConceptHeader'] }).total, ['ConceptHeader']);
    await until(p, () => totalOf(p.env.tree) === line && show(choiceWords(p.env.tree)) === show(want), 20);
    assert(show(choiceWords(p.env.tree)) === show(want), `NV24: under "Fails" with ConceptHeader pressed, "All" still counts every node: the choices read ${show(want)} (${ALL_RULE}); they read ${show(choiceWords(p.env.tree))}`);
    assert(totalOf(p.env.tree) === line, `NV24: the total line keeps Amendment 1 point 6, {n} the list-nodes total for the view's labels: "${line}"; it reads ${show(totalOf(p.env.tree))}`);
    const bad = markReadsWrong(p, from, ['ConceptHeader']);
    assert(!bad, `NV24 ("Fails" with ConceptHeader): ${bad} (${ADR} Amendment 1, point 6; ${ALL_RULE})`);
  });
  await onNodes({ large: true }, 'NV24 (large graph)', async (p) => {
    const G = p.G;
    assert(textAt(p.env.tree, w.X244[0]), `NV24 (large graph): the table's place reads X244 first, as tapestry-explorer-nodes #1 built it; got ${show(strings(p.env.tree).slice(0, 20))}`);
    await checkAll(p, 'NV24 (large graph)');
    const bareAll = [bare(0), ...want.slice(1)];
    assert(show(choiceWords(p.env.tree)) === show(bareAll), `NV24 (large graph): with no label "All" shows no count, as NV19 pins; got ${show(choiceWords(p.env.tree))}`);
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'the label NostrEventTag');
    const data = serverPage(G, { labels: ['NostrEventTag'] });
    await until(p, () => show(names(p.env.tree)) === show(data.nodes.map(shownOf)), 40);
    rendered(p, 'NV24 (large graph, NostrEventTag)', data);
    await until(p, () => show(choiceWords(p.env.tree)) === show(bareAll), 20);
    assert(show(choiceWords(p.env.tree)) === show(bareAll), `NV24 (large graph): with NostrEventTag pressed, "All" still counts every node, which a large graph does not list (the count read with no labels answers listed false), so "All" shows no count: ${show(bareAll)} (${ALL_RULE}; ${ADR} Decision 4: "On a large graph that read answers listed false, and All shows no count"); got ${show(choiceWords(p.env.tree))}`);
  });
});

test('NV25: when the check of every word ends with no mark in, the strip\'s second line is X37, not VN3: list-words failing on its first page, before any total, and every check-nodes request of the run failing; "Try again" then goes on to every mark', async () => {
  const w = W();
  const vn3Lead = VN().VN3.split('{m}')[0].trim();
  const why = `as explorerConcept.js's stripLine gives the Elements table when no mark arrived (${ROUND1}, Non-blocking 2)`;
  const stripWrong = (p) => {
    const s = stripWith(p, w.X36);
    if (!s) return [null, `no strip reads "${w.X36}" (X36); the strips read ${show(stripsIn(p.env.tree).map(textOf))}`];
    const t = textOf(s);
    const wrong = [];
    if (!(t.includes(w.X37) && t.indexOf(w.X36) < t.indexOf(w.X37))) wrong.push(`its second line reads "${w.X37}" (X37)`);
    if (t.includes(vn3Lead)) wrong.push(`it holds no VN3 line ("${vn3Lead} …"), whose counts mean nothing when no word has a mark`);
    if (!buttonNamed(s, w.X33)) wrong.push(`it holds "${w.X33}"`);
    return [s, wrong.length ? `${wrong.join('; ')}; it reads ${show(t)}` : null];
  };
  await onNodes({ answers: { words: [R500, null] } }, 'NV25 (list-words fails first)', async (p) => {
    rendered(p, 'NV25 (list-words fails first)', serverPage(p.G, {}));
    await asked(p, 'NV25 (list-words fails first)');
    await marksShown(p);
    await press(p, checkButton(p, 'NV25 (list-words fails first)'), `"${VN().VN2}"`);
    await until(p, () => stripsIn(p.env.tree).length > 0, 20);
    const [s, bad] = stripWrong(p);
    assert(!bad, `NV25: list-words failed on its first page, so no total came and no word has a mark: the strip reads X36, then X37, with "${w.X33}", ${why}; ${bad}`);
    await press(p, buttonNamed(s, w.X33), `"${w.X33}"`);
    await until(p, () => countedChoices(p.env.tree), 400);
    assert(countedChoices(p.env.tree) && !stripWith(p, w.X36), `NV25: "${w.X33}" reads list-words again and goes on to every mark (${ADR} Decision 4, retry); the choices read ${show(choiceWords(p.env.tree))}, strips ${show(stripsIn(p.env.tree).map(textOf))}`);
  });
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV25 (every request fails)', async (p) => {
    rendered(p, 'NV25 (every request fails)', serverPage(p.G, {}));
    await asked(p, 'NV25 (every request fails)');
    await marksShown(p);
    await press(p, checkButton(p, 'NV25 (every request fails)'), `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 3, 100);
    assert(held.length === 3, `NV25: three check-nodes requests are on their way at once (${ADR} Decision 4); ${held.length} are`);
    for (const x of held.slice(0, 3)) await release(p, x, R500);
    await calm(p);
    assert(held.length === 3, `NV25: no request starts after a failure (${ADR} Decision 4, step 3); ${held.length - 3} new request(s)`);
    const [, bad] = stripWrong(p);
    assert(!bad, `NV25: every check-nodes request of the run failed, so no listed word has a mark: the strip reads X36, then X37, with "${w.X33}", ${why}; ${bad}`);
  });
});

test('NV26: a word whose answered entry holds no check (word true, checks []) has an empty fifth cell, as a node that is not a word has: no "No mark", no "Checking…", no pill', async () => {
  const G = makeGraph();
  const k = keyNamed(G, ROVER);
  G.over.set(k, []);
  await onNodes({ graph: G }, 'NV26', async (p) => {
    rendered(p, 'NV26', serverPage(G, {}));
    await asked(p, 'NV26');
    await marksShown(p);
    const entry = G.entryOf(k);
    assert(entry.word === true && entry.checks.length === 0, `NV26 (the fake): Rover's entry is a word with no check; got ${show([entry.word, entry.checks])}`);
    const asks = reads(p, 'checks').filter((c) => c.done && c.query.getAll('nodes').includes(k));
    assert(asks.length >= 1, `NV26: the page asked check-nodes for Rover's key and the answer landed; ${asks.length} answered request(s) held it`);
    const wrong = emptyWrong(cellNamed(p, ROVER));
    assert(wrong.length === 0, `NV26: Rover's entry came back as a word with no check: it has no validation node, so nothing to check, and its cell is empty (${ADR} Decision 6: "A word with no check has no validation node ... null, and its cell is empty, as a node that is not a word is"; ${ROUND1}, Non-blocking 3); ${wrong.join('; ')}`);
    const stop = cellWrong(cellNamed(p, STOP), cellWant(G, keyNamed(G, STOP)));
    assert(stop.length === 0, `NV26: the other words keep their marks; ${STOP}: ${stop.join('; ')}`);
  });
});

test('NV27: after a failed check of every word, a word whose mark is still on its way reads "Checking…": the run\'s first request (page 1\'s words) fails, page 1\'s words read "No mark"; page 2, shown next, asks for its words and is held, and they read "Checking…" until it lands, then their marks', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV27', async (p) => {
    const G = p.G;
    const first = serverPage(G, {});
    rendered(p, 'NV27', first);
    await asked(p, 'NV27');
    await marksShown(p);
    await press(p, checkButton(p, 'NV27'), `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 3, 100);
    const screen = wordKeysOf(first);
    assert(held.length >= 1 && show(held[0].keys.slice(0, screen.length)) === show(screen), `NV27: the run's first request starts with page 1's word keys, as NV8 pins; its first keys are ${show(held[0] ? held[0].keys.slice(0, 3) : null)}`);
    await release(p, held[0], R500);
    await until(p, () => !!stripWith(p, w.X36), 20);
    const rows1 = bodyRows(p.env.tree);
    const noMark = first.nodes.flatMap((x, i) => (x.kind === 'word' ? cellWrong(rows1[i] && rows1[i].cells[4], { mark: null }).map((m) => `${shownOf(x)}: ${m}`) : []));
    assert(stripWith(p, w.X36) && noMark.length === 0, `NV27: page 1's words, whose own request failed, read "${w.X39}" under the strip X36 (${STORY}, criterion 2); ${noMark.slice(0, 3).join('; ') || 'no strip reads X36'}`);
    const before = held.length;
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page2 = serverPage(G, { page: 2 });
    await until(p, () => show(names(p.env.tree)) === show(page2.nodes.map(shownOf)), 20);
    rendered(p, 'NV27 (page 2)', page2);
    await until(p, () => held.length > before, 20);
    const ask = held[before];
    const askWrong = ask ? requestWrong(ask.call, wordKeysOf(page2)) : ['no request went out'];
    assert(askWrong.length === 0, `NV27: page 2's words have no entry and none on its way, so the page in view asks for them (${ADR} Decision 4, "The page in view"); ${askWrong.join('; ')}`);
    const rows2 = bodyRows(p.env.tree);
    const checking = page2.nodes.flatMap((x, i) => (x.kind === 'word' ? checkingWrong(rows2[i] && rows2[i].cells[4]).map((m) => `${shownOf(x)}: ${m}`) : []));
    assert(checking.length === 0, `NV27: page 2's words, whose request is on its way, read "${w.X104[0]}" until it lands, though the check of every word failed: "${w.X39}" is only for a mark that could not be worked out (${STORY}, criterion 2; ${ROUND1}, Non-blocking 4); ${checking.slice(0, 3).join('; ')}`);
    await release(p, ask);
    const rows3 = bodyRows(p.env.tree);
    const done = page2.nodes.flatMap((x, i) => (x.kind === 'word' ? cellWrong(rows3[i] && rows3[i].cells[4], cellWant(G, x.tapestryKey)).map((m) => `${shownOf(x)}: ${m}`) : []));
    assert(done.length === 0, `NV27: once page 2's request lands, its words show their marks; ${done.slice(0, 3).join('; ')}`);
    await releaseAll(p, held);
  });
});

test('NV28: while the check of every word runs, "Check every word" stays reachable: it carries aria-disabled="true" and not the disabled attribute, so it keeps focus, and a press does nothing: no list-words read and no check-nodes request', async () => {
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV28', async (p) => {
    rendered(p, 'NV28', serverPage(p.G, {}));
    await asked(p, 'NV28');
    await marksShown(p);
    await press(p, checkButton(p, 'NV28'), `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 1, 100);
    const b = buttonNamed(tableCard(p.env.tree), VN().VN2);
    assert(b && b.props.disabled !== true && String(b.props['aria-disabled']) === 'true', `NV28: while the check runs, "${VN().VN2}" carries aria-disabled="true" and not disabled, so a keyboard or screen-reader user keeps it in focus, as ExplorerTable keeps an unusable choice reachable (${ROUND1}, Non-blocking 5); it carries disabled ${show(b && b.props.disabled)}, aria-disabled ${show(b && b.props['aria-disabled'])}`);
    const lw = reads(p, 'words').length;
    const ck = reads(p, 'checks').length;
    if (typeof b.props.onClick === 'function') await press(p, b, `"${VN().VN2}" while it runs`);
    const still = buttonNamed(tableCard(p.env.tree), VN().VN2);
    assert(reads(p, 'words').length === lw && reads(p, 'checks').length === ck && still && isOff(still), `NV28: a press while it runs does nothing: no list-words read, no check-nodes request, and the check goes on; ${reads(p, 'words').length - lw} list-words read(s), ${reads(p, 'checks').length - ck} check-nodes request(s)`);
    await releaseAll(p, held);
  });
});

test('NV29: a check-nodes request of an earlier run that fails after "Check every word" is pressed again does not fail the new run: the first run fails while two of its requests are still on their way, the button is pressed again, one of those two then fails, and the new run goes on to every mark', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV29', async (p) => {
    rendered(p, 'NV29', serverPage(p.G, {}));
    await asked(p, 'NV29');
    await marksShown(p);
    await press(p, checkButton(p, 'NV29'), `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 3, 100);
    assert(held.length === 3, `NV29: three check-nodes requests are on their way at once (${ADR} Decision 4); ${held.length} are`);
    await release(p, held[0], R500);
    await until(p, () => !!stripWith(p, w.X36), 20);
    const b = checkButton(p, 'NV29 (after the first run failed)');
    assert(stripWith(p, w.X36) && !isOff(b), `NV29: the first run failed, so its strip stands and "${VN().VN2}" can be pressed again (${ADR} Decision 4: it cannot be pressed only while state is checking); strips ${show(stripsIn(p.env.tree).map(textOf))}`);
    const lw = reads(p, 'words').length;
    await press(p, b, `"${VN().VN2}", again`);
    await until(p, () => reads(p, 'words').slice(lw).filter((c) => c.done).length >= 16 && held.length >= 4, 100);
    assert(held.length >= 4 && !held[1].done && !held[2].done && !stripWith(p, w.X36), `NV29: the new run started, its strip gone, while two of the first run's requests are still on their way; ${held.length} request(s), strips ${show(stripsIn(p.env.tree).map(textOf))}`);
    await release(p, held[1], R500);
    await calm(p);
    const fullStrip = stripWith(p, w.X36);
    const bb = buttonNamed(tableCard(p.env.tree), VN().VN2);
    assert(!fullStrip && bb && isOff(bb), `NV29: a request of the first run that fails after the new run started does not end the new run: no strip reads "${w.X36}", and "${VN().VN2}" still cannot be pressed while it checks (${ADR} Decision 4; ${ROUND1}, Non-blocking 6: a stale run's failure is ignored); ${fullStrip ? `a strip reads ${show(textOf(fullStrip))}` : 'no strip'}, the button ${bb ? (isOff(bb) ? 'cannot be pressed' : 'can be pressed') : 'is gone'}`);
    await releaseAll(p, held);
    await until(p, () => countedChoices(p.env.tree), 400);
    assert(show(choiceWords(p.env.tree)) === show(counted([N_NODES, N_PASS, N_FAIL, 0])) && !stripWith(p, w.X36), `NV29: the new run goes on to every mark; the choices read ${show(choiceWords(p.env.tree))}, strips ${show(stripsIn(p.env.tree).map(textOf))}`);
  });
});

test('NV30: a failed page request that frees a place lets the page in view\'s keys waiting for one go out at once: pages 1, 2 and 3 each ask and are held, page 4 is shown with no place left, page 1\'s request fails, and page 4\'s word keys go out in one request before pages 2 and 3 land', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: holdEach(held) } }, 'NV30', async (p) => {
    const G = p.G;
    rendered(p, 'NV30', serverPage(G, {}));
    await asked(p, 'NV30');
    for (const page of [2, 3, 4]) {
      await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}" to page ${page}`);
      const data = serverPage(G, { page });
      await until(p, () => show(names(p.env.tree)) === show(data.nodes.map(shownOf)), 20);
      rendered(p, `NV30 (page ${page})`, data);
    }
    await calm(p);
    assert(held.length === 3 && p.f.open === 3, `NV30: pages 1, 2 and 3 each sent one request, all three held, and page 4 waits for a place: at most three on their way (${ADR} Decision 4); ${held.length} request(s), ${p.f.open} on their way`);
    const page4 = wordKeysOf(serverPage(G, { page: 4 }));
    await release(p, held[0], R500);
    await until(p, () => held.length > 3, 10);
    const next = held[3];
    const wrong = next ? requestWrong(next.call, page4) : ['no request went out'];
    assert(wrong.length === 0, `NV30: page 1's request failed, which frees a place, so page 4's word keys, waiting for one, are asked at once, before pages 2 and 3 land (${ADR} Decision 4: the page in view asks for the rows on screen with no entry and none on its way; ${ROUND1}, Non-blocking 6: a failed page request sends what waits); ${wrong.join('; ')}`);
    await releaseAll(p, held);
  });
});

test('NV31: a failed count read shows X35 with "Try again", as a failed tail read does, and "Try again" reads it again: the read with the view\'s labels under "Fails" with ConceptHeader pressed ({n} of the total line), and the read with no labels under "All" opened at ?label=ConceptHeader ("All")', async () => {
  const w = W();
  const why = `as a failed tail read's does (${ADR} Decision 4, "The strips"; ${ROUND1}, Non-blocking 7)`;
  /** list-nodes answers: a 500 for the first count read that `match` takes, the fake's own otherwise. */
  const failFirst = (match) => {
    let done = false;
    return (call) => {
      if (!done && countRead(call) && match(call)) { done = true; return R500; }
      return null;
    };
  };
  await onNodes({ answers: { nodes: failFirst((c) => show(c.query.getAll('labels')) === show(['ConceptHeader'])) } }, 'NV31 ({n})', async (p) => {
    const G = p.G;
    rendered(p, 'NV31 ({n})', serverPage(G, {}));
    await checkAll(p, 'NV31 ({n})');
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => textOf(b) === failsWords), `"${failsWords}"`);
    const fails = marksOrder(G, 'asc', 'fails');
    await until(p, () => show(names(p.env.tree)) === show(fails.slice(0, PAGE).map(shownOf)), 40);
    const from = reads(p, 'nodes').length;
    await press(p, labelButton(p.env.tree, 'ConceptHeader'), 'the label ConceptHeader');
    const headed = fails.filter((x) => x.labels.includes('ConceptHeader')).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(headed), 40);
    await until(p, () => !!stripWith(p, w.X35), 20);
    const failed = reads(p, 'nodes').slice(from).filter((c) => countRead(c) && c.status === 500);
    const s = stripWith(p, w.X35);
    assert(s && buttonNamed(s, w.X33), `NV31: the count read with ConceptHeader, which learns {n}, ${failed.length ? 'failed (500)' : 'did not fail: no such read went out'}; a strip reads "${w.X35}" (X35) with "${w.X33}", ${why}; strips ${show(stripsIn(p.env.tree).map(textOf))}, the total line ${show(totalOf(p.env.tree))}`);
    const n0 = reads(p, 'nodes').length;
    await press(p, buttonNamed(s, w.X33), `"${w.X33}"`);
    const line = markLine(1, headed.length, serverPage(G, { labels: ['ConceptHeader'] }).total, ['ConceptHeader']);
    await until(p, () => totalOf(p.env.tree) === line && !stripWith(p, w.X35), 20);
    const again = reads(p, 'nodes').slice(n0).filter((c) => countRead(c) && show(c.query.getAll('labels')) === show(['ConceptHeader']));
    assert(again.length >= 1 && totalOf(p.env.tree) === line && !stripWith(p, w.X35), `NV31: "${w.X33}" reads the count again, the strip goes, and the total line reads "${line}"; ${again.length} read(s) again, the line ${show(totalOf(p.env.tree))}, ${stripWith(p, w.X35) ? 'the strip stays' : 'no strip'}`);
  });
  await onNodes({ at: nodesAt('label=ConceptHeader'), answers: { nodes: failFirst((c) => c.query.getAll('labels').length === 0) } }, 'NV31 ("All")', async (p) => {
    const G = p.G;
    rendered(p, 'NV31 ("All")', serverPage(G, { labels: ['ConceptHeader'] }));
    await checkAll(p, 'NV31 ("All")');
    await until(p, () => !!stripWith(p, w.X35), 20);
    const noLabels = reads(p, 'nodes').filter((c) => countRead(c) && c.query.getAll('labels').length === 0);
    const s = stripWith(p, w.X35);
    assert(s && buttonNamed(s, w.X33), `NV31: under "All" with ConceptHeader pressed, the count read with no labels, which learns "All", ${noLabels.length ? `failed (${show(noLabels.map((c) => c.status))})` : 'never went out'}; a strip reads "${w.X35}" (X35) with "${w.X33}", ${why}; strips ${show(stripsIn(p.env.tree).map(textOf))}, the choices ${show(choiceWords(p.env.tree))}`);
    const n0 = reads(p, 'nodes').length;
    await press(p, buttonNamed(s, w.X33), `"${w.X33}"`);
    const want = counted([N_NODES, N_PASS, N_FAIL, 0]);
    await until(p, () => show(choiceWords(p.env.tree)) === show(want) && !stripWith(p, w.X35), 20);
    const again = reads(p, 'nodes').slice(n0).filter((c) => countRead(c) && c.query.getAll('labels').length === 0);
    assert(again.length >= 1 && show(choiceWords(p.env.tree)) === show(want) && !stripWith(p, w.X35), `NV31: "${w.X33}" reads the count again, the strip goes, and the choices read ${show(want)}; ${again.length} read(s) again, the choices ${show(choiceWords(p.env.tree))}, ${stripWith(p, w.X35) ? 'the strip stays' : 'no strip'}`);
  });
});

// ── NV32 to NV35: review round 2's findings ──────────────────────────────────────────────────────────────────────

const ROUND2 = 'review round 2';
/** The marks strips' rule (review round 2, R2-N1): the page strip stands only while a word on screen has no mark because
 *  its own request failed. */
const PAGE_STRIP_RULE = `${STORY}, criterion 2: the strip stands "when the marks of a page cannot be worked out"; ${ROUND2}, R2-N1: the page strip stands only while a word on screen has no mark because its own request failed`;
/** What each word row of `data` reads in its fifth cell: its wrongs against `want(key)` ('checking', or cellWrong's want). */
function pageCellsWrong(p, data, want) {
  const rows = bodyRows(p.env.tree);
  return data.nodes.flatMap((x, i) => {
    if (x.kind !== 'word') return [];
    const cell = rows[i] && rows[i].cells[4];
    const wt = want(x.tapestryKey);
    return (wt === 'checking' ? checkingWrong(cell) : cellWrong(cell, wt)).map((m) => `${shownOf(x)}: ${m}`);
  });
}

test('NV32: after the check of every word fails, the page in view still gets its marks with nothing pressed: three full requests are on their way, page 2 is shown and its request waits for a place, the three then fail, and page 2\'s word keys go out in one request; its cells read "Checking…" until it lands, then their marks ("No mark" when it fails), and no request of the full job follows', async () => {
  const w = W();
  /** The path both cases share, up to page 2's request: returns { page2, ask }, `ask` the held request page 2 sent. */
  const toPage2 = async (p, held, where) => {
    const G = p.G;
    rendered(p, where, serverPage(G, {}));
    await asked(p, where);
    await marksShown(p);
    await press(p, checkButton(p, where), `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 3, 100);
    assert(held.length === 3 && p.f.open === 3, `${where}: three check-nodes requests of the full check are on their way at once (${ADR} Decision 4), the check this test makes first; ${held.length} request(s), ${p.f.open} on their way`);
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page2 = serverPage(G, { page: 2 });
    await until(p, () => show(names(p.env.tree)) === show(page2.nodes.map(shownOf)), 20);
    rendered(p, `${where} (page 2)`, page2);
    await calm(p);
    const keys2 = wordKeysOf(page2);
    const inBatches = held.slice(0, 3).some((x) => x.keys.some((k) => keys2.includes(k)));
    assert(keys2.length === PAGE && held.length === 3 && !inBatches, `${where}: page 2's ${PAGE} word keys are in none of the three requests, and with no place left its own request waits: at most three on their way (${ADR} Decision 4); ${held.length} request(s), page 2's keys ${inBatches ? 'among them' : 'not among them'}`);
    const waiting = pageCellsWrong(p, page2, () => 'checking');
    assert(waiting.length === 0, `${where}: while page 2's request waits for a place, its words read "${w.X104[0]}" (${STORY}, criterion 2); ${waiting.slice(0, 3).join('; ')}`);
    for (const x of held.slice(0, 3)) { x.h.release(R500); x.done = true; }
    await calm(p);
    await until(p, () => held.length > 3, 20);
    for (let i = 0; i < 3; i++) await calm(p);
    const asks = held.slice(3);
    const wrong = asks.length ? requestWrong(asks[0].call, keys2) : ['no request went out'];
    const rowsNow = bodyRows(p.env.tree);
    const cells = [...new Set(page2.nodes.map((x, i) => (x.kind === 'word' && rowsNow[i] && rowsNow[i].cells[4] ? textOf(rowsNow[i].cells[4]) : null)).filter((t) => t !== null))];
    assert(asks.length === 1 && wrong.length === 0, `${where}: once the three full requests failed, places are free and page 2's word keys wait for one, so they go out in one request with nothing pressed, page 2's words alone (${STORY}, criterion 2: "the marks of its words are worked out on that visit, with nothing to press"; ${ROUND2}, R2-B1: a failed full request frees its place for the page in view's request, which is a job of its own); ${asks.length} request(s) after the failures: ${wrong.join('; ')}; ${p.f.open} on their way, page 2's cells reading ${show(cells)}`);
    return { page2, ask: asks[0] };
  };
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV32 (it lands)', async (p) => {
    const G = p.G;
    const { page2, ask } = await toPage2(p, held, 'NV32 (it lands)');
    const checking = pageCellsWrong(p, page2, () => 'checking');
    assert(checking.length === 0, `NV32: while page 2's request is on its way, its words read "${w.X104[0]}", never "${w.X39}" (${STORY}, criterion 2; ${ROUND1}, Non-blocking 4); ${checking.slice(0, 3).join('; ')}`);
    await release(p, ask);
    for (let i = 0; i < 3; i++) await calm(p);
    const done = pageCellsWrong(p, page2, (k) => cellWant(G, k));
    assert(done.length === 0, `NV32: once page 2's request lands, its words show their marks (${STORY}, criterion 2); ${done.slice(0, 3).join('; ')}`);
    assert(held.length === 4 && stripWith(p, w.X36), `NV32: the full check stays failed with nothing pressed: no request of the full job starts after its failure, as NV17 and NV25 pin, and its strip still reads "${w.X36}" (${ADR} Decision 4, step 3; ${STORY}, criterion 5); ${held.length - 4} more request(s), strips ${show(stripsIn(p.env.tree).map(textOf))}`);
  });
  const held2 = [];
  await onNodes({ answers: { checks: [null, holdEach(held2)] } }, 'NV32 (it fails)', async (p) => {
    const { page2, ask } = await toPage2(p, held2, 'NV32 (it fails)');
    await release(p, ask, R500);
    for (let i = 0; i < 3; i++) await calm(p);
    const noMark = pageCellsWrong(p, page2, () => ({ mark: null }));
    assert(noMark.length === 0, `NV32: when page 2's own request fails too, its words read "${w.X39}" (${STORY}, criterion 2); ${noMark.slice(0, 3).join('; ')}`);
    assert(held2.length === 4, `NV32: after page 2's request fails no request starts, of the full job or of the page (${ADR} Decision 4, step 3); ${held2.length - 4} more request(s)`);
  });
});

test('NV33: the page strip goes when no word on screen lacks its mark through a failed request: opened at page 122, its request fails and the strip stands (X36, X37, "Try again"); the reader goes to page 123, which holds no word, and no strip reads X36 or X37 there', async () => {
  const w = W();
  await onNodes({ at: nodesAt('page=122'), answers: { checks: [R500, null] } }, 'NV33', async (p) => {
    const G = p.G;
    const page122 = serverPage(G, { page: 122 });
    rendered(p, 'NV33', page122);
    await asked(p, 'NV33');
    await until(p, () => !!stripWith(p, w.X36), 30);
    const s = stripWith(p, w.X36);
    const failed = reads(p, 'checks').filter((c) => c.status === 500).length;
    assert(wordKeysOf(page122).length > 0 && failed === 1 && s && textOf(s).includes(w.X37) && buttonNamed(s, w.X33), `NV33: page 122 holds words, its check-nodes request failed, and the strip stands: X36, then X37, with "${w.X33}", as NV7 pins, the check this test makes first; ${wordKeysOf(page122).length} word(s), ${failed} failed request(s), strips ${show(stripsIn(p.env.tree).map(textOf))}`);
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page123 = serverPage(G, { page: 123 });
    await until(p, () => show(names(p.env.tree)) === show(page123.nodes.map(shownOf)), 20);
    rendered(p, 'NV33 (page 123)', page123);
    assert(wordKeysOf(page123).length === 0, `NV33 (the fake): page 123 holds no word; it holds ${wordKeysOf(page123).length}`);
    for (let i = 0; i < 3; i++) await calm(p);
    const stays = stripWith(p, w.X36) || stripWith(p, w.X37);
    assert(!stays, `NV33: page 123 holds no word, so no word on screen lacks its mark, and the page strip goes: no strip reads "${w.X36}" (X36) or "${w.X37}" (X37) (${PAGE_STRIP_RULE}); a strip reads ${show(stays ? textOf(stays) : null)}, and its "${w.X33}" would ask for nothing`);
  });
});

test('NV34: the page strip goes once every mark is in: the check of every word fails, page 2\'s own request then fails and its words read "No mark", and the full strip\'s "Try again" runs to the end with every mark in, page 2\'s among them; then no strip reads X36 or "The rows are complete. Only the marks are missing." (X37)', async () => {
  const w = W();
  const held = [];
  await onNodes({ answers: { checks: [null, holdEach(held)] } }, 'NV34', async (p) => {
    const G = p.G;
    rendered(p, 'NV34', serverPage(G, {}));
    await asked(p, 'NV34');
    await marksShown(p);
    await press(p, checkButton(p, 'NV34'), `"${VN().VN2}"`);
    await until(p, () => reads(p, 'words').filter((c) => c.done).length >= 16 && held.length >= 3, 100);
    assert(held.length === 3, `NV34: three check-nodes requests are on their way at once (${ADR} Decision 4); ${held.length} are`);
    await release(p, held[0], R500);
    await release(p, held[1]);
    await release(p, held[2]);
    await until(p, () => !!stripWith(p, w.X36), 20);
    assert(stripWith(p, w.X36) && held.length === 3, `NV34: the full check failed: its strip reads "${w.X36}", and no request starts after the failure (${ADR} Decision 4, step 3); strips ${show(stripsIn(p.env.tree).map(textOf))}, ${held.length - 3} new request(s)`);
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const page2 = serverPage(G, { page: 2 });
    await until(p, () => show(names(p.env.tree)) === show(page2.nodes.map(shownOf)), 20);
    rendered(p, 'NV34 (page 2)', page2);
    await until(p, () => held.length >= 4, 20);
    const ask = held[3];
    const askWrong = ask ? requestWrong(ask.call, wordKeysOf(page2)) : ['no request went out'];
    assert(askWrong.length === 0, `NV34: page 2 asks for its words (${ADR} Decision 4, "The page in view"); ${askWrong.join('; ')}`);
    await release(p, ask, R500);
    for (let i = 0; i < 3; i++) await calm(p);
    const noMark = pageCellsWrong(p, page2, () => ({ mark: null }));
    const s = stripWith(p, w.X36);
    assert(noMark.length === 0 && s && buttonNamed(s, w.X33), `NV34: page 2's own request failed, so its words read "${w.X39}" under a strip reading "${w.X36}" with "${w.X33}" (${STORY}, criteria 2 and 5); ${noMark.slice(0, 3).join('; ') || `strips ${show(stripsIn(p.env.tree).map(textOf))}`}`);
    await press(p, buttonNamed(s, w.X33), `"${w.X33}" (the full check's)`);
    await releaseAll(p, held);
    await until(p, () => countedChoices(p.env.tree), 400);
    for (let i = 0; i < 3; i++) await calm(p);
    const want = counted([N_NODES, N_PASS, N_FAIL, 0]);
    const done = pageCellsWrong(p, page2, (k) => cellWant(G, k));
    assert(show(choiceWords(p.env.tree)) === show(want) && done.length === 0, `NV34: "${w.X33}" goes on to every mark, page 2's among them (${STORY}, criterion 5; ${ADR} Decision 4, retry()); the choices read ${show(choiceWords(p.env.tree))}; ${done.slice(0, 3).join('; ')}`);
    const stays = stripWith(p, w.X36) || stripWith(p, w.X37);
    assert(!stays, `NV34: every mark is in, page 2's included, so no word on screen lacks its mark and no marks strip stands: none reads "${w.X36}" (X36) or "${w.X37}" (X37) (${PAGE_STRIP_RULE}); a strip reads ${show(stays ? textOf(stays) : null)}, over marks that are all in`);
  });
});

test('NV35: lifting the last label under a mark choice needs no new count: opened at ?label=ConceptHeader, every word checked, "Fails" pressed, ConceptHeader lifted; no list-nodes count read with no labels goes out again, since "All" already holds it; "All 29,708" keeps its count in every tree the page builds, and the total line goes from "8 of 41 nodes · nodes with ConceptHeader" straight to "1 to 25 of 610 that match, of 29,708", never "… of 3,036"', async () => {
  const w = W();
  let holding = false;
  const heldN = [];
  const answers = { nodes: (call) => {
    if (holding && countRead(call) && call.query.getAll('labels').length === 0) { const h = hold(); heldN.push(h); return h; }
    return null;
  } };
  await onNodes({ at: nodesAt('label=ConceptHeader'), answers }, 'NV35', async (p) => {
    const G = p.G;
    rendered(p, 'NV35', serverPage(G, { labels: ['ConceptHeader'] }));
    await checkAll(p, 'NV35');
    const want = counted([N_NODES, N_PASS, N_FAIL, 0]);
    const failsWords = fill(w.X103[2], { n: n(N_FAIL) });
    await press(p, choiceButtons(p.env.tree).find((b) => textOf(b) === failsWords), `"${failsWords}"`);
    const fails = marksOrder(G, 'asc', 'fails');
    const headed = fails.filter((x) => x.labels.includes('ConceptHeader')).map(shownOf);
    const labelled = markLine(1, headed.length, serverPage(G, { labels: ['ConceptHeader'] }).total, ['ConceptHeader']);
    await until(p, () => show(names(p.env.tree)) === show(headed) && totalOf(p.env.tree) === labelled && show(choiceWords(p.env.tree)) === show(want), 40);
    const noLabels = (c) => countRead(c) && c.query.getAll('labels').length === 0;
    const heldBefore = reads(p, 'nodes').filter(noLabels).filter((c) => c.done && c.status === 200).length;
    assert(show(names(p.env.tree)) === show(headed) && totalOf(p.env.tree) === labelled && show(choiceWords(p.env.tree)) === show(want) && heldBefore >= 1, `NV35: under "Fails" with ConceptHeader pressed, the ${headed.length} failing words that carry it show under "${labelled}", and "All" counts every node from a count read with no labels that answered, as NV24 pins, the check this test makes first; the line ${show(totalOf(p.env.tree))}, the choices ${show(choiceWords(p.env.tree))}, ${heldBefore} answered count read(s) with no labels`);
    const from = reads(p, 'nodes').length;
    const seen = [];
    p.onCommit = (tree) => { seen.push({ line: totalOf(tree), all: choiceWords(tree)[0] || null }); };
    holding = true;
    await press(p, labelButton(p.env.tree, 'ConceptHeader'), 'the label ConceptHeader, lifted');
    const page1 = fails.slice(0, PAGE).map(shownOf);
    await until(p, () => show(names(p.env.tree)) === show(page1), 40);
    for (let i = 0; i < 3; i++) await calm(p);
    holding = false;
    heldN.forEach((h) => h.release(null));
    const final = markLine(1, N_FAIL, N_NODES);
    await until(p, () => totalOf(p.env.tree) === final, 20);
    for (let i = 0; i < 3; i++) await calm(p);
    p.onCommit = null;
    const wrong = [];
    const again = reads(p, 'nodes').slice(from).filter(noLabels);
    if (again.length) wrong.push(`${again.length} list-nodes count read(s) with no labels went out after the lift, where the answer "All" shows is already held: ${show(again.map(queryList))}`);
    const bare = [...new Set(seen.filter((x) => x.all !== want[0]).map((x) => x.all))];
    if (bare.length) wrong.push(`"${want[0]}" keeps its count in every tree; ${seen.filter((x) => x.all !== want[0]).length} of ${seen.length} tree(s) read ${show(bare)}`);
    const lines = [labelled, ...seen.map((x) => x.line).filter((x) => x !== null)].filter((x, i, a) => i === 0 || x !== a[i - 1]);
    if (show(lines) !== show([labelled, final])) wrong.push(`the total line goes from "${labelled}" straight to "${final}"; it read ${show(lines)}`);
    const bad = markReadsWrong(p, from, []);
    if (bad) wrong.push(bad);
    if (show(names(p.env.tree)) !== show(page1) || totalOf(p.env.tree) !== final || show(choiceWords(p.env.tree)) !== show(want)) wrong.push(`at the end the failing words show by name under "${final}" with the choices ${show(want)}; rows ${show(names(p.env.tree).slice(0, 2))}…, the line ${show(totalOf(p.env.tree))}, the choices ${show(choiceWords(p.env.tree))}`);
    assert(wrong.length === 0, `NV35: with no label pressed, {n} of the total line and "All" are one count, which the page already holds, so lifting ConceptHeader under "Fails" reads nothing again and shows it at once (${ADR} Decision 4 and Amendment 1, point 6: "With no label pressed the two are one read"; ${ROUND2}, R2-N2: use the held answer when the two keys are the same); ${wrong.join('; ')}`);
  });
});

// ── Review round 3: "All" while its count read runs ──────────────────────────────────────────────────────────────
const ROUND3 = 'review round 3';
const GUIDE_805 = 'the design guide\'s Choice button, product-team/guides/tapestry-explorer-design-guide.md line 805: "While the Explorer reads a count, a skeleton bar of 24 by 12 px stands in the count\'s place. A count that the Explorer could not read is absent."';
/** "All" as the reader sees it: its words, and " [bar]" when a skeleton bar stands in it; 'none' with no choice row. */
const allSeen = (tree) => {
  const b = choiceButtons(tree)[0] || null;
  if (!b) return 'none';
  const bar = all(b, (x) => isNode(x) && hasClass(x, 'explorer-bar')).length > 0;
  return `${flat(vtext(b))}${bar ? ' [bar]' : ''}`;
};
const noLabelsCount = (c) => countRead(c) && c.query.getAll('labels').length === 0;

test('NV36: while the count read behind "All" runs, a skeleton bar stands in its count\'s place, as the label buttons\' do; once it lands "All 29,708", and when it fails "All" alone, with no bar, under X35: after every word is checked under "All", pressing ConceptHeader (the read with no labels then goes out once); and opened at ?label=ConceptHeader, as the four choices first appear', async () => {
  const w = W();
  // Path 1: under "All" in name order, after the check, the reader presses ConceptHeader; the read with no labels is held.
  for (const ending of ['lands', 'fails']) {
    let holding = false;
    const heldN = [];
    const answers = { nodes: (call) => {
      if (holding && noLabelsCount(call)) { const h = hold(); heldN.push(h); return h; }
      return null;
    } };
    await onNodes({ answers }, `NV36 (press, ${ending})`, async (p) => {
      await checkAll(p, 'NV36');
      for (let i = 0; i < 5; i++) await calm(p);
      assert(allSeen(p.env.tree) === 'All 29,708', `NV36 (press, ${ending}): once every word is checked under "All", "All 29,708" stands, from the answer on screen; "All" reads ${show(allSeen(p.env.tree))}`);
      holding = true;
      await press(p, labelButton(p.env.tree, 'ConceptHeader'), 'ConceptHeader');
      await until(p, () => heldN.length >= 1, 40);
      for (let i = 0; i < 5; i++) await calm(p);
      assert(heldN.length === 1, `NV36 (press, ${ending}): pressing ConceptHeader under "All" replaces the answer read with no labels, so one count read with no labels goes out for "All" (${ADR} Decision 4); ${heldN.length} went out`);
      assert(allSeen(p.env.tree) === 'All [bar]', `NV36 (press, ${ending}): while the count read behind "All" runs, a skeleton bar stands in the count's place, as the label buttons show while their counts read (${GUIDE_805}; ${ROUND3}, R3-N1); "All" reads ${show(allSeen(p.env.tree))}, which is the look of a count that could not be read`);
      holding = false;
      heldN[0].release(ending === 'lands' ? null : R500);
      for (let i = 0; i < 8; i++) await calm(p);
      if (ending === 'lands') {
        assert(allSeen(p.env.tree) === 'All 29,708', `NV36 (press, lands): once the count read lands, "All 29,708", with no bar; "All" reads ${show(allSeen(p.env.tree))}`);
      } else {
        assert(allSeen(p.env.tree) === 'All', `NV36 (press, fails): a count that could not be read is absent: "All" alone, with no bar (${GUIDE_805}); "All" reads ${show(allSeen(p.env.tree))}`);
        assert(stripWith(p, w.X35), `NV36 (press, fails): the failed count read shows X35 with "Try again" (NV31); strips ${show(stripsIn(p.env.tree).map(textOf))}`);
      }
    });
  }
  // Path 2: opened at ?label=ConceptHeader, the four choices first appear while the read with no labels is held.
  const heldN = [];
  const answers = { nodes: (call) => {
    if (noLabelsCount(call)) { const h = hold(); heldN.push(h); return h; }
    return null;
  } };
  await onNodes({ at: nodesAt('label=ConceptHeader'), answers }, 'NV36 (labelled view)', async (p) => {
    await press(p, checkButton(p, 'NV36'), 'VN2');
    await until(p, () => countedChoices(p.env.tree), 400);
    for (let i = 0; i < 5; i++) await calm(p);
    assert(heldN.length === 1, `NV36 (labelled view): opened at ?label=ConceptHeader, the choices need one count read with no labels for "All" (${ADR} Decision 4); ${heldN.length} went out`);
    assert(allSeen(p.env.tree) === 'All [bar]', `NV36 (labelled view): as the four choices first appear, "All" shows a skeleton bar while its count reads (${GUIDE_805}; ${ROUND3}, R3-N1); "All" reads ${show(allSeen(p.env.tree))}, the choices ${show(choiceWords(p.env.tree))}`);
    heldN[0].release(null);
    for (let i = 0; i < 8; i++) await calm(p);
    assert(allSeen(p.env.tree) === 'All 29,708', `NV36 (labelled view): once the count read lands, "All 29,708", with no bar; "All" reads ${show(allSeen(p.env.tree))}`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-validation #1: the Nodes table's marks, rendered in Node${NL}`);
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
