/**
 * Pure, React-free builders for the View Tapestries rows (ADR tapestries/0009). No React/DOM
 * imports, so every function is unit-testable in the stack-free Node runner via dynamic import().
 *
 * The directory lists two sets:
 *   - the elements of this instance's own tapestry concept, read from the relay as before
 *     (ADR tapestries/0001);
 *   - the tapestries the graph holds under another author's tapestry concept, such as one made
 *     on another instance and brought in with `import nostr`. The graph says which those are;
 *     each one's record is then read from the relay by its address.
 */

export const TAPESTRY_KIND = 39999;

/**
 * The shape of another author's tapestry concept, which this instance did not write: every
 * instance's tapestry concept has the same d-tag. This instance's own address comes from the server
 * (ADR graph-operations-first-slice/0113 Decision 12); this shape only recognises others'
 * (Decision 13).
 */
const TAPESTRY_CONCEPT = /^39998:[0-9a-f]{64}:tapestry$/;

/**
 * The kind-39999 nodes the graph holds whose `z` tag names a tapestry concept other than
 * `$ownConcept`. It starts from the `nostrEvent_kind` index, since tag values have none
 * (ledger 2026-11-20-z-wiring-scans-every-tag-node). The suffix test is loose on purpose:
 * heldTapestries() applies the exact shape. A read only, sent through POST /api/neo4j/query;
 * the own concept is a parameter, never text in the query.
 */
export const HELD_TAPESTRIES_CYPHER = `MATCH (e:NostrEvent)-[:HAS_TAG]->(z:NostrEventTag)
WHERE e.kind = 39999 AND z.type = 'z'
  AND z.value STARTS WITH '39998:' AND z.value ENDS WITH ':tapestry'
  AND z.value <> $ownConcept
RETURN DISTINCT e.uuid AS uuid, e.pubkey AS author, e.name AS name, z.value AS concept`;

/** Split an address "kind:pubkey:d-tag" on its first two colons only (a d-tag may hold colons). */
function parseAddress(uuid) {
  const s = typeof uuid === 'string' ? uuid : '';
  const i1 = s.indexOf(':');
  const i2 = i1 < 0 ? -1 : s.indexOf(':', i1 + 1);
  if (i2 < 0) return null;
  return { kind: s.slice(0, i1), pubkey: s.slice(i1 + 1, i2), dTag: s.slice(i2 + 1) };
}

const tagValue = (ev, name) => ev?.tags?.find((t) => t[0] === name)?.[1];

/**
 * A directory row from a kind-39999 tapestry record (or null to skip). Title and description
 * come from the record's JSON; a record with none, or with JSON that does not parse, falls
 * back to its d-tag.
 */
export function rowFromEvent(ev) {
  const dTag = tagValue(ev, 'd');
  if (!dTag || !ev.pubkey) return null; // an addressable record with no d-tag has no stable identity
  let json = {};
  try {
    const raw = tagValue(ev, 'json');
    if (raw) json = JSON.parse(raw) || {};
  } catch {
    json = {}; // malformed json → fall back to the d-tag below
  }
  const t = json.tapestry || {};
  return {
    // uuid is the stable a-tag coordinate (kind:pubkey:d-tag), which survives edits.
    uuid: `${TAPESTRY_KIND}:${ev.pubkey}:${dTag}`,
    title: t.title || dTag,
    description: t.description || '',
    author: ev.pubkey,
    concept: tagValue(ev, 'z') || null,
  };
}

/**
 * The graph read's rows (the RETURN aliases of HELD_TAPESTRIES_CYPHER), kept when the node is
 * an element of some tapestry concept other than this instance's own and has a kind-39999
 * address. One entry per uuid.
 *
 * @param {Array<{uuid, author, name, concept}>} graphRows
 * @param {string|null} ownConcept  this instance's tapestry concept's address, as the server
 *        answers it; null or '' when it is not installed, and then no row is dropped as the own
 * @returns {Array<{uuid, author, dTag, name, concept}>}
 */
export function heldTapestries(graphRows, ownConcept) {
  const own = typeof ownConcept === 'string' && ownConcept ? ownConcept : null;
  const byUuid = new Map();
  for (const row of graphRows || []) {
    if (!row || typeof row.concept !== 'string') continue;
    if (!TAPESTRY_CONCEPT.test(row.concept) || (own && row.concept === own)) continue;
    const address = parseAddress(row.uuid);
    if (!address || address.kind !== String(TAPESTRY_KIND) || !address.pubkey || !address.dTag) continue;
    if (byUuid.has(row.uuid)) continue;
    byUuid.set(row.uuid, {
      uuid: row.uuid, author: address.pubkey, dTag: address.dTag,
      name: typeof row.name === 'string' ? row.name : '', concept: row.concept,
    });
  }
  return [...byUuid.values()];
}

/**
 * The relay filters that fetch the held tapestries' records by address, `size` addresses to a
 * filter so a long list stays inside one request line. `authors` × `#d` can match an address
 * nobody asked for; mergeTapestryRows() keeps only the ones the graph holds.
 */
export function recordFilters(held, size = 20) {
  const filters = [];
  const list = held || [];
  for (let i = 0; i < list.length; i += size) {
    const batch = list.slice(i, i + size);
    filters.push({
      kinds: [TAPESTRY_KIND],
      authors: [...new Set(batch.map((h) => h.author))],
      '#d': [...new Set(batch.map((h) => h.dTag))],
    });
  }
  return filters;
}

/**
 * The directory's rows: the own concept's elements in the relay's order, then the held
 * tapestries by title. One row per uuid; a tapestry in both reads keeps its own-concept row.
 *
 * Each row carries `ownConcept` (is it an element of this instance's tapestry concept) and
 * `inRelay`: true when the relay has its record, false when it has none, null when the scan
 * for it failed. The tapestry's page reads the relay, so it opens only for the first.
 *
 * @param {{ownEvents?: Array, held?: Array, heldEvents?: Array|null}} sources
 *   `heldEvents` is what the recordFilters() scans returned, or null when they failed.
 */
export function mergeTapestryRows({ ownEvents, held, heldEvents } = {}) {
  const rows = [];
  const seen = new Set();
  for (const ev of ownEvents || []) {
    const row = rowFromEvent(ev);
    if (!row || seen.has(row.uuid)) continue;
    seen.add(row.uuid);
    rows.push({ ...row, ownConcept: true, inRelay: true });
  }

  // The newest version at each address the scans returned.
  const newest = new Map();
  for (const ev of heldEvents || []) {
    const dTag = tagValue(ev, 'd');
    if (!dTag || !ev.pubkey) continue;
    const uuid = `${TAPESTRY_KIND}:${ev.pubkey}:${dTag}`;
    const prior = newest.get(uuid);
    if (!prior || (ev.created_at || 0) > (prior.created_at || 0)) newest.set(uuid, ev);
  }

  const others = [];
  for (const h of held || []) {
    if (seen.has(h.uuid)) continue;
    seen.add(h.uuid);
    const fromRecord = newest.has(h.uuid) ? rowFromEvent(newest.get(h.uuid)) : null;
    others.push(fromRecord
      ? { ...fromRecord, concept: h.concept, ownConcept: false, inRelay: true }
      : {
        uuid: h.uuid, title: h.name || h.dTag, description: '', author: h.author,
        concept: h.concept, ownConcept: false, inRelay: heldEvents ? false : null,
      });
  }
  others.sort((a, b) => a.title.localeCompare(b.title));
  return [...rows, ...others];
}
