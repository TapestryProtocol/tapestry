'use strict';
/**
 * lifecycle seed-firmware's takeRelationships: a firmware membership taken out of a concept comes back with a seed-firmware
 * run that names it — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md (AC-11)
 *   ADR:   engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md (§ 5c, the owner's
 *          choice; Implementation notes "Server", seed-firmware)
 *   Plan:  engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md (section
 *          "test/operations/lifecycle/seed-firmware-take-relationships.test.js (new)"; "Names this plan fixes", Server)
 *
 * Stack-free. Two runs of the real catalog (test/helpers/operationsHarness.js through seedFirmwareFixtures.runSeed),
 * every statement on test/helpers/cypherEngine.js, TAPESTRY_FIRMWARE_DIR a copy of firmware/active, every service endpoint
 * dead, test/helpers/firmwareSafetyFlip.js preloaded: the graph writes that firmware's locks would refuse carry
 * X-Test-Firmware-Safety: off, and every seed-firmware call carries on, since a restore works with safety on.
 *
 * Three of nostr relay's elements, each in one set and in no other concept but word: A, profiles.nostr1.com (profile
 * relays); B, nip85.nostr.band (trusted assertion relays); C, nostr.wine (paid nostr relays). A take-out is the element
 * added to dog by add-to-concept, its own membership, so that nostr relay isn't its last concept, then taken out of
 * nostr relay by remove-from-concept: firmware's HAS_ELEMENT from its set to it is then missing, and kept.
 *   TAKE, over SEEDED (seedFirmwareFixtures.seededState()): A taken out, then seed-firmware { take: [A] }; B taken out,
 *        then seed-firmware { take: [B], takeRelationships: [B's membership, by tapestryKeys] }; C renamed by update-node,
 *        taken out, then seed-firmware { takeRelationships: [C's membership, by addresses] }; an element of the
 *        instance's own made by create-element in profile relays, last; list-node-concepts for A, B and C, and the
 *        new read (lifecycle firmware-edits) for B and C.
 *   REFUSED, over TAKE's graph as it ends (A's membership still missing): the operations list, then seed-firmware with
 *        refs that name no relationship the firmware makes, and with refs naming one of its b claims (TR6). Nothing else.
 *
 *   TR1  seed-firmware's input schema declares takeRelationships: an array of at most 500 objects, each with type, from
 *        and to
 *   TR2  B: take with takeRelationships brings the membership back: B is in nostr relay again (list-node-concepts, and
 *        the HAS_ELEMENT from trusted assertion relays), and the read lists nothing for B
 *   TR3  C: takeRelationships alone, its ends given by address, brings the membership back and leaves the node's other
 *        kept change, its name, kept: C is in nostr relay again with its new name, and the read lists C's node item and
 *        no relationship item
 *   TR4  a ref naming no relationship the firmware makes is refused: a wrong type, a wrong direction, an end that isn't
 *        firmware's (the instance's own element, whose HAS_ELEMENT from profile relays is there), and a good ref beside
 *        a wrong one; each refused not-firmware with input takeRelationships, at not-firmware's declared status; the
 *        graph and its change entries as they were, A's membership still missing
 *   TR5  a guard: without takeRelationships and takeAll, A's missing membership stays missing after a run with
 *        take: [A]: A isn't in nostr relay, and seed-firmware's answer reports the membership kept
 *
 * Review round 1 (finding 10) adds TR6:
 *   TR6  a ref naming one of firmware's b claims, nostr relay's REFERENCES to the header its b tag names, is refused
 *        not-firmware, input takeRelationships, that header given by its address or by its tapestryKey: it isn't a
 *        firmware node, so a claim can't be named (it comes back with its node's tags); the claim stays as it was
 * Adaptation from the finding, TR6: the finding asks that TR6 pin a claim ref accepted, doing nothing. None can be:
 * each end of a ref must be a firmware node (ADR 0004 § 5c, Implementation notes "seed-firmware"), and a claim's far
 * end is another assistant's header (the target makes no claim to the instance's own), so _seed.js's plan refuses the
 * ref before it looks for the relationship. TR6 pins that refusal.
 *
 * Adaptation from the plan, TR4: the plan says 409 not-firmware. seed-firmware already declares not-firmware at 400
 * (src/operations/catalog/lifecycle/_seed.js NOT_FIRMWARE, for take), and a code has one declaration in an operation's
 * refusals, so the case pins the status the operations list declares for not-firmware (400 today), not 409.
 * Adaptation, TR2: remove-from-concept keeps one of firmware's elements beside, so its json tag, firmware's section
 * included, is as firmware wrote it after a take-out (see firmware-edits-read.test.js's FR5). "The node's section" comes
 * back trivially; the case pins the membership and the read's empty answer.
 *
 * EXPECTED NOW (story 4, pre-implementation): TR1 fails because seed-firmware declares no takeRelationships input. TR2
 * to TR4 fail on the takeRelationships call, refused 400 unknown-input ("'takeRelationships' is not an input of
 * lifecycle seed-firmware"). TR5 passes now, as a guard.
 *
 * Nothing here signs, writes a key, reaches a stack or reads the live instance.
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, NL, assert, show } = S;
const { test, run } = S.makeSuite('operations: lifecycle seed-firmware takes a firmware membership back, takeRelationships (firmware-safety-switch #4)');
const TA = F.TA;
const FLIP = path.join(ROOT, 'test/helpers/firmwareSafetyFlip.js');
const READ = '/api/tapestry/lifecycle/firmware-edits';
const ADR = 'ADR firmware-safety-switch/0004 § 5c';

/* ───────────────────────── reading a state ───────────────────────── */

