'use strict';
/**
 * graph list-node-concepts: the concepts a node belongs to, each with its key and the sets of its class thread that hold
 * the node directly, and the node's word types from its Tapestry JSON (story tapestry-explorer-read #5). Its own suite
 * (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md (Decisions 1, 2, 4 and 9)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md
 *
 * Stack-free, over test/helpers/wordGraph.js's seed for test/helpers/graphFake.js, with its store entries put into the
 * run's own Tapestry LMDB first. The hand answers stand in seed.expected.nodeConcepts; each concept's sets were checked
 * against graph list-elements (sets: true) over the same seed.
 *
 *   NC1 it is listed for an admin as a GET read for the owner and admins, with node and pov and its refusals; /docs lists it
 *   NC2 Rover: dog, key "dog", sets [dog's superset]; word types word, dog, goldenRetriever
 *   NC3 the dog header: concept header and word, by name, each with its key; word types word, conceptHeader
 *   NC4 word types: null with no Tapestry JSON, null when it is unreadable, null when it holds none, a string as a list
 *       of one, a list as stored
 *   NC5 sets: the superset first, then the sets by name, a set keyed {} or with none reading a null key; list-elements
 *       with sets gives the same list for that concept; _walk.js exports setsByElement and list-elements.js takes it
 *       from there
 *   NC6 the answer's shape: { node, pov, concepts, wordTypes }, a concept { tapestryKey, name, key, sets }, a set
 *       { tapestryKey, name }
 *   NC7 refusals, and every answer validates against the declared result
 *   NC8 a node no concept reaches: no concepts
 *   NC9 it only reads, the store included; the command prints the route's body; no 64-character hex; the catalog row
 *   NC10 a store entry the store can't decode (wordGraph.js's spoil): Rover's concepts and sets as before, wordTypes
 *       null; Spot beside it as before (review round 1, Non-blocking 3)
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/list-node-concepts.js does not exist yet, _walk.js
 * exports no setsByElement, and the catalog's §1 has no list-node-concepts row (ADR tapestry-explorer-read/0005
 * Decisions 1 and 4). NC5's guard (list-elements' own sets for Squeaky) passes today; the test fails after it.
 *
 * EXPECTED NOW (review round 1, on the built read): NC10 fails. tapestryJsonOf calls the store's get, which throws for
 * an entry it can't decode, so the whole read fails and the card shows X43 (Non-blocking 3). Its guards pass. Every
 * other test passes.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedWord } = require('../../helpers/wordGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-node-concepts');

const NAME = 'list-node-concepts';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const WALK = path.join(ROOT, 'src/operations/catalog/graph/_walk.js');
const LIST_ELEMENTS = path.join(ROOT, 'src/operations/catalog/graph/list-elements.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const NODES = path.join(ROOT, 'src/operations/catalog/graph/_nodes.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0005';
const ANSWER_KEYS = ['concepts', 'node', 'pov', 'wordTypes'];
// counts: ADR node-reduction-verdict/0002 Amendment 1, point 8 (atoms-are-no-words.test.js AW17).
const CONCEPT_KEYS = ['counts', 'key', 'name', 'sets', 'tapestryKey'];
const INPUTS = ['node', 'pov'];
const WORDS = ['rover', 'dog-header', 'spot', 'squeaky', 'chicken', 'never-built', 'garbled', 'plain', 'orphan-set', 'tag-node'];
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 4)`);
}
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 4); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts), `${id} answers { node, pov, concepts, wordTypes }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const key of store.listKeys(10000)) out[key] = store.get(key);
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedWord();
  const dir = tmp(`${NAME}-run-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const k = seed.keys;
  const unknown = crypto.randomUUID();
  const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: [
    ...WORDS.map((id) => get(id, { node: k[id], pov: 'everyone' })),
    get('rover-owner', { node: k.rover }),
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
    get('route-cli', { node: k.squeaky, pov: 'everyone' }),
    get('route-cli-refusal', { node: unknown }),
    { id: 'toy-elements', method: 'GET', url: q('/api/tapestry/graph/list-elements', { concept: k.toy, sets: 'true', pov: 'everyone' }), caller: 'owner' },
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], cli: [
    { id: 'cli', argv: ['graph', NAME, '--node', k.squeaky, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--node', unknown] },
  ] }] }, { dir }));
  MAIN = { a, seed, k, dir, file, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/**
 * NC10's run (review round 1, Non-blocking 3): the store holds for Rover bytes it can't decode (wordGraph.js's spoil),
 * and every other entry as the seed puts it. gets is the store's own get of Rover's and Spot's keys, a guard.
 */
