'use strict';
/**
 * The seam every graph operation and every rule reaches Neo4j through, and nothing else (ADR
 * graph-operations-foundation/0004 Decision 9). `module.exports` is the object itself, as lifecycle's _system.js is:
 * the operations call its methods through it, so a suite can replace them (test/helpers/operationsHarness.js does,
 * with test/helpers/graphFake.js).
 *
 *   writeTransaction(work)  runs work(tx) in one Neo4j write transaction (session.executeWrite, which runs it again
 *                           on a transient error such as a deadlock, so work does nothing outside tx) and resolves
 *                           what work resolves. A throw rolls everything back.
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

const graph = {
  async writeTransaction(work) {
    const neo4j = require('neo4j-driver');
    const { getDriver, toJS } = require('../lib/neo4j-driver');
    const session = getDriver().session({ defaultAccessMode: neo4j.session.WRITE });
    try {
      const before = typeof session.lastBookmarks === 'function' ? session.lastBookmarks() : [];
      const result = await session.executeWrite(async (ntx) => {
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
        return work(tx);
      });
      if (!confirmCommit(session, before)) throw commitOutcomeUnknown();
      return result;
    } finally {
      await session.close();
    }
  },

  async read(cypher, params) {
    const { runCypher } = require('../lib/neo4j-driver');
    return runCypher(cypher, params || {});
  },

  OUTCOME_UNKNOWN_CODE,
  OUTCOME_UNKNOWN_MESSAGE,
  CommitOutcomeUnknown,
  commitOutcomeUnknown,
  isCommitOutcomeUnknown,
  confirmCommit,
};

module.exports = graph;
