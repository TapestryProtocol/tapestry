'use strict';
/**
 * graph search — its own suite (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/8-search.md (AC1–AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0008-search.md (Decisions 1–9)
 *
 * Stack-free: every request goes through test/helpers/operationsHarness.js, over a graph test/helpers/searchGraph.js
 * seeds for test/helpers/graphFake.js. The graph's full-text index is test/helpers/fulltextFake.js's: Unicode's words, as
 * the standard analyzer splits them, and a score that is the same each time for the same graph. Where a test says a
 * match scores higher, it is that fake's score; on a live stack it is Lucene's. A page's cursor is read from one harness
 * run and sent in the next, over the same graph, and the graph is changed between runs where a test says so.
 *
 * Only what the story and the ADR pin is checked: which nodes come back, with which facts, field, passage and words, in
 * what order, what is counted, and what is refused. How search reads the index, checks a match and cuts a passage is
 * the Implementer's.
 *
 *   SR1  a word in an element's field finds it, with that field; a word in a concept's description finds the concept,
 *        and so does its plural, which is one level down in its JSON
 *   SR2  whole words only, ignoring case: og finds nothing though "dog" is in a statement; DOG finds it; hardcod nothing
 *   SR3  a field's name is no text: statement finds only the rule whose statement holds the word; strength and
 *        wordTypes find nothing, though every rule's JSON names them
 *   SR4  tag nodes and change entries are never answered, and a word only in a tag search doesn't read finds nothing
 *   SR5  a search that matches nothing answers an empty list
 *   SR6  the words: stop words left out unless q has only them, lowercased, each once; q comes back trimmed; Lucene's
 *        syntax in q is never syntax
 *   SR7  a plain plural or singular matches: relays and relay each find both; decide doesn't find decided
 *   SR8  the word section's slug, name, title and wordTypes are no text: header and concept find nothing
 *   SR9  each match is its five facts, kind, concepts, field, passage and words, and nothing more; the kinds; a match's
 *        concepts by name then tapestryKey, through its sets
 *   SR10 the field it matched in: name, description, rule.statement, document.description, document.headings,
 *        conceptHeader.description; of texts holding as many words, the first in the order of Decision 3
 *   SR11 the passage: at most 200 characters, holding a word searched for, from before the first one; a cut end is
 *        marked …; a long field is never answered whole, a short one is
 *   SR12 no match comes with a path: search packages no walk yet (Decision 8)
 *   SR13 best first: a match with every word before one with some, even at a lower score; then the higher score; then
 *        the lower tapestryKey. A text holding a word's form holds that word, so a q holding a word and its own plural
 *        or singular has matches holding every word
 *   SR14 the cursors page through every match once, in order; every page counts the whole list
 *   SR15 a limit of 0 or 201 is refused naming limit
 *   SR16 a cursor for other words, another kind, concept or point of view, or another read, is refused invalid-cursor;
 *        one for the same words, written otherwise, is not
 *   SR17 a match added between two pages, ranked after the last one read, leaves every other answered once
 *   SR18 kind=concept answers only concept headers, kind=set only supersets and sets with an address; any other kind is
 *        refused naming kind
 *   SR19 concept narrows a search to its elements, through its sets; a node in two concepts is under each
 *   SR20 concept refusals: not a key; no node or a change entry, unknown-node; a superset or an element, not-a-concept
 *   SR21 the owner's point of view by default: kept and leftOut across the whole list, on a page of one
 *   SR22 everyone answers every author's; the owner's pubkey is the owner; another pubkey unknown-pov; a malformed one
 *        invalid-input
 *   SR23 nothing about a point of view is stored: a new score answers differently, with no write between
 *   SR24 before the owner's scores exist, only the instance's own count, and the answer says so
 *   SR25 q refusals: none, missing-input; spaces, punctuation only, a control character, a text-direction control or an
 *        invisible character, bad-query; 301 characters, invalid-input; 300 characters answer
 *   SR26 an input search doesn't take is refused unknown-input
 *   SR27 the index not ready: populating or missing answers 409 search-not-ready, saying which and how far it has filled
 *        (409, not 503: a refusal's status is a 4xx; ADR 0008 Amendment 1)
 *   SR28 a node whose JSON is offloaded is found by its name, and the answer counts such nodes
 *   SR29 the bound: 5,001 matches answer complete false, the 5,000 best counted, pages of 50 by default and of 200 at
 *        most; 5,000 matches answer complete true
 *   SR30 a visitor gets 401 and a stranger 403; an admin gets what the owner gets
 *   SR31 it writes nothing: it only reads, the graph is as it was, and no change entry is recorded
 *   SR32 the command answers what the route answers, refusals included
 *   SR33 it is listed for an admin with its inputs and refusals, and has its /docs entry
 *   SR34 the catalog and reads.js say how search answers and pages (Decision 9)
 *   SR35 view=lean returns compact hits (key, name, kind, concepts as { tapestryKey, name }, field, passage only when
 *        different from name, and words only on multi-word queries), validates against result.schema, and matches CLI
 *   SR36 view defaults to full, rejects invalid view, pages view=lean in identical rank order, and accepts a cursor
 *        between full and lean pages
 *   SR37 all-digit queries skip only exact system-written timestamp paths (and writer-built stamp spans in dated
 *        system names/slugs) on nodes belonging to this instance's system concept (z tag), keeping author concepts
 *        sharing section/field names and all non-digit queries untouched (ADR 0008 Amendment 3)
 *   SR38 src/lib/system-stamps.js is frozen, stack-free, shared by search, normalize writers (including restore-brain
 *        and dated-name builders), and api/adoption, verified against _seed.js and all pure readers, and documented
 *   SR39 live stack-free drift guard: running every normalize dated-record writer produces no unlisted date-shaped
 *        field and no bare-number match leak through _search.js, and every toISOString() writer in normalize is listed
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { writeState } = require('../../helpers/graphFake');
const { seedSearch, seedSearchBound, PEERS, FIXED_KEYS } = require('../../helpers/searchGraph');

const { ROOT, OWNER, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph search');

const ROUTE = '/api/tapestry/graph/search';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/search.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const MATCH_KEYS = ['address', 'author', 'concepts', 'field', 'kind', 'name', 'own', 'passage', 'tapestryKey', 'words'];
const ANSWER_KEYS = ['complete', 'concept', 'cursor', 'kept', 'kind', 'leftOut', 'matches', 'offloaded', 'pov', 'q', 'words'];
const INPUTS = ['concept', 'cursor', 'kind', 'limit', 'pov', 'q', 'view'];
const LEAN_ANSWER_KEYS = ['complete', 'cursor', 'kept', 'leftOut', 'matches', 'offloaded'];
const LEAN_MATCH_KEYS = ['concepts', 'field', 'kind', 'name', 'passage', 'tapestryKey'];
const LEAN_MATCH_KEYS_NO_PASSAGE = ['concepts', 'field', 'kind', 'name', 'tapestryKey'];
const LEAN_MATCH_KEYS_MULTI = ['concepts', 'field', 'kind', 'name', 'passage', 'tapestryKey', 'words'];
const BOUND = 5000;
const PASSAGE = 200;
/** A tapestryKey no node of the seeds has. */
const UNKNOWN = '0c0c0c0c-0000-4000-8000-00000000cccc';
/** Characters search refuses in q, made from their code points so this file holds none of them. */
const BELL = String.fromCharCode(7);
const RTL_OVERRIDE = String.fromCharCode(0x202e);
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/search.js does not exist yet (ADR graph-operations-first-slice/0008, Implementation notes)');
}

/** A query string; a list becomes one value for each item. */
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    for (const x of [].concat(v)) u.append(k, String(x));
  }
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, caller, params = {}) => ({ id, method: 'GET', url: q(ROUTE, params), caller });
/** One harness run of `requests` (and `cli`) over the graph in `file`. */
const runOver = (file, requests, cli = [], opts = {}) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('search-run-'), ...opts }));
const fileOf = (seed) => seed.file(tmp('search-graph-'));

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body)}`);
  assert(x.body && x.body.data && Array.isArray(x.body.data.matches), `${id} answers { matches, … }; got ${show(x.body && x.body.data)}`);
  return x.body.data;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: ${status} ${code}; got ${x.status} ${show(x.body)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}

const named = (k) => (key) => Object.keys(k).find((n) => k[n] === key) || key;
const namesOf = (k, d) => d.matches.map((m) => named(k)(m.tapestryKey));
const sorted = (xs) => [...xs].sort();
const byName = (k, d, name) => d.matches.find((m) => m.tapestryKey === k[name]);
/** The same set of names, in any order. */
function sameSet(k, d, want, label) {
  const got = sorted(namesOf(k, d));
  assert(show(got) === show(sorted(want)), `${label}: matches ${show(sorted(want))}; got ${show(got)}`);
}

/** A cursor's JSON, [read, scope, position], and a cursor made from one. */
const opened = (cursor) => JSON.parse(Buffer.from(String(cursor), 'base64url').toString('utf8'));
const sealed = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');

// ── the main run: one seeded graph, most of the requests ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedSearch();
  const file = fileOf(seed);
  const k = seed.keys;
  const before = S.readState(file);
  const all = { pov: 'everyone', limit: 200 };
  const a = runOver(file, [
    // what a word finds
    get('hardcode', 'owner', { q: 'hardcode' }),
    get('repository', 'owner', { q: 'repository' }),
    get('specification', 'owner', { q: 'specification' }),
    get('runtime', 'owner', { q: 'runtime' }),
    get('og', 'owner', { q: 'og', ...all }),
    get('DOG', 'owner', { q: 'DOG', ...all }),
    get('hardcod', 'owner', { q: 'hardcod', ...all }),
    get('statement', 'owner', { q: 'statement', ...all }),
    get('strength', 'owner', { q: 'strength', ...all }),
    get('wordTypes', 'owner', { q: 'wordTypes', ...all }),
    get('epsilon', 'owner', { q: 'epsilonword', ...all }),
    get('zeta', 'owner', { q: 'zetaword', ...all }),
    get('nothing', 'owner', { q: 'nosuchwordanywhere' }),
    get('header', 'owner', { q: 'header', ...all }),
    get('concept-word', 'owner', { q: 'concept', ...all }),
    get('mice', 'owner', { q: 'mice', ...all }),
    // the words
    get('stop', 'owner', { q: '  is it decided and still in force  ', ...all }),
    get('only-stop', 'owner', { q: 'the', ...all }),
    get('repeats', 'owner', { q: 'Relay RELAY relay', ...all }),
    get('syntax', 'owner', { q: '+mustword -neverword (x) [0 TO 9] a*b foo~2 "quoted" back\\slash: kind:39999', ...all }),
    get('relays', 'owner', { q: 'relays', ...all }),
    get('relay', 'owner', { q: 'relay', ...all }),
    get('decide', 'owner', { q: 'decide', ...all }),
    // a match, its field and passage
    get('iota', 'owner', { q: 'iotaword', ...all }),
    get('every', 'owner', { q: 'every', ...all }),
    get('bind', 'owner', { q: 'bind', ...all }),
    get('kappa', 'owner', { q: 'kappaword', ...all }),
    get('hints', 'owner', { q: 'location hints', ...all }),
    get('pov-all', 'owner', { q: 'epsilonword', ...all }),
    // the order
    get('tiers', 'owner', { q: 'alphaword betaword', ...all }),
    get('ties', 'owner', { q: 'gammaword deltaword', ...all }),
    get('tier-forms', 'owner', { q: 'alphaword alphawords betaword', ...all }),
    get('relay-pair', 'owner', { q: 'relay relays', ...all }),
    get('limit-0', 'owner', { q: 'epsilonword', limit: 0 }),
    get('limit-201', 'owner', { q: 'epsilonword', limit: 201 }),
    get('page-1', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 3 }),
    // kind and concept
    get('every-concept', 'owner', { q: 'every', kind: 'concept', ...all }),
    get('repository-concept', 'owner', { q: 'repository', kind: 'concept', ...all }),
    get('every-set', 'owner', { q: 'every', kind: 'set', ...all }),
    get('bind-set', 'owner', { q: 'bind', kind: 'set', ...all }),
    get('kind-node', 'owner', { q: 'every', kind: 'node' }),
    get('iota-rule', 'owner', { q: 'iotaword', concept: k.ruleHeader, ...all }),
    get('iota-document', 'owner', { q: 'iotaword', concept: k.docHeader, ...all }),
    get('iota-rule-set', 'owner', { q: 'iotaword', concept: k.ruleHeader, kind: 'set', ...all }),
    get('hardcode-document', 'owner', { q: 'hardcode', concept: k.docHeader, ...all }),
    get('concept-bad', 'owner', { q: 'iotaword', concept: 'not-a-key' }),
    get('concept-unknown', 'owner', { q: 'iotaword', concept: UNKNOWN }),
    get('concept-entry', 'owner', { q: 'iotaword', concept: k.change }),
    get('concept-superset', 'owner', { q: 'iotaword', concept: k.ruleSuperset }),
    get('concept-element', 'owner', { q: 'iotaword', concept: k.ruleTa }),
    // the point of view
    get('pov-owner', 'owner', { q: 'epsilonword', limit: 200 }),
    get('pov-owner-1', 'owner', { q: 'epsilonword', limit: 1 }),
    get('pov-owner-named', 'owner', { q: 'epsilonword', pov: 'owner', limit: 200 }),
    get('pov-owner-pubkey', 'owner', { q: 'epsilonword', pov: OWNER, limit: 200 }),
    get('pov-stranger', 'owner', { q: 'epsilonword', pov: PEERS.stranger }),
    get('pov-house', 'owner', { q: 'epsilonword', pov: 'house' }),
    // refusals
    get('no-q', 'owner', { pov: 'everyone' }),
    get('q-spaces', 'owner', { q: '   ' }),
    get('q-punctuation', 'owner', { q: '-- !! ??' }),
    get('q-control', 'owner', { q: `alpha${BELL}word` }),
    get('q-direction', 'owner', { q: `alpha${RTL_OVERRIDE}word` }),
    get('q-invisible', 'owner', { q: `alpha${ZERO_WIDTH_SPACE}word` }),
    get('q-301', 'owner', { q: 'x'.repeat(301) }),
    get('q-300', 'owner', { q: 'x '.repeat(150) }),
    get('unknown-input', 'owner', { q: 'hardcode', foo: '1' }),
    get('offloaded', 'owner', { q: 'thetaword', ...all }),
    // who may call
    get('visitor', 'visitor', { q: 'epsilonword' }),
    get('stranger', 'stranger', { q: 'epsilonword' }),
    get('owner-same', 'owner', { q: 'epsilonword', limit: 200 }),
    get('admin-same', 'admin', { q: 'epsilonword', limit: 200 }),
    // the route and the command
    get('route-hardcode', 'owner', { q: 'hardcode', limit: 5 }),
    get('route-iota', 'owner', { q: 'iotaword', concept: k.ruleHeader, pov: 'everyone' }),
    get('route-refusal', 'owner', { q: 'iotaword', concept: k.change }),
    // lean view
    get('lean-iota', 'owner', { q: 'iotaword', view: 'lean', ...all }),
    get('lean-runtime', 'owner', { q: 'runtime', view: 'lean', ...all }),
    get('lean-hardcode', 'owner', { q: 'hardcode', view: 'lean', ...all }),
    get('lean-repo', 'owner', { q: 'repository', view: 'lean', ...all }),
    get('lean-tiers', 'owner', { q: 'alphaword betaword', view: 'lean', ...all }),
    get('full-explicit', 'owner', { q: 'iotaword', view: 'full', ...all }),
    get('view-bad', 'owner', { q: 'iotaword', view: 'compact' }),
    get('route-lean-hardcode', 'owner', { q: 'hardcode', view: 'lean', limit: 5 }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli-hardcode', argv: ['graph', 'search', '--q', 'hardcode', '--limit', '5'] },
    { id: 'cli-iota', argv: ['graph', 'search', '--q', 'iotaword', '--concept', k.ruleHeader, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', 'search', '--q', 'iotaword', '--concept', k.change] },
    { id: 'cli-lean-hardcode', argv: ['graph', 'search', '--q', 'hardcode', '--view', 'lean', '--limit', '5'] },
  ]);
  MAIN = { a, seed, k, file, before };
  return MAIN;
}

/** Page through `params` from its first page, one harness run a page, over `file`; [pages]. */
function pagesOf(file, params, { most = 20 } = {}) {
  const pages = [];
  let cursor;
  for (let i = 0; i < most; i++) {
    const a = runOver(file, [get('page', 'owner', { ...params, cursor })]);
    const d = ok(a, 'page');
    pages.push(d);
    if (d.cursor === null) return pages;
    assert(typeof d.cursor === 'string' && d.cursor.length > 0, `a page's cursor is text, or null on the last; got ${show(d.cursor)}`);
    cursor = d.cursor;
  }
  throw new Error(`the pages did not end within ${most} pages`);
}

