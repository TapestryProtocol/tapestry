import { useOutletContext } from 'react-router-dom';
import { conceptsPath } from '@tapestry/explorerAddress';
import { FILLS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import GraphHead from './GraphHead';
import GraphPicture from './GraphPicture';
import GraphTabs from './GraphTabs';
import NoNode from './NoNode';

/**
 * /explorer/picture (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph picture or the tapestry's scoped picture (Call 50; ADR tapestry-explorer-search-tapestries/0005).
 */
export default function PicturePage() {
  const { onReadStatus } = useOutletContext();
  const { graphKey, tapestryName, tapestryData, retryTapestry } = useGraph();

  if (graphKey && tapestryData.status === 'not-found') {
    return <NoNode tapestryKey={graphKey} />;
  }

  if (graphKey) {
    const externalRead = {
      state: tapestryData.status === 'error' ? 'failed' : tapestryData.status === 'loaded' ? 'in' : 'reading',
      value: tapestryData.data && tapestryData.data.picture ? tapestryData.data.picture : null,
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
      <GraphPicture scope="whole" onReadStatus={onReadStatus} />
    </>
  );
}
