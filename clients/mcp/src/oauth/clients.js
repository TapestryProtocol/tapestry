/**
 * OAuth 2.1 client resolution: RFC 7591 Dynamic Client Registration, MCP 2026-07-28 Client ID Metadata
 * Documents (CIMD) with SSRF/redirect/size guards, and exact redirect URI validation
 * (ADR mcp-server/0003 Decision 3).
 */

import dns from 'node:dns/promises';
import net from 'node:net';
import { randomHex } from './crypto.js';

const MAX_CIMD_BYTES = 16 * 1024;
const CIMD_TIMEOUT_MS = 5000;
const CIMD_MAX_CACHE_TTL_MS = 5 * 60 * 1000;
const CIMD_DEFAULT_CACHE_TTL_MS = 60 * 1000;
const CIMD_MAX_CACHE_ENTRIES = 128;

const ALLOWED_GRANTS = new Set(['authorization_code', 'refresh_token']);
const FORBIDDEN_REDIRECT_SCHEMES = new Set(['javascript:', 'data:', 'vbscript:', 'file:', 'blob:']);

function isLoopbackHostname(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

function parseIpv4(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let out = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    out = (out * 256) + n;
  }
  return out >>> 0;
}

function isPrivateOrSpecialIpv4(ip) {
  const v = parseIpv4(ip);
  if (v === null) return true;
  const first = (v >>> 24) & 0xff;
  const second = (v >>> 16) & 0xff;
  if (first === 0) return true; // 0.0.0.0/8
  if (first === 10) return true; // 10.0.0.0/8
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10
  if (first === 127) return true; // 127.0.0.0/8
  if (first === 169 && second === 254) return true; // 169.254.0.0/16
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12
  if (first === 192 && second === 168) return true; // 192.168.0.0/16
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15
  if (first >= 224) return true; // multicast & reserved
  return false;
}

function isLoopbackIp(ip) {
  const clean = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (clean === '::1') return true;
  if (clean.startsWith('::ffff:')) {
    const v4 = clean.slice(7);
    const parsed = parseIpv4(v4);
    return parsed !== null && ((parsed >>> 24) & 0xff) === 127;
  }
  const parsed = parseIpv4(clean);
  return parsed !== null && ((parsed >>> 24) & 0xff) === 127;
}

function isBlockedIp(ip, { allowLoopback = false } = {}) {
  const clean = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (allowLoopback && isLoopbackIp(clean)) return false;
  const family = net.isIP(clean);
  if (family === 4) return isPrivateOrSpecialIpv4(clean);
  if (family === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('::ffff:')) return isPrivateOrSpecialIpv4(clean.slice(7));
    const head = Number.parseInt(clean.split(':')[0] || '0', 16);
    if ((head & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
    if ((head & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((head & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    return false;
  }
  return true;
}

/**
 * Validate a single OAuth redirect_uri.
 * Allows https:, loopback http:, or custom native schemes; forbids fragments and unsafe schemes.
 */
export function validateRedirectUri(raw) {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2048) return false;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (FORBIDDEN_REDIRECT_SCHEMES.has(url.protocol)) return false;
  if (url.protocol === 'http:' && !isLoopbackHostname(url.hostname)) return false;
  return true;
}

/**
 * Validate a URL-formatted client_id per MCP 2026-07-28 Client ID Metadata Documents.
 */
export function isClientMetadataUrl(clientId) {
  if (typeof clientId !== 'string' || !clientId.startsWith('https://')) return false;
  let url;
  try {
    url = new URL(clientId);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password || url.hash) return false;
  if (!url.pathname || url.pathname === '/') return false;
  // Reject dot-segments in the raw path before normalization
  const rawAfterAuthority = clientId.slice(clientId.indexOf('/', 'https://'.length));
  const rawPath = rawAfterAuthority.split(/[?#]/, 1)[0];
  const segments = rawPath.split('/');
  if (segments.some((s) => s === '.' || s === '..')) return false;
  return true;
}

function validateClientDocument(doc, expectedClientId) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Client metadata must be a JSON object.' };
  }
  if (expectedClientId && doc.client_id !== expectedClientId) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Metadata document client_id must exactly match its URL.' };
  }
  if (!Array.isArray(doc.redirect_uris) || doc.redirect_uris.length === 0) {
    return { ok: false, error: 'invalid_redirect_uri', description: 'redirect_uris must be a non-empty array.' };
  }
  for (const uri of doc.redirect_uris) {
    if (!validateRedirectUri(uri)) {
      return { ok: false, error: 'invalid_redirect_uri', description: `Invalid redirect_uri: ${String(uri)}` };
    }
  }
  const authMethod = doc.token_endpoint_auth_method === undefined ? 'none' : doc.token_endpoint_auth_method;
  if (authMethod !== 'none') {
    return { ok: false, error: 'invalid_client_metadata', description: 'Only public clients (token_endpoint_auth_method: "none") are supported.' };
  }
  const grantTypes = doc.grant_types === undefined ? ['authorization_code', 'refresh_token'] : doc.grant_types;
  if (!Array.isArray(grantTypes) || grantTypes.length === 0 || !grantTypes.every((g) => ALLOWED_GRANTS.has(g))) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Unsupported grant_types.' };
  }
  const responseTypes = doc.response_types === undefined ? ['code'] : doc.response_types;
  if (!Array.isArray(responseTypes) || responseTypes.length === 0 || !responseTypes.every((r) => r === 'code')) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Only response_types ["code"] is supported.' };
  }
  const clientName = typeof doc.client_name === 'string' && doc.client_name.trim()
    ? doc.client_name.trim().slice(0, 200)
    : (expectedClientId ? null : 'MCP Client');
  if (!clientName) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Client metadata document must include a non-empty client_name.' };
  }
  return {
    ok: true,
    client: {
      client_id: expectedClientId || null,
      client_name: clientName,
      redirect_uris: [...doc.redirect_uris],
      grant_types: [...grantTypes],
      response_types: [...responseTypes],
      token_endpoint_auth_method: 'none',
    },
  };
}

