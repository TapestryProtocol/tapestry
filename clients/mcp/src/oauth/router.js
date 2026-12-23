/**
 * Web-standard OAuth 2.1 Authorization Server routes:
 *   POST /oauth/register
 *   GET  /oauth/authorize
 *   POST /oauth/authorize
 *   POST /oauth/token
 *   POST /oauth/revoke
 *
 * Implements MCP Authorization Specification (2026-07-28), RFC 7009, RFC 7591, RFC 7636, RFC 8707 and RFC 9207.
 *
 * Errors at GET /oauth/authorize are shown on a page here and never sent to the redirect URI: any caller can register a
 * client, so a redirect on error would make this server an open redirector (RFC 9700 §4.11.2). The redirect URI only
 * ever receives a code, after a signed approval, or access_denied, after the person pressed Deny.
 */

import crypto from 'node:crypto';
import { isValidPkceChallenge, normalizeResourceUri } from './crypto.js';
import { renderConsentPage, renderErrorPage, formatCsrfCookie } from './consent.js';
import { isPrefetchRequest } from './pairing.js';
import { MAX_OAUTH_BODY_BYTES } from './limits.js';
import { WRITE_PHASE_1_SCOPE, WRITE_PHASE_2_SCOPE } from './metadata.js';

const BASE_SUPPORTED_SCOPES = ['mcp', 'offline_access'];

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
};

function pageHeaders(nonce) {
  return {
    ...NO_STORE_HEADERS,
    'Content-Type': 'text/html; charset=utf-8',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src ${nonce ? `'nonce-${nonce}'` : "'none'"}; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
  };
}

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

function oauthError(status, error, description, extraHeaders = {}) {
  return jsonResponse(status, {
    error,
    ...(description ? { error_description: description } : {}),
  }, extraHeaders);
}

function errorPage(status, title, message) {
  return new Response(renderErrorPage(title, message), { status, headers: pageHeaders(null) });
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

function hasMediaType(request, expected) {
  const raw = request.headers.get('content-type') || '';
  return raw.split(';', 1)[0].trim().toLowerCase() === expected;
}

/** Read a request body as text, refusing anything over `max` bytes. Returns null when too large. */
async function readBody(request, max = MAX_OAUTH_BODY_BYTES) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) return null;
  const buf = Buffer.from(await request.arrayBuffer());
  return buf.length > max ? null : buf.toString('utf8');
}