// ── AC1: what a word finds ──

test('SR1: a word in an element\'s field finds it, with that field; a word in a concept\'s description finds the concept, and so does its plural', () => {
  const { a, k } = main();
  const hard = ok(a, 'hardcode');
  assert(show(namesOf(k, hard)) === show(['ruleTa']), `hardcode finds the rule whose statement holds it, and nothing else; got ${show(namesOf(k, hard))}`);
  const m = hard.matches[0];
  assert(m.field === 'rule.statement' && /hardcode/i.test(m.passage) && show(m.words) === show(['hardcode']), `it matched in rule.statement, with a passage holding the word; got ${show({ field: m.field, passage: m.passage, words: m.words })}`);
  const repo = ok(a, 'repository');
  assert(show(namesOf(k, repo)) === show(['docHeader']) && repo.matches[0].kind === 'concept', `repository finds the document concept by its description; got ${show(repo.matches)}`);
  const spec = ok(a, 'specification');
  assert(show(namesOf(k, spec)) === show(['ruleHeader']) && spec.matches[0].kind === 'concept', `specification finds the rule concept by its description; got ${show(spec.matches)}`);
  const mice = ok(a, 'mice');
  assert(show(namesOf(k, mice)) === show(['mouseHeader']) && mice.matches[0].kind === 'concept', `mice finds the mouse concept by its plural, which is no form of its name; got ${show(namesOf(k, mice))}`);
  assert(mice.matches[0].field === 'conceptHeader.oNames.plural' && mice.matches[0].passage === 'mice', `it matched in conceptHeader.oNames.plural, a field one level down in its JSON; got ${show({ field: mice.matches[0].field, passage: mice.matches[0].passage })}`);
});

test('SR2: whole words only, ignoring case: og finds nothing though "dog" is in a statement; DOG finds it; hardcod finds nothing', () => {
  const { a, k } = main();
  assert(ok(a, 'og').matches.length === 0, `og is a part of "dog", not a word of any text; got ${show(namesOf(k, ok(a, 'og')))}`);
  assert(show(namesOf(k, ok(a, 'DOG'))) === show(['ruleDog']), `DOG finds the rule whose statement says "dog", whatever the case; got ${show(namesOf(k, ok(a, 'DOG')))}`);
  assert(ok(a, 'hardcod').matches.length === 0, `hardcod is a part of "hardcode"; got ${show(namesOf(k, ok(a, 'hardcod')))}`);
});

test('SR3: a field\'s name is no text: statement finds only the rule whose statement holds it; strength and wordTypes find nothing', () => {
  const { a, k } = main();
  const st = ok(a, 'statement');
  assert(show(namesOf(k, st)) === show(['ruleKey']), `every rule's JSON has a field named statement, but only ruleKey's statement says the word; got ${show(namesOf(k, st))}`);
  assert(st.kept === 1 && st.leftOut === 0, `the counts count matches, not the nodes the index found by a key; got kept ${st.kept}, leftOut ${st.leftOut}`);
  assert(ok(a, 'strength').matches.length === 0, `strength names a field of every rule, and is in no value; got ${show(namesOf(k, ok(a, 'strength')))}`);
  assert(ok(a, 'wordTypes').matches.length === 0, `wordTypes names a field of every word section; got ${show(namesOf(k, ok(a, 'wordTypes')))}`);
});

test('SR4: tag nodes and change entries are never answered, and a word only in a tag search doesn\'t read finds nothing', () => {
  const { a, k, seed } = main();
  const e = ok(a, 'epsilon');
  sameSet(k, e, ['povTa', 'povOwner', 'povAnon', 'povHi', 'povLo', 'povNoScore', 'povNoUser'], 'epsilonword, from everyone\'s point of view');
  const tagKeys = new Set(seed.state.nodes.filter((n) => n.labels.includes('NostrEventTag')).map((n) => n.props.tapestryKey));
  for (const m of e.matches) assert(!tagKeys.has(m.tapestryKey), `a tag node is never a match; got ${m.tapestryKey}`);
  assert(!e.matches.some((m) => m.tapestryKey === k.change), 'the change entry named "epsilonword change" is never a match');
  assert(ok(a, 'zeta').matches.length === 0, `zetaword is only in a d tag, which isn't one of a node's texts; got ${show(namesOf(k, ok(a, 'zeta')))}`);
});

test('SR5: a search that matches nothing answers an empty list', () => {
  const { a } = main();
  const d = ok(a, 'nothing');
  assert(d.matches.length === 0 && d.kept === 0 && d.leftOut === 0 && d.complete === true && d.cursor === null, `no match: an empty list, nothing counted, complete, no cursor; got ${show(d)}`);
});

