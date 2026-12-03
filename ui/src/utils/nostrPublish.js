/**
 * Relay fetch/publish utilities for browser-side nostr operations.
 *
 * - fetchFromRelays: reads events via the server-side /api/relay/external endpoint
 * - publishToLocalStrfry: publishes a signed event to the local strfry relay
 * - publishToRelays: publishes a signed event to external relays via SimplePool (browser-side)
 * - publishEverywhere: publishes to both local strfry and external relays in parallel
 * - onEventPublished: subscribe to every signed event that one of the above got onto a relay
 */

import { SimplePool } from 'nostr-tools/pool';

// Who wants to know when an event reached a relay (ADR setup-status-and-alert/0003): the Setup Alert's
// provider re-checks after the viewer publishes their follow list or Treasure Map, wherever in the app
// that happens, without each page having to know about setup.
const publishListeners = new Set();

/**
 * Hear about every signed event that reached a relay through this module: the local relay answered
 * success, or at least one external relay accepted it. Each publish call announces at most once;
 * publishEverywhere announces straight after its local write when that succeeds, so a listener that
 * reads the local relay next finds the event (ADR setup-status-and-alert/0003 Amendment 1).
 * @param {(signedEvent: object) => void} listener
 * @returns {() => void} unsubscribe
 */
export function onEventPublished(listener) {
  publishListeners.add(listener);
  return () => { publishListeners.delete(listener); };
}

function announcePublished(signedEvent) {
  for (const listener of [...publishListeners]) {
    try {
      listener(signedEvent);
    } catch (err) {
      // A listener's bug must never fail the publish that already happened.
      console.warn('[publish] onEventPublished listener threw:', err);
    }
  }
}

export const PUBLISH_RELAYS = [
  'wss://purplepag.es',
  'wss://wot.grapevine.network',
  'wss://relay.primal.net',
  'wss://nos.lol',
  'wss://relay.damus.io',
];

/**
 * Fetch events from external relays via the server proxy.
 * @param {object} filter - Nostr filter object
 * @param {string[]} relays - Array of relay URLs
 * @returns {Promise<object[]>} Array of nostr events
 */
export async function fetchFromRelays(filter, relays = PUBLISH_RELAYS) {
  const params = new URLSearchParams({
    filter: JSON.stringify(filter),
    relays: relays.join(','),
  });
  try {
    const resp = await fetch(`/api/relay/external?${params}`);
    const data = await resp.json();
    return data.success ? (data.events || []) : [];
  } catch {
    return [];
  }
}

/**
 * Publish a signed event to the local strfry relay via the server API.
 * @param {object} signedEvent - A fully signed nostr event
 * @param {{announce?: boolean}} [options] - announce: false leaves the onEventPublished announcement to
 *   the caller (publishEverywhere); every other caller keeps the default
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function publishToLocalStrfry(signedEvent, { announce = true } = {}) {
  try {
    const resp = await fetch('/api/strfry/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: signedEvent, signAs: 'client' }),
    });
    const data = await resp.json();
    // The server answers success only after strfry has stored the event, so a listener that reads the
    // local relay next will find it. publishEverywhere passes announce: false and announces once itself.
    if (announce && data?.success === true) announcePublished(signedEvent);
    return data;
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Whether this instance lets this publish go to outside relays (ADR publish-switch/0001 § 4, superseding the
 * fail-open, once-per-page read of event-tagging ADR 0002).
 *
 * The owner can change the policy at any time from Settings → Relays, so it is read afresh on every publish: a page
 * opened before a change follows it without a reload.
 *
 * FAIL-CLOSED: only a 200 whose body says `allowExternalPublish: true` lets an event out. An error, a non-200, a body
 * that can't be parsed or a missing field keeps the event on this instance: the switch is a promise to the owner.
 *
 * @param {{ why?: boolean }} [options] - why: true answers `{ allowed, gate }` instead of a boolean, where `gate` is
 *   'open', 'local-only' (the server said false) or 'unreadable' (anything else). publishToRelays reports it.
 * @returns {Promise<boolean|{allowed: boolean, gate: 'open'|'local-only'|'unreadable'}>}
 */
export async function isExternalPublishAllowed({ why = false } = {}) {
  let gate = 'unreadable';
  try {
    const resp = await fetch('/api/publish-policy', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (data?.allowExternalPublish === true) gate = 'open';
      else if (data?.allowExternalPublish === false) gate = 'local-only';
    }
  } catch {
    gate = 'unreadable';
  }
  const allowed = gate === 'open';
  return why ? { allowed, gate } : allowed;
}

/**
 * What one relay actually did with the event.
 *
 * nostr-tools reports failure in two different shapes, and one of them looks like
 * success: a relay that answers `OK: false` REJECTS, but a relay we could not connect
 * to RESOLVES with a `"connection failure: …"` string, because `pool.publish` catches
 * the connect error itself. So the fulfilled VALUE has to be read — classifying on
 * settled status alone would call an unreachable relay a success.
 *
 * @param {{status: string, value?: unknown, reason?: unknown}} settled - one entry from
 *   Promise.allSettled over the promises SimplePool.publish() returns
 * @returns {{status: 'accepted'|'refused'|'unreachable'|'timeout', reason: string}}
 */
