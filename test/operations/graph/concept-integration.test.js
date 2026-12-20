'use strict';
/**
 * graph concept-integration: the concept headers in view (the whole graph, or a tapestry's own) and the three kinds of
 * line worked out between them when read, never stored: SUBSUMES (by subset), HAS_INSTANCE (by element) and
 * PROVIDES_VALUES_FOR (by values), each with the relationships behind it, route by route. Found and run by
 * test/operations.test.js.
 *
 *   Story: engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md
 *          (Decisions 1 to 3)
 *   Plan:  engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.test-plan.md
 *          (CI1 to CI9)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher' (test/helpers/cypherEngine.js) and
 * firmwareList: false, over hand-seeded concept structures and over the saved read of the owner's instance
 * (test/helpers/conceptHeadersFixture.js).
 *
 *   CI1  listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/concept-integration, with pov
 *        and tapestry and their refusals; /docs lists both; visitor 401, stranger 403, admin reads what the owner reads;
 *        cursor and limit unknown-input, a pov it can't read unknown-pov, a tapestry that isn't a key invalid-input, a key
 *        that names no node unknown-node 404
 *   CI2  the three rules over a hand-seeded graph: SUBSUMES nearest-only with at least one route clear, HAS_INSTANCE
 *        direct and through a set and stopped at a nearer concept, a concept that has itself as an instance,
 *        PROVIDES_VALUES_FOR into a property at any depth of a property tree, into a primary property and into a JSON
 *        Schema node, properties counted, a concept that provides values for itself and one whose only own ENUMERATES is
 *        into its own JSON Schema (no line); a concept with two supersets; lines and routes in their order; the stored
 *        SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR never read; every author from everyone, the owner's leaving out
 *   CI3  inside a tapestry (PRD D66): only its own concepts count as between, so written content SUBSUMES draft nip and
 *        HAS_INSTANCE reviewer through custom nip's superset; a line from a concept the tapestry does not hold goes;
 *        tapestry { tapestryKey, name }; a tapestry with no concept answers none
 *   CI4  the saved read of 2026-12-19: 92 concepts, 88 SUBSUMES, 101 HAS_INSTANCE (concept header's own among them), 55
 *        PROVIDES_VALUES_FOR (7 to itself, named), each line's routes as read; the tapestries bot team and physics; the
 *        stored one-off edges change none of it
 *   CI5  a graph padded with thousands of NostrUser and Set nodes and thousands of elements under every superset answers
 *        the same; every statement of the whole graph's read opens on ConceptHeader|ListHeader or Superset, and a
 *        tapestry's adds only its look-ups by key
 *   CI6  read-only, every answer valid against the declared schema, signs nothing; a line keeps 25 routes, the shortest
 *        first, and counts the rest in routesLeftOut; the source holds no 64-character hex literal and no alias `set`;
 *        the description names the three types, nearest, the route cap and that nothing is stored or written
 *   CI7  docs/GRAPH_OPERATIONS_CATALOG.md §1 row and "At a glance" count concept-integration; clients/cli/skill/SKILL.md
 *        names `graph concept-integration` under Read; the CLI matches the route
 *   CI8  (review round 1) a tapestry from the owner's point of view: kept, and leftOut for a listed concept it leaves
 *        out; one holding set with a clear route and a blocked one gives HAS_INSTANCE by the clear route
 *   CI9  (review round 1, Amendment 1) the route walk's work is bounded: 6 levels of a lattice equal a full listing, 20
 *        levels answer within 1 s with routesLeftOut 1,048,551, and with a loop within 1 s, 25 valid routes in order
 *
 * EXPECTED NOW (pre-implementation): CI1 to CI7 FAIL because src/operations/catalog/graph/concept-integration.js does
 * not exist yet (and CI7 also finds concept-integration absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');
const FX = require('../../helpers/conceptHeadersFixture');

const { ROOT, OWNER, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph concept-integration');

const NAME = 'concept-integration';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const RULE = path.join(ROOT, 'src/operations/catalog/graph/_integration.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-concept-headers-only/0001';
const POV_PROBE = 'MATCH (u:NostrUser) WHERE u.influence IS NOT NULL';
const TYPES = ['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR'];

const OUTSIDER = '99'.repeat(32);
const NO_SUCH_TAPESTRY = '00000000-0000-4000-8000-00000000dead';

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

const get = (id, query = '', caller = 'owner') => ({ id, method: 'GET', url: query ? `${ROUTE}?${query}` : ROUTE, caller });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts) && Array.isArray(d.lines),
    `${id} answers { pov, kept, leftOut, tapestry, concepts, lines } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

// ── a small graph builder over graphFake.js's state ──────────────────────────────────────────────────────────────

function builder(prefix) {
  const s = emptyState();
  const k = (slug) => FX.keyOf(`${prefix}:${slug}`);
  const nodes = {};
  const add = (slug, labels, props) => {
    const n = { eid: s.nextEid++, labels, props: { tapestryKey: k(slug), pubkey: OWNER, ...props } };
    s.nodes.push(n);
    nodes[slug] = n;
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: nodes[from].eid, to: nodes[to].eid, props: {} }); };
  const concept = (slug, name, { author = OWNER, supersets = [`${slug}-sup`] } = {}) => {
    add(slug, ['ListHeader', 'ConceptHeader', 'TapestryNode'], { name, uuid: `39998:${author}:${slug}`, pubkey: author });
    for (const sup of supersets) {
      add(sup, ['ListItem', 'Superset', 'TapestryNode'], { name: `superset for the concept of ${name} (${sup})`, uuid: `39999:${author}:${sup}`, pubkey: author });
      link(slug, 'IS_THE_CONCEPT_FOR', sup);
    }
  };
  const set = (slug, name) => add(slug, ['ListItem', 'Set', 'TapestryNode'], { name, uuid: `39999:${OWNER}:${slug}` });
  const property = (slug, name) => add(slug, ['ListItem', 'Property', 'TapestryNode'], { name, uuid: `39999:${OWNER}:${slug}` });
  const schema = (slug, name, of) => { add(slug, ['ListItem', 'JSONSchema', 'TapestryNode'], { name, uuid: `39999:${OWNER}:${slug}` }); link(slug, 'IS_THE_JSON_SCHEMA_FOR', of); };
  const primary = (slug, name, of, js) => { property(slug, name); link(slug, 'IS_THE_PRIMARY_PROPERTY_FOR', of); if (js) link(slug, 'IS_A_PROPERTY_OF', js); };
  const element = (slug, name) => add(slug, ['ListItem', 'TapestryNode'], { name });
  return { s, k, nodes, add, link, concept, set, property, schema, primary, element };
}

/**
 * The zoo (CI2). Concepts, in name order: animal, bird, breed, cat, colour, dog, group, kind, mammal, pet, rumour
 * (an unscored outsider's). Its class threads, from the top down:
 *   animal-sup ─▶ mammal-sup ─▶ dog-sup, animal-sup ─▶ mammal-sup ─▶ cat-sup and animal-sup ─▶ felines ─▶ cat-sup,
 *   animal-sup ─▶ tame animals ─▶ pet-sup, animal-sup ─▶ rumour-sup, animal-sup ─▶ bird-sup1 ─▶ bird-sup2,
 *   kind-sup ─▶ group-sup, kind-sup ─▶ kinds of pet; an orphan superset under animal-sup.
 * HAS_ELEMENT to headers: kind-sup holds dog and kind, kinds of pet holds pet, group-sup holds cat, bird-sup2 holds pet;
 * animal-sup holds Rex, an ordinary element.
 * ENUMERATES: colour-sup into coatColour (two levels down dog's property tree) and into cat's primary property; breed-sup
 * into dog's JSON Schema node; dog-sup into its own sire and dam; cat-sup into its own JSON Schema node only.
 * Stored, and never read: animal SUBSUMES dog, breed HAS_INSTANCE cat, colour PROVIDES_VALUES_FOR bird.
 */
