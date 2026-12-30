/**
 * The brain's address as the instructions show it (ADR mcp-server/0001, Amendment 2026-12-30), when the caller gives
 * none outright. The origin comes from the CLI library's own instance setting, already checked, through `client.js`.
 *
 * Imports nothing from the MCP SDK or any transport.
 */

import { isLoopbackHostname } from './oauth/redirects.js';

function isThisMachine(hostname) {
  return isLoopbackHostname(hostname) || hostname.toLowerCase().endsWith('.localhost');
}

/**
 * The host, with its port when it has one, of the instance's origin: `book.tapestry.ninja`, `localhost:8080`.
 * Null when there is no origin, when it can't be read, and whenever the connector serves other machines at `publicUrl`.
 * Such a connector may reach its brain by an inside name (a container's, a private address) that no person knows and
 * that should not be handed to an assistant's provider, and nothing here can tell an inside name from a public one.
 * `publicUrl` is no substitute: it is the connector's address, which need not be the brain's.
 */
export function brainAddressOf(origin, { publicUrl = null } = {}) {
  if (publicUrl && !isThisMachine(new URL(publicUrl).hostname)) return null;
  try { return new URL(origin).host || null; } catch { return null; }
}
