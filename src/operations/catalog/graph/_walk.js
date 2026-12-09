'use strict';
/**
 * The walk from a concept or a set to its elements, through the class thread, and the two statements that read it,
 * which graph list-elements, graph list-misfits and graph describe-concept share (ADR graph-operations-first-slice/0011
 * Decision 2; ADR dlist-watchlist/0003 Decision 2; ADR graph-operations-first-slice/0065 Decision 4): moved here from
 * list-elements.js, unchanged, so the reads can't drift and can't count the same concept two ways.
 *
 *   types()                          the class thread's relationship types, as firmware names them
 *   walkOf(T, { fromConcept, direct })  the walk to `e`, from one of four fixed texts: a concept's or a set's, all or
 *                                    direct. Its parameter is $key, the header's or the set's tapestryKey
 *   countOf(T, opts)                 the count statement over that walk: each keyed element once, how many there are
 *                                    (`seen`) and how many the point of view keeps (`kept`). Its parameters are $key and
 *                                    reads.js's trustParams
 *   pageOf(T, opts, limit)           the page statement: the elements the point of view keeps after $after, in
 *                                    tapestryKey order, `limit` of them (a checked whole number, written into the text:
 *                                    the driver would send a parameter as a float). Its parameters are countOf's and $after
 *   countElements(read, T, opts, params)  countOf run → { seen, kept }
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');

/** The class thread's relationship types, as firmware names them (as _fields.js takes them). */
function types() {
  const { relAlias } = require('../../../api/normalize/firmware');
  return { INIT: relAlias('CLASS_THREAD_INITIATION'), PROP: relAlias('CLASS_THREAD_PROPAGATION'), TERM: relAlias('CLASS_THREAD_TERMINATION') };
}

/** The walk to `e`, from one of four fixed texts: a concept's or a set's, all or direct. Nothing comes from input. */
function walkOf(T, { fromConcept, direct }) {
  const down = direct ? '' : `-[:${T.PROP}*0..]->()`;
  return fromConcept
    ? `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)${down}-[:${T.TERM}]->(e)`
    : `MATCH (s:TapestryNode {tapestryKey: $key})
     WHERE (s:Set OR s:Superset) AND s.uuid IS NOT NULL
     MATCH (s)${down}-[:${T.TERM}]->(e)`;
}

/** The count statement: every keyed element the walk reaches, once, and how many of them the point of view keeps. */
function countOf(T, opts) {
  return `${walkOf(T, opts)}
       WITH DISTINCT e
       WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
       ${R.trust('e')}
       RETURN count(e) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`;
}

/** The page statement: up to `limit` of the elements the point of view keeps after $after, by tapestryKey. */
function pageOf(T, opts, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`_walk.js pageOf: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${walkOf(T, opts)}
       WITH DISTINCT e
       WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}' AND ($after IS NULL OR e.tapestryKey > $after)
       ${R.trust('e')}
       WHERE counts
       RETURN ${R.nodeColumns('e')}
       ORDER BY tapestryKey
       LIMIT ${limit}`;
}

const asCount = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : Number(x) || 0);

/** countOf, run with `params` ($key and trustParams) → { seen, kept }. */
async function countElements(read, T, opts, params) {
  const rows = await read(countOf(T, opts), params);
  return { seen: rows.length ? asCount(rows[0].seen) : 0, kept: rows.length ? asCount(rows[0].kept) : 0 };
}

// asCount: a count as Neo4j answers one (an integer object, or a number from the fake), for any reader of these statements.
module.exports = { types, walkOf, countOf, pageOf, countElements, asCount };
