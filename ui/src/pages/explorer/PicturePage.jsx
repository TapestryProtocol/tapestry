import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { conceptsPath } from '@tapestry/explorerAddress';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { FILLS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import GraphFailurePanel from './GraphFailurePanel';
import GraphHead from './GraphHead';
import GraphPicture from './GraphPicture';
import GraphTabs from './GraphTabs';
import NoNode from './NoNode';

/**
 * /explorer/picture (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph picture or the tapestry's scoped picture (Call 50; ADR tapestry-explorer-search-tapestries/0005),
 * or P15 GraphFailurePanel on initial graph-unreachable or timeout failure.
 */
export default function PicturePage() {
  const { onReadStatus } = useOutletContext();
  const { graphKey, tapestryName, tapestryData, retryTapestry } = useGraph();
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

  if (graphKey) {
    const externalRead = {
      state: tapestryData.status === 'error' ? 'failed' : tapestryData.status === 'loaded' ? 'in' : 'reading',
      value: tapestryData.data && tapestryData.data.picture ? tapestryData.data.picture : null,
      failure: tapestryData.failure || null,
      retry: retryTapestry,
    };
    return (
      <>
        <GraphHead />
        <GraphTabs />
        <GraphPicture
          scope="tapestry"
          graphName={tapestryName || FILLS.thisTapestry}
          tablePath={conceptsPath(graphKey)}
          externalRead={externalRead}
          onReadStatus={onReadStatus}
        />
      </>
    );
  }

  return (
    <>
      <GraphHead />
      <GraphTabs />
      <GraphPicture scope="whole" onReadStatus={onReadStatus} onGraphFailure={setGraphFailure} />
    </>
  );
}
