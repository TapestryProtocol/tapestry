'use strict';
/**
 * graph picture: every concept header in name order paired with its superset (or null for a lone header), its
 * own-concept enumerated properties, the solid class-thread relationships (IS_THE_CONCEPT_FOR, IS_A_SUPERSET_OF,
 * HAS_ELEMENT to concept headers), and the cross-concept joins (ENUMERATES into Property, ENUMERATES into JSONSchema,
 * and nested set containment), from a point of view, unpaged. Found and run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0001-the-picture-of-a-graph.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.test-plan.md (GP1-GP5)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher' (test/helpers/cypherEngine.js) and
 * firmwareList: false over a hand-seeded concept-structure graph.
 *
 *   GP1  listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/picture, with pov alone
 *        (reads.js's POV_INPUT) and its refusals; /docs lists pov; visitor 401, stranger 403, admin matches owner;
 *        cursor and limit refused unknown-input, invalid pov refused unknown-pov
 *   GP2  pairs and lone headers in nameOrder (A to Z without case, then as written, then tapestryKey, unnamed last);
 *        ListHeader-only header included; orphan superset with no concept header in view omitted (call 50); keyless and
 *        '{}'-keyed nodes omitted; pov=everyone keeps every author, pov=owner (and default) leaves unscored outsider out
 *        and counts leftOut
 *   GP3  solid relationships (IS_THE_CONCEPT_FOR inside pairs, IS_A_SUPERSET_OF between paired supersets, direct
 *        HAS_ELEMENT from paired supersets to concept headers including same-pair concept header anomaly, excluding
 *        ordinary word elements) and joins (ENUMERATES into Property, firmware ENUMERATES into JSONSchema, and nested
 *        set-in-set across concepts without crossing another concept's paired superset; own-concept ENUMERATES into
 *        Property collected in ownProperties with no self-join)
 *   GP4  empty graph answers { pov, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] }; on a graph padded
 *        with thousands of non-concept TapestryNode, NostrUser and Set nodes, every Cypher statement anchors on
 *        ConceptHeader|ListHeader, Superset, Property or JSONSchema and answers the exact same picture; read-only,
 *        validates against declared schema, signs nothing, no 64-character hex literal
 *   GP5  docs/GRAPH_OPERATIONS_CATALOG.md §1 row and "At a glance" count graph picture; clients/cli/skill/SKILL.md names
 *        `graph picture` in the Read job row and ## Read section; CLI `graph picture --pov everyone` matches the route
 *
 * EXPECTED NOW (pre-implementation): GP1 to GP5 FAIL because src/operations/catalog/graph/picture.js does not exist yet
 * (and GP5 also finds picture absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph picture');

const NAME = 'picture';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-search-tapestries/0001';
const POV_PROBE = 'MATCH (u:NostrUser) WHERE u.influence IS NOT NULL';

const PEER = '55'.repeat(32);
const OUTSIDER = '99'.repeat(32);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

const get = (id, query = '', caller = 'owner') => ({ id, method: 'GET', url: query ? `${ROUTE}?${query}` : ROUTE, caller });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.pairs) && Array.isArray(d.relationships) && Array.isArray(d.joins),
    `${id} answers { pov, kept, leftOut, pairs, relationships, joins } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: refusal names input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

/**
 * Build the concept-structure fixture graph in graphFake.js's state format.
 * Kept concepts from everyone (8, in nameOrder):
 *   1. concept header (TA, paired; superset HAS_ELEMENT -> concept header AND -> dog)
 *   2. dog            (OWNER, paired; superset under word's superset; working dogs under pet's house pets; JSONSchema enumerated by dog breed)
 *   3. dog breed      (TA, paired; enumerates dog's JSONSchema)
 *   4. grok bot       (OWNER, paired; own property reportsTo enumerated by grok bot's superset; nested property ownerContact enumerated by pet's superset)
 *   5. kennel club    (OUTSIDER, lone header; left out from pov=owner)
 *   6. pet            (PEER, influence 0.25 > 0.05, paired; house pets holds dog's working dogs; enumerates grok bot's ownerContact)
 *   7. word           (TA, ListHeader without ConceptHeader, paired; superset holds dog's superset)
 *   8. (unnamed)      (OWNER, lone header with null name, sorts last)
 */
