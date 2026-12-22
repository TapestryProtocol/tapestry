/**
 * `tapestry-mcp writes list [--json] [--grant <id>] [--limit <n>]` (ADR mcp-server/0007).
 *
 * Reads the HTTP write audit log without starting a server or talking to the instance, so the owner can see
 * which approval (grant), which assistant, and when each remote write was made, along with the instance `changeId`.
 */

import { resolveWriteAuditPath } from './http-config.js';
import { readWriteAuditEntries } from './oauth/write-audit.js';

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
  const entries = readWriteAuditEntries(auditPath, { grantId, limit });
  if (json) {
    out(`${JSON.stringify({ auditLog: auditPath, writes: entries }, null, 2)}\n`);
    return 0;
  }
  if (entries.length === 0) {
    out(`No writes recorded in ${auditPath}.\n`);
    return 0;
  }
  for (const w of entries) {
    const who = w.clientName ? `${w.clientName} (${w.clientId || '-'})` : (w.clientId || '-');
    const change = w.changeId ? `change ${w.changeId}` : 'no change';
    const outcome = w.outcome || (w.ok ? 'ok' : (w.errorCode || 'error'));
    out(`${w.at || '-'}  ${w.grantId || '-'}  ${who}  ${w.operation || w.tool || '-'}  ${outcome}  ${change}\n`);
  }
  return 0;
}
