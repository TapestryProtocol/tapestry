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
 *          (CI1 to CI17)
 *   CI17g changed and CI17k added by story test-suite-hermeticity #7
 *          (engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.md, its test plan
 *          beside it, and ADR engineering-team/decisions/test-suite-hermeticity/0005-ci17g-counts-the-search-entries.md)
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
 *   CI12 (review round 2, changed at round 3) 50 concepts above a chain of 400 sets and 50 under it: all 2,500 lines,
 *        at most 50,000 relationships listed, routes plus routesLeftOut 1 on each line, every route kept whole, at least
 *        one line keeps its route, within 2 s; which lines keep theirs follows the shares and is not pinned
 *   CI13 (review round 2) a superset of B reached only by a loop back to itself makes no line; with the loop reaching
 *        B's other superset too, the line is there by that route
 *   CI14 (review round 3, Amendment 1 revised at round 3) on the owner's saved read, each of round 3's three structures
 *        under concepts whose names sort first (a cluster of 9 sets, a 13-level lattice that only leads back, 10
 *        concepts above a looped 20-level lattice and 10 under it) leaves all 244 of the owner's lines as they were,
 *        within 1 s under a 256 MB heap
 *   CI15 (review round 3) a line that keeps no route has a routesLeftOut of at least 1: over CI12's chain, and over it
 *        with a back edge, so a loop lies below
 *   CI16 (review round 3) the gaps seven changes to the rule slipped through:
 *        a) a seeded differential of 1,500 small random graphs against a full listing of the simple routes;
 *        b) a lattice of 54 levels holds routesLeftOut at 2^53 - 1, one of 52 counts exactly;
 *        c) a 20-level lattice that only leads back answers within 1 s under a 256 MB heap
 *   CI17 (review round 4, Amendment 1 revised at round 4) the share pinned, and the direct routes bounded:
 *        a) the line floors: on the owner's saved read, one added concept over a 9-set cluster that only leads back,
 *           above custom nip and then above dog, leaves every owner line as it was;
 *        b) to e) on a small budget given for the test (integrationLines' second argument, { stepBudget }), every line's
 *           routes and routesLeftOut worked out by hand: the concept floors and the concepts' order (b), the line floors
 *           and the lines' order (c), the charge cap (d), the check before a search and the stop after it fails (e);
 *        f) 3,000 concepts sharing a superset that enumerates 30 properties list at most 50,000 relationships, their
 *           target served first and last;
 *        g) 2,000 lines over one far end with 20,000 children add at most the budget plus 2 for each line in search
 *           entries, and at least SA and its 20,000 children for each line that keeps a route, under a 256 MB heap
 *           (until test-suite-hermeticity #7, within 1 s);
 *        h) 3,000 concepts sharing a superset that enumerates 3,000 properties answer within 1 s under a 256 MB heap;
 *        i) direct routes are a full listing's, over one superset and several, out of key order and duplicated
 *   CI17j (review round 5) two concepts whose values come from the same two supersets each keep their own routes and
 *        properties: what is put in order once for a set of supersets is put in order for one value target only
 *   CI17k (test-suite-hermeticity #7) the search entries CI17g reads, counted by hand on CI17d's graph, on a budget of
 *        81 and the default; passing counts changes no answer
 *
 * EXPECTED NOW (pre-implementation): CI1 to CI7 FAIL because src/operations/catalog/graph/concept-integration.js does
 * not exist yet (and CI7 also finds concept-integration absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 *
 * EXPECTED NOW (review round 2, before its fixes): CI10a and CI10b FAIL, the child running out of its 256 MB heap, since
 * the rule walks and lists once for each holding set; CI10c because a self-loop counts as a loop and changes
 * routesLeftOut and the routes kept; CI10d because in a loop the routes kept follow the rows' order; CI12 because every
 * line lists its whole route, over a million relationships. CI11 and CI13 pass, as gaps that pin what the rule does.
 *
 * EXPECTED NOW (review round 3, before its fixes): CI14 FAILS, each structure leaving every one of the owner's 244 lines
 * with no route, since one budget is served first come, first served; CI15 because, over the chain with a back edge, a
 * line served past the budget answers no route and a routesLeftOut of 0. CI12 (changed), CI15's chain with no loop and
 * CI16 pass, as gaps that pin what the rule does: CI16 fails on each of the seven changes round 3 named.
 *
 * EXPECTED NOW (review round 4, before its fixes): CI17b to CI17e FAIL, since round 4's rule takes no second argument,
 * so on the budgets worked out by hand every line keeps all its routes; CI17h because the child runs out of its 256 MB
 * heap, each of the 3,000 lines building all 3,000 of its direct routes. CI17a, CI17f, CI17g and CI17i pass, as gaps
 * that pin what the rule does: between them CI17 fails on each change to the share and to the direct routes the plan
 * lists.
 *
 * EXPECTED NOW (review round 5): CI17j passes, as a gap that pins what the rule does; it fails if the routes and
 * properties put in order for a set of supersets are kept for every value target rather than for one.
 *
 * EXPECTED NOW (test-suite-hermeticity #7, before its fix): CI17g and CI17k FAIL, since the rule counts no search
 * entries into its second argument's `counts`; every other check passes, CI17k's answers with counts among them.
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
const REVISED = `${ADR} Amendment 1, revised at round 3`;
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
 *     keys      give each route as its steps' keys, `from>to` joined by '|' (CI17's large answers)
 *     counts    pass the first call a fresh `counts` object as the second argument, { counts }, and give back the search
 *               entries the rule counted into it as `searchEntries`, null if it counted none (CI17g; story
 *               test-suite-hermeticity #7, ADR test-suite-hermeticity/0005)
 *     countsAtMost  with counts: stop the read as soon as the rule counts past this many, giving back the count it
 *               reached, `stoppedPast: true` and no lines; a rule that ran on would take the child to its 10 s stop
 *               before it gave a count (ADR test-suite-hermeticity/0005 Amendment 1)
 */
const RULE_RUN = `
  const fs = require('fs');
  const [RULE, FILE, OPTS] = process.argv.slice(1);
  const { integrationLines } = require(RULE);
  const opts = JSON.parse(OPTS);
  const input = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const call = (upEdges, arrivals, second) => integrationLines({ concepts: input.concepts, supersetsOf: new Map(Object.entries(input.supersetsOf)),
    arrivals, upEdges, enumerations: input.enumerations || [], scope: input.scope }, second);
  const PAST = new Error('counted past countsAtMost');
  let counted;
  const counts = opts.counts ? Object.defineProperty({}, 'searchEntries', { enumerable: true,
    get: () => counted,
    set: (v) => { counted = v; if (opts.countsAtMost != null && v > opts.countsAtMost) throw PAST; } }) : null;
  const t0 = process.hrtime.bigint();
  let lines;
  try {
    lines = call(input.upEdges, input.arrivals || [], counts ? { counts } : undefined);
  } catch (e) {
    if (e !== PAST) throw e;
    process.stdout.write(JSON.stringify({ ms: Number(process.hrtime.bigint() - t0) / 1e6, searchEntries: counted, stoppedPast: true, lines: null }));
    process.exit(0);
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const out = { ms };
  if (counts) out.searchEntries = Number.isFinite(counted) ? counted : null;
  if (opts.names) {
    out.lines = lines.map((l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut,
      routes: l.routes.map((r) => ({ nodes: [r[0].from.name].concat(r.map((s) => s.to.name)).join(','), steps: r.length,
        chained: r.every((s, i) => s.type === 'IS_A_SUPERSET_OF' && (i === 0 || s.from.tapestryKey === r[i - 1].to.tapestryKey)) })) }));
  } else if (opts.keys) {
    out.lines = lines.map((l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut,
      routes: l.routes.map((r) => r.map((s) => s.from.tapestryKey + '>' + s.to.tapestryKey).join('|')) }));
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
 * concept subsumes each below one by one route of 401 steps. With `back` ([from, to], CI15), one more IS_A_SUPERSET_OF
 * from a set of the chain to one above it: a loop below every above concept's superset that no simple route can use, so
 * each line still has one route.
 */
function chainInput({ back = null } = {}) {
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
  if (back) upEdges.push(up(back[0], back[1]));
  for (let j = 0; j < 50; j++) {
    const c = r(`below ${two(j)}`);
    concepts.push(c);
    supersetsOf[c.tapestryKey] = [r(`below ${two(j)} sup`)];
    upEdges.push(up('c399', `below ${two(j)} sup`));
  }
  return { r, two, input: { concepts, supersetsOf, arrivals: [], upEdges } };
}

test('CI12 (review round 2, Amendment 1 revised; changed at round 3): 50 concepts above a chain of 400 sets and 50 under it give all 2,500 SUBSUMES lines and list at most 50,000 relationships; each line\'s routes plus its routesLeftOut make 1; every route kept is the whole 401 steps; at least one line keeps its route; within 2 s under a 256 MB heap', () => {
  needDecl();
  const { r, two, input } = chainInput();
  assert(input.upEdges.length === 499, `the shape itself: 499 IS_A_SUPERSET_OF; got ${input.upEdges.length}`);
  const res = ruleAnswered('50 concepts above a chain of 400 sets and 50 under it', runRule(input, { names: true }));
  const nameOf = new Map(input.concepts.map((c) => [c.tapestryKey, c.name]));
  const have = new Set(res.lines.filter((l) => l.type === 'SUBSUMES').map((l) => `${nameOf.get(l.from)}|${nameOf.get(l.to)}`));
  const missing = [];
  for (let i = 0; i < 50; i++) for (let j = 0; j < 50; j++) if (!have.has(`above ${two(i)}|below ${two(j)}`)) missing.push(`above ${two(i)} > below ${two(j)}`);
  assert(missing.length === 0 && res.lines.length === 2500,
    `every above concept subsumes every below one, 2,500 lines and no other (${REVISED}: "Its routes are still the first in order, and it is in the answer even with none"); ${missing.length} missing, first ${show(missing.slice(0, 3))}; ${res.lines.length} lines in all`);

  const listed = res.lines.reduce((n, l) => n + l.routes.reduce((m, x) => m + x.steps, 0), 0);
  assert(listed <= 50000,
    `the answer lists at most 50,000 relationships across all its routes (${REVISED}: "20 steps for each relationship of a route kept. So the answer lists at most 50,000 relationships"); it listed ${listed.toLocaleString('en-US')}`);
  const uneven = res.lines.filter((l) => l.routes.length + l.routesLeftOut !== 1);
  assert(uneven.length === 0,
    `each line has one route, so its routes kept plus its routesLeftOut make 1 (${REVISED}: "Where no loop lies below a line's far ends, it is exact: the sum less the routes kept"); ${uneven.length} lines don't, first ${show(uneven.slice(0, 3).map((l) => ({ from: nameOf.get(l.from), to: nameOf.get(l.to), kept: l.routes.length, left: l.routesLeftOut })))}`);
  const chain = Array.from({ length: 400 }, (_, i) => `c${i}`).join(',');
  const broken = [];
  for (const l of res.lines) {
    const want = `${nameOf.get(l.from)} sup,${chain},${nameOf.get(l.to)} sup`;
    for (const x of l.routes) if (!(x.chained && x.steps === 401 && x.nodes === want)) broken.push({ from: nameOf.get(l.from), to: nameOf.get(l.to), steps: x.steps, chained: x.chained, starts: x.nodes.slice(0, 40) });
  }
  assert(broken.length === 0, `every route kept is the whole route of 401 steps, from the above concept's superset down the chain to the below one's, step to step (${ADR} Decision 1: "A route lists the relationships that make the line, from the top down"); ${broken.length} are not, first ${show(broken.slice(0, 2))}`);

  // Which lines keep their route follows the shares of the budget (revised at round 3), so it is not pinned here; at
  // least one does.
  const kept = res.lines.filter((l) => l.routes.length).length;
  assert(kept > 0,
    `at least one line keeps its route (${REVISED}: "A concept or line served early can take much of what is left when it needs it"); none does`);
  assert(res.ms < 2000, `50 concepts above a chain of 400 sets and 50 under it answer within 2 s (${REVISED}: measured there at 79 ms); took ${Math.round(res.ms)} ms`);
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

// ── Review round 3 (CI14 to CI16): the budget shared fairly, and the gaps seven changes to the rule slipped through ──

/**
 * The owner's saved read as integrationLines takes it, rebuilt from the fixture's answer as round 3's reviewer rebuilt
 * it: each concept with its own superset, and each relationship of each route as a row of statement 3, 4 or 5. From it
 * the rule gives back the saved read's 244 lines, routes and all.
 */
function ownersRuleInput() {
  const answer = FX.answer('whole');
  const supOf = FX.supersetNames();
  const concepts = answer.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }));
  const supersetsOf = {};
  for (const c of concepts) supersetsOf[c.tapestryKey] = [{ tapestryKey: FX.nodeKey(supOf.get(c.name)), name: supOf.get(c.name) }];
  const upEdges = [];
  const arrivals = [];
  const enumerations = [];
  const seen = new Set();
  for (const l of answer.lines) {
    for (const route of l.routes) {
      for (const st of route) {
        const id = `${st.type}|${st.from.tapestryKey}|${st.to.tapestryKey}|${l.to}`;
        if (seen.has(id)) continue;
        seen.add(id);
        if (st.type === 'IS_A_SUPERSET_OF') upEdges.push(st);
        else if (st.type === 'HAS_ELEMENT') arrivals.push(st);
        else enumerations.push({ concept: l.to, step: st });
      }
    }
  }
  return { answer, input: { concepts, supersetsOf, arrivals, upEdges, enumerations } };
}

