'use strict';
/**
 * graph list-validation-nodes: a node's concepts in B11's order, and each JSON Schema node from which a validation
 * thread runs to it (story tapestry-explorer-read #5). Its own suite (ADR graph-operations-foundation/0001 Decision 12),
 * run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md (Decisions 1, 2 and 9)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md
 *
 * Stack-free, over test/helpers/wordGraph.js's seed for test/helpers/graphFake.js. The hand answers stand in
 * seed.expected.validationNodes. VN10 and VN11 call _conceptParts.js's conceptOrder over hand graphs in a child, killed
 * at 20 seconds, so a loop that never ends fails the test rather than the run.
 *
 *   VN1  it is listed for an admin as a GET read for the owner and admins, with node and pov and its refusals; /docs lists it
 *   VN2  Spot's concepts read irish setter, dog, animal, word, with their four JSON Schema nodes in that order; Rover's
 *        read dog alone, with dog's JSON Schema node
 *   VN3  the concept header of dog reads concept header, then word; tapestry protocol reads graph, tapestry, word; the
 *        record reads relationship, then word
 *   VN4  two schemas: two rows under the one concept, by name, though the second by name has the lower tapestryKey
 *   VN5  a node pointing to the header through IS_THE_JSON_SCHEMA_FOR with no JSONSchema label is no row, nor a
 *        JSONSchema node keyed {}; a concept with no JSON Schema node is a concept with no row
 *   VN6  the answer is { node, pov, isWord, concepts, validationNodes, place }: node R.NODE, a concept { tapestryKey, name }
 *        (the header's tapestryValue before its name), a row { tapestryKey, name, concept }, place as VN12 reads it
 *   VN7  refusals (a change entry's key is unknown-node), and every answer validates against the declared result
 *        (VN13 checks describe-node's seed the same way)
 *   VN8  a node no concept reaches (a set outside every thread, a tag node) answers no concept and no row
 *   VN9  it only reads; the command prints the route's body; no 64-character hex; the catalog row
 *   VN10 conceptOrder over hand graphs: one chain most specific first; two chains by the names of their heads, a shared
 *        concept placed once; a head with nothing above; ties by name
 *   VN11 conceptOrder over loops: each concept once, by name, and it returns; the seed's chicken, on a loop of hen and
 *        egg, reads egg then hen
 *
 * Story tapestry-explorer-connections #1 (ADR tapestry-explorer-connections/0001 Decision 3) adds `place` to the answer:
 * where the node sits, for the Explorer's trail with no route (rule f), as { as, concept: { tapestryKey, name } } or
 * null. VN6 counts it among the answer's keys and checks its shape; VN12 reads it over this suite's seed, and VN13 over
 * describe-node's (test/helpers/describeNodeGraph.js), whose bot holds a property tree, a primary property and wired
 * core nodes, which this seed has none of.
 *   VN12 place over the word seed: an element under the first of its concepts in B11's order (Rover, Spot, tapestry
 *        protocol, the record); a concept header under the concept it heads, not one it is an element of (dog's header);
 *        a JSON Schema node under its concept; a superset or a set under the first of the concepts reaching it (dog's
 *        second superset: dog, not animal or word; word kinds: word); null for a set no concept reaches and for a tag
 *        node; the catalog row names `place`
 *   VN13 place over describe-node's seed: bot's header; bot's superset and crew, reached by bot, agent and word, under
 *        bot; a property and the primary property, each under bot, the primary property as primaryProperty; bot's JSON
 *        Schema node; two wired, a property wired as two concepts' core nodes graph, under its wiring and the first of
 *        bot and person by name; tangled, a property of bot's and person's trees, under bot; wired only under its
 *        wiring; an element of android under android, Word Only under word; plain, with no concept, null
 *   VN14 every statement the read sends from the node's key starts from the tapestryKey index, (x:TapestryNode
 *        {tapestryKey: $key}): the property walk too, which _properties.js's conceptsOfProperty starts from
 *        (p:Property {tapestryKey: $key}) for its other callers (ADR tapestry-explorer-connections/0001 Amendment 1)
 *   VN15 placeOf over a hand read, in a child: two concepts, neither under the other, the losing one read first, so
 *        B11's tie (by name) decides rows 2, 3 and 4, conceptsOfProperty's sort by key included; a key that is empty
 *        or {} is no concept in rows 3 and 4, as in row 2 (ADR tapestry-explorer-connections/0001 Amendment 2, item 6)
 *   VN16 conceptsOfProperty starts from (p:Property {tapestryKey: $key}) unless asked to seek, and only _word.js asks:
 *        describe-node and _properties.js's conceptOfProperty, which the property writes call, keep the scan
 *        (Amendment 1, item 2)
 *
 * EXPECTED NOW (story node-reduction-verdict #2, pre-implementation): VN6 and VN7 fail, because neither the answer nor the
 * declared result has isWord, whether the node is a word (ADR node-reduction-verdict/0002 Decision 6). Every other test
 * passes.
 *
 * EXPECTED NOW (story tapestry-explorer-connections #1, pre-implementation): VN6, VN7, VN12 and VN13 fail. VN6 and VN7
 * because the answer has no key place and the declared result no property place; VN12 and VN13 because no answer has
 * place (ADR tapestry-explorer-connections/0001 Decision 3). Every other test passes. VN14 came with Amendment 1, at
 * Implementation: it failed while the property walk started from (p:Property {tapestryKey: $key}).
 *
 * EXPECTED NOW (review round 1, before its fixes): VN15 fails on rows 3 and 4's keys that are empty or {}, which
 * place names as a concept. Its ties pass, as do VN16 and VN13's check against the declared result: they pin what
 * the implementation already does (review round 1, Non-blocking 3). Every other test passes.
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/list-validation-nodes.js does not exist yet,
 * _conceptParts.js exports no conceptOrder, and the catalog's §1 has no list-validation-nodes row (ADR
 * tapestry-explorer-read/0005 Decisions 1 and 2).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedWord } = require('../../helpers/wordGraph');

const { ROOT, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-validation-nodes');

const NAME = 'list-validation-nodes';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const PARTS = path.join(ROOT, 'src/operations/catalog/graph/_conceptParts.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const NODES = path.join(ROOT, 'src/operations/catalog/graph/_nodes.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0005';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ANSWER_KEYS = ['concepts', 'isWord', 'node', 'place', 'pov', 'relationshipRecord', 'tapestry', 'validationNodes'];
const ADR_PLACE = 'ADR tapestry-explorer-connections/0001';
const AS = ['conceptHeader', 'coreNodesGraph', 'conceptGraph', 'element', 'jsonSchema', 'primaryProperty', 'properties', 'property', 'propertyTreeGraph', 'set', 'superset'];
const CONCEPT_KEYS = ['name', 'tapestryKey'];
const ROW_KEYS = ['concept', 'name', 'tapestryKey'];
const INPUTS = ['node', 'pov'];
const WORDS = ['spot', 'rover', 'dog-header', 'built-gone', 'record', 'twin', 'broken-held', 'chicken', 'plain', 'squeaky', 'orphan-set', 'tag-node'];
/** JSON with every object's keys sorted, so a comparison holds whatever order an answer writes its keys in. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 2)`);
}
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp(`${NAME}-run-`) }));

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 2); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts) && Array.isArray(d.validationNodes), `${id} answers { node, pov, concepts, validationNodes }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

/** Answer `d` for node `id` against its hand answer: the concepts in B11's order, then the rows in order. */
function compare(label, d, seed, id) {
  const want = seed.expected.validationNodes[id];
  const idOf = new Map(Object.entries(seed.keys).map(([i, k]) => [k, i]));
  const named = (list) => list.map((x) => idOf.get(x.tapestryKey) || x.tapestryKey);
  const concepts = want.concepts.map((c) => ({ tapestryKey: seed.keys[c], name: seed.names[c] }));
  assert(same(d.concepts, concepts), `${label}: the concepts in B11's order, most specific first (${ADR} Decision 1); got ${show(named(d.concepts))}, want ${show(want.concepts)}`);
  assert(same(d.validationNodes, want.rows), `${label}: one row for each JSON Schema node of those concepts, by its concept's place, then by name (${ADR} Decision 2); got ${show(d.validationNodes.map((r) => [idOf.get(r.tapestryKey) || r.tapestryKey, idOf.get(r.concept) || r.concept]))}, want ${show(want.rows.map((r) => [idOf.get(r.tapestryKey), idOf.get(r.concept)]))}`);
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedWord();
  const file = seed.file(tmp(`${NAME}-main-`));
  const before = S.readState(file);
  const k = seed.keys;
  const unknown = crypto.randomUUID();
  const a = runOver(file, [
    ...WORDS.map((id) => get(id, { node: k[id], pov: 'everyone' })),
    get('rover-owner', { node: k.rover }),
    get('spot-owner', { node: k.spot }),
    get('missing', { pov: 'everyone' }),
    get('unknown', { node: unknown }),
    get('entry', { node: k['change-entry'] }),
    get('malformed', { node: 'nope' }),
    get('unknown-input', { node: k.rover, concept: k.dog }),
    get('pov-house', { node: k.rover, pov: 'house' }),
    get('pov-admin', { node: k.rover, pov: ADMIN }),
    get('visitor', { node: k.rover }, 'visitor'),
    get('stranger', { node: k.rover }, 'stranger'),
    get('admin', { node: k.spot, pov: 'everyone' }, 'admin'),
    get('route-cli', { node: k.rover, pov: 'everyone' }),
    get('route-cli-refusal', { node: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', NAME, '--node', k.rover, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--node', unknown] },
  ], { spy: true });
  MAIN = { a, seed, k, file, before, after: S.readState(file) };
  return MAIN;
}

