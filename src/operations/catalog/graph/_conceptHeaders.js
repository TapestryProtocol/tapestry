'use strict';
/**
 * The concept headers in view and their supersets, shared by graph picture and graph concept-integration (ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 3; the statements are graph picture's statements 1 and 2, ADR
 * tapestry-explorer-search-tapestries/0001 Decision 1, moved here unchanged).
 *
 * A read: no write transaction, nothing written, nothing signed. Both statements open on ConceptHeader|ListHeader or
 * Superset, so they stay fast on multi-million-node graphs.
 */

const R = require('../../reads');
const { nameOrder } = require('./_conceptParts');

const validKey = (k) => typeof k === 'string' && k.length > 0 && k !== '{}';

/** 1. Every keyed concept header (ConceptHeader or ListHeader) with its trust verdict. */
const headersStatement = () => `MATCH (h:ConceptHeader|ListHeader)
     WHERE h:TapestryNode AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '' AND h.tapestryKey <> '{}'
     WITH DISTINCT h
     ${R.trust('h')}
     RETURN ${R.nodeColumns('h')}, counts`;

/** 2. Every kept superset linked from a kept concept header by class-thread initiation. */
const supersetsStatement = (T) => `MATCH (s:Superset)<-[:${T.INIT}]-(h:ConceptHeader|ListHeader)
     WHERE s:TapestryNode AND s.tapestryKey IS NOT NULL AND s.tapestryKey <> '' AND s.tapestryKey <> '{}'
       AND h.tapestryKey IN $headers
     WITH DISTINCT s, h.tapestryKey AS hKey
     ${R.trust('s', ['hKey'])}
     WHERE counts
     RETURN DISTINCT hKey, ${R.nodeColumns('s')}`;

/**
 * Run statement 1 under `pov` and answer `{ headers, kept, leftOut }`: the kept concept headers in nameOrder, each a node
 * as reads.js answers one, with kept and leftOut counted over the headers `inScope(node, counts)` takes (every keyed
 * header when it is left out, as graph picture counts them).
 */
async function keptHeaders(read, pov, inScope = () => true) {
  const rows = await read(headersStatement(), R.trustParams(pov));
  const seen = new Map();
  for (const row of rows) {
    if (!validKey(row.tapestryKey)) continue;
    const existing = seen.get(row.tapestryKey);
    if (existing) {
      if (row.counts === true) existing.counts = true;
    } else {
      seen.set(row.tapestryKey, { node: R.nodeOf(row, pov.own), counts: row.counts === true });
    }
  }
  const scoped = [...seen.values()].filter((entry) => inScope(entry.node, entry.counts));
  const headers = scoped.filter((entry) => entry.counts).map((entry) => entry.node).sort(nameOrder);
  return { headers, kept: headers.length, leftOut: Math.max(0, scoped.length - headers.length) };
}

module.exports = { headersStatement, supersetsStatement, keptHeaders };
