'use strict';
/**
 * The sweep: every operation that walks a class thread, called over loops graph link-set made — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.md (AC12 to AC15)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0102-link-set-allows-a-loop.md (Decisions 13, 14, 16)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.test-plan.md (SW1 to SW25)
 *
 * Stack-free. The calls run through test/helpers/operationsHarness.js over test/helpers/cypherGraphFake.js, every
 * statement run by test/helpers/cypherEngine.js, on test/helpers/classThreadSeed.js's loopGraph() once six loops are made
 * with graph link-set (the plan's table: Ring, Self, Tri, Knot, Toys, Waters). The run is one child process, killed at
 * 60 seconds: the harness writes each call's id to a progress file before it sends it, so a kill names the call in flight.
 * Each call must also return inside 5 seconds. `rules check-brain` and `rules check` run in a child of their own over the
 * same engine, as sets-reached.test.js runs check-brain. Three readers the harness can't reach over a fake run in a child
 * of their own, each with the same kill: export nostr's scope and send order (SW21), the class-thread pull with its
 * relays and Neo4j stubbed (SW22), and the derive step with Neo4j stubbed onto the engine (SW23).
 *
 *   SW1–SW20  the calls of Decision 13's table, each answered as the plan says; SW10b, graph create-element of a value
 *             firmware's form of an enumeration reads from a source on a loop (story graph-operations-first-slice #123);
 *             SW26, graph create-set under a set on a
 *             loop, which SW24 found walks a class thread too; SW27, rules list-rules after the installed firmware's
 *             reader reads the graph-rule concept's rules through a loop (F3, which story graph-operations-first-slice
 *             #111 added beside F1)
 *   SW21      export nostr's scope over the loops: each node once; the two sets of Ring go out together, by tapestryKey
 *   SW22      the class-thread pull of a curator's thread holding a loop: each set fetched once, the walk ends
 *   SW23      the derive step: a set on a loop lists itself among its indirect child and parent sets
 *   SW24      every file that walks a class thread is on the sweep's list with its count of paths, and each listed
 *             operation has a call; SW24b, the shapes of a reader its patterns see (what they can't see is at READERS)
 *   SW25      the four rewritten statements take each node once (DISTINCT) before their test or count
 *   SW28      the guard on the write path (the owner's protected concepts) over the loops: an admin's writes answer in
 *             time, and each is refused or passes as the guard says, on a loop of two protected concepts too
 *   SW29      the guard's class-thread walks each take each node once (WITH DISTINCT) in the clause after the walk
 *   SW30      word's thread over loops (story graph-operations-first-slice #104, review finding 1): on the word graph of
 *             test/helpers/conceptGraph.js, a ring with a knot in it under pet's superset and a loop above the set that
 *             holds mug's JSON schema node; graph unlink-set and graph link-set of owed supersets (owedWordLink, and
 *             firmwarePrunes under word's superset), then lifecycle migrate word-over-concepts' plan and apply through
 *             the lifecycle fake, each ending inside its time
 *   SW31      graph list-concept-relationships of cat over the loops (story tapestry-explorer-read #4, ADR
 *             tapestry-explorer-read/0004 Amendment 1): each relationship of its class thread once, Self's link to
 *             itself and both ways round each ring among them, inside its time
 *   SW32      graph list-validation-nodes, check-node and list-node-concepts of Robin (bird and fish, each under the
 *             other, and dog), Tom (cat, through Ring A, and dog) and Felix (cat, through Self) over the loops (story
 *             tapestry-explorer-read #5, ADR tapestry-explorer-read/0005 Decision 1 and Consequences): each concept,
 *             JSON Schema node and set once, inside its time. _word.js joins READERS with its one path, and
 *             _conceptParts.js's ops gain graph list-validation-nodes (conceptOrder over placementGraph). Story
 *             tapestry-explorer-read #6 (ADR tapestry-explorer-read/0006 Consequences) adds graph list-node-fields of
 *             the same three to SW32, and to _word.js's ops; its paths stay 1.
 *   SW33      graph check-elements of Robin's concepts over the loops (story tapestry-explorer-read #7, ADR
 *             tapestry-explorer-read/0007 Decision 2 and Consequences): bird and fish (each under the other, round the
 *             Waters loop) with Robin, Nemo and Coral, Robin asked twice of bird; dog with Robin, Tom, Rex and Max; and
 *             cat with Tom (through Ring A) and Felix (through Self). Each answers inside its time, each key once, each
 *             an element, and cat's JSON schema node one check for each. _walk.js's ops gain graph check-elements, whose
 *             walk up from the keys given is conceptsOf; SW24 also asks that each listed operation is declared.
 *   SW34      graph picture over the loops (story tapestry-explorer-search-tapestries #3, ADR
 *             tapestry-explorer-search-tapestries/0001 Decision 1): answers inside its time with each pair, solid
 *             relationship and join pair once, both directions of the Waters superset loop present, zero self-joins
 *             on same-concept loops, the schema join from Fish into Cats schema, and the set join through Over from
 *             shelf to json-data-type. picture.js joins READERS with its one path.
 *
 * EXPECTED NOW for story tapestry-explorer-read #5: SW24 fails, since _word.js, which READERS lists, does not exist
 * yet; SW32 fails, since none of the three reads is built (ADR tapestry-explorer-read/0005 Decision 2). Every other
 * test passes as before.
 *
 * EXPECTED NOW for story tapestry-explorer-read #6: SW32 fails, since graph list-node-fields isn't built, so its calls
 * answer 404 (ADR tapestry-explorer-read/0006 Decision 1). SW24 passes: the sweep has its call, and _word.js's count of
 * paths is unchanged. Every other test passes as before.
 *
 * EXPECTED NOW for story tapestry-explorer-read #7: SW24 fails, since graph check-elements, which READERS lists under
 * _walk.js, has no declaration yet (src/operations/catalog/graph/check-elements.js); SW33 fails, since its calls answer
 * 404 until the read is built (ADR tapestry-explorer-read/0007 Decision 2). Every other test passes as before.
 *
 * Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Implementation notes; its test plan) adds graph
 * lookup-name, which walks up from each match with _walk.js's conceptsOf and runs _elements.js's findRepeat over the
 * concept's class thread: READERS lists it under both files, and SW40 calls it over the loops for Robin of bird (round
 * the Waters loop) and Tom of cat (through Ring A).
 * EXPECTED NOW for that story: SW24 fails, since graph lookup-name, which READERS lists, has no declaration yet
 * (src/operations/catalog/graph/lookup-name.js); SW40 fails, since its calls answer 404 until the read is built. Every
 * other test passes as before.
 *
 * Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010 Decision 1) adds graph list-element-moves, which
 * walks the class thread of each of the node's concepts (_conceptParts.js's setsWalk) and up from each set with
 * _elements.js's conceptsReaching: READERS lists its file, and SW41 calls it over the loops for Robin (bird and fish,
 * round the Waters loop, and dog) and Tom (cat, through Ring A, and dog), before the writes.
 *
 * Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decisions 1, 2, 3 and 5; plan
 * engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md) moves list-nodes'
 * shared pieces into _nodeRows.js, which writes the class-thread pattern down from the headers once (one
 * variable-length path): graph list-words walks it down (threadDown), and graph list-nodes with words=false tests it in
 * an EXISTS (notWord). READERS lists _nodeRows.js with both reads. graph check-nodes walks up from the keys given with
 * _walk.js's conceptsOf and orders a word's concepts with _conceptParts.js's placementGraph, and so does graph
 * list-nodes for the rows of a page: _walk.js's and _conceptParts.js's ops gain both. Before the writes:
 *   SW42      graph list-words, and graph list-nodes with words=false and without, over the loops: each word once, Robin,
 *             Tom, Felix, Nemo, Coral, Rex and Max among them; the words are the rows list-nodes gives the kind word;
 *             words=false lists every other row once and no word, its total the rows' total less the words; Robin's,
 *             Tom's and Felix's rows list their concepts once each, as list-node-concepts does
 *   SW43      graph check-nodes of Robin, Tom and Felix, Robin asked twice: one entry each, in the order first asked,
 *             each a word with list-nodes' row, and each (JSON Schema node, concept) pair check-node checks once
 * EXPECTED NOW for that story (pre-implementation): SW24 fails, since graph list-words and graph check-nodes, which
 * READERS lists, have no declaration yet, and _nodeRows.js does not exist; SW42 and SW43 fail, since list-words' and
 * check-nodes' calls answer 404 and list-nodes refuses words until the reads are built. With the server half built,
 * every test passes.
 *
 * Story concept-sets-workspace #2 (ADR concept-sets-workspace/0002 Decision 6) adds _locks.js, whose two paths walk up
 * from a page's elements: to the concepts reaching each (L2) and to each of the page's sets (L4); it also walks up from
 * a listed set with conceptsReaching. READERS lists it under graph list-elements, and SW44 calls graph list-elements
 * with sets over the loops: cat, Ring A and Self, before the writes. Added at that story's Implementation, when SW24
 * found the new file, which its test plan had left out.
 *
 * Story tapestry-explorer-concept-headers-only #1 (ADR tapestry-explorer-concept-headers-only/0001 Decision 1) adds graph
 * concept-integration, whose two upward walks from the supersets and from the sets that hold concept headers run up the
 * class thread with no bound: READERS lists its file with its two paths, and SW45 calls it over the loops, before the
 * writes. EXPECTED NOW for that story: SW24 fails, since concept-integration.js, which READERS lists, does not exist yet;
 * SW45 fails, since its call answers 404 until the read is built. Every other test passes as before.
 *
 * Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Amendment 1, point 4) has graph list-set-links walk up
 * from each set of the page to the concepts atom and tapestry value, for its linkRefused: READERS lists its file with its
 * one path, and SW46 calls it of cat over the loops, before the writes. Added at that story's fixes, when SW24 found the
 * walk, which its test plan had left out.
 *
 * Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003) has graph describe-atoms walk up from a word to every
 * set over it: READERS lists _atomPlaces.js with its one path, and SW47 calls it of Tom, Rex, Felix and Robin over the
 * loops, before the writes. Added at that story's review, when SW24 found the walk, which its test plan had left out.
 *
 * Story graph-health-overview #2 (ADR graph-health-overview/0002) adds graph list-node-status, which walks down from the
 * headers to every node a concept reaches, and graph check-validation, which walks up from the keys given with _walk.js's
 * conceptsOf: READERS lists the first's file with its one path, and both under the files they share. SW48 calls both over
 * the loops, before the writes. Added at that story's Implementation, when SW24 found the walk, which its test plan had
 * left out.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const CT = require('../../helpers/classThreadSeed');
const CG = require('../../helpers/cypherGraphFake');
const SG = require('../../helpers/searchGraph');
const H = require('../../helpers/installedFirmwareGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the sweep of every class-thread reader over loops');

const GRAPH = '/api/tapestry/graph';
const KILL_MS = 60000;
const CALL_MS = 5000;
const TASK_ID = /\b[A-Z]\d+\.\d+/;

// ── the seed, and the loops made over it ──
let SEED = null;
const RULE_THROUGH_LOOP = 'word-types-hold-concept-keys';
function seed() {
  if (SEED) return SEED;
  const g = CT.loopGraph();
  // The set concept's JSON schema, firmware's own, which graph create-set's guard reads (SW26).
  g.node('Sets schema', ['NostrEvent', 'ListItem', 'JSONSchema'], { uuid: `39999:${CT.TA}:set-schema`, name: 'JSON schema for the concept of sets', pubkey: CT.TA, kind: 39999, id: 'ab'.repeat(32) });
  g.tags('Sets schema', [['d', 'set-schema'], ['json', fs.readFileSync(path.join(CT.FIRMWARE, 'concepts/set/json-schema.json'), 'utf8')]]);
  g.rel('IS_THE_JSON_SCHEMA_FOR', 'Sets schema', 'fw:set');
  // Firmware's form of an enumeration (story graph-operations-first-slice #123): from fish's superset, on the Waters
  // loop, into cat's JSON schema at cat.friend. SW10b's create-element reads fish's class thread through the loop.
  g.rel('ENUMERATES', 'Fish', 'Cats schema');
  Object.assign(g.state.rels[g.state.rels.length - 1].props, { sourcePath: 'fish.slug', destinationPath: 'cat.friend' });
  // The graph-rule concept at firmware's address, its twelve rules in two sets on a loop: Graph rules ─▶ Rules ─▶
  // Rules A ─▶ Rules B ─▶ Rules A, rules 1 to 6 in Rules A and 7 to 12 in Rules B. The installed firmware's reader reads
  // them with F3 when it loads, before every operation (SW27). The loop is seeded, as an old route could make one: the
  // reader loads at the run's first call, before the loops below are made.
  g.concept('graph-rule', { header: 'Graph rule', superset: 'Graph rules', headerName: 'graph rule', supersetName: 'superset for the concept of graph rules' });
  g.rel('HAS_ELEMENT', 'fw:superset/superset', 'Graph rules');
  g.rel('HAS_ELEMENT', 'fw:set/superset', 'Graph rules');
  for (const [name, under] of [['Rules', 'Graph rules'], ['Rules A', 'Rules'], ['Rules B', 'Rules A']]) {
    g.set(name, { under: [under] });
    g.rel('HAS_ELEMENT', 'fw:set/superset', name);
  }
  g.link('Rules B', 'Rules A');
  for (const r of H.RULES) {
    const n = `rule ${r.name}`;
    const says = r.name === RULE_THROUGH_LOOP ? { says: 'read through the loop' } : {};
    g.node(n, ['NostrEvent', 'ListItem'], { uuid: `39999:${CT.TA}:rule-${r.name}`, name: r.name, pubkey: CT.TA, kind: 39999, id: 'cd'.repeat(32) });
    g.tags(n, [['d', `rule-${r.name}`], ['json', JSON.stringify(H.ruleJson(r, says))]]);
    g.rel('HAS_ELEMENT', r.number <= 6 ? 'Rules A' : 'Rules B', n);
  }
  const state = JSON.parse(JSON.stringify(g.state));
  // graph search's full-text index, online, as test/helpers/searchGraph.js keeps it (SW8).
  state.fulltextIndexes = [{ ...SG.INDEX, state: 'ONLINE', populationPercent: 100 }];
  // A node the builder makes has no created_at, which the reads take for a placeholder the import left: graph
  // delete-concept leaves one as it is, and rules check-brain judges none. Here each stands for its letter (SW16, SW19).
  for (const n of state.nodes) if (n.labels.includes('NostrEvent') && n.props.created_at == null) n.props.created_at = 1700000000;
  SEED = { g, k: g.keys, state };
  return SEED;
}
const keyOf = (n) => seed().k[n];
const nameOf = (key) => seed().g.names[key] || key;
const qs = (params) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(params)) for (const x of [].concat(v)) u.append(k, String(x)); return u.toString(); };
const get = (id, op, params) => ({ id, method: 'GET', url: `${GRAPH}/${op}?${qs(params)}`, caller: 'owner' });
const post = (id, op, body) => ({ id, method: 'POST', url: `${GRAPH}/${op}`, caller: 'owner', body });
const link = (id, set, parent, k = seed().k) => post(id, 'link-set', { set: k[set], parent: k[parent] });

/** The six loops of the plan's table, each one link-set call; over the keys `k` of a graph, the sweep's by default. */
const LOOPS = (k) => [
  link('loop-ring', 'Ring A', 'Ring B', k),
  link('loop-self', 'Self', 'Self', k),
  link('loop-tri', 'Tri A', 'Tri C', k),
  link('loop-knot', 'Knot A', 'Knot B', k),
  link('loop-toys', 'Toys', 'Box', k),
  link('loop-waters-fish', 'Fish', 'Birds', k),
  link('loop-waters-birds', 'Birds', 'Fish', k),
];