test('SR6: the words: stop words left out unless q has only them, lowercased, each once; q comes back trimmed; Lucene\'s syntax in q is never syntax', () => {
  const { a } = main();
  const stop = ok(a, 'stop');
  assert(stop.q === 'is it decided and still in force', `q comes back as given, trimmed; got ${show(stop.q)}`);
  assert(show(stop.words) === show(['decided', 'still', 'force']), `is, it, and and in are stop words, left out when q has others; got ${show(stop.words)}`);
  assert(show(ok(a, 'only-stop').words) === show(['the']), `a q of only stop words searches them; got ${show(ok(a, 'only-stop').words)}`);
  assert(show(ok(a, 'repeats').words) === show(['relay']), `the words are lowercased, each once; got ${show(ok(a, 'repeats').words)}`);
  const syn = ok(a, 'syntax');
  assert(syn.words.every((w) => /^[\p{L}\p{N}._':]+$/u.test(w) && !/[+\-()[\]*~"\\]/.test(w)), `Lucene's syntax in q is never a word: no +, -, ( ), [ ], *, ~, " or \\; got ${show(syn.words)}`);
  assert(syn.words.includes('mustword') && syn.words.includes('neverword') && syn.words.includes('39999'), `the words around the syntax are searched for; got ${show(syn.words)}`);
});

test('SR7: a plain plural or singular matches: relays and relay each find both; decide doesn\'t find decided', () => {
  const { a, k } = main();
  sameSet(k, ok(a, 'relays'), ['ruleRelay', 'ruleRelays'], 'relays');
  sameSet(k, ok(a, 'relay'), ['ruleRelay', 'ruleRelays'], 'relay');
  assert(ok(a, 'decide').matches.length === 0, `only plurals match as one word: decide doesn't find "decided"; got ${show(namesOf(k, ok(a, 'decide')))}`);
});

test('SR8: the word section\'s slug, name, title and wordTypes are no text: header and concept find nothing', () => {
  const { a, k } = main();
  assert(ok(a, 'header').matches.length === 0, `"concept header for the concept of rules" is the word section's boilerplate; got ${show(namesOf(k, ok(a, 'header')))}`);
  assert(ok(a, 'concept-word').matches.length === 0, `concept is only in the boilerplate; got ${show(namesOf(k, ok(a, 'concept-word')))}`);
});

// ── AC2: each match ──

test('SR9: each match is its five facts, kind, concepts, field, passage and words, and nothing more; the kinds; its concepts by name, through its sets', () => {
  const { a, k, seed } = main();
  const d = ok(a, 'iota');
  assert(show(sorted(Object.keys(d))) === show(ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}; got ${show(sorted(Object.keys(d)))}`);
  sameSet(k, d, ['ruleDoc', 'ruleMust'], 'iotaword');
  for (const m of d.matches) assert(show(sorted(Object.keys(m))) === show(MATCH_KEYS), `a match is ${show(MATCH_KEYS)}; got ${show(sorted(Object.keys(m)))}`);
  const doc = byName(k, d, 'ruleDoc');
  assert(doc.address === seed.uuids.ruleDoc && doc.author === TA && doc.own === true && doc.name === 'Shared item', `its five facts; got ${show(doc)}`);
  assert(show(doc.concepts) === show([{ tapestryKey: k.docHeader, name: 'document' }, { tapestryKey: k.ruleHeader, name: 'rule' }]), `an element of two concepts names both, by name; got ${show(doc.concepts)}`);
  assert(show(byName(k, d, 'ruleMust').concepts) === show([{ tapestryKey: k.ruleHeader, name: 'rule' }]), `an element of a set names the concept above it; got ${show(byName(k, d, 'ruleMust').concepts)}`);
  const every = ok(a, 'every');
  sameSet(k, every, ['cardSet', 'ruleSuperset', 'docSuperset', 'ruleDog'], 'every');
  const kinds = Object.fromEntries(every.matches.map((m) => [named(k)(m.tapestryKey), m.kind]));
  assert(show(kinds) === show({ ...kinds, cardSet: 'node', ruleSuperset: 'superset', docSuperset: 'superset', ruleDog: 'node' }), `kinds as graph resolve answers them: a superset; a node labelled Set with no address is a node; got ${show(kinds)}`);
  const bind = ok(a, 'bind');
  sameSet(k, bind, ['mustSet', 'ruleBind'], 'bind');
  assert(byName(k, bind, 'mustSet').kind === 'set', `a set with an address is a set; got ${show(byName(k, bind, 'mustSet'))}`);
  assert(show(byName(k, ok(a, 'repository'), 'docHeader').concepts) === show([]), 'a concept header is an element of no concept here');
  const own = Object.fromEntries(ok(a, 'pov-all').matches.map((m) => [named(k)(m.tapestryKey), [m.author, m.own]]));
  assert(show(own.povAnon) === show([null, true]) && show(own.povHi) === show([PEERS.hi, false]) && show(own.povOwner) === show([OWNER, true]), `author and own, as C3 answers them; got ${show(own)}`);
});

test('SR10: the field it matched in: name, description, rule.statement, document.description, document.headings, conceptHeader.description', () => {
  const { a, k } = main();
  const field = (id, name) => { const m = byName(k, ok(a, id), name); assert(m, `${id} finds ${name}`); return m.field; };
  assert(field('hardcode', 'ruleTa') === 'rule.statement', `a rule's statement is rule.statement; got ${field('hardcode', 'ruleTa')}`);
  assert(field('runtime', 'ruleTa') === 'name', `the name holds runtime as the statement does: the name comes first; got ${field('runtime', 'ruleTa')}`);
  assert(field('specification', 'ruleHeader') === 'description', `the description tag comes before the JSON; got ${field('specification', 'ruleHeader')}`);
  assert(field('repository', 'docHeader') === 'conceptHeader.description', `a concept's description in its JSON is conceptHeader.description; got ${field('repository', 'docHeader')}`);
  assert(field('kappa', 'docLong') === 'document.description', `kappaword is in the description and in a heading: the description comes first; got ${field('kappa', 'docLong')}`);
  const hints = byName(k, ok(a, 'hints'), 'docLong');
  assert(hints.field === 'document.headings' && hints.passage === 'Map location hints', `the heading holding both words, whole: document.headings; got ${show({ field: hints.field, passage: hints.passage })}`);
  assert(show(hints.words) === show(['location', 'hints']), `the words it holds, in q's order; got ${show(hints.words)}`);
});

test('SR11: the passage: at most 200 characters, holding a word searched for, from before the first one; … at a cut end; a long field never whole', () => {
  const { a, k, seed } = main();
  const m = byName(k, ok(a, 'kappa'), 'docLong');
  const json = JSON.parse(seed.state.nodes.find((n) => n.props.type === 'json' && n.props.value.includes('Field guide')).props.value);
  const description = json.document.description;
  assert(description.length > PASSAGE, `the seed's description is longer than a passage (${description.length})`);
  assert(typeof m.passage === 'string' && m.passage.length <= PASSAGE, `a passage is at most ${PASSAGE} characters; got ${m.passage && m.passage.length}`);
  assert(/kappaword/i.test(m.passage), `the passage holds the word; got ${show(m.passage)}`);
  assert(m.passage.startsWith('…') && m.passage.endsWith('…'), `the word is past the start and well before the end, so both ends are cut and marked …; got ${show(m.passage)}`);
  const body = m.passage.replace(/^…/, '').replace(/…$/, '');
  assert(description.includes(body), `the passage is cut from the text it names; got ${show(m.passage)}`);
  assert(body.toLowerCase().indexOf('kappaword') > 0, `it starts before the word; got ${show(m.passage)}`);
  for (const id of ['hardcode', 'kappa', 'hints', 'iota', 'stop', 'tiers']) for (const x of ok(a, id).matches) assert(x.passage.length <= PASSAGE, `${id}: every passage is at most ${PASSAGE} characters`);
});

test('SR12: no match comes with a path: search packages no walk yet', () => {
  const { a } = main();
  for (const id of ['hardcode', 'iota', 'every', 'pov-all', 'repository']) {
    for (const m of ok(a, id).matches) {
      assert(!('path' in m) && !('depth' in m) && !('start' in m), `${id}: no node is answered because a walk reached it (ADR 0008 Decision 8); got ${show(m)}`);
      assert(typeof m.passage === 'string' && m.passage.length > 0, `${id}: every match comes with a passage`);
    }
  }
});

// ── AC3: the order, and paging ──

test('SR13: best first: every word before some, even at a lower score; then the higher score; then the lower tapestryKey; a word\'s form holds the word, so a word and its own plural can both be held', () => {
  const { a, k } = main();
  const tiers = ok(a, 'tiers');
  assert(show(namesOf(k, tiers)) === show(['tierBoth', 'tierAlpha4', 'tierAlpha1']), `tierBoth holds both words though tierAlpha4 scores higher; then the higher score; got ${show(namesOf(k, tiers))}`);
  assert(show(tiers.matches.map((m) => m.words)) === show([['alphaword', 'betaword'], ['alphaword'], ['alphaword']]), `the words each holds; got ${show(tiers.matches.map((m) => m.words))}`);
  const ties = ok(a, 'ties');
  assert(show(namesOf(k, ties)) === show(['tieC', 'tieA', 'tieB']), `tieC scores higher; tieA and tieB score the same and come by tapestryKey (${FIXED_KEYS.tieA} < ${FIXED_KEYS.tieB}); got ${show(namesOf(k, ties))}`);
  // A word and its own plural are two words, and a text holding either form holds both (Decision 3).
  const forms = ok(a, 'tier-forms');
  assert(show(namesOf(k, forms)) === show(['tierBoth', 'tierAlpha4', 'tierAlpha1']), `alphaword alphawords betaword: tierBoth holds every word, alphawords by its singular, so it comes first though tierAlpha4 scores higher; got ${show(namesOf(k, forms))}`);
  assert(show(forms.matches.map((m) => m.words)) === show([['alphaword', 'alphawords', 'betaword'], ['alphaword', 'alphawords'], ['alphaword', 'alphawords']]), `a text holding alphaword holds alphawords too; got ${show(forms.matches.map((m) => m.words))}`);
  const pair = ok(a, 'relay-pair');
  sameSet(k, pair, ['ruleRelay', 'ruleRelays'], 'relay relays');
  assert(pair.matches.every((m) => show(m.words) === show(['relay', 'relays'])), `relay relays: each rule holds both words, by one form or the other; got ${show(pair.matches.map((m) => m.words))}`);
});

test('SR14: the cursors page through every match once, in order; every page counts the whole list', () => {
  const { a, file } = main();
  const whole = ok(a, 'pov-all');
  const pages = pagesOf(file, { q: 'epsilonword', pov: 'everyone', limit: 3 });
  assert(show(pages.map((p) => p.matches.length)) === show([3, 3, 1]), `pages of 3, 3 and 1; got ${show(pages.map((p) => p.matches.length))}`);
  const keys = pages.flatMap((p) => p.matches.map((m) => m.tapestryKey));
  assert(show(keys) === show(whole.matches.map((m) => m.tapestryKey)), `the pages hold the whole list's matches, once each, in its order; got ${show(keys)}`);
  assert(pages.every((p) => p.kept === 7 && p.leftOut === 0 && p.complete === true), `every page counts the whole list; got ${show(pages.map((p) => [p.kept, p.leftOut, p.complete]))}`);
  assert(pages[pages.length - 1].cursor === null, 'the last page\'s cursor is null');
  assert(show(ok(a, 'page-1').matches) === show(pages[0].matches), 'the first page is the same each time');
});

test('SR15: a limit of 0 or 201 is refused naming limit', () => {
  const { a } = main();
  refused(a, 'limit-0', 400, 'invalid-input', 'limit');
  refused(a, 'limit-201', 400, 'invalid-input', 'limit');
});

test('SR16: a cursor for other words, kind, concept or point of view, or another read\'s, is refused invalid-cursor; the same words written otherwise are not', () => {
  const { a, k, file } = main();
  needDecl();
  const cursor = ok(a, 'page-1').cursor;
  assert(typeof cursor === 'string', 'the first page of three has a cursor');
  const [read, scope, position] = opened(cursor);
  const other = runOver(file, [
    get('other-words', 'owner', { q: 'alphaword', pov: 'everyone', limit: 3, cursor }),
    get('other-kind', 'owner', { q: 'epsilonword', kind: 'set', pov: 'everyone', limit: 3, cursor }),
    get('other-concept', 'owner', { q: 'epsilonword', concept: k.ruleHeader, pov: 'everyone', limit: 3, cursor }),
    get('other-pov', 'owner', { q: 'epsilonword', limit: 3, cursor }),
    get('other-read', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 3, cursor: sealed(['graph walk', scope, position]) }),
    get('garbage', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 3, cursor: 'not-a-cursor' }),
    get('same-words', 'owner', { q: '  EpsilonWord ', pov: 'everyone', limit: 3, cursor }),
  ]);
  assert(read === 'graph search', `a cursor names its read, graph search; got ${show(read)}`);
  for (const id of ['other-words', 'other-kind', 'other-concept', 'other-pov', 'other-read', 'garbage']) refused(other, id, 400, 'invalid-cursor', 'cursor');
  assert(ok(other, 'same-words').matches.length === 3, 'the same words, written in another case and with spaces, take the cursor');
});

test('SR17: a match added between two pages, ranked after the last one read, leaves every other answered once', () => {
  const seed = seedSearch();
  const file = fileOf(seed);
  const k = seed.keys;
  const first = runOver(file, [get('p1', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 3 }), get('whole', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 50 })]);
  const p1 = ok(first, 'p1');
  const whole = ok(first, 'whole').matches.map((m) => m.tapestryKey);
  // A late rule with a long statement: the lowest score of all, so it ranks after every match read so far.
  const s = S.readState(file);
  const nextEid = () => s.nextEid++;
  const late = { eid: nextEid(), labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), kind: 39999, uuid: `39999:${TA}:povLate`, name: 'Late viewpoint', pubkey: TA } };
  const lateJson = { eid: nextEid(), labels: ['NostrEventTag', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), type: 'json', value: JSON.stringify({ word: { slug: 'rule-pov-late', name: 'Late viewpoint', title: 'Late viewpoint', wordTypes: ['word', 'rule'] }, rule: { statement: `epsilonword ${'and a great many other words that make this statement long '.repeat(4)}`.trim(), strength: 'MAY' } }) } };
  s.nodes.push(late, lateJson);
  s.rels.push({ eid: nextEid(), type: 'HAS_TAG', from: late.eid, to: lateJson.eid, props: {} });
  writeState(file, s);
  const pages = [p1];
  let cursor = p1.cursor;
  while (cursor) {
    const d = ok(runOver(file, [get('p', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 3, cursor })]), 'p');
    pages.push(d);
    cursor = d.cursor;
    assert(pages.length < 10, 'the pages end');
  }
  const keys = pages.flatMap((p) => p.matches.map((m) => m.tapestryKey));
  assert(show(keys) === show([...whole, late.props.tapestryKey]), `every match answered once, the late one after the rest; got ${show(keys.map(named({ ...k, povLate: late.props.tapestryKey })))}`);
});

// ── AC4: kind and concept ──

test('SR18: kind=concept answers only concept headers, kind=set only supersets and sets with an address; any other kind is refused naming kind', () => {
  const { a, k } = main();
  assert(ok(a, 'every-concept').matches.length === 0, `no concept header holds every; got ${show(namesOf(k, ok(a, 'every-concept')))}`);
  assert(show(namesOf(k, ok(a, 'repository-concept'))) === show(['docHeader']), `kind=concept still finds the document concept; got ${show(namesOf(k, ok(a, 'repository-concept')))}`);
  sameSet(k, ok(a, 'every-set'), ['ruleSuperset', 'docSuperset'], 'every, as a set (the card set has no address)');
  sameSet(k, ok(a, 'bind-set'), ['mustSet'], 'bind, as a set');
  for (const m of ok(a, 'every-set').matches) assert(m.kind === 'superset' || m.kind === 'set', `kind=set answers supersets and sets; got ${m.kind}`);
  refused(a, 'kind-node', 400, 'invalid-input', 'kind');
});

test('SR19: concept narrows a search to its elements, through its sets; a node in two concepts is under each', () => {
  const { a, k } = main();
  sameSet(k, ok(a, 'iota-rule'), ['ruleDoc', 'ruleMust'], 'iotaword within the rule concept (ruleMust through its set)');
  sameSet(k, ok(a, 'iota-document'), ['ruleDoc'], 'iotaword within the document concept');
  assert(ok(a, 'iota-rule-set').matches.length === 0, 'with kind=set too, a node must be both: no set is an element of rule');
  assert(ok(a, 'hardcode-document').matches.length === 0, 'hardcode finds no element of the document concept');
  const d = ok(a, 'iota-rule');
  assert(d.concept === k.ruleHeader && d.kind === null, `the answer says what it narrowed by; got ${show({ concept: d.concept, kind: d.kind })}`);
});

test('SR20: concept refusals: not a key; no node or a change entry, unknown-node; a superset or an element, not-a-concept, saying what it is', () => {
  const { a } = main();
  refused(a, 'concept-bad', 400, 'invalid-input', 'concept');
  refused(a, 'concept-unknown', 404, 'unknown-node', 'concept');
  refused(a, 'concept-entry', 404, 'unknown-node', 'concept');
  const sup = refused(a, 'concept-superset', 409, 'not-a-concept', 'concept');
  assert(/superset/i.test(sup.error), `the refusal says the node is a superset; got ${show(sup.error)}`);
  refused(a, 'concept-element', 409, 'not-a-concept', 'concept');
});

// ── AC5: the point of view ──

test('SR21: the owner\'s point of view by default: kept and leftOut across the whole list, on a page of one', () => {
  const { a, k } = main();
  const d = ok(a, 'pov-owner');
  sameSet(k, d, ['povTa', 'povOwner', 'povAnon', 'povHi'], 'epsilonword, from the owner\'s point of view');
  assert(d.kept === 4 && d.leftOut === 3, `kept 4 (the assistant's, the owner's, no author's, a peer scored 0.2), leftOut 3 (scored 0.01, no influence, no NostrUser); got ${d.kept}, ${d.leftOut}`);
  assert(d.pov && d.pov.name === 'owner' && d.pov.observer === OWNER && d.pov.scored === true, `the answer says it read from the owner's point of view; got ${show(d.pov)}`);
  const one = ok(a, 'pov-owner-1');
  assert(one.matches.length === 1 && one.kept === 4 && one.leftOut === 3, `a page of one counts the whole list; got ${show({ n: one.matches.length, kept: one.kept, leftOut: one.leftOut })}`);
  assert(show(ok(a, 'pov-owner-named')) === show(d), 'pov=owner is the default');
});