function seedPictureGraph({ bulkNodes = 0, empty = false } = {}) {
  const s = emptyState();
  const k = (slug) => `tk-pic-${slug}`;
  const add = (labels, props) => {
    const n = { eid: s.nextEid++, labels, props };
    s.nodes.push(n);
    return n;
  };
  const link = (from, type, to) => {
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };

  add(['NostrUser', 'TapestryNode'], { tapestryKey: k('user-peer'), pubkey: PEER, influence: 0.25 });
  add(['NostrUser', 'TapestryNode'], { tapestryKey: k('user-outsider'), pubkey: OUTSIDER, influence: 0.01 });

  if (!empty) {
    // 1. concept header (firmware self-membership anomaly + inter-pair HAS_ELEMENT to dog)
    const chHeader = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('ch-header'), name: 'concept header', uuid: `39998:${TA}:concept-header`, pubkey: TA,
    });
    const chSup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('ch-sup'), name: 'superset for the concept of concept headers', uuid: `39999:${TA}:ch-sup`, pubkey: TA,
    });
    link(chHeader, 'IS_THE_CONCEPT_FOR', chSup);
    link(chSup, 'HAS_ELEMENT', chHeader);

    // 2. dog
    const dogHeader = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('dog-header'), name: 'dog', uuid: `39998:${OWNER}:dog`, pubkey: OWNER,
    });
    const dogSup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('dog-sup'), name: 'superset for the concept of dogs', uuid: `39999:${OWNER}:dog-sup`, pubkey: OWNER,
    });
    const dogSchema = add(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
      tapestryKey: k('dog-schema'), name: 'JSON schema for the concept of dogs', uuid: `39999:${OWNER}:dog-schema`, pubkey: OWNER,
    });
    const workingDogs = add(['Set', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('working-dogs'), name: 'working dogs', pubkey: OWNER,
    });
    const rover = add(['NostrEvent', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('rover'), name: 'Rover', uuid: `39999:${OWNER}:rover`, pubkey: OWNER,
    });
    link(dogHeader, 'IS_THE_CONCEPT_FOR', dogSup);
    link(dogSchema, 'IS_THE_JSON_SCHEMA_FOR', dogHeader);
    link(dogSup, 'IS_A_SUPERSET_OF', workingDogs);
    link(dogSup, 'HAS_ELEMENT', rover);
    link(chSup, 'HAS_ELEMENT', dogHeader);

    // 3. dog breed (enumerates dog's JSONSchema: call 47)
    const breedHeader = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('breed-header'), name: 'dog breed', uuid: `39998:${TA}:dog-breed`, pubkey: TA,
    });
    const breedSup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('breed-sup'), name: 'superset for the concept of dog breeds', uuid: `39999:${TA}:breed-sup`, pubkey: TA,
    });
    link(breedHeader, 'IS_THE_CONCEPT_FOR', breedSup);
    link(breedSup, 'ENUMERATES', dogSchema);

    // 4. grok bot (own-concept property reportsTo + cross-concept nested property ownerContact)
    const botHeader = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('bot-header'), name: 'grok bot', uuid: `39998:${OWNER}:grok-bot`, pubkey: OWNER,
    });
    const botSup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('bot-sup'), name: 'superset for the concept of grok bots', uuid: `39999:${OWNER}:bot-sup`, pubkey: OWNER,
    });
    const botPrimary = add(['Property', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('bot-primary'), name: 'primary property for grok bot', pubkey: OWNER,
    });
    const reportsTo = add(['Property', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('prop-reports-to'), name: 'reportsTo', pubkey: OWNER,
    });
    const contactSection = add(['Property', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('prop-contact-section'), name: 'contact', pubkey: OWNER,
    });
    const ownerContact = add(['Property', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('prop-owner-contact'), name: 'ownerContact', pubkey: OWNER,
    });
    link(botHeader, 'IS_THE_CONCEPT_FOR', botSup);
    link(botPrimary, 'IS_THE_PRIMARY_PROPERTY_FOR', botHeader);
    link(reportsTo, 'IS_A_PROPERTY_OF', botPrimary);
    link(contactSection, 'IS_A_PROPERTY_OF', botPrimary);
    link(ownerContact, 'IS_A_PROPERTY_OF', contactSection);
    link(botSup, 'ENUMERATES', reportsTo);

    // 5. kennel club (unscored outsider's lone header)
    add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('kennel-header'), name: 'kennel club', uuid: `39998:${OUTSIDER}:kennel-club`, pubkey: OUTSIDER,
    });

    // 6. pet (scored peer; house pets holds working dogs; enumerates grok bot's ownerContact)
    const petHeader = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('pet-header'), name: 'pet', uuid: `39998:${PEER}:pet`, pubkey: PEER,
    });
    const petSup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('pet-sup'), name: 'superset for the concept of pets', uuid: `39999:${PEER}:pet-sup`, pubkey: PEER,
    });
    const housePets = add(['Set', 'ListItem', 'TapestryNode'], {
      tapestryKey: k('house-pets'), name: 'house pets', pubkey: PEER,
    });
    link(petHeader, 'IS_THE_CONCEPT_FOR', petSup);
    link(petSup, 'IS_A_SUPERSET_OF', housePets);
    link(housePets, 'IS_A_SUPERSET_OF', workingDogs);
    link(petSup, 'ENUMERATES', ownerContact);

    // 7. word (ListHeader without ConceptHeader; superset holds dog's superset)
    const wordHeader = add(['NostrEvent', 'ListHeader', 'TapestryNode'], {
      tapestryKey: k('word-header'), name: 'word', uuid: `39998:${TA}:word`, pubkey: TA,
    });
    const wordSup = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('word-sup'), name: 'superset for the concept of words', uuid: `39999:${TA}:word-sup`, pubkey: TA,
    });
    link(wordHeader, 'IS_THE_CONCEPT_FOR', wordSup);
    link(wordSup, 'IS_A_SUPERSET_OF', dogSup);

    // 8. unnamed lone header (sorts last)
    add(['ListHeader', 'ConceptHeader', 'TapestryNode'], {
      tapestryKey: k('unnamed-header'), pubkey: OWNER,
    });

    // Exclusions: orphan superset (call 50) and keyless / brace-keyed headers
    add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
      tapestryKey: k('orphan-sup'), name: 'orphan superset', uuid: `39999:${OWNER}:orphan-sup`, pubkey: OWNER,
    });
    add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { tapestryKey: '', name: 'empty key', pubkey: OWNER });
    add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { tapestryKey: '{}', name: 'brace key', pubkey: OWNER });
    add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { name: 'missing key', pubkey: OWNER });
  }

  for (let i = 0; i < bulkNodes; i++) {
    if (i % 2 === 0) {
      add(['NostrUser', 'TapestryNode'], {
        tapestryKey: `tk-bulk-user-${i}`,
        pubkey: `${String(i).padStart(64, 'a')}`,
      });
    } else {
      add(['Set', 'SetOfNostrUserWotMetricsCards', 'TapestryNode'], {
        tapestryKey: `tk-bulk-set-${i}`,
        name: `wot card set ${i}`,
      });
    }
  }

  return {
    state: s,
    k,
    file(dir) {
      const f = path.join(dir, 'graph.json');
      writeState(f, s);
      return f;
    },
  };
}

