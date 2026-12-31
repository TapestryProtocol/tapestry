'use strict';
/**
 * tapestry-explorer-read #3 and #4: one concept's page, rendered in Node from the outside. Its address and tabs, its
 * head, "Overview" with its names, description, counts and two cards, the Elements and Sets tables (story 3), the
 * Properties, Core nodes and Relationships tables with their notes and the type filter (story 4), the four outcomes of
 * the page read, every part's designed states, and the reads it sends.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 *        engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md
 *        engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md
 *        engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md
 *        engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md
 *        engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md
 *        engineering-team/decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *        engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md
 *        engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md
 *        engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.test-plan.md
 *
 * Stack-free. The suite loads ui/src/pages/explorer/explorerRoutes.jsx through test/helpers/jsxRender.js and mounts its
 * routes under one route '/explorer', as App.jsx does, with a stand-in for ExplorerPage: a component that renders
 * <Outlet context={{ onReadStatus }} /> and records each status the page hands it. Story 1's page suite tests the gate
 * and the frame. The test stands in for:
 *   - react-router-dom (plan, "The stand-in router"): route objects matched by React Router's ranking (a static segment
 *     over a :param over a splat, an index route over its parent), Outlet with its context, useOutletContext,
 *     useParams, useLocation with a key for each navigation, useSearchParams whose setter records each write with its
 *     options, useNavigate, Navigate (in an effect, with replace), Link and NavLink as an `a` whose press navigates
 *     (NavLink sets aria-current="page" when active, as React Router's does, `end` honored), and Back. A relative `to`
 *     resolves against its route's path; inside a splat route a relative `to` fails the test, so the page gives
 *     absolute addresses there;
 *   - the design system's Button and Card (ds/), as story 2's table suite stubs them;
 *   - fetch, which answers the eight reads from a fake graph (makeGraph) by path and query, pages by `limit` and an
 *     index cursor, and lets a test hold, fail or refuse any read. Story 4's three reads answer each concept's
 *     property rows with its schemaFields, its core nodes with its missing roles, and its relationships, each in the
 *     shape of ADR 0004 Decisions 1 to 3;
 *   - layout: each element that takes a ref gets a stand-in node 20 px a line of 60 characters of its text, whose
 *     clientHeight stops at six lines, so a description over 360 characters overflows its clamp.
 * Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read at run time. Two come
 * from elsewhere, also read at run time: the singular form of X119, which the words file lacks, made from X119 as
 * story 1's W2 makes WORDS.X119one, and B31's eight role words from product-team/guides/tapestry-explorer-design-guide.md.
 *
 *   CG1  /explorer and any unknown path under it open the Concepts table with replace; a Name link and a bold "word"
 *        in a "Sits under" cell open a concept's Overview; the head reads K3 and the name; the tabs, X177's first six,
 *        stand in a nav named L4, the tab in view aria-current="page"
 *   CG2  addresses: a tab press pushes and Back returns; the page read runs once across tabs; each tab's address opens
 *        it again, the three new tabs included; an unknown tab redirects to Overview with replace; Back from a
 *        concept returns to the Concepts table with its view, read again
 *   CG3  a key that names no node, and a key that is no tapestryKey at all (review round 1, Blocking 2): X49, X50
 *        with the key, "Go to Concepts"; no tab, no other read
 *   CG4  a header with no superset: its name (X84 without one), X100, "Go to Concepts"; no tab, no other read
 *   CG5  a node of another kind: the resolve read, the node's name (X84 without one), "Go to Concepts"; its failure
 *        X43 "this concept" with Try again, which repeats the resolve read alone
 *   CG6  Names and Description (X93); no Description row without one; a long one clamps with X70; X84 as a title
 *   CG7  the three counts (X94, W6, a comma); each links to its tab, "{n} properties" to Properties (story 4); a count
 *        equals its table's total; a still bar while they read; X40 under the strip X43 "the counts", Try again alone
 *   CG8  "Under which concepts" (X95): X96 lines, bold concept names, plain set names; each bold name of another
 *        concept a link to its Overview, the bold "word" of X97 too (review round 1, Blocking 1); X97; X88; the title
 *        in h4; while it reads the caption X85 over three bars; failure
 *   CG9  "Tapestries that list this concept" (X98): A to Z without case, plain text, every page; empty line; the
 *        title in h4; while it reads the caption X85 over three bars; failure
 *   CG10 the page read: X85 "Reading this concept…", a bar for the title and a card of three bars, and no other read
 *        while it runs; X43 with Try again
 *   CG11 every read's query, pov=everyone, GET, story 4's three included; a 401 or 403 from any read goes to the gate
 *   CG12 Elements (B7): X102's headings, "Directly in these sets" with X82 and X70, the sort by its words, the filter box
 *        X79, the totals, 1,408 rows over 57 pages with "Go to page", X107 and X108, no choice row, the caption X85
 *        over skeleton rows, X43 with Try again
 *   CG13 Sets (B31): CP4, X121's headings, the caption "superset" (X183), "Sits inside" with X148 and X82, the sorts,
 *        the filter box X79, paging, every page of the read, the caption X85, X43 with Try again
 *   CG14 each table's view in the address with replace; opening the address again shows the same rows
 *   CG15 the files the ADRs name, story 4's three tables among them, and ExplorerPage rendering <Outlet> with its
 *        context and a key
 *   CG16 a table cell that holds a button carries explorer-cell-control, and no other cell does (review round 1,
 *        Non-blocking 3)
 *   CG17 Properties (B9): CP5, X116; one row a property node; X117's words with the stored word in mono, an unknown
 *        word in mono alone, an empty cell; X118's Yes, No, an empty cell; parents with X82; "Takes its values from"
 *        as links, a set's name as plain text, or "No concept"; plain names; the triangle; the sorts and their address
 *        keys; X79 over 10 rows; X94 and W6; X73; X80; the check figures of dog, custom nip and physics glossary entry
 *   CG18 the notes under Properties: X120 then X119 on dog; X119's singular for one field; no X119 when the schema
 *        could not be read; no row means no table and no total line, while the notes stand
 *   CG19 Core nodes (B31, B33): CP6, X122; the rows in B31's role order; labels in mono; plain names; no sort button,
 *        filter box or pager, even over 25 rows; L20's "{n} nodes"; a doubled role; X123 and "Not set"
 *   CG20 Relationships (B8): CP7, X112; opens sorted by From; X113's words and a further graph's name; plain names and
 *        types; the sorts; the box X79 by the whole table's count; the filter by either end; X81; dog's check
 *        figures; every page of a read of 1,800 rows
 *   CG21 the type filter: buttons A to Z without case, each its type and its count over the whole table; aria-pressed;
 *        X114 beside them, above the headings; the opening set; a press goes to page 1 and writes `type` with replace;
 *        the address opens the same types again; X115 with the buttons staying; a stale type settles away
 *   CG22 each new table's designed states (B34): X85 a render after its region over skeleton rows; no type buttons
 *        while reading; X43 with Try again, which repeats that read alone while the rest stays
 *   CG23 the Properties and Relationships views in their addresses with replace, opened again; Core nodes writes no
 *        view
 *   CG24 a later page of a read: on word's Relationships, a 500 on page 2 shows X43 with Try again and no row from
 *        page 1; a 403 on page 2 goes to the gate as a 403 on page 1 does (story 4's review round 1, Non-blocking 1)
 *   CG25 Elements: each element's name is a link to nodePath(element, concept); the sets stay plain text (story 5)
 *   CG26 Core nodes: the concept header's name links to nodePath(header); every other role's name stays plain (story 5)
 *   CG27 Relationships: an end with element: true links to nodePath(key, concept), the concept header's end to
 *        nodePath(header), and every other end and every type stays plain text (story 5)
 *   CG28 "Overview" ends with X99, a quiet link to nodePath(header), after every card (story 5)
 *   CG29 with the fake's default check-elements answer (no JSON Schema), the Elements table shows X110 in the caption's
 *        place, two headings, no choice row and no strip, after one check-elements request (story 7)
 *
 * Review round 1 added the malformed key to CG3, the links and the reading state to CG8, the reading state to CG9 and
 * CG10, and CG16. p.statuses records each render's status regions, so a test can see a caption arrive a render after
 * its region (B34).
 *
 * Story 4 changed CG1 and CG2 (X177's first six tabs, and the three new tabs' addresses), CG7 ("{n} properties" links
 * to Properties, whose total equals it), CG11 (the three new reads' queries, and a 401 or 403 from each) and CG15 (the
 * three table files), and added CG17 to CG23. The fake gained the kinds properties, core and relationships. Its graph
 * gained, for each concept, property rows with schemaFields, core nodes with missing roles, and relationships, bound to
 * the story's check figures: dog (1 property, its notes X120 and X119 "slug, breed, name"; 8 core nodes; 9
 * relationships, 8 as it opens), custom nip (5 properties), physics glossary entry (16 properties, four sources) and
 * word (1,800 relationships, nine pages of 200). The edge cases have concepts of their own: legacy thing (an unknown
 * type word, a null type, a null required, three parents, sources with and without a concept, an unreadable schema),
 * single (X119 for one field), no pp (no property row), doubled (a role held twice), no schema (two missing roles),
 * crowded (30 core nodes) and kennel (13 relationships, 10 as it opens, a further graph, a lowercase type).
 *
 * Story 4's review round 1 added CG24. It guards what the build does on a later page, so it passes now.
 *
 * Story 5 (ADR tapestry-explorer-read/0005 Decision 6) added CG25 to CG28, the links into a word's page, built here as
 * nodePath of src/lib/explorerAddress.js will build them: /explorer/node/{key}, then ?from={concept key} when a concept
 * is named. The fake's relationships gained, on each end, `element`, as list-concept-relationships now answers it: true
 * for an element of the concept (its elements' tapestryKeys), false for every other end, the concept header's among
 * them (the plan's RL21). Elements already carried their keys. Story 5 also narrowed three checks that said every name
 * in a table stays plain text: CG12 now asks it of the set names, CG19 of every role but the concept header, and CG20 of
 * the types; CG25 to CG27 say which names are links.
 *
 * Story 7 (ADR tapestry-explorer-read/0007 Decisions 3 and 4) gives the Elements table a column of marks, which the page
 * works out with graph check-elements, the fake's ninth read (kind 'marks'). Its default answer says the concept has no
 * JSON Schema: `schemas: []`, and each key an element with built false, json 'missing' and no check. So each Elements
 * test of story 3 reads its table as before, two columns and no choice row, with X110 over it, and the marks themselves
 * are tested in test/tapestry-explorer-marks.test.js. Story 7 changed CG11, whose list of every read the page sends
 * gains check-elements for dog's one element, and added CG29.
 *
 * EXPECTED NOW (story 7, pre-implementation): CG1 to CG10 and CG12 to CG28 pass. CG11 fails on its list of reads:
 * the page sends no check-elements request (ADR tapestry-explorer-read/0007 Decision 3). CG29 fails on its first check,
 * the one check-elements request the page does not send.
 *
 * EXPECTED NOW (story 5, pre-implementation): CG1 to CG24 pass. CG25 to CG28 fail, each on its first link check after
 * a check of the fake, naming the missing link: an element's name, the concept header's name in Core nodes and in
 * Relationships, and X99 are plain text or absent today (ADR tapestry-explorer-read/0005 Decision 6).
 *
 * EXPECTED NOW (story 4, pre-implementation): CG3 to CG6, CG8 to CG10, CG12 to CG14 and CG16 pass. CG1, CG2, CG7,
 * CG11, CG15 and CG17 to CG23 fail. Today a path under a concept past /sets opens its Overview with replace, so every
 * test that opens a new tab first asserts that its address stays and names ADR 0004 Decision 4. CG1 fails on the tab
 * row's three tabs, CG7 on "{n} properties" as plain text, CG11 on the missing tab, and CG15 names the three missing
 * table files.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const GUIDE_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-guide.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const ADR4 = 'ADR tapestry-explorer-read/0004';
const ADR7 = 'ADR tapestry-explorer-read/0007';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (key, tab) => `/explorer/concept/${key}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
// The Sets table's own address: the bare Sets path opens the Tree view (ADR concept-sets-workspace/0003 Decisions 1 and 2).
// CG2's tab addresses, CG11's 401 from the sets read, CG13, CG14 and CG16 mount it. The Sets tab's link stays the bare
// path (CG1), so a press on it opens Tree, whose reads the fake server answers too (list-set-links among them).
const setsTable = (key) => `${conceptPath(key, 'sets')}?view=table`;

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
  const q = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const x85 = words('X85');
  wCache = {
    conceptsTitle: words('X172')[0],
    K3: { kind: words('K3', 'Kind line')[0] },
    K4: words('K4', 'Kind line')[0],
    L4: words('L4', 'Accessible name')[0],
    W6: words('W6', 'Words'),
    X33: words('X33')[0], X40: words('X40')[0], X43: words('X43')[0],
    X49: words('X49')[0], X50: words('X50')[0], X51: words('X51'),
    X70: words('X70'), X71: words('X71'), X72: words('X72')[0], X76: words('X76')[0], X79: words('X79'),
    X82: words('X82')[0], X84: words('X84')[0], X85: x85, X88: words('X88')[0], X93: words('X93'), X94: words('X94'),
    X95: words('X95')[0], X96: words('X96')[0], X97: words('X97')[0], X98: words('X98'), X100: words('X100')[0], X101: words('X101')[0],
    X102: words('X102'), X107: words('X107')[0], X108: words('X108')[0], X121: words('X121'), X148: words('X148')[0],
    X177: words('X177'), X178: words('X178'), X183: words('X183'), X242: words('X242')[0], CP4: words('CP4', 'Caption')[0],
    // Story 4's words (ADR tapestry-explorer-read/0004 Decision 9).
    CP5: words('CP5', 'Caption')[0], CP6: words('CP6', 'Caption')[0], CP7: words('CP7', 'Caption')[0],
    AN2: words('AN2', 'Accessible name'), L20: words('L20'), X73: words('X73')[0], X80: words('X80')[0], X81: words('X81')[0],
    X112: words('X112'), X113: words('X113'), X114: words('X114')[0], X115: words('X115')[0], X116: words('X116'),
    X117: words('X117'), X118: words('X118'), X119: words('X119')[0], X120: words('X120')[0], X122: words('X122'),
    X123: words('X123')[0], clear: words('B34', 'Words')[0],
    X119one: singularX119(),
    roleWords: guideRoleWords(),
    // FILLS, as the lib suite's CW3 and CW6 pin them.
    counts: words('B34', 'Words')[1],
    thisConcept: 'this concept',
    under: 'the concepts this concept sits under',
    tapestries: 'the tapestries that list this concept',
    elementsOf: x85[2].slice('Reading '.length, -1),
    setsOf: 'the sets of the concept **{concept}**',
    propertiesOf: 'the properties of the concept **{concept}**',
    coreNodesOf: 'the core nodes of the concept **{concept}**',
    relationshipsOf: 'the relationships of the concept **{concept}**',
  };
  return wCache;
}
/** The singular form of X119, which the words file lacks (ADR tapestry-explorer-read/0004 Decision 10, case 5): X119
 *  with "{n} fields that have" made "1 field that has", as story 1's W2 checks WORDS.X119one. */
function singularX119() {
  const many = words('X119')[0];
  assert(many.includes('{n} fields that have'), `X119 reads "{n} fields that have", so its singular form can be made from it; got ${show(many)}`);
  return many.replace('{n} fields that have', '1 field that has');
}
/** B31's eight role words for the Core nodes table, in its order (design guide, B31). */
function guideRoleWords() {
  const md = fs.readFileSync(GUIDE_MD, 'utf8');
  const m = md.match(/Eight rows in this order: ([^.\n]+)\./);
  assert(m, 'the design guide\'s B31 lists the Core nodes rows in a sentence "Eight rows in this order: ...."');
  const list = m[1].split(', ').map((s) => s.trim());
  assert(list.length === 8, `B31 names eight roles; got ${JSON.stringify(list)}`);
  return list;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);
const n = (x) => x.toLocaleString('en-US');
const countWords = (which, count) => {
  const w = W();
  const i = { sets: 0, properties: 1, elements: 2 }[which];
  return count === 1 ? w.W6[i] : fill(w.X94[i], { n: n(count) });
};
const namesLine = (names) => {
  const [one, two] = W().X93[1].split(' · ');
  if (names.singular && names.plural) return fill(W().X93[1], names);
  if (names.singular) return fill(one, names);
  if (names.plural) return fill(two, names);
  return null;
};
const moreWords = (list) => {
  const w = W();
  const ns = list.map((x) => (x.name == null ? w.X84 : x.name));
  if (ns.length <= 2) return ns.join(', ');
  return `${ns.slice(0, 2).join(', ')} ${fill(w.X82, { n: ns.length - 2 })}`;
};
/** The links of "Under which concepts", in the lines' order, as [words, href]: each step of the chain as the concept
 *  above (B) and, from the second line, as the concept below (A); then the two bold "word"s of X97 after an outside
 *  chain or alone. This concept's name and X88's "word" link nowhere (review round 1, Blocking 1; the lib suite's CC7). */
