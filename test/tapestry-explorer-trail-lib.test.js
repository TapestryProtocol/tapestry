'use strict';
/**
 * tapestry-explorer-connections #1: the route an address carries and the trail's rules, as pure functions under src/lib.
 * The route's spelling and the page an address names (src/lib/explorerAddress.js, ADR Decision 1 and Decision 2's first
 * bullet), and the trail's rules (src/lib/explorerTrail.js, Decision 2): a link by rules (a), (b) and (i), a tab by
 * rule (g), each step's own link, the twelve steps an address keeps, steps that are gone, rule (e)'s fold, the middle
 * cut, each step's label, and rule (f)'s route from where a node sits (Decision 3's `place`). Then the words of
 * Decision 7 and the alias of the Implementation notes.
 *
 * Story: engineering-team/stories/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.md
 * ADR:   engineering-team/decisions/tapestry-explorer-connections/0001-the-route-in-the-address-the-trail-in-the-frame-and-where-a-node-sits.md
 * Plan:  engineering-team/stories/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.test-plan.md
 *
 * Stack-free. Every key is a made-up UUID (uuid(n) below), since a route's node step is a tapestryKey and a tapestryKey
 * is a UUID (Decision 1). The names are the story's check figures, which no live graph is read for. The shapes the ADR
 * leaves open are the plan's ("The module's shapes"): a step is { table }, { concept }, { node } or { cut: true }; a
 * trail is the route's steps followed by the page in view as a step, the graph step left out; an address is compared by
 * its path and its parameters, in any order.
 *
 *   TA1  readRoute and writeRoute: the four forms, joined by '.', read back to the same steps
 *   TA2  readRoute: no route for an absent or empty text, or a text with any part of none of the four forms
 *   TA3  pageOf: each page of the Explorer, its key, tab, from and route; every address from before this story opens
 *        with no route (Q1)
 *   TL1  linkTo, rule (b): from the Concepts table a concept opens with no route; from a concept's table a node opens
 *        with the table and the node as two steps, and from as given
 *   TL2  linkTo, rule (b): from a card, one step; the route never holds the same table twice in a row
 *   TL3  linkTo, rule (a): a link to something in the trail goes back to its step and drops the later ones; of two
 *        steps for one thing, the later
 *   TL4  linkTo, rule (i): a concept's page and its header's word page are two steps; "tag › Core nodes › tag"
 *   TL5  tabTo, rule (g): the route kept, the tab changed
 *   TL6  stepLinks: the graph step and each step but the last, as B25 opens them; a node step seen from the concept of
 *        an Elements or Relationships table before it
 *   TL7  keep: a trail of more than twelve steps keeps its first two and its last ten, with one cut marker
 *   TL8  dropGone: a gone step becomes the cut marker, its table step with it, neighbouring markers one
 *   TL9  fold, rule (e): more than six steps show the first two, "{ more: n }" and the last three; open shows all; the
 *        cut marker counts as no step
 *   TL10 cut: the story's figures, 32 characters standing, and a name with no whole word to keep
 *   TL11 stepLabel: X172 and X177 for a table, a name cut, X84 for no name, the key cut to 8 until the name arrives
 *   TL12 ruleF: the route from where a node sits, for each `as` of Decision 3, and for a concept's page
 *   TL13 WORDS holds X8, X12, X13, X14, X15, X17 and X18 as the words file gives them
 *   TL14 explorerTrail.js is plain CommonJS needing nothing but ./explorerAddress; the alias @tapestry/explorerTrail
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. TA1 to TA3 fail because src/lib/explorerAddress.js exports no
 * readRoute, writeRoute or pageOf (ADR Decision 1, Implementation notes). TL1 to TL12 and TL14 fail because
 * src/lib/explorerTrail.js does not exist (Decision 2). TL13 fails because WORDS holds none of Decision 7's ids. Each
 * message names what is missing and the decision that asks for it. No test here passes now.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib');
const ADDRESS = path.join(LIB, 'explorerAddress.js');
const TRAIL = path.join(LIB, 'explorerTrail.js');
const WORDS_JS = path.join(LIB, 'explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const VITE = path.join(ROOT, 'ui/vite.config.js');
const ADR = 'ADR tapestry-explorer-connections/0001';
const NL = String.fromCharCode(10);
const ELLIPSIS = String.fromCharCode(0x2026);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function fresh(file) {
  delete require.cache[require.resolve(file)];
  return require(file);
}
function address() {
  const m = fresh(ADDRESS);
  for (const f of ['readRoute', 'writeRoute', 'pageOf']) {
    assert(typeof m[f] === 'function', `src/lib/explorerAddress.js exports ${f}() (${ADR} Decision 1 and Implementation notes); it exports ${show(Object.keys(m))}`);
  }
  return m;
}
function trail(...names) {
  assert(fs.existsSync(TRAIL), `src/lib/explorerTrail.js does not exist yet: the trail's rules as pure functions (${ADR} Decision 2 and Implementation notes)`);
  const m = fresh(TRAIL);
  for (const f of names) assert(typeof m[f] === 'function', `src/lib/explorerTrail.js exports ${f}() (${ADR} Implementation notes); it exports ${show(Object.keys(m))}`);
  return m;
}

// ── the words file, read at run time ────────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
/** Each id's quoted strings from the words file's "Exact text" column. */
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

