'use strict';
/**
 * tapestry-explorer-connections #1: the route in every address, the trail "Where you are" at the head of the page, and "Copy
 * link", rendered in Node from the outside. Rules (a), (b), (e), (f), (g) and (i), the middle cut, old addresses, the
 * browser's Back, the twelve steps an address keeps, steps that are gone, and each part's states.
 *
 * Story: engineering-team/stories/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.md
 * ADR:   engineering-team/decisions/tapestry-explorer-connections/0001-the-route-in-the-address-the-trail-in-the-frame-and-where-a-node-sits.md
 * Plan:  engineering-team/stories/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.test-plan.md
 *
 * Story 2 (NK0 to NK9): engineering-team/stories/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md
 * ADR:   engineering-team/decisions/tapestry-explorer-connections/0005-the-short-address-the-key-in-a-mangled-address-and-the-not-found-card.md
 * Plan:  engineering-team/stories/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.test-plan.md
 *
 * Stack-free. The suite mounts the real ui/src/pages/explorer/ExplorerPage.jsx at /explorer with the routes of
 * explorerRoutes.jsx as its children, as App.jsx does, through test/helpers/jsxRender.js, under a stand-in router with a
 * history: Link and navigate carry their state, Back returns to the entry before, and window.location follows the entry
 * in view. The contexts, the design system's Button, Card and Wordmark, and the account menu's three reads are the page
 * suite's (test/tapestry-explorer-page.test.js); the reader is the owner unless a test says otherwise. fetch answers
 * every read the Explorer sends from one fake graph (makeGraph), in the shapes the earlier suites pin, and lets a test
 * hold, fail or replace any read by its operation's name. Each key is a made-up UUID, since a route's node step is a
 * tapestryKey (ADR Decision 1). navigator.clipboard is the test's; a timer of a second or more is parked until the test
 * fires it, so "Copied" for two seconds is checked without waiting.
 *
 * The graph holds the story's check figures as their shapes, and no live graph is read: dog, with Rover in its Elements
 * and its header, superset, JSON schema and primary property among its core nodes; tag, whose header is a core node;
 * nostrhub nip with Decentralized Lists; grok bot with reportsTo; physics manuscript with its superset; irish setter,
 * whose header is an element of dog breed; lonely word, in no concept; and nine nodes for a long route. Each word's page
 * read answers `place` as ADR Decision 3 gives it.
 *
 * What the trail is read by (plan, "The trail"): the one element nav whose aria-label is X12, outside main. Its steps
 * read in order from its text, a separator being an element with aria-hidden holding "›" alone; a step that links is an
 * a, and its accessible name is its aria-label, else its text; the last step carries aria-current="page" and is no
 * link. "… {n} more" is a button inside the nav. "Copy link" is a Button outside main whose text is X13 or X14.
 *
 *   TR0  the harness: each page this suite opens draws the links it presses, before and after the build (a guard)
 *   TR1  the graph's pages: "Whole graph › Concepts", "Whole graph › Nodes" and, since the merge of staging, "Whole
 *        graph › Picture" (ADR Amendment 3); each tab changes the last step;
 *        "Whole graph" opens the Concepts table
 *   TR2  rules (b), (g) and (a): dog from the Concepts table; the tab Elements changes no step; Rover from the table
 *        adds two steps; the step dog goes back to dog's overview, the later steps dropped (criterion 1)
 *   TR3  rule (i): Rover's validation node from "Validation nodes" adds one step, and its address keeps the route
 *   TR4  the landmark: one nav named X12, outside main; separators hidden; each step but the last a link; the last one
 *        aria-current="page" and no link (criterion 2)
 *   TR5  rule (e): seven steps fold to the first two, "… 2 more" and the last three; the press shows them all; a tab
 *        and a view change keep them shown; a link that changes the route folds them again (criterion 2)
 *   TR6  the middle cut: a cut link keeps the whole name as its accessible name, the last step reads cut, the main
 *        heading whole; "tag › Core nodes › tag" (criterion 3)
 *   TR7  rule (f): each word page opened with no route, from the story's figures; a concept on any tab; a node in no
 *        concept; a Nodes row opens with no route (criterion 4)
 *   TR8  old addresses open as before, unchanged, with rule (f)'s trail; a from that names no concept of the word is
 *        rewritten alone, the route kept (criterion 5; ADR Decision 6)
 *   TR9  "Copy link": the address on the clipboard, X14 for two seconds, X15 when the browser refuses or has no
 *        clipboard, until the next press or another page; the copied address opens the same page, view and trail
 *        (criterion 6)
 *   TR10 the browser's Back returns to the address before with its trail; a tab adds a history entry (criterion 6)
 *   TR11 twelve steps: a route of eleven shows X18, which the press of the fold focuses (review round 2); a link from
 *        a trail of twelve keeps two and ten (criterion 7)
 *   TR12 steps that are gone: X18 in their place, a table with its concept; the address not rewritten (criterion 7)
 *   TR13 states: the context row while the page reads; "Whole graph" and the page's key cut to 8 until rule (f) is
 *        known, kept when its read fails; route names as keys while they read and when the read fails; a link's
 *        name shown before its page reads; "Whole graph" alone on X49; no context row during the role check or on a
 *        refusal (criterion 8)
 *   TR14 every link of ADR Decision 6 goes through useTrailLinks; none spells an address with conceptPath or nodePath
 *   TR15 the context row's looks: each step's name 44 px high, the row's items 8 px apart, the list's steps 4 px apart,
 *        every font weight in explorer.css a token (ADR Amendment 2, item 1; R3-WordNoRoute)
 *
 * Review round 1 (ADR Amendment 2) adds checks to four tests. TR4: every step carries the name class TR15 reads. TR5:
 * Back to the pressed trail finds it folded, and the press moves focus to the first step it shows, once. TR9: "Copy
 * link" is a text control, and X15 stays gone on Back to the address it was refused at. TR13: the key of a step whose
 * name has not arrived is set in mono. TR15 is new. Refs inside the trail get a node whose focus() the test records;
 * no other ref is attached, as before.
 *
 * EXPECTED NOW (review round 1, before its fixes): TR4, TR5, TR9, TR13 and TR15 FAIL, each at a round-1 check. No step
 * carries explorer-trail-name. Back opens the pressed trail, and the press moves no focus. "Copy link" is the design
 * system's secondary Button, and X15 comes back on Back. A key is in the body font. explorer.css's gaps are 16 and
 * 8 px, it has no explorer-trail-name rule, and the current step's weight is 600. Every other test passes.
 *
 * Story tapestry-explorer-connections #2, opening a node from its tapestryKey and Not found (ADR 0005 with its
 * Amendment 1), adds NK0 to NK9, on the same harness. The pure reader of a node's address, nodeAddressOf, and the
 * skill's and the catalog's text are tested in test/tapestry-explorer-node-address-lib.test.js. Its graph adds Rex,
 * an element of dog whose key holds letters, since this suite's keys are digits only and a key in capital letters must
 * differ from its own.
 *
 *   NK0  the harness: the sample key names no node, and an address typed after the page opened opens (a guard)
 *   NK1  a short address opens its node with no route: the four check figures' trails, the address kept, one page read
 *        for its key (criterion 1)
 *   NK2  the refusal for a short address: no name of the node and no read of the graph; signed out, X26, X27 and
 *        "Sign in", then the same address opens the same node with its trail (criterion 2)
 *   NK3  the card of P14 for a key that names no node: one Card, X49 in body, X50 with the key in mono, X51's first
 *        string, "Go to Concepts" 44 px high and nothing else; the trail "Whole graph" as the current page, "Copy
 *        link"; the link opens the Concepts table (criterion 3)
 *   NK4  a kept address whose own node is gone: a word page with and without a route and a from, a concept page on
 *        four tabs with and without a route (criterion 4)
 *   NK5  a mangled address: one key in capital letters, with marks or with more path lands on the short address by a
 *        replace, and Back skips what arrived; no key or two keys show the card naming what the address held, with no
 *        read; a single segment with no key keeps the read (Amendment 1); an unreadable route (criterion 5)
 *   NK7  a concept's address is not searched for its key: marks around it show the card naming what it held; two keys
 *        joined by "." read no name, and the trail reads "Whole graph" (Decision 2; Amendment 2, item 1)
 *   NK8  a node's key that reads back as a step of another kind, such as concepts or c-{key}, joins no step: the trail
 *        reads "Whole graph" while the page reads (Amendment 2, item 6)
 *   NK6  a short address's states: the top bar, "Whole graph" and the key cut to 8 in mono, the skeleton under
 *        "Reading this word…", X43 with "Try again"; the card is the nothing-to-show state (criterion 6); more path
 *        after the key moves before the read, so the states stand at the short address (Amendment 3, round 4)
 *   NK9  a word's tab in other letters after a key written so moves to the tab written so, its query kept, and the
 *        trail is rule (f)'s; after a segment holding no key, the segment is read (Amendment 3, item 2, round 4)
 *
 * EXPECTED NOW (story 2, pre-implementation): NK0, NK1 and NK2 PASS, and must keep passing: story 7 and story 1
 * already give a short address its trail, its refusal and its sign-in, and story 2 pins them. NK3, NK4 and NK6 FAIL at
 * the card: the title stands in no design-system Card, since NotFound.jsx draws the refusal's look. NK5 FAILS at its
 * first mangled address: "{key}." opens as a page whose key is the whole segment, and the browser keeps it.
 *
 * EXPECTED NOW (story 2, Review round 1, ADR 0005 Amendment 2, before the fixes): NK5 FAILS at "%3C{key}%3E%": one bad
 * escape keeps the whole segment raw, so no key is found and the address stays. With that fixed, it FAILS at
 * "/Explorer/Node/{key}": the page opens with the address as it came. With that fixed, it FAILS at "{key}.{key}":
 * the trail reads the two keys as two steps, with links, and reads a name. NK7 FAILS at "{key}.{key}": the trail reads
 * the first key's name. Every other test passes.
 *
 * EXPECTED NOW (story 2, Review round 2, Amendment 2 items 4, 6, 7 and 8, before the fixes): NK5 FAILS at
 * "/explor%65r/node/{key}": the reader answers null, so the page never moves to the short address. NK8 FAILS at its
 * first key, "concepts": the trail shows the Concepts table's step while the page reads. Every other test passes.
 *
 * EXPECTED NOW (story 2, Review round 4, Amendment 3 item 2 as rewritten, before the fixes): NK5 FAILS at
 * "{gone key}/more": the card shows and the address stays as it arrived, since only a word's view renders story 5's
 * move. NK6 FAILS at "{key}/more" with its read held: the address stays, and the trail reads "Whole graph" alone. NK9
 * FAILS at "{key}/Relationships": the tab opens, but the address keeps its capital and the trail reads "Whole graph"
 * alone. Every other test passes.
 *
 * EXPECTED NOW (pre-implementation): TR0 PASSES, and must keep passing: it shows the fake graph's answers draw the
 * links the other tests press. TR1 to TR13 FAIL at their first check of the trail: no element nav named "Where you are"
 * stands outside main, since ExplorerFrame draws no context row (ADR Decision 5). TR14 FAILS because no file under
 * ui/src/pages/explorer imports useTrailLinks and the links still call conceptPath and nodePath (Decision 6).
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const PAGE = path.join(EXPLORER, 'ExplorerPage.jsx');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-connections/0001';
const HOST = 'graph.example.test';
const GRAPH_API = '/api/tapestry/graph/';
const CHECK = '/api/auth/user-classification';
const NL = String.fromCharCode(10);
const ELLIPSIS = String.fromCharCode(0x2026);
const SEP = String.fromCharCode(0x203A);
const OWNER = '1a'.repeat(32);
const STRANGER = '6f'.repeat(32);
const HOUSE = '2b'.repeat(32);
const SBA = '7c'.repeat(32);
const AUTHOR = '3c'.repeat(32);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// ── the words file ────────────────────────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const out = {};
  for (const line of fs.readFileSync(WORDS_MD, 'utf8').split(NL)) {
    const m = line.match(/^\|\s*([A-Z]+\d+[a-z]?)\s*\|[^|]*\|\s*(.*?)\s*\|[^|]*\|\s*$/);
    if (!m || out[m[1]]) continue;
    const quoted = [...m[2].matchAll(/"([^"]*)"/g)].map((x) => x[1]);
    if (quoted.length) out[m[1]] = quoted;
  }
  wordsCache = out;
  return out;
}
const word = (id, i = 0) => {
  const w = wordsFile()[id];
  assert(w && w[i] !== undefined, `test bug: the words file has no string ${i} for ${id}`);
  return w[i];
};
const X = {
  graph: () => word('X8'), where: () => word('X12'), copy: () => word('X13'), copied: () => word('X14'), refused: () => word('X15'),
  more: (n) => word('X17').split('{n}').join(String(n)), notKept: () => word('X18'),
  concepts: () => word('X172', 0), nodes: () => word('X172', 1), picture: () => word('X172', 2),
  healthAudit: () => word('X172', 3),
  elements: () => word('X177', 1), sets: () => word('X177', 2), properties: () => word('X177', 3), core: () => word('X177', 4),
  notFound: () => word('X49'),
};
const trailOfNames = (...names) => names.join(` ${SEP} `);

// ── the graph ──────────────────────────────────────────────────────────────────────────────────────────────────────

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  dog: uuid(1), word: uuid(2), tag: uuid(3), nh: uuid(4), gb: uuid(5), pm: uuid(6), is: uuid(7), db: uuid(8),
  rover: uuid(21), schema: uuid(22), primary: uuid(23), dogSuperset: uuid(24), pmSuperset: uuid(25), reportsTo: uuid(26),
  decLists: uuid(27), lonely: uuid(28), wordSchema: uuid(29),
  gone: uuid(99), goneConcept: uuid(98),
};
const STEPS = Array.from({ length: 9 }, (_, i) => uuid(41 + i));
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeOf = (key, name, kind = 39999) => ({ tapestryKey: key, name, address: `${kind}:${AUTHOR}:${key.slice(-4)}`, author: AUTHOR, own: false });
const byKey = (a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0);
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error, input) => ({ __status: status, body: { success: false, error, code, ...(input ? { input } : {}) } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };

function makeGraph() {
  const concepts = new Map();
  const C = (key, name, plural, o = {}) => concepts.set(key, {
    key, name, plural, elements: o.elements || [], core: o.core || [],
    counts: o.counts || { sets: 1, properties: 0, elements: (o.elements || []).length },
  });
  const words = new Map();
  /** A word's page: its concepts (B11's order), its JSON Schema nodes, and where it sits (ADR Decision 3's place). */
  const Wd = (key, name, o = {}) => words.set(key, { key, name, concepts: o.concepts || [], schemas: o.schemas || [], place: o.place === undefined ? null : o.place });
  const ref = (key) => ({ tapestryKey: key, name: (concepts.get(key) || words.get(key) || {}).name });
  const at = (as, conceptKey) => ({ as, concept: ref(conceptKey) });
  const coreRow = (role, key, name) => ({ role, ...nodeOf(key, name, role === 'conceptHeader' ? 39998 : 39999), labels: [] });

  C(K.word, 'word', 'words');
  C(K.dog, 'dog', 'dogs', {
    elements: [{ ...nodeOf(K.rover, 'Rover'), sets: [{ tapestryKey: K.dogSuperset, name: 'superset for the concept of dogs' }] }],
    core: [coreRow('conceptHeader', K.dog, 'dog'), coreRow('superset', K.dogSuperset, 'superset for the concept of dogs'), coreRow('jsonSchema', K.schema, 'JSON schema for the concept of dogs'), coreRow('primaryProperty', K.primary, 'primary property for the concept of dogs')],
  });
  C(K.tag, 'tag', 'tags', { core: [coreRow('conceptHeader', K.tag, 'tag')] });
  C(K.nh, 'nostrhub nip', 'nostrhub nips');
  C(K.gb, 'grok bot', 'grok bots');
  C(K.pm, 'physics manuscript', 'physics manuscripts');
  C(K.is, 'irish setter', 'irish setters');
  C(K.db, 'dog breed', 'dog breeds');

  const wordC = () => ({ tapestryKey: K.word, name: 'word' });
  Wd(K.rover, 'Rover', { concepts: [{ tapestryKey: K.dog, name: 'dog' }, wordC()], schemas: [{ tapestryKey: K.schema, name: 'JSON schema for the concept of dogs', concept: K.dog }] });
  Wd(K.schema, 'JSON schema for the concept of dogs', { concepts: [wordC()] });
  Wd(K.primary, 'primary property for the concept of dogs', { concepts: [wordC()] });
  Wd(K.dogSuperset, 'superset for the concept of dogs', { concepts: [wordC()] });
  Wd(K.pmSuperset, 'superset for the concept of physics manuscripts', { concepts: [wordC()] });
  Wd(K.reportsTo, 'reportsTo', { concepts: [wordC()] });
  Wd(K.decLists, 'Decentralized Lists', { concepts: [{ tapestryKey: K.nh, name: 'nostrhub nip' }, wordC()] });
  Wd(K.lonely, 'lonely word', { concepts: [] });
  Wd(K.dog, 'dog', { concepts: [wordC()] });
  Wd(K.tag, 'tag', { concepts: [wordC()] });
  Wd(K.is, 'irish setter', { concepts: [wordC(), { tapestryKey: K.db, name: 'dog breed' }] });
  STEPS.forEach((k, i) => Wd(k, `step node ${i + 1}`, { concepts: [wordC()] }));
  // Where each sits (ADR Decision 3), set once every name is known.
  const places = {
    [K.rover]: at('element', K.dog), [K.schema]: at('jsonSchema', K.dog), [K.primary]: at('primaryProperty', K.dog),
    [K.dogSuperset]: at('superset', K.dog), [K.pmSuperset]: at('superset', K.pm), [K.reportsTo]: at('property', K.gb),
    [K.decLists]: at('element', K.nh), [K.lonely]: null, [K.dog]: at('conceptHeader', K.dog), [K.tag]: at('conceptHeader', K.tag),
    [K.is]: at('conceptHeader', K.is),
  };
  for (const k of STEPS) places[k] = at('element', K.word);
  for (const [k, pl] of Object.entries(places)) words.get(k).place = pl;
  return { concepts, words };
}

