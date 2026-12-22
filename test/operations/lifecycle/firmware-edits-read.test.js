'use strict';
/**
 * lifecycle firmware-edits: the owner's read of what was changed in firmware's nodes and memberships, for one node or
 * for the whole graph, and a moved membership moved back — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md (AC-7, AC-9, AC-11)
 *   ADR:   engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md (§ 3a, § 4a, § 5c,
 *          Implementation notes "Server"; Amendment 1 item 1, in the plan)
 *   Plan:  engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md (section
 *          "test/operations/lifecycle/firmware-edits-read.test.js (new)"; "Names this plan fixes", Server)
 *
 * Stack-free. One run of the real catalog (test/helpers/operationsHarness.js through seedFirmwareFixtures.runSeed) over
 * a copy of SEEDED, the graph one lifecycle seed-firmware run leaves on an empty graph (seedFirmwareFixtures.
 * seededState()), every statement on test/helpers/cypherEngine.js, TAPESTRY_FIRMWARE_DIR a copy of firmware/active, every
 * service endpoint dead. Two preloads: test/helpers/firmwareSafetyFlip.js, so a request with X-Test-Firmware-Safety sets
 * the owner's switch first (the writes that firmware's locks would refuse carry off; FR9's move back and FR10's take
 * carry on), and one that serves the real reinstall route, POST /api/firmware/install, over the real operations module,
 * the older install alone stood in for, as test/operations/firmware-install-stops-for-edits.test.js's RE cases do.
 *
 * The graph, D-SEEDED: SEEDED with one firmware element renamed by hand and no change entry naming it (FR8's drift, the
 * nostr kind "30009 (Badge Definition)"). The run's requests go in this order, each case reading the answers it names:
 *   the operations list; the read for the graph, for a firmware node nobody changed (references), for a key that names
 *   no node and for the drifted node; the read as an admin, with no sign-in, and as the instance itself; has tag's
 *   description changed by update-node, then the read for it by tapestryKey and by address, and for the graph; an
 *   element made by create-element in nostr relay, and the read for it by its address; authors moved by move-element from
 *   "relationship types for nostr" to "relationship types for core nodes", the read for it and for the set it left,
 *   authors moved back with safety on, the read again; purplepag.es added to dog (its own membership) and taken out of
 *   nostr relay by remove-from-concept, the read for it; two nostr kinds deleted, the read for the graph and for has tag;
 *   the reinstall route's dry run; seed-firmware { take: [has tag] } with safety on; the read for has tag; the reinstall
 *   route's dry run again; 21 other nostr kinds' descriptions changed by update-node, then the read for the graph and for
 *   the one whose address sorts last.
 *
 *   FR1   the catalog holds lifecycle firmware-edits: a read, owner-only, GET /api/tapestry/lifecycle/firmware-edits;
 *         inputs node (a string) and first (an integer, 0 to 500), neither required; its result schema declares count,
 *         nodes, relationships, first, more and wouldAdd
 *   FR2   after update-node changes has tag's description, the read with node lists has tag's own item, { kind: 'node',
 *         address, tapestryKey, name, differs, last }, count 1, more 0; by its address the same; without node, the
 *         graph's read lists the same item
 *   FR3   count 0 and first [] for a firmware node nobody changed, a node the instance made with create-element and a
 *         key that names no node; wouldAdd 0 before any write
 *   FR4   after authors is moved from firmware's set to another of relationship type's sets, the read for authors lists
 *         one relationship item, differs missing, whose from is firmware's set with its name and concept { tapestryKey,
 *         name } of relationship type; no node item
 *   FR5   after purplepag.es is taken out of nostr relay, not its last concept, the read for it lists the membership's
 *         relationship item, from profile relays, from.concept nostr relay's header (see the adaptation below)
 *   FR6   two deleted firmware elements give wouldAdd 2, with node and without it
 *   FR7   an admin is refused 403, no sign-in 401; the owner and the instance itself (direct-local) are answered
 *   FR8   drift with no entry: the hand-renamed node isn't listed, for itself or in the graph's read; seed-firmware's
 *         answer reports it kept, so the difference is real (story 1's rule, through the new read)
 *   FR9   authors moved back from the instance's set to firmware's set, with safety on, isn't refused, and the read then
 *         lists nothing for it: the move back matches firmware's link exactly
 *   FR10  after FR2's change, seed-firmware { take: [has tag] } with safety on answers 200; the read lists nothing for
 *         has tag; its description is firmware's again; the reinstall route's dry run, which listed it before, no
 *         longer does
 *
 * Review round 1 adds FR11 and FR12:
 *   FR11  with 21 listed edits, the read with node for the one whose address sorts after the 20th lists its item: with
 *         node, the read takes every item, not the graph's first 20 (finding 6)
 *   FR12  after FR4's move, the read for firmware's set, the moved membership's from, lists nothing: with node, only
 *         the relationships into the node (finding 7)
 *
 * Adaptation from the plan, FR5: the plan expects the read to list the element's own node item too ("its JSON
 * changed"). It doesn't: remove-from-concept keeps one of firmware's elements beside (_memberships.js keptIn answers
 * 'beside' for it), so it takes only a section kept beside out, never the json tag's, and seed-firmware's plan leaves the
 * node unchanged. Only the membership is an edit, and the case pins that: one relationship item and no node item. The
 * restore still shows for such a take-out (decision 74; the plan's RL7 and RF12).
 *
 * EXPECTED NOW (story 4, pre-implementation): every case fails. FR1 fails because the catalog holds no lifecycle
 * firmware-edits. FR2 to FR10 fail on the first read they look at, which the route table answers 404 ("Cannot GET
 * /api/tapestry/lifecycle/firmware-edits"); the writes they make go through today, and FR10's take, its description and
 * its reinstall dry runs already answer as the case wants.
 *
 * Nothing here signs, writes a key, reaches a stack or reads the live instance.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, NL, OWNER, assert, show } = S;
const { test, run } = S.makeSuite('operations: lifecycle firmware-edits, the owner\'s read of firmware\'s changed nodes (firmware-safety-switch #4)');
const TA = F.TA;
const FLIP = path.join(ROOT, 'test/helpers/firmwareSafetyFlip.js');
const READ = '/api/tapestry/lifecycle/firmware-edits';
const ADR = 'ADR firmware-safety-switch/0004';

/* ───────────────────────── reading a state ───────────────────────── */

