'use strict';
/**
 * The owner's scores and their own Tapestry Assistant (owner-assistant #3, Loom G5.9.c, ADR owner-assistant/0006).
 *
 * One state, derived on every read and stored nowhere (decision 1; CLAUDE.md invariant 3):
 *   - asked: the owner has asked for a Tapestry Assistant of their own (ADR 0003);
 *   - moved: their newest Treasure Map names their own key for rank and followers and gives the SBA no score
 *     (src/lib/owner-scores.js);
 *   - ownScoresLanded: a kind 30382 their own key signed is in local strfry;
 *   - handedOver = asked && moved && ownScoresLanded. It is the one answer for the SBA's stop, the loader and search.
 * A read that can't finish answers `finished: false`, and every caller then fails safe: the SBA keeps signing, and
 * search keeps the SBA's columns.
 *
 *   POST /api/owner-scores/hand-over  the score run asks which keys sign this run (decision 2). The owner's session or a
 *                                     direct-local caller only; an admin is refused 403, since nobody else signs as the
 *                                     SBA. Once handed over, it presses the SBA's self-Map switch on the score part, and
 *                                     answers sbaSigns: false only when the SBA's newest self-Map claims no score.
 *   GET  /api/owner-scores/status     { asked, handedOver, sbaPubkey }, for House Search Defaults (decision 5).
 */

const { scoresMoved } = require('../../lib/owner-scores');

const HEX64 = /^[0-9a-f]{64}$/i;
const hex = (v) => (typeof v === 'string' && HEX64.test(v) ? v.toLowerCase() : null);
const SCORE_KIND = 30382;
const TREASURE_MAP_KIND = 10040;
/** How long search keeps an answer (decision 5): one Map read a minute, per process. */
const MEMO_MS = 60 * 1000;

/** A key's private key as bytes: a Uint8Array as it is, an nsec decoded, else hex. */
function privkeyBytes(privkey) {
  if (privkey instanceof Uint8Array) return privkey;
  const s = String(privkey || '');
  // A key that can't be decoded throws a fixed error that holds none of it (ADR security-auth-exposure/0008).
  if (s.startsWith('nsec')) return require('../../lib/stored-key').decodeStoredKey(s, 'the Assistant key');
  return Uint8Array.from(Buffer.from(s, 'hex'));
}

/** The real dependencies, required lazily so the module loads in a bare checkout. */
function defaultDeps() {
  const keys = () => require('../../utils/assistantKeys');
  return {
    getConfigFromFile: (key, fallback) => require('../../utils/config').getConfigFromFile(key, fallback),
    hasAskedForOwnAssistant: (pubkey) => keys().hasAskedForOwnAssistant(pubkey),
    getOwnerAssistantPubkey: () => keys().getOwnerAssistantPubkey(),
    getOwnerAssistantKeys: () => keys().getOwnerAssistantKeys(),
    getOwnAssistantPubkeyFor: (pubkey) => keys().getOwnAssistantPubkeyFor(pubkey),
    getOwnAssistantKeys: (pubkey) => keys().getOwnAssistantKeys(pubkey),
    getAssistantKeys: (pubkey) => keys().getAssistantKeys(pubkey),
    scanLocal: (filter) => require('../setup/status').scanLocalStrict(filter),
    readRelay: (url, filter) => require('../_shared/relaySource').readRelayEvents(url, filter),
    mapDefaultRelays: () => require('../export/nip85/currentMap').defaultRelays(),
    now: () => Date.now(),
    privkeyBytesOf: privkeyBytes,
    syncScoreClaims: (input) => require('../assistant/selfMapPublish').syncScoreClaims(input),
  };
}

const attempt = (fn, fallback) => Promise.resolve().then(fn).catch(() => fallback);

/**
 * The owner's scores state (decision 1). Before the ask nothing is read past the key store's envelope, so an instance
 * whose owner hasn't asked does exactly what it does today (story AC-1).
 * @returns {Promise<{ finished: boolean, reason: ?string, owner: ?string, sbaPubkey: ?string, ownPubkey: ?string,
 *   asked: boolean, moved: boolean, ownScoresLanded: boolean, handedOver: boolean }>}
 */
