import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GRAPHICAL_WORDS as OWN, kindsDrawn } from '@tapestry/explorerConceptGraph';
import { WORDS } from '@tapestry/explorerWords';
import { wayTo } from '@tapestry/threads';
import ConceptGraphCanvas from './ConceptGraphCanvas';
import { usePanels } from './PanelsContext';
import PictureZoom from './PictureZoom';

/**
 * What the three views "Graphical View" share, a concept's (ADR concept-graphical-view/0001), a word's (ADR
 * node-reduction-verdict/0003) and a graph's (ADR graph-graphical-view/0001): the zoom and "Put back" controls, the
 * drawing, and what a press selects. A reader's drags live here, by tapestryKey, until "Put back" or the next visit. The
 * drawing writes nothing.
 *
 *   previewOf(node), previewOfLine(edge)   what the preview panel opens for each
 *   note                                   what stands over the drawing
 *   legend, status, children               what stands under it: the legend, then the zoom with `status` beside it, then
 *                                          the rest (ADR tapestry-explorer-finish/0017 Decision 2)
 *   threadType                             the kind of line a thread runs along, in a graph's picture (ADR 0018)
 *   outlined                               the zoom's look on the Picture tab, where it has "Reading size" too
 *   linePoints                             how a line runs, where the layout is not a concept's
 *   reveal                                 { key, rects } while something more is shown for `key`. Once `rects` holds the
 *                                          rectangles that are drawn, the view goes to them, and back when `reveal` ends
 *
 * An edge may have `folded`, the keys of the nodes whose count stands for it. It is drawn only while one of them, or the
 * line itself, is selected.
 *
 * WholeKey is the key under the drawing: a sample of each shape and each relationship drawn, `roleOf(kind)` its name.
 */

const ZOOM_STEP = 1.25;
const NONE = new Set();
const NO_LINES = [];
const HOME = new Map();
const isFolded = (e) => Boolean(e.folded && e.folded.length);

export function WholeKey({ graph, roleOf }) {
  const types = [...new Set(graph.edges.map((e) => e.type))];
  const proposed = new Set([...graph.nodes, ...graph.edges].filter((x) => x.proposed).map((x) => x.kind || x.type));
  return (
    <div className="explorer-whole-key">
      <h3 className="body-small">{OWN.key}</h3>
      <ul>
        {kindsDrawn(graph).map((k) => (
          <li key={k} className="body-small">
            <span aria-hidden="true" className="explorer-whole-sample" data-proposed={proposed.has(k) ? 'true' : undefined}><span className="explorer-whole-shape" data-shape-of={k} /></span>
            {roleOf(k)}
          </li>
        ))}
      </ul>
      <h3 className="body-small">{WORDS.L9}</h3>
      <ul>
        {types.map((t) => (
          <li key={t} className={proposed.has(t) ? 'mono is-proposed' : 'mono'} data-type={t}>
            <svg aria-hidden="true" width="28" height="8" viewBox="0 0 28 8"><path className="explorer-whole-stroke" d="M 1 4 L 20 4" /><path className="explorer-whole-head" d="M 27 4 L 20 0.5 L 20 7.5 Z" /></svg>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function WholePicture({ title, graph, layout, words, previewOf, previewOfLine, linePoints = undefined, threadType = null, legend = null, status = null, note = null, outlined = false, reveal = null, children = null }) {
  const { preview, openPreview, closePreview } = usePanels();

  const [moved, setMoved] = useState(HOME);
  const places = useMemo(() => {
    if (!moved.size) return layout.places;
    const out = new Map(layout.places);
    for (const [k, p] of moved) if (out.has(k)) out.set(k, p);
    return out;
  }, [layout, moved]);
  const onMove = useCallback((key, p) => setMoved((m) => new Map(m).set(key, p)), []);

  // What is selected: a node's key or a line's id. Closing the preview panel ends it.
  const [picked, setPicked] = useState(null);
  const selected = preview ? picked : null;
  const select = useCallback((next, target) => {
    if (selected && next.id === selected.id) { setPicked(null); closePreview(); return; }
    setPicked(next);
    openPreview(target);
  }, [selected, openPreview, closePreview]);
  const onSelectNode = useCallback((key) => {
    select({ id: key, node: key }, previewOf(graph.nodes.find((x) => x.key === key)));
  }, [graph, previewOf, select]);
  const onSelectLine = useCallback((id) => {
    select({ id, line: id }, previewOfLine(graph.edges.find((x) => x.id === id)));
  }, [graph, previewOfLine, select]);
  const drawn = useMemo(() => {
    if (!graph.edges.some(isFolded)) return graph;
    return { ...graph, edges: graph.edges.filter((e) => !isFolded(e) || (selected && (e.id === selected.line || e.folded.includes(selected.node)))) };
  }, [graph, selected]);
  const lit = useMemo(() => {
    if (!selected) return NONE;
    return new Set(drawn.edges.filter((e) => (selected.line ? e.id === selected.line : e.from === selected.node || e.to === selected.node)).map((e) => e.id));
  }, [drawn, selected]);

  // The thread to the chosen node, along the lines of `threadType` as they are drawn now.
  const thread = useMemo(() => {
    if (!threadType || !selected || !selected.node) return NO_LINES;
    return wayTo(selected.node, graph.edges.filter((e) => e.type === threadType), (e) => drawn.edges.includes(e));
  }, [threadType, graph, drawn, selected]);

  const controls = useRef(null);
  const onControls = useCallback((c) => { controls.current = c; }, []);
  const zoom = (by) => controls.current && controls.current.zoom(by);

  // The view goes to what is shown when that is first drawn, and not when it is drawn again. `before` is where it stood
  // then, { key, view }.
  const before = useRef(null);
  const shown = reveal ? reveal.key : null;
  const isDrawn = !!reveal && !!reveal.rects && reveal.rects.length > 0;
  useEffect(() => {
    if (!controls.current) return;
    if (shown && before.current && before.current.key !== shown) before.current = null;
    if (isDrawn && !before.current) {
      before.current = { key: shown, view: controls.current.view() };
      controls.current.show(reveal.rects);
    } else if (!shown && before.current) {
      controls.current.go(before.current.view);
      before.current = null;
    }
  }, [shown, isDrawn]);

  return (
    <>
      {note}
      <ConceptGraphCanvas
        regionLabel={title}
        graph={drawn}
        layout={layout}
        places={places}
        linePoints={linePoints}
        words={words}
        selected={selected ? selected.node || null : null}
        lit={lit}
        thread={thread}
        onControls={onControls}
        onSelectNode={onSelectNode}
        onSelectLine={onSelectLine}
        onMove={onMove}
      />
      <div className="explorer-picture-foot">
        {legend}
        <div className="explorer-whole-bar">
          <PictureZoom
            outlined={outlined}
            items={[
              { label: WORDS.X180[0], onPress: () => zoom(ZOOM_STEP) },
              { label: WORDS.X180[1], onPress: () => zoom(1 / ZOOM_STEP) },
              { label: WORDS.X180[2], onPress: () => controls.current && controls.current.fit() },
              ...(outlined ? [{ label: WORDS.X180[3], onPress: () => controls.current && controls.current.full() }] : []),
              { label: OWN.putBack, plain: true, disabled: ![...moved.keys()].some((k) => layout.places.has(k)), onPress: () => setMoved(HOME) },
            ]}
          />
          {status}
        </div>
        {children}
      </div>
    </>
  );
}
