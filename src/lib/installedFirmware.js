'use strict';
/**
 * The installed firmware, read from the graph (story graph-operations-first-slice #80; ADR
 * graph-operations-first-slice/0080). One module answers what code needs to know of the firmware an instance has
 * installed, whichever way it was installed: from the graph, through a snapshot loaded ahead of use, and from the kernel
 * table below before the first load and for whatever the graph doesn't hold.
 *
 *   KERNEL                    the kernel table (Decision 2), frozen: { headerKind, slugs, types }
 *   MAX_AGE_MS                5,000: how old a snapshot may be before ensure loads again
 *   await ensure(read, { now })  loads the snapshot, or loads it again when it is older than MAX_AGE_MS, when the clock
 *                             reads earlier than its load, or after invalidate(); now is a number of ms or a function
 *                             answering one (Date.now by default); read(cypher, params) answers rows. Two calls at once
 *                             share one load, and one that waited on a load invalidate() outdated loads again. A load
 *                             that fails throws, and the snapshot it had stays (Decisions 4 and 6); problems() then
 *                             says so until a load succeeds (story graph-operations-first-slice #93, review round 1)
 *   await ensure(read, { now, current: true })  the same, and a snapshot young enough answers only while the graph's
 *                             installed-firmware list is the one it was loaded from: one small read compares the list's
 *                             stamp, so a list that any process wrote, or a restored graph holds, is loaded by the next
 *                             such call. callOperation asks for it (ADR graph-operations-first-slice/0080, Amendment 1)
 *   invalidate()              the next ensure loads
 *   relName(slug)             the Neo4j name of a relationship type, such as IS_THE_CONCEPT_FOR for
 *                             CLASS_THREAD_INITIATION; a name that is itself an alias is answered as given; an unknown
 *                             one throws
 *   rel()                     { INIT, PROP, TERM, SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH, MEMBER, ENUM }, each
 *                             through relName
 *   relationshipTypes()       { <slug>: { relationshipType: { slug, alias, category, … }, … } }: firmware's types only
 *   typeAddress(slug)         the address of firmware's relationship-type element for a slug, as the last load found it in
 *                             the graph; null before a load, and for a type the graph's firmware doesn't hold
 *   conceptAddress(slug)      39998:<assistant>:<slug> for a slug of the kernel table, or one whose header the installed
 *                             list names; null otherwise, and with no assistant key
 *   installed()               { source, version, at, nodes (a Set of addresses), relationships ([{ from, type, to }]) }:
 *                             seed-firmware's installed-firmware graph, or source null and empty lists (Decision 7)
 *   problems()                what the last load found wrong, each { code, message }: no-assistant, differs-from-kernel,
 *                             duplicate-type, unreadable-type, unreadable-list (Decisions 3, 5 and 8), unreadable-rule,
 *                             duplicate-rule (story graph-operations-first-slice #111); and load-failed,
 *                             after it, when a later load threw
 *   concepts()                the installed firmware's concepts, [{ slug, address }] ordered by slug (story
 *                             graph-operations-first-slice #96, ADR graph-operations-first-slice/0096 Decision 1): with an
 *                             installed list, each header address it names under the assistant, the slug its d-tag; with
 *                             none, or one that names no such header, the kernel's slugs at their addresses; with no
 *                             assistant key, the kernel's slugs, address null
 *   basis()                   'list' when concepts() comes from an installed list, 'kernel' otherwise (Decision 1)
 *   graphRules()              the rulebook the graph holds (story graph-operations-first-slice #111, ADR
 *                             graph-operations-first-slice/0111 Decision 1): [{ address, name, number, status, json }]
 *                             ordered by name, from the graph-rule concept's elements; [] before the first load, with
 *                             no assistant key, and over a graph with no rule. Its problems are unreadable-rule and
 *                             duplicate-rule
 *   ownsHeader(address)       whether address is a concept header under the assistant, 39998:<assistant>:<slug> with a
 *                             slug; false with no assistant key (ADR graph-operations-first-slice/0113 Decision 3)
 *
 * Which relationship-type elements are firmware's (Decision 3): with an installed list, those whose address it names;
 * with none, those the assistant signed whose relationshipType.slug the kernel holds. An element of anyone else's is
 * ignored, unreported. The getters answer from the newest snapshot this process loaded, so a long call may see firmware's
 * answers change when another call's ensure loads (Decision 6).
 *
 * The getters run no statement. Nothing is opened when the module loads: the assistant's key, the LMDB and seed-firmware's
 * installer (for the installed-firmware graph's address) are required when first needed. It never requires the
 * firmware's files module and reads no file of the firmware.
 */

const MAX_AGE_MS = 5000;
/** A name that may be written into a statement's text, as import nostr and export nostr test one. */
const TYPE = /^[A-Z][A-Z0-9_]{0,63}$/;
const LMDB_PREFIX = 'lmdb:';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
function deepFreeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const v of Object.values(x)) deepFreeze(v);
  }
  return x;
}