/**
 * Round 3's structures, each a few dozen IS_A_SUPERSET_OF that anyone may publish, under concepts named "0 …", which
 * sort before every concept of the owner's:
 *   cluster  concepts 0 x and 0 y, SY ─▶ P ─▶ SX, and 9 sets k0 … k8, each a child and a parent of P and of every other:
 *            2 + 18 + 72 = 92
 *   lattice  0 x and 0 y, SY ─▶ P ─▶ SX, and `levels` levels of a lattice under P (P ─▶ l0, r0 ─▶ j0 ─▶ l1, r1 …) whose
 *            last join leads back only to P: 2 + 4 × levels + 1, 55 at 13 levels
 *   grid     a looped 20-level lattice, G ─▶ gl0, gr0 ─▶ gj0 … ─▶ gj19 with the back edge gj15 ─▶ gl3, and 10 concepts
 *            above it (0 a000 to 0 a009, SA(i) ─▶ G) and 10 under it (0 b000 to 0 b009, gj19 ─▶ SB(i)): 80 + 1 + 20 = 101
 * In the first two, 0 y SUBSUMES 0 x by one route, and every other way down from P runs back through P, so a search for
 * a second route walks dead ends. In the grid, a loop lies below each of the 100 lines.
 */
function roundThreeStructure(kind, { levels = 13 } = {}) {
  const r = refIn(`ci14-${kind}`);
  const up = isSuperset(r);
  const concepts = [];
  const supersetsOf = {};
  const upEdges = [];
  const concept = (name, sup) => { const c = r(name); concepts.push(c); supersetsOf[c.tapestryKey] = [r(sup)]; };
  if (kind === 'grid') {
    let last = 'G';
    for (let i = 0; i < 20; i++) {
      upEdges.push(up(last, `gl${i}`), up(last, `gr${i}`), up(`gl${i}`, `gj${i}`), up(`gr${i}`, `gj${i}`));
      last = `gj${i}`;
    }
    upEdges.push(up('gj15', 'gl3'));
    for (let i = 0; i < 10; i++) {
      const n = String(i).padStart(3, '0');
      concept(`0 a${n}`, `SA${i}`);
      concept(`0 b${n}`, `SB${i}`);
      upEdges.push(up(`SA${i}`, 'G'), up(last, `SB${i}`));
    }
    concepts.sort(FX.nameOrder);
  } else {
    concept('0 x', 'SX');
    concept('0 y', 'SY');
    upEdges.push(up('SY', 'P'), up('P', 'SX'));
    if (kind === 'cluster') {
      for (let i = 0; i < 9; i++) {
        upEdges.push(up('P', `k${i}`), up(`k${i}`, 'P'));
        for (let j = 0; j < 9; j++) if (i !== j) upEdges.push(up(`k${i}`, `k${j}`));
      }
    } else {
      let last = 'P';
      for (let i = 0; i < levels; i++) {
        upEdges.push(up(last, `l${i}`), up(last, `r${i}`), up(`l${i}`, `j${i}`), up(`r${i}`, `j${i}`));
        last = `j${i}`;
      }
      upEdges.push(up(last, 'P'));
    }
  }
  return { r, concepts, supersetsOf, upEdges };
}

test('CI14 (review round 3, Amendment 1 revised at round 3): on the owner\'s saved read, each of round 3\'s three structures under concepts whose names sort first (a cluster of 9 sets that only leads back, a 13-level lattice that only leads back, 10 concepts above a looped 20-level lattice and 10 under it) leaves every one of the owner\'s 244 lines as it was, its routes and its routesLeftOut, within 1 s under a 256 MB heap', () => {
  needDecl();
  const { answer, input } = ownersRuleInput();
  const plain = ruleAnswered('the owner\'s saved read', runRule(input));
  assert(plain.lines.length === 244 && show(plain.lines) === show(answer.lines),
    `the shape itself: the owner's saved read, rebuilt as the rule's input, gives back its 244 lines, routes and all, as CI4 has them; got ${plain.lines.length} lines`);
  const owners = new Set(input.concepts.map((c) => c.tapestryKey));
  const problems = [];
  for (const [kind, size] of [['cluster', 92], ['lattice', 55], ['grid', 101]]) {
    const st = roundThreeStructure(kind);
    assert(st.upEdges.length === size, `the shape itself: the ${kind} is ${size} IS_A_SUPERSET_OF; got ${st.upEdges.length}`);
    const concepts = [...st.concepts, ...input.concepts].sort(FX.nameOrder);
    assert(concepts.slice(0, st.concepts.length).every((c) => !owners.has(c.tapestryKey)),
      `the shape itself: the ${kind}'s concepts sort before every one of the owner's`);
    const where = `the owner's saved read with the ${kind} (${size} relationships)`;
    const res = ruleAnswered(where, runRule({ ...input, concepts, supersetsOf: { ...input.supersetsOf, ...st.supersetsOf }, upEdges: [...input.upEdges, ...st.upEdges] }));

    // The structure's own lines are drawn, so the read took it in.
    const theirs = res.lines.filter((l) => !owners.has(l.from) || !owners.has(l.to));
    const wantTheirs = kind === 'grid' ? 100 : 1;
    assert(theirs.length === wantTheirs && theirs.every((l) => l.type === 'SUBSUMES' && !owners.has(l.from) && !owners.has(l.to)),
      `${where}: the structure's own lines are drawn, ${kind === 'grid' ? 'each of 0 a000 to 0 a009 SUBSUMES each of 0 b000 to 0 b009' : '0 y SUBSUMES 0 x'}, and none joins it to the owner's concepts; got ${theirs.length}: ${show(theirs.slice(0, 3).map((l) => [l.type, l.from, l.to]))}`);

    // Each structure is checked, and every one that fails is named.
    const mine = res.lines.filter((l) => owners.has(l.from) && owners.has(l.to));
    const changed = mine.filter((l, i) => show(l) !== show(plain.lines[i]));
    const empty = mine.filter((l) => l.routes.length === 0);
    if (mine.length !== 244 || changed.length) {
      const was = changed[0] && plain.lines[mine.indexOf(changed[0])];
      problems.push(`${where}: ${mine.length} of the owner's lines, ${changed.length} changed, ${empty.length} with no route; first changed ${show(changed[0] && { type: changed[0].type, routes: changed[0].routes.length, routesLeftOut: changed[0].routesLeftOut, was: was && { routes: was.routes.length, routesLeftOut: was.routesLeftOut } })}`);
    }
    if (!(res.ms < 1000)) problems.push(`${where}: took ${Math.round(res.ms)} ms, past 1 s (measured there at 10 to 22 ms)`);
  }
  assert(problems.length === 0,
    `each of the owner's 244 lines keeps the routes and the routesLeftOut it has without the structure, and each read answers within 1 s (${REVISED}: "On the owner's saved read, each structure round 3 found, under concepts whose names sort first, leaves all 244 of the owner's lines as they were"); ${problems.join(' | ')}`);
});

test('CI15 (review round 3, Amendment 1 revised at round 3): a line that keeps no route has a routesLeftOut of at least 1, over CI12\'s chain, where no loop lies below the lines\' far ends, and over the same chain with a back edge, where one does; each line\'s routes kept plus its routesLeftOut make its one route', () => {
  needDecl();
  for (const back of [null, ['c300', 'c100']]) {
    const { input } = chainInput({ back });
    const where = back ? 'CI12\'s chain with the back edge c300 → c100, a loop below every line\'s far end' : 'CI12\'s chain, with no loop';
    assert(input.upEdges.length === (back ? 500 : 499), `the shape itself: ${where} is ${back ? 500 : 499} IS_A_SUPERSET_OF; got ${input.upEdges.length}`);
    const res = ruleAnswered(where, runRule(input, { names: true }));
    assert(res.lines.length === 2500, `${where}: all 2,500 SUBSUMES lines are in the answer (${REVISED}: "it is in the answer even with none"); got ${res.lines.length}`);
    assert(res.lines.every((l) => l.routes.every((x) => x.chained && x.steps === 401)),
      `${where}: every route kept is the whole route of 401 steps, which never uses the back edge (${ADR} Decision 2: each route a simple path)`);
    const none = res.lines.filter((l) => l.routes.length === 0);
    assert(none.length > 0,
      `the shape itself: ${where} asks more than the budget pays for, so some lines keep no route (${REVISED}: "A line can still end with no route when its part is too small for its shortest route"); every line kept its route`);
    const zero = none.filter((l) => !(Number.isInteger(l.routesLeftOut) && l.routesLeftOut >= 1));
    assert(zero.length === 0,
      `${where}: a line that keeps no route has a routesLeftOut of at least 1 (${REVISED}: "A line has at least one route, so one that keeps none has a routesLeftOut of at least 1"); ${zero.length} of the ${none.length} lines with no route answer ${show([...new Set(zero.map((l) => l.routesLeftOut))])}`);
    const off = res.lines.filter((l) => l.routes.length + l.routesLeftOut !== 1);
    assert(off.length === 0,
      `${where}: each line has one route, so its routes kept plus its routesLeftOut make 1: exact with no loop below, and with one a lower bound that never passes the routes not kept, yet at least 1 when none is kept (${REVISED}, the bullet routesLeftOut); ${off.length} lines don't, first ${show(off.slice(0, 3).map((l) => ({ kept: l.routes.length, left: l.routesLeftOut })))}`);
  }
});

