/**
 * nodeJson — the JSON of nodes, read by their own addresses (ADR graph-operations-first-slice/0113 Decision 4).
 *
 * Behind GET /api/concept-graph/node-json. The Tapestries pages resolve an import by its own address with this read,
 * whatever the node is: a concept graph, a header, any node with a json tag. A node matches on either label, since a
 * node seed-firmware writes has TapestryNode and no NostrEvent.
 *
 * The relationship to the json tag is named by the installed-firmware reader (relName), so the caller loads the reader
 * with ensure(read) first. runCypher, resolveValue and relName are lazy-required, or injected through `deps` so the
 * shaping is testable with no stack.
 */

const { coerceJson } = require('./conceptCoreNodes');

/** The statement for one address: the node, either label, its json tag over relationship `tag`. */
function nodeJsonCypher(tag) {
  return `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid})-[:${tag}]->(t:NostrEventTag {type: 'json'})
RETURN t.value AS json LIMIT 1`;
}

/** A plain JSON object, or null: a string, a number or an array is no node JSON. */
function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

/**
 * The JSON of each distinct address, in the order first asked: [{ uuid, json }], json null when the graph holds no
 * node there, the node has no json tag, or its value is not a JSON object. An `lmdb:<key>` value is resolved through
 * the store.
 *
 * @param {string[]} uuids
 * @param {{runCypher?:Function, resolveValue?:Function, relName?:Function}} [deps]
 */
async function readNodeJson(uuids, deps = {}) {
  const runCypher = deps.runCypher || require('./neo4j-driver').runCypher;
  const resolveValue = deps.resolveValue || require('./tapestry-resolve').resolveValue;
  const relName = deps.relName || require('./installedFirmware').relName;
  const statement = nodeJsonCypher(relName('HAS_TAG'));
  const out = [];
  for (const uuid of [...new Set(uuids)]) {
    const rows = await runCypher(statement, { uuid });
    const raw = rows && rows[0] ? rows[0].json : null;
    out.push({ uuid, json: asObject(coerceJson(await resolveValue(raw))) });
  }
  return out;
}

module.exports = { nodeJsonCypher, readNodeJson };
