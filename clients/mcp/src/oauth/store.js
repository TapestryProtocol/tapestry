/**
 * The OAuth store: its interface, and the one single-process file implementation (ADR mcp-server/0003 Decision 4).
 *
 * The interface (`OAuthStore`, below) is what every other OAuth module uses. A second store (a shared database for a
 * second replica) implements the same methods with the same meaning and passes the same contract test
 * (`test/mcp-server-http.test.js`, group S). Three methods are atomic single redemptions, and a store must make them so
 * whatever its backing: `takePending` (one approval per authorization request), `consumeAuthCode` (one exchange per
 * code) and `rotateRefreshToken` (one rotation per refresh token). The other modules never read a record and then
 * write it back; every method returns copies, so nothing relies on a shared object.
 *
 * Bounds (H2 of the security review): every collection an unauthenticated caller can grow has a cap, and expired
 * records are dropped when the store is written. Pending authorizations live in memory only: they last minutes, and
 * writing them would put a disk write behind every unauthenticated GET.
 *
 * Storage: only SHA-256 digests of codes and tokens are kept. The file is written whole to a sibling temporary file
 * (mode 0600, in a 0700 directory) and renamed into place, like `clients/cli/src/sessions.js`. Its size is bounded by
 * the caps, so a write never grows without limit.
 *
 * Revocation from outside the process (`tapestry-mcp grants revoke`): the command never writes the store file, which
 * the running server owns. It writes a list of grant ids to a sibling file (`<store>.revoked.json`); the server reads
 * that file when it changes, before it answers any token or grant question, and revokes those grants.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const STORE_VERSION = 2;

/**
 * @typedef {object} OAuthStore
 * @property {(client: object) => Promise<void>} saveClient            throws StoreFullError at the client cap
 * @property {(clientId: string) => Promise<object|null>} getClient
 * @property {(clientId: string, now: number) => Promise<void>} markClientUsed
 * @property {(requestId: string, entry: object) => Promise<void>} savePending   throws StoreFullError at the cap
 * @property {(requestId: string) => Promise<object|null>} getPending           null once expired or taken
 * @property {(requestId: string) => Promise<object|null>} takePending          atomic: one caller gets the entry
 * @property {(requestId: string) => Promise<void>} dropPending
 * @property {(codeHash: string, record: object) => Promise<void>} saveAuthCode
 * @property {(codeHash: string) => Promise<{record: object, reused: boolean}|null>} consumeAuthCode  atomic
 * @property {(codeHash: string, grantId: string) => Promise<void>} setAuthCodeGrant
 * @property {(grant: object) => Promise<void>} createGrant             throws StoreFullError at the grant cap
 * @property {(grantId: string) => Promise<object|null>} getGrant
 * @property {() => Promise<object[]>} listGrants
 * @property {(grantId: string) => Promise<boolean>} revokeGrant
 * @property {(oldHash: string, next: {hash: string, expiresAt: number, accessExpiresAt: number}, check: (grant: object) => (object|null))
 *   => Promise<{grant: object}|{reused: true, grantId: string}|{refused: object}|null>} rotateRefreshToken  atomic
 * @property {(tokenHash: string, record: object) => Promise<void>} saveAccessToken
 * @property {(tokenHash: string) => Promise<object|null>} getAccessToken
 */

export const OAUTH_STORE_METHODS = Object.freeze([
  'saveClient', 'getClient', 'markClientUsed',
  'savePending', 'getPending', 'takePending', 'dropPending',
  'saveAuthCode', 'consumeAuthCode', 'setAuthCodeGrant',
  'createGrant', 'getGrant', 'listGrants', 'revokeGrant', 'rotateRefreshToken',
  'saveAccessToken', 'getAccessToken',
]);

/** Throw unless `store` has every method of the interface. */
export function assertOAuthStore(store) {
  const missing = OAUTH_STORE_METHODS.filter((m) => !store || typeof store[m] !== 'function');
  if (missing.length) throw new Error(`OAuth store is missing: ${missing.join(', ')}`);
  return store;
}

