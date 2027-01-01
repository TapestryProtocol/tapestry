import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fitView, groundOf, labelOf, linePoints as conceptLinePoints, openingView, revealView, seenWidth, sizeOf } from '@tapestry/explorerConceptGraph';
import PictureThread from './PictureThread';

/**
 * The drawing of a concept's tab "Graphical View" (story concept-graphical-view #1; ADR concept-graphical-view/0001
 * Decisions 3 and 6): a scroll box with the lines in one SVG, then the nodes as buttons over it, a name under each shape.
 *
 * It owns the scale, the scroll and the drags in progress; the page owns where each node stands (`places`) and what is
 * selected. A node drags by its shape or its name with a mouse, and by its shape with a finger, so that a finger on a name
 * still scrolls the box. The ground drags with a mouse and scrolls with a finger. The wheel zooms once focus sits in the
 * box, as in the Explorer's other pictures.
 *
 * It opens as openingView says, and again when the layout or the box changes, until the reader moves the view or selects
 * something.
 *
 * A word's tab "Graphical View" draws with it too (ADR node-reduction-verdict/0003 Decision 4). A node or a line of a
 * proposed Atom is dashed, `words.note(node)`, when there is one, gives the line under a name, and an empty place can't be
 * pressed.
 *
 * So does a graph's picture "Graphical View" (ADR graph-graphical-view/0001 Decision 4). Its nodes are of the kind `card`:
 * a box of the node's own w and h with its name inside, and `words.note(node)` under the name. `linePoints` says how a line
 * runs in place of the one-concept rule, `words.line(edge)` what pointing at it says in place of its type, and
 * `layout.captions`, { text, x, y, w, small }, are words on the ground.
 *
 * Two fingers zoom about the point between them, in all three.
 *
 *   view   { zoom, x, y }: x and y are the point of the layout at the box's top left corner
 *   onControls  takes { zoom(by), fit(), full(), view(), go(view), show(rects) }, what the page calls, and null when the
 *               drawing goes: `full` draws it at full size about the middle of the box, `view` is where the view stands, and `show` takes it to the first of the rectangles that fits (revealView)
 */

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2;
const DRAG_FROM = 4;     // px the pointer moves before a press is a drag
const HEAD = 7;

const NONE = [];
const pathOf = (points) => points.map((p, i) => `${i ? 'L' : 'M'} ${Math.round(p[0] * 10) / 10} ${Math.round(p[1] * 10) / 10}`).join(' ');

/** A name that may break after a dot, a slash or an underscore, so that a long address breaks between its parts. */
function breaking(name) {
  const parts = String(name).replace(/([./_])(?=[^\s./_])/g, '$1\n').split('\n');
  return parts.length === 1 ? name : parts.map((part, i) => <Fragment key={i}>{i ? <wbr /> : null}{part}</Fragment>);
}

/** The line's head: a triangle at its end, along its last stretch. */
function headOf(points) {
  const [x2, y2] = points[points.length - 1];
  const [x1, y1] = points[points.length - 2];
  const far = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [ux, uy] = [(x2 - x1) / far, (y2 - y1) / far];
  const [bx, by] = [x2 - ux * HEAD, y2 - uy * HEAD];
  const half = HEAD / 2;
  return pathOf([[x2, y2], [bx - uy * half, by + ux * half], [bx + uy * half, by - ux * half]]).concat(' Z');
}

const Line = memo(function Line({ id, type, title, d, head, crossing, proposed, lit, dim, onSelect }) {
  const cls = ['explorer-whole-line', crossing && 'is-crossing', proposed && 'is-proposed', lit && 'is-lit', dim && 'is-dim'].filter(Boolean).join(' ');
  return (
    <g className={cls} data-type={type}>
      <path className="explorer-whole-stroke" d={d} />
      <path className="explorer-whole-head" d={head} />
      <path className="explorer-whole-hit" d={d} onClick={() => onSelect(id)}><title>{title}</title></path>
    </g>
  );
});

/** A concept as a card: its name inside a box of its own size, and its count, if it has one, under the name. */
const NodeCard = memo(function NodeCard({ node, x, y, label, note, name, pressed, near, dim, drag, onSelect }) {
  const cls = ['explorer-whole-node', near && 'is-near', dim && 'is-dim'].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className={cls}
      data-kind="card"
      data-counted={note ? 'true' : undefined}
      style={{ left: `${x - node.w / 2}px`, top: `${y - node.h / 2}px`, width: `${node.w}px`, height: `${node.h}px` }}
      title={label}
      aria-label={name}
      aria-pressed={pressed}
      onClick={() => onSelect(node.key)}
      onPointerDown={(e) => drag.down(e, node.key)}
      onPointerMove={drag.move}
      onPointerUp={drag.up}
      onPointerCancel={drag.cancel}
    >
      <span className="explorer-whole-card-name">{breaking(label)}</span>
      {note ? <span className="explorer-whole-card-count">{' '}{note}</span> : null}
    </button>
  );
});

