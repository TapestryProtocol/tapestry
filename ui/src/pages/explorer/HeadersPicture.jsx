import { useCallback, useMemo, useState } from 'react';
import { FILLS, WORDS, fill } from '@tapestry/explorerWords';
import { DEFAULT_ZOOM_INDEX, ZOOM_STEPS, stepZoom } from '@tapestry/explorerPicture';
import {
  conceptPreview,
  countWords,
  foldHubs,
  layoutHeadersPicture,
  lightOf,
  linePreview,
  lineWords,
  ownPreview,
  ownWords,
  placeTargets,
} from '@tapestry/explorerHeadersPicture';
import { wayTo } from '@tapestry/threads';
import GraphFailurePanel from './GraphFailurePanel';
import HeadersCanvas from './HeadersCanvas';
import HeadersFitAll from './HeadersFitAll';
import PictureCard from './PictureCard';
import PictureFoot from './PictureFoot';
import { FAILED, IN, READING } from './readAll';
import { usePanels } from './PanelsContext';
import useIntegrationRead from './useIntegrationRead';
import useTellReady from './useTellReady';

/**
 * The picture "Concept headers only" (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 5). Reads GET /api/tapestry/graph/concept-integration?pov=everyone,
 * with &tapestry={key} inside a tapestry, and holds the selection, the kinds pressed, the mode and the zoom. The page
 * holds the filter's text.
 * The cards keep their places whatever those are; they change only looks.
 */
const KINDS = WORDS.X251;
const EMPTY = { concepts: [], lines: [] };
const NO_LINES = [];

const sameSelection = (a, b) => Boolean(a && b) && a.kind === b.kind && ['key', 'index', 'concept', 'type', 'dir'].every((k) => a[k] === b[k]);

export default function HeadersPicture({ scope, graphKey, graphName, tablePath, onReadStatus, onGraphFailure, onReady = null, filterText = '' }) {
  const { read, graphFail } = useIntegrationRead({ graphKey, onReadStatus, onGraphFailure });
  if (graphFail && !onGraphFailure) return <GraphFailurePanel failure={graphFail} onTryAgain={read.retry} />;
  return (
    <HeadersPictureInner
      scope={scope}
      graphName={graphName}
      tablePath={tablePath}
      read={read}
      onReady={onReady}
      filterText={filterText}
    />
  );
}