const copy = (x) => JSON.parse(JSON.stringify(x));
const isTag = (n) => n.labels.includes('NostrEventTag');
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && !isTag(n) && !n.labels.includes('GraphChange')) || null;
const nodeByKey = (st, key) => st.nodes.find((n) => n.props && n.props.tapestryKey === key && !isTag(n) && !n.labels.includes('GraphChange')) || null;
const jsonOf = (st, n) => {
  const tag = st.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => st.nodes.find((x) => x.eid === r.to)).find((t) => t && t.props.type === 'json');
  try { return tag ? JSON.parse(tag.props.value) : null; } catch { return null; }
};
const same = (a, b) => show(a) === show(b);
const keysOf = (o) => (o && typeof o === 'object' ? Object.keys(o).sort() : null);

/* ───────────────────────── the graph ───────────────────────── */

const ADDR = {
  RT: `39998:${TA}:relationship-type`,
  RELAY: `39998:${TA}:nostr-relay`,
  DOG: `39998:${TA}:dog`,
  HAS_TAG: `39999:${TA}:has-tag-49ce558e`,
  REFERENCES: `39999:${TA}:references-49ce558e`,
  AUTHORS: `39999:${TA}:authors-49ce558e`,
  NOSTR_SET: `39999:${TA}:the-set-of-relationship-types-for-nostr`,
  CORE_SET: `39999:${TA}:the-set-of-relationship-types-for-core-nodes`,
  PROFILE_SET: `39999:${TA}:the-set-of-profile-relays`,
  PURPLE: `39999:${TA}:purplepag-es-9db1e1cd`,
  KIND_A: `39999:${TA}:30000-follow-sets-98e776ca`,
  KIND_B: `39999:${TA}:30002-relay-sets-98e776ca`,
  DRIFT: `39999:${TA}:30009-badge-definition-98e776ca`,
  KIND: `39998:${TA}:nostr-kind`,
};
/** FR11: how many nostr kinds it changes, one more than the graph's read lists when first is left out. */
const EDITED = 21;
const KIND_DESCRIPTION = 'A nostr kind, as the owner described it.';
const MADE_NAME = 'relay.example.test';
/** Where create-element puts MADE_NAME in nostr relay: its first free address (_elements.js freeAddress). */
const MADE_ADDRESS = `39999:${TA}:${F.dtag.childDTag(MADE_NAME, ADDR.RELAY)}`;
const DRIFT_NAME = '30009 (Badge Definition), renamed by hand';
const NEW_DESCRIPTION = 'Connects a tag to what it names, as the owner put it.';
const NOWHERE = '00000000-0000-4000-8000-00000000f4e7';

