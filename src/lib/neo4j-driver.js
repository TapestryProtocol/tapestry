/**
 * Neo4j Bolt driver — shared singleton for the Tapestry Express server.
 *
 * Usage:
 *   const { runCypher, getDriver } = require('../lib/neo4j-driver');
 *
 *   // Simple query — returns array of plain objects
 *   const rows = await runCypher('MATCH (n) RETURN count(n) AS total');
 *   // → [{ total: 5891 }]
 *
 *   // Parameterized query
 *   const rows = await runCypher(
 *     'MATCH (n {uuid: $uuid}) RETURN n.name AS name',
 *     { uuid: '39998:2d1f...:abc123' }
 *   );
 *
 *   // A write, with an optional transaction config, as runCypher takes one
 *   await writeCypher('MATCH (n {uuid: $uuid}) SET n.seen = true', { uuid }, { timeout: 30000 });
 *
 *   // Several writes that land together or not at all: one transaction, one list of rows per statement
 *   await writeStatements([{ cypher: 'MATCH …', params: { uuid } }, { cypher: 'MERGE …' }], { timeout: 30000 });
 *
 *   // A read of many rows, each handed on as it comes, with an optional transaction config
 *   await streamCypher('MATCH (u:NostrUser) RETURN u.pubkey AS pubkey', {}, (row) => seen.add(row.pubkey), { timeout: 300000 });
 *
 *   // A whole number as a Neo4j integer: a JavaScript number goes over Bolt as a float
 *   const rows = await runCypher('MATCH (n) WHERE n.hops <= $hops RETURN count(n) AS c', { hops: wholeNumber(2) });
 *
 *   // Direct driver access (for transactions, etc.)
 *   const driver = getDriver();
 */

const neo4j = require('neo4j-driver');
const { getConfigFromFile } = require('../utils/config');

let _driver = null;

/**
 * Get or create the singleton Neo4j driver.
 */
function getDriver() {
  if (!_driver) {
    const user = getConfigFromFile('NEO4J_USER', 'neo4j');
    const password = getConfigFromFile('NEO4J_PASSWORD', '');
    const uri = getConfigFromFile('NEO4J_URI', 'bolt://localhost:7687');

    _driver = neo4j.driver(uri, neo4j.auth.basic(user, password), {
      maxConnectionPoolSize: 20,
      connectionAcquisitionTimeout: 30000,
    });
  }
  return _driver;
}

/**
 * Run a Cypher query and return an array of plain JS objects.
 *
 * Neo4j Integer values are automatically converted to JS numbers
 * (safe for values < Number.MAX_SAFE_INTEGER).
 *
 * @param {string} cypher - Cypher query string
 * @param {Object} [params={}] - Query parameters
 * @param {Object} [txConfig] - Optional transaction config (e.g. { timeout: ms })
 *   forwarded to session.run; omit for the default (no per-query deadline).
 * @param {Function} [onResult] - Given the driver's result before its rows are read, for its summary
 * @returns {Promise<Array<Object>>}
 */
async function runCypher(cypher, params = {}, txConfig, onResult) {
  const driver = getDriver();
  const session = driver.session({ defaultAccessMode: neo4j.session.READ });
  try {
    const result = await session.run(cypher, params, txConfig);
    if (onResult) onResult(result);
    return rowsOf(result);
  } finally {
    await session.close();
  }
}

/** A result's records as plain objects, each value through toJS. */
function rowsOf(result) {
  return result.records.map(record => {
    const obj = {};
    for (const key of record.keys) {
      obj[key] = toJS(record.get(key));
    }
    return obj;
  });
}

/**
 * Plan a query without running it (EXPLAIN, in a READ session) and return the root
 * of its plan tree: { operatorType, arguments, children }. Throws the planner's error
 * for a query that doesn't parse or plan.
 */
async function explainCypher(cypher, params = {}) {
  const driver = getDriver();
  const session = driver.session({ defaultAccessMode: neo4j.session.READ });
  try {
    const result = await session.run('EXPLAIN ' + cypher, params);
    return result.summary.plan;
  } finally {
    await session.close();
  }
}

/**
 * Run a write query (CREATE, MERGE, DELETE, SET, etc.).
 * Same interface as runCypher but uses WRITE access mode. txConfig (e.g. { timeout: ms }) goes to session.run.
 */
