'use strict';
/**
 * What the two kept entries share (story graph-operations-first-slice #60, ADR graph-operations-first-slice/0060):
 *   pageClauses(expr, page)   a read's clauses that page it by key, `expr` the key's Cypher expression
 *   pagedKeys(keys, page)     keys, each once, in order, cut to a page
 *   sharedKeys(read, keys)    the keys more than one node holds, in one read
 *
 * pageClauses and pagedKeys are copies of src/operations/rules/index.js's, which are pure: this folder requires nothing
 * of the old rulebook but the one rule ADR 0060 Decision 1 names. Opens nothing at load.
 */

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** A page's limit, or null for no page; a page that isn't { after, limit, inclusive } throws. */
function limitOf(page) {
  if (page === undefined || page === null) return null;
  if (!isObject(page) || !Number.isInteger(page.limit) || page.limit < 1) throw new Error(`a scan's page must be { after, limit, inclusive }, the limit a whole number from 1; got ${JSON.stringify(page)}`);
  return page.limit;
}

/** `keys`, each once and none empty, in order, cut to `page`: past `after` (from it when inclusive), at most `limit`; all of them with no page. */
function pagedKeys(keys, page) {
  const sorted = [...new Set(keys.filter((k) => typeof k === 'string' && k))].sort(byText);
  const limit = limitOf(page);
  if (limit === null) return sorted;
  const after = typeof page.after === 'string' ? page.after : null;
  const past = after === null ? sorted : sorted.filter((k) => (page.inclusive === true ? k >= after : k > after));
  return past.slice(0, limit);
}

/**
 * The parts of a read that pages by `expr` → { where, tail, params }: `where`, one condition for the read's WHERE;
 * `tail`, to follow its RETURN … AS key; and the parameters. The limit is written into the text, since the driver sends
 * a JavaScript number as a float. From the start, the read asks for keys past the empty one.
 */
function pageClauses(expr, page) {
  const limit = limitOf(page);
  if (limit === null) return { where: `${expr} > $after`, tail: ' ORDER BY key', params: { after: '' } };
  const after = typeof page.after === 'string' ? page.after : null;
  return {
    where: after === null ? `${expr} > $after` : `${expr} ${page.inclusive === true ? '>=' : '>'} $after`,
    tail: ` ORDER BY key LIMIT ${limit}`,
    params: { after: after === null ? '' : after },
  };
}

/**
 * Of `keys`, those more than one TapestryNode holds, tags and change entries aside → Set: one read, from the key's
 * index. Which node such a key names is R0's question, so neither entry judges it (ADR 0059 Decision 2, ADR 0060).
 */
async function sharedKeys(read, keys) {
  const wanted = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k))];
  if (!wanted.length) return new Set();
  const rows = await read(
    `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     WHERE NOT n:GraphChange AND NOT n:NostrEventTag
     WITH key, count(n) AS nodes
     WHERE nodes > 1
     RETURN key`,
    { keys: wanted },
  );
  return new Set(rows.map((r) => r.key).filter((k) => typeof k === 'string'));
}

module.exports = { limitOf, pagedKeys, pageClauses, sharedKeys };
