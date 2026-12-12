'use strict';
/**
 * graph list-labels: each stored label some row of graph list-nodes carries, with the number of rows that carry it,
 * from a point of view, not paged (story tapestry-explorer-nodes #1). Its own suite (ADR graph-operations-foundation/0001
 * Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md
 *          (Decision 6)
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.test-plan.md (LB1-LB6)
 *
 * Stack-free. Every request goes through test/helpers/operationsHarness.js, with the real central check and the real
 * catalog, over the graph test/helpers/nodesTableGraph.js seeds (the same graph as list-nodes.test.js), every statement
 * run by test/helpers/cypherEngine.js, which runs CALL db.labels() for this story. The harness adds no installed-firmware
 * list (firmwareList false). The seed's header holds the table of every node; its hand answer counts each label from
 * everyone and from the owner.
 *
 *   LB1 listed for an admin as a GET read for the owner and admins, with pov alone (reads.js's POV_INPUT) and its
 *       refusals; /docs lists pov; the answer's pov is reads.js's
 *   LB2 from everyone, each label's count is the hand answer's, A to Z without case, then as written; TapestryNode's
 *       count is list-nodes' total; each label's count is list-nodes' total with that label alone; a label only keyless
 *       nodes carry is absent
 *   LB3 from the owner, the other author's node is left out of every count it carries, and of no other; with no pov the
 *       read is from the owner
 *   LB4 refusals: unknown-pov, unknown-input for cursor and for limit, 401 and 403; an admin reads what the owner reads
 *   LB5 the answer validates against the declared result; it only reads and signs nothing; its file holds no 64-character
 *       hex; its description says it is not paged
 *   LB6 the catalog's §1 row cites tapestry-explorer-nodes/0001 and says Built, and "At a glance" counts it; the command
 *       graph list-labels --pov everyone prints the route's body, its refusal included
 *
 * ADR Amendment 3 (2026-12-12, after staging): the answer gains bound and stored, which LB2 reads, and on a graph of
 * more than 50,000 TapestryNodes the counts are Neo4j's own (nodesTableGraph.js's opts.tapestryNodes pads the seed):
 *   LB7  a large graph: stored true, every label a node carries with its stored count, from both points of view, and
 *        only CALL db.labels(), stored counts and the owner's probe sent
 *   LB8  exactly 50,000 is not large: Decision 6's counts; the small graph answers stored false and bound 50,000
 *   LB9  the declaration, the catalog and one source for the bound
 *
 * EXPECTED NOW: every test fails at its first step, which checks that src/operations/catalog/graph/list-labels.js exists
 * (ADR Decision 6), before any request is sent; LB6 checks the catalog after that.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedNodes, stored } = require('../../helpers/nodesTableGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-labels');

const NAME = 'list-labels';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const NODES_ROUTE = '/api/tapestry/graph/list-nodes';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-nodes/0001';
/** The seed's labels that only its keyless nodes carry: no row of list-nodes, so no label here (Decision 6). */
const KEYLESS_ONLY = 'LegacyNode';

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 6)`);
}

const get = (id, query = '', caller = 'owner', route = ROUTE) => ({ id, method: 'GET', url: query ? `${route}?${query}` : route, caller });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 6); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.labels), `${id} answers { pov, labels: [{ label, count }] } (${ADR} Decision 6); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
/** list-nodes' answer for `id`, which LB2 compares the counts with: list-nodes is this story's too. */
function nodesTotal(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.data && typeof x.body.data.total === 'number', `${id}: graph list-nodes answers its total, which list-labels' counts must equal (${ADR} Decisions 1 and 6); got ${x.status} ${show(x.body).slice(0, 300)}`);
  return x.body.data.total;
}

// ── MAIN: one seeded graph, every request the tests read, the command, with the spy ──
let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedNodes();
  const file = seed.file(tmp(`${NAME}-main-`));
  const before = S.readState(file);
  const labels = seed.expected.counts.everyone.map((x) => x.label);
  const r = S.runHarness({ spy: true, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [
    get('everyone', 'pov=everyone'),
    get('owner', 'pov=owner'),
    get('default'),
    get('pov-admin', `pov=${ADMIN}`),
    get('cursor', 'cursor=abc'),
    get('limit', 'limit=5'),
    get('visitor', 'pov=everyone', 'visitor'),
    get('stranger', 'pov=everyone', 'stranger'),
    get('admin', 'pov=everyone', 'admin'),
    get('nodes-all', 'pov=everyone&limit=1', 'owner', NODES_ROUTE),
    get('nodes-all-owner', 'pov=owner&limit=1', 'owner', NODES_ROUTE),
    ...labels.map((l) => get(`nodes-${l}`, `pov=everyone&limit=1&labels=${l}`, 'owner', NODES_ROUTE)),
    get('route-cli', 'pov=everyone'),
    get('route-cli-refusal', `pov=${ADMIN}`),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], cli: [
    { id: 'cli', argv: ['graph', NAME, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--pov', ADMIN] },
  ] }] }, { dir: tmp(`${NAME}-run-`) });
  MAIN = { a: S.answered(r), seed, file, before, after: S.readState(file), labels };
  return MAIN;
}

