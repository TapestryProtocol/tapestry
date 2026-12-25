'use strict';
/**
 * The fake graph the write path's suites read their answers from (test/helpers/graphFake.js) — its own suite, so a
 * suite that passes or fails over it does so for the graph's reasons, not the fake's. Run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-foundation/4-the-write-path.md
 *   ADR:   engineering-team/decisions/graph-operations-foundation/0004-the-write-path.md (Decision 9)
 *
 *   F1 a read of one node, with a property map and NOT …:GraphChange, finds nodes as Neo4j would
 *   F2 MERGE between two nodes found by tapestryKey makes one relationship, and says so in its counters, once
 *   F3 a MATCH and DELETE removes every such relationship and counts them; a count answers one row even when none
 *   F4 the CREATE of a GraphChange node keeps its map, its randomUUID() and its SET, and a null SET leaves it out
 *   F4b with keyNode(c) after it (ADR 0003 Decision 8), the node gets the shared label and a key
 *   F5 the declared types' read walks the concept's class thread to each element's json tag
 *   F6 a transaction that throws keeps nothing; one that resolves keeps everything; a read refuses to write
 *   F7 a statement it doesn't run says so, naming it
 *
 * Story graph-operations-foundation #5 (ADR graph-operations-foundation/0005, Implementation notes S1–S8), over the
 * graph test/helpers/fieldGraph.js seeds:
 *   F8  S1, the concept: its header by tapestryKey (a ConceptHeader, or a ListHeader the import brought in), its json,
 *       and its JSON Schema node's json, also through head(collect(…)); no row for a node that isn't a header
 *   F9  S2, the property node: under the section node named for the key, or on the primary property when wrapped; a
 *       node create-property hung off the schema node, a child a level down, and a concept with no primary property
 *       give none
 *   F10 S3, the marks: from the first set by uuid back to each concept header, by either climb, limited to one header
 *   F11 S4, the elements: the class-thread walk, subsets' elements included and each once after WITH DISTINCT (twice
 *       without), its json tag, and its properties under a prefix through keys(); a literal LIMIT caps it, and a
 *       LIMIT sent as a JavaScript number is refused as Neo4j refuses a float
 *   F12 S5, the first set: a read of one node by uuid, WHERE s:Set
 *   F13 S8, the copies: SET n += row.props sets, removes on null, leaves change entries and missing keys alone, keeps
 *       a neo4j.int as an integer and a number as a float, and refuses what Neo4j can't store, keeping nothing
 *   F14 what it still can't run says so: another relationship type, an undirected relationship, UNION, another write
 *
 * Story graph-operations-first-slice #16 (ADR graph-operations-first-slice/0016, Implementation notes C1–C11):
 *   F15 C1, the lock: a node found by uuid answers its key and keeps no property; an address no node has answers no row
 *   F16 C5, a node: CREATE with any labels and a property map, and keyNode(n), gives the labels, the shared label and a
 *       key, and answers the key
 *   F17 C6, its tags: one NostrEventTag per row, each HAS_TAG from the node, a null SET left out, keyed, and counted
 *   F18 C11, a removed tag: DETACH DELETE of a tag node by key takes its HAS_TAG with it; a node that isn't a tag
 *       can't be removed this way
 *   F19 the reads C3, C4, C8 and C9: supersets by IN, held addresses over NostrEvent|TapestryNode, toLower, and a
 *       concept's core nodes over the wiring types, with type(r)
 *   F20 failures.entry fails only a GraphChange's CREATE, so a write's nodes are made before its entry fails
 *   (Story graph-operations-first-slice #26's D6, a node's own delete, and failures.vanish and failures.entityNotFound
 *   are held by test/operations/graph/delete-node.test.js's DN0, beside the plan's other statements.)
 *
 * Story graph-operations-first-slice #13 (ADR graph-operations-first-slice/0013, Decision 2, S2 and S3), over the graph
 * test/helpers/relationshipsGraph.js seeds:
 *   F21 a one-hop read from a node found by its tapestryKey reads relationships of every type, out and in, with no type
 *       or with one in backticks, a relationship from the node to itself in both directions; F14's limits stay
 *   F22 elementId() of a relationship is text in Neo4j 5's form, one for each relationship, the same on every read
 *   F23 properties() leaves an integer as the driver leaves one inside a map, while [key, value] pairs give a number
 *   F24 a one-hop read keeps the repertoire for any later relationship; a later node, as trust() adds, still runs
 *
 * Story graph-operations-first-slice #9 (ADR graph-operations-first-slice/0009, Context 9 and For the Tester):
 *   F25 a read of nodes found by their properties, with reads.js's trust fragment (an OPTIONAL MATCH of a node, no
 *       relationship), runs as Neo4j would: through the path reader, since the one-node reader refuses OPTIONAL MATCH
 *
 * Story graph-operations-first-slice #14 (ADR graph-operations-first-slice/0014, Decision 1, S2), over the graph
 * test/helpers/walkGraph.js seeds:
 *   F26 a walk's step from every node a list of tapestryKeys names reads relationships of every type, out and in, with
 *       no type or with types in backticks; a later relationship, and a read of a set's parents, keep the repertoire
 *
 * Story graph-operations-first-slice #8 (ADR graph-operations-first-slice/0008, Decision 4, S0 and S1), over the graph
 * test/helpers/searchGraph.js seeds and the full-text index test/helpers/fulltextFake.js keeps:
 *   F27 db.index.fulltext.queryNodes reads the state's index: Unicode's words, ignoring case, a phrase's words in a row,
 *       phrases joined by OR and grouped by ( ), its label and properties only, a score higher for more matches and
 *       fewer words and the same for the same text; a missing index throws as Neo4j does; other syntax is refused
 *   F28 search's S1 runs: the CALL's rows joined to their tags' nodes, sum(), EXISTS { MATCH … } from a row's bindings,
 *       and the trust fragment, as Neo4j would
 *   F29 SHOW FULLTEXT INDEXES answers the state's indexes, with YIELD, WHERE and RETURN; a state with none answers none
 *   F30 the speedups change no answer: a path matched from its bound end, and a node found by its label and a
 *       property, give the rows a full scan gives
 *
 * Story graph-operations-first-slice #19 (ADR graph-operations-first-slice/0019, Decisions 1, 5 and 7; its test plan):
 *   F31 reads over ENUMERATES run: the links into a property with each start's concept, and a concept's enumerated
 *       properties through IS_A_PROPERTY_OF, where an edge to a JSON schema node isn't one; MERGE makes the link once
 *       and DELETE takes it out, between two keyed nodes
 *   F32 a read may UNWIND: one row per item of a list of maps, joined to a class thread and the trust fragment; none
 *       for [] or null, one for a value that isn't a list, after a WITH too; a statement that writes after an UNWIND is
 *       still a write a read refuses
 *
 * Story graph-operations-first-slice #102 (ADR graph-operations-first-slice/0102 Decision 14), over the Cypher engine:
 *   F33 EXISTS { MATCH … WITH DISTINCT v [WHERE …] [MATCH … [WHERE …]] } keeps the WHERE after the WITH, the MATCH after
 *       it and that MATCH's WHERE, as the four statements the story rewrote use them
 *
 * Story graph-operations-first-slice #93 (ADR graph-operations-first-slice/0093 Decision 5; its test plan): the reader's
 * load, src/lib/installedFirmware.js's ensure, runs over this fake as it does over test/helpers/cypherEngine.js. Each runs
 * in a child, so the reader's snapshot and the assistant's key are its own:
 *   GF1 over four states, the fake answers the reader's F1 and F2 with the rows the Cypher engine answers, as sets of
 *       rows; the statements are the reader's, taken by running its ensure with a recording read; and the stamp of the
 *       list alone, which asking for the current list reads (ADR graph-operations-first-slice/0080, Amendment 1)
 *   GF2 the reader's ensure over readerOver(state) resolves for each, with the fourteen kernel types afterwards; over
 *       seedGraph()'s state, which holds three of firmware's types and four of an admin's, problems() is []
 * Story graph-operations-first-slice #111 (ADR graph-operations-first-slice/0111 Decision 9): the load runs a third
 * statement, F3, over the graph-rule concept's elements:
 *   GF1 compares the three
 *   GF3 over four states of the rulebook, the fake answers F3 with the rows the Cypher engine answers, as sets of rows
 * Story graph-operations-first-slice #110 (ADR graph-operations-first-slice/0110 Decision 1): with no list that names a
 * header of the assistant's the load runs a fourth statement, F4, looking for a kernel header:
 *   GF1 compares the four over seedGraph, seedConcepts and empty, and the three over listed; F4 finds a kernel header
 *       over seedGraph and none over empty
 *   GF2 seedGraph() is a graph today's install leaves, with no list (ADR 0110 Decision 11 has the harness add one), so
 *       problems() is firmware-unlisted alone over it, and [] over it with the harness's default list
 *   GF3 F3 third and F4 fourth over an empty graph
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');
const G = require('../helpers/graphFake');
const FG = require('../helpers/fieldGraph');

const { HANDLE, ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the fake graph');

function fresh() {
  const seed = S.seedGraph();
  const dir = tmp('graph-fake-');
  return { ...seed, path: seed.file(dir), fake: null };
}
function freshFields(opts) {
  const seed = FG.seedFields(opts);
  return { ...seed, path: seed.file(tmp('graph-fake-fields-')) };
}
const neo4jInt = (n) => require(require.resolve('neo4j-driver', { paths: [ROOT] })).int(n);
async function refusedWith(promise) {
  try { await promise; } catch (e) { return e; }
  return null;
}

test('F1: a read of one node, with a property map and NOT …:GraphChange, finds nodes as Neo4j would', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  const q = 'MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN n.tapestryKey AS key';
  assert(show(await fake.read(q, { key: s.keys.A })) === show([{ key: s.keys.A }]), 'A is found by its key');
  assert(show(await fake.read(q, { key: s.keys.G })) === '[]', 'a change entry is left out');
  const whole = await fake.read('MATCH (n:TapestryNode {tapestryKey: $key}) RETURN n', { key: s.keys.U });
  assert(whole[0].n.pubkey === 'ee'.repeat(32) && show(whole[0].n._labels) === show(['NostrUser', 'TapestryNode']), `a whole node comes back as toJS gives it; got ${show(whole)}`);
});

test('F2: MERGE between two nodes found by tapestryKey makes one relationship, and says so in its counters, once', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  const q = 'MATCH (a:TapestryNode {tapestryKey: $from}) WHERE NOT a:GraphChange MATCH (b:TapestryNode) WHERE b.tapestryKey = $to AND NOT b:GraphChange MERGE (a)-[r:`CITES`]->(b) RETURN count(r) AS n';
  const one = await fake.writeTransaction((tx) => tx.run(q, { from: s.keys.A, to: s.keys.B }));
  const two = await fake.writeTransaction((tx) => tx.run(q, { from: s.keys.A, to: s.keys.B }));
  assert(one.counters.relationshipsCreated === 1 && two.counters.relationshipsCreated === 0, `created once, then found; got ${show([one.counters, two.counters])}`);
  assert(show(one.rows) === show([{ n: 1 }]), `its count answers 1; got ${show(one.rows)}`);
  assert(S.relsOf(S.readState(s.path), 'CITES').length === 1, 'one CITES is kept');
  const none = await fake.writeTransaction((tx) => tx.run(q, { from: s.keys.A, to: s.keys.G }));
  assert(none.counters.relationshipsCreated === 0 && show(none.rows) === show([{ n: 0 }]), `a node that isn't found makes nothing; got ${show(none)}`);
});

test('F3: a MATCH and DELETE removes every such relationship and counts them; a count answers one row even when none', async () => {
  const s = fresh();
  const eid = (key) => s.state.nodes.find((n) => n.props.tapestryKey === key).eid;
  s.state.rels.push({ eid: 9001, type: 'CITES', from: eid(s.keys.A), to: eid(s.keys.B), props: {} }, { eid: 9002, type: 'CITES', from: eid(s.keys.A), to: eid(s.keys.B), props: {} });
  G.writeState(s.path, s.state);
  const fake = G.fakeGraph(s.path);
  const q = 'MATCH (a:TapestryNode {tapestryKey: $from})-[r:CITES]->(b:TapestryNode {tapestryKey: $to}) DELETE r RETURN count(r) AS removed';
  const out = await fake.writeTransaction((tx) => tx.run(q, { from: s.keys.A, to: s.keys.B }));
  assert(out.counters.relationshipsDeleted === 2 && show(out.rows) === show([{ removed: 2 }]), `both removed and counted; got ${show(out)}`);
  const again = await fake.writeTransaction((tx) => tx.run(q, { from: s.keys.A, to: s.keys.B }));
  assert(show(again.rows) === show([{ removed: 0 }]), `with none left, the count still answers one row of 0; got ${show(again.rows)}`);
});

test('F4: the CREATE of a GraphChange node keeps its map, its randomUUID() and its SET, and a null SET leaves it out', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  const q = 'CREATE (c:GraphChange:TapestryNode {tapestryKey: randomUUID(), at: $at, byRole: $role, operation: $op, keys: $keys, changes: $changes}) SET c.byPubkey = $pubkey RETURN c';
  const p = { at: '2026-11-14T00:00:00.000Z', role: 'local', op: 'graph x', keys: [s.keys.A], changes: '[]', pubkey: null };
  const out = await fake.writeTransaction((tx) => tx.run(q, p));
  const c = out.rows[0].c;
  assert(/^[0-9a-f-]{36}$/.test(c.tapestryKey) && c.at === p.at && c.byRole === 'local' && show(c.keys) === show([s.keys.A]), `the node holds its map; got ${show(c)}`);
  assert(!('byPubkey' in c), `a null SET leaves the property out; got ${show(c)}`);
  assert(show(c._labels) === show(['GraphChange', 'TapestryNode']) && out.counters.nodesCreated === 1, 'it carries both labels, and its counters say a node was made');
});

test('F4b: with keyNode(c) after the CREATE (ADR 0003 Decision 8), the node gets the shared label and a key', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  const { keyNode } = require('../../src/lib/tapestry-key-cypher');
  const q = `CREATE (c:GraphChange {at: $at, byRole: $role}) ${keyNode('c')} SET c.byPubkey = $pubkey RETURN c.tapestryKey AS id`;
  const out = await fake.writeTransaction((tx) => tx.run(q, { at: '2026-11-14T00:00:00.000Z', role: 'admin', pubkey: 'bb'.repeat(32) }));
  const id = out.rows[0].id;
  const kept = S.readState(s.path).nodes.find((n) => n.props.tapestryKey === id);
  assert(/^[0-9a-f-]{36}$/.test(id) && kept, `the node has a key, and the RETURN reads it; got ${show(out)}`);
  assert(show(kept.labels) === show(['GraphChange', 'TapestryNode']) && kept.props.byPubkey === 'bb'.repeat(32) && kept.props.at === '2026-11-14T00:00:00.000Z', `it carries the shared label, its map and its SET; got ${show(kept)}`);
});

test('F5: the declared types\' read walks the concept\'s class thread to each element\'s json tag', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  const q = 'MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader MATCH (h)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(e) WITH DISTINCT e OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: \'json\'}) RETURN e.tapestryKey AS key, t.value AS json';
  const rows = await fake.read(q, { handle: HANDLE });
  const aliases = rows.map((r) => { try { return JSON.parse(r.json).relationshipType.alias; } catch { return null; } });
  for (const a of ['HAS_ELEMENT', 'REFERENCES', 'AUTHORS', 'CITES', 'DEPENDS_ON']) assert(aliases.includes(a), `it reads ${a}'s element; got ${show(aliases)}`);
  assert(rows.every((r) => typeof r.key === 'string'), 'each row has the element\'s key');
  assert(show(await fake.read(q, { handle: '39998:nobody:relationship-type' })) === '[]', 'another handle finds no concept');
});

test('F6: a transaction that throws keeps nothing; one that resolves keeps everything; a read refuses to write', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  const q = 'MATCH (a:TapestryNode {tapestryKey: $from}), (b:TapestryNode {tapestryKey: $to}) MERGE (a)-[r:CITES]->(b)';
  let threw = null;
  try { await fake.writeTransaction(async (tx) => { await tx.run(q, { from: s.keys.A, to: s.keys.B }); throw new Error('boom'); }); } catch (e) { threw = e; }
  assert(threw && threw.message === 'boom', 'the throw reaches the caller');
  assert(S.relsOf(S.readState(s.path), 'CITES').length === 0, 'nothing written before the throw is kept');
  assert(S.readState(s.path).log.some((e) => e.call === 'rollback'), 'the log says it rolled back');
  await fake.writeTransaction((tx) => tx.run(q, { from: s.keys.A, to: s.keys.B }));
  assert(S.relsOf(S.readState(s.path), 'CITES').length === 1, 'a transaction that resolves keeps its writes');
  let refused = null;
  try { await fake.read(q, { from: s.keys.B, to: s.keys.A }); } catch (e) { refused = e; }
  assert(refused && /a read must write nothing/.test(refused.message), `a read that writes is refused; got ${refused && refused.message}`);
});

test('F7: a statement it doesn\'t run says so, naming it', async () => {
  const s = fresh();
  const fake = G.fakeGraph(s.path);
  let err = null;
  try { await fake.writeTransaction((tx) => tx.run('MATCH (n) DETACH DELETE n', {})); } catch (e) { err = e; }
  assert(err && /the fake graph can't run this Cypher/.test(err.message) && /DETACH DELETE/.test(err.message), `it says it can't run it, naming it; got ${err && err.message}`);
  void fs; void path;
});

// ── ADR 0005's statements ──

const S1 = `MATCH (h:TapestryNode {tapestryKey: $key}) WHERE h:ConceptHeader OR h:ListHeader
  OPTIONAL MATCH (h)-[:HAS_TAG]->(ht:NostrEventTag {type: 'json'})
  OPTIONAL MATCH (js:JSONSchema)-[:IS_THE_JSON_SCHEMA_FOR]->(h)
  OPTIONAL MATCH (js)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
  RETURN h.uuid AS uuid, h.name AS name, ht.value AS headerJson, jt.value AS schemaJson
  LIMIT 1`;

test('F8: S1 reads a concept by its header\'s tapestryKey, a ConceptHeader or an imported ListHeader, with both json values', async () => {
  const s = freshFields();
  const fake = G.fakeGraph(s.path);
  const [dog] = await fake.read(S1, { key: s.keys.dog });
  assert(dog && dog.uuid === `39998:${TA}:dog` && dog.name === 'dog', `the dog header is found by its key; got ${show(dog)}`);
  assert(JSON.parse(dog.headerJson).conceptHeader.oKeys.singular === 'dog', `its json is the header's json tag, not its d or name tag; got ${show(dog.headerJson)}`);
  assert(Object.keys(JSON.parse(dog.schemaJson).jsonSchema.properties).sort().join() === 'dog,word', `the schema's json is the JSON Schema node's; got ${show(dog.schemaJson)}`);
  const [cat] = await fake.read(S1, { key: s.keys.cat });
  assert(cat && cat.uuid === `39998:${TA}:cat`, `a header labelled ListHeader only is found too; got ${show(cat)}`);
  assert(show(await fake.read(S1, { key: s.keys.rover })) === '[]', 'an element\'s key finds no header');
  assert(show(await fake.read(S1, { key: '00000000-0000-4000-8000-000000000000' })) === '[]', 'a key nothing has finds nothing');
  const onlyConceptHeader = S1.replace('WHERE h:ConceptHeader OR h:ListHeader', 'WHERE h:ConceptHeader');
  assert(show(await fake.read(onlyConceptHeader, { key: s.keys.cat })) === '[]', 'it reads the WHERE as written: a ListHeader-only header is not a ConceptHeader');
  const collected = `MATCH (h:TapestryNode {tapestryKey: $key}) WHERE h:ConceptHeader OR h:ListHeader
    OPTIONAL MATCH (h)-[:HAS_TAG]->(ht:NostrEventTag {type: 'json'})
    WITH h, head(collect(ht.value)) AS headerJson
    OPTIONAL MATCH (js:JSONSchema)-[:IS_THE_JSON_SCHEMA_FOR]->(h)
    OPTIONAL MATCH (js)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
    RETURN h.uuid AS uuid, headerJson, head(collect(jt.value)) AS schemaJson`;
  const [viaCollect] = await fake.read(collected, { key: s.keys.widget });
  assert(viaCollect && JSON.parse(viaCollect.headerJson).conceptHeader.oKeys.singular === 'widget' && JSON.parse(viaCollect.schemaJson).jsonSchema.properties.widget, `head(collect(…)) answers the same values; got ${show(viaCollect)}`);
});

test('F9: S2 finds the field\'s node under the section node, or on the primary property when wrapped, and nothing else', async () => {
  const s = freshFields();
  const fake = G.fakeGraph(s.path);
  const unwrapped = `MATCH (h:TapestryNode {tapestryKey: $concept})<-[:IS_THE_PRIMARY_PROPERTY_FOR]-(pp:Property)
    MATCH (sec:Property {name: $key})-[:IS_A_PROPERTY_OF]->(pp)
    MATCH (p:Property)-[:IS_A_PROPERTY_OF]->(sec) WHERE p.name = $field
    RETURN p.tapestryKey AS key`;
  const wrapped = `MATCH (pp:Property)-[:IS_THE_PRIMARY_PROPERTY_FOR]->(h:TapestryNode {tapestryKey: $concept})
    MATCH (p:Property)-[:IS_A_PROPERTY_OF]->(pp) WHERE p.name = $field
    RETURN p.tapestryKey AS key`;
  const keysOf = async (q, p) => (await fake.read(q, p)).map((r) => r.key);
  assert(show(await keysOf(unwrapped, { concept: s.keys.dog, key: 'dog', field: 'breed' })) === show([s.keys.dogProp.breed]), 'dog\'s breed: the tree\'s node under the dog section, not the create-property node off the schema node');
  assert(show(await keysOf(unwrapped, { concept: s.keys.dog, key: 'dog', field: 'name' })) === show([s.keys.dogProp.name]), 'dog\'s name: the section\'s child, not owner\'s child a level down');
  assert(show(await keysOf(unwrapped, { concept: s.keys.dog, key: 'dog', field: 'nickname' })) === '[]', 'a field whose only node create-property made has none');
  assert(show(await keysOf(unwrapped, { concept: s.keys.dog, key: 'dog', field: 'wordTypes' })) === '[]', 'a child of the word section is no field of dog');
  assert(show(await keysOf(wrapped, { concept: s.keys.widget, field: 'color' })) === show([s.keys.widgetProp.color]), 'widget\'s color hangs on its primary property');
  assert(show(await keysOf(wrapped, { concept: s.keys.rock, field: 'hardness' })) === '[]', 'a concept with no primary property has no tree node');
});

const S3 = `MATCH (s:Set {uuid: $set})-[:HAS_ELEMENT]->(p:Property)-[:IS_A_PROPERTY_OF]->(parent:Property)
  OPTIONAL MATCH (parent)-[:IS_THE_PRIMARY_PROPERTY_FOR]->(h1)
  OPTIONAL MATCH (parent)-[:IS_A_PROPERTY_OF]->(:Property)-[:IS_THE_PRIMARY_PROPERTY_FOR]->(h2)
  WITH p, parent, coalesce(h1, h2) AS h
  WHERE h IS NOT NULL AND ($concept IS NULL OR h.tapestryKey = $concept)
  OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
  RETURN p.tapestryKey AS node, p.name AS field, parent.name AS parent, h.tapestryKey AS concept, t.value AS json`;

test('F10: S3 climbs from each of the first set\'s elements back to its concept\'s header, either way, and can keep one header', async () => {
  const s = freshFields({ marks: [['dog', 'breed'], ['widget', 'color'], ['otherDog', 'name']] });
  const fake = G.fakeGraph(s.path);
  const rows = await fake.read(S3, { set: FG.SET1, concept: null });
  const got = rows.map((r) => `${r.field}@${r.concept === s.keys.dog ? 'dog' : r.concept === s.keys.widget ? 'widget' : r.concept === s.keys.otherDog ? 'otherDog' : r.concept}`).sort();
  assert(show(got) === show(['breed@dog', 'color@widget', 'name@otherDog']), `three marks, each back to its own header; got ${show(rows)}`);
  const dogRow = rows.find((r) => r.field === 'breed');
  assert(dogRow.parent === 'dog' && dogRow.node === s.keys.dogProp.breed && JSON.parse(dogRow.json).conceptHeader.oKeys.singular === 'dog', `dog's mark climbs through the dog section, with the header's json; got ${show(dogRow)}`);
  assert(rows.find((r) => r.field === 'color').parent === 'primary property for the concept of widgets', 'widget\'s mark hangs on the primary property');
  const one = await fake.read(S3, { set: FG.SET1, concept: s.keys.widget });
  assert(show(one.map((r) => r.field)) === show(['color']), `limited to widget's header, only its mark; got ${show(one)}`);
  const varLength = `MATCH (s:Set {uuid: $set})-[:HAS_ELEMENT]->(p:Property)-[:IS_A_PROPERTY_OF]->(parent:Property)-[:IS_A_PROPERTY_OF*0..1]->(pp:Property)-[:IS_THE_PRIMARY_PROPERTY_FOR]->(h)
    RETURN p.name AS field, h.tapestryKey AS concept`;
  const viaRange = (await fake.read(varLength, { set: FG.SET1 })).map((r) => r.field).sort();
  assert(show(viaRange) === show(['breed', 'color', 'name']), `the same marks through *0..1; got ${show(viaRange)}`);
});

const S4 = (limit) => `MATCH (h:TapestryNode {tapestryKey: $concept}) WHERE h:ConceptHeader OR h:ListHeader
  MATCH (h)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(e)
  WITH DISTINCT e
  OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
  RETURN e.tapestryKey AS key, t.value AS json, [k IN keys(e) WHERE k STARTS WITH $prefix | [k, e[k]]] AS copies
  LIMIT ${limit}`;

test('F11: S4 walks the class thread to each element once, with its json tag and its properties under the prefix', async () => {
  const s = freshFields({ copies: { rover: { dog_breed: 'goldenRetriever', dog_age: { $int: '3' }, dog_scores: [{ $int: '1' }, { $int: '2' }] } } });
  const fake = G.fakeGraph(s.path);
  const rows = await fake.read(S4(10001), { concept: s.keys.dog, prefix: 'dog_' });
  const k = s.keys;
  const want = ['rover', 'spot', 'bella', 'fido', 'rex', 'flat', 'luna', 'ghost', 'max', 'od1'].map((n) => k[n]).sort();
  assert(show(rows.map((r) => r.key).sort()) === show(want), `dog's ten elements, spot through the walkers set, bella once, and not the unwired stray; got ${rows.length} rows`);
  const rover = rows.find((r) => r.key === k.rover);
  assert(JSON.parse(rover.json).dog.breed === 'goldenRetriever', `its json is the element's json tag; got ${show(rover.json)}`);
  const copies = Object.fromEntries(rover.copies);
  assert(show(copies) === show({ dog_breed: 'goldenRetriever', dog_age: 3, dog_scores: [1, 2] }), `its dog_ properties, an integer as a number, as toJS gives it; got ${show(rover.copies)}`);
  assert(rows.find((r) => r.key === k.luna).json === `lmdb:${s.lunaKey}`, 'an LMDB reference comes back as the tag holds it');
  const noDistinct = S4(10001).replace('WITH DISTINCT e', 'WITH e');
  assert((await fake.read(noDistinct, { concept: k.dog, prefix: 'dog_' })).filter((r) => r.key === k.bella).length === 2, 'without DISTINCT, an element reached two ways comes back twice, as in Neo4j');
  assert((await fake.read(S4(2), { concept: k.dog, prefix: 'dog_' })).length === 2, 'a literal LIMIT caps the rows');
  const asParam = S4(10001).replace('LIMIT 10001', 'LIMIT $limit');
  const refused = await refusedWith(fake.read(asParam, { concept: k.dog, prefix: 'dog_', limit: 10001 }));
  assert(refused && /LIMIT/.test(refused.message) && /float|10001\.0/.test(refused.message), `a LIMIT sent as a JavaScript number is refused, as Neo4j refuses a float; got ${refused && refused.message}`);
  assert((await fake.read(asParam, { concept: k.dog, prefix: 'dog_', limit: neo4jInt(3) })).length === 3, 'a LIMIT sent as a neo4j.int is taken');
});

test('F12: S5 reads the first set by uuid, WHERE s:Set, as a read of one node', async () => {
  const s = freshFields();
  const fake = G.fakeGraph(s.path);
  const rows = await fake.read('MATCH (s:TapestryNode {uuid: $uuid}) WHERE s:Set RETURN s.tapestryKey AS key', { uuid: FG.SET1 });
  assert(show(rows) === show([{ key: s.keys.set1 }]), `the first set's key; got ${show(rows)}`);
  const byLabel = await fake.read('MATCH (s:Set {uuid: $uuid}) RETURN s.tapestryKey AS key', { uuid: FG.SET1 });
  assert(show(byLabel) === show([{ key: s.keys.set1 }]), `also with the label in the pattern; got ${show(byLabel)}`);
  const none = freshFields({ noFirstSet: true });
  assert(show(await G.fakeGraph(none.path).read('MATCH (s:TapestryNode {uuid: $uuid}) WHERE s:Set RETURN s.tapestryKey AS key', { uuid: FG.SET1 })) === '[]', 'with no first set, nothing');
});

const S8 = 'UNWIND $rows AS row MATCH (n:TapestryNode {tapestryKey: row.key}) WHERE NOT n:GraphChange SET n += row.props';

test('F13: S8 sets and removes copies, keeps a neo4j.int as an integer and a number as a float, and refuses what Neo4j can\'t store', async () => {
  const s = freshFields({ copies: { rover: { dog_stale: 'x' } } });
  const entry = { eid: s.state.nextEid++, labels: ['GraphChange', 'TapestryNode'], props: { tapestryKey: '11111111-1111-4111-8111-111111111111', at: '2026-01-01T00:00:00.000Z' } };
  s.state.nodes.push(entry);
  G.writeState(s.path, s.state);
  const fake = G.fakeGraph(s.path);
  const k = s.keys;
  const out = await fake.writeTransaction((tx) => tx.run(S8, { rows: [
    { key: k.rover, props: { dog_breed: 'goldenRetriever', dog_age: neo4jInt(3), dog_weight: 30.5, dog_whole: 30, dog_scores: [neo4jInt(1), neo4jInt(2)], dog_nicknames: ['Ro'], dog_stale: null } },
    { key: entry.props.tapestryKey, props: { dog_breed: 'nope' } },
    { key: '00000000-0000-4000-8000-000000000000', props: { dog_breed: 'nope' } },
  ] }));
  const g = S.readState(s.path);
  const c = FG.copiesOn(g, k.rover, 'dog_');
  assert(c.dog_breed === 'goldenRetriever' && show(c.dog_nicknames) === show(['Ro']), `strings and lists of them are kept; got ${show(c)}`);
  assert(FG.isInt(c.dog_age) && c.dog_age.$int === '3' && c.dog_scores.every(FG.isInt), `a neo4j.int is kept as an integer, in a list too; got ${show(c)}`);
  assert(c.dog_weight === 30.5 && c.dog_whole === 30 && !FG.isInt(c.dog_whole), `a JavaScript number is kept as a float, a whole one too; got ${show(c)}`);
  assert(!('dog_stale' in c), `a null removes the property; got ${show(c)}`);
  assert(!('dog_breed' in g.nodes.find((n) => n.props.tapestryKey === entry.props.tapestryKey).props), 'a change entry is left alone (NOT n:GraphChange)');
  assert(out.counters.propertiesSet > 0, `its counters say properties were set; got ${show(out.counters)}`);
  const back = await fake.read(S4(10001), { concept: k.dog, prefix: 'dog_' });
  assert(Object.fromEntries(back.find((r) => r.key === k.rover).copies).dog_age === 3, 'a read gives the integer back as a number');
  for (const [what, bad] of [['a map', { name: 'mutt' }], ['a list holding a null', ['Fi', null]], ['a list of mixed types', ['Bee', 3]], ['an integer among floats', [neo4jInt(1), 1.5]], ['a list of lists', [[1, 2]]]]) {
    const err = await refusedWith(fake.writeTransaction((tx) => tx.run(S8, { rows: [{ key: k.spot, props: { dog_breed: 'irishSetter', dog_bad: bad } }] })));
    assert(err && /Neo4j can't store/.test(err.message), `${what} is refused, as Neo4j refuses it; got ${err && err.message}`);
  }
  assert(!('dog_breed' in FG.copiesOn(S.readState(s.path), k.spot, 'dog_')), 'a refused write keeps nothing, not even the good copy beside it');
  const asRead = await refusedWith(fake.read(S8, { rows: [] }));
  assert(asRead && /a read must write nothing/.test(asRead.message), `outside a write transaction it is refused; got ${asRead && asRead.message}`);
  const keyInWhere = 'UNWIND $rows AS row MATCH (n:TapestryNode) WHERE n.tapestryKey = row.key AND NOT n:GraphChange SET n += row.props RETURN count(n) AS n';
  const counted = await fake.writeTransaction((tx) => tx.run(keyInWhere, { rows: [{ key: k.w1, props: { widget_color: 'red' } }] }));
  assert(show(counted.rows) === show([{ n: 1 }]) && FG.copiesOn(S.readState(s.path), k.w1, 'widget_').widget_color === 'red', `the key in the WHERE works too, with RETURN count(n); got ${show(counted)}`);
});

test('F14: what it still can\'t run says so: another relationship type, an undirected relationship, UNION, another write', async () => {
  const s = freshFields();
  const fake = G.fakeGraph(s.path);
  const cases = [
    ['MATCH (a:TapestryNode {tapestryKey: $k})-[:FOLLOWS]->(b) RETURN b.tapestryKey AS key', /FOLLOWS/],
    ['MATCH (a:TapestryNode {tapestryKey: $k})-[:HAS_TAG]-(b) RETURN b.tapestryKey AS key', /undirected/],
    ['MATCH (a:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(b) RETURN b.value AS v UNION MATCH (a:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(b) RETURN b.value AS v', /UNION/],
    ['MATCH (a:TapestryNode {tapestryKey: $k})-->(b) RETURN b.value AS v', /no \[ \]/],
  ];
  for (const [q, re] of cases) {
    const err = await refusedWith(fake.read(q, { k: s.keys.rover }));
    assert(err && /the fake graph can't run this Cypher/.test(err.message) && re.test(err.message), `it says it can't run ${q.slice(0, 60)}…, naming why (${re}); got ${err && err.message}`);
  }
  for (const q of ['MATCH (n:TapestryNode {tapestryKey: $k}) SET n.dog_breed = $v', 'UNWIND $rows AS row MATCH (n {uuid: row.uuid}) SET n += row.props']) {
    const err = await refusedWith(fake.writeTransaction((tx) => tx.run(q, { k: s.keys.rover, v: 'x', rows: [] })));
    assert(err && /the fake graph can't run this Cypher/.test(err.message), `it can't run ${q}; got ${err && err.message}`);
  }
});

// ── ADR graph-operations-first-slice/0016's statements ──

const { keyNode } = require('../../src/lib/tapestry-key-cypher');

/** A small state of its own: a header with two core nodes, wired, and a tag; { path, keys }. */
function freshConcept() {
  const s = G.emptyState();
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; };
  const link = (a, type, b) => s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} });
  const key = () => require('crypto').randomUUID();
  const h = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:dog`, name: 'Dog', pubkey: TA, tapestryKey: key() });
  const sup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:dog-superset`, name: 'superset for the concept of dogs', tapestryKey: key() });
  const js = add(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: `39999:${TA}:dog-schema`, name: 'JSON schema for the concept of dogs', tapestryKey: key() });
  const core = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:dog-core-nodes-graph`, name: 'core nodes graph for the concept of dogs', tapestryKey: key() });
  const tag = add(['NostrEventTag', 'TapestryNode'], { type: 'names', value: 'dog', value1: 'dogs', tapestryKey: key() });
  link(h, 'IS_THE_CONCEPT_FOR', sup);
  link(js, 'IS_THE_JSON_SCHEMA_FOR', h);
  link(core, 'IS_THE_CORE_GRAPH_FOR', h);
  link(h, 'HAS_TAG', tag);
  const file = path.join(tmp('graph-fake-concept-'), 'graph.json');
  G.writeState(file, s);
  return { path: file, keys: { h: h.props.tapestryKey, sup: sup.props.tapestryKey, js: js.props.tapestryKey, core: core.props.tapestryKey, tag: tag.props.tapestryKey } };
}
const nodeBy = (state, key) => state.nodes.find((n) => n.props.tapestryKey === key);

test('F15: C1, the lock: a node found by uuid answers its key and keeps no property; an address no node has answers no row', async () => {
  const c = freshConcept();
  const fake = G.fakeGraph(c.path);
  const C1 = 'MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock RETURN n.tapestryKey AS key';
  const got = await fake.writeTransaction((tx) => tx.run(C1, { uuid: `39998:${TA}:dog` }));
  assert(show(got.rows) === show([{ key: c.keys.h }]), `the lock answers the node's key; got ${show(got.rows)}`);
  const after = G.readState(c.path);
  assert(!('tapestryLock' in nodeBy(after, c.keys.h).props), 'the lock keeps no property on the node');
  assert(after.log.some((l) => l.kind === 'lock'), `the log names the lock; got ${show(after.log.map((l) => l.kind))}`);
  const none = await fake.writeTransaction((tx) => tx.run(C1, { uuid: `39998:${TA}:nobody` }));
  assert(none.rows.length === 0, `an address no node has answers no row; got ${show(none.rows)}`);
});

