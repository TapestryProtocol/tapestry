'use strict';
/**
 * graph list-node-relationships: a node's incoming and outgoing relationships (excluding HAS_TAG and AUTHORS),
 * summarized by type across both directions, paged independently per direction with deterministic sort and
 * neighbor classification (12 word kinds + 4 non-word kinds), plus exact tagCount and hasAuthor.
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0002-a-words-relationships-tab.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.test-plan.md (NR1-NR7)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher' (test/helpers/cypherEngine.js)
 * over hand-seeded fixture graphs.
 *
 *   NR1  route, auth, schema and refusals: listed for admin as GET /api/tapestry/graph/list-node-relationships
 *        (owner-and-admins), inputs node/types/outOffset/inOffset/limit/pov, visitor 401, stranger 403, admin matches
 *        owner, invalid/missing node -> 400, unknown/GraphChange node -> 404 unknown-node, unknown pov -> 400
 *        unknown-pov, invalid types/limit/outOffset/inOffset -> 400 invalid-input, unknown param -> 400 unknown-input
 *   NR2  HAS_TAG & AUTHORS excluded from tables and types[] while tagCount and hasAuthor record them accurately;
 *        self-loop counted once under out only; Rover check figure (1 incoming HAS_ELEMENT, 4 tags, hasAuthor false);
 *        zero-relationship word answers empty types and 0/0 buckets while keeping tagCount and hasAuthor
 *   NR3  POV filtering: pov=everyone includes unscored outsider edges and neighbors; pov=owner (and default) excludes
 *        unscored outsider edges while keeping scored peer (> cutoff) and own/TA nodes
 *   NR4  deterministic ordering (type ASC, own-name group < worked-out group < unnamed, toLower ASC, exact ASC,
 *        tapestryKey ASC), independent server paging (outOffset, inOffset, limit) with past-end clamping, and
 *        types filter narrowing matched/relationships while preserving full types[] and total counts
 *   NR5  all 16 neighbor kinds (12 word kinds + 4 non-word kinds) with isWord flag, core-role precedence, and W7
 *        worked-out names on unnamed placeholder and person-node neighbors
 *   NR6  bounded classification on a hub node (60 out + 60 in, limit=5: <= 2 * limit keys passed to classification);
 *        read-only, validates against declared result schema, signs nothing, and holds no 64-char hex literal
 *   NR7  docs/GRAPH_OPERATIONS_CATALOG.md §1 row and "At a glance" count list-node-relationships; SKILL.md names
 *        `graph list-node-relationships` under Read; CLI output matches HTTP route
 *
 * EXPECTED NOW (pre-implementation): NR1 to NR7 FAIL because src/operations/catalog/graph/list-node-relationships.js
 * does not exist yet (and NR7 finds it absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-node-relationships');

const NAME = 'list-node-relationships';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-connections/0002';

const PEER = '55'.repeat(32);
const OUTSIDER = '99'.repeat(32);
const UUID_PREFIX = '00000000-0000-4000-8000-';
const uk = (n) => `${UUID_PREFIX}${String(n).padStart(12, '0')}`;

function needDecl() {
  if (!fs.existsSync(DECL)) {
    throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
  }
}

const get = (id, query = '', caller = 'owner') => ({
  id,
  method: 'GET',
  url: query ? `${ROUTE}?${query}` : ROUTE,
  caller,
});

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(
    d && d.node && d.pov && Array.isArray(d.types) && typeof d.tagCount === 'number'
      && typeof d.hasAuthor === 'boolean' && d.out && d.in,
    `${id} answers { node, pov, types, tagCount, hasAuthor, out, in } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`,
  );
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(
    x.status === status && x.body && x.body.code === code,
    `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`,
  );
  if (input !== undefined) {
    assert(x.body.input === input, `${id}: refusal names input ${input}; got ${show(x.body.input)}`);
  }
  return x.body;
}

/**
 * Build a graph covering:
 * - firmware tapestry header + dog / word concepts
 * - Rover with 1 incoming HAS_ELEMENT from dog's superset and 4 HAS_TAG nodes (no AUTHORS)
 * - Hub word connected to all 16 neighbor kinds, self-loop, HAS_TAG, AUTHORS, scored peer, unscored outsider,
 *   worked-out unnamed placeholder/person-node, unnamed word, and multi-item sort ties
 * - Isolated word (0 non-tag/author rels, 1 tag, 1 author) and GraphChange entry
 */