let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedPictureGraph();
  const file = seed.file(tmp(`${NAME}-main-`));
  const before = S.readState(file);
  const r = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('everyone', 'pov=everyone'),
        get('owner', 'pov=owner'),
        get('default'),
        get('admin', 'pov=everyone', 'admin'),
        get('visitor', 'pov=everyone', 'visitor'),
        get('stranger', 'pov=everyone', 'stranger'),
        get('pov-admin', `pov=${ADMIN}`),
        get('cursor', 'cursor=abc'),
        get('limit', 'limit=10'),
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
      ],
      cli: [
        { id: 'cli', argv: ['graph', NAME, '--pov', 'everyone'] },
        { id: 'cli-refusal', argv: ['graph', NAME, '--pov', ADMIN] },
      ],
    }],
  }, { dir: tmp(`${NAME}-run-`) });
  MAIN = { a: S.answered(r), seed, before, after: S.readState(file) };
  return MAIN;
}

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
      inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result, description: d.description, summary: d.summary,
      docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null,
      R: { pov: R.POV_INPUT, POV: R.POV, unknownPov: pick(R.UNKNOWN_POV) },
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  assert(x, `the declaration and reads.js load in a child; ${(child.stderr || '').slice(-600)}`);
  DECLARED = x;
  return x;
}

