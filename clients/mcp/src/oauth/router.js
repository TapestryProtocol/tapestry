/**
 * Web-standard OAuth 2.1 Authorization Server routes:
 *   POST /oauth/register
 *   GET  /oauth/authorize
 *   POST /oauth/authorize
 *   POST /oauth/token
 *
 * Implements MCP Authorization Specification (2026-07-28), RFC 7591, RFC 7636, RFC 8707 and RFC 9207.
 */

import { isValidPkceChallenge, normalizeResourceUri } from './crypto.js';
import { renderConsentPage } from './consent.js';

const SUPPORTED_SCOPES = new Set(['mcp', 'offline_access']);

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
};

const CONSENT_SECURITY_HEADERS = {
  ...NO_STORE_HEADERS,
  'Content-Type': 'text/html; charset=utf-8',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...NO_STORE_HEADERS,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

function oauthError(status, error, description) {
  return jsonResponse(status, {
    error,
    ...(description ? { error_description: description } : {}),
  });
}

function buildRedirectUrl(redirectUri, params) {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      u.searchParams.set(k, String(v));
    }
  }
  return u.toString();
}

function errorRedirect(redirectUri, { error, description, state, issuer }) {
  const location = buildRedirectUrl(redirectUri, {
    error,
    error_description: description,
    state,
    iss: issuer,
  });
  return new Response(null, {
    status: 302,
    headers: { ...NO_STORE_HEADERS, Location: location },
  });
}

function wantsJson(request) {
  const accept = request.headers.get('accept') || '';
  return accept.includes('application/json');
}

