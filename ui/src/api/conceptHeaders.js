/**
 * Client for the concept-headers read (ADR tapestries/0008 Decision 1-A).
 * Returns every concept header the graph holds, with its JSON resolved from Neo4j + Tapestry
 * LMDB — the Tapestries concept picker's source, so a concept with no event can be picked.
 */

/**
 * Fetch every concept header in the instance's graph.
 * @returns {Promise<Array<{handle: string, name: string, json: object|null}>>}
 */
export async function fetchConceptHeaders() {
  const res = await fetch('/api/concept-graph/concept-headers');
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Failed to fetch concept headers');
  return data.headers || [];
}
