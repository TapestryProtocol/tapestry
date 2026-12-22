/**
 * OAuth 2.1 authorization codes, audience-bound short-lived access tokens and rotating refresh tokens
 * (MCP Authorization Specification 2026-07-28; RFC 7636; RFC 8707; ADR mcp-server/0003 Decision 5).
 *
 * Every code and token belongs to a grant: one approval on the consent page. A grant can be listed and revoked
 * (`tapestry-mcp grants`), and revoking it ends its access and refresh tokens at once. Only SHA-256 digests of codes
 * and tokens reach the store. Single use of codes and refresh tokens is the store's atomic `consumeAuthCode` and
 * `rotateRefreshToken`, so it holds for any store that passes the contract test.
 */

import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import {
  randomToken,
  randomHex,
  sha256Hex,
  verifyPkceS256,
  normalizeResourceUri,
} from './crypto.js';

/**
 * Explicit token audience gate (RFC 8707; ADR mcp-server/0003 Decision 2 & 5).
 * Compares the token's bound resource URI against this server's canonical resource URI.
 */
export function verifyTokenAudience(tokenResource, expectedResource) {
  const actual = normalizeResourceUri(tokenResource);
  const expected = normalizeResourceUri(expectedResource);
  return actual !== null && expected !== null && actual === expected;
}

export const DEFAULT_MAX_GRANT_AGE_SEC = 90 * 24 * 60 * 60;

const fail = (error, description, status = 400) => ({ ok: false, status, error, description });
const isExpired = (ts, now = Date.now()) => typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;

