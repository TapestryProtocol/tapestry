'use strict';
/**
 * graph list-core-nodes: the nodes in each of a concept's eight roles, with their labels, and the roles no keyed node
 * holds (story tapestry-explorer-read #4). Its own suite (ADR graph-operations-foundation/0001 Decision 12), run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md (Decisions 2 and 10)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md
 *
 * Stack-free, over test/helpers/conceptPartsGraph.js's seed for test/helpers/graphFake.js. The hand answers stand in
 * seed.expected.coreNodes.
 *
 *   CN1  it is listed for an admin as a GET read for the owner and admins, with its inputs and refusals; /docs lists it
 *   CN2  dog's eight rows in role order, by hand, with R.NODE's facts and labels from A to Z
 *   CN3  doubled: two rows under conceptGraph, by tapestryKey, and total 9
 *   CN4  no schema: missing is ['jsonSchema']; bare: one row and the seven other roles missing
 *   CN5  odd core: a node the header points to through IS_THE_CONCEPT_FOR with no Superset label is no row; labels sort
 *        without case, then as written
 *   CN6  odd core: a node keyed {} is no row, and its role is missing
 *   CN7  the answer is { concept, pov, total, missing, coreNodes, cursor }; a row is { role, ...R.NODE, labels }
 *   CN8  pages followed to the end over role and tapestryKey give every row once; total and missing on every page
 *   CN9  a cursor belongs to its concept and its point of view
 *   CN10 refusals, and every answer validates against the declared result
 *   CN11 it only reads, and the command graph list-core-nodes prints the route's body
 *   CN12 no 64-character hex, and the catalog row
 *   CN13 two roles: one node in two roles gives a row in each, and total counts both (review round 1, Non-blocking 4)
 *
 * Review round 1 added CN13. It guards a call the build made, so it passes now.
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/list-core-nodes.js does not exist yet, and the catalog's
 * §1 has no list-core-nodes row (ADR tapestry-explorer-read/0004 Decision 2).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedParts, ROLE_ORDER, DOUBLE_KEYS } = require('../../helpers/conceptPartsGraph');

const { ROOT, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-core-nodes');

const NAME = 'list-core-nodes';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0004';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ROW_KEYS = [...NODE_KEYS, 'labels', 'role'].sort();
const ANSWER_KEYS = ['concept', 'coreNodes', 'cursor', 'light', 'missing', 'pov', 'total'];
const INPUTS = ['concept', 'cursor', 'limit', 'pov'];
const CONCEPT_IDS = ['dog', 'doubled', 'no-schema', 'bare', 'odd-core', 'two-roles'];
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
  assert(d && Array.isArray(d.coreNodes), `${id} answers { concept, pov, total, missing, coreNodes, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

/** The rows of answer `d` against concept `id`'s hand rows, in order: role, node and labels; then missing. */
function compare(label, d, seed, id) {
  const want = seed.expected.coreNodes[id];
  const idOf = new Map(Object.entries(seed.keys).map(([i, k]) => [k, i]));
  const got = d.coreNodes.map((r) => ({ role: r.role, id: idOf.get(r.tapestryKey) || r.tapestryKey, labels: r.labels }));
  assert(same(got, want.rows), `${label}: the rows in role order, then by tapestryKey, with labels from A to Z (${ADR} Decision 2); got ${show(got)}, want ${show(want.rows)}`);
  assert(same(d.missing, want.missing), `${label}: missing names the roles no keyed node holds, in ROLES order (${ADR} Decision 2, missing); got ${show(d.missing)}, want ${show(want.missing)}`);
  assert(d.total === want.rows.length, `${label}: total counts every row; got ${show(d.total)}, want ${want.rows.length}`);
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedParts();
  const file = seed.file(tmp(`${NAME}-main-`));
  const before = S.readState(file);
  const k = seed.keys;
  const all = { pov: 'everyone', limit: 200 };
  const unknown = crypto.randomUUID();
  const a = runOver(file, [
    ...CONCEPT_IDS.map((id) => get(id, { concept: k[id], ...all })),
    ...CONCEPT_IDS.map((id) => get(`${id}-owner`, { concept: k[id], limit: 200 })),
    get('doubled-2', { concept: k.doubled, pov: 'everyone', limit: 2 }),
    get('missing', { pov: 'everyone' }),
    get('unknown', { concept: unknown }),
    get('entry', { concept: k['change-entry'] }),
    get('superset', { concept: k['dog-superset'] }),
    get('element', { concept: k.rover }),
    get('malformed', { concept: 'nope' }),
    get('limit-0', { concept: k.dog, limit: 0 }),
    get('limit-201', { concept: k.dog, limit: 201 }),
    get('pov-house', { concept: k.dog, pov: 'house' }),
    get('pov-admin', { concept: k.dog, pov: ADMIN }),
    get('pov-owner-hex', { concept: k.dog, pov: OWNER, limit: 200 }),
    get('bad-cursor', { concept: k.dog, cursor: 'not-a-cursor' }),
    get('unknown-input', { concept: k.dog, role: 'superset' }),
    get('visitor', { concept: k.dog }, 'visitor'),
    get('stranger', { concept: k.dog }, 'stranger'),
    get('admin', { concept: k.dog, ...all }, 'admin'),
    get('route-cli', { concept: k.dog, pov: 'everyone' }),
    get('route-cli-refusal', { concept: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', NAME, '--concept', k.dog, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--concept', unknown] },
  ], { spy: true });
  MAIN = { a, seed, k, file, before, after: S.readState(file) };
  return MAIN;
}

