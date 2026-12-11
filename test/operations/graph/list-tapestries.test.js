'use strict';
/**
 * graph list-tapestries: the instance's tapestries, and those that list a node (story tapestry-explorer-read #3), its
 * own suite (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md (Decision 4)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *
 * Stack-free, over test/helpers/conceptPageGraph.js's seed for test/helpers/graphFake.js. The firmware concept
 * tapestry is the header at 39998:<TA>:tapestry, the address firmware's conceptUuid('tapestry') gives in the harness.
 *
 *   LT1  it is listed for an admin as a GET read for the owner and admins, with inputs lists, pov, limit and cursor
 *   LT2  without lists: every element of the firmware concept tapestry the point of view keeps, in tapestryKey order;
 *        another author's concept named tapestry is no source; no JSON is read, so unread is 0
 *   LT3  from the owner: a tapestry by an author it leaves out is no row; kept and leftOut count the walk
 *   LT4  with lists: the tapestries whose graph.nodes holds an entry whose uuid is the node's address
 *   LT5  what a tapestry lists is read as export reads it: no bare strings, no graph.imports; JSON it can't read is unread
 *   LT6  a node no tapestry lists, an element, and a node with no address answer no rows
 *   LT7  with lists, pages of 1 followed to the end give the tapestries that list the node, once, in key order
 *   LT8  with no firmware concept tapestry the answer is empty
 *   LT9  refusals: unknown-node for lists, malformed inputs, unknown-pov, invalid-cursor, a cursor of other inputs, 401, 403
 *   LT10 the answer is { lists, pov, kept, leftOut, unread, tapestries, cursor }; every answer validates
 *   LT11 it only reads
 *   LT12 the command graph list-tapestries prints the route's body, refusals included
 *   LT13 one source: list-tapestries.js takes jsonOf and listed from ../export/_scope, which exports them
 *   LT14 the catalog: a §1 row, "At a glance" counts it among the graph reads
 *   LT15 with lists, a node more tapestries list than one chunk of the walk holds: pages of 200 give every one once,
 *        in key order (review round 1, Non-blocking 7: the chunk loop past one chunk)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedPage } = require('../../helpers/conceptPageGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-tapestries');

const ROUTE = '/api/tapestry/graph/list-tapestries';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-tapestries.js');
const SCOPE = path.join(ROOT, 'src/operations/catalog/export/_scope.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ANSWER_KEYS = ['cursor', 'kept', 'leftOut', 'lists', 'pov', 'tapestries', 'unread'];
const INPUTS = ['cursor', 'limit', 'lists', 'pov'];
const same = (a, b) => show(a) === show(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/list-tapestries.js does not exist yet (${ADR} Decision 4)`);
}
const q = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${ROUTE}?${text}` : ROUTE;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(params), caller });
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-tapestries-run-') }));

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 4); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.tapestries), `${id} answers { lists, pov, kept, leftOut, unread, tapestries, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
}
/** The seed's ids for the rows of an answer, in its order. */
const idsOf = (d, keys) => { const idOf = new Map(Object.entries(keys).map(([id, k]) => [k, id])); return d.tapestries.map((t) => idOf.get(t.tapestryKey) || t.tapestryKey); };
/** The seed's ids in tapestryKey order. */
const inKeyOrder = (ids, keys) => [...ids].sort((x, y) => (keys[x] < keys[y] ? -1 : keys[x] > keys[y] ? 1 : 0));