function seedMainGraph() {
  const s = emptyState();
  let seq = 1;
  const k = new Map();
  const add = (id, labels, props = {}) => {
    const key = uk(seq++);
    const n = { eid: s.nextEid++, labels, props: { tapestryKey: key, pubkey: TA, ...props } };
    s.nodes.push(n);
    if (id) k.set(id, key);
    return n;
  };
  const link = (from, type, to, props = {}) => {
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props });
  };

  add('user-peer', ['NostrUser', 'TapestryNode'], { pubkey: PEER, influence: 0.25, name: 'peer user' });
  add('user-outsider', ['NostrUser', 'TapestryNode'], { pubkey: OUTSIDER, influence: 0.01, name: 'outsider user' });
  add('user-unnamed', ['NostrUser', 'TapestryNode'], { pubkey: '77'.repeat(32) });

  // Firmware tapestry concept (elements get kind 'tapestry' if no higher role matches)
  const tapH = add('tap-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:tapestry`, name: 'tapestry', created_at: 1730000000,
  });
  const tapS = add('tap-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:tapestry-superset`, name: 'superset for the concept of tapestries', created_at: 1730000000,
  });
  link(tapH, 'IS_THE_CONCEPT_FOR', tapS);

  // Word concept
  const wordH = add('word-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:word`, name: 'word', created_at: 1730000000,
  });
  const wordS = add('word-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:word-superset`, name: 'superset for the concept of words', created_at: 1730000000,
  });
  link(wordH, 'IS_THE_CONCEPT_FOR', wordS);

  // Dog concept + Rover check figure (1 incoming HAS_ELEMENT, 4 HAS_TAG, 0 AUTHORS)
  const dogH = add('dog-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:dog`, name: 'dog', pubkey: OWNER, created_at: 1730000000,
  });
  const dogS = add('dog-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:dog-superset`, name: 'superset for the concept of dogs', pubkey: OWNER, created_at: 1730000000,
  });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogS);
  link(wordS, 'IS_A_SUPERSET_OF', dogS);
  link(wordS, 'HAS_ELEMENT', dogS);

  const rover = add('rover', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Rover', pubkey: OWNER, created_at: 1730000000,
  });
  link(dogS, 'HAS_ELEMENT', rover);
  for (let i = 1; i <= 4; i++) {
    const t = add(`rover-tag-${i}`, ['NostrEventTag', 'TapestryNode'], {
      type: i === 1 ? 'd' : 't', value: `tag-${i}`, name: `tag ${i}`,
    });
    link(rover, 'HAS_TAG', t);
  }

  // Isolated word (0 non-tag/author rels, 1 tag, 1 incoming AUTHORS)
  const isolated = add('isolated', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Lonely Word', pubkey: OWNER, created_at: 1730000000,
  });
  const isoTag = add('isolated-tag', ['NostrEventTag', 'TapestryNode'], { type: 't', value: 'solo' });
  link(isolated, 'HAS_TAG', isoTag);
  const authorUser = add('author-user', ['NostrUser', 'TapestryNode'], { pubkey: '44'.repeat(32) });
  link(authorUser, 'AUTHORS', isolated);

  // Hub node to exercise every kind, self-loop, exclusions, POV, and sort order
  const hub = add('hub', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Hub Word', pubkey: OWNER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', hub);
  const hubTag = add('hub-tag', ['NostrEventTag', 'TapestryNode'], { type: 'd', value: 'hub-d' });
  link(hub, 'HAS_TAG', hubTag);
  link(authorUser, 'AUTHORS', hub);

  // Self-loop (must count once under out, never under in)
  link(hub, 'LINKS_TO', hub);

  // Core wiring targets for 8 core roles (some without Role label to verify edge-based detection too)
  const hostH = add('host-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${OWNER}:host`, name: 'alpha header', pubkey: OWNER, created_at: 1730000000,
  });
  const roleSup = add('role-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    name: 'Beta superset', pubkey: OWNER, created_at: 1730000000,
  });
  link(hostH, 'IS_THE_CONCEPT_FOR', roleSup);
  link(wordS, 'HAS_ELEMENT', hostH);
  link(wordS, 'HAS_ELEMENT', roleSup);

  const roleSchema = add('role-schema', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'gamma schema', pubkey: OWNER, created_at: 1730000000,
  });
  link(roleSchema, 'IS_THE_JSON_SCHEMA_FOR', hostH);
  link(wordS, 'HAS_ELEMENT', roleSchema);

  const rolePrimary = add('role-primary', ['Property', 'ListItem', 'TapestryNode'], {
    name: 'delta primary', pubkey: OWNER, created_at: 1730000000,
  });
  link(rolePrimary, 'IS_THE_PRIMARY_PROPERTY_FOR', hostH);
  link(wordS, 'HAS_ELEMENT', rolePrimary);

  const rolePropsSet = add('role-props-set', ['ListItem', 'TapestryNode'], {
    name: 'epsilon props set', pubkey: OWNER, created_at: 1730000000,
  });
  link(rolePropsSet, 'IS_THE_PROPERTIES_SET_FOR', hostH);
  link(wordS, 'HAS_ELEMENT', rolePropsSet);

  const roleTree = add('role-tree', ['ListItem', 'TapestryNode'], {
    name: 'zeta tree', pubkey: OWNER, created_at: 1730000000,
  });
  link(roleTree, 'IS_THE_PROPERTY_TREE_GRAPH_FOR', hostH);
  link(wordS, 'HAS_ELEMENT', roleTree);

  const roleConceptGraph = add('role-cgraph', ['ListItem', 'TapestryNode'], {
    name: 'eta concept graph', pubkey: OWNER, created_at: 1730000000,
  });
  link(roleConceptGraph, 'IS_THE_CONCEPT_GRAPH_FOR', hostH);
  link(wordS, 'HAS_ELEMENT', roleConceptGraph);

  const roleCoreGraph = add('role-core-graph', ['ListItem', 'TapestryNode'], {
    name: 'theta core graph', pubkey: OWNER, created_at: 1730000000,
  });
  link(roleCoreGraph, 'IS_THE_CORE_GRAPH_FOR', hostH);
  link(wordS, 'HAS_ELEMENT', roleCoreGraph);

  // Set, Property, Tapestry, Word
  const plainSet = add('plain-set', ['Set', 'ListItem', 'TapestryNode'], {
    name: 'iota set', pubkey: OWNER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', plainSet);

  const plainProp = add('plain-prop', ['Property', 'ListItem', 'TapestryNode'], {
    name: 'kappa property', pubkey: OWNER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', plainProp);

  const tapWord = add('tap-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'lambda tapestry', pubkey: OWNER, created_at: 1730000000,
  });
  link(tapS, 'HAS_ELEMENT', tapWord);

  const plainWord = add('plain-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'mu word', pubkey: OWNER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', plainWord);

  // Precedence check: node wired as both ConceptHeader and Superset / Set -> concept-header wins;
  // also node in both tapestry and word -> tapestry wins over plain word.
  const bothHeaderAndTap = add('multi-role-header', ['ListHeader', 'Superset', 'TapestryNode'], {
    name: 'nu multi role header', pubkey: OWNER, created_at: 1730000000,
  });
  link(tapS, 'HAS_ELEMENT', bothHeaderAndTap);

  const bothTapAndWord = add('tap-and-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'xi tap and word', pubkey: OWNER, created_at: 1730000000,
  });
  link(tapS, 'HAS_ELEMENT', bothTapAndWord);
  link(wordS, 'HAS_ELEMENT', bothTapAndWord);

  // 4 non-word kinds: placeholder (with W7 worked-out name: unnamed NostrEvent no created_at, named target via claim or uuid only),
  // person-node (unnamed NostrUser -> W7 worked-out name), outside word concept, and tag-node (non-HAS_TAG rel)
  const placeholderNamed = add('kind-placeholder', ['NostrEvent', 'TapestryNode'], {
    uuid: `39999:${OWNER}:missing-event`,
  });
  const outsideNode = add('kind-outside', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'omega outside', pubkey: OWNER, created_at: 1730000000,
  });
  const peerWord = add('peer-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'peer word', pubkey: PEER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', peerWord);

  const outsiderWord = add('outsider-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'outsider word', pubkey: OUTSIDER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', outsiderWord);

  const unnamedWord = add('unnamed-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    pubkey: OWNER, created_at: 1730000000,
  });
  link(wordS, 'HAS_ELEMENT', unnamedWord);

  const otherTag = add('other-tag', ['NostrEventTag', 'TapestryNode'], {
    type: 't', value: 'ref-tag', name: 'tag neighbor',
  });

  const personUser = s.nodes.find((n) => n.props.tapestryKey === k.get('user-unnamed'));

  // Connect hub out to all 16 kinds + outsider + peer + multi-role + sort ties
  for (const target of [
    hostH, roleSup, roleSchema, rolePrimary, rolePropsSet, roleTree, roleConceptGraph, roleCoreGraph,
    plainSet, plainProp, tapWord, plainWord, bothHeaderAndTap, bothTapAndWord,
    placeholderNamed, personUser, outsideNode, otherTag, peerWord, outsiderWord, unnamedWord,
  ]) {
    link(hub, 'RELATES_TO', target);
  }
  // Extra incoming type on hub for sort & paging checks
  link(peerWord, 'MENTIONS', hub);
  link(plainWord, 'MENTIONS', hub);
  link(outsiderWord, 'MENTIONS', hub);

  // GraphChange node (must return 404 unknown-node when queried directly, and never appear as neighbor)
  add('change', ['GraphChange', 'TapestryNode'], { name: 'a change' });
  link(hub, 'RECORDED_ON', s.nodes.find((n) => n.props.tapestryKey === k.get('change')));

  return {
    state: s,
    k: Object.fromEntries(k),
    file(dir) {
      const f = path.join(dir, 'graph.json');
      writeState(f, s);
      return f;
    },
  };
}

