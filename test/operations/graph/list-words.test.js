'use strict';
/**
 * graph list-words: every word's tapestryKey, a page at a time by cursor, from a point of view, so the Nodes tab's
 * "Check every word" knows every word there is to check (story tapestry-explorer-validation #1). Its own suite (ADR
 * graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md (Decisions 1, 3 and 5)
 *   Plan:  engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md (LW1 to LW11)
 *
 * Stack-free. Every request goes through test/helpers/operationsHarness.js, with the real central check and the real
 * catalog, every statement run by test/helpers/cypherEngine.js (graphFake { engine: 'cypher' }). The harness adds no
 * installed-firmware list (firmwareList false), so the rows are the seed's alone. The graphs are the Nodes seed
 * (test/helpers/nodesTableGraph.js's seedNodes()) and the marks seed (test/helpers/marksGraph.js's seedMarks(), its
 * NostrEvent nodes given created_at), each with nodes added to its state in the run by test/helpers/nodeMarksSeeds.js;
 * neither helper changes. A word is a row graph list-nodes answers with the kind word, from the same point of view (ADR
 * Decision 1), so the oracle is list-nodes itself, read in the same run, every page. A cursor is read from one harness
 * run and sent in the next, over the same graph file, as list-elements' suite reads its pages (LE8, LE11). LW8 counts
 * statements in runs of their own, one request each, from the fake's state-file log.
 *
 *   LW1  listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/list-words, as tapestry graph
 *        list-words; its inputs exactly cursor, limit and pov, each reads.js's; its refusals, declared and given (limit 0
 *        and 201, an offset, an admin's hex, 401 and 403); /docs lists the three; its answer's pov is reads.js's POV
 *   LW2  on the Nodes seed, from everyone: rover, lonely and unnamed-word, in tapestryKey order, each once, each
 *        { tapestryKey } alone, total 3; the answer's key set is { cursor, pov, total, words }, cursor null
 *   LW3  the two reads partition the graph, on the Nodes seed and on the marks seed: list-words' keys are exactly
 *        list-nodes' rows of kind word across every page, list-nodes with words=false the rest, no key in both, every
 *        row in one; on the marks seed dog's header is a word, the NostrUser animal's superset reaches is not, chicken
 *        (in a loop) is listed once, and the change entry, the tag node, the orphan set and the placeholder are not
 *   LW4  paging by cursor: limit 1 gives one word a page, limit 2 a page of two then one, limit 200 one page; every word
 *        once in key order, total the same on every page, the cursor null on the last page only
 *   LW5  invalid-cursor naming cursor for a cursor of graph list-elements, for a list-words cursor of the owner's point
 *        of view passed with pov=everyone, and for "nope"; that owner cursor, passed again from the owner, pages on
 *   LW6  the point of view: a word by an author the owner's web of trust doesn't score is left out of words and total
 *        from the owner (pov=owner, and no pov), and is in from everyone; pov is echoed; an admin's hex is unknown-pov;
 *        the owner's words are list-nodes' owner rows of kind word
 *   LW7  a graph with no concept word: lonely is no word, rover and unnamed-word are; a graph no class thread reaches
 *        anything in: total 0, no word, cursor null; a graph of 50,001 TapestryNodes: the three words, total 3, an answer
 *        of 200, none of the plain person nodes
 *   LW8  it only reads: every answer validates against the declared result; every statement a read, the graph and the
 *        store as they were, nothing signed; the same number of statements for 3 words as for 33
 *   LW9  the command graph list-words --limit 2 --pov everyone prints the route's body; its refusal (--limit 0) exits 1
 *        and prints the route's
 *   LW10 the catalog's §1 row cites ADR tapestry-explorer-validation/0001 and says Built; "At a glance" counts it among
 *        the graph reads
 *   LW11 one source: list-words.js takes something from ./_nodeRows and holds no 64-character hex
 *
 * EXPECTED NOW (pre-implementation): every test fails at its first step, which checks that
 * src/operations/catalog/graph/list-words.js exists (ADR tapestry-explorer-validation/0001 Decision 1), before any
 * request is sent.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedNodes } = require('../../helpers/nodesTableGraph');
const SEEDS = require('../../helpers/nodeMarksSeeds');

const { ROOT, ADMIN, assert, tmp } = S;
/** S.show, always text: an assertion's message is built before the assertion is judged, so show(undefined).slice must not throw. */
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: graph list-words');