test('F16: C5, a node: CREATE with any labels and a map, and keyNode(n), gives the labels, the shared label and a key', async () => {
  const c = freshConcept();
  const fake = G.fakeGraph(c.path);
  const C5 = `CREATE (n:ListItem:Superset {uuid: $uuid, kind: $kind, pubkey: $pubkey, name: $name, tapestryValue: $name, created_at: $at}) ${keyNode('n')} RETURN n.tapestryKey AS key`;
  const got = await fake.writeTransaction((tx) => tx.run(C5, { uuid: `39999:${TA}:cat-superset`, kind: 39999, pubkey: TA, name: 'superset for the concept of cats', at: 1 }));
  const key = got.rows[0] && got.rows[0].key;
  assert(/^[0-9a-f-]{36}$/.test(String(key)) && got.counters.nodesCreated === 1, `it answers the new node's key and counts it; got ${show(got)}`);
  const n = nodeBy(G.readState(c.path), key);
  assert(n && show([...n.labels].sort()) === show(['ListItem', 'Superset', 'TapestryNode']), `the node has its labels and the shared label, and no NostrEvent; got ${show(n && n.labels)}`);
  assert(n.props.name === 'superset for the concept of cats' && n.props.tapestryValue === n.props.name && n.props.kind === 39999 && n.props.uuid === `39999:${TA}:cat-superset`,
    `it keeps the map, a parameter used twice included; got ${show(n.props)}`);
});