/**
 * CI16's reference: every simple route of a made-up input, listed in full, and the answer Decision 2 makes of them; round
 * 1's rule, which listed every route, written afresh. SUBSUMES goes up from each superset of B, and HAS_INSTANCE from
 * each node that holds B's header, a stop that holds it giving its line directly. Each route is a simple path that goes
 * no further up once it reaches a stop, and a HAS_INSTANCE route never meets B's header above its holding set.
 * PROVIDES_VALUES_FOR takes each ENUMERATES. Lines run in their order, and routes by length, then by their keys; the
 * first 25 stay, and the rest are counted. `work` counts the steps it looked at. CI11's allSimpleRoutes lists one
 * superset's routes to fixed ends; this needs every stop, holding sets that are stops, the bar on B's header and the
 * lines' order, so it stands apart.
 */
function fullListing({ concepts, supersetsOf, arrivals = [], upEdges = [], enumerations = [], scope }) {
  const at = new Map(concepts.map((c, i) => [c.tapestryKey, i]));
  const inScope = new Set((scope || [...at.keys()]).filter((k) => at.has(k)));
  const stops = new Map();
  for (const c of inScope) {
    for (const s of supersetsOf[c] || []) {
      if (!stops.has(s.tapestryKey)) stops.set(s.tapestryKey, new Set());
      stops.get(s.tapestryKey).add(c);
    }
  }
  const parents = new Map();
  const seen = new Set();
  for (const st of upEdges) {
    const id = `${st.from.tapestryKey}>${st.to.tapestryKey}`;
    if (seen.has(id)) continue;
    seen.add(id);
    if (!parents.has(st.to.tapestryKey)) parents.set(st.to.tapestryKey, []);
    parents.get(st.to.tapestryKey).push(st);
  }
  const lines = new Map();
  const add = (type, a, b, route) => {
    const id = `${type}|${a}|${b}`;
    if (!lines.has(id)) lines.set(id, { type, from: a, to: b, routes: new Map(), props: new Set() });
    lines.get(id).routes.set(routeKeyOf(route), route);
    return lines.get(id);
  };
  let work = 0;
  // Up from `start`, a simple path that never meets a node of `met`; a stop ends the route and is handed to `reach`.
  const up = (start, tail, met, reach) => {
    const visit = (node, route) => {
      for (const st of parents.get(node) || []) {
        work += 1;
        const above = st.from.tapestryKey;
        if (met.has(above)) continue;
        const next = [st, ...route];
        if (stops.has(above)) { reach(above, next); continue; }
        met.add(above);
        visit(above, next);
        met.delete(above);
      }
    };
    visit(start, tail);
  };
  for (const b of inScope) {
    for (const s of supersetsOf[b] || []) {
      up(s.tapestryKey, [], new Set([s.tapestryKey]), (stop, route) => { for (const a of stops.get(stop)) if (a !== b) add('SUBSUMES', a, b, route); });
    }
  }
  for (const st of arrivals) {
    const b = st.to.tapestryKey;
    const holder = st.from.tapestryKey;
    if (!inScope.has(b)) continue;
    if (stops.has(holder)) {
      for (const a of stops.get(holder)) add('HAS_INSTANCE', a, b, [st]);
      continue;
    }
    up(holder, [st], new Set([holder, b]), (stop, route) => { for (const a of stops.get(stop)) add('HAS_INSTANCE', a, b, route); });
  }
  for (const { concept: b, step } of enumerations) {
    if (!inScope.has(b)) continue;
    for (const a of stops.get(step.from.tapestryKey) || []) {
      const l = add('PROVIDES_VALUES_FOR', a, b, [step]);
      if (step.toKind === 'property') l.props.add(step.to.tapestryKey);
    }
  }
  const out = [...lines.values()]
    .filter((l) => !(l.type === 'PROVIDES_VALUES_FOR' && l.from === l.to && l.props.size === 0))
    .sort((p, q) => at.get(p.from) - at.get(q.from) || TYPES.indexOf(p.type) - TYPES.indexOf(q.type) || at.get(p.to) - at.get(q.to))
    .map((l) => {
      const routes = [...l.routes.values()].sort((x, y) => x.length - y.length || byCode(routeKeyOf(x), routeKeyOf(y)));
      return { type: l.type, from: l.from, to: l.to, properties: l.type === 'PROVIDES_VALUES_FOR' ? l.props.size : 0,
        routesLeftOut: Math.max(0, routes.length - 25), routes: routes.slice(0, 25).map(routeKeyOf), all: routes.length };
    });
  return { lines: out, work, stops };
}

const routeKeyOf = (route) => route.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');

/**
 * The most steps any line's listing of loops could take on an input: from every stop, a plain depth-first listing down
 * the IS_A_SUPERSET_OF, never past another stop, each step looked at counted, one back onto the route too. CI16a keeps
 * only inputs where this stays far under the listing's 10,000 steps for each line, so every routesLeftOut is exact.
 */
function listingSize({ upEdges }, stops, cap) {
  const children = new Map();
  const seen = new Set();
  for (const st of upEdges) {
    const f = st.from.tapestryKey;
    const t = st.to.tapestryKey;
    if (f === t || seen.has(`${f}>${t}`)) continue;
    seen.add(`${f}>${t}`);
    if (!children.has(f)) children.set(f, []);
    children.get(f).push(t);
  }
  let n = 0;
  const on = new Set();
  const visit = (node) => {
    for (const c of children.get(node) || []) {
      n += 1;
      if (n > cap) return;
      if (on.has(c) || stops.has(c)) continue;
      on.add(c);
      visit(c);
      on.delete(c);
      if (n > cap) return;
    }
  };
  for (const s of stops.keys()) {
    on.clear();
    on.add(s);
    visit(s);
    if (n > cap) break;
  }
  return n;
}

/** Whether the IS_A_SUPERSET_OF of an input hold a loop, a self-loop apart. */
function hasLoop(upEdges) {
  const children = new Map();
  for (const st of upEdges) {
    if (st.from.tapestryKey === st.to.tapestryKey) continue;
    if (!children.has(st.from.tapestryKey)) children.set(st.from.tapestryKey, []);
    children.get(st.from.tapestryKey).push(st.to.tapestryKey);
  }
  const state = new Map();
  const visit = (n) => {
    state.set(n, 1);
    for (const c of children.get(n) || []) {
      if (state.get(c) === 1) return true;
      if (!state.get(c) && visit(c)) return true;
    }
    state.set(n, 2);
    return false;
  };
  return [...children.keys()].some((n) => !state.get(n) && visit(n));
}

/** Whether `to` lies under `from` through IS_A_SUPERSET_OF. */
function lies(upEdges, from, to) {
  const children = new Map();
  for (const st of upEdges) {
    if (!children.has(st.from.tapestryKey)) children.set(st.from.tapestryKey, []);
    children.get(st.from.tapestryKey).push(st.to.tapestryKey);
  }
  const met = new Set([from]);
  const stack = [from];
  while (stack.length) {
    for (const c of children.get(stack.pop()) || []) {
      if (c === to) return true;
      if (!met.has(c)) { met.add(c); stack.push(c); }
    }
  }
  return false;
}

/** mulberry32: a seeded random number in [0, 1). */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One small random input for CI16a, keyed by its number: 2 to 5 concepts, each with a superset, some with a second or
 * one shared with another; 2 to 6 sets; and sometimes a concept header among them, in the class threads. In 4 cases of
 * 10, layers of 2 or 3 sets run from one superset down to another, so a line has many routes, of one length or two,
 * with a back edge in 6 of those 10, a loop. Otherwise the IS_A_SUPERSET_OF run one way at random, with a back edge or
 * two in 6 cases of 10. Then: a self-loop and a repeated row now and then; holding sets, some of them stops and some low
 * in the layers, one perhaps on a loop; a set under another that holds the same header, so a route passes through one
 * holding set to another; B's header above a set that holds B, with a node above it; a header that holds itself; a few
 * ENUMERATES; and sometimes a scope that leaves concepts out.
 */
function randomInput(rand, i) {
  const ri = (n) => Math.floor(rand() * n);
  const pick = (xs) => xs[ri(xs.length)];
  const r = (name) => ({ tapestryKey: FX.keyOf(`ci16:${i}:${name}`), name });
  const concepts = Array.from({ length: 2 + ri(4) }, (_, j) => r(`c${j}`));
  const supersetsOf = {};
  const give = (c, s) => {
    const list = supersetsOf[c.tapestryKey] || (supersetsOf[c.tapestryKey] = []);
    if (!list.some((x) => x.tapestryKey === s.tapestryKey)) list.push(s);
  };
  const sups = [];
  for (const [j, c] of concepts.entries()) { const s = r(`S${j}`); sups.push(s); give(c, s); }
  for (const c of concepts) {
    if (rand() < 0.2) { const s = r(`S${sups.length}`); sups.push(s); give(c, s); }
    if (rand() < 0.15) give(c, pick(sups));
  }
  const sets = Array.from({ length: 2 + ri(5) }, (_, j) => r(`s${j}`));
  const thread = [...sups, ...sets];
  if (rand() < 0.35) { thread.push(pick(concepts)); if (rand() < 0.4) thread.push(pick(concepts)); }
  const upEdges = [];
  const up = (a, b) => upEdges.push({ type: 'IS_A_SUPERSET_OF', from: a, to: b });
  const layered = rand() < 0.4;
  let layers = null;
  if (layered) {
    const top = pick(sups);
    const bottom = pick(sups.filter((s) => s !== top).concat(sets.slice(0, 1)));
    layers = [[top]];
    for (let l = 0, L = 3 + ri(3); l < L; l++) layers.push(Array.from({ length: 2 + ri(2) }, (_, j) => r(`L${l}.${j}`)));
    layers.push([bottom]);
    for (const layer of layers.slice(1, -1)) sets.push(...layer);
    for (let l = 0; l + 1 < layers.length; l++) for (const a of layers[l]) for (const b of layers[l + 1]) if (rand() < 0.85) up(a, b);
    for (let l = 0; l + 2 < layers.length; l++) if (rand() < 0.3) up(pick(layers[l]), pick(layers[l + 2]));
    if (rand() < 0.6) up(pick(layers[2 + ri(layers.length - 2)]), pick(layers[1]));
    thread.push(...sets.filter((s) => !thread.includes(s)));
  }
  const rank = new Map(thread.map((n) => [n.tapestryKey, rand()]));
  const p = layered ? 0.05 : 0.2 + rand() * 0.3;
  for (const a of thread) for (const b of thread) if (a !== b && rank.get(a.tapestryKey) < rank.get(b.tapestryKey) && rand() < p) up(a, b);
  if (rand() < 0.6) for (let k = 0, n = 1 + ri(2); k < n; k++) { const a = pick(thread); const b = pick(thread); if (a !== b) up(a, b); }
  if (rand() < 0.1) { const a = pick(thread); up(a, a); }
  if (rand() < 0.1 && upEdges.length) upEdges.push(pick(upEdges));
  const arrivals = [];
  const holds = (x, c) => arrivals.push({ type: 'HAS_ELEMENT', from: x, to: c });
  for (let k = 0, n = 1 + ri(4); k < n; k++) holds(pick(rand() < 0.3 ? sups : sets), pick(concepts));
  if (layered && rand() < 0.7) {
    const c = pick(concepts);
    const low = layers[layers.length - 2];
    holds(pick(low), c);
    if (rand() < 0.5) holds(pick(layers[layers.length - 3]), c);
    if (rand() < 0.4) { const h = pick(low); holds(h, c); up(h, pick(layers[layers.length - 3])); }
  }
  if (rand() < 0.5) {
    const e = upEdges.find((x) => sets.includes(x.from) && sets.includes(x.to));
    if (e) { const c = pick(concepts); holds(e.from, c); holds(e.to, c); }
  }
  if (rand() < 0.3) {
    const b = pick(concepts);
    const x = pick(sets);
    up(b, x);
    holds(x, b);
    up(pick([...sups, ...sets].filter((n) => n !== x)), b);
  }
  if (rand() < 0.15) { const c = pick(concepts); holds(c, c); }
  if (rand() < 0.1 && arrivals.length) arrivals.push(pick(arrivals));
  const props = [r('p0'), r('p1'), r('p2')];
  const enumerations = [];
  for (let k = 0, n = ri(4); k < n; k++) {
    const b = pick(concepts);
    const schema = rand() < 0.3;
    enumerations.push({ concept: b.tapestryKey, step: { type: 'ENUMERATES', from: pick(sups), to: schema ? r(`schema of ${b.name}`) : pick(props), toKind: schema ? 'schema' : 'property' } });
  }
  const scope = rand() < 0.15 ? concepts.filter(() => rand() < 0.7).map((c) => c.tapestryKey) : undefined;
  return { concepts, supersetsOf, arrivals, upEdges, enumerations, scope };
}

