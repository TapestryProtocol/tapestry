'use strict';
/**
 * A core nodes graph holds the slug its concept's schema requires — its own suite, found and run by
 * test/operations.test.js; it also runs alone with node.
 *   Story: engineering-team/stories/graph-operations-first-slice/89-core-nodes-graph-slug.md (AC1–AC7, AC9)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0089-core-nodes-graph-slug.md (Decisions 1–6)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/89-core-nodes-graph-slug.test-plan.md
 *
 * Stack-free. The runs that install firmware use test/helpers/seedFirmwareFixtures.js's runSeed: the real catalog in a
 * child process over the cypher engine, with TAPESTRY_FIRMWARE_DIR naming a copy of firmware/active, as
 * seed-firmware.test.js runs it. The schema every test judges against is read from firmware/active, never written here.
 *
 * The runs:
 *   BUILT   _concepts.js's conceptNodes for coffee house, in this process, with create-concept's arguments and with the
 *           install target's (coreD, zOf, aliases, oTags: false); no graph
 *   FRESH   an empty graph: lifecycle seed-firmware; then graph create-concept for widget maker and graph list-misfits,
 *           with core nodes graph's header as concept and with none; then graph update-concept renames it gadget maker,
 *           and the two reads again. Three runs, each over the last one's graph: a request can't name a key an earlier
 *           one in its run made
 *   BEFORE  FRESH's graph after seed-firmware as an install before this story left it: each core nodes graph without
 *           the slug, and its installed record's digest and parts its content's as it now is
 *   EDITED  BEFORE, with dog's core nodes graph's description changed by hand and its record left as BEFORE made it
 *   FIRST   seedFirmwareFixtures.todaysGraph, the old install's graph, each core nodes graph without the slug: an
 *           instance the old install made before this story, with no install records
 *   ROUTE   handleCreateConcept from its source in a sandbox: todaysCreateConcept's runCreateConcept for the last
 *           version it signs, and a sandbox here that records every version, since the helper keeps only the last
 *
 *   CS1  BUILT: the core nodes graph's JSON fits firmware's core nodes graph schema, for both sets of arguments
 *   CS2  FRESH: neither list-misfits call names widget maker's core nodes graph; the one with no concept names no misfit
 *   CS3  BUILT: the section's slug is the node's word.slug and its own entry's in graph.nodes; slug, description and
 *        constituents, and no other key; description and constituents as before this story
 *   CS4  FRESH: after the rename the slug stays, and neither read names the node
 *   CS5  FRESH: no firmware node is a misfit of core nodes graph; each of firmware's core nodes graphs holds its slug
 *   CS6  ROUTE: both versions the old route signs hold the slug; the last fits the schema
 *   CS7  ROUTE: handleNormalizeSkeleton for a concept lacking its core nodes graph, and handleNormalizeJson over one\n *        that holds the slug, sign the section with slug equal to word.slug, and it fits the schema
 *   CS8  BEFORE: seed-firmware, twice: the core nodes graphs changed, the rest unchanged; then every node unchanged
 *   CS9  EDITED: the edited one kept, naming its JSON, until take names it
 *   CS10 BEFORE: status's changedSince is 0 before any run
 *   CS11 FIRST: the core nodes graphs kept with noRecord beside first contact's own; takeAll writes them
 *   CS12 the suites whose oracle tests hold the old route to the builder are where this story says they are
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');
const CC = require('../../helpers/todaysCreateConcept');

const { ROOT, TA, assert, show } = S;
const { test, run } = S.makeSuite('operations: graph create-concept and lifecycle seed-firmware — a core nodes graph holds its slug');

const CONCEPTS_JS = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const SCHEMAS_JS = path.join(ROOT, 'src/operations/catalog/graph/_schemas.js');
const NORMALIZE = path.join(ROOT, 'src/api/normalize/index.js');
const SCHEMA_FILE = path.join(F.ACTIVE, 'concepts/core-nodes-graph/json-schema.json');
const MISFITS = '/api/tapestry/graph/list-misfits';
const COFFEE_SLUG = 'core-nodes-graph-for-the-concept-of-coffee-houses';
const WIDGET_SLUG = 'core-nodes-graph-for-the-concept-of-widget-makers';
const WIDGET_NAME = 'core nodes graph for the concept of widget makers';
const DOG = `39999:${TA}:dog-core-nodes-graph`;
const HAND = 'the core nodes of dogs, as someone wrote it by hand';

// ── the schema, and how a node's JSON is judged against it ──
/** Firmware's core nodes graph schema, as the one check reads a schema: its jsonSchema section, $schema dropped. */
function coreNodesGraphSchema() {
  const schema = { ...JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8')).jsonSchema };
  delete schema.$schema;
  return schema;
}
/** `json`'s problems under firmware's core nodes graph schema, by _schemas.js's problemsOf, as messages. */
function problemsUnderSchema(json) {
  const r = require(SCHEMAS_JS).problemsOf(coreNodesGraphSchema(), json);
  assert(!r.problem, `firmware's core nodes graph schema compiles; got ${r.problem}`);
  return r.problems.map((p) => p.message);
}
const sectionOf = (json) => (json && json.coreNodesGraph) || null;

// ── BUILT ──
const COFFEE = 'coffee-house';
/** The install target's header d-tag, apart from its core nodes' coreD, as target.js can pass them. */
const SHOP = 'coffee-shop';
/** conceptNodes' core nodes graph for coffee house, with create-concept's arguments or the install target's. */
function built(which) {
  const K = require(CONCEPTS_JS);
  const CN = require(path.join(ROOT, 'src/lib/conceptNames'));
  const names = CN.deriveAllNames('coffee house', 'coffee houses');
  const args = which === 'create-concept'
    ? { names, d: COFFEE, ta: TA }
    : { names, d: SHOP, coreD: names.oSlugs.singular, ta: TA, description: 'Somewhere to buy coffee.', zOf: (slug) => `39998:${TA}:${slug}`, aliases: K.rel(), oTags: false };
  const quiet = mute();
  try { return K.conceptNodes(args).nodes.coreNodesGraph; } finally { quiet(); }
}
const BOTH = ['create-concept', 'the install target'];
/** What the commit before this story builds for coffee house's section, its header at `d`: description and constituents. */
const at = (suffix) => `39999:${TA}:${COFFEE}-${suffix}`;
const sectionBefore = (d) => ({
  description: 'the set of core nodes for the concept of coffee houses',
  constituents: {
    conceptHeader: `39998:${TA}:${d}`,
    superset: at('superset'),
    jsonSchema: at('schema'),
    primaryProperty: at('primary-property'),
    properties: at('properties'),
    propertyTreeGraph: at('property-tree-graph'),
    conceptGraph: at('concept-graph'),
    coreNodesGraph: at('core-nodes-graph'),
  },
});
/** The firmware module's notes when it loads with no instance config, kept off the suite's output. */
function mute() {
  const keep = { log: console.log, warn: console.warn };
  console.log = () => {};
  console.warn = () => {};
  return () => { console.log = keep.log; console.warn = keep.warn; };
}

// ── FRESH ──
let FA = null;
const firmwareDir = () => { if (!FA) FA = F.copyFirmware({}, { label: 'core-nodes-graph-slug-fw-' }); return FA; };
const misfits = (id, concept) => ({ id, method: 'GET', url: `${MISFITS}?${concept ? `concept=${concept}&` : ''}limit=200`, caller: 'owner' });
const post = (id, op, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller: 'owner', body });

