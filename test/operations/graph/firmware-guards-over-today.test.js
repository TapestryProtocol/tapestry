'use strict';
/**
 * Firmware's guards over the graph an existing instance has once its installed-firmware list is written: today's
 * install with lifecycle seed-firmware run on top (seedFirmwareFixtures.seededOverTodayState), and with the reader's
 * load failed (unread). Its own suite, run by test/operations.test.js.
 *   Story:  engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md (AC3, AC5)
 *   ADR:    engineering-team/decisions/graph-operations-first-slice/0110-firmware-made-from-the-installed-list.md
 *   Review: engineering-team/reviews/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md
 *           (findings 1, 2 and 7)
 *
 * Stack-free: the real catalog in test/helpers/operationsHarness.js through the cypher engine, the owner calling over
 * HTTP, with an empty firmware folder, so what is firmware's comes from the list alone.
 *
 *   FG1  each of firmware's 88 elements, an element of a concept of the owner's too, can't be taken out of its firmware
 *        concept: 76 refused firmware-membership, naming the list, and 12 made-elsewhere, as before the list
 *   FG2  the links today's install makes from a firmware concept's superset to a curator's superset, for each community
 *        reference, are refused firmware-link, listed and unread; the owner's own link to that superset goes
 *   FG3  with the load failed (unread), remove-from-concept, unlink-set and link-set refuse what may be firmware's, in
 *        their own words, which end with firmware safety's line (firmware-safety-switch #2, ADR
 *        firmware-safety-switch/0002 § 5)
 */

const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');
const H = require('../../helpers/firmwareListGraph');

const { assert, show } = S;
const { test, run } = S.makeSuite('operations: firmware\'s guards over today\'s install with a list, and unread');
const { TA, LIST, R_MSG } = H;
const NAMES_LIST = `the installed-firmware list (${LIST})`;
/** The line each firmware lock ends with while firmware safety is on (ADR firmware-safety-switch/0002 § 2), written out. */
const SAFETY_LINE = "Only the owner can open firmware's own items, by turning firmware safety off.";
const copy = (x) => JSON.parse(JSON.stringify(x));
const post = (id, name, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller: 'owner', body });
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
const keyAt = (st, uuid) => { const n = nodeAt(st, uuid); assert(n, `the state holds a node at ${uuid}`); return n.props.tapestryKey; };
const outOf = (st, n, type) => st.rels.filter((r) => r.from === n.eid && r.type === type).map((r) => st.nodes.find((x) => x.eid === r.to)).filter(Boolean);
const linked = (st, from, type, to) => { const a = nodeAt(st, from); const b = nodeAt(st, to); return !!a && !!b && st.rels.some((r) => r.from === a.eid && r.type === type && r.to === b.eid); };
const UNREAD = { graphFailures: { failReads: { times: 1 } }, firmwareLoad: 'through-graph' };

/** seededOverTodayState, with a concept of the owner's, gadget, made by graph create-concept. → { state, gadget } */
let BASE = null;
async function base() {
  if (BASE) return BASE;
  const seeded = await F.seededOverTodayState();
  assert(nodeAt(seeded, LIST), 'seed-firmware left its installed-firmware list over today\'s install');
  const a = H.opsRun({ state: seeded, label: 'fg-gadget-', requests: [post('gadget', 'create-concept', { name: 'gadget' })] });
  const r = a.req('gadget');
  assert(r.status === 200, `create-concept gadget answers 200; got ${r.status} ${show(r.body).slice(0, 400)}`);
  const state = a.state();
  BASE = { state, gadget: `39998:${TA}:gadget` };
  return BASE;
}

// ── FG1: firmware's memberships over today's install (review finding 1) ──

