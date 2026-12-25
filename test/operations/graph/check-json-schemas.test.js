'use strict';
/**
 * graph check-json-schemas: every concept header of the graph, a page at a time, each with its JSON Schemas judged
 * against their property trees, by graph check-concept's own judgment.
 *
 *   Story: engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.md
 *   ADR:   engineering-team/decisions/graph-health-audit/0001-one-paged-read-judges-every-json-schema.md (Decisions 1 to 3)
 *   Plan:  engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.test-plan.md
 *
 * Stack-free: the graph is test/helpers/graphFake.js's, the store an LMDB in a temporary folder, and the seed
 * check-concept.test.js's own (seedHealth, described there), so the two reads are asked about one graph.
 *
 *   CJ1  [AC1] which concepts: each keyed node labelled ConceptHeader, whoever its author, once, by tapestryKey; total
 *              counts them; not a header labelled ListHeader alone, nor one with no key or keyed {}
 *   CJ2  [AC1] its JSON Schemas: one entry each, also with nothing in the Tapestry LMDB; two for a concept with two; none
 *              for one with none
 *   CJ3  [AC1, AC6] each concept's facts: name, key, firmware, hasSuperset
 *   CJ4  [AC3] every JSON Schema's four rows are graph check-concept's, its differences counted
 *   CJ5  [AC2] fields { named, held }, by hand
 *   CJ6  [AC1] pages: limit and cursor give every concept once, and the same answer as one page
 *   CJ7        a page sends the same few statements whatever the number of concepts on it
 *   CJ8        refusals; an admin reads what the owner reads; the point of view decides nothing
 *   CJ9  [AC7] it only reads, the store included; the declared result; the command; the catalog; no hex key
 *   CJ10 [AC2] fields when the property tree is too large to count in: held null (added at the review, finding 1)
 *   CJ11       the Overview's mark for each concept beside graph check-concept's own result (graph-health-overview #1, its
 *              ADR 0001 Amendment 1, added at that story's review)
 *
 * EXPECTED NOW (pre-implementation): CJ1 to CJ9 FAIL. There is no operation graph check-json-schemas, so its route
 * answers 404. Each test first runs its guards on the seed, which today's reads answer.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/operationsCatalog');
const { seedLmdb } = require('../../helpers/fieldGraph');
const { seedHealth, CONCEPTS } = require('./check-concept.test.js');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-json-schemas');

const NAME = 'check-json-schemas';
const at = (op) => `/api/tapestry/graph/${op}`;
const DECL = path.join(ROOT, 'src/operations/catalog/graph', `${NAME}.js`);
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR graph-health-audit/0001';
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const same = (a, b) => canon(a) === canon(b);
const keysOf = (x) => (x && typeof x === 'object' ? Object.keys(x).sort() : null);

const FOUR = ['tapestryJson', 'usable', 'propertyTree', 'propertyTreeMatch'];
const KEYS = {
  answer: ['concepts', 'cursor', 'pov', 'total'],
  concept: ['firmware', 'hasSuperset', 'key', 'name', 'schemas', 'tapestryKey'],
  schema: ['fields', 'name', 'propertyTree', 'propertyTreeMatch', 'tapestryJson', 'tapestryKey', 'usable'],
};
/** Every keyed concept header of the seed: the ones check-concept's suite asks about, and four more. */
const LISTED = [...CONCEPTS, 'word', 'part', 'atom', 'topless'];
const FIRST_PAGE = 20;

const get = (id, op, query, caller = 'owner') => ({ id, method: 'GET', url: `${at(op)}?${new URLSearchParams(query)}`, caller });
const everyone = { pov: 'everyone' };

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedHealth();
  const k = seed.keys;
  const dir = tmp(`${NAME}-`);
  const file = seed.file(dir);
  seedLmdb(dir, seed.entries);
  /** One harness run, and the statements it sent. */
  const ask = (requests, cli = []) => {
    const from = S.readState(file).log.length;
    const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir }));
    return { a, log: S.readState(file).log.slice(from) };
  };
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const { a, log } = ask([
    get('all', NAME, { ...everyone, limit: 200 }),
    get('default', NAME, everyone),
    get('first', NAME, { ...everyone, limit: FIRST_PAGE }),
    get('owner-pov', NAME, { limit: 200 }),
    get('admin', NAME, { ...everyone, limit: 200 }, 'admin'),
    get('stranger', NAME, everyone, 'stranger'),
    get('visitor', NAME, everyone, null),
    get('garbage', NAME, { ...everyone, cursor: 'garbage!!' }),
    get('limit-0', NAME, { ...everyone, limit: 0 }),
    get('limit-201', NAME, { ...everyone, limit: 201 }),
    get('pov-admin', NAME, { pov: S.ADMIN }),
    // What today's reads say of the same graph.
    ...CONCEPTS.map((id) => get(`concept-${id}`, 'check-concept', { concept: k[id], ...everyone })),
    ...['word', 'dog', 'twin-2'].map((id) => get(`describe-${id}`, 'describe-concept', { concept: k[id] })),
  ], [{ id: 'cli-all', argv: ['graph', NAME, '--pov', 'everyone', '--limit', '200'] }, { id: 'cli-bad', argv: ['graph', NAME, '--cursor', 'garbage!!'] }]);
  MAIN = { a, log, ask, seed, k, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}
