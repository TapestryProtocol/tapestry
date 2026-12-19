/**
 * OAuth 2.1 authorization codes, audience-bound short-lived access tokens and rotating refresh tokens
 * (MCP Authorization Specification 2026-07-28; RFC 7636; RFC 8707; ADR mcp-server/0003 Decision 5).
 *
 * Only SHA-256 hex digests of codes and tokens are persisted in the store.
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

export function createTokenService({
  store,
  issuer,
  canonicalResource,
  accessTokenTtlSec = 3600,
  refreshTokenTtlSec = 2592000,
  authCodeTtlSec = 300,
}) {
  const expectedResource = normalizeResourceUri(canonicalResource);

  async function issueAuthorizationCode({ clientId, redirectUri, codeChallenge, scope, resource, pubkey }) {
    const code = randomToken(32);
    const codeHash = sha256Hex(code);
    const now = Date.now();
    await store.saveAuthCode(codeHash, {
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod: 'S256',
      scope,
      resource: normalizeResourceUri(resource) || expectedResource,
      pubkey,
      grantId: null,
      createdAt: now,
      expiresAt: now + Math.round(authCodeTtlSec * 1000),
      used: false,
    });
    return code;
  }

  async function mintTokenPair({ grantId, clientId, scope, resource, pubkey, issueRefresh }) {
    const now = Date.now();
    const accessToken = randomToken(32);
    const accessHash = sha256Hex(accessToken);
    const accessExpiresAt = now + Math.round(accessTokenTtlSec * 1000);

    await store.saveAccessToken(accessHash, {
      grantId,
      clientId,
      scope,
      resource,
      issuer,
      pubkey,
      createdAt: now,
      expiresAt: accessExpiresAt,
      revoked: false,
    });

    const response = {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: Math.max(1, Math.round(accessTokenTtlSec)),
      scope,
    };

    if (issueRefresh) {
      const refreshToken = randomToken(32);
      const refreshHash = sha256Hex(refreshToken);
      const refreshExpiresAt = now + Math.round(refreshTokenTtlSec * 1000);
      await store.saveRefreshToken(refreshHash, {
        grantId,
        clientId,
        scope,
        resource,
        issuer,
        pubkey,
        createdAt: now,
        expiresAt: refreshExpiresAt,
        rotated: false,
        revoked: false,
      });
      response.refresh_token = refreshToken;
    }

    return response;
  }

  async function exchangeAuthorizationCode({ code, redirectUri, clientId, codeVerifier, resource, client }) {
    if (!code || !redirectUri || !clientId || !codeVerifier) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'code, redirect_uri, client_id and code_verifier are required.' };
    }

    const codeHash = sha256Hex(code);
    const record = await store.getAuthCode(codeHash);
    if (!record) {
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Authorization code is invalid.' };
    }

    // OAuth 2.1 §4.1.2: replay of a used authorization code revokes any grant issued from it.
    if (record.used) {
      if (record.grantId) {
        await store.revokeGrant(record.grantId);
      }
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Authorization code has already been used.' };
    }

    // Mark used immediately before further checks so a failed attempt cannot retry the code.
    await store.markAuthCodeUsed(codeHash);

    if (Date.now() >= record.expiresAt) {
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Authorization code has expired.' };
    }
    if (record.clientId !== clientId || record.redirectUri !== redirectUri) {
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Authorization code does not match client_id or redirect_uri.' };
    }
    if (resource !== undefined && resource !== null && resource !== '') {
      const norm = normalizeResourceUri(resource);
      if (!norm || norm !== record.resource || norm !== expectedResource) {
        return { ok: false, status: 400, error: 'invalid_target', description: 'Requested resource does not match authorized resource.' };
      }
    }
    if (!verifyPkceS256(codeVerifier, record.codeChallenge)) {
      return { ok: false, status: 400, error: 'invalid_grant', description: 'PKCE code_verifier verification failed.' };
    }

    const grantId = `grant_${randomHex(16)}`;
    // Record grantId on the used auth code so any later replay can revoke the grant.
    await store.saveAuthCode(codeHash, { ...record, used: true, grantId });

    const scopes = record.scope.split(' ').filter(Boolean);
    const allowsRefresh = !client || !Array.isArray(client.grant_types) || client.grant_types.includes('refresh_token');
    const issueRefresh = allowsRefresh && scopes.includes('offline_access');

    const body = await mintTokenPair({
      grantId,
      clientId: record.clientId,
      scope: record.scope,
      resource: record.resource,
      pubkey: record.pubkey,
      issueRefresh,
    });
    return { ok: true, body };
  }

  async function exchangeRefreshToken({ refreshToken, clientId, scope, resource }) {
    if (!refreshToken || !clientId) {
      return { ok: false, status: 400, error: 'invalid_request', description: 'refresh_token and client_id are required.' };
    }

    const refreshHash = sha256Hex(refreshToken);
    const record = await store.getRefreshToken(refreshHash);
    if (!record) {
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Refresh token is invalid.' };
    }

    // OAuth 2.1 §4.3.1: reuse of a rotated or revoked refresh token revokes the entire grant.
    if (record.revoked || record.rotated) {
      await store.revokeGrant(record.grantId);
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Refresh token has already been rotated or revoked.' };
    }
    if (Date.now() >= record.expiresAt) {
      await store.revokeGrant(record.grantId);
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Refresh token has expired.' };
    }
    if (record.clientId !== clientId) {
      return { ok: false, status: 400, error: 'invalid_grant', description: 'Refresh token does not belong to this client_id.' };
    }
    if (resource !== undefined && resource !== null && resource !== '') {
      const norm = normalizeResourceUri(resource);
      if (!norm || norm !== record.resource || norm !== expectedResource) {
        return { ok: false, status: 400, error: 'invalid_target', description: 'Requested resource does not match grant resource.' };
      }
    }

    let grantedScope = record.scope;
    if (scope !== undefined && scope !== null && scope !== '') {
      const original = new Set(record.scope.split(' ').filter(Boolean));
      const requested = scope.split(/\s+/).filter(Boolean);
      if (requested.length === 0 || !requested.every((s) => original.has(s))) {
        return { ok: false, status: 400, error: 'invalid_scope', description: 'Refresh request cannot expand scope beyond original grant.' };
      }
      grantedScope = requested.join(' ');
    }

    await store.markRefreshTokenRotated(refreshHash);

    const body = await mintTokenPair({
      grantId: record.grantId,
      clientId: record.clientId,
      scope: grantedScope,
      resource: record.resource,
      pubkey: record.pubkey,
      issueRefresh: true,
    });
    return { ok: true, body };
  }

  /**
   * OAuthTokenVerifier implementation for @modelcontextprotocol/server's requireBearerAuth.
   */
  async function verifyAccessToken(token) {
    if (typeof token !== 'string' || !token) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Missing bearer token.');
    }
    const tokenHash = sha256Hex(token);
    const record = await store.getAccessToken(tokenHash);
    if (!record || record.revoked) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token is unknown or revoked.');
    }
    if (Date.now() >= record.expiresAt) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token has expired.');
    }
    if (!verifyTokenAudience(record.resource, expectedResource)) {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token audience does not match this server resource.');
    }
    return {
      token,
      clientId: record.clientId,
      scopes: record.scope.split(' ').filter(Boolean),
      expiresAt: Math.ceil(record.expiresAt / 1000),
      resource: new URL(record.resource),
      extra: {
        pubkey: record.pubkey,
        grantId: record.grantId,
      },
    };
  }

  return {
    issueAuthorizationCode,
    exchangeAuthorizationCode,
    exchangeRefreshToken,
    verifyAccessToken,
  };
}
