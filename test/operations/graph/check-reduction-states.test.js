'use strict';
/**
 * graph check-reduction-states: for up to 100 words, whether each is reduced, can be, or can't be yet, and what is in the
 * way.
 *
 *   Story: engineering-team/stories/graph-node-reduction/1-node-reduction.md
 *   ADR:   engineering-team/decisions/graph-node-reduction/0001-one-set-of-rules-a-hundred-words-at-a-time.md
 *          (Decisions 1 to 3)
 *   Plan:  engineering-team/stories/graph-node-reduction/1-node-reduction.test-plan.md
 *
 * Stack-free. It runs over graphs of other suites, each with its own Tapestry LMDB: `verdict`, of
 * check-reduction-readiness-verdict.test.js; `readiness`, of check-reduction-readiness.test.js; and `atoms`, of
 * test/helpers/atomsGraph.js, with these words reduced by hand:
 *   lop      its Atoms say what it says
 *   dutch    its Atoms leave out its note
 *   double   its Atoms say what it says, but the JSON Schema of pet asks for a field it doesn't have
 *   twofold  its Tapestry JSON is gone
 * In `verdict`, four parts of dog that only a relationship names are elements of word too. A fourth graph, `order`, is
 * `atoms` with pet called zoo, and no Tapestry JSON for the JSON Schemas of word and of pet.
 *
 *   RS1 [AC1] each state, by hand: reduced, ready, not ready, a part of a concept, and a key that is no word's
 *   RS2 [AC2] for every node of the four graphs, the answer is what graph check-reduction-readiness' answer comes to,
 *             whether asked alone or among a hundred
 *   RS3 [AC3] what is in the way, by hand, with three names at most and how many more
 *   RS4 [AC3] stateOf: each reason there is, from an answer made by hand; one for every row that doesn't pass, none for a
 *             row that waits; a name once
 *   RS5 [AC5] a reduced word's Atoms: current, out of date either way, or not to be told
 *   RS6 [AC9] twelve statements at most, for 3 words or 100; one word with Atoms adds its own
 *   RS7 [AC11] it changes neither the graph nor the store
 *   RS8       one entry for each key asked, in order; 1 to 100 keys; who may read; refusals; the point of view
 *   RS9       the declared result; the command; the catalog; no hex key
 *   RS10 [AC2] one set of rules: the three operations and this one all judge by _readiness.js
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no operation graph check-reduction-states, no _readinessFacts.js
 * and no _reductionState.js.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/operationsCatalog');
const A = require('../../helpers/atomsGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-reduction-states');

const NAME = 'check-reduction-states';
const DIR = path.join(ROOT, 'src/operations/catalog/graph');
const DECL = path.join(DIR, `${NAME}.js`);
const STATE = path.join(DIR, '_reductionState.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR graph-node-reduction/0001';
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const same = (a, b) => canon(a) === canon(b);
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const need = (file) => assert(fs.existsSync(file), `${path.relative(ROOT, file)} does not exist yet (${ADR})`);
const get = (id, op, params, caller = 'owner') => ({ id, method: 'GET', url: `/api/tapestry/graph/${op}?${new URLSearchParams(params)}`, caller });
const many = (id, nodes, query = { pov: 'everyone' }, caller = 'owner') => get(id, NAME, [...nodes.map((k) => ['nodes', k]), ...Object.entries(query)], caller);
const one = (id, key) => get(id, 'check-reduction-readiness', { node: key, pov: 'everyone' });

// ── the run, once ───────────────────────────────────────────────────────────────────────────────

/** The atoms graph, with four words reduced by hand. */
function reduceSome(seed) {
  seed.atomize('lop');
  seed.atomize('dutch', (row) => (row.path === 'rabbitBreed.note' ? null : row));
  seed.atomize('double');
  seed.atomize('twofold');
  const its = (id) => seed.entries.findIndex(([k]) => k === seed.keys[id]);
  const [, schema] = seed.entries[its('pet-schema')];
  const pet = schema.jsonSchema.properties.pet;
  seed.entries[its('pet-schema')][1] = { ...schema, jsonSchema: { ...schema.jsonSchema, properties: { pet: { ...pet, required: ['name'] } } } };
  seed.entries.splice(its('twofold'), 1);
}

