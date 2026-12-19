/**
 * OAuth 2.1 client resolution: RFC 7591 Dynamic Client Registration, MCP 2026-07-28 Client ID Metadata
 * Documents (CIMD) with SSRF/redirect/size guards, and exact redirect URI validation
 * (ADR mcp-server/0003 Decision 3).
 *
 * Every redirect a client declares must be in `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` when that list is set (it is
 * required on a public URL). A metadata document is fetched from the address that was checked: the host is resolved
 * once, every address checked, and the connection made to that address, so a second DNS answer cannot swap it.
 * Errors from that fetch never echo the upstream's status or text.
 */

import dns from 'node:dns/promises';
import net from 'node:net';
import https from 'node:https';
import { randomHex } from './crypto.js';
import { validateRedirectUri, isRedirectAllowed, matchesRegisteredRedirect } from './redirects.js';

export { validateRedirectUri };

const MAX_CIMD_BYTES = 16 * 1024;
const CIMD_TIMEOUT_MS = 5000;
const CIMD_MAX_CACHE_TTL_MS = 5 * 60 * 1000;
const CIMD_DEFAULT_CACHE_TTL_MS = 60 * 1000;
const CIMD_MAX_CACHE_ENTRIES = 128;

export const MAX_REDIRECT_URIS = 5;
export const MAX_CLIENT_NAME_CHARS = 200;
const CIMD_UNUSABLE = 'The client metadata document could not be used.';

const ALLOWED_GRANTS = new Set(['authorization_code', 'refresh_token']);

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

function validateClientDocument(doc, expectedClientId, allowedRedirects) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Client metadata must be a JSON object.' };
  }
  if (expectedClientId && doc.client_id !== expectedClientId) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Metadata document client_id must exactly match its URL.' };
  }
  if (!Array.isArray(doc.redirect_uris) || doc.redirect_uris.length === 0) {
    return { ok: false, error: 'invalid_redirect_uri', description: 'redirect_uris must be a non-empty array.' };
  }
  if (doc.redirect_uris.length > MAX_REDIRECT_URIS) {
    return { ok: false, error: 'invalid_redirect_uri', description: `At most ${MAX_REDIRECT_URIS} redirect_uris are accepted.` };
  }
  for (const uri of doc.redirect_uris) {
    if (!validateRedirectUri(uri)) {
      return { ok: false, error: 'invalid_redirect_uri', description: 'A redirect_uri is not an allowed form.' };
    }
    if (!isRedirectAllowed(allowedRedirects, uri)) {
      return { ok: false, error: 'invalid_redirect_uri', description: 'A redirect_uri is not in this server\'s allowed list.' };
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
  if (typeof doc.client_name === 'string' && doc.client_name.trim().length > MAX_CLIENT_NAME_CHARS) {
    return { ok: false, error: 'invalid_client_metadata', description: `client_name is longer than ${MAX_CLIENT_NAME_CHARS} characters.` };
  }
  const clientName = typeof doc.client_name === 'string' && doc.client_name.trim()
    ? doc.client_name.trim()
    : (expectedClientId ? null : 'MCP Client');
  if (!clientName) {
    return { ok: false, error: 'invalid_client_metadata', description: 'Client metadata document must include a non-empty client_name.' };
  }
  return {
    ok: true,
    client: {
      client_id: expectedClientId || null,
      client_name: clientName,
      ...(expectedClientId ? { cimd_host: new URL(expectedClientId).host } : {}),
      redirect_uris: [...doc.redirect_uris],
      grant_types: [...grantTypes],
      response_types: [...responseTypes],
      token_endpoint_auth_method: 'none',
    },
  };
}

function parseCacheTtlMs(cacheControl) {
  if (typeof cacheControl !== 'string') return CIMD_DEFAULT_CACHE_TTL_MS;
  if (/no-store/i.test(cacheControl)) return 0;
  const m = cacheControl.match(/max-age=(\d+)/i);
  if (!m) return CIMD_DEFAULT_CACHE_TTL_MS;
  return Math.min(Number(m[1]) * 1000, CIMD_MAX_CACHE_TTL_MS);
}

/**
 * Resolve a metadata URL's host once and check every address. Returns the address to connect to.
 * Throws an Error whose message is for the server's log, never for the response.
 */
export async function resolveCheckedAddress(url, { allowLoopback = false, lookup = dns.lookup } = {}) {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname, { allowLoopback })) throw new Error(`blocked address ${hostname}`);
    return { address: hostname, family: net.isIP(hostname) };
  }
  if (hostname.toLowerCase() === 'localhost' && !allowLoopback) throw new Error('blocked host localhost');
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records || records.length === 0) throw new Error(`${hostname} did not resolve`);
  for (const r of records) {
    if (isBlockedIp(r.address, { allowLoopback })) throw new Error(`${hostname} resolves to blocked address ${r.address}`);
  }
  return { address: records[0].address, family: records[0].family };
}

