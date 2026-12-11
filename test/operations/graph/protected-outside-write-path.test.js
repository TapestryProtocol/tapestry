'use strict';
/**
 * The writes outside the write path, guarded or owner-only: its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/124-writes-outside-the-write-path.md (AC1–AC11)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0124-writes-outside-the-write-path.md (Decisions 1–3)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/124-writes-outside-the-write-path.test-plan.md
 *
 * Stack-free: the real catalog through test/helpers/operationsHarness.js, every statement on the Cypher engine, over
 * test/helpers/outsideWritePathGraph.js's graphs (its header says what each node is for), with the fake relays, DNS and
 * strfry import of test/helpers/relayFake.js. WORLD has toy marked (ball below it) and three rulings; PLAIN has neither
 * a protected nor a ruling concept. Each run starts from a copy of one.
 *
 *   OW1  restore, migrate and seed-firmware are owner-only: an admin is refused 403 not-allowed before its inputs are
 *        read, and nothing runs; the owner and a local caller pass the gate
 *   OW2  an admin's list leaves the three out; the owner's has them; /docs says "the owner only"
 *   OW3  migrate installed-firmware-list calls seed-firmware with the run's caller, which passes its gate
 *   OW4  import: an admin's event with a membership into a protected concept is protected, and the call goes on
 *   OW5  import: an event whose own node is protected, an n from a protected node, a structure claim from one and a
 *        property link into one are each protected
 *   OW6  import: each held event's transaction rolled back once, and none was tried again
 *   OW7  import: references (a, b, b inherit, a reaction's a) into protected nodes are recorded
 *   OW8  import: a ruling that opens the concept lets the event through and its entry names it; others are protected
 *        with the judge's words
 *   OW9  import: an event that would change protected or ruling is protected whatever the ruling
 *   OW10 import: the owner's and a local caller's imports pass, with no ruling and no guard read
 *   OW11 export: an admin's export of a protected node is protected, unsigned, unsent and unrecorded, in a dry run too
 *   OW12 export: everything, as an admin: protected and control nodes are held, the rest exported; a link to a held
 *        node is dropped
 *   OW13 export: an unchanged letter a relay lacks is held for that relay; one sent nowhere is unchanged
 *   OW14 export: a ruling that opens the concept lets the node through, and the entry names it
 *   OW15 export: the owner's and a local caller's exports pass, with no ruling and no guard read
 *   OW16 import over PLAIN: an admin's answers and statements are the owner's, but for the guard's reads
 *   OW17 export over PLAIN: an admin's answers and statements are the owner's, but for the guard's one read
 *   OW18 the catalog: import nostr and export nostr take ruling, list no protected-concept, answer protected
 *   OW19 the external CLI's skill and README say what an agent does with a protected outcome
 *   OW20 protected.js's hold answers what judge would throw, with the words asked for; judge is unchanged
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/importFixtures');
const X = require('../../helpers/exportFixtures');
const R = require('../../helpers/relayFake');
const W = require('../../helpers/outsideWritePathGraph');
const CG = require('../../helpers/cypherGraphFake');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: the writes outside the write path, guarded or owner-only');

const CODE = 'protected-concept';
const al = F.KEYS.alice;
const PEER = F.PEER_RELAY;
const ACCEPTS = X.URL_OF('accepts');
const LIFECYCLE = (name) => `/api/tapestry/lifecycle/${name}`;
const req = (id, url, caller, body) => ({ id, method: 'POST', url, caller, body });

// ── the letters an import reads, all alice's ──
const item = (d, at, tags = []) => F.letter(al, { kind: 39999, at, tags: [['d', d], ['name', d], ...tags] });
const A = (e) => F.addressOf(e);

/** The events of an import's answer for one event, by its id. */
function eventOf(d, e) {
  const hits = F.forId(d, e.id);
  assert(hits.length === 1, `one answer for ${A(e) || e.id}; got ${show(d.events).slice(0, 600)}`);
  return hits[0];
}
function heldEvent(d, e, keys, what) {
  const x = eventOf(d, e);
  assert(x.outcome === 'protected', `${what}: outcome protected; got ${show(x)}`);
  assert(x.node === null, `${what}: node null; got ${show(x.node)}`);
  assert(Array.isArray(x.concepts) && show([...x.concepts].sort()) === show([...keys].sort()), `${what}: concepts ${show(keys)}; got ${show(x.concepts)}`);
  assert(typeof x.reason === 'string' && x.reason.length > 0, `${what}: a reason; got ${show(x.reason)}`);
  return x;
}
/** The stored change entries whose changes name `key` as their node. */
const entriesFor = (s, key) => W.entriesOf(s).filter((e) => Array.isArray(e.changes) && e.changes.some((c) => c.node === key));
const nodeAt = (s, e) => F.nodesAt(s, A(e) || e.id)[0] || null;
const rollbacks = (s) => (s.log || []).filter((x) => x.call === 'rollback').length;
const ownReads = (s) => (s.log || []).filter(W.isOwnRead).length;

function importRun(state, requests, relayEvents, label) {
  return F.runImport({ state, relays: { [PEER]: F.relay(relayEvents) }, ownerKey: W.OWNER, label, requests });
}
const imp = (id, caller, body) => F.imp(id, caller, { relay: PEER, ...body });

// ── Decision 1 ──
test('OW1 [AC1]: restore, migrate and seed-firmware are owner-only; an admin is refused 403 before its inputs are read, and nothing runs', async () => {
  const I = require(path.join(ROOT, 'src/operations/index.js'));
  const { operations } = I.loadOperations();
  const named = (n) => operations.find((o) => o.group === 'lifecycle' && o.name === n);
  for (const n of ['restore', 'migrate', 'seed-firmware']) assert(named(n) && named(n).access === 'owner-only', `lifecycle ${n} is owner-only; got ${show(named(n) && named(n).access)}`);
  const w = await W.plain();
  const calls = [
    ['restore', { backup: 'x' }, 'invalid-input'],
    ['migrate', { migration: '' }, 'invalid-input'],
    ['seed-firmware', { bogus: 1 }, 'unknown-input'],
  ];
  const requests = [];
  for (const caller of ['admin', 'owner', 'local']) for (const [n, body] of calls) requests.push(req(`${caller}-${n}`, LIFECYCLE(n), caller, body));
  requests.push(req('admin-seed', LIFECYCLE('seed-firmware'), 'admin', {}));
  const dir = S.tmp('ow1-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, w.state);
  const r = S.answered(S.runHarness({ owner: W.OWNER, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests }] }, { dir, env: X.envFor(dir) }));
  // Over HTTP the central access check (src/middleware/auth.js, reading the route table the declarations make) answers
  // first, as for every owner-only operation (operations.test.js's H6): 403 with the owner-only words. The operation's
  // own gate, which the internal command and a call past the central check meet, answers not-allowed.
  for (const id of [...calls.map(([n]) => `admin-${n}`), 'admin-seed']) {
    const x = r.req(id);
    assert(x.status === 403 && x.body.success === false && x.body.error === 'Only the owner can do this.', `${id} is refused 403, only the owner, before its input is read; got ${x.status} ${show(x.body)}`);
  }
  const { gate } = require(path.join(ROOT, 'src/operations/http.js'));
  for (const n of ['restore', 'migrate', 'seed-firmware']) {
    const g = gate(named(n).access, { role: 'admin', pubkey: S.ADMIN });
    assert(g && g.status === 403 && g.body.code === 'not-allowed', `lifecycle ${n}'s own gate refuses an admin 403 not-allowed; got ${show(g)}`);
    for (const role of ['owner', 'local']) assert(gate(named(n).access, { role, pubkey: role === 'owner' ? W.OWNER : null }) === null, `lifecycle ${n}'s gate passes ${role}`);
  }
  for (const caller of ['owner', 'local']) {
    for (const [n, , code] of calls) {
      const x = r.req(`${caller}-${n}`);
      assert(x.status === 400 && x.body.code === code, `the ${caller}'s ${n} passes the gate and is answered for its input (400 ${code}); got ${x.status} ${show(x.body)}`);
    }
  }
  const after = CG.readState(file);
  assert(after.nodes.length === w.state.nodes.length && after.rels.length === w.state.rels.length, 'the graph is as it was');
  assert(W.entriesOf(after).length === W.entriesOf(w.state).length, 'no entry was recorded');
});

