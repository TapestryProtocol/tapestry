/**
 * conceptHeaders — every concept header the graph holds, with its JSON.
 *
 * Per ADR tapestries/0008 Decision 1-A: the Tapestries concept picker reads its options from
 * the graph, so a concept with no event behind it can be picked (BIBLE §30). This is the read
 * behind GET /api/concept-graph/concept-headers.
 *
 * Each header's JSON is its `json` tag, read the way conceptCoreNodes.js reads it: an
 * `lmdb:<key>` value is fetched from the Tapestry LMDB store, an inline value passes through.
 * A header whose JSON is missing or does not parse is returned with `json: null`, not dropped:
 * the concept still exists.
 *
 * runCypher + resolveValue are lazy-required (or injected via `deps`) so the shaping is
 * unit-testable stack-free.
 */

const { coerceJson } = require('./conceptCoreNodes');

// Keyed on the ConceptHeader label. Grouping by header makes a header with two json tags one row.
const CONCEPT_HEADERS_CYPHER = `MATCH (h:ConceptHeader)
       OPTIONAL MATCH (h)-[:HAS_TAG]->(j:NostrEventTag {type: 'json'})
       RETURN h.uuid AS handle, h.name AS name, head(collect(DISTINCT j.value)) AS json
       ORDER BY h.name`;

/**
 * Map Cypher rows (the RETURN aliases above) to `{ handle, name, json }`. `resolve` (default
 * identity) is applied to each raw json value before coercion — that is where an `lmdb:<key>`
 * pointer becomes its stored object.
 */
function shapeConceptHeaders(rows, resolve = (v) => v) {
  return (rows || []).map((row) => ({
    handle: row.handle,
    name: row.name,
    json: coerceJson(resolve(row.json)),
  }));
}

/**
 * Read every concept header by one label-keyed query.
 * @param {{runCypher?:Function, resolveValue?:Function}} [deps]  injectable for stack-free tests
 * @returns {Promise<Array<{handle:string, name:string, json:object|null}>>}
 */
async function listConceptHeaders(deps = {}) {
  const runCypher = deps.runCypher || require('./neo4j-driver').runCypher;
  const resolveValue = deps.resolveValue || require('./tapestry-resolve').resolveValue;
  const rows = await runCypher(CONCEPT_HEADERS_CYPHER);
  return shapeConceptHeaders(rows, resolveValue);
}

module.exports = { CONCEPT_HEADERS_CYPHER, shapeConceptHeaders, listConceptHeaders };
