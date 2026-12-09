'use strict';
/**
 * export file — a tapestry, and everything beneath it, as one JSON file that names no instance (story firmware-from-file
 * #1; ADR firmware-from-file/0001). The file's format is docs/TAPESTRY_GRAPH_FILE.md.
 *
 * A read (Decision 7): it reads the graph and nothing else, never resolves an lmdb: value, and writes, signs and sends
 * nothing. The call:
 *   1. the tapestry: graph, a ref resolved from the owner's point of view, refused unless it is a Tapestry; and the
 *      assistant's pubkey, refused when there is none (Decision 1);
 *   2. the scope: export nostr's for a graph (_scope.js's scopeOf), plus each concept header's property tree, the
 *      instance's own only, refused past MAX_NODES (Decision 2);
 *   3. each node's labels, properties (and which are integers) and tags, refused when any value is an lmdb: pointer;
 *      the relationships among them, and the links that reach outside, reported (Decisions 3 and 4); and each derived
 *      d-tag's parent, as dParent (Amendment 2), so an importing instance can recompute it under its own key;
 *   4. each node's record, each tapestry:<key> to a node of the file as tapestry:{{KEY:<address>}}, then the
 *      assistant's pubkey as {{ASSISTANT_PUBKEY}} in every string (Decision 5), the document in its order (Decision 6).
 * MAX_NODES is read through the declaration at each call, so a suite can shrink it. It requires nothing at load that
 * opens anything (ADR graph-operations-foundation/0001 Decision 10).
 */

const { refusal } = require('../../refusal');
const { BAD_REF, UNKNOWN_REF, AMBIGUOUS_REF } = require('../../resolve');

const MAX_NODES = 5000;
const MAX_REF = 1000;
const BATCH = 500;
const PROPERTY_DEPTH = 32; // src/operations/catalog/graph/_properties.js's MAX_DEPTH
const CLASS_LEVELS = 6;
const NOTHING = 'Nothing was exported.';
/** The nodes a left-out link to is not reported: tags travel in their node, and persons and history aren't content. */
const NOT_REPORTED = Object.freeze(['NostrEventTag', 'NostrUser', 'GraphChange']);

const NOT_A_TAPESTRY = Object.freeze({ code: 'not-a-tapestry', status: 400, when: "A graph that names a node which isn't a Tapestry: the class thread of this instance's tapestry concept doesn't reach it, and its stored JSON holds no tapestry and graph objects" });
const OFFLOADED_VALUE = Object.freeze({ code: 'offloaded-value', status: 409, when: 'A node in scope keeps a value in the local value store (an lmdb: pointer), which the file can\'t carry; the refusal names each such node' });
const TOO_BIG = Object.freeze({ code: 'too-big', status: 413, when: `The tapestry brings more than ${MAX_NODES} nodes` });
const NO_ASSISTANT_KEY = Object.freeze({ code: 'no-assistant-key', status: 409, when: "This instance has no assistant pubkey, so there is no key to replace with the placeholder" });

const REPORTS = Object.freeze(['left-out-link', 'left-out-property', 'left-out-label', 'other-author', 'encoded-key', 'unresolved-key-link', 'no-address', 'not-found', 'graph-not-followed']);
const quote = (x) => { const s = JSON.stringify(String(x)); return s.length > 80 ? `${s.slice(0, 77)}…"` : s; };
const chunks = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