// ── keys, steps and addresses ───────────────────────────────────────────────────────────────────────────────────────

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  dog: uuid(1), word: uuid(2), rover: uuid(3), schema: uuid(4), primary: uuid(5), superset: uuid(6), tag: uuid(7),
  a: uuid(11), b: uuid(12), x: uuid(13), y: uuid(14),
};
const T = (table) => ({ table });
const C = (concept) => ({ concept });
const N = (node) => ({ node });
const CUT = { cut: true };
const same = (a, b) => show(a) === show(b);

/** An address as { path, params }: its path, and its parameters as an object, so their order does not matter. */
function parts(addr) {
  assert(typeof addr === 'string', `an address is a string; got ${show(addr)}`);
  const u = new URL(addr, 'https://home.example');
  const params = {};
  for (const [k, v] of u.searchParams) params[k] = v;
  return { path: u.pathname, params };
}
function sameAddress(got, want, where) {
  const g = parts(got);
  const w = parts(want);
  assert(g.path === w.path && same(Object.entries(g.params).sort(), Object.entries(w.params).sort()), `${where}: want ${want}; got ${got}`);
}
const routeOf = (steps) => steps.map((s) => (s.cut ? '~' : s.table ? s.table : s.concept ? `c-${s.concept}` : s.node)).join('.');

// ── TA: the route's spelling and the page an address names ─────────────────────────────────────────────────────────

test('TA1: readRoute reads the four forms joined by "." (a table word, c- and a concept key, a node key, ~), and writeRoute writes them back', () => {
  const { readRoute, writeRoute, TABLE_STEPS } = address();
  assert(same(TABLE_STEPS, ['concepts', 'nodes', 'elements', 'sets', 'properties', 'core', 'relationships']), `TABLE_STEPS holds B24's short words for the tables, in this order (${ADR} Decision 1); got ${show(TABLE_STEPS)}`);
  const text = `concepts.c-${K.dog}.elements.${K.rover}.~.core`;
  const steps = [T('concepts'), C(K.dog), T('elements'), N(K.rover), CUT, T('core')];
  assert(same(readRoute(text), steps), `readRoute(${text}) gives ${show(steps)} (${ADR} Decision 1, "A step"); got ${show(readRoute(text))}`);
  assert(writeRoute(steps) === text, `writeRoute gives ${text}; got ${show(writeRoute(steps))}`);
  for (const t of TABLE_STEPS) assert(same(readRoute(t), [T(t)]), `readRoute(${t}) is one table step; got ${show(readRoute(t))}`);
  assert(writeRoute([]) === '', `writeRoute([]) is the empty text; got ${show(writeRoute([]))}`);
  // URLSearchParams percent-encodes every character but letters, digits and *-._ (ADR Context, Constraints): a route of
  // table, concept and node steps stands as it is, and the marker ~, past twelve steps only, is written %7E and read back.
  const plain = `concepts.c-${K.dog}.elements.${K.rover}`;
  const enc = new URLSearchParams({ route: plain }).toString();
  assert(enc === `route=${plain}`, `a route of table, concept and node steps stands in an address as it is, no character percent-encoded (${ADR} Decision 1, Context, Constraints); got ${enc}`);
  const back = new URLSearchParams(new URLSearchParams({ route: text }).toString()).get('route');
  assert(same(readRoute(back), steps), `a route with the marker reads back from its written form; got ${show(back)}`);
});