let FRESH = null;
function fresh() {
  if (FRESH) return FRESH;
  const one = F.runSeed({ firmwareDir: firmwareDir(), requests: [F.seed('seed', 'owner')], label: 'core-nodes-graph-slug-fresh-' });
  const seeded = F.data(one, 'seed');
  const s1 = one.state();
  const header = F.nodesAt(s1, `39998:${TA}:core-nodes-graph`)[0];
  assert(header && header.props.tapestryKey, 'seed-firmware wrote core nodes graph\'s header, with a tapestryKey');
  const cng = header.props.tapestryKey;
  const two = F.runSeed({ state: s1, firmwareDir: firmwareDir(), label: 'core-nodes-graph-slug-fresh-',
    requests: [post('create', 'create-concept', { name: 'widget maker' }), misfits('named', cng), misfits('whole')] });
  const made = F.data(two, 'create');
  assert(made.outcome === 'created' && made.concept && made.concept.nodes, `create-concept made widget maker; got ${String(show(made)).slice(0, 400)}`);
  const s2 = two.state();
  const three = F.runSeed({ state: s2, firmwareDir: firmwareDir(), label: 'core-nodes-graph-slug-fresh-',
    requests: [post('rename', 'update-concept', { concept: made.concept.nodes.conceptHeader, name: 'gadget maker', plural: 'gadget makers' }), misfits('named', cng), misfits('whole')] });
  F.data(three, 'rename');
  FRESH = { seeded, s1, cng, widget: made.concept.nodes.coreNodesGraph, before: two, after: three, s3: three.state() };
  return FRESH;
}
/** A list-misfits answer, asserted 200. */
function read(run, id) {
  const r = run.req(id);
  assert(r.status === 200 && r.body && r.body.data && Array.isArray(r.body.data.elements), `${id} answers 200 with elements; got ${r.status} ${String(show(r.body)).slice(0, 400)}`);
  return r.body.data;
}
const findingsText = (e) => show(e.findings || []);