export function createOAuthRouter({
  issuer,
  canonicalResource,
  instanceOrigin,
  clients,
  consent,
  pairing,
  ownerPage = null,
  tokens,
  limiter,
  toolCount,
  writesPhase = 'off',
  webPairing = false,
  getPeerKey = () => 'default',
}) {
  const expectedResource = normalizeResourceUri(canonicalResource);
  const secureCookie = issuer.startsWith('https://');
  const supportedScopes = new Set(BASE_SUPPORTED_SCOPES);
  if (writesPhase === 'phase-1' || writesPhase === 'phase-2') supportedScopes.add(WRITE_PHASE_1_SCOPE);
  if (writesPhase === 'phase-2') supportedScopes.add(WRITE_PHASE_2_SCOPE);

  function limited(route, key, opts) {
    const r = limiter ? limiter.take(route, key, opts) : { ok: true };
    if (r.ok) return null;
    return oauthError(429, 'slow_down', 'Too many requests to this endpoint; try again shortly.', { 'Retry-After': String(r.retryAfterSec) });
  }

  function limitedPage(route, key, opts, message) {
    const r = limiter ? limiter.take(route, key, opts) : { ok: true };
    if (r.ok) return null;
    return new Response(renderErrorPage('Too many requests', message), {
      status: 429,
      headers: { ...pageHeaders(null), 'Retry-After': String(r.retryAfterSec) },
    });
  }

  async function handlePairGet(request) {
    if (isPrefetchRequest(request)) {
      return errorPage(400, 'Pairing link not opened', 'Open this one-time pairing link directly in your browser (prefetch requests are ignored).');
    }
    const peerKey = getPeerKey(request);
    const url = new URL(request.url);
    const token = url.searchParams.get('token') || '';
    const liveTokenId = await pairing.peekLiveTokenId(token);
    const tooMany = liveTokenId
      ? limitedPage('pair', `pair-get:${liveTokenId}:peer:${peerKey}`, { lane: 'owner' }, 'Too many pairing requests reached this server; wait a minute and try again.')
      : limitedPage('pair', `peer:${peerKey}`, { lane: 'caller' }, 'Too many pairing requests reached this server; wait a minute and try again.');
    if (tooMany) return tooMany;
    const result = await pairing.openPairingPage(token, { peerKey });
    if (!result.ok) {
      return errorPage(result.status || 400, result.title || 'Pairing refused', result.message);
    }
    const nonce = crypto.randomBytes(16).toString('base64');
    const html = pairing.renderPairChallengePage(result.entry, nonce);
    return new Response(html, {
      status: 200,
      headers: {
        ...pageHeaders(nonce),
        'Set-Cookie': result.setCsrfCookie,
      },
    });
  }

  async function handlePairPost(request) {
    const peerKey = getPeerKey(request);
    const peer = `peer:${peerKey}`;
    if (!hasMediaType(request, 'application/json')) {
      const tooMany = limited('pair', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(400, 'invalid_request', 'Expected application/json from the pairing page.');
    }
    const rawBody = await readBody(request);
    if (rawBody === null) {
      const tooMany = limited('pair', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(413, 'invalid_request', 'Pairing body is too large.');
    }
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      const tooMany = limited('pair', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(400, 'invalid_request', 'Could not parse pairing submission.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      const tooMany = limited('pair', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(400, 'invalid_request', 'Could not parse pairing submission.');
    }
    const liveTokenId = await pairing.peekLivePendingPairTokenId(typeof body.request_id === 'string' ? body.request_id : '');
    const tooMany = liveTokenId
      ? limited('pair', `pair-post:${liveTokenId}:peer:${peerKey}`, { lane: 'owner' })
      : limited('pair', peer, { lane: 'caller' });
    if (tooMany) return tooMany;

    const result = await pairing.completePairing(request, rawBody, body, { peerKey });
    if (!result.ok) {
      const extraHeaders = result.retryAfterSec ? { 'Retry-After': String(result.retryAfterSec) } : {};
      return oauthError(result.status || 400, result.error || 'invalid_request', result.description, extraHeaders);
    }
    return jsonResponse(200, {
      paired: true,
      browser_id: result.browser.id,
      label: result.browser.label || null,
      expires_at: new Date(result.browser.expiresAt).toISOString(),
    }, {
      'Set-Cookie': result.setCookie,
      'Referrer-Policy': 'no-referrer',
    });
  }

  async function handlePair(request) {
    if (request.method === 'GET') return handlePairGet(request);
    if (request.method === 'POST') return handlePairPost(request);
    return oauthError(405, 'invalid_request', 'GET or POST required for /oauth/pair.');
  }

  async function handlePairStartGet(request) {
    if (isPrefetchRequest(request)) {
      return errorPage(400, 'Pairing page not opened', 'Open this pairing page directly in your browser (prefetch requests are ignored).');
    }
    const peerKey = getPeerKey(request);
    const tooMany = limitedPage('pair_start', `peer:${peerKey}`, { lane: 'caller' }, 'Too many pairing requests reached this server; wait a minute and try again.');
    if (tooMany) return tooMany;
    const result = await pairing.openWebPairStartPage({ peerKey });
    if (!result.ok) {
      return errorPage(result.status || 400, result.title || 'Pairing refused', result.message);
    }
    const nonce = crypto.randomBytes(16).toString('base64');
    const html = pairing.renderWebPairStartPage(result.entry, nonce);
    return new Response(html, {
      status: 200,
      headers: {
        ...pageHeaders(nonce),
        'Set-Cookie': result.setCsrfCookie,
      },
    });
  }

  async function handlePairStartPost(request) {
    const peerKey = getPeerKey(request);
    const peer = `peer:${peerKey}`;
    const tooMany = limited('pair_start', peer, { lane: 'caller' });
    if (tooMany) return tooMany;
    if (!hasMediaType(request, 'application/json')) {
      return oauthError(400, 'invalid_request', 'Expected application/json from the pairing page.');
    }
    const rawBody = await readBody(request);
    if (rawBody === null) {
      return oauthError(413, 'invalid_request', 'Pairing request body is too large.');
    }
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return oauthError(400, 'invalid_request', 'Could not parse pairing submission.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return oauthError(400, 'invalid_request', 'Could not parse pairing submission.');
    }
    const result = await pairing.completeWebPairStart(request, rawBody, body);
    if (!result.ok) {
      return oauthError(result.status || 400, result.error || 'invalid_request', result.description);
    }
    return jsonResponse(200, {
      id: result.issued.id,
      url: result.issued.url,
      code: result.issued.code,
      label: result.issued.label || null,
      expires_at: new Date(result.issued.expiresAt).toISOString(),
    }, {
      'Referrer-Policy': 'no-referrer',
    });
  }

  async function handlePairStart(request) {
    if (request.method === 'GET') return handlePairStartGet(request);
    if (request.method === 'POST') return handlePairStartPost(request);
    return oauthError(405, 'invalid_request', 'GET or POST required for /oauth/pair/start.');
  }

  async function handleOwnerGet(request) {
    if (isPrefetchRequest(request)) {
      return errorPage(400, 'Page not opened', 'Open this page directly in your browser (prefetch requests are ignored).');
    }
    const auth = await pairing.authenticateBrowser(request);
    const peerKey = getPeerKey(request);
    const ownerTooManyMsg = 'Too many requests reached this page; wait a minute and try again.';
    const tooMany = auth.paired
      ? limitedPage('owner', `owner-get:paired:${auth.browser.id}`, { lane: 'owner' }, ownerTooManyMsg)
      : limitedPage('owner', `owner-get:peer:${peerKey}`, { lane: 'caller' }, ownerTooManyMsg);
    if (tooMany) return tooMany;
    const result = ownerPage.openOwnerPage();
    if (!result.ok) {
      return errorPage(result.status || 400, result.title || 'Request refused', result.message);
    }
    const nonce = crypto.randomBytes(16).toString('base64');
    const html = ownerPage.renderOwnerPage(result.entry, nonce);
    return new Response(html, {
      status: 200,
      headers: {
        ...pageHeaders(nonce),
        'Set-Cookie': result.setCsrfCookie,
      },
    });
  }

  async function parseOwnerJsonPost(request, { limitBeforeParse }) {
    if (request.method !== 'POST') {
      return { ok: false, response: oauthError(405, 'invalid_request', 'POST required for this management route.') };
    }
    if (limitBeforeParse) {
      const tooMany = await limitBeforeParse();
      if (tooMany) return { ok: false, response: tooMany };
    }
    if (!hasMediaType(request, 'application/json')) {
      return { ok: false, response: oauthError(400, 'invalid_request', 'Expected application/json from the management page.') };
    }
    const rawBody = await readBody(request);
    if (rawBody === null) {
      return { ok: false, response: oauthError(413, 'invalid_request', 'Request body is too large. Reload this page and try again.') };
    }
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return { ok: false, response: oauthError(400, 'invalid_request', 'Could not parse request submission. Reload this page and try again.') };
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { ok: false, response: oauthError(400, 'invalid_request', 'Could not parse request submission. Reload this page and try again.') };
    }
    return { ok: true, rawBody, body };
  }

  async function handleOwnerView(request) {
    const peerKey = getPeerKey(request);
    const parsed = await parseOwnerJsonPost(request, {
      limitBeforeParse: async () => {
        const auth = await pairing.authenticateBrowser(request);
        return auth.paired
          ? limited('owner', `owner-view:paired:${auth.browser.id}`, { lane: 'owner' })
          : limited('owner', `owner-view:peer:${peerKey}`, { lane: 'caller' });
      },
    });
    if (!parsed.ok) return parsed.response;
    const result = await ownerPage.completeOwnerView(request, parsed.rawBody, parsed.body);
    if (!result.ok) {
      return oauthError(result.status || 400, result.error || 'invalid_request', result.description);
    }
    return jsonResponse(200, result.data, {
      'Set-Cookie': result.setCsrfCookie,
      'Referrer-Policy': 'no-referrer',
    });
  }

  async function handleOwnerActionRoute(request, completeFn) {
    const peerKey = getPeerKey(request);
    const parsed = await parseOwnerJsonPost(request, { limitBeforeParse: null });
    if (!parsed.ok) {
      const tooMany = limited('owner', `owner-action:peer:${peerKey}`, { lane: 'caller' });
      return tooMany || parsed.response;
    }
    const liveSession = ownerPage.peekLiveActionSessionId(parsed.body.request_id);
    const tooMany = liveSession
      ? limited('owner', `owner-action:${liveSession}`, { lane: 'owner' })
      : limited('owner', `owner-action:peer:${peerKey}`, { lane: 'caller' });
    if (tooMany) return tooMany;
    const result = await completeFn(request, parsed.rawBody, parsed.body);
    if (!result.ok) {
      return oauthError(result.status || 400, result.error || 'invalid_request', result.description);
    }
    return jsonResponse(200, result.body, { 'Referrer-Policy': 'no-referrer' });
  }

  async function handleOwnerRevokeBrowser(request) {
    return handleOwnerActionRoute(request, ownerPage.completeRemoveBrowser);
  }

  async function handleOwnerRevokeGrant(request) {
    return handleOwnerActionRoute(request, ownerPage.completeEndApproval);
  }

  async function handleRegister(request) {
    if (request.method !== 'POST') {
      return oauthError(405, 'invalid_request', 'POST required for client registration.');
    }
    const peerKey = getPeerKey(request, { ipv6Prefix: 48 });
    const tooMany = limited('register', `peer:${peerKey}`, { lane: 'caller' });
    if (tooMany) return tooMany;
    if (!hasMediaType(request, 'application/json')) {
      return oauthError(400, 'invalid_client_metadata', 'Content-Type must be application/json.');
    }
    const text = await readBody(request);
    if (text === null) return oauthError(413, 'invalid_client_metadata', 'Registration body is too large.');
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return oauthError(400, 'invalid_client_metadata', 'Request body must be valid JSON.');
    }
    const result = await clients.registerDynamicClient(body, { callerKey: peerKey });
    if (!result.ok) {
      return oauthError(result.status || 400, result.error, result.description);
    }
    return jsonResponse(201, result.client);
  }

  async function handleAuthorizeGet(request) {
    if (isPrefetchRequest(request)) {
      return errorPage(400, 'Approval page not opened', 'Open this connection link directly in your browser (prefetch requests are ignored).');
    }
    const auth = await pairing.authenticateBrowser(request);
    const tooMany = auth.paired
      ? limitedPage('authorize', `paired:${auth.browser.id}`, { lane: 'owner' }, 'Too many connection requests reached this server; wait a minute and try again.')
      : limitedPage('authorize', `peer:${getPeerKey(request)}`, { lane: 'caller' }, 'Too many connection requests reached this server; wait a minute and try again.');
    if (tooMany) return tooMany;

    if (!auth.paired) {
      return new Response(pairing.renderUnpairedPage(), { status: 403, headers: pageHeaders(null) });
    }

    const url = new URL(request.url);
    const p = url.searchParams;
    const clientId = p.get('client_id') || '';
    const redirectUri = p.get('redirect_uri') || '';
    const state = p.get('state') || '';

    // Validate client_id and exact redirect_uri first (OAuth 2.1 security); then every other check.
    // Paired owner authorize uses reserved owner-lane CIMD fetch slots.
    const resolved = await clients.resolveClient(clientId, { ownerLane: true });
    if (!resolved.ok) {
      return errorPage(resolved.status || 400, 'This assistant cannot connect', resolved.description);
    }
    if (!clients.hasExactRedirectUri(resolved.client, redirectUri)) {
      return errorPage(400, 'This assistant cannot connect', 'redirect_uri is missing or does not exactly match any registered redirect URI.');
    }
    if (p.get('response_type') !== 'code') {
      return errorPage(400, 'Unsupported request', 'Only response_type=code is supported.');
    }
    const codeChallenge = p.get('code_challenge') || '';
    if (!codeChallenge || p.get('code_challenge_method') !== 'S256' || !isValidPkceChallenge(codeChallenge)) {
      return errorPage(400, 'Unsupported request', 'PKCE with code_challenge_method=S256 and a valid code_challenge is required.');
    }
    const rawResource = p.get('resource');
    let boundResource = expectedResource;
    if (rawResource !== null && rawResource !== '') {
      const norm = normalizeResourceUri(rawResource);
      if (!norm || norm !== expectedResource) {
        return errorPage(400, 'Wrong server', `The requested resource must be ${expectedResource}.`);
      }
      boundResource = norm;
    }
    const rawScope = (p.get('scope') || '').trim();
    const requestedScopes = rawScope ? [...new Set(rawScope.split(/\s+/).filter(Boolean))] : ['mcp'];
    if (!requestedScopes.every((s) => supportedScopes.has(s))) {
      return errorPage(400, 'Unsupported request', 'The requested level of access is not supported.');
    }
    if (!requestedScopes.includes('mcp')) requestedScopes.unshift('mcp');

    let counts;
    try {
      const rawCount = await toolCount();
      counts = typeof rawCount === 'object' && rawCount !== null
        ? {
            readCount: Number(rawCount.readCount || 0),
            writeCount: Number(rawCount.phase1WriteCount !== undefined ? rawCount.phase1WriteCount : (rawCount.writeCount || 0)),
            phase2WriteCount: Number(rawCount.phase2WriteCount || 0),
          }
        : { readCount: Number(rawCount || 0), writeCount: 0, phase2WriteCount: 0 };
    } catch {
      return errorPage(503, 'The notes server is not answering', 'The Tapestry instance did not list its tools; try again shortly.');
    }

    const offeredWrites = writesPhase === 'phase-2' ? 'phase-2' : (writesPhase === 'phase-1' ? 'phase-1' : 'off');
    let entry;
    try {
      entry = await consent.createPendingRequest({
        pairingId: auth.browser.id,
        clientId: resolved.client.client_id,
        clientName: resolved.client.client_name,
        cimdHost: resolved.client.cimd_host || null,
        redirectUri,
        state,
        scope: requestedScopes.join(' '),
        resource: boundResource,
        codeChallenge,
        toolCount: counts.readCount,
        writeToolCount: counts.writeCount,
        phase2WriteToolCount: counts.phase2WriteCount,
        offeredWrites,
        instanceOrigin,
      });
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return errorPage(503, 'Too many connection requests waiting', 'Too many connection requests are waiting on this server; try again in a few minutes.');
      }
      throw err;
    }

    const nonce = crypto.randomBytes(16).toString('base64');
    const html = renderConsentPage({ entry, issuer, instanceOrigin, nonce });
    const maxAge = Math.max(1, Math.ceil((entry.expiresAt - Date.now()) / 1000));
    const cookie = formatCsrfCookie(entry.requestId, entry.csrf, { maxAgeSec: maxAge, secure: secureCookie });
    return new Response(html, { status: 200, headers: { ...pageHeaders(nonce), 'Set-Cookie': cookie } });
  }

  async function handleAuthorizePost(request) {
    const auth = await pairing.authenticateBrowser(request);
    const tooMany = auth.paired
      ? limited('consent', `paired:${auth.browser.id}`, { lane: 'owner' })
      : limited('consent', `peer:${getPeerKey(request)}`, { lane: 'caller' });
    if (tooMany) return tooMany;
    if (!hasMediaType(request, 'application/json')) {
      return oauthError(400, 'invalid_request', 'Expected application/json from the consent page.');
    }
    const rawBody = await readBody(request);
    if (rawBody === null) return oauthError(413, 'invalid_request', 'Approval body is too large.');

    if (!auth.paired) {
      return oauthError(
        403,
        'access_denied',
        webPairing
          ? 'This browser is not paired with this server. Open /oauth/pair/start in this browser to pair it first.'
          : 'This browser is not paired with this server. Run `tapestry-mcp pair` on the machine running the server and open the one-time link in this browser.',
      );
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return oauthError(400, 'invalid_request', 'Could not parse authorization submission.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return oauthError(400, 'invalid_request', 'Could not parse authorization submission.');
    }
    const decision = typeof body.decision === 'string' ? body.decision : '';
    if (decision !== 'approve' && decision !== 'deny') {
      return oauthError(400, 'invalid_request', 'decision must be "approve" or "deny".');
    }

    const taken = await consent.takeForDecision(request, body, auth.browser);
    if (!taken.ok) return oauthError(taken.status, taken.error, taken.description);
    const { entry } = taken;

    if (decision === 'deny') {
      const redirectTo = buildRedirectUrl(entry.redirectUri, {
        error: 'access_denied',
        error_description: 'The user denied the authorization request.',
        state: entry.state,
        iss: issuer,
      });
      return jsonResponse(200, { redirect_to: redirectTo });
    }

    const verified = consent.verifyApproval(entry, rawBody, body, request.headers.get('authorization'));
    if (!verified.ok) return oauthError(verified.status, verified.error, verified.description);

    let approvedWrites = 'off';
    if (verified.approvedWrites === 'phase-2' && writesPhase === 'phase-2') {
      approvedWrites = 'phase-2';
    } else if (verified.approvedWrites === 'phase-1' && (writesPhase === 'phase-1' || writesPhase === 'phase-2')) {
      approvedWrites = 'phase-1';
    }
    const finalScopes = entry.scope.split(' ').filter((s) => s && s !== WRITE_PHASE_1_SCOPE && s !== WRITE_PHASE_2_SCOPE);
    if (approvedWrites === 'phase-1' || approvedWrites === 'phase-2') finalScopes.push(WRITE_PHASE_1_SCOPE);
    if (approvedWrites === 'phase-2') finalScopes.push(WRITE_PHASE_2_SCOPE);

    const code = await tokens.issueAuthorizationCode({
      clientId: entry.clientId,
      clientName: entry.clientName,
      redirectUri: entry.redirectUri,
      codeChallenge: entry.codeChallenge,
      scope: finalScopes.join(' '),
      writes: approvedWrites,
      resource: entry.resource,
      pubkey: verified.pubkey,
      pairingId: entry.pairingId,
    });
    await pairing.touchBrowser(auth.browser);
    return jsonResponse(200, { redirect_to: buildRedirectUrl(entry.redirectUri, { code, state: entry.state, iss: issuer }) });
  }

  async function handleToken(request) {
    if (request.method !== 'POST') {
      return oauthError(405, 'invalid_request', 'POST required for token endpoint.');
    }
    const peer = `peer:${getPeerKey(request)}`;
    if (!hasMediaType(request, 'application/x-www-form-urlencoded')) {
      const tooMany = limited('token', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(400, 'invalid_request', 'Token endpoint requires application/x-www-form-urlencoded.');
    }
    const text = await readBody(request);
    if (text === null) {
      const tooMany = limited('token', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(413, 'invalid_request', 'Token request body is too large.');
    }
    const params = new URLSearchParams(text);
    const grantType = params.get('grant_type') || '';

    // Owner lane isolation: live refresh tokens and live authorization codes use isolated per-grant/client buckets.
    let rateLimited = null;
    let peekedCode = null;
    let codeIsLive = false;
    if (grantType === 'refresh_token') {
      const liveGrantId = await tokens.findLiveRefreshGrantId(params.get('refresh_token') || '');
      rateLimited = liveGrantId
        ? limited('token', `grant:${liveGrantId}`, { lane: 'owner' })
        : limited('token', peer, { lane: 'caller' });
    } else if (grantType === 'authorization_code') {
      peekedCode = await tokens.peekAuthCode(params.get('code') || '');
      codeIsLive = Boolean(
        peekedCode
        && !peekedCode.used
        && !peekedCode.revoked
        && typeof peekedCode.expiresAt === 'number'
        && Number.isFinite(peekedCode.expiresAt)
        && Date.now() < peekedCode.expiresAt,
      );
      rateLimited = codeIsLive && peekedCode.clientId
        ? limited('token', `authcode:${peekedCode.clientId}`, { lane: 'owner' })
        : limited('token', peer, { lane: 'caller' });
    } else {
      rateLimited = limited('token', peer, { lane: 'caller' });
    }
    if (rateLimited) return rateLimited;

    if (grantType === 'authorization_code') {
      const code = params.get('code') || '';
      const redirectUri = params.get('redirect_uri') || '';
      const clientId = params.get('client_id') || '';
      const codeVerifier = params.get('code_verifier') || '';
      const resource = params.has('resource') ? params.get('resource') : undefined;

      // Check the authorization code BEFORE resolving client_id so unauthenticated callers with junk,
      // replayed, expired, or mismatched URL client_ids can never trigger outbound CIMD DNS/HTTPS fetches.
      if (!code || !redirectUri || !clientId || !codeVerifier) {
        return oauthError(400, 'invalid_request', 'code, redirect_uri, client_id and code_verifier are required.');
      }
      if (!peekedCode) {
        return oauthError(400, 'invalid_grant', 'Authorization code is invalid.');
      }
      if (!codeIsLive) {
        const res = await tokens.exchangeAuthorizationCode({
          code, redirectUri, clientId, codeVerifier, resource, client: null,
        });
        if (!res.ok) return oauthError(res.status, res.error, res.description);
        return jsonResponse(200, res.body);
      }

      let resolvedClient = null;
      if (clientId !== peekedCode.clientId) {
        // Never fetch an arbitrary attacker-supplied URL client_id on mismatch; for DCR IDs check local store only.
        if (!clientId.startsWith('https://') && !clientId.startsWith('http://')) {
          const localResolved = await clients.resolveClient(clientId);
          if (!localResolved.ok) {
            return oauthError(400, 'invalid_client', localResolved.description);
          }
          resolvedClient = localResolved.client;
        }
      } else {
        const resolved = await clients.resolveClient(peekedCode.clientId, { ownerLane: true });
        if (!resolved.ok) {
          const errCode = resolved.status === 503 ? 'temporarily_unavailable' : 'invalid_client';
          return oauthError(resolved.status || 400, errCode, resolved.description);
        }
        resolvedClient = resolved.client;
      }
      const res = await tokens.exchangeAuthorizationCode({
        code,
        redirectUri,
        clientId,
        codeVerifier,
        resource,
        client: resolvedClient,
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

    return oauthError(400, 'unsupported_grant_type', 'Unsupported grant_type.');
  }

  /**
   * RFC 7009 token revocation endpoint (`POST /oauth/revoke`).
   * Revokes the grant matching the submitted access or refresh token (honouring optional `token_type_hint` and
   * `client_id`). Always responds `200 OK` with an empty `no-store` body whether the token existed or not so unknown
   * or wrong-client tokens reveal nothing.
   */
  async function handleRevoke(request) {
    if (request.method !== 'POST') {
      return oauthError(405, 'invalid_request', 'POST required for revocation endpoint.');
    }
    const peer = `peer:${getPeerKey(request)}`;
    if (!hasMediaType(request, 'application/x-www-form-urlencoded')) {
      const tooMany = limited('revoke', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(400, 'invalid_request', 'Revocation endpoint requires application/x-www-form-urlencoded.');
    }
    const text = await readBody(request);
    if (text === null) {
      const tooMany = limited('revoke', peer, { lane: 'caller' });
      if (tooMany) return tooMany;
      return oauthError(413, 'invalid_request', 'Revocation request body is too large.');
    }
    const params = new URLSearchParams(text);
    const token = params.get('token') || '';
    const tokenTypeHint = params.get('token_type_hint') || null;
    const clientId = params.get('client_id') || null;

    const existingGrant = token && typeof tokens.findGrantForToken === 'function'
      ? await tokens.findGrantForToken(token, tokenTypeHint)
      : null;
    const rateLimited = existingGrant && !existingGrant.revoked
      ? limited('revoke', `grant:${existingGrant.id}`, { lane: 'owner' })
      : limited('revoke', peer, { lane: 'caller' });
    if (rateLimited) return rateLimited;

    if (!token) {
      return oauthError(400, 'invalid_request', 'token is required.');
    }
    if (typeof tokens.revokeToken === 'function') {
      await tokens.revokeToken({ token, tokenTypeHint, clientId });
    }
    return new Response(null, { status: 200, headers: NO_STORE_HEADERS });
  }

  /**
   * Handle /oauth/* routes, or return null when the path is not an OAuth route.
   */
  async function handleOAuthRequest(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/oauth/pair') return handlePair(request);
    if (webPairing && pathname === '/oauth/pair/start') return handlePairStart(request);
    if (ownerPage) {
      if (pathname === '/oauth/owner') {
        if (request.method === 'GET') return handleOwnerGet(request);
        return oauthError(405, 'invalid_request', 'GET required for /oauth/owner.');
      }
      if (pathname === '/oauth/owner/view') return handleOwnerView(request);
      if (pathname === '/oauth/owner/revoke-browser') return handleOwnerRevokeBrowser(request);
      if (pathname === '/oauth/owner/revoke-grant') return handleOwnerRevokeGrant(request);
    }
    if (pathname === '/oauth/register') return handleRegister(request);
    if (pathname === '/oauth/authorize') {
      if (request.method === 'GET') return handleAuthorizeGet(request);
      if (request.method === 'POST') return handleAuthorizePost(request);
      return oauthError(405, 'invalid_request', 'GET or POST required for /oauth/authorize.');
    }
    if (pathname === '/oauth/token') return handleToken(request);
    if (pathname === '/oauth/revoke') return handleRevoke(request);
    return null;
  }

  return { handleOAuthRequest };
}