export class StoreFullError extends Error {
  constructor(what) {
    super(`The OAuth store holds as many ${what} as it allows.`);
    this.name = 'StoreFullError';
    this.what = what;
  }
}

export const DEFAULT_LIMITS = Object.freeze({
  maxClients: 100,
  maxPending: 100,
  maxGrants: 50,
  maxAccessTokensPerGrant: 5,
  maxPreviousRefreshHashes: 20,
  unusedClientTtlMs: 60 * 60 * 1000, // a registered client that never gets a token is dropped after an hour
  idleClientTtlMs: 30 * 24 * 60 * 60 * 1000, // a client with no live grant and no use for 30 days is dropped
  endedGrantRetentionMs: 24 * 60 * 60 * 1000, // a revoked or expired grant stays listed for a day
  codeRetentionMs: 60 * 60 * 1000, // a spent or expired code stays an hour, so a replay can still revoke its grant
});

const copy = (v) => (v === null || v === undefined ? null : structuredClone(v));

function emptyState() {
  return { version: STORE_VERSION, clients: {}, authCodes: {}, grants: {}, accessTokens: {} };
}

function asTable(v) {
  const out = Object.create(null);
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, rec] of Object.entries(v)) if (rec && typeof rec === 'object') out[k] = rec;
  }
  return out;
}

function ensurePrivateDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') {
    try { fs.chmodSync(dir, 0o700); } catch { /* not ours to change */ }
  }
}

export function writeAtomicPrivate(filePath, text) {
  const dir = path.dirname(filePath);
  ensurePrivateDir(dir);
  const tmp = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  if (process.platform !== 'win32') fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, filePath);
}

export function revocationFileFor(storePath) {
  return `${path.resolve(storePath)}.revoked.json`;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw new Error(`Could not read ${file}: ${err.message}`);
  }
}

/** Read a store file without owning it (for `tapestry-mcp grants list`). */
export function readStoreSnapshot(storePath) {
  const parsed = readJson(path.resolve(storePath));
  const revoked = readRevocationIds(storePath);
  if (!parsed) return { grants: [], clients: {}, revocationRequested: revoked };
  return { grants: Object.values(asTable(parsed.grants)), clients: asTable(parsed.clients), revocationRequested: revoked };
}

function readRevocationIds(storePath) {
  const doc = readJson(revocationFileFor(storePath));
  if (!doc || !Array.isArray(doc.grantIds)) return [];
  return doc.grantIds.filter((id) => typeof id === 'string');
}

/**
 * Ask the server that owns `storePath` to revoke a grant. Written to the side file only; the server applies it at its
 * next token or grant question, with no restart. Entries for grants no longer in the store are dropped here.
 */
export function requestGrantRevocation(storePath, grantId) {
  const snap = readStoreSnapshot(storePath);
  const known = new Set(snap.grants.map((g) => g.id));
  if (!known.has(grantId)) return { ok: false, reason: 'unknown' };
  const ids = new Set(readRevocationIds(storePath).filter((id) => known.has(id)));
  ids.add(grantId);
  writeAtomicPrivate(revocationFileFor(storePath), `${JSON.stringify({ grantIds: [...ids] }, null, 2)}\n`);
  return { ok: true };
}

/** The single-process file implementation of `OAuthStore`. */
export class FileOAuthStore {
  constructor(filePath, limits = {}) {
    this.filePath = path.resolve(filePath);
    this.revocationFile = revocationFileFor(this.filePath);
    this.limits = { ...DEFAULT_LIMITS, ...limits };
    this._pending = new Map();
    this._revocationStamp = null;
    this._state = this._load();
  }

  _load() {
    const parsed = readJson(this.filePath);
    if (!parsed) return emptyState();
    if (parsed.version !== STORE_VERSION) {
      // Version 1 held no grants table; its tokens cannot be carried over, so clients sign in again.
      return emptyState();
    }
    return {
      version: STORE_VERSION,
      clients: asTable(parsed.clients),
      authCodes: asTable(parsed.authCodes),
      grants: asTable(parsed.grants),
      accessTokens: asTable(parsed.accessTokens),
    };
  }