const nameOfKey = (G, k) => (G.concepts.get(k) || G.words.get(k) || {}).name;
function conceptRow(c) {
  return { ...nodeOf(c.key, c.name, 39998), description: null, names: { singular: c.name, plural: c.plural }, hasSuperset: true };
}
const placementOf = () => ({ reading: 'under-none', chain: [], steps: [] });

/** What each read answers by default, by its operation. */
function defaultAnswer(G, call) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept'));
  switch (call.op) {
    case 'list-concepts': {
      const placement = q.get('placement') === 'true';
      const counts = q.get('counts') === 'true';
      const rowFor = (x) => {
        const row = conceptRow(x);
        if (counts) row.counts = { ...x.counts, leftOut: 0 };
        if (placement) row.placement = placementOf();
        return row;
      };
      if (q.get('concept')) {
        if (!c) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${q.get('concept')}, which concept names.`, 'concept');
        return ok({ pov: POV, kept: 1, leftOut: 0, counted: counts, concepts: [rowFor(c)], cursor: null, ...(placement ? { word: K.word } : {}) });
      }
      const list = [...G.concepts.values()].map(rowFor).sort(byKey);
      return ok({ pov: POV, kept: list.length, leftOut: 0, counted: counts, concepts: list, cursor: null, ...(placement ? { word: K.word } : {}) });
    }
    case 'list-tapestries': return ok({ lists: q.get('lists'), pov: POV, kept: 0, leftOut: 0, unread: 0, tapestries: [], cursor: null });
    case 'list-elements': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const list = c.elements.map((e) => (q.get('sets') === 'true' ? e : (({ sets, ...rest }) => rest)(e)));
      return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: list.length, leftOut: 0, elements: list, cursor: null });
    }
    case 'check-elements': {
      if (!c) return refused(404, 'unknown-node', 'No node.', 'concept');
      const keys = [...new Set(q.getAll('nodes'))];
      return ok({ concept: c.key, pov: POV, schemas: [], elements: keys.map((k) => ({ node: k, element: true, built: false, builtAt: null, json: 'missing', checks: [] })) });
    }
    case 'list-sets': return c ? ok({ concept: c.key, pov: POV, total: 0, sets: [], cursor: null }) : refused(404, 'unknown-node', 'No node.', 'concept');
    case 'list-properties': return c ? ok({ concept: c.key, pov: POV, total: 0, properties: [], schemaFields: { read: true, withNoNode: [] }, cursor: null }) : refused(404, 'unknown-node', 'No node.', 'concept');
    case 'list-core-nodes': return c ? ok({ concept: c.key, pov: POV, total: c.core.length, missing: [], coreNodes: c.core, cursor: null }) : refused(404, 'unknown-node', 'No node.', 'concept');
    case 'list-concept-relationships': return c ? ok({ concept: c.key, pov: POV, total: 0, leftOut: 0, relationships: [], cursor: null }) : refused(404, 'unknown-node', 'No node.', 'concept');
    case 'resolve': {
      const k = q.get('ref');
      const name = nameOfKey(G, k);
      const candidates = name !== undefined ? [{ ...nodeOf(k, name), kind: 'node', matched: 'tapestryKey' }] : [];
      return ok({ ref: k, readings: ['tapestryKey'], kind: null, pov: POV, ambiguous: false, kept: candidates.length, leftOut: 0, candidates, cursor: null });
    }
    case 'list-validation-nodes': case 'check-node': case 'list-node-concepts': case 'list-node-fields': {
      const k = q.get('node');
      const wd = G.words.get(k);
      if (!wd) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which node names.`, 'node');
      const concepts = wd.concepts.map((x) => ({ tapestryKey: x.tapestryKey, name: x.name }));
      if (call.op === 'list-validation-nodes') return ok({ node: nodeOf(k, wd.name), pov: POV, concepts, validationNodes: wd.schemas, place: wd.place });
      if (call.op === 'check-node') return ok({ node: k, pov: POV, built: false, builtAt: null, json: 'missing', checks: [] });
      const keyed = concepts.map((x) => ({ ...x, key: x.name.replace(/ (.)/g, (_, ch) => ch.toUpperCase()) }));
      if (call.op === 'list-node-concepts') return ok({ node: k, pov: POV, concepts: keyed.map((x) => ({ ...x, sets: [{ tapestryKey: uuid(500 + Number(x.tapestryKey.slice(-3))), name: `superset for the concept of ${x.name}s` }] })), wordTypes: null });
      return ok({ node: k, pov: POV, header: false, json: 'missing', concepts: keyed, sections: {}, schemas: [] });
    }
    case 'describe-non-word': {
      const k = q.get('node');
      const wd = G.words.get(k);
      if (!wd) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which node names.`, 'node');
      return ok({ node: nodeOf(k, wd.name), kind: wd.concepts.length ? 'word' : 'outside', workedOutName: null, pov: POV });
    }
    case 'list-nodes': {
      const row = (k, kind) => ({ ...nodeOf(k, nameOfKey(G, k)), labels: ['ListItem', 'NostrEvent', 'TapestryNode'], kind, workedOutName: null, concepts: kind === 'word' ? G.words.get(k).concepts : [], description: null });
      const nodes = [row(K.lonely, 'word'), row(K.rover, 'word')];
      return ok({ pov: POV, wordKey: K.word, total: nodes.length, matched: nodes.length, offset: 0, nodes, bound: 50000, held: nodes.length, listed: true });
    }
    case 'list-labels': return ok({ pov: POV, labels: [{ label: 'ListItem', count: 2 }, { label: 'TapestryNode', count: 2 }], bound: 50000, stored: false });
    default: return R500;
  }
}

/** An answer the test holds until it calls release(answer). */
function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
const MENU = {
  '/api/user-prefs': () => ({ success: true, preferences: {} }),
  '/api/grapevine/preferences': () => ({ success: true, preferences: { povPubkey: HOUSE } }),
  '/api/profiles': () => ({ success: true, profiles: {} }),
};
const ROLE = {
  owner: { success: true, classification: 'owner', pubkey: OWNER },
  guest: { success: true, classification: 'guest', pubkey: STRANGER },
};
/** fetch over the graph. answers[op] replaces an operation's answer: an answer, a function of the call, or hold(). */
function makeFetch(G, answers, role) {
  const calls = [];
  const unknown = [];
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    let a;
    if (u.pathname === CHECK) a = typeof role === 'function' ? role() : { __status: 200, body: role };
    else if (MENU[u.pathname]) a = { __status: 200, body: MENU[u.pathname]() };
    // The Explorer's firmware safety switch reads this as it opens and on each page (story firmware-safety-switch #3,
    // ADR firmware-safety-switch/0003 § 1); it answers as the route does with no switch set.
    else if (u.pathname === '/api/firmware-safety') a = { __status: 200, body: { success: true, on: true, source: 'default' } };
    else if (u.pathname.startsWith(GRAPH_API)) {
      const op = u.pathname.slice(GRAPH_API.length);
      const call = { url: raw, op, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length };
      calls.push(call);
      const given = answers[op];
      a = typeof given === 'function' ? given(call) : given;
      if (a === null || a === undefined) a = defaultAnswer(G, call);
    } else { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    if (a && a.__hold) a = await a.promise;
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

// ── the stand-in router, with a history ────────────────────────────────────────────────────────────────────────────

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
  // A segment that does not decode stays as it arrived. react-router-dom keeps the whole path as it arrived then;
  // every case here matches the same way either way.
  const segs = segsOf(pathname).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  for (const b of branches) {
    const pat = segsOf(b.path);
    const params = {};
    let good = true;
    let splat = false;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); splat = true; break; }
      if (i >= segs.length) { good = false; break; }
      if (PARAM.test(pat[i])) params[pat[i].slice(1)] = segs[i];
      else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) { good = false; break; }
    }
    if (!good || (!splat && segs.length !== pat.length)) continue;
    return b.chain.map((m) => {
      const fixed = segsOf(m.path).filter((s) => s !== '*').length;
      return { route: m.route, params, pathnameBase: `/${segs.slice(0, fixed).join('/')}`, splat: segsOf(m.path).includes('*') };
    });
  }
  return null;
}
function makeRouter(start, win) {
  let made = 0;
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, navs: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const follow = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    Object.assign(win.location, { pathname: u.pathname, search: u.search, hash: u.hash, href: `https://${HOST}${u.pathname}${u.search}${u.hash}` });
  };
  const tell = () => { follow(); r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state === undefined ? null : e.state, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}`, state: opts.state === undefined ? null : opts.state };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: there is no entry before this one'); r.at -= 1; tell(); };
  follow();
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
  const pressTo = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = pressTo(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = pressTo(href, props.replace, props.state);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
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

// ── the contexts, the design system and the globals ────────────────────────────────────────────────────────────────

function stubMap(h, ref) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  function Wordmark(props) {
    const p = props || {};
    return h('img', { 'data-ds': 'Wordmark', alt: p.alt === undefined ? 'Brainstorm' : p.alt, src: 'wordmark.svg' });
  }
  const passThrough = ({ children }) => children;
  const auth = { user: { pubkey: OWNER, classification: 'owner', profile: { name: 'Ann' } }, loading: false, login: async () => {}, logout: async () => {}, refreshUser: async () => {}, loginError: null };
  const pov = { selectedPov: 'nosfabrica', setSelectedPov: () => {} };
  const look = { choice: 'system', resolved: 'light', setChoice: () => {} };
  const config = { taPubkey: SBA, ownerOwnAssistantPubkey: null, refreshOwnerAssistant: async () => {} };
  const router = routerModule(h, ref);
  ref.RouterRoot = router.RouterRoot;
  ref.routerModule = router.module;
  return {
    'react-router-dom': router.module,
    'context/AuthContext': { __esModule: true, useAuth: () => auth, AuthProvider: passThrough },
    'context/PovContext': { __esModule: true, usePov: () => pov, PovProvider: passThrough },
    'context/AppearanceContext': { __esModule: true, useAppearance: () => look, AppearanceProvider: passThrough },
    'context/ConfigContext': { __esModule: true, useConfig: () => config, ConfigProvider: passThrough },
    'components/SetupAlert': { __esModule: true, default: () => null },
    'components/TopBarAlert': { __esModule: true, default: () => null },
    'components/LoginErrorModal': { __esModule: true, default: () => null },
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
    'pages/explorer/ds/Wordmark': { __esModule: true, default: Wordmark, Wordmark },
  };
}
function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
function fakeWindow(fetch, clipboard) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null },
    body: { style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, removeChild() {}, contains: () => false },
    activeElement: null, visibilityState: 'visible', hidden: false, title: '',
    addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const location = { host: HOST, hostname: HOST, port: '', protocol: 'https:', origin: `https://${HOST}`, pathname: '/', search: '', hash: '', href: `https://${HOST}/`, assign() {}, replace() {}, reload() {} };
  const navigator = { clipboard, userAgent: 'node' };
  const win = {
    document: doc, location, navigator, fetch, innerWidth: 1280, outerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    history: { length: 1, state: null, back() {}, forward() {}, go() {}, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: /min-width/.test(mq), media: mq, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, scrollTo() {},
    localStorage: memoryStorage(), sessionStorage: memoryStorage(),
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc, navigator };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
/** A clipboard that records each write and answers as the test says ('ok' or 'refuse'). */
function makeClipboard() {
  const cb = { writes: [], mode: 'ok' };
  cb.writeText = (s) => { cb.writes.push(s); return cb.mode === 'ok' ? Promise.resolve() : Promise.reject(new Error('NotAllowedError')); };
  return cb;
}
/** setTimeout that parks every timer of a second or more until the test fires it, and runs the rest. */
function makeTimers() {
  const realSet = setTimeout;
  const realClear = clearTimeout;
  const t = { parked: new Map(), next: 1 };
  t.setTimeout = (fn, ms, ...args) => {
    if (Number(ms) >= 1000) { const id = `parked-${t.next++}`; t.parked.set(id, { fn, ms: Number(ms), args }); return id; }
    return realSet(fn, ms, ...args);
  };
  t.clearTimeout = (id) => { if (t.parked.has(id)) t.parked.delete(id); else realClear(id); };
  t.fire = (ms) => {
    const due = [...t.parked.entries()].filter(([, x]) => x.ms === ms);
    for (const [id, x] of due) { t.parked.delete(id); x.fn(...x.args); }
    return due.length;
  };
  return t;
}

// ── opening the Explorer ───────────────────────────────────────────────────────────────────────────────────────────

/** Mount the Explorer at o.at. o.answers replaces reads by operation; o.role is the role check's answer. */
async function open(o = {}) {
  assert(fs.existsSync(PAGE) && fs.existsSync(ROUTES), 'test bug: ExplorerPage.jsx and explorerRoutes.jsx exist since tapestry-explorer-read #1 and #3');
  const p = { handlerErrors: [] };
  p.G = o.graph || makeGraph();
  p.f = makeFetch(p.G, o.answers || {}, o.role || ROLE.owner);
  p.clipboard = makeClipboard();
  p.timers = makeTimers();
  const { win, doc, navigator } = fakeWindow(p.f.fetch, o.noClipboard ? undefined : p.clipboard);
  win.setTimeout = p.timers.setTimeout;
  win.clearTimeout = p.timers.clearTimeout;
  p.win = win;
  p.router = makeRouter(o.at, win);
  p.restore = install({ window: win, document: doc, navigator, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver, setTimeout: p.timers.setTimeout, clearTimeout: p.timers.clearTimeout });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.focused = [];
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => attachTrailRefs(tree, p) });
    ref.React = p.env.React;
    const page = p.env.load(PAGE);
    const routesMod = p.env.load(ROUTES);
    const routes = routesMod && (Array.isArray(routesMod.default) ? routesMod.default : routesMod.explorerRoutes);
    assert(typeof page.default === 'function' && Array.isArray(routes), 'test bug: ExplorerPage and the Explorer\'s routes load');
    const h = p.env.h;
    ref.tree = [{ path: '/explorer', element: h(page.default), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
/** Refs inside the trail get a node whose focus() records the element; no other ref is attached (review round 1). */
function attachTrailRefs(tree, p) {
  for (const nav of navsNamed(tree, X.where())) {
    for (const x of all(nav, (y) => isNode(y) && y.props.ref)) {
      const node = { focus() { p.focused.push(x); }, blur() {}, scrollIntoView() {} };
      if (typeof x.props.ref === 'function') x.props.ref(node);
      else if (x.props.ref && typeof x.props.ref === 'object') x.props.ref.current = node;
    }
  }
}
async function calm(p) {
  for (let i = 0; i < 3; i++) {
    await p.env.settle();
    await new Promise((r) => setImmediate(r));
  }
  await p.env.settle();
}
async function withExplorer(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `the page asked for an address the test does not serve: ${show(p.f.unknown)}`);
    assert(p.ref.unmatched.length === 0, `an address matched no route: ${show(p.ref.unmatched)}`);
    assert(p.handlerErrors.length === 0, `a press raised an error: ${show(p.handlerErrors.map((e) => firstLine(e && e.message)))}`);
  } finally { p.restore(); }
}

// ── reading the tree ───────────────────────────────────────────────────────────────────────────────────────────────

const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isHidden = (x) => isNode(x) && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const classes = (x) => String((x && x.props && x.props.className) || '').split(/\s+/).filter(Boolean);
function vtext(x) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x)) return '';
  return (x.children || []).map(vtext).join('');
}
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
const mains = (tree) => all(tree, (x) => isNode(x) && x.type === 'main');
const mainOf = (tree) => mains(tree)[0] || null;
const contains = (a, b) => all(a, (x) => x === b).length > 0;
function navsNamed(tree, label) { return all(tree, (x) => isNode(x) && x.type === 'nav' && x.props['aria-label'] === label); }