/** SW42's pages of 200 by offset, for list-nodes with words=false and without: more than the loops' graph holds. */
const SW42_PAGES = 3;

/** SW47's words, in and out of the loops. */
const ATOMS_OF = ['Tom', 'Rex', 'Felix', 'Robin'];

/** The sweep's calls, in order: the reads first, then the writes, each on sets of its own. */
const CALLS = () => {
  const k = seed().k;
  const ev = { pov: 'everyone', limit: 200 };
  return [
    get('sw1', 'walk', { from: k.Cats, types: 'IS_A_SUPERSET_OF', direction: 'out', depth: 6, ...ev }),
    get('sw2', 'walk', { from: k['Ring B'], types: 'IS_A_SUPERSET_OF', direction: 'in', depth: 6, ...ev }),
    get('sw3-cat', 'list-elements', { concept: k.cat, ...ev }),
    get('sw3-ring-a', 'list-elements', { set: k['Ring A'], ...ev }),
    get('sw3-ring-b', 'list-elements', { set: k['Ring B'], ...ev }),
    get('sw3-ring-b-direct', 'list-elements', { set: k['Ring B'], direct: true, ...ev }),
    get('sw3-tri-b', 'list-elements', { set: k['Tri B'], ...ev }),
    get('sw3-side', 'list-elements', { set: k.Side, ...ev }),
    get('sw3-self', 'list-elements', { set: k.Self, ...ev }),
    get('sw4', 'list-sets', { concept: k.cat, ...ev }),
    get('sw31', 'list-concept-relationships', { concept: k.cat, ...ev }),
    ...['Robin', 'Tom', 'Felix'].flatMap((n) => [
      get(`sw32-vn-${n}`, 'list-validation-nodes', { node: k[n], pov: 'everyone' }),
      get(`sw32-ck-${n}`, 'check-node', { node: k[n], pov: 'everyone' }),
      get(`sw32-nc-${n}`, 'list-node-concepts', { node: k[n], pov: 'everyone' }),
      get(`sw32-nf-${n}`, 'list-node-fields', { node: k[n], pov: 'everyone' }),
    ]),
    get('sw33-bird', 'check-elements', { concept: k.bird, nodes: [k.Robin, k.Nemo, k.Coral, k.Robin], pov: 'everyone' }),
    get('sw33-fish', 'check-elements', { concept: k.fish, nodes: [k.Robin, k.Nemo, k.Coral], pov: 'everyone' }),
    get('sw33-dog', 'check-elements', { concept: k.dog, nodes: [k.Robin, k.Tom, k.Rex, k.Max], pov: 'everyone' }),
    get('sw33-cat', 'check-elements', { concept: k.cat, nodes: [k.Tom, k.Felix], pov: 'everyone' }),
    get('sw5-cat', 'describe-concept', { concept: k.cat, pov: 'everyone' }),
    get('sw5-bird', 'describe-concept', { concept: k.bird, pov: 'everyone' }),
    get('sw5-fish', 'describe-concept', { concept: k.fish, pov: 'everyone' }),
    get('sw6-self', 'describe-node', { node: k.Self, pov: 'everyone' }),
    get('sw6-tom', 'describe-node', { node: k.Tom, pov: 'everyone' }),
    get('sw6-robin', 'describe-node', { node: k.Robin, pov: 'everyone' }),
    get('sw7-cat', 'list-misfits', { concept: k.cat, ...ev }),
    get('sw7-all', 'list-misfits', ev),
    get('sw8', 'search', { q: 'Rex', concept: k.cat, ...ev }),
    get('sw9', 'list-concepts', { placement: true, ...ev }),
    get('sw34', 'picture', { pov: 'everyone' }),
    ...['Robin', 'Tom', 'Felix', 'Self', 'Ring A'].map((n) => get(`sw35-${n}`, 'list-node-relationships', { node: k[n], pov: 'everyone' })),
    get('sw36-describe', 'describe-relationship', { type: CT.PROP, from: k['Ring A'], to: k['Ring B'], pov: 'everyone' }),
    get('sw36-record', 'find-relationship-record', { type: CT.PROP, from: k['Ring A'], to: k['Ring B'], pov: 'everyone' }),
    get('sw37-links', 'list-node-links', { node: k.Robin, pov: 'everyone' }),
    get('sw38-describe-non-word', 'describe-non-word', { node: k.Robin, pov: 'everyone' }),
    get('sw38-lookup-nodes', 'lookup-nodes', { nodes: [k.Robin, k.Self], pov: 'everyone' }),
    get('sw39-describe-part', 'describe-part', { node: k['Ring A'], pov: 'everyone' }),
    get('sw40-robin', 'lookup-name', { name: 'Robin', concept: k.bird, pov: 'everyone' }),
    get('sw40-tom', 'lookup-name', { name: 'tom', concept: k.cat, pov: 'everyone' }),
    get('sw41-robin', 'list-element-moves', { node: k.Robin }),
    get('sw41-tom', 'list-element-moves', { node: k.Tom }),
    // Story tapestry-explorer-validation #1: list-words, list-nodes with words=false and without, and check-nodes.
    get('sw42-words', 'list-words', { pov: 'everyone', limit: 200 }),
    ...Array.from({ length: SW42_PAGES }, (_, i) => [
      get(`sw42-nodes-${i}`, 'list-nodes', { pov: 'everyone', limit: 200, offset: i * 200 }),
      get(`sw42-other-${i}`, 'list-nodes', { pov: 'everyone', limit: 200, offset: i * 200, words: false }),
    ]).flat(),
    get('sw43', 'check-nodes', { nodes: [k.Robin, k.Tom, k.Felix, k.Robin], pov: 'everyone' }),
    get('sw44-cat', 'list-elements', { concept: k.cat, ...ev, sets: true }),
    get('sw44-ring-a', 'list-elements', { set: k['Ring A'], ...ev, sets: true }),
    get('sw44-self', 'list-elements', { set: k.Self, ...ev, sets: true }),
    get('sw45', 'concept-integration', { pov: 'everyone' }),
    get('sw46', 'list-set-links', { concept: k.cat, limit: 200 }),
    ...ATOMS_OF.map((n) => get(`sw47-${n}`, 'describe-atoms', { node: k[n], pov: 'everyone' })),
    get('sw48-status', 'list-node-status', { pov: 'everyone' }),
    get('sw48-validation', 'check-validation', { nodes: SW42_NAMES.map((n) => k[n]), pov: 'everyone' }),
    get('sw50', 'check-reduction-states', { nodes: SW42_NAMES.map((n) => k[n]), pov: 'everyone' }),
    { id: 'sw27', method: 'GET', url: '/api/tapestry/rules/list-rules', caller: 'owner' },
    post('sw10', 'create-element', { concept: k.cat, name: 'Kit', set: k['Ring B'] }),
    post('sw11', 'add-to-concept', { node: k.Nemo, concept: k.cat, set: k['Ring A'] }),
    post('sw26', 'create-set', { parent: k['Ring B'], name: 'Litter' }),
    post('sw12', 'move-element', { node: k.Tom, from: k['Ring A'], to: k['Ring B'] }),
    post('sw13', 'remove-from-concept', { node: k.Rex, concept: k.cat, set: k['Ring A'] }),
    post('sw14', 'remove-from-concept', { node: k.Robin, concept: k.bird }),
    post('sw15-ring-a', 'delete-set', { set: k['Ring A'] }),
    post('sw15-self', 'delete-set', { set: k.Self }),
    post('sw15-dry', 'delete-set', { set: k['Ring A'], dryRun: true }),
    post('sw16', 'delete-concept', { concept: k.bird }),
    link('sw17', 'Side', 'Tri B'),
    post('sw18', 'unlink-set', { set: k['Tri A'], parent: k['Tri C'] }),
    post('sw10b', 'create-element', { concept: k.cat, name: 'Kat', fields: { friend: 'Coral' } }),
    // Story graph-operations-first-slice #134: a rename walks the concept's class thread for its elements.
    post('sw49', 'update-concept', { concept: k.cat, name: 'feline' }),
  ];
};

/** The run: the loops, then the calls, one harness child killed at KILL_MS, naming the call in flight. */
let SWEEP = null;
function sweep() {
  if (SWEEP) return SWEEP;
  const dir = tmp('loops-sweep-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, JSON.parse(JSON.stringify(seed().state)));
  const progress = path.join(dir, 'progress.txt');
  const r = S.runHarness({ progressFile: progress, timeoutMs: KILL_MS, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [...LOOPS(), ...CALLS()] }] }, { dir, timeout: KILL_MS });
  const sent = fs.existsSync(progress) ? fs.readFileSync(progress, 'utf8').trim().split('\n').filter(Boolean) : [];
  const killed = !r.data || (r.child && (r.child.signal || r.child.error));
  assert(!killed, `the sweep didn't end inside ${KILL_MS / 1000} seconds; the call in flight: ${sent[sent.length - 1] || '(none sent)'}; ${(r.child.stderr || '').split('\n').slice(-4).join(' | ')}`);
  const a = S.answered(r);
  for (const q of LOOPS()) {
    const x = a.req(q.id);
    assert(x.status === 200 && x.body && x.body.data && x.body.data.outcome === 'linked', `the loop ${q.id} must be made by graph link-set first; got ${x.status} ${show(x.body).slice(0, 400)}`);
  }
  const slow = Object.values(a.requests).filter((x) => x.ms > CALL_MS).map((x) => `${x.id} ${x.ms} ms`);
  SWEEP = { a, file, slow };
  return SWEEP;
}
function ok(id) {
  const { a, slow } = sweep();
  const x = a.req(id);
  assert(!slow.some((s) => s.startsWith(`${id} `)), `${id} took more than ${CALL_MS / 1000} seconds: ${slow.join(', ')}`);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
function refused(id, status, code) {
  const x = sweep().a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v));
const same = (a, b) => canon(a) === canon(b);
const sorted = (list) => [...list].sort();
const namesOf = (list) => sorted(list.map((x) => nameOf(x.tapestryKey || x)));
const once = (list) => list.length === new Set(list).size;
const graph = () => CG.readState(sweep().file);
const links = (state, parent, set, type = CT.PROP) => CT.relsBetween(state, keyOf(parent), keyOf(set), type);

const THIRTEEN = ['Ring A', 'Ring B', 'Self', 'Tri A', 'Tri B', 'Tri C', 'Side', 'Knot A', 'Knot B', 'Top', 'Mid', 'Lower', 'Low'];
const SEVEN = ['Tom', 'Rex', 'Odd', 'Felix', 'Luna', 'Milo', 'Max'];

test('SW1 [AC12]: graph walk from Cats\' superset down meets the thirteen sets once each, at their distance', () => {
  const d = ok('sw1');
  const sets = d.nodes.filter((n) => n.depth > 0);
  assert(once(sets.map((n) => n.tapestryKey)), `each node once; got ${show(namesOf(sets))}`);
  const at = Object.fromEntries(sets.map((n) => [nameOf(n.tapestryKey), n.depth]));
  const want = { 'Ring A': 1, Self: 1, 'Tri A': 1, 'Knot A': 1, 'Knot B': 1, Top: 1, Low: 1, 'Ring B': 2, 'Tri B': 2, Side: 2, Mid: 2, 'Tri C': 3, Lower: 3 };
  assert(same(at, want), `the thirteen, each at its distance; want ${show(want)}; got ${show(at)}`);
});

test('SW2 [AC12]: graph walk up from Ring B meets Ring A, then Cats\' superset; Ring B isn\'t met again', () => {
  const d = ok('sw2');
  const met = d.nodes.filter((n) => n.depth > 0).map((n) => [nameOf(n.tapestryKey), n.depth]);
  assert(same(met, [['Ring A', 1], ['Cats', 2]]), `Ring A at 1, Cats at 2, nothing else; got ${show(met)}`);
});

test('SW3 [AC12]: graph list-elements counts each element once: by concept, and by each set on a loop', () => {
  assert(same(namesOf(ok('sw3-cat').elements), sorted(SEVEN)), `cat: the seven once each; got ${show(namesOf(ok('sw3-cat').elements))}`);
  for (const id of ['sw3-ring-a', 'sw3-ring-b']) assert(same(namesOf(ok(id).elements), sorted(['Tom', 'Rex', 'Odd'])), `${id}: Tom, Rex, Odd; got ${show(namesOf(ok(id).elements))}`);
  assert(same(namesOf(ok('sw3-ring-b-direct').elements), sorted(['Rex', 'Odd'])), `Ring B direct: Rex, Odd; got ${show(namesOf(ok('sw3-ring-b-direct').elements))}`);
  assert(same(namesOf(ok('sw3-tri-b').elements), sorted(['Luna', 'Milo'])), `Tri B: Luna, Milo; got ${show(namesOf(ok('sw3-tri-b').elements))}`);
  assert(same(namesOf(ok('sw3-side').elements), ['Milo']), `Side: Milo; got ${show(namesOf(ok('sw3-side').elements))}`);
  assert(same(namesOf(ok('sw3-self').elements), ['Felix']), `Self: Felix; got ${show(namesOf(ok('sw3-self').elements))}`);
});

