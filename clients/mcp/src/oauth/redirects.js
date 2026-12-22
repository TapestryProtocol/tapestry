/**
 * Redirect URI rules (ADR mcp-server/0003 Decision 4; RFC 9700 §4.1; RFC 8252 §7.3).
 *
 * `validateRedirectUri` is the shape every redirect must have. `parseRedirectAllowlist` reads
 * `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS`: exact URIs, comma-separated. One form is not exact, and is taken only when it is
 * listed: `http://127.0.0.1:*\/path` (or `localhost`, `[::1]`) admits that loopback path on any port, as RFC 8252
 * asks for native apps such as Claude Code. Whether to list it is the owner's decision; nothing admits it by default.
 *
 * Pure module: imports nothing.
 */

const FORBIDDEN_REDIRECT_SCHEMES = new Set(['javascript:', 'data:', 'vbscript:', 'file:', 'blob:']);
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const ANY_PORT_RE = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\*(\/[^?#]*)$/;
export const MAX_REDIRECT_URI_LENGTH = 2048;

export function isLoopbackHostname(hostname) {
  const h = String(hostname || '').toLowerCase();
  return LOOPBACK_HOSTS.has(h) || LOOPBACK_HOSTS.has(`[${h}]`);
}

/**
 * Validate a single OAuth redirect_uri: https, loopback http, or a custom app scheme; no fragment, no user info,
 * no unsafe scheme.
 */
export function validateRedirectUri(raw) {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_REDIRECT_URI_LENGTH) return false;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.hash || raw.includes('#')) return false;
  if (url.username || url.password) return false;
  if (FORBIDDEN_REDIRECT_SCHEMES.has(url.protocol)) return false;
  if (url.protocol === 'http:' && !isLoopbackHostname(url.hostname)) return false;
  return true;
}

/**
 * Parse the allowlist. Returns null when unset (then any valid redirect is admitted, which `http-config.js` permits
 * only on a loopback public URL). Throws naming the setting on a bad entry.
 */
export function parseRedirectAllowlist(raw, name = 'TAPESTRY_MCP_ALLOWED_REDIRECT_URIS') {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const exact = new Set();
  const anyPort = [];
  for (const item of String(raw).split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = item.match(ANY_PORT_RE);
    if (m) {
      anyPort.push({ hostname: m[1], path: m[2] });
      continue;
    }
    if (item.includes('*')) throw new Error(`${name}: '${item}' has a wildcard; only http://127.0.0.1:*/path (or localhost, [::1]) may.`);
    if (!validateRedirectUri(item)) throw new Error(`${name} contains an invalid redirect URI: '${item}'.`);
    exact.add(item);
  }
  if (exact.size === 0 && anyPort.length === 0) return null;
  return Object.freeze({ exact, anyPort: Object.freeze(anyPort) });
}

function anyPortRuleFor(allowlist, uri) {
  if (!allowlist || allowlist.anyPort.length === 0) return null;
  let u;
  try { u = new URL(uri); } catch { return null; }
  if (u.protocol !== 'http:' || u.search || u.hash) return null;
  const host = u.hostname;
  return allowlist.anyPort.find((r) => r.hostname === host && r.path === u.pathname) || null;
}

/** Is this redirect URI admitted by the allowlist (true when there is none)? */
export function isRedirectAllowed(allowlist, uri) {
  if (!allowlist) return true;
  return allowlist.exact.has(uri) || anyPortRuleFor(allowlist, uri) !== null;
}

/**
 * Does `requested` match one of the client's registered redirects? Exact string match, except that a loopback URI
 * admitted by a listed any-port rule matches a registered URI under the same rule whatever the port.
 */
export function matchesRegisteredRedirect(allowlist, registered, requested) {
  if (typeof requested !== 'string' || !requested || !Array.isArray(registered)) return false;
  if (registered.includes(requested)) return true;
  const rule = anyPortRuleFor(allowlist, requested);
  return rule !== null && registered.some((r) => anyPortRuleFor(allowlist, r) === rule);
}
