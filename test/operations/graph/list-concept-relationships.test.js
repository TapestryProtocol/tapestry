'use strict';
/**
 * graph list-concept-relationships: the relationships a concept's own graphs list and those along its class thread, each
 * once, with the graphs that list it (story tapestry-explorer-read #4). Its own suite (ADR
 * graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md (Decisions 3 and 10)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md
 *
 * Stack-free, over test/helpers/conceptPartsGraph.js's seed for test/helpers/graphFake.js. The hand answers stand in
 * seed.expected.relationships.
 *
 *   RL1  it is listed for an admin as a GET read for the owner and admins, with its inputs and refusals; /docs lists it
 *   RL2  dog's 9 rows by hand, listedBy and classThread included; the ENUMERATES into its JSON Schema is no row
 *   RL3  rows come by type, then the from end's tapestryKey, then the to end's, each by code point
 *   RL4  ends by uuid and by slug; a type by its canonical slug and by its alias; a type the reader does not know, as
 *        written
 *   RL5  an entry the graph does not hold, a slug missing from graph.nodes, a tag node's end, a keyless end and an end
 *        keyed {} make no row
 *   RL6  two lists that name one relationship give one row naming both, in X113's order; two edges give one row
 *   RL7  further graphs by name, role null, after the role graphs; a node with no graph object is no further graph; no
 *        import is followed
 *   RL8  a list that does not parse lists nothing and fails nothing
 *   RL9  thread's rows to three levels; a set the walk reaches twice gives its rows once; a set keyed {} gives no row of
 *        its own, and the rows of set D under it stand
 *   RL10 from the owner, the low peer's element is left out and leftOut counts it; from everyone, every keyed element
 *        stands and leftOut is 0
 *   RL11 an element with no key is no row
 *   RL12 the answer is { concept, pov, total, leftOut, relationships, cursor }; a row is { type, from, to, listedBy,
 *        classThread }, each end { tapestryKey, name, element }; total counts every row
 *   RL13 pages of 2, followed to the end, give every row once; total and leftOut stand on every page
 *   RL14 a cursor belongs to its concept and its point of view
 *   RL15 refusals: missing-input, unknown-node, not-a-concept, unknown-pov, invalid-cursor, malformed inputs, 401 and 403
 *   RL16 every answer validates against the declared result
 *   RL17 it only reads, and the command graph list-concept-relationships prints the route's body
 *   RL18 no 64-character hex, and the catalog row
 *   RL19 a HAS_ELEMENT a concept's own graph lists, to an element the owner leaves out, stands once with classThread
 *        false from the owner, and leftOut does not count it; from everyone classThread is true (the story's
 *        Deviations; review round 1, Non-blocking 2)
 *   RL20 a further graph named in both graph.nodes and graph.imports reads once (review round 1, Non-blocking 4)
 *   RL21 each end carries element: true for each element the class thread reaches and the point of view keeps, false
 *        for the header, its superset, its sets and every listed end that is no element (story tapestry-explorer-read
 *        #5, ADR tapestry-explorer-read/0005 Decision 6)
 *
 * Review round 1 added RL19 and RL20. Each guards a call the build made, so each passes now.
 *
 * Story tapestry-explorer-read #5 added RL21 and element to RL12's shape (plan:
 * engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md).
 * The hand rows name each end by { tapestryKey, name }, so compare() reads those two alone and RL21 checks element.
 * EXPECTED NOW for that story: RL12 and RL21 fail, since no end carries element yet (ADR tapestry-explorer-read/0005
 * Decision 6); every other test passes, as the read is built.
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/list-concept-relationships.js does not exist yet, and the
 * catalog's §1 has no list-concept-relationships row (ADR tapestry-explorer-read/0004 Decision 3).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedParts } = require('../../helpers/conceptPartsGraph');

const { ROOT, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-concept-relationships');

const NAME = 'list-concept-relationships';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0004';
const ROW_KEYS = ['classThread', 'from', 'listedBy', 'to', 'type'];
const END_KEYS = ['element', 'name', 'tapestryKey'];
const LISTED_KEYS = ['name', 'role', 'tapestryKey'];
const ANSWER_KEYS = ['concept', 'cursor', 'leftOut', 'pov', 'relationships', 'total'];
const INPUTS = ['concept', 'cursor', 'limit', 'pov'];
const ROLES = ['conceptGraph', 'coreNodesGraph', 'propertyTreeGraph'];
/** JSON with every object's keys sorted, so a comparison holds whatever order an answer writes its keys in. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Rows in the order Decision 3 gives them: by type, then the from end's tapestryKey, then the to end's. */
const order = (a, b) => byCode(a.type, b.type) || byCode(a.from.tapestryKey, b.from.tapestryKey) || byCode(a.to.tapestryKey, b.to.tapestryKey);
const said = (r) => `${r.type} from ${show(r.from && r.from.name)} to ${show(r.to && r.to.name)}`;
const idOfRow = (r) => `${r.type} ${r.from && r.from.tapestryKey} ${r.to && r.to.tapestryKey}`;

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 3)`);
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
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 3); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.relationships), `${id} answers { concept, pov, total, leftOut, relationships, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

/** An end as the hand rows name it, { tapestryKey, name }: RL21 checks element apart (ADR tapestry-explorer-read/0005 Decision 6). */
const handEnd = (e) => (e && typeof e === 'object' ? { tapestryKey: e.tapestryKey, name: e.name } : e);
/**
 * The rows of answer `d` against hand rows `want`: the same rows, in Decision 3's order, with the same listedBy and
 * classThread, each end compared on its tapestryKey and name.
 */
function compare(label, d, want) {
  const sorted = [...want].sort(order);
  const rowsGot = d.relationships.map((r) => ({ ...r, from: handEnd(r.from), to: handEnd(r.to) }));
  if (same(rowsGot, sorted)) return;
  const wrong = [];
  const got = new Map(rowsGot.map((r) => [idOfRow(r), r]));
  const wanted = new Map(sorted.map((r) => [idOfRow(r), r]));
  for (const [id, w] of wanted) {
    const g = got.get(id);
    if (!g) { wrong.push(`${said(w)} is missing`); continue; }
    if (!same(g.listedBy, w.listedBy)) wrong.push(`${said(w)}: listedBy ${show(g.listedBy)}, want ${show(w.listedBy)}`);
    if (g.classThread !== w.classThread) wrong.push(`${said(w)}: classThread ${show(g.classThread)}, want ${w.classThread}`);
    if (!same(g.from, w.from) || !same(g.to, w.to)) wrong.push(`${said(w)}: ends ${show([g.from, g.to])}, want ${show([w.from, w.to])}`);
  }
  for (const [id, g] of got) if (!wanted.has(id)) wrong.push(`${said(g)} is a row, and no hand row`);
  if (d.relationships.length !== got.size) wrong.push(`${d.relationships.length - got.size} rows repeat a type and two ends`);
  if (!wrong.length) wrong.push(`the rows are out of order: ${show(d.relationships.map(said))}`);
  assert(false, `${label} (${ADR} Decision 3): ${wrong.join('; ')}`);
}
const rowOf = (d, type, fromKey, toKey) => d.relationships.find((r) => r.type === type && r.from.tapestryKey === fromKey && r.to.tapestryKey === toKey);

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
    get('dog', { concept: k.dog, ...all }),
    get('dog-owner', { concept: k.dog, limit: 200 }),
    get('graphs', { concept: k.graphs, ...all }),
    get('graphs-owner', { concept: k.graphs, limit: 200 }),
    get('torn', { concept: k.torn, ...all }),
    get('thread', { concept: k.thread, ...all }),
    get('thread-owner', { concept: k.thread, limit: 200 }),
    get('thread-default', { concept: k.thread }),
    get('bare', { concept: k.bare, ...all }),
    get('listed-thread', { concept: k['listed-thread'], ...all }),
    get('listed-thread-owner', { concept: k['listed-thread'], limit: 200 }),
    get('two-roles', { concept: k['two-roles'], ...all }),
    get('thread-2', { concept: k.thread, pov: 'everyone', limit: 2 }),
    get('missing', { pov: 'everyone' }),
    get('unknown', { concept: unknown }),
    get('entry', { concept: k['change-entry'] }),
    get('superset', { concept: k['thread-superset'] }),
    get('set', { concept: k['thread-set-a'] }),
    get('element', { concept: k.rover }),
    get('malformed', { concept: 'nope' }),
    get('limit-0', { concept: k.dog, limit: 0 }),
    get('limit-201', { concept: k.dog, limit: 201 }),
    get('pov-house', { concept: k.dog, pov: 'house' }),
    get('pov-admin', { concept: k.dog, pov: ADMIN }),
    get('pov-owner-hex', { concept: k.thread, pov: OWNER, limit: 200 }),
    get('bad-cursor', { concept: k.dog, cursor: 'not-a-cursor' }),
    get('unknown-input', { concept: k.dog, type: 'HAS_ELEMENT' }),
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

test('RL1: it is listed for an admin as a GET read for the owner and admins, with inputs concept, cursor, limit and pov and list-sets\' refusals; /docs lists it; its limit, cursor and pov are reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 3); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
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
  assert(x.inputs.concept && x.inputs.concept.required === true, `concept is required (${ADR} Decision 3); got ${show(x.inputs.concept)}`);
});

