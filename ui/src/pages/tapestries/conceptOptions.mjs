/**
 * Pure, React-free builders for the Tapestries concept-picker options and for resolving a
 * tapestry's imports from the graph (ADR tapestries/0008, ADR graph-operations-first-slice/0113).
 * No React/DOM imports, so every function is unit-testable in the stack-free Node runner via
 * dynamic import().
 *
 * The picker reads the graph's concept headers alone (ADR graph-operations-first-slice/0113
 * Decision 2): the graph is the definitive copy (BIBLE §30), and the server marks which headers
 * are the instance's own (`own`, Decision 3), so nothing here builds or matches an address prefix.
 */

/** The d-tag of a "kind:pubkey:d-tag" handle — split on the first two colons only, since a
 * d-tag may itself contain colons. '' when the handle has no d-tag. */
function dTagOfHandle(handle) {
  const s = String(handle || '');
  const i1 = s.indexOf(':');
  const i2 = i1 < 0 ? -1 : s.indexOf(':', i1 + 1);
  return i2 < 0 ? '' : s.slice(i2 + 1);
}

/**
 * Build a picker option from a concept header's handle and JSON (or null to skip).
 * The field rules are the ones the relay-only loader used (ADR tapestries/0003, /0005),
 * moved here verbatim.
 *
 * @param {{handle: string, json: object|null}} header
 * @returns {{handle, shortSlug, conceptGraphSlug, descriptiveSlug, name, searchText}|null}
 */
export function optionFromHeader({ handle, json } = {}) {
  const dTag = dTagOfHandle(handle);
  if (!dTag) return null; // a header with no d-tag has no stable identity
  const j = json && typeof json === 'object' ? json : {};
  const word = j.word || {};
  const conceptHeader = j.conceptHeader || {};
  // Keyword search matches this blob (not just the display name): every naming form the
  // concept-header carries — oNames/oSlugs/oKeys/oTitles/oLabels (singular+plural), word.name/slug,
  // the d-tag — plus the free-text description. Built once here; the typeahead filters on it.
  const both = (o) => (o ? [o.singular, o.plural] : []);
  const searchText = [
    ...both(conceptHeader.oNames), ...both(conceptHeader.oSlugs), ...both(conceptHeader.oKeys),
    ...both(conceptHeader.oTitles), ...both(conceptHeader.oLabels),
    word.name, word.slug, dTag, conceptHeader.description,
  ].filter(Boolean).join(' ').toLowerCase();
  return {
    handle,                                      // the concept-header coordinate (d-tag = short slug)
    shortSlug: dTag,
    // oSlugs.singular is what the derived *-concept-graph is named after (diverges from the d-tag
    // for some concepts, e.g. nostr-event-tag) — used to build a resolvable import uuid.
    conceptGraphSlug: conceptHeader.oSlugs?.singular || dTag,
    descriptiveSlug: word.slug || `concept-header-for-${dTag}`, // word.slug → clean dedup at read time
    // Friendly display name. Always a string: the picker sorts and filters on it, and a header
    // whose name field holds something else (a number, an object) falls through like a missing one.
    name: [conceptHeader.oNames?.singular, word.name].find((n) => typeof n === 'string' && n) || dTag,
    searchText,
  };
}

/**
 * The picker's options: one per header the server marks `own`, sorted by name. The first header
 * at a handle wins. Anything else in the arguments, such as relay events, is ignored.
 *
 * @param {{graphHeaders?: Array<{handle: string, name: string, json: object|null, own: boolean}>}} args
 */
export function conceptOptionsFromHeaders({ graphHeaders } = {}) {
  const byHandle = new Map();
  for (const h of (Array.isArray(graphHeaders) ? graphHeaders : [])) {
    if (!h || h.own !== true || typeof h.handle !== 'string' || byHandle.has(h.handle)) continue;
    const option = optionFromHeader(h);
    if (option) byHandle.set(option.handle, option);
  }
  return [...byHandle.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * From the node-json read's entries, map each address to its `graph` block: what a
 * `graph.imports` entry with that uuid resolves to. An entry with no string uuid, no JSON, or no
 * graph object is skipped; the caller reads those imports from the relay.
 *
 * @param {Array<{uuid: string, json: object|null}>} entries
 * @returns {Map<string, object>}
 */
export function importGraphsFromNodeJson(entries) {
  const map = new Map();
  for (const entry of (Array.isArray(entries) ? entries : [])) {
    const graph = entry && entry.json && typeof entry.json === 'object' ? entry.json.graph : null;
    if (typeof entry?.uuid === 'string' && entry.uuid && graph && typeof graph === 'object' && !Array.isArray(graph)) {
      map.set(entry.uuid, graph);
    }
  }
  return map;
}

/** The longest address the node-json read takes; a longer one is answered 400. */
export const ADDRESS_MAX_LENGTH = 512;

/**
 * The longest query string one node-json request may carry: `uuid=<encoded address>` joined by
 * `&`. It keeps the request line, with its path and method, under nginx's default 8 KB buffer
 * (ADR graph-operations-first-slice/0113 Amendment 2).
 */
export const NODE_JSON_QUERY_MAX = 6144;

const distinctStrings = (addresses) => [...new Set((Array.isArray(addresses) ? addresses : []).filter((a) => typeof a === 'string' && a))];

/**
 * The distinct addresses longer than ADDRESS_MAX_LENGTH: the node-json read would refuse the
 * whole request for one of them, so they are left out of it and read from the relay.
 *
 * @param {Array<string>} addresses
 * @returns {Array<string>}
 */
export function overLongAddresses(addresses) {
  return distinctStrings(addresses).filter((a) => a.length > ADDRESS_MAX_LENGTH);
}

/**
 * The distinct non-empty string addresses of at most ADDRESS_MAX_LENGTH characters, in order, cut
 * into chunks of at most `size` (the read takes at most fifty) whose query string stays within
 * `maxQuery` characters: one node-json request per chunk.
 *
 * @param {Array<string>} addresses
 * @param {number} [size]
 * @param {number} [maxQuery]
 * @returns {Array<Array<string>>}
 */
export function addressChunks(addresses, size = 50, maxQuery = NODE_JSON_QUERY_MAX) {
  const list = distinctStrings(addresses).filter((a) => a.length <= ADDRESS_MAX_LENGTH);
  const chunks = [];
  let chunk = [];
  let length = 0;
  for (const a of list) {
    const part = `uuid=${encodeURIComponent(a)}`.length; // and one '&' before it after the first
    if (chunk.length && (chunk.length >= size || length + 1 + part > maxQuery)) {
      chunks.push(chunk);
      chunk = [];
      length = 0;
    }
    length += chunk.length ? 1 + part : part;
    chunk.push(a);
  }
  if (chunk.length) chunks.push(chunk);
  return chunks;
}
