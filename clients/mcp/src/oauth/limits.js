/**
 * Per-caller request limits with isolated owner lanes (ADR mcp-server/0003 Decision 7, ADR mcp-server/0006).
 *
 * Each OAuth route keeps two separate bounded token-bucket maps:
 *   - `owner`: keyed by a verified, live owner credential (`paired:<browserId>`, `grant:<grantId>`,
 *     `authcode:<clientId>`, `pair-get:<tokenId>:peer:<ip>`, `pair-post:<tokenId>:peer:<ip>`). An unauthenticated
 *     flood cannot touch or evict these buckets.
 *   - `caller`: keyed by peer address (`peer:<ip>`, from socket remoteAddress by default; never trusts forwarded
 *     headers unless `TAPESTRY_MCP_CLIENT_IP_HEADER` is explicitly set to an allowlisted single-value proxy header on
 *     a loopback-bound server with a non-loopback `https://` public URL). IPv6 addresses are grouped by `/64` by
 *     default (and `/48` for `/oauth/register`) so address or subnet rotation within an allocation shares one key.
 *     Bounded at `maxCallerBuckets` using refilled-bucket pruning, highest-remaining-tokens eviction (tie-break:
 *     LRU), and a bounded two-generation rotating Bloom filter (12,000 writes per 30 s epoch) that remembers evicted
 *     exhausted keys across the current rate-limit window; when full, up to ~2.75% of fresh newcomers can be delayed
 *     by one refill interval, and additional distinct exhausted callers past the epoch write cap fail open rather than
 *     locking out honest callers.
 *
 * Replaceable alone: anything with `take(route, key, { lane }) => { ok, retryAfterSec }` will do.
 */

import crypto from 'node:crypto';
import net from 'node:net';

export const LIMITED_ROUTES = Object.freeze(['pair', 'pair_start', 'owner', 'register', 'authorize', 'consent', 'token', 'revoke']);

/**
 * Single-value headers overwritten by a local tunnel/proxy on loopback (accepted with implicit loopback proxy trust
 * when `TAPESTRY_MCP_TRUSTED_PROXY` is unset on a loopback-bound server).
 */
export const SINGLE_VALUE_CLIENT_IP_HEADERS = Object.freeze([
  'cf-connecting-ip',
  'true-client-ip',
  'fly-client-ip',
  'fastly-client-ip',
  'x-real-ip',
]);

/**
 * All client IP headers accepted when paired with `TAPESTRY_MCP_TRUSTED_PROXY`, including `x-forwarded-for` (which is
 * read only on connections arriving from a named trusted proxy; ADR mcp-server/0006 Amendment 1).
 */
export const ALLOWED_CLIENT_IP_HEADERS = Object.freeze([
  ...SINGLE_VALUE_CLIENT_IP_HEADERS,
  'x-forwarded-for',
]);

export const DEFAULT_RATE_LIMITS = Object.freeze({
  pair: 20,
  pair_start: 20,
  owner: 30,
  register: 10,
  authorize: 60,
  consent: 30,
  token: 60,
  revoke: 60,
});

/** Request bodies: every POST is capped by the HTTP adapter; the OAuth routes cap their own much lower. */
export const MAX_MCP_BODY_BYTES = 1024 * 1024;
export const MAX_OAUTH_BODY_BYTES = 16 * 1024;

/**
 * How long drainOversizedBody reads a body declared over the cap before the adapter refuses it anyway. 10 s carries a
 * 2 MB body over a link of about 1.6 Mbit/s; Node's own limit on a whole request is 300 s.
 */
export const OVERSIZED_BODY_DRAIN_MS = 10_000;

/**
 * The most drainOversizedBody throws away before the adapter refuses the body anyway: the same ceiling as the
 * instance's own drain of a refused body (`REFUSED_BODY_DRAIN_BYTES` in src/operations/http.js).
 */
export const OVERSIZED_BODY_DRAIN_BYTES = 8 * 1024 * 1024;

