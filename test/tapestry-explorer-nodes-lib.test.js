'use strict';
/**
 * tapestry-explorer-nodes #1: the Nodes table's pure logic under src/lib. The words the table shows, its address, the
 * pressed labels the shared table rules gain, and src/lib/explorerNodes.js: the table's spec, its request, its paged
 * state, and the words of its cells.
 *
 * Story: engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md
 * ADR:   engineering-team/decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md
 * Plan:  engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.test-plan.md
 *
 * Stack-free. The modules load under node. Every expected string comes from
 * product-team/guides/tapestry-explorer-design-words.md, read and parsed at run time as test/tapestry-explorer-lib.test.js
 * reads it, and none is retyped: W7's five forms from its row in section 1.1, and B27's twelve plain meanings, with the
 * twelve stored labels, from section 6.1's table. What the words file does not hold comes from the plan's "Names this
 * plan fixes": MONTHS, PAGE, FILTER_PAUSE, SPEC, the comma of labelsTail, the shape of each function, and NL8's check
 * figures (29,320 rows on the owner's instance, so 1,173 pages, the last from 29,301 to 29,320).
 *
 *   NA1    explorerAddress.js: NODES_PATH, with CONCEPTS_PATH unchanged
 *   NL1    explorerWords.js: X168 to X172, CP2, L17, W7 and B27 in the plan's shapes, and MONTHS
 *   NL2    FILLS gains theNodes, nodeThing and nodeThings; the earlier fills keep their values
 *   NL3    explorerNodes.js's LABELS: the twelve of section 6.1, each meaning WORDS.B27's entry
 *   NL4    SPEC, PAGE and FILTER_PAUSE
 *   NL5    readView with the table's spec: the pressed labels in the view
 *   NL6    viewParams and withView: one label parameter for each pressed label, between filter and sort
 *   NL7    the address both ways
 *   NL8    pagedOf: ExplorerTable's paged, with the check figures of the owner's instance
 *   NL9    kindWords: X169 by kind
 *   NL10   shownName and nameCaption: X84 as a caption, and alone
 *   NL11   labelTags: the labels without TapestryNode
 *   NL12   labelsTail: X171's tail, by the number of labels
 *   NL13   conceptsCell: the concept word left out unless it is the only one
 *   NL14   settleLabels: a pressed label whose count is 0 dropped
 *   NL15   requestOf: the request of graph list-nodes for a view
 *   NL16   explorerNodes.js is plain CommonJS with no require and no import
 *   NL17   X244, X245 and X246, verbatim (ADR Amendment 3; PRD D60)
 *   NL18   overOf: the words in the table's place when an answer says listed false
 *   NL19   labelOff: the label button's disabled rule, with the bound on stored counts
 *
 * NL5 to NL7 build the table's spec from section 6.1, as the plan defines SPEC, rather than take explorerNodes.js's, so
 * they test explorerTable.js on its own. NL4 checks that SPEC is that spec. The functions that show words (NL9, NL10,
 * NL12) are given a WORDS read from the words file, then a probe whose words differ, so a string the module retyped
 * would show. NL14 gives settleLabels the counts as graph list-labels answers them: its `labels`, a list of
 * { label, count }.
 *
 * EXPECTED NOW (pre-implementation): every test FAILS.
 *   - NA1 fails because explorerAddress.js exports no NODES_PATH.
 *   - NL1 and NL2 fail because explorerWords.js holds none of the nine ids, no MONTHS, and none of the three fills.
 *   - NL3, NL4 and NL8 to NL16 fail because src/lib/explorerNodes.js does not exist. Each loads it lazily, so the message
 *     names the missing module, or the missing export, inside its own test.
 *   - NL5 and NL7 fail because readView gives no `labels`. NL6 fails because viewParams writes no label parameter and
 *     withView keeps the old ones.
 * No test here is a guard that passes now.
 *
 * Story tapestry-explorer-validation #1 changes NL4 (its test plan, "The earlier stories' suites"; ADR
 * tapestry-explorer-validation/0001 Decision 4, "The view", and Amendment 1, point 1). SPEC becomes { choices: ['all',
 * 'passes', 'fails', 'unchecked'], sorts: ['name', 'labels', 'marks'], labels }, so the address carries the mark choice
 * and the marks sort (B24). nodesSpec below gives that spec. NL5 to NL7 build their spec from nodesSpec too; their first
 * choice and first sort are unchanged ('all', 'name'), so they read and write the same addresses as before. NL16 still
 * holds explorerNodes.js to no require: the mark rules live in src/lib/explorerNodeMarks.js, which
 * test/tapestry-explorer-validation-lib.test.js tests.
 * EXPECTED NOW (validation #1, pre-implementation): NL4 FAILS, because SPEC is still { choices: ['all'], sorts: ['name',
 * 'labels'], labels }. Every other test PASSES.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR_MD = path.join(ROOT, 'engineering-team/decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md');
const ADR = 'ADR tapestry-explorer-nodes/0001';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);
const ELLIPSIS_CP = 0x2026;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => (v instanceof URLSearchParams ? `URLSearchParams(${JSON.stringify(String(v))})` : JSON.stringify(v));
const has = (o, k) => Boolean(o) && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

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
const nodesModule = (id, ...wanted) => lib(id, 'explorerNodes',
  `${ADR} Implementation notes, "Shared logic, testable by node"; ${PLAN}, src/lib/explorerNodes.js`, wanted);
const wordsModule = (id, ...wanted) => lib(id, 'explorerWords',
  `${ADR} Implementation notes, "Shared logic": src/lib/explorerWords.js; ${PLAN}, src/lib/explorerWords.js`, ['WORDS', 'FILLS', ...wanted]);
const addressModule = (id, ...wanted) => lib(id, 'explorerAddress',
  `${ADR} Decision 7, "Address and route"; ${PLAN}, src/lib/explorerAddress.js`, wanted);
const tableModule = (id, ...wanted) => lib(id, 'explorerTable',
  `${ADR} Decision 7, "The view in the address"; ${PLAN}, src/lib/explorerTable.js`, wanted);

// ── the words file, parsed at run time (as test/tapestry-explorer-lib.test.js parses it) ──────────────────────────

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
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (text) => (String(text).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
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
/** Fill each {slot} as the page would; a slot with no value is a test bug. */
function fillLocal(template, values) {
  return String(template).replace(/\{([^{}]+)\}/g, (_, k) => {
    if (!Object.prototype.hasOwnProperty.call(values, k)) throw new Error(`fillLocal: no value for {${k}} in ${show(template)}`);
    return String(values[k]);
  });
}

/** The first table under a heading of the words file, as rows of cells: { head, body }. */
function firstTableUnder(heading) {
  const lines = wordsFile().md.split(NL);
  const at = lines.findIndex((l) => l.startsWith(heading));
  assert(at !== -1, `the words file has no heading that starts ${show(heading)}`);
  const block = [];
  for (let i = at + 1; i < lines.length && !/^#{1,3} /.test(lines[i]); i++) {
    if (lines[i].startsWith('|')) block.push(lines[i].split('|').slice(1, -1).map((s) => s.trim()));
    else if (block.length) break;
  }
  assert(block.length > 2 && block[1].every((c) => /^-+$/.test(c)), `the words file holds no table under ${show(heading)}`);
  return { head: block[0], body: block.slice(2) };
}