function seedZoo({ padded = false } = {}) {
  const b = builder('zoo');
  const { link } = b;
  for (const [slug, name] of [['animal', 'animal'], ['breed', 'breed'], ['cat', 'cat'], ['colour', 'colour'], ['dog', 'dog'],
    ['group', 'group'], ['kind', 'kind'], ['mammal', 'mammal'], ['pet', 'pet']]) b.concept(slug, name);
  b.concept('bird', 'bird', { supersets: ['bird-sup1', 'bird-sup2'] });
  b.concept('rumour', 'rumour', { author: OUTSIDER });
  b.set('felines', 'felines');
  b.set('tame', 'tame animals');
  b.set('kinds-of-pet', 'kinds of pet');
  link('animal-sup', 'IS_A_SUPERSET_OF', 'mammal-sup');
  link('mammal-sup', 'IS_A_SUPERSET_OF', 'dog-sup');
  link('mammal-sup', 'IS_A_SUPERSET_OF', 'cat-sup');
  link('animal-sup', 'IS_A_SUPERSET_OF', 'felines');
  link('felines', 'IS_A_SUPERSET_OF', 'cat-sup');
  link('animal-sup', 'IS_A_SUPERSET_OF', 'tame');
  link('tame', 'IS_A_SUPERSET_OF', 'pet-sup');
  link('animal-sup', 'IS_A_SUPERSET_OF', 'rumour-sup');
  link('animal-sup', 'IS_A_SUPERSET_OF', 'bird-sup1');
  link('bird-sup1', 'IS_A_SUPERSET_OF', 'bird-sup2');
  link('kind-sup', 'IS_A_SUPERSET_OF', 'group-sup');
  link('kind-sup', 'IS_A_SUPERSET_OF', 'kinds-of-pet');
  link('kind-sup', 'HAS_ELEMENT', 'dog');
  link('kind-sup', 'HAS_ELEMENT', 'kind');
  link('kinds-of-pet', 'HAS_ELEMENT', 'pet');
  link('group-sup', 'HAS_ELEMENT', 'cat');
  link('bird-sup2', 'HAS_ELEMENT', 'pet');
  b.element('rex', 'Rex');
  link('animal-sup', 'HAS_ELEMENT', 'rex');
  b.add('orphan-sup', ['ListItem', 'Superset', 'TapestryNode'], { name: 'orphan superset' });
  link('animal-sup', 'IS_A_SUPERSET_OF', 'orphan-sup');
  b.add('keyless', ['ListHeader', 'ConceptHeader', 'TapestryNode'], { name: 'keyless', tapestryKey: '' });
  // dog's property tree: dog schema ◀─ dog primary ◀─ appearance ◀─ coatColour; sire and dam under dog primary
  b.schema('dog-schema', 'JSON schema for the concept of dogs', 'dog');
  b.primary('dog-primary', 'dog', 'dog', 'dog-schema');
  b.property('appearance', 'appearance');
  b.property('coat', 'coatColour');
  b.property('sire', 'sire');
  b.property('dam', 'dam');
  link('appearance', 'IS_A_PROPERTY_OF', 'dog-primary');
  link('coat', 'IS_A_PROPERTY_OF', 'appearance');
  link('sire', 'IS_A_PROPERTY_OF', 'dog-primary');
  link('dam', 'IS_A_PROPERTY_OF', 'dog-primary');
  b.schema('cat-schema', 'JSON schema for the concept of cats', 'cat');
  b.primary('cat-primary', 'cat', 'cat', 'cat-schema');
  link('colour-sup', 'ENUMERATES', 'coat');
  link('colour-sup', 'ENUMERATES', 'cat-primary');
  link('breed-sup', 'ENUMERATES', 'dog-schema');
  link('dog-sup', 'ENUMERATES', 'sire');
  link('dog-sup', 'ENUMERATES', 'dam');
  link('cat-sup', 'ENUMERATES', 'cat-schema');
  link('animal', 'SUBSUMES', 'dog');
  link('breed', 'HAS_INSTANCE', 'cat');
  link('colour', 'PROVIDES_VALUES_FOR', 'bird');
  b.add('user-outsider', ['NostrUser', 'TapestryNode'], { pubkey: OUTSIDER, influence: 0.01 });
  if (padded) {
    for (let i = 0; i < 1500; i++) {
      b.element(`pad-el-${i}`, `pad element ${i}`);
      link(i % 2 ? 'animal-sup' : 'mammal-sup', 'HAS_ELEMENT', `pad-el-${i}`);
    }
    for (let i = 0; i < 300; i++) {
      b.set(`pad-set-${i}`, `pad set ${i}`);
      link(i === 0 ? 'dog-sup' : `pad-set-${i - 1}`, 'IS_A_SUPERSET_OF', `pad-set-${i}`);
      b.element(`pad-deep-${i}`, `deep element ${i}`);
      link(`pad-set-${i}`, 'HAS_ELEMENT', `pad-deep-${i}`);
    }
    for (let i = 0; i < 2000; i++) {
      if (i % 2) b.add(`bulk-user-${i}`, ['NostrUser', 'TapestryNode'], { pubkey: String(i).padStart(64, 'e') });
      else b.add(`bulk-set-${i}`, ['Set', 'SetOfNostrUserWotMetricsCards', 'TapestryNode'], { name: `wot card set ${i}` });
    }
  }
  return b;
}

/**
 * The tapestry case (CI3): written content-sup ─▶ custom nip-sup ─▶ draft nip-sup; custom nip-sup holds reviewer's
 * header and ENUMERATES draft nip's property kind number. The tapestry nip work lists written content, draft nip,
 * reviewer, a set and a uuid the graph lacks; the tapestry empty lists nothing; the tapestry all three lists written
 * content, custom nip and draft nip.
 */
