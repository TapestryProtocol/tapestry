'use strict';
/**
 * firmware-safety-switch #2: the graph operations' four firmware locks follow the owner's firmware safety switch; the
 * three reads that predict them match; a few load-bearing changes still need acceptBreaking; a firmware delete says the
 * next install puts it back; and what stays guarded stays guarded.
 *
 * Story: engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md (AC-1, AC-3, AC-5 to AC-11)
 * ADR:   engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md (§ 2 to § 6)
 * Plan:  engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.test-plan.md
 * The switch itself, its routes and who may flip it are test/firmware-safety-switch.test.js.
 *
 * Stack-free: the real catalog in test/helpers/operationsHarness.js over the cypher engine. Each run gets a settings
 * file of its own (TAPESTRY_SETTINGS_PATH), which holds the admin and, by the run's mode, the owner's choice:
 *   absent      no firmwareSafety (safety on, by default)
 *   on          firmwareSafety: { on: true }
 *   off         firmwareSafety: { on: false }
 *   unreadable  a file that doesn't parse (safety on, failing safe)
 * A run that flips the switch between calls preloads test/helpers/firmwareSafetyFlip.js, which rewrites that file
 * just before a request carrying the header X-Test-Firmware-Safety is sent, as PUT /api/firmware-safety would.
 *
 * Graphs:
 *   FW       test/helpers/firmwareListGraph.js fw(): firmware's dog (listed: H_DOG, S_DOG, WORKING, HERDING, GUARD,
 *            ROVER, LASSIE, FIDO), the owner's toy and pet, MY_DOGS and REX; the kernel's headers are placeholders.
 *   SEEDED   test/helpers/seedFirmwareFixtures.js seededState(): lifecycle seed-firmware's whole firmware, with the
 *            17 kernel concepts, the 14 relationship types, the set-link nodes, the graph rules and the two sets.
 *   GADGET   SEEDED with two concepts made by create-concept, gadget and widget, gadget given the property coat by
 *            add-property, and then gadget's header and superset named by the installed-firmware list: a firmware
 *            concept with a property node, which SEEDED has none of (FW's property concept has no schema, so
 *            add-property refuses no-schema there).
 *
 * Cases:
 *   FS1-FS3  the helper, src/operations/catalog/graph/_firmwareSafety.js, in a child: its line and LOAD_BEARING; it reads
 *            the switch fresh at every call; lockRefusal's words, code and input; a PUT through the route's handler
 *            reaches the next call
 *   L1       safety on, absent or unreadable: every lock site refuses with today's code, 409, its words ending with the
 *            line once; nothing changes (AC-1)
 *   L2       safety on: the reads answer as today (AC-1, AC-6)
 *   L3       safety off: the owner, an admin and the instance itself each make the writes the four locks stopped, and
 *            each keeps its change entry (AC-5)
 *   L4       the switch flipped between calls of one run: on refuses, off goes through, on refuses again, the edits
 *            kept, the item refused in its edited state, for every caller (AC-3, AC-10)
 *   L5       update-node writes firmware's element in place: a section only its json tag holds changes there, recorded
 *            as for an own node; one kept beside stays beside; a rename; a set link's node (ADR § 2)
 *   L6       safety off: the reads report what the writes take; the facts stay (AC-6)
 *   L7       what stays guarded answers exactly the same, safety on or off (AC-7)
 *   L8       the load-bearing few: refused load-bearing with safety off, through with acceptBreaking, firmware's lock
 *            first with safety on; moving a relationship type needs no acceptance (AC-8)
 *   L9       a firmware delete's note; an own delete's note unchanged; no answer says anything of safety (AC-9)
 *   L10      the declarations: the four codes' when, load-bearing and acceptBreaking (AC-11)
 *
 * Review round 1 (engineering-team/reviews/firmware-safety-switch/2-safety-switch-and-firmware-guards.md) added:
 *   L1e      finding 3: with safety on, the installed-firmware list still counts as a use (ADR Amendment 2, item 1)
 *   L5d, L6d, L6e, L6f, L9e
 *            finding 4: what only safety off does, which no case pinned: an opened change's letter (deviation 3);
 *            describe-section on a set link's node, on an opened section, and on JSON it can't read (deviation 4); a
 *            firmware delete's dry run (deviation 1)
 *
 * Story firmware-safety-switch #3 (story 3-explorer-switch-and-firmware-controls.md AC-7; ADR
 * firmware-safety-switch/0003 § 6 "CH341" and "Amending ADR 0002"; its plan's last section) adds:
 *   L11a-L11c the three delete answers carry `firmware`, a boolean, in the dry run and in the delete: true for firmware's
 *            own element (FIDO), set (GUARD) and concept (list, outside KERNEL.slugs), none of them load-bearing; false
 *            for the owner's own (REX, PLUSH, widget). Every request carries X-Test-Firmware-Safety: off.
 *   L11d     delete-node's, delete-set's and delete-concept's result schemas declare firmware, a required boolean
 *
 * Story 3's review round 1 (engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md)
 * added, for finding 13 (its bite checks B7 and B8 broke these values and nothing failed):
 *   L11e-L11g a repeat delete answers already-gone with firmware (ADR 0003 Amendment 1, item 3): true for L11a's to
 *            L11c's firmware items (FIDO, GUARD, list), false for the owner's (REX, PLUSH, widget)
 *   L11h-L11j a blocked dry run answers firmware: true for firmware's element (FIDO), set (HERDING) and concept (dog), none
 *            of them load-bearing; false for the owner's (REX, SOFT, toy). L11h's graph is FW with FIDO and REX each
 *            holding BALL (holding()), since no element of FW or SEEDED holds another node.
 *            Every request carries X-Test-Firmware-Safety: off.
 *
 * EXPECTED NOW (story 3, pre-implementation): L11a to L11c fail on their first answer, which is 200 with the outcome
 * the case expects and no firmware key ("its answer carries firmware: true ...; got no firmware key"); L11d fails
 * because none of the three result schemas declares firmware. Every case before L11 passes, as it did after story 2.
 * EXPECTED NOW (story 3, review round 1): every case passes, L11e to L11j included, since the server already answers
 * these values; each fails when the value it pins is set to the other boolean, as B7 and B8 did.
 *
 * Story firmware-safety-switch #4 (story 4-load-bearing-confirm-and-restore.md AC-1 to AC-3, AC-5, AC-6; ADR
 * firmware-safety-switch/0004 § 1a, § 2a and Implementation notes "Server"; its plan's "Names this plan fixes" and
 * section "firmware-safety-locks.test.js: L12") adds, every request with X-Test-Firmware-Safety: off but L12e's:
 *   L12a     each load-bearing refusal names its case, loadBearing: delete-concept of tapestry, dry run and delete
 *            ('concept'); update-concept of tapestry's slug ('concept-slug'); delete-node of references, dry run and
 *            delete ('relationship-type'); delete-set of the general-purpose relays set ('relays-set') and of the fields
 *            set ('fields-set'), dry run and delete; update-node of authors' alias ('relationship-type', fields
 *            ['alias']). Each 409, input acceptBreaking; SEEDED unchanged
 *   L12b     update-node's fields names every load-bearing field the save changes, in the order slug, alias, category,
 *            whatever order the request gives; a value equal to the one held is left out; the message names each
 *   L12c     with acceptBreaking: true the three deletes' dry runs answer 200, would-delete with loadBearing, and the
 *            deletes answer deleted with the same loadBearing. SEEDED has no kernel concept whose delete would go and
 *            its relays set holds four relays, so this runs over SEEDED-LB: SEEDED with graph-rule's twelve rules (and
 *            their tags) taken out and the relays set's four memberships taken out. graph-rule is then the kernel
 *            concept; references, the fields set and the relays set are as in SEEDED. A blocked accepted dry run
 *            (json-schema's concept in SEEDED-LB, the relays set in SEEDED) carries no loadBearing key
 *   L12d     no loadBearing key, with acceptBreaking or without it: firmware's own element (FIDO) and set (GUARD) in FW,
 *            firmware's concept list (SEEDED-LB with acceptBreaking; GADGET without, L11c's run), the owner's own (REX,
 *            PLUSH, widget), and a description change to a kernel relationship type (L8's run)
 *   L12e     with safety on, the lock refuses first: L1a's load-bearing writes answer their lock codes with no
 *            loadBearing and no fields key (a guard)
 *   L12f     delete-concept's, delete-node's and delete-set's result schemas declare loadBearing: an optional string
 *            whose enum is exactly the four delete cases
 *
 * EXPECTED NOW (story 4, pre-implementation): L12a and L12b fail on their first refusal, which is 409 load-bearing
 * with no loadBearing key ("the refusal names its case, loadBearing: ...; got no loadBearing key"); L12c fails on its
 * first accepted dry run, 200 would-delete with no loadBearing key; L12f fails because no result schema declares
 * loadBearing. L12d and L12e pass now, as guards. Every case before L12 passes, as it did after story 3.
 *
 * Nothing here signs, writes a key, reaches a stack or reads the live instance.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const H = require('../../helpers/firmwareListGraph');
const F = require('../../helpers/seedFirmwareFixtures');
const M = require('../../helpers/membershipGraph');
const CT = require('../../helpers/classThreadSeed');
const P = require('../../helpers/protectedGraph');

const { assert, show, NL } = S;
const { test, run } = S.makeSuite('operations: firmware\'s locks follow the firmware safety switch (firmware-safety-switch #2)');
const ROOT = path.resolve(__dirname, '../../..');
const FLIP = path.join(ROOT, 'test/helpers/firmwareSafetyFlip.js');
const TA = H.TA;

// ADR firmware-safety-switch/0002, word for word.
const SAFETY_LINE = "Only the owner can open firmware's own items, by turning firmware safety off.";
const FW_NOTE = "It is one of firmware's own, so the next firmware install puts it back.";
const LOCK_CODES = ['firmware-concept', 'firmware-membership', 'firmware-link', 'firmware-node'];
const LOAD_BEARING_OPS = ['delete-concept', 'update-concept', 'update-node', 'delete-node', 'delete-set'];
const CALLERS = ['owner', 'admin', 'local'];

/* ───────────────────────── reading a state ───────────────────────── */

const copy = (x) => JSON.parse(JSON.stringify(x));
const isTag = (n) => n.labels.includes('NostrEventTag');
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && !isTag(n)) || null;
const nodeByKey = (st, key) => st.nodes.find((n) => n.props && n.props.tapestryKey === key && !isTag(n)) || null;
const byPrefix = (st, prefix) => st.nodes.find((n) => n.props && typeof n.props.uuid === 'string' && n.props.uuid.startsWith(prefix) && !isTag(n)) || null;
const keyAt = (st, uuid) => { const n = nodeAt(st, uuid) || byPrefix(st, uuid); assert(n, `the graph holds a node at ${uuid}`); return n.props.tapestryKey; };
const outOf = (st, n, type) => st.rels.filter((r) => r.from === n.eid && r.type === type).map((r) => st.nodes.find((x) => x.eid === r.to)).filter(Boolean);
const tagsOf = (st, n) => outOf(st, n, 'HAS_TAG').map((t) => t.props);
const jsonOf = (st, n) => { const t = tagsOf(st, n).find((x) => x.type === 'json'); try { return t ? JSON.parse(t.value) : null; } catch { return null; } };
const ownSections = (n) => { const v = n && n.props.tapestryOwnSections; if (typeof v !== 'string') return v || null; try { return JSON.parse(v); } catch { return null; } };
const linked = (st, fromKey, type, toKey) => { const a = nodeByKey(st, fromKey); const b = nodeByKey(st, toKey); return !!a && !!b && st.rels.some((r) => r.from === a.eid && r.type === type && r.to === b.eid); };
const graphOf = (st) => JSON.stringify({ nodes: st.nodes, rels: st.rels });
/** The change entries the graph operations recorded (SEEDED starts with lifecycle seed-firmware's own). */
const entries = (st) => S.entriesOf(st).filter((e) => typeof e.operation === 'string' && e.operation.startsWith('graph '));
const entriesFor = (st, name) => entries(st).filter((e) => e.operation === `graph ${name}`);

/* ───────────────────────── runs ───────────────────────── */

/** A settings file of the run's own: the admin, and the owner's choice by mode. */
function settingsFile(mode) {
  const d = S.tmp('firmware-safety-settings-');
  const f = path.join(d, 'settings.json');
  const o = { adminPubkeys: [S.ADMIN] };
  if (mode === 'on') o.firmwareSafety = { on: true };
  else if (mode === 'off') o.firmwareSafety = { on: false };
  else if (mode !== 'absent' && mode !== 'unreadable') throw new Error(`unknown mode ${mode}`);
  fs.writeFileSync(f, mode === 'unreadable' ? '{"adminPubkeys": ["' + S.ADMIN + '"], "firmwareSafety": {"on": fal' : JSON.stringify(o, null, 2) + NL);
  return f;
}
/** One harness run over a state (graph fake on the cypher engine), safety set by `mode`. */
function runOps(state, requests, { mode = 'absent', flip = false, label = 'firmware-safety-', ...rest } = {}) {
  return H.opsRun({ state, requests, label, preload: flip ? [FLIP] : null, env: { TAPESTRY_SETTINGS_PATH: settingsFile(mode) }, ...rest });
}
/** One harness run over a state file of a suite's own fixture (the default graph fake), safety set by `mode`. */
function runFile(file, requests, { mode = 'absent', flip = false, firmwareList } = {}) {
  const dir = path.dirname(file);
  const env = S.childEnv(dir);
  env.TAPESTRY_SETTINGS_PATH = settingsFile(mode);
  const spec = { scenarios: [{ graphFake: { stateFile: file }, requests }] };
  if (firmwareList !== undefined) spec.firmwareList = firmwareList;
  if (flip) spec.preload = [FLIP];
  return { ...S.answered(S.runHarness(spec, { dir, env })), state: () => S.readState(file) };
}
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };

const post = (id, name, body, caller = 'owner', safety = null) => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller, body, ...(safety ? { headers: { 'X-Test-Firmware-Safety': safety } } : {}) });
const get = (id, name, query, caller = 'owner') => ({ id, method: 'GET', url: `/api/tapestry/graph/${name}?${new URLSearchParams(query).toString()}`, caller });
const LIST = { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' };

/* ───────────────────────── what an answer must be ───────────────────────── */

/** A lock's refusal with safety on: today's code and status, today's words, then the line once. → problems */
function lockProblems(a, id, code) {
  const r = a.req(id);
  if (!(r.status === 409 && r.body && r.body.code === code)) return [`${id}: expected 409 ${code}; got ${r.status} ${show(r.body).slice(0, 300)}`];
  const e = String(r.body.error);
  if (!e.endsWith(` ${SAFETY_LINE}`)) return [`${id}: its words must end with " ${SAFETY_LINE}"; they end ${show(e.slice(-200))}`];
  const today = e.slice(0, -(SAFETY_LINE.length + 1));
  const problems = [];
  if (/safety/i.test(today)) problems.push(`${id}: the line comes once, after today's words; got ${show(e)}`);
  if (today.length < 20 || !/[.)]$/.test(today)) problems.push(`${id}: today's words, a sentence, come first; got ${show(today)}`);
  return problems;
}
function okProblems(a, id) {
  const r = a.req(id);
  return r.status === 200 && r.body && r.body.success === true ? [] : [`${id}: expected 200; got ${r.status} ${show(r.body).slice(0, 400)}`];
}
const data = (a, id) => (a.req(id).body || {}).data || {};
function check(problems) { assert(problems.length === 0, problems.join(NL)); }

/* ───────────────────────── the graphs ───────────────────────── */

const fw = once(async () => {
  const { state, keys: k, at } = await H.fw();
  return { state, k: { ...k, WORD: keyAt(state, `39998:${TA}:word`) }, at };
});

const seeded = once(async () => {
  const st = F.seededState();
  const sk = {
    IMAGE: keyAt(st, `39998:${TA}:image`),
    LIST_C: keyAt(st, `39998:${TA}:list`),
    NOSTR_USER: keyAt(st, `39998:${TA}:nostr-user`),
    DOG_BREED: keyAt(st, `39998:${TA}:dog-breed`),
    TAPESTRY: keyAt(st, `39998:${TA}:tapestry`),
    GRAPH_RULE: keyAt(st, `39998:${TA}:graph-rule`),
    RT: keyAt(st, `39998:${TA}:relationship-type`),
    REL: keyAt(st, `39998:${TA}:relationship`),
    REFERENCES: keyAt(st, `39999:${TA}:references-`),
    AUTHORS: keyAt(st, `39999:${TA}:authors-`),
    HAS_TAG: keyAt(st, `39999:${TA}:has-tag-`),
    RULE: keyAt(st, `39999:${TA}:class-thread-acyclic-`),
    NOSTR_SET: keyAt(st, `39999:${TA}:the-set-of-relationship-types-for-nostr`),
    CORE_SET: keyAt(st, `39999:${TA}:the-set-of-relationship-types-for-core-nodes`),
    FIELDS: keyAt(st, `39999:${TA}:the-set-of-neo4j-properties-that-are-also-fields`),
    GPR: keyAt(st, `39999:${TA}:the-set-of-general-purpose-relays`),
  };
  const relSup = nodeAt(st, `39999:${TA}:relationship-superset`);
  assert(relSup, 'SEEDED holds the relationship concept\'s superset');
  const link = outOf(st, relSup, 'HAS_ELEMENT').find((n) => tagsOf(st, n).some((t) => t.type === 'nodeFrom'));
  assert(link, 'SEEDED holds a node firmware installed for one of its set links');
  sk.SETLINK = link.props.tapestryKey;
  return { state: st, sk };
});