test('TA2: readRoute gives no route (null) for an absent or empty text, or one with a part of none of the four forms', () => {
  const { readRoute } = address();
  for (const bad of [undefined, null, '', 'pictures', `concepts.c-nope`, `concepts..${K.rover}`, `concepts,c-${K.dog}`, `c-${K.dog.toUpperCase().replace(/-/g, '')}`, 'tk-rover', `concepts.${K.rover}x`, 'Concepts']) {
    assert(readRoute(bad) === null, `readRoute(${show(bad)}) is null: an address whose route holds a step of none of the four forms opens with no route (${ADR} Decision 1, last bullet; B24); got ${show(readRoute(bad))}`);
  }
  assert(same(readRoute(`c-${K.dog.toUpperCase()}`), [C(K.dog.toUpperCase())]), 'a tapestryKey in capitals is a tapestryKey (KEY_PATTERN takes A to F)');
});

test('TA3: pageOf reads each page of the Explorer, and every address from before this story with no route (Q1)', () => {
  const { pageOf } = address();
  const cases = [
    ['/explorer/concepts', '', { kind: 'concepts', key: null, tab: null, from: null, route: null }],
    ['/explorer/concepts', '?filter=dog&choice=fails&sort=name&dir=desc&page=2', { kind: 'concepts', key: null, tab: null, from: null, route: null }],
    ['/explorer/nodes', '?filter=a&label=Superset&page=3', { kind: 'nodes', key: null, tab: null, from: null, route: null }],
    [`/explorer/concept/${K.dog}`, '', { kind: 'concept', key: K.dog, tab: 'overview', from: null, route: null }],
    [`/explorer/concept/${K.dog}/elements`, '?filter=r&choice=fails&sort=name&page=2', { kind: 'concept', key: K.dog, tab: 'elements', from: null, route: null }],
    [`/explorer/concept/${K.dog}/core`, '', { kind: 'concept', key: K.dog, tab: 'core', from: null, route: null }],
    [`/explorer/node/${K.rover}`, '', { kind: 'node', key: K.rover, tab: null, from: null, route: null }],
    [`/explorer/node/${K.rover}`, `?from=${K.dog}`, { kind: 'node', key: K.rover, tab: null, from: K.dog, route: null }],
    [`/explorer/node/${K.rover}`, `?from=${K.dog}&route=concepts.c-${K.dog}.elements`, { kind: 'node', key: K.rover, tab: null, from: K.dog, route: [T('concepts'), C(K.dog), T('elements')] }],
    [`/explorer/concept/${K.word}/sets`, `?route=concepts.c-${K.dog}.elements.${K.rover}`, { kind: 'concept', key: K.word, tab: 'sets', from: null, route: [T('concepts'), C(K.dog), T('elements'), N(K.rover)] }],
    [`/explorer/node/${K.rover}`, '?route=concepts.c-nope', { kind: 'node', key: K.rover, tab: null, from: null, route: null }],
    // The graph's third tab, from story tapestry-explorer-search-tapestries #3 (Amendment 3, item 1).
    ['/explorer/picture', '', { kind: 'picture', key: null, tab: null, from: null, route: null }],
    ['/explorer/picture', '?route=concepts', { kind: 'picture', key: null, tab: null, from: null, route: null }],
  ];
  for (const [p, s, want] of cases) {
    const got = pageOf(p, s);
    const pick = got && { kind: got.kind, key: got.key, tab: got.tab, from: got.from, route: got.route };
    assert(same(pick, want), `pageOf(${p}, ${show(s)}) gives ${show(want)} (${ADR} Decision 2, "The page in view"); got ${show(got)}`);
  }
  const other = pageOf('/explorer/somewhere', '');
  assert(other && other.kind === null, `an address of no Explorer page has kind null; got ${show(other)}`);
});

