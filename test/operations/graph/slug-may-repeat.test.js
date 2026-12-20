'use strict';
/**
 * A concept's slug may repeat — story graph-operations-first-slice #103's suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/103-a-concepts-slug-may-repeat.md (AC1–AC12, AC14)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0103-a-concepts-slug-may-repeat.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/103-a-concepts-slug-may-repeat.test-plan.md
 *
 * Stack-free: the real catalog through the harness (test/helpers/graphOpsSuite.js), over test/helpers/graphFake.js, on
 * test/helpers/conceptGraph.js's seed. The runs:
 *   MAIN   over SEED, three harness runs on one state, in this order: the creates; the updates and the creates that
 *          follow them (they need keys the first run made); the reads (resolve, describe-concept, describe-node and
 *          export nostr). The harness can't hand a key one request made to a later request of the same run, so the
 *          plan's one run is three, in the plan's order.
 *   PAIRS  over SEED with { pair: true }, one run.
 *   RACE   over copies of SEED: the other write runs first over a copy, and the graph it left is committed just before
 *          the call under test takes the concept lock (failures.meanwhile with atLock, SR0).
 *
 *   SR0  the fake's failures.meanwhile with atLock                SR1  no guard; K.recheck and K.createItems gone
 *   SR2  the rule's file is still loaded                          SR3  a slug another own concept holds is taken
 *   SR4  the slug lamp was made with, given to another            SR5  a slug change reads no own concepts
 *   SR6  update-concept changes no key                            SR7  cat is a repeat, not key-in-use
 *   SR8  lamp is still found by the name it was made with         SR9  tea-room repeats Tea Room
 *   SR10 c++ is made beside c                                     SR11 held is found again at held~1
 *   SR12 PAIRS: c, c++ and c#                                     SR13 key-in-use, the operation's own, word for word
 *   SR14 PAIRS: a key two hold off the name's addresses           SR15 another author's key doesn't count
 *   SR16 rules check and check-brain don't read a slug            SR17 the own concepts read once, after the lock
 *   SR18 RACE: one name, one concept                              SR19 RACE: one key, one concept and a refusal
 *   SR20 feline is made beside cat                                SR21 same-slug: own first
 *   SR22 the other matches as before                              SR23 resolve lists both
 *   SR24 a ref by the shared slug is ambiguous                    SR25 list-concepts lists both once
 *   SR26 the words                                                SR27 every answer fits its declaration
 *   SR28 c++ again, and after its slug changed                    SR29 PAIRS: a header with no oSlugs
 *   SR30 x -y after x-y: the holder at an address the name gives  SR31 firmware-slug for set
 *   SR32 firmware-slug for image, which the graph doesn't hold    SR33 firmware-slug after the concept's checks, before name-keyed
 *   SR34 PAIRS: spanner keeps the firmware slug it has            SR35 set is firmware's set
 *   SR36 PAIRS: a repeat at ~99, and the plain address first      SR37 key-in-use gives the slug the holder holds now
 *   SR38 tearoom beside Tea Room: a key's case counts             SR39 PAIRS: a rename onto a held key is key-in-use
 *   SR40 PAIRS: a rename moves the key of a header with no JSON   SR41 key-in-use comes before not-installed
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const G = require('../../helpers/graphFake');
const PCG = require('../../helpers/protectedGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: a concept\'s slug may repeat');

const CREATE = '/api/tapestry/graph/create-concept';
const UPDATE = '/api/tapestry/graph/update-concept';
const NOBODY = '00000000-0000-4000-8000-0000000000bc';
const RULE = 'concept-slug-unique';
const TASK_ID = [/\b[A-Z]\d+\.\d+/, /\bP-\d+/];
const C2 = /\(h:ConceptHeader OR h:ListHeader\) AND h\.pubkey = \$ta/;
const at = (d) => `39998:${TA}:${d}`;

const create = (id, body) => ({ id, method: 'POST', url: CREATE, caller: 'owner', body });
const update = (id, body) => ({ id, method: 'POST', url: UPDATE, caller: 'owner', body });
const get = (id, route, params) => ({ id, method: 'GET', url: `/api/tapestry/${route}?${new URLSearchParams(params).toString()}`, caller: 'owner' });
const LIST = { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' };
/**
 * What firmware names is read from the installed-firmware list (story graph-operations-first-slice #110, ADR 0110
 * Decision 11, and its Amendment): the list each run hands the harness names image's header, as seed-firmware's list of
 * firmware 1.0.0 names all 41, though the graph here holds no image concept (SR32).
 */
const FIRMWARE_LIST = Object.freeze({ nodes: [at('image')] });
/** One harness run over a state file; the answers carry each request's route, by id (`urls`). */
function runOn(file, requests, spy = false) {
  const a = S.answered(S.runHarness({ spy, firmwareList: FIRMWARE_LIST, scenarios: [{ graphFake: { stateFile: file }, requests, cli: [] }] }, { dir: path.dirname(file) }));
  a.urls = Object.fromEntries(requests.map((r) => [r.id, String(r.url).split('?')[0]]));
  return a;
}

/** The transactions in a fake's log: [{ steps, end }]. */
function transactions(log) {
  const out = [];
  let cur = null;
  for (const l of log) {
    if (l.call === 'begin') cur = [];
    else if ((l.call === 'commit' || l.call === 'rollback') && cur) { out.push({ steps: cur, end: l.call }); cur = null; } else if (cur) cur.push(l);
  }
  return out;
}
const isC2 = (st) => st.call === 'tx.read' && C2.test(String(st.query));
const locksKey = (t, key) => t.steps.some((st) => st.call === 'tx.run' && st.kind === 'copies' && Array.isArray(st.keys) && st.keys.length === 1 && st.keys[0] === key);
const slugTag = (g, key) => (C.tags(g, key).find((t) => t.type === 'slug') || {}).value;
const changesOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);

function okOf(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
function refusedOf(a, id, status, code) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}

