/**
 * Tapestry LMDB Store — key-value storage for serialized/derived representations.
 *
 * Each entry is keyed by a node's `tapestryKey` (a v4 UUID assigned once, never changed).
 * Values are JSON envelopes: { updatedAt, rebuiltFrom?, data }
 *
 * Where it is (ADR tapestry-lmdb-protocol/0003 Decision 1, Amendment 1): TAPESTRY_LMDB_PATH when set, else
 * <BRAINSTORM_BASE_DIR, default /var/lib/brainstorm>/tapestry-lmdb, on the data volume of every instance. The path
 * is read when the store opens, never when this module loads. At its first open with no TAPESTRY_LMDB_PATH, the
 * store takes in the legacy store, $HOME/.tapestry/lmdb or where TAPESTRY_LMDB_LEGACY_PATH says (Decision 2).
 *
 * Usage:
 *   const store = require('../lib/tapestry-store');
 *
 *   // Read
 *   const entry = store.get('some-uuid-v4');
 *   // → { updatedAt: 1711245600, data: { ... } } or null
 *
 *   // Write
 *   store.put('some-uuid-v4', { elements: [...] }, { rebuiltFrom: 'class-thread-traversal' });
 *
 *   // Delete
 *   store.remove('some-uuid-v4');
 *
 *   // Stats
 *   const { count, path } = store.stats();
 *
 *   // A backup's copy, and a restore from one (Decisions 3 and 4)
 *   await store.copyTo(dir);      // → { entries }
 *   store.replaceFrom(dir);       // → { entries }
 */

const { open } = require('lmdb');
const fs = require('fs');
const path = require('path');
const { dataDir } = require('./instance-paths');

const STORE_FOLDER = 'tapestry-lmdb';
/** The store's open options: the store, the legacy store and every copy open with them. */
const OPTIONS = Object.freeze({
  compression: true,
  // 256 MB map size — grows automatically on most platforms
  mapSize: 256 * 1024 * 1024,
});

let _db = null;
let _openedAt = null;

/** Where the store is: TAPESTRY_LMDB_PATH, else <BRAINSTORM_BASE_DIR>/tapestry-lmdb (Decision 1, Amendment 1). */
function storePath() {
  if (process.env.TAPESTRY_LMDB_PATH) return process.env.TAPESTRY_LMDB_PATH;
  return path.join(dataDir(), STORE_FOLDER);
}

/**
 * Where the store was before ADR 0003: TAPESTRY_LMDB_LEGACY_PATH when set (ADR graph-operations-first-slice/0068
 * Decision 6, so a throwaway instance never takes in or moves a developer's own), else $HOME/.tapestry/lmdb, /root when
 * HOME is unset.
 */
function legacyPath() {
  if (process.env.TAPESTRY_LMDB_LEGACY_PATH) return process.env.TAPESTRY_LMDB_LEGACY_PATH;
  return path.join(process.env.HOME || '/root', '.tapestry', 'lmdb');
}

/** Whether two paths name one folder, symlinks followed; false when either can't be resolved. */
function sameFolder(a, b) {
  try { return fs.realpathSync(a) === fs.realpathSync(b); } catch { return path.resolve(a) === path.resolve(b); }
}

/** A UTC time as backup ids write it: YYYYMMDDTHHMMSSZ. */
function stamp(date = new Date()) {
  const s = date.toISOString();
  return `${s.slice(0, 4)}${s.slice(5, 7)}${s.slice(8, 10)}T${s.slice(11, 13)}${s.slice(14, 16)}${s.slice(17, 19)}Z`;
}

/** LMDB's meta-page magic, 0xBEEFC0DE, little-endian at byte 24 of the files lmdb-js writes (checked 2026-12-08). */
const LMDB_MAGIC = 0xBEEFC0DE;
const MAGIC_AT = 24;
/**
 * Does `file` start like an LMDB environment? Opening one that doesn't aborts the whole process in lmdb's native
 * code, past any try/catch, so a file is checked before it is opened.
 */