/**
 * CI16a's child: runs integrationLines on each input of a file, and gives each line with its routes as their keys. An
 * input with a `stepBudget` (CI17) passes it as the second argument, `{ stepBudget }`; one without passes none. An
 * input with `counts: true` (CI17k) passes a fresh `counts` object there too, and `searchEntries[i]` gives the search
 * entries the rule counted into it, null for an input without it or a rule that counted none.
 */
const BATCH_RUN = `
  const fs = require('fs');
  const [RULE, FILE] = process.argv.slice(1);
  const { integrationLines } = require(RULE);
  const cases = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const key = (r) => r.map((s) => s.from.tapestryKey + '>' + s.to.tapestryKey).join('|');
  const searchEntries = [];
  const t0 = process.hrtime.bigint();
  const answers = cases.map((c) => {
    const counts = c.counts ? {} : null;
    const second = c.stepBudget || counts ? Object.assign({}, c.stepBudget ? { stepBudget: c.stepBudget } : {}, counts ? { counts } : {}) : undefined;
    const lines = integrationLines(Object.assign({}, c, { supersetsOf: new Map(Object.entries(c.supersetsOf)) }), second);
    searchEntries.push(counts && Number.isFinite(counts.searchEntries) ? counts.searchEntries : null);
    return lines.map((l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut, routes: l.routes.map(key) }));
  });
  process.stdout.write(JSON.stringify({ ms: Number(process.hrtime.bigint() - t0) / 1e6, answers, searchEntries }));
`;

function runBatch(cases) {
  const file = path.join(tmp(`${NAME}-r3-`), 'cases.json');
  fs.writeFileSync(file, JSON.stringify(cases));
  const child = spawnSync(process.execPath, [`--max-old-space-size=${HEAP_MB}`, '-e', BATCH_RUN, RULE, file], { encoding: 'utf8', timeout: LIMIT_MS, maxBuffer: 1 << 27 });
  if (child.error && child.error.code === 'ETIMEDOUT') return { timedOut: true };
  const err = String(child.stderr || '');
  if (/heap out of memory|Reached heap limit|Allocation failed/i.test(err)) return { outOfMemory: true, stderr: err.slice(-300) };
  if (child.status !== 0 || child.error) return { crashed: true, status: child.status, signal: child.signal, stderr: err.slice(-600) || String(child.error) };
  return JSON.parse(child.stdout);
}

const DIFF_CASES = 1500;
const DIFF_SEED = 20261220;
const LISTING_CAP = 2000;

test('CI16a (review round 3): a seeded differential: on 1,500 small random graphs with loops, holding sets that are stops, routes through one holding set to another and headers in the class threads, every answer equals a full listing of the simple routes: its lines in order, each line\'s properties, its first 25 routes in order and its routesLeftOut exact', () => {
  needDecl();
  const rand = seeded(DIFF_SEED);
  const cases = [];
  const want = [];
  const tally = { loop: 0, holdingStop: 0, throughHolder: 0, headerInThread: 0, over25: 0, over25Loop: 0, lines: 0 };
  for (let i = 0; cases.length < DIFF_CASES; i++) {
    const input = randomInput(rand, i);
    const ref = fullListing(input);
    if (ref.work > 20000 || listingSize(input, ref.stops, LISTING_CAP) > LISTING_CAP) continue;
    const loop = hasLoop(input.upEdges);
    const held = input.arrivals.filter((x) => !ref.stops.has(x.from.tapestryKey));
    const heads = new Set(input.concepts.map((c) => c.tapestryKey));
    if (loop) tally.loop += 1;
    if (input.arrivals.some((x) => ref.stops.has(x.from.tapestryKey))) tally.holdingStop += 1;
    if (held.some((x) => held.some((y) => x.to.tapestryKey === y.to.tapestryKey && x.from.tapestryKey !== y.from.tapestryKey && lies(input.upEdges, x.from.tapestryKey, y.from.tapestryKey)))) tally.throughHolder += 1;
    if (input.upEdges.some((e) => heads.has(e.from.tapestryKey) || heads.has(e.to.tapestryKey))) tally.headerInThread += 1;
    if (ref.lines.some((l) => l.all > 25)) { tally.over25 += 1; if (loop) tally.over25Loop += 1; }
    tally.lines += ref.lines.length;
    cases.push(input);
    want.push(ref.lines.map(({ all, ...l }) => l));
  }
  assert(tally.loop >= 300 && tally.holdingStop >= 300 && tally.throughHolder >= 300 && tally.headerInThread >= 300 && tally.over25Loop >= 100,
    `the shape itself: of the ${DIFF_CASES} graphs at least 300 hold a loop, 300 a holding set that is a stop, 300 a holding set above another of the same header, 300 a concept header in the class threads, and 100 a line of more than 25 routes above a loop; got ${show(tally)}`);

  const res = ruleAnswered(`${DIFF_CASES} small random graphs`, runBatch(cases));
  const differ = [];
  for (let i = 0; i < cases.length; i++) if (show(res.answers[i]) !== show(want[i])) differ.push(i);
  let first = '';
  if (differ.length) {
    const i = differ[0];
    const names = new Map();
    const note = (x) => { if (x && x.tapestryKey) names.set(x.tapestryKey, x.name); };
    const c = cases[i];
    c.concepts.forEach(note);
    Object.values(c.supersetsOf).flat().forEach(note);
    for (const st of [...c.upEdges, ...c.arrivals, ...c.enumerations.map((x) => x.step)]) { note(st.from); note(st.to); }
    const nm = (k) => names.get(k) || k.slice(0, 8);
    const text = (l) => l && `${l.type} ${nm(l.from)}>${nm(l.to)} p=${l.properties} +${l.routesLeftOut} | ${l.routes.map((rk) => rk.split('|').map((s) => s.split('>').map(nm).join('>')).join(', ')).join(' ; ')}`;
    const got = res.answers[i];
    let at = 0;
    while (at < Math.max(got.length, want[i].length) && show(got[at]) === show(want[i][at])) at += 1;
    first = `; first, graph ${i} (${hasLoop(c.upEdges) ? 'with a loop' : 'no loop'}${c.scope ? ', a scope' : ''}), line ${at}: want ${show(text(want[i][at]))}, got ${show(text(got[at]))}; ${want[i].length} lines wanted, ${got.length} given`;
  }
  assert(differ.length === 0,
    `every answer equals the full listing's (${ADR} Decision 2, the rule of lines; ${REVISED}: "the routes come out in the answer's order, loop or not", the sum where no loop lies below, a loop's listing exact when it finishes, and "A HAS_INSTANCE route that reaches one holding set may end there, with its HAS_ELEMENT, or go on down to another"); ${differ.length} of ${cases.length} differ${first}`);
});

test('CI16b (review round 3): with no loop a line\'s routesLeftOut is exact up to 2^53 − 1 and held there: a lattice of 52 levels counts its 2^52 routes less the 25 kept, and one of 54 levels, 2^54 routes, answers 9,007,199,254,740,991', () => {
  needDecl();
  for (const [k, wantLeft] of [[52, 2 ** 52 - 25], [54, Number.MAX_SAFE_INTEGER]]) {
    const lat = latticeInput(`ci16b-${k}`, { k });
    const res = ruleAnswered(`a lattice of ${k} levels`, runRule(lat.input));
    const line = lineOf(res, 'SUBSUMES', lat.r('top').tapestryKey, lat.r('bottom').tapestryKey);
    assert(line && line.routes.length === 25 && line.routesLeftOut === wantLeft,
      `a lattice of ${k} levels keeps 25 routes and answers routesLeftOut ${wantLeft.toLocaleString('en-US')} (${REVISED}: "exact up to 2^53 − 1, where it stays"; "it is exact: the sum less the routes kept, held at 2^53 − 1"; the read's description: "held at ${Number.MAX_SAFE_INTEGER} (2^53 - 1)"); got ${show(line && { routes: line.routes.length, routesLeftOut: line.routesLeftOut })}`);
  }
});

test('CI16c (review round 3): a lattice of 20 levels under one set, whose last join leads only back to that set, answers within 1 s under a 256 MB heap, with its one line, 0 y SUBSUMES 0 x, by its one route and routesLeftOut 0', () => {
  needDecl();
  const st = roundThreeStructure('lattice', { levels: 20 });
  const { r } = st;
  assert(st.upEdges.length === 83, `the shape itself: 2 + 4 × 20 + 1 = 83 IS_A_SUPERSET_OF; got ${st.upEdges.length}`);
  const where = 'a lattice of 20 levels under P that only leads back to P';
  const res = ruleAnswered(where, runRule({ concepts: st.concepts, supersetsOf: st.supersetsOf, arrivals: [], upEdges: st.upEdges }));
  const brief = (l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut, routes: l.routes.map((x) => x.map(stepText)) });
  const want = [{ type: 'SUBSUMES', from: r('0 y').tapestryKey, to: r('0 x').tapestryKey, properties: 0, routesLeftOut: 0,
    routes: [[['IS_A_SUPERSET_OF', 'SY', 'P'], ['IS_A_SUPERSET_OF', 'P', 'SX']]] }];
  assert(show(res.lines.map(brief)) === show(want),
    `${where}: one line, 0 y SUBSUMES 0 x, by its one simple route SY → P → SX, and routesLeftOut 0, a lower bound that can't pass the true 0 (${ADR} Decision 2; ${REVISED}, routesLeftOut); got ${show(res.lines.map(brief))}`);
  assert(res.ms < 1000,
    `${where} answers within 1 s (${REVISED}: "A budget of 1,000,000 steps covers the work that can grow past the walks: each search entry added, each step comparing or looking back along entries"; round 3's reviewer measured 21 ms, and 4,900 ms with a search that ignores the budget); took ${Math.round(res.ms)} ms`);
});

// ── Review round 4 (CI17): the share pinned, and the direct routes bounded (Amendment 1, revised at round 4) ─────────

const ROUND4 = `${ADR} Amendment 1, revised at round 4`;
const SHARE = `${ROUND4}, "One budget for the read, shared fairly"`;

/**
 * CI17a's structure on the owner's saved read: one concept, 0 x, which sorts before every owner concept, whose superset
 * SX sits over a set H, and H over the superset of one owner concept B, so 0 x SUBSUMES B by SX ─▶ H ─▶ B's superset,
 * its one route; and a cluster of 9 sets on H, k0 … k8, each a child and a parent of H and of every other: 2 + 18 + 72 =
 * 92 IS_A_SUPERSET_OF. 0 x's line is the first served into B, and after its one route its search walks the cluster's
 * dead ends with whatever part it is given. Round 4's reviewer found both of custom nip's lines left with no route once
 * the line floors were removed.
 */