test('OW2 [AC1]: an admin\'s list leaves the three out; the owner\'s has them; /docs says the owner only', async () => {
  const w = await W.plain();
  const dir = S.tmp('ow2-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, w.state);
  const list = (id, caller) => ({ id, method: 'GET', url: '/api/tapestry/operations', caller });
  const r = S.answered(S.runHarness({ owner: W.OWNER, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [list('admin', 'admin'), list('owner', 'owner')] }] }, { dir, env: X.envFor(dir) }));
  const names = (id) => r.req(id).body.data.operations.filter((o) => o.group === 'lifecycle').map((o) => o.name);
  const three = ['restore', 'migrate', 'seed-firmware'];
  for (const n of three) {
    assert(!names('admin').includes(n), `the admin's list leaves out lifecycle ${n}; got ${show(names('admin'))}`);
    const o = r.req('owner').body.data.operations.find((x) => x.group === 'lifecycle' && x.name === n);
    assert(o && o.access === 'owner-only', `the owner's list has lifecycle ${n}, owner-only; got ${show(o && o.access)}`);
  }
  // upload-backup and download-backup are the owner's since story graph-operations-first-slice #126 (its AH11).
  for (const n of ['backup', 'list-backups', 'status']) assert(names('admin').includes(n), `the admin's list keeps lifecycle ${n}; got ${show(names('admin'))}`);
  const yaml = require(require.resolve('js-yaml', { paths: [ROOT] }));
  const { withOperationDocs } = require(path.join(ROOT, 'src/operations/openapi.js'));
  const doc = withOperationDocs(yaml.load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8')));
  for (const n of three) {
    const entry = doc.paths[LIFECYCLE(n)] && doc.paths[LIFECYCLE(n)].post;
    assert(entry && /the owner only/.test(entry.description), `/docs says lifecycle ${n} is for the owner only; got ${show(entry && entry.description).slice(0, 300)}`);
  }
});

test('OW3 [AC2]: migrate installed-firmware-list calls seed-firmware with the run\'s caller, which passes its gate', async () => {
  const I = require(path.join(ROOT, 'src/operations/index.js'));
  const { gate } = require(path.join(ROOT, 'src/operations/http.js'));
  const M = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js'));
  const m = M.byName('installed-firmware-list');
  assert(m && typeof m.apply === 'function', 'installed-firmware-list has an apply');
  const seed = I.findOperation('lifecycle', 'seed-firmware');
  assert(seed && seed.access === 'owner-only', 'seed-firmware is owner-only');
  const real = { callOperation: I.callOperation, runAfterAnswer: I.runAfterAnswer };
  const seen = [];
  I.callOperation = async (op, raw, context) => { seen.push({ op: `${op.group} ${op.name}`, caller: context.caller }); return { status: 200, body: { success: true, data: { version: 'v1.0.0', counts: {}, relationships: {}, change: null, note: null } }, after: [] }; };
  I.runAfterAnswer = async () => {};
  try {
    const plan = { applied: false, details: { state: 'unlisted', carried: 'v1.0.0' } };
    await m.apply(plan, {}, () => {}, { runId: 'r1', by: W.OWNER, byRole: 'owner' });
    await m.apply(plan, {}, () => {}, { runId: 'r2', by: 'local', byRole: 'local' });
  } finally {
    Object.assign(I, real);
  }
  assert(seen.length === 2 && seen.every((x) => x.op === 'lifecycle seed-firmware'), `seed-firmware was called twice; got ${show(seen)}`);
  assert(seen[0].caller.role === 'owner' && seen[0].caller.pubkey === W.OWNER, `the owner's run calls it as the owner; got ${show(seen[0].caller)}`);
  assert(seen[1].caller.role === 'local' && seen[1].caller.pubkey === null, `a local run calls it as local; got ${show(seen[1].caller)}`);
  for (const x of seen) assert(gate(seed.access, x.caller) === null, `${x.caller.role} passes seed-firmware's gate`);
});

