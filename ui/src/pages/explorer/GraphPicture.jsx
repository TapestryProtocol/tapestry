import { useCallback, useEffect, useMemo, useState } from 'react';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { CONCEPTS_PATH } from '@tapestry/explorerAddress';
import {
  DEFAULT_ZOOM_INDEX,
  OPENING_TYPES,
  WHOLE_GRAPH_COLS,
  ZOOM_STEPS,
  layoutFitAll,
  layoutGraphPicture,
  stepZoom,
} from '@tapestry/explorerPicture';
import { wayTo } from '@tapestry/threads';
import FitAllPlot from './FitAllPlot';
import GraphFailurePanel from './GraphFailurePanel';
import PictureCanvas from './PictureCanvas';
import PictureCard from './PictureCard';
import PictureFoot from './PictureFoot';
import { FAILED, IN, READING, useReadOne } from './readAll';
import { usePanels } from './PanelsContext';
import TrustLensBar from './TrustLens';
import useTellReady from './useTellReady';
import useTrustLens from './useTrustLens';

/**
 * The picture of a graph (story tapestry-explorer-search-tapestries/3; ADR tapestry-explorer-search-tapestries/0001
 * Decision 4). Reads GET /api/tapestry/graph/picture?pov=everyone, manages concept/line/X184 selection, X186
 * relationship-type toggles, zoom steps, and Reading size vs Fit all mode. The page holds the filter's text, and hears
 * through `onReady` whether there is a picture to filter.
 */
const PICTURE_API = '/api/tapestry/graph/picture';
const EMPTY_DATA = { pairs: [], relationships: [], joins: [] };
const NO_LINES = [];

function pickPicture(data) {
  if (!data || !Array.isArray(data.pairs) || !Array.isArray(data.relationships) || !Array.isArray(data.joins)) {
    return null;
  }
  return data;
}

export default function GraphPicture({
  scope = 'whole',
  graphName = FILLS.theWholeGraph,
  cols = WHOLE_GRAPH_COLS,
  tablePath = CONCEPTS_PATH,
  externalRead = null,
  onReadStatus,
  onGraphFailure,
  onReady = null,
  filterText = '',
}) {
  if (externalRead) {
    return (
      <GraphPictureInner
        scope={scope}
        graphName={graphName}
        cols={cols}
        tablePath={tablePath}
        read={externalRead}
        onReady={onReady}
        filterText={filterText}
      />
    );
  }
  return (
    <WholeGraphPictureReader
      scope={scope}
      graphName={graphName}
      cols={cols}
      tablePath={tablePath}
      onReadStatus={onReadStatus}
      onGraphFailure={onGraphFailure}
      onReady={onReady}
      filterText={filterText}
    />
  );
}

function WholeGraphPictureReader({ scope, graphName, cols, tablePath, onReadStatus, onGraphFailure, onReady, filterText }) {
  const read = useReadOne(PICTURE_API, { pov: 'everyone' }, pickPicture, onReadStatus);
  const wholeFail = read.state === FAILED && isGraphFailure(read.failure) ? read.failure : null;
  useEffect(() => {
    if (onGraphFailure) onGraphFailure(wholeFail);
  }, [wholeFail, onGraphFailure]);
  if (!onGraphFailure && wholeFail) {
    return <GraphFailurePanel failure={wholeFail} onTryAgain={read.retry} />;
  }
  return <GraphPictureInner scope={scope} graphName={graphName} cols={cols} tablePath={tablePath} read={read} onReady={onReady} filterText={filterText} />;
}

