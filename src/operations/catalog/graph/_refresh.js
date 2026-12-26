'use strict';
/**
 * The work after a word's write: its stored Tapestry JSON brought in line with the graph (story tapestry-explorer-change
 * #20, ADR tapestry-explorer-change/0020 Decision 1 and owner decision 5). update-node, create-element and add-to-concept
 * declare afterCommit with it, and the six property operations, create-concept and update-concept with refreshedList; the write path
 * (src/operations/write.js) runs it once the write has committed, and never on a refusal. refreshFromGraph
 * (src/lib/tapestry-derive.js, Decision 2) holds the guard that keeps an entry that may hold what the graph does not.
 *
 *   refreshed(data, key)   refreshes the node keyed `key`; for an answer that carries cacheOutOfDate, sets it and the
 *                          note's cache sentence from what the refresh answered:
 *                            refreshed        false, "Its stored Tapestry JSON was built again from the graph."
 *                            none             the apply's own value, no sentence
 *                            kept or failed   true, a sentence on why the stored copy was left as it was
 *
 *   refreshCopies(list)    refreshes each node of [{ key, name }], one at a time, in order; import file calls it, and
 *                          refreshedList
 *   refreshedList(data)    refreshes the nodes an answer's cacheNotRebuilt lists, and leaves in it those still behind (ADR
 *                          word-property-nodes/0001 Decision 5)
 *
 * Its name starts with `_`, so the loader skips it. It loads the derive step only when first called.
 */

const BUILT = 'Its stored Tapestry JSON was built again from the graph.';

async function refreshed(data, key) {
  if (!data || typeof key !== 'string' || !key) return data;
  const { refreshFromGraph } = require('../../../lib/tapestry-derive');
  const r = (await refreshFromGraph(key)) || {};
  if (!('cacheOutOfDate' in data) || r.outcome === 'none') return data;
  const out = { ...data };
  let sentence = null;
  if (r.outcome === 'refreshed') {
    out.cacheOutOfDate = false;
    sentence = BUILT;
  } else {
    out.cacheOutOfDate = true;
    sentence = `Its stored Tapestry JSON was left as it was, so readers of it may see its JSON from before this call: ${String(r.why || 'the derive step could not build it again').replace(/\.$/, '')}.`;
  }
  out.note = [data.note, sentence].filter(Boolean).join(' ');
  return out;
}

/**
 * Each listed node's stored Tapestry JSON brought in line with the graph by refreshFromGraph, one at a time, in order
 * (ADR firmware-from-file/0003 Decision 2) → { rebuilt: [{ key, name }], notRebuilt: [{ key, name, outcome, why }] }.
 * They share one judge, so each concept's JSON Schema is read and compiled once for the list, not once for each node (ADR
 * graph-operations-first-slice/0134 Decision 6).
 * refreshed goes in rebuilt; kept or failed in notRebuilt; none (no deriver takes the node, so it owes the cache no
 * JSON) in neither. It never throws: the write has committed, so a derive step that won't load, or a refresh that
 * throws after all, is the node's failed outcome, never an error answer for a write that landed.
 */
async function refreshCopies(list) {
  const rebuilt = [];
  const notRebuilt = [];
  let refreshFromGraph;
  let judge;
  try {
    ({ refreshFromGraph } = require('../../../lib/tapestry-derive'));
    judge = require('./_schemas').judge(require('../../../lib/derivers/schema-verdicts').readOverRunCypher());
  } catch (e) {
    const why = String((e && e.message) || e);
    return { rebuilt, notRebuilt: list.map(({ key, name }) => ({ key, name, outcome: 'failed', why })) };
  }
  for (const { key, name } of list) {
    let r;
    try { r = (await refreshFromGraph(key, { judge })) || {}; } catch (e) { r = { outcome: 'failed', why: String((e && e.message) || e) }; }
    if (r.outcome === 'refreshed') rebuilt.push({ key, name });
    else if (r.outcome !== 'none') notRebuilt.push({ key, name, outcome: r.outcome === 'kept' ? 'kept' : 'failed', why: r.why || (r.outcome === 'kept' ? null : 'the derive step answered no outcome') });
  }
  return { rebuilt, notRebuilt };
}

/**
 * The property operations' afterCommit (ADR word-property-nodes/0001 Decision 5): refreshes each node the write left in
 * the answer's cacheNotRebuilt, in order, and keeps there only those still behind; cacheOutOfDate says whether any is.
 * An answer with none, a dry run's or already-gone's, is answered as it is.
 * create-concept's calls it too (ADR graph-operations-first-slice/0132 Decision 7).
 */
async function refreshedList(data) {
  if (!data || !Array.isArray(data.cacheNotRebuilt) || !data.cacheNotRebuilt.length) return data;
  const { notRebuilt } = await refreshCopies(data.cacheNotRebuilt);
  return { ...data, cacheOutOfDate: notRebuilt.length > 0, cacheNotRebuilt: notRebuilt };
}

module.exports = { refreshed, refreshCopies, refreshedList, BUILT };
