import { useOutletContext } from 'react-router-dom';
import { useGraph } from './GraphContext';
import GraphHead from './GraphHead';
import GraphTabs from './GraphTabs';
import NodesTable from './NodesTable';
import NoNode from './NoNode';
import TapestryNodesTable from './TapestryNodesTable';

/**
 * /explorer/nodes (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph NodesTable or TapestryNodesTable (B29; ADR tapestry-explorer-search-tapestries/0005).
 */
export default function NodesPage() {
  const { onReadStatus } = useOutletContext();
  const { graphKey, tapestryData } = useGraph();

  if (graphKey && tapestryData.status === 'not-found') {
    return <NoNode tapestryKey={graphKey} />;
  }

  return (
    <>
      <GraphHead />
      <GraphTabs />
      {graphKey ? <TapestryNodesTable /> : <NodesTable onReadStatus={onReadStatus} />}
    </>
  );
}