/** Section 6.1: the twelve stored labels, each { label, meaning }, in the table's order. Their meanings are B27. */
function storedLabels() {
  const { head, body } = firstTableUnder('### 6.1 ');
  assert(head[0] === 'Stored label' && head[1] === 'Plain meaning', `section 6.1's table should start "Stored label | Plain meaning"; it reads ${show(head)}; the words file changed`);
  const out = body.map((c) => ({ label: c[0], meaning: c[1] }));
  assert(out.length === 12, `section 6.1 lists the twelve stored labels; it lists ${out.length}: ${show(out)}; the words file changed`);
  return out;
}
const LABEL_NAMES = () => storedLabels().map((l) => l.label);

/** Section 4.6's first table: the five worked-out names, the first quoted string of each row (its sample follows). */
function workedOutTable() {
  const { head, body } = firstTableUnder('### 4.6 ');
  assert(head[1] === 'Worked-out name', `section 4.6's first table should have the column "Worked-out name"; it reads ${show(head)}`);
  return body.map((c) => quoted(c[1])[0]);
}

/** What WORDS must gain, read from the words file. A row with several strings is a list (the plan's shapes). */
function expectedNodeWords() {
  return {
    X168: words('X168'),
    X169: words('X169'),
    X170: words('X170')[0],
    X171: words('X171')[0],
    X172: words('X172'),
    CP2: words('CP2', 'Caption')[0],
    L17: words('L17'),
    W7: words('W7', 'Words'),
    B27: storedLabels().map((l) => l.meaning),
  };
}
// The number of strings each list holds in the words file, as the plan names them.
const SIZES = { X168: 4, X169: 8, X172: 4, L17: 2, W7: 5, B27: 12 };
// The plan's MONTHS: the twelve three-letter month names of the words file's date rule (section 2.8).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A WORDS for the functions that show words, read from the words file: the new ids and X84. */
function fileWords() {
  return { ...expectedNodeWords(), X84: words('X84')[0] };
}

// ── the Nodes table's spec and views ──────────────────────────────────────────────────────────────────────────────

/**
 * SPEC as story tapestry-explorer-validation #1's plan defines it: { choices: ['all', 'passes', 'fails', 'unchecked'],
 * sorts: ['name', 'labels', 'marks'], labels: LABELS' twelve labels } (ADR tapestry-explorer-validation/0001 Decision 4,
 * "The view"). Before that story it was { choices: ['all'], sorts: ['name', 'labels'], labels }.
 */
const nodesSpec = () => ({ choices: ['all', 'passes', 'fails', 'unchecked'], sorts: ['name', 'labels', 'marks'], labels: LABEL_NAMES() });
/** A spec with no labels, as every table before this story's. */
const PLAIN_SPEC = { choices: ['all', 'word'], sorts: ['name', 'sets'] };
const PLAIN_VIEW = { filter: '', choice: 'all', sort: 'name', dir: 'asc', page: 1 };
const NODES_VIEW = { ...PLAIN_VIEW, labels: [] };
const view = (page, more = {}) => ({ ...NODES_VIEW, page, ...more });

/** The ADR's example address, Decision 7 "The view in the address", as its query. */
function adrExample() {
  const md = fs.readFileSync(ADR_MD, 'utf8');
  const m = /`\/explorer\/nodes\?([^`]+)`/.exec(md);
  assert(m, `${ADR} holds no example address "/explorer/nodes?..." in backticks; it changed`);
  return m[1];
}
const EXAMPLE_VIEW = { filter: 'rover', choice: 'all', sort: 'labels', dir: 'desc', page: 3, labels: ['NostrEventTag', 'GraphChange'] };

/** readView's answer for a spec with labels, checked for `labels` first: without it, readView does not read spec.labels yet. */
function viewWithLabels(id, readView, search, spec) {
  const got = readView(new URLSearchParams(search), spec);
  assert(has(got, 'labels'), `${id}: readView gives no \`labels\` for a spec with labels, so the view does not carry the pressed labels yet; got ${show(got)} for ${show(search)} (${ADR} Decision 7, "The view in the address": "the view gains labels, the address's label values that are in that list, once each, in that list's order"; ${PLAN}, src/lib/explorerTable.js, readView)`);
  return got;
}

// tapestryKeys shaped as UUIDs.
const tkey = (n) => `0a1b2c3d-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** A row as graph list-nodes answers it (the plan's "A row"). */
const nodeRow = (n, more = {}) => ({
  address: null, author: null, name: null, own: true, tapestryKey: tkey(n),
  labels: ['TapestryNode'], kind: 'outside', workedOutName: null, concepts: [], description: null, ...more,
});

// ── NA: explorerAddress.js ────────────────────────────────────────────────────────────────────────────────────────

test('NA1: NODES_PATH is /explorer/nodes. CONCEPTS_PATH is unchanged', () => {
  const A = addressModule('NA1');
  const wrong = [];
  if (A.NODES_PATH !== '/explorer/nodes') wrong.push(`NODES_PATH is ${show(A.NODES_PATH)}, want "/explorer/nodes", B24's table step "nodes"`);
  if (A.CONCEPTS_PATH !== '/explorer/concepts') wrong.push(`CONCEPTS_PATH is ${show(A.CONCEPTS_PATH)}, want it unchanged, "/explorer/concepts"`);
  assert(wrong.length === 0, `NA1: ${wrong.join('; ')} (${ADR} Decision 7, "Address and route"; ${PLAN}, src/lib/explorerAddress.js)`);
});

// ── NL: the words ─────────────────────────────────────────────────────────────────────────────────────────────────

