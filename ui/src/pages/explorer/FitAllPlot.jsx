import { useRef } from 'react';

/**
 * Fit all plot of a graph's concepts (story tapestry-explorer-search-tapestries/3; ADR
 * tapestry-explorer-search-tapestries/0001 Decisions 2 and 4; design guide Fit all).
 *
 * Draws one SVG plot with L11 accessible name, 56 x 16 px header marks, 56 x 12 px superset marks 8 px below (absent
 * on lone headers), three token-based looks (default, matched, selected), and a 24 px name band under the selected
 * concept's mark. `trust`, when the trust lens is on, maps each concept's key to its band (ADR explorer-trust-lens/0001);
 * a mark in the default look then takes that band's edge and ground.
 */
export default function FitAllPlot({
  regionLabel,
  plotLabel,
  fit,
  zoom,
  onZoomStep,
  trust = null,
}) {
  const scrollBoxRef = useRef(null);
  const dragRef = useRef(null);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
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

  const scaledW = Math.round(fit.plotWidth * zoom);
  const scaledH = Math.round(fit.hostHeight * zoom);

  return (
    <section
      ref={scrollBoxRef}
      aria-label={regionLabel}
      tabIndex={0}
      className="explorer-picture-scroll"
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
          className="explorer-picture-fit-host"
          data-zoom={zoom}
          style={{
            width: `${fit.plotWidth}px`,
            height: `${fit.hostHeight}px`,
            transform: zoom === 1 ? undefined : `scale(${zoom})`,
          }}
        >
          <svg
            role="img"
            aria-label={plotLabel}
            className="explorer-picture-fit-svg"
            width={fit.plotWidth}
            height={fit.plotHeight}
            viewBox={`0 0 ${fit.plotWidth} ${fit.plotHeight}`}
          >
            {fit.marks.map((mark) => {
              const cls = `explorer-picture-fit-rect explorer-picture-fit-${mark.look}`;
              const band = trust ? trust[mark.conceptKey] : undefined;
              return (
                <g
                  key={mark.conceptKey}
                  className={band ? `explorer-trust-${band}` : undefined}
                  data-trust={band}
                >
                  <rect
                    x={mark.header.x}
                    y={mark.header.y}
                    width={mark.header.width}
                    height={mark.header.height}
                    className={cls}
                  />
                  {mark.superset && (
                    <rect
                      x={mark.superset.x}
                      y={mark.superset.y}
                      width={mark.superset.width}
                      height={mark.superset.height}
                      className={cls}
                    />
                  )}
                </g>
              );
            })}
          </svg>
          {fit.selectedBand && (
            <p
              className="explorer-picture-fit-name caption"
              style={{
                left: `${fit.selectedBand.x}px`,
                top: `${fit.selectedBand.y}px`,
                height: `${fit.selectedBand.height}px`,
              }}
            >
              {fit.selectedBand.name}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
