/**
 * Per-caller request limits with isolated owner lanes (N2; ADR mcp-server/0003 Decision 7, ADR mcp-server/0006).
 *
 * Each OAuth route keeps two separate bounded token-bucket maps:
 *   - `owner`: keyed by a verified, live owner credential (`paired:<browserId>`, `grant:<grantId>`,
 *     `authcode:<clientId>`, `pair:<tokenId>`). An unauthenticated flood cannot touch or evict these buckets.
 *   - `caller`: keyed by peer address (`peer:<ip>`, from socket remoteAddress by default; never trusts forwarded
 *     headers unless `TAPESTRY_MCP_CLIENT_IP_HEADER` is explicitly set to an allowlisted single-value proxy header on
 *     a loopback-bound server with a non-loopback `https://` public URL). IPv6 addresses are grouped by `/64` so one
 *     subnet cannot fill the table. Bounded at `maxCallerBuckets` using refilled-bucket pruning + LRU eviction (no
 *     shared overflow bucket that could be poisoned to lock out fresh honest callers).
 *
 * Replaceable alone: anything with `take(route, key, { lane }) => { ok, retryAfterSec }` will do.
 */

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

const DEFAULT_MAX_CALLER_BUCKETS = 1024;
const DEFAULT_MAX_OWNER_BUCKETS = 256;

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
 * - Groups all other IPv6 addresses to their `/64` prefix (`w0:w1:w2:w3::/64`) so one host cannot rotate addresses.
 */
export function normalizeRemoteAddress(addr) {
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
      return `${g[0].toString(16)}:${g[1].toString(16)}:${g[2].toString(16)}:${g[3].toString(16)}::/64`;
    }
  }
  return clean.slice(0, 64);
}

/**
 * Derive the caller's peer key for rate limiting.
 * By default (`clientIpHeader` null), uses ONLY the socket remote address and ignores all forwarded headers.
 * When `clientIpHeader` is explicitly configured (an allowlisted proxy-overwritten header such as `CF-Connecting-IP`
 * on a loopback-bound server), reads the rightmost non-empty value and normalizes IPv6 to `/64`.
 */
export function extractPeerKey(request, remoteAddress, clientIpHeader = null) {
  if (clientIpHeader && request && request.headers) {
    const raw = request.headers.get(clientIpHeader);
    if (typeof raw === 'string' && raw.trim()) {
      const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
      const rightmost = parts.length > 0 ? parts[parts.length - 1].slice(0, 64) : '';
      if (rightmost) return normalizeRemoteAddress(rightmost);
    }
  }
  return normalizeRemoteAddress(remoteAddress);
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

export function createRateLimiter(
  perMinute = DEFAULT_RATE_LIMITS,
  now = () => Date.now(),
  { maxCallerBuckets = DEFAULT_MAX_CALLER_BUCKETS, maxOwnerBuckets = DEFAULT_MAX_OWNER_BUCKETS } = {},
) {
  const routes = new Map();
  for (const route of LIMITED_ROUTES) {
    const capacity = perMinute[route];
    routes.set(route, {
      capacity,
      refillPerMs: capacity / 60000,
      owner: new Map(),
      caller: new Map(),
    });
  }

  function getOrCreateBucket(state, lane, rawKey, t) {
    const isOwner = lane === 'owner';
    const map = isOwner ? state.owner : state.caller;
    const cap = isOwner ? maxOwnerBuckets : maxCallerBuckets;
    const key = typeof rawKey === 'string' && rawKey ? rawKey : 'default';

    let bucket = map.get(key);
    if (bucket) {
      refillBucket(bucket, t);
      // Refresh LRU insertion order so active callers stay in the table and stay throttled.
      map.delete(key);
      map.set(key, bucket);
      return bucket;
    }

    if (map.size >= cap) {
      pruneFullBuckets(map, t);
    }
    if (map.size >= cap) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }

    bucket = { capacity: state.capacity, tokens: state.capacity, refillPerMs: state.refillPerMs, at: t };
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
