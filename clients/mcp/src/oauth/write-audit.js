/**
 * Write audit log for remote HTTP MCP writes (ADR mcp-server/0007).
 *
 * Because every remote call runs as the server's one instance key, the Tapestry instance's `GraphChange` history
 * alone cannot distinguish which OAuth approval (grant) or assistant made a write. This module keeps a narrow
 * replaceable interface (`WriteAuditLog`: `preflight`, `begin`, `record`, `list`, plus optional `listDetailed`)
 * and its single-host JSONL file implementation (`FileWriteAuditLog`), linking each MCP write to the instance's
 * `changeId` so the owner can trace from approval + assistant + time straight to `graph history`.
 *
 * Write-ahead recording: `begin()` appends a pending `outcome: 'unknown'` entry carrying a unique `writeId`
 * BEFORE a write leaves for the instance, and `record()` appends the completion entry carrying the same `writeId`
 * once the answer arrives (or `outcome: 'unknown'` if the call drops or times out). Reading folds lines sharing a
 * `writeId` into one logical entry so every sent write appears once, including after a connection drop, timeout,
 * or process crash between sending and receiving.
 *
 * Never stores access tokens, refresh tokens, secrets, or raw user content.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ensurePrivateDir } from './fs-private.js';

export const WRITE_AUDIT_METHODS = Object.freeze(['preflight', 'begin', 'record', 'list']);

export function assertWriteAuditLog(log) {
  const missing = WRITE_AUDIT_METHODS.filter((m) => !log || typeof log[m] !== 'function');
  if (missing.length) throw new Error(`Write audit log is missing: ${missing.join(', ')}`);
  return log;
}

/** Default audit log path beside the OAuth store: `<store>.writes.jsonl`. */
export function writeAuditFileFor(storePath) {
  return `${path.resolve(storePath)}.writes.jsonl`;
}

/**
 * Append one JSON line to `filePath` with mode `0600`. If the file is non-empty and its last byte is not a
 * newline (for example after an interrupted write), prepend a newline so the new record never joins onto a
 * half-written line. Verifies every byte of the line was written and forces the file descriptor to disk via
 * `fsyncSync` before returning so a partial write or power loss cannot let a write leave unrecorded.
 */
function appendJsonLine(filePath, recordObj, fsOps = fs) {
  ensurePrivateDir(path.dirname(filePath), fsOps);
  const payload = `${JSON.stringify(recordObj)}\n`;
  let needsLeadingNewline = false;
  try {
    const st = fsOps.statSync(filePath);
    if (st.size > 0) {
      const rfd = fsOps.openSync(filePath, 'r');
      try {
        const last = Buffer.alloc(1);
        const read = fsOps.readSync(rfd, last, 0, 1, st.size - 1);
        if (read === 1 && last[0] !== 0x0a) needsLeadingNewline = true;
      } finally {
        fsOps.closeSync(rfd);
      }
    }
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err;
  }
  const buf = Buffer.from(needsLeadingNewline ? `\n${payload}` : payload, 'utf8');
  const fd = fsOps.openSync(filePath, 'a', 0o600);
  try {
    let offset = 0;
    while (offset < buf.length) {
      const written = fsOps.writeSync(fd, buf, offset, buf.length - offset);
      if (!Number.isInteger(written) || written <= 0) {
        throw new Error(`Short write to audit log (${offset} of ${buf.length} bytes written).`);
      }
      offset += written;
    }
    if (typeof fsOps.fsyncSync === 'function') {
      fsOps.fsyncSync(fd);
    }
    if (process.platform !== 'win32') {
      try { fsOps.fchmodSync(fd, 0o600); } catch { /* ignore */ }
    }
  } finally {
    fsOps.closeSync(fd);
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

function normalizeRecord(raw) {
  const out = { ...raw };
  delete out.phase;
  if (raw.phase === 'pending' && !out.outcome) out.outcome = 'unknown';
  return out;
}

/**
 * Read entries and any malformed lines from a JSONL write audit log file without owning it.
 * - Damaged lines never hide readable entries: each unreadable line is recorded in `malformed` with its
 *   1-based line number and error message.
 * - Write-ahead (`begin`) and completion (`record`) lines sharing a `writeId` fold into one logical entry.
 */
export function readWriteAuditLog(filePath, { grantId = null, limit = null } = {}) {
  const resolved = path.resolve(filePath);
  let text;
  try {
    text = fs.readFileSync(resolved, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return { entries: [], malformed: [] };
    throw new Error(`Could not read write audit log ${resolved}: ${err.message}`);
  }
  const ordered = [];
  const byWriteId = new Map();
  const malformed = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch (err) {
      malformed.push({ line: i + 1, message: err.message });
      continue;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      malformed.push({ line: i + 1, message: 'expected a JSON object' });
      continue;
    }
    const writeId = typeof parsed.writeId === 'string' && parsed.writeId ? parsed.writeId : null;
    if (writeId && byWriteId.has(writeId)) {
      const slot = byWriteId.get(writeId);
      const merged = normalizeRecord({ ...ordered[slot], ...parsed });
      ordered[slot] = merged;
    } else {
      const idx = ordered.length;
      ordered.push(normalizeRecord(parsed));
      if (writeId) byWriteId.set(writeId, idx);
    }
  }
  let entries = grantId ? ordered.filter((e) => e.grantId === grantId) : ordered;
  if (Number.isInteger(limit) && limit > 0 && entries.length > limit) {
    entries = entries.slice(entries.length - limit);
  }
  return { entries, malformed };
}

/** Read entries from a JSONL write audit log file without owning it (compat wrapper around `readWriteAuditLog`). */
export function readWriteAuditEntries(filePath, opts = {}) {
  return readWriteAuditLog(filePath, opts).entries;
}

/** Single-host append-only `0600` JSONL implementation of `WriteAuditLog`. */
export class FileWriteAuditLog {
  constructor(filePath, { fsOps = fs } = {}) {
    this.filePath = path.resolve(filePath);
    this.fsOps = fsOps;
  }

  /** Verify the audit file can be opened for append before any write reaches the instance. */
  preflight() {
    ensurePrivateDir(path.dirname(this.filePath), this.fsOps);
    const fd = this.fsOps.openSync(this.filePath, 'a', 0o600);
    try {
      if (process.platform !== 'win32') {
        try { this.fsOps.fchmodSync(fd, 0o600); } catch { /* ignore if unsupported */ }
      }
    } finally {
      this.fsOps.closeSync(fd);
    }
  }

  /**
   * Write a pending `outcome: 'unknown'` entry BEFORE sending a write to the instance.
   * Returns a unique `writeId` that links this pending line to the completion line written by `record()`.
   */
  begin(entry) {
    const writeId = entry.writeId || `w_${crypto.randomBytes(12).toString('hex')}`;
    appendJsonLine(this.filePath, {
      writeId,
      phase: 'pending',
      at: entry.at || new Date().toISOString(),
      grantId: entry.grantId || null,
      clientId: entry.clientId || null,
      clientName: entry.clientName || null,
      pubkey: entry.pubkey || null,
      operation: entry.operation || null,
      tool: entry.tool || null,
      outcome: 'unknown',
      changeId: null,
      changeAt: null,
      status: null,
      ok: false,
    }, this.fsOps);
    return writeId;
  }

  record(entry) {
    appendJsonLine(this.filePath, {
      ...(entry.writeId ? { writeId: entry.writeId } : {}),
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
    }, this.fsOps);
  }

  list(opts = {}) {
    return readWriteAuditEntries(this.filePath, opts);
  }

  listDetailed(opts = {}) {
    return readWriteAuditLog(this.filePath, opts);
  }
}
