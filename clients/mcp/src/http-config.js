/**
 * The Streamable HTTP transport's settings (ADR mcp-server/0003): `--host`, `--port`, `--public-url`, and
 * `TAPESTRY_MCP_HOST`, `TAPESTRY_MCP_PORT`, `TAPESTRY_MCP_PUBLIC_URL`, `TAPESTRY_MCP_ALLOWED_PUBKEYS`,
 * `TAPESTRY_MCP_OAUTH_STORE`, the `TAPESTRY_MCP_*_TTL_SEC` overrides, `TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA`,
 * `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` (required when the public URL is not loopback), `TAPESTRY_MCP_RATE_LIMITS`
 * and the `TAPESTRY_MCP_MAX_*` store caps.
 * Kept apart from `config.js` so the transport and its settings are replaced together.
 */

import { createRequire } from 'node:module';
import path from 'node:path';
import { parseRedirectAllowlist } from './oauth/redirects.js';
import {
  ALLOWED_CLIENT_IP_HEADERS,
  SINGLE_VALUE_CLIENT_IP_HEADERS,
  DEFAULT_RATE_LIMITS,
  LIMITED_ROUTES,
  parseTrustedProxies,
} from './oauth/limits.js';
import { DEFAULT_LIMITS } from './oauth/store.js';
import { DEFAULT_PAIR_LINK_TTL_SEC, MAX_PAIR_LINK_TTL_SEC, DEFAULT_PAIR_BROWSER_TTL_SEC } from './oauth/pairing.js';
import { DEFAULT_MAX_GRANT_AGE_SEC } from './oauth/tokens.js';
import { writeAuditFileFor } from './oauth/write-audit.js';

export const DEFAULT_WRITE_RATE_LIMIT = 30;

const cliRequire = createRequire(new URL('../../cli/package.json', import.meta.url));
const nip19 = cliRequire('nostr-tools/nip19');
const cliIdentity = cliRequire('./src/identity.js');

const HEX64 = /^[0-9a-f]{64}$/i;

function isLoopbackHost(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

function parseBool(raw, defaultValue = false) {
  if (raw === undefined || raw === null || raw === '') return defaultValue;
  const v = String(raw).trim().toLowerCase();
  if (v === '1' || v === 'true' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'no') return false;
  throw new Error(`Invalid boolean value '${raw}'.`);
}

function parseOnOff(raw, name, defaultValue = false) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue;
  const v = String(raw).trim().toLowerCase();
  if (v === 'on') return true;
  if (v === 'off') return false;
  throw new Error(`${name} must be 'off' or 'on'; got '${raw}'.`);
}

export function parsePositiveSeconds(raw, name, defaultValue, { max } = {}) {
  if (raw === undefined || raw === null || raw === '') return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${name} must be a positive number of seconds; got '${raw}'.`);
  }
  if (typeof max === 'number' && n > max) {
    throw new Error(`${name} must be at most ${max} seconds; got '${raw}'.`);
  }
  return n;
}

function parsePort(raw, defaultValue) {
  if (raw === undefined || raw === null || raw === '') return defaultValue;
  if (!/^\d+$/.test(String(raw).trim())) {
    throw new Error(`TAPESTRY_MCP_PORT must be an integer between 0 and 65535; got '${raw}'.`);
  }
  const n = Number(String(raw).trim());
  if (!Number.isInteger(n) || n < 0 || n > 65535) {
    throw new Error(`TAPESTRY_MCP_PORT must be an integer between 0 and 65535; got '${raw}'.`);
  }
  return n;
}

export function parsePublicUrl(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    throw new Error(`TAPESTRY_MCP_PUBLIC_URL must be a valid URL; got '${raw}'.`);
  }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLoopbackHost(u.hostname))) {
    throw new Error(`TAPESTRY_MCP_PUBLIC_URL must use https:// (http:// is allowed only for loopback); got '${raw}'.`);
  }
  if ((u.pathname && u.pathname !== '/') || u.search || u.hash) {
    throw new Error(`TAPESTRY_MCP_PUBLIC_URL must be an origin without path, query or fragment; got '${raw}'.`);
  }
  return u.origin;
}

