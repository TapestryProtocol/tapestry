'use strict';
/**
 * graph describe-part: detailed role-specific read for concept parts (superset, set, primary property, property,
 * JSON Schema, concept graph, core nodes graph, property tree graph) and clean role classification for other nodes.
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0007-a-set-a-property-a-json-schema-node-and-a-graph-node.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.test-plan.md (DP1-DP2)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher'.
 *
 * EXPECTED NOW (pre-implementation): DP1 and DP2 FAIL because src/operations/catalog/graph/describe-part.js
 * does not exist yet.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-part');

const NAME = 'describe-part';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-connections/0007';

const UUID_PREFIX = '00000000-0000-4000-8000-';
const uk = (n) => `${UUID_PREFIX}${String(n).padStart(12, '0')}`;

function needDecl() {
  if (!fs.existsSync(DECL)) {
    throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
  }
}

const get = (id, params = {}, caller = 'owner') => {
  const qs = new URLSearchParams(params).toString();
  return { id, method: 'GET', url: qs ? `${ROUTE}?${qs}` : ROUTE, caller };
};

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && d.node && d.pov && 'role' in d && 'concept' in d, `${id} answers { node, pov, role, concept }; got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code,
    `${id}: want ${status}/${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (input) assert(x.body.input === input, `${id}: want input=${input}; got ${show(x.body)}`);
}

function buildSeed() {
  const st = emptyState();
  const addNode = (labels, props) => {
    const eid = st.nextEid++;
    st.nodes.push({ eid, labels: ['TapestryNode', ...labels], props });
    return eid;
  };
  const addRel = (fromEid, type, toEid, props = {}) => {
    st.rels.push({ eid: st.nextEid++, type, from: fromEid, to: toEid, props });
  };
  const addTag = (eid, tagKey, type, value, value1 = null) => {
    const tEid = addNode(['NostrEventTag'], {
      tapestryKey: tagKey,
      type,
      value,
      ...(value1 !== null ? { value1 } : {}),
    });
    addRel(eid, 'HAS_TAG', tEid);
  };

  // Concept dog + core nodes + sets + properties + JSON schema + coreNodesGraph
  const dogHeaderKey = uk(1);
  const dogHeaderEid = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    tapestryKey: dogHeaderKey,
    uuid: `39998:${TA}:dog`,
    name: 'dog',
    pubkey: TA,
    kind: 39998,
    created_at: 1730000000,
  });
  addTag(dogHeaderEid, uk(1001), 'names', 'dog', 'dogs');

  const dogSupKey = uk(2);
  const dogSupEid = addNode(['NostrEvent', 'ListItem', 'Superset'], {
    tapestryKey: dogSupKey,
    uuid: `39999:${TA}:dog-sup`,
    name: 'superset for dogs',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogHeaderEid, 'IS_THE_CONCEPT_FOR', dogSupEid);

  const dogSubKey = uk(3);
  const dogSubEid = addNode(['NostrEvent', 'ListItem', 'Set'], {
    tapestryKey: dogSubKey,
    uuid: `39999:${TA}:golden-set`,
    name: 'golden retrievers',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogSupEid, 'IS_A_SUPERSET_OF', dogSubEid);

  const roverKey = uk(4);
  const roverEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: roverKey,
    uuid: `39999:${TA}:rover`,
    name: 'Rover',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogSupEid, 'HAS_ELEMENT', roverEid);
  addRel(dogSubEid, 'HAS_ELEMENT', roverEid); // direct in both superset and child set -> indirectCount for superset is 1 (Biscuit only)

  const biscuitKey = uk(5);
  const biscuitEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: biscuitKey,
    uuid: `39999:${TA}:biscuit`,
    name: 'Biscuit',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogSubEid, 'HAS_ELEMENT', biscuitEid);

  // Concept breed (ENUMERATES source)
  const breedHeaderKey = uk(10);
  const breedHeaderEid = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    tapestryKey: breedHeaderKey,
    uuid: `39998:${TA}:dog-breed`,
    name: 'dog breed',
    pubkey: TA,
    kind: 39998,
    created_at: 1730000000,
  });
  const breedSupKey = uk(11);
  const breedSupEid = addNode(['NostrEvent', 'ListItem', 'Superset'], {
    tapestryKey: breedSupKey,
    uuid: `39999:${TA}:breed-sup`,
    name: 'superset for dog breeds',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(breedHeaderEid, 'IS_THE_CONCEPT_FOR', breedSupEid);
  const retrieverKey = uk(12);
  const retrieverEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: retrieverKey,
    uuid: `39999:${TA}:retriever`,
    name: 'Golden Retriever',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(breedSupEid, 'HAS_ELEMENT', retrieverEid);

  // JSON Schema for dog
  const dogSchemaKey = uk(20);
  const dogSchemaEid = addNode(['NostrEvent', 'ListItem', 'JSONSchema'], {
    tapestryKey: dogSchemaKey,
    uuid: `39999:${TA}:dog-schema`,
    name: 'JSON schema for dogs',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogSchemaEid, 'IS_THE_JSON_SCHEMA_FOR', dogHeaderEid);
  addTag(dogSchemaEid, uk(1002), 'json', JSON.stringify({
    type: 'object',
    required: ['dog'],
    properties: {
      dog: {
        type: 'object',
        required: ['slug', 'name'],
        properties: {
          slug: { type: 'string' },
          name: { type: 'string' },
          breed: { type: 'string', enum: ['Beagle', 'Poodle'] },
        },
      },
    },
  }));
  addRel(breedSupEid, 'ENUMERATES', dogSchemaEid);

  // Primary property + child property
  const dogPrimaryKey = uk(30);
  const dogPrimaryEid = addNode(['NostrEvent', 'ListItem', 'Property'], {
    tapestryKey: dogPrimaryKey,
    uuid: `39999:${TA}:dog-primary`,
    name: 'dog',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogPrimaryEid, 'IS_THE_PRIMARY_PROPERTY_FOR', dogHeaderEid);
  addRel(dogPrimaryEid, 'IS_A_PROPERTY_OF', dogSchemaEid);
  addTag(dogPrimaryEid, uk(1003), 'json', JSON.stringify({
    property: {
      schema: { type: 'object', required: ['slug', 'name'], title: 'Dog section', description: 'Fields of a dog.' },
    },
  }));

  const dogBreedPropKey = uk(31);
  const dogBreedPropEid = addNode(['NostrEvent', 'ListItem', 'Property'], {
    tapestryKey: dogBreedPropKey,
    uuid: `39999:${TA}:dog-breed-prop`,
    name: 'breed',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(dogBreedPropEid, 'IS_A_PROPERTY_OF', dogPrimaryEid);
  addTag(dogBreedPropEid, uk(1004), 'json', JSON.stringify({
    property: {
      schema: { type: 'string', title: 'Breed', description: 'The breed of this dog.' },
    },
  }));
  addRel(breedSupEid, 'ENUMERATES', dogBreedPropEid);

  // Core nodes graph for dog
  const coreGraphKey = uk(40);
  const coreGraphEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: coreGraphKey,
    uuid: `39999:${TA}:dog-core-graph`,
    name: 'core nodes graph for dogs',
    pubkey: TA,
    kind: 39999,
    created_at: 1730000000,
  });
  addRel(coreGraphEid, 'IS_THE_CORE_GRAPH_FOR', dogHeaderEid);
  addTag(coreGraphEid, uk(1005), 'json', JSON.stringify({
    graph: {
      nodes: [{ uuid: '1' }, { uuid: '2' }, { uuid: '3' }],
      relationships: [{ type: 'IS_THE_CONCEPT_FOR' }, { type: 'IS_THE_JSON_SCHEMA_FOR' }],
    },
  }));

  return {
    state: st,
    keys: {
      dogHeader: dogHeaderKey,
      dogSup: dogSupKey,
      dogSub: dogSubKey,
      dogPrimary: dogPrimaryKey,
      dogBreedProp: dogBreedPropKey,
      dogSchema: dogSchemaKey,
      coreGraph: coreGraphKey,
      breedHeader: breedHeaderKey,
      rover: roverKey,
      missing: uk(999),
    },
  };
}

test('DP1: declaration shape (read, owner-and-admins, inputs, refusals), catalog and skill docs', () => {
  needDecl();
  const op = require(DECL);
  assert(op.group === 'graph' && op.name === NAME && op.kind === 'read' && op.access === 'owner-and-admins',
    `declaration shape mismatch: ${show({ group: op.group, name: op.name, kind: op.kind, access: op.access })}`);
  assert(op.inputs && op.inputs.node && op.inputs.pov, 'inputs must declare node and pov');
  const doc = fs.readFileSync(CATALOG, 'utf8');
  assert(doc.includes('GET /api/tapestry/graph/describe-part'), 'catalog missing GET /api/tapestry/graph/describe-part');
  const prob = OC.countedProblems(doc, 'Graph reads', ['describe-part']);
  assert(prob.length === 0, `catalog countedProblems: ${show(prob)}`);
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes('describe-part'), 'SKILL.md missing describe-part');
});

test('DP2: describe-part answers superset, set, primaryProperty, property, jsonSchema, coreNodesGraph, element, and refusals', () => {
  needDecl();
  const { state, keys } = buildSeed();
  const dir = tmp('describe-part-');
  const file = path.join(dir, 'graph.json');
  writeState(file, state);

  const r = S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('superset', { node: keys.dogSup, pov: 'everyone' }),
        get('set', { node: keys.dogSub, pov: 'everyone' }),
        get('primary', { node: keys.dogPrimary, pov: 'everyone' }),
        get('prop', { node: keys.dogBreedProp, pov: 'everyone' }),
        get('schema', { node: keys.dogSchema, pov: 'everyone' }),
        get('graph', { node: keys.coreGraph, pov: 'everyone' }),
        get('header', { node: keys.dogHeader, pov: 'everyone' }),
        get('missing', { node: keys.missing, pov: 'everyone' }),
        get('bad-key', { node: 'not-a-uuid', pov: 'everyone' }),
        get('bad-pov', { node: keys.dogSup, pov: 'ee'.repeat(32) }),
      ],
    }],
  }, { dir });

  const a = S.answered(r);

  const sup = ok(a, 'superset');
  assert(sup.role === 'superset' && sup.concept && sup.concept.tapestryKey === keys.dogHeader
    && sup.set && sup.set.parents.length === 0
    && sup.set.children.length === 1 && sup.set.children[0].tapestryKey === keys.dogSub
    && sup.set.indirectCount === 1,
  `superset mismatch: ${show(sup)}`);

  const sub = ok(a, 'set');
  assert(sub.role === 'set' && sub.set
    && sub.set.parents.length === 1 && sub.set.parents[0].tapestryKey === keys.dogSup
    && sub.set.children.length === 0 && sub.set.indirectCount === 0,
  `set mismatch: ${show(sub)}`);

  const pri = ok(a, 'primary');
  assert(pri.role === 'primaryProperty' && pri.property
    && pri.property.fieldName === 'dog' && pri.property.type === 'object'
    && pri.property.required === true && pri.property.title === 'Dog section'
    && pri.property.parents.length === 1 && pri.property.parents[0].tapestryKey === keys.dogSchema
    && pri.property.enumerates.length === 0,
  `primaryProperty mismatch: ${show(pri)}`);

  const prp = ok(a, 'prop');
  assert(prp.role === 'property' && prp.property
    && prp.property.fieldName === 'breed' && prp.property.type === 'string'
    && prp.property.required === false && prp.property.description === 'The breed of this dog.'
    && prp.property.parents.length === 1 && prp.property.parents[0].tapestryKey === keys.dogPrimary
    && prp.property.enumerates.length === 1
    && prp.property.enumerates[0].concept && prp.property.enumerates[0].concept.tapestryKey === keys.breedHeader
    && prp.property.enumerates[0].totalElements === 1
    && prp.property.enumerates[0].elements[0].name === 'Golden Retriever',
  `property mismatch: ${show(prp)}`);

  const sch = ok(a, 'schema');
  assert(sch.role === 'jsonSchema' && sch.schema
    && sch.schema.conceptKey === 'dog' && sch.schema.elementsCount === 2
    && sch.schema.summary && show(sch.schema.summary.required) === show(['slug', 'name']) && show(sch.schema.summary.optional) === show(['breed'])
    && sch.schema.fields.length === 3
    && sch.schema.fields[2].name === 'breed' && sch.schema.fields[2].property && sch.schema.fields[2].property.tapestryKey === keys.dogBreedProp
    && sch.schema.fields[0].property === null
    && sch.schema.enumerations.length === 1
    && show(sch.schema.enumerations[0].fixedValues) === show(['Beagle', 'Poodle'])
    && sch.schema.enumerations[0].elementsCount === 1,
  `schema mismatch: ${show(sch)}`);

  const gr = ok(a, 'graph');
  assert(gr.role === 'coreNodesGraph' && gr.graph && gr.graph.nodes === 3 && gr.graph.relationships === 2,
    `graph mismatch: ${show(gr)}`);

  const hdr = ok(a, 'header');
  assert(hdr.role === 'conceptHeader' && hdr.concept && hdr.concept.tapestryKey === keys.dogHeader,
    `header mismatch: ${show(hdr)}`);

  refused(a, 'missing', 404, 'unknown-node', 'node');
  refused(a, 'bad-key', 400, 'invalid-input', 'node');
  refused(a, 'bad-pov', 400, 'unknown-pov', 'pov');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
