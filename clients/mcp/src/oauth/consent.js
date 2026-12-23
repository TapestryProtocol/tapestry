/**
 * The consent page and its signature (ADR mcp-server/0003 Decisions 3 and 4; ADRs 0007, 0008).
 *
 * Approval is an HTTP request signed the NIP-98 way: the page posts the authorization request's fields as a JSON body
 * and sends, in `Authorization: Nostr <base64>`, a kind 27235 event whose tags bind it to this server's authorize URL
 * (`u`), to POST (`method`) and to the SHA-256 of that exact body (`payload`). The body carries the request id, a
 * fresh single-use challenge, the client id, the redirect URI, the scope, the resource and (when writing is offered)
 * the explicit `approved_writes` choice (`off`, `phase-1`, or `phase-2`). The event's content says in plain words what
 * is allowed, so the extension's own prompt shows it, and the server checks it against the exact text for that choice.
 *
 * Human-facing page text avoids protocol jargon ("nostr", "key", "sign", "grant", "scope", "concept") wherever a
 * plain word exists (ADR mcp-server/0007).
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
const ANSI_CSI_RE = /\u001b\[[0-?]*[ -/]*[@-~]/g;
const CONTROL_AND_BIDI_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\u200b-\u200f\u061c\ufeff]/g;

/** Strip ANSI sequences, control, and bidi characters from a caller-chosen name before printing or displaying it. */
export function sanitizeClientNameForDisplay(raw) {
  const cleaned = String(raw ?? '')
    .replace(ANSI_CSI_RE, ' ')
    .replace(CONTROL_AND_BIDI_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'MCP Client';
}

/**
 * Sanitize a client name for inclusion in the signed NIP-98 text: drop controls, bidi overrides and
 * double quotes so an unverified name cannot break out of quotes or spoof another clause, and cap at 60 characters.
 */
export function sanitizeClientNameForConsent(raw) {
  const cleaned = sanitizeClientNameForDisplay(raw).replace(/"/g, '').replace(/\s+/g, ' ').trim();
  const truncated = cleaned.slice(0, MAX_CONSENT_CLIENT_NAME_CHARS).trim();
  return truncated || 'MCP Client';
}

/** The plain words the person is asked to confirm; also shown on the page. Redirect URI comes first. */
export function describeGrant({
  clientName,
  cimdHost,
  redirectUri,
  instanceOrigin,
  issuer,
  toolCount,
  writeToolCount = 0,
  phase2WriteToolCount = 0,
  challenge,
  writes = 'off',
}) {
  const safeName = sanitizeClientNameForConsent(clientName);
  const who = cimdHost
    ? `"${safeName}" (name not verified; client document at ${cimdHost})`
    : `"${safeName}" (name not verified)`;
  if (writes === 'phase-2') {
    const total = Number(toolCount || 0) + Number(writeToolCount || 0) + Number(phase2WriteToolCount || 0);
    const tools = `${total} tool${total === 1 ? '' : 's'}`;
    return `Send access to ${describeRedirect(redirectUri).uri}. `
      + `Allow ${who} to read your Tapestry notes, add new items, links, and categories, `
      + `and change existing notes, categories, and their fields at ${instanceOrigin}, through ${tools}`
      + ` of the assistant bridge at ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
  }
  if (writes === 'phase-1') {
    const total = Number(toolCount || 0) + Number(writeToolCount || 0);
    const tools = `${total} tool${total === 1 ? '' : 's'}`;
    return `Send access to ${describeRedirect(redirectUri).uri}. `
      + `Allow ${who} to read your Tapestry notes and add new items, links, and categories `
      + `(without changing or removing anything already there) at ${instanceOrigin}, through ${tools}`
      + ` of the assistant bridge at ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
  }
  const tools = `${toolCount} tool${toolCount === 1 ? '' : 's'}`;
  return `Send access to ${describeRedirect(redirectUri).uri}. `
    + `Allow ${who} to read your Tapestry notes at ${instanceOrigin}, read only, through ${tools}`
    + ` of the assistant bridge at ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

export function renderConsentPage({ entry, issuer, instanceOrigin, nonce }) {
  const redirect = describeRedirect(entry.redirectUri);
  const loopbackNotice = redirect.loopback
    ? '<p class="warn">This assistant sends you back to an address on this computer. Approve only if you started the assistant here yourself.</p>'
    : '';
  const offersPhase1 = entry.offeredWrites === 'phase-1' || entry.offeredWrites === 'phase-2';
  const offersPhase2 = entry.offeredWrites === 'phase-2';
  const readCount = Number(entry.toolCount || 0);
  const writeCount = Number(entry.writeToolCount || 0);
  const phase2WriteCount = Number(entry.phase2WriteToolCount || 0);
  const contentByMode = entry.contentByMode || { off: entry.content };

  const baseBody = {
    request_id: entry.requestId,
    decision: 'approve',
    csrf: entry.csrf,
    challenge: entry.challenge,
    client_id: entry.clientId,
    redirect_uri: entry.redirectUri,
    scope: entry.scope,
    resource: entry.resource,
  };
  const data = {
    url: `${issuer}/oauth/authorize`,
    content: contentByMode.off,
    ...(offersPhase1 ? { contentByMode } : {}),
    body: baseBody,
  };

  const heading = offersPhase1
    ? 'Approve access to your Tapestry notes'
    : 'Approve read-only access to your Tapestry notes';

  const accessHtml = offersPhase1
    ? `Read your notes through <strong>${escapeHtml(readCount)}</strong> tool${readCount === 1 ? '' : 's'}.`
    : `Read only, through <strong>${escapeHtml(readCount)}</strong> tool${readCount === 1 ? '' : 's'}. Cannot add, change, or remove anything.`;

  const writeOptInHtml = offersPhase1
    ? `<div class="optin">
      <label class="optin-label" for="allow-writes">
        <input type="checkbox" id="allow-writes" name="allow_writes" />
        <span><strong>Also allow adding new notes, links, and categories</strong> (${escapeHtml(writeCount)} extra tool${writeCount === 1 ? '' : 's'}). Leave unchecked for reading only. Nothing already in your notes can be changed or removed.</span>
      </label>
    </div>`
    : '';

  const phase2OptInHtml = offersPhase2
    ? `<div class="optin optin-change">
      <label class="optin-label" for="allow-phase-2">
        <input type="checkbox" id="allow-phase-2" name="allow_phase_2" />
        <span><strong>Also allow changing existing notes and their fields</strong> (${escapeHtml(phase2WriteCount)} extra tool${phase2WriteCount === 1 ? '' : 's'}). This may change your existing notes and categories. Leave unchecked to keep existing notes untouched.</span>
      </label>
    </div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Approve access to your Tapestry notes</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 38rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    dt { font-weight: 600; font-size: 0.85rem; color: #52525b; margin-top: 0.6rem; }
    dd { margin: 0.15rem 0 0; word-break: break-all; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
    .unverified { color: #b45309; font-weight: 600; }
    .warn { background: #fef3c7; border: 1px solid #f59e0b; padding: 0.75rem; border-radius: 6px; font-size: 0.9rem; }
    .optin { background: #f4f4f5; border: 1px solid #a1a1aa; padding: 0.85rem; border-radius: 6px; margin-top: 1rem; font-size: 0.92rem; }
    .optin-change { background: #fff7ed; border-color: #fb923c; }
    .optin-label { display: flex; gap: 0.6rem; align-items: flex-start; cursor: pointer; }
    .optin-label input { margin-top: 0.25rem; }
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
    <h1>${heading}</h1>
    <p class="warn" id="self-initiated-warning">Approve only if you started this connection yourself just now in your own assistant. If a link or another website brought you here, press Deny.</p>
    <dl>
      <dt>Assistant</dt>
      <dd><strong>${escapeHtml(sanitizeClientNameForDisplay(entry.clientName))}</strong> <span class="unverified">(name given by the client, not verified)</span></dd>
      <dd><code>${escapeHtml(entry.clientId)}</code></dd>
      <dt>Notes at</dt><dd><code>${escapeHtml(instanceOrigin)}</code></dd>
      <dt>Access</dt><dd>${accessHtml}</dd>
      <dt>Sends you back to</dt><dd><code>${escapeHtml(redirect.uri)}</code></dd>
      <dd>Host: <code>${escapeHtml(redirect.where)}</code></dd>
      <dt>Bridge</dt><dd><code>${escapeHtml(issuer)}</code></dd>
    </dl>
    ${writeOptInHtml}
    ${phase2OptInHtml}
    ${loopbackNotice}
    <p>Your browser extension will ask you to confirm these words:</p>
    <p><code id="grant-text">${escapeHtml(contentByMode.off)}</code></p>
    <div class="actions">
      <button type="button" id="approve-btn" class="primary" disabled>Approve</button>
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
      const allowWritesEl = document.getElementById('allow-writes');
      const allowPhase2El = document.getElementById('allow-phase-2');
      const grantTextEl = document.getElementById('grant-text');
      const delayMs = ${APPROVE_BUTTON_DELAY_MS};
      let armTimer = null;

      function currentMode() {
        if (allowPhase2El && allowPhase2El.checked) return 'phase-2';
        if (allowWritesEl && allowWritesEl.checked) return 'phase-1';
        return 'off';
      }

      function currentContent() {
        const mode = currentMode();
        if (data.contentByMode && data.contentByMode[mode]) return data.contentByMode[mode];
        return data.content;
      }

      function currentBody() {
        const mode = currentMode();
        if (data.contentByMode) return { ...data.body, approved_writes: mode };
        return data.body;
      }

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

      if (allowWritesEl) {
        allowWritesEl.addEventListener('change', () => {
          if (!allowWritesEl.checked && allowPhase2El) allowPhase2El.checked = false;
          grantTextEl.textContent = currentContent();
        });
      }
      if (allowPhase2El) {
        allowPhase2El.addEventListener('change', () => {
          if (allowPhase2El.checked && allowWritesEl) allowWritesEl.checked = true;
          grantTextEl.textContent = currentContent();
        });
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
        statusEl.textContent = out.error_description || out.error || ('Approval failed (' + res.status + ')');
      }

      approveBtn.addEventListener('click', async () => {
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          statusEl.textContent = 'No browser approval extension found.';
          return;
        }
        try {
          const body = JSON.stringify(currentBody());
          const event = await window.nostr.signEvent({
            kind: ${CONSENT_EVENT_KIND},
            created_at: Math.floor(Date.now() / 1000),
            tags: [['u', data.url], ['method', 'POST'], ['payload', await sha256Hex(body)]],
            content: currentContent(),
          });
          const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(event))));
          await post(body, 'Nostr ' + b64);
        } catch (err) {
          statusEl.textContent = (err && err.message) ? err.message : 'Approval was cancelled or failed.';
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

function linkifySafeInternalRoutes(escapedText) {
  return escapedText.replace(/(\/oauth\/(?:pair\/start|owner))(?![A-Za-z0-9/_-])/g, '<a href="$1">$1</a>');
}

export function renderErrorPage(title, message) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>
<style>body { font-family: system-ui, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1.25rem; }</style></head>
<body><h1>${escapeHtml(title)}</h1><p>${linkifySafeInternalRoutes(escapeHtml(message))}</p></body>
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
    const offeredWrites = params.offeredWrites === 'phase-2'
      ? 'phase-2'
      : (params.offeredWrites === 'phase-1' ? 'phase-1' : 'off');
    const writeToolCount = Number(params.writeToolCount || 0);
    const phase2WriteToolCount = Number(params.phase2WriteToolCount || 0);
    const contentOff = describeGrant({ ...params, writeToolCount: 0, phase2WriteToolCount: 0, issuer, challenge, writes: 'off' });
    const contentByMode = { off: contentOff };
    if (offeredWrites === 'phase-1' || offeredWrites === 'phase-2') {
      contentByMode['phase-1'] = describeGrant({
        ...params, writeToolCount, phase2WriteToolCount: 0, issuer, challenge, writes: 'phase-1',
      });
    }
    if (offeredWrites === 'phase-2') {
      contentByMode['phase-2'] = describeGrant({
        ...params, writeToolCount, phase2WriteToolCount, issuer, challenge, writes: 'phase-2',
      });
    }
    const entry = {
      ...params,
      offeredWrites,
      writeToolCount,
      phase2WriteToolCount,
      requestId,
      challenge,
      csrf,
      createdAt: now,
      expiresAt: now + challengeTtlMs,
      content: contentOff,
      contentByMode,
    };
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
    if (!event) return refuse('An approval from your browser extension is required.');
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

    const rawApprovedWrites = body.approved_writes === undefined ? 'off' : body.approved_writes;
    if (rawApprovedWrites !== 'off' && rawApprovedWrites !== 'phase-1' && rawApprovedWrites !== 'phase-2') {
      return refuse('approved_writes must be "off", "phase-1", or "phase-2".');
    }
    if (rawApprovedWrites === 'phase-1' && entry.offeredWrites !== 'phase-1' && entry.offeredWrites !== 'phase-2') {
      return refuse('Writing was not offered on this approval page.');
    }
    if (rawApprovedWrites === 'phase-2' && entry.offeredWrites !== 'phase-2') {
      return refuse('Phase 2 writing was not offered on this approval page.');
    }
    const expectedContent = (entry.contentByMode && entry.contentByMode[rawApprovedWrites]) || entry.content;
    if (event.content !== expectedContent) {
      return refuse('The approval event does not carry the words shown on the page.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(event.created_at) || Math.abs(nowSec - event.created_at) > CONSENT_EVENT_MAX_SKEW_SEC) {
      return refuse('The approval event is outside the allowed time window.');
    }
    if (typeof event.id !== 'string' || !/^[0-9a-f]{64}$/.test(event.id)
      || typeof event.pubkey !== 'string' || !/^[0-9a-f]{64}$/.test(event.pubkey)) {
      return refuse('The approval details from your browser extension are malformed.');
    }
    let sigOk = false;
    try {
      // JSON round-trip prevents untrusted getters or forged verified symbols on the event object.
      sigOk = verifyEvent(JSON.parse(JSON.stringify(event))) === true;
    } catch {
      sigOk = false;
    }
    if (!sigOk) return refuse('The approval confirmation from your browser extension could not be verified.');

    // The body must be this request's own fields.
    const same = (a, b) => typeof a === 'string' && typeof b === 'string' && timingSafeEqualStr(a, b);
    if (!same(body.challenge, entry.challenge) || body.client_id !== entry.clientId
      || body.redirect_uri !== entry.redirectUri || body.scope !== entry.scope || body.resource !== entry.resource) {
      return refuse('The posted request does not match this authorization request.');
    }
    if (!isConsentPubkeyAllowed(event.pubkey, allowedPubkeys)) {
      return refuse('This account is not the owner of this brain.', 403, 'access_denied');
    }
    return { ok: true, pubkey: event.pubkey, approvedWrites: rawApprovedWrites };
  }

  return { createPendingRequest, takeForDecision, verifyApproval };
}