/**
 * A hand graph in placementGraph's shape: `concepts` maps a name to its supersets' ids, `links` lists [holder, held]
 * pairs of ids. → { graph, key(name), name(key) }.
 */
function handGraph(concepts, links) {
  const keys = Object.fromEntries(Object.keys(concepts).map((n) => [n, crypto.randomUUID()]));
  const none = { tapestryKey: null, name: null };
  return {
    graph: {
      headers: Object.entries(concepts).map(([name, supersets]) => ({ tapestryKey: keys[name], name, supersets })),
      links: links.map(([from, to]) => ({ from, to, holder: none, held: none })),
      wordKey: null,
    },
    key: (n) => keys[n],
    name: (k) => Object.keys(keys).find((n) => keys[n] === k) || k,
  };
}
/** Run conceptOrder over each case in a child killed at 20 seconds. → { missing } or { results: [names or { threw }] }. */
function conceptOrderOver(cases) {
  const input = cases.map(({ g, names }) => ({ graph: g.graph, keys: names.map(g.key) }));
  const child = spawnSync(process.execPath, ['-e', `
    const P = require(${JSON.stringify(PARTS)});
    const out = { missing: typeof P.conceptOrder !== 'function', results: [] };
    if (!out.missing) for (const c of ${JSON.stringify(input)}) {
      try { out.results.push(P.conceptOrder(c.keys, c.graph)); } catch (e) { out.results.push({ threw: String(e && e.message || e) }); }
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-order-`)), timeout: 20000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `conceptOrder returned inside 20 seconds (${ADR} Decision 1: "a loop ends it")${child.signal ? `; the child was killed (${child.signal})` : ''}: ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.missing, `_conceptParts.js exports conceptOrder(keys, graph), pure, over placementGraph's shape (${ADR} Decision 1, B11's order); it has none`);
  return out.results.map((r, i) => (Array.isArray(r) ? r.map(cases[i].g.name) : r));
}

test('VN1: it is listed for an admin as a GET read for the owner and admins, with inputs node and pov alone (no paging) and its refusals; /docs lists it; node is a required tapestryKey and pov is reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 2); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are node and pov, and no paging (test plan, "Each read"); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'unknown-node:404', 'unknown-pov:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const { KEY_PATTERN } = require(${JSON.stringify(NODES)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, pov: R.POV_INPUT, KEY_PATTERN, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its two query parameters; got ${show(x.docs)}`);
  assert(x.inputs.pov && same(x.inputs.pov.schema, x.pov.schema), `its pov input is reads.js's POV_INPUT; got ${show(x.inputs.pov)}`);
  assert(x.inputs.node && x.inputs.node.required === true && x.inputs.node.schema && x.inputs.node.schema.pattern === x.KEY_PATTERN, `node is required, a tapestryKey (KEY_PATTERN); got ${show(x.inputs.node)}`);
});