/** Each chain of pages followed to a null cursor, one harness run a round. */
function follow(file, chains, max = 20) {
  const ids = Object.keys(chains);
  const pages = Object.fromEntries(ids.map((id) => [id, []]));
  const cursors = {};
  const open = new Set(ids);
  for (let round = 1; open.size && round <= max; round++) {
    const now = [...open];
    const a = runOver(file, now.map((id) => get(`${id}-${round}`, { ...chains[id], cursor: cursors[id] })));
    for (const id of now) {
      const d = ok(a, `${id}-${round}`);
      pages[id].push(d);
      if (d.cursor === null) open.delete(id);
      else cursors[id] = d.cursor;
    }
  }
  assert(open.size === 0, `each chain of pages reaches a null cursor within ${max} pages; still open: ${[...open].join(', ')}`);
  return pages;
}

test('CN1: it is listed for an admin as a GET read for the owner and admins, with inputs concept, cursor, limit and pov and list-sets\' refusals; /docs lists it; its limit, cursor and pov are reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 2); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are concept, cursor, limit and pov; got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'unknown-node:404', 'not-a-concept:409', 'unknown-pov:400', 'invalid-cursor:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, R: { limit: R.LIMIT_INPUT, cursor: R.CURSOR_INPUT, pov: R.POV_INPUT }, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its four query parameters; got ${show(x.docs)}`);
  for (const input of ['limit', 'cursor', 'pov']) assert(x.inputs[input] && x.R[input] && same(x.inputs[input].schema, x.R[input].schema), `its ${input} input is reads.js's ${input.toUpperCase()}_INPUT; got ${show(x.inputs[input])}`);
  assert(x.inputs.concept && x.inputs.concept.required === true, `concept is required (${ADR} Decision 2); got ${show(x.inputs.concept)}`);
});

test('CN2: dog lists its eight core nodes in role order, from dog to "core nodes graph for the concept of dogs", each with R.NODE\'s facts and its labels from A to Z; the core nodes graph reads ListItem, NostrEvent, TapestryNode', () => {
  const { a, seed } = main();
  const d = ok(a, 'dog');
  compare('dog\'s core nodes', d, seed, 'dog');
  assert(same(d.coreNodes.map((r) => r.role), ROLE_ORDER), `the roles in _concepts.js's ROLES order; got ${show(d.coreNodes.map((r) => r.role))}`);
  assert(d.coreNodes[0].name === 'dog' && d.coreNodes[7].name === 'core nodes graph for the concept of dogs', `the rows run from dog to "core nodes graph for the concept of dogs"; got ${show(d.coreNodes.map((r) => r.name))}`);
  assert(same(d.coreNodes[7].labels, ['ListItem', 'NostrEvent', 'TapestryNode']), `the core nodes graph's labels read ListItem, NostrEvent, TapestryNode; got ${show(d.coreNodes[7].labels)}`);
  const pp = d.coreNodes.find((r) => r.role === 'primaryProperty');
  assert(pp && pp.address === seed.addresses['dog-pp'] && pp.author === S.TA && pp.own === true && pp.name === 'primary property for the concept of dogs', `a row carries R.NODE's facts: name, address, author, own; got ${show(pp)}`);
  assert(same(ok(a, 'dog-owner').coreNodes, d.coreNodes), 'core nodes are structure: the owner reads the same rows');
});

