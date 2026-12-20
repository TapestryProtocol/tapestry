/**
 * Request limits for the routes an unauthenticated caller can reach (ADR mcp-server/0003, H2 of the security review).
 *
 * One token bucket per route, shared by every caller. The server sits behind a tunnel, so the peer address is the
 * tunnel's and forwarded headers can be forged; a per-caller limit would trust one or the other. A shared bucket
 * holds without either: a flood can use up a route's budget for a minute, but it cannot grow memory or the store.
 * The owner's own sign-in then waits for the bucket to refill, which the 429's Retry-After says.
 *
 * Replaceable alone: anything with `take(route) => { ok, retryAfterSec }` will do.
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

export function createRateLimiter(perMinute = DEFAULT_RATE_LIMITS, now = () => Date.now()) {
  const buckets = new Map();
  for (const route of LIMITED_ROUTES) {
    const capacity = perMinute[route];
    buckets.set(route, { capacity, tokens: capacity, refillPerMs: capacity / 60000, at: now() });
  }
  return {
    take(route) {
      const b = buckets.get(route);
      if (!b) return { ok: true, retryAfterSec: 0 };
      const t = now();
      b.tokens = Math.min(b.capacity, b.tokens + (t - b.at) * b.refillPerMs);
      b.at = t;
      if (b.tokens >= 1) {
        b.tokens -= 1;
        return { ok: true, retryAfterSec: 0 };
      }
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((1 - b.tokens) / b.refillPerMs / 1000)) };
    },
  };
}