test('VN2: Spot\'s concepts read irish setter, dog, animal, word, most specific first, with the four JSON Schema nodes in that order; Rover, in dog\'s superset alone, reads dog and its JSON Schema node', () => {
  const { a, seed } = main();
  compare('Spot', ok(a, 'spot'), seed, 'spot');
  compare('Rover', ok(a, 'rover'), seed, 'rover');
});

test('VN3: the concept header of dog reads concept header, then word; tapestry protocol reads graph, tapestry, word; the record reads relationship, then word', () => {
  const { a, seed } = main();
  compare('the concept header of dog', ok(a, 'dog-header'), seed, 'dog-header');
  compare('tapestry protocol', ok(a, 'built-gone'), seed, 'built-gone');
  compare('the record', ok(a, 'record'), seed, 'record');
});

test('VN4: twin\'s concept pair has two JSON Schema nodes: two rows under pair, A then B by name, though B has the lower tapestryKey (Decision 9, case 1)', () => {
  const { a, seed } = main();
  const d = ok(a, 'twin');
  compare('twin', d, seed, 'twin');
  assert(d.validationNodes.length === 2 && d.validationNodes.every((r) => r.concept === seed.keys.pair), `every JSON Schema node is a row, each under its concept (${ADR} Decision 2, "Every JSON Schema node is a row"); got ${show(d.validationNodes)}`);
});