function clusterAbove(ownerSuperset) {
  const r = refIn('ci17a');
  const up = isSuperset(r);
  const concept = r('0 x');
  const upEdges = [up('SX', 'H'), { type: 'IS_A_SUPERSET_OF', from: r('H'), to: ownerSuperset }];
  for (let i = 0; i < 9; i++) {
    upEdges.push(up('H', `k${i}`), up(`k${i}`, 'H'));
    for (let j = 0; j < 9; j++) if (i !== j) upEdges.push(up(`k${i}`, `k${j}`));
  }
  return { concept, supersetsOf: { [concept.tapestryKey]: [r('SX')] }, upEdges };
}

test('CI17a (review round 4, Amendment 1 revised at round 4): the line floors: on the owner\'s saved read, one added concept that sorts first, whose superset sits over a cluster of 9 sets that only leads back and over one owner concept\'s superset, leaves that concept\'s lines and every other owner line as they were, within 1 s under a 256 MB heap: custom nip\'s SUBSUMES and HAS_INSTANCE lines, and dog\'s three, one of each kind', () => {
  needDecl();
  const { input } = ownersRuleInput();
  const plain = ruleAnswered('the owner\'s saved read', runRule(input));
  assert(plain.lines.length === 244, `the shape itself: the owner's saved read, rebuilt as the rule's input, gives its 244 lines; got ${plain.lines.length}`);
  const owners = new Set(input.concepts.map((c) => c.tapestryKey));
  const brief = (l) => ({ type: l.type, from: l.from, to: l.to, properties: l.properties, routesLeftOut: l.routesLeftOut, routes: l.routes.map((x) => x.map(stepText)) });
  const problems = [];
  for (const [target, kinds] of [['custom nip', ['SUBSUMES', 'HAS_INSTANCE']], ['dog', TYPES]]) {
    const B = input.concepts.find((c) => c.name === target);
    const SB = input.supersetsOf[B.tapestryKey][0];
    const st = clusterAbove(SB);
    assert(st.upEdges.length === 92, `the shape itself: the cluster above ${target} is 92 IS_A_SUPERSET_OF; got ${st.upEdges.length}`);
    const into = plain.lines.filter((l) => l.to === B.tapestryKey && l.from !== l.to);
    assert(show(into.map((l) => l.type).sort((p, q) => TYPES.indexOf(p) - TYPES.indexOf(q))) === show(kinds) && into.every((l) => l.routes.length > 0),
      `the shape itself: ${target} has ${kinds.length} lines from other concepts, ${kinds.join(', ')}, each with its route; got ${show(into.map((l) => [l.type, l.routes.length]))}`);
    const concepts = [st.concept, ...input.concepts].sort(FX.nameOrder);
    assert(concepts[0] === st.concept, 'the shape itself: 0 x sorts before every owner concept');
    const where = `the owner's saved read with 0 x's cluster above ${target} (92 relationships)`;
    const res = ruleAnswered(where, runRule({ ...input, concepts, supersetsOf: { ...input.supersetsOf, ...st.supersetsOf }, upEdges: [...input.upEdges, ...st.upEdges] }));

    // 0 x's own line is drawn, by its one route, so the read took the cluster in. That route is its only one, and a
    // lower bound can't pass the true 0 left out.
    const theirs = res.lines.filter((l) => !owners.has(l.from) || !owners.has(l.to)).map(brief);
    const wantTheirs = [{ type: 'SUBSUMES', from: st.concept.tapestryKey, to: B.tapestryKey, properties: 0, routesLeftOut: 0,
      routes: [[['IS_A_SUPERSET_OF', 'SX', 'H'], ['IS_A_SUPERSET_OF', 'H', SB.name]]] }];
    assert(show(theirs) === show(wantTheirs),
      `${where}: one line of 0 x's, 0 x SUBSUMES ${target} by SX → H → ${SB.name}, routesLeftOut 0, and no other (${ADR} Decision 2); got ${show(theirs)}`);

    const mine = res.lines.filter((l) => owners.has(l.from) && owners.has(l.to));
    const changed = mine.filter((l, i) => show(l) !== show(plain.lines[i]));
    if (mine.length !== 244 || changed.length) {
      const nameOf = new Map(input.concepts.map((c) => [c.tapestryKey, c.name]));
      problems.push(`${where}: ${changed.length} of the owner's ${mine.length} lines changed, ${changed.filter((l) => !l.routes.length).length} left with no route: ${show(changed.slice(0, 4).map((l) => `${nameOf.get(l.from)} ${l.type} ${nameOf.get(l.to)}: ${l.routes.length} routes, ${l.routesLeftOut} left out`))}`);
    }
    if (!(res.ms < 1000)) problems.push(`${where}: took ${Math.round(res.ms)} ms, past 1 s (measured at about 15 ms)`);
  }
  assert(problems.length === 0,
    `under an added concept's cluster that only leads back, an owner concept's lines keep their routes (${ROUND4}, "The tests": "which pins the line floors"; ${SHARE}: "Each of that concept's lines, in turn, may spend what is left of the concept's part less a floor kept back for each of its lines after it"); ${problems.join(' | ')}`);
});

/**
 * CI17's small graphs, keyed from a prefix: concepts in the order they are added, each with its supersets, and the rows
 * between them. Each builder returns the step it adds, so a test can state its routes.
 */
function smallGraph(prefix) {
  const r = refIn(prefix);
  const up = isSuperset(r);
  const input = { concepts: [], supersetsOf: {}, arrivals: [], upEdges: [], enumerations: [] };
  return {
    r,
    input,
    concept(name, ...sups) {
      const c = r(name);
      input.concepts.push(c);
      input.supersetsOf[c.tapestryKey] = sups.map(r);
      return c;
    },
    up(from, to) {
      const st = up(from, to);
      input.upEdges.push(st);
      return st;
    },
    holds(x, c) {
      const st = { type: 'HAS_ELEMENT', from: r(x), to: r(c) };
      input.arrivals.push(st);
      return st;
    },
    enumerates(s, c, prop) {
      const st = { type: 'ENUMERATES', from: r(s), to: r(`${c} ${prop}`), toKind: 'property' };
      input.enumerations.push({ concept: r(c).tapestryKey, step: st });
      return st;
    },
  };
}

/** n names, p00, p01 … (or p0000 … with width 4). */
const numbered = (n, p, width = 2) => Array.from({ length: n }, (_, i) => `${p}${String(i).padStart(width, '0')}`);

/** Routes in the answer's order: by length, then by their keys in order (Decision 1). */
const answerOrder = (routes) => routes.slice().sort((x, y) => x.length - y.length || byCode(routeKeyOf(x), routeKeyOf(y)));

/** A line as runBatch gives it, its routes as their keys. */
const keyedLine = (type, from, to, properties, routes, routesLeftOut) =>
  ({ type, from: from.tapestryKey, to: to.tapestryKey, properties, routesLeftOut, routes: routes.map(routeKeyOf) });

/** Lines in brief, for a message. */
function linesInBrief(lines, input) {
  const names = new Map(input.concepts.map((c) => [c.tapestryKey, c.name]));
  return lines.map((l) => `${names.get(l.from)} ${l.type} ${names.get(l.to)}: ${l.routes.length} route${l.routes.length === 1 ? '' : 's'}, ${l.routesLeftOut} left out, properties ${l.properties}`);
}

/**
 * Run CI17's small cases in one child, each { name, input, stepBudget, want }, and give one note for each answer that
 * isn't the lines worked out by hand.
 */
function handWorked(where, cases) {
  const res = ruleAnswered(where, runBatch(cases.map((c) => ({ ...c.input, stepBudget: c.stepBudget }))));
  const wrong = [];
  cases.forEach((c, i) => {
    const got = res.answers[i];
    if (show(got) === show(c.want)) return;
    const w = linesInBrief(c.want, c.input);
    const g = linesInBrief(got, c.input);
    wrong.push(`${c.name}: want ${show(w)}, got ${show(g)}${show(w) === show(g) ? ', the same counts but other routes kept or another order' : ''}`);
  });
  return wrong;
}

/**
 * CI17b: concepts a, b and c, in that order, with supersets SA, SB and SC. SA ENUMERATES 25 of b's properties and 2 of
 * c's, so a PROVIDES_VALUES_FOR b by 25 routes of one step and c by 2. Each route kept costs 20 (LISTED_STEP_COST).
 * On a budget of 240:
 *   - each concept's floor is ⌊240 / (2 × 3)⌋ = 40, kept back for each concept after it;
 *   - a, first, may spend 240 − 2 × 40 = 160. No line runs to it, so it spends nothing, and is charged nothing;
 *   - b, second, may spend 240 − 40 = 200. Its one line may spend all of it, as no line after it keeps a floor, and
 *     lists 200 ÷ 20 = 10 routes, the first 10 in key order, leaving 15 out;
 *   - c, last, may spend the 40 left: its line lists both its routes.
 * So the concept floors keep c's routes: with none, b would take all 240 and c list none, and with floors a quarter as
 * large c would list one. c served before b would leave b 8 routes, and a charged its whole part, not the nothing it
 * spent, would leave b 2.
 */
test('CI17b (review round 4, Amendment 1 revised at round 4): the concept floors, worked out by hand on a budget of 240 given for the test: concepts are served in their place, each may spend what is left less a floor of ⌊240 / 6⌋ = 40 for each concept after it, and a part is charged what it spent, so a PROVIDES_VALUES_FOR b keeps 10 of its 25 routes and c both of its 2', () => {
  needDecl();
  const g = smallGraph('ci17b');
  const a = g.concept('a', 'SA');
  const b = g.concept('b', 'SB');
  const c = g.concept('c', 'SC');
  const toB = answerOrder(numbered(25, 'p').map((p) => [g.enumerates('SA', 'b', p)]));
  const toC = answerOrder(numbered(2, 'p').map((p) => [g.enumerates('SA', 'c', p)]));
  const wrong = handWorked('CI17b\'s graph', [
    { name: 'a budget of 240', input: g.input, stepBudget: 240,
      want: [keyedLine('PROVIDES_VALUES_FOR', a, b, 25, toB.slice(0, 10), 15), keyedLine('PROVIDES_VALUES_FOR', a, c, 2, toC, 0)] },
    { name: 'the shape itself, the default budget', input: g.input,
      want: [keyedLine('PROVIDES_VALUES_FOR', a, b, 25, toB, 0), keyedLine('PROVIDES_VALUES_FOR', a, c, 2, toC, 0)] },
  ]);
  assert(wrong.length === 0,
    `each line keeps the routes its share pays for, worked out by hand (${SHARE}: "Each concept in scope, in turn, may spend what is left of the budget less a floor kept back for each concept after it. The floors are half the budget, in equal parts"; "A part is charged what it spent"; "\`integrationLines\` takes a second argument, \`{ stepBudget }\`"); ${wrong.join(' | ')}`);
});

/**
 * CI17c: concepts a0, a1, a2 and b, in that order. SA0 ENUMERATES 25 of b's properties and SA1 2 more, and SA2 sits
 * over SB. So b has three lines, served SUBSUMES first, then by from-concept's place: a2 SUBSUMES b, though a2 is placed
 * after a0 and a1; a0 PROVIDES_VALUES_FOR b; a1 PROVIDES_VALUES_FOR b. On a budget of 300, a0, a1 and a2 have no line
 * and spend nothing, so b, last, may spend all 300, and each of its lines' floors is ⌊300 / (2 × 3)⌋ = 50:
 *   - a2 SUBSUMES b may spend 300 − 2 × 50 = 200. Listing its shortest route costs 20, so it searches: it pushes SA2 (1)
 *     and SB under it (1), finds SB a start and pushes its route (1), and lists the route's one step (20): 23 spent.
 *   - a0 PROVIDES_VALUES_FOR b may spend 300 − 23 − 50 = 227: 11 routes (220), 14 left out.
 *   - a1 PROVIDES_VALUES_FOR b may spend the 57 left: both its routes.
 * With no line floors a0 would take 277 and list 13, leaving a1 none; served in reverse, a0 would list 10; a found
 * route listed free would leave a0 12.
 */
