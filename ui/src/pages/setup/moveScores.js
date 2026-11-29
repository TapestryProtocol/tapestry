/**
 * The activate page's logic, pure (owner-assistant #3, Loom G5.9.c, ADR owner-assistant/0006 decision 4; review round 1,
 * blocking 1 and non-blocking 1). Plain ESM with no imports, so a Node suite loads it as it is. ActivateMove.jsx and
 * Placeholders.jsx hand it the real effects.
 */

const has = (v) => typeof v === 'string' && v.length > 0;

/**
 * What the activate page shows:
 *   'move'         an owner who has asked for a Tapestry Assistant of their own, whose Map still names the SBA, and
 *                  while a press is in flight (`pressing`), whatever /setup says meanwhile: the press's own publish
 *                  announces the Map, and so refreshes /setup, before the outside relays have answered (review round 3);
 *   'done'         that owner once their Map names their own Tapestry Assistant, and from the moment a press has
 *                  succeeded (`signed`), whatever /setup says while it is read again or if that read fails (review
 *                  round 2): the page says the move worked rather than going back to the placeholder;
 *   'unbuilt'      everyone else: the placeholder page, as before. (Not the string 'placeholder', which the appearance
 *                  suites would read as the stylesheet's .placeholder class.)
 * `signed` and `pressing` count only for someone signed in.
 * @param {{ activate: ?Object, user: ?Object, signed?: boolean, pressing?: boolean }} input  /setup's activate step,
 *   the session's user, whether a press on this page has succeeded, and whether one is in flight
 * @returns {'move'|'done'|'unbuilt'}
 */
export function activateView({ activate, user, signed = false, pressing = false }) {
  if (user && signed === true) return 'done';
  if (user && pressing === true) return 'move';
  if (!activate || typeof activate !== 'object') return 'unbuilt';
  if (activate.moving === true) return 'move';
  const asked = !!user && has(user.ownAssistantPubkey) && has(user.assistantPubkey) && user.ownAssistantPubkey !== user.assistantPubkey;
  if (activate.done === true && asked) return 'done';
  return 'unbuilt';
}

/**
 * One press of "Sign my Treasure Map":
 *  1. the server builds the Map (POST /api/create-unsigned-kind10040, an empty body: the session's pubkey). Its 30382
 *     rows name the key that signs the owner's scores, and every other entry is kept as found;
 *  2. it refuses, signing nothing, unless that key is the owner's own Tapestry Assistant;
 *  3. the signer is checked against the session, the owner signs, and the signed event's author is checked too;
 *  4. it is published to this instance's relay and the publish relays. Ok when one of them took it.
 * @param {{ viewer: string, ownAssistantPubkey: ?string, fetch: Function, getActiveSignerOrThrow: Function,
 *   signEvent: Function, assertSignerMatches: Function, publishEverywhere: Function }} deps
 * @returns {Promise<{ ok: true, signed: Object } | { ok: false, reason: string }>}
 */
export async function pressMove(deps) {
  try {
    const res = await deps.fetch('/api/create-unsigned-kind10040', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    if (!res.ok || !body || body.success !== true || !body.data || !body.data.unsignedEvent) {
      return { ok: false, reason: (body && (body.message || body.error)) || `this instance answered ${res.status}` };
    }
    if (!has(deps.ownAssistantPubkey) || body.data.relayPubkey !== deps.ownAssistantPubkey) {
      return { ok: false, reason: 'it would not name your own Tapestry Assistant for your scores yet.' };
    }
    await deps.getActiveSignerOrThrow(deps.viewer);
    const signed = await deps.signEvent(body.data.unsignedEvent);
    deps.assertSignerMatches(signed && signed.pubkey, deps.viewer);
    if (!signed || signed.pubkey !== deps.viewer) return { ok: false, reason: 'it was not signed by you.' };
    const sent = await deps.publishEverywhere(signed);
    const reached = (sent && sent.local && sent.local.success === true)
      || (sent && sent.external && Array.isArray(sent.external.successes) && sent.external.successes.length > 0);
    if (!reached) return { ok: false, reason: 'no relay accepted it.' };
    return { ok: true, signed };
  } catch (err) {
    return { ok: false, reason: err && err.message ? err.message : String(err) };
  }
}