/**
 * Hand a request to `next` (the HTTP adapter) once its body can be refused without losing the answer (Story
 * mcp-server #6).
 *
 * The adapter refuses a body declared over its cap without reading it, and answers 413 with `Connection: close`. Node
 * then closes the socket while the client is still sending, the client's next bytes make this side's TCP stack reset
 * the connection, and the reset can wipe out the 413 at the client before the client reads it (RFC 9112 §9.6). So
 * such a body is read to its end and thrown away first. `next` runs exactly once, or never:
 *   - at once, with the body untouched, for GET and HEAD (whose bodies the adapter never reads) and for a body
 *     declared at or under `maxBytes` or not declared at all (a chunked body over the cap isn't caught here);
 *   - otherwise once the body has all arrived, once `ms` has passed, or as soon as more than `drainBytes` has been
 *     thrown away, whichever comes first. At either limit the request is paused first, so nothing more is read
 *     (as the instance's own drain does) and the body never ends to hand it on a second time;
 *   - never, when the request closes first: its client has gone.
 */
export function drainOversizedBody(req, next, {
  maxBytes = MAX_MCP_BODY_BYTES,
  ms = OVERSIZED_BODY_DRAIN_MS,
  drainBytes = OVERSIZED_BODY_DRAIN_BYTES,
} = {}) {
  const method = String(req.method || 'GET').toUpperCase();
  const declared = Number(req.headers['content-length']);
  if (method === 'GET' || method === 'HEAD' || !(declared > maxBytes)) {
    next();
    return;
  }
  let settled = false;
  let drained = 0;
  const onData = (chunk) => {
    drained += chunk.length;
    if (drained > drainBytes) settle(true, true);
  };
  const settle = (handOn, atLimit) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    req.off('data', onData);
    if (atLimit) req.pause();
    if (handOn) next();
  };
  const timer = setTimeout(() => settle(true, true), ms);
  req.on('data', onData);
  req.once('end', () => settle(true, false));
  req.once('close', () => settle(false, false));
}

const DEFAULT_MAX_CALLER_BUCKETS = 1024;
const DEFAULT_MAX_OWNER_BUCKETS = 256;
const EXHAUSTED_BLOOM_BYTES = 16384; // 131,072 bits per generation
const EXHAUSTED_BLOOM_MASK = EXHAUSTED_BLOOM_BYTES * 8 - 1;
const EXHAUSTED_ROTATE_MS = 30_000;
const EXHAUSTED_MAX_ENTRIES = 12_000;

function parseIpv4ToWords(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [(nums[0] << 8) | nums[1], (nums[2] << 8) | nums[3]];
}

function parseIpv6Words(ip) {
  const halves = ip.split('::');
  if (halves.length > 2) return null;
  const expand = (part) => {
    if (!part) return [];
    const tokens = part.split(':');
    const words = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const v4 = parseIpv4ToWords(tok);
        if (!v4) return null;
        words.push(v4[0], v4[1]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        words.push(Number.parseInt(tok, 16));
      }
    }
    return words;
  };
  const left = expand(halves[0]);
  const right = halves.length === 2 ? expand(halves[1]) : [];
  if (!left || !right) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const zeros = 8 - left.length - right.length;
  if (zeros < 1) return null;
  return [...left, ...Array(zeros).fill(0), ...right];
}

/**
 * Canonicalize a remote IP address for caller bucketing:
 * - Unwraps IPv4-mapped IPv6 (`::ffff:a.b.c.d` and hex form) to IPv4.
 * - Preserves IPv6 loopback (`::1`).
 * - Groups all other IPv6 addresses to their `/64` prefix by default (or `/48` when `{ ipv6Prefix: 48 }`).
 */
