/**
 * The consent page and its signature (ADR mcp-server/0003 Decisions 3 and 4).
 *
 * Approval is an HTTP request signed the NIP-98 way: the page posts the authorization request's fields as a JSON body
 * and sends, in `Authorization: Nostr <base64>`, a kind 27235 event whose tags bind it to this server's authorize URL
 * (`u`), to POST (`method`) and to the SHA-256 of that exact body (`payload`). The body carries the request id, a
 * fresh single-use challenge, the client id, the redirect URI, the scope and the resource, so one signature approves
 * one request for one client and one redirect, on this server only. The event's content says in words what is
 * granted, so the signer's own prompt shows it, and the server checks it against the text it rendered.
 *
 * Such an event carries no `challenge` tag, and one that does is refused, so it is never the same shape as a sign-in
 * event for the instance, in either direction. The time window is NIP-98's: 60 seconds either side.
 *
 * The approval POST also needs the page's own origin in `Origin`, a paired-browser cookie matching the pending request
 * (pairing.js, ADR mcp-server/0006 — which closes server-side approval relays), and a per-request CSRF token sent
 * twice, in the body and in a SameSite=Strict HttpOnly cookie (`__Host-` with `Path=/` and `Secure` on https).
 *
 * Loads nostr-tools/pure from clients/cli so clients/mcp adds no duplicate crypto dependencies.
 */

import { createRequire } from 'node:module';
import { randomHex, sha256Hex, timingSafeEqualStr } from './crypto.js';

const cliRequire = createRequire(new URL('../../../cli/package.json', import.meta.url));
const { verifyEvent } = cliRequire('nostr-tools/pure');

export const CONSENT_EVENT_KIND = 27235; // NIP-98 HTTP Auth
export const CONSENT_EVENT_MAX_SKEW_SEC = 60;
export const CSRF_COOKIE_PREFIX = 'tapestry_mcp_consent_';
export const APPROVE_BUTTON_DELAY_MS = 1500;
const MAX_AUTH_HEADER_BYTES = 8 * 1024;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Explicit allowed-pubkey gate for consent signatures (ADR mcp-server/0003 Decision 3).
 */
export function isConsentPubkeyAllowed(pubkey, allowedPubkeys) {
  if (typeof pubkey !== 'string' || !/^[0-9a-f]{64}$/i.test(pubkey)) return false;
  if (!allowedPubkeys || allowedPubkeys.size === 0) return false;
  return allowedPubkeys.has(pubkey.toLowerCase());
}

/** How the redirect is shown: the whole URI, and its host in the ASCII (punycode) form the URL parser gives. */
export function describeRedirect(redirectUri) {
  const u = new URL(redirectUri);
  const web = u.protocol === 'https:' || u.protocol === 'http:';
  return {
    uri: u.href,
    where: web ? u.host : `${u.protocol} (an app on this device, not a web address)`,
    loopback: web && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname),
  };
}

export const MAX_CONSENT_CLIENT_NAME_CHARS = 60;
const CONTROL_AND_BIDI_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\u200b-\u200f\u061c\ufeff]/g;