async function readOwnerScoresState(deps = {}) {
  const d = { ...defaultDeps(), ...deps };
  const owner = hex(d.getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', ''));
  const sbaPubkey = hex(await attempt(() => d.getOwnerAssistantPubkey(), null));
  const base = { owner, sbaPubkey, ownPubkey: sbaPubkey, asked: false, moved: false, ownScoresLanded: false, handedOver: false };
  if (!owner || !sbaPubkey) return { ...base, finished: false, reason: 'no-owner-or-sba' };

  const asked = (await attempt(() => d.hasAskedForOwnAssistant(owner), false)) === true;
  if (!asked) return { ...base, finished: true, reason: null };

  // Their own key must read, private key included: the score run would sign with it.
  const ownPubkey = hex(await attempt(() => d.getOwnAssistantPubkeyFor(owner), null));
  const ownKeys = await attempt(() => d.getOwnAssistantKeys(owner), null);
  const asAsked = { ...base, asked: true, ownPubkey: ownPubkey || sbaPubkey };
  if (!ownPubkey || ownPubkey === sbaPubkey || !ownKeys || !ownKeys.privkey || hex(ownKeys.pubkey) !== ownPubkey) {
    return { ...asAsked, finished: false, reason: 'own-key-unreadable' };
  }

  const status = require('../setup/status');
  const map = await status.lookupNewest({ kind: TREASURE_MAP_KIND, pubkey: owner, relays: status.treasureMapRelays(d) }, d);
  if (!map || !map.finished) return { ...asAsked, finished: false, reason: (map && map.reason) || 'map-unread' };
  const moved = scoresMoved({ mapEvent: map.event || null, ownPubkey, sbaPubkey });

  let ownScoresLanded;
  try {
    const events = await d.scanLocal({ kinds: [SCORE_KIND], authors: [ownPubkey], limit: 1 });
    ownScoresLanded = (Array.isArray(events) ? events : []).some((e) => e && e.kind === SCORE_KIND && hex(e.pubkey) === ownPubkey);
  } catch {
    return { ...asAsked, moved, finished: false, reason: 'instance-unanswered' };
  }
  return { ...asAsked, finished: true, reason: null, moved, ownScoresLanded, handedOver: moved && ownScoresLanded };
}

/**
 * The pubkey a Map's `30382:*` rows should name for `pubkey` (decisions 1 and 4): for the owner who has asked and whose
 * own key has landed scores, their own key; for everyone else, and for the owner until then, what getAssistantKeys
 * gives, as today. So the builder never points readers at a key with no scores (story correction 1).
 * @returns {Promise<?string>}
 */
async function ownerScoresProviderFor(pubkey, deps = {}) {
  const d = { ...defaultDeps(), ...deps };
  const owner = hex(d.getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', ''));
  if (owner && hex(pubkey) === owner) {
    const state = await attempt(() => readOwnerScoresState(d), null);
    if (state && state.asked && state.ownScoresLanded === true && state.ownPubkey) return state.ownPubkey;
  }
  const keys = await d.getAssistantKeys(pubkey);
  return keys && typeof keys.pubkey === 'string' ? keys.pubkey : null;
}

let memo = null;
/** Forget the memoized answer (tests). */
function resetMemo() { memo = null; }

/**
 * Whose score columns search sorts on (decision 5): their own key's from the hand-over on, the SBA's before it.
 * Memoized for MEMO_MS per process; a read that doesn't finish answers the SBA's and is not kept.
 * @returns {Promise<?string>}
 */
async function ownerScoresColumnsPubkey(deps = {}) {
  const d = { ...defaultDeps(), ...deps };
  const now = d.now();
  if (memo && now - memo.at < MEMO_MS) return memo.value;
  const sba = hex(await attempt(() => d.getOwnerAssistantPubkey(), null));
  const state = await attempt(() => readOwnerScoresState(d), null);
  if (!state || !state.finished) {
    memo = null;
    return sba;
  }
  const value = state.handedOver ? state.ownPubkey : sba;
  memo = { at: now, value };
  return value;
}

/**
 * The two routes' handlers. `deps` is merged over the real ones, so every side effect can be stood in for.
 * @returns {{ handleHandOver: Function, handleStatus: Function }}
 */
function createOwnerScoresHandlers(deps = {}) {
  const d = { ...defaultDeps(), ...deps };

  /** The owner's own verified session. Never an admin's: nobody else signs as the SBA. */
  const isOwner = (req) => {
    const owner = hex(d.getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', ''));
    const session = req && req.session;
    return !!owner && !!session && session.authenticated === true && hex(session.pubkey) === owner;
  };

  /** One self-Map step; a throw is a step that failed, and the claim stands. */
  async function step(state, assistantPubkey, keys) {
    if (!keys || !keys.privkey) return { ok: false, reason: 'no-key', claimsScores: true };
    try {
      return await d.syncScoreClaims({ viewer: state.owner, assistantPubkey, privkeyBytes: d.privkeyBytesOf(keys.privkey) });
    } catch (err) {
      console.error('[owner-scores/hand-over] a self-Map step failed:', err && err.message ? err.message : err);
      return { ok: false, reason: 'failed', claimsScores: true };
    }
  }

  /** Which keys sign this run, in decision 2's order. */
  async function decide() {
    const state = await readOwnerScoresState(d);
    if (!state.asked) return { asked: false, handedOver: false, ownSigns: false, sbaSigns: true };
    if (!state.finished) return { asked: true, handedOver: false, ownSigns: true, sbaSigns: true, reason: state.reason };
    // Their own key's self-Map: score self-entries once the Map gives it the scores and they are live, never while off.
    const own = await step(state, state.ownPubkey, await attempt(() => d.getOwnAssistantKeys(state.owner), null));
    if (!state.handedOver) return { asked: true, handedOver: false, ownSigns: true, sbaSigns: true, own };
    // The SBA hands over: its self-Map first, and it stops only once its newest version claims no score.
    const sba = await step(state, state.sbaPubkey, await attempt(() => d.getOwnerAssistantKeys(), null));
    const stops = !!sba && sba.ok === true && sba.claimsScores === false;
    return { asked: true, handedOver: true, ownSigns: true, sbaSigns: !stops, own, sba };
  }

  async function handleHandOver(req, res) {
    if (!isOwner(req) && !(req && req.localTrusted === true)) {
      return res.status(403).json({ success: false, error: 'Only the owner, or this instance itself, runs the scores hand-over.' });
    }
    try {
      const out = await decide();
      console.log(`[owner-scores/hand-over] asked ${out.asked}, handed over ${out.handedOver}: own signs ${out.ownSigns}, SBA signs ${out.sbaSigns}`);
      return res.json({ success: true, ...out });
    } catch (err) {
      console.error('[owner-scores/hand-over] could not decide which keys sign:', err && err.message ? err.message : err);
      return res.status(500).json({ success: false, error: 'Could not decide which keys sign the owner\'s scores' });
    }
  }

  async function handleStatus(req, res) {
    try {
      const state = await readOwnerScoresState(d);
      return res.json({ success: true, asked: state.asked === true, handedOver: state.handedOver === true, sbaPubkey: state.sbaPubkey || null });
    } catch (err) {
      console.error('[owner-scores/status] could not read the owner\'s scores state:', err && err.message ? err.message : err);
      return res.status(500).json({ success: false, error: 'Could not read the owner\'s scores state' });
    }
  }

  return { handleHandOver, handleStatus };
}

const ready = createOwnerScoresHandlers();

module.exports = {
  readOwnerScoresState,
  ownerScoresProviderFor,
  ownerScoresColumnsPubkey,
  resetMemo,
  createOwnerScoresHandlers,
  handleHandOver: ready.handleHandOver,
  handleStatus: ready.handleStatus,
  MEMO_MS,
};
