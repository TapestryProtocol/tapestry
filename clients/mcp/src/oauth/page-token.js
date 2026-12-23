/**
 * Shared stateless signed page-token service for unauthenticated owner/pairing GET pages
 * (Proposed ADRs mcp-server/0009 and mcp-server/0010).
 *
 * Loading a page allocates zero server-side memory: `issue()` returns an HMAC-SHA256 signed,
 * short-lived, page-purpose-bound token carrying `{ p, id, ch, csrfHash, exp }`.
 * Only confirmed submissions enter the bounded single-use `spent` map (pruned on expiry,
 * failing closed when full), while an `inFlight` set stops parallel submissions of one token.
 *
 * Replaceable alone: any implementation satisfying `PAGE_TOKEN_METHODS` can swap in for both
 * `/oauth/owner` (`owner-page.js`) and `/oauth/pair/start` (`pairing.js`).
 */

import crypto from 'node:crypto';
import { randomHex, sha256Hex, timingSafeEqualStr } from './crypto.js';

export const DEFAULT_MAX_SPENT_PAGE_TOKENS = 4096;
export const PAGE_TOKEN_METHODS = Object.freeze([
  'issue',
  'verify',
  'checkCsrf',
  'isUsed',
  'isFull',
  'beginUse',
  'commitSpent',
  'releaseUse',
  'spentCount',
]);

export function assertPageTokenService(svc) {
  const missing = PAGE_TOKEN_METHODS.filter((m) => !svc || typeof svc[m] !== 'function');
  if (missing.length) throw new Error(`Page token service is missing: ${missing.join(', ')}`);
  return svc;
}

function isExpired(ts, now = Date.now()) {
  return typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;
}

export function createPageTokenService({
  purpose,
  secret = crypto.randomBytes(32),
  ttlMs = 5 * 60 * 1000,
  maxSpent = DEFAULT_MAX_SPENT_PAGE_TOKENS,
}) {
  if (typeof purpose !== 'string' || !purpose) {
    throw new Error('createPageTokenService requires a non-empty purpose string.');
  }
  const spent = new Map();
  const inFlight = new Set();

  function pruneSpent(now = Date.now()) {
    for (const [id, exp] of spent) {
      if (isExpired(exp, now)) spent.delete(id);
    }
  }

  function signPayload(payloadObj) {
    const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const mac = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${mac}`;
  }

  /** Mint a stateless signed page token; allocates zero server-side state. */
  function issue({ idPrefix = 'pt_', now = Date.now() } = {}) {
    const requestId = `${idPrefix}${randomHex(16)}`;
    const challenge = randomHex(32);
    const csrf = randomHex(24);
    const expiresAt = now + ttlMs;
    const token = signPayload({
      p: purpose,
      id: requestId,
      ch: challenge,
      csrfHash: sha256Hex(csrf),
      exp: expiresAt,
    });
    return { requestId, challenge, csrf, token, createdAt: now, expiresAt };
  }

  /** Verify HMAC signature, structure, page purpose binding, requestId match, and expiry. */
  function verify(tokenStr, requestId, now = Date.now()) {
    if (typeof tokenStr !== 'string' || tokenStr.length > 1024) return null;
    if (typeof requestId !== 'string' || !requestId) return null;
    const dot = tokenStr.indexOf('.');
    if (dot <= 0 || dot !== tokenStr.lastIndexOf('.')) return null;
    const encoded = tokenStr.slice(0, dot);
    const mac = tokenStr.slice(dot + 1);
    if (!encoded || !mac) return null;
    const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    if (!timingSafeEqualStr(mac, expected)) return null;
    let parsed;
    try {
      parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.p !== purpose) return null;
    if (typeof parsed.id !== 'string' || typeof parsed.ch !== 'string'
      || typeof parsed.csrfHash !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (!timingSafeEqualStr(requestId, parsed.id)) return null;
    if (isExpired(parsed.exp, now)) return null;
    return parsed;
  }

  function checkCsrf(parsed, bodyCsrf, cookieCsrf) {
    return Boolean(
      parsed
      && typeof bodyCsrf === 'string'
      && typeof cookieCsrf === 'string'
      && timingSafeEqualStr(bodyCsrf, cookieCsrf)
      && timingSafeEqualStr(sha256Hex(cookieCsrf), parsed.csrfHash),
    );
  }

  function isUsed(id, now = Date.now()) {
    pruneSpent(now);
    return spent.has(id) || inFlight.has(id);
  }

  function isFull(now = Date.now()) {
    pruneSpent(now);
    return spent.size >= maxSpent;
  }

  function beginUse(id) {
    if (spent.has(id) || inFlight.has(id)) return false;
    inFlight.add(id);
    return true;
  }

  function commitSpent(id, exp, now = Date.now()) {
    pruneSpent(now);
    if (spent.has(id)) return 'used';
    if (spent.size >= maxSpent) return 'full';
    spent.set(id, exp);
    return 'ok';
  }

  function releaseUse(id) {
    inFlight.delete(id);
  }

  function spentCount() {
    return spent.size;
  }

  return {
    issue,
    verify,
    checkCsrf,
    isUsed,
    isFull,
    beginUse,
    commitSpent,
    releaseUse,
    spentCount,
  };
}
