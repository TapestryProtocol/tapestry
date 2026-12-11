/**
 * Client for a kernel concept's place on this instance (ADR graph-operations-first-slice/0113
 * Decision 12). The pages take a firmware concept's address from the server and build none.
 */

/**
 * @param {string} slug  a slug of the kernel table, such as 'tapestry'
 * @returns {Promise<{installed: boolean, address: string|null, basis: string}>}
 * @throws {Error} when the read fails; `err.address` is the address the server's failed answer
 *   still gave (the kernel rule's, which needs no read: Amendment 2), or null when it gave none,
 *   as when the answer is not the server's.
 */
export async function fetchFirmwareConcept(slug) {
  const res = await fetch(`/api/concept-graph/firmware-concept/${encodeURIComponent(slug)}`);
  const data = await res.json().catch(() => null);
  if (!data || !data.success) {
    const err = new Error(data?.error || `Failed to read the ${slug} concept: status ${res.status}`);
    err.address = data && typeof data.address === 'string' && data.address ? data.address : null;
    throw err;
  }
  return { installed: data.installed === true, address: data.installed === true ? data.address : null, basis: data.basis };
}