/** The verdict graph, where dog's parts that no label names are words. */
const WIRED = [['dog-properties', 'properties'], ['dog-tree', 'propertyTreeGraph'], ['dog-concept-graph', 'conceptGraph'], ['dog-core', 'coreNodesGraph']];
function wordsOfParts(seed) {
  const eid = (id) => seed.state.nodes.find((n) => n.props.tapestryKey === seed.keys[id]).eid;
  for (const [id] of WIRED) seed.state.rels.push({ eid: seed.state.nextEid++, type: 'HAS_ELEMENT', from: eid('word-superset'), to: eid(id), props: {} });
  return seed;
}
function unusable(seed) {
  seed.state.nodes.find((n) => n.props.tapestryKey === seed.keys.pet).props.name = 'zoo';
  for (const id of ['word-schema', 'pet-schema']) seed.entries.splice(seed.entries.findIndex(([k]) => k === seed.keys[id]), 1);
}

const idsOf = (keys) => Object.keys(keys).filter((id) => UUID.test(String(keys[id])));
let MAIN = null;
async function main() {
  need(DECL);
  need(STATE);
  if (MAIN) return MAIN;
  const { seedVerdict } = require('./check-reduction-readiness-verdict.test.js');
  const { seedReadiness } = require('./check-reduction-readiness.test.js');
  const requests = (keys) => {
    const ids = idsOf(keys);
    const asked = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => many(`many-${i}`, ids.slice(100 * i, 100 * i + 100).map((id) => keys[id])));
    return [...asked, ...ids.map((id) => one(`one-${id}`, keys[id]))];
  };
  const r = await A.runScenes({
    verdict: { seed: wordsOfParts(seedVerdict()), requests },
    readiness: { seed: seedReadiness(), requests },
    atoms: { before: reduceSome, requests: (keys) => [...requests(keys), many('alone', [keys.burrow])] },
    order: { before: unusable, requests },
  });
  for (const s of Object.values(r.scenes)) {
    s.ids = idsOf(s.seed.keys);
    s.entry = new Map();
    for (let i = 0; i * 100 < s.ids.length; i++) {
      const x = s.a.req(`many-${i}`);
      assert(x.status === 200, `answers 200 (${ADR} Decision 2); got ${x.status} ${show(x.body).slice(0, 400)}`);
      const by = new Map(x.body.data.entries.map((e) => [e.node, e]));
      for (const id of s.ids.slice(100 * i, 100 * i + 100)) s.entry.set(id, by.get(s.seed.keys[id]));
    }
  }
  MAIN = r;
  return MAIN;
}
const entry = async (scene, id) => { const e = (await main()).scenes[scene].entry.get(id); assert(e, `${scene}: an entry for ${id}`); return e; };
/** An entry's reasons in short: { reason: names }, with '+n' last for n more. */
const said = (e) => Object.fromEntries(e.reasons.map((r) => [r.reason, [...r.names, ...(r.more ? [`+${r.more}`] : [])]]));

test('RS1 [AC1]: a word with Atoms is reduced, whatever else; a part of a concept says which part; a word that passes every row is ready; another is not ready; a node that is no word has no state', async () => {
  const wrong = [];
  for (const [scene, state, part, ids] of [
    ['atoms', 'reduced', null, ['lop', 'dutch', 'double', 'twofold']],
    ['atoms', 'ready', null, ['burrow', 'g-text', 'g-long']],
    ['verdict', 'ready', null, ['rex', 'pot']],
    ['verdict', 'not-ready', null, ['fido', 'bare', 'crate', 'zoo']],
    ['verdict', null, null, ['loner', 'loose-set']],
    ...[['stray-superset', 'superset'], ['stray-set', 'set'], ['stray-property', 'property'], ['stray-schema', 'jsonSchema'], ['both', 'superset'], ['hung', 'property'], ['dog-schema', 'jsonSchema'], ...WIRED].map(([id, p]) => ['verdict', 'part', p, [id]]),
  ]) {
    for (const id of ids) {
      const e = await entry(scene, id);
      if (e.state !== state || e.part !== part) wrong.push(`${id}: want ${show([state, part])}; got ${show([e.state, e.part])}`);
      if (state !== 'not-ready' && e.reasons.length) wrong.push(`${id}: ${state} has no reasons; got ${show(e.reasons)}`);
      if (state === 'not-ready' && !e.reasons.length) wrong.push(`${id}: not ready, and no reason`);
    }
  }
  assert(!wrong.length, wrong.join('; '));
});