// ── MAIN ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const seed = await C.seedConcepts();
    const file = seed.file(tmp('slug-may-repeat-'));
    const k = seed.keys;
    const one = runOn(file, [
      create('lamp', { name: 'lamp' }),
      create('stool', { name: 'stool' }),
      create('gizmo', { name: 'gizmo' }),
      create('cat', { name: 'cat' }),
      create('tea', { name: 'Tea Room' }),
      create('tea-dash', { name: 'tea-room' }),
      create('tearoom', { name: 'tearoom' }),
      create('c', { name: 'c' }),
      create('cpp', { name: 'c++' }),
      create('cpp-again', { name: 'c++' }),
      create('c-again', { name: 'c' }),
      create('held', { name: 'held' }),
      create('held-again', { name: 'held' }),
      create('web3', { name: 'web3' }),
      create('web-3', { name: 'web 3' }),
      create('x-y', { name: 'x-y' }),
      create('x--y', { name: 'x -y' }),
      create('relay', { name: 'nostr relay' }),
      create('feline', { name: 'feline' }),
      create('bird', { name: 'bird' }),
      create('mice', { name: 'mice' }),
      create('meece', { name: 'meece', plural: 'mouse' }),
      create('set', { name: 'set' }),
      LIST,
    ]);
    const made = (id) => okOf(one, id).concept;
    const lamp = made('lamp');
    const stool = made('stool');
    const gizmo = made('gizmo');
    const cpp = made('cpp');
    const web3 = made('web3');
    const afterOne = S.readState(file).log.length;
    const two = runOn(file, [
      update('slug-shared', { concept: lamp.conceptHeader, slug: 'beagle' }),
      update('stool-lamp', { concept: stool.conceptHeader, slug: 'lamp' }),
      create('c-lamp', { name: 'lamp' }),
      create('c-stool', { name: 'stool' }),
      update('cpp-slug', { concept: cpp.conceptHeader, slug: 'cpp' }),
      create('cpp-third', { name: 'c++' }),
      update('gizmo-widget', { concept: gizmo.conceptHeader, slug: 'widget' }),
      create('widget', { name: 'widget' }),
      update('rename-lamp', { concept: lamp.conceptHeader, name: 'desk lamp', plural: 'desk lamps' }),
      update('fw-set', { concept: stool.conceptHeader, slug: 'set' }),
      update('fw-image', { concept: stool.conceptHeader, slug: 'image' }),
      update('order-other', { concept: k.relay, slug: 'set' }),
      update('order-firmware', { concept: k.word, slug: 'set' }),
      update('order-name', { concept: stool.conceptHeader, name: '   ', slug: 'set' }),
      update('order-unknown', { concept: NOBODY, slug: 'set' }),
      update('order-keyed', { concept: stool.conceptHeader, name: 'tapestry owner goal', slug: 'set' }),
      update('web3-w3', { concept: web3.conceptHeader, slug: 'w3' }),
      create('web-3-again', { name: 'web 3' }),
      LIST,
    ]);
    const three = runOn(file, [
      get('resolve', 'graph/resolve', { ref: 'beagle', kind: 'concept' }),
      get('dc-slug', 'graph/describe-concept', { concept: 'beagle' }),
      get('dc-beagle', 'graph/describe-concept', { concept: k.beagle }),
      get('dc-lamp', 'graph/describe-concept', { concept: lamp.conceptHeader }),
      get('dn-slug', 'graph/describe-node', { node: 'beagle' }),
      get('dn-beagle', 'graph/describe-node', { node: k.beagle }),
      get('dn-lamp', 'graph/describe-node', { node: lamp.conceptHeader }),
      { id: 'export', method: 'POST', url: '/api/tapestry/export/nostr', caller: 'owner', body: { node: 'beagle' } },
      get('list-concepts', 'graph/list-concepts', { limit: '200' }),
    ], true);
    return { one, two, three, k, file, lamp, stool, gizmo, cpp, web3, afterOne };
  })();
  return MAIN;
}
const graph = async () => S.readState((await main()).file);

// ── PAIRS ──
let PAIRS = null;
function pairs() {
  if (PAIRS) return PAIRS;
  PAIRS = (async () => {
    const seed = await C.seedConcepts({ pair: true });
    const file = seed.file(tmp('slug-may-repeat-pairs-'));
    const k = seed.keys;
    const a = runOn(file, [
      create('c', { name: 'c' }),
      create('cpp', { name: 'c++' }),
      create('c-sharp', { name: 'c#' }),
      create('c-sharp-again', { name: 'c#' }),
      create('plainhead', { name: 'plainhead' }),
      create('gadget', { name: 'gadget' }),
      create('far', { name: 'far' }),
      create('twin', { name: 'twin' }),
      update('plain-cat', { concept: k.plainhead, name: 'cat' }),
      create('plainhead-again', { name: 'plainhead' }),
      update('plain-foo', { concept: k.plainhead, name: 'foohead' }),
      create('foohead', { name: 'foohead' }),
      update('spanner-rename', { concept: k.spanner, name: 'big spanner', plural: 'big spanners' }),
      update('spanner-set', { concept: k.spanner, slug: 'set' }),
      update('spanner-wrench', { concept: k.spanner, slug: 'wrench' }),
      LIST,
    ]);
    return { a, k, file };
  })();
  return PAIRS;
}

// ── RACE ──
/** Make the write in `otherFile` commit while the next create on `file` waits at the concept lock. */
function meanwhileAtLock(file, otherFile) {
  const s = S.readState(file);
  const o = S.readState(otherFile);
  s.failures = { ...(s.failures || {}), meanwhile: { atLock: true, graph: { nodes: o.nodes, rels: o.rels, nextEid: o.nextEid } } };
  G.writeState(file, s);
}
let RACE = null;
function race() {
  if (RACE) return RACE;
  RACE = (async () => {
    const seed = await C.seedConcepts();
    const out = {};
    for (const [name, first, then] of [['kettle', 'kettle', 'kettle'], ['key', 'web3', 'web 3']]) {
      const dir = tmp(`slug-may-repeat-race-${name}-`);
      const file = seed.file(dir);
      const other = path.join(dir, 'other.json');
      fs.copyFileSync(file, other);
      const o = runOn(other, [create('first', { name: first })]);
      const firstMade = okOf(o, 'first');
      meanwhileAtLock(file, other);
      const before = S.readState(file).log.length;
      const a = runOn(file, [create('then', { name: then }), LIST]);
      out[name] = { a, file, firstMade, before };
    }
    return out;
  })();
  return RACE;
}

/** Every operation listed, by group and name. */
async function listed(a) {
  const ops = ((a.req('list').body.data || {}).operations || []);
  return (group, name) => ops.find((o) => o.group === group && o.name === name);
}