test('F17: C6, its tags: one NostrEventTag per row, each HAS_TAG from the node, a null SET left out, keyed, and counted', async () => {
  const c = freshConcept();
  const fake = G.fakeGraph(c.path);
  const C6 = `MATCH (n:TapestryNode {tapestryKey: $key}) UNWIND $tags AS t CREATE (n)-[:HAS_TAG]->(tn:NostrEventTag {uuid: t.uuid, type: t.type, value: t.value}) SET tn.value1 = t.value1, tn.value2 = t.value2 ${keyNode('tn')} RETURN count(tn) AS made`;
  const tags = [{ uuid: 'u1', type: 'd', value: 'dog-superset', value1: null, value2: null }, { uuid: 'u2', type: 'names', value: 'dog', value1: 'dogs', value2: null }];
  const got = await fake.writeTransaction((tx) => tx.run(C6, { key: c.keys.sup, tags }));
  assert(show(got.rows) === show([{ made: 2 }]) && got.counters.nodesCreated === 2 && got.counters.relationshipsCreated === 2, `two tags made and counted; got ${show(got)}`);
  const s = G.readState(c.path);
  const sup = nodeBy(s, c.keys.sup);
  const made = s.rels.filter((r) => r.from === sup.eid && r.type === 'HAS_TAG').map((r) => s.nodes.find((n) => n.eid === r.to));
  assert(made.length === 2 && made.every((t) => t.labels.includes('NostrEventTag') && t.labels.includes('TapestryNode') && /^[0-9a-f-]{36}$/.test(t.props.tapestryKey)), `two keyed tag nodes hang off the superset; got ${show(made)}`);
  const names = made.find((t) => t.props.type === 'names');
  const d = made.find((t) => t.props.type === 'd');
  assert(names.props.value1 === 'dogs' && !('value2' in names.props) && !('value1' in d.props), `a null SET leaves the property out; got ${show(made.map((t) => t.props))}`);
  const none = await fake.writeTransaction((tx) => tx.run(C6, { key: '00000000-0000-4000-8000-000000000000', tags }));
  assert(show(none.rows) === show([{ made: 0 }]) && none.counters.nodesCreated === 0, `no node, no tags; got ${show(none)}`);
});

