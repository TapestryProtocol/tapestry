'use strict';
/**
 * graph describe-properties: one node as the graph stores it, for Advanced's tab "Neo4j properties": its five facts,
 * its labels as stored, its author on record, its tag nodes, every raw property and Neo4j's element id.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0004-advanced-neo4j-properties.md (Decisions 2, 6 and 9)
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.test-plan.md (DP1-DP7)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher'. The harness's instance has the
 * owner OWNER and the assistant TA (test/helpers/graphOpsSuite.js).
 *
 * EXPECTED NOW (pre-implementation): DP1 to DP7 FAIL because src/operations/catalog/graph/describe-properties.js does
 * not exist yet.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-properties');

const NAME = 'describe-properties';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const STACK = path.join(ROOT, 'docs/STACK.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-nodes/0004';

const uk = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ELEMENT_ID = /^\d+:[0-9a-f-]+:\d+$/;
const SCHEMA_NAME = 'JSON schema for the concept of written content';
const OTHER = '82b75e47'.repeat(8);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 2)`);
}

const get = (id, params = {}, caller = 'owner') => {
  const qs = new URLSearchParams(params).toString();
  return { id, method: 'GET', url: qs ? `${ROUTE}?${qs}` : ROUTE, caller };
};

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 2); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && d.node && Array.isArray(d.labels) && d.author && d.tags && Array.isArray(d.properties) && 'neo4jId' in d,
    `${id} answers { node, labels, author, tags, properties, neo4jId } (${ADR} Decision 2); got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: want ${status}/${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (input) assert(x.body.input === input, `${id}: want input=${input}; got ${show(x.body)}`);
}

const BIG_JSON = JSON.stringify({ word: { name: SCHEMA_NAME, notes: 'n'.repeat(5000) } });
const LONG_DESC = 'D'.repeat(100);
const TAG_VALUE_WHOLE = 'w'.repeat(5000);

function buildSeed() {
  const st = emptyState();
  // Labels are stored in the order given here, so "as stored" is checked against a list that is not sorted.
  const addNode = (labels, props) => { const eid = st.nextEid++; st.nodes.push({ eid, labels, props }); return eid; };
  const addRel = (from, type, to, props = {}) => { st.rels.push({ eid: st.nextEid++, type, from, to, props }); };

  const schemaKey = uk(1);
  const schema = addNode(['ListItem', 'JSONSchema', 'TapestryNode'], {
    tapestryValue: SCHEMA_NAME,
    name: 'json schema of written content',
    uuid: `39999:${TA}:written-content-schema`,
    tapestryKey: schemaKey,
    pubkey: TA,
    kind: 39999,
    created_at: 1795110103,
    tapestryJsonUpdatedAt: 1797101930.5,
    flag: true,
    aList: ['b', 'a'],
  });
  // Seven tag nodes, as R3-AdvancedTagNode's check figure: name, d, z, description, o, z, json, added in that order.
  const tags = [
    [uk(11), 'name', SCHEMA_NAME],
    [uk(12), 'd', 'written-content-schema'],
    [uk(16), 'z', `39998:${TA}:json-schema`],
    [uk(13), 'description', LONG_DESC],
    [uk(14), 'o', undefined],
    [uk(15), 'z', `39998:${TA}:written-content`],
    [uk(17), 'json', BIG_JSON],
  ];
  for (const [key, type, value] of tags) {
    const props = { tapestryKey: key, type, uuid: `tag:${key}` };
    if (value !== undefined) props.value = value;
    addRel(schema, 'HAS_TAG', addNode(['NostrEventTag', 'TapestryNode'], props));
  }
  // Another node's tag, which must not be listed for the schema.
  const strayKey = uk(2);
  const stray = addNode(['TapestryNode', 'NostrEvent', 'ListItem'], { tapestryKey: strayKey, name: 'stray', pubkey: OTHER.toUpperCase(), kind: 39999 });
  addRel(stray, 'HAS_TAG', addNode(['TapestryNode', 'NostrEventTag'], { tapestryKey: uk(21), type: 'd', value: 'stray' }));

  const ownerKey = uk(3);
  addNode(['TapestryNode', 'NostrEvent', 'ListHeader', 'ConceptHeader'], { tapestryKey: ownerKey, name: 'owner made', pubkey: OWNER, kind: 39998 });
  const upperKey = uk(4);
  addNode(['TapestryNode', 'NostrEvent', 'ListItem'], { tapestryKey: upperKey, name: 'assistant, in capitals', pubkey: TA.toUpperCase(), kind: 39999 });
  const bareKey = uk(5);
  addNode(['TapestryNode'], { tapestryKey: bareKey, name: 'no author, no tags', pubkey: '' });

  const tagKey = uk(31);
  const tagOwner = addNode(['TapestryNode', 'NostrEvent', 'ListItem'], { tapestryKey: uk(30), name: 'The RHF probability interpretation', pubkey: TA, kind: 39999 });
  addRel(tagOwner, 'HAS_TAG', addNode(['NostrEventTag', 'TapestryNode'], { tapestryKey: tagKey, type: 'name', uuid: `tag:${tagKey}`, value: TAG_VALUE_WHOLE }));

  const personKey = uk(40);
  addNode(['TapestryNode', 'NostrUser'], { tapestryKey: personKey, pubkey: TA });
  const changeKey = uk(50);
  addNode(['TapestryNode', 'GraphChange'], { tapestryKey: changeKey, at: '2026-12-08T20:14:00.000Z', byRole: 'owner', byPubkey: OWNER, operation: 'graph update-node', keys: [schemaKey] });

  return {
    state: st,
    keys: { schema: schemaKey, stray: strayKey, owner: ownerKey, upper: upperKey, bare: bareKey, tag: tagKey, person: personKey, change: changeKey, missing: uk(999) },
  };
}

let shared = null;
function answers() {
  if (shared) return shared;
  needDecl();
  const { state, keys } = buildSeed();
  const dir = tmp('describe-properties-');
  const file = path.join(dir, 'graph.json');
  writeState(file, state);
  const before = fs.readFileSync(file, 'utf8');
  const r = S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('schema', { node: keys.schema }),
        get('schema-admin', { node: keys.schema }, 'admin'),
        get('schema-stranger', { node: keys.schema }, 'stranger'),
        get('stray', { node: keys.stray }),
        get('owner', { node: keys.owner }),
        get('upper', { node: keys.upper }),
        get('bare', { node: keys.bare }),
        get('tag', { node: keys.tag }),
        get('person', { node: keys.person }),
        get('change', { node: keys.change }),
        get('missing', { node: keys.missing }),
        get('bad-key', { node: 'not-a-uuid' }),
        get('no-key', {}),
      ],
    }],
  }, { dir });
  shared = { a: S.answered(r), keys, file, before };
  return shared;
}

test('DP1: the declaration is a read for the owner and the admins that takes node alone; the catalog lists it among 33 graph reads and 97 operations; STACK.md counts it; SKILL.md names it', () => {
  needDecl();
  const op = require(DECL);
  assert(op.group === 'graph' && op.name === NAME && op.kind === 'read' && op.access === 'owner-and-admins',
    `declaration shape (${ADR} Decision 2); got ${show({ group: op.group, name: op.name, kind: op.kind, access: op.access })}`);
  assert(op.inputs && op.inputs.node && show(Object.keys(op.inputs)) === show(['node']),
    `inputs are { node } alone: it answers the one node its caller names, so it takes no pov (${ADR} Decision 2); got ${show(op.inputs && Object.keys(op.inputs))}`);
  const doc = fs.readFileSync(CATALOG, 'utf8');
  const prob = OC.countedProblems(doc, 'Graph reads', [NAME]);
  assert(prob.length === 0, `docs/GRAPH_OPERATIONS_CATALOG.md (${ADR} Decision 9): ${show(prob)}`);
  assert(/At a glance \(97 operations\)/.test(doc) && /Graph reads \(33\)/.test(doc),
    `the catalog reads "At a glance (97 operations)" and "Graph reads (33)" (${ADR} Decision 9); recount by hand after a merge that brings another operation`);
  const stack = fs.readFileSync(STACK, 'utf8');
  assert(/70 operations are built: graph 52,/.test(stack) && /plans 89\./.test(stack),
    `docs/STACK.md reads "70 operations are built: graph 52, … plans 89." (${ADR} Decision 9)`);
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes('`graph describe-properties`'), `clients/cli/skill/SKILL.md names \`graph describe-properties\` (${ADR} Decision 9)`);
});

test('DP2: a node by the assistant answers its five facts, its labels as stored, its author as the assistant, and every raw property, sorted by name, with its value whole and its Neo4j type', () => {
  const { a, keys } = answers();
  const d = ok(a, 'schema');
  assert(d.node.tapestryKey === keys.schema && d.node.name === SCHEMA_NAME && d.node.author === TA && d.node.own === true,
    `the five facts, as every read answers a node (catalog, read conventions); got ${show(d.node)}`);
  assert(show(d.labels) === show(['ListItem', 'JSONSchema', 'TapestryNode']), `labels as labels(n) gives them, unsorted; got ${show(d.labels)}`);
  assert(show(d.author) === show({ as: 'assistant', pubkey: TA }), `author { as: 'assistant', pubkey } (${ADR} Decision 2); got ${show(d.author)}`);
  const want = [
    ['aList', ['b', 'a'], 'LIST<STRING NOT NULL> NOT NULL'],
    ['created_at', 1795110103, 'INTEGER NOT NULL'],
    ['flag', true, 'BOOLEAN NOT NULL'],
    ['kind', 39999, 'INTEGER NOT NULL'],
    ['name', 'json schema of written content', 'STRING NOT NULL'],
    ['pubkey', TA, 'STRING NOT NULL'],
    ['tapestryJsonUpdatedAt', 1797101930.5, 'FLOAT NOT NULL'],
    ['tapestryKey', keys.schema, 'STRING NOT NULL'],
    ['tapestryValue', SCHEMA_NAME, 'STRING NOT NULL'],
    ['uuid', `39999:${TA}:written-content-schema`, 'STRING NOT NULL'],
  ].map(([name, value, type]) => ({ name, value, type }));
  assert(show(d.properties) === show(want), `every property { name, value, type }, sorted by name in code-unit order, values whole (${ADR} Decision 2); got ${show(d.properties)}`);
});

test('DP3: the Neo4j id is Neo4j\'s element id, whole, as elementId(n) gives it', () => {
  const { a } = answers();
  const d = ok(a, 'schema');
  assert(typeof d.neo4jId === 'string' && ELEMENT_ID.test(d.neo4jId), `neo4jId is elementId(n), such as "4:48890623-…:5174" (${ADR} Decision 6, the owner's choice); got ${show(d.neo4jId)}`);
  const t = ok(a, 'tag');
  assert(typeof t.neo4jId === 'string' && ELEMENT_ID.test(t.neo4jId) && t.neo4jId !== d.neo4jId, `each node its own element id; got ${show([d.neo4jId, t.neo4jId])}`);
});

test('DP4: the tag nodes: every one, ordered by type and then tapestryKey, each with its key, type, first 80 characters, whole length and worked-out name; another node\'s tag is left out', () => {
  const { a, keys } = answers();
  const d = ok(a, 'schema');
  const of = `tag node of ${SCHEMA_NAME}`;
  const want = [
    { tapestryKey: uk(12), type: 'd', preview: 'written-content-schema', length: 22, workedOutName: `d ${of}` },
    { tapestryKey: uk(13), type: 'description', preview: 'D'.repeat(80), length: 100, workedOutName: `description ${of}` },
    { tapestryKey: uk(17), type: 'json', preview: BIG_JSON.slice(0, 80), length: BIG_JSON.length, workedOutName: `json ${of}` },
    { tapestryKey: uk(11), type: 'name', preview: SCHEMA_NAME, length: SCHEMA_NAME.length, workedOutName: `name ${of}` },
    { tapestryKey: uk(14), type: 'o', preview: null, length: null, workedOutName: `o ${of}` },
    { tapestryKey: uk(15), type: 'z', preview: `39998:${TA}:written-content`, length: `39998:${TA}:written-content`.length, workedOutName: `z ${of}` },
    { tapestryKey: uk(16), type: 'z', preview: `39998:${TA}:json-schema`, length: `39998:${TA}:json-schema`.length, workedOutName: `z ${of}` },
  ];
  assert(d.tags.total === 7, `tags.total is 7; got ${show(d.tags.total)}`);
  assert(show(d.tags.items) === show(want), `tags.items (${ADR} Decision 2: "Order: by type, then by the tag's tapestryKey"; preview the first 80 characters, length the whole, null for no value; W7 with this node's name); got ${show(d.tags.items)}`);
  assert(!show(d).includes('n'.repeat(200)), `a tag's whole value never crosses the wire for its owner: 80 characters at most (${ADR} Decision 2)`);
  const s = ok(a, 'stray');
  assert(s.tags.total === 1 && s.tags.items.length === 1 && s.tags.items[0].tapestryKey === uk(21), `the stray node lists its own tag alone; got ${show(s.tags)}`);
  const b = ok(a, 'bare');
  assert(show(b.tags) === show({ total: 0, items: [] }), `a node with no tag nodes answers { total: 0, items: [] }; got ${show(b.tags)}`);
  assert(keys.schema !== keys.stray, 'test bug');
});

test('DP5: the author on record: the owner\'s key answers owner, the assistant\'s in capitals answers assistant, any other key another, an empty pubkey none; a person node, a tag node and a change entry answer none with no key', () => {
  const { a } = answers();
  const cases = [
    ['owner', { as: 'owner', pubkey: OWNER }],
    ['upper', { as: 'assistant', pubkey: TA.toUpperCase() }],
    ['stray', { as: 'another', pubkey: OTHER.toUpperCase() }],
    ['bare', { as: 'none', pubkey: null }],
    ['person', { as: 'none', pubkey: null }],
    ['tag', { as: 'none', pubkey: null }],
    ['change', { as: 'none', pubkey: null }],
  ];
  const wrong = cases.map(([id, want]) => [id, want, ok(a, id).author]).filter(([, want, got]) => show(got) !== show(want))
    .map(([id, want, got]) => `${id}: want ${show(want)}, got ${show(got)}`);
  assert(wrong.length === 0, `author (${ADR} Decision 2: compared in lower case against the assistant's and the owner's keys read at runtime; a person node's key is the person it stands for, not an author: the owner's answer, Q3): ${wrong.join('; ')}`);
});

test('DP6: a tag node answers its own value whole, a person node its two properties, and a change entry its properties: GraphChange is included', () => {
  const { a, keys } = answers();
  const t = ok(a, 'tag');
  const val = t.properties.find((p) => p.name === 'value');
  assert(show(t.properties.map((p) => p.name)) === show(['tapestryKey', 'type', 'uuid', 'value']) && val && val.value === TAG_VALUE_WHOLE,
    `the tag node's four properties, its value whole (${ADR} Consequences: "A tag node's own Advanced sends its value whole"); got ${show(t.properties.map((p) => [p.name, typeof p.value === 'string' ? p.value.length : p.value]))}`);
  assert(show(t.tags) === show({ total: 0, items: [] }), `a tag node has no tag nodes of its own here; got ${show(t.tags)}`);
  const p = ok(a, 'person');
  assert(show(p.properties.map((x) => x.name)) === show(['pubkey', 'tapestryKey']) && p.node.tapestryKey === keys.person,
    `a person node's raw properties are shown as stored, its key among them; got ${show(p.properties)}`);
  const c = ok(a, 'change');
  assert(c.node.tapestryKey === keys.change && show(c.properties.map((x) => x.name)) === show(['at', 'byPubkey', 'byRole', 'keys', 'operation', 'tapestryKey']),
    `a change entry is read like any node, byPubkey whole among its raw properties (story, settled readings); got ${show(c.properties.map((x) => x.name))}`);
});

test('DP7: the refusals: 404 unknown-node for a key the graph lacks, 400 invalid-input for a bad or missing key, 403 for a stranger; an admin is answered; the read writes nothing', () => {
  const { a, file, before } = answers();
  refused(a, 'missing', 404, 'unknown-node', 'node');
  refused(a, 'bad-key', 400, 'invalid-input', 'node');
  refused(a, 'no-key', 400, 'invalid-input', 'node');
  const st = a.req('schema-stranger');
  assert(st.status === 403, `a stranger is refused 403 (access owner-and-admins); got ${st.status} ${show(st.body).slice(0, 300)}`);
  ok(a, 'schema-admin');
  const was = JSON.parse(before);
  const now = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert(show(now.nodes) === show(was.nodes) && show(now.rels) === show(was.rels), `the graph's nodes and relationships are unchanged after every request (${ADR} Decision 2: "Changes nothing")`);
  const begun = (now.log || []).filter((e) => e.call === 'begin');
  assert(begun.length === 0, `no request opened a write transaction (${ADR} Decision 2: "It opens no write transaction"); the log holds ${begun.length}`);
  assert((now.log || []).some((e) => e.call === 'read'), 'test bug: the fake recorded no read, so the requests never reached the graph');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