export function normalizeRemoteAddress(addr, { ipv6Prefix = 64 } = {}) {
  if (typeof addr !== 'string' || !addr.trim()) return 'unknown';
  const clean = addr.trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (!clean) return 'unknown';
  if (clean.startsWith('::ffff:')) {
    const tail = clean.slice(7);
    if (net.isIP(tail) === 4) return tail;
  }
  const family = net.isIP(clean);
  if (family === 4) return clean;
  if (family === 6) {
    const g = parseIpv6Words(clean);
    if (g) {
      if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0 && g[6] === 0 && g[7] === 1) {
        return '::1';
      }
      if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
        return `${(g[6] >>> 8) & 0xff}.${g[6] & 0xff}.${(g[7] >>> 8) & 0xff}.${g[7] & 0xff}`;
      }
      if (ipv6Prefix === 48) {
        return `${g[0].toString(16)}:${g[1].toString(16)}:${g[2].toString(16)}::/48`;
      }
      return `${g[0].toString(16)}:${g[1].toString(16)}:${g[2].toString(16)}:${g[3].toString(16)}::/64`;
    }
  }
  return clean.slice(0, 64);
}

/**
 * Parse a single IPv4 or IPv6 literal into `{ family, bits }` (BigInt of 32 or 128 bits), unwrapping IPv4-mapped IPv6
 * (`::ffff:a.b.c.d` and hex form) to IPv4 so IPv4 rules match dual-stack sockets. Returns null on invalid input.
 */
function parseIpBits(raw) {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (!clean) return null;
  if (clean.startsWith('::ffff:')) {
    const tail = clean.slice(7);
    if (net.isIP(tail) === 4) return parseIpBits(tail);
  }
  const family = net.isIP(clean);
  if (family === 4) {
    const w = parseIpv4ToWords(clean);
    if (!w) return null;
    return { family: 4, bits: (BigInt(w[0]) << 16n) | BigInt(w[1]) };
  }
  if (family === 6) {
    const g = parseIpv6Words(clean);
    if (!g) return null;
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
      return { family: 4, bits: (BigInt(g[6]) << 16n) | BigInt(g[7]) };
    }
    let bits = 0n;
    for (let i = 0; i < 8; i += 1) bits = (bits << 16n) | BigInt(g[i]);
    return { family: 6, bits };
  }
  return null;
}

/**
 * Widest single CIDR and combined unique address coverage allowed for `TAPESTRY_MCP_TRUSTED_PROXY`
 * (ADR mcp-server/0006 Amendment 3):
 * - IPv4: single CIDR at most `/8`, combined union at most `2^26` addresses (four `/8` blocks — covers RFC 1918,
 *   loopback, and typical edge proxy ranges while refusing broad swaths of the public internet).
 * - IPv6: single CIDR at most `/24`, combined union at most `2^106` addresses (four `/24` blocks — covers real
 *   proxy/CDN prefixes such as `/29` and `/32` while refusing global allocations).
 */
export const MIN_TRUSTED_PROXY_IPV4_PREFIX = 8;
export const MIN_TRUSTED_PROXY_IPV6_PREFIX = 24;
export const MAX_TRUSTED_PROXY_IPV4_ADDRESSES = 1n << 26n;
export const MAX_TRUSTED_PROXY_IPV6_ADDRESSES = 1n << 106n;

function mergedRangeCoverage(entries, maxBits) {
  if (entries.length === 0) return 0n;
  const intervals = entries.map((e) => {
    const start = e.network << e.shift;
    const size = 1n << e.shift;
    return [start, start + size - 1n];
  });
  intervals.sort((a, b) => (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : (a[1] > b[1] ? 1 : 0)))));
  let total = 0n;
  let [curStart, curEnd] = intervals[0];
  for (let i = 1; i < intervals.length; i += 1) {
    const [s, e] = intervals[i];
    if (s <= curEnd + 1n) {
      if (e > curEnd) curEnd = e;
    } else {
      total += curEnd - curStart + 1n;
      curStart = s;
      curEnd = e;
    }
  }
  total += curEnd - curStart + 1n;
  const maxSpace = 1n << BigInt(maxBits);
  return total > maxSpace ? maxSpace : total;
}