const Node = memo(function Node({ node, x, y, label, note, name, pressed, near, drag, onSelect }) {
  const { w, h } = sizeOf(node.kind);
  const l = labelOf(node.kind);
  const wide = Math.max(w, l.w);
  const top = l.above ? y - h / 2 - l.gap - l.h : y - h / 2;
  const style = { left: `${x - wide / 2}px`, top: `${top}px`, width: `${wide}px`, gap: `${l.gap}px` };
  const shape = <span className="explorer-whole-shape" data-shape-of={node.kind} style={{ width: `${w}px`, height: `${h}px` }} />;
  const words = <span className="explorer-whole-name" style={{ height: `${l.h}px` }}><span>{breaking(label)}</span>{note ? <span className="explorer-whole-under">{' '}{note}</span> : null}</span>;
  if (node.kind === 'empty' || node.kind === 'place') return <div className="explorer-whole-place" data-kind={node.kind} style={style} title={node.kind === 'place' ? label : undefined}>{shape}{words}</div>;
  return (
    <button
      type="button"
      className={near ? 'explorer-whole-node is-near' : 'explorer-whole-node'}
      data-kind={node.kind}
      data-other={node.other ? 'true' : undefined}
      data-proposed={node.proposed ? 'true' : undefined}
      style={style}
      title={label}
      aria-label={name}
      aria-pressed={pressed}
      onClick={() => onSelect(node.key)}
      onPointerDown={(e) => drag.down(e, node.key)}
      onPointerMove={drag.move}
      onPointerUp={drag.up}
      onPointerCancel={drag.cancel}
    >
      {shape}{words}
    </button>
  );
});