test('F18: C11, a removed tag: DETACH DELETE of a tag node by key takes its HAS_TAG with it; a node that isn\'t a tag can\'t go this way', async () => {
  const c = freshConcept();
  const fake = G.fakeGraph(c.path);
  const got = await fake.writeTransaction((tx) => tx.run('MATCH (t:NostrEventTag:TapestryNode {tapestryKey: $key}) DETACH DELETE t', { key: c.keys.tag }));
  assert(got.counters.nodesDeleted === 1 && got.counters.relationshipsDeleted === 1, `one tag and its HAS_TAG removed; got ${show(got.counters)}`);
  const s = G.readState(c.path);
  assert(!nodeBy(s, c.keys.tag) && !s.rels.some((r) => r.type === 'HAS_TAG'), 'the tag and its relationship are gone');
  const err = await refusedWith(fake.writeTransaction((tx) => tx.run('MATCH (t:TapestryNode {tapestryKey: $key}) DETACH DELETE t', { key: c.keys.h })));
  assert(err && /the fake graph can't run this Cypher/.test(err.message) && /tag node/.test(err.message), `a node that isn't a tag is refused; got ${err && err.message}`);
  assert(nodeBy(G.readState(c.path), c.keys.h), 'and the header is still there');
});

test('F19: the reads C3, C4, C8 and C9: supersets by IN, held addresses, toLower, and core nodes over the wiring types', async () => {
  const c = freshConcept();
  const fake = G.fakeGraph(c.path);
  const sup = await fake.read('MATCH (h)-[:IS_THE_CONCEPT_FOR]->(s:Superset) WHERE h.uuid IN $uuids RETURN h.uuid AS concept, s.tapestryKey AS superset', { uuids: [`39998:${TA}:dog`, `39998:${TA}:none`] });
  assert(show(sup) === show([{ concept: `39998:${TA}:dog`, superset: c.keys.sup }]), `C3 finds the superset of each concept named; got ${show(sup)}`);
  const held = await fake.read('MATCH (n:NostrEvent|TapestryNode) WHERE n.uuid IN $uuids RETURN n.uuid AS uuid', { uuids: [`39999:${TA}:dog-schema`, `39999:${TA}:free`] });
  assert(show(held) === show([{ uuid: `39999:${TA}:dog-schema` }]), `C4 answers the addresses held; got ${show(held)}`);
  const lower = await fake.read(`MATCH (h) WHERE (h:ConceptHeader OR h:ListHeader)
    OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag) WHERE t.type IN ['names', 'slug']
    WITH h, t WHERE toLower(h.name) IN $names OR (t.type = 'names' AND toLower(t.value1) IN $names)
    RETURN DISTINCT h.tapestryKey AS key`, { names: ['dog'] });
  assert(show(lower) === show([{ key: c.keys.h }]), `C8's toLower compares names without case; got ${show(lower)}`);
  const roles = await fake.read(`MATCH (h:TapestryNode {tapestryKey: $key}) WHERE h:ConceptHeader OR h:ListHeader
    OPTIONAL MATCH (h)<-[r:IS_THE_JSON_SCHEMA_FOR|IS_THE_CORE_GRAPH_FOR|IS_THE_PROPERTIES_SET_FOR]-(c)
    RETURN type(r) AS role, c.tapestryKey AS node ORDER BY role`, { key: c.keys.h });
  assert(show(roles) === show([{ role: 'IS_THE_CORE_GRAPH_FOR', node: c.keys.core }, { role: 'IS_THE_JSON_SCHEMA_FOR', node: c.keys.js }]), `C9 walks the wiring types in, with type(r); got ${show(roles)}`);
});

test('F20: failures.entry fails only a GraphChange\'s CREATE, so a write\'s nodes are made before its entry fails', async () => {
  const c = freshConcept();
  const s = G.readState(c.path);
  s.failures = { entry: true };
  G.writeState(c.path, s);
  const fake = G.fakeGraph(c.path);
  const before = G.readState(c.path).nodes.length;
  let made = null;
  const err = await refusedWith(fake.writeTransaction(async (tx) => {
    made = await tx.run(`CREATE (n:ListItem {uuid: $uuid, name: $name}) ${keyNode('n')} RETURN n.tapestryKey AS key`, { uuid: `39999:${TA}:x`, name: 'x' });
    await tx.run(`CREATE (c:GraphChange {at: $at}) ${keyNode('c')} RETURN c.tapestryKey AS id`, { at: '2026-01-01T00:00:00.000Z' });
  }));
  assert(made && made.rows.length === 1, `the node's CREATE ran; got ${show(made)}`);
  assert(err && /failures\.entry/.test(err.message), `the entry's CREATE failed; got ${err && err.message}`);
  assert(G.readState(c.path).nodes.length === before, 'and the transaction kept nothing');
});

// ── story graph-operations-first-slice #13: the one-hop reads ──
const RG = require('../helpers/relationshipsGraph');