test('SW4 [AC12]: graph list-sets of cat: the superset and the thirteen once each; inside names each direct holder, itself for Self', () => {
  const d = ok('sw4');
  const keys = d.sets.map((s) => s.tapestryKey);
  assert(once(keys) && same(namesOf(d.sets), sorted(['Cats', ...THIRTEEN])), `Cats and the thirteen once each; got ${show(namesOf(d.sets))}`);
  const inside = (n) => namesOf((d.sets.find((s) => s.tapestryKey === keyOf(n)) || {}).inside || []);
  assert(same(inside('Ring A'), sorted(['Cats', 'Ring B'])), `Ring A inside Cats and Ring B; got ${show(inside('Ring A'))}`);
  assert(same(inside('Self'), sorted(['Cats', 'Self'])), `Self inside Cats and itself; got ${show(inside('Self'))}`);
  assert(same(inside('Tri A'), sorted(['Cats', 'Tri C'])), `Tri A inside Cats and Tri C; got ${show(inside('Tri A'))}`);
});

test('SW31 [AC12, AC13; story tapestry-explorer-read #4, ADR 0004 Amendment 1]: graph list-concept-relationships of cat lists each relationship of its class thread once: its superset, the nineteen links among the sets, Self\'s to itself and both ways round each ring, and the seven elements, inside its time', () => {
  const d = ok('sw31');
  const row = (r) => `${r.type} ${nameOf(r.from.tapestryKey)} > ${nameOf(r.to.tapestryKey)}`;
  const rows = d.relationships.map(row);
  assert(once(rows), `each relationship once; got ${show(rows)}`);
  const want = [
    'IS_THE_CONCEPT_FOR cat > Cats',
    ...['Top', 'Low', 'Self', 'Knot A', 'Knot B', 'Tri A', 'Ring A'].map((n) => `${CT.PROP} Cats > ${n}`),
    ...[['Ring A', 'Ring B'], ['Ring B', 'Ring A'], ['Self', 'Self'], ['Tri A', 'Tri B'], ['Tri B', 'Tri C'], ['Tri C', 'Tri A'], ['Tri A', 'Side'],
      ['Knot A', 'Knot B'], ['Knot B', 'Knot A'], ['Top', 'Mid'], ['Mid', 'Lower'], ['Lower', 'Low']].map(([a, b]) => `${CT.PROP} ${a} > ${b}`),
    ...[['Ring A', 'Tom'], ['Ring B', 'Rex'], ['Ring B', 'Odd'], ['Self', 'Felix'], ['Tri C', 'Luna'], ['Side', 'Milo'], ['Knot B', 'Max']].map(([a, b]) => `HAS_ELEMENT ${a} > ${b}`),
  ];
  assert(same(sorted(rows), sorted(want)), `the 27 rows of cat's class thread; missing ${show(want.filter((w) => !rows.includes(w)))}; extra ${show(rows.filter((r) => !want.includes(r)))}`);
  assert(d.total === want.length && d.cursor === null && d.leftOut === 0, `total ${want.length} on one page, none left out; got total ${d.total}, cursor ${show(d.cursor)}, leftOut ${d.leftOut}`);
  const off = d.relationships.filter((r) => r.classThread !== true).map(row);
  assert(!off.length, `each row is the class thread's; got ${show(off)}`);
});

test('SW32 [AC12, AC13; story tapestry-explorer-read #5, ADR 0005 Decision 1; story #6, ADR 0006 Consequences]: graph list-validation-nodes, check-node, list-node-concepts and list-node-fields of Robin, Tom and Felix answer inside their time over the loops, each concept, JSON Schema node and set once: Robin reads bird, dog and fish, Tom cat and dog, Felix cat; cat\'s JSON schema node is one row, one check and one schema for Tom and Felix', () => {
  const want = { Robin: ['bird', 'dog', 'fish'], Tom: ['cat', 'dog'], Felix: ['cat'] };
  const schemas = { Robin: [], Tom: ['Cats schema'], Felix: ['Cats schema'] };
  for (const n of Object.keys(want)) {
    const vn = ok(`sw32-vn-${n}`);
    const concepts = vn.concepts.map((c) => c.tapestryKey);
    assert(once(concepts) && same(namesOf(vn.concepts), sorted(want[n])), `${n}: list-validation-nodes names each concept once, a loop ending the walk up (ADR tapestry-explorer-read/0005 Decision 1); got ${show(vn.concepts.map((c) => nameOf(c.tapestryKey)))}`);
    assert(once(vn.validationNodes.map((r) => r.tapestryKey)) && same(namesOf(vn.validationNodes), sorted(schemas[n])), `${n}: each JSON Schema node one row; got ${show(namesOf(vn.validationNodes))}`);
    const ck = ok(`sw32-ck-${n}`);
    assert(once(ck.checks.map((c) => c.schema.tapestryKey)) && same(namesOf(ck.checks.map((c) => c.schema)), sorted(schemas[n])), `${n}: check-node checks each JSON Schema node once; got ${show(ck.checks.map((c) => nameOf(c.schema.tapestryKey)))}`);
    const nc = ok(`sw32-nc-${n}`);
    assert(once(nc.concepts.map((c) => c.tapestryKey)) && same(namesOf(nc.concepts), sorted(want[n])), `${n}: list-node-concepts names each concept once; got ${show(nc.concepts.map((c) => nameOf(c.tapestryKey)))}`);
    const twice = nc.concepts.filter((c) => !once(c.sets.map((s) => s.tapestryKey)));
    assert(!twice.length, `${n}: each concept's sets once; got ${show(twice)}`);
    const nf = ok(`sw32-nf-${n}`);
    assert(once(nf.concepts.map((c) => c.tapestryKey)) && same(namesOf(nf.concepts), sorted(want[n])), `${n}: list-node-fields names each concept once (ADR tapestry-explorer-read/0006 Consequences); got ${show(nf.concepts.map((c) => nameOf(c.tapestryKey)))}`);
    assert(once(nf.schemas.map((s) => s.schema.tapestryKey)) && same(namesOf(nf.schemas.map((s) => s.schema)), sorted(schemas[n])), `${n}: list-node-fields gives each JSON Schema node once; got ${show(nf.schemas.map((s) => nameOf(s.schema.tapestryKey)))}`);
  }
  const robin = ok('sw32-nc-Robin');
  const setsOf = (c) => namesOf((robin.concepts.find((x) => nameOf(x.tapestryKey) === c) || { sets: [] }).sets);
  assert(same(setsOf('fish'), ['Birds']) && same(setsOf('bird'), ['Birds']) && same(setsOf('dog'), ['Dogs']), `Robin is held directly by Birds, in bird's thread and in fish's, which reaches it round the Waters loop, and by Dogs; got ${show({ bird: setsOf('bird'), fish: setsOf('fish'), dog: setsOf('dog') })}`);
});

test('SW33 [AC12, AC13; story tapestry-explorer-read #7, ADR 0007 Decision 2]: graph check-elements of Robin\'s concepts answers inside its time over the loops, each key once and each an element: bird and fish with Robin, Nemo and Coral (Robin asked twice of bird), dog with Robin, Tom, Rex and Max; and cat with Tom and Felix, its JSON schema node one check for each', () => {
  const want = { bird: ['Robin', 'Nemo', 'Coral'], fish: ['Robin', 'Nemo', 'Coral'], dog: ['Robin', 'Tom', 'Rex', 'Max'], cat: ['Tom', 'Felix'] };
  for (const c of Object.keys(want)) {
    const d = ok(`sw33-${c}`);
    const nodes = d.elements.map((e) => e.node);
    assert(once(nodes) && same(nodes.map(nameOf), want[c]), `${c}: one entry for each key asked, once, in the order first asked, a loop ending the walk up from each key (ADR tapestry-explorer-read/0007 Decision 2); got ${show(nodes.map(nameOf))}`);
    const strays = d.elements.filter((e) => e.element !== true).map((e) => nameOf(e.node));
    assert(!strays.length, `${c}: each key asked is an element of ${c}, reached through the loops; got element false for ${show(strays)}`);
    const schemas = c === 'cat' ? ['Cats schema'] : [];
    assert(once(d.schemas.map((s) => s.tapestryKey)) && same(namesOf(d.schemas), sorted(schemas)), `${c}: schemas lists each JSON Schema node of ${c} once; got ${show(namesOf(d.schemas))}`);
    for (const e of d.elements) {
      const pairs = e.checks.map((ch) => `${ch.schema.tapestryKey} ${ch.concept.tapestryKey}`);
      assert(once(pairs) && same(namesOf(e.checks.map((ch) => ch.schema)), sorted(schemas)), `${c}, ${nameOf(e.node)}: one check for each JSON Schema node of ${c}, once; got ${show(e.checks.map((ch) => [nameOf(ch.schema.tapestryKey), nameOf(ch.concept.tapestryKey)]))}`);
    }
  }
});

test('SW34 [AC12, AC13; story tapestry-explorer-search-tapestries #3, ADR 0001 Decision 1]: graph picture answers inside its time over the six loops with each pair, solid relationship and join once, both Waters superset links, zero self-joins, Fish to Cats schema join, and Over set join from shelf to json-data-type', () => {
  const d = ok('sw34');
  assert(once(d.pairs.map((p) => p.concept.tapestryKey)), `each concept header appears once in pairs; got ${show(d.pairs.map((p) => nameOf(p.concept.tapestryKey)))}`);
  const relIds = d.relationships.map((r) => `${r.type} ${r.from} > ${r.to}`);
  assert(once(relIds), `each solid relationship appears once; got ${show(relIds)}`);
  assert(relIds.includes(`${CT.PROP} ${keyOf('Birds')} > ${keyOf('Fish')}`), 'Waters superset loop includes IS_A_SUPERSET_OF Birds -> Fish');
  assert(relIds.includes(`${CT.PROP} ${keyOf('Fish')} > ${keyOf('Birds')}`), 'Waters superset loop includes IS_A_SUPERSET_OF Fish -> Birds');
  const joinKeys = d.joins.map((j) => j.concepts.join(':'));
  assert(once(joinKeys), `each join concept pair appears once; got ${show(joinKeys)}`);
  assert(d.joins.every((j) => j.concepts.length === 2 && j.concepts[0] !== j.concepts[1]), `same-concept loops never emit self-joins; got ${show(d.joins.filter((j) => j.concepts[0] === j.concepts[1]))}`);
  const joinBetween = (a, b) => d.joins.find((j) => j.concepts.includes(keyOf(a)) && j.concepts.includes(keyOf(b)));
  const fishCat = joinBetween('fish', 'cat');
  assert(fishCat && fishCat.items.some((i) => i.kind === 'schema' && i.type === 'ENUMERATES' && i.from.tapestryKey === keyOf('Fish') && i.to.tapestryKey === keyOf('Cats schema') && i.fromConcept === keyOf('fish') && i.toConcept === keyOf('cat')),
    `schema join from Fish into Cats schema is present; got ${show(fishCat)}`);
  const shelfType = joinBetween('shelf', 'fw:json-data-type');
  assert(shelfType && shelfType.items.some((i) => i.kind === 'set' && i.type === CT.PROP && i.from.tapestryKey === keyOf('Over') && i.to.tapestryKey === keyOf('fw:json-data-type/superset') && i.fromConcept === keyOf('shelf') && i.toConcept === keyOf('fw:json-data-type')),
    `set join through Over from shelf to json-data-type is present; got ${show(shelfType)}`);
});

test('SW35 [AC12, AC13; story tapestry-explorer-connections #5, ADR 0002 Decision 1]: graph list-node-relationships of Robin, Tom, Felix, Self and Ring A answers inside its time over the six loops, excludes HAS_TAG and AUTHORS, and lists Self\'s self-loop once under out only', () => {
  for (const n of ['Robin', 'Tom', 'Felix', 'Ring A']) {
    const d = ok(`sw35-${n}`);
    assert(d.node && d.node.tapestryKey === keyOf(n) && Array.isArray(d.types), `${n}: list-node-relationships returns summary`);
    const all = [...d.out.relationships, ...d.in.relationships];
    assert(!all.some((r) => r.type === 'HAS_TAG' || r.type === 'AUTHORS'), `${n}: HAS_TAG and AUTHORS excluded`);
  }
  const self = ok('sw35-Self');
  const selfOut = self.out.relationships.filter((r) => r.type === CT.PROP && r.from === keyOf('Self') && r.to === keyOf('Self'));
  const selfIn = self.in.relationships.filter((r) => r.type === CT.PROP && r.from === keyOf('Self') && r.to === keyOf('Self'));
  assert(selfOut.length === 1 && selfIn.length === 0,
    `Self's loop to itself appears once under out and never under in; got out=${selfOut.length}, in=${selfIn.length}`);
});

test('SW36 [AC12, AC13; story tapestry-explorer-connections #7, ADR 0003 Decision 1]: graph describe-relationship and find-relationship-record answer inside their time over the six loops', () => {
  const dr = ok('sw36-describe');
  assert(dr.type === CT.PROP && dr.from.tapestryKey === keyOf('Ring A') && dr.to.tapestryKey === keyOf('Ring B')
    && dr.from.place && dr.from.place.as === 'set' && dr.from.place.concept.tapestryKey === keyOf('cat'),
  `SW36 describe-relationship over loop; got ${show(dr)}`);
  const fr = ok('sw36-record');
  assert(fr.type === CT.PROP && fr.record === null, `SW36 find-relationship-record over loop; got ${show(fr)}`);
});

test('SW38 [AC12, AC13; story tapestry-explorer-nodes #2, ADR 0002 Decisions 1 and 2]: graph describe-non-word and lookup-nodes answer inside their time over the six loops', () => {
  const dnw = ok('sw38-describe-non-word');
  assert(dnw.kind === 'word' && dnw.node && dnw.node.tapestryKey === keyOf('Robin'), `SW38 describe-non-word; got ${show(dnw)}`);
  const ln = ok('sw38-lookup-nodes');
  assert(Array.isArray(ln.nodes) && ln.nodes.length === 2 && ln.nodes.every((n) => n.exists), `SW38 lookup-nodes; got ${show(ln)}`);
});

test('SW39 [AC12, AC13; story tapestry-explorer-connections #6, ADR 0007 Decision 1]: graph describe-part answers inside its time over the six loops', () => {
  const dp = ok('sw39-describe-part');
  assert(dp.role === 'set' && dp.set && dp.concept && dp.concept.tapestryKey === keyOf('cat'), `SW39 describe-part over loop; got ${show(dp)}`);
});