function seedTapestries() {
  const b = builder('tap');
  const { link } = b;
  b.concept('wc', 'written content');
  b.concept('cn', 'custom nip');
  b.concept('dn', 'draft nip');
  b.concept('rv', 'reviewer');
  link('wc-sup', 'IS_A_SUPERSET_OF', 'cn-sup');
  link('cn-sup', 'IS_A_SUPERSET_OF', 'dn-sup');
  link('cn-sup', 'HAS_ELEMENT', 'rv');
  b.schema('dn-schema', 'JSON schema for the concept of draft nips', 'dn');
  b.primary('dn-primary', 'draft nip', 'dn', 'dn-schema');
  b.property('kind-number', 'kind number');
  link('kind-number', 'IS_A_PROPERTY_OF', 'dn-primary');
  link('cn-sup', 'ENUMERATES', 'kind-number');
  b.set('nip-drafts', 'nip drafts');
  const tapestry = (slug, name, members) => {
    b.add(slug, ['ListItem', 'TapestryNode'], { name, uuid: `39999:${OWNER}:${slug}` });
    b.add(`${slug}-json`, ['NostrEventTag', 'TapestryNode'], { type: 'json', value: JSON.stringify({ graph: { nodes: members.map((u) => ({ uuid: u, slug: u.split(':').pop() })) } }), tapestryKey: undefined });
    link(slug, 'HAS_TAG', `${slug}-json`);
  };
  const uuid = (slug) => `39998:${OWNER}:${slug}`;
  tapestry('nip-work', 'nip work', [uuid('wc'), uuid('dn'), uuid('rv'), `39999:${OWNER}:nip-drafts`, `39998:${OWNER}:not-in-this-graph`]);
  tapestry('empty', 'empty', []);
  tapestry('all-three', 'all three', [uuid('wc'), uuid('cn'), uuid('dn')]);
  for (const n of b.s.nodes) if (n.props.tapestryKey === undefined) delete n.props.tapestryKey;
  return b;
}

/** A line as one line of text: its type, its ends' names, its count of properties, and each route's steps. */
function lineText(d, l) {
  const nm = new Map(d.concepts.map((c) => [c.tapestryKey, c.name]));
  const step = (x) => `${x.type} ${x.from && x.from.name}>${x.to && x.to.name}${x.toKind ? ` (${x.toKind})` : ''}`;
  return `${l.type} ${nm.get(l.from)}>${nm.get(l.to)} p=${l.properties} | ${(l.routes || []).map((r) => r.map(step).join(', ')).join(' ; ')}${l.routesLeftOut ? ` +${l.routesLeftOut}` : ''}`;
}

function runOver(state, requests, cli = []) {
  const file = path.join(tmp(`${NAME}-g-`), 'graph.json');
  writeState(file, state);
  const before = S.readState(file);
  const r = S.runHarness({ spy: true, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir: tmp(`${NAME}-run-`) });
  return { a: S.answered(r), before, after: S.readState(file), file };
}

let ZOO = null;
function zoo() {
  needDecl();
  if (ZOO) return ZOO;
  const b = seedZoo();
  const t = seedTapestries();
  const out = runOver(b.s, [
    get('everyone', 'pov=everyone'),
    get('owner', 'pov=owner'),
    get('default'),
    get('admin', 'pov=everyone', 'admin'),
    get('visitor', 'pov=everyone', 'visitor'),
    get('stranger', 'pov=everyone', 'stranger'),
    get('pov-admin', `pov=${ADMIN}`),
    get('cursor', 'cursor=abc'),
    get('limit', 'limit=10'),
    get('bad-tapestry', 'pov=everyone&tapestry=not-a-key'),
    get('no-tapestry', `pov=everyone&tapestry=${NO_SUCH_TAPESTRY}`),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', NAME, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--pov', ADMIN] },
  ]);
  const tap = runOver(t.s, [
    get('whole', 'pov=everyone'),
    get('nip-work', `pov=everyone&tapestry=${t.k('nip-work')}`),
    get('empty', `pov=everyone&tapestry=${t.k('empty')}`),
    get('all-three', `pov=everyone&tapestry=${t.k('all-three')}`),
  ]);
  ZOO = { ...out, b, t, tap };
  return ZOO;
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