test('RS2 [AC2]: for each word of four graphs, asked among a hundred, the answer is what graph check-reduction-readiness\' own answer for that word comes to; and the same when asked alone', async () => {
  const m = await main();
  const { stateOf } = require(STATE);
  const wrong = [];
  const seen = {};
  for (const [name, s] of Object.entries(m.scenes)) {
    for (const id of s.ids) {
      const { node, ...got } = s.entry.get(id);
      if (got.state === null) continue;
      const x = s.a.req(`one-${id}`);
      const want = stateOf(x.body.data);
      seen[got.state] = (seen[got.state] || 0) + 1;
      if (!same(got, want)) wrong.push(`${name}/${id}: one by one ${show(want)}; together ${show(got)}`);
      if ((got.state === 'ready') !== (x.body.data.reducible.outcome === 'passes' && got.state !== 'reduced' && got.state !== 'part')) wrong.push(`${name}/${id}: ${got.state}, and its own tab says ${x.body.data.reducible.outcome}`);
    }
  }
  assert(!wrong.length, `${wrong.length} differ: ${wrong.slice(0, 4).join('; ')}`);
  assert(seen.ready > 5 && seen['not-ready'] > 50 && seen.part > 10 && seen.reduced === 4 && WIRED.every(([id]) => m.scenes.verdict.entry.get(id).state === 'part'), `guard: every state is met; got ${show(seen)}`);
  const alone = m.scenes.atoms.a.req('alone').body.data.entries[0];
  assert(same(alone, await entry('atoms', 'burrow')), show(alone));
});

test('RS3 [AC3]: what is in the way of a word, each reason once with the fields or concepts behind it, three at most and how many more; a word\'s concepts in the order its own tab gives them', async () => {
  const wrong = [];
  for (const [scene, id, want] of [
    ['verdict', 'fido', { list: ['dog.owner.phones', 'dog.tags', 'gadget.serials'], 'too-long': ['dog.bio', 'dog.story'], 'not-text': ['dog.size.depth.front'], 'no-property-node': ['dog.nickname', 'dog.owner', 'dog.size.depth', '+1'] }],
    ['verdict', 'bare', { 'no-json': [] }], ['verdict', 'garbled', { 'no-json': [] }],
    ['verdict', 'crate', { 'schema-unchecked': ['box'] }], ['verdict', 'fern', { 'tree-differs': ['plant'] }],
    ['verdict', 'zoo', { 'schema-fails': ['lone'], 'tree-differs': ['bird', 'cat', 'cloud', '+3'], 'schema-unusable': ['lone', 'torn', 'wrong'] }],
    ['verdict', 'haze', { 'tree-unreadable': ['fog'] }], ['verdict', 'den-list', { list: ['den'], 'no-property-node': ['den'] }],
    ['readiness', 'rover', { fails: ['dog'], 'no-property-node': ['dog', 'word'], 'tree-differs': ['dog'] }],
    ['readiness', 'loner', { 'no-property-node': ['word'], 'no-schema': [] }],
    ['order', 'keeper', { 'schema-unusable': ['zoo', 'word'] }],
    ['atoms', 'g-number', { 'not-text': ['gauge.v'] }], ['atoms', 'g-own', { 'taken-value': ['gauge.v'] }], ['atoms', 'g-change', { 'taken-value': ['gauge.v'] }], ['atoms', 'g-tag', { 'taken-value': ['gauge.v'] }],
  ]) {
    const got = said(await entry(scene, id));
    if (!same(got, want)) wrong.push(`${id}: want ${show(want)}; got ${show(got)}`);
  }
  assert(!wrong.length, wrong.join('; '));
});

// ── stateOf, from answers made by hand ───────────────────────────────────────────────────────────

const PASS = { outcome: 'passes', cause: null, fields: [] };
const BLOCKED = { outcome: 'unchecked', cause: 'blocked', fields: [] };
const bad = (cause, fields = []) => ({ outcome: 'fails', cause, fields });
const not = (cause) => ({ outcome: 'unchecked', cause, fields: [] });
const schema = (name, over = {}) => ({ concept: { name }, tapestryJson: PASS, usable: PASS, ownSchemas: PASS, nodeFits: PASS, propertyTree: PASS, propertyTreeMatch: PASS, ...over });
/** An answer of graph check-reduction-readiness in which only what is given doesn't pass. */
const answer = ({ word = PASS, data = {}, schemas = [schema('dog')], atoms = { count: 0, match: null, fits: null }, outcome = 'fails' } = {}) => ({
  reducible: { outcome }, word, schemas, atoms,
  data: { structure: { ...PASS, as: 'element' }, propertyNodes: PASS, noLists: PASS, keyLengths: PASS, textValues: { outcome: 'passes', causes: [] }, ...data },
});