/** The installed-firmware list in `st` names `addresses` too. */
function relist(st, addresses) {
  const list = nodeAt(st, H.LIST);
  assert(list, `the graph holds the installed-firmware list ${H.LIST}`);
  const tag = outOf(st, list, 'HAS_TAG').find((t) => t.props.type === 'json');
  const json = JSON.parse(tag.props.value);
  for (const a of addresses) json.graph.nodes.push({ slug: a, uuid: a, name: a });
  tag.props.value = JSON.stringify(json);
}
/** The installed-firmware list in `st` no longer names `addresses`. → { json, dropped }: the list's JSON now, and how many entries went */
function unlist(st, addresses) {
  const list = nodeAt(st, H.LIST);
  assert(list, `the graph holds the installed-firmware list ${H.LIST}`);
  const tag = outOf(st, list, 'HAS_TAG').find((t) => t.props.type === 'json');
  const json = JSON.parse(tag.props.value);
  const drop = new Set(addresses);
  const before = json.graph.nodes.length;
  json.graph.nodes = json.graph.nodes.filter((n) => !drop.has(n.uuid) && !drop.has(n.slug));
  tag.props.value = JSON.stringify(json);
  return { json, dropped: before - json.graph.nodes.length };
}

const gadget = once(async () => {
  const { state } = await seeded();
  const a = runOps(state, [post('gadget', 'create-concept', { name: 'gadget' }), post('widget', 'create-concept', { name: 'widget' })], { label: 'firmware-safety-gadget-' });
  for (const id of ['gadget', 'widget']) assert(a.req(id).status === 200, `building GADGET: create-concept ${id} answered ${a.req(id).status} ${show(a.req(id).body).slice(0, 300)}`);
  const st1 = a.state();
  const G = data(a, 'gadget').concept.conceptHeader;
  const W = data(a, 'widget').concept.conceptHeader;
  const WS = data(a, 'widget').concept.nodes.superset;
  const b = runOps(st1, [post('coat', 'add-property', { concept: G, name: 'coat', type: 'string' })], { label: 'firmware-safety-gadget-coat-' });
  assert(b.req('coat').status === 200, `building GADGET: add-property coat answered ${b.req('coat').status} ${show(b.req('coat').body).slice(0, 300)}`);
  const st2 = copy(b.state());
  const coat = st2.nodes.find((n) => n.labels.includes('Property') && (n.props.name === 'coat' || n.props.tapestryValue === 'coat'));
  assert(coat, 'building GADGET: the property coat has a node');
  const header = nodeByKey(st2, G);
  const sup = outOf(st2, header, 'IS_THE_CONCEPT_FOR')[0];
  relist(st2, [header.props.uuid, sup.props.uuid]);
  return { state: st2, k: { GADGET: G, WIDGET: W, WIDGET_SET: WS, COAT: coat.props.tapestryKey } };
});

/* ───────────────────────── the lock sites ───────────────────────── */

