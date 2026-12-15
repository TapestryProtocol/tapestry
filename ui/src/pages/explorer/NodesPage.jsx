import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { useGraph } from './GraphContext';
import GraphFailurePanel from './GraphFailurePanel';
import GraphHead from './GraphHead';
import GraphTabs from './GraphTabs';
import NodesTable from './NodesTable';
import NoNode from './NoNode';
import TapestryNodesTable from './TapestryNodesTable';

/**
 * /explorer/nodes (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph NodesTable or TapestryNodesTable (B29; ADR tapestry-explorer-search-tapestries/0005), or
 * P15 GraphFailurePanel on initial graph-unreachable or timeout failure.
 */
export default function NodesPage() {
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
      {graphKey ? <TapestryNodesTable /> : <NodesTable onReadStatus={onReadStatus} onGraphFailure={setGraphFailure} />}
    </>
  );
}