test('SR22: everyone answers every author\'s; the owner\'s pubkey is the owner; another pubkey unknown-pov; a malformed one invalid-input', () => {
  const { a } = main();
  const all = ok(a, 'pov-all');
  assert(all.matches.length === 7 && all.kept === 7 && all.leftOut === 0 && all.pov.name === 'everyone', `everyone's point of view keeps all seven; got ${show({ n: all.matches.length, kept: all.kept, leftOut: all.leftOut, pov: all.pov })}`);
  assert(show(ok(a, 'pov-owner-pubkey').matches) === show(ok(a, 'pov-owner').matches), 'the owner\'s pubkey is the owner\'s point of view');
  const st = refused(a, 'pov-stranger', 400, 'unknown-pov', 'pov');
  assert(/owner/.test(st.error) && /everyone/.test(st.error), `the refusal says which points of view it can read from; got ${show(st.error)}`);
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
});

test('SR23: nothing about a point of view is stored: a new score answers differently, with no write between', () => {
  const seed = seedSearch();
  const file = fileOf(seed);
  const k = seed.keys;
  const before = ok(runOver(file, [get('x', 'owner', { q: 'epsilonword', limit: 200 })]), 'x');
  assert(!namesOf(k, before).includes('povLo'), 'a peer scored 0.01 is left out');
  const s = S.readState(file);
  const logBefore = s.log.length;
  s.nodes.find((n) => n.labels.includes('NostrUser') && n.props.pubkey === PEERS.lo).props.influence = 0.3;
  writeState(file, s);
  const after = ok(runOver(file, [get('x', 'owner', { q: 'epsilonword', limit: 200 })]), 'x');
  assert(namesOf(k, after).includes('povLo') && after.kept === before.kept + 1, `once scored 0.3, the same search keeps it; got ${show(namesOf(k, after))}`);
  const log = S.readState(file).log.slice(logBefore);
  assert(log.every((e) => e.call === 'read'), `the search wrote nothing between; got ${show(log.filter((e) => e.call !== 'read'))}`);
});

test('SR24: before the owner\'s scores exist, only the instance\'s own count, and the answer says so', () => {
  const seed = seedSearch({ unscored: true });
  const d = ok(runOver(fileOf(seed), [get('x', 'owner', { q: 'epsilonword', limit: 200 })]), 'x');
  sameSet(seed.keys, d, ['povTa', 'povOwner', 'povAnon'], 'epsilonword before the scores exist');
  assert(d.pov.scored === false && d.kept === 3 && d.leftOut === 4, `scored is false, and only the instance's own count; got ${show({ pov: d.pov, kept: d.kept, leftOut: d.leftOut })}`);
});

// ── AC6: what it refuses ──

test('SR25: q refusals: none, missing-input; spaces, punctuation only, a control, direction or invisible character, bad-query; 301 characters invalid-input; 300 answer', () => {
  const { a } = main();
  refused(a, 'no-q', 400, 'missing-input', 'q');
  refused(a, 'q-spaces', 400, 'bad-query', 'q');
  const punct = refused(a, 'q-punctuation', 400, 'bad-query', 'q');
  assert(/word/i.test(punct.error), `the refusal says q holds no word; got ${show(punct.error)}`);
  for (const id of ['q-control', 'q-direction', 'q-invisible']) {
    const r = refused(a, id, 400, 'bad-query', 'q');
    assert(/U\+[0-9A-F]{4}/.test(r.error), `${id}: the refusal names the character by its code point; got ${show(r.error)}`);
  }
  refused(a, 'q-301', 400, 'invalid-input', 'q');
  ok(a, 'q-300');
});

test('SR26: an input search doesn\'t take is refused unknown-input', () => {
  const { a } = main();
  refused(a, 'unknown-input', 400, 'unknown-input', 'foo');
});

test('SR27: the index not ready: populating or missing answers 409 search-not-ready, saying which and how far it has filled', () => {
  const populating = seedSearch({ index: 'populating' });
  const missing = seedSearch({ index: 'missing' });
  const p = refused(runOver(fileOf(populating), [get('x', 'owner', { q: 'hardcode' })]), 'x', 409, 'search-not-ready');
  assert(/45/.test(p.error) && /popul|fill/i.test(p.error), `the refusal says the index is still filling, and how far: 45%; got ${show(p.error)}`);
  const m = refused(runOver(fileOf(missing), [get('x', 'owner', { q: 'hardcode' })]), 'x', 409, 'search-not-ready');
  assert(/graph_search_text/.test(m.error) && /(not|n't) (there|made|yet)|missing|no (such )?index|(doesn't|does not) exist/i.test(m.error), `the refusal says the index isn't there; got ${show(m.error)}`);
});

test('SR28: a node whose JSON is offloaded is found by its name, and the answer counts such nodes', () => {
  const { a, k } = main();
  const d = ok(a, 'offloaded');
  assert(show(namesOf(k, d)) === show(['offNode']) && d.matches[0].field === 'name', `thetaword finds the offloaded node by its name; got ${show(d.matches)}`);
  assert(d.offloaded === 1, `one node's JSON is offloaded to the LMDB store; got ${show(d.offloaded)}`);
  assert(ok(a, 'hardcode').offloaded === 1, 'every answer counts them');
});

test('SR29: the bound: 5,001 matches answer complete false, the 5,000 best counted, pages of 50 by default and 200 at most; 5,000 complete', () => {
  const over = seedSearchBound({ n: BOUND + 1 });
  const a = runOver(fileOf(over), [get('default', 'owner', { q: 'omegaword' }), get('most', 'owner', { q: 'omegaword', limit: 200 })]);
  const d = ok(a, 'default');
  assert(d.complete === false && d.kept + d.leftOut === BOUND && d.kept === BOUND, `5,001 nodes hold omegaword: complete false, the ${BOUND} best counted; got ${show({ complete: d.complete, kept: d.kept, leftOut: d.leftOut })}`);
  assert(d.matches.length === 50 && typeof d.cursor === 'string', `a page of 50 by default, with a cursor; got ${d.matches.length}, ${show(d.cursor)}`);
  assert(ok(a, 'most').matches.length === 200, `a limit of 200 answers 200; got ${ok(a, 'most').matches.length}`);
  const at = seedSearchBound({ n: BOUND });
  const e = ok(runOver(fileOf(at), [get('x', 'owner', { q: 'omegaword' })]), 'x');
  assert(e.complete === true && e.kept === BOUND && e.offloaded === 0, `5,000 matches are the whole list: complete true; got ${show({ complete: e.complete, kept: e.kept, offloaded: e.offloaded })}`);
});

// ── AC7: a read, behind sign-in, that agents can use ──

test('SR30: a visitor gets 401 and a stranger 403; an admin gets what the owner gets', () => {
  const { a } = main();
  needDecl();
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor 401, a stranger 403; got ${a.req('visitor').status}, ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin-same')) === show(ok(a, 'owner-same')), 'an admin searches exactly what the owner searches, from the owner\'s point of view');
});