const NAME = 'list-words';
const GRAPH = '/api/tapestry/graph';
const ROUTE = `${GRAPH}/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const READS = path.join(ROOT, 'src/operations/reads.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-validation/0001';
const D1 = `${ADR} Decision 1`;
const D3 = `${ADR} Decision 3`;
const D5 = `${ADR} Decision 5`;
const ANSWER_KEYS = ['cursor', 'pov', 'total', 'words'];
const INPUTS = ['cursor', 'limit', 'pov'];
const PAGE = 200;

const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (list) => [...list].sort(byCode);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet: graph list-words, every word's tapestryKey a page at a time by cursor (${D1})`);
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
const LIST = { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' };
const ev = { pov: 'everyone', limit: PAGE };

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${D1}); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.words), `${id} answers { pov, total, words, cursor } (${D1}, Answer); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code} (${D1}, Refusals); got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
const keysOf = (d) => d.words.map((w) => w.tapestryKey);

/** One harness run of `requests` (and `cli`) over the graph in `file`, every statement on the Cypher engine, no firmware list. */
const runOver = (file, dir, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir }));

/** list-nodes' pages of 200 by offset, enough for every keyed row of `state`: `${prefix}-0`, `${prefix}-1`, … */
const pagesOf = (state) => Math.max(1, Math.ceil(SEEDS.keyedRows(state).length / PAGE));
const nodePages = (prefix, params, n) => Array.from({ length: n }, (_, i) => getOf('list-nodes', `${prefix}-${i}`, { ...params, limit: PAGE, offset: i * PAGE }));
/**
 * The rows of list-nodes' pages `${prefix}-<i>`, joined: a page whose offset is not the one asked is the last page again
 * (an offset past the end answers the last page), so the join stops there. → { rows, total } or { problem }.
 */
function joined(a, prefix, n) {
  const rows = [];
  let total = null;
  for (let i = 0; i < n; i++) {
    const x = a.req(`${prefix}-${i}`);
    if (x.status !== 200 || !x.body || !x.body.data || !Array.isArray(x.body.data.nodes)) return { problem: `graph list-nodes ${prefix}-${i} answered ${x.status} ${show(x.body).slice(0, 300)}` };
    const d = x.body.data;
    if (i === 0) total = d.total;
    if (d.offset !== i * PAGE) break;
    rows.push(...d.nodes);
  }
  return { rows, total };
}

/**
 * The store's entries in `dir`, by key, read in a child of childEnv(dir): each entry's stored bytes, base64, so an entry
 * the store can't decode reads too (listKeys decodes every value, and throws on such an entry).
 */
function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const db = require(${JSON.stringify(STORE)}).getDb();
    const out = {};
    for (const key of db.getKeys({ limit: 10000 })) { const bytes = db.getBinary(key); out[key] = bytes ? Buffer.from(bytes).toString('base64') : null; }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

// ── MAIN: the Nodes seed, every request LW1, LW2, LW3, LW4's first pages, LW5's sources, LW8 and LW9 read, with the spy ──
let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedNodes();
  const k = seed.keys;
  const dir = tmp(`${NAME}-main-`);
  const file = seed.file(dir);
  const before = S.readState(file);
  const pages = pagesOf(seed.state);
  const a = runOver(file, dir, [
    get('all', ev),
    get('owner-all', { limit: PAGE }),
    get('limit-1', { pov: 'everyone', limit: 1 }),
    get('limit-2', { pov: 'everyone', limit: 2 }),
    get('owner-1', { limit: 1 }),
    getOf('list-elements', 'le-cursor', { concept: k.dog, pov: 'everyone', limit: 1 }),
    ...nodePages('ln', { pov: 'everyone' }, pages),
    ...nodePages('ln-other', { pov: 'everyone', words: false }, pages),
    get('limit-0', { limit: 0 }),
    get('limit-201', { limit: 201 }),
    get('unknown-input', { offset: 0 }),
    get('pov-admin', { pov: ADMIN }),
    get('visitor', ev, 'visitor'),
    get('stranger', ev, 'stranger'),
    get('admin', ev, 'admin'),
    get('route-cli', { limit: 2, pov: 'everyone' }),
    get('route-cli-refusal', { limit: 0 }),
    LIST,
  ], [
    { id: 'cli', argv: ['graph', NAME, '--limit', '2', '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--limit', '0'] },
  ], { spy: true });
  MAIN = { a, seed, k, dir, file, pages, before, after: S.readState(file) };
  return MAIN;
}

/**
 * LW4's walks: each walk's next page in the next harness run, every walk's together, over MAIN's graph file, until its
 * cursor is null (five runs at most, so a cursor that never ends fails the test rather than the run). → { <walk>: [x] },
 * each x the answer as a.req gives it, the first page MAIN's.
 */
let WALKS = null;
function walks() {
  const { a, file } = main();
  if (WALKS) return WALKS;
  const params = { 'limit-1': { pov: 'everyone', limit: 1 }, 'limit-2': { pov: 'everyone', limit: 2 } };
  const out = Object.fromEntries(Object.keys(params).map((w) => [w, [a.req(w)]]));
  const cursorOf = (x) => (x && x.status === 200 && x.body && x.body.data && typeof x.body.data.cursor === 'string' ? x.body.data.cursor : null);
  for (let round = 0; round < 5; round++) {
    const next = Object.keys(out).filter((w) => cursorOf(out[w][out[w].length - 1]) !== null);
    if (!next.length) break;
    const b = runOver(file, tmp(`${NAME}-walk-`), next.map((w) => get(`${w}-${out[w].length + 1}`, { ...params[w], cursor: cursorOf(out[w][out[w].length - 1]) })));
    for (const w of next) out[w].push(b.req(`${w}-${out[w].length + 1}`));
  }
  WALKS = out;
  return out;
}

/** The declaration, its /docs parameters and reads.js's pieces, loaded in a child. */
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
      inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result,
      docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null,
      R: { limit: R.LIMIT_INPUT, cursor: R.CURSOR_INPUT, pov: R.POV_INPUT, POV: R.POV, unknownPov: pick(R.UNKNOWN_POV), invalidCursor: pick(R.INVALID_CURSOR) },
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  DECLARED = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(DECLARED, `the declaration and reads.js load in a child; ${(child.stderr || '').slice(-600)}`);
  return DECLARED;
}
const validator = () => {
  const schema = declared().result && declared().result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')} (${D1}, Answer); got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  return new Ajv({ allErrors: true, strict: false }).compile(schema);
};

/**
 * The partition of LW3 on one graph: `words` list-words' answer, `rows` and `others` list-nodes' rows with no words input
 * and with words=false, every page. → the problems, as sentences.
 */
function partitionProblems(label, words, rows, others, idOf) {
  const name = (key) => idOf(key);
  const problems = [];
  const wordKeys = keysOf(words);
  const kindWord = rows.filter((r) => r.kind === 'word').map((r) => r.tapestryKey);
  const rest = rows.filter((r) => r.kind !== 'word').map((r) => r.tapestryKey);
  const otherKeys = others.map((r) => r.tapestryKey);
  if (!same(sorted(wordKeys), sorted(kindWord))) problems.push(`${label}: list-words gives ${show(sorted(wordKeys).map(name))}, list-nodes' rows of kind word are ${show(sorted(kindWord).map(name))} (${D1}: "A word is a row graph list-nodes answers with the kind word")`);
  if (!same(sorted(otherKeys), sorted(rest))) problems.push(`${label}: list-nodes with words=false gives ${show(sorted(otherKeys).map(name))}, the rows of every other kind are ${show(sorted(rest).map(name))} (${D3})`);
  const both = wordKeys.filter((key) => otherKeys.includes(key));
  if (both.length) problems.push(`${label}: ${show(both.map(name))} stand in both lists; the two reads share no key (${D5}: the stitched page needs list-nodes to leave out exactly the words list-words puts in)`);
  const all = rows.map((r) => r.tapestryKey);
  const missing = all.filter((key) => !wordKeys.includes(key) && !otherKeys.includes(key));
  if (missing.length) problems.push(`${label}: ${show(missing.map(name))} stand in neither list; together they hold every row`);
  return problems;
}