/** The trail: the one nav named X12, in the page's own line at the top of main (ADR tapestry-explorer-finish/0007 Decision 5). Fails with the ADR decision when there is none. */
function trailNav(p, where) {
  const navs = navsNamed(p.env.tree, X.where());
  assert(navs.length === 1, `${where}: the page holds the trail, one element nav named "${X.where()}" (X12) (${ADR} Decision 5, "The trail"); found ${navs.length}`);
  const m = mainOf(p.env.tree);
  assert(m && contains(m, navs[0]), `${where}: the trail stands in the page, inside main (ADR tapestry-explorer-finish/0007 Decision 5)`);
  return navs[0];
}
/** The trail's steps as read: its text, a hidden separator "›" between steps. */
function stepsOf(nav) {
  const out = [];
  let cur = '';
  (function go(x) {
    if (x === null || x === undefined) return;
    if (typeof x === 'string') { cur += x; return; }
    if (isHidden(x)) {
      if (flat(text(x)) === SEP) { out.push(flat(cur)); cur = ''; }
      return;
    }
    for (const c of x.children || []) go(c);
  }(nav));
  out.push(flat(cur));
  return out.filter((s) => s !== '');
}
const trailText = (p, where) => stepsOf(trailNav(p, where)).join(` ${SEP} `);
function expectTrail(p, want, where) {
  const got = trailText(p, where);
  assert(got === want, `${where}: the trail reads ${show(want)}; got ${show(got)}`);
}
function stepLink(p, name, where) {
  const nav = trailNav(p, where);
  const a = all(nav, (x) => isNode(x) && x.type === 'a').find((x) => nameOf(x) === name);
  assert(a, `${where}: the trail's step ${show(name)} is a link (${ADR} Decision 5); its links are ${show(all(nav, (x) => isNode(x) && x.type === 'a').map(nameOf))}`);
  return a;
}
async function press(p, node, what) {
  assert(node && typeof node.props.onClick === 'function', `test bug: ${what} has no onClick`);
  try { await node.props.onClick({ preventDefault() {}, stopPropagation() {}, target: {}, button: 0 }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
}
/** A tab of the graph's, in the bar's second row (ADR tapestry-explorer-finish/0007 Decision 1). */
function tabLink(p, name, where) {
  const a = all(p.env.tree, (x) => isNode(x) && classes(x).includes('explorer-context-row')).flatMap((r) => all(r, (x) => isNode(x) && x.type === 'a')).find((x) => nameOf(x) === name);
  assert(a, `${where}: the bar's second row draws a link named ${show(name)}`);
  return a;
}
/** A link of the page's content: the trail's links are read with stepLink. */
/** A tab's name without the count at its end (ADR tapestry-explorer-finish/0010 Decision 3). */
const tabName = (a) => all(a, (x) => isNode(x) && classes(x).includes('explorer-tab-words')).map((x) => flat(vtext(x)))[0];
function mainLink(p, name, where) {
  const m = mainOf(p.env.tree);
  const trail = m && navsNamed(m, X.where())[0];
  const a = m && all(m, (x) => isNode(x) && x.type === 'a').find((x) => (nameOf(x) === name || tabName(x) === name) && !(trail && contains(trail, x)));
  assert(a, `${where}: the page draws a link named ${show(name)}; its links: ${show(m ? all(m, (x) => isNode(x) && x.type === 'a').map(nameOf).slice(0, 30) : [])}`);
  return a;
}
function copyButton(p, where) {
  const m = mainOf(p.env.tree);
  const b = all(p.env.tree, (x) => isNode(x) && x.type === 'button' && [X.copy(), X.copied()].includes(nameOf(x)) && m && contains(m, x));
  assert(b.length === 1, `${where}: "Copy link" (X13) stands in the page beside the trail, inside main (ADR tapestry-explorer-finish/0007 Decision 5); found ${b.length}`);
  return b[0];
}
const here = (p) => p.router.here();
function paramsOf(p) { return Object.fromEntries(new URLSearchParams(p.router.location().search)); }
const routeParam = (...steps) => steps.join('.');
const c = (k) => `c-${k}`;
const nodePath = (k) => `/explorer/node/${k}`;
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab ? `/${tab}` : ''}`;
const at = (pathname, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return `${pathname}${qs ? `?${qs}` : ''}`;
};
const key8 = (k) => k.slice(0, 8);

// ── TR0: the harness (a guard) ─────────────────────────────────────────────────────────────────────────────────────

test('TR0 (guard): each page this suite opens draws the links it presses: dog in the Concepts table, Rover in dog\'s Elements, the JSON schema in Rover\'s "Validation nodes", the header in dog\'s Core nodes, Rover in the Nodes table', async () => {
  await withExplorer({ at: '/explorer/concepts' }, async (p) => { mainLink(p, 'dog', 'the Concepts table'); });
  await withExplorer({ at: conceptPath(K.dog, 'elements') }, async (p) => { mainLink(p, 'Rover', 'dog\'s Elements'); mainLink(p, X.elements(), 'dog\'s tabs'); });
  await withExplorer({ at: nodePath(K.rover) }, async (p) => { mainLink(p, 'JSON schema for the concept of dogs', 'Rover\'s page'); });
  await withExplorer({ at: conceptPath(K.dog, 'core') }, async (p) => { mainLink(p, 'dog', 'dog\'s Core nodes'); });
  await withExplorer({ at: conceptPath(K.tag, 'core') }, async (p) => { mainLink(p, 'tag', 'tag\'s Core nodes'); });
  await withExplorer({ at: '/explorer/nodes' }, async (p) => { mainLink(p, 'Rover', 'the Nodes table'); tabLink(p, X.nodes(), 'the graph\'s tabs'); });
});

// ── TR1–TR3: the trail goes with the reader ────────────────────────────────────────────────────────────────────────

test('TR1 [AC1]: the Concepts page reads "Whole graph › Concepts", the Nodes page "Whole graph › Nodes", the Picture page "Whole graph › Picture" and the Health Audit page "Whole graph › Health Audit"; each tab changes the last step; "Whole graph" opens the Concepts table', async () => {
  await withExplorer({ at: '/explorer/concepts' }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.concepts()), 'the Concepts page (R3-Concepts)');
    await press(p, tabLink(p, X.nodes(), 'the graph\'s tabs'), 'the tab Nodes');
    expectTrail(p, trailOfNames(X.graph(), X.nodes()), 'the tab Nodes: the last step names the table (the story\'s call)');
    await press(p, tabLink(p, X.picture(), 'the graph\'s tabs'), 'the tab Picture');
    assert(p.router.location().pathname === '/explorer/picture' && p.router.location().search === '', `the tab Picture opens /explorer/picture, with no route (${ADR} Amendment 3, item 4); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.picture()), `the Picture page reads "Whole graph › Picture", as R3-GraphPicture draws it (${ADR} Amendment 3)`);
    await press(p, tabLink(p, X.healthAudit(), 'the graph\'s tabs on the Picture page'), 'the tab Health Audit');
    assert(here(p) === '/explorer/health-audit', `the tab Health Audit opens /explorer/health-audit, with no route; at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.healthAudit()), 'the Health Audit page: the last step names the tab, as the graph\'s other tabs do');
    await press(p, tabLink(p, X.nodes(), 'the graph\'s tabs on the Health Audit page'), 'the tab Nodes');
    const graph = stepLink(p, X.graph(), 'the Nodes page');
    assert(graph.props.href === '/explorer/concepts', `"Whole graph" opens the Concepts table (${ADR} Decision 2, "A step of the trail"); got ${show(graph.props.href)}`);
    await press(p, graph, '"Whole graph"');
    assert(p.router.location().pathname === '/explorer/concepts', `"Whole graph" went to the Concepts table; at ${here(p)}`);
  });
});

test('TR2 [AC1]: rules (b), (g) and (a): dog from the Concepts table; the tab Elements changes no step; Rover from the table adds two; the step dog goes back to dog\'s overview', async () => {
  await withExplorer({ at: '/explorer/concepts' }, async (p) => {
    await press(p, mainLink(p, 'dog', 'the Concepts table'), 'dog');
    assert(here(p) === conceptPath(K.dog), `dog opens as /explorer/concept/{dog} with no route: "concepts" is left out (${ADR} Decision 1); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog'), 'dog from the Concepts table (rule b)');
    await press(p, mainLink(p, X.elements(), 'dog\'s tabs'), 'the tab Elements');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog'), 'the tab Elements changes no step (rule g)');
    await press(p, mainLink(p, 'Rover', 'dog\'s Elements'), 'Rover');
    assert(p.router.location().pathname === nodePath(K.rover), `Rover opened its page; at ${here(p)}`);
    const q = paramsOf(p);
    assert(q.route === routeParam('concepts', c(K.dog), 'elements') && q.from === K.dog, `Rover's address carries the route concepts.c-{dog}.elements and from dog (${ADR} Decision 1, "Examples"); got ${show(q)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'Rover from the Elements table: two steps, the table and the node (rule b)');
    await press(p, stepLink(p, 'dog', 'Rover\'s trail'), 'the step dog');
    assert(here(p) === conceptPath(K.dog), `the step dog opens dog's overview with no route (rule a); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog'), 'back at dog: the later steps dropped (rule a)');
  });
});

