/**
 * One-time browser pairing for HTTP OAuth consent (N1, N8; ADR mcp-server/0006).
 *
 * Splits issuance from verification cleanly:
 * - `PairingLinkIssuer` (`PAIRING_ISSUER_METHODS`, `assertPairingIssuer`) issues one-time links, lists paired
 *   browsers, and revokes them. Today the CLI (`tapestry-mcp pair`) uses `createFilePairingIssuer`, writing only
 *   SHA-256 hashes to the locked sibling inbox so a running server sees new links without a restart. Later, a hosted
 *   brain's admin page can call `createStorePairingIssuer` (or any custom `PairingLinkIssuer`) without changing a
 *   single line of the approval check.
 * - `createPairingService` redeems one-time links, sets the paired-browser cookie, verifies it on every GET/POST
 *   `/oauth/authorize`, and renders the pairing & unpaired HTML pages.
 *
 * Cookie traps settled (ADR mcp-server/0006):
 * 1. `SameSite=Lax` on the pairing cookie: browsers send it on the cross-site top-level GET redirect from a remote
 *    MCP client into `/oauth/authorize`, while blocking it on cross-site POST/fetch/iframes. The per-request CSRF
 *    cookie stays `SameSite=Strict` for the same-origin approval POST.
 * 2. Scheme-aware `__Host-` + `Secure`: on `https://` issuers (required for every public URL and non-loopback bind),
 *    the cookie is `__Host-tapestry_mcp_pair` with `Path=/; HttpOnly; SameSite=Lax; Secure` (no `Domain`), and the
 *    server reads ONLY that `__Host-` name. On plain `http://` loopback, the cookie is `tapestry_mcp_pair` without
 *    `Secure` so Safari/WebKit, Firefox and Chrome behave identically on local loopback.
 */

import { randomHex, randomToken, sha256Hex } from './crypto.js';
import {
  readStoreSnapshot,
  requestBrowserRevocation,
  writePairingTokenToInbox,
} from './store.js';
import { escapeHtml } from './consent.js';

export const DEFAULT_PAIR_LINK_TTL_SEC = 300;
export const DEFAULT_PAIR_BROWSER_TTL_SEC = 30 * 24 * 60 * 60;
export const PAIR_COOKIE_BASE = 'tapestry_mcp_pair';
export const PAIRING_ISSUER_METHODS = Object.freeze([
  'issuePairingLink',
  'listPairedBrowsers',
  'revokePairedBrowser',
]);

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
  if (b.expiresAt <= now) return 'expired';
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
      created_at: iso(b.createdAt),
      last_used_at: iso(b.lastUsedAt),
      expires_at: iso(b.expiresAt),
    }));
}

function sanitizeLabel(label) {
  if (typeof label !== 'string') return null;
  const cleaned = label.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return cleaned || null;
}

function buildPairUrl(origin, token) {
  const u = new URL('/oauth/pair', origin);
  u.searchParams.set('token', token);
  return u.toString();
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
      const now = Date.now();
      const id = `pair_${randomHex(12)}`;
      const token = randomToken(32);
      const tokenHash = sha256Hex(token);
      const cleanLabel = sanitizeLabel(label);
      const expiresAt = now + Math.round(ttlSec * 1000);
      writePairingTokenToInbox(storePath, { id, tokenHash, label: cleanLabel, createdAt: now, expiresAt });
      return {
        id,
        url: buildPairUrl(origin, token),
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
      const now = Date.now();
      const id = `pair_${randomHex(12)}`;
      const token = randomToken(32);
      const tokenHash = sha256Hex(token);
      const cleanLabel = sanitizeLabel(label);
      const expiresAt = now + Math.round(ttlSec * 1000);
      await store.savePairingToken(tokenHash, { id, label: cleanLabel, createdAt: now, expiresAt });
      return {
        id,
        url: buildPairUrl(origin, token),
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

/** True when the request looks like a speculative browser prefetch/preview that must not burn a one-time link. */
export function isPrefetchRequest(request) {
  const secPurpose = (request.headers.get('sec-purpose') || '').toLowerCase();
  if (secPurpose.includes('prefetch') || secPurpose.includes('prerender')) return true;
  const purpose = (request.headers.get('purpose') || '').toLowerCase();
  if (purpose.includes('prefetch') || purpose.includes('preview')) return true;
  const xPurpose = (request.headers.get('x-purpose') || '').toLowerCase();
  if (xPurpose.includes('prefetch') || xPurpose.includes('preview')) return true;
  return false;
}

export function renderPairedSuccessPage({ issuer, browser, nonce }) {
  const labelRow = browser.label ? `<p>Label: <strong>${escapeHtml(browser.label)}</strong></p>` : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Browser paired</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.75rem; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
  </style>
</head>
<body>
  <div class="card">
    <h1>This browser is paired</h1>
    <p>This browser can now approve sign-ins for <code>${escapeHtml(issuer)}</code>.</p>
    ${labelRow}
    <p>Browser id: <code>${escapeHtml(browser.id)}</code>. You can close this tab and start sign-in from your MCP client.</p>
  </div>
  <script nonce="${escapeHtml(nonce)}">
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', '/oauth/pair');
    }
  </script>
</body>
</html>
`;
}

export function renderUnpairedPage({ issuer }) {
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
    <p>Only a browser paired by the server owner may approve sign-ins for <code>${escapeHtml(issuer)}</code>.</p>
    <p>On the machine running the MCP server, run:</p>
    <pre><code>tapestry-mcp pair</code></pre>
    <p>Open the one-time link it prints in this browser, then start sign-in again.</p>
  </div>
</body>
</html>
`;
}

export function createPairingService({
  store,
  issuer,
  browserTtlSec = DEFAULT_PAIR_BROWSER_TTL_SEC,
}) {
  const secureCookie = issuer.startsWith('https://');
  const cookieName = pairCookieName(secureCookie);

  async function redeemPairingToken(token) {
    if (typeof token !== 'string' || !token.trim()) {
      return { ok: false, status: 400, title: 'Invalid pairing link', message: 'Missing pairing token. Run `tapestry-mcp pair` on the machine running the server to create a one-time link.' };
    }
    const tokenHash = sha256Hex(token.trim());
    const consumed = await store.consumePairingToken(tokenHash);
    if (!consumed || consumed.reused || Date.now() >= consumed.record.expiresAt) {
      return { ok: false, status: 400, title: 'Pairing link refused', message: 'This pairing link is invalid, expired, or has already been used. Run `tapestry-mcp pair` on the machine running the server for a new link.' };
    }
    const now = Date.now();
    const secret = randomToken(32);
    const expiresAt = now + Math.round(browserTtlSec * 1000);
    const browser = {
      id: `browser_${randomHex(12)}`,
      cookieHash: sha256Hex(secret),
      label: consumed.record.label || null,
      createdAt: now,
      lastUsedAt: now,
      expiresAt,
    };
    try {
      await store.savePairedBrowser(browser);
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return {
          ok: false,
          status: 503,
          title: 'Too many paired browsers',
          message: 'This server holds as many paired browsers as it allows; revoke one with `tapestry-mcp pair revoke <id>` on the server host.',
        };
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
    if (Date.now() >= browser.expiresAt) return { paired: false, reason: 'expired' };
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

  return {
    cookieName,
    secureCookie,
    redeemPairingToken,
    authenticateBrowser,
    touchBrowser,
    peekLiveTokenId,
    renderPairedSuccessPage: (browser, nonce) => renderPairedSuccessPage({ issuer, browser, nonce }),
    renderUnpairedPage: () => renderUnpairedPage({ issuer }),
  };
}
