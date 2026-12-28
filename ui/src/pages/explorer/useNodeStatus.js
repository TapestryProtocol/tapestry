import { useMemo } from 'react';
import { IN, useReadOne } from './readAll';
import { useWordBatches } from './useWordBatches';

/**
 * What the Health Audit's "Node Status" and "Overview" both read, so neither can say what the other doesn't (stories
 * graph-health-overview #2 and #3; ADRs graph-health-overview/0002 Decision 5 and graph-health-overview/0003 Decision 1):
 * graph list-node-status once, then its words' keys to graph check-validation, as useWordBatches.js sends them.
 *
 * useNodeStatus(onReadStatus) → { read, checked, state, retryWords }: read, the first read as useReadOne gives it; the rest
 * as useWordBatches gives them.
 */

const ROWS = '/api/tapestry/graph/list-node-status';
const CHECK = '/api/tapestry/graph/check-validation';
const EVERYONE = { pov: 'everyone' };

const whole = (data) => (Array.isArray(data.rows) ? data : null);

/** The graph's words and orphans, which "Node Reduction" reads too. */
export const useNodeRows = (onReadStatus) => useReadOne(ROWS, EVERYONE, whole, onReadStatus);

export function useNodeStatus(onReadStatus) {
  const read = useNodeRows(onReadStatus);
  const { checked, state, retryWords } = useWordBatches(read.state === IN ? read.value : null, CHECK, onReadStatus);
  return useMemo(() => ({ read, checked, state, retryWords }), [read, checked, state, retryWords]);
}