module.exports = {
  group: 'export',
  name: 'file',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Download a tapestry, and everything beneath it, as one JSON file that names no instance',
  description: [
    "The Tapestry `graph` names, as one JSON document of the format tapestry-graph-file, version 1 (docs/TAPESTRY_GRAPH_FILE.md): the tapestry's node, what its graph lists, the graphs it imports (four levels, 50 graphs), and for each concept it brings, that concept's header, core nodes, superset, sets and elements and its property tree, the instance's own only; and the relationships among them, but HAS_TAG. Each node is a record of its address, kind, labels, properties, which of those are integers, and tags, its JSON without graphContext. Only the labels and properties another instance can use are kept; the rest is left out and reported, as is every link that reaches a node outside the file.",
    "The file names no instance. The assistant's pubkey is written {{ASSISTANT_PUBKEY}} wherever it appears, and a tapestry:<key> link to a node in the file is written tapestry:{{KEY:<that node's address>}}, so an importing instance can put its own key and its own node keys in their place. A link to a node outside the file is left as it is and reported unresolved-key-link. Two exports of an unchanged tapestry differ only in exportedAt.",
    'A read: it changes nothing and sends nothing. It refuses, with no file, a tapestry that keeps a value in the local value store (offloaded-value) or brings more than 5,000 nodes (too-big). From a shell inside the instance, `tapestry export file --graph <ref> > tapestry.json` writes the same file.',
  ].join('\n\n'),
  inputs: {
    graph: { schema: { type: 'string', maxLength: MAX_REF }, required: true, description: "The Tapestry to export: its tapestryKey, or a ref graph resolve reads (an address, a name or a slug)" },
  },
  result: { description: 'The tapestry as one JSON document, tapestry-graph-file version 1 (docs/TAPESTRY_GRAPH_FILE.md)', file: { contentType: 'application/json' } },
  refusals: [BAD_REF, UNKNOWN_REF, AMBIGUOUS_REF, NOT_A_TAPESTRY, OFFLOADED_VALUE, TOO_BIG, NO_ASSISTANT_KEY],
  // The most nodes one file holds, read through the declaration at each call, so a suite can shrink it.
  MAX_NODES,
  REPORTS,

  async run(inputs) {
    const D = module.exports;
    const graph = require('../../graph');
    const read = (cypher, params) => graph.read(cypher, params);
    const key = await refOf(read, 'graph', inputs.graph);
    if (!(await isTapestry(read, key))) {
      throw refusal(NOT_A_TAPESTRY.code, `The graph ${quote(inputs.graph)} names ${key}, which isn't a Tapestry: the class thread of this instance's tapestry concept doesn't reach it, and its JSON holds no tapestry and graph objects. Pass a Tapestry, by its tapestryKey, address or name. ${NOTHING}`, { input: 'graph' });
    }
    const ta = assistantPubkey();
    if (!ta) {
      throw refusal(NO_ASSISTANT_KEY.code, `This instance has no assistant pubkey, so the file couldn't name it by its placeholder. The assistant's key is made at the container's first start (setup/create_nostr_identity.sh). ${NOTHING}`);
    }
    const { doc, slug } = await documentOf(read, { D, key, ta });
    const F = require('./_file');
    const buf = Buffer.from(`${JSON.stringify(doc, null, 2)}\n`, 'utf8');
    return {
      file: {
        name: F.fileName(slug, doc.exportedAt),
        size: buf.length,
        contentType: 'application/json',
        open: () => require('stream').Readable.from([buf]),
      },
    };
  },
};

// ── the inputs (Decision 1) ──

/** The node a ref names (resolve.js's resolveOne, from the owner's point of view), as export nostr's refOf. */
async function refOf(read, input, ref) {
  const { resolveOne, readingsOf } = require('../../resolve');
  const R = require('../../reads');
  const pov = readingsOf(ref, input).family === 'key' ? { name: 'owner', own: R.ownKeys() } : await R.resolvePov(read, 'owner');
  const key = await resolveOne(read, { input, ref, kind: 'node', pov });
  const rows = await read('MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange AND NOT n:NostrEventTag RETURN n.tapestryKey AS key LIMIT 1', { key });
  if (!rows.length) {
    throw refusal(UNKNOWN_REF.code, `The ${input} ${quote(String(ref).trim())} names no node of this graph: no node has that tapestryKey. Pass a Tapestry's tapestryKey, or a name, slug or address that names one node; graph resolve lists what a ref names. ${NOTHING}`, { input });
  }
  return key;
}