test('CN3: doubled, with two concept graphs, lists both under conceptGraph, the lower tapestryKey first, and total reads 9 (Decision 10, case 1)', () => {
  const { a, seed } = main();
  const d = ok(a, 'doubled');
  compare('doubled\'s core nodes', d, seed, 'doubled');
  const graphs = d.coreNodes.filter((r) => r.role === 'conceptGraph').map((r) => r.tapestryKey);
  assert(same(graphs, [DOUBLE_KEYS.low, DOUBLE_KEYS.high]), `two rows under conceptGraph, by tapestryKey; got ${show(graphs)}`);
});

test('CN4: no schema lists seven rows and missing reads [\'jsonSchema\'] (B33); bare, a header alone, lists one row and the seven other roles as missing (Decision 10, case 2)', () => {
  const { a, seed } = main();
  compare('no schema\'s core nodes', ok(a, 'no-schema'), seed, 'no-schema');
  compare('bare\'s core nodes', ok(a, 'bare'), seed, 'bare');
});

test('CN5: odd core\'s header points through IS_THE_CONCEPT_FOR to a node with no Superset label, which is no row; its superset\'s labels read ListItem, marked, NostrEvent, Superset, TapestryNode (A to Z without case, then as written)', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'odd-core');
  assert(!d.coreNodes.some((r) => r.tapestryKey === k['odd-core-not-superset']), `a node the header points to through IS_THE_CONCEPT_FOR with no Superset label is no row (${ADR} Decision 2, Rows); got ${show(d.coreNodes.map((r) => r.name))}`);
  compare('odd core\'s core nodes', d, seed, 'odd-core');
});

test('CN6: odd core\'s core nodes graph is keyed {}, so it is no row, and missing reads [\'coreNodesGraph\']', () => {
  const { a } = main();
  const d = ok(a, 'odd-core');
  assert(!d.coreNodes.some((r) => r.tapestryKey === '{}' || r.role === 'coreNodesGraph'), `a node keyed {} is no row (${ADR} Decision 2, Rows); got ${show(d.coreNodes.map((r) => [r.role, r.tapestryKey]))}`);
  assert(same(d.missing, ['coreNodesGraph']), `its role holds no keyed node, so missing names it; got ${show(d.missing)}`);
});

test('CN7: the answer is { concept, pov, total, missing, coreNodes, cursor }: concept is the key asked, pov is reads.js\'s; a row is { role, ...R.NODE, labels } with role one of ROLES', () => {
  const { a, k } = main();
  const d = ok(a, 'dog');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}; got ${show(Object.keys(d))}`);
  assert(d.concept === k.dog, `concept is the tapestryKey asked; got ${show(d.concept)}`);
  assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']) && d.pov.name === 'everyone', `pov is { name, observer, cutoff, scored }; got ${show(d.pov)}`);
  assert(d.cursor === null, `one page of 200 holds them all, so the cursor is null; got ${show(d.cursor)}`);
  const shaped = CONCEPT_IDS.flatMap((id) => ok(a, id).coreNodes).filter((r) => !same(Object.keys(r).sort(), ROW_KEYS) || !ROLE_ORDER.includes(r.role) || !Array.isArray(r.labels));
  assert(shaped.length === 0, `each row is ${show(ROW_KEYS)}, in that key set and no other, its role one of ROLES; got ${show(shaped.slice(0, 2))}`);
});

test('CN8: pages of 2 and of 7, followed to the end over role and tapestryKey, give every row once in order (a cursor between doubled\'s two concept graphs included); total and missing stand on every page', () => {
  const { a, seed, k } = main();
  const first = ok(a, 'doubled-2');
  assert(first.coreNodes.length === 2 && typeof first.cursor === 'string', `limit 2 gives two rows and a cursor; got ${show({ rows: first.coreNodes.length, cursor: first.cursor })}`);
  const pages = follow(seed.file(tmp(`${NAME}-pages-`)), {
    two: { concept: k.doubled, pov: 'everyone', limit: 2 },
    seven: { concept: k.doubled, pov: 'everyone', limit: 7 },
    noSchema: { concept: k['no-schema'], pov: 'everyone', limit: 2 },
  });
  const whole = ok(a, 'doubled');
  for (const id of ['two', 'seven']) {
    const rows = pages[id].flatMap((p) => p.coreNodes);
    assert(same(rows, whole.coreNodes), `${id}: the pages give the rows one page of 200 gives, in its order (${ADR} Decision 2, Order and paging); got ${show(rows.map((r) => [r.role, r.name]))}`);
    assert(pages[id].every((p) => p.total === 9 && same(p.missing, [])), `${id}: total and missing stand on every page; got ${show(pages[id].map((p) => [p.total, p.missing]))}`);
  }
  assert(pages.seven.length === 2 && pages.seven[1].coreNodes[0].tapestryKey === DOUBLE_KEYS.high, `the page after seven rows opens on the second concept graph, the cursor between two rows of one role; got ${show(pages.seven.map((p) => p.coreNodes.map((r) => r.tapestryKey)))}`);
  assert(same(pages.noSchema.flatMap((p) => p.coreNodes), ok(a, 'no-schema').coreNodes) && pages.noSchema.every((p) => same(p.missing, ['jsonSchema'])), `no schema's pages give its rows, and missing on every page; got ${show(pages.noSchema.map((p) => p.missing))}`);
});

