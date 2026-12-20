import { useEffect, useRef, useState } from 'react';
import { fitScale } from '@tapestry/explorerHeadersPicture';

/**
 * "Fit all" of the picture "Concept headers only" (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decisions 4 and 5; PRD D72): the same layout scaled to the width of the box
 * and never above its own size. One SVG image named L29: a mark of each card's size and place, with the three looks of
 * the Fit all entry, and every line 1 px wide with no head (a lit line 2 px). The selected concept's name stands in a
 * band of 24 px under its mark. Nothing in it is a control.
 */
const NAME_BAND = 24;

function boxWidthOf(el) {
  if (!el) return null;
  const style = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' ? window.getComputedStyle(el) : null;
  const pad = style ? (parseFloat(style.getPropertyValue('padding-left')) || 0) + (parseFloat(style.getPropertyValue('padding-right')) || 0) : 0;
  const w = Number(el.clientWidth) - pad;
  return Number.isFinite(w) && w > 0 ? w : null;
}

export default function HeadersFitAll({ regionLabel, plotLabel, width, height, cards, lines }) {
  const boxRef = useRef(null);
  const [boxWidth, setBoxWidth] = useState(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    setBoxWidth(boxWidthOf(el));
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => setBoxWidth(boxWidthOf(el)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const s = fitScale(width, boxWidth || width);
  const sx = (v) => Math.round(v * s * 100) / 100;
  const shown = lines.filter((l) => l.shown);
  const selected = cards.find((c) => c.selected) || null;
  const plotW = Math.max(1, Math.round(width * s));
  const plotH = Math.max(1, Math.round(height * s) + NAME_BAND);

  return (
    <section ref={boxRef} aria-label={regionLabel} tabIndex={0} className="explorer-picture-scroll">
      <svg role="img" aria-label={plotLabel} className="explorer-headers-fit" width={plotW} height={plotH} viewBox={`0 0 ${plotW} ${plotH}`}>
        {shown.map((l) => (
          <polyline
            key={`fit-line-${l.index}`}
            className={l.lit ? 'explorer-headers-fit-line is-lit' : 'explorer-headers-fit-line'}
            points={l.points.map((p) => `${sx(p[0])},${sx(p[1])}`).join(' ')}
          />
        ))}
        {cards.map((c) => {
          const look = c.selected ? 'is-selected' : c.matched ? 'is-matched' : '';
          return (
            <rect
              key={`fit-mark-${c.key}`}
              className={look ? `explorer-headers-fit-mark ${look}` : 'explorer-headers-fit-mark'}
              x={sx(c.box.x)}
              y={sx(c.box.y)}
              width={Math.max(1, sx(c.box.w))}
              height={Math.max(1, sx(c.box.h))}
            />
          );
        })}
        {selected && (
          <text className="explorer-headers-fit-name caption" x={sx(selected.box.x)} y={sx(selected.box.y + selected.box.h) + 16}>
            {selected.name}
          </text>
        )}
      </svg>
    </section>
  );
}
