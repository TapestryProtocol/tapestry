/**
 * The brain's address as the instructions show it (ADR mcp-server/0001, Amendment 2026-12-30).
 * The origin comes from the CLI library's own instance setting, already checked, through `client.js`.
 *
 * Imports nothing from the MCP SDK or any transport.
 */

import { isLoopbackHostname } from './oauth/redirects.js';

function isThisMachine(hostname) {
  return isLoopbackHostname(hostname) || hostname.toLowerCase().endsWith('.localhost');
}

/**
 * The host, with its port when it has one, of the instance's origin: `book.tapestry.ninja`, `localhost:8080`.
 * Null when there is no address a person could use: no origin, one that can't be read, or an instance on the
 * connector's own machine while the connector serves other machines at `publicUrl`. There, `localhost` would name the
 * reader's computer and not the brain's, and `publicUrl` is the connector's address, which need not be the brain's.
 */
export function brainAddressOf(origin, { publicUrl = null } = {}) {
  let instance;
  try { instance = new URL(origin); } catch { return null; }
  if (!instance.host) return null;
  const servesOthers = Boolean(publicUrl) && !isThisMachine(new URL(publicUrl).hostname);
  return servesOthers && isThisMachine(instance.hostname) ? null : instance.host;
}
