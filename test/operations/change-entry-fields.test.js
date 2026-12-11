'use strict';
/**
 * The change entry's new fields — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-foundation/5-field-mapping.md (AC2, AC4, AC5: each answers and
 *          records its change entry)
 *   ADR:   engineering-team/decisions/graph-operations-foundation/0005-field-mapping.md (Decision 12, extending ADR 0004
 *          Decisions 2 and 5 without changing what's there)
 *
 * Stack-free: src/operations/changes.js is required as it is, and opens nothing.
 *
 *   CE1 CHANGE gains concept, field and property (strings) and nodes (a list of tapestryKeys), all optional, and keeps
 *       every field it had, with `change` still the only one required
 *   CE2 keysOf adds concept and every key in nodes to node, from and to, each key once
 *   CE3 keysOf still answers what it did for ADR 0004's changes
 *   CE4 CHANGE declares graph adopt's item-adopted fields: item, author, concept, element, externalSource (strings), path
 *       (own-element or item), tolerated (a list) and reused (a boolean), so /docs describes them (story dlist-watchlist
 *       #4, review round 1; ADR dlist-watchlist/0004 Amendment 3, item 5)
 *   CE5 ENTRY declares batch, { id, index }, optional, described; CHANGE_ENTRY with it (story
 *       graph-operations-first-slice #79; ADR graph-operations-first-slice/0079 Decision 8, the owner's ruling 1)
 *   CE6 entryOf answers batch only for a row that holds batchId and a whole batchIndex, and no batch key otherwise
 *   CE7 recordChange with no batch sends the statement and parameters it sent before; with one, batchId as text and
 *       batchIndex as an integer, and answers batch; a batch of any other shape is thrown
 *   CE8 CHANGE keeps firmwareOverride, a boolean, for the repairs of property-has-one-parent recorded before rules repair
 *       stopped running it; such an entry is found whole through graph history by the property's key (story
 *       graph-operations-first-slice #106, ADR graph-operations-first-slice/0106 Consequences; its review, finding 7)
 */

const path = require('path');
const crypto = require('crypto');
const S = require('../helpers/graphOpsSuite');

const { ROOT, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the change entry\'s new fields');

const changes = () => require(path.join(ROOT, 'src/operations/changes.js'));
const K = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('CE1: CHANGE gains concept, field and property (strings) and nodes (a list of keys), optional, keeping all it had', () => {
  const { CHANGE } = changes();
  const p = CHANGE.properties || {};
  for (const f of ['concept', 'field', 'property']) {
    assert(p[f] && p[f].type === 'string', `CHANGE has no \`${f}\` string field yet (ADR graph-operations-foundation/0005 Decision 12); its fields: ${show(Object.keys(p))}`);
  }
  assert(p.nodes && p.nodes.type === 'array' && p.nodes.items && p.nodes.items.type === 'string', `CHANGE has no \`nodes\` list of tapestryKeys yet (ADR 0005 Decision 12); got ${show(p.nodes)}`);
  for (const f of ['change', 'type', 'from', 'to', 'node', 'count']) assert(p[f], `CHANGE keeps ${f} (ADR 0004 Decision 5)`);
  assert(show(CHANGE.required) === show(['change']), `only change is required, as before; got ${show(CHANGE.required)}`);
});

test('CE2: keysOf adds concept and every key in nodes to node, from and to, each key once', () => {
  const { keysOf } = changes();
  const got = keysOf([
    { change: 'field-marked', node: K(1), concept: K(2), field: 'breed', property: 'dog_breed' },
    { change: 'copies-set', property: 'dog_breed', nodes: [K(3), K(4), K(3)], count: 2 },
    { change: 'copies-removed', property: 'dog_retired', nodes: [K(4), K(5)], count: 2 },
  ]);
  const want = [K(1), K(2), K(3), K(4), K(5)];
  assert(show([...got].sort()) === show(want), `the property node, the concept and every node whose copy changed, each once (so graph history finds a mark's entries by each); got ${show(got)}`);
  assert(new Set(got).size === got.length, `no key twice; got ${show(got)}`);
});

test('CE3: keysOf still answers what it did for ADR 0004\'s changes', () => {
  const { keysOf } = changes();
  assert(show(keysOf([{ change: 'relationship-added', type: 'CITES', from: K(1), to: K(2) }])) === show([K(1), K(2)]), 'from and to, in that order');
  assert(show(keysOf([{ change: 'relationship-removed', type: 'CITES', from: K(1), to: K(1), count: 2 }])) === show([K(1)]), 'a key named twice, once');
  assert(show(keysOf([{ change: 'x', field: 'breed', property: 'dog_breed' }])) === '[]', 'a field or a property name is no key');
});