function parsePositiveInt(raw, name, defaultValue) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue;
  if (!/^\d+$/.test(String(raw).trim()) || Number(raw) < 1) {
    throw new Error(`${name} must be a whole number of at least 1; got '${raw}'.`);
  }
  return Number(String(raw).trim());
}

function parseRateLimits(raw) {
  const out = { ...DEFAULT_RATE_LIMITS };
  if (raw === undefined || raw === null || String(raw).trim() === '') return Object.freeze(out);
  for (const item of String(raw).split(',').map((s) => s.trim()).filter(Boolean)) {
    const [route, value] = item.split('=').map((s) => s.trim());
    if (!LIMITED_ROUTES.includes(route)) {
      throw new Error(`TAPESTRY_MCP_RATE_LIMITS: unknown route '${route}'; routes are ${LIMITED_ROUTES.join(', ')}.`);
    }
    out[route] = parsePositiveInt(value, `TAPESTRY_MCP_RATE_LIMITS ${route}`, null);
  }
  return Object.freeze(out);
}

/** Where the OAuth store lives: `TAPESTRY_MCP_OAUTH_STORE`, else `mcp-oauth.json` in the CLI's home. */
export function resolveStorePath(env = process.env) {
  const configured = env.TAPESTRY_MCP_OAUTH_STORE && env.TAPESTRY_MCP_OAUTH_STORE.trim();
  return configured || path.join(cliIdentity.homeDir(env), 'mcp-oauth.json');
}

/** Where the HTTP write audit log lives: `TAPESTRY_MCP_WRITE_AUDIT_LOG`, else `<store>.writes.jsonl`. */
export function resolveWriteAuditPath(env = process.env) {
  const configured = env.TAPESTRY_MCP_WRITE_AUDIT_LOG && env.TAPESTRY_MCP_WRITE_AUDIT_LOG.trim();
  return configured || writeAuditFileFor(resolveStorePath(env));
}

function parseAllowedPubkeys(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const entries = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
  if (entries.length === 0) return null;
  const out = new Set();
  for (const item of entries) {
    if (item.startsWith('npub1')) {
      let decoded;
      try { decoded = nip19.decode(item); } catch { decoded = null; }
      if (!decoded || decoded.type !== 'npub' || typeof decoded.data !== 'string' || !HEX64.test(decoded.data)) {
        throw new Error(`TAPESTRY_MCP_ALLOWED_PUBKEYS contains an invalid npub: '${item}'.`);
      }
      out.add(decoded.data.toLowerCase());
    } else if (HEX64.test(item)) {
      out.add(item.toLowerCase());
    } else {
      throw new Error(`TAPESTRY_MCP_ALLOWED_PUBKEYS must contain 64-char hex pubkeys or npub1… values; invalid entry '${item}'.`);
    }
  }
  return out;
}

/**
 * Read and check the HTTP transport's settings. `httpArgs` holds the command line's `--host`, `--port` and
 * `--public-url` (each undefined when not given), which win over the environment. Throws a plain error naming the
 * setting at fault.
 */
/**
 * Parse and validate `TAPESTRY_MCP_CLIENT_IP_HEADER` and `TAPESTRY_MCP_TRUSTED_PROXY`.
 * - Neither set: returns `{ clientIpHeader: null, clientIpProxy: null }` (never trusts any forwarded header).
 * - `TAPESTRY_MCP_TRUSTED_PROXY` without `TAPESTRY_MCP_CLIENT_IP_HEADER`: refused.
 * - `X-Forwarded-For` without `TAPESTRY_MCP_TRUSTED_PROXY`: refused (ADR mcp-server/0006 Amendment 1).
 * - Single-value headers without `TAPESTRY_MCP_TRUSTED_PROXY`: require a loopback bind host and trust loopback only.
 * - Any allowed header paired with `TAPESTRY_MCP_TRUSTED_PROXY`: requires a non-loopback `https://` public URL and
 *   reads the header only on connections arriving from the named trusted proxy address(es)/CIDR(s).
 */