/**
 * The kernel table (Decision 2): the one place for the assumption that firmware keeps today's slugs and that a firmware
 * concept's header sits at 39998:<assistant>:<slug>. The assistant is read at each call, never kept here.
 * referenceSuperset is the same kind of assumption for a community reference (Decision 3, as amended): for a firmware
 * concept that references a curator's concept 39998:<curator>:<d>, today's install links the concept's superset to
 * 39999:<curator>:<d>-superset (src/firmware/install.js, its community-reference pass).
 */
const KERNEL = deepFreeze({
  headerKind: 39998,
  referenceSuperset: { kind: 39999, suffix: '-superset' },
  slugs: [
    'word', 'relationship', 'graph', 'set', 'concept-header', 'property', 'superset', 'primary-property',
    'core-nodes-graph', 'concept-graph', 'validation-tool', 'relationship-type', 'property-tree-graph', 'json-schema',
    'properties-set', 'graph-rule',
    // graph list-tapestries names tapestry (ADR tapestry-explorer-read/0003, Amendment 3).
    'tapestry',
  ],
  types: [
    { slug: 'CLASS_THREAD_INITIATION', alias: 'IS_THE_CONCEPT_FOR', category: 'classThread' },
    { slug: 'CLASS_THREAD_PROPAGATION', alias: 'IS_A_SUPERSET_OF', category: 'classThread' },
    { slug: 'CLASS_THREAD_TERMINATION', alias: 'HAS_ELEMENT', category: 'classThread' },
    { slug: 'CORE_NODE_JSON_SCHEMA', alias: 'IS_THE_JSON_SCHEMA_FOR', category: 'coreNodeWiring' },
    { slug: 'CORE_NODE_PRIMARY_PROPERTY', alias: 'IS_THE_PRIMARY_PROPERTY_FOR', category: 'coreNodeWiring' },
    { slug: 'CORE_NODE_PROPERTIES', alias: 'IS_THE_PROPERTIES_SET_FOR', category: 'coreNodeWiring' },
    { slug: 'CORE_NODE_PROPERTY_TREE_GRAPH', alias: 'IS_THE_PROPERTY_TREE_GRAPH_FOR', category: 'coreNodeWiring' },
    { slug: 'CORE_NODE_CORE_GRAPH', alias: 'IS_THE_CORE_GRAPH_FOR', category: 'coreNodeWiring' },
    { slug: 'CORE_NODE_CONCEPT_GRAPH', alias: 'IS_THE_CONCEPT_GRAPH_FOR', category: 'coreNodeWiring' },
    { slug: 'PROPERTY_MEMBERSHIP', alias: 'IS_A_PROPERTY_OF', category: 'propertyTree' },
    { slug: 'PROPERTY_ENUMERATION', alias: 'ENUMERATES', category: 'propertyTree' },
    { slug: 'AUTHORS', alias: 'AUTHORS', category: 'nostr' },
    { slug: 'HAS_TAG', alias: 'HAS_TAG', category: 'nostr' },
    { slug: 'REFERENCES', alias: 'REFERENCES', category: 'nostr' },
  ],
});

/** The keys rel() answers, as catalog/graph/_concepts.js's rel() does, each a canonical slug. */
const REL_KEYS = Object.freeze({
  INIT: 'CLASS_THREAD_INITIATION', PROP: 'CLASS_THREAD_PROPAGATION', TERM: 'CLASS_THREAD_TERMINATION',
  SCHEMA: 'CORE_NODE_JSON_SCHEMA', PRIMARY: 'CORE_NODE_PRIMARY_PROPERTY', PROPERTIES: 'CORE_NODE_PROPERTIES',
  TREE: 'CORE_NODE_PROPERTY_TREE_GRAPH', CORE: 'CORE_NODE_CORE_GRAPH', GRAPH: 'CORE_NODE_CONCEPT_GRAPH',
  MEMBER: 'PROPERTY_MEMBERSHIP', ENUM: 'PROPERTY_ENUMERATION',
});

const KERNEL_BY_SLUG = new Map(KERNEL.types.map((t) => [t.slug, t]));
const kernelAlias = (slug) => KERNEL_BY_SLUG.get(slug).alias;
/** The address rule (Decision 2): a firmware concept's header, under the instance's assistant `ta`, its slug the d-tag. */
const addressOf = (ta, slug) => `${KERNEL.headerKind}:${ta}:${slug}`;

// ── the snapshot ──

const NO_LIST = Object.freeze({ source: null, version: null, at: null, nodes: Object.freeze([]), named: Object.freeze([]), relationships: Object.freeze([]) });
const NO_NODES = new Set();

/** A snapshot from relationship types by slug, a list and problems; its lookups made once. */
function snapshotOf({ types, addresses = new Map(), list = NO_LIST, problems = [], at = null, generation = 0, rules = [] }) {
  const aliases = new Map();
  for (const [slug, data] of types) aliases.set(slug, data.relationshipType.alias);
  const namedList = Array.isArray(list.named) && list.named.length ? list.named : list.nodes;
  return {
    at, generation,
    types,
    addresses,
    aliases,
    byAlias: new Set(aliases.values()),
    list,
    listed: list.nodes.length ? new Set(list.nodes) : NO_NODES,
    named: namedList.length ? new Set(namedList) : NO_NODES,
    problems: deepFreeze(problems.map((p) => ({ ...p }))),
    rules: deepFreeze(rules),
  };
}
const kernelTypes = () => new Map(KERNEL.types.map((t) => [t.slug, deepFreeze({ relationshipType: { slug: t.slug, alias: t.alias, category: t.category } })]));

