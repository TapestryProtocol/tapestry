/**
 * `tapestry-mcp grants list` and `tapestry-mcp grants revoke <id>` (ADR mcp-server/0003).
 *
 * Uses the shared `owner-view` interface (`createFileOwnerView`): `list` reads the OAuth store without changing it,
 * and `revoke` adds the grant id to the store's revocation file so a running server applies it before its next
 * token or `/mcp` request with no restart.
 *
 * Talks to no instance and needs no key: it reads only `TAPESTRY_MCP_OAUTH_STORE` or the CLI's home.
 */

import { resolveStorePath } from './http-config.js';
import { sanitizeClientNameForDisplay } from './oauth/consent.js';
import { assertOwnerView, createFileOwnerView } from './oauth/owner-view.js';

const USAGE = 'Usage: tapestry-mcp grants list [--json] | tapestry-mcp grants revoke <grant-id>';

/** Run the command. Returns the exit code; writes to `out` and `err`. */
export function runGrantsCommand(args, { env = process.env, out = (s) => process.stdout.write(s), err = (s) => process.stderr.write(s) } = {}) {
  const [sub, ...rest] = args;
  const storePath = resolveStorePath(env);
  const view = assertOwnerView(createFileOwnerView({ storePath }));
  if (sub === 'list') {
    const json = rest.includes('--json');
    if (rest.some((a) => a !== '--json')) { err(`${USAGE}\n`); return 2; }
    const rows = view.listGrants();
    if (json) {
      out(`${JSON.stringify({ store: storePath, grants: rows }, null, 2)}\n`);
      return 0;
    }
    if (rows.length === 0) {
      out(`No grants in ${storePath}.\n`);
      return 0;
    }
    for (const r of rows) {
      const displayName = r.client_name ? sanitizeClientNameForDisplay(r.client_name) : '(no name)';
      const displayId = r.client_id ? sanitizeClientNameForDisplay(r.client_id) : '-';
      out(`${r.id}  ${r.state}  ${displayName}  ${displayId}  key ${r.pubkey.slice(0, 12)}…  scope "${r.scope}"  writes ${r.writes}  `
        + `created ${r.created_at}  last used ${r.last_used_at}  ends ${r.expires_at}\n`);
    }
    return 0;
  }
  if (sub === 'revoke') {
    if (rest.length !== 1 || !rest[0]) { err(`${USAGE}\n`); return 2; }
    const result = view.revokeGrant(rest[0]);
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
