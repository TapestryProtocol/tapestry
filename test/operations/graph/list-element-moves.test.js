'use strict';
/**
 * graph list-element-moves: for each set of each concept that holds a node directly, whether graph move-element takes
 * the node out of it, and the sets of that concept it can go into (story tapestry-explorer-change #10). Its own suite,
 * run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/10-move-an-element.md (AC1, AC2)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0010-move-an-element.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/10-move-an-element.test-plan.md
 *
 * Stack-free: the real catalog, over test/helpers/moveElementGraph.js's seed for test/helpers/graphFake.js, the seed
 * graph move-element's own suite moves on, with the installed-firmware list the harness gives it there. The names below
 * are that seed's keys; its header says what each node holds.
 *
 *   LM1 it is listed for an admin as a GET read for the owner and admins, with node alone and its refusals; /docs lists
 *       it; node is a required tapestryKey
 *   LM2 the hand answers: filer, in beagle's superset, goes to each beagle set but scroll shelf (which joins scroll);
 *       shelved, in show beagles, goes up to the superset first; lap only goes to pet's superset and pet words alone;
 *       firmware's string, in numeric pets, has a row in json-data-type and in pet, each with nowhere to go; peer in
 *       set's show beagles link is an author's claim, naming the author, while its superset link moves
 *   LM3 the refusals of a link: firmware's integer, both its links firmware-membership; firmware's number, its
 *       json-data-type link firmware-membership and its pet link free; a card set under beagle's superset that holds
 *       an element, not-a-set, offered to no node; beagle's Properties Set, made a set, offered to no node
 *   LM4 the node: a set is made-elsewhere and a tag tag-node, each with no concepts; with no assistant key not-installed;
 *       a key no node has, and a change entry's, unknown-node 404; a malformed key and an unknown input refused
 *   LM5 the answer agrees with graph move-element: each set offered, moved there on a copy of the graph (one move of
 *       each node per copy), answers moved;
 *       each refused link, moved to another set of its concept, answers the row's refusal; each set of the concept the
 *       row doesn't offer (graph list-sets' rows) is refused, and that run changes nothing
 *   LM6 it only reads and signs nothing; the command prints the route's body; no 64-character hex; the catalog's §1 has
 *       its row citing ADR tapestry-explorer-change/0010, and "At a glance" counts it among the graph reads
 *   LM7 every answer validates against the declared result; the help names no story or task
 *   LM9 the shared helper's runs: each child has a time limit above the harness's own, and a time-out is named
 *
 * Left out: unkeyedN, whose n tag has no tapestryKey, which move-element can't take out until lifecycle migrate runs
 * (a 500, not a refusal): the read offers its moves, as it can't see the missing key.
 *
 * EXPECTED at Test Design: every test fails at the missing src/operations/catalog/graph/list-element-moves.js.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const C = require('../../helpers/conceptGraph');
const ME = require('../../helpers/moveElementGraph');
const MG = require('../../helpers/membershipGraph');
const PSG = require('../../helpers/propertiesSetGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-element-moves');

const NAME = 'list-element-moves';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const MOVE = '/api/tapestry/graph/move-element';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-change/0010';
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

/** The seed's nodes the read is asked about, and whose answers LM5 holds to move-element (unkeyedN aside, above). */
const NODES = [
  'filer', 'shelved', 'hopper', 'lucky', 'twoSets', 'setItem', 'doubled', 'stacked', 'peerCached', 'personInPet',
  'placeholderInPet', 'fwNumber', 'fwInteger', 'sharedKept', 'inCommon', 'toCommon', 'toContext', 'goldFiled',
  'twoShared', 'markedGadget', 'fwString', 'lapOnly', 'sharedOwn', 'peerShared', 'deepNode', 'peerInSet', 'wordy',
  'twoHome', 'goldie',
];

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}
const get = (id, node, caller = 'owner', extra = '') => ({ id, method: 'GET', url: `${ROUTE}?node=${node}${extra}`, caller });
const mv = (id, node, from, to) => ({ id, method: 'POST', url: MOVE, caller: 'owner', body: { node, from, to } });

