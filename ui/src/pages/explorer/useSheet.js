import { useEffect, useLayoutEffect, useRef } from 'react';
import { sheetScroll } from '@tapestry/explorerPanels';

export const GAP = 8;

/** The lower edge of the bar that stays at the top of the window. */
export const barEnd = (frame) => {
  const bar = frame.querySelector('header');
  return bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
};

/**
 * What a sheet stands under: the row its opener is in, the line of the trail for "Show list", the whole card when the opener
 * is the name of a node in a picture, or the opener itself.
 */
export const anchorOf = (opener) => {
  const from = opener && 'current' in opener ? opener.current : opener;
  if (!from || !from.closest) return null;
  const name = from.closest('.explorer-picture-node-btn');
  return from.closest('tr') || from.closest('.explorer-page-line') || (name && name.closest('.explorer-picture-node')) || from;
};

/** Its lower edge, and for a node or a line of a picture never one outside the box the picture scrolls in. */
export const endOf = (at) => {
  const { bottom } = at.getBoundingClientRect();
  const box = at.closest('.explorer-picture-scroll, .explorer-whole-box');
  if (!box) return bottom;
  const edge = box.getBoundingClientRect();
  return Math.min(Math.max(bottom, edge.top), edge.bottom);
};

/**
 * A panel as a sheet over the page's content (ADR tapestry-explorer-finish/0009 Decision 4 and 0010 Decision 6). The
 * panel and the content share one cell of a grid (explorer.css), so the panel's upper margin is all that says where it
 * stands: at the lower edge of what holds `opener`, the control that was pressed or a ref to it. It is measured again
 * whenever the content changes size. When the sheet opens, moves or takes its answer (`held`), the window scrolls if the
 * row and the sheet are not both in view.
 *
 * Focus goes to `close` for each new `preview`, or once as the list opens, while `takesFocus`, and never for a window that
 * turns narrow by itself.
 */
export default function useSheet({ on, takesFocus = on, preview = true, opener, held }) {
  const panel = useRef(null);
  const close = useRef(null);
  const takes = useRef(takesFocus);
  takes.current = takesFocus;

  useLayoutEffect(() => {
    const node = panel.current;
    const row = anchorOf(opener);
    if (!on || !node || !node.style || !row) return undefined;
    const content = row.closest('main');
    const place = () => {
      const at = anchorOf(opener);                 // the page under the list can be another one by now
      if (at) node.style.marginTop = `${Math.max(0, endOf(at) - content.getBoundingClientRect().top)}px`;
    };
    place();
    const by = sheetScroll({
      top: row.getBoundingClientRect().top, bottom: node.getBoundingClientRect().bottom, bar: barEnd(content.closest('.explorer')), height: window.innerHeight, gap: GAP,
    });
    if (by) window.scrollBy(0, by);
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (sizes) sizes.observe(content);
    return () => {
      if (sizes) sizes.disconnect();
      node.style.marginTop = '';
    };
  }, [on, opener, held]);

  useEffect(() => {
    if (preview && takes.current && close.current) close.current.focus({ preventScroll: true });
  }, [preview]);

  return { panel, close };
}