test('GP1: listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/picture, with pov alone and its refusals; /docs lists pov; visitor gets 401, stranger 403, admin reads what owner reads', () => {
  const { a } = main();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`,
    `a GET read for owner-and-admins at ${ROUTE}, command tapestry graph ${NAME}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(Object.keys(e.inputs).join() === 'pov', `its sole input is pov (unpaged); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['unknown-pov:400', 'unknown-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const x = declared();
  assert(show(x.docs) === show(['pov']), `/docs lists GET ${ROUTE} with query parameter pov; got ${show(x.docs)}`);
  assert(x.inputs.pov && x.R.pov && show(x.inputs.pov.schema) === show(x.R.pov.schema), `pov input uses reads.js's POV_INPUT`);
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && show(props.pov) === show(x.R.POV), `result pov uses reads.js's POV`);

  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'cursor', 400, 'unknown-input', 'cursor');
  refused(a, 'limit', 400, 'unknown-input', 'limit');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403,
    `visitor gets 401 and stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin')) === show(ok(a, 'everyone')), 'an admin reads what the owner reads');
});

test('GP2: pairs and lone headers come in nameOrder (A to Z without case, unnamed last), ListHeader-only included, orphan superset and keyless headers omitted; pov=everyone keeps all 8, pov=owner keeps 7 and counts leftOut 1', () => {
  const { a, seed } = main();
  const { k } = seed;
  const ev = ok(a, 'everyone');
  assert(Object.keys(ev).sort().join() === 'joins,kept,leftOut,pairs,pov,relationships',
    `answer keys are { pov, kept, leftOut, pairs, relationships, joins }; got ${show(Object.keys(ev))}`);
  assert(ev.pov.name === 'everyone' && ev.kept === 8 && ev.leftOut === 0,
    `from everyone, kept 8 and leftOut 0; got ${show({ pov: ev.pov, kept: ev.kept, leftOut: ev.leftOut })}`);
  const wantNames = ['concept header', 'dog', 'dog breed', 'grok bot', 'kennel club', 'pet', 'word', null];
  assert(show(ev.pairs.map((p) => p.concept.name)) === show(wantNames),
    `pairs are ordered by nameOrder with unnamed last; got ${show(ev.pairs.map((p) => p.concept.name))}`);

  const byKey = Object.fromEntries(ev.pairs.map((p) => [p.concept.tapestryKey, p]));
  assert(byKey[k('dog-header')].superset && byKey[k('dog-header')].superset.tapestryKey === k('dog-sup'),
    `dog pairs with its superset; got ${show(byKey[k('dog-header')].superset)}`);
  assert(byKey[k('word-header')].superset && byKey[k('word-header')].superset.tapestryKey === k('word-sup'),
    `ListHeader-only concept word pairs with its superset`);
  assert(byKey[k('kennel-header')].superset === null && byKey[k('unnamed-header')].superset === null,
    `lone concept headers carry superset: null`);
  const allSupKeys = ev.pairs.map((p) => p.superset && p.superset.tapestryKey).filter(Boolean);
  assert(!allSupKeys.includes(k('orphan-sup')), `orphan superset with no concept header in view is omitted (call 50)`);

  const ow = ok(a, 'owner');
  assert(ow.pov.name === 'owner' && ow.kept === 7 && ow.leftOut === 1,
    `from owner, unscored outsider's kennel club is left out (kept 7, leftOut 1); got ${show({ kept: ow.kept, leftOut: ow.leftOut })}`);
  assert(!ow.pairs.some((p) => p.concept.tapestryKey === k('kennel-header')), `kennel club is absent under pov=owner`);
  assert(ow.pairs.some((p) => p.concept.tapestryKey === k('pet-header')), `scored peer's pet is kept under pov=owner`);
  assert(show(ok(a, 'default')) === show(ow), 'default pov equals pov=owner');
});