function parseClientIpProxy(rawHeader, rawTrustedProxy, { publicIsLoopback, hostIsLoopback }) {
  const hasHeader = rawHeader !== undefined && rawHeader !== null && String(rawHeader).trim() !== '';
  const hasProxy = rawTrustedProxy !== undefined && rawTrustedProxy !== null && String(rawTrustedProxy).trim() !== '';
  if (!hasHeader && !hasProxy) return { clientIpHeader: null, clientIpProxy: null };
  if (hasProxy && !hasHeader) {
    throw new Error('TAPESTRY_MCP_TRUSTED_PROXY requires TAPESTRY_MCP_CLIENT_IP_HEADER naming the header that proxy sets.');
  }
  const name = String(rawHeader).trim();
  if (!/^[A-Za-z][A-Za-z0-9-]{0,63}$/.test(name)) {
    throw new Error(`TAPESTRY_MCP_CLIENT_IP_HEADER must be a valid HTTP header name; got '${rawHeader}'.`);
  }
  if (publicIsLoopback) {
    throw new Error(
      'TAPESTRY_MCP_CLIENT_IP_HEADER is allowed only with a non-loopback https:// TAPESTRY_MCP_PUBLIC_URL behind a trusted proxy or tunnel.',
    );
  }
  const lower = name.toLowerCase();
  if (!ALLOWED_CLIENT_IP_HEADERS.includes(lower)) {
    throw new Error(
      `TAPESTRY_MCP_CLIENT_IP_HEADER '${rawHeader}' is not allowed; allowed headers are ${ALLOWED_CLIENT_IP_HEADERS.join(', ')}.`,
    );
  }
  if (hasProxy) {
    const trustedProxies = parseTrustedProxies(rawTrustedProxy);
    return {
      clientIpHeader: lower,
      clientIpProxy: Object.freeze({ header: lower, trustedProxies }),
    };
  }
  if (!SINGLE_VALUE_CLIENT_IP_HEADERS.includes(lower)) {
    throw new Error(
      `TAPESTRY_MCP_CLIENT_IP_HEADER '${rawHeader}' requires TAPESTRY_MCP_TRUSTED_PROXY naming the trusted proxy IP or CIDR that sets it.`,
    );
  }
  if (!hostIsLoopback) {
    throw new Error(
      'TAPESTRY_MCP_CLIENT_IP_HEADER without TAPESTRY_MCP_TRUSTED_PROXY requires a loopback bind host (127.0.0.1, ::1 or localhost) so external callers cannot reach the server directly and spoof the header.',
    );
  }
  return {
    clientIpHeader: lower,
    clientIpProxy: Object.freeze({ header: lower, trustedProxies: parseTrustedProxies('127.0.0.1,::1') }),
  };
}

