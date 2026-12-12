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
 *   VN6  the answer is { node, pov, concepts, validationNodes }: node R.NODE, a concept { tapestryKey, name } (the
 *        header's tapestryValue before its name), a row { tapestryKey, name, concept }
 *   VN7  refusals (a change entry's key is unknown-node), and every answer validates against the declared result
 *   VN8  a node no concept reaches (a set outside every thread, a tag node) answers no concept and no row
 *   VN9  it only reads; the command prints the route's body; no 64-character hex; the catalog row
 *   VN10 conceptOrder over hand graphs: one chain most specific first; two chains by the names of their heads, a shared
 *        concept placed once; a head with nothing above; ties by name
 *   VN11 conceptOrder over loops: each concept once, by name, and it returns; the seed's chicken, on a loop of hen and
 *        egg, reads egg then hen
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
const ANSWER_KEYS = ['concepts', 'node', 'pov', 'validationNodes'];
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

test('VN6: the answer is { node, pov, concepts, validationNodes }: node is R.NODE of the node asked, pov reads.js\'s, a concept { tapestryKey, name } with the header\'s tapestryValue before its name, a row { tapestryKey, name, concept }', () => {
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
  const crate = ok(a, 'plain').concepts.find((c) => c.tapestryKey === k.crate);
  assert(crate && crate.name === 'crate', `a concept's name is its header's tapestryValue, else its name (test plan): crate's header holds tapestryValue "crate" and name "crate (its old name)"; got ${show(crate)}`);
});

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
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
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

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