// ── BEFORE, EDITED and FIRST ──
let TARGET = null;
async function coreNodesGraphAddresses() {
  if (!TARGET) TARGET = (await F.buildTarget(firmwareDir(), TA)).nodes.filter((n) => n.role === 'coreNodesGraph').map((n) => n.address);
  return TARGET;
}
/** The json tag node of `node` in `s`. */
function jsonTagNode(s, node) {
  const tags = F.relsOf(s, { type: 'HAS_TAG', from: node.eid }).map((r) => r.toNode).filter((t) => t && t.props.type === 'json');
  assert(tags.length === 1, `${node.props.uuid} has one json tag node; got ${tags.length}`);
  return tags[0];
}
/** Edit the section of a node's json tag in place. */
function editSection(s, node, fn) {
  const t = jsonTagNode(s, node);
  const j = JSON.parse(t.props.value);
  fn(j.coreNodesGraph);
  t.props.value = JSON.stringify(j);
}

/**
 * FRESH's graph after seed-firmware, as an install before this story left it: each core nodes graph's section without
 * its slug, and its installed record's digest and parts set to _seed.js's contentOf of the node as it now is; the rest
 * of the record as it was. It asserts it rewrote each of firmware's core nodes graphs (41 on firmware 1.0.0).
 */
async function beforeGraph() {
  const { contentOf } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
  const s = JSON.parse(JSON.stringify(fresh().s1));
  let changed = 0;
  for (const address of await coreNodesGraphAddresses()) {
    const n = F.nodesAt(s, address)[0];
    if (!n) continue;
    editSection(s, n, (section) => { delete section.slug; });
    const c = contentOf({ name: n.props.name, tags: F.tagsOf(s, n) });
    const rec = F.propJson(n, 'installed');
    assert(rec && typeof rec.digest === 'string', `${address} has seed-firmware's installed record`);
    const moved = { ...rec, digest: c.digest, parts: c.parts };
    n.props.installed = typeof n.props.installed === 'string' ? JSON.stringify(moved) : moved;
    changed++;
  }
  assert(changed === F.census().concepts, `BEFORE rewrites each of firmware's ${F.census().concepts} core nodes graphs; got ${changed}`);
  return s;
}
/** BEFORE, with dog's core nodes graph description edited by hand, its record as BEFORE left it. */
async function editedGraph() {
  const s = await beforeGraph();
  editSection(s, F.nodesAt(s, DOG)[0], (section) => { section.description = HAND; });
  return s;
}
/** The old install's graph, each core nodes graph's section without its slug; no install records. */
async function firstGraph(o) {
  const addresses = new Set([...o.letters.values()].filter((l) => l.role === 'coreNodesGraph').map((l) => l.address));
  return F.todaysGraph(o, { edit: (s, nodes) => { for (const address of addresses) editSection(s, nodes.get(address), (section) => { delete section.slug; }); } });
}

// ── ROUTE ──
/**
 * The old routes from their source, in a sandbox like todaysCreateConcept.js's, whose recorder keeps every version each
 * signs: the name functions and handleCreateConcept from that helper's source(), and from src/api/normalize/index.js
 * deriveSlug, toCamelCase, regenerateJson, NODE_ROLES, handleNormalizeSkeleton and handleNormalizeJson. `cypher(q, p)`
 * answers the routes' reads; a firmware concept's superset read is answered as that helper answers it.
 * → { ctx, signed: [{ uuid, tags }] }
 */
