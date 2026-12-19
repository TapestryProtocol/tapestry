/**
 * Browser consent page rendering and kind 22242 NIP-07 signature verification
 * (ADR mcp-server/0003 Decision 3 & 4; Tapestry ADR security-auth-exposure/0003).
 *
 * Loads nostr-tools/pure from clients/cli so clients/mcp adds no duplicate crypto dependencies.
 */

import { createRequire } from 'node:module';
import { randomHex, sha256Hex, timingSafeEqualStr } from './crypto.js';

const cliRequire = createRequire(new URL('../../../cli/package.json', import.meta.url));
const { verifyEvent } = cliRequire('nostr-tools/pure');

export const CONSENT_EVENT_KIND = 22242;
export const CONSENT_EVENT_CONTENT = 'Tapestry authentication';
export const CONSENT_EVENT_MAX_AGE_SEC = 600;
const SPENT_EVENT_RETENTION_MS = 24 * 60 * 60 * 1000;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isLoopbackHost(host) {
  const h = String(host || '').toLowerCase();
  return h.startsWith('localhost') || h.startsWith('127.0.0.1') || h.startsWith('[::1]');
}

/**
 * Explicit allowed-pubkey gate for consent signatures (ADR mcp-server/0003 Decision 3).
 */
export function isConsentPubkeyAllowed(pubkey, allowedPubkeys) {
  if (typeof pubkey !== 'string' || !/^[0-9a-f]{64}$/i.test(pubkey)) return false;
  if (!allowedPubkeys || allowedPubkeys.size === 0) return false;
  return allowedPubkeys.has(pubkey.toLowerCase());
}

/**
 * Render the HTML consent page displaying client name, redirect URI host, scopes, target resource,
 * and NIP-07 signing script over the server's one-time challenge.
 */