test('TR3 [AC1]: rule (i): Rover\'s validation node from "Validation nodes" adds one step, though dog\'s Core nodes lists it too', async () => {
  await withExplorer({ at: at(nodePath(K.rover), { from: K.dog, route: routeParam('concepts', c(K.dog), 'elements') }) }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'Rover with its route');
    await press(p, mainLink(p, 'JSON schema for the concept of dogs', 'Rover\'s "Validation nodes"'), 'the validation node');
    assert(p.router.location().pathname === nodePath(K.schema), `the JSON schema's page opened; at ${here(p)}`);
    assert(paramsOf(p).route === routeParam('concepts', c(K.dog), 'elements', K.rover), `its address keeps the route and adds Rover (${ADR} Decision 6); got ${show(paramsOf(p))}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover', `JSON schema ${ELLIPSIS} concept of dogs`), 'one step more (rules b and i)');
  });
});

// ── TR4–TR6: the landmark, rule (e), the middle cut ────────────────────────────────────────────────────────────────

test('TR4 [AC2]: the trail is one nav named X12 outside main; its separators are hidden; each step but the last is a link; the last is aria-current="page" and no link', async () => {
  await withExplorer({ at: at(nodePath(K.schema), { route: routeParam('concepts', c(K.dog), 'elements', K.rover) }) }, async (p) => {
    const nav = trailNav(p, 'the JSON schema\'s page');
    assert(!flat(vtext(nav)).includes(SEP), `a screen reader skips every separator: each "›" is inside an element with aria-hidden (${ADR} Decision 5); read: ${show(flat(vtext(nav)))}`);
    const links = all(nav, (x) => isNode(x) && x.type === 'a');
    assert(links.length === 5, `each step but the last is a link: Whole graph, Concepts, dog, Elements, Rover; got ${show(links.map(nameOf))}`);
    const current = all(nav, (x) => isNode(x) && x.props['aria-current'] === 'page');
    assert(current.length === 1 && current[0].type !== 'a' && !all(current[0], (x) => isNode(x) && x.type === 'a').length, `the last step is plain text with aria-current="page" (criterion 2); got ${show(current.map((x) => [x.type, nameOf(x)]))}`);
    assert(flat(vtext(current[0])) === `JSON schema ${ELLIPSIS} concept of dogs`, `the current step reads the page's name cut; got ${show(flat(vtext(current[0])))}`);
    const short = [...links, ...current].filter((x) => !classes(x).includes('explorer-trail-name'));
    assert(!short.length, `each step's name stands 44 px high: it carries explorer-trail-name, whose rule TR15 reads (${ADR} Amendment 2, item 1; R3-WordNoRoute); these do not: ${show(short.map(nameOf))}`);
  });
});

test('TR5 [AC2]: rule (e): seven steps fold to the first two, "… 2 more" and the last three; the press shows them all, through a tab and a view; a link that changes the route folds them again', async () => {
  const route = routeParam('concepts', c(K.dog), 'elements', K.rover, K.schema);
  await withExplorer({ at: at(nodePath(K.primary), { route }) }, async (p) => {
    const folded = trailOfNames(X.graph(), X.concepts(), X.more(2), 'Rover', `JSON schema ${ELLIPSIS} concept of dogs`, `primary ${ELLIPSIS} concept of dogs`);
    expectTrail(p, folded, 'the primary property after Rover\'s validation node (R3-TrailRules, rule e)');
    const nav = trailNav(p, 'the folded trail');
    const more = all(nav, (x) => isNode(x) && x.type === 'button' && flat(vtext(x)) === X.more(2));
    assert(more.length === 1, `"… 2 more" (X17) is a button inside the trail (${ADR} Decision 5); got ${more.length}`);
    await press(p, more[0], '"… 2 more"');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover', `JSON schema ${ELLIPSIS} concept of dogs`, `primary ${ELLIPSIS} concept of dogs`), 'pressed: every step shows');
    await press(p, stepLink(p, 'Rover', 'the pressed trail'), 'the step Rover');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'Rover: five steps');
    p.router.back();
    await calm(p);
    assert(here(p) === at(nodePath(K.primary), { route }), `test bug: Back returns to the primary property; at ${here(p)}`);
    expectTrail(p, folded, `Back to the pressed trail finds it folded: a press holds until the route or the page changes (${ADR} Decision 2; Amendment 2, item 2)`);
  });
  const long = routeParam('concepts', c(K.dog), 'elements', K.rover, K.schema, K.primary);
  await withExplorer({ at: at(conceptPath(K.word), { route: long }) }, async (p) => {
    const nav = trailNav(p, 'word with a route of six');
    const more = all(nav, (x) => isNode(x) && x.type === 'button');
    assert(more.length === 1 && flat(vtext(more[0])) === X.more(3), `eight steps hide three; got ${show(more.map((x) => flat(vtext(x))))}`);
    await press(p, more[0], '"… 3 more"');
    assert(p.focused.length === 1 && nameOf(p.focused[0]) === 'dog', `the press moves focus to the first step it shows, dog, once (${ADR} Amendment 2, item 3); focused ${show(p.focused.map(nameOf))}`);
    const whole = trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover', `JSON schema ${ELLIPSIS} concept of dogs`, `primary ${ELLIPSIS} concept of dogs`, 'word');
    expectTrail(p, whole, 'pressed');
    await press(p, mainLink(p, X.elements(), 'word\'s tabs'), 'the tab Elements');
    assert(p.router.location().pathname === conceptPath(K.word, 'elements') && paramsOf(p).route === long, `the tab keeps the route (rule g); at ${here(p)}`);
    expectTrail(p, whole, 'the trail stays whole through a change of tab (the story\'s call)');
    assert(p.focused.length === 1, `a change of tab moves focus no more (${ADR} Amendment 2, item 3); focused ${show(p.focused.map(nameOf))}`);
    await press(p, stepLink(p, 'Rover', 'the whole trail'), 'the step Rover');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'Rover: five steps, nothing to fold');
    await press(p, mainLink(p, 'JSON schema for the concept of dogs', 'Rover\'s card'), 'the validation node');
    await press(p, stepLink(p, X.elements(), 'the schema\'s trail'), 'the step Elements');
    assert(here(p) === conceptPath(K.dog, 'elements'), `the step Elements opens dog's Elements as it first shows (the story's call); at ${here(p)}`);
  });
});