function underLinks(placement) {
  const out = [];
  const chain = placement.chain || [];
  const steps = placement.steps || [];
  if (placement.reading === 'reaches-word' || placement.reading === 'outside') {
    chain.forEach((step, i) => {
      if (i > 0) out.push([chain[i - 1].name, conceptPath(chain[i - 1].tapestryKey)]);
      out.push([step.name, conceptPath(step.tapestryKey)]);
      const s = steps[i];
      if (s && s.superset && s.superset.tapestryKey) out.push([s.superset.name, nodePath(s.superset.tapestryKey)]);
      if (s && s.set && s.set.tapestryKey) out.push([s.set.name, nodePath(s.set.tapestryKey)]);
    });
  }
  if (placement.reading === 'outside' || placement.reading === 'under-none') out.push(['word', conceptPath(WORD_KEY)], ['word', conceptPath(WORD_KEY)]);
  return out;
}
/** The lines of "Under which concepts", with ** around each bold part (ADR Decision 10, the lib suite's CC3). */
function underExpected(placement, name) {
  const w = W();
  if (placement.reading === 'is-word') return [w.X88];
  if (placement.reading === 'no-superset') return [];
  const out = [];
  let A = name;
  placement.chain.forEach((step, i) => {
    const s = placement.steps[i];
    out.push(fill(w.X96, { A, B: step.name, 'superset of A': s.superset.name, 'set of B': s.set.name }));
    A = step.name;
  });
  if (placement.reading === 'outside' || placement.reading === 'under-none') out.push(fill(w.X97, { concept: name }));
  return out;
}

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const key = (slug) => `tk-${slug}`;
const WORD_KEY = key('word');
const sup = (plural) => `superset for the concept of ${plural}`;
const ref = (slug, name) => ({ tapestryKey: key(slug), name });
const nodeOf = (slug, name, kind = 39999) => ({ tapestryKey: key(slug), name, address: `${kind}:${AUTHOR}:${slug}`, author: AUTHOR, own: false });
const el = (slug, name, sets) => ({ ...nodeOf(slug, name), sets });
const st = (slug, name, o = {}) => ({ ...nodeOf(slug, name), superset: !!o.superset, inside: o.inside || [], elements: o.elements || 0 });
const cnt = (sets, properties, elements) => ({ sets, properties, elements });
const pl = (reading, chain = [], steps = []) => ({ reading, chain, steps });
const pad = (i, w = 2) => String(i).padStart(w, '0');
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Text A to Z without case, then as written (ADR tapestry-explorer-read/0004 Decision 8: the type buttons' order). */
const byLower = (a, b) => byCodePoint(a.toLowerCase(), b.toLowerCase()) || byCodePoint(a, b);

// ── story 4's parts of a concept: core nodes, property rows and relationships (ADR 0004 Decisions 1 to 3) ──────────

/** `_concepts.js`' ROLES, in B31's order. */
const ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const ROLE_NAME = { jsonSchema: 'JSON schema', primaryProperty: 'primary property', properties: 'set of properties', propertyTreeGraph: 'property tree graph', conceptGraph: 'concept graph', coreNodesGraph: 'core nodes graph' };
// Each role's labels, A to Z without case, as the read answers them. dog's core nodes graph reads ListItem, NostrEvent,
// TapestryNode (story, check figure).
const LABELS = {
  conceptHeader: ['ListHeader', 'NostrEvent', 'TapestryNode'],
  superset: ['ListItem', 'NostrEvent', 'Superset', 'TapestryNode'],
  jsonSchema: ['JSONSchema', 'ListItem', 'NostrEvent', 'TapestryNode'],
  primaryProperty: ['ListItem', 'NostrEvent', 'Property', 'TapestryNode'],
  properties: ['ListItem', 'NostrEvent', 'Set', 'TapestryNode'],
  propertyTreeGraph: ['ListItem', 'NostrEvent', 'TapestryNode'],
  conceptGraph: ['ListItem', 'NostrEvent', 'TapestryNode'],
  coreNodesGraph: ['ListItem', 'NostrEvent', 'TapestryNode'],
};
const WIRING = { jsonSchema: 'IS_THE_JSON_SCHEMA_FOR', primaryProperty: 'IS_THE_PRIMARY_PROPERTY_FOR', properties: 'IS_THE_PROPERTIES_SET_FOR', propertyTreeGraph: 'IS_THE_PROPERTY_TREE_GRAPH_FOR', conceptGraph: 'IS_THE_CONCEPT_GRAPH_FOR', coreNodesGraph: 'IS_THE_CORE_GRAPH_FOR' };
const endOf = (x) => ({ tapestryKey: x.tapestryKey, name: x.name });
const relRow = (type, from, to, listedBy, classThread) => ({ type, from: endOf(from), to: endOf(to), listedBy, classThread });
const lister = (x) => ({ role: x.role, tapestryKey: x.tapestryKey, name: x.name });
const relOrder = (a, b) => byCodePoint(a.type, b.type) || byCodePoint(a.from.tapestryKey, b.from.tapestryKey) || byCodePoint(a.to.tapestryKey, b.to.tapestryKey);
const slugOf = (tapestryKey) => tapestryKey.slice('tk-'.length);

/**
 * A concept's core nodes, missing roles, property rows, schemaFields and relationships, as story 4's reads answer them.
 * By default: one node in each role, named "{role} for the concept of {plural}"; one property row (the primary
 * property, under the JSON Schema) when the concept counts one property, and none when it counts none; the rows the
 * core nodes graph, the concept graph and the property tree graph list, as dog's do; and the class thread's rows over
 * the concept's own sets and elements. The options `missing`, `extraCore`, `props`, `schemaFields` and `rels` change
 * them for a case.
 */
function partsOf(c) {
  const more = c.more;
  if (!c.hasSuperset) return { core: [], missing: [], properties: [], schemaFields: { read: false, withNoNode: [] }, relationships: [] };
  const plural = c.names.plural || c.name || c.slug;
  const top = c.sets.find((s) => s.superset);
  const missing = more.missing || [];
  const base = (role) => {
    if (role === 'conceptHeader') return { role, ...nodeOf(c.slug, c.name, 39998), labels: LABELS[role] };
    if (role === 'superset') return { role, ...(top ? nodeOf(slugOf(top.tapestryKey), top.name) : nodeOf(`${c.slug}-superset`, sup(plural))), labels: LABELS[role] };
    return { role, ...nodeOf(`${c.slug}-${role}`, `${ROLE_NAME[role]} for the concept of ${plural}`), labels: LABELS[role] };
  };
  const extra = (more.extraCore || []).map((x) => ({ role: x.role, ...nodeOf(x.slug, x.name), labels: LABELS[x.role] }));
  const core = ROLES.flatMap((role) => (missing.includes(role) ? [] : [base(role), ...extra.filter((x) => x.role === role)].sort(byKey)));
  const one = (role) => core.find((x) => x.role === role) || null;

  const pp = one('primaryProperty');
  const schema = one('jsonSchema');
  const ppRow = pp && { ...nodeOf(slugOf(pp.tapestryKey), pp.name), primary: true, parents: schema ? [endOf(schema)] : [], type: 'object', required: true, description: null, valuesFrom: [] };
  const field = (slug, name, o = {}) => ({
    ...nodeOf(slug, name), primary: false, parents: o.parents || [endOf(pp)], type: o.type === undefined ? 'string' : o.type,
    required: o.required === undefined ? false : o.required, description: o.description === undefined ? null : o.description, valuesFrom: o.valuesFrom || [],
  });
  const properties = more.props ? more.props({ ppRow, field }) : (c.counts.properties === 1 && ppRow ? [ppRow] : []);

  const header = one('conceptHeader');
  const superset = one('superset');
  const cng = one('coreNodesGraph');
  const ptg = one('propertyTreeGraph');
  const list = [];
  if (superset) list.push(relRow('IS_THE_CONCEPT_FOR', header, superset, [one('conceptGraph'), cng].filter(Boolean).map(lister), true));
  if (cng) for (const role of Object.keys(WIRING)) for (const x of core.filter((y) => y.role === role)) list.push(relRow(WIRING[role], x, header, [lister(cng)], false));
  if (pp && schema && ptg) list.push(relRow('IS_A_PROPERTY_OF', pp, schema, [lister(ptg)], false));
  const own = new Map(c.sets.map((s) => [s.tapestryKey, s]));
  for (const s of c.sets) for (const h of s.inside) if (own.has(h.tapestryKey)) list.push(relRow('IS_A_SUPERSET_OF', own.get(h.tapestryKey), s, [], true));
  for (const e of c.elements) for (const s of e.sets) if (own.has(s.tapestryKey)) list.push(relRow('HAS_ELEMENT', own.get(s.tapestryKey), e, [], true));
  const relationships = (more.rels ? more.rels(list, { one }) : list).sort(relOrder);
  // Story 5: each end carries `element`, as list-concept-relationships now answers it (ADR tapestry-explorer-read/0005
  // Decision 6): true for an element of this concept, false for every other end, the concept header's among them.
  const elementKeys = new Set(c.elements.map((e) => e.tapestryKey));
  for (const r of relationships) for (const end of [r.from, r.to]) end.element = elementKeys.has(end.tapestryKey);

  return { core, missing: ROLES.filter((r) => missing.includes(r)), properties, schemaFields: more.schemaFields || { read: true, withNoNode: [] }, relationships };
}

/** The graph the reads answer from. Each concept: its row's fields, its counts, placement, elements and sets, and
 *  story 4's parts (partsOf). */
function makeGraph() {
  const concepts = new Map();
  const C = (slug, o) => concepts.set(key(slug), {
    slug, key: key(slug), name: o.name === undefined ? slug : o.name,
    names: o.names || { singular: o.name === undefined ? slug : o.name, plural: null },
    description: o.description === undefined ? null : o.description, hasSuperset: o.hasSuperset !== false,
    counts: o.counts || cnt(0, 0, 0), placement: o.placement || pl('under-none'), elements: o.elements || [], sets: o.sets || [],
    more: o,
  });
  const DOG = ref('dog-superset', sup('dogs'));
  // Story 4's check figures: one property, the primary property; X120, then X119 with slug, breed and name; 8 core
  // nodes; 9 relationships, 8 of them listed and opening, and HAS_ELEMENT to Rover by the class thread alone.
  C('dog', {
    names: { singular: 'dog', plural: 'dogs' }, description: 'Dog is a concept.', counts: cnt(1, 1, 1),
    elements: [el('rover', 'Rover', [DOG])], sets: [st('dog-superset', DOG.name, { superset: true, elements: 1 })],
    schemaFields: { read: true, withNoNode: ['slug', 'breed', 'name'] },
  });
  const CN = ref('cn-superset', sup('custom nips'));
  const WC = ref('wc-superset', sup('written content'));
  const DN = ref('dn-superset', sup('draft nips'));
  const NH = ref('nh-superset', sup('nostrhub nips'));
  C('custom-nip', {
    name: 'custom nip', names: { singular: 'custom nip', plural: 'custom nips' }, description: 'A nostr NIP written outside the NIPs repository.',
    counts: cnt(3, 5, 11), placement: pl('outside', [ref('written-content', 'written content')], [{ superset: CN, set: WC }]),
    elements: [...Array.from({ length: 10 }, (_, i) => el(`dn-${pad(i + 1)}`, `draft nip ${pad(i + 1)}`, [DN])), el('decentralized-lists', 'Decentralized Lists', [NH])],
    sets: [st('cn-superset', CN.name, { superset: true, inside: [WC] }), st('dn-superset', DN.name, { inside: [CN], elements: 10 }), st('nh-superset', NH.name, { inside: [CN], elements: 1 })],
    // Story 4's check figure: 5 properties, name and slug text and required, description and kinds not, no source.
    props: ({ ppRow, field }) => [
      ppRow, field('cn-name', 'name', { required: true }), field('cn-slug', 'slug', { required: true }),
      field('cn-description', 'description', { description: 'A short summary of the NIP.' }), field('cn-kinds', 'kinds', { type: 'array' }),
    ],
  });
  const JS = ref('js-superset', sup('json schemas'));
  const VT = ref('vt-superset', sup('validation tools'));
  const WS = ref('word-superset', sup('words'));
  C('json-schema', {
    name: 'json schema', names: { singular: 'json schema', plural: 'json schemas' }, description: 'A JSON Schema.', counts: cnt(1, 1, 2),
    placement: pl('reaches-word', [ref('validation-tool', 'validation tool'), ref('word', 'word')], [{ superset: JS, set: VT }, { superset: VT, set: WS }]),
    elements: [el('js-a', 'schema a', [JS]), el('js-b', 'schema b', [JS])], sets: [st('js-superset', JS.name, { superset: true, inside: [VT], elements: 2 })],
  });
  C('word', {
    names: { singular: 'word', plural: 'words' }, description: 'A word.', counts: cnt(49, 1, 1408), placement: pl('is-word'),
    elements: Array.from({ length: 1408 }, (_, i) => el(`w-${pad(i + 1, 4)}`, `word element ${pad(i + 1, 4)}`, [WS])),
    sets: [st('word-superset', WS.name, { superset: true, elements: 1408 }), ...Array.from({ length: 48 }, (_, i) => st(`ws-${pad(i + 1)}`, `word set ${pad(i + 1)}`, { inside: [WS] }))],
    // Story 4: 1,800 relationships, so the read takes nine pages of 200. The 8 listed rows, 48 IS_A_SUPERSET_OF, and
    // 1,744 HAS_ELEMENT (ADR 0004 Decision 11's direct memberships): 1,408 in the superset and 7 in each word set.
    rels: (list) => [...list, ...Array.from({ length: 336 }, (_, i) => relRow('HAS_ELEMENT', ref(`ws-${pad(Math.floor(i / 7) + 1)}`, `word set ${pad(Math.floor(i / 7) + 1)}`), ref(`w-${pad(i + 1, 4)}`, `word element ${pad(i + 1, 4)}`), [], true))],
  });
  const IM = ref('image-superset', sup('images'));
  C('image', {
    names: { singular: 'image', plural: 'images' }, counts: cnt(1, 1, 0),
    placement: pl('reaches-word', [ref('word', 'word')], [{ superset: IM, set: WS }]), sets: [st('image-superset', IM.name, { superset: true, inside: [WS] })],
  });
  const PG = ref('pg-superset', sup('physics glossary entries'));
  C('physics', {
    name: 'physics glossary entry', names: { singular: 'physics glossary entry', plural: 'physics glossary entries' }, description: 'A term.',
    counts: cnt(32, 16, 55), placement: pl('reaches-word', [ref('word', 'word')], [{ superset: PG, set: WS }]),
    elements: Array.from({ length: 55 }, (_, i) => el(`pe-${pad(i + 1)}`, `physics entry ${pad(i + 1)}`, [PG])),
    sets: [st('pg-superset', PG.name, { superset: true, inside: [WS], elements: 55 }), ...Array.from({ length: 31 }, (_, i) => st(`ps-${pad(i + 1)}`, `physics set ${pad(i + 1)}`, { inside: [PG] }))],
    // Story 4's check figure: 16 properties, X117's seven stored words among them; relatedTerms, definedBy, project and
    // firstWrittenIn take their values from physics glossary entry, ruling, project and physics manuscript.
    props: ({ ppRow, field }) => {
      const from = (slug, name, plural) => [{ start: ref(`${slug}-superset`, sup(plural)), concept: ref(slug, name) }];
      return [
        ppRow,
        field('pg-term', 'term', { required: true }), field('pg-definition', 'definition', { required: true }),
        field('pg-related', 'relatedTerms', { type: 'array', valuesFrom: [{ start: PG, concept: ref('physics', 'physics glossary entry') }] }),
        field('pg-defined', 'definedBy', { valuesFrom: from('ruling', 'ruling', 'rulings') }),
        field('pg-project', 'project', { valuesFrom: from('project', 'project', 'projects') }),
        field('pg-first', 'firstWrittenIn', { valuesFrom: from('physics-manuscript', 'physics manuscript', 'physics manuscripts') }),
        field('pg-symbol', 'symbol'), field('pg-units', 'units'), field('pg-dimensionless', 'isDimensionless', { type: 'boolean' }),
        field('pg-rank', 'rank', { type: 'integer' }), field('pg-weight', 'weight', { type: 'number' }), field('pg-aliases', 'aliases', { type: 'array' }),
        field('pg-details', 'details', { type: 'object' }), field('pg-placeholder', 'placeholder', { type: 'null' }), field('pg-notes', 'notes'),
      ];
    },
  });
  // A concept whose element sits in five sets and whose superset sits inside three holders, for X82 and the sorts.
  const NS = ref('ns-superset', sup('nesteds'));
  const [SA, SB, SC, SD] = [ref('ns-a', 'a set'), ref('ns-b', 'B set'), ref('ns-c', 'c set'), ref('ns-d', 'd set')];
  C('nested', {
    names: { singular: 'nested', plural: 'nesteds' }, counts: cnt(5, 0, 3),
    elements: [el('nested-spread', 'Spread', [NS, SA, SB, SC, SD]), el('nested-lone', 'Lone', [SC]), el('nested-aardvark', 'Aardvark', [SD])],
    sets: [
      st('ns-superset', NS.name, { superset: true, inside: [ref('aa-holder', 'another holder'), ref('other-superset', sup('others')), ref('zz-holder', 'Zeta holder')], elements: 1 }),
      st('ns-a', SA.name, { inside: [NS], elements: 1 }), st('ns-b', SB.name, { inside: [NS], elements: 1 }),
      st('ns-c', SC.name, { inside: [NS], elements: 2 }), st('ns-d', SD.name, { inside: [NS], elements: 2 }),
    ],
  });
  C('long', { names: { singular: 'long', plural: null }, description: 'A long description that runs on. '.repeat(15).trim(), counts: cnt(1, 0, 0) });
  C('nameless', { name: null, names: { singular: null, plural: null }, counts: cnt(1, 0, 0) });
  C('bare', { names: { singular: 'bare', plural: null }, hasSuperset: false, placement: pl('no-superset') });
  C('bare-nameless', { name: null, names: { singular: null, plural: null }, hasSuperset: false, placement: pl('no-superset') });
  // Story 4's edge cases (ADR 0004 Decision 10), each a concept of its own.
  const COLORS = ref('colors', 'colors');
  const conceptFrom = (slug, name) => ({ start: ref(`${slug}-superset`, sup(`${name}s`)), concept: ref(slug, name) });
  // An unknown stored type word, a null type, a null required (a schema the read could not read), a property under
  // three parents (X82), sources with a concept and without one. Ten rows, so no filter box.
  C('legacy', {
    name: 'legacy thing', names: { singular: 'legacy thing', plural: 'legacy things' }, counts: cnt(1, 10, 0),
    schemaFields: { read: false, withNoNode: [] },
    props: ({ ppRow, field }) => {
      const groups = ['alpha group', 'beta group', 'gamma group'].map((name, i) => field(`lg-group-${i + 1}`, name, { type: 'object' }));
      return [
        { ...ppRow, required: null },
        field('lg-code', 'code', { required: true }), field('lg-size', 'size', { type: 'timestamp' }), field('lg-blank', 'blank', { type: null }),
        ...groups,
        field('lg-tangle', 'tangle', { required: true, parents: groups.map(endOf) }),
        field('lg-mixed', 'mixed', { valuesFrom: [conceptFrom('ant', 'ant'), conceptFrom('zebra', 'zebra'), { start: COLORS, concept: null }] }),
        field('lg-color', 'color', { valuesFrom: [{ start: COLORS, concept: null }] }),
      ];
    },
  });
  // X119 for one field.
  C('single', {
    names: { singular: 'single', plural: 'singles' }, counts: cnt(1, 2, 0), schemaFields: { read: true, withNoNode: ['extra'] },
    props: ({ ppRow, field }) => [ppRow, field('sg-only', 'only', { required: true })],
  });
  // No primary property, so no property row, and a schema that names two fields.
  C('no-pp', { name: 'no pp', names: { singular: 'no pp', plural: null }, counts: cnt(1, 0, 0), missing: ['primaryProperty'], schemaFields: { read: true, withNoNode: ['x', 'y'] } });
  // A role held twice, two roles held by no node, and a role held 23 times.
  C('doubled', { names: { singular: 'doubled', plural: 'doubleds' }, counts: cnt(1, 1, 0), extraCore: [{ role: 'conceptGraph', slug: 'doubled-conceptGraph-2', name: 'second concept graph for the concept of doubleds' }] });
  C('no-schema', { name: 'no schema', names: { singular: 'no schema', plural: null }, counts: cnt(1, 1, 0), missing: ['jsonSchema', 'properties'] });
  C('crowded', {
    names: { singular: 'crowded', plural: 'crowdeds' }, counts: cnt(1, 1, 0),
    extraCore: Array.from({ length: 22 }, (_, i) => ({ role: 'superset', slug: `crowded-superset-${pad(i + 2)}`, name: `superset ${pad(i + 2)} for the concept of crowdeds` })),
  });
  // 13 relationships, 10 of them as it opens, so the filter box stands by the whole table's count; a further graph in
  // "Listed by"; a type the reader does not know, in lowercase, for the buttons' order without case.
  const KS = ref('kennel-superset', sup('kennels'));
  const KN = ref('kennel-north', 'north wing');
  const NOTES = { role: null, tapestryKey: key('kennel-notes'), name: 'kennel notes graph' };
  C('kennel', {
    names: { singular: 'kennel', plural: 'kennels' }, counts: cnt(2, 1, 3),
    elements: [el('daisy', 'Daisy', [KS]), el('bella', 'Bella', [KN]), el('max', 'Max', [KN])],
    sets: [st('kennel-superset', KS.name, { superset: true, elements: 1 }), st('kennel-north', KN.name, { inside: [KS], elements: 2 })],
    rels: (list, g) => [
      ...list.map((r) => (r.type === 'IS_THE_CONCEPT_FOR' ? { ...r, listedBy: [...r.listedBy, NOTES] } : r)),
      relRow('held_by', KN, g.one('conceptHeader'), [NOTES], false),
    ],
  });
  for (const c of concepts.values()) Object.assign(c, partsOf(c));
  const others = new Map([[key('rover'), { name: 'Rover' }], [key('unnamed-node'), { name: null }]]);
  const taps = [
    { slug: 't1-zeta', name: 'Zeta', lists: ['nested'] },
    { slug: 't2-firmware', name: 'firmware', lists: ['image', 'json-schema', 'word'] },
    { slug: 't3-alpha', name: 'alpha', lists: ['nested'] },
    { slug: 't4-validation', name: 'validation', lists: ['json-schema'] },
    { slug: 't5-beta', name: 'Beta', lists: ['nested'] },
    { slug: 't6-physics', name: 'physics', lists: ['physics'] },
  ].map((t) => ({ ...nodeOf(t.slug, t.name), lists: t.lists.map(key) }));
  return { concepts, others, taps };
}

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const rowOf = (c) => ({ ...nodeOf(c.slug, c.name, 39998), description: c.description, names: c.names, hasSuperset: c.hasSuperset });
const byKey = (a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0);
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error, input) => ({ __status: status, body: { success: false, error, code, ...(input ? { input } : {}) } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

/** One page of `list` from the query's cursor (an index) and limit, capped by `cap` when a test sets one. */
function page(list, q, cap) {
  const from = q.get('cursor') ? Number(q.get('cursor').slice(1)) : 0;
  const size = Math.min(Number(q.get('limit') || 200), cap || Infinity);
  const rows = list.slice(from, from + size);
  return { rows, cursor: from + size < list.length ? `c${from + size}` : null };
}

/** What each read answers by default, by the call's kind (kindOf). */
function defaultAnswer(G, call, caps) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept'));
  switch (call.kind) {
    case 'page': case 'counts': case 'placement': {
      const k = q.get('concept');
      // A key outside the fake's form (tk-…) is no tapestryKey at all: the read refuses it before any lookup, as the
      // server's key pattern does (src/operations/inputs.js).
      if (!/^tk-/.test(String(k))) return refused(400, 'invalid-input', `'concept' must match pattern "^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$".`, 'concept');
      if (!c && G.others.has(k)) return refused(409, 'not-a-concept', `The node with the tapestryKey ${k} is not a concept header.`, 'concept');
      if (!c) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which concept names.`, 'concept');
      const row = rowOf(c);
      if (call.kind === 'counts') row.counts = { ...c.counts, leftOut: 0 };
      if (call.kind === 'placement') row.placement = c.placement;
      const data = { pov: POV, kept: 1, leftOut: 0, counted: call.kind === 'counts', concepts: [row], cursor: null };
      if (call.kind === 'placement') data.word = WORD_KEY;
      return ok(data);
    }
    case 'table-names': case 'table-counts': case 'table-placement': {
      const list = [...G.concepts.values()].map((x) => {
        const row = rowOf(x);
        if (call.kind === 'table-counts') row.counts = { ...x.counts, leftOut: 0 };
        if (call.kind === 'table-placement') row.placement = x.placement;
        return row;
      }).sort(byKey);
      const pg = page(list, q);
      const data = { pov: POV, kept: list.length, leftOut: 0, counted: call.kind === 'table-counts', concepts: pg.rows, cursor: pg.cursor };
      if (call.kind === 'table-placement') data.word = WORD_KEY;
      return ok(data);
    }
    case 'elements': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const list = c.elements.slice().sort(byKey).map((e) => (q.get('sets') === 'true' ? e : (({ sets, ...rest }) => rest)(e)));
      const pg = page(list, q, caps.elements);
      return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: list.length, leftOut: 0, elements: pg.rows, cursor: pg.cursor });
    }
    case 'sets': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const list = c.sets.slice().sort(byKey);
      const pg = page(list, q, caps.sets);
      return ok({ concept: c.key, pov: POV, total: list.length, sets: pg.rows, cursor: pg.cursor });
    }
    // The Tree view's third read (ADR concept-sets-workspace/0003 Decision 2): the concept's sets, each with no
    // concept it is the superset of, so the tree marks none as another concept's.
    case 'set-links': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const list = c.sets.slice().sort(byKey).map((x) => ({ ...x, supersetOf: [] }));
      const pg = page(list, q, caps.sets);
      return ok({ concept: c.key, total: list.length, sets: pg.rows, cursor: pg.cursor });
    }
    case 'tapestries': {
      const lists = q.get('lists');
      const list = G.taps.filter((t) => !lists || t.lists.includes(lists)).sort(byKey).map(({ lists: _l, ...rest }) => rest);
      const pg = page(list, q, caps.tapestries);
      return ok({ lists, pov: POV, kept: G.taps.length, leftOut: 0, unread: 0, tapestries: pg.rows, cursor: pg.cursor });
    }
    case 'resolve': {
      const k = q.get('ref');
      const o = G.others.get(k);
      const candidates = o ? [{ tapestryKey: k, name: o.name, address: `39999:${AUTHOR}:x`, author: AUTHOR, own: false, kind: 'node', matched: 'tapestryKey' }] : [];
      return ok({ ref: k, readings: ['tapestryKey'], kind: null, pov: POV, ambiguous: false, kept: candidates.length, leftOut: 0, candidates, cursor: null });
    }
    // Story 4's three reads, each in its ADR's shape (ADR tapestry-explorer-read/0004 Decisions 1 to 3), paged by the
    // query's limit and the index cursor. schemaFields and missing stand on every page.
    case 'properties': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const list = c.properties.slice().sort(byKey);
      const pg = page(list, q, caps.properties);
      return ok({ concept: c.key, pov: POV, total: list.length, properties: pg.rows, schemaFields: c.schemaFields, cursor: pg.cursor });
    }
    case 'core': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const pg = page(c.core, q, caps.core);
      return ok({ concept: c.key, pov: POV, total: c.core.length, missing: c.missing, coreNodes: pg.rows, cursor: pg.cursor });
    }
    case 'relationships': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const pg = page(c.relationships, q, caps.relationships);
      return ok({ concept: c.key, pov: POV, total: c.relationships.length, leftOut: 0, relationships: pg.rows, cursor: pg.cursor });
    }
    // Story 7's read graph check-elements (ADR tapestry-explorer-read/0007 Decision 2), answered by default as for a
    // concept with no JSON Schema: no schema, and each key asked, once, an element with no check. So the Elements
    // table reads as story 3 built it, with X110 over it.
    case 'marks': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const keys = [...new Set(q.getAll('nodes'))];
      return ok({ concept: c.key, pov: POV, schemas: [], elements: keys.map((k) => ({ node: k, element: true, built: false, builtAt: null, json: 'missing', checks: [] })) });
    }
    default: return R500;
  }
}

function kindOf(op, q) {
  if (op === 'list-concepts') {
    const which = q.get('placement') === 'true' ? 'placement' : q.get('counts') === 'true' ? 'counts' : null;
    if (q.get('concept')) return which || 'page';
    return `table-${which || 'names'}`;
  }
  return {
    'list-elements': 'elements', 'list-sets': 'sets', 'list-tapestries': 'tapestries', resolve: 'resolve',
    'list-properties': 'properties', 'list-core-nodes': 'core', 'list-concept-relationships': 'relationships',
    'check-elements': 'marks', 'list-set-links': 'set-links',
  }[op] || null;
}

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

function makeFetch(G, answers, caps) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    // What /explorer asks first: whether a first install is to be done. This instance's is not.
    if (u.pathname === '/api/tapestry/lifecycle/setup-status') return { ok: true, status: 200, json: async () => ({ success: true, data: { on: false } }) };
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && kindOf(op, u.searchParams);
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(G, call, caps);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call, caps);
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

// ── opening a page ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Explorer's routes at o.at (default the Concepts table). o.answers replaces a read's answers by kind
 * ('page', 'counts', 'placement', 'tapestries', 'elements', 'sets', 'resolve', 'table-names', 'properties', 'core',
 * 'relationships', ...): an answer, a queue, a function of the call, hold(), or null for the fake graph's. o.caps caps
 * a read's page below its limit.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), `ui/src/pages/explorer/explorerRoutes.jsx does not exist yet, so there are no routes to open (${ADR} Decision 5: "The inner route table")`);
  const p = { status: [], statuses: [], router: makeRouter(o.at || CONCEPTS), handlerErrors: [] };
  p.G = o.graph || makeGraph();
  p.f = makeFetch(p.G, o.answers || {}, o.caps || {});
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
    assert(Array.isArray(routes), `explorerRoutes.jsx exports the Explorer's child routes, an array of route objects, as its default export or as explorerRoutes (${ADR} Decision 5); got ${show(mod && Object.keys(mod))}`);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const onReadStatus = (s) => { p.status.push(s); };
    const context = { onReadStatus };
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
/** A tab's name without the count at its end (ADR tapestry-explorer-finish/0010 Decision 3), and any other link's words. */
const tabWords = (a) => flat(vtext(all(a, (x) => !!x && typeof x === 'object' && hasClass(x, 'explorer-tab-words'))[0] || a));
const linkNamed = (scope, s) => linksIn(scope).find((a) => tabWords(a) === s);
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

// ── story 4's readers and expected words ─────────────────────────────────────────────────────────────────────────

const NEW_TABS = { properties: 3, core: 4, relationships: 5 };
/** The page stayed on the tab its address names. Today a path under a concept past /sets opens its Overview with
 *  replace, so a test that opens a new tab fails here first, and says what is missing. */
function stays(p, at, where) {
  const want = new URL(at, `https://${HOST}`).pathname;
  const got = p.router.location().pathname;
  const tab = want.split('/').pop();
  assert(got === want, `${where}: ${want} opens the tab "${W().X177[NEW_TABS[tab]] || tab}" and stays there; the page went to ${got}. explorerRoutes.jsx needs the child routes properties, core and relationships under concept/:key (${ADR4} Decision 4)`);
}
async function onTab(o, where, body) {
  await withPage(o, async (p) => { stays(p, o.at, where); await body(p); });
}
/** A table's column headings: role columnheader, th scope=col, or a th inside a thead (the Core nodes table draws its
 *  own markup, ADR 0004 Decision 7). Each with its words outside buttons and its buttons. */
function headTerms(tree) {
  const out = [];
  (function go(x, inHead, hidden) {
    if (!x || typeof x === 'string') return;
    const h = hidden || isHidden(x);
    const head = inHead || x.type === 'thead';
    if (!h && !isPreviewCell(x) && (isHeadCell(x) || (head && x.type === 'th'))) { out.push(x); return; }
    for (const c of x.children || []) go(c, head, h);
  })(tree, false, false);
  return out.map((c) => ({ node: c, term: headingWords(c) ?? outsideButtons(c), buttons: buttonsIn(c) }));
}
/** The words of each outermost element in mono: a code element, or one with the class explorer-mono. */
function monoTexts(scope) {
  const out = [];
  (function go(x) {
    if (!x || typeof x === 'string' || isHidden(x)) return;
    if (x.type === 'code' || hasClass(x, 'explorer-mono')) { out.push(flat(vtext(x))); return; }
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
/** The deepest visible element whose words are exactly `words`. */
function textAt(tree, words) {
  const hits = visibleAll(tree, (x) => flat(vtext(x)) === words);
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
const lastWrite = (p) => p.router.writes[p.router.writes.length - 1] || null;
const typesIn = (write) => (write ? new URLSearchParams(write.search).getAll('type') : null);
const sameSet = (got, want) => show(got.map(show).sort()) === show(want.map(show).sort());
// The type buttons: the buttons that carry aria-pressed (the Explorer's tables have no other since story 3's choice
// row stands only with more than one choice).
const typeButtons = (scope) => visibleAll(scope, (x) => isButton(x) && x.props['aria-pressed'] !== undefined);
const typeState = (scope) => typeButtons(scope).map((b) => [flat(vtext(b)), String(b.props['aria-pressed'])]);
const typeButton = (scope, words) => typeButtons(scope).find((b) => flat(vtext(b)) === words) || null;

const named = (s) => (typeof s === 'string' && s !== '' ? s : W().X84);
const thingsOf = (many) => many.replace('{n} ', '');
const thingOf = (one) => one.replace(/^1 /, '');
const propertiesTotal = (count) => countWords('properties', count);
const nodesTotal = (count) => (count === 1 ? W().L20[3] : fill(W().L20[2], { n: n(count) }));
const relationshipsTotal = (count) => (count === 1 ? W().L20[5] : fill(W().L20[4], { n: n(count) }));
/** X117's stored word: the word in its parentheses. */
const storedOf = (s) => ((s.match(/\(([^()]*)\)$/) || [])[1] || null);
/** "JSON type": X117's string for its seven stored words, another stored word as written, nothing for none. */
function typeWords(type) {
  if (type === null || type === undefined) return '';
  return W().X117.find((s) => storedOf(s) === type) || type;
}
const requiredWords = (r) => (r === true ? W().X118[0] : r === false ? W().X118[1] : '');
/** "Takes its values from": each source's concept, or the start's own name with no concept; "No concept" with none. */
const valuesWords = (list) => (list.length ? list.map((v) => named(v.concept ? v.concept.name : v.start.name)).join(', ') : W().X118[2]);
const valueLinks = (list) => list.filter((v) => v.concept).map((v) => [named(v.concept.name), conceptPath(v.concept.tapestryKey)]);
const propWords = (r) => [named(r.name), typeWords(r.type), requiredWords(r.required), moreWords(r.parents), valuesWords(r.valuesFrom)];
/** "Listed by": X113's words by role, a further graph's own name, or "the class thread" with none. */
function listedWords(listedBy) {
  const x = W().X113;
  if (!listedBy.length) return x[3];
  return listedBy.map((g) => (g.role === 'conceptGraph' ? x[0] : g.role === 'coreNodesGraph' ? x[1] : g.role === 'propertyTreeGraph' ? x[2] : named(g.name))).join(', ');
}
const relWords = (r) => [named(r.from.name), r.type, named(r.to.name), listedWords(r.listedBy)];
/** The type buttons a concept's Relationships table shows: one a type, A to Z without case, with its count. */
function typeList(c) {
  const counts = new Map();
  for (const r of c.relationships) counts.set(r.type, (counts.get(r.type) || 0) + 1);
  return [...counts.entries()].map(([type, count]) => ({ type, count, words: `${type} ${n(count)}` })).sort((a, b) => byLower(a.type, b.type));
}
const openingTypes = (c) => typeList(c).map((t) => t.type).filter((t) => t !== 'HAS_ELEMENT');
const relsOf = (c, types) => c.relationships.filter((r) => types.includes(r.type));
const stateFor = (c, chosen) => typeList(c).map((t) => [t.words, String(chosen.includes(t.type))]);
/** The Core nodes rows: one a node, in role order then by key; a missing role reads its words and "Not set". */
function coreWant(c) {
  const w = W();
  const notSet = w.X123.split(' · ')[1];
  return ROLES.flatMap((role, i) => (c.missing.includes(role)
    ? [{ text: [w.roleWords[i], notSet, ''], node: null }]
    : c.core.filter((x) => x.role === role).map((x) => ({ text: [w.roleWords[i], named(x.name), x.labels.join(', ')], node: x }))));
}

// ── CG1 and CG2: opening a concept, and its addresses ────────────────────────────────────────────────────────────

test('CG1: /explorer and an unknown path under it open the Concepts table with replace; a Name link and the bold "word" of a "Sits under" cell open that concept on "Overview", whose head reads K3\'s kind line and the name, with no sentence under it (removed at the owner\'s word, 2026-12-20), over X177\'s first six tabs in a nav named L4, the tab in view aria-current="page"', async () => {
  const w = W();
  for (const at of ['/explorer', '/explorer/nope/deeper']) {
    await withPage({ at }, async (p) => {
      const l = p.router.location();
      assert(l.pathname === CONCEPTS && p.router.navs.length >= 1 && p.router.navs.every((x) => x.replace), `CG1: ${at} opens ${CONCEPTS} with replace (${ADR} Decision 5); got ${show(p.router.navs)}, at ${l.pathname}`);
      assert(h1s(p.env.tree)[0] === w.conceptsTitle && reads(p, 'table-names').length >= 1, `CG1: ${at} shows the Concepts table ("${w.conceptsTitle}" and its names read); got h1 ${show(h1s(p.env.tree))}`);
    });
  }
  await withPage({}, async (p) => {
    const row = bodyRows(p.env.tree).find((r) => r.name === 'dog');
    assert(row, `CG1: the Concepts table shows a row named dog; got ${show(bodyRows(p.env.tree).map((r) => r.name))}`);
    const a = linkNamed(row.cells[0], 'dog');
    assert(a && a.props.href === conceptPath(key('dog')), `CG1: dog's Name cell is a link to ${conceptPath(key('dog'))} (${ADR} Decision 9); got ${show(a && a.props.href)}`);
    await press(p, a, 'the link "dog"');
    const nav = p.router.navs[p.router.navs.length - 1];
    assert(p.router.location().pathname === conceptPath(key('dog')) && nav && !nav.replace, `CG1: the press opens dog's Overview and adds a history entry; got ${show(p.router.navs)}`);
    const tree = p.env.tree;
    // Story tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011 Decision 1): the page read asks identity=true
    // too, for whose the concept is; either query reads the same page.
    const pageQuery = (c) => sameQuery(c, { concept: key('dog'), pov: 'everyone' }) || sameQuery(c, { concept: key('dog'), pov: 'everyone', identity: 'true' });
    assert(reads(p, 'page').length === 1 && pageQuery(reads(p, 'page')[0]), `CG1: the page reads list-concepts?concept=<key>&pov=everyone once (with identity=true from story tapestry-explorer-change #11); got ${show(reads(p, 'page').map(queryOf))}`);
    assert(hasText(tree, w.K3.kind), `CG1: the kind line reads "${w.K3.kind}" (K3)`);
    assert(show(h1s(tree)) === show(['dog']), `CG1: the page's one h1 is the concept's name; got ${show(h1s(tree))}`);
    const head = all(tree, (x) => !!x && typeof x === 'object' && hasClass(x, 'explorer-head'))[0];
    assert(head && !all(head, (x) => !!x && typeof x === 'object' && hasClass(x, 'explorer-sentence')).length, 'CG1: the head shows no sentence under the title (K3 has none)');
    const navEl = tabsNav(tree);
    assert(navEl, 'CG1: the tabs stand in a nav element (or role="navigation") (ADR Implementation notes: "the tabs as a nav named by L4")');
    assert(navEl.props['aria-label'] === fill(w.L4, { name: 'dog' }), `CG1: the nav is named "${fill(w.L4, { name: 'dog' })}" (L4); got ${show(navEl.props['aria-label'])}`);
    const tabs = linksIn(navEl).map((x) => [tabWords(x), x.props.href, x.props['aria-current'] || null]);
    const want = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships', 'pictures', 'graphical', 'health-audit'].map((tab, i) => [[...w.X177, 'Graphical View', 'Health Audit'][i], conceptPath(key('dog'), tab), i === 0 ? 'page' : null]);
    assert(show(tabs) === show(want), `CG1: the tabs read X177's seven, "Graphical View" and "Health Audit" (story concept-health-audit #1), each a link to its address, the one in view aria-current="page" (story 4, "Six tabs"; ${ADR4} Decision 4: Tabs.jsx draws one for each entry of TABS); want ${show(want)}, got ${show(tabs)}`);
  });
  await withPage({}, async (p) => {
    const row = bodyRows(p.env.tree).find((r) => r.name === 'image');
    const a = row && linkNamed(row.cells[4], 'word');
    assert(a && a.props.href === conceptPath(WORD_KEY), `CG1: image's "Sits under" cell holds a link "word" to ${conceptPath(WORD_KEY)} (${ADR} Decision 9); got ${show(a && a.props.href)}`);
    await press(p, a, 'the link "word" in a "Sits under" cell');
    assert(p.router.location().pathname === conceptPath(WORD_KEY) && show(h1s(p.env.tree)) === show(['word']), `CG1: the press opens the concept word's Overview; at ${p.router.location().pathname}, h1 ${show(h1s(p.env.tree))}`);
  });
});

test('CG2: a tab press adds a history entry and Back returns to the tab before; the page read runs once across the tabs; each tab\'s address opens that tab again, Properties, Core nodes and Relationships among them; an unknown tab opens Overview with replace; Back from a concept returns to the Concepts table with its view, read again', async () => {
  const w = W();
  const nip = key('custom-nip');
  await withPage({ at: conceptPath(nip) }, async (p) => {
    const current = () => { const x = tabsNav(p.env.tree); return x ? linksIn(x).filter((a) => a.props['aria-current'] === 'page').map(tabWords) : null; };
    await press(p, linkNamed(tabsNav(p.env.tree), w.X177[1]), `the tab "${w.X177[1]}"`);
    assert(p.router.here() === conceptPath(nip, 'elements') && !p.router.navs[p.router.navs.length - 1].replace, `CG2: "${w.X177[1]}" pushes ${conceptPath(nip, 'elements')}; got ${show(p.router.navs)}`);
    assert(show(current()) === show([w.X177[1]]) && heading(p.env.tree, w.X102[1]), `CG2: Elements is the current tab and its table shows; current ${show(current())}`);
    await press(p, linkNamed(tabsNav(p.env.tree), w.X177[2]), `the tab "${w.X177[2]}"`);
    assert(p.router.here() === conceptPath(nip, 'sets') && show(current()) === show([w.X177[2]]), `CG2: "${w.X177[2]}" pushes the Sets address; at ${p.router.here()}`);
    const propsTab = linkNamed(tabsNav(p.env.tree), w.X177[3]);
    assert(propsTab, `CG2: the tab "${w.X177[3]}" stands in the tab row (${ADR4} Decision 4: the tab row reads X177's first six)`);
    await press(p, propsTab, `the tab "${w.X177[3]}"`);
    assert(p.router.here() === conceptPath(nip, 'properties') && show(current()) === show([w.X177[3]]) && !p.router.navs[p.router.navs.length - 1].replace, `CG2: "${w.X177[3]}" pushes the Properties address and is the current tab (${ADR4} Decision 4); at ${p.router.here()}, current ${show(current())}`);
    await back(p);
    assert(p.router.here() === conceptPath(nip, 'sets') && show(current()) === show([w.X177[2]]), `CG2: Back returns to Sets; at ${p.router.here()}, current ${show(current())}`);
    await back(p);
    assert(p.router.here() === conceptPath(nip, 'elements') && show(current()) === show([w.X177[1]]), `CG2: Back returns to Elements; at ${p.router.here()}, current ${show(current())}`);
    await back(p);
    assert(p.router.here() === conceptPath(nip) && show(current()) === show([w.X177[0]]), `CG2: Back again returns to Overview; at ${p.router.here()}, current ${show(current())}`);
    assert(reads(p, 'page').length === 1, `CG2: the concept page stays mounted across its tabs, so its own read runs once (${ADR} Decision 5); it ran ${reads(p, 'page').length} times`);
  });
  const firstHeading = { elements: w.X102[1], sets: w.X121[1], properties: w.X116[0], core: w.X122[0], relationships: w.X112[0] };
  const tabNames = { elements: w.X177[1], sets: w.X177[2], properties: w.X177[3], core: w.X177[4], relationships: w.X177[5] };
  for (const tab of ['elements', 'sets', 'properties', 'core', 'relationships']) {
    await withPage({ at: tab === 'sets' ? setsTable(nip) : conceptPath(nip, tab) }, async (p) => {
      if (NEW_TABS[tab]) stays(p, conceptPath(nip, tab), 'CG2');
      const x = tabsNav(p.env.tree);
      const cur = x ? linksIn(x).filter((a) => a.props['aria-current'] === 'page').map(tabWords) : null;
      const want = tabNames[tab];
      const terms = headTerms(p.env.tree).map((h) => h.term);
      assert(show(cur) === show([want]) && terms.includes(firstHeading[tab]), `CG2: ${conceptPath(nip, tab)} opens custom nip on "${want}", its table headed "${firstHeading[tab]}" (B24${NEW_TABS[tab] ? `; ${ADR4} Decision 4` : ''}); current ${show(cur)}, headings ${show(terms)}`);
    });
  }
  await withPage({ at: `${conceptPath(nip)}/nope` }, async (p) => {
    assert(p.router.here() === conceptPath(nip) && p.router.navs.length >= 1 && p.router.navs.every((x) => x.replace), `CG2: an unknown tab opens the concept's Overview with replace (${ADR} Decision 5); at ${p.router.here()}, ${show(p.router.navs)}`);
  });
  await withPage({ at: `${CONCEPTS}?filter=nip` }, async (p) => {
    const before = bodyRows(p.env.tree).map((r) => r.name);
    assert(show(before) === show(['custom nip']), `CG2: the Concepts table opened with filter=nip lists custom nip alone; got ${show(before)}`);
    await press(p, linkNamed(bodyRows(p.env.tree)[0].cells[0], 'custom nip'), 'the link "custom nip"');
    assert(p.router.here() === conceptPath(nip), `CG2: the link opens custom nip; at ${p.router.here()}`);
    await back(p);
    assert(p.router.here() === `${CONCEPTS}?filter=nip`, `CG2: Back returns to the Concepts table's address with its view; at ${p.router.here()}`);
    const after = bodyRows(p.env.tree).map((r) => r.name);
    assert(show(after) === show(before) && reads(p, 'table-names').length === 2, `CG2: the table shows the same rows, read again (${ADR} Consequences); rows ${show(after)}, names reads ${reads(p, 'table-names').length}`);
  });
});

// ── CG3 to CG5: a key that names no concept with a superset ──────────────────────────────────────────────────────

function wayBack(p) {
  const a = linkNamed(p.env.tree, W().X51[2]);
  return a && a.props.href === CONCEPTS ? a : null;
}
const noMore = (p) => ['counts', 'placement', 'tapestries', 'elements', 'sets'].filter((k) => reads(p, k).length);

test('CG3: a key that names no node, and a key that is no tapestryKey at all, show X49 as the title, X50 with the key as written and the link "Go to Concepts" (X51), which opens the Concepts table; no tab, no X43 and no other read', async () => {
  const w = W();
  // tk-missing names no node (404 unknown-node). dog and 12345 are no tapestryKey (400 invalid-input on concept): the
  // story's criterion "Addresses" and the guide's B24 give them the not-found state too (review round 1, Blocking 2).
  for (const [k, tab] of [[key('missing'), 'overview'], [key('missing'), 'elements'], ['dog', 'overview'], ['12345', 'sets']]) {
    await withPage({ at: conceptPath(k, tab) }, async (p) => {
      const tree = p.env.tree;
      assert(show(h1s(tree)) === show([w.X49]), `CG3 (${k}, ${tab}): the title reads X49; got ${show(h1s(tree))}`);
      assert(hasText(tree, fill(w.X50, { tapestryKey: k })), `CG3 (${k}, ${tab}): the line reads X50 with the key: "${fill(w.X50, { tapestryKey: k })}"`);
      assert(!failure(tree, fill(w.X43, { name: w.thisConcept })).alert && !buttonNamed(tree, w.X33), `CG3 (${k}, ${tab}): no X43 and no "${w.X33}" (story, "Addresses"; design guide, B24)`);
      assert(!tabsNav(tree) && noMore(p).length === 0 && reads(p, 'resolve').length === 0, `CG3 (${k}, ${tab}): no tabs, and no read past the page read; got ${show(noMore(p))}`);
      const a = wayBack(p);
      assert(a, `CG3 (${k}, ${tab}): the link "${w.X51[2]}" (X51) opens ${CONCEPTS}`);
      await press(p, a, `"${w.X51[2]}"`);
      assert(p.router.location().pathname === CONCEPTS && h1s(p.env.tree)[0] === w.conceptsTitle, `CG3 (${k}, ${tab}): the link opens the Concepts table; at ${p.router.location().pathname}`);
    });
  }
});

test('CG4: a concept header with no superset shows K4, its name (X84 with none), X100, X101, X178 tabs, Overview (Names/Description/0 counts/X242) and redirects unsupported sub-tabs to Overview', async () => {
  const w = W();
  for (const [slug, title] of [['bare', 'bare'], ['bare-nameless', w.X84]]) {
    await withPage({ at: conceptPath(key(slug), 'overview') }, async (p) => {
      const tree = p.env.tree;
      const bodyText = flat(vtext(tree));
      assert(show(h1s(tree)) === show([title]) && bodyText.includes(w.K4) && hasText(tree, w.X100) && hasText(tree, w.X101),
        `CG4 (${slug}): K4, title ${show(title)}, X100 and X101; got h1 ${show(h1s(tree))}`);
      const tabText = tabsNav(tree) ? linksIn(tabsNav(tree)).map((a) => flat(vtext(a))) : [];
      assert(show(tabText) === show(w.X178), `CG4 (${slug}): tabs X178; got ${show(tabText)}`);
      assert(bodyText.includes(w.X242) && !hasText(tree, w.X49), `CG4 (${slug}): quiet link X242 and no X49`);
      assert(noMore(p).length === 0, `CG4 (${slug}): no overview extra reads; got ${show(noMore(p))}`);
    });
  }
  await withPage({ at: conceptPath(key('bare'), 'sets') }, async (p) => {
    assert(p.router.location().pathname === conceptPath(key('bare')),
      `CG4 (/sets redirect): redirected to Overview; got ${p.router.location().pathname}`);
    assert(!p.f.calls.some((c) => c.op === 'list-sets'), 'CG4 (/sets redirect): no list-sets read sent');
  });
});

test('CG5: a node of another kind reads graph resolve for its name, then shows that name as the title (X84 with none) and "Go to Concepts", with no X49, X50 or X100; a failed resolve read shows X43 for "this concept" with Try again, which repeats that read alone', async () => {
  const w = W();
  for (const [slug, title] of [['rover', 'Rover'], ['unnamed-node', w.X84]]) {
    await withPage({ at: conceptPath(key(slug)) }, async (p) => {
      const tree = p.env.tree;
      const rs = reads(p, 'resolve');
      assert(rs.length === 1 && sameQuery(rs[0], { ref: key(slug), pov: 'everyone', limit: '1' }), `CG5 (${slug}): one resolve read, ref=<key>&pov=everyone&limit=1 (${ADR} Decision 7); got ${show(rs.map(queryOf))}`);
      assert(show(h1s(tree)) === show([title]) && wayBack(p), `CG5 (${slug}): the title reads ${show(title)} and "${w.X51[2]}" stands; got ${show(h1s(tree))}`);
      assert(![w.X49, w.X100].some((s) => hasText(tree, s)) && !flat(vtext(tree)).includes(fill(w.X50, { tapestryKey: key(slug) })), `CG5 (${slug}): no X49, X50 or X100: the page states nothing of the node`);
      assert(!tabsNav(tree) && noMore(p).length === 0, `CG5 (${slug}): no tabs and no other read; got ${show(noMore(p))}`);
    });
  }
  await withPage({ at: conceptPath(key('rover')), answers: { resolve: [R500, null] } }, async (p) => {
    const sentence = fill(w.X43, { name: w.thisConcept });
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry, `CG5: a failed resolve read shows "${sentence}" in an alert with "${w.X33}"`);
    await press(p, f.retry, `"${w.X33}"`);
    assert(reads(p, 'resolve').length === 2 && reads(p, 'page').length === 1, `CG5: Try again repeats the resolve read alone; resolve ${reads(p, 'resolve').length}, page ${reads(p, 'page').length}`);
    assert(show(h1s(p.env.tree)) === show(['Rover']), `CG5: then the title reads Rover; got ${show(h1s(p.env.tree))}`);
  });
});

// ── CG6 to CG9: "Overview" ───────────────────────────────────────────────────────────────────────────────────────

test('CG6: "Overview" reads the row "Names" with X93\'s forms and the row "Description" with the description; a concept with none has no "Description" row; a long one shows "Show all" (X70), then "Show less"; a concept with no name reads X84 as its title', async () => {
  const w = W();
  await withPage({ at: conceptPath(key('dog')) }, async (p) => {
    const tree = p.env.tree;
    assert(hasText(tree, w.X93[0]) && hasText(tree, namesLine({ singular: 'dog', plural: 'dogs' })), `CG6: "${w.X93[0]}" and "${namesLine({ singular: 'dog', plural: 'dogs' })}" (X93)`);
    assert(hasText(tree, w.X93[2]) && hasText(tree, 'Dog is a concept.'), `CG6: "${w.X93[2]}" and the description`);
    assert(!buttonNamed(tree, w.X70[0]), `CG6: a short description shows no "${w.X70[0]}"`);
  });
  await withPage({ at: conceptPath(key('image')) }, async (p) => {
    assert(!hasText(p.env.tree, w.X93[2]), `CG6: a concept with no description has no "${w.X93[2]}" row (story, the Product Owner's calls)`);
  });
  await withPage({ at: conceptPath(key('long')) }, async (p) => {
    const desc = C(p, 'long').description;
    assert(hasText(p.env.tree, namesLine({ singular: 'long', plural: null })), `CG6: a header with one form reads its half of X93: "${namesLine({ singular: 'long', plural: null })}"`);
    assert(flat(vtext(p.env.tree)).includes(desc), 'CG6: the long description stands on the page');
    const more = buttonNamed(p.env.tree, w.X70[0]);
    assert(more, `CG6: a description over six lines shows "${w.X70[0]}" (X70; ${ADR} Implementation notes: "clamps at six lines with X70, measured before paint")`);
    await press(p, more, `"${w.X70[0]}"`);
    const less = buttonNamed(p.env.tree, w.X70[1]);
    assert(less && !buttonNamed(p.env.tree, w.X70[0]), `CG6: a press shows the whole description and the button reads "${w.X70[1]}"`);
    await press(p, less, `"${w.X70[1]}"`);
    assert(buttonNamed(p.env.tree, w.X70[0]), `CG6: "${w.X70[1]}" clamps it again`);
  });
  await withPage({ at: conceptPath(key('nameless')) }, async (p) => {
    assert(show(h1s(p.env.tree)) === show([w.X84]), `CG6: a concept with no name reads "${w.X84}" (X84) as its title; got ${show(h1s(p.env.tree))}`);
  });
});

test('CG7: the three counts read X94 or W6, thousands with a comma; "{n} sets", "{n} elements" and "{n} properties" link to their tabs; a count equals its table\'s total; while they read, still bars; a failed read shows X40 in each under the strip X43 for "the counts", whose Try again repeats that read alone', async () => {
  const w = W();
  for (const slug of ['dog', 'word', 'custom-nip']) {
    await withPage({ at: conceptPath(key(slug)) }, async (p) => {
      const c = C(p, slug).counts;
      const tree = p.env.tree;
      const sets = linkNamed(tree, countWords('sets', c.sets));
      const els = linkNamed(tree, countWords('elements', c.elements));
      const props = linkNamed(tree, countWords('properties', c.properties));
      assert(sets && sets.props.href === conceptPath(key(slug), 'sets'), `CG7 (${slug}): "${countWords('sets', c.sets)}" is a link to the Sets tab; got ${show(sets && sets.props.href)}`);
      assert(els && els.props.href === conceptPath(key(slug), 'elements'), `CG7 (${slug}): "${countWords('elements', c.elements)}" is a link to the Elements tab; got ${show(els && els.props.href)}`);
      assert(props && props.props.href === conceptPath(key(slug), 'properties'), `CG7 (${slug}): "${countWords('properties', c.properties)}" is a link to the Properties tab (story 4, "Six tabs"; ${ADR4} Decision 4: ConceptOverview.jsx links it as it links "{n} sets"); got ${hasText(tree, countWords('properties', c.properties)) ? 'plain text' : 'no such words'}${props ? `, a link to ${props.props.href}` : ''}`);
      assert(sameQuery(reads(p, 'counts')[0], { concept: key(slug), counts: 'true', pov: 'everyone' }), `CG7 (${slug}): the counts read is list-concepts?concept=<key>&counts=true&pov=everyone; got ${show(reads(p, 'counts').map(queryOf))}`);
    });
  }
  await withPage({ at: conceptPath(key('dog')) }, async (p) => {
    await press(p, linkNamed(p.env.tree, w.W6[2]), `"${w.W6[2]}"`);
    assert(p.router.here() === conceptPath(key('dog'), 'elements') && hasText(p.env.tree, w.W6[2]) && bodyRows(p.env.tree).length === 1, `CG7: "${w.W6[2]}" opens Elements, whose total reads "${w.W6[2]}" over one row (D7)`);
  });
  for (const [slug, count] of [['dog', 1], ['custom-nip', 5]]) {
    await withPage({ at: conceptPath(key(slug)) }, async (p) => {
      const words = countWords('properties', count);
      const a = linkNamed(p.env.tree, words);
      assert(a, `CG7 (${slug}): "${words}" is a link to the Properties tab (${ADR4} Decision 4)`);
      await press(p, a, `"${words}"`);
      stays(p, conceptPath(key(slug), 'properties'), `CG7 (${slug})`);
      assert(hasText(p.env.tree, words) && bodyRows(p.env.tree).length === count, `CG7 (${slug}): "${words}" opens Properties, whose total reads "${words}" over ${count} row(s), the count on "Overview" (D7; ${ADR4} Decision 1); got ${bodyRows(p.env.tree).length} row(s)`);
    });
  }
  const held = hold();
  await withPage({ at: conceptPath(key('custom-nip')), answers: { counts: held } }, async (p) => {
    const shown = ['sets', 'properties', 'elements'].map((k) => countWords(k, C(p, 'custom-nip').counts[k])).filter((s) => hasText(p.env.tree, s));
    assert(shown.length === 0 && hiddenBars(p.env.tree).length >= 3, `CG7: while the counts read, no count shows and a still bar stands in each, hidden from assistive technology; shown ${show(shown)}, ${hiddenBars(p.env.tree).length} bar(s)`);
    held.release(null);
    await calm(p);
    assert(hasText(p.env.tree, countWords('elements', 11)), 'CG7: the counts show once their read answers');
  });
  await withPage({ at: conceptPath(key('custom-nip')), answers: { counts: [R500, null] } }, async (p) => {
    const tree = p.env.tree;
    const notCounted = visibleAll(tree, (x) => flat(vtext(x)) === w.X40 && !(x.children || []).some((c) => typeof c !== 'string' && flat(vtext(c)) === w.X40));
    assert(notCounted.length === 3, `CG7: each of the three counts reads "${w.X40}" (X40); got ${notCounted.length}`);
    const sentence = fill(w.X43, { name: w.counts });
    const f = failure(tree, sentence);
    assert(f.alert && f.retry, `CG7: the strip reads "${sentence}" with "${w.X33}"`);
    const before = { page: reads(p, 'page').length, placement: reads(p, 'placement').length, tapestries: reads(p, 'tapestries').length };
    await press(p, f.retry, `"${w.X33}"`);
    const after = { page: reads(p, 'page').length, placement: reads(p, 'placement').length, tapestries: reads(p, 'tapestries').length };
    assert(reads(p, 'counts').length === 2 && show(after) === show(before), `CG7: Try again repeats the counts read alone; counts ${reads(p, 'counts').length}, others ${show(before)} then ${show(after)}`);
    assert(hasText(p.env.tree, countWords('sets', 3)) && !failure(p.env.tree, sentence).alert, 'CG7: then the counts show and the strip leaves');
  });
});

test('CG8: "Under which concepts" (X95) holds one X96 line a step, the concept names bold and the set names plain text; each bold name of another concept is a link to its Overview, and the bold "word" of X97 too; X97 for this concept after an outside chain or alone; X88 on the word\'s page; its title in h4; while it reads, the caption X85 over three bars; X43 with Try again, which repeats the placement read alone; its status region stands in every state, so the caption after Try again lands in a region that already stood', async () => {
  const w = W();
  for (const slug of ['json-schema', 'custom-nip', 'dog', 'word']) {
    await withPage({ at: conceptPath(key(slug)) }, async (p) => {
      const c = C(p, slug);
      const card = cardOf(p.env.tree, w.X95);
      assert(card, `CG8 (${slug}): the card "${w.X95}" stands`);
      const want = underExpected(c.placement, c.name);
      const wrong = [];
      for (const line of want) {
        const els = visibleAll(card, (x) => flat(vtext(x)) === plain(line));
        const at = els.find((x) => !els.some((y) => y !== x && contains(x, y)));
        if (!at) { wrong.push(`no line reads ${show(plain(line))}`); continue; }
        if (show(bolds(at)) !== show(boldParts(line))) wrong.push(`${show(plain(line))}: bold ${show(boldParts(line))}, got ${show(bolds(at))}`);
      }
      const extra = strings(card).filter((s) => s !== w.X95).join(' ');
      if (squash(extra) !== squash(want.map(plain).join(''))) wrong.push(`the card reads ${show(extra)}, want only ${show(want.map(plain))}`);
      // Story 12 also links each set and superset in X96 to its node page; this concept's own name and X88's "word" stay text.
      const links = linksIn(card).map((a) => [flat(vtext(a)), a.props.href]);
      const wantLinks = underLinks(c.placement);
      if (show(links) !== show(wantLinks)) wrong.push(`the links want ${show(wantLinks)}, got ${show(links)} (story, planning call Q3)`);
      const t = titleIn(card, w.X95);
      if (!t || t.type !== 'h2' || !hasClass(t, 'h4')) wrong.push(`the title is an h2 in the class h4 (design guide, Mounted card); got ${t ? `${t.type}.${t.props.className}` : 'none'}`);
      const region = regionWrong(cardRegion(card, w.X95), '');
      if (region) wrong.push(`once it reads, the card keeps ${region} (review round 2, Non-blocking 1)`);
      assert(sameQuery(reads(p, 'placement')[0], { concept: key(slug), placement: 'true', pov: 'everyone' }), `CG8 (${slug}): the placement read is list-concepts?concept=<key>&placement=true&pov=everyone`);
      assert(wrong.length === 0, `CG8 (${slug}): ${wrong.join('; ')} (story, "Under which concepts"; ${ADR} Decision 10)`);
    });
  }
  await withPage({ at: conceptPath(key('json-schema')) }, async (p) => {
    const card = cardOf(p.env.tree, w.X95);
    const word = card && linksIn(card).filter((a) => flat(vtext(a)) === 'word').pop();
    assert(word, 'CG8 (json-schema): the bold "word" of its second line is a link');
    await press(p, word, '"word"');
    assert(p.router.location().pathname === conceptPath(WORD_KEY) && show(h1s(p.env.tree)) === show(['word']), `CG8: the link opens the word's Overview; at ${p.router.location().pathname}, titled ${show(h1s(p.env.tree))}`);
  });
  const held = hold();
  await withPage({ at: conceptPath(key('custom-nip')), answers: { placement: held } }, async (p) => {
    const card = cardOf(p.env.tree, w.X95);
    const caption = fill(w.X85[3], { name: w.under });
    assert(card && show(strings(card)) === show([w.X95, caption]) && hiddenBars(card).length === 3, `CG8: while it reads, the card holds its title, then the caption "${caption}" (X85) over three skeleton bars hidden from assistive technology (design guide, Mounted card; review round 1, Non-blocking 1); got ${show(card && strings(card))} over ${card ? hiddenBars(card).length : 0} bar(s)`);
    assert(heldBack(p, caption), `CG8: the caption arrives in its status region a render after the region, so a screen reader hears it (B34); the regions read ${show(p.statuses.slice(-4))}`);
    held.release(null);
    await calm(p);
  });
  const again = hold();
  await withPage({ at: conceptPath(key('custom-nip')), answers: { placement: [R500, again] } }, async (p) => {
    const sentence = fill(w.X43, { name: w.under });
    const caption = fill(w.X85[3], { name: w.under });
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry && hasText(p.env.tree, w.X95), `CG8: a failed read shows "${sentence}" with "${w.X33}" under the card's title`);
    const failed = regionWrong(cardRegion(cardOf(p.env.tree, w.X95), w.X95), '');
    assert(!failed, `CG8: the failed card keeps ${failed} (review round 2, Non-blocking 1)`);
    const from = p.statuses.length;
    await press(p, f.retry, `"${w.X33}"`);
    assert(reads(p, 'placement').length === 2 && reads(p, 'counts').length === 1 && reads(p, 'tapestries').length === 1 && reads(p, 'page').length === 1, `CG8: Try again repeats the placement read alone; ${show(['page', 'counts', 'placement', 'tapestries'].map((k) => reads(p, k).length))}`);
    const reading = regionWrong(cardRegion(cardOf(p.env.tree, w.X95), w.X95), caption);
    assert(!reading && heldBack(p, caption, from), `CG8: after Try again, the card's region right after its title takes the caption "${caption}" a render after it stood empty (B34; review round 2, Non-blocking 1). The harness cannot tell a kept node from a new one: the failed card's region check above pins the fix (review round 3, Non-blocking 5); ${reading || `the regions read ${show(p.statuses.slice(from - 1))}`}`);
    again.release(null);
    await calm(p);
    assert(hasText(p.env.tree, plain(fill(w.X97, { concept: 'custom nip' }))), 'CG8: then the card reads its lines');
  });
});

test('CG9: "Tapestries that list this concept" (X98) names each tapestry that lists the concept, A to Z without case, as plain text, after reading every page; X98\'s empty line with none; its title in h4; while it reads, the caption X85 over three bars; X43 with Try again, which repeats that read alone; its status region stands in every state', async () => {
  const w = W();
  const wantTapLinks = {
    nested: [['alpha', nodePath(key('t3-alpha'))], ['Beta', nodePath(key('t5-beta'))], ['Zeta', nodePath(key('t1-zeta'))]],
    'json-schema': [['firmware', nodePath(key('t2-firmware'))], ['validation', nodePath(key('t4-validation'))]],
    dog: [],
  };
  for (const [slug, want] of [['nested', ['alpha', 'Beta', 'Zeta']], ['json-schema', ['firmware', 'validation']], ['dog', [w.X98[1]]]]) {
    await withPage({ at: conceptPath(key(slug)), caps: { tapestries: 1 } }, async (p) => {
      const card = cardOf(p.env.tree, w.X98[0]);
      assert(card, `CG9 (${slug}): the card "${w.X98[0]}" stands`);
      const got = strings(card).filter((s) => s !== w.X98[0]);
      assert(show(got) === show(want), `CG9 (${slug}): the card reads ${show(want)}; got ${show(got)} (story, "Tapestries that list this concept"; ${ADR} Decision 6)`);
      const gotLinks = linksIn(card).map((a) => [flat(vtext(a)), a.props.href]);
      assert(show(gotLinks) === show(wantTapLinks[slug]), `CG9 (${slug}): tapestry links want ${show(wantTapLinks[slug])}; got ${show(gotLinks)}`);
      const t = titleIn(card, w.X98[0]);
      assert(t && t.type === 'h2' && hasClass(t, 'h4'), `CG9 (${slug}): the title is an h2 in the class h4 (design guide, Mounted card; review round 1, Non-blocking 1); got ${t ? `${t.type}.${t.props.className}` : 'none'}`);
      const region = regionWrong(cardRegion(card, w.X98[0]), '');
      assert(!region, `CG9 (${slug}): once it reads, the card keeps ${region} (review round 2, Non-blocking 1)`);
      const rs = reads(p, 'tapestries');
      const pages = Math.max(1, slug === 'nested' ? 3 : slug === 'json-schema' ? 2 : 1);
      assert(rs.length === pages && rs.every((c) => sameQuery(c, { lists: key(slug), pov: 'everyone', limit: '200' })), `CG9 (${slug}): ${pages} read(s) of list-tapestries?lists=<key>&pov=everyone&limit=200, one a page; got ${show(rs.map((c) => c.url))}`);
      assert(rs.every((c, i) => (i === 0 ? !c.query.get('cursor') : c.query.get('cursor') === `c${i}`)), `CG9 (${slug}): each read after the first passes the cursor the last answered; got ${show(rs.map((c) => c.query.get('cursor')))}`);
    });
  }
  const held = hold();
  await withPage({ at: conceptPath(key('nested')), answers: { tapestries: held } }, async (p) => {
    const card = cardOf(p.env.tree, w.X98[0]);
    const caption = fill(w.X85[3], { name: w.tapestries });
    assert(card && show(strings(card)) === show([w.X98[0], caption]) && hiddenBars(card).length === 3, `CG9: while it reads, the card holds its title, then the caption "${caption}" (X85) over three skeleton bars (design guide, Mounted card; review round 1, Non-blocking 1); got ${show(card && strings(card))} over ${card ? hiddenBars(card).length : 0} bar(s)`);
    assert(heldBack(p, caption), `CG9: the caption arrives in its status region a render after the region (B34); the regions read ${show(p.statuses.slice(-4))}`);
    held.release(null);
    await calm(p);
  });
  const again = hold();
  await withPage({ at: conceptPath(key('nested')), answers: { tapestries: [R500, again] } }, async (p) => {
    const sentence = fill(w.X43, { name: w.tapestries });
    const caption = fill(w.X85[3], { name: w.tapestries });
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry, `CG9: a failed read shows "${sentence}" with "${w.X33}"`);
    const failed = regionWrong(cardRegion(cardOf(p.env.tree, w.X98[0]), w.X98[0]), '');
    assert(!failed, `CG9: the failed card keeps ${failed} (review round 2, Non-blocking 1)`);
    const from = p.statuses.length;
    await press(p, f.retry, `"${w.X33}"`);
    const reading = regionWrong(cardRegion(cardOf(p.env.tree, w.X98[0]), w.X98[0]), caption);
    assert(!reading && heldBack(p, caption, from), `CG9: after Try again, the card's region right after its title takes the caption "${caption}" a render after it stood empty (B34; review round 2, Non-blocking 1). The harness cannot tell a kept node from a new one: the failed card's region check above pins the fix (review round 3, Non-blocking 5); ${reading || `the regions read ${show(p.statuses.slice(from - 1))}`}`);
    again.release(null);
    await calm(p);
    assert(reads(p, 'tapestries').length === 2 && reads(p, 'placement').length === 1 && reads(p, 'counts').length === 1, 'CG9: Try again repeats the tapestries read alone');
    assert(!reads(p, 'tapestries')[1].query.get('cursor'), 'CG9: from its first page');
    const card = cardOf(p.env.tree, w.X98[0]);
    assert(card && show(strings(card).filter((s) => s !== w.X98[0])) === show(['alpha', 'Beta', 'Zeta']), 'CG9: then the card names the three');
  });
});

// ── CG10 and CG11: the page read, the queries and the gate ───────────────────────────────────────────────────────

test('CG10: while the page read runs, the main area reads "Reading this concept…" (X85) a render after its region, over a bar for the title and a card of three bars, and no other read starts; a failed page read reads X43 for "this concept" with Try again, which repeats it', async () => {
  const w = W();
  const reading = fill(w.X85[3], { name: w.thisConcept });
  const held = hold();
  await withPage({ at: conceptPath(key('dog'), 'elements'), answers: { page: held } }, async (p) => {
    assert(hasText(p.env.tree, reading), `CG10: while the page read runs, "${reading}" (X85)`);
    assert(heldBack(p, reading), `CG10: the caption arrives in its status region a render after the region, as the tables' captions do (B34; review round 1, Non-blocking 2); the regions read ${show(p.statuses.slice(0, 3))}`);
    const cards = cardsIn(p.env.tree);
    const titleBars = hiddenBars(p.env.tree).filter((b) => !cards.some((c) => contains(c, b)));
    assert(cards.length === 1 && hiddenBars(cards[0]).length === 3 && titleBars.length === 1, `CG10: the main area holds one bar for the title on the page ground and a mounted card with three bars (design guide, Page frame; review round 1, Non-blocking 2); got ${titleBars.length} bar(s) outside a card, and ${cards.length} card(s) of ${show(cards.map((c) => hiddenBars(c).length))} bar(s)`);
    const barsOf = (tree) => ['explorer-bar-long', 'explorer-bar-medium', 'explorer-bar-short'].filter((c) => all(tree, (x) => !!x && typeof x === 'object' && hasClass(x, c)).length);
    assert(show(barsOf(p.env.tree)) === show(['explorer-bar-long', 'explorer-bar-medium', 'explorer-bar-short']), `CG10: while it reads, the page's bars carry the classes ${show(['explorer-bar-long', 'explorer-bar-medium', 'explorer-bar-short'])}, which the check after the answer looks for (review round 3, Non-blocking 5); got ${show(barsOf(p.env.tree))}`);
    assert(titleBars.length === 1 && hasClass(titleBars[0], 'explorer-bar-long'), `CG10: while it reads, the title bar carries explorer-bar-long, so the check after the answer sees it go (review round 4, Non-blocking 2); got ${show(titleBars.map((b) => b.props.className))}`);
    assert(!tabsNav(p.env.tree) && !h1s(p.env.tree).includes('dog'), 'CG10: no head and no tabs yet');
    assert(noMore(p).length === 0, `CG10: the page read runs first, and no other read starts until it answers (${ADR} Decision 6); got ${show(noMore(p))}`);
    held.release(null);
    await calm(p);
    assert(show(h1s(p.env.tree)) === show(['dog']) && reads(p, 'elements').length === 1 && !hasText(p.env.tree, reading), 'CG10: once it answers, the head, the tabs and the tab\'s read follow');
    const left = barsOf(p.env.tree);
    assert(left.length === 0, `CG10: and the title bar and the reading card go, leaving no bar of theirs (review round 2, Note 1); got ${show(left)}`);
  });
  await withPage({ at: conceptPath(key('dog')), answers: { page: [R500, null] } }, async (p) => {
    const sentence = fill(w.X43, { name: w.thisConcept });
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry, `CG10: a failed page read shows "${sentence}" with "${w.X33}"`);
    assert(noMore(p).length === 0 && !tabsNav(p.env.tree), 'CG10: and no other read, and no tabs');
    await press(p, f.retry, `"${w.X33}"`);
    assert(reads(p, 'page').length === 2 && show(h1s(p.env.tree)) === show(['dog']), `CG10: Try again repeats the page read, and the page shows; page reads ${reads(p, 'page').length}`);
  });
});

test('CG11: each read sends the query its ADR fixes, with pov=everyone, by GET, and story 4\'s list-properties, list-core-nodes and list-concept-relationships send concept and limit=200; a 401 or a 403 from any read goes to the gate through onReadStatus', async () => {
  const dog = key('dog');
  await withPage({ at: conceptPath(dog) }, async (p) => {
    await press(p, linkNamed(tabsNav(p.env.tree), W().X177[1]), 'Elements');
    await press(p, linkNamed(tabsNav(p.env.tree), W().X177[2]), 'Sets');
    for (const i of [3, 4, 5]) {
      const tab = linkNamed(tabsNav(p.env.tree), W().X177[i]);
      assert(tab, `CG11: the tab "${W().X177[i]}" stands in the tab row (${ADR4} Decision 4: the tab row reads X177's first six)`);
      await press(p, tab, W().X177[i]);
    }
    const want = {
      // Story tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011 Decision 1): the page always asks identity.
      page: { concept: dog, pov: 'everyone', identity: 'true' },
      counts: { concept: dog, counts: 'true', pov: 'everyone' },
      placement: { concept: dog, placement: 'true', pov: 'everyone' },
      tapestries: { lists: dog, pov: 'everyone', limit: '200' },
      elements: { concept: dog, sets: 'true', pov: 'everyone', limit: '200' },
      sets: { concept: dog, pov: 'everyone', limit: '200' },
      properties: { concept: dog, pov: 'everyone', limit: '200' },
      core: { concept: dog, pov: 'everyone', limit: '200' },
      relationships: { concept: dog, pov: 'everyone', limit: '200' },
      // Story 7: the marks of the Elements table, one nodes value for each element (ADR 0007 Decision 3).
      marks: { concept: dog, nodes: key('rover'), pov: 'everyone' },
      // The Sets tab opens the Tree view, which reads list-set-links (ADR concept-sets-workspace/0003 Decision 2).
      'set-links': { concept: dog, limit: '200' },
    };
    // Each read runs once, but list-elements: the Tree view reads it again, with the Elements table's query.
    const times = { elements: 2 };
    const wrong = Object.entries(want).filter(([k, q]) => reads(p, k).length !== (times[k] || 1) || !reads(p, k).every((r) => sameQuery(r, q))).map(([k, q]) => `${k}: want ${show(q)}, got ${show(reads(p, k).map(queryOf))}`);
    const notGet = p.f.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.url}`);
    assert(wrong.length === 0 && notGet.length === 0, `CG11: ${[...wrong, ...notGet.map((x) => `not a GET: ${x}`)].join('; ')} (${ADR} Decision 6; ${ADR4} Decision 5; ${ADR7} Decision 3 and the plan's "The requests" for marks; D3)`);
  });
  for (const [kind, at, answer, status] of [['page', 'overview', R401, 401], ['counts', 'overview', R403, 403], ['tapestries', 'overview', R401, 401], ['elements', 'elements', R403, 403], ['sets', 'sets', R401, 401], ['properties', 'properties', R403, 403], ['core', 'core', R401, 401], ['relationships', 'relationships', R403, 403]]) {
    await withPage({ at: at === 'sets' ? setsTable(dog) : conceptPath(dog, at), answers: { [kind]: answer } }, async (p) => {
      if (NEW_TABS[at]) stays(p, conceptPath(dog, at), `CG11 (${kind})`);
      assert(p.status.includes(status), `CG11: a ${status} from the ${kind} read goes to the gate: onReadStatus(${status}) (${NEW_TABS[at] ? `${ADR4} Decision 5` : `${ADR} Decision 6`}: "A 401 or 403 ... goes to the gate"); got ${show(p.status)}`);
    });
  }
  await withPage({ at: conceptPath(key('rover')), answers: { resolve: R403 } }, async (p) => {
    assert(p.status.includes(403), `CG11: a 403 from the resolve read goes to the gate; got ${show(p.status)}`);
  });
});

// ── CG12 and CG13: the two tables ────────────────────────────────────────────────────────────────────────────────

const elementsTotal = (count) => (count === 1 ? W().W6[2] : fill(W().X94[2], { n: n(count) }));
const setsTotal = (count) => (count === 1 ? W().W6[0] : fill(W().X94[0], { n: n(count) }));
const pageLine = (a, b, count) => fill(W().X72, { a: n(a), b: n(b), n: n(count) });
const lower = (s) => s.toLowerCase();
const ascending = (xs, cmp) => xs.every((x, i) => i === 0 || cmp(xs[i - 1], x) <= 0);
const byWords = (a, b) => (lower(a) < lower(b) ? -1 : lower(a) > lower(b) ? 1 : 0);

test('CG12: Elements lists each element under X102\'s first two headings, "Directly in these sets" as X82 words with a text button that shows them all and then reads "Show less"; it sorts by those words; X79\'s box over 10 rows; X94 or W6 on one page; 1,408 rows over 57 pages with "Go to page"; X107 and X108 with none; no choice row; the caption X85 over skeleton rows while it reads; X43 with Try again', async () => {
  const w = W();
  await withPage({ at: conceptPath(key('custom-nip'), 'elements') }, async (p) => {
    const tree = p.env.tree;
    const terms = headings(tree).map((x) => x.term);
    assert(show(terms) === show(w.X102.slice(0, 2)), `CG12: the headings read ${show(w.X102.slice(0, 2))} (X102; ${ADR} Decision 8); got ${show(terms)}`);
    const rows = bodyRows(tree);
    const c = C(p, 'custom-nip');
    const want = c.elements.slice().sort((a, b) => byWords(a.name, b.name));
    assert(show(rows.map((r) => r.name)) === show(want.map((e) => e.name)), `CG12: the 11 rows by name A to Z; got ${show(rows.map((r) => r.name))}`);
    const cells = rows.map((r) => squash(vtext(r.cells[1])));
    assert(show(cells) === show(want.map((e) => squash(moreWords(e.sets)))), `CG12: each "Directly in these sets" cell reads the read's sets; got ${show(rows.map((r) => flat(vtext(r.cells[1]))))}`);
    // Story 12 makes each set name a link to its node page.
    assert(rows.every((r, i) => show(linkPairs(r.cells[1])) === show(want[i].sets.slice(0, 2).map((s) => [s.name, nodePath(s.tapestryKey)]))), 'CG12: set names link to their node pages');
    assert(hasText(tree, elementsTotal(11)) && inputLabelled(tree, w.X79[2]), `CG12: "${elementsTotal(11)}" and the box "${w.X79[2]}" (X79) over 11 rows`);
    assert(buttonsIn(tree).filter((b) => b.props['aria-pressed'] !== undefined).length === 0, `CG12: no filter choice row, as "all" is the table's one choice (${ADR} Decision 8)`);
    assert(rows.every((r) => buttonsIn(r.cells[0]).length === 0), 'CG12: no row has a triangle: the table has no description');
  });
  await withPage({ at: conceptPath(key('nested'), 'elements') }, async (p) => {
    const spread = () => bodyRows(p.env.tree).find((r) => r.name === 'Spread');
    const sets = C(p, 'nested').elements.find((e) => e.name === 'Spread').sets;
    assert(!inputLabelled(p.env.tree, w.X79[2]), 'CG12: no filter box over three rows');
    assert(squash(vtext(spread().cells[1])) === squash(moreWords(sets)), `CG12: Spread's cell reads "${moreWords(sets)}": the superset first, as the read orders them; got ${show(flat(vtext(spread().cells[1])))}`);
    const more = buttonNamed(spread().cells[1], fill(w.X82, { n: 3 }));
    assert(more, `CG12: "${fill(w.X82, { n: 3 })}" is a text button (X82)`);
    const writes = p.router.writes.length;
    await press(p, more, `"${fill(w.X82, { n: 3 })}"`);
    const open = flat(vtext(spread().cells[1], isButton));
    assert(sets.every((s) => open.includes(s.name)) && buttonNamed(spread().cells[1], w.X70[1]), `CG12: a press shows every set and the button reads "${w.X70[1]}"; got ${show(flat(vtext(spread().cells[1])))}`);
    await press(p, buttonNamed(spread().cells[1], w.X70[1]), `"${w.X70[1]}"`);
    assert(squash(vtext(spread().cells[1])) === squash(moreWords(sets)) && p.router.writes.length === writes, `CG12: "${w.X70[1]}" closes it, and which cells are open stays out of the address (${ADR} Decision 8)`);
    await press(p, heading(p.env.tree, w.X102[1]).button, `the sort button of "${w.X102[1]}"`);
    const words2 = bodyRows(p.env.tree).map((r) => flat(vtext(r.cells[1])));
    assert(show(bodyRows(p.env.tree).map((r) => r.name)) === show(['Lone', 'Aardvark', 'Spread']) && ascending(words2, byWords), `CG12: "${w.X102[1]}" sorts by the words its cells read when closed; got ${show(bodyRows(p.env.tree).map((r) => [r.name, flat(vtext(r.cells[1]))]))}`);
  });
  await withPage({ at: conceptPath(WORD_KEY, 'elements') }, async (p) => {
    const rs = reads(p, 'elements');
    assert(rs.length === 8 && rs.every((c, i) => (i === 0 ? !c.query.get('cursor') : c.query.get('cursor') === `c${i * 200}`)), `CG12: 1,408 elements take eight reads of 200, each passing the last cursor (${ADR} Consequences); got ${show(rs.map((c) => c.query.get('cursor')))}`);
    assert(hasText(p.env.tree, pageLine(1, 25, 1408)) && bodyRows(p.env.tree).length === 25, `CG12: "${pageLine(1, 25, 1408)}" over 25 rows`);
    await enter(p, '57');
    assert(hasText(p.env.tree, pageLine(1401, 1408, 1408)) && bodyRows(p.env.tree).length === 8, `CG12: "Go to page" 57 opens the last page: "${pageLine(1401, 1408, 1408)}"`);
  });
  await withPage({ at: conceptPath(key('image'), 'elements') }, async (p) => {
    const tree = p.env.tree;
    const x108 = fill(w.X108, { concept: 'image' });
    const at = visibleAll(tree, (x) => flat(vtext(x)) === plain(x108));
    assert(hasText(tree, w.X107) && at.length && show(bolds(at[at.length - 1])) === show(['image']), `CG12: a concept with no elements reads "${w.X107}" and "${plain(x108)}", image in bold (X107, X108)`);
    assert(bodyRows(tree).length === 0 && !hasText(tree, elementsTotal(0)), 'CG12: in the table\'s place, with no total line');
  });
  const held = hold();
  await withPage({ at: conceptPath(key('dog'), 'elements'), answers: { elements: held } }, async (p) => {
    const caption = fill(w.X85[2], { concept: 'dog' });
    const at = visibleAll(p.env.tree, (x) => flat(vtext(x)) === plain(caption));
    assert(at.length && show(bolds(at[at.length - 1])) === show(['dog']), `CG12: while it reads, the caption "${plain(caption)}" (X85), dog in bold`);
    assert(hiddenBars(p.env.tree).length >= 1 && bodyRows(p.env.tree).length === 0, 'CG12: over still skeleton rows hidden from assistive technology, and no row');
    held.release(null);
    await calm(p);
    assert(bodyRows(p.env.tree).length === 1, 'CG12: then the row shows');
  });
  await withPage({ at: conceptPath(key('dog'), 'elements'), answers: { elements: [R500, null] } }, async (p) => {
    const sentence = plain(fill(fill(w.X43, { name: w.elementsOf }), { concept: 'dog' }));
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry && show(bolds(f.alert)) === show(['dog']), `CG12: a failed read shows "${sentence}", dog in bold, with "${w.X33}"`);
    assert(tabsNav(p.env.tree) && show(h1s(p.env.tree)) === show(['dog']), 'CG12: the head and the tabs stay');
    await press(p, f.retry, `"${w.X33}"`);
    assert(reads(p, 'elements').length === 2 && reads(p, 'page').length === 1 && bodyRows(p.env.tree).length === 1, 'CG12: Try again repeats the elements read alone, and the row shows');
  });
});

test('CG13: Sets reads the caption CP4 and X121\'s headings; the superset\'s row alone carries "superset" (X183) under its name; "Sits inside" reads X148 with no holder and X82 past two; both sort; X79\'s box over 10 rows; paging; every page of the read; the caption X85 while it reads; X43 with Try again', async () => {
  const w = W();
  await withPage({ at: setsTable(key('custom-nip')) }, async (p) => {
    const tree = p.env.tree;
    const cp4 = fill(w.CP4, { concept: 'custom nip' });
    const at = visibleAll(tree, (x) => flat(vtext(x)) === plain(cp4));
    assert(at.length && show(bolds(at[at.length - 1])) === show(['custom nip']), `CG13: the caption reads "${plain(cp4)}", the concept bold (CP4)`);
    assert(show(headings(tree).map((x) => x.term)) === show(w.X121), `CG13: the headings read ${show(w.X121)} (X121); got ${show(headings(tree).map((x) => x.term))}`);
    const rows = bodyRows(tree).map((r) => [r.nameStrings, flat(vtext(r.cells[1])), flat(vtext(r.cells[2]))]);
    const want = [
      [[sup('custom nips'), w.X183[1]], sup('written content'), '0'],
      [[sup('draft nips')], sup('custom nips'), '10'],
      [[sup('nostrhub nips')], sup('custom nips'), '1'],
    ];
    assert(show(rows) === show(want), `CG13: the rows ${show(want)}: the superset alone captioned "${w.X183[1]}" (story, check figure custom nip); got ${show(rows)}`);
    const sets = C(p, 'custom-nip').sets;
    const setLinksOk = bodyRows(tree).every((r) => {
      const s = sets.find((x) => x.name === r.name);
      return s && show(linkPairs(r.cells[0])) === show([[s.name, nodePath(s.tapestryKey)]]) && show(linkPairs(r.cells[1])) === show(s.inside.slice(0, 2).map((h) => [h.name, nodePath(h.tapestryKey)]));
    });
    assert(hasText(tree, setsTotal(3)) && !inputLabelled(tree, w.X79[3]) && setLinksOk, `CG13: "${setsTotal(3)}", no filter box over three rows, set and holder names link to node pages`);
  });
  await withPage({ at: setsTable(key('dog')) }, async (p) => {
    const rows = bodyRows(p.env.tree).map((r) => [r.nameStrings, flat(vtext(r.cells[1])), flat(vtext(r.cells[2]))]);
    assert(show(rows) === show([[[sup('dogs'), w.X183[1]], w.X148, '1']]) && hasText(p.env.tree, w.W6[0]), `CG13: dog reads one row, "${w.X148}" (X148) and 1, and "${w.W6[0]}"; got ${show(rows)}`);
  });
  await withPage({ at: setsTable(key('nested')) }, async (p) => {
    const top = () => bodyRows(p.env.tree).find((r) => r.name === sup('nesteds'));
    const inside = C(p, 'nested').sets[0].inside;
    assert(squash(vtext(top().cells[1])) === squash(moreWords(inside)) && buttonNamed(top().cells[1], fill(w.X82, { n: 1 })), `CG13: "Sits inside" reads "${moreWords(inside)}" with a text button; got ${show(flat(vtext(top().cells[1])))}`);
    await press(p, heading(p.env.tree, w.X121[1]).button, `the sort button of "${w.X121[1]}"`);
    assert(bodyRows(p.env.tree)[0].name === sup('nesteds') && ascending(bodyRows(p.env.tree).map((r) => flat(vtext(r.cells[1], isButton))), byWords), `CG13: "${w.X121[1]}" sorts by its words; got ${show(bodyRows(p.env.tree).map((r) => r.name))}`);
    await press(p, heading(p.env.tree, w.X121[2]).button, `the sort button of "${w.X121[2]}"`);
    const got = bodyRows(p.env.tree).map((r) => [r.name, Number(flat(vtext(r.cells[2])))]);
    assert(show(got.map((x) => x[0])) === show(['a set', 'B set', sup('nesteds'), 'c set', 'd set']), `CG13: "${w.X121[2]}" sorts low to high by number, ties in name order; got ${show(got)}`);
  });
  await withPage({ at: setsTable(key('physics')), caps: { sets: 10 } }, async (p) => {
    const rs = reads(p, 'sets');
    assert(rs.length === 4 && rs.every((c) => sameQuery(c, { concept: key('physics'), pov: 'everyone', limit: '200' })), `CG13: the sets read follows every page; got ${show(rs.map((c) => c.url))}`);
    assert(hasText(p.env.tree, pageLine(1, 25, 32)) && inputLabelled(p.env.tree, w.X79[3]), `CG13: "${pageLine(1, 25, 32)}" and the box "${w.X79[3]}" (X79) over 32 rows`);
  });
  const held = hold();
  await withPage({ at: setsTable(key('dog')), answers: { sets: held } }, async (p) => {
    const caption = fill(fill(w.X85[3], { name: w.setsOf }), { concept: 'dog' });
    const at = visibleAll(p.env.tree, (x) => flat(vtext(x)) === plain(caption));
    assert(at.length && show(bolds(at[at.length - 1])) === show(['dog']) && hiddenBars(p.env.tree).length >= 1, `CG13: while it reads, "${plain(caption)}" (X85) over skeleton rows, dog in bold`);
    held.release(null);
    await calm(p);
  });
  await withPage({ at: setsTable(key('dog')), answers: { sets: [R500, null] } }, async (p) => {
    const sentence = plain(fill(fill(w.X43, { name: w.setsOf }), { concept: 'dog' }));
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry, `CG13: a failed read shows "${sentence}" with "${w.X33}"`);
    await press(p, f.retry, `"${w.X33}"`);
    assert(reads(p, 'sets').length === 2 && reads(p, 'page').length === 1 && bodyRows(p.env.tree).length === 1, 'CG13: Try again repeats the sets read alone');
  });
});

// ── CG14 and CG15: the view in the address, and the wiring ───────────────────────────────────────────────────────

test('CG14: each table writes its view into its own address with replace, by story 2\'s spelling; opening that address again shows the same rows on the same page', async () => {
  const w = W();
  const nip = conceptPath(key('custom-nip'), 'elements');
  let address = null;
  let shown = null;
  await withPage({ at: nip }, async (p) => {
    await type(p, inputLabelled(p.env.tree, w.X79[2]), 'draft nip 0');
    const last = p.router.writes[p.router.writes.length - 1];
    assert(last && last.pathname === nip && new URLSearchParams(last.search).get('filter') === 'draft nip 0' && last.options && last.options.replace === true, `CG14: the filter writes filter= into the Elements address with replace (B24; ADR 0002 Decision 5); got ${show(p.router.writes)}`);
    shown = bodyRows(p.env.tree).map((r) => r.name);
    address = p.router.here();
    assert(shown.length === 9, `CG14: "draft nip 0" leaves nine rows; got ${show(shown)}`);
  });
  await withPage({ at: address }, async (p) => {
    assert(show(bodyRows(p.env.tree).map((r) => r.name)) === show(shown), `CG14: ${address} opens on the same rows; got ${show(bodyRows(p.env.tree).map((r) => r.name))}`);
  });
  const sets = conceptPath(key('physics'), 'sets');
  await withPage({ at: setsTable(key('physics')) }, async (p) => {
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const last = p.router.writes[p.router.writes.length - 1];
    assert(last && last.pathname === sets && new URLSearchParams(last.search).get('page') === '2' && new URLSearchParams(last.search).get('view') === 'table' && last.options && last.options.replace === true, `CG14: Next writes page=2 into the Sets address with replace; got ${show(p.router.writes)}`);
    shown = bodyRows(p.env.tree).map((r) => r.name);
    address = p.router.here();
  });
  await withPage({ at: address }, async (p) => {
    assert(show(bodyRows(p.env.tree).map((r) => r.name)) === show(shown) && hasText(p.env.tree, pageLine(26, 32, 32)), `CG14: ${address} opens on page 2 with the same rows`);
  });
});

test('CG15: the files ADR 0003 Decision 5, ADR 0004 and their Implementation notes name exist, PropertiesTable.jsx, CoreNodesTable.jsx and RelationshipsTable.jsx among them; ExplorerPage renders <Outlet> with a context and a key, and no longer the Concepts table; ConceptsPage renders the table with the outlet\'s context; the tables read through readAll.js; Elements, Sets, Properties and Relationships draw ExplorerTable; Elements, Sets and Properties draw MoreList', () => {
  const files = ['explorerRoutes.jsx', 'ConceptsPage.jsx', 'ConceptPage.jsx', 'ConceptOverview.jsx', 'ElementsTable.jsx', 'SetsTable.jsx', 'MoreList.jsx', 'Tabs.jsx', 'NotFound.jsx', 'readAll.js'];
  const missing = files.filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  assert(missing.length === 0, `CG15: ui/src/pages/explorer/ holds no ${missing.join(', ')} (${ADR} Implementation notes, Page)`);
  const tables = ['PropertiesTable.jsx', 'CoreNodesTable.jsx', 'RelationshipsTable.jsx'];
  const absent = tables.filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  assert(absent.length === 0, `CG15: ui/src/pages/explorer/ holds no ${absent.join(', ')} (${ADR4} Decisions 6, 7 and 8; Implementation notes, Page)`);
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const wrong = [];
  for (const f of tables) if (!/from\s*'\.\/readAll(\.js)?'/.test(src(f))) wrong.push(`${f} reads through './readAll' (${ADR4} Decision 5)`);
  for (const f of ['PropertiesTable.jsx', 'RelationshipsTable.jsx']) if (!/ExplorerTable/.test(src(f))) wrong.push(`${f} runs story 2's rules through ExplorerTable (${ADR4} Decisions 6 and 8)`);
  if (!/MoreList/.test(src('PropertiesTable.jsx'))) wrong.push(`PropertiesTable.jsx names the parents past two with MoreList (${ADR4} Decision 6)`);
  const page = src('ExplorerPage.jsx');
  if (!/import\s*{[^}]*\bOutlet\b[^}]*}\s*from\s*'react-router-dom'/.test(page)) wrong.push('ExplorerPage.jsx imports Outlet from react-router-dom');
  if (!/<Outlet\b[^>]*\bkey=/.test(page) || !/<Outlet\b[^>]*\bcontext=/.test(page)) wrong.push('ExplorerPage.jsx renders <Outlet key={…} context={…} /> (Decision 5: keyed by the gate\'s count of opens, its context passing onReadStatus)');
  if (/ConceptsTable/.test(page)) wrong.push('ExplorerPage.jsx no longer renders ConceptsTable: ConceptsPage does');
  const cp = src('ConceptsPage.jsx');
  if (!/ConceptsTable/.test(cp) || !/useOutletContext/.test(cp)) wrong.push('ConceptsPage.jsx renders ConceptsTable and reads useOutletContext');
  for (const f of ['ConceptsTable.jsx', 'ElementsTable.jsx', 'SetsTable.jsx']) if (!/from\s*'\.\/readAll(\.js)?'/.test(src(f))) wrong.push(`${f} reads through './readAll'`);
  for (const f of ['ElementsTable.jsx', 'SetsTable.jsx']) if (!/ExplorerTable/.test(src(f)) || !/MoreList/.test(src(f))) wrong.push(`${f} draws ExplorerTable and MoreList`);
  // Review round 2, Note 2: the "Sits under" cells and the lines of "Under which concepts" draw their links through one
  // component, so the two stay in step.
  const partsSrc = src('Parts.jsx');
  if (!/import\s*{[^}]*\bLink\b[^}]*}\s*from\s*'react-router-dom'/.test(partsSrc) || !/\.key\b/.test(partsSrc)) wrong.push('Parts.jsx draws a bold part with a key as a Link to that concept\'s Overview');
  for (const f of ['ConceptsTable.jsx', 'ConceptOverview.jsx']) {
    if (!/import\s+Parts\s+from\s*'\.\/Parts'/.test(src(f))) wrong.push(`${f} draws parts through './Parts'`);
    if (/<Link\b[^>]*conceptPath\(\s*[\w$]+\.key\b/.test(src(f))) wrong.push(`${f} draws no links of parts of its own`);
  }
  // Story tapestry-explorer-connections #1 (ADR tapestry-explorer-connections/0001 Decision 6) sends every link to a
  // concept or a node through the trail, useTrailLinks, whose addresses come from explorerAddress.js through
  // explorerTrail.js; a file that draws a plain path, as NotFound's "Go to Concepts", still imports it.
  for (const f of ['Tabs.jsx', 'ConceptOverview.jsx', 'NotFound.jsx', 'ConceptsTable.jsx', 'Parts.jsx']) if (!/from\s*'@tapestry\/explorerAddress'/.test(src(f)) && !/from\s*'\.\/useTrail'/.test(src(f))) wrong.push(`${f} draws links, so it takes their addresses from '@tapestry/explorerAddress' or, since ADR tapestry-explorer-connections/0001 Decision 6, through './useTrail' (Decision 5: "Every link the Explorer draws takes its address from it")`);
  const spelled = fs.readdirSync(EXPLORER).filter((f) => /\.(jsx?|mjs)$/.test(f)).filter((f) => /\/explorer\/concept(?![a-z])|\/explorer\/concepts\b/.test(src(f)));
  if (spelled.length) wrong.push(`${spelled.join(', ')} spell${spelled.length > 1 ? '' : 's'} an Explorer address that src/lib/explorerAddress.js holds`);
  assert(wrong.length === 0, `CG15: ${wrong.join('; ')} (${ADR} Decision 5; Implementation notes)`);
});

