/**
 * OAuth 2.1 client resolution: RFC 7591 Dynamic Client Registration, MCP 2026-07-28 Client ID Metadata
 * Documents (CIMD) with SSRF/redirect/size/deadline/concurrency guards, negative caching, and exact redirect
 * URI validation (ADR mcp-server/0003 Decision 3; ADR mcp-server/0006).
 *
 * Every redirect a client declares must be in `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` when that list is set (it is
 * required on a public URL). A metadata document is fetched from the address that was checked: the host is resolved
 * once, every address checked against IPv4 and canonical IPv6 special/private/transition ranges, and the connection
 * made to that address under an overall wall-clock deadline and concurrency cap. Errors never echo upstream text.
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
const CIMD_NEGATIVE_CACHE_TTL_MS = 30 * 1000;
const CIMD_MAX_CACHE_ENTRIES = 128;
const CIMD_MAX_CONCURRENT_FETCHES = 8;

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

function isPrivateOrSpecialIpv4Int(v) {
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

function isPrivateOrSpecialIpv4(ip) {
  const v = parseIpv4(ip);
  if (v === null) return true;
  return isPrivateOrSpecialIpv4Int(v);
}

/**
 * Parse any valid IPv6 literal (with `::` compression and optional embedded IPv4 dotted-quad tail) into 8 16-bit
 * words. Returns null if malformed.
 */
function parseIpv6(ip) {
  const noZone = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (!noZone || net.isIP(noZone) !== 6) return null;
  const halves = noZone.split('::');
  if (halves.length > 2) return null;

  const expandPart = (part) => {
    if (!part) return [];
    const tokens = part.split(':');
    const words = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const v4 = parseIpv4(tok);
        if (v4 === null) return null;
        words.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        words.push(Number.parseInt(tok, 16));
      }
    }
    return words;
  };

  const left = expandPart(halves[0]);
  const right = halves.length === 2 ? expandPart(halves[1]) : [];
  if (!left || !right) return null;
  if (halves.length === 1) {
    if (left.length !== 8) return null;
    return Uint16Array.from(left);
  }
  const zeros = 8 - left.length - right.length;
  if (zeros < 1) return null;
  return Uint16Array.from([...left, ...Array(zeros).fill(0), ...right]);
}

function isLoopbackIp(ip) {
  const clean = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '');
  const family = net.isIP(clean);
  if (family === 4) {
    const parsed = parseIpv4(clean);
    return parsed !== null && ((parsed >>> 24) & 0xff) === 127;
  }
  if (family === 6) {
    const g = parseIpv6(clean);
    if (!g) return false;
    // ::1
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0 && g[6] === 0 && g[7] === 1) {
      return true;
    }
    // ::ffff:127.0.0.0/104
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
      return ((g[6] >>> 8) & 0xff) === 127;
    }
  }
  return false;
}