test('NL1: the words. WORDS.X168, X169, X170, X171, X172, CP2, L17, W7 and B27 have the plan\'s shapes, and MONTHS is the twelve', () => {
  const want = expectedNodeWords();
  // The words file holds what this story reads from it.
  for (const [id, n] of Object.entries(SIZES)) assert(want[id].length === n, `NL1: the words file's ${id} holds ${n} strings; it holds ${want[id].length}: ${show(want[id])}; the words file changed`);
  for (const id of ['X170', 'X171']) assert(words(id).length === 1, `NL1: the words file's ${id} holds one string; it holds ${show(words(id))}`);
  const table46 = workedOutTable();
  assert(same(table46, want.W7), `NL1: W7's row in section 1.1 and section 4.6's table should give the same five forms; 1.1 gives ${show(want.W7)}, 4.6 gives ${show(table46)}; the words file changed`);
  assert(want.W7[3].codePointAt(want.W7[3].length - 1) === ELLIPSIS_CP, `NL1: W7's person form ends in U+2026; it reads ${show(want.W7[3])}`);
  const dateRule = wordsFile().md.split(NL).find((l) => l.startsWith('- A date reads '));
  assert(dateRule && quoted(dateRule)[0].split(' ')[1] === MONTHS[11], `NL1: section 2.8's date rule should read a December date with "${MONTHS[11]}"; it reads ${show(dateRule)}; the words file changed`);

  const M = wordsModule('NL1');
  const wrong = [];
  for (const [id, value] of Object.entries(want)) {
    if (!(id in M.WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(M.WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(M.WORDS[id])}, want ${show(value)}`);
  }
  if (!same(M.MONTHS, MONTHS)) wrong.push(`MONTHS, exported beside WORDS, is ${show(M.MONTHS)}, want ${show(MONTHS)}`);
  assert(wrong.length === 0, `NL1: ${wrong.length} value(s) missing or different: ${wrong.join('; ')} (${ADR} Implementation notes, src/lib/explorerWords.js: "each verbatim by id; MONTHS"; ${PLAN}, src/lib/explorerWords.js: a row with several strings is a list, W7 the five forms of its row in 1.1 with no sample, B27 the twelve plain meanings of 6.1 in its order)`);
});

// FILLS as story tapestry-explorer-read/1 to /4 left them. Each suite of those stories pins its own (W3, TW2, CW3, CW6).
const EARLIER_FILLS = {
  concepts: 'the concepts of this graph',
  counts: 'the counts',
  graph: 'this graph',
  thing: 'concept',
  things: 'concepts',
  thisConcept: 'this concept',
  under: 'the concepts this concept sits under',
  tapestries: 'the tapestries that list this concept',
  elementsOf: 'the elements of the concept **{concept}**',
  setsOf: 'the sets of the concept **{concept}**',
  elementThing: 'element',
  elementThings: 'elements',
  setThing: 'set',
  setThings: 'sets',
  propertiesOf: 'the properties of the concept **{concept}**',
  coreNodesOf: 'the core nodes of the concept **{concept}**',
  relationshipsOf: 'the relationships of the concept **{concept}**',
  propertyThing: 'property',
  propertyThings: 'properties',
  relationshipThing: 'relationship',
  relationshipThings: 'relationships',
};

test('NL2: the new FILLS, with the earlier ones unchanged', () => {
  // theNodes: X85's nodes form without "Reading " and the ellipsis. nodeThing: X80's second {thing}. nodeThings: L20's
  // nodes form without "{n} ". L17 fills {graph} from FILLS.graph, as L16 does.
  const x85 = words('X85')[1];
  assert(x85.startsWith('Reading ') && x85.codePointAt(x85.length - 1) === ELLIPSIS_CP, `NL2: the words file's X85 second string starts with "Reading " and ends in U+2026; it reads ${show(x85)}`);
  const thingCell = cell('X80', 'Fill slots');
  const things = thingCell.slice(thingCell.indexOf('{thing}:') + '{thing}:'.length).split(/,| or /).map((s) => s.trim());
  const want = {
    theNodes: x85.slice('Reading '.length, -1),
    nodeThing: things[1],
    nodeThings: words('L20')[2].replace('{n} ', ''),
  };
  const PLANNED = { theNodes: 'the nodes of this graph', nodeThing: 'node', nodeThings: 'nodes' };
  assert(same(want, PLANNED), `NL2: the words file should give the plan's fills ${show(PLANNED)}; it gives ${show(want)}; the words file changed`);
  assert(/^\{graph\} as L16\b/.test(cell('L17', 'Fill slots')), `NL2: L17's fill slots read "{graph} as L16"; they read ${show(cell('L17', 'Fill slots'))}`);

  const M = wordsModule('NL2');
  const wrong = [];
  for (const [k, v] of Object.entries(want)) if (M.FILLS[k] !== v) wrong.push(`FILLS.${k} is ${show(M.FILLS[k])}, want ${show(v)}`);
  for (const [k, v] of Object.entries(EARLIER_FILLS)) if (M.FILLS[k] !== v) wrong.push(`FILLS.${k}, an earlier story's, is ${show(M.FILLS[k])}, want it unchanged, ${show(v)}`);
  if (typeof M.fill === 'function' && Array.isArray(M.WORDS.L17) && wrong.length === 0) {
    const body = fillLocal(words('L17')[1], { graph: EARLIER_FILLS.graph });
    let got;
    try { got = M.fill(M.WORDS.L17[1], { graph: M.FILLS.graph }); } catch (err) { got = `threw "${err.message}"`; }
    if (got !== body) wrong.push(`L17's body filled with FILLS.graph is ${show(got)}, want ${show(body)}`);
  }
  assert(wrong.length === 0, `NL2: ${wrong.join('; ')} (${ADR} Implementation notes, src/lib/explorerWords.js: FILLS.theNodes, and node and nodes for X80's {thing} and X73's {things}; ${PLAN}, FILLS: theNodes, nodeThing and nodeThings, L17's {graph} from FILLS.graph)`);
});

// ── NL: explorerNodes.js, its constants ───────────────────────────────────────────────────────────────────────────

test('NL3: LABELS holds the twelve in section 6.1\'s order, and each meaning equals WORDS.B27\'s entry', () => {
  const six = storedLabels();
  const N = nodesModule('NL3', 'LABELS');
  const { WORDS } = wordsModule('NL3');
  const wrong = [];
  if (!same(N.LABELS, six)) wrong.push(`LABELS is ${show(N.LABELS)}, want section 6.1's twelve { label, meaning } in its order, ${show(six)}`);
  if (!Array.isArray(WORDS.B27)) wrong.push(`WORDS has no B27 list to check LABELS' meanings against; got ${show(WORDS.B27)}`);
  else if (Array.isArray(N.LABELS)) {
    if (WORDS.B27.length !== N.LABELS.length) wrong.push(`LABELS holds ${N.LABELS.length} labels and WORDS.B27 ${WORDS.B27.length} meanings`);
    N.LABELS.forEach((l, i) => { if (!l || l.meaning !== WORDS.B27[i]) wrong.push(`LABELS[${i}].meaning is ${show(l && l.meaning)}, but WORDS.B27[${i}] is ${show(WORDS.B27[i])}`); });
  }
  assert(wrong.length === 0, `NL3: ${wrong.join('; ')} (${ADR} Decision 7, "The label buttons": "One button for each of B27's twelve labels, in 6.1's order"; ${PLAN}, LABELS)`);
});

test('NL4: SPEC, PAGE and FILTER_PAUSE', () => {
  const N = nodesModule('NL4', 'SPEC', 'PAGE', 'FILTER_PAUSE');
  const want = nodesSpec();
  const wrong = [];
  if (!same(N.SPEC, want)) wrong.push(`SPEC is ${show(N.SPEC)}, want ${show(want)}`);
  if (Array.isArray(N.LABELS) && N.SPEC && !same(N.SPEC.labels, N.LABELS.map((l) => l && l.label))) wrong.push(`SPEC.labels is not LABELS' labels: ${show(N.SPEC.labels)}`);
  if (N.PAGE !== 25) wrong.push(`PAGE is ${show(N.PAGE)}, want 25`);
  if (N.FILTER_PAUSE !== 300) wrong.push(`FILTER_PAUSE is ${show(N.FILTER_PAUSE)}, want 300, the filter's pause in milliseconds`);
  assert(wrong.length === 0, `NL4: ${wrong.join('; ')} (${ADR} Decision 7: limit=25, "The filter takes effect 300 ms after its last keystroke"; ${PLAN}, PAGE, FILTER_PAUSE and SPEC; SPEC's choices and sorts from ADR tapestry-explorer-validation/0001 Decision 4, "The view", and Amendment 1, point 1)`);
});

// ── NL: the pressed labels in explorerTable.js ────────────────────────────────────────────────────────────────────

test('NL5: readView with SPEC. Labels come back in SPEC.labels\' order, once each. Unknown and repeated labels are dropped, and so is an empty label. The other parts read as before. A spec without labels gives no labels key', () => {
  const { readView } = tableModule('NL5', 'readView()');
  const spec = nodesSpec();
  viewWithLabels('NL5', readView, '', spec);
  const cases = [
    ['an empty address: no label pressed', '', NODES_VIEW],
    ['two labels, in SPEC.labels\' order', 'label=GraphChange&label=NostrEventTag', { ...NODES_VIEW, labels: ['NostrEventTag', 'GraphChange'] }],
    ['the last and the first of the twelve', 'label=JSONSchema&label=TapestryNode', { ...NODES_VIEW, labels: ['TapestryNode', 'JSONSchema'] }],
    ['a label twice, once', 'label=Set&label=Set', { ...NODES_VIEW, labels: ['Set'] }],
    ['an unknown label dropped', 'label=Bogus&label=Superset', { ...NODES_VIEW, labels: ['Superset'] }],
    ['a label is read as written: "set" is unknown', 'label=set', NODES_VIEW],
    ['an empty label dropped', 'label=', NODES_VIEW],
    ['an empty label beside a label', 'label=&label=ListItem', { ...NODES_VIEW, labels: ['ListItem'] }],
    ['every part', adrExample(), EXAMPLE_VIEW],
    ['the filter as typed, sort by labels', 'filter=%20Rover%20&sort=labels', { ...NODES_VIEW, filter: ' Rover ', sort: 'labels' }],
    ['a choice, a sort, a dir and a page it cannot read', 'choice=word&sort=kind&dir=up&page=0', NODES_VIEW],
  ];
  const wrong = [];
  for (const [what, search, want] of cases) {
    let got;
    try { got = readView(new URLSearchParams(search), spec); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what} (${show(search)}): want ${show(want)}, got ${show(got)}`);
  }
  const plain = readView(new URLSearchParams('label=Set&sort=sets'), PLAIN_SPEC);
  if (has(plain, 'labels') || !same(plain, { ...PLAIN_VIEW, sort: 'sets' })) wrong.push(`a spec without labels reads the five keys of story 2's view, with no labels key; got ${show(plain)}`);
  assert(wrong.length === 0, `NL5: ${wrong.join('; ')} (${ADR} Decision 7, "The view in the address"; ${PLAN}, src/lib/explorerTable.js, readView)`);
});

test('NL6: viewParams and withView with SPEC. The address of the ADR\'s example comes out in the order filter, label, sort, dir, page. withView replaces old label values and keeps unrelated parameters. A spec without labels leaves label parameters alone', () => {
  const { readView, viewParams, withView } = tableModule('NL6', 'readView()', 'viewParams()', 'withView()');
  const spec = nodesSpec();
  const wrong = [];
  const writes = [
    ['the ADR\'s example', EXAMPLE_VIEW, adrExample()],
    ['no label pressed writes none', NODES_VIEW, ''],
    ['one label alone', { ...NODES_VIEW, labels: ['Set'] }, 'label=Set'],
    ['two labels in the view\'s order, then the page', { ...NODES_VIEW, labels: ['TapestryNode', 'JSONSchema'], page: 2 }, 'label=TapestryNode&label=JSONSchema&page=2'],
  ];
  for (const [what, v, want] of writes) {
    let got;
    try { got = viewParams(v, spec); } catch (err) { wrong.push(`viewParams, ${what}: threw "${err.message}"`); continue; }
    const text = got instanceof URLSearchParams ? got.toString() : `not a URLSearchParams: ${show(got)}`;
    if (text !== want) wrong.push(`viewParams, ${what}: want ${show(want)}, got ${show(text)}`);
  }
  const rewrites = [
    ['the old labels replaced, an unrelated parameter kept', 'tab=x&label=Set&label=Superset&page=4', { ...NODES_VIEW, labels: ['GraphChange'] }, 'tab=x&label=GraphChange'],
    ['no label pressed drops every label', 'label=Set&tab=x', NODES_VIEW, 'tab=x'],
    ['an unknown label in the address dropped with the rest', 'label=Bogus&from=abc', { ...NODES_VIEW, labels: ['NostrUser'] }, 'from=abc&label=NostrUser'],
    ['the ADR\'s example after an unrelated parameter', 'from=abc&label=Set', EXAMPLE_VIEW, `from=abc&${adrExample()}`],
  ];
  for (const [what, search, v, want] of rewrites) {
    let got;
    try { got = String(withView(new URLSearchParams(search), v, spec)); } catch (err) { wrong.push(`withView, ${what}: threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`withView, ${what}: ${show(search)} with the labels ${show(v.labels)} should read ${show(want)}, got ${show(got)}`);
  }
  // A spec without labels: as before this story.
  const plainWrite = String(viewParams({ ...PLAIN_VIEW, labels: ['Set'] }, PLAIN_SPEC));
  if (plainWrite !== '') wrong.push(`viewParams with a spec without labels writes no label, even for a view that holds some; got ${show(plainWrite)}`);
  const plainRewrite = String(withView(new URLSearchParams('label=Set&label=Bogus&page=2'), PLAIN_VIEW, PLAIN_SPEC));
  if (plainRewrite !== 'label=Set&label=Bogus') wrong.push(`withView with a spec without labels leaves the label parameters alone; "label=Set&label=Bogus&page=2" should read "label=Set&label=Bogus", got ${show(plainRewrite)}`);
  const plainRead = readView(new URLSearchParams(plainRewrite), PLAIN_SPEC);
  if (has(plainRead, 'labels')) wrong.push(`readView with a spec without labels gives no labels key; got ${show(plainRead)}`);
  assert(wrong.length === 0, `NL6: ${wrong.join('; ')} (${ADR} Decision 7, "The view in the address"; ${PLAN}, src/lib/explorerTable.js: viewParams writes one label parameter for each entry of view.labels, after any type and before sort; withView drops every label it finds when the spec has labels)`);
});

test('NL7: a view read, written and read again is the same view, for several views', () => {
  const { readView, viewParams, withView } = tableModule('NL7', 'readView()', 'viewParams()', 'withView()');
  const spec = nodesSpec();
  viewWithLabels('NL7', readView, 'label=Set', spec);
  const wrong = [];
  const addresses = [
    '',
    adrExample(),
    'label=JSONSchema&label=TapestryNode&label=Set',
    'filter=%20Rover%20&page=2&label=NostrUser',
    'label=Set&label=Set&label=Bogus&label=&sort=labels',
    'page=1173&label=NostrEventTag&label=GraphChange&dir=desc',
  ];
  for (const search of addresses) {
    const first = readView(new URLSearchParams(search), spec);
    const again = readView(viewParams(first, spec), spec);
    if (!same(again, first)) wrong.push(`the address ${show(search)} reads ${show(first)}, writes ${show(String(viewParams(first, spec)))}, and reads back ${show(again)}`);
  }
  const views = [
    NODES_VIEW,
    EXAMPLE_VIEW,
    view(2, { labels: ['TapestryNode', 'NostrEvent', 'JSONSchema'] }),
    view(600, { filter: 'graph update-node', sort: 'labels' }),
    view(1, { labels: LABEL_NAMES() }),
  ];
  for (const v of views) {
    const written = viewParams(v, spec);
    const back = readView(written, spec);
    if (!same(back, v)) wrong.push(`the view ${show(v)} writes ${show(String(written))} and reads back ${show(back)}`);
    const through = readView(withView(new URLSearchParams('tab=x&label=Superset&page=9'), v, spec), spec);
    if (!same(through, v)) wrong.push(`the view ${show(v)} written over "tab=x&label=Superset&page=9" reads back ${show(through)}`);
  }
  assert(wrong.length === 0, `NL7: ${wrong.join('; ')} (${ADR} Decision 7, "The view in the address"; B24: opening the address again opens the same view)`);
});

// ── NL: explorerNodes.js, its functions ───────────────────────────────────────────────────────────────────────────

test('NL8: pagedOf. It gives null with no answer. Page 1 of 29,320 gives "1 to 25" and 1,173 pages. The last page holds 20 rows, from 29,301 to 29,320. matched 0 gives start and end 0, and 1 page. asked while reading page 3 is 51 to 75. b is cut to matched when the filter and the labels have not changed, and not cut when they have. reading is passed through. filter is the filter of the answer on screen (last), or the view\'s with no last (review round 1; ADR Amendment 2)', () => {
  const { pagedOf } = nodesModule('NL8', 'pagedOf()');
  const N = 29320;
  const answer = (matched, offset, total = N) => ({ pov: 'everyone', wordKey: tkey(1), total, matched, offset, nodes: [] });
  const paged = (total, matched, page, pages, start, end, reading, a, b, filter = '') => ({ total, matched, page, pages, start, end, reading, asked: { a, b }, filter });
  const rover = { filter: 'rover' };
  const two = ['NostrEventTag', 'GraphChange'];
  const wrong = [];
  const cases = [
    ['page 1 of 29,320: 1 to 25 of 1,173 pages', [answer(N, 0), view(1), false, view(1)], paged(N, N, 1, 1173, 1, 25, false, 1, 25)],
    ['the last page: 29,301 to 29,320', [answer(N, 29300), view(1173), false, view(1173)], paged(N, N, 1173, 1173, 29301, 29320, false, 29301, 29320)],
    ['page 3 asked while page 1 shows', [answer(N, 0), view(3), true, view(1)], paged(N, N, 1, 1173, 1, 25, true, 51, 75)],
    ['page 3 asked, the filter unchanged: b cut to matched', [answer(60, 25), view(3, rover), true, view(2, rover)], paged(N, 60, 2, 3, 26, 50, true, 51, 60, 'rover')],
    ['page 3 asked, the labels unchanged in a new list: b cut', [answer(60, 25, 25431), view(3, { labels: [...two] }), true, view(2, { labels: two })], paged(25431, 60, 2, 3, 26, 50, true, 51, 60)],
    ['page 3 asked, the sort and dir changed but not the filter: b cut', [answer(60, 25), view(3, { ...rover, sort: 'labels', dir: 'desc' }), true, view(2, rover)], paged(N, 60, 2, 3, 26, 50, true, 51, 60, 'rover')],
    ['page 3 asked, the filter changed: b not cut', [answer(60, 25), view(3, { filter: 'rove' }), true, view(2, rover)], paged(N, 60, 2, 3, 26, 50, true, 51, 75, 'rover')],
    ['the filter cleared over the answer for rover: filter stays rover', [answer(60, 0), view(1), false, view(1, rover)], paged(N, 60, 1, 3, 1, 25, false, 1, 25, 'rover')],
    ['no last: filter is the view\'s', [answer(60, 0), view(1, rover), false, undefined], paged(N, 60, 1, 3, 1, 25, false, 1, 25, 'rover')],
    ['page 3 asked, a label added: b not cut', [answer(60, 25, 19241), view(3, { labels: two }), true, view(2, { labels: ['NostrEventTag'] })], paged(19241, 60, 2, 3, 26, 50, true, 51, 75)],
    ['page 3 asked, the labels turned off: b not cut', [answer(60, 25, 19241), view(3), true, view(2, { labels: ['NostrEventTag'] })], paged(19241, 60, 2, 3, 26, 50, true, 51, 75)],
    ['reading true passed through', [answer(N, 50), view(3), true, view(3)], paged(N, N, 3, 1173, 51, 75, true, 51, 75)],
    ['reading 1 passed through as a boolean', [answer(N, 50), view(3), 1, view(3)], paged(N, N, 3, 1173, 51, 75, true, 51, 75)],
  ];
  for (const [what, args, want] of cases) {
    let got;
    try { got = pagedOf(...args); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  const none = pagedOf(null, view(1), false, null);
  if (none !== null) wrong.push(`with no answer: want null, got ${show(none)}`);
  const noneReading = pagedOf(null, view(1), true, null);
  if (noneReading !== null) wrong.push(`with no answer while the first read runs: want null, got ${show(noneReading)}`);
  const last = pagedOf(answer(N, 29300), view(1173), false, view(1173));
  if (last && last.end - last.start + 1 !== 20) wrong.push(`the last page should hold 20 rows; it holds ${last.end - last.start + 1}`);
  const empty = pagedOf(answer(0, 0), view(1, { filter: 'zzz' }), false, view(1, { filter: 'zzz' }));
  for (const [k, v] of Object.entries({ total: N, matched: 0, page: 1, pages: 1, start: 0, end: 0, reading: false, filter: 'zzz' })) {
    if (!empty || empty[k] !== v) wrong.push(`with matched 0: want ${k} ${show(v)}, got ${show(empty && empty[k])}`);
  }
  assert(wrong.length === 0, `NL8: ${wrong.join('; ')} (${ADR} Decision 7: ExplorerTable's paged, { total, matched, page, pages, start, end, reading, asked: { a, b } }, and "While a read runs"; Amendment 2's filter; ${PLAN}, pagedOf(answer, view, reading, last))`);
});

// The last two are story node-reduction-verdict #2's (ADR node-reduction-verdict/0002 Decisions 6 and 9).
const KINDS = ['word', 'tag-node', 'change-entry', 'person-node', 'placeholder', 'outside', 'atom', 'tapestry-value'];

test('NL9: kindWords for each kind, and \'\' for an unknown one', () => {
  const { kindWords } = nodesModule('NL9', 'kindWords()');
  const W = fileWords();
  const wrong = [];
  KINDS.forEach((kind, i) => {
    const got = kindWords(kind, W);
    if (got !== W.X169[i]) wrong.push(`kindWords(${show(kind)}) is ${show(got)}, want X169's ${show(W.X169[i])}`);
  });
  for (const kind of ['score-card', 'Word', '', null, undefined]) {
    const got = kindWords(kind, W);
    if (got !== '') wrong.push(`kindWords(${show(kind)}) is ${show(got)}, want ''`);
  }
  // The words come from the WORDS given: a probe whose X169 differs gives the probe's words.
  const probe = { ...W, X169: KINDS.map((k) => `probe ${k}`) };
  KINDS.forEach((kind) => {
    const got = kindWords(kind, probe);
    if (got !== `probe ${kind}`) wrong.push(`kindWords(${show(kind)}, a WORDS whose X169 reads "probe ${kind}") is ${show(got)}; the words come from WORDS.X169`);
  });
  assert(wrong.length === 0, `NL9: ${wrong.join('; ')} (${ADR} Decision 7, "The cells", Kind: X169's string for the row's kind, in the order word, tag-node, change-entry, person-node, placeholder, outside, and ADR node-reduction-verdict/0002 Decision 9's atom and tapestry-value; ${PLAN}, kindWords(kind, WORDS))`);
});

test('NL10: shownName and nameCaption for: an own name; a worked-out name; neither; and a name of \'\' with a worked-out name', () => {
  const { shownName, nameCaption } = nodesModule('NL10', 'shownName()', 'nameCaption()');
  const W = fileWords();
  const jsonTag = fillLocal(W.W7[0], { name: 'Rover' });
  const person = fillLocal(W.W7[3], { '8 characters': '1a2b3c4d' });
  const cases = [
    ['an own name', nodeRow(1, { name: 'Rover', kind: 'word' }), 'Rover', null],
    ['a worked-out name', nodeRow(2, { kind: 'tag-node', labels: ['NostrEventTag', 'TapestryNode'], workedOutName: jsonTag }), jsonTag, W.X84],
    ['neither', nodeRow(3, { kind: 'placeholder', labels: ['NostrEvent', 'TapestryNode'] }), null, W.X84],
    ['a name of \'\' with a worked-out name', nodeRow(4, { name: '', kind: 'person-node', labels: ['NostrUser', 'TapestryNode'], workedOutName: person }), person, W.X84],
  ];
  const wrong = [];
  for (const [what, r, shown, caption] of cases) {
    const before = show(r);
    let got;
    try { got = shownName(r); } catch (err) { wrong.push(`shownName, ${what}: threw "${err.message}"`); continue; }
    if (got !== shown) wrong.push(`shownName, ${what}: want ${show(shown)}, got ${show(got)}`);
    try { got = nameCaption(r, W); } catch (err) { wrong.push(`nameCaption, ${what}: threw "${err.message}"`); continue; }
    if (got !== caption) wrong.push(`nameCaption, ${what}: want ${show(caption)}, got ${show(got)}`);
    if (show(r) !== before) wrong.push(`${what}: the row changed`);
  }
  const probed = nameCaption(cases[1][1], { ...W, X84: 'probe caption' });
  if (probed !== 'probe caption') wrong.push(`nameCaption with a WORDS whose X84 reads "probe caption" gives ${show(probed)}; the caption comes from WORDS.X84`);
  assert(wrong.length === 0, `NL10: ${wrong.join('; ')} (${ADR} Decision 4, "The shown name", and Decision 7, "The cells", Name: X84 as a caption under a worked-out name, and alone for a row with neither; ${PLAN}, shownName(row) and nameCaption(row, WORDS))`);
});

test('NL11: labelTags drops only TapestryNode', () => {
  const { labelTags } = nodesModule('NL11', 'labelTags()');
  const cases = [
    [['NostrEventTag', 'TapestryNode'], ['NostrEventTag']],
    [['ConceptHeader', 'ListHeader', 'NostrEvent', 'TapestryNode'], ['ConceptHeader', 'ListHeader', 'NostrEvent']],
    [['Set', 'TapestryNode', 'Superset'], ['Set', 'Superset']],
    [['ZetaLabel', 'Alpha'], ['ZetaLabel', 'Alpha']],
    [['tapestrynode', 'TapestryNodeTag', 'TapestryNode'], ['tapestrynode', 'TapestryNodeTag']],
    [['TapestryNode'], []],
    [[], []],
  ];
  const wrong = [];
  for (const [labels, want] of cases) {
    const before = show(labels);
    let got;
    try { got = labelTags(labels); } catch (err) { wrong.push(`labelTags(${before}): threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`labelTags(${before}): want ${show(want)}, got ${show(got)}`);
    if (show(labels) !== before) wrong.push(`labelTags changed its list ${before}`);
  }
  assert(wrong.length === 0, `NL11: ${wrong.join('; ')} (${ADR} Decision 7, "The cells", Labels: one square tag for each label other than TapestryNode, as answered; ${PLAN}, labelTags(labels): in the order given)`);
});

test('NL12: labelsTail for zero, one, two and three labels. Each form\'s fixed words come from X171', () => {
  const { labelsTail } = nodesModule('NL12', 'labelsTail()');
  const W = fileWords();
  /** The tail of an X171 by the number of labels, cut from its text after "{n}"; three or more joined with ", ". */
  const tailOf = (x171, labels) => {
    const tail = x171.slice(x171.indexOf('{n}') + '{n}'.length);
    const [head, or, end] = tail.split('{label}');
    if (!labels.length) return '';
    if (labels.length === 1) return `${head}${labels[0]}${end}`;
    return `${head}${labels.slice(0, -1).join(', ')}${or}${labels[labels.length - 1]}${end}`;
  };
  const x171 = W.X171;
  assert(x171.split('{label}').length === 3 && x171.indexOf('{n}') < x171.indexOf('{label}'), `NL12: X171 holds {n}, then {label} twice; it reads ${show(x171)}; the words file changed`);
  const example = quoted(cell('X171', 'Fill slots'))[0];
  const two = ['NostrEventTag', 'GraphChange'];
  assert(example && example.endsWith(tailOf(x171, two)), `NL12: X171's own example should end in ${show(tailOf(x171, two))}; it reads ${show(example)}; the words file changed`);
  const lists = [
    [],
    ['NostrEventTag'],
    two,
    ['NostrEventTag', 'GraphChange', 'NostrUser'],
    LABEL_NAMES(),
  ];
  const wrong = [];
  for (const labels of lists) {
    const want = tailOf(x171, labels);
    let got;
    try { got = labelsTail(labels, W); } catch (err) { wrong.push(`labelsTail(${show(labels)}): threw "${err.message}"`); continue; }
    if (got !== want) wrong.push(`labelsTail(${show(labels)}): want ${show(want)}, got ${show(got)}`);
  }
  // The fixed words come from the WORDS given: a probe whose X171 differs gives the probe's words.
  const probe = { ...W, X171: '{a} to {b} of {n} | rows under {label} and {label}' };
  for (const labels of lists.slice(1, 4)) {
    const want = tailOf(probe.X171, labels);
    let got;
    try { got = labelsTail(labels, probe); } catch (err) { got = `threw "${err.message}"`; }
    if (got !== want) wrong.push(`labelsTail(${show(labels)}) with a WORDS whose X171 reads ${show(probe.X171)}: want ${show(want)}, got ${show(got)}; each form is cut from WORDS.X171`);
  }
  assert(wrong.length === 0, `NL12: ${wrong.join('; ')} (${ADR} Decision 7, "The total line's tail": "All three are cut from X171's own text after {n}"; ${PLAN}, labelsTail(labels, WORDS))`);
});

test('NL13: conceptsCell. The word is left out among others, and the order is kept. The word stands alone. No concepts gives []. A null wordKey keeps every concept', () => {
  const { conceptsCell } = nodesModule('NL13', 'conceptsCell()');
  const WORD = { tapestryKey: tkey(1), name: 'word' };
  const DOG = { tapestryKey: tkey(2), name: 'dog' };
  const ANIMAL = { tapestryKey: tkey(3), name: 'animal' };
  const BREED = { tapestryKey: tkey(4), name: 'dog breed' };
  const cases = [
    ['the word last, among others', [BREED, DOG, WORD], WORD.tapestryKey, [BREED, DOG]],
    ['the word between two: the order kept', [ANIMAL, WORD, DOG], WORD.tapestryKey, [ANIMAL, DOG]],
    ['the word alone', [WORD], WORD.tapestryKey, [WORD]],
    ['no word among them', [DOG, ANIMAL], WORD.tapestryKey, [DOG, ANIMAL]],
    ['no concepts', [], WORD.tapestryKey, []],
    ['a null wordKey keeps every concept', [DOG, WORD, ANIMAL], null, [DOG, WORD, ANIMAL]],
    ['a null wordKey, one concept', [WORD], null, [WORD]],
  ];
  const wrong = [];
  for (const [what, concepts, wordKey, want] of cases) {
    const before = show(concepts);
    let got;
    try { got = conceptsCell(concepts, wordKey); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!same(got, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
    if (show(concepts) !== before) wrong.push(`${what}: conceptsCell changed its list`);
  }
  assert(wrong.length === 0, `NL13: ${wrong.join('; ')} (${ADR} Decision 7, "The cells", Concepts: "leaves out the concept word, told by the answer's wordKey, unless it is the only concept" (Q3); ${PLAN}, conceptsCell(concepts, wordKey))`);
});

test('NL14: settleLabels. A 0 count drops the label, and so does a label missing from the counts. Null counts give the same view. Nothing to drop gives the same view object. The other parts of the view are kept', () => {
  const { settleLabels } = nodesModule('NL14', 'settleLabels()');
  // The counts as graph list-labels answers them: its `labels`, each { label, count }.
  const COUNTS = [
    { label: 'GraphChange', count: 6190 },
    { label: 'ListHeader', count: 0 },
    { label: 'NostrEventTag', count: 19241 },
    { label: 'TapestryNode', count: 29320 },
  ];
  const at = { filter: 'rover', choice: 'all', sort: 'labels', dir: 'desc', page: 3 };
  const SAME = 'the same view';
  const cases = [
    ['no label pressed', [], COUNTS, SAME],
    ['every pressed label counted above 0', ['NostrEventTag', 'GraphChange'], COUNTS, SAME],
    ['a pressed label with a 0 count dropped', ['GraphChange', 'ListHeader'], COUNTS, ['GraphChange']],
    ['a pressed label missing from the counts dropped', ['NostrEventTag', 'Superset'], COUNTS, ['NostrEventTag']],
    ['every pressed label dropped', ['ListHeader', 'JSONSchema'], COUNTS, []],
    ['null counts: the same view', ['ListHeader', 'Superset'], null, SAME],
    ['no counts at all: every pressed label dropped', ['TapestryNode'], [], []],
  ];
  const wrong = [];
  for (const [what, labels, counts, want] of cases) {
    const v = { ...at, labels };
    const before = show(v);
    let got;
    try { got = settleLabels(v, counts); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (show(v) !== before) wrong.push(`${what}: settleLabels changed the view it was given`);
    if (want === SAME) {
      if (got !== v) wrong.push(`${what}: want the same view object back, got ${show(got)}`);
      continue;
    }
    if (!same(got, { ...at, labels: want })) wrong.push(`${what}: want ${show({ ...at, labels: want })}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `NL14: ${wrong.join('; ')} (${ADR} Decision 7, "The view in the address": "Once the counts are in, a pressed label whose count is 0 is dropped"; "A label the answer lacks counts 0"; ${PLAN}, settleLabels(view, counts))`);
});

test('NL15: requestOf. Page 3 gives offset 50, with limit 25 and pov everyone. sort and dir are always there. An empty filter is left out. Two labels give two labels values, in order', () => {
  const { requestOf } = nodesModule('NL15', 'requestOf()');
  const keysOf = (q) => [...new Set([...q.keys()])].sort();
  const base = ['dir', 'limit', 'offset', 'pov', 'sort'];
  const cases = [
    ['page 3', view(3), { pov: 'everyone', limit: '25', offset: '50', sort: 'name', dir: 'asc' }, {}],
    ['page 1, the defaults', NODES_VIEW, { pov: 'everyone', limit: '25', offset: '0', sort: 'name', dir: 'asc' }, {}],
    ['page 600', view(600), { offset: '14975' }, {}],
    ['by labels, Z to A', view(1, { sort: 'labels', dir: 'desc' }), { sort: 'labels', dir: 'desc', offset: '0' }, {}],
    ['a filter', view(2, { filter: 'rover' }), { filter: 'rover', offset: '25' }, {}],
    ['two labels, in the view\'s order', view(1, { labels: ['NostrEventTag', 'GraphChange'] }), {}, { labels: ['NostrEventTag', 'GraphChange'] }],
    ['the ADR\'s example', EXAMPLE_VIEW, { pov: 'everyone', limit: '25', offset: '50', sort: 'labels', dir: 'desc', filter: 'rover' }, { labels: ['NostrEventTag', 'GraphChange'] }],
  ];
  const wrong = [];
  for (const [what, v, singles, lists] of cases) {
    let q;
    try { q = requestOf(v); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); continue; }
    if (!(q instanceof URLSearchParams)) { wrong.push(`${what}: requestOf gives ${show(q)}, not a URLSearchParams`); continue; }
    for (const [k, want] of Object.entries(singles)) if (q.get(k) !== want) wrong.push(`${what}: ${k} is ${show(q.get(k))}, want ${show(want)}`);
    for (const [k, want] of Object.entries(lists)) if (!same(q.getAll(k), want)) wrong.push(`${what}: the ${k} values are ${show(q.getAll(k))}, want ${show(want)}`);
    const wantKeys = [...base, ...(v.filter ? ['filter'] : []), ...(v.labels.length ? ['labels'] : [])].sort();
    if (!same(keysOf(q), wantKeys)) wrong.push(`${what}: the request's parameters are ${show(keysOf(q))}, want ${show(wantKeys)} (${show(String(q))})`);
    if (q.getAll('pov').length !== 1 || q.getAll('sort').length !== 1 || q.getAll('dir').length !== 1) wrong.push(`${what}: pov, sort and dir stand once each; got ${show(String(q))}`);
  }
  assert(wrong.length === 0, `NL15: ${wrong.join('; ')} (${ADR} Decision 7, "The read the view asks for": pov=everyone, limit=25, offset=(page - 1) x 25, sort, dir, filter and each label, "as URLSearchParams with one labels per label"; ${PLAN}, requestOf(view))`);
});

/** The source with comments and string literals blanked (test/tapestry-explorer-lib.test.js's L1). */
function codeOnly(src) {
  return src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g, (m) => (m[0] === '/' ? ' ' : m[0] + m[0]));
}

test('NL16: src/lib/explorerNodes.js is plain CommonJS with no require and no import (test/tapestry-explorer-wiring.test.js\'s S2 checks its alias)', () => {
  const file = path.join(LIB_DIR, 'explorerNodes.js');
  assert(fs.existsSync(file), `NL16: src/lib/explorerNodes.js does not exist yet (${ADR} Implementation notes, "Shared logic")`);
  const code = codeOnly(fs.readFileSync(file, 'utf8'));
  const wrong = [];
  if (!/\bmodule\.exports\b/.test(code)) wrong.push('it does not use module.exports');
  if (/^\s*export\b/m.test(code)) wrong.push('it uses an ES export');
  if (/\brequire\s*\(/.test(code)) wrong.push('it holds a require()');
  if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('it holds an import');
  assert(wrong.length === 0, `NL16: ${wrong.join('; ')} (${ADR} Implementation notes, "Shared logic": plain CommonJS, no requires)`);
});

// ── Amendment 3: a graph of more than 50,000 nodes ──────────────────────────────────────────────────────────────

const A3 = `${ADR} Amendment 3`;
const figure = (x) => x.toLocaleString('en-US');
const fillIn = (template, values) => Object.entries(values).reduce((t, [k, v]) => t.split(`{${k}}`).join(String(v)), template);

test('NL17: the words of a graph past the bound. WORDS.X244 and WORDS.X245 are each a title and a body, and WORDS.X246 one string, each verbatim from the words file (PRD D60)', () => {
  const want = { X244: words('X244'), X245: words('X245'), X246: words('X246')[0] };
  assert(want.X244.length === 2 && want.X245.length === 2 && words('X246').length === 1, `NL17: the words file's X244 and X245 hold a title and a body, and X246 one string; got ${show(want)}; the words file changed`);
  const M = wordsModule('NL17');
  const wrong = Object.entries(want).filter(([id, v]) => !same(M.WORDS[id], v)).map(([id, v]) => `WORDS.${id} is ${show(M.WORDS[id])}, want ${show(v)}`);
  assert(wrong.length === 0, `NL17: ${wrong.join('; ')} (${A3}, "The words"; the words file's 5.16)`);
});

test('NL18: overOf. Null with no answer, with listed true, and with no listed at all. With listed false: X244 filled with held and bound when the view it was read for presses no label, X245 when it presses any; each figure written as the page writes a count', () => {
  const M = nodesModule('NL18', 'overOf()');
  const wf = { X244: words('X244'), X245: words('X245') };
  const base = { pov: { name: 'everyone' }, wordKey: null, total: null, matched: null, offset: 0, nodes: [], bound: 50000 };
  const W = wordsModule('NL18').WORDS;
  const cases = [
    ['no answer', null, view(1), null],
    ['listed true', { ...base, total: 3354, matched: 3354, listed: true, held: 3354 }, view(1, { labels: ['NostrEventTag'] }), null],
    ['no listed key', { ...base, total: 29320, matched: 29320 }, view(1), null],
    ['every node', { ...base, listed: false, held: 3883481 }, view(1), { title: wf.X244[0], body: fillIn(wf.X244[1], { n: figure(3883481), bound: figure(50000) }) }],
    ['person nodes', { ...base, listed: false, held: 3138805 }, view(1, { labels: ['NostrUser'] }), { title: wf.X245[0], body: fillIn(wf.X245[1], { n: figure(3138805), bound: figure(50000) }) }],
    ['two labels', { ...base, listed: false, held: 70000, bound: 40000 }, view(2, { labels: ['NostrEventTag', 'GraphChange'], filter: 'rover' }), { title: wf.X245[0], body: fillIn(wf.X245[1], { n: figure(70000), bound: figure(40000) }) }],
  ];
  const wrong = cases.map(([name, answer, asked, want]) => {
    const got = M.overOf(answer, asked, W);
    return same(got, want) ? null : `${name}: got ${show(got)}, want ${show(want)}`;
  }).filter(Boolean);
  assert(wrong.length === 0, `NL18: overOf(answer, asked, WORDS), asked the view the answer was read for: ${wrong.join('; ')} (${A3}, "The page")`);
  const probe = { ...W, X244: ['T4', 'b4 {n} of {bound}'], X245: ['T5', 'b5 {n} of {bound}'] };
  const p = M.overOf({ ...base, listed: false, held: 60000 }, view(1), probe);
  assert(same(p, { title: 'T4', body: 'b4 60,000 of 50,000' }), `NL18: overOf takes its words from the WORDS it is given; got ${show(p)}`);
});

test('NL19: labelOff. Off while the counts read, at a count of 0, and when the counts failed unless pressed. With stored counts, off above the bound unless pressed; at the bound, below it, and with counts that are not stored, on', () => {
  const M = nodesModule('NL19', 'labelOff()');
  const small = { bound: 50000, stored: false };
  const large = { bound: 50000, stored: true };
  const cases = [
    ['reading', 'pending', false, null, true],
    ['reading, pressed', 'pending', true, large, true],
    ['count 0', 0, false, small, true],
    ['counts failed', null, false, null, true],
    ['counts failed, pressed', null, true, null, false],
    ['a count', 19241, false, small, false],
    ['a large count not stored', 3138805, false, small, false],
    ['stored, above the bound', 3138805, false, large, true],
    ['stored, above the bound, pressed', 3138805, true, large, false],
    ['stored, at the bound', 50000, false, large, false],
    ['stored, one past the bound', 50001, false, large, true],
    ['stored, below', 3354, false, large, false],
    ['a count, no answer kept', 3354, false, null, false],
  ];
  const wrong = cases.filter(([, count, pressed, counted, want]) => M.labelOff(count, pressed, counted) !== want)
    .map(([name, count, pressed, counted, want]) => `${name}: labelOff(${show(count)}, ${pressed}, ${show(counted)}) is ${show(M.labelOff(count, pressed, counted))}, want ${want}`);
  assert(wrong.length === 0, `NL19: ${wrong.join('; ')} (${ADR} Decision 7, "The label buttons"; ${A3}, "The page")`);
});

// ── runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #1: the Nodes table's words, address, view and cell logic under src/lib${NL}`);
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