function runOn(file, scenarios, { cli = [], spy = false, env = null } = {}) {
  const dir = path.dirname(file);
  const list = scenarios.map((s, i) => ({ graphFake: { stateFile: s.file || file }, requests: s.requests, cli: i === 0 ? cli : [] }));
  return S.answered(S.runHarness({ spy, timeoutMs: 180000, firmwareList: MG.firmwareListOf(S.readState(file)), scenarios: list }, { dir, env: env ? env(dir) : null }));
}
async function fresh(mutate = null) {
  const seed = await ME.seedMoveElement();
  if (mutate) mutate(seed.state, seed.keys);
  const file = seed.file(tmp(`${NAME}-`));
  return { file, dir: path.dirname(file), k: seed.keys, seed };
}

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts), `${id} answers { node, refused, concepts }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

// ── MAIN: the read for every node, the refusals, the listing and the command ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, k, seed } = await fresh();
    const before = S.readState(file);
    const unknown = crypto.randomUUID();
    const entry = before.nodes.find((n) => n.labels.includes('GraphChange'));
    const tagNode = before.nodes.find((n) => n.labels.includes('NostrEventTag') && typeof n.props.tapestryKey === 'string');
    const a = runOn(file, [{ requests: [
      ...NODES.map((id) => get(id, k[id])),
      get('set', k.showBeagles),
      get('tag', tagNode.props.tapestryKey),
      get('unknown', unknown),
      ...(entry ? [get('entry', entry.props.tapestryKey)] : []),
      { id: 'missing', method: 'GET', url: ROUTE, caller: 'owner' },
      get('malformed', 'nope'),
      get('unknown-input', k.filer, 'owner', `&concept=${k.beagle}`),
      get('pov', k.filer, 'owner', '&pov=everyone'),
      get('visitor', k.filer, 'visitor'),
      get('stranger', k.filer, 'stranger'),
      get('admin', k.filer, 'admin'),
      get('route-cli', k.lapOnly),
      get('route-cli-refusal', unknown),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ] }], {
      spy: true,
      cli: [
        { id: 'cli', argv: ['graph', NAME, '--node', k.lapOnly] },
        { id: 'cli-refusal', argv: ['graph', NAME, '--node', unknown] },
      ],
    });
    return { a, k, seed, file, before, after: S.readState(file), entry: !!entry };
  })();
  return MAIN;
}

/** An answer in the seed's names: each key the seed names read as its name. */
function named(d, k) {
  const idOf = new Map(Object.entries(k).filter(([, v]) => typeof v === 'string').map(([i, v]) => [v, i]));
  return JSON.parse(JSON.stringify(d, (key, v) => (typeof v === 'string' && idOf.has(v) ? idOf.get(v) : v)));
}
const conceptOf = (d, concept) => d.concepts.find((c) => c.concept === concept) || null;
const rowOf = (d, concept, from) => { const c = conceptOf(d, concept); return c ? c.moves.find((m) => m.from === from) || null : null; };
const tos = (row) => (row ? row.to.map((t) => t.tapestryKey) : null);

test('LM1: it is listed for an admin as a GET read for the owner and admins, with node alone and its refusals; /docs lists it; node is a required tapestryKey', async () => {
  const { a } = await main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs), ['node']), `its one input is node: no point of view and no paging (${ADR} Decision 1); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'unknown-node:404', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = require('child_process').spawnSync(process.execPath, ['-e', `
    const { KEY_PATTERN } = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/graph/_nodes.js'))});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, KEY_PATTERN, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, ['node']), `/docs has GET ${ROUTE} with its one query parameter; got ${show(x.docs)}`);
  assert(x.inputs.node && x.inputs.node.required === true && x.inputs.node.schema && x.inputs.node.schema.pattern === x.KEY_PATTERN, `node is required, a tapestryKey (KEY_PATTERN); got ${show(x.inputs.node)}`);
});

test('LM2: the hand answers: filer, shelved, lap only, firmware\'s string and peer in set', async () => {
  const { a, k } = await main();
  const filer = ok(a, 'filer');
  assert(filer.node === k.filer && filer.refused === null, `filer: node is the key asked, refused null; got ${show(named({ node: filer.node, refused: filer.refused }, k))}`);
  assert(same(named(filer.concepts, k), [{ concept: 'beagle', superset: 'beagleSuperset', moves: [{ from: 'beagleSuperset', refused: null, author: null, to: [
    { tapestryKey: 'agilityBeagles', name: 'agility beagles', superset: false },
    { tapestryKey: 'championBeagles', name: 'champion beagles', superset: false },
    { tapestryKey: 'commonSet', name: 'common words', superset: false },
    { tapestryKey: 'contextShelf', name: 'context shelf', superset: false },
    { tapestryKey: 'showBeagles', name: 'show beagles', superset: false },
  ] }] }]), `filer: one concept, beagle, with its superset; one row, from beagle's superset, which every beagle set takes it into but scroll shelf, which would put it into scroll (joins-concept); common words joins word and context shelf graphContext, neither counted; by name (${ADR} Decision 1); got ${show(named(filer.concepts, k))}`);

  const shelved = ok(a, 'shelved');
  assert(same(named(tos(rowOf(shelved, k.beagle, k.showBeagles)), k), ['beagleSuperset', 'agilityBeagles', 'championBeagles', 'commonSet', 'contextShelf']), `shelved, in show beagles: the superset first, then by name, show beagles itself left out; got ${show(named(shelved.concepts, k))}`);
  assert(rowOf(shelved, k.beagle, k.showBeagles).to[0].superset === true, 'the superset\'s row says superset true');

  const lap = ok(a, 'lapOnly');
  assert(same(named(lap.concepts, k), [{ concept: 'pet', superset: 'petSuperset', moves: [{ from: 'lapPets', refused: null, author: null, to: [
    { tapestryKey: 'petSuperset', name: 'superset for the concept of pets', superset: true },
    { tapestryKey: 'petWords', name: 'pet words', superset: false },
  ] }] }]), `lap only: pet's superset and pet words alone; shared set and shared two would put it into gadget, walkers into dog, numeric pets into json-data-type; got ${show(named(lap.concepts, k))}`);

  const fw = ok(a, 'fwString');
  assert(same(named(fw.concepts.map((c) => [c.concept, c.moves]), k), [['jsonDataType', [{ from: 'numericPets', refused: null, author: null, to: [] }]], ['pet', [{ from: 'numericPets', refused: null, author: null, to: [] }]]]), `firmware's string: a row under each of its concepts, by name, each from numeric pets with nowhere to go (every other set leaves json-data-type or pet); got ${show(named(fw.concepts, k))}`);

  const peer = ok(a, 'peerInSet');
  const claim = rowOf(peer, k.beagle, k.showBeagles);
  assert(claim && claim.refused === 'author-claim' && claim.author === ME.OTHER && same(claim.to, []), `peer in set: its show beagles link is its author's claim (its n tag names the set): refused author-claim, author the peer's pubkey, to empty; got ${show(named(claim, k))}`);
  const free = rowOf(peer, k.beagle, k.beagleSuperset);
  assert(free && free.refused === null && free.author === null && tos(free).includes(k.showBeagles), `its superset link isn't claimed: it moves, show beagles among the sets offered (the node is in it already; only the superset's link goes); got ${show(named(free, k))}`);
  assert(same(peer.concepts[0].moves.map((m) => m.from), [k.beagleSuperset, k.showBeagles]), 'the rows follow graph list-node-concepts\' order: the superset first, then by name');
});