test('CN9: a cursor belongs to its concept and its point of view: doubled\'s is refused for dog and from the owner', () => {
  const { a, seed, k } = main();
  const cursor = ok(a, 'doubled-2').cursor;
  const b = runOver(seed.file(tmp(`${NAME}-cursor-`)), [
    get('dog', { concept: k.dog, pov: 'everyone', limit: 2, cursor }),
    get('owner', { concept: k.doubled, limit: 2, cursor }),
    get('own', { concept: k.doubled, pov: 'everyone', limit: 2, cursor }),
  ]);
  refused(b, 'dog', 400, 'invalid-cursor');
  refused(b, 'owner', 400, 'invalid-cursor');
  ok(b, 'own');
});

test('CN10: refusals as list-sets gives them, 401 and 403 from the route, an admin reads what the owner reads; every answer validates against the declared result', () => {
  const { a } = main();
  refused(a, 'missing', 400, 'missing-input', 'concept');
  refused(a, 'unknown', 404, 'unknown-node', 'concept');
  refused(a, 'entry', 404, 'unknown-node', 'concept');
  refused(a, 'superset', 409, 'not-a-concept', 'concept');
  refused(a, 'element', 409, 'not-a-concept', 'concept');
  refused(a, 'malformed', 400, 'invalid-input', 'concept');
  refused(a, 'limit-0', 400, 'invalid-input', 'limit');
  refused(a, 'limit-201', 400, 'invalid-input', 'limit');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'bad-cursor', 400, 'invalid-cursor');
  refused(a, 'unknown-input', 400, 'unknown-input', 'role');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin').coreNodes, ok(a, 'dog').coreNodes), 'an admin reads what the owner reads');
  assert(same(ok(a, 'pov-owner-hex').coreNodes, ok(a, 'dog-owner').coreNodes), 'the owner\'s pubkey as pov reads as pov owner');
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of [...CONCEPT_IDS, ...CONCEPT_IDS.map((x) => `${x}-owner`), 'doubled-2']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('CN11: it only reads: every statement a read, the graph as it was, nothing signed or published; the command graph list-core-nodes prints the route\'s body, and its refusal exits 1 and prints the route\'s', () => {
  const { a, before, after } = main();
  ok(a, 'dog');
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
});

test('CN12: list-core-nodes.js holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0004, and "At a glance" counts it among the graph reads', () => {
  needDecl();
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`concept`', '`pov?`', '`limit?`', '`cursor?`', '`coreNodes`', '`missing`', '`total`', '`pov`', '`cursor`', 'tapestry-explorer-read/0004', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 2); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('CN13: two roles\' one node points to the header through IS_THE_CONCEPT_GRAPH_FOR and IS_THE_CORE_GRAPH_FOR, so it is a row under conceptGraph and a row under coreNodesGraph; total reads 3, and the five other roles are missing', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'two-roles');
  const held = d.coreNodes.filter((r) => r.tapestryKey === k['two-roles-concept-graph']).map((r) => r.role);
  assert(same(held, ['conceptGraph', 'coreNodesGraph']), `one node in two roles gives a row in each, in ROLES order (${ADR} Decision 2, Rows: "each node that points to the header through a wiring type, under that type's role"; review round 1, Non-blocking 4); got ${show(held)}`);
  compare('two roles\' core nodes', d, seed, 'two-roles');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
