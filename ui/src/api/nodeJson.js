/**
 * Client for the node-json read (ADR graph-operations-first-slice/0113 Decision 4): the JSON of
 * nodes by their own addresses, from Neo4j and the Tapestry LMDB. A Tapestry's page resolves its
 * imports here before it asks the relay.
 */
import { addressChunks } from '../pages/tapestries/conceptOptions.mjs';

/**
 * Fetch the JSON of each distinct address, fifty to a request, the requests in parallel.
 * Throws when any request fails, so the caller can say the graph couldn't be read.
 *
 * @param {Array<string>} addresses
 * @returns {Promise<Array<{uuid: string, json: object|null}>>}
 */
export async function fetchNodeJson(addresses) {
  const chunks = addressChunks(addresses);
  const answers = await Promise.all(chunks.map(async (chunk) => {
    const query = chunk.map((a) => `uuid=${encodeURIComponent(a)}`).join('&');
    const res = await fetch(`/api/concept-graph/node-json?${query}`);
    const data = await res.json().catch(() => null);
    if (!data || !data.success) throw new Error(data?.error || `Failed to read node JSON: status ${res.status}`);
    return Array.isArray(data.nodes) ? data.nodes : [];
  }));
  return answers.flat();
}
