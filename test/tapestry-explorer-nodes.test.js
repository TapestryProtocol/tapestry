'use strict';
/**
 * tapestry-explorer-nodes #1: the Nodes table, rendered in Node from the outside. The tab "Nodes" and the whole graph's
 * tabs on both pages, the head, the card with CP2, the twelve label buttons with their counts, the four columns and
 * their cells, the view in the address, the read by offset each view asks for, the filter's pause, the total line with
 * its tail, "Go to page", and every designed state of a table that reads its rows a page at a time.
 *
 * Story: engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md
 * ADR:   engineering-team/decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md
 * Plan:  engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.test-plan.md (NP1 to NP23; NP24 and NP25 from
 *        review round 1)
 *
 * Stack-free. The suite loads ui/src/pages/explorer/explorerRoutes.jsx through test/helpers/jsxRender.js and mounts its
 * routes under one route '/explorer', as App.jsx does, with a stand-in for ExplorerPage that renders
 * <Outlet context={{ onReadStatus }} /> and records each status handed to it (story 3's pattern,
 * test/tapestry-explorer-concept.test.js). It stands in for:
 *   - react-router-dom: story 3's stand-in router, copied here. Route objects matched by React Router's ranking, Outlet
 *     with its context, useOutletContext, useParams, useLocation with a key for each navigation, useSearchParams whose
 *     setter records each write with its options, useNavigate, Navigate (in an effect, with replace), Link and NavLink
 *     as an `a` whose press navigates (NavLink sets aria-current="page" when active, `end` honored), and Back;
 *   - the design system's Button and Card (ds/), as story 2's table suite stubs them;
 *   - fetch, which answers graph list-nodes and graph list-labels with hand-made answers in the shapes the plan fixes
 *     ("Names this plan fixes"), independent of any server seed, and answers graph list-concepts with no concept (the
 *     Concepts page is opened only for its tabs). Every request is recorded with its query and the time it was sent.
 *     A test can hold, fail or refuse any read.
 * The fake's figures are the owner's instance's check figures: the twelve labels of the words file's section 6.1 with
 * their counts (read at run time), 29,320 nodes over 1,173 pages, and 25,431 for NostrEventTag with GraphChange. A
 * filter's matches are hand-set: "rover" matches 40 rows, "spot" 3, and any text neither holds matches none. With no
 * label, no filter and the opening order, the first rows are hand-made (HAND): words with their concepts, nodes outside
 * every concept with and without a name, two tag nodes, a change entry, two person nodes and a placeholder, each kind's
 * case of the plan. Every other row is a filler outside every concept, named by its place and the view that asked for it.
 * The fake clamps an offset past the end as ADR Decision 1 does.
 *
 * Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read at run time: K1, CP1,
 * CP2, L4, L17, L20, AN2, AN3, B34, X33, X35, X43, X70 to X80, X82, X84, X85 and X168 to X172, and the twelve stored
 * labels with their plain meanings (B27, section 6.1). FILTER_PAUSE comes from src/lib/explorerNodes.js once it exists
 * (300 until then). A word's link is built as A11.4's nodePath(key) builds it, with no `from`: /explorer/node/{key}.
 *
 *   NP1  the head: K1's kind line and "Whole graph", the tabs nav named "Tabs of Whole graph" (L4), "Nodes"
 *        aria-current="page" and "Concepts" not; CP2 over the table; a tab press adds a history entry
 *   NP2  the Concepts page draws the same tabs, "Concepts" aria-current="page", links to both addresses; /explorer
 *        still opens "Concepts"
 *   NP3  the route table holds `nodes`; an address with filter, labels, sort, dir and page opens that view, and the first
 *        request asks for it; an unknown label, sort or page opens as the table opens
 *   NP4  the four headings (X168); Name and Labels have sort buttons with aria-sort, Kind and Concepts neither
 *   NP5  a press on Labels asks for sort=labels, a second for dir=desc, each written with replace
 *   NP6  X169's words in "Kind"; "Concepts" with X82 and the concept word left out, "word" alone, empty otherwise
 *   NP7  names: a word's name links to /explorer/node/{key}; other names plain; X84 as a caption, and alone
 *   NP8  "Labels": one square tag in mono a label, TapestryNode left out, in the answer's order
 *   NP9  the twelve label buttons (X170, B27) with list-labels' counts; bars and disabled while it reads; a missing
 *        label counts 0; no counts when it fails; aria-pressed
 *   NP10 a label press asks for that label at page 1 and writes the address; two labels; a press turns it off
 *   NP11 the filter box (X79); typing writes the address at once; the read waits FILTER_PAUSE after the last keystroke
 *   NP12 the total line: X72; X171 with two labels; the filtered forms with the tail; three labels
 *   NP13 while a later read runs: the rows stay, X77, "Previous" and "Next" aria-disabled
 *   NP14 "Go to page" at 1,173 pages: page 600 asks for offset 14,975; "Next" asks for the next offset
 *   NP15 an answer whose offset names another page writes that page into the address with replace
 *   NP16 the first read: the skeleton under X85's nodes form
 *   NP17 a failed first read: X43 with "the nodes of this graph"; "Try again" repeats it
 *   NP18 a failed later read: the rows stay under the strip X35; its "Try again" repeats that read
 *   NP19 total 0 with no label pressed: L17 with "this graph", no total line, no label buttons
 *   NP20 a filter that matches nothing: X80 with "node", "Clear the filter" clears it
 *   NP21 one answer at a time: an older answer that comes last never shows
 *   NP22 a 401 or a 403 from either read goes to the gate
 *   NP23 a pressed label whose count is 0 is dropped once the counts are in, and the address is written with replace
 *   NP24 a failed read of a new filter keeps the total line of the answer on screen (review round 1, Non-blocking 1)
 *   NP25 over "nothing matched", a read on its way shows X77, not X80 for unread text nor nothing (Non-blocking 2)
 *        (round 2 added the read in flight and the filter typed back to the answer on screen's)
 *
 * ADR Amendment 3 (2026-12-12, after staging; PRD D60): the fake server's answers carry bound, held and listed, and
 * list-labels' carry bound and stored, each as a graph within the bound answers. NP26 to NP30 serve a large graph with
 * staging's stored counts (largeNodes, largeLabels):
 *   NP26 no label pressed: CP2, the buttons, X246, then X244 in the table's place, with no table, filter box or pager
 *   NP27 a button above 50,000 is disabled unless pressed; pressed by the address, X245; released, X244
 *   NP28 a press on a label within the bound lists it, with its total line, filter box and pager; X246 stays
 *   NP29 a read from X244 shows the skeleton under X85; a failure there shows X43's panel, and "Try again" repeats it
 *   NP30 two labels that hold more than 50,000 together give X245 with their sum
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. NP1 and NP3 to NP23 fail first on what the Nodes page needs and
 * does not have: ui/src/pages/explorer/NodesPage.jsx, NodesTable.jsx and GraphTabs.jsx, and src/lib/explorerNodes.js
 * (ADR Decision 7; Implementation notes). Once those exist, each fails on the route `nodes` until explorerRoutes.jsx
 * holds it: today /explorer/nodes opens the Concepts table with replace. NP2 fails on GraphTabs.jsx, which does not
 * exist, and then on the Concepts page's missing tab row. No test is a guard that passes now.
 *
 * Review round 1 (2026-12-12) added NP24 and NP25. Against the round 1 code, NP24 fails on its total lines and NP25 on
 * its X80 and its foot; ADR Amendment 2 gives the rule each checks.
 *
 * tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001, Decision 4) gives the table a fifth column,
 * "Checked against its validation nodes" (VN1, read from that story's *(new words)* marks at run time), and has the page
 * ask graph check-nodes for the marks of the words on screen, and graph list-words once "Check every word" is pressed.
 * So NP4 reads X168's four, then VN1, the fifth with no sort button before every word is checked; and the fake answers
 * two more reads: 'checks' (GET /api/tapestry/graph/check-nodes; by default every asked key is a word whose one check,
 * against the concept word, passes) and 'words' (GET /api/tapestry/graph/list-words; by default HAND's words, by key,
 * in one page). Those marks and that button are tested by test/tapestry-explorer-validation.test.js.
 *
 * EXPECTED NOW (tapestry-explorer-validation #1, pre-implementation): NP4 FAILS at its headings, which read X168's four
 * and no fifth, until the fifth column exists; every other NP test passes.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords, orderWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const NODES_LIB = path.join(ROOT, 'src/lib/explorerNodes.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const STORY_MD = path.join(ROOT, 'engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md');
const PIECES = [
  ['ui/src/pages/explorer/NodesPage.jsx', path.join(EXPLORER, 'NodesPage.jsx')],
  ['ui/src/pages/explorer/NodesTable.jsx', path.join(EXPLORER, 'NodesTable.jsx')],
  ['ui/src/pages/explorer/GraphTabs.jsx', path.join(EXPLORER, 'GraphTabs.jsx')],
  ['src/lib/explorerNodes.js', NODES_LIB],
];
const ADR = 'ADR tapestry-explorer-nodes/0001';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const PERSON = 'ab'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const NODES = '/explorer/nodes';
const PICTURE = '/explorer/picture';
const HEALTH_AUDIT = '/explorer/health-audit';
/** A word's page, as A11.4's nodePath(key) builds it with no concept to be seen from (ADR Decision 7, Q1). */
const nodePath = (k) => `/explorer/node/${k}`;
const PAGE = 25;
/** The most nodes one read works through (ADR Amendment 3). */
const BOUND = 50000;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
/** Section 6.1: the twelve stored labels, each with its plain meaning (B27) and its count on the owner's instance. */
let labelsCache = null;
function labelTable() {
  if (labelsCache) return labelsCache;
  const lines = fs.readFileSync(WORDS_MD, 'utf8').split(NL);
  const start = lines.findIndex((l) => /^### 6\.1\b/.test(l));
  assert(start >= 0, 'the words file has a section "### 6.1" that lists the twelve stored labels');
  const out = [];
  let inTable = false;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('#')) break;
    if (!l.startsWith('|')) { if (inTable) break; continue; }
    inTable = true;
    const cells = l.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Stored label' || /^-+$/.test(cells[0])) continue;
    out.push({ label: cells[0], meaning: cells[1], count: Number(String(cells[2]).replace(/,/g, '')) });
  }
  assert(out.length === 12 && out.every((x) => x.label && x.meaning && Number.isInteger(x.count)), `section 6.1 lists twelve labels, each with its meaning and count; got ${show(out)}`);
  labelsCache = out;
  return out;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const x85 = words('X85');
  wCache = {
    K1kind: words('K1', 'Kind line')[0].replace(/\*\*/g, ''), K1title: words('K1', 'Title')[0],
    CP1: words('CP1', 'Caption')[0], CP2: words('CP2', 'Caption')[0],
    L4: words('L4', 'Accessible name')[0], L17: words('L17'), L20: words('L20'),
    AN2: words('AN2', 'Accessible name'), AN3: words('AN3', 'Accessible name'), clear: words('B34', 'Words')[0],
    X33: words('X33')[0], X35: words('X35')[0], X43: words('X43')[0], X70: words('X70'), X71: words('X71'),
    X72: words('X72')[0], X73: words('X73')[0], X74: words('X74')[0], X75: words('X75')[0], X76: words('X76')[0],
    X77: words('X77')[0], X78: words('X78'), X79: words('X79'), X80: words('X80')[0], X82: words('X82')[0],
    X84: words('X84')[0], X85: x85,
    X244: words('X244'), X245: words('X245'), X246: words('X246')[0],
    X168: words('X168'), X169: words('X169'), X170: words('X170')[0], X171: words('X171')[0], X172: words('X172'),
    // FILLS, as the plan fixes them ("Names this plan fixes", explorerWords.js): X43's {name} reads as X85's nodes form
    // does; L17's {graph} is FILLS.graph; X80's {thing} and X73's {things} are the node nouns.
    theNodes: x85[1].slice('Reading '.length, -1),
    graph: 'this graph',
    nodeThing: 'node',
    nodeThings: 'nodes',
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
/** tapestry-explorer-validation #1's three strings marked *(new words)*, in order: the marks column's heading (VN1), the
 *  button (VN2), the strip line (VN3). Read lazily, so a story that holds other than three names itself in NP4. */
let storyCache = null;
function storyWords() {
  if (storyCache) return storyCache;
  const md = fs.readFileSync(STORY_MD, 'utf8');
  const got = [...md.matchAll(/"([^"]+)"\s*\*\(new words/g)].map((m) => m[1]);
  assert(got.length === 3, `tapestry-explorer-validation #1 marks three strings *(new words)*: the marks column's heading, the button and the strip line; it marks ${got.length}: ${JSON.stringify(got)}`);
  storyCache = { VN1: got[0], VN2: got[1], VN3: got[2] };
  return storyCache;
}
const n = (x) => x.toLocaleString('en-US');
const pad = (i, w = 2) => String(i).padStart(w, '0');
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byLower = (a, b) => byCodePoint(a.toLowerCase(), b.toLowerCase()) || byCodePoint(a, b);

/** X169's words for a kind, in the order the ADR fixes: word, tag-node, change-entry, person-node, placeholder, outside. */
// X169's last two, atom and tapestry-value, are story node-reduction-verdict #2's (NP31).
const KINDS = ['word', 'tag-node', 'change-entry', 'person-node', 'placeholder', 'outside'];
const kindWords = (kind) => W().X169[KINDS.indexOf(kind)];
/** The Labels cell's tags: every label but TapestryNode, as answered. */
const tagsOf = (labels) => labels.filter((l) => l !== 'TapestryNode');
/** X82's words for a list of names: two, then "and {n} more". */
const moreWords = (names) => (names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} ${fill(W().X82, { n: n(names.length - 2) })}`);
/** The total line's tail with labels pressed, cut from X171's own text after "{n}" (ADR Decision 7). */
function tailOf(labels) {
  const x = W().X171;
  const after = x.slice(x.indexOf('{n}') + 3);
  const [lead, or, end] = after.split('{label}');
  if (!labels.length) return '';
  if (labels.length === 1) return `${lead}${labels[0]}${end}`;
  return `${lead}${labels.slice(0, -1).join(', ')}${or}${labels[labels.length - 1]}${end}`;
}
const tailLead = () => { const x = W().X171; return x.slice(x.indexOf('{n}') + 3).split('{label}')[0]; };
const pageLine = (a, b, total) => fill(W().X72, { a: n(a), b: n(b), n: n(total) });
const matchLine = (a, b, m, total) => fill(W().X74, { a: n(a), b: n(b), m: n(m), n: n(total) });
const fewLine = (m, total) => fill(W().X73, { m: n(m), n: n(total), things: W().nodeThings });
const readingLine = (a, b) => fill(W().X77, { a: n(a), b: n(b) });
/** Every form a total line can take on this table, as patterns (L20's node forms, X72 to X75, X77, X171). */
function totalForms() {
  const w = W();
  const esc = (t) => t.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  return [w.L20[2], w.L20[3], w.X72, w.X73, w.X74, w.X75, w.X77].map((t) => new RegExp(`^${esc(t).replace(/\{things\}/g, w.nodeThings).replace(/\{[a-z]+\}/g, '[0-9][0-9,]*')}`));
}

/** FILTER_PAUSE from src/lib/explorerNodes.js (the plan: 300), held to 2 s so the suite stays short. */
function filterPause() {
  try {
    delete require.cache[require.resolve(NODES_LIB)];
    const v = require(NODES_LIB).FILTER_PAUSE;
    return typeof v === 'number' && v > 0 ? Math.min(v, 2000) : 300;
  } catch { return 300; }
}

// ── the fake's answers ───────────────────────────────────────────────────────────────────────────────────────────

const key = (slug) => `tk-${slug}`;
const WORD_KEY = key('word');
const ref = (slug, name) => ({ tapestryKey: key(slug), name });
const DOG = ref('dog', 'dog');
const MAMMAL = ref('mammal', 'mammal');
const ANIMAL = ref('animal', 'animal');
const PET = ref('pet', 'pet');
const WORD = ref('word', 'word');
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };

/** A row of graph list-nodes: R.NODE, then labels, kind, workedOutName, concepts and description (plan, "A row"). */
function nodeRow(slug, o) {
  const evented = ['word', 'outside', 'placeholder'].includes(o.kind);
  return {
    address: evented ? `${o.header ? 39998 : 39999}:${AUTHOR}:${slug}` : null,
    author: evented ? AUTHOR : null,
    name: o.name === undefined ? null : o.name,
    own: false,
    tapestryKey: key(slug),
    labels: o.labels.slice().sort(byLower),
    kind: o.kind,
    workedOutName: o.worked === undefined ? null : o.worked,
    concepts: o.concepts || [],
    description: o.description === undefined ? null : o.description,
  };
}
const ITEM = ['ListItem', 'NostrEvent', 'TapestryNode'];
/** The first rows of the opening view: each kind and each case of names, concepts and labels the plan names. */
const HAND = [
  // B11's order, most specific first, the concept word last: the cell leaves word out and reads "dog, mammal and 2 more".
  nodeRow('rover', { name: 'Rover', kind: 'word', labels: ITEM, concepts: [DOG, MAMMAL, ANIMAL, PET, WORD], description: 'A good dog who lives on the farm.' }),
  nodeRow('spot', { name: 'Spot', kind: 'word', labels: ITEM, concepts: [DOG, PET, WORD] }),
  // A word that only the concept word reaches: its cell reads "word".
  nodeRow('lonely', { name: 'lonely word', kind: 'word', labels: ITEM, concepts: [WORD] }),
  nodeRow('kennel-club', { name: 'kennel club', kind: 'outside', header: true, labels: ['ConceptHeader', 'ListHeader', 'NostrEvent', 'TapestryNode'], description: 'A club of kennels, by another author.' }),
  // A label outside section 6.1's twelve: no button, and still a tag in the Labels cell (plan, Edge cases).
  nodeRow('trust-score', { name: 'trust score', kind: 'outside', labels: ['ListItem', 'ScoreCard', 'TapestryNode'] }),
  nodeRow('nameless', { kind: 'outside', labels: ITEM }),
  nodeRow('rover-json', { kind: 'tag-node', worked: 'json tag node of Rover', labels: ['NostrEventTag', 'TapestryNode'] }),
  nodeRow('rover-name', { kind: 'tag-node', worked: 'name tag node of Rover', labels: ['NostrEventTag', 'TapestryNode'] }),
  nodeRow('change-1', { kind: 'change-entry', worked: 'graph update-node · 8 Dec 2026, 20:14 UTC', labels: ['GraphChange', 'TapestryNode'] }),
  nodeRow('person-1', { kind: 'person-node', worked: `person ${PERSON.slice(0, 8)}…`, labels: ['NostrUser', 'TapestryNode'] }),
  nodeRow('person-2', { kind: 'person-node', labels: ['NostrUser', 'TapestryNode'] }),
  nodeRow('placeholder-1', { kind: 'placeholder', worked: 'placeholder for rabbit breed', labels: ['NostrEvent', 'TapestryNode'] }),
];
/** Hand-set matches of a filter: a row matches when its text holds the filter, ignoring case. */
const FILTER_MATCHES = { rover: 40, spot: 3 };

function counts() { return Object.fromEntries(labelTable().map((x) => [x.label, x.count])); }
const ALL = () => counts().TapestryNode;
/** total: every row with no label; the rows that carry any asked label, two that share no row a plain sum. */
function totalOf(labels) {
  const c = counts();
  if (!labels.length || labels.includes('TapestryNode')) return ALL();
  return Math.min(ALL(), labels.reduce((s, l) => s + (c[l] || 0), 0));
}
function matchesOf(filter) {
  const f = filter.toLowerCase();
  return Object.entries(FILTER_MATCHES).filter(([k]) => k.includes(f)).reduce((s, [, v]) => s + v, 0);
}
/** A filler row: outside every concept, named by its place and by the view that asked for it. */
function filler(i, q) {
  const labels = q.getAll('labels');
  const variant = [q.get('filter') ? `matching ${q.get('filter')}` : '', labels.length ? `with ${labels.join(' or ')}` : '', q.get('sort') && q.get('sort') !== 'name' ? `by ${q.get('sort')}` : '', q.get('dir') === 'desc' ? 'desc' : ''].filter(Boolean).join(' ');
  const slug = `n-${i + 1}-${variant.replace(/[^A-Za-z0-9]+/g, '-')}`;
  const first = labels.find((l) => l !== 'TapestryNode');
  return nodeRow(slug, { name: `node ${pad(i + 1, 5)}${variant ? ` ${variant}` : ''}`, kind: 'outside', labels: first ? [first, 'TapestryNode'] : ITEM });
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

/** graph list-nodes as ADR Decision 1 answers it: { pov, wordKey, total, matched, offset, nodes }, the offset past the
 *  end clamped to the last page. */
function nodesAnswer(q) {
  const labels = q.getAll('labels');
  const filter = q.get('filter') || '';
  const limit = Number(q.get('limit') || 50);
  let offset = Number(q.get('offset') || 0);
  const total = totalOf(labels);
  const matched = filter ? Math.min(matchesOf(filter), total) : total;
  if (matched === 0) offset = 0;
  else if (offset >= matched) offset = limit * Math.floor((matched - 1) / limit);
  const opening = !filter && !labels.length && (q.get('sort') || 'name') === 'name' && (q.get('dir') || 'asc') === 'asc';
  const nodes = [];
  for (let i = offset; i < Math.min(offset + limit, matched); i++) nodes.push(opening && i < HAND.length ? HAND[i] : filler(i, q));
  return ok({ pov: POV, wordKey: WORD_KEY, total, matched, offset, nodes, bound: BOUND, held: ALL(), listed: true });
}
/** graph list-labels as ADR Decision 6 answers it: each stored label with its count, A to Z without case. `without`
 *  leaves labels out of the answer. One label outside the twelve stands among them. */
function labelsAnswer(without = []) {
  const list = [...labelTable().map((x) => ({ label: x.label, count: x.count })), { label: 'ScoreCard', count: 2 }]
    .filter((x) => !without.includes(x.label))
    .sort((a, b) => byLower(a.label, b.label));
  return ok({ pov: POV, labels: list, bound: BOUND, stored: false });
}
const emptyNodes = () => ok({ pov: POV, wordKey: WORD_KEY, total: 0, matched: 0, offset: 0, nodes: [], bound: BOUND, held: 0, listed: true });

/** One check in check-node's CHECK shape (src/operations/catalog/graph/_check.js): the node against the JSON Schema
 *  node of the concept word, passing. */
const WORD_CHECK = {
  schema: { tapestryKey: key('word-jsonSchema'), name: 'JSON schema for the concept of words' },
  concept: { tapestryKey: WORD_KEY, name: 'word', key: 'word' },
  outcome: 'passes', cause: null, problem: null, findings: [], olderWordSchema: false,
};
/** graph check-nodes (ADR tapestry-explorer-validation/0001 Decision 2): one entry for each distinct asked key, in the
 *  order first asked; by default every asked key is a word, HAND's row where it has one, whose one check passes. */
function checksAnswer(q) {
  const entries = [...new Set(q.getAll('nodes'))].map((k) => {
    const row = HAND.find((x) => x.tapestryKey === k) || nodeRow(k.replace(/^tk-/, ''), { name: k, kind: 'word', labels: ITEM, concepts: [WORD] });
    return { node: k, word: true, row, built: true, builtAt: '2026-12-10T08:00:00.000Z', json: 'held', checks: [JSON.parse(JSON.stringify(WORD_CHECK))] };
  });
  return ok({ pov: POV, entries });
}
/** graph list-words (ADR tapestry-explorer-validation/0001 Decision 1): by default HAND's words, by key, in one page. */
function wordsAnswer() {
  const list = HAND.filter((x) => x.kind === 'word').map((x) => x.tapestryKey).sort();
  return ok({ pov: POV, total: list.length, words: list.map((k) => ({ tapestryKey: k })), cursor: null });
}

function kindOf(op) {
  return { 'list-nodes': 'nodes', 'list-labels': 'labels', 'list-concepts': 'concepts', 'check-nodes': 'checks', 'list-words': 'words' }[op] || null;
}
function defaultAnswer(call) {
  if (call.kind === 'nodes') return nodesAnswer(call.query);
  if (call.kind === 'labels') return labelsAnswer();
  if (call.kind === 'checks') return checksAnswer(call.query);
  if (call.kind === 'words') return wordsAnswer();
  // The Concepts page is opened for its tabs: its table reads no concept, and shows L16.
  if (call.kind === 'concepts') return ok({ pov: POV, kept: 0, leftOut: 0, counted: false, concepts: [], cursor: null });
  return R500;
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

function makeFetch(answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    // What /explorer asks first: whether a first install is to be done. This instance's is not.
    if (u.pathname === '/api/tapestry/lifecycle/setup-status') return { ok: true, status: 200, json: async () => ({ success: true, data: { on: false } }) };
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && kindOf(op);
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length, at: Date.now() };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(call);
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
 * Mount the Explorer's routes at o.at. o.answers replaces a read's answers by kind ('nodes', 'labels', 'concepts'): an
 * answer, a queue, a function of the call, hold(), or null for the fake's.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist, so there are no routes to open');
  const p = { status: [], router: makeRouter(o.at || NODES), handlerErrors: [] };
  p.f = makeFetch(o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(tree); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), `explorerRoutes.jsx exports the Explorer's child routes, an array of route objects; got ${show(mod && Object.keys(mod))}`);
    p.routes = routes;
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const onReadStatus = (s) => { p.status.push(s); };
    const context = { onReadStatus };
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

/** The pieces the Nodes page needs, which do not exist yet (ADR Decision 7; Implementation notes). */
function missingPieces() {
  return PIECES.filter(([, abs]) => !fs.existsSync(abs)).map(([rel]) => rel);
}
/** The page stayed on /explorer/nodes. Today the route table has no `nodes`, so the splat route sends the address to
 *  the Concepts table with replace, and the test fails here and says what is missing. */
function staysOnNodes(p, where) {
  const got = p.router.location().pathname;
  assert(got === NODES, `${where}: ${NODES} opens the Nodes page and stays there; the page went to ${got}. explorerRoutes.jsx needs the child route { path: 'nodes', element: <NodesPage /> } (${ADR} Decision 7: "Address and route")`);
}
/** Open the Nodes page at o.at (NODES by default), after checking its pieces exist and its route holds. */
async function onNodes(o, where, body) {
  const gone = missingPieces();
  assert(gone.length === 0, `${where}: the Nodes page needs ${gone.join(', ')}, which do not exist yet (${ADR} Decision 7 and Implementation notes: GraphTabs.jsx, NodesPage.jsx and NodesTable.jsx under UI; explorerNodes.js under shared logic)`);
  await withPage({ ...o, at: o.at || NODES }, async (p) => { staysOnNodes(p, where); await body(p); });
}

// ── reading the tree (story 3's readers) ─────────────────────────────────────────────────────────────────────────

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
const isNav = (x) => x.type === 'nav' || x.props.role === 'navigation';
const isTable = (x) => x.type === 'table' || x.props.role === 'table';
const outsideButtons = (x) => flat(vtext(x, isButton));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s);
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s);
const linkPairs = (scope) => linksIn(scope).map((a) => [flat(vtext(a)), a.props.href]);
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const isMono = (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono');
/** The words of each outermost element in mono: a code element, or the class mono or explorer-mono. */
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
/** Each element's place in document order. */
function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function go(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) go(c); })(tree);
  return at;
}
/** The deepest visible element whose words are exactly `words`. */
function textAt(tree, wordsWanted) {
  const hits = visibleAll(tree, (x) => flat(vtext(x)) === wordsWanted);
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
/** The alert that reads `sentence`, and its Try again. */
function failure(tree, sentence) {
  const alerts = visibleAll(tree, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33) : null };
}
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
const tabState = (nav) => linksIn(nav).map((a) => [flat(vtext(a)), a.props.href, a.props['aria-current'] || null]);
/** The label buttons: the buttons that carry aria-pressed (the Nodes table has one choice, so no choice row). */
const labelButtons = (scope) => visibleAll(scope, (x) => isButton(x) && x.props['aria-pressed'] !== undefined);
const labelButton = (scope, label) => labelButtons(scope).find((b) => monoTexts(b)[0] === label) || null;
const pressed = (b) => String(b.props['aria-pressed']) === 'true';
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
/** A label button's words: X170 filled, or cut before {count} while the counts read or when they failed. */
function buttonWords(label, meaning, count) {
  const x = W().X170;
  if (count === null) return flat(fill(x.slice(0, x.indexOf('{count}')), { label, meaning }));
  return flat(fill(x, { label, meaning, count: n(count) }));
}