test('F21: a one-hop read from a node found by its tapestryKey reads relationships of every type, out and in; F14\'s limits stay', async () => {
  const seed = RG.seedRelationships();
  const read = G.readerOver(seed.state);
  const k = seed.keys;
  const name = (key) => Object.keys(k).find((n) => k[n] === key) || key;
  const out = await read('MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) WHERE m.tapestryKey IS NOT NULL RETURN type(r) AS type, m.tapestryKey AS key ORDER BY type, key', { key: k.hub });
  const outTypes = [...new Set(out.map((row) => row.type))].sort();
  assert(show(outTypes) === show(['CITES', 'DEPENDS_ON', 'HAS_TAG', 'MENTIONS']), `with no type, every type out of hub, CITES and MENTIONS among them (neither in the repertoire); got ${show(outTypes)}`);
  const inn = await read('MATCH (x:TapestryNode {tapestryKey: $key})<-[r]-(m) RETURN type(r) AS type, m.tapestryKey AS key', { key: k.hub });
  assert(show(inn.map((row) => `${row.type} ${name(row.key)}`).sort()) === show(['CITES citer', 'DEPENDS_ON dependent', 'HAS_ELEMENT holder', 'MENTIONS hub', 'REFERENCES otherTag']), `incoming, the loop among them; got ${show(inn)}`);
  const loopOut = out.filter((row) => row.key === k.hub);
  assert(loopOut.length === 1 && loopOut[0].type === 'MENTIONS', `the loop is matched once out; got ${show(loopOut)}`);
  const typed = await read('MATCH (x:TapestryNode {tapestryKey: $key})-[r:`TAGS`]->(m) RETURN m.tapestryKey AS key', { key: k.alice });
  assert(typed.length === 3 && typed.every((row) => row.key === k.bob), `one type in backticks, TAGS, outside the repertoire: alice's three to bob; got ${show(typed)}`);
  const typedIn = await read('MATCH (x:TapestryNode {tapestryKey: $key})<-[r:`TAGS`]-(m) RETURN m.tapestryKey AS key', { key: k.alice });
  assert(show(typedIn.map((row) => row.key)) === show([k.carol]), `in, one type: carol's; got ${show(typedIn)}`);
  const still = [
    ['MATCH (x:TapestryNode {tapestryKey: $key})-[:TAGS]->(m) RETURN m.tapestryKey AS key', /TAGS/],
    ['MATCH (x:TapestryNode {tapestryKey: $key})-[r:TAGS]->(m) RETURN m.tapestryKey AS key', /TAGS/],
    ['MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m)-[s]->(n) RETURN n.tapestryKey AS key', /no type/],
    ['MATCH (x:TapestryNode {tapestryKey: $key}) MATCH (x)-[r]->(m) RETURN m.tapestryKey AS key', /no type/],
    ['MATCH (x:TapestryNode {tapestryKey: $key})-[r]-(m) RETURN m.tapestryKey AS key', /undirected/],
  ];
  for (const [q, re] of still) {
    const err = await refusedWith(read(q, { key: k.alice }));
    assert(err && /the fake graph can't run this Cypher/.test(err.message) && re.test(err.message), `it still can't run ${q.slice(0, 70)}…, naming why (${re}); got ${err && err.message}`);
  }
});

test('F22: elementId() of a relationship is text in Neo4j 5\'s form, one for each relationship, the same on every read', async () => {
  const seed = RG.seedRelationships();
  const read = G.readerOver(seed.state);
  const q = 'MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) RETURN type(r) AS type, elementId(r) AS rid ORDER BY rid';
  const first = await read(q, { key: seed.keys.alice });
  const again = await read(q, { key: seed.keys.alice });
  assert(first.length === 4 && first.every((row) => typeof row.rid === 'string' && /^5:[0-9a-f-]+:\d+$/.test(row.rid)), `each relationship's id is text, 5:<database id>:<n>; got ${show(first)}`);
  assert(new Set(first.map((row) => row.rid)).size === 4, `the three TAGS between the same two nodes, and the FOLLOWS, have four ids; got ${show(first)}`);
  assert(show(first) === show(again), 'the same ids on every read');
  const after = await read('MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) WHERE elementId(r) > $after RETURN elementId(r) AS rid ORDER BY rid', { key: seed.keys.alice, after: first[1].rid });
  assert(show(after.map((row) => row.rid)) === show(first.slice(2).map((row) => row.rid)), `ids compare as text, as a cursor compares them; got ${show(after)}`);
});

test('F23: properties() leaves an integer as the driver leaves one inside a map, while [key, value] pairs give a number', async () => {
  const seed = RG.seedRelationships();
  const read = G.readerOver(seed.state);
  const rows = await read('MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) RETURN type(r) AS type, properties(r) AS map, [k IN keys(r) | [k, r[k]]] AS pairs', { key: seed.keys.alice });
  const follows = rows.find((row) => row.type === 'FOLLOWS');
  assert(follows && typeof follows.map.timestamp !== 'number' && follows.map.timestamp !== null, `properties(r): the integer timestamp is not a number, as the driver's toJS leaves a map's Integer; got ${show(follows && follows.map)}`);
  assert(show(follows.pairs) === show([['timestamp', Number(RG.FOLLOWED_AT)]]), `[k IN keys(r) | [k, r[k]]]: the pairs give the integer as a number, as toJS converts a list's items; got ${show(follows.pairs)}`);
});

// Review finding 2 (engineering-team/reviews/graph-operations-first-slice/13-list-relationships.md): the repertoire is
// lifted for the opening one-hop alone, so a later relationship still fails loudly.
test('F24: a one-hop read keeps the repertoire for any later relationship; a later node, as trust() adds, still runs', async () => {
  const seed = RG.seedRelationships();
  const read = G.readerOver(seed.state);
  const k = seed.keys;
  const later = [
    ['a later OPTIONAL MATCH', 'MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) OPTIONAL MATCH (m)-[:TAGS]->(z) RETURN m.tapestryKey AS key, z.tapestryKey AS z'],
    ['a later MATCH', 'MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) WHERE m.tapestryKey IS NOT NULL MATCH (m)-[:TAGS]->(z) RETURN m.tapestryKey AS key'],
    ['a pattern in WHERE', 'MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) WHERE NOT (m)-[:TAGS]->() RETURN m.tapestryKey AS key'],
    ['a later relationship with no brackets', 'MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) OPTIONAL MATCH (m)-->(z) RETURN m.tapestryKey AS key'],
  ];
  for (const [what, q] of later) {
    const err = await refusedWith(read(q, { key: k.alice }));
    assert(err && /the fake graph can't run this Cypher/.test(err.message), `the repertoire still holds for ${what} after the opening one-hop; got ${err ? err.message : 'rows'}`);
  }
  const alone = await read('MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) OPTIONAL MATCH (u:NostrUser {pubkey: m.pubkey}) RETURN type(r) AS type, u.pubkey AS who', { key: k.alice });
  assert(alone.length === 4, `a later node, with no relationship, still runs with no repertoire: alice's four; got ${show(alone)}`);
});

test('F25: a read of nodes found by their properties, with the trust fragment\'s OPTIONAL MATCH and no relationship, runs as Neo4j would', async () => {
  const R = require(path.join(ROOT, 'src/operations/reads.js'));
  const lo = '22'.repeat(32);
  const hi = '11'.repeat(32);
  const s = G.emptyState();
  const add = (labels, props) => { s.nodes.push({ eid: s.nextEid++, labels, props }); return props.tapestryKey; };
  const own = add(['ListItem', 'TapestryNode'], { tapestryKey: '00000000-0000-4000-8000-000000000001', name: 'Dog', pubkey: TA });
  add(['ListItem', 'TapestryNode'], { tapestryKey: '00000000-0000-4000-8000-000000000002', name: 'dog', pubkey: lo });
  const trusted = add(['ListItem', 'TapestryNode'], { tapestryKey: '00000000-0000-4000-8000-000000000003', name: 'dog', pubkey: hi });
  add(['GraphChange', 'TapestryNode'], { tapestryKey: '00000000-0000-4000-8000-000000000004', name: 'dog' });
  add(['NostrUser', 'TapestryNode'], { tapestryKey: '00000000-0000-4000-8000-000000000005', pubkey: hi, influence: 0.2 });
  add(['NostrUser', 'TapestryNode'], { tapestryKey: '00000000-0000-4000-8000-000000000006', pubkey: lo, influence: 0.01 });
  const file = path.join(tmp('graph-fake-trust-'), 'graph.json');
  G.writeState(file, s);
  const fake = G.fakeGraph(file);
  const match = `MATCH (n:TapestryNode)
    WHERE NOT n:GraphChange AND toLower(coalesce(n.tapestryValue, n.name)) = toLower($name)`;
  const params = { name: 'DOG', everyone: false, own: [TA], cutoff: 0.05 };
  const page = await fake.read(`${match}
    ${R.trust('n')}
    WHERE counts
    RETURN n.tapestryKey AS key
    ORDER BY key`, params);
  assert(show(page.map((r) => r.key)) === show([own, trusted]), `the instance's own Dog and the trusted peer's dog count, the peer below the cutoff and the change entry don't; got ${show(page)}`);
  const counts = await fake.read(`${match}
    ${R.trust('n')}
    RETURN count(n) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`, params);
  assert(show(counts) === show([{ seen: 3, kept: 2 }]), `the counts see 3 and keep 2; got ${show(counts)}`);
});

test('F26: a walk\'s step from the nodes a list of tapestryKeys names reads every type, out and in; later relationships keep the repertoire', async () => {
  const R = require(path.join(ROOT, 'src/operations/reads.js'));
  const WG = require('../helpers/walkGraph');
  const seed = WG.seedWalk();
  const read = G.readerOver(seed.state);
  const k = seed.keys;
  const name = (key) => Object.keys(k).find((n) => k[n] === key) || key;
  const step = (arrow, rel) => `MATCH (x:TapestryNode)${arrow === 'out' ? `-${rel}->` : `<-${rel}-`}(m)
    WHERE x.tapestryKey IN $frontier
      AND NOT m:GraphChange AND m.tapestryKey IS NOT NULL AND m.tapestryKey <> '{}'
      AND NOT m.tapestryKey IN $known
    WITH x, r, m, (NOT $tags AND m:NostrEventTag) AS hidden
    ${R.trust('m', ['x', 'r', 'hidden'])}
    RETURN x.tapestryKey AS parent, ${R.relationshipColumns('r', 'm')}, hidden, counts
    LIMIT 100`;
  const params = { frontier: [k.header, k.set2], known: [k.header, k.set2], tags: false, everyone: true, own: [TA], cutoff: 0.05 };
  const seen = (rows) => rows.map((r) => `${name(r.parent)} ${r.type} ${name(r.tapestryKey)}${r.hidden ? ' (tag)' : ''}`).sort();
  const out = await read(step('out', '[r]'), params);
  assert(show(seen(out)) === show(['header HAS_TAG headerTagD (tag)', 'header HAS_TAG headerTagName (tag)', 'header IS_THE_CONCEPT_FOR superset', 'set2 IS_A_SUPERSET_OF set3']), `out with no type, from header and set2: every type, the nodes met left out (set2's loop to itself), tag nodes flagged; got ${show(seen(out))}`);
  const inn = await read(step('in', '[r]'), params);
  assert(show(seen(inn)) === show(['header CITES elem3', 'set2 IS_A_SUPERSET_OF set1']), `in with no type: elem3's CITES and set1's IS_A_SUPERSET_OF; got ${show(seen(inn))}`);
  const typed = await read(step('out', '[r:`IS_THE_CONCEPT_FOR`|`MENTIONS`|`NOT_ONE_THE_FAKE_KNOWS`]'), { ...params, known: [k.header], tags: true });
  assert(show(seen(typed)) === show(['header IS_THE_CONCEPT_FOR superset', 'set2 MENTIONS set2']), `types in backticks, one of them outside the fake's repertoire, read only those types; got ${show(seen(typed))}`);
  assert(out.every((r) => typeof r.rid === 'string' && Array.isArray(r.properties)), 'each row carries its elementId and its [key, value] pairs');
  const later = await refusedWith(read(`MATCH (x:TapestryNode)-[r]->(m) WHERE x.tapestryKey IN $frontier OPTIONAL MATCH (m)-[:NOT_ONE_THE_FAKE_KNOWS]->(z) RETURN m.tapestryKey AS key`, params));
  assert(later && /the fake graph can't run this Cypher/.test(later.message), `a later relationship keeps the repertoire after a step's opening; got ${later ? later.message : 'rows'}`);
  const parents = await refusedWith(read('MATCH (c:TapestryNode)<-[:NOT_ONE_THE_FAKE_KNOWS]-(u:TapestryNode) WHERE c.tapestryKey IN $keys AND NOT u:GraphChange RETURN u.tapestryKey AS key', { keys: [k.set1] }));
  assert(parents && /the fake graph can't run this Cypher/.test(parents.message), `a read of a set's parents (a typed relationship with no variable, a labelled node) keeps the repertoire; got ${parents ? parents.message : 'rows'}`);
});

// ── story graph-operations-first-slice #8: graph search's reads ──
const SG = require('../helpers/searchGraph');
const FF = require('../helpers/fulltextFake');

test('F27: db.index.fulltext.queryNodes reads the state\'s index as the standard analyzer would, and refuses what search never writes', async () => {
  const s = G.emptyState({ fulltextIndexes: [{ name: 'ix', labelsOrTypes: ['TapestryNode'], properties: ['name', 'value'] }] });
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; };
  const a = add(['TapestryNode'], { tapestryKey: 'a', name: 'The d-tag of a DOG' });
  const b = add(['TapestryNode'], { tapestryKey: 'b', value: 'dog dog dog' });
  const c = add(['TapestryNode'], { tapestryKey: 'c', name: 'a dog' });
  add(['TapestryNode'], { tapestryKey: 'd', slug: 'dog' });
  add(['NostrUser'], { name: 'dog' });
  const hits = (query) => FF.queryNodes(s, 'ix', query).map((h) => h.node.props.tapestryKey);
  assert(show(hits('"og"')) === '[]', `og is no word of "dog"; got ${show(hits('"og"'))}`);
  assert(show(hits('"dog"').sort()) === show(['a', 'b', 'c']), `a word matches whatever its case, in the index's properties and label only; got ${show(hits('"dog"'))}`);
  assert(show(hits('"d-tag"')) === show(['a']) && show(hits('"tag dog"')) === '[]', `a phrase matches its words in a row only; got ${show([hits('"d-tag"'), hits('"tag dog"')])}`);
  assert(show(hits('("og") OR ("d-tag" OR "nothing")')) === show(['a']), `OR joins phrases, ( ) groups them; got ${show(hits('("og") OR ("d-tag" OR "nothing")'))}`);
  assert(show(hits('"x\\"y" OR "a\\\\b"')) === '[]', 'escaped quotes and backslashes are read inside a phrase');
  const scores = Object.fromEntries(FF.queryNodes(s, 'ix', '"dog"').map((h) => [h.node.props.tapestryKey, h.score]));
  assert(scores.b > scores.c && scores.c > scores.a, `more matches and fewer words score higher; got ${show(scores)}`);
  const twin = add(['TapestryNode'], { tapestryKey: 'e', name: 'a dog' });
  const again = Object.fromEntries(FF.queryNodes(s, 'ix', '"dog"').map((h) => [h.node.props.tapestryKey, h.score]));
  assert(again.e === again.c && twin, `the same text scores the same; got ${show(again)}`);
  const missing = await refusedWith(Promise.resolve().then(() => G.exec(s, "CALL db.index.fulltext.queryNodes('nope', '\"x\"') YIELD node RETURN node.tapestryKey AS k", {})));
  assert(missing && missing.code === 'Neo.ClientError.Procedure.ProcedureCallFailed' && /no such fulltext schema index: nope/.test(missing.message), `a missing index throws as Neo4j does; got ${missing && missing.message}`);
  for (const bad of ['dog', '"dog" AND "cat"', '"dog"~2', '+"dog"', '"dog']) {
    const e = await refusedWith(Promise.resolve().then(() => FF.queryNodes(s, 'ix', bad)));
    assert(e && /the fake full-text index can't read this query/.test(e.message), `${bad}: syntax search never writes is refused by name; got ${e && e.message}`);
  }
  const proc = await refusedWith(Promise.resolve().then(() => G.exec(s, 'CALL db.labels() YIELD label RETURN label', {})));
  assert(proc && /the fake graph can't run this Cypher/.test(proc.message), `another procedure is refused; got ${proc && proc.message}`);
});

test('F28: search\'s S1 runs: the CALL\'s rows joined to their tags\' nodes, sum(), EXISTS { MATCH … } from a row\'s bindings, and the trust fragment', async () => {
  const R = require(path.join(ROOT, 'src/operations/reads.js'));
  const seed = SG.seedSearch();
  const read = G.readerOver(seed.state);
  const k = seed.keys;
  const name = (key) => Object.keys(k).find((n) => k[n] === key) || key;
  const s1 = (within) => `CALL db.index.fulltext.queryNodes('graph_search_text', $lucene) YIELD node AS x, score
    OPTIONAL MATCH (p:TapestryNode)-[:HAS_TAG]->(x) WHERE x:NostrEventTag AND x.type IN ['json', 'name', 'description']
    WITH CASE WHEN x:NostrEventTag THEN p ELSE x END AS n, score
    WHERE n IS NOT NULL AND NOT n:NostrEventTag AND NOT n:GraphChange ${within}
    WITH n, sum(score) AS score
    ${R.trust('n', ['score'])}
    WITH n, score, counts ORDER BY score DESC, n.tapestryKey LIMIT 5001
    OPTIONAL MATCH (n)-[:HAS_TAG]->(j:NostrEventTag {type: 'json'})
    RETURN n.tapestryKey AS tapestryKey, head(collect(j.value)) AS json, score, counts`;
  const params = { lucene: '("iotaword" OR "iotawords") OR ("epsilonword")', everyone: false, own: [TA, S.OWNER], cutoff: 0.05 };
  const all = await read(s1(''), params);
  const got = all.map((r) => `${name(r.tapestryKey)}${r.counts ? '' : ' (out)'}`).sort();
  assert(show(got) === show(['povAnon', 'povHi', 'povLo (out)', 'povNoScore (out)', 'povNoUser (out)', 'povOwner', 'povTa', 'ruleDoc', 'ruleMust']), `each hit is its node, once, never a tag node or the change entry; the trust test as Neo4j's; got ${show(got)}`);
  const doc = all.find((r) => r.tapestryKey === k.ruleDoc);
  assert(typeof doc.score === 'number' && doc.score > 0 && typeof doc.json === 'string' && doc.json.includes('iotaword'), `a node's scores summed over its texts, and its json tag read; got ${show(doc)}`);
  const within = await read(s1('AND EXISTS { MATCH (:TapestryNode {tapestryKey: $concept})-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(n) }'), { ...params, concept: k.docHeader });
  assert(show(within.map((r) => name(r.tapestryKey))) === show(['ruleDoc']), `EXISTS keeps the document concept's elements only; got ${show(within.map((r) => name(r.tapestryKey)))}`);
  const none = await read("MATCH (n:TapestryNode {tapestryKey: $key}) OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag {type: 'no-such-type'}) RETURN sum(size(t.value)) AS n", { key: k.ruleDoc });
  assert(show(none) === show([{ n: 0 }]), `sum over no values is 0, as Neo4j's; got ${show(none)}`);
});

test('F29: SHOW FULLTEXT INDEXES answers the state\'s indexes, with YIELD, WHERE and RETURN; a state with none answers none', async () => {
  const on = G.readerOver(SG.seedSearch().state);
  const filling = G.readerOver(SG.seedSearch({ index: 'populating' }).state);
  const gone = G.readerOver(SG.seedSearch({ index: 'missing' }).state);
  const q = "SHOW FULLTEXT INDEXES YIELD name, state, populationPercent WHERE name = 'graph_search_text' RETURN state, populationPercent";
  assert(show(await on(q, {})) === show([{ state: 'ONLINE', populationPercent: 100 }]), `an online index; got ${show(await on(q, {}))}`);
  assert(show(await filling(q, {})) === show([{ state: 'POPULATING', populationPercent: 45 }]), `a filling one; got ${show(await filling(q, {}))}`);
  assert(show(await gone(q, {})) === '[]', 'none');
  const all = await on('SHOW FULLTEXT INDEXES', {});
  assert(all.length === 1 && show(all[0].properties) === show(['name', 'tapestryValue', 'value']) && all[0].type === 'FULLTEXT', `every column with no YIELD; got ${show(all)}`);
  assert(show(await on('SHOW FULLTEXT INDEXES YIELD name WHERE name = $n RETURN name AS index', { n: 'graph_search_text' })) === show([{ index: 'graph_search_text' }]), 'a parameter in WHERE, an alias in RETURN');
});

test('F30: the speedups change no answer: a path matched from its bound end, and a node found by its label and a property, give a full scan\'s rows', async () => {
  const seed = SG.seedSearch();
  const read = G.readerOver(seed.state);
  const k = seed.keys;
  // From the bound end (x bound, p not) and from the start (p bound first): the same pairs.
  const back = await read("MATCH (x:TapestryNode {tapestryKey: $key}) OPTIONAL MATCH (p:TapestryNode)-[:HAS_TAG]->(t) WHERE t.type = 'json' AND p = x RETURN p.tapestryKey AS p, t.type AS type", { key: k.ruleDoc });
  const forth = await read("MATCH (p:TapestryNode {tapestryKey: $key}) OPTIONAL MATCH (p)-[:HAS_TAG]->(t) WHERE t.type = 'json' RETURN p.tapestryKey AS p, t.type AS type", { key: k.ruleDoc });
  assert(show(back) === show(forth) && forth.length === 1, `matched from either end; got ${show([back, forth])}`);
  const parents = await read('MATCH (t:NostrEventTag) WHERE t.type = $type MATCH (p:TapestryNode)-[:HAS_TAG]->(t) RETURN p.tapestryKey AS p ORDER BY p', { type: 'json' });
  const direct = seed.state.rels.filter((r) => r.type === 'HAS_TAG' && seed.state.nodes.find((n) => n.eid === r.to).props.type === 'json').map((r) => seed.state.nodes.find((n) => n.eid === r.from).props.tapestryKey).sort();
  assert(show(parents.map((r) => r.p)) === show(direct), `each json tag's node, found back from the tag; got ${parents.length} for ${direct.length}`);
  const users = await read('MATCH (n:TapestryNode {tapestryKey: $key}) OPTIONAL MATCH (u:NostrUser {pubkey: $pk}) RETURN n.tapestryKey AS n, u.influence AS influence', { key: k.povHi, pk: SG.PEERS.hi });
  assert(show(users) === show([{ n: k.povHi, influence: 0.2 }]), `a NostrUser found by its label and pubkey; got ${show(users)}`);
  const nobody = await read('MATCH (n:TapestryNode {tapestryKey: $key}) OPTIONAL MATCH (u:NostrUser {pubkey: $pk}) RETURN u.influence AS influence', { key: k.povHi, pk: SG.PEERS.nouser });
  assert(show(nobody) === show([{ influence: null }]), `none for a pubkey with no NostrUser; got ${show(nobody)}`);
});

// ── story graph-operations-first-slice #19: graph enumerate's, unenumerate's and rule 10's statements ──

/** A small graph with one link: a project concept's superset ENUMERATES a bot's field; and firmware's shape beside it. */
function enumerationState() {
  const s = G.emptyState();
  let n = 0;
  const key = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const add = (labels, props) => { const x = { eid: s.nextEid++, labels, props: { tapestryKey: key(), ...props } }; s.nodes.push(x); return x; };
  const link = (a, type, b, props = {}) => { s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props }); };
  const k = {};
  const h = add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { name: 'project', uuid: `39998:${TA}:project` });
  const sup = add(['ListItem', 'Superset', 'TapestryNode'], { name: 'projects', uuid: `39999:${TA}:project-superset` });
  link(h, 'IS_THE_CONCEPT_FOR', sup);
  const flagship = add(['ListItem', 'Set', 'TapestryNode'], { name: 'flagship projects', uuid: `39999:${TA}:flagship-projects` });
  link(sup, 'IS_A_SUPERSET_OF', flagship);
  const loom = add(['ListItem', 'TapestryNode'], { name: 'Loom', pubkey: TA });
  const deep = add(['ListItem', 'TapestryNode'], { name: 'Deep', pubkey: TA });
  const lo = add(['ListItem', 'TapestryNode'], { name: 'Lo', pubkey: '22'.repeat(32) });
  link(sup, 'HAS_ELEMENT', loom); link(flagship, 'HAS_ELEMENT', deep); link(sup, 'HAS_ELEMENT', lo);
  add(['NostrUser', 'TapestryNode'], { pubkey: '22'.repeat(32), influence: 0.01 });
  const bot = add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { name: 'bot', uuid: `39998:${TA}:bot` });
  const schema = add(['ListItem', 'JSONSchema', 'TapestryNode'], { name: 'schema for bots' });
  const pp = add(['ListItem', 'Property', 'TapestryNode'], { name: 'bot' });
  link(pp, 'IS_THE_PRIMARY_PROPERTY_FOR', bot); link(pp, 'IS_A_PROPERTY_OF', schema); link(schema, 'IS_THE_JSON_SCHEMA_FOR', bot);
  const team = add(['ListItem', 'Property', 'TapestryNode'], { name: 'team' });
  const lead = add(['ListItem', 'Property', 'TapestryNode'], { name: 'lead' });
  const project = add(['ListItem', 'Property', 'TapestryNode'], { name: 'project' });
  link(team, 'IS_A_PROPERTY_OF', pp); link(lead, 'IS_A_PROPERTY_OF', team); link(project, 'IS_A_PROPERTY_OF', pp);
  link(sup, 'ENUMERATES', lead);
  link(sup, 'ENUMERATES', schema, { destinationPath: 'bot.code', sourcePath: 'slug' });
  for (const [name, x] of Object.entries({ h, sup, flagship, loom, deep, lo, bot, schema, pp, team, lead, project })) k[name] = x.props.tapestryKey;
  const file = path.join(tmp('graph-fake-enumerates-'), 'graph.json');
  G.writeState(file, s);
  return { file, k };
}

test('F31: reads over ENUMERATES run: the links into a property with each start\'s concept, a concept\'s enumerated properties; MERGE and DELETE make and take one', async () => {
  const { file, k } = enumerationState();
  const fake = G.fakeGraph(file);
  const into = await fake.read(`MATCH (p:Property {tapestryKey: $p})<-[:ENUMERATES]-(s)
    OPTIONAL MATCH (s)<-[:IS_THE_CONCEPT_FOR]-(h)
    RETURN s.tapestryKey AS start, labels(s) AS labels, h.tapestryKey AS concept`, { p: k.lead });
  assert(into.length === 1 && into[0].start === k.sup && into[0].concept === k.h && into[0].labels.includes('Superset'), `the one link into lead, from project's superset, with its concept; got ${show(into)}`);
  const fields = await fake.read(`MATCH (h:TapestryNode {tapestryKey: $concept})<-[:IS_THE_PRIMARY_PROPERTY_FOR]-(pp:Property)
    MATCH (sup:Superset)-[:ENUMERATES]->(p:Property)-[:IS_A_PROPERTY_OF*1..33]->(pp)
    MATCH (p)-[:IS_A_PROPERTY_OF*0..32]->(a:Property)-[:IS_A_PROPERTY_OF]->(up)
    WHERE a <> pp
    RETURN p.tapestryKey AS p, sup.tapestryKey AS sup, a.name AS name, up.tapestryKey AS up`, { concept: k.bot });
  const chain = fields.map((r) => `${r.name}>${r.up === k.pp ? 'pp' : r.up === k.team ? 'team' : r.up}`).sort();
  assert(fields.every((r) => r.p === k.lead && r.sup === k.sup) && show(chain) === show(['lead>team', 'team>pp']),
    `bot's one enumerated property, lead, found by its chain through team to the primary property, each link of the chain with its parent; the edge to the schema node is no property's; got ${show(fields)}`);
  const none = await fake.read('MATCH (sup:Superset)-[:ENUMERATES]->(p:Property {tapestryKey: $p}) RETURN count(sup) AS n', { p: k.project });
  assert(show(none) === show([{ n: 0 }]), `project has no link; got ${show(none)}`);
  const merge = `MATCH (a:Superset {tapestryKey: $from}) MATCH (b:Property {tapestryKey: $to}) MERGE (a)-[r:ENUMERATES]->(b) RETURN count(r) AS n`;
  await fake.writeTransaction(async (tx) => { await tx.run(merge, { from: k.sup, to: k.project }); await tx.run(merge, { from: k.sup, to: k.project }); });
  const made = G.readState(file).rels.filter((r) => r.type === 'ENUMERATES');
  assert(made.length === 3 && made.filter((r) => show(r.props) === '{}').length === 2, `MERGE made one link into project, twice asked, with no properties; got ${show(made)}`);
  const del = 'MATCH (a:TapestryNode {tapestryKey: $from})-[r:ENUMERATES]->(b:TapestryNode {tapestryKey: $to}) DELETE r RETURN count(r) AS n';
  const gone = await fake.writeTransaction(async (tx) => (await tx.run(del, { from: k.sup, to: k.lead })).rows);
  assert(show(gone) === show([{ n: 1 }]), `DELETE takes the link into lead out and counts it; got ${show(gone)}`);
  const left = G.readState(file).rels.filter((r) => r.type === 'ENUMERATES').map((r) => r.props.destinationPath || 'plain');
  assert(show(left.sort()) === show(['bot.code', 'plain']), `the link into project and firmware's edge to the schema node stay; got ${show(left)}`);
});

test('F32: a read may UNWIND: one row per item, joined to a class thread and the trust fragment; none for [] or null; a write after an UNWIND is still refused by a read', async () => {
  const R = require(path.join(ROOT, 'src/operations/reads.js'));
  const { file, k } = enumerationState();
  const fake = G.fakeGraph(file);
  const nobody = '00000000-0000-4000-8000-0000000000ff';
  const pairs = [{ source: k.sup, key: k.loom }, { source: k.sup, key: k.deep }, { source: k.sup, key: k.lo }, { source: k.sup, key: nobody }, { source: k.flagship, key: k.loom }];
  const rows = await fake.read(`UNWIND $pairs AS pr
    MATCH (sup:Superset {tapestryKey: pr.source})-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(e:TapestryNode {tapestryKey: pr.key})
    ${R.trust('e', ['pr'])}
    RETURN pr.key AS key, counts`, { pairs, everyone: false, own: [TA], cutoff: 0.05 });
  const got = rows.map((r) => `${r.key === k.loom ? 'loom' : r.key === k.deep ? 'deep' : r.key === k.lo ? 'lo' : r.key}:${r.counts}`).sort();
  assert(show(got) === show(['deep:true', 'lo:false', 'loom:true']),
    `loom and deep (through the flagship set) are held and count; lo is held, below the cutoff; nobody's key and a pair whose start isn't a superset give no row; got ${show(rows)}`);
  for (const [xs, want] of [[null, []], [[], []], ['a', [{ x: 'a' }]], [[1, 2], [{ x: 1 }, { x: 2 }]]]) {
    const r = await fake.read('UNWIND $xs AS x RETURN x AS x', { xs });
    assert(show(r) === show(want), `UNWIND ${show(xs)} gives ${show(want)}; got ${show(r)}`);
  }
  const after = await fake.read('MATCH (n:TapestryNode {tapestryKey: $k}) WITH n UNWIND $xs AS x RETURN n.name AS n, x AS x', { k: k.loom, xs: ['p', 'q'] });
  assert(show(after) === show([{ n: 'Loom', x: 'p' }, { n: 'Loom', x: 'q' }]), `an UNWIND after a WITH, one row per item; got ${show(after)}`);
  const err = await refusedWith(fake.read('UNWIND $rows AS row MATCH (n:TapestryNode {tapestryKey: row.key}) SET n += row.props', { rows: [] }));
  assert(err && /a read must write nothing/.test(err.message), `a statement that writes after an UNWIND is still a write, which a read refuses; got ${err && err.message}`);
});

// ── story graph-operations-first-slice #102: the engine's EXISTS { MATCH … WITH … } ──

test('F33: the Cypher engine\'s EXISTS { MATCH … WITH DISTINCT … [WHERE …] [MATCH … [WHERE …]] } keeps the WHERE and the MATCH after its WITH', async () => {
  const E = require('../helpers/cypherEngine');
  const s = G.emptyState();
  let n = 0;
  const add = (labels, props = {}) => { const x = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { tapestryKey: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, ...props } }; s.nodes.push(x); return x; };
  const link = (a, type, b) => { s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} }); };
  // A concept's superset over a set over an element; a second superset with a header that isn't a ConceptHeader, over
  // an element of its own; a loop of two sets under the first superset, which a path walks more than one way.
  const h = add(['ListHeader', 'ConceptHeader']);
  const sup = add(['ListItem', 'Superset']);
  const set = add(['ListItem', 'Set']);
  const e = add(['ListItem']);
  link(h, 'IS_THE_CONCEPT_FOR', sup); link(sup, 'IS_A_SUPERSET_OF', set); link(set, 'HAS_ELEMENT', e);
  const other = add(['ListHeader']);
  const sup2 = add(['ListItem', 'Superset']);
  const e2 = add(['ListItem']);
  link(other, 'IS_THE_CONCEPT_FOR', sup2); link(sup2, 'HAS_ELEMENT', e2);
  const ringA = add(['ListItem', 'Set']);
  const ringB = add(['ListItem', 'Set']);
  const e3 = add(['ListItem']);
  link(sup, 'IS_A_SUPERSET_OF', ringA); link(ringA, 'IS_A_SUPERSET_OF', ringB); link(ringB, 'IS_A_SUPERSET_OF', ringA); link(ringB, 'HAS_ELEMENT', e3);
  const k = (x) => x.props.tapestryKey;
  const ask = (cypher, params) => E.run(s, cypher, params, { write: false }).rows.map((r) => r.ok);
  // The MATCH after the WITH, and its WHERE: a superset with a ConceptHeader over it.
  const headed = 'MATCH (e:TapestryNode {tapestryKey: $e}) RETURN EXISTS { MATCH (e)<-[:HAS_ELEMENT]-()<-[:IS_A_SUPERSET_OF*0..]-(s:Superset) WITH DISTINCT s MATCH (s)<-[:IS_THE_CONCEPT_FOR]-(h) WHERE h:ConceptHeader } AS ok';
  assert(show(ask(headed, { e: k(e) })) === show([true]), `an element below a superset whose header is a ConceptHeader: true; got ${show(ask(headed, { e: k(e) }))}`);
  assert(show(ask(headed, { e: k(e3) })) === show([true]), 'and one below a loop under it, each superset taken once: true');
  assert(show(ask(headed, { e: k(e2) })) === show([false]), `one whose superset's header isn't a ConceptHeader: false, the MATCH's WHERE kept; got ${show(ask(headed, { e: k(e2) }))}`);
  const anyHeader = 'MATCH (e:TapestryNode {tapestryKey: $e}) RETURN EXISTS { MATCH (e)<-[:HAS_ELEMENT]-()<-[:IS_A_SUPERSET_OF*0..]-(s:Superset) WITH DISTINCT s MATCH (s)<-[:IS_A_SUPERSET_OF]-(x) } AS ok';
  assert(show(ask(anyHeader, { e: k(e) })) === show([false]), `a MATCH after the WITH that finds nothing: false, the MATCH kept; got ${show(ask(anyHeader, { e: k(e) }))}`);
  // The WHERE right after the WITH: the superset found is the one named.
  const named = 'MATCH (e:TapestryNode {tapestryKey: $e}) RETURN EXISTS { MATCH (e)<-[:HAS_ELEMENT]-()<-[:IS_A_SUPERSET_OF*0..]-(s:TapestryNode) WITH DISTINCT s WHERE s.tapestryKey = $want } AS ok';
  assert(show(ask(named, { e: k(e3), want: k(sup) })) === show([true]), 'the superset above it, named: true');
  assert(show(ask(named, { e: k(e3), want: k(sup2) })) === show([false]), `a superset not above it, named: false, the WITH's WHERE kept; got ${show(ask(named, { e: k(e3), want: k(sup2) }))}`);
});