test('CI1: listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/concept-integration, with pov and tapestry and their refusals; /docs lists both; visitor 401, stranger 403, admin reads what the owner reads', () => {
  const { a } = zoo();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`,
    `a GET read for owner-and-admins at ${ROUTE}, command tapestry graph ${NAME}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(Object.keys(e.inputs).sort().join() === 'pov,tapestry', `its inputs are pov and tapestry, and it is not paged; got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['unknown-pov:400', 'unknown-input:400', 'invalid-input:400', 'unknown-node:404', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const x = declared();
  assert(show(x.docs) === show(['pov', 'tapestry']), `/docs lists GET ${ROUTE} with the query parameters pov and tapestry; got ${show(x.docs)}`);
  assert(x.inputs.pov && x.R.pov && show(x.inputs.pov.schema) === show(x.R.pov.schema), `the pov input is reads.js's POV_INPUT`);
  assert(x.inputs.tapestry && x.inputs.tapestry.schema && x.inputs.tapestry.schema.pattern && !x.inputs.tapestry.required,
    `tapestry is an optional key with a pattern (KEY_PATTERN, as graph search-explorer takes it); got ${show(x.inputs.tapestry)}`);
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && show(props.pov) === show(x.R.POV), `the answer's pov is reads.js's POV`);

  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'cursor', 400, 'unknown-input', 'cursor');
  refused(a, 'limit', 400, 'unknown-input', 'limit');
  refused(a, 'bad-tapestry', 400, 'invalid-input', 'tapestry');
  refused(a, 'no-tapestry', 404, 'unknown-node', 'tapestry');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403,
    `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin')) === show(ok(a, 'everyone')), 'an admin reads what the owner reads');
});

test('CI2: the three rules over a hand-seeded graph: SUBSUMES and HAS_INSTANCE nearest-only, PROVIDES_VALUES_FOR into a property tree or a JSON Schema node, a concept to itself, two supersets, the order of lines and routes; stored SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR never read; every author from everyone', () => {
  const { a, b } = zoo();
  const { k } = b;
  const ev = ok(a, 'everyone');
  assert(Object.keys(ev).sort().join() === 'concepts,kept,leftOut,lines,pov,tapestry',
    `the answer's keys are { pov, kept, leftOut, tapestry, concepts, lines } (${ADR} Decision 1); got ${show(Object.keys(ev))}`);
  assert(ev.pov.name === 'everyone' && ev.kept === 11 && ev.leftOut === 0 && ev.tapestry === null,
    `from everyone, 11 kept, none left out, no tapestry; got ${show({ pov: ev.pov, kept: ev.kept, leftOut: ev.leftOut, tapestry: ev.tapestry })}`);
  const wantNames = ['animal', 'bird', 'breed', 'cat', 'colour', 'dog', 'group', 'kind', 'mammal', 'pet', 'rumour'];
  assert(show(ev.concepts.map((c) => c.name)) === show(wantNames),
    `concepts are the keyed concept headers in name order, every author's, with no keyless one and no superset; got ${show(ev.concepts.map((c) => c.name))}`);
  const dog = ev.concepts.find((c) => c.name === 'dog');
  assert(dog && dog.tapestryKey === k('dog') && dog.address === `39998:${OWNER}:dog` && dog.author === OWNER,
    `each concept is a node as reads.js gives one (R.NODE); got ${show(dog)}`);

  const sup = (slug, name) => `superset for the concept of ${name} (${slug})`;
  const want = [
    `SUBSUMES animal>bird p=0 | IS_A_SUPERSET_OF ${sup('animal-sup', 'animal')}>${sup('bird-sup1', 'bird')}`,
    `SUBSUMES animal>cat p=0 | IS_A_SUPERSET_OF ${sup('animal-sup', 'animal')}>felines, IS_A_SUPERSET_OF felines>${sup('cat-sup', 'cat')}`,
    `SUBSUMES animal>mammal p=0 | IS_A_SUPERSET_OF ${sup('animal-sup', 'animal')}>${sup('mammal-sup', 'mammal')}`,
    `SUBSUMES animal>pet p=0 | IS_A_SUPERSET_OF ${sup('animal-sup', 'animal')}>tame animals, IS_A_SUPERSET_OF tame animals>${sup('pet-sup', 'pet')}`,
    `SUBSUMES animal>rumour p=0 | IS_A_SUPERSET_OF ${sup('animal-sup', 'animal')}>${sup('rumour-sup', 'rumour')}`,
    `HAS_INSTANCE bird>pet p=0 | HAS_ELEMENT ${sup('bird-sup2', 'bird')}>pet`,
    `PROVIDES_VALUES_FOR breed>dog p=0 | ENUMERATES ${sup('breed-sup', 'breed')}>JSON schema for the concept of dogs (schema)`,
    `PROVIDES_VALUES_FOR colour>cat p=1 | ENUMERATES ${sup('colour-sup', 'colour')}>cat (property)`,
    `PROVIDES_VALUES_FOR colour>dog p=1 | ENUMERATES ${sup('colour-sup', 'colour')}>coatColour (property)`,
    null, // dog to itself: its two routes in the order of their keys, checked below
    `HAS_INSTANCE group>cat p=0 | HAS_ELEMENT ${sup('group-sup', 'group')}>cat`,
    `SUBSUMES kind>group p=0 | IS_A_SUPERSET_OF ${sup('kind-sup', 'kind')}>${sup('group-sup', 'group')}`,
    `HAS_INSTANCE kind>dog p=0 | HAS_ELEMENT ${sup('kind-sup', 'kind')}>dog`,
    `HAS_INSTANCE kind>kind p=0 | HAS_ELEMENT ${sup('kind-sup', 'kind')}>kind`,
    `HAS_INSTANCE kind>pet p=0 | IS_A_SUPERSET_OF ${sup('kind-sup', 'kind')}>kinds of pet, HAS_ELEMENT kinds of pet>pet`,
    `SUBSUMES mammal>cat p=0 | IS_A_SUPERSET_OF ${sup('mammal-sup', 'mammal')}>${sup('cat-sup', 'cat')}`,
    `SUBSUMES mammal>dog p=0 | IS_A_SUPERSET_OF ${sup('mammal-sup', 'mammal')}>${sup('dog-sup', 'dog')}`,
  ];
  const got = ev.lines.map((l) => lineText(ev, l));
  // Both routes are one ENUMERATES from dog's superset: they run in the order of their targets' keys.
  const dogRoutes = k('sire') < k('dam') ? ['sire', 'dam'] : ['dam', 'sire'];
  want[9] = `PROVIDES_VALUES_FOR dog>dog p=2 | ${dogRoutes.map((p) => `ENUMERATES ${sup('dog-sup', 'dog')}>${p} (property)`).join(' ; ')}`;
  const missing = want.filter((w) => !got.includes(w));
  const extra = got.filter((g) => !want.includes(g));
  assert(missing.length === 0 && extra.length === 0,
    `the lines B22's rules give, worked out from the class threads and the ENUMERATES (${ADR} Decision 2): missing ${show(missing)}; not wanted ${show(extra)}`);
  assert(show(got) === show(want),
    `lines run in the order of their from-concept in concepts, then SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then their to-concept (${ADR} Decision 1); got ${show(got)}`);

  const has = (type, from, to) => ev.lines.some((l) => l.type === type && l.from === k(from) && l.to === k(to));
  assert(!has('SUBSUMES', 'animal', 'dog'), 'animal does not subsume dog: its one route runs through mammal\'s superset, and the stored SUBSUMES is never read');
  assert(!has('HAS_INSTANCE', 'kind', 'cat'), 'kind does not have cat as an instance: the route stops at group\'s superset');
  assert(!has('HAS_INSTANCE', 'breed', 'cat') && !has('PROVIDES_VALUES_FOR', 'colour', 'bird'), 'the stored HAS_INSTANCE and PROVIDES_VALUES_FOR are never read');
  assert(!has('SUBSUMES', 'bird', 'bird'), 'a superset of bird above another of its supersets makes no line');
  assert(!has('PROVIDES_VALUES_FOR', 'cat', 'cat'), 'cat\'s superset enumerates only its own JSON Schema node: no line to itself, X184 counts properties only (story planning note 2)');
  const line = ev.lines.find((l) => l.type === 'HAS_INSTANCE' && l.from === k('kind') && l.to === k('pet'));
  assert(show(line.routes) === show([[
    { type: 'IS_A_SUPERSET_OF', from: { tapestryKey: k('kind-sup'), name: sup('kind-sup', 'kind') }, to: { tapestryKey: k('kinds-of-pet'), name: 'kinds of pet' } },
    { type: 'HAS_ELEMENT', from: { tapestryKey: k('kinds-of-pet'), name: 'kinds of pet' }, to: { tapestryKey: k('pet'), name: 'pet' } },
  ]]) && line.routesLeftOut === 0 && line.properties === 0,
  `a route lists its relationships from the top down, each { type, from: { tapestryKey, name }, to: { tapestryKey, name } } (${ADR} Decision 1); got ${show(line)}`);
  const enumLine = ev.lines.find((l) => l.type === 'PROVIDES_VALUES_FOR' && l.from === k('breed'));
  assert(enumLine.routes[0][0].toKind === 'schema' && ev.lines.find((l) => l.from === k('colour') && l.to === k('dog')).routes[0][0].toKind === 'property',
    'an ENUMERATES step says whether its target is a property or a JSON Schema node (toKind)');

  const ow = ok(a, 'owner');
  assert(ow.pov.name === 'owner' && ow.kept === 10 && ow.leftOut === 1 && !ow.concepts.some((c) => c.name === 'rumour') && !ow.lines.some((l) => l.to === k('rumour')),
    `from the owner's point of view the unscored outsider's rumour is left out with its line; got ${show({ kept: ow.kept, leftOut: ow.leftOut, names: ow.concepts.map((c) => c.name) })}`);
  assert(show(ok(a, 'default')) === show(ow), 'the default point of view is the owner\'s');
});