function HeadersPictureInner({ scope, graphName, tablePath, read, onReady, filterText }) {
  const { openPreview, closePreview } = usePanels();
  const [mode, setMode] = useState('reading');
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);
  const [pressed, setPressed] = useState(KINDS);
  const [selection, setSelection] = useState(null);

  const data = read.state === IN && read.value ? read.value : EMPTY;
  const zoom = ZOOM_STEPS[zoomIndex];

  const names = useMemo(() => new Map(data.concepts.map((c) => [c.tapestryKey, c.name || WORDS.X84])), [data]);
  const nameOf = useCallback((k) => names.get(k) || WORDS.X84, [names]);
  const folds = useMemo(() => foldHubs(data.concepts, data.lines), [data]);
  const layout = useMemo(() => layoutHeadersPicture({ concepts: data.concepts, lines: data.lines, folds }), [data, folds]);
  const targets = useMemo(() => placeTargets(layout.lines, layout), [layout]);
  const light = useMemo(() => lightOf({ selection, folds, layout }), [selection, folds, layout]);

  // The way to the chosen concept along the "subsumes" lines drawn, and the thread on it (ADR tapestry-explorer-finish/0018).
  const way = useMemo(() => {
    if (!selection || selection.kind !== 'concept' || !pressed.includes('SUBSUMES')) return NO_LINES;
    return wayTo(selection.key, data.lines.filter((l) => l.type === 'SUBSUMES'), (l) => folds.drawn.includes(l)).map((l) => folds.drawn.indexOf(l));
  }, [selection, pressed, data.lines, folds]);

  const close = useCallback(() => { setSelection(null); closePreview(); }, [closePreview]);

  const selectConcept = useCallback((key) => {
    const next = { kind: 'concept', key };
    if (sameSelection(selection, next)) { close(); return; }
    setSelection(next);
    openPreview(conceptPreview(key, data.concepts, folds, nameOf, WORDS, fill));
  }, [selection, close, data.concepts, folds, nameOf, openPreview]);

  const selectLine = useCallback((index) => {
    const next = { kind: 'line', index };
    if (sameSelection(selection, next)) { close(); return; }
    setSelection(next);
    openPreview(linePreview(folds.drawn[index], nameOf, WORDS, fill));
  }, [selection, close, folds, nameOf, openPreview]);

  const selectCount = useCallback((count) => {
    const next = { kind: 'count', concept: count.concept, type: count.type, dir: count.dir };
    if (sameSelection(selection, next)) { close(); return; }
    setSelection(next);
    const w = countWords(count, nameOf, WORDS, fill);
    const order = new Map(data.concepts.map((c, i) => [c.tapestryKey, i]));
    const concepts = [...count.stands].sort((a, b) => order.get(a) - order.get(b)).map((k) => ({ key: k, name: nameOf(k) }));
    openPreview({ kind: 'headers-count', name: w.label, names: w.names, concepts });
  }, [selection, close, data.concepts, nameOf, openPreview]);

  const selectOwn = useCallback((own) => {
    const next = { kind: 'own', concept: own.concept, type: own.type };
    if (sameSelection(selection, next)) { close(); return; }
    setSelection(next);
    openPreview(ownPreview(own, nameOf, WORDS, fill));
  }, [selection, close, nameOf, openPreview]);

  const toggleKind = useCallback((type) => {
    setPressed((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  }, []);

  const changeMode = useCallback((next) => { setMode(next); setZoomIndex(DEFAULT_ZOOM_INDEX); }, []);
  const stepTheZoom = useCallback((delta) => { setZoomIndex((i) => stepZoom(i, delta)); }, []);

  // What each card shows: its name, its counts with their lines of names, its own-line buttons; the looks a filter or a
  // selection gives it. The cards stand in the read's name order, so Tab meets them in that order.
  const view = useMemo(() => {
    const at = new Map(layout.cards.map((c) => [c.key, c]));
    const q = filterText.trim().toLowerCase();
    const unmuted = light ? new Set([...light.unmuted, ...way.flatMap((i) => [folds.drawn[i].from, folds.drawn[i].to])]) : null;
    const tinted = light ? new Set(light.tinted) : new Set();
    const cards = data.concepts.map((c) => {
      const box = at.get(c.tapestryKey);
      const name = nameOf(c.tapestryKey);
      const matched = q !== '' && name.toLowerCase().includes(q);
      return {
        key: c.tapestryKey,
        name,
        box,
        selected: Boolean(selection && selection.kind === 'concept' && selection.key === c.tapestryKey),
        matched,
        muted: (q !== '' && !matched) || Boolean(unmuted && !unmuted.has(c.tapestryKey)),
        tinted: tinted.has(c.tapestryKey),
        counts: folds.counts.filter((n) => n.concept === c.tapestryKey).map((n) => ({
          count: n,
          ...countWords(n, nameOf, WORDS, fill),
          shown: pressed.includes(n.type),
          pressed: sameSelection(selection, { kind: 'count', concept: n.concept, type: n.type, dir: n.dir }),
        })),
        own: folds.own.filter((o) => o.concept === c.tapestryKey).map((o) => ({
          own: o,
          ...ownWords(o, nameOf, WORDS, fill),
          shown: pressed.includes(o.type),
          pressed: sameSelection(selection, { kind: 'own', concept: o.concept, type: o.type }),
        })),
      };
    }).filter((c) => c.box);
    const lit = light ? new Set(light.lit) : null;
    const lines = layout.lines.map((l, index) => ({
      ...l,
      index,
      shown: pressed.includes(l.type),
      // Beside a thread the chosen concept's lines keep the ordinary colour: violet is the thread's.
      lit: Boolean(lit && lit.has(index) && (mode !== 'reading' || !way.length)),
      dim: Boolean(lit && !lit.has(index) && !way.includes(index)),
      label: lineWords(folds.drawn[index], nameOf, WORDS, fill).label,
      pressed: sameSelection(selection, { kind: 'line', index }),
      target: targets[index],
    }));
    return { cards, lines };
  }, [layout, filterText, light, data.concepts, nameOf, selection, folds, pressed, targets, way, mode]);

  let cardState = 'ready';
  if (read.state === READING) cardState = 'reading';
  else if (read.state === FAILED) cardState = 'failed';
  else if (data.concepts.length === 0) cardState = 'empty';
  useTellReady(cardState === 'ready', onReady);

  const tableName = WORDS.X172[0];
  const regionLabel = fill(WORDS.L8, { name: graphName });
  const plotLabel = fill(WORDS.L29, { n: data.concepts.length.toLocaleString('en-US'), name: graphName });
  const band = layout.band && {
    ...layout.band,
    heading: layout.band.noLines
      ? WORDS.X261
      : (() => {
        const n = layout.cards.filter((c) => c.band).length;
        return n === 1 ? WORDS.X259[1] : fill(WORDS.X259[0], { n: n.toLocaleString('en-US') });
      })(),
    captionText: layout.band.caption ? WORDS.X260 : null,
  };
  const legend = WORDS.X250.map((text, i) => ({ text, type: i < 3 ? KINDS[i] : null }));

  return (
    <PictureCard
      className="explorer-graph-picture"
      state={cardState}
      readingCaption={fill(WORDS.X189, { name: graphName })}
      failedText={WORDS.X262}
      openTableLabel={fill(WORDS.X45[1], { table: tableName })}
      tablePath={tablePath}
      onTryAgain={read.retry}
      emptyTitle={scope === 'tapestry' ? WORDS.X190 : WORDS.L16.title}
      emptyBody={scope === 'tapestry' ? null : fill(WORDS.L16.body, { graph: FILLS.graph })}
      foot={(
        <PictureFoot
          mode={mode}
          canZoomIn={mode === 'reading' && zoomIndex < ZOOM_STEPS.length - 1}
          canZoomOut={mode === 'reading' && zoomIndex > 0}
          onZoomIn={() => stepTheZoom(1)}
          onZoomOut={() => stepTheZoom(-1)}
          onModeChange={changeMode}
          showTypes
          pressedTypes={pressed}
          onToggleType={toggleKind}
          tableName={tableName}
          tablePath={tablePath}
          legend={legend}
          types={KINDS}
          tableWords={WORDS.X263}
          outlined
        />
      )}
    >
      {mode === 'reading' ? (
        <HeadersCanvas
          regionLabel={regionLabel}
          width={layout.width}
          height={layout.height}
          zoom={zoom}
          boundedHeight={scope === 'whole'}
          cards={view.cards}
          lines={view.lines}
          band={band}
          roleCaption={WORDS.X183[0]}
          onSelectConcept={selectConcept}
          onSelectLine={selectLine}
          onSelectCount={selectCount}
          onSelectOwn={selectOwn}
          onZoomStep={stepTheZoom}
          thread={way.map((i) => layout.lines[i])}
        />
      ) : (
        <HeadersFitAll
          regionLabel={regionLabel}
          plotLabel={plotLabel}
          width={layout.width}
          height={layout.height}
          cards={view.cards}
          lines={view.lines}
        />
      )}
    </PictureCard>
  );
}
