/**
 * Write audit log for remote HTTP MCP writes (ADR mcp-server/0007).
 *
 * Because every remote call runs as the server's one instance key, the Tapestry instance's `GraphChange` history
 * alone cannot distinguish which OAuth approval (grant) or assistant made a write. This module keeps a narrow
 * replaceable interface (`WriteAuditLog`: `preflight`, `record`, `list`) and its single-host JSONL file
 * implementation (`FileWriteAuditLog`), linking each MCP write to the instance's `changeId` so the owner can trace
 * from approval + assistant + time straight to `graph history`.
 *
 * Never stores access tokens, refresh tokens, secrets, or raw user content.
 */

import fs from 'node:fs';
import path from 'node:path';

export const WRITE_AUDIT_METHODS = Object.freeze(['preflight', 'record', 'list']);

export function assertWriteAuditLog(log) {
  const missing = WRITE_AUDIT_METHODS.filter((m) => !log || typeof log[m] !== 'function');
  if (missing.length) throw new Error(`Write audit log is missing: ${missing.join(', ')}`);
  return log;
}

/** Default audit log path beside the OAuth store: `<store>.writes.jsonl`. */
export function writeAuditFileFor(storePath) {
  return `${path.resolve(storePath)}.writes.jsonl`;
}

function ensurePrivateDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') {
    try { fs.chmodSync(dir, 0o700); } catch { /* not ours to change */ }
  }
}

/** Extract `{ outcome, changeId, changeAt }` from an instance write response JSON (handles both wrapped and direct shapes). */
export function extractWriteChange(response) {
  const json = response && response.json && typeof response.json === 'object' ? response.json : null;
  const payload = json && json.data && typeof json.data === 'object' ? json.data : json;
  const outcome = payload && typeof payload.outcome === 'string' ? payload.outcome : null;
  const change = payload && payload.change && typeof payload.change === 'object' ? payload.change : null;
  const changeId = change && typeof change.id === 'string' && change.id ? change.id : null;
  const changeAt = change && typeof change.at === 'string' && change.at ? change.at : null;
  return { outcome, changeId, changeAt };
}

/** Read entries from a JSONL write audit log file without owning it (used by `tapestry-mcp writes list`). */
export function readWriteAuditEntries(filePath, { grantId = null, limit = null } = {}) {
  const resolved = path.resolve(filePath);
  let text;
  try {
    text = fs.readFileSync(resolved, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return [];
    throw new Error(`Could not read write audit log ${resolved}: ${err.message}`);
  }
  const entries = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch (err) {
      throw new Error(`Malformed write audit entry on line ${i + 1} of ${resolved}: ${err.message}`);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Malformed write audit entry on line ${i + 1} of ${resolved}: expected a JSON object.`);
    }
    if (grantId && parsed.grantId !== grantId) continue;
    entries.push(parsed);
  }
  if (Number.isInteger(limit) && limit > 0 && entries.length > limit) {
    return entries.slice(entries.length - limit);
  }
  return entries;
}

/** Single-host append-only `0600` JSONL implementation of `WriteAuditLog`. */
export class FileWriteAuditLog {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
  }

  /** Verify the audit file can be opened for append before any write reaches the instance. */
  preflight() {
    ensurePrivateDir(path.dirname(this.filePath));
    const fd = fs.openSync(this.filePath, 'a', 0o600);
    try {
      if (process.platform !== 'win32') {
        try { fs.fchmodSync(fd, 0o600); } catch { /* ignore if unsupported */ }
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  record(entry) {
    ensurePrivateDir(path.dirname(this.filePath));
    const line = `${JSON.stringify({
      at: entry.at || new Date().toISOString(),
      grantId: entry.grantId || null,
      clientId: entry.clientId || null,
      clientName: entry.clientName || null,
      pubkey: entry.pubkey || null,
      operation: entry.operation || null,
      tool: entry.tool || null,
      outcome: entry.outcome || null,
      changeId: entry.changeId || null,
      changeAt: entry.changeAt || null,
      status: typeof entry.status === 'number' ? entry.status : null,
      ok: Boolean(entry.ok),
      ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
    })}\n`;
    const fd = fs.openSync(this.filePath, 'a', 0o600);
    try {
      fs.writeSync(fd, line);
      if (process.platform !== 'win32') {
        try { fs.fchmodSync(fd, 0o600); } catch { /* ignore */ }
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  list(opts = {}) {
    return readWriteAuditEntries(this.filePath, opts);
  }
}