// ── TL: the trail's rules ─────────────────────────────────────────────────────────────────────────────────────────

test('TL1: linkTo, rule (b): from the Concepts table dog opens with no route; from dog\'s Elements, Rover opens with two steps more, seen from dog', () => {
  const { linkTo } = trail('linkTo');
  sameAddress(linkTo([T('concepts')], { concept: K.dog }, { table: 'concepts' }), `/explorer/concept/${K.dog}`,
    `a concept opened from the Concepts table has the route "concepts", which a concept's address leaves out (${ADR} Decision 1, "Left out when it adds nothing"; rule b: the table is the page, so one step)`);
  sameAddress(linkTo([T('concepts'), C(K.dog)], { node: K.rover, from: K.dog }, { table: 'elements' }),
    `/explorer/node/${K.rover}?from=${K.dog}&route=concepts.c-${K.dog}.elements`,
    `Rover from dog's Elements: the table and the node, two steps (${ADR} Decision 2, rule b; the story's criterion 1)`);
  sameAddress(linkTo([T('concepts'), C(K.dog)], { concept: K.word, tab: 'sets' }), `/explorer/concept/${K.word}/sets?route=concepts.c-${K.dog}`,
    'a concept opened on a tab from a card: one step, its tab in the path');
});

test('TL2: linkTo, rule (b): from a card a node is one step, and no table step follows the same table', () => {
  const { linkTo } = trail('linkTo');
  const rover = [T('concepts'), C(K.dog), T('elements'), N(K.rover)];
  sameAddress(linkTo(rover, { node: K.schema }), `/explorer/node/${K.schema}?route=${routeOf(rover)}`,
    `Rover's validation node from the card "Validation nodes": one step, no from (${ADR} Decision 6; rule b)`);
  const onElements = [T('concepts'), C(K.dog), T('elements')];
  sameAddress(linkTo(onElements, { node: K.rover, from: K.dog }, { table: 'elements' }), `/explorer/node/${K.rover}?from=${K.dog}&route=concepts.c-${K.dog}.elements`,
    `a table step is not added when the trail's last step is that table (${ADR} Decision 2, rule b)`);
});

test('TL3: linkTo, rule (a): a link to a step of the trail goes back to it, dropping the later steps; of two steps for one thing, the later', () => {
  const { linkTo } = trail('linkTo');
  const schemaPage = [T('concepts'), C(K.dog), T('elements'), N(K.rover), N(K.schema)];
  sameAddress(linkTo(schemaPage, { concept: K.dog }), `/explorer/concept/${K.dog}`, `the step dog: dog's overview, the later steps dropped (${ADR} Decision 2, rule a; criterion 1)`);
  sameAddress(linkTo(schemaPage, { node: K.rover, from: K.dog }), `/explorer/node/${K.rover}?from=${K.dog}&route=concepts.c-${K.dog}.elements`, 'a link to Rover: back to its step');
  sameAddress(linkTo(schemaPage, { concept: K.dog }, { table: 'concepts' }), `/explorer/concept/${K.dog}`, 'rule a holds for a link from a table too');
  const twice = [T('concepts'), C(K.a), T('elements'), N(K.x), C(K.b), T('elements'), N(K.x), N(K.y)];
  sameAddress(linkTo(twice, { node: K.x }), `/explorer/node/${K.x}?route=concepts.c-${K.a}.elements.${K.x}.c-${K.b}.elements`,
    `x stands twice: a link to it goes back to the later step, the nearer one (the story's call on rule a)`);
});

test('TL4: linkTo, rule (i): a concept and its header as a word are two steps, so "tag › Core nodes › tag", and back to the concept', () => {
  const { linkTo } = trail('linkTo');
  const header = linkTo([T('concepts'), C(K.tag)], { node: K.tag }, { table: 'core' });
  sameAddress(header, `/explorer/node/${K.tag}?route=concepts.c-${K.tag}.core`, `tag's header from tag's Core nodes: a node step after the concept step of the same key (${ADR} Decision 1; criterion 3)`);
  sameAddress(linkTo([T('concepts'), C(K.tag), T('core'), N(K.tag)], { concept: K.tag }), `/explorer/concept/${K.tag}`, 'from the header\'s word page, the concept tag goes back to its concept step');
  const fromRover = linkTo([T('concepts'), C(K.dog), T('elements'), N(K.rover)], { node: K.schema });
  assert(parts(fromRover).params.route.split('.').length === 4, `a node reached a second way, not in the trail as a node step, adds a step (rule i); got ${fromRover}`);
});