const KERNEL_SNAPSHOT = snapshotOf({ types: kernelTypes() });
let snapshot = null;
let loading = null;
let generation = 0;
/** The last load's failure, { code: 'load-failed', message }, until a load succeeds. */
let failure = null;
/** How many loads this process has begun; each snapshot carries its load's number. */
let loadsBegun = 0;

const current = () => snapshot || KERNEL_SNAPSHOT;

// ── the reads (Decision 3) ──

/**
 * F1: every element on the relationship-type concept's class thread, its author and its json tag. The path down the
 * concept's sets has no bound: Neo4j uses a relationship once a path, so a loop ends it, and an element any depth down is
 * one the reader sees (ADR Decision 3).
 */
const ELEMENTS = (INIT, PROP, TERM, TAG) => `MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e)
WITH DISTINCT e
OPTIONAL MATCH (e)-[:${TAG}]->(t:NostrEventTag {type: 'json'})
RETURN e.uuid AS address, e.pubkey AS author, t.value AS json`;

/**
 * F3 (story graph-operations-first-slice #111, ADR graph-operations-first-slice/0111 Decision 1): every element on the
 * graph-rule concept's class thread, its author, its node's name and its json tag. F1 with one more column; F1's own
 * text is left as it is.
 */
const RULE_ELEMENTS = (INIT, PROP, TERM, TAG) => `MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e)
WITH DISTINCT e
OPTIONAL MATCH (e)-[:${TAG}]->(t:NostrEventTag {type: 'json'})
RETURN e.uuid AS address, e.pubkey AS author, e.name AS name, t.value AS json`;

/** F2: the installed-firmware graph's json and its mark, as lifecycle/_seed.js's seeded reads them. */
const LIST = (TAG) => `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid})-[:${TAG}]->(t:NostrEventTag {type: 'json'})
RETURN t.value AS json, n.installed AS installed`;

/** Whether this instance runs firmware v2, seeded by lifecycle seed-warp (ADR fibercode-v2/0001). */
function isV2() {
  return process.env.TAPESTRY_FIRMWARE === 'v2';
}

/**
 * Firmware v2's list: the nodes and links seed-warp marked as the warp's. Only the warp is firmware, so a weft's nodes are
 * the instance's own, to edit and delete (the owner, 2026-12-19; ADR fibercode-v2/0002). There is no installed-firmware
 * node, which is nothing a warp holds. → a list as listOf gives it, or null when nothing is marked.
 */
async function warpListOf(read) {
  const nodes = await read('MATCH (n:TapestryNode) WHERE n.warp IS NOT NULL RETURN n.uuid AS uuid, n.warp AS warp ORDER BY uuid', {});
  const [ofWarp] = nodes;
  if (!ofWarp) return null;
  const links = await read('MATCH (a:TapestryNode)-[r]->(b:TapestryNode) WHERE r.warp IS NOT NULL RETURN a.uuid AS from, type(r) AS type, b.uuid AS to', {});
  return deepFreeze({ source: 'seed-warp', warp: ofWarp.warp, version: `v2 (${ofWarp.warp.slice(0, 12)})`, at: null, nodes: nodes.map((n) => n.uuid), relationships: links.map((l) => ({ from: l.from, type: l.type, to: l.to })), kept: [] });
}

/**
 * The list's stamp alone, matched as F2 matches the list. seed-firmware sets the installed property in the transaction
 * that writes the list, with the run's time and a digest of the content, so two lists never share one.
 */
const STAMP = (TAG) => `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid})-[:${TAG}]->(:NostrEventTag {type: 'json'})
RETURN n.installed AS installed`;
/** The stamp in F2's or STAMP's rows: the property as text, or null with no list. */
const stampOf = (rows) => {
  const v = rows.length ? rows[0].installed : null;
  return v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v);
};

/**
 * Firmware v2 has no such node. Its list is the warp's marks, all of one seed-warp, so the stamp is the mark on one node
 * that every warp holds: the relationship-type concept. null when it has none, and then the list's own stamp is read.
 */
const WARP_STAMP = 'MATCH (n:TapestryNode {uuid: $uuid}) RETURN n.warp AS warp';
const warpStamp = (sha256) => `warp ${sha256}`;

/** The stamp the graph holds now, in the form load() keeps one. */
async function stampNow(read, address) {
  if (isV2()) {
    const [n] = await read(WARP_STAMP, { uuid: addressOf(assistant(), 'relationship-type') });
    if (n && n.warp) return warpStamp(n.warp);
  }
  return stampOf(await read(STAMP(kernelAlias('HAS_TAG')), { uuid: address }));
}

function assistant() {
  const { getOwnerAssistantPubkey } = require('../utils/assistantKeys');
  return getOwnerAssistantPubkey() || null;
}

