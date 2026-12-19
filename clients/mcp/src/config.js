/**
 * Configuration loader for the Tapestry MCP server (ADR mcp-server/0001, 0002, 0003).
 * Shares the external CLI's environment and home settings (`TAPESTRY_INSTANCE`, `TAPESTRY_HOME`,
 * `TAPESTRY_PROFILE`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, `TAPESTRY_SIGNER`, `TAPESTRY_PUBKEY`,
 * `TAPESTRY_TIMEOUT`, and `config.json`), plus:
 *   - `TAPESTRY_MCP_WRITES` (`off` | `phase-1` | `phase-2`)
 *   - `TAPESTRY_MCP_TRANSPORT` (`stdio` | `http`) or `--http` / `--stdio`
 *   - HTTP settings (`TAPESTRY_MCP_HOST`, `TAPESTRY_MCP_PORT`, `TAPESTRY_MCP_PUBLIC_URL`,
 *     `TAPESTRY_MCP_ALLOWED_PUBKEYS`, `TAPESTRY_MCP_OAUTH_STORE`, TTL overrides,
 *     `TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA`).
 */

import { createRequire } from 'node:module';
import { resolveWritePhase } from './phases.js';
import { toolNameFor } from './mapping.js';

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

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--http') opts.transport = 'http';
    else if (arg === '--stdio') opts.transport = 'stdio';
    else if (arg === '--host' && i + 1 < argv.length) opts.host = argv[++i];
    else if (arg === '--port' && i + 1 < argv.length) opts.port = argv[++i];
    else if (arg === '--public-url' && i + 1 < argv.length) opts.publicUrl = argv[++i];
    else if (arg.startsWith('--host=')) opts.host = arg.slice('--host='.length);
    else if (arg.startsWith('--port=')) opts.port = arg.slice('--port='.length);
    else if (arg.startsWith('--public-url=')) opts.publicUrl = arg.slice('--public-url='.length);
    else {
      throw new Error(`Unknown option '${arg}'. Supported options: --stdio, --http, --host, --port, --public-url.`);
    }
  }
  return opts;
}

export function formatWritesNote(phase, offeredWriteTools) {
  if (phase === 'off') return 'Writes are disabled (TAPESTRY_MCP_WRITES=off; reads only).';
  if (offeredWriteTools && offeredWriteTools.length > 0) {
    return `Writes enabled (${phase}): ${offeredWriteTools.map((t) => `\`${t}\``).join(', ')}. All other writes, deletes, lifecycle and owner-only operations remain disabled.`;
  }
  return `Writes configured (${phase}), but none of this phase's writes are listed by this instance (reads only).`;
}

export function loadConfig(env = process.env, argv = []) {
  const cli = parseCliArgs(argv);
  const rawTransport = (cli.transport || env.TAPESTRY_MCP_TRANSPORT || 'stdio').trim().toLowerCase();
  if (rawTransport !== 'stdio' && rawTransport !== 'http') {
    throw new Error(`Invalid TAPESTRY_MCP_TRANSPORT='${rawTransport}'. Valid values: stdio, http.`);
  }

  const { phase, allowedWrites } = resolveWritePhase(env.TAPESTRY_MCP_WRITES);
  const configuredTools = [...allowedWrites].map((full) => {
    const [group, name] = full.split(' ');
    return toolNameFor(group, name);
  }).sort();

  let http = null;
  if (rawTransport === 'http') {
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

    http = Object.freeze({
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

  return Object.freeze({
    env,
    transport: rawTransport,
    http,
    policy: Object.freeze({
      writes: phase,
      allowedWrites,
    }),
    writesNote: formatWritesNote(phase, configuredTools),
  });
}