/**
 * Large hub graph to test independent paging, deterministic ordering, and <= 2 * limit neighbor classification.
 */
function seedPagedGraph() {
  const s = emptyState();
  let seq = 1;
  const nextKey = () => uk(seq++);
  const add = (labels, props = {}) => {
    const key = nextKey();
    const n = { eid: s.nextEid++, labels, props: { tapestryKey: key, pubkey: OWNER, ...props } };
    s.nodes.push(n);
    return n;
  };
  const link = (from, type, to) => {
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };

  const wordH = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:word`, name: 'word', pubkey: TA,
  });
  const wordS = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:word-superset`, name: 'superset for the concept of words', pubkey: TA,
  });
  link(wordH, 'IS_THE_CONCEPT_FOR', wordS);

  const hub = add(['NostrEvent', 'ListItem', 'TapestryNode'], { name: 'Big Hub' });
  link(wordS, 'HAS_ELEMENT', hub);

  // 60 outgoing (30 ALPHA_EDGE + 30 ZETA_EDGE) and 60 incoming (IN_EDGE)
  for (let i = 0; i < 60; i++) {
    const pad = String(i).padStart(2, '0');
    const outN = add(['NostrEvent', 'ListItem', 'TapestryNode'], { name: `out-${pad}` });
    link(wordS, 'HAS_ELEMENT', outN);
    link(hub, i < 30 ? 'ALPHA_EDGE' : 'ZETA_EDGE', outN);

    const inN = add(['NostrEvent', 'ListItem', 'TapestryNode'], { name: `in-${pad}` });
    link(inN, 'IN_EDGE', hub);
  }

  return {
    state: s,
    hubKey: hub.props.tapestryKey,
    file(dir) {
      const f = path.join(dir, 'graph-paged.json');
      writeState(f, s);
      return f;
    },
  };
}