test('RL2: dog has 9 rows: IS_THE_CONCEPT_FOR listed by the concept graph and the core nodes graph, along the class thread; IS_A_PROPERTY_OF listed by the property tree graph; six listed by the core nodes graph; HAS_ELEMENT to Rover along the class thread alone; the ENUMERATES from dog breeds is no row', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'dog');
  compare('dog\'s rows from everyone', d, seed.expected.relationships.dog);
  compare('dog\'s rows from the owner', ok(a, 'dog-owner'), seed.expected.relationships.dog);
  assert(d.total === 9 && d.leftOut === 0, `dog's total is 9 and leftOut 0; got ${show({ total: d.total, leftOut: d.leftOut })}`);
  assert(!d.relationships.some((r) => r.type === 'ENUMERATES' || r.from.tapestryKey === k['dog-breed-superset']), `no list of dog's names the ENUMERATES from the superset of dog breeds, so it is no row; got ${show(d.relationships.map(said))}`);
});

test('RL3: rows come by type, then the from end\'s tapestryKey, then the to end\'s, each by code point', () => {
  const { a } = main();
  for (const id of ['dog', 'graphs', 'thread']) {
    const rows = ok(a, id).relationships;
    assert(same(rows.map(idOfRow), [...rows].sort(order).map(idOfRow)), `${id}: rows by type, from and to (${ADR} Decision 3, Order and paging); got ${show(rows.map(said))}`);
  }
});

