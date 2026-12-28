/**
 * Tapestry Derivation Engine — computes tapestryJSON for nodes by type.
 *
 * The engine maintains a registry of derivation functions, keyed by Neo4j label.
 * When deriveNode() is called, it picks the most specific matching function
 * based on the node's labels, runs it, stores the result in LMDB, and
 * updates tapestryJsonUpdatedAt in Neo4j.
 *
 * Usage:
 *   const { deriveNode, deriveByKey, deriveAll } = require('../lib/tapestry-derive');
 *
 *   // Derive a single node by tapestryKey
 *   const result = await deriveByKey('a3f7c2d1-...');
 *
 *   // Derive all nodes of a given label
 *   const results = await deriveAll('Set');
 *
 * Adding new derivation functions:
 *   Register them in the `derivers` map below. The key is a Neo4j label.
 *   Priority: most specific label wins (Set > ListItem > NostrEvent).
 */

const { runCypher, writeCypher } = require('./neo4j-driver');
const store = require('./tapestry-store');

// ── Derivation Registry ──

/**
 * Map of Neo4j label → async derivation function.
 * Each function receives { uuid, tapestryKey, name, labels, ...props }
 * and returns a plain JS object to store as tapestryJSON.
 */
const derivers = new Map();

/**
 * Label priority — higher number = more specific = preferred.
 * Labels not listed default to priority 0.
 */
const labelPriority = {
  NostrEvent: 0,
  NostrEventTag: 0,
  ListItem: 1,
  ListHeader: 2,
  Set: 3,
  Superset: 4,
  ConceptHeader: 5,
  JSONSchema: 5,
  Property: 5,
  NostrUser: 5,
};

/**
 * Register a derivation function for a label.
 * @param {string} label - Neo4j label
 * @param {Function} fn - async (node) => object
 */
function registerDeriver(label, fn) {
  derivers.set(label, fn);
}

/**
 * Pick the best deriver for a node based on its labels.
 * Returns { label, fn } or null if no deriver matches.
 */
function pickDeriver(labels) {
  let best = null;
  let bestPriority = -1;
  for (const label of labels) {
    if (derivers.has(label)) {
      const p = labelPriority[label] ?? 0;
      if (p > bestPriority) {
        best = { label, fn: derivers.get(label) };
        bestPriority = p;
      }
    }
  }
  return best;
}

// ── Core Engine ──

/**
 * What a deriver reads of a node, and the node's element id. Every query of a rebuild starts from the node itself
 * (`MATCH (n) WHERE elementId(n) = $elementId`, a direct lookup), so no query reads the whole graph to find it:
 * 3.85 million nodes on staging since `tapestry-keys` (graph-operations-foundation #8). tapestryOwnSections is the
 * owner's sections kept beside another author's letter, which the word deriver lays over (ADR
 * graph-operations-first-slice/0022 Decision 6). cameFrom and installed are the install record lifecycle seed-firmware
 * writes, which the word and set derivers put in as top-level sections (ADR graph-operations-first-slice/0037
 * Decision 6).
 */
const NODE_FIELDS = `n.tapestryKey AS tapestryKey, n.uuid AS uuid, n.name AS name,
           n.slug AS slug, n.kind AS kind, n.pubkey AS pubkey,
           n.tapestryOwnSections AS tapestryOwnSections,
           n.cameFrom AS cameFrom, n.installed AS installed,
           n.tapestryJsonUpdatedAt AS tapestryJsonUpdatedAt,
           labels(n) AS labels, elementId(n) AS elementId`;

/**
 * Find a node by its tapestryKey. The rule tapestry_key indexes the keys of every TapestryNode node. An instance that
 * hasn't run `tapestry-keys` yet still has keyed nodes without that label, so a miss falls back to the lookup with no
 * label, which reads every node (ADR graph-operations-foundation/0003, Decision 9).
 */
async function findByKey(tapestryKey) {
  const rows = await runCypher(`MATCH (n:TapestryNode {tapestryKey: $key}) RETURN ${NODE_FIELDS}`, { key: tapestryKey });
  if (rows.length > 0) return rows[0];
  const unlabelled = await runCypher(`MATCH (n {tapestryKey: $key}) RETURN ${NODE_FIELDS}`, { key: tapestryKey });
  return unlabelled[0] || null;
}

/**
 * Compare two derived Tapestry JSON objects, ignoring only the two build timestamps:
 * graphContext.derivedAt and graphContext.parentJsonSchemas[i].lastValidated.
 */
