/**
 * Streamable HTTP transport for the Tapestry MCP server (Story mcp-server #3, ADR mcp-server/0003).
 *
 * Mounts:
 * - RFC 9728 Protected Resource Metadata (/.well-known/oauth-protected-resource/mcp and root fallback)
 * - RFC 8414 Authorization Server Metadata (/.well-known/oauth-authorization-server)
 * - Embedded OAuth 2.1 Authorization Server (/oauth/register, /oauth/authorize, /oauth/token) with a
 *   NIP-98 signed consent bound to this server, this request, the client and the redirect URI
 * - Bearer-protected MCP Streamable HTTP endpoint at /mcp via createMcpHandler (@modelcontextprotocol/server)
 *   adapted to node:http with toNodeHandler (@modelcontextprotocol/node)
 *
 * Imports nothing from other transports. Client Bearer tokens are verified only at /mcp and are never
 * forwarded to the Tapestry instance (no token passthrough). A request to /mcp that carries an Origin other than this
 * server's own is refused (MCP transport rule against DNS rebinding and cross-site calls); clients that send no Origin
 * (servers, CLIs) are unaffected. Every POST body is capped, a body declared over the cap is read and thrown away
 * before it is refused (Story mcp-server #6), and the unauthenticated OAuth routes are rate limited (oauth/limits.js).
 */

import http from 'node:http';
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  createMcpHandler,
  requireBearerAuth,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
} from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { brainAddressOf } from './brain-address.js';
import { createTapestryMcpFactory } from './server.js';
import { createHttpFirmwareGuard } from './firmware-guard.js';
import { verifyAdminWriteRole } from './caller-role.js';
import { loadHttpConfig, resolveStorePath } from './http-config.js';
import { FileOAuthStore, assertOAuthStore } from './oauth/store.js';
import { FileWriteAuditLog, assertWriteAuditLog, writeAuditFileFor } from './oauth/write-audit.js';
import {
  createRateLimiter,
  createSlidingWindowLimiter,
  drainOversizedBody,
  extractPeerKey,
  MAX_MCP_BODY_BYTES,
} from './oauth/limits.js';
import { mapOperationsToTools } from './mapping.js';
import { httpAllowedWritesForPhase } from './phases.js';
import { handleMetadataRequest, protectedResourceMetadataUrl } from './oauth/metadata.js';
import { createClientRegistry } from './oauth/clients.js';
import { createConsentManager } from './oauth/consent.js';
import { createPairingService } from './oauth/pairing.js';
import { createLiveOwnerView } from './oauth/owner-view.js';
import { createNostrOwnerAuth } from './oauth/owner-auth.js';
import { createOwnerPageService } from './oauth/owner-page.js';
import { createTokenService } from './oauth/tokens.js';
import { createOAuthRouter } from './oauth/router.js';

const LOOPBACK_TUNNEL_HEADERS = new Set([
  'cf-connecting-ip',
  'cf-ray',
  'cf-visitor',
  'true-client-ip',
  'fly-client-ip',
  'fastly-client-ip',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-forwarded-server',
  'x-real-ip',
  'forwarded',
  'via',
]);

function isLoopbackUrlOrigin(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  let u;
  try { u = new URL(raw.trim()); } catch { return false; }
  return (u.protocol === 'http:' || u.protocol === 'https:') && isLoopbackBindHost(u.hostname);
}

/**
 * Refuse requests that arrive at a loopback-only server carrying tunnel/proxy forwarding headers or a non-loopback
 * Origin or Referer (ADR mcp-server/0006). Prevents a Host-rewriting tunnel from bypassing the public-URL
 * redirect allowlist.
 */
