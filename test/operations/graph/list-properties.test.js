'use strict';
/**
 * graph list-properties: a concept's property nodes, each with its type, whether it is required, its parents and the
 * concepts its values come from, and the fields its JSON Schema names with no property node (story
 * tapestry-explorer-read #4). Its own suite (ADR graph-operations-foundation/0001 Decision 12), run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md (Decisions 1 and 10)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md
 *
 * Stack-free, over test/helpers/conceptPartsGraph.js's seed for test/helpers/graphFake.js. The hand answers stand in
 * seed.expected.properties.
 *
 *   PR1  it is listed for an admin as a GET read for the owner and admins, with its inputs and refusals; /docs lists it
 *   PR2  the rows are every keyed node of the properties walk, once; total equals list-concepts' counts.properties for
 *        every concept of the seed, from everyone and from the owner (D7)
 *   PR3  dog's one row and custom nip's five rows, by hand, with R.NODE's facts
 *   PR4  legacy thing's old shapes: a type from property.type, a type tag or a list of types; required from the parent's
 *        list or the node's own flag; a description from the JSON or a tag alone
 *   PR5  place, deep and tangle: any depth; a node with no Property label and a node with no key are no rows; the low
 *        peer's property counts; a keyless parent reads a null key; two parents by name, required when either requires it
 *   PR6  sources: a source concept by its header, a set with no concept as null, in the concept's name order
 *   PR7  the answer is { concept, pov, total, properties, schemaFields, cursor }; rows come in tapestryKey order
 *   PR8  pages of 2, followed to the end, give every row once; total and schemaFields stand on every page
 *   PR9  schemaFields: dog's three fields, place's four by path in stored order, item fields left out, none for
 *        custom nip, and none with no section
 *   PR10 no primary property, two, a schema that does not read and no schema: rows, a null required, read false
 *   PR11 a cursor belongs to its concept and its point of view
 *   PR12 refusals: missing-input, unknown-node, not-a-concept, unknown-pov, invalid-cursor, malformed inputs, 401 and 403
 *   PR13 every answer validates against the declared result
 *   PR14 it only reads
 *   PR15 the command graph list-properties prints the route's body, refusals included
 *   PR16 one source (propertiesWalk and conceptNode from ./_conceptParts), no 64-character hex, and the catalog row
 *   PR17 a field's path runs through any node of IS_A_PROPERTY_OF: place's ext sits under phone, a node with no
 *        Property label, so ext is a row under phone, and withNoNode holds phone and not phone.ext (review round 1,
 *        Blocking 2)
 *   PR18 only a keyed node stands for a field: place's ghost, a Property node with no key, holds echo, so withNoNode
 *        holds ghost and not ghost.echo (review round 2, Non-blocking 1)
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/list-properties.js does not exist yet, and the catalog's
 * §1 has no list-properties row (ADR tapestry-explorer-read/0004 Decision 1).
 *
 * EXPECTED AFTER REVIEW ROUND 1's TESTS: PR17 fails, and so do PR8 and PR9, which compare place's schemaFields with the
 * hand answer. Each fails for one reason: the schemaFields walk links a node only to parents labelled Property, so
 * phone.ext has no path and reads as a field with no node. Every other test passes.
 *
 * Review round 2 added PR18. It guards the key half of the same rule, so it passes now and fails when a node with no
 * key may stand for a field.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { PEERS } = require('../../helpers/elementsGraph');
const { seedParts } = require('../../helpers/conceptPartsGraph');

const { ROOT, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-properties');

const NAME = 'list-properties';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const CONCEPTS = '/api/tapestry/graph/list-concepts';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0004';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ROW_KEYS = [...NODE_KEYS, 'description', 'parents', 'primary', 'required', 'type', 'valuesFrom'].sort();
const ANSWER_KEYS = ['concept', 'cursor', 'pov', 'properties', 'schemaFields', 'total'];
const INPUTS = ['concept', 'cursor', 'limit', 'pov'];
/** JSON with every object's keys sorted, so a comparison holds whatever order an answer writes its keys in. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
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
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.properties), `${id} answers { concept, pov, total, properties, schemaFields, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

/**
 * The rows of answer `d` against the hand answers of concept `id`: the same nodes, each once, and for each hand row
 * that isn't null, the same primary, parents, type, required, description and valuesFrom.
 */