/** Press as a browser does: the handler with an event a link's default can be prevented on. */
async function press(p, node, what) {
  assert(node, `${what}: not on the page`);
  assert(typeof node.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await node.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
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
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const lastRead = (p, kind) => { const r = reads(p, kind); return r[r.length - 1] || null; };
/** A request's query as [name, value] pairs, by name, each name's values in the order sent. */
const queryList = (c) => [...c.query.entries()].sort((a, b) => byCodePoint(a[0], b[0]));
/** The request requestOf(view) builds (plan, "requestOf"): pov everyone, limit 25, the page's offset, sort and dir, the
 *  filter when there is one, and one labels value for each pressed label, in the view's order. */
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
/** The rows of the hand-made opening view, by the answer's order. */
const handRows = () => HAND.concat(Array.from({ length: PAGE - HAND.length }, (_, i) => filler(HAND.length + i, new URLSearchParams('sort=name&dir=asc'))));
const shownNames = (tree) => bodyRows(tree).map((r) => r.name);
/** The visible elements that read a total line of this table. */
function totalLines(tree) {
  const forms = totalForms();
  return visibleAll(tree, (x) => forms.some((re) => re.test(flat(vtext(x))))).map((x) => flat(vtext(x)));
}

// ── NP1 to NP3: the head, the tabs and the address ───────────────────────────────────────────────────────────────

test('NP1: the head of "Nodes" reads K1\'s kind line and the title "Nodes", under the tabs nav named "Tabs of Whole graph" (L4) with "Nodes" aria-current="page" and "Concepts" not; CP2 stands under the title; a press on "Concepts" adds a history entry, and Back returns', async () => {
  const w = W();
  await onNodes({}, 'NP1', async (p) => {
    const tree = p.env.tree;
    assert(hasText(tree, w.K1kind), `NP1: the kind line reads "${w.K1kind}" (K1)`);
    assert(show(h1s(tree)) === show([w.X172[1]]), `NP1: the page's one h1 reads "${w.X172[1]}" (X172), its tab's name; got ${show(h1s(tree))}`);
    const nav = graphTabs(tree);
    assert(nav, `NP1: the tabs "${w.X172[0]}" and "${w.X172[1]}" (X172) stand in a nav element (${ADR} Decision 7: GraphTabs.jsx)`);
    const name = fill(w.L4, { name: w.K1title });
    assert(nav.props['aria-label'] === name, `NP1: the nav is named "${name}" (L4); got ${show(nav.props['aria-label'])}`);
    const want = [[w.X172[0], CONCEPTS, null], [w.X172[1], NODES, 'page'], [w.X172[2], PICTURE, null], [w.X172[3], HEALTH_AUDIT, null]];
    assert(show(tabState(nav)) === show(want), `NP1: the tabs read X172, each a link to its address, "${w.X172[1]}" aria-current="page" (${ADR} Decision 7; ADR tapestry-explorer-search-tapestries/0001 Decision 4); want ${show(want)}, got ${show(tabState(nav))}`);
    const at = orderOf(tree);
    const h1 = visibleAll(tree, (x) => x.type === 'h1')[0];
    const cp2 = textAt(tree, w.CP2);
    const table = visibleAll(tree, isTable)[0];
    assert(cp2 && table, `NP1: the card reads CP2 "${w.CP2}" and holds the table`);
    assert(at.get(nav) < at.get(h1) && at.get(h1) < at.get(cp2) && at.get(cp2) < at.get(table), 'NP1: the tabs in the bar, then the title, CP2 under it, and the table (ADR tapestry-explorer-finish/0007 Decisions 1 and 4)');
    const before = p.router.navs.length;
    await press(p, linkNamed(nav, w.X172[0]), `the tab "${w.X172[0]}"`);
    const pushed = p.router.navs.slice(before).find((x) => x.to === CONCEPTS && !x.replace);
    assert(p.router.location().pathname === CONCEPTS && pushed, `NP1: "${w.X172[0]}" opens ${CONCEPTS} and adds a history entry (B24); got ${show(p.router.navs.slice(before))}`);
    await back(p);
    assert(p.router.location().pathname === NODES && show(tabState(graphTabs(p.env.tree))) === show(want), `NP1: Back returns to ${NODES} with "${w.X172[1]}" current; at ${p.router.here()}`);
  });
});

test('NP2: at /explorer/concepts the Concepts page draws the same tabs over its title, "Concepts" aria-current="page" and "Nodes" not, linking to /explorer/concepts and /explorer/nodes; a press on "Nodes" adds a history entry; /explorer still opens "Concepts"', async () => {
  const w = W();
  assert(fs.existsSync(path.join(EXPLORER, 'GraphTabs.jsx')), `NP2: ui/src/pages/explorer/GraphTabs.jsx does not exist yet: the bar's second row draws it (${ADR} Decision 7: "The whole graph's tabs")`);
  const want = [[w.X172[0], CONCEPTS, 'page'], [w.X172[1], NODES, null], [w.X172[2], PICTURE, null], [w.X172[3], HEALTH_AUDIT, null]];
  const name = fill(w.L4, { name: w.K1title });
  await withPage({ at: CONCEPTS }, async (p) => {
    const tree = p.env.tree;
    const nav = graphTabs(tree);
    assert(nav, `NP2: the Concepts page draws the tab row "${w.X172[0]}", "${w.X172[1]}" in a nav (${ADR} Decision 7: GraphTabs.jsx); h1 ${show(h1s(tree))}`);
    assert(nav.props['aria-label'] === name && show(tabState(nav)) === show(want), `NP2: the nav is named "${name}" (L4) and its tabs read ${show(want)}; got ${show(nav.props['aria-label'])}, ${show(tabState(nav))}`);
    const at = orderOf(tree);
    const h1 = visibleAll(tree, (x) => x.type === 'h1')[0];
    const cp1 = textAt(tree, w.CP1);
    assert(h1 && cp1 && at.get(nav) < at.get(h1) && at.get(h1) < at.get(cp1), 'NP2: the tabs stand over the title, and CP1 under it');
    const before = p.router.navs.length;
    await press(p, linkNamed(nav, w.X172[1]), `the tab "${w.X172[1]}"`);
    const pushed = p.router.navs.slice(before).find((x) => x.to === NODES && !x.replace);
    assert(pushed, `NP2: "${w.X172[1]}" opens ${NODES} and adds a history entry (B24); got ${show(p.router.navs.slice(before))}`);
    staysOnNodes(p, 'NP2');
    await back(p);
    assert(p.router.location().pathname === CONCEPTS, `NP2: Back returns to ${CONCEPTS}; at ${p.router.here()}`);
  });
  await withPage({ at: '/explorer' }, async (p) => {
    const nav = graphTabs(p.env.tree);
    assert(p.router.location().pathname === CONCEPTS && nav && show(tabState(nav)) === show(want), `NP2: /explorer still opens "${w.X172[0]}" (story, "Opening the Explorer still opens Concepts"); at ${p.router.here()}, tabs ${show(nav && tabState(nav))}`);
  });
});

test('NP3: the route table holds `nodes`; an address with filter, labels, sort, dir and page opens that view, and the first request asks for it: graph list-nodes by GET with pov=everyone, limit=25, the page\'s offset, sort, dir, the filter and one labels value for each known label in section 6.1\'s order; a label, a sort or a page the Explorer cannot read opens as the table opens', async () => {
  const w = W();
  const at = `${NODES}?filter=rover&label=GraphChange&label=Bogus&label=NostrEventTag&sort=labels&dir=desc&page=2`;
  await onNodes({ at }, 'NP3', async (p) => {
    assert(p.routes.some((r) => r.path === 'nodes'), `NP3: explorerRoutes.jsx holds { path: 'nodes', element: <NodesPage /> } (${ADR} Decision 7); got paths ${show(p.routes.map((r) => r.path || (r.index ? '(index)' : null)))}`);
    const first = reads(p, 'nodes')[0];
    const want = { page: 2, sort: 'labels', dir: 'desc', filter: 'rover', labels: ['NostrEventTag', 'GraphChange'] };
    assert(sameQuery(first, want), `NP3: the first request asks for the address's view, the unknown label dropped and the labels in section 6.1's order (${ADR} Decision 7, "The read the view asks for"; plan, requestOf); want ${show(wantQuery(want))}, got ${show(first && queryList(first))}`);
    const notGet = p.f.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.url}`);
    assert(notGet.length === 0, `NP3: every request is a GET (D3); got ${show(notGet)}`);
    const tree = p.env.tree;
    const on = labelButtons(tree).filter(pressed).map((b) => monoTexts(b)[0]);
    assert(show(on) === show(['NostrEventTag', 'GraphChange']), `NP3: the buttons NostrEventTag and GraphChange stand pressed, and no other; got ${show(on)}`);
    const box = inputLabelled(tree, w.X79[1]);
    assert(box && box.props.value === 'rover', `NP3: the filter box "${w.X79[1]}" holds "rover"; got ${show(box && box.props.value)}`);
    const lh = heading(tree, w.X168[2]);
    assert(lh && lh.sort === 'descending', `NP3: "${w.X168[2]}" is the sorted column, Z to A (aria-sort descending); got ${show(lh && lh.sort)}`);
    assert(bodyRows(tree).length === 15, `NP3: page 2 of 40 matches shows rows 26 to 40; got ${bodyRows(tree).length} row(s)`);
  });
  await onNodes({ at: `${NODES}?sort=kind&dir=up&page=abc&label=Nope` }, 'NP3 (unreadable parts)', async (p) => {
    const first = reads(p, 'nodes')[0];
    assert(sameQuery(first, {}), `NP3: a sort, a dir, a page and a label the Explorer cannot read open as the table opens: by name, A to Z, page 1, no label (story, "The tab and its head"); want ${show(wantQuery({}))}, got ${show(first && queryList(first))}`);
    assert(labelButtons(p.env.tree).filter(pressed).length === 0, 'NP3: no label stands pressed');
  });
});

// ── NP4 to NP8: the columns and the cells ───────────────────────────────────────────────────────────────────────

test('NP4: the table\'s headings read X168\'s four in order, "Name", "Kind", "Labels" and "Concepts", then "Checked against its validation nodes" (VN1, tapestry-explorer-validation #1); Name and Labels carry a sort button (AN3) and aria-sort when sorted, Name sorted A to Z as it opens; Kind and Concepts carry neither, nor does the fifth before every word is checked', async () => {
  const w = W();
  await onNodes({}, 'NP4', async (p) => {
    const hs = headings(p.env.tree);
    const vn1 = storyWords().VN1;
    const want = [...w.X168, vn1];
    assert(show(hs.map((x) => x.term)) === show(want), `NP4: the headings read ${show(want)}: X168's four, then VN1 (ADR tapestry-explorer-validation/0001 Decision 4, "The column": "A fifth column, after Concepts, headed VN1"); got ${show(hs.map((x) => x.term))}`);
    const [name, kind, labels, concepts, marks] = hs;
    assert(buttonsIn(marks.node).length === 0 && marks.sort === undefined, `NP4: "${vn1}" holds its words alone before every word is checked, with no sort button and no aria-sort (ADR tapestry-explorer-validation/0001 Decision 4: "Until state is in, the column is sortable: false"); got ${buttonsIn(marks.node).length} button(s), aria-sort ${show(marks.sort)}`);
    const nameButton = name.button && nameOf(name.button);
    const nameLabel = fill(w.AN3[1], { column: w.X168[0], state: w.X78[1] });
    assert(nameButton === nameLabel && name.sort === 'ascending', `NP4: "${w.X168[0]}" carries a sort button named "${nameLabel}" (AN3) and aria-sort ascending as the table opens; got ${show(nameButton)}, aria-sort ${show(name.sort)}`);
    const labelsLabel = fill(w.AN3[0], { column: w.X168[2] });
    assert(labels.button && nameOf(labels.button) === labelsLabel && orderWords(labels.button) === null && labels.sort === undefined, `NP4: "${w.X168[2]}" carries a sort button named "${labelsLabel}", and no aria-sort while unsorted; got ${show(labels.button && nameOf(labels.button))}, aria-sort ${show(labels.sort)}`);
    for (const x of [kind, concepts]) {
      assert(buttonsIn(x.node).length === 0 && x.sort === undefined, `NP4: "${x.term}" holds its term alone, with no sort button and no aria-sort (${ADR} Decision 7: a column's sortable: false; design call 62); got ${buttonsIn(x.node).length} button(s), aria-sort ${show(x.sort)}`);
    }
  });
});

test('NP5: a press on the sort button of "Labels" asks for sort=labels, and a second press asks for dir=desc; each writes the address with replace, and the heading\'s aria-sort follows', async () => {
  const w = W();
  await onNodes({}, 'NP5', async (p) => {
    await press(p, heading(p.env.tree, w.X168[2]).button, `the sort button of "${w.X168[2]}"`);
    let last = lastRead(p, 'nodes');
    assert(sameQuery(last, { sort: 'labels' }), `NP5: the press asks for sort=labels, A to Z, page 1; got ${show(last && queryList(last))}`);
    let write = lastWrite(p);
    assert(write && writtenParams(write).get('sort') === 'labels' && !writtenParams(write).get('dir') && write.options && write.options.replace === true, `NP5: the press writes sort=labels into the address with replace (B24); got ${show(write)}`);
    assert(heading(p.env.tree, w.X168[2]).sort === 'ascending', 'NP5: "Labels" reads aria-sort ascending');
    await press(p, heading(p.env.tree, w.X168[2]).button, `the sort button of "${w.X168[2]}", again`);
    last = lastRead(p, 'nodes');
    assert(sameQuery(last, { sort: 'labels', dir: 'desc' }), `NP5: a second press asks for dir=desc; got ${show(last && queryList(last))}`);
    write = lastWrite(p);
    assert(write && writtenParams(write).get('dir') === 'desc' && write.options && write.options.replace === true, `NP5: it writes dir=desc with replace; got ${show(write)}`);
    assert(heading(p.env.tree, w.X168[2]).sort === 'descending' && heading(p.env.tree, w.X168[0]).sort === undefined, 'NP5: "Labels" reads aria-sort descending, and "Name" none');
  });
});

test('NP6: "Kind" reads X169\'s words for each of the six kinds; a word\'s "Concepts" cell names two concepts then "and {n} more" (X82), the concept word left out, and the button shows them all and then reads "Show less" (X70); a word only the concept word reaches reads "word"; every other row\'s cell is empty; each name stands as plain text', async () => {
  const w = W();
  await onNodes({}, 'NP6', async (p) => {
    const rows = bodyRows(p.env.tree);
    const want = handRows();
    assert(rows.length === PAGE, `NP6: the first page shows 25 rows; got ${rows.length}`);
    const kinds = rows.map((r) => r.text[1]);
    const wantKinds = want.map((r) => kindWords(r.kind));
    assert(show(kinds) === show(wantKinds), `NP6: "Kind" reads X169's words by the row's kind (word, tag node, change entry, person node, placeholder, outside every concept); want ${show(wantKinds)}, got ${show(kinds)}`);
    assert(KINDS.every((k) => want.some((r) => r.kind === k)), 'NP6: the fake holds each of the six kinds');
    const cellOf = (i) => rows[i].cells[3];
    const conceptWords = rows.map((_, i) => squash(vtext(cellOf(i))));
    const wantWords = want.map((r) => {
      if (r.kind !== 'word') return '';
      const names = r.concepts.filter((c) => c.tapestryKey !== WORD_KEY || r.concepts.length === 1).map((c) => c.name);
      return squash(moreWords(names));
    });
    assert(show(conceptWords) === show(wantWords), `NP6: "Concepts" reads each word's concepts other than word, two then X82, "word" alone where it is the only one, and nothing for any other row (${ADR} Decision 7, conceptsCell; Q3); want ${show(wantWords)}, got ${show(rows.map((r) => r.text[3]))}`);
    assert(rows.every((r) => linksIn(r.cells[3]).length === 0), 'NP6: each concept name stands as plain text');
    const more = fill(w.X82, { n: 2 });
    const button = buttonNamed(cellOf(0), more);
    assert(button, `NP6: Rover's cell carries "${more}" as a text button (X82)`);
    await press(p, button, `"${more}"`);
    const open = flat(vtext(bodyRows(p.env.tree)[0].cells[3], isButton));
    assert(['dog', 'mammal', 'animal', 'pet'].every((c) => open.includes(c)) && !open.split(', ').includes('word') && buttonNamed(bodyRows(p.env.tree)[0].cells[3], w.X70[1]), `NP6: a press shows every concept but word, and the button reads "${w.X70[1]}" (X70); got ${show(flat(vtext(bodyRows(p.env.tree)[0].cells[3])))}`);
  });
});

test('NP7: a word and non-word nodes (tag node, change entry, person node, placeholder) link to /explorer/node/{key} with no `from`; an outside row stands as plain text; a worked-out name carries X84 as a caption outside the link; a person node with neither shows X84; a row with a description carries the triangle (AN2)', async () => {
  const w = W();
  await onNodes({}, 'NP7', async (p) => {
    const rows = bodyRows(p.env.tree);
    const want = handRows();
    const wrong = [];
    rows.forEach((r, i) => {
      const x = want[i];
      if (!x) return;
      const shown = typeof x.name === 'string' && x.name !== '' ? x.name : x.workedOutName;
      const links = linkPairs(r.cells[0]);
      if (['word', 'tag-node', 'change-entry', 'person-node', 'placeholder', 'outside'].includes(x.kind)) {
        const wantLabel = shown || w.X84;
        if (show(links) !== show([[wantLabel, nodePath(x.tapestryKey)]])) wrong.push(`${wantLabel} (${x.kind}): the name links to ${nodePath(x.tapestryKey)}, with no from (story nodes #2/#3); got ${links.length ? show(links) : 'plain text'}`);
      } else if (links.length) wrong.push(`${shown || w.X84} (${x.kind}): unexpected link; got ${show(links)}`);
      const strs = r.nameStrings;
      let wantStrings;
      if (typeof x.name === 'string' && x.name !== '') wantStrings = [x.name];
      else if (typeof x.workedOutName === 'string') wantStrings = [x.workedOutName, w.X84];
      else wantStrings = [w.X84];
      if (show(strs) !== show(wantStrings)) wrong.push(`${x.tapestryKey} (${x.kind}): the Name cell reads ${show(wantStrings)}${wantStrings.length === 2 ? ', the worked-out name with X84 as a caption under it' : ''}; got ${show(strs)}`);
      const triangle = buttonsIn(r.cells[0]).find((b) => typeof b.props['aria-label'] === 'string' && b.props['aria-label'].startsWith(w.AN2[0].split('{name}')[0]));
      if (x.description && !(triangle && nameOf(triangle) === fill(w.AN2[0], { name: shown }))) wrong.push(`${shown}: the row has a description, so its name carries the triangle "${fill(w.AN2[0], { name: shown })}" (AN2; B4); got ${show(triangle && nameOf(triangle))}`);
      if (!x.description && triangle) wrong.push(`${shown || w.X84}: no description, so no triangle`);
    });
    assert(wrong.length === 0, `NP7: ${wrong.join('; ')}`);
    const person = rows[HAND.findIndex((x) => x.tapestryKey === key('person-2'))];
    assert(person && show(person.nameStrings) === show([w.X84]), `NP7: a person node with no name and no worked-out name shows "${w.X84}" alone; got ${show(person && person.nameStrings)}`);
  });
});

test('NP8: "Labels" holds one square tag in mono for each label but TapestryNode, in the answer\'s order, a label outside section 6.1\'s twelve among them', async () => {
  await onNodes({}, 'NP8', async (p) => {
    const rows = bodyRows(p.env.tree);
    const want = handRows();
    const wrong = [];
    rows.forEach((r, i) => {
      const got = monoTexts(r.cells[2]);
      const exp = tagsOf(want[i].labels);
      if (show(got) !== show(exp)) wrong.push(`${want[i].tapestryKey}: want the tags ${show(exp)}, each in mono (a code element, or the class mono or explorer-mono); got ${show(got)}`);
    });
    assert(wrong.length === 0, `NP8: ${wrong.slice(0, 4).join('; ')}${wrong.length > 4 ? `; and ${wrong.length - 4} more` : ''} (${ADR} Decision 7: "One square tag in mono for each label other than TapestryNode, as answered")`);
    const score = rows[HAND.findIndex((x) => x.tapestryKey === key('trust-score'))];
    assert(score && monoTexts(score.cells[2]).includes('ScoreCard'), 'NP8: a label outside the twelve stands as a tag too (plan, Edge cases)');
  });
});

// ── NP9 and NP10: the label buttons ─────────────────────────────────────────────────────────────────────────────

test('NP9: twelve label buttons stand in section 6.1\'s order above the filter box, each reading "{label} · {meaning} · {count}" (X170, B27) with its label in mono and the count list-labels answers; list-labels is read once with pov=everyone; while it reads each count is a still bar and the buttons are disabled, and the table reads meanwhile; a label the answer lacks counts 0 and is disabled; when it fails no count shows and only a pressed button can be pressed; each carries aria-pressed', async () => {
  const w = W();
  const table = labelTable();
  await onNodes({}, 'NP9', async (p) => {
    const bs = labelButtons(p.env.tree);
    const got = bs.map((b) => flat(vtext(b)));
    const want = table.map((x) => buttonWords(x.label, x.meaning, x.count));
    assert(show(got) === show(want), `NP9: the label buttons read ${show(want)} (X170; B27; section 6.1); got ${show(got)}`);
    const mono = bs.map((b) => monoTexts(b)[0] || null);
    assert(show(mono) === show(table.map((x) => x.label)), `NP9: each button's label stands in mono; got ${show(mono)}`);
    assert(bs.every((b) => ['true', 'false'].includes(String(b.props['aria-pressed'])) && !pressed(b) && !isOff(b)), 'NP9: each button carries aria-pressed="false" and can be pressed');
    const lr = reads(p, 'labels');
    assert(lr.length === 1 && show(queryList(lr[0])) === show([['pov', 'everyone']]), `NP9: graph list-labels is read once, with pov=everyone alone (${ADR} Decision 7); got ${show(lr.map(queryList))}`);
    const at = orderOf(p.env.tree);
    const box = inputLabelled(p.env.tree, w.X79[1]);
    const cp2 = textAt(p.env.tree, w.CP2);
    assert(box && cp2 && bs.every((b) => at.get(cp2) < at.get(b) && at.get(b) < at.get(box)), 'NP9: the label buttons stand under CP2 and above the filter box (story, "The tab and its head"; Decision 7)');
    await press(p, heading(p.env.tree, w.X168[2]).button, 'a sort');
    assert(reads(p, 'labels').length === 1, 'NP9: a sort reads the counts no more');
  });
  const held = hold();
  await onNodes({ answers: { labels: held } }, 'NP9 (reading)', async (p) => {
    const bs = labelButtons(p.env.tree);
    const wrong = bs.map((b, i) => {
      const x = table[i];
      const words = flat(vtext(b));
      if (!x) return 'a thirteenth button';
      if (words !== buttonWords(x.label, x.meaning, null)) return `${x.label} reads ${show(words)}, want ${show(buttonWords(x.label, x.meaning, null))} with its count a still bar`;
      if (hiddenBars(b).length < 1) return `${x.label} holds no still bar hidden from assistive technology`;
      if (!isOff(b)) return `${x.label} can be pressed while its count reads`;
      return null;
    }).filter(Boolean);
    assert(bs.length === 12 && wrong.length === 0, `NP9: while list-labels reads, twelve buttons each hold a still bar for the count and are disabled (${ADR} Decision 7); ${bs.length} button(s): ${wrong.join('; ')}`);
    assert(bodyRows(p.env.tree).length === PAGE, 'NP9: the table shows its rows while the counts still read (plan, Edge cases: a slow list-labels)');
    held.release(null);
    await calm(p);
    assert(show(labelButtons(p.env.tree).map((b) => flat(vtext(b)))) === show(table.map((x) => buttonWords(x.label, x.meaning, x.count))), 'NP9: then each count shows');
  });
  await onNodes({ answers: { labels: labelsAnswer(['JSONSchema']) } }, 'NP9 (a label the answer lacks)', async (p) => {
    const b = labelButton(p.env.tree, 'JSONSchema');
    const x = table.find((y) => y.label === 'JSONSchema');
    assert(b && flat(vtext(b)) === buttonWords(x.label, x.meaning, 0) && isOff(b), `NP9: a label the answer lacks counts 0, "${buttonWords(x.label, x.meaning, 0)}", and cannot be pressed; got ${show(b && flat(vtext(b)))}, ${b && isOff(b) ? 'disabled' : 'enabled'}`);
    const before = reads(p, 'nodes').length;
    if (typeof b.props.onClick === 'function' && !isOff(b)) await press(p, b, 'JSONSchema');
    assert(reads(p, 'nodes').length === before, 'NP9: a 0 count asks for no read');
  });
  await onNodes({ at: `${NODES}?label=NostrEventTag`, answers: { labels: R500 } }, 'NP9 (the counts failed)', async (p) => {
    const bs = labelButtons(p.env.tree);
    const words = bs.map((b) => flat(vtext(b)));
    assert(show(words) === show(table.map((x) => buttonWords(x.label, x.meaning, null))) && bs.every((b) => hiddenBars(b).length === 0), `NP9: when list-labels fails no count shows, neither a figure nor a bar; got ${show(words)}`);
    const usable = bs.filter((b) => !isOff(b)).map((b) => monoTexts(b)[0]);
    assert(show(usable) === show(['NostrEventTag']), `NP9: only the pressed button can be pressed; got ${show(usable)}`);
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'NostrEventTag');
    assert(sameQuery(lastRead(p, 'nodes'), {}), `NP9: and a press turns it off; got ${show(queryList(lastRead(p, 'nodes')))}`);
  });
});

