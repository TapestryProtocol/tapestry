/**
 * Per-caller request limits with isolated owner lanes (N2; ADR mcp-server/0003 Decision 7, ADR mcp-server/0006).
 *
 * Each OAuth route keeps two separate bounded token-bucket maps:
 *   - `owner`: keyed by a verified, live owner credential (`paired:<browserId>`, `grant:<grantId>`,
 *     `authcode:<clientId>`, `pair:<tokenId>`). An unauthenticated flood cannot touch or evict these buckets.
 *   - `caller`: keyed by peer address (`peer:<ip>`, from socket remoteAddress by default; never trusts forwarded
 *     headers unless `TAPESTRY_MCP_CLIENT_IP_HEADER` is explicitly configured on an https public URL). Bounded at
 *     `maxCallerBuckets` with refilled-bucket pruning and an overflow bucket so memory stays O(1).
 *
 * Replaceable alone: anything with `take(route, key, { lane }) => { ok, retryAfterSec }` will do.
 */

export const LIMITED_ROUTES = Object.freeze(['pair', 'register', 'authorize', 'consent', 'token']);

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
const OVERFLOW_KEY = '__overflow__';

export function normalizeRemoteAddress(addr) {
  if (typeof addr !== 'string' || !addr.trim()) return 'unknown';
  const clean = addr.trim().toLowerCase();
  if (clean.startsWith('::ffff:')) return clean.slice(7);
  return clean;
}

/**
 * Derive the caller's peer key for rate limiting.
 * By default (`clientIpHeader` null), uses ONLY the socket remote address and ignores all forwarded headers.
 * When `clientIpHeader` is explicitly configured (for example `CF-Connecting-IP` behind a trusted tunnel), reads
 * that header's first value and falls back to the socket remote address.
 */
export function extractPeerKey(request, remoteAddress, clientIpHeader = null) {
  if (clientIpHeader && request && request.headers) {
    const raw = request.headers.get(clientIpHeader);
    if (typeof raw === 'string' && raw.trim()) {
      const first = raw.split(',')[0].trim().slice(0, 64);
      if (first) return first.toLowerCase();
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
    if (k === OVERFLOW_KEY) continue;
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
      return bucket;
    }

    if (map.size >= cap) {
      pruneFullBuckets(map, t);
    }
    if (map.size >= cap) {
      if (isOwner) {
        const oldest = map.keys().next().value;
        if (oldest !== undefined) map.delete(oldest);
      } else {
        let overflow = map.get(OVERFLOW_KEY);
        if (!overflow) {
          overflow = { capacity: state.capacity, tokens: state.capacity, refillPerMs: state.refillPerMs, at: t };
          map.set(OVERFLOW_KEY, overflow);
        } else {
          refillBucket(overflow, t);
        }
        return overflow;
      }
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