test('SW40 [AC12, AC13; story tapestry-explorer-change #5, ADR tapestry-explorer-change/0005 Decision 1]: graph lookup-name of Robin in bird and of Tom in cat answers inside its time over the six loops, each match once, its concepts once each, and the repeat create-element would answer', () => {
  const want = { robin: ['Robin', 'bird', ['bird', 'dog', 'fish']], tom: ['Tom', 'cat', ['cat', 'dog']] };
  for (const [id, [name, concept, concepts]] of Object.entries(want)) {
    const d = ok(`sw40-${id}`);
    const keys = (d.matches || []).map((m) => m.tapestryKey);
    assert(once(keys) && same(namesOf(keys), [name]) && d.total === 1, `SW40 ${id}: one match, ${name}, once; got ${show(namesOf(keys))}, total ${show(d.total)}`);
    const m = d.matches[0];
    const cs = (m.concepts || []).map((c) => c.tapestryKey);
    assert(once(cs) && same(namesOf(cs), concepts), `SW40 ${id}: ${name}'s concepts each once, a loop ending the walk up; got ${show(namesOf(cs))}`);
    assert(m.inConcept === true, `SW40 ${id}: ${name} is in ${concept}; got ${show(m.inConcept)}`);
    assert(d.repeat && d.repeat.tapestryKey === keyOf(name), `SW40 ${id}: the repeat is ${name}, found through ${concept}'s class thread over the loop; got ${show(d.repeat)}`);
  }
});

test('SW41 [AC12, AC13; story tapestry-explorer-change #10, ADR tapestry-explorer-change/0010 Decision 1]: graph list-element-moves of Robin and Tom answers inside its time over the six loops, each concept once, each set Robin or Tom leaves once in its concept, and each set it may go into once', () => {
  const want = { robin: ['Robin', ['bird', 'dog', 'fish']], tom: ['Tom', ['cat', 'dog']] };
  for (const [id, [name, concepts]] of Object.entries(want)) {
    const d = ok(`sw41-${id}`);
    assert(d.node === keyOf(name) && d.refused === null, `SW41 ${id}: the answer is ${name}'s, not refused; got ${show({ node: d.node, refused: d.refused })}`);
    const cs = d.concepts.map((c) => c.concept);
    assert(once(cs) && same(namesOf(cs), concepts), `SW41 ${id}: ${name}'s concepts each once, a loop ending the walk; got ${show(namesOf(cs))}`);
    for (const c of d.concepts) {
      const froms = c.moves.map((m) => m.from);
      assert(froms.length > 0 && once(froms), `SW41 ${id} ${nameOf(c.concept)}: each set ${name} is directly in once; got ${show(froms.map(nameOf))}`);
      for (const m of c.moves) {
        const to = m.to.map((t) => t.tapestryKey);
        assert(once(to) && !to.includes(m.from), `SW41 ${id} ${nameOf(c.concept)} from ${nameOf(m.from)}: each set it may go into once, and not the set it leaves; got ${show(to.map(nameOf))}`);
      }
    }
  }
});

/** list-nodes' rows of pages `${prefix}-<i>`, joined, stopping at a page whose offset is not the one asked (the last page again). */
function sw42Rows(prefix) {
  const rows = [];
  let total = null;
  for (let i = 0; i < SW42_PAGES; i++) {
    const d = ok(`${prefix}-${i}`);
    total = d.total;
    if (d.offset !== i * 200) break;
    rows.push(...d.nodes);
  }
  assert(rows.length === total, `guard: ${SW42_PAGES} pages of 200 hold every row of ${prefix}; got ${rows.length} of ${show(total)}`);
  return { rows, total };
}
const VADR = 'ADR tapestry-explorer-validation/0001';
const SW42_NAMES = ['Robin', 'Tom', 'Felix'];

test('SW42 [AC12, AC13; story tapestry-explorer-validation #1, ADR 0001 Decisions 1, 3 and 5]: graph list-words, and graph list-nodes with words=false and without, answer inside their time over the six loops: each word once, the words the rows list-nodes gives the kind word; words=false lists every other row once and no word; each row\'s concepts once', () => {
  const w = ok('sw42-words');
  const words = w.words.map((x) => x.tapestryKey);
  assert(w.cursor === null && w.total === words.length, `guard: list-words answers every word on one page of 200; got total ${show(w.total)}, ${words.length} listed, cursor ${show(w.cursor)}`);
  assert(once(words), `each word once, though the loops reach it by many routes (${VADR} Decision 1: each node once, walked down from the headers); got ${show(words.map(nameOf))}`);
  const strays = ['Robin', 'Tom', 'Felix', 'Nemo', 'Coral', 'Rex', 'Max'].filter((n) => !words.includes(keyOf(n)));
  assert(!strays.length, `each element reached through the loops is a word; missing ${show(strays)}`);
  const all = sw42Rows('sw42-nodes');
  const other = sw42Rows('sw42-other');
  const rowKeys = all.rows.map((r) => r.tapestryKey);
  assert(once(rowKeys), `list-nodes lists each row once over the loops; got ${rowKeys.length} rows, ${new Set(rowKeys).size} keys`);
  const wordRows = all.rows.filter((r) => r.kind === 'word').map((r) => r.tapestryKey);
  assert(same(sorted(wordRows), sorted(words)), `list-words lists exactly the rows list-nodes gives the kind word (${VADR} Decision 1); list-words ${show(sorted(words.map(nameOf)))}, list-nodes' words ${show(sorted(wordRows.map(nameOf)))}`);
  const otherKeys = other.rows.map((r) => r.tapestryKey);
  const words2 = other.rows.filter((r) => r.kind === 'word').map((r) => nameOf(r.tapestryKey));
  assert(once(otherKeys) && !words2.length, `words=false lists each row once and no word (${VADR} Decision 3); got ${otherKeys.length} rows, ${new Set(otherKeys).size} keys, words ${show(words2)}`);
  assert(same(sorted(otherKeys), sorted(all.rows.filter((r) => r.kind !== 'word').map((r) => r.tapestryKey))), `words=false lists every row of every other kind list-nodes lists (${VADR} Decision 3); got ${otherKeys.length}, want ${all.rows.length - wordRows.length}`);
  assert(other.total === all.total - wordRows.length, `words=false's total is the rows' total less the words; got ${show(other.total)}, want ${all.total - wordRows.length}`);
  for (const n of SW42_NAMES) {
    const row = all.rows.find((r) => r.tapestryKey === keyOf(n));
    const cs = ((row && row.concepts) || []).map((c) => c.tapestryKey);
    const want = namesOf(ok(`sw32-nc-${n}`).concepts);
    assert(row && row.kind === 'word' && once(cs) && same(namesOf(cs), want), `${n}'s row lists its concepts once each, as list-node-concepts does, a loop ending the walk up: ${show(want)}; got ${show(row && namesOf(cs))}`);
  }
});

test('SW43 [AC12, AC13; story tapestry-explorer-validation #1, ADR 0001 Decision 2]: graph check-nodes of Robin, Tom and Felix (Robin asked twice) answers inside its time over the six loops: one entry each, in the order first asked, each a word with list-nodes\' row, and each pair of JSON Schema node and concept check-node checks once', () => {
  const d = ok('sw43');
  const nodes = d.entries.map((e) => e.node);
  assert(same(nodes, SW42_NAMES.map(keyOf)), `one entry for each key asked, once, in the order first asked (${VADR} Decision 2); got ${show(nodes.map(nameOf))}`);
  const rowOf = new Map(sw42Rows('sw42-nodes').rows.map((r) => [r.tapestryKey, r]));
  for (const e of d.entries) {
    const n = nameOf(e.node);
    assert(e.word === true && same(e.row, rowOf.get(e.node)), `${n}: a word, with the row list-nodes gives it over the loops (${VADR} Decision 2); got word ${show(e.word)}, row ${show(e.row)}`);
    const pairs = e.checks.map((ch) => `${ch.schema.tapestryKey} ${ch.concept.tapestryKey}`);
    const theirs = ok(`sw32-ck-${n}`).checks.map((ch) => `${ch.schema.tapestryKey} ${ch.concept.tapestryKey}`);
    assert(once(pairs) && same(sorted(pairs), sorted(theirs)), `${n}: each (JSON Schema node, concept) pair check-node checks, once; got ${show(e.checks.map((ch) => [nameOf(ch.schema.tapestryKey), nameOf(ch.concept.tapestryKey)]))}, check-node's ${show(theirs.length)}`);
  }
});

test('SW44 [AC12, AC13; story concept-sets-workspace #2, ADR concept-sets-workspace/0002 Decision 6]: graph list-elements with sets of cat, Ring A and Self answers inside its time over the six loops: the elements it lists without sets, each set of each element once, each with its two reasons', () => {
  const REMOVE = ['tag-node', 'made-elsewhere', 'reserved-key', 'not-a-set', 'last-concept', 'firmware-membership', 'author-claim', null];
  const MOVE = ['tag-node', 'made-elsewhere', 'not-a-set', 'properties-set', 'firmware-membership', 'author-claim', null];
  for (const [id, plain] of [['cat', 'sw3-cat'], ['ring-a', 'sw3-ring-a'], ['self', 'sw3-self']]) {
    const d = ok(`sw44-${id}`);
    const keys = d.elements.map((e) => e.tapestryKey);
    assert(same(keys, ok(plain).elements.map((e) => e.tapestryKey)), `SW44 ${id}: the elements ${plain} lists, in its order; got ${show(namesOf(keys))}`);
    for (const e of d.elements) {
      const sets = e.sets.map((x) => x.tapestryKey);
      assert(sets.length > 0 && once(sets), `SW44 ${id} ${nameOf(e.tapestryKey)}: each set that holds it once, a loop ending the walk; got ${show(sets.map(nameOf))}`);
      for (const x of e.sets) {
        assert(REMOVE.includes(x.removeRefused) && MOVE.includes(x.moveRefused), `SW44 ${id} ${nameOf(e.tapestryKey)} in ${nameOf(x.tapestryKey)}: both reasons, each a code or null; got ${show(x)}`);
      }
    }
    assert(id === 'cat' ? Object.prototype.hasOwnProperty.call(d, 'addRefused') : !Object.prototype.hasOwnProperty.call(d, 'addRefused'), `SW44 ${id}: addRefused for a concept's listing only; got ${show(d.addRefused)}`);
  }
});

test('SW45 [AC12; story tapestry-explorer-concept-headers-only #1, ADR 0001 Decision 1]: graph concept-integration answers inside its time over the six loops: each line once, bird subsumes fish and fish subsumes bird round the Waters loop, no concept subsumes itself, each concept once, and every route a simple path', () => {
  const d = ok('sw45');
  const keys = d.concepts.map((c) => c.tapestryKey);
  assert(once(keys), `each concept header once; got ${show(keys.map(nameOf))}`);
  const ids = d.lines.map((l) => `${l.type} ${nameOf(l.from)} > ${nameOf(l.to)}`);
  assert(once(ids), `each line once by its type and its two ends; got ${show(ids)}`);
  assert(ids.includes('SUBSUMES bird > fish') && ids.includes('SUBSUMES fish > bird'), `round the Waters loop bird subsumes fish and fish subsumes bird; got ${show(ids.filter((x) => x.startsWith('SUBSUMES')))}`);
  assert(d.lines.every((l) => l.type !== 'SUBSUMES' || l.from !== l.to), `no concept subsumes itself, though its superset sits on a loop; got ${show(ids.filter((x) => /SUBSUMES (\S+) > \1$/.test(x)))}`);
  for (const l of d.lines) {
    for (const r of l.routes) {
      const met = [r[0].from.tapestryKey, ...r.map((st) => st.to.tapestryKey)];
      assert(r.length > 0 && once(met), `${l.type} ${nameOf(l.from)} > ${nameOf(l.to)}: each route meets each node once; got ${show(met.map(nameOf))}`);
    }
  }
});

test('SW46 [AC12; story node-reduction-verdict #2, ADR node-reduction-verdict/0002 Amendment 1, point 4]: graph list-set-links of cat answers inside its time over the six loops: the sets list-sets gives, each once, none refusing a link', () => {
  const d = ok('sw46');
  const keys = d.sets.map((x) => x.tapestryKey);
  assert(once(keys) && same(keys, ok('sw4').sets.map((x) => x.tapestryKey)), `each set of cat once, as list-sets gives them; got ${show(keys.map(nameOf))}`);
  assert(d.sets.every((x) => x.linkRefused === null), `cat is neither atom nor tapestry value, so none of its sets refuses a link; got ${show(d.sets.filter((x) => x.linkRefused !== null).map((x) => nameOf(x.tapestryKey)))}`);
});

test('SW47 [AC12; story node-reduction-verdict #3, ADR node-reduction-verdict/0003 Decision 2]: graph describe-atoms of Tom, Rex, Felix and Robin answers inside its time over the six loops: in each concept the sets on the way down to the word, each once, with the superset first and one of them holding the word', () => {
  for (const n of ATOMS_OF) {
    const d = ok(`sw47-${n}`);
    assert(d.concepts.length && once(d.concepts.map((c) => c.tapestryKey)), `${n}: its concepts, each once; got ${show(d.concepts.map((c) => c.name))}`);
    for (const c of d.concepts) {
      const keys = c.sets.map((s) => s.tapestryKey);
      assert(once(keys) && c.sets[0].superset && c.sets.some((s) => s.holds), `${n} in ${c.name}: each set once, the superset first, and one that holds it; got ${show(c.sets.map((s) => [nameOf(s.tapestryKey), s.holds]))}`);
      assert(c.sets.every((s) => s.inside.every((k) => keys.includes(k))), `${n} in ${c.name}: inside names only the sets given`);
    }
  }
});