const isTag = (n) => n.labels.includes('NostrEventTag');
const live = (n) => !isTag(n) && !n.labels.includes('GraphChange');
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && live(n)) || null;
const nodeByKey = (st, key) => st.nodes.find((n) => n.props && n.props.tapestryKey === key && live(n)) || null;
const linked = (st, fromKey, type, toKey) => { const a = nodeByKey(st, fromKey); const b = nodeByKey(st, toKey); return !!a && !!b && st.rels.some((r) => r.from === a.eid && r.type === type && r.to === b.eid); };
const graphOf = (st) => JSON.stringify({ nodes: st.nodes, rels: st.rels });
const same = (a, b) => show(a) === show(b);

/* ───────────────────────── the graph ───────────────────────── */

const ADDR = {
  RELAY: `39998:${TA}:nostr-relay`,
  DOG: `39998:${TA}:dog`,
  A: `39999:${TA}:profiles-nostr1-com-9db1e1cd`,
  SET_A: `39999:${TA}:the-set-of-profile-relays`,
  B: `39999:${TA}:nip85-nostr-band-9db1e1cd`,
  SET_B: `39999:${TA}:the-set-of-trusted-assertion-relays`,
  C: `39999:${TA}:nostr-wine-9db1e1cd`,
  SET_C: `39999:${TA}:the-set-of-paid-nostr-relays`,
};
const C_NAME = 'nostr.wine, renamed by the owner';
const isClaimLink = (r) => r.type === 'REFERENCES' && r.props && r.props.source === 'b-tag';
const OWN_NAME = 'relay.own.test';

let memo = null;
function graph() {
  if (memo) return memo;
  const st = F.seededState();
  const k = {};
  for (const [name, uuid] of Object.entries(ADDR)) {
    const n = nodeAt(st, uuid);
    assert(n, `SEEDED holds ${name} at ${uuid}`);
    k[name] = n.props.tapestryKey;
  }
  for (const x of ['A', 'B', 'C']) assert(linked(st, k[`SET_${x}`], 'HAS_ELEMENT', k[x]), `SEEDED: firmware's ${ADDR[`SET_${x}`]} holds ${ADDR[x]}`);
  // TR6: nostr relay's b claim, the REFERENCES its b tag makes to another assistant's header for nostr relay.
  const relay = nodeAt(st, ADDR.RELAY);
  const claim = st.rels.find((r) => r.from === relay.eid && isClaimLink(r));
  const far = claim && st.nodes.find((n) => n.eid === claim.to);
  assert(far && typeof far.props.uuid === 'string' && typeof far.props.tapestryKey === 'string', `SEEDED: nostr relay's header has its b claim, a REFERENCES with source b-tag, to a node with an address and a tapestryKey; got ${show(far && far.props)}`);
  memo = { state: st, k, claimTo: { address: far.props.uuid, key: far.props.tapestryKey } };
  return memo;
}