// ── runner ──
test('CG16: a table cell that holds a button carries the class explorer-cell-control, so the Table card\'s control padding keeps a row of one line at 48 px; a cell with no button carries none', async () => {
  const w = W();
  const lead = w.X82.split('{n}')[0];
  for (const tab of ['elements', 'sets']) {
    await withPage({ at: tab === 'sets' ? setsTable(key('nested')) : conceptPath(key('nested'), tab) }, async (p) => {
      const check = (when) => {
        const rows = bodyRows(p.env.tree);
        const wrong = [];
        let withButton = 0;
        for (const r of rows) {
          for (const c of r.cells.filter(isDataCell)) {
            const has = buttonsIn(c).length > 0;
            if (has) withButton++;
            if (has !== hasClass(c, 'explorer-cell-control')) wrong.push(`${r.name}: a cell ${has ? 'with a button lacks' : 'with no button carries'} explorer-cell-control (${show(r.text)})`);
          }
        }
        assert(rows.length > 0 && withButton > 0, `CG16 (${tab}, ${when}): a row's cell holds a button; ${rows.length} row(s), ${withButton} such cell(s)`);
        assert(wrong.length === 0, `CG16 (${tab}, ${when}): ${wrong.join('; ')} (design guide, Table card rule 4; review round 1, Non-blocking 3)`);
      };
      check('closed');
      const more = buttonsIn(p.env.tree).find((b) => flat(vtext(b)).startsWith(lead));
      assert(more, `CG16 (${tab}): a button reads "${w.X82}"`);
      await press(p, more, `"${flat(vtext(more))}"`);
      check('open');
    });
  }
});

