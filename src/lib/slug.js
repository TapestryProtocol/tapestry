/**
 * The canonical slug, moved out of src/lib/dtag.js unchanged (story tapestry-explorer-change #15, ADR
 * tapestry-explorer-change/0015 Decision 1). dtag.js requires it and still exports it.
 *
 * Pure, with zero requires: src/lib/conceptNames.js requires it, and the Explorer loads that file in the browser.
 */

/**
 * Canonical slug derivation. Must match the client-side version exactly.
 * Strips diacritics, lowercases, replaces non-alphanumeric with hyphens.
 */
function slug(name) {
  return name
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')  // strip diacritics
    .replace(/[^a-z0-9]+/g, '-')                        // non-alphanumeric → hyphen
    .replace(/^-|-$/g, '');                              // trim leading/trailing
}

module.exports = { slug };