// ── LM3: the refusals of a link ──
let LINKS = null;
function links() {
  if (LINKS) return LINKS;
  LINKS = (async () => {
    let card = null;
    const c = await fresh((s, keys) => {
      const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: crypto.randomUUID(), ...props } }; s.nodes.push(n); return n; };
      card = add(['Set', 'TapestryNode'], { name: 'a held card set' });
      s.rels.push({ eid: s.nextEid++, type: 'IS_A_SUPERSET_OF', from: C.node(s, keys.beagleSuperset).eid, to: card.eid, props: {} });
      s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: card.eid, to: C.node(s, keys.toCommon).eid, props: {} });
    });
    let ps = null;
    const p = await fresh((s) => {
      const beagle = C.byUuid(s, `39998:${ME.TA}:beagle`).props.tapestryKey;
      PSG.align(s, beagle, PSG.propertySupersetOf(s, ME.TA));
      ps = PSG.propertiesSetsOf(s, beagle)[0];
    });
    const ca = runOn(c.file, [{ requests: [get('to-common', c.k.toCommon), get('filer', c.k.filer)] }]);
    const pa = runOn(p.file, [{ requests: [get('filer', p.k.filer), get('shelved', p.k.shelved)] }]);
    return { ca, pa, c, p, card: card.props.tapestryKey, ps };
  })();
  return LINKS;
}

