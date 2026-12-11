'use strict';
/**
 * tapestry-explorer-read #3: one concept's page, rendered in Node from the outside. Its address and tabs, its head,
 * "Overview" with its names, description, counts and two cards, the Elements and Sets tables, the four outcomes of the
 * page read, every part's designed states, and the reads it sends.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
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
 *   - fetch, which answers the five reads from a fake graph (makeGraph) by path and query, pages by `limit` and an
 *     index cursor, and lets a test hold, fail or refuse any read;
 *   - layout: each element that takes a ref gets a stand-in node 20 px a line of 60 characters of its text, whose
 *     clientHeight stops at six lines, so a description over 360 characters overflows its clamp.
 * Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read at run time.
 *
 *   CG1  /explorer and any unknown path under it open the Concepts table with replace; a Name link and a bold "word"
 *        in a "Sits under" cell open a concept's Overview; the head reads K3 and the name; the tabs X177 stand in a
 *        nav named L4, the tab in view aria-current="page"
 *   CG2  addresses: a tab press pushes and Back returns; the page read runs once across tabs; each tab's address opens
 *        it again; an unknown tab redirects to Overview with replace; Back from a concept returns to the Concepts
 *        table with its view, read again
 *   CG3  a key that names no node, and a key that is no tapestryKey at all (review round 1, Blocking 2): X49, X50
 *        with the key, "Go to Concepts"; no tab, no other read
 *   CG4  a header with no superset: its name (X84 without one), X100, "Go to Concepts"; no tab, no other read
 *   CG5  a node of another kind: the resolve read, the node's name (X84 without one), "Go to Concepts"; its failure
 *        X43 "this concept" with Try again, which repeats the resolve read alone
 *   CG6  Names and Description (X93); no Description row without one; a long one clamps with X70; X84 as a title
 *   CG7  the three counts (X94, W6, a comma); sets and elements link to their tabs, properties plain; a count equals
 *        its table's total; a still bar while they read; X40 under the strip X43 "the counts", Try again alone
 *   CG8  "Under which concepts" (X95): X96 lines, bold concept names, plain set names; each bold name of another
 *        concept a link to its Overview, the bold "word" of X97 too (review round 1, Blocking 1); X97; X88; the title
 *        in h4; while it reads the caption X85 over three bars; failure
 *   CG9  "Tapestries that list this concept" (X98): A to Z without case, plain text, every page; empty line; the
 *        title in h4; while it reads the caption X85 over three bars; failure
 *   CG10 the page read: X85 "Reading this concept…", a bar for the title and a card of three bars, and no other read
 *        while it runs; X43 with Try again
 *   CG11 every read's query, pov=everyone, GET; a 401 or 403 from any read goes to the gate
 *   CG12 Elements (B7): X102's headings, "Directly in these sets" with X82 and X70, the sort by its words, the filter box
 *        X79, the totals, 1,408 rows over 57 pages with "Go to page", X107 and X108, no choice row, the caption X85
 *        over skeleton rows, X43 with Try again
 *   CG13 Sets (B31): CP4, X121's headings, the caption "superset" (X183), "Sits inside" with X148 and X82, the sorts,
 *        the filter box X79, paging, every page of the read, the caption X85, X43 with Try again
 *   CG14 each table's view in the address with replace; opening the address again shows the same rows
 *   CG15 the files the ADR names, and ExplorerPage rendering <Outlet> with its context and a key
 *   CG16 a table cell that holds a button carries explorer-cell-control, and no other cell does (review round 1,
 *        Non-blocking 3)
 *
 * Review round 1 added the malformed key to CG3, the links and the reading state to CG8, the reading state to CG9 and
 * CG10, and CG16. p.statuses records each render's status regions, so a test can see a caption arrive a render after
 * its region (B34).
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. ui/src/pages/explorer/explorerRoutes.jsx does not exist, so each
 * rendering test fails at open() and names it; CG15 names each missing file. No test is a guard that passes now.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (key, tab) => `/explorer/concept/${key}${tab && tab !== 'overview' ? `/${tab}` : ''}`;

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
    K1title: words('K1', 'Title')[0],
    K3: { kind: words('K3', 'Kind line')[0], sentence: words('K3', 'Sentence under the title')[0] },
    L4: words('L4', 'Accessible name')[0],
    W6: words('W6', 'Words'),
    X33: words('X33')[0], X40: words('X40')[0], X43: words('X43')[0],
    X49: words('X49')[0], X50: words('X50')[0], X51: words('X51'),
    X70: words('X70'), X71: words('X71'), X72: words('X72')[0], X76: words('X76')[0], X79: words('X79'),
    X82: words('X82')[0], X84: words('X84')[0], X85: x85, X88: words('X88')[0], X93: words('X93'), X94: words('X94'),
    X95: words('X95')[0], X96: words('X96')[0], X97: words('X97')[0], X98: words('X98'), X100: words('X100')[0],
    X102: words('X102'), X107: words('X107')[0], X108: words('X108')[0], X121: words('X121'), X148: words('X148')[0],
    X177: words('X177'), X183: words('X183'), CP4: words('CP4', 'Caption')[0],
    // FILLS, as the lib suite's CW3 pins them.
    counts: words('B34', 'Words')[1],
    thisConcept: 'this concept',
    under: 'the concepts this concept sits under',
    tapestries: 'the tapestries that list this concept',
    elementsOf: x85[2].slice('Reading '.length, -1),
    setsOf: 'the sets of the concept **{concept}**',
  };
  return wCache;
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
  if (placement.reading === 'reaches-word' || placement.reading === 'outside') {
    chain.forEach((step, i) => {
      if (i > 0) out.push([chain[i - 1].name, conceptPath(chain[i - 1].tapestryKey)]);
      out.push([step.name, conceptPath(step.tapestryKey)]);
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

/** The graph the reads answer from. Each concept: its row's fields, its counts, placement, elements and sets. */
function makeGraph() {
  const concepts = new Map();
  const C = (slug, o) => concepts.set(key(slug), {
    slug, key: key(slug), name: o.name === undefined ? slug : o.name,
    names: o.names || { singular: o.name === undefined ? slug : o.name, plural: null },
    description: o.description === undefined ? null : o.description, hasSuperset: o.hasSuperset !== false,
    counts: o.counts || cnt(0, 0, 0), placement: o.placement || pl('under-none'), elements: o.elements || [], sets: o.sets || [],
  });
  const DOG = ref('dog-superset', sup('dogs'));
  C('dog', {
    names: { singular: 'dog', plural: 'dogs' }, description: 'Dog is a concept.', counts: cnt(1, 1, 1),
    elements: [el('rover', 'Rover', [DOG])], sets: [st('dog-superset', DOG.name, { superset: true, elements: 1 })],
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
    default: return R500;
  }
}

function kindOf(op, q) {
  if (op === 'list-concepts') {
    const which = q.get('placement') === 'true' ? 'placement' : q.get('counts') === 'true' ? 'counts' : null;
    if (q.get('concept')) return which || 'page';
    return `table-${which || 'names'}`;
  }
  return { 'list-elements': 'elements', 'list-sets': 'sets', 'list-tapestries': 'tapestries', resolve: 'resolve' }[op] || null;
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
 * ('page', 'counts', 'placement', 'tapestries', 'elements', 'sets', 'resolve', 'table-names', ...): an answer, a queue,
 * a function of the call, hold(), or null for the fake graph's. o.caps caps a read's page below its limit.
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
const isCell = (x) => ['td', 'th'].includes(x.type) || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(x.props.role);
const isDataCell = (x) => (x.type === 'td' && !x.props.role) || x.props.role === 'cell' || x.props.role === 'gridcell';
const isHeadCell = (x) => x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col');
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
    return { node: c, term: outsideButtons(c), button: bs[bs.length - 1] || null, sort: c.props['aria-sort'] };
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

// ── CG1 and CG2: opening a concept, and its addresses ────────────────────────────────────────────────────────────

test('CG1: /explorer and an unknown path under it open the Concepts table with replace; a Name link and the bold "word" of a "Sits under" cell open that concept on "Overview", whose head reads K3\'s kind line, the name and K3\'s sentence, over the tabs X177 in a nav named L4, the tab in view aria-current="page"', async () => {
  const w = W();
  for (const at of ['/explorer', '/explorer/nope/deeper']) {
    await withPage({ at }, async (p) => {
      const l = p.router.location();
      assert(l.pathname === CONCEPTS && p.router.navs.length >= 1 && p.router.navs.every((x) => x.replace), `CG1: ${at} opens ${CONCEPTS} with replace (${ADR} Decision 5); got ${show(p.router.navs)}, at ${l.pathname}`);
      assert(h1s(p.env.tree)[0] === w.K1title && reads(p, 'table-names').length >= 1, `CG1: ${at} shows the Concepts table ("${w.K1title}" and its names read); got h1 ${show(h1s(p.env.tree))}`);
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
    assert(reads(p, 'page').length === 1 && sameQuery(reads(p, 'page')[0], { concept: key('dog'), pov: 'everyone' }), `CG1: the page reads list-concepts?concept=<key>&pov=everyone once; got ${show(reads(p, 'page').map(queryOf))}`);
    assert(hasText(tree, w.K3.kind), `CG1: the kind line reads "${w.K3.kind}" (K3)`);
    assert(show(h1s(tree)) === show(['dog']), `CG1: the page's one h1 is the concept's name; got ${show(h1s(tree))}`);
    assert(hasText(tree, w.K3.sentence), `CG1: the sentence under the title reads K3's: "${w.K3.sentence}"`);
    const navEl = tabsNav(tree);
    assert(navEl, 'CG1: the tabs stand in a nav element (or role="navigation") (ADR Implementation notes: "the tabs as a nav named by L4")');
    assert(navEl.props['aria-label'] === fill(w.L4, { name: 'dog' }), `CG1: the nav is named "${fill(w.L4, { name: 'dog' })}" (L4); got ${show(navEl.props['aria-label'])}`);
    const tabs = linksIn(navEl).map((x) => [flat(vtext(x)), x.props.href, x.props['aria-current'] || null]);
    const want = [[w.X177[0], conceptPath(key('dog')), 'page'], [w.X177[1], conceptPath(key('dog'), 'elements'), null], [w.X177[2], conceptPath(key('dog'), 'sets'), null]];
    assert(show(tabs) === show(want), `CG1: the tabs read X177's first three, each a link to its address, the one in view aria-current="page" (story, "Opening a concept"); want ${show(want)}, got ${show(tabs)}`);
  });
  await withPage({}, async (p) => {
    const row = bodyRows(p.env.tree).find((r) => r.name === 'image');
    const a = row && linkNamed(row.cells[4], 'word');
    assert(a && a.props.href === conceptPath(WORD_KEY), `CG1: image's "Sits under" cell holds a link "word" to ${conceptPath(WORD_KEY)} (${ADR} Decision 9); got ${show(a && a.props.href)}`);
    await press(p, a, 'the link "word" in a "Sits under" cell');
    assert(p.router.location().pathname === conceptPath(WORD_KEY) && show(h1s(p.env.tree)) === show(['word']), `CG1: the press opens the concept word's Overview; at ${p.router.location().pathname}, h1 ${show(h1s(p.env.tree))}`);
  });
});

test('CG2: a tab press adds a history entry and Back returns to the tab before; the page read runs once across the tabs; each tab\'s address opens that tab again; an unknown tab opens Overview with replace; Back from a concept returns to the Concepts table with its view, read again', async () => {
  const w = W();
  const nip = key('custom-nip');
  await withPage({ at: conceptPath(nip) }, async (p) => {
    const current = () => { const x = tabsNav(p.env.tree); return x ? linksIn(x).filter((a) => a.props['aria-current'] === 'page').map((a) => flat(vtext(a))) : null; };
    await press(p, linkNamed(tabsNav(p.env.tree), w.X177[1]), `the tab "${w.X177[1]}"`);
    assert(p.router.here() === conceptPath(nip, 'elements') && !p.router.navs[p.router.navs.length - 1].replace, `CG2: "${w.X177[1]}" pushes ${conceptPath(nip, 'elements')}; got ${show(p.router.navs)}`);
    assert(show(current()) === show([w.X177[1]]) && heading(p.env.tree, w.X102[1]), `CG2: Elements is the current tab and its table shows; current ${show(current())}`);
    await press(p, linkNamed(tabsNav(p.env.tree), w.X177[2]), `the tab "${w.X177[2]}"`);
    assert(p.router.here() === conceptPath(nip, 'sets') && show(current()) === show([w.X177[2]]), `CG2: "${w.X177[2]}" pushes the Sets address; at ${p.router.here()}`);
    await back(p);
    assert(p.router.here() === conceptPath(nip, 'elements') && show(current()) === show([w.X177[1]]), `CG2: Back returns to Elements; at ${p.router.here()}, current ${show(current())}`);
    await back(p);
    assert(p.router.here() === conceptPath(nip) && show(current()) === show([w.X177[0]]), `CG2: Back again returns to Overview; at ${p.router.here()}, current ${show(current())}`);
    assert(reads(p, 'page').length === 1, `CG2: the concept page stays mounted across its tabs, so its own read runs once (${ADR} Decision 5); it ran ${reads(p, 'page').length} times`);
  });
  for (const tab of ['elements', 'sets']) {
    await withPage({ at: conceptPath(nip, tab) }, async (p) => {
      const x = tabsNav(p.env.tree);
      const cur = x ? linksIn(x).filter((a) => a.props['aria-current'] === 'page').map((a) => flat(vtext(a))) : null;
      const want = tab === 'elements' ? w.X177[1] : w.X177[2];
      assert(show(cur) === show([want]) && heading(p.env.tree, tab === 'elements' ? w.X102[1] : w.X121[1]), `CG2: ${conceptPath(nip, tab)} opens custom nip on "${want}" (B24); current ${show(cur)}`);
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
      assert(p.router.location().pathname === CONCEPTS && h1s(p.env.tree)[0] === w.K1title, `CG3 (${k}, ${tab}): the link opens the Concepts table; at ${p.router.location().pathname}`);
    });
  }
});

test('CG4: a concept header with no superset shows its name as the title (X84 with none), X100 and "Go to Concepts"; no tab and no other read, on any tab\'s address', async () => {
  const w = W();
  for (const [slug, title, tab] of [['bare', 'bare', 'overview'], ['bare', 'bare', 'sets'], ['bare-nameless', w.X84, 'overview']]) {
    await withPage({ at: conceptPath(key(slug), tab) }, async (p) => {
      const tree = p.env.tree;
      assert(show(h1s(tree)) === show([title]) && hasText(tree, w.X100) && wayBack(p), `CG4 (${slug}, ${tab}): title ${show(title)}, X100 and "${w.X51[2]}" (${ADR} Decision 7); got h1 ${show(h1s(tree))}, X100 ${hasText(tree, w.X100)}, link ${!!wayBack(p)}`);
      assert(!tabsNav(tree) && noMore(p).length === 0, `CG4 (${slug}, ${tab}): no tabs and no other read; got ${show(noMore(p))}`);
      assert(!hasText(tree, w.X49), `CG4 (${slug}): no X49`);
    });
  }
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

test('CG7: the three counts read X94 or W6, thousands with a comma; "{n} sets" and "{n} elements" link to their tabs and "{n} properties" stands plain; a count equals its table\'s total; while they read, still bars; a failed read shows X40 in each under the strip X43 for "the counts", whose Try again repeats that read alone', async () => {
  const w = W();
  for (const slug of ['dog', 'word', 'custom-nip']) {
    await withPage({ at: conceptPath(key(slug)) }, async (p) => {
      const c = C(p, slug).counts;
      const tree = p.env.tree;
      const sets = linkNamed(tree, countWords('sets', c.sets));
      const els = linkNamed(tree, countWords('elements', c.elements));
      const props = countWords('properties', c.properties);
      assert(sets && sets.props.href === conceptPath(key(slug), 'sets'), `CG7 (${slug}): "${countWords('sets', c.sets)}" is a link to the Sets tab; got ${show(sets && sets.props.href)}`);
      assert(els && els.props.href === conceptPath(key(slug), 'elements'), `CG7 (${slug}): "${countWords('elements', c.elements)}" is a link to the Elements tab; got ${show(els && els.props.href)}`);
      assert(hasText(tree, props) && !linkNamed(tree, props), `CG7 (${slug}): "${props}" stands as plain text (story, "Overview")`);
      assert(sameQuery(reads(p, 'counts')[0], { concept: key(slug), counts: 'true', pov: 'everyone' }), `CG7 (${slug}): the counts read is list-concepts?concept=<key>&counts=true&pov=everyone; got ${show(reads(p, 'counts').map(queryOf))}`);
    });
  }
  await withPage({ at: conceptPath(key('dog')) }, async (p) => {
    await press(p, linkNamed(p.env.tree, w.W6[2]), `"${w.W6[2]}"`);
    assert(p.router.here() === conceptPath(key('dog'), 'elements') && hasText(p.env.tree, w.W6[2]) && bodyRows(p.env.tree).length === 1, `CG7: "${w.W6[2]}" opens Elements, whose total reads "${w.W6[2]}" over one row (D7)`);
  });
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
      const setNames = (c.placement.steps || []).flatMap((s) => [s.superset.name, s.set.name]);
      const linked = linksIn(card).map((a) => flat(vtext(a))).filter((t) => setNames.includes(t));
      if (linked.length) wrong.push(`set names stand as plain text until queue story 12; linked ${show(linked)}`);
      // Review round 1, Blocking 1: each bold name of another concept opens its page, in the lines' order; this
      // concept's own name and X88's "word" stay text.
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
  for (const [slug, want] of [['nested', ['alpha', 'Beta', 'Zeta']], ['json-schema', ['firmware', 'validation']], ['dog', [w.X98[1]]]]) {
    await withPage({ at: conceptPath(key(slug)), caps: { tapestries: 1 } }, async (p) => {
      const card = cardOf(p.env.tree, w.X98[0]);
      assert(card, `CG9 (${slug}): the card "${w.X98[0]}" stands`);
      const got = strings(card).filter((s) => s !== w.X98[0]);
      assert(show(got) === show(want), `CG9 (${slug}): the card reads ${show(want)}; got ${show(got)} (story, "Tapestries that list this concept"; ${ADR} Decision 6)`);
      assert(linksIn(card).length === 0, `CG9 (${slug}): each name stands as plain text until queue story 12`);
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

test('CG11: each read sends Decision 6\'s query with pov=everyone, by GET; a 401 or a 403 from any read goes to the gate through onReadStatus', async () => {
  const dog = key('dog');
  await withPage({ at: conceptPath(dog) }, async (p) => {
    await press(p, linkNamed(tabsNav(p.env.tree), W().X177[1]), 'Elements');
    await press(p, linkNamed(tabsNav(p.env.tree), W().X177[2]), 'Sets');
    const want = {
      page: { concept: dog, pov: 'everyone' },
      counts: { concept: dog, counts: 'true', pov: 'everyone' },
      placement: { concept: dog, placement: 'true', pov: 'everyone' },
      tapestries: { lists: dog, pov: 'everyone', limit: '200' },
      elements: { concept: dog, sets: 'true', pov: 'everyone', limit: '200' },
      sets: { concept: dog, pov: 'everyone', limit: '200' },
    };
    const wrong = Object.entries(want).filter(([k, q]) => reads(p, k).length !== 1 || !sameQuery(reads(p, k)[0], q)).map(([k, q]) => `${k}: want ${show(q)}, got ${show(reads(p, k).map(queryOf))}`);
    const notGet = p.f.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.url}`);
    assert(wrong.length === 0 && notGet.length === 0, `CG11: ${[...wrong, ...notGet.map((x) => `not a GET: ${x}`)].join('; ')} (${ADR} Decision 6; D3)`);
  });
  for (const [kind, at, answer, status] of [['page', 'overview', R401, 401], ['counts', 'overview', R403, 403], ['tapestries', 'overview', R401, 401], ['elements', 'elements', R403, 403], ['sets', 'sets', R401, 401]]) {
    await withPage({ at: conceptPath(dog, at), answers: { [kind]: answer } }, async (p) => {
      assert(p.status.includes(status), `CG11: a ${status} from the ${kind} read goes to the gate: onReadStatus(${status}) (${ADR} Decision 6: "A 401 or 403 from any of them goes to the gate"); got ${show(p.status)}`);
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
    assert(rows.every((r) => linksIn(r.node).length === 0), 'CG12: element names and set names stand as plain text (queue stories 4 and 12)');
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
  await withPage({ at: conceptPath(key('custom-nip'), 'sets') }, async (p) => {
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
    assert(hasText(tree, setsTotal(3)) && !inputLabelled(tree, w.X79[3]) && bodyRows(tree).every((r) => linksIn(r.node).length === 0), `CG13: "${setsTotal(3)}", no filter box over three rows, set names as plain text`);
  });
  await withPage({ at: conceptPath(key('dog'), 'sets') }, async (p) => {
    const rows = bodyRows(p.env.tree).map((r) => [r.nameStrings, flat(vtext(r.cells[1])), flat(vtext(r.cells[2]))]);
    assert(show(rows) === show([[[sup('dogs'), w.X183[1]], w.X148, '1']]) && hasText(p.env.tree, w.W6[0]), `CG13: dog reads one row, "${w.X148}" (X148) and 1, and "${w.W6[0]}"; got ${show(rows)}`);
  });
  await withPage({ at: conceptPath(key('nested'), 'sets') }, async (p) => {
    const top = () => bodyRows(p.env.tree).find((r) => r.name === sup('nesteds'));
    const inside = C(p, 'nested').sets[0].inside;
    assert(squash(vtext(top().cells[1])) === squash(moreWords(inside)) && buttonNamed(top().cells[1], fill(w.X82, { n: 1 })), `CG13: "Sits inside" reads "${moreWords(inside)}" with a text button; got ${show(flat(vtext(top().cells[1])))}`);
    await press(p, heading(p.env.tree, w.X121[1]).button, `the sort button of "${w.X121[1]}"`);
    assert(bodyRows(p.env.tree)[0].name === sup('nesteds') && ascending(bodyRows(p.env.tree).map((r) => flat(vtext(r.cells[1], isButton))), byWords), `CG13: "${w.X121[1]}" sorts by its words; got ${show(bodyRows(p.env.tree).map((r) => r.name))}`);
    await press(p, heading(p.env.tree, w.X121[2]).button, `the sort button of "${w.X121[2]}"`);
    const got = bodyRows(p.env.tree).map((r) => [r.name, Number(flat(vtext(r.cells[2])))]);
    assert(show(got.map((x) => x[0])) === show(['a set', 'B set', sup('nesteds'), 'c set', 'd set']), `CG13: "${w.X121[2]}" sorts low to high by number, ties in name order; got ${show(got)}`);
  });
  await withPage({ at: conceptPath(key('physics'), 'sets'), caps: { sets: 10 } }, async (p) => {
    const rs = reads(p, 'sets');
    assert(rs.length === 4 && rs.every((c) => sameQuery(c, { concept: key('physics'), pov: 'everyone', limit: '200' })), `CG13: the sets read follows every page; got ${show(rs.map((c) => c.url))}`);
    assert(hasText(p.env.tree, pageLine(1, 25, 32)) && inputLabelled(p.env.tree, w.X79[3]), `CG13: "${pageLine(1, 25, 32)}" and the box "${w.X79[3]}" (X79) over 32 rows`);
  });
  const held = hold();
  await withPage({ at: conceptPath(key('dog'), 'sets'), answers: { sets: held } }, async (p) => {
    const caption = fill(fill(w.X85[3], { name: w.setsOf }), { concept: 'dog' });
    const at = visibleAll(p.env.tree, (x) => flat(vtext(x)) === plain(caption));
    assert(at.length && show(bolds(at[at.length - 1])) === show(['dog']) && hiddenBars(p.env.tree).length >= 1, `CG13: while it reads, "${plain(caption)}" (X85) over skeleton rows, dog in bold`);
    held.release(null);
    await calm(p);
  });
  await withPage({ at: conceptPath(key('dog'), 'sets'), answers: { sets: [R500, null] } }, async (p) => {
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
  await withPage({ at: sets }, async (p) => {
    await press(p, buttonNamed(p.env.tree, w.X71[1]), `"${w.X71[1]}"`);
    const last = p.router.writes[p.router.writes.length - 1];
    assert(last && last.pathname === sets && new URLSearchParams(last.search).get('page') === '2' && last.options && last.options.replace === true, `CG14: Next writes page=2 into the Sets address with replace; got ${show(p.router.writes)}`);
    shown = bodyRows(p.env.tree).map((r) => r.name);
    address = p.router.here();
  });
  await withPage({ at: address }, async (p) => {
    assert(show(bodyRows(p.env.tree).map((r) => r.name)) === show(shown) && hasText(p.env.tree, pageLine(26, 32, 32)), `CG14: ${address} opens on page 2 with the same rows`);
  });
});

test('CG15: the files ADR Decision 5 and the Implementation notes name exist; ExplorerPage renders <Outlet> with a context and a key, and no longer the Concepts table; ConceptsPage renders the table with the outlet\'s context; the tables read through readAll.js and draw ExplorerTable and MoreList', () => {
  const files = ['explorerRoutes.jsx', 'ConceptsPage.jsx', 'ConceptPage.jsx', 'ConceptOverview.jsx', 'ElementsTable.jsx', 'SetsTable.jsx', 'MoreList.jsx', 'Tabs.jsx', 'NotFound.jsx', 'readAll.js'];
  const missing = files.filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  assert(missing.length === 0, `CG15: ui/src/pages/explorer/ holds no ${missing.join(', ')} (${ADR} Implementation notes, Page)`);
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const wrong = [];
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
  for (const f of ['Tabs.jsx', 'ConceptOverview.jsx', 'NotFound.jsx', 'ConceptsTable.jsx', 'Parts.jsx']) if (!/from\s*'@tapestry\/explorerAddress'/.test(src(f))) wrong.push(`${f} draws links, so it takes their addresses from '@tapestry/explorerAddress' (Decision 5: "Every link the Explorer draws takes its address from it")`);
  const spelled = fs.readdirSync(EXPLORER).filter((f) => /\.(jsx?|mjs)$/.test(f)).filter((f) => /\/explorer\/concept(?![a-z])|\/explorer\/concepts\b/.test(src(f)));
  if (spelled.length) wrong.push(`${spelled.join(', ')} spell${spelled.length > 1 ? '' : 's'} an Explorer address that src/lib/explorerAddress.js holds`);
  assert(wrong.length === 0, `CG15: ${wrong.join('; ')} (${ADR} Decision 5; Implementation notes)`);
});

// ── runner ──
test('CG16: a table cell that holds a button carries the class explorer-cell-control, so the Table card\'s control padding keeps a row of one line at 48 px; a cell with no button carries none', async () => {
  const w = W();
  const lead = w.X82.split('{n}')[0];
  for (const tab of ['elements', 'sets']) {
    await withPage({ at: conceptPath(key('nested'), tab) }, async (p) => {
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

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #3: one concept's page, rendered in Node${NL}`);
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