test('FG1 [AC3; review finding 1]: each of firmware\'s 88 elements, also in the owner\'s gadget, is refused leaving its firmware concept: 76 firmware-membership naming the list, 12 made-elsewhere; none goes', async () => {
  const { state, gadget } = await base();
  const target = await F.buildTarget(F.sharedFirmware());
  const elements = target.nodes.filter((n) => n.role === 'element');
  assert(elements.length === 88, `firmware 1.0.0 has 88 elements; got ${elements.length}`);
  // Each joins gadget's superset in the state itself, so last-concept doesn't answer first: add-to-concept refuses
  // a graph rule's item, and the guard under test is remove-from-concept's.
  const st = copy(state);
  if (!Number.isInteger(st.nextEid)) st.nextEid = 1 + Math.max(0, ...st.nodes.map((n) => n.eid), ...st.rels.map((r) => r.eid));
  const gadgetSup = outOf(st, nodeAt(st, gadget), 'IS_THE_CONCEPT_FOR')[0];
  assert(gadgetSup, 'gadget has its superset');
  const requests = [];
  for (const [i, e] of elements.entries()) {
    const n = nodeAt(st, e.address);
    assert(n, `the state holds ${e.address}`);
    st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: gadgetSup.eid, to: n.eid, props: {} });
    requests.push(post(`out-${i}`, 'remove-from-concept', { node: n.props.tapestryKey, concept: keyAt(st, `39998:${TA}:${e.concept}`) }));
  }
  const a = H.opsRun({ state: st, label: 'fg1-', requests });
  const codes = {};
  const went = [];
  for (const [i, e] of elements.entries()) {
    const r = a.req(`out-${i}`);
    if (r.status === 200) { went.push(e.address); continue; }
    const code = `${r.status} ${r.body && r.body.code}`;
    codes[code] = (codes[code] || 0) + 1;
    if (r.body && r.body.code === 'firmware-membership') {
      assert(String(r.body.error).includes(NAMES_LIST), `${e.address}'s refusal names ${NAMES_LIST}; got ${String(r.body.error).slice(0, 300)}`);
    }
  }
  assert(!went.length, `no firmware element leaves its firmware concept; ${went.length} did: ${show(went.slice(0, 12))}`);
  assert(codes['409 firmware-membership'] === 76 && codes['409 made-elsewhere'] === 12 && Object.keys(codes).length === 2,
    `76 firmware-membership and 12 made-elsewhere, as before the list; got ${show(codes)}`);
  const after = a.state();
  const memberships = (x) => x.rels.filter((r) => r.type === 'HAS_ELEMENT').length;
  assert(memberships(after) === memberships(st), `no membership went; got ${memberships(st) - memberships(after)} fewer`);
});

// ── FG2: the links to the curators' supersets (review finding 2) ──

/**
 * BASE with, for each community reference the list holds (installedFirmware.references), the curator's superset at the
 * address today's install gives it (39999:<curator>:<d>-superset) and the link from the referring firmware concept's
 * superset to it, as today's install's community-reference pass wires them; and one link of the owner's, from gadget's
 * superset to the first. → { state, links: [{ parent, set }], own: { parent, set } } (addresses)
 */
