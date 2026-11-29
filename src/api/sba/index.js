'use strict';
/**
 * The SBA's own routes, under /api/sba/ — the owner's Settings page for the instance's Second Brain Assistant
 * (owner-assistant #4, ADR owner-assistant/0004 decision 1).
 *
 * Each is built from its My Assistant twin's own factory with one dependency changed: the key lookup is bound to the
 * SBA's key (getOwnerAssistantKeys) and ignores what it is asked for, so nothing in a request can choose another key.
 * A route signs as the SBA, or refuses as its twin does when it has no key. The viewer is still the session's pubkey,
 * the owner's: the Duty Menu's offer is the instance's, and the self-Map's "should say" is what the owner's Treasure Map
 * gives the SBA. src/api/index.js registers each behind adminApi.requireOwnerOnly, and the route table marks each
 * owner-only, so an admin, a customer, a visitor and a direct-local caller are refused before a handler runs.
 *
 *   GET  /api/sba/attention              the SBA's four identity actions, by the hub's own checks (decision 2)
 *   GET  /api/sba/status                 the profile editor's read, about the SBA for the session's pubkey
 *   POST /api/sba/publish-profile        the one writer of an assistant's kind 0, its second mount (decision 5)
 *   POST /api/sba/outbox-relays/publish  the SBA's relay list (kind 10002)
 *   POST /api/sba/duty-menu/publish      the SBA's Duty Menu (kind 39999)
 *   POST /api/sba/self-map               the SBA's self-Map (kind 10040)
 */

const { createAssistantStatusHandler, createPublishProfileHandler } = require('../assistant');
const { createPublishRelayListHandler } = require('../assistant/relayListPublish');
const { createPublishDutyMenuHandler } = require('../assistant/dutyMenuPublish');
const { createSelfMapHandler } = require('../assistant/selfMapPublish');
const { identityActionsFor } = require('../assistant/attention');

const HEX64 = /^[0-9a-f]{64}$/i;
const hex = (v) => (typeof v === 'string' && HEX64.test(v) ? v.toLowerCase() : null);

/**
 * The six handlers. `deps` is merged into each factory's own; the key lookup is applied on top, so it is always the
 * SBA's.
 */
function createSbaHandlers(deps = {}) {
  const d = { ...deps, getAssistantKeys: async () => require('../../utils/assistantKeys').getOwnerAssistantKeys() };
  const statusHandler = createAssistantStatusHandler(d);

  /** The hub's answer for the SBA, with its pubkey: the owner as viewer, the SBA as assistant. Reads no private key. */
  async function attention(req, res) {
    const session = req && req.session;
    const viewer = session && session.authenticated === true ? hex(session.pubkey) : null;
    if (!viewer) return res.json({ success: true, signedIn: false });
    try {
      const assistantPubkey = hex(require('../../utils/assistantKeys').getOwnerAssistantPubkey());
      if (!assistantPubkey) return res.json({ success: true, signedIn: true, hasAssistant: false, actions: {} });
      const actions = await identityActionsFor({ viewer, assistantPubkey }, deps);
      return res.json({ success: true, signedIn: true, hasAssistant: true, assistantPubkey, actions });
    } catch (err) {
      console.error('[sba/attention] could not check the SBA:', err && err.message ? err.message : err);
      return res.status(500).json({ success: false, error: 'Could not check the Second Brain Assistant' });
    }
  }

  /** The status handler for the session's own pubkey; the request's customerPubkey is ignored (Implementation notes). */
  function status(req, res) {
    const session = (req && req.session) || {};
    req.query = { ...(req.query || {}), customerPubkey: session.authenticated ? session.pubkey : undefined };
    return statusHandler(req, res);
  }

  return {
    attention,
    status,
    publishProfile: createPublishProfileHandler(d),
    outboxRelays: createPublishRelayListHandler(d),
    dutyMenu: createPublishDutyMenuHandler(d),
    selfMap: createSelfMapHandler(d),
  };
}

const ready = createSbaHandlers();

module.exports = {
  createSbaHandlers,
  handleSbaAttention: ready.attention,
  handleSbaStatus: ready.status,
  handleSbaPublishProfile: ready.publishProfile,
  handleSbaPublishRelayList: ready.outboxRelays,
  handleSbaPublishDutyMenu: ready.dutyMenu,
  handleSbaSelfMap: ready.selfMap,
};
