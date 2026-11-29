/**
 * House Search Defaults' notice once the SBA has handed the owner's scores over (owner-assistant #3, Loom G5.9.c, ADR
 * owner-assistant/0006 decision 5; story § Words). Plain ESM with no imports, so a Node suite loads it as it is.
 */

export const HANDED_OVER_NOTICE = "These defaults name this instance's Second Brain Assistant as the delegated signer. It no longer updates the owner's scores: the owner's own Tapestry Assistant does. Save the defaults again to use it.";

/**
 * Show the notice? Only once the SBA has handed over (GET /api/owner-scores/status) and the saved defaults' delegated
 * signer is the SBA, whose score columns no longer change. It never saves anything.
 * @param {{ ownerScores: ?{ handedOver?: boolean, sbaPubkey?: ?string }, savedDelegate: ?string }} input
 * @returns {boolean}
 */
export function showsHandedOverNotice({ ownerScores, savedDelegate }) {
  return !!ownerScores && ownerScores.handedOver === true
    && typeof ownerScores.sbaPubkey === 'string' && ownerScores.sbaPubkey.length > 0
    && savedDelegate === ownerScores.sbaPubkey;
}