let memo = null;
/** D-SEEDED and the keys the cases name. */
function graph() {
  if (memo) return memo;
  const seeded = F.seededState();
  const st = copy(seeded);
  const k = {};
  for (const [name, uuid] of Object.entries(ADDR)) {
    const n = nodeAt(st, uuid);
    assert(n, `SEEDED holds ${name} at ${uuid}`);
    k[name] = n.props.tapestryKey;
  }
  const drift = nodeAt(st, ADDR.DRIFT);
  drift.props.name = DRIFT_NAME;
  drift.props.tapestryValue = DRIFT_NAME;
  const names = Object.fromEntries(Object.entries(ADDR).map(([name, uuid]) => [name, nodeAt(st, uuid).props.name]));
  const description = (jsonOf(st, nodeAt(st, ADDR.HAS_TAG)).relationshipType || {}).description;
  assert(typeof description === 'string' && description !== NEW_DESCRIPTION, `SEEDED's has tag has firmware's description; got ${show(description)}`);
  // FR11's nostr kinds: nostr kind's elements, whose addresses end as its others' do, but the three the other cases use;
  // the first EDITED by address, so the last sorts after the other EDITED - 1.
  const suffix = ADDR.KIND_A.slice(ADDR.KIND_A.lastIndexOf('-'));
  const kinds = st.nodes.filter((n) => n.props && typeof n.props.uuid === 'string' && n.props.uuid.startsWith(`39999:${TA}:`) && n.props.uuid.endsWith(suffix) && !isTag(n) && !n.labels.includes('GraphChange'))
    .map((n) => n.props.uuid).filter((u) => ![ADDR.KIND_A, ADDR.KIND_B, ADDR.DRIFT].includes(u)).sort().slice(0, EDITED)
    .map((address) => ({ address, key: nodeAt(st, address).props.tapestryKey }));
  assert(kinds.length === EDITED, `SEEDED holds ${EDITED} nostr kinds besides the three the other cases use; got ${kinds.length}`);
  memo = { state: st, k, names, description, kinds };
  return memo;
}

/* ───────────────────────── the run ───────────────────────── */

/** The real reinstall route, the older install alone stood in for (firmware-install-stops-for-edits.test.js's preload). */
function routePreload() {
  const dir = S.tmp('firmware-edits-read-route-');
  const pre = path.join(dir, 'install-route.js');
  fs.writeFileSync(pre, [
    "'use strict';",
    "const path = require('path');",
    "const Module = require('module');",
    `const ROOT = ${show(ROOT)};`,
    "const file = require.resolve(path.join(ROOT, 'src/firmware/install'));",
    "const m = new Module(file, module); m.filename = file; m.loaded = true;",
    "m.exports = { handleFirmwareInstall: async (req, res) => res.json({ success: true, created: 0 }) };",
    "require.cache[file] = m;",
    "const http = require(path.join(ROOT, 'src/operations/http.js'));",
    "const register = http.registerOperationRoutes;",
    "http.registerOperationRoutes = (app, ...rest) => { app.post('/api/firmware/install', require(path.join(ROOT, 'src/api/firmware/installRoute.js')).firmwareInstallRoute); return register(app, ...rest); };",
  ].join(NL));
  return pre;
}

const write = (id, name, body, safety) => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller: 'owner', body, headers: { 'X-Test-Firmware-Safety': safety } });
const read = (id, query = {}, caller = 'owner') => ({ id, method: 'GET', url: `${READ}${Object.keys(query).length ? `?${new URLSearchParams(query).toString()}` : ''}`, caller });
const reinstallDry = (id) => ({ id, method: 'POST', url: '/api/firmware/install', caller: 'owner', body: { dryRun: true } });