test('CI17c (review round 4, Amendment 1 revised at round 4): the line floors and the order lines are served, worked out by hand on a budget of 300: SUBSUMES first, then PROVIDES_VALUES_FOR by from-concept\'s place, each line may spend what is left of its concept\'s part less a floor of a sixth of it for each line after it, and a route kept costs 20 a step, found or direct: a2 SUBSUMES b keeps its route, a0 PROVIDES_VALUES_FOR b 11 of its 25 and a1 both of its 2', () => {
  needDecl();
  const g = smallGraph('ci17c');
  const a0 = g.concept('a0', 'SA0');
  const a1 = g.concept('a1', 'SA1');
  const a2 = g.concept('a2', 'SA2');
  const b = g.concept('b', 'SB');
  const from0 = answerOrder(numbered(25, 'p').map((p) => [g.enumerates('SA0', 'b', p)]));
  const from1 = answerOrder(numbered(2, 'q').map((p) => [g.enumerates('SA1', 'b', p)]));
  const sub = [[g.up('SA2', 'SB')]];
  const wrong = handWorked('CI17c\'s graph', [
    { name: 'a budget of 300', input: g.input, stepBudget: 300,
      want: [keyedLine('PROVIDES_VALUES_FOR', a0, b, 25, from0.slice(0, 11), 14), keyedLine('PROVIDES_VALUES_FOR', a1, b, 2, from1, 0), keyedLine('SUBSUMES', a2, b, 0, sub, 0)] },
    { name: 'the shape itself, the default budget', input: g.input,
      want: [keyedLine('PROVIDES_VALUES_FOR', a0, b, 25, from0, 0), keyedLine('PROVIDES_VALUES_FOR', a1, b, 2, from1, 0), keyedLine('SUBSUMES', a2, b, 0, sub, 0)] },
  ]);
  assert(wrong.length === 0,
    `each line keeps the routes its share pays for, worked out by hand (${SHARE}: "Lines are served by their to-concept's place, then SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR, then their from-concept's place"; "Each of that concept's lines, in turn, may spend what is left of the concept's part less a floor kept back for each of its lines after it. These floors are half the concept's part, in equal parts"; "20 steps for each relationship of a route kept, direct or found"); ${wrong.join(' | ')}`);
});

/**
 * CI17d: concepts a0, a1 and b. SA0 sits over 40 sets, x00 … x39, each over SB, so a0 SUBSUMES b by 40 routes of two
 * steps; SA1 ENUMERATES 3 of b's properties. On a budget of 81, a0 and a1 spend nothing, so b may spend all 81, and each
 * of its two lines' floors is ⌊81 / 4⌋ = 20:
 *   - a0 SUBSUMES b may spend 81 − 20 = 61. Listing its shortest route costs 40, so it searches. It pushes SA0 (1), then
 *     SA0's children in key order: the first for 1, and each after it for 2, one comparison with its parent in the heap
 *     (1 step, as both hang from the same entry) and the push (1). After the 30th child it has spent 60, the 31st takes
 *     it to 62, past its 61, and the search stops there, before it reaches a route. So the line keeps no route, its
 *     routesLeftOut is its sum, 40, exact with no loop below, and it is charged its 61, not the 62 it spent.
 *   - a1 PROVIDES_VALUES_FOR b may spend the 81 − 61 = 20 left: one route, the first in key order, and 2 left out.
 * Charged the 62 it spent, a0 would leave a1 19 steps and no route; charged their whole parts, a0 and a1 would leave b 13.
 */
test('CI17d (review round 4, Amendment 1 revised at round 4): the charge cap, worked out by hand on a budget of 81: a line whose search runs past its part is charged its part, never more, so a0 SUBSUMES b keeps none of its 40 routes, having spent 62 of its 61 searching, and a1 PROVIDES_VALUES_FOR b keeps one of its 3 with the 20 left', () => {
  needDecl();
  const g = smallGraph('ci17d');
  const a0 = g.concept('a0', 'SA0');
  const a1 = g.concept('a1', 'SA1');
  const b = g.concept('b', 'SB');
  const sub = answerOrder(numbered(40, 'x').map((x) => [g.up('SA0', x), g.up(x, 'SB')]));
  const vals = answerOrder(numbered(3, 'p').map((p) => [g.enumerates('SA1', 'b', p)]));
  const wrong = handWorked('CI17d\'s graph', [
    { name: 'a budget of 81', input: g.input, stepBudget: 81,
      want: [keyedLine('SUBSUMES', a0, b, 0, [], 40), keyedLine('PROVIDES_VALUES_FOR', a1, b, 3, vals.slice(0, 1), 2)] },
    { name: 'the shape itself, the default budget', input: g.input,
      want: [keyedLine('SUBSUMES', a0, b, 0, sub.slice(0, 25), 15), keyedLine('PROVIDES_VALUES_FOR', a1, b, 3, vals, 0)] },
  ]);
  assert(wrong.length === 0,
    `each line keeps the routes its share pays for, worked out by hand (${SHARE}: "A part is charged what it spent, never more than its steps, so one that runs over takes nothing from those after it"; "each search entry added, each step comparing or looking back along entries"; "How little leaves a line with no route": "The check prices listing, not searching"); ${wrong.join(' | ')}`);
});

/**
 * CI17e: concepts a, c and z. SA sits over x and y, x and y over each other, a loop, and over h, which holds z's header.
 * So a HAS_INSTANCE z by four routes: SA → x → h and SA → y → h, then h's HAS_ELEMENT, 3 steps each, and SA → x → y → h
 * and SA → y → x → h, then the HAS_ELEMENT, 4 steps each. SC ENUMERATES 3 of z's properties. a and c have no line and
 * spend nothing, so z may spend the whole budget, and its two lines' floors are a quarter of it each.
 *   - Budget 78: a HAS_INSTANCE z may spend 78 − ⌊78 / 4⌋ = 59. Listing its shortest route costs 3 × 20 = 60, the
 *     HAS_ELEMENT counted, so it neither searches nor lists the loop's routes to count them, and spends nothing: no
 *     route, and routesLeftOut 1, since a line has at least one route. c PROVIDES_VALUES_FOR z may spend all 78: its 3
 *     routes (60).
 *   - Budget 80: a HAS_INSTANCE z may spend 80 − 20 = 60, which pays for listing its shortest route, so it searches. The
 *     search pushes SA (1) and its two children (1, then 2 with a comparison), then from the first child h (1 and 2 to
 *     compare) and, looking back along the route for the loop (2), the other child (1), then the route (1 and 2 to
 *     compare): 13. Listing the route costs 60, and 47 are left, so it keeps none. Then it lists the loop's routes to
 *     count them, two steps from SA, two from each child under it and two from the other child under that: 10, and 4
 *     routes. So no route, routesLeftOut 4, and 23 spent. c may spend 80 − 23 = 57: 2 routes, 1 left out.
 *   - The default budget: a keeps its four routes in the answer's order, and c its three.
 * A check that left out the HAS_ELEMENT, or priced the route at one step, or none, would search at 59; a line that
 * counted the loop's routes after the check failed would answer 4 at 59.
 */
test('CI17e (review round 4, Amendment 1 revised at round 4): the check before a search and the stop after it, worked out by hand: a HAS_INSTANCE line over a loop searches only if its part pays for listing its shortest route, HAS_ELEMENT included, 60 steps here; with 59 it neither searches nor counts, keeps no route and answers routesLeftOut 1, and spends nothing; with 60 it searches and counts', () => {
  needDecl();
  const g = smallGraph('ci17e');
  const a = g.concept('a', 'SA');
  const c = g.concept('c', 'SC');
  const z = g.concept('z', 'SZ');
  const [sx, sy, xy, yx, xh, yh] = [['SA', 'x'], ['SA', 'y'], ['x', 'y'], ['y', 'x'], ['x', 'h'], ['y', 'h']].map(([p, q]) => g.up(p, q));
  const hz = g.holds('h', 'z');
  const owned = answerOrder([[sx, xh, hz], [sy, yh, hz], [sx, xy, yh, hz], [sy, yx, xh, hz]]);
  const vals = answerOrder(numbered(3, 'p').map((p) => [g.enumerates('SC', 'z', p)]));
  const wrong = handWorked('CI17e\'s graph', [
    { name: 'a budget of 78 (a\'s line may spend 59)', input: g.input, stepBudget: 78,
      want: [keyedLine('HAS_INSTANCE', a, z, 0, [], 1), keyedLine('PROVIDES_VALUES_FOR', c, z, 3, vals, 0)] },
    { name: 'a budget of 80 (a\'s line may spend 60)', input: g.input, stepBudget: 80,
      want: [keyedLine('HAS_INSTANCE', a, z, 0, [], 4), keyedLine('PROVIDES_VALUES_FOR', c, z, 3, vals.slice(0, 2), 1)] },
    { name: 'the shape itself, the default budget', input: g.input,
      want: [keyedLine('HAS_INSTANCE', a, z, 0, owned, 0), keyedLine('PROVIDES_VALUES_FOR', c, z, 3, vals, 0)] },
  ]);
  assert(wrong.length === 0,
    `each line keeps the routes its share pays for, worked out by hand (${SHARE}: "Then, if what is left pays for listing its shortest route, it searches and lists a loop's routes; if not, it spends nothing more"; "A line has at least one route, so one that keeps none has a \`routesLeftOut\` of at least 1"); ${wrong.join(' | ')}`);
});

/**
 * CI17f's and CI17h's shape: `count` concepts, 0 a0000 …, sharing one superset SA, and b, with superset SB, served first
 * (named 0 0 b) or last (b). SA ENUMERATES `properties` of b's properties, so each of the concepts PROVIDES_VALUES_FOR b
 * by that many routes of one step. `routes` gives those routes' keys in the answer's order.
 */
function sharedSuperset(prefix, { count, properties, first }) {
  const g = smallGraph(prefix);
  const early = first ? g.concept('0 0 b', 'SB') : null;
  const them = numbered(count, '0 a', 4).map((name) => g.concept(name, 'SA'));
  const b = early || g.concept('b', 'SB');
  const routes = answerOrder(numbered(properties, 'p', 4).map((p) => [g.enumerates('SA', b.name, p)])).map(routeKeyOf);
  return { input: g.input, b, them, routes };
}

/**
 * The checks CI17f, CI17g and CI17h share, on an answer with its routes as keys: one line of `type` from each of `them`
 * into b, in order; each with `properties`, its routes the first of `routes` in order, and its routes kept plus its
 * routesLeftOut the whole of them; at most 50,000 relationships listed; at least one line keeping 25 routes. Gives the
 * relationships listed, or the problems found.
 */