test('LW1: it is listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/list-words, as tapestry graph list-words; its inputs are exactly cursor, limit and pov, each reads.js\'s; its refusals are invalid-input, invalid-cursor, unknown-input, unknown-pov, 401 and 403, and limit 0 or 201, an offset and an admin\'s hex are refused so; /docs lists the three; its answer\'s pov is reads.js\'s POV; an admin reads what the owner reads', () => {
  const { a } = main();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${D1}); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}, as tapestry graph ${NAME} (${D1}; test plan, "The read graph list-words"); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are exactly ${INPUTS.join(', ')} (${D1}, Inputs); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['invalid-input:400', 'invalid-cursor:400', 'unknown-input:400', 'unknown-pov:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c} (${D1}, Refusals; test plan, "The read graph list-words"); got ${show(codes)}`);
  }
  const x = declared();
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its three query parameters; got ${show(x.docs)}`);
  for (const input of INPUTS) {
    assert(x.inputs[input] && x.R[input] && same(x.inputs[input].schema, x.R[input].schema), `its ${input} input is reads.js's ${input.toUpperCase()}_INPUT (${D1}, Inputs; C1, C2); got ${show(x.inputs[input])}`);
  }
  for (const r of [x.R.unknownPov, x.R.invalidCursor]) {
    assert(r && x.refusals.some((d) => d && d.code === r.code && d.status === r.status), `it declares reads.js's ${show(r)} (${D1}, Refusals); got ${show(x.refusals)}`);
  }
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && same(props.pov, x.R.POV), `its answer's pov is reads.js's POV (${D1}, Answer); got ${show(props.pov)}`);
  const cases = [['limit-0', 400, 'invalid-input', 'limit'], ['limit-201', 400, 'invalid-input', 'limit'], ['unknown-input', 400, 'unknown-input', 'offset'], ['pov-admin', 400, 'unknown-pov', 'pov']];
  for (const [id, status, code, input] of cases) refused(a, id, status, code, input);
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403 (D1: owner and admins only); got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin')) === show(ok(a, 'all')), 'an admin reads what the owner reads');
  const undeclared = [...new Set(cases.map(([, status, code]) => `${code}:${status}`))].filter((c) => !codes.includes(c));
  assert(undeclared.length === 0, `each refusal it gives is one it declares (${D1}, Refusals); undeclared ${show(undeclared)} of ${show(codes)}`);
});

