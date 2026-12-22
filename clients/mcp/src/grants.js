/**
 * `tapestry-mcp grants list` and `tapestry-mcp grants revoke <id>` (ADR mcp-server/0003, M1 of the security review).
 *
 * A grant is one approval on the consent page: the client, the key that signed, and the tokens issued from it.
 * `list` reads the OAuth store without changing it. `revoke` never writes the store, which a running server owns: it
 * adds the grant id to the store's revocation file, and the server applies that before it answers its next token or
 * `/mcp` request, with no restart. A server that is not running applies it when it next starts.
 *
 * Talks to no instance and needs no key: it reads only `TAPESTRY_MCP_OAUTH_STORE` or the CLI's home.
 */

import { resolveStorePath } from './http-config.js';
import { readStoreSnapshot, requestGrantRevocation } from './oauth/store.js';

const USAGE = 'Usage: tapestry-mcp grants list [--json] | tapestry-mcp grants revoke <grant-id>';

function iso(ms) {
  return typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).toISOString() : '-';
}

function isExpired(ts, now) {
  return typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;
}

function stateOf(g, pendingGrants, pendingBrowsers, now) {
  if (g.revoked) return 'revoked';
  if (pendingGrants.has(g.id) || (g.pairingId && pendingBrowsers.has(g.pairingId))) return 'revoking';
  if (isExpired(g.expiresAt, now) || (g.maxExpiresAt !== undefined && g.maxExpiresAt !== null && isExpired(g.maxExpiresAt, now))) {
    return 'expired';
  }
  return 'active';
}

/** Run the command. Returns the exit code; writes to `out` and `err`. */
export function runGrantsCommand(args, { env = process.env, out = (s) => process.stdout.write(s), err = (s) => process.stderr.write(s) } = {}) {
  const [sub, ...rest] = args;
  const storePath = resolveStorePath(env);
  if (sub === 'list') {
    const json = rest.includes('--json');
    if (rest.some((a) => a !== '--json')) { err(`${USAGE}\n`); return 2; }
    const snap = readStoreSnapshot(storePath);
    const pendingGrants = new Set(snap.revocationRequested);
    const pendingBrowsers = new Set(snap.browserRevocationRequested);
    const now = Date.now();
    const rows = snap.grants
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((g) => ({
        id: g.id,
        state: stateOf(g, pendingGrants, pendingBrowsers, now),
        client_id: g.clientId,
        client_name: g.clientName || (snap.clients[g.clientId] && snap.clients[g.clientId].client_name) || null,
        pubkey: g.pubkey,
        pairing_id: g.pairingId || null,
        scope: g.scope,
        writes: g.writes || 'off',
        created_at: iso(g.createdAt),
        last_used_at: iso(g.lastUsedAt),
        expires_at: iso(g.expiresAt),
        max_expires_at: iso(g.maxExpiresAt),
      }));
    if (json) {
      out(`${JSON.stringify({ store: storePath, grants: rows }, null, 2)}\n`);
      return 0;
    }
    if (rows.length === 0) {
      out(`No grants in ${storePath}.\n`);
      return 0;
    }
    for (const r of rows) {
      out(`${r.id}  ${r.state}  ${r.client_name || '(no name)'}  ${r.client_id}  key ${r.pubkey.slice(0, 12)}…  scope "${r.scope}"  writes ${r.writes}  `
        + `created ${r.created_at}  last used ${r.last_used_at}  ends ${r.expires_at}\n`);
    }
    return 0;
  }
  if (sub === 'revoke') {
    if (rest.length !== 1 || !rest[0]) { err(`${USAGE}\n`); return 2; }
    const result = requestGrantRevocation(storePath, rest[0]);
    if (!result.ok) {
      err(`tapestry-mcp: no grant '${rest[0]}' in ${storePath}. List them with: tapestry-mcp grants list\n`);
      return 1;
    }
    out(`Revoked ${rest[0]}. A running server stops honouring its tokens at its next request.\n`);
    return 0;
  }
  err(`${USAGE}\n`);
  return 2;
}