test('GP3: solid relationships and cross-concept joins (ENUMERATES into Property, ENUMERATES into JSONSchema, nested set containment) and ownProperties match the graph structure with no self-joins', () => {
  const { a, seed } = main();
  const { k } = seed;
  const ev = ok(a, 'everyone');

  // Solid relationships: 6 IS_THE_CONCEPT_FOR, 1 IS_A_SUPERSET_OF (word -> dog), 2 HAS_ELEMENT (ch-sup -> ch-header, ch-sup -> dog-header; Rover excluded)
  const wantRels = [
    { type: 'HAS_ELEMENT', from: k('ch-sup'), to: k('ch-header'), fromConcept: k('ch-header'), toConcept: k('ch-header') },
    { type: 'HAS_ELEMENT', from: k('ch-sup'), to: k('dog-header'), fromConcept: k('ch-header'), toConcept: k('dog-header') },
    { type: 'IS_A_SUPERSET_OF', from: k('word-sup'), to: k('dog-sup'), fromConcept: k('word-header'), toConcept: k('dog-header') },
    { type: 'IS_THE_CONCEPT_FOR', from: k('bot-header'), to: k('bot-sup'), fromConcept: k('bot-header'), toConcept: k('bot-header') },
    { type: 'IS_THE_CONCEPT_FOR', from: k('breed-header'), to: k('breed-sup'), fromConcept: k('breed-header'), toConcept: k('breed-header') },
    { type: 'IS_THE_CONCEPT_FOR', from: k('ch-header'), to: k('ch-sup'), fromConcept: k('ch-header'), toConcept: k('ch-header') },
    { type: 'IS_THE_CONCEPT_FOR', from: k('dog-header'), to: k('dog-sup'), fromConcept: k('dog-header'), toConcept: k('dog-header') },
    { type: 'IS_THE_CONCEPT_FOR', from: k('pet-header'), to: k('pet-sup'), fromConcept: k('pet-header'), toConcept: k('pet-header') },
    { type: 'IS_THE_CONCEPT_FOR', from: k('word-header'), to: k('word-sup'), fromConcept: k('word-header'), toConcept: k('word-header') },
  ];
  assert(show(ev.relationships) === show(wantRels),
    `relationships hold the 6 internal IS_THE_CONCEPT_FOR, 1 superset IS_A_SUPERSET_OF, and 2 HAS_ELEMENT to concept headers (Rover excluded); got ${show(ev.relationships)}, want ${show(wantRels)}`);

  // Own-concept properties: grok bot has reportsTo; every other concept has []
  const byKey = Object.fromEntries(ev.pairs.map((p) => [p.concept.tapestryKey, p]));
  assert(show(byKey[k('bot-header')].ownProperties) === show([{ tapestryKey: k('prop-reports-to'), name: 'reportsTo', superset: k('bot-sup') }]),
    `grok bot collects own-concept ENUMERATES into ownProperties; got ${show(byKey[k('bot-header')].ownProperties)}`);
  for (const p of ev.pairs) {
    if (p.concept.tapestryKey !== k('bot-header')) {
      assert(Array.isArray(p.ownProperties) && p.ownProperties.length === 0, `${p.concept.name} has no ownProperties; got ${show(p.ownProperties)}`);
    }
  }

  // Joins:
  //   1. [dog, dog breed] via firmware ENUMERATES -> JSONSchema (call 47)
  //   2. [dog, pet] via nested set containment (house pets -> working dogs)
  //   3. [grok bot, pet] via ENUMERATES -> nested Property (pet-sup -> ownerContact)
  // Note: [dog, word] has direct superset-to-superset IS_A_SUPERSET_OF, so it is a solid relationship and NOT in joins;
  //       same-concept set nesting (dog-sup -> working dogs) and own-concept property (bot-sup -> reportsTo) produce no self-joins.
  const wantJoins = [
    {
      concepts: [k('dog-header'), k('breed-header')],
      items: [{
        kind: 'schema',
        type: 'ENUMERATES',
        from: { tapestryKey: k('breed-sup'), name: 'superset for the concept of dog breeds' },
        to: { tapestryKey: k('dog-schema'), name: 'JSON schema for the concept of dogs' },
        fromConcept: k('breed-header'),
        toConcept: k('dog-header'),
      }],
    },
    {
      concepts: [k('dog-header'), k('pet-header')],
      items: [{
        kind: 'set',
        type: 'IS_A_SUPERSET_OF',
        from: { tapestryKey: k('house-pets'), name: 'house pets' },
        to: { tapestryKey: k('working-dogs'), name: 'working dogs' },
        fromConcept: k('pet-header'),
        toConcept: k('dog-header'),
      }],
    },
    {
      concepts: [k('bot-header'), k('pet-header')],
      items: [{
        kind: 'property',
        type: 'ENUMERATES',
        from: { tapestryKey: k('pet-sup'), name: 'superset for the concept of pets' },
        to: { tapestryKey: k('prop-owner-contact'), name: 'ownerContact' },
        fromConcept: k('pet-header'),
        toConcept: k('bot-header'),
      }],
    },
  ];
  assert(show(ev.joins) === show(wantJoins),
    `joins hold schema ENUMERATES, nested set containment, and property ENUMERATES in pairs order with no self-joins; got ${show(ev.joins)}, want ${show(wantJoins)}`);
});