// ── the tests ──
test('SR0: failures.meanwhile with atLock fires once, at the first lock statement, commits its graph, logs where, and refuses a transaction that has already written', async () => {
  const dir = tmp('slug-may-repeat-fake-');
  const n = (eid, key, props = {}) => ({ eid, labels: ['TapestryNode'], props: { tapestryKey: key, ...props } });
  const plain = { nodes: [n(1, 'a', { uuid: 'u-a' }), n(2, 'b')], rels: [] };
  const other = { nodes: [n(1, 'a', { uuid: 'u-a' }), n(2, 'b'), n(3, 'c')], rels: [{ eid: 4, type: 'CITES', from: 3, to: 1, props: {} }], nextEid: 5 };
  const LOCK = 'MATCH (n:TapestryNode {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock RETURN n.tapestryKey AS key';
  const COPIES = 'UNWIND $rows AS row MATCH (n:TapestryNode {tapestryKey: row.key}) WHERE NOT n:GraphChange SET n += row.props RETURN count(n) AS n';
  const READ = 'MATCH (n:TapestryNode {tapestryKey: $key}) RETURN n.tapestryKey AS key';
  const fresh = (name, meanwhile = { atLock: true, graph: other }) => {
    const file = path.join(dir, `${name}.json`);
    G.writeState(file, G.emptyState({ ...JSON.parse(JSON.stringify(plain)), nextEid: 3, failures: { meanwhile } }));
    return file;
  };
  const keys = (s) => s.nodes.map((x) => x.props.tapestryKey).sort();

  // It waits for the lock statement: a read, and a copies statement on a, don't fire it.
  const f1 = fresh('fires');
  await G.fakeGraph(f1).writeTransaction(async (tx) => {
    await tx.read(READ, { key: 'a' });
    const seen = await tx.read(READ, { key: 'c' });
    assert(seen.length === 0, `before the lock, the other write hasn't committed; got ${show(seen)}`);
    const locked = await tx.run(LOCK, { uuid: 'u-a' });
    assert(locked.rows.length === 1, `the lock finds its node in the other write's graph; got ${show(locked.rows)}`);
    const after = await tx.read(READ, { key: 'c' });
    assert(after.length === 1, `after the lock waited, the transaction reads the other write's graph; got ${show(after)}`);
    await tx.run(LOCK, { uuid: 'u-a' });
  });
  const s1 = G.readState(f1);
  assert(show(keys(s1)) === show(['a', 'b', 'c']) && s1.rels.length === 1 && s1.nextEid === 5, `the commit keeps the other write's graph; got ${show({ keys: keys(s1), nextEid: s1.nextEid })}`);
  assert(!(s1.failures && s1.failures.meanwhile), `it fires once; failures still holds ${show(s1.failures)}`);
  const steps = s1.log.filter((l) => l.call !== 'begin' && l.call !== 'commit');
  const i = steps.findIndex((l) => l.call === 'meanwhile');
  assert(i > 0 && steps[i].at === 'lock' && steps[i + 1] && steps[i + 1].kind === 'lock' && !steps.slice(0, i).some((l) => l.kind === 'lock'),
    `the log has { meanwhile, at: 'lock' } just before the first lock statement; got ${show(steps)}`);
  assert(steps.filter((l) => l.call === 'meanwhile').length === 1, 'and fires once in the transaction, the second lock statement meeting nothing');

  // A copies statement on a, with no lock, doesn't fire it.
  const f1b = fresh('copies');
  await G.fakeGraph(f1b).writeTransaction(async (tx) => { await tx.run(COPIES, { rows: [{ key: 'a', props: { tapestryLock: true } }] }); });
  assert(G.readState(f1b).failures.meanwhile, 'a copies statement leaves an atLock meanwhile waiting');

  // A rollback after it fired keeps what the other write committed.
  const f2 = fresh('rollback');
  let thrown = null;
  try { await G.fakeGraph(f2).writeTransaction(async (tx) => { await tx.run(LOCK, { uuid: 'u-a' }); throw new Error('refused after the lock'); }); } catch (e) { thrown = e; }
  const s2 = G.readState(f2);
  assert(thrown && /refused after the lock/.test(thrown.message) && show(keys(s2)) === show(['a', 'b', 'c']) && !(s2.failures && s2.failures.meanwhile), `the rollback keeps the other write's graph; got ${show({ keys: keys(s2), failures: s2.failures })}`);

  // A transaction that has already written can't be merged with the other write.
  const f3 = fresh('merge');
  thrown = null;
  try { await G.fakeGraph(f3).writeTransaction(async (tx) => { await tx.run(COPIES, { rows: [{ key: 'b', props: { y: 1 } }] }); await tx.run(LOCK, { uuid: 'u-a' }); }); } catch (e) { thrown = e; }
  const s3 = G.readState(f3);
  assert(thrown && /meanwhile/.test(thrown.message) && /merge/.test(thrown.message), `it refuses to merge two writes; got ${show(thrown && thrown.message)}`);
  assert(show(keys(s3)) === show(['a', 'b']) && s3.failures && s3.failures.meanwhile, `nothing changed, and it's still waiting; got ${show(keys(s3))}`);

  // With no atLock, a lock statement doesn't fire it (story 43's mode, unchanged).
  const f4 = fresh('no-at-lock', { at: 'a', graph: other });
  await G.fakeGraph(f4).writeTransaction(async (tx) => { await tx.run(LOCK, { uuid: 'u-a' }); });
  const s4 = G.readState(f4);
  assert(show(keys(s4)) === show(['a', 'b']) && s4.failures.meanwhile && !s4.log.some((l) => l.call === 'meanwhile'), `a run with no atLock doesn't fire at a lock statement; got ${show({ keys: keys(s4), log: s4.log })}`);
});

test('SR1: create-concept and update-concept declare no guard, no operation names concept-slug-unique, K.recheck and K.createItems are gone', async () => {
  const { one } = await main();
  const ops = ((one.req('list').body.data || {}).operations || []);
  for (const name of ['create-concept', 'update-concept']) {
    const e = ops.find((o) => o.group === 'graph' && o.name === name);
    assert(e && show(e.guards) === show([]), `graph ${name} lists guards: []; got ${show(e && e.guards)}`);
    const src = fs.readFileSync(path.join(ROOT, `src/operations/catalog/graph/${name}.js`), 'utf8');
    assert(!src.includes(RULE), `${name}.js holds no ${RULE}`);
  }
  const naming = ops.filter((o) => (o.guards || []).includes(RULE)).map((o) => `${o.group} ${o.name}`);
  assert(naming.length === 0, `no operation lists ${RULE} as a guard; got ${show(naming)}`);
  const K = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  assert(!('recheck' in K) && !('createItems' in K) && typeof K.ownConcepts === 'function', `_concepts.js exports no recheck and no createItems, and still exports ownConcepts; got ${show(Object.keys(K).filter((x) => /recheck|createItems|ownConcepts/.test(x)))}`);
});

test('SR2: the rule\'s file is still loaded, refusing with its two codes', () => {
  const { findRule } = require(path.join(ROOT, 'src/operations/rules'));
  const r = findRule(RULE);
  assert(r && r.refuses === true && show(r.refusals.map((x) => x.code)) === show(['slug-in-use', 'key-in-use']), `findRule answers the rule, refusing, with its two refusals; got ${show(r && { refuses: r.refuses, refusals: r.refusals })}`);
});

test('SR3: update-concept gives lamp the slug beagle, which the seeded beagle holds: updated, and both hold it', async () => {
  const { two, lamp, k } = await main();
  const d = okOf(two, 'slug-shared');
  assert(d.outcome === 'updated' && show(d.changed) === show(['slug']), `updated, the slug changed; got ${show(d)}`);
  const e = changesOf(d, 'concept-updated');
  assert(e.length === 1 && e[0].field === 'slug' && e[0].was === 'lamp' && e[0].now === 'beagle', `its entry: slug, was lamp, now beagle; got ${show(e)}`);
  const g = await graph();
  assert(slugTag(g, lamp.conceptHeader) === 'beagle' && slugTag(g, k.beagle) === 'beagle', `both headers hold the slug tag beagle; got ${show([slugTag(g, lamp.conceptHeader), slugTag(g, k.beagle)])}`);
});

test('SR4: stool takes the slug lamp was made with; create-concept named lamp still answers lamp, and named stool answers stool', async () => {
  const { two, lamp, stool } = await main();
  const d = okOf(two, 'stool-lamp');
  assert(d.outcome === 'updated' && d.concept.slug === 'lamp', `stool's slug is lamp; got ${show(d.concept)}`);
  const l = okOf(two, 'c-lamp');
  assert(l.outcome === 'already-exists' && l.concept.conceptHeader === lamp.conceptHeader, `lamp answers lamp, not stool, which holds the slug lamp; got ${show(l.concept)}`);
  const s = okOf(two, 'c-stool');
  assert(s.outcome === 'already-exists' && s.concept.conceptHeader === stool.conceptHeader, `stool answers stool; got ${show(s.concept)}`);
});

test('SR5: a slug change reads nothing about other concepts: no read of the own concepts in its transaction', async () => {
  const { lamp, afterOne } = await main();
  const g = await graph();
  const txns = transactions(g.log.slice(afterOne)).filter((t) => locksKey(t, lamp.conceptHeader));
  assert(txns.length >= 2, `update-concept's transactions on lamp are in the log (the slug change and the rename); got ${txns.length}`);
  for (const t of txns) assert(!t.steps.some(isC2), `no read of the own concepts (C2) in an update of lamp; got ${show(t.steps.filter(isC2))}`);
});