test('LM3: firmware-membership, by link; a card set holding an element is not-a-set and offered to no node; a Properties Set is offered to no node', async () => {
  const { a, k } = await main();
  const int = ok(a, 'fwInteger');
  assert(same(named(int.concepts.map((c) => [c.concept, c.moves]), k), [['jsonDataType', [
    { from: 'jsonDataTypeSuperset', refused: 'firmware-membership', author: null, to: [] },
    { from: 'numericTypes', refused: 'firmware-membership', author: null, to: [] },
  ]]]), `firmware's integer: firmware's definition makes both its links, so each row is refused firmware-membership with nowhere to go; got ${show(named(int.concepts, k))}`);
  const num = ok(a, 'fwNumber');
  const fwRow = rowOf(num, k.jsonDataType, k.jsonDataTypeSuperset);
  const petRow = rowOf(num, k.pet, k.petSuperset);
  assert(fwRow && fwRow.refused === 'firmware-membership' && same(fwRow.to, []), `firmware's number: its json-data-type link is firmware's; got ${show(named(fwRow, k))}`);
  assert(petRow && petRow.refused === null && petRow.to.length > 0, `its pet link is the owner's claim, beside, and moves; got ${show(named(petRow, k))}`);

  const { ca, pa, c, card, ps } = await links();
  const tc = ok(ca, 'to-common');
  const cardRow = rowOf(tc, c.k.beagle, card);
  assert(cardRow && cardRow.refused === 'not-a-set' && cardRow.author === null && same(cardRow.to, []), `toCommon, held by a card set (labelled Set, with no address) under beagle's superset: that row is refused not-a-set; got ${show(named(tc.concepts, c.k))}`);
  for (const id of ['to-common', 'filer']) {
    const offered = ok(ca, id).concepts.flatMap((x) => x.moves.flatMap((m) => tos(m)));
    assert(!offered.includes(card), `${id}: the card set is offered as no to; got ${show(named(offered, c.k))}`);
  }
  assert(typeof ps === 'string', 'guard: beagle\'s Properties Set is in the graph');
  for (const id of ['filer', 'shelved']) {
    const d = ok(pa, id);
    const offered = d.concepts.flatMap((x) => x.moves.flatMap((m) => tos(m)));
    assert(!offered.includes(ps) && offered.length > 0, `${id}: beagle's Properties Set, made a set under its superset, is offered as no to (move-element refuses it properties-set); got ${show(offered)}`);
  }
});

