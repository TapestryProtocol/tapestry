/**
 * Isolated owner-action verification seam for the HTTP owner management page (Proposed ADR mcp-server/0010).
 *
 * Holds BOTH halves of the owner check so a replacement proof can swap in alone without changing `owner-page.js`:
 *   - `browserConfirmScript()`  returns the browser-side JS defining `async function confirmOwnerAction(url, bodyObj, content)`
 *   - `verifyOwnerAction(...)`  verifies the submitted confirmation (may be sync or async; awaited by `owner-page.js`)
 *
 * Named stopgap: verifies a NIP-98 (`kind: 27235`) confirmation from an allowed owner account in the browser
 * extension, using the same approval check that sign-in uses today. Replaced alone once an origin-bound proof is decided.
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

export const OWNER_AUTH_METHODS = Object.freeze(['verifyOwnerAction', 'browserConfirmScript']);

/** Throw unless `auth` implements every method of the owner-action verifier seam. */
export function assertOwnerAuth(auth) {
  const missing = OWNER_AUTH_METHODS.filter((m) => !auth || typeof auth[m] !== 'function');
  if (missing.length) throw new Error(`Owner auth verifier is missing: ${missing.join(', ')}`);
  return auth;
}

const refuse = (description, status = 400, error = 'invalid_request') => ({ ok: false, status, error, description });

/** Browser-side NIP-98 confirmation helper injected into the owner page by this verifier. */
function nostrBrowserConfirmScript() {
  return `
      async function sha256Hex(text) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }

      async function confirmOwnerAction(url, bodyObj, content) {
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          throw new Error('No browser approval extension found. Install or unlock your browser extension, then try again.');
        }
        const body = JSON.stringify(bodyObj);
        const event = await window.nostr.signEvent({
          kind: ${CONSENT_EVENT_KIND},
          created_at: Math.floor(Date.now() / 1000),
          tags: [['u', url], ['method', 'POST'], ['payload', await sha256Hex(body)]],
          content,
        });
        const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(event))));
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': 'Nostr ' + b64,
          },
          body,
          credentials: 'same-origin',
        });
        const out = await res.json().catch(() => ({}));
        return { res, out };
      }
`;
}

/**
 * NIP-98 stopgap implementation of the owner-action verifier seam.
 * Verifies URL, method, SHA-256 body hash, exact plain-language words, 60-second time window, signature,
 * challenge binding, optional item binding, and allowed owner account list.
 */
export function createNostrOwnerAuth({ allowedPubkeys }) {
  return {
    browserConfirmScript: nostrBrowserConfirmScript,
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
      if (!event) return refuse('A confirmation from your browser extension is required. Reload this page and try again.');
      if (event.kind !== CONSENT_EVENT_KIND) {
        return refuse('The confirmation format from your browser extension is not supported. Update or switch your browser extension, reload this page, and try again.');
      }

      const tags = Array.isArray(event.tags) ? event.tags.filter((t) => Array.isArray(t)) : [];
      const only = (name) => {
        const found = tags.filter((t) => t[0] === name);
        return found.length === 1 && typeof found[0][1] === 'string' ? found[0][1] : null;
      };
      if (tags.some((t) => t[0] === 'challenge')) return refuse('The confirmation must not include a challenge tag. Reload this page and try again.');
      if (only('u') !== expectedUrl) return refuse('The confirmation is for another web address. Reload this page and try again.');
      if (only('method') !== 'POST') return refuse('The confirmation is for another request method. Reload this page and try again.');

      const payload = only('payload');
      if (!payload || !timingSafeEqualStr(payload.toLowerCase(), sha256Hex(rawBody))) {
        return refuse('The confirmation does not match the submitted request. Reload this page and try again.');
      }
      if (event.content !== expectedContent) {
        return refuse('The confirmation does not carry the words shown on the page. Reload this page and try again.');
      }

      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isInteger(event.created_at) || Math.abs(nowSec - event.created_at) > CONSENT_EVENT_MAX_SKEW_SEC) {
        return refuse('The confirmation is outside the allowed time window. Reload this page and confirm within one minute.');
      }
      if (typeof event.id !== 'string' || !/^[0-9a-f]{64}$/.test(event.id)
        || typeof event.pubkey !== 'string' || !/^[0-9a-f]{64}$/.test(event.pubkey)) {
        return refuse('The confirmation details from your browser extension are malformed. Reload this page and try again.');
      }

      let sigOk = false;
      try {
        sigOk = verifyEvent(JSON.parse(JSON.stringify(event))) === true;
      } catch {
        sigOk = false;
      }
      if (!sigOk) return refuse('The confirmation from your browser extension could not be verified. Reload this page and try again.');

      const same = (a, b) => typeof a === 'string' && typeof b === 'string' && timingSafeEqualStr(a, b);
      if (!body || !same(body.challenge, expectedChallenge)) {
        return refuse('The submitted request does not match this confirmation challenge. Reload this page and try again.');
      }
      if (expectedTargetId !== null && !same(body.target_id, expectedTargetId)) {
        return refuse('The confirmation does not match the selected item. Reload this page and try again.');
      }
      if (!isConsentPubkeyAllowed(event.pubkey, allowedPubkeys)) {
        return refuse('This account is not the owner of this brain. Switch to the owner account in your browser extension, reload this page, and try again.', 403, 'access_denied');
      }
      return { ok: true, pubkey: event.pubkey.toLowerCase() };
    },
  };
}