/** A json tag's value, read through the LMDB when it is a reference → { value } or { unreadable: why }. */
function jsonOf(raw, { text = true } = {}) {
  if (typeof raw !== 'string' || !raw) return { unreadable: 'it has no json tag' };
  let value = raw;
  if (raw.startsWith(LMDB_PREFIX)) {
    try { value = require('./tapestry-resolve').resolveValue(raw); } catch { value = null; }
    if (value === null || value === undefined) return { unreadable: `its json tag is an LMDB reference (${raw}) whose entry is missing from the store` };
    if (isObject(value)) return { value };
    if (!(text && typeof value === 'string')) return { unreadable: `its json tag's entry in the store (${raw}) isn't a JSON object` };
  }
  try { value = JSON.parse(value); } catch { return { unreadable: "its json tag doesn't parse as JSON" }; }
  return isObject(value) ? { value } : { unreadable: "its json tag isn't JSON of an object" };
}

/**
 * One element's row → { address, author, slug (when its JSON names one), type?: { slug, alias, category, json },
 * unreadable? }.
 */
function elementOf(row) {
  const address = typeof row.address === 'string' ? row.address : '';
  const author = typeof row.author === 'string' ? row.author : null;
  const j = jsonOf(row.json);
  if (j.unreadable) return { address, author, slug: null, unreadable: j.unreadable };
  const rt = j.value.relationshipType;
  if (!isObject(rt)) return { address, author, slug: null, unreadable: 'its JSON has no relationshipType section' };
  const slug = typeof rt.slug === 'string' ? rt.slug : null;
  if (!slug || !TYPE.test(slug)) return { address, author, slug, unreadable: `its relationshipType.slug ${JSON.stringify(rt.slug)} isn't a plain name of up to 64 capitals, digits and underscores` };
  if (typeof rt.alias !== 'string' || !TYPE.test(rt.alias)) return { address, author, slug, unreadable: `its relationshipType.alias ${JSON.stringify(rt.alias)} isn't a plain name of up to 64 capitals, digits and underscores, so it can't be written into a statement` };
  return { address, author, slug, type: { slug, alias: rt.alias, category: rt.category === undefined ? null : rt.category, json: j.value } };
}

/**
 * The installed-firmware graph's row → { list } when it carries seed-firmware's mark (its installed property a JSON
 * object, and a JSON object with an installedFirmware section), { problem } when it carries the record but its JSON
 * can't be read, {} otherwise (Decision 8; the test lifecycle/_seed.js's installedGraphOf applies).
 */
function listOf(row, address) {
  if (!row) return {};
  const parse = (x) => { if (typeof x !== 'string') return isObject(x) ? x : null; try { return JSON.parse(x); } catch { return null; } };
  if (!isObject(parse(row.installed))) return {};
  const j = jsonOf(row.json, { text: false });
  if (j.unreadable) {
    return { problem: { code: 'unreadable-list', message: `The installed-firmware graph (${address}) carries seed-firmware's record, and ${j.unreadable}, so what it lists can't be read. Firmware's relationship types are told by the kernel table's slugs instead.` } };
  }
  const fw = j.value.installedFirmware;
  if (!isObject(fw)) return {};
  const references = new Set(Array.isArray(fw.references) ? fw.references : []);
  const g = isObject(j.value.graph) ? j.value.graph : {};
  const rawNodes = (Array.isArray(g.nodes) ? g.nodes : []).map((n) => (isObject(n) ? n.slug : null)).filter((s) => typeof s === 'string');
  const nodes = rawNodes.filter((s) => !references.has(s));
  const named = [...new Set([...rawNodes, ...references])];
  const slugOf = (x) => (isObject(x) && typeof x.slug === 'string' ? x.slug : null);
  const relationships = (Array.isArray(g.relationships) ? g.relationships : []).filter(isObject)
    .map((r) => ({ from: slugOf(r.nodeFrom), type: slugOf(r.relationshipType), to: slugOf(r.nodeTo) }))
    .filter((r) => r.from && r.type && r.to);
  const kept = keptOf(fw, slugOf);
  return { list: deepFreeze({ source: 'seed-firmware', version: fw.version || null, at: fw.at || null, nodes: [...new Set(nodes)], named, relationships, kept }) };
}

/**
 * The rulebook from F3's rows (ADR graph-operations-first-slice/0111 Decision 1) → { rules, problems }. An element
 * counts when the installed list names it, or with no list (`listed` null) when the assistant signed it. Its JSON, read
 * through the store for an lmdb: reference, gives the rule when it has a graphRule section; else the rule is its node's
 * name alone, reported unreadable-rule, and one with no name either is left out. Of two with one name, the lower
 * address is answered, reported duplicate-rule. → rules ordered by name.
 */