test('SW48 [AC12, AC13; story graph-health-overview #2, ADR graph-health-overview/0002 Decisions 1 to 3]: graph list-node-status and graph check-validation answer inside their time over the six loops: a row for each word list-words lists, once, with its concepts once each; each orphan once; every count one of whole nodes', () => {
  const d = ok('sw48-status');
  const words = d.rows.filter((r) => r.kind === 'word').map((r) => r.tapestryKey);
  assert(d.words === words.length && once(words) && same(sorted(words), sorted(ok('sw42-words').words.map((w) => w.tapestryKey))), `a row for each word list-words lists, once; got ${words.length} rows, the count ${show(d.words)}`);
  for (const n of SW42_NAMES) {
    const row = d.rows.find((r) => r.tapestryKey === keyOf(n));
    const cs = row.concepts.map((i) => d.concepts[i].tapestryKey);
    assert(once(cs) && same(namesOf(cs), namesOf(ok(`sw32-nc-${n}`).concepts)) && row.orphan === false, `${n}: its concepts once each, as list-node-concepts gives them, and no orphan; got ${show(namesOf(cs))}`);
  }
  const orphans = d.rows.filter((r) => r.orphan).map((r) => r.tapestryKey);
  // The seed's one tag with no tapestryKey has a row for that, and is counted among the tags.
  const keyless = d.rows.filter((r) => r.orphan && r.kind === 'tag-node' && r.key === 'missing').length;
  assert(once(orphans) && orphans.length - keyless === d.orphans.others, `each listed orphan once; got ${orphans.length} rows, ${keyless} of them a tag with no tapestryKey, the count ${show(d.orphans.others)}`);
  const { total, ...kinds } = d.orphans;
  assert(Object.values(kinds).every((x) => x >= 0) && total === Object.values(kinds).reduce((a, b) => a + b, 0) && total + d.words <= d.total, `the loops count no node twice: no kind below 0, and the words and orphans within the total; got ${show(d.orphans)}, words ${d.words}, total ${d.total}`);
  assert(same(ok('sw48-validation').entries.map((e) => e.node), SW42_NAMES.map(keyOf)), 'check-validation: one entry for each word asked, in the order asked');
});

test('SW50 [AC12, AC13; story graph-node-reduction #1, ADR graph-node-reduction/0001 Decision 1]: graph check-reduction-states answers inside its time over the six loops: one entry for each word asked, in the order asked, each with a state', () => {
  const { entries } = ok('sw50');
  assert(same(entries.map((e) => e.node), SW42_NAMES.map(keyOf)) && entries.every((e) => e.state !== null), show(entries.map((e) => [nameOf(e.node), e.state])));
});

test('SW5 [AC12]: graph describe-concept: cat counts seven elements and the seven sets directly under its superset; bird and fish answer the same three', () => {
  const cat = ok('sw5-cat');
  assert(cat.elements.kept === 7 && same(namesOf(cat.elements.first || []), sorted(SEVEN)), `cat: 7 elements, the seven once each; got ${show(cat.elements)}`);
  const listed = namesOf(cat.sets.listed || []);
  assert(same(listed, sorted(['Ring A', 'Self', 'Tri A', 'Knot A', 'Knot B', 'Top', 'Low'])), `directly under Cats; got ${show(listed)}`);
  for (const id of ['sw5-bird', 'sw5-fish']) {
    const d = ok(id);
    assert(d.elements.kept === 3 && same(namesOf(d.elements.first || []), sorted(['Robin', 'Nemo', 'Coral'])), `${id}: 3 elements, Robin, Nemo and Coral; got ${show(d.elements)}`);
  }
});

test('SW6 [AC12]: graph describe-node: Self\'s link to itself once among its outgoing and once among its incoming relationships; Tom\'s concepts cat and dog once each; Robin\'s bird, fish and dog', () => {
  const self = ok('sw6-self');
  // A link from a node to itself starts and ends at it, so it is one of each list, as Neo4j reads it either way.
  const toSelf = (list) => (list || []).filter((r) => r.type === CT.PROP && r.from === keyOf('Self') && r.to === keyOf('Self'));
  assert(toSelf(self.relationships.out).length === 1, `Self's link to itself once among its outgoing relationships; got ${show(self.relationships.out)}`);
  assert(toSelf(self.relationships.in).length === 1, `and once among its incoming ones; got ${show(self.relationships.in)}`);
  const conceptsOf = (d) => namesOf(d.concepts);
  assert(same(conceptsOf(ok('sw6-tom')), sorted(['cat', 'dog'])), `Tom: cat and dog, once each; got ${show(conceptsOf(ok('sw6-tom')))}`);
  assert(same(conceptsOf(ok('sw6-robin')), sorted(['bird', 'dog', 'fish'])), `Robin: bird, fish and dog; got ${show(conceptsOf(ok('sw6-robin')))}`);
});

test('SW7 [AC12]: graph list-misfits names Odd once, by concept and over every concept', () => {
  const cat = ok('sw7-cat');
  assert(same(namesOf(cat.elements.filter((e) => e.outcome !== 'fits')), ['Odd']), `concept cat: Odd, once; got ${show(cat.elements.map((e) => [nameOf(e.tapestryKey), e.outcome]))}`);
  const all = ok('sw7-all');
  const odd = all.elements.filter((e) => e.tapestryKey === keyOf('Odd'));
  assert(odd.length === 1, `no concept: Odd once; got ${show(all.elements.map((e) => nameOf(e.tapestryKey)))}`);
});

test('SW8 [AC12]: graph search for Rex within cat finds Rex once', () => {
  const d = ok('sw8');
  assert(same(d.matches.map((m) => nameOf(m.tapestryKey)), ['Rex']), `Rex, once; got ${show(d.matches.map((m) => nameOf(m.tapestryKey)))}`);
});

test('SW9 [AC12]: graph list-concepts with placement: bird and fish read outside; cat under none, as before the loops', () => {
  const d = ok('sw9');
  const of = (n) => d.concepts.find((c) => c.tapestryKey === keyOf(n));
  for (const n of ['bird', 'fish']) assert(of(n) && of(n).placement && of(n).placement.reading === 'outside', `${n} reads outside; got ${show(of(n) && of(n).placement)}`);
  assert(of('cat') && of('cat').placement && of('cat').placement.reading === 'under-none' && same(of('cat').placement.chain, []), `cat sits under no concept; got ${show(of('cat') && of('cat').placement)}`);
});

test('SW10b [story 123]: create-element of Kat, whose cat.friend firmware\'s form of the link enumerates from fish, a superset on a loop: made, Coral given by fish\'s class thread, in Reef below Fish', () => {
  const made = ok('sw10b');
  assert(made.outcome === 'created', `Kat is made, rule 10 reading fish's class thread through the loop; got ${show(made)}`);
});

test('SW10, SW11 [AC12]: create-element in Ring B and add-to-concept of Nemo with set Ring A', () => {
  const made = ok('sw10');
  assert(made.outcome === 'created', `Kit is made; got ${show(made)}`);
  assert(CT.relsBetween(graph(), keyOf('Ring B'), made.element && made.element.tapestryKey, 'HAS_ELEMENT') === 1, `Kit is in Ring B, by one link; got ${show(made.element)}`);
  const added = ok('sw11');
  assert(added.outcome === 'added', `Nemo is added to cat; got ${show(added)}`);
});

test('SW27 [AC12]: rules list-rules, after a load whose F3 reads the graph-rule concept\'s class thread through a loop, ends and answers the twelve rules the graph holds', () => {
  const d = ok('sw27');
  assert(d.bookRead === true, `the rulebook was read from the graph; got ${show(d.bookRead)}`);
  const got = d.rules.map((r) => [r.number, r.name]);
  const want = H.RULES.map((r) => [r.number, r.name]);
  assert(same(got, want), `the twelve rules, by number; want ${show(want)}; got ${show(got)}`);
  const says = Object.fromEntries(d.rules.map((r) => [r.name, r.says]));
  assert(says[RULE_THROUGH_LOOP] === 'read through the loop' && says['set-has-a-parent'] === 'set-has-a-parent says', `each rule's words are the graph's, Rules B's as well as Rules A's; got ${show([says[RULE_THROUGH_LOOP], says['set-has-a-parent']])}`);
});

test('SW26 [AC12]: create-set under Ring B, a set on a loop: created, and cat\'s class thread reaches it, named once', () => {
  const d = ok('sw26');
  assert(d.outcome === 'created' && same(d.set.parents, [keyOf('Ring B')]), `Litter is made under Ring B; got ${show(d)}`);
  assert(same((d.threads || []).map((t) => nameOf(t.concept)), ['cat']), `cat's thread reaches it, once; got ${show(d.threads)}`);
});

test('SW49 [AC12; story 134]: update-concept of cat to feline: its elements in sets on the loops follow, each written once', () => {
  const d = ok('sw49');
  const { nodes } = d.change.changes.find((c) => c.change === 'elements-renamed') || { nodes: [] };
  assert(d.outcome === 'updated' && d.elementsRenamed === nodes.length && new Set(nodes).size === nodes.length, `each once; got ${show([d.outcome, d.elementsRenamed, nodes])}`);
  const kit = ok('sw10').element.tapestryKey;
  assert(nodes.includes(kit), `Kit, made in Ring B, a set on a loop, is among them; got ${show(nodes)}`);
});

test('SW12 [AC12]: move-element of Tom from Ring A to Ring B: moved; Tom\'s concepts are cat and dog before and after', () => {
  const d = ok('sw12');
  assert(d.outcome === 'moved', `moved; got ${show(d)}`);
  const g = graph();
  assert(links(g, 'Ring B', 'Tom', 'HAS_ELEMENT') === 1 && links(g, 'Ring A', 'Tom', 'HAS_ELEMENT') === 0, 'Tom is in Ring B and not Ring A');
  assert(links(g, 'Dogs', 'Tom', 'HAS_ELEMENT') === 1, 'and still in dog');
});

test('SW13 [AC12]: remove-from-concept of Rex from cat with set Ring A: Rex\'s link from Ring B goes, Rex stays in dog', () => {
  const d = ok('sw13');
  assert(d.outcome === 'removed', `removed; got ${show(d)}`);
  const g = graph();
  assert(links(g, 'Ring B', 'Rex', 'HAS_ELEMENT') === 0 && links(g, 'Dogs', 'Rex', 'HAS_ELEMENT') === 1, 'Rex leaves Ring B and stays in Dogs');
});

test('SW14 [AC12]: remove-from-concept of Robin from bird: Robin leaves bird and fish, the answer names both, Robin stays in dog', () => {
  const d = ok('sw14');
  assert(d.outcome === 'removed', `removed; got ${show(d)}`);
  const left = namesOf((d.left || []).map((x) => x.concept || x));
  assert(left.includes('bird') && left.includes('fish'), `the answer names bird and fish; got ${show(d.left)}`);
  const g = graph();
  assert(links(g, 'Birds', 'Robin', 'HAS_ELEMENT') === 0 && links(g, 'Dogs', 'Robin', 'HAS_ELEMENT') === 1, 'Robin leaves Birds and stays in Dogs');
});

// Decision 13 says delete-set of Self names Self among the sets in it. delete-set reads only the links whose other end
// stays, and Self's link to itself goes with Self, so it names Felix alone (the story's Notes).
test('SW15 [AC12]: delete-set refuses Ring A and Self not-empty, Self for Felix; a dry run of Ring A answers blocked', () => {
  refused('sw15-ring-a', 409, 'not-empty');
  const self = refused('sw15-self', 409, 'not-empty');
  assert(self.error.includes(keyOf('Felix')), `Self's refusal names Felix; got ${show(self.error)}`);
  assert(ok('sw15-dry').outcome === 'blocked', `the dry run answers blocked; got ${show(ok('sw15-dry'))}`);
});

test('SW16 [AC12]: delete-concept of bird is refused not-empty', () => {
  refused('sw16', 409, 'not-empty');
});

test('SW17 [AC12]: link-set of Side under Tri B: linked, loop null', () => {
  const d = ok('sw17');
  assert(d.outcome === 'linked' && d.loop === null, `linked, loop null; got ${show(d)}`);
});

test('SW18 [AC12]: unlink-set of Tri A from Tri C: unlinked, reached, no lock after the delete', () => {
  const d = ok('sw18');
  assert(d.outcome === 'unlinked' && d.reached === true, `unlinked, reached: true; got ${show(d)}`);
  // unlink-set of Tri A is the sweep's last write: its DELETE is the log's last.
  const log = graph().log || [];
  let del = -1;
  log.forEach((l, i) => { if (l.call === 'tx.run' && /\bDELETE r\b/.test(l.query)) del = i; });
  const end = log.findIndex((l, i) => i > del && (l.call === 'commit' || l.call === 'rollback'));
  const locks = log.slice(del + 1, end).filter((l) => l.call === 'tx.run' && Array.isArray(l.keys));
  assert(del >= 0 && end > del && log[end].call === 'commit', `(the call's DELETE is logged, and it commits; got ${show(log.slice(-12).map((l) => l.call))})`);
  assert(locks.length === 0, `Tri A is directly under Cats: no lock after the DELETE; got ${show(locks)}`);
});