/** Whether the node is a Tapestry: the tapestry concept's class thread reaches it, or its JSON holds tapestry and graph. */
async function isTapestry(read, key) {
  const Sc = require('./_scope');
  const R = Sc.rel();
  const header = require('../../../api/normalize/firmware').conceptUuid('tapestry');
  if (header) {
    const rows = await read(
      `MATCH (h:TapestryNode {uuid: $header})-[:${R.INIT}]->(:Superset)-[:${R.PROP}*0..${CLASS_LEVELS}]->(s)-[:${R.TERM}]->(n:TapestryNode {tapestryKey: $key})
       RETURN n.tapestryKey AS key LIMIT 1`,
      { header, key },
    );
    if (rows.length) return true;
  }
  const rows = await read("MATCH (n:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t {type: 'json'}) RETURN t.value AS value LIMIT 1", { key });
  const json = parsed(rows[0] && rows[0].value);
  return !!(json && isObject(json.tapestry) && isObject(json.graph));
}

function parsed(text) {
  if (typeof text !== 'string' || text.startsWith('lmdb:')) return null;
  try { const v = JSON.parse(text); return isObject(v) ? v : null; } catch { return null; }
}

/** The assistant's pubkey, 64 lowercase hex characters, or null. */
function assistantPubkey() {
  let k = null;
  try { k = require('../../../utils/assistantKeys').getOwnerAssistantPubkey(); } catch { k = null; }
  const lower = typeof k === 'string' ? k.trim().toLowerCase() : '';
  return /^[0-9a-f]{64}$/.test(lower) ? lower : null;
}

// ── the scope (Decision 2) ──

/** The Property nodes that reach each concept header's primary property, within PROPERTY_DEPTH steps. */
async function propertyTreesOf(read, keys) {
  const R = require('./_scope').rel();
  const out = new Set();
  for (const part of chunks(keys, BATCH)) {
    const rows = await read(
      `UNWIND $keys AS k
       MATCH (h:TapestryNode {tapestryKey: k}) WHERE h:ConceptHeader
       MATCH (pp:TapestryNode)-[:${R.PRIMARY}]->(h)
       MATCH (p:Property)-[:${R.MEMBER}*1..${PROPERTY_DEPTH}]->(pp)
       RETURN DISTINCT p.tapestryKey AS key`,
      { keys: part },
    );
    for (const r of rows) if (typeof r.key === 'string') out.add(r.key);
  }
  return [...out];
}

// ── the document (Decisions 3–6) ──

const NODES = `UNWIND $keys AS k
  MATCH (n:TapestryNode {tapestryKey: k})
  RETURN k AS key, labels(n) AS labels, [p IN keys(n) | {k: p, v: n[p], int: valueType(n[p]) STARTS WITH 'INTEGER'}] AS props`;
const TAGS = `UNWIND $keys AS k
  MATCH (n:TapestryNode {tapestryKey: k})-[:HAS_TAG]->(t)
  RETURN k AS key, t.type AS type, t.value AS value, t.value1 AS value1, t.value2 AS value2, t.value3 AS value3, t.value4 AS value4`;
const OUT = `UNWIND $keys AS k
  MATCH (a:TapestryNode {tapestryKey: k})-[r]->(b)
  WHERE type(r) <> 'HAS_TAG'
  RETURN k AS key, type(r) AS type, b.tapestryKey AS other, b.uuid AS otherUuid, coalesce(b.tapestryValue, b.name) AS otherName, labels(b) AS otherLabels,
         [p IN keys(r) | {k: p, v: r[p], int: valueType(r[p]) STARTS WITH 'INTEGER'}] AS props`;