test('TR6 [AC3]: the middle cut: a cut link keeps the whole name as its accessible name; the last step reads cut and the main heading whole; "tag › Core nodes › tag"', async () => {
  const route = routeParam('concepts', c(K.dog), 'elements', K.rover, K.schema);
  await withExplorer({ at: at(nodePath(K.primary), { route }) }, async (p) => {
    const nav = trailNav(p, 'the primary property');
    const more = all(nav, (x) => isNode(x) && x.type === 'button')[0];
    if (more) await press(p, more, '"… 2 more"');
    const schema = stepLink(p, 'JSON schema for the concept of dogs', 'the unfolded trail');
    assert(flat(vtext(schema)) === `JSON schema ${ELLIPSIS} concept of dogs`, `the link shows the cut name and is named by the whole name (criterion 3); shows ${show(flat(vtext(schema)))}`);
    const current = all(trailNav(p, 'the unfolded trail'), (x) => isNode(x) && x.props['aria-current'] === 'page')[0];
    assert(current && flat(vtext(current)) === `primary ${ELLIPSIS} concept of dogs`, `the last step reads its cut form; got ${show(current && flat(vtext(current)))}`);
    const h1 = all(mainOf(p.env.tree), (x) => isNode(x) && x.type === 'h1').map((x) => flat(vtext(x)));
    assert(h1.includes('primary property for the concept of dogs'), `the page's main heading shows the whole name; got ${show(h1)}`);
  });
  await withExplorer({ at: conceptPath(K.tag, 'core') }, async (p) => {
    await press(p, mainLink(p, 'tag', 'tag\'s Core nodes'), 'tag\'s header');
    assert(p.router.location().pathname === nodePath(K.tag) && paramsOf(p).route === routeParam('concepts', c(K.tag), 'core'), `tag's header opens as a word with the route concepts.c-{tag}.core (${ADR} Decision 1); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'tag', X.core(), 'tag'), 'the concept and its header, two steps (design call 95)');
  });
  await withExplorer({ at: nodePath(K.pmSuperset) }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'physics manuscript', X.sets(), `superset for ${ELLIPSIS} manuscripts`), 'the superset of physics manuscripts with no route');
  });
});

// ── TR7–TR8: rule (f), old addresses ───────────────────────────────────────────────────────────────────────────────

test('TR7 [AC4]: rule (f): each word page with no route reads where it sits; a concept on any tab; a node in no concept; a Nodes row opens with no route', async () => {
  const figures = [
    [K.rover, ['dog', X.elements(), 'Rover']],
    [K.decLists, ['nostrhub nip', X.elements(), 'Decentralized Lists']],
    [K.dogSuperset, ['dog', X.sets(), 'superset for the concept of dogs']],
    [K.reportsTo, ['grok bot', X.properties(), 'reportsTo']],
    [K.schema, ['dog', X.core(), `JSON schema ${ELLIPSIS} concept of dogs`]],
    [K.primary, ['dog', X.core(), `primary ${ELLIPSIS} concept of dogs`]],
    [K.is, ['irish setter', X.core(), 'irish setter']],
  ];
  for (const [k, rest] of figures) {
    await withExplorer({ at: nodePath(k) }, async (p) => {
      expectTrail(p, trailOfNames(X.graph(), X.concepts(), ...rest), `${rest[rest.length - 1]} with no route (${ADR} Decision 3; criterion 4)`);
      assert(here(p) === nodePath(k), `the address is not rewritten with rule (f)'s route (${ADR} Out of scope); at ${here(p)}`);
    });
  }
  await withExplorer({ at: nodePath(K.rover) }, async (p) => {
    assert(stepLink(p, 'dog', 'Rover with no route').props.href === conceptPath(K.dog), 'rule (f)\'s step dog opens dog\'s overview');
    assert(stepLink(p, X.elements(), 'Rover with no route').props.href === conceptPath(K.dog, 'elements'), 'and its step Elements dog\'s Elements');
  });
  await withExplorer({ at: nodePath(K.lonely) }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.nodes(), 'lonely word'), 'a node in no concept (the story\'s call)');
  });
  for (const tab of ['', 'elements', 'core']) {
    await withExplorer({ at: conceptPath(K.dog, tab) }, async (p) => {
      expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog'), `dog${tab ? `'s ${tab}` : ''} with no route`);
    });
  }
  await withExplorer({ at: '/explorer/nodes' }, async (p) => {
    await press(p, mainLink(p, 'Rover', 'the Nodes table'), 'Rover\'s row');
    assert(here(p) === nodePath(K.rover), `a row of the Nodes table opens its word with no route (B25; ${ADR} Decision 6); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'so rule (f) builds its trail');
  });
});

test('TR8 [AC5]: every old address opens as before, unchanged, with rule (f)\'s trail; a from naming no concept of the word is rewritten alone, the route kept', async () => {
  const olds = [
    ['/explorer/concepts?filter=dog&dir=desc', [X.graph(), X.concepts()]],
    ['/explorer/nodes?filter=word', [X.graph(), X.nodes()]],
    [`${conceptPath(K.dog, 'elements')}?filter=Ro&dir=desc`, [X.graph(), X.concepts(), 'dog']],
    [conceptPath(K.dog, 'core'), [X.graph(), X.concepts(), 'dog']],
    [`${nodePath(K.rover)}?from=${K.dog}`, [X.graph(), X.concepts(), 'dog', X.elements(), 'Rover']],
  ];
  for (const [addr, steps] of olds) {
    await withExplorer({ at: addr }, async (p) => {
      expectTrail(p, trailOfNames(...steps), `the old address ${addr}`);
      const want = new URL(addr, 'https://x');
      const got = p.router.location();
      assert(got.pathname === want.pathname && show([...new URLSearchParams(got.search)].sort()) === show([...want.searchParams].sort()), `the old address ${addr} opens unchanged (Q1); at ${here(p)}`);
    });
  }
  const route = routeParam('concepts', c(K.dog), 'elements');
  await withExplorer({ at: at(nodePath(K.rover), { from: K.tag, route }) }, async (p) => {
    const q = paramsOf(p);
    assert(q.from === K.dog && q.route === route, `a from that names no concept of Rover becomes the first, and the route stays (${ADR} Decision 6, WordPage's rewrite); got ${show(q)}`);
    assert(p.router.navs.some((n) => n.replace), 'the rewrite replaces the entry, as story 5 built it');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'the trail is the route\'s');
  });
});

// ── TR9–TR10: "Copy link" and Back ─────────────────────────────────────────────────────────────────────────────────

test('TR9 [AC6]: "Copy link" puts the whole address on the clipboard and reads X14 for two seconds; X15 when the browser refuses or has no clipboard, until the next press or another page; the copied address opens the same page, view and trail', async () => {
  const route = routeParam('concepts', c(K.dog), 'elements', K.rover);
  const start = at(conceptPath(K.word, 'elements'), { filter: 'step', dir: 'desc', route });
  let copied = null;
  await withExplorer({ at: start }, async (p) => {
    const b = copyButton(p, 'word\'s Elements');
    assert(b.type === 'button' && b.props['data-ds'] === undefined && classes(b).includes('explorer-text-control') && classes(b).includes('body-small'), `"Copy link" is a text control, 44 px high with no ground and no edge: a button with explorer-text-control and body-small, not the design system's Button (B1, item 5; ${ADR} Amendment 2, item 1); got ${show({ type: b.type, ds: b.props['data-ds'], className: b.props.className })}`);
    assert(nameOf(b) === X.copy(), `it reads X13 "${X.copy()}"; got ${show(nameOf(b))}`);
    await press(p, b, '"Copy link"');
    copied = p.clipboard.writes[0];
    assert(p.clipboard.writes.length === 1 && copied === `https://${HOST}${here(p)}`, `the screen's whole address goes on the clipboard (criterion 6); wrote ${show(p.clipboard.writes)}, at https://${HOST}${here(p)}`);
    assert(nameOf(copyButton(p, 'after the press')) === X.copied(), `the button reads X14 "${X.copied()}"; got ${show(nameOf(copyButton(p, 'after the press')))}`);
    assert([...p.timers.parked.values()].some((t) => t.ms === 2000), `"Copied" stands for two seconds: a timer of 2,000 ms; parked ${show([...p.timers.parked.values()].map((t) => t.ms))}`);
    p.timers.fire(2000);
    await calm(p);
    assert(nameOf(copyButton(p, 'two seconds later')) === X.copy(), `two seconds later it reads X13 again; got ${show(nameOf(copyButton(p, 'two seconds later')))}`);
    p.clipboard.mode = 'refuse';
    await press(p, copyButton(p, 'before a refusal'), '"Copy link"');
    const refusedText = () => all(p.env.tree, (x) => isNode(x) && flat(vtext(x)) === X.refused()).length > 0;
    assert(refusedText(), `when the browser refuses, X15 "${X.refused()}" stands beside the button (criterion 6)`);
    await press(p, mainLink(p, X.sets(), 'word\'s tabs'), 'the tab Sets');
    assert(!refusedText(), `X15 goes when the address changes (${ADR} Decision 5; the story's call)`);
    p.router.back();
    await calm(p);
    assert(here(p) === start, `test bug: Back returns to word's Elements; at ${here(p)}`);
    assert(!refusedText(), `X15 stays gone on Back to the address it was refused at: it stands "until the next press or until the address changes" (${ADR} Decision 5; Amendment 2, item 4)`);
    await press(p, copyButton(p, 'back on Elements'), '"Copy link"');
    assert(refusedText(), 'refused again');
    p.clipboard.mode = 'ok';
    await press(p, copyButton(p, 'after a refusal'), '"Copy link"');
    assert(!refusedText(), 'X15 goes on the next press that copies');
  });
  await withExplorer({ at: new URL(copied).pathname + new URL(copied).search }, async (p) => {
    assert(`https://${HOST}${here(p)}` === copied, `the copied address opens as itself; at ${here(p)}`);
    const q = paramsOf(p);
    assert(q.filter === 'step' && q.dir === 'desc' && q.route === route && p.router.location().pathname === conceptPath(K.word, 'elements'), `the same page, tab, filter, sort and route (criterion 6); got ${show(q)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover', 'word'), 'the same trail, its names read for a new window');
  });
  await withExplorer({ at: nodePath(K.rover), noClipboard: true }, async (p) => {
    await press(p, copyButton(p, 'with no clipboard'), '"Copy link"');
    assert(all(p.env.tree, (x) => isNode(x) && flat(vtext(x)) === X.refused()).length > 0, 'a browser with no clipboard shows X15');
  });
});

test('TR10 [AC6]: the browser\'s Back returns to the address before, trail included; a change of tab adds a history entry', async () => {
  await withExplorer({ at: conceptPath(K.dog) }, async (p) => {
    await press(p, mainLink(p, X.elements(), 'dog\'s tabs'), 'the tab Elements');
    assert(p.router.at === 1 && p.router.location().pathname === conceptPath(K.dog, 'elements'), `a change of tab adds a history entry (criterion 6); entries ${show(p.router.entries.map((e) => e.path))}, at ${p.router.at}`);
    await press(p, mainLink(p, 'Rover', 'dog\'s Elements'), 'Rover');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'Rover');
    p.router.back();
    await calm(p);
    assert(here(p) === conceptPath(K.dog, 'elements'), `Back returns to dog's Elements; at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog'), 'with its trail');
    p.router.back();
    await calm(p);
    assert(here(p) === conceptPath(K.dog), `Back again: dog's overview; at ${here(p)}`);
  });
});

// ── TR11–TR12: twelve steps, and steps that are gone ───────────────────────────────────────────────────────────────