test('RL4: an entry\'s ends by uuid and by slug through its own graph\'s graph.nodes; CLASS_THREAD_INITIATION and IS_THE_CONCEPT_FOR name one type, as do PROPERTY_MEMBERSHIP and IS_A_PROPERTY_OF; ZZ_CUSTOM, a type the reader does not know, stands as written', () => {
  const { a, k } = main();
  const d = ok(a, 'graphs');
  const core = { role: 'coreNodesGraph', tapestryKey: k['graphs-core-graph'], name: 'core nodes graph for the concept of graphs' };
  const zz = rowOf(d, 'ZZ_CUSTOM', k['graph-node-one'], k['graph-node-two']);
  assert(zz && same(zz.listedBy, [core]), `the entry whose ends hold uuid gives ZZ_CUSTOM from graph node one to graph node two, listed by the core nodes graph; got ${show(zz)}`);
  const refs = rowOf(d, 'REFERENCES', k['graph-node-one'], k['graph-node-two']);
  assert(refs && same(refs.listedBy, [core]), `the entry whose ends hold slugs gives REFERENCES from graph node one to graph node two; got ${show(refs)}`);
  const init = rowOf(d, 'IS_THE_CONCEPT_FOR', k.graphs, k['graphs-superset']);
  assert(init && init.listedBy.map((g) => g.role).join(',') === 'conceptGraph,coreNodesGraph', `the core nodes graph's CLASS_THREAD_INITIATION and the concept graph's IS_THE_CONCEPT_FOR name one row, by relName; got ${show(init)}`);
  const member = rowOf(d, 'IS_A_PROPERTY_OF', k['graphs-pp'], k['graphs-schema']);
  assert(member && member.listedBy.map((g) => g.role).join(',') === 'conceptGraph,propertyTreeGraph', `the concept graph's PROPERTY_MEMBERSHIP and the property tree graph's IS_A_PROPERTY_OF name one row; got ${show(member)}`);
  assert(!d.relationships.some((r) => /^(CLASS_THREAD_|PROPERTY_MEMBERSHIP|CORE_NODE_)/.test(r.type)), `a row's type is the name the graph holds; got ${show(d.relationships.map((r) => r.type))}`);
});