async function readBoundedText(response, maxBytes) {
  const contentLength = response.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new Error('Client metadata document exceeds size limit.');
  }
  const reader = response.body && typeof response.body.getReader === 'function' ? response.body.getReader() : null;
  if (!reader) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) throw new Error('Client metadata document exceeds size limit.');
    return text;
  }
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch { /* ignore */ }
      throw new Error('Client metadata document exceeds size limit.');
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function parseCacheTtlMs(cacheControl) {
  if (typeof cacheControl !== 'string') return CIMD_DEFAULT_CACHE_TTL_MS;
  if (/no-store/i.test(cacheControl)) return 0;
  const m = cacheControl.match(/max-age=(\d+)/i);
  if (!m) return CIMD_DEFAULT_CACHE_TTL_MS;
  return Math.min(Number(m[1]) * 1000, CIMD_MAX_CACHE_TTL_MS);
}

export function createClientRegistry({ store, allowLoopbackClientMetadata = false, fetchFn = globalThis.fetch }) {
  const cimdCache = new Map(); // url -> { client, expiresAt }

  async function registerDynamicClient(body) {
    const check = validateClientDocument(body, null);
    if (!check.ok) return check;
    const clientId = `mcp_client_${randomHex(16)}`;
    const issuedAt = Math.floor(Date.now() / 1000);
    const record = {
      ...check.client,
      client_id: clientId,
      client_id_issued_at: issuedAt,
    };
    await store.saveClient(record);
    return { ok: true, client: record };
  }

  async function assertHostAllowed(url) {
    const hostname = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(hostname)) {
      if (isBlockedIp(hostname, { allowLoopback: allowLoopbackClientMetadata })) {
        throw new Error('Client metadata URL resolves to a blocked address.');
      }
      return;
    }
    if (hostname.toLowerCase() === 'localhost' && !allowLoopbackClientMetadata) {
      throw new Error('Client metadata URL resolves to a blocked address.');
    }
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      throw new Error('Client metadata URL hostname did not resolve.');
    }
    for (const r of records) {
      if (isBlockedIp(r.address, { allowLoopback: allowLoopbackClientMetadata })) {
        throw new Error('Client metadata URL resolves to a blocked address.');
      }
    }
  }

  async function fetchClientMetadataDocument(clientId) {
    const cached = cimdCache.get(clientId);
    if (cached && cached.expiresAt > Date.now()) {
      return { ok: true, client: cached.client };
    }
    const url = new URL(clientId);
    try {
      await assertHostAllowed(url);
    } catch (err) {
      return { ok: false, error: 'invalid_client', description: err.message };
    }

    let response;
    try {
      response = await fetchFn(clientId, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(CIMD_TIMEOUT_MS),
      });
    } catch (err) {
      return { ok: false, error: 'invalid_client', description: `Could not fetch client metadata document: ${err && err.message ? err.message : err}` };
    }

    if (!response.ok) {
      return { ok: false, error: 'invalid_client', description: `Client metadata document returned HTTP ${response.status}.` };
    }

    let doc;
    try {
      const text = await readBoundedText(response, MAX_CIMD_BYTES);
      doc = JSON.parse(text);
    } catch (err) {
      return { ok: false, error: 'invalid_client_metadata', description: `Invalid client metadata JSON: ${err.message}` };
    }

    const validated = validateClientDocument(doc, clientId);
    if (!validated.ok) return validated;

    const ttlMs = parseCacheTtlMs(response.headers.get('cache-control'));
    if (ttlMs > 0) {
      if (cimdCache.size >= CIMD_MAX_CACHE_ENTRIES) {
        const oldestKey = cimdCache.keys().next().value;
        if (oldestKey) cimdCache.delete(oldestKey);
      }
      cimdCache.set(clientId, { client: validated.client, expiresAt: Date.now() + ttlMs });
    }
    return { ok: true, client: validated.client };
  }

  async function resolveClient(clientId) {
    if (typeof clientId !== 'string' || !clientId.trim()) {
      return { ok: false, error: 'invalid_client', description: 'Missing client_id.' };
    }
    if (clientId.startsWith('https://') || clientId.startsWith('http://')) {
      if (!isClientMetadataUrl(clientId)) {
        return { ok: false, error: 'invalid_client', description: 'URL client_id must be a valid HTTPS URL with a non-root pathname.' };
      }
      return fetchClientMetadataDocument(clientId);
    }
    const stored = await store.getClient(clientId);
    if (!stored) {
      return { ok: false, error: 'invalid_client', description: 'Unknown client_id.' };
    }
    return { ok: true, client: stored };
  }

  function hasExactRedirectUri(client, redirectUri) {
    if (typeof redirectUri !== 'string' || !redirectUri) return false;
    return Array.isArray(client.redirect_uris) && client.redirect_uris.includes(redirectUri);
  }

  return {
    registerDynamicClient,
    resolveClient,
    hasExactRedirectUri,
  };
}
