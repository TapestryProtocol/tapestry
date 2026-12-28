'use strict';
/**
 * graph describe-tapestry: tapestry details, directly listed member concepts, held nodes with `inBy` provenance
 * (`tapestry-list`, `concept-graph`, `class-thread`), missing listed entries, stored labels, and scoped concept
 * picture with `X187` `inTapestry` flags. Found and run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0005-a-tapestry-as-the-graph-in-view-and-its-page.md
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-tapestry');

const NAME = 'describe-tapestry';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-search-tapestries/0005';

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

const get = (id, query = '', caller = 'owner') => ({ id, method: 'GET', url: query ? `${ROUTE}?${query}` : ROUTE, caller });

function seedTapestryGraph() {
  const s = emptyState();
  const keys = {};
  const add = (tagName, labels, props) => {
    const tapestryKey = crypto.randomUUID();
    const n = { eid: s.nextEid++, labels, props: { tapestryKey, ...props } };
    s.nodes.push(n);
    if (tagName) keys[tagName] = tapestryKey;
    return n;
  };
  const link = (from, type, to) => {
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };
  const tag = (node, type, value) => {
    link(node, 'HAS_TAG', add(null, ['NostrEventTag', 'TapestryNode'], { type, value }));
  };

  // Word root
  const wordH = add('wordH', ['ListHeader', 'ConceptHeader', 'TapestryNode'], {
    name: 'word', uuid: `39998:${TA}:word`, pubkey: TA,
  });
  const wordS = add('wordS', ['Superset', 'TapestryNode'], {
    name: 'words', uuid: `39999:${TA}:word-superset`, pubkey: TA,
  });
  link(wordH, 'IS_THE_CONCEPT_FOR', wordS);

  // Member concept A: physics manuscript
  const msUuid = `39998:${OWNER}:physics-manuscript`;
  const msH = add('msH', ['ConceptHeader', 'ListHeader', 'TapestryNode'], { name: 'physics manuscript', uuid: msUuid, pubkey: OWNER });
  tag(msH, 'description', 'Manuscripts of physics.');
  const msS = add('msS', ['Superset', 'ListItem', 'TapestryNode'], { name: 'superset of physics manuscripts', uuid: `39999:${OWNER}:ms-sup`, pubkey: OWNER });
  const msSchema = add('msSchema', ['JSONSchema', 'ListItem', 'TapestryNode'], { name: 'JSON schema of physics manuscripts', uuid: `39999:${OWNER}:ms-schema`, pubkey: OWNER });
  const msPrimary = add('msPrimary', ['Property', 'ListItem', 'TapestryNode'], { name: 'title', uuid: `39999:${OWNER}:ms-prop-primary`, pubkey: OWNER });
  const msAuthorProp = add('msAuthorProp', ['Property', 'ListItem', 'TapestryNode'], { name: 'entryRef', uuid: `39999:${OWNER}:ms-prop-entry`, pubkey: OWNER });
  const msConceptGraph = add('msConceptGraph', ['ListItem', 'TapestryNode'], { name: 'concept graph for physics manuscript', uuid: `39999:${OWNER}:ms-cg`, pubkey: OWNER });
  const msSet = add('msSet', ['Set', 'ListItem', 'TapestryNode'], { name: 'drafts', uuid: `39999:${OWNER}:ms-drafts`, pubkey: OWNER });
  const msElem = add('msElem', ['ListItem', 'TapestryNode'], { name: 'Quantum Draft 1', uuid: `39999:${OWNER}:q-draft-1`, pubkey: OWNER });
  link(msH, 'IS_THE_CONCEPT_FOR', msS);
  link(msSchema, 'IS_THE_JSON_SCHEMA_FOR', msH);
  link(msPrimary, 'IS_THE_PRIMARY_PROPERTY_FOR', msH);
  link(msAuthorProp, 'IS_A_PROPERTY_OF', msPrimary);
  link(msConceptGraph, 'IS_THE_CONCEPT_GRAPH_FOR', msH);
  link(msS, 'IS_A_SUPERSET_OF', msSet);
  link(msSet, 'HAS_ELEMENT', msElem);
  link(wordS, 'HAS_ELEMENT', msH);

  // Member concept B: physics glossary entry (enumerated property join + IS_A_SUPERSET_OF link + listed relationship in tapestry JSON)
  const glUuid = `39998:${OWNER}:physics-glossary-entry`;
  const glH = add('glH', ['ConceptHeader', 'ListHeader', 'TapestryNode'], { name: 'physics glossary entry', uuid: glUuid, pubkey: OWNER });
  const glS = add('glS', ['Superset', 'ListItem', 'TapestryNode'], { name: 'superset of physics glossary entries', uuid: `39999:${OWNER}:gl-sup`, pubkey: OWNER });
  const glElem = add('glElem', ['ListItem', 'TapestryNode'], { name: 'Backscattering', uuid: `39999:${OWNER}:gl-elem-1`, pubkey: OWNER });
  link(glH, 'IS_THE_CONCEPT_FOR', glS);
  link(glS, 'HAS_ELEMENT', glElem);
  link(glS, 'ENUMERATES', msAuthorProp);
  link(wordS, 'HAS_ELEMENT', glH);

  // Extra element-only ConceptHeader inside msS: held by class-thread, NOT in tapestry's own list -> must NOT appear in concepts[]
  const subH = add('subH', ['ConceptHeader', 'TapestryNode'], { name: 'sub-concept element', uuid: `39998:${OWNER}:sub-concept`, pubkey: OWNER });
  link(msS, 'HAS_ELEMENT', subH);

  // Outside concept & element: never appears in tapestry
  const dogH = add('dogH', ['ConceptHeader', 'TapestryNode'], { name: 'dog', uuid: `39998:${OWNER}:dog`, pubkey: OWNER });
  const dogS = add('dogS', ['Superset', 'TapestryNode'], { name: 'dogs', uuid: `39999:${OWNER}:dog-sup`, pubkey: OWNER });
  const rover = add('rover', ['ListItem', 'TapestryNode'], { name: 'Rover', uuid: `39999:${OWNER}:rover`, pubkey: OWNER });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogS);
  link(dogS, 'HAS_ELEMENT', rover);
  link(dogS, 'IS_A_SUPERSET_OF', glS);

  // A direct node in the tapestry list that is also reachable by class-thread -> must get inBy: 'tapestry-list' (precedence)
  const directElUuid = `39999:${OWNER}:ms-direct`;
  const directEl = add('directEl', ['ListItem', 'TapestryNode'], { name: 'Pinned Direct Element', uuid: directElUuid, pubkey: OWNER });
  link(msS, 'HAS_ELEMENT', directEl);

  // Tapestry node itself + Empty tapestry
  const missingUuid = `39998:${OWNER}:missing-concept`;
  const tap = add('tap', ['ListItem', 'TapestryNode'], { name: 'physics', uuid: `39999:${OWNER}:physics-tapestry`, pubkey: OWNER });
  tag(tap, 'description', 'Physics research program tapestry.');
  tag(tap, 'json', JSON.stringify({
    graph: {
      nodes: [
        { uuid: msUuid, slug: 'physics-manuscript' },
        { uuid: glUuid, slug: 'physics-glossary-entry' },
        { uuid: directElUuid, slug: 'pinned-direct' },
        { uuid: missingUuid, slug: 'relatedmanuscripts-4e280cae' },
      ],
      relationships: [
        {
          relationshipType: { slug: 'PROPERTY_ENUMERATION' },
          nodeFrom: { uuid: `39999:${OWNER}:gl-sup` },
          nodeTo: { uuid: `39999:${OWNER}:ms-prop-entry` },
        },
      ],
    },
  }));

  const emptyTap = add('emptyTap', ['ListItem', 'TapestryNode'], { name: 'empty tapestry', uuid: `39999:${OWNER}:empty-tapestry`, pubkey: OWNER });
  tag(emptyTap, 'json', JSON.stringify({ graph: { nodes: [] } }));

  return { state: s, keys };
}

let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedTapestryGraph();
  const file = path.join(tmp(`${NAME}-main-`), 'graph.json');
  writeState(file, seed.state);
  const before = S.readState(file);
  const { tap, emptyTap } = seed.keys;
  const r = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('main', `tapestry=${tap}&pov=everyone`),
        get('empty', `tapestry=${emptyTap}&pov=everyone`),
        get('admin', `tapestry=${tap}&pov=everyone`, 'admin'),
        get('visitor', `tapestry=${tap}&pov=everyone`, 'visitor'),
        get('stranger', `tapestry=${tap}&pov=everyone`, 'stranger'),
        get('missing-tap', `tapestry=${crypto.randomUUID()}&pov=everyone`),
        get('bad-pov', `tapestry=${tap}&pov=${ADMIN}`),
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
      ],
    }],
  }, { dir: tmp(`${NAME}-run-`) });
  MAIN = { a: S.answered(r), seed, before, after: S.readState(file) };
  return MAIN;
}

test('DT1: admin/owner access, auth refusals, missing tapestry 404, and schema validation', () => {
  const { a, before, after } = main();
  assert(a.req('main').status === 200, `owner read ok; got ${a.req('main').status} ${show(a.req('main').body)}`);
  assert(a.req('admin').status === 200, 'admin read ok');
  assert(a.req('visitor').status === 401, 'visitor 401');
  assert(a.req('stranger').status === 403, 'stranger 403');
  assert(a.req('missing-tap').status === 404 && a.req('missing-tap').body.code === 'unknown-node', '404 unknown-node');
  assert(a.req('bad-pov').status === 400 && a.req('bad-pov').body.code === 'unknown-pov', '400 unknown-pov');
  assert(show({ nodes: after.nodes, rels: after.rels }) === show({ nodes: before.nodes, rels: before.rels }), 'read-only: graph state untouched');
  const decl = require(DECL);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const validate = new Ajv({ allErrors: true, strict: false }).compile(decl.result.schema);
  const okSchema = validate(a.req('main').body.data);
  assert(okSchema, `result schema invalid: ${show(validate.errors)}`);
});

test('DT2: concepts lists member headers only (excludes element-only ConceptHeader)', () => {
  const { a, seed } = main();
  const d = a.req('main').body.data;
  assert(d.tapestry.name === 'physics' && d.tapestry.description === 'Physics research program tapestry.', 'tapestry metadata');
  const cKeys = d.concepts.map((c) => c.tapestryKey);
  assert(cKeys.length === 2, `2 member concepts; got ${show(cKeys)}`);
  assert(cKeys.includes(seed.keys.msH) && cKeys.includes(seed.keys.glH), 'contains physics member headers');
  assert(!cKeys.includes(seed.keys.subH) && !cKeys.includes(seed.keys.dogH), 'excludes element-only and outside concept headers');
  assert(d.wordKey === seed.keys.wordH, 'wordKey matches concept word');
});

test('DT3: nodes respects inBy precedence, excludes tag nodes & outside nodes, collects missing and labels', () => {
  const { a, seed } = main();
  const d = a.req('main').body.data;
  const byKey = new Map(d.nodes.map((n) => [n.tapestryKey, n]));
  assert(byKey.get(seed.keys.directEl) && byKey.get(seed.keys.directEl).inBy === 'tapestry-list', `direct element takes tapestry-list precedence; got ${show(d.nodes.map((n) => [n.name, n.inBy]))}`);
  assert(byKey.get(seed.keys.msH).inBy === 'tapestry-list', 'member header takes tapestry-list');
  assert(byKey.get(seed.keys.msAuthorProp).inBy === 'concept-graph', 'property gets concept-graph');
  assert(byKey.get(seed.keys.msElem).inBy === 'class-thread', 'element gets class-thread');
  assert(!byKey.has(seed.keys.rover) && !byKey.has(seed.keys.dogH), 'outside nodes excluded');
  assert(!d.nodes.some((n) => n.kind === 'tag-node' || n.labels.includes('NostrEventTag')), 'no tag nodes');
  assert(d.missing.length === 1 && d.missing[0].slug === 'relatedmanuscripts-4e280cae', `missing entry recorded: ${show(d.missing)}`);
  assert(d.labels.some((l) => l.label === 'Property' && l.count >= 2), 'labels summarized');
});

test('DT4: picture filters to member concepts and marks inTapestry from tapestry graph.relationships', () => {
  const { a, seed } = main();
  const d = a.req('main').body.data;
  const pairKeys = d.picture.pairs.map((p) => p.concept.tapestryKey);
  assert(pairKeys.length === 2 && !pairKeys.includes(seed.keys.dogH), 'outside concepts omitted from picture pairs');
  assert(!d.picture.relationships.some((r) => r.toConcept === seed.keys.dogH || r.fromConcept === seed.keys.dogH), 'joins/edges to outside concept omitted');
  assert(d.picture.joins.length === 1 && d.picture.joins[0].items.length === 1, 'join between physics concepts kept');
  assert(d.picture.joins[0].items[0].inTapestry === true, 'join item listed in tapestry relationships gets inTapestry: true');
});

test('DT5: empty tapestry returns empty picture/concepts/nodes and docs/catalog mention describe-tapestry', () => {
  const { a } = main();
  const empty = a.req('empty').body.data;
  assert(empty.concepts.length === 0 && empty.nodes.length === 0 && empty.missing.length === 0 && empty.picture.pairs.length === 0, 'empty tapestry shape');
  assert(fs.readFileSync(CATALOG, 'utf8').includes('`describe-tapestry`'), 'catalog documents describe-tapestry');
  assert(fs.readFileSync(SKILL, 'utf8').includes('graph describe-tapestry'), 'SKILL.md documents graph describe-tapestry');
});

test('DT6: describe-tapestry includes an undated filled placeholder (NostrEvent with null created_at and content labels/name) listed in graph.nodes while excluding a bare placeholder', () => {
  const { seed } = main();
  const s = JSON.parse(JSON.stringify(seed.state));
  // Convert directEl into an undated filled placeholder (NostrEvent + ListItem + name, created_at null) AND remove its class-thread link so only tapestry-list (graph/_tapestry.js RESOLVE_BY_UUID) can bring it in.
  const direct = s.nodes.find((n) => n.props.tapestryKey === seed.keys.directEl);
  assert(direct, 'seed has directEl');
  if (!direct.labels.includes('NostrEvent')) direct.labels.push('NostrEvent');
  delete direct.props.created_at;
  s.rels = s.rels.filter((rel) => !(rel.type === 'HAS_ELEMENT' && rel.to === direct.eid));
  // Also add a genuine bare placeholder and list it in physics's graph.nodes (should remain excluded as placeholder).
  const bareAddr = `39999:${OWNER}:bare-placeholder-dt6`;
  const bareKey = '00000000-0000-4000-8000-000000000d06';
  s.nodes.push({ eid: s.nextEid++, labels: ['NostrEvent', 'TapestryNode'], props: { uuid: bareAddr, kind: 39999, pubkey: OWNER, tapestryKey: bareKey } });
  const phys = s.nodes.find((n) => n.props.tapestryKey === seed.keys.tap);
  const physJsonTagRel = s.rels.find((rel) => rel.from === phys.eid && rel.type === 'HAS_TAG' && s.nodes.find((x) => x.eid === rel.to && x.props.type === 'json'));
  const physJsonTag = s.nodes.find((x) => x.eid === physJsonTagRel.to);
  const physJson = JSON.parse(physJsonTag.props.value);
  physJson.graph.nodes.push({ slug: 'bare-placeholder-dt6', uuid: bareAddr });
  physJsonTag.props.value = JSON.stringify(physJson);

  const dir = tmp(`${NAME}-filled-ph-`);
  const file = path.join(dir, 'graph.json');
  writeState(file, s);
  const r = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [get('dt', `tapestry=${seed.keys.tap}&pov=everyone`)],
    }],
  }, { dir });
  const d = S.answered(r).req('dt').body.data;
  const keys = d.nodes.map((n) => n.tapestryKey);
  assert(keys.includes(seed.keys.directEl), `filled placeholder listed in graph.nodes must appear in describe-tapestry; got ${show(keys)}`);
  assert(!keys.includes(bareKey), `bare placeholder must remain excluded from describe-tapestry; got ${show(keys)}`);
});

if (require.main === module) {
  run().then((ok) => process.exit(ok ? 0 : 1));
}
module.exports = { run };
