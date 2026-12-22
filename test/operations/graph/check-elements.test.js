'use strict';
/**
 * graph check-elements: given tapestryKeys checked against one concept's JSON Schema nodes, each with the checks RS7's
 * second form reads, so the Elements table's marks are the word page's (story tapestry-explorer-read #7). Its own suite
 * (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md (Decisions 1 and 2)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.test-plan.md (CE1 to CE15)
 *
 * Stack-free, over test/helpers/marksGraph.js's seed (story 5's wordGraph.js seed with ontology, frame, lattice,
 * scaffold and stray added), with its store entries put into the run's own Tapestry LMDB (graphOpsSuite.js's childEnv)
 * first. Every request goes through test/helpers/operationsHarness.js with the real central check and the real catalog,
 * every statement run by test/helpers/cypherEngine.js (graphFake { engine: 'cypher' }), which hands what it can't run to
 * graphFake.js. The harness adds no installed-firmware list (firmwareList false), so the graph is the seed's alone and
 * graph list-elements lists the seed's elements and nothing more. The hand answers stand in seed.expected.checks (story
 * 5's) and seed.expected.marks (the three added words); each was judged with ajv 8 ({ allErrors: true, strict: false })
 * apart from the suite. CE10 counts statements in runs of its own, one request each, from the fake's state-file log.
 * CE13 to CE15 load the shared modules in a child.
 *
 *   CE1  it is listed for an admin as a GET read for the owner and admins, with concept, nodes and pov alone and its
 *        refusals; /docs lists the three; concept a required tapestryKey, nodes a required list of 1 to 100 of them,
 *        pov reads.js's
 *   CE2  dog with Rover: one entry, element true, one check, Rover's from check-node; schemas holds dog's one JSON
 *        Schema node
 *   CE3  animal with Spot and Rover: Spot an element with animal's check alone, Rover not (element false, empty
 *        fields), in the order asked
 *   CE4  pair with Twin: two checks, A passing and B failing, in check-node's order; schemas lists both by name, though
 *        B has the lower tapestryKey
 *   CE5  keys that are no element of the concept (a word of other concepts, a key no node has, a change entry's, a set
 *        no concept reaches, the concept's own header) and a key asked twice: one entry each, in the order first asked
 *   CE6  ontology with lattice, scaffold and stray: lattice's entry holds its check of ontology and its check of frame,
 *        scaffold's the same with frame's failing, stray's its check of ontology alone; frame's own entries hold frame's
 *        checks alone
 *   CE7  the answer's shape: its key set, each entry's, each schema's, each check as check-node's CHECK; every answer
 *        validates against the declared result
 *   CE8  refusals, each with its code, status and input, conceptNode's words for a concept that is no header, each one
 *        the read declares; 401 and 403; an admin reads what the owner reads
 *   CE9  100 keys answer 200 with 100 entries; 101 are refused invalid-input naming nodes
 *   CE10 one call sends at most six statements, the same number for 3 keys as for 100, all reads; the store's entries
 *        and the graph are the same after every call, and nothing signs
 *   CE11 the command prints the route's body, with --nodes twice; its refusal exits 1 and prints the route's; no
 *        64-character hex; the catalog's §1 row and "At a glance"
 *   CE12 the word page's facts: for every concept of the seed with a JSON Schema and every element of it (graph
 *        list-elements in the same run), the entry's built, builtAt and json are check-node's, its checks are
 *        check-node's of the concept and of each concept a contains finding at word.wordTypes wants, in check-node's
 *        order, and explorerWord.js's reasonsOf over the entry equals reasonsOf over check-node's answer; lattice's first
 *        reason is RS7's second form
 *   CE13 _check.js exports checkOf, findingOf, builtAtOf, FINDING and CHECK; check-node.js defines none of the three
 *        functions, takes them from ./_check, and declares _check.js's CHECK as its checks' items. The checks' order is
 *        _word.js's schemaOrder (ADR tapestry-explorer-read/0006 Decision 3), which list-node-fields' LF10 pins
 *   CE14 _check.js's checkOf in a child, _schemas.js's readSchema and validatorOf wrapped with counters before _check.js
 *        loads: one text is read once and compiled once, checked twice or by two nodes; a changed json tag is checked by
 *        its new text; the first text after 255 other texts since it was last checked is neither read nor compiled
 *        again, after 256 it is both (at most 256, least recently used dropped); every check by its own text (changed at
 *        review round 1, Non-blocking 4: it counted nothing, so a build with no cache passed it, and one that never
 *        dropped; changed by story tapestry-explorer-validation #2: the limit was 32, and the reads weren't counted)
 *   CE15 _word.js's schemaNodesOf in a child over the seed: pair's A and B, box's one keyed JSONSchema node, crate's
 *        none, and each pair once for pair and box asked together
 *   CE16 to CE19 are story tapestry-explorer-validation #2's (its test plan; ADR tapestry-explorer-validation/0001
 *   Amendment 3, Decision 9), each in a child:
 *   CE16 validatorFor, by the schema's own JSON, holds 256 validators and drops the one least recently used
 *   CE17 a json tag that can't be read as a schema, under two JSON Schema nodes of two concepts in turn, gives each its
 *        own problem, naming its own node and concept; so does a schema that doesn't compile
 *   CE18 a schema that reads and doesn't compile is read once and compiled once, however many checks meet it
 *   CE19 a json tag that is an LMDB reference is read from the store for each check: its entry missing, put, changed and
 *        put back, each check follows; one schema compiles once
 *   CE20 (review round 1, Non-blocking 2) a check by a json tag already met, that passes, parses no JSON and writes none
 *   CE21 (review round 1, Non-blocking 3) a long json tag changed in one letter, its length the same, at its start, its
 *        middle and its end: each check is by the tag as it is
 *
 * EXPECTED at Test Design (before the build): every test failed. CE1 to CE12 failed at their first step, which checks that
 * src/operations/catalog/graph/check-elements.js exists (ADR tapestry-explorer-read/0007 Decision 2), before any request
 * is sent. CE13 and CE14 failed on src/operations/catalog/graph/_check.js, which did not exist (Decision 1). CE15 failed
 * because _word.js exported no schemaNodesOf (Decision 1).
 *
 * EXPECTED at review round 1's fixes: every test passes on the build as it stands. CE14's counts pin a cache the build
 * already keeps right; a build with no cache, one that never drops, one that drops the first put in, and one keyed by the
 * node each fail it (the plan's Verification, "Review round 1").
 *
 * EXPECTED at story tapestry-explorer-validation #2's Test Design: CE14, CE16 and CE18 fail: the caches hold 32, and
 * checkOf reads a json tag's text for every check. CE17 and CE19 pass: they hold what remembering by the text must keep.
 * CE20 and CE21 came at review round 1's fixes and pass on the build as it stands; CE20 fails on the code before the
 * story, and each fails on a wrong build that passed every other test (the plan's Verification, "Review round 1").
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedMarks, schemaConcepts, elementsOf } = require('../../helpers/marksGraph');
const { PAIR_KEYS } = require('../../helpers/wordGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-elements');

const NAME = 'check-elements';
const GRAPH = '/api/tapestry/graph';
const ROUTE = `${GRAPH}/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CHECK_FILE = path.join(ROOT, 'src/operations/catalog/graph/_check.js');
const SCHEMAS_FILE = path.join(ROOT, 'src/operations/catalog/graph/_schemas.js');
const CHECK_NODE = path.join(ROOT, 'src/operations/catalog/graph/check-node.js');
const WORD_FILE = path.join(ROOT, 'src/operations/catalog/graph/_word.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const NODES = path.join(ROOT, 'src/operations/catalog/graph/_nodes.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const MARKS_LIB = path.join(ROOT, 'src/lib/explorerWord.js');
const WORDS_LIB = path.join(ROOT, 'src/lib/explorerWords.js');
const ADR = 'ADR tapestry-explorer-read/0007';
const D1 = `${ADR} Decision 1`;
const D2 = `${ADR} Decision 2`;
/** What the check keeps of a JSON Schema, by what, and how many: story tapestry-explorer-validation #2. */
const D9 = 'ADR tapestry-explorer-validation/0001 Amendment 3, Decision 9';
const ANSWER_KEYS = ['concept', 'elements', 'pov', 'schemas'];
const ENTRY_KEYS = ['built', 'builtAt', 'checks', 'element', 'json', 'node'];
const CHECK_KEYS = ['cause', 'concept', 'findings', 'olderWordSchema', 'outcome', 'problem', 'schema'];
const FINDING_KEYS = ['keyword', 'params', 'path', 'schemaPath', 'words'];
const INPUTS = ['concept', 'nodes', 'pov'];
const SHARED = ['checkOf', 'findingOf', 'builtAtOf', 'FINDING', 'CHECK'];
const MOVED = ['checkOf', 'findingOf', 'builtAtOf'];
/** An entry for a key that is no element of the concept (test plan, "The read graph check-elements"). */
const EMPTY = { built: false, builtAt: null, json: null, checks: [] };