test('LW2: on the Nodes seed, from everyone, the words are rover, lonely and unnamed-word in tapestryKey order, each once and each { tapestryKey } alone, total 3; the answer\'s key set is { cursor, pov, total, words } and cursor is null', () => {
  const { a, k } = main();
  const d = ok(a, 'all');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}, in that key set and no other (${D1}, Answer); got ${show(Object.keys(d))}`);
  const want = sorted([k.rover, k.lonely, k['unnamed-word']]);
  assert(same(keysOf(d), want), `the words are rover, lonely and unnamed-word, each once, in tapestryKey order (${D1}: "Every node list-nodes would list with the kind word, once"; C1: by tapestryKey); got ${show(keysOf(d))}, want ${show(want)}`);
  const extra = d.words.filter((w) => !same(Object.keys(w), ['tapestryKey']));
  assert(extra.length === 0, `each item of words is { tapestryKey } alone (${D1}, Answer); got ${show(extra.slice(0, 3))}`);
  assert(d.total === 3 && d.cursor === null, `total counts every word, 3, and the one page's cursor is null (${D1}, Answer; C1); got total ${show(d.total)}, cursor ${show(d.cursor)}`);
  assert(d.pov && d.pov.name === 'everyone', `pov is echoed as reads.js's POV; got ${show(d.pov)}`);
});