test('LM4: a set is made-elsewhere and a tag tag-node, with no concepts; with no assistant key not-installed; unknown-node 404 for a key no node has and a change entry\'s; a malformed key, no key and an unknown input are refused; a visitor 401 and a stranger 403; an admin reads what the owner reads', async () => {
  const { a, k, file, entry } = await main();
  needDecl();
  for (const [id, code] of [['set', 'made-elsewhere'], ['tag', 'tag-node']]) {
    const d = ok(a, id);
    assert(d.refused === code && same(d.concepts, []), `${id}: refused ${code}, concepts empty (move-element refuses the node itself so, whatever the sets); got ${show(d).slice(0, 400)}`);
  }
  refused(a, 'unknown', 404, 'unknown-node', 'node');
  if (entry) refused(a, 'entry', 404, 'unknown-node', 'node');
  refused(a, 'missing', 400, 'missing-input', 'node');
  refused(a, 'malformed', 400, 'invalid-input', 'node');
  refused(a, 'unknown-input', 400, 'unknown-input', 'concept');
  refused(a, 'pov', 400, 'unknown-input', 'pov');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin'), ok(a, 'filer')), 'an admin reads what the owner reads');
  const nobody = crypto.randomUUID();
  const n = runOn(file, [{ requests: [get('ni', k.filer), get('ni-unknown', nobody), mv('ni-move-unknown', nobody, k.showBeagles, k.agilityBeagles)] }], { env: (dir) => { const env = S.childEnv(dir); delete env.TA_PUBKEY; return env; } });
  const d = ok(n, 'ni');
  assert(d.refused === 'not-installed' && same(d.concepts, []), `with no assistant key: refused not-installed, no concepts; got ${show(d).slice(0, 400)}`);
  // Review 1, Non-blocking 1: move-element refuses not-installed before it looks the node up, and so does the read.
  const m = n.req('ni-move-unknown');
  assert(m.status === 409 && m.body && m.body.code === 'not-installed', `guard: move-element refuses an unknown node not-installed with no assistant key; got ${m.status} ${show(m.body).slice(0, 300)}`);
  const u = ok(n, 'ni-unknown');
  assert(u.refused === 'not-installed' && same(u.concepts, []), `with no assistant key, a key no node has: refused not-installed, as move-element answers; got ${show(u).slice(0, 400)}`);
});

// ── LM5: the answer agrees with move-element ──
let AGREE = null;
function agree() {
  if (AGREE) return AGREE;
  AGREE = (async () => {
    const { a, k, file } = await main();
    needDecl();
    const answers = Object.fromEntries(NODES.map((id) => [id, ok(a, id)]));
    // Every set of each concept, as graph list-sets lists them.
    const concepts = [...new Set(Object.values(answers).flatMap((d) => d.concepts.map((c) => c.concept)))];
    const sets = runOn(file, [{ requests: concepts.map((c, i) => ({ id: `sets-${i}`, method: 'GET', url: `/api/tapestry/graph/list-sets?concept=${c}&limit=200`, caller: 'owner' })) }]);
    const walk = new Map(concepts.map((c, i) => [c, sets.req(`sets-${i}`).body.data.sets.map((s) => s.tapestryKey)]));
    const moved = [];
    const refusedMoves = [];
    for (const id of NODES) {
      for (const c of answers[id].concepts) {
        for (const m of c.moves) {
          const others = walk.get(c.concept).filter((s) => s !== m.from);
          if (m.refused) {
            if (others.length) refusedMoves.push({ id: `r-${refusedMoves.length}`, node: k[id], name: id, from: m.from, to: others[0], want: m.refused });
            continue;
          }
          for (const t of m.to) moved.push({ id: `m-${moved.length}`, node: k[id], name: id, from: m.from, to: t.tapestryKey });
          for (const s of others.filter((x) => !tos(m).includes(x))) refusedMoves.push({ id: `r-${refusedMoves.length}`, node: k[id], name: id, from: m.from, to: s, want: null });
        }
      }
    }
    // One harness run holds one graph: the refusals run on one copy, and the offered moves on copies of their own,
    // the i-th move of each node in the i-th, since a move of one node changes nothing another node's moves read.
    const dir = path.dirname(file);
    const copy = (name) => { const f = path.join(dir, `${name}.json`); fs.copyFileSync(file, f); return f; };
    const refusalsFile = copy('refusals');
    const before = S.readState(refusalsFile);
    const answered = [runOn(refusalsFile, [{ requests: refusedMoves.map((x) => mv(x.id, x.node, x.from, x.to)) }])];
    const after = S.readState(refusalsFile);
    const rounds = [];
    const seen = new Map();
    for (const m of moved) {
      const i = seen.get(m.node) || 0;
      seen.set(m.node, i + 1);
      (rounds[i] = rounds[i] || []).push(m);
    }
    rounds.forEach((list, i) => { answered.push(runOn(copy(`round-${i}`), [{ requests: list.map((m) => mv(m.id, m.node, m.from, m.to)) }])); });
    const r = { req: (id) => { const hit = answered.find((x) => x.requests[id]); return hit ? hit.req(id) : answered[0].req(id); } };
    return { r, moved, refusedMoves, k, before, after };
  })();
  return AGREE;
}