// ── the guard on the write path, over the loops ──
// The owner's protected concepts (story graph-operations-first-slice #100, ADR graph-operations-first-slice/0100): an
// admin's write reads which concepts are protected and what each is under, walking each protected concept's class
// thread, before and after the write. Its graph is loopGraph() of its own, with the owner's concepts protected and
// ruling seeded by hand (graph create-concept needs firmware's json schema concept, which loopGraph() leaves out). The
// owner marks cat, whose thread holds Ring, Self, Tri and Knot once the loops are made, and bird, whose superset and
// fish's are under each other (Waters): each of bird and fish is then below the other, so a node of either is in both.
// One ruling names fish, and one names bird and fish. The run makes the loops with link-set as the owner, then the admin's writes, killed at KILL_MS
// as the sweep is, each answered inside CALL_MS.
const admin = (q) => ({ ...q, caller: 'admin' });
const GUARD_CALLS = (k) => [
  admin(post('gd-cat', 'create-element', { concept: k.cat, name: 'Kit', set: k['Ring B'] })),
  admin(post('gd-nemo', 'move-element', { node: k.Nemo, from: k.Fish, to: k.Reef })),
  admin(post('gd-box', 'link-set', { set: k.Box, parent: k.Fish })),
  admin(post('gd-nemo-fish', 'move-element', { node: k.Nemo, from: k.Fish, to: k.Reef, ruling: k['Fish ruling'] })),
  admin(post('gd-nemo-ruled', 'move-element', { node: k.Nemo, from: k.Fish, to: k.Reef, ruling: k['Waters ruling'] })),
  admin(post('gd-rope', 'link-set', { set: k['Strand 01'], parent: k['Strand 14'] })),
];
let GUARD = null;
function guardSweep() {
  if (GUARD) return GUARD;
  const g = CT.loopGraph();
  g.concept('protected', { superset: 'Protected' });
  g.concept('ruling', { superset: 'Rulings' });
  g.rel('HAS_ELEMENT', 'Protected', 'cat');
  g.rel('HAS_ELEMENT', 'Protected', 'bird');
  g.element('Fish ruling', { under: ['Rulings'] });
  g.tags('Fish ruling', [['d', 'fish-ruling'], ['json', JSON.stringify({ word: { name: 'fish ruling', slug: 'fish-ruling' }, ruling: { concepts: [g.keys.fish] } })]]);
  g.element('Waters ruling', { under: ['Rulings'] });
  g.tags('Waters ruling', [['d', 'waters-ruling'], ['json', JSON.stringify({ word: { name: 'waters ruling', slug: 'waters-ruling' }, ruling: { concepts: [g.keys.bird, g.keys.fish] } })]]);
  const k = g.keys;
  const dir = tmp('loops-sweep-guard-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, JSON.parse(JSON.stringify(g.state)));
  const progress = path.join(dir, 'progress.txt');
  const r = S.runHarness({ progressFile: progress, timeoutMs: KILL_MS, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [...LOOPS(k), ...GUARD_CALLS(k)] }] }, { dir, timeout: KILL_MS });
  const sent = fs.existsSync(progress) ? fs.readFileSync(progress, 'utf8').trim().split('\n').filter(Boolean) : [];
  const killed = !r.data || (r.child && (r.child.signal || r.child.error));
  assert(!killed, `the guard's run didn't end inside ${KILL_MS / 1000} seconds; the call in flight: ${sent[sent.length - 1] || '(none sent)'}; ${(r.child.stderr || '').split('\n').slice(-4).join(' | ')}`);
  const a = S.answered(r);
  for (const q of LOOPS(k)) {
    const x = a.req(q.id);
    assert(x.status === 200 && x.body && x.body.data && x.body.data.outcome === 'linked', `the loop ${q.id} must be made by graph link-set first; got ${x.status} ${show(x.body).slice(0, 400)}`);
  }
  const slow = Object.values(a.requests).filter((x) => x.ms > CALL_MS).map((x) => `${x.id} ${x.ms} ms`);
  assert(!slow.length, `each call answers inside ${CALL_MS / 1000} seconds; slower: ${slow.join(', ')}`);
  GUARD = { a, names: g.names };
  return GUARD;
}
function guarded(id, want) {
  const { a, names } = guardSweep();
  const x = a.req(id);
  const got = x.body && x.body.concepts;
  const named = Array.isArray(got) ? sorted(got.map((key) => names[key] || key)) : got;
  assert(x.status === 403 && x.body && x.body.code === 'protected-concept' && same(named, sorted(want)), `${id}: 403 protected-concept naming ${show(want)}; got ${x.status} ${show(x.body).slice(0, 600)}`);
}

test('SW28 [AC12]: an admin\'s writes over the loops, the owner\'s cat and bird protected: each answers in time; a write in cat or in Waters is refused naming the concepts it changes, bird and fish both, and toy when it moves toy under them; a ruling on fish alone is refused naming bird, and one on both opens Waters; a link-set that closes a loop in rope, which no one protects, passes', () => {
  guarded('gd-cat', ['cat']);
  guarded('gd-nemo', ['bird', 'fish']);
  // Box under Fish puts toy's superset, which is under Box (Toys), below Fish: toy comes under bird and fish, so the
  // write moves toy too.
  guarded('gd-box', ['bird', 'fish', 'toy']);
  // On a loop each concept is below the other, so a ruling opens one only when it names it (ADR 0100 Amendment 3).
  guarded('gd-nemo-fish', ['bird']);
  const { a } = guardSweep();
  for (const id of ['gd-nemo-ruled', 'gd-rope']) {
    const x = a.req(id);
    assert(x.status === 200 && x.body && x.body.success === true, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  }
  assert(a.req('gd-rope').body.data.loop && a.req('gd-rope').body.data.loop.length === 14, `gd-rope closes the loop of the fourteen strands; got ${show(a.req('gd-rope').body.data.loop)}`);
});

// ── the rules, in a child over the engine ──
let RULES = null;
function rules() {
  if (RULES) return RULES;
  const file = sweep().file;
  const script = `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const E = require(ROOT + '/test/helpers/cypherEngine');
const OPS = require(ROOT + '/src/operations');
const graph = require(ROOT + '/src/operations/graph.js');
const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
(async () => {
  const out = {};
  const state = JSON.parse(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8'));
  graph.read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [KEY_RULE] : E.run(state, q, p || {}, { write: false }).rows);
  for (const [label, group, name, inputs] of [['brain', 'rules', 'check-brain', { scope: 'graph', limit: '200' }], ['check', 'rules', 'check', { scope: 'graph', limit: '200' }]]) {
    try {
      const o = OPS.findOperation(group, name);
      const t0 = Date.now();
      const got = await OPS.callOperation(o, inputs, { via: 'http', caller: { role: 'admin', pubkey: null } }, { source: 'query' });
      out[label] = { status: got.status, body: got.body, ms: Date.now() - t0 };
    } catch (err) { out[label] = { error: String(err && err.stack || err) }; }
  }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('loops-sweep-rules-')), timeout: KILL_MS, maxBuffer: 1 << 26 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the rules child wrote no result${child.signal ? `: killed at ${KILL_MS / 1000} seconds` : ''}: ${(child.stderr || '').slice(-800)}`);
  RULES = JSON.parse(line);
  return RULES;
}
function ruleAnswer(label) {
  const x = rules()[label];
  assert(!x.error, `${label} failed: ${x.error}`);
  assert(x.status === 200 && x.body && x.body.success, `${label} answers 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

// The plan's R10 on Stray: R10 isn't built, and check-brain names it not-built in notRun (the story's Notes). The loop of
// bird's and fish's supersets makes the two concepts one extension, so each element of either is an element of both,
// and word-types-hold-concept-keys names each one whose wordTypes lack a key, as after any link between two concepts
// (ADR 0102 Decision 13). The seed gives no node wordTypes, so it names every element for each of its concepts; for
// bird's key that is Nemo and Coral, which the loop brought in. Robin left both concepts at SW14.
test('SW19 [AC12, AC15]: rules check-brain names no set of a loop a superset reaches; R6 on Adrift A and Adrift B; R1 on Stray; bird\'s key on Nemo and Coral, the elements the loop brought into bird', () => {
  const d = ruleAnswer('brain');
  const found = d.violations.map((v) => [v.rule, nameOf(v.subject && v.subject.key)]);
  const loopSets = [...THIRTEEN, 'Toys', 'Box', 'Birds', 'Fish', 'Reef'];
  const onLoops = found.filter(([, n]) => loopSets.includes(n));
  assert(!onLoops.length, `no finding names a set of a loop; got ${show(onLoops)}`);
  const has = (rule, n) => found.some(([r, m]) => r === rule && m === n);
  assert(has('r6', 'Adrift A') && has('r6', 'Adrift B'), `R6 on Adrift A and Adrift B; got ${show(found.filter(([, n]) => /Adrift/.test(n)))}`);
  assert(has('r1', 'Stray'), `R1 on Stray; got ${show(found.filter(([, n]) => n === 'Stray'))}`);
  assert((d.notRun || []).some((x) => x.name === 'r10' && x.why === 'not-built'), `R10 is named not-built; got ${show(d.notRun)}`);
  const lacking = (key) => sorted(d.violations.filter((v) => v.rule === 'word-types-hold-concept-keys' && v.key === key).map((v) => nameOf(v.subject && v.subject.key)));
  assert(same(lacking('bird'), ['Coral', 'Nemo']), `word-types-hold-concept-keys names Nemo and Coral for bird's key, once each; got ${show(lacking('bird'))}`);
  assert(same(lacking('fish'), ['Coral', 'Nemo']), `and for fish's key the same two; got ${show(lacking('fish'))}`);
});

test('SW20 [AC12]: rules check returns, judges no node twice, and names class-thread-acyclic not run, retired', () => {
  const d = ruleAnswer('check');
  // A node may lack two concepts' keys: one finding for each, told apart by the key it lacks.
  const seen = d.violations.map((v) => `${v.rule} ${v.code} ${show(v.subject || v.item || null)} ${show(v.key === undefined ? null : v.key)}`);
  assert(once(seen), `no node is judged twice by one rule; got ${show(seen.filter((x, i) => seen.indexOf(x) !== i))}`);
  const nr = (d.notRun || []).find((x) => x.rule === 'class-thread-acyclic' || x.name === 'class-thread-acyclic');
  assert(nr && nr.why === 'retired', `class-thread-acyclic is in notRun as retired; got ${show(d.notRun)}`);
});

// ── the three readers the harness can't reach over a fake ──
/** Run `body` (a script's async body, with ROOT, E (the engine) and `state` (the sweep's graph) in scope) in a child. */
function child(label, body, { env = {} } = {}) {
  const dir = tmp(`loops-sweep-${label}-`);
  const progress = path.join(dir, 'progress.txt');
  const script = `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const path = require('path');
const fs = require('fs');
const E = require(ROOT + '/test/helpers/cypherEngine');
const state = JSON.parse(fs.readFileSync(${JSON.stringify(sweep().file)}, 'utf8'));
const progress = (what) => fs.appendFileSync(${JSON.stringify(progress)}, what + '\\n');
const read = async (q, p) => E.run(state, q, p || {}, { write: false }).rows;
(async () => {
  const out = {};
  try {
${body}
  } catch (err) { out.error = String(err && err.stack || err); }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`;
  const c = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...S.childEnv(dir), ...env }, timeout: KILL_MS, maxBuffer: 1 << 26 });
  const sent = fs.existsSync(progress) ? fs.readFileSync(progress, 'utf8').trim().split('\n') : [];
  const line = (c.stdout || '').split('RESULT:')[1];
  assert(line, `${label}: the child wrote no result${c.signal ? `; killed at ${KILL_MS / 1000} seconds, in ${sent[sent.length - 1] || '(nothing started)'}` : ''}: ${(c.stderr || '').slice(-800)}`);
  const out = JSON.parse(line);
  assert(!out.error, `${label}: the child failed: ${out.error}`);
  return out;
}

test('SW21 [AC12]: export nostr\'s scope over the loops: each node once, the sets of Ring at depth 1 and 2, and Ring A and Ring B sent together by tapestryKey', () => {
  const out = child('export', `
    const X = require(ROOT + '/src/operations/catalog/export/_scope.js');
    progress('scopeOf');
    const scope = await X.scopeOf(read, { form: 'everything', own: [${JSON.stringify(CT.TA)}] });
    progress('entriesOf');
    const entries = await X.entriesOf(read, scope.keys);
    out.keys = scope.keys;
    out.entries = entries.map((e) => ({ key: e.key, rank: e.rank, depth: e.depth }));
    // Each set's letter names its parents in its s tags, as _letters.js builds them from the graph's links.
    progress('sendOrder');
    const parents = new Map();
    for (const r of await read('MATCH (p:TapestryNode)-[:IS_A_SUPERSET_OF]->(n:TapestryNode) WHERE n.tapestryKey IN $keys RETURN n.tapestryKey AS key, p.uuid AS uuid', { keys: scope.keys })) {
      if (!parents.has(r.key)) parents.set(r.key, []);
      parents.get(r.key).push(r.uuid);
    }
    const uuidOf = new Map((await read('MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys RETURN n.tapestryKey AS key, n.uuid AS uuid', { keys: scope.keys })).map((r) => [r.key, r.uuid]));
    out.order = X.sendOrder(entries.map((e) => ({ ...e, refs: [uuidOf.get(e.key)], names: parents.get(e.key) || [] }))).map((e) => e.key);
  `);
  assert(once(out.keys) && once(out.entries.map((e) => e.key)), 'each node once in the scope and in its entries');
  const depth = (n) => (out.entries.find((e) => e.key === keyOf(n)) || {}).depth;
  assert(depth('Ring A') === 1 && depth('Ring B') === 2, `Ring A at depth 1, Ring B at 2; got ${show([depth('Ring A'), depth('Ring B')])}`);
  const a = out.order.indexOf(keyOf('Ring A'));
  const b = out.order.indexOf(keyOf('Ring B'));
  assert(a >= 0 && b >= 0 && once(out.order), `each letter once in the send order; got ${show([a, b])}`);
  const [lo, hi] = [keyOf('Ring A'), keyOf('Ring B')].sort();
  assert(Math.abs(a - b) === 1 && out.order.indexOf(lo) < out.order.indexOf(hi), `Ring A and Ring B go out together, by tapestryKey; got ${show(out.order.slice(Math.min(a, b) - 1, Math.max(a, b) + 2).map(nameOf))}`);
});

