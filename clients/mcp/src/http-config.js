/**
 * The Streamable HTTP transport's settings (ADR mcp-server/0003): `--host`, `--port`, `--public-url`, and
 * `TAPESTRY_MCP_HOST`, `TAPESTRY_MCP_PORT`, `TAPESTRY_MCP_PUBLIC_URL`, `TAPESTRY_MCP_ALLOWED_PUBKEYS`,
 * `TAPESTRY_MCP_OAUTH_STORE`, the `TAPESTRY_MCP_*_TTL_SEC` overrides and `TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA`.
 * Kept apart from `config.js` so the transport and its settings are replaced together.
 */

import { createRequire } from 'node:module';

const cliRequire = createRequire(new URL('../../cli/package.json', import.meta.url));
const nip19 = cliRequire('nostr-tools/nip19');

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

function parsePositiveSeconds(raw, name, defaultValue) {
  if (raw === undefined || raw === null || raw === '') return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${name} must be a positive number of seconds; got '${raw}'.`);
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

function parsePublicUrl(raw) {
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
export function loadHttpConfig(env = process.env, httpArgs = {}) {
  const cli = httpArgs || {};
  const host = (cli.host || env.TAPESTRY_MCP_HOST || '127.0.0.1').trim();
  const port = parsePort(cli.port !== undefined ? cli.port : env.TAPESTRY_MCP_PORT, 8787);
  const publicUrl = parsePublicUrl(cli.publicUrl !== undefined ? cli.publicUrl : env.TAPESTRY_MCP_PUBLIC_URL);
  if (!isLoopbackHost(host) && (!publicUrl || !publicUrl.startsWith('https://'))) {
    throw new Error(
      `Non-loopback bind host '${host}' requires TAPESTRY_MCP_PUBLIC_URL to be set to an https:// origin.`,
    );
  }
  const allowedPubkeys = parseAllowedPubkeys(env.TAPESTRY_MCP_ALLOWED_PUBKEYS);
  const storePath = env.TAPESTRY_MCP_OAUTH_STORE && env.TAPESTRY_MCP_OAUTH_STORE.trim()
    ? env.TAPESTRY_MCP_OAUTH_STORE.trim()
    : null;

  return Object.freeze({
    host,
    port,
    publicUrl,
    allowedPubkeys,
    storePath,
    accessTokenTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC, 'TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC', 3600),
    refreshTokenTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC, 'TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC', 2592000),
    authCodeTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_AUTH_CODE_TTL_SEC, 'TAPESTRY_MCP_AUTH_CODE_TTL_SEC', 300),
    challengeTtlSec: parsePositiveSeconds(env.TAPESTRY_MCP_CHALLENGE_TTL_SEC, 'TAPESTRY_MCP_CHALLENGE_TTL_SEC', 300),
    allowLoopbackClientMetadata: parseBool(env.TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA, false),
  });
}