test('SR6: update-concept changes no key: after the slug change and a rename, lamp\'s key, oSlugs, address and labels are as made; it takes no key', async () => {
  const { two, lamp } = await main();
  const r = okOf(two, 'rename-lamp');
  assert(r.outcome === 'updated' && r.concept.key === 'lamp' && r.concept.names.singular === 'desk lamp', `the rename lands and the key stays; got ${show(r.concept)}`);
  const g = await graph();
  const h = C.node(g, lamp.conceptHeader);
  const j = C.json(g, lamp.conceptHeader).conceptHeader;
  assert(j.oKeys.singular === 'lamp' && show(j.oSlugs) === show({ singular: 'lamp', plural: 'lamps' }) && h.props.uuid === lamp.address && show([...h.labels].sort()) === show(['ConceptHeader', 'ListHeader', 'TapestryNode']),
    `key lamp, oSlugs as made, address and labels as made; got ${show({ oKeys: j.oKeys, oSlugs: j.oSlugs, uuid: h.props.uuid, labels: h.labels })}`);
  const e = (await listed(two))('graph', 'update-concept');
  // Every write through the path takes ruling too (ADR graph-operations-first-slice/0100 Decision 2).
  // firmware-safety-switch #2 (ADR firmware-safety-switch/0002 § 3) adds acceptBreaking, an optional boolean, which
  // test/operations/graph/firmware-safety-locks.test.js L10b holds; this story's own inputs are compared without it.
  assert(show(Object.keys(PCG.ownInputs(e.inputs)).filter((x) => x !== 'acceptBreaking').sort()) === show(['concept', 'description', 'name', 'plural', 'slug']), `update-concept takes no key; got ${show(Object.keys(e.inputs))}`);
});

test('SR7: create-concept named cat answers the seeded cat, whose slug is feline: already-exists, nothing differs, nothing made', async () => {
  const { one, k } = await main();
  const d = okOf(one, 'cat');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === k.cat && show(d.differs) === show([]) && d.change === null, `already-exists with cat; got ${show(d)}`);
  assert(C.nodesAt(await graph(), at('cat~1')).length === 0, 'nothing at cat~1');
});

test('SR8: after its slug became beagle, create-concept named lamp still answers lamp', async () => {
  const { two, lamp } = await main();
  const d = okOf(two, 'c-lamp');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === lamp.conceptHeader && d.concept.slug === 'beagle', `already-exists with lamp, its slug beagle; got ${show(d.concept)}`);
});

test('SR9: tea-room after Tea Room answers already-exists with it, differs naming the name', async () => {
  const { one } = await main();
  const first = okOf(one, 'tea');
  const d = okOf(one, 'tea-dash');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === first.concept.conceptHeader, `tea-room repeats tea room; got ${show(d)}`);
  const by = Object.fromEntries(d.differs.map((x) => [x.input, x]));
  assert(by.name && by.name.given === 'tea-room' && by.name.holds === 'tea room', `differs names the name; got ${show(d.differs)}`);
});

test('SR10: c++ after c is made at c~1, with its slug and key, its core nodes at c~1-<suffix>', async () => {
  const { one } = await main();
  const c = okOf(one, 'c');
  const d = okOf(one, 'cpp');
  assert(c.outcome === 'created' && c.concept.address === at('c'), `c is made at c; got ${show(c.concept)}`);
  assert(d.outcome === 'created' && d.concept.address === at('c~1') && d.concept.slug === 'c++' && d.concept.key === 'c++', `c++ is made at c~1, slug and key c++; got ${show(d.concept)}`);
  const g = await graph();
  assert(C.node(g, d.concept.nodes.superset).props.uuid === `39999:${TA}:c~1-superset`, 'its core nodes are at c~1-<suffix>');
});

test('SR28: c++ again answers the concept at c~1, c again the one at c; after its slug became cpp, c++ still answers it', async () => {
  const { one, two, cpp } = await main();
  const again = okOf(one, 'cpp-again');
  assert(again.outcome === 'already-exists' && again.concept.conceptHeader === cpp.conceptHeader && show(again.differs) === show([]), `c++ again: the concept at c~1, nothing differs; got ${show(again)}`);
  const c = okOf(one, 'c-again');
  assert(c.outcome === 'already-exists' && c.concept.address === at('c'), `c again: the one at c; got ${show(c.concept)}`);
  assert(okOf(two, 'cpp-slug').concept.slug === 'cpp', 'c++\'s slug became cpp');
  const third = okOf(two, 'cpp-third');
  assert(third.outcome === 'already-exists' && third.concept.conceptHeader === cpp.conceptHeader, `c++ still answers it; got ${show(third)}`);
  assert(C.nodesAt(await graph(), at('c~2')).length === 0, 'nothing at c~2');
});

test('SR11: held is made at held~1, and held again answers it there', async () => {
  const { one } = await main();
  const d = okOf(one, 'held');
  const again = okOf(one, 'held-again');
  assert(d.outcome === 'created' && d.concept.address === at('held~1'), `held is made at held~1; got ${show(d.concept)}`);
  assert(again.outcome === 'already-exists' && again.concept.conceptHeader === d.concept.conceptHeader, `held again answers it; got ${show(again)}`);
  assert(C.nodesAt(await graph(), at('held~2')).length === 0, 'nothing at held~2');
});

test('SR12: over PAIRS, c answers the concept at c and c++ the one at c~1, nothing differing; c# is made at c~2', async () => {
  const { a, k } = await pairs();
  const c = okOf(a, 'c');
  const cpp = okOf(a, 'cpp');
  assert(c.outcome === 'already-exists' && c.concept.conceptHeader === k.c && show(c.differs) === show([]), `c: the concept at c; got ${show(c)}`);
  assert(cpp.outcome === 'already-exists' && cpp.concept.conceptHeader === k.cpp && show(cpp.differs) === show([]), `c++: the concept at c~1; got ${show(cpp)}`);
  const sharp = okOf(a, 'c-sharp');
  assert(sharp.outcome === 'created' && sharp.concept.address === at('c~2'), `c# is made at c~2; got ${show(sharp.concept)}`);
  const again = okOf(a, 'c-sharp-again');
  assert(again.outcome === 'already-exists' && again.concept.conceptHeader === sharp.concept.conceptHeader && again.concept.address === at('c~2'), `c# again answers the concept at c~2; got ${show(again.concept)}`);
});

test('SR36: over PAIRS, far answers the header at far~99, the last nonce; twin answers the one at twin before the one at twin~1', async () => {
  const { a, k } = await pairs();
  const far = okOf(a, 'far');
  assert(far.outcome === 'already-exists' && far.concept.conceptHeader === k.far && far.concept.address === at('far~99'), `far: the header at far~99; got ${show(far.concept)}`);
  const twin = okOf(a, 'twin');
  assert(twin.outcome === 'already-exists' && twin.concept.conceptHeader === k.twin && twin.concept.address === at('twin'), `twin: the header at the plain address, not the one at twin~1; got ${show(twin.concept)}`);
  const g = S.readState((await pairs()).file);
  assert(C.nodesAt(g, at('far')).length === 1 && C.nodesAt(g, at('twin~2')).length === 0, 'nothing new at far or twin~2');
});