/* ───────────────────────── the runs ───────────────────────── */

const write = (id, name, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller: 'owner', body, headers: { 'X-Test-Firmware-Safety': 'off' } });
const seed = (id, body) => ({ id, method: 'POST', url: F.ROUTE, caller: 'owner', body, headers: { 'X-Test-Firmware-Safety': 'on' } });
const concepts = (id, key) => ({ id, method: 'GET', url: `/api/tapestry/graph/list-node-concepts?node=${encodeURIComponent(key)}`, caller: 'owner' });
const read = (id, key) => ({ id, method: 'GET', url: `${READ}?node=${encodeURIComponent(key)}`, caller: 'owner' });
/** The element added to dog, its own membership, then taken out of nostr relay. */
const takeOut = (x, k) => [
  write(`${x}-dog`, 'add-to-concept', { node: k[x], concept: k.DOG, tolerate: true }),
  write(`${x}-out`, 'remove-from-concept', { node: k[x], concept: k.RELAY }),
];
const membership = (x, k) => ({ type: 'HAS_ELEMENT', from: k[`SET_${x}`], to: k[x] });

let takeMemo = null;
function takeRun() {
  if (takeMemo) return takeMemo;
  const { state, k } = graph();
  takeMemo = F.runSeed({
    state,
    firmwareDir: F.sharedFirmware(),
    preload: [FLIP],
    label: 'seed-firmware-take-relationships-',
    requests: [
      ...takeOut('A', k),
      seed('tr5-seed', { take: [k.A] }),
      concepts('tr5-concepts', k.A),
      ...takeOut('B', k),
      seed('tr2-seed', { take: [k.B], takeRelationships: [membership('B', k)] }),
      concepts('tr2-concepts', k.B),
      read('tr2-read', k.B),
      write('C-rename', 'update-node', { node: k.C, name: C_NAME }),
      ...takeOut('C', k),
      seed('tr3-seed', { takeRelationships: [{ type: 'HAS_ELEMENT', from: ADDR.SET_C, to: ADDR.C }] }),
      concepts('tr3-concepts', k.C),
      read('tr3-read', k.C),
      write('own', 'create-element', { concept: k.RELAY, set: k.SET_A, name: OWN_NAME, tolerate: true }),
    ],
  });
  return takeMemo;
}

let refusedMemo = null;
function refusedRun() {
  if (refusedMemo) return refusedMemo;
  const { k, claimTo } = graph();
  const t = takeRun();
  const own = ((t.req('own').body || {}).data || {}).element || {};
  const before = t.state();
  const ownKey = typeof own.tapestryKey === 'string' ? own.tapestryKey : '00000000-0000-4000-8000-0000000000aa';
  refusedMemo = {
    before,
    ownKey,
    a: F.runSeed({
      state: before,
      firmwareDir: F.sharedFirmware(),
      preload: [FLIP],
      label: 'seed-firmware-take-relationships-refused-',
      requests: [
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
        seed('tr4-type', { takeRelationships: [{ type: 'IS_A_SUPERSET_OF', from: k.SET_A, to: k.A }] }),
        seed('tr4-direction', { takeRelationships: [{ type: 'HAS_ELEMENT', from: k.A, to: k.SET_A }] }),
        seed('tr4-end', { takeRelationships: [{ type: 'HAS_ELEMENT', from: k.SET_A, to: ownKey }] }),
        seed('tr4-mixed', { take: [k.A], takeRelationships: [membership('A', k), { type: 'HAS_ELEMENT', from: k.SET_B, to: k.A }] }),
        seed('tr6-claim', { takeRelationships: [{ type: 'REFERENCES', from: k.RELAY, to: claimTo.address }] }),
        seed('tr6-claim-key', { takeRelationships: [{ type: 'REFERENCES', from: k.RELAY, to: claimTo.key }] }),
      ],
    }),
  };
  return refusedMemo;
}