// ── story 93: the reader's load over the fake ──

const READER = path.join(ROOT, 'src/lib/installedFirmware.js');
/**
 * Run `body` (the text of an async function's body, given R the reader, G the fake, E the Cypher engine and states) in
 * a child with TA_PUBKEY set to TA. → what it returned.
 */
function readerChild(body, states) {
  const { spawnSync } = require('child_process');
  const dir = tmp('graph-fake-reader-');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify(states));
  const script = `
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const states = JSON.parse(require('fs').readFileSync(${show(specFile)}, 'utf8'));
      const R = require(${show(READER)});
      const G = require(${show(path.join(ROOT, 'test/helpers/graphFake.js'))});
      const E = require(${show(path.join(ROOT, 'test/helpers/cypherEngine.js'))});
      ${body}
    })().then((x) => out({ ok: x }), (e) => out({ error: String((e && e.stack) || e) }));`;
  const r = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000, cwd: ROOT, env: S.childEnv(dir) });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.error) throw new Error(`the child failed: ${res.error.split('\n').slice(0, 4).join(' | ')}`);
  return res.ok;
}
/** A statement on one line, its runs of white space made one space. */
const oneLine = (q) => String(q).replace(/\s+/g, ' ').trim();
let READER_STATES = null;
/** The four states GF1 and GF2 run over, by name. */
async function readerStates() {
  if (READER_STATES) return READER_STATES;
  const H = require('../helpers/installedFirmwareGraph');
  const CG = require('../helpers/conceptGraph');
  const listed = G.emptyState();
  H.seedFirmware(listed, { list: { version: '9.9.9' } });
  READER_STATES = {
    seedGraph: S.seedGraph().state,
    seedConcepts: (await CG.seedConcepts()).state,
    empty: G.emptyState(),
    listed,
  };
  return READER_STATES;
}