/** Strip control and bidi characters from a client name before rendering it on the consent page. */
export function sanitizeClientNameForDisplay(raw) {
  const cleaned = String(raw ?? '').replace(CONTROL_AND_BIDI_RE, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'MCP Client';
}

/**
 * Sanitize a client name for inclusion in the signed NIP-98 grant text (N5): drop controls, bidi overrides and
 * double quotes so an unverified name cannot break out of quotes or spoof another clause, and cap at 60 characters.
 */
export function sanitizeClientNameForConsent(raw) {
  const cleaned = sanitizeClientNameForDisplay(raw).replace(/"/g, '').replace(/\s+/g, ' ').trim();
  const truncated = cleaned.slice(0, MAX_CONSENT_CLIENT_NAME_CHARS).trim();
  return truncated || 'MCP Client';
}

/** The words the signer is asked to sign; also shown on the page. Redirect URI comes first (N5). */
export function describeGrant({ clientName, cimdHost, redirectUri, instanceOrigin, issuer, toolCount, challenge }) {
  const safeName = sanitizeClientNameForConsent(clientName);
  const who = cimdHost
    ? `"${safeName}" (name not verified; client document at ${cimdHost})`
    : `"${safeName}" (name not verified)`;
  const tools = `${toolCount} tool${toolCount === 1 ? '' : 's'}`;
  return `Send access to ${describeRedirect(redirectUri).uri}. `
    + `Allow ${who} to read the Tapestry graph at ${instanceOrigin}, read only, through ${tools}`
    + ` of the MCP server at ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

export function renderConsentPage({ entry, issuer, instanceOrigin, nonce }) {
  const redirect = describeRedirect(entry.redirectUri);
  const loopbackNotice = redirect.loopback
    ? '<p class="warn">This client sends you back to an address on this computer. Approve only if you started the client here yourself.</p>'
    : '';
  const data = {
    url: `${issuer}/oauth/authorize`,
    content: entry.content,
    body: {
      request_id: entry.requestId,
      decision: 'approve',
      csrf: entry.csrf,
      challenge: entry.challenge,
      client_id: entry.clientId,
      redirect_uri: entry.redirectUri,
      scope: entry.scope,
      resource: entry.resource,
    },
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Approve access to your Tapestry graph</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 38rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    dt { font-weight: 600; font-size: 0.85rem; color: #52525b; margin-top: 0.6rem; }
    dd { margin: 0.15rem 0 0; word-break: break-all; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
    .unverified { color: #b45309; font-weight: 600; }
    .warn { background: #fef3c7; border: 1px solid #f59e0b; padding: 0.75rem; border-radius: 6px; font-size: 0.9rem; }
    .err { color: #b91c1c; font-weight: 600; min-height: 1.25rem; margin-top: 0.75rem; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; }
    button { padding: 0.6rem 1.1rem; border-radius: 6px; border: 1px solid #27272a; cursor: pointer; font-size: 0.95rem; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    button.primary { background: #18181b; color: #fff; }
    button.secondary { background: #fff; color: #18181b; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Approve read-only access to your Tapestry graph</h1>
    <p class="warn" id="self-initiated-warning">Approve only if you started this sign-in yourself just now in your own MCP client (opened at ${escapeHtml(new Date(entry.createdAt || Date.now()).toISOString())}). If a link or another website brought you here, press Deny.</p>
    <dl>
      <dt>Client</dt>
      <dd><strong>${escapeHtml(sanitizeClientNameForDisplay(entry.clientName))}</strong> <span class="unverified">(name given by the client, not verified)</span></dd>
      <dd><code>${escapeHtml(entry.clientId)}</code></dd>
      <dt>Graph</dt><dd><code>${escapeHtml(instanceOrigin)}</code></dd>
      <dt>Access</dt><dd>Read only, through <strong>${escapeHtml(entry.toolCount)}</strong> tool${entry.toolCount === 1 ? '' : 's'}. No writes.</dd>
      <dt>Sends you back to</dt><dd><code>${escapeHtml(redirect.uri)}</code></dd>
      <dd>Host: <code>${escapeHtml(redirect.where)}</code></dd>
      <dt>MCP server</dt><dd><code>${escapeHtml(issuer)}</code></dd>
    </dl>
    ${loopbackNotice}
    <p>Your Nostr extension will ask you to sign these words:</p>
    <p><code id="grant-text">${escapeHtml(entry.content)}</code></p>
    <div class="actions">
      <button type="button" id="approve-btn" class="primary" disabled>Sign and approve</button>
      <button type="button" id="deny-btn" class="secondary">Deny</button>
    </div>
    <div id="status" class="err" role="alert"></div>
  </div>
  <script type="application/json" id="consent-data">${jsonForScript(data)}</script>
  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const data = JSON.parse(document.getElementById('consent-data').textContent);
      const statusEl = document.getElementById('status');
      const approveBtn = document.getElementById('approve-btn');
      const delayMs = ${APPROVE_BUTTON_DELAY_MS};
      let armTimer = null;

      function disarmApprove() {
        if (armTimer) { clearTimeout(armTimer); armTimer = null; }
        approveBtn.disabled = true;
      }

      function armApproveIfActive() {
        if (document.visibilityState !== 'visible' || (typeof document.hasFocus === 'function' && !document.hasFocus())) {
          disarmApprove();
          return;
        }
        if (!approveBtn.disabled || armTimer) return;
        armTimer = setTimeout(() => {
          armTimer = null;
          if (document.visibilityState === 'visible' && (typeof document.hasFocus !== 'function' || document.hasFocus())) {
            approveBtn.disabled = false;
          }
        }, delayMs);
      }

      document.addEventListener('visibilitychange', armApproveIfActive);
      window.addEventListener('focus', armApproveIfActive);
      window.addEventListener('blur', disarmApprove);
      armApproveIfActive();

      async function sha256Hex(text) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }

      async function post(body, authorization) {
        statusEl.textContent = '';
        const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
        if (authorization) headers['Authorization'] = authorization;
        const res = await fetch(data.url, { method: 'POST', headers, body, credentials: 'same-origin' });
        const out = await res.json().catch(() => ({}));
        if (res.ok && out.redirect_to) { window.location.assign(out.redirect_to); return; }
        statusEl.textContent = out.error_description || out.error || ('Authorization failed (' + res.status + ')');
      }

      approveBtn.addEventListener('click', async () => {
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          statusEl.textContent = 'No Nostr browser extension found (NIP-07).';
          return;
        }
        try {
          const body = JSON.stringify(data.body);
          const event = await window.nostr.signEvent({
            kind: ${CONSENT_EVENT_KIND},
            created_at: Math.floor(Date.now() / 1000),
            tags: [['u', data.url], ['method', 'POST'], ['payload', await sha256Hex(body)]],
            content: data.content,
          });
          const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(event))));
          await post(body, 'Nostr ' + b64);
        } catch (err) {
          statusEl.textContent = (err && err.message) ? err.message : 'Signing cancelled or failed.';
        }
      });

      document.getElementById('deny-btn').addEventListener('click', async () => {
        await post(JSON.stringify({ request_id: data.body.request_id, decision: 'deny', csrf: data.body.csrf }));
      });
    })();
  </script>
</body>
</html>
`;
}

export function renderErrorPage(title, message) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>
<style>body { font-family: system-ui, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1.25rem; }</style></head>
<body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p></body>
</html>
`;
}

function parseCookies(header) {
  const out = new Map();
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return out;
}

export function csrfCookieName(requestId, secure = false) {
  return `${secure ? '__Host-' : ''}${CSRF_COOKIE_PREFIX}${String(requestId).slice(0, 16)}`;
}

export function formatCsrfCookie(requestId, csrf, { maxAgeSec, secure }) {
  const pathAttr = secure ? '/' : '/oauth/authorize';
  return `${csrfCookieName(requestId, secure)}=${csrf}; Path=${pathAttr}; Max-Age=${Math.max(1, maxAgeSec)}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

/** Decode `Authorization: Nostr <base64 event>` (NIP-98). Returns the event object or null. */
export function decodeNostrAuthorization(header) {
  if (typeof header !== 'string' || header.length > MAX_AUTH_HEADER_BYTES) return null;
  const m = header.match(/^Nostr\s+([A-Za-z0-9+/=_-]+)$/);
  if (!m) return null;
  try {
    const event = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
    return event && typeof event === 'object' && !Array.isArray(event) ? event : null;
  } catch {
    return null;
  }
}

const refuse = (description, status = 400, error = 'invalid_request') => ({ ok: false, status, error, description });

export function createConsentManager({ store, allowedPubkeys, issuer, challengeTtlMs = 5 * 60 * 1000 }) {
  const authorizeUrl = `${issuer}/oauth/authorize`;
  const secureCookie = issuer.startsWith('https://');

  /** Create and store one pending authorization request. Throws StoreFullError at the store's cap. */
  async function createPendingRequest(params) {
    const now = Date.now();
    const requestId = randomHex(24);
    const challenge = randomHex(32);
    const csrf = randomHex(24);
    const entry = {
      ...params,
      requestId,
      challenge,
      csrf,
      createdAt: now,
      expiresAt: now + challengeTtlMs,
    };
    entry.content = describeGrant({ ...params, issuer, challenge });
    await store.savePending(requestId, entry);
    return entry;
  }

  /**
   * Same-origin and paired-browser checks for any POST to the consent endpoint, then take the pending request
   * (single use: whatever follows, a request can be decided once).
   */
  async function takeForDecision(request, body, browser) {
    const origin = request.headers.get('origin');
    if (!origin || origin !== issuer) {
      return refuse('The approval must come from this server\'s own consent page.', 403, 'access_denied');
    }
    // Defense in depth: router.js also requires `auth.paired`, and this check plus `entry.pairingId !== browser.id`
    // below ensures consent verification never relies solely on the router's pre-check.
    if (!browser || !browser.id) {
      return refuse('This browser is not paired with this server.', 403, 'access_denied');
    }
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    const entry = requestId ? await store.getPending(requestId) : null;
    if (!entry) return refuse('Authorization request is unknown, expired or already used.');
    if (entry.pairingId !== browser.id) {
      return refuse('This approval request belongs to another paired browser.', 403, 'access_denied');
    }
    const cookie = parseCookies(request.headers.get('cookie')).get(csrfCookieName(requestId, secureCookie));
    if (typeof body.csrf !== 'string' || !timingSafeEqualStr(body.csrf, entry.csrf)
      || typeof cookie !== 'string' || !timingSafeEqualStr(cookie, entry.csrf)) {
      return refuse('The approval must come from this server\'s own consent page.', 403, 'access_denied');
    }
    const taken = await store.takePending(requestId);
    if (!taken) return refuse('Authorization request is unknown, expired or already used.');
    return { ok: true, entry: taken };
  }

  /**
   * Verify a NIP-98 signed approval of `entry` (already taken). `rawBody` is the exact posted text.
   */
  function verifyApproval(entry, rawBody, body, authorizationHeader) {
    const event = decodeNostrAuthorization(authorizationHeader);
    if (!event) return refuse('A NIP-98 signed approval (Authorization: Nostr …) is required.');
    if (event.kind !== CONSENT_EVENT_KIND) return refuse(`The approval event must be kind ${CONSENT_EVENT_KIND}.`);

    const tags = Array.isArray(event.tags) ? event.tags.filter((t) => Array.isArray(t)) : [];
    const only = (name) => {
      const found = tags.filter((t) => t[0] === name);
      return found.length === 1 && typeof found[0][1] === 'string' ? found[0][1] : null;
    };
    if (tags.some((t) => t[0] === 'challenge')) return refuse('The approval event must not carry a challenge tag.');
    if (only('u') !== authorizeUrl) return refuse('The approval event is for another URL.');
    if (only('method') !== 'POST') return refuse('The approval event is for another HTTP method.');
    const payload = only('payload');
    if (!payload || !timingSafeEqualStr(payload.toLowerCase(), sha256Hex(rawBody))) {
      return refuse('The approval event does not match the posted request.');
    }
    if (event.content !== entry.content) return refuse('The approval event does not carry the words shown on the page.');

    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(event.created_at) || Math.abs(nowSec - event.created_at) > CONSENT_EVENT_MAX_SKEW_SEC) {
      return refuse('The approval event is outside the allowed time window.');
    }
    if (typeof event.id !== 'string' || !/^[0-9a-f]{64}$/.test(event.id)
      || typeof event.pubkey !== 'string' || !/^[0-9a-f]{64}$/.test(event.pubkey)) {
      return refuse('The approval event id or pubkey is malformed.');
    }
    let sigOk = false;
    try {
      // JSON round-trip prevents untrusted getters or forged verified symbols on the event object.
      sigOk = verifyEvent(JSON.parse(JSON.stringify(event))) === true;
    } catch {
      sigOk = false;
    }
    if (!sigOk) return refuse('The approval event signature is invalid.');

    // The body must be this request's own fields.
    const same = (a, b) => typeof a === 'string' && typeof b === 'string' && timingSafeEqualStr(a, b);
    if (!same(body.challenge, entry.challenge) || body.client_id !== entry.clientId
      || body.redirect_uri !== entry.redirectUri || body.scope !== entry.scope || body.resource !== entry.resource) {
      return refuse('The posted request does not match this authorization request.');
    }
    if (!isConsentPubkeyAllowed(event.pubkey, allowedPubkeys)) {
      return refuse('This Nostr key is not allowed to authorize access to this server.', 403, 'access_denied');
    }
    return { ok: true, pubkey: event.pubkey };
  }

  return { createPendingRequest, takeForDecision, verifyApproval };
}