test('CI3: inside a tapestry only its own concepts count as between (PRD D66): written content subsumes draft nip and has reviewer as an instance, each through custom nip\'s superset; tapestry { tapestryKey, name }; a tapestry with no concept answers none', () => {
  const { t, tap } = zoo();
  const { k } = t;
  const a = tap.a;
  const whole = ok(a, 'whole');
  const wt = whole.lines.map((l) => lineText(whole, l));
  const sup = (slug, name) => `superset for the concept of ${name} (${slug})`;
  assert(show(wt) === show([
    `SUBSUMES custom nip>draft nip p=0 | IS_A_SUPERSET_OF ${sup('cn-sup', 'custom nip')}>${sup('dn-sup', 'draft nip')}`,
    `HAS_INSTANCE custom nip>reviewer p=0 | HAS_ELEMENT ${sup('cn-sup', 'custom nip')}>reviewer`,
    `PROVIDES_VALUES_FOR custom nip>draft nip p=1 | ENUMERATES ${sup('cn-sup', 'custom nip')}>kind number (property)`,
    `SUBSUMES written content>custom nip p=0 | IS_A_SUPERSET_OF ${sup('wc-sup', 'written content')}>${sup('cn-sup', 'custom nip')}`,
  ]), `on the whole graph custom nip lies between, so written content subsumes custom nip alone; got ${show(wt)}`);

  const nw = ok(a, 'nip-work');
  assert(nw.tapestry && nw.tapestry.tapestryKey === k('nip-work') && nw.tapestry.name === 'nip work',
    `the answer names the tapestry { tapestryKey, name }; got ${show(nw.tapestry)}`);
  assert(show(nw.concepts.map((c) => c.name)) === show(['draft nip', 'reviewer', 'written content']) && nw.kept === 3,
    `the concepts are the concept headers the tapestry's own list names, and not its set or the uuid the graph lacks; got ${show(nw.concepts.map((c) => c.name))}`);
  const nt = nw.lines.map((l) => lineText(nw, l));
  assert(show(nt) === show([
    `SUBSUMES written content>draft nip p=0 | IS_A_SUPERSET_OF ${sup('wc-sup', 'written content')}>${sup('cn-sup', 'custom nip')}, IS_A_SUPERSET_OF ${sup('cn-sup', 'custom nip')}>${sup('dn-sup', 'draft nip')}`,
    `HAS_INSTANCE written content>reviewer p=0 | IS_A_SUPERSET_OF ${sup('wc-sup', 'written content')}>${sup('cn-sup', 'custom nip')}, HAS_ELEMENT ${sup('cn-sup', 'custom nip')}>reviewer`,
  ]), `inside the tapestry custom nip, which it does not hold, does not count as between, and its own line goes (${ADR} Decision 2); got ${show(nt)}`);

  const all3 = ok(a, 'all-three');
  assert(show(all3.lines.map((l) => lineText(all3, l))) === show(wt.filter((x) => !x.includes('reviewer'))),
    `a tapestry that holds custom nip draws what the whole graph draws between its concepts; got ${show(all3.lines.map((l) => lineText(all3, l)))}`);
  const em = ok(a, 'empty');
  assert(em.kept === 0 && em.leftOut === 0 && em.concepts.length === 0 && em.lines.length === 0 && em.tapestry && em.tapestry.name === 'empty',
    `a tapestry that lists no concept answers none; got ${show(em)}`);
});

let OWNERS = null;
function ownersRead() {
  needDecl();
  if (OWNERS) return OWNERS;
  const state = FX.graphState({ author: OWNER, oneOffEdges: true });
  OWNERS = runOver(state, [
    get('whole', 'pov=everyone'),
    get('bot-team', `pov=everyone&tapestry=${FX.tapestryKey('bot team')}`),
    get('physics', `pov=everyone&tapestry=${FX.tapestryKey('physics')}`),
    get('reading-list', `pov=everyone&tapestry=${FX.tapestryKey('reading list')}`),
  ]);
  return OWNERS;
}

/** Compare an answer's lines with the fixture's, line by line, naming the first differences. */
function sameLines(got, want, where) {
  const text = (d) => d.lines.map((l) => lineText(d, l));
  const g = text(got);
  const w = text(want);
  const missing = w.filter((x) => !g.includes(x));
  const extra = g.filter((x) => !w.includes(x));
  assert(missing.length === 0 && extra.length === 0, `${where}: the lines as the saved read gives them; ${missing.length} missing, first ${show(missing.slice(0, 3))}; ${extra.length} not wanted, first ${show(extra.slice(0, 3))}`);
  assert(show(g) === show(w), `${where}: the lines in their order (${ADR} Decision 1); first difference at ${g.findIndex((x, i) => x !== w[i])}`);
}

test('CI4: the saved read of the owner\'s instance (2026-12-19): 92 concepts, 88 SUBSUMES, 101 HAS_INSTANCE, 55 PROVIDES_VALUES_FOR of which 7 to itself, each line\'s routes as read; the tapestries bot team and physics; the stored one-off edges change none of it', () => {
  const { a } = ownersRead();
  const d = ok(a, 'whole');
  const count = (type) => d.lines.filter((l) => l.type === type).length;
  assert(d.concepts.length === 92 && count('SUBSUMES') === 88 && count('HAS_INSTANCE') === 101 && count('PROVIDES_VALUES_FOR') === 55,
    `the story's check figures: 92 cards, 88 SUBSUMES, 101 HAS_INSTANCE, 55 PROVIDES_VALUES_FOR; got ${show({ concepts: d.concepts.length, S: count('SUBSUMES'), H: count('HAS_INSTANCE'), P: count('PROVIDES_VALUES_FOR') })}`);
  const nm = new Map(d.concepts.map((c) => [c.tapestryKey, c.name]));
  const selfP = d.lines.filter((l) => l.type === 'PROVIDES_VALUES_FOR' && l.from === l.to).map((l) => nm.get(l.from)).sort();
  assert(show(selfP) === show(['grok bot', 'memory fact', 'physics document', 'physics glossary entry', 'physics idea', 'physics manuscript', 'ruling']),
    `seven concepts provide values for themselves; got ${show(selfP)}`);
  const selfH = d.lines.filter((l) => l.type === 'HAS_INSTANCE' && l.from === l.to).map((l) => nm.get(l.from));
  assert(show(selfH) === show(['concept header']), `concept header has itself as an instance, among the 101; got ${show(selfH)}`);
  sameLines(d, FX.answer('whole'), 'the whole graph');

  const bt = ok(a, 'bot-team');
  assert(show(bt.concepts.map((c) => c.name)) === show(FX.names('bot team')), `bot team's six concepts; got ${show(bt.concepts.map((c) => c.name))}`);
  sameLines(bt, FX.answer('bot team'), 'the tapestry bot team');
  const ph = ok(a, 'physics');
  sameLines(ph, FX.answer('physics'), 'the tapestry physics');
  const rl = ok(a, 'reading-list');
  assert(rl.concepts.length === 3 && rl.lines.length === 0, `the sample tapestry reading list: three concepts and no line; got ${show({ n: rl.concepts.length, lines: rl.lines.length })}`);
});