let WITH_LINKS = null;
async function withLinks() {
  if (WITH_LINKS) return WITH_LINKS;
  const { state: s0 } = await base();
  const st = copy(s0);
  if (!Number.isInteger(st.nextEid)) st.nextEid = 1 + Math.max(0, ...st.nodes.map((n) => n.eid), ...st.rels.map((r) => r.eid));
  const add = (labels, props) => { const n = { eid: st.nextEid++, labels, props }; st.nodes.push(n); return n; };
  const link = (from, type, to) => st.rels.push({ eid: st.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  const links = [];
  for (const r of st.rels.filter((x) => x.type === 'REFERENCES')) {
    const header = st.nodes.find((n) => n.eid === r.from);
    const ref = st.nodes.find((n) => n.eid === r.to);
    const [, curator, d] = String(ref.props.uuid).split(':');
    if (curator === TA) continue;
    const sup = outOf(st, header, 'IS_THE_CONCEPT_FOR')[0];
    assert(sup, `${header.props.uuid} has its superset`);
    const address = `39999:${curator}:${d}-superset`;
    const curatorSup = nodeAt(st, address) || add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: address, kind: 39999, pubkey: curator, name: `the superset of ${d}`, created_at: 1763000000, tapestryKey: crypto.randomUUID() });
    link(sup, 'IS_A_SUPERSET_OF', curatorSup);
    links.push({ parent: sup.props.uuid, set: address });
  }
  assert(links.length >= 5, `today's install links a curator's superset for each of firmware 1.0.0's community references; got ${links.length}`);
  const gadgetSup = outOf(st, nodeAt(st, `39998:${TA}:gadget`), 'IS_THE_CONCEPT_FOR')[0];
  link(gadgetSup, 'IS_A_SUPERSET_OF', nodeAt(st, links[0].set));
  // Review round 2, R2-2: a set of another author's that isn't a superset, under gadget's superset and a set of the
  // owner's, so the last-parent guard lets gadget's link go.
  const PEER_SET = `39999:${H.PEER}:things`;
  const peerSet = add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: PEER_SET, kind: 39999, pubkey: H.PEER, name: 'things', created_at: 1763000000, tapestryKey: crypto.randomUUID() });
  link(gadgetSup, 'IS_A_SUPERSET_OF', peerSet);
  const second = add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:my-things`, kind: 39999, pubkey: TA, name: 'my things', created_at: 1763000000, tapestryKey: crypto.randomUUID() });
  link(gadgetSup, 'IS_A_SUPERSET_OF', second);
  link(second, 'IS_A_SUPERSET_OF', peerSet);
  WITH_LINKS = { state: st, links, own: { parent: gadgetSup.props.uuid, set: links[0].set }, peer: { parent: gadgetSup.props.uuid, set: PEER_SET } };
  return WITH_LINKS;
}

test('FG2 [AC3, AC5; review finding 2]: a link from a firmware concept\'s superset to a curator\'s superset is refused firmware-link, naming the list, and unread too; the owner\'s own link to it goes', async () => {
  const { state, links, own, peer } = await withLinks();
  const unlink = (id, l) => post(id, 'unlink-set', { set: keyAt(state, l.set), parent: keyAt(state, l.parent) });
  const a = H.opsRun({ state, label: 'fg2-', requests: [...links.map((l, i) => unlink(`fw-${i}`, l)), unlink('own', own)] });
  for (const [i, l] of links.entries()) {
    const r = a.req(`fw-${i}`);
    assert(r.status === 409 && r.body && r.body.code === 'firmware-link', `${l.parent} → ${l.set} is refused 409 firmware-link; got ${r.status} ${show(r.body).slice(0, 400)}`);
    assert(String(r.body.error).includes(`${NAMES_LIST}, which names the community reference firmware 1.0.0 made this link for`), `the refusal names ${NAMES_LIST} and the community reference; got ${String(r.body.error).slice(0, 400)}`);
    assert(linked(a.state(), l.parent, 'IS_A_SUPERSET_OF', l.set), `${l.parent} → ${l.set} stays`);
  }
  const o = a.req('own');
  assert(o.status === 200 && o.body.data && o.body.data.outcome === 'unlinked', `the owner's link from gadget's superset goes; got ${o.status} ${show(o.body).slice(0, 400)}`);
  assert(!linked(a.state(), own.parent, 'IS_A_SUPERSET_OF', own.set), 'gadget\'s link is gone');

  const u = H.opsRun({ state, label: 'fg2-unread-', ...UNREAD, requests: [unlink('unread', links[1]), unlink('unread-peer', peer)] });
  const p = u.req('unread-peer');
  assert(p.status === 200 && p.body.data && p.body.data.outcome === 'unlinked', `unread, the owner's link to another author's set that isn't a superset goes (review round 2, R2-2); got ${p.status} ${show(p.body).slice(0, 400)}`);
  const r = u.req('unread');
  assert(r.status === 409 && r.body && r.body.code === 'firmware-link', `unread, the link is refused 409 firmware-link; got ${r.status} ${show(r.body).slice(0, 400)}`);
  assert(String(r.body.error).includes(R_MSG) && /may be firmware's own/.test(r.body.error), `unread, the refusal says it may be firmware's, and why; got ${String(r.body.error).slice(0, 400)}`);
  assert(linked(u.state(), links[1].parent, 'IS_A_SUPERSET_OF', links[1].set), 'unread, the link stays');
});

// ── FG3: the unread refusals and their words (review finding 7) ──

test('FG3 [AC5; Decision 5; review finding 7]: unread, remove-from-concept and unlink-set refuse what may be firmware\'s, saying so and why, and link-set refuses firmware-prunes; nothing changes', async () => {
  const { state, keys: k, at } = await H.fw();
  const one = (id, name, body) => H.opsRun({ state, firmwareList: false, label: `fg3-${id}-`, ...UNREAD, requests: [post(id, name, body)] });
  const cases = [
    ['member', 'remove-from-concept', { node: k.ROVER, concept: k.H_DOG }, 'firmware-membership'],
    ['link', 'unlink-set', { set: k.WORKING, parent: k.S_DOG }, 'firmware-link'],
    ['prunes', 'link-set', { parent: k.S_DOG, set: k.HERDING }, 'firmware-prunes'],
  ];
  for (const [id, name, body, code] of cases) {
    const a = one(id, name, body);
    const r = a.req(id);
    assert(r.status === 409 && r.body && r.body.code === code, `${name}, unread: 409 ${code}; got ${r.status} ${show(r.body).slice(0, 400)}`);
    if (code !== 'firmware-prunes') {
      const e = String(r.body.error);
      // firmware-safety-switch #2 (ADR firmware-safety-switch/0002 § 5): with safety on, the default, the lock's words
      // end with the line on how firmware opens, after "Nothing changed.".
      assert(/may be firmware's own/.test(e) && e.includes(R_MSG) && e.endsWith(`Nothing changed. ${SAFETY_LINE}`) && !e.includes(NAMES_LIST), `${name}, unread: it may be firmware's own, the reader's words, nothing changed, the safety line, and no list named; got ${e.slice(0, 500)}`);
    }
    const st = a.state();
    assert(st.rels.length === state.rels.length && st.nodes.length === state.nodes.length, `${name}, unread: nothing changed`);
  }
  assert(linked(state, at.S_DOG, 'HAS_ELEMENT', at.ROVER), 'ROVER is an element of dog\'s superset in FW');
});

/**
 * The check wire is off here (ADR check-wire/0001): on the old install's graph word's class thread reaches no other
 * concept, so it refuses the create-concept these cases start from. They test what comes after it.
 */
async function runUnchecked() {
  const saved = process.env.CHECK_WIRE;
  process.env.CHECK_WIRE = 'off';
  try { return await run(); } finally { if (saved === undefined) delete process.env.CHECK_WIRE; else process.env.CHECK_WIRE = saved; }
}

if (require.main === module) runUnchecked().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runUnchecked };