export function loadHttpConfig(env = process.env, httpArgs = {}) {
  const cli = httpArgs || {};
  const host = (cli.host || env.TAPESTRY_MCP_HOST || '127.0.0.1').trim();
  const port = parsePort(cli.port !== undefined ? cli.port : env.TAPESTRY_MCP_PORT, 8787);
  const publicUrl = parsePublicUrl(cli.publicUrl !== undefined ? cli.publicUrl : env.TAPESTRY_MCP_PUBLIC_URL);
  const hostIsLoopback = isLoopbackHost(host);
  if (!hostIsLoopback && (!publicUrl || !publicUrl.startsWith('https://'))) {
    throw new Error(
      `Non-loopback bind host '${host}' requires TAPESTRY_MCP_PUBLIC_URL to be set to an https:// origin.`,
    );
  }
  const allowedRedirects = parseRedirectAllowlist(env.TAPESTRY_MCP_ALLOWED_REDIRECT_URIS);
  const publicIsLoopback = !publicUrl || isLoopbackHost(new URL(publicUrl).hostname);
  if (!publicIsLoopback && !allowedRedirects) {
    throw new Error(
      `HTTP mode on the public URL ${publicUrl} requires TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: the exact redirect URIs `
      + 'clients may use, comma-separated (see clients/mcp/README.md). There is no default.',
    );
  }
  const allowedPubkeys = parseAllowedPubkeys(env.TAPESTRY_MCP_ALLOWED_PUBKEYS);
  const { clientIpHeader, clientIpProxy } = parseClientIpProxy(
    env.TAPESTRY_MCP_CLIENT_IP_HEADER,
    env.TAPESTRY_MCP_TRUSTED_PROXY,
    { publicIsLoopback, hostIsLoopback },
  );
  const storePath = env.TAPESTRY_MCP_OAUTH_STORE && env.TAPESTRY_MCP_OAUTH_STORE.trim()
    ? env.TAPESTRY_MCP_OAUTH_STORE.trim()
    : null;
  const writeAuditLogPath = env.TAPESTRY_MCP_WRITE_AUDIT_LOG && env.TAPESTRY_MCP_WRITE_AUDIT_LOG.trim()
    ? env.TAPESTRY_MCP_WRITE_AUDIT_LOG.trim()
    : null;
  const writeRateLimit = parsePositiveInt(
    env.TAPESTRY_MCP_WRITE_RATE_LIMIT,
    'TAPESTRY_MCP_WRITE_RATE_LIMIT',
    DEFAULT_WRITE_RATE_LIMIT,
  );
  const webPairing = parseOnOff(env.TAPESTRY_MCP_WEB_PAIRING, 'TAPESTRY_MCP_WEB_PAIRING', false);
  const ownerPage = parseOnOff(env.TAPESTRY_MCP_OWNER_PAGE, 'TAPESTRY_MCP_OWNER_PAGE', false);
  if (webPairing && !ownerPage) {
    throw new Error(
      'TAPESTRY_MCP_WEB_PAIRING=on requires TAPESTRY_MCP_OWNER_PAGE=on so the owner can view and remove paired browsers without a terminal.',
    );
  }
  if (ownerPage && !publicIsLoopback && !clientIpProxy) {
    throw new Error(
      `TAPESTRY_MCP_OWNER_PAGE=on on the public URL ${publicUrl} requires a named trusted proxy so unpaired callers do not share one allowance. `
      + 'Set TAPESTRY_MCP_TRUSTED_PROXY and TAPESTRY_MCP_CLIENT_IP_HEADER before starting.',
    );
  }

  return Object.freeze({
    host,
    port,
    publicUrl,
    allowedPubkeys,
    clientIpHeader,
    clientIpProxy,
    storePath,
    writeAuditLogPath,
    writeRateLimit,
    accessTokenTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC, 'TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC', 3600),
    refreshTokenTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC, 'TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC', 2592000),
    maxGrantAgeSec: parsePositiveSeconds(env.TAPESTRY_MCP_MAX_GRANT_AGE_SEC, 'TAPESTRY_MCP_MAX_GRANT_AGE_SEC', DEFAULT_MAX_GRANT_AGE_SEC),
    authCodeTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_AUTH_CODE_TTL_SEC, 'TAPESTRY_MCP_AUTH_CODE_TTL_SEC', 300),
    challengeTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_CHALLENGE_TTL_SEC, 'TAPESTRY_MCP_CHALLENGE_TTL_SEC', 300),
    pairLinkTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_PAIR_LINK_TTL_SEC, 'TAPESTRY_MCP_PAIR_LINK_TTL_SEC', DEFAULT_PAIR_LINK_TTL_SEC, { max: MAX_PAIR_LINK_TTL_SEC }),
    pairBrowserTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC, 'TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC', DEFAULT_PAIR_BROWSER_TTL_SEC),
    webPairing,
    ownerPage,
    allowLoopbackClientMetadata: parseBool(env.TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA, false),
    allowedRedirects,
    rateLimits: parseRateLimits(env.TAPESTRY_MCP_RATE_LIMITS),
    storeLimits: Object.freeze({
      maxClients: parsePositiveInt(env.TAPESTRY_MCP_MAX_CLIENTS, 'TAPESTRY_MCP_MAX_CLIENTS', DEFAULT_LIMITS.maxClients),
      maxPending: parsePositiveInt(env.TAPESTRY_MCP_MAX_PENDING, 'TAPESTRY_MCP_MAX_PENDING', DEFAULT_LIMITS.maxPending),
      maxGrants: parsePositiveInt(env.TAPESTRY_MCP_MAX_GRANTS, 'TAPESTRY_MCP_MAX_GRANTS', DEFAULT_LIMITS.maxGrants),
      maxPairedBrowsers: parsePositiveInt(env.TAPESTRY_MCP_MAX_PAIRED_BROWSERS, 'TAPESTRY_MCP_MAX_PAIRED_BROWSERS', DEFAULT_LIMITS.maxPairedBrowsers),
    }),
  });
}