async function writeCypher(cypher, params = {}, txConfig) {
  const driver = getDriver();
  const session = driver.session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    return rowsOf(await session.run(cypher, params, txConfig));
  } finally {
    await session.close();
  }
}

/**
 * Run a list of { cypher, params } in order, in one write transaction (session.executeWrite, given txConfig), so they
 * land together or not at all (ADR security-auth-exposure/0010 Decision 1). Nothing runs after a statement that fails.
 * The driver runs the transaction again for an error it can retry, so the statements must be safe to run twice.
 * Resolves with one list of rows per statement; an empty list resolves [] without opening a session.
 */
async function writeStatements(statements, txConfig) {
  if (!statements.length) return [];
  const driver = getDriver();
  const session = driver.session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    return await session.executeWrite(async (tx) => {
      const out = [];
      for (const { cypher, params } of statements) {
        out.push(rowsOf(await tx.run(cypher, params || {})));
      }
      return out;
    }, txConfig);
  } finally {
    await session.close();
  }
}

/**
 * A whole number as a Neo4j integer, for a parameter Neo4j must read as an integer (ADR security-auth-exposure/0010
 * Decision 5): the driver sends a JavaScript number as a float, which LIMIT refuses and SET stores as a float. Throws a
 * TypeError for anything but a safe integer, so a caller checks its input first.
 */
function wholeNumber(n) {
  if (!Number.isSafeInteger(n)) throw new TypeError('wholeNumber: not a safe integer');
  return neo4j.int(n);
}

/**
 * Run a read and hand each record to onRecord(row) as a plain object, as the driver delivers it. The result is
 * subscribed to, never awaited whole, so the driver keeps none of the records: memory is what onRecord keeps. For a
 * read of millions of rows, such as backup's count of every key (graph-operations-foundation ADR 0003 Amendment 2).
 * txConfig (e.g. { timeout: ms }) goes to session.run, as runCypher's does (ADR security-auth-exposure/0010, its
 * amendment for the customer GrapeRank scripts); omit it for no per-query deadline.
 * Resolves when the last record has been handed on; the session is closed either way.
 */
async function streamCypher(cypher, params = {}, onRecord, txConfig) {
  const driver = getDriver();
  const session = driver.session({ defaultAccessMode: neo4j.session.READ });
  try {
    await new Promise((resolve, reject) => {
      session.run(cypher, params, txConfig).subscribe({
        onNext: (record) => {
          const obj = {};
          for (const key of record.keys) obj[key] = toJS(record.get(key));
          try { onRecord(obj); } catch (err) { reject(err); }
        },
        onCompleted: () => resolve(),
        onError: (err) => reject(err),
      });
    });
  } finally {
    await session.close();
  }
}

/**
 * Gracefully close the driver (call on process shutdown).
 */
async function closeDriver() {
  if (_driver) {
    await _driver.close();
    _driver = null;
  }
}

/**
 * Convert Neo4j driver values to plain JS.
 *  - Integer → number
 *  - Node/Relationship → plain object with properties
 *  - Path → array of nodes
 *  - Arrays → recursively converted
 *  - null/undefined → null
 */
function toJS(value) {
  if (value === null || value === undefined) return null;

  // Neo4j Integer
  if (neo4j.isInt(value)) {
    return value.toNumber();
  }

  // Node
  if (value.constructor && value.constructor.name === 'Node') {
    return { ...value.properties, _labels: value.labels, _id: value.identity.toNumber() };
  }

  // Relationship
  if (value.constructor && value.constructor.name === 'Relationship') {
    return { ...value.properties, _type: value.type, _id: value.identity.toNumber() };
  }

  // Path
  if (value.constructor && value.constructor.name === 'Path') {
    return value.segments.map(seg => ({
      start: toJS(seg.start),
      rel: toJS(seg.relationship),
      end: toJS(seg.end),
    }));
  }

  // Array
  if (Array.isArray(value)) {
    return value.map(toJS);
  }

  return value;
}

module.exports = { getDriver, runCypher, explainCypher, writeCypher, writeStatements, streamCypher, closeDriver, toJS, wholeNumber };