function compare(label, d, seed, id) {
  const want = seed.expected.properties[id].rows;
  const idOf = new Map(Object.entries(seed.keys).map(([i, k]) => [k, i]));
  const wrong = [];
  const seen = new Set();
  for (const r of d.properties) {
    const rid = idOf.get(r.tapestryKey) || r.tapestryKey;
    if (seen.has(rid)) wrong.push(`${rid} is a row twice`);
    seen.add(rid);
    if (!(rid in want)) { wrong.push(`${rid} (${show(r.name)}) is a row, and no property node of ${id}'s walk`); continue; }
    const w = want[rid];
    if (w === null) continue;
    for (const f of ['primary', 'type', 'required', 'description']) if (r[f] !== w[f]) wrong.push(`${rid}: ${f} ${show(r[f])}, want ${show(w[f])}`);
    for (const f of ['parents', 'valuesFrom']) if (!same(r[f], w[f])) wrong.push(`${rid}: ${f} ${show(r[f])}, want ${show(w[f])}`);
  }
  for (const rid of Object.keys(want)) if (!seen.has(rid)) wrong.push(`${rid} is missing`);
  assert(wrong.length === 0, `${label} (${ADR} Decision 1): ${wrong.join('; ')}`);
}

const CONCEPT_IDS = Object.keys(seedParts().expected.properties);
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
    get('cn-default', { concept: k['custom-nip'] }),
    get('cn-2', { concept: k['custom-nip'], pov: 'everyone', limit: 2 }),
    { id: 'counts-everyone', method: 'GET', url: q(CONCEPTS, { pov: 'everyone', limit: 200, counts: true }), caller: 'owner' },
    { id: 'counts-owner', method: 'GET', url: q(CONCEPTS, { limit: 200, counts: true }), caller: 'owner' },
    get('missing', { pov: 'everyone' }),
    get('unknown', { concept: unknown }),
    get('entry', { concept: k['change-entry'] }),
    get('superset', { concept: k['dog-superset'] }),
    get('element', { concept: k.rover }),
    get('property', { concept: k['cn-name'] }),
    get('malformed', { concept: 'nope' }),
    get('limit-0', { concept: k['custom-nip'], limit: 0 }),
    get('limit-201', { concept: k['custom-nip'], limit: 201 }),
    get('pov-house', { concept: k['custom-nip'], pov: 'house' }),
    get('pov-admin', { concept: k['custom-nip'], pov: ADMIN }),
    get('pov-owner-hex', { concept: k['custom-nip'], pov: OWNER, limit: 200 }),
    get('bad-cursor', { concept: k['custom-nip'], cursor: 'not-a-cursor' }),
    get('unknown-input', { concept: k['custom-nip'], property: k['cn-name'] }),
    get('visitor', { concept: k['custom-nip'] }, 'visitor'),
    get('stranger', { concept: k['custom-nip'] }, 'stranger'),
    get('admin', { concept: k['custom-nip'], ...all }, 'admin'),
    get('route-cli', { concept: k['custom-nip'], pov: 'everyone' }),
    get('route-cli-refusal', { concept: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', NAME, '--concept', k['custom-nip'], '--pov', 'everyone'] },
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

test('PR1: it is listed for an admin as a GET read for the owner and admins, with inputs concept, cursor, limit and pov and list-sets\' refusals; /docs lists it; its limit, cursor and pov are reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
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
  assert(x.inputs.concept && x.inputs.concept.required === true, `concept is required (${ADR} Decision 1); got ${show(x.inputs.concept)}`);
});

test('PR2: the rows are every keyed node the properties walk reaches, each once, whoever wrote it; total equals list-concepts\' counts.properties for every concept of the seed, from everyone and from the owner (D7)', () => {
  const { a, seed, k } = main();
  const wrong = [];
  for (const pov of ['everyone', 'owner']) {
    const counts = a.req(`counts-${pov}`);
    assert(counts.status === 200, `list-concepts with counts answers 200 from ${pov}; got ${counts.status} ${show(counts.body).slice(0, 300)}`);
    const byKey = new Map(counts.body.data.concepts.map((c) => [c.tapestryKey, c.counts]));
    for (const id of CONCEPT_IDS) {
      const d = ok(a, pov === 'everyone' ? id : `${id}-owner`);
      const want = Object.keys(seed.expected.properties[id].rows).map((x) => k[x]).sort();
      const got = d.properties.map((r) => r.tapestryKey);
      if (!same([...got].sort(), want) || new Set(got).size !== got.length) wrong.push(`${pov}: ${id}'s rows are ${show(d.properties.map((r) => r.name))}, want ${show(Object.keys(seed.expected.properties[id].rows))}`);
      const c = byKey.get(k[id]);
      if (d.total !== want.length || !c || d.total !== c.properties) wrong.push(`${pov}: ${id}'s total ${show(d.total)}, want ${want.length}, list-concepts' counts.properties ${show(c && c.properties)}`);
    }
  }
  assert(wrong.length === 0, `the rows follow propertiesWalk, the walk counts.properties counts (${ADR} Decision 1, Rows; D7): ${wrong.join('; ')}`);
});

test('PR3: dog has one row, its primary property: primary, under its JSON Schema node, type object, required, with its description tag; custom nip has its primary property, name and slug (string, required), description (string, with a description) and kinds (array)', () => {
  const { a, seed } = main();
  const dog = ok(a, 'dog');
  compare('dog\'s rows', dog, seed, 'dog');
  const r = dog.properties[0];
  assert(r && r.name === 'primary property for the concept of dogs' && r.address === seed.addresses['dog-pp'] && r.author === S.TA && r.own === true, `a row carries R.NODE's facts: name, address, author, own; got ${show(r)}`);
  assert(r.parents.length === 1 && r.parents[0].name === 'JSON schema for the concept of dogs', `dog's primary property sits under "JSON schema for the concept of dogs"; got ${show(r.parents)}`);
  compare('custom nip\'s rows', ok(a, 'custom-nip'), seed, 'custom-nip');
  const shaped = CONCEPT_IDS.flatMap((id) => ok(a, id).properties).filter((x) => !same(Object.keys(x).sort(), x.primary ? [...ROW_KEYS, 'primaryFor'].sort() : ROW_KEYS));
  assert(shaped.length === 0, `each row is ${show(ROW_KEYS)}, and primaryFor on a primary property's (ADR graph-operations-first-slice/0139 Decision 3), in that key set and no other; got ${show(shaped.slice(0, 2))}`);
});

test('PR4: legacy thing\'s old shapes: type from property.type, a type tag or a list of types (its first type that is not null); required from the parent\'s property.required list or the node\'s own flag; a description from the JSON or from a tag alone; no stored type reads null', () => {
  const { a, seed } = main();
  compare('legacy thing\'s rows', ok(a, 'legacy-thing'), seed, 'legacy-thing');
});

test('PR5: place, deep and tangle: rows to any depth (deep\'s 41, past 33 levels); a node with no Property label and a node with no key are no rows; the low peer\'s property counts from the owner too; a keyless parent reads a null key; two parents by name, required when either requires it', () => {
  const { a, seed } = main();
  compare('place\'s rows', ok(a, 'place'), seed, 'place');
  compare('place\'s rows from the owner', ok(a, 'place-owner'), seed, 'place');
  const city = ok(a, 'place').properties.find((r) => r.tapestryKey === seed.keys['pl-city']);
  assert(city && city.author === PEERS.lo && city.own === false, `city is the low peer's, so its author is that peer and own is false; got ${show(city)}`);
  const deep = ok(a, 'deep');
  assert(deep.properties.length === 41 && deep.total === 41, `deep has 41 rows: its primary property and d1 to d40; got ${deep.properties.length}, total ${show(deep.total)}`);
  compare('deep\'s rows', deep, seed, 'deep');
  compare('tangle\'s rows', ok(a, 'tangle'), seed, 'tangle');
});

test('PR6: sources: breed takes its values from the superset of dog breed, with that concept; color from the set colors, with a null concept; mixed from ant, then Zebra (by name without case), then colors last', () => {
  const { a, seed } = main();
  compare('sources\' rows', ok(a, 'sources'), seed, 'sources');
});

test('PR7: the answer is { concept, pov, total, properties, schemaFields, cursor }: concept is the key asked, pov is reads.js\'s; rows come in tapestryKey order; one page of 200 gives a null cursor', () => {
  const { a, k } = main();
  const d = ok(a, 'deep');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}; got ${show(Object.keys(d))}`);
  assert(d.concept === k.deep, `concept is the tapestryKey asked; got ${show(d.concept)}`);
  assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']) && d.pov.name === 'everyone', `pov is { name, observer, cutoff, scored }; got ${show(d.pov)}`);
  const owner = ok(a, 'cn-default');
  assert(owner.pov.name === 'owner', `with no pov the read is from the owner; got ${show(owner.pov)}`);
  const keys = d.properties.map((r) => r.tapestryKey);
  assert(same(keys, [...keys].sort(byCode)), `rows in tapestryKey order (${ADR} Decision 1, Order and paging); got ${show(keys)}`);
  assert(d.cursor === null, `one page of 200 holds them all, so the cursor is null; got ${show(d.cursor)}`);
});

test('PR8: pages of 2, followed to the end, give every row once in tapestryKey order; total and schemaFields stand the same on every page', () => {
  const { a, seed, k } = main();
  const first = ok(a, 'cn-2');
  assert(first.properties.length === 2 && typeof first.cursor === 'string', `limit 2 gives two rows and a cursor; got ${show({ rows: first.properties.length, cursor: first.cursor })}`);
  const pages = follow(seed.file(tmp(`${NAME}-pages-`)), {
    cn: { concept: k['custom-nip'], pov: 'everyone', limit: 2 },
    place: { concept: k.place, pov: 'everyone', limit: 2 },
  });
  for (const [id, whole] of [['cn', 'custom-nip'], ['place', 'place']]) {
    const rows = pages[id].flatMap((p) => p.properties);
    const one = ok(a, whole);
    assert(same(rows, one.properties), `${whole}: the pages give the rows one page of 200 gives, in its order; got ${show(rows.map((r) => r.name))}`);
    assert(pages[id].every((p) => p.total === one.total && p.properties.length <= 2), `${whole}: total counts the whole list on every page; got ${show(pages[id].map((p) => p.total))}`);
    assert(pages[id].every((p) => same(p.schemaFields, seed.expected.properties[whole].schemaFields)), `${whole}: schemaFields stands on every page, the same on each (${ADR} Decision 1); got ${show(pages[id].map((p) => p.schemaFields))}`);
  }
});

test('PR9: schemaFields names the fields of the concept\'s own section with no property node: dog\'s slug, breed and name; place\'s phone, address.zip, contact, contact.email and ghost in stored order, with item fields left out; none for custom nip; none with no section', () => {
  const { a, seed } = main();
  const wrong = [];
  for (const id of ['dog', 'place', 'custom-nip', 'legacy-thing', 'tangle', 'deep', 'sources']) {
    const d = ok(a, id);
    const want = seed.expected.properties[id].schemaFields;
    if (!same(d.schemaFields, want)) wrong.push(`${id}: ${show(d.schemaFields)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `schemaFields is { read, withNoNode } over the section properties[oKey], each parent before what sits under it, joined by dots (${ADR} Decision 1, The fields with no property node): ${wrong.join('; ')}`);
});