test('TL5: tabTo, rule (g): a change of tab keeps the route and the page and changes only the tab', () => {
  const { pageOf } = address();
  const { tabTo } = trail('tabTo');
  const route = `concepts.c-${K.dog}.elements.${K.rover}`;
  const page = pageOf(`/explorer/concept/${K.word}`, `?route=${route}`);
  const got = parts(tabTo(page, 'sets'));
  assert(got.path === `/explorer/concept/${K.word}/sets` && got.params.route === route, `tabTo(word, sets) is word's Sets with the route kept (${ADR} Decision 2, "A tab"); got ${show(got)}`);
  const back = parts(tabTo(pageOf(`/explorer/concept/${K.word}/sets`, `?route=${route}`), 'overview'));
  assert(back.path === `/explorer/concept/${K.word}` && back.params.route === route, `back to the overview, the route kept; got ${show(back)}`);
  const none = parts(tabTo(pageOf(`/explorer/concept/${K.dog}`, ''), 'elements'));
  assert(none.path === `/explorer/concept/${K.dog}/elements` && none.params.route === undefined, `a concept with no route stays with none; got ${show(none)}`);
});

test('TL6: stepLinks: "Whole graph" and "Concepts" open the Concepts table, a concept its overview, a table its tab, a node its word page; the last step none', () => {
  const { stepLinks } = trail('stepLinks');
  const t = [T('concepts'), C(K.dog), T('elements'), N(K.rover), N(K.schema)];
  const got = stepLinks(t);
  assert(Array.isArray(got) && got.length === t.length + 1, `stepLinks gives one entry for the graph step and one for each step of the trail (plan, "The module's shapes"); got ${show(got)}`);
  const want = ['/explorer/concepts', '/explorer/concepts', `/explorer/concept/${K.dog}`, `/explorer/concept/${K.dog}/elements`, `/explorer/node/${K.rover}?from=${K.dog}&route=concepts.c-${K.dog}.elements`];
  want.forEach((w, i) => sameAddress(got[i], w, `step ${i} of ${show(['Whole graph', 'Concepts', 'dog', 'Elements', 'Rover'])} (${ADR} Decision 2, "A step of the trail"; B25)`));
  assert(got[t.length] === null, `the last step, the page in view, has no link; got ${show(got[t.length])}`);
  const nodes = stepLinks([T('nodes'), N(K.x)]);
  sameAddress(nodes[1], '/explorer/nodes', 'the step "Nodes" opens the Nodes table');
  assert(nodes[2] === null, 'the Nodes row\'s word page is the last step');
  const rel = stepLinks([T('concepts'), C(K.dog), T('relationships'), N(K.rover), N(K.schema)]);
  sameAddress(rel[4], `/explorer/node/${K.rover}?from=${K.dog}&route=concepts.c-${K.dog}.relationships`, 'a node after a Relationships table step is seen from its concept');
  const core = stepLinks([T('concepts'), C(K.dog), T('core'), N(K.schema), N(K.x)]);
  sameAddress(core[4], `/explorer/node/${K.schema}?route=concepts.c-${K.dog}.core`, 'a node after a Core nodes table step has no from: the word page shows B11\'s first');
  const deep = stepLinks([T('concepts'), C(K.dog), T('elements'), N(K.rover), C(K.word), T('sets'), N(K.x)]);
  sameAddress(deep[5], `/explorer/concept/${K.word}?route=concepts.c-${K.dog}.elements.${K.rover}`, 'a concept step: its overview, with the steps before it as its route');
  sameAddress(deep[6], `/explorer/concept/${K.word}/sets?route=concepts.c-${K.dog}.elements.${K.rover}`, 'a table step: its concept on that tab, with the steps before the concept, in the view as it first shows');
  const cut = stepLinks([T('concepts'), CUT, N(K.x), N(K.y)]);
  assert(cut[2] === null, `the cut marker has no link; got ${show(cut[2])}`);
});

