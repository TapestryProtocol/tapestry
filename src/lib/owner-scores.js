'use strict';
/**
 * Has the owner's Treasure Map moved their scores to their own Tapestry Assistant? (owner-assistant #3, ADR
 * owner-assistant/0006 decisions 1 and 2C.) Pure: CommonJS, no I/O.
 *
 * Two readings, each where it belongs:
 *   - "names their own key": the first `30382:rank` and `30382:followers` providers are their own key, read literally,
 *     as Account Setup's activate step reads them (src/api/setup/status.js), so "done" and "moved" agree;
 *   - "the SBA has no score duty": under the self-Map engine (Treasure Maps § 6 and § 9), no kind-30382 insight is a
 *     duty of the SBA, as Preferred or Alternate. So a `*`, `3038x` or `30382` row naming the SBA still keeps it
 *     publishing, whatever rank and followers say.
 */

const { mapGroups, buildProbes, dutiesOf } = require('./self-map');

const HEX64 = /^[0-9a-f]{64}$/i;
const SCORE_KIND = 30382;
const NO_RECORD = Object.freeze({ anyHeader: false, headers: new Set() });

/** The first entry named `name` whose delegate is a 64-hex pubkey, lower-cased; else null. */
function firstProvider(tags, name) {
  for (const t of Array.isArray(tags) ? tags : []) {
    if (Array.isArray(t) && t[0] === name && typeof t[1] === 'string' && HEX64.test(t[1])) return t[1].toLowerCase();
  }
  return null;
}

/**
 * @param {{ mapEvent: ?Object, ownPubkey: string, sbaPubkey: string }} input  the owner's newest kind 10040
 * @returns {boolean}
 */
function scoresMoved({ mapEvent, ownPubkey, sbaPubkey }) {
  const tags = mapEvent && Array.isArray(mapEvent.tags) ? mapEvent.tags : null;
  const own = typeof ownPubkey === 'string' && HEX64.test(ownPubkey) ? ownPubkey.toLowerCase() : null;
  const sba = typeof sbaPubkey === 'string' && HEX64.test(sbaPubkey) ? sbaPubkey.toLowerCase() : null;
  if (!tags || !own || !sba || own === sba) return false;
  if (firstProvider(tags, '30382:rank') !== own || firstProvider(tags, '30382:followers') !== own) return false;
  const groups = mapGroups(mapEvent);
  const duties = dutiesOf(groups, sba, buildProbes(groups.map((g) => g.key)), NO_RECORD);
  for (const { probe, duty } of duties.values()) {
    if (duty && probe.kind === SCORE_KIND) return false;
  }
  return true;
}

module.exports = { scoresMoved, firstProvider };