let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedMainGraph();
  const file = seed.file(tmp(`${NAME}-main-`));
  const before = S.readState(file);
  const k = seed.k;
  const r = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('rover', `node=${k.rover}&pov=everyone`),
        get('isolated', `node=${k.isolated}&pov=everyone`),
        get('hub-ev', `node=${k.hub}&pov=everyone&limit=100`),
        get('hub-ow', `node=${k.hub}&pov=owner&limit=100`),
        get('hub-def', `node=${k.hub}&limit=100`),
        get('admin', `node=${k.rover}&pov=everyone`, 'admin'),
        get('visitor', `node=${k.rover}&pov=everyone`, 'visitor'),
        get('stranger', `node=${k.rover}&pov=everyone`, 'stranger'),
        get('no-node', 'pov=everyone'),
        get('bad-node', 'node=not-a-key&pov=everyone'),
        get('unknown-node', `node=${uk(99999)}&pov=everyone`),
        get('change-node', `node=${k.change}&pov=everyone`),
        get('bad-pov', `node=${k.rover}&pov=${ADMIN}`),
        get('bad-limit', `node=${k.rover}&limit=201`),
        get('bad-out-offset', `node=${k.rover}&outOffset=-1`),
        get('bad-in-offset', `node=${k.rover}&inOffset=-1`),
        get('bad-type', `node=${k.rover}&types=bad-type`),
        get('unknown-param', `node=${k.rover}&cursor=abc`),
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
      ],
      cli: [
        { id: 'cli', argv: ['graph', NAME, '--node', k.rover, '--pov', 'everyone'] },
        { id: 'cli-refusal', argv: ['graph', NAME, '--node', k.rover, '--pov', ADMIN] },
      ],
    }],
  }, { dir: tmp(`${NAME}-run-`) });
  MAIN = { a: S.answered(r), seed, before, after: S.readState(file) };
  return MAIN;
}

