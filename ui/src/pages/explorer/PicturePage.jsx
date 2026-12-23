import { useEffect, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import { conceptsPath, pictureChoiceOf, picturePath } from '@tapestry/explorerAddress';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { FILLS, WORDS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import GraphFailurePanel from './GraphFailurePanel';
import GraphHead from './GraphHead';
import GraphPicture from './GraphPicture';
import GraphTabs from './GraphTabs';
import HeadersPicture from './HeadersPicture';
import NoNode from './NoNode';

/**
 * /explorer/picture (with optional `?graph={tapestryKey}`): renders GraphHead + GraphTabs and either the
 * whole-graph picture or the tapestry's scoped picture (Call 50; ADR tapestry-explorer-search-tapestries/0005),
 * or P15 GraphFailurePanel on initial graph-unreachable or timeout failure.
 *
 * Two pictures share the tab (ADR tapestry-explorer-concept-headers-only/0001 Decision 5): "Concepts with their
 * supersets", as before, and with `picture=headers` "Concept headers only". The choice links (X248) stand under the
 * card's title, and choosing one pushes its address.
 */
export default function PicturePage() {
  const { onReadStatus } = useOutletContext();
  const { search } = useLocation();
  const { graphKey, tapestryName, tapestryData, retryTapestry } = useGraph();
  const [graphFailure, setGraphFailure] = useState(null);
  const choice = pictureChoiceOf(search);

  useEffect(() => {
    setGraphFailure(null);
  }, [graphKey, choice]);

  if (graphKey && tapestryData.status === 'not-found') {
    return <NoNode tapestryKey={graphKey} />;
  }
  if (graphKey && tapestryData.status === 'error' && isGraphFailure(tapestryData.failure)) {
    return <GraphFailurePanel failure={tapestryData.failure} onTryAgain={retryTapestry} />;
  }
  if (!graphKey && graphFailure) {
    return <GraphFailurePanel failure={graphFailure} onTryAgain={() => setGraphFailure(null)} />;
  }

  const choices = [
    { label: WORDS.X248[0], to: picturePath(graphKey, 'supersets'), current: choice === 'supersets' },
    { label: WORDS.X248[1], to: picturePath(graphKey, 'headers'), current: choice === 'headers' },
  ];

  if (choice === 'headers') {
    return (
      <>
        <GraphHead />
        <GraphTabs />
        <HeadersPicture
          key={graphKey || 'whole'}
          scope={graphKey ? 'tapestry' : 'whole'}
          graphKey={graphKey}
          graphName={graphKey ? (tapestryName || FILLS.thisTapestry) : FILLS.theWholeGraph}
          tablePath={conceptsPath(graphKey)}
          choices={choices}
          onReadStatus={onReadStatus}
          onGraphFailure={graphKey ? null : setGraphFailure}
        />
      </>
    );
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
          key={graphKey}
          scope="tapestry"
          graphName={tapestryName || FILLS.thisTapestry}
          tablePath={conceptsPath(graphKey)}
          externalRead={externalRead}
          onReadStatus={onReadStatus}
          choices={choices}
        />
      </>
    );
  }

  return (
    <>
      <GraphHead />
      <GraphTabs />
      <GraphPicture scope="whole" onReadStatus={onReadStatus} onGraphFailure={setGraphFailure} choices={choices} />
    </>
  );
}
