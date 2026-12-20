/**
 * The OAuth store: its interface, and the one single-process file implementation (ADR mcp-server/0003 Decision 4;
 * ADR mcp-server/0006).
 *
 * The interface (`OAuthStore`, below) is what every other OAuth module uses. A second store (a shared database for a
 * second replica) implements the same methods with the same meaning and passes the same contract test
 * (`test/mcp-server-http.test.js`, group S). Four methods are atomic single redemptions, and a store must make them so
 * whatever its backing: `takePending` (one approval per authorization request), `consumeAuthCode` (one exchange per
 * code), `rotateRefreshToken` (one rotation per refresh token) and `consumePairingToken` (one browser paired per link).
 * The other modules never read a record and then write it back; every method returns copies, so nothing relies on a
 * shared object.
 *
 * Bounds: every collection an unauthenticated caller can grow has a cap, and expired records are dropped when the store
 * is written. Pending authorizations live in memory only: they last minutes, and writing them would put a disk write
 * behind every GET.
 *
 * Storage: only SHA-256 digests of codes, tokens, pairing link secrets and paired-browser cookies are kept. The file is
 * written whole to a sibling temporary file (mode 0600, in a 0700 directory) and renamed into place, like
 * `clients/cli/src/sessions.js`. Its size is bounded by the caps, so a write never grows without limit.
 *
 * External CLI commands (`tapestry-mcp grants revoke`, `tapestry-mcp pair`, `tapestry-mcp pair revoke`) never write the
 * main store file, which a running server owns. They write to locked sibling files (`<store>.revoked.json`,
 * `<store>.pair-tokens.json`); the server syncs those files whenever they change and fails closed if either is
 * malformed.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const STORE_VERSION = 3;

const LOCK_RETRY_MS = 10;
const LOCK_TIMEOUT_MS = 10000;
const STALE_LOCK_MS = 3000;
const SLEEP_BUF = new Int32Array(new SharedArrayBuffer(4));

function isExpired(ts, now = Date.now()) {
  return typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;
}

/**
 * @typedef {object} OAuthStore
 * @property {(issuer: string, extraMeta?: object) => Promise<void>} setIssuer
 * @property {() => Promise<string|null>} getIssuer
 * @property {(client: object) => Promise<void>} saveClient            throws StoreFullError at the client cap
 * @property {(clientId: string) => Promise<object|null>} getClient
 * @property {(clientId: string, now: number) => Promise<void>} markClientAuthorized
 * @property {(clientId: string, now: number) => Promise<void>} markClientUsed
 * @property {(requestId: string, entry: object) => Promise<void>} savePending   throws StoreFullError at the cap
 * @property {(requestId: string) => Promise<object|null>} getPending           null once expired or taken
 * @property {(requestId: string) => Promise<object|null>} takePending          atomic: one caller gets the entry
 * @property {(requestId: string) => Promise<void>} dropPending
 * @property {(codeHash: string, record: object) => Promise<void>} saveAuthCode
 * @property {(codeHash: string) => Promise<{record: object, reused: boolean}|null>} consumeAuthCode  atomic
 * @property {(codeHash: string, grantId: string) => Promise<{revoked: boolean}|void>} setAuthCodeGrant
 * @property {(grant: object) => Promise<void>} createGrant             throws StoreFullError at the grant cap
 * @property {(grantId: string) => Promise<object|null>} getGrant
 * @property {() => Promise<object[]>} listGrants
 * @property {(grantId: string) => Promise<boolean>} revokeGrant
 * @property {(oldHash: string, next: {hash: string, expiresAt: number, accessExpiresAt: number}, check: (grant: object) => (object|null))
 *   => Promise<{grant: object}|{reused: true, grantId: string}|{refused: object}|null>} rotateRefreshToken  atomic
 * @property {(tokenHash: string, record: object) => Promise<void>} saveAccessToken
 * @property {(tokenHash: string) => Promise<object|null>} getAccessToken
 * @property {(tokenHash: string, record: object) => Promise<void>} savePairingToken   throws StoreFullError at the cap
 * @property {(tokenHash: string) => Promise<{record: object, reused: boolean}|null>} consumePairingToken  atomic
 * @property {(browser: object) => Promise<void>} savePairedBrowser     throws StoreFullError at the cap
 * @property {(cookieHash: string) => Promise<object|null>} getPairedBrowserByHash
 * @property {(browserId: string, now: number) => Promise<void>} touchPairedBrowser
 * @property {() => Promise<object[]>} listPairedBrowsers
 * @property {(browserId: string) => Promise<boolean>} revokePairedBrowser
 */