let DECLARED = null;
function declared() {
  needDecl();
  if (!DECLARED) {
    delete require.cache[require.resolve(DECL)];
    DECLARED = require(DECL);
  }
  return DECLARED;
}

test('NR1: listed for admin at GET /api/tapestry/graph/list-node-relationships (owner-and-admins), inputs, auth and refusals', () => {
  const { a } = main();
  const list = a.req('list');
  assert(list.status === 200, `operations listing succeeds; got ${list.status}`);
  const op = (list.body.data.operations || []).find((o) => o.name === NAME && o.group === 'graph');
  assert(op, `${NAME} appears in GET /api/tapestry/operations under graph`);
  assert(op.kind === 'read' && op.access === 'owner-and-admins', `read access is owner-and-admins; got ${show(op)}`);
  assert(op.route && op.route.method === 'GET' && op.route.path === ROUTE, `route is GET ${ROUTE}; got ${show(op.route)}`);

  const d = declared();
  for (const field of ['node', 'types', 'outOffset', 'inOffset', 'limit', 'pov']) {
    assert(d.inputs && d.inputs[field], `inputs declares ${field}`);
  }

  assert(a.req('visitor').status === 401, `visitor gets 401; got ${a.req('visitor').status}`);
  assert(a.req('stranger').status === 403, `stranger gets 403; got ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin')) === show(ok(a, 'rover')), 'admin answer matches owner answer');

  refused(a, 'no-node', 400, 'missing-input', 'node');
  refused(a, 'bad-node', 400, 'invalid-input', 'node');
  refused(a, 'unknown-node', 404, 'unknown-node', 'node');
  refused(a, 'change-node', 404, 'unknown-node', 'node');
  refused(a, 'bad-pov', 400, 'unknown-pov', 'pov');
  refused(a, 'bad-limit', 400, 'invalid-input', 'limit');
  refused(a, 'bad-out-offset', 400, 'invalid-input', 'outOffset');
  refused(a, 'bad-in-offset', 400, 'invalid-input', 'inOffset');
  refused(a, 'bad-type', 400, 'invalid-input', 'types');
  refused(a, 'unknown-param', 400, 'unknown-input', 'cursor');
});

test('NR2: excludes HAS_TAG, AUTHORS and GraphChange; reports exact tagCount and hasAuthor; self-loop once under out; Rover & empty check figures', () => {
  const { a, seed } = main();
  const rover = ok(a, 'rover');
  assert(rover.tagCount === 4 && rover.hasAuthor === false,
    `Rover holds 4 tags and no author; got tagCount=${rover.tagCount}, hasAuthor=${rover.hasAuthor}`);
  assert(rover.out.total === 0 && rover.out.relationships.length === 0,
    `Rover has 0 outgoing non-tag relationships; got ${show(rover.out)}`);
  assert(rover.in.total === 1 && rover.in.relationships.length === 1,
    `Rover has 1 incoming HAS_ELEMENT relationship; got ${show(rover.in)}`);
  const r0 = rover.in.relationships[0];
  assert(r0.type === 'HAS_ELEMENT' && r0.direction === 'in'
    && r0.from === seed.k['dog-sup'] && r0.to === seed.k.rover
    && r0.node.tapestryKey === seed.k['dog-sup'] && r0.node.kind === 'superset' && r0.node.isWord === true,
    `Rover incoming row matches check figure; got ${show(r0)}`);
  assert(show(rover.types) === show([{ type: 'HAS_ELEMENT', count: 1, out: 0, in: 1 }]),
    `Rover types summary matches; got ${show(rover.types)}`);

  const iso = ok(a, 'isolated');
  assert(iso.tagCount === 1 && iso.hasAuthor === true,
    `isolated word keeps tagCount=1, hasAuthor=true; got tagCount=${iso.tagCount}, hasAuthor=${iso.hasAuthor}`);
  assert(iso.types.length === 0 && iso.out.total === 0 && iso.in.total === 0
    && iso.out.relationships.length === 0 && iso.in.relationships.length === 0,
    `isolated word lists empty types and 0/0 out/in; got ${show(iso)}`);

  const hub = ok(a, 'hub-ev');
  assert(hub.tagCount === 1 && hub.hasAuthor === true,
    `hub keeps tagCount=1, hasAuthor=true; got tagCount=${hub.tagCount}, hasAuthor=${hub.hasAuthor}`);
  const typeNames = hub.types.map((t) => t.type);
  assert(!typeNames.includes('HAS_TAG') && !typeNames.includes('AUTHORS') && !typeNames.includes('RECORDED_ON'),
    `types exclude HAS_TAG, AUTHORS and GraphChange rels; got ${show(typeNames)}`);
  const allRows = [...hub.out.relationships, ...hub.in.relationships];
  assert(!allRows.some((r) => r.type === 'HAS_TAG' || r.type === 'AUTHORS' || r.node.tapestryKey === seed.k.change),
    'neither out nor in holds HAS_TAG, AUTHORS, or GraphChange neighbors');

  const loopsOut = hub.out.relationships.filter((r) => r.type === 'LINKS_TO' && r.from === seed.k.hub && r.to === seed.k.hub);
  const loopsIn = hub.in.relationships.filter((r) => r.type === 'LINKS_TO' && r.from === seed.k.hub && r.to === seed.k.hub);
  assert(loopsOut.length === 1 && loopsIn.length === 0,
    `self-loop appears once under out and never under in; got out=${loopsOut.length}, in=${loopsIn.length}`);
  const linksEntry = hub.types.find((t) => t.type === 'LINKS_TO');
  assert(linksEntry && linksEntry.count === 1 && linksEntry.out === 1 && linksEntry.in === 0,
    `self-loop type summary counts 1 out, 0 in; got ${show(linksEntry)}`);
});

test('NR3: pov=everyone includes unscored outsider edges; pov=owner and default leave outsider out while keeping scored peer', () => {
  const { a, seed } = main();
  const ev = ok(a, 'hub-ev');
  const ow = ok(a, 'hub-ow');
  const def = ok(a, 'hub-def');
  assert(show(ow) === show(def), 'default pov matches pov=owner');
  assert(ev.out.relationships.some((r) => r.node.tapestryKey === seed.k['outsider-word']),
    'pov=everyone keeps unscored outsider neighbor');
  assert(!ow.out.relationships.some((r) => r.node.tapestryKey === seed.k['outsider-word'])
    && !ow.in.relationships.some((r) => r.node.tapestryKey === seed.k['outsider-word']),
    'pov=owner excludes unscored outsider from both out and in');
  assert(ow.out.relationships.some((r) => r.node.tapestryKey === seed.k['peer-word'])
    && ow.in.relationships.some((r) => r.node.tapestryKey === seed.k['peer-word']),
    'pov=owner keeps scored peer (> cutoff)');
  assert(ev.out.total === ow.out.total + 1 && ev.in.total === ow.in.total + 1,
    `total reflects POV filtering (everyone out=${ev.out.total}, owner out=${ow.out.total}, everyone in=${ev.in.total}, owner in=${ow.in.total})`);
});

test('NR4: deterministic sort order, independent server paging, past-end offset clamping, and types filtering', () => {
  needDecl();
  const paged = seedPagedGraph();
  const file = paged.file(tmp(`${NAME}-paged-`));
  const r = S.runHarness({
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('p1', `node=${paged.hubKey}&pov=everyone&outOffset=0&inOffset=0&limit=25`),
        get('p2-out-only', `node=${paged.hubKey}&pov=everyone&outOffset=25&inOffset=0&limit=25`),
        get('p3-clamped', `node=${paged.hubKey}&pov=everyone&outOffset=999&inOffset=50&limit=25`),
        get('filtered', `node=${paged.hubKey}&pov=everyone&types=ZETA_EDGE&outOffset=10&inOffset=0&limit=10`),
      ],
    }],
  }, { dir: tmp(`${NAME}-paged-run-`) });
  const a = S.answered(r);

  const p1 = ok(a, 'p1');
  assert(p1.out.total === 60 && p1.out.matched === 60 && p1.out.offset === 0 && p1.out.relationships.length === 25,
    `p1 out page 1 has 25 rows of 60; got ${show({ t: p1.out.total, m: p1.out.matched, o: p1.out.offset, len: p1.out.relationships.length })}`);
  assert(p1.in.total === 61 && p1.in.matched === 61 && p1.in.offset === 0 && p1.in.relationships.length === 25,
    `p1 in page 1 has 25 rows of 61 (HAS_ELEMENT + 60 IN_EDGE); got ${show({ t: p1.in.total, m: p1.in.matched, o: p1.in.offset, len: p1.in.relationships.length })}`);
  assert(p1.out.relationships.every((x, i) => x.type === 'ALPHA_EDGE' && x.node.name === `out-${String(i).padStart(2, '0')}`),
    'p1 out rows sorted by type ASC then name ASC');

  const p2 = ok(a, 'p2-out-only');
  assert(p2.out.offset === 25 && p2.in.offset === 0
    && p2.out.relationships[0].node.name === 'out-25'
    && p2.in.relationships[0].node.tapestryKey === p1.in.relationships[0].node.tapestryKey
    && show(p2.in) === show(p1.in),
    'advancing outOffset leaves inOffset page 1 untouched');

  const p3 = ok(a, 'p3-clamped');
  assert(p3.out.offset === 50 && p3.out.relationships.length === 10
    && p3.in.offset === 50 && p3.in.relationships.length === 11,
    `past-end outOffset clamps to last page offset 50; got out.offset=${p3.out.offset}, len=${p3.out.relationships.length}`);

  const fil = ok(a, 'filtered');
  assert(fil.out.total === 60 && fil.out.matched === 30 && fil.out.offset === 10 && fil.out.relationships.length === 10
    && fil.out.relationships.every((x) => x.type === 'ZETA_EDGE'),
    'types filter narrows matched and rows without changing total or full types[]');
  assert(fil.in.total === 61 && fil.in.matched === 0 && fil.in.relationships.length === 0,
    `in matched is 0 when only ZETA_EDGE is selected; got ${show(fil.in)}`);
  assert(fil.types.map((t) => t.type).length === 4,
    `full types summary stays complete when filtered; got ${show(fil.types)}`);
});

test('NR5: all 16 neighbor kinds (12 word + 4 non-word), precedence, and W7 worked-out names', () => {
  const { a, seed } = main();
  const hub = ok(a, 'hub-ev');
  const byKey = new Map(hub.out.relationships.map((r) => [r.node.tapestryKey, r.node]));

  const want = [
    ['host-header', 'concept-header', true],
    ['role-sup', 'superset', true],
    ['role-schema', 'json-schema', true],
    ['role-primary', 'primary-property', true],
    ['role-props-set', 'set-of-properties', true],
    ['role-tree', 'property-tree-graph', true],
    ['role-cgraph', 'concept-graph', true],
    ['role-core-graph', 'core-nodes-graph', true],
    ['plain-set', 'set', true],
    ['plain-prop', 'property', true],
    ['tap-word', 'tapestry', true],
    ['plain-word', 'word', true],
    ['multi-role-header', 'concept-header', true],
    ['tap-and-word', 'tapestry', true],
    ['kind-placeholder', 'placeholder', false],
    ['user-unnamed', 'person-node', false],
    ['kind-outside', 'outside', false],
    ['other-tag', 'tag-node', false],
  ];

  for (const [id, kind, isWord] of want) {
    const n = byKey.get(seed.k[id]);
    assert(n, `${id} present in hub out relationships`);
    assert(n.kind === kind && n.isWord === isWord,
      `${id}: want kind=${kind}, isWord=${isWord}; got kind=${n.kind}, isWord=${n.isWord}`);
  }

  // Worked-out names: unnamed NostrUser -> W7[3] ("person ..."), unnamed NostrEvent no created_at -> placeholder without name -> null (or worked-out if target named);
  // ordinary unnamed word has workedOutName === null
  const person = byKey.get(seed.k['user-unnamed']);
  assert(person.name === null && typeof person.workedOutName === 'string' && person.workedOutName.includes('77777777'),
    `unnamed person-node carries W7 workedOutName with 8 pubkey chars; got ${show(person)}`);
  const unnamedW = byKey.get(seed.k['unnamed-word']);
  assert(unnamedW.name === null && unnamedW.workedOutName === null,
    `ordinary unnamed word carries null name and null workedOutName; got ${show(unnamedW)}`);
});

test('NR6: bounded neighbor classification (<= 2*limit keys), read-only, schema-valid, signs nothing, no 64-hex literal', () => {
  needDecl();
  const paged = seedPagedGraph();
  const file = paged.file(tmp(`${NAME}-bounded-`));
  const before = S.readState(file);
  const limit = 5;
  const r = S.runHarness({
    spy: true,
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [get('bounded', `node=${paged.hubKey}&pov=everyone&limit=${limit}`)],
    }],
  }, { dir: tmp(`${NAME}-bounded-run-`) });
  const a = S.answered(r);
  const d = ok(a, 'bounded');
  assert(d.out.relationships.length === limit && d.in.relationships.length === limit,
    `bounded page returns ${limit} rows per side`);

  const after = S.readState(file);
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), 'only graph.read calls run');
  for (const entry of log) {
    const p = entry.params || {};
    if (Array.isArray(p.keys)) {
      assert(p.keys.length <= 2 * limit,
        `conceptsOf batch bounded to <= ${2 * limit} page neighbors; got ${p.keys.length}`);
    }
    if (Array.isArray(p.wordKeys)) {
      assert(p.wordKeys.length <= 2 * limit,
        `wiring batch bounded to <= ${2 * limit} page neighbors; got ${p.wordKeys.length}`);
    }
  }

  // Validate declared result schema against all main answers
  const decl = declared();
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const validate = new Ajv({ allErrors: true, strict: false }).compile(decl.result && decl.result.schema);
  const { a: mainA, before: mainBefore, after: mainAfter } = main();
  for (const id of ['rover', 'isolated', 'hub-ev', 'hub-ow']) {
    const ans = ok(mainA, id);
    assert(validate(ans), `${id} answer matches declared result schema; errors: ${show(validate.errors)}`);
  }
  assert(validate(d), `bounded answer matches schema; errors: ${show(validate.errors)}`);
  assert(show({ nodes: mainAfter.nodes, rels: mainAfter.rels }) === show({ nodes: mainBefore.nodes, rels: mainBefore.rels }),
    'graph is unmodified');
  assert(Array.isArray(mainA.spy) && mainA.spy.length === 0, `no signing or key reads; spy: ${show(mainA.spy)}`);
  const src = fs.readFileSync(DECL, 'utf8');
  assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${NAME}.js holds no 64-character hex literal`);
});