  _persist(now = Date.now()) {
    this._prune(now);
    writeAtomicPrivate(this.filePath, `${JSON.stringify(this._state, null, 2)}\n`);
  }

  _grantEnded(g, now) {
    return !g || g.revoked || g.expiresAt <= now;
  }

  _prune(now) {
    const L = this.limits;
    const s = this._state;
    for (const [k, v] of Object.entries(s.authCodes)) {
      if (v.expiresAt + L.codeRetentionMs < now) delete s.authCodes[k];
    }
    for (const [k, v] of Object.entries(s.accessTokens)) {
      if (v.expiresAt < now || !s.grants[v.grantId]) delete s.accessTokens[k];
    }
    for (const [k, g] of Object.entries(s.grants)) {
      if (this._grantEnded(g, now)) {
        if (!g.endedAt) g.endedAt = now;
        if (g.endedAt + L.endedGrantRetentionMs < now) delete s.grants[k];
      }
    }
    for (const [k, c] of Object.entries(s.clients)) {
      const live = Object.values(s.grants).some((g) => g.clientId === k && !g.revoked);
      if (live) continue;
      if (!c.lastUsedAt && c.registeredAt + L.unusedClientTtlMs < now) delete s.clients[k];
      else if (c.lastUsedAt && c.lastUsedAt + L.idleClientTtlMs < now) delete s.clients[k];
    }
  }

  _prunePending(now) {
    for (const [id, e] of this._pending) if (e.expiresAt <= now) this._pending.delete(id);
  }

  /** Apply `tapestry-mcp grants revoke` requests written since the last look. */
  _syncRevocations() {
    let st;
    try { st = fs.statSync(this.revocationFile); } catch { return; }
    const stamp = `${st.mtimeMs}:${st.size}`;
    if (stamp === this._revocationStamp) return;
    this._revocationStamp = stamp;
    let changed = false;
    for (const id of readRevocationIds(this.filePath)) {
      const g = this._state.grants[id];
      if (g && !g.revoked) { g.revoked = true; g.endedAt = Date.now(); changed = true; }
    }
    if (changed) {
      for (const [k, a] of Object.entries(this._state.accessTokens)) {
        const g = this._state.grants[a.grantId];
        if (!g || g.revoked) delete this._state.accessTokens[k];
      }
      this._persist();
    }
  }

  // ── clients ──
  async saveClient(client) {
    const now = Date.now();
    this._prune(now);
    if (Object.keys(this._state.clients).length >= this.limits.maxClients) throw new StoreFullError('clients');
    this._state.clients[client.client_id] = { ...copy(client), registeredAt: now, lastUsedAt: null };
    this._persist(now);
  }

  async getClient(clientId) {
    if (typeof clientId !== 'string' || !Object.hasOwn(this._state.clients, clientId)) return null;
    const c = copy(this._state.clients[clientId]);
    delete c.registeredAt;
    delete c.lastUsedAt;
    return c;
  }

  async markClientUsed(clientId, now = Date.now()) {
    const c = Object.hasOwn(this._state.clients, clientId) ? this._state.clients[clientId] : null;
    if (!c) return;
    c.lastUsedAt = now;
    this._persist(now);
  }

  // ── pending authorizations (memory only) ──
  async savePending(requestId, entry) {
    const now = Date.now();
    this._prunePending(now);
    if (this._pending.size >= this.limits.maxPending) throw new StoreFullError('pending authorizations');
    this._pending.set(requestId, copy(entry));
  }

  async getPending(requestId) {
    const e = this._pending.get(requestId);
    if (!e) return null;
    if (e.expiresAt <= Date.now()) { this._pending.delete(requestId); return null; }
    return copy(e);
  }

  async takePending(requestId) {
    const e = this._pending.get(requestId);
    if (!e) return null;
    this._pending.delete(requestId);
    return e.expiresAt <= Date.now() ? null : e;
  }

  async dropPending(requestId) {
    this._pending.delete(requestId);
  }