let runMemo = null;
function theRun() {
  if (runMemo) return runMemo;
  const { state, k, kinds } = graph();
  runMemo = F.runSeed({
    state,
    firmwareDir: F.sharedFirmware(),
    preload: [FLIP, routePreload()],
    label: 'firmware-edits-read-',
    requests: [
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
      read('fr3-all'),
      read('fr3-unchanged', { node: k.REFERENCES }),
      read('fr3-unknown', { node: NOWHERE }),
      read('fr8-drift', { node: k.DRIFT }),
      read('fr7-admin', {}, 'admin'),
      read('fr7-visitor', {}, 'visitor'),
      read('fr7-local', {}, 'local'),
      write('fr2-desc', 'update-node', { node: k.HAS_TAG, concept: k.RT, fields: { description: NEW_DESCRIPTION } }, 'off'),
      read('fr2-node', { node: k.HAS_TAG }),
      read('fr2-address', { node: ADDR.HAS_TAG }),
      read('fr2-all'),
      write('fr3-made', 'create-element', { concept: k.RELAY, name: MADE_NAME, tolerate: true }, 'off'),
      read('fr3-own', { node: MADE_ADDRESS }),
      write('fr4-move', 'move-element', { node: k.AUTHORS, from: k.NOSTR_SET, to: k.CORE_SET }, 'off'),
      read('fr4-node', { node: k.AUTHORS }),
      read('fr12-set', { node: k.NOSTR_SET }),
      write('fr9-back', 'move-element', { node: k.AUTHORS, from: k.CORE_SET, to: k.NOSTR_SET }, 'on'),
      read('fr9-node', { node: k.AUTHORS }),
      write('fr5-add', 'add-to-concept', { node: k.PURPLE, concept: k.DOG, tolerate: true }, 'off'),
      write('fr5-out', 'remove-from-concept', { node: k.PURPLE, concept: k.RELAY }, 'off'),
      read('fr5-node', { node: k.PURPLE }),
      write('fr6-del-a', 'delete-node', { node: k.KIND_A }, 'off'),
      write('fr6-del-b', 'delete-node', { node: k.KIND_B }, 'off'),
      read('fr6-all'),
      read('fr6-node', { node: k.HAS_TAG }),
      reinstallDry('fr10-dry-before'),
      { id: 'fr10-take', method: 'POST', url: F.ROUTE, caller: 'owner', body: { take: [k.HAS_TAG] }, headers: { 'X-Test-Firmware-Safety': 'on' } },
      read('fr10-node', { node: k.HAS_TAG }),
      reinstallDry('fr10-dry-after'),
      ...kinds.map((x, i) => write(`fr11-desc-${i}`, 'update-node', { node: x.key, concept: k.KIND, fields: { description: KIND_DESCRIPTION } }, 'off')),
      read('fr11-all'),
      read('fr11-node', { node: kinds[kinds.length - 1].key }),
    ],
  });
  return runMemo;
}

/* ───────────────────────── what an answer must be ───────────────────────── */

/** An answer's body in a line: JSON, or the text of an HTML error page. */
function said(r) {
  if (typeof r.body === 'string') { const m = r.body.match(/<pre>([\s\S]*?)<\/pre>/); return show(m ? m[1] : r.body.slice(0, 200)); }
  return show(r.body).slice(0, 400);
}
/** The read's data for `id`, asserting 200 with success. */
function readData(a, id, what) {
  const r = a.req(id);
  assert(r.status === 200 && r.body && r.body.success === true, `${what}: GET ${READ} answers 200 (${ADR} § 3a: a new owner-only read, lifecycle firmware-edits); got ${r.status} ${said(r)}`);
  return r.body.data || {};
}
/** A write's data for `id`, asserting 200 with success: the case's setup. */
function wrote(a, id, what) {
  const r = a.req(id);
  assert(r.status === 200 && r.body && r.body.success === true, `setup, ${what}: answers 200; got ${r.status} ${said(r)}`);
  return r.body.data || {};
}
/** `d` lists nothing: count 0 and first []. → problems */
function nothingListed(d, what) {
  const got = { count: d.count, nodes: d.nodes, relationships: d.relationships, first: d.first, more: d.more };
  return same(got, { count: 0, nodes: 0, relationships: 0, first: [], more: 0 }) ? [] : [`${what}: lists nothing, count 0 and first []; got ${show(got).slice(0, 600)}`];
}
const NODE_KEYS = ['address', 'differs', 'kind', 'last', 'name', 'tapestryKey'];
const REL_KEYS = ['differs', 'from', 'kind', 'last', 'to', 'type'];
/** A last naming the change entry `entry` of `operation`, by the owner. → problems */
function lastProblems(last, operation, entry, what) {
  const ok = last && typeof last.at === 'string' && same(last.by, { role: 'owner', pubkey: OWNER }) && last.operation === operation && last.entry === entry;
  return ok ? [] : [`${what}: its last names ${operation}'s entry ${entry}, by the owner; got ${show(last)}`];
}

/* ───────────────────────── FR1 — the declaration ───────────────────────── */