// ── CG17 and CG18: Properties and its notes (story 4) ────────────────────────────────────────────────────────────

test('CG17: Properties reads the caption CP5 and X116\'s headings over one row a property node, sorted by "Field name"; "JSON type" reads X117\'s words with the stored word in mono, another stored word in mono alone, or an empty cell; "Required" reads Yes, No or an empty cell; "Parent property" names the parents with X82; "Takes its values from" links each concept to its Overview, names a set with no concept as plain text, or reads "No concept"; names stand as plain text; a description opens by the triangle; each column sorts by its words under its own address key; the box X79 over 10 rows; X94, W6 and X73; X80 for a filter that matches nothing; the check figures of dog, custom nip and physics glossary entry', async () => {
  const w = W();
  const things = thingsOf(w.X94[1]);
  const thing = thingOf(w.W6[1]);
  for (const slug of ['dog', 'custom-nip', 'physics', 'legacy']) {
    await onTab({ at: conceptPath(key(slug), 'properties') }, `CG17 (${slug})`, async (p) => {
      const tree = p.env.tree;
      const c = C(p, slug);
      const cp5 = fill(w.CP5, { concept: c.name });
      const cap = textAt(tree, plain(cp5));
      assert(cap && show(bolds(cap)) === show([c.name]), `CG17 (${slug}): the caption reads "${plain(cp5)}", the concept in bold (CP5; ${ADR4} Decision 6)`);
      const terms = headings(tree).map((x) => x.term);
      assert(show(terms) === show(w.X116) && headings(tree).every((x) => x.button), `CG17 (${slug}): the headings read ${show(w.X116)} (X116), each with its sort button (B4); got ${show(terms)}`);
      const got = bodyRows(tree).map((r) => r.text.map(squash));
      const want = c.properties.map(propWords).map((r) => r.map(squash));
      assert(sameSet(got, want), `CG17 (${slug}): one row for each property node the read answers, its cells in X117's, X118's and X82's words (${ADR4} Decision 6); want ${show(want)}, got ${show(got)}`);
      const names = bodyRows(tree).map((r) => r.name);
      assert(ascending(names, byWords), `CG17 (${slug}): the table opens sorted by "${w.X116[0]}", A to Z (B4); got ${show(names)}`);
      const wrong = [];
      for (const d of c.properties) {
        const r = bodyRows(tree).find((x) => x.name === named(d.name));
        if (!r) { wrong.push(`no row named ${show(d.name)}`); continue; }
        const mono = monoTexts(r.cells[1]).map((s) => s.replace(/[()]/g, '').trim());
        if (show(mono) !== show(d.type === null ? [] : [d.type])) wrong.push(`${d.name}: the stored word ${show(d.type)} stands in mono (a code element or the class explorer-mono), its plain word outside it; mono holds ${show(mono)}`);
        if (show(linkPairs(r.cells[0])) !== show([[named(d.name), nodePath(d.tapestryKey)]])) wrong.push(`${d.name}: the field name links to ${nodePath(d.tapestryKey)}; got ${show(linkPairs(r.cells[0]))}`);
        const parentWant = d.parents.slice(0, 2).map((parent) => [named(parent.name), nodePath(parent.tapestryKey)]);
        if (show(linkPairs(r.cells[3])) !== show(parentWant)) wrong.push(`${d.name}: the parents link ${show(parentWant)}, got ${show(linkPairs(r.cells[3]))}`);
        const links = linksIn(r.cells[4]).map((a) => [flat(vtext(a)), a.props.href]);
        if (show(links) !== show(valueLinks(d.valuesFrom))) wrong.push(`${d.name}: "${w.X116[4]}" links ${show(valueLinks(d.valuesFrom))}, got ${show(links)}`);
        const triangles = buttonsIn(r.cells[0]).filter((b) => b.props['aria-expanded'] !== undefined);
        if (triangles.length !== (d.description ? 1 : 0)) wrong.push(`${d.name}: ${d.description ? 'a row with a description shows the triangle' : 'a row with no description shows no triangle'} (B4)`);
      }
      assert(wrong.length === 0, `CG17 (${slug}): ${wrong.join('; ')} (${ADR4} Decision 6)`);
      const total = propertiesTotal(c.properties.length);
      assert(hasText(tree, total), `CG17 (${slug}): the total line reads "${total}" (X94, W6)`);
      const box = inputLabelled(tree, w.X79[4]);
      assert(!!box === (c.properties.length > 10), `CG17 (${slug}): the box "${w.X79[4]}" (X79) stands over more than 10 rows and over no fewer; ${c.properties.length} rows, box ${box ? 'stands' : 'absent'}`);
      const row = (name) => bodyRows(p.env.tree).find((x) => x.name === name) || null;

      if (slug === 'dog') {
        const figure = [['primary property for the concept of dogs', w.X117[5], w.X118[0], 'JSON schema for the concept of dogs', w.X118[2]].map(squash)];
        assert(show(got) === show(figure) && total === w.W6[1], `CG17 (dog): one row, its primary property, ${show(figure)}, and "${w.W6[1]}" (story 4, check figure dog); got ${show(got)}`);
      }
      if (slug === 'custom-nip') {
        const figure = { name: [w.X117[0], w.X118[0]], slug: [w.X117[0], w.X118[0]], description: [w.X117[0], w.X118[1]], kinds: [w.X117[4], w.X118[1]] };
        const off = Object.entries(figure).filter(([name, [t, req]]) => { const r = row(name); return !r || squash(r.text[1]) !== squash(t) || r.text[2] !== req || r.text[4] !== w.X118[2]; });
        assert(got.length === 5 && off.length === 0 && total === fill(w.X94[1], { n: 5 }), `CG17 (custom nip): 5 rows; name and slug "${w.X117[0]}" and "${w.X118[0]}", description "${w.X117[0]}" and "${w.X118[1]}", kinds "${w.X117[4]}" and "${w.X118[1]}", each "${w.X118[2]}" (story 4, check figure custom nip); wrong: ${show(off.map(([name]) => [name, row(name) && row(name).text]))}`);
        const label = fill(w.AN2[0], { name: 'description' });
        const tri = buttonNamed(row('description').cells[0], label);
        assert(tri, `CG17 (custom nip): the row "description" opens its description by the triangle "${label}" (AN2; B4)`);
        await press(p, tri, `"${label}"`);
        assert(flat(vtext(row('description').cells[0])).includes('A short summary of the NIP.'), 'CG17 (custom nip): a press shows the description under the name, in its cell (B4)');
      }
      if (slug === 'legacy') {
        const cell = (name, i) => (row(name) ? flat(vtext(row(name).cells[i])) : null);
        const pp = 'primary property for the concept of legacy things';
        const checks = [
          [cell('size', 1) === 'timestamp', `"size" reads its stored word "timestamp" alone, in mono (${ADR4} Decision 6)`],
          [cell('blank', 1) === '', '"blank" has no stored type, so its "JSON type" cell stays empty (Decision 10, case 7)'],
          [cell(pp, 2) === '', `the primary property's "Required" stays empty when the schema could not be read (Decision 10, case 7); got ${show(cell(pp, 2))}`],
          [squash(cell('tangle', 3) || '') === squash(`alpha group, beta group ${fill(w.X82, { n: 1 })}`) && !!buttonNamed(row('tangle').cells[3], fill(w.X82, { n: 1 })), `"tangle" names its three parents as "alpha group, beta group ${fill(w.X82, { n: 1 })}" with the text button X82 (ADR 0003 Decision 8)`],
          [cell('mixed', 4) === 'ant, zebra, colors', `"mixed" reads "ant, zebra, colors": the concepts A to Z, then the set with no concept by its own name (Decision 10, case 4); got ${show(cell('mixed', 4))}`],
          [cell('color', 4) === 'colors' && linksIn(row('color').cells[4]).length === 0, `"color" names the set "colors" as plain text, with no link and no "${w.X118[2]}" (Decision 10, case 4); got ${show(cell('color', 4))}`],
        ];
        const off = checks.filter(([okay]) => !okay).map(([, why]) => why);
        assert(off.length === 0, `CG17 (legacy thing): ${off.join('; ')}`);
      }
      if (slug === 'physics') {
        const sources = { relatedTerms: [['physics glossary entry', conceptPath(key('physics'))]], definedBy: [['ruling', conceptPath(key('ruling'))]], project: [['project', conceptPath(key('project'))]], firstWrittenIn: [['physics manuscript', conceptPath(key('physics-manuscript'))]] };
        const off = Object.entries(sources).filter(([name, links]) => !row(name) || show(linksIn(row(name).cells[4]).map((a) => [flat(vtext(a)), a.props.href])) !== show(links));
        const noConcept = bodyRows(tree).filter((r) => !sources[r.name]).every((r) => r.text[4] === w.X118[2]);
        assert(got.length === 16 && off.length === 0 && noConcept && total === fill(w.X94[1], { n: 16 }), `CG17 (physics glossary entry): 16 rows; relatedTerms, definedBy, project and firstWrittenIn take their values from links to physics glossary entry, ruling, project and physics manuscript, and the rest read "${w.X118[2]}" (story 4, check figure); wrong: ${show(off.map(([name]) => name))}`);
        for (const [i, sortKey] of [[1, 'type'], [2, 'required'], [3, 'parent'], [4, 'values']]) {
          const h = heading(p.env.tree, w.X116[i]);
          await press(p, h && h.button, `the sort button of "${w.X116[i]}"`);
          const last = lastWrite(p);
          const cells = bodyRows(p.env.tree).map((r) => r.text[i]);
          assert(last && new URLSearchParams(last.search).get('sort') === sortKey && last.options && last.options.replace === true, `CG17: "${w.X116[i]}" writes sort=${sortKey} into the address with replace (test plan, "The page"); got ${show(last)}`);
          assert(ascending(cells, byWords) && cells.length === 16, `CG17: "${w.X116[i]}" sorts the 16 rows by the words its cells read, A to Z (${ADR4} Decision 6); got ${show(cells)}`);
        }
        await type(p, inputLabelled(p.env.tree, w.X79[4]), 'term');
        const kept = bodyRows(p.env.tree).map((r) => r.name).sort(byWords);
        const x73 = fill(w.X73, { m: 2, n: 16, things });
        assert(show(kept) === show(['relatedTerms', 'term']) && hasText(p.env.tree, x73), `CG17: the filter "term" keeps relatedTerms and term by field name, and the total reads "${x73}" (X73); got ${show(kept)}`);
        await type(p, inputLabelled(p.env.tree, w.X79[4]), 'zzz');
        const x80 = fill(w.X80, { thing, text: 'zzz' });
        const clear = buttonNamed(p.env.tree, w.clear);
        assert(hasText(p.env.tree, x80) && clear && bodyRows(p.env.tree).length === 0, `CG17: a filter that matches nothing reads "${x80}" (X80) with "${w.clear}" (B34)`);
        await press(p, clear, `"${w.clear}"`);
        assert(bodyRows(p.env.tree).length === 16, `CG17: "${w.clear}" shows the 16 rows again; got ${bodyRows(p.env.tree).length}`);
        const a = linkNamed(row('relatedTerms').cells[4], 'physics glossary entry');
        await press(p, a, 'the link "physics glossary entry"');
        assert(p.router.location().pathname === conceptPath(key('physics')) && show(h1s(p.env.tree)) === show(['physics glossary entry']), `CG17: the link opens that concept's Overview (${ADR4} Decision 6); at ${p.router.location().pathname}`);
      }
    });
  }
});

