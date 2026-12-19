/**
 * OAuth 2.1 persistence interface and single-process atomic-rename 0600 file implementation
 * (ADR mcp-server/0003 Decision 4).
 *
 * Security invariants:
 * - Only SHA-256 hex digests of authorization codes, access tokens, refresh tokens and spent consent
 *   event ids are ever stored; plaintext secrets never reach disk.
 * - Every write writes the full JSON document to a sibling temp file with mode 0600 inside a 0700
 *   directory, then atomically renames it into place (matching clients/cli/src/sessions.js).
 * - Single-process only; see ADR 0003 Consequences for what a multi-replica store would require.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const STORE_VERSION = 1;
const RETENTION_GRACE_MS = 60 * 60 * 1000; // retain expired/rotated entries 1h for replay detection

function emptyState() {
  return {
    version: STORE_VERSION,
    clients: {},
    authCodes: {},
    accessTokens: {},
    refreshTokens: {},
    spentEvents: {},
  };
}

function ensurePrivateDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  if (process.platform !== 'win32') {
    try { fs.chmodSync(dir, 0o700); } catch { /* ignore if unowned */ }
  }
}

function writeAtomicPrivate(filePath, text) {
  const dir = path.dirname(filePath);
  ensurePrivateDir(dir);
  const tmp = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  if (process.platform !== 'win32') {
    fs.chmodSync(tmp, 0o600);
  }
  fs.renameSync(tmp, filePath);
}

/**
 * File-backed OAuthStore implementation.
 * Methods are async-compatible so a shared external store (Redis/Postgres) fits behind the same interface.
 */
export class FileOAuthStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this._state = this._load();
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === STORE_VERSION && typeof parsed === 'object') {
        return {
          version: STORE_VERSION,
          clients: parsed.clients && typeof parsed.clients === 'object' ? parsed.clients : {},
          authCodes: parsed.authCodes && typeof parsed.authCodes === 'object' ? parsed.authCodes : {},
          accessTokens: parsed.accessTokens && typeof parsed.accessTokens === 'object' ? parsed.accessTokens : {},
          refreshTokens: parsed.refreshTokens && typeof parsed.refreshTokens === 'object' ? parsed.refreshTokens : {},
          spentEvents: parsed.spentEvents && typeof parsed.spentEvents === 'object' ? parsed.spentEvents : {},
        };
      }
    } catch (err) {
      if (err && err.code !== 'ENOENT') {
        throw new Error(`Could not load OAuth store at ${this.filePath}: ${err.message}`);
      }
    }
    return emptyState();
  }

  _persist(now = Date.now()) {
    this._prune(now);
    writeAtomicPrivate(this.filePath, `${JSON.stringify(this._state, null, 2)}\n`);
  }

  _prune(now) {
    const cutoff = now - RETENTION_GRACE_MS;
    for (const [k, v] of Object.entries(this._state.authCodes)) {
      if (v && typeof v.expiresAt === 'number' && v.expiresAt < cutoff) delete this._state.authCodes[k];
    }
    for (const [k, v] of Object.entries(this._state.accessTokens)) {
      if (v && typeof v.expiresAt === 'number' && v.expiresAt < cutoff) delete this._state.accessTokens[k];
    }
    for (const [k, v] of Object.entries(this._state.refreshTokens)) {
      if (v && typeof v.expiresAt === 'number' && v.expiresAt < cutoff) delete this._state.refreshTokens[k];
    }
    for (const [k, v] of Object.entries(this._state.spentEvents)) {
      if (typeof v === 'number' && v < cutoff) delete this._state.spentEvents[k];
    }
  }

  async getClient(clientId) {
    return this._state.clients[clientId] || null;
  }

  async saveClient(client) {
    this._state.clients[client.client_id] = { ...client };
    this._persist();
  }

  async saveAuthCode(codeHash, record) {
    this._state.authCodes[codeHash] = { ...record };
    this._persist();
  }

  async getAuthCode(codeHash) {
    return this._state.authCodes[codeHash] || null;
  }

  async markAuthCodeUsed(codeHash) {
    if (!this._state.authCodes[codeHash]) return;
    this._state.authCodes[codeHash].used = true;
    this._persist();
  }

  async saveAccessToken(tokenHash, record) {
    this._state.accessTokens[tokenHash] = { ...record };
    this._persist();
  }

  async getAccessToken(tokenHash) {
    return this._state.accessTokens[tokenHash] || null;
  }

  async saveRefreshToken(tokenHash, record) {
    this._state.refreshTokens[tokenHash] = { ...record };
    this._persist();
  }

  async getRefreshToken(tokenHash) {
    return this._state.refreshTokens[tokenHash] || null;
  }

  async markRefreshTokenRotated(tokenHash) {
    if (!this._state.refreshTokens[tokenHash]) return;
    this._state.refreshTokens[tokenHash].rotated = true;
    this._persist();
  }

  async revokeGrant(grantId) {
    let changed = false;
    for (const rec of Object.values(this._state.accessTokens)) {
      if (rec && rec.grantId === grantId && !rec.revoked) {
        rec.revoked = true;
        changed = true;
      }
    }
    for (const rec of Object.values(this._state.refreshTokens)) {
      if (rec && rec.grantId === grantId && !rec.revoked) {
        rec.revoked = true;
        changed = true;
      }
    }
    if (changed) this._persist();
  }

  async hasSpentConsentEvent(eventIdHash) {
    return Object.prototype.hasOwnProperty.call(this._state.spentEvents, eventIdHash);
  }

  async recordSpentConsentEvent(eventIdHash, expiresAt) {
    this._state.spentEvents[eventIdHash] = expiresAt;
    this._persist();
  }
}