function rulesOf(rows, { listed, ta }) {
  const byAddress = new Map();
  for (const r of rows) {
    const a = typeof r.address === 'string' ? r.address : '';
    if (!byAddress.has(a) || (byAddress.get(a).json == null && r.json != null)) byAddress.set(a, r);
  }
  const counts = (r, address) => (listed ? listed.has(address) : r.author === ta);
  const problems = [];
  const byName = new Map();
  for (const address of [...byAddress.keys()].sort()) {
    const row = byAddress.get(address);
    if (!counts(row, address)) continue;
    const j = jsonOf(row.json);
    const item = j.unreadable ? null : j.value.graphRule;
    const readable = isObject(item);
    const own = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : null;
    const name = readable && typeof item.name === 'string' && item.name ? item.name : own;
    if (!readable) {
      problems.push({ code: 'unreadable-rule', message: `The graph-rule element ${address || '(no address)'}${name ? ` (${name})` : ''} gives no rule: ${j.unreadable || 'its JSON has no graphRule section'}. ${name ? 'It is answered by its name alone, with no number, status or words.' : 'It has no name either, so it is left out.'}` });
    }
    if (!name) continue;
    const rule = readable
      ? { address, name, number: Number.isInteger(item.number) ? item.number : null, status: typeof item.status === 'string' ? item.status : null, json: JSON.parse(JSON.stringify(j.value)) }
      : { address, name, number: null, status: null, json: null };
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(rule);
  }
  const rules = [];
  for (const [name, found] of byName) {
    if (found.length > 1) {
      problems.push({ code: 'duplicate-rule', message: `The graph holds ${found.length} graph-rule elements named ${name}: ${found.map((r) => r.address).join(', ')}. The one with the lowest address, ${found[0].address}, is used.` });
    }
    rules.push(found[0]);
  }
  rules.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { rules, problems };
}

