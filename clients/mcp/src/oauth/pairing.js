/**
 * One-time browser pairing for HTTP OAuth consent (ADR mcp-server/0006).
 *
 * Splits issuance from verification cleanly:
 * - `PairingLinkIssuer` (`PAIRING_ISSUER_METHODS`, `assertPairingIssuer`) issues one-time links, lists paired
 *   browsers, and revokes them. Today the CLI (`tapestry-mcp pair`) uses `createFilePairingIssuer`, writing only
 *   SHA-256 hashes to the locked sibling inbox so a running server sees new links without a restart. Later, a hosted
 *   brain's admin page can call `createStorePairingIssuer` (or any custom `PairingLinkIssuer`) without changing a
 *   single line of the approval check.
 * - `createPairingService` renders the pairing challenge page on `GET /oauth/pair` (never pairing and never spending
 *   the link), verifies the owner's NIP-07 NIP-98 signature on `POST /oauth/pair` before consuming the one-time link
 *   and setting the paired-browser cookie, verifies that cookie on every `GET`/`POST /oauth/authorize`, and renders
 *   the unpaired HTML page.
 *
 * Cookie traps settled (ADR mcp-server/0006):
 * 1. `SameSite=Lax` on the pairing cookie: browsers send it on the cross-site top-level GET redirect from a remote
 *    MCP client into `/oauth/authorize`, while blocking it on cross-site POST/fetch/iframes. The per-request CSRF
 *    cookies (for both `/oauth/pair` and `/oauth/authorize`) stay `SameSite=Strict`.
 * 2. Scheme-aware `__Host-` + `Secure`: on `https://` issuers (required for every public URL and non-loopback bind),
 *    the cookies carry `__Host-` with `Path=/; HttpOnly; Secure` (no `Domain`), and the server reads ONLY those
 *    `__Host-` names. On plain `http://` loopback, the cookies omit `__Host-` and `Secure` so Safari/WebKit, Firefox
 *    and Chrome behave identically on local loopback.
 */

import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { randomHex, randomToken, sha256Hex, timingSafeEqualStr } from './crypto.js';
import {
  readStoreSnapshot,
  requestBrowserRevocation,
  writePairingTokenToInbox,
} from './store.js';
import {
  CONSENT_EVENT_KIND,
  CONSENT_EVENT_MAX_SKEW_SEC,
  decodeNostrAuthorization,
  escapeHtml,
  isConsentPubkeyAllowed,
} from './consent.js';
import {
  DEFAULT_MAX_SPENT_PAGE_TOKENS,
  assertPageTokenService,
  createPageTokenService,
} from './page-token.js';

const cliRequire = createRequire(new URL('../../../cli/package.json', import.meta.url));
const { verifyEvent } = cliRequire('nostr-tools/pure');

export const DEFAULT_PAIR_LINK_TTL_SEC = 300;
export const MAX_PAIR_LINK_TTL_SEC = 3600;
export const DEFAULT_PAIR_BROWSER_TTL_SEC = 30 * 24 * 60 * 60;
export const PAIR_COOKIE_BASE = 'tapestry_mcp_pair';
export const PAIR_CSRF_COOKIE_PREFIX = 'tapestry_mcp_pair_csrf_';
export const PAIR_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PAIR_CODE_LENGTH = 8;
export const MAX_PAIR_CODE_ATTEMPTS = 5;
export const PAIR_CODE_ATTEMPT_WINDOW_MS = 60 * 1000;
export const DEFAULT_MAX_WEB_PAIR_SPENT_STARTS = DEFAULT_MAX_SPENT_PAGE_TOKENS;
const MAX_PAIR_CODE_ATTEMPT_BUCKETS = 1024;
export const PAIRING_ISSUER_METHODS = Object.freeze([
  'issuePairingLink',
  'listPairedBrowsers',
  'revokePairedBrowser',
]);

