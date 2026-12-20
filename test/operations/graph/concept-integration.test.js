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
 *          (CI1 to CI13)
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
 *   CI10 (review round 2, Amendment 1 revised) one bound for the whole read, each case in a child with a 256 MB heap:
 *        a) 2,000 holding sets under a 20-level lattice with a back edge answer within 1 s, the first 25 routes in order;
 *        b) the same with a self-loop in place of the back edge, routesLeftOut exact and the answer as without it;
 *        c) over 14 levels a self-loop changes nothing, SUBSUMES and HAS_INSTANCE;
 *        d) 30 fixed-seed shuffles of upEdges and arrivals over looped lattices of 12 and 16 levels give one answer
 *   CI11 (review round 2) with a loop routes can use, 8 levels keep the first 25 routes of a full listing of the simple
 *        routes and count the rest exactly, for SUBSUMES and for HAS_INSTANCE from two holding sets
 *   CI12 (review round 2) 50 concepts above a chain of 400 sets and 50 under it: all 2,500 lines, at most 50,000
 *        relationships listed, routes plus routesLeftOut 1 on each line, every route kept whole, the lines served first
 *        keep theirs, within 2 s
 *   CI13 (review round 2) a superset of B reached only by a loop back to itself makes no line; with the loop reaching
 *        B's other superset too, the line is there by that route
 *
 * EXPECTED NOW (pre-implementation): CI1 to CI7 FAIL because src/operations/catalog/graph/concept-integration.js does
 * not exist yet (and CI7 also finds concept-integration absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 *
 * EXPECTED NOW (review round 2, before its fixes): CI10a and CI10b FAIL, the child running out of its 256 MB heap, since
 * the rule walks and lists once for each holding set; CI10c because a self-loop counts as a loop and changes
 * routesLeftOut and the routes kept; CI10d because in a loop the routes kept follow the rows' order; CI12 because every
 * line lists its whole route, over a million relationships. CI11 and CI13 pass, as gaps that pin what the rule does.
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
  assert(!looped.timedOut, `a lattice of 20 levels with a loop answers within 10 s at all; it did not (${ADR} Amendment 1, revised at round 2: the routes found in order by a best-first search, a loop's listing within 10,000 steps for each line, and one budget of 1,000,000 steps for the read)`);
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

// ── Review round 2 (CI10 to CI13): one bound for the whole read, and for the answer (Amendment 1, revised) ──────────

const AMENDED = `${ADR} Amendment 1, revised at round 2`;
const HEAP_MB = 256;
const LIMIT_MS = 10000;
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Round 2's child: runs integrationLines on an input the parent wrote to a file, under the heap the parent starts it
 * with, and times the call alone.
 *   argv[1] the rule's path, argv[2] the input file, argv[3] options:
 *     shuffles  run again that many times with upEdges and arrivals shuffled by a fixed-seed shuffle (mulberry32 from
 *               `seed`), counting the answers that differ from the first
 *     names     give each route as { nodes, steps, chained }: its nodes' names top down, joined by ',', its count of steps,
 *               and whether every step is an IS_A_SUPERSET_OF that starts where the last one ended (CI12, whose answer on
 *               round 2's rule is too large to send whole)
 */
const RULE_RUN = `
  const fs = require('fs');
  const [RULE, FILE, OPTS] = process.argv.slice(1);
  const { integrationLines } = require(RULE);
  const opts = JSON.parse(OPTS);
  const input = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const call = (upEdges, arrivals) => integrationLines({ concepts: input.concepts, supersetsOf: new Map(Object.entries(input.supersetsOf)),
    arrivals, upEdges, enumerations: input.enumerations || [], scope: input.scope });
  const t0 = process.hrtime.bigint();
  const lines = call(input.upEdges, input.arrivals || []);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const out = { ms };
  if (opts.names) {
    out.lines = lines.map((l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut,
      routes: l.routes.map((r) => ({ nodes: [r[0].from.name].concat(r.map((s) => s.to.name)).join(','), steps: r.length,
        chained: r.every((s, i) => s.type === 'IS_A_SUPERSET_OF' && (i === 0 || s.from.tapestryKey === r[i - 1].to.tapestryKey)) })) }));
  } else out.lines = lines;
  if (opts.shuffles) {
    let a = opts.seed >>> 0;
    const rand = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const shuffle = (xs) => { const ys = xs.slice(); for (let i = ys.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = ys[i]; ys[i] = ys[j]; ys[j] = t; } return ys; };
    const first = JSON.stringify(lines);
    const answers = new Set([first]);
    let differ = 0;
    for (let i = 0; i < opts.shuffles; i++) {
      const got = JSON.stringify(call(shuffle(input.upEdges), shuffle(input.arrivals || [])));
      answers.add(got);
      if (got !== first) differ += 1;
    }
    out.shuffled = { differ, distinct: answers.size };
  }
  process.stdout.write(JSON.stringify(out));
`;

/** Run the rule in a child with a heap of HEAP_MB, stopped at LIMIT_MS: its output, or why it gave none. */
function runRule(input, opts = {}) {
  const file = path.join(tmp(`${NAME}-r2-`), 'input.json');
  fs.writeFileSync(file, JSON.stringify(input));
  const child = spawnSync(process.execPath, [`--max-old-space-size=${HEAP_MB}`, '-e', RULE_RUN, RULE, file, JSON.stringify(opts)],
    { encoding: 'utf8', timeout: LIMIT_MS, maxBuffer: 1 << 26 });
  if (child.error && child.error.code === 'ETIMEDOUT') return { timedOut: true };
  const err = String(child.stderr || '');
  if (/heap out of memory|Reached heap limit|Allocation failed/i.test(err)) return { outOfMemory: true, stderr: (err.split('\n').find((x) => /FATAL ERROR|heap out of memory/i.test(x)) || '').trim() };
  if (child.status !== 0 || child.error) return { crashed: true, status: child.status, signal: child.signal, stderr: err.slice(-600) || String(child.error) };
  return JSON.parse(child.stdout);
}

/** The run answered: not stopped at the limit, not out of memory, not crashed. */
function ruleAnswered(where, res) {
  assert(!res.timedOut, `${where} must answer; the child was still working when stopped at ${LIMIT_MS / 1000} s (${AMENDED}: one walk for each concept and kind, and one budget of 1,000,000 steps for the read)`);
  assert(!res.outOfMemory, `${where} must answer within a ${HEAP_MB} MB heap; the child ran out of memory (${AMENDED}: one budget for the read, so the work cannot grow with the starts); ${res.stderr}`);
  assert(!res.crashed, `${where}: the rule's run failed, status ${res.status}, signal ${res.signal}: ${res.stderr}`);
  return res;
}

/** A node of round 2's made-up graphs, keyed from a prefix and its name. */
const refIn = (prefix) => (name) => ({ tapestryKey: FX.keyOf(`${prefix}:${name}`), name });
const isSuperset = (r) => (from, to) => ({ type: 'IS_A_SUPERSET_OF', from: r(from), to: r(to) });
const stepText = (s) => [s.type, s.from.name, s.to.name];
const stepKeys = (s) => `${s.type}:${s.from.tapestryKey}>${s.to.tapestryKey}`;

/**
 * Round 2's lattice, as integrationLines' input: CI9's k levels, top-sup ─▶ l0, r0 ─▶ j0 ─▶ l1, r1 ─▶ j1 … ─▶ j(k-1),
 * between concepts top and bottom.
 *   holders       that many sets under the last join, h0000, h0001 …, each holding bottom's header (HAS_INSTANCE); with
 *                 none, and no holdersUnder, the last join is a superset of bottom-sup (SUBSUMES)
 *   holdersUnder  more sets that hold bottom's header, as [name, the set they are under]
 *   back          [from, to]: one more IS_A_SUPERSET_OF, from a set to one above it, a loop
 *   selfLoop      a set that is a superset of itself
 *   extra         more IS_A_SUPERSET_OF, as [from, to]
 * Every holding set is a leaf: no IS_A_SUPERSET_OF leaves it.
 */
function latticeInput(prefix, { k, holders = 0, holdersUnder = [], back = null, selfLoop = null, extra = [] }) {
  const r = refIn(prefix);
  const up = isSuperset(r);
  const upEdges = [];
  let last = 'top-sup';
  for (let i = 0; i < k; i++) {
    upEdges.push(up(last, `l${i}`), up(last, `r${i}`), up(`l${i}`, `j${i}`), up(`r${i}`, `j${i}`));
    last = `j${i}`;
  }
  for (const [from, to] of extra) upEdges.push(up(from, to));
  if (back) upEdges.push(up(back[0], back[1]));
  if (selfLoop) upEdges.push(up(selfLoop, selfLoop));
  const held = Array.from({ length: holders }, (_, i) => [`h${String(i).padStart(4, '0')}`, last]).concat(holdersUnder);
  const arrivals = [];
  for (const [h, under] of held) {
    upEdges.push(up(under, h));
    arrivals.push({ type: 'HAS_ELEMENT', from: r(h), to: r('bottom') });
  }
  if (!held.length) upEdges.push(up(last, 'bottom-sup'));
  const supersetsOf = { [r('top').tapestryKey]: [r('top-sup')], [r('bottom').tapestryKey]: [r('bottom-sup')] };
  return { r, last, holders: held.map(([h]) => h), input: { concepts: [r('bottom'), r('top')], supersetsOf, arrivals, upEdges } };
}

const lineOf = (res, type, from, to) => (res.lines || []).find((l) => l.type === type && l.from === from && l.to === to);

/**
 * The first n routes of a lattice's HAS_INSTANCE line when every route is one length and no route can use its loop: the
 * smaller key of l(i) and r(i) at every level, then the holding sets in the order of their keys. Decision 1 orders
 * routes by length, then by their keys from the top, so the first routes differ only in their last set.
 */
function firstLatticeRoutes(lat, k, n) {
  const { r } = lat;
  const top = [];
  let last = 'top-sup';
  for (let i = 0; i < k; i++) {
    const pick = r(`l${i}`).tapestryKey < r(`r${i}`).tapestryKey ? `l${i}` : `r${i}`;
    top.push(['IS_A_SUPERSET_OF', last, pick], ['IS_A_SUPERSET_OF', pick, `j${i}`]);
    last = `j${i}`;
  }
  return lat.holders.slice().sort((x, y) => byCode(r(x).tapestryKey, r(y).tapestryKey)).slice(0, n)
    .map((h) => [...top, ['IS_A_SUPERSET_OF', last, h], ['HAS_ELEMENT', h, 'bottom']]);
}

test('CI10a (review round 2, Amendment 1 revised): 2,000 sets that hold bottom\'s header, under a lattice of 20 levels with a back edge, answer within 1 s under a 256 MB heap, with the first 25 routes in order and a whole routesLeftOut', () => {
  needDecl();
  const lat = latticeInput('ci10a', { k: 20, holders: 2000, back: ['j15', 'l3'] });
  const res = ruleAnswered('2,000 holding sets under 20 levels with a back edge', runRule(lat.input));
  assert(res.ms < 1000, `2,000 holding sets under 20 levels with a back edge answer within 1 s (${AMENDED}: one walk for each concept and kind, not one for each start; measured there at 9 ms); took ${Math.round(res.ms)} ms`);
  const line = lineOf(res, 'HAS_INSTANCE', lat.r('top').tapestryKey, lat.r('bottom').tapestryKey);
  assert(line && res.lines.length === 1, `the answer is one line, top HAS_INSTANCE bottom (${ADR} Decision 2); got ${show(res.lines.map((l) => [l.type, l.from, l.to]))}`);
  const want = firstLatticeRoutes(lat, 20, 25);
  const got = line.routes.map((x) => x.map(stepText));
  assert(show(got) === show(want),
    `the line keeps the first 25 routes in the answer's order: the smaller key at every level, then the 25 holding sets with the smallest keys; the back edge j15 → l3 is on no simple route (${AMENDED}: the routes found in order by a best-first search, loop or not); got ${got.length} routes, first difference at ${got.findIndex((x, i) => show(x) !== show(want[i]))}`);
  assert(Number.isInteger(line.routesLeftOut) && line.routesLeftOut > 0 && line.routesLeftOut <= 2000 * 2 ** 20 - 25,
    `routesLeftOut is a whole number above 0, and where a loop lies below no more than the true 2,000 × 2^20 less the 25 kept (${AMENDED}: a lower bound once the listing's 10,000 steps are spent); got ${show(line.routesLeftOut)}`);
});

test('CI10b (review round 2, Amendment 1 revised): the same 2,000 holding sets with a set that is a superset of itself in place of the back edge answer within 1 s under a 256 MB heap; that step is dropped, so routesLeftOut is exact and the answer equals the one without it', () => {
  needDecl();
  const lat = latticeInput('ci10b', { k: 20, holders: 2000, selfLoop: 'j10' });
  const res = ruleAnswered('2,000 holding sets under 20 levels with a self-loop at j10', runRule(lat.input));
  assert(res.ms < 1000, `2,000 holding sets under 20 levels with a self-loop answer within 1 s (${AMENDED}: an IS_A_SUPERSET_OF whose two ends are one node is dropped; measured there at 9 ms); took ${Math.round(res.ms)} ms`);
  const line = lineOf(res, 'HAS_INSTANCE', lat.r('top').tapestryKey, lat.r('bottom').tapestryKey);
  assert(line && res.lines.length === 1, `the answer is one line, top HAS_INSTANCE bottom; got ${show(res.lines.map((l) => [l.type, l.from, l.to]))}`);
  assert(show(line.routes.map((x) => x.map(stepText))) === show(firstLatticeRoutes(lat, 20, 25)),
    `the line keeps the first 25 routes in the answer's order (${ADR} Decision 1); got first ${show(line.routes[0] && line.routes[0].slice(-2).map(stepText))}`);
  assert(line.routesLeftOut === 2000 * 2 ** 20 - 25,
    `with the self-loop dropped no loop lies below, so routesLeftOut is exact: 2,000 × 2^20 less the 25 kept = 2,097,151,975 (${AMENDED}: "Where no loop lies below a line's far ends, it is exact"); got ${show(line.routesLeftOut)}`);
  const plain = ruleAnswered('the same lattice with no self-loop', runRule(latticeInput('ci10b', { k: 20, holders: 2000 }).input));
  assert(show(res.lines) === show(plain.lines), `the answer with the self-loop equals the answer without it (${AMENDED}: "no simple route can use it")`);
});

test('CI10c (review round 2, Amendment 1 revised): a set that is a superset of itself changes nothing: over 14 levels the answer equals the answer without it, for SUBSUMES and for HAS_INSTANCE from three holding sets', () => {
  needDecl();
  for (const holders of [0, 3]) {
    const type = holders ? 'HAS_INSTANCE' : 'SUBSUMES';
    const plainLat = latticeInput('ci10c', { k: 14, holders });
    const plain = ruleAnswered(`${type} over 14 levels`, runRule(plainLat.input));
    const line = lineOf(plain, type, plainLat.r('top').tapestryKey, plainLat.r('bottom').tapestryKey);
    const all = (holders || 1) * 2 ** 14;
    assert(line && line.routes.length === 25 && line.routesLeftOut === all - 25,
      `${type} over 14 levels with no loop keeps 25 routes and counts the other ${all - 25} exactly (${AMENDED}: counts by a sum where no loop lies below); got ${show(line && { routes: line.routes.length, left: line.routesLeftOut })}`);
    const looped = ruleAnswered(`${type} over 14 levels with a self-loop at j10`, runRule(latticeInput('ci10c', { k: 14, holders, selfLoop: 'j10' }).input));
    const loopedLine = lineOf(looped, type, plainLat.r('top').tapestryKey, plainLat.r('bottom').tapestryKey);
    assert(show(looped.lines) === show(plain.lines),
      `${type} over 14 levels: the answer with a self-loop at j10 equals the answer without it (${AMENDED}: "An IS_A_SUPERSET_OF whose two ends are one node is dropped: no simple route can use it"); without it routesLeftOut ${line.routesLeftOut}, with it ${show(loopedLine && loopedLine.routesLeftOut)}${loopedLine && show(loopedLine.routes) !== show(line.routes) ? ', and other routes kept' : ''}`);
  }
});

test('CI10d (review round 2, Amendment 1 revised): the order of the rows changes nothing: 30 shuffles of upEdges and arrivals over looped lattices of 12 and 16 levels each give the first answer', () => {
  needDecl();
  for (const [k, holders] of [[12, 0], [16, 5]]) {
    const type = holders ? 'HAS_INSTANCE' : 'SUBSUMES';
    const lat = latticeInput(`ci10d-${k}`, { k, holders, back: [`j${k - 5}`, 'l3'] });
    const where = `${type} over a lattice of ${k} levels with the back edge j${k - 5} → l3${holders ? ` and ${holders} holding sets` : ''}`;
    const res = ruleAnswered(where, runRule(lat.input, { shuffles: 30, seed: 20261220 }));
    const line = lineOf(res, type, lat.r('top').tapestryKey, lat.r('bottom').tapestryKey);
    assert(line && line.routes.length === 25, `${where}: the line is there with 25 routes; got ${show(line && line.routes.length)}`);
    assert(res.shuffled.differ === 0,
      `${where}: 30 shuffles of the rows must each give the first answer (${AMENDED}: "Each node's steps are taken in key order, so the answer never depends on the order Neo4j returns rows in"); ${res.shuffled.differ} of 30 gave another, ${res.shuffled.distinct} answers in all`);
  }
});

/**
 * Every simple route of a made-up input, listed in full: down from `topSup` to each node of `ends` (a node key → the
 * steps that end a route there), never meeting a node twice and never through another stop, by length, then by joined
 * keys, as Decision 1 orders routes. It takes every IS_A_SUPERSET_OF, back edges too.
 */
function allSimpleRoutes(input, topSup, ends) {
  const children = new Map();
  for (const st of input.upEdges) {
    if (!children.has(st.from.tapestryKey)) children.set(st.from.tapestryKey, []);
    children.get(st.from.tapestryKey).push(st);
  }
  const stops = new Set(Object.values(input.supersetsOf).flat().map((x) => x.tapestryKey));
  const out = [];
  const met = new Set([topSup]);
  const visit = (node, route) => {
    for (const st of children.get(node) || []) {
      const next = st.to.tapestryKey;
      if (met.has(next)) continue;
      const longer = [...route, st];
      if (ends.has(next)) out.push([...longer, ...ends.get(next)]);
      if (stops.has(next)) continue;
      met.add(next);
      visit(next, longer);
      met.delete(next);
    }
  };
  visit(topSup, []);
  const joined = (rt) => rt.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');
  return out.sort((x, y) => x.length - y.length || byCode(joined(x), joined(y)));
}

/**
 * CI11's lattice: CI9's 8 levels, with
 *   a shortcut, top-sup ─▶ j3, so the shortest routes number fewer than 25 and the first 25 hold two lengths;
 *   a loop routes can use, l5 ─▶ r5 and r5 ─▶ l5, so a route may pass l5 then r5, or r5 then l5, one step longer;
 *   CI9's back edge, j3 ─▶ l3, a loop no simple route can use.
 * SUBSUMES: 17 ways to j3 × 2 × 4 × 2 × 2 = 544 routes. HAS_INSTANCE: one holding set under j7 (544 routes) and one under
 * j6 (272), 816 in all.
 */
const CI11_SHAPE = { k: 8, back: ['j3', 'l3'], extra: [['top-sup', 'j3'], ['l5', 'r5'], ['r5', 'l5']] };

test('CI11 (review round 2, Amendment 1 revised): with a loop that routes can use, a lattice of 8 levels keeps the first 25 routes of a full listing of its simple routes and counts the rest exactly, for SUBSUMES and for HAS_INSTANCE from two holding sets', () => {
  needDecl();
  for (const holdersUnder of [[], [['ha', 'j7'], ['hb', 'j6']]]) {
    const type = holdersUnder.length ? 'HAS_INSTANCE' : 'SUBSUMES';
    const lat = latticeInput('ci11', { ...CI11_SHAPE, holdersUnder });
    const { r } = lat;
    const ends = holdersUnder.length ? new Map(lat.input.arrivals.map((a) => [a.from.tapestryKey, [a]])) : new Map([[r('bottom-sup').tapestryKey, []]]);
    const all = allSimpleRoutes(lat.input, r('top-sup').tapestryKey, ends);
    const wantCount = holdersUnder.length ? 816 : 544;
    const first = all.slice(0, 25);
    const usesLoop = (rt) => rt.some((s) => (s.from.name === 'l5' && s.to.name === 'r5') || (s.from.name === 'r5' && s.to.name === 'l5'));
    assert(all.length === wantCount && new Set(first.map((x) => x.length)).size > 1 && first.some(usesLoop),
      `the shape itself: the full listing holds ${wantCount} simple routes, and its first 25 hold two lengths and the loop l5 ↔ r5; got ${all.length}, lengths ${show([...new Set(first.map((x) => x.length))])}`);

    const res = ruleAnswered(`${type} over CI11's looped lattice`, runRule(lat.input));
    const line = lineOf(res, type, r('top').tapestryKey, r('bottom').tapestryKey);
    assert(line, `${type}: top's line to bottom is there; got ${show(res.lines.map((l) => [l.type, l.from, l.to]))}`);
    const got = line.routes.map((x) => x.map(stepKeys).join(' '));
    const want = first.map((x) => x.map(stepKeys).join(' '));
    const at = got.findIndex((x, i) => x !== want[i]);
    assert(got.length === 25 && at === -1,
      `${type}: the line's 25 routes are the full listing's first 25, by length and then by their keys from the top, never meeting a node twice (${AMENDED}: "the routes come out in the answer's order, loop or not"); got ${got.length} routes, first difference at ${at}: ${show(at >= 0 && line.routes[at] && line.routes[at].map(stepText))}, want ${show(at >= 0 && first[at] && first[at].map(stepText))}`);
    assert(line.routesLeftOut === wantCount - 25,
      `${type}: routesLeftOut is exact, the listing's ${wantCount} less the 25 kept = ${wantCount - 25}, since a listing this small finishes within its steps (${AMENDED}: "it is exact if the listing finished within its steps and the budget"); got ${show(line.routesLeftOut)}`);
  }
});

/**
 * CI12's chain: 50 concepts, above 00 to above 49, each superset a parent of c0; the chain c0 ─▶ c1 … ─▶ c399; and 50
 * concepts, below 00 to below 49, each superset a child of c399: 50 + 399 + 50 = 499 IS_A_SUPERSET_OF. Each above
 * concept subsumes each below one by one route of 401 steps.
 */
function chainInput() {
  const r = refIn('ci12');
  const up = isSuperset(r);
  const two = (i) => String(i).padStart(2, '0');
  const concepts = [];
  const supersetsOf = {};
  const upEdges = [];
  for (let i = 0; i < 50; i++) {
    const c = r(`above ${two(i)}`);
    concepts.push(c);
    supersetsOf[c.tapestryKey] = [r(`above ${two(i)} sup`)];
    upEdges.push(up(`above ${two(i)} sup`, 'c0'));
  }
  for (let i = 0; i < 399; i++) upEdges.push(up(`c${i}`, `c${i + 1}`));
  for (let j = 0; j < 50; j++) {
    const c = r(`below ${two(j)}`);
    concepts.push(c);
    supersetsOf[c.tapestryKey] = [r(`below ${two(j)} sup`)];
    upEdges.push(up('c399', `below ${two(j)} sup`));
  }
  return { r, two, input: { concepts, supersetsOf, arrivals: [], upEdges } };
}

test('CI12 (review round 2, Amendment 1 revised): 50 concepts above a chain of 400 sets and 50 under it give all 2,500 SUBSUMES lines and list at most 50,000 relationships; each line\'s routes plus its routesLeftOut make 1; every route kept is the whole 401 steps; the lines served first keep theirs; within 2 s under a 256 MB heap', () => {
  needDecl();
  const { r, two, input } = chainInput();
  assert(input.upEdges.length === 499, `the shape itself: 499 IS_A_SUPERSET_OF; got ${input.upEdges.length}`);
  const res = ruleAnswered('50 concepts above a chain of 400 sets and 50 under it', runRule(input, { names: true }));
  const nameOf = new Map(input.concepts.map((c) => [c.tapestryKey, c.name]));
  const have = new Set(res.lines.filter((l) => l.type === 'SUBSUMES').map((l) => `${nameOf.get(l.from)}|${nameOf.get(l.to)}`));
  const missing = [];
  for (let i = 0; i < 50; i++) for (let j = 0; j < 50; j++) if (!have.has(`above ${two(i)}|below ${two(j)}`)) missing.push(`above ${two(i)} > below ${two(j)}`);
  assert(missing.length === 0 && res.lines.length === 2500,
    `every above concept subsumes every below one, 2,500 lines and no other (${AMENDED}: "Once the budget is spent, a line keeps the routes it got, perhaps none ... it is still in the answer"); ${missing.length} missing, first ${show(missing.slice(0, 3))}; ${res.lines.length} lines in all`);

  const listed = res.lines.reduce((n, l) => n + l.routes.reduce((m, x) => m + x.steps, 0), 0);
  assert(listed <= 50000,
    `the answer lists at most 50,000 relationships across all its routes (${AMENDED}: one budget of 1,000,000 steps for the read, 20 steps for each relationship of a route kept); it listed ${listed.toLocaleString('en-US')}`);
  const uneven = res.lines.filter((l) => l.routes.length + l.routesLeftOut !== 1);
  assert(uneven.length === 0,
    `each line has one route, so its routes kept plus its routesLeftOut make 1 (${AMENDED}: "routesLeftOut ... exact: the sum less the routes kept"); ${uneven.length} lines don't, first ${show(uneven.slice(0, 3).map((l) => ({ from: nameOf.get(l.from), to: nameOf.get(l.to), kept: l.routes.length, left: l.routesLeftOut })))}`);
  const chain = Array.from({ length: 400 }, (_, i) => `c${i}`).join(',');
  const broken = [];
  for (const l of res.lines) {
    const want = `${nameOf.get(l.from)} sup,${chain},${nameOf.get(l.to)} sup`;
    for (const x of l.routes) if (!(x.chained && x.steps === 401 && x.nodes === want)) broken.push({ from: nameOf.get(l.from), to: nameOf.get(l.to), steps: x.steps, chained: x.chained, starts: x.nodes.slice(0, 40) });
  }
  assert(broken.length === 0, `every route kept is the whole route of 401 steps, from the above concept's superset down the chain to the below one's, step to step (${ADR} Decision 1: "A route lists the relationships that make the line, from the top down"); ${broken.length} are not, first ${show(broken.slice(0, 2))}`);

  // Lines are served by their to-concept's place, then type, then their from-concept's place: below 00 from above 00 to
  // above 49, then below 01 … So the lines that keep their route are the first so served, and there is at least one.
  const servedAt = (l) => (input.concepts.findIndex((c) => c.tapestryKey === l.to) - 50) * 50 + input.concepts.findIndex((c) => c.tapestryKey === l.from);
  const kept = res.lines.filter((l) => l.routes.length).map(servedAt).sort((a, b) => a - b);
  assert(kept.length > 0 && kept.every((x, i) => x === i),
    `the lines that keep their route are the first served, by to-concept's place and then from-concept's place, and at least one does (${AMENDED}: "Lines are served by their to-concept's place, then SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR, then their from-concept's place"); ${kept.length} keep theirs, at places ${show(kept.slice(0, 5))}…${show(kept.slice(-3))}`);
  assert(res.ms < 2000, `50 concepts above a chain of 400 sets and 50 under it answer within 2 s (${AMENDED}: measured there at 40 ms); took ${Math.round(res.ms)} ms`);
});

test('CI13 (review round 2, Amendment 1 revised): a superset of B reached only by a loop back to itself makes no line; when the loop also reaches B\'s other superset, A subsumes B by that route', () => {
  needDecl();
  // alpha's superset is s1; beta's are s1 and s2. s1 ─▶ v ─▶ s1, v a plain set; in the twin, v ─▶ s2 too.
  const shape = (twin) => {
    const r = refIn('ci13');
    const up = isSuperset(r);
    const upEdges = [up('s1', 'v'), up('v', 's1')];
    if (twin) upEdges.push(up('v', 's2'));
    const supersetsOf = { [r('alpha').tapestryKey]: [r('s1')], [r('beta').tapestryKey]: [r('s1'), r('s2')] };
    return { r, input: { concepts: [r('alpha'), r('beta')], supersetsOf, arrivals: [], upEdges } };
  };
  const lone = shape(false);
  const none = ruleAnswered('s1 ─▶ v ─▶ s1 alone', runRule(lone.input));
  assert(Array.isArray(none.lines) && none.lines.length === 0,
    `s1, a superset of beta, is reached from beta's starts only by the loop back to itself, so alpha does not subsume beta, and nothing else makes a line (${AMENDED}: "a superset of B reached only by a loop back to itself ... makes no line"); got ${show((none.lines || []).map((l) => [l.type, l.from === lone.r('alpha').tapestryKey ? 'alpha' : 'beta', l.to === lone.r('alpha').tapestryKey ? 'alpha' : 'beta', l.routes.map((x) => x.map(stepText))]))}`);

  const twin = shape(true);
  const { r } = twin;
  const some = ruleAnswered('s1 ─▶ v ─▶ s1 with v ─▶ s2', runRule(twin.input));
  const brief = (l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut,
    routes: l.routes.map((x) => x.map((s) => [s.type, s.from.tapestryKey, s.from.name, s.to.tapestryKey, s.to.name])) });
  const want = [{ type: 'SUBSUMES', from: r('alpha').tapestryKey, to: r('beta').tapestryKey, properties: 0, routesLeftOut: 0,
    routes: [[['IS_A_SUPERSET_OF', r('s1').tapestryKey, 's1', r('v').tapestryKey, 'v'], ['IS_A_SUPERSET_OF', r('v').tapestryKey, 'v', r('s2').tapestryKey, 's2']]] }];
  assert(show((some.lines || []).map(brief)) === show(want),
    `when v is also a parent of s2, alpha subsumes beta by the one simple route s1 → v → s2, and nothing else makes a line (${ADR} Decision 2); got ${show((some.lines || []).map(brief))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, seedZoo, seedTapestries, builder };