function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `const store = require(${JSON.stringify(STORE)}); const out = {}; for (const key of store.listKeys(10000)) out[key] = store.get(key); process.stdout.write('RESULT:' + JSON.stringify(out));`],
    { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

function dataOf(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true && x.body.data, `${id}: graph ${NAME} answers 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
}
function guard(id) {
  const x = main().a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `guard: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
}
const all = () => dataOf(main().a, 'all');
function conceptOf(id) {
  const c = all().concepts.find((x) => x.tapestryKey === main().k[id]);
  assert(c, `${id} is one of the concepts`);
  return c;
}
function schemaOf(id, schema = `${id}-schema`) {
  const e = conceptOf(id).schemas.find((x) => x.tapestryKey === main().k[schema]);
  assert(e, `${id}: schemas has an entry for ${schema}; got ${show(conceptOf(id).schemas.map((x) => x.name))}`);
  return e;
}
const sorted = (list) => [...list].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

// ── the tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('CJ1 [AC1]: the concepts are the keyed nodes labelled ConceptHeader, each once, by tapestryKey, another author\'s and one with no superset among them; a header labelled ListHeader alone, one with no tapestryKey and one keyed {} are left out; total counts them', () => {
  const { k, before } = main();
  assert(before.nodes.filter((n) => n.labels.includes('ConceptHeader')).length === LISTED.length + 2 && k.listy, 'guard: the seed has two more concept headers than are listed, and a list header');
  const d = all();
  assert(same(d.concepts.map((c) => c.tapestryKey), sorted(LISTED.map((id) => k[id]))), `the ${LISTED.length} concepts by tapestryKey (${ADR} Decision 1); got ${d.concepts.length}: ${show(d.concepts.map((c) => c.name))}`);
  assert(d.total === LISTED.length && d.cursor === null, `total is ${LISTED.length}, and one page holds them; got ${show([d.total, d.cursor])}`);
});

test('CJ2 [AC1]: a concept has an entry for each of its JSON Schema nodes, by name: one for torn, whose JSON Schema has nothing in the Tapestry LMDB; two for pair, horse and mixed; and schemas is empty for bare, deep, word, part and atom, which have none', () => {
  const { k } = main();
  const want = { torn: ['torn-schema'], pair: ['pair-schema-a', 'pair-schema-b'], horse: ['horse-schema-a', 'horse-schema-b'], mixed: ['mixed-schema-a', 'mixed-schema-b'], topless: ['topless-schema'], bare: [], deep: [], word: [], part: [], atom: [] };
  for (const [id, schemas] of Object.entries(want)) assert(same(conceptOf(id).schemas.map((e) => e.tapestryKey), schemas.map((s) => k[s])), `${id}: ${show(schemas)}; got ${show(conceptOf(id).schemas.map((e) => e.name))}`);
  assert(all().concepts.flatMap((c) => c.schemas).length === LISTED.length - 5 + 3, `none for deep either, one for each other concept, and three more; got ${all().concepts.flatMap((c) => c.schemas).length}`);
});

test('CJ3 [AC1, AC6]: each concept says its name, null with none, its concept key, whether it is firmware\'s, as describe-concept says, and whether it has a superset', () => {
  const { k } = main();
  const facts = (id) => { const { schemas, ...rest } = conceptOf(id); void schemas; return rest; };
  const fw = (id) => guard(`describe-${id}`).firmware;
  assert(fw('word') === true && fw('twin-2') === false, `guard: word is firmware's and another author's twin is not; got ${show([fw('word'), fw('twin-2')])}`);
  for (const id of ['word', 'dog', 'twin-2']) assert(facts(id).firmware === fw(id), `${id}: firmware is ${fw(id)}; got ${show(facts(id))}`);
  assert(same({ ...facts('twin-2'), firmware: null }, { tapestryKey: k['twin-2'], name: 'twin', key: 'twin', firmware: null, hasSuperset: true }), `twin-2: ${show(facts('twin-2'))}`);
  assert(facts('nameless').name === null && facts('nameless').key === 'nameless', `nameless: ${show(facts('nameless'))}`);
  const topless = all().concepts.filter((c) => c.hasSuperset !== true);
  assert(same(topless.map((c) => [c.name, c.hasSuperset]), [['topless', false]]), `topless alone has no superset; got ${show(topless.map((c) => c.name))}`);
});