test('CE4: CHANGE declares graph adopt\'s item-adopted fields: item, author, concept, element and externalSource (strings), path (own-element or item), tolerated (a list) and reused (a boolean)', () => {
  const { CHANGE } = changes();
  const p = CHANGE.properties || {};
  const why = 'ADR dlist-watchlist/0004 Amendment 3, item 5: declared in the change schema, so /docs describes them';
  for (const f of ['item', 'author', 'concept', 'element', 'externalSource']) {
    assert(p[f] && p[f].type === 'string', `CHANGE has no \`${f}\` string field yet (${why}); its fields: ${show(Object.keys(p))}`);
  }
  assert(p.tolerated && p.tolerated.type === 'array', `CHANGE has no \`tolerated\` list yet (${why}); got ${show(p.tolerated)}`);
  assert(p.reused && p.reused.type === 'boolean', `CHANGE has no \`reused\` boolean yet (${why}); got ${show(p.reused)}`);
  assert(/own-element/.test(show(p.path)) && /item/.test(show(p.path)), `CHANGE's path covers an adoption's own-element or item (${why}); got ${show(p.path)}`);
  for (const f of ['item', 'author', 'element', 'externalSource', 'tolerated', 'reused']) {
    assert(typeof p[f].description === 'string' && p[f].description.length > 0, `\`${f}\` has a description, which /docs shows (${why}); got ${show(p[f].description)}`);
  }
  assert(show(CHANGE.required) === show(['change']), `only change is required, as before; got ${show(CHANGE.required)}`);
});

test('CE5: ENTRY declares batch, { id, index }, optional and described; CHANGE_ENTRY carries it', () => {
  const { ENTRY, CHANGE_ENTRY } = changes();
  const b = (ENTRY.properties || {}).batch;
  const why = 'ADR graph-operations-first-slice/0079 Decision 8, the owner\'s ruling 1';
  assert(b && b.type === 'object', `ENTRY has no batch object yet (${why}); its fields: ${show(Object.keys(ENTRY.properties || {}))}`);
  assert(show([...(b.required || [])].sort()) === show(['id', 'index']), `batch requires id and index; got ${show(b.required)}`);
  assert(b.properties && b.properties.id && b.properties.id.type === 'string', `batch.id is text; got ${show(b.properties && b.properties.id)}`);
  assert(b.properties.index && b.properties.index.type === 'integer' && b.properties.index.minimum === 0, `batch.index is a whole number from 0; got ${show(b.properties.index)}`);
  for (const d of [b, b.properties.id, b.properties.index]) assert(typeof d.description === 'string' && d.description.length > 0, `described, for /docs; got ${show(d)}`);
  assert(!ENTRY.required.includes('batch'), `batch is optional: an entry a single call records has none; required ${show(ENTRY.required)}`);
  assert(show(ENTRY.required) === show(['id', 'at', 'by', 'operation', 'changes']), `the required fields are as they were; got ${show(ENTRY.required)}`);
  assert(CHANGE_ENTRY.properties.batch === b, 'CHANGE_ENTRY carries the same batch');
});

test('CE6: entryOf answers batch only for a row that holds batchId', () => {
  const { entryOf } = changes();
  const row = { id: K(1), at: '2026-12-10T12:00:00.000Z', byRole: 'owner', byPubkey: 'a'.repeat(64), operation: 'graph create-element', changes: '[]' };
  const plain = entryOf(row);
  assert(!('batch' in plain), `a row with no batchId answers no batch key; got ${show(Object.keys(plain))}`);
  assert(!('batch' in entryOf({ ...row, batchId: null, batchIndex: null })), 'nulls, as a read of a missing property gives, answer no batch key');
  const one = entryOf({ ...row, batchId: K(9), batchIndex: 3 });
  assert(show(one.batch) === show({ id: K(9), index: 3 }), `a row with batchId answers { id, index }; got ${show(one.batch)}`);
  for (const odd of [{ batchIndex: null }, { batchIndex: 1.5 }, { batchIndex: -1 }, { batchIndex: '3' }, { batchId: '' }]) {
    const e = entryOf({ ...row, batchId: K(9), batchIndex: 3, ...odd });
    assert(!('batch' in e), `a row with batchId and ${show(odd)} answers no batch key, both or none; got ${show(e.batch)}`);
  }
  const { ENTRY } = changes();
  const d = ENTRY.properties.batch.description;
  assert(/graph batch/.test(d) && /absent on an entry a single call recorded/.test(d), `ENTRY's batch says which entries hold it; got ${show(d)}`);
  assert(show(Object.keys(ENTRY.properties.batch.properties).sort()) === show(['id', 'index']), `batch declares id and index alone; got ${show(Object.keys(ENTRY.properties.batch.properties))}`);
});