test('TL7: keep: a trail of more than twelve steps keeps "Whole graph", the first step, the cut marker and the last ten; twelve stand', () => {
  const { keep } = trail('keep');
  const nodes = (from, n) => Array.from({ length: n }, (_, i) => N(uuid(100 + from + i)));
  const ten = [T('concepts'), C(K.dog), T('elements'), ...nodes(0, 7)];
  assert(same(keep(ten), ten), `a route of ten is a trail of twelve with "Whole graph" and the page: it stands (${ADR} Decision 2, "Twelve steps"; the story's call: the twelve count "Whole graph"); got ${show(keep(ten))}`);
  const eleven = [...ten, N(uuid(200))];
  const kept = keep(eleven);
  const want = [T('concepts'), CUT, ...eleven.slice(-9)];
  assert(same(kept, want), `a route of eleven keeps its first step, the cut marker and its last nine: with "Whole graph" and the page, two and ten (criterion 7); got ${show(kept)}`);
  assert(same(keep(kept), kept), 'keeping again changes nothing: the marker is no step');
  const twelve = [...kept, N(uuid(201))];
  assert(same(keep(twelve), [T('concepts'), CUT, ...twelve.slice(-9)]), `one step more keeps one marker, not two side by side; got ${show(keep(twelve))}`);
  const long = [T('concepts'), C(K.dog), T('elements'), ...nodes(0, 20)];
  assert(keep(long).length === 11 && keep(long).filter((s) => s.cut).length === 1, `a route of 23 keeps 10 steps and one marker; got ${show(keep(long))}`);
});

test('TL8: dropGone: a node or concept step whose key is gone becomes the cut marker, the table step after it going too, neighbours folded', () => {
  const { dropGone } = trail('dropGone');
  const r = [T('concepts'), C(K.dog), T('elements'), N(K.rover), N(K.schema)];
  assert(same(dropGone(r, new Set()), r), 'nothing gone: the route stands');
  assert(same(dropGone(r, new Set([K.rover])), [T('concepts'), C(K.dog), T('elements'), CUT, N(K.schema)]), `Rover gone: X18 in its place (${ADR} Decision 2, "Steps that are gone"; criterion 7); got ${show(dropGone(r, new Set([K.rover])))}`);
  assert(same(dropGone(r, new Set([K.dog])), [T('concepts'), CUT, N(K.rover), N(K.schema)]), `dog gone: its Elements step goes with it, one marker for both (the story's call); got ${show(dropGone(r, new Set([K.dog])))}`);
  assert(same(dropGone(r, new Set([K.rover, K.schema])), [T('concepts'), C(K.dog), T('elements'), CUT]), `two gone side by side: one marker; got ${show(dropGone(r, new Set([K.rover, K.schema])))}`);
  const r2 = [T('concepts'), C(K.a), T('elements'), N(K.x), C(K.b), T('core'), N(K.y)];
  assert(same(dropGone(r2, new Set([K.b])), [T('concepts'), C(K.a), T('elements'), N(K.x), CUT, N(K.y)]), `a concept gone mid-route takes its table; got ${show(dropGone(r2, new Set([K.b])))}`);
  assert(same(dropGone([T('concepts'), CUT, N(K.x)], new Set([K.x])), [T('concepts'), CUT]), 'a gone step beside a marker folds into it');
});