test('LM5: every move it offers, move-element makes; every refused link and every set it doesn\'t offer, move-element refuses, changing nothing', async () => {
  const { r, moved, refusedMoves, k, before, after } = await agree();
  const nm = (key) => named(key, k);
  assert(moved.length >= 40 && refusedMoves.length >= 20, `guard: the nodes give many moves both ways; got ${moved.length} offered and ${refusedMoves.length} not`);
  const bad = [];
  for (const m of moved) {
    const x = r.req(m.id);
    if (!(x.status === 200 && x.body.data && x.body.data.outcome === 'moved')) bad.push(`${m.name} ${nm(m.from)} → ${nm(m.to)}: offered, but move-element answered ${x.status} ${x.body && (x.body.code || (x.body.data && x.body.data.outcome))}`);
  }
  for (const m of refusedMoves) {
    const x = r.req(m.id);
    if (x.status === 200) bad.push(`${m.name} ${nm(m.from)} → ${nm(m.to)}: not offered, but move-element answered ${x.body.data && x.body.data.outcome}`);
    else if (m.want && x.body.code !== m.want) bad.push(`${m.name} ${nm(m.from)} → ${nm(m.to)}: the row says ${m.want}, move-element answered ${x.body.code}`);
    else if (x.status >= 500) bad.push(`${m.name} ${nm(m.from)} → ${nm(m.to)}: move-element failed ${x.status}`);
  }
  assert(bad.length === 0, `the read agrees with graph move-element (${ADR} Decision 1: every check is move-element's own); ${bad.length} disagree: ${bad.slice(0, 12).join('; ')}`);
  assert(canon({ nodes: MG.withoutList(after).nodes, rels: MG.withoutList(after).rels }) === canon({ nodes: MG.withoutList(before).nodes, rels: MG.withoutList(before).rels }), 'the refused moves changed nothing');
});