/** One load: F2 and F1, then which elements are firmware's, merged over the kernel (Decisions 3 and 5). */
async function load(read, at, gen) {
  const ta = assistant();
  if (!ta) {
    return snapshotOf({
      types: kernelTypes(), at, generation: gen,
      problems: [{ code: 'no-assistant', message: "This instance has no assistant key, so its firmware's nodes have no address to read; the kernel table answers." }],
    });
    // made stays unset: with no assistant key, nothing is firmware's (madeState answers 'none').
  }
  const { installedGraphAddress } = require('../operations/catalog/lifecycle/_seed');
  const handle = addressOf(ta, 'relationship-type');
  const listAddress = installedGraphAddress(ta);
  const TAG = kernelAlias('HAS_TAG');
  // The list first: its stamp is then never newer than anything else this load read, so a change while the load runs
  // leaves a stamp that differs from the graph's, and the next ensure that asks for the current list loads again.
  const warpList = isV2() ? await warpListOf(read) : null;
  const listRows = warpList ? [] : await read(LIST(TAG), { uuid: listAddress });
  const rows = await read(ELEMENTS(kernelAlias(REL_KEYS.INIT), kernelAlias(REL_KEYS.PROP), kernelAlias(REL_KEYS.TERM), TAG), { handle });
  // F3, the rulebook (story graph-operations-first-slice #111).
  const ruleRows = await read(RULE_ELEMENTS(kernelAlias(REL_KEYS.INIT), kernelAlias(REL_KEYS.PROP), kernelAlias(REL_KEYS.TERM), TAG), { handle: addressOf(ta, 'graph-rule') });
  const problems = [];
  const found = warpList ? { list: warpList } : listOf(listRows[0] || null, listAddress);
  if (found.problem) problems.push(found.problem);
  const list = found.list || NO_LIST;
  const listed = found.list ? new Set(found.list.nodes) : null;

  // One row per element: the first with a json tag.
  const byAddress = new Map();
  for (const r of rows) {
    const a = typeof r.address === 'string' ? r.address : '';
    if (!byAddress.has(a) || (byAddress.get(a).json == null && r.json != null)) byAddress.set(a, r);
  }
  // With a list, the elements it names; with none, the assistant's own for a slug the kernel holds (review round 1,
  // finding 1: any author's letter can join the concept through its z tag).
  const isFirmware = (e) => (listed ? listed.has(e.address) : e.author === ta && !!e.slug && KERNEL_BY_SLUG.has(e.slug));
  const bySlug = new Map();
  for (const e of [...byAddress.values()].map(elementOf).sort((x, y) => (x.address < y.address ? -1 : x.address > y.address ? 1 : 0))) {
    if (!isFirmware(e)) continue;
    if (e.unreadable) {
      problems.push({ code: 'unreadable-type', message: `Firmware's relationship-type element ${e.address || '(no address)'}${e.slug ? ` (${e.slug})` : ''} is left out: ${e.unreadable}.${e.slug && KERNEL_BY_SLUG.has(e.slug) ? ` The kernel table's ${e.slug} answers.` : ''}` });
      continue;
    }
    if (!bySlug.has(e.slug)) bySlug.set(e.slug, []);
    bySlug.get(e.slug).push(e);
  }

  const types = kernelTypes();
  const addresses = new Map();
  for (const [slug, elements] of bySlug) {
    const k = KERNEL_BY_SLUG.get(slug);
    // With no list, one that says what the kernel says is used before a lower address (Decision 5).
    const agrees = !listed && k ? elements.find((e) => e.type.alias === k.alias && e.type.category === k.category) : null;
    const used = agrees || elements[0];
    if (elements.length > 1) {
      problems.push({ code: 'duplicate-type', message: `Firmware has ${elements.length} relationship-type elements for ${slug}: ${elements.map((e) => e.address).join(', ')}. ${agrees ? `${used.address}, which says what the kernel table says,` : `The one with the lowest address, ${used.address},`} is used.` });
    }
    if (k && (k.alias !== used.type.alias || k.category !== used.type.category)) {
      const parts = [];
      if (k.alias !== used.type.alias) parts.push(`alias ${used.type.alias} where the kernel table has ${k.alias}`);
      if (k.category !== used.type.category) parts.push(`category ${JSON.stringify(used.type.category)} where the kernel table has ${JSON.stringify(k.category)}`);
      problems.push({ code: 'differs-from-kernel', message: `Firmware's relationship type ${slug} (${used.address}) has ${parts.join(', and ')}. The graph's is used; statements that write the name out still say ${k.alias}.` });
    }
    if (used.address) addresses.set(slug, used.address);
    const json = JSON.parse(JSON.stringify(used.type.json));
    types.set(slug, deepFreeze({ ...json, relationshipType: { ...json.relationshipType } }));
  }
  const made = await madeOf(read, ta, list);
  if (made.state === 'unlisted') problems.push({ ...UNLISTED });
  const book = rulesOf(ruleRows, { listed, ta });
  const snap = withMade(snapshotOf({ types, addresses, list, problems: [...problems, ...book.problems], at, generation: gen, rules: book.rules }), made);
  snap.loadedFrom = { address: listAddress, stamp: warpList ? warpStamp(warpList.warp) : stampOf(listRows) };
  return snap;
}

const nowOf = (now) => (typeof now === 'function' ? now() : Number.isFinite(now) ? now : Date.now());

/** Whether the snapshot answers for time t: loaded since the last invalidate(), not over MAX_AGE_MS before t, nor after it. */
const fresh = (t) => !!snapshot && snapshot.generation === generation && t >= snapshot.at && t - snapshot.at <= MAX_AGE_MS;

/**
 * Whether the graph's installed-firmware list is the one `snap` was loaded from: one read of its stamp. A snapshot that
 * found no firmware at all has nothing to compare, so it never counts as current. A read that fails says nothing, so it
 * doesn't either: the load that follows reads again, and fails as a load does when the graph doesn't answer.
 */
async function listIsStill(snap, read) {
  const address = listAddress();
  const { address: from = null, stamp = null } = snap.loadedFrom || {};
  if (address !== from) return false;
  if (!address) return true;
  if (snap.made && snap.made.state === 'none') return false;
  try {
    return (await stampNow(read, address)) === stamp;
  } catch {
    return false;
  }
}

/** One load from now, shared by the calls that wait on it. */
function startLoad(read, at) {
  loadsBegun += 1;
  const gen = generation;
  const number = loadsBegun;
  loading = (async () => {
    try {
      const snap = await load(read, at, gen);
      snap.load = number;
      snapshot = snap;
      failure = null;
    } catch (err) {
      failure = { code: 'load-failed', message: `The last load of the installed firmware failed: ${String((err && err.message) || err)}. The answers are the snapshot before it${snapshot ? '' : ", the kernel table's"}.` };
      throw err;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

async function ensure(read, { now, current: currentList = false } = {}) {
  // What a load read is known to be as new as this call only when that load began after the call was made.
  const before = loadsBegun;
  for (;;) {
    const t = nowOf(now);
    if (fresh(t)) {
      if (!currentList || snapshot.load > before) return undefined;
      const judged = snapshot;
      if ((await listIsStill(judged, read)) && fresh(t)) {
        // The graph answers, and holds what the snapshot was loaded from: an earlier failure is over.
        if (snapshot === judged) failure = null;
        return undefined;
      }
      // Another call loaded while the stamp was read: judge the snapshot it left.
      if (snapshot !== judged) continue;
    }
    if (!loading) return startLoad(read, t);
    const begunSince = loadsBegun > before;
    try {
      await loading;
    } catch (err) {
      // A call that wants the current list makes a load of its own when one begun before it fails.
      if (!currentList || begunSince) throw err;
    }
    // With invalidate() called while that load ran, what it read may be older than the change: go round again.
    if (!currentList && snapshot && snapshot.generation === generation) return undefined;
  }
}

function invalidate() {
  generation += 1;
}

// ── the answers (Decision 4) ──

function relName(slug) {
  const s = current();
  if (s.aliases.has(slug)) return s.aliases.get(slug);
  if (s.byAlias.has(slug)) return slug;
  throw new Error(`[installed firmware] Unknown relationship type: ${slug}`);
}

function rel() {
  return Object.fromEntries(Object.entries(REL_KEYS).map(([k, slug]) => [k, relName(slug)]));
}

function relationshipTypes() {
  return Object.fromEntries(current().types);
}

/** The address of firmware's relationship-type element for `slug`, or null (ADR check-wire/0001). */
function typeAddress(slug) {
  return current().addresses.get(slug) || null;
}

function conceptAddress(slug) {
  if (typeof slug !== 'string' || !slug) return null;
  const ta = assistant();
  if (!ta) return null;
  const address = addressOf(ta, slug);
  if (KERNEL.slugs.includes(slug)) return address;
  return current().listed.has(address) ? address : null;
}

/**
 * Whether `address` is a concept header of this instance's assistant: it starts with the kernel rule's address for the
 * assistant and an empty slug, and has a slug after it (ADR graph-operations-first-slice/0113 Decision 3). False with no
 * assistant key, and for anything not a string.
 */
function ownsHeader(address) {
  if (typeof address !== 'string') return false;
  const ta = assistant();
  if (!ta) return false;
  const prefix = addressOf(ta, '');
  return address.startsWith(prefix) && address.length > prefix.length;
}

function installed() {
  const l = current().list;
  return { source: l.source, version: l.version, at: l.at, nodes: new Set(l.nodes), relationships: l.relationships.map((r) => ({ ...r })) };
}

function problems() {
  const out = current().problems.map((p) => ({ ...p }));
  return failure ? [...out, { ...failure }] : out;
}

const bySlug = (a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);

/** The headers of the assistant's that the installed list names, [{ slug, address }] by slug; [] with no list. */
function listed(ta) {
  if (!current().list.source) return [];
  const prefix = addressOf(ta, '');
  const out = [];
  for (const address of current().list.nodes) {
    if (typeof address === 'string' && address.startsWith(prefix) && address.length > prefix.length) out.push({ slug: address.slice(prefix.length), address });
  }
  return out.sort(bySlug);
}

// A list that names no header of the assistant's counts as no list: seed-firmware never writes one, and counting it
// would read an empty graph as ready (story #96, review round 1, finding 2).
function basis() {
  const ta = assistant();
  return ta && listed(ta).length ? 'list' : 'kernel';
}

function concepts() {
  const ta = assistant();
  if (!ta) return KERNEL.slugs.map((slug) => ({ slug, address: null })).sort(bySlug);
  const fromList = listed(ta);
  return fromList.length ? fromList : KERNEL.slugs.map((slug) => ({ slug, address: addressOf(ta, slug) })).sort(bySlug);
}

/** The rulebook the graph holds (ADR graph-operations-first-slice/0111 Decision 1): a new list of the snapshot's frozen rules. */
function graphRules() {
  return current().rules.slice();
}

// ── what firmware made (story graph-operations-first-slice #110, ADR graph-operations-first-slice/0110 Decision 1) ──
//   firmwareState()                  'listed': an installed list names a header of the assistant's; 'unlisted': a kernel
//                                    concept's header is there, and no such list; 'none': neither, or no assistant key;
//                                    'unread': nothing loaded in this process yet
//   isFirmwareConcept(address)       a firmware concept's header: one the list names; under the assistant, with no list
//                                    or unread; a kernel concept's, with none
//   isFirmwareNode(address)          a node the installed-firmware list names (any author); any of the assistant's, unlisted or unread
//   madeRelationship(type, from, to) a relationship firmware made, from graph.relationships or keptRelationships; with
//                                    no list or unread, any between two of the assistant's nodes
//   madeReference(from, to)          a link firmware made from a concept's superset to a curator's superset, for a
//                                    community reference the list names; with no list or unread, any from the
//                                    assistant's node to another author's superset
//   madeInto(type, to)               the addresses the list names a relationship of that type from, to `to`
//   listAddress()                    the list's address, 39999:<assistant>:installed-firmware; null with no assistant key
//   unlisted()                       { code: 'firmware-unlisted', message } while firmware's own can't be told apart
//                                    (unlisted or unread), null otherwise
// The relationship's type may be given as its slug or its name: both are compared by name.

const UNLISTED = Object.freeze({
  code: 'firmware-unlisted',
  message: "This instance's firmware has no installed-firmware list, so its own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's. Run `tapestry lifecycle migrate --migration installed-firmware-list`, which writes the list with lifecycle seed-firmware.",
});
const UNREAD = Object.freeze({
  code: 'firmware-unlisted',
  message: "The installed firmware hasn't been read in this process, so this instance's own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's.",
});
/** F4: whether any kernel concept's header is there, when no list names one (Decision 1). */
const KERNEL_HEADER = 'MATCH (h:NostrEvent|TapestryNode) WHERE h.uuid IN $uuids RETURN h.uuid AS uuid LIMIT 1';

/** installedFirmware.keptRelationships, in graph.relationships' form → [{ from, type, to }]. */
function keptOf(fw, slugOf) {
  return (Array.isArray(fw.keptRelationships) ? fw.keptRelationships : []).filter(isObject)
    .map((r) => ({ from: slugOf(r.nodeFrom), type: slugOf(r.relationshipType), to: slugOf(r.nodeTo) }))
    .filter((r) => r.from && r.type && r.to);
}

/** The headers of the assistant's a list names, by address. */
function headersIn(list, ta) {
  const prefix = addressOf(ta, '');
  return new Set(list.nodes.filter((a) => typeof a === 'string' && a.startsWith(prefix) && a.length > prefix.length));
}

/** This load's state, and its lookups: { state, headers, edges (from|name|to), into (name|to → [from]) }. */
async function madeOf(read, ta, list) {
  const headers = headersIn(list, ta);
  if (headers.size) return { state: 'listed', headers, ...edgesOf(list) };
  const rows = await read(KERNEL_HEADER, { uuids: KERNEL.slugs.map((slug) => addressOf(ta, slug)) });
  return { state: rows.length ? 'unlisted' : 'none' };
}
/** A type's name: the kernel's alias for a kernel slug, any other as given, so a list's slug and a caller's name meet. */
const nameOf = (type) => (KERNEL_BY_SLUG.has(type) ? kernelAlias(type) : type);
function edgesOf(list) {
  const edges = new Set();
  const into = new Map();
  for (const r of [...list.relationships, ...(list.kept || [])]) {
    const name = nameOf(r.type);
    edges.add(`${r.from}|${name}|${r.to}`);
    const k = `${name}|${r.to}`;
    if (!into.has(k)) into.set(k, []);
    if (!into.get(k).includes(r.from)) into.get(k).push(r.from);
  }
  return { edges, into };
}
function withMade(snap, made) {
  snap.made = made;
  return snap;
}

function firmwareState() {
  if (!snapshot) return 'unread';
  return (snapshot.made && snapshot.made.state) || 'none';
}
/** The assistant's d-tag of an address when it is the assistant's; null otherwise. */
function assistantD(address, ta, kind = null) {
  if (typeof address !== 'string' || !ta) return null;
  const parts = address.split(':');
  if (parts.length < 3 || parts[1] !== ta || (kind !== null && parts[0] !== String(kind))) return null;
  const d = parts.slice(2).join(':');
  return d || null;
}
const underAssistant = (state) => state === 'unlisted' || state === 'unread';

function isFirmwareConcept(address) {
  const ta = assistant();
  if (!assistantD(address, ta, KERNEL.headerKind)) return false;
  const state = firmwareState();
  if (state === 'listed') return snapshot.made.headers.has(address);
  if (underAssistant(state)) return true;
  return KERNEL.slugs.some((slug) => addressOf(ta, slug) === address);
}

function isFirmwareNode(address) {
  if (typeof address !== 'string' || !address) return false;
  const state = firmwareState();
  if (state === 'listed') return current().named.has(address);
  const ta = assistant();
  if (!assistantD(address, ta)) return false;
  if (underAssistant(state)) return true;
  return isFirmwareConcept(address);
}

function madeRelationship(type, from, to) {
  if (typeof type !== 'string' || !type) return false;
  const state = firmwareState();
  if (state === 'listed') return snapshot.made.edges.has(`${from}|${nameOf(type)}|${to}`);
  if (underAssistant(state)) {
    const ta = assistant();
    return !!assistantD(from, ta) && !!assistantD(to, ta);
  }
  return false;
}

/**
 * Whether firmware made a link from `from` to `to` for a community reference (Decision 3, as amended): listed, when the
 * list makes `from` the superset of a header that the list says REFERENCES a curator's concept whose superset, by
 * KERNEL.referenceSuperset, is `to`; with no list or unread, when `from` is the assistant's and `to` is another author's
 * node at a superset's address.
 */
function madeReference(from, to) {
  if (typeof from !== 'string' || typeof to !== 'string') return false;
  const state = firmwareState();
  const { kind, suffix } = KERNEL.referenceSuperset;
  if (underAssistant(state)) {
    const ta = assistant();
    const parts = to.split(':');
    return !!assistantD(from, ta) && !assistantD(to, ta) && parts.length >= 3 && parts[0] === String(kind) && parts.slice(2).join(':').endsWith(suffix);
  }
  if (state !== 'listed') return false;
  const REF = nameOf('REFERENCES');
  for (const header of madeInto(REL_KEYS.INIT, from)) {
    const prefix = `${header}|${REF}|`;
    for (const edge of snapshot.made.edges) {
      if (!edge.startsWith(prefix)) continue;
      const parts = edge.slice(prefix.length).split(':');
      if (parts.length >= 3 && parts[0] === String(KERNEL.headerKind) && `${kind}:${parts[1]}:${parts.slice(2).join(':')}${suffix}` === to) return true;
    }
  }
  return false;
}

function madeInto(type, to) {
  if (firmwareState() !== 'listed' || typeof type !== 'string') return [];
  return [...(snapshot.made.into.get(`${nameOf(type)}|${to}`) || [])];
}

function listAddress() {
  const ta = assistant();
  return ta ? require('../operations/catalog/lifecycle/_seed').installedGraphAddress(ta) : null;
}

/** Whether `address` is the installed-firmware record's address, in every firmware state (even 'none'). Never asks the list. */
function isInstalledRecordAddress(address) {
  if (typeof address !== 'string' || !address) return false;
  const addr = listAddress();
  return !!addr && address === addr;
}

/** Whether `address` is the installed-firmware record's address, while firmware is not in state 'none'. Never asks the list. */
function isInstalledRecord(address) {
  if (firmwareState() === 'none') return false;
  return isInstalledRecordAddress(address);
}

function unlisted() {
  if (!assistant()) return null;
  const state = firmwareState();
  if (state === 'unlisted') return { ...UNLISTED };
  if (state === 'unread') return { ...UNREAD };
  return null;
}

module.exports = {
  KERNEL, MAX_AGE_MS, ensure, invalidate, relName, rel, relationshipTypes, typeAddress, conceptAddress, installed, problems, concepts, basis,
  graphRules, ownsHeader, firmwareState, isFirmwareConcept, isFirmwareNode, isInstalledRecordAddress, isInstalledRecord, madeRelationship, madeReference, madeInto, listAddress, unlisted, isV2,
};