/** Each request reaches one lock on FW, and the code it refuses with while safety is on. */
function fwLocks(k) {
  return [
    [post('uc', 'update-concept', { concept: k.H_DOG, description: 'Dogs, edited.' }), 'firmware-concept'],
    [post('dc', 'delete-concept', { concept: k.H_DOG }), 'firmware-concept'],
    [post('dc-dry', 'delete-concept', { concept: k.H_DOG, dryRun: true }), 'firmware-concept'],
    [post('declare', 'declare-shared', { concept: k.H_DOG }), 'firmware-concept'],
    [post('defer', 'defer-sharing', { concept: k.H_DOG }), 'firmware-concept'],
    [post('wire', 'wire-to-shared', { concept: k.H_DOG, target: `39998:${H.PEER}:dog` }), 'firmware-concept'],
    [post('move', 'move-element', { node: k.ROVER, from: k.S_DOG, to: k.WORKING }), 'firmware-membership'],
    [post('remove-listed', 'remove-from-concept', { node: k.LASSIE, concept: k.H_DOG }), 'firmware-membership'],
    [post('remove-kept', 'remove-from-concept', { node: k.FIDO, concept: k.H_DOG }), 'firmware-membership'],
    [post('unlink-listed', 'unlink-set', { set: k.WORKING, parent: k.S_DOG }), 'firmware-link'],
    [post('unlink-kept', 'unlink-set', { set: k.GUARD, parent: k.WORKING }), 'firmware-link'],
    [post('rename', 'update-node', { node: k.ROVER, name: 'Rover two' }), 'firmware-node'],
    [post('fields', 'update-node', { node: k.ROVER, concept: k.H_DOG, fields: { description: 'A dog, edited.' } }), 'firmware-node'],
    [post('delnode', 'delete-node', { node: k.FIDO }), 'firmware-node'],
    [post('delnode-dry', 'delete-node', { node: k.FIDO, dryRun: true }), 'firmware-node'],
    [post('delset', 'delete-set', { set: k.GUARD }), 'firmware-node'],
    [post('delset-dry', 'delete-set', { set: k.GUARD, dryRun: true }), 'firmware-node'],
  ];
}
const IMAGE_SCHEMA = { type: 'object', properties: { image: { type: 'object', properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' } } } } };
function seededLocks(sk) {
  return [
    [post('addprop', 'add-property', { concept: sk.IMAGE, name: 'coat', type: 'string' }), 'firmware-concept'],
    [post('setschema', 'set-schema', { concept: sk.IMAGE, schema: IMAGE_SCHEMA }), 'firmware-concept'],
    [post('setlink-rename', 'update-node', { node: sk.SETLINK, name: 'renamed link' }), 'firmware-node'],
  ];
}
/** The load-bearing writes, each with acceptBreaking: while safety is on, the lock refuses them first. */
function seededLoadBearingOn(sk) {
  return [
    [post('lb-dc-acc', 'delete-concept', { concept: sk.TAPESTRY, acceptBreaking: true }), 'firmware-concept'],
    [post('lb-uc-acc', 'update-concept', { concept: sk.TAPESTRY, slug: 'tapestry-x', acceptBreaking: true }), 'firmware-concept'],
    [post('lb-un-acc', 'update-node', { node: sk.AUTHORS, concept: sk.RT, fields: { alias: 'WROTE' }, acceptBreaking: true }), 'firmware-node'],
    [post('lb-dn-acc', 'delete-node', { node: sk.REFERENCES, acceptBreaking: true }), 'firmware-node'],
    [post('lb-ds-acc', 'delete-set', { set: sk.GPR, acceptBreaking: true }), 'firmware-node'],
    [post('lb-uc', 'update-concept', { concept: sk.TAPESTRY, slug: 'tapestry-x' }), 'firmware-concept'],
    [post('lb-dn', 'delete-node', { node: sk.REFERENCES }), 'firmware-node'],
  ];
}
function gadgetLocks(k) {
  return [
    [post('gp-add', 'add-property', { concept: k.GADGET, name: 'size', type: 'string' }), 'firmware-concept'],
    [post('gp-update', 'update-property', { property: k.COAT, type: 'number' }), 'firmware-concept'],
    [post('gp-enumerate', 'enumerate', { property: k.COAT, source: k.WIDGET_SET }), 'firmware-concept'],
    [post('gp-unenumerate', 'unenumerate', { property: k.COAT }), 'firmware-concept'],
    [post('gp-remove', 'remove-property', { property: k.COAT }), 'firmware-concept'],
  ];
}
/** The reads, first in a run, over FW as it was built. */
function fwReads(k) {
  return [
    get('r-moves', 'list-element-moves', { node: k.ROVER }),
    get('r-links', 'list-set-links', { concept: k.H_DOG }),
    get('r-section', 'describe-section', { node: k.ROVER, concept: k.H_DOG }),
    get('r-concept', 'describe-concept', { concept: k.H_DOG }),
    get('r-node', 'describe-node', { node: k.ROVER }),
    get('r-concepts', 'list-concepts', {}),
  ];
}

const fwOn = {};
const seededOn = {};
const gadgetOn = {};
for (const mode of ['absent', 'on', 'unreadable']) {
  fwOn[mode] = once(async () => {
    const { state, k } = await fw();
    const reqs = [...fwReads(k), ...fwLocks(k).map(([q]) => q), ...(mode === 'absent' ? [LIST] : [])];
    return runOps(state, reqs, { mode, label: `firmware-safety-fw-${mode}-` });
  });
  seededOn[mode] = once(async () => {
    const { state, sk } = await seeded();
    const reqs = [...seededLocks(sk), ...(mode === 'unreadable' ? [] : seededLoadBearingOn(sk))].map(([q]) => q);
    return runOps(state, reqs, { mode, label: `firmware-safety-seeded-${mode}-` });
  });
  gadgetOn[mode] = once(async () => {
    const { state, k } = await gadget();
    return runOps(state, gadgetLocks(k).map(([q]) => q), { mode, label: `firmware-safety-gadget-${mode}-` });
  });
}

/* ───────────────────────── FS — the helper ───────────────────────── */

const helperChild = once(() => {
  const dir = S.tmp('firmware-safety-helper-');
  const file = path.join(dir, 'settings.json');
  return H.inChild(async (ctx, args) => {
    const out = {};
    const write = (c) => { if (c === null) { try { fs.rmSync(args.file, { force: true }); } catch { /* none */ } } else fs.writeFileSync(args.file, c); };
    try {
      const FS = ctx.req('src/operations/catalog/graph/_firmwareSafety.js');
      out.line = FS.SAFETY_LINE;
      out.lb = FS.LOAD_BEARING ? { code: FS.LOAD_BEARING.code, status: FS.LOAD_BEARING.status, when: FS.LOAD_BEARING.when } : null;
      out.locked = [];
      for (const c of args.files) { write(c); out.locked.push(FS.firmwareLocked()); }
      const r = FS.lockRefusal('firmware-node', 'rover is one of firmware\'s own elements. Nothing changed.', { input: 'node' });
      out.refusal = { isRefusal: r && r.isRefusal === true, code: r && r.code, message: r && r.message, input: r && r.extra && r.extra.input };
      write(JSON.stringify({ adminPubkeys: [args.admin] }));
      const sw = ctx.req('src/api/firmware-safety');
      const res = () => { const x = { statusCode: 200 }; x.status = (c) => { x.statusCode = c; return x; }; x.json = (b) => { x.body = b; return x; }; return x; };
      out.viaRoute = [FS.firmwareLocked()];
      await sw.handlePutFirmwareSafety({ method: 'PUT', body: { on: false }, session: {}, headers: {} }, res());
      out.viaRoute.push(FS.firmwareLocked());
      await sw.handlePutFirmwareSafety({ method: 'PUT', body: { on: true }, session: {}, headers: {} }, res());
      out.viaRoute.push(FS.firmwareLocked());
    } catch (e) { out.error = String((e && e.message) || e).split('\n')[0]; }
    return out;
  }, {
    env: { TAPESTRY_SETTINGS_PATH: file },
    args: {
      file,
      admin: S.ADMIN,
      files: [null, '{"adminPubkeys":[]}', '{"firmwareSafety":{"on":false}}', '{"firmwareSafety":{"on":true}}', '{"firmwareSafety":{"on":false}}', '{broken', '{"firmwareSafety":{"on":false}}', '{"firmwareSafety":"off"}', '[]'],
    },
  });
});
const helperNeeds = (h, what) => assert(h.line !== undefined || !h.error, `src/operations/catalog/graph/_firmwareSafety.js must load (ADR § 2, ${what}): ${h.error}`);

test('FS1 [ADR § 2, § 3]: the helper holds the line word for word, and declares LOAD_BEARING as load-bearing, 409, with a when', async () => {
  const h = await helperChild();
  helperNeeds(h, 'SAFETY_LINE and LOAD_BEARING');
  assert(h.line === SAFETY_LINE, `SAFETY_LINE must be ${show(SAFETY_LINE)}; got ${show(h.line)}`);
  assert(h.lb && h.lb.code === 'load-bearing' && h.lb.status === 409 && typeof h.lb.when === 'string' && h.lb.when.length > 20, `LOAD_BEARING must be { code: 'load-bearing', status: 409, when: <words> }; got ${show(h.lb)}`);
});

test('FS2 [AC-1, AC-3; ADR § 2]: firmwareLocked() reads the switch at every call: locked with no file, no choice, on, broken or malformed; open only for on === false; no restart between', async () => {
  const h = await helperChild();
  helperNeeds(h, 'firmwareLocked');
  const want = [true, true, false, true, false, true, false, true, true];
  assert(show(h.locked) === show(want), `for no file, no choice, off, on, off, broken, off, "off" and [], firmwareLocked() must answer ${show(want)}; got ${show(h.locked)} (${h.error || 'no error'})`);
});

test('FS3 [AC-3; ADR § 1, § 2]: lockRefusal keeps the code and input and adds the line after the words; a PUT through the route\'s handler reaches the next firmwareLocked()', async () => {
  const h = await helperChild();
  helperNeeds(h, 'lockRefusal');
  const r = h.refusal || {};
  const want = `rover is one of firmware's own elements. Nothing changed. ${SAFETY_LINE}`;
  assert(r.isRefusal && r.code === 'firmware-node' && r.input === 'node' && r.message === want, `lockRefusal('firmware-node', words, { input: 'node' }) must be a refusal, firmware-node, input node, message ${show(want)}; got ${show(r)}`);
  assert(show(h.viaRoute) === show([true, false, true]), `locked, then PUT { on: false }, then PUT { on: true }: firmwareLocked() must answer [true, false, true]; got ${show(h.viaRoute)} (${h.error || 'no error'})`);
});

/* ───────────────────────── L1 — safety on: the locks, with the line ───────────────────────── */

async function expectLocked(mode) {
  const { state: fwState, k } = await fw();
  const { state: sState, sk } = await seeded();
  const { state: gState, k: gk } = await gadget();
  const problems = [];
  const a = await fwOn[mode]();
  for (const [q, code] of fwLocks(k)) problems.push(...lockProblems(a, q.id, code));
  if (graphOf(a.state()) !== graphOf(fwState)) problems.push('FW: the graph must be as it was');
  const b = await seededOn[mode]();
  for (const [q, code] of [...seededLocks(sk), ...(mode === 'unreadable' ? [] : seededLoadBearingOn(sk))]) problems.push(...lockProblems(b, q.id, code));
  if (graphOf(b.state()) !== graphOf(sState)) problems.push('SEEDED: the graph must be as it was');
  const c = await gadgetOn[mode]();
  for (const [q, code] of gadgetLocks(gk)) problems.push(...lockProblems(c, q.id, code));
  if (graphOf(c.state()) !== graphOf(gState)) problems.push('GADGET: the graph must be as it was');
  check(problems);
}

test('L1a [AC-1; ADR § 2, § 5]: with no choice stored, every lock site refuses with today\'s code, 409, its words ending with the line once, and nothing changes; a load-bearing write\'s acceptBreaking changes nothing', async () => {
  await expectLocked('absent');
});

test('L1b [AC-1, AC-10]: with firmwareSafety { on: true }, every lock site refuses the same way', async () => {
  await expectLocked('on');
});

test('L1c [AC-1; ADR § 1 row 1]: with a settings file that doesn\'t parse, every lock site refuses the same way: safety fails safe', async () => {
  await expectLocked('unreadable');
});

test('L1d [AC-1; ADR § 2]: unread (the list\'s load failed), safety on: one of the assistant\'s own nodes is refused firmware-node with the line; nothing changes', async () => {
  const { state, k, at } = await fw();
  const a = runOps(state, [post('unread', 'update-node', { node: k.REX, name: 'Rexy' })], { firmwareList: false, graphFailures: { failReads: { times: 1 } }, firmwareLoad: 'through-graph', label: 'firmware-safety-unread-on-' });
  check(lockProblems(a, 'unread', 'firmware-node'));
  assert(nodeAt(a.state(), at.REX).props.name === nodeAt(state, at.REX).props.name, 'REX is unchanged');
});

/**
 * Review finding 3: SEEDED with the installed-firmware list's entry for concept list's header taken out, while the list
 * still names that concept's core nodes. delete-concept's lock asks only about the header, so it lets the call by; the
 * list then counts as a use of the core nodes it names, as on staging (ADR Amendment 2, item 1).
 */
const LIST_HEADER = `39998:${TA}:list`;
const unlistedHeader = once(async () => {
  const { state, sk } = await seeded();
  const st = copy(state);
  const { json, dropped } = unlist(st, [LIST_HEADER]);
  assert(dropped === 1, `building the graph: the installed-firmware list named list's header once; ${dropped} entries went`);
  const parts = json.graph.nodes.map((n) => n.uuid).filter((u) => typeof u === 'string' && u.startsWith(`39999:${TA}:list-`));
  assert(parts.length > 0, 'building the graph: the installed-firmware list still names list\'s core nodes');
  return { state: st, parts, key: sk.LIST_C };
});
const unlistedOn = {};
for (const mode of ['absent', 'on']) {
  unlistedOn[mode] = once(async () => {
    const { state, key } = await unlistedHeader();
    return runOps(state, [
      post('dc-list-dry', 'delete-concept', { concept: key, dryRun: true }),
      post('dc-list', 'delete-concept', { concept: key }),
    ], { mode, label: `firmware-safety-unlisted-header-${mode}-` });
  });
}

test('L1e [AC-1; ADR Amendment 2 item 1; review finding 3]: safety on, a concept whose header the installed-firmware list doesn\'t name, while it names the concept\'s core nodes, is refused in-use by delete-concept, dry run too, naming the installed firmware graph, as staging refuses it; nothing changes', async () => {
  const { state, parts } = await unlistedHeader();
  const problems = [];
  for (const mode of ['absent', 'on']) {
    const a = await unlistedOn[mode]();
    const dry = a.req('dc-list-dry');
    const d = (dry.body && dry.body.data) || {};
    const codes = (d.reasons || []).map((r) => r && r.code);
    if (!(dry.status === 200 && d.outcome === 'blocked' && codes.includes('in-use'))) problems.push(`${mode}: the dry run answers blocked, with an in-use reason; got ${dry.status} outcome ${show(d.outcome)}, reasons ${show(codes)}`);
    const r = a.req('dc-list');
    if (!(r.status === 409 && r.body && r.body.code === 'in-use' && String(r.body.error).includes('installed firmware'))) problems.push(`${mode}: the delete is refused 409 in-use, naming the installed firmware graph, which lists ${parts.length} of list's core nodes; got ${r.status} ${show(r.body).slice(0, 300)}`);
    if (!nodeAt(a.state(), LIST_HEADER)) problems.push(`${mode}: list's header is still there`);
    if (graphOf(a.state()) !== graphOf(state)) problems.push(`${mode}: the graph must be as it was`);
  }
  check(problems);
});

/* ───────────────────────── L2 — safety on: the reads as today ───────────────────────── */

function readsLocked(a, label) {
  const problems = [];
  const moves = show(data(a, 'r-moves'));
  if (!moves.includes('"refused":"firmware-membership"')) problems.push(`${label} list-element-moves: ROVER's move out of dog's superset is refused firmware-membership; got ${moves.slice(0, 500)}`);
  const sets = data(a, 'r-links').sets || [];
  if (!sets.some((s) => (s.links || []).some((l) => l.firmware === true))) problems.push(`${label} list-set-links: firmware's links say firmware: true; got ${show(sets).slice(0, 400)}`);
  if (!sets.some((s) => s.deleteRefused === 'firmware-node')) problems.push(`${label} list-set-links: a firmware set's deleteRefused is firmware-node; got ${show(sets).slice(0, 400)}`);
  const sec = data(a, 'r-section');
  if (!(sec.rename === 'firmware-node' && sec.fields === 'firmware-node' && sec.whose === 'firmware' && sec.keptIn === 'beside')) problems.push(`${label} describe-section: ROVER's rename and fields are firmware-node, whose firmware, kept beside; got ${show(sec).slice(0, 400)}`);
  const problemsOf = data(a, 'r-concept').problems || [];
  const behind = problemsOf.find((p) => p.code === 'tree-behind-schema');
  if (!behind || !/firmware-concept/.test(behind.message)) problems.push(`${label} describe-concept: dog's tree-behind-schema says the property writes leave a firmware concept's tree as it is; got ${show(problemsOf).slice(0, 400)}`);
  return problems;
}

test('L2 [AC-1, AC-6]: with safety on (no choice stored, or on), the three reads and describe-concept answer as today', async () => {
  const problems = [];
  for (const mode of ['absent', 'on']) {
    const a = await fwOn[mode]();
    for (const id of ['r-moves', 'r-links', 'r-section', 'r-concept']) problems.push(...okProblems(a, id).map((p) => `${mode}: ${p}`));
    problems.push(...readsLocked(a, mode));
  }
  check(problems);
});

/* ───────────────────────── L3 — safety off: the writes go through, for each caller ───────────────────────── */

/** The writes on FW each caller makes, in order, with the operation each records. */
function fwWrites(k, c) {
  return [
    [post('uc', 'update-concept', { concept: k.H_DOG, description: 'Dogs, edited.' }, c), 'update-concept'],
    [post('wire', 'wire-to-shared', { concept: k.H_DOG, target: `39998:${H.PEER}:dog` }, c), 'wire-to-shared'],
    [post('move', 'move-element', { node: k.ROVER, from: k.S_DOG, to: k.WORKING }, c), 'move-element'],
    [post('remove-listed', 'remove-from-concept', { node: k.LASSIE, concept: k.H_DOG }, c), 'remove-from-concept'],
    [post('unlink-listed', 'unlink-set', { set: k.WORKING, parent: k.S_DOG }, c), 'unlink-set'],
    [post('rename', 'update-node', { node: k.ROVER, name: 'Rover two' }, c), 'update-node'],
    [post('fields', 'update-node', { node: k.ROVER, concept: k.H_DOG, fields: { description: 'A dog, edited.' } }, c), 'update-node'],
    [post('delnode', 'delete-node', { node: k.FIDO }, c), 'delete-node'],
    [post('dc-dry', 'delete-concept', { concept: k.H_DOG, dryRun: true }, c), null],
  ];
}
function seededWrites(sk, c) {
  return [
    [post('addprop', 'add-property', { concept: sk.IMAGE, name: 'coat', type: 'string' }, c), 'add-property'],
    [post('defer', 'defer-sharing', { concept: sk.DOG_BREED }, c), 'defer-sharing'],
    [post('declare', 'declare-shared', { concept: sk.NOSTR_USER }, c), 'declare-shared'],
    [post('setlink-rename', 'update-node', { node: sk.SETLINK, name: 'renamed link' }, c), 'update-node'],
  ];
}
function gadgetWrites(k, c) {
  return [
    [post('gp-update', 'update-property', { property: k.COAT, type: 'number' }, c), 'update-property'],
    [post('gp-remove', 'remove-property', { property: k.COAT }, c), 'remove-property'],
  ];
}

const fwOff = {};
const seededOff = {};
const gadgetOff = {};
for (const c of CALLERS) {
  fwOff[c] = once(async () => {
    const { state, k } = await fw();
    const extra = c === 'owner' ? [
      // L5: a section the instance keeps beside ROVER, toy's, made by add-to-concept, then changed beside it
      post('add-toy', 'add-to-concept', { node: k.ROVER, concept: k.H_TOY, fields: { description: 'a toy too' }, tolerate: true }),
      post('fields-beside', 'update-node', { node: k.ROVER, concept: k.H_TOY, fields: { description: 'a toy, edited' }, tolerate: true }),
      // L9: a firmware set's delete (open question Q1 in the plan), and the owner's own deletes, acceptBreaking ignored
      post('delset', 'delete-set', { set: k.GUARD }),
      post('own-delnode', 'delete-node', { node: k.REX, acceptBreaking: true }),
      post('own-delset', 'delete-set', { set: k.PLUSH }),
    ] : [];
    const reqs = [...(c === 'owner' ? fwReads(k) : []), ...fwWrites(k, c).map(([q]) => q), ...extra];
    return runOps(state, reqs, { mode: 'off', label: `firmware-safety-fw-off-${c}-` });
  });
  seededOff[c] = once(async () => {
    const { state, sk } = await seeded();
    const extra = c === 'owner' ? [post('dc-list', 'delete-concept', { concept: sk.LIST_C })] : [];
    return runOps(state, [...seededWrites(sk, c).map(([q]) => q), ...extra], { mode: 'off', label: `firmware-safety-seeded-off-${c}-` });
  });
  gadgetOff[c] = once(async () => {
    const { state, k } = await gadget();
    const extra = c === 'owner' ? [post('own-dc', 'delete-concept', { concept: k.WIDGET })] : [];
    return runOps(state, [...gadgetWrites(k, c).map(([q]) => q), ...extra], { mode: 'off', label: `firmware-safety-gadget-off-${c}-` });
  });
}

/** Each write answered 200, and recorded a change entry of its operation, by the caller's role. */
function wroteProblems(a, writes, c) {
  const problems = [];
  const st = a.state();
  for (const [q, op] of writes) {
    problems.push(...okProblems(a, q.id).map((p) => `${c}: ${p}`));
    if (op && !entriesFor(st, op).some((e) => e.byRole === c)) problems.push(`${c}: ${q.id} must record a change entry of graph ${op} by ${c}; entries: ${show(entries(st).map((e) => [e.operation, e.byRole]))}`);
  }
  return problems;
}

test('L3a [AC-5; ADR § 2]: safety off, the owner, an admin and the instance itself each change, share, move, take out, unlink, rename and delete firmware\'s dog and its items on FW, each keeping its change entry; a dry run of its delete passes the lock', async () => {
  const { k } = await fw();
  const problems = [];
  for (const c of CALLERS) {
    const a = await fwOff[c]();
    problems.push(...wroteProblems(a, fwWrites(k, c), c));
    const dry = a.req('dc-dry');
    if (dry.status === 200 && !['blocked', 'would-delete'].includes((dry.body.data || {}).outcome)) problems.push(`${c}: dc-dry answers blocked or would-delete; got ${show(dry.body.data).slice(0, 200)}`);
    const st = a.state();
    if (!linked(st, k.WORKING, 'HAS_ELEMENT', k.ROVER) || linked(st, k.S_DOG, 'HAS_ELEMENT', k.ROVER)) problems.push(`${c}: ROVER moved from dog's superset into working dogs`);
    if (linked(st, k.HERDING, 'HAS_ELEMENT', k.LASSIE)) problems.push(`${c}: LASSIE is out of dog`);
    if (linked(st, k.S_DOG, 'IS_A_SUPERSET_OF', k.WORKING)) problems.push(`${c}: working dogs is no longer under dog's superset`);
    if (nodeByKey(st, k.FIDO)) problems.push(`${c}: FIDO is deleted`);
    const rover = nodeByKey(st, k.ROVER);
    if (!rover || rover.props.name !== 'Rover two') problems.push(`${c}: ROVER is named Rover two; got ${show(rover && rover.props.name)}`);
  }
  check(problems);
});

test('L3b [AC-5]: safety off, each caller makes a firmware concept\'s property write (add-property) and its sharing writes (defer-sharing, declare-shared) on SEEDED, and renames a set link\'s node', async () => {
  const { sk } = await seeded();
  const problems = [];
  for (const c of CALLERS) problems.push(...wroteProblems(await seededOff[c](), seededWrites(sk, c), c));
  check(problems);
});

test('L3c [AC-5]: safety off, each caller changes and takes out a firmware concept\'s property (update-property, remove-property) on GADGET', async () => {
  const { k } = await gadget();
  const problems = [];
  for (const c of CALLERS) problems.push(...wroteProblems(await gadgetOff[c](), gadgetWrites(k, c), c));
  check(problems);
});

test('L3d [AC-5; ADR § 2 "unread"]: unread (the list\'s load failed), safety off: one of the assistant\'s own nodes, counted firmware\'s, is renamed', async () => {
  const { state, k, at } = await fw();
  const a = runOps(state, [post('unread', 'update-node', { node: k.REX, name: 'Rexy' })], { mode: 'off', firmwareList: false, graphFailures: { failReads: { times: 1 } }, firmwareLoad: 'through-graph', label: 'firmware-safety-unread-off-' });
  check(okProblems(a, 'unread'));
  assert(nodeAt(a.state(), at.REX).props.name === 'Rexy', `REX is renamed Rexy; got ${show(nodeAt(a.state(), at.REX).props.name)}`);
});

test('L3e [AC-5, AC-6; plan question Q1]: safety off, a firmware set (GUARD) and a firmware concept (list) are deleted by delete-set and delete-concept, past the installed-firmware list that names them', async () => {
  const problems = [];
  const a = await fwOff.owner();
  problems.push(...okProblems(a, 'delset'));
  const { k } = await fw();
  if (nodeByKey(a.state(), k.GUARD)) problems.push('GUARD is deleted');
  const b = await seededOff.owner();
  problems.push(...okProblems(b, 'dc-list'));
  check(problems);
});

/* ───────────────────────── L4 — the switch flipped between calls ───────────────────────── */

const flipRun = once(async () => {
  const { state, k } = await fw();
  return runOps(state, [
    post('f1-on', 'update-node', { node: k.ROVER, name: 'Rover two' }, 'owner', 'on'),
    post('f2-off', 'update-node', { node: k.ROVER, name: 'Rover two' }, 'owner', 'off'),
    post('f3-off', 'move-element', { node: k.ROVER, from: k.S_DOG, to: k.WORKING }, 'admin', 'off'),
    post('f4-off', 'remove-from-concept', { node: k.LASSIE, concept: k.H_DOG }, 'local', 'off'),
    post('f5-on', 'update-node', { node: k.ROVER, name: 'Rover three' }, 'owner', 'on'),
    post('f6-on', 'update-node', { node: k.ROVER, name: 'Rover three' }, 'admin', 'on'),
    post('f7-on', 'delete-node', { node: k.ROVER }, 'local', 'on'),
    post('f8-on', 'unlink-set', { set: k.WORKING, parent: k.S_DOG }, 'admin', 'on'),
    post('f9-on', 'update-concept', { concept: k.H_DOG, description: 'Dogs, edited.' }, 'local', 'on'),
    post('f10-absent', 'update-node', { node: k.ROVER, name: 'Rover three' }, 'owner', 'absent'),
  ], { mode: 'absent', flip: true, label: 'firmware-safety-flip-' });
});

test('L4a [AC-3]: the switch reaches the very next graph operation, with no restart: on refuses, off goes through', async () => {
  const a = await flipRun();
  check([...lockProblems(a, 'f1-on', 'firmware-node'), ...okProblems(a, 'f2-off'), ...okProblems(a, 'f3-off'), ...okProblems(a, 'f4-off')]);
});

test('L4b [AC-10]: turned back on, the four locks return at the next write for every caller, a firmware item edited while off is refused in its edited state, and every edit stays', async () => {
  const { k } = await fw();
  const a = await flipRun();
  const problems = [
    ...lockProblems(a, 'f5-on', 'firmware-node'), ...lockProblems(a, 'f6-on', 'firmware-node'), ...lockProblems(a, 'f7-on', 'firmware-node'),
    ...lockProblems(a, 'f8-on', 'firmware-link'), ...lockProblems(a, 'f9-on', 'firmware-concept'), ...lockProblems(a, 'f10-absent', 'firmware-node'),
  ];
  if (!String(a.req('f5-on').body && a.req('f5-on').body.error).includes('Rover two')) problems.push(`f5-on names ROVER as it now is, Rover two; got ${show(a.req('f5-on').body && a.req('f5-on').body.error)}`);
  const st = a.state();
  const rover = nodeByKey(st, k.ROVER);
  if (!rover || rover.props.name !== 'Rover two') problems.push(`ROVER stays Rover two; got ${show(rover && rover.props.name)}`);
  if (!linked(st, k.WORKING, 'HAS_ELEMENT', k.ROVER)) problems.push('ROVER stays in working dogs');
  if (linked(st, k.HERDING, 'HAS_ELEMENT', k.LASSIE)) problems.push('LASSIE stays out of dog');
  if (!linked(st, k.S_DOG, 'IS_A_SUPERSET_OF', k.WORKING)) problems.push('working dogs stays under dog\'s superset');
  const got = entries(st).map((e) => [e.operation, e.byRole]).sort();
  const want = [['graph move-element', 'admin'], ['graph remove-from-concept', 'local'], ['graph update-node', 'owner']];
  if (show(got) !== show(want)) problems.push(`the three writes made while off, and only they, are recorded; got ${show(got)}`);
  check(problems);
});

/* ───────────────────────── L5 — update-node writes firmware's element in place ───────────────────────── */

test('L5a [ADR § 2]: safety off, a section only firmware\'s element\'s json tag holds changes there, recorded field-changed with no property, as for an own node', async () => {
  const { k } = await fw();
  const a = await fwOff.owner();
  const st = a.state();
  const e = entriesFor(st, 'update-node').map((x) => x.changes).flat().filter((c) => c && c.change === 'field-changed' && c.node === k.ROVER && c.concept === k.H_DOG);
  assert(e.length === 1 && e[0].field === 'description' && e[0].now === 'A dog, edited.' && !('property' in e[0]), `one field-changed for ROVER's dog section, description, now "A dog, edited.", with no property; got ${show(e)}`);
  const rover = nodeByKey(st, k.ROVER);
  const j = jsonOf(st, rover);
  assert(j && j.dog && j.dog.description === 'A dog, edited.', `ROVER's json tag holds the new description; got ${show(j && j.dog)}`);
  const own = ownSections(rover) || {};
  assert(!own.dog, `the dog section isn't moved beside ROVER; tapestryOwnSections holds ${show(own)}`);
});

test('L5b [ADR § 2]: safety off, a section the instance keeps beside firmware\'s element still changes beside it, recorded with property tapestryOwnSections; the two never trade places', async () => {
  const { k } = await fw();
  const a = await fwOff.owner();
  check([...okProblems(a, 'add-toy'), ...okProblems(a, 'fields-beside')]);
  const st = a.state();
  const e = entriesFor(st, 'update-node').map((x) => x.changes).flat().filter((c) => c && c.change === 'field-changed' && c.node === k.ROVER && c.concept === k.H_TOY);
  assert(e.length === 1 && e[0].property === 'tapestryOwnSections', `one field-changed for ROVER's toy section, with property tapestryOwnSections; got ${show(e)}`);
  const rover = nodeByKey(st, k.ROVER);
  const own = ownSections(rover) || {};
  const j = jsonOf(st, rover) || {};
  assert(own.toy && own.toy.description === 'a toy, edited' && !j.toy, `toy's section stays beside ROVER, changed, and not in its json tag; beside ${show(own)}, json tag keys ${show(Object.keys(j))}`);
});

test('L5c [ADR § 2]: safety off, a rename of firmware\'s element changes its name and tapestryValue, recorded node-renamed; a set link\'s node is renamed whole', async () => {
  const { k } = await fw();
  const { sk } = await seeded();
  const a = await fwOff.owner();
  const st = a.state();
  const renamed = entriesFor(st, 'update-node').map((x) => x.changes).flat().filter((c) => c && c.change === 'node-renamed' && c.node === k.ROVER);
  assert(renamed.length === 1 && renamed[0].was === 'rover' && renamed[0].now === 'Rover two', `node-renamed rover → Rover two; got ${show(renamed)}`);
  const rover = nodeByKey(st, k.ROVER);
  assert(rover.props.tapestryValue === 'Rover two', `ROVER's tapestryValue is Rover two; got ${show(rover.props.tapestryValue)}`);
  const b = await seededOff.owner();
  const link = nodeByKey(b.state(), sk.SETLINK);
  const nameTag = link && tagsOf(b.state(), link).find((t) => t.type === 'name');
  assert(link && link.props.name === 'renamed link' && nameTag && nameTag.value === 'renamed link', `the set link's node is named renamed link, its name tag too; got ${show(link && link.props.name)} / ${show(nameTag)}`);
});

test('L5d [ADR § 2; story deviation 3; review finding 4]: safety off, renaming firmware\'s lettered element, or changing a section only its json tag holds, says its letter now differs from it, with no "kept beside" note; a change kept beside it still leaves the letter as it is', async () => {
  const { state, at } = await fw();
  assert(nodeAt(state, at.ROVER).props.id, 'ROVER is a letter (it has an event id), so letterOutOfDate means something for it');
  const problems = [];
  for (const c of CALLERS) {
    const a = await fwOff[c]();
    for (const id of ['rename', 'fields']) {
      const d = data(a, id);
      const note = String(d.note || '');
      if (d.letterOutOfDate !== true) problems.push(`${c} ${id}: letterOutOfDate is true; got ${show(d.letterOutOfDate)} (${a.req(id).status})`);
      if (!(note.includes(at.ROVER) && /differs/.test(note))) problems.push(`${c} ${id}: the note says ROVER's letter, ${at.ROVER}, now differs from it; got ${show(note)}`);
      if (/kept beside/.test(note)) problems.push(`${c} ${id}: no "kept beside" note, since the node itself changed; got ${show(note)}`);
    }
  }
  const b = data(await fwOff.owner(), 'fields-beside');
  if (!(b.letterOutOfDate === false && /kept beside/.test(String(b.note || '')))) problems.push(`fields-beside: a section kept beside ROVER leaves its letter as it is: letterOutOfDate false, and the "kept beside" note; got ${show({ letterOutOfDate: b.letterOutOfDate, note: b.note })}`);
  check(problems);
});

/* ───────────────────────── L6 — safety off: the reads match ───────────────────────── */

test('L6a [AC-6; ADR § 4]: safety off, list-element-moves refuses no firmware membership, list-set-links reports no firmware link or firmware-node delete, describe-section offers ROVER\'s rename and fields', async () => {
  const a = await fwOff.owner();
  const problems = [];
  for (const id of ['r-moves', 'r-links', 'r-section']) problems.push(...okProblems(a, id));
  const moves = show(data(a, 'r-moves'));
  if (moves.includes('firmware-membership')) problems.push(`list-element-moves refuses no move firmware-membership; got ${moves.slice(0, 500)}`);
  const sets = data(a, 'r-links').sets || [];
  if (sets.some((s) => (s.links || []).some((l) => l.firmware !== false))) problems.push(`list-set-links: every link says firmware: false; got ${show(sets).slice(0, 500)}`);
  if (sets.some((s) => s.deleteRefused === 'firmware-node' || (s.links || []).some((l) => l.parentRefused === 'firmware-node'))) problems.push(`list-set-links: no firmware-node refusal; got ${show(sets).slice(0, 500)}`);
  const sec = data(a, 'r-section');
  if (!(sec.rename === 'yes' && sec.fields === 'yes')) problems.push(`describe-section: ROVER's rename and fields are yes; got ${show(sec).slice(0, 400)}`);
  check(problems);
});

test('L6b [AC-6; ADR § 4]: the facts stay with safety off: describe-section\'s whose firmware and kept beside, describe-node and list-concepts answer as with safety on, describe-concept\'s firmware', async () => {
  const off = await fwOff.owner();
  const on = await fwOn.absent();
  const problems = [];
  const sec = data(off, 'r-section');
  if (!(sec.whose === 'firmware' && sec.keptIn === 'beside')) problems.push(`describe-section: whose firmware, kept beside; got ${show(sec).slice(0, 300)}`);
  for (const id of ['r-node', 'r-concepts']) if (show(data(off, id)) !== show(data(on, id))) problems.push(`${id} answers the same, safety on or off; off ${show(data(off, id)).slice(0, 300)} vs on ${show(data(on, id)).slice(0, 300)}`);
  if (data(off, 'r-concept').firmware !== true || data(on, 'r-concept').firmware !== true) problems.push(`describe-concept: dog's firmware is true either way; got ${show([data(off, 'r-concept').firmware, data(on, 'r-concept').firmware])}`);
  check(problems);
});

test('L6c [AC-6; ADR § 4]: safety off, describe-concept counts firmware\'s dog writable: its tree-behind-schema says the next property write catches the tree up', async () => {
  const a = await fwOff.owner();
  const behind = (data(a, 'r-concept').problems || []).find((p) => p.code === 'tree-behind-schema');
  assert(behind && /The next property write/.test(behind.message) && !/firmware-concept/.test(behind.message), `dog's tree-behind-schema, safety off, reads as a writable concept's; got ${show(behind)}`);
});

/** Review finding 4: SEEDED, safety off, the owner: a set link's node read and written, and a firmware concept's dry-run delete. */
const seededReviewOff = once(async () => {
  const { state, sk } = await seeded();
  return runOps(state, [
    get('r-setlink-section', 'describe-section', { node: sk.SETLINK, concept: sk.REL }),
    post('setlink-fields', 'update-node', { node: sk.SETLINK, concept: sk.REL, fields: { description: 'A set link, edited.' } }),
    post('dc-list-dry', 'delete-concept', { concept: sk.LIST_C, dryRun: true }),
  ], { mode: 'off', label: 'firmware-safety-seeded-review-off-' });
});
/** Review finding 4: FW with LASSIE's json tag holding JSON that doesn't parse, safety off, the owner. */
const unreadableOff = once(async () => {
  const { state, k } = await fw();
  const st = copy(state);
  const lassie = nodeByKey(st, k.LASSIE);
  const tag = outOf(st, lassie, 'HAS_TAG').find((t) => t.props.type === 'json');
  assert(tag, 'building the graph: LASSIE has a json tag');
  tag.props.value = '{"word": {"slug": "lassie", "name": "lassie"';
  const a = runOps(st, [
    get('r-broken', 'describe-section', { node: k.LASSIE, concept: k.H_DOG }),
    post('broken-rename', 'update-node', { node: k.LASSIE, name: 'Lassie two' }),
  ], { mode: 'off', label: 'firmware-safety-unreadable-off-' });
  return { state: st, a };
});

test('L6d [AC-6; ADR Amendment 1 item 2; review finding 4]: safety off, describe-section on a set link\'s node answers rename yes, fields no-section, whose firmware, as update-node renames it and refuses a change to its fields no-section', async () => {
  const a = await seededReviewOff();
  const problems = [...okProblems(a, 'r-setlink-section')];
  const sec = data(a, 'r-setlink-section');
  if (!(sec.rename === 'yes' && sec.fields === 'no-section' && sec.whose === 'firmware')) problems.push(`describe-section on the set link's node: rename yes, fields no-section, whose firmware; got ${show(sec).slice(0, 400)}`);
  const f = a.req('setlink-fields');
  if (!(f.status === 409 && f.body && f.body.code === 'no-section')) problems.push(`update-node of the set link's node's fields: refused 409 no-section; got ${f.status} ${show(f.body).slice(0, 300)}`);
  problems.push(...okProblems(await seededOff.owner(), 'setlink-rename').map((p) => `update-node's rename of the set link's node goes through: ${p}`));
  check(problems);
});

test('L6e [AC-6; ADR § 2, § 4; review finding 4]: safety off, describe-section on ROVER\'s dog section, which only its json tag holds, answers fields and rename yes, and its section is the json tag\'s dog section exactly, as update-node merges into it', async () => {
  const { state, k } = await fw();
  const want = (jsonOf(state, nodeByKey(state, k.ROVER)) || {}).dog;
  assert(want && typeof want === 'object', `FW: ROVER's json tag holds a dog section; got ${show(want)}`);
  const a = await fwOff.owner();
  const sec = data(a, 'r-section');
  check([
    ...okProblems(a, 'r-section'),
    ...(sec.fields === 'yes' && sec.rename === 'yes' && show(sec.section) === show(want) ? [] : [`describe-section on ROVER's dog section: fields yes, rename yes, section ${show(want)}; got ${show(sec).slice(0, 400)}`]),
  ]);
});

test('L6f [AC-6; story deviation 4; review finding 4]: safety off, describe-section on a firmware element whose JSON can\'t be read answers rename unreadable-json, and update-node\'s rename of it is refused unreadable-json; nothing changes', async () => {
  const { state, a } = await unreadableOff();
  const problems = [...okProblems(a, 'r-broken')];
  const sec = data(a, 'r-broken');
  if (!(sec.whose === 'firmware' && sec.rename === 'unreadable-json' && sec.fields === 'unreadable-json')) problems.push(`describe-section on LASSIE, its JSON unreadable: whose firmware, rename and fields unreadable-json; got ${show(sec).slice(0, 400)}`);
  const r = a.req('broken-rename');
  if (!(r.status === 409 && r.body && r.body.code === 'unreadable-json')) problems.push(`update-node's rename of LASSIE: refused 409 unreadable-json; got ${r.status} ${show(r.body).slice(0, 300)}`);
  if (graphOf(a.state()) !== graphOf(state)) problems.push('the graph must be as it was');
  check(problems);
});

/* ───────────────────────── L7 — still guarded ───────────────────────── */

/** Each pair answers the same, the first with safety on, the second off; and the run changed nothing. */
function samePairs(a, ids, before) {
  const problems = [];
  for (const [id, code] of ids) {
    const on = a.req(`${id}-on`);
    const off = a.req(`${id}-off`);
    if (on.body && on.body.code !== code) problems.push(`${id}: with safety on it is refused ${code} today; got ${on.status} ${show(on.body).slice(0, 300)}`);
    if (on.status !== off.status || show(on.body) !== show(off.body)) problems.push(`${id}: answers the same with safety off; on ${on.status} ${show(on.body).slice(0, 300)}, off ${off.status} ${show(off.body).slice(0, 300)}`);
  }
  if (before !== undefined && graphOf(a.state()) !== before) problems.push('the graph must be as it was');
  return problems;
}
const pair = (id, name, body, caller = 'owner') => [post(`${id}-on`, name, body, caller, 'on'), post(`${id}-off`, name, body, caller, 'off')];

test('L7a [AC-7]: firmware-prunes, firmware-slug, reserved-key and made-elsewhere answer the same with safety off', async () => {
  const { state, k } = await fw();
  const a = runOps(state, [
    ...pair('prunes', 'link-set', { parent: k.S_DOG, set: k.HERDING }),
    ...pair('slug', 'update-concept', { concept: k.H_TOY, slug: 'graph' }),
    ...pair('reserved', 'update-node', { node: k.REX, concept: k.WORD, fields: { description: 'a word' } }),
    ...pair('elsewhere', 'update-node', { node: k.WORKING, name: 'working dogs two' }),
  ], { flip: true, label: 'firmware-safety-guarded-fw-' });
  check(samePairs(a, [['prunes', 'firmware-prunes'], ['slug', 'firmware-slug'], ['reserved', 'reserved-key'], ['elsewhere', 'made-elsewhere']], graphOf(state)));
});

test('L7b [AC-7; ADR § 6]: the graph rules, firmware\'s graph-rule elements, are refused the same with safety off: renamed, deleted, taken out', async () => {
  const { state, sk } = await seeded();
  const a = runOps(state, [
    ...pair('rule-rename', 'update-node', { node: sk.RULE, name: 'acyclic' }),
    ...pair('rule-delete', 'delete-node', { node: sk.RULE }),
    ...pair('rule-remove', 'remove-from-concept', { node: sk.RULE, concept: sk.GRAPH_RULE }),
  ], { flip: true, label: 'firmware-safety-guarded-rules-' });
  check(samePairs(a, [['rule-rename', 'made-elsewhere'], ['rule-delete', 'made-elsewhere'], ['rule-remove', a.req('rule-remove-on').body && a.req('rule-remove-on').body.code]], graphOf(state)));
  const code = a.req('rule-remove-on').body && a.req('rule-remove-on').body.code;
  assert(a.req('rule-remove-on').status === 409 && code !== 'firmware-membership', `taking a rule out of graph rule is refused before firmware's lock (made-elsewhere or the like), never firmware-membership; got ${a.req('rule-remove-on').status} ${code}`);
});

test('L7c [AC-7]: an owner\'s protected concept refuses an admin\'s write the same with safety off (protected-concept)', async () => {
  const { state, k } = await P.world();
  const a = runOps(state, pair('protected', 'create-element', P.element(k.toy.conceptHeader, 'Rex'), 'admin'), { flip: true, label: 'firmware-safety-guarded-protected-' });
  const problems = [];
  for (const id of ['protected-on', 'protected-off']) if (a.req(id).status !== 403 || (a.req(id).body || {}).code !== 'protected-concept') problems.push(`${id}: 403 protected-concept; got ${a.req(id).status} ${show(a.req(id).body).slice(0, 300)}`);
  problems.push(...samePairs(a, [['protected', 'protected-concept']]));
  if (entries(a.state()).length !== entries(state).length) problems.push('no change entry is recorded');
  check(problems);
});

test('L7d [AC-7]: another author\'s membership (author-claim) and set link (peer-link) are refused the same with safety off', async () => {
  const seed = await M.seedMemberships();
  const mFile = seed.file(S.tmp('firmware-safety-claim-'));
  const mBefore = graphOf(S.readState(mFile));
  const a = runFile(mFile, pair('claim', 'remove-from-concept', { node: seed.keys.peerItem, concept: seed.keys.beagle }), { flip: true, firmwareList: M.firmwareListOf(seed.state) });
  const g = CT.unlinkSetGraph();
  const cFile = g.file(S.tmp('firmware-safety-peer-'));
  const cBefore = graphOf(S.readState(cFile));
  const links = CT.firmwareDefinition().links;
  const nodes = new Set();
  const relationships = [];
  for (const l of links) {
    const from = g.uuids[l.parent];
    const to = g.uuids[l.set];
    if (!from || !to) continue;
    nodes.add(from); nodes.add(to);
    relationships.push({ nodeFrom: { slug: from }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: to } });
  }
  const b = runFile(cFile, pair('peer', 'unlink-set', { set: g.keys.Songbirds, parent: g.keys.Birds }), { flip: true, firmwareList: { nodes: [...nodes], relationships } });
  check([...samePairs(a, [['claim', 'author-claim']], mBefore), ...samePairs(b, [['peer', 'peer-link']], cBefore)]);
});

test('L7e [AC-7]: with no installed-firmware list, a write is refused firmware-unlisted the same with safety off', async () => {
  const { state, keys: k } = await H.fwNoList();
  const a = runOps(state, pair('unlisted', 'update-node', { node: k.REX, name: 'Rexy' }), { flip: true, firmwareList: false, label: 'firmware-safety-guarded-unlisted-' });
  check(samePairs(a, [['unlisted', 'firmware-unlisted']], graphOf(state)));
});

/* ───────────────────────── L8 — the load-bearing few ───────────────────────── */

const loadBearingRun = once(async () => {
  const { state, sk } = await seeded();
  return runOps(state, [
    post('lb-dc', 'delete-concept', { concept: sk.TAPESTRY }),
    post('lb-dc-dry', 'delete-concept', { concept: sk.TAPESTRY, dryRun: true }),
    post('lb-dc-acc', 'delete-concept', { concept: sk.TAPESTRY, dryRun: true, acceptBreaking: true }),
    post('lb-gr-slug', 'update-concept', { concept: sk.GRAPH_RULE, slug: 'graph-rule-x' }),
    post('lb-uc', 'update-concept', { concept: sk.TAPESTRY, slug: 'tapestry-x' }),
    post('lb-uc-desc', 'update-concept', { concept: sk.TAPESTRY, description: 'Tapestries, edited.' }),
    post('lb-uc-acc', 'update-concept', { concept: sk.TAPESTRY, slug: 'tapestry-x', acceptBreaking: true }),
    post('lb-un-alias', 'update-node', { node: sk.REFERENCES, concept: sk.RT, fields: { alias: 'REFS' } }),
    post('lb-un-cat', 'update-node', { node: sk.AUTHORS, concept: sk.RT, fields: { category: 'custom' } }),
    post('lb-un-slug', 'update-node', { node: sk.HAS_TAG, concept: sk.RT, fields: { slug: 'has-tag' } }),
    post('lb-un-desc', 'update-node', { node: sk.HAS_TAG, concept: sk.RT, fields: { description: 'Connects, edited.' } }),
    post('lb-un-desc-acc', 'update-node', { node: sk.HAS_TAG, concept: sk.RT, fields: { description: 'Connects, edited again.' }, acceptBreaking: true }),
    post('lb-un-acc', 'update-node', { node: sk.AUTHORS, concept: sk.RT, fields: { alias: 'WROTE' }, acceptBreaking: true }),
    post('lb-mv', 'move-element', { node: sk.REFERENCES, from: sk.NOSTR_SET, to: sk.CORE_SET }),
    post('lb-dn', 'delete-node', { node: sk.REFERENCES }),
    post('lb-dn-dry', 'delete-node', { node: sk.REFERENCES, dryRun: true }),
    post('lb-ds-fields', 'delete-set', { set: sk.FIELDS }),
    post('lb-ds-fields-dry', 'delete-set', { set: sk.FIELDS, dryRun: true }),
    post('lb-ds-gpr', 'delete-set', { set: sk.GPR }),
    post('lb-ds-gpr-acc', 'delete-set', { set: sk.GPR, acceptBreaking: true }),
    post('lb-dn-acc', 'delete-node', { node: sk.REFERENCES, acceptBreaking: true }),
  ], { mode: 'off', label: 'firmware-safety-load-bearing-' });
});
function loadBearingProblems(a, id, label) {
  const r = a.req(id);
  if (!(r.status === 409 && r.body && r.body.code === 'load-bearing')) return [`${id}: expected 409 load-bearing; got ${r.status} ${show(r.body).slice(0, 300)}`];
  const problems = [];
  if (r.body.input !== 'acceptBreaking') problems.push(`${id}: the refusal names the input acceptBreaking; got ${show(r.body.input)}`);
  if (!String(r.body.error).includes(label)) problems.push(`${id}: the refusal names what it is about, ${label}; got ${show(r.body.error)}`);
  return problems;
}

test('L8a [AC-8; ADR § 3]: safety off, deleting a kernel concept or changing its slug is refused load-bearing, dry run too, naming it and acceptBreaking; its description changes freely', async () => {
  const a = await loadBearingRun();
  const T = `39998:${TA}:tapestry`;
  check([
    ...loadBearingProblems(a, 'lb-dc', T), ...loadBearingProblems(a, 'lb-dc-dry', T),
    ...loadBearingProblems(a, 'lb-uc', T), ...loadBearingProblems(a, 'lb-gr-slug', `39998:${TA}:graph-rule`),
    ...okProblems(a, 'lb-uc-desc'),
  ]);
});

test('L8b [AC-8]: with acceptBreaking, a kernel concept\'s slug changes, and its delete goes on to the checks after the load-bearing one', async () => {
  const { sk } = await seeded();
  const a = await loadBearingRun();
  const problems = [...okProblems(a, 'lb-uc-acc')];
  const h = nodeByKey(a.state(), sk.TAPESTRY);
  const slugOf = (n) => n && (n.props.slug || (jsonOf(a.state(), n) || {}).conceptHeader && jsonOf(a.state(), n).conceptHeader.slug);
  if (slugOf(h) !== 'tapestry-x' && !show(data(a, 'lb-uc-acc')).includes('tapestry-x')) problems.push(`tapestry's slug is tapestry-x; got ${show(slugOf(h))}`);
  const acc = a.req('lb-dc-acc');
  if (acc.body && ['load-bearing', 'firmware-concept', 'unknown-input'].includes(acc.body.code)) problems.push(`lb-dc-acc: with acceptBreaking the delete passes the load-bearing check to the ones after it; got ${acc.status} ${show(acc.body).slice(0, 300)}`);
  check(problems);
});

test('L8c [AC-8]: safety off, changing a kernel relationship type\'s slug, alias or category is refused load-bearing; its description isn\'t, acceptBreaking or not; with acceptBreaking its alias changes', async () => {
  const { sk } = await seeded();
  const a = await loadBearingRun();
  const problems = [
    ...loadBearingProblems(a, 'lb-un-alias', 'references'), ...loadBearingProblems(a, 'lb-un-cat', 'authors'), ...loadBearingProblems(a, 'lb-un-slug', 'has tag'),
    ...okProblems(a, 'lb-un-desc'), ...okProblems(a, 'lb-un-desc-acc'), ...okProblems(a, 'lb-un-acc'),
  ];
  const st = a.state();
  const authors = jsonOf(st, nodeByKey(st, sk.AUTHORS)) || {};
  const hasTag = jsonOf(st, nodeByKey(st, sk.HAS_TAG)) || {};
  const rt = (j) => j.relationshipType || {};
  if (rt(authors).alias !== 'WROTE' || rt(authors).category !== 'nostr') problems.push(`authors: alias WROTE, category still nostr; got ${show(rt(authors))}`);
  if (rt(hasTag).slug !== 'HAS_TAG' || rt(hasTag).description !== 'Connects, edited again.') problems.push(`has tag: slug still HAS_TAG, description changed; got ${show(rt(hasTag))}`);
  check(problems);
});

test('L8d [AC-8]: safety off, deleting a kernel relationship type is refused load-bearing, dry run too; with acceptBreaking it goes; moving one between relationship type\'s sets needs no acceptance', async () => {
  const { sk } = await seeded();
  const a = await loadBearingRun();
  const problems = [...loadBearingProblems(a, 'lb-dn', 'references'), ...loadBearingProblems(a, 'lb-dn-dry', 'references'), ...okProblems(a, 'lb-mv'), ...okProblems(a, 'lb-dn-acc')];
  if (nodeByKey(a.state(), sk.REFERENCES)) problems.push('references is deleted');
  check(problems);
});

test('L8e [AC-8; ADR § 3]: safety off, deleting the fields set or the general-purpose relays set is refused load-bearing, dry run too; with acceptBreaking it goes on to the checks after', async () => {
  const a = await loadBearingRun();
  const problems = [
    ...loadBearingProblems(a, 'lb-ds-fields', 'neo4j properties that are also fields'), ...loadBearingProblems(a, 'lb-ds-fields-dry', 'neo4j properties that are also fields'),
    ...loadBearingProblems(a, 'lb-ds-gpr', 'general purpose relays'),
  ];
  const acc = a.req('lb-ds-gpr-acc');
  if (!acc.body || ['load-bearing', 'firmware-node', 'unknown-input'].includes(acc.body.code)) problems.push(`lb-ds-gpr-acc: with acceptBreaking the delete passes the load-bearing check (its four elements then refuse it not-empty); got ${acc.status} ${show(acc.body).slice(0, 300)}`);
  check(problems);
});

test('L8f [AC-8; ADR § 3]: the load-bearing refusals write nothing: only the writes that went through are recorded', async () => {
  const a = await loadBearingRun();
  const got = entries(a.state()).map((e) => e.operation).sort();
  const want = ['graph delete-node', 'graph move-element', 'graph update-concept', 'graph update-concept', 'graph update-node', 'graph update-node', 'graph update-node'].sort();
  assert(show(got) === show(want), `recorded: lb-uc-desc, lb-uc-acc, lb-un-desc, lb-un-desc-acc, lb-un-acc, lb-mv, lb-dn-acc; got ${show(got)}`);
});

test('L8g [AC-8]: a relationship type whose slug isn\'t one of the 14 takes an alias change with no acceptance', async () => {
  const { state, sk } = await seeded();
  const st = copy(state);
  const n = nodeByKey(st, sk.HAS_TAG);
  const tag = outOf(st, n, 'HAS_TAG').find((t) => t.props.type === 'json');
  const j = JSON.parse(tag.props.value);
  j.relationshipType.slug = 'CUSTOM_TAG';
  tag.props.value = JSON.stringify(j);
  const a = runOps(st, [post('custom', 'update-node', { node: sk.HAS_TAG, concept: sk.RT, fields: { alias: 'TAGGED' } })], { mode: 'off', label: 'firmware-safety-custom-type-' });
  check(okProblems(a, 'custom'));
});

/* ───────────────────────── L9 — what answers say ───────────────────────── */

const noteOf = (a, id) => String(((a.req(id).body || {}).data || {}).note || '');

test('L9a [AC-9; ADR § 5]: safety off, a firmware node\'s delete says the next firmware install puts it back, the load-bearing one\'s too', async () => {
  const problems = [];
  const a = await fwOff.owner();
  if (!noteOf(a, 'delnode').includes(FW_NOTE)) problems.push(`delete-node FIDO: note holds ${show(FW_NOTE)}; got ${show(noteOf(a, 'delnode'))}`);
  for (const c of ['admin', 'local']) { const b = await fwOff[c](); if (!noteOf(b, 'delnode').includes(FW_NOTE)) problems.push(`${c}'s delete-node FIDO: note holds it; got ${show(noteOf(b, 'delnode'))}`); }
  const lb = await loadBearingRun();
  if (!noteOf(lb, 'lb-dn-acc').includes(FW_NOTE)) problems.push(`delete-node references with acceptBreaking: note holds it; got ${show(noteOf(lb, 'lb-dn-acc'))}`);
  check(problems);
});

test('L9b [AC-9; plan question Q1]: safety off, a firmware set\'s and a firmware concept\'s delete say the next firmware install puts it back', async () => {
  const a = await fwOff.owner();
  const b = await seededOff.owner();
  check([
    ...(noteOf(a, 'delset').includes(FW_NOTE) ? [] : [`delete-set GUARD: note holds ${show(FW_NOTE)}; got ${a.req('delset').status} ${show(a.req('delset').body).slice(0, 300)}`]),
    ...(noteOf(b, 'dc-list').includes(FW_NOTE) ? [] : [`delete-concept list: note holds it; got ${b.req('dc-list').status} ${show(b.req('dc-list').body).slice(0, 300)}`]),
  ]);
});

test('L9c [AC-9]: the owner\'s own deletes say nothing of firmware\'s install, with acceptBreaking ignored (regression)', async () => {
  const a = await fwOff.owner();
  const g = await gadgetOff.owner();
  const problems = [];
  for (const [run, id] of [[a, 'own-delnode'], [a, 'own-delset'], [g, 'own-dc']]) {
    problems.push(...okProblems(run, id));
    if (noteOf(run, id).includes('firmware install')) problems.push(`${id}: an own delete's note says nothing of the firmware install; got ${show(noteOf(run, id))}`);
  }
  check(problems);
});

/** Review finding 4: FW as built, safety off, the owner: dry runs of a firmware node's and a firmware set's delete. */
const dryOff = once(async () => {
  const { state, k } = await fw();
  return runOps(state, [
    post('dry-delnode', 'delete-node', { node: k.FIDO, dryRun: true }),
    post('dry-delset', 'delete-set', { set: k.GUARD, dryRun: true }),
  ], { mode: 'off', label: 'firmware-safety-dry-off-' });
});

test('L9d [AC-9; decision 7]: no answer says anything of safety while it is off: every write, read and refusal of the off runs', async () => {
  const runs = [];
  for (const c of CALLERS) runs.push(await fwOff[c](), await seededOff[c](), await gadgetOff[c]());
  runs.push(await loadBearingRun(), await seededReviewOff(), (await unreadableOff()).a, await dryOff());
  const said = [];
  for (const a of runs) for (const [id, r] of Object.entries(a.requests)) if (/safety/i.test(show(r.body))) said.push(`${id}: ${show(r.body).slice(0, 200)}`);
  assert(said.length === 0, `no answer mentions safety while it is off; these do:${NL}${said.join(NL)}`);
});

test('L9e [AC-9; story deviation 1; review finding 4]: safety off, a dry run of a firmware node\'s, set\'s or concept\'s delete answers would-delete, and its note says nothing of the next firmware install: a dry run deletes nothing', async () => {
  const a = await dryOff();
  const b = await seededReviewOff();
  const problems = [];
  for (const [run, id, what] of [[a, 'dry-delnode', 'delete-node FIDO'], [a, 'dry-delset', 'delete-set GUARD'], [b, 'dc-list-dry', 'delete-concept list']]) {
    const r = run.req(id);
    const d = (r.body && r.body.data) || {};
    if (!(r.status === 200 && d.outcome === 'would-delete')) problems.push(`${what}, dry run: answers would-delete, past firmware's lock; got ${r.status} ${show(r.body).slice(0, 300)}`);
    const note = String(d.note || '');
    if (note.includes(FW_NOTE) || /firmware install/.test(note)) problems.push(`${what}, dry run: its note says nothing of the next firmware install; got ${show(note)}`);
  }
  check(problems);
});

/* ───────────────────────── L10 — the declarations ───────────────────────── */

test('L10a [AC-11; ADR § 5]: every operation that declares one of the four lock codes says, in its when, that firmware safety opens it', async () => {
  const a = await fwOn.absent();
  const ops = (a.req('list').body.data || {}).operations || a.req('list').body.data;
  assert(Array.isArray(ops) && ops.length > 20, `the list route lists the operations; got ${show(ops).slice(0, 200)}`);
  const silent = [];
  for (const o of ops) for (const r of o.refusals || []) if (LOCK_CODES.includes(r.code) && !/safety/i.test(String(r.when))) silent.push(`${o.group} ${o.name} ${r.code}`);
  assert(silent.length === 0, `these declarations' when must say firmware safety opens the lock: ${silent.join('; ')}`);
});

test('L10b [AC-8, AC-11; ADR § 3]: the five load-bearing operations declare load-bearing, 409, and an optional boolean input acceptBreaking', async () => {
  const a = await fwOn.absent();
  const ops = (a.req('list').body.data || {}).operations || a.req('list').body.data;
  const wrong = [];
  for (const name of LOAD_BEARING_OPS) {
    const o = (ops || []).find((x) => x.group === 'graph' && x.name === name);
    if (!o) { wrong.push(`graph ${name} is listed`); continue; }
    const lb = (o.refusals || []).filter((r) => r.code === 'load-bearing');
    if (!(lb.length === 1 && lb[0].status === 409 && typeof lb[0].when === 'string' && lb[0].when.length > 20)) wrong.push(`graph ${name} declares load-bearing 409 once, with a when; got ${show(lb)}`);
    const input = (o.inputs || {}).acceptBreaking;
    if (!(input && input.schema && input.schema.type === 'boolean' && input.required !== true)) wrong.push(`graph ${name} takes acceptBreaking, an optional boolean; got ${show(input)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── L11 — the delete answers' firmware fact (story 3) ───────────────────────── */

const ADR3 = 'ADR firmware-safety-switch/0003 § 6';
const DELETES = ['delete-node', 'delete-set', 'delete-concept'];

/**
 * FW, the owner, every request with X-Test-Firmware-Safety: off. FIDO is firmware's element and no relationship type;
 * GUARD is firmware's set and neither of the two the code finds by address (L8's load-bearing few); REX and PLUSH are the
 * owner's. Each dry run comes just before its delete, FIDO before GUARD and REX before PLUSH, as in L3 and L9.
 */
const factNodesSets = once(async () => {
  const { state, k } = await fw();
  return runOps(state, [
    post('fact-fido-dry', 'delete-node', { node: k.FIDO, dryRun: true }, 'owner', 'off'),
    post('fact-fido', 'delete-node', { node: k.FIDO }, 'owner', 'off'),
    post('fact-rex-dry', 'delete-node', { node: k.REX, dryRun: true }, 'owner', 'off'),
    post('fact-rex', 'delete-node', { node: k.REX }, 'owner', 'off'),
    post('fact-guard-dry', 'delete-set', { set: k.GUARD, dryRun: true }, 'owner', 'off'),
    post('fact-guard', 'delete-set', { set: k.GUARD }, 'owner', 'off'),
    post('fact-plush-dry', 'delete-set', { set: k.PLUSH, dryRun: true }, 'owner', 'off'),
    post('fact-plush', 'delete-set', { set: k.PLUSH }, 'owner', 'off'),
  ], { flip: true, label: 'firmware-safety-fact-fw-' });
});
/** GADGET, the owner, every request with X-Test-Firmware-Safety: off: list, a firmware concept outside KERNEL.slugs (L3e deletes it), and widget, the owner's own. */
const factConcepts = once(async () => {
  const { state, k } = await gadget();
  const { sk } = await seeded();
  return runOps(state, [
    post('fact-list-dry', 'delete-concept', { concept: sk.LIST_C, dryRun: true }, 'owner', 'off'),
    post('fact-list', 'delete-concept', { concept: sk.LIST_C }, 'owner', 'off'),
    post('fact-widget-dry', 'delete-concept', { concept: k.WIDGET, dryRun: true }, 'owner', 'off'),
    post('fact-widget', 'delete-concept', { concept: k.WIDGET }, 'owner', 'off'),
  ], { flip: true, label: 'firmware-safety-fact-gadget-' });
});

/** `id` answered 200 with `outcome`, and its answer's firmware is exactly `want`, a boolean. → problems */
function factProblems(a, id, outcome, want, what) {
  const r = a.req(id);
  const d = (r.body && r.body.data) || {};
  if (!(r.status === 200 && d.outcome === outcome)) return [`${what}: answers 200 ${outcome}, past firmware's lock with safety off; got ${r.status} ${show(r.body).slice(0, 300)}`];
  if (d.firmware === want) return [];
  return [`${what}: its answer carries firmware: ${want} (${ADR3}: "in every 200 answer, a dry run's included"); got ${'firmware' in d ? `firmware: ${show(d.firmware)}` : 'no firmware key'}`];
}

test('L11a [story 3 AC-7; ADR 0003 § 6]: safety off, delete-node of firmware\'s own element, not a load-bearing one, answers firmware: true in its dry run and in its delete; an own element\'s answers firmware: false', async () => {
  const a = await factNodesSets();
  check([
    ...factProblems(a, 'fact-fido-dry', 'would-delete', true, 'delete-node FIDO (firmware\'s), dry run'),
    ...factProblems(a, 'fact-fido', 'deleted', true, 'delete-node FIDO (firmware\'s)'),
    ...factProblems(a, 'fact-rex-dry', 'would-delete', false, 'delete-node REX (the owner\'s), dry run'),
    ...factProblems(a, 'fact-rex', 'deleted', false, 'delete-node REX (the owner\'s)'),
  ]);
});

test('L11b [story 3 AC-7; ADR 0003 § 6]: safety off, delete-set of one of firmware\'s sets, not a load-bearing one, answers firmware: true in its dry run and in its delete; an own set\'s answers firmware: false', async () => {
  const a = await factNodesSets();
  check([
    ...factProblems(a, 'fact-guard-dry', 'would-delete', true, 'delete-set GUARD (firmware\'s), dry run'),
    ...factProblems(a, 'fact-guard', 'deleted', true, 'delete-set GUARD (firmware\'s)'),
    ...factProblems(a, 'fact-plush-dry', 'would-delete', false, 'delete-set PLUSH (the owner\'s), dry run'),
    ...factProblems(a, 'fact-plush', 'deleted', false, 'delete-set PLUSH (the owner\'s)'),
  ]);
});

test('L11c [story 3 AC-7; ADR 0003 § 6]: safety off, delete-concept of a firmware concept outside KERNEL.slugs answers firmware: true in its dry run and in its delete; an own concept\'s answers firmware: false', async () => {
  const a = await factConcepts();
  check([
    ...factProblems(a, 'fact-list-dry', 'would-delete', true, 'delete-concept list (firmware\'s), dry run'),
    ...factProblems(a, 'fact-list', 'deleted', true, 'delete-concept list (firmware\'s)'),
    ...factProblems(a, 'fact-widget-dry', 'would-delete', false, 'delete-concept widget (the owner\'s), dry run'),
    ...factProblems(a, 'fact-widget', 'deleted', false, 'delete-concept widget (the owner\'s)'),
  ]);
});

test('L11d [story 3 AC-7; ADR 0003 § 6, Implementation notes]: delete-node\'s, delete-set\'s and delete-concept\'s result schemas each declare firmware, a required boolean, with a description naming firmware\'s own', async () => {
  const a = await fwOn.absent();
  const ops = (a.req('list').body.data || {}).operations || a.req('list').body.data;
  assert(Array.isArray(ops) && ops.length > 20, `the list route lists the operations; got ${show(ops).slice(0, 200)}`);
  const wrong = [];
  for (const name of DELETES) {
    const o = ops.find((x) => x.group === 'graph' && x.name === name);
    if (!o) { wrong.push(`graph ${name} is listed`); continue; }
    const schema = (o.result || {}).schema || {};
    const f = (schema.properties || {}).firmware;
    if (!(f && f.type === 'boolean' && typeof f.description === 'string' && /firmware's own/.test(f.description))) wrong.push(`graph ${name}'s result schema declares firmware, a boolean, with a description saying whether the item is one of firmware's own; got ${show(f)}`);
    if (!(Array.isArray(schema.required) && schema.required.includes('firmware'))) wrong.push(`graph ${name}'s result schema lists firmware as required; required is ${show(schema.required)}`);
  }
  assert(wrong.length === 0, `${ADR3} and its Implementation notes (each delete answer gains firmware in its result schema, required): ${wrong.join(NL)}`);
});

/* ─────────── L11e-L11j — firmware on the already-gone and blocked answers (story 3, review round 1, finding 13) ─────────── */

const AMEND3 = 'ADR firmware-safety-switch/0003 Amendment 1, item 3';

/**
 * FW, the owner, every request with X-Test-Firmware-Safety: off: each of L11a's and L11b's items deleted, then deleted
 * again, which answers already-gone from the entry that records the first delete.
 */
const goneNodesSets = once(async () => {
  const { state, k } = await fw();
  return runOps(state, [
    post('gone-fido-1', 'delete-node', { node: k.FIDO }, 'owner', 'off'),
    post('gone-fido', 'delete-node', { node: k.FIDO }, 'owner', 'off'),
    post('gone-rex-1', 'delete-node', { node: k.REX }, 'owner', 'off'),
    post('gone-rex', 'delete-node', { node: k.REX }, 'owner', 'off'),
    post('gone-guard-1', 'delete-set', { set: k.GUARD }, 'owner', 'off'),
    post('gone-guard', 'delete-set', { set: k.GUARD }, 'owner', 'off'),
    post('gone-plush-1', 'delete-set', { set: k.PLUSH }, 'owner', 'off'),
    post('gone-plush', 'delete-set', { set: k.PLUSH }, 'owner', 'off'),
  ], { flip: true, label: 'firmware-safety-gone-fw-' });
});
/** GADGET, the owner, every request with X-Test-Firmware-Safety: off: list and widget deleted, then deleted again. */
const goneConcepts = once(async () => {
  const { state, k } = await gadget();
  const { sk } = await seeded();
  return runOps(state, [
    post('gone-list-1', 'delete-concept', { concept: sk.LIST_C }, 'owner', 'off'),
    post('gone-list', 'delete-concept', { concept: sk.LIST_C }, 'owner', 'off'),
    post('gone-widget-1', 'delete-concept', { concept: k.WIDGET }, 'owner', 'off'),
    post('gone-widget', 'delete-concept', { concept: k.WIDGET }, 'owner', 'off'),
  ], { flip: true, label: 'firmware-safety-gone-gadget-' });
});

/**
 * A copy of `st` where each [from, to] pair of tapestryKeys gains a class-thread link, HAS_ELEMENT: other nodes are then
 * elements through `from`, which delete-node's dry run answers blocked. No element of FW or SEEDED has one of its own.
 */
function holding(st, pairs) {
  const s = copy(st);
  for (const [from, to] of pairs) {
    const a = nodeByKey(s, from);
    const b = nodeByKey(s, to);
    assert(a && b, `building the graph: ${from} and ${to} are nodes of it`);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: a.eid, to: b.eid, props: {} });
  }
  return s;
}
/**
 * FW with FIDO and REX each holding BALL, the owner, every request a dry run with X-Test-Firmware-Safety: off. FIDO is
 * firmware's element and REX the owner's, each with BALL an element through it (holds-elements). HERDING is firmware's
 * set, with LASSIE in it, and SOFT the owner's, with PLUSH under it (not-empty); neither is one of L8's load-bearing few.
 * dog is firmware's concept, outside KERNEL.slugs, and toy the owner's, each with its sets and elements (not-empty).
 */
const blockedFw = once(async () => {
  const { state, k } = await fw();
  return runOps(holding(state, [[k.FIDO, k.BALL], [k.REX, k.BALL]]), [
    post('blocked-fido', 'delete-node', { node: k.FIDO, dryRun: true }, 'owner', 'off'),
    post('blocked-rex', 'delete-node', { node: k.REX, dryRun: true }, 'owner', 'off'),
    post('blocked-herding', 'delete-set', { set: k.HERDING, dryRun: true }, 'owner', 'off'),
    post('blocked-soft', 'delete-set', { set: k.SOFT, dryRun: true }, 'owner', 'off'),
    post('blocked-dog', 'delete-concept', { concept: k.H_DOG, dryRun: true }, 'owner', 'off'),
    post('blocked-toy', 'delete-concept', { concept: k.H_TOY, dryRun: true }, 'owner', 'off'),
  ], { flip: true, label: 'firmware-safety-blocked-fw-' });
});

/** The first delete of a repeat answered 200 deleted, so the repeat is a repeat. → problems */
function firstDeleted(a, id, what) {
  const r = a.req(id);
  const d = (r.body && r.body.data) || {};
  return r.status === 200 && d.outcome === 'deleted' ? [] : [`${what}, the first delete: answers 200 deleted, so the second is a repeat; got ${r.status} ${show(r.body).slice(0, 300)}`];
}
/** A blocked dry run's reasons include `code`, so it was blocked where the case means. → problems */
function blockedBy(a, id, code, what) {
  const d = (a.req(id).body || {}).data || {};
  const codes = (d.reasons || []).map((r) => r && r.code);
  return d.outcome !== 'blocked' || codes.includes(code) ? [] : [`${what}: blocked by ${code}; its reasons are ${show(codes)}`];
}

test('L11e [story 3 AC-7; ADR 0003 Amendment 1 item 3; review finding 13]: safety off, a repeat delete-node of firmware\'s own element answers already-gone with firmware: true; a repeat delete of an own element answers firmware: false', async () => {
  const a = await goneNodesSets();
  check([
    ...firstDeleted(a, 'gone-fido-1', 'delete-node FIDO (firmware\'s)'),
    ...factProblems(a, 'gone-fido', 'already-gone', true, `delete-node FIDO (firmware's) again (${AMEND3})`),
    ...firstDeleted(a, 'gone-rex-1', 'delete-node REX (the owner\'s)'),
    ...factProblems(a, 'gone-rex', 'already-gone', false, `delete-node REX (the owner's) again (${AMEND3})`),
  ]);
});

test('L11f [story 3 AC-7; ADR 0003 Amendment 1 item 3; review finding 13]: safety off, a repeat delete-set of one of firmware\'s sets answers already-gone with firmware: true; a repeat delete of an own set answers firmware: false', async () => {
  const a = await goneNodesSets();
  check([
    ...firstDeleted(a, 'gone-guard-1', 'delete-set GUARD (firmware\'s)'),
    ...factProblems(a, 'gone-guard', 'already-gone', true, `delete-set GUARD (firmware's) again (${AMEND3})`),
    ...firstDeleted(a, 'gone-plush-1', 'delete-set PLUSH (the owner\'s)'),
    ...factProblems(a, 'gone-plush', 'already-gone', false, `delete-set PLUSH (the owner's) again (${AMEND3})`),
  ]);
});

test('L11g [story 3 AC-7; ADR 0003 Amendment 1 item 3; review finding 13]: safety off, a repeat delete-concept of a firmware concept outside KERNEL.slugs answers already-gone with firmware: true; a repeat delete of an own concept answers firmware: false', async () => {
  const a = await goneConcepts();
  check([
    ...firstDeleted(a, 'gone-list-1', 'delete-concept list (firmware\'s)'),
    ...factProblems(a, 'gone-list', 'already-gone', true, `delete-concept list (firmware's) again (${AMEND3})`),
    ...firstDeleted(a, 'gone-widget-1', 'delete-concept widget (the owner\'s)'),
    ...factProblems(a, 'gone-widget', 'already-gone', false, `delete-concept widget (the owner's) again (${AMEND3})`),
  ]);
});

test('L11h [story 3 AC-7; ADR 0003 § 6; review finding 13]: safety off, delete-node\'s blocked dry run of firmware\'s own element, a node another is an element through, answers firmware: true; an own element\'s blocked dry run answers firmware: false', async () => {
  const a = await blockedFw();
  check([
    ...factProblems(a, 'blocked-fido', 'blocked', true, 'delete-node FIDO (firmware\'s, holding BALL), dry run'),
    ...blockedBy(a, 'blocked-fido', 'holds-elements', 'delete-node FIDO (firmware\'s, holding BALL), dry run'),
    ...factProblems(a, 'blocked-rex', 'blocked', false, 'delete-node REX (the owner\'s, holding BALL), dry run'),
    ...blockedBy(a, 'blocked-rex', 'holds-elements', 'delete-node REX (the owner\'s, holding BALL), dry run'),
  ]);
});

test('L11i [story 3 AC-7; ADR 0003 § 6; review finding 13]: safety off, delete-set\'s blocked dry run of one of firmware\'s sets, not empty, answers firmware: true; an own set\'s blocked dry run answers firmware: false', async () => {
  const a = await blockedFw();
  check([
    ...factProblems(a, 'blocked-herding', 'blocked', true, 'delete-set HERDING (firmware\'s, holding LASSIE), dry run'),
    ...blockedBy(a, 'blocked-herding', 'not-empty', 'delete-set HERDING (firmware\'s, holding LASSIE), dry run'),
    ...factProblems(a, 'blocked-soft', 'blocked', false, 'delete-set SOFT (the owner\'s, over PLUSH), dry run'),
    ...blockedBy(a, 'blocked-soft', 'not-empty', 'delete-set SOFT (the owner\'s, over PLUSH), dry run'),
  ]);
});

test('L11j [story 3 AC-7; ADR 0003 § 6; review finding 13]: safety off, delete-concept\'s blocked dry run of a firmware concept outside KERNEL.slugs, not empty, answers firmware: true; an own concept\'s blocked dry run answers firmware: false', async () => {
  const a = await blockedFw();
  check([
    ...factProblems(a, 'blocked-dog', 'blocked', true, 'delete-concept dog (firmware\'s, with its sets and elements), dry run'),
    ...blockedBy(a, 'blocked-dog', 'not-empty', 'delete-concept dog (firmware\'s, with its sets and elements), dry run'),
    ...factProblems(a, 'blocked-toy', 'blocked', false, 'delete-concept toy (the owner\'s, with its sets and elements), dry run'),
    ...blockedBy(a, 'blocked-toy', 'not-empty', 'delete-concept toy (the owner\'s, with its sets and elements), dry run'),
  ]);
});

/* ───────────────────────── L12 — the load-bearing case, in refusals and answers (story 4) ───────────────────────── */

const ADR4 = 'ADR firmware-safety-switch/0004';
/** The four cases a delete names (plan "Names this plan fixes": the three result schemas' enum). */
const DELETE_CASES = ['concept', 'relationship-type', 'fields-set', 'relays-set'];

/**
 * SEEDED, the owner, every request with X-Test-Firmware-Safety: off and none with acceptBreaking but the two blocked dry
 * runs: each load-bearing write's refusal, and update-node's fields for one, two and three fields. Nothing here writes.
 */
const lbRefused = once(async () => {
  const { state, sk } = await seeded();
  const RT = sk.RT;
  return runOps(state, [
    post('lb12-dc-dry', 'delete-concept', { concept: sk.TAPESTRY, dryRun: true }, 'owner', 'off'),
    post('lb12-dc', 'delete-concept', { concept: sk.TAPESTRY }, 'owner', 'off'),
    post('lb12-uc', 'update-concept', { concept: sk.TAPESTRY, slug: 'tapestry-x' }, 'owner', 'off'),
    post('lb12-dn-dry', 'delete-node', { node: sk.REFERENCES, dryRun: true }, 'owner', 'off'),
    post('lb12-dn', 'delete-node', { node: sk.REFERENCES }, 'owner', 'off'),
    post('lb12-gpr-dry', 'delete-set', { set: sk.GPR, dryRun: true }, 'owner', 'off'),
    post('lb12-gpr', 'delete-set', { set: sk.GPR }, 'owner', 'off'),
    post('lb12-fields-dry', 'delete-set', { set: sk.FIELDS, dryRun: true }, 'owner', 'off'),
    post('lb12-fields', 'delete-set', { set: sk.FIELDS }, 'owner', 'off'),
    post('lb12-alias', 'update-node', { node: sk.AUTHORS, concept: RT, fields: { alias: 'WROTE' } }, 'owner', 'off'),
    // L12b: has tag holds slug HAS_TAG, alias HAS_TAG and category nostr.
    post('lb12-two', 'update-node', { node: sk.HAS_TAG, concept: RT, fields: { alias: 'TAGGED', slug: 'TAGGED_X' } }, 'owner', 'off'),
    post('lb12-three', 'update-node', { node: sk.HAS_TAG, concept: RT, fields: { category: 'custom', alias: 'TAGGED', slug: 'TAGGED_X' } }, 'owner', 'off'),
    post('lb12-alias-desc', 'update-node', { node: sk.HAS_TAG, concept: RT, fields: { description: 'Connects, edited.', alias: 'TAGGED' } }, 'owner', 'off'),
    post('lb12-same', 'update-node', { node: sk.HAS_TAG, concept: RT, fields: { slug: 'HAS_TAG', alias: 'TAGGED', category: 'nostr' } }, 'owner', 'off'),
    // L12c's blocked pin: the relays set holds four relays, so its accepted dry run is blocked.
    post('lb12-gpr-acc-dry', 'delete-set', { set: sk.GPR, dryRun: true, acceptBreaking: true }, 'owner', 'off'),
  ], { flip: true, label: 'firmware-safety-lb12-refused-' });
});

/**
 * SEEDED-LB: SEEDED with graph-rule's twelve rules taken out, with their tags and links, and the general-purpose relays
 * set's four memberships taken out, so the kernel concept graph-rule and the relays set each have a delete that goes.
 * SEEDED has neither: every kernel concept's accepted dry run there is blocked or refused (shared-part, name-keyed),
 * and the relays set holds four relays (not-empty).
 */
const seededLb = once(async () => {
  const { state, sk } = await seeded();
  const st = copy(state);
  const sup = nodeAt(st, `39999:${TA}:graph-rule-superset`);
  assert(sup, 'SEEDED holds graph-rule\'s superset');
  const rules = outOf(st, sup, 'HAS_ELEMENT');
  assert(rules.length > 0, 'SEEDED\'s graph-rule superset holds the rules');
  const gone = new Set();
  for (const n of rules) { gone.add(n.eid); for (const t of outOf(st, n, 'HAS_TAG')) gone.add(t.eid); }
  st.nodes = st.nodes.filter((n) => !gone.has(n.eid));
  st.rels = st.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  const gpr = nodeByKey(st, sk.GPR);
  const before = st.rels.length;
  st.rels = st.rels.filter((r) => !(r.from === gpr.eid && r.type === 'HAS_ELEMENT'));
  assert(before - st.rels.length === 4, `SEEDED's general-purpose relays set held four relays; took out ${before - st.rels.length}`);
  return { state: st, sk: { ...sk, JSON_SCHEMA: keyAt(st, `39998:${TA}:json-schema`) } };
});

/** SEEDED-LB, the owner, every request with acceptBreaking: true and X-Test-Firmware-Safety: off: dry runs, then deletes. */
const lbAccepted = once(async () => {
  const { state, sk } = await seededLb();
  const acc = (id, name, body) => post(id, name, { ...body, acceptBreaking: true }, 'owner', 'off');
  return runOps(state, [
    acc('lb12-acc-gr-dry', 'delete-concept', { concept: sk.GRAPH_RULE, dryRun: true }),
    acc('lb12-acc-js-dry', 'delete-concept', { concept: sk.JSON_SCHEMA, dryRun: true }),
    acc('lb12-acc-dn-dry', 'delete-node', { node: sk.REFERENCES, dryRun: true }),
    acc('lb12-acc-fields-dry', 'delete-set', { set: sk.FIELDS, dryRun: true }),
    acc('lb12-acc-gpr-dry', 'delete-set', { set: sk.GPR, dryRun: true }),
    acc('lb12-acc-list-dry', 'delete-concept', { concept: sk.LIST_C, dryRun: true }),
    acc('lb12-acc-dn', 'delete-node', { node: sk.REFERENCES }),
    acc('lb12-acc-fields', 'delete-set', { set: sk.FIELDS }),
    acc('lb12-acc-gpr', 'delete-set', { set: sk.GPR }),
    acc('lb12-acc-list', 'delete-concept', { concept: sk.LIST_C }),
    // Last: a kernel concept gone, the writes that need it would refuse.
    acc('lb12-acc-gr', 'delete-concept', { concept: sk.GRAPH_RULE }),
  ], { flip: true, label: 'firmware-safety-lb12-accepted-' });
});

/** FW, the owner, every request with acceptBreaking: true and X-Test-Firmware-Safety: off: L11a's and L11b's items. */
const fwAccepted = once(async () => {
  const { state, k } = await fw();
  const acc = (id, name, body) => post(id, name, { ...body, acceptBreaking: true }, 'owner', 'off');
  return runOps(state, [
    acc('acc-fido-dry', 'delete-node', { node: k.FIDO, dryRun: true }),
    acc('acc-fido', 'delete-node', { node: k.FIDO }),
    acc('acc-rex-dry', 'delete-node', { node: k.REX, dryRun: true }),
    acc('acc-rex', 'delete-node', { node: k.REX }),
    acc('acc-guard-dry', 'delete-set', { set: k.GUARD, dryRun: true }),
    acc('acc-guard', 'delete-set', { set: k.GUARD }),
    acc('acc-plush-dry', 'delete-set', { set: k.PLUSH, dryRun: true }),
    acc('acc-plush', 'delete-set', { set: k.PLUSH }),
  ], { flip: true, label: 'firmware-safety-lb12-fw-accepted-' });
});

/** `id` is refused load-bearing, 409, input acceptBreaking, naming `want` as its case; and `fields`, when given. → problems */
function caseProblems(a, id, want, what, fields = null) {
  const r = a.req(id);
  const b = r.body || {};
  if (!(r.status === 409 && b.code === 'load-bearing')) return [`${what}: expected 409 load-bearing; got ${r.status} ${show(b).slice(0, 300)}`];
  const problems = [];
  if (b.input !== 'acceptBreaking') problems.push(`${what}: the refusal names the input acceptBreaking; got ${show(b.input)}`);
  if (b.loadBearing !== want) problems.push(`${what}: the refusal names its case, loadBearing: ${show(want)} (${ADR4}, Implementation notes "Server"; plan "Names this plan fixes"); got ${'loadBearing' in b ? `loadBearing: ${show(b.loadBearing)}` : 'no loadBearing key'}`);
  if (fields) {
    if (show(b.fields) !== show(fields)) problems.push(`${what}: update-node's refusal names the fields the save changes, fields: ${show(fields)}, in the order slug, alias, category; got ${'fields' in b ? `fields: ${show(b.fields)}` : 'no fields key'}`);
    const words = String(b.error || '');
    for (const f of fields) if (!words.includes(f)) problems.push(`${what}: the refusal's message names ${f}, one of the fields the save changes; got ${show(words)}`);
  }
  return problems;
}
/** `id` answered 200 with `outcome`; would-delete and deleted carry loadBearing `want`, any other outcome no loadBearing key. → problems */
function acceptedProblems(a, id, outcome, want, what) {
  const r = a.req(id);
  const d = (r.body && r.body.data) || {};
  if (!(r.status === 200 && d.outcome === outcome)) return [`${what}: with acceptBreaking: true, answers 200 ${outcome}; got ${r.status} ${show(r.body).slice(0, 300)}`];
  if (outcome === 'would-delete' || outcome === 'deleted') {
    return d.loadBearing === want ? [] : [`${what}: its ${outcome} answer carries loadBearing: ${show(want)} (${ADR4} § 1a: "the answer says it is load-bearing"); got ${'loadBearing' in d ? `loadBearing: ${show(d.loadBearing)}` : 'no loadBearing key'}`];
  }
  return 'loadBearing' in d ? [`${what}: a ${outcome} answer carries no loadBearing key (plan: "Otherwise the answer has no loadBearing key"); got loadBearing: ${show(d.loadBearing)}`] : [];
}
/** `id` answered 200, with no loadBearing key in its data. → problems */
function noCaseProblems(a, id, what) {
  const r = a.req(id);
  const d = (r.body && r.body.data) || {};
  if (r.status !== 200) return [`${what}: answers 200; got ${r.status} ${show(r.body).slice(0, 300)}`];
  return 'loadBearing' in d ? [`${what}: not load-bearing, so its answer has no loadBearing key (${ADR4} AC-5); got loadBearing: ${show(d.loadBearing)}`] : [];
}

test('L12a [story 4 AC-1, AC-3; ADR 0004 § 1a, § 2a, Implementation notes]: safety off, each load-bearing refusal names its case in loadBearing, 409, input acceptBreaking; update-node\'s also names fields; nothing changes', async () => {
  const { state } = await seeded();
  const a = await lbRefused();
  const problems = [
    ...caseProblems(a, 'lb12-dc-dry', 'concept', 'delete-concept tapestry, dry run'),
    ...caseProblems(a, 'lb12-dc', 'concept', 'delete-concept tapestry'),
    ...caseProblems(a, 'lb12-uc', 'concept-slug', 'update-concept tapestry\'s slug'),
    ...caseProblems(a, 'lb12-dn-dry', 'relationship-type', 'delete-node references, dry run'),
    ...caseProblems(a, 'lb12-dn', 'relationship-type', 'delete-node references'),
    ...caseProblems(a, 'lb12-gpr-dry', 'relays-set', 'delete-set of the general-purpose relays set, dry run'),
    ...caseProblems(a, 'lb12-gpr', 'relays-set', 'delete-set of the general-purpose relays set'),
    ...caseProblems(a, 'lb12-fields-dry', 'fields-set', 'delete-set of the fields set, dry run'),
    ...caseProblems(a, 'lb12-fields', 'fields-set', 'delete-set of the fields set'),
    ...caseProblems(a, 'lb12-alias', 'relationship-type', 'update-node of authors\' alias', ['alias']),
  ];
  if (graphOf(a.state()) !== graphOf(state)) problems.push('SEEDED: the load-bearing refusals change nothing; the graph changed');
  check(problems);
});

test('L12b [story 4 AC-3; ADR 0004 § 2a]: safety off, update-node\'s refusal names every load-bearing field the save changes, slug then alias then category, whatever order it was sent in; a value equal to the one held is left out; the message names each', async () => {
  const a = await lbRefused();
  check([
    ...caseProblems(a, 'lb12-two', 'relationship-type', 'update-node of has tag, alias then slug', ['slug', 'alias']),
    ...caseProblems(a, 'lb12-three', 'relationship-type', 'update-node of has tag, category, alias and slug', ['slug', 'alias', 'category']),
    ...caseProblems(a, 'lb12-alias-desc', 'relationship-type', 'update-node of has tag, a description and an alias', ['alias']),
    ...caseProblems(a, 'lb12-same', 'relationship-type', 'update-node of has tag, its own slug and category with a new alias', ['alias']),
  ]);
});

test('L12c [story 4 AC-1, AC-2; ADR 0004 § 1a]: safety off, with acceptBreaking: true the three deletes\' dry runs answer would-delete with loadBearing naming the case, and the deletes answer deleted with the same; a blocked accepted dry run carries no loadBearing', async () => {
  const a = await lbAccepted();
  const b = await lbRefused();
  check([
    ...acceptedProblems(a, 'lb12-acc-gr-dry', 'would-delete', 'concept', 'delete-concept graph-rule (SEEDED-LB), dry run'),
    ...acceptedProblems(a, 'lb12-acc-gr', 'deleted', 'concept', 'delete-concept graph-rule (SEEDED-LB)'),
    ...acceptedProblems(a, 'lb12-acc-dn-dry', 'would-delete', 'relationship-type', 'delete-node references, dry run'),
    ...acceptedProblems(a, 'lb12-acc-dn', 'deleted', 'relationship-type', 'delete-node references'),
    ...acceptedProblems(a, 'lb12-acc-fields-dry', 'would-delete', 'fields-set', 'delete-set of the fields set, dry run'),
    ...acceptedProblems(a, 'lb12-acc-fields', 'deleted', 'fields-set', 'delete-set of the fields set'),
    ...acceptedProblems(a, 'lb12-acc-gpr-dry', 'would-delete', 'relays-set', 'delete-set of the general-purpose relays set (emptied, SEEDED-LB), dry run'),
    ...acceptedProblems(a, 'lb12-acc-gpr', 'deleted', 'relays-set', 'delete-set of the general-purpose relays set (emptied, SEEDED-LB)'),
    ...acceptedProblems(a, 'lb12-acc-js-dry', 'blocked', null, 'delete-concept json-schema (a kernel concept, not empty), dry run'),
    ...acceptedProblems(b, 'lb12-gpr-acc-dry', 'blocked', null, 'delete-set of the general-purpose relays set (holding four relays, SEEDED), dry run'),
  ]);
});

test('L12d [story 4 AC-5]: no loadBearing key, with acceptBreaking or without it, for firmware\'s own element (FIDO), set (GUARD) and concept (list), the owner\'s own (REX, PLUSH, widget), and a description change to a kernel relationship type (a guard)', async () => {
  const acc = await fwAccepted();
  const lb = await lbAccepted();
  const plain = await factNodesSets();
  const concepts = await factConcepts();
  const l8 = await loadBearingRun();
  const problems = [];
  for (const [run, id, what] of [
    [acc, 'acc-fido-dry', 'delete-node FIDO with acceptBreaking, dry run'], [acc, 'acc-fido', 'delete-node FIDO with acceptBreaking'],
    [acc, 'acc-rex-dry', 'delete-node REX with acceptBreaking, dry run'], [acc, 'acc-rex', 'delete-node REX with acceptBreaking'],
    [acc, 'acc-guard-dry', 'delete-set GUARD with acceptBreaking, dry run'], [acc, 'acc-guard', 'delete-set GUARD with acceptBreaking'],
    [acc, 'acc-plush-dry', 'delete-set PLUSH with acceptBreaking, dry run'], [acc, 'acc-plush', 'delete-set PLUSH with acceptBreaking'],
    [lb, 'lb12-acc-list-dry', 'delete-concept list with acceptBreaking, dry run'], [lb, 'lb12-acc-list', 'delete-concept list with acceptBreaking'],
    [plain, 'fact-fido-dry', 'delete-node FIDO, dry run'], [plain, 'fact-fido', 'delete-node FIDO'],
    [plain, 'fact-rex-dry', 'delete-node REX, dry run'], [plain, 'fact-rex', 'delete-node REX'],
    [plain, 'fact-guard-dry', 'delete-set GUARD, dry run'], [plain, 'fact-guard', 'delete-set GUARD'],
    [plain, 'fact-plush-dry', 'delete-set PLUSH, dry run'], [plain, 'fact-plush', 'delete-set PLUSH'],
    [concepts, 'fact-list-dry', 'delete-concept list, dry run'], [concepts, 'fact-list', 'delete-concept list'],
    [concepts, 'fact-widget-dry', 'delete-concept widget, dry run'], [concepts, 'fact-widget', 'delete-concept widget'],
    [l8, 'lb-un-desc', 'update-node of has tag\'s description'], [l8, 'lb-un-desc-acc', 'update-node of has tag\'s description with acceptBreaking'],
  ]) problems.push(...noCaseProblems(run, id, what));
  check(problems);
});

test('L12e [story 4 AC-6]: with safety on, firmware\'s lock refuses a load-bearing write first: its lock code, with no loadBearing and no fields key (a guard)', async () => {
  const { sk } = await seeded();
  const a = await seededOn.absent();
  const problems = [];
  for (const [q, code] of seededLoadBearingOn(sk)) {
    const r = a.req(q.id);
    const b = r.body || {};
    if (!(r.status === 409 && b.code === code)) { problems.push(`${q.id}: expected 409 ${code}; got ${r.status} ${show(b).slice(0, 300)}`); continue; }
    for (const k of ['loadBearing', 'fields']) if (k in b) problems.push(`${q.id}: the lock's refusal, with safety on, carries no ${k} key; got ${k}: ${show(b[k])}`);
  }
  check(problems);
});

test('L12f [story 4 AC-1; ADR 0004 § 1a, Implementation notes]: delete-concept\'s, delete-node\'s and delete-set\'s result schemas declare loadBearing, an optional string whose enum is exactly the four delete cases', async () => {
  const a = await fwOn.absent();
  const ops = (a.req('list').body.data || {}).operations || a.req('list').body.data;
  assert(Array.isArray(ops) && ops.length > 20, `the list route lists the operations; got ${show(ops).slice(0, 200)}`);
  const wrong = [];
  for (const name of DELETES) {
    const o = ops.find((x) => x.group === 'graph' && x.name === name);
    if (!o) { wrong.push(`graph ${name} is listed`); continue; }
    const schema = (o.result || {}).schema || {};
    const lb = (schema.properties || {}).loadBearing;
    const enumOk = lb && Array.isArray(lb.enum) && show([...lb.enum].sort()) === show([...DELETE_CASES].sort());
    if (!(lb && lb.type === 'string' && enumOk)) wrong.push(`graph ${name}'s result schema declares loadBearing, a string with the enum ${show(DELETE_CASES)}; got ${show(lb)}`);
    if (Array.isArray(schema.required) && schema.required.includes('loadBearing')) wrong.push(`graph ${name}'s result schema leaves loadBearing out of required (only a load-bearing delete carries it); required is ${show(schema.required)}`);
  }
  assert(wrong.length === 0, `${ADR4} Implementation notes ("Each operation's result schema documents the field"), plan "Names this plan fixes": ${wrong.join(NL)}`);
});

/* ───────────────────────── L13 — the installed-firmware record ───────────────────────── */

const RECORD_WORDS = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';
const RECORD_OPS = ['update-node', 'delete-node', 'add-to-concept', 'remove-from-concept', 'move-element'];

/** FW with the installed-firmware record shaped as lifecycle seed-firmware writes it (eventless ListItem, keyed json tag), placed in dog's superset as well as graph's so all five writes can reach it cleanly. */
const fwWithRecordInDog = once(async () => {
  const { state: base, k } = await fw();
  const st = copy(base);
  const rec = nodeAt(st, H.LIST);
  assert(rec, `FW holds the installed-firmware record ${H.LIST}`);
  rec.labels = rec.labels.filter((l) => l !== 'NostrEvent');
  const tag = outOf(st, rec, 'HAS_TAG').find((t) => t.props.type === 'json');
  if (tag) {
    if (!tag.props.tapestryKey) tag.props.tapestryKey = require('crypto').randomUUID();
    const j = JSON.parse(tag.props.value);
    j.dog = { name: 'installed firmware', slug: 'installed-firmware', description: 'record' };
    tag.props.value = JSON.stringify(j);
  }
  const dogSup = nodeByKey(st, k.S_DOG);
  assert(dogSup, 'FW holds S_DOG');
  if (!st.rels.some((r) => r.from === dogSup.eid && r.type === 'HAS_ELEMENT' && r.to === rec.eid)) {
    st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: dogSup.eid, to: rec.eid, props: {} });
  }
  const graphSup = nodeAt(st, `39999:${TA}:graph-superset`);
  if (graphSup && !st.rels.some((r) => r.from === graphSup.eid && r.type === 'HAS_ELEMENT' && r.to === rec.eid)) {
    st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: graphSup.eid, to: rec.eid, props: {} });
  }
  return { state: st, k: { ...k, RECORD: rec.props.tapestryKey } };
});

function recordRequests(k, caller) {
  return [
    [post(`rec-un-name-${caller}`, 'update-node', { node: k.RECORD, name: 'renamed record' }, caller), 'firmware-node'],
    [post(`rec-un-fields-${caller}`, 'update-node', { node: k.RECORD, concept: k.H_DOG, fields: { description: 'edited' } }, caller), 'firmware-node'],
    [post(`rec-dn-${caller}`, 'delete-node', { node: k.RECORD }, caller), 'firmware-node'],
    [post(`rec-dn-dry-${caller}`, 'delete-node', { node: k.RECORD, dryRun: true }, caller), 'firmware-node'],
    [post(`rec-add-${caller}`, 'add-to-concept', { node: k.RECORD, concept: k.H_TOY, fields: { description: 'added' } }, caller), 'firmware-record'],
    [post(`rec-rm-${caller}`, 'remove-from-concept', { node: k.RECORD, concept: k.H_DOG }, caller), 'firmware-membership'],
    [post(`rec-rm-dry-${caller}`, 'remove-from-concept', { node: k.RECORD, concept: k.H_DOG, dryRun: true }, caller), 'firmware-membership'],
    [post(`rec-mv-${caller}`, 'move-element', { node: k.RECORD, from: k.S_DOG, to: k.WORKING }, caller), 'firmware-membership'],
  ];
}

function recordRefusalProblems(a, id, wantCode) {
  const r = a.req(id);
  const problems = [];
  if (!(r.status === 409 && r.body && r.body.code === wantCode)) {
    return [`${id}: expected 409 ${wantCode}; got ${r.status} ${show(r.body).slice(0, 300)}`];
  }
  const msg = String(r.body.error || '');
  if (msg !== RECORD_WORDS) problems.push(`${id}: expected exact words ${show(RECORD_WORDS)}; got ${show(msg)}`);
  if (msg.includes(SAFETY_LINE) || /safety|switch/i.test(msg)) problems.push(`${id}: refusal must not end with SAFETY_LINE or mention the switch; got ${show(msg)}`);
  if (r.body.input !== 'node') problems.push(`${id}: expected input 'node'; got ${show(r.body.input)}`);
  return problems;
}

test('L13a: the installed-firmware record is refused by all five writes for owner, admin and local, with safety on and with safety off, with no SAFETY_LINE; nothing changes, and other firmware nodes still follow safety off', async () => {
  const { state, k } = await fwWithRecordInDog();
  const problems = [];
  for (const mode of ['on', 'off']) {
    const reqs = [];
    const expected = [];
    for (const caller of CALLERS) {
      for (const [req, onCode] of recordRequests(k, caller)) {
        reqs.push(req);
        expected.push([req.id, mode === 'on' ? onCode : 'firmware-record']);
      }
    }
    const a = runOps(state, reqs, { mode, label: `firmware-safety-record-${mode}-` });
    for (const [id, code] of expected) problems.push(...recordRefusalProblems(a, id, code));
    if (graphOf(a.state()) !== graphOf(state)) problems.push(`mode=${mode}: refusals changed the graph`);
  }
  // With safety on, core remains locked after record refusals; with safety off, another firmware node still opens.
  const verifyOn = runOps(state, [
    post('rec-first-on', 'update-node', { node: k.RECORD, name: 'renamed' }, 'owner'),
    post('rover-still-locked', 'update-node', { node: k.ROVER, name: 'Rover edited' }, 'owner'),
  ], { mode: 'on', label: 'firmware-safety-record-core-on-' });
  problems.push(...recordRefusalProblems(verifyOn, 'rec-first-on', 'firmware-node'));
  problems.push(...lockProblems(verifyOn, 'rover-still-locked', 'firmware-node'));

  const verifyOff = runOps(state, [
    post('rec-first-off', 'update-node', { node: k.RECORD, name: 'renamed' }, 'owner'),
    post('rover-opens-off', 'update-node', { node: k.ROVER, name: 'Rover edited' }, 'owner'),
  ], { mode: 'off', label: 'firmware-safety-record-core-off-' });
  problems.push(...recordRefusalProblems(verifyOff, 'rec-first-off', 'firmware-record'));
  problems.push(...okProblems(verifyOff, 'rover-opens-off'));
  check(problems);
});

test('L13b: with the installed-firmware list unread and safety off, the helper and every write still refuse the installed-firmware record', async () => {
  const { state, k } = await fwWithRecordInDog();
  const dir = S.tmp('firmware-safety-record-unread-');
  const settings = settingsFile('off');
  const out = H.inChild(async (ctx, args) => {
    const FS = ctx.req('src/operations/catalog/graph/_firmwareSafety.js');
    const R = ctx.req('src/lib/installedFirmware.js');
    R.invalidate();
    const stateBefore = R.firmwareState();
    const locked = FS.firmwareLocked();
    const helperErr = typeof FS.installedRecordRefusal === 'function'
      ? FS.installedRecordRefusal(args.listAddr, { onCode: 'firmware-node', input: 'node' })
      : null;
    const ops = ['update-node', 'delete-node', 'add-to-concept', 'remove-from-concept', 'move-element'];
    const inputsByOp = {
      'update-node': { node: args.k.RECORD, name: 'renamed' },
      'delete-node': { node: args.k.RECORD },
      'add-to-concept': { node: args.k.RECORD, concept: args.k.H_TOY, fields: { description: 'x' } },
      'remove-from-concept': { node: args.k.RECORD, concept: args.k.H_DOG },
      'move-element': { node: args.k.RECORD, from: args.k.S_DOG, to: args.k.WORKING },
    };
    const results = {};
    for (const opName of ops) {
      R.invalidate();
      const op = ctx.req(`src/operations/catalog/graph/${opName}.js`);
      const writes = [];
      const tx = {
        read: ctx.read,
        run: async (cypher, params) => {
          // lockNode acquires and clears a transient tapestryLock property before reading the node; any other tx.run is a real write.
          if (params && Array.isArray(params.rows) && params.rows.every((r) => r && r.props && Object.keys(r.props).every((k) => k === 'tapestryLock'))) {
            return { records: [], counters: {} };
          }
          writes.push(String(cypher));
          throw new Error('unexpected write');
        },
      };
      try {
        await op.apply(inputsByOp[opName], { tx, caller: { role: 'owner', pubkey: args.owner } });
        results[opName] = { ok: true, writes: writes.length };
      } catch (e) {
        results[opName] = { code: e && e.code, message: e && e.message, input: e && e.extra && e.extra.input, writes: writes.length };
      }
    }
    return {
      stateBefore,
      locked,
      helper: helperErr ? { code: helperErr.code, message: helperErr.message, input: helperErr.extra && helperErr.extra.input } : null,
      results,
    };
  }, { state, env: { TAPESTRY_SETTINGS_PATH: settings }, args: { listAddr: H.LIST, k, owner: S.OWNER } });

  assert(out.stateBefore === 'unread' && out.locked === false, `setup: unread and safety off; got ${show({ stateBefore: out.stateBefore, locked: out.locked })}`);
  assert(out.helper && out.helper.code === 'firmware-record' && out.helper.message === RECORD_WORDS, `helper refuses firmware-record when unread and safety off; got ${show(out.helper)}`);
  for (const opName of RECORD_OPS) {
    const r = out.results[opName];
    assert(r && r.code === 'firmware-record' && r.message === RECORD_WORDS && r.input === 'node', `${opName} refuses firmware-record when unread and safety off; got ${show(r)}`);
  }
  void dir;
});

test('L13c: all five operations declare firmware-record (status 409) in the catalog, without mentioning the safety switch', async () => {
  const a = await fwOn.absent();
  const ops = (a.req('list').body.data || {}).operations || a.req('list').body.data;
  const wrong = [];
  for (const name of RECORD_OPS) {
    const o = ops.find((x) => x.group === 'graph' && x.name === name);
    if (!o) { wrong.push(`graph ${name} is listed`); continue; }
    const r = (o.refusals || []).find((x) => x.code === 'firmware-record');
    if (!(r && r.status === 409 && typeof r.when === 'string' && r.when.length > 0)) {
      wrong.push(`graph ${name} declares firmware-record (409); got ${show(r)}`);
    } else if (/safety|switch/i.test(r.when)) {
      wrong.push(`graph ${name}'s firmware-record declaration must not mention the safety switch; got ${show(r.when)}`);
    }
  }
  check(wrong);
});

test('L13d: ADR 0005 Decision 3 order: add-to-concept and remove-from-concept answer made-elsewhere before firmware-record when the node is in a made-elsewhere concept, and refuse the record otherwise', async () => {
  const { state: base } = await seeded();
  const st = copy(base);
  const rec = nodeAt(st, `39999:${TA}:installed-firmware`);
  const propH = nodeAt(st, `39998:${TA}:property`);
  const propSup = nodeAt(st, `39999:${TA}:property-superset`);
  const listH = nodeAt(st, `39998:${TA}:list`);
  assert(rec && propH && propSup && listH, 'setup: seeded graph holds record, property, property superset, and list');
  // Place the record in `property` so M.theNode's lookedAfterElsewhere hits made-elsewhere before refuseInstalledRecord.
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: propSup.eid, to: rec.eid, props: {} });
  const before = graphOf(st);

  for (const mode of ['on', 'off']) {
    const a = runOps(st, [
      post('add-me', 'add-to-concept', { node: rec.props.tapestryKey, concept: listH.props.tapestryKey, fields: { description: 'x' } }, 'owner'),
      post('rm-me', 'remove-from-concept', { node: rec.props.tapestryKey, concept: propH.props.tapestryKey, set: propSup.props.tapestryKey, dryRun: true }, 'owner'),
    ], { mode, label: `firmware-safety-record-order-${mode}-` });
    const addRes = a.req('add-me');
    const rmRes = a.req('rm-me');
    assert(addRes.status === 409 && addRes.body && addRes.body.code === 'made-elsewhere',
      `L13d (${mode}): add-to-concept answers made-elsewhere first when M.theNode hits; got ${addRes.status} ${show(addRes.body).slice(0, 300)}`);
    assert(rmRes.status === 409 && rmRes.body && rmRes.body.code === 'made-elsewhere',
      `L13d (${mode}): remove-from-concept answers made-elsewhere first when M.theNode hits; got ${rmRes.status} ${show(rmRes.body).slice(0, 300)}`);
    assert(graphOf(a.state()) === before, `L13d (${mode}): refusals change nothing`);
  }
});