let DECLARED = null;
function declared() {
  needDecl();
  if (DECLARED) return DECLARED;
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const pick = (r) => r && { code: r.code, status: r.status };
    process.stdout.write('RESULT:' + JSON.stringify({
      inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result, description: d.description,
      docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null,
      R: { pov: R.POV_INPUT, POV: R.POV, unknownPov: pick(R.UNKNOWN_POV) },
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  assert(x, `the declaration and reads.js load in a child; ${(child.stderr || '').slice(-600)}`);
  DECLARED = x;
  return x;
}

test('LB1: it is listed for an admin as a GET read for the owner and admins, with pov alone, reads.js\'s POV_INPUT, and its refusals; /docs lists pov; the answer\'s pov is reads.js\'s', () => {
  const { a } = main();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 6); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}, as tapestry graph ${NAME} (${ADR} Decision 6); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(Object.keys(e.inputs).join() === 'pov', `its one input is pov: no limit and no cursor, since it is not paged (${ADR} Decision 6); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['unknown-pov:400', 'unknown-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c} (plan LB1); got ${show(codes)}`);
  }
  const x = declared();
  assert(show(x.docs) === show(['pov']), `/docs has GET ${ROUTE} with its one query parameter, pov; got ${show(x.docs)}`);
  assert(x.inputs.pov && x.R.pov && show(x.inputs.pov.schema) === show(x.R.pov.schema), `its pov input is reads.js's POV_INPUT; got ${show(x.inputs.pov)}`);
  assert(x.R.unknownPov && x.refusals.some((r) => r && r.code === x.R.unknownPov.code && r.status === x.R.unknownPov.status), `it declares reads.js's ${show(x.R.unknownPov)}; got ${show(x.refusals)}`);
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && show(props.pov) === show(x.R.POV), `its answer's pov is reads.js's POV; got ${show(props.pov)}`);
});

test('LB2: from everyone, each label\'s count is the hand answer\'s, A to Z without case, then as written; TapestryNode\'s count is list-nodes\' total; each label\'s count is list-nodes\' total with that label alone; a label only keyless nodes carry is absent', () => {
  const { a, seed, labels } = main();
  const d = ok(a, 'everyone');
  assert(Object.keys(d).sort().join() === 'bound,labels,pov,stored', `the answer is { pov, labels, bound, stored }, and no other key (${ADR} Decision 6, Amendment 3); got ${show(Object.keys(d))}`);
  assert(d.labels.every((x) => x && Object.keys(x).sort().join() === 'count,label' && typeof x.label === 'string' && Number.isInteger(x.count) && x.count > 0), `each item is { label, count }, a count above 0; got ${show(d.labels)}`);
  const names = d.labels.map((x) => x.label);
  assert(show(names) === show([...names].sort(labelOrder)), `the labels go A to Z without case, then as written (${ADR} Decision 6); got ${show(names)}`);
  assert(show(d.labels) === show(seed.expected.counts.everyone), `each label some row carries, with the number of rows that carry it (${ADR} Decision 6): got ${show(d.labels)}, want ${show(seed.expected.counts.everyone)}`);
  assert(!names.includes(KEYLESS_ONLY), `${KEYLESS_ONLY}, which only nodes keyed '', keyed '{}' or with no key carry, is no label here: those nodes are no row of list-nodes (${ADR} Decisions 1 and 6); got ${show(names)}`);
  const tn = d.labels.find((x) => x.label === 'TapestryNode');
  const total = nodesTotal(a, 'nodes-all');
  assert(tn && tn.count === total, `TapestryNode's count is list-nodes' total with no labels, ${total}: the rows list-labels counts are list-nodes' rows (plan, "The rows it counts"); got ${show(tn)}`);
  const differ = labels.filter((l) => (d.labels.find((x) => x.label === l) || {}).count !== nodesTotal(a, `nodes-${l}`));
  assert(differ.length === 0, `each label's count is list-nodes' total with that label alone (plan LB2): ${differ.map((l) => `${l} counts ${show((d.labels.find((x) => x.label === l) || {}).count)}, list-nodes totals ${nodesTotal(a, `nodes-${l}`)}`).join('; ')}`);
});