test('TR11 [AC7]: a route of eleven shows X18 in place of the steps not kept, and the press of the fold focuses it; a link from a trail of twelve keeps the first two and the last ten', async () => {
  const eleven = routeParam('concepts', c(K.dog), 'elements', ...STEPS.slice(0, 8));
  await withExplorer({ at: at(nodePath(STEPS[8]), { route: eleven }) }, async (p) => {
    const nav = trailNav(p, 'a route of eleven');
    const more = all(nav, (x) => isNode(x) && x.type === 'button')[0];
    assert(more, 'twelve steps fold (rule e)');
    await press(p, more, 'the fold');
    const steps = stepsOf(trailNav(p, 'unfolded'));
    const kept = [X.graph(), X.concepts(), X.notKept(), X.elements(), ...STEPS.slice(0, 8).map((_, i) => `step node ${i + 1}`), 'step node 9'];
    assert(show(steps) === show(kept), `the trail keeps "Whole graph", "Concepts", then X18, then the last ten (${ADR} Decision 2, "Twelve steps"; criterion 7); got ${show(steps)}`);
    const marker = all(trailNav(p, 'unfolded'), (x) => isNode(x) && flat(vtext(x)) === X.notKept());
    assert(marker.length && marker.every((x) => x.type !== 'a' && !all(x, (y) => isNode(y) && y.type === 'a').length), 'X18 is plain text, no link');
    // The fold counts no marker as a step, so X18 is the first step the press shows (review round 2, Non-blocking 1).
    const x18 = all(trailNav(p, 'unfolded'), (x) => isNode(x) && classes(x).includes('explorer-trail-name') && flat(vtext(x)) === X.notKept());
    assert(x18.length === 1 && x18[0].type === 'span' && x18[0].props.tabIndex === -1, `X18 stands 44 px high as every step does, and can take focus: a span with explorer-trail-name and tabIndex -1 (${ADR} Amendment 2, items 1 and 3); got ${show(x18.map((x) => ({ type: x.type, className: x.props.className, tabIndex: x.props.tabIndex })))}`);
    assert(p.focused.length === 1 && p.focused[0].type === 'span' && flat(vtext(p.focused[0])) === X.notKept(), `the press moves focus to X18, the first step it shows, once (${ADR} Amendment 2, item 3); focused ${show(p.focused.map((x) => [x.type, flat(vtext(x))]))}`);
  });
  const ten = routeParam('concepts', c(K.dog), 'elements', K.rover, ...STEPS.slice(0, 6));
  await withExplorer({ at: at(nodePath(K.rover), { route: ten }) }, async (p) => {
    const a = mainLink(p, 'JSON schema for the concept of dogs', 'Rover\'s card');
    const r = new URLSearchParams(new URL(a.props.href, 'https://x').search).get('route') || '';
    const want = ['concepts', '~', 'elements', K.rover, ...STEPS.slice(0, 6), K.rover];
    assert(show(r.split('.')) === show(want), `a link from a trail of twelve keeps "concepts", the marker and the last nine of its route (criterion 7); got ${show(r)}`);
  });
});

test('TR12 [AC7]: a step whose node is gone shows X18 in its place, a concept\'s table with it; the address is not rewritten', async () => {
  const route = routeParam('concepts', c(K.dog), 'elements', K.gone);
  await withExplorer({ at: at(nodePath(K.schema), { route }) }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), X.notKept(), `JSON schema ${ELLIPSIS} concept of dogs`), 'a gone node (criterion 7)');
    assert(paramsOf(p).route === route, `the address is not rewritten (${ADR} Decision 2); got ${show(paramsOf(p))}`);
  });
  const route2 = routeParam('concepts', c(K.goneConcept), 'elements', K.rover);
  await withExplorer({ at: at(nodePath(K.schema), { route: route2 }) }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), X.notKept(), 'Rover', `JSON schema ${ELLIPSIS} concept of dogs`), 'a gone concept takes its Elements step with it (the story\'s call)');
  });
});

// ── TR13: each part's states ───────────────────────────────────────────────────────────────────────────────────────

test('TR13 [AC8]: the context row while the page reads; the page\'s key cut to 8 until rule (f) is known and when its read fails; route names as keys while read and on failure; a link\'s name before its page reads; X49 reads "Whole graph"; no context row during the role check or on a refusal', async () => {
  const held = hold();
  await withExplorer({ at: nodePath(K.rover), answers: { 'list-validation-nodes': () => held } }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), key8(K.rover)), 'while the word page reads: "Whole graph" and its key cut to 8 (B34; the story\'s call)');
    const currentOf = () => all(trailNav(p, 'the word page'), (x) => isNode(x) && x.props['aria-current'] === 'page')[0];
    assert(classes(currentOf()).includes('mono'), `the page's key cut to 8 is set in mono (B1, "Empty / loading / error"; ${ADR} Amendment 2, item 5); got ${show(currentOf() && currentOf().props.className)}`);
    copyButton(p, 'while the page reads');
    held.release(defaultAnswer(p.G, { op: 'list-validation-nodes', query: new URLSearchParams({ node: K.rover }) }));
    await calm(p);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'once it answers, rule (f)');
    assert(!classes(currentOf()).includes('mono'), `once its name arrives, the step is in the body font; got ${show(currentOf().props.className)}`);
  });
  await withExplorer({ at: nodePath(K.rover), answers: { 'list-validation-nodes': R500 } }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), key8(K.rover)), 'its read fails: the key stays (B34)');
  });
  const route = routeParam('concepts', c(K.dog), 'elements', K.rover);
  const names = hold();
  await withExplorer({ at: at(nodePath(K.schema), { route }), answers: { resolve: () => names } }, async (p) => {
    const steps = stepsOf(trailNav(p, 'while the names read'));
    assert(steps.includes(key8(K.dog)) && steps.includes(key8(K.rover)), `a step whose name has not arrived shows its key cut to 8 (criterion 8); got ${show(steps)}`);
    // Every key of this suite starts 00000000, and the schema's own read names dog through its place, so the key
    // shown is Rover's: a link whose text is 00000000 shows a key, and no other link does.
    const linksNow = all(trailNav(p, 'while the names read'), (x) => isNode(x) && x.type === 'a');
    const keyShown = (x) => flat(vtext(x)) === key8(K.rover);
    const wrongFont = linksNow.filter((x) => classes(x).includes('mono') !== keyShown(x));
    assert(linksNow.some(keyShown) && !wrongFont.length, `each step whose name has not arrived shows its key in mono, and no named step does (B1, "Empty / loading / error"; ${ADR} Amendment 2, item 5); got ${show(linksNow.map((x) => [flat(vtext(x)), x.props.className]))}`);
    names.release(R500);
    await calm(p);
    const after = stepsOf(trailNav(p, 'the names read failed'));
    assert(after.includes(key8(K.dog)) && after.includes(key8(K.rover)) && !after.includes(X.notKept()), `the keys stay when the names can't be read, and no step drops (${ADR} Decision 4); got ${show(after)}`);
  });
  const page = hold();
  await withExplorer({ at: conceptPath(K.dog, 'elements'), answers: { 'list-validation-nodes': () => page } }, async (p) => {
    await press(p, mainLink(p, 'Rover', 'dog\'s Elements'), 'Rover');
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), `the new step shows the name its link brought while the page reads (${ADR} Decision 4; R3-LoadingWord)`);
    page.release(R500);
    await calm(p);
  });
  await withExplorer({ at: nodePath(K.gone) }, async (p) => {
    assert(all(mainOf(p.env.tree), (x) => isNode(x) && flat(vtext(x)) === X.notFound()).length, 'test bug: X49 shows for a key no node has');
    expectTrail(p, X.graph(), 'a page whose node the graph does not hold reads "Whole graph" (R3-NotFound; the story\'s call)');
  });
  const check = hold();
  await withExplorer({ at: nodePath(K.rover), role: () => check }, async (p) => {
    assert(navsNamed(p.env.tree, X.where()).length === 0, 'no context row while the role check runs (B2)');
    check.release({ __status: 200, body: ROLE.owner });
    await calm(p);
    trailNav(p, 'once the check lets the owner in');
  });
  await withExplorer({ at: nodePath(K.rover), role: ROLE.guest }, async (p) => {
    assert(navsNamed(p.env.tree, X.where()).length === 0, `a refusal shows no context row (B2; ${ADR} Decision 5)`);
    assert(!all(p.env.tree, (x) => isNode(x) && x.type === 'button' && nameOf(x) === X.copy()).length, 'and no "Copy link"');
  });
});

// ── TR14: every link through the trail ─────────────────────────────────────────────────────────────────────────────

test('TR14: every link of Decision 6 goes through useTrailLinks, and none spells an address with conceptPath or nodePath', () => {
  const files = ['ConceptsTable.jsx', 'Parts.jsx', 'ConceptOverview.jsx', 'Tabs.jsx', 'ElementsTable.jsx', 'CoreNodesTable.jsx', 'PropertiesTable.jsx', 'RelationshipsTable.jsx', 'ValidationNodes.jsx', 'NodesTable.jsx'];
  const bad = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(EXPLORER, f), 'utf8');
    if (!/\buseTrailLinks\b/.test(src)) bad.push(`${f} does not use useTrailLinks`);
    if (/\b(conceptPath|nodePath)\s*\(/.test(src)) bad.push(`${f} calls conceptPath or nodePath`);
  }
  assert(fs.existsSync(path.join(EXPLORER, 'useTrail.js')), `ui/src/pages/explorer/useTrail.js does not exist (${ADR} Decision 5, Implementation notes)`);
  assert(!bad.length, `every link to a concept or a node goes through the trail, useTrailLinks the one way (${ADR} Decision 6; Consequences): ${bad.join('; ')}`);
});

// ── TR15: the context row's looks ──────────────────────────────────────────────────────────────────────────────────

test('TR15: the page line\'s looks: each step\'s name 44 px high, the line\'s items 8 px apart, the list\'s steps 4 px apart, and every font weight in explorer.css a token (Amendment 2, item 1; R3-WordNoRoute)', () => {
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8');
  const own = fs.readFileSync(path.join(EXPLORER, 'explorer-own-tokens.css'), 'utf8');
  assert(/--control-h:\s*44px;/.test(own), 'test bug: explorer-own-tokens.css sets --control-h to 44px');
  const ruleOf = (cls) => {
    const m = css.match(new RegExp(`(^|\\n)\\.explorer \\.${cls}\\s*\\{([^}]*)\\}`));
    return m ? Object.fromEntries(m[2].split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), flat(d.slice(d.indexOf(':') + 1))])) : null;
  };
  const want = [
    ['explorer-trail-name', 'min-height', 'var(--control-h)', 'each step\'s name stands 44 px high, as each step of R3-WordNoRoute does (rule 18)'],
    ['explorer-page-line', 'gap', '0 var(--space-2)', 'the line\'s items stand 8 px apart (B1)'],
    ['explorer-trail-list', 'gap', '0 var(--space-1)', 'the list\'s steps stand 4 px apart across, as R3-WordNoRoute\'s list does'],
    ['explorer-trail-step', 'gap', 'var(--space-1)', 'a separator stands 4 px from its name, as in R3-WordNoRoute'],
  ];
  const wrong = want.map(([cls, prop, value, why]) => {
    const rule = ruleOf(cls);
    return rule && rule[prop] === value ? null : `.explorer .${cls} { ${prop}: ${value} }: ${why}; got ${rule ? show(rule[prop]) : 'no such rule'}`;
  }).filter(Boolean);
  assert(!wrong.length, `the context row is drawn as B1 and R3-WordNoRoute draw it (${ADR} Amendment 2, item 1): ${wrong.join('; ')}`);
  const raw = [...css.matchAll(/font-weight:\s*([^;]+);/g)].map((m) => flat(m[1])).filter((v) => !/^var\(--font-weight-[a-z]+\)$/.test(v));
  assert(!raw.length, `every font weight in explorer.css is a token, var(--font-weight-…); got ${show(raw)}`);
});

// ── tapestry-explorer-connections #2: opening a node from its tapestryKey, and Not found (ADR 0005) ───────────────