test('L13e: ADR 0005 Decision 3 order: on the untouched seeded graph, remove-from-concept on the installed-firmware record in graph answers last-concept before firmware-record / firmware-membership', async () => {
  const { state: base } = await seeded();
  const st = copy(base);
  const rec = nodeAt(st, `39999:${TA}:installed-firmware`);
  const graphH = nodeAt(st, `39998:${TA}:graph`);
  const graphSup = nodeAt(st, `39999:${TA}:graph-superset`);
  assert(rec && graphH && graphSup, 'setup: seeded graph holds record, graph, and graph superset');
  const before = graphOf(st);

  for (const mode of ['on', 'off']) {
    const a = runOps(st, [
      post('rm-set', 'remove-from-concept', { node: rec.props.tapestryKey, concept: graphH.props.tapestryKey, set: graphSup.props.tapestryKey, dryRun: true }, 'owner'),
      post('rm-noset', 'remove-from-concept', { node: rec.props.tapestryKey, concept: graphH.props.tapestryKey, dryRun: true }, 'owner'),
    ], { mode, label: `firmware-safety-record-graph-order-${mode}-` });
    for (const id of ['rm-set', 'rm-noset']) {
      const res = a.req(id);
      assert(res.status === 409 && res.body && res.body.code === 'last-concept',
        `L13e (${mode}/${id}): remove-from-concept on record in graph answers last-concept first; got ${res.status} ${show(res.body).slice(0, 300)}`);
    }
    assert(graphOf(a.state()) === before, `L13e (${mode}): refusals change nothing`);
  }
});