let SPOILED = null;
function spoiled() {
  if (SPOILED) return SPOILED;
  const seed = seedWord();
  const k = seed.keys;
  const dir = tmp(`${NAME}-spoiled-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  seed.spoil(dir, ['rover']);
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const key of ${JSON.stringify([k.rover, k.spot])}) {
      try { const e = store.get(key); out[key] = { data: e && typeof e === 'object' ? e.data : e }; } catch (err) { out[key] = { threw: String(err && err.message) }; }
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const gets = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(gets, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
    get('rover', { node: k.rover, pov: 'everyone' }),
    get('spot', { node: k.spot, pov: 'everyone' }),
  ] }] }, { dir }));
  SPOILED = { a, seed, k, gets };
  return SPOILED;
}

/** Node `id`'s answer against its hand answer: node, the concepts in order with their sets, and wordTypes. */
function compare(d, seed, id, want = seed.expected.nodeConceptsAnswer(id)) {
  const idOf = new Map(Object.entries(seed.keys).map(([i, key]) => [key, i]));
  const brief = (cs) => cs.map((c) => `${idOf.get(c.tapestryKey) || c.tapestryKey}[${(c.sets || []).map((s) => idOf.get(s.tapestryKey) || `${s.tapestryKey}:${s.name}`).join(', ')}]`);
  assert(d.node === seed.keys[id], `${id}: node is the key asked (test plan, "graph list-node-concepts"); got ${show(d.node)}`);
  assert(same(d.concepts, want.concepts), `${id}: its concepts by name, each { tapestryKey, name, key, counts, sets }, the sets that hold it directly, the superset first, then by name (${ADR} Decision 4); got ${show(brief(d.concepts))} ${canon(d.concepts).slice(0, 600)}, want ${show(brief(want.concepts))}`);
  assert(same(d.wordTypes, want.wordTypes), `${id}: wordTypes is ${show(want.wordTypes)} (${ADR} Decision 4: a list as stored, a string as a list of one, else null); got ${show(d.wordTypes)}`);
}

test('NC1: it is listed for an admin as a GET read for the owner and admins, with inputs node and pov alone and its refusals; /docs lists it; node is a required tapestryKey and pov is reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 4); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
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

test('NC2: Rover belongs to dog alone, key "dog", in dog\'s superset; its word types are word, dog and goldenRetriever', () => {
  const { a, seed } = main();
  compare(ok(a, 'rover'), seed, 'rover');
});

test('NC3: the concept header of dog belongs to concept header and word, by name, each with its key, each through concept header\'s superset; its word types are word and conceptHeader', () => {
  const { a, seed } = main();
  compare(ok(a, 'dog-header'), seed, 'dog-header');
  assert(same(ok(a, 'dog-header').concepts.map((c) => c.key), ['conceptHeader', 'word']), `each concept's key is its header's oKey (_concepts.js's headersByKey); got ${show(ok(a, 'dog-header').concepts.map((c) => c.key))}`);
});

test('NC4: word types: null with no Tapestry JSON (never built), null when the store\'s entry is unreadable (Garbled), null when the Tapestry JSON holds none (Spot); the string "hen" as ["hen"] (chicken); a list as stored, a number kept (Squeaky)', () => {
  const { a, seed } = main();
  for (const id of ['never-built', 'garbled', 'spot', 'chicken', 'squeaky']) compare(ok(a, id), seed, id);
});

test('NC5: Squeaky, in toy\'s superset and four of its sets: one concept, the superset first, then balls, chew toys, loose toys and spare toys by name, the last two (keyed {} and with no key) with a null key; list-elements with sets gives the same list; _walk.js exports setsByElement and list-elements.js takes it from there', () => {
  const { a, seed, k } = main();
  const el = a.req('toy-elements');
  const row = el.status === 200 && el.body.data.elements.find((e) => e.tapestryKey === k.squeaky);
  assert(row && Array.isArray(row.sets) && row.sets.length === 5, `guard: list-elements gives Squeaky's five sets in toy; got ${el.status} ${show(row).slice(0, 400)}`);
  const d = ok(a, 'squeaky');
  compare(d, seed, 'squeaky');
  // list-elements' sets also carry their lock reasons (ADR concept-sets-workspace/0002 Decision 1); the sets and their
  // order are what this holds.
  const bare = row.sets.map((x) => ({ tapestryKey: x.tapestryKey, name: x.name }));
  assert(same(d.concepts[0].sets, bare), `the sets as list-elements orders an element's sets (${ADR} Decision 1: setsByElement, shared); got ${show(d.concepts[0].sets)}, list-elements ${show(bare)}`);
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify({ walk: typeof require(${JSON.stringify(WALK)}).setsByElement }))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-walk-`)) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x && x.walk === 'function', `_walk.js exports setsByElement, moved from list-elements.js unchanged (${ADR} Decision 1); it is ${show(x && x.walk)}`);
  const src = S.stripComments(fs.readFileSync(LIST_ELEMENTS, 'utf8'));
  assert(!/function\s+setsByElement\b/.test(src) && /setsByElement/.test(src), `list-elements.js takes setsByElement from _walk.js and defines none of its own (${ADR} Decision 1)`);
});

test('NC6: the answer is { node, pov, concepts, wordTypes }: node the key asked, pov reads.js\'s, a concept { tapestryKey, name, key, counts, sets } with the header\'s tapestryValue before its name, a set { tapestryKey, name }', () => {
  const { a, seed, k } = main();
  for (const id of WORDS) {
    const d = ok(a, id);
    // ADR tapestry-explorer-change/0019 Decision 2 adds takesMemberships; NC6 allows it, and
    // test/operations/graph/place-a-node.test.js (PN1, PN2) requires it.
    assert(same(Object.keys(d).filter((key) => key !== 'takesMemberships').sort(), ANSWER_KEYS), `${id}: the answer is ${show(ANSWER_KEYS)}, and takesMemberships may stand beside them (test plan; ADR tapestry-explorer-change/0019 Decision 2); got ${show(Object.keys(d))}`);
    assert(d.pov && d.pov.name === 'everyone' && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']), `${id}: pov is reads.js's; got ${show(d.pov)}`);
    for (const c of d.concepts) {
      assert(same(Object.keys(c).sort(), CONCEPT_KEYS), `${id}: a concept is ${show(CONCEPT_KEYS)}; got ${show(Object.keys(c))}`);
      assert(c.sets.every((s) => same(Object.keys(s).sort(), ['name', 'tapestryKey'])), `${id}: a set is { tapestryKey, name }; got ${show(c.sets)}`);
    }
    compare(d, seed, id);
  }
  const crate = ok(a, 'plain').concepts.find((c) => c.tapestryKey === k.crate);
  assert(crate && crate.name === 'crate', `a concept's name is its header's tapestryValue, else its name: crate's header holds tapestryValue "crate" and name "crate (its old name)"; got ${show(crate)}`);
  assert(ok(a, 'rover-owner').pov.name === 'owner', `pov reads owner by default; got ${show(ok(a, 'rover-owner').pov)}`);
});