const IN = `UNWIND $keys AS k
  MATCH (a:TapestryNode {tapestryKey: k})<-[r]-(b)
  WHERE type(r) <> 'HAS_TAG'
  RETURN k AS key, type(r) AS type, b.tapestryKey AS other, b.uuid AS otherUuid, coalesce(b.tapestryValue, b.name) AS otherName, labels(b) AS otherLabels`;
const BY_KEY = `UNWIND $keys AS k
  MATCH (n:TapestryNode {tapestryKey: k})
  RETURN k AS key, n.uuid AS uuid, coalesce(n.tapestryValue, n.name) AS name`;

const NEIGHBOURS = `UNWIND $keys AS k
  MATCH (n:TapestryNode {tapestryKey: k})--(m)
  WHERE m.uuid IS NOT NULL
  RETURN k AS key, collect(DISTINCT m.uuid) AS uuids`;

async function readAll(read, query, keys, params = {}) {
  const rows = [];
  for (const part of chunks(keys, BATCH)) rows.push(...await read(query, { ...params, keys: part }));
  return rows;
}

async function documentOf(read, { D, key, ta }) {
  const F = require('./_file');
  const Sc = require('./_scope');
  const own = require('../../reads').ownKeys();

  // The scope, the property trees with it, the instance's own only.
  const found = await Sc.scopeOf(read, { form: 'graph', key, own });
  const trees = await propertyTreesOf(read, found.keys);
  const treeFacts = await Sc.factsOf(read, trees);
  const all = [...new Set([...found.keys, ...trees.filter((k) => Sc.isOwn(treeFacts.get(k), own))])];
  const facts = await Sc.factsOf(read, all);
  const reports = [];
  const named = (k) => { const f = facts.get(k); return f ? f.name : null; };
  const scoped = all.filter((k) => Sc.canBeLetter(facts.get(k))).sort();
  const keys = [];
  for (const k of scoped) {
    if (facts.get(k).uuid) keys.push(k);
    else reports.push({ report: 'no-address', node: k, name: named(k), words: `The node ${named(k) ? `"${named(k)}" (${k})` : k} has no address, so the file, which names each node by its address, leaves it out.` });
  }
  if (keys.length > D.MAX_NODES) {
    throw refusal(TOO_BIG.code, `This tapestry brings ${keys.length} nodes, more than the ${D.MAX_NODES} one file holds. Export a smaller tapestry. ${NOTHING}`, { input: 'graph' });
  }
  const inFile = new Set(keys);
  const addressOfKey = new Map(keys.map((k) => [k, facts.get(k).uuid]));
  const about = (k) => ({ node: addressOfKey.get(k) || k, name: named(k) });

  // Each node's properties and tags; a value held in the local value store stops the export.
  const nodeRows = await readAll(read, NODES, keys);
  const tagsBy = new Map(keys.map((k) => [k, []]));
  for (const r of await readAll(read, TAGS, keys)) if (tagsBy.has(r.key)) tagsBy.get(r.key).push(F.tagArray(r));
  const offloaded = keys.filter((k) => {
    const row = nodeRows.find((r) => r.key === k);
    const values = [...((row && row.props) || []).map((p) => p.v), ...tagsBy.get(k).flat()];
    return values.some((v) => typeof v === 'string' && v.startsWith('lmdb:'));
  });
  if (offloaded.length) {
    const list = offloaded.slice(0, 20).map((k) => `${addressOfKey.get(k)}${named(k) ? ` ("${named(k)}")` : ''}`).join(', ');
    throw refusal(OFFLOADED_VALUE.code, `${offloaded.length === 1 ? 'A node' : `${offloaded.length} nodes`} of this tapestry keep${offloaded.length === 1 ? 's' : ''} a value in the local value store (an lmdb: pointer), which the file can't carry: ${list}${offloaded.length > 20 ? ', …' : ''}. Bring each value back inline first. ${NOTHING}`, { input: 'graph', nodes: offloaded.map((k) => ({ tapestryKey: k, address: addressOfKey.get(k), name: named(k) })) });
  }

  // The records (Decision 4), with their key links written as placeholders (Decision 5, step 1).
  const unresolved = [];
  const linked = (k, value) => F.linkKeys(value, addressOfKey, (target) => unresolved.push({ holder: k, target }));
  const nodes = [];
  for (const row of nodeRows) {
    const k = row.key;
    const kindProp = (row.props || []).find((p) => p.k === 'kind');
    const built = F.nodeRecord({ address: addressOfKey.get(k), kind: kindProp ? kindProp.v : facts.get(k).kind, labels: row.labels || [], props: row.props || [], tags: tagsBy.get(k) });
    const record = linked(k, built.record);
    record.address = addressOfKey.get(k);
    nodes.push(record);
    for (const p of built.leftOutProperties) reports.push({ report: 'left-out-property', ...about(k), property: p, words: `The property ${p} isn't one another instance can use, so the file leaves it out.` });
    for (const p of built.tooLarge) reports.push({ report: 'left-out-property', ...about(k), property: p, words: `The property ${p} holds a whole number too large for a JSON number to hold exactly, so the file leaves it out.` });
    for (const l of built.leftOutLabels) reports.push({ report: 'left-out-label', ...about(k), label: l, words: `The label ${l} isn't one another instance can use, so the file leaves it out.` });
    const author = typeof record.properties.pubkey === 'string' ? record.properties.pubkey.toLowerCase() : null;
    if (author && author !== ta) reports.push({ report: 'other-author', ...about(k), author, words: 'This node is another author\'s, not the assistant\'s. The file keeps it with its author.' });
    for (const entity of F.encodedKeysIn(record, ta)) reports.push({ report: 'encoded-key', ...about(k), entity, words: `${entity} encodes this instance's assistant key, which the file doesn't rewrite. Another instance reads it as this one's.` });
  }

  // Each derived d-tag's parent (ADR firmware-from-file/0001 Amendment 2; ADR 0002 Decision 4).
  const parentOf = await parentsOf(read, keys, addressOfKey);
  for (const record of nodes) if (parentOf.has(record.address)) record.dParent = parentOf.get(record.address);

  // The relationships among them, and the links that reach outside (Decision 3).
  const relationships = [];
  for (const r of await readAll(read, OUT, keys)) {
    if (inFile.has(r.other)) {
      const built = F.relRecord({ type: r.type, from: addressOfKey.get(r.key), to: addressOfKey.get(r.other), props: r.props || [] });
      relationships.push(linked(r.key, built.record));
      for (const p of built.tooLarge) reports.push({ report: 'left-out-property', ...about(r.key), property: p, relationship: r.type, other: r.otherUuid || r.other, words: `The property ${p} of this node's ${r.type} link holds a whole number too large for a JSON number to hold exactly, so the file leaves it out.` });
    } else if (!(r.otherLabels || []).some((l) => NOT_REPORTED.includes(l))) {
      reports.push(leftOut(about(r.key), 'out', r));
    }
  }
  for (const r of await readAll(read, IN, keys)) {
    if (!inFile.has(r.other) && !(r.otherLabels || []).some((l) => NOT_REPORTED.includes(l))) reports.push(leftOut(about(r.key), 'in', r));
  }

  // The links whose key names no node of the file, reported and left as they were.
  const targets = [...new Set(unresolved.map((u) => u.target))];
  const targetOf = new Map((await readAll(read, BY_KEY, targets)).map((r) => [r.key, r]));
  const seen = new Set();
  for (const { holder, target } of unresolved) {
    if (seen.has(`${holder} ${target}`)) continue;
    seen.add(`${holder} ${target}`);
    const t = targetOf.get(target);
    reports.push({
      report: 'unresolved-key-link', ...about(holder), key: target, target: t ? (t.uuid || null) : null, targetName: t ? (t.name || null) : null,
      words: t
        ? `A tapestry: link names ${t.name ? `"${t.name}"` : 'a node'}${t.uuid ? ` (${t.uuid})` : ''}, which isn't in the file, so the link names nothing on an instance that imports it.`
        : 'A tapestry: link names a key no node of this graph has. It names nothing here, nor on an instance that imports it.',
    });
  }

  // export nostr's scope reports, by address rather than by key.
  for (const r of found.reports) {
    reports.push({
      report: r.report, ...about(r.node), ...(r.where ? { where: r.where } : {}), ...(r.address ? { address: r.address } : {}),
      words: r.report === 'not-found'
        ? `This graph lists ${r.address} in its ${r.where}, and no node of this graph holds it, so the file doesn't either.`
        : 'This graph is in the file, but what its graph.nodes and graph.imports list isn\'t: it is past the fourth level of imports, or the 50th graph.',
    });
  }

  const tally = (xs) => Object.fromEntries([...xs.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  const exportedAt = new Date().toISOString();
  const doc = {
    format: F.FORMAT,
    formatVersion: F.FORMAT_VERSION,
    exportedAt,
    placeholders: F.PLACEHOLDERS,
    root: addressOfKey.get(key),
    counts: {
      nodes: nodes.length,
      relationships: relationships.length,
      nodesByLabel: tally(nodes.flatMap((n) => n.labels)),
      relationshipsByType: tally(relationships.map((x) => x.type)),
    },
    reports,
    nodes,
    relationships,
  };
  const root = parsed((tagsBy.get(key).find((t) => t[0] === 'json') || [])[1]);
  const slug = (root && isObject(root.tapestry) && typeof root.tapestry.slug === 'string' && root.tapestry.slug) || named(key) || 'tapestry';
  // The assistant's pubkey as its placeholder (Decision 5, step 2), then the order (Decision 6), which sorts the
  // addresses as the file writes them.
  return { doc: F.sortDoc({ ...F.neutralize(doc, ta), exportedAt, placeholders: F.PLACEHOLDERS }), slug };
}

/**
 * Each derived node's parent (ADR firmware-from-file/0001 Amendment 2): for each node whose d-tag ends in -<8 hex>[~n],
 * the first address, among the file's and then the node's neighbours in the graph, whose hash8 is that hash → Map(its
 * address → the parent's address). A node with none isn't in the map.
 */
async function parentsOf(read, keys, addressOfKey) {
  const { hash8 } = require('../../../lib/dtag');
  const DERIVED = /^(.*)-([0-9a-f]{8})(~\d+)?$/;
  const derived = keys.filter((k) => DERIVED.test(addressOfKey.get(k).split(':').slice(2).join(':')));
  const out = new Map();
  if (!derived.length) return out;
  const neighbours = new Map();
  for (const r of await readAll(read, NEIGHBOURS, derived)) neighbours.set(r.key, (r.uuids || []).filter((u) => typeof u === 'string').sort());
  const fileAddresses = [...addressOfKey.values()].sort();
  const hashes = new Map();
  const hashOf = (a) => { if (!hashes.has(a)) hashes.set(a, hash8(a)); return hashes.get(a); };
  for (const k of derived) {
    const address = addressOfKey.get(k);
    const hash = DERIVED.exec(address.split(':').slice(2).join(':'))[2];
    const parent = [...fileAddresses, ...(neighbours.get(k) || [])].find((a) => a !== address && hashOf(a) === hash);
    if (parent) out.set(address, parent);
  }
  return out;
}

function leftOut(at, direction, r) {
  const other = r.otherUuid || r.other || null;
  const otherName = r.otherName || null;
  return {
    report: 'left-out-link', ...at, direction, type: r.type, other, otherName,
    words: `${direction === 'out' ? `This node ${r.type} ${otherName ? `"${otherName}"` : other}` : `${otherName ? `"${otherName}"` : other} ${r.type} this node`}, which isn't in the file, so the file leaves the link out.`,
  };
}