test('NP10: a press on a label asks for that label at page 1 and writes it into the address with replace; a press on another label asks for both; a press on a pressed label turns it off', async () => {
  await onNodes({ at: `${NODES}?page=3` }, 'NP10', async (p) => {
    assert(sameQuery(reads(p, 'nodes')[0], { page: 3 }), 'NP10: page 3 asks for offset 50');
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'the label NostrEventTag');
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag'] }), `NP10: the press asks for labels=NostrEventTag at offset 0 (story: "Pressing or releasing a button returns the table to page 1"); got ${show(queryList(lastRead(p, 'nodes')))}`);
    let write = lastWrite(p);
    assert(write && show(writtenParams(write).getAll('label')) === show(['NostrEventTag']) && !writtenParams(write).get('page') && write.options && write.options.replace === true, `NP10: it writes label=NostrEventTag and no page, with replace (${ADR} Decision 7); got ${show(write)}`);
    assert(pressed(labelButton(p.env.tree, 'NostrEventTag')), 'NP10: the button reads aria-pressed="true"');
    await press(p, labelButton(p.env.tree, 'GraphChange'), 'the label GraphChange');
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag', 'GraphChange'] }), `NP10: a second label asks for both; got ${show(queryList(lastRead(p, 'nodes')))}`);
    write = lastWrite(p);
    assert(show(writtenParams(write).getAll('label')) === show(['NostrEventTag', 'GraphChange']), `NP10: and writes both; got ${show(write)}`);
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'the pressed label NostrEventTag');
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['GraphChange'] }) && !pressed(labelButton(p.env.tree, 'NostrEventTag')), `NP10: a press on a pressed label turns it off; got ${show(queryList(lastRead(p, 'nodes')))}`);
    assert(show(writtenParams(lastWrite(p)).getAll('label')) === show(['GraphChange']), `NP10: and writes the one left; got ${show(lastWrite(p))}`);
  });
});