const LISTED = ['custom-nip', 'dog', 'image', 'bare', 'alpha-nip', 'no-address'];
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedPage();
  const file = seed.file(tmp('list-tapestries-main-'));
  const before = S.readState(file);
  const k = seed.keys;
  const all = { pov: 'everyone', limit: 200 };
  const unknown = crypto.randomUUID();
  const requests = [
    get('all', all),
    get('all-owner', { limit: 200 }),
    get('default', {}),
    get('all-1', { pov: 'everyone', limit: 1 }),
    get('lists-1', { lists: k['custom-nip'], pov: 'everyone', limit: 1 }),
    get('unknown', { lists: unknown }),
    get('entry', { lists: k['change-entry'] }),
    get('malformed', { lists: 'nope' }),
    get('limit-0', { limit: 0 }),
    get('limit-201', { limit: 201 }),
    get('pov-house', { pov: 'house' }),
    get('pov-admin', { pov: ADMIN }),
    get('bad-cursor', { cursor: 'not-a-cursor' }),
    get('unknown-input', { concept: k['custom-nip'] }),
    get('visitor', {}, 'visitor'),
    get('stranger', {}, 'stranger'),
    get('admin', all, 'admin'),
    get('route-cli', { lists: k['custom-nip'], pov: 'everyone' }),
    get('route-cli-refusal', { lists: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ];
  for (const id of LISTED) {
    requests.push(get(`lists-${id}`, { lists: k[id], ...all }));
    requests.push(get(`lists-owner-${id}`, { lists: k[id], limit: 200 }));
  }
  const a = runOver(file, requests, [
    { id: 'cli', argv: ['graph', 'list-tapestries', '--lists', k['custom-nip'], '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', 'list-tapestries', '--lists', unknown] },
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

test('LT1: it is listed for an admin as a GET read for the owner and admins, with inputs cursor, limit, lists and pov and its refusals; /docs lists it; its limit, cursor and pov are reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'list-tapestries');
  assert(e, `graph list-tapestries is listed for an admin (${ADR} Decision 4); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph list-tapestries', `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are cursor, limit, lists and pov; got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['unknown-node:404', 'unknown-pov:400', 'invalid-cursor:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, R: { limit: R.LIMIT_INPUT, cursor: R.CURSOR_INPUT, pov: R.POV_INPUT }, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-tapestries-decl-')) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its four query parameters; got ${show(x.docs)}`);
  for (const input of ['limit', 'cursor', 'pov']) assert(x.inputs[input] && x.R[input] && same(x.inputs[input].schema, x.R[input].schema), `its ${input} input is reads.js's ${input.toUpperCase()}_INPUT; got ${show(x.inputs[input])}`);
  assert(x.inputs.lists && !x.inputs.lists.required && x.inputs.lists.schema && typeof x.inputs.lists.schema.pattern === 'string', `lists is an optional tapestryKey (${ADR} Decision 4); got ${show(x.inputs.lists)}`);
});

test('LT2: without lists, the rows are the firmware concept tapestry\'s eight tapestries, in tapestryKey order, each R.NODE; the high peer\'s own concept named tapestry is no source; no JSON is read, so unread is 0 and lists null', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'all');
  assert(same(idsOf(d, k), inKeyOrder(seed.expected.tapestries, k)), `every element of the concept at firmware's address for tapestry, from everyone, in tapestryKey order (${ADR} Decision 4, Rows); got ${show(idsOf(d, k))}`);
  assert(d.tapestries.every((t) => same(Object.keys(t).sort(), NODE_KEYS)), `each row is R.NODE, ${show(NODE_KEYS)}; got ${show(d.tapestries[0])}`);
  assert(d.kept === 8 && d.leftOut === 0 && d.unread === 0 && d.lists === null && d.cursor === null, `kept 8, leftOut 0, unread 0, lists null, a null cursor; got ${show({ kept: d.kept, leftOut: d.leftOut, unread: d.unread, lists: d.lists, cursor: d.cursor })}`);
  const firmware = d.tapestries.find((t) => t.tapestryKey === k.firmware);
  assert(firmware && firmware.name === 'firmware' && firmware.address === seed.addresses.firmware && firmware.author === S.TA && firmware.own === true, `a row carries the tapestry's name, address, author and own; got ${show(firmware)}`);
});

test('LT3: from the owner, validation (by the low peer) is no row: seven rows, kept 7, leftOut 1; the default pov is the owner\'s', () => {
  const { a, seed, k } = main();
  for (const id of ['all-owner', 'default']) {
    const d = ok(a, id);
    if (id === 'all-owner') assert(same(idsOf(d, k), inKeyOrder(seed.expected.tapestriesByOwner, k)), `${id}: the tapestries the owner keeps, in key order (${ADR} Decision 4: "judged by the point of view as list-elements judges elements"); got ${show(idsOf(d, k))}`);
    assert(d.kept === 7 && d.leftOut === 1, `${id}: kept 7 and leftOut 1; got ${show({ kept: d.kept, leftOut: d.leftOut })}`);
  }
});

test('LT4: with lists, a tapestry is a row when its graph.nodes holds an entry whose uuid is the node\'s address: custom nip by firmware and validation, dog by firmware and physics, image by firmware; from the owner, validation is left out; kept and leftOut still count the walk', () => {
  const { a, seed, k } = main();
  for (const id of ['custom-nip', 'dog', 'image']) {
    const want = seed.expected.lists[id];
    const d = ok(a, `lists-${id}`);
    assert(same(idsOf(d, k), inKeyOrder(want.everyone, k)), `lists ${id}, from everyone: ${show(want.everyone)} (${ADR} Decision 4, lists); got ${show(idsOf(d, k))}`);
    assert(d.lists === k[id] && d.kept === 8 && d.leftOut === 0, `lists ${id}: the answer names the key; kept and leftOut count the tapestries the walk reaches; got ${show({ lists: d.lists, kept: d.kept, leftOut: d.leftOut })}`);
    const o = ok(a, `lists-owner-${id}`);
    assert(same(idsOf(o, k), inKeyOrder(want.owner, k)) && o.kept === 7 && o.leftOut === 1, `lists ${id}, from the owner: ${show(want.owner)}, kept 7, leftOut 1; got ${show({ rows: idsOf(o, k), kept: o.kept, leftOut: o.leftOut })}`);
  }
});

test('LT5: what a tapestry lists is read as export reads it: a bare string in graph.nodes lists nothing, nor does graph.imports, nor JSON with no graph; broken JSON and a tapestry with no json are unread, 2, from everyone and from the owner', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'lists-custom-nip');
  for (const id of ['stringy', 'imports-only', 'empty', 'broken', 'no-json']) {
    assert(!idsOf(d, k).includes(id), `${id} does not list custom nip (${ADR} Decision 4: _scope.js's listed keeps entries that are objects with a uuid; graph.nodes alone); got ${show(idsOf(d, k))}`);
  }
  for (const id of ['lists-custom-nip', 'lists-dog', 'lists-bare']) assert(ok(a, id).unread === seed.expected.unread.everyone, `${id}: unread counts broken and no json, 2 (${ADR} Decision 4: "A tapestry whose JSON it cannot read ... the answer counts it in unread"); got ${show(ok(a, id).unread)}`);
  for (const id of ['lists-owner-custom-nip', 'lists-owner-dog']) assert(ok(a, id).unread === seed.expected.unread.owner, `${id}: unread is 2 from the owner too; got ${show(ok(a, id).unread)}`);
});