export function renderConsentPage({
  requestId,
  challenge,
  clientName,
  clientId,
  redirectUri,
  scope,
  resource,
  instanceOrigin,
}) {
  const redirectUrl = new URL(redirectUri);
  const redirectHost = redirectUrl.host || redirectUrl.protocol;
  const loopbackNotice = isLoopbackHost(redirectHost)
    ? '<p class="warn">Note: This client redirects to a local loopback address. Verify you started this client on your own machine before approving.</p>'
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize MCP Access — Tapestry</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    dl { margin: 1rem 0; }
    dt { font-weight: 600; font-size: 0.85rem; color: #52525b; margin-top: 0.5rem; }
    dd { margin: 0.15rem 0 0; font-family: ui-monospace, SFMono-Regular, monospace; word-break: break-all; }
    .warn { background: #fef3c7; border: 1px solid #f59e0b; padding: 0.75rem; border-radius: 6px; font-size: 0.9rem; }
    .err { color: #b91c1c; font-weight: 600; min-height: 1.25rem; margin-top: 0.75rem; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; }
    button { padding: 0.6rem 1.1rem; border-radius: 6px; border: 1px solid #27272a; cursor: pointer; font-size: 0.95rem; }
    button.primary { background: #18181b; color: #fff; }
    button.secondary { background: #fff; color: #18181b; }
  </style>
</head>
<body>
  <div class="card" data-request-id="${escapeHtml(requestId)}" data-challenge="${escapeHtml(challenge)}">
    <h1>Authorize MCP Client</h1>
    <p><strong>${escapeHtml(clientName)}</strong> is requesting MCP access to your Tapestry server.</p>
    ${loopbackNotice}
    <dl>
      <dt>Client</dt><dd>${escapeHtml(clientName)} (${escapeHtml(clientId)})</dd>
      <dt>Redirect host</dt><dd>${escapeHtml(redirectHost)}</dd>
      <dt>Resource</dt><dd>${escapeHtml(resource)}</dd>
      <dt>Tapestry instance</dt><dd>${escapeHtml(instanceOrigin)}</dd>
      <dt>Scopes</dt><dd>${escapeHtml(scope)}</dd>
    </dl>
    <p>Approve by signing a one-time Nostr challenge (kind 22242) with your NIP-07 browser extension.</p>
    <form id="consent-form" method="post" action="/oauth/authorize">
      <input type="hidden" name="request_id" value="${escapeHtml(requestId)}" />
      <input type="hidden" name="challenge" value="${escapeHtml(challenge)}" />
      <div class="actions">
        <button type="button" id="approve-btn" class="primary">Sign with Nostr &amp; Approve</button>
        <button type="button" id="deny-btn" class="secondary">Deny</button>
      </div>
    </form>
    <div id="status" class="err" role="alert"></div>
  </div>
  <script>
    (function () {
      const form = document.getElementById('consent-form');
      const statusEl = document.getElementById('status');
      const requestId = form.querySelector('input[name="request_id"]').value;
      const challenge = form.querySelector('input[name="challenge"]').value;

      async function submitDecision(payload) {
        statusEl.textContent = '';
        const res = await fetch('/oauth/authorize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.redirect_to) {
          window.location.assign(data.redirect_to);
          return;
        }
        statusEl.textContent = data.error_description || data.error || ('Authorization failed (' + res.status + ')');
      }

      document.getElementById('approve-btn').addEventListener('click', async () => {
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          statusEl.textContent = 'No NIP-07 Nostr browser extension found (window.nostr.signEvent unavailable).';
          return;
        }
        try {
          const event = await window.nostr.signEvent({
            kind: ${CONSENT_EVENT_KIND},
            created_at: Math.floor(Date.now() / 1000),
            tags: [['challenge', challenge]],
            content: ${JSON.stringify(CONSENT_EVENT_CONTENT)},
          });
          await submitDecision({ request_id: requestId, decision: 'approve', event });
        } catch (err) {
          statusEl.textContent = (err && err.message) ? err.message : 'Signing cancelled or failed.';
        }
      });

      document.getElementById('deny-btn').addEventListener('click', async () => {
        await submitDecision({ request_id: requestId, decision: 'deny' });
      });
    })();
  </script>
</body>
</html>
`;
}

export function createConsentManager({ store, allowedPubkeys, challengeTtlMs = 5 * 60 * 1000 }) {
  const pending = new Map(); // requestId -> pending authorization request

  function prunePending(now = Date.now()) {
    for (const [id, entry] of pending.entries()) {
      if (entry.expiresAt <= now) pending.delete(id);
    }
  }

  function createPendingRequest(params) {
    const now = Date.now();
    prunePending(now);
    const requestId = randomHex(24);
    const challenge = randomHex(32);
    const entry = {
      requestId,
      challenge,
      ...params,
      createdAt: now,
      expiresAt: now + challengeTtlMs,
    };
    pending.set(requestId, entry);
    return entry;
  }

  function getPendingRequest(requestId) {
    if (typeof requestId !== 'string' || !requestId) return null;
    const entry = pending.get(requestId);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      pending.delete(requestId);
      return null;
    }
    return entry;
  }

  function consumePendingRequest(requestId) {
    const entry = getPendingRequest(requestId);
    if (entry) pending.delete(requestId);
    return entry;
  }

  /**
   * Verify a NIP-07 signed kind 22242 consent event against the one-time pending challenge,
   * allowed pubkeys and spent-event replay store.
   */
  async function verifyConsentApproval(requestId, rawEvent) {
    const entry = getPendingRequest(requestId);
    if (!entry) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Authorization request is unknown, expired or already used.' };
    }

    if (!rawEvent || typeof rawEvent !== 'object' || Array.isArray(rawEvent)) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Signed Nostr consent event is required.' };
    }

    let event;
    try {
      // JSON round-trip prevents untrusted getters or forged verified symbols on the event object.
      event = JSON.parse(JSON.stringify(rawEvent));
    } catch {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Consent event is not serializable JSON.' };
    }

    if (event.kind !== CONSENT_EVENT_KIND) {
      return { ok: false, status: 400, error: 'invalid_request', description: `Consent event must be kind ${CONSENT_EVENT_KIND}.` };
    }
    if (event.content !== CONSENT_EVENT_CONTENT) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Consent event content does not match expected Tapestry sign-in text.' };
    }
    const challengeTag = Array.isArray(event.tags) && event.tags.find((t) => Array.isArray(t) && t[0] === 'challenge');
    if (!challengeTag || typeof challengeTag[1] !== 'string' || !timingSafeEqualStr(challengeTag[1], entry.challenge)) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Consent event challenge does not match this authorization request.' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(Number(event.created_at)) || Math.abs(nowSec - Number(event.created_at)) > CONSENT_EVENT_MAX_AGE_SEC) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Consent event timestamp is outside the allowed freshness window.' };
    }
    if (typeof event.id !== 'string' || !/^[0-9a-f]{64}$/i.test(event.id) || typeof event.pubkey !== 'string') {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Consent event id or pubkey is malformed.' };
    }

    let sigOk = false;
    try {
      sigOk = verifyEvent(event) === true;
    } catch {
      sigOk = false;
    }
    if (!sigOk) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'Consent event signature is invalid.' };
    }

    const eventIdHash = sha256Hex(event.id.toLowerCase());
    if (await store.hasSpentConsentEvent(eventIdHash)) {
      pending.delete(requestId);
      return { ok: false, status: 403, error: 'access_denied', description: 'This signed consent event has already been used.' };
    }

    if (!isConsentPubkeyAllowed(event.pubkey, allowedPubkeys)) {
      pending.delete(requestId);
      return { ok: false, status: 403, error: 'access_denied', description: 'This Nostr key is not allowed to authorize access to this server.' };
    }

    // Consume pending request and persist spent event hash before issuing an authorization code.
    pending.delete(requestId);
    await store.recordSpentConsentEvent(eventIdHash, Date.now() + SPENT_EVENT_RETENTION_MS);

    return { ok: true, entry, pubkey: event.pubkey.toLowerCase() };
  }

  return {
    createPendingRequest,
    getPendingRequest,
    consumePendingRequest,
    verifyConsentApproval,
  };
}