test('CJ4 [AC3]: for every concept of the seed, its JSON Schemas are the ones graph check-concept gives, in that order, with the same four rows, member for member, the differences counted as { schema, tree, type }; so horse\'s second fails where its first passes, and a json tag that differs changes nothing', () => {
  const wrong = [];
  let compared = 0;
  for (const id of CONCEPTS) {
    const theirs = guard(`concept-${id}`).propertyTree.schemas;
    const mine = conceptOf(id).schemas;
    if (!same(mine.map((e) => [e.tapestryKey, e.name]), theirs.map((e) => [e.tapestryKey, e.name]))) { wrong.push(`${id}: ${show(theirs.map((e) => e.name))}; got ${show(mine.map((e) => e.name))}`); continue; }
    theirs.forEach((e, i) => {
      const ds = e.propertyTreeMatch.differences;
      const counts = { schema: ds.filter((d) => d.only === 'schema').length, tree: ds.filter((d) => d.only === 'tree').length, type: ds.filter((d) => d.only === null).length };
      const want = { ...e, propertyTreeMatch: { ...e.propertyTreeMatch, differences: counts } };
      for (const r of FOUR) { compared += 1; if (!same(mine[i][r], want[r])) wrong.push(`${e.name}, ${r}: ${show(want[r])}; got ${show(mine[i][r])}`); }
    });
  }
  assert(wrong.length === 0, `CJ4: ${wrong.slice(0, 6).join('; ')} (${ADR} Decision 2)`);
  assert(compared === 4 * (CONCEPTS.length - 2 + 3), `guard: every JSON Schema was compared; got ${compared} rows`);
  // By hand, so that the two reads can't be wrong together.
  const match = (id, s) => schemaOf(id, s).propertyTreeMatch;
  const D = (schema, tree, type) => ({ schema, tree, type });
  for (const [id, s, outcome, cause, differences] of [
    ['dog', 'dog-schema', 'passes', null, D(0, 0, 0)], ['twin', 'twin-schema', 'passes', null, D(0, 0, 0)], ['topless', 'topless-schema', 'passes', null, D(0, 0, 0)],
    ['plant', 'plant-schema', 'fails', 'differs', D(1, 1, 1)], ['loose', 'loose-schema', 'fails', 'differs', D(1, 0, 0)], ['knot', 'knot-schema', 'fails', 'differs', D(1, 2, 0)],
    ['cloud', 'cloud-schema', 'fails', 'no-section', D(0, 0, 0)], ['cow', 'cow-schema', 'unchecked', 'blocked', D(0, 0, 0)], ['torn', 'torn-schema', 'unchecked', 'blocked', D(0, 0, 0)],
    ['fog', 'fog-schema', 'unchecked', 'unreadable', D(0, 0, 0)], ['horse', 'horse-schema-a', 'passes', null, D(0, 0, 0)], ['horse', 'horse-schema-b', 'unchecked', 'blocked', D(0, 0, 0)],
  ]) {
    const got = match(id, s);
    assert(got.outcome === outcome && got.cause === cause && same(got.differences, differences), `${s}: ${show([outcome, cause, differences])}; got ${show(got)}`);
  }
});

test('CJ5 [AC2]: fields counts the JSON Schema\'s fields for its concept, the ones inside others too, and how many have a property node, whatever its type: 3 of 3 for dog, 2 of 3 for plant, 0 of 0 for half, 0 of 1 with no primary property (horse\'s second); null with no usable JSON Schema or no section', () => {
  for (const [id, s, want] of [
    ['dog', 'dog-schema', [3, 3]], ['plant', 'plant-schema', [3, 2]], ['loose', 'loose-schema', [2, 1]], ['vague', 'vague-schema', [1, 1]], ['knot', 'knot-schema', [2, 1]],
    ['half', 'half-schema', [0, 0]], ['fog', 'fog-schema', [1, 1]], ['horse', 'horse-schema-a', [1, 1]], ['horse', 'horse-schema-b', [1, 0]], ['mixed', 'mixed-schema-b', [1, 0]],
    ['cloud', 'cloud-schema', null], ['torn', 'torn-schema', null], ['wrong', 'wrong-schema', null], ['lone', 'lone-schema', null],
  ]) {
    const fields = want && { named: want[0], held: want[1] };
    assert(same(schemaOf(id, s).fields, fields), `${s}: fields is ${show(fields)} (${ADR} Decision 1); got ${show(schemaOf(id, s).fields)}`);
  }
});