test('LT6: a node no tapestry lists answers no rows: bare (a header none lists), Alpha NIP (an element), no address (a node with no uuid)', () => {
  const { a, k } = main();
  for (const id of ['bare', 'alpha-nip', 'no-address']) {
    const d = ok(a, `lists-${id}`);
    assert(d.tapestries.length === 0 && d.cursor === null && d.lists === k[id], `lists ${id}: no rows, a null cursor (${ADR} Decision 4: "A node with no address is listed by no tapestry"); got ${show(idsOf(d, k))}`);
  }
});

test('LT7: with lists, pages of 1, followed to the end, give firmware and validation once each, in key order, each page at most 1; without lists, pages of 1 give all eight', () => {
  const { a, seed, k } = main();
  assert(ok(a, 'lists-1').tapestries.length === 1, `lists custom nip at limit 1 gives one row; got ${show(ok(a, 'lists-1').tapestries.length)}`);
  const pages = follow(seed.file(tmp('list-tapestries-pages-')), {
    lists: { lists: k['custom-nip'], pov: 'everyone', limit: 1 },
    all: { pov: 'everyone', limit: 1 },
  });
  const listed = pages.lists.flatMap((p) => p.tapestries);
  assert(same(idsOf({ tapestries: listed }, k), inKeyOrder(seed.expected.lists['custom-nip'].everyone, k)) && pages.lists.every((p) => p.tapestries.length <= 1), `the pages give firmware and validation once, in key order (${ADR} Decision 4: "the read reads the walk in chunks until it has them"); got ${show(pages.lists.map((p) => idsOf(p, k)))}`);
  const every = pages.all.flatMap((p) => p.tapestries);
  assert(same(idsOf({ tapestries: every }, k), inKeyOrder(seed.expected.tapestries, k)) && pages.all.every((p) => p.kept === 8), `without lists, pages of 1 give all eight once, kept 8 on every page; got ${show(idsOf({ tapestries: every }, k))}`);
});