// ── Decision 2: import nostr ──
// One run over WORLD: the owner's setup, then the admin's events.
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const w = await W.world();
    const { k, addr } = w;
    const ev = {};
    ev.a1 = item('a1', 1700000001, [['z', addr.toy]]);
    ev.a2 = item('a2', 1700000002);
    ev.z = item('z-toy', 1700000010, [['z', addr.toy]]);
    ev.note = F.letter(al, { kind: 1, at: 1700000011, content: 'a note' });
    ev.a1v2 = item('a1', 1700000020, [['z', addr.toy], ['t', 'second']]);
    ev.e = item('e-in-a1', 1700000021, [['n', A(ev.a1)]]);
    ev.sup = F.relationshipLetter(al, { d: 'a1-supercedes-a2', from: A(ev.a1), to: A(ev.a2), type: 'SUPERCEDES', at: 1700000022 });
    ev.prop = F.relationshipLetter(al, { d: 'a2-property-of-a1', from: A(ev.a2), to: A(ev.a1), type: 'IS_A_PROPERTY_OF', at: 1700000023 });
    ev.refs = item('refs', 1700000030, [['a', addr.teddy], ['b', addr.teddy], ['b', addr.toy, 'inherit']]);
    ev.react = F.letter(al, { kind: 7, at: 1700000031, tags: [['a', addr.red]], content: '+' });
    ev.ruled = item('z-ruled', 1700000040, [['z', addr.toy]]);
    ev.ruledBall = item('z-ruled-ball', 1700000041, [['z', addr.ball]]);
    ev.q = item('z-q', 1700000042, [['z', addr.toy]]);
    ev.cp = item('c-protected', 1700000050, [['z', addr.protected]]);
    ev.cr = item('c-ruling', 1700000051, [['z', addr.ruling]]);
    const random = crypto.randomUUID();
    const before = W.entriesOf(w.state).length;
    const r = importRun(w.state, [
      // By id: the relay holds A1's newer version too, which its address would answer.
      imp('o-a', 'owner', { ids: [ev.a1.id, ev.a2.id] }),
      imp('x-z', 'admin', { ids: [ev.note.id], addresses: [A(ev.z)] }),
      imp('x-a1v2', 'admin', { ids: [ev.a1v2.id] }),
      imp('x-claims', 'admin', { addresses: [A(ev.e), A(ev.sup), A(ev.prop)] }),
      imp('x-refs', 'admin', { addresses: [A(ev.refs)], ids: [ev.react.id] }),
      imp('x-ruled', 'admin', { addresses: [A(ev.ruled), A(ev.ruledBall)], ruling: k.toyRuling }),
      imp('x-shelf', 'admin', { addresses: [A(ev.q)], ruling: k.shelfRuling }),
      imp('x-random', 'admin', { addresses: [A(ev.q)], ruling: random }),
      imp('x-teddy', 'admin', { addresses: [A(ev.q)], ruling: k.teddy }),
      imp('x-bad', 'admin', { addresses: [A(ev.q)], ruling: 'x' }),
      imp('x-controls', 'admin', { addresses: [A(ev.cp), A(ev.cr)], ruling: k.toyRuling }),
    ], [ev.a1, ev.a2, ev.z, ev.note, ev.a1v2, ev.e, ev.sup, ev.prop, ev.refs, ev.react, ev.ruled, ev.ruledBall, ev.q, ev.cp, ev.cr], 'ow-import');
    return { w, k, addr, ev, r, state: r.state(), before, random };
  })();
  return MAIN;
}
test('OW4 [AC3]: an admin\'s event with a membership into a protected concept is protected, rolled back, and the call goes on', async () => {
  const { r, ev, k, state } = await main();
  const d = F.data(r, 'x-z');
  const x = heldEvent(d, ev.z, [k.toy.conceptHeader], 'Z');
  assert(x.reason.includes('"toy"') && x.reason.includes(k.toy.conceptHeader), `the words name toy and its key; got ${x.reason}`);
  assert(/cites no ruling/.test(x.reason), `the words say it cites no ruling; got ${x.reason}`);
  assert(/send the same import again with ruling set to that ruling's tapestryKey/.test(x.reason), `the words say to send the same import again with ruling; got ${x.reason}`);
  assert(!/same write/.test(x.reason), `the words say import, not write; got ${x.reason}`);
  assert(!nodeAt(state, ev.z) && !F.withId(state, ev.z.id).length, 'nothing is at Z\'s address or holds its id, so no membership of it is in toy');
  assert(eventOf(d, ev.note).outcome === 'recorded', `the note after it is recorded; got ${show(eventOf(d, ev.note))}`);
  assert(d.counts.protected === 1 && d.counts.recorded === 1 && d.changes === 1, `counts protected 1, recorded 1; one entry; got ${show(d.counts)} ${d.changes}`);
});

test('OW5 [AC3]: an event whose own node is protected, an n from a protected node, a structure claim from one and a property link into one are each protected', async () => {
  const { r, ev, k, state } = await main();
  const o = F.data(r, 'o-a');
  assert(eventOf(o, ev.a1).outcome === 'recorded' && eventOf(o, ev.a2).outcome === 'recorded', `the owner's setup recorded A1 and A2; got ${show(o.events)}`);
  heldEvent(F.data(r, 'x-a1v2'), ev.a1v2, [k.toy.conceptHeader], 'A1\'s newer version');
  const n1 = nodeAt(state, ev.a1);
  assert(n1 && n1.props.id === ev.a1.id, `A1 still holds its first version; got ${show(n1 && n1.props.id)}`);
  const d = F.data(r, 'x-claims');
  heldEvent(d, ev.e, [k.toy.conceptHeader], 'E, whose n names A1');
  heldEvent(d, ev.sup, [k.toy.conceptHeader], 'SUPERCEDES from A1');
  heldEvent(d, ev.prop, [k.toy.conceptHeader], 'IS_A_PROPERTY_OF into A1');
  for (const e of [ev.e, ev.sup, ev.prop]) assert(!nodeAt(state, e), `${A(e)} is not in the graph`);
  const types = new Set(state.rels.filter((rel) => rel.from === n1.eid || rel.to === n1.eid).map((rel) => rel.type));
  assert(!types.has('SUPERCEDES') && !types.has('IS_A_PROPERTY_OF'), `no relationship letter's relationship was made at A1; got ${show([...types])}`);
  assert(d.counts.protected === 3 && d.changes === 0, `three protected, no entry; got ${show(d.counts)}`);
});

test('OW6 [Decision 2]: each held event\'s transaction rolled back once, and none was tried again', async () => {
  const { r, state } = await main();
  let held = 0;
  for (const id of ['x-z', 'x-a1v2', 'x-claims', 'x-refs', 'x-ruled', 'x-shelf', 'x-random', 'x-teddy', 'x-controls']) held += F.data(r, id).counts.protected;
  assert(held === 10, `ten events were held; got ${held}`);
  assert(rollbacks(state) === held, `one rollback for each held event, so none was tried again; got ${rollbacks(state)}`);
});

test('OW7 [AC4]: references into protected nodes (a, b, b inherit, a reaction\'s a) are recorded, with no ruling', async () => {
  const { r, ev, k, state } = await main();
  const d = F.data(r, 'x-refs');
  for (const e of [ev.refs, ev.react]) assert(eventOf(d, e).outcome === 'recorded', `${A(e) || e.id} is recorded; got ${show(eventOf(d, e))}`);
  const refs = nodeAt(state, ev.refs);
  const teddy = W.nodeByKey(state, k.teddy);
  const toy = W.nodeByKey(state, k.toy.conceptHeader);
  assert(state.rels.some((rel) => rel.from === refs.eid && rel.to === teddy.eid && rel.type === 'REFERENCES'), 'the b tag REFERENCES Teddy');
  assert(state.rels.some((rel) => rel.from === refs.eid && rel.to === toy.eid && rel.type === 'INHERITS_FROM'), 'the inherit b tag INHERITS_FROM toy\'s header');
  assert(state.rels.some((rel) => rel.to === teddy.eid && rel.type === 'REFERENCES' && rel.from !== refs.eid), 'the a tag\'s node REFERENCES Teddy');
  for (const e of [ev.refs, ev.react]) {
    const n = nodeAt(state, e);
    const mine = entriesFor(state, n.props.tapestryKey);
    assert(mine.length === 1 && mine[0].ruling === undefined, `${A(e) || e.id}: one entry, with no ruling; got ${show(mine)}`);
  }
});

test('OW8 [AC5]: a ruling that opens the concept lets the event through and its entry names it; others are protected with the judge\'s words', async () => {
  const { r, ev, k, state, random } = await main();
  const d = F.data(r, 'x-ruled');
  for (const e of [ev.ruled, ev.ruledBall]) {
    assert(eventOf(d, e).outcome === 'recorded', `${A(e)} is recorded with toy's ruling; got ${show(eventOf(d, e))}`);
    const n = nodeAt(state, e);
    const mine = entriesFor(state, n.props.tapestryKey);
    assert(mine.length === 1 && mine[0].ruling === k.toyRuling, `${A(e)}: its entry holds ruling ${k.toyRuling}; got ${show(mine.map((x) => x.ruling))}`);
  }
  const superset = W.nodeByKey(state, k.toy.nodes.superset);
  assert(state.rels.some((rel) => rel.from === superset.eid && rel.to === nodeAt(state, ev.ruled).eid && rel.type === 'HAS_ELEMENT'), 'the ruled letter is an element of toy');
  const shelf = heldEvent(F.data(r, 'x-shelf'), ev.q, [k.toy.conceptHeader], 'citing shelf\'s ruling');
  assert(shelf.reason.includes(`the ruling it cites, ${k.shelfRuling}, doesn't name it`), `the words say the ruling doesn't name it; got ${shelf.reason}`);
  for (const [id, key] of [['x-random', random], ['x-teddy', k.teddy]]) {
    const x = heldEvent(F.data(r, id), ev.q, [k.toy.conceptHeader], id);
    assert(x.reason.includes(`${key}, the ruling it cites, is no ruling of the owner's`), `${id}: the words say the key is no ruling; got ${x.reason}`);
  }
  const bad = F.refused(r, 'x-bad', 400, 'invalid-input');
  assert(bad.input === 'ruling', `ruling "x" is invalid-input naming ruling; got ${show(bad)}`);
  assert(!nodeAt(state, ev.q), 'the held letter is not in the graph');
});

test('OW9 [AC6]: an event that would change the owner\'s protected or ruling concept is protected whatever the ruling', async () => {
  const { r, ev, k, state } = await main();
  const d = F.data(r, 'x-controls');
  for (const [e, c] of [[ev.cp, k.protected.conceptHeader], [ev.cr, k.ruling.conceptHeader]]) {
    const x = heldEvent(d, e, [c], A(e));
    assert(/Only the owner changes them, and no ruling opens them/.test(x.reason), `the words say only the owner changes them; got ${x.reason}`);
    assert(!nodeAt(state, e), `${A(e)} is not in the graph`);
  }
});

test('OW10 [AC9]: the owner\'s and a local caller\'s imports pass, with no ruling in their entries and no guard read', async () => {
  const w = await W.world();
  const { k, addr } = w;
  const zo = item('z-owner', 1700000100, [['z', addr.toy]]);
  const zl = item('z-local', 1700000101, [['z', addr.ball]]);
  const v1 = item('a1', 1700000001, [['z', addr.toy]]);
  const v2 = item('a1', 1700000020, [['z', addr.toy], ['t', 'second']]);
  const r = F.runImport({ state: w.state, relays: { [PEER]: F.relay([zo, zl, v1]) }, ownerKey: W.OWNER, label: 'ow10', requests: [
    imp('owner', 'owner', { addresses: [A(zo), A(v1)], ruling: k.shelfRuling }),
    imp('local', 'local', { addresses: [A(zl)] }),
  ] });
  const r2 = F.runImport({ file: r.file, relays: { [PEER]: F.relay([v2]) }, ownerKey: W.OWNER, label: 'ow10b', requests: [imp('later', 'owner', { ids: [v2.id] })] });
  const state = r2.state();
  for (const [x, id, e, outcome] of [[r, 'owner', zo, 'recorded'], [r, 'owner', v1, 'recorded'], [r, 'local', zl, 'recorded'], [r2, 'later', v2, 'updated']]) {
    const got = eventOf(F.data(x, id), e);
    assert(got.outcome === outcome, `${id}: ${A(e)} is ${outcome}; got ${show(got)}`);
  }
  for (const e of [zo, zl, v1]) {
    const mine = entriesFor(state, nodeAt(state, e).props.tapestryKey);
    assert(mine.length >= 1 && mine.every((x) => x.ruling === undefined), `${A(e)}: its entries hold no ruling; got ${show(mine.map((x) => x.ruling))}`);
  }
  const local = entriesFor(state, nodeAt(state, zl).props.tapestryKey)[0];
  assert(local.byRole === 'local', `the local caller's entry is local; got ${show(local.byRole)}`);
  assert(ownReads(state) === 0, `neither the owner's nor the local caller's import made the guard's read; got ${ownReads(state)}`);
});

// ── review round 1: the graph import's second reading, the touches no test above reaches, and the state after ──
const atUuid = (s, u) => s.nodes.find((n) => n.props.uuid === u) || null;
function keyAt(s, u, what) {
  const n = atUuid(s, u);
  assert(n && typeof n.props.tapestryKey === 'string', `${what} is in the graph, with a key; got ${show(n && n.props)}`);
  return n.props.tapestryKey;
}
function done(a, id, what) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `the owner's ${what} (${id}) answers 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
// A placeholder or a person node has no name or slug for the concept's schema, so the owner tolerates that.
const mark = (id, node, concept) => X.op(id, 'add-to-concept', { node, concept, fields: { description: 'the owner put it here' }, tolerate: true });

test('OW21 [Decision 2; review round 1, finding 1]: a graph import\'s second reading of a letter, held, keeps the first record and its node, and says only its new relationships were held', async () => {
  const w = await W.world();
  const { k, addr } = w;
  const a1 = item('ga1', 1700000301, [['z', addr.toy]]);
  const a2 = item('ga2', 1700000302);
  // G1's relationship names slugs only G2 gives: the first reading, as Root's node, makes nothing of it; the second, once
  // G2 is followed, makes ga1 IS_A_PROPERTY_OF ga2, out of a node of toy.
  const g1 = F.graphLetter(al, { d: 'g1', at: 1700000303, relationships: [['ga1', 'IS_A_PROPERTY_OF', 'ga2']] });
  const g2 = F.graphLetter(al, { d: 'g2', at: 1700000304, nodes: [{ slug: 'ga1', uuid: A(a1) }, { slug: 'ga2', uuid: A(a2) }] });
  const root = F.graphLetter(al, { d: 'groot', at: 1700000305, nodes: [{ slug: 'g1', uuid: A(g1) }], imports: [{ slug: 'g2', uuid: A(g2) }, { slug: 'g1', uuid: A(g1) }] });
  const r = importRun(w.state, [imp('owner', 'owner', { ids: [a1.id, a2.id] }), imp('graph', 'admin', { graph: A(root) })], [a1, a2, g1, g2, root], 'ow21');
  const state = r.state();
  const d = F.data(r, 'graph');
  const x = eventOf(d, g1);
  const g1Node = nodeAt(state, g1);
  assert(g1Node && g1Node.props.id === g1.id, 'G1\'s first record stays in the graph');
  assert(x.outcome === 'protected' && x.node === g1Node.props.tapestryKey, `G1 answers protected and names its node; got ${show(x)}`);
  assert(show(x.concepts) === show([k.toy.conceptHeader]), `G1 names toy; got ${show(x.concepts)}`);
  assert(/^This letter was recorded earlier in this call, as a node of another graph, and its node and that record stay\. Only the relationships reading it again would add/.test(x.reason), `the words say the record stays and only the new relationships were held; got ${x.reason}`);
  assert(/import nostr would change "toy"/.test(x.reason), `then the judge's words; got ${x.reason}`);
  assert(entriesFor(state, g1Node.props.tapestryKey).length === 1, 'G1\'s first entry stays');
  const n1 = nodeAt(state, a1);
  assert(!state.rels.some((rel) => rel.from === n1.eid && rel.type === 'IS_A_PROPERTY_OF'), 'ga1 IS_A_PROPERTY_OF nothing');
  assert(d.counts.protected === 1, `counts.protected 1; got ${show(d.counts)}`);
});

