import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { isGraphFailure } from '@tapestry/explorerFailure';
import ConceptsTable from './ConceptsTable';
import GraphFailurePanel from './GraphFailurePanel';
import { useGraph } from './GraphContext';
import GraphHead from './GraphHead';
import GraphTabs from './GraphTabs';
import NoNode from './NoNode';
import TapestryConceptsTable from './TapestryConceptsTable';

/**
 * /explorer/concepts (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph ConceptsTable or TapestryConceptsTable (P4; ADR tapestry-explorer-search-tapestries/0005), or
 * P15 GraphFailurePanel on initial graph-unreachable or timeout failure.
 */
export default function ConceptsPage() {
  const { onReadStatus } = useOutletContext();
  const { graphKey, tapestryData, retryTapestry } = useGraph();
  const [graphFailure, setGraphFailure] = useState(null);

  useEffect(() => {
    setGraphFailure(null);
  }, [graphKey]);

  if (graphKey && tapestryData.status === 'not-found') {
    return <NoNode tapestryKey={graphKey} />;
  }
  if (graphKey && tapestryData.status === 'error' && isGraphFailure(tapestryData.failure)) {
    return <GraphFailurePanel failure={tapestryData.failure} onTryAgain={retryTapestry} />;
  }
  if (!graphKey && graphFailure) {
    return <GraphFailurePanel failure={graphFailure} onTryAgain={() => setGraphFailure(null)} />;
  }

  return (
    <>
      <GraphHead />
      <GraphTabs />
      {graphKey ? <TapestryConceptsTable /> : <ConceptsTable onReadStatus={onReadStatus} onGraphFailure={setGraphFailure} />}
    </>
  );
}
