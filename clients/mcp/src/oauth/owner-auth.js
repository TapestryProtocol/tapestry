/**
 * Isolated owner-action verification seam for the HTTP owner management page (Proposed ADR mcp-server/0010).
 *
 * Named stopgap: verifies a NIP-98 (`kind: 27235`) confirmation from an allowed owner account in the browser
 * extension, using the same approval check that sign-in uses today. Keeping this check in its own small module
 * allows replacing it alone with an origin-bound proof once decided, without touching the owner page routes,
 * view contract, or revocation logic.
 */

import { createRequire } from 'node:module';
import { sha256Hex, timingSafeEqualStr } from './crypto.js';
import {
  CONSENT_EVENT_KIND,
  CONSENT_EVENT_MAX_SKEW_SEC,
  decodeNostrAuthorization,
  isConsentPubkeyAllowed,
} from './consent.js';

const cliRequire = createRequire(new URL('../../../cli/package.json', import.meta.url));
const { verifyEvent } = cliRequire('nostr-tools/pure');

export const OWNER_AUTH_METHODS = Object.freeze(['verifyOwnerAction']);

/** Throw unless `auth` implements every method of the owner-action verifier seam. */
export function assertOwnerAuth(auth) {
  const missing = OWNER_AUTH_METHODS.filter((m) => !auth || typeof auth[m] !== 'function');
  if (missing.length) throw new Error(`Owner auth verifier is missing: ${missing.join(', ')}`);
  return auth;
}

const refuse = (description, status = 400, error = 'invalid_request') => ({ ok: false, status, error, description });

/**
 * NIP-98 stopgap implementation of the owner-action verifier seam.
 * Verifies URL, method, SHA-256 body hash, exact plain-language words, 60-second time window, signature,
 * challenge binding, optional item binding, and allowed owner account list.
 */
export function createNostrOwnerAuth({ allowedPubkeys }) {
  return {
    verifyOwnerAction({
      authorizationHeader,
      expectedUrl,
      rawBody,
      body,
      expectedContent,
      expectedChallenge,
      expectedTargetId = null,
    }) {
      const event = decodeNostrAuthorization(authorizationHeader);
      if (!event) return refuse('A confirmation from your browser extension is required.');
      if (event.kind !== CONSENT_EVENT_KIND) return refuse('The confirmation event format is not supported.');

      const tags = Array.isArray(event.tags) ? event.tags.filter((t) => Array.isArray(t)) : [];
      const only = (name) => {
        const found = tags.filter((t) => t[0] === name);
        return found.length === 1 && typeof found[0][1] === 'string' ? found[0][1] : null;
      };
      if (tags.some((t) => t[0] === 'challenge')) return refuse('The confirmation must not include a challenge tag.');
      if (only('u') !== expectedUrl) return refuse('The confirmation is for another web address.');
      if (only('method') !== 'POST') return refuse('The confirmation is for another request method.');

      const payload = only('payload');
      if (!payload || !timingSafeEqualStr(payload.toLowerCase(), sha256Hex(rawBody))) {
        return refuse('The confirmation does not match the submitted request.');
      }
      if (event.content !== expectedContent) {
        return refuse('The confirmation does not carry the words shown on the page.');
      }

      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isInteger(event.created_at) || Math.abs(nowSec - event.created_at) > CONSENT_EVENT_MAX_SKEW_SEC) {
        return refuse('The confirmation is outside the allowed time window.');
      }
      if (typeof event.id !== 'string' || !/^[0-9a-f]{64}$/.test(event.id)
        || typeof event.pubkey !== 'string' || !/^[0-9a-f]{64}$/.test(event.pubkey)) {
        return refuse('The confirmation details from your browser extension are malformed.');
      }

      let sigOk = false;
      try {
        sigOk = verifyEvent(JSON.parse(JSON.stringify(event))) === true;
      } catch {
        sigOk = false;
      }
      if (!sigOk) return refuse('The confirmation from your browser extension could not be verified.');

      const same = (a, b) => typeof a === 'string' && typeof b === 'string' && timingSafeEqualStr(a, b);
      if (!body || !same(body.challenge, expectedChallenge)) {
        return refuse('The submitted request does not match this confirmation challenge.');
      }
      if (expectedTargetId !== null && !same(body.target_id, expectedTargetId)) {
        return refuse('The confirmation does not match the selected item.');
      }
      if (!isConsentPubkeyAllowed(event.pubkey, allowedPubkeys)) {
        return refuse('This account is not the owner of this brain.', 403, 'access_denied');
      }
      return { ok: true, pubkey: event.pubkey.toLowerCase() };
    },
  };
}
