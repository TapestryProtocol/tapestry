/**
 * Streamable HTTP transport for the Tapestry MCP server (Story mcp-server #3, ADR mcp-server/0003).
 *
 * Mounts:
 * - RFC 9728 Protected Resource Metadata (/.well-known/oauth-protected-resource/mcp and root fallback)
 * - RFC 8414 Authorization Server Metadata (/.well-known/oauth-authorization-server)
 * - Embedded OAuth 2.1 Authorization Server (/oauth/register, /oauth/authorize, /oauth/token) with
 *   NIP-07 kind 22242 consent over one-time challenges
 * - Bearer-protected MCP Streamable HTTP endpoint at /mcp via createMcpHandler (@modelcontextprotocol/server)
 *   adapted to node:http with toNodeHandler (@modelcontextprotocol/node)
 *
 * Imports nothing from other transports. Client Bearer tokens are verified only at /mcp and are never
 * forwarded to the Tapestry instance (no token passthrough).
 */

import http from 'node:http';
import path from 'node:path';
import {
  createMcpHandler,
  requireBearerAuth,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
} from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createTapestryMcpFactory } from './server.js';
import { loadHttpConfig } from './http-config.js';
import { FileOAuthStore } from './oauth/store.js';
import { handleMetadataRequest, protectedResourceMetadataUrl } from './oauth/metadata.js';
import { createClientRegistry } from './oauth/clients.js';
import { createConsentManager } from './oauth/consent.js';
import { createTokenService } from './oauth/tokens.js';
import { createOAuthRouter } from './oauth/router.js';

function isLoopbackBindHost(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

function formatHostForUrl(host) {
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
}

/**
 * Resolve allowed consent pubkeys (ADR mcp-server/0003 Decision 3):
 * - Use TAPESTRY_MCP_ALLOWED_PUBKEYS when configured.
 * - Otherwise fetch GET /api/tapestry/operations and admit caller.pubkey ONLY when caller.role === 'owner'.
 * - Fail fast when running with an admin key and no TAPESTRY_MCP_ALLOWED_PUBKEYS.
 */
async function resolveAllowedPubkeys(client, configuredPubkeys) {
  if (configuredPubkeys && configuredPubkeys.size > 0) {
    return configuredPubkeys;
  }
  const data = await client.fetchOperations();
  const caller = data && data.caller ? data.caller : null;
  if (caller && caller.role === 'owner' && typeof caller.pubkey === 'string' && /^[0-9a-f]{64}$/i.test(caller.pubkey)) {
    return new Set([caller.pubkey.toLowerCase()]);
  }
  const role = caller && caller.role ? caller.role : 'unknown';
  throw new Error(
    `HTTP mode requires TAPESTRY_MCP_ALLOWED_PUBKEYS when signed in to the instance as '${role}' (not 'owner'). `
    + 'Set TAPESTRY_MCP_ALLOWED_PUBKEYS to a comma-separated list of owner hex pubkeys or npubs.',
  );
}

export async function startHttpServer({
  client,
  config,
  http: httpCfg = loadHttpConfig(config.env, config.httpArgs),
  store: customStore,
  onWarning = (msg) => process.stderr.write(`${msg}\n`),
  onError = (err) => process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`),
}) {
  const allowedPubkeys = await resolveAllowedPubkeys(client, httpCfg.allowedPubkeys);

  const storePath = httpCfg.storePath || path.join(client.home, 'mcp-oauth.json');
  const store = customStore || new FileOAuthStore(storePath);

  const factory = createTapestryMcpFactory({ client, config, onWarning });
  const mcpHandler = createMcpHandler(factory, { onerror: onError });

  let fetchDispatcher = null;
  const nodeHandler = toNodeHandler({
    fetch: (request, opts) => fetchDispatcher(request, opts),
  }, { onerror: onError });

  const server = http.createServer((req, res) => {
    void nodeHandler(req, res);
  });

  await new Promise((resolve, reject) => {
    const onErr = (err) => { server.off('listening', onListen); reject(err); };
    const onListen = () => { server.off('error', onErr); resolve(); };
    server.once('error', onErr);
    server.once('listening', onListen);
    server.listen(httpCfg.port, httpCfg.host);
  });

  const addr = server.address();
  const boundPort = typeof addr === 'object' && addr ? addr.port : httpCfg.port;
  const publicOrigin = httpCfg.publicUrl
    ? httpCfg.publicUrl
    : `http://${formatHostForUrl(httpCfg.host)}:${boundPort}`;
  const canonicalResource = `${publicOrigin}/mcp`;
  const prmUrl = protectedResourceMetadataUrl(publicOrigin);

  const publicHostname = new URL(publicOrigin).hostname;
  const allowedHostnames = isLoopbackBindHost(httpCfg.host) && isLoopbackBindHost(publicHostname)
    ? [...new Set([publicHostname, ...localhostAllowedHostnames()])]
    : [publicHostname];

  const clients = createClientRegistry({
    store,
    allowLoopbackClientMetadata: httpCfg.allowLoopbackClientMetadata,
  });
  const consent = createConsentManager({
    store,
    allowedPubkeys,
    challengeTtlMs: httpCfg.challengeTtlSec * 1000,
  });
  const tokens = createTokenService({
    store,
    issuer: publicOrigin,
    canonicalResource,
    accessTokenTtlSec: httpCfg.accessTokenTtlSec,
    refreshTokenTtlSec: httpCfg.refreshTokenTtlSec,
    authCodeTtlSec: httpCfg.authCodeTtlSec,
  });
  const oauthRouter = createOAuthRouter({
    issuer: publicOrigin,
    canonicalResource,
    instanceOrigin: client.origin,
    clients,
    consent,
    tokens,
  });

  // Audience verification is enforced inside tokens.verifyAccessToken (verifyTokenAudience).
  const bearerGate = requireBearerAuth({
    verifier: { verifyAccessToken: (token) => tokens.verifyAccessToken(token) },
    requiredScopes: ['mcp'],
    resourceMetadataUrl: prmUrl,
  });

  fetchDispatcher = async (request) => {
    const hostRejected = hostHeaderValidationResponse(request, allowedHostnames);
    if (hostRejected) return hostRejected;

    const metadataRes = handleMetadataRequest(request, publicOrigin);
    if (metadataRes) return metadataRes;

    const oauthRes = await oauthRouter.handleOAuthRequest(request);
    if (oauthRes) return oauthRes;

    const { pathname } = new URL(request.url);
    if (pathname === '/mcp') {
      const auth = await bearerGate(request);
      if (auth instanceof Response) return auth;
      return mcpHandler.fetch(request, { authInfo: auth });
    }

    return new Response(JSON.stringify({ error: 'not_found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const close = async () => {
    await mcpHandler.close().catch(() => {});
    await new Promise((resolve) => server.close(() => resolve()));
  };

  return {
    server,
    origin: publicOrigin,
    mcpUrl: canonicalResource,
    storePath,
    close,
  };
}
