import { useRef } from 'react';
import PictureThread from './PictureThread';

/**
 * The picture "Concept headers only" at reading size (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 5; design guide "Concept headers only", B22 and B35), inside a
 * focusable scroll box named L8.
 *
 * The host holds, in this fixed order: the lines (one SVG, hidden from assistive technology, with each line's kind in
 * data-type, the lit lines drawn again on top, and last the thread along the lines
 * `thread`), the cards with their counts and own-line buttons, the band's rule
 * and words, then the line targets. Tab so meets the cards in name order, each with its counts and own-line buttons,
 * then the targets in the lines' order. Pointer drag pans; the wheel zooms only once focus sits in the box. A kind
 * unpressed in the foot hides its lines, targets, counts and own-line buttons; each row keeps its height, so every card
 * keeps its size and its rows their places.
 */

/** The polyline's points as a path, ending at the head's base, 10 px back from the tip, so no dash shows through it. */
function strokePath(points) {
  const pts = points.map((p) => p.slice());
  const n = pts.length;
  if (n >= 2) {
    const [x1, y1] = pts[n - 2];
    const [x2, y2] = pts[n - 1];
    const dx = Math.sign(x2 - x1);
    const dy = Math.sign(y2 - y1);
    pts[n - 1] = [x2 - dx * 10, y2 - dy * 10];
  }
  return pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ');
}
const headPath = (head) => `M ${head.map((p) => `${p[0]} ${p[1]}`).join(' L ')} Z`;

function Line({ line, className }) {
  return (
    <g className={className} data-type={line.type}>
      <path className="explorer-headers-stroke" d={strokePath(line.points)} />
      <path className="explorer-headers-head" d={headPath(line.head)} />
    </g>
  );
}

export default function HeadersCanvas({
  regionLabel,
  width,
  height,
  zoom,
  boundedHeight = false,
  cards,
  lines,
  band,
  roleCaption,
  onSelectConcept,
  onSelectLine,
  onSelectCount,
  onSelectOwn,
  onZoomStep,
  thread = [],
}) {
  const scrollBoxRef = useRef(null);
  const dragRef = useRef(null);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const target = e.target;
    if (target && typeof target.closest === 'function' && target.closest('button, a')) return;
    const el = scrollBoxRef.current;
    if (!el) return;
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, scrollLeft: el.scrollLeft, scrollTop: el.scrollTop };
    if (typeof el.setPointerCapture === 'function' && e.pointerId !== undefined) el.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    const el = scrollBoxRef.current;
    if (!drag || !el) return;
    if (drag.pointerId !== undefined && e.pointerId !== undefined && drag.pointerId !== e.pointerId) return;
    el.scrollLeft = drag.scrollLeft - (e.clientX - drag.startX);
    el.scrollTop = drag.scrollTop - (e.clientY - drag.startY);
  };
  const handlePointerEnd = () => { dragRef.current = null; };
  const handleWheel = (e) => {
    const el = scrollBoxRef.current;
    if (!el || typeof document === 'undefined' || !document.activeElement || !el.contains(document.activeElement)) return;
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (e.deltaY < 0) onZoomStep(1);
    else if (e.deltaY > 0) onZoomStep(-1);
  };

  const shown = lines.filter((l) => l.shown);
  const lineClass = (l) => ['explorer-headers-line', l.lit ? 'is-lit' : '', l.dim ? 'is-dim' : '', thread.some((t) => t.points === l.points) ? 'explorer-picture-line-threaded' : ''].filter(Boolean).join(' ');

  return (
    <section
      ref={scrollBoxRef}
      aria-label={regionLabel}
      tabIndex={0}
      className={boundedHeight ? 'explorer-picture-scroll explorer-picture-scroll-whole' : 'explorer-picture-scroll'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onWheel={handleWheel}
    >
      <div className="explorer-picture-zoom-box" style={{ width: `${Math.round(width * zoom)}px`, height: `${Math.round(height * zoom)}px` }}>
        <div
          className="explorer-picture-host explorer-headers-host"
          data-zoom={zoom}
          style={{ width: `${width}px`, height: `${height}px`, transform: zoom === 1 ? undefined : `scale(${zoom})` }}
        >
          <svg aria-hidden="true" className="explorer-headers-lines" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            {shown.map((l) => <Line key={`line-${l.index}`} line={l} className={lineClass(l)} />)}
            {shown.filter((l) => l.lit).map((l) => <Line key={`over-${l.index}`} line={l} className="explorer-headers-line-over" />)}
            <PictureThread routes={thread.map((l) => l.points)} />
          </svg>

          {cards.map((c) => {
            const cls = [
              'explorer-picture-node explorer-headers-card body-small',
              c.selected ? 'is-selected' : '',
              c.muted ? 'is-muted' : '',
              c.tinted ? 'is-tinted' : '',
            ].filter(Boolean).join(' ');
            return (
              <div key={c.key} className={cls} style={{ left: `${c.box.x}px`, top: `${c.box.y}px`, width: `${c.box.w}px`, height: `${c.box.h}px` }}>
                <div className="explorer-headers-card-head">
                  <button type="button" className="explorer-picture-node-btn body-small" aria-pressed={c.selected} onClick={() => onSelectConcept(c.key)}>
                    {c.name}
                  </button>
                  <span className="explorer-picture-node-role caption">{roleCaption}</span>
                </div>
                {c.counts.map((n) => (
                  <div
                    key={`${n.count.type}-${n.count.dir}`}
                    className="explorer-headers-count-row"
                    style={{ height: `${n.names ? 68 : 36}px` }}
                  >
                    {n.shown && (
                      <>
                        <button
                          type="button"
                          className="explorer-headers-count body-small"
                          aria-label={n.label}
                          aria-pressed={n.pressed}
                          onClick={() => onSelectCount(n.count)}
                        >
                          {n.words}
                        </button>
                        {n.names && <p className="explorer-headers-count-names caption">{n.names}</p>}
                      </>
                    )}
                  </div>
                ))}
                {c.own.map((o) => (
                  <div key={`own-${o.own.type}`} className="explorer-headers-own-row">
                    {o.shown && (
                      <button type="button" className="explorer-headers-own caption" aria-label={o.label} aria-pressed={o.pressed} onClick={() => onSelectOwn(o.own)}>
                        {o.words}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            );
          })}

          {band && band.rule && <div className="explorer-headers-band-rule" style={{ top: `${band.top}px`, width: `${width}px` }} />}
          {band && (
            <div className="explorer-headers-band-words" style={{ top: `${band.rule ? band.top + 16 : band.top}px`, left: '48px' }}>
              <p className="explorer-headers-band-head body-small">{band.heading}</p>
              {band.captionText && <p className="explorer-headers-band-caption caption">{band.captionText}</p>}
            </div>
          )}

          {shown.map((l) => l.target && (
            <button
              key={`target-${l.index}`}
              type="button"
              className="explorer-headers-target"
              aria-label={l.label}
              aria-pressed={l.pressed}
              style={{ left: `${l.target.x}px`, top: `${l.target.y}px`, width: `${l.target.w}px`, height: `${l.target.h}px` }}
              onClick={() => onSelectLine(l.index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
