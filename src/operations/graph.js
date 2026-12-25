'use strict';
/**
 * The seam every graph operation and every rule reaches Neo4j through, and nothing else (ADR
 * graph-operations-foundation/0004 Decision 9). `module.exports` is the object itself, as lifecycle's _system.js is:
 * the operations call its methods through it, so a suite can replace them (test/helpers/operationsHarness.js does,
 * with test/helpers/graphFake.js).
 *
 *   writeTransaction(work)  runs work(tx) in one explicit Neo4j write transaction (beginTransaction / commit / rollback),
 *                           opening a fresh session per attempt. A retriable failure before COMMIT is entered, or a
 *                           retriable failure reported by the database itself at COMMIT (for example a deadlock), is
 *                           tried again with exponential backoff (so work must do nothing outside tx), for up to 30
 *                           seconds counted from the first failure. Once COMMIT is
 *                           entered, a lost connection or non-database error is never retried automatically and throws
 *                           CommitOutcomeUnknown (code `outcome-unknown`) — including when a connection drops just
 *                           before the database writes. A commit whose answer carries no new bookmark throws the same.
 *                             tx.run(cypher, params)   → { rows, counters }  (counters: summary.counters.updates())
 *                             tx.read(cypher, params)  → rows
 *   read(cypher, params)    a read outside any write transaction → rows
 *
 * Rows are plain objects, converted by src/lib/neo4j-driver.js's toJS. The driver is required when first called,
 * never at load (ADR graph-operations-foundation/0001 Decision 10).
 */

function rowsOf(result, toJS) {
  return result.records.map((record) => {
    const obj = {};
    for (const key of record.keys) obj[key] = toJS(record.get(key));
    return obj;
  });
}

function countersOf(result) {
  const u = result.summary && result.summary.counters && typeof result.summary.counters.updates === 'function'
    ? result.summary.counters.updates() : {};
  const n = (k) => Number(u[k] || 0);
  return {
    nodesCreated: n('nodesCreated'),
    nodesDeleted: n('nodesDeleted'),
    relationshipsCreated: n('relationshipsCreated'),
    relationshipsDeleted: n('relationshipsDeleted'),
    propertiesSet: n('propertiesSet'),
    labelsAdded: n('labelsAdded'),
  };
}

const OUTCOME_UNKNOWN_CODE = 'outcome-unknown';
const OUTCOME_UNKNOWN_MESSAGE = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';

class CommitOutcomeUnknown extends Error {
  constructor(message = OUTCOME_UNKNOWN_MESSAGE, { cause } = {}) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'CommitOutcomeUnknown';
    this.code = OUTCOME_UNKNOWN_CODE;
    this.isOutcomeUnknown = true;
  }
}

function commitOutcomeUnknown(message = OUTCOME_UNKNOWN_MESSAGE, opts) {
  return new CommitOutcomeUnknown(message, opts);
}

function isCommitOutcomeUnknown(err) {
  return !!(err && err.isOutcomeUnknown === true && err.code === OUTCOME_UNKNOWN_CODE);
}

/**
 * Confirm that the transaction's COMMIT returned a fresh bookmark from the database.
 * On a session with no prior bookmark, any non-empty string bookmark confirms the commit;
 * when prior bookmarks exist, the bookmark set must differ from before the commit.
 * This check lives in one function so it can be replaced on its own.
 */
function confirmCommit(session, beforeBookmarks = []) {
  const after = session && typeof session.lastBookmarks === 'function' ? session.lastBookmarks() : [];
  if (!Array.isArray(after)) return false;
  const nonEmpty = after.filter((b) => typeof b === 'string' && b.trim().length > 0);
  if (!nonEmpty.length) return false;
  const before = Array.isArray(beforeBookmarks)
    ? beforeBookmarks.filter((b) => typeof b === 'string' && b.trim().length > 0)
    : [];
  if (!before.length) return true;
  if (nonEmpty.length !== before.length) return true;
  const beforeSet = new Set(before);
  return nonEmpty.some((b) => !beforeSet.has(b));
}

