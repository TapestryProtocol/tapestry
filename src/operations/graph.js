'use strict';
/**
 * The seam every graph operation and every rule reaches Neo4j through, and nothing else (ADR
 * graph-operations-foundation/0004 Decision 9). `module.exports` is the object itself, as lifecycle's _system.js is:
 * the operations call its methods through it, so a suite can replace them (test/helpers/operationsHarness.js does,
 * with test/helpers/graphFake.js).
 *
 *   writeTransaction(work)  runs work(tx) in one explicit Neo4j write transaction (beginTransaction / commit / rollback),
 *                           opening a fresh session per attempt. A retriable failure before COMMIT is entered is tried
 *                           again with exponential backoff (so work must do nothing outside tx), for up to 30 seconds
 *                           counted from the first failure. Once COMMIT is entered, only an error whose code is in
 *                           COMMIT_ROLLED_BACK_CODES counts as "not saved" (retried within the same limit when
 *                           retriable, rethrown otherwise). Every other error at COMMIT — with a Neo. code or without
 *                           one — is never retried automatically and throws CommitOutcomeUnknown (code
 *                           `outcome-unknown`) with the error as its cause, including when a connection drops or the
 *                           database shuts down around the commit. A commit whose answer carries no new bookmark throws
 *                           the same.
 *                             tx.run(cypher, params)   → { rows, counters }  (counters: summary.counters.updates())
 *                             tx.read(cypher, params)  → rows
 *   read(cypher, params)    a read outside any write transaction → rows
 *
 * Rows are plain objects, converted by src/lib/neo4j-driver.js's toJS. The driver is required when first called,
 * never at load (ADR graph-operations-foundation/0001 Decision 10).
 */

const T = require('./timing');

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

/**
 * Neo4j status codes treated as rolled back when returned on COMMIT.
 * Once `commit()` is entered, only an error whose `code` is on this list counts as "not saved";
 * every other error at COMMIT — with or without a `Neo.` code, including
 * `Neo.TransientError.General.DatabaseUnavailable` — throws `CommitOutcomeUnknown` immediately
 * with no second try.
 *
 * Sources:
 * - `Neo.TransientError.Transaction.DeadlockDetected`: Neo4j 5 Status Codes Reference
 *   (errors/all-errors) states the database aborted the transaction, and Neo4j 5 Operations Manual
 *   (database-internals/concurrent-data-access, Deadlocks) states the transaction is rolled back
 *   and terminated. Both pages speak of the transaction rather than COMMIT specifically.
 * - `Neo.ClientError.Schema.ConstraintValidationFailed`: Neo4j 5 Status Codes Reference
 *   (errors/all-errors), Neo4j 5 Operations Manual (concurrent-data-access), and Neo4j 5 Cypher
 *   Manual (constraints) state constraints are enforced on commit and a violation fails and rolls
 *   the transaction back.
 */
const COMMIT_ROLLED_BACK_CODES = Object.freeze([
  'Neo.TransientError.Transaction.DeadlockDetected',
  'Neo.ClientError.Schema.ConstraintValidationFailed',
]);

function isCommitRolledBack(err) {
  return !!(err && typeof err.code === 'string' && COMMIT_ROLLED_BACK_CODES.includes(err.code));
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
              const r = await T.statement(cypher, async (seen) => seen(await ntx.run(cypher, params || {})));
              return { rows: rowsOf(r, toJS), counters: countersOf(r) };
            },
            async read(cypher, params) {
              const r = await T.statement(cypher, async (seen) => seen(await ntx.run(cypher, params || {})));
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
            await T.span('commit', () => ntx.commit());
          } catch (err) {
            if (isCommitRolledBack(err)) {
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
        try {
          await session.close();
        } catch (closeErr) {
          console.error('[graph] session.close() failed after writeTransaction attempt:', (closeErr && closeErr.message) || closeErr);
        }
      }

      await sleepMs(jitteredDelayMs(delay, cfg.jitterFactor));
      delay *= cfg.multiplier;
    }
  },

  async read(cypher, params) {
    const { runCypher } = require('../lib/neo4j-driver');
    return T.statement(cypher, (seen) => runCypher(cypher, params || {}, undefined, seen));
  },

  OUTCOME_UNKNOWN_CODE,
  OUTCOME_UNKNOWN_MESSAGE,
  DEFAULT_RETRY,
  COMMIT_ROLLED_BACK_CODES,
  CommitOutcomeUnknown,
  commitOutcomeUnknown,
  isCommitOutcomeUnknown,
  isCommitRolledBack,
  confirmCommit,
};

module.exports = graph;