function isBlockedIpv6Words(g) {
  const zero0to5 = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0;
  // ::/96 covers ::/128 (unspecified), ::1/128 (loopback), and deprecated IPv4-compatible ::w.x.y.z (e.g. ::7f00:1)
  if (zero0to5) return true;
  // ::ffff:0:0/96 IPv4-mapped IPv6 -> apply IPv4 checks to the embedded 32-bit address
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
    return isPrivateOrSpecialIpv4Int(((g[6] << 16) | g[7]) >>> 0);
  }
  // ::ffff:0:0:0/96 IPv4-translated (RFC 2765)
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0xffff && g[5] === 0) return true;
  // 64:ff9b::/96 (NAT64 well-known, RFC 6052) and 64:ff9b:1::/48 (NAT64 local-use, RFC 8215)
  if (g[0] === 0x0064 && g[1] === 0xff9b && ((g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) || g[2] === 0x0001)) {
    return true;
  }
  // 100::/64 discard-only (RFC 6666)
  if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
  // 2001::/32 Teredo (RFC 4380) and 2001:db8::/32 documentation (RFC 3849)
  if (g[0] === 0x2001 && (g[1] === 0x0000 || g[1] === 0x0db8)) return true;
  // 2002::/16 6to4 (RFC 3056 — embeds arbitrary IPv4)
  if (g[0] === 0x2002) return true;
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local (deprecated, RFC 3879)
  if ((g[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  return false;
}

function isBlockedIp(ip, { allowLoopback = false } = {}) {
  const clean = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (allowLoopback && isLoopbackIp(clean)) return false;
  const family = net.isIP(clean);
  if (family === 4) return isPrivateOrSpecialIpv4(clean);
  if (family === 6) {
    const words = parseIpv6(clean);
    return !words || isBlockedIpv6Words(words);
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

export function validateClientDocument(doc, expectedClientId, allowedRedirects) {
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
  const rawGrantTypes = doc.grant_types === undefined ? ['authorization_code', 'refresh_token'] : doc.grant_types;
  if (!Array.isArray(rawGrantTypes) || rawGrantTypes.length === 0 || !rawGrantTypes.every((g) => typeof g === 'string' && g.trim().length > 0)) {
    return { ok: false, error: 'invalid_client_metadata', description: 'grant_types must be a non-empty array of strings.' };
  }
  const grantTypes = [...new Set(rawGrantTypes.filter((g) => ALLOWED_GRANTS.has(g)))];
  if (!grantTypes.includes('authorization_code')) {
    return { ok: false, error: 'invalid_client_metadata', description: 'grant_types must include "authorization_code".' };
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

function withDeadline(promise, timeoutMs, message, onTimeout) {
  const ms = Math.max(1, Math.ceil(timeoutMs));
  let timer = null;
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (fn, val) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      fn(val);
    };
    timer = setTimeout(() => {
      if (typeof onTimeout === 'function') {
        try { onTimeout(); } catch { /* best-effort cancel */ }
      }
      done(reject, new Error(message));
    }, ms);
    if (typeof timer.unref === 'function') timer.unref();
    Promise.resolve(promise).then(
      (v) => done(resolve, v),
      (e) => done(reject, e),
    );
  });
}

async function resolveViaCares(hostname, timeoutMs) {
  const resolver = new dns.Resolver({ timeout: Math.max(250, Math.min(2000, Math.ceil(timeoutMs))), tries: 1 });
  const run = Promise.allSettled([resolver.resolve4(hostname), resolver.resolve6(hostname)]).then(([v4, v6]) => {
    const out = [];
    if (v4.status === 'fulfilled' && Array.isArray(v4.value)) {
      for (const address of v4.value) out.push({ address, family: 4 });
    }
    if (v6.status === 'fulfilled' && Array.isArray(v6.value)) {
      for (const address of v6.value) out.push({ address, family: 6 });
    }
    return out;
  });
  return withDeadline(run, timeoutMs, 'DNS resolution timed out', () => {
    try { resolver.cancel(); } catch { /* already cancelled */ }
  });
}

/**
 * Resolve a metadata URL's host once under `timeoutMs` and check every address. Returns the address to connect to.
 * Uses `dns.promises.Resolver` (c-ares) for non-loopback hostnames so slow DNS cannot occupy libuv's threadpool.
 * Throws an Error whose message is for the server's log, never for the response.
 */
export async function resolveCheckedAddress(url, { allowLoopback = false, lookup = null, timeoutMs = CIMD_TIMEOUT_MS } = {}) {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname, { allowLoopback })) throw new Error(`blocked address ${hostname}`);
    return { address: hostname, family: net.isIP(hostname) };
  }
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' && !allowLoopback) throw new Error('blocked host localhost');
  let records;
  if (typeof lookup === 'function') {
    records = await withDeadline(
      Promise.resolve().then(() => lookup(hostname, { all: true, verbatim: true })),
      timeoutMs,
      'DNS resolution timed out',
    );
  } else if (lower === 'localhost') {
    records = await withDeadline(
      dns.lookup(hostname, { all: true, verbatim: true }),
      timeoutMs,
      'DNS resolution timed out',
    );
  } else {
    records = await resolveViaCares(hostname, timeoutMs);
  }
  if (!records || records.length === 0) throw new Error(`${hostname} did not resolve`);
  for (const r of records) {
    if (isBlockedIp(r.address, { allowLoopback })) throw new Error(`${hostname} resolves to blocked address ${r.address}`);
  }
  return { address: records[0].address, family: records[0].family };
}

/**
 * GET a metadata document over HTTPS from the checked address only: the socket's `lookup` returns that address, the
 * TLS name stays the URL's host, redirects are not followed, the body is capped, and an overall wall-clock deadline
 * aborts slow trickle responses.
 */
export function fetchPinned(url, pinned, { maxBytes = MAX_CIMD_BYTES, timeoutMs = CIMD_TIMEOUT_MS, ca } = {}) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let activeRes = null;
    let req = null;

    const finish = (fn) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      fn();
    };

    const deadline = setTimeout(() => {
      finish(() => {
        const err = new Error('timed out');
        if (activeRes) activeRes.destroy(err);
        if (req) req.destroy(err);
        reject(err);
      });
    }, timeoutMs);
    if (typeof deadline.unref === 'function') deadline.unref();

    req = https.request({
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
      activeRes = res;
      if (res.statusCode !== 200) {
        res.resume();
        finish(() => reject(new Error(`status ${res.statusCode}`)));
        return;
      }
      const declared = Number(res.headers['content-length']);
      if (Number.isFinite(declared) && declared > maxBytes) {
        res.destroy();
        finish(() => reject(new Error('document too large')));
        return;
      }
      const chunks = [];
      let total = 0;
      res.on('data', (chunk) => {
        if (settled) return;
        total += chunk.length;
        if (total > maxBytes) {
          res.destroy();
          finish(() => reject(new Error('document too large')));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => finish(() => resolve({
        text: Buffer.concat(chunks).toString('utf8'),
        cacheControl: res.headers['cache-control'],
      })));
      res.on('error', (err) => finish(() => reject(err)));
    });
    req.on('timeout', () => {
      const err = new Error('timed out');
      if (activeRes) activeRes.destroy(err);
      req.destroy(err);
      finish(() => reject(err));
    });
    req.on('error', (err) => finish(() => reject(err)));
    req.end();
  });
}