test('LB3: from the owner, the other author\'s node is left out of every count it carries (ListItem, NostrEvent, TapestryNode) and of no other; pov is echoed; with no pov the read is from the owner', () => {
  const { a, seed } = main();
  const owner = ok(a, 'owner');
  const everyone = ok(a, 'everyone');
  assert(owner.pov && owner.pov.name === 'owner' && everyone.pov && everyone.pov.name === 'everyone', `pov is echoed as reads.js's POV; got ${show(owner.pov)} and ${show(everyone.pov)}`);
  assert(show(owner.labels) === show(seed.expected.counts.owner), `from the owner, "their note", by an author the owner's web of trust doesn't score, is left out of the counts of ListItem, NostrEvent and TapestryNode, and every other count is everyone's (${ADR} Decision 6, R.trust): got ${show(owner.labels)}, want ${show(seed.expected.counts.owner)}`);
  const tn = owner.labels.find((x) => x.label === 'TapestryNode');
  const total = nodesTotal(a, 'nodes-all-owner');
  assert(tn && tn.count === total, `from the owner, TapestryNode's count is list-nodes' total from the owner, ${total}; got ${show(tn)}`);
  assert(show(ok(a, 'default')) === show(owner), 'with no pov the read is from the owner (R.POV_INPUT\'s default)');
});

test('LB4: refusals: an admin\'s hex is unknown-pov; cursor and limit are unknown-input, since it is not paged; a visitor gets 401 and a stranger 403; an admin reads what the owner reads', () => {
  const { a } = main();
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'cursor', 400, 'unknown-input', 'cursor');
  refused(a, 'limit', 400, 'unknown-input', 'limit');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin')) === show(ok(a, 'everyone')), 'an admin reads what the owner reads');
});

test('LB5: the answer validates against the declared result; it only reads and signs nothing; its file holds no 64-character hex; its description says it is not paged', () => {
  const { a, before, after } = main();
  const x = declared();
  const schema = x.result && x.result.schema;
  assert(schema && schema.properties && schema.properties.pov && schema.properties.labels, `the declared result describes pov and labels; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ['everyone', 'owner', 'route-cli']) assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `the reads open no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  assert(show({ nodes: after.nodes, rels: after.rels }) === show({ nodes: before.nodes, rels: before.rels }), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  const src = fs.readFileSync(DECL, 'utf8');
  assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${NAME}.js holds no 64-character hex (never hardcode the assistant key)`);
  assert(typeof x.description === 'string' && /\b(not|no|never|isn't|without)\b[^.]{0,40}\bpag(e|ed|es|ing)\b|\bunpaged\b|holds them all|all of them in one/i.test(x.description), `its description says it is not paged: a graph holds tens of labels, so the answer holds them all (${ADR} Decision 6, No paging); got ${show(x.description)}`);
});

test('LB6: the catalog\'s §1 row cites tapestry-explorer-nodes/0001, says Built and names its input and answer, and "At a glance" counts it among the graph reads; the command graph list-labels --pov everyone prints the route\'s body; its refusal exits 1 and prints the route\'s', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['tapestry-explorer-nodes/0001', `Built: \`GET ${ROUTE}\``, '`pov?`', '`labels`', '`label`', '`count`']) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 6; Implementation notes); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
  const { a } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  refused(a, 'route-cli-refusal', 400, 'unknown-pov', 'pov');
});

// ── Amendment 3: on a graph of more than 50,000 TapestryNodes the counts are Neo4j's own ──

const A3 = `${ADR} Amendment 3`;
const BOUND = 50000;
const countText = (label) => `MATCH (n:\`${label.replace(/`/g, '``')}\`) RETURN count(n) AS count`;
const POV_PROBE = 'MATCH (u:NostrUser) WHERE u.influence IS NOT NULL';
const sized = {};
/** One harness run of list-labels from everyone and from the owner over the seed padded to `size` TapestryNodes. */
function sizedRun(size) {
  needDecl();
  if (sized[size]) return sized[size];
  const seed = seedNodes({ tapestryNodes: size });
  const file = seed.file(tmp(`${NAME}-${size}-`));
  const before = S.readState(file);
  const r = S.runHarness({ firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [get('everyone', 'pov=everyone'), get('owner', 'pov=owner')] }] }, { dir: tmp(`${NAME}-run-${size}-`) });
  const after = S.readState(file);
  const queries = after.log.slice(before.log.length).filter((e) => typeof e.query === 'string').map((e) => e.query);
  sized[size] = { a: S.answered(r), seed, queries };
  return sized[size];
}