function sharedChecks(res, { type, b, them, routes, properties }) {
  const problems = [];
  const lines = res.lines || [];
  const ends = lines.map((l) => `${l.type}|${l.from}|${l.to}`);
  const wantEnds = them.map((c) => `${type}|${c.tapestryKey}|${b.tapestryKey}`);
  if (show(ends) !== show(wantEnds)) problems.push(`want ${them.length} ${type} lines into ${b.name}, one from each concept in order, and no other; got ${lines.length}`);
  const notFirst = lines.filter((l) => l.routes.length > 25 || l.routes.some((x, i) => x !== routes[i]));
  if (notFirst.length) problems.push(`${notFirst.length} lines keep routes that aren't the first in the answer's order, or more than 25`);
  const props = lines.filter((l) => l.properties !== properties);
  if (props.length) problems.push(`${props.length} lines don't answer properties ${properties}, first ${show(props[0].properties)}`);
  const uneven = lines.filter((l) => l.routes.length + l.routesLeftOut !== routes.length);
  if (uneven.length) problems.push(`${uneven.length} lines don't have their routes kept plus routesLeftOut making ${routes.length}, first ${show(uneven.slice(0, 2).map((l) => [l.routes.length, l.routesLeftOut]))}`);
  const listed = lines.reduce((n, l) => n + l.routes.reduce((m, x) => m + x.split('|').length, 0), 0);
  if (listed > 50000) problems.push(`the answer lists ${listed.toLocaleString('en-US')} relationships, past 50,000`);
  if (!lines.some((l) => l.routes.length === 25)) problems.push('no line keeps 25 routes');
  return { listed, problems };
}

/** As ruleAnswered, but a run stopped at the limit or out of memory names `why`, round 4's reason, not round 2's. */
function answeredInTime(where, res, why) {
  assert(!res.timedOut, `${where} must answer; the child was still working when stopped at ${LIMIT_MS / 1000} s (${why})`);
  assert(!res.outOfMemory, `${where} must answer within a ${HEAP_MB} MB heap; the child ran out of memory (${why}); ${res.stderr}`);
  return ruleAnswered(where, res);
}

test('CI17f (review round 4, Amendment 1 revised at round 4): the charge for direct routes: 3,000 concepts sharing a superset that enumerates 30 properties list at most 50,000 relationships, whether their target is served first or last; each line keeps the first of its routes in order and counts the rest', () => {
  needDecl();
  const problems = [];
  const figures = [];
  for (const first of [true, false]) {
    const shape = sharedSuperset(`ci17f-${first ? 'first' : 'last'}`, { count: 3000, properties: 30, first });
    const where = `3,000 concepts sharing a superset that enumerates 30 of ${shape.b.name}'s properties, ${shape.b.name} served ${first ? 'first' : 'last'}`;
    const res = ruleAnswered(where, runRule(shape.input, { keys: true }));
    const { listed, problems: found } = sharedChecks(res, { type: 'PROVIDES_VALUES_FOR', properties: 30, ...shape });
    figures.push(`${listed.toLocaleString('en-US')} with ${shape.b.name} served ${first ? 'first' : 'last'}`);
    for (const p of found) problems.push(`${where}: ${p}`);
  }
  assert(problems.length === 0,
    `the answer lists at most 50,000 relationships, direct routes charged as found ones (${SHARE}: "20 steps for each relationship of a route kept, direct or found. So the answer lists at most 50,000 relationships"; "A line lists its direct routes while its part pays for them"; Direct routes: "A line takes the first 25 of its supersets' routes in that order and counts the rest"); listed ${figures.join(' and ')} (the r5 prototype: 25,100 and 50,000); ${problems.join(' | ')}`);
});

// ── Story test-suite-hermeticity #7 (CI17g changed, CI17k): the stop inside a search's expansion, read from the count
// of search entries the rule adds, in place of a clock (ADR test-suite-hermeticity/0005) ─────────────────────────────

const COUNTED = 'ADR test-suite-hermeticity/0005';
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : show(n));

/**
 * CI17g's fan-out: 2,000 concepts, 0 a0000 …, sharing one superset SA, and b, last, with superset SB; SA ─▶ f00000 …
 * f19999 ─▶ SB. Each of the 2,000 lines into b has one far end, SA, and 20,000 routes of two steps, and each search
 * starts by pushing SA's 20,000 children. A search stops pushing once its part is spent, so the read adds about half a
 * million search entries; one that pushed every child before it looked would add 2,000 × 20,000 = 40,000,000. The
 * answer is the same either way, since a part is charged its steps at most, so CI17g reads the search entries the rule
 * counts into its second argument's `counts` (story test-suite-hermeticity #7, ADR test-suite-hermeticity/0005):
 *   - at most STEP_BUDGET plus 2 for each line, 1,004,000: each entry costs its search at least a step of its part, the
 *     parts' charges come to at most the budget, and a search adds at most two entries once its part is spent;
 *   - at least 20,001 for each line that keeps a route: such a line took SA from its heap and added SA and all 20,000
 *     of SA's children before its first route, since a search cut short in that expansion keeps none.
 * The child stops the read as soon as the count passes the first bound: a rule without the stop takes 6.6 s here, and
 * would reach the child's 10 s stop on a slower machine before it gave a count (ADR test-suite-hermeticity/0005
 * Amendment 1). Measured on this Mac: 478,130 entries with the stop, 40,002,550 with it removed. Until 2026-12-21
 * CI17g bounded the call at 1 s instead, a bound set on this Mac, where the call takes about 245 ms; CI runs it 3.5 to
 * 5 times slower, and failed it at 1,236 ms (ledger row 2026-12-21-ci17g-wall-clock-bound-flake).
 */
test('CI17g (review round 4, Amendment 1 revised at round 4; changed by test-suite-hermeticity #7): the stop inside a search\'s expansion: 2,000 concepts sharing one superset over 20,000 sets that each sit over b\'s superset add at most the budget plus 2 for each line in search entries, and at least SA and its 20,000 children for each line that keeps a route, under a 256 MB heap, each of the 2,000 lines keeping the first of its 20,000 routes in order and counting the rest exactly', () => {
  needDecl();
  const { STEP_BUDGET } = require(RULE);
  const g = smallGraph('ci17g');
  const them = numbered(2000, '0 a', 4).map((name) => g.concept(name, 'SA'));
  const b = g.concept('b', 'SB');
  const routes = answerOrder(numbered(20000, 'f', 5).map((f) => [g.up('SA', f), g.up(f, 'SB')])).map(routeKeyOf);
  assert(g.input.upEdges.length === 40000, `the shape itself: 40,000 IS_A_SUPERSET_OF; got ${g.input.upEdges.length}`);
  const where = '2,000 concepts sharing one superset over 20,000 sets over b\'s superset';
  const most = STEP_BUDGET + 2 * them.length;
  const ranPast = (n, stopped) => `${where}: the searches ran past their budget: they ${stopped ? 'had ' : ''}added ${fmt(n)} search entries, past ${fmt(most)}, the budget's ${fmt(STEP_BUDGET)} steps plus 2 for each of the ${fmt(them.length)} lines${stopped ? ', when the child stopped the read there' : ''} (${SHARE}: "each search entry added" is in the budget, so a search stops once its part is spent, even while it pushes one entry's children; ${COUNTED} Decision 2; the rule with that stop removed adds 40,002,550)`;
  const res = answeredInTime(where, runRule(g.input, { keys: true, counts: true, countsAtMost: most }),
    `${SHARE}: "each search entry added" is in the budget, so a search stops once its part is spent, even while it pushes one entry's children; the child stops the read once it counts past ${fmt(most)} search entries`);
  assert(!res.stoppedPast, ranPast(res.searchEntries, true));
  const { listed, problems } = sharedChecks(res, { type: 'SUBSUMES', b, them, routes, properties: 0 });
  assert(problems.length === 0,
    `${where}: each line keeps the first of its routes in order, at most 25, its sum exact with no loop below, and the answer lists at most 50,000 relationships (${ADR} Decision 2; ${ROUND4}, routesLeftOut; listed ${listed.toLocaleString('en-US')}); ${problems.join(' | ')}`);
  const n = res.searchEntries;
  assert(Number.isInteger(n),
    `${where}: the rule counts the search entries it adds into its second argument's \`counts\` (${COUNTED} Decision 1: "When \`counts\` is an object, the rule sets \`counts.searchEntries = 0\` before it serves any line, and adds 1 for each entry pushed onto a search's heap"); it counted ${fmt(n)}`);
  assert(n <= most, ranPast(n, false));
  const keeping = res.lines.filter((l) => l.routes.length > 0).length;
  const least = 20001 * keeping;
  assert(n >= least,
    `${where}: the count isn't counting the searches: it gave ${fmt(n)}, under ${fmt(least)}, 20,001 for each of the ${fmt(keeping)} lines that keep a route, each of which added SA and its 20,000 children before its first route (${COUNTED} Decision 2)`);
});

/**
 * CI17k: the count CI17g reads, worked out by hand on CI17d's graph: a0 SUBSUMES b by 40 routes of two steps, through
 * x00 … x39, and a1 PROVIDES_VALUES_FOR b by 3 direct routes, which no search adds. Only a0's line searches.
 *   - On a budget of 81 (CI17d): it adds SA0, then SA0's children in key order, and the 31st takes its part past its
 *     61, where the search stops: 32 entries, while it spends 62 steps. So the count is of entries, not of steps.
 *   - On the default budget: SA0 (1) and its 40 children (40), then for each of the 25 routes kept the entry for b's
 *     superset under its set and the route marked done (2 × 25): 91.
 * And an answer with `counts` is the answer without it.
 */
test('CI17k (test-suite-hermeticity #7): the search entries counted, worked out by hand on CI17d\'s graph: 32 on a budget of 81, where a0\'s search spends 62 steps, and 91 on the default budget; passing counts changes no answer', () => {
  needDecl();
  const g = smallGraph('ci17k');
  g.concept('a0', 'SA0');
  g.concept('a1', 'SA1');
  g.concept('b', 'SB');
  for (const x of numbered(40, 'x')) { g.up('SA0', x); g.up(x, 'SB'); }
  for (const p of numbered(3, 'p')) g.enumerates('SA1', 'b', p);
  const res = ruleAnswered('CI17k\'s graph', runBatch([
    { ...g.input, stepBudget: 81, counts: true }, { ...g.input, stepBudget: 81 },
    { ...g.input, counts: true }, { ...g.input },
  ]));
  const brief = (ls) => (ls || []).map((l) => [l.type, l.routes.length, l.routesLeftOut]);
  assert(show(brief(res.answers[1])) === show([['SUBSUMES', 0, 40], ['PROVIDES_VALUES_FOR', 1, 2]])
    && show(brief(res.answers[3])) === show([['SUBSUMES', 25, 15], ['PROVIDES_VALUES_FOR', 3, 0]]),
  `the shape itself: CI17d's figures, a0 keeping none of its 40 routes and a1 one of its 3 on a budget of 81, and 25 and 3 on the default; got ${show(brief(res.answers[1]))} and ${show(brief(res.answers[3]))}`);
  assert(show(res.answers[0]) === show(res.answers[1]) && show(res.answers[2]) === show(res.answers[3]),
    `an answer with counts is the answer without it (${COUNTED} Decision 1: "Nothing else reads or changes it. With no \`counts\`, the rule behaves and answers exactly as today"); on a budget of 81 ${show(brief(res.answers[0]))} against ${show(brief(res.answers[1]))}, on the default ${show(brief(res.answers[2]))} against ${show(brief(res.answers[3]))}`);
  const [on81, , onDefault] = res.searchEntries || [];
  assert(Number.isInteger(on81) && Number.isInteger(onDefault),
    `the rule counts the search entries it adds into its second argument's \`counts\` (${COUNTED} Decision 1); it counted ${fmt(on81)} on a budget of 81 and ${fmt(onDefault)} on the default`);
  assert(on81 === 32 && onDefault === 91,
    `one for each entry a search adds to its heap, worked out by hand (${COUNTED} Decision 1): on a budget of 81, SA0 and 31 of its children, 32, while the search spends 62 steps; on the default budget SA0, its 40 children and 2 for each of the 25 routes kept, 91; counted ${fmt(on81)} and ${fmt(onDefault)}`);
});