test('RL5: an entry the graph does not hold (ZZ_CUSTOM from two to one), a slug missing from graph.nodes, an end that is a tag node, an end with no key and an end keyed {} each make no row', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'graphs');
  const wrong = [];
  if (rowOf(d, 'ZZ_CUSTOM', k['graph-node-two'], k['graph-node-one'])) wrong.push('ZZ_CUSTOM from graph node two to graph node one, which no edge holds');
  if (d.relationships.some((r) => r.type === 'HAS_TAG' || r.to.tapestryKey === k['graphs-tag'])) wrong.push('the entry to the tag node');
  if (d.relationships.some((r) => r.from.tapestryKey === null || r.to.tapestryKey === null || r.from.tapestryKey === '{}' || r.to.tapestryKey === '{}')) wrong.push('an end with no key, or keyed {}');
  if (d.relationships.filter((r) => r.type === 'ZZ_CUSTOM').length !== 1) wrong.push(`ZZ_CUSTOM rows: ${show(d.relationships.filter((r) => r.type === 'ZZ_CUSTOM').map(said))}`);
  assert(wrong.length === 0, `an entry is a row only when the graph holds a keyed node at each address and an edge of its type, neither end a tag node or a change entry (${ADR} Decision 3, Listed rows): ${wrong.join('; ')}`);
  compare('graphs\' rows', d, seed.expected.relationships.graphs);
});

test('RL6: a relationship two lists name is one row, listedBy in X113\'s order (the concept graph, the core nodes graph, the property tree graph); two REFERENCES edges from graph node one to graph node two give one row', () => {
  const { a, k } = main();
  const d = ok(a, 'graphs');
  for (const [type, from, to, roles] of [
    ['IS_THE_CONCEPT_FOR', 'graphs', 'graphs-superset', ['conceptGraph', 'coreNodesGraph']],
    ['IS_A_PROPERTY_OF', 'graphs-pp', 'graphs-schema', ['conceptGraph', 'propertyTreeGraph']],
  ]) {
    const found = d.relationships.filter((r) => r.type === type && r.from.tapestryKey === k[from] && r.to.tapestryKey === k[to]);
    assert(found.length === 1 && same(found[0].listedBy.map((g) => g.role), roles), `${type} from ${from} to ${to} is one row listed by ${roles.join(' then ')} (${ADR} Decision 3, One row for each relationship); got ${show(found)}`);
    assert(found[0].listedBy.every((g) => ROLES.includes(g.role) && g.tapestryKey === k[`graphs-${{ conceptGraph: 'concept-graph', coreNodesGraph: 'core-graph', propertyTreeGraph: 'tree' }[g.role]}`]), `each listedBy names its graph's tapestryKey; got ${show(found[0].listedBy)}`);
  }
  const refs = d.relationships.filter((r) => r.type === 'REFERENCES' && r.from.tapestryKey === k['graph-node-one'] && r.to.tapestryKey === k['graph-node-two']);
  assert(refs.length === 1, `two edges of one type between the same two nodes make one row; got ${refs.length}`);
});