const ADR2 = 'ADR tapestry-explorer-connections/0005';
const SAMPLE = '0a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const UNAUTH = { success: true, classification: 'unauthenticated' };
const fillIn = (s, values) => Object.entries(values).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v), s);
const X2 = {
  x22: () => fillIn(word('X22'), { host: HOST }), x24start: () => word('X24').split('{')[0], x25: () => word('X25'),
  x26: () => fillIn(word('X26'), { host: HOST }), x27: () => word('X27'), signIn: () => word('X28'),
  x50: (k) => fillIn(word('X50'), { tapestryKey: k }), check: () => word('X51', 0), search: () => word('X51', 1), toConcepts: () => word('X51', 2),
  reading: () => fillIn(word('X85', 3), { name: 'this word' }), failed: () => fillIn(word('X43'), { name: 'this word' }), tryAgain: () => word('X33', 0),
};
// The suite's keys are digits only, so a key in capital letters needs a word whose key holds letters: Rex, an element
// of dog. GONE2 holds letters too and names no node.
const REX = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const GONE2 = 'deadbeef-cafe-4bad-8f00-0000000abcde';
function graphWithRex() {
  const G = makeGraph();
  const dog = { tapestryKey: K.dog, name: 'dog' };
  G.words.set(REX, { key: REX, name: 'Rex', concepts: [dog, { tapestryKey: K.word, name: 'word' }], schemas: [], place: { as: 'element', concept: dog } });
  return G;
}
const graphReads = (p) => p.f.calls.length;
const textIn = (scope, s) => all(scope, (x) => isNode(x) && flat(vtext(x)) === s).length > 0;
const anyText = (scope, s) => flat(vtext(scope)).includes(s);
function cssRule(cls) {
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8');
  const m = css.match(new RegExp(`(^|\\n)\\.explorer \\.${cls}\\s*\\{([^}]*)\\}`));
  return m ? Object.fromEntries(m[2].split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), flat(d.slice(d.indexOf(':') + 1))])) : null;
}
/**
 * The not-found card of P14, as R3-NotFound draws it and ADR 0005 Decision 3 builds it: in main, one design-system
 * Card holding, in order and nothing else, the page's one heading X49 set in body, X50 with the key in mono, X51's first
 * string, "Search the whole graph" (X51[1], added by tapestry-explorer-search-tapestries #1), and the link "Go to Concepts"
 * to the plain Concepts path. The trail reads "Whole graph" as the current page, with no link, and "Copy link" stands beside it.
 */
function expectNoNodeCard(p, key, where) {
  const m = mainOf(p.env.tree);
  assert(m, `${where}: the page has a main area`);
  const h1s = all(m, (x) => isNode(x) && x.type === 'h1');
  assert(h1s.length === 1 && flat(vtext(h1s[0])) === X.notFound(), `${where}: the page's one heading reads X49 ${show(X.notFound())} (criterion 3); got ${show(h1s.map((x) => flat(vtext(x))))}`);
  const cards = all(m, (x) => isNode(x) && x.props['data-ds'] === 'Card' && contains(x, h1s[0]));
  assert(cards.length >= 1, `${where}: the title stands in a design-system Card, as R3-NotFound draws P14 (${ADR2} Decision 3); it stands in no Card`);
  const card = cards[cards.length - 1];
  assert(classes(h1s[0]).includes('body') && !classes(h1s[0]).includes('h2'), `${where}: the title is set in body, as R3-NotFound sets it, not in the refusal's h2 (Decision 3); got ${show(h1s[0].props.className)}`);
  const want = [X.notFound(), X2.x50(key), X2.check(), X2.search(), X2.toConcepts()];
  assert(flat(vtext(card)) === flat(want.join('')), `${where}: the card holds X49, X50 naming ${show(key)}, X51's first string, "${X2.search()}", and "Go to Concepts", in that order and nothing else: no kind line, no tabs (criterion 3); got ${show(flat(vtext(card)))}`);
  const whereLine = all(m, (x) => isNode(x) && classes(x).includes('explorer-page-line'))[0];
  assert(whereLine && flat(vtext(m)) === flat(vtext(whereLine) + vtext(card)), `${where}: under the line that says where the page is, main holds the card alone (criterion 3: "nothing else"); main reads ${show(flat(vtext(m)))}`);
  const line = all(card, (x) => isNode(x) && flat(vtext(x)) === X2.x50(key)).pop();
  const mono = line && all(line, (x) => isNode(x) && classes(x).includes('mono') && flat(vtext(x)) === key);
  assert(mono && mono.length === 1, `${where}: X50 sets the key ${show(key)} in mono (criterion 3; Decision 3)`);
  const wraps = classes(mono[0]).some((cls) => { const r = cssRule(cls); return r && r['overflow-wrap'] === 'anywhere'; });
  assert(wraps, `${where}: a long key or held text wraps: one of the key's classes has a rule in explorer.css with overflow-wrap: anywhere (Decision 3); its classes ${show(mono[0].props.className)}`);
  const links = all(card, (x) => isNode(x) && x.type === 'a');
  assert(links.length === 1 && nameOf(links[0]) === X2.toConcepts() && links[0].props.href === '/explorer/concepts', `${where}: the card's one link is "${X2.toConcepts()}" to /explorer/concepts, its plain path (Decision 3); got ${show(links.map((x) => [nameOf(x), x.props.href]))}`);
  const tall = classes(links[0]).some((cls) => { const r = cssRule(cls); return r && r.display === 'inline-flex' && [r.height, r['min-height']].includes('var(--control-h)'); });
  assert(tall, `${where}: the link stands 44 px high, inline-flex, as R3-NotFound draws each link: one of its classes has a rule in explorer.css with display: inline-flex and a height of var(--control-h) (Decision 3); its classes ${show(links[0].props.className)}`);
  const block = all(card, (x) => isNode(x) && classes(x).includes('explorer-no-node') && contains(x, h1s[0]))[0];
  const r = cssRule('explorer-no-node');
  assert(block && r && r['align-items'] === 'flex-start', `${where}: the lines stand in the block .explorer-no-node, whose rule sets align-items: flex-start (Decision 3; Implementation notes); block ${block ? 'found' : 'missing'}, rule ${show(r)}`);
  expectTrail(p, X.graph(), `${where}: the trail`);
  const nav = trailNav(p, where);
  const cur = all(nav, (x) => isNode(x) && x.props['aria-current'] === 'page');
  assert(cur.length === 1 && flat(vtext(cur[0])) === X.graph() && all(nav, (x) => isNode(x) && x.type === 'a').length === 0, `${where}: "Whole graph" is plain text that tells assistive technology it is the current page (criterion 3)`);
  copyButton(p, where);
}

test('NK0 (guard): the fake graph answers no node for R3-NotFound\'s sample key, so X49 shows today; the stand-in router takes an address typed after the page opened', async () => {
  await withExplorer({ at: nodePath(SAMPLE) }, async (p) => {
    assert(textIn(mainOf(p.env.tree), X.notFound()), 'test bug: the sample key names no node in the fake graph, and the page shows X49');
  });
  await withExplorer({ at: '/explorer/concepts' }, async (p) => {
    p.router.go(nodePath(K.rover));
    await calm(p);
    assert(here(p) === nodePath(K.rover) && anyText(mainOf(p.env.tree), 'Rover'), 'test bug: an address typed after the page opened opens its page');
    p.router.back();
    await calm(p);
    assert(here(p) === '/explorer/concepts', 'test bug: Back returns to the Concepts table');
  });
});

test('NK1 [AC1]: a node\'s short address opens its page with no route: the trail of rule (f) for each of the story\'s four check figures, the address kept as it came, one page read with that key', async () => {
  const figures = [
    [K.rover, ['dog', X.elements(), 'Rover'], 'Rover, an element'],
    [K.dogSuperset, ['dog', X.sets(), 'superset for the concept of dogs'], 'superset for the concept of dogs'],
    [K.reportsTo, ['grok bot', X.properties(), 'reportsTo'], 'reportsTo, a property'],
    [K.schema, ['dog', X.core(), `JSON schema ${ELLIPSIS} concept of dogs`], 'JSON schema for the concept of dogs'],
  ];
  for (const [k, rest, what] of figures) {
    await withExplorer({ at: nodePath(k) }, async (p) => {
      expectTrail(p, trailOfNames(X.graph(), X.concepts(), ...rest), `${what} by its short address (criterion 1; B13 rule f)`);
      assert(here(p) === nodePath(k) && p.router.navs.length === 0, `${what}: the browser keeps the short address, with no route added (criterion 1); at ${here(p)}, navigations ${show(p.router.navs)}`);
      const page = p.f.calls.filter((x) => x.op === 'list-validation-nodes');
      assert(page.length === 1 && page[0].query.get('node') === k, `${what}: one page read, for the key the address names (${ADR2} Decision 2, "open"); got ${show(page.map((x) => x.url))}`);
    });
  }
});