test('CI17h (review round 4, Amendment 1 revised at round 4): direct routes bounded: 3,000 concepts sharing a superset that enumerates 3,000 properties answer within 1 s under a 256 MB heap, each line keeping the first of its 3,000 routes in order and counting the rest', () => {
  needDecl();
  const shape = sharedSuperset('ci17h', { count: 3000, properties: 3000, first: false });
  const where = '3,000 concepts sharing a superset that enumerates 3,000 of b\'s properties';
  const res = answeredInTime(where, runRule(shape.input, { keys: true }),
    `${ROUND4}, Direct routes: "each superset's ENUMERATES into B" are put in order once, "however many concepts share that superset", and a line "never holds more than 25 of them"; round 4's code took 18 s and 1.27 GB`);
  const { listed, problems } = sharedChecks(res, { type: 'PROVIDES_VALUES_FOR', properties: 3000, ...shape });
  assert(problems.length === 0,
    `${where}: each line keeps the first of its routes in order and counts the rest, and the answer lists at most 50,000 relationships (${ROUND4}, Direct routes: "B's holders are put in order once, and so are each superset's ENUMERATES into B, however many concepts share that superset. A line takes the first 25 of its supersets' routes in that order and counts the rest"; listed ${listed.toLocaleString('en-US')}); ${problems.join(' | ')}`);
  assert(res.ms < 1000,
    `${where} answers within 1 s (${ROUND4}, Measured: "3,000 of each", round 4's code 18 s and 1.27 GB, this rule 72 ms and 93 MB); took ${Math.round(res.ms)} ms`);
});

/** A fixed-seed shuffle, by mulberry32. */
function shuffled(xs, rand) {
  const ys = xs.slice();
  for (let i = ys.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = ys[i];
    ys[i] = ys[j];
    ys[j] = t;
  }
  return ys;
}

/**
 * CI17i's direct routes. Three supersets, named here by their keys' order, K1 < K2 < K3, ENUMERATE b's properties: K1 10
 * of them, p00 … p09; K2 30, p05 … p34, so 5 are K1's too; K3 28, p40 … p67, none another's. Five concepts hold them as
 * supersets, each listed out of key order: d1 { K2 } and also U00; d2 { K1, K2 } and d3 { K1, K3 }, two different sets
 * of one size; d4 { K2, K3 }; d5 { K1, K2, K3 }. And u has 30 supersets, U00 … U29, each holding c's header, so u
 * HAS_INSTANCE c by 30 routes of one step, and d1, through U00, by one. Every ENUMERATES and HAS_ELEMENT row is given in a
 * fixed-seed shuffle, and each of K2's rows and 5 of the HAS_ELEMENT twice.
 *
 * By hand, from Decision 2 (routes by length, then keys, so all of one superset's routes come before another's with a
 * larger key; the first 25 kept; properties the distinct targets):
 *   d1 PROVIDES_VALUES_FOR b: 30 routes, properties 30, 25 kept, 5 left out
 *   d2: K1's 10 then K2's first 15 of 40 routes, properties 10 + 30 − 5 = 35, 15 left out
 *   d3: K1's 10 then K3's first 15 of 38, properties 38, 13 left out
 *   d4: K2's first 25 of 58, properties 58, 33 left out
 *   d5: K1's 10 then K2's first 15 of 68, properties 63, 43 left out
 *   d1 HAS_INSTANCE c: 1 route; u HAS_INSTANCE c: the 25 holders with the smallest keys, 5 left out
 * The test checks these on the full listing, then that the answer is the full listing's.
 */
test('CI17i (review round 4, Amendment 1 revised at round 4): direct routes right: a line\'s first 25 direct routes, its count and its properties are what a full listing gives, over one superset and over several, with properties that overlap and that do not, more than 25 ENUMERATES and 30 holding supersets given out of key order, duplicated rows, and two concepts whose different sets of supersets are of one size', () => {
  needDecl();
  const g = smallGraph('ci17i');
  const [K1, K2, K3] = ['V one', 'V two', 'V three'].sort((x, y) => byCode(g.r(x).tapestryKey, g.r(y).tapestryKey));
  const holders = numbered(30, 'U');
  const b = g.concept('b', 'SB');
  const c = g.concept('c', 'SC');
  const d = [[K2, holders[0]], [K2, K1], [K3, K1], [K3, K2], [K3, K1, K2]].map((sups, i) => g.concept(`d${i + 1}`, ...sups));
  const u = g.concept('u', ...holders.slice().reverse());
  const rows = (s, from, n) => Array.from({ length: n }, (_, i) => ({ concept: b.tapestryKey,
    step: { type: 'ENUMERATES', from: g.r(s), to: g.r(`b p${String(from + i).padStart(2, '0')}`), toKind: 'property' } }));
  const k2 = rows(K2, 5, 30);
  const rand = seeded(DIFF_SEED);
  g.input.enumerations = shuffled([...rows(K1, 0, 10), ...k2, ...k2, ...rows(K3, 40, 28)], rand);
  const held = holders.map((h) => ({ type: 'HAS_ELEMENT', from: g.r(h), to: c }));
  g.input.arrivals = shuffled([...held, ...held.slice(0, 5)], rand);
  const inKeyOrder = (steps) => steps.every((s, i) => i === 0 || byCode(routeKeyOf([steps[i - 1]]), routeKeyOf([s])) <= 0);
  assert(!inKeyOrder(g.input.enumerations.map((x) => x.step)) && !inKeyOrder(g.input.arrivals),
    'the shape itself: the ENUMERATES and HAS_ELEMENT rows are given out of key order');

  const ref = fullListing(g.input);
  const want = ref.lines.map(({ all, ...l }) => l);
  const of = (type, from, to) => ref.lines.find((l) => l.type === type && l.from === from.tapestryKey && l.to === to.tapestryKey);
  const figures = (l) => l && [l.all, l.properties, l.routes.length, l.routesLeftOut];
  const handWant = [
    [d[0], b, [30, 30, 25, 5]], [d[1], b, [40, 35, 25, 15]], [d[2], b, [38, 38, 25, 13]], [d[3], b, [58, 58, 25, 33]], [d[4], b, [68, 63, 25, 43]],
  ].map(([from, to, f]) => ['PROVIDES_VALUES_FOR', from, to, f]).concat([['HAS_INSTANCE', d[0], c, [1, 0, 1, 0]], ['HAS_INSTANCE', u, c, [30, 0, 25, 5]]]);
  const off = handWant.filter(([type, from, to, f]) => show(figures(of(type, from, to))) !== show(f));
  assert(off.length === 0 && ref.lines.length === 7,
    `the shape itself: the full listing gives 7 lines, with the routes, properties, routes kept and routesLeftOut worked out by hand; ${off.map(([type, from, to, f]) => `${from.name} ${type} ${to.name}: want ${show(f)}, got ${show(figures(of(type, from, to)))}`).join('; ')}; ${ref.lines.length} lines`);
  const startsWith = (l, s, n) => l.routes.slice(0, n).every((k) => k.startsWith(`${g.r(s).tapestryKey}>`));
  assert(startsWith(of('PROVIDES_VALUES_FOR', d[1], b), K1, 10) && startsWith({ routes: of('PROVIDES_VALUES_FOR', d[1], b).routes.slice(10) }, K2, 15),
    'the shape itself: d2\'s first 25 routes are K1\'s 10, then 15 of K2\'s');

  const res = ruleAnswered('CI17i\'s direct routes', runBatch([g.input]));
  const got = res.answers[0];
  const wrong = want.map((l, i) => [l, got[i]]).filter(([l, x]) => show(l) !== show(x));
  assert(show(got) === show(want),
    `the answer is the full listing's: each line's first 25 routes in order, its routesLeftOut and its properties (${ADR} Decision 2; ${ROUND4}, Direct routes: "B's holders are put in order once, and so are each superset's ENUMERATES into B … A line takes the first 25 of its supersets' routes in that order and counts the rest … Its \`properties\` are the distinct Property targets over all of its supersets"); ${got.length} lines given, ${wrong.length} differ: ${wrong.slice(0, 3).map(([l, x]) => `want ${show(linesInBrief([l], g.input))}, got ${show(x && linesInBrief([x], g.input))}`).join('; ')}`);
});

/**
 * CI17j's two value targets. Two supersets, K1 and K2, ENUMERATE properties of two concepts: of b1, K1 p00 … p02 and K2
 * p02 … p05 (p02 both's); of b2, K1 q00 and K2 q00 and q01. Concept a holds both supersets, so each of its two
 * PROVIDES_VALUES_FOR lines gathers its routes over the same set of supersets, { K1, K2 }.
 *
 * By hand, from Decision 2 (one route for each ENUMERATES; properties the distinct targets):
 *   a PROVIDES_VALUES_FOR b1: 7 routes, properties 3 + 4 − 1 = 6, all 7 kept, 0 left out
 *   a PROVIDES_VALUES_FOR b2: 3 routes, properties 2, all 3 kept, 0 left out
 * A rule that kept what it put in order for { K1, K2 } across value targets would give whichever line it served second
 * the other's routes and properties.
 */
test('CI17j (review round 5): two concepts whose values come from the same two supersets each keep their own routes and properties, as a full listing gives them: what is put in order once for a set of supersets is put in order for one value target only', () => {
  needDecl();
  const g = smallGraph('ci17j');
  const [K1, K2] = ['W one', 'W two'];
  const b1 = g.concept('b1', 'SB1');
  const b2 = g.concept('b2', 'SB2');
  const a = g.concept('a', K1, K2);
  const row = (target, s, prop) => ({ concept: target.tapestryKey,
    step: { type: 'ENUMERATES', from: g.r(s), to: g.r(`${target.name} ${prop}`), toKind: 'property' } });
  g.input.enumerations = [
    row(b1, K1, 'p00'), row(b1, K1, 'p01'), row(b1, K1, 'p02'),
    row(b1, K2, 'p02'), row(b1, K2, 'p03'), row(b1, K2, 'p04'), row(b1, K2, 'p05'),
    row(b2, K1, 'q00'), row(b2, K2, 'q00'), row(b2, K2, 'q01'),
  ];

  const ref = fullListing(g.input);
  const want = ref.lines.map(({ all, ...l }) => l);
  const of = (to) => ref.lines.find((l) => l.type === 'PROVIDES_VALUES_FOR' && l.from === a.tapestryKey && l.to === to.tapestryKey);
  const figures = (l) => l && [l.all, l.properties, l.routes.length, l.routesLeftOut];
  assert(ref.lines.length === 2 && show(figures(of(b1))) === show([7, 6, 7, 0]) && show(figures(of(b2))) === show([3, 2, 3, 0]),
    `the shape itself: the full listing gives two lines, into b1 by 7 routes with 6 properties and into b2 by 3 with 2; got ${show(ref.lines.map((l) => [l.type, l.to === b1.tapestryKey ? 'b1' : l.to === b2.tapestryKey ? 'b2' : l.to, figures(l)]))}`);

  const res = ruleAnswered('CI17j\'s two value targets', runBatch([g.input]));
  const got = res.answers[0];
  assert(show(got) === show(want),
    `each line keeps its own routes and properties, as the full listing gives them (${ADR} Decision 2; ${ROUND4}, Direct routes: "Where it has two or more such supersets, their union is counted once for each different set of supersets", for one value target); want ${show(want)}, got ${show(got)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, seedZoo, seedTapestries, builder };
