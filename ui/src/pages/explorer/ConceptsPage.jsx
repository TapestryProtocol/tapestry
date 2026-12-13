import { useOutletContext } from 'react-router-dom';
import ConceptsTable from './ConceptsTable';
import { useGraph } from './GraphContext';
import GraphHead from './GraphHead';
import GraphTabs from './GraphTabs';
import NoNode from './NoNode';
import TapestryConceptsTable from './TapestryConceptsTable';

/**
 * /explorer/concepts (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph ConceptsTable or TapestryConceptsTable (P4; ADR tapestry-explorer-search-tapestries/0005).
 */
export default function ConceptsPage() {
  const { onReadStatus } = useOutletContext();
  const { graphKey, tapestryData } = useGraph();

  if (graphKey && tapestryData.status === 'not-found') {
    return <NoNode tapestryKey={graphKey} />;
  }

  return (
    <>
      <GraphHead />
      <GraphTabs />
      {graphKey ? <TapestryConceptsTable /> : <ConceptsTable onReadStatus={onReadStatus} />}
    </>
  );
}
