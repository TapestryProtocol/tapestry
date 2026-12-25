'use strict';
/**
 * graph list-node-status: every word and every listed orphan of the graph with its status, and the counts of the whole
 * graph, in one answer.
 *
 *   Story: engineering-team/stories/graph-health-overview/2-node-status.md
 *   ADR:   engineering-team/decisions/graph-health-overview/0002-node-status-one-read-for-the-rows-and-one-for-validation.md
 *          (Decisions 1 to 3)
 *   Plan:  engineering-team/stories/graph-health-overview/2-node-status.test-plan.md
 *
 * Stack-free. The graph is test/helpers/nodeStatusGraph.js's, whose header describes it and whose counts are by hand;
 * every statement is run by test/helpers/cypherEngine.js.
 *
 *   NS1  [AC1]      the counts: every node, the words, the reduced words
 *   NS2  [AC1]      orphans: every node no concept reaches, whatever its kind, counted by kind
 *   NS3  [AC2]      rows: one for each word, one for each orphan of another kind; none for an Atom, a value or a person
 *   NS4  [AC2]      a row's concepts, most specific first, are graph check-nodes'; an orphan has none; names
 *   NS5  [AC1, AC2] tapestryKeys: none missing and none shared; then each kind of problem, with its rows
 *   NS6  [AC1]      with no uniqueness rule, two nodes that both carry TapestryNode are found; over 50,000 nodes it says
 *                   unchecked, and finds missing ones still
 *   NS7  [AC2]      over 200 nodes of one problem: all counted, 200 listed
 *   NS8  [AC2]      over 50,000 rows: the counts, listed false, no rows; the graph's size alone does not do it
 *   NS9  [AC8]      it only reads, in few statements; who may read; refusals; the point of view decides nothing
 *   NS10            the declared result; the command; the catalog; no hex key
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no operation graph list-node-status.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/operationsCatalog');
const G = require('../../helpers/nodeStatusGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-node-status');

const NAME = 'list-node-status';
const DECL = path.join(ROOT, 'src/operations/catalog/graph', `${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR graph-health-overview/0002';
const BOUND = 50000;
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const same = (a, b) => canon(a) === canon(b);
const sorted = (list) => [...list].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const FINE = { outcome: 'passes', missing: 0, shared: 0, sharers: 0 };

const get = (id, query = {}, caller = 'owner', op = NAME) => ({ id, method: 'GET', url: `/api/tapestry/graph/${op}?${new URLSearchParams(query)}`, caller });
const everyone = { pov: 'everyone' };

/** One harness run over a seed: the answers, the statements they sent, and the graph before and after. */
function ask(seed, requests, cli = []) {
  assert(fs.existsSync(DECL), `src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
  const dir = tmp(`${NAME}-`);
  const file = seed.file(dir);
  const before = S.readState(file);
  const a = S.answered(S.runHarness({ spy: true, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir }));
  const after = S.readState(file);
  return { a, before, after, log: after.log };
}
function dataOf(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true && x.body.data, `${id}: answers 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
}
const answer = (seed) => dataOf(ask(seed, [get('all', everyone)]).a, 'all');

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = G.seedStatus();
  const idOf = new Map(Object.entries(seed.keys).map(([id, k]) => [k, id]));
  const words = G.WORD_IDS.map((id) => seed.keys[id]);
  const run1 = ask(seed, [
    get('all', everyone), get('default'), get('admin', everyone, 'admin'), get('stranger', everyone, 'stranger'), get('visitor', everyone, 'visitor'),
    get('pov-admin', { pov: S.ADMIN }), get('unknown-input', { limit: 5 }),
    get('words', { ...everyone, limit: 200 }, 'owner', 'list-words'),
    { id: 'marks', method: 'GET', url: `/api/tapestry/graph/check-nodes?${new URLSearchParams([...words.map((k) => ['nodes', k]), ['pov', 'everyone']])}`, caller: 'owner' },
    { id: 'nodes', method: 'GET', url: '/api/tapestry/graph/list-nodes?pov=everyone&limit=200', caller: 'owner' },
  ], [{ id: 'cli', argv: ['graph', NAME, '--pov', 'everyone'] }, { id: 'cli-bad', argv: ['graph', NAME, '--pov', 'house'] }]);
  MAIN = { ...run1, seed, idOf, d: () => dataOf(run1.a, 'all'), rowOf: (id) => dataOf(run1.a, 'all').rows.find((r) => r.tapestryKey === seed.keys[id]) };
  return MAIN;
}