test('GP4: empty graph answers empty lists; padded graph executes only label-anchored statements and answers identically; read-only, schema-valid, signs nothing, and holds no 64-character hex literal', () => {
  needDecl();
  const emptySeed = seedPictureGraph({ empty: true });
  const emptyFile = emptySeed.file(tmp(`${NAME}-empty-`));
  const paddedSeed = seedPictureGraph({ bulkNodes: 2000 });
  const paddedFile = paddedSeed.file(tmp(`${NAME}-padded-`));
  const paddedBefore = S.readState(paddedFile);

  const rEmpty = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{ graphFake: { stateFile: emptyFile, engine: 'cypher' }, requests: [get('empty-ev', 'pov=everyone')] }],
  }, { dir: tmp(`${NAME}-empty-run-`) });
  const aEmpty = S.answered(rEmpty);
  const emptyAns = ok(aEmpty, 'empty-ev');
  assert(emptyAns.kept === 0 && emptyAns.leftOut === 0 && emptyAns.pairs.length === 0 && emptyAns.relationships.length === 0 && emptyAns.joins.length === 0,
    `empty graph returns 0 kept and empty arrays; got ${show(emptyAns)}`);

  const rPadded = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{ graphFake: { stateFile: paddedFile, engine: 'cypher' }, requests: [get('padded-ev', 'pov=everyone'), get('padded-ow', 'pov=owner')] }],
  }, { dir: tmp(`${NAME}-padded-run-`) });
  const a = S.answered(rPadded);

  const m = main();
  assert(show(ok(a, 'padded-ev')) === show(ok(m.a, 'everyone')), 'padded graph answers identical picture from everyone');
  assert(show(ok(a, 'padded-ow')) === show(ok(m.a, 'owner')), 'padded graph answers identical picture from owner');

  // Label-anchoring check: every statement (except reads.js's POV_PROBE) must anchor its opening MATCH on ConceptHeader|ListHeader, Superset, Property or JSONSchema.
  const paddedAfter = S.readState(paddedFile);
  const log = paddedAfter.log.slice(paddedBefore.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `only read calls run; got ${show(log.filter((e) => e.call !== 'read'))}`);
  const queries = log.filter((e) => typeof e.query === 'string').map((e) => e.query.trim());
  const anchored = /^MATCH\s*\(\s*[A-Za-z_][A-Za-z0-9_]*\s*:\s*(ConceptHeader\|ListHeader|ListHeader\|ConceptHeader|ConceptHeader|Superset|Property|JSONSchema)\b/;
  const unanchored = queries.filter((q) => !q.startsWith(POV_PROBE) && !anchored.test(q));
  assert(queries.length > 0 && unanchored.length === 0,
    `every graph picture Cypher statement anchors on ConceptHeader|ListHeader, Superset, Property or JSONSchema (${ADR} Decision 1); unanchored: ${show(unanchored)}`);

  // Schema validation, read-only invariant, and no 64-hex literal
  const x = declared();
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(x.result && x.result.schema);
  for (const d of [ok(m.a, 'everyone'), ok(m.a, 'owner'), emptyAns]) {
    assert(valid(d), `answer validates against declared result schema; errors: ${show(valid.errors)}`);
  }
  assert(show({ nodes: m.after.nodes, rels: m.after.rels }) === show({ nodes: m.before.nodes, rels: m.before.rels }),
    'the graph is untouched');
  assert(Array.isArray(m.a.spy) && m.a.spy.length === 0, `nothing signs or touches keys; spy: ${show(m.a.spy)}`);
  const src = fs.readFileSync(DECL, 'utf8');
  assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${NAME}.js holds no 64-character hex literal`);
  const prose = [].concat(x.description || []).join(' ');
  assert(/\b(not|no|never|isn't|without)\b[^.]{0,40}\bpag(e|ed|es|ing)\b|\bunpaged\b/i.test(prose),
    `description states that graph picture is not paged (${ADR} Decision 1); got ${show(prose)}`);
});

test('GP5: GRAPH_OPERATIONS_CATALOG.md §1 row and "At a glance" count graph picture; SKILL.md names `graph picture` under Read; CLI matches the route', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['tapestry-explorer-search-tapestries/0001', `Built: \`GET ${ROUTE}\``, '`pov?`', '`pairs`', '`relationships`', '`joins`']) {
    assert(row.includes(w), `catalog §1 ${NAME} row names ${w}; got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among Graph reads; ${counted.join('; ')}`);

  const skill = fs.readFileSync(SKILL, 'utf8');
  const readRow = skill.split('\n').find((l) => l.startsWith('| Read |')) || '';
  assert(readRow.includes('`graph picture`'), `SKILL.md jobs table Read row lists \`graph picture\`; got ${show(readRow)}`);
  const readSection = skill.slice(skill.indexOf('## Read'), skill.indexOf('## Make'));
  assert(readSection.includes('`graph picture`'), `SKILL.md ## Read section describes \`graph picture\``);

  const { a } = main();
  const cmd = a.cmd('cli');
  assert(cmd.code === 0, `CLI graph picture --pov everyone exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  assert(show(JSON.parse(cmd.stdout)) === show(a.req('everyone').body), 'CLI stdout equals route body');
  const bad = a.cmd('cli-refusal');
  assert(bad.code === 1 && show(JSON.parse(bad.stdout)) === show(a.req('pov-admin').body), 'CLI refusal exits 1 and prints route refusal');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