function looksLikeLmdb(file) {
  let fd = null;
  try {
    fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(MAGIC_AT + 4);
    if (fs.readSync(fd, head, 0, head.length, 0) < head.length) return false;
    return head.readUInt32LE(MAGIC_AT) === LMDB_MAGIC;
  } catch {
    return false;
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
}

/**
 * Decision 2: take in the legacy store, once. Every legacy entry whose key `db` lacks is put, in one transaction;
 * nothing is put over a key `db` holds. Then the legacy folder is renamed aside, lmdb.moved-<time>, and kept. Any
 * failure is logged and leaves the legacy folder where it is, for the next open to try again.
 */
function moveLegacy(db) {
  const legacy = legacyPath();
  if (!fs.existsSync(path.join(legacy, 'data.mdb'))) return;
  // The same folder by another name (a symlink an operator made) is no legacy store.
  if (sameFolder(legacy, storePath())) return;
  if (!looksLikeLmdb(path.join(legacy, 'data.mdb'))) {
    console.error(`[tapestry-store] ${legacy}/data.mdb is not an LMDB environment, so it was not moved. It is left where it is.`);
    return;
  }
  let old = null;
  try {
    old = open({ path: legacy, ...OPTIONS, readOnly: true });
    let moved = 0;
    let present = 0;
    db.transactionSync(() => {
      for (const { key, value } of old.getRange()) {
        if (db.get(key) === undefined) {
          db.putSync(key, value);
          moved++;
        } else {
          present++;
        }
      }
    });
    old.close();
    old = null;
    const aside = path.join(path.dirname(legacy), `lmdb.moved-${stamp()}`);
    try {
      fs.renameSync(legacy, aside);
    } catch (err) {
      // Another process opening the store at the same moment moved it first: its entries are in, as are ours.
      if (err.code === 'ENOENT' && !fs.existsSync(legacy)) {
        console.log(`[tapestry-store] ${legacy} was moved aside by another process; its ${moved + present} entries are in ${storePath()}`);
        return;
      }
      throw err;
    }
    console.log(`[tapestry-store] moved ${moved} entries from ${legacy} into ${storePath()} (${present} already there); the old folder is kept as ${aside}`);
  } catch (err) {
    console.error(`[tapestry-store] could not move the legacy store at ${legacy}: ${err.message}. It is left where it is, and the next open tries again.`);
    if (old) { try { old.close(); } catch { /* already closed */ } }
  }
}

/**
 * Get or create the singleton LMDB database.
 */
function getDb() {
  if (!_db) {
    const dir = storePath();
    // A folder the store makes is mode 0700; one that is already there, such as one an operator named, keeps its own.
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      fs.chmodSync(dir, 0o700);
    }
    _db = open({ path: dir, ...OPTIONS });
    _openedAt = dir;
    console.log(`[tapestry-store] LMDB opened at ${dir}`);
    if (!process.env.TAPESTRY_LMDB_PATH) moveLegacy(_db);
  }
  return _db;
}

/**
 * Get a tapestryJSON entry by key.
 * @param {string} key - tapestryKey (v4 UUID)
 * @returns {object|null} The stored envelope, or null if not found.
 */
function get(key) {
  const db = getDb();
  const val = db.get(key);
  return val ?? null;
}

/**
 * Store a tapestryJSON entry.
 * @param {string} key - tapestryKey (v4 UUID)
 * @param {object} data - The derived JSON to store
 * @param {object} [meta] - Optional metadata (rebuiltFrom, etc.)
 * @returns {Promise<object>} The stored envelope (resolves after write is durable).
 */
async function put(key, data, meta = {}) {
  const db = getDb();
  const envelope = {
    updatedAt: Math.floor(Date.now() / 1000),
    ...meta,
    data,
  };
  await db.put(key, envelope);
  return envelope;
}

/**
 * Remove a tapestryJSON entry.
 * @param {string} key - tapestryKey (v4 UUID)
 * @returns {Promise<void>}
 */
async function remove(key) {
  const db = getDb();
  await db.remove(key);
}

/**
 * Get store statistics.
 * @returns {{ count: number, path: string }}
 */
function stats() {
  const db = getDb();
  const stat = db.getStats();
  return {
    count: stat.entryCount ?? 0,
    path: _openedAt || storePath(),
  };
}

/**
 * List all keys (for debugging / admin).
 * @param {number} [limit=100]
 * @returns {string[]}
 */
function listKeys(limit = 100) {
  const db = getDb();
  const keys = [];
  for (const { key } of db.getRange({ limit })) {
    keys.push(key);
  }
  return keys;
}

/** How many entries the LMDB environment in `dir` holds, read from a scratch copy so `dir` gains no lock.mdb. */
function countIn(dir) {
  const scratch = fs.mkdtempSync(path.join(path.dirname(dir), '.count-'));
  try {
    fs.copyFileSync(path.join(dir, 'data.mdb'), path.join(scratch, 'data.mdb'));
    const copy = open({ path: scratch, ...OPTIONS, readOnly: true });
    try { return copy.getStats().entryCount ?? 0; } finally { copy.close(); }
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * Decision 3: a compacted copy of the whole store into `dir`, as `dir/data.mdb` alone, opening the store first if
 * need be (so the move of Decision 2 runs first). Resolves { entries }, counted from the copy.
 */
async function copyTo(dir) {
  const db = getDb();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  await db.backup(dir, true);
  for (const extra of fs.readdirSync(dir)) {
    if (extra !== 'data.mdb') fs.rmSync(path.join(dir, extra), { recursive: true, force: true });
  }
  fs.chmodSync(path.join(dir, 'data.mdb'), 0o600);
  return { entries: countIn(dir) };
}

/**
 * Decision 4, steps 2–4: replace every entry of the store with those of the LMDB environment in `dir` (a scratch
 * copy the caller owns), in one write transaction: either every entry is replaced or none is. Returns { entries }.
 */
function replaceFrom(dir) {
  if (!looksLikeLmdb(path.join(dir, 'data.mdb'))) throw new Error(`${dir}/data.mdb is not an LMDB environment`);
  const db = getDb();
  const source = open({ path: dir, ...OPTIONS, readOnly: true });
  try {
    const entries = [];
    for (const { key, value } of source.getRange()) entries.push([key, value]);
    db.transactionSync(() => {
      db.clearSync();
      for (const [key, value] of entries) db.putSync(key, value);
    });
    return { entries: entries.length };
  } finally {
    source.close();
  }
}

/**
 * Close the LMDB database (for clean shutdown).
 */
function close() {
  if (_db) {
    _db.close();
    _db = null;
    _openedAt = null;
  }
}

module.exports = { get, put, remove, stats, listKeys, close, getDb, storePath, legacyPath, copyTo, replaceFrom, looksLikeLmdb, OPTIONS };