test('PR10: no pp has no rows, total 0 and its x and y in withNoNode; two pp has two primary rows; broken schema reads required null and read false; no schema has its primary property under no parent, required null and read false', () => {
  const { a, seed } = main();
  const np = ok(a, 'no-pp');
  assert(np.properties.length === 0 && np.total === 0 && np.cursor === null, `a concept with no primary property has no rows, total 0 and a null cursor (${ADR} Decision 10, case 6); got ${show({ rows: np.properties.length, total: np.total, cursor: np.cursor })}`);
  assert(same(np.schemaFields, seed.expected.properties['no-pp'].schemaFields), `no pp's schema names x and y, and no property node stands for them; got ${show(np.schemaFields)}`);
  compare('two pp\'s rows (Decision 10, case 6)', ok(a, 'two-pp'), seed, 'two-pp');
  for (const id of ['broken-schema', 'no-schema']) {
    const d = ok(a, id);
    compare(`${id}'s rows (Decision 10, case 7)`, d, seed, id);
    assert(same(d.schemaFields, { read: false, withNoNode: [] }), `${id}: schemaFields reads { read: false, withNoNode: [] } when schemaOf gives no schema (Decision 10, case 8); got ${show(d.schemaFields)}`);
  }
});

test('PR11: a cursor belongs to its concept and its point of view: custom nip\'s is refused for dog and from the owner', () => {
  const { a, seed, k } = main();
  const cursor = ok(a, 'cn-2').cursor;
  const b = runOver(seed.file(tmp(`${NAME}-cursor-`)), [
    get('dog', { concept: k.dog, pov: 'everyone', limit: 2, cursor }),
    get('owner', { concept: k['custom-nip'], limit: 2, cursor }),
    get('own', { concept: k['custom-nip'], pov: 'everyone', limit: 2, cursor }),
  ]);
  refused(b, 'dog', 400, 'invalid-cursor');
  refused(b, 'owner', 400, 'invalid-cursor');
  ok(b, 'own');
});