function routeSandbox(cypher = () => []) {
  const firmware = require(path.join(ROOT, 'src/api/normalize/firmware.js'));
  // A JSON schema's word types from their home (story graph-operations-first-slice #120, ADR 0120 Decision 3).
  const { JSON_SCHEMA_WORD_TYPES } = require(path.join(ROOT, 'src/lib/jsonSchemaWordTypes.js'));
  const REL = Object.fromEntries(['CLASS_THREAD_INITIATION', 'CLASS_THREAD_PROPAGATION', 'CLASS_THREAD_TERMINATION', 'CORE_NODE_JSON_SCHEMA', 'CORE_NODE_PRIMARY_PROPERTY',
    'CORE_NODE_PROPERTIES', 'CORE_NODE_PROPERTY_TREE_GRAPH', 'CORE_NODE_CORE_GRAPH', 'CORE_NODE_CONCEPT_GRAPH', 'PROPERTY_MEMBERSHIP', 'PROPERTY_ENUMERATION'].map((k) => [k, firmware.relAlias(k)]));
  const signed = [];
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    JSON, Object, Set, Map, Math, Date, Array, String, Number, Promise,
    getPrivkey: () => new Uint8Array(32),
    nt: () => ({ getPublicKey: () => TA }),
    runCypher: async (q, p) => (/IS_THE_CONCEPT_FOR\]->\(sup:Superset\)/.test(q) && p && p.fwConceptUuid ? [{ supersetUuid: `39999:${TA}:${p.fwConceptUuid.split(':')[2]}-superset` }] : cypher(String(q), p || {})),
    writeCypher: async () => [],
    randomDTag: () => 'random',
    dtag: require(path.join(ROOT, 'src/lib/dtag.js')),
    signAndFinalize: (t) => ({ ...t, tags: t.tags.map((x) => [...x]), id: null, pubkey: TA, sig: null, created_at: 0 }),
    publishToStrfry: async () => {},
    importEventDirect: async (event, uuid) => { signed.push({ uuid, tags: event.tags.map((x) => [...x]) }); },
    firmware: { conceptUuid: (slug) => `39998:${TA}:${slug}`, JSON_SCHEMA_WORD_TYPES },
    firmwareLock: { isInstallRequest: () => true, refuseLockedAddresses: () => false, refuseLockedWrite: () => false, refuseLockedNode: () => false, refuseLockedLink: () => false },
    JSON_SCHEMA_WORD_TYPES,
    REL,
    primaryLink: require(path.join(ROOT, 'src/lib/primaryPropertyLink.js')), // the patterns of story graph-operations-first-slice #139
  };
  vm.createContext(ctx);
  const src = CC.source();
  const text = fs.readFileSync(NORMALIZE, 'utf8');
  const specsStart = text.indexOf('const SKELETON_ROLE_SPECS =');
  const specsEnd = text.indexOf('/** Deterministic d-tag', specsStart);
  assert(specsStart >= 0 && specsEnd > specsStart, 'src/api/normalize/index.js declares SKELETON_ROLE_SPECS..JSON_NODE_SPECS');
  const sharedConsts = text.slice(specsStart, specsEnd);
  const own = ['deriveSlug', 'toCamelCase', 'regenerateJson', 'handleNormalizeSkeleton', 'handleNormalizeJson'].map((f) => body(text, f)).join('\n');
  vm.runInContext(`${src.names}\n${src.handler}\n${sharedConsts}\n${own}\nthis.handleCreateConcept = handleCreateConcept; this.handleNormalizeSkeleton = handleNormalizeSkeleton; this.handleNormalizeJson = handleNormalizeJson;`,
    ctx, { filename: 'src/api/normalize/index.js (old routes, sandboxed)' });
  return { ctx, signed };
}
/** One route run in the sandbox with `body` → { answer, signed }. */
async function runRoute(handler, body, cypher) {
  const { ctx, signed } = routeSandbox(cypher);
  let answer = null;
  const res = { json(x) { answer = x; return res; }, status() { return res; } };
  await ctx[handler]({ body }, res);
  assert(answer && answer.success === true, `${handler} answers success in the sandbox; got ${show(answer)}`);
  return { answer, signed };
}
/** Every version of each node handleCreateConcept signs for `name`, in order. */
async function routeVersions(name) {
  return (await runRoute('handleCreateConcept', { name })).signed;
}
const jsonOfTags = (tags) => { const t = (tags || []).find((x) => x[0] === 'json'); return t ? JSON.parse(t[1]) : null; };
const isCoreNodesGraph = (j) => !!(j && j.word && Array.isArray(j.word.wordTypes) && j.word.wordTypes.includes('coreNodesGraph'));