let KEYED = null;
function keyed() {
  if (!KEYED) { const seed = G.seedStatus({ keyProblems: true }); KEYED = { seed, d: answer(seed) }; }
  return KEYED;
}
/** A row's problem as the seed says it: [kind, key] and, when shared, how many nodes have the key. */
const problemOf = (r) => [r.kind, r.key, ...(r.key === 'shared' ? [r.holders] : [])];

// ── the tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('NS1 [AC1]: total counts every node; words counts graph list-words\' words; reduced counts the words with an Atom, once for a word with two, and not the Atom that has one', () => {
  const m = main();
  const d = m.d();
  assert(d.total === m.before.nodes.length && d.words === G.WORD_IDS.length && d.reduced === 1 && d.listed === true, `want ${show([m.before.nodes.length, G.WORD_IDS.length, 1, true])}; got ${show([d.total, d.words, d.reduced, d.listed])}`);
  assert(dataOf(m.a, 'words').total === d.words, 'and graph list-words counts as many');
});

test('NS2 [AC1]: orphans counts every node that no concept reaches, whatever its kind: tags, change entries, people, score cards (one with both labels once) and others, a placeholder among them; not a person, a tag or a placeholder that a set holds, nor an Atom or a value', () => {
  const m = main();
  assert(same(m.d().orphans, G.ORPHANS), `want ${show(G.ORPHANS)}; got ${show(m.d().orphans)}`);
  assert(m.before.nodes.length - G.reachedIn(m.before).size === G.ORPHANS.total, 'guard: a walk apart from the code finds as many');
});

test('NS3 [AC2]: rows holds each word and each orphan of no counted kind, once; so no row for an Atom, a value, a tag, a change entry, a person or a score card', () => {
  const m = main();
  const got = sorted(m.d().rows.map((r) => m.idOf.get(r.tapestryKey) || r.tapestryKey));
  assert(same(got, sorted([...G.WORD_IDS, ...G.LISTED_ORPHANS])), `got ${show(got)}`);
  const said = (id) => { const r = m.rowOf(id); return [r.kind, r.orphan, r.reduced, r.key]; };
  for (const [id, want] of [['rex', ['word', false, true, 'unique']], ['misfit', ['word', false, false, 'unique']], ['dog', ['word', false, false, 'unique']], ['lonely-set', ['outside', true, false, 'unique']], ['placeholder', ['placeholder', true, false, 'unique']]]) {
    assert(same(said(id), want), `${id}: want ${show(want)}; got ${show(said(id))}`);
  }
});

test('NS4 [AC2]: a word\'s concepts are the ones graph check-nodes gives it, in that order, most specific first; an orphan has none; a node with no name of its own takes the worked-out name graph list-nodes gives it, else null', () => {
  const m = main();
  const { concepts } = m.d();
  const namesOf = (id) => m.rowOf(id).concepts.map((i) => concepts[i].name);
  assert(same(namesOf('rex'), ['dog', 'animal', 'word']) && same(namesOf('lonely-set'), []), `rex: ${show(namesOf('rex'))}; the set: ${show(namesOf('lonely-set'))}`);
  const wrong = [];
  for (const e of dataOf(m.a, 'marks').entries) {
    const r = m.d().rows.find((x) => x.tapestryKey === e.node);
    assert(e.word && r, `guard: ${m.idOf.get(e.node)} is a word, with a row`);
    if (!same(r.concepts.map((i) => concepts[i]), e.row.concepts)) wrong.push([m.idOf.get(e.node), r.concepts.map((i) => concepts[i].name), e.row.concepts.map((c) => c.name)]);
  }
  assert(wrong.length === 0, `got, want: ${show(wrong.slice(0, 3))}`);
  assert(new Set(concepts.map((c) => c.tapestryKey)).size === concepts.length, 'each concept is listed once');
  const theirs = dataOf(m.a, 'nodes').nodes.find((n) => n.tapestryKey === m.seed.keys.placeholder);
  assert(theirs && theirs.workedOutName && m.rowOf('placeholder').name === theirs.workedOutName, `the placeholder: want ${show(theirs && theirs.workedOutName)}; got ${show(m.rowOf('placeholder').name)}`);
  assert(m.rowOf('rex').name === 'rex' && m.rowOf('nameless').name === null, `got ${show([m.rowOf('rex').name, m.rowOf('nameless').name])}`);
});