/**
 * Parse `TAPESTRY_MCP_TRUSTED_PROXY` (comma-separated IPv4/IPv6 addresses or CIDRs) into frozen matcher entries.
 * Refuses comma-only or empty segments, invalid addresses, non-integer prefixes, `/0` wildcards, single CIDRs wider
 * than `/8` (IPv4) or `/24` (IPv6), and combined ranges exceeding `MAX_TRUSTED_PROXY_IPV4_ADDRESSES` or
 * `MAX_TRUSTED_PROXY_IPV6_ADDRESSES`.
 */
export function parseTrustedProxies(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const rawParts = String(raw).split(',');
  const items = rawParts.map((s) => s.trim());
  if (items.length === 0 || items.some((s) => s === '')) {
    throw new Error('TAPESTRY_MCP_TRUSTED_PROXY must name at least one IP address or CIDR with no empty comma-separated entries.');
  }
  const out = [];
  const v4Entries = [];
  const v6Entries = [];
  for (const item of items) {
    const slash = item.indexOf('/');
    const addrPart = slash >= 0 ? item.slice(0, slash).trim() : item;
    const parsed = parseIpBits(addrPart);
    if (!parsed) {
      throw new Error(`TAPESTRY_MCP_TRUSTED_PROXY contains an invalid IP or CIDR: '${item}'.`);
    }
    const maxPrefix = parsed.family === 4 ? 32 : 128;
    const minPrefix = parsed.family === 4 ? MIN_TRUSTED_PROXY_IPV4_PREFIX : MIN_TRUSTED_PROXY_IPV6_PREFIX;
    let prefix = maxPrefix;
    if (slash >= 0) {
      const pStr = item.slice(slash + 1).trim();
      if (!/^\d+$/.test(pStr)) {
        throw new Error(`TAPESTRY_MCP_TRUSTED_PROXY contains an invalid CIDR prefix: '${item}'.`);
      }
      prefix = Number(pStr);
      if (prefix < 1 || prefix > maxPrefix) {
        throw new Error(`TAPESTRY_MCP_TRUSTED_PROXY CIDR prefix must be between 1 and ${maxPrefix} (wildcards like /0 are refused): '${item}'.`);
      }
      if (prefix < minPrefix) {
        throw new Error(`TAPESTRY_MCP_TRUSTED_PROXY CIDR '${item}' is too wide (IPv${parsed.family} minimum prefix is /${minPrefix}).`);
      }
    }
    const shift = BigInt(maxPrefix - prefix);
    const network = parsed.bits >> shift;
    const entry = Object.freeze({ family: parsed.family, prefix, shift, network, raw: item });
    out.push(entry);
    if (parsed.family === 4) v4Entries.push(entry);
    else v6Entries.push(entry);
  }
  if (mergedRangeCoverage(v4Entries, 32) > MAX_TRUSTED_PROXY_IPV4_ADDRESSES) {
    throw new Error(`TAPESTRY_MCP_TRUSTED_PROXY combined IPv4 coverage is too wide (at most four /${MIN_TRUSTED_PROXY_IPV4_PREFIX} blocks allowed).`);
  }
  if (mergedRangeCoverage(v6Entries, 128) > MAX_TRUSTED_PROXY_IPV6_ADDRESSES) {
    throw new Error(`TAPESTRY_MCP_TRUSTED_PROXY combined IPv6 coverage is too wide (at most four /${MIN_TRUSTED_PROXY_IPV6_PREFIX} blocks allowed).`);
  }
  return Object.freeze(out);
}

/**
 * Parse one forwarded address entry: bare IPv4, `IPv4:port`, bare IPv6, `[IPv6]`, or `[IPv6]:port`.
 * Returns the clean IP string (without port/brackets) when valid, or `null` when unreadable.
 */