/** Generate an 8-character pairing code (separate from the URL) formatted as `XXXX-XXXX` (40 bits of entropy). */
export function generatePairingCode() {
  const bytes = crypto.randomBytes(PAIR_CODE_LENGTH);
  let raw = '';
  for (let i = 0; i < PAIR_CODE_LENGTH; i += 1) {
    raw += PAIR_CODE_ALPHABET[bytes[i] & 31];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** Normalize a user-typed pairing code by stripping whitespace and hyphens and uppercasing. */
export function normalizePairingCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

/**
 * Derive a link-bound key from the raw pairing URL token and hash the normalized pairing code under it so
 * `codeHash` on disk cannot be brute-forced offline without also knowing the 256-bit link token.
 */
function derivePairingCodeKey(token) {
  return sha256Hex(`pair-code:${token}`);
}

function hashPairingCode(codeKey, normalizedCode) {
  return sha256Hex(`${codeKey}:${normalizedCode}`);
}

function isExpired(ts, now = Date.now()) {
  return typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;
}

function assertValidLinkTtlSec(ttlSec) {
  if (typeof ttlSec !== 'number' || !Number.isFinite(ttlSec) || ttlSec <= 0) {
    throw new Error(`Pairing link TTL must be a positive number of seconds; got '${ttlSec}'.`);
  }
  if (ttlSec > MAX_PAIR_LINK_TTL_SEC) {
    throw new Error(`Pairing link TTL must be at most ${MAX_PAIR_LINK_TTL_SEC} seconds; got '${ttlSec}'.`);
  }
}

function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/** Throw unless `issuer` implements every method of `PairingLinkIssuer`. */
export function assertPairingIssuer(issuer) {
  const missing = PAIRING_ISSUER_METHODS.filter((m) => !issuer || typeof issuer[m] !== 'function');
  if (missing.length) throw new Error(`Pairing link issuer is missing: ${missing.join(', ')}`);
  return issuer;
}

export function pairCookieName(secure) {
  return secure ? `__Host-${PAIR_COOKIE_BASE}` : PAIR_COOKIE_BASE;
}

export function formatPairCookie(secret, { secure, maxAgeSec }) {
  const age = Math.max(1, Math.round(maxAgeSec));
  return `${pairCookieName(secure)}=${secret}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export function pairCsrfCookieName(requestId, secure = false) {
  return `${secure ? '__Host-' : ''}${PAIR_CSRF_COOKIE_PREFIX}${String(requestId).slice(0, 16)}`;
}

export function formatPairCsrfCookie(requestId, csrf, { maxAgeSec, secure, path = '/oauth/pair' }) {
  const pathAttr = secure ? '/' : path;
  return `${pairCsrfCookieName(requestId, secure)}=${csrf}; Path=${pathAttr}; Max-Age=${Math.max(1, Math.round(maxAgeSec))}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

export function parseCookieHeader(header) {
  const out = new Map();
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return out;
}

function browserStateOf(b, pendingRevocations, now) {
  if (b.revoked) return 'revoked';
  if (pendingRevocations && pendingRevocations.has(b.id)) return 'revoking';
  if (isExpired(b.expiresAt, now)) return 'expired';
  return 'active';
}

function iso(ms) {
  return typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).toISOString() : '-';
}

function formatBrowserRows(browsers, pendingRevocations, now) {
  return [...browsers]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((b) => ({
      id: b.id,
      state: browserStateOf(b, pendingRevocations, now),
      label: b.label || null,
      pubkey: b.pubkey || null,
      user_agent: b.userAgent || null,
      created_at: iso(b.createdAt),
      last_used_at: iso(b.lastUsedAt),
      expires_at: iso(b.expiresAt),
    }));
}

function sanitizeLabel(label) {
  if (typeof label !== 'string') return null;
  const cleaned = label.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\u200b-\u200f\u061c\ufeff"]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 60);
  return cleaned || null;
}

function sanitizeUserAgent(ua) {
  if (typeof ua !== 'string') return null;
  const cleaned = ua.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  return cleaned || null;
}

function buildPairUrl(origin, token) {
  const u = new URL('/oauth/pair', origin);
  u.searchParams.set('token', token);
  return u.toString();
}

/** Words confirmed by the owner's extension to complete browser pairing. */
export function describePairing({ issuer, instanceOrigin, label, challenge }) {
  const safeLabel = sanitizeLabel(label);
  const labelPart = safeLabel ? ` ("${safeLabel}")` : '';
  const graphPart = instanceOrigin ? ` for notes at ${instanceOrigin}` : '';
  return `Pair this browser${labelPart} to approve assistant connections on the Tapestry bridge at ${issuer}${graphPart}. `
    + `Confirm this only on ${issuer}. Pairing request ${String(challenge).slice(0, 8)}.`;
}

/** Plain-language words confirmed by the owner's extension to create a one-time pairing link from `/oauth/pair/start`. */
export function describeWebPairStart({ issuer, instanceOrigin, challenge }) {
  const graphPart = instanceOrigin ? ` for notes at ${instanceOrigin}` : '';
  return `Create a one-time browser pairing link on the Tapestry bridge at ${issuer}${graphPart}. `
    + `Confirm this only on ${issuer}. Pairing start ${String(challenge).slice(0, 8)}.`;
}

/**
 * CLI / local-host implementation of `PairingLinkIssuer`.
 * Never writes the main store file owned by a running server; writes only SHA-256 hashes to the locked sibling files.
 */
export function createFilePairingIssuer({ storePath, publicOrigin, defaultTtlSec = DEFAULT_PAIR_LINK_TTL_SEC }) {
  return {
    async issuePairingLink({ label = null, ttlSec = defaultTtlSec, publicOrigin: overrideOrigin } = {}) {
      const origin = overrideOrigin || publicOrigin;
      if (!origin) throw new Error('Cannot issue a pairing link without a server origin.');
      assertValidLinkTtlSec(ttlSec);
      const now = Date.now();
      const id = `pair_${randomHex(12)}`;
      const token = randomToken(32);
      const tokenHash = sha256Hex(token);
      const code = generatePairingCode();
      const codeHash = hashPairingCode(derivePairingCodeKey(token), normalizePairingCode(code));
      const cleanLabel = sanitizeLabel(label);
      const expiresAt = now + Math.round(ttlSec * 1000);
      writePairingTokenToInbox(storePath, { id, tokenHash, codeHash, label: cleanLabel, createdAt: now, expiresAt });
      return {
        id,
        url: buildPairUrl(origin, token),
        code,
        label: cleanLabel,
        createdAt: now,
        expiresAt,
      };
    },
    async listPairedBrowsers() {
      const snap = readStoreSnapshot(storePath);
      return formatBrowserRows(snap.pairedBrowsers, new Set(snap.browserRevocationRequested), Date.now());
    },
    async revokePairedBrowser(browserId) {
      return requestBrowserRevocation(storePath, browserId);
    },
  };
}

/**
 * In-process implementation of `PairingLinkIssuer` backed directly by any `OAuthStore`.
 * Ready for a hosted brain's admin page: swapping to this changes zero lines of the approval check.
 */
export function createStorePairingIssuer({ store, publicOrigin, defaultTtlSec = DEFAULT_PAIR_LINK_TTL_SEC }) {
  return {
    async issuePairingLink({ label = null, ttlSec = defaultTtlSec, publicOrigin: overrideOrigin } = {}) {
      const origin = overrideOrigin || publicOrigin || (await store.getIssuer());
      if (!origin) throw new Error('Cannot issue a pairing link without a server origin.');
      assertValidLinkTtlSec(ttlSec);
      const now = Date.now();
      const id = `pair_${randomHex(12)}`;
      const token = randomToken(32);
      const tokenHash = sha256Hex(token);
      const code = generatePairingCode();
      const codeHash = hashPairingCode(derivePairingCodeKey(token), normalizePairingCode(code));
      const cleanLabel = sanitizeLabel(label);
      const expiresAt = now + Math.round(ttlSec * 1000);
      await store.savePairingToken(tokenHash, { id, codeHash, label: cleanLabel, createdAt: now, expiresAt });
      return {
        id,
        url: buildPairUrl(origin, token),
        code,
        label: cleanLabel,
        createdAt: now,
        expiresAt,
      };
    },
    async listPairedBrowsers() {
      const browsers = await store.listPairedBrowsers();
      return formatBrowserRows(browsers, null, Date.now());
    },
    async revokePairedBrowser(browserId) {
      const ok = await store.revokePairedBrowser(browserId);
      return ok ? { ok: true } : { ok: false, reason: 'unknown' };
    },
  };
}

/** True when the request looks like a speculative browser prefetch/preview. */
export function isPrefetchRequest(request) {
  const secPurpose = (request.headers.get('sec-purpose') || '').toLowerCase();
  if (secPurpose.includes('prefetch') || secPurpose.includes('prerender')) return true;
  const purpose = (request.headers.get('purpose') || '').toLowerCase();
  if (purpose.includes('prefetch') || purpose.includes('preview')) return true;
  const xPurpose = (request.headers.get('x-purpose') || '').toLowerCase();
  if (xPurpose.includes('prefetch') || xPurpose.includes('preview')) return true;
  const xMoz = (request.headers.get('x-moz') || '').toLowerCase();
  if (xMoz.includes('prefetch') || xMoz.includes('preview')) return true;
  return false;
}

/**
 * Render the `GET /oauth/pair` confirmation page.
 * Never embeds the raw link secret; clicking "Pair this browser" signs the one-time challenge with NIP-07 and POSTs
 * to `/oauth/pair`.
 */
export function renderPairChallengePage({ entry, issuer, instanceOrigin, nonce, webPairing = false, ownerPage = false }) {
  const labelRow = entry.label ? `<dt>Label</dt><dd><strong>${escapeHtml(entry.label)}</strong></dd>` : '';
  const graphRow = instanceOrigin ? `<dt>Notes at</dt><dd><code>${escapeHtml(instanceOrigin)}</code></dd>` : '';
  const codeLabel = webPairing
    ? 'Pairing code (shown beside the one-time link)'
    : 'Pairing code (printed beside the link by <code>tapestry-mcp pair</code>)';
  const missingCodeMsg = webPairing
    ? 'Enter the pairing code shown beside the link.'
    : 'Enter the pairing code printed beside the link by tapestry-mcp pair.';
  const data = {
    url: `${issuer}/oauth/pair`,
    content: entry.content,
    missingCodeMsg,
    ...(ownerPage ? { ownerPageUrl: '/oauth/owner' } : {}),
    body: {
      request_id: entry.requestId,
      csrf: entry.csrf,
      challenge: entry.challenge,
      token_id: entry.tokenId,
    },
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pair this browser</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 38rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    dt { font-weight: 600; font-size: 0.85rem; color: #52525b; margin-top: 0.6rem; }
    dd { margin: 0.15rem 0 0; word-break: break-all; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
    .field { margin-top: 1rem; }
    .field label { display: block; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.35rem; }
    .field input { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 1.05rem; letter-spacing: 0.08em; padding: 0.5rem 0.65rem; border: 1px solid #a1a1aa; border-radius: 6px; width: 12rem; text-transform: uppercase; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; }
    button { padding: 0.6rem 1.1rem; border-radius: 6px; border: 1px solid #27272a; cursor: pointer; font-size: 0.95rem; background: #18181b; color: #fff; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .err { color: #b91c1c; font-weight: 600; min-height: 1.25rem; margin-top: 0.75rem; }
    .ok { color: #166534; font-weight: 600; margin-top: 0.75rem; }
  </style>
</head>
<body>
  <div class="card" id="pair-card">
    <h1 id="pair-heading">Pair this browser</h1>
    <p>Only pair a browser you control. Pairing lets this browser open approval prompts for this bridge until you revoke it or it expires.</p>
    <dl>
      <dt>Bridge</dt><dd><code>${escapeHtml(issuer)}</code></dd>
      ${graphRow}
      ${labelRow}
    </dl>
    <div class="field">
      <label for="pair-code">${codeLabel}</label>
      <input type="text" id="pair-code" name="pairing_code" autocomplete="one-time-code" spellcheck="false" placeholder="XXXX-XXXX" />
    </div>
    <p>Your browser extension will ask you to confirm these words:</p>
    <p><code id="pair-text">${escapeHtml(entry.content)}</code></p>
    <div class="actions">
      <button type="button" id="pair-btn">Pair this browser</button>
    </div>
    <div id="status" class="err" role="alert"></div>
  </div>
  <script type="application/json" id="pair-data">${jsonForScript(data)}</script>
  <script nonce="${escapeHtml(nonce)}">
    (function () {
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', '/oauth/pair');
      }
      const data = JSON.parse(document.getElementById('pair-data').textContent);
      const codeInput = document.getElementById('pair-code');
      const btn = document.getElementById('pair-btn');
      const statusEl = document.getElementById('status');
      const headingEl = document.getElementById('pair-heading');

      async function sha256Hex(text) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }

      function renderStatus(el, text) {
        while (el.firstChild) el.removeChild(el.firstChild);
        ${webPairing || ownerPage
          ? `const parts = String(text || '').split(/(${[webPairing ? '\\/oauth\\/pair\\/start' : null, ownerPage ? '\\/oauth\\/owner' : null].filter(Boolean).join('|')})(?![A-Za-z0-9\\/_-])/);
        for (let i = 0; i < parts.length; i += 1) {
          const part = parts[i];
          if (!part) continue;
          if (${[webPairing ? "part === '/oauth/pair/start'" : null, ownerPage ? "part === '/oauth/owner'" : null].filter(Boolean).join(' || ')}) {
            const a = document.createElement('a');
            a.setAttribute('href', part);
            a.textContent = part;
            el.appendChild(a);
          } else {
            el.appendChild(document.createTextNode(part));
          }
        }`
          : "el.textContent = String(text || '');"}
      }

      btn.addEventListener('click', async () => {
        statusEl.className = 'err';
        statusEl.textContent = '';
        const pairingCode = String(codeInput.value || '').replace(/[\\s-]+/g, '').toUpperCase();
        if (!pairingCode) {
          statusEl.textContent = data.missingCodeMsg || 'Enter the pairing code shown beside the link.';
          codeInput.focus();
          return;
        }
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          statusEl.textContent = ${webPairing ? "'No browser approval extension found. Install or unlock your browser extension, then try again.'" : "'No browser approval extension found.'"};
          return;
        }
        btn.disabled = true;
        try {
          const body = JSON.stringify({ ...data.body, pairing_code: pairingCode });
          const event = await window.nostr.signEvent({
            kind: ${CONSENT_EVENT_KIND},
            created_at: Math.floor(Date.now() / 1000),
            tags: [['u', data.url], ['method', 'POST'], ['payload', await sha256Hex(body)]],
            content: data.content,
          });
          const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(event))));
          const res = await fetch(data.url, {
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
          if (res.ok && out.paired) {
            headingEl.textContent = 'This browser is paired';
            statusEl.className = 'ok';
            while (statusEl.firstChild) statusEl.removeChild(statusEl.firstChild);
            statusEl.appendChild(document.createTextNode('Paired (' + out.browser_id + '). You can close this tab and connect from your assistant.'));
            if (data.ownerPageUrl) {
              statusEl.appendChild(document.createTextNode(' '));
              const link = document.createElement('a');
              link.setAttribute('href', data.ownerPageUrl);
              link.textContent = 'Manage paired browsers and access';
              statusEl.appendChild(link);
            }
            return;
          }
          btn.disabled = false;
          renderStatus(statusEl, out.error_description || out.error || ('Pairing failed (' + res.status + ')'));
        } catch (err) {
          btn.disabled = false;
          renderStatus(statusEl, (err && err.message) ? err.message : 'Approval was cancelled or failed.');
        }
      });
    })();
  </script>
</body>
</html>
`;
}

/**
 * Render the `GET /oauth/pair/start` page for hosted brains (`TAPESTRY_MCP_WEB_PAIRING=on`, Proposed ADR 0009).
 * Uses plain words, requires a 1.5-second visible-and-focused arming delay, and asks the owner's browser
 * extension to confirm creating a one-time pairing link and separate 8-character code via `createStorePairingIssuer`.
 */
export function renderWebPairStartPage({ entry, issuer, instanceOrigin, nonce }) {
  const graphRow = instanceOrigin ? `<dt>Notes at</dt><dd><code>${escapeHtml(instanceOrigin)}</code></dd>` : '';
  const data = {
    url: `${issuer}/oauth/pair/start`,
    content: entry.content,
    body: {
      request_id: entry.requestId,
      csrf: entry.csrf,
      challenge: entry.challenge,
      page_token: entry.pageToken,
    },
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pair this browser</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 38rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    dt { font-weight: 600; font-size: 0.85rem; color: #52525b; margin-top: 0.6rem; }
    dd { margin: 0.15rem 0 0; word-break: break-all; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
    .field { margin-top: 1rem; }
    .field label { display: block; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.35rem; }
    .field input { font-size: 0.95rem; padding: 0.5rem 0.65rem; border: 1px solid #a1a1aa; border-radius: 6px; width: 100%; max-width: 22rem; box-sizing: border-box; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; flex-wrap: wrap; }
    button, a.btn { display: inline-block; padding: 0.6rem 1.1rem; border-radius: 6px; border: 1px solid #27272a; cursor: pointer; font-size: 0.95rem; background: #18181b; color: #fff; text-decoration: none; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .issued { margin-top: 1.25rem; padding: 1rem; border-radius: 8px; background: #f4f4f5; border: 1px solid #d4d4d8; }
    .code-box { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 1.35rem; font-weight: 700; letter-spacing: 0.1em; margin: 0.4rem 0 0.8rem; }
    .err { color: #b91c1c; font-weight: 600; min-height: 1.25rem; margin-top: 0.75rem; }
    .ok { color: #166534; font-weight: 600; margin-top: 0.75rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1 id="start-heading">Pair this browser</h1>
    <p>Only pair a browser you control. Confirming creates a one-time link and a short pairing code that expire in a few minutes, so this browser can approve assistant connections.</p>
    <dl>
      <dt>Bridge</dt><dd><code>${escapeHtml(issuer)}</code></dd>
      ${graphRow}
    </dl>
    <div class="field">
      <label for="pair-label">Browser name (optional)</label>
      <input type="text" id="pair-label" name="label" maxlength="60" placeholder="Work laptop" />
    </div>
    <p>Your browser extension will ask you to confirm these words:</p>
    <p><code id="pair-start-text">${escapeHtml(entry.content)}</code></p>
    <div class="actions">
      <button type="button" id="pair-start-btn" disabled>Create pairing link</button>
    </div>
    <div id="status" class="err" role="alert"></div>
    <div id="issued-box" class="issued" hidden>
      <p><strong>Step 2:</strong> Copy this pairing code, then open the one-time link and confirm once more.</p>
      <div id="issued-code" class="code-box"></div>
      <div class="actions">
        <a id="issued-link" class="btn" href="#">Open pairing link</a>
      </div>
    </div>
  </div>
  <script type="application/json" id="pair-start-data">${jsonForScript(data)}</script>
  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const data = JSON.parse(document.getElementById('pair-start-data').textContent);
      const labelInput = document.getElementById('pair-label');
      const btn = document.getElementById('pair-start-btn');
      const statusEl = document.getElementById('status');
      const issuedBox = document.getElementById('issued-box');
      const issuedCode = document.getElementById('issued-code');
      const issuedLink = document.getElementById('issued-link');
      let armed = false;
      let timer = null;

      function armWhenFocused() {
        if (armed) return;
        if (document.visibilityState === 'visible' && document.hasFocus()) {
          if (!timer) {
            timer = setTimeout(() => {
              armed = true;
              btn.disabled = false;
            }, 1500);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      }
      document.addEventListener('visibilitychange', armWhenFocused);
      window.addEventListener('focus', armWhenFocused);
      window.addEventListener('blur', armWhenFocused);
      armWhenFocused();

      async function sha256Hex(text) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }

      function renderStatus(el, text) {
        while (el.firstChild) el.removeChild(el.firstChild);
        const parts = String(text || '').split(/(\\/oauth\\/(?:pair\\/start|owner))(?![A-Za-z0-9\\/_-])/);
        for (let i = 0; i < parts.length; i += 1) {
          const part = parts[i];
          if (!part) continue;
          if (part === '/oauth/pair/start' || part === '/oauth/owner') {
            const a = document.createElement('a');
            a.setAttribute('href', part);
            a.textContent = part;
            el.appendChild(a);
          } else {
            el.appendChild(document.createTextNode(part));
          }
        }
      }

      btn.addEventListener('click', async () => {
        statusEl.className = 'err';
        statusEl.textContent = '';
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          statusEl.textContent = 'No browser approval extension found. Install or unlock your browser extension, then try again.';
          return;
        }
        btn.disabled = true;
        try {
          const label = String(labelInput.value || '').trim();
          const payloadObj = label ? { ...data.body, label } : { ...data.body };
          const body = JSON.stringify(payloadObj);
          const event = await window.nostr.signEvent({
            kind: ${CONSENT_EVENT_KIND},
            created_at: Math.floor(Date.now() / 1000),
            tags: [['u', data.url], ['method', 'POST'], ['payload', await sha256Hex(body)]],
            content: data.content,
          });
          const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(event))));
          const res = await fetch(data.url, {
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
          if (res.ok && out.url && out.code) {
            issuedCode.textContent = out.code;
            issuedLink.setAttribute('href', out.url);
            issuedBox.hidden = false;
            statusEl.className = 'ok';
            statusEl.textContent = 'Pairing link ready. Open the link and enter the code above.';
            return;
          }
          btn.disabled = false;
          renderStatus(statusEl, out.error_description || out.error || ('Could not create pairing link (' + res.status + ')'));
        } catch (err) {
          btn.disabled = false;
          renderStatus(statusEl, (err && err.message) ? err.message : 'Approval was cancelled or failed.');
        }
      });
    })();
  </script>
</body>
</html>
`;
}

export function renderUnpairedPage({ issuer, webPairing = false, ownerPage = false }) {
  const manageLinkHtml = ownerPage
    ? '\n    <p><a href="/oauth/owner">Manage paired browsers and access</a></p>'
    : '';
  if (webPairing) {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Browser not paired</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
    .actions { margin: 1.25rem 0; }
    a.btn { display: inline-block; padding: 0.6rem 1.1rem; border-radius: 6px; border: 1px solid #27272a; background: #18181b; color: #fff; text-decoration: none; font-size: 0.95rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>This browser is not paired</h1>
    <p>Only a browser paired by the owner may approve connections for <code>${escapeHtml(issuer)}</code>.</p>
    <div class="actions">
      <a class="btn" href="/oauth/pair/start">Pair this browser</a>
    </div>
    <p>Follow the two quick confirmations on the next page using your browser extension, then connect from your assistant again.</p>${manageLinkHtml}
  </div>
</body>
</html>
`;
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Browser not paired</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    pre { background: #f4f4f5; padding: 0.75rem; border-radius: 6px; overflow-x: auto; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
  </style>
</head>
<body>
  <div class="card">
    <h1>This browser is not paired</h1>
    <p>Only a browser paired by the owner may approve connections for <code>${escapeHtml(issuer)}</code>.</p>
    <p>On the machine running the bridge, run:</p>
    <pre><code>tapestry-mcp pair</code></pre>
    <p>Open the one-time link it prints in this browser, enter the pairing code printed beside it, press <strong>Pair this browser</strong> and confirm with your browser extension, then connect again.</p>${manageLinkHtml}
  </div>
</body>
</html>
`;
}

const refuseJson = (description, status = 400, error = 'invalid_request') => ({ ok: false, status, error, description });

export function createPairingService({
  store,
  issuer,
  instanceOrigin = null,
  allowedPubkeys,
  browserTtlSec = DEFAULT_PAIR_BROWSER_TTL_SEC,
  pairLinkTtlSec = DEFAULT_PAIR_LINK_TTL_SEC,
  challengeTtlMs = 5 * 60 * 1000,
  webPairing = false,
  ownerPage = false,
  maxSpentStarts = DEFAULT_MAX_WEB_PAIR_SPENT_STARTS,
  startPageTokens: injectedStartPageTokens = null,
}) {
  const pairUrl = `${issuer}/oauth/pair`;
  const pairStartUrl = `${issuer}/oauth/pair/start`;
  const webIssuer = webPairing
    ? createStorePairingIssuer({ store, publicOrigin: issuer, defaultTtlSec: pairLinkTtlSec })
    : null;
  const secureCookie = issuer.startsWith('https://');
  const cookieName = pairCookieName(secureCookie);
  const codeAttempts = new Map();
  const requestCodeAttempts = new Map();
  // Stateless signed page-token verifier for /oauth/pair/start: GET allocates zero server state; only
  // confirmed starts enter the bounded spent-token map.
  const startPageTokens = injectedStartPageTokens
    ? assertPageTokenService(injectedStartPageTokens)
    : createPageTokenService({
        purpose: 'pair-start',
        ttlMs: challengeTtlMs,
        maxSpent: maxSpentStarts,
      });

  function pruneCodeAttempts(now) {
    const cutoff = now - PAIR_CODE_ATTEMPT_WINDOW_MS;
    for (const [k, stamps] of codeAttempts) {
      const kept = stamps.filter((ts) => ts > cutoff);
      if (kept.length === 0) codeAttempts.delete(k);
      else if (kept.length !== stamps.length) codeAttempts.set(k, kept);
    }
  }

  function checkCodeAttemptLimit(peerKey, tokenId, now) {
    const k = `${peerKey || 'default'}:${tokenId}`;
    const cutoff = now - PAIR_CODE_ATTEMPT_WINDOW_MS;
    const raw = codeAttempts.get(k);
    if (!raw) return { ok: true };
    const kept = raw.filter((ts) => ts > cutoff);
    if (kept.length === 0) {
      codeAttempts.delete(k);
      return { ok: true };
    }
    codeAttempts.set(k, kept);
    if (kept.length >= MAX_PAIR_CODE_ATTEMPTS) {
      const retryAfterSec = Math.max(1, Math.ceil((kept[0] + PAIR_CODE_ATTEMPT_WINDOW_MS - now) / 1000));
      return { ok: false, retryAfterSec };
    }
    return { ok: true };
  }

  function recordCodeAttemptFailure(peerKey, tokenId, now) {
    const k = `${peerKey || 'default'}:${tokenId}`;
    if (codeAttempts.size >= MAX_PAIR_CODE_ATTEMPT_BUCKETS && !codeAttempts.has(k)) {
      pruneCodeAttempts(now);
      if (codeAttempts.size >= MAX_PAIR_CODE_ATTEMPT_BUCKETS) {
        const oldest = codeAttempts.keys().next().value;
        if (oldest !== undefined) codeAttempts.delete(oldest);
      }
    }
    const cutoff = now - PAIR_CODE_ATTEMPT_WINDOW_MS;
    const kept = (codeAttempts.get(k) || []).filter((ts) => ts > cutoff);
    kept.push(now);
    codeAttempts.delete(k);
    codeAttempts.set(k, kept);
  }

  function pruneRequestCodeAttempts(now) {
    for (const [id, rec] of requestCodeAttempts) {
      if (!rec || isExpired(rec.expiresAt, now)) requestCodeAttempts.delete(id);
    }
  }

  /**
   * Handle `GET /oauth/pair?token=...`: checks the link without consuming it and creates a short-lived
   * pairing challenge page requiring a NIP-07 POST from the "Pair this browser" button.
   */
  async function openPairingPage(token, { peerKey = 'default' } = {}) {
    if (typeof token !== 'string' || !token.trim()) {
      return {
        ok: false,
        status: 400,
        title: 'Invalid pairing link',
        message: webPairing
          ? 'Missing pairing token. Open /oauth/pair/start in your browser to create a new one-time pairing link.'
          : 'Missing pairing token. Run `tapestry-mcp pair` on the machine running the server to create a one-time link.',
      };
    }
    const trimmed = token.trim();
    const tokenHash = sha256Hex(trimmed);
    const codeKey = derivePairingCodeKey(trimmed);
    const rec = await store.peekPairingToken(tokenHash);
    if (!rec) {
      return {
        ok: false,
        status: 400,
        title: 'Pairing link refused',
        message: webPairing
          ? 'This pairing link is invalid, expired, or has already been used. Open /oauth/pair/start in your browser to create a new one-time pairing link.'
          : 'This pairing link is invalid, expired, or has already been used. Run `tapestry-mcp pair` on the machine running the server for a new link.',
      };
    }
    if (rec.used === true) {
      return {
        ok: false,
        status: 400,
        title: 'Pairing link already used',
        message: webPairing
          ? 'This pairing link has already been used. Open /oauth/pair/start to create a new link, or open /oauth/owner to review your paired browsers and remove any browser you do not recognize.'
          : 'This pairing link has already been used. If you did not pair a browser with it, run `tapestry-mcp pair list` on the server host and revoke any browser you do not recognize.',
      };
    }
    const now = Date.now();
    if (isExpired(rec.expiresAt, now)) {
      return {
        ok: false,
        status: 400,
        title: 'Pairing link expired',
        message: webPairing
          ? 'This pairing link has expired. Open /oauth/pair/start in your browser to create a new one-time pairing link.'
          : 'This pairing link has expired. Run `tapestry-mcp pair` on the machine running the server for a new link.',
      };
    }
    if (typeof rec.codeHash !== 'string' || !/^[0-9a-f]{64}$/.test(rec.codeHash)) {
      return {
        ok: false,
        status: 400,
        title: 'Pairing link refused',
        message: webPairing
          ? 'This pairing link is incomplete. Open /oauth/pair/start in your browser to create a new one-time pairing link.'
          : 'This pairing link is missing its pairing code hash. Run `tapestry-mcp pair` on the machine running the server for a new link.',
      };
    }

    const requestId = randomHex(24);
    const challenge = randomHex(32);
    const csrf = randomHex(24);
    const expiresAt = Math.min(now + challengeTtlMs, rec.expiresAt);
    const entry = {
      type: 'redeem',
      requestId,
      tokenHash,
      tokenId: rec.id,
      codeKey,
      codeHash: rec.codeHash,
      peerKey: typeof peerKey === 'string' && peerKey ? peerKey : 'default',
      label: rec.label || null,
      challenge,
      csrf,
      content: describePairing({ issuer, instanceOrigin, label: rec.label, challenge }),
      createdAt: now,
      expiresAt,
    };
    try {
      await store.savePendingPair(requestId, entry);
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return {
          ok: false,
          status: 503,
          title: 'Too many pairing requests waiting',
          message: 'Too many pairing requests are waiting on this server; try again in a few minutes.',
        };
      }
      throw err;
    }
    const maxAgeSec = Math.max(1, Math.ceil((expiresAt - now) / 1000));
    return {
      ok: true,
      entry,
      setCsrfCookie: formatPairCsrfCookie(requestId, csrf, { maxAgeSec, secure: secureCookie }),
    };
  }

  function verifyPairingSignature(entry, rawBody, body, authorizationHeader, { expectedUrl = pairUrl, requireTokenId = true, onStartPage = false } = {}) {
    const retryStep = onStartPage ? 'Reload this page and try again.' : 'Open your original pairing link again and try again.';
    const event = decodeNostrAuthorization(authorizationHeader);
    if (!event) {
      if (!webPairing) return refuseJson('A confirmation from your browser extension is required.');
      return refuseJson(onStartPage
        ? 'A confirmation from your browser extension is required. Reload this page, press the button, and confirm in your extension.'
        : 'A confirmation from your browser extension is required. Open your original pairing link again, press the button, and confirm in your extension.');
    }
    if (event.kind !== CONSENT_EVENT_KIND) {
      if (!webPairing) return refuseJson('The confirmation format from your browser extension is not supported.');
      return refuseJson(onStartPage
        ? 'The confirmation format from your browser extension is not supported. Update or switch your browser extension, reload this page, and try again.'
        : 'The confirmation format from your browser extension is not supported. Update or switch your browser extension, then open your original pairing link again.');
    }

    const tags = Array.isArray(event.tags) ? event.tags.filter((t) => Array.isArray(t)) : [];
    const only = (name) => {
      const found = tags.filter((t) => t[0] === name);
      return found.length === 1 && typeof found[0][1] === 'string' ? found[0][1] : null;
    };
    if (tags.some((t) => t[0] === 'challenge')) {
      return refuseJson(webPairing
        ? (onStartPage
          ? 'The confirmation included unexpected details. Reload this page and confirm again.'
          : 'The confirmation included unexpected details. Open your original pairing link again and confirm.')
        : 'The pairing event must not carry a challenge tag.');
    }
    if (only('u') !== expectedUrl) {
      return refuseJson(webPairing
        ? (onStartPage
          ? 'The confirmation is for another web address. Open /oauth/pair/start directly and try again.'
          : 'The confirmation is for another web address. Open your original pairing link directly and try again.')
        : 'The pairing event is for another URL.');
    }
    if (only('method') !== 'POST') {
      return refuseJson(webPairing
        ? `The confirmation is for another request type. ${retryStep}`
        : 'The pairing event is for another HTTP method.');
    }
    const payload = only('payload');
    if (!payload || !timingSafeEqualStr(payload.toLowerCase(), sha256Hex(rawBody))) {
      return refuseJson(webPairing
        ? `The confirmation does not match the submitted request. ${retryStep}`
        : 'The pairing event does not match the posted request.');
    }
    if (event.content !== entry.content) {
      return refuseJson(webPairing
        ? (onStartPage
          ? 'The confirmation does not carry the words shown on the page. Reload this page and confirm the words shown.'
          : 'The confirmation does not carry the words shown on the page. Open your original pairing link again and confirm the words shown.')
        : 'The pairing event does not carry the words shown on the page.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(event.created_at) || Math.abs(nowSec - event.created_at) > CONSENT_EVENT_MAX_SKEW_SEC) {
      return refuseJson(webPairing
        ? (onStartPage
          ? 'The confirmation took too long or your device clock is off. Reload this page and confirm within one minute.'
          : 'The confirmation took too long or your device clock is off. Open your original pairing link again and confirm within one minute.')
        : 'The pairing event is outside the allowed time window.');
    }
    if (typeof event.id !== 'string' || !/^[0-9a-f]{64}$/.test(event.id)
      || typeof event.pubkey !== 'string' || !/^[0-9a-f]{64}$/.test(event.pubkey)) {
      return refuseJson(webPairing
        ? `The confirmation details from your browser extension are malformed. ${retryStep}`
        : 'The confirmation details from your browser extension are malformed.');
    }
    let sigOk = false;
    try {
      sigOk = verifyEvent(JSON.parse(JSON.stringify(event))) === true;
    } catch {
      sigOk = false;
    }
    if (!sigOk) {
      return refuseJson(webPairing
        ? `The confirmation from your browser extension could not be verified. ${retryStep}`
        : 'The confirmation from your browser extension could not be verified.');
    }

    const same = (a, b) => typeof a === 'string' && typeof b === 'string' && timingSafeEqualStr(a, b);
    if (!same(body.challenge, entry.challenge) || (requireTokenId && body.token_id !== entry.tokenId)) {
      return refuseJson(webPairing
        ? `The submitted request does not match this pairing page. ${retryStep}`
        : 'The posted request does not match this pairing challenge.');
    }
    if (!isConsentPubkeyAllowed(event.pubkey, allowedPubkeys)) {
      return refuseJson(
        webPairing
          ? (onStartPage
            ? 'This account is not the owner of this brain. Switch to the owner account in your browser extension, reload this page, and try again.'
            : 'This account is not the owner of this brain. Switch to the owner account in your browser extension, then open your original pairing link again.')
          : 'This account is not the owner of this brain.',
        403,
        'access_denied',
      );
    }
    return { ok: true, pubkey: event.pubkey.toLowerCase() };
  }

  /**
   * Handle `GET /oauth/pair/start`: stateless page load issuing a signed short-lived page token
   * (`TAPESTRY_MCP_WEB_PAIRING=on`, Proposed ADR 0009). Allocates zero server-side state.
   */
  async function openWebPairStartPage() {
    if (!webPairing || !webIssuer) {
      return { ok: false, status: 404, title: 'Not found', message: 'Web pairing is not enabled on this server.' };
    }
    const now = Date.now();
    const issued = startPageTokens.issue({ idPrefix: 'ps_', now });
    const entry = {
      type: 'web-start',
      requestId: issued.requestId,
      tokenId: null,
      challenge: issued.challenge,
      csrf: issued.csrf,
      pageToken: issued.token,
      content: describeWebPairStart({ issuer, instanceOrigin, challenge: issued.challenge }),
      createdAt: issued.createdAt,
      expiresAt: issued.expiresAt,
    };
    const maxAgeSec = Math.max(1, Math.ceil((issued.expiresAt - now) / 1000));
    return {
      ok: true,
      entry,
      setCsrfCookie: formatPairCsrfCookie(issued.requestId, issued.csrf, { maxAgeSec, secure: secureCookie, path: '/oauth/pair/start' }),
    };
  }

  /**
   * Handle `POST /oauth/pair/start`: verifies same-origin `Origin`, signed single-use `page_token`, CSRF cookie + body,
   * and an allowed owner's confirmation before recording the token as spent and issuing a one-time pairing link and code.
   */
  async function completeWebPairStart(request, rawBody, body) {
    if (!webPairing || !webIssuer) {
      return refuseJson('Web pairing is not enabled on this server.', 404, 'not_found');
    }
    const origin = request.headers.get('origin');
    if (!origin || origin !== issuer) {
      return refuseJson('Pairing must be started from this server\'s own pairing page. Open /oauth/pair/start and try again.', 403, 'access_denied');
    }
    const now = Date.now();
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    const token = startPageTokens.verify(body && body.page_token, requestId, now);
    if (!token || startPageTokens.isUsed(token.id, now)) {
      return refuseJson('This pairing request is unknown, expired, or has already been used. Reload this page to start a new pairing link.');
    }
    const cookie = parseCookieHeader(request.headers.get('cookie')).get(pairCsrfCookieName(token.id, secureCookie));
    if (!startPageTokens.checkCsrf(token, body && body.csrf, cookie)) {
      return refuseJson('Pairing must be started from this server\'s own pairing page. Open /oauth/pair/start and try again.', 403, 'access_denied');
    }
    if (startPageTokens.isFull(now)) {
      return refuseJson(
        'Too many confirmed pairing starts are waiting to expire on this server; wait a few minutes and try again.',
        503,
        'temporarily_unavailable',
      );
    }
    if (!startPageTokens.beginUse(token.id)) {
      return refuseJson('This pairing request is unknown, expired, or has already been used. Reload this page to start a new pairing link.');
    }
    try {
      const entry = {
        type: 'web-start',
        requestId: token.id,
        tokenId: null,
        challenge: token.ch,
        content: describeWebPairStart({ issuer, instanceOrigin, challenge: token.ch }),
      };
      const verified = verifyPairingSignature(entry, rawBody, body, request.headers.get('authorization'), {
        expectedUrl: pairStartUrl,
        requireTokenId: false,
        onStartPage: true,
      });
      if (!verified.ok) {
        return verified;
      }
      const committed = startPageTokens.commitSpent(token.id, token.exp, Date.now());
      if (committed === 'used') {
        return refuseJson('This pairing request is unknown, expired, or has already been used. Reload this page to start a new pairing link.');
      }
      if (committed === 'full') {
        return refuseJson(
          'Too many confirmed pairing starts are waiting to expire on this server; wait a few minutes and try again.',
          503,
          'temporarily_unavailable',
        );
      }
    } finally {
      startPageTokens.releaseUse(token.id);
    }
    const label = typeof body.label === 'string' ? body.label : null;
    try {
      const issued = await webIssuer.issuePairingLink({ label, ttlSec: pairLinkTtlSec });
      return { ok: true, issued };
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return refuseJson(
          'This server holds as many waiting pairing links as it allows; wait a few minutes, reload this page, and try again.',
          503,
          'temporarily_unavailable',
        );
      }
      throw err;
    }
  }

  /**
   * Handle `POST /oauth/pair`: verifies same-origin `Origin`, pairing CSRF cookie + body, an allowed owner's NIP-98
   * signature, and the pairing code separate from the URL (bound inside the signed body) BEFORE consuming the one-time link
   * and issuing the paired-browser cookie.
   */
  async function completePairing(request, rawBody, body, { peerKey = 'default' } = {}) {
    const origin = request.headers.get('origin');
    if (!origin || origin !== issuer) {
      return refuseJson(
        webPairing
          ? 'Pairing must be submitted from this server\'s own pairing page. Open /oauth/pair/start to create a new link and try again.'
          : 'Pairing must be submitted from this server\'s own pairing page.',
        403,
        'access_denied',
      );
    }
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    const entry = requestId ? await store.getPendingPair(requestId) : null;
    if (!entry || entry.type === 'web-start') {
      return refuseJson(
        webPairing
          ? 'This pairing request is unknown, expired, or has already been used. Open /oauth/pair/start to create a new pairing link.'
          : 'Pairing request is unknown, expired, or has already been used.',
      );
    }
    const cookie = parseCookieHeader(request.headers.get('cookie')).get(pairCsrfCookieName(requestId, secureCookie));
    if (typeof body.csrf !== 'string' || !timingSafeEqualStr(body.csrf, entry.csrf)
      || typeof cookie !== 'string' || !timingSafeEqualStr(cookie, entry.csrf)) {
      return refuseJson(
        webPairing
          ? 'Pairing must be submitted from this server\'s own pairing page. Open /oauth/pair/start to create a new link and try again.'
          : 'Pairing must be submitted from this server\'s own pairing page.',
        403,
        'access_denied',
      );
    }

    // Verify NIP-07 owner signature FIRST so a link holder without the owner key cannot burn the link OR advance
    // the wrong-code attempt limit. Failed signature attempts spend only this pending challenge.
    const verified = verifyPairingSignature(entry, rawBody, body, request.headers.get('authorization'));
    if (!verified.ok) {
      await store.takePendingPair(requestId);
      requestCodeAttempts.delete(requestId);
      return verified;
    }

    const now = Date.now();
    const limitCheck = checkCodeAttemptLimit(peerKey, entry.tokenId, now);
    if (!limitCheck.ok) {
      return {
        ...refuseJson('Too many incorrect pairing codes from this caller; wait a minute and try again.', 429, 'slow_down'),
        retryAfterSec: limitCheck.retryAfterSec,
      };
    }

    // Verify the separate pairing code (bound to this link token and signed inside the JSON body) BEFORE consuming
    // the one-time link. A wrong code fails without spending the link, and leaves the pending page open (up to
    // MAX_PAIR_CODE_ATTEMPTS) so the owner can fix a typo without needing to re-open the scrubbed URL.
    const submittedCode = normalizePairingCode(body.pairing_code);
    const codeOk = submittedCode.length === PAIR_CODE_LENGTH
      && typeof entry.codeKey === 'string'
      && typeof entry.codeHash === 'string'
      && timingSafeEqualStr(hashPairingCode(entry.codeKey, submittedCode), entry.codeHash);
    if (!codeOk) {
      pruneRequestCodeAttempts(now);
      recordCodeAttemptFailure(peerKey, entry.tokenId, now);
      const prev = requestCodeAttempts.get(requestId);
      const reqCount = (prev && !isExpired(prev.expiresAt, now) ? prev.count : 0) + 1;
      if (reqCount >= MAX_PAIR_CODE_ATTEMPTS) {
        await store.takePendingPair(requestId);
        requestCodeAttempts.delete(requestId);
      } else {
        requestCodeAttempts.set(requestId, { count: reqCount, expiresAt: entry.expiresAt });
      }
      return refuseJson(
        webPairing
          ? 'The pairing code is missing or incorrect. Check the code shown beside the link and try again, or open /oauth/pair/start for a new link.'
          : 'The pairing code is missing or incorrect.',
      );
    }

    const taken = await store.takePendingPair(requestId);
    requestCodeAttempts.delete(requestId);
    if (!taken) {
      return refuseJson(
        webPairing
          ? 'This pairing request is unknown, expired, or has already been used. Open /oauth/pair/start to create a new pairing link.'
          : 'Pairing request is unknown, expired, or has already been used.',
      );
    }

    const consumed = await store.consumePairingToken(taken.tokenHash);
    if (!consumed || consumed.reused || isExpired(consumed.record.expiresAt, now)) {
      return refuseJson(
        webPairing
          ? 'This pairing link is invalid, expired, or has already been used. Open /oauth/pair/start in your browser to create a new one-time pairing link.'
          : 'This pairing link is invalid, expired, or has already been used. Run `tapestry-mcp pair` on the server host for a new link.',
      );
    }

    const secret = randomToken(32);
    const expiresAt = now + Math.round(browserTtlSec * 1000);
    const browser = {
      id: `browser_${randomHex(12)}`,
      cookieHash: sha256Hex(secret),
      label: consumed.record.label || null,
      pubkey: verified.pubkey,
      userAgent: sanitizeUserAgent(request.headers.get('user-agent')),
      createdAt: now,
      lastUsedAt: now,
      expiresAt,
    };
    try {
      await store.savePairedBrowser(browser);
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return refuseJson(
          webPairing
            ? 'This server holds as many paired browsers as it allows. Open /oauth/owner to remove a paired browser you no longer use, then try again.'
            : 'This server holds as many paired browsers as it allows; revoke one with `tapestry-mcp pair revoke <id>` on the server host.',
          503,
          'temporarily_unavailable',
        );
      }
      throw err;
    }
    return {
      ok: true,
      browser,
      setCookie: formatPairCookie(secret, { secure: secureCookie, maxAgeSec: browserTtlSec }),
    };
  }

  async function authenticateBrowser(request) {
    const raw = parseCookieHeader(request.headers.get('cookie')).get(cookieName);
    if (!raw) return { paired: false, reason: 'missing' };
    const browser = await store.getPairedBrowserByHash(sha256Hex(raw));
    if (!browser) return { paired: false, reason: 'unknown' };
    if (browser.revoked) return { paired: false, reason: 'revoked' };
    if (isExpired(browser.expiresAt)) return { paired: false, reason: 'expired' };
    return { paired: true, browser };
  }

  async function touchBrowser(browser) {
    if (!browser || !browser.id) return;
    const now = Date.now();
    await store.touchPairedBrowser(browser.id, now);
  }

  async function peekLiveTokenId(token) {
    if (typeof token !== 'string' || !token.trim()) return null;
    if (typeof store.peekLivePairingTokenId !== 'function') return null;
    return store.peekLivePairingTokenId(sha256Hex(token.trim()));
  }

  async function peekLivePendingPairTokenId(requestId) {
    if (typeof requestId !== 'string' || !requestId) return null;
    if (typeof store.getPendingPair !== 'function') return null;
    const entry = await store.getPendingPair(requestId);
    return entry && entry.type !== 'web-start' && entry.tokenId ? entry.tokenId : null;
  }

  return {
    cookieName,
    secureCookie,
    webPairing,
    openPairingPage,
    completePairing,
    openWebPairStartPage,
    completeWebPairStart,
    authenticateBrowser,
    touchBrowser,
    peekLiveTokenId,
    peekLivePendingPairTokenId,
    renderPairChallengePage: (entry, nonce) => renderPairChallengePage({ entry, issuer, instanceOrigin, nonce, webPairing, ownerPage }),
    renderWebPairStartPage: (entry, nonce) => renderWebPairStartPage({ entry, issuer, instanceOrigin, nonce }),
    renderUnpairedPage: () => renderUnpairedPage({ issuer, webPairing, ownerPage }),
  };
}