export const OAUTH_STORE_METHODS = Object.freeze([
  'setIssuer', 'getIssuer',
  'saveClient', 'getClient', 'markClientAuthorized', 'markClientUsed',
  'savePending', 'getPending', 'takePending', 'dropPending',
  'savePendingPair', 'getPendingPair', 'takePendingPair',
  'saveAuthCode', 'getAuthCode', 'consumeAuthCode', 'setAuthCodeGrant', 'findLiveAuthCodeClientId',
  'createGrant', 'getGrant', 'listGrants', 'revokeGrant', 'rotateRefreshToken', 'findLiveRefreshGrantId',
  'saveAccessToken', 'getAccessToken',
  'savePairingToken', 'peekPairingToken', 'consumePairingToken', 'peekLivePairingTokenId',
  'savePairedBrowser', 'getPairedBrowserByHash', 'touchPairedBrowser', 'listPairedBrowsers', 'revokePairedBrowser',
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
  maxPendingPerPairingLink: 10,
  maxGrants: 50,
  maxAccessTokensPerGrant: 5,
  maxPreviousRefreshHashes: 20,
  maxPairingTokens: 20,
  maxPairedBrowsers: 20,
  unusedClientTtlMs: 10 * 60 * 1000, // a registered client that never gets a token is dropped after 10 minutes
  authorizedClientProtectionMs: 15 * 60 * 1000, // a client opened for authorize by a paired browser is shielded from eviction while sign-in completes
  idleClientTtlMs: 30 * 24 * 60 * 60 * 1000, // a client with no live grant and no use for 30 days is dropped
  endedGrantRetentionMs: 24 * 60 * 60 * 1000, // a revoked or expired grant stays listed for a day
  codeRetentionMs: 60 * 60 * 1000, // a spent or expired code stays an hour, so a replay can still revoke its grant
  pairingTokenRetentionMs: 60 * 60 * 1000, // a spent or expired link hash stays past expiry so side-file re-sync cannot resurrect it
  endedBrowserRetentionMs: 24 * 60 * 60 * 1000, // a revoked or expired paired browser stays listed for a day
});

const copy = (v) => (v === null || v === undefined ? null : structuredClone(v));

function emptyState() {
  return {
    version: STORE_VERSION,
    meta: { issuer: null, pairLinkTtlSec: null },
    clients: {},
    authCodes: {},
    grants: {},
    accessTokens: {},
    pairingTokens: {},
    pairedBrowsers: {},
  };
}

function asTable(v) {
  const out = Object.create(null);
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, rec] of Object.entries(v)) if (rec && typeof rec === 'object') out[k] = rec;
  }
  return out;
}

function asMeta(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { issuer: null, pairLinkTtlSec: null };
  return {
    issuer: typeof v.issuer === 'string' && v.issuer ? v.issuer : null,
    pairLinkTtlSec: typeof v.pairLinkTtlSec === 'number' && Number.isFinite(v.pairLinkTtlSec) && v.pairLinkTtlSec > 0
      ? v.pairLinkTtlSec : null,
  };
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

/**
 * Serialize external CLI writes to a side file using an exclusive `0600` lockfile.
 * Prevents concurrent `grants revoke` or `pair` invocations from clobbering each other.
 * Each acquisition writes a unique owner token and records the inode so:
 *   - stale lock reclamation verifies the renamed tombstone's inode and mtime before deleting it (restoring it if
 *     another waiter created a fresh lock in between), and
 *   - release unlinks the lockfile only if it still holds this holder's inode and owner token.
 */
export function withFileLock(targetPath, fn, { staleLockMs = STALE_LOCK_MS, lockTimeoutMs = LOCK_TIMEOUT_MS } = {}) {
  const lockPath = `${path.resolve(targetPath)}.lock`;
  ensurePrivateDir(path.dirname(lockPath));
  const deadline = Date.now() + lockTimeoutMs;
  const ownerToken = `${process.pid}:${crypto.randomBytes(12).toString('hex')}`;
  let acquired = false;
  let acquiredIno = null;
  while (!acquired) {
    try {
      const fd = fs.openSync(lockPath, 'wx', 0o600);
      try {
        fs.writeSync(fd, `${ownerToken}\n`);
        acquiredIno = fs.fstatSync(fd).ino;
      } finally {
        fs.closeSync(fd);
      }
      acquired = true;
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      try {
        const st = fs.statSync(lockPath);
        if (Date.now() - st.mtimeMs > staleLockMs) {
          const tombstone = `${lockPath}.stale.${process.pid}.${crypto.randomBytes(6).toString('hex')}`;
          try {
            fs.renameSync(lockPath, tombstone);
            const moved = fs.statSync(tombstone);
            if (moved.ino === st.ino && moved.mtimeMs === st.mtimeMs) {
              try { fs.unlinkSync(tombstone); } catch { /* already gone */ }
            } else {
              try { fs.linkSync(tombstone, lockPath); } catch { /* already re-acquired */ }
              try { fs.unlinkSync(tombstone); } catch { /* already gone */ }
            }
          } catch {
            /* another waiter reclaimed it first */
          }
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() >= deadline) {
        throw new Error(`Timed out waiting for lock ${lockPath}.`);
      }
      Atomics.wait(SLEEP_BUF, 0, 0, LOCK_RETRY_MS);
    }
  }
  try {
    return fn();
  } finally {
    try {
      const cur = fs.statSync(lockPath);
      if (cur.ino === acquiredIno && fs.readFileSync(lockPath, 'utf8').trim() === ownerToken) {
        fs.unlinkSync(lockPath);
      }
    } catch { /* already removed or replaced */ }
  }
}

export function revocationFileFor(storePath) {
  return `${path.resolve(storePath)}.revoked.json`;
}

export function pairingTokensFileFor(storePath) {
  return `${path.resolve(storePath)}.pair-tokens.json`;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err && err.code === 'ENOENT') return undefined;
    throw new Error(`Could not read ${file}: ${err.message}`);
  }
}