// ── MARKS: the marks seed, its words, every page of list-nodes both ways, the store, with the spy ──
let MARKS = null;
function marks() {
  needDecl();
  if (MARKS) return MARKS;
  const seed = SEEDS.marksAsWords();
  const dir = tmp(`${NAME}-marks-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const pages = pagesOf(seed.state);
  const a = runOver(file, dir, [
    get('marks-all', ev),
    ...nodePages('marks-ln', { pov: 'everyone' }, pages),
    ...nodePages('marks-ln-other', { pov: 'everyone', words: false }, pages),
  ], [], { spy: true });
  const idOf = new Map(Object.entries(seed.keys).map(([id, key]) => [key, id]));
  MARKS = { a, seed, k: seed.keys, dir, file, pages, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir), idOf: (key) => idOf.get(key) || key };
  return MARKS;
}

test('LW3: the two reads partition the graph, on the Nodes seed and on the marks seed: list-words\' keys are exactly list-nodes\' rows of kind word across every page, list-nodes with words=false lists exactly the rest, no key stands in both and every row in one; on the marks seed dog\'s header is a word, the NostrUser animal\'s superset reaches is not, chicken (in a loop) is listed once, and the change entry, the tag node, the orphan set and the placeholder are not words', () => {
  const problems = [];
  const m = main();
  const nodeIds = new Map(Object.entries(m.k).map(([id, key]) => [key, id]));
  const runs = [
    ['the Nodes seed', m.a, 'all', 'ln', 'ln-other', m.pages, (key) => nodeIds.get(key) || key],
  ];
  const x = marks();
  runs.push(['the marks seed', x.a, 'marks-all', 'marks-ln', 'marks-ln-other', x.pages, x.idOf]);
  for (const [label, a, wordsId, ln, other, pages, idOf] of runs) {
    const words = ok(a, wordsId);
    assert(words.cursor === null, `guard: ${label}'s words fit one page of 200; got cursor ${show(words.cursor)}`);
    const rows = joined(a, ln, pages);
    assert(!rows.problem, `guard: ${rows.problem}`);
    assert(rows.rows.length === rows.total, `guard: ${label}'s list-nodes pages give every row once: ${rows.rows.length} rows of total ${show(rows.total)}`);
    const rest = joined(a, other, pages);
    if (rest.problem) { problems.push(`${label}: ${rest.problem} (${D3}: list-nodes gains words)`); continue; }
    problems.push(...partitionProblems(label, words, rows.rows, rest.rows, idOf));
  }
  const { k } = x;
  const w = keysOf(ok(x.a, 'marks-all'));
  if (!w.includes(k.dog)) problems.push(`the marks seed: dog's header, an element of concept header, is a word (${D1}: "some concept's class thread reaches it"; a header is no exception)`);
  if (w.includes(k['person-reached'])) problems.push(`the marks seed: the NostrUser animal's superset reaches is a person node, no word (${D1}: "It carries none of NostrEventTag, GraphChange or NostrUser")`);
  const chicken = w.filter((key) => key === k.chicken).length;
  if (chicken !== 1) problems.push(`the marks seed: chicken, in hen's superset, which sits in a loop with egg's, is listed once; got ${chicken} times (${D1}: "once")`);
  for (const id of ['change-entry', 'tag-node', 'orphan-set', 'placeholder']) {
    if (w.includes(k[id])) problems.push(`the marks seed: ${id} is no word (${D1}: a change entry is never a word; a tag node, a set no concept reaches and a placeholder are none)`);
  }
  assert(problems.length === 0, `list-words and list-nodes agree on which nodes are words (${D1}, ${D3}): ${problems.join('; ')}`);
});