test(`CJ6 [AC1]: a page holds 50 by default, or limit; its cursor gives the next page from where it ended, and the last page's cursor is null; the pages together are the one page, each concept once with the same results, and total is the whole graph's on each`, () => {
  const { a, ask } = main();
  assert(same(dataOf(a, 'default'), all()), 'the default page of 50 holds the seed\'s concepts');
  const first = dataOf(a, 'first');
  assert(first.concepts.length === FIRST_PAGE && typeof first.cursor === 'string' && first.cursor, `limit ${FIRST_PAGE} gives ${FIRST_PAGE} and a cursor; got ${first.concepts.length}, ${show(first.cursor)}`);
  const second = dataOf(ask([get('second', NAME, { ...everyone, limit: FIRST_PAGE, cursor: first.cursor })]).a, 'second');
  assert(second.cursor === null && first.total === LISTED.length && second.total === LISTED.length, `the second is the last, and each says ${LISTED.length} in all; got ${show([second.cursor, first.total, second.total])}`);
  assert(same([...first.concepts, ...second.concepts], all().concepts), 'the two pages are the one page');
});

test('CJ7: a page of every concept sends as many statements as a page of three, and no more than ten beyond what a refused call sends', () => {
  const { ask } = main();
  const sent = (query) => { const { a, log } = ask([get('one', NAME, { ...everyone, ...query })]); return { a, n: log.filter((e) => e.call === 'read').length }; };
  const few = sent({ limit: 3 });
  assert(dataOf(few.a, 'one').concepts.length === 3, 'guard: three concepts');
  const many = sent({ limit: 200 });
  assert(dataOf(many.a, 'one').concepts.length === LISTED.length, 'guard: every concept');
  assert(many.n === few.n, `one statement for each question, whatever the number of concepts (${ADR} Decision 2); got ${few.n} for three and ${many.n} for ${LISTED.length}`);
  const none = sent({ cursor: 'garbage!!' });
  assert(many.n - none.n <= 10, `about six a page (${ADR}, Option A); got ${many.n - none.n}`);
});

test('CJ8: a cursor it did not give is refused invalid-cursor, a limit of 0 or 201 invalid-input, and an unknown point of view unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; the point of view changes nothing but pov', () => {
  const { a } = main();
  const refused = (id, status, code, input) => {
    const x = a.req(id);
    assert(x.status === status && x.body && x.body.success === false && x.body.code === code && x.body.input === input, `${id} is refused ${status} ${code} for ${input}; got ${x.status} ${show(x.body).slice(0, 300)}`);
  };
  refused('garbage', 400, 'invalid-cursor', 'cursor');
  refused('limit-0', 400, 'invalid-input', 'limit');
  refused('limit-201', 400, 'invalid-input', 'limit');
  refused('pov-admin', 400, 'unknown-pov', 'pov');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(dataOf(a, 'admin'), all()), 'an admin reads what the owner reads');
  const { pov, ...rest } = dataOf(a, 'owner-pov');
  const { pov: whose, ...other } = all();
  assert(pov.name === 'owner' && whose.name === 'everyone' && same(rest, other), `the owner's point of view gives the same results; got ${show(pov)}`);
});

