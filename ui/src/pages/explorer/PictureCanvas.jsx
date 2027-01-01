import { useRef } from 'react';
import { cardTrustName } from '@tapestry/explorerTrust';
import PictureThread from './PictureThread';

/**
 * Reading-size picture canvas inside a focusable scroll region (story tapestry-explorer-search-tapestries/3; ADR
 * tapestry-explorer-search-tapestries/0001 Decisions 2 to 4; design guide Pictures, B22 and B35).
 *
 * Host DOM order is fixed: lines (svg segments), the thread along the lines `thread`, node cards, line labels, own-concept buttons, line targets.
 * Pointer drag pans scrollLeft/scrollTop; wheel events zoom only while focus sits on or inside the scroll region.
 */
export default function PictureCanvas({
  regionLabel,
  layout,
  zoom,
  boundedHeight = false,
  selectedLineId = null,
  selectedOwnConcept = null,
  onSelectConcept,
  onSelectOwnConcept,
  onSelectLine,
  onZoomStep,
  trust = null,
  thread = [],
}) {
  const scrollBoxRef = useRef(null);
  const dragRef = useRef(null);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const target = e.target;
    if (target && typeof target.closest === 'function' && target.closest('button, a')) return;
    if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return;
    const el = scrollBoxRef.current;
    if (!el) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
    if (typeof el.setPointerCapture === 'function' && e.pointerId !== undefined) {
      el.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    const el = scrollBoxRef.current;
    if (!drag || !el) return;
    if (drag.pointerId !== undefined && e.pointerId !== undefined && drag.pointerId !== e.pointerId) return;
    el.scrollLeft = drag.scrollLeft - (e.clientX - drag.startX);
    el.scrollTop = drag.scrollTop - (e.clientY - drag.startY);
  };

  const handlePointerEnd = () => {
    dragRef.current = null;
  };

  const handleWheel = (e) => {
    const el = scrollBoxRef.current;
    if (!el || typeof document === 'undefined' || !document.activeElement || !el.contains(document.activeElement)) {
      return;
    }
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (e.deltaY < 0) onZoomStep(1);
    else if (e.deltaY > 0) onZoomStep(-1);
  };

  const scaledW = Math.round(layout.width * zoom);
  const scaledH = Math.round(layout.height * zoom);
  const scrollClass = boundedHeight
    ? 'explorer-picture-scroll explorer-picture-scroll-whole'
    : 'explorer-picture-scroll';

  return (
    <section
      ref={scrollBoxRef}
      aria-label={regionLabel}
      tabIndex={0}
      className={scrollClass}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onWheel={handleWheel}
    >
      <div
        className="explorer-picture-zoom-box"
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
      >
        <div
          className="explorer-picture-host"
          data-zoom={zoom}
          style={{
            width: `${layout.width}px`,
            height: `${layout.height}px`,
            transform: zoom === 1 ? undefined : `scale(${zoom})`,
          }}
        >
          {layout.lines.map((line) => line.segments.map((seg, sIdx) => {
            const cls = [
              'explorer-picture-line',
              line.kind === 'dashed' ? 'explorer-picture-line-dashed' : '',
              selectedLineId === line.id ? 'explorer-picture-line-selected' : '',
              thread.includes(line) ? 'explorer-picture-line-threaded' : '',
            ].filter(Boolean).join(' ');
            const a11y = seg.ariaHidden
              ? { 'aria-hidden': 'true' }
              : { role: 'img', 'aria-label': seg.ariaLabel };
            return (
              <svg
                key={`${line.id}-seg-${sIdx}`}
                {...a11y}
                className={cls}
                width={seg.box.width}
                height={seg.box.height}
                viewBox={`0 0 ${seg.box.width} ${seg.box.height}`}
                preserveAspectRatio="none"
                style={{
                  left: `${seg.box.x}px`,
                  top: `${seg.box.y}px`,
                  width: `${seg.box.width}px`,
                  height: `${seg.box.height}px`,
                }}
              >
                <path d={seg.path} />
                {seg.arrowPath && <path className="explorer-picture-arrow" d={seg.arrowPath} />}
              </svg>
            );
          }))}

          {thread.length > 0 && (
            <svg aria-hidden="true" className="explorer-picture-thread-over" width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`}>
              <PictureThread routes={thread.map((l) => l.points)} />
            </svg>
          )}

          {layout.cards.map((card) => {
            // The trust lens's band for this card's concept, when the lens is on (ADR explorer-trust-lens/0001).
            const band = trust ? trust[card.conceptKey] || null : null;
            // A superset card shares its concept's look along the class thread, but the verdict is about the concept's
            // author, so only the concept's own card carries it in words (review of explorer-trust-lens/1).
            const bandWords = band && card.role !== 'superset' ? cardTrustName(band) : '';
            const cls = [
              'explorer-picture-node body-small',
              card.selected ? 'explorer-picture-node-selected' : '',
              card.muted ? 'explorer-picture-node-muted' : '',
              band ? `explorer-trust-${band}` : '',
            ].filter(Boolean).join(' ');
            return (
              <div
                key={card.key}
                className={cls}
                data-trust={band || undefined}
                style={{
                  left: `${card.x}px`,
                  top: `${card.y}px`,
                  width: `${card.width}px`,
                  height: `${card.height}px`,
                }}
              >
                <div className="explorer-picture-node-inner">
                  <button
                    type="button"
                    className="explorer-picture-node-btn body-small"
                    aria-pressed={card.selected}
                    onClick={() => onSelectConcept(card.conceptKey)}
                  >
                    {card.shownName}
                    {bandWords && <span className="explorer-sr-only">{`, ${bandWords}`}</span>}
                  </button>
                  <span className="explorer-picture-node-role caption">
                    {card.roleCaption}
                    {bandWords && <span aria-hidden="true">{' · '}<span className="explorer-trust-tag">{bandWords}</span></span>}
                  </span>
                </div>
              </div>
            );
          })}

          {layout.labels.map((label) => (
            <div
              key={`label-${label.lineId}`}
              className="explorer-picture-line-label"
              style={{
                left: `${label.x}px`,
                top: `${label.y}px`,
                width: `${label.width}px`,
                height: `${label.height}px`,
              }}
            >
              {label.text}
            </div>
          ))}

          {layout.ownButtons.map((btn) => (
            <button
              key={`own-${btn.conceptKey}`}
              type="button"
              className="explorer-picture-own-btn caption"
              aria-label={btn.accessibleName}
              aria-pressed={selectedOwnConcept === btn.conceptKey}
              style={{
                left: `${btn.x}px`,
                top: `${btn.y}px`,
                width: `${btn.width}px`,
              }}
              onClick={() => onSelectOwnConcept(btn.conceptKey)}
            >
              {btn.text}
            </button>
          ))}

          {layout.targets.map((target) => (
            <button
              key={`target-${target.lineId}`}
              type="button"
              className="explorer-picture-line-target"
              aria-label={target.accessibleName}
              aria-pressed={selectedLineId === target.lineId}
              style={{
                left: `${target.x}px`,
                top: `${target.y}px`,
                width: `${target.width}px`,
                height: `${target.height}px`,
              }}
              onClick={() => onSelectLine(target.lineId)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
