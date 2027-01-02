import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { WORDS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import GraphFailurePanel from './GraphFailurePanel';
import GraphHead from './GraphHead';
import PageColumns from './PageColumns';
import PageLine from './PageLine';
import NodesTable from './NodesTable';
import NoNode from './NoNode';
import TapestryNodesTable from './TapestryNodesTable';

/**
 * /explorer/nodes (with optional `?graph={tapestryKey}`): renders GraphHead in the left column and either the
 * whole-graph NodesTable or TapestryNodesTable (B29; ADR tapestry-explorer-search-tapestries/0005), or
 * P15 GraphFailurePanel on initial graph-unreachable or timeout failure.
 */
export default function NodesPage() {
  return <div className="explorer-phone-page" data-explorer-phone=""><Nodes /></div>;
}

function Nodes() {
  const { onReadStatus } = useOutletContext();
  const { graphKey, tapestryData, retryTapestry } = useGraph();
  const [graphFailure, setGraphFailure] = useState(null);

  useEffect(() => {
    setGraphFailure(null);
  }, [graphKey]);

  if (graphKey && tapestryData.status === 'not-found') {
    return <><PageLine /><NoNode tapestryKey={graphKey} /></>;
  }
  if (graphKey && tapestryData.status === 'error' && isGraphFailure(tapestryData.failure)) {
    return <><PageLine /><GraphFailurePanel failure={tapestryData.failure} onTryAgain={retryTapestry} /></>;
  }
  if (!graphKey && graphFailure) {
    return <><PageLine /><GraphFailurePanel failure={graphFailure} onTryAgain={() => setGraphFailure(null)} /></>;
  }

  return (
    <PageColumns head={<GraphHead title={WORDS.X172[1]} lead={graphKey ? WORDS.CP9 : WORDS.CP2} />}>
      {graphKey ? <TapestryNodesTable /> : <NodesTable onReadStatus={onReadStatus} onGraphFailure={setGraphFailure} />}
    </PageColumns>
  );
}