test('LW4: paging by cursor: limit 1 gives one word a page, limit 2 a page of two then one, limit 200 one page; each limit pages every word once in tapestryKey order, total 3 on every page, the cursor null on the last page only', () => {
  const { a, k } = main();
  const order = sorted([k.rover, k.lonely, k['unnamed-word']]);
  const w = walks();
  const shapes = { 'limit-1': [1, 1, 1], 'limit-2': [2, 1] };
  for (const [walk, sizes] of Object.entries(shapes)) {
    const pages = w[walk];
    const bad = pages.find((x) => x.status !== 200);
    assert(!bad, `${walk}: every page answers 200 (${D1}; C1); got ${bad && bad.status} ${show(bad && bad.body).slice(0, 400)}`);
    const data = pages.map((x) => x.body.data);
    assert(same(data.map((d) => d.words.length), sizes), `${walk}: pages of ${show(sizes)} words (C1: a page of at most limit); got ${show(data.map((d) => d.words.length))}`);
    data.forEach((d, i) => {
      const last = i === data.length - 1;
      assert(d.total === 3, `${walk}, page ${i + 1}: total is 3 on every page (${D1}: "the same on every page"); got ${show(d.total)}`);
      assert(last ? d.cursor === null : typeof d.cursor === 'string' && d.cursor.length > 0, `${walk}, page ${i + 1}: ${last ? 'the last page\'s cursor is null' : 'a cursor for the next page'} (C1); got ${show(d.cursor)}`);
    });
    const got = data.flatMap(keysOf);
    assert(same(got, order), `${walk}: the pages joined give every word once, in tapestryKey order (C1: an order that never changes for an item); got ${show(got)}, want ${show(order)}`);
  }
  const one = ok(a, 'all');
  assert(same(keysOf(one), order) && one.cursor === null && one.total === 3, `limit 200 gives one page of the three, cursor null; got ${show(keysOf(one))}, cursor ${show(one.cursor)}`);
});

test('LW5: invalid-cursor naming cursor for a cursor of graph list-elements, for a list-words cursor of the owner\'s point of view passed with pov=everyone, and for "nope"; the owner\'s cursor, passed again from the owner, pages on to the second word', () => {
  const { a, k, file } = main();
  const own = ok(a, 'owner-1');
  assert(typeof own.cursor === 'string' && own.cursor.length > 0, `guard: the owner's first page of one word gives a cursor; got ${show(own.cursor)}`);
  const le = a.req('le-cursor');
  const leCursor = le.status === 200 && le.body && le.body.data ? le.body.data.cursor : null;
  assert(typeof leCursor === 'string' && leCursor.length > 0, `guard: graph list-elements of dog, one a page, gives a cursor; got ${le.status} ${show(le.body).slice(0, 300)}`);
  const b = runOver(file, tmp(`${NAME}-cursors-`), [
    get('cursor-again', { limit: 1, cursor: own.cursor }),
    get('cursor-list-elements', { pov: 'everyone', limit: 1, cursor: leCursor }),
    get('cursor-other-pov', { pov: 'everyone', limit: 1, cursor: own.cursor }),
    get('cursor-nope', { pov: 'everyone', limit: 1, cursor: 'nope' }),
  ]);
  const again = ok(b, 'cursor-again');
  const order = sorted([k.rover, k.lonely, k['unnamed-word']]);
  assert(same(keysOf(again), [order[1]]), `the cursor pages its own list: passed again with the inputs that made it, it gives the second word (C1); got ${show(keysOf(again))}, want ${show([order[1]])}`);
  for (const id of ['cursor-list-elements', 'cursor-other-pov', 'cursor-nope']) refused(b, id, 400, 'invalid-cursor', 'cursor');
});

// ── PEER: the Nodes seed with a word by an author the owner's web of trust doesn't score ──
let PEER = null;
function peer() {
  needDecl();
  if (PEER) return PEER;
  const seed = seedNodes();
  const key = SEEDS.addPeerWord(seed);
  const dir = tmp(`${NAME}-peer-`);
  const file = seed.file(dir);
  const pages = pagesOf(seed.state);
  const a = runOver(file, dir, [
    get('owner', { pov: 'owner', limit: PAGE }),
    get('default', { limit: PAGE }),
    get('everyone', ev),
    get('pov-admin', { pov: ADMIN, limit: PAGE }),
    ...nodePages('owner-ln', { pov: 'owner' }, pages),
  ]);
  PEER = { a, seed, key, pages };
  return PEER;
}