test('NC7: refusals: no node is missing-input; a key no node has, or a change entry\'s, is unknown-node; a malformed key, an unknown input and a malformed pov are refused; a pov it can\'t read is unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; every answer validates against the declared result', () => {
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
  for (const id of [...WORDS, 'rover-owner']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('NC8: a node no concept reaches answers no concepts and wordTypes null: orphan set, outside every class thread, and the tag node on it (Decision 9, case 4)', () => {
  const { a, seed } = main();
  for (const id of ['orphan-set', 'tag-node']) {
    const d = ok(a, id);
    assert(same(d.concepts, []) && d.wordTypes === null, `${id}: concepts [] and wordTypes null; got ${show(d)}`);
    compare(d, seed, id);
  }
});

test('NC9: it only reads, the store included; the command graph list-node-concepts prints the route\'s body, and its refusal exits 1; list-node-concepts.js holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0005, and "At a glance" counts it among the graph reads', () => {
  const { a, before, after, storeBefore, storeAfter } = main();
  ok(a, 'rover');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(same(storeAfter, storeBefore), 'the store\'s entries are the same after the calls');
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
  for (const w of ['`node`', '`pov?`', '`concepts`', '`wordTypes`', 'tapestry-explorer-read/0005', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 4; Constraints: "A new operation moves docs/GRAPH_OPERATIONS_CATALOG.md"); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('NC10: a store entry the store can\'t decode is a Tapestry JSON the Explorer can\'t read, for that node alone: Rover still answers its concepts and sets, with wordTypes null, not a failed read; Spot beside it reads as before (review round 1, Non-blocking 3)', () => {
  const { a, seed, k, gets } = spoiled();
  assert(gets[k.rover] && typeof gets[k.rover].threw === 'string', `guard: the store's own get can't decode Rover's entry, so it throws (wordGraph.js's UNDECODABLE); got ${show(gets[k.rover])}`);
  assert(gets[k.spot] && gets[k.spot].data && typeof gets[k.spot].data === 'object', `guard: Spot's entry reads as the seed put it; got ${show(gets[k.spot]).slice(0, 300)}`);
  needDecl();
  const x = a.req('rover');
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.concepts), `Rover's store entry can't be decoded: list-node-concepts answers 200 with wordTypes null (${ADR} Decision 4: "Null covers ... one the Explorer cannot read"; review round 1, Non-blocking 3: one entry the store can't decode reads as no word types, not a failed read and X43 on the card); got ${x.status} ${show(x.body).slice(0, 600)}`);
  compare(x.body.data, seed, 'rover', { ...seed.expected.nodeConceptsAnswer('rover'), wordTypes: null });
  assert(a.req('spot').status === 200, `Spot, whose entry reads, answers 200 beside it; got ${a.req('spot').status} ${show(a.req('spot').body).slice(0, 400)}`);
  compare(a.req('spot').body.data, seed, 'spot');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