function parseForwardedIp(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return null;
  // Bracketed IPv6, optionally with `:port`
  if (trimmed.startsWith('[')) {
    const close = trimmed.indexOf(']');
    if (close <= 1) return null;
    const host = trimmed.slice(1, close);
    const rest = trimmed.slice(close + 1);
    if (rest) {
      if (!/^:(\d{1,5})$/.test(rest)) return null;
      const port = Number(rest.slice(1));
      if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    }
    return net.isIP(host) === 6 ? host : null;
  }
  // Bare IPv4 or IPv6
  if (net.isIP(trimmed) !== 0) return trimmed;
  // IPv4:port (single colon)
  const colon = trimmed.indexOf(':');
  if (colon > 0 && trimmed.indexOf(':', colon + 1) === -1) {
    const host = trimmed.slice(0, colon);
    const portStr = trimmed.slice(colon + 1);
    if (!/^\d{1,5}$/.test(portStr)) return null;
    const port = Number(portStr);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    return net.isIP(host) === 4 ? host : null;
  }
  return null;
}

/** Whether `remoteAddress` matches any entry in `trustedProxies`. */
export function isTrustedProxy(remoteAddress, trustedProxies) {
  if (!Array.isArray(trustedProxies) || trustedProxies.length === 0) return false;
  const parsed = parseIpBits(remoteAddress);
  if (!parsed) return false;
  for (const entry of trustedProxies) {
    if (entry.family === parsed.family && (parsed.bits >> entry.shift) === entry.network) return true;
  }
  return false;
}

const LOOPBACK_PROXIES = parseTrustedProxies('127.0.0.1,::1');

/**
 * Derive the caller's peer key for rate limiting.
 * - By default (`clientIpConfig` null), uses ONLY the socket remote address and ignores all forwarded headers.
 * - When `clientIpConfig` is `{ header, trustedProxies }`, reads `header` ONLY if `remoteAddress` matches
 *   `trustedProxies`, scanning comma-separated entries right-to-left:
 *   - Parses bare IPv4/IPv6 and `ip:port` / `[ipv6]:port` forms.
 *   - Stops immediately at the first unreadable entry (never skipping past it to caller-supplied values on the left)
 *     and falls back to the proxy's socket `remoteAddress`.
 *   - Returns the rightmost valid IP outside `trustedProxies`, or `remoteAddress` if every entry was a trusted proxy.
 * - Legacy string form (`extractPeerKey(req, remote, 'cf-connecting-ip')`) trusts only `SINGLE_VALUE_CLIENT_IP_HEADERS`
 *   on loopback socket addresses.
 */
export function extractPeerKey(request, remoteAddress, clientIpConfig = null, opts = {}) {
  let header = null;
  let trustedProxies = null;
  if (typeof clientIpConfig === 'string' && SINGLE_VALUE_CLIENT_IP_HEADERS.includes(clientIpConfig.toLowerCase())) {
    header = clientIpConfig.toLowerCase();
    trustedProxies = LOOPBACK_PROXIES;
  } else if (clientIpConfig && typeof clientIpConfig === 'object' && typeof clientIpConfig.header === 'string') {
    header = clientIpConfig.header.toLowerCase();
    trustedProxies = Array.isArray(clientIpConfig.trustedProxies) ? clientIpConfig.trustedProxies : null;
  }
  if (header && trustedProxies && isTrustedProxy(remoteAddress, trustedProxies) && request && request.headers) {
    const raw = request.headers.get(header);
    if (typeof raw === 'string' && raw.trim()) {
      const parts = raw.split(',');
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const candidate = parseForwardedIp(parts[i]);
        if (!candidate) break;
        if (!isTrustedProxy(candidate, trustedProxies)) {
          return normalizeRemoteAddress(candidate, opts);
        }
      }
    }
  }
  return normalizeRemoteAddress(remoteAddress, opts);
}

function refillBucket(b, t) {
  b.tokens = Math.min(b.capacity, b.tokens + (t - b.at) * b.refillPerMs);
  b.at = t;
}

function pruneFullBuckets(map, t) {
  for (const [k, b] of map) {
    refillBucket(b, t);
    if (b.tokens >= b.capacity) map.delete(k);
  }
}