test('LW6: the point of view: a word by an author the owner\'s web of trust doesn\'t score is left out of words and total from the owner (pov=owner, and no pov), and is in from everyone; pov is echoed; an admin\'s hex is unknown-pov; from the owner, the words are list-nodes\' owner rows of kind word', () => {
  const { a, seed, key, pages } = peer();
  const k = seed.keys;
  const three = sorted([k.rover, k.lonely, k['unnamed-word']]);
  for (const id of ['owner', 'default']) {
    const d = ok(a, id);
    assert(d.pov && d.pov.name === 'owner', `${id}: pov is the owner's${id === 'default' ? ', the default (R.POV_INPUT)' : ''}, echoed; got ${show(d.pov)}`);
    assert(!keysOf(d).includes(key) && d.total === 3 && same(keysOf(d), three), `${id}: "peer word", by PEERS.nouser, is left out of words and total from the owner, judged as list-nodes judges it (${D1}: R.trust('n')); got total ${show(d.total)}, ${show(keysOf(d))}`);
  }
  const e = ok(a, 'everyone');
  assert(e.pov && e.pov.name === 'everyone' && keysOf(e).includes(key) && e.total === 4 && same(keysOf(e), sorted([...three, key])), `from everyone the peer's word is in: four words, in key order; got pov ${show(e.pov)}, total ${show(e.total)}, ${show(keysOf(e))}`);
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  const rows = joined(a, 'owner-ln', pages);
  assert(!rows.problem, `guard: ${rows.problem}`);
  const want = sorted(rows.rows.filter((r) => r.kind === 'word').map((r) => r.tapestryKey));
  assert(same(sorted(keysOf(ok(a, 'owner'))), want), `from the owner, the words are exactly list-nodes' owner rows of kind word (${D1}: "from the same point of view"); got ${show(keysOf(ok(a, 'owner')))}, want ${show(want)}`);
});

// ── LW7: three graphs, a run each ──
const lw7 = {};
function lw7Run(label, seed, params = ev) {
  needDecl();
  if (lw7[label]) return lw7[label];
  const dir = tmp(`${NAME}-${label}-`);
  const a = runOver(seed.file(dir), dir, [get(label, params)]);
  lw7[label] = { a, seed };
  return lw7[label];
}

test('LW7: a graph with no concept word: lonely is no word, rover and unnamed-word are, since a word is any concept\'s element; a graph whose class threads reach nothing: total 0, no word, cursor null; a graph of 50,001 TapestryNodes: the three words, total 3, an answer of 200, and none of the 50,001 plain person nodes', () => {
  const nw = lw7Run('no-word', seedNodes({ word: false }));
  const d = ok(nw.a, 'no-word');
  const k = nw.seed.keys;
  assert(same(keysOf(d), sorted([k.rover, k['unnamed-word']])) && d.total === 2, `with no concept word, rover and unnamed-word (reached by dog and animal) are words and lonely (reached by word alone, which is gone) is none (${D1}); got total ${show(d.total)}, ${show(keysOf(d))}`);
  const bare = lw7Run('bare', SEEDS.withoutElements(seedNodes()));
  const b = ok(bare.a, 'bare');
  assert(b.total === 0 && b.words.length === 0 && b.cursor === null, `with no HAS_ELEMENT, no class thread reaches a node: total 0, no word, cursor null (test plan, Edge cases); got ${show({ total: b.total, words: b.words, cursor: b.cursor })}`);
  const large = lw7Run('large', seedNodes({ tapestryNodes: 50001 }));
  const x = large.a.req('large');
  assert(x.status === 200, `on a graph of 50,001 TapestryNodes the read answers 200: the walk goes down from the headers and never meets nodes outside every class thread (${D1}, Cost); got ${x.status} ${show(x.body).slice(0, 400)}`);
  const L = ok(large.a, 'large');
  const lk = large.seed.keys;
  assert(L.total === 3 && same(keysOf(L), sorted([lk.rover, lk.lonely, lk['unnamed-word']])), `the large graph's words are the three, total 3 (${D1}); got total ${show(L.total)}, ${L.words.length} words: ${show(keysOf(L).slice(0, 5))}`);
  assert(!keysOf(L).some((key) => String(key).startsWith('bulk-')), 'none of the plain person nodes is a word');
});

// ── LW8: the statements of one call, 3 words and 33, a run each ──
let COUNTS = null;
function counted() {
  needDecl();
  if (COUNTS) return COUNTS;
  const one = (label, seed) => {
    const dir = tmp(`${NAME}-count-${label}-`);
    const file = seed.file(dir);
    const before = S.readState(file);
    const a = runOver(file, dir, [get(label, ev)]);
    return { x: a.req(label), log: S.readState(file).log.slice(before.log.length) };
  };
  const thirty = seedNodes();
  SEEDS.addBulkWords(thirty, 30);
  COUNTS = { three: one('three', seedNodes()), thirtyThree: one('thirty-three', thirty) };
  return COUNTS;
}