test('TL9: fold, rule (e): more than six steps show the first two, { more: n } and the last three; six stand; open shows all; a marker counts as no step', () => {
  const { fold } = trail('fold');
  const items = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i}` }));
  const seven = items(7);
  assert(same(fold(seven, false), [seven[0], seven[1], { more: 2 }, seven[4], seven[5], seven[6]]), `seven steps: first two, "… 2 more", last three (${ADR} Decision 2, "Rule (e)"; criterion 2); got ${show(fold(seven, false))}`);
  assert(same(fold(items(6), false), items(6)), 'six steps stand');
  assert(same(fold(seven, true), seven), 'pressed, every step shows');
  const ten = items(10);
  assert(same(fold(ten, false), [ten[0], ten[1], { more: 5 }, ten[7], ten[8], ten[9]]), `ten steps hide five; got ${show(fold(ten, false))}`);
  const marked = [seven[0], seven[1], CUT, ...seven.slice(2)];
  assert(same(fold(marked, false), [seven[0], seven[1], { more: 2 }, seven[4], seven[5], seven[6]]), `the marker is hidden with the steps around it and counts as none; got ${show(fold(marked, false))}`);
  const sixMarked = [items(6)[0], items(6)[1], CUT, ...items(6).slice(2)];
  assert(same(fold(sixMarked, false), sixMarked), 'six steps and a marker stand');
});

test('TL10: cut: the story\'s figures, 32 characters standing, and a name with no whole word to keep', () => {
  const { cut } = trail('cut');
  const sep = ` ${ELLIPSIS} `;
  const figures = [
    ['superset for the concept of physics manuscripts', `superset for${sep}manuscripts`],
    ['JSON schema for the concept of dogs', `JSON schema${sep}concept of dogs`],
    ['primary property for the concept of dogs', `primary${sep}concept of dogs`],
    ['superset for the concept of dogs', 'superset for the concept of dogs'],
    ['NosFabrica/brainstorm_graperank_algorithm', `NosFabrica/bra${sep}perank_algorithm`],
    ['Standardization of Trust Metric Delivery Protocols', `Standardizatio${sep}Protocols`],
    ['Rover', 'Rover'],
    ['  dog  ', 'dog'],
  ];
  for (const [name, want] of figures) assert(cut(name) === want, `cut(${show(name)}) reads ${show(want)} (${ADR} Decision 2, "The middle cut"; criterion 3 and the story's call); got ${show(cut(name))}`);
  assert('superset for the concept of dogs'.length === 32, 'test bug: the figure of 32 characters');
  const thirtyThree = 'a'.repeat(10) + ' ' + 'b'.repeat(10) + ' ' + 'c'.repeat(11);
  assert(cut(thirtyThree) !== thirtyThree, `33 characters are cut; got ${show(cut(thirtyThree))}`);
  for (const [name] of figures) {
    const c = cut(name);
    if (c === name.trim()) continue;
    const [start, end] = c.split(sep);
    assert(start.length <= 14 && end.length <= 16, `at most 14 characters from the start and 16 from the end: ${show(c)}`);
  }
});

test('TL11: stepLabel: a table reads X172 or X177, a node or concept its name cut, X84 for none, its key cut to 8 until its name arrives', () => {
  const { stepLabel } = trail('stepLabel');
  const WORDS = fresh(WORDS_JS).WORDS;
  const names = new Map([[K.dog, 'dog'], [K.schema, 'JSON schema for the concept of dogs'], [K.x, null]]);
  const tables = { concepts: word('X172', 0), nodes: word('X172', 1), elements: word('X177', 1), sets: word('X177', 2), properties: word('X177', 3), core: word('X177', 4), relationships: word('X177', 5) };
  tables.picture = word('X172', 2); // the Picture page's own step (Amendment 3, item 3)
  for (const [t, want] of Object.entries(tables)) assert(stepLabel(T(t), names, WORDS) === want, `the table step ${t} reads ${show(want)} (${ADR} Decision 2, "Labels"); got ${show(stepLabel(T(t), names, WORDS))}`);
  assert(stepLabel(C(K.dog), names, WORDS) === 'dog', 'a concept step reads its name');
  assert(stepLabel(N(K.schema), names, WORDS) === `JSON schema ${ELLIPSIS} concept of dogs`, `a node step reads its name cut; got ${show(stepLabel(N(K.schema), names, WORDS))}`);
  assert(stepLabel(N(K.x), names, WORDS) === word('X84'), `a node with no name reads X84 "${word('X84')}"; got ${show(stepLabel(N(K.x), names, WORDS))}`);
  assert(stepLabel(N(K.rover), names, WORDS) === K.rover.slice(0, 8), `a node whose name has not arrived reads its key cut to 8 (B34); got ${show(stepLabel(N(K.rover), names, WORDS))}`);
  assert(stepLabel(C(K.word), names, WORDS) === K.word.slice(0, 8), 'and a concept step too');
});