test('SR31: it writes nothing: it only reads, the graph is as it was, and no change entry is recorded', () => {
  const { a, file, before } = main();
  ok(a, 'hardcode');
  ok(a, 'pov-owner');
  const after = S.readState(file);
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `graph search opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  assert(after.nodes.length === before.nodes.length && after.rels.length === before.rels.length, 'the graph has the same nodes and relationships');
  assert(S.entriesOf(after).length === S.entriesOf(before).length, 'no change entry was recorded');
});

test('SR32: the command answers what the route answers, refusals included', () => {
  const { a } = main();
  needDecl();
  for (const [c, r, code] of [['cli-hardcode', 'route-hardcode', 0], ['cli-iota', 'route-iota', 0], ['cli-refusal', 'route-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
});

test('SR33: it is listed for an admin with its inputs and refusals, and has its /docs entry', () => {
  const { a } = main();
  needDecl();
  const list = a.req('list');
  const e = ((list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'search');
  assert(e, `graph search is listed for an admin; problems: ${show(list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph search', `a GET read for the owner and admins; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(show(Object.keys(e.inputs).sort()) === show(INPUTS), `its inputs: q, kind, concept, pov, limit, cursor and view; got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['bad-query:400', 'unknown-node:404', 'not-a-concept:409', 'search-not-ready:409', 'unknown-pov:400', 'invalid-cursor:400', 'missing-input:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const params = p && p.get ? (p.get.parameters || []) : [];
    process.stdout.write('RESULT:' + JSON.stringify({ methods: p ? Object.keys(p) : null, names: params.map((x) => x.name).sort(), qRequired: (params.find((x) => x.name === 'q') || {}).required === true }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('search-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && show(docs.methods) === show(['get']), `/docs has GET ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
  assert(show(docs.names) === show(INPUTS), `/docs gives its seven query parameters; got ${show(docs.names)}`);
  assert(docs.qRequired, '/docs says q is required');
});

test('SR34: the catalog and reads.js say how search answers and pages', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const row = catalog.split('\n').find((l) => l.startsWith('| `search` |'));
  assert(row, 'the catalog has its search row in §1');
  for (const w of ['passage', 'field', 'complete', 'cursor', 'offloaded', 'view?', 'view=lean', 'installedFirmware.at', 'Amendments 2 and 3']) assert(row.includes(w), `§1's search row says what search answers, as built: it names ${w}; got ${row.slice(0, 500)}`);
  const paging = catalog.split('\n').find((l) => l.includes('**Paging.**'));
  assert(paging && /search/.test(paging), `the Conventions' Paging bullet names search's order (ADR 0011 Amendment 5); got ${show(paging && paging.slice(0, 300))}`);
  const viewBullet = catalog.split('\n').find((l) => l.includes('**View.**'));
  assert(viewBullet && /lean/.test(viewBullet) && /reads\.js/.test(viewBullet), `the Conventions have a View bullet citing reads.js C7; got ${show(viewBullet)}`);
  const reads = fs.readFileSync(READS, 'utf8');
  const c1 = reads.slice(reads.indexOf(' * C1.'), reads.indexOf(' * C2.'));
  assert(/search/.test(c1), `reads.js's C1 paragraph names search's order and its exception; got ${show(c1.slice(0, 400))}`);
  const c7 = reads.slice(reads.indexOf(' * C7.'));
  assert(/tapestryKey/.test(c7) && /lean/.test(c7) && /distinct/.test(c7), `reads.js has a C7 paragraph defining lean view conventions; got ${show(c7.slice(0, 400))}`);
});

test('SR35: view=lean returns compact hits (key, name, kind, concepts as { tapestryKey, name }, field, conditional passage and multi-word words) and matches CLI', () => {
  const { a, k, file } = main();
  const iota = ok(a, 'lean-iota');
  assert(show(sorted(Object.keys(iota))) === show(LEAN_ANSWER_KEYS), `lean answer keys are ${show(LEAN_ANSWER_KEYS)}; got ${show(sorted(Object.keys(iota)))}`);
  sameSet(k, iota, ['ruleDoc', 'ruleMust'], 'lean iotaword');
  const doc = byName(k, iota, 'ruleDoc');
  assert(show(sorted(Object.keys(doc))) === show(LEAN_MATCH_KEYS), `single-word non-name hit holds ${show(LEAN_MATCH_KEYS)}; got ${show(sorted(Object.keys(doc)))}`);
  assert(doc.tapestryKey === k.ruleDoc && doc.name === 'Shared item' && doc.kind === 'node', `key, name, and kind preserved; got ${show(doc)}`);
  assert(show(doc.concepts) === show([{ tapestryKey: k.docHeader, name: 'document' }, { tapestryKey: k.ruleHeader, name: 'rule' }]),
    `concepts are [{ tapestryKey, name }] matching full view; got ${show(doc.concepts)}`);
  assert(doc.field === 'rule.statement' && doc.passage === 'iotaword.', `field and passage preserved; got ${show(doc)}`);
  assert(!Object.prototype.hasOwnProperty.call(doc, 'words'), `single-word lean query omits words; got ${show(doc)}`);

  // Multi-word lean query includes words so callers distinguish all-words vs partial hits.
  const tiers = ok(a, 'lean-tiers');
  const both = byName(k, tiers, 'tierBoth');
  const onlyAlpha = byName(k, tiers, 'tierAlpha4');
  assert(both && show(sorted(Object.keys(both))) === show(LEAN_MATCH_KEYS_MULTI), `multi-word lean hit includes words; got ${show(both)}`);
  assert(show(both.words) === show(['alphaword', 'betaword']), `tierBoth carries both words; got ${show(both.words)}`);
  assert(onlyAlpha && show(onlyAlpha.words) === show(['alphaword']), `tierAlpha4 carries its matched word only; got ${show(onlyAlpha.words)}`);

  // When passage equals name, passage is omitted.
  const rt = ok(a, 'lean-runtime');
  const ta = byName(k, rt, 'ruleTa');
  assert(ta && ta.field === 'name' && ta.name === 'Pubkey at runtime' && ta.kind === 'node', `runtime matches ruleTa name; got ${show(ta)}`);
  assert(!Object.prototype.hasOwnProperty.call(ta, 'passage'), `passage omitted when it equals name; got ${show(ta)}`);
  assert(show(sorted(Object.keys(ta))) === show(LEAN_MATCH_KEYS_NO_PASSAGE), `name-equal hit holds ${show(LEAN_MATCH_KEYS_NO_PASSAGE)}; got ${show(sorted(Object.keys(ta)))}`);

  // A long name (>200 chars) whose truncated passage differs from name keeps passage.
  const longSeed = seedSearch();
  const longName = `${'Long prefix text '.repeat(8)}longnameword ${'trailing words '.repeat(12)}`.trim();
  const longNode = { eid: longSeed.state.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), kind: 39999, uuid: `39999:${TA}:long-name`, name: longName, pubkey: TA } };
  longSeed.state.nodes.push(longNode);
  longSeed.state.rels.push({ eid: longSeed.state.nextEid++, type: 'HAS_ELEMENT', from: longSeed.eids.ruleSuperset, to: longNode.eid, props: {} });
  const longRes = ok(runOver(fileOf(longSeed), [get('long', 'owner', { q: 'longnameword', view: 'lean' })]), 'long');
  assert(longRes.matches.length === 1 && longRes.matches[0].field === 'name' && typeof longRes.matches[0].passage === 'string' && longRes.matches[0].passage !== longName,
    `truncated name passage differs from name and is kept; got ${show(longRes.matches)}`);

  // Concept header keeps kind: 'concept' and concepts: [].
  const repo = ok(a, 'lean-repo');
  assert(repo.matches.length === 1 && repo.matches[0].kind === 'concept' && show(repo.matches[0].concepts) === show([]),
    `concept header has kind=concept and empty concepts array; got ${show(repo.matches)}`);

  // Validates against declared result.schema and matches CLI.
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(require(DECL).result.schema);
  assert(valid(iota) && valid(rt) && valid(tiers) && valid(ok(a, 'iota')), `both lean (single/multi-word) and full answers validate against result.schema; errors=${show(valid.errors)}`);
  const cli = a.cmd('cli-lean-hardcode');
  assert(cli.code === 0 && show(JSON.parse(cli.stdout)) === show(a.req('route-lean-hardcode').body), `CLI --view lean matches route; cli=${cli.stdout}`);
});

test('SR36: view defaults to full, rejects invalid view, pages through view=lean in identical rank order, and shares cursors across views', () => {
  const { a, file } = main();
  assert(show(ok(a, 'full-explicit')) === show(ok(a, 'iota')), 'explicit view=full matches default');
  refused(a, 'view-bad', 400, 'invalid-input', 'view');

  const fullPages = pagesOf(file, { q: 'epsilonword', pov: 'everyone', limit: 3 });
  const leanPages = pagesOf(file, { q: 'epsilonword', pov: 'everyone', limit: 3, view: 'lean' });
  const fullKeys = fullPages.flatMap((p) => p.matches.map((m) => m.tapestryKey));
  const leanKeys = leanPages.flatMap((p) => p.matches.map((m) => m.tapestryKey));
  assert(leanPages.length === fullPages.length && show(leanKeys) === show(fullKeys),
    `lean paging visits the exact same keys in the same order; full=${show(fullKeys)}, lean=${show(leanKeys)}`);

  // A cursor from a full page works directly on a lean page (and vice versa).
  assert(fullPages.length >= 2 && fullPages[0].cursor, 'epsilonword needs at least two pages for cross-view cursor test');
  const cross = ok(runOver(file, [get('cross', 'owner', { q: 'epsilonword', pov: 'everyone', limit: 3, view: 'lean', cursor: fullPages[0].cursor })]), 'cross');
  const crossKeys = cross.matches.map((m) => m.tapestryKey);
  const page2Keys = fullPages[1].matches.map((m) => m.tapestryKey);
  assert(show(crossKeys) === show(page2Keys), `cursor from view=full continues cleanly on view=lean; expected ${show(page2Keys)}, got ${show(crossKeys)}`);
});

test('SR37: all-digit queries skip only system-concept stamp paths and writer-built name dates, keeping author concepts and non-digit queries intact', () => {
  const X = require(path.join(ROOT, 'src/operations/catalog/graph/_search'));
  const zOf = (slug, pubkey = TA) => `39998:${pubkey}:${slug}`;

  // 1. Every one of the nine system-written stamp paths, with the writers' REAL names, slugs, JSON shapes, and z tags.
  const systemCases = [
    ['installedFirmware.at', 'installed firmware', zOf('graph'), {
      word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', title: 'Graph: Installed Firmware', wordTypes: ['word', 'graph'] },
      graph: { nodes: [], relationshipTypes: [], relationships: [], imports: [] },
      installedFirmware: { version: '1.0.0', source: { kind: 'bundle', digest: 'abc', files: 1 }, at: '2026-03-14T10:15:30.000Z', by: { role: 'owner' }, nodes: 0, relationships: 0, references: [], keptRelationships: [] },
    }],
    ['externalResource.notedOn', 'Reference note', zOf('tapestry-external-resource'), {
      externalResource: { name: 'Reference note', slug: 'reference-note', description: 'Pointer', locatorKind: 'url', locator: 'https://example.org', goal: 'g1', notedOn: '2026-03-14', lastVerified: '2025-01-02', lastVerifyStatus: 'reachable' },
    }],
    ['externalResource.lastVerified', 'Verified link', zOf('tapestry-external-resource'), {
      externalResource: { name: 'Verified link', slug: 'verified-link', description: 'Pointer', locatorKind: 'url', locator: 'https://example.org', goal: 'g1', notedOn: '2025-01-02', lastVerified: '2026-03-14', lastVerifyStatus: 'reachable' },
    }],
    ['workRecord.happenedOn', 'worked: launch', zOf('tapestry-work-record'), {
      workRecord: { name: 'worked: launch', slug: 'worked-launch-a1b2', description: 'Shipped milestone', type: 'worked', goal: 'launch', session: 's1', summary: 'Shipped milestone', happenedOn: '2026-03-14' },
    }],
    ['proposal.happenedOn', 'proposed: launch', zOf('tapestry-proposal'), {
      proposal: { name: 'proposed: launch', slug: 'proposed-launch-a1b2', description: 'Ready now', type: 'proposed', goal: 'launch', summary: 'Ready now', whyNow: 'Ready now', happenedOn: '2026-03-14' },
    }],
    ['prioritySignal.judgedOn', 'preferred: alpha over beta', zOf('tapestry-priority-signal'), {
      prioritySignal: { name: 'preferred: alpha over beta', slug: 'preferred-alpha-a1b2', description: 'chose alpha over beta', prefers: 'alpha', over: 'beta', judgedBy: 'owner', judgedOn: '2026-03-14', framing: 'v1' },
    }],
    ['restoreDrill.drilledOn', 'restore drill 2026-03-14', zOf('tapestry-restore-drill'), {
      restoreDrill: { name: 'restore drill 2026-03-14', slug: 'restore-drill-2026-03-14-a1b2c3d4', description: 'restore drill: the export taken 2024-07-08 was restored to a fresh scratch instance and matched the export.', exportTakenOn: '2024-07-08', drilledOn: '2026-03-14', outcome: 'matched', target: 'a fresh scratch instance', performedBy: 'owner' },
    }],
    ['adoptionDisposition.decidedOn', 'adoption: shared-concept — declined 2026-03-14 10:15:30', zOf('adoption-disposition'), {
      adoptionDisposition: { name: 'adoption: shared-concept — declined 2026-03-14 10:15:30', slug: 'adoption-shared-concept-declined-1773483330000', target: '39998:aa:shared-concept', disposition: 'declined', decidedOn: '2026-03-14' },
    }],
    ['trustedDictionarySnapshot.computedAt', 'dictionary 2026-03-14 10:15:30 — 3 concepts', zOf('trusted-dictionary-snapshot'), {
      trustedDictionarySnapshot: { name: 'dictionary 2026-03-14 10:15:30 — 3 concepts', slug: 'trusted-dictionary-1773483330000', derivation: 'z-usage', pov: { branch: 'owner', observer: 'aa' }, cutoff: 0.05, threshold: 2, computedAt: '2026-03-14T10:15:30.000Z', memberCount: 3, members: [] },
    }],
  ];

  for (const [label, name, z, wrapper] of systemCases) {
    const row = { name, description: null, json: JSON.stringify(wrapper), zTags: [z] };
    for (const q of ['2026', '14', '03', '2026-03-14', '2026-03', '2026/03/14']) {
      const parsed = X.words(q);
      const h = X.holds(row, parsed.words, parsed.forms, { ta: TA });
      const c = X.check(row, parsed.words, parsed.forms, { ta: TA });
      assert(h.held.size === 0 && c === null, `system stamp ${label} must not match ${show(q)}; holds=${show([...h.held])}, check=${show(c)}`);
    }
  }
  // Time digits & epoch ms in dated system names/slugs (adoptionDisposition & trustedDictionarySnapshot) are also skipped.
  for (const idx of [7, 8]) {
    const [label, name, z, wrapper] = systemCases[idx];
    const row = { name, description: null, json: JSON.stringify(wrapper), zTags: [z] };
    for (const q of ['10', '15', '30', '10:15', '1773483330000']) {
      const parsed = X.words(q);
      const h = X.holds(row, parsed.words, parsed.forms, { ta: TA });
      const c = X.check(row, parsed.words, parsed.forms, { ta: TA });
      assert(h.held.size === 0 && c === null, `${label} dated name/slug must not match ${show(q)}; holds=${show([...h.held])}, check=${show(c)}`);
    }
  }

  // Non-stamp numbers on those exact system nodes STILL match:
  // - caller-supplied exportTakenOn on restoreDrill
  const drillRow = { name: systemCases[6][1], description: null, json: JSON.stringify(systemCases[6][3]), zTags: [systemCases[6][2]] };
  for (const q of ['2024', '07', '08', '2024-07-08']) {
    const parsed = X.words(q);
    const c = X.check(drillRow, parsed.words, parsed.forms, { ta: TA });
    assert(c && (c.field === 'restoreDrill.description' || c.field === 'restoreDrill.exportTakenOn'), `restoreDrill caller-supplied exportTakenOn must match ${show(q)}; got ${show(c)}`);
  }
  // - memberCount ("3") in trustedDictionarySnapshot name
  const snapRow = { name: systemCases[8][1], description: null, json: JSON.stringify(systemCases[8][3]), zTags: [systemCases[8][2]] };
  const snapCount = X.words('3');
  assert(X.check(snapRow, snapCount.words, snapCount.forms, { ta: TA })?.field === 'name', 'dictionary snapshot memberCount in name stays findable');
  // - digits inside target d-tag of adoptionDisposition ("rfc-2026") stay findable while the trailing stamp is skipped
  const numberedTargetDisp = {
    name: 'adoption: rfc-2026 — declined 2026-03-14 10:15:30',
    description: null,
    json: JSON.stringify({ adoptionDisposition: { name: 'adoption: rfc-2026 — declined 2026-03-14 10:15:30', slug: 'adoption-rfc-2026-declined-1773483330000', target: '39998:aa:rfc-2026', disposition: 'declined', decidedOn: '2026-03-14' } }),
    zTags: [zOf('adoption-disposition')],
  };
  const q2026 = X.words('2026');
  const targetHit = X.check(numberedTargetDisp, q2026.words, q2026.forms, { ta: TA });
  assert(targetHit && targetHit.field === 'name', `target d-tag digits in adoptionDisposition name stay findable; got ${show(targetHit)}`);
  const q14 = X.words('14');
  assert(X.check(numberedTargetDisp, q14.words, q14.forms, { ta: TA }) === null, 'trailing stamp day on adoptionDisposition still skipped');

  // A real non-stamp field on a system-concept node stays findable; non-digit queries stay unchanged.
  const stampedWithRealDate = {
    name: 'worked: launch',
    description: null,
    zTags: [zOf('tapestry-work-record')],
    json: JSON.stringify({
      workRecord: { name: 'worked: launch', slug: 'worked-launch-a1b2', type: 'worked', goal: 'launch', session: 's1', summary: 'Shipped 2026-03-14 milestone', happenedOn: '2026-03-14' },
    }),
  };
  for (const q of ['2026', '14', '03', '2026-03-14']) {
    const parsed = X.words(q);
    const c = X.check(stampedWithRealDate, parsed.words, parsed.forms, { ta: TA });
    assert(c && c.field === 'workRecord.summary', `non-stamp field on system node must still match ${show(q)}; got ${show(c)}`);
  }
  const fwRow = { name: systemCases[0][1], description: null, json: JSON.stringify(systemCases[0][3]), zTags: [systemCases[0][2]] };
  const fwWord = X.words('installed firmware');
  assert(X.holds(fwRow, fwWord.words, fwWord.forms, { ta: TA }).every && X.check(fwRow, fwWord.words, fwWord.forms, { ta: TA }).field === 'name', 'non-digit query still finds installed firmware by name');
  const fwNonNumToken = X.words('14t10');
  assert(X.holds(fwRow, fwNonNumToken.words, fwNonNumToken.forms, { ta: TA }).every && X.check(fwRow, fwNonNumToken.words, fwNonNumToken.forms, { ta: TA }).field === 'installedFirmware.at', 'non-digit token in system stamp is unchanged');
  for (const [idx, word] of [[6, 'restore drill'], [7, 'declined'], [8, 'dictionary']]) {
    const row = { name: systemCases[idx][1], description: null, json: JSON.stringify(systemCases[idx][3]), zTags: [systemCases[idx][2]] };
    const parsed = X.words(word);
    assert(X.holds(row, parsed.words, parsed.forms, { ta: TA }).every, `non-digit query ${show(word)} still finds ${systemCases[idx][0]}`);
  }

  // Mixed query: bare number in a system stamp does not promote a node to every:true.
  const mixed = X.words('firmware 2026');
  const fwMixedH = X.holds(fwRow, mixed.words, mixed.forms, { ta: TA });
  const fwMixedC = X.check(fwRow, mixed.words, mixed.forms, { ta: TA });
  assert(show([...fwMixedH.held]) === show(['firmware']) && !fwMixedH.every, `mixed query must not count installedFirmware.at for 2026; got ${show([...fwMixedH.held])}`);
  assert(fwMixedC && show(fwMixedC.words) === show(['firmware']) && fwMixedC.field === 'name', `mixed check keeps firmware only; got ${show(fwMixedC)}`);

  // 2. M3 BOTH ROUTES + author-written date fields under ANY key name stay findable:
  //    - Route (2): an author's OWN concept whose section key and field name match a system stamp (e.g. proposal.happenedOn
  //      under 39998:<ta>:proposal, externalResource.notedOn under 39998:<ta>:external-resource), a peer's concept, or
  //      an author node named "restore drill 2026-03-14" under another concept — ALL STAY FINDABLE.
  //    - Route (1): a node whose z tag IS this instance's system concept (e.g. created directly under 39998:<ta>:tapestry-work-record)
  //      has its stamp path skipped (tested by systemCases[3] and stampedWithRealDate above).
  const authorCases = [
    ['proposal.happenedOn', 'Author proposal', zOf('proposal'), { proposal: { happenedOn: '2026-03-14', title: 'Author proposal' } }],
    ['externalResource.notedOn', 'Author resource', zOf('external-resource'), { externalResource: { notedOn: '2026-03-14' } }],
    ['externalResource.lastVerified', 'Author verified resource', zOf('external-resource'), { externalResource: { lastVerified: '2026-03-14' } }],
    ['workRecord.happenedOn', 'Peer work record', zOf('tapestry-work-record', PEERS.hi), { workRecord: { happenedOn: '2026-03-14', summary: 'Peer note' } }],
    ['name', 'restore drill 2026-03-14', zOf('document'), { document: { title: 'restore drill 2026-03-14' } }],
    ['post.created', 'Author node', zOf('post'), { post: { created: '2026-03-14' } }],
    ['event.updated', 'Author node', zOf('event'), { event: { updated: '2026-03-14' } }],
    ['meeting.timestamp', 'Author node', zOf('meeting'), { meeting: { timestamp: '2026-03-14' } }],
    ['note.createdAt', 'Author node', zOf('note'), { note: { createdAt: '2026-03-14' } }],
    ['note.updatedAt', 'Author node', zOf('note'), { note: { updatedAt: '2026-03-14' } }],
    ['event.startDate', 'Author node', zOf('event'), { event: { startDate: '2026-03-14' } }],
    ['book.published', 'Author node', zOf('book'), { book: { published: '2026-03-14' } }],
    ['item.at', 'Author node', zOf('item'), { item: { at: '2026-03-14' } }],
    ['log.happenedOn', 'Author node', zOf('log'), { log: { happenedOn: '2026-03-14' } }],
    ['log.notedOn', 'Author node', zOf('log'), { log: { notedOn: '2026-03-14' } }],
    ['log.lastVerified', 'Author node', zOf('log'), { log: { lastVerified: '2026-03-14' } }],
    ['log.judgedOn', 'Author node', zOf('log'), { log: { judgedOn: '2026-03-14' } }],
    ['log.drilledOn', 'Author node', zOf('log'), { log: { drilledOn: '2026-03-14' } }],
    ['log.decidedOn', 'Author node', zOf('log'), { log: { decidedOn: '2026-03-14' } }],
    ['log.computedAt', 'Author node', zOf('log'), { log: { computedAt: '2026-03-14' } }],
    ['record.meta.created', 'Author node', zOf('record'), { record: { meta: { created: '2026-03-14' } } }],
    ['tapestryOwnerGoal.capturedOn', 'Author goal', zOf('tapestry-owner-goal'), { tapestryOwnerGoal: { name: 'Goal', slug: 'goal', description: 'Ship', capturedOn: '2026-03-14' } }],
    ['restoreDrill.exportTakenOn', 'Drill', zOf('tapestry-restore-drill'), { restoreDrill: { name: 'restore drill 2025-01-02', slug: 'restore-drill-2025-01-02-abcd', description: 'ok', exportTakenOn: '2026-03-14', drilledOn: '2025-01-02', outcome: 'matched', target: 'scratch', performedBy: 'owner' } }],
  ];
  for (const [expectedField, name, z, wrapper] of authorCases) {
    const row = { name, description: null, json: JSON.stringify(wrapper), zTags: [z] };
    for (const q of ['2026', '14', '03', '2026-03-14']) {
      const parsed = X.words(q);
      const h = X.holds(row, parsed.words, parsed.forms, { ta: TA });
      const c = X.check(row, parsed.words, parsed.forms, { ta: TA });
      assert(h.every && c && c.field === expectedField, `author field ${expectedField} (z=${z}) must match ${show(q)}; holds=${show([...h.held])}, check=${show(c)}`);
    }
  }
  const isoMeeting = { name: 'Board meeting', description: null, json: JSON.stringify({ meeting: { timestamp: '2026-03-14T09:00:00Z' } }), zTags: [zOf('meeting')] };
  for (const q of ['2026', '03', '2026-03-14']) {
    const parsed = X.words(q);
    const c = X.check(isoMeeting, parsed.words, parsed.forms, { ta: TA });
    assert(c && c.field === 'meeting.timestamp', `author ISO meeting.timestamp must match ${show(q)}; got ${show(c)}`);
  }

  // 3. End-to-end through the HTTP route (both view=full and view=lean).
  const seed = seedSearch();
  const addTagged = (alias, title, wrapper, { z, pubkey = TA } = {}) => {
    const key = crypto.randomUUID();
    const node = { eid: seed.state.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { tapestryKey: key, kind: 39999, uuid: `39999:${pubkey}:${alias}`, name: title, pubkey } };
    const jTag = { eid: seed.state.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), type: 'json', value: JSON.stringify(wrapper) } };
    seed.state.nodes.push(node, jTag);
    seed.state.rels.push({ eid: seed.state.nextEid++, type: 'HAS_TAG', from: node.eid, to: jTag.eid, props: {} });
    if (z) {
      const zTag = { eid: seed.state.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), type: 'z', value: z } };
      seed.state.nodes.push(zTag);
      seed.state.rels.push({ eid: seed.state.nextEid++, type: 'HAS_TAG', from: node.eid, to: zTag.eid, props: {} });
    }
    seed.state.rels.push({ eid: seed.state.nextEid++, type: 'HAS_ELEMENT', from: seed.eids.ruleSuperset, to: node.eid, props: {} });
    seed.keys[alias] = key;
  };

  systemCases.forEach(([, title, z, wrapper], i) => addTagged(`sys${i}`, title, wrapper, { z }));
  // M3 Route (1): owner-authored element directly inside this instance's system concept (z = 39998:<ta>:tapestry-work-record).
  addTagged('sysRoute1Direct', 'worked: direct', { workRecord: { name: 'worked: direct', slug: 'worked-direct', summary: 'Owner direct entry', happenedOn: '2026-03-14' } }, { z: zOf('tapestry-work-record') });
  // M3 Route (2): author's own concepts sharing key & field names, peer's work record, and author node with dated drill name.
  addTagged('authorOwnProposal', 'Budget proposal', { proposal: { title: 'Budget proposal', happenedOn: '2026-03-14' } }, { z: zOf('proposal') });
  addTagged('authorOwnResource', 'Book link', { externalResource: { title: 'Book link', notedOn: '2026-03-14' } }, { z: zOf('external-resource') });
  addTagged('peerWorkRecord', 'Peer work note', { workRecord: { name: 'Peer work note', summary: 'Peer log', happenedOn: '2026-03-14' } }, { z: zOf('tapestry-work-record', PEERS.hi), pubkey: PEERS.hi });
  addTagged('authorDrillTitle', 'restore drill 2026-03-14', { document: { title: 'restore drill 2026-03-14' } }, { z: zOf('document') });
  addTagged('authorCreated', 'Post created entry', { post: { created: '2026-03-14' } }, { z: zOf('post') });
  addTagged('authorTimestamp', 'Board meeting', { meeting: { timestamp: '2026-03-14', title: 'Board meeting' } }, { z: zOf('meeting') });
  addTagged('authorSameLeaf', 'Note with same leaf', { note: { at: '2026-03-14', happenedOn: '2026-03-14' } }, { z: zOf('note') });
  addTagged('authorGoal', 'Captured goal', { tapestryOwnerGoal: { name: 'Captured goal', slug: 'captured-goal', description: 'Ship', capturedOn: '2026-03-14' } }, { z: zOf('tapestry-owner-goal') });
  addTagged('authorFwDate', 'Firmware schedule', { event: { created: '2026-03-14', note: 'Firmware window' } }, { z: zOf('event') });

  const expectedAuthor = [
    'authorCreated', 'authorDrillTitle', 'authorFwDate', 'authorGoal',
    'authorOwnProposal', 'authorOwnResource', 'authorSameLeaf', 'authorTimestamp', 'peerWorkRecord',
  ];
  const reqs = [];
  for (const q of ['2026', '14', '03', '2026-03-14']) {
    reqs.push(get(`full-${q}`, 'owner', { q }));
    reqs.push(get(`lean-${q}`, 'owner', { q, view: 'lean' }));
  }
  reqs.push(get('time-10-15', 'owner', { q: '10:15' }));
  reqs.push(get('mixed-fw', 'owner', { q: 'firmware 2026' }));
  reqs.push(get('non-num-fw', 'owner', { q: 'installed firmware' }));
  reqs.push(get('non-num-drill', 'owner', { q: 'restore drill' }));
  reqs.push(get('non-num-hardcode', 'owner', { q: 'hardcode' }));

  const res = runOver(fileOf(seed), reqs);
  for (const q of ['2026', '14', '03', '2026-03-14']) {
    const full = ok(res, `full-${q}`);
    const lean = ok(res, `lean-${q}`);
    sameSet(seed.keys, full, expectedAuthor, `full ${q}`);
    sameSet(seed.keys, lean, expectedAuthor, `lean ${q}`);
    assert(full.kept === expectedAuthor.length && full.leftOut === 0, `full ${q}: kept ${expectedAuthor.length}, leftOut 0; got ${show({ kept: full.kept, leftOut: full.leftOut })}`);
    assert(lean.kept === expectedAuthor.length && lean.leftOut === 0, `lean ${q}: kept ${expectedAuthor.length}, leftOut 0; got ${show({ kept: lean.kept, leftOut: lean.leftOut })}`);
  }
  assert(ok(res, 'time-10-15').kept === 0, `10:15 must not match system timestamps; got ${show(ok(res, 'time-10-15').matches)}`);
  const mixedRes = ok(res, 'mixed-fw');
  assert(namesOf(seed.keys, mixedRes)[0] === 'authorFwDate', `authorFwDate holds both words and ranks first; got ${show(namesOf(seed.keys, mixedRes))}`);
  const sysFwHit = byName(seed.keys, mixedRes, 'sys0');
  assert(sysFwHit && show(sysFwHit.words) === show(['firmware']) && sysFwHit.field === 'name', `installedFirmware matches firmware only; got ${show(sysFwHit)}`);
  sameSet(seed.keys, ok(res, 'non-num-fw'), ['sys0', 'authorFwDate'], 'installed firmware');
  sameSet(seed.keys, ok(res, 'non-num-drill'), ['sys6', 'authorDrillTitle'], 'restore drill');
  sameSet(seed.keys, ok(res, 'non-num-hardcode'), ['ruleTa'], 'hardcode unchanged');
});