function bloomIndices(salt, route, key) {
  const d = crypto.createHash('sha256').update(salt).update(route).update('\0').update(key).digest();
  return [
    ((d[0] << 16) | (d[1] << 8) | d[2]) & EXHAUSTED_BLOOM_MASK,
    ((d[3] << 16) | (d[4] << 8) | d[5]) & EXHAUSTED_BLOOM_MASK,
    ((d[6] << 16) | (d[7] << 8) | d[8]) & EXHAUSTED_BLOOM_MASK,
  ];
}

function bloomAdd(bits, indices) {
  for (const idx of indices) bits[idx >>> 3] |= (1 << (idx & 7));
}

function bloomHas(bits, indices) {
  if (!bits) return false;
  for (const idx of indices) {
    if ((bits[idx >>> 3] & (1 << (idx & 7))) === 0) return false;
  }
  return true;
}

export function createRateLimiter(
  perMinute = DEFAULT_RATE_LIMITS,
  now = () => Date.now(),
  { maxCallerBuckets = DEFAULT_MAX_CALLER_BUCKETS, maxOwnerBuckets = DEFAULT_MAX_OWNER_BUCKETS } = {},
) {
  const bloomSalt = crypto.randomBytes(16);
  const routes = new Map();
  const routeNames = new Set([...LIMITED_ROUTES, ...Object.keys(perMinute || {})]);
  for (const route of routeNames) {
    const capacity = perMinute[route];
    if (typeof capacity !== 'number' || !Number.isFinite(capacity) || capacity <= 0) continue;
    routes.set(route, {
      name: route,
      capacity,
      refillPerMs: capacity / 60000,
      owner: new Map(),
      caller: new Map(),
      exhaustedEpoch: null,
      currExhausted: null,
      currExhaustedCount: 0,
      prevExhausted: null,
    });
  }

  function rotateExhausted(state, t) {
    const epoch = Math.floor(t / EXHAUSTED_ROTATE_MS);
    if (state.exhaustedEpoch === null) {
      state.exhaustedEpoch = epoch;
      return;
    }
    const delta = epoch - state.exhaustedEpoch;
    if (delta <= 0) return;
    if (delta === 1) {
      state.prevExhausted = state.currExhausted;
      state.currExhausted = null;
      state.currExhaustedCount = 0;
    } else {
      state.prevExhausted = null;
      state.currExhausted = null;
      state.currExhaustedCount = 0;
    }
    state.exhaustedEpoch = epoch;
  }

  function recordExhausted(state, key, t) {
    rotateExhausted(state, t);
    if (state.currExhaustedCount >= EXHAUSTED_MAX_ENTRIES) return;
    if (!state.currExhausted) state.currExhausted = new Uint8Array(EXHAUSTED_BLOOM_BYTES);
    bloomAdd(state.currExhausted, bloomIndices(bloomSalt, state.name, key));
    state.currExhaustedCount += 1;
  }

  function isRememberedExhausted(state, key, t) {
    if (!state.currExhausted && !state.prevExhausted) return false;
    rotateExhausted(state, t);
    if (!state.currExhausted && !state.prevExhausted) return false;
    const indices = bloomIndices(bloomSalt, state.name, key);
    return bloomHas(state.currExhausted, indices) || bloomHas(state.prevExhausted, indices);
  }

  function getOrCreateBucket(state, lane, rawKey, t) {
    const isOwner = lane === 'owner';
    const map = isOwner ? state.owner : state.caller;
    const cap = isOwner ? maxOwnerBuckets : maxCallerBuckets;
    const key = typeof rawKey === 'string' && rawKey ? rawKey : 'default';

    let bucket = map.get(key);
    if (bucket) {
      refillBucket(bucket, t);
      // Refresh LRU insertion order so active callers stay in the table ahead of untouched entries.
      map.delete(key);
      map.set(key, bucket);
      return bucket;
    }

    if (map.size >= cap) {
      pruneFullBuckets(map, t);
    }
    if (map.size >= cap) {
      // Evict the entry with the highest remaining tokens (tie-break: oldest / LRU in Map order),
      // so one-shot decoys never displace exhausted buckets.
      let victimKey;
      let victimBucket;
      let bestTokens = -1;
      for (const [k, b] of map) {
        if (b.tokens > bestTokens) {
          bestTokens = b.tokens;
          victimKey = k;
          victimBucket = b;
        }
      }
      if (victimKey !== undefined) {
        map.delete(victimKey);
        if (!isOwner && victimBucket && victimBucket.tokens < 1) {
          recordExhausted(state, victimKey, t);
        }
      }
    }

    const rememberedExhausted = !isOwner && isRememberedExhausted(state, key, t);
    bucket = {
      capacity: state.capacity,
      tokens: rememberedExhausted ? 0 : state.capacity,
      refillPerMs: state.refillPerMs,
      at: t,
    };
    map.set(key, bucket);
    return bucket;
  }

  return {
    take(route, key = 'default', { lane = 'caller' } = {}) {
      const state = routes.get(route);
      if (!state) return { ok: true, retryAfterSec: 0 };
      const t = now();
      const b = getOrCreateBucket(state, lane, key, t);
      if (b.tokens >= 1) {
        b.tokens -= 1;
        return { ok: true, retryAfterSec: 0 };
      }
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((1 - b.tokens) / b.refillPerMs / 1000)) };
    },
    stats() {
      const callerBuckets = {};
      const ownerBuckets = {};
      for (const [route, state] of routes) {
        callerBuckets[route] = state.caller.size;
        ownerBuckets[route] = state.owner.size;
      }
      return { callerBuckets, ownerBuckets };
    },
  };
}