test('LW8: it only reads: every answer validates against the declared result; every statement is a read, the graph and the store are as they were, and nothing signs; one call sends the same number of statements for the Nodes seed\'s 3 words as for 33', () => {
  const valid = validator();
  const { a, before, after } = main();
  const ids = ['all', 'owner-all', 'limit-1', 'limit-2', 'owner-1', 'admin', 'route-cli'];
  for (const id of ids) assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  const x = marks();
  assert(valid(ok(x.a, 'marks-all')), `marks-all's answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  for (const [label, answers, b, f] of [['the Nodes seed', a, before, after], ['the marks seed', x.a, x.before, x.after]]) {
    const log = f.log.slice(b.log.length);
    assert(log.length > 0 && log.every((e) => e.call === 'read'), `${label}: ${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
    assert(graphOf(f) === graphOf(b), `${label}: the graph has the same nodes, properties and relationships after the calls`);
    assert(Array.isArray(answers.spy) && answers.spy.length === 0, `${label}: nothing signs, publishes or reads a key; the spy saw ${show(answers.spy)}`);
  }
  assert(Object.keys(x.storeBefore).length === x.seed.entries.length, `guard: the store holds the marks seed's ${x.seed.entries.length} entries before the calls; got ${Object.keys(x.storeBefore).length}`);
  assert(same(x.storeAfter, x.storeBefore), `the store's entries are the same after the calls (D3); keys before ${Object.keys(x.storeBefore).length}, after ${Object.keys(x.storeAfter).length}`);
  const c = counted();
  for (const label of ['three', 'thirtyThree']) {
    const { x: answer, log } = c[label];
    assert(answer.status === 200, `${label} answers 200; got ${answer.status} ${show(answer.body).slice(0, 400)}`);
    assert(log.length > 0 && log.every((e) => e.call === 'read'), `${label}: every statement is a read (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  }
  assert(c.thirtyThree.x.body.data.total === 33, `guard: the Nodes seed with 30 words added to dog's superset holds 33 words; got ${show(c.thirtyThree.x.body.data.total)}`);
  assert(c.three.log.length === c.thirtyThree.log.length, `3 words and 33 send the same number of statements: none is sent for each word (${D1}, Cost: "One count and one page statement"; test plan, "Its statements"); got ${c.three.log.length} for 3: ${show(c.three.log.map((e) => String(e.query).slice(0, 80)))}, and ${c.thirtyThree.log.length} for 33`);
});

test('LW9: the command graph list-words --limit 2 --pov everyone prints the route\'s body; its refusal (--limit 0) exits 1 and prints the route\'s', () => {
  const { a } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  assert(ok(a, 'route-cli').words.length === 2, `--limit 2 gives two words; got ${ok(a, 'route-cli').words.length}`);
  refused(a, 'route-cli-refusal', 400, 'invalid-input', 'limit');
});

test('LW10: the catalog\'s §1 row for list-words cites ADR tapestry-explorer-validation/0001 and says Built at its route, and "At a glance" counts it among the graph reads', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['tapestry-explorer-validation/0001', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Consequences, "Catalog and counts"; Implementation notes); got ${show(row.slice(0, 400))}`);
  }
  const problems = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(problems.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${problems.join('; ')}`);
});

test('LW11: one source: list-words.js takes something from ./_nodeRows, the kind tests and the class-thread pattern list-nodes shares, and holds no 64-character hex', () => {
  needDecl();
  const src = fs.readFileSync(DECL, 'utf8');
  const code = S.stripComments(src);
  assert(/require\(\s*['"]\.\/_nodeRows(?:\.js)?['"]\s*\)/.test(code), `${NAME}.js takes something from ./_nodeRows: the kind tests and the class-thread pattern down from the headers, written once (${D5}; ${D1}: "shared from one module")`);
  assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${NAME}.js holds no 64-character hex (never hardcode the assistant key)`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