test('GF1 [story 93 AC5]: over four states the fake answers the reader\'s F1 and F2 with the Cypher engine\'s rows, as sets of rows', async () => {
  const { out: a, stamps } = readerChild(`
    const canon = (rows) => rows.map((r) => JSON.stringify(Object.keys(r).sort().reduce((o, k) => { o[k] = r[k]; return o; }, {}))).sort();
    const out = {};
    const stamps = {};
    for (const [name, state] of Object.entries(states)) {
      const said = [];
      R.invalidate();
      const read = async (cypher, params) => { said.push([cypher, params]); return E.run(state, cypher, params, { write: false, atomic: false }).rows; };
      await R.ensure(read, { now: 1000 });
      const loaded = said.length;
      await R.ensure(read, { now: 1000, current: true });
      stamps[name] = said.slice(loaded).length;
      out[name] = said.map(([cypher, params]) => {
        let fake; try { fake = canon(G.exec(state, cypher, params).rows); } catch (e) { fake = 'threw: ' + e.message.slice(0, 300); }
        const engine = canon(E.run(state, cypher, params, { write: false, atomic: false }).rows);
        return { fake, engine, cypher };
      });
    }
    return { out, stamps };`, await readerStates());
  const F4 = /^MATCH \(h:NostrEvent\|TapestryNode\) WHERE h\.uuid IN \$uuids RETURN h\.uuid AS uuid LIMIT 1$/;
  for (const [name, all] of Object.entries(a)) {
    // Asking for the current list (ADR graph-operations-first-slice/0080, Amendment 1) reads the list's stamp alone; over
    // a graph the first load found empty of firmware it loads again instead.
    const pairs = all.slice(0, all.length - stamps[name]);
    if (name === 'empty') assert(stamps.empty === 4, `empty: asking for the current list loads again; got ${stamps.empty} statements`);
    else {
      assert(stamps[name] === 1, `${name}: asking for the current list runs one statement; got ${stamps[name]}`);
      const stamp = all[all.length - 1];
      assert(JSON.stringify(stamp.fake) === JSON.stringify(stamp.engine) && stamp.engine.length === (name === 'listed' ? 1 : 0),
        `${name}: the fake answers the list's stamp as the Cypher engine does; got ${show(stamp.fake)} and ${show(stamp.engine)}`);
    }
    // Story 110: F4 runs when no list names a header of the assistant's, so over every state but listed.
    const want = name === 'listed' ? 3 : 4;
    assert(pairs.length === want, `${name}: the reader's load ran ${want} statements; got ${pairs.length}`);
    if (want === 4) assert(F4.test(oneLine(pairs[3].cypher)), `${name}: the fourth statement is F4; got ${show(pairs[3].cypher)}`);
    pairs.forEach((p, i) => {
      assert(JSON.stringify(p.fake) === JSON.stringify(p.engine), `${name}: the fake answers statement ${i + 1} (F2, F1, F3, F4) as the Cypher engine does; got ${show(p.fake).slice(0, 400)} and ${show(p.engine).slice(0, 400)}`);
    });
  }
  assert(a.listed[0].engine.length === 1 && a.listed[1].engine.length === 14, `over the listed state F2, which runs first, finds the list and F1 fourteen elements; got ${a.listed[0].engine.length} and ${a.listed[1].engine.length}`);
  assert(a.seedGraph[3].engine.length === 1 && a.empty[3].engine.length === 0, `F4 finds a kernel header over seedGraph and none over empty; got ${a.seedGraph[3].engine.length} and ${a.empty[3].engine.length}`);
});