/**
 * GET a metadata document over HTTPS from the checked address only: the socket's `lookup` returns that address, the
 * TLS name stays the URL's host, redirects are not followed, the body is capped and the request times out.
 */
export function fetchPinned(url, pinned, { maxBytes = MAX_CIMD_BYTES, timeoutMs = CIMD_TIMEOUT_MS, ca } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      protocol: 'https:',
      hostname: url.hostname.replace(/^\[|\]$/g, ''),
      port: url.port || 443,
      path: `${url.pathname}${url.search}`,
      method: 'GET',
      headers: { Accept: 'application/json', Host: url.host },
      servername: net.isIP(url.hostname.replace(/^\[|\]$/g, '')) ? undefined : url.hostname,
      lookup: (_host, opts, cb) => {
        if (opts && opts.all) cb(null, [{ address: pinned.address, family: pinned.family }]);
        else cb(null, pinned.address, pinned.family);
      },
      timeout: timeoutMs,
      ...(ca ? { ca } : {}),
    }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`status ${res.statusCode}`));
        return;
      }
      const declared = Number(res.headers['content-length']);
      if (Number.isFinite(declared) && declared > maxBytes) {
        res.destroy();
        reject(new Error('document too large'));
        return;
      }
      const chunks = [];
      let total = 0;
      res.on('data', (chunk) => {
        total += chunk.length;
        if (total > maxBytes) {
          res.destroy();
          reject(new Error('document too large'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => resolve({ text: Buffer.concat(chunks).toString('utf8'), cacheControl: res.headers['cache-control'] }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timed out')));
    req.on('error', reject);
    req.end();
  });
}

export function createClientRegistry({
  store,
  allowLoopbackClientMetadata = false,
  allowedRedirects = null,
  fetchDocument = fetchPinned,
  resolveAddress = resolveCheckedAddress,
  onWarning = () => {},
}) {
  const cimdCache = new Map(); // url -> { client, expiresAt }

  async function registerDynamicClient(body) {
    const check = validateClientDocument(body, null, allowedRedirects);
    if (!check.ok) return check;
    const clientId = `mcp_client_${randomHex(16)}`;
    const issuedAt = Math.floor(Date.now() / 1000);
    const record = {
      ...check.client,
      client_id: clientId,
      client_id_issued_at: issuedAt,
    };
    try {
      await store.saveClient(record);
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return { ok: false, status: 503, error: 'temporarily_unavailable', description: 'This server holds as many registered clients as it allows. Unused ones expire after an hour.' };
      }
      throw err;
    }
    return { ok: true, client: record };
  }

  async function fetchClientMetadataDocument(clientId) {
    const cached = cimdCache.get(clientId);
    if (cached && cached.expiresAt > Date.now()) {
      return { ok: true, client: cached.client };
    }
    const url = new URL(clientId);
    let fetched;
    try {
      const pinned = await resolveAddress(url, { allowLoopback: allowLoopbackClientMetadata });
      fetched = await fetchDocument(url, pinned);
    } catch (err) {
      onWarning(`tapestry-mcp: client metadata document ${url.host}: ${err && err.message ? err.message : err}`);
      return { ok: false, error: 'invalid_client', description: CIMD_UNUSABLE };
    }

    let doc;
    try {
      doc = JSON.parse(fetched.text);
    } catch {
      return { ok: false, error: 'invalid_client_metadata', description: CIMD_UNUSABLE };
    }

    const validated = validateClientDocument(doc, clientId, allowedRedirects);
    if (!validated.ok) return validated;

    const ttlMs = parseCacheTtlMs(fetched.cacheControl);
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
    return isRedirectAllowed(allowedRedirects, redirectUri)
      && matchesRegisteredRedirect(allowedRedirects, client.redirect_uris, redirectUri);
  }

  return {
    registerDynamicClient,
    resolveClient,
    hasExactRedirectUri,
  };
}
