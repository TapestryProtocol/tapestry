/**
 * `tapestry-mcp pair` — issue one-time browser pairing links and codes, list paired browsers, and revoke one
 * (ADR mcp-server/0006).
 *
 * Usage:
 *   tapestry-mcp pair [--label <name>] [--ttl <seconds>] [--public-url <url>] [--json]
 *   tapestry-mcp pair list [--json]
 *   tapestry-mcp pair revoke <browser-id>
 *
 * Uses the `PairingLinkIssuer` interface (`createFilePairingIssuer`) and never writes the main store file owned by
 * a running server. Talks to no instance and needs no key: reads only `TAPESTRY_MCP_OAUTH_STORE` / `TAPESTRY_HOME`.
 */

import { resolveStorePath, parsePublicUrl, parsePositiveSeconds } from './http-config.js';
import { readStoreSnapshot } from './oauth/store.js';
import { sanitizeClientNameForDisplay } from './oauth/consent.js';
import { assertOwnerView, createFileOwnerView } from './oauth/owner-view.js';
import {
  createFilePairingIssuer,
  assertPairingIssuer,
  DEFAULT_PAIR_LINK_TTL_SEC,
  MAX_PAIR_LINK_TTL_SEC,
} from './oauth/pairing.js';

const USAGE = 'Usage: tapestry-mcp pair [--label <name>] [--ttl <seconds>] [--public-url <url>] [--json] | tapestry-mcp pair list [--json] | tapestry-mcp pair revoke <browser-id>';

function parseIssueArgs(args) {
  const opts = { label: null, ttl: null, publicUrl: null, json: false };
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--json') opts.json = true;
    else if (a === '--label' && i + 1 < args.length) opts.label = args[++i];
    else if (a.startsWith('--label=')) opts.label = a.slice('--label='.length);
    else if (a === '--ttl' && i + 1 < args.length) opts.ttl = args[++i];
    else if (a.startsWith('--ttl=')) opts.ttl = a.slice('--ttl='.length);
    else if (a === '--public-url' && i + 1 < args.length) opts.publicUrl = args[++i];
    else if (a.startsWith('--public-url=')) opts.publicUrl = a.slice('--public-url='.length);
    else return null;
  }
  return opts;
}

/** Run the command. Returns the exit code; writes to `out` and `err`. */
export async function runPairCommand(args, {
  env = process.env,
  out = (s) => process.stdout.write(s),
  err = (s) => process.stderr.write(s),
} = {}) {
  const [sub, ...rest] = args;
  const storePath = resolveStorePath(env);

  if (sub === 'list') {
    const json = rest.includes('--json');
    if (rest.some((a) => a !== '--json')) { err(`${USAGE}\n`); return 2; }
    const view = assertOwnerView(createFileOwnerView({ storePath }));
    const rows = view.listPairedBrowsers();
    if (json) {
      out(`${JSON.stringify({ store: storePath, browsers: rows }, null, 2)}\n`);
      return 0;
    }
    if (rows.length === 0) {
      out(`No paired browsers in ${storePath}.\n`);
      return 0;
    }
    for (const r of rows) {
      const keyPart = r.pubkey ? `  key ${r.pubkey.slice(0, 12)}…` : '';
      const displayLabel = r.label ? sanitizeClientNameForDisplay(r.label) : '(no label)';
      out(`${r.id}  ${r.state}  ${displayLabel}${keyPart}  created ${r.created_at}  last used ${r.last_used_at}  ends ${r.expires_at}\n`);
    }
    return 0;
  }

  if (sub === 'revoke') {
    if (rest.length !== 1 || !rest[0]) { err(`${USAGE}\n`); return 2; }
    const view = assertOwnerView(createFileOwnerView({ storePath }));
    const result = view.revokePairedBrowser(rest[0]);
    if (!result.ok) {
      err(`tapestry-mcp: no paired browser '${rest[0]}' in ${storePath}. List them with: tapestry-mcp pair list\n`);
      return 1;
    }
    out(`Revoked ${rest[0]} and any grants it approved. A running server stops honouring this browser and its grants at its next request.\n`);
    return 0;
  }

  if (sub && !sub.startsWith('-')) {
    err(`${USAGE}\n`);
    return 2;
  }

  const opts = parseIssueArgs(args);
  if (!opts) { err(`${USAGE}\n`); return 2; }

  const snap = readStoreSnapshot(storePath);
  const rawOrigin = opts.publicUrl !== null ? opts.publicUrl : (env.TAPESTRY_MCP_PUBLIC_URL || snap.meta.issuer || null);
  const publicOrigin = parsePublicUrl(rawOrigin);
  if (!publicOrigin) {
    err('tapestry-mcp: cannot determine the server origin for the pairing link. Start `tapestry-mcp --http` first, or pass --public-url / set TAPESTRY_MCP_PUBLIC_URL.\n');
    return 2;
  }

  const fallbackTtl = snap.meta.pairLinkTtlSec || DEFAULT_PAIR_LINK_TTL_SEC;
  const ttlRaw = opts.ttl !== null ? opts.ttl : env.TAPESTRY_MCP_PAIR_LINK_TTL_SEC;
  const ttlName = opts.ttl !== null ? '--ttl' : 'TAPESTRY_MCP_PAIR_LINK_TTL_SEC';
  const ttlSec = parsePositiveSeconds(ttlRaw, ttlName, fallbackTtl, { max: MAX_PAIR_LINK_TTL_SEC });

  const linkIssuer = assertPairingIssuer(createFilePairingIssuer({ storePath, publicOrigin, defaultTtlSec: ttlSec }));
  const link = await linkIssuer.issuePairingLink({ label: opts.label, ttlSec, publicOrigin });

  if (opts.json) {
    out(`${JSON.stringify({
      id: link.id,
      url: link.url,
      code: link.code,
      label: link.label,
      expires_at: new Date(link.expiresAt).toISOString(),
      store: storePath,
    }, null, 2)}\n`);
    return 0;
  }
  out(`Open this one-time link in the owner's browser before ${new Date(link.expiresAt).toISOString()}, enter the pairing code below, press "Pair this browser", and sign with your Nostr extension:\n${link.url}\nPairing code: ${link.code}\n`);
  return 0;
}