const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const sameRef = (a, b) => a.schema.tapestryKey === b.schema.tapestryKey && a.concept.tapestryKey === b.concept.tapestryKey;

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet: graph check-elements, a concept and up to 100 tapestryKeys checked against the concept's JSON Schema nodes (${D2})`);
}
function needCheck() {
  if (!fs.existsSync(CHECK_FILE)) throw new Error(`src/operations/catalog/graph/_check.js does not exist yet: the check graph check-node and graph check-elements share, moved from check-node.js (${D1})`);
}

/** A query string; a list becomes one value for each item, as the CLIs send one. */
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    for (const x of [].concat(v)) u.append(k, String(x));
  }
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const getOf = (op, id, params) => ({ id, method: 'GET', url: q(`${GRAPH}/${op}`, params), caller: 'owner' });
const ev = { pov: 'everyone' };
const fresh = (n) => Array.from({ length: n }, () => crypto.randomUUID());

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${D2}); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.elements) && Array.isArray(d.schemas), `${id} answers { concept, pov, schemas, elements } (${D2}); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code} (${D2}, Refusals); got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

/** The store's entries in `dir`, each { updatedAt, data }, by key, read in a child of childEnv(dir). */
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

/** One harness run of `requests` (and `cli`) over the graph in `file`, every statement on the Cypher engine, no firmware list. */
const runOver = (file, dir, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir }));

/** Each seed id by its key, the first id that holds a key winning (dog-header shares dog's key). */
const idsOf = (keys) => {
  const m = new Map();
  for (const [id, key] of Object.entries(keys)) if (!m.has(key)) m.set(key, id);
  return m;
};

// ── MAIN: one seeded graph, every request CE1 to CE9, CE11 and CE12 read, the command, with the spy ──
let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedMarks();
  const k = seed.keys;
  const dir = tmp(`${NAME}-run-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const unknown = crypto.randomUUID();
  const hundred = [k.rover, k.garbled, k.spot, ...fresh(97)];
  // CE12: every concept of the seed with a JSON Schema that has elements, with every element, worked out apart.
  const groups = schemaConcepts(seed.state).map((key) => ({ key, elements: elementsOf(seed.state, key) })).filter((g) => g.elements.length);
  const elementKeys = [...new Set(groups.flatMap((g) => g.elements))];
  const one = { concept: k.dog, nodes: [k.rover] };
  const a = runOver(file, dir, [
    get('dog', { ...one, ...ev }),
    get('dog-owner', one),
    get('animal', { concept: k.animal, nodes: [k.spot, k.rover], ...ev }),
    get('pair', { concept: k.pair, nodes: [k.twin], ...ev }),
    get('strays', { concept: k.dog, nodes: [k.newcomer, k.rover, unknown, k['change-entry'], k.rover, k['orphan-set'], k.dog], ...ev }),
    get('ontology', { concept: k.ontology, nodes: [k.lattice, k.scaffold, k.stray], ...ev }),
    get('frame', { concept: k.frame, nodes: [k.lattice, k.scaffold], ...ev }),
    get('hundred', { concept: k.dog, nodes: hundred, ...ev }),
    get('too-many', { concept: k.dog, nodes: fresh(101), ...ev }),
    get('no-concept', { nodes: [k.rover], ...ev }),
    get('no-nodes', { concept: k.dog, ...ev }),
    get('bad-node', { concept: k.dog, nodes: [k.rover, 'nope'], ...ev }),
    get('bad-concept', { concept: 'nope', nodes: [k.rover], ...ev }),
    get('unknown-input', { ...one, node: k.rover }),
    get('unknown-concept', { concept: unknown, nodes: [k.rover], ...ev }),
    get('entry-concept', { concept: k['change-entry'], nodes: [k.rover], ...ev }),
    get('set-concept', { concept: k['word-kinds'], nodes: [k.rover], ...ev }),
    get('superset-concept', { concept: k['dog-superset'], nodes: [k.rover], ...ev }),
    get('element-concept', { concept: k.rover, nodes: [k.rover], ...ev }),
    get('pov-house', { ...one, pov: 'house' }),
    get('pov-admin', { ...one, pov: ADMIN }),
    get('visitor', one, 'visitor'),
    get('stranger', one, 'stranger'),
    get('admin', { concept: k.ontology, nodes: [k.lattice, k.scaffold, k.stray], ...ev }, 'admin'),
    get('route-cli', { concept: k.ontology, nodes: [k.lattice, k.stray], ...ev }),
    get('route-cli-refusal', { concept: unknown, nodes: [k.rover] }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ...groups.map((g) => get(`ce12-${g.key}`, { concept: g.key, nodes: g.elements, ...ev })),
    ...groups.map((g) => getOf('list-elements', `ce12-le-${g.key}`, { concept: g.key, limit: 200, ...ev })),
    ...elementKeys.map((key) => getOf('check-node', `ce12-cn-${key}`, { node: key, ...ev })),
  ], [
    { id: 'cli', argv: ['graph', NAME, '--concept', k.ontology, '--nodes', k.lattice, '--nodes', k.stray, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--concept', unknown, '--nodes', k.rover] },
  ], { spy: true });
  MAIN = { a, seed, k, dir, file, groups, unknown, hundred, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/** The declaration, its /docs parameters and reads.js's pieces, loaded in a child. */
let DECLARED = null;
function declared() {
  needDecl();
  if (DECLARED) return DECLARED;
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const { KEY_PATTERN } = require(${JSON.stringify(NODES)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, result: d.result, pov: R.POV_INPUT, KEY_PATTERN, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  DECLARED = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(DECLARED, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  return DECLARED;
}

/** Entry `e` against a hand answer `want` ({ built, builtAt, json, checks }) for the node `id`, element `element`. */
function compareEntry(e, seed, id, want, element = true) {
  const key = seed.keys[id];
  const idOf = idsOf(seed.keys);
  const brief = (cs) => (cs || []).map((c) => `${idOf.get(c.schema && c.schema.tapestryKey) || show(c.schema)}:${c.outcome}/${c.cause}`);
  assert(e && e.node === key, `the entry is for ${id}, the key asked (${D2}, Answer); got ${show(e && e.node)}`);
  assert(e.element === element, `${id}: element is ${element}, whether the concept's class thread reaches it (${D2}); got ${show(e.element)}`);
  assert(e.built === want.built && e.json === want.json, `${id}: built ${want.built} and json ${show(want.json)}, check-node's (${D2}); got built ${show(e.built)}, json ${show(e.json)}`);
  if (want.builtAt === null) assert(e.builtAt === null, `${id}: builtAt is null (${D2}); got ${show(e.builtAt)}`);
  else assert(typeof e.builtAt === 'string' && Date.parse(e.builtAt) === Date.parse(want.builtAt), `${id}: builtAt is an ISO 8601 string of ${want.builtAt}, check-node's (${D2}); got ${show(e.builtAt)}`);
  assert(Array.isArray(e.checks) && e.checks.length === want.checks.length, `${id}: ${want.checks.length} checks (${D2}, Answer); got ${show(brief(e.checks))}, want ${show(brief(want.checks))}`);
  want.checks.forEach((w, i) => {
    const g = e.checks[i];
    if (w.problem === 'a string') {
      const { problem, ...rest } = w;
      void problem;
      assert(g && typeof g.problem === 'string' && g.problem.length > 0, `${id}'s check ${i + 1}: problem is _schemas.js's words, a nonempty string; got ${show(g && g.problem)}`);
      const { problem: gp, ...grest } = g;
      void gp;
      assert(same(grest, rest), `${id}'s check ${i + 1}, as check-node gives it, in its order (${D2}); got ${canon(grest).slice(0, 900)}, want ${canon(rest).slice(0, 900)}`);
    } else {
      assert(same(g, w), `${id}'s check ${i + 1}, as check-node gives it, in its order (${D2}); got ${canon(g).slice(0, 1500)}, want ${canon(w).slice(0, 1500)}`);
    }
  });
}
/** Entry `e` for a key that is no element of the concept: element false and the empty fields. */
function compareStranger(e, key, label) {
  assert(e && e.node === key, `${label}: the entry is for the key asked, in the order first asked (${D2}); got ${show(e && e.node)}`);
  assert(e.element === false && same({ built: e.built, builtAt: e.builtAt, json: e.json, checks: e.checks }, EMPTY), `${label}: element false, built false, builtAt null, json null, checks [] (${D2}: "An entry with element: false … has built: false, builtAt: null, json: null and checks: []"); got ${show(e)}`);
}
/** Want `checks` of hand answer `want` cut to those of concept `conceptKey`. */
const cut = (want, conceptKey) => ({ ...want, checks: want.checks.filter((c) => c.concept.tapestryKey === conceptKey) });

test('CE1: it is listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/check-elements, with inputs concept, nodes and pov alone and its refusals; /docs lists the three; concept is a required tapestryKey, nodes a required list of 1 to 100 tapestryKeys, pov reads.js\'s', () => {
  const { a } = main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${D2}); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE} (test plan, "The read graph check-elements"); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are concept, nodes and pov, and no other (test plan); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'invalid-input:400', 'unknown-input:400', 'unknown-node:404', 'not-a-concept:409', 'unknown-pov:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c} (${D2}, Refusals); got ${show(codes)}`);
  }
  const x = declared();
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its three query parameters; got ${show(x.docs)}`);
  assert(x.inputs.pov && same(x.inputs.pov.schema, x.pov.schema), `its pov input is reads.js's POV_INPUT; got ${show(x.inputs.pov)}`);
  const c = x.inputs.concept;
  assert(c && c.required === true && c.schema && c.schema.type === 'string' && c.schema.pattern === x.KEY_PATTERN, `concept is required, a tapestryKey (KEY_PATTERN) (${D2}, Input); got ${show(c)}`);
  const n = x.inputs.nodes;
  assert(n && n.required === true && n.schema && n.schema.type === 'array' && n.schema.minItems === 1 && n.schema.maxItems === 100, `nodes is required, a list of 1 to 100 (${D2}, Input: "1 to 100 of them … given as one query value each"); got ${show(n)}`);
  assert(n.schema.items && n.schema.items.type === 'string' && n.schema.items.pattern === x.KEY_PATTERN, `each of nodes is a tapestryKey (KEY_PATTERN); got ${show(n.schema.items)}`);
});

test('CE2: dog with Rover: one entry, element true, built, builtAt and json as check-node gives them, one check, Rover\'s check of dog\'s JSON Schema, passing; concept is the key asked and schemas holds dog\'s one JSON Schema node', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'dog');
  assert(d.concept === k.dog, `concept is the key asked (${D2}); got ${show(d.concept)}`);
  assert(same(d.schemas, [{ tapestryKey: k['dog-schema'], name: seed.names['dog-schema'] }]), `schemas lists dog's one JSON Schema node, { tapestryKey, name } (${D2}); got ${show(d.schemas)}`);
  assert(d.elements.length === 1, `one entry for one key; got ${d.elements.length}`);
  compareEntry(d.elements[0], seed, 'rover', seed.expected.checks.rover);
});

test('CE3: animal with Spot and Rover: Spot is an element, its one check animal\'s, passing; Rover is no element of animal (element false, built false, builtAt null, json null, no check); in the order asked', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'animal');
  assert(same(d.elements.map((e) => e.node), [k.spot, k.rover]), `one entry each, in the order asked (${D2}); got ${show(d.elements.map((e) => e.node))}`);
  compareEntry(d.elements[0], seed, 'spot', cut(seed.expected.checks.spot, k.animal));
  compareStranger(d.elements[1], k.rover, 'Rover, an element of dog alone');
});