test('NS5 [AC1, AC2]: with every key present and unique, keys passes; a node with no tapestryKey, an empty one or the placeholder {} counts as missing, and {} on two nodes is not a shared key; a key on more than one node counts once; each such node has a row, whatever its kind, and a word among them is still a word', () => {
  assert(same(main().d().keys, FINE), `want ${show(FINE)}; got ${show(main().d().keys)}`);
  const { seed, d } = keyed();
  assert(same(d.keys, G.KEYED.keys), `want ${show(G.KEYED.keys)}; got ${show(d.keys)}`);
  const problems = d.rows.filter((r) => r.key !== 'unique').map(problemOf);
  assert(same(sorted(problems.map(show)), sorted(Object.values(G.KEYED.rows).map(show))), `want ${show(Object.values(G.KEYED.rows))}; got ${show(problems)}`);
  const twin = d.rows.filter((r) => r.tapestryKey === seed.keys['twin-tag']).map((r) => [r.kind, r.orphan]);
  assert(same(sorted(twin.map(show)), sorted([['word', false], ['tag-node', true]].map(show))), `the word and the tag with one key are two rows; got ${show(twin)}`);
  const loose = d.rows.filter((r) => r.kind === 'tag-node' && r.key === 'missing').map((r) => r.orphan);
  assert(same(loose.sort(), [false, true]), `of the two tags with no key, the one a set holds is no orphan; got ${show(loose)}`);
  assert(d.words === G.WORD_IDS.length + G.KEYED.words && d.total === seed.state.nodes.length, `words ${d.words}, total ${d.total}`);
  assert(same(d.orphans, { ...G.ORPHANS, total: G.ORPHANS.total + G.KEYED.tags + G.KEYED.people, tags: G.ORPHANS.tags + G.KEYED.tags, people: G.ORPHANS.people + G.KEYED.people }), show(d.orphans));
  assert(d.rows.length === G.WORD_IDS.length + G.LISTED_ORPHANS.length + 10, `ten more rows; got ${d.rows.length}`);
  assert(d.rows.filter((r) => r.key === 'missing').every((r) => r.tapestryKey === null), 'a row with no usable tapestryKey gives null');
});