test('VN5: plain reads box, then crate: box\'s one row is its JSON Schema node; the node pointing to box through IS_THE_JSON_SCHEMA_FOR with no JSONSchema label is no row, nor the JSONSchema node keyed {}; crate, with no JSON Schema node, is a concept with no row', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'plain');
  assert(!d.validationNodes.some((r) => r.tapestryKey === k['box-notes']), `a node with no JSONSchema label is no row (test plan, "each keyed node labelled JSONSchema"); got ${show(d.validationNodes)}`);
  assert(!d.validationNodes.some((r) => r.tapestryKey === '{}' || r.tapestryKey === null), `a JSONSchema node keyed {} is no row ("each keyed node"); got ${show(d.validationNodes)}`);
  assert(d.concepts.some((c) => c.tapestryKey === k.crate) && !d.validationNodes.some((r) => r.concept === k.crate), `crate is one of plain's concepts, with no row; got ${show(d)}`);
  compare('plain', d, seed, 'plain');
});

test('VN6: the answer is { node, pov, isWord, concepts, validationNodes, place }: node is R.NODE of the node asked, pov reads.js\'s, a concept { tapestryKey, name } with the header\'s tapestryValue before its name, a row { tapestryKey, name, concept }', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'rover');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}, in that key set (test plan, "graph list-validation-nodes"); got ${show(Object.keys(d))}`);
  assert(d.node && same(Object.keys(d.node).sort(), NODE_KEYS), `node is R.NODE, { address, author, name, own, tapestryKey }; got ${show(d.node)}`);
  assert(same(d.node, { tapestryKey: k.rover, name: 'Rover', address: seed.addresses.rover, author: TA, own: true }), `node is Rover's facts; got ${show(d.node)}`);
  assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']) && d.pov.name === 'everyone', `pov is { name, observer, cutoff, scored }; got ${show(d.pov)}`);
  assert(ok(a, 'rover-owner').pov.name === 'owner', `pov reads owner by default; got ${show(ok(a, 'rover-owner').pov)}`);
  const all = WORDS.map((id) => ok(a, id));
  const badConcepts = all.flatMap((x) => x.concepts).filter((c) => !same(Object.keys(c).sort(), CONCEPT_KEYS));
  assert(!badConcepts.length, `each concept is ${show(CONCEPT_KEYS)} and no other key; got ${show(badConcepts.slice(0, 2))}`);
  const badRows = all.flatMap((x) => x.validationNodes).filter((r) => !same(Object.keys(r).sort(), ROW_KEYS));
  assert(!badRows.length, `each row is ${show(ROW_KEYS)} and no other key; got ${show(badRows.slice(0, 2))}`);
  const strays = all.filter((x) => x.validationNodes.some((r) => !x.concepts.some((c) => c.tapestryKey === r.concept)));
  assert(!strays.length, `each row's concept is one of the answer's concepts; got ${show(strays.slice(0, 1))}`);
  const badPlaces = all.map((x) => x.place).filter((pl) => pl !== null && !(pl && same(Object.keys(pl).sort(), ['as', 'concept']) && AS.includes(pl.as) && pl.concept && same(Object.keys(pl.concept).sort(), CONCEPT_KEYS)));
  assert(!badPlaces.length, `place is null or { as, concept: { tapestryKey, name } }, as one of ${show(AS)} (${ADR_PLACE} Decision 3); got ${show(badPlaces.slice(0, 2))}`);
  const crate = ok(a, 'plain').concepts.find((c) => c.tapestryKey === k.crate);
  assert(crate && crate.name === 'crate', `a concept's name is its header's tapestryValue, else its name (test plan): crate's header holds tapestryValue "crate" and name "crate (its old name)"; got ${show(crate)}`);
  assert(ok(a, 'record').relationshipRecord === true && ok(a, 'rover').relationshipRecord === false && ok(a, 'spot').relationshipRecord === false && ok(a, 'dog-header').relationshipRecord === false,
    'VN6: relationshipRecord is true for record and false for non-record words');
});

let DECLARED = null;
/** The declared result's schema, read in a child as the route reads it, compiled with Ajv. → { schema, valid } */
function declared() {
  if (DECLARED) return DECLARED;
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  DECLARED = { schema, valid: schema ? new Ajv({ allErrors: true, strict: false }).compile(schema) : () => false };
  return DECLARED;
}