/* ───────────────────────── what an answer must be ───────────────────────── */

/** An answer's body in a line: JSON, or the text of an HTML error page. */
function said(r) {
  if (typeof r.body === 'string') { const m = r.body.match(/<pre>([\s\S]*?)<\/pre>/); return show(m ? m[1] : r.body.slice(0, 200)); }
  return show(r.body).slice(0, 500);
}
/** A write's data for `id`, asserting 200 with success: the case's setup. */
function wrote(a, id, what) {
  const r = a.req(id);
  assert(r.status === 200 && r.body && r.body.success === true, `setup, ${what}: answers 200; got ${r.status} ${said(r)}`);
  return r.body.data || {};
}
/** A seed-firmware call that names takeRelationships answered 200. → problems */
function tookProblems(a, id, what) {
  const r = a.req(id);
  return r.status === 200 && r.body && r.body.success === true ? [] : [`${what}: seed-firmware with takeRelationships answers 200 (${ADR}: seed-firmware gains takeRelationships); got ${r.status} ${said(r)}`];
}
/** The names of the concepts list-node-concepts answers for `id`. */
function conceptNames(a, id) {
  const r = a.req(id);
  assert(r.status === 200 && r.body && r.body.success === true, `list-node-concepts (${id}) answers 200; got ${r.status} ${said(r)}`);
  return ((r.body.data || {}).concepts || []).map((c) => c.name).sort();
}
/** The read's data for `id`, or a problem naming its answer. */
function readOf(a, id, what) {
  const r = a.req(id);
  if (r.status === 200 && r.body && r.body.success === true) return { d: r.body.data || {} };
  return { problem: `${what}: GET ${READ} answers 200 (ADR firmware-safety-switch/0004 § 3a); got ${r.status} ${said(r)}` };
}

/* ───────────────────────── the cases ───────────────────────── */

test('TR1 [ADR 0004 § 5c, Implementation notes "seed-firmware"]: seed-firmware\'s input schema declares takeRelationships, an array of at most 500 objects, each with type, from and to', () => {
  const { a } = refusedRun();
  const ops = ((a.req('list').body || {}).data || {}).operations || [];
  const o = ops.find((x) => x.group === 'lifecycle' && x.name === 'seed-firmware');
  assert(o, `the operations list holds lifecycle seed-firmware; got ${said(a.req('list'))}`);
  const input = (o.inputs || {}).takeRelationships;
  assert(input && input.schema, `${ADR}: seed-firmware declares the input takeRelationships; its inputs are ${show(Object.keys(o.inputs || {}))}`);
  const s = input.schema;
  const items = s.items || {};
  const props = items.properties || {};
  const problems = [];
  if (!(s.type === 'array' && s.maxItems === 500)) problems.push(`an array of at most 500; got ${show({ type: s.type, maxItems: s.maxItems })}`);
  if (items.type !== 'object') problems.push(`each item an object; got ${show(items.type)}`);
  for (const f of ['type', 'from', 'to']) {
    if (!props[f]) problems.push(`each item has ${f}; its properties are ${show(Object.keys(props))}`);
    if (!(Array.isArray(items.required) && items.required.includes(f))) problems.push(`each item requires ${f}; required is ${show(items.required)}`);
  }
  if (input.required === true) problems.push('takeRelationships is optional');
  assert(problems.length === 0, problems.join(NL));
});

