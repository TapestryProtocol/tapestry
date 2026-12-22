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

export const LIMITED_ROUTES = Object.freeze(['pair', 'register', 'authorize', 'consent', 'token']);

/**
 * Only single-value headers that a reverse proxy or tunnel overwrites (never client-appended lists such as
 * `X-Forwarded-For` or `Forwarded`) may be configured via `TAPESTRY_MCP_CLIENT_IP_HEADER`.
 */
export const ALLOWED_CLIENT_IP_HEADERS = Object.freeze([
  'cf-connecting-ip',
  'true-client-ip',
  'fly-client-ip',
  'fastly-client-ip',
  'x-real-ip',
]);

export const DEFAULT_RATE_LIMITS = Object.freeze({
  pair: 20,
  register: 10,
  authorize: 60,
  consent: 30,
  token: 60,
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
 * Derive the caller's peer key for rate limiting.
 * By default (`clientIpHeader` null), uses ONLY the socket remote address and ignores all forwarded headers.
 * When `clientIpHeader` is explicitly configured (an allowlisted proxy-overwritten header such as `CF-Connecting-IP`
 * on a loopback-bound server), reads the rightmost non-empty value and normalizes IPv6 to the requested prefix.
 */
export function extractPeerKey(request, remoteAddress, clientIpHeader = null, opts = {}) {
  if (clientIpHeader && request && request.headers) {
    const raw = request.headers.get(clientIpHeader);
    if (typeof raw === 'string' && raw.trim()) {
      const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
      const rightmost = parts.length > 0 ? parts[parts.length - 1].slice(0, 64) : '';
      if (rightmost) return normalizeRemoteAddress(rightmost, opts);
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
  for (const route of LIMITED_ROUTES) {
    const capacity = perMinute[route];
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