test('OW27 [Decision 2; review round 2, finding 1]: a letter held on both readings of a graph import recorded nothing, and its words say only what the judge says', async () => {
  const w = await W.world();
  const { k, addr } = w;
  const a1 = item('gb1', 1700000311, [['z', addr.toy]]);
  const a2 = item('gb2', 1700000312);
  // G1 lists both nodes itself, so its relationship, out of a node of toy, is made on its first reading as Root's node
  // and again on its second, when Root's imports follow it: held both times.
  const g1 = F.graphLetter(al, { d: 'gb-g1', at: 1700000313, nodes: [{ slug: 'gb1', uuid: A(a1) }, { slug: 'gb2', uuid: A(a2) }], relationships: [['gb1', 'IS_A_PROPERTY_OF', 'gb2']] });
  const root = F.graphLetter(al, { d: 'gb-root', at: 1700000314, nodes: [{ slug: 'gb-g1', uuid: A(g1) }], imports: [{ slug: 'gb-g1', uuid: A(g1) }] });
  const r = importRun(w.state, [imp('owner', 'owner', { ids: [a1.id, a2.id] }), imp('graph', 'admin', { graph: A(root) })], [a1, a2, g1, root], 'ow27');
  const state = r.state();
  const d = F.data(r, 'graph');
  const x = eventOf(d, g1);
  assert(!nodeAt(state, g1), 'G1 is not in the graph');
  assert(x.outcome === 'protected' && x.node === null, `G1 answers protected with no node; got ${show(x)}`);
  assert(show(x.concepts) === show([k.toy.conceptHeader]), `G1 names toy; got ${show(x.concepts)}`);
  assert(/^import nostr would change "toy"/.test(x.reason), `the words are the judge's alone; got ${x.reason}`);
  assert(!/recorded earlier|before this call/.test(x.reason), `the words claim no record; got ${x.reason}`);
  const n1 = nodeAt(state, a1);
  assert(!state.rels.some((rel) => rel.from === n1.eid && rel.type === 'IS_A_PROPERTY_OF'), 'gb1 IS_A_PROPERTY_OF nothing');
});