test('RS4 [AC3]: stateOf gives one reason for every way a row can fail or not be checked, none for a row that waits for another, each name once, and null for a concept with no name', () => {
  need(STATE);
  const { stateOf, REASONS } = require(STATE);
  const met = new Set();
  const wrong = [];
  const texts = (...causes) => ({ textValues: { outcome: 'fails', causes: causes.map(([cause, fields]) => ({ cause, fields })) } });
  const on = (row, value) => ({ schemas: [schema('dog', { [row]: value }), schema('cat')] });
  for (const [what, given, want] of [
    ['a list', { data: { noLists: bad('lists', ['a', 'b', 'c', 'd', 'e']) } }, { list: ['a', 'b', 'c', '+2'] }],
    ['too long', { data: { keyLengths: bad('too-long', ['a']) } }, { 'too-long': ['a'] }],
    ['two about values', { data: texts(['not-text', ['a']], ['taken-key', ['b', 'c', 'd']]) }, { 'not-text': ['a'], 'taken-value': ['b', 'c', 'd'] }],
    ['no data', { data: texts(['no-data', []]) }, { 'no-data': [] }],
    ['no property node', { data: { propertyNodes: bad('no-node', ['a']) } }, { 'no-property-node': ['a'] }],
    ['one node for two fields', { data: { propertyNodes: bad('shared', ['a', 'b']) } }, { 'shared-property-node': ['a', 'b'] }],
    ['a property node that can\'t be read', { data: { propertyNodes: not('unreadable') } }, { 'tree-unreadable': [] }],
    ['a tree too large', { data: { propertyNodes: not('too-large') }, ...on('propertyTreeMatch', not('too-large')) }, { 'tree-unreadable': ['dog'] }],
    ['no Tapestry JSON', { word: bad('no-json'), data: { propertyNodes: BLOCKED, noLists: BLOCKED, keyLengths: BLOCKED, ...texts(['blocked', []]) }, ...on('nodeFits', BLOCKED) }, { 'no-json': [] }],
    ['an unreadable one', { word: not('unreadable-json') }, { 'no-json': [] }], ['a record with no document', { word: not('no-document') }, { 'no-json': [] }],
    ['no JSON Schema', { word: not('no-schemas'), schemas: [] }, { 'no-schema': [] }],
    ['a JSON Schema with no Tapestry JSON', { word: not('schemas'), schemas: [schema('dog', { tapestryJson: bad('missing'), usable: BLOCKED, ownSchemas: BLOCKED, nodeFits: BLOCKED, propertyTreeMatch: BLOCKED })] }, { 'schema-unusable': ['dog'] }],
    ['one that doesn\'t compile', on('usable', bad('no-compile')), { 'schema-unusable': ['dog'] }],
    ['one that fails its own', on('ownSchemas', bad('checks')), { 'schema-fails': ['dog'] }],
    ['one that can\'t be checked', on('ownSchemas', not('checks')), { 'schema-unchecked': ['dog'] }], ['one with none of its own', on('ownSchemas', not('no-schemas')), { 'schema-unchecked': ['dog'] }],
    ['a word that doesn\'t fit', { word: bad('schemas'), ...on('nodeFits', { outcome: 'fails', cause: null }) }, { fails: ['dog'] }],
    ['no property tree', on('propertyTree', bad('none')), { 'tree-differs': ['dog'] }], ['two', on('propertyTree', bad('several')), { 'tree-differs': ['dog'] }],
    ['a tree that differs', on('propertyTreeMatch', bad('differs')), { 'tree-differs': ['dog'] }], ['no section', on('propertyTreeMatch', bad('no-section')), { 'tree-differs': ['dog'] }],
    ['a tree that can\'t be read', on('propertyTreeMatch', not('unreadable')), { 'tree-unreadable': ['dog'] }],
    ['two JSON Schemas of one concept, and a concept with no name', { schemas: [schema('dog', { ownSchemas: bad('checks') }), schema('dog', { ownSchemas: bad('checks') }), schema(null, { ownSchemas: bad('checks') })] }, { 'schema-fails': ['dog', null] }],
  ]) {
    const got = stateOf(answer(given));
    got.reasons.forEach((r) => met.add(r.reason));
    if (got.state !== 'not-ready' || !same(said(got), want)) wrong.push(`${what}: want ${show(want)}; got ${show([got.state, said(got)])}`);
  }
  assert(!wrong.length, wrong.join('; '));
  assert(same([...met].sort(), [...REASONS].sort()) && REASONS.length === 15, `REASONS lists each reason met, and no other; got ${show(REASONS)}`);
  const both = stateOf(answer({ data: { keyLengths: bad('too-long', ['a']), noLists: bad('lists', ['b']) } }));
  assert(same(both.reasons.map((r) => r.reason), ['list', 'too-long']), `in REASONS' order; got ${show(both.reasons)}`);
  assert(same(stateOf(answer({ outcome: 'passes' })), { state: 'ready', part: null, atoms: null, reasons: [] }), show(stateOf(answer({ outcome: 'passes' }))));
});