test('FR1 [ADR 0004 § 3a, Implementation notes]: the catalog holds lifecycle firmware-edits, a read for the owner alone at GET /api/tapestry/lifecycle/firmware-edits, with the optional inputs node and first and a result schema declaring count, nodes, relationships, first, more and wouldAdd', () => {
  const a = theRun();
  const ops = ((a.req('list').body || {}).data || {}).operations;
  assert(Array.isArray(ops) && ops.length > 20, `the list route lists the operations; got ${said(a.req('list'))}`);
  const o = ops.find((x) => x.group === 'lifecycle' && x.name === 'firmware-edits');
  assert(o, `${ADR} § 3a: the catalog holds lifecycle firmware-edits (src/operations/catalog/lifecycle/firmware-edits.js); the lifecycle group holds ${show(ops.filter((x) => x.group === 'lifecycle').map((x) => x.name))}`);
  const problems = [];
  if (!(o.kind === 'read' && o.access === 'owner-only' && o.method === 'GET' && o.route === READ)) problems.push(`a read, owner-only, at GET ${READ}; got ${show({ kind: o.kind, access: o.access, method: o.method, route: o.route })}`);
  const inputs = o.inputs || {};
  const node = inputs.node;
  if (!(node && node.schema && node.schema.type === 'string' && node.required !== true)) problems.push(`input node: a string, not required; got ${show(node)}`);
  const first = inputs.first;
  if (!(first && first.schema && first.schema.type === 'integer' && first.schema.minimum === 0 && first.schema.maximum === 500 && first.required !== true)) problems.push(`input first: an integer from 0 to 500, not required; got ${show(first)}`);
  const props = ((o.result || {}).schema || {}).properties || {};
  const missing = ['count', 'nodes', 'relationships', 'first', 'more', 'wouldAdd'].filter((f) => !(f in props));
  if (missing.length) problems.push(`its result schema declares count, nodes, relationships, first, more and wouldAdd; it lacks ${show(missing)}`);
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR2 — a changed node ───────────────────────── */

test('FR2 [story 4 AC-7; ADR 0004 § 3a]: after update-node changes has tag\'s description, the read with node lists its own item, { kind, address, tapestryKey, name, differs, last }, count 1, more 0; by its address the same; the graph\'s read lists it too', () => {
  const a = theRun();
  const { k, names } = graph();
  const entry = (wrote(a, 'fr2-desc', 'update-node of has tag\'s description').change || {}).id;
  const d = readData(a, 'fr2-node', 'the read for has tag, by tapestryKey');
  const problems = [];
  const got = { count: d.count, nodes: d.nodes, relationships: d.relationships, more: d.more, items: Array.isArray(d.first) ? d.first.length : d.first };
  if (!same(got, { count: 1, nodes: 1, relationships: 0, more: 0, items: 1 })) problems.push(`count 1, nodes 1, relationships 0, more 0, one item; got ${show(got)}`);
  const item = (d.first || [])[0] || {};
  if (!same(keysOf(item), NODE_KEYS)) problems.push(`a node item has exactly ${show(NODE_KEYS)}; got ${show(keysOf(item))}`);
  const want = { kind: 'node', address: ADDR.HAS_TAG, tapestryKey: k.HAS_TAG, name: names.HAS_TAG };
  if (!same({ kind: item.kind, address: item.address, tapestryKey: item.tapestryKey, name: item.name }, want)) problems.push(`the item is has tag's: ${show(want)}; got ${show(item).slice(0, 400)}`);
  if (!(Array.isArray(item.differs) && item.differs.includes('json'))) problems.push(`its differs names json, the part the description changed; got ${show(item.differs)}`);
  problems.push(...lastProblems(item.last, 'graph update-node', entry, 'has tag\'s item'));
  const byAddress = readData(a, 'fr2-address', 'the read for has tag, by its address');
  if (!same(byAddress, d)) problems.push(`node may be an address: the read by ${ADDR.HAS_TAG} answers as the read by tapestryKey; got ${show(byAddress).slice(0, 400)}`);
  const all = readData(a, 'fr2-all', 'the read for the graph');
  if (!((all.first || []).some((x) => same(x, item)) && all.count >= 1)) problems.push(`without node, the graph's read lists has tag's item among the rest; got ${show(all).slice(0, 600)}`);
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR3 — nothing to list ───────────────────────── */

test('FR3 [story 4 AC-7]: count 0 and first [] for one of firmware\'s nodes nobody changed, a node the instance made with create-element, and a key that names no node; wouldAdd 0 before any write', () => {
  const a = theRun();
  const made = wrote(a, 'fr3-made', `create-element ${MADE_NAME} in nostr relay`);
  assert(made.element && made.element.address === MADE_ADDRESS, `setup: create-element made ${MADE_NAME} at ${MADE_ADDRESS}, which the read is asked for; got ${show(made.element)}`);
  const problems = [];
  const all = readData(a, 'fr3-all', 'the read for the graph, before any write');
  problems.push(...nothingListed(all, 'the graph, before any write'));
  if (all.wouldAdd !== 0) problems.push(`the graph, before any write: wouldAdd 0, since no firmware node is missing; got ${show(all.wouldAdd)}`);
  for (const [id, what] of [['fr3-unchanged', 'references, one of firmware\'s nodes nobody changed'], ['fr3-own', `${MADE_NAME}, made by create-element`], ['fr3-unknown', `${NOWHERE}, which names no node`]]) {
    problems.push(...nothingListed(readData(a, id, `the read for ${what}`), what));
  }
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR4 — a moved membership ───────────────────────── */

test('FR4 [story 4 AC-11; ADR 0004 § 5c; Amendment 1 item 1]: after authors is moved from firmware\'s set to another of relationship type\'s sets, the read for it lists one relationship item, differs missing, from firmware\'s set with its name and its concept, relationship type; no node item', () => {
  const a = theRun();
  const { k, names } = graph();
  const entry = (wrote(a, 'fr4-move', 'move-element of authors to "relationship types for core nodes"').change || {}).id;
  const d = readData(a, 'fr4-node', 'the read for authors, moved');
  const problems = [];
  const got = { count: d.count, nodes: d.nodes, relationships: d.relationships, more: d.more, items: Array.isArray(d.first) ? d.first.length : d.first };
  if (!same(got, { count: 1, nodes: 0, relationships: 1, more: 0, items: 1 })) problems.push(`one relationship item and no node item: count 1, nodes 0, relationships 1, more 0; got ${show(got)}`);
  const item = (d.first || [])[0] || {};
  if (!same(keysOf(item), REL_KEYS)) problems.push(`a relationship item has exactly ${show(REL_KEYS)}; got ${show(keysOf(item))}`);
  if (!(item.kind === 'relationship' && item.type === 'HAS_ELEMENT' && item.differs === 'missing')) problems.push(`kind relationship, type HAS_ELEMENT, differs missing; got ${show({ kind: item.kind, type: item.type, differs: item.differs })}`);
  const from = { address: ADDR.NOSTR_SET, tapestryKey: k.NOSTR_SET, name: names.NOSTR_SET, concept: { tapestryKey: k.RT, name: names.RT } };
  if (!same(item.from, from)) problems.push(`its from is firmware's set with its name, and concept { tapestryKey, name } of relationship type, whose class thread holds it (Amendment 1 item 1): ${show(from)}; got ${show(item.from)}`);
  const to = { address: ADDR.AUTHORS, tapestryKey: k.AUTHORS, name: names.AUTHORS };
  if (!same(item.to, to)) problems.push(`its to is authors, with its name: ${show(to)}; got ${show(item.to)}`);
  problems.push(...lastProblems(item.last, 'graph move-element', entry, 'the membership\'s item'));
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR5 — a taken-out membership ───────────────────────── */

test('FR5 [story 4 AC-7, AC-11; ADR 0004 § 5c; Amendment 1 item 1]: after purplepag.es is taken out of nostr relay, which isn\'t its last concept, the read for it lists the membership\'s item, from profile relays, from.concept nostr relay; remove-from-concept keeps firmware\'s element beside, so no node item', () => {
  const a = theRun();
  const { k, names } = graph();
  wrote(a, 'fr5-add', 'add-to-concept of purplepag.es to dog, so nostr relay isn\'t its last concept');
  const entry = (wrote(a, 'fr5-out', 'remove-from-concept of purplepag.es from nostr relay').change || {}).id;
  const d = readData(a, 'fr5-node', 'the read for purplepag.es, taken out of nostr relay');
  const problems = [];
  const item = (d.first || []).find((x) => x && x.kind === 'relationship') || {};
  const want = {
    kind: 'relationship', type: 'HAS_ELEMENT',
    from: { address: ADDR.PROFILE_SET, tapestryKey: k.PROFILE_SET, name: names.PROFILE_SET, concept: { tapestryKey: k.RELAY, name: names.RELAY } },
    to: { address: ADDR.PURPLE, tapestryKey: k.PURPLE, name: names.PURPLE },
    differs: 'missing',
  };
  const { last, ...rest } = item;
  if (!same(rest, want)) problems.push(`the membership's item: ${show(want)}; got ${show(item).slice(0, 500)}`);
  problems.push(...lastProblems(last, 'graph remove-from-concept', entry, 'the membership\'s item'));
  if (!(d.count === 1 && d.relationships === 1 && d.nodes === 0)) problems.push(`count 1, relationships 1, nodes 0: the take-out changed only the membership, since remove-from-concept keeps firmware's element beside and leaves its json tag as firmware wrote it (adaptation from the plan, which expected a node item); got ${show({ count: d.count, nodes: d.nodes, relationships: d.relationships })}`);
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR6 — wouldAdd ───────────────────────── */

test('FR6 [story 4 AC-9; ADR 0004 § 4a]: two of firmware\'s elements deleted give wouldAdd 2, with node and without it', () => {
  const a = theRun();
  wrote(a, 'fr6-del-a', 'delete-node of "30000 (Follow Sets)"');
  wrote(a, 'fr6-del-b', 'delete-node of "30002 (Relay Sets)"');
  const all = readData(a, 'fr6-all', 'the read for the graph, two firmware elements deleted');
  const one = readData(a, 'fr6-node', 'the read for has tag, two firmware elements deleted');
  assert(all.wouldAdd === 2 && one.wouldAdd === 2, `wouldAdd is how many firmware nodes the next seed-firmware run adds, 2, the same with node or without it; got ${show(all.wouldAdd)} for the graph and ${show(one.wouldAdd)} for has tag`);
});

/* ───────────────────────── FR7 — who may read ───────────────────────── */

test('FR7 [story 4 AC-7; ADR 0004 § 3a "owner-only"]: an admin is refused 403 and no sign-in 401; the owner and the instance itself are answered', () => {
  const a = theRun();
  const problems = [];
  for (const [id, status, who] of [['fr7-admin', 403, 'an admin'], ['fr7-visitor', 401, 'no sign-in']]) {
    const r = a.req(id);
    if (r.status !== status) problems.push(`${who}: refused ${status}, as an owner-only operation refuses; got ${r.status} ${said(r)}`);
  }
  for (const [id, who] of [['fr3-all', 'the owner'], ['fr7-local', 'the instance itself (direct-local)']]) {
    const r = a.req(id);
    if (!(r.status === 200 && r.body && r.body.success === true)) problems.push(`${who}: answered 200; got ${r.status} ${said(r)}`);
  }
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR8 — drift with no entry ───────────────────────── */

test('FR8 [story 4 AC-7; story 1\'s rule]: a firmware node renamed by hand, which no change entry names, isn\'t listed: not for itself, not in the graph\'s read; seed-firmware reports it kept, so the difference is real', () => {
  const a = theRun();
  const { k } = graph();
  const problems = [...nothingListed(readData(a, 'fr8-drift', 'the read for the drifted node'), 'the node renamed by hand, with no entry')];
  for (const id of ['fr3-all', 'fr2-all', 'fr6-all']) {
    const d = readData(a, id, `the read for the graph (${id})`);
    if ((d.first || []).some((x) => x && x.tapestryKey === k.DRIFT)) problems.push(`${id}: the graph's read doesn't list the node renamed by hand; got ${show(d.first).slice(0, 400)}`);
  }
  const take = wrote(a, 'fr10-take', 'seed-firmware { take: [has tag] }');
  const drift = (take.nodes || []).find((n) => n.address === ADDR.DRIFT);
  if (!(drift && drift.outcome === 'kept' && (drift.parts || []).includes('name'))) problems.push(`setup: seed-firmware keeps the drifted node, its name differing, so the read leaves out a real difference; got ${show(drift)}`);
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR9 — the move back ───────────────────────── */

test('FR9 [story 4 AC-11; ADR 0004 § 5c, "For the Tester"]: authors moved back from the instance\'s set to firmware\'s set, with safety on, isn\'t refused, and the read then lists nothing for it', () => {
  const a = theRun();
  const back = a.req('fr9-back');
  const d = (back.body && back.body.data) || {};
  assert(back.status === 200 && d.outcome === 'moved', `the move back, with safety on, takes out the instance's own link and isn't refused: 200 moved; got ${back.status} ${said(back)}`);
  const after = readData(a, 'fr9-node', 'the read for authors, moved back');
  assert(nothingListed(after, 'authors, moved back').length === 0, `the move back matches firmware's link exactly, so the read lists nothing for authors; got ${show(after).slice(0, 600)}`);
});

/* ───────────────────────── FR10 — the restore ───────────────────────── */

test('FR10 [story 4 AC-9; ADR 0004 § 4a]: after FR2\'s change, seed-firmware { take: [has tag] } with safety on answers 200, the read lists nothing for has tag, its description is firmware\'s again, and the reinstall route\'s dry run no longer lists it', () => {
  const a = theRun();
  const { k, description } = graph();
  const problems = [];
  const r = a.req('fr10-take');
  if (!(r.status === 200 && r.body && r.body.success === true)) problems.push(`seed-firmware { take: [has tag] }, with safety on: 200; got ${r.status} ${said(r)}`);
  try {
    problems.push(...nothingListed(readData(a, 'fr10-node', 'the read for has tag, restored'), 'has tag, restored'));
  } catch (err) { problems.push(err.message); }
  const st = a.state();
  const now = (jsonOf(st, nodeByKey(st, k.HAS_TAG)) || {}).relationshipType || {};
  if (now.description !== description) problems.push(`has tag's description is firmware's again, ${show(description)}; got ${show(now.description)}`);
  const listed = (id) => (((a.req(id).body || {}).edits || {}).first || []).some((x) => x && x.tapestryKey === k.HAS_TAG);
  if (!listed('fr10-dry-before')) problems.push(`setup: before the take, the reinstall route's dry run lists has tag; got ${said(a.req('fr10-dry-before'))}`);
  if (a.req('fr10-dry-after').status !== 200 || listed('fr10-dry-after')) problems.push(`after the take, the reinstall route's dry run answers 200 and no longer lists has tag; got ${said(a.req('fr10-dry-after'))}`);
  assert(problems.length === 0, problems.join(NL));
});

/* ───────────────────────── FR11 — with node, every item ───────────────────────── */

test('FR11 [ADR 0004 Implementation notes "Server" (with node, every item); review round 1, finding 6]: with 21 listed edits, the read with node for the one whose address sorts after the 20th lists its item, which the graph\'s read, 20 at a time, leaves out', () => {
  const a = theRun();
  const { kinds } = graph();
  kinds.forEach((x, i) => wrote(a, `fr11-desc-${i}`, `update-node of ${x.address}'s description`));
  const last = kinds[kinds.length - 1];
  const all = readData(a, 'fr11-all', `the read for the graph, ${EDITED} nostr kinds changed`);
  const listed = all.first || [];
  assert(all.count >= EDITED && listed.length === 20 && all.more >= 1 && !listed.some((x) => x && x.tapestryKey === last.key), `setup: the graph's read lists 20 of ${EDITED} or more, and ${last.address}, sorting after the 20th, isn't among them; got ${show({ count: all.count, more: all.more, listed: listed.map((x) => x && (x.address || x.type)) }).slice(0, 600)}`);
  const d = readData(a, 'fr11-node', `the read for ${last.address}`);
  const item = (d.first || [])[0] || {};
  const got = { count: d.count, nodes: d.nodes, relationships: d.relationships, more: d.more, kind: item.kind, address: item.address, tapestryKey: item.tapestryKey };
  const want = { count: 1, nodes: 1, relationships: 0, more: 0, kind: 'node', address: last.address, tapestryKey: last.key };
  assert(same(got, want), `with node, the read takes every item, not the graph's first 20, so it lists ${last.address}'s own item: ${show(want)}; got ${show(d).slice(0, 600)}`);
});

/* ───────────────────────── FR12 — only the relationships into the node ───────────────────────── */

test('FR12 [ADR 0004 § 3a "the relationships into it"; review round 1, finding 7]: after FR4\'s move, the read for firmware\'s set, the moved membership\'s from, lists nothing: with node, only the relationships into the node', () => {
  const a = theRun();
  const { k } = graph();
  wrote(a, 'fr4-move', 'move-element of authors to "relationship types for core nodes"');
  const moved = readData(a, 'fr4-node', 'the read for authors, moved');
  const from = (((moved.first || [])[0] || {}).from || {}).tapestryKey;
  assert(moved.relationships === 1 && from === k.NOSTR_SET, `setup: the read for authors lists the moved membership, from "relationship types for nostr" (FR4); got ${show(moved).slice(0, 500)}`);
  const d = readData(a, 'fr12-set', 'the read for "relationship types for nostr", the set authors left');
  const problems = nothingListed(d, '"relationship types for nostr", the moved membership\'s from: the membership runs out of it, not into it');
  assert(problems.length === 0, problems.join(NL));
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