// ── NP11 to NP15: the filter, the total line and the pages ──────────────────────────────────────────────────────

test('NP11: the filter box stands with X79\'s nodes form; typing writes the address at once, with replace and no page; the read waits FILTER_PAUSE after the last keystroke: no request with the filter before it, and one after, for the last text', async () => {
  const w = W();
  const pause = filterPause();
  await onNodes({ at: `${NODES}?page=3` }, 'NP11', async (p) => {
    const filtered = () => reads(p, 'nodes').filter((c) => c.query.get('filter'));
    let t0 = 0;
    for (const text of ['r', 'ro', 'rov']) {
      const box = inputLabelled(p.env.tree, w.X79[1]);
      assert(box, `NP11: the filter box stands with its label "${w.X79[1]}" (X79)`);
      t0 = Date.now();
      await type(p, box, text);
      const write = lastWrite(p);
      assert(write && writtenParams(write).get('filter') === text && !writtenParams(write).get('page') && write.options && write.options.replace === true, `NP11: typing "${text}" writes filter=${text} into the address at once, with no page and with replace (story 2; ${ADR} Decision 7); got ${show(write)}`);
    }
    assert(Date.now() - t0 < pause, `NP11: the test typed within the pause (${Date.now() - t0} ms)`);
    assert(filtered().length === 0, `NP11: no request carries the filter before ${pause} ms after the last keystroke (${ADR} Decision 7: "The filter takes effect 300 ms after its last keystroke"); got ${show(filtered().map(queryList))}`);
    await sleep(pause + 150);
    await calm(p);
    const after = filtered();
    assert(after.length === 1 && sameQuery(after[0], { filter: 'rov' }), `NP11: one request after the pause, for the last text, at page 1; got ${show(after.map(queryList))}`);
    assert(after[0].at >= t0 + pause - 5, `NP11: it went ${after[0].at - t0} ms after the last keystroke, no sooner than ${pause}`);
  });
});