test('RS5 [AC4, AC5]: a reduced word says how many Atoms it has and whether they are current: not when they differ from its data, nor when they match it and a JSON Schema has changed; and null when its Tapestry JSON is gone', async () => {
  for (const [id, current] of [['lop', true], ['dutch', false], ['double', false], ['twofold', null]]) {
    const { atoms } = await entry('atoms', id);
    const x = (await main()).scenes.atoms.a.req(`one-${id}`).body.data.atoms;
    assert(atoms && atoms.count === x.count && atoms.count > 0 && atoms.current === current, `${id}: want ${x.count} Atoms, current ${current}; got ${show(atoms)}`);
    if (id === 'double') assert(x.match.outcome === 'passes' && x.fits.outcome === 'fails', `guard: double's Atoms match and don't fit; got ${show([x.match.outcome, x.fits.outcome])}`);
  }
  assert((await entry('atoms', 'burrow')).atoms === null, 'none for a word that isn\'t reduced');
});

// ── one graph, asked in several ways ────────────────────────────────────────────────────────────

let ASKED = null;
async function asked() {
  need(DECL);
  if (ASKED) return ASKED;
  const seed = A.seedAtoms();
  seed.atomize('lop');
  const k = seed.keys;
  const dir = tmp(`${NAME}-`);
  const file = seed.file(dir);
  require('../../helpers/fieldGraph').seedLmdb(dir, seed.entries);
  const [before, storeBefore] = [S.readState(file), A.storeIn(dir)];
  const ask = (requests, cli = []) => {
    const from = S.readState(file).log.length;
    const a = S.answered(S.runHarness({ spy: true, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir }));
    return { a, log: S.readState(file).log.slice(from) };
  };
  const fresh = (n) => Array.from({ length: n }, () => crypto.randomUUID());
  const three = [k.burrow, k['g-number'], k.keeper];
  const unknown = crypto.randomUUID();
  const all = idsOf(k).filter((id) => id !== 'lop').map((id) => k[id]);
  const { a } = ask([
    many('three', three), many('mixed', [k.keeper, unknown, 'no uuid', k.burrow, k.keeper, k['a-change'], k.loose]),
    many('hundred', [...three, ...fresh(97)]), many('too-many', fresh(101)), many('none', []),
    many('default', three, {}), many('admin', three, undefined, 'admin'), many('stranger', three, undefined, 'stranger'), many('visitor', three, undefined, 'visitor'),
    many('pov-admin', three, { pov: S.ADMIN }), many('unknown-input', three, { limit: 5 }),
  ], [{ id: 'cli', argv: ['graph', NAME, ...three.flatMap((x) => ['--nodes', x]), '--pov', 'everyone'] }, { id: 'cli-bad', argv: ['graph', NAME, '--nodes', three[0], '--pov', 'house'] }]);
  const logs = [three, all.concat(three).slice(-100), [k.lop, ...three]].map((nodes) => ask([many('one', nodes)]).log);
  ASKED = { a, k, unknown, logs, before, after: S.readState(file), storeBefore, storeAfter: A.storeIn(dir) };
  return ASKED;
}