export function createTokenService({
  store,
  issuer,
  canonicalResource,
  allowedPubkeys,
  accessTokenTtlSec = 3600,
  refreshTokenTtlSec = 2592000,
  maxGrantAgeSec = DEFAULT_MAX_GRANT_AGE_SEC,
  authCodeTtlSec = 300,
}) {
  const expectedResource = normalizeResourceUri(canonicalResource);
  const stillAllowed = (pubkey) => !allowedPubkeys || allowedPubkeys.has(String(pubkey).toLowerCase());
  const resourceMismatch = (resource, bound) => {
    if (resource === undefined || resource === null || resource === '') return false;
    const norm = normalizeResourceUri(resource);
    return !norm || norm !== bound || norm !== expectedResource;
  };

  const normalizeWrites = (v) => (v === 'phase-2' ? 'phase-2' : (v === 'phase-1' ? 'phase-1' : 'off'));
  const writesForScopes = (baseWrites, scopes) => {
    const b = normalizeWrites(baseWrites);
    if (b === 'phase-2' && scopes.includes('mcp:write:phase-2')) return 'phase-2';
    if ((b === 'phase-1' || b === 'phase-2') && scopes.includes('mcp:write:phase-1')) return 'phase-1';
    return 'off';
  };

  async function issueAuthorizationCode({ clientId, clientName, redirectUri, codeChallenge, scope, resource, pubkey, pairingId = null, writes = 'off' }) {
    const code = randomToken(32);
    const now = Date.now();
    await store.saveAuthCode(sha256Hex(code), {
      clientId,
      clientName,
      redirectUri,
      codeChallenge,
      codeChallengeMethod: 'S256',
      scope,
      writes: normalizeWrites(writes),
      resource: normalizeResourceUri(resource) || expectedResource,
      pubkey,
      pairingId: pairingId || null,
      createdAt: now,
      expiresAt: now + Math.round(authCodeTtlSec * 1000),
    });
    return code;
  }

  async function mintAccessToken({ grantId, clientId, scope, writes = 'off', resource, pubkey, maxExpiresAt = null }) {
    const now = Date.now();
    const accessToken = randomToken(32);
    const rawExpiresAt = now + Math.round(accessTokenTtlSec * 1000);
    const expiresAt = typeof maxExpiresAt === 'number' ? Math.min(rawExpiresAt, maxExpiresAt) : rawExpiresAt;
    await store.saveAccessToken(sha256Hex(accessToken), {
      grantId, clientId, scope, writes: normalizeWrites(writes), resource, issuer, pubkey, createdAt: now, expiresAt,
    });
    return {
      expiresAt,
      body: {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: Math.max(1, Math.round((expiresAt - now) / 1000)),
        scope,
      },
    };
  }

  async function exchangeAuthorizationCode({ code, redirectUri, clientId, codeVerifier, resource, client }) {
    if (!code || !redirectUri || !clientId || !codeVerifier) {
      return fail('invalid_request', 'code, redirect_uri, client_id and code_verifier are required.');
    }
    const codeHash = sha256Hex(code);
    // Atomic: exactly one caller sees reused === false for a code, whatever happens after.
    const consumed = await store.consumeAuthCode(codeHash);
    if (!consumed) return fail('invalid_grant', 'Authorization code is invalid.');
    const { record, reused } = consumed;

    // OAuth 2.1 §4.1.2: replay of a used authorization code revokes any grant issued from it.
    if (reused) {
      if (record.grantId) await store.revokeGrant(record.grantId);
      return fail('invalid_grant', 'Authorization code has already been used.');
    }
    if (record.revoked) return fail('invalid_grant', 'The browser that approved this code has been revoked.');
    if (isExpired(record.expiresAt)) return fail('invalid_grant', 'Authorization code has expired.');
    if (record.clientId !== clientId || record.redirectUri !== redirectUri) {
      return fail('invalid_grant', 'Authorization code does not match client_id or redirect_uri.');
    }
    if (resourceMismatch(resource, record.resource)) {
      return fail('invalid_target', 'Requested resource does not match authorized resource.');
    }
    if (!verifyPkceS256(codeVerifier, record.codeChallenge)) {
      return fail('invalid_grant', 'PKCE code_verifier verification failed.');
    }
    if (!stillAllowed(record.pubkey)) return fail('invalid_grant', 'The key that approved this code is no longer allowed.');

    const scopes = record.scope.split(' ').filter(Boolean);
    const grantWrites = writesForScopes(record.writes, scopes);
    const allowsRefresh = !client || !Array.isArray(client.grant_types) || client.grant_types.includes('refresh_token');
    const issueRefresh = allowsRefresh && scopes.includes('offline_access');

    const now = Date.now();
    const grantId = `grant_${randomHex(16)}`;
    const maxExpiresAt = now + Math.round(maxGrantAgeSec * 1000);
    const refreshToken = issueRefresh ? randomToken(32) : null;
    const refreshExpiresAt = issueRefresh ? Math.min(now + Math.round(refreshTokenTtlSec * 1000), maxExpiresAt) : null;
    const accessExpiresAt = Math.min(now + Math.round(accessTokenTtlSec * 1000), maxExpiresAt);
    try {
      await store.createGrant({
        id: grantId,
        clientId: record.clientId,
        clientName: record.clientName || null,
        pubkey: record.pubkey,
        pairingId: record.pairingId || null,
        scope: record.scope,
        writes: grantWrites,
        resource: record.resource,
        createdAt: now,
        lastUsedAt: now,
        expiresAt: Math.max(accessExpiresAt, refreshExpiresAt || 0),
        maxExpiresAt,
        refreshHash: refreshToken ? sha256Hex(refreshToken) : null,
        refreshExpiresAt,
      });
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return fail('temporarily_unavailable', 'This server holds as many grants as it allows; revoke one with `tapestry-mcp grants revoke`.', 503);
      }
      throw err;
    }
    // Record the grant on the spent code; if a replay raced between consumeAuthCode and here, revoke immediately.
    const linked = await store.setAuthCodeGrant(codeHash, grantId);
    if (linked && linked.revoked) {
      return fail('invalid_grant', 'Authorization code replay detected; grant revoked.');
    }
    await store.markClientUsed(record.clientId, now);

    const access = await mintAccessToken({
      grantId, clientId: record.clientId, scope: record.scope, writes: grantWrites, resource: record.resource, pubkey: record.pubkey, maxExpiresAt,
    });
    const body = { ...access.body };
    if (refreshToken) body.refresh_token = refreshToken;
    return { ok: true, body };
  }

  async function exchangeRefreshToken({ refreshToken, clientId, scope, resource }) {
    if (!refreshToken || !clientId) return fail('invalid_request', 'refresh_token and client_id are required.');

    const now = Date.now();
    const nextRefresh = randomToken(32);
    let grantedScope = null;
    let revokeAfterRefusal = false;
    let hardEnd = null;

    const rotated = await store.rotateRefreshToken(
      sha256Hex(refreshToken),
      {
        hash: sha256Hex(nextRefresh),
        expiresAt: now + Math.round(refreshTokenTtlSec * 1000),
        accessExpiresAt: now + Math.round(accessTokenTtlSec * 1000),
      },
      (grant) => {
        if (grant.revoked) return fail('invalid_grant', 'Refresh token has been revoked.');
        hardEnd = typeof grant.maxExpiresAt === 'number'
          ? grant.maxExpiresAt
          : grant.createdAt + Math.round(maxGrantAgeSec * 1000);
        if (isExpired(hardEnd, now)) {
          revokeAfterRefusal = true;
          return fail('invalid_grant', 'This grant has reached its maximum age; sign in again.');
        }
        if (grant.refreshExpiresAt === null || isExpired(grant.refreshExpiresAt, now)) {
          revokeAfterRefusal = true;
          return fail('invalid_grant', 'Refresh token has expired.');
        }
        if (grant.clientId !== clientId) return fail('invalid_grant', 'Refresh token does not belong to this client_id.');
        if (resourceMismatch(resource, grant.resource)) {
          return fail('invalid_target', 'Requested resource does not match grant resource.');
        }
        if (!stillAllowed(grant.pubkey)) {
          revokeAfterRefusal = true;
          return fail('invalid_grant', 'The key that approved this grant is no longer allowed.');
        }
        grantedScope = grant.scope;
        if (scope !== undefined && scope !== null && scope !== '') {
          const original = new Set(grant.scope.split(' ').filter(Boolean));
          const requested = scope.split(/\s+/).filter(Boolean);
          if (requested.length === 0 || !requested.every((s) => original.has(s))) {
            return fail('invalid_scope', 'Refresh request cannot expand scope beyond original grant.');
          }
          grantedScope = requested.join(' ');
        }
        return null;
      },
    );

    if (!rotated) return fail('invalid_grant', 'Refresh token is invalid.');
    // OAuth 2.1 §4.3.1: reuse of a rotated refresh token revokes the entire grant (done by the store).
    if (rotated.reused) return fail('invalid_grant', 'Refresh token has already been rotated or revoked.');
    if (rotated.refused) {
      if (revokeAfterRefusal) {
        const grant = await findGrantByRefresh(refreshToken);
        if (grant) await store.revokeGrant(grant.id);
      }
      return rotated.refused;
    }

    const { grant } = rotated;
    const grantedScopes = String(grantedScope || '').split(' ').filter(Boolean);
    const tokenWrites = writesForScopes(grant.writes, grantedScopes);
    const access = await mintAccessToken({
      grantId: grant.id, clientId: grant.clientId, scope: grantedScope, writes: tokenWrites, resource: grant.resource, pubkey: grant.pubkey, maxExpiresAt: hardEnd,
    });
    return { ok: true, body: { ...access.body, refresh_token: nextRefresh } };
  }

  async function findGrantByRefresh(refreshToken) {
    const hash = sha256Hex(refreshToken);
    return (await store.listGrants()).find((g) => g.refreshHash === hash) || null;
  }

  /**
   * OAuthTokenVerifier implementation for @modelcontextprotocol/server's requireBearerAuth.
   */
  async function verifyAccessToken(token) {
    if (typeof token !== 'string' || !token) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Missing bearer token.');
    }
    const record = await store.getAccessToken(sha256Hex(token));
    if (!record) throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token is unknown or revoked.');
    const grant = await store.getGrant(record.grantId);
    if (!grant || grant.revoked) throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token is unknown or revoked.');
    // Defense in depth: also re-check max grant age (including v2 grants without maxExpiresAt) at token verification.
    const hardEnd = typeof grant.maxExpiresAt === 'number' && Number.isFinite(grant.maxExpiresAt)
      ? grant.maxExpiresAt
      : (typeof grant.createdAt === 'number' && Number.isFinite(grant.createdAt)
        ? grant.createdAt + Math.round(maxGrantAgeSec * 1000)
        : null);
    if (hardEnd !== null && Date.now() >= hardEnd) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Grant has reached its maximum age.');
    }
    if (isExpired(record.expiresAt)) throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token has expired.');
    if (!verifyTokenAudience(record.resource, expectedResource)) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token audience does not match this server resource.');
    }
    if (!stillAllowed(record.pubkey)) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'The key that approved this token is no longer allowed.');
    }
    const scopes = record.scope.split(' ').filter(Boolean);
    const rank = (p) => (p === 'phase-2' ? 2 : (p === 'phase-1' ? 1 : 0));
    const byRank = (n) => (n >= 2 ? 'phase-2' : (n === 1 ? 'phase-1' : 'off'));
    const effectiveWrites = byRank(Math.min(
      rank(writesForScopes(grant.writes, scopes)),
      rank(writesForScopes(record.writes, scopes)),
    ));
    return {
      token,
      clientId: record.clientId,
      scopes,
      expiresAt: Math.ceil(record.expiresAt / 1000),
      resource: new URL(record.resource),
      extra: {
        pubkey: record.pubkey,
        grantId: record.grantId,
        clientName: grant.clientName || null,
        writes: effectiveWrites,
      },
    };
  }

  async function findLiveRefreshGrantId(refreshToken) {
    if (typeof refreshToken !== 'string' || !refreshToken) return null;
    if (typeof store.findLiveRefreshGrantId !== 'function') return null;
    return store.findLiveRefreshGrantId(sha256Hex(refreshToken));
  }

  async function peekAuthCode(code) {
    if (typeof code !== 'string' || !code) return null;
    if (typeof store.getAuthCode !== 'function') return null;
    return store.getAuthCode(sha256Hex(code));
  }

  async function findLiveAuthCodeClientId(code) {
    if (typeof code !== 'string' || !code) return null;
    if (typeof store.findLiveAuthCodeClientId !== 'function') return null;
    return store.findLiveAuthCodeClientId(sha256Hex(code));
  }

  async function findGrantForToken(token, tokenTypeHint = null) {
    if (typeof token !== 'string' || !token) return null;
    const hash = sha256Hex(token);
    const checkAccess = async () => {
      const rec = await store.getAccessToken(hash);
      if (!rec) return null;
      return store.getGrant(rec.grantId);
    };
    const checkRefresh = async () => {
      const grants = await store.listGrants();
      return grants.find((g) => g.refreshHash === hash
        || (Array.isArray(g.prevRefreshHashes) && g.prevRefreshHashes.includes(hash))) || null;
    };
    if (tokenTypeHint === 'refresh_token') {
      return (await checkRefresh()) || (await checkAccess());
    }
    return (await checkAccess()) || (await checkRefresh());
  }

  /**
   * RFC 7009 token revocation: accepts an access token or refresh token (honouring `tokenTypeHint` first, then falling
   * back to the other type) and ends the whole grant. If `clientId` is given and does not match the grant's client,
   * leaves the grant untouched. Callers always answer 200 regardless of outcome.
   */
  async function revokeToken({ token, tokenTypeHint = null, clientId = null } = {}) {
    const grant = await findGrantForToken(token, tokenTypeHint);
    if (!grant) return { revoked: false, grantId: null };
    if (clientId && grant.clientId !== clientId) return { revoked: false, grantId: null };
    if (grant.revoked) return { revoked: false, grantId: grant.id };
    await store.revokeGrant(grant.id);
    return { revoked: true, grantId: grant.id };
  }

  return {
    issueAuthorizationCode,
    exchangeAuthorizationCode,
    exchangeRefreshToken,
    verifyAccessToken,
    findLiveRefreshGrantId,
    findGrantForToken,
    revokeToken,
    peekAuthCode,
    findLiveAuthCodeClientId,
  };
}