test('GF3 [story 111 AC8]: over four states of the rulebook the fake answers the reader\'s F3 with the Cypher engine\'s rows, as sets of rows', () => {
  const H = require('../helpers/installedFirmwareGraph');
  const full = G.emptyState();
  H.seedRulebook(full);
  const mixed = G.emptyState();
  H.seedRulebook(mixed, { inSet: ['set-has-a-parent'], extra: [{ name: 'their-rule', number: 40, status: 'enforced', author: 'ee'.repeat(32) }] });
  const untagged = G.emptyState();
  H.seedRulebook(untagged);
  const bare = untagged.nodes.find((n) => n.props.uuid === `39999:${TA}:rule-set-has-a-parent`);
  const tagRel = untagged.rels.find((r) => r.from === bare.eid && r.type === 'HAS_TAG');
  untagged.rels = untagged.rels.filter((r) => r !== tagRel);
  untagged.nodes = untagged.nodes.filter((n) => n.eid !== tagRel.to);
  const a = readerChild(`
    const canon = (rows) => rows.map((r) => JSON.stringify(Object.keys(r).sort().reduce((o, k) => { o[k] = r[k]; return o; }, {}))).sort();
    const said = [];
    await R.ensure(async (cypher, params) => { said.push([cypher, params]); return []; });
    if (said.length < 3) return { statements: said.length };
    const [cypher, params] = said[2];
    const out = { statements: said.length, params, fourth: said[3] ? said[3][0] : null };
    for (const [name, state] of Object.entries(states)) {
      let fake; try { fake = canon(G.exec(state, cypher, params).rows); } catch (e) { fake = 'threw: ' + e.message.slice(0, 300); }
      out[name] = { fake, engine: canon(E.run(state, cypher, params, { write: false, atomic: false }).rows) };
    }
    return out;`, { empty: G.emptyState(), full, mixed, untagged });
  // Story 110: over an empty graph F4 runs fourth, after F3.
  assert(a.statements === 4 && /WHERE h\.uuid IN \$uuids RETURN h\.uuid AS uuid LIMIT 1$/.test(oneLine(a.fourth)), `the reader's load runs F3 third and F4 fourth; got ${a.statements} statements, the fourth ${show(a.fourth)}`);
  for (const name of ['empty', 'full', 'mixed', 'untagged']) {
    assert(JSON.stringify(a[name].fake) === JSON.stringify(a[name].engine), `${name}: the fake answers F3 as the Cypher engine does; got ${show(a[name].fake).slice(0, 400)} and ${show(a[name].engine).slice(0, 400)}`);
  }
  assert(a.empty.engine.length === 0 && a.full.engine.length === 12 && a.mixed.engine.length === 13, `none, twelve, and thirteen rows; got ${[a.empty.engine.length, a.full.engine.length, a.mixed.engine.length]}`);
  const noJson = a.untagged.engine.map((r) => JSON.parse(r)).filter((r) => r.json === null);
  assert(noJson.length === 1 && noJson[0].name === 'set-has-a-parent', `the element with no json tag has json null; got ${show(noJson)}`);
});

test('GF2 [story 93 AC5; story 110]: the reader\'s ensure over readerOver(state) resolves, with the fourteen kernel types after it; over seedGraph()\'s state problems() is firmware-unlisted alone, and [] with the harness\'s list', async () => {
  const H = require('../helpers/installedFirmwareGraph');
  // seedGraph() is a graph today's install leaves, with no installed-firmware list; the harness adds its default list
  // before a run (ADR 0110 Decision 11), so this state, with that list, is what the other suites' operations read.
  const file = path.join(tmp('graph-fake-seed-list-'), 'graph.json');
  G.writeState(file, S.seedGraph().state);
  H.addDefaultList(G, file, { ta: TA });
  const states = { ...(await readerStates()), seedGraphListed: G.readState(file) };
  const a = readerChild(`
    const out = {};
    for (const [name, state] of Object.entries(states)) {
      R.invalidate();
      await R.ensure(G.readerOver(state));
      out[name] = { types: Object.keys(R.relationshipTypes()).sort(), problems: R.problems() };
    }
    return out;`, states);
  const want = H.TYPES.map((t) => t.slug).sort();
  for (const [name, x] of Object.entries(a)) {
    assert(want.every((s) => x.types.includes(s)), `${name}: relationshipTypes() has the fourteen kernel slugs; got ${show(x.types)}`);
  }
  const codes = (x) => (Array.isArray(x.problems) ? x.problems.map((p) => p.code) : x.problems);
  assert(show(codes(a.seedGraph)) === show(['firmware-unlisted']), `over seedGraph()'s state, with no list, problems() is firmware-unlisted alone; got ${show(a.seedGraph.problems)}`);
  assert(show(codes(a.seedGraphListed)) === '[]', `over seedGraph()'s state with the harness's list problems() is []; got ${show(a.seedGraphListed.problems)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
