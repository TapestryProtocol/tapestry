/**
 * Owner endpoints — public, no auth.
 */

const { getConfigFromFile } = require('../../utils/config');
const { getOwnAssistantPubkeyFor } = require('../../utils/assistantKeys');

/**
 * GET /api/owner/pubkey
 * Returns the instance owner's nostr pubkey. Public — pubkeys are not secret.
 * Mirrors the shape of /api/assistant/pubkey for the Tapestry Assistant.
 * ownAssistantPubkey is the owner's own Tapestry Assistant once they have asked for one, else null — never the SBA —
 * so every viewer's avatar can tell the two apart (ADR owner-assistant/0005 decision 1). It reads the slot's envelope
 * only; any failure answers null.
 */
async function handleGetOwnerPubkey(req, res) {
  const pubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', '');
  if (!pubkey) {
    return res.status(404).json({ success: false, error: 'Owner pubkey not configured' });
  }
  let ownAssistantPubkey = null;
  try {
    ownAssistantPubkey = (await getOwnAssistantPubkeyFor(pubkey, { getAssistantPubkeyFor: async () => null })) || null;
  } catch {
    ownAssistantPubkey = null;
  }
  return res.json({ success: true, pubkey, ownAssistantPubkey });
}

const { handleGetAboutThisInstance } = require('./aboutThisInstance');

module.exports = { handleGetOwnerPubkey, handleGetAboutThisInstance };