test('CG18: under the Properties table stand X120 when its one row is a primary property, then X119 naming the fields that have no property node in the answer\'s order, each with the concept in bold; X119 takes its singular form for one field; no X119 stands when the JSON Schema could not be read; a concept with no property row shows no table and no total line, and its notes still stand', async () => {
  const w = W();
  const things = thingsOf(w.X94[1]);
  const totals = (tree) => strings(tree).filter((s) => s === w.W6[1] || new RegExp(`^[0-9,]+ ${things}$`).test(s));
  const lead = (concept) => plain(fill(w.X119, { concept })).split('{n}')[0];
  await onTab({ at: conceptPath(key('dog'), 'properties') }, 'CG18 (dog)', async (p) => {
    const tree = p.env.tree;
    const x120 = fill(w.X120, { concept: 'dog' });
    const x119 = fill(w.X119, { concept: 'dog', n: 3, names: 'slug, breed, name' });
    const a = textAt(tree, plain(x120));
    const b = textAt(tree, plain(x119));
    assert(a && b, `CG18 (dog): under the table stand "${plain(x120)}" (X120) and "${plain(x119)}" (X119; story 4, check figure dog); X120 ${!!a}, X119 ${!!b}`);
    assert(show(bolds(a)) === show(['dog']) && show(bolds(b)) === show(['dog']), `CG18 (dog): each note holds the concept in bold; got ${show([bolds(a), bolds(b)])}`);
    const order = orderOf(tree);
    const table = visibleAll(tree, (x) => x.type === 'table')[0];
    assert(table && order.get(table) < order.get(a) && order.get(a) < order.get(b), `CG18 (dog): the table, then X120, then X119, in that order (${ADR4} Decision 6)`);
  });
  await onTab({ at: conceptPath(key('single'), 'properties') }, 'CG18 (single)', async (p) => {
    const one = fill(w.X119one, { concept: 'single', names: 'extra' });
    const at = textAt(p.env.tree, plain(one));
    assert(at && show(bolds(at)) === show(['single']), `CG18 (single): one field reads the singular "${plain(one)}" (${ADR4} Decision 10, case 5; test plan, WORDS.X119one)`);
    assert(!hasText(p.env.tree, plain(fill(w.X120, { concept: 'single' }))) && bodyRows(p.env.tree).length === 2, 'CG18 (single): two rows, so no X120');
  });
  await onTab({ at: conceptPath(key('legacy'), 'properties') }, 'CG18 (legacy thing)', async (p) => {
    assert(bodyRows(p.env.tree).length === 10 && !flat(vtext(p.env.tree)).includes(lead('legacy thing')), `CG18 (legacy thing): the table shows its 10 rows, and no X119 stands when schemaFields.read is false (${ADR4} Decision 10, case 8)`);
  });
  await onTab({ at: conceptPath(key('no-pp'), 'properties') }, 'CG18 (no pp)', async (p) => {
    const tree = p.env.tree;
    const x119 = fill(w.X119, { concept: 'no pp', n: 2, names: 'x, y' });
    const at = textAt(tree, plain(x119));
    assert(at && show(bolds(at)) === show(['no pp']), `CG18 (no pp): with no property row the note "${plain(x119)}" still stands (${ADR4} Decision 6)`);
    const tables = visibleAll(tree, (x) => x.type === 'table');
    assert(tables.length === 0 && bodyRows(tree).length === 0 && totals(tree).length === 0, `CG18 (no pp): no row means no table and no total line (${ADR4} Decision 10, case 6); ${tables.length} table(s), totals ${show(totals(tree))}`);
    assert(!hasText(tree, plain(fill(w.X120, { concept: 'no pp' }))), 'CG18 (no pp): no X120 with no row');
  });
});