test('CE4: pair with Twin: two checks, A\'s passing and B\'s failing on graphContext, in check-node\'s order; schemas lists A then B, by name, though B has the lower tapestryKey', () => {
  const { a, seed } = main();
  const d = ok(a, 'pair');
  assert(same(d.schemas, [{ tapestryKey: PAIR_KEYS.high, name: seed.names['pair-schema-a'] }, { tapestryKey: PAIR_KEYS.low, name: seed.names['pair-schema-b'] }]), `schemas lists pair's two JSON Schema nodes by name (nameOrder), A then B (${D2}); got ${show(d.schemas)}`);
  assert(d.elements.length === 1, `one entry; got ${d.elements.length}`);
  compareEntry(d.elements[0], seed, 'twin', seed.expected.checks.twin);
  assert(d.elements[0].checks.map((c) => c.outcome).join() === 'passes,fails', `A passes and B fails: the entry carries both, for the page's worst mark (${ADR} Decision 6); got ${show(d.elements[0].checks.map((c) => c.outcome))}`);
});

test('CE5: dog asked for newcomer (a word of word alone), Rover, a key no node has, a change entry\'s key, Rover again, a set no concept reaches and dog\'s own header: one entry for each distinct key, in the order first asked, Rover\'s an element and every other element false with empty fields', () => {
  const { a, seed, k, unknown } = main();
  const d = ok(a, 'strays');
  const order = [k.newcomer, k.rover, unknown, k['change-entry'], k['orphan-set'], k.dog];
  assert(same(d.elements.map((e) => e.node), order), `one entry for each distinct key of nodes, in the order first asked, the second asking of Rover dropped (${D2}: "each key once"); got ${show(d.elements.map((e) => e.node))}, want ${show(order)}`);
  compareStranger(d.elements[0], k.newcomer, 'newcomer, which has a store entry and a build date');
  compareEntry(d.elements[1], seed, 'rover', seed.expected.checks.rover);
  compareStranger(d.elements[2], unknown, 'a key no node has');
  compareStranger(d.elements[3], k['change-entry'], 'a change entry');
  compareStranger(d.elements[4], k['orphan-set'], 'a set no concept reaches');
  compareStranger(d.elements[5], k.dog, "dog's own header, an element of concept header and word");
});

test('CE6: ontology with lattice, scaffold and stray: lattice\'s entry holds its check of frame (passing) and of ontology (failing, contains wants "frame"); scaffold\'s the same with frame\'s failing; stray\'s its check of ontology alone, frame being no concept of it; frame\'s own entries hold frame\'s checks alone', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'ontology');
  assert(same(d.schemas, [{ tapestryKey: k['ontology-schema'], name: seed.names['ontology-schema'] }]), `schemas lists ontology's own JSON Schema node alone, not frame's (${D2}); got ${show(d.schemas)}`);
  assert(same(d.elements.map((e) => e.node), [k.lattice, k.scaffold, k.stray]), `one entry each, in the order asked; got ${show(d.elements.map((e) => e.node))}`);
  const RS7 = `${D2}, "What it reads" statement 6 and "Why the extra checks": a contains finding at word.wordTypes that wants "frame", the key of another concept of the word, brings that concept's checks, so reasonsOf builds RS7's second form from the same facts as on the word page`;
  try { compareEntry(d.elements[0], seed, 'lattice', seed.expected.marks.lattice); } catch (e) { throw new Error(`${e.message} [${RS7}]`); }
  try { compareEntry(d.elements[1], seed, 'scaffold', seed.expected.marks.scaffold); } catch (e) { throw new Error(`${e.message} [${RS7}]`); }
  compareEntry(d.elements[2], seed, 'stray', seed.expected.marks.stray);
  const f = ok(a, 'frame');
  assert(same(f.elements.map((e) => e.node), [k.lattice, k.scaffold]), `frame: one entry each; got ${show(f.elements.map((e) => e.node))}`);
  compareEntry(f.elements[0], seed, 'lattice', cut(seed.expected.marks.lattice, k.frame));
  compareEntry(f.elements[1], seed, 'scaffold', cut(seed.expected.marks.scaffold, k.frame));
});