test('TL12: ruleF: the route from where a node sits, for each `as` of Decision 3; a concept\'s page reads "concepts"; while unknown, no route', () => {
  const { pageOf } = address();
  const { ruleF } = trail('ruleF');
  const nodePage = pageOf(`/explorer/node/${K.x}`, '');
  const place = (as) => ({ as, concept: { tapestryKey: K.dog, name: 'dog' } });
  const table = { element: 'elements', superset: 'sets', set: 'sets', property: 'properties', conceptHeader: 'core', jsonSchema: 'core', primaryProperty: 'core', properties: 'core', propertyTreeGraph: 'core', conceptGraph: 'core', coreNodesGraph: 'core' };
  for (const [as, t] of Object.entries(table)) {
    const got = ruleF(nodePage, place(as));
    assert(same(got, [T('concepts'), C(K.dog), T(t)]), `a node in place ${as} sits under dog's ${t} (${ADR} Decision 3, the table of rule f); got ${show(got)}`);
  }
  assert(same(ruleF(nodePage, null), [T('nodes')]), `a node that sits nowhere: "Whole graph › Nodes › {name}" (the story's call); got ${show(ruleF(nodePage, null))}`);
  assert(ruleF(nodePage, undefined) === null, `while the place is not known, no route: the trail is "Whole graph" and the page (${ADR} Decision 4); got ${show(ruleF(nodePage, undefined))}`);
  for (const tab of ['', '/elements', '/core']) {
    const got = ruleF(pageOf(`/explorer/concept/${K.dog}${tab}`, ''), undefined);
    assert(same(got, [T('concepts')]), `a concept on any tab: "Whole graph › Concepts › {concept}" with no read (${ADR} Decision 3, last line); got ${show(got)}`);
  }
  assert(same(ruleF(pageOf('/explorer/concepts', ''), undefined), []) && same(ruleF(pageOf('/explorer/nodes', ''), undefined), []), 'the graph\'s two tables: no step before their own');
  assert(same(ruleF(pageOf('/explorer/picture', ''), undefined), []), `the Picture page: no step before its own (${ADR} Amendment 3, item 2); got ${show(ruleF(pageOf('/explorer/picture', ''), undefined))}`);
});

test('TL13: WORDS holds X8, X12, X13, X14, X15, X17 and X18, each as the words file gives it', () => {
  const { WORDS } = fresh(WORDS_JS);
  for (const id of ['X8', 'X12', 'X13', 'X14', 'X15', 'X17', 'X18']) {
    assert(WORDS[id] === word(id), `WORDS.${id} is ${show(word(id))} (${ADR} Decision 7); got ${show(WORDS[id])}`);
  }
  assert(WORDS.X17 === `${ELLIPSIS} {n} more`, 'X17 keeps its slot {n}');
});

test('TL14: explorerTrail.js is plain CommonJS that needs nothing but ./explorerAddress; ui/vite.config.js aliases it as @tapestry/explorerTrail', () => {
  assert(fs.existsSync(TRAIL), `src/lib/explorerTrail.js does not exist yet (${ADR} Implementation notes)`);
  const src = fs.readFileSync(TRAIL, 'utf8');
  assert(/module\.exports\s*=/.test(src) && !/^\s*import\s/m.test(src) && !/\bexport\s+(default|const|function)\b/.test(src), 'explorerTrail.js uses module.exports and no ESM syntax');
  const requires = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert(requires.every((r) => r === './explorerAddress' || r === './explorerAddress.js'), `explorerTrail.js requires nothing but ./explorerAddress; got ${show(requires)}`);
  const vite = fs.readFileSync(VITE, 'utf8');
  assert(/['"]@tapestry\/explorerTrail['"]\s*:/.test(vite), 'ui/vite.config.js aliases @tapestry/explorerTrail');
  assert(/new URL\(\s*['"]\.\.\/src\/lib\/explorerTrail\.js['"]/.test(vite), 'the alias points to ../src/lib/explorerTrail.js, as the other Explorer modules do');
  assert(/\/src\\\/lib\\\/explorerTrail/.test(vite), 'explorerTrail is in the CommonJS include list beside the other Explorer modules');
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #1: the route and the trail's rules under src/lib${NL}`);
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