// ── CG19: Core nodes (story 4) ───────────────────────────────────────────────────────────────────────────────────

test('CG19: Core nodes reads the caption CP6 and X122\'s headings, and a row for each node in each role, in B31\'s order of roles, each role in B31\'s words; labels in mono, joined by a comma; names as plain text; no sort button, no filter box and no pager, even over 25 rows; the total "{n} nodes" (L20) counts the nodes; a role held twice reads two rows; a role held by no node reads its words and "Not set", the JSON Schema\'s row "JSON Schema · Not set" (X123)', async () => {
  const w = W();
  const [schemaWords, notSet] = w.X123.split(' · ');
  assert(schemaWords === w.roleWords[2] && notSet, `CG19: X123 reads B31's JSON Schema role, then "Not set"; got ${show(w.X123)} against ${show(w.roleWords[2])}`);
  for (const [slug, nodes] of [['dog', 8], ['doubled', 9], ['no-schema', 6], ['crowded', 30]]) {
    await onTab({ at: conceptPath(key(slug), 'core') }, `CG19 (${slug})`, async (p) => {
      const tree = p.env.tree;
      const c = C(p, slug);
      assert(textAt(tree, w.CP6), `CG19 (${slug}): the caption reads "${w.CP6}" (CP6; ${ADR4} Decision 7)`);
      const heads = headTerms(tree);
      assert(show(heads.map((x) => x.term)) === show(w.X122), `CG19 (${slug}): the headings read ${show(w.X122)} (X122); got ${show(heads.map((x) => x.term))}`);
      assert(heads.every((x) => x.buttons.length === 0), `CG19 (${slug}): no heading holds a sort button, so the rows keep their order (${ADR4} Decision 7)`);
      const want = coreWant(c);
      const rows = bodyRows(tree);
      assert(show(rows.map((r) => r.text)) === show(want.map((x) => x.text)), `CG19 (${slug}): the rows, in B31's order of roles and each role's nodes by key, read ${show(want.map((x) => x.text))}; got ${show(rows.map((r) => r.text))}`);
      const wrong = [];
      rows.forEach((r, i) => {
        const d = want[i];
        // Story 12 links every role's core node with a tapestryKey to its node page.
        const nodeWant = d && d.node ? [[named(d.node.name), nodePath(d.node.tapestryKey)]] : [];
        if (show(linkPairs(r.node)) !== show(nodeWant)) wrong.push(`${r.text[1]}: the node name links ${show(nodeWant)}; got ${show(linkPairs(r.node))}`);
        const mono = monoTexts(r.cells[2]);
        if (d && d.node && squash(mono.join(', ')) !== squash(d.node.labels.join(', '))) wrong.push(`${r.text[1]}: the labels ${show(d.node.labels.join(', '))} stand in mono (a code element or the class explorer-mono); mono holds ${show(mono)}`);
      });
      assert(wrong.length === 0, `CG19 (${slug}): ${wrong.join('; ')}`);
      const inputs = visibleAll(tree, (x) => x.type === 'input');
      const pager = [w.X71[0], w.X71[1]].filter((s) => buttonNamed(tree, s));
      assert(inputs.length === 0 && pager.length === 0 && rows.length === want.length, `CG19 (${slug}): no filter box and no pager, every one of the ${want.length} rows on the table (${ADR4} Decision 7); ${inputs.length} box(es), pager ${show(pager)}, ${rows.length} row(s)`);
      assert(c.core.length === nodes, `CG19: the fake's ${slug} holds ${nodes} core nodes; got ${c.core.length}`);
      const total = nodesTotal(nodes);
      assert(hasText(tree, total), `CG19 (${slug}): the total line reads "${total}" (L20), counting the rows that name a node (${ADR4} Decision 7)`);
      if (slug === 'dog') {
        const first = rows[0] && rows[0].text;
        const last = rows[7] && rows[7].text;
        assert(first && first[1] === 'dog' && last && show(last) === show([w.roleWords[7], 'core nodes graph for the concept of dogs', 'ListItem, NostrEvent, TapestryNode']) && total === fill(w.L20[2], { n: 8 }), `CG19 (dog): eight rows from dog to "core nodes graph for the concept of dogs", which reads "ListItem, NostrEvent, TapestryNode", and "${fill(w.L20[2], { n: 8 })}" (story 4, check figure dog); got ${show([first, last])}`);
      }
      if (slug === 'no-schema') {
        const missingRows = rows.filter((r) => r.text[1] === notSet).map((r) => r.text);
        assert(show(missingRows) === show([[schemaWords, notSet, ''], [w.roleWords[4], notSet, '']]), `CG19 (no schema): the JSON Schema's row reads "${w.X123}" across its cells (X123, B33), and the set of properties reads "${w.roleWords[4]}" and "${notSet}", each with no labels (${ADR4} Decision 10, case 2); got ${show(missingRows)}`);
      }
    });
  }
});

