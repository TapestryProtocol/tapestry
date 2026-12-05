/**
 * Pure, React-free builders for the Tapestries concept-picker options and for resolving a
 * tapestry's imports from the graph (ADR tapestries/0008). No React/DOM imports, so every
 * function is unit-testable in the stack-free Node runner via dynamic import().
 *
 * A concept reaches the picker from two sources — the graph's concept headers (the definitive
 * copy, BIBLE §30) and the relay's kind-39998 header events — and both carry the same header
 * JSON, so one builder makes the option from either.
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

/** Build a picker option from a kind-39998 concept-header event (or null to skip). */
export function optionFromEvent(ev) {
  const dTag = ev?.tags?.find((t) => t[0] === 'd')?.[1];
  if (!dTag || !ev.pubkey) return null; // an addressable event with no d-tag has no stable identity
  let json = null;
  try {
    const raw = ev.tags.find((t) => t[0] === 'json')?.[1];
    if (raw) json = JSON.parse(raw);
  } catch { /* malformed json → the d-tag fallbacks in optionFromHeader */ }
  return optionFromHeader({ handle: `39998:${ev.pubkey}:${dTag}`, json });
}

/**
 * Merge the two sources into the picker's options: one option per concept, sorted by name.
 * The graph's headers come first and win; a header only the relay holds is still offered.
 * Only the instance's own concepts are taken from the graph (handle under its Tapestry
 * Assistant) — the relay scan is already `authors: [taPubkey]`. Either source may be
 * undefined when its load failed.
 *
 * @param {{graphHeaders?: Array, relayEvents?: Array, taPubkey: string}} args
 */
export function mergeConceptOptions({ graphHeaders, relayEvents, taPubkey } = {}) {
  const byHandle = new Map();
  const add = (option) => {
    if (option && !byHandle.has(option.handle)) byHandle.set(option.handle, option);
  };
  const ownPrefix = `39998:${taPubkey}:`;
  for (const h of (Array.isArray(graphHeaders) ? graphHeaders : [])) {
    if (h && typeof h.handle === 'string' && h.handle.startsWith(ownPrefix)) add(optionFromHeader(h));
  }
  for (const ev of (Array.isArray(relayEvents) ? relayEvents : [])) add(optionFromEvent(ev));
  return [...byHandle.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * From the core-nodes results of a tapestry's members, map each concept graph's uuid to its
 * `graph` block — what a `graph.imports` entry with that uuid resolves to. A result that is
 * null (the fetch failed), not found (this graph does not hold the concept), or without a
 * graph block is skipped; the caller reads those imports from the relay.
 *
 * @param {Array<{found: boolean, nodes: object}|null>} coreNodeResults
 * @returns {Map<string, object>}
 */
export function importGraphsFromCoreNodes(coreNodeResults) {
  const map = new Map();
  for (const result of (Array.isArray(coreNodeResults) ? coreNodeResults : [])) {
    const cg = result && result.found ? result.nodes?.conceptGraph : null;
    const graph = cg?.json?.graph;
    if (cg?.uuid && graph && typeof graph === 'object') map.set(cg.uuid, graph);
  }
  return map;
}