test('CE7: the answer is { concept, pov, schemas, elements }; each schema { tapestryKey, name }; each entry { node, element, built, builtAt, json, checks }; each check check-node\'s CHECK, each finding its FINDING; pov is reads.js\'s, owner by default; every answer validates against the declared result', () => {
  const { a, groups } = main();
  const ids = ['dog', 'dog-owner', 'animal', 'pair', 'strays', 'ontology', 'frame', 'hundred', 'admin', 'route-cli', ...groups.map((g) => `ce12-${g.key}`)];
  for (const id of ids) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer is ${show(ANSWER_KEYS)} (test plan, "The answer"); got ${show(Object.keys(d))}`);
    assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']), `${id}: pov is reads.js's POV; got ${show(d.pov)}`);
    for (const s of d.schemas) assert(same(Object.keys(s).sort(), ['name', 'tapestryKey']), `${id}: a schema is { tapestryKey, name }; got ${show(s)}`);
    for (const e of d.elements) {
      assert(same(Object.keys(e).sort(), ENTRY_KEYS), `${id}: an entry is ${show(ENTRY_KEYS)}; got ${show(Object.keys(e))}`);
      for (const c of e.checks) {
        assert(same(Object.keys(c).sort(), CHECK_KEYS), `${id}: a check is ${show(CHECK_KEYS)}; got ${show(Object.keys(c))}`);
        assert(same(Object.keys(c.schema).sort(), ['name', 'tapestryKey']) && same(Object.keys(c.concept).sort(), ['key', 'name', 'tapestryKey']), `${id}: schema { tapestryKey, name }, concept { tapestryKey, name, key }; got ${show([c.schema, c.concept])}`);
        for (const f of c.findings) {
          const want = [...FINDING_KEYS, ...(['const', 'enum', 'contains'].includes(f.keyword) ? ['holds'] : []), ...(f.keyword === 'contains' ? ['wants'] : [])].sort();
          assert(same(Object.keys(f).sort(), want), `${id}: a ${f.keyword} finding is ${show(want)}; got ${show(Object.keys(f))}`);
        }
      }
    }
  }
  assert(ok(a, 'dog').pov.name === 'everyone' && ok(a, 'dog-owner').pov.name === 'owner', `pov echoes pov=everyone, and reads owner by default; got ${show([ok(a, 'dog').pov, ok(a, 'dog-owner').pov])}`);
  assert(same(ok(a, 'dog-owner').elements, ok(a, 'dog').elements), `the point of view decides nothing: concepts, JSON Schema nodes and the store are structure (${D2}); got ${show(ok(a, 'dog-owner').elements).slice(0, 400)}`);
  const schema = declared().result && declared().result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ids) assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
});

