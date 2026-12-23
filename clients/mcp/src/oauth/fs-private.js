/**
 * Shared private-directory helper for the OAuth store and write audit log
 * (Proposed ADRs mcp-server/0003 and mcp-server/0007).
 *
 * Sets mode `0700` only on directories it creates itself, leaving pre-existing shared folders' permissions untouched
 * while keeping individual store and audit files mode `0600`.
 */

import fs from 'node:fs';
import path from 'node:path';

/**
 * Create any missing parent directories with mode `0700`, never modifying permissions on directories that
 * already existed.
 */
export function ensurePrivateDir(dir, fsOps = fs) {
  const target = path.resolve(dir);
  const missing = [];
  let cur = target;
  while (!fsOps.existsSync(cur)) {
    missing.push(cur);
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  for (let i = missing.length - 1; i >= 0; i -= 1) {
    try {
      fsOps.mkdirSync(missing[i], { mode: 0o700 });
      if (process.platform !== 'win32') {
        try { fsOps.chmodSync(missing[i], 0o700); } catch { /* not ours to change */ }
      }
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
    }
  }
}
