import { useEffect, useMemo } from 'react';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { FAILED, useReadOne } from './readAll';

/**
 * The one read behind a graph's two pictures of its concept headers, "Concept headers only" and "Graphical View" (ADR
 * graph-graphical-view/0001 Decision 5): GET /api/tapestry/graph/concept-integration?pov=everyone, with &tapestry={key}
 * inside a tapestry. The page hears of a graph that cannot be reached through onGraphFailure; a picture given none shows
 * graphFail itself.
 */
const INTEGRATION_API = '/api/tapestry/graph/concept-integration';

function pickIntegration(data) {
  if (!data || !Array.isArray(data.concepts) || !Array.isArray(data.lines)) return null;
  return data;
}

export default function useIntegrationRead({ graphKey, onReadStatus, onGraphFailure }) {
  const query = useMemo(() => (graphKey ? { pov: 'everyone', tapestry: graphKey } : { pov: 'everyone' }), [graphKey]);
  const read = useReadOne(INTEGRATION_API, query, pickIntegration, onReadStatus);
  const graphFail = read.state === FAILED && isGraphFailure(read.failure) ? read.failure : null;
  useEffect(() => {
    if (onGraphFailure) onGraphFailure(graphFail);
  }, [graphFail, onGraphFailure]);
  return { read, graphFail };
}