test('NP12: the total line reads "1 to 25 of 29,320" with no label pressed and no tail; with two labels X171 in full, "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange"; with three, the tail "{label}, {label} or {label}"; with a filter, X74 or X73 with the tail; and no row shows its author\'s key', async () => {
  const all12 = ALL();
  const c = counts();
  await onNodes({}, 'NP12', async (p) => {
    const want = pageLine(1, 25, all12);
    assert(hasText(p.env.tree, want), `NP12: the total line reads "${want}" (X72; story check figure); got ${show(totalLines(p.env.tree))}`);
    const lead = tailLead();
    assert(!strings(p.env.tree).some((s) => s.includes(lead.trim())), `NP12: with no label pressed the line has no tail "${lead.trim()}…"`);
    const leaked = strings(p.env.tree).filter((s) => s.includes(AUTHOR.slice(0, 8)));
    assert(leaked.length === 0, `NP12: no row shows its author's key or its first eight characters (D2); got ${show(leaked)}`);
  });
  await onNodes({ at: `${NODES}?label=GraphChange&label=NostrEventTag` }, 'NP12 (two labels)', async (p) => {
    const total = c.NostrEventTag + c.GraphChange;
    const want = `${pageLine(1, 25, total)}${tailOf(['NostrEventTag', 'GraphChange'])}`;
    assert(want === fill(W().X171.replace('{label}', 'NostrEventTag'), { a: 1, b: 25, n: n(total), label: 'GraphChange' }), 'NP12: the expected line is X171 filled');
    assert(hasText(p.env.tree, want), `NP12: the total line reads "${want}" (X171; R3-NodesLabels); got ${show(totalLines(p.env.tree))}`);
  });
  await onNodes({ at: `${NODES}?label=Set&label=ListItem&label=Property` }, 'NP12 (three labels)', async (p) => {
    const want = `${pageLine(1, 25, c.ListItem + c.Property + c.Set)}${tailOf(['ListItem', 'Property', 'Set'])}`;
    assert(hasText(p.env.tree, want), `NP12: the total line reads "${want}" (story: "{label}, {label} or {label}" for more); got ${show(totalLines(p.env.tree))}`);
  });
  await onNodes({ at: `${NODES}?filter=rover&label=NostrEventTag` }, 'NP12 (a filter and a label)', async (p) => {
    const want = `${matchLine(1, 25, 40, c.NostrEventTag)}${tailOf(['NostrEventTag'])}`;
    assert(hasText(p.env.tree, want), `NP12: the total line reads "${want}" (X74 with the tail " · nodes with {label}"); got ${show(totalLines(p.env.tree))}`);
  });
  await onNodes({ at: `${NODES}?filter=spot` }, 'NP12 (a filter)', async (p) => {
    const want = fewLine(3, all12);
    assert(hasText(p.env.tree, want), `NP12: three matches read "${want}" (X73 with "nodes"); got ${show(totalLines(p.env.tree))}`);
  });
});