test('RL7: alpha graph (named by the core nodes graph\'s imports) and beta graph (named by its graph.nodes) each list REFERENCES from two to one: one row, listedBy alpha graph then beta graph, each with role null; plain node is no graph; gamma graph, imported by beta graph and by the concept graph, is never read', () => {
  const { a, k } = main();
  const d = ok(a, 'graphs');
  const row = rowOf(d, 'REFERENCES', k['graph-node-two'], k['graph-node-one']);
  const want = [{ role: null, tapestryKey: k['alpha-graph'], name: 'alpha graph' }, { role: null, tapestryKey: k['beta-graph'], name: 'beta graph' }];
  assert(row && same(row.listedBy, want), `further graphs by name from A to Z, role null, each read through its own graph.nodes (${ADR} Decision 3, The concept's own graphs); got ${show(row)}`);
  assert(!d.relationships.some((r) => r.type === 'AUTHORS'), `the read follows no import further, so gamma graph's AUTHORS is no row; got ${show(d.relationships.map(said))}`);
  const named = new Set(d.relationships.flatMap((r) => r.listedBy.map((g) => g.tapestryKey)));
  assert(!named.has(k['plain-node']) && !named.has(k['gamma-graph']), `plain node holds no graph object and gamma graph is no further graph; listedBy names ${show([...named])}`);
  for (const r of d.relationships) {
    const roles = r.listedBy.map((g) => g.role);
    const firstNull = roles.indexOf(null);
    assert(firstNull === -1 || roles.slice(firstNull).every((x) => x === null), `${said(r)}: further graphs come after the role graphs; got ${show(roles)}`);
  }
});

test('RL8: torn\'s property tree graph holds JSON that does not parse: the read answers 200 with the 7 rows its other lists give, and no IS_A_PROPERTY_OF row', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'torn');
  compare('torn\'s rows', d, seed.expected.relationships.torn);
  assert(!d.relationships.some((r) => r.listedBy.some((g) => g.tapestryKey === k['torn-tree'])), `a graph whose JSON does not parse lists no row and fails nothing (test plan, choice 3); got ${show(d.relationships.map(said))}`);
});

test('RL9: thread\'s rows reach set C, three levels down; set B, reached twice, gives its rows once; the set keyed {} gives no row of its own, and set D\'s element under it stands', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'thread');
  compare('thread\'s rows from everyone', d, seed.expected.relationships.thread.everyone);
  assert(d.relationships.every((r) => r.classThread === true && r.listedBy.length === 0), `thread has no graphs, so every row is along the class thread alone; got ${show(d.relationships.filter((r) => !r.classThread || r.listedBy.length))}`);
  assert(rowOf(d, 'HAS_ELEMENT', k['thread-set-d'], k['thread-element-d']), `set D sits under the set keyed {}, and its element's row stands (test plan, choice 1); got ${show(d.relationships.map(said))}`);
});

test('RL10: from the owner, the low peer\'s element in set C is left out and leftOut reads 1; from everyone, every keyed element stands and leftOut reads 0', () => {
  const { a, seed, k } = main();
  const want = seed.expected.relationships.thread;
  const everyone = ok(a, 'thread');
  assert(everyone.leftOut === want.leftOut.everyone && everyone.total === want.everyone.length, `from everyone: leftOut 0 and total ${want.everyone.length}; got ${show({ leftOut: everyone.leftOut, total: everyone.total })}`);
  const kept = want.everyone.filter((r) => !want.ownerLeavesOut.some((id) => r.to.tapestryKey === k[id]));
  for (const id of ['thread-owner', 'thread-default', 'pov-owner-hex']) {
    const d = ok(a, id);
    compare(`${id}: thread's rows from the owner`, d, kept);
    assert(d.leftOut === want.leftOut.owner && d.total === kept.length, `${id}: leftOut counts the HAS_ELEMENT rows the point of view leaves out (${ADR} Decision 3, The answer); got ${show({ leftOut: d.leftOut, total: d.total })}`);
  }
  assert(ok(a, 'graphs-owner').leftOut === 0 && ok(a, 'dog-owner').leftOut === 0, 'a concept with no element the owner leaves out reads leftOut 0');
});

test('RL11: an element with no key is no row: set A\'s rows are its element A and set B', () => {
  const { a, k } = main();
  const d = ok(a, 'thread');
  const fromA = d.relationships.filter((r) => r.from.tapestryKey === k['thread-set-a']).map((r) => r.to.tapestryKey).sort();
  assert(same(fromA, [k['thread-element-a'], k['thread-set-b']].sort()), `set A's rows run to element A and set B alone (${ADR} Decision 3, Class thread rows: each keyed element); got ${show(d.relationships.filter((r) => r.from.tapestryKey === k['thread-set-a']).map(said))}`);
});

