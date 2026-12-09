'use strict';
/**
 * The walk from a concept or a set to its elements, through the class thread, which graph list-elements and graph
 * list-misfits share (ADR graph-operations-first-slice/0011 Decision 2; ADR dlist-watchlist/0003 Decision 2): moved here
 * from list-elements.js, unchanged, so the two can't drift.
 *
 *   types()                          the class thread's relationship types, as firmware names them
 *   walkOf(T, { fromConcept, direct })  the walk to `e`, from one of four fixed texts: a concept's or a set's, all or
 *                                    direct. Its parameter is $key, the header's or the set's tapestryKey
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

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

module.exports = { types, walkOf };