test('SW22 [AC12]: the class-thread pull of a curator\'s thread holding Ring: each set fetched once, the walk ends, truncated false', () => {
  const firmware = require(path.join(ROOT, 'src/api/normalize/firmware'));
  const ref = (firmware.getManifest().concepts || []).find((c) => c.slug === 'nostr-relay').communityReference;
  const curator = ref.headerATag.split(':')[1];
  const out = child('pull', `
    const curator = ${JSON.stringify(curator)};
    const top = '39999:' + curator + ':' + ${JSON.stringify(ref.headerATag.split(':').slice(2).join(':'))} + '-superset';
    const setConcept = '39998:' + curator + ':set';
    const ev = (d, parents) => ({ kind: 39999, pubkey: curator, id: d, tags: [['d', d], ['z', setConcept], ...parents.map((p) => ['s', p])] });
    const ring = (d) => '39999:' + curator + ':' + d;
    const events = [ev('ring-a', [top, ring('ring-b')]), ev('ring-b', [ring('ring-a')])];
    const fetched = [];
    global.fetch = async (url, opts) => {
      if (opts && opts.method === 'POST') return { json: async () => ({ success: true }) };
      const f = JSON.parse(new URL(url).searchParams.get('filter'));
      const want = f['#s'] ? ['s', f['#s'][0]] : f['#n'] ? ['n', f['#n'][0]] : null;
      const found = want ? events.filter((e) => e.tags.some((t) => t[0] === want[0] && t[1] === want[1])) : [];
      fetched.push(...found.map((e) => e.id));
      return { json: async () => ({ events: found }) };
    };
    const merged = [];
    const stub = (rel, exports) => { const f = require.resolve(path.join(ROOT, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
    // What a seed-firmware install leaves for nostr-relay (src/firmware/install.js seeds the pointer b; story
    // graph-operations-first-slice #112, ADR 0112 Decision 9): the TA's header, named by the installed-firmware list,
    // with a pointer b at the curator's header. The reader's loads and the references read run over it; every other
    // read answers the community superset, as before.
    const H = require(ROOT + '/test/helpers/installedFirmwareGraph');
    const ta = require(ROOT + '/src/utils/assistantKeys').getOwnerAssistantPubkey();
    const mine = '39998:' + ta + ':nostr-relay';
    const fw = JSON.parse(JSON.stringify(state));
    fw.nextEid = 1 + Math.max(0, ...fw.nodes.map((n) => n.eid), ...fw.rels.map((r) => r.eid));
    const h = fw.nodes.find((n) => n.props && n.props.uuid === mine && !n.labels.includes('NostrEventTag'))
      || (fw.nodes.push({ eid: fw.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid: mine, pubkey: ta, kind: 39998, name: 'nostr relay' } }), fw.nodes[fw.nodes.length - 1]);
    const b = { eid: fw.nextEid++, labels: ['NostrEventTag'], props: { type: 'b', value: ${JSON.stringify(ref.headerATag)}, value1: 'pointer' } };
    fw.nodes.push(b);
    fw.rels.push({ eid: fw.nextEid++, type: 'HAS_TAG', from: h.eid, to: b.eid, props: {} });
    H.addList(fw, { ta, at: '2026-12-01T00:00:00Z', nodes: [mine] });
    const overGraph = (q) => /installed AS installed|AS address, e\.pubkey AS author|WHERE h\.uuid IN \$uuids|t\.value1 = 'pointer'/.test(q);
    // The anchor read is answered as a labelled Superset, so the pull's anchor step (story graph-operations-first-slice
    // #98, ADR 0098 Decision 2) finds it there and writes nothing: this test is the walk's, not the anchor's.
    const runCypher = async (q, p) => (overGraph(q) ? E.run(fw, q, p || {}, { write: false }).rows : [{ uuid: top, labels: ['Superset'] }]);
    stub('src/lib/neo4j-driver', { runCypher, writeCypher: async (q, p) => { if (/MERGE/.test(q)) merged.push([/IS_A_SUPERSET_OF/.test(q) ? 'set' : 'element', p.p, p.c]); return []; } });
    stub('src/api/neo4j/eventSync', { buildImportCypher: () => '', executeCypher: async () => [] });
    const { handlePullCommunityClassThread } = require(ROOT + '/src/api/concept/pullClassThread.js');
    progress('pull');
    let answer = null;
    await handlePullCommunityClassThread({ params: { handle: 'nostr-relay' } }, { status() { return this; }, json(x) { answer = x; return this; } });
    out.answer = answer; out.fetched = fetched; out.merged = merged; out.ring = [ring('ring-a'), ring('ring-b')]; out.top = top;
  `);
  assert(out.answer && out.answer.success === true && out.answer.truncated === false, `the pull answers, truncated false; got ${show(out.answer)}`);
  assert(out.answer.fetched === 2, `each of the two sets is fetched once; got ${show(out.answer)}`);
  assert(out.answer.anchor && out.answer.anchor.source === 'graph', `the anchor was found in the graph; got ${show(out.answer.anchor)}`);
  const has = (p, c) => out.merged.some(([t, a, b]) => t === 'set' && a === p && b === c);
  assert(has(out.top, out.ring[0]) && has(out.ring[0], out.ring[1]), `the links that reach each set first are merged; got ${show(out.merged)}`);
});

test('SW23 [AC12]: the derive step: Ring A lists itself among its indirect child sets and its indirect parent sets, Ring B among its direct ones', () => {
  const out = child('derive', `
    const stub = (rel, exports) => { const f = require.resolve(path.join(ROOT, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
    // The derive step finds a node by its element id: here its tapestryKey stands for it.
    const runCypher = async (q, p) => E.run(state, String(q).replace(/elementId\\((\\w+)\\) = \\$elementId/g, '$1.tapestryKey = $elementId'), p || {}, { write: false }).rows;
    stub('src/lib/neo4j-driver', { runCypher, writeCypher: async () => [] });
    const mem = new Map();
    stub('src/lib/tapestry-store', { get: (k) => mem.get(k), put: async (k, data) => { mem.set(k, { data }); return { data }; }, remove: async (k) => mem.delete(k) });
    stub('src/lib/tapestry-resolve', { isLmdbRef: () => false, resolveValue: () => null, resolveDeep: (v) => v });
    const deriveSet = require(ROOT + '/src/lib/derivers/set.js');
    const n = state.nodes.find((x) => x.props.tapestryKey === ${JSON.stringify(keyOf('Ring A'))});
    progress('derive');
    // No concept here has a header the judge reads: the verdicts are element-schemas.test.js's to hold.
    const d = await deriveSet({ ...n.props, labels: n.labels, elementId: n.props.tapestryKey }, { judge: { check: async () => ({ header: false }) } });
    out.context = d.graphContext;
  `);
  const keys = (list) => (list || []).map((x) => x.tapestryKey);
  const c = out.context;
  assert(keys(c.childSets.indirect).includes(keyOf('Ring A')) && keys(c.parentSets.indirect).includes(keyOf('Ring A')), `Ring A among its indirect child sets and its indirect parent sets; got ${show({ children: keys(c.childSets.indirect).map(nameOf), parents: keys(c.parentSets.indirect).map(nameOf) })}`);
  assert(keys(c.childSets.direct).includes(keyOf('Ring B')) && keys(c.parentSets.direct).includes(keyOf('Ring B')), `Ring B among its direct child sets and its direct parent sets; got ${show({ children: keys(c.childSets.direct).map(nameOf), parents: keys(c.parentSets.direct).map(nameOf) })}`);
});

// ── AC13: no reader is left out ──
/**
 * Every file that walks a class thread (ADR 0102 Decision 16), with the operations that run it and how many
 * variable-length class-thread paths its text holds (`paths`). Each operation has a call above; an entry with no
 * operation says why.
 *
 * What SW24 sees, and what it can't. It reads the text of every .js file under src/operations (the two rules folders
 * aside), src/api/concept/pullClassThread.js and src/lib/installedFirmware.js. A file walks a class thread when its
 * text holds a variable-length path whose types include the class thread's (`[:${…PROP}*`, `[r:…|…*`, with or without
 * backticks, the type given as IS_A_SUPERSET_OF or as any expression that ends in PROP), or when it calls a walk:
 * ancestors, parentsOf, reachedBySuperset or childrenOf of _sets.js, or _elements.js's conceptsReaching. It can't see a
 * walk written any other way: a loop of its own over one-hop reads, a path whose type comes from a name that doesn't
 * end in PROP, or a statement put together from text kept elsewhere. It reads no file outside those three places, so
 * the derive step (src/lib/derivers, which SW23 runs), the old routes under src/api and src/firmware aren't held by it.
 * The count pins how many paths a file holds, not which: a path swapped for another leaves it unchanged, and SW25 holds
 * the four rewritten statements' text.
 */
const READERS = Object.freeze({
  'src/operations/catalog/graph/_atomPlaces.js': { ops: ['graph describe-atoms'], paths: 1 },
  'src/operations/catalog/export/_scope.js': { ops: ['export nostr'], paths: 3 },
  'src/operations/catalog/export/file.js': { ops: [], paths: 0, why: 'export file delegates its tapestry check to export/_scope.js (bounded CLASS_LEVELS, LIMIT 1); its local parentsOf reads one-hop incoming edges; its own suites run it' },
  'src/operations/catalog/graph/concept-integration.js': { ops: ['graph concept-integration'], paths: 2 },
  'src/operations/catalog/graph/_conceptParts.js': { ops: ['graph list-concepts', 'graph describe-concept', 'graph list-sets', 'graph list-concept-relationships', 'graph list-validation-nodes', 'graph describe-relationship', 'graph find-relationship-record', 'graph list-nodes', 'graph check-nodes', 'graph list-node-status', 'graph check-validation', 'graph check-reduction-states'], paths: 2 },
  'src/operations/catalog/graph/_concepts.js': { ops: ['graph unlink-set', 'graph link-set'], paths: 2, why: 'owedWordLink walks up from a JSON schema node to the JSON schema concept\'s superset, in graph unlink-set of a superset and in graph link-set under word\'s superset; SW30 runs both over loops. The other path is text a concept graph keeps in its JSON, which no operation runs' },
  'src/operations/catalog/graph/_elements.js': { ops: ['graph create-element', 'graph add-to-concept', 'graph move-element', 'graph lookup-name'], paths: 2 },
  'src/operations/catalog/graph/_enumerations.js': { ops: ['graph create-element', 'graph describe-concept', 'graph delete-concept'], paths: 4 },
  'src/operations/catalog/graph/_fields.js': { ops: ['graph describe-node', 'graph create-element'], paths: 3 },
  'src/operations/catalog/graph/_locks.js': { ops: ['graph list-elements'], paths: 2 },
  'src/operations/catalog/graph/_memberships.js': { ops: ['graph add-to-concept', 'graph remove-from-concept', 'graph move-element'], paths: 3 },
  // Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decision 5): the class-thread pattern
  // down from the headers, written once; list-words walks it down, list-nodes with words=false tests it in an EXISTS.
  'src/operations/catalog/graph/_nodeRows.js': { ops: ['graph list-words', 'graph list-nodes', 'graph list-node-status', 'graph check-validation', 'graph check-reduction-states'], paths: 1 },
  'src/operations/catalog/graph/list-node-status.js': { ops: ['graph list-node-status'], paths: 1 },
  'src/operations/catalog/graph/_removal.js': { ops: ['graph delete-set', 'graph delete-concept', 'graph remove-from-concept'], paths: 2 },
  'src/operations/catalog/graph/_sets.js': { ops: ['graph link-set', 'graph unlink-set'], paths: 0 },
  'src/operations/catalog/graph/_walk.js': { ops: ['graph list-elements', 'graph list-misfits', 'graph describe-concept', 'graph check-elements', 'graph list-node-relationships', 'graph find-relationship-record', 'graph list-node-links', 'graph describe-non-word', 'graph lookup-nodes', 'graph lookup-name', 'graph list-nodes', 'graph check-nodes', 'graph check-validation', 'graph check-reduction-states'], paths: 4 },
  'src/operations/catalog/graph/_word.js': { ops: ['graph list-validation-nodes', 'graph check-node', 'graph list-node-concepts', 'graph list-node-fields', 'graph describe-relationship', 'graph list-node-links', 'graph check-validation', 'graph check-reduction-states'], paths: 1 },
  'src/operations/catalog/graph/create-set.js': { ops: ['graph create-set'], paths: 0 },
  'src/operations/catalog/graph/delete-set.js': { ops: ['graph delete-set'], paths: 0 },
  'src/operations/catalog/graph/describe-concept.js': { ops: ['graph describe-concept'], paths: 0 },
  'src/operations/catalog/graph/describe-node.js': { ops: ['graph describe-node'], paths: 0 },
  'src/operations/catalog/graph/describe-part.js': { ops: ['graph describe-part'], paths: 1 },
  'src/operations/catalog/graph/link-set.js': { ops: ['graph link-set'], paths: 0 },
  'src/operations/catalog/graph/list-element-moves.js': { ops: ['graph list-element-moves'], paths: 0 },
  'src/operations/catalog/graph/list-elements.js': { ops: ['graph list-elements'], paths: 2 },
  'src/operations/catalog/graph/list-misfits.js': { ops: ['graph list-misfits'], paths: 1 },
  'src/operations/catalog/graph/list-set-links.js': { ops: ['graph list-set-links'], paths: 1 },
  'src/operations/catalog/graph/move-element.js': { ops: ['graph move-element'], paths: 0 },
  'src/operations/catalog/graph/picture.js': { ops: ['graph picture'], paths: 1 },
  'src/operations/catalog/graph/search.js': { ops: ['graph search'], paths: 1 },
  'src/operations/catalog/graph/unlink-set.js': { ops: ['graph unlink-set'], paths: 0 },
  'src/operations/catalog/graph/update-concept.js': { ops: ['graph update-concept'], paths: 1 },
  'src/operations/catalog/lifecycle/_migrations.js': { ops: ['lifecycle migrate'], paths: 5, why: 'lifecycle migrate word-over-concepts walks down from word\'s superset, up from it and down from the JSON schema concept\'s superset, each node taken once (DISTINCT); SW30 runs its plan and apply over loops in word\'s thread and above a JSON schema node' },
  'src/operations/catalog/lifecycle/_seed.js': { ops: [], paths: 1, why: 'lifecycle seed-firmware walks firmware\'s own class threads, five levels at most, and is outside what this epic may change; its own suites run it' },
  'src/operations/formats.js': { ops: [], paths: 1, why: 'the check at the end of a graph write walks up from the changed nodes to the supersets that give a property its values, only when a property has a format; enumerate-format.test.js runs it' },
  'src/operations/protected.js': { ops: ['graph create-element', 'graph move-element', 'graph link-set'], paths: 4, why: 'the guard on the write path reads the owner\'s protected concepts\' class threads before and after an admin\'s write, so the sweep runs it in a run of its own, as an admin (SW28)' },
  'src/lib/installedFirmware.js': { ops: ['graph walk', 'rules list-rules'], paths: 2, why: 'every graph and rules operation loads the installed firmware\'s reader before it runs: F1 reads the relationship-type concept\'s thread, F3 the graph-rule concept\'s' },
});
/** The operation each sweep call runs. */
const CALLED = () => {
  // lifecycle migrate: SW30 runs word-over-concepts' plan and apply over loops.
  const out = new Set(['export nostr', 'rules check-brain', 'rules check', 'lifecycle migrate']);
  for (const q of [...LOOPS(), ...CALLS(), ...GUARD_CALLS(seed().k)]) out.add(q.url.split('/').slice(-2).join(' ').split('?')[0]);
  return out;
};
// A relationship type in a path: `${…}` or a word, with or without backticks (escaped, inside a template).
const TYPE = '(?:\\\\?`)?(?:\\$\\{[^}]*\\}|\\w+)(?:\\\\?`)?';
// The class thread's type: any expression that ends in PROP, or its name.
const PROP_TYPE = '(?:\\\\?`)?(?:\\$\\{[^}]*\\bPROP\\}|IS_A_SUPERSET_OF)(?:\\\\?`)?';
const OR = '\\s*\\|\\s*:?\\s*';
/** A variable-length path whose types include the class thread's, with or without a variable: [:T*, [r:A|T*1.. */
const VAR_PATH = new RegExp(`\\[\\s*(?:\\w+\\s*)?:?\\s*(?:${TYPE}${OR})*${PROP_TYPE}(?:${OR}${TYPE})*\\s*\\*`, 'g');
/** A call of a walk named only here: _sets.js's and _elements.js's. */
const WALK_CALL = /\b(?:ancestors|parentsOf|reachedBySuperset|conceptsReaching)\(/;
/**
 * Whether `text` calls _sets.js's childrenOf: by the name it binds _sets.js to, or by the name it takes from it.
 * _properties.js has a childrenOf of its own, over a property tree, which this leaves out.
 */
function callsSetChildren(text, file) {
  if (file.endsWith('/graph/_sets.js')) return /\bchildrenOf\(/.test(text);
  const from = String.raw`require\(\s*['"][^'"]*\/_sets(?:\.js)?['"]\s*\)`;
  const named = [...text.matchAll(new RegExp(String.raw`\b(?:const|let|var)\s+(\w+)\s*=\s*${from}`, 'g'))].map((m) => `\\b${m[1]}\\.childrenOf\\(`);
  const taken = [...text.matchAll(new RegExp(String.raw`\{([^}]*)\}\s*=\s*${from}`, 'g'))].some((m) => /\bchildrenOf\b/.test(m[1]));
  return named.some((re) => new RegExp(re).test(text)) || (taken && /(?<![.\w])childrenOf\(/.test(text));
}
const pathsIn = (text) => (text.match(VAR_PATH) || []).length;

// ── SW30: word's thread over loops (story graph-operations-first-slice #104, review finding 1) ──
test('SW30 [AC12, AC13; story 104 review finding 1]: over loops in word\'s thread and above a JSON schema node, graph unlink-set and link-set of owed supersets answer inside their time, and lifecycle migrate word-over-concepts plans and applies the links, cup\'s among them', async () => {
  const C = require('../../helpers/conceptGraph');
  const g = await C.seedConcepts({ wordLinks: true });
  const st = JSON.parse(JSON.stringify(g.state));
  const k = g.keys;
  const ws = k.wordSupersets;
  const eid = (key) => st.nodes.find((n) => n.props.tapestryKey === key).eid;
  const rel = (from, type, to) => st.rels.push({ eid: st.nextEid++, type, from: eid(from), to: eid(to), props: {} });
  const set = (name) => { const key = require('crypto').randomUUID(); st.nodes.push({ eid: st.nextEid++, labels: ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], props: { uuid: `39999:${CT.TA}:set-${name.toLowerCase()}`, name, pubkey: CT.TA, kind: 39999, tapestryKey: key } }); return key; };
  // Under pet's superset, L1 ─▶ L2 ─▶ L3 ─▶ L1, and L3 ─▶ L2 as well: a ring with a knot in it. The engine tries every
  // route, as Neo4j does for an unpruned walk, so a denser loop would time the engine, not the statements (the Neo4j
  // trial of story 104's audit times five sets each under the other four).
  const [l1, l2, l3] = ['L1', 'L2', 'L3'].map(set);
  rel(ws.pet, CT.PROP, l1); rel(l1, CT.PROP, l2); rel(l2, CT.PROP, l3); rel(l3, CT.PROP, l1); rel(l3, CT.PROP, l2);
  // Schemas under the JSON schema concept's superset, SA and SB under it and each under the other, mug's JSON schema node in SB.
  const js = k.supersets['json-schema'];
  const [schemas, sa, sb] = ['Schemas', 'SA', 'SB'].map(set);
  rel(js, CT.PROP, schemas); rel(schemas, CT.PROP, sa); rel(sa, CT.PROP, sb); rel(sb, CT.PROP, sa);
  const mugSchema = st.rels.find((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === eid(k.words.mug)).from;
  st.rels = st.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.to === mugSchema));
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: eid(sb), to: mugSchema, props: {} });
  // cup's superset outside word's, for the migration to link.
  st.rels = st.rels.filter((r) => !(r.type === CT.PROP && r.from === eid(k.supersets.word) && r.to === eid(ws.cup)));
  const dir = tmp('loops-sweep-word-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, { ...st, failures: {}, log: [] });
  const r = S.runHarness({ timeoutMs: KILL_MS, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [
    post('sw28-unlink-kitten', 'unlink-set', { set: ws.kitten, parent: ws.pet }),
    post('sw28-link-mug', 'link-set', { set: ws.mug, parent: ws.pet }),
    post('sw28-unlink-mug', 'unlink-set', { set: ws.mug, parent: ws.pet }),
    post('sw28-unlink-word-mug', 'unlink-set', { set: ws.mug, parent: k.supersets.word }),
  ] }] }, { dir, timeout: KILL_MS });
  assert(r.data && !(r.child && (r.child.signal || r.child.error)), `the calls ended inside ${KILL_MS / 1000} seconds: ${(r.child.stderr || '').slice(-600)}`);
  const a = S.answered(r);
  for (const [id, outcome] of [['sw28-unlink-kitten', 'unlinked'], ['sw28-link-mug', 'linked'], ['sw28-unlink-mug', 'unlinked']]) {
    const x = a.req(id);
    assert(x.status === 200 && x.body.data.outcome === outcome && x.ms <= CALL_MS, `${id}: ${outcome} inside ${CALL_MS / 1000} seconds; got ${x.status} ${x.ms} ms ${show(x.body).slice(0, 400)}`);
  }
  const w = a.req('sw28-unlink-word-mug');
  assert(w.status === 409 && w.body.code === 'word-link', `mug's JSON schema node, in a set on a loop below the JSON schema concept's superset, makes mug owed: word-link; got ${w.status} ${show(w.body).slice(0, 300)}`);
  // The migration over the graph the calls left, through the lifecycle fake, killed at KILL_MS.
  const lf = path.join(dir, 'lifecycle.json');
  const LF = require('../../helpers/lifecycleFakes');
  // With the installed-firmware list every install leaves since story graph-operations-first-slice #110, which the
  // harness took out again after its run: the survey reads which concepts are firmware's from it.
  LF.newFakeState(lf, { graph: LF.nodeGraph({ nodes: [], schema: LF.migratedSchema(), concepts: C.withWordsList(CG.readState(file)) }) });
  const script = `'use strict';
const F = require(${JSON.stringify(path.join(ROOT, 'test/helpers/lifecycleFakes.js'))});
const M = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js'))});
(async () => {
  const m = M.byName('word-over-concepts');
  const system = F.fakeSystem(${JSON.stringify(lf)});
  const t0 = Date.now();
  const plan = await m.plan(system);
  const report = await m.apply(plan, system, () => {});
  const after = await m.plan(system);
  return { plan, report, after, ms: Date.now() - t0 };
})().then((o) => process.stdout.write('RESULT:' + JSON.stringify(o)), (e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack) })));`;
  const c = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: KILL_MS, maxBuffer: 1 << 26 });
  const line = (c.stdout || '').split('RESULT:')[1];
  assert(line, `the migration ended inside ${KILL_MS / 1000} seconds${c.signal ? ' (killed)' : ''}: ${(c.stderr || '').slice(-600)}`);
  const o = JSON.parse(line);
  assert(!o.error, `the migration ran: ${o.error}`);
  assert(o.plan.details.unreached.includes('cup') && o.plan.changes.links === o.plan.details.unreached.length, `the plan links cup's superset among the unreached; got ${show(o.plan.changes)} ${show(o.plan.details.unreached)}`);
  assert(o.report.linked === o.plan.changes.links && o.after.applied === true, `apply links each, and the plan reads as applied after; got ${show(o.report)} ${show(o.after.applied)}`);
});