test('TR2 [story 4 AC-11; ADR 0004 § 5c]: after B is taken out of nostr relay, seed-firmware { take: [B], takeRelationships: [its membership] } brings the membership back: B is in nostr relay again, and the read lists nothing for it', () => {
  const a = takeRun();
  const { k } = graph();
  wrote(a, 'B-dog', 'add-to-concept of B to dog');
  wrote(a, 'B-out', 'remove-from-concept of B from nostr relay');
  const problems = [...tookProblems(a, 'tr2-seed', 'seed-firmware { take: [B], takeRelationships: [B\'s membership] }')];
  const names = conceptNames(a, 'tr2-concepts');
  if (!names.includes('nostr relay')) problems.push(`B is in nostr relay again (list-node-concepts); its concepts are ${show(names)}`);
  if (!linked(a.state(), k.SET_B, 'HAS_ELEMENT', k.B)) problems.push(`the HAS_ELEMENT from trusted assertion relays to B is there again`);
  const { d, problem } = readOf(a, 'tr2-read', 'the read for B');
  if (problem) problems.push(problem);
  else if (!(d.count === 0 && same(d.first, []))) problems.push(`the read lists nothing for B, its membership back; got ${show(d).slice(0, 500)}`);
  assert(problems.length === 0, problems.join(NL));
});

test('TR3 [story 4 AC-11; ADR 0004 § 5c]: takeRelationships alone, its ends by address, brings C\'s missing membership back and leaves C\'s other kept change, its name, kept', () => {
  const a = takeRun();
  const { k } = graph();
  wrote(a, 'C-rename', 'update-node renaming C');
  wrote(a, 'C-dog', 'add-to-concept of C to dog');
  wrote(a, 'C-out', 'remove-from-concept of C from nostr relay');
  const problems = [...tookProblems(a, 'tr3-seed', 'seed-firmware { takeRelationships: [C\'s membership, by address] }')];
  const names = conceptNames(a, 'tr3-concepts');
  if (!names.includes('nostr relay')) problems.push(`C is in nostr relay again (list-node-concepts); its concepts are ${show(names)}`);
  const st = a.state();
  if (!linked(st, k.SET_C, 'HAS_ELEMENT', k.C)) problems.push('the HAS_ELEMENT from paid nostr relays to C is there again');
  const c = nodeByKey(st, k.C);
  if (!(c && c.props.name === C_NAME)) problems.push(`C keeps its new name, ${show(C_NAME)}: a run without take leaves a kept node kept; got ${show(c && c.props.name)}`);
  const { d, problem } = readOf(a, 'tr3-read', 'the read for C');
  if (problem) problems.push(problem);
  else {
    const kinds = (d.first || []).map((x) => x && x.kind);
    if (!same(kinds, ['node']) || d.relationships !== 0) problems.push(`the read lists C's node item, its name still changed, and no relationship item; got ${show(d).slice(0, 500)}`);
  }
  assert(problems.length === 0, problems.join(NL));
});

test('TR4 [story 4 AC-11; ADR 0004 Implementation notes "seed-firmware"]: a ref naming no relationship the firmware makes is refused not-firmware, input takeRelationships: a wrong type, a wrong direction, an end that isn\'t firmware\'s, or beside a good ref; nothing is written', () => {
  const { a, before, ownKey } = refusedRun();
  const { k } = graph();
  const t = takeRun();
  const own = wrote(t, 'own', `create-element ${OWN_NAME} in profile relays`).element || {};
  assert(own.tapestryKey === ownKey && linked(before, k.SET_A, 'HAS_ELEMENT', ownKey), `setup: the instance's own element is in profile relays, a HAS_ELEMENT firmware doesn't make; got ${show(own)}`);
  const ops = ((a.req('list').body || {}).data || {}).operations || [];
  const decl = ((ops.find((x) => x.group === 'lifecycle' && x.name === 'seed-firmware') || {}).refusals || []).find((r) => r.code === 'not-firmware');
  const status = decl ? decl.status : 400;
  const problems = [];
  for (const [id, what] of [
    ['tr4-type', 'IS_A_SUPERSET_OF from profile relays to A, a type firmware doesn\'t make there'],
    ['tr4-direction', 'HAS_ELEMENT from A to profile relays, the wrong way round'],
    ['tr4-end', `HAS_ELEMENT from profile relays to ${OWN_NAME}, the instance's own element, not firmware's`],
    ['tr4-mixed', 'A\'s membership beside HAS_ELEMENT from trusted assertion relays to A, which firmware doesn\'t make'],
  ]) {
    const r = a.req(id);
    const b = r.body || {};
    if (!(r.status === status && b.code === 'not-firmware' && b.input === 'takeRelationships')) problems.push(`${what}: refused ${status} not-firmware (not-firmware's declared status), input takeRelationships; got ${r.status} ${said(r)}`);
  }
  const after = a.state();
  if (graphOf(after) !== graphOf(before)) problems.push(`the refusals write nothing: the graph and its change entries are as they were (${S.entriesOf(before).length} entries before, ${S.entriesOf(after).length} after)`);
  if (linked(after, k.SET_A, 'HAS_ELEMENT', k.A)) problems.push('A\'s membership is still missing: the good ref beside a wrong one brought nothing back');
  assert(problems.length === 0, problems.join(NL));
});