test('RL12: the answer is { concept, pov, total, leftOut, relationships, cursor }; a row is { type, from, to, listedBy, classThread }, each end { tapestryKey, name, element }, each listedBy { role, tapestryKey, name }; total counts every row; a header alone has its rows none and total 0', () => {
  const { a, k } = main();
  const d = ok(a, 'graphs');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}; got ${show(Object.keys(d))}`);
  assert(d.concept === k.graphs, `concept is the tapestryKey asked; got ${show(d.concept)}`);
  assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']) && d.pov.name === 'everyone', `pov is { name, observer, cutoff, scored }; got ${show(d.pov)}`);
  assert(d.total === d.relationships.length && d.cursor === null, `one page of 200 holds every row, total counts them and the cursor is null; got ${show({ total: d.total, rows: d.relationships.length, cursor: d.cursor })}`);
  const bad = ['dog', 'graphs', 'torn', 'thread', 'thread-owner'].flatMap((id) => ok(a, id).relationships).filter((r) => !same(Object.keys(r).sort(), ROW_KEYS)
    || !same(Object.keys(r.from).sort(), END_KEYS) || !same(Object.keys(r.to).sort(), END_KEYS) || typeof r.from.element !== 'boolean' || typeof r.to.element !== 'boolean'
    || typeof r.classThread !== 'boolean' || typeof r.type !== 'string'
    || !Array.isArray(r.listedBy) || r.listedBy.some((g) => !same(Object.keys(g).sort(), LISTED_KEYS) || !(g.role === null || ROLES.includes(g.role))));
  assert(bad.length === 0, `each row has that shape and no other key, each end's element a boolean (ADR tapestry-explorer-read/0005 Decision 6); got ${show(bad.slice(0, 2))}`);
  const bare = ok(a, 'bare');
  assert(bare.relationships.length === 0 && bare.total === 0 && bare.leftOut === 0 && bare.cursor === null, `a header with no superset and no graph has no rows; got ${show(bare)}`);
});

test('RL13: pages of 2, followed to the end, give every row once in order; total and leftOut stand on every page, the whole list built on each', () => {
  const { a, seed, k } = main();
  const first = ok(a, 'thread-2');
  assert(first.relationships.length === 2 && typeof first.cursor === 'string', `limit 2 gives two rows and a cursor; got ${show({ rows: first.relationships.length, cursor: first.cursor })}`);
  const pages = follow(seed.file(tmp(`${NAME}-pages-`)), {
    thread: { concept: k.thread, pov: 'everyone', limit: 2 },
    threadOwner: { concept: k.thread, limit: 2 },
    graphs: { concept: k.graphs, pov: 'everyone', limit: 2 },
  });
  for (const [id, whole] of [['thread', 'thread'], ['threadOwner', 'thread-owner'], ['graphs', 'graphs']]) {
    const one = ok(a, whole);
    const rows = pages[id].flatMap((p) => p.relationships);
    assert(same(rows, one.relationships), `${whole}: the pages give the rows one page of 200 gives, in its order (${ADR} Decision 3, Order and paging); got ${show(rows.map(said))}`);
    assert(pages[id].every((p) => p.total === one.total && p.leftOut === one.leftOut && p.relationships.length <= 2), `${whole}: total and leftOut on every page; got ${show(pages[id].map((p) => [p.total, p.leftOut]))}`);
  }
});

test('RL14: a cursor belongs to its concept and its point of view: thread\'s is refused for graphs and from the owner', () => {
  const { a, seed, k } = main();
  const cursor = ok(a, 'thread-2').cursor;
  const b = runOver(seed.file(tmp(`${NAME}-cursor-`)), [
    get('graphs', { concept: k.graphs, pov: 'everyone', limit: 2, cursor }),
    get('owner', { concept: k.thread, limit: 2, cursor }),
    get('own', { concept: k.thread, pov: 'everyone', limit: 2, cursor }),
  ]);
  refused(b, 'graphs', 400, 'invalid-cursor');
  refused(b, 'owner', 400, 'invalid-cursor');
  ok(b, 'own');
});