test('CE8: refusals: no concept or no nodes is missing-input; a key in nodes or a concept that is no tapestryKey is invalid-input; an unknown input is unknown-input; a concept no node has, or a change entry\'s, is unknown-node; a set, a superset or an element as the concept is not-a-concept, in conceptNode\'s words; a malformed pov is invalid-input and one it can\'t read unknown-pov; a visitor gets 401, a stranger 403; an admin reads what the owner reads; each refusal is one the read declares', () => {
  const { a } = main();
  const cases = [
    ['no-concept', 400, 'missing-input', 'concept'],
    ['no-nodes', 400, 'missing-input', 'nodes'],
    ['bad-node', 400, 'invalid-input', 'nodes'],
    ['bad-concept', 400, 'invalid-input', 'concept'],
    ['unknown-input', 400, 'unknown-input', 'node'],
    ['unknown-concept', 404, 'unknown-node', 'concept'],
    ['entry-concept', 404, 'unknown-node', 'concept'],
    ['pov-house', 400, 'invalid-input', 'pov'],
    ['pov-admin', 400, 'unknown-pov', 'pov'],
    ['set-concept', 409, 'not-a-concept', 'concept'],
    ['superset-concept', 409, 'not-a-concept', 'concept'],
    ['element-concept', 409, 'not-a-concept', 'concept'],
  ];
  for (const [id, status, code, input] of cases) refused(a, id, status, code, input);
  const words = [['set-concept', /is a set, not a concept header/], ['superset-concept', /is a superset, not a concept header/], ['element-concept', /is not a concept header/]];
  for (const [id, re] of words) {
    const b = a.req(id).body;
    assert(re.test(String(b.error)), `${id}: the refusal is conceptNode's, in graph list-elements' words (${D2}, Refusals; _conceptParts.js's conceptNode); got ${show(b.error)}`);
  }
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin'), ok(a, 'ontology')), 'an admin reads what the owner reads');
  const listed = (((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME) || { refusals: [] }).refusals.map((x) => `${x.code}:${x.status}`);
  const undeclared = [...new Set(cases.map(([, status, code]) => `${code}:${status}`))].filter((c) => !listed.includes(c));
  assert(undeclared.length === 0, `each refusal it gives is one it declares (${D2}, Refusals); undeclared ${show(undeclared)} of ${show(listed)}`);
});

test('CE9: 100 keys answer 200 with 100 entries in the order asked, the three of dog\'s elements among them elements; 101 keys are refused invalid-input naming nodes', () => {
  const { a, k, hundred } = main();
  const d = ok(a, 'hundred');
  assert(d.elements.length === 100 && same(d.elements.map((e) => e.node), hundred), `100 keys give 100 entries, in the order asked (${D2}, Input: 1 to 100); got ${d.elements.length}`);
  assert(same(d.elements.slice(0, 3).map((e) => e.element), [true, true, true]) && d.elements.slice(3).every((e) => e.element === false), `Rover, Garbled and Spot are elements of dog, the 97 keys no node has are not; got ${show(d.elements.map((e) => e.element))}`);
  assert(d.elements[0].node === k.rover, 'Rover first');
  refused(a, 'too-many', 400, 'invalid-input', 'nodes');
});

/** CE10's three runs, each one request in a harness run of its own, with the statements its log holds. */
let COUNTS = null;
function counted() {
  needDecl();
  if (COUNTS) return COUNTS;
  const seed = seedMarks();
  const k = seed.keys;
  const one = (label, params) => {
    const dir = tmp(`${NAME}-count-${label}-`);
    const file = seed.file(dir);
    seed.storeIn(dir);
    const before = S.readState(file);
    const a = runOver(file, dir, [get(label, params)]);
    return { x: a.req(label), log: S.readState(file).log.slice(before.log.length) };
  };
  const three = [k.rover, k.garbled, k.spot];
  COUNTS = {
    three: one('three', { concept: k.dog, nodes: three, ...ev }),
    hundred: one('hundred', { concept: k.dog, nodes: [...three, ...fresh(97)], ...ev }),
    wants: one('wants', { concept: k.ontology, nodes: [k.lattice, k.scaffold, k.stray], ...ev }),
    k,
  };
  return COUNTS;
}

test('CE10: one call sends at most six statements to Neo4j, every one a read: the same number for 3 keys as for 100, and at most six where statement 6 reads the wanted concept\'s checks; the store\'s entries and the graph are the same after every call, and nothing signs or publishes', () => {
  const c = counted();
  const counts = {};
  for (const label of ['three', 'hundred', 'wants']) {
    const { x, log } = c[label];
    assert(x.status === 200, `${label} answers 200 (${D2}); got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(log.length > 0 && log.every((e) => e.call === 'read'), `${label}: every statement is a read, outside any write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
    counts[label] = log.length;
    assert(log.length <= 6, `${label}: one call sends at most six statements, each starting from keyed nodes (${D2}, "What it reads": "Six statements at most"); got ${log.length}: ${show(log.map((e) => e.query.slice(0, 90)))}`);
  }
  assert(counts.three === counts.hundred, `3 keys and 100 send the same number of statements: none is sent for each key (${D2}; test plan, "Its statements"); got ${counts.three} for 3 and ${counts.hundred} for 100`);
  const lattice = c.wants.x.body.data.elements[0];
  assert(lattice && lattice.checks.some((ch) => ch.concept.key === 'frame'), `guard: the wants run read frame's checks for lattice, so it counted statement 6; got ${show(lattice && lattice.checks.map((ch) => ch.concept.key))}`);
  const { a, seed, before, after, storeBefore, storeAfter } = main();
  ok(a, 'ontology');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(Object.keys(storeBefore).length === seed.entries.length, `guard: the store holds the seed's ${seed.entries.length} entries before the calls; got ${Object.keys(storeBefore).length}`);
  assert(same(storeAfter, storeBefore), `the store's entries are the same after the calls: a mark reads the store and writes nothing (D59, ${D2}); keys before ${Object.keys(storeBefore).length}, after ${Object.keys(storeAfter).length}`);
});

test('CE11: the command graph check-elements --concept <key> --nodes <key> --nodes <key> --pov everyone prints the route\'s body, both keys asked; its refusal exits 1 and prints the route\'s; check-elements.js holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0007, and "At a glance" counts it among the graph reads', () => {
  const { a, k } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  assert(same(ok(a, 'route-cli').elements.map((e) => e.node), [k.lattice, k.stray]), `--nodes twice asks for both keys (test plan: "--nodes <key> [--nodes <key> …]"); got ${show(ok(a, 'route-cli').elements.map((e) => e.node))}`);
  refused(a, 'route-cli-refusal', 404, 'unknown-node', 'concept');
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex (never hardcode the assistant key)`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`concept`', '`nodes`', '`pov?`', '`schemas`', '`elements`', 'tapestry-explorer-read/0007', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Implementation notes: "docs/GRAPH_OPERATIONS_CATALOG.md: a row under Graph reads, and At a glance"); got ${show(row.slice(0, 400))}`);
  }
  const problems = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(problems.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${problems.join('; ')}`);
});

test('CE12: the word page\'s facts: for every concept of the seed with a JSON Schema and every element of it, as graph list-elements lists them in the same run, the entry\'s built, builtAt and json are check-node\'s for that node; its checks are check-node\'s checks of the concept, and of each other concept of the word whose key a contains finding at word.wordTypes wants, in check-node\'s order; and reasonsOf over each check of the concept with the entry equals reasonsOf with check-node\'s answer; lattice\'s first reason under ontology is RS7\'s second form', () => {
  const { a, seed, k, groups } = main();
  const idOf = idsOf(k);
  const { reasonsOf, listText } = require(MARKS_LIB);
  const { WORDS } = require(WORDS_LIB);
  assert(groups.some((g) => g.key === k.ontology) && groups.some((g) => g.key === k.frame) && groups.some((g) => g.key === k.pair) && groups.length >= 20, `guard: the seed's concepts with a JSON Schema and elements include ontology, frame and pair; got ${show(groups.map((g) => idOf.get(g.key)))}`);
  const problems = [];
  for (const g of groups) {
    const cname = idOf.get(g.key);
    const le = a.req(`ce12-le-${g.key}`);
    assert(le.status === 200 && le.body.data && le.body.data.cursor === null, `guard: graph list-elements of ${cname} answers one page; got ${le.status} ${show(le.body).slice(0, 300)}`);
    const listed = le.body.data.elements.map((e) => e.tapestryKey).sort();
    assert(same(listed, [...g.elements].sort()), `guard: the keys asked of ${cname} are every element graph list-elements lists; listed ${show(listed.map((x) => idOf.get(x) || x))}, asked ${show(g.elements.map((x) => idOf.get(x)))}`);
    const d = ok(a, `ce12-${g.key}`);
    if (!same(d.elements.map((e) => e.node), g.elements)) { problems.push(`${cname}: entries ${show(d.elements.map((e) => idOf.get(e.node) || e.node))}, asked ${show(g.elements.map((x) => idOf.get(x)))}`); continue; }
    for (const e of d.elements) {
      const id = idOf.get(e.node);
      const x = a.req(`ce12-cn-${e.node}`);
      assert(x.status === 200, `guard: check-node of ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
      const cn = x.body.data;
      if (e.element !== true) problems.push(`${cname}/${id}: element ${show(e.element)}, want true`);
      if (e.built !== cn.built || e.builtAt !== cn.builtAt || e.json !== cn.json) problems.push(`${cname}/${id}: built, builtAt, json ${show([e.built, e.builtAt, e.json])}, check-node's ${show([cn.built, cn.builtAt, cn.json])}`);
      const own = cn.checks.filter((c) => c.concept.tapestryKey === g.key);
      const wants = own.flatMap((c) => c.findings || []).filter((f) => f.keyword === 'contains' && f.path === 'word.wordTypes' && typeof f.wants === 'string').map((f) => f.wants);
      const want = cn.checks.filter((c) => own.includes(c) || (c.concept.tapestryKey !== g.key && wants.includes(c.concept.key)));
      if (!same(e.checks, want)) {
        const brief = (cs) => (cs || []).map((c) => `${idOf.get(c.concept.tapestryKey)}/${idOf.get(c.schema.tapestryKey)}:${c.outcome}`);
        problems.push(`${cname}/${id}: checks ${show(brief(e.checks))}, want check-node's ${show(brief(want))}${same(brief(e.checks), brief(want)) ? ` (a check differs: ${canon(e.checks).slice(0, 500)} vs ${canon(want).slice(0, 500)})` : ''}`);
        continue;
      }
      for (const c of own) {
        const mine = e.checks.find((ec) => sameRef(ec, c));
        const ours = reasonsOf(mine, e, WORDS);
        const theirs = reasonsOf(c, cn, WORDS);
        if (!same(ours, theirs)) problems.push(`${cname}/${id}: reasonsOf with the entry ${canon(ours).slice(0, 300)}, with check-node's answer ${canon(theirs).slice(0, 300)}`);
      }
    }
  }
  assert(problems.length === 0, `the table's mark and reasons must be the word page's, word for word (story 7 criteria 1 to 3; ${D2}, "Why the extra checks"): ${problems.join('; ')}`);
  const onto = ok(a, `ce12-${k.ontology}`);
  const first = (id) => {
    const e = onto.elements.find((x) => x.node === k[id]);
    return reasonsOf(e.checks.find((c) => c.concept.tapestryKey === k.ontology), e, WORDS)[0];
  };
  assert(same(first('lattice'), { id: 'RS7', form: 1, fills: { concept: 'ontology', constant: 'frame', 'what they hold': listText(['word', 'ontology']) }, mono: [], details: null }), `lattice's first reason under ontology is RS7's second form: it passes frame's JSON Schema, whose key ontology's contains wants (${D2}); got ${show(first('lattice'))}`);
  for (const id of ['scaffold', 'stray']) {
    assert(same(first(id), { id: 'RS7', form: 0, fills: { kind: 'frame' }, mono: [], details: null }), `${id}'s first reason under ontology is RS7's first form (scaffold fails frame's; frame is no concept of stray); got ${show(first(id))}`);
  }
});

/** _check.js's exports and check-node.js's declared checks, loaded in a child. */
function sharedParts() {
  needCheck();
  const child = spawnSync(process.execPath, ['-e', `
    const C = require(${JSON.stringify(CHECK_FILE)});
    const N = require(${JSON.stringify(CHECK_NODE)});
    const items = N.result && N.result.schema && N.result.schema.properties && N.result.schema.properties.checks ? N.result.schema.properties.checks.items : null;
    process.stdout.write('RESULT:' + JSON.stringify({ types: Object.fromEntries(${JSON.stringify(SHARED)}.map((n) => [n, typeof C[n]])), CHECK: C.CHECK || null, FINDING: C.FINDING || null, items }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-shared-`)) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `_check.js and check-node.js load in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}
/**
 * Whether `code` takes `name` from the module it requires as `rel` (with or without .js): by destructuring the require,
 * by a member of the require itself, or by a member of a name the require is bound to.
 */
function takes(code, rel, name) {
  const req = `require\\(\\s*['"]${rel.replace(/[./]/g, '\\$&')}(?:\\.js)?['"]\\s*\\)`;
  if (new RegExp(`\\{[^}]*\\b${name}\\b[^}]*\\}\\s*=\\s*${req}`).test(code)) return true;
  if (new RegExp(`${req}\\s*\\.\\s*${name}\\b`).test(code)) return true;
  const bound = code.match(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*${req}`));
  return !!bound && new RegExp(`(?<![\\w$.])${bound[1].replace(/\$/g, '\\$')}\\s*\\.\\s*${name}\\b`).test(code);
}

test('CE13: _check.js exports checkOf, findingOf and builtAtOf as functions and FINDING and CHECK as schemas; check-node.js defines none of the three functions, takes each from ./_check, and declares _check.js\'s CHECK as its checks\' items, so its answer is unchanged', () => {
  const p = sharedParts();
  const wrong = SHARED.filter((n) => p.types[n] !== (MOVED.includes(n) ? 'function' : 'object'));
  assert(wrong.length === 0, `_check.js exports the three functions and the two schemas (${D1}); got ${show(p.types)}`);
  assert(p.CHECK && p.CHECK.type === 'object' && same(p.CHECK.required, ['schema', 'concept', 'outcome', 'cause', 'problem', 'findings', 'olderWordSchema']) && p.FINDING && p.FINDING.type === 'object', `CHECK requires schema, concept, outcome, cause, problem, findings and olderWordSchema, and FINDING is an object schema; got ${show({ CHECK: p.CHECK && p.CHECK.required, FINDING: p.FINDING && p.FINDING.type })}`);
  assert(same(p.items, p.CHECK), `check-node.js declares _check.js's CHECK as the items of its checks, so check-node's answer does not change (${D1}); got ${show(p.items).slice(0, 300)}`);
  const code = S.stripComments(fs.readFileSync(CHECK_NODE, 'utf8'));
  const defines = MOVED.filter((n) => new RegExp(`(?:^|[^\\w$.])(?:function\\s*\\*?\\s*${n}\\s*\\(|(?:const|let|var)\\s+${n}\\s*=)`, 'm').test(code));
  assert(defines.length === 0, `check-node.js defines none of ${MOVED.join(', ')}: they moved to _check.js unchanged (${D1}); it still defines ${show(defines)}`);
  const missing = MOVED.filter((n) => !takes(code, './_check', n));
  assert(missing.length === 0, `check-node.js takes each of ${MOVED.join(', ')} from ./_check (${D1}); it doesn't take ${show(missing)}`);
});

/**
 * CE14's walk through what the check keeps of a JSON Schema (review round 1, Non-blocking 4; the limit 256 and the reads
 * by story tapestry-explorer-validation #2). A is the first text, `required: ['b']`; A2 the same node's changed json tag,
 * `required: ['a']`; every other text requires one field of its own. The figure after each label is how many times
 * _schemas.js's readSchema and its validatorOf each run for that check: a read of the text, and a compile.
 *   1  A on node c2                 1   the first text is read and compiled
 *   2  A on node c2 again           0   the same text checked twice is read once and compiled once
 *   3  A on node c3                 0   kept by the text, not by the node
 *   4  A2 on node c2                1   a changed json tag is a new text (one text other than A)
 *   5  254 other texts              1 each  (255 texts other than A since A was last checked)
 *   6  A                            0   after 255 other texts it is still held
 *   7  255 other texts              1 each  (255 texts other than A since step 6)
 *   8  A                            0   still held: step 6 made it the most recently used, so the least recently used
 *                                       goes, not the first put in
 *   9  256 other texts              1 each
 *   10 A                            1   after 256 other texts it was dropped: 256 are held, and it is worked out again
 */
const CACHE_WALK = [
  ['1', 'A', 'c2', 1], ['2', 'A', 'c2', 0], ['3', 'A', 'c3', 0], ['4', 'A2', 'c2', 1],
  ['5', 254, 'x'], ['6', 'A', 'c2', 0], ['7', 255, 'y'], ['8', 'A', 'c2', 0], ['9', 256, 'z'], ['10', 'A', 'c2', 1],
];

test('CE14: _check.js\'s checkOf in a child, with _schemas.js\'s readSchema and validatorOf counted from before _check.js loads: one JSON text is read once and compiled once, checked twice or by two JSON Schema nodes; a changed json tag is checked by its new text; the first text, after 255 other texts since it was last checked, is neither read nor compiled again, and after 256 it is both (at most 256 held, the least recently used dropped); every check is by its own text', () => {
  needCheck();
  const child = spawnSync(process.execPath, ['-e', `
    const S = require(${JSON.stringify(SCHEMAS_FILE)});
    const real = S.validatorOf;
    const realRead = S.readSchema;
    let compiles = 0;
    let reads = 0;
    S.validatorOf = function counted(...args) { compiles += 1; return real.apply(this, args); };
    S.readSchema = function counted(...args) { reads += 1; return realRead.apply(this, args); };
    const out = { loadedBefore: Object.keys(require.cache).some((f) => f.endsWith('/_check.js')), atLoad: null, steps: [] };
    const C = require(${JSON.stringify(CHECK_FILE)});
    out.atLoad = compiles + reads;
    const WALK = ${JSON.stringify(CACHE_WALK)};
    (async () => {
      const concept = { tapestryKey: '00000000-0000-4000-8000-0000000000c1', name: 'cache test', key: 'cacheTest' };
      const NODES = { c2: '00000000-0000-4000-8000-0000000000c2', c3: '00000000-0000-4000-8000-0000000000c3' };
      const node = (required, at) => ({ tapestryKey: NODES[at], name: 'JSON schema for the concept of cache tests', json: JSON.stringify({ jsonSchema: { type: 'object', required } }) });
      const stored = { json: { a: 1 } };
      const brief = (c) => ({ outcome: c.outcome, cause: c.cause, missing: (c.findings || []).map((f) => f.params && f.params.missingProperty) });
      const TEXTS = { A: ['b'], A2: ['a'] };
      const one = async (label, required, at) => {
        const before = compiles;
        const readBefore = reads;
        const c = await C.checkOf(node(required, at), concept, stored);
        out.steps.push({ label, required, compiled: compiles - before, read: reads - readBefore, check: brief(c), full: label === '1' || label === '10' ? c : undefined });
      };
      for (const [label, what, at] of WALK) {
        if (typeof what === 'number') {
          for (let i = 0; i < what; i++) await one(label, [at + i], 'c2');
        } else await one(label, TEXTS[what], at);
      }
    })().catch((e) => { out.error = String(e && e.stack || e); }).finally(() => process.stdout.write('RESULT:' + JSON.stringify(out)));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-cache-`)), timeout: 60000 });
  const r = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(r && !r.error, `checkOf runs in a child; ${r ? r.error : (child.stderr || '').slice(-600)}`);
  assert(r.loadedBefore === false && r.atLoad === 0, `guard: readSchema and validatorOf are counted from before _check.js loads, and loading reads and compiles nothing; loaded before ${show(r.loadedBefore)}, ${show(r.atLoad)} at load`);
  const steps = r.steps;
  const at = (label) => steps.filter((x) => x.label === label);
  const first = at('1')[0];
  assert(first && first.check.outcome === 'fails' && same(first.check.missing, ['b']) && first.compiled === 1 && first.read === 1, `guard: the counters see the read and the compile: the first text, required b, compiles once and fails a Tapestry JSON that holds a alone; got ${show(first)}`);
  const wrongAnswers = steps.filter((x) => {
    const own = x.required.filter((f) => f !== 'a');
    return x.required[0] === 'a' ? !(x.check.outcome === 'passes' && x.check.missing.length === 0) : !(x.check.outcome === 'fails' && same(x.check.missing, own));
  });
  assert(wrongAnswers.length === 0, `every check is by its own text: A (required b) fails for b, its changed json tag (required a) passes, each other text fails for its own field (${D1}: what is kept is kept by the text); wrong: ${show(wrongAnswers.slice(0, 5).map((x) => [x.label, x.required, x.check]))}`);
  const others = (label) => at(label).filter((x) => x.compiled !== 1 || x.read !== 1).map((x) => [x.required[0], x.read, x.compiled]);
  const rules = [
    ['2', 0, 'the same text checked twice is read once and compiled once'],
    ['3', 0, 'the same text on another JSON Schema node is neither read nor compiled again: it is kept by the text, not the node'],
    ['4', 1, 'the same node with a changed json tag has its new text read and compiled: a changed schema is a new key'],
    ['6', 0, 'the first text, after 255 other texts, is still held: 256 are'],
    ['8', 0, 'the first text, after 255 other texts since it was last checked, is still held: the least recently used is dropped, not the first put in'],
    ['10', 1, 'the first text, after 256 other texts since it was last checked, was dropped and is worked out again: at most 256 are held'],
  ];
  const wrong = rules.filter(([label, n]) => !(at(label).length === 1 && at(label)[0].compiled === n && at(label)[0].read === n)).map(([label, n, why]) => `step ${label}: ${why}, so ${n} read(s) and ${n} compile(s); got ${show(at(label).map((x) => [x.read, x.compiled]))}`);
  for (const label of ['5', '7', '9']) if (others(label).length) wrong.push(`step ${label}: each new text is read once and compiled once; got ${show(others(label).slice(0, 4))}`);
  assert(wrong.length === 0, `each JSON Schema read and compiled once (${D9}: "The key is the tag's text", "The limit is 256 ... each dropping the one least recently used"): ${wrong.join('; ')}`);
  const last = at('10')[0];
  assert(same(last.full, first.full), `after it was dropped, the first text gives the same check again (${D9}: past the limit, "with the same answers"); got ${show(last.full)}, first ${show(first.full)}`);
});

test('CE15: _word.js\'s schemaNodesOf(read, headerKeys) in a child over the seed: for pair\'s header A and B, each { tapestryKey, name, concept, json }; for box\'s its one keyed JSONSchema node, not the unlabelled one nor the one keyed {}; for crate\'s none; for pair and box asked together (pair twice), each pair once', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const W = require(${JSON.stringify(WORD_FILE)});
    const CG = require(${JSON.stringify(path.join(ROOT, 'test/helpers/cypherGraphFake.js'))});
    const M = require(${JSON.stringify(path.join(ROOT, 'test/helpers/marksGraph.js'))});
    const out = { exported: typeof W.schemaNodesOf };
    (async () => {
      if (out.exported !== 'function') return;
      const seed = M.seedMarks();
      const k = seed.keys;
      const read = async (cypher, params) => CG.exec(seed.state, cypher, params || {}, { write: false }).rows;
      const tagOf = (id) => {
        const n = seed.state.nodes.find((x) => x.props.tapestryKey === k[id]);
        const r = seed.state.rels.find((x) => x.from === n.eid && x.type === 'HAS_TAG' && seed.state.nodes.find((t) => t.eid === x.to).props.type === 'json');
        return r ? seed.state.nodes.find((t) => t.eid === r.to).props.value : null;
      };
      out.keys = k;
      out.names = seed.names;
      out.tags = { a: tagOf('pair-schema-a'), b: tagOf('pair-schema-b'), box: tagOf('box-schema') };
      out.pair = await W.schemaNodesOf(read, [k.pair]);
      out.box = await W.schemaNodesOf(read, [k.box]);
      out.crate = await W.schemaNodesOf(read, [k.crate]);
      out.both = await W.schemaNodesOf(read, [k.pair, k.box, k.pair]);
    })().catch((e) => { out.error = String(e && e.stack || e); }).finally(() => process.stdout.write('RESULT:' + JSON.stringify(out)));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-schemas-`)), timeout: 60000 });
  const r = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(r, `_word.js loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(r.exported === 'function', `_word.js exports schemaNodesOf(read, headerKeys), its schemasStatement with the json tag run for the keys given, which wordOf runs through and check-elements reads (${D1}: "The schema nodes of given concepts"); it is ${r.exported}`);
  assert(!r.error, `schemaNodesOf runs over the seed; ${r.error}`);
  const { keys: k, names, tags } = r;
  const node = (id, concept, json) => ({ tapestryKey: k[id], name: names[id], concept: k[concept], json });
  const byKey = (list) => [...list].sort((x, y) => (x.tapestryKey < y.tapestryKey ? -1 : x.tapestryKey > y.tapestryKey ? 1 : 0));
  const pair = [node('pair-schema-a', 'pair', tags.a), node('pair-schema-b', 'pair', tags.b)];
  const box = [node('box-schema', 'box', tags.box)];
  assert(Array.isArray(r.pair) && same(byKey(r.pair), byKey(pair)), `pair's header gives A and B, each { tapestryKey, name, concept, json }, json its json tag's value (${D1}); got ${show(r.pair).slice(0, 600)}`);
  assert(Array.isArray(r.box) && same(r.box, box), `box's header gives its one keyed JSONSchema node, not the node with no JSONSchema label nor the one keyed {} (${D1}); got ${show(r.box).slice(0, 600)}`);
  assert(Array.isArray(r.crate) && r.crate.length === 0, `crate has no JSON Schema node: none; got ${show(r.crate)}`);
  assert(Array.isArray(r.both) && same(byKey(r.both), byKey([...pair, ...box])), `pair and box asked together, pair twice, give each pair of JSON Schema node and concept once (${D1}: "each pair once"); got ${show(r.both).slice(0, 800)}`);
});

/** `body`, an async function's body over C (_check.js), n (reads and compiles so far), node(), CONCEPTS, out and `given`, which the child reads from a file, run in a child. → out. */
function checkChild(label, body, given = null) {
  needCheck();
  const dir = tmp(`${NAME}-${label}-`);
  const file = path.join(dir, 'given.json');
  fs.writeFileSync(file, JSON.stringify(given));
  const script = `
    const given = JSON.parse(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8'));
    const S = require(${JSON.stringify(SCHEMAS_FILE)});
    const n = { reads: 0, compiles: 0 };
    const { readSchema, validatorOf } = S;
    S.readSchema = function counted(...args) { n.reads += 1; return readSchema.apply(this, args); };
    S.validatorOf = function counted(...args) { n.compiles += 1; return validatorOf.apply(this, args); };
    const C = require(${JSON.stringify(CHECK_FILE)});
    const store = require(${JSON.stringify(STORE)});
    const CONCEPTS = ${JSON.stringify(TWO_CONCEPTS)};
    const NODES = ${JSON.stringify(TWO_NODES)};
    const out = { steps: [] };
    /** One check of { a: 1 } by the json tag \`json\`, on node and concept \`i\`: its check, and the reads and compiles it took. */
    const step = (label, json, i) => {
      const was = { ...n };
      const check = C.checkOf({ ...NODES[i], json }, CONCEPTS[i], { json: { a: 1 } });
      out.steps.push({ label, i, reads: n.reads - was.reads, compiles: n.compiles - was.compiles, check });
    };
    (async () => { ${body} })().catch((e) => { out.error = String(e && e.stack || e); }).finally(() => process.stdout.write('RESULT:' + JSON.stringify(out)));
  `;
  assert(Buffer.byteLength(script) < 131072, `guard: ${label}'s script is one argument, and Linux refuses one of 131,072 bytes or more, as this Mac does not; got ${Buffer.byteLength(script)}: hand long texts over in \`given\``);
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out && !out.error, `${label}: _check.js runs in a child; ${out ? out.error : (child.stderr || String(child.error || '')).slice(-600)}`);
  return out;
}
const TWO_CONCEPTS = [
  { tapestryKey: '00000000-0000-4000-8000-0000000000d1', name: 'first kind', key: 'firstKind' },
  { tapestryKey: '00000000-0000-4000-8000-0000000000d2', name: 'second kind', key: 'secondKind' },
];
const TWO_NODES = [
  { tapestryKey: '00000000-0000-4000-8000-0000000000e1', name: 'JSON schema for the concept of first kinds' },
  { tapestryKey: '00000000-0000-4000-8000-0000000000e2', name: 'JSON schema for the concept of second kinds' },
];
const NO_COMPILE = JSON.stringify({ jsonSchema: { type: 'nonsense' } });

test('CE16: validatorFor holds 256 validators by the schema\'s own JSON: the first schema\'s, after 255 others, is the same one still; asked for then, it is held past 255 more; after 256 more it is made again', () => {
  const out = checkChild('validators', `
    const of = (f) => C.validatorFor({ type: 'object', required: [f] });
    const others = (p, k) => { for (let i = 0; i < k; i++) of(p + i); };
    const first = of('first');
    others('x', 255); out.after255 = of('first') === first;
    others('y', 255); out.usedAgain = of('first') === first;
    others('z', 256); const again = of('first'); out.after256 = again === first;
    out.checks = [again.check({ first: 1 }).fits, again.check({}).fits];
  `);
  assert(out.after255 === true && out.usedAgain === true && out.after256 === false, `validatorFor holds at most 256 validators and drops the one least recently used (${D9}: "The limit is 256, for this map and for validatorFor's"); the first schema's is the same after 255 others: ${out.after255}, after 255 more: ${out.usedAgain}, after 256 more: ${out.after256}, want true, true, false`);
  assert(same(out.checks, [true, false]), `the validator made again checks as the first did; got ${show(out.checks)}`);
});

test('CE17: a json tag that can\'t be read as a schema (none, torn JSON, a list, a jsonSchema section that is a list) and a schema that doesn\'t compile, each under two JSON Schema nodes of two concepts in turn, twice: every check is unchecked, cause schema, and its problem names its own node and concept and no other\'s', () => {
  const tags = { none: null, torn: '{"jsonSchema": {"type": "object", ', list: '[1, 2]', 'section a list': JSON.stringify({ jsonSchema: [1] }), 'no compile': NO_COMPILE };
  const out = checkChild('problems', `
    for (const [label, json] of Object.entries(${JSON.stringify(tags)})) for (const i of [0, 1, 0, 1]) step(label, json, i);
  `);
  assert(out.steps.length === 4 * Object.keys(tags).length, `guard: every check ran; got ${out.steps.length}`);
  const wrong = out.steps.filter(({ i, check }) => {
    const other = 1 - i;
    const p = String(check.problem);
    return !(check.outcome === 'unchecked' && check.cause === 'schema' && check.findings.length === 0 && p.includes(TWO_NODES[i].tapestryKey) && p.includes(`"${TWO_CONCEPTS[i].name}"`) && !p.includes(TWO_NODES[other].tapestryKey) && !p.includes(TWO_CONCEPTS[other].name));
  }).map(({ label, i, check }) => [label, i, check.outcome, check.problem]);
  assert(wrong.length === 0, `a problem names the JSON Schema node and the concept it was read for (criterion 2; ${D9}: "A text that can't be read as a schema is never remembered", and one that doesn't compile is remembered "with its problem, which names neither"); wrong: ${show(wrong.slice(0, 4))}`);
});

test('CE18: a JSON Schema that reads and doesn\'t compile is read once and compiled once, met by four checks under two nodes', () => {
  const out = checkChild('no-compile', `for (const i of [0, 1, 0, 1]) step('no compile', ${JSON.stringify(NO_COMPILE)}, i);`);
  assert(out.steps.every((x) => x.check.cause === 'schema' && /compile/.test(x.check.problem)), `guard: each check says it doesn't compile; got ${show(out.steps.map((x) => x.check.problem))}`);
  assert(same(out.steps.map((x) => [x.reads, x.compiles]), [[1, 1], [0, 0], [0, 0], [0, 0]]), `it is remembered with its problem (${D9}: "A schema that reads but doesn't compile is remembered with its problem"): one read and one compile at the first check, none after; got [reads, compiles] ${show(out.steps.map((x) => [x.reads, x.compiles]))}`);
});

test('CE19: a json tag that is an LMDB reference follows the store at every check, the tag itself the same: with no entry it can\'t be used; once the entry is put, the word fails by it; changed, it passes; put back, it fails again; and each of the two schemas compiles once', () => {
  const key = '00000000-0000-4000-8000-0000000000f1';
  const out = checkChild('reference', `
    const tag = 'lmdb:${key}';
    const put = (f) => store.put('${key}', { jsonSchema: { type: 'object', required: [f] } });
    step('missing', tag, 0);
    await put('b'); step('put', tag, 0); step('put, again', tag, 1);
    await put('a'); step('changed', tag, 0);
    await put('b'); step('put back', tag, 0);
    store.close();
  `);
  const got = out.steps.map((x) => [x.label, x.check.outcome, x.check.cause, x.check.findings.map((f) => f.params.missingProperty).join(), x.compiles]);
  const want = [['missing', 'unchecked', 'schema', '', 0], ['put', 'fails', null, 'b', 1], ['put, again', 'fails', null, 'b', 0], ['changed', 'passes', null, '', 1], ['put back', 'fails', null, 'b', 0]];
  assert(same(got, want), `a reference is read again for each check, since what the store holds under its key can change while the tag does not, and its validator comes from validatorFor by the schema's own JSON (criterion 3; ${D9}: "An LMDB reference is never remembered by its text"); got ${show(got)}, want ${show(want)}`);
});

test('CE20: once a json tag has been met, a check by it that passes parses no JSON and writes none, on the same JSON Schema node or another: what is found by the tag\'s text is the schema with its validator, ready', () => {
  const out = checkChild('no-json-work', `
    const { parse, stringify } = JSON;
    const work = { parse: 0, stringify: 0 };
    const counted = (label, json, i) => {
      const was = { ...work };
      JSON.parse = (...a) => { work.parse += 1; return parse.apply(JSON, a); };
      JSON.stringify = (...a) => { work.stringify += 1; return stringify.apply(JSON, a); };
      try { step(label, json, i); } finally { JSON.parse = parse; JSON.stringify = stringify; }
      out.work = [...(out.work || []), [label, work.parse - was.parse, work.stringify - was.stringify]];
    };
    const tag = stringify({ jsonSchema: { type: 'object', required: ['a'] } });
    counted('first', tag, 0); counted('again', tag, 0); counted('another node', tag, 1);
  `);
  assert(out.steps.every((x) => x.check.outcome === 'passes'), `guard: each check ran and passes; got ${show(out.steps.map((x) => x.check.outcome))}`);
  const [first, ...later] = out.work;
  assert(first[1] >= 1 && first[2] >= 1, `guard: the counters see the first check's parse and stringify; got ${show(first)}`);
  assert(later.length === 2 && later.every(([, p, w]) => p === 0 && w === 0), `a later check that passes parses no JSON and writes none (criterion 1; ${D9}: the lookup by the text "finds the parsed schema and its validator, with no parse and no stringify"); got [check, parses, stringifies] ${show(later)}`);
});

test('CE21: a long json tag changed in one letter, its length the same, at its start, its middle or its end: every check is by the tag as it is, and the first tag, met again, gives its first answer', () => {
  const pad = (from) => Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`field${from + i}`, { type: 'string', description: 'What this field holds, said in a sentence of a usual length.' }]));
  /** One long tag that asks for three fields, one named near its start, one at its middle and one at its end. */
  const tagOf = (start, middle, end) => JSON.stringify({ jsonSchema: { allOf: [{ required: [start] }, { properties: pad(0) }, { required: [middle] }, { properties: pad(200) }, { required: [end] }] } });
  const tags = { first: tagOf('a', 'a', 'a'), start: tagOf('b', 'a', 'a'), middle: tagOf('a', 'b', 'a'), end: tagOf('a', 'a', 'b') };
  const all = Object.values(tags);
  assert(new Set(all).size === 4 && new Set(all.map((t) => t.length)).size === 1 && tags.first.length > 25000, `guard: four different tags of one length, each about as long as word's; got ${show(all.map((t) => t.length))}`);
  const spots = ['start', 'middle', 'end'].map((k) => [...tags.first].findIndex((c, i) => tags[k][i] !== c) / tags.first.length);
  assert(spots[0] < 0.05 && spots[1] > 0.4 && spots[1] < 0.6 && spots[2] > 0.95, `guard: the changed letter is at the start, the middle and the end; got ${show(spots)}`);
  const out = checkChild('one-letter', "for (const label of ['first', 'start', 'middle', 'end', 'first']) step(label, given[label], 0);", tags);
  const got = out.steps.map((x) => [x.label, x.check.outcome, x.check.findings.map((f) => `${f.schemaPath} ${f.params.missingProperty}`).join()]);
  const want = [['first', 'passes', ''], ['start', 'fails', '#/allOf/0/required b'], ['middle', 'fails', '#/allOf/2/required b'], ['end', 'fails', '#/allOf/4/required b'], ['first', 'passes', '']];
  assert(same(got, want), `the key is the tag's text exactly as the graph holds it (criterion 3; ${D9}); got ${show(got)}, want ${show(want)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