test('LT8: in a graph with no firmware concept tapestry, the answer is empty, with or without lists', () => {
  needDecl();
  const seed = S.seedGraph();
  const a = runOver(seed.file(tmp('list-tapestries-none-')), [
    get('none', { pov: 'everyone' }),
    get('none-lists', { pov: 'everyone', lists: seed.keys.A }),
  ]);
  for (const id of ['none', 'none-lists']) {
    const d = ok(a, id);
    assert(d.tapestries.length === 0 && d.kept === 0 && d.leftOut === 0 && d.unread === 0 && d.cursor === null, `${id}: no rows, kept 0, leftOut 0, unread 0 (${ADR} Decision 4: "With no such header, the answer is empty"); got ${show(d)}`);
  }
});

test('LT9: refusals: a key no node has (a change entry\'s too) is unknown-node naming lists; malformed keys, limits and povs; unknown inputs; a cursor that is none, or one read with other inputs; a visitor 401 and a stranger 403; an admin reads what the owner reads', () => {
  const { a, seed, k } = main();
  refused(a, 'unknown', 404, 'unknown-node', 'lists');
  refused(a, 'entry', 404, 'unknown-node', 'lists');
  refused(a, 'malformed', 400, 'invalid-input', 'lists');
  refused(a, 'limit-0', 400, 'invalid-input', 'limit');
  refused(a, 'limit-201', 400, 'invalid-input', 'limit');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'bad-cursor', 400, 'invalid-cursor');
  refused(a, 'unknown-input', 400, 'unknown-input', 'concept');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin').tapestries, ok(a, 'all').tapestries), 'an admin reads what the owner reads');
  const allCursor = ok(a, 'all-1').cursor;
  const listsCursor = ok(a, 'lists-1').cursor;
  assert(typeof allCursor === 'string' && typeof listsCursor === 'string', `pages of 1 give cursors; got ${show({ allCursor, listsCursor })}`);
  const b = runOver(seed.file(tmp('list-tapestries-cursor-')), [
    get('to-lists', { lists: k['custom-nip'], pov: 'everyone', limit: 1, cursor: allCursor }),
    get('to-all', { pov: 'everyone', limit: 1, cursor: listsCursor }),
    get('to-dog', { lists: k.dog, pov: 'everyone', limit: 1, cursor: listsCursor }),
    get('to-owner', { lists: k['custom-nip'], limit: 1, cursor: listsCursor }),
  ]);
  for (const id of ['to-lists', 'to-all', 'to-dog', 'to-owner']) refused(b, id, 400, 'invalid-cursor');
});