test('L13f: ADR 0005 Decision 3 order: update-node on the installed-firmware record answers bad-name for a name no element can have, and refuses the record for one it can, with safety on and off', async () => {
  const { state: st } = await seeded();
  const rec = nodeAt(st, `39999:${TA}:installed-firmware`);
  assert(rec, 'setup: seeded graph holds the record');
  const before = graphOf(st);
  for (const mode of ['on', 'off']) {
    const node = rec.props.tapestryKey;
    const a = runOps(st, [
      post('blank', 'update-node', { node, name: '   ' }, 'owner'),
      post('control', 'update-node', { node, name: String.fromCharCode(7) }, 'owner'),
      post('plain', 'update-node', { node, name: 'renamed' }, 'owner'),
    ], { mode, label: `firmware-safety-record-name-order-${mode}-` });
    for (const id of ['blank', 'control']) {
      const res = a.req(id);
      assert(res.status === 400 && res.body && res.body.code === 'bad-name' && res.body.input === 'name',
        `L13f (${mode}/${id}): update-node answers 400 bad-name, naming name; got ${res.status} ${show(res.body).slice(0, 300)}`);
    }
    check(recordRefusalProblems(a, 'plain', mode === 'on' ? 'firmware-node' : 'firmware-record'));
    assert(graphOf(a.state()) === before, `L13f (${mode}): refusals change nothing`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
