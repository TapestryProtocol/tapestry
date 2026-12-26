import { IN } from './readAll';
import { useNodeRows } from './useNodeStatus';
import { useWordBatches } from './useWordBatches';

/**
 * What the Health Audit's "Node Reduction" reads (story graph-node-reduction #1; ADR graph-node-reduction/0001 Decision 4):
 * graph list-node-status once, for the words, then their keys to graph check-reduction-states, as useWordBatches.js sends
 * them.
 *
 * useNodeReduction(onReadStatus) → { read, checked, state, retryWords }, as useNodeStatus gives them.
 */

const CHECK = '/api/tapestry/graph/check-reduction-states';

export function useNodeReduction(onReadStatus) {
  const read = useNodeRows(onReadStatus);
  return { read, ...useWordBatches(read.state === IN ? read.value : null, CHECK, onReadStatus) };
}