function stripVolatileTimestamps(value, path = []) {
  if (Array.isArray(value)) {
    return value.map((item, i) => stripVolatileTimestamps(item, [...path, String(i)]));
  }
  if (!value || typeof value !== 'object') return value;
  const out = {};
  const isGraphContext = path.length === 1 && path[0] === 'graphContext';
  const isSchemaVerdict = path.length === 3 && path[0] === 'graphContext' && path[1] === 'parentJsonSchemas';
  for (const key of Object.keys(value).sort()) {
    if (isGraphContext && key === 'derivedAt') continue;
    if (isSchemaVerdict && key === 'lastValidated') continue;
    out[key] = stripVolatileTimestamps(value[key], [...path, key]);
  }
  return out;
}

function sameDerivedJson(stored, built) {
  if (!stored || !built || typeof stored !== 'object' || typeof built !== 'object') {
    return stored === built;
  }
  return JSON.stringify(stripVolatileTimestamps(stored)) === JSON.stringify(stripVolatileTimestamps(built));
}

async function writeDerived(node, deriverLabel, data) {
  const envelope = await store.put(node.tapestryKey, data, {
    rebuiltFrom: `derive:${deriverLabel}`,
  });

  // Update Neo4j timestamp, on the node itself
  await writeCypher(`
    MATCH (n) WHERE elementId(n) = $elementId AND n.tapestryKey = $key
    SET n.tapestryJsonUpdatedAt = $ts
  `, { elementId: node.elementId, key: node.tapestryKey, ts: envelope.updatedAt });

  return { tapestryKey: node.tapestryKey, derivedBy: deriverLabel, envelope };
}

/**
 * Derive tapestryJSON for a single node.
 * @param {{ tapestryKey: string, uuid: string, labels: string[], elementId?: string, ... }} node
 * @param {{ judge?: object, fromGraph?: boolean }} [ctx] what a derive pass shares with each node's deriver: one
 *   _schemas.js judge, so each concept's schema is read and compiled once a pass (ADR graph-operations-first-slice/0042
 *   Decision 6). fromGraph: the word deriver builds its base from the node's json tag, never from the stored entry
 *   (refreshFromGraph below; ADR tapestry-explorer-change/0020 Decision 2)
 * @returns {{ tapestryKey, derivedBy, envelope }|null}
 */
async function deriveNode(node, ctx = {}) {
  const deriver = pickDeriver(node.labels || []);
  if (!deriver) return null;

  // The derivers' queries start from the node's element id; a caller that has only its key gets it here.
  if (!node.elementId) {
    const found = await findByKey(node.tapestryKey);
    if (!found) return null;
    node = { ...node, elementId: found.elementId };
  }

  const data = await deriver.fn(node, ctx);
  if (!data) return null;

  return writeDerived(node, deriver.label, data);
}

/**
 * Derive tapestryJSON for a node identified by its tapestryKey.
 * Fetches the node from Neo4j, then delegates to deriveNode().
 */
async function deriveByKey(tapestryKey) {
  const node = await findByKey(tapestryKey);
  if (!node) return null;
  return deriveNode(node);
}

/**
 * Derive tapestryJSON for all nodes with a given label.
 * Returns { derived, skipped, errors }.
 */
async function deriveAll(label) {
  if (!derivers.has(label)) {
    return { derived: 0, skipped: 0, errors: 0, message: `No deriver registered for label: ${label}` };
  }

  // The nodes with a key and an address (a uuid or an id), as the cache counts count them (story
  // graph-operations-foundation #7): the concept graph's nodes. Since `tapestry-keys` every node has a key, and the
  // trust pipeline's SetOfNostrUserWotMetricsCards carry the label Set with no address; nothing reads a Tapestry JSON
  // for them, and there were 370,377 on staging (graph-operations-foundation #8).
  const rows = await runCypher(`
    MATCH (n:${label})
    WHERE n.tapestryKey IS NOT NULL AND (n.uuid IS NOT NULL OR n.id IS NOT NULL)
    RETURN ${NODE_FIELDS}
  `);

  let derived = 0, skipped = 0, errors = 0;
  // One judge for the pass: each concept's schema is read and compiled once, not once a node (ADR
  // graph-operations-first-slice/0042 Decision 6). A schema changed during the pass is seen by the next one.
  const { judge } = require('../operations/catalog/graph/_schemas');
  const ctx = { judge: judge((cypher, params) => runCypher(cypher, params)) };

  for (const node of rows) {
    try {
      const result = await deriveNode(node, ctx);
      if (result) derived++;
      else skipped++;
    } catch (err) {
      console.error(`[tapestry-derive] Error deriving ${node.tapestryKey}:`, err.message);
      errors++;
    }
  }

  return { derived, skipped, errors, total: rows.length };
}

