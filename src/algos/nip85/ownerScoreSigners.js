'use strict';
/**
 * The keys the owner's kind-30382 scores are signed with this run (owner-assistant #3, Loom G5.9.c, ADR
 * owner-assistant/0006 decision 2, the publishers' side).
 *
 * The score run asks the control panel first: POST /api/owner-scores/hand-over on loopback decides, and runs the SBA's
 * hand-over inside the self-Map's own lock. The answer only ever stops the SBA; it never keeps it going. So when the
 * route doesn't answer, or answers without success, the run falls back to the safe answer: the SBA signs, and the
 * owner's own Tapestry Assistant too once they have asked. The move then waits a run.
 *
 * Each key appears once. The owner's own key is never the SBA's under that name. And if their own key can't be read
 * the SBA signs, whatever the route said, so the owner's scores never stop for want of a key (test plan G6; an SBA
 * that signs with no score self-entry claims nothing).
 */

const HAND_OVER_URL = 'http://127.0.0.1:7778/api/owner-scores/hand-over';
const BUDGET_MS = 60 * 1000;

function defaultDeps() {
  const keys = () => require('../../utils/assistantKeys');
  return {
    fetch: (url, init) => fetch(url, init),
    getOwnerPubkey: () => require('../../utils/config').getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', ''),
    hasAskedForOwnAssistant: (pubkey) => keys().hasAskedForOwnAssistant(pubkey),
    getOwnAssistantKeys: (pubkey) => keys().getOwnAssistantKeys(pubkey),
    getOwnerAssistantKeys: () => keys().getOwnerAssistantKeys(),
    budgetMs: BUDGET_MS,
  };
}

const lower = (v) => (typeof v === 'string' ? v.toLowerCase() : null);

/** The route's answer when it is one: success, with both booleans. Anything else is null, the fallback. */
async function askHandOver(d) {
  try {
    const res = await d.fetch(HAND_OVER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(d.budgetMs),
    });
    const body = await res.json();
    if (res.ok && body && body.success === true && typeof body.ownSigns === 'boolean' && typeof body.sbaSigns === 'boolean') return body;
    console.error(`[ownerScoreSigners] the hand-over route answered ${res.status} without a plan; signing as the fallback`);
  } catch (err) {
    console.error(`[ownerScoreSigners] the hand-over route didn't answer (${err && err.message ? err.message : err}); signing as the fallback`);
  }
  return null;
}

/**
 * @param {Object} [deps]  fetch, getOwnerPubkey, hasAskedForOwnAssistant, getOwnAssistantKeys, getOwnerAssistantKeys
 * @returns {Promise<Array<{ role: 'own'|'sba', privkey: string, pubkey: string }>>} in signing order
 */
async function ownerScoreSigners(deps = {}) {
  const d = { ...defaultDeps(), ...deps };
  const owner = lower(String(d.getOwnerPubkey() || ''));
  let plan = await askHandOver(d);
  if (!plan) {
    let asked = false;
    try { asked = (await d.hasAskedForOwnAssistant(owner)) === true; } catch { asked = false; }
    plan = { ownSigns: asked, sbaSigns: true };
  }

  const sba = await Promise.resolve().then(() => d.getOwnerAssistantKeys()).catch(() => null);
  const sbaPubkey = sba ? lower(sba.pubkey) : null;
  const signers = [];
  if (plan.ownSigns) {
    const own = await Promise.resolve().then(() => d.getOwnAssistantKeys(owner)).catch(() => null);
    const ownPubkey = own ? lower(own.pubkey) : null;
    if (own && own.privkey && ownPubkey && ownPubkey !== sbaPubkey) signers.push({ role: 'own', privkey: own.privkey, pubkey: ownPubkey });
    else console.error("[ownerScoreSigners] the owner's own Tapestry Assistant's key could not be read; it signs nothing this run");
  }
  if ((plan.sbaSigns || signers.length === 0) && sba && sba.privkey && sbaPubkey) {
    signers.push({ role: 'sba', privkey: sba.privkey, pubkey: sbaPubkey });
  }
  return signers;
}

module.exports = { ownerScoreSigners, HAND_OVER_URL };