test('TR5 [guard; ADR 0004 Context "A kept relationship stays out unless takeAll"]: without takeRelationships and takeAll, A\'s missing membership stays missing after seed-firmware { take: [A] }', () => {
  const a = takeRun();
  const { k } = graph();
  wrote(a, 'A-dog', 'add-to-concept of A to dog');
  wrote(a, 'A-out', 'remove-from-concept of A from nostr relay');
  const d = wrote(a, 'tr5-seed', 'seed-firmware { take: [A] }');
  const problems = [];
  const names = conceptNames(a, 'tr5-concepts');
  if (names.includes('nostr relay')) problems.push(`A stays out of nostr relay; its concepts are ${show(names)}`);
  if (linked(a.state(), k.SET_A, 'HAS_ELEMENT', k.A)) problems.push('the HAS_ELEMENT from profile relays to A stays missing');
  const kept = ((d.relationships || {}).kept || []).some((r) => r.type === 'HAS_ELEMENT' && r.from === ADDR.SET_A && r.to === ADDR.A && r.missing === true);
  if (!kept) problems.push(`seed-firmware's answer reports A's membership kept, missing; got ${show((d.relationships || {}).kept).slice(0, 500)}`);
  assert(problems.length === 0, problems.join(NL));
});

test('TR6 [ADR 0004 § 5c, Implementation notes "seed-firmware" (each end a firmware node); review round 1, finding 10]: a ref naming one of firmware\'s b claims is refused not-firmware, input takeRelationships, the header it points to given by address or by tapestryKey; the claim stays as it was', () => {
  const { a, before } = refusedRun();
  const { k, claimTo } = graph();
  const ops = ((a.req('list').body || {}).data || {}).operations || [];
  const decl = ((ops.find((x) => x.group === 'lifecycle' && x.name === 'seed-firmware') || {}).refusals || []).find((r) => r.code === 'not-firmware');
  const status = decl ? decl.status : 400;
  const problems = [];
  for (const [id, what] of [['tr6-claim', `by its address, ${claimTo.address}`], ['tr6-claim-key', 'by its tapestryKey']]) {
    const r = a.req(id);
    const b = r.body || {};
    if (!(r.status === status && b.code === 'not-firmware' && b.input === 'takeRelationships')) problems.push(`nostr relay's b claim, the header it points to ${what}: that header isn't a firmware node, so the ref is refused ${status} not-firmware, input takeRelationships; got ${r.status} ${said(r)}`);
  }
  const claims = (st) => { const h = nodeAt(st, ADDR.RELAY); return h ? st.rels.filter((r) => r.from === h.eid && isClaimLink(r)).length : 0; };
  const after = a.state();
  if (!(claims(before) === 1 && claims(after) === 1 && linked(after, k.RELAY, 'REFERENCES', claimTo.key))) problems.push(`the claim stays as it was, one REFERENCES from nostr relay's header with source b-tag; got ${claims(before)} before and ${claims(after)} after`);
  assert(problems.length === 0, problems.join(NL));
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