test('LM6: it only reads and signs nothing; the command prints the route\'s body, and its refusal exits 1; no 64-character hex; the catalog\'s §1 row cites ADR tapestry-explorer-change/0010; "At a glance" counts it', async () => {
  const { a, before, after } = await main();
  ok(a, 'filer');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  assert(canon({ nodes: after.nodes, rels: after.rels }) === canon({ nodes: before.nodes, rels: before.rels }), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  for (const [c, rq, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(rq).body), `${c} prints what ${rq} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(rq).body).slice(0, 300)}`);
  }
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`node`', '`refused`', '`concepts`', 'tapestry-explorer-change/0010', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 1); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('LM7: every answer validates against the declared result; its help names no story, task or ADR', async () => {
  const { a } = await main();
  needDecl();
  const child = require('child_process').spawnSync(process.execPath, ['-e', `const d = require(${JSON.stringify(DECL)}); process.stdout.write('RESULT:' + JSON.stringify({ result: d.result, summary: d.summary, description: d.description, inputs: d.inputs }))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const d = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(d && d.result && d.result.schema, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(d.result.schema);
  for (const id of [...NODES, 'set', 'tag', 'admin']) assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  const help = JSON.stringify([d.summary, d.description, d.result.description, d.inputs]);
  assert(!/\b(A\d+\.\d+|story|ADR|tapestry-explorer-change)\b/i.test(help), `the help a caller reads names no story, Loom task or ADR (the brief: no task ids in texts an operation gives callers); got ${show(help.match(/\b(A\d+\.\d+|story|ADR|tapestry-explorer-change)\b/i))}`);
});

test('LM8: the installed-firmware record reports firmware-membership with safety on and firmware-record with safety off, matching move-element and validating against the result schema', async () => {
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const IF = require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'));
  const { file, k } = await fresh();
  const st0 = S.readState(file);
  IF.addDefaultList(G, file, { ta: S.TA, given: MG.firmwareListOf(st0) });
  const st = S.readState(file);
  const rec = st.nodes.find((n) => n.props && n.props.uuid === `39999:${S.TA}:installed-firmware` && !n.labels.includes('NostrEventTag'));
  assert(rec && rec.props.tapestryKey, 'setup: graph holds the installed-firmware record');
  const recKey = rec.props.tapestryKey;
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: C.node(st, k.beagleSuperset).eid, to: rec.eid, props: {} });
  G.writeState(file, st);

  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(require(DECL).result.schema);

  for (const [mode, want] of [['on', 'firmware-membership'], ['off', 'firmware-record']]) {
    const dir = path.dirname(file);
    const settings = path.join(dir, `settings-lm8-${mode}.json`);
    fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }, null, 2) + '\n');
    const a = runOn(file, [{
      requests: [
        get('lem', recKey),
        mv('mv', recKey, k.beagleSuperset, k.showBeagles),
      ],
    }], { env: (d) => ({ ...S.childEnv(d), TAPESTRY_SETTINGS_PATH: settings }) });
    const d = ok(a, 'lem');
    assert(valid(d), `LM8 (${mode}): answer validates against result schema; got ${show(valid.errors).slice(0, 400)}`);
    const row = rowOf(d, k.beagle, k.beagleSuperset);
    assert(row && row.refused === want && row.author === null && same(row.to, []),
      `LM8 (${mode}): want row refused=${want}, to=[]; got ${show(row)}`);
    const m = a.req('mv');
    assert(m.status === 409 && m.body && m.body.code === want,
      `LM8 (${mode}): move-element answers 409 ${want}; got ${m.status} ${show(m.body).slice(0, 300)}`);
  }

  // Hand-placed in `property` (a made-elsewhere concept): list-element-moves still matches move-element, on and off.
  const F = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const propSt = F.seededState();
  const sRec = propSt.nodes.find((n) => n.props && n.props.uuid === `39999:${S.TA}:installed-firmware` && !n.labels.includes('NostrEventTag'));
  const propH = propSt.nodes.find((n) => n.props && n.props.uuid === `39998:${S.TA}:property` && !n.labels.includes('NostrEventTag'));
  const propSup = propSt.nodes.find((n) => n.props && n.props.uuid === `39999:${S.TA}:property-superset` && !n.labels.includes('NostrEventTag'));
  assert(sRec && propH && propSup, 'setup: seeded graph holds record, property and property superset');
  const propSetKey = '11111111-1111-4111-8111-111111111198';
  const propSetEid = propSt.nextEid++;
  propSt.nodes.push({
    eid: propSetEid,
    labels: ['TapestryNode', 'Set', 'ListItem'],
    props: { tapestryKey: propSetKey, name: 'Test Property Subset', tapestryValue: 'Test Property Subset', uuid: `39999:${S.TA}:test-prop-subset-lm8` },
  });
  propSt.rels.push({ eid: propSt.nextEid++, type: 'IS_A_SUPERSET_OF', from: propSup.eid, to: propSetEid, props: {} });
  propSt.rels.push({ eid: propSt.nextEid++, type: 'HAS_ELEMENT', from: propSup.eid, to: sRec.eid, props: {} });
  const propDir = tmp('lm8-property-');
  const propFile = path.join(propDir, 'graph.json');
  G.writeState(propFile, propSt);
  for (const [mode, want] of [['on', 'firmware-membership'], ['off', 'firmware-record']]) {
    const settings = path.join(propDir, `settings-lm8-prop-${mode}.json`);
    fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }, null, 2) + '\n');
    const a = runOn(propFile, [{
      requests: [
        get('lem', sRec.props.tapestryKey),
        mv('mv', sRec.props.tapestryKey, propSup.props.tapestryKey, propSetKey),
      ],
    }], { env: (d) => ({ ...S.childEnv(d), TAPESTRY_SETTINGS_PATH: settings }) });
    const d = ok(a, 'lem');
    assert(valid(d), `LM8 property (${mode}): answer validates against result schema; got ${show(valid.errors).slice(0, 400)}`);
    assert(d.refused === null, `LM8 property (${mode}): top-level refused must be null (not made-elsewhere); got ${show(d.refused)}`);
    const row = rowOf(d, propH.props.tapestryKey, propSup.props.tapestryKey);
    assert(row && row.refused === want && row.author === null && same(row.to, []),
      `LM8 property (${mode}): property row refused must equal ${want}; got ${show(row)}`);
    const m = a.req('mv');
    assert(m.status === 409 && m.body && m.body.code === want,
      `LM8 property (${mode}): move-element answers 409 ${want}; got ${m.status} ${show(m.body).slice(0, 300)}`);
  }
});

/**
 * What runHarness hands spawnSync for each [spec, options], starting no child: { limit, inner }, the child's time limit
 * and the timeoutMs in the spec file it is given. A copy of the helper is loaded over a spawnSync that only records.
 */
function limitsGiven(calls) {
  const cp = require('child_process');
  const helper = require.resolve('../../helpers/graphOpsSuite');
  const kept = { spawnSync: cp.spawnSync, module: require.cache[helper] };
  const given = [];
  const folders = [];
  try {
    cp.spawnSync = (command, args, options) => {
      folders.push(path.dirname(args[1]));
      given.push({ limit: options.timeout, inner: JSON.parse(fs.readFileSync(args[1], 'utf8')).timeoutMs });
      return { status: 0, signal: null, stdout: '', stderr: '' };
    };
    delete require.cache[helper];
    const copy = require(helper);
    for (const [spec, options] of calls) copy.runHarness(...(options === undefined ? [spec] : [spec, options]));
  } finally {
    cp.spawnSync = kept.spawnSync;
    require.cache[helper] = kept.module;
    for (const d of folders) fs.rmSync(d, { recursive: true, force: true });
  }
  assert(given.length === calls.length, `setup: each run starts one child; ${calls.length} runs started ${given.length}`);
  return given;
}

test('LM9: every run of the harness has an outer time limit, above the inner one unless the call gives its own, and a run that times out says so', async () => {
  const { file, k } = await fresh();
  // 1. The limit spawnSync is given. 0, or none, would be no limit. The outer one leaves the harness 10 seconds or more
  // after its own timer to write what it has.
  const unset = [[{}], [{ timeoutMs: 180000 }], [{}, { timeout: undefined }], [{}, { timeout: null }], [{ timeoutMs: 180000 }, { timeout: null }], [{ timeoutMs: undefined }], [{ timeoutMs: 1000 }]];
  limitsGiven(unset).forEach(({ limit, inner }, i) => {
    const what = `runHarness(${unset[i].map((x) => show(x)).join(', ')})`;
    assert(Number.isFinite(inner) && inner > 0, `${what} gives the harness a time limit of its own; got ${show(inner)}`);
    assert(Number.isFinite(limit) && limit >= inner + 10000, `${what} gives its child a limit above the harness's own ${inner} ms; got ${show(limit)}`);
  });
  const [byDefault, longer] = limitsGiven([[{}], [{ timeoutMs: 180000 }]]);
  assert(byDefault.inner === 100000 && longer.inner === 180000, `the harness's own limit is 100 seconds, or the spec's timeoutMs; got ${show([byDefault, longer])}`);
  const [own] = limitsGiven([[{}, { timeout: 5000 }]]);
  assert(own.limit === 5000, `a timeout the call gives is the child's limit; got ${show(own)}`);
  // 2. When the outer timeout fires before out.json is written, answered() names the timeout instead of saying "wrote no result".
  let outerMsg = '';
  try {
    S.answered(S.runHarness({ timeoutMs: 10000, scenarios: [{ graphFake: { stateFile: file }, requests: [get('lem', k.beagle)] }] }, { timeout: 1 }));
  } catch (err) {
    outerMsg = String(err && err.message ? err.message : err);
  }
  assert(/timed out/i.test(outerMsg), `outer timeout message must name the timeout; got ${show(outerMsg)}`);
  // 3. When the inner timeout fires first (outer > inner), harness writes data.error naming the timeout.
  const rInner = S.answered(S.runHarness({ timeoutMs: 1, scenarios: [{ graphFake: { stateFile: file }, requests: [get('lem', k.beagle)] }] }));
  assert(rInner.error && /timed out|timeout/i.test(rInner.error),
    `inner timeout error must name the timeout; got ${show(rInner.error)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