// ── CG20 and CG21: Relationships and its type filter (story 4) ───────────────────────────────────────────────────

test('CG20: Relationships reads the caption CP7 and X112\'s headings, and opens sorted by "From"; "Listed by" reads X113\'s words, a further graph\'s own name, or "the class thread"; names and types stand as plain text; each column sorts by its words under its own address key; the box X79 stands by the count of the whole table, and keeps a row when the name at either end holds the text, case ignored; X81 when nothing matches; dog\'s check figures; a read of 1,800 rows follows every page', async () => {
  const w = W();
  const things = thingsOf(w.L20[4]);
  await onTab({ at: conceptPath(key('dog'), 'relationships') }, 'CG20 (dog)', async (p) => {
    const tree = p.env.tree;
    const c = C(p, 'dog');
    const cp7 = fill(w.CP7, { concept: 'dog' });
    const cap = textAt(tree, plain(cp7));
    assert(cap && show(bolds(cap)) === show(['dog']), `CG20 (dog): the caption reads "${plain(cp7)}", dog in bold (CP7; ${ADR4} Decision 8)`);
    const terms = headings(tree).map((x) => x.term);
    assert(show(terms) === show(w.X112) && headings(tree).every((x) => x.button), `CG20 (dog): the headings read ${show(w.X112)} (X112), each with its sort button; got ${show(terms)}`);
    const from = heading(tree, w.X112[0]);
    assert(from && from.sort === 'ascending', `CG20 (dog): the table opens sorted by "${w.X112[0]}", A to Z (${ADR4} Decision 8); aria-sort ${show(from && from.sort)}`);
    const rows = bodyRows(tree).map((r) => r.text);
    const want = relsOf(c, openingTypes(c)).map(relWords);
    assert(sameSet(rows, want), `CG20 (dog): the rows of every type but HAS_ELEMENT, each its From, type, To and Listed by (X113); want ${show(want)}, got ${show(rows)}`);
    assert(ascending(rows.map((r) => r[0]), byWords), `CG20 (dog): the rows stand by "From", A to Z; got ${show(rows.map((r) => r[0]))}`);
    const byType = (t) => rows.filter((r) => r[1] === t);
    const figure = [
      [show(byType('IS_THE_CONCEPT_FOR')) === show([['dog', 'IS_THE_CONCEPT_FOR', sup('dogs'), `${w.X113[0]}, ${w.X113[1]}`]]), `IS_THE_CONCEPT_FOR from dog to "${sup('dogs')}" reads "${w.X113[0]}, ${w.X113[1]}"`],
      [show(byType('IS_A_PROPERTY_OF')) === show([['primary property for the concept of dogs', 'IS_A_PROPERTY_OF', 'JSON schema for the concept of dogs', w.X113[2]]]), `IS_A_PROPERTY_OF from "primary property for the concept of dogs" to "JSON schema for the concept of dogs" reads "${w.X113[2]}"`],
      [rows.filter((r) => r[3] === w.X113[1]).length === 6, `six more read "${w.X113[1]}"`],
      [rows.length === 8 && hasText(tree, fill(w.L20[4], { n: 8 })), `8 rows and "${fill(w.L20[4], { n: 8 })}" as it opens`],
    ];
    const off = figure.filter(([okay]) => !okay).map(([, why]) => why);
    assert(off.length === 0, `CG20 (dog): ${off.join('; ')} (story 4, check figures); rows ${show(rows)}`);
    // Story 5 makes an element's end and the concept header's end links (CG27); story connections #7 makes types links; "Listed by" stays plain text.
    assert(bodyRows(tree).every((r) => linksIn(r.cells[1]).length === 1 && linksIn(r.cells[3]).length === 0), 'CG20 (dog): types link to relationship pages and "Listed by" stands as plain text');
    assert(!inputLabelled(tree, w.X79[5]), `CG20 (dog): no filter box over a whole table of 9 rows (B4)`);
    const he = typeButton(tree, 'HAS_ELEMENT 1');
    assert(he, `CG20 (dog): a type button reads "HAS_ELEMENT 1" (${ADR4} Decision 8)`);
    await press(p, he, '"HAS_ELEMENT 1"');
    const rover = bodyRows(p.env.tree).map((r) => r.text).filter((r) => r[1] === 'HAS_ELEMENT');
    const nine = fill(w.L20[4], { n: 9 });
    assert(show(rover) === show([[sup('dogs'), 'HAS_ELEMENT', 'Rover', w.X113[3]]]) && bodyRows(p.env.tree).length === 9 && hasText(p.env.tree, nine), `CG20 (dog): pressing HAS_ELEMENT adds the row from "${sup('dogs')}" to Rover, which reads "${w.X113[3]}", and the total reads "${nine}" (story 4, check figures); got ${show(rover)}`);
    assert(!inputLabelled(p.env.tree, w.X79[5]), 'CG20 (dog): still no filter box over 9 rows');
  });
  await onTab({ at: conceptPath(key('kennel'), 'relationships') }, 'CG20 (kennel)', async (p) => {
    const c = C(p, 'kennel');
    const shown = relsOf(c, openingTypes(c));
    assert(shown.length === 10 && c.relationships.length === 13, `CG20: the fake's kennel holds 13 relationships, 10 as it opens; got ${shown.length} of ${c.relationships.length}`);
    const rows = () => bodyRows(p.env.tree).map((r) => r.text);
    assert(sameSet(rows(), shown.map(relWords)), `CG20 (kennel): the 10 rows of the opening types; want ${show(shown.map(relWords))}, got ${show(rows())}`);
    const listed = rows().filter((r) => r[1] === 'held_by' || r[1] === 'IS_THE_CONCEPT_FOR').map((r) => [r[1], r[3]]).sort();
    assert(show(listed) === show([['IS_THE_CONCEPT_FOR', `${w.X113[0]}, ${w.X113[1]}, kennel notes graph`], ['held_by', 'kennel notes graph']].sort()), `CG20 (kennel): "Listed by" names a further graph by its own name, after X113's words (${ADR4} Decision 10, case 3); got ${show(listed)}`);
    assert(inputLabelled(p.env.tree, w.X79[5]), `CG20 (kennel): the box "${w.X79[5]}" (X79) stands by the whole table's 13 rows, though 10 show (${ADR4} Decision 8)`);
    for (const [i, sortKey] of [[1, 'type'], [2, 'to'], [3, 'listed']]) {
      const h = heading(p.env.tree, w.X112[i]);
      await press(p, h && h.button, `the sort button of "${w.X112[i]}"`);
      const last = lastWrite(p);
      const cells = rows().map((r) => r[i]);
      assert(last && new URLSearchParams(last.search).get('sort') === sortKey && last.options && last.options.replace === true, `CG20 (kennel): "${w.X112[i]}" writes sort=${sortKey} into the address with replace (test plan, "The page"); got ${show(last)}`);
      assert(ascending(cells, byWords) && cells.length === 10, `CG20 (kennel): "${w.X112[i]}" sorts by the words its cells read, A to Z (${ADR4} Decision 8); got ${show(cells)}`);
    }
    await type(p, inputLabelled(p.env.tree, w.X79[5]), 'NORTH');
    const kept = rows().map((r) => `${r[0]} ${r[1]} ${r[2]}`).sort();
    const x73 = fill(w.X73, { m: 2, n: 10, things });
    assert(show(kept) === show([`${sup('kennels')} IS_A_SUPERSET_OF north wing`, 'north wing held_by kennel'].sort()) && hasText(p.env.tree, x73), `CG20 (kennel): the filter "NORTH" keeps the rows whose "From" or "To" holds "north", case ignored, and the total reads "${x73}" over the chosen types (${ADR4} Decision 8); got ${show(kept)}`);
    await type(p, inputLabelled(p.env.tree, w.X79[5]), 'IS_THE');
    const x81 = fill(w.X81, { text: 'IS_THE' });
    const clear = buttonNamed(p.env.tree, w.clear);
    assert(hasText(p.env.tree, x81) && clear && rows().length === 0, `CG20 (kennel): the filter matches names alone, so "IS_THE" keeps no row and reads "${x81}" (X81) with "${w.clear}"`);
    await press(p, clear, `"${w.clear}"`);
    assert(rows().length === 10, `CG20 (kennel): "${w.clear}" shows the 10 rows again; got ${rows().length}`);
  });
  await onTab({ at: conceptPath(WORD_KEY, 'relationships') }, 'CG20 (word)', async (p) => {
    const rs = reads(p, 'relationships');
    assert(rs.length === 9 && rs.every((c, i) => (i === 0 ? !c.query.get('cursor') : c.query.get('cursor') === `c${i * 200}`)), `CG20 (word): 1,800 relationships take nine reads of 200, each passing the last cursor (${ADR4} Consequences); got ${show(rs.map((c) => c.query.get('cursor')))}`);
    assert(rs.every((c) => sameQuery(c, { concept: WORD_KEY, pov: 'everyone', limit: '200' })), `CG20 (word): each read is list-concept-relationships?concept=<key>&pov=everyone&limit=200; got ${show(rs.map(queryOf))}`);
    assert(hasText(p.env.tree, pageLine(1, 25, 56)) && bodyRows(p.env.tree).length === 25, `CG20 (word): the 56 rows of the opening types read "${pageLine(1, 25, 56)}" over 25 rows`);
  });
});

test('CG21: the type buttons stand above the headings, one a type, A to Z without case, each its type and its count over the whole table, which the filter box does not change; each carries aria-pressed; X114 stands with them; every type but HAS_ELEMENT opens pressed; a press turns a type on or off, goes to page 1 and writes repeated type parameters with replace; opening that address again shows the same types; no row of the chosen types reads X115 and the buttons stay; a stale type in the address settles away', async () => {
  const w = W();
  await onTab({ at: conceptPath(key('kennel'), 'relationships') }, 'CG21 (kennel)', async (p) => {
    const tree = p.env.tree;
    const c = C(p, 'kennel');
    const want = stateFor(c, openingTypes(c));
    assert(show(typeState(tree)) === show(want), `CG21 (kennel): the type buttons read ${show(want)}: A to Z without case, each "{type} {count}" over the whole table, aria-pressed "true" for every type but HAS_ELEMENT (${ADR4} Decision 8; test plan, "The page"); got ${show(typeState(tree))}`);
    const x114 = textAt(tree, w.X114);
    const up = x114 ? pathTo(tree, x114) : null;
    const part = up ? up.slice(0, -1).reverse().find((x) => typeButtons(x).length > 0) : null;
    assert(part && typeButtons(part).length === want.length && headTerms(part).length === 0 && bodyRows(part).length === 0, `CG21 (kennel): "${w.X114}" (X114) stands in the part that holds the type buttons, apart from the table (test plan, "The page")`);
    const order = orderOf(tree);
    const firstHead = Math.min(...headTerms(tree).map((x) => order.get(x.node)));
    assert(typeButtons(tree).every((b) => order.get(b) < firstHead), 'CG21 (kennel): the type buttons stand above the table\'s headings (B8)');
    await type(p, inputLabelled(p.env.tree, w.X79[5]), 'north');
    assert(show(typeState(p.env.tree)) === show(want), `CG21 (kennel): the filter box changes no button's count (test plan, "typeCounts"); got ${show(typeState(p.env.tree))}`);
  });
  let address = null;
  let state = null;
  let shown = null;
  await onTab({ at: conceptPath(key('dog'), 'relationships') }, 'CG21 (dog)', async (p) => {
    const c = C(p, 'dog');
    const off = typeButton(p.env.tree, 'IS_A_PROPERTY_OF 1');
    assert(off && String(off.props['aria-pressed']) === 'true', 'CG21 (dog): "IS_A_PROPERTY_OF 1" opens pressed');
    await press(p, off, '"IS_A_PROPERTY_OF 1"');
    const chosen = openingTypes(c).filter((t) => t !== 'IS_A_PROPERTY_OF');
    const last = lastWrite(p);
    assert(last && show(typesIn(last)) === show([...chosen].sort(byCodePoint)) && last.options && last.options.replace === true, `CG21 (dog): the press writes the chosen types as repeated type parameters, by code point, with replace (${ADR4} Decision 8; test plan, "viewParams"); want ${show([...chosen].sort(byCodePoint))}, got ${show(last)}`);
    assert(show(typeState(p.env.tree)) === show(stateFor(c, chosen)) && bodyRows(p.env.tree).length === 7 && hasText(p.env.tree, fill(w.L20[4], { n: 7 })), `CG21 (dog): IS_A_PROPERTY_OF reads aria-pressed "false", and 7 rows read "${fill(w.L20[4], { n: 7 })}"; got ${show(typeState(p.env.tree))}`);
    address = p.router.here();
    state = typeState(p.env.tree);
    shown = bodyRows(p.env.tree).map((r) => r.text);
  });
  await onTab({ at: address }, 'CG21 (dog, again)', async (p) => {
    assert(show(typeState(p.env.tree)) === show(state) && sameSet(bodyRows(p.env.tree).map((r) => r.text), shown), `CG21: ${address} opens the same types and the same rows (B24); got ${show(typeState(p.env.tree))}`);
  });
  await onTab({ at: conceptPath(WORD_KEY, 'relationships') }, 'CG21 (word)', async (p) => {
    const c = C(p, 'word');
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    assert(hasText(p.env.tree, pageLine(26, 50, 56)), `CG21 (word): "${w.X71[1]}" opens page 2, "${pageLine(26, 50, 56)}"`);
    const he = typeButton(p.env.tree, `HAS_ELEMENT ${n(1744)}`);
    assert(he, `CG21 (word): a type button reads "HAS_ELEMENT ${n(1744)}", its count with a comma (B4); got ${show(typeState(p.env.tree))}`);
    await press(p, he, `"HAS_ELEMENT ${n(1744)}"`);
    const last = lastWrite(p);
    const all = typeList(c).map((t) => t.type).sort(byCodePoint);
    const params = last ? new URLSearchParams(last.search) : null;
    assert(params && params.get('page') === null && show(params.getAll('type')) === show(all) && last.options && last.options.replace === true, `CG21 (word): a press returns to page 1 and writes every type, with replace (${ADR4} Decision 8); got ${show(last)}`);
    assert(hasText(p.env.tree, pageLine(1, 25, 1800)) && bodyRows(p.env.tree).length === 25, `CG21 (word): every one of the 1,800 rows stands, "${pageLine(1, 25, 1800)}"`);
    address = p.router.here();
    state = typeState(p.env.tree);
  });
  await onTab({ at: address }, 'CG21 (word, again)', async (p) => {
    assert(show(typeState(p.env.tree)) === show(state) && hasText(p.env.tree, pageLine(1, 25, 1800)), `CG21: ${address} opens the same types (B24); got ${show(typeState(p.env.tree))}`);
  });
  await onTab({ at: conceptPath(key('dog'), 'relationships') }, 'CG21 (X115)', async (p) => {
    const c = C(p, 'dog');
    for (const t of openingTypes(c)) await press(p, typeButton(p.env.tree, `${t} 1`), `"${t} 1"`);
    const tree = p.env.tree;
    const totals = strings(tree).filter((s) => s === w.L20[5] || new RegExp(`^[0-9,]+ ${thingsOf(w.L20[4])}$`).test(s));
    assert(hasText(tree, w.X115) && bodyRows(tree).length === 0 && totals.length === 0, `CG21 (X115): no type chosen reads "${w.X115}" (X115) in the table's place, with no total line (${ADR4} Decision 8); totals ${show(totals)}`);
    assert(show(typeState(tree)) === show(stateFor(c, [])), `CG21 (X115): the buttons stay, none pressed; got ${show(typeState(tree))}`);
    assert(show(typesIn(lastWrite(p))) === show(['']), `CG21 (X115): the address carries one empty type parameter for no type chosen (test plan, "viewParams"); got ${show(lastWrite(p))}`);
  });
  await onTab({ at: `${conceptPath(key('dog'), 'relationships')}?type=` }, 'CG21 (empty type)', async (p) => {
    assert(hasText(p.env.tree, w.X115) && typeState(p.env.tree).every(([, pressed]) => pressed === 'false') && typeButtons(p.env.tree).length === 9, `CG21: an address with one empty type opens on "${w.X115}", no button pressed (test plan, "readView")`);
  });
  const dogG = makeGraph().concepts.get(key('dog'));
  const stale = `${conceptPath(key('dog'), 'relationships')}?type=HAS_ELEMENT&type=NOT_HERE`;
  await onTab({ at: stale }, 'CG21 (stale)', async (p) => {
    const last = lastWrite(p);
    assert(last && show(typesIn(last)) === show(['HAS_ELEMENT']) && last.options && last.options.replace === true, `CG21: once the rows show, a type the table does not hold leaves the address, written with replace (${ADR4} Decision 8); got ${show(p.router.writes)}`);
    assert(show(typeState(p.env.tree)) === show(stateFor(dogG, ['HAS_ELEMENT'])) && !typeButtons(p.env.tree).some((b) => flat(vtext(b)).startsWith('NOT_HERE')), `CG21: the buttons read HAS_ELEMENT alone pressed, and no button for NOT_HERE; got ${show(typeState(p.env.tree))}`);
    assert(show(bodyRows(p.env.tree).map((r) => r.text)) === show([[sup('dogs'), 'HAS_ELEMENT', 'Rover', w.X113[3]]]) && hasText(p.env.tree, w.L20[5]), `CG21: one row, Rover's, and "${w.L20[5]}" (L20)`);
  });
  const opening = `${conceptPath(key('dog'), 'relationships')}?${openingTypes(dogG).map((t) => `type=${t}`).join('&')}&type=NOT_HERE`;
  await onTab({ at: opening }, 'CG21 (stale, opening set)', async (p) => {
    const last = lastWrite(p);
    assert(last && typesIn(last).length === 0 && last.options && last.options.replace === true, `CG21: the opening set with a stale type settles to an address with no type parameter, written with replace (${ADR4} Decision 8); got ${show(p.router.writes)}`);
    assert(bodyRows(p.env.tree).length === 8 && hasText(p.env.tree, fill(w.L20[4], { n: 8 })), `CG21: and it shows the 8 rows of the opening set`);
  });
});