test('CI5: a graph padded with thousands of nodes outside the concepts and thousands of elements under the supersets answers the same; every statement opens on ConceptHeader|ListHeader or Superset, and a tapestry\'s adds only look-ups by key', () => {
  needDecl();
  const plain = zoo();
  const b = seedZoo({ padded: true });
  const t = seedTapestries();
  const padded = runOver(b.s, [get('everyone', 'pov=everyone'), get('owner', 'pov=owner')]);
  assert(show(ok(padded.a, 'everyone')) === show(ok(plain.a, 'everyone')), 'the padded graph gives the same answer from everyone');
  assert(show(ok(padded.a, 'owner')) === show(ok(plain.a, 'owner')), 'the padded graph gives the same answer from the owner');

  const log = padded.after.log.slice(padded.before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `only reads run; got ${show(log.filter((e) => e.call !== 'read'))}`);
  const anchored = /^MATCH\s*\(\s*[A-Za-z_][A-Za-z0-9_]*\s*:\s*(ConceptHeader\|ListHeader|ListHeader\|ConceptHeader|ConceptHeader|ListHeader|Superset)\b/;
  const queries = log.map((e) => String(e.query || '').trim());
  const loose = queries.filter((q) => !q.startsWith(POV_PROBE) && !anchored.test(q));
  assert(loose.length === 0,
    `every statement of the whole graph's read opens on ConceptHeader|ListHeader or Superset, never on TapestryNode, Set or NostrUser (${ADR} Decision 1); these don't: ${show(loose)}`);

  const tapRun = runOver(seedTapestriesPadded(t), [get('nip-work', `pov=everyone&tapestry=${t.k('nip-work')}`)]);
  assert(show(ok(tapRun.a, 'nip-work')) === show(ok(plain.tap.a, 'nip-work')), 'the padded tapestry gives the same answer');
  const keyLookup = /^(MATCH\s*\(\s*\w+\s*:\s*TapestryNode\s*\{\s*tapestryKey:\s*\$\w+\s*\}\)|UNWIND\s+\$\w+\s+AS\s+(\w+)\s+MATCH\s*\(\s*\w+\s*:\s*TapestryNode\s*\{\s*(tapestryKey|uuid):\s*\2\s*\}\)|MATCH\s*\(\s*(\w+)\s*:\s*TapestryNode\s*\)[^]*?WHERE\s+\4\.tapestryKey\s+IN\s+\$\w+)/;
  const tlog = tapRun.after.log.slice(tapRun.before.log.length).map((e) => String(e.query || '').trim());
  const tloose = tlog.filter((q) => !q.startsWith(POV_PROBE) && !anchored.test(q) && !keyLookup.test(q));
  assert(tloose.length === 0,
    `a tapestry's read adds only the tapestry's node, its list and its entries looked up by key or uuid (${ADR} Decision 3, readTapestryMembers); these don't: ${show(tloose)}`);
});

/** The tapestry seed with thousands of elements under custom nip's superset and a long chain of sets under it. */
function seedTapestriesPadded(t) {
  const s = JSON.parse(JSON.stringify(t.s));
  const eidOf = (slug) => s.nodes.find((n) => n.props.tapestryKey === t.k(slug)).eid;
  const cn = eidOf('cn-sup');
  let prev = cn;
  for (let i = 0; i < 1500; i++) {
    const e = { eid: s.nextEid++, labels: ['ListItem', 'TapestryNode'], props: { tapestryKey: FX.keyOf(`tap-pad-el:${i}`), name: `pad ${i}` } };
    s.nodes.push(e);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: cn, to: e.eid, props: {} });
    if (i < 200) {
      const st = { eid: s.nextEid++, labels: ['ListItem', 'Set', 'TapestryNode'], props: { tapestryKey: FX.keyOf(`tap-pad-set:${i}`), name: `pad set ${i}` } };
      s.nodes.push(st);
      s.rels.push({ eid: s.nextEid++, type: 'IS_A_SUPERSET_OF', from: prev, to: st.eid, props: {} });
      prev = st.eid;
    }
  }
  return s;
}