test('CJ9 [AC7]: the answer has Decision 1\'s members, with nothing of the json tags, and validates against the declared result; it is a read for the owner and admins that opens no write transaction and leaves the graph and the store as they were; the command prints the route\'s body and exits 1 on a refusal; the catalog has its row; its file holds no 64-character hex', () => {
  const d = all();
  assert(fs.existsSync(DECL), `${path.relative(ROOT, DECL)} exists`);
  const child = spawnSync(process.execPath, ['-e', `const d = require(${JSON.stringify(DECL)}); process.stdout.write('RESULT:' + JSON.stringify({ kind: d.kind, access: d.access, inputs: Object.keys(d.inputs).sort(), schema: d.result.schema }))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const decl = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null') || {};
  assert(same([decl.kind, decl.access, decl.inputs], ['read', 'owner-and-admins', ['cursor', 'limit', 'pov']]), `a read for the owner and admins, with inputs cursor, limit and pov; got ${show([decl.kind, decl.access, decl.inputs])}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(decl.schema);
  assert(valid(d), `the answer validates; got ${show(valid.errors).slice(0, 400)}`);
  const wrong = [];
  const shape = (label, x, want) => { if (!same(keysOf(x), want)) wrong.push(`${label} has ${show(want)}; got ${show(keysOf(x))}`); };
  shape('the answer', d, KEYS.answer);
  for (const c of d.concepts) { shape(c.name, c, KEYS.concept); for (const e of c.schemas) shape(e.name, e, KEYS.schema); }
  assert(wrong.length === 0, `CJ9: ${wrong.slice(0, 6).join('; ')}`);

  const { a, log, before, after, storeBefore, storeAfter, seed } = main();
  assert(Object.keys(storeBefore).length === seed.entries.length, 'guard: the store holds the seed');
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `it opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 3))}`);
  assert(show([after.nodes, after.rels]) === show([before.nodes, before.rels]) && same(storeBefore, storeAfter), 'the graph and the store are as they were');

  const run1 = a.cmd('cli-all');
  assert(run1.code === 0 && same(JSON.parse(run1.stdout), a.req('all').body), `graph ${NAME} prints the route's body; got ${show(run1).slice(0, 400)}`);
  assert(a.cmd('cli-bad').code === 1, 'and exits 1 on a refusal');
  const problems = C.countedProblems(fs.readFileSync(CATALOG, 'utf8'), 'Graph reads', [NAME]);
  assert(problems.length === 0, `the catalog's §1 has its row and "At a glance" its name; got ${show(problems)}`);
  assert(!/[0-9a-f]{64}/i.test(fs.readFileSync(DECL, 'utf8')), `${path.basename(DECL)} holds no 64-character hex`);
});

test('CJ10 [AC2]: over 1,000 property nodes, fields still says how many the JSON Schema names, with held null, with one primary property and with two; 1,000 are counted', () => {
  const { judgeSchemas } = require('../../../src/operations/catalog/graph/_conceptHealth');
  const { forestOf } = require('../../../src/operations/catalog/graph/_reduction');
  const jsonSchema = { type: 'object', properties: { dog: { type: 'object', properties: { f0: { type: 'string' }, f1: { type: 'string' } } } } };
  const storedOf = (key) => ({ json: key === 'schema' ? { jsonSchema } : { property: { key, type: 'string' } } });
  const judge = (primaries, nodes) => {
    const node = (key, primary, upKey) => ({ concept: 'dog', id: key, tapestryKey: key, property: true, primary, up: upKey, upKey });
    const rows = [...Array.from({ length: primaries }, (_, i) => node(`p${i}`, true, 'schema')), ...Array.from({ length: nodes }, (_, i) => node(`f${i}`, false, 'p0'))];
    return judgeSchemas({ concept: { tapestryKey: 'dog', name: 'dog', key: 'dog' }, nodes: [{ tapestryKey: 'schema', name: 'schema' }], forest: forestOf(rows, storedOf), storedOf })[0];
  };
  for (const [primaries, nodes, cause, want] of [[1, 1000, 'differs', { named: 2, held: 2 }], [1, 1001, 'too-large', { named: 2, held: null }], [2, 1001, 'blocked', { named: 2, held: null }]]) {
    const { propertyTreeMatch, fields } = judge(primaries, nodes);
    assert(same([propertyTreeMatch.cause, fields], [cause, want]), `${primaries} primary, ${nodes} nodes: want ${show([cause, want])}; got ${show([propertyTreeMatch.cause, fields])}`);
  }
});

test('CJ11 [graph-health-overview #1, AC3]: over each concept alone, the Overview\'s mark is the one graph check-concept gives its JSON Schema and property tree, but where a JSON Schema is missing from the store (torn), has no jsonSchema (lone) or doesn\'t compile (wrong): there the Overview says fails and check-concept unchecked; a concept with no JSON Schema gives no mark', () => {
  const { auditOf } = require('../../../src/lib/explorerJsonSchemas');
  const { WORDS } = require('../../../src/lib/explorerWords');
  const differ = [];
  const seen = new Set();
  for (const id of CONCEPTS) {
    const { mark } = auditOf([conceptOf(id)], WORDS);
    const { outcome } = guard(`concept-${id}`).propertyTree;
    if (!conceptOf(id).schemas.length) { assert(mark === null, `${id} has no JSON Schema, so no mark; got ${show(mark)}`); continue; }
    seen.add(outcome);
    if (mark !== outcome) differ.push([id, mark, outcome]);
  }
  assert(same(sorted([...seen]), ['fails', 'passes', 'unchecked']), 'guard: the seed has each outcome');
  assert(same(differ.sort(), ['lone', 'torn', 'wrong'].map((id) => [id, 'fails', 'unchecked'])), `ADR graph-health-overview/0001 Amendment 1; got ${show(differ)}`);
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