function assertValidStoreDoc(parsed, file) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Malformed OAuth store ${file}: expected a JSON object.`);
  }
  if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== STORE_VERSION) {
    throw new Error(`Unsupported OAuth store version ${JSON.stringify(parsed.version)} in ${file}.`);
  }
  if (parsed.version === 1) return;
  for (const field of ['clients', 'authCodes', 'grants', 'accessTokens', 'pairingTokens', 'pairedBrowsers']) {
    if (parsed[field] !== undefined && (!parsed[field] || typeof parsed[field] !== 'object' || Array.isArray(parsed[field]))) {
      throw new Error(`Malformed OAuth store ${file}: '${field}' must be a JSON object.`);
    }
  }
  if (parsed.meta !== undefined && (!parsed.meta || typeof parsed.meta !== 'object' || Array.isArray(parsed.meta))) {
    throw new Error(`Malformed OAuth store ${file}: 'meta' must be a JSON object.`);
  }
}

function readRevocationDoc(storePath) {
  const file = revocationFileFor(storePath);
  const doc = readJson(file);
  if (doc === undefined) return { grantIds: [], browserIds: [] };
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    throw new Error(`Malformed revocation file ${file}: expected a JSON object.`);
  }
  if (doc.grantIds !== undefined && (!Array.isArray(doc.grantIds) || !doc.grantIds.every((id) => typeof id === 'string'))) {
    throw new Error(`Malformed revocation file ${file}: grantIds must be an array of strings.`);
  }
  if (doc.browserIds !== undefined && (!Array.isArray(doc.browserIds) || !doc.browserIds.every((id) => typeof id === 'string'))) {
    throw new Error(`Malformed revocation file ${file}: browserIds must be an array of strings.`);
  }
  return {
    grantIds: doc.grantIds ? [...doc.grantIds] : [],
    browserIds: doc.browserIds ? [...doc.browserIds] : [],
  };
}

function readPairingInboxDoc(storePath) {
  const file = pairingTokensFileFor(storePath);
  const doc = readJson(file);
  if (doc === undefined) return { tokens: [] };
  if (!doc || typeof doc !== 'object' || Array.isArray(doc) || !Array.isArray(doc.tokens)) {
    throw new Error(`Malformed pairing token inbox ${file}: expected { tokens: [...] }.`);
  }
  const tokens = [];
  for (const t of doc.tokens) {
    if (!t || typeof t !== 'object'
      || typeof t.tokenHash !== 'string' || !/^[0-9a-f]{64}$/.test(t.tokenHash)
      || typeof t.codeHash !== 'string' || !/^[0-9a-f]{64}$/.test(t.codeHash)
      || typeof t.id !== 'string' || typeof t.expiresAt !== 'number' || !Number.isFinite(t.expiresAt)) {
      throw new Error(`Malformed pairing token entry in ${file}.`);
    }
    tokens.push({
      tokenHash: t.tokenHash,
      codeHash: t.codeHash,
      id: t.id,
      label: typeof t.label === 'string' ? t.label : null,
      createdAt: typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
      expiresAt: t.expiresAt,
    });
  }
  return { tokens };
}

/** Read a store file without owning it (for `tapestry-mcp grants list` and `tapestry-mcp pair`). */
export function readStoreSnapshot(storePath) {
  const resolved = path.resolve(storePath);
  const parsed = readJson(resolved);
  const rev = readRevocationDoc(storePath);
  if (parsed === undefined) {
    return {
      meta: { issuer: null, pairLinkTtlSec: null },
      grants: [],
      clients: {},
      pairedBrowsers: [],
      pairingTokens: {},
      revocationRequested: rev.grantIds,
      browserRevocationRequested: rev.browserIds,
    };
  }
  assertValidStoreDoc(parsed, resolved);
  if (parsed.version === 1) {
    return {
      meta: { issuer: null, pairLinkTtlSec: null },
      grants: [],
      clients: {},
      pairedBrowsers: [],
      pairingTokens: {},
      revocationRequested: rev.grantIds,
      browserRevocationRequested: rev.browserIds,
    };
  }
  return {
    meta: asMeta(parsed.meta),
    grants: Object.values(asTable(parsed.grants)),
    clients: asTable(parsed.clients),
    pairedBrowsers: Object.values(asTable(parsed.pairedBrowsers)),
    pairingTokens: asTable(parsed.pairingTokens),
    revocationRequested: rev.grantIds,
    browserRevocationRequested: rev.browserIds,
  };
}

/**
 * Ask the server that owns `storePath` to revoke a grant. Written to the locked side file only; the server applies it
 * at its next token or grant question, with no restart.
 */
export function requestGrantRevocation(storePath, grantId) {
  const file = revocationFileFor(storePath);
  return withFileLock(file, () => {
    const snap = readStoreSnapshot(storePath);
    const knownGrants = new Set(snap.grants.map((g) => g.id));
    if (!knownGrants.has(grantId)) return { ok: false, reason: 'unknown' };
    const knownBrowsers = new Set(snap.pairedBrowsers.map((b) => b.id));
    const current = readRevocationDoc(storePath);
    const grantIds = new Set(current.grantIds.filter((id) => knownGrants.has(id)));
    const browserIds = new Set(current.browserIds.filter((id) => knownBrowsers.has(id)));
    grantIds.add(grantId);
    writeAtomicPrivate(file, `${JSON.stringify({ grantIds: [...grantIds], browserIds: [...browserIds] }, null, 2)}\n`);
    return { ok: true };
  });
}

/**
 * Ask the server that owns `storePath` to revoke a paired browser. Written to the locked side file only; the server
 * applies it before its next authorize/consent request, with no restart.
 */
export function requestBrowserRevocation(storePath, browserId) {
  const file = revocationFileFor(storePath);
  return withFileLock(file, () => {
    const snap = readStoreSnapshot(storePath);
    const knownBrowsers = new Set(snap.pairedBrowsers.map((b) => b.id));
    if (!knownBrowsers.has(browserId)) return { ok: false, reason: 'unknown' };
    const knownGrants = new Set(snap.grants.map((g) => g.id));
    const current = readRevocationDoc(storePath);
    const grantIds = new Set(current.grantIds.filter((id) => knownGrants.has(id)));
    const browserIds = new Set(current.browserIds.filter((id) => knownBrowsers.has(id)));
    browserIds.add(browserId);
    writeAtomicPrivate(file, `${JSON.stringify({ grantIds: [...grantIds], browserIds: [...browserIds] }, null, 2)}\n`);
    return { ok: true };
  });
}

/**
 * Add a hashed one-time pairing token to the locked sibling inbox so a running server sees it with no restart.
 * Only SHA-256 hashes ever reach disk.
 */
export function writePairingTokenToInbox(storePath, entry, { maxTokens = DEFAULT_LIMITS.maxPairingTokens } = {}) {
  const file = pairingTokensFileFor(storePath);
  return withFileLock(file, () => {
    const now = Date.now();
    const snap = readStoreSnapshot(storePath);
    const usedHashes = new Set(
      Object.entries(snap.pairingTokens)
        .filter(([, rec]) => rec && rec.used === true)
        .map(([h]) => h),
    );
    const current = readPairingInboxDoc(storePath);
    const kept = current.tokens.filter((t) => !isExpired(t.expiresAt, now) && !usedHashes.has(t.tokenHash) && t.tokenHash !== entry.tokenHash);
    if (kept.length >= maxTokens) {
      throw new Error(
        `Pairing link inbox already holds ${maxTokens} unredeemed links; wait for existing links to expire or be redeemed before issuing another.`,
      );
    }
    if (typeof entry.codeHash !== 'string' || !/^[0-9a-f]{64}$/.test(entry.codeHash)) {
      throw new Error('Pairing token entry requires a SHA-256 pairing code hash.');
    }
    kept.push({
      tokenHash: entry.tokenHash,
      codeHash: entry.codeHash,
      id: entry.id,
      label: entry.label || null,
      createdAt: entry.createdAt,
      expiresAt: entry.expiresAt,
    });
    writeAtomicPrivate(file, `${JSON.stringify({ tokens: kept }, null, 2)}\n`);
  });
}

/** The single-process file implementation of `OAuthStore`. */
export class FileOAuthStore {
  constructor(filePath, limits = {}) {
    this.filePath = path.resolve(filePath);
    this.revocationFile = revocationFileFor(this.filePath);
    this.pairingTokensFile = pairingTokensFileFor(this.filePath);
    this.limits = { ...DEFAULT_LIMITS, ...limits };
    this._pending = new Map();
    this._pendingPair = new Map();
    this._revocationStamp = null;
    this._pairingTokensStamp = null;
    this._state = this._load();
  }

  _load() {
    const parsed = readJson(this.filePath);
    if (parsed === undefined) return emptyState();
    assertValidStoreDoc(parsed, this.filePath);
    if (parsed.version === 1) {
      // Version 1 held no grants table; its tokens cannot be carried over, so clients sign in again.
      return emptyState();
    }
    return {
      version: STORE_VERSION,
      meta: asMeta(parsed.meta),
      clients: asTable(parsed.clients),
      authCodes: asTable(parsed.authCodes),
      grants: asTable(parsed.grants),
      accessTokens: asTable(parsed.accessTokens),
      pairingTokens: asTable(parsed.pairingTokens),
      pairedBrowsers: asTable(parsed.pairedBrowsers),
    };
  }

  _persist(now = Date.now()) {
    this._prune(now);
    writeAtomicPrivate(this.filePath, `${JSON.stringify(this._state, null, 2)}\n`);
  }

  _grantEnded(g, now) {
    return !g || g.revoked || isExpired(g.expiresAt, now)
      || (g.maxExpiresAt !== undefined && g.maxExpiresAt !== null && isExpired(g.maxExpiresAt, now));
  }

  _browserEnded(b, now) {
    return !b || b.revoked || isExpired(b.expiresAt, now);
  }

  _clientIsProtected(clientId, c, now) {
    if (!c) return false;
    if (c.lastUsedAt) return true;
    if (typeof c.authorizedAt === 'number' && Number.isFinite(c.authorizedAt)
      && c.authorizedAt + this.limits.authorizedClientProtectionMs > now) {
      return true;
    }
    for (const e of this._pending.values()) {
      if (e.clientId === clientId && !isExpired(e.expiresAt, now)) return true;
    }
    for (const ac of Object.values(this._state.authCodes)) {
      if (ac.clientId === clientId && !ac.used && !ac.revoked && !isExpired(ac.expiresAt, now)) return true;
    }
    return false;
  }

  _prune(now) {
    const L = this.limits;
    const s = this._state;
    for (const [k, v] of Object.entries(s.authCodes)) {
      if (typeof v.expiresAt !== 'number' || !Number.isFinite(v.expiresAt) || v.expiresAt + L.codeRetentionMs < now) {
        delete s.authCodes[k];
      }
    }
    for (const [k, v] of Object.entries(s.accessTokens)) {
      if (isExpired(v.expiresAt, now) || !s.grants[v.grantId]) delete s.accessTokens[k];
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
      if (!c.lastUsedAt && !this._clientIsProtected(k, c, now) && c.registeredAt + L.unusedClientTtlMs < now) {
        delete s.clients[k];
      } else if (c.lastUsedAt && c.lastUsedAt + L.idleClientTtlMs < now) {
        delete s.clients[k];
      }
    }
    for (const [k, pt] of Object.entries(s.pairingTokens)) {
      if (typeof pt.expiresAt !== 'number' || !Number.isFinite(pt.expiresAt) || pt.expiresAt + L.pairingTokenRetentionMs < now) {
        delete s.pairingTokens[k];
      }
    }
    for (const [k, b] of Object.entries(s.pairedBrowsers)) {
      if (this._browserEnded(b, now)) {
        if (!b.endedAt) b.endedAt = now;
        if (b.endedAt + L.endedBrowserRetentionMs < now) delete s.pairedBrowsers[k];
      }
    }
  }

  _prunePending(now) {
    for (const [id, e] of this._pending) if (isExpired(e.expiresAt, now)) this._pending.delete(id);
  }

  _prunePendingPair(now) {
    for (const [id, e] of this._pendingPair) if (isExpired(e.expiresAt, now)) this._pendingPair.delete(id);
  }

  /** Revoke a paired browser and cascade to every grant, access token, pending consent, and live auth code it approved. */
  _applyBrowserRevocation(browserId, now) {
    let changed = false;
    const b = Object.hasOwn(this._state.pairedBrowsers, browserId) ? this._state.pairedBrowsers[browserId] : null;
    if (b && !b.revoked) {
      b.revoked = true;
      b.endedAt = now;
      changed = true;
    }
    for (const [reqId, entry] of this._pending) {
      if (entry.pairingId === browserId) this._pending.delete(reqId);
    }
    for (const ac of Object.values(this._state.authCodes)) {
      if (ac.pairingId === browserId && !ac.revoked) {
        ac.revoked = true;
        changed = true;
      }
    }
    for (const g of Object.values(this._state.grants)) {
      if (g.pairingId === browserId && !g.revoked) {
        g.revoked = true;
        g.endedAt = now;
        changed = true;
      }
    }
    return changed;
  }

  /** Apply `tapestry-mcp grants revoke` and `pair revoke` requests written since the last look. Fails closed. */
  _syncRevocations() {
    let st;
    try {
      st = fs.statSync(this.revocationFile);
    } catch (err) {
      if (err && err.code === 'ENOENT') return;
      throw err;
    }
    const stamp = `${st.mtimeMs}:${st.size}`;
    if (stamp === this._revocationStamp) return;
    // Parse and validate BEFORE recording the stamp so a malformed file fails closed on every request.
    const doc = readRevocationDoc(this.filePath);
    let changed = false;
    const now = Date.now();
    for (const id of doc.grantIds) {
      const g = Object.hasOwn(this._state.grants, id) ? this._state.grants[id] : null;
      if (g && !g.revoked) { g.revoked = true; g.endedAt = now; changed = true; }
    }
    for (const id of doc.browserIds) {
      if (this._applyBrowserRevocation(id, now)) changed = true;
    }
    if (changed) {
      for (const [k, a] of Object.entries(this._state.accessTokens)) {
        const g = Object.hasOwn(this._state.grants, a.grantId) ? this._state.grants[a.grantId] : null;
        if (!g || g.revoked) delete this._state.accessTokens[k];
      }
      this._persist(now);
    }
    this._revocationStamp = stamp;
  }

  /** Import pairing token hashes written by `tapestry-mcp pair` without resurrecting spent hashes. Fails closed. */
  _syncPairingTokens() {
    let st;
    try {
      st = fs.statSync(this.pairingTokensFile);
    } catch (err) {
      if (err && err.code === 'ENOENT') return;
      throw err;
    }
    const stamp = `${st.mtimeMs}:${st.size}`;
    if (stamp === this._pairingTokensStamp) return;
    const doc = readPairingInboxDoc(this.filePath);
    const now = Date.now();
    let changed = false;
    for (const t of doc.tokens) {
      if (isExpired(t.expiresAt, now)) continue;
      if (Object.hasOwn(this._state.pairingTokens, t.tokenHash)) continue;
      this._state.pairingTokens[t.tokenHash] = {
        id: t.id,
        codeHash: t.codeHash,
        label: t.label,
        createdAt: t.createdAt,
        expiresAt: t.expiresAt,
        used: false,
      };
      changed = true;
    }
    if (changed) this._persist(now);
    this._pairingTokensStamp = stamp;
  }

  // ── metadata ──
  async setIssuer(issuer, extraMeta = {}) {
    const nextIssuer = typeof issuer === 'string' && issuer ? issuer : null;
    const nextLinkTtl = typeof extraMeta.pairLinkTtlSec === 'number' && Number.isFinite(extraMeta.pairLinkTtlSec) && extraMeta.pairLinkTtlSec > 0
      ? extraMeta.pairLinkTtlSec
      : this._state.meta.pairLinkTtlSec;
    if (this._state.meta.issuer === nextIssuer && this._state.meta.pairLinkTtlSec === nextLinkTtl && fs.existsSync(this.filePath)) {
      return;
    }
    this._state.meta = { issuer: nextIssuer, pairLinkTtlSec: nextLinkTtl };
    this._persist();
  }

  async getIssuer() {
    return this._state.meta.issuer;
  }

  // ── clients ──
  async saveClient(client, { callerKey = null } = {}) {
    const now = Date.now();
    this._prune(now);
    const entries = Object.entries(this._state.clients);
    if (entries.length >= this.limits.maxClients) {
      const evictable = entries.filter(([id, c]) => !this._clientIsProtected(id, c, now));
      if (evictable.length === 0) throw new StoreFullError('clients');
      // Fair eviction: evict the oldest unprotected unused client owned by whichever registrant holds the most
      // unprotected unused slots (tie-break: oldest registeredAt overall). Clients that are in use, opened for
      // authorize by a paired browser, awaiting consent, or holding a live authorization code are never evicted.
      const counts = new Map();
      for (const [, c] of evictable) {
        const k = c.callerKeyHash || c.callerKey || '__none__';
        counts.set(k, (counts.get(k) || 0) + 1);
      }
      let maxCount = 0;
      for (const n of counts.values()) if (n > maxCount) maxCount = n;
      let victimId = null;
      let victimAt = Infinity;
      for (const [id, c] of evictable) {
        const k = c.callerKeyHash || c.callerKey || '__none__';
        if (counts.get(k) !== maxCount) continue;
        const regAt = typeof c.registeredAt === 'number' ? c.registeredAt : 0;
        if (regAt < victimAt) {
          victimAt = regAt;
          victimId = id;
        }
      }
      if (victimId) delete this._state.clients[victimId];
    }
    const callerKeyHash = typeof callerKey === 'string' && callerKey
      ? crypto.createHash('sha256').update(callerKey).digest('hex').slice(0, 16)
      : null;
    this._state.clients[client.client_id] = {
      ...copy(client),
      registeredAt: now,
      authorizedAt: null,
      lastUsedAt: null,
      ...(callerKeyHash ? { callerKeyHash } : {}),
    };
    this._persist(now);
  }

  async getClient(clientId) {
    if (typeof clientId !== 'string' || !Object.hasOwn(this._state.clients, clientId)) return null;
    const c = copy(this._state.clients[clientId]);
    delete c.registeredAt;
    delete c.authorizedAt;
    delete c.lastUsedAt;
    delete c.callerKey;
    delete c.callerKeyHash;
    return c;
  }

  async markClientAuthorized(clientId, now = Date.now()) {
    const c = Object.hasOwn(this._state.clients, clientId) ? this._state.clients[clientId] : null;
    if (!c) return;
    c.authorizedAt = now;
    this._persist(now);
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
    if (isExpired(e.expiresAt)) { this._pending.delete(requestId); return null; }
    return copy(e);
  }

  async takePending(requestId) {
    const e = this._pending.get(requestId);
    if (!e) return null;
    this._pending.delete(requestId);
    return isExpired(e.expiresAt) ? null : e;
  }

  async dropPending(requestId) {
    this._pending.delete(requestId);
  }

  // ── pending browser pairing requests (memory only) ──
  async savePendingPair(requestId, entry) {
    const now = Date.now();
    this._prunePendingPair(now);
    const tokenId = entry && typeof entry.tokenId === 'string' && entry.tokenId ? entry.tokenId : null;
    const perLinkCap = Math.min(this.limits.maxPendingPerPairingLink, this.limits.maxPending);
    if (tokenId && perLinkCap > 0) {
      const sameLink = [];
      for (const [id, e] of this._pendingPair) {
        if (e.tokenId === tokenId) sameLink.push([id, e]);
      }
      if (sameLink.length >= perLinkCap) {
        const counts = new Map();
        for (const [, e] of sameLink) {
          const p = (typeof e.peerKey === 'string' && e.peerKey) ? e.peerKey : '__none__';
          counts.set(p, (counts.get(p) || 0) + 1);
        }
        let maxCount = 0;
        for (const n of counts.values()) if (n > maxCount) maxCount = n;
        for (const [id, e] of sameLink) {
          const p = (typeof e.peerKey === 'string' && e.peerKey) ? e.peerKey : '__none__';
          if (counts.get(p) === maxCount) {
            this._pendingPair.delete(id);
            break;
          }
        }
      }
    }
    if (this._pendingPair.size >= this.limits.maxPending) throw new StoreFullError('pending pairing requests');
    this._pendingPair.set(requestId, copy(entry));
  }

  async getPendingPair(requestId) {
    const e = this._pendingPair.get(requestId);
    if (!e) return null;
    if (isExpired(e.expiresAt)) { this._pendingPair.delete(requestId); return null; }
    return copy(e);
  }

  async takePendingPair(requestId) {
    const e = this._pendingPair.get(requestId);
    if (!e) return null;
    this._pendingPair.delete(requestId);
    return isExpired(e.expiresAt) ? null : e;
  }

  // ── authorization codes ──
  async saveAuthCode(codeHash, record) {
    this._state.authCodes[codeHash] = { ...copy(record), used: false, revoked: false, grantId: null, replayDetected: false };
    this._persist();
  }

  async getAuthCode(codeHash) {
    this._syncRevocations();
    if (typeof codeHash !== 'string' || !Object.hasOwn(this._state.authCodes, codeHash)) return null;
    return copy(this._state.authCodes[codeHash]);
  }

  async consumeAuthCode(codeHash) {
    this._syncRevocations();
    if (typeof codeHash !== 'string' || !Object.hasOwn(this._state.authCodes, codeHash)) return null;
    const rec = this._state.authCodes[codeHash];
    const reused = rec.used === true;
    rec.used = true;
    if (reused) rec.replayDetected = true;
    this._persist();
    return { record: copy(rec), reused };
  }

  async setAuthCodeGrant(codeHash, grantId) {
    if (typeof codeHash !== 'string' || !Object.hasOwn(this._state.authCodes, codeHash)) return { revoked: false };
    const rec = this._state.authCodes[codeHash];
    rec.grantId = grantId;
    if (rec.replayDetected) {
      await this.revokeGrant(grantId);
      return { revoked: true };
    }
    this._persist();
    return { revoked: false };
  }

  async findLiveAuthCodeClientId(codeHash) {
    this._syncRevocations();
    if (typeof codeHash !== 'string' || !Object.hasOwn(this._state.authCodes, codeHash)) return null;
    const rec = this._state.authCodes[codeHash];
    if (!rec || rec.used === true || rec.revoked === true || isExpired(rec.expiresAt)) return null;
    return rec.clientId || null;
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
    current.refreshExpiresAt = typeof current.maxExpiresAt === 'number'
      ? Math.min(next.expiresAt, current.maxExpiresAt)
      : next.expiresAt;
    const rawExpires = Math.max(current.expiresAt, current.refreshExpiresAt, next.accessExpiresAt || 0);
    current.expiresAt = typeof current.maxExpiresAt === 'number' ? Math.min(rawExpires, current.maxExpiresAt) : rawExpires;
    current.lastUsedAt = Date.now();
    this._persist();
    return { grant: copy(current) };
  }

  async findLiveRefreshGrantId(refreshHash) {
    this._syncRevocations();
    if (typeof refreshHash !== 'string' || !refreshHash) return null;
    const now = Date.now();
    const g = Object.values(this._state.grants).find((rec) => rec.refreshHash === refreshHash) || null;
    if (!g || this._grantEnded(g, now)) return null;
    if (g.refreshExpiresAt === null || isExpired(g.refreshExpiresAt, now)) return null;
    return g.id;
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

  // ── browser pairing (ADR 0006) ──
  async savePairingToken(tokenHash, record) {
    const now = Date.now();
    this._syncPairingTokens();
    this._prune(now);
    const active = Object.values(this._state.pairingTokens).filter((t) => !t.used && !isExpired(t.expiresAt, now));
    if (active.length >= this.limits.maxPairingTokens) throw new StoreFullError('pairing tokens');
    this._state.pairingTokens[tokenHash] = { ...copy(record), used: false };
    this._persist(now);
  }

  async peekPairingToken(tokenHash) {
    this._syncPairingTokens();
    if (typeof tokenHash !== 'string' || !Object.hasOwn(this._state.pairingTokens, tokenHash)) return null;
    return copy(this._state.pairingTokens[tokenHash]);
  }

  async consumePairingToken(tokenHash) {
    this._syncPairingTokens();
    if (typeof tokenHash !== 'string' || !Object.hasOwn(this._state.pairingTokens, tokenHash)) return null;
    const rec = this._state.pairingTokens[tokenHash];
    const reused = rec.used === true;
    rec.used = true;
    if (!reused) this._persist();
    return { record: copy(rec), reused };
  }

  async peekLivePairingTokenId(tokenHash) {
    this._syncPairingTokens();
    if (typeof tokenHash !== 'string' || !Object.hasOwn(this._state.pairingTokens, tokenHash)) return null;
    const rec = this._state.pairingTokens[tokenHash];
    if (!rec || rec.used === true || isExpired(rec.expiresAt)) return null;
    return rec.id || null;
  }

  async savePairedBrowser(browser) {
    const now = Date.now();
    this._syncRevocations();
    this._prune(now);
    const live = Object.values(this._state.pairedBrowsers).filter((b) => !this._browserEnded(b, now));
    if (live.length >= this.limits.maxPairedBrowsers) throw new StoreFullError('paired browsers');
    const all = Object.values(this._state.pairedBrowsers).sort((a, b) => a.createdAt - b.createdAt);
    while (all.length >= this.limits.maxPairedBrowsers * 2) delete this._state.pairedBrowsers[all.shift().id];
    this._state.pairedBrowsers[browser.id] = { revoked: false, endedAt: null, ...copy(browser) };
    this._persist(now);
  }

  async getPairedBrowserByHash(cookieHash) {
    this._syncRevocations();
    if (typeof cookieHash !== 'string' || !cookieHash) return null;
    const found = Object.values(this._state.pairedBrowsers).find((b) => b.cookieHash === cookieHash) || null;
    return copy(found);
  }

  async touchPairedBrowser(browserId, now = Date.now()) {
    const b = typeof browserId === 'string' && Object.hasOwn(this._state.pairedBrowsers, browserId)
      ? this._state.pairedBrowsers[browserId] : null;
    if (!b || b.revoked) return;
    b.lastUsedAt = now;
    this._persist(now);
  }

  async listPairedBrowsers() {
    this._syncRevocations();
    return Object.values(this._state.pairedBrowsers).map(copy);
  }

  async revokePairedBrowser(browserId) {
    this._syncRevocations();
    const b = typeof browserId === 'string' && Object.hasOwn(this._state.pairedBrowsers, browserId)
      ? this._state.pairedBrowsers[browserId] : null;
    if (!b) return false;
    const now = Date.now();
    this._applyBrowserRevocation(browserId, now);
    for (const [k, a] of Object.entries(this._state.accessTokens)) {
      const g = Object.hasOwn(this._state.grants, a.grantId) ? this._state.grants[a.grantId] : null;
      if (!g || g.revoked) delete this._state.accessTokens[k];
    }
    this._persist(now);
    return true;
  }
}