function loopbackTunnelGuard(request) {
  for (const [name] of request.headers.entries()) {
    const lower = name.toLowerCase();
    if (LOOPBACK_TUNNEL_HEADERS.has(lower) || lower.startsWith('ngrok-')) {
      return new Response(JSON.stringify({
        error: 'access_denied',
        error_description: 'Forwarded tunnel requests are refused on a loopback server. Set TAPESTRY_MCP_PUBLIC_URL and TAPESTRY_MCP_ALLOWED_REDIRECT_URIS to serve behind a tunnel.',
      }), { status: 403, headers: { 'Content-Type': 'application/json' } });
    }
  }
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== '' && !isLoopbackUrlOrigin(origin)) {
    return new Response(JSON.stringify({
      error: 'access_denied',
      error_description: 'Non-loopback Origin is refused on a loopback server.',
    }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  }
  const referer = request.headers.get('referer');
  if (referer !== null && referer !== '' && !isLoopbackUrlOrigin(referer)) {
    return new Response(JSON.stringify({
      error: 'access_denied',
      error_description: 'Non-loopback Referer is refused on a loopback server.',
    }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  }
  return null;
}

function isLoopbackBindHost(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

/**
 * The JSON-RPC ids of the tool calls in `rawBody` (one message or a batch) whose arguments hold an own `__proto__`
 * key. The MCP handler drops that key while it reads the message, so it is looked for in the body itself, and kept by
 * the call's id: another call of the same batch, to the same tool or not, keeps its own answer.
 */
function protoArgRequestIds(rawBody) {
  const ids = new Set();
  let parsed;
  try { parsed = JSON.parse(rawBody); } catch { return ids; } // the MCP handler answers a body that isn't JSON
  for (const msg of Array.isArray(parsed) ? parsed : [parsed]) {
    if (!msg || msg.method !== 'tools/call' || !msg.params || typeof msg.params !== 'object') continue;
    const args = msg.params.arguments;
    if (args && typeof args === 'object' && !Array.isArray(args) && Object.prototype.hasOwnProperty.call(args, '__proto__')) {
      ids.add(msg.id);
    }
  }
  return ids;
}

function formatHostForUrl(host) {
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
}

/**
 * Resolve allowed consent pubkeys (ADR mcp-server/0003 Decision 3) and verify that when HTTP writing is enabled,
 * the instance names this server's caller as an admin held by the owner's protected-concept guard
 * (`src/operations/protected.js`: `owner`, `local`, unknown roles, or an unreachable instance are refused).
 * With writing off, startup behaves as before.
 */
async function resolveStartupAccess(client, configuredPubkeys, writesPhase) {
  let opsData = null;
  if (writesPhase !== 'off') {
    const check = await verifyAdminWriteRole(client);
    if (!check.ok) {
      if (check.code === 'caller-role-not-allowed') {
        throw new Error(
          `HTTP writing (${writesPhase}) requires an admin agent key so the owner's protected concepts remain enforced; `
          + `this instance identified the caller as '${check.role}'. Configure an admin key (and TAPESTRY_MCP_ALLOWED_PUBKEYS) before enabling HTTP writes.`,
        );
      }
      throw new Error(
        `HTTP writing (${writesPhase}) requires verifying the instance caller role at startup, but ${client.origin} did not answer: ${check.detail}`,
      );
    }
    opsData = check.opsData;
  } else if (!(configuredPubkeys && configuredPubkeys.size > 0)) {
    opsData = await client.fetchOperations();
  }
  const caller = opsData && opsData.caller ? opsData.caller : null;
  if (configuredPubkeys && configuredPubkeys.size > 0) {
    return configuredPubkeys;
  }
  if (caller && caller.role === 'owner' && typeof caller.pubkey === 'string' && /^[0-9a-f]{64}$/i.test(caller.pubkey)) {
    return new Set([caller.pubkey.toLowerCase()]);
  }
  const role = caller && caller.role ? caller.role : 'unknown';
  throw new Error(
    `HTTP mode requires TAPESTRY_MCP_ALLOWED_PUBKEYS when signed in to the instance as '${role}' (not 'owner'). `
    + 'Set TAPESTRY_MCP_ALLOWED_PUBKEYS to a comma-separated list of owner hex pubkeys or npubs.',
  );
}

/**
 * Start the HTTP transport. `brainAddress` is what the instructions call the brain's address, for a caller that knows
 * it; without it they show the instance's host, or none when the server's public URL is on another machine.
 */
export async function startHttpServer({
  client,
  config,
  http: httpCfg = loadHttpConfig(config.env, config.httpArgs),
  brainAddress = brainAddressOf(client.origin, { publicUrl: httpCfg.publicUrl }),
  store: customStore,
  writeAudit: customWriteAudit,
  onWarning = (msg) => process.stderr.write(`${msg}\n`),
  onError = (err) => process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`),
}) {
  const allowedPubkeys = await resolveStartupAccess(client, httpCfg.allowedPubkeys, config.policy.writes);

  // The same path `tapestry-mcp grants` reads (http-config.js resolveStorePath).
  const storePath = httpCfg.storePath || resolveStorePath(config.env);
  const store = assertOAuthStore(customStore || new FileOAuthStore(storePath, httpCfg.storeLimits || {}));
  const auditPath = httpCfg.writeAuditLogPath || writeAuditFileFor(storePath);
  const writeAudit = assertWriteAuditLog(customWriteAudit || new FileWriteAuditLog(auditPath));
  const writeLimiter = createSlidingWindowLimiter({ write: httpCfg.writeRateLimit });

  // The consent page states how many tools the approval reaches; the count is the instance's own list, re-read at
  // most every 30 seconds. Splits reading tools from optional phase-1 write tools.
  let toolCountCache = null;
  const toolCount = async () => {
    if (toolCountCache && toolCountCache.at > Date.now() - 30000) return toolCountCache.counts;
    const data = await client.fetchOperations();
    const readOnlyPolicy = { writes: 'off', allowedWrites: new Set(), disallowedInputs: {}, defaults: config.policy.defaults };
    const readCount = mapOperationsToTools(data.operations, readOnlyPolicy).tools.length;
    const p1Allowed = config.policy.writes === 'phase-1' || config.policy.writes === 'phase-2'
      ? new Set([...httpAllowedWritesForPhase('phase-1')].filter((op) => config.policy.allowedWrites.has(op)))
      : new Set();
    const p1Total = mapOperationsToTools(data.operations, { writes: 'phase-1', allowedWrites: p1Allowed, disallowedInputs: {}, defaults: config.policy.defaults }).tools.length;
    const totalCount = mapOperationsToTools(data.operations, config.policy).tools.length;
    const phase1WriteCount = Math.max(0, p1Total - readCount);
    const phase2WriteCount = Math.max(0, totalCount - p1Total);
    const counts = {
      readCount,
      writeCount: phase1WriteCount,
      phase1WriteCount,
      phase2WriteCount,
      totalCount,
    };
    toolCountCache = { counts, at: Date.now() };
    return counts;
  };

  const authStorage = new AsyncLocalStorage();
  const rawProtoStorage = new AsyncLocalStorage();
  const factory = createTapestryMcpFactory({
    client,
    config,
    brainAddress,
    getAuth: () => authStorage.getStore() || null,
    requireAuth: true,
    writeAudit,
    writeLimiter,
    firmwareGuard: createHttpFirmwareGuard({ client }),
    verifyWriteCallerRole: () => verifyAdminWriteRole(client),
    hasRawProtoArg: (requestId) => rawProtoStorage.getStore().has(requestId),
    onWarning,
    onError,
  });
  const mcpHandler = createMcpHandler(factory, { onerror: onError });

  let fetchDispatcher = null;
  const peerStorage = new AsyncLocalStorage();
  const nodeHandler = toNodeHandler({
    fetch: (request, opts) => fetchDispatcher(request, opts),
  }, { onerror: onError, maxRequestBodySize: MAX_MCP_BODY_BYTES });

  const server = http.createServer((req, res) => {
    const remoteAddress = (req.socket && req.socket.remoteAddress) || 'unknown';
    // A body declared over the cap is read and thrown away first, so the adapter's 413 isn't lost to a reset.
    drainOversizedBody(req, () => {
      peerStorage.run(remoteAddress, () => {
        void nodeHandler(req, res);
      });
    });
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
  await store.setIssuer(publicOrigin, { pairLinkTtlSec: httpCfg.pairLinkTtlSec });

  const publicHostname = new URL(publicOrigin).hostname;
  const publicIsLoopback = isLoopbackBindHost(publicHostname);
  if (isLoopbackBindHost(httpCfg.host) && !publicIsLoopback && !httpCfg.clientIpProxy) {
    onWarning(
      `tapestry-mcp: serving public URL ${publicOrigin} on loopback without TAPESTRY_MCP_CLIENT_IP_HEADER; `
      + 'unauthenticated /oauth/register callers behind a proxy share one rate-limit bucket. '
      + 'Set TAPESTRY_MCP_TRUSTED_PROXY and TAPESTRY_MCP_CLIENT_IP_HEADER (for example 127.0.0.1,::1 with X-Forwarded-For or CF-Connecting-IP) to isolate callers by proxy-set IP.',
    );
  }
  if (httpCfg.ownerPage && !httpCfg.clientIpProxy) {
    onWarning(
      'tapestry-mcp: TAPESTRY_MCP_OWNER_PAGE=on without a named trusted proxy (TAPESTRY_MCP_TRUSTED_PROXY and TAPESTRY_MCP_CLIENT_IP_HEADER); '
      + 'unpaired callers share the owner page view allowance. Name a trusted proxy before running the owner page on a hosted brain.',
    );
  }
  const allowedHostnames = isLoopbackBindHost(httpCfg.host) && publicIsLoopback
    ? [...new Set([publicHostname, ...localhostAllowedHostnames()])]
    : [publicHostname];

  const clients = createClientRegistry({
    store,
    allowLoopbackClientMetadata: httpCfg.allowLoopbackClientMetadata,
    allowedRedirects: httpCfg.allowedRedirects || null,
    onWarning,
  });
  const consent = createConsentManager({
    store,
    allowedPubkeys,
    issuer: publicOrigin,
    challengeTtlMs: httpCfg.challengeTtlSec * 1000,
  });
  const pairing = createPairingService({
    store,
    issuer: publicOrigin,
    instanceOrigin: client.origin,
    allowedPubkeys,
    browserTtlSec: httpCfg.pairBrowserTtlSec,
    pairLinkTtlSec: httpCfg.pairLinkTtlSec,
    challengeTtlMs: httpCfg.challengeTtlSec * 1000,
    webPairing: httpCfg.webPairing,
    ownerPage: httpCfg.ownerPage,
  });
  const ownerPage = httpCfg.ownerPage
    ? createOwnerPageService({
        ownerView: createLiveOwnerView({ store, writeAudit }),
        ownerAuth: createNostrOwnerAuth({ allowedPubkeys }),
        issuer: publicOrigin,
        instanceOrigin: client.origin,
        challengeTtlMs: httpCfg.challengeTtlSec * 1000,
      })
    : null;
  const tokens = createTokenService({
    store,
    issuer: publicOrigin,
    canonicalResource,
    allowedPubkeys,
    accessTokenTtlSec: httpCfg.accessTokenTtlSec,
    refreshTokenTtlSec: httpCfg.refreshTokenTtlSec,
    maxGrantAgeSec: httpCfg.maxGrantAgeSec,
    authCodeTtlSec: httpCfg.authCodeTtlSec,
  });
  const oauthRouter = createOAuthRouter({
    issuer: publicOrigin,
    canonicalResource,
    instanceOrigin: client.origin,
    clients,
    consent,
    pairing,
    ownerPage,
    tokens,
    limiter: createRateLimiter(httpCfg.rateLimits || undefined),
    toolCount,
    writesPhase: config.policy.writes,
    webPairing: httpCfg.webPairing,
    getPeerKey: (request, opts) => extractPeerKey(request, peerStorage.getStore(), httpCfg.clientIpProxy || httpCfg.clientIpHeader, opts),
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

    if (publicIsLoopback) {
      const tunnelRejected = loopbackTunnelGuard(request);
      if (tunnelRejected) return tunnelRejected;
    }

    const metadataRes = handleMetadataRequest(request, publicOrigin, { writesPhase: config.policy.writes });
    if (metadataRes) return metadataRes;

    const oauthRes = await oauthRouter.handleOAuthRequest(request);
    if (oauthRes) return oauthRes;

    const { pathname } = new URL(request.url);
    if (pathname === '/mcp') {
      const origin = request.headers.get('origin');
      if (origin && origin !== publicOrigin) {
        return new Response(JSON.stringify({ error: 'forbidden', error_description: 'Cross-origin requests to /mcp are refused.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const auth = await bearerGate(request);
      if (auth instanceof Response) return auth;
      let forwarded = request;
      let protoArgIds = new Set();
      if (request.method === 'POST') {
        const rawBody = await request.text();
        forwarded = new Request(request.url, {
          method: request.method,
          headers: request.headers,
          body: rawBody,
        });
        protoArgIds = protoArgRequestIds(rawBody);
      }
      return authStorage.run(auth, () => rawProtoStorage.run(protoArgIds, () => mcpHandler.fetch(forwarded, { authInfo: auth })));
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