const DEFAULT_RETRY = Object.freeze({
  maxRetryTimeMs: 30000,
  initialRetryDelayMs: 1000,
  multiplier: 2.0,
  jitterFactor: 0.2,
});

function isDatabaseFailure(err) {
  return !!(err && typeof err.code === 'string' && err.code.startsWith('Neo.'));
}

function jitteredDelayMs(baseMs, jitterFactor) {
  if (!jitterFactor) return Math.max(0, Math.round(baseMs));
  const spread = baseMs * jitterFactor;
  return Math.max(0, Math.round(baseMs - spread + Math.random() * spread * 2));
}

function sleepMs(ms) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const graph = {
  _retryConfig: null,

  async writeTransaction(work) {
    const neo4j = require('neo4j-driver');
    const { getDriver, toJS } = require('../lib/neo4j-driver');
    const cfg = { ...DEFAULT_RETRY, ...(graph._retryConfig || {}) };
    let delay = cfg.initialRetryDelayMs;
    // The time limit runs from the first failure, as the driver's own executeWrite counts it: however long the first
    // attempt took, a retriable failure that ends it is tried again.
    let firstFailureAt = null;
    const mayRetry = (err) => {
      if (firstFailureAt === null) firstFailureAt = Date.now();
      return neo4j.Neo4jError.isRetriable(err) && Date.now() - firstFailureAt <= cfg.maxRetryTimeMs;
    };

    for (;;) {
      // A new session for every attempt, with no bookmark given to it: confirmCommit takes a commit for saved when it
      // brings the session a bookmark it didn't hold. Neo4j answers a commit that wrote nothing with the last
      // transaction's bookmark, so in a session that already held it a write with nothing to change would be answered
      // outcome-unknown.
      const session = getDriver().session({ defaultAccessMode: neo4j.session.WRITE });
      let ntx = null;
      let shouldRetry = false;
      try {
        const before = typeof session.lastBookmarks === 'function' ? session.lastBookmarks() : [];
        let result;
        try {
          ntx = await session.beginTransaction();
          const tx = {
            async run(cypher, params) {
              const r = await ntx.run(cypher, params || {});
              return { rows: rowsOf(r, toJS), counters: countersOf(r) };
            },
            async read(cypher, params) {
              const r = await ntx.run(cypher, params || {});
              return rowsOf(r, toJS);
            },
          };
          result = await work(tx);
        } catch (err) {
          if (ntx && typeof ntx.isOpen === 'function' && ntx.isOpen()) {
            await ntx.rollback().catch(() => {});
          }
          if (mayRetry(err)) {
            shouldRetry = true;
          } else {
            throw err;
          }
        }

        if (!shouldRetry) {
          try {
            await ntx.commit();
          } catch (err) {
            if (isDatabaseFailure(err)) {
              if (mayRetry(err)) {
                shouldRetry = true;
              } else {
                throw err;
              }
            } else {
              throw commitOutcomeUnknown(OUTCOME_UNKNOWN_MESSAGE, { cause: err });
            }
          }
        }

        if (!shouldRetry) {
          if (!confirmCommit(session, before)) throw commitOutcomeUnknown();
          return result;
        }
      } finally {
        await session.close();
      }

      await sleepMs(jitteredDelayMs(delay, cfg.jitterFactor));
      delay *= cfg.multiplier;
    }
  },

  async read(cypher, params) {
    const { runCypher } = require('../lib/neo4j-driver');
    return runCypher(cypher, params || {});
  },

  OUTCOME_UNKNOWN_CODE,
  OUTCOME_UNKNOWN_MESSAGE,
  DEFAULT_RETRY,
  CommitOutcomeUnknown,
  commitOutcomeUnknown,
  isCommitOutcomeUnknown,
  isDatabaseFailure,
  confirmCommit,
};

module.exports = graph;