test('NS6 [AC1]: without the uniqueness rule, or with one for another property, every key is compared, so two nodes that both carry TapestryNode and share a key are found; over 50,000 nodes that is not done: the outcome is unchecked, shared, sharers and every row\'s key say so, and a missing key still fails', () => {
  for (const constraints of [[], [{ labelsOrTypes: ['TapestryNode'], properties: ['uuid'] }], [{ labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'], type: 'NODE_PROPERTY_EXISTENCE' }]]) {
    const seed = G.seedStatus({ sharedLabelled: true });
    seed.state.constraints = constraints;
    const { keys } = answer(seed);
    assert(same(keys, { outcome: 'fails', missing: 0, shared: 1, sharers: 2 }), `${show(constraints)}: got ${show(keys)}`);
  }
  for (const [pad, outcome, missing] of [[{ tags: BOUND }, 'unchecked', 0], [{ tags: BOUND, keyless: 1 }, 'fails', 1]]) {
    const seed = G.seedStatus({ pad });
    seed.state.constraints = [];
    const d = answer(seed);
    assert(same(d.keys, { outcome, missing, shared: null, sharers: null }), `${show(pad)}: got ${show(d.keys)}`);
    assert(d.listed === true && d.rows.filter((r) => r.key === 'unchecked').length === G.WORD_IDS.length + G.LISTED_ORPHANS.length, `the rows stand, their keys unchecked; got ${show(d.rows.slice(0, 2))}`);
  }
});

test('NS7 [AC2]: with 201 tags that have no tapestryKey, 201 are counted and 200 listed', () => {
  const d = answer(G.seedStatus({ pad: { keyless: 201 } }));
  const listed = d.rows.filter((r) => r.kind === 'tag-node').length;
  assert(d.keys.missing === 201 && listed === 200, `got ${show([d.keys.missing, listed])}`);
});

test('NS8 [AC2]: with more than 50,000 words and listed orphans, listed is false and rows is empty, and the counts stand; 50,000 tags more change neither', () => {
  const rest = G.WORD_IDS.length + G.LISTED_ORPHANS.length;
  const over = answer(G.seedStatus({ pad: { orphans: BOUND - rest + 1 } }));
  assert(over.listed === false && over.rows.length === 0 && over.concepts.length === 0, `got ${show([over.listed, over.rows.length, over.concepts.length])}`);
  assert(over.words === G.WORD_IDS.length && over.orphans.others === BOUND - G.WORD_IDS.length + 1 && over.reduced === 1 && over.keys.outcome === 'passes', show([over.words, over.orphans, over.reduced, over.keys]));
  const tags = answer(G.seedStatus({ pad: { tags: BOUND } }));
  assert(tags.listed === true && tags.rows.length === rest && tags.orphans.tags === G.ORPHANS.tags + BOUND, show([tags.listed, tags.rows.length, tags.orphans]));
});

test('NS9 [AC8]: it changes nothing, and sends at most fourteen statements, all reads, however many nodes there are; the owner and an admin read it, from any point of view, with one answer; a stranger, a visitor, an unknown input and an unknown point of view are refused', () => {
  const m = main();
  assert(same(m.before.nodes, m.after.nodes) && same(m.before.rels, m.after.rels), 'the graph is as it was');
  const { log } = ask(G.seedStatus({ keyProblems: true, pad: { orphans: 300, keyless: 50 } }), [get('one', everyone)]);
  assert(log.length > 0 && log.length <= 14 && log.every((x) => x.call === 'read'), `got ${log.length}: ${show(log.map((x) => x.call))}`);
  for (const id of ['default', 'admin']) { const { pov, ...rest } = dataOf(m.a, id); const { pov: everyones, ...want } = m.d(); assert(pov && everyones.name === 'everyone' && same(rest, want), `${id}: the same answer`); }
  for (const [id, status, code] of [['stranger', 403], ['visitor', 401], ['pov-admin', 400, 'unknown-pov'], ['unknown-input', 400, 'unknown-input']]) {
    const x = m.a.req(id);
    assert(x.status === status && x.body.success === false && (!code || x.body.code === code), `${id}: ${status} ${code || ''}; got ${x.status} ${show(x.body).slice(0, 200)}`);
  }
});

test('NS10: the answer and a row hold what the ADR says, and validate against the declared result; the command prints the route\'s answer and exits 1 on a refusal; the catalog lists it among the graph reads; the file holds no 64-character hex', () => {
  const m = main();
  const keysOf = (x) => Object.keys(x).sort();
  assert(same(keysOf(m.d()), ['concepts', 'keys', 'listed', 'orphans', 'pov', 'reduced', 'rows', 'total', 'words']), show(keysOf(m.d())));
  assert(same(keysOf(m.rowOf('rex')), ['concepts', 'holders', 'key', 'kind', 'name', 'orphan', 'reduced', 'tapestryKey']), show(keysOf(m.rowOf('rex'))));
  const validate = new (require('ajv'))({ strict: false }).compile(require(DECL).result.schema);
  for (const [label, d] of [['the main graph', m.d()], ['with key problems', keyed().d]]) assert(validate(d), `${label}: ${show((validate.errors || []).slice(0, 3))}`);
  assert(same(JSON.parse(m.a.cmd('cli').stdout), m.a.req('all').body), 'the command prints what the route answers');
  assert(m.a.cmd('cli-bad').code === 1, 'and exits 1 on a refusal');
  const problems = C.countedProblems(fs.readFileSync(CATALOG, 'utf8'), 'Graph reads', [NAME]);
  assert(problems.length === 0, `the catalog's §1 has its row and "At a glance" its name; got ${show(problems)}`);
  assert(!/[0-9a-f]{64}/i.test(fs.readFileSync(DECL, 'utf8')), 'no 64-character hex');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
