import { useCallback, useEffect, useId, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { conceptsPath, pictureChoiceOf, picturePath } from '@tapestry/explorerAddress';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { GRAPHICAL_WORDS } from '@tapestry/explorerConceptGraph';
import { FILLS, WORDS } from '@tapestry/explorerWords';
import { FilterBox } from './ExplorerTable';
import { useGraph } from './GraphContext';
import GraphFailurePanel from './GraphFailurePanel';
import GraphGraphical from './GraphGraphical';
import GraphHead from './GraphHead';
import GraphPicture from './GraphPicture';
import PageColumns from './PageColumns';
import PageLine from './PageLine';
import { usePanels } from './PanelsContext';
import HeadersPicture from './HeadersPicture';
import NoNode from './NoNode';

/**
 * /explorer/picture (with optional `?graph={tapestryKey}`): renders GraphHead in the left column and either the
 * whole-graph picture or the tapestry's scoped picture (Call 50; ADR tapestry-explorer-search-tapestries/0005),
 * or P15 GraphFailurePanel on initial graph-unreachable or timeout failure.
 *
 * Three pictures share the tab: "Concepts with their supersets", as before, with `picture=headers` "Concept headers only"
 * (ADR tapestry-explorer-concept-headers-only/0001 Decision 5), and with `picture=graphical` "Graphical View" (ADR
 * graph-graphical-view/0001 Decision 1).
 *
 * The page holds what the three share: the title and the picture's line with the choice of picture at their right, over
 * the picture, and the filter in the left column while a picture that takes one is drawn. Choosing a picture pushes its
 * address. The row of the title is the page's own, so it stays, and keeps focus, when another picture opens (ADR
 * tapestry-explorer-finish/0017 Decision 1).
 *
 * In one column the filter stands between that row and the picture, and the page goes below 760 px in every state it has,
 * which the mark around it says (Decision 4).
 */
const CHOICES = [
  { key: 'supersets', label: WORDS.X248[0] },
  { key: 'headers', label: WORDS.X248[1] },
  { key: 'graphical', label: GRAPHICAL_WORDS.tab },
];

function PictureTop({ line, choice, onChoose }) {
  const id = useId();
  return (
    <div className="explorer-graph-picture-top">
      <div>
        <h2 id={id} className="h4">{WORDS.X172[2]}</h2>
        {line && <p className="body-small">{line}</p>}
      </div>
      <div role="group" aria-labelledby={id} className="explorer-choices explorer-several">
        {CHOICES.map(({ key, label }) => (
          <button key={key} type="button" className="explorer-choice body-small" aria-pressed={key === choice} onClick={() => onChoose(key)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

export default function PicturePage() {
  return <div className="explorer-phone-page" data-explorer-phone=""><Picture /></div>;
}

function Picture() {
  const { onReadStatus } = useOutletContext();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { graphKey, tapestryName, tapestryData, retryTapestry } = useGraph();
  const { arrangement } = usePanels();
  const [graphFailure, setGraphFailure] = useState(null);
  const choice = pictureChoiceOf(search);

  // The filter's text belongs to the picture it was typed for.
  const at = `${graphKey || ''} ${choice}`;
  const [filter, setFilter] = useState({ at, text: '' });
  const filterText = filter.at === at ? filter.text : '';
  const [ready, setReady] = useState(false);
  const filterId = useId();

  useEffect(() => {
    setGraphFailure(null);
  }, [graphKey, choice]);

  const choose = useCallback((key) => {
    if (key !== choice) navigate(picturePath(graphKey, key));
  }, [navigate, graphKey, choice]);

  if (graphKey && tapestryData.status === 'not-found') {
    return <><PageLine /><NoNode tapestryKey={graphKey} /></>;
  }
  if (graphKey && tapestryData.status === 'error' && isGraphFailure(tapestryData.failure)) {
    return <><PageLine /><GraphFailurePanel failure={tapestryData.failure} onTryAgain={retryTapestry} /></>;
  }
  if (!graphKey && graphFailure) {
    return <><PageLine /><GraphFailurePanel failure={graphFailure} onTryAgain={() => setGraphFailure(null)} /></>;
  }

  const shared = {
    scope: graphKey ? 'tapestry' : 'whole',
    graphName: graphKey ? (tapestryName || FILLS.thisTapestry) : FILLS.theWholeGraph,
    tablePath: conceptsPath(graphKey),
    onReadStatus,
    onGraphFailure: graphKey ? null : setGraphFailure,
  };
  const filtered = { ...shared, filterText, onReady: setReady };
  const inOne = arrangement === 'one';
  const field = ready ? <FilterBox label={WORDS.X79[0]} box={{ id: filterId, text: filterText, type: (text) => setFilter({ at, text }) }} /> : null;

  let line = null;
  let picture;
  if (choice === 'graphical') {
    picture = <GraphGraphical key={at} {...shared} graphKey={graphKey} />;
  } else if (choice === 'headers') {
    line = WORDS.X249;
    picture = <HeadersPicture key={at} {...filtered} graphKey={graphKey} />;
  } else if (graphKey) {
    const externalRead = {
      state: tapestryData.status === 'error' ? 'failed' : tapestryData.status === 'loaded' ? 'in' : 'reading',
      value: tapestryData.data && tapestryData.data.picture ? tapestryData.data.picture : null,
      failure: tapestryData.failure || null,
      retry: retryTapestry,
    };
    picture = <GraphPicture key={at} {...filtered} externalRead={externalRead} />;
  } else {
    line = WORDS.X185;
    picture = <GraphPicture key={at} {...filtered} />;
  }

  return (
    <PageColumns head={<GraphHead title={WORDS.X172[2]} />} field={inOne ? null : field}>
      <PictureTop line={line} choice={choice} onChoose={choose} />
      {inOne && field && <div className="explorer-graph-picture-filter">{field}</div>}
      {picture}
    </PageColumns>
  );
}