test('RS6 [AC9]: it sends twelve statements at most, for three words as for a hundred, all reads; a word that has Atoms adds a few of its own', async () => {
  const [few, all, reduced] = (await asked()).logs;
  assert(few.length > 0 && few.length <= 12 && all.length <= 12, `got ${few.length} and ${all.length}`);
  assert(reduced.length > few.length && reduced.length <= few.length + 10, `with Atoms: ${reduced.length}`);
  assert([...few, ...all, ...reduced].every((x) => x.call === 'read'), 'reads alone');
});

test('RS7 [AC11]: it changes neither the graph nor the store', async () => {
  const m = await asked();
  assert(same(m.before.nodes, m.after.nodes) && same(m.before.rels, m.after.rels), 'the graph is as it was');
  assert(same(m.storeBefore, m.storeAfter), 'and the store');
});

test('RS8: one entry for each key asked, once, in the order first asked, with null for a key that is no word\'s; 1 to 100 keys; the owner and an admin read it, with one answer from any point of view; a stranger, a visitor, an unknown input and an unknown point of view are refused', async () => {
  const { a, k, unknown } = await asked();
  const got = (id) => { const x = a.req(id); assert(x.status === 200, `${id}: 200; got ${x.status} ${show(x.body).slice(0, 300)}`); return x.body.data.entries; };
  assert(same(got('mixed').map((e) => [e.node, e.state]), [[k.keeper, 'ready'], [unknown, null], ['no uuid', null], [k.burrow, 'ready'], [k['a-change'], null], [k.loose, null]]), show(got('mixed')));
  assert(same(got('mixed')[1], { node: unknown, state: null, part: null, atoms: null, reasons: [] }), show(got('mixed')[1]));
  assert(got('hundred').length === 100, '100 keys');
  for (const id of ['default', 'admin']) assert(same(got(id), got('three')), `${id}: the same entries`);
  for (const [id, status, code] of [['too-many', 400, 'invalid-input'], ['none', 400, 'missing-input'], ['stranger', 403], ['visitor', 401], ['pov-admin', 400, 'unknown-pov'], ['unknown-input', 400, 'unknown-input']]) {
    const x = a.req(id);
    assert(x.status === status && x.body.success === false && (!code || x.body.code === code), `${id}: ${status} ${code || ''}; got ${x.status} ${show(x.body).slice(0, 200)}`);
  }
});

test('RS9: every answer is valid against the declared result; the command prints the route\'s answer and exits 1 on a refusal; the catalog lists it among the graph reads; the file holds no 64-character hex', async () => {
  const { a } = await asked();
  const m = await main();
  const validate = new (require('ajv'))({ strict: false }).compile(require(DECL).result.schema);
  const bodies = [a.req('mixed'), ...Object.values(m.scenes).map((s) => s.a.req('many-0'))].map((x) => x.body.data);
  for (const d of bodies) assert(validate(d) && same(Object.keys(d).sort(), ['entries', 'pov']) && d.entries.every((e) => same(Object.keys(e).sort(), ['atoms', 'node', 'part', 'reasons', 'state'])), show((validate.errors || []).slice(0, 3)));
  assert(same(JSON.parse(a.cmd('cli').stdout), a.req('three').body), 'the command prints what the route answers');
  assert(a.cmd('cli-bad').code === 1, 'and exits 1 on a refusal');
  const problems = C.countedProblems(fs.readFileSync(CATALOG, 'utf8'), 'Graph reads', [NAME]);
  assert(problems.length === 0, `the catalog's §1 has its row and "At a glance" its name; got ${show(problems)}`);
  assert(!/[0-9a-f]{64}/i.test(fs.readFileSync(DECL, 'utf8')), 'no 64-character hex');
});

test('RS10 [AC2]: one set of rules: check-reduction-readiness, create-atoms, describe-atoms and check-reduction-states each take readinessOf from _readiness.js, and what reads for many words judges nothing itself', () => {
  need(DECL);
  const code = (f) => S.stripComments(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const f of ['check-reduction-readiness.js', 'create-atoms.js', 'describe-atoms.js', `${NAME}.js`]) assert(/readinessOf[^;]*require\('\.\/_readiness'\)/.test(code(f)), `${f} takes readinessOf from ./_readiness`);
  need(path.join(DIR, '_readinessFacts.js'));
  for (const f of ['_readinessFacts.js', `${NAME}.js`]) assert(!/dataRows|matchRow|treeRow\b|rollUp|storedCheckOf|checkOf/.test(code(f)), `${f} runs none of the rules' own steps`);
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
