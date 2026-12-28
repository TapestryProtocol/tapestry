/**
 * `tapestry-mcp writes list [--json] [--grant <id>] [--limit <n>]` (ADR mcp-server/0007).
 *
 * Reads the HTTP write audit log through the shared `owner-view` interface without starting a server or talking
 * to the instance, so the owner can see which approval (grant), which assistant, and when each remote write was
 * made, along with its outcome (`unknown` if nobody can say whether it was saved) and the instance `changeId`.
 *
 * Exit codes:
 * - `0`: log read cleanly
 * - `1`: readable entries were shown, but one or more damaged lines were skipped (named on stderr)
 * - `2`: usage error or unreadable file
 */

import { resolveWriteAuditPath } from './http-config.js';
import { sanitizeClientNameForDisplay } from './oauth/consent.js';
import { assertOwnerView, createFileOwnerView } from './oauth/owner-view.js';
import { formatWriteOutcomePlain } from './oauth/plain-words.js';

const USAGE = 'Usage: tapestry-mcp writes list [--json] [--grant <grant-id>] [--limit <n>]';

export function runWritesCommand(args, { env = process.env, out = (s) => process.stdout.write(s), err = (s) => process.stderr.write(s) } = {}) {
  const [sub, ...rest] = args;
  if (sub !== 'list') {
    err(`${USAGE}\n`);
    return 2;
  }
  let json = false;
  let grantId = null;
  let limit = null;
  for (let i = 0; i < rest.length; i += 1) {
    const a = rest[i];
    if (a === '--json') {
      json = true;
    } else if (a === '--grant' && i + 1 < rest.length) {
      grantId = rest[++i];
    } else if (a.startsWith('--grant=')) {
      grantId = a.slice('--grant='.length);
    } else if (a === '--limit' && i + 1 < rest.length) {
      const raw = rest[++i];
      if (!/^\d+$/.test(raw) || Number(raw) < 1) { err(`${USAGE}\n`); return 2; }
      limit = Number(raw);
    } else if (a.startsWith('--limit=')) {
      const raw = a.slice('--limit='.length);
      if (!/^\d+$/.test(raw) || Number(raw) < 1) { err(`${USAGE}\n`); return 2; }
      limit = Number(raw);
    } else {
      err(`${USAGE}\n`);
      return 2;
    }
  }

  const auditPath = resolveWriteAuditPath(env);
  const view = assertOwnerView(createFileOwnerView({ auditPath }));
  const { entries, malformed } = view.listWrites({ grantId, limit });
  if (malformed.length > 0) {
    const nums = malformed.map((m) => m.line).join(', ');
    err(`tapestry-mcp: warning: skipped ${malformed.length} damaged write audit ${malformed.length === 1 ? 'line' : 'lines'} in ${auditPath} (line ${nums}).\n`);
  }
  if (json) {
    out(`${JSON.stringify({ auditLog: auditPath, writes: entries, ...(malformed.length > 0 ? { malformed } : {}) }, null, 2)}\n`);
    return malformed.length > 0 ? 1 : 0;
  }
  if (entries.length === 0) {
    if (malformed.length === 0) out(`No writes recorded in ${auditPath}.\n`);
    return malformed.length > 0 ? 1 : 0;
  }
  for (const w of entries) {
    const cleanName = w.clientName ? sanitizeClientNameForDisplay(w.clientName) : null;
    const cleanClientId = w.clientId ? sanitizeClientNameForDisplay(w.clientId) : '-';
    const who = cleanName ? `${cleanName} (${cleanClientId})` : cleanClientId;
    const { label, changeNote } = formatWriteOutcomePlain(w);
    const showCode = w.errorCode && (w.outcome === 'refused' || (!w.ok && !w.outcome));
    const outcome = showCode ? `${label} (${sanitizeClientNameForDisplay(w.errorCode)})` : label;
    out(`${w.at || '-'}  ${w.grantId || '-'}  ${who}  ${w.operation || w.tool || '-'}  ${outcome}  ${changeNote}\n`);
  }
  return malformed.length > 0 ? 1 : 0;
}
