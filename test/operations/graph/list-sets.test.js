'use strict';
/**
 * graph list-sets: a concept's sets, with what each holds and sits inside (story tapestry-explorer-read #3), its own
 * suite (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md (Decision 3)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *
 * Stack-free, over test/helpers/conceptPageGraph.js's seed for test/helpers/graphFake.js.
 *
 *   LS1  it is listed for an admin as a GET read for the owner and admins, with its inputs and refusals; /docs lists it
 *   LS2  custom nip's rows: every keyed node its sets walk reaches, once; their number is list-concepts' counts.sets
 *   LS3  a row is R.NODE with superset, inside and elements, by hand for each of custom nip's sets
 *   LS4  from the owner: the same rows; elements counts what the owner keeps
 *   LS5  dog's one row, image's empty superset, and a header with no superset (no rows, total 0)
 *   LS6  the answer is { concept, pov, total, sets, cursor }; rows in tapestryKey order
 *   LS7  pages of 2, followed to the end, give every row once; total counts every row on every page
 *   LS8  a cursor belongs to its concept and point of view
 *   LS9  refusals: missing-input, unknown-node, not-a-concept, unknown-pov, invalid-cursor, malformed inputs, 401 and 403
 *   LS10 every answer validates against the declared result
 *   LS11 it only reads
 *   LS12 the command graph list-sets prints the route's body, refusals included
 *   LS13 one source: list-sets.js takes setsWalk from ./_conceptParts
 *   LS14 the catalog: a §1 row, "At a glance" counts it among the graph reads
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedPage } = require('../../helpers/conceptPageGraph');

const { ROOT, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-sets');

const ROUTE = '/api/tapestry/graph/list-sets';
const CONCEPTS = '/api/tapestry/graph/list-concepts';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-sets.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ROW_KEYS = [...NODE_KEYS, 'elements', 'inside', 'superset'].sort();
const ANSWER_KEYS = ['concept', 'cursor', 'pov', 'sets', 'total'];
const INPUTS = ['concept', 'cursor', 'limit', 'pov'];
const same = (a, b) => show(a) === show(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/list-sets.js does not exist yet (${ADR} Decision 3)`);
}
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-sets-run-') }));

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 3); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.sets), `${id} answers { concept, pov, total, sets, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
/** Each row by the seed's id for its node: { superset, inside, elements }. */
function rowsById(d, keys) {
  const idOf = new Map(Object.entries(keys).map(([id, k]) => [k, id]));
  return Object.fromEntries(d.sets.map((r) => [idOf.get(r.tapestryKey) || r.tapestryKey, r]));
}
function compare(label, d, keys, want, elementsKey) {
  const got = rowsById(d, keys);
  const wrong = [];
  for (const id of new Set([...Object.keys(want), ...Object.keys(got)])) {
    if (!(id in got)) { wrong.push(`${id} is missing`); continue; }
    if (!(id in want)) { wrong.push(`${id} is a row, and is none of this concept's sets`); continue; }
    const g = got[id];
    const w = want[id];
    if (g.superset !== w.superset) wrong.push(`${id}: superset ${show(g.superset)}, want ${show(w.superset)}`);
    if (!same(g.inside, w.inside)) wrong.push(`${id}: inside ${show(g.inside)}, want ${show(w.inside)}`);
    if (g.elements !== w[elementsKey]) wrong.push(`${id}: elements ${show(g.elements)}, want ${w[elementsKey]}`);
  }
  assert(wrong.length === 0, `${label} (${ADR} Decision 3): ${wrong.join('; ')}`);
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedPage();
  const file = seed.file(tmp('list-sets-main-'));
  const before = S.readState(file);
  const k = seed.keys;
  const all = { pov: 'everyone', limit: 200 };
  const unknown = crypto.randomUUID();
  const a = runOver(file, [
    get('cn', { concept: k['custom-nip'], ...all }),
    get('cn-owner', { concept: k['custom-nip'], limit: 200 }),
    get('cn-default', { concept: k['custom-nip'] }),
    get('dog', { concept: k.dog, ...all }),
    get('image', { concept: k.image, ...all }),
    get('bare', { concept: k.bare, ...all }),
    get('cn-2', { concept: k['custom-nip'], pov: 'everyone', limit: 2 }),
    { id: 'counts', method: 'GET', url: q(CONCEPTS, { pov: 'everyone', limit: 200, counts: true }), caller: 'owner' },
    get('missing', { pov: 'everyone' }),
    get('unknown', { concept: unknown }),
    get('entry', { concept: k['change-entry'] }),
    get('superset', { concept: k['custom-nip-superset'] }),
    get('element', { concept: k['alpha-nip'] }),
    get('malformed', { concept: 'nope' }),
    get('limit-0', { concept: k['custom-nip'], limit: 0 }),
    get('limit-201', { concept: k['custom-nip'], limit: 201 }),
    get('pov-house', { concept: k['custom-nip'], pov: 'house' }),
    get('pov-admin', { concept: k['custom-nip'], pov: ADMIN }),
    get('pov-owner-hex', { concept: k['custom-nip'], pov: OWNER, limit: 200 }),
    get('bad-cursor', { concept: k['custom-nip'], cursor: 'not-a-cursor' }),
    get('unknown-input', { concept: k['custom-nip'], set: k['a-loose-set'] }),
    get('visitor', { concept: k['custom-nip'] }, 'visitor'),
    get('stranger', { concept: k['custom-nip'] }, 'stranger'),
    get('admin', { concept: k['custom-nip'], ...all }, 'admin'),
    get('route-cli', { concept: k['custom-nip'], pov: 'everyone' }),
    get('route-cli-refusal', { concept: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', 'list-sets', '--concept', k['custom-nip'], '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', 'list-sets', '--concept', unknown] },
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

test('LS1: it is listed for an admin as a GET read for the owner and admins, with inputs concept, cursor, limit and pov and its refusals; /docs lists it; its limit, cursor and pov are reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'list-sets');
  assert(e, `graph list-sets is listed for an admin (${ADR} Decision 3); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph list-sets', `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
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
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-sets-decl-')) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its four query parameters; got ${show(x.docs)}`);
  for (const input of ['limit', 'cursor', 'pov']) assert(x.inputs[input] && x.R[input] && same(x.inputs[input].schema, x.R[input].schema), `its ${input} input is reads.js's ${input.toUpperCase()}_INPUT; got ${show(x.inputs[input])}`);
  assert(x.inputs.concept && x.inputs.concept.required === true, `concept is required (${ADR} Decision 3); got ${show(x.inputs.concept)}`);
});

test('LS2: custom nip\'s rows are every keyed node its sets walk reaches, once: its superset, draft nip\'s and nostrhub nip\'s, a loose set (reached twice) and under brace (below a set keyed {}); not brace set, not the keyless set, not foreign set; total equals list-concepts\' counts.sets', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'cn');
  const got = d.sets.map((r) => r.tapestryKey);
  const want = Object.keys(seed.expected.customNipSets).map((id) => k[id]);
  assert(same([...got].sort(), [...want].sort()) && new Set(got).size === got.length, `the rows are ${show(Object.keys(seed.expected.customNipSets))}, each once (${ADR} Decision 3, Rows); got ${show(d.sets.map((r) => r.name))}`);
  const counts = a.req('counts').body.data.concepts.find((c) => c.tapestryKey === k['custom-nip']).counts;
  assert(d.total === want.length && d.total === counts.sets, `total is the number of rows and list-concepts' counts.sets for custom nip (D7); got total ${show(d.total)}, counts.sets ${show(counts.sets)}`);
});

test('LS3: each row is R.NODE with superset, inside and elements: custom nip\'s superset true; another concept\'s superset false; inside every direct holder by name, from any thread, a holder keyed {} with a null key; elements the keyed elements held directly', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'cn');
  const shaped = d.sets.filter((r) => !same(Object.keys(r).sort(), ROW_KEYS));
  assert(shaped.length === 0, `each row is ${show(ROW_KEYS)}; got ${show(shaped.slice(0, 2))}`);
  compare('custom nip\'s sets from everyone', d, k, seed.expected.customNipSets, 'elements');
  const cnRow = d.sets.find((r) => r.tapestryKey === k['custom-nip-superset']);
  assert(cnRow && cnRow.name === 'superset for the concept of custom nips' && cnRow.address === seed.addresses['custom-nip-superset'] && cnRow.author === S.TA && cnRow.own === true, `a row carries R.NODE's facts: name, address, author, own; got ${show(cnRow)}`);
});

test('LS4: from the owner, the rows are the same sets, and elements counts what the owner keeps: draft nip\'s superset 5, Low NIP left out', () => {
  const { a, seed, k } = main();
  for (const id of ['cn-owner', 'cn-default', 'pov-owner-hex']) {
    const d = ok(a, id);
    compare(`${id}: custom nip's sets from the owner`, d, k, seed.expected.customNipSets, 'ownerElements');
    assert(d.total === 5, `${id}: a set is structure and counts whoever wrote it, so total is 5; got ${show(d.total)}`);
  }
});

test('LS5: dog\'s one row is its superset, inside nothing, one element; image\'s superset holds none; bare, a header with no superset, has no rows and total 0', () => {
  const { a, seed, k } = main();
  compare('dog\'s sets', ok(a, 'dog'), k, seed.expected.dogSets, 'elements');
  compare('image\'s sets', ok(a, 'image'), k, seed.expected.imageSets, 'elements');
  const bare = ok(a, 'bare');
  assert(bare.sets.length === 0 && bare.total === 0 && bare.cursor === null, `bare has no rows, total 0 and a null cursor; got ${show(bare)}`);
});

test('LS6: the answer is { concept, pov, total, sets, cursor }: concept is the key asked, pov is reads.js\'s; rows come in tapestryKey order', () => {
  const { a, k } = main();
  const d = ok(a, 'cn');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}; got ${show(Object.keys(d))}`);
  assert(d.concept === k['custom-nip'], `concept is the tapestryKey asked; got ${show(d.concept)}`);
  assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']) && d.pov.name === 'everyone', `pov is { name, observer, cutoff, scored }; got ${show(d.pov)}`);
  const keys = d.sets.map((r) => r.tapestryKey);
  assert(same(keys, [...keys].sort()), `rows in tapestryKey order (${ADR} Decision 3, Order and paging); got ${show(keys)}`);
  assert(d.cursor === null, `one page of 200 holds them all, so the cursor is null; got ${show(d.cursor)}`);
});

test('LS7: pages of 2, followed to the end, give every row once in tapestryKey order; total is 5 on every page', () => {
  const { a, seed, k } = main();
  const first = ok(a, 'cn-2');
  assert(first.sets.length === 2 && typeof first.cursor === 'string', `limit 2 gives two rows and a cursor; got ${show({ rows: first.sets.length, cursor: first.cursor })}`);
  const pages = follow(seed.file(tmp('list-sets-pages-')), { cn: { concept: k['custom-nip'], pov: 'everyone', limit: 2 } });
  const rows = pages.cn.flatMap((p) => p.sets);
  assert(same(rows, ok(a, 'cn').sets), `the pages give the rows one page of 200 gives, in its order; got ${show(rows.map((r) => r.name))}`);
  assert(pages.cn.every((p) => p.total === 5 && p.sets.length <= 2), `total counts the whole list on every page; got ${show(pages.cn.map((p) => p.total))}`);
});

test('LS8: a cursor belongs to its concept and its point of view: custom nip\'s is refused for dog and from the owner', () => {
  const { a, seed, k } = main();
  const cursor = ok(a, 'cn-2').cursor;
  const b = runOver(seed.file(tmp('list-sets-cursor-')), [
    get('dog', { concept: k.dog, pov: 'everyone', limit: 2, cursor }),
    get('owner', { concept: k['custom-nip'], limit: 2, cursor }),
    get('own', { concept: k['custom-nip'], pov: 'everyone', limit: 2, cursor }),
  ]);
  refused(b, 'dog', 400, 'invalid-cursor');
  refused(b, 'owner', 400, 'invalid-cursor');
  ok(b, 'own');
});

test('LS9: refusals: no concept is missing-input; a key no node has (a change entry\'s too) unknown-node; a superset or an element not-a-concept; malformed keys, limits and povs; unknown inputs; a visitor 401 and a stranger 403; an admin reads what the owner reads', () => {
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
  refused(a, 'unknown-input', 400, 'unknown-input', 'set');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin').sets, ok(a, 'cn').sets), 'an admin reads what the owner reads');
});

test('LS10: every answer validates against the declared result', () => {
  needDecl();
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-sets-result-')) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const { a } = main();
  for (const id of ['cn', 'cn-owner', 'dog', 'image', 'bare', 'cn-2']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('LS11: it only reads: every statement a read, the graph as it was, nothing signed or published', () => {
  const { a, before, after } = main();
  ok(a, 'cn');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `list-sets opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('LS12: the command graph list-sets --concept <key> --pov everyone prints the route\'s body; its refusal exits 1 and prints the route\'s', () => {
  const { a } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
});

test('LS13: one source: list-sets.js takes setsWalk from ./_conceptParts, the walk counts.sets counts with', () => {
  needDecl();
  const code = fs.readFileSync(DECL, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  assert(/require\(\s*['"]\.\/_conceptParts(?:\.js)?['"]\s*\)/.test(code) && /\bsetsWalk\b/.test(code), `list-sets.js takes setsWalk from ./_conceptParts, so its rows equal counts.sets (${ADR} Decision 3, Rows; D7)`);
  assert(!/[0-9a-f]{64}/.test(code), 'list-sets.js holds no 64-character hex');
});

test('LS14: the catalog: §1 has a list-sets row citing ADR tapestry-explorer-read/0003 and saying it is built; "At a glance" counts it among the graph reads', () => {
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith('| `list-sets` |')) || '';
  for (const w of ['`concept`', '`pov?`', '`limit?`', '`cursor?`', '`superset`', '`inside`', '`elements`', '`total`', 'tapestry-explorer-read/0003', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 list-sets row names ${w}; got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', ['list-sets']);
  assert(counted.length === 0, `"At a glance" counts list-sets among the graph reads; ${counted.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
