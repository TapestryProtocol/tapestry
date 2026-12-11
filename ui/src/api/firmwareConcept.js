/**
 * Client for a kernel concept's place on this instance (ADR graph-operations-first-slice/0113
 * Decision 12). The pages take a firmware concept's address from the server and build none.
 */

/**
 * @param {string} slug  a slug of the kernel table, such as 'tapestry'
 * @returns {Promise<{installed: boolean, address: string|null, basis: string}>}
 */
export async function fetchFirmwareConcept(slug) {
  const res = await fetch(`/api/concept-graph/firmware-concept/${encodeURIComponent(slug)}`);
  const data = await res.json().catch(() => null);
  if (!data || !data.success) throw new Error(data?.error || `Failed to read the ${slug} concept: status ${res.status}`);
  return { installed: data.installed === true, address: data.installed === true ? data.address : null, basis: data.basis };
}