  // ── authorization codes ──
  async saveAuthCode(codeHash, record) {
    this._state.authCodes[codeHash] = { ...copy(record), used: false, grantId: null };
    this._persist();
  }

  async consumeAuthCode(codeHash) {
    if (!Object.hasOwn(this._state.authCodes, codeHash)) return null;
    const rec = this._state.authCodes[codeHash];
    const reused = rec.used === true;
    rec.used = true;
    if (!reused) this._persist();
    return { record: copy(rec), reused };
  }

  async setAuthCodeGrant(codeHash, grantId) {
    if (!Object.hasOwn(this._state.authCodes, codeHash)) return;
    this._state.authCodes[codeHash].grantId = grantId;
    this._persist();
  }

  // ── grants ──
  async createGrant(grant) {
    const now = Date.now();
    this._syncRevocations();
    this._prune(now);
    const live = Object.values(this._state.grants).filter((g) => !this._grantEnded(g, now));
    if (live.length >= this.limits.maxGrants) throw new StoreFullError('grants');
    // Ended grants beyond the cap are dropped oldest first, so listing them never blocks a new one.
    const all = Object.values(this._state.grants).sort((a, b) => a.createdAt - b.createdAt);
    while (all.length >= this.limits.maxGrants * 2) delete this._state.grants[all.shift().id];
    this._state.grants[grant.id] = { prevRefreshHashes: [], revoked: false, endedAt: null, ...copy(grant) };
    this._persist(now);
  }

  async getGrant(grantId) {
    this._syncRevocations();
    return typeof grantId === 'string' && Object.hasOwn(this._state.grants, grantId) ? copy(this._state.grants[grantId]) : null;
  }

  async listGrants() {
    this._syncRevocations();
    return Object.values(this._state.grants).map(copy);
  }

  async revokeGrant(grantId) {
    this._syncRevocations();
    const g = typeof grantId === 'string' && Object.hasOwn(this._state.grants, grantId) ? this._state.grants[grantId] : null;
    if (!g) return false;
    if (!g.revoked) { g.revoked = true; g.endedAt = Date.now(); }
    for (const [k, a] of Object.entries(this._state.accessTokens)) if (a.grantId === grantId) delete this._state.accessTokens[k];
    this._persist();
    return true;
  }

  async rotateRefreshToken(oldHash, next, check) {
    this._syncRevocations();
    const grants = Object.values(this._state.grants);
    const current = grants.find((g) => g.refreshHash === oldHash);
    if (!current) {
      const former = grants.find((g) => Array.isArray(g.prevRefreshHashes) && g.prevRefreshHashes.includes(oldHash));
      if (!former) return null;
      await this.revokeGrant(former.id);
      return { reused: true, grantId: former.id };
    }
    const refusal = check(copy(current));
    if (refusal) return { refused: refusal };
    current.prevRefreshHashes = [...(current.prevRefreshHashes || []), oldHash].slice(-this.limits.maxPreviousRefreshHashes);
    current.refreshHash = next.hash;
    current.refreshExpiresAt = next.expiresAt;
    current.expiresAt = Math.max(current.expiresAt, next.expiresAt, next.accessExpiresAt || 0);
    current.lastUsedAt = Date.now();
    this._persist();
    return { grant: copy(current) };
  }

  // ── access tokens ──
  async saveAccessToken(tokenHash, record) {
    const s = this._state;
    const ofGrant = Object.entries(s.accessTokens).filter(([, a]) => a.grantId === record.grantId)
      .sort((a, b) => a[1].createdAt - b[1].createdAt);
    while (ofGrant.length >= this.limits.maxAccessTokensPerGrant) delete s.accessTokens[ofGrant.shift()[0]];
    s.accessTokens[tokenHash] = copy(record);
    this._persist();
  }

  async getAccessToken(tokenHash) {
    this._syncRevocations();
    return typeof tokenHash === 'string' && Object.hasOwn(this._state.accessTokens, tokenHash)
      ? copy(this._state.accessTokens[tokenHash]) : null;
  }
}