test('SR38: src/lib/system-stamps.js is frozen, stack-free, shared by search, normalize writers/restore and api/adoption, aligned with all readers and _seed.js, and documented', () => {
  const STAMPS_FILE = path.join(ROOT, 'src/lib/system-stamps.js');
  assert(fs.existsSync(STAMPS_FILE), 'src/lib/system-stamps.js must exist');
  const expectedPaths = [
    'installedFirmware.at',
    'externalResource.notedOn',
    'externalResource.lastVerified',
    'workRecord.happenedOn',
    'proposal.happenedOn',
    'prioritySignal.judgedOn',
    'restoreDrill.drilledOn',
    'adoptionDisposition.decidedOn',
    'trustedDictionarySnapshot.computedAt',
  ];

  // Loads cleanly in an isolated child process with all endpoints dead (opens nothing at load).
  const child = spawnSync(process.execPath, ['-e', `
    const M = require(${JSON.stringify(STAMPS_FILE)});
    const ta = ${JSON.stringify(TA)};
    process.stdout.write('RESULT:' + JSON.stringify({
      frozenMap: Object.isFrozen(M.SYSTEM_STAMPS),
      frozenList: Object.isFrozen(M.SYSTEM_STAMP_LIST),
      list: M.SYSTEM_STAMP_LIST,
      hasHelpers: typeof M.conceptHeaderOf === 'function' && typeof M.systemStampFor === 'function' && typeof M.nameStampSpan === 'function',
      hasFormatters: typeof M.formatRestoreDrillName === 'function' && typeof M.formatAdoptionDispositionName === 'function' && typeof M.formatAdoptionDispositionSlug === 'function' && typeof M.formatTrustedDictionarySnapshotName === 'function' && typeof M.formatTrustedDictionarySnapshotSlug === 'function',
      matchOwn: !!M.systemStampFor('proposal.happenedOn', ['39998:' + ta + ':tapestry-proposal'], ta),
      rejectAuthorConcept: M.systemStampFor('proposal.happenedOn', ['39998:' + ta + ':proposal'], ta) === null,
      rejectNoZ: M.systemStampFor('proposal.happenedOn', [], ta) === null,
      rejectNoTa: M.systemStampFor('proposal.happenedOn', ['39998:' + ta + ':tapestry-proposal'], null) === null,
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('stamps-load-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const info = line ? JSON.parse(line) : null;
  assert(child.status === 0 && info, `system-stamps.js must load cleanly stack-free; stderr=${child.stderr}`);
  assert(info.frozenMap && info.frozenList && info.hasHelpers && info.hasFormatters, `exports must be frozen with concept/name helpers; got ${show(info)}`);
  assert(show(info.list) === show(expectedPaths), `exact nine system-stamp paths; got ${show(info.list)}`);
  assert(info.matchOwn && info.rejectAuthorConcept && info.rejectNoZ && info.rejectNoTa, `systemStampFor must require matching system concept z tag; got ${show(info)}`);

  // _search.js, normalize/index.js (writers + restoreBrain + name builders), and api/adoption/index.js share system-stamps.
  const searchHelperSrc = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/_search.js'), 'utf8');
  assert(/require\(['"][^'"]*lib\/system-stamps['"]\)/.test(searchHelperSrc), '_search.js must import src/lib/system-stamps');
  const normalizeSrc = fs.readFileSync(path.join(ROOT, 'src/api/normalize/index.js'), 'utf8');
  assert(/require\(['"][^'"]*lib\/system-stamps['"]\)/.test(normalizeSrc), 'src/api/normalize/index.js must import src/lib/system-stamps');
  for (const sym of [
    'SYSTEM_STAMPS.EXTERNAL_RESOURCE_NOTED_ON',
    'SYSTEM_STAMPS.EXTERNAL_RESOURCE_LAST_VERIFIED',
    'SYSTEM_STAMPS.WORK_RECORD_HAPPENED_ON',
    'SYSTEM_STAMPS.PROPOSAL_HAPPENED_ON',
    'SYSTEM_STAMPS.PRIORITY_SIGNAL_JUDGED_ON',
    'SYSTEM_STAMPS.RESTORE_DRILL_DRILLED_ON',
    'SYSTEM_STAMPS.ADOPTION_DISPOSITION_DECIDED_ON',
    'SYSTEM_STAMPS.TRUSTED_DICTIONARY_SNAPSHOT_COMPUTED_AT',
    'formatRestoreDrillName',
    'formatAdoptionDispositionName',
    'formatAdoptionDispositionSlug',
    'formatTrustedDictionarySnapshotName',
    'formatTrustedDictionarySnapshotSlug',
  ]) {
    assert(normalizeSrc.includes(sym), `normalize/index.js must use ${sym}`);
  }
  const restoreSlice = normalizeSrc.slice(normalizeSrc.indexOf('async function restoreBrain('), normalizeSrc.indexOf('const DRILL_CONCEPT_NAME'));
  assert(restoreSlice.includes('SYSTEM_STAMPS.EXTERNAL_RESOURCE_NOTED_ON.section') && restoreSlice.includes('SYSTEM_STAMPS.WORK_RECORD_HAPPENED_ON.section')
    && restoreSlice.includes('SYSTEM_STAMPS.PROPOSAL_HAPPENED_ON.section') && restoreSlice.includes('SYSTEM_STAMPS.PRIORITY_SIGNAL_JUDGED_ON.section'),
    'restoreBrain FAMILY_TO_KEY must come from SYSTEM_STAMPS');

  const adoptionSrc = fs.readFileSync(path.join(ROOT, 'src/api/adoption/index.js'), 'utf8');
  assert(/require\(['"][^'"]*lib\/system-stamps['"]\)/.test(adoptionSrc)
    && adoptionSrc.includes('SYSTEM_STAMPS.TRUSTED_DICTIONARY_SNAPSHOT_COMPUTED_AT')
    && adoptionSrc.includes('SYSTEM_STAMPS.ADOPTION_DISPOSITION_DECIDED_ON'),
    'src/api/adoption/index.js must import and use SYSTEM_STAMPS');

  // All zero-require / import-pinned readers agree dynamically with SYSTEM_STAMPS (preventing silent writer/reader split).
  const { SYSTEM_STAMPS } = require(STAMPS_FILE);
  const { parseResourceRow } = require(path.join(ROOT, 'src/lib/brain/resources'));
  const { parseWorkRecordRow } = require(path.join(ROOT, 'src/lib/brain/work-records'));
  const { parseProposalRow } = require(path.join(ROOT, 'src/lib/brain/proposals'));
  const { parseSignalRow } = require(path.join(ROOT, 'src/lib/brain/signals'));
  const { computeQueue } = require(path.join(ROOT, 'src/lib/adoptionQueue'));
  const r1 = parseResourceRow({ uuid: '39999:aa:r1', name: 'R', json: JSON.stringify({ [SYSTEM_STAMPS.EXTERNAL_RESOURCE_NOTED_ON.section]: { [SYSTEM_STAMPS.EXTERNAL_RESOURCE_NOTED_ON.field]: '2026-03-14', [SYSTEM_STAMPS.EXTERNAL_RESOURCE_LAST_VERIFIED.field]: '2026-03-15' } }) });
  assert(r1 && r1.notedOn === '2026-03-14' && r1.lastVerified === '2026-03-15', 'resources.js reader agrees with SYSTEM_STAMPS');
  const w1 = parseWorkRecordRow({ uuid: '39999:aa:w1', name: 'W', json: JSON.stringify({ [SYSTEM_STAMPS.WORK_RECORD_HAPPENED_ON.section]: { [SYSTEM_STAMPS.WORK_RECORD_HAPPENED_ON.field]: '2026-03-14' } }) });
  assert(w1 && w1.happenedOn === '2026-03-14', 'work-records.js reader agrees with SYSTEM_STAMPS');
  const p1 = parseProposalRow({ uuid: '39999:aa:p1', name: 'P', json: JSON.stringify({ [SYSTEM_STAMPS.PROPOSAL_HAPPENED_ON.section]: { [SYSTEM_STAMPS.PROPOSAL_HAPPENED_ON.field]: '2026-03-14' } }) });
  assert(p1 && p1.happenedOn === '2026-03-14', 'proposals.js reader agrees with SYSTEM_STAMPS');
  const s1 = parseSignalRow({ uuid: '39999:aa:s1', name: 'S', json: JSON.stringify({ [SYSTEM_STAMPS.PRIORITY_SIGNAL_JUDGED_ON.section]: { [SYSTEM_STAMPS.PRIORITY_SIGNAL_JUDGED_ON.field]: '2026-03-14' } }) });
  assert(s1 && s1.judgedOn === '2026-03-14', 'signals.js reader agrees with SYSTEM_STAMPS');
  const q1 = computeQueue({
    foreignHeaders: [{ kind: 39998, pubkey: '11'.repeat(32), created_at: 1, id: 'h1', tags: [['d', 'x'], ['name', 'x']] }],
    zCarriers: [{ id: 'c1', pubkey: '22'.repeat(32), tags: [['z', `39998:${'11'.repeat(32)}:x`]] }],
    myBTargets: [],
    registryRecords: [],
    dispositionRecords: [{ created_at: 2, tags: [['json', JSON.stringify({ [SYSTEM_STAMPS.ADOPTION_DISPOSITION_DECIDED_ON.section]: { target: `39998:${'11'.repeat(32)}:x`, disposition: 'declined', [SYSTEM_STAMPS.ADOPTION_DISPOSITION_DECIDED_ON.field]: '2026-03-14' } })]] }],
    taPubkey: TA,
  });
  assert(q1.declined.length === 1 && q1.declined[0].decidedOn === '2026-03-14', 'adoptionQueue.js reader agrees with SYSTEM_STAMPS');
  const brainApiSrc = fs.readFileSync(path.join(ROOT, 'src/api/brain/index.js'), 'utf8');
  for (const st of [SYSTEM_STAMPS.EXTERNAL_RESOURCE_NOTED_ON, SYSTEM_STAMPS.WORK_RECORD_HAPPENED_ON, SYSTEM_STAMPS.PROPOSAL_HAPPENED_ON, SYSTEM_STAMPS.PRIORITY_SIGNAL_JUDGED_ON]) {
    assert(brainApiSrc.includes(`'${st.conceptSlug}'`) && brainApiSrc.includes(`'${st.section}'`), `src/api/brain/index.js agrees with SYSTEM_STAMPS for ${st.path}`);
  }

  // Protected lifecycle/_seed.js still writes installedFirmware.at under 39998:<ta>:graph.
  const seedSrc = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'), 'utf8');
  const igFn = seedSrc.slice(seedSrc.indexOf('function installedGraphJson('), seedSrc.indexOf('// ── the writes'));
  assert(igFn.includes(`${SYSTEM_STAMPS.INSTALLED_FIRMWARE_AT.section}: {`) && /\bat\s*,/.test(igFn)
    && seedSrc.includes(`'z', \`39998:\${ta}:${SYSTEM_STAMPS.INSTALLED_FIRMWARE_AT.conceptSlug}\``),
    'lifecycle/_seed.js installedGraphJson and z tag must match SYSTEM_STAMPS.INSTALLED_FIRMWARE_AT');

  // search.js description and catalog row name all paths without hardcoding a stale count, use all-digit phrasing,
  // state concept-tied scoping and dated system names, and note system records are no longer found by date via search.
  const declDesc = require(DECL).description;
  const catalogRow = fs.readFileSync(CATALOG, 'utf8').split('\n').find((l) => l.startsWith('| `search` |')) || '';
  assert(!/\bthe nine\b/i.test(declDesc), 'search.js description must not hardcode "the nine" beside generated SYSTEM_STAMP_LIST');
  for (const p of expectedPaths) {
    assert(declDesc.includes(p), `search.js description must name ${p}`);
    assert(catalogRow.includes(p), `catalog search row must name ${p}`);
  }
  assert(/14:30/.test(declDesc) && /mixed query/i.test(declDesc) && /every-word/i.test(declDesc) && /create-element/.test(declDesc) && /z tag|system concept/i.test(declDesc) && /no longer/i.test(declDesc),
    `search.js description must describe all-digit words (alone and in mixed queries), concept-tied scoping, direct system-concept writes, and loss of date lookup for system records; got ${declDesc.slice(0, 600)}`);
  assert(/mixed query/i.test(catalogRow) && /every-word/i.test(catalogRow) && /create-element/.test(catalogRow),
    `catalog search row must note mixed-query digit skipping and direct system-concept writes; got ${catalogRow.slice(0, 600)}`);
});

test('SR39: live stack-free drift guard catches any unlisted date field written by normalize routes and verifies minted events leak no bare-number match', () => {
  const childScript = `
    'use strict';
    // Freeze Date to a fixed UTC instant whose parts do not collide with any fixture date, keeping SR39 deterministic.
    const FIXED_NOW_MS = Date.parse('2026-03-14T05:16:17.000Z');
    const RealDate = Date;
    class FixedDate extends RealDate {
      constructor(...args) { super(...(args.length === 0 ? [FIXED_NOW_MS] : args)); }
      static now() { return FIXED_NOW_MS; }
    }
    global.Date = FixedDate;

    const fs = require('fs');
    const path = require('path');
    const Module = require('module');
    const { EventEmitter } = require('events');
    const { getPublicKey } = require('nostr-tools');
    const ROOT = ${JSON.stringify(ROOT)};
    const privHex = '11'.repeat(32);
    const ta = getPublicKey(Uint8Array.from(Buffer.from(privHex, 'hex')));
    const captured = [];

    const origLoad = Module._load;
    const conceptHeaders = {
      'tapestry owner goal': '39998:' + ta + ':tapestry-owner-goal',
      'tapestry external resource': '39998:' + ta + ':tapestry-external-resource',
      'tapestry work record': '39998:' + ta + ':tapestry-work-record',
      'tapestry proposal': '39998:' + ta + ':tapestry-proposal',
      'tapestry priority signal': '39998:' + ta + ':tapestry-priority-signal',
      'tapestry restore drill': '39998:' + ta + ':tapestry-restore-drill',
      'adoption disposition': '39998:' + ta + ':adoption-disposition',
      'trusted dictionary snapshot': '39998:' + ta + ':trusted-dictionary-snapshot',
    };
    const goalRows = [
      { uuid: '39999:' + ta + ':g-alpha', name: 'Alpha', createdAt: 1700000000, json: JSON.stringify({ tapestryOwnerGoal: { name: 'Alpha', slug: 'alpha', description: 'Goal A', deliverable: 'Done A', boundary: 'Scope A' } }) },
      { uuid: '39999:' + ta + ':g-beta', name: 'Beta', createdAt: 1700000001, json: JSON.stringify({ tapestryOwnerGoal: { name: 'Beta', slug: 'beta', description: 'Goal B', deliverable: 'Done B', boundary: 'Scope B' } }) },
    ];
    let attachedResourceRow = null;
    let proposedRow = null;

    Module._load = function (request, parent, isMain) {
      if (request === 'child_process') {
        const real = origLoad.call(this, request, parent, isMain);
        return {
          ...real,
          exec(cmd, opts, cb) {
            const fn = typeof opts === 'function' ? opts : cb;
            const stdin = new EventEmitter();
            let buf = '';
            stdin.write = (s) => { buf += s; return true; };
            stdin.end = () => {
              const trimmed = buf.trim();
              if (trimmed) captured.push(JSON.parse(trimmed));
              if (fn) setImmediate(() => fn(null, '', ''));
            };
            return { stdin };
          },
        };
      }
      const resolved = request.startsWith('.') && parent ? path.resolve(path.dirname(parent.filename), request) : request;
      if (resolved.endsWith(path.join('src', 'lib', 'neo4j-driver'))) {
        return {
          async runCypher(cypher, params = {}) {
            if (params.concept && conceptHeaders[params.concept]) {
              const h = conceptHeaders[params.concept];
              const s = '39999:' + ta + ':' + h.split(':')[2] + '-superset';
              return [{ headerUuid: h, supersetUuid: s, bRows: [] }];
            }
            if (params.headerUuid === conceptHeaders['tapestry owner goal']) return goalRows;
            if (params.headerUuid === conceptHeaders['tapestry external resource']) return attachedResourceRow ? [attachedResourceRow] : [];
            if (params.headerUuid === conceptHeaders['tapestry proposal']) return proposedRow ? [proposedRow] : [];
            if (params.uuid && attachedResourceRow && params.uuid === attachedResourceRow.uuid) {
              return [{ type: 'd', value: 'res-1' }, { type: 'name', value: 'Spec' }, { type: 'z', value: conceptHeaders['tapestry external resource'] }, { type: 'json', value: attachedResourceRow.json }];
            }
            return [];
          },
          async writeCypher() { return []; },
        };
      }
      if (resolved.endsWith(path.join('src', 'utils', 'assistantKeys'))) {
        return {
          getOwnerAssistantKeys: async () => ({ privkey: privHex, pubkey: ta }),
          getOwnerAssistantPubkey: () => ta,
        };
      }
      if (resolved.endsWith(path.join('src', 'lib', 'installedFirmware'))) {
        const realFw = origLoad.call(this, request, parent, isMain);
        return {
          ...realFw,
          state: () => 'listed',
          isFirmwareNode: () => false,
          isInstalledRecord: () => false,
          listAddress: () => '39999:' + ta + ':installed-firmware',
          isUnlisted: () => false,
        };
      }
      if (resolved.endsWith(path.join('src', 'lib', 'routeFirmware'))) {
        const REL = new Proxy({}, { get: (_, k) => String(k) });
        return {
          REL,
          load: async () => true,
          loadFirst: (req, res, next) => next(),
          relNames: (m) => Object.fromEntries(Object.keys(m || {}).map((k) => [k, String(m[k])])),
          relAlias: (s) => String(s),
          conceptUuid: () => null,
          getTAPubkey: () => ta,
          JSON_SCHEMA_WORD_TYPES: [],
          communityReferences: async () => new Map(),
        };
      }
      if (resolved.endsWith(path.join('src', 'api', 'adoption'))) {
        return {
          assembleTrustedDictionary: async () => ({
            entries: [{ coord: '39998:aa:c1', name: 'c1', qualifyingAuthorCount: 3, sentinelDeferred: false }],
            pov: { branch: 'owner', observer: ta },
            cutoff: 0.05,
            threshold: 2,
          }),
        };
      }
      return origLoad.call(this, request, parent, isMain);
    };

    const { registerNormalizeRoutes } = require(path.join(ROOT, 'src/api/normalize/index.js'));
    const M = require(path.join(ROOT, 'src/lib/system-stamps.js'));
    const X = require(path.join(ROOT, 'src/operations/catalog/graph/_search.js'));

    const routes = {};
    const app = { use() {}, get() {}, post(p, h) { routes[p] = h; } };

    async function call(route, body) {
      return new Promise((resolve, reject) => {
        const req = { body, localTrusted: true, params: {}, query: {} };
        const res = {
          statusCode: 200,
          status(c) { this.statusCode = c; return this; },
          json(p) { resolve({ status: this.statusCode, body: p }); return this; },
        };
        Promise.resolve(routes[route](req, res)).catch(reject);
      });
    }

    const DATE_RE = /\\b\\d{4}-\\d{2}-\\d{2}\\b/;
    const CALLER_DATE_PATHS = new Set(['tapestryOwnerGoal.capturedOn', 'restoreDrill.exportTakenOn', 'restoreDrill.description']);

    function auditEvent(ev) {
      const zTags = (ev.tags || []).filter((t) => t[0] === 'z').map((t) => t[1]);
      const jsonTag = (ev.tags || []).find((t) => t[0] === 'json');
      if (!jsonTag) return [];
      const json = JSON.parse(jsonTag[1]);
      const problems = [];
      for (const [sec, body] of Object.entries(json)) {
        if (!body || typeof body !== 'object' || Array.isArray(body)) continue;
        for (const [k, v] of Object.entries(body)) {
          if (typeof v !== 'string' || !DATE_RE.test(v)) continue;
          const field = sec + '.' + k;
          if (CALLER_DATE_PATHS.has(field)) continue;
          if (M.systemStampFor(field, zTags, ta)) continue;
          if (M.nameStampSpan(json, field, v, zTags, ta)) continue;
          problems.push(field + '=' + v);
        }
      }
      return problems;
    }

    (async () => {
      await registerNormalizeRoutes(app);
      const rCreate = await call('/api/normalize/create-resource', { goal: 'alpha', title: 'Spec doc', locatorKind: 'web-address', locator: 'https://example.org/spec' });
      if (!rCreate.body.success) throw new Error('create-resource failed: ' + JSON.stringify(rCreate));
      const resEvt = captured[captured.length - 1];
      attachedResourceRow = { uuid: rCreate.body.resource.uuid, name: 'Spec doc', createdAt: resEvt.created_at, json: resEvt.tags.find((t) => t[0] === 'json')[1] };

      const rVerify = await call('/api/normalize/verify-resource', { goal: 'alpha', locator: 'https://example.org/spec', reachable: true });
      if (!rVerify.body.success) throw new Error('verify-resource failed: ' + JSON.stringify(rVerify));

      const rWork = await call('/api/normalize/create-work-record', { goal: 'alpha', session: 's1', summary: 'Finished pass' });
      if (!rWork.body.success) throw new Error('create-work-record failed: ' + JSON.stringify(rWork));

      const rIdea = await call('/api/normalize/note-goal-idea', { name: 'Gamma idea', statement: 'Explore gamma', session: 's1' });
      if (!rIdea.body.success) throw new Error('note-goal-idea failed: ' + JSON.stringify(rIdea));

      const rProp = await call('/api/normalize/make-proposal', { goal: 'alpha', whyNow: 'Ready now', passedOver: [] });
      if (!rProp.body.success) throw new Error('make-proposal failed: ' + JSON.stringify(rProp));
      const propEvt = captured[captured.length - 1];
      proposedRow = { uuid: rProp.body.proposal.uuid, name: 'proposed: alpha', createdAt: propEvt.created_at, json: propEvt.tags.find((t) => t[0] === 'json')[1] };

      const rApprove = await call('/api/normalize/approve-proposal', { proposalId: rProp.body.proposal.slug });
      if (!rApprove.body.success) throw new Error('approve-proposal failed: ' + JSON.stringify(rApprove));

      const rSkip = await call('/api/normalize/skip-proposal', { proposalId: rProp.body.proposal.slug, reason: 'Later' });
      if (!rSkip.body.success) throw new Error('skip-proposal failed: ' + JSON.stringify(rSkip));

      const rSig = await call('/api/normalize/record-priority-signal', { prefers: 'alpha', over: 'beta', reason: 'Urgent' });
      if (!rSig.body.success) throw new Error('record-priority-signal failed: ' + JSON.stringify(rSig));

      const rDrill = await call('/api/normalize/record-restore-drill', { exportTakenOn: '2024-07-08', outcome: 'matched', target: 'scratch' });
      if (!rDrill.body.success) throw new Error('record-restore-drill failed: ' + JSON.stringify(rDrill));

      const rDisp = await call('/api/normalize/adoption-disposition', { target: '39998:' + '22'.repeat(32) + ':shared-concept', disposition: 'declined' });
      if (!rDisp.body.success) throw new Error('adoption-disposition failed: ' + JSON.stringify(rDisp));

      const rSnap = await call('/api/normalize/trusted-dictionary-snapshot', {});
      if (!rSnap.body.success) throw new Error('trusted-dictionary-snapshot failed: ' + JSON.stringify(rSnap));

      const { assembleExport } = require(path.join(ROOT, 'src/lib/brain/export.js'));
      const rRestore = await call('/api/normalize/restore-brain', {
        artifact: assembleExport({
          goals: [],
          resources: [{ name: 'Restored link', section: { name: 'Restored link', slug: 'restored-link', description: 'Ref', locatorKind: 'web-address', locator: 'https://example.org/r', goal: 'alpha', notedOn: '2025-11-10', lastVerified: '2025-11-11', lastVerifyStatus: 'reachable' } }],
          workRecords: [{ name: 'worked: alpha', section: { name: 'worked: alpha', slug: 'worked-alpha-restored', description: 'Past work', type: 'worked', goal: 'alpha', session: 's0', summary: 'Past work', happenedOn: '2025-11-10' } }],
          proposals: [{ name: 'proposed: alpha', section: { name: 'proposed: alpha', slug: 'proposed-alpha-restored', description: 'Past prop', type: 'proposed', goal: 'alpha', summary: 'Past prop', whyNow: 'Past prop', happenedOn: '2025-11-10' } }],
          signals: [{ name: 'preferred: alpha over beta', section: { name: 'preferred: alpha over beta', slug: 'preferred-alpha-restored', description: 'Past choice', prefers: 'alpha', over: 'beta', judgedBy: 'owner', judgedOn: '2025-11-10', framing: 'solve-one-today' } }],
        }, '2025-11-11'),
      });
      if (!rRestore.body.success) throw new Error('restore-brain failed: ' + JSON.stringify(rRestore));

      const unlisted = [];
      const searchLeaks = [];
      const today = new Date().toISOString().slice(0, 10);
      const [yyyy, mm, dd] = today.split('-');

      function stripCallerDatePaths(rawJson) {
        if (!rawJson) return null;
        const copy = JSON.parse(rawJson);
        for (const p of CALLER_DATE_PATHS) {
          const [sec, key] = p.split('.');
          if (copy[sec] && typeof copy[sec] === 'object' && !Array.isArray(copy[sec])) {
            delete copy[sec][key];
          }
        }
        return JSON.stringify(copy);
      }

      for (const ev of captured) {
        const probs = auditEvent(ev);
        if (probs.length) unlisted.push({ probs, z: ev.tags.filter((t) => t[0] === 'z').map((t) => t[1]) });

        const zTags = ev.tags.filter((t) => t[0] === 'z').map((t) => t[1]);
        const name = (ev.tags.find((t) => t[0] === 'name') || [])[1] || null;
        const jsonStr = (ev.tags.find((t) => t[0] === 'json') || [])[1] || null;
        // Skip the captured goal node (tapestryOwnerGoal.capturedOn intentionally stays searchable).
        if (zTags.includes(conceptHeaders['tapestry owner goal'])) continue;
        // Exclude caller-supplied date paths (such as restoreDrill.exportTakenOn and restoreDrill.description)
        // from the leak probe so caller dates neither trigger false positives nor shadow a real stamp leak.
        const row = { name, description: null, json: stripCallerDatePaths(jsonStr), zTags };
        const probes = zTags.includes(conceptHeaders['tapestry external resource']) && jsonStr.includes('2025-11-10')
          ? ['2025', '11', '10', '2025-11-10', '2025-11-11']
          : jsonStr.includes('2025-11-10')
            ? ['2025', '11', '10', '2025-11-10']
            : [yyyy, mm, dd, today];
        for (const q of probes) {
          const parsed = X.words(q);
          const c = X.check(row, parsed.words, parsed.forms, { ta });
          if (c) searchLeaks.push({ name, q, field: c.field, passage: c.passage });
        }
      }

      // Negative control: an unlisted date field must be caught by auditEvent.
      const negCaught = auditEvent({ tags: [['z', '39998:' + ta + ':custom'], ['json', JSON.stringify({ customThing: { stampedAt: '2026-03-14' } })]] });

      process.stdout.write('RESULT:' + JSON.stringify({ count: captured.length, unlisted, searchLeaks, negCaught }));
    })().catch((e) => { console.error(e.stack || e); process.exit(1); });
  `;

  const child = spawnSync(process.execPath, ['-e', childScript], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('stamps-drift-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const out = line ? JSON.parse(line) : null;
  assert(child.status === 0 && out, `SR39 drift harness must run cleanly; stderr=${child.stderr}`);
  assert(out.count >= 14, `expected >= 14 minted events across all 12 routes; got ${out.count}`);
  assert(out.unlisted.length === 0, `every minted date field must be listed in SYSTEM_STAMPS or caller allowlist; unlisted=${show(out.unlisted)}`);
  assert(out.searchLeaks.length === 0, `no minted system record may leak bare-number matches via stamp or dated name; leaks=${show(out.searchLeaks)}`);
  assert(show(out.negCaught) === show(['customThing.stampedAt=2026-03-14']), `negative control must catch unlisted date field; got ${show(out.negCaught)}`);

  // Source guard: every function in src/api/normalize/index.js calling toISOString() must be in the known writer list.
  const normalizeSrc = fs.readFileSync(path.join(ROOT, 'src/api/normalize/index.js'), 'utf8');
  const lines = normalizeSrc.split('\n');
  const expectedIsoFns = new Set([
    'createResource',
    'verifyResource',
    'createWorkRecord',
    'noteGoalIdea',
    'makeProposal',
    'decideProposal',
    'recordPrioritySignal',
    'recordRestoreDrill',
    'handleAdoptionDisposition',
    'handleTrustedDictionarySnapshot',
  ]);
  const foundIsoFns = new Set();
  let curFn = '<top>';
  for (const l of lines) {
    const m = l.match(/^(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(/);
    if (m) curFn = m[1];
    if (l.includes('toISOString(')) foundIsoFns.add(curFn);
  }
  const extraIsoFns = [...foundIsoFns].filter((f) => !expectedIsoFns.has(f));
  assert(extraIsoFns.length === 0, `untracked toISOString() writer(s) in src/api/normalize/index.js: ${show(extraIsoFns)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