test('NP13: while a later read runs, the rows stay, the total line reads X77 for the rows asked for, "Reading rows 51 to 75…", cut to the last answer\'s matched on the last page, and "Previous" and "Next" carry aria-disabled; then the answer\'s rows show', async () => {
  const w = W();
  const held = hold();
  await onNodes({ at: `${NODES}?page=2`, answers: { nodes: [null, held, null] } }, 'NP13', async (p) => {
    const before = shownNames(p.env.tree);
    assert(before.length === PAGE, `NP13: page 2 shows 25 rows; got ${before.length}`);
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    assert(sameQuery(lastRead(p, 'nodes'), { page: 3 }), `NP13: "${w.X71[1]}" asks for page 3; got ${show(queryList(lastRead(p, 'nodes')))}`);
    assert(show(shownNames(p.env.tree)) === show(before), 'NP13: the rows of page 2 stay while page 3 reads (B34)');
    assert(hasText(p.env.tree, readingLine(51, 75)), `NP13: the total line reads "${readingLine(51, 75)}" (X77); got ${show(totalLines(p.env.tree))}`);
    const prev = buttonNamed(p.env.tree, w.X71[0]);
    const next = buttonNamed(p.env.tree, w.X71[1]);
    assert(prev && next && String(prev.props['aria-disabled']) === 'true' && String(next.props['aria-disabled']) === 'true', `NP13: "${w.X71[0]}" and "${w.X71[1]}" carry aria-disabled while the read runs; got ${show([prev && prev.props['aria-disabled'], next && next.props['aria-disabled']])}`);
    const count = reads(p, 'nodes').length;
    if (typeof next.props.onClick === 'function') await press(p, next, `"${w.X71[1]}" while it reads`);
    assert(reads(p, 'nodes').length === count, `NP13: "${w.X71[1]}" does not respond while the read runs`);
    held.release(null);
    await calm(p);
    assert(hasText(p.env.tree, pageLine(51, 75, ALL())) && shownNames(p.env.tree)[0] !== before[0], `NP13: then page 3's rows show, "${pageLine(51, 75, ALL())}"; got ${show(totalLines(p.env.tree))}`);
  });
  const held2 = hold();
  await onNodes({ at: `${NODES}?page=1172`, answers: { nodes: [null, held2, null] } }, 'NP13 (the last page)', async (p) => {
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const want = readingLine(ALL() - 19, ALL());
    assert(hasText(p.env.tree, want), `NP13: on the way to the last page X77 reads "${want}", cut to the last answer's matched (${ADR} Decision 7); got ${show(totalLines(p.env.tree))}`);
    held2.release(null);
    await calm(p);
  });
});

test('NP14: "Go to page" (X76) stands at 1,173 pages; opening page 600 asks for offset 14,975 and writes page=600 with replace; "Next" asks for the next offset', async () => {
  const w = W();
  await onNodes({}, 'NP14', async (p) => {
    assert(inputLabelled(p.env.tree, w.X76), `NP14: "${w.X76}" stands over 1,173 pages (B4: more than 40 pages)`);
    await enter(p, '600');
    const last = lastRead(p, 'nodes');
    assert(sameQuery(last, { page: 600 }) && last.query.get('offset') === '14975', `NP14: page 600 asks for offset 14,975; got ${show(last && queryList(last))}`);
    const write = lastWrite(p);
    assert(write && writtenParams(write).get('page') === '600' && write.options && write.options.replace === true, `NP14: it writes page=600 with replace; got ${show(write)}`);
    assert(hasText(p.env.tree, pageLine(14976, 15000, ALL())), `NP14: the total line reads "${pageLine(14976, 15000, ALL())}"; got ${show(totalLines(p.env.tree))}`);
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    assert(sameQuery(lastRead(p, 'nodes'), { page: 601 }), `NP14: "${w.X71[1]}" asks for offset 15,000; got ${show(queryList(lastRead(p, 'nodes')))}`);
  });
});

test('NP15: an answer whose offset names another page than the view\'s writes that page into the address with replace: page 2,000 of 1,173 opens the last page, "29,301 to 29,320 of 29,320"', async () => {
  await onNodes({ at: `${NODES}?page=2000` }, 'NP15', async (p) => {
    assert(sameQuery(reads(p, 'nodes')[0], { page: 2000 }), `NP15: the first request asks for page 2,000's offset; got ${show(queryList(reads(p, 'nodes')[0]))}`);
    const last = ALL();
    const lastPage = Math.ceil(last / PAGE);
    const write = p.router.writes.find((x) => writtenParams(x).get('page') === String(lastPage));
    assert(write && write.options && write.options.replace === true, `NP15: the answer's offset names page ${n(lastPage)}, which the page writes into the address with replace (${ADR} Decision 7: "When its offset names another page than the view's"); writes ${show(p.router.writes)}`);
    assert(writtenParams(lastWrite(p)).get('page') === String(lastPage), `NP15: the address ends on page ${lastPage}; at ${p.router.here()}`);
    assert(hasText(p.env.tree, pageLine(last - 19, last, last)) && bodyRows(p.env.tree).length === 20, `NP15: it shows "${pageLine(last - 19, last, last)}" over 20 rows; got ${show(totalLines(p.env.tree))}, ${bodyRows(p.env.tree).length} row(s)`);
  });
});

// ── NP16 to NP20: the designed states ───────────────────────────────────────────────────────────────────────────

test('NP16: the first read shows the card\'s skeleton under X85\'s nodes form, "Reading the nodes of this graph…", in a status region, and no row; then the rows show', async () => {
  const w = W();
  const held = hold();
  await onNodes({ answers: { nodes: held } }, 'NP16', async (p) => {
    const tree = p.env.tree;
    const regions = visibleAll(tree, (x) => x.props.role === 'status').map((x) => flat(vtext(x)));
    assert(regions.includes(w.X85[1]), `NP16: a status region reads "${w.X85[1]}" (X85) while the first read runs; got ${show(regions)}`);
    assert(hiddenBars(tree).length >= 1 && bodyRows(tree).length === 0, 'NP16: over still skeleton rows hidden from assistive technology, and no row');
    held.release(null);
    await calm(p);
    assert(bodyRows(p.env.tree).length === PAGE, 'NP16: then the rows show');
  });
});

test('NP17: a first read that fails shows X43 with "the nodes of this graph" in an alert, with "Try again", which repeats the read; then the rows show', async () => {
  const w = W();
  const sentence = fill(w.X43, { name: w.theNodes });
  await onNodes({ answers: { nodes: [R500, null] } }, 'NP17', async (p) => {
    const f = failure(p.env.tree, sentence);
    assert(f.alert && f.retry, `NP17: a failed first read shows "${sentence}" (X43) in an alert with "${w.X33}" (${ADR} Decision 7, States)`);
    assert(bodyRows(p.env.tree).length === 0, 'NP17: and no row');
    await press(p, f.retry, `"${w.X33}"`);
    const rs = reads(p, 'nodes');
    assert(rs.length === 2 && show(queryList(rs[1])) === show(queryList(rs[0])), `NP17: "${w.X33}" repeats the read; got ${show(rs.map(queryList))}`);
    assert(!failure(p.env.tree, sentence).alert && bodyRows(p.env.tree).length === PAGE, 'NP17: the failure leaves and the rows show');
  });
});

test('NP18: a later read that fails keeps the rows under the strip X35 with "Try again", which repeats that read', async () => {
  const w = W();
  await onNodes({ answers: { nodes: [null, R500, null] } }, 'NP18', async (p) => {
    const before = shownNames(p.env.tree);
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const f = failure(p.env.tree, w.X35);
    assert(f.alert && f.retry, `NP18: a failed later read shows the strip "${w.X35}" (X35) with "${w.X33}" (B34)`);
    assert(show(shownNames(p.env.tree)) === show(before), 'NP18: the rows of page 1 stay under the strip');
    await press(p, f.retry, `"${w.X33}" on the strip`);
    const rs = reads(p, 'nodes');
    assert(rs.length === 3 && sameQuery(rs[2], { page: 2 }), `NP18: "${w.X33}" repeats the read of page 2; got ${show(rs.map(queryList))}`);
    assert(!failure(p.env.tree, w.X35).alert && hasText(p.env.tree, pageLine(26, 50, ALL())), `NP18: the strip leaves and page 2 shows; got ${show(totalLines(p.env.tree))}`);
  });
});

test('NP19: total 0 with no label pressed shows L17, filled with "this graph", in the card\'s place, with no total line, no label buttons and no row', async () => {
  const w = W();
  await onNodes({ answers: { nodes: emptyNodes(), labels: ok({ pov: POV, labels: [] }) } }, 'NP19', async (p) => {
    const tree = p.env.tree;
    const body = fill(w.L17[1], { graph: w.graph });
    assert(hasText(tree, w.L17[0]) && hasText(tree, body), `NP19: the card reads "${w.L17[0]}" and "${body}" (L17)`);
    assert(totalLines(tree).length === 0, `NP19: no total line; got ${show(totalLines(tree))}`);
    assert(labelButtons(tree).length === 0 && bodyRows(tree).length === 0, `NP19: no label button and no row; got ${labelButtons(tree).length} button(s), ${bodyRows(tree).length} row(s)`);
  });
});

test('NP20: a filter that matches nothing shows X80 with "node" and "Clear the filter", which empties the box; the filter row and the label buttons stay, and the foot is absent', async () => {
  const w = W();
  const pause = filterPause();
  await onNodes({ at: `${NODES}?filter=zzz` }, 'NP20', async (p) => {
    assert(sameQuery(reads(p, 'nodes')[0], { filter: 'zzz' }), `NP20: the address's filter is read at once; got ${show(queryList(reads(p, 'nodes')[0]))}`);
    const tree = p.env.tree;
    const sentence = fill(w.X80, { thing: w.nodeThing, text: 'zzz' });
    assert(hasText(tree, sentence), `NP20: the card reads "${sentence}" (X80)`);
    assert(labelButtons(tree).length === 12 && inputLabelled(tree, w.X79[1]), 'NP20: the label buttons and the filter box stay');
    assert(totalLines(tree).length === 0 && !buttonNamed(tree, w.X71[0]) && !buttonNamed(tree, w.X71[1]) && bodyRows(tree).length === 0, `NP20: no row, and the foot is absent: no total line, no "${w.X71[0]}", no "${w.X71[1]}"`);
    const clear = buttonNamed(tree, w.clear);
    assert(clear, `NP20: "${w.clear}" stands under X80 (B34)`);
    const t0 = Date.now();
    await press(p, clear, `"${w.clear}"`);
    const write = lastWrite(p);
    assert(write && !writtenParams(write).get('filter') && write.options && write.options.replace === true, `NP20: it empties the filter in the address, with replace; got ${show(write)}`);
    const box = inputLabelled(p.env.tree, w.X79[1]);
    assert(box && box.props.value === '', `NP20: the box is empty; got ${show(box && box.props.value)}`);
    await sleep(pause + 150);
    await calm(p);
    const after = reads(p, 'nodes').filter((c) => c.at >= t0 && !c.query.get('filter'));
    assert(after.length >= 1 && !hasText(p.env.tree, sentence) && bodyRows(p.env.tree).length === PAGE, `NP20: the table reads every row again and shows them; ${after.length} read(s) without the filter, ${bodyRows(p.env.tree).length} row(s)`);
  });
});