test('NK2 [AC2]: the refusal for a short address shows no name of its node and reads nothing of the graph; signed out, X26, X27 and "Sign in", then the same address opens the same node after sign-in', async () => {
  await withExplorer({ at: nodePath(K.rover), role: ROLE.guest }, async (p) => {
    const tree = p.env.tree;
    assert(textIn(tree, X2.x22()) && textIn(tree, X2.x25()) && all(tree, (x) => isNode(x) && flat(vtext(x)).startsWith(X2.x24start())).length > 0, `signed in as neither: the refusal X22, X24 and X25 shows, so the role check ran (P13; criterion 2)`);
    assert(navsNamed(tree, X.where()).length === 0, 'and no context row (B2)');
    assert(!anyText(tree, 'Rover') && !anyText(tree, key8(K.rover)), `and no name of the node, nor its key cut to 8 (criterion 2)`);
    assert(graphReads(p) === 0, `and no read of the graph leaves the page (criterion 2); got ${show(p.f.calls.map((x) => x.op))}`);
  });
  let who = 'out';
  const role = () => ({ __status: 200, body: who === 'out' ? UNAUTH : ROLE.owner });
  await withExplorer({ at: nodePath(K.rover), role }, async (p) => {
    const tree = p.env.tree;
    assert(textIn(tree, X2.x26()) && textIn(tree, X2.x27()), `signed out: X26 ${show(X2.x26())} and X27 show (criterion 2)`);
    const b = all(mainOf(tree) || tree, (x) => isNode(x) && x.type === 'button' && flat(vtext(x)) === X2.signIn());
    assert(b.length === 1, `signed out: one button "${X2.signIn()}" (X28)`);
    assert(!anyText(tree, 'Rover') && graphReads(p) === 0, `signed out: no name of the node and no read of the graph; reads ${show(p.f.calls.map((x) => x.op))}`);
    who = 'owner';
    await press(p, b[0], `"${X2.signIn()}"`);
    assert(here(p) === nodePath(K.rover), `the sign-in keeps the address (criterion 2: "the same address"); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'after sign-in, the same node with its trail (criterion 2)');
    assert(all(mainOf(p.env.tree), (x) => isNode(x) && x.type === 'h1' && flat(vtext(x)) === 'Rover').length === 1, 'and Rover\'s page');
  });
});

test('NK3 [AC3]: a short address whose key names no node shows the card of P14: X49 in body, X50 with the key in mono, X51\'s first string and "Go to Concepts", nothing else; the trail "Whole graph" and "Copy link"; the link opens the Concepts table', async () => {
  for (const k of [SAMPLE, K.gone]) {
    await withExplorer({ at: nodePath(k) }, async (p) => {
      expectNoNodeCard(p, k, `the key ${k}`);
      assert(!all(p.env.tree, (x) => isNode(x) && classes(x).includes('explorer-refusal')).length, 'the card is no longer drawn in the refusal\'s look (story, Background; Decision 3)');
    });
  }
  await withExplorer({ at: nodePath(SAMPLE) }, async (p) => {
    const a = all(mainOf(p.env.tree), (x) => isNode(x) && x.type === 'a' && nameOf(x) === X2.toConcepts())[0];
    await press(p, a, `"${X2.toConcepts()}"`);
    assert(here(p) === '/explorer/concepts', `"${X2.toConcepts()}" opens the Concepts table of the whole graph, its plain path (criterion 3); at ${here(p)}`);
  });
});

test('NK4 [AC4]: a kept address whose own node is gone opens the card with that key and the trail "Whole graph": a word page with and without a route and a from; a concept page on any tab, with and without a route', async () => {
  const route = routeParam('concepts', c(K.dog), 'elements');
  const addresses = [
    [at(nodePath(K.gone), { route, from: K.dog }), K.gone, 'a word page with a route and a from'],
    [at(nodePath(K.gone), { from: K.dog }), K.gone, 'a word page with a from'],
    [at(nodePath(K.gone), { route }), K.gone, 'a word page with a route'],
    [conceptPath(K.goneConcept), K.goneConcept, 'a concept\'s overview'],
    [at(conceptPath(K.goneConcept, 'elements'), { route: 'concepts' }), K.goneConcept, 'a concept\'s Elements with a route'],
    [at(conceptPath(K.goneConcept, 'core'), { route: 'concepts' }), K.goneConcept, 'a concept\'s Core nodes with a route'],
    [conceptPath(K.goneConcept, 'relationships'), K.goneConcept, 'a concept\'s Relationships'],
  ];
  for (const [address, k, what] of addresses) {
    await withExplorer({ at: address }, async (p) => {
      expectNoNodeCard(p, k, `${what} (${address})`);
      assert(here(p) === address, `${what}: the address is not rewritten (criterion 4); at ${here(p)}`);
    });
  }
});

test('NK5 [AC5]: one tapestryKey in a mangled node address opens the node at its short address, the key in small letters, with no route; Back skips the address as it arrived; no key or two keys show the card naming what the address held, with no read; a single segment with no key keeps today\'s read and card', async () => {
  const up = REX.toUpperCase();
  const mangled = [
    `${REX}.`, up, `${REX.slice(0, 9)}${up.slice(9)}`, `"${REX}"`, `<${REX}>`, `%20${REX}%20`, `(${REX}),`,
    `${REX}/more`, `x/${REX}`, `${up}/more/x`, `${REX}/${up}`,
    `${REX}.?route=${routeParam('concepts', c(K.dog), 'elements')}&from=${K.dog}`,
    `%3C${REX}%3E%`,
  ];
  for (const rest of mangled) {
    await withExplorer({ at: '/explorer/concepts', graph: graphWithRex() }, async (p) => {
      p.router.go(`/explorer/node/${rest}`);
      await calm(p);
      assert(here(p) === nodePath(REX), `${show(rest)}: the browser shows the node's short address, the key in small letters, no route and no from (criterion 5; ${ADR2} Decision 2); at ${here(p)}`);
      const last = p.router.navs[p.router.navs.length - 1];
      assert(last && last.replace === true && last.to === nodePath(REX), `${show(rest)}: the move replaces the address as it arrived (Decision 2, <Navigate replace>); navigations ${show(p.router.navs)}`);
      expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rex'), `${show(rest)}: Rex opens with the trail of rule (f)`);
      p.router.back();
      await calm(p);
      assert(here(p) === '/explorer/concepts', `${show(rest)}: Back does not return to the address as it arrived (criterion 5); at ${here(p)}`);
    });
  }
  for (const prefix of ['/Explorer/Node/', '/explorer/NODE/', '/explor%65r/node/']) {
    await withExplorer({ at: '/explorer/concepts', graph: graphWithRex() }, async (p) => {
      p.router.go(`${prefix}${REX}`);
      await calm(p);
      assert(here(p) === nodePath(REX), `${show(prefix)}: a key under a prefix written otherwise than explorer/node moves to the short address, whose trail and "Copy link" read it (${ADR2} Amendment 2, item 2); at ${here(p)}`);
      const last = p.router.navs[p.router.navs.length - 1];
      assert(last && last.replace === true, `${show(prefix)}: by a replace; navigations ${show(p.router.navs)}`);
      expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rex'), `${show(prefix)}: Rex opens with the trail of rule (f)`);
    });
  }
  await withExplorer({ at: `/explorer/node/${GONE2.toUpperCase()}.` }, async (p) => {
    assert(here(p) === nodePath(GONE2), `a mangled key that names nothing moves to its short address too; at ${here(p)}`);
    expectNoNodeCard(p, GONE2, 'a mangled key that names nothing (criterion 5: "The page names the key", in small letters)');
  });
  for (const query of [{}, { route: 'concepts' }]) {
    await withExplorer({ at: at(`/explorer/node/${GONE2}/more`, query) }, async (p) => {
      const want = at(nodePath(GONE2), query);
      assert(here(p) === want, `${show(at('{gone key}/more', query))}: more path after a key written so that names nothing moves to the short address, its query kept, as for a word (${ADR2} Amendment 3, item 2, review round 4); at ${here(p)}`);
      const first = p.router.navs[0];
      assert(first && first.replace === true && first.to === want, `the move is the first navigation, by a replace, so Back skips what arrived; navigations ${show(p.router.navs)}`);
      expectNoNodeCard(p, GONE2, 'then the card names the key, and "Copy link" copies the short address');
    });
  }
  const held = [
    ['hello/world', 'hello/world'],
    [`${K.rover}/${K.dog}`, `${K.rover}/${K.dog}`],
    [`${K.rover},${K.dog}`, `${K.rover},${K.dog}`],
    [`${K.rover}.${K.dog}`, `${K.rover}.${K.dog}`],
    [`a%20b/${K.rover}${K.dog}`, `a b/${K.rover}${K.dog}`],
  ];
  for (const [rest, text0] of held) {
    await withExplorer({ at: `/explorer/node/${rest}` }, async (p) => {
      expectNoNodeCard(p, text0, `${show(rest)}: no key, or two (criterion 5: "X50 names that part as the address held it")`);
      assert(graphReads(p) === 0, `${show(rest)}: no read, since no one key can name a node (Decision 2, "none"); got ${show(p.f.calls.map((x) => x.op))}`);
      assert(here(p) === `/explorer/node/${rest}`.replace(/ /g, '%20') && p.router.navs.length === 0, `${show(rest)}: the address stays as it arrived; at ${here(p)}`);
    });
  }
  await withExplorer({ at: '/explorer/node/hello' }, async (p) => {
    expectNoNodeCard(p, 'hello', 'a single segment with no key (Amendment 1: the read, then the card)');
  });
  await withExplorer({ at: at(nodePath(K.rover), { route: 'zzz' }) }, async (p) => {
    expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), 'a route the Explorer cannot read: the node with the trail of rule (f), as story 7 built it (criterion 5)');
  });
});

test('NK7 [AC4, AC5]: a concept\'s address is not searched for its key: one with marks around its key shows the card with what it held; one holding two keys joined by "." reads no name, and its trail reads "Whole graph" (Decision 2; Amendment 2, item 1)', async () => {
  const cases = [
    [`${K.dog}.`, 'a concept\'s address with a full stop after its key (Decision 2: "A concept\'s address is not searched")'],
    [`${K.dog}.${K.rover}`, 'a concept\'s address holding two keys joined by "."'],
  ];
  for (const [held, what] of cases) {
    for (const tab of [null, 'elements']) {
      const address = tab ? at(`/explorer/concept/${held}/${tab}`, { route: 'concepts' }) : `/explorer/concept/${held}`;
      await withExplorer({ at: address }, async (p) => {
        expectNoNodeCard(p, held, `${what} (${address})`);
        assert(here(p) === address && p.router.navs.length === 0, `${what}: the address stays as it arrived; at ${here(p)}`);
        const resolves = p.f.calls.filter((x) => x.op === 'resolve');
        assert(resolves.length === 0, `${what}: the trail reads no name, since the page's own key reads as no one step (Amendment 2, item 1); got ${show(resolves)}`);
      });
    }
  }
});

test('NK6 [AC6]: a short address\'s states: while it reads, the top bar and the context row stay, the trail shows "Whole graph" and the key cut to 8 in mono, the skeleton under "Reading this word…"; a failed read shows X43 for "this word" with "Try again"; the card is the page\'s nothing-to-show state, with no caption', async () => {
  const held = hold();
  await withExplorer({ at: nodePath(K.rover), answers: { 'list-validation-nodes': () => held } }, async (p) => {
    const tree = p.env.tree;
    const bar = all(tree, (x) => isNode(x) && x.type === 'header' && classes(x).includes('explorer-top-bar'));
    const homes = bar.length === 1 ? all(bar[0], (x) => isNode(x) && x.type === 'a' && x.props.href === '/' && all(x, (y) => isNode(y) && y.type === 'img').length === 1) : [];
    assert(bar.length === 1 && homes.length === 1, 'the top bar, with its home link holding the wordmark (ADR tapestry-explorer-read/0009 Decision 1), stays while the page reads (criterion 6)');
    expectTrail(p, trailOfNames(X.graph(), key8(K.rover)), 'while it reads');
    const cur = all(trailNav(p, 'while it reads'), (x) => isNode(x) && x.props['aria-current'] === 'page')[0];
    assert(classes(cur).includes('mono'), 'the key cut to 8 is set in mono (story 7)');
    const m = mainOf(tree);
    assert(textIn(m, X2.reading()), `the caption reads ${show(X2.reading())} (X85's fourth string; criterion 6)`);
    assert(all(m, (x) => isNode(x) && classes(x).includes('explorer-bar')).length >= 1 && all(m, (x) => isNode(x) && x.props['data-ds'] === 'Card' && classes(x).includes('explorer-mounted-card')).length === 1, 'the skeleton: a bar for the title over a mounted card of bars (criterion 6)');
    held.release(R500);
    await calm(p);
    const m2 = mainOf(p.env.tree);
    assert(textIn(m2, X2.failed()) && all(m2, (x) => isNode(x) && x.type === 'button' && flat(vtext(x)) === X2.tryAgain()).length === 1, `a failed read shows ${show(X2.failed())} with "${X2.tryAgain()}" (criterion 6)`);
  });
  await withExplorer({ at: nodePath(SAMPLE) }, async (p) => {
    assert(!anyText(p.env.tree, X2.reading()), 'once the read answers no node, the caption is gone: the card is the whole page\'s state (criterion 6)');
    expectNoNodeCard(p, SAMPLE, 'the nothing-to-show state');
  });
  const held2 = hold();
  await withExplorer({ at: `${nodePath(K.rover)}/more`, answers: { 'list-validation-nodes': () => held2 } }, async (p) => {
    assert(here(p) === nodePath(K.rover), `more path after the key moves to the short address before the read answers (${ADR2} Amendment 3, item 2, review round 4); at ${here(p)}`);
    expectTrail(p, trailOfNames(X.graph(), key8(K.rover)), 'more path after the key, while its read is held');
    held2.release(R500);
    await calm(p);
    assert(here(p) === nodePath(K.rover) && textIn(mainOf(p.env.tree), X2.failed()), `after a failed read the address is the short address, under X43; at ${here(p)}`);
  });
});

test('NK8 [AC5]: a node\'s key that reads back as a step of another kind joins no step: while the page reads, the trail is "Whole graph" alone (Amendment 2, item 6)', async () => {
  for (const key of ['concepts', `c-${K.dog}`]) {
    const held = hold();
    await withExplorer({ at: `/explorer/node/${key}`, answers: { 'list-validation-nodes': () => held } }, async (p) => {
      expectTrail(p, trailOfNames(X.graph()), `${show(key)}, while its read is held: no step of the Concepts table, a cut or a concept`);
      assert(p.f.calls.filter((x) => x.op === 'resolve').length === 0, `${show(key)}: the trail reads no name; got ${show(p.f.calls.map((x) => x.op))}`);
      held.release(R500);
      await calm(p);
    });
  }
});

test('NK9 [AC5]: a word\'s tab in other letters after a key written so moves to the tab written so, its query kept, with the trail of rule (f); after a segment holding no key, the segment is read and the card names it (Amendment 3, item 2, review round 4)', async () => {
  for (const [tab, query] of [['Relationships', {}], ['RELATIONSHIPS', { from: K.dog }]]) {
    await withExplorer({ at: at(`${nodePath(K.rover)}/${tab}`, query) }, async (p) => {
      const want = at(`${nodePath(K.rover)}/relationships`, query);
      assert(here(p) === want, `${show(tab)}: the tab written so, its query kept (${ADR2} Amendment 3, item 2, review round 4); at ${here(p)}`);
      const first = p.router.navs[0];
      assert(first && first.replace === true && first.to === want, `${show(tab)}: by a replace, before anything else; navigations ${show(p.router.navs)}`);
      expectTrail(p, trailOfNames(X.graph(), X.concepts(), 'dog', X.elements(), 'Rover'), `${show(tab)}: Rover's tab with the trail of rule (f)`);
    });
  }
  await withExplorer({ at: '/explorer/node/hello/Relationships' }, async (p) => {
    expectNoNodeCard(p, 'hello', 'a segment holding no key, then the tab in other letters: the segment is read, as with the tab written so (Amendment 3, item 2; Amendment 1)');
  });
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #1 and #2: the route, the trail and "Copy link"; a node by its tapestryKey, and Not found; rendered${NL}`);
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