test('CE7: recordChange with no batch sends what it sent before; with one, batchId and an integer batchIndex, and answers batch', async () => {
  const { recordChange } = changes();
  const sent = [];
  const tx = { run: async (cypher, params) => { sent.push({ cypher, params }); return { rows: [{ id: K(7) }] }; } };
  const caller = { role: 'owner', pubkey: 'a'.repeat(64) };
  const changesMade = [{ change: 'relationship-added', type: 'OWNS', from: K(1), to: K(2) }];
  const at = '2026-12-10T12:00:00.000Z';
  const single = await recordChange(tx, { at, caller, operation: 'graph add-relationship', changes: changesMade });
  assert(!('batch' in single), `no batch key with none given; got ${show(Object.keys(single))}`);
  assert(show(Object.keys(sent[0].params).sort()) === show(['at', 'changes', 'keys', 'operation', 'pubkey', 'role']), `the parameters are as before; got ${show(Object.keys(sent[0].params))}`);
  assert(!/batch/i.test(sent[0].cypher), `the statement names no batch; got ${show(sent[0].cypher)}`);
  const inBatch = await recordChange(tx, { at, caller, operation: 'graph add-relationship', changes: changesMade, batch: { id: K(9), index: 2 } });
  assert(show(inBatch.batch) === show({ id: K(9), index: 2 }), `answers batch; got ${show(inBatch.batch)}`);
  const extra = await recordChange(tx, { at, caller, operation: 'graph add-relationship', changes: changesMade, batch: { id: K(9), index: 4, step: 'x' } });
  assert(show(Object.keys(extra.batch).sort()) === show(['id', 'index']), `an entry's batch is id and index alone; got ${show(extra.batch)}`);
  assert(!('step' in sent[2].params) && show(Object.keys(sent[2].params).filter((k) => /batch/i.test(k)).sort()) === show(['batchId', 'batchIndex']), `only batchId and batchIndex are stored; got ${show(Object.keys(sent[2].params))}`);
  const p = sent[1].params;
  assert(p.batchId === K(9), `batchId as text; got ${show(p.batchId)}`);
  const neo4j = require(require.resolve('neo4j-driver', { paths: [ROOT] }));
  assert(neo4j.isInt(p.batchIndex) && p.batchIndex.toNumber() === 2, `batchIndex goes as an integer: a JavaScript number would go as a float; got ${show(p.batchIndex)}`);
  assert(/c\.batchId\s*=\s*\$batchId/.test(sent[1].cypher) && /c\.batchIndex\s*=\s*\$batchIndex/.test(sent[1].cypher), `the statement sets both; got ${show(sent[1].cypher)}`);
  assert(sent[1].cypher.replace(/,\s*c\.batchId\s*=\s*\$batchId\s*,\s*c\.batchIndex\s*=\s*\$batchIndex/, '') === sent[0].cypher, 'otherwise the same statement');
  for (const bad of [{ id: 5, index: 0 }, { id: K(9), index: -1 }, { id: K(9), index: 1.5 }, { id: '', index: 0 }, { id: K(9) }]) {
    let threw = null;
    try { await recordChange(tx, { at, caller, operation: 'graph add-relationship', changes: changesMade, batch: bad }); } catch (e) { threw = e; }
    assert(threw, `a batch of ${show(bad)} is thrown`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

test('CE8: an entry rules repair recorded for property-has-one-parent, firmwareOverride and all, is declared and read back whole', () => {
  const { CHANGE } = changes();
  const p = CHANGE.properties || {};
  assert(p.firmwareOverride && p.firmwareOverride.type === 'boolean' && /property-has-one-parent/.test(p.firmwareOverride.description), `CHANGE keeps firmwareOverride, a boolean, for the old repairs; got ${show(p.firmwareOverride)}`);
  // The entry as rules repair recorded one before story #106: the link taken off a firmware concept's property.
  const seed = S.seedGraph();
  const s = seed.state;
  const [property, schema, concept] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  const change = { change: 'relationship-removed', type: 'IS_A_PROPERTY_OF', from: property, to: schema, node: property, concept, rule: 'property-has-one-parent', count: 1, firmwareOverride: true };
  const id = crypto.randomUUID();
  s.nodes.push({ eid: s.nextEid++, labels: ['GraphChange', 'TapestryNode'], props: { tapestryKey: id, at: '2026-12-01T00:00:00.000Z', byRole: 'owner', byPubkey: OWNER, operation: 'rules repair', keys: [property, schema, concept], changes: JSON.stringify([change]) } });
  const dir = tmp('change-entry-fields-old-repair-');
  const file = seed.file(dir);
  const r = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'h', method: 'GET', url: `/api/tapestry/graph/history?node=${property}`, caller: 'owner' }] }] }, { dir }));
  const x = r.req('h');
  assert(x.status === 200 && x.body && x.body.data, `graph history answers; got ${x.status} ${show(x.body).slice(0, 400)}`);
  const want = { id, at: '2026-12-01T00:00:00.000Z', by: { role: 'owner', pubkey: OWNER }, operation: 'rules repair', changes: [change] };
  assert(show(x.body.data.entries) === show([want]), `the one entry, whole, firmwareOverride and rule kept; got ${show(x.body.data.entries)}`);
});

module.exports = { run };