test('OW28 [Decision 2; review round 2, finding 2]: a letter already in the graph, held on a graph import\'s second reading, keeps its node, and its words don\'t say it was recorded in this call', async () => {
  const w = await W.world();
  const { k, addr } = w;
  const a1 = item('gc1', 1700000321, [['z', addr.toy]]);
  const a2 = item('gc2', 1700000322);
  const g1 = F.graphLetter(al, { d: 'gc-g1', at: 1700000323, relationships: [['gc1', 'IS_A_PROPERTY_OF', 'gc2']] });
  const g2 = F.graphLetter(al, { d: 'gc-g2', at: 1700000324, nodes: [{ slug: 'gc1', uuid: A(a1) }, { slug: 'gc2', uuid: A(a2) }] });
  const root = F.graphLetter(al, { d: 'gc-root', at: 1700000325, nodes: [{ slug: 'gc-g1', uuid: A(g1) }], imports: [{ slug: 'gc-g2', uuid: A(g2) }, { slug: 'gc-g1', uuid: A(g1) }] });
  // The owner records G1 first, so the admin's first reading of it is unchanged.
  const r = importRun(w.state, [imp('owner', 'owner', { ids: [a1.id, a2.id, g1.id] }), imp('graph', 'admin', { graph: A(root) })], [a1, a2, g1, g2, root], 'ow28');
  const state = r.state();
  const d = F.data(r, 'graph');
  const x = eventOf(d, g1);
  const g1Node = nodeAt(state, g1);
  assert(g1Node, 'G1\'s node stays in the graph');
  assert(x.outcome === 'protected' && x.node === g1Node.props.tapestryKey, `G1 answers protected and names its node; got ${show(x)}`);
  assert(show(x.concepts) === show([k.toy.conceptHeader]), `G1 names toy; got ${show(x.concepts)}`);
  assert(/^This letter's node was in the graph before this call, and it stays as it was\./.test(x.reason), `the words say the node was there before the call; got ${x.reason}`);
  assert(!/recorded earlier in this call/.test(x.reason), `the words claim no record in this call; got ${x.reason}`);
  assert(entriesFor(state, g1Node.props.tapestryKey).length === 1, 'G1 has only the owner\'s entry');
});

// One staged run over WORLD for the touches: the owner's imports and marks, then the admin's imports.
let TOUCH = null;
function touchRun() {
  if (TOUCH) return TOUCH;
  TOUCH = (async () => {
    const w = await W.world();
    const { k, addr } = w;
    const H = `39998:${al.pubkey}:hh`;
    const SUP = `39999:${al.pubkey}:hh-superset`;
    const HP = `39998:${al.pubkey}:hp`;
    const ev = {};
    ev.q = item('q-target', 1700000401);
    ev.q2 = item('q2-target', 1700000402);
    // A node at Q's address and a placeholder keyed by Q's id, so Q's record merges the second into the first.
    ev.cq = item('c-q', 1700000403, [['a', A(ev.q)], ['a', A(ev.q2)]]);
    ev.a3 = item('a3', 1700000404, [['z', addr.toy], ['b', ev.q.id]]);
    ev.b2 = item('b2', 1700000405, [['e', ev.q2.id]]);
    ev.a4 = item('a4', 1700000406, [['z', addr.toy], ['z', H]]);
    ev.e5 = item('e5', 1700000407, [['a', HP]]);
    ev.isc = F.relationshipLetter(al, { d: 'hh-is-the-concept-for', from: H, to: SUP, type: 'IS_THE_CONCEPT_FOR', at: 1700000408 });
    ev.hp = F.letter(al, { kind: 39998, at: 1700000409, tags: [['d', 'hp'], ['name', 'hp']] });
    ev.n6 = item('n6', 1700000410);
    const relays = { [PEER]: F.relay(Object.values(ev)) };
    const run1 = (label, file, requests) => F.runImport({ file, relays, ownerKey: W.OWNER, label, requests });
    const r1 = F.runImport({ state: w.state, relays, ownerKey: W.OWNER, label: 'ow-touch-owner', requests: [imp('owner', 'owner', { ids: [ev.cq.id, ev.a3.id, ev.b2.id, ev.a4.id, ev.e5.id] })] });
    const s1 = r1.state();
    const keys = { q2Held: s1.nodes.find((n) => n.props.id === ev.q2.id && n.props.created_at === undefined), hp: keyAt(s1, HP, 'hp\'s placeholder') };
    assert(keys.q2Held, 'the placeholder keyed by Q2\'s id is in the graph');
    keys.q2Held = keys.q2Held.props.tapestryKey;
    const m = X.runOps(r1.file, [mark('q2-in-toy', keys.q2Held, k.toy.conceptHeader), mark('hp-marked', keys.hp, k.protected.conceptHeader)]);
    const marks = { q2: m.req('q2-in-toy'), hp: m.req('hp-marked') };
    done(m, 'hp-marked', 'mark of hp\'s placeholder');
    const r2 = run1('ow-touch-admin', r1.file, [
      imp('moved', 'admin', { ids: [ev.q.id] }),
      imp('wire', 'admin', { addresses: [A(ev.isc)] }),
      imp('merged', 'admin', { ids: [ev.q2.id] }),
      imp('after', 'admin', { addresses: [A(ev.hp)] }),
    ]);
    const s2 = r2.state();
    const user = s2.nodes.find((n) => (n.labels || []).includes('NostrUser') && n.props.pubkey === al.pubkey);
    assert(user && user.props.tapestryKey, 'alice\'s person node is in the graph, with a key');
    const p = X.runOps(r1.file, [mark('person', user.props.tapestryKey, k.ball.conceptHeader)]);
    done(p, 'person', 'mark of alice\'s person node');
    const r3 = run1('ow-touch-person', r1.file, [imp('person', 'admin', { ids: [ev.n6.id] })]);
    return { k, addr, ev, r1, r2, r3, s1, s2, s3: r3.state(), keys, marks, H, HP };
  })();
  return TOUCH;
}

test('OW22 [Decision 2; review round 1, finding 3]: a placeholder merged into an admin\'s event moves references out of a protected node, so the event is held', async () => {
  const { r1, r2, ev, k, s2 } = await touchRun();
  const o = F.data(r1, 'owner');
  for (const e of [ev.cq, ev.a3, ev.b2, ev.a4, ev.e5]) assert(eventOf(o, e).outcome === 'recorded', `the owner's setup recorded ${A(e)}; got ${show(eventOf(o, e))}`);
  heldEvent(F.data(r2, 'moved'), ev.q, [k.toy.conceptHeader], 'Q, whose id placeholder a3 references');
  const idHolder = s2.nodes.find((n) => n.props.id === ev.q.id && n.props.created_at === undefined);
  assert(idHolder, 'the placeholder keyed by Q\'s id stays, as the event was rolled back');
  assert(!(nodeAt(s2, ev.q) || {}).props?.id, 'nothing at Q\'s address holds its letter');
});

test('OW23 [Decision 2; review round 1, finding 3]: a concept-for claim that wires an existing node of a protected concept into its superset is held', async () => {
  const { r2, ev, k, s2, H } = await touchRun();
  heldEvent(F.data(r2, 'wire'), ev.isc, [k.toy.conceptHeader], 'H IS_THE_CONCEPT_FOR S, wiring a4');
  const h = atUuid(s2, H);
  assert(!h || !s2.rels.some((rel) => rel.from === h.eid && rel.type === 'IS_THE_CONCEPT_FOR'), 'H is the concept for nothing');
  const a4 = nodeAt(s2, ev.a4);
  assert(s2.rels.filter((rel) => rel.to === a4.eid && rel.type === 'HAS_ELEMENT').length === 1, 'a4 is an element of toy\'s superset only');
});

test('OW24 [Decision 2; review round 1, finding 3]: a placeholder the owner put into a protected concept can\'t be merged by an admin\'s event', async () => {
  const { r2, ev, k, s2, marks, keys } = await touchRun();
  assert(marks.q2.status === 200 && marks.q2.body.success === true, `the owner put Q2's id placeholder into toy; got ${marks.q2.status} ${show(marks.q2.body).slice(0, 500)}`);
  const x = eventOf(F.data(r2, 'merged'), ev.q2);
  // The merge would take the placeholder out; it is in toy, so the event is held, never recorded.
  assert(x.outcome === 'protected' && show(x.concepts) === show([k.toy.conceptHeader]), `Q2 is held, naming toy; got ${show(x)}`);
  assert(W.nodeByKey(s2, keys.q2Held), 'the placeholder stays');
});

test('OW25 [Decision 2; review round 1, finding 3]: a new event\'s author counts: once the owner puts alice\'s person node into ball, an admin\'s import of her new event is held', async () => {
  const { r3, ev, k, s3 } = await touchRun();
  heldEvent(F.data(r3, 'person'), ev.n6, [k.ball.conceptHeader], 'alice\'s new event, her person node in ball');
  assert(!nodeAt(s3, ev.n6), 'n6 is not in the graph');
});

test('OW26 [Decision 2; review round 1, finding 4]: only the state after decides: an admin\'s header letter that fills a placeholder the owner marked is held', async () => {
  const { r2, ev, keys, s2, HP } = await touchRun();
  // Before the write the marked placeholder is no header, so it is no protected concept; after it, it is one.
  const x = heldEvent(F.data(r2, 'after'), ev.hp, [keys.hp], 'hp\'s header letter');
  assert(x.reason.includes(keys.hp), `the words name it; got ${x.reason}`);
  const n = atUuid(s2, HP);
  assert(n && n.props.id === undefined && !(n.labels || []).includes('ListHeader'), `the placeholder stays a placeholder; got ${show(n && { labels: n.labels, id: n.props.id })}`);
});

// ── Decision 3: export nostr ──
const exportRun = (w, requests, label, extra = {}) => X.runExport({ state: w.state, ownEvents: w.ownEvents, relays: { [ACCEPTS]: F.relay([]) }, label, requests, ...extra });
const letterOf = (d, key) => { const l = X.letterFor(d, key); assert(l, `a letter for ${key}; got ${show(X.lettersOf(d).map((x) => x.node))}`); return l; };
function heldLetter(d, key, keys, what) {
  const l = letterOf(d, key);
  assert(l.outcome === 'protected', `${what}: outcome protected; got ${show(l)}`);
  assert(l.sent === false && Array.isArray(l.relays) && l.relays.length === 0, `${what}: not sent, no relay's answer; got ${show(l)}`);
  assert(Array.isArray(l.concepts) && show([...l.concepts].sort()) === show([...keys].sort()), `${what}: concepts ${show(keys)}; got ${show(l.concepts)}`);
  assert(typeof l.reason === 'string' && l.reason.length > 0, `${what}: a reason; got ${show(l.reason)}`);
  return l;
}

test('OW11 [AC7]: an admin\'s export of a protected node is protected: not signed, not sent, not recorded, in a dry run too', async () => {
  const w = await W.world();
  const { k, addr } = w;
  const r = exportRun(w, [
    X.exp('teddy', 'admin', { node: k.teddy, relays: [ACCEPTS] }),
    X.exp('dry', 'admin', { node: k.teddy, dryRun: true }),
    X.exp('ball', 'admin', { node: k.teddy, ruling: k.ballRuling }),
  ], 'ow11');
  const d = X.data(r, 'teddy');
  const l = heldLetter(d, k.teddy, [k.toy.conceptHeader], 'Teddy');
  assert(l.reason.includes('"toy"') && /cites no ruling/.test(l.reason) && /send the same export again with ruling set to that ruling's tapestryKey/.test(l.reason), `the words name toy, say no ruling is cited and to send the same export again; got ${l.reason}`);
  assert(l.id === null && d.change === null && X.countOf(d, 'protected') === 1, `no id, no entry, counted; got ${show({ id: l.id, change: d.change, counts: d.counts })}`);
  heldLetter(X.data(r, 'dry'), k.teddy, [k.toy.conceptHeader], 'Teddy, dry run');
  const b = heldLetter(X.data(r, 'ball'), k.teddy, [k.toy.conceptHeader], 'Teddy, citing ball\'s ruling');
  assert(b.reason.includes(`the ruling it cites, ${k.ballRuling}, doesn't name it`), `the words say ball's ruling doesn't name toy; got ${b.reason}`);
  assert(X.signings(r.spy) === 0, `nothing was signed; got ${X.signings(r.spy)}`);
  assert(!X.letterAt(r.store(), addr.teddy) && !X.letterAt(r.store(ACCEPTS), addr.teddy), 'no relay holds a letter at Teddy\'s address');
  assert(!R.readLog(r.fixture).some((x) => x.at === 'publish'), 'nothing was published');
  const state = r.state();
  assert(W.nodeByKey(state, k.teddy).props.id === undefined, 'Teddy has no letter');
  assert(X.exportEntries(state).length === 0, 'no export entry was recorded');
});

test('OW12 [AC7]: everything, as an admin: protected and control nodes are held, the rest exported; a link to a held node is dropped', async () => {
  const w = await W.world();
  const { k } = w;
  const r = exportRun(w, [X.exp('all', 'admin', { everything: true })], 'ow12');
  const d = X.data(r, 'all');
  const toy = [k.toy.conceptHeader];
  const ball = [k.ball.conceptHeader];
  for (const [key, keys, what] of [[k.toy.conceptHeader, toy, 'toy\'s header'], [k.toy.nodes.superset, toy, 'toy\'s superset'], [k.toy.nodes.jsonSchema, toy, 'toy\'s schema'], [k.teddy, toy, 'Teddy'], [k.ball.conceptHeader, ball, 'ball\'s header'], [k.ball.nodes.superset, ball, 'ball\'s superset'], [k.red, ball, 'Red']]) heldLetter(d, key, keys, what);
  for (const [key, c, what] of [[k.protected.conceptHeader, k.protected.conceptHeader, 'protected\'s header'], [k.ruling.conceptHeader, k.ruling.conceptHeader, 'ruling\'s header'], [k.toyRuling, k.ruling.conceptHeader, 'toy\'s ruling'], [k.shelfRuling, k.ruling.conceptHeader, 'shelf\'s ruling']]) {
    const l = heldLetter(d, key, [c], what);
    assert(/Only the owner changes them, and no ruling opens them/.test(l.reason), `${what}: the owner-only words; got ${l.reason}`);
  }
  for (const [key, what] of [[k.shelf.conceptHeader, 'shelf\'s header'], [k.shelf.nodes.superset, 'shelf\'s superset'], [k.oak, 'Oak']]) {
    const l = letterOf(d, key);
    assert(l.outcome === 'new' && l.sent === true && (X.relayOf(l, 'own') || {}).status === 'accepted', `${what}: new, and the own relay accepted it; got ${show(l)}`);
  }
  const dropped = X.reportsOf(d, 'link-dropped').filter((x) => x.node === k.oak && x.key === k.teddy);
  assert(dropped.length >= 1, `Oak's link to Teddy is dropped and reported, since Teddy gets no letter; got ${show(X.reportsOf(d))}`);
  const held = X.lettersOf(d).filter((l) => l.outcome === 'protected').map((l) => l.node);
  assert(X.countOf(d, 'protected') === held.length, 'counts.protected counts them');
  const changes = (d.change && d.change.changes) || [];
  assert(changes.length > 0 && changes.every((c) => !held.includes(c.node)), `the entry names no held node; got ${show(changes.map((c) => c.node))}`);
  assert(d.change.ruling === undefined, `the entry holds no ruling; got ${show(d.change.ruling)}`);
  const state = r.state();
  for (const key of held) assert(W.nodeByKey(state, key).props.id === undefined, `${key}: no letter recorded`);
});

test('OW13 [AC7] and OW14 [AC8]: a ruling opens the node and the entry names it; then an unchanged letter is held for a relay that lacks it, and a changed one is held', async () => {
  const w = await W.world();
  const { k, addr } = w;
  const r = exportRun(w, [
    X.exp('teddy', 'admin', { node: k.teddy, ruling: k.toyRuling }),
    X.exp('red', 'admin', { node: k.red, ruling: k.toyRuling }),
    X.exp('to-accepts', 'admin', { node: k.teddy, relays: [ACCEPTS] }),
    X.exp('quiet', 'admin', { node: k.teddy }),
    // The owner changes Teddy, so its letter would be changed; an admin's export of it, citing no ruling, is held
    // (review round 1, finding 2).
    X.op('teddy-change', 'update-node', { node: k.teddy, fields: { description: 'a teddy, changed by the owner' } }),
    X.exp('changed', 'admin', { node: k.teddy }),
  ], 'ow13');
  for (const [id, key] of [['teddy', k.teddy], ['red', k.red]]) {
    const d = X.data(r, id);
    const l = letterOf(d, key);
    assert(l.outcome === 'new' && typeof l.id === 'string' && (X.relayOf(l, 'own') || {}).status === 'accepted', `${id}: new, signed and held by the own relay; got ${show(l)}`);
    assert(d.change && d.change.ruling === k.toyRuling, `${id}: the entry holds ruling ${k.toyRuling}; got ${show(d.change)}`);
  }
  assert(X.letterAt(r.store(), addr.teddy), 'the own relay holds Teddy\'s letter');
  const before = r.state();
  const teddyId = W.nodeByKey(before, k.teddy).props.id;
  heldLetter(X.data(r, 'to-accepts'), k.teddy, [k.toy.conceptHeader], 'Teddy, unchanged, to a relay that lacks it');
  assert(!R.readLog(r.fixture).some((x) => x.at === 'publish' && R.normalize(x.url) === R.normalize(ACCEPTS)), 'nothing went to accepts');
  assert(X.data(r, 'to-accepts').change === null, 'no entry');
  const quiet = letterOf(X.data(r, 'quiet'), k.teddy);
  assert(quiet.outcome === 'unchanged' && quiet.id === teddyId, `with no relay to send to, Teddy is unchanged; got ${show(quiet)}`);
  X.data(r, 'teddy-change');
  heldLetter(X.data(r, 'changed'), k.teddy, [k.toy.conceptHeader], 'Teddy, changed by the owner');
  assert(X.data(r, 'changed').change === null, 'no entry for the changed letter');
  assert(X.letterAt(r.store(), addr.teddy).id === teddyId, 'the own relay\'s newest letter at Teddy\'s address is still the first');
  assert(W.nodeByKey(r.state(), k.teddy).props.id === teddyId, 'Teddy still holds its first letter\'s id');
  assert(X.signings(r.spy) === 2, `two letters were signed, Teddy's and Red's, and the changed one wasn't; got ${X.signings(r.spy)}`);
  assert(X.exportEntries(r.state()).length === 2, 'two export entries');
});

test('OW15 [AC9]: the owner\'s and a local caller\'s exports pass, with no ruling and no guard read', async () => {
  const w = await W.world();
  const r = exportRun(w, [X.exp('owner', 'owner', { everything: true }), X.exp('local', 'local', { node: w.k.teddy, relays: [ACCEPTS] })], 'ow15');
  const o = X.data(r, 'owner');
  assert(X.countOf(o, 'protected') === 0 && X.lettersOf(o).every((l) => l.outcome !== 'protected'), `the owner's export holds nothing; got ${show(o.counts)}`);
  assert(letterOf(o, w.k.teddy).outcome === 'new' && letterOf(o, w.k.toyRuling).outcome === 'new', 'Teddy and toy\'s ruling are exported');
  assert(o.change && o.change.ruling === undefined, 'the owner\'s entry holds no ruling');
  const l = X.data(r, 'local');
  const t = letterOf(l, w.k.teddy);
  assert(t.outcome === 'unchanged' && (X.relayOf(t, ACCEPTS) || {}).status === 'accepted', `the local caller sends Teddy's letter to accepts; got ${show(t)}`);
  assert(ownReads(r.state()) === 0, `no guard read; got ${ownReads(r.state())}`);
});

// ── nothing else changes ──
test('OW16 [AC10]: over PLAIN, an admin\'s import answers as the owner\'s, and its statements are the owner\'s but for the guard\'s reads', async () => {
  const w = await W.plain();
  const note = F.letter(al, { kind: 1, at: 1700000200, content: 'a plain note' });
  const i0 = item('in-shelf', 1700000201, [['z', w.addr.shelf]]);
  const i1 = item('in-shelf', 1700000202, [['z', w.addr.shelf], ['t', 'newer']]);
  const run1 = (caller) => F.runImport({ state: w.state, relays: { [PEER]: F.relay([note, i0, i1]) }, ownerKey: W.OWNER, label: `ow16-${caller}`, requests: [
    imp('a', caller, { ids: [note.id], addresses: [A(i1)] }),
    imp('b', caller, { ids: [i0.id] }),
    imp('c', caller, { ids: [note.id] }),
  ] });
  const owner = run1('owner');
  const admin = run1('admin');
  const outcomes = (x) => ['a', 'b', 'c'].map((id) => { const d = F.data(x, id); return { counts: d.counts, events: d.events.map((e) => [e.id, e.outcome]) }; });
  assert(show(outcomes(owner)) === show(outcomes(admin)), `the same outcomes and counts; got ${show(outcomes(owner))} and ${show(outcomes(admin))}`);
  assert(show(outcomes(admin).map((o) => o.events.map((e) => e[1]))) === show([['recorded', 'recorded'], ['older'], ['unchanged']]), `recorded twice, older, unchanged; got ${show(outcomes(admin))}`);
  const os = W.statements(owner.state());
  const as = W.statements(admin.state());
  const without = as.filter((x) => !W.isOwnRead(x));
  assert(show(without) === show(os), `the admin's statements, the guard's reads left out, are the owner's; got ${os.length} and ${without.length} of ${as.length}`);
  assert(as.length - without.length === 6, `the guard read once for each of four events, and again for the two that changed the graph; got ${as.length - without.length}`);
  assert(os.filter(W.isOwnRead).length === 0, 'the owner made no guard read');
});

test('OW17 [AC10]: over PLAIN, an admin\'s export answers as the owner\'s, and its statements are the owner\'s but for the guard\'s one read', async () => {
  const w = await W.plain();
  const owner = exportRun(w, [X.exp('all', 'owner', { everything: true })], 'ow17-owner');
  const admin = exportRun(w, [X.exp('all', 'admin', { everything: true })], 'ow17-admin');
  const shape = (x) => { const d = X.data(x, 'all'); return { counts: d.counts, letters: X.lettersOf(d).map((l) => [l.node, l.outcome, l.sent, l.relays.map((y) => y.status)]), reports: d.reports.length }; };
  assert(show(shape(owner)) === show(shape(admin)), `the same letters and counts; got ${show(shape(owner))} and ${show(shape(admin))}`);
  assert(X.data(admin, 'all').change.ruling === undefined, 'the admin\'s entry holds no ruling');
  const os = W.statements(owner.state());
  const as = W.statements(admin.state());
  const without = as.filter((x) => !W.isOwnRead(x));
  assert(show(without) === show(os), `the admin's statements, the guard's read left out, are the owner's; got ${os.length} and ${without.length} of ${as.length}`);
  assert(as.length - without.length === 1, `one guard read; got ${as.length - without.length}`);
});

// ── docs and the catalog ──
test('OW18 [AC11]: import nostr and export nostr take ruling, list no protected-concept, answer protected, and say so', async () => {
  const I = require(path.join(ROOT, 'src/operations/index.js'));
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const { operations } = I.loadOperations();
  for (const [group, name, path_] of [['import', 'nostr', ['events', 'items', 'properties', 'outcome', 'enum']], ['export', 'nostr', ['letters', 'items', 'properties', 'outcome', 'enum']]]) {
    const op = operations.find((o) => o.group === group && o.name === name);
    assert(op, `${group} ${name} is loaded`);
    assert(op.inputs.ruling && show(op.inputs.ruling.schema) === show(PC.RULING_INPUT.schema) && !op.inputs.ruling.required, `${group} ${name} takes ruling, optional, as the write path's; got ${show(op.inputs.ruling)}`);
    assert(!op.refusals.some((r) => r.code === CODE), `${group} ${name} lists no ${CODE}`);
    let at = op.result.schema.properties;
    for (const p of path_) at = at[p];
    assert(Array.isArray(at) && at.includes('protected'), `${group} ${name}: protected is an outcome; got ${show(at)}`);
    assert(op.result.schema.properties.counts.properties.protected && op.result.schema.properties.counts.required.includes('protected'), `${group} ${name}: counts has protected`);
    const item = op.result.schema.properties[path_[0]].items.properties;
    assert(item.concepts && item.reason, `${group} ${name}: an item has concepts and reason`);
    assert(/protected/.test(op.description) && /ruling/.test(op.description) && /concepts/.test(op.description) && /goes on|carries on/.test(op.description), `${group} ${name}'s description says what an admin's protected item does; got ${op.description.slice(-900)}`);
    assert(I.listEntry(op).inputs.ruling, `${group} ${name}: the list shows ruling`);
  }
});

test('OW19 [AC11]: the external CLI\'s skill and README say what an agent does with a protected outcome', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const skill = read('clients/cli/skill/SKILL.md');
  const heading = '## A concept the owner protects';
  const at = skill.indexOf(heading);
  assert(at >= 0, 'the skill has the section');
  const section = skill.slice(at, skill.indexOf('\n## ', at + heading.length));
  const order = ['`import nostr`', '`export nostr`', '`protected`', '`concepts`', 'Stop', 'ask for a ruling', '--ruling <key>'];
  let from = section.indexOf('`import nostr`');
  assert(from >= 0, `the section names import nostr; got ${section.slice(0, 1500)}`);
  for (const word of order) {
    const i = section.indexOf(word, from);
    assert(i >= 0, `the section names ${word} after what came before, in its part on import and export; got ${section.slice(from, from + 1200)}`);
    from = i;
  }
  assert(/rest of the call/i.test(section), 'the section says the rest of the call went on');
  const readme = read('clients/cli/README.md');
  assert(/`protected`/.test(readme) && /import nostr/.test(readme) && /export nostr/.test(readme), 'the README says the same in brief');
});

test('OW20: protected.js\'s hold answers what judge would throw, with the words asked for; judge is unchanged', async () => {
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const read = async () => [];
  const st = ({ control = {}, byNode = {}, up = {} } = {}) => {
    const m = (o) => new Map(Object.entries(o).map(([key, xs]) => [key, new Set(xs)]));
    return { empty: false, control: m(control), byNode: m(byNode), up: m(up), rulings: new Set(), rulingKeys: [] };
  };
  const c = st({ byNode: { n: ['c'] }, up: { c: ['c'] } });
  const ctl = st({ control: { n: ['p'] } });
  const base = { read, operation: 'import nostr', changed: ['n'], cited: undefined, ruling: null };
  let thrown = null;
  try { await PC.judge({ ...base, before: c, after: c }); } catch (e) { thrown = e; }
  assert(thrown && thrown.code === CODE && /send the same write again/.test(thrown.message), `judge throws with "the same write"; got ${show(thrown && thrown.message)}`);
  const h = await PC.hold({ ...base, before: c, after: c, again: 'import' });
  assert(h.held === true && show(h.concepts) === show(['c']), `hold answers held, naming c; got ${show(h)}`);
  assert(h.reason === thrown.message.replace('the same write', 'the same import'), `hold's words are judge's with "the same import"; got ${h.reason}`);
  const plainWords = await PC.hold({ ...base, before: c, after: c });
  assert(plainWords.reason === thrown.message, 'hold\'s words, with nothing asked, are judge\'s');
  let t2 = null;
  try { await PC.judge({ ...base, before: ctl, after: ctl }); } catch (e) { t2 = e; }
  const h2 = await PC.hold({ ...base, before: ctl, after: ctl, again: 'import' });
  assert(h2.held && show(h2.concepts) === show(['p']) && h2.reason === t2.message, `a control node: hold's words are judge's; got ${show(h2)}`);
  const ruled = { key: 'r', concepts: new Set(['c']) };
  const ok = await PC.hold({ ...base, before: c, after: c, cited: 'r', ruling: ruled, again: 'import' });
  assert(ok.held === false && ok.opened === true, `a ruling that opens it: not held, opened; got ${show(ok)}`);
  assert(await PC.judge({ ...base, before: c, after: c, cited: 'r', ruling: ruled }) === true, 'judge answers true for it, as before');
  const free = await PC.hold({ ...base, changed: ['m'], before: c, after: c, again: 'export' });
  assert(free.held === false && free.opened === false, `a node of no protected concept: not held, nothing opened; got ${show(free)}`);
});

module.exports = { run };
if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0)).catch((e) => { console.error(e); process.exit(1); });
}
