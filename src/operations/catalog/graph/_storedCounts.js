'use strict';
/**
 * The bound on one read of the Nodes table, and Neo4j's own counts of labels (story tapestry-explorer-nodes #1; ADR
 * tapestry-explorer-nodes/0001 Amendment 3, "The bound and Neo4j's own counts"). graph list-nodes and graph list-labels
 * take all three from here, so the two reads judge a graph by the same size.
 *
 * A stored count is every node that carries a label: with a key or none, by any author, the same from every point of
 * view. Neo4j answers `MATCH (n:<label>) RETURN count(n)` from its count store (NodeCountFromCountStore) without reading
 * a node, so it costs the same at 30,000 nodes and at 4 million. A label goes into a statement's text only after
 * `CALL db.labels()` has listed it; any other label counts 0, with no statement.
 */

const { asCount } = require('./_walk');

/** The most nodes one read of graph list-nodes works through, and one read of graph list-labels counts node by node. */
const BOUND = 50000;

/** A label as a quoted name: between backticks, each backtick in it written twice. */
const quoteLabel = (label) => `\`${String(label).replace(/`/g, '``')}\``;

const LABELS = 'CALL db.labels() YIELD label RETURN label';

/**
 * Each label of `labels` with its stored count, in the order asked, each once: a Map. One `CALL db.labels()`, then one
 * count statement for each asked label it lists. A label it does not list counts 0 and goes into no statement.
 */
async function storedCounts(read, labels) {
  const asked = [...new Set((labels || []).filter((l) => typeof l === 'string'))];
  const out = new Map(asked.map((l) => [l, 0]));
  if (!asked.length) return out;
  const known = new Set((await read(LABELS, {})).map((r) => r.label).filter((l) => typeof l === 'string'));
  for (const label of asked) {
    if (!known.has(label)) continue;
    const rows = await read(`MATCH (n:${quoteLabel(label)}) RETURN count(n) AS count`, {});
    out.set(label, rows.length ? asCount(rows[0].count) : 0);
  }
  return out;
}

module.exports = { BOUND, quoteLabel, storedCounts };