export function createOAuthRouter({
  issuer,
  canonicalResource,
  instanceOrigin,
  clients,
  consent,
  tokens,
}) {
  const expectedResource = normalizeResourceUri(canonicalResource);

  async function handleRegister(request) {
    if (request.method !== 'POST') {
      return oauthError(405, 'invalid_request', 'POST required for client registration.');
    }
    const ct = (request.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) {
      return oauthError(400, 'invalid_client_metadata', 'Content-Type must be application/json.');
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return oauthError(400, 'invalid_client_metadata', 'Request body must be valid JSON.');
    }
    const result = await clients.registerDynamicClient(body);
    if (!result.ok) {
      return oauthError(400, result.error, result.description);
    }
    return jsonResponse(201, result.client);
  }

  async function handleAuthorizeGet(request) {
    const url = new URL(request.url);
    const p = url.searchParams;
    const clientId = p.get('client_id') || '';
    const redirectUri = p.get('redirect_uri') || '';
    const state = p.get('state') || '';

    // Validate client_id and exact redirect_uri BEFORE redirecting anywhere (OAuth 2.1 security).
    const resolved = await clients.resolveClient(clientId);
    if (!resolved.ok) {
      return oauthError(400, resolved.error, resolved.description);
    }
    if (!clients.hasExactRedirectUri(resolved.client, redirectUri)) {
      return oauthError(400, 'invalid_request', 'redirect_uri is missing or does not exactly match any registered redirect URI.');
    }

    const responseType = p.get('response_type');
    if (responseType !== 'code') {
      return errorRedirect(redirectUri, {
        error: 'unsupported_response_type',
        description: 'Only response_type=code is supported.',
        state,
        issuer,
      });
    }

    const codeChallenge = p.get('code_challenge') || '';
    const codeChallengeMethod = p.get('code_challenge_method') || '';
    if (!codeChallenge || codeChallengeMethod !== 'S256' || !isValidPkceChallenge(codeChallenge)) {
      return errorRedirect(redirectUri, {
        error: 'invalid_request',
        description: 'PKCE with code_challenge_method=S256 and a valid code_challenge is required.',
        state,
        issuer,
      });
    }

    const rawResource = p.get('resource');
    let boundResource = expectedResource;
    if (rawResource !== null && rawResource !== '') {
      const norm = normalizeResourceUri(rawResource);
      if (!norm || norm !== expectedResource) {
        return errorRedirect(redirectUri, {
          error: 'invalid_target',
          description: `Requested resource must match ${expectedResource}.`,
          state,
          issuer,
        });
      }
      boundResource = norm;
    }

    const rawScope = (p.get('scope') || '').trim();
    const requestedScopes = rawScope ? [...new Set(rawScope.split(/\s+/).filter(Boolean))] : ['mcp'];
    if (!requestedScopes.every((s) => SUPPORTED_SCOPES.has(s))) {
      return errorRedirect(redirectUri, {
        error: 'invalid_scope',
        description: 'Requested scope is not supported.',
        state,
        issuer,
      });
    }
    if (!requestedScopes.includes('mcp')) {
      requestedScopes.unshift('mcp');
    }
    const scope = requestedScopes.join(' ');

    const pending = consent.createPendingRequest({
      clientId: resolved.client.client_id,
      clientName: resolved.client.client_name,
      redirectUri,
      state,
      scope,
      resource: boundResource,
      codeChallenge,
    });

    const html = renderConsentPage({
      requestId: pending.requestId,
      challenge: pending.challenge,
      clientName: pending.clientName,
      clientId: pending.clientId,
      redirectUri: pending.redirectUri,
      scope: pending.scope,
      resource: pending.resource,
      instanceOrigin,
    });

    return new Response(html, { status: 200, headers: CONSENT_SECURITY_HEADERS });
  }

  async function handleAuthorizePost(request) {
    const ct = (request.headers.get('content-type') || '').toLowerCase();
    let payload;
    try {
      if (ct.includes('application/json')) {
        payload = await request.json();
      } else if (ct.includes('application/x-www-form-urlencoded')) {
        const params = new URLSearchParams(await request.text());
        payload = {
          request_id: params.get('request_id') || '',
          decision: params.get('decision') || '',
          event: params.get('event') ? JSON.parse(params.get('event')) : null,
        };
      } else {
        return oauthError(400, 'invalid_request', 'Expected application/json or application/x-www-form-urlencoded.');
      }
    } catch {
      return oauthError(400, 'invalid_request', 'Could not parse authorization submission.');
    }

    const requestId = payload && typeof payload.request_id === 'string' ? payload.request_id : '';
    const decision = payload && typeof payload.decision === 'string' ? payload.decision : '';

    if (decision === 'deny') {
      const entry = consent.consumePendingRequest(requestId);
      if (!entry) {
        return oauthError(400, 'invalid_request', 'Authorization request is unknown, expired or already used.');
      }
      const redirectTo = buildRedirectUrl(entry.redirectUri, {
        error: 'access_denied',
        error_description: 'The user denied the authorization request.',
        state: entry.state,
        iss: issuer,
      });
      return wantsJson(request)
        ? jsonResponse(200, { redirect_to: redirectTo })
        : new Response(null, { status: 302, headers: { ...NO_STORE_HEADERS, Location: redirectTo } });
    }

    if (decision !== 'approve') {
      return oauthError(400, 'invalid_request', 'decision must be "approve" or "deny".');
    }

    const verified = await consent.verifyConsentApproval(requestId, payload.event);
    if (!verified.ok) {
      return oauthError(verified.status, verified.error, verified.description);
    }

    const { entry, pubkey } = verified;
    const code = await tokens.issueAuthorizationCode({
      clientId: entry.clientId,
      redirectUri: entry.redirectUri,
      codeChallenge: entry.codeChallenge,
      scope: entry.scope,
      resource: entry.resource,
      pubkey,
    });

    const redirectTo = buildRedirectUrl(entry.redirectUri, {
      code,
      state: entry.state,
      iss: issuer,
    });

    return wantsJson(request)
      ? jsonResponse(200, { redirect_to: redirectTo })
      : new Response(null, { status: 302, headers: { ...NO_STORE_HEADERS, Location: redirectTo } });
  }

  async function handleToken(request) {
    if (request.method !== 'POST') {
      return oauthError(405, 'invalid_request', 'POST required for token endpoint.');
    }
    const ct = (request.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/x-www-form-urlencoded')) {
      return oauthError(400, 'invalid_request', 'Token endpoint requires application/x-www-form-urlencoded.');
    }

    const params = new URLSearchParams(await request.text());
    const grantType = params.get('grant_type') || '';

    if (grantType === 'authorization_code') {
      const clientId = params.get('client_id') || '';
      const resolved = await clients.resolveClient(clientId);
      if (!resolved.ok) {
        return oauthError(400, 'invalid_client', resolved.description);
      }
      const res = await tokens.exchangeAuthorizationCode({
        code: params.get('code') || '',
        redirectUri: params.get('redirect_uri') || '',
        clientId,
        codeVerifier: params.get('code_verifier') || '',
        resource: params.has('resource') ? params.get('resource') : undefined,
        client: resolved.client,
      });
      if (!res.ok) return oauthError(res.status, res.error, res.description);
      return jsonResponse(200, res.body);
    }

    if (grantType === 'refresh_token') {
      const res = await tokens.exchangeRefreshToken({
        refreshToken: params.get('refresh_token') || '',
        clientId: params.get('client_id') || '',
        scope: params.has('scope') ? params.get('scope') : undefined,
        resource: params.has('resource') ? params.get('resource') : undefined,
      });
      if (!res.ok) return oauthError(res.status, res.error, res.description);
      return jsonResponse(200, res.body);
    }

    return oauthError(400, 'unsupported_grant_type', `Unsupported grant_type: ${grantType || '(missing)'}`);
  }

  /**
   * Handle /oauth/* routes, or return null when the path is not an OAuth route.
   */
  async function handleOAuthRequest(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/oauth/register') return handleRegister(request);
    if (pathname === '/oauth/authorize') {
      if (request.method === 'GET') return handleAuthorizeGet(request);
      if (request.method === 'POST') return handleAuthorizePost(request);
      return oauthError(405, 'invalid_request', 'GET or POST required for /oauth/authorize.');
    }
    if (pathname === '/oauth/token') return handleToken(request);
    return null;
  }

  return { handleOAuthRequest };
}