test('PR12: refusals: no concept is missing-input; a key no node has (a change entry\'s too) is unknown-node; a superset, an element or a property is not-a-concept; malformed keys, limits and povs; unknown inputs; a visitor gets 401 and a stranger 403; an admin reads what the owner reads', () => {
  const { a } = main();
  refused(a, 'missing', 400, 'missing-input', 'concept');
  refused(a, 'unknown', 404, 'unknown-node', 'concept');
  refused(a, 'entry', 404, 'unknown-node', 'concept');
  refused(a, 'superset', 409, 'not-a-concept', 'concept');
  refused(a, 'element', 409, 'not-a-concept', 'concept');
  refused(a, 'property', 409, 'not-a-concept', 'concept');
  refused(a, 'malformed', 400, 'invalid-input', 'concept');
  refused(a, 'limit-0', 400, 'invalid-input', 'limit');
  refused(a, 'limit-201', 400, 'invalid-input', 'limit');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'bad-cursor', 400, 'invalid-cursor');
  refused(a, 'unknown-input', 400, 'unknown-input', 'property');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin').properties, ok(a, 'custom-nip').properties), 'an admin reads what the owner reads');
  assert(same(ok(a, 'pov-owner-hex').properties, ok(a, 'custom-nip-owner').properties), 'the owner\'s pubkey as pov reads as pov owner');
});

