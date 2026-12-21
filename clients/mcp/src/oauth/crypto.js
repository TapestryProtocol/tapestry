/**
 * Cryptographic primitives, PKCE S256 verification and resource URI canonicalization for OAuth 2.1
 * (MCP Authorization Specification 2026-07-28; RFC 7636; RFC 8707; ADR mcp-server/0003).
 */

import crypto from 'node:crypto';

const PKCE_VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;
const PKCE_CHALLENGE_RE = /^[A-Za-z0-9_-]{43,128}$/;

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function randomHex(bytes = 24) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

export function sha256Base64Url(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('base64url');
}

export function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidPkceChallenge(challenge) {
  return typeof challenge === 'string' && PKCE_CHALLENGE_RE.test(challenge);
}

/**
 * Verify a PKCE S256 code_verifier against its stored code_challenge (RFC 7636 §4.6).
 */
export function verifyPkceS256(codeVerifier, codeChallenge) {
  if (typeof codeVerifier !== 'string' || !PKCE_VERIFIER_RE.test(codeVerifier)) return false;
  if (!isValidPkceChallenge(codeChallenge)) return false;
  const derived = sha256Base64Url(codeVerifier);
  return timingSafeEqualStr(derived, codeChallenge);
}

/**
 * Normalize an RFC 8707 resource URI (scheme + host lowercased, no fragment, single trailing slash stripped
 * on non-root paths). Returns null when invalid or containing a fragment.
 */
export function normalizeResourceUri(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.hash) return null;
  let pathname = url.pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  return `${url.origin}${pathname === '/' ? '' : pathname}${url.search}`;
}