// ── NP21 to NP23: one answer at a time, the gate, and labels with no row ─────────────────────────────────────────

test('NP21: one answer at a time: when two reads are out and the older one answers last, its rows never show', async () => {
  const w = W();
  const held = hold();
  await onNodes({ answers: { nodes: [null, held, null] } }, 'NP21', async (p) => {
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    assert(sameQuery(lastRead(p, 'nodes'), { page: 2 }), 'NP21: page 2 is asked for, and held');
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'the label NostrEventTag');
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag'] }), `NP21: a label press while page 2 reads asks for the label at page 1; got ${show(queryList(lastRead(p, 'nodes')))}`);
    const newer = shownNames(p.env.tree);
    const stale = Array.from({ length: PAGE }, (_, i) => nodeRow(`stale-${i}`, { name: `stale row ${pad(i + 1)}`, kind: 'outside', labels: ITEM }));
    held.release(ok({ pov: POV, wordKey: WORD_KEY, total: ALL(), matched: ALL(), offset: 25, nodes: stale }));
    await calm(p);
    const shown = shownNames(p.env.tree);
    assert(!shown.some((s) => s.startsWith('stale row')) && show(shown) === show(newer), `NP21: the older answer never shows; the newer rows stay (${ADR} Decision 7: "an answer for an older number is dropped"); got ${show(shown.slice(0, 3))}`);
    const want = `${pageLine(1, 25, counts().NostrEventTag)}${tailOf(['NostrEventTag'])}`;
    assert(hasText(p.env.tree, want), `NP21: the total line stays the newer answer's, "${want}"; got ${show(totalLines(p.env.tree))}`);
  });
});

test('NP22: a 401 or a 403 from graph list-nodes or graph list-labels goes to the gate through onReadStatus', async () => {
  for (const [kind, answer, status] of [['nodes', R401, 401], ['nodes', R403, 403], ['labels', R401, 401], ['labels', R403, 403]]) {
    await onNodes({ answers: { [kind]: answer } }, `NP22 (${kind} ${status})`, async (p) => {
      assert(reads(p, kind).length >= 1, `NP22: the ${kind} read went out`);
      assert(p.status.includes(status), `NP22: a ${status} from graph list-${kind} goes to the gate: onReadStatus(${status}) (${ADR} Decision 7, States); got ${show(p.status)}`);
    });
  }
});

test('NP23: a pressed label whose count is 0 is dropped once the counts are in, the address written with replace and the table read without it; with no counts, nothing is dropped', async () => {
  await onNodes({ at: `${NODES}?label=JSONSchema&label=NostrEventTag`, answers: { labels: labelsAnswer(['JSONSchema']) } }, 'NP23', async (p) => {
    const write = lastWrite(p);
    assert(write && show(writtenParams(write).getAll('label')) === show(['NostrEventTag']) && write.options && write.options.replace === true, `NP23: once the counts are in, JSONSchema (count 0) leaves the address, written with replace (${ADR} Decision 7: "a pressed label whose count is 0 is dropped"); got ${show(p.router.writes)}`);
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag'] }), `NP23: the table reads NostrEventTag alone; got ${show(queryList(lastRead(p, 'nodes')))}`);
    const b = labelButton(p.env.tree, 'JSONSchema');
    assert(b && !pressed(b) && isOff(b), 'NP23: the JSONSchema button stands released and cannot be pressed');
  });
  await onNodes({ at: `${NODES}?label=JSONSchema`, answers: { labels: R500 } }, 'NP23 (no counts)', async (p) => {
    assert(new URLSearchParams(p.router.location().search).getAll('label').includes('JSONSchema') && sameQuery(lastRead(p, 'nodes'), { labels: ['JSONSchema'] }), `NP23: with no counts the pressed label stays; at ${p.router.here()}`);
  });
});

// ── NP24 and NP25: review round 1's Non-blocking 1 and 2 (ADR Amendment 2) ──────────────────────────────────────────

test('NP24: a failed read of a new filter keeps the total line of the answer on screen: typed "rov" over every row reads "1 to 25 of 29,320", not X74; the filter cleared over 3 matches reads X73 "3 of 29,320 nodes", not "1 to 3 of 29,320"', async () => {
  const w = W();
  const all12 = ALL();
  const pause = filterPause();
  await onNodes({ answers: { nodes: [null, R500] } }, 'NP24 (a new filter fails)', async (p) => {
    const before = shownNames(p.env.tree);
    await type(p, inputLabelled(p.env.tree, w.X79[1]), 'rov');
    await sleep(pause + 150);
    await calm(p);
    assert(failure(p.env.tree, w.X35).alert, `NP24: the read of "rov" fails and the strip "${w.X35}" (X35) shows`);
    assert(show(shownNames(p.env.tree)) === show(before), 'NP24: the rows of every node stay under the strip');
    const want = pageLine(1, 25, all12);
    assert(hasText(p.env.tree, want) && !hasText(p.env.tree, matchLine(1, 25, all12, all12)), `NP24: the total line is the answer on screen's, "${want}" (X72), not a count of rows that match "rov" (review round 1, Non-blocking 1; ${ADR} Amendment 2); got ${show(totalLines(p.env.tree))}`);
  });
  await onNodes({ at: `${NODES}?filter=spot`, answers: { nodes: [null, R500] } }, 'NP24 (the filter cleared fails)', async (p) => {
    const want = fewLine(3, all12);
    assert(hasText(p.env.tree, want), `NP24: three matches read "${want}" first`);
    await type(p, inputLabelled(p.env.tree, w.X79[1]), '');
    await sleep(pause + 150);
    await calm(p);
    assert(failure(p.env.tree, w.X35).alert, `NP24: the read with no filter fails and the strip "${w.X35}" (X35) shows`);
    assert(hasText(p.env.tree, want) && !hasText(p.env.tree, pageLine(1, 3, all12)), `NP24: the total line stays "${want}" (X73), not "${pageLine(1, 3, all12)}" (review round 1, Non-blocking 1; ${ADR} Amendment 2); got ${show(totalLines(p.env.tree))}`);
  });
});

test('NP25: over "nothing matched", a read on its way shows the foot with X77, "Reading rows 1 to 25…", and not X80 for text no read has used, nor nothing: during the pause after a keystroke, after "Clear the filter" and while a read is in flight; typed back to the answer on screen\'s filter, X80 for it, not "Reading rows 1 to 0…"; a failed read leaves X80 naming the answer on screen\'s filter', async () => {
  const w = W();
  const pause = filterPause();
  const reading = readingLine(1, 25);
  const said = (text) => fill(w.X80, { thing: w.nodeThing, text });
  await onNodes({ at: `${NODES}?filter=zzz` }, 'NP25 (a keystroke)', async (p) => {
    assert(hasText(p.env.tree, said('zzz')), `NP25: "zzz" reads "${said('zzz')}" (X80) first`);
    const t0 = Date.now();
    await type(p, inputLabelled(p.env.tree, w.X79[1]), 'zz');
    assert(Date.now() - t0 < pause, `NP25: the test checks within the pause (${Date.now() - t0} ms)`);
    assert(!hasText(p.env.tree, said('zz')), `NP25: no read has used "zz", so the card does not read "${said('zz')}" (review round 1, Non-blocking 2; ${ADR} Amendment 2)`);
    assert(hasText(p.env.tree, reading), `NP25: the foot reads "${reading}" (X77) while the read waits; got ${show(totalLines(p.env.tree))}`);
    await sleep(pause + 150);
    await calm(p);
    assert(hasText(p.env.tree, said('zz')) && totalLines(p.env.tree).length === 0, `NP25: once "zz" is read and matches nothing, X80 names it and the foot leaves; got ${show(totalLines(p.env.tree))}`);
  });
  await onNodes({ at: `${NODES}?filter=zzz` }, 'NP25 (Clear the filter)', async (p) => {
    const t0 = Date.now();
    await press(p, buttonNamed(p.env.tree, w.clear), `"${w.clear}"`);
    assert(Date.now() - t0 < pause, `NP25: the test checks within the pause (${Date.now() - t0} ms)`);
    assert(hasText(p.env.tree, reading), `NP25: after "${w.clear}" the foot reads "${reading}" (X77) while the read waits, not nothing (review round 1, Non-blocking 2); got ${show(totalLines(p.env.tree))}`);
  });
  const held = hold();
  await onNodes({ at: `${NODES}?filter=zzz`, answers: { nodes: [null, held] } }, 'NP25 (a read in flight, then the filter typed back)', async (p) => {
    await type(p, inputLabelled(p.env.tree, w.X79[1]), 'zz');
    await sleep(pause + 150);
    await calm(p);
    assert(sameQuery(lastRead(p, 'nodes'), { filter: 'zz' }), `NP25: the read of "zz" is out, and held; got ${show(queryList(lastRead(p, 'nodes')))}`);
    assert(hasText(p.env.tree, reading) && !hasText(p.env.tree, said('zz')), `NP25: while the read of "zz" is in flight the foot reads "${reading}" (X77), not X80; got ${show(totalLines(p.env.tree))}`);
    const t0 = Date.now();
    await type(p, inputLabelled(p.env.tree, w.X79[1]), 'zzz');
    assert(Date.now() - t0 < pause, `NP25: the test checks within the pause (${Date.now() - t0} ms)`);
    const empty = readingLine(1, 0);
    assert(!hasText(p.env.tree, empty) && hasText(p.env.tree, said('zzz')), `NP25: typed back to "zzz", the filter of the answer on screen, which matched nothing, the card reads "${said('zzz')}" (X80), not "${empty}" (review round 2; ${ADR} Amendment 2); got ${show(totalLines(p.env.tree))}`);
    held.release(null);
    await calm(p);
  });
  await onNodes({ at: `${NODES}?filter=zzz`, answers: { nodes: [null, R500] } }, 'NP25 (the read fails)', async (p) => {
    await type(p, inputLabelled(p.env.tree, w.X79[1]), 'zz');
    await sleep(pause + 150);
    await calm(p);
    assert(failure(p.env.tree, w.X35).alert, `NP25: the read of "zz" fails and the strip "${w.X35}" (X35) shows`);
    assert(hasText(p.env.tree, said('zzz')) && !hasText(p.env.tree, said('zz')), `NP25: under the strip X80 names the answer on screen's filter, "${said('zzz')}", not the unread "zz" (${ADR} Amendment 2)`);
  });
});

// ── NP26 to NP30: a graph of more than 50,000 nodes (ADR Amendment 3; PRD D60) ───────────────────────────────────

const A3 = `${ADR} Amendment 3`;
/** Staging's stored counts on 2026-12-12 for the twelve labels (ADR Amendment 3's table). */
const STAGING = { TapestryNode: 3883481, NostrEventTag: 3354, GraphChange: 17, ListItem: 491, NostrUser: 3138805, NostrEvent: 551, Property: 49, Set: 370405, ListHeader: 57, Superset: 54, ConceptHeader: 46, JSONSchema: 50 };
/** graph list-labels on a large graph: stored counts, stored true (Amendment 3). One label outside the twelve stands among them. */
function largeLabels(c = STAGING) {
  const list = [...Object.entries(c).map(([label, count]) => ({ label, count })), { label: 'NostrUserWotMetricsCard', count: 370377 }].sort((a, b) => byLower(a.label, b.label));
  return ok({ pov: POV, labels: list, bound: BOUND, stored: true });
}
/** graph list-nodes on a large graph: listed false past the bound, else the rows of the asked labels (Amendment 3). */
function largeNodes(c = STAGING) {
  return (call) => {
    const q = call.query;
    const labels = q.getAll('labels');
    const held = labels.length ? labels.reduce((s, l) => s + (c[l] || 0), 0) : c.TapestryNode;
    if (held > BOUND) return ok({ pov: POV, wordKey: WORD_KEY, total: null, matched: null, offset: 0, nodes: [], bound: BOUND, held, listed: false });
    const limit = Number(q.get('limit') || 50);
    let offset = Number(q.get('offset') || 0);
    const matched = held;
    if (offset >= matched) offset = matched ? limit * Math.floor((matched - 1) / limit) : 0;
    const nodes = [];
    for (let i = offset; i < Math.min(offset + limit, matched); i++) nodes.push(filler(i, q));
    return ok({ pov: POV, wordKey: WORD_KEY, total: held, matched, offset, nodes, bound: BOUND, held, listed: true });
  };
}
const large = (c) => ({ nodes: largeNodes(c), labels: largeLabels(c) });
const overBody = (id, held) => fill(W()[id][1], { n: n(held), bound: n(BOUND) });