function classifyRelayOutcome(settled) {
  // No result at all: we cannot claim the relay took it. Fail toward honesty.
  if (!settled) return { status: 'unreachable', reason: 'no publish result' };

  if (settled.status === 'rejected') {
    const reason = String(settled.reason?.message ?? settled.reason ?? '');
    return reason === 'publish timed out'
      ? { status: 'timeout', reason }
      : { status: 'refused', reason };
  }

  const value = typeof settled.value === 'string' ? settled.value : '';
  return value.startsWith('connection failure:')
    ? { status: 'unreachable', reason: value }
    : { status: 'accepted', reason: value };
}

/**
 * Publish a signed event to external relays via nostr-tools SimplePool (browser-side).
 *
 * `details` carries the per-relay verdict (ADR honest-publish-reporting/0001) so a caller
 * — or whoever is watching a deploy — can tell "the relay said no" from "we never reached
 * it". It is derived from the same settled results as `successes`/`failures`, never a
 * second source of truth.
 *
 * @param {object} signedEvent - A fully signed nostr event
 * @param {string[]} relays - Array of relay URLs
 * @param {{announce?: boolean}} [options] - announce: false leaves the onEventPublished announcement to
 *   the caller (publishEverywhere); every other caller keeps the default
 * @returns {Promise<{successes: string[], failures: string[], details?: Object<string, {status: string, reason: string}>, skippedByGate?: boolean, gate?: 'local-only'|'unreadable'}>}
 */
export async function publishToRelays(signedEvent, relays = PUBLISH_RELAYS, { announce = true } = {}) {
  // The LOCAL-ONLY guard (ADR event-tagging/0002, ADR publish-switch/0001 § 4): when it holds, do not open any socket
  // to an outside relay. Returns a normal result shape (so callers treat local-only as success), marked skippedByGate
  // so "kept local" is distinguishable from "failed", and `gate` says whether the server said so or couldn't be read.
  const policy = await isExternalPublishAllowed({ why: true });
  if (!policy.allowed) {
    console.info(`[publish] external publishing skipped (${policy.gate})`);
    return { successes: [], failures: [], skippedByGate: true, gate: policy.gate };
  }

  const pool = new SimplePool();
  const successes = [];
  const failures = [];
  const details = {};

  try {
    // One publish per relay, all in flight together. SimplePool.publish() returns an
    // ARRAY of promises rather than a promise, so the settled entries are what carry the
    // relay's answer — awaiting the array itself resolves immediately and proves nothing.
    // Publishing per relay (rather than one pool.publish(relays, …)) also sidesteps the
    // library's post-normalizeURL duplicate rejection; see ADR 0001.
    const outcomes = await Promise.all(
      relays.map(async (relay) => {
        try {
          const [settled] = await Promise.allSettled(pool.publish([relay], signedEvent));
          return classifyRelayOutcome(settled);
        } catch (err) {
          // pool.publish throws SYNCHRONOUSLY on a malformed relay URL (normalizeURL →
          // new URL). Relay lists come from the user's own kind-10002, so one bad entry
          // is reachable and must not take the publish to every other relay down with it.
          return { status: 'unreachable', reason: String(err?.message ?? err) };
        }
      })
    );
    // Deterministic: successes/failures follow the caller's relay order.
    relays.forEach((relay, i) => {
      const outcome = outcomes[i];
      details[relay] = outcome;
      (outcome.status === 'accepted' ? successes : failures).push(relay);
    });
  } finally {
    try { pool.close(relays); } catch {}
  }

  // publishEverywhere passes announce: false and announces once itself.
  if (announce && successes.length > 0) announcePublished(signedEvent);
  return { successes, failures, details };
}

/**
 * Publish a signed event to local strfry and a set of external relays.
 * @param {object} signedEvent - A fully signed nostr event
 * @param {string[]} [relays=PUBLISH_RELAYS] - External relay targets. Defaults
 *   to PUBLISH_RELAYS so every existing caller is unchanged; the concept-export
 *   path passes a restricted DList relay set (ADR 0004 Rev 1).
 * @returns {Promise<{local: object, external: {successes: string[], failures: string[]}}>}
 */
export async function publishEverywhere(signedEvent, relays = PUBLISH_RELAYS) {
  // Both routes run in parallel, but the event is announced once (ADR setup-status-and-alert/0003
  // Amendment 1): straight after the local write when it succeeds, without waiting for the relays, so
  // whoever re-reads the local relay sees the new event; otherwise once a relay accepted it.
  const localWrite = publishToLocalStrfry(signedEvent, { announce: false });
  const externalSend = publishToRelays(signedEvent, relays, { announce: false });
  const local = await localWrite;
  const localOk = local?.success === true;
  if (localOk) announcePublished(signedEvent);
  const external = await externalSend;
  if (!localOk && external.successes.length > 0) announcePublished(signedEvent);
  return { local, external };
}