/**
 * Bring one node's stored Tapestry JSON in line with the graph, after a write changed it (story tapestry-explorer-change
 * #20, ADR tapestry-explorer-change/0020 Decision 2). It registers the derivers when none are registered. Its callers,
 * through graph/_refresh.js, are update-node, create-element and add-to-concept; the six property operations (ADR
 * word-property-nodes/0001 Decision 5); create-concept, for each node it made (ADR
 * graph-operations-first-slice/0132 Decision 7); update-concept, for each node it changed (ADR
 * graph-operations-first-slice/0133 Decision 5), its elements among them (ADR graph-operations-first-slice/0134); and import file for each node it made, changed or reached through a relationship
 * it added, removed or restored (story firmware-from-file #4; ADR firmware-from-file/0003 Decision 2).
 *
 * The guard (principle 4: neo4j is the self, and the LMDB a cache under it that can hold what exists nowhere else;
 * BIBLE §29 and §30). It leaves the stored entry exactly as it is, answering kept with why, when:
 *   1. any json tag of the node holds an lmdb: reference: the entry may be the only copy of that JSON (an offload);
 *   2. an entry exists whose rebuiltFrom does not start with "derive:": one the old POST /api/tapestry-key/:key or the
 *      old offload wrote (both closed), or unstamped, whose content may be held nowhere in the graph.
 * Otherwise it derives the node with fromGraph, so the word and set derivers (the set's since ADR firmware-from-file/0003
 * Decision 3) build from the json tag and tapestryOwnSections, not from the stored entry.
 *
 * It then writes nothing, neither the entry nor the node's date, and answers refreshed with unchanged: true, when all of
 * these hold:
 *   1. the stored entry's rebuiltFrom is this deriver's stamp, derive:<label>;
 *   2. the node's tapestryJsonUpdatedAt equals the entry's updatedAt;
 *   3. the entry's data is what was just built, the two build times of sameDerivedJson set aside.
 * Else store.put replaces the entry in one step and the node gets its date. So a repeat that changes nothing leaves both
 * as they are, and a repeat after a refresh whose store or date write failed writes both. Nothing is removed first: a
 * derive that throws leaves the old entry in place, and no reader ever finds no entry.
 *
 * `judge`, one checker for a list of nodes, as deriveAll's pass has one (ADR graph-operations-first-slice/0134 Decision 6);
 * without it the deriver makes its own.
 *
 * @returns {{ outcome: 'refreshed' | 'kept' | 'none' | 'failed', why: string|null, unchanged?: boolean }} never throws
 */
async function refreshFromGraph(tapestryKey, { judge = null } = {}) {
  try {
    if (!derivers.size) require('./derivers').registerAll();
    const node = await findByKey(tapestryKey);
    if (!node) return { outcome: 'none', why: 'no node has this tapestryKey' };
    const deriver = pickDeriver(node.labels || []);
    if (!deriver) return { outcome: 'none', why: 'no deriver takes this node' };
    const tags = await runCypher(`
      MATCH (n) WHERE elementId(n) = $elementId
      MATCH (n)-[:HAS_TAG]->(tag { type: 'json' })
      RETURN tag.value AS value
    `, { elementId: node.elementId });
    const { isLmdbRef } = require('./tapestry-resolve');
    if (tags.some((t) => typeof t.value === 'string' && isLmdbRef(t.value))) {
      return { outcome: 'kept', why: 'its json tag is an lmdb: reference, so the stored entry may be the only copy of that JSON' };
    }
    const entry = store.get(tapestryKey);
    if (entry && !(typeof entry.rebuiltFrom === 'string' && entry.rebuiltFrom.startsWith('derive:'))) {
      return { outcome: 'kept', why: 'the stored entry was not written by the derive step, so it may hold what the graph does not' };
    }
    const data = await deriver.fn(node, { fromGraph: true, judge });
    if (!data) return { outcome: 'none', why: 'the deriver built nothing for this node' };
    const expectedStamp = `derive:${deriver.label}`;
    // writeDerived puts the entry, then dates the node with the entry's updatedAt, so two that differ leave the
    // second step owed.
    const datesAgree = !!entry && node.tapestryJsonUpdatedAt === entry.updatedAt;
    if (datesAgree && entry.rebuiltFrom === expectedStamp && sameDerivedJson(entry.data, data)) {
      return { outcome: 'refreshed', why: null, unchanged: true };
    }
    await writeDerived(node, deriver.label, data);
    return { outcome: 'refreshed', why: null };
  } catch (e) {
    return { outcome: 'failed', why: String((e && e.message) || e) };
  }
}

/**
 * Get a list of registered deriver labels.
 */
function registeredLabels() {
  return [...derivers.keys()];
}

module.exports = {
  registerDeriver,
  pickDeriver,
  sameDerivedJson,
  deriveNode,
  deriveByKey,
  refreshFromGraph,
  deriveAll,
  registeredLabels,
};