// ── CG22 and CG23: the new tables' designed states and their views in the address (story 4) ─────────────────────

test('CG22: while each new table reads, its card\'s status region takes the caption X85 a render after it stands, over still skeleton rows, and the Relationships table shows no type buttons; a failed read shows X43 with Try again, which repeats that read alone while the head and the tabs stay', async () => {
  const w = W();
  for (const [tab, kind, fills, count] of [['properties', 'properties', w.propertiesOf, 1], ['core', 'core', w.coreNodesOf, 8], ['relationships', 'relationships', w.relationshipsOf, 8]]) {
    const at = conceptPath(key('dog'), tab);
    const held = hold();
    await onTab({ at, answers: { [kind]: held } }, `CG22 (${tab})`, async (p) => {
      const caption = fill(fill(w.X85[3], { name: fills }), { concept: 'dog' });
      const shown = textAt(p.env.tree, plain(caption));
      assert(shown && show(bolds(shown)) === show(['dog']), `CG22 (${tab}): while it reads, the caption "${plain(caption)}" (X85), dog in bold (${ADR4} Decision 5)`);
      assert(heldBack(p, plain(caption)), `CG22 (${tab}): the caption arrives in its status region a render after the region (B34; ${ADR4} Decision 5); the regions read ${show(p.statuses.slice(-4))}`);
      assert(hiddenBars(p.env.tree).length >= 1 && bodyRows(p.env.tree).length === 0, `CG22 (${tab}): over still skeleton rows hidden from assistive technology, and no row`);
      if (tab === 'relationships') assert(typeButtons(p.env.tree).length === 0, 'CG22 (relationships): the type buttons wait for the read (story 4, "Designed states")');
      held.release(null);
      await calm(p);
      assert(bodyRows(p.env.tree).length === count, `CG22 (${tab}): then the ${count} row(s) show; got ${bodyRows(p.env.tree).length}`);
      if (tab === 'relationships') assert(typeButtons(p.env.tree).length === 9, `CG22 (relationships): then the 9 type buttons stand; got ${typeButtons(p.env.tree).length}`);
    });
    await onTab({ at, answers: { [kind]: [R500, null] } }, `CG22 (${tab}, failed)`, async (p) => {
      const sentence = plain(fill(fill(w.X43, { name: fills }), { concept: 'dog' }));
      const f = failure(p.env.tree, sentence);
      assert(f.alert && f.retry && show(bolds(f.alert)) === show(['dog']), `CG22 (${tab}): a failed read shows "${sentence}", dog in bold, with "${w.X33}" (X43; B34)`);
      assert(tabsNav(p.env.tree) && show(h1s(p.env.tree)) === show(['dog']), `CG22 (${tab}): the head and the tabs stay`);
      await press(p, f.retry, `"${w.X33}"`);
      assert(reads(p, kind).length === 2 && reads(p, 'page').length === 1 && bodyRows(p.env.tree).length === count && !failure(p.env.tree, sentence).alert, `CG22 (${tab}): Try again repeats the ${kind} read alone, and the rows show; ${kind} ${reads(p, kind).length}, page ${reads(p, 'page').length}, rows ${bodyRows(p.env.tree).length}`);
    });
  }
});

test('CG23: the Properties and Relationships tables write their views into their own addresses with replace, and opening each address again shows the same rows and the same types; the Core nodes table writes no view', async () => {
  const w = W();
  const ORDER = ['filter', 'choice', 'type', 'sort', 'dir', 'page'];
  const inOrder = (search) => { const ks = [...new Set(new URLSearchParams(search).keys())]; return ks.every((k, i) => ORDER.includes(k) && (i === 0 || ORDER.indexOf(ks[i - 1]) < ORDER.indexOf(k))); };
  const props = conceptPath(key('physics'), 'properties');
  let address = null;
  let shown = null;
  await onTab({ at: props }, 'CG23 (properties)', async (p) => {
    await type(p, inputLabelled(p.env.tree, w.X79[4]), 'term');
    let last = lastWrite(p);
    assert(last && last.pathname === props && new URLSearchParams(last.search).get('filter') === 'term' && last.options && last.options.replace === true, `CG23: the filter writes filter= into the Properties address with replace (B24); got ${show(p.router.writes)}`);
    await press(p, heading(p.env.tree, w.X116[1]).button, `the sort button of "${w.X116[1]}"`);
    last = lastWrite(p);
    assert(last && new URLSearchParams(last.search).get('sort') === 'type' && last.options.replace === true && inOrder(last.search), `CG23: the sort writes sort=type after filter= (test plan, "The page"); got ${show(last)}`);
    shown = bodyRows(p.env.tree).map((r) => r.name);
    address = p.router.here();
  });
  await onTab({ at: address }, 'CG23 (properties, again)', async (p) => {
    assert(show(bodyRows(p.env.tree).map((r) => r.name)) === show(shown) && hasText(p.env.tree, fill(w.X73, { m: 2, n: 16, things: thingsOf(w.X94[1]) })), `CG23: ${address} opens on the same rows in the same order; got ${show(bodyRows(p.env.tree).map((r) => r.name))}`);
  });
  const rels = conceptPath(key('kennel'), 'relationships');
  let state = null;
  await onTab({ at: rels }, 'CG23 (relationships)', async (p) => {
    await type(p, inputLabelled(p.env.tree, w.X79[5]), 'north');
    await press(p, typeButton(p.env.tree, 'HAS_ELEMENT 3'), '"HAS_ELEMENT 3"');
    const last = lastWrite(p);
    const params = last ? new URLSearchParams(last.search) : null;
    assert(last && last.pathname === rels && params.get('filter') === 'north' && params.getAll('type').length === typeList(C(p, 'kennel')).length && last.options && last.options.replace === true && inOrder(last.search), `CG23: the filter and the types stand in the Relationships address, in the order filter, type, written with replace (test plan, "viewParams"); got ${show(last)}`);
    shown = bodyRows(p.env.tree).map((r) => r.text);
    state = typeState(p.env.tree);
    assert(shown.length === 4, `CG23: "north" with HAS_ELEMENT keeps four rows; got ${show(shown)}`);
    address = p.router.here();
  });
  await onTab({ at: address }, 'CG23 (relationships, again)', async (p) => {
    assert(sameSet(bodyRows(p.env.tree).map((r) => r.text), shown) && show(typeState(p.env.tree)) === show(state), `CG23: ${address} opens on the same rows and the same types (B24); got ${show(bodyRows(p.env.tree).map((r) => r.text))}`);
  });
  const core = `${conceptPath(key('dog'), 'core')}?filter=x&sort=role&page=2`;
  await onTab({ at: core }, 'CG23 (core)', async (p) => {
    assert(p.router.writes.length === 0 && p.router.here() === core && bodyRows(p.env.tree).length === 8, `CG23: the Core nodes table holds no view, so it writes nothing into its address and shows its 8 rows whatever the address holds (${ADR4} Decision 7; test plan, CG23); writes ${show(p.router.writes)}, ${bodyRows(p.env.tree).length} row(s)`);
  });
});

test('CG24: a read fails on a later page as on its first: on word\'s Relationships, page 1 answers and page 2 answers 500, so the part reads X43 for the relationships with Try again, shows no row and no type button from page 1, and Try again shows the table while the page read stands; a 403 on page 2 goes to the gate as a 403 on page 1 does', async () => {
  const w = W();
  const at = conceptPath(WORD_KEY, 'relationships');
  // The second read carries page 1's cursor: the read failed on a later page, after page 1 was in.
  const secondPage = (p) => reads(p, 'relationships').length >= 2 && reads(p, 'relationships')[1].query.get('cursor') === 'c200';
  await onTab({ at, answers: { relationships: [null, R500, null] } }, 'CG24 (500 on page 2)', async (p) => {
    assert(secondPage(p), `CG24: page 1 answers, then page 2 is read with page 1's cursor; got ${show(reads(p, 'relationships').map((c) => c.query.get('cursor')))}`);
    const sentence = plain(fill(fill(w.X43, { name: w.relationshipsOf }), { concept: 'word' }));
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry && show(bolds(f.alert)) === show(['word']), `CG24: a 500 on page 2 shows "${sentence}", word in bold, with "${w.X33}", as a failure on page 1 does (X43; B34; ${ADR4} Decision 5)`);
    assert(bodyRows(p.env.tree).length === 0 && typeButtons(p.env.tree).length === 0, `CG24: a table shows once every page is in, so no row and no type button stands from page 1 (${ADR} Decision 6: "A table shows once every page of its read is in"); got ${bodyRows(p.env.tree).length} row(s), ${typeButtons(p.env.tree).length} type button(s)`);
    assert(tabsNav(p.env.tree) && show(h1s(p.env.tree)) === show(['word']), 'CG24: the head and the tabs stay');
    await press(p, f.retry, `"${w.X33}"`);
    assert(!failure(p.env.tree, sentence).alert && reads(p, 'page').length === 1 && bodyRows(p.env.tree).length === 25 && hasText(p.env.tree, pageLine(1, 25, 56)), `CG24: Try again repeats the relationships read alone and the table shows, "${pageLine(1, 25, 56)}" over 25 rows; page reads ${reads(p, 'page').length}, rows ${bodyRows(p.env.tree).length}`);
  });
  await onTab({ at, answers: { relationships: [null, R403, null] } }, 'CG24 (403 on page 2)', async (p) => {
    assert(secondPage(p), `CG24: page 1 answers, then page 2 is read with page 1's cursor; got ${show(reads(p, 'relationships').map((c) => c.query.get('cursor')))}`);
    assert(p.status.includes(403), `CG24: a 403 on page 2 of the relationships read goes to the gate: onReadStatus(403), as a 403 on page 1 does (${ADR4} Decision 5: "A 401 or 403 goes to the gate"); got ${show(p.status)}`);
    assert(bodyRows(p.env.tree).length === 0, `CG24: no row from page 1 stands after the refusal; got ${bodyRows(p.env.tree).length} row(s)`);
  });
});

// ── CG25 to CG28: the links into a word's page (story 5) ─────────────────────────────────────────────────────────

const ADR5 = 'ADR tapestry-explorer-read/0005';
/** A word's address, as src/lib/explorerAddress.js's nodePath builds it (ADR 0005 Decision 6; plan, "The address"). */
const nodePath = (k, from) => `/explorer/node/${k}${typeof from === 'string' && from !== '' ? `?from=${from}` : ''}`;
const linkPairs = (scope) => linksIn(scope).map((a) => [flat(vtext(a)), a.props.href]);

test('CG25: in the Elements table each element\'s name is a link to its word page seen from this concept, nodePath(element, concept), and "Directly in these sets" stays plain text', async () => {
  for (const slug of ['dog', 'custom-nip', 'nested']) {
    await withPage({ at: conceptPath(key(slug), 'elements') }, async (p) => {
      const c = C(p, slug);
      const rows = bodyRows(p.env.tree);
      assert(rows.length === c.elements.length, `CG25 (${slug}): the table shows its ${c.elements.length} element(s); got ${rows.length}`);
      const wrong = [];
      for (const r of rows) {
        const e = c.elements.find((x) => x.name === r.name);
        const want = [[e.name, nodePath(e.tapestryKey, c.key)]];
        const got = linkPairs(r.cells[0]);
        if (show(got) !== show(want)) wrong.push(`${r.name}: its name links to ${want[0][1]}; ${got.length ? `got ${show(got)}` : 'it stands as plain text'}`);
        const setWant = e.sets.slice(0, 2).map((s) => [s.name, nodePath(s.tapestryKey)]);
        if (show(linkPairs(r.cells[1])) !== show(setWant)) wrong.push(`${r.name}: its sets link ${show(setWant)}; got ${show(linkPairs(r.cells[1]))}`);
      }
      assert(wrong.length === 0, `CG25 (${slug}): ${wrong.join('; ')} (${ADR5} Decision 6: "Elements table: each element's name links to nodePath(key, concept)"; story 5, "Opening a word")`);
    });
  }
});

test('CG26: in the Core nodes table the concept header\'s name is a link to its word page with no concept to be seen from, nodePath(header); every other role\'s name stays plain text', async () => {
  for (const slug of ['dog', 'doubled', 'no-schema']) {
    await onTab({ at: conceptPath(key(slug), 'core') }, `CG26 (${slug})`, async (p) => {
      const c = C(p, slug);
      const want = coreWant(c);
      const rows = bodyRows(p.env.tree);
      assert(rows.length === want.length && want[0].node && want[0].node.role === 'conceptHeader', `CG26 (${slug}): ${want.length} rows, the concept header's first; got ${rows.length}`);
      const wrong = [];
      rows.forEach((r, i) => {
        const d = want[i];
        const exp = d.node ? [[named(d.node.name), nodePath(d.node.tapestryKey)]] : [];
        const got = linkPairs(r.node);
        if (show(got) !== show(exp)) wrong.push(`${r.text[0]} (${r.text[1]}): ${exp.length ? `the name links to ${exp[0][1]}` : 'no link'}; ${got.length ? `got ${show(got)}` : 'it stands as plain text'}`);
      });
      assert(wrong.length === 0, `CG26 (${slug}): ${wrong.join('; ')} (${ADR5} Decision 6: "Core nodes table: the concept header's row links its name to nodePath(header)")`);
    });
  }
});

test('CG27: in the Relationships table an end the read marks element: true links to nodePath(key, concept), the concept header\'s end links to nodePath(header), and every other end, every type and "Listed by" stay plain text', async () => {
  for (const [slug, has] of [['dog', 'HAS_ELEMENT 1'], ['kennel', 'HAS_ELEMENT 3']]) {
    await onTab({ at: conceptPath(key(slug), 'relationships') }, `CG27 (${slug})`, async (p) => {
      const c = C(p, slug);
      const ends = c.relationships.flatMap((r) => [r.from, r.to]);
      assert(ends.some((x) => x.element === true) && ends.some((x) => x.tapestryKey === c.key) && ends.every((x) => typeof x.element === 'boolean'), `CG27 (${slug}): the fake gives each end element, true on an element's (plan, RL21)`);
      const he = typeButton(p.env.tree, has);
      if (he && String(he.props['aria-pressed']) !== 'true') await press(p, he, `"${has}"`);
      const rows = bodyRows(p.env.tree);
      assert(rows.length === c.relationships.length, `CG27 (${slug}): every relationship shows once HAS_ELEMENT is on; ${rows.length} of ${c.relationships.length}`);
      const endLink = (end) => (end.element ? [[named(end.name), nodePath(end.tapestryKey, c.key)]] : end.tapestryKey ? [[named(end.name), nodePath(end.tapestryKey)]] : []);
      const wrong = [];
      for (const r of rows) {
        const rel = c.relationships.find((x) => show(relWords(x)) === show(r.text));
        if (!rel) { wrong.push(`no relationship of the fake reads ${show(r.text)}`); continue; }
        for (const [i, end, side] of [[0, rel.from, 'From'], [2, rel.to, 'To']]) {
          const exp = endLink(end);
          const got = linkPairs(r.cells[i]);
          if (show(got) !== show(exp)) wrong.push(`${r.text.slice(0, 3).join(' ')}: "${side}" ${exp.length ? `links to ${exp[0][1]}` : 'stays plain text'}; ${got.length ? `got ${show(got)}` : 'it stands as plain text'}`);
        }
        const typeLinks = linkPairs(r.cells[1]);
        const expType = [[rel.type, `/explorer/relationship/${rel.type}/${rel.from.tapestryKey}/${rel.to.tapestryKey}`]];
        if (show(typeLinks) !== show(expType)) wrong.push(`${r.text.slice(0, 3).join(' ')}: type links to ${expType[0][1]}; got ${show(typeLinks)}`);
        if (linksIn(r.cells[3]).length) wrong.push(`${r.text.slice(0, 3).join(' ')}: "Listed by" stays plain text`);
      }
      assert(wrong.length === 0, `CG27 (${slug}): ${wrong.slice(0, 3).join('; ')}${wrong.length > 3 ? `; and ${wrong.length - 3} more` : ''} (${ADR5} Decision 6: "an end links to nodePath(key, concept) when it is an element of this concept, and to nodePath(header) when it is the concept header. Any other end stays plain text")`);
    });
  }
});

test('CG28: "Overview" ends with X99, "Open the concept header as a word", a quiet link to the concept header\'s word page with no concept to be seen from, nodePath(header), outside the cards and after every one (B6)', async () => {
  const x99 = words('X99')[0];
  for (const slug of ['dog', 'word', 'image']) {
    await withPage({ at: conceptPath(key(slug)) }, async (p) => {
      const tree = p.env.tree;
      const a = linkNamed(tree, x99);
      assert(a && a.props.href === nodePath(key(slug)), `CG28 (${slug}): "${x99}" (X99) is a link to ${nodePath(key(slug))} (${ADR5} Decision 6: "Overview: X99 stands last, as a quiet link to nodePath(header)"); got ${a ? show(a.props.href) : 'no such link'}`);
      const at = orderOf(tree);
      const cards = cardsIn(tree);
      const facts = all(tree, (x) => !!x && typeof x === 'object' && hasClass(x, 'explorer-split-facts'))[0];
      const rest = cards.filter((c) => !contains(facts, c));
      assert(cards.length >= 3 && rest.length === 1 && !cards.some((c) => contains(c, a)) && at.get(rest[0]) < at.get(a) && at.get(a) < at.get(facts), `CG28 (${slug}): X99 stands after "Tapestries that list this concept", outside it and before the facts (ADR tapestry-explorer-finish/0010 Decision 5)`);
      const links = linksIn(tree);
      const main = links.filter((l) => !contains(facts, l));
      assert(main[main.length - 1] === a, `CG28 (${slug}): X99 is the last link before the facts; the last reads ${show(flat(vtext(main[main.length - 1])))}`);
    });
  }
});

// ── CG29: the marks with the fake's default answer (story 7) ─────────────────────────────────────────────────────

test('CG29: with the fake\'s default check-elements answer, a concept with no JSON Schema, the Elements table sends one check-elements request for every element, then shows X110 in the caption\'s place, two headings, no choice row and no strip', async () => {
  const w = W();
  const x110 = words('X110')[0];
  await withPage({ at: conceptPath(key('custom-nip'), 'elements') }, async (p) => {
    const c = C(p, 'custom-nip');
    const rows = bodyRows(p.env.tree);
    assert(rows.length === 11, `CG29: the table shows custom nip's 11 rows (story 3); got ${rows.length}`);
    const rs = reads(p, 'marks');
    const keys = c.elements.slice().sort((a, b) => byWords(a.name, b.name)).map((e) => e.tapestryKey);
    const q = rs.length ? rs[0].query : null;
    const named = q ? [...new Set([...q.keys()])].sort() : [];
    assert(rs.length === 1 && show(named) === show(['concept', 'nodes', 'pov']) && q.get('concept') === key('custom-nip') && q.get('pov') === 'everyone' && show([...q.getAll('nodes')].sort()) === show([...keys].sort()), `CG29: the page sends one check-elements request, for the concept and its 11 elements, with pov=everyone (${ADR7} Decision 3; story 7's plan, "The earlier stories' suites"); got ${rs.length} request(s)${q ? `, ${show([...q.entries()].slice(0, 3))}…` : ''}`);
    const want = fill(x110, { concept: 'custom nip' });
    const at = visibleAll(p.env.tree, (x) => flat(vtext(x)) === plain(want));
    assert(at.length && show(bolds(at[at.length - 1])) === show(['custom nip']), `CG29: "${plain(want)}" (X110), custom nip in bold, stands over the table (${ADR7} Decision 4, "The caption"; B33)`);
    const terms = headings(p.env.tree).map((x) => x.term);
    assert(show(terms) === show(w.X102.slice(0, 2)), `CG29: two headings, ${show(w.X102.slice(0, 2))}, and no marks column (${ADR7} Decision 4); got ${show(terms)}`);
    const choices = buttonsIn(p.env.tree).filter((b) => b.props['aria-pressed'] !== undefined);
    const strips = visibleAll(p.env.tree, (x) => x.props.role === 'alert');
    assert(choices.length === 0 && strips.length === 0, `CG29: no choice row and no strip (criterion 6 of story 7); ${choices.length} choice(s), ${strips.length} alert(s)`);
  });
});

test('CG20b [node-reduction-verdict #2, AC10]: on a concept\'s Relationships tab a value node\'s end shows its value as its name, in plain text; its relationship opens nothing: no link and no "Preview"; the other end, and every other row, link as before', async () => {
  const w = W();
  const end = (k, name, element) => ({ tapestryKey: k, name, address: name === null ? null : `39999:${AUTHOR}:${k}`, author: name === null ? null : AUTHOR, own: true, element });
  const superset = end(key('dog-superset'), sup('dogs'), false);
  const row = (to) => ({ type: 'HAS_ELEMENT', from: superset, to, listedBy: [], classThread: true });
  const relationships = [row(end('Holland Lop', null, true)), row(end(key('rover'), 'Rover', true))];
  await onTab({ at: `${conceptPath(key('dog'), 'relationships')}?type=HAS_ELEMENT`, answers: { relationships: { __status: 200, body: { success: true, data: { concept: key('dog'), pov: POV, kept: 2, leftOut: 0, relationships, cursor: null } } } } }, 'CG20b', async (p) => {
    const read = bodyRows(p.env.tree).map((r) => [r.text[2], r.cells.slice(0, 3).map((c) => linksIn(c).length), visibleAll(r.node, (x) => isButton(x) && flat(vtext(x)) === 'Preview').length]);
    const want = [['Holland Lop', [1, 0, 0], 0], ['Rover', [1, 1, 1], 1]];
    assert(show(read.sort((a, b) => byCodePoint(a[0], b[0]))) === show(want), `CG20b (ADR node-reduction-verdict/0002 Decision 8): [To, links in From, type and To, Previews] of each row; want ${show(want)}, got ${show(read)}`);
  });
});


async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #3 to #5: one concept's page, rendered in Node${NL}`);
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