/** The body of the function `name` in `text`: from its declaration to the next top-level function. */
function body(text, name) {
  const start = text.search(new RegExp(`^(async )?function ${name}\\(`, 'm'));
  assert(start >= 0, `src/api/normalize/index.js holds function ${name}`);
  const rest = text.slice(start + 1);
  const end = rest.search(/^(async )?function \w+\(/m);
  return text.slice(start, start + 1 + (end < 0 ? rest.length : end));
}

// ── AC1 ──
test('CS1 [AC1, Decision 6]: BUILT: the core nodes graph conceptNodes builds fits firmware\'s core nodes graph schema, with create-concept\'s arguments and with the install target\'s', () => {
  for (const which of BOTH) {
    const problems = problemsUnderSchema(built(which).json);
    assert(problems.length === 0, `with ${which}'s arguments, coffee house's core nodes graph fits firmware's schema for one; got ${show(problems)}`);
  }
});

test('CS2 [AC1, Decision 6]: FRESH: after seed-firmware and create-concept, list-misfits with core nodes graph as concept doesn\'t name widget maker\'s core nodes graph and judged it; with no concept, no misfit and no core nodes graph finding', () => {
  const f = fresh();
  const named = read(f.before, 'named');
  const listed = named.elements.find((e) => e.tapestryKey === f.widget);
  assert(!listed, `core nodes graph's own read doesn't name ${WIDGET_NAME}; got ${String(show(listed)).slice(0, 500)}`);
  assert(named.judged === F.census().concepts + 1, `it judged every concept's core nodes graph, firmware's ${F.census().concepts} and widget maker's; got judged ${named.judged}`);
  const whole = read(f.before, 'whole');
  assert(whole.misfits === 0, `with no concept, the top level names no misfit; got misfits ${whole.misfits}: ${show(whole.elements.filter((e) => e.outcome === 'misfit').map((e) => [e.name, e.findings])).slice(0, 500)}`);
  const cng = whole.elements.filter((e) => (e.concepts || []).some((c) => c.tapestryKey === f.cng && c.outcome === 'misfit') || /core nodes graph/.test(findingsText(e)));
  assert(cng.length === 0, `no node is named with a core nodes graph finding; got ${show(cng.map((e) => e.name))}`);
});

// ── AC2 ──
test('CS3 [AC2, Decisions 2 and 3]: BUILT: the section\'s slug is the node\'s word.slug and its own entry\'s in graph.nodes; its keys are slug, description and constituents; description and constituents as before this story', () => {
  for (const which of BOTH) {
    const n = built(which);
    const section = sectionOf(n.json);
    assert(section && section.slug === n.json.word.slug && section.slug === COFFEE_SLUG, `with ${which}'s arguments, coreNodesGraph.slug is word.slug, ${COFFEE_SLUG}; got ${show(section && section.slug)}`);
    const self = n.json.graph.nodes.find((x) => x.uuid === n.uuid);
    assert(self && self.slug === section.slug, `with ${which}'s arguments, it is the slug by which graph.nodes names the node itself; got ${show(self)}`);
    assert(show(Object.keys(section).sort()) === show(['constituents', 'description', 'slug']), `with ${which}'s arguments, the section holds slug, description and constituents and no other key; got ${show(Object.keys(section))}`);
    const before = sectionBefore(which === 'create-concept' ? COFFEE : SHOP);
    assert(section.description === before.description && F.sameJson(section.constituents, before.constituents), `with ${which}'s arguments, description and constituents are as before; got ${show({ description: section.description, constituents: section.constituents })}`);
  }
});

// ── AC3 ──
test('CS4 [AC3, Decision 2]: FRESH: after update-concept renames widget maker, its core nodes graph has the new name, keeps its slug, and neither read names it', () => {
  const f = fresh();
  const n = F.byKey(f.s3, f.widget);
  const j = F.jsonTagOf(f.s3, n);
  assert(j.word.name === 'core nodes graph for the concept of gadget makers', `the rename moved the node's word.name; got ${show(j.word.name)}`);
  assert(sectionOf(j).slug === WIDGET_SLUG, `its section's slug is still ${WIDGET_SLUG}; got ${show(sectionOf(j).slug)}`);
  const named = read(f.after, 'named');
  assert(!named.elements.some((e) => e.tapestryKey === f.widget), `core nodes graph's own read doesn't name it after the rename; got ${String(show(named.elements.find((e) => e.tapestryKey === f.widget))).slice(0, 400)}`);
  const whole = read(f.after, 'whole');
  assert(!whole.elements.some((e) => e.tapestryKey === f.widget), `the read with no concept doesn't name it after the rename; got ${String(show(whole.elements.find((e) => e.tapestryKey === f.widget))).slice(0, 400)}`);
});

// ── AC4 ──
test('CS5 [AC4, Decision 5]: FRESH: no firmware node is a misfit of core nodes graph, and each of firmware\'s core nodes graphs holds its own word.slug in the section', async () => {
  const f = fresh();
  const whole = read(f.before, 'whole');
  const off = whole.firmware.elements.filter((e) => (e.concepts || []).some((c) => c.tapestryKey === f.cng && c.outcome === 'misfit'));
  assert(off.length === 0, `no firmware node fails core nodes graph; ${off.length} do, the first: ${show(off.slice(0, 2).map((e) => [e.name, e.findings])).slice(0, 500)}`);
  const addresses = await coreNodesGraphAddresses();
  assert(addresses.length === F.census().concepts, `the target lists one core nodes graph a concept, ${F.census().concepts}; got ${addresses.length}`);
  const bad = [];
  for (const address of addresses) {
    const j = F.jsonTagOf(f.s1, F.nodesAt(f.s1, address)[0]);
    if (!j || !sectionOf(j) || sectionOf(j).slug !== j.word.slug) bad.push(address.split(':')[2]);
  }
  assert(bad.length === 0, `each firmware core nodes graph holds its word.slug in the section; ${bad.length} don't: ${show(bad.slice(0, 5))}`);
});

// ── AC5 ──
test('CS6 [AC5, Decision 4]: ROUTE: both versions of the core nodes graph handleCreateConcept signs hold its word.slug in the section, and the last fits firmware\'s schema', async () => {
  const versions = (await routeVersions('coffee house')).map((v) => jsonOfTags(v.tags)).filter(isCoreNodesGraph);
  assert(versions.length === 2, `the old route signs the core nodes graph twice; got ${versions.length}`);
  assert(versions[0].coreNodesGraph.constituents.coreNodesGraph === '' && versions[1].coreNodesGraph.constituents.coreNodesGraph !== '', 'the first version has no address for itself yet, the last has');
  versions.forEach((j, i) => {
    assert(sectionOf(j).slug === j.word.slug && j.word.slug === COFFEE_SLUG, `version ${i + 1}'s section slug is its word.slug, ${COFFEE_SLUG}; got ${show(sectionOf(j).slug)}`);
    assert(show(Object.keys(sectionOf(j)).sort()) === show(['constituents', 'description', 'slug']), `version ${i + 1}'s section holds slug, description and constituents and no other key; got ${show(Object.keys(sectionOf(j)))}`);
  });
  const last = await CC.runCreateConcept({ body: { name: 'coffee house' }, ta: TA });
  const lastJson = last.events.map((e) => jsonOfTags(e.tags)).find(isCoreNodesGraph);
  assert(F.sameJson(lastJson, versions[1]), 'todaysCreateConcept\'s last version is the sandbox\'s last');
  const problems = problemsUnderSchema(lastJson);
  assert(problems.length === 0, `the last version fits firmware's core nodes graph schema; got ${show(problems)}`);
});

test('CS7 [AC5, Decision 4]: ROUTE: handleNormalizeSkeleton, run from its source for a concept that lacks its core nodes graph, and handleNormalizeJson, run over a core nodes graph that holds the slug, each sign the section with slug equal to word.slug, and the JSON fits firmware\'s schema', async () => {
  const header = `39998:${TA}:${COFFEE}`;
  const found = { uuid: header, name: 'coffee house', pubkey: TA, kind: 39998, nameTag: 'coffee house', plural: 'coffee houses', slug: COFFEE };
  const held = { supersetUuid: at('superset'), schemaUuid: at('schema'), primaryPropUuid: at('primary-property'), primaryPropName: 'coffee house', propsUuid: at('properties'), conceptGraphUuid: at('concept-graph'), propGraphUuid: at('property-tree-graph'), coreGraphUuid: null };
  const skeleton = await runRoute('handleNormalizeSkeleton', { concept: 'coffee house' }, (q) => {
    if (/AS propsUuid/.test(q)) return [held];
    if (/h\.name = \$name/.test(q)) return [found];
    return [];
  });
  assert(show(skeleton.answer.created.map((c) => c.role)) === show(['Core Nodes Graph']), `the skeleton route makes the core nodes graph alone; got ${show(skeleton.answer.created)}`);
  const old = built('create-concept');
  const regenerated = await runRoute('handleNormalizeJson', { concept: 'coffee house', node: 'core-graph' }, (q, p) => {
    if (/AS coreGraphName/.test(q)) return [{ headerUuid: header, headerName: 'coffee house', pubkey: TA, kind: 39998, nameTag: 'coffee house', plural: 'coffee houses', slug: COFFEE, dTag: COFFEE, coreGraphUuid: old.uuid }];
    if (/ORDER BY t\.uuid/.test(q) && p.uuid === old.uuid) return old.tags.map(([type, value]) => ({ type, value }));
    return [];
  });
  for (const [route, run] of [['handleNormalizeSkeleton', skeleton], ['handleNormalizeJson', regenerated]]) {
    const versions = run.signed.map((v) => jsonOfTags(v.tags)).filter((j) => j && sectionOf(j));
    assert(versions.length === 1, `${route} signs one core nodes graph with a coreNodesGraph section; got ${versions.length}`);
    const j = versions[0];
    assert(sectionOf(j).slug === j.word.slug && j.word.slug === COFFEE_SLUG, `${route}: the section's slug is word.slug, ${COFFEE_SLUG}; got ${show({ section: sectionOf(j).slug, word: j.word.slug })}`);
    assert(show(Object.keys(sectionOf(j)).sort()) === show(['constituents', 'description', 'slug']), `${route}: the section holds slug, description and constituents; got ${show(Object.keys(sectionOf(j)))}`);
    const problems = problemsUnderSchema(j);
    assert(problems.length === 0, `${route}: what it signs fits firmware's core nodes graph schema; got ${show(problems)}`);
  }
});

// ── AC6 ──
test('CS8 [AC6, Decision 5]: BEFORE: seed-firmware answers each core nodes graph changed and writes its slug, the rest unchanged, with one change entry; a second run answers every node unchanged', async () => {
  const c = F.census();
  const s = await beforeGraph();
  const a = F.runSeed({ state: s, firmwareDir: firmwareDir(), requests: [F.seed('first', 'owner'), F.seed('second', 'owner')], label: 'core-nodes-graph-slug-before-' });
  const d = F.data(a, 'first');
  const counts = Object.fromEntries(Object.entries(d.counts).filter(([, v]) => v));
  assert(show(counts) === show({ changed: c.concepts, unchanged: c.total - c.concepts }), `${c.concepts} changed and ${c.total - c.concepts} unchanged, nothing else; got ${show(d.counts)}`);
  const odd = (d.nodes || []).filter((e) => e.role !== 'coreNodesGraph' || e.outcome !== 'changed' || e.parts);
  assert((d.nodes || []).length === c.concepts && odd.length === 0, `each entry is a core nodes graph, changed, with no parts; got ${(d.nodes || []).length}, odd ${show(odd.slice(0, 2))}`);
  assert(d.change && d.rulesCheck && d.rulesCheck.findings === 0, `one change entry, and rules check finds nothing; got ${show({ change: !!d.change, rulesCheck: d.rulesCheck && d.rulesCheck.findings })}`);
  assert(d.version === fresh().seeded.version && d.source && d.source.digest === fresh().seeded.source.digest, `the install's version and the same source digest as the install's; got ${show({ version: d.version, digest: d.source && d.source.digest })}`);
  const again = F.data(a, 'second');
  assert(F.countOf(again, 'unchanged') === c.total && again.change === null, `the second run: every node unchanged, no change entry; got ${show(again.counts)}`);
  const { contentOf } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
  const after = a.state();
  const bad = [];
  for (const address of await coreNodesGraphAddresses()) {
    const n = F.nodesAt(after, address)[0];
    const j = F.jsonTagOf(after, n);
    if (sectionOf(j).slug !== j.word.slug || F.propJson(n, 'installed').digest !== contentOf({ name: n.props.name, tags: F.tagsOf(after, n) }).digest) bad.push(address.split(':')[2]);
  }
  assert(bad.length === 0, `after the first run each holds its slug and its record's digest is its content's; ${bad.length} don't: ${show(bad.slice(0, 5))}`);
});

test('CS9 [AC6, Decision 5]: EDITED: dog\'s hand-edited core nodes graph is kept, naming its JSON, the other core nodes graphs changed; take writes it, with its slug and the firmware\'s description', async () => {
  const c = F.census();
  const s = await editedGraph();
  const a = F.runSeed({ state: s, firmwareDir: firmwareDir(), requests: [F.seed('first', 'owner'), F.seed('take', 'owner', { take: [DOG] })], label: 'core-nodes-graph-slug-edited-' });
  const d = F.data(a, 'first');
  assert(F.countOf(d, 'changed') === c.concepts - 1 && F.countOf(d, 'kept') === 1, `${c.concepts - 1} changed, 1 kept; got ${show(d.counts)}`);
  const kept = F.entriesByAddress(d).get(DOG);
  assert(kept && kept.outcome === 'kept' && show(kept.parts) === show(['json']) && show(kept.fromSource) === show(['json']), `dog's core nodes graph is kept with parts ["json"] and fromSource ["json"]; got ${show(kept)}`);
  const took = F.data(a, 'take');
  const e = F.entriesByAddress(took).get(DOG);
  assert(e && e.outcome === 'changed', `take names it: changed; got ${show(e)}`);
  const after = a.state();
  const j = F.jsonTagOf(after, F.nodesAt(after, DOG)[0]);
  assert(sectionOf(j).slug === j.word.slug && sectionOf(j).description === 'the set of core nodes for the concept of dogs', `it then holds its slug and the firmware's description; got ${String(show(sectionOf(j))).slice(0, 300)}`);
});

test('CS10 [AC6, Decision 5]: BEFORE: lifecycle status before any run counts no node changed since the install', async () => {
  const s = await beforeGraph();
  const st = F.statusFirmware(s, { firmwareDir: firmwareDir() });
  assert(st.part && st.part.seeded && st.part.seeded.changedSince === 0, `seeded.changedSince is 0: status compares each node with its own record, not with the target; got ${String(show(st.part && st.part.seeded)).slice(0, 300)}`);
});

// ── AC7 ──
test('CS11 [AC7, Decision 5]: FIRST: each core nodes graph is kept with noRecord, naming its JSON, beside the nodes first contact keeps today; takeAll writes each, with its slug, and names it in letterOutOfDate', async () => {
  const c = F.census();
  const o = await F.oracle(firmwareDir());
  const s = await firstGraph(o);
  const addresses = [...o.letters.values()].filter((l) => l.role === 'coreNodesGraph').map((l) => l.address);
  assert(addresses.length === c.concepts, `the old install signs one core nodes graph a concept; got ${addresses.length}`);
  const a = F.runSeed({ state: s, firmwareDir: firmwareDir(), requests: [F.seed('first', 'owner'), F.seed('all', 'owner', { takeAll: true })], label: 'core-nodes-graph-slug-first-' });
  const d = F.data(a, 'first');
  const by = F.entriesByAddress(d);
  const off = addresses.filter((x) => { const e = by.get(x); return !e || e.outcome !== 'kept' || e.noRecord !== true || show(e.parts) !== show(['json']); });
  assert(off.length === 0, `each core nodes graph is kept with noRecord and parts ["json"]; ${off.length} aren't, the first, ${off[0] && off[0].split(':')[2]}: ${show(by.get(off[0]) || 'no entry, so unchanged')}`);
  assert(F.countOf(d, 'kept') === F.keptOnFirstContact(o).length + c.concepts && !F.countOf(d, 'changed'), `kept is first contact's own ${F.keptOnFirstContact(o).length} and the ${c.concepts}, nothing changed; got ${show(d.counts)}`);
  const all = F.data(a, 'all');
  const late = new Set((all.letterOutOfDate || []).map((x) => (typeof x === 'string' ? x : x.address || x.tapestryKey)));
  const allBy = F.entriesByAddress(all);
  const after = a.state();
  const bad = [];
  for (const address of addresses) {
    const n = F.nodesAt(after, address)[0];
    const j = F.jsonTagOf(after, n);
    const e = allBy.get(address);
    if (!e || e.outcome !== 'changed' || sectionOf(j).slug !== j.word.slug || !(late.has(address) || late.has(n.props.tapestryKey))) bad.push({ at: address.split(':')[2], outcome: e && e.outcome, slug: sectionOf(j).slug });
  }
  assert(bad.length === 0, `takeAll: each changed, holding its slug, and in letterOutOfDate; ${bad.length} aren't: ${show(bad.slice(0, 3))}`);
});

// ── AC9 ──
test('CS12 [AC5, AC9]: the oracle tests that hold the old route to the builder are where this story names them', () => {
  const at = {
    'test/operations/graph/create-concept.test.js': ['CC2'],
    'test/operations/graph/list-misfits-whole-graph.test.js': ['LW5'],
    'test/operations/lifecycle/seed-firmware-oracles.test.js': ['SO1'],
    'test/operations/lifecycle/seed-firmware-target.test.js': ['ST2', 'ST4'],
    'test/operations/lifecycle/seed-firmware-plan.test.js': ['SP3', 'SP5'],
    'test/operations/lifecycle/seed-firmware.test.js': ['SF3', 'SF22', 'SF23'],
  };
  for (const [file, ids] of Object.entries(at)) {
    const p = path.join(ROOT, file);
    assert(fs.existsSync(p), `${file} is there`);
    const text = fs.readFileSync(p, 'utf8');
    for (const id of ids) assert(new RegExp(`test\\('${id}[ :]`).test(text), `${file} holds ${id}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
