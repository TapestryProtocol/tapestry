import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { isGraphFailure } from '@tapestry/explorerFailure';
import ConceptsTable from './ConceptsTable';
import GraphFailurePanel from './GraphFailurePanel';
import { useGraph } from './GraphContext';
import PageLine from './PageLine';
import NoNode from './NoNode';
import TapestryConceptsTable from './TapestryConceptsTable';

/**
 * /explorer/concepts (with optional `?graph={tapestryKey}`): renders either the
 * whole-graph ConceptsTable or TapestryConceptsTable, each with its left column, (P4; ADR tapestry-explorer-search-tapestries/0005), or
 * P15 GraphFailurePanel on initial graph-unreachable or timeout failure. The whole graph's table takes the reader's
 * role, for "New concept" (story tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decision 5); a
 * tapestry's takes none.
 *
 * The page is drawn at any width down to 320 px. The mark that lets it go below the Explorer's least width stands around
 * each of its states, on an element that takes no part in the page's arrangement (ADR tapestry-explorer-finish/0009
 * Decision 1).
 */
export default function ConceptsPage() {
  return <div className="explorer-phone-page" data-explorer-phone=""><Concepts /></div>;
}

function Concepts() {
  const { onReadStatus, role } = useOutletContext();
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

  return graphKey ? <TapestryConceptsTable /> : <ConceptsTable onReadStatus={onReadStatus} onGraphFailure={setGraphFailure} role={role} />;
}