test('VN7: refusals: no node is missing-input; a key no node has, or a change entry\'s, is unknown-node; a malformed key, an unknown input and a malformed pov are refused; a pov it can\'t read is unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; every answer validates against the declared result', () => {
  const { a } = main();
  refused(a, 'missing', 400, 'missing-input', 'node');
  refused(a, 'unknown', 404, 'unknown-node', 'node');
  refused(a, 'entry', 404, 'unknown-node', 'node');
  refused(a, 'malformed', 400, 'invalid-input', 'node');
  refused(a, 'unknown-input', 400, 'unknown-input', 'concept');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin'), ok(a, 'spot')), 'an admin reads what the owner reads');
  const { schema, valid } = declared();
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  for (const id of [...WORDS, 'rover-owner', 'spot-owner']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('VN8: a node no concept reaches answers no concept and no row: orphan set, a set outside every class thread, and the tag node on it, each with its own facts as node (Decision 9, case 4)', () => {
  const { a, seed, k } = main();
  for (const id of ['orphan-set', 'tag-node']) {
    const d = ok(a, id);
    assert(same(d.concepts, []) && same(d.validationNodes, []), `${id}: concepts [] and validationNodes [] (${ADR} Decision 2, "A node no concept reaches"); got ${show(d)}`);
    assert(d.node && d.node.tapestryKey === k[id], `${id}: node names the node asked; got ${show(d.node)}`);
    compare(id, d, seed, id);
  }
});

test('VN9: it only reads: every statement a read, the graph as it was, nothing signed or published; the command graph list-validation-nodes prints the route\'s body, and its refusal exits 1; list-validation-nodes.js holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0005, and "At a glance" counts it among the graph reads', () => {
  const { a, before, after } = main();
  ok(a, 'rover');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`node`', '`pov?`', '`concepts`', '`validationNodes`', '`pov`', 'tapestry-explorer-read/0005', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 2; Constraints: "A new operation moves docs/GRAPH_OPERATIONS_CATALOG.md"); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('VN10: conceptOrder(keys, graph) over hand graphs: one chain most specific first, through a set; two chains by the names of their heads, a shared concept placed once; a head with nothing above; above-counts tied, by name', () => {
  // poodle's superset sits in "dogs by breed", a set of dog; dog's superset sits under animal's; parrot's under bird's
  // under animal's; labradoodle's under dog's and under hybrid's; rock's under nothing.
  const g = handGraph(
    { animal: ['sAnimal'], dog: ['sDog'], poodle: ['sPoodle'], bird: ['sBird'], parrot: ['sParrot'], rock: ['sRock'], hybrid: ['sHybrid'], labradoodle: ['sLab'] },
    [['sAnimal', 'sDog'], ['sDog', 'xBreeds'], ['xBreeds', 'sPoodle'], ['sAnimal', 'sBird'], ['sBird', 'sParrot'], ['sDog', 'sLab'], ['sHybrid', 'sLab']],
  );
  const cases = [
    ['one chain, given in no order', ['animal', 'poodle', 'dog'], ['poodle', 'dog', 'animal']],
    ['two chains, heads by name, animal once', ['poodle', 'animal', 'parrot', 'dog', 'bird'], ['parrot', 'bird', 'animal', 'poodle', 'dog']],
    ['a head with nothing above', ['rock', 'dog', 'poodle'], ['poodle', 'dog', 'rock']],
    ['animal and hybrid tie at none above: by name', ['hybrid', 'labradoodle', 'animal', 'dog'], ['labradoodle', 'dog', 'animal', 'hybrid']],
    ['one concept', ['dog'], ['dog']],
    ['none', [], []],
  ];
  const got = conceptOrderOver(cases.map(([, names]) => ({ g, names })));
  const wrong = cases.map(([label, , want], i) => (same(got[i], want) ? null : `${label}: got ${show(got[i])}, want ${show(want)}`)).filter(Boolean);
  assert(!wrong.length, `B11's order (${ADR} Decision 1): chain heads by name, each chain the head then each concept of the node above it, the one with the most of the node's concepts above it first, then by name, a concept placed once: ${wrong.join('; ')}`);
});

test('VN11: conceptOrder over loops returns, each concept once, by name: hen and egg each under the other read egg, hen; chick under that loop heads it; a set holding itself places its concept once; the seed\'s chicken reads egg then hen through the read', () => {
  const g = handGraph(
    { hen: ['sHen'], egg: ['sEgg'], chick: ['sChick'], cat: ['sCat'] },
    [['sHen', 'sEgg'], ['sEgg', 'sHen'], ['sHen', 'sChick'], ['sCat', 'xSelf'], ['xSelf', 'xSelf'], ['xSelf', 'sCat']],
  );
  const cases = [
    ['hen and egg, each under the other', ['hen', 'egg'], ['egg', 'hen']],
    ['chick under the loop', ['hen', 'chick', 'egg'], ['chick', 'egg', 'hen']],
    ['cat, whose superset is under a set that holds itself and cat\'s superset', ['cat'], ['cat']],
  ];
  const got = conceptOrderOver(cases.map(([, names]) => ({ g, names })));
  const wrong = cases.map(([label, , want], i) => (same(got[i], want) ? null : `${label}: got ${show(got[i])}, want ${show(want)}`)).filter(Boolean);
  assert(!wrong.length, `a loop ends the walk up, and a concept no chain places comes last, the same way (${ADR} Decision 1): ${wrong.join('; ')}`);
  const { a, seed } = main();
  compare('chicken, on the loop of hen and egg', ok(a, 'chicken'), seed, 'chicken');
});

// ── place (story tapestry-explorer-connections #1) ──

/** One answer's place as [as, concept key, concept name], or null; refuses an answer with no key place at all. */
function placeOf(a, id) {
  const d = ok(a, id);
  assert(Object.prototype.hasOwnProperty.call(d, 'place'), `${id}: the answer has place, where the node sits, or null (${ADR_PLACE} Decision 3); got the keys ${show(Object.keys(d))}`);
  return d.place === null ? null : [d.place.as, d.place.concept && d.place.concept.tapestryKey, d.place.concept && d.place.concept.name];
}
function expectPlace(a, id, want, why) {
  const got = placeOf(a, id);
  assert(same(got, want), `${id}: place ${show(want)}, ${why} (${ADR_PLACE} Decision 3); got ${show(got)}`);
}

let PLACE = null;
function placeRun() {
  if (PLACE) return PLACE;
  const seed = seedWord();
  const file = seed.file(tmp(`${NAME}-place-`));
  const k = seed.keys;
  const ids = ['rover', 'spot', 'built-gone', 'record', 'dog-header', 'dog-schema', 'dog-superset-breeds', 'word-kinds', 'orphan-set', 'tag-node'];
  const a = runOver(file, ids.map((id) => get(id, { node: k[id], pov: 'everyone' })));
  PLACE = { a, seed, k };
  return PLACE;
}

test('VN12: place over the word seed: an element under its first concept in B11\'s order; a header under the concept it heads; a JSON Schema node under its concept; a superset or set under the first concept reaching it; null for a set no concept reaches and a tag node; the catalog row names place', () => {
  needDecl();
  const { a, seed, k } = placeRun();
  const c = (id) => [k[id], seed.names[id]];
  expectPlace(a, 'rover', ['element', ...c('dog')], 'an element of dog alone');
  expectPlace(a, 'spot', ['element', ...c('irish-setter')], 'an element of irish setter, dog, animal and word: the first in B11\'s order');
  expectPlace(a, 'built-gone', ['element', ...c('graph')], 'an element of graph, tapestry and word: graph');
  expectPlace(a, 'record', ['element', ...c('relationship')], 'an element of relationship and word: relationship');
  expectPlace(a, 'dog-header', ['conceptHeader', ...c('dog')], 'dog\'s header heads dog, though it is an element of concept header and word: row 1 comes before row 5');
  expectPlace(a, 'dog-schema', ['jsonSchema', ...c('dog')], 'the JSON Schema node of dog, through IS_THE_JSON_SCHEMA_FOR');
  expectPlace(a, 'dog-superset-breeds', ['superset', ...c('dog')], 'dog\'s second superset sits in a set of animal, so dog, animal and word reach it: dog, the most specific');
  expectPlace(a, 'word-kinds', ['set', ...c('word')], 'a set of word\'s superset, which only word reaches');
  expectPlace(a, 'orphan-set', null, 'a set no concept reaches: no row holds, so no place');
  expectPlace(a, 'tag-node', null, 'a tag node sits in no concept');
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`place`', 'tapestry-explorer-connections/0001']) assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR_PLACE} Decision 3, "The catalog row"); got ${show(row.slice(0, 300))}`);
});

let NODES_SEED = null;
async function describeRun() {
  if (NODES_SEED) return NODES_SEED;
  NODES_SEED = (async () => {
    const NG = require('../../helpers/describeNodeGraph');
    const ctx = await NG.prepareNodes(`${NAME}-place`);
    const dir = tmp(`${NAME}-describe-`);
    fs.cpSync(path.dirname(ctx.file), dir, { recursive: true });
    const file = path.join(dir, path.basename(ctx.file));
    const { c, el, set, sup, nodes, schema, f } = ctx;
    const named = {
      bot: c.bot, superset: sup.bot, crew: set.crew, project: f.bot.project, primary: nodes.botPrimary, schema: schema.bot,
      'two-wired': nodes.twoWired, tangled: nodes.tangled, odd: el.oddOne, r2: el.r2, 'word-only': nodes.wordOnly, plain: nodes.plain,
    };
    const S2 = S.readState(file);
    const wired = S2.nodes.find((n) => n.props.uuid && /:wired-only$/.test(n.props.uuid));
    if (wired) named['wired-only'] = wired.props.tapestryKey;
    const a = runOver(file, Object.entries(named).map(([id, key]) => get(id, { node: key, pov: 'everyone' })));
    const reads = S.readState(file).log.slice(S2.log.length).filter((e) => e.call === 'read').map((e) => e.query);
    return { a, ctx, named, reads };
  })();
  return NODES_SEED;
}

test('VN13: place over describe-node\'s seed: bot\'s header, superset, crew, a property, the primary property and the JSON Schema node, each under bot; a wiring before a property; ties of concepts by name; elements under their first concept; plain null', async () => {
  needDecl();
  const { a, ctx, named } = await describeRun();
  const bot = [ctx.c.bot, 'bot'];
  expectPlace(a, 'bot', ['conceptHeader', ...bot], 'bot\'s header heads bot');
  expectPlace(a, 'superset', ['superset', ...bot], 'bot\'s superset, reached by bot, agent and word: bot, the most specific');
  expectPlace(a, 'crew', ['set', ...bot], 'crew, a set under bot\'s superset, reached by bot, agent and word');
  expectPlace(a, 'project', ['property', ...bot], 'project, a property in bot\'s tree');
  expectPlace(a, 'primary', ['primaryProperty', ...bot], 'bot\'s primary property is wired to its header, which row 2 reads before row 4\'s property');
  expectPlace(a, 'schema', ['jsonSchema', ...bot], 'bot\'s JSON Schema node');
  expectPlace(a, 'two-wired', ['coreNodesGraph', ...bot], 'a property in bot\'s tree, wired to bot\'s header and person\'s as their core nodes graph: the wiring first, and of bot and person, neither under the other, bot by name');
  expectPlace(a, 'tangled', ['property', ...bot], 'a property in bot\'s tree and person\'s: bot by name');
  assert(named['wired-only'], 'test bug: describe-node\'s seed holds wired only');
  expectPlace(a, 'wired-only', ['conceptGraph', ...bot], 'wired to bot\'s header and person\'s as their concept graph, and nothing else');
  expectPlace(a, 'odd', ['element', ...bot], 'oddOne, an element of bot, agent and word: bot');
  expectPlace(a, 'r2', ['element', ctx.c.android, 'android'], 'r2, an element of android, which sits under bot: android, the most specific');
  expectPlace(a, 'word-only', ['element', ctx.c.word, 'word'], 'an element of word alone');
  expectPlace(a, 'plain', null, 'a node with no concept');
  const { valid } = declared();
  for (const id of Object.keys(named)) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result, place included (VN7's check, over describe-node's seed; review round 1); got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('VN14: every statement the read sends from the node\'s key starts from the tapestryKey index, (x:TapestryNode {tapestryKey: $key}), the property walk of project and tangled included (Decision 8; Amendment 1)', async () => {
  needDecl();
  const { a, reads } = await describeRun();
  ok(a, 'project');
  ok(a, 'tangled');
  const keyed = reads.filter((q) => q.includes('{tapestryKey: $key}'));
  const walk = keyed.filter((q) => /IS_A_PROPERTY_OF\*/.test(q));
  assert(walk.length > 0, `test bug: the read of project or tangled sends the property walk (IS_A_PROPERTY_OF*); the keyed statements: ${show(keyed.slice(0, 6))}`);
  const off = keyed.filter((q) => !/^MATCH \(\w+:TapestryNode \{tapestryKey: \$key\}\)/.test(q));
  assert(off.length === 0, `each statement from the node's key starts MATCH (x:TapestryNode {tapestryKey: $key}), the one label with a tapestryKey index (${ADR_PLACE} Decision 8, Amendment 1); these do not: ${show(off.slice(0, 4))}`);
});

const WORD = path.join(ROOT, 'src/operations/catalog/graph/_word.js');
const PROPS = path.join(ROOT, 'src/operations/catalog/graph/_properties.js');
/** Run placeOf over each case in a child, its read a hand one: the wiring, the reaching walk and the property walk answer the case's keys in the order given. → [{ place, sent } or { threw, sent }] */
function placeOver(cases) {
  const child = spawnSync(process.execPath, ['-e', `
    const W = require(${JSON.stringify(WORD)});
    (async () => {
      const out = [];
      for (const c of ${JSON.stringify(cases)}) {
        const sent = [];
        const read = async (q) => {
          if (q.includes('AS type')) {
            sent.push('wired');
            const type = q.slice(q.indexOf('[r:') + 3, q.indexOf(']->')).split('|')[0];
            return (c.wired || []).map((k) => ({ type, concept: k }));
          }
          if (q.includes('(s:Superset)')) { sent.push('reaching'); return (c.reaching || []).map((k) => ({ concept: k, uuid: null, name: null })); }
          if (q.includes('AS concept') && q.includes('Property')) { sent.push('property'); return (c.property || []).map((k) => ({ concept: k })); }
          sent.push('other');
          return [];
        };
        try {
          const place = await W.placeOf(read, c.key, { node: { labels: c.labels, header: false, name: 'n' }, concepts: [], graph: async () => c.graph });
          out.push({ place, sent });
        } catch (e) { out.push({ threw: String((e && e.message) || e), sent }); }
      }
      process.stdout.write('RESULT:' + JSON.stringify(out));
    })();
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-place-unit-`)), timeout: 20000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `placeOf answered inside 20 seconds in a child: ${(child.stderr || '').slice(-600)}`);
  return JSON.parse(line);
}

test('VN15: placeOf over a hand read: B11\'s tie (by name) decides rows 2, 3 and 4 though the losing concept is read first, and conceptsOfProperty sorts it first by key; a key that is empty or {} is no concept in rows 3 and 4, as in row 2 (Amendment 2, item 6)', () => {
  needDecl();
  // alpha and beta: two concepts, neither under the other, so B11's tie puts alpha first by name. beta's key sorts
  // before alpha's, so a first key, by code or as read, is beta's.
  const A = 'f0000000-0000-4000-8000-00000000000a';
  const B = '10000000-0000-4000-8000-00000000000b';
  const graph = { headers: [{ tapestryKey: A, name: 'alpha', supersets: [] }, { tapestryKey: B, name: 'beta', supersets: [] }], links: [], wordKey: null };
  const key = '20000000-0000-4000-8000-000000000001';
  const alpha = { tapestryKey: A, name: 'alpha' };
  const cases = [
    ['row 2, wired to beta then alpha', { labels: [], wired: [B, A] }, (p) => p && same(p.concept, alpha) && typeof p.as === 'string'],
    ['row 3, a set reached by beta then alpha', { labels: ['Set'], reaching: [B, A] }, (p) => same(p, { as: 'set', concept: alpha })],
    ['row 3, a superset reached by beta then alpha', { labels: ['Superset'], reaching: [B, A] }, (p) => same(p, { as: 'superset', concept: alpha })],
    ['row 4, a property in beta\'s tree and alpha\'s', { labels: ['Property'], property: [A, B] }, (p) => same(p, { as: 'property', concept: alpha })],
    ['row 3, a set reached only by a header keyed {}', { labels: ['Set'], reaching: ['{}'] }, (p) => p === null],
    ['row 3, a set reached only by a header with an empty key', { labels: ['Set'], reaching: [''] }, (p) => p === null],
    ['row 4, a property only in the tree of a header keyed {}', { labels: ['Property'], property: ['{}'] }, (p) => p === null],
    ['row 4, a property only in the tree of a header with an empty key', { labels: ['Property'], property: [''] }, (p) => p === null],
  ];
  const got = placeOver(cases.map(([, c]) => ({ ...c, key, graph })));
  const wrong = cases.map(([label, , want], i) => {
    const r = got[i];
    if (r.threw) return `${label}: threw ${r.threw}`;
    return want(r.place) ? null : `${label}: got ${show(r.place)} (reads ${r.sent.join(', ')})`;
  }).filter(Boolean);
  assert(!wrong.length, `place takes the first concept in B11's order, and a header with no key or the key {} is no concept here (${ADR_PLACE} Decision 3; Amendment 2, item 6; _word.js's W1 notes): ${wrong.join('; ')}`);
});

test('VN16: conceptsOfProperty starts from (p:Property {tapestryKey: $key}) unless asked to seek, and only _word.js asks: describe-node and conceptOfProperty, which the property writes call, keep the scan (Amendment 1, item 2)', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const P = require(${JSON.stringify(PROPS)});
    (async () => {
      const sent = [];
      const read = async (q) => { sent.push(q); return []; };
      await P.conceptsOfProperty(read, 'k');
      await P.conceptsOfProperty(read, 'k', { seek: true });
      process.stdout.write('RESULT:' + JSON.stringify(sent));
    })();
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-props-`)), timeout: 20000 });
  const sent = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(Array.isArray(sent) && sent.length === 2, `test bug: conceptsOfProperty sends one statement a call; got ${show(sent)} ${(child.stderr || '').slice(-400)}`);
  assert(sent[0].startsWith('MATCH (p:Property {tapestryKey: $key})'), `with no option the walk starts from (p:Property {tapestryKey: $key}), as before (${ADR_PLACE} Amendment 1, item 2); got ${show(sent[0].slice(0, 80))}`);
  assert(sent[1].startsWith('MATCH (p:TapestryNode {tapestryKey: $key}) WHERE p:Property'), `with seek it starts from the tapestryKey index (Amendment 1, item 1); got ${show(sent[1].slice(0, 80))}`);
  const calls = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.js')) {
        for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
          if (/conceptsOfProperty\(read\b/.test(line) && !/function conceptsOfProperty/.test(line)) calls.push({ file: path.relative(ROOT, f), seek: /\bseek\b/.test(line) });
        }
      }
    }
  }(path.join(ROOT, 'src/operations')));
  const seeking = calls.filter((c) => c.seek).map((c) => c.file);
  const scanning = calls.filter((c) => !c.seek).map((c) => c.file);
  assert(same(seeking, ['src/operations/catalog/graph/_word.js']), `only placeOf asks to seek (Amendment 1, item 2); the calls with seek: ${show(seeking)}`);
  assert(['src/operations/catalog/graph/describe-node.js', 'src/operations/catalog/graph/_properties.js'].every((f) => scanning.includes(f)), `describe-node and conceptOfProperty keep the scan; the calls without seek: ${show(scanning)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