/**
 * Exact sliding-window rate limiter used for per-grant remote HTTP writes (ADR mcp-server/0007).
 * Guarantees that strictly at most `limit` writes pass in ANY rolling 60-second window (including the first 60
 * seconds), matching "at most N writes per minute" without a 2x token-bucket initial burst.
 * Implements the same `take(route, key, opts) => { ok, retryAfterSec }` interface as `createRateLimiter`.
 */
export function createSlidingWindowLimiter(
  perMinute = { write: 30 },
  now = () => Date.now(),
  { windowMs = 60_000, maxBuckets = DEFAULT_MAX_OWNER_BUCKETS } = {},
) {
  const routes = new Map();
  for (const [route, limit] of Object.entries(perMinute || {})) {
    if (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0) continue;
    routes.set(route, { limit: Math.floor(limit), buckets: new Map() });
  }

  return {
    take(route, rawKey = 'default') {
      const state = routes.get(route);
      if (!state) return { ok: true, retryAfterSec: 0 };
      const key = typeof rawKey === 'string' && rawKey ? rawKey : 'default';
      const t = now();
      const cutoff = t - windowMs;
      let stamps = state.buckets.get(key);
      if (stamps) {
        stamps = stamps.filter((ts) => ts > cutoff);
        if (stamps.length === 0) state.buckets.delete(key);
      } else {
        stamps = [];
      }
      if (stamps.length >= state.limit) {
        state.buckets.delete(key);
        state.buckets.set(key, stamps);
        const retryAfterSec = Math.max(1, Math.ceil((stamps[0] + windowMs - t) / 1000));
        return { ok: false, retryAfterSec };
      }
      if (!state.buckets.has(key) && state.buckets.size >= maxBuckets) {
        for (const [k, s] of state.buckets) {
          const kept = s.filter((ts) => ts > cutoff);
          if (kept.length === 0) state.buckets.delete(k);
          else if (kept.length !== s.length) state.buckets.set(k, kept);
        }
        if (state.buckets.size >= maxBuckets) {
          const oldest = state.buckets.keys().next().value;
          if (oldest !== undefined) state.buckets.delete(oldest);
        }
      }
      stamps.push(t);
      state.buckets.delete(key);
      state.buckets.set(key, stamps);
      return { ok: true, retryAfterSec: 0 };
    },
    stats() {
      const buckets = {};
      for (const [route, state] of routes) buckets[route] = state.buckets.size;
      return { buckets };
    },
  };
}
