/**
 * Client for the node-json read (ADR graph-operations-first-slice/0113 Decision 4): the JSON of
 * nodes by their own addresses, from Neo4j and the Tapestry LMDB. A Tapestry's page resolves its
 * imports here before it asks the relay.
 */
import { addressChunks, overLongAddresses, ADDRESS_MAX_LENGTH } from '../pages/tapestries/conceptOptions.mjs';

/**
 * Fetch the JSON of each distinct address, the requests in parallel: at most fifty addresses to a
 * request, and each request's query short enough for the proxy in front of the server
 * (Amendment 2). An address over ADDRESS_MAX_LENGTH characters is left out and reported with
 * console.warn, so one such import of a Tapestry's doesn't fail the read of the others; the caller
 * reads it from the relay, as it does any address with no answer here.
 * Throws when any request fails, so the caller can say the graph couldn't be read.
 *
 * @param {Array<string>} addresses
 * @returns {Promise<Array<{uuid: string, json: object|null}>>}
 */
export async function fetchNodeJson(addresses) {
  const skipped = overLongAddresses(addresses);
  if (skipped.length) {
    console.warn(`node-json: ${skipped.length} address(es) over ${ADDRESS_MAX_LENGTH} characters are read from the relay, not the graph:`, skipped);
  }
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