test('NR7: GRAPH_OPERATIONS_CATALOG.md §1 row & "At a glance", SKILL.md, and CLI match the HTTP route', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const token of ['tapestry-explorer-connections/0002', `Built: \`GET ${ROUTE}\``, '`node`', '`tagCount`', '`hasAuthor`']) {
    assert(row.includes(token), `catalog §1 ${NAME} row mentions ${token}; got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among Graph reads; ${counted.join('; ')}`);

  const skill = fs.readFileSync(SKILL, 'utf8');
  const readRow = skill.split('\n').find((l) => l.startsWith('| Read |')) || '';
  assert(readRow.includes('`graph list-node-relationships`'), `SKILL.md jobs table Read row lists \`graph list-node-relationships\``);
  const readSection = skill.slice(skill.indexOf('## Read'), skill.indexOf('## Make'));
  assert(readSection.includes('`graph list-node-relationships`'), `SKILL.md ## Read section describes \`graph list-node-relationships\``);

  const { a } = main();
  const cmd = a.cmd('cli');
  assert(cmd.code === 0, `CLI graph ${NAME} exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  assert(show(JSON.parse(cmd.stdout)) === show(a.req('rover').body), 'CLI stdout equals route body');
  const bad = a.cmd('cli-refusal');
  assert(bad.code === 1 && show(JSON.parse(bad.stdout)) === show(a.req('bad-pov').body), 'CLI refusal exits 1 and matches route refusal');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