test('PR13: every answer validates against the declared result', () => {
  needDecl();
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const { a } = main();
  for (const id of [...CONCEPT_IDS, ...CONCEPT_IDS.map((x) => `${x}-owner`), 'cn-2']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('PR14: it only reads: every statement a read, the graph as it was, nothing signed or published', () => {
  const { a, before, after } = main();
  ok(a, 'custom-nip');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('PR15: the command graph list-properties --concept <key> --pov everyone prints the route\'s body; its refusal exits 1 and prints the route\'s', () => {
  const { a } = main();
  needDecl();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
});

test('PR16: one source: list-properties.js takes propertiesWalk and conceptNode from ./_conceptParts and holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0004, and "At a glance" counts it among the graph reads', () => {
  needDecl();
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(/require\(\s*['"]\.\/_conceptParts(?:\.js)?['"]\s*\)/.test(code) && /\bpropertiesWalk\b/.test(code) && /\bconceptNode\b/.test(code), `${NAME}.js takes propertiesWalk and conceptNode from ./_conceptParts, so its rows equal counts.properties (${ADR} Decision 1, Rows; D7)`);
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`concept`', '`pov?`', '`limit?`', '`cursor?`', '`properties`', '`schemaFields`', '`total`', '`pov`', '`cursor`', 'tapestry-explorer-read/0004', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 1); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('PR17: a field\'s path runs through any node of IS_A_PROPERTY_OF, whatever its labels: place\'s property ext sits under the node phone, which has no Property label; ext is a row whose one parent is phone, and withNoNode holds phone and not phone.ext, from everyone and from the owner', () => {
  const { a, seed, k } = main();
  const want = seed.expected.properties.place.schemaFields.withNoNode;
  const wrong = [];
  for (const id of ['place', 'place-owner']) {
    const d = ok(a, id);
    const ext = d.properties.find((r) => r.tapestryKey === k['pl-ext']);
    if (!ext) wrong.push(`${id}: ext is no row`);
    else if (!same(ext.parents, [{ tapestryKey: k['pl-phone'], name: 'phone' }])) wrong.push(`${id}: ext's parents read ${show(ext.parents)}, want phone alone`);
    if (d.properties.some((r) => r.tapestryKey === k['pl-phone'])) wrong.push(`${id}: phone, with no Property label, is a row`);
    const got = d.schemaFields.withNoNode;
    if (!got.includes('phone')) wrong.push(`${id}: withNoNode lacks phone, which no property node stands for`);
    if (got.includes('phone.ext')) wrong.push(`${id}: withNoNode holds phone.ext, though ext stands for it`);
    if (!same(got, want)) wrong.push(`${id}: withNoNode reads ${show(got)}`);
  }
  assert(wrong.length === 0, `PR17 expects place's withNoNode to read ${show(want)}. A field has a node when a property node of the walk carries its path: the names of the nodes from just under a primary property down to it, through IS_A_PROPERTY_OF, with no label asked of the nodes between. phone has no Property label, so it stands for no field; ext, a keyed property node under it, stands for phone.ext (${ADR} Decision 1, The fields with no property node; review round 1, Blocking 2). ${wrong.join('; ')}`);
});

test('PR18: only a keyed property node stands for a field: place\'s ghost is a Property node with no key, and echo, keyed, sits under it; withNoNode holds ghost and not ghost.echo, from everyone and from the owner', () => {
  const { a, seed } = main();
  const want = seed.expected.properties.place.schemaFields.withNoNode;
  const wrong = [];
  for (const id of ['place', 'place-owner']) {
    const got = ok(a, id).schemaFields.withNoNode;
    if (!got.includes('ghost')) wrong.push(`${id}: withNoNode lacks ghost, which has no key and so stands for no field`);
    if (got.includes('ghost.echo')) wrong.push(`${id}: withNoNode holds ghost.echo, though echo, a keyed property node, stands for it`);
    if (!same(got, want)) wrong.push(`${id}: withNoNode reads ${show(got)}`);
  }
  assert(wrong.length === 0, `PR18 expects place's withNoNode to read ${show(want)}. A node with no key, or a key of {}, is no row, so it stands for no field, while a path still runs through it (${ADR} Decision 1, The fields with no property node; review round 2, Non-blocking 1). ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
