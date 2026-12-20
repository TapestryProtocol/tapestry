import { useCallback, useEffect, useMemo, useState } from 'react';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { FILLS, WORDS, fill } from '@tapestry/explorerWords';
import { DEFAULT_ZOOM_INDEX, ZOOM_STEPS, stepZoom } from '@tapestry/explorerPicture';
import {
  conceptLines,
  countWords,
  foldHubs,
  layoutHeadersPicture,
  lightOf,
  lineWords,
  ownWords,
  placeTargets,
  routeRows,
} from '@tapestry/explorerHeadersPicture';
import GraphFailurePanel from './GraphFailurePanel';
import HeadersCanvas from './HeadersCanvas';
import HeadersFitAll from './HeadersFitAll';
import PictureCard from './PictureCard';
import PictureFoot from './PictureFoot';
import { FAILED, IN, READING, useReadOne } from './readAll';
import { usePanels } from './PanelsContext';

/**
 * The picture "Concept headers only" (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 5). Reads GET /api/tapestry/graph/concept-integration?pov=everyone,
 * with &tapestry={key} inside a tapestry, and holds the filter, the selection, the kinds pressed, the mode and the zoom.
 * The cards keep their places whatever those are; they change only looks.
 */
const INTEGRATION_API = '/api/tapestry/graph/concept-integration';
const KINDS = WORDS.X251;
const EMPTY = { concepts: [], lines: [] };

function pickIntegration(data) {
  if (!data || !Array.isArray(data.concepts) || !Array.isArray(data.lines)) return null;
  return data;
}

const sameSelection = (a, b) => Boolean(a && b) && a.kind === b.kind && ['key', 'index', 'concept', 'type', 'dir'].every((k) => a[k] === b[k]);

export default function HeadersPicture({ scope, graphKey, graphName, tablePath, choices, onReadStatus, onGraphFailure }) {
  const query = useMemo(() => (graphKey ? { pov: 'everyone', tapestry: graphKey } : { pov: 'everyone' }), [graphKey]);
  const read = useReadOne(INTEGRATION_API, query, pickIntegration, onReadStatus);
  const graphFail = read.state === FAILED && isGraphFailure(read.failure) ? read.failure : null;
  useEffect(() => {
    if (onGraphFailure) onGraphFailure(graphFail);
  }, [graphFail, onGraphFailure]);
  if (graphFail && !onGraphFailure) return <GraphFailurePanel failure={graphFail} onTryAgain={read.retry} />;
  return (
    <HeadersPictureInner
      scope={scope}
      graphName={graphName}
      tablePath={tablePath}
      choices={choices}
      read={read}
    />
  );
}

function HeadersPictureInner({ scope, graphName, tablePath, choices, read }) {
  const { openPreview, closePreview } = usePanels();
  const [filterText, setFilterText] = useState('');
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

  const close = useCallback(() => { setSelection(null); closePreview(); }, [closePreview]);

  const selectConcept = useCallback((key) => {
    const next = { kind: 'concept', key };
    if (sameSelection(selection, next)) { close(); return; }
    setSelection(next);
    const rows = conceptLines(key, data.concepts, folds).map((r) => ({
      label: WORDS.X265[r.label],
      count: r.n === undefined ? null : fill(WORDS.X267, { n: Number(r.n).toLocaleString('en-US') }),
      concepts: (r.keys || []).map((k) => ({ key: k, name: nameOf(k) })),
    }));
    openPreview({ kind: 'headers-concept', key, name: nameOf(key), lines: rows });
  }, [selection, close, data.concepts, folds, nameOf, openPreview]);

  const selectLine = useCallback((index) => {
    const next = { kind: 'line', index };
    if (sameSelection(selection, next)) { close(); return; }
    setSelection(next);
    const line = folds.drawn[index];
    const w = lineWords(line, nameOf, WORDS, fill);
    openPreview({ kind: 'headers-line', name: w.head, sentence: w.sentence, rows: routeRows(line, nameOf, WORDS, fill) });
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
    const w = ownWords(own, nameOf, WORDS, fill);
    const rows = routeRows(own.line, nameOf, WORDS, fill);
    if (own.type === 'HAS_INSTANCE') {
      openPreview({ kind: 'headers-self-instance', conceptKey: own.concept, name: w.label, rows });
    } else {
      const items = rows.map((r) => ({ key: r.to.tapestryKey, name: r.to.name || WORDS.X84, template: r.template, values: r.values, link: r.toKind !== 'schema' }));
      openPreview({ kind: 'own-properties', conceptKey: own.concept, name: w.label, items, links: true });
    }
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
    const unmuted = light ? new Set(light.unmuted) : null;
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
      lit: Boolean(lit && lit.has(index)),
      dim: Boolean(lit && !lit.has(index)),
      label: lineWords(folds.drawn[index], nameOf, WORDS, fill).label,
      pressed: sameSelection(selection, { kind: 'line', index }),
      target: targets[index],
    }));
    return { cards, lines };
  }, [layout, filterText, light, data.concepts, nameOf, selection, folds, pressed, targets]);

  let cardState = 'ready';
  if (read.state === READING) cardState = 'reading';
  else if (read.state === FAILED) cardState = 'failed';
  else if (data.concepts.length === 0) cardState = 'empty';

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
      title={WORDS.X172[2]}
      choices={choices}
      subtitle={WORDS.X249}
      state={cardState}
      readingCaption={fill(WORDS.X189, { name: graphName })}
      failedText={WORDS.X262}
      openTableLabel={fill(WORDS.X45[1], { table: tableName })}
      tablePath={tablePath}
      onTryAgain={read.retry}
      emptyTitle={scope === 'tapestry' ? WORDS.X190 : WORDS.L16.title}
      emptyBody={scope === 'tapestry' ? null : fill(WORDS.L16.body, { graph: FILLS.graph })}
      filterLabel={WORDS.X79[0]}
      filterValue={filterText}
      onFilterChange={setFilterText}
      filterId="explorer-headers-filter"
      foot={(
        <PictureFoot
          mode={mode}
          canZoomIn={mode === 'reading' && zoomIndex < ZOOM_STEPS.length - 1}
          canZoomOut={mode === 'reading' && zoomIndex > 0}
          onZoomIn={() => stepTheZoom(1)}
          onZoomOut={() => stepTheZoom(-1)}
          onModeChange={changeMode}
          showModeControls
          showTypes
          pressedTypes={pressed}
          onToggleType={toggleKind}
          tableName={tableName}
          tablePath={tablePath}
          legend={legend}
          types={KINDS}
          tableWords={WORDS.X263}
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