test('CI6: read-only and schema-valid, signs nothing; a line keeps its 25 shortest routes and counts the rest; no 64-character hex literal and no Cypher alias set; the description names the three types, nearest, the cap and that nothing is stored', () => {
  needDecl();
  const z = zoo();
  const x = declared();
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(x.result && x.result.schema);
  const answers = [ok(z.a, 'everyone'), ok(z.a, 'owner'), ok(z.tap.a, 'nip-work'), ok(z.tap.a, 'empty'), ok(ownersRead().a, 'whole')];
  for (const d of answers) assert(valid(d), `the answer validates against the declared result schema; errors: ${show(valid.errors)}`);
  assert(show({ nodes: z.after.nodes, rels: z.after.rels }) === show({ nodes: z.before.nodes, rels: z.before.rels }), 'the graph is untouched');
  assert(Array.isArray(z.a.spy) && z.a.spy.length === 0, `nothing signs or touches a key; spy: ${show(z.a.spy)}`);

  // 30 sets between top's superset and bottom's: 30 routes of two steps each.
  const c = builder('cap');
  c.concept('top', 'top');
  c.concept('bottom', 'bottom');
  for (let i = 0; i < 30; i++) {
    c.set(`s${i}`, `between ${String(i).padStart(2, '0')}`);
    c.link('top-sup', 'IS_A_SUPERSET_OF', `s${i}`);
    c.link(`s${i}`, 'IS_A_SUPERSET_OF', 'bottom-sup');
  }
  const capped = ok(runOver(c.s, [get('cap', 'pov=everyone')]).a, 'cap');
  const l = capped.lines.find((y) => y.type === 'SUBSUMES' && y.from === c.k('top') && y.to === c.k('bottom'));
  assert(l && l.routes.length === 25 && l.routesLeftOut === 5, `a line keeps 25 routes and counts the other 5 in routesLeftOut (${ADR} Decision 2); got ${show(l && { routes: l.routes.length, left: l.routesLeftOut })}`);
  const rk = (r) => r.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');
  const allKeys = Array.from({ length: 30 }, (_, i) => rk([{ from: { tapestryKey: c.k('top-sup') }, to: { tapestryKey: c.k(`s${i}`) } }, { from: { tapestryKey: c.k(`s${i}`) }, to: { tapestryKey: c.k('bottom-sup') } }])).sort();
  assert(show(l.routes.map(rk)) === show(allKeys.slice(0, 25)), `routes run by length, then by their keys in order, and the first 25 stay; got ${show(l.routes.map(rk).slice(0, 3))}`);

  for (const file of [DECL, RULE]) {
    assert(fs.existsSync(file), `${path.relative(ROOT, file)} exists (${ADR} Decisions 1 and 2)`);
    const src = fs.readFileSync(file, 'utf8');
    assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${path.relative(ROOT, file)} holds no 64-character hex literal`);
    assert(!/\bAS\s+set\b/i.test(src), `${path.relative(ROOT, file)} spells no Cypher alias set, which the query guard reads as a write`);
  }
  const rule = fs.readFileSync(RULE, 'utf8');
  assert(!/\brequire\s*\(/.test(rule), `_integration.js is a pure function with no require (${ADR} Decision 2)`);
  const prose = [].concat(x.description || []).join(' ');
  for (const w of TYPES) assert(prose.includes(w), `the description names ${w}; got ${show(prose)}`);
  assert(/nearest/i.test(prose) && /tapestry/i.test(prose) && /\b25\b/.test(prose), `the description names the nearest-only rule, the tapestry rule and the cap of 25 routes; got ${show(prose)}`);
  assert(/\b(never|not|nothing)\b[^.]{0,40}\b(stored|stores|written|writes)\b|\bstores nothing\b|\bwrites nothing\b/i.test(prose), `the description says the lines are never stored and nothing is written; got ${show(prose)}`);
});

test('CI7: GRAPH_OPERATIONS_CATALOG.md §1 row and "At a glance" count concept-integration; SKILL.md names `graph concept-integration` under Read; the CLI matches the route', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['tapestry-explorer-concept-headers-only/0001', `Built: \`GET ${ROUTE}\``, '`pov?`', '`tapestry?`', '`concepts`', '`lines`']) {
    assert(row.includes(w), `catalog §1 ${NAME} row names ${w}; got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among Graph reads; ${counted.join('; ')}`);

  const skill = fs.readFileSync(SKILL, 'utf8');
  const readRow = skill.split('\n').find((l) => l.startsWith('| Read |')) || '';
  assert(readRow.includes(`\`graph ${NAME}\``), `SKILL.md jobs table Read row lists \`graph ${NAME}\`; got ${show(readRow)}`);
  const readSection = skill.slice(skill.indexOf('## Read'), skill.indexOf('## Make'));
  assert(readSection.includes(`\`graph ${NAME}\``), `SKILL.md ## Read section describes \`graph ${NAME}\``);

  const { a } = zoo();
  const cmd = a.cmd('cli');
  assert(cmd.code === 0, `CLI graph ${NAME} --pov everyone exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  assert(show(JSON.parse(cmd.stdout)) === show(a.req('everyone').body), 'CLI stdout equals the route\'s body');
  const bad = a.cmd('cli-refusal');
  assert(bad.code === 1 && show(JSON.parse(bad.stdout)) === show(a.req('pov-admin').body), 'a CLI refusal exits 1 and prints the route\'s refusal');
});

/**
 * Review round 1 (CI8): a tapestry from the owner's point of view, and a HAS_INSTANCE that one holding set gives twice.
 * Concepts alpha, beta, gamma and mine are the owner's; hearsay is an unscored outsider's. alpha-sup ─▶ between ─▶ holder
 * and alpha-sup ─▶ gamma-sup ─▶ holder; holder holds beta's header. The tapestry mixed lists mine and hearsay.
 */
function seedRoundOne() {
  const b = builder('r1');
  const { link } = b;
  for (const [slug, name] of [['alpha', 'alpha'], ['beta', 'beta'], ['gamma', 'gamma'], ['mine', 'mine']]) b.concept(slug, name);
  b.concept('hearsay', 'hearsay', { author: OUTSIDER });
  b.set('between', 'between');
  b.set('holder', 'holder');
  link('alpha-sup', 'IS_A_SUPERSET_OF', 'between');
  link('between', 'IS_A_SUPERSET_OF', 'holder');
  link('alpha-sup', 'IS_A_SUPERSET_OF', 'gamma-sup');
  link('gamma-sup', 'IS_A_SUPERSET_OF', 'holder');
  link('holder', 'HAS_ELEMENT', 'beta');
  b.add('user-outsider', ['NostrUser', 'TapestryNode'], { pubkey: OUTSIDER, influence: 0.01 });
  b.add('mixed', ['ListItem', 'TapestryNode'], { name: 'mixed', uuid: `39999:${OWNER}:mixed` });
  const members = [`39998:${OWNER}:mine`, `39998:${OUTSIDER}:hearsay`];
  b.add('mixed-json', ['NostrEventTag', 'TapestryNode'], { type: 'json', value: JSON.stringify({ graph: { nodes: members.map((u) => ({ uuid: u, slug: u.split(':').pop() })) } }), tapestryKey: undefined });
  link('mixed', 'HAS_TAG', 'mixed-json');
  for (const n of b.s.nodes) if (n.props.tapestryKey === undefined) delete n.props.tapestryKey;
  return b;
}

test('CI8: a tapestry from the owner\'s point of view keeps its trusted concepts and counts the listed ones it leaves out; one holding set with a clear route and a blocked one gives HAS_INSTANCE to both concepts above it, each by its clear route', () => {
  needDecl();
  const b = seedRoundOne();
  const { k } = b;
  const { a } = runOver(b.s, [
    get('everyone', 'pov=everyone'),
    get('mixed-everyone', `pov=everyone&tapestry=${k('mixed')}`),
    get('mixed-owner', `pov=owner&tapestry=${k('mixed')}`),
  ]);
  const ev = ok(a, 'mixed-everyone');
  assert(ev.kept === 2 && ev.leftOut === 0 && show(ev.concepts.map((c) => c.name)) === show(['hearsay', 'mine']),
    `from everyone the tapestry keeps both concepts it lists; got ${show({ kept: ev.kept, leftOut: ev.leftOut, names: ev.concepts.map((c) => c.name) })}`);
  const ow = ok(a, 'mixed-owner');
  assert(ow.pov.name === 'owner' && ow.kept === 1 && ow.leftOut === 1 && show(ow.concepts.map((c) => c.name)) === show(['mine']),
    `from the owner's point of view the tapestry keeps mine and counts the listed outsider's hearsay in leftOut (story Deviations: leftOut counts the headers the tapestry's list names that the point of view leaves out); got ${show({ kept: ow.kept, leftOut: ow.leftOut, names: ow.concepts.map((c) => c.name) })}`);

  const whole = ok(a, 'everyone');
  const sup = (slug, name) => `superset for the concept of ${name} (${slug})`;
  const wt = whole.lines.map((l) => lineText(whole, l));
  assert(show(wt) === show([
    `SUBSUMES alpha>gamma p=0 | IS_A_SUPERSET_OF ${sup('alpha-sup', 'alpha')}>${sup('gamma-sup', 'gamma')}`,
    `HAS_INSTANCE alpha>beta p=0 | IS_A_SUPERSET_OF ${sup('alpha-sup', 'alpha')}>between, IS_A_SUPERSET_OF between>holder, HAS_ELEMENT holder>beta`,
    `HAS_INSTANCE gamma>beta p=0 | IS_A_SUPERSET_OF ${sup('gamma-sup', 'gamma')}>holder, HAS_ELEMENT holder>beta`,
  ]), `one holding set: alpha has beta as an instance by its clear route through between alone, and gamma by its own; the route through gamma's superset is not alpha's (${ADR} Decision 2); got ${show(wt)}`);
});

/**
 * CI9's lattice: k levels between top's superset and bottom's, each two sets that join again below:
 * top-sup ─▶ l0, r0 ─▶ j0 ─▶ l1, r1 ─▶ j1 … ─▶ j(k-1) ─▶ bottom-sup, so 2^k routes of 2k + 1 steps. With `holder`, the last
 * join holds holder instead, which holds bottom's header. With `loop`, j(k-5) is also a superset of l3, a loop.
 */
const LATTICE = `
  const RULE = process.argv[1];
  const { k, holder, loop, keys } = JSON.parse(process.argv[2]);
  const { integrationLines } = require(RULE);
  const crypto = require('crypto');
  const keyOf = (t) => { const h = crypto.createHash('md5').update('lat:' + t).digest('hex'); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-8' + h.slice(17, 20) + '-' + h.slice(20, 32); };
  const r = (n) => ({ tapestryKey: keyOf(n), name: n });
  const up = (from, to) => ({ type: 'IS_A_SUPERSET_OF', from: r(from), to: r(to) });
  const upEdges = [];
  let prev = 'top-sup';
  for (let i = 0; i < k; i++) {
    upEdges.push(up(prev, 'l' + i), up(prev, 'r' + i), up('l' + i, 'j' + i), up('r' + i, 'j' + i));
    prev = 'j' + i;
  }
  if (loop) upEdges.push(up('j' + (k - 5), 'l3'));
  const arrivals = [];
  if (holder) { upEdges.push(up(prev, 'holder')); arrivals.push({ type: 'HAS_ELEMENT', from: r('holder'), to: r('bottom') }); }
  else upEdges.push(up(prev, 'bottom-sup'));
  const concepts = [r('bottom'), r('top')];
  const supersetsOf = new Map([[keyOf('top'), [r('top-sup')]], [keyOf('bottom'), [r('bottom-sup')]]]);
  const t0 = process.hrtime.bigint();
  const lines = integrationLines({ concepts, supersetsOf, arrivals, upEdges });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const type = holder ? 'HAS_INSTANCE' : 'SUBSUMES';
  const line = lines.find((l) => l.type === type && l.from === keyOf('top') && l.to === keyOf('bottom'));
  const out = { ms, found: !!line, left: line && line.routesLeftOut, routes: line && line.routes.map((x) => x.map((st) => [st.type, st.from.name, st.to.name])) };
  if (keys) out.keys = Object.fromEntries(['top-sup', 'bottom-sup', 'holder', 'bottom'].concat(Array.from({ length: k }, (_, i) => ['l' + i, 'r' + i, 'j' + i]).flat()).map((n) => [n, keyOf(n)]));
  process.stdout.write(JSON.stringify(out));
`;

function lattice(opts, timeoutMs = 10000) {
  const child = spawnSync(process.execPath, ['-e', LATTICE, RULE, JSON.stringify(opts)], { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 1 << 24 });
  if (child.error && child.error.code === 'ETIMEDOUT') return { timedOut: true };
  if (child.status !== 0) throw new Error(`the lattice run failed: ${String(child.stderr).slice(-600)}`);
  return JSON.parse(child.stdout);
}

/** Every simple route up from `start` to `stop` in a lattice of k levels, top down, by length then by joined keys. */
function allLatticeRoutes(k, keys, holder) {
  const parents = new Map();
  const edge = (from, to) => { if (!parents.has(to)) parents.set(to, []); parents.get(to).push(from); };
  let prev = 'top-sup';
  for (let i = 0; i < k; i++) { edge(prev, `l${i}`); edge(prev, `r${i}`); edge(`l${i}`, `j${i}`); edge(`r${i}`, `j${i}`); prev = `j${i}`; }
  const start = holder ? 'holder' : 'bottom-sup';
  edge(prev, start);
  const out = [];
  const visit = (node, route) => {
    for (const p of parents.get(node) || []) {
      const next = [['IS_A_SUPERSET_OF', p, node], ...route];
      if (p === 'top-sup') out.push(next);
      else visit(p, next);
    }
  };
  visit(start, holder ? [['HAS_ELEMENT', 'holder', 'bottom']] : []);
  const joined = (r) => r.map(([, f, t]) => `${keys[f]}>${keys[t]}`).join('|');
  return out.sort((x, y) => x.length - y.length || (joined(x) < joined(y) ? -1 : joined(x) > joined(y) ? 1 : 0));
}

test('CI9: the route walk\'s work is bounded (Amendment 1): a lattice of 6 levels keeps the same 25 routes and routesLeftOut 39 as a full listing, for SUBSUMES and HAS_INSTANCE; 20 levels answer within 1 s with routesLeftOut 1,048,551; with a loop added, within 1 s and 25 valid routes in order', () => {
  needDecl();
  for (const holder of [false, true]) {
    const six = lattice({ k: 6, holder, keys: true });
    assert(!six.timedOut && six.found, `a lattice of 6 levels gives the line (${holder ? 'HAS_INSTANCE' : 'SUBSUMES'}); got ${show(six)}`);
    const all = allLatticeRoutes(6, six.keys, holder);
    assert(all.length === 64, `the full listing has 64 routes; got ${all.length}`);
    assert(six.left === 39 && show(six.routes) === show(all.slice(0, 25)),
      `${holder ? 'HAS_INSTANCE' : 'SUBSUMES'} over 6 levels keeps the first 25 routes of the full listing in its order and counts the other 39 (${ADR} Amendment 1); got left ${show(six.left)}, first ${show(six.routes && six.routes[0])}`);
  }

  const twenty = lattice({ k: 20 });
  assert(!twenty.timedOut, `a lattice of 20 levels answers within 10 s at all; it did not (${ADR} Amendment 1: the walk visits each node once, and lists only the first 25 routes)`);
  assert(twenty.ms < 1000 && twenty.found && twenty.routes.length === 25 && twenty.left === 1048551,
    `a lattice of 20 levels answers within 1 s, with 25 routes and routesLeftOut 2^20 - 25 = 1,048,551; got ${show({ ms: twenty.ms, routes: twenty.routes && twenty.routes.length, left: twenty.left })}`);

  const looped = lattice({ k: 20, loop: true, keys: true });
  assert(!looped.timedOut, `a lattice of 20 levels with a loop answers within 10 s at all; it did not (${ADR} Amendment 1: a budget of 10,000 steps per start where the walk's nodes loop)`);
  assert(looped.ms < 1000 && looped.found && looped.routes.length === 25 && Number.isInteger(looped.left) && looped.left > 0,
    `with a loop it answers within 1 s, with 25 routes and a whole routesLeftOut above 0; got ${show({ ms: looped.ms, routes: looped.routes && looped.routes.length, left: looped.left })}`);
  const K = looped.keys;
  const joined = (r) => r.map(([, f, t]) => `${K[f]}>${K[t]}`).join('|');
  for (const route of looped.routes) {
    const names = [route[0][1], ...route.map(([, , t]) => t)];
    assert(route[0][1] === 'top-sup' && route[route.length - 1][2] === 'bottom-sup' && route.every((st, i) => i === 0 || st[1] === route[i - 1][2]) && new Set(names).size === names.length,
      `each route runs from top's superset down to bottom's, step to step, never meeting a node twice; got ${show(route)}`);
  }
  const ordered = looped.routes.every((x, i) => i === 0 || looped.routes[i - 1].length < x.length || (looped.routes[i - 1].length === x.length && joined(looped.routes[i - 1]) < joined(x)));
  assert(ordered, 'the routes run by length, then by their keys in order');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, seedZoo, seedTapestries, builder };
