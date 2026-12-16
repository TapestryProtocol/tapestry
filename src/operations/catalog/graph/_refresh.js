'use strict';
/**
 * The work after a word's write: its stored Tapestry JSON brought in line with the graph (story tapestry-explorer-change
 * #20, ADR tapestry-explorer-change/0020 Decision 1 and owner decision 5). update-node, create-element and add-to-concept
 * declare afterCommit with it; the write path (src/operations/write.js) runs it once the write has committed, and never
 * on a refusal. refreshFromGraph (src/lib/tapestry-derive.js, Decision 2) holds the guard that keeps an entry that may
 * hold what the graph does not.
 *
 *   refreshed(data, key)   refreshes the node keyed `key`; for an answer that carries cacheOutOfDate, sets it and the
 *                          note's cache sentence from what the refresh answered:
 *                            refreshed        false, "Its stored Tapestry JSON was built again from the graph."
 *                            none             the apply's own value, no sentence
 *                            kept or failed   true, a sentence on why the stored copy was left as it was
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

module.exports = { refreshed, BUILT };