export default function ConceptGraphCanvas({ regionLabel, graph, layout, places, words, selected, lit, thread = NONE, linePoints = conceptLinePoints, onControls, onSelectNode, onSelectLine, onMove }) {
  const boxRef = useRef(null);
  const [box, setBox] = useState(null);
  const [mine, setMine] = useState(null); // the view once the reader has moved it; until then the view is the opening one
  const at = useRef(null);                // where the view stands now, scrolling included: { zoom, x, y }

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    // w is the width on screen, which a narrow window cuts short; full is the box's own.
    const measure = () => {
      const page = document.documentElement;
      const full = el.clientWidth || 1;
      const left = el.getBoundingClientRect().left + (window.scrollX || 0);
      const w = page ? seenWidth({ width: full, left, window: page.clientWidth }) : full;
      const h = el.clientHeight || 1;
      setBox((b) => (b && b.w === w && b.h === h && b.full === full ? b : { w, h, full }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  const view = useMemo(() => mine || (box ? openingView(layout, box) : null), [mine, layout, box]);

  const zoom = view ? view.zoom : 1;
  const { x: x0, y: y0, w: width, h: height } = groundOf(layout, box || { w: 1, h: 1 }, zoom);

  // A new view sets the scroll. When only the host changed size, as when the preview panel opens, the same point stays.
  const drawn = useRef(null);
  const live = useRef(null); // the latest props and measures, for the handlers and the effects that must not run on them
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el || !view) return;
    if (drawn.current !== view) { drawn.current = view; at.current = { zoom: view.zoom, x: view.x, y: view.y }; }
    el.scrollLeft = (at.current.x - x0) * view.zoom;
    el.scrollTop = (at.current.y - y0) * view.zoom;
  }, [view, x0, y0]);

  // The preview panel narrows the box when it opens: what the reader selected stays in it.
  useLayoutEffect(() => {
    const el = boxRef.current;
    const p = live.current && live.current.selected ? live.current.places.get(live.current.selected) : null;
    if (!el || !box || !p || !at.current) return;
    const x = (p.x - at.current.x) * at.current.zoom;
    if (x > box.w - 90) el.scrollLeft += x - (box.w - 90);
    else if (x < 90) el.scrollLeft -= 90 - x;
  }, [box]);

  // Zooms about the point (px, py) of the box, from the view `v`: what stood there stays there, or comes to (toX, toY).
  const zoomFrom = useCallback((v, next, px, py, toX = px, toY = py) => {
    const z = Math.min(MAX_ZOOM, Math.max(Math.min(MIN_ZOOM, v.zoom), next));
    setMine({ zoom: z, x: v.x + px / v.zoom - toX / z, y: v.y + py / v.zoom - toY / z });
  }, []);
  const zoomTo = useCallback((next, px, py) => { if (at.current) zoomFrom(at.current, next, px, py); }, [zoomFrom]);

  // What the page's controls call.
  useEffect(() => {
    onControls({
      zoom: (by) => box && at.current && zoomTo(at.current.zoom * by, box.w / 2, box.h / 2),
      fit: () => box && setMine(fitView(layout, box)),
      full: () => box && at.current && zoomTo(1, box.w / 2, box.h / 2),
      view: () => at.current,
      go: (v) => setMine(v),
      show: (rects) => box && setMine(revealView(rects, box)),
    });
    return () => onControls(null);
  }, [onControls, box, layout, zoomTo]);

  // The browser takes a wheel listener added by React as passive, so this one is added by hand.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!document.activeElement || !el.contains(document.activeElement) || !at.current) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomTo(at.current.zoom * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomTo]);

  // Two fingers zoom about the point between them, and one still scrolls. A finger's pointer events end when the browser
  // takes over a scroll, so this hears the touches, by hand as the wheel is. Each move is measured from where the fingers
  // began, so that a move the page had no time to draw is not lost.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    let began = null; // { apart, x, y, view }
    const read = ({ touches: [a, b] }) => {
      const r = el.getBoundingClientRect();
      return { apart: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top };
    };
    const onTouches = (e) => {
      began = e.touches.length === 2 && at.current ? { ...read(e), view: at.current } : null;
      if (began) grip.current = null; // the first finger may have taken hold of a node
    };
    const onTouchMove = (e) => {
      if (!began || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const now = read(e);
      zoomFrom(began.view, began.view.zoom * now.apart / began.apart, began.x, began.y, now.x, now.y);
    };
    el.addEventListener('touchstart', onTouches, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouches);
    el.addEventListener('touchcancel', onTouches);
    return () => {
      el.removeEventListener('touchstart', onTouches);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouches);
      el.removeEventListener('touchcancel', onTouches);
    };
  }, [zoomFrom]);

  const onScroll = () => {
    const el = boxRef.current;
    if (!el || !at.current) return;
    const x = el.scrollLeft / at.current.zoom + x0;
    const y = el.scrollTop / at.current.zoom + y0;
    if (Math.abs(x - at.current.x) * at.current.zoom < 1.5 && Math.abs(y - at.current.y) * at.current.zoom < 1.5) return;
    at.current = { ...at.current, x, y };
    if (!mine) setMine(at.current);
  };

  // Dragging the ground.
  const pan = useRef(null);
  const onGroundDown = (e) => {
    if (e.button || e.pointerType === 'touch' || (e.target.closest && e.target.closest('button, a, .explorer-whole-hit'))) return;
    const el = boxRef.current;
    pan.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
    el.setPointerCapture(e.pointerId);
  };
  const onGroundMove = (e) => {
    if (!pan.current) return;
    boxRef.current.scrollLeft = pan.current.left - (e.clientX - pan.current.x);
    boxRef.current.scrollTop = pan.current.top - (e.clientY - pan.current.y);
  };
  const onGroundUp = () => { pan.current = null; };

  // Dragging a node. A press that moved is a drag, and the click that ends it selects nothing.
  const grip = useRef(null);
  const dragged = useRef(false);
  useLayoutEffect(() => { live.current = { places, layout, x0, y0, width, height, onMove, selected }; });
  const drag = useMemo(() => ({
    down: (e, key) => {
      dragged.current = false;
      if (e.button) return;
      const p = live.current.places.get(key);
      grip.current = { key, id: e.pointerId, x: e.clientX, y: e.clientY, from: p };
      if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
    },
    move: (e) => {
      const g = grip.current;
      if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!dragged.current && Math.hypot(dx, dy) < DRAG_FROM) return;
      dragged.current = true;
      const { zoom: z } = at.current;
      const h = live.current;
      const inside = (v, low, size) => Math.min(low + size - 30, Math.max(low + 30, v));
      h.onMove(g.key, { x: inside(g.from.x + dx / z, h.x0, h.width), y: inside(g.from.y + dy / z, h.y0, h.height) });
    },
    up: () => { grip.current = null; },
    cancel: () => { grip.current = null; dragged.current = false; }, // no click follows
  }), []);
  // A press keeps the view as it stands, so that the preview panel it opens does not rescale the drawing.
  const hold = useCallback(() => setMine((m) => m || at.current), []);
  const select = useCallback((key) => {
    if (dragged.current) { dragged.current = false; return; }
    hold();
    onSelectNode(key);
  }, [hold, onSelectNode]);
  const selectLine = useCallback((id) => { hold(); onSelectLine(id); }, [hold, onSelectLine]);

  const anyLit = lit.size > 0;
  const lines = graph.edges.filter((e) => places.has(e.from) && places.has(e.to));
  const near = new Set(lines.filter((e) => lit.has(e.id) || thread.includes(e)).flatMap((e) => [e.from, e.to]));
  const coverOf = ({ key, w, h }) => { const { x, y } = places.get(key); return { x: x - w / 2, y: y - h / 2, w, h }; };
  const frameLabels = lines.filter((e) => e.tree === 'frame' && layout.routes.has(e.id)).map((e) => {
    const pts = linePoints(e, layout, places);
    if (pts !== layout.routes.get(e.id)) return null;
    if (e.type === 'IS_THE_CONCEPT_FOR' && pts.length === 2) return { id: e.id, type: e.type, left: pts[0][0] + 8, top: (pts[0][1] + pts[1][1]) / 2 - 10 };
    if (e.type === 'IS_THE_JSON_SCHEMA_FOR' && pts.length > 2) return null; // a second one ends among the first's: the key names it
    // Over the line's longest stretch across.
    const [a, c] = pts.slice(1).map((p, i) => [pts[i], p]).filter(([f, t]) => f[1] === t[1]).sort((p, q) => Math.abs(q[1][0] - q[0][0]) - Math.abs(p[1][0] - p[0][0]))[0];
    return { id: e.id, type: e.type, left: (a[0] + c[0]) / 2, top: a[1] - 20, middle: true };
  }).filter(Boolean);

  return (
    <section
      ref={boxRef}
      aria-label={regionLabel}
      tabIndex={0}
      className="explorer-whole-box"
      onScroll={onScroll}
      onPointerDown={onGroundDown}
      onPointerMove={onGroundMove}
      onPointerUp={onGroundUp}
      onPointerCancel={onGroundUp}
    >
      <div className="explorer-whole-sizer" style={{ width: `${width * zoom}px`, height: `${height * zoom}px` }}>
        <div className="explorer-whole-host" data-zoom={zoom} style={{ width: `${width}px`, height: `${height}px`, transform: `scale(${zoom})` }}>
          <div className="explorer-whole-origin" style={{ left: `${-x0}px`, top: `${-y0}px` }}>
            <svg aria-hidden="true" className="explorer-whole-lines" width="1" height="1">
              {[...lines.filter((e) => !lit.has(e.id)), ...lines.filter((e) => lit.has(e.id))].map((e) => {
                const pts = linePoints(e, layout, places);
                return <Line key={e.id} id={e.id} type={e.type} title={words.line ? words.line(e) : e.type} d={pathOf(pts)} head={headOf(pts)} crossing={e.crossing} proposed={e.proposed} lit={lit.has(e.id)} dim={anyLit && !lit.has(e.id) && !thread.includes(e)} onSelect={selectLine} />;
              })}
              <PictureThread routes={thread.map((e) => linePoints(e, layout, places))} covers={thread.length ? graph.nodes.filter((n) => n.key !== selected && !near.has(n.key)).map(coverOf) : NONE} />
            </svg>
            {(layout.captions || []).map((c) => (
              <p key={c.text} className={c.small ? 'explorer-whole-caption is-small' : 'explorer-whole-caption'} style={{ left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px` }}>{c.text}</p>
            ))}
            {frameLabels.map((f) => (
              <span key={f.id} aria-hidden="true" className={f.middle ? 'explorer-whole-type is-middle' : 'explorer-whole-type'} style={{ left: `${f.left}px`, top: `${f.top}px` }}>{f.type}</span>
            ))}
            {layout.nodes.map((n) => {
              const p = places.get(n.key);
              if (n.kind === 'more') {
                const m = words.more(n);
                const { w, h } = sizeOf('more');
                return <Link key={n.key} to={m.to} draggable={false} className="explorer-whole-more caption" aria-label={m.name} style={{ left: `${p.x - w / 2}px`, top: `${p.y - h / 2}px`, width: `${w}px`, height: `${h}px` }}>{m.text}</Link>;
              }
              if (n.kind === 'card') {
                const isNear = near.has(n.key);
                return <NodeCard key={n.key} node={n} x={p.x} y={p.y} label={words.label(n)} note={words.note(n)} name={words.name(n)} pressed={selected === n.key} near={isNear} dim={anyLit && !isNear} drag={drag} onSelect={select} />;
              }
              return <Node key={n.key} node={n} x={p.x} y={p.y} label={words.label(n)} note={words.note ? words.note(n) : null} name={words.name(n)} pressed={selected === n.key} near={near.has(n.key)} drag={drag} onSelect={select} />;
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