test('SW24 [AC13]: every file that walks a class thread is on the sweep\'s list with its count of paths, each listed file still walks, and each listed operation has a call and a declaration', () => {
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, e.name);
      if (e.isDirectory()) { if (!['src/operations/rules', 'src/operations/brain-rules'].includes(rel)) walk(rel); } else if (rel.endsWith('.js')) files.push(rel);
    }
  };
  walk('src/operations');
  files.push('src/api/concept/pullClassThread.js', 'src/lib/installedFirmware.js');
  const text = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
  const walks = files.filter((f) => pathsIn(text[f]) || WALK_CALL.test(text[f]) || callsSetChildren(text[f], f));
  const missing = walks.filter((f) => !READERS[f]);
  assert(!missing.length, `files that walk a class thread and aren't on the sweep's list: ${show(missing)}`);
  const absent = Object.keys(READERS).filter((f) => !fs.existsSync(path.join(ROOT, f)));
  assert(!absent.length, `listed files that don't exist: ${show(absent)} (src/operations/catalog/graph/_word.js holds the class-thread walk of the three reads of story tapestry-explorer-read #5, one variable-length path: ADR tapestry-explorer-read/0005 Consequences)`);
  const stale = Object.keys(READERS).filter((f) => !walks.includes(f));
  assert(!stale.length, `listed files that no longer walk a class thread: ${show(stale)}`);
  const counts = Object.entries(READERS).filter(([f, r]) => pathsIn(text[f]) !== r.paths).map(([f, r]) => `${f}: ${pathsIn(text[f])}, listed ${r.paths}`);
  assert(!counts.length, `listed files whose count of variable-length class-thread paths changed; a new path joins the sweep (a call that runs it) before its count is: ${show(counts)}`);
  const called = CALLED();
  const uncalled = Object.entries(READERS).flatMap(([f, r]) => r.ops.filter((o) => !called.has(o)).map((o) => `${f}: ${o}`));
  assert(!uncalled.length, `listed operations with no call in the sweep: ${show(uncalled)}`);
  // A call of an operation no declaration makes answers 404 and runs no walk (story tapestry-explorer-read #7).
  const undeclared = [...new Set(Object.values(READERS).flatMap((r) => r.ops))].filter((o) => {
    const [group, name] = o.split(' ');
    return !fs.existsSync(path.join(ROOT, 'src/operations/catalog', group, `${name}.js`));
  });
  assert(!undeclared.length, `listed operations that no declaration makes (src/operations/catalog/<group>/<name>.js), so their calls run no walk: ${show(undeclared)} (graph check-elements is ADR tapestry-explorer-read/0007 Decision 2's read, whose walk up from the keys given is _walk.js's conceptsOf)`);
  for (const [f, r] of Object.entries(READERS)) assert(r.ops.length || (r.why && !TASK_ID.test(r.why)), `${f} lists no operation and says why`);
});

test('SW24b [AC13]: the patterns SW24 reads by see each shape of a new reader the review tried, and none of the shapes a walk isn\'t', () => {
  const sees = [
    '`MATCH (a)-[:${T.PROP}*0..]->(b)`',
    '`MATCH (a)-[r:${T.PROP}*0..]->(b)`',
    '`MATCH (a)-[:${T.PROP}|${T.TERM}*1..]->(b)`',
    '`MATCH (a)-[:${T.TERM}|${T.PROP}*1..]->(b)`',
    '`MATCH (a)-[:${rel().PROP}*0..]->(b)`',
    '`MATCH (a)-[:\\`${PROP}\\`*]->(b)`',
    "'MATCH (a)-[:IS_A_SUPERSET_OF*]->(b)'",
  ];
  const missed = sees.filter((t) => pathsIn(t) !== 1);
  assert(!missed.length, `each is one variable-length class-thread path; missed ${show(missed)}`);
  const not = ['`MATCH (a)-[:${T.PROP}]->(b)`', '`MATCH (a)-[:${T.TERM}*]->(b)`', '`[x IN list WHERE x > 0 | x * 2]`'];
  const wrong = not.filter((t) => pathsIn(t) !== 0);
  assert(!wrong.length, `none of these is one; got ${show(wrong)}`);
  const sets = "const S = require('./_sets');\nasync function f(read, k) { return S.childrenOf(read, k); }";
  const taken = "const { childrenOf } = require('../graph/_sets');\nasync function f(read, k) { return childrenOf(read, k); }";
  const tree = "const P = require('./_properties');\nfunction f(t) { return P.childrenOf(t, t.root); }";
  assert(callsSetChildren(sets, 'src/x.js') && callsSetChildren(taken, 'src/x.js') && !callsSetChildren(tree, 'src/x.js'), '_sets.js\'s childrenOf by either name is seen, and _properties.js\'s isn\'t');
  assert(WALK_CALL.test('await EL.conceptsReaching(read, key)') && WALK_CALL.test('await X.reachedBySuperset(read, key)'), 'conceptsReaching and reachedBySuperset are seen by any name of their file');
});

// ── AC14: four statements take each node once ──
test('SW29 [AC14]: the guard\'s four class-thread walks each take each node once (WITH DISTINCT) in the clause after the walk', () => {
  const rel = 'src/operations/protected.js';
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const at = [...text.matchAll(VAR_PATH)].map((m) => m.index);
  assert(at.length === READERS[rel].paths, `${rel} holds ${READERS[rel].paths} class-thread walks; got ${at.length}`);
  const next = (i) => { const rest = text.slice(i); return rest.slice(rest.indexOf('\n') + 1).trimStart().split('\n')[0]; };
  const bare = at.map(next).filter((l) => !/^WITH DISTINCT\b/.test(l));
  assert(!bare.length, `each walk's next clause is WITH DISTINCT; the clauses after the others: ${show(bare)}`);
});

test('SW25 [AC14]: M.reaches, reachedBy, graph search\'s concept test and the enumeration reads\' test each take each node once before their test or count', () => {
  const src = (f) => fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph', f), 'utf8');
  const between = (text, start, end) => { const i = text.indexOf(start); if (i < 0) return ''; const j = text.indexOf(end, i + start.length); return text.slice(i, j < 0 ? undefined : j); };
  const reaches = between(src('_memberships.js'), 'async function reaches(', '\n}\n');
  assert(/WITH DISTINCT a\b[\s\S]*count\(/.test(reaches), `M.reaches takes the anchor once (WITH DISTINCT a) before it counts; got ${show(reaches)}`);
  const reachedBy = between(src('_walk.js'), 'function reachedBy(', '\n}\n');
  assert(/EXISTS \{[\s\S]*DISTINCT[\s\S]*\}/.test(reachedBy), `reachedBy's test takes each superset once; got ${show(reachedBy)}`);
  const within = between(src('search.js'), 'const within =', '\n');
  assert(/EXISTS \{[\s\S]*DISTINCT/.test(within), `graph search's concept test takes each node once; got ${show(within)}`);
  const judge = between(src('_enumerations.js'), 'const JUDGE =', '`;');
  assert(/EXISTS \{[\s\S]*DISTINCT[\s\S]*\}/.test(judge), `the enumeration reads' test takes each node once; got ${show(judge)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