test('RL15: refusals: no concept is missing-input; a key no node has (a change entry\'s too) is unknown-node; a superset, a set or an element is not-a-concept; malformed keys, limits and povs; unknown inputs; a visitor gets 401 and a stranger 403; an admin reads what the owner reads', () => {
  const { a } = main();
  refused(a, 'missing', 400, 'missing-input', 'concept');
  refused(a, 'unknown', 404, 'unknown-node', 'concept');
  refused(a, 'entry', 404, 'unknown-node', 'concept');
  refused(a, 'superset', 409, 'not-a-concept', 'concept');
  refused(a, 'set', 409, 'not-a-concept', 'concept');
  refused(a, 'element', 409, 'not-a-concept', 'concept');
  refused(a, 'malformed', 400, 'invalid-input', 'concept');
  refused(a, 'limit-0', 400, 'invalid-input', 'limit');
  refused(a, 'limit-201', 400, 'invalid-input', 'limit');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'bad-cursor', 400, 'invalid-cursor');
  refused(a, 'unknown-input', 400, 'unknown-input', 'type');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin').relationships, ok(a, 'dog').relationships), 'an admin reads what the owner reads');
});

test('RL16: every answer validates against the declared result', () => {
  needDecl();
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const { a } = main();
  for (const id of ['dog', 'dog-owner', 'graphs', 'graphs-owner', 'torn', 'thread', 'thread-owner', 'bare', 'thread-2']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('RL17: it only reads: every statement a read, the graph as it was, nothing signed or published; the command graph list-concept-relationships prints the route\'s body, and its refusal exits 1 and prints the route\'s', () => {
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

test('RL18: list-concept-relationships.js holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0004, and "At a glance" counts it among the graph reads', () => {
  needDecl();
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`concept`', '`pov?`', '`limit?`', '`cursor?`', '`relationships`', '`leftOut`', '`total`', '`pov`', '`cursor`', 'tapestry-explorer-read/0004', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 3); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('RL19: listed thread\'s concept graph lists set C\'s HAS_ELEMENT to the low peer\'s element, which the owner leaves out: from the owner it stands once, listed by that concept graph, with classThread false, and leftOut does not count it, where thread, which lists it nowhere, leaves it out and counts it; from everyone it stands once with classThread true', () => {
  const { a, seed, k } = main();
  const want = seed.expected.relationships['listed-thread'];
  const listed = [{ role: 'conceptGraph', tapestryKey: k['listed-thread-concept-graph'], name: 'concept graph for the concept of listed threads' }];
  const low = (d) => d.relationships.filter((r) => r.type === 'HAS_ELEMENT' && r.from.tapestryKey === k['thread-set-c'] && r.to.tapestryKey === k['thread-low-element']);
  const why = `a HAS_ELEMENT the point of view leaves out still stands as a row when a graph lists it, with classThread false, and leftOut counts only those that make no row (the story's Deviations; ${ADR} Decision 3; review round 1, Non-blocking 2)`;
  // The owner's point of view does leave this element out: thread, whose graphs list nothing, shows no row and counts it.
  const thread = ok(a, 'thread-owner');
  assert(low(thread).length === 0 && thread.leftOut === 1, `RL19: from the owner, thread leaves the low peer's element out and leftOut reads 1; got ${show({ rows: low(thread).map(said), leftOut: thread.leftOut })}`);
  const owner = ok(a, 'listed-thread-owner');
  const ownRows = low(owner);
  assert(ownRows.length === 1 && ownRows[0].classThread === false && same(ownRows[0].listedBy, listed), `RL19: from the owner, set C's HAS_ELEMENT to the low peer's element stands once, listed by the concept graph, with classThread false: ${why}; got ${show(ownRows)}`);
  assert(owner.leftOut === want.leftOut.owner && owner.total === want.owner.length, `RL19: from the owner, leftOut reads 0, since the left-out element's HAS_ELEMENT makes a row, and total reads ${want.owner.length}: ${why}; got ${show({ leftOut: owner.leftOut, total: owner.total })}`);
  compare('listed thread\'s rows from the owner', owner, want.owner);
  const everyone = ok(a, 'listed-thread');
  const allRows = low(everyone);
  assert(allRows.length === 1 && allRows[0].classThread === true && same(allRows[0].listedBy, listed) && everyone.leftOut === want.leftOut.everyone, `RL19: from everyone, that HAS_ELEMENT stands once, listed by the concept graph, with classThread true, and leftOut reads 0; got ${show({ rows: allRows, leftOut: everyone.leftOut })}`);
  compare('listed thread\'s rows from everyone', everyone, want.everyone);
});

test('RL20: two roles\' one node is its concept graph and its core nodes graph, and names delta graph in both graph.nodes and graph.imports: delta graph reads once, so its AUTHORS from graph node one to graph node two is one row listed by delta graph once, role null', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'two-roles');
  const row = rowOf(d, 'AUTHORS', k['graph-node-one'], k['graph-node-two']);
  const delta = row ? row.listedBy.filter((g) => g.tapestryKey === k['delta-graph']) : [];
  assert(row && delta.length === 1 && same(row.listedBy, [{ role: null, tapestryKey: k['delta-graph'], name: 'delta graph' }]), `RL20: a further graph named in both graph.nodes and graph.imports is one further graph, so listedBy names it once (${ADR} Decision 3, The concept's own graphs; review round 1, Non-blocking 4); got ${show(row)}`);
  compare('two roles\' rows', d, seed.expected.relationships['two-roles']);
});

test('RL21: each end carries element: true for each element the class thread reaches and the point of view keeps (Rover in dog; thread\'s six elements), false for the header, its superset, its sets and every listed end that is no element (graph node one and two); the low peer\'s element, listed by listed thread\'s concept graph, is false from the owner, who leaves it out, and true from everyone', () => {
  const { a, k } = main();
  const why = 'whether the class thread\'s rows reach that node as an element the point of view keeps (ADR tapestry-explorer-read/0005 Decision 6)';
  const threadElements = ['thread-top-element', 'thread-element-a', 'thread-element-b', 'thread-element-c', 'thread-low-element', 'thread-element-d'];
  const cases = [
    ['dog', ['rover']],
    ['graphs', []],
    ['thread', threadElements],
    ['thread-owner', threadElements.filter((id) => id !== 'thread-low-element')],
    ['listed-thread', ['thread-element-c', 'thread-low-element']],
    ['listed-thread-owner', ['thread-element-c']],
  ];
  const idOf = new Map(Object.entries(k).map(([id, key]) => [key, id]));
  for (const [id, elements] of cases) {
    const d = ok(a, id);
    const keys = new Set(elements.map((e) => k[e]));
    const wrong = [];
    for (const r of d.relationships) {
      for (const end of [r.from, r.to]) {
        const want = keys.has(end.tapestryKey);
        if (end.element !== want) wrong.push(`${idOf.get(end.tapestryKey) || end.tapestryKey} (${said(r)}): ${show(end.element)}, want ${want}`);
      }
    }
    assert(!wrong.length, `${id}: each end's element is ${why}: ${wrong.slice(0, 6).join('; ')}${wrong.length > 6 ? `; and ${wrong.length - 6} more` : ''}`);
    const reached = new Set(d.relationships.flatMap((r) => [r.from, r.to]).filter((e) => e.element === true).map((e) => e.tapestryKey));
    const unseen = elements.filter((e) => !reached.has(k[e]));
    assert(!unseen.length, `${id}: each element stands as an end with element true; ${show(unseen)} never does`);
  }
  const low = (id) => ok(a, id).relationships.filter((r) => r.to.tapestryKey === k['thread-low-element']).map((r) => r.to.element);
  assert(same(low('listed-thread-owner'), [false]) && same(low('listed-thread'), [true]), `the low peer's element, on a listed row, is no element from the owner, who leaves it out, and an element from everyone: ${why}; got ${show({ owner: low('listed-thread-owner'), everyone: low('listed-thread') })}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