test('SR13: web 3 after web3 is refused key-in-use, the operation\'s own, word for word; nothing is made or recorded', async () => {
  const { one } = await main();
  const w = okOf(one, 'web3');
  const body = refusedOf(one, 'web-3', 409, 'key-in-use');
  assert(!('rule' in body), `no rule field; got ${show(body)}`);
  const want = `The key web3, which elements' JSON is filed under, belongs to web3 (${at('web3')}), whose slug is web3: two of this instance's concepts can't share a key, and a concept's key never changes. Give the new concept another name.`;
  assert(body.error === want, `the message, word for word; got ${show(body.error)}`);
  assert(!/BIBLE/.test(body.error) && !/rule 10/.test(body.error), 'no citation');
  const g = await graph();
  assert(C.nodesAt(g, at('web-3')).length === 0, 'nothing at web-3');
  assert(!S.entriesOf(g).some((e) => Array.isArray(e.changes) && e.changes.some((c) => c.name === 'web 3')), 'no change entry for web 3');
  void w;
});

test('SR37: after web3\'s slug became w3, web 3 is refused key-in-use naming the slug web3 holds now, w3', async () => {
  const { two } = await main();
  assert(okOf(two, 'web3-w3').concept.slug === 'w3', 'web3\'s slug became w3');
  const body = refusedOf(two, 'web-3-again', 409, 'key-in-use');
  const want = `The key web3, which elements' JSON is filed under, belongs to web3 (${at('web3')}), whose slug is w3: two of this instance's concepts can't share a key, and a concept's key never changes. Give the new concept another name.`;
  assert(body.error === want, `the message gives the slug the holder holds now; got ${show(body.error)}`);
});

test('SR38: tearoom after Tea Room is a new concept: keys that differ only in case are two keys', async () => {
  const { one } = await main();
  const d = okOf(one, 'tearoom');
  assert(d.outcome === 'created' && d.concept.address === at('tearoom') && d.concept.key === 'tearoom', `tearoom is made, key tearoom beside teaRoom; got ${show(d).slice(0, 400)}`);
});

test('SR14: over PAIRS, gadget is refused key-in-use, naming the first of its two holders by address, at abroad', async () => {
  const { a } = await pairs();
  const body = refusedOf(a, 'gadget', 409, 'key-in-use');
  assert(String(body.error).includes(`(${at('abroad')})`) && !String(body.error).includes(at('elsewhere')) && !('rule' in body), `it names the first holder by address, at abroad, though elsewhere is read first, with no rule; got ${show(body)}`);
  assert(C.nodesAt(S.readState((await pairs()).file), at('gadget')).length === 0, 'nothing at gadget');
});

test('SR30: x -y after x-y is no repeat, and is refused key-in-use naming the concept at x-y; nothing at x-y~1', async () => {
  const { one } = await main();
  assert(okOf(one, 'x-y').concept.address === at('x-y'), 'x-y is made at x-y');
  const body = refusedOf(one, 'x--y', 409, 'key-in-use');
  assert(String(body.error).includes(`(${at('x-y')})`) && !('rule' in body), `it names the concept at x-y, with no rule; got ${show(body)}`);
  assert(C.nodesAt(await graph(), at('x-y~1')).length === 0, 'nothing at x-y~1');
});

test('SR15: another author\'s key doesn\'t count: nostr relay is made as the instance\'s own', async () => {
  const { one } = await main();
  const d = okOf(one, 'relay');
  assert(d.outcome === 'created' && d.concept.address === at('nostr-relay'), `made; got ${show(d.concept)}`);
});