test('LT10: the answer is { lists, pov, kept, leftOut, unread, tapestries, cursor }; every answer validates against the declared result', () => {
  const { a } = main();
  const d = ok(a, 'lists-custom-nip');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}; got ${show(Object.keys(d))}`);
  assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']), `pov is { name, observer, cutoff, scored }; got ${show(d.pov)}`);
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-tapestries-result-')) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ['all', 'all-owner', 'all-1', 'lists-1', 'lists-custom-nip', 'lists-owner-dog', 'lists-bare', 'lists-no-address']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('LT11: it only reads: every statement a read, the graph as it was, nothing signed or published', () => {
  const { a, before, after } = main();
  ok(a, 'lists-custom-nip');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `list-tapestries opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('LT12: the command graph list-tapestries --lists <key> --pov everyone prints the route\'s body; its refusal exits 1 and prints the route\'s', () => {
  const { a } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
});

test('LT13: one source: list-tapestries.js takes jsonOf and listed from ../export/_scope, which exports both, and firmwareUuid from ./_concepts; it holds no 64-character hex', () => {
  const child = spawnSync(process.execPath, ['-e', `const m = require(${JSON.stringify(SCOPE)}); process.stdout.write('RESULT:' + JSON.stringify({ jsonOf: typeof m.jsonOf, listed: typeof m.listed, read: typeof m.listed === 'function' ? m.listed([{ uuid: 'a' }, 'b', { uuid: '' }, { slug: 'c' }, null]) : null }))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-tapestries-scope-')) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x && x.jsonOf === 'function' && x.listed === 'function', `export/_scope.js exports jsonOf and listed (${ADR} Implementation notes); got ${show(x)} ${(child.stderr || '').slice(-300)}`);
  assert(same(x.read, ['a']), `listed is unchanged: it keeps the uuid of each object entry with a uuid; got ${show(x.read)}`);
  needDecl();
  const code = fs.readFileSync(DECL, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const scopeReq = /require\(\s*['"]\.\.\/export\/_scope(?:\.js)?['"]\s*\)/;
  assert(scopeReq.test(code) && /\bjsonOf\b/.test(code) && /\blisted\b/.test(code), `list-tapestries.js takes jsonOf and listed from ../export/_scope, so one list is read one way (${ADR} Decision 4)`);
  assert(/require\(\s*['"]\.\/_concepts(?:\.js)?['"]\s*\)/.test(code) && /\bfirmwareUuid\b/.test(code), `list-tapestries.js finds the firmware concept tapestry through _concepts.js's firmwareUuid (${ADR} Decision 4)`);
  assert(!/[0-9a-f]{64}/.test(code), 'list-tapestries.js holds no 64-character hex');
});

test('LT14: the catalog: §1 has a list-tapestries row citing ADR tapestry-explorer-read/0003 and saying it is built; "At a glance" counts it among the graph reads', () => {
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith('| `list-tapestries` |')) || '';
  for (const w of ['`lists?`', '`pov?`', '`limit?`', '`cursor?`', '`unread`', '`graph.nodes`', 'tapestry-explorer-read/0003', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 list-tapestries row names ${w}; got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', ['list-tapestries']);
  assert(counted.length === 0, `"At a glance" counts list-tapestries among the graph reads; ${counted.join('; ')}`);
});

/**
 * The seed with `n` more tapestries by the assistant under the firmware concept tapestry, each listing dog, written as
 * conceptPageGraph.js writes a tapestry: an element held by the tapestry superset, its JSON in a json tag. Gives the
 * state's file and the keys of every tapestry that lists dog.
 */
function widened(n) {
  const seed = seedPage();
  const s = seed.state;
  const sup = s.nodes.find((x) => x.props.uuid === `39999:${S.TA}:tapestry-superset`);
  assert(sup, 'the seed holds the firmware concept tapestry\'s superset');
  const json = JSON.stringify({ tapestry: { slug: 'wide' }, graph: { nodes: [{ uuid: seed.addresses.dog, slug: 'dog' }] } });
  const added = [];
  for (let i = 0; i < n; i++) {
    const key = crypto.randomUUID();
    const t = { eid: s.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { kind: 39999, uuid: `39999:${S.TA}:wide-${i}`, name: `wide ${i}`, pubkey: S.TA, tapestryKey: key } };
    const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { type: 'json', value: json, tapestryKey: crypto.randomUUID() } };
    s.nodes.push(t, tag);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: sup.eid, to: t.eid, props: {} });
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: t.eid, to: tag.eid, props: {} });
    added.push(key);
  }
  const listers = [...seed.expected.lists.dog.everyone.map((id) => seed.keys[id]), ...added].sort();
  return { file: seed.file(tmp('list-tapestries-wide-')), listers, dog: seed.keys.dog };
}

test('LT15: with lists, a node that 207 tapestries list, past one chunk of 200 in the walk: pages of 200, followed to the end, give each once, in key order, with unread counting the whole walk on each page', () => {
  needDecl();
  const { file, listers, dog } = widened(205);
  const pages = follow(file, { wide: { lists: dog, pov: 'everyone', limit: 200 } }).wide;
  const got = pages.flatMap((p) => p.tapestries.map((t) => t.tapestryKey));
  assert(pages.length === 2 && pages[0].tapestries.length === 200 && pages[1].tapestries.length === 7, `two pages, of 200 and 7 rows; got ${show(pages.map((p) => p.tapestries.length))}`);
  assert(same(got, listers), `the pages give the ${listers.length} tapestries that list dog once each, in key order (${ADR} Decision 4: "the read reads the walk in chunks until it has them"); got ${got.length} row(s), ${new Set(got).size} distinct, ${same([...got].sort(), got) ? 'in' : 'out of'} key order`);
  assert(pages.every((p) => p.unread === 2 && p.lists === dog), `each page counts the whole walk's unread JSON, 2, and names the node; got ${show(pages.map((p) => [p.unread, p.lists]))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