test('LB7: on a graph of 50,001 TapestryNodes, from everyone and from the owner alike, the answer is { pov, labels, bound, stored } with stored true, bound 50,000, and each label a node carries with its stored count, keyless nodes included, A to Z; it sends only CALL db.labels(), stored counts and the owner\'s point-of-view probe', () => {
  const { a, seed, queries } = sizedRun(BOUND + 1);
  const names = [...new Set(seed.state.nodes.flatMap((n) => n.labels))].sort(labelOrder);
  const want = names.map((label) => ({ label, count: stored(seed.state, label) }));
  const x = declared();
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(x.result && x.result.schema);
  for (const id of ['everyone', 'owner']) {
    const d = ok(a, id);
    assert(Object.keys(d).sort().join() === 'bound,labels,pov,stored', `${id}: the answer is { pov, labels, bound, stored } (${A3}); got ${show(Object.keys(d))}`);
    assert(d.stored === true && d.bound === BOUND, `${id}: stored true and bound ${BOUND} on a graph past the bound (${A3}); got stored ${show(d.stored)}, bound ${show(d.bound)}`);
    assert(show(d.labels) === show(want), `${id}: each label some node carries, with Neo4j's own count of it (every node that carries it, keyed or not, whoever wrote it), A to Z without case (${A3}); got ${show(d.labels)}, want ${show(want)}`);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 400)}`);
  }
  const allowed = (q) => q.startsWith('CALL db.labels()') || q.startsWith(POV_PROBE) || /^MATCH \(n:`(?:[^`]|``)+`\) RETURN count\(n\) AS count$/.test(q);
  const other = queries.filter((q) => !allowed(q));
  assert(queries.length > 0 && other.length === 0, `on a large graph list-labels reads no node: CALL db.labels(), one stored count per label and the owner's probe (${A3}); ${other.length} other statement(s): ${show(other.slice(0, 3).map((q) => q.slice(0, 160)))}`);
  for (const l of names) assert(queries.includes(countText(l)), `the stored count of ${l} is ${show(countText(l))}`);
});

test('LB8: a graph of exactly 50,000 TapestryNodes is not large: stored false, bound 50,000, and Decision 6\'s counts of list-nodes\' rows, the keyless nodes left out; on the small graph, stored false and bound 50,000 too', () => {
  const { a, seed } = sizedRun(BOUND);
  const bulk = BOUND - stored(seedNodes().state, 'TapestryNode');
  const want = seedNodes().expected.counts.everyone.map((x) => ({ label: x.label, count: ['NostrUser', 'TapestryNode'].includes(x.label) ? x.count + bulk : x.count }));
  const d = ok(a, 'everyone');
  assert(d.stored === false && d.bound === BOUND, `on a graph of ${BOUND} TapestryNodes the counts are rows (${A3}: a large graph has more than the bound); got stored ${show(d.stored)}, bound ${show(d.bound)}`);
  assert(show(d.labels) === show(want), `Decision 6's counts, the ${bulk} added person nodes in NostrUser and TapestryNode and LegacyNode absent; got ${show(d.labels)}, want ${show(want)}`);
  assert(stored(seed.state, 'TapestryNode') === BOUND, `the padded seed holds ${BOUND} TapestryNodes`);
  const m = ok(main().a, 'everyone');
  assert(m.stored === false && m.bound === BOUND, `the small graph answers stored false and bound ${BOUND} beside Decision 6's counts (${A3}); got stored ${show(m.stored)}, bound ${show(m.bound)}`);
});

test('LB9: the declaration and the catalog name the bound: bound a whole number and stored a boolean, both required; the description says what a stored count is and names 50,000; list-labels.js takes BOUND and storedCounts from ./_storedCounts and writes no 50000 of its own', () => {
  const x = declared();
  const schema = (x.result && x.result.schema) || {};
  const p = schema.properties || {};
  const types = (s) => [].concat((s && s.type) || []);
  assert(types(p.bound).includes('integer') && types(p.stored).includes('boolean') && ['bound', 'stored'].every((k) => (schema.required || []).includes(k)), `the declared result requires bound (integer) and stored (boolean) (${A3}); got ${show({ bound: p.bound, stored: p.stored, required: schema.required })}`);
  const prose = [].concat(x.description || []).join(' ');
  assert(/50,000/.test(prose) && /\bstored\b/.test(prose) && /point of view/i.test(prose), `the description names 50,000 and says a stored count is every node that carries the label, the same from every point of view (${A3}); got ${show(prose.slice(-500))}`);
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  const req = `require\\(\\s*['"]\\./_storedCounts(?:\\.js)?['"]\\s*\\)`;
  for (const k of ['BOUND', 'storedCounts']) assert(new RegExp(`\\{[^}]*\\b${k}\\b[^}]*\\}\\s*=\\s*${req}`).test(code) || new RegExp(`${req}\\s*\\.\\s*${k}\\b`).test(code), `list-labels.js takes ${k} from ./_storedCounts (${A3})`);
  assert(!/\b50_?000\b/.test(code), `list-labels.js writes no bound of its own (${A3})`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  assert(row.includes('50,000') && row.includes('`stored`'), `the catalog's §1 ${NAME} row names the bound, 50,000, and \`stored\` (${A3}, Implementation notes); got ${show(row.slice(0, 400))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