test('SR16: the 11 rules check-brain runs on this seed, and the one rule check runs (stories 101 and 106 retire five), answer the same over MAIN\'s end state and over it with each shared slug made unique', async () => {
  await main();
  const g = await graph();
  // The own headers that share a slug tag with another own header.
  const own = g.nodes.filter((n) => (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader')) && n.props.pubkey === TA && n.props.tapestryKey);
  const bySlug = new Map();
  for (const n of own) { const s = slugTag(g, n.props.tapestryKey); if (s) { if (!bySlug.has(s)) bySlug.set(s, []); bySlug.get(s).push(n); } }
  const shared = [...bySlug.entries()].filter(([, l]) => l.length > 1);
  assert(shared.length >= 2, `two pairs of own concepts share a slug in MAIN's end state; got ${show(shared.map(([s, l]) => [s, l.length]))}`);
  const solo = JSON.parse(JSON.stringify(g));
  let i = 0;
  for (const [s, list] of shared) {
    for (const n of list.slice(1)) {
      const eid = solo.nodes.find((x) => x.props.tapestryKey === n.props.tapestryKey).eid;
      const t = solo.rels.filter((r) => r.from === eid && r.type === 'HAS_TAG').map((r) => solo.nodes.find((x) => x.eid === r.to)).find((x) => x.props.type === 'slug');
      t.props.value = `${s}-alone-${i++}`;
    }
  }
  const dir = tmp('slug-may-repeat-rules-');
  const states = { shared: path.join(dir, 'shared.json'), solo: path.join(dir, 'solo.json') };
  G.writeState(states.shared, g);
  G.writeState(states.solo, solo);
  const script = path.join(dir, 'rules.js');
  fs.writeFileSync(script, `
'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const E = require(ROOT + '/test/helpers/cypherEngine.js');
const store = require(ROOT + '/src/lib/tapestry-store');
store.get = () => { throw new Error('the LMDB store was read'); };
const OPS = require(ROOT + '/src/operations');
const graph = require(ROOT + '/src/operations/graph.js');
const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
async function all(state, name) {
  graph.read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : E.run(state, q, p || {}, { write: false }).rows);
  const o = OPS.findOperation('rules', name);
  const pages = [];
  let cursor = null;
  for (let n = 0; n < 50; n++) {
    const query = { scope: 'graph', limit: '200', ...(cursor ? { cursor } : {}) };
    const out = await OPS.callOperation(o, query, { via: 'http', caller: { role: 'admin', pubkey: null } }, { source: 'query' });
    if (out.status !== 200) return { status: out.status, body: out.body };
    const d = out.body.data;
    pages.push(d);
    cursor = d.cursor;
    if (!cursor) break;
  }
  const last = pages[pages.length - 1];
  const found = pages.flatMap((d) => d.violations).map((v) => [v.rule, v.code, v.subject && v.subject.key, v.node && v.node.tapestryKey].join('|')).sort();
  return { status: 200, found, rules: last.rules, notRun: last.notRun || null, notJudged: last.notJudged, judged: last.judged };
}
(async () => {
  const out = {};
  for (const which of ['shared', 'solo']) {
    const state = JSON.parse(fs.readFileSync(${JSON.stringify(dir)} + '/' + which + '.json', 'utf8'));
    out[which] = { brain: await all(state, 'check-brain'), check: await all(state, 'check') };
  }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})().catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })));
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.crashed, `the child ran; got ${out.crashed}`);
  for (const op of ['brain', 'check']) {
    assert(out.shared[op].status === 200 && out.solo[op].status === 200, `${op} answers 200 over both; got ${show([out.shared[op].status, out.solo[op].status, out.shared[op].body])}`);
    assert(show(out.shared[op]) === show(out.solo[op]), `${op}: the same findings, by rule and by node, with shared slugs and without; shared ${show(out.shared[op]).slice(0, 800)}, solo ${show(out.solo[op]).slice(0, 800)}`);
  }
  // Story graph-operations-first-slice #106 (ADR 0106): rules check runs word-types-hold-concept-keys alone.
  assert(out.shared.brain.rules.length === 11 && out.shared.check.rules.length === 1, `check-brain runs 11 rules on this seed and check one; got ${show([out.shared.brain.rules, out.shared.check.rules])}`);
});

test('SR17: in every transaction that reads the own concepts, the concept lock comes first, and they are read once', async () => {
  await main();
  const g = await graph();
  const txns = transactions(g.log).filter((t) => t.steps.some(isC2));
  assert(txns.length >= 20, `the creates' transactions are in the log; got ${txns.length}`);
  for (const t of txns) {
    const lockAt = t.steps.findIndex((st) => st.call === 'tx.run' && st.kind === 'lock');
    const c2At = t.steps.findIndex(isC2);
    assert(lockAt >= 0 && lockAt < c2At, `the lock comes before the own concepts are read; got ${show(t.steps.slice(0, Math.max(c2At, lockAt) + 1).map((st) => `${st.call}:${st.kind}`))}`);
    assert(t.steps.filter(isC2).length === 1, `the own concepts are read once; got ${t.steps.filter(isC2).length}`);
  }
  const refused = transactions(g.log).filter((t) => t.end === 'rollback' && t.steps.some(isC2));
  assert(refused.length >= 2, `the key-in-use refusals' transactions are among them; got ${refused.length}`);
});

test('SR18: RACE, one name: the second kettle waits at the lock, then answers the first: one header, no change recorded', async () => {
  const { kettle } = await race();
  const d = okOf(kettle.a, 'then');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === kettle.firstMade.concept.conceptHeader && d.change === null, `already-exists with the first call's kettle; got ${show(d).slice(0, 500)}`);
  const g = S.readState(kettle.file);
  assert(C.nodesAt(g, at('kettle')).length === 1 && C.nodesAt(g, at('kettle~')).length === 0, 'one header at kettle, none at a nonce');
  assert(g.log.slice(kettle.before).some((l) => l.call === 'meanwhile' && l.at === 'lock'), 'the other write committed at the lock');
});

test('SR19: RACE, one key: web 3 waits at the lock while web3 is made, then is refused key-in-use; nothing at web-3', async () => {
  const { key } = await race();
  refusedOf(key.a, 'then', 409, 'key-in-use');
  const g = S.readState(key.file);
  assert(C.nodesAt(g, at('web-3')).length === 0 && C.nodesAt(g, at('web3')).length === 1, 'nothing at web-3, web3 made by the other');
  assert(g.log.slice(key.before).some((l) => l.call === 'meanwhile' && l.at === 'lock'), 'the other write committed at the lock');
});

test('SR20: feline, the slug cat holds, is made as a new concept; both hold the slug; similar lists cat as same-slug, own', async () => {
  const { one, k } = await main();
  const d = okOf(one, 'feline');
  assert(d.outcome === 'created' && d.concept.address === at('feline') && d.concept.key === 'feline' && d.concept.slug === 'feline', `made at feline; got ${show(d.concept)}`);
  const g = await graph();
  assert(slugTag(g, k.cat) === 'feline' && slugTag(g, d.concept.conceptHeader) === 'feline', 'both headers hold the slug feline');
  const e = d.similar.find((x) => x.concept === k.cat);
  assert(e && e.match === 'same-slug' && e.own === true, `similar lists cat as same-slug, own; got ${show(d.similar)}`);
});

test('SR21: same-slug lists the instance\'s own first, then others by address, capped at ten', async () => {
  const { two, gizmo, k } = await main();
  assert(okOf(two, 'gizmo-widget').concept.slug === 'widget', 'gizmo takes the slug widget');
  const d = okOf(two, 'widget');
  assert(d.outcome === 'created', `widget is made; got ${show(d).slice(0, 400)}`);
  assert(d.similar.length === 10 && d.moreSimilar === true, `ten, with moreSimilar; got ${d.similar.length} ${d.moreSimilar}`);
  const [first, ...rest] = d.similar;
  assert(first.concept === gizmo.conceptHeader && first.match === 'same-slug' && first.own === true, `first, the instance's gizmo; got ${show(first)}`);
  const g = await graph();
  const others = k.widgets.map((key) => C.node(g, key).props.uuid).sort();
  assert(rest.every((x) => x.match === 'same-slug' && x.own === false) && show(rest.map((x) => x.address)) === show(others.slice(0, 9)), `then nine other authors' widgets by address; got ${show(rest.map((x) => [x.address, x.own]))}`);
});

test('SR22: relay, bird, mice and meece list what CC7 and CC19 hold', async () => {
  const { one, k } = await main();
  const r = okOf(one, 'relay').similar.find((x) => x.concept === k.relay);
  assert(r && r.match === 'same-slug' && r.own === false, `another author's same-slug; got ${show(r)}`);
  const b = okOf(one, 'bird').similar.find((x) => x.concept === k.bird);
  assert(b && b.match === 'same-name' && b.own === true, `the own same-name; got ${show(b)}`);
  for (const id of ['mice', 'meece']) {
    const m = okOf(one, id).similar.find((x) => x.concept === k.mouse);
    assert(m && m.match === 'plural-swap', `${id}: mouse as a plural-swap; got ${show(m)}`);
  }
});

test('SR23: graph resolve given beagle lists both concepts, ambiguous; lamp matched by its slug', async () => {
  const { three, lamp, k } = await main();
  const d = okOf(three, 'resolve');
  const keys = d.candidates.map((c) => c.tapestryKey || c.key);
  assert(d.ambiguous === true && keys.includes(k.beagle) && keys.includes(lamp.conceptHeader), `both, ambiguous; got ${show(d).slice(0, 800)}`);
  const l = d.candidates.find((c) => (c.tapestryKey || c.key) === lamp.conceptHeader);
  assert(l.matched.includes('slug'), `lamp matched by its slug; got ${show(l.matched)}`);
});

test('SR24: describe-concept, describe-node and export nostr given beagle refuse ambiguous-ref with both; each tapestryKey answers its concept', async () => {
  const { three, lamp, k } = await main();
  for (const id of ['dc-slug', 'dn-slug', 'export']) {
    const b = refusedOf(three, id, 409, 'ambiguous-ref');
    const keys = (b.candidates || []).map((c) => c.tapestryKey || c.key);
    assert(keys.includes(k.beagle) && keys.includes(lamp.conceptHeader), `${id}: both as candidates; got ${show(b.candidates)}`);
  }
  assert(okOf(three, 'dc-beagle').concept.conceptHeader === k.beagle && okOf(three, 'dc-lamp').concept.conceptHeader === lamp.conceptHeader, 'describe-concept by each key answers that concept');
  const nodeKey = (d) => (d.node && (d.node.tapestryKey || d.node.key));
  assert(nodeKey(okOf(three, 'dn-beagle')) === k.beagle && nodeKey(okOf(three, 'dn-lamp')) === lamp.conceptHeader, 'describe-node by each key answers that node');
  assert(Array.isArray(three.spy) && three.spy.length === 0, `nothing is signed; the spy saw ${show(three.spy)}`);
});

test('SR25: graph list-concepts lists both, once each', async () => {
  const { three, lamp, k } = await main();
  const d = okOf(three, 'list-concepts');
  const keys = JSON.stringify(d).match(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/g) || [];
  const list = (d.concepts || d.items || []).map((c) => c.conceptHeader || c.tapestryKey || c.key);
  const count = (key) => (list.length ? list.filter((x) => x === key).length : keys.filter((x) => x === key).length);
  assert(count(k.beagle) === 1 && count(lamp.conceptHeader) === 1, `each once; got ${count(k.beagle)} and ${count(lamp.conceptHeader)} in ${show(Object.keys(d))}`);
});

test('SR26: the words: create-concept, K.CONCEPT\'s slug and key, SIMILAR, the refusals, update-concept, the catalog\'s rows and the CLI skill', async () => {
  const { one } = await main();
  const op = await listed(one);
  const has = (text, words, what) => { for (const w of words) assert(String(text).includes(w), `${what} says: ${w}; got ${show(text)}`); };
  const cc = op('graph', 'create-concept');
  const paras = cc.description.split('\n\n');
  assert(paras.length === 4, `four paragraphs; got ${paras.length}`);
  has(paras[2], [
    'has its header at an address the name gives',
    'was made with the slug the name gives',
    "The slug the concept holds now doesn't count: one whose slug graph update-concept changed is still found by the name it was made with.",
    'A name that gives the same address and another slug, such as `c++` beside `c`, is another concept',
    'is refused (`key-in-use`)',
    'two concepts may hold one slug',
  ], "create-concept's third paragraph");
  assert(!paras[2].includes('has the slug the name gives') && !paras[2].includes('under another slug'), `the third holds none of the old words; got ${show(paras[2])}`);
  has(paras[3], ["any other concept with the same slug, the instance's own or another author's (`same-slug`", "the instance's own first among the slug matches"], "create-concept's fourth paragraph");
  const result = cc.result;
  assert(!/had the slug/.test(result.description) && !/had the slug/.test(result.schema.properties.outcome.description), `the result's words hold no "had the slug"; got ${show([result.description, result.schema.properties.outcome.description])}`);
  has(result.description, ['which was made with the name'], "the result's description");
  has(result.schema.properties.outcome.description, ['was made with the name, at an address it gives'], "outcome's description");
  const slug = String(result.schema.properties.concept.properties.slug.description);
  assert(!/rule 10/.test(slug) && !/unique/.test(slug), `K.CONCEPT's slug: no rule 10, no unique; got ${show(slug)}`);
  has(slug, ["Two of this instance's concepts may hold one slug, and a ref by it then names both"], "K.CONCEPT's slug");
  const keyWords = String(result.schema.properties.concept.properties.key.description);
  has(keyWords, ['holds no oKeys', 'follows a rename'], "K.CONCEPT's key");
  has(result.schema.properties.similar.description, ["any other with the slug, the instance's own or another author's (same-slug", "the instance's own first among the slug matches"], "SIMILAR's description");
  const when = (o, code) => (o.refusals.find((r) => r.code === code) || {}).when;
  const ccKey = when(cc, 'key-in-use');
  has(ccKey, ['when the call repeats none', 'the refusal names the concept that holds it'], "create-concept's key-in-use reason");
  assert(!/under another slug/.test(ccKey), `create-concept's key-in-use reason holds no "under another slug"; got ${show(ccKey)}`);
  const uc = op('graph', 'update-concept');
  has(when(uc, 'firmware-slug'), ['A slug the active firmware names one of its concepts by', "the refusal names that concept's address", 'A concept that already holds such a slug keeps it'], "update-concept's firmware-slug reason");
  has(when(uc, 'key-in-use'), ['whose JSON holds no key', 'the refusal names the concept that holds it'], "update-concept's key-in-use reason");
  assert(!uc.description.includes('slug-in-use') && !uc.description.includes("can't have it"), `update-concept holds no slug-in-use and no "can't have it"; got ${show(uc.description)}`);
  has(uc.description.split('\n\n')[1], [
    'A slug is checked for its shape, and one the firmware names one of its concepts by is refused (`firmware-slug`)',
    'a concept that already holds such a slug keeps it',
    "Another of this instance's concepts may hold the same slug: `graph resolve` then lists both",
    'refuses the slug as `ambiguous-ref`',
    "create-concept doesn't find a concept by its slug.",
    '(`key-in-use`)',
  ], "update-concept's second paragraph");
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const rows = ['create-concept', 'update-concept'].map((n) => catalog.find((l) => l.startsWith(`| \`${n}\` |`)));
  for (const row of rows) {
    assert(row && !row.includes(RULE) && !row.includes('slug-in-use') && !/by slug/.test(row), `the catalog's row: no ${RULE}, no slug-in-use, no "by slug"; got ${show(row)}`);
  }
  has(rows[0], ['safe to repeat by the name it was made with', '(`key-in-use`)'], "the catalog's create-concept row");
  has(rows[1], ['(`firmware-slug`)', '(`key-in-use`)'], "the catalog's update-concept row");
  const published = [cc.description, uc.description, result.description, slug, keyWords, ccKey, when(uc, 'key-in-use'), ...rows].join('\n');
  assert(!published.includes('BIBLE §10, rule 10'), 'none cites BIBLE §10, rule 10');
  for (const re of TASK_ID) assert(!re.test(published), `nothing published holds a task id (${re})`);
  // Guards: the skill holds no sentence on slugs today; these stop one that says a slug is unique, or that
  // create-concept finds a concept by its slug.
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  const sentences = skill.split(/(?<=[.!?])\s+|\n\n/);
  assert(!sentences.some((x) => /slug/i.test(x) && /unique/i.test(x)), 'the skill says no slug is unique');
  assert(!sentences.some((x) => /create-concept/.test(x) && /by (its |the )?slug/i.test(x)), 'the skill says create-concept finds no concept by its slug');
});

test('SR27: every answer fits its operation\'s declared result, and every refusal is one it lists', async () => {
  const { one, two, three } = await main();
  const { a: p } = await pairs();
  const { kettle, key } = await race();
  const op = await listed(one);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const ajv = new Ajv({ allErrors: true, strict: false });
  const cc = op('graph', 'create-concept');
  const uc = op('graph', 'update-concept');
  const ki = cc.refusals.find((r) => r.code === 'key-in-use');
  assert(ki && ki.status === 409, `key-in-use is create-concept's, 409; got ${show(ki)}`);
  assert(!cc.refusals.some((r) => r.code === 'slug-in-use') && !uc.refusals.some((r) => r.code === 'slug-in-use'), 'slug-in-use is in neither list');
  const fs409 = uc.refusals.find((r) => r.code === 'firmware-slug');
  assert(fs409 && fs409.status === 409, `firmware-slug is update-concept's, 409; got ${show(fs409)}`);
  const uki = uc.refusals.find((r) => r.code === 'key-in-use');
  assert(uki && uki.status === 409, `key-in-use is update-concept's too, 409; got ${show(uki)}`);
  const valid = { [CREATE]: ajv.compile(cc.result.schema), [UPDATE]: ajv.compile(uc.result.schema) };
  const declared = { [CREATE]: cc, [UPDATE]: uc };
  let n = 0;
  for (const a of [one, two, three, p, kettle.a, key.a]) {
    for (const q of Object.values(a.requests)) {
      const url = a.urls[q.id];
      if (!declared[url]) continue;
      n++;
      if (q.status === 200) assert(valid[url](q.body.data), `${q.id}: the answer fits the declared result; got ${show(valid[url].errors)}`);
      else assert(declared[url].refusals.some((r) => r.code === q.body.code && r.status === q.status), `${q.id}: ${q.status} ${q.body.code} is one the operation lists`);
    }
  }
  assert(n >= 40, `the runs' answers were checked; got ${n}`);
});

test('SR29: over PAIRS, plainhead, a header with no oSlugs, answers already-exists by the slug of its name', async () => {
  const { a, k } = await pairs();
  const d = okOf(a, 'plainhead');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === k.plainhead, `already-exists with plainhead; got ${show(d).slice(0, 400)}`);
});

test('SR31: update-concept gives stool the slug set: firmware-slug, naming set\'s address; nothing changes or is recorded', async () => {
  const { two, stool } = await main();
  const b = refusedOf(two, 'fw-set', 409, 'firmware-slug');
  assert(b.input === 'slug' && String(b.error).includes(at('set')) && /Nothing changed/.test(String(b.error)), `it names the input and set's address, and says nothing changed; got ${show(b)}`);
  const g = await graph();
  assert(slugTag(g, stool.conceptHeader) === 'lamp', `stool's slug is as it was; got ${slugTag(g, stool.conceptHeader)}`);
  assert(!S.entriesOf(g).some((e) => Array.isArray(e.changes) && e.changes.some((c) => c.change === 'concept-updated' && c.now === 'set')), 'no change entry gives a slug set');
});

test('SR32: the slug image, which firmware names and the graph doesn\'t hold: firmware-slug, with no read of the own concepts', async () => {
  const { two, stool, afterOne } = await main();
  const b = refusedOf(two, 'fw-image', 409, 'firmware-slug');
  assert(String(b.error).includes(at('image')), `it names image's address; got ${show(b)}`);
  const g = await graph();
  assert(C.nodesAt(g, at('image')).length === 0, 'the premise: the graph holds no image concept');
  const t = transactions(g.log.slice(afterOne)).filter((x) => x.end === 'rollback' && locksKey(x, stool.conceptHeader));
  assert(t.length >= 2 && t.every((x) => !x.steps.some(isC2)), `the refused transactions on stool read no own concepts; got ${t.length}`);
});

test('SR33: firmware-slug comes after the concept\'s own checks (not-own-concept, firmware-concept, bad-name, unknown-concept) and before name-keyed', async () => {
  const { two } = await main();
  refusedOf(two, 'order-other', 409, 'not-own-concept');
  refusedOf(two, 'order-firmware', 409, 'firmware-concept');
  refusedOf(two, 'order-name', 400, 'bad-name');
  refusedOf(two, 'order-unknown', 404, 'unknown-concept');
  refusedOf(two, 'order-keyed', 409, 'firmware-slug');
});

test('SR39: over PAIRS, a rename of plainhead, whose header holds no JSON, onto cat\'s key is refused key-in-use naming cat; plainhead is still found by its name', async () => {
  const { a, k, file } = await pairs();
  const body = refusedOf(a, 'plain-cat', 409, 'key-in-use');
  const want = `The key cat, which elements' JSON is filed under, belongs to cat (${at('cat')}), whose slug is feline: two of this instance's concepts can't share a key, and plainhead (${at('plainhead')}) has no key in its JSON, so its key would be the new name's. Nothing changed. Choose another name.`;
  assert(body.error === want && body.input === 'name' && !('rule' in body), `key-in-use, naming cat, word for word, input name, no rule; got ${show(body)}`);
  const again = okOf(a, 'plainhead-again');
  assert(again.outcome === 'already-exists' && again.concept.conceptHeader === k.plainhead, `plainhead again answers plainhead; got ${show(again).slice(0, 400)}`);
  const g = S.readState(file);
  assert(C.nodesAt(g, at('plainhead~')).length === 0, 'nothing at a nonce of plainhead');
  assert(!S.entriesOf(g).some((e) => Array.isArray(e.changes) && e.changes.some((c) => c.change === 'concept-updated' && c.now === 'cat')), 'no change entry renames plainhead cat');
});

test('SR40: over PAIRS, plainhead renamed foohead answers the key and slug foohead, as the header now gives them; foohead is then refused key-in-use naming it', async () => {
  const { a, k, file } = await pairs();
  const d = okOf(a, 'plain-foo');
  assert(d.outcome === 'updated' && d.concept.conceptHeader === k.plainhead && d.concept.names.singular === 'foohead' && d.concept.key === 'foohead' && d.concept.slug === 'foohead',
    `updated, answering the key and slug the header gives after the write; got ${show(d.concept)}`);
  const g = S.readState(file);
  const names = C.tags(g, k.plainhead).find((t) => t.type === 'names');
  assert(names && names.value === 'foohead', `its names tag is foohead; got ${show(names)}`);
  const body = refusedOf(a, 'foohead', 409, 'key-in-use');
  assert(String(body.error).includes(`(${at('plainhead')})`), `foohead is refused, naming the header at plainhead; got ${show(body)}`);
});

test('SR41: on a graph that lacks a superset a new concept joins, web 3 after web3 is refused key-in-use, not not-installed: the key check comes first', async () => {
  const seed = await C.seedConcepts();
  const file = seed.file(tmp('slug-may-repeat-order-'));
  okOf(runOn(file, [create('web3', { name: 'web3' })]), 'web3');
  const s = S.readState(file);
  const gone = s.nodes.find((n) => n.props.uuid === `39999:${TA}:core-nodes-graph-superset`);
  assert(gone, 'the seed holds the core nodes graph superset');
  s.nodes = s.nodes.filter((n) => n !== gone);
  s.rels = s.rels.filter((r) => r.from !== gone.eid && r.to !== gone.eid);
  G.writeState(file, s);
  const a = runOn(file, [create('web-3', { name: 'web 3' }), create('fresh', { name: 'fresh' })]);
  refusedOf(a, 'web-3', 409, 'key-in-use');
  refusedOf(a, 'fresh', 409, 'not-installed');
});

test('SR34: over PAIRS, spanner keeps the firmware slug it holds: a rename lands, set again is unchanged, wrench is taken', async () => {
  const { a, k, file } = await pairs();
  const r = okOf(a, 'spanner-rename');
  assert(r.outcome === 'updated' && r.concept.slug === 'set', `renamed, the slug kept; got ${show(r.concept)}`);
  const s = okOf(a, 'spanner-set');
  assert(s.outcome === 'unchanged' && s.change === null, `set again: unchanged; got ${show(s)}`);
  const w = okOf(a, 'spanner-wrench');
  assert(w.outcome === 'updated' && w.concept.slug === 'wrench', `wrench: updated; got ${show(w.concept)}`);
  assert(slugTag(S.readState(file), k.spanner) === 'wrench', 'its slug tag is wrench');
});

test('SR35: create-concept named set answers firmware\'s set, already-exists, firmware true, and makes nothing', async () => {
  const { one } = await main();
  const d = okOf(one, 'set');
  assert(d.outcome === 'already-exists' && d.concept.address === at('set') && d.concept.firmware === true && d.change === null, `firmware's set; got ${show(d.concept)}`);
  assert(C.nodesAt(await graph(), at('set~')).length === 0, 'nothing at a nonce of set');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