function GraphPictureInner({ scope, graphName, cols, tablePath, read, onReady, filterText }) {
  const { openPreview, closePreview } = usePanels();
  const [mode, setMode] = useState('reading');
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);
  const [pressedTypes, setPressedTypes] = useState(OPENING_TYPES);
  const [selectedConcept, setSelectedConcept] = useState(null);
  const [selectedOwnConcept, setSelectedOwnConcept] = useState(null);
  const [selectedLineId, setSelectedLineId] = useState(null);

  const picture = read.state === IN && read.value ? read.value : EMPTY_DATA;
  // The trust lens (ADR explorer-trust-lens/0001): `shown` is the answer, or the answer without the concepts the
  // owner's web of trust doesn't trust when the reader asks for that. Off, it is the answer itself.
  const lens = useTrustLens(picture);
  const shown = lens.shown;
  const zoom = ZOOM_STEPS[zoomIndex];

  // The way to the chosen concept down the supersets, and the thread along its lines (ADR tapestry-explorer-finish/0018).
  // The whole graph draws the lines of the chosen concept alone, so there the way's own are drawn with them.
  const way = useMemo(() => {
    if (!selectedConcept || !pressedTypes.includes('IS_A_SUPERSET_OF')) return NO_LINES;
    const there = new Set(shown.pairs.map((p) => p.concept.tapestryKey));
    const lines = shown.relationships.filter((r) => r.type === 'IS_A_SUPERSET_OF' && there.has(r.fromConcept) && there.has(r.toConcept));
    return wayTo(selectedConcept, lines.map((rel) => ({ from: rel.fromConcept, to: rel.toConcept, rel }))).map((l) => l.rel);
  }, [shown, pressedTypes, selectedConcept]);

  const layout = useMemo(() => layoutGraphPicture({
    pairs: shown.pairs,
    relationships: shown.relationships,
    joins: shown.joins,
    pressedTypes,
    selectedConcept,
    way,
    filterText,
    cols,
    scope,
    WORDS,
    fill,
  }), [shown, pressedTypes, selectedConcept, way, filterText, cols, scope]);
  const thread = selectedLineId ? NO_LINES : way.map((rel) => layout.lines.find((l) => l.type === rel.type && l.from === rel.from && l.to === rel.to)).filter(Boolean);

  const handleSelectConcept = useCallback((conceptKey) => {
    setSelectedConcept((prev) => {
      const next = prev === conceptKey ? null : conceptKey;
      if (next) {
        const pair = picture.pairs.find((p) => p.concept && p.concept.tapestryKey === conceptKey);
        openPreview({ kind: 'concept', key: conceptKey, name: (pair && pair.concept && pair.concept.name) || WORDS.X84 });
      } else {
        closePreview();
      }
      return next;
    });
    setSelectedOwnConcept(null);
    setSelectedLineId(null);
  }, [picture.pairs, openPreview, closePreview]);

  const handleSelectOwnConcept = useCallback((conceptKey) => {
    setSelectedConcept(conceptKey);
    setSelectedOwnConcept((prev) => {
      const next = prev === conceptKey ? null : conceptKey;
      if (next) {
        const pair = picture.pairs.find((p) => p.concept && p.concept.tapestryKey === conceptKey);
        const cName = (pair && pair.concept && pair.concept.name) || WORDS.X84;
        const items = ((pair && pair.ownProperties) || []).map((p) => ({
          key: p.tapestryKey,
          name: p.name || WORDS.X84,
          sentence: fill(WORDS.RT1, { property: p.name || WORDS.X84, concept: cName }),
        }));
        openPreview({ kind: 'own-properties', conceptKey, name: cName, items });
      } else {
        closePreview();
      }
      return next;
    });
    setSelectedLineId(null);
  }, [picture.pairs, openPreview, closePreview]);

  const handleSelectLine = useCallback((lineId) => {
    setSelectedLineId((prev) => {
      const next = prev === lineId ? null : lineId;
      if (next) {
        const line = layout.lines.find((l) => l.id === lineId);
        if (line && line.kind === 'dashed') {
          const items = (line.items || []).map((it) => ({
            type: it.type,
            fromKey: it.from && it.from.tapestryKey,
            toKey: it.to && it.to.tapestryKey,
            linkLabel: (it.to && it.to.name) || it.type,
            sentence: line.accessibleName,
            inTapestry: Boolean(it.inTapestry),
          }));
          openPreview({ kind: 'dashed-join', id: line.id, name: WORDS.L9, items, inTapestry: scope === 'tapestry' });
        } else if (line) {
          openPreview({
            kind: 'relationship',
            relationship: { type: line.type, from: line.from, to: line.to },
            name: line.type,
            sentence: line.accessibleName,
          });
        }
      } else {
        closePreview();
      }
      return next;
    });
    setSelectedOwnConcept(null);
  }, [layout.lines, scope, openPreview, closePreview]);

  // "Only trusted" can hide what is selected: turning it on drops a selection it would hide, and its preview, and any
  // selected line, since the lines change with it (review of explorer-trust-lens/1).
  const lensToggleOnly = lens.toggleOnly;
  const handleToggleOnly = useCallback(() => {
    if (!lens.only) {
      const goes = (k) => Boolean(k) && lens.verdicts.byKey[k] === 'untrusted';
      if (goes(selectedConcept) || goes(selectedOwnConcept) || selectedLineId) {
        setSelectedConcept(null);
        setSelectedOwnConcept(null);
        setSelectedLineId(null);
        closePreview();
      }
    }
    lensToggleOnly();
  }, [lens.only, lens.verdicts, lensToggleOnly, selectedConcept, selectedOwnConcept, selectedLineId, closePreview]);

  const handleToggleType = useCallback((type) => {
    setPressedTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  }, []);

  const handleModeChange = useCallback((nextMode) => {
    setMode(nextMode);
    setZoomIndex(DEFAULT_ZOOM_INDEX);
  }, []);

  const handleZoomStep = useCallback((delta) => {
    setZoomIndex((idx) => stepZoom(idx, delta));
  }, []);

  const fit = useMemo(() => layoutFitAll({
    pairs: shown.pairs,
    selectedConcept,
    filterText,
  }), [shown.pairs, selectedConcept, filterText]);

  let cardState = 'ready';
  if (read.state === READING) cardState = 'reading';
  else if (read.state === FAILED) cardState = 'failed';
  else if (picture.pairs.length === 0) cardState = 'empty';
  useTellReady(cardState === 'ready', onReady);

  const tableName = WORDS.X172[0];
  const regionLabel = fill(WORDS.L8, { name: graphName });
  const plotLabel = fill(WORDS.L11, { n: shown.pairs.length.toLocaleString('en-US'), name: graphName });

  return (
    <PictureCard
      className="explorer-graph-picture"
      state={cardState}
      readingCaption={fill(WORDS.X189, { name: graphName })}
      failedText={fill(WORDS.X45[0], { table: tableName })}
      openTableLabel={fill(WORDS.X45[1], { table: tableName })}
      tablePath={tablePath}
      onTryAgain={read.retry}
      emptyTitle={scope === 'tapestry' ? WORDS.X190 : WORDS.L16.title}
      emptyBody={scope === 'tapestry' ? null : fill(WORDS.L16.body, { graph: FILLS.graph })}
      foot={(
        <PictureFoot
          mode={mode}
          canZoomIn={zoomIndex < ZOOM_STEPS.length - 1}
          canZoomOut={zoomIndex > 0}
          onZoomIn={() => handleZoomStep(1)}
          onZoomOut={() => handleZoomStep(-1)}
          onModeChange={handleModeChange}
          showTypes
          pressedTypes={pressedTypes}
          onToggleType={handleToggleType}
          tableName={tableName}
          tablePath={tablePath}
          outlined
        >
          <TrustLensBar lens={{ ...lens, toggleOnly: handleToggleOnly }} />
        </PictureFoot>
      )}
    >
      {mode === 'reading' ? (
        <PictureCanvas
          regionLabel={regionLabel}
          layout={layout}
          zoom={zoom}
          boundedHeight={scope === 'whole'}
          selectedLineId={selectedLineId}
          selectedOwnConcept={selectedOwnConcept}
          onSelectConcept={handleSelectConcept}
          onSelectOwnConcept={handleSelectOwnConcept}
          onSelectLine={handleSelectLine}
          onZoomStep={handleZoomStep}
          trust={lens.ready ? lens.verdicts.byKey : null}
          thread={thread}
        />
      ) : (
        <FitAllPlot
          regionLabel={regionLabel}
          plotLabel={plotLabel}
          fit={fit}
          zoom={zoom}
          onZoomStep={handleZoomStep}
          trust={lens.ready ? lens.verdicts.byKey : null}
        />
      )}
    </PictureCard>
  );
}