test('NP26: on a graph of more than 50,000 nodes with no label pressed, the card holds CP2, the twelve buttons with their stored counts, X246 under them, then X244 filled with 3,883,481 and 50,000 in the table\'s place: no table, filter box, total line or pager, no failure and no reading; a graph within the bound shows neither X246 nor X244', async () => {
  const w = W();
  await onNodes({ answers: large() }, 'NP26', async (p) => {
    const t = p.env.tree;
    const title = textAt(t, w.X244[0]);
    assert(title && hasText(t, overBody('X244', STAGING.TapestryNode)), `NP26: the table's place reads X244, "${w.X244[0]}" and "${overBody('X244', STAGING.TapestryNode)}" (${A3}; PRD D60); got ${show(strings(t).slice(0, 40))}`);
    const cap = textAt(t, w.X246);
    assert(cap, `NP26: X246 stands under the label buttons, "${w.X246}" (${A3}); got ${show(strings(t).slice(0, 40))}`);
    const bs = labelButtons(t);
    const want = labelTable().map((x) => buttonWords(x.label, x.meaning, STAGING[x.label]));
    assert(show(bs.map((b) => flat(vtext(b)))) === show(want), `NP26: the twelve buttons read their stored counts (X170); got ${show(bs.map((b) => flat(vtext(b))))}`);
    const at = orderOf(t);
    const cp2 = textAt(t, w.CP2);
    assert(cp2 && at.get(cp2) < at.get(bs[0]) && bs.every((b) => at.get(b) < at.get(cap)) && at.get(cap) < at.get(title), `NP26: CP2, then the buttons, then X246, then X244 (${A3}, "The page")`);
    assert(bodyRows(t).length === 0 && !inputLabelled(t, w.X79[1]) && totalLines(t).length === 0, `NP26: no rows, no filter box and no total line stand under X244; got ${bodyRows(t).length} rows, total lines ${show(totalLines(t))}`);
    assert(!buttonNamed(t, w.X71[0]) && !buttonNamed(t, w.X71[1]) && !inputLabelled(t, w.X76), 'NP26: no pager stands under X244');
    assert(!failure(t, fill(w.X43, { name: w.theNodes })).alert && !failure(t, w.X35).alert && !hasText(t, w.X85[1]), 'NP26: X244 is no failure and no reading');
    assert(p.status.length === 0, `NP26: nothing goes to the gate; got ${show(p.status)}`);
  });
  await onNodes({}, 'NP26 (a graph within the bound)', async (p) => {
    const t = p.env.tree;
    assert(!textAt(t, w.X246) && !textAt(t, w.X244[0]) && bodyRows(t).length === PAGE, `NP26: with stored false and listed true, neither X246 nor X244 shows and the rows do (${A3}: "nothing changes")`);
  });
});

test('NP27: on a large graph a button whose count is above 50,000 cannot be pressed (TapestryNode, NostrUser and Set) and asks for no read; pressed by the address it can be released, and the card reads X245 with its count; releasing it asks for no label and reads X244', async () => {
  const w = W();
  await onNodes({ answers: large() }, 'NP27', async (p) => {
    const bs = labelButtons(p.env.tree);
    const off = bs.filter(isOff).map((b) => monoTexts(b)[0]);
    assert(show(off) === show(['TapestryNode', 'NostrUser', 'Set']), `NP27: only the buttons above 50,000 are disabled, in section 6.1's order (${A3}); got ${show(off)}`);
    assert(bs.every((b) => !pressed(b)), 'NP27: none is pressed');
    // A disabled button takes no press, so it can ask for no read: it holds no onClick (review round 3, Non-blocking 3).
    const pressable = bs.filter(isOff).filter((b) => typeof b.props.onClick === 'function').map((b) => monoTexts(b)[0]);
    assert(pressable.length === 0, `NP27: a button above the bound takes no press, so it asks for no read: it holds no onClick (${A3}); got one on ${show(pressable)}`);
  });
  await onNodes({ at: `${NODES}?label=NostrUser`, answers: large() }, 'NP27 (pressed by the address)', async (p) => {
    const nu = labelButton(p.env.tree, 'NostrUser');
    assert(nu && pressed(nu) && !isOff(nu), `NP27: a pressed button above the bound can be released (${A3}); got pressed ${show(nu && nu.props['aria-pressed'])}, disabled ${show(nu && isOff(nu))}`);
    assert(textAt(p.env.tree, w.X245[0]) && hasText(p.env.tree, overBody('X245', STAGING.NostrUser)), `NP27: the card reads X245, "${overBody('X245', STAGING.NostrUser)}"; got ${show(strings(p.env.tree).slice(0, 40))}`);
    assert(!hasText(p.env.tree, overBody('X244', STAGING.TapestryNode)), 'NP27: not X244, since a label is pressed');
    await press(p, nu, 'NostrUser');
    assert(sameQuery(lastRead(p, 'nodes'), {}), `NP27: releasing it asks for every node; got ${show(queryList(lastRead(p, 'nodes')))}`);
    assert(writtenParams(lastWrite(p)).getAll('label').length === 0, 'NP27: the address loses the label');
    assert(hasText(p.env.tree, overBody('X244', STAGING.TapestryNode)), 'NP27: then the card reads X244');
  });
});

test('NP28: on a large graph a press on NostrEventTag asks for it at page 1, and its rows show with the total line "1 to 25 of 3,354 · nodes with NostrEventTag", the filter box and the pager; X244 leaves and X246 stays', async () => {
  const w = W();
  await onNodes({ answers: large() }, 'NP28', async (p) => {
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'NostrEventTag');
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag'] }), `NP28: the press asks for NostrEventTag at page 1; got ${show(queryList(lastRead(p, 'nodes')))}`);
    const t = p.env.tree;
    const line = `${pageLine(1, 25, STAGING.NostrEventTag)}${tailOf(['NostrEventTag'])}`;
    assert(bodyRows(t).length === PAGE && hasText(t, line), `NP28: 25 rows and the total line "${line}"; got ${bodyRows(t).length} rows, ${show(totalLines(t))}`);
    assert(inputLabelled(t, w.X79[1]) && buttonNamed(t, w.X71[1]), 'NP28: the filter box and the pager stand');
    assert(!textAt(t, w.X244[0]) && textAt(t, w.X246), 'NP28: X244 leaves, and X246 stays under the buttons');
  });
});

test('NP29: from X244, while a read runs the card shows the skeleton under X85 and not X244; a read that fails there shows X43\'s panel with "Try again", not the strip X35, and "Try again" repeats it', async () => {
  const w = W();
  const held = hold();
  await onNodes({ answers: { nodes: [largeNodes(), held, largeNodes()], labels: largeLabels() } }, 'NP29', async (p) => {
    await press(p, labelButton(p.env.tree, 'NostrEventTag'), 'NostrEventTag');
    let t = p.env.tree;
    assert(hasText(t, w.X85[1]) && !textAt(t, w.X244[0]), `NP29: while the read runs the card reads X85, "${w.X85[1]}", and not X244 (${A3}, "A read from that state"); got ${show(strings(t).slice(0, 30))}`);
    held.release(R500);
    await calm(p);
    t = p.env.tree;
    const f = failure(t, fill(w.X43, { name: w.theNodes }));
    assert(f.alert && f.retry && !failure(t, w.X35).alert, `NP29: the failed read shows X43's panel with "${w.X33}", not the strip X35 (${A3}); got ${show(strings(t).slice(0, 30))}`);
    await press(p, f.retry, `"${w.X33}"`);
    const rs = reads(p, 'nodes');
    assert(rs.length === 3 && sameQuery(rs[2], { labels: ['NostrEventTag'] }) && bodyRows(p.env.tree).length === PAGE, `NP29: "${w.X33}" repeats the read and its rows show; got ${show(rs.map(queryList))}`);
  });
});

test('NP30: two pressed labels that hold more than 50,000 together (40,000 and 30,000) read X245 with 70,000, each button pressed and able to be released; releasing one lists the other', async () => {
  const w = W();
  const c = { ...STAGING, NostrEventTag: 40000, GraphChange: 30000 };
  await onNodes({ at: `${NODES}?label=NostrEventTag&label=GraphChange`, answers: large(c) }, 'NP30', async (p) => {
    const t = p.env.tree;
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag', 'GraphChange'] }), `NP30: the read asks for both labels; got ${show(queryList(lastRead(p, 'nodes')))}`);
    assert(textAt(t, w.X245[0]) && hasText(t, overBody('X245', 70000)), `NP30: the card reads X245, "${overBody('X245', 70000)}" (${A3}); got ${show(strings(t).slice(0, 40))}`);
    const a = labelButton(t, 'NostrEventTag');
    const b = labelButton(t, 'GraphChange');
    assert(a && b && pressed(a) && pressed(b) && !isOff(a) && !isOff(b), 'NP30: both buttons are pressed and can be released');
    assert(bodyRows(t).length === 0 && totalLines(t).length === 0, 'NP30: no rows and no total line under X245');
    await press(p, b, 'GraphChange');
    assert(sameQuery(lastRead(p, 'nodes'), { labels: ['NostrEventTag'] }) && bodyRows(p.env.tree).length === PAGE && !textAt(p.env.tree, w.X245[0]), `NP30: releasing GraphChange lists NostrEventTag's 40,000; got ${show(queryList(lastRead(p, 'nodes')))}`);
  });
});

test('NP31 [node-reduction-verdict #2, AC10]: an Atom reads "Atom" and links to its page; a value node reads "tapestry value" and shows its value as its name in plain text, with no "no name" words, no link and no "Preview", unless its value is a UUID; neither lists a concept', async () => {
  const w = W();
  const UUIDS = ['00000000-0000-4000-8000-000000000790', '00000000-0000-4000-8000-000000000791'];
  const bare = (tapestryKey, kind, label) => ({ ...nodeRow('x', { kind, labels: [label, 'TapestryNode'].sort() }), tapestryKey, name: null, workedOutName: null, address: null, author: null, concepts: [] });
  const nodes = [bare(UUIDS[0], 'atom', 'Atom'), bare('Holland Lop', 'tapestry-value', 'TapestryValue'), bare(UUIDS[1], 'tapestry-value', 'TapestryValue')];
  const answer = ok({ pov: POV, wordKey: WORD_KEY, total: 3, matched: 3, offset: 0, nodes, bound: BOUND, held: ALL(), listed: true });
  await onNodes({ answers: { nodes: answer } }, 'NP31', async (p) => {
    const rows = bodyRows(p.env.tree);
    assert(rows.length === 3, `NP31: guard: three rows; got ${rows.length}`);
    const read = rows.map((r) => [r.text[1], r.nameStrings, linkPairs(r.cells[0]).map((x) => x[1]), squash(vtext(r.cells[3])), buttonsIn(r.node).filter((b) => flat(vtext(b)) === 'Preview').length]);
    const want = [['Atom', [w.X84], [nodePath(UUIDS[0])], '', 1], ['tapestry value', ['Holland Lop'], [], '', 0], ['tapestry value', [UUIDS[1]], [nodePath(UUIDS[1])], '', 1]];
    assert(show(read) === show(want), `NP31 (ADR node-reduction-verdict/0002 Decisions 8 and 9): [kind, name, link, concepts, Previews] read ${show(want)}; got ${show(read)}`);
  });
});


async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #1: the Nodes table, rendered in Node${NL}`);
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