function setBoundedCache(map, key, value, maxEntries) {
  if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, value);
}

export function createClientRegistry({
  store,
  allowLoopbackClientMetadata = false,
  allowedRedirects = null,
  fetchDocument = fetchPinned,
  resolveAddress = resolveCheckedAddress,
  cimdTimeoutMs = CIMD_TIMEOUT_MS,
  maxConcurrentCimdFetches = CIMD_MAX_CONCURRENT_FETCHES,
  negativeCacheTtlMs = CIMD_NEGATIVE_CACHE_TTL_MS,
  onWarning = () => {},
}) {
  const cimdCache = new Map(); // url -> { client, expiresAt }
  const cimdNegativeCache = new Map(); // url -> { result, expiresAt }
  const inFlightOwner = new Map(); // url -> Promise<result> (reserved for paired authorize & live-code token exchange)
  const inFlightOther = new Map(); // url -> Promise<result>

  async function registerDynamicClient(body, { callerKey = null } = {}) {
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
      await store.saveClient(record, { callerKey });
    } catch (err) {
      if (err && err.name === 'StoreFullError') {
        return { ok: false, status: 503, error: 'temporarily_unavailable', description: 'This server holds as many active registered clients as it allows.' };
      }
      throw err;
    }
    return { ok: true, client: record };
  }

  function rememberNegative(clientId, result) {
    if (negativeCacheTtlMs > 0) {
      setBoundedCache(cimdNegativeCache, clientId, { result, expiresAt: Date.now() + negativeCacheTtlMs }, CIMD_MAX_CACHE_ENTRIES);
    }
    return result;
  }

  async function runCimdFetch(clientId) {
    const url = new URL(clientId);
    const deadlineAt = Date.now() + cimdTimeoutMs;
    let fetched;
    try {
      const pinned = await withDeadline(
        Promise.resolve().then(() => resolveAddress(url, {
          allowLoopback: allowLoopbackClientMetadata,
          timeoutMs: cimdTimeoutMs,
        })),
        cimdTimeoutMs,
        'DNS resolution timed out',
      );
      const remainingMs = deadlineAt - Date.now();
      if (remainingMs <= 0) throw new Error('timed out');
      fetched = await withDeadline(
        Promise.resolve().then(() => fetchDocument(url, pinned, { timeoutMs: remainingMs })),
        remainingMs,
        'timed out',
      );
    } catch (err) {
      onWarning(`tapestry-mcp: client metadata document ${url.host}: ${err && err.message ? err.message : err}`);
      return rememberNegative(clientId, { ok: false, error: 'invalid_client', description: CIMD_UNUSABLE });
    }

    let doc;
    try {
      doc = JSON.parse(fetched.text);
    } catch {
      return rememberNegative(clientId, { ok: false, error: 'invalid_client_metadata', description: CIMD_UNUSABLE });
    }

    const validated = validateClientDocument(doc, clientId, allowedRedirects);
    if (!validated.ok) return rememberNegative(clientId, validated);

    const ttlMs = parseCacheTtlMs(fetched.cacheControl);
    if (ttlMs > 0) {
      setBoundedCache(cimdCache, clientId, { client: validated.client, expiresAt: Date.now() + ttlMs }, CIMD_MAX_CACHE_ENTRIES);
    }
    return { ok: true, client: validated.client };
  }

  async function fetchClientMetadataDocument(clientId, { ownerLane = false } = {}) {
    const now = Date.now();
    const cached = cimdCache.get(clientId);
    if (cached && cached.expiresAt > now) {
      return { ok: true, client: cached.client };
    }
    const neg = cimdNegativeCache.get(clientId);
    if (neg && neg.expiresAt > now) {
      return neg.result;
    }
    if (neg) cimdNegativeCache.delete(clientId);

    const laneMap = ownerLane ? inFlightOwner : inFlightOther;
    const existing = laneMap.get(clientId);
    if (existing) return existing;

    if (laneMap.size >= maxConcurrentCimdFetches) {
      return { ok: false, status: 503, error: 'temporarily_unavailable', description: CIMD_UNUSABLE };
    }

    const work = runCimdFetch(clientId).finally(() => {
      laneMap.delete(clientId);
    });
    laneMap.set(clientId, work);
    return work;
  }

  async function resolveClient(clientId, opts = {}) {
    if (typeof clientId !== 'string' || !clientId.trim()) {
      return { ok: false, error: 'invalid_client', description: 'Missing client_id.' };
    }
    if (clientId.startsWith('https://') || clientId.startsWith('http://')) {
      if (!isClientMetadataUrl(clientId)) {
        return { ok: false, error: 'invalid_client', description: 'URL client_id must be a valid HTTPS URL with a non-root pathname.' };
      }
      return fetchClientMetadataDocument(clientId, { ownerLane: Boolean(opts && opts.ownerLane) });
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
