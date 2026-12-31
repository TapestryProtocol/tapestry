import { useEffect, useLayoutEffect, useRef } from 'react';
import { sheetScroll } from '@tapestry/explorerPanels';

export const GAP = 8;

/** The lower edge of the bar that stays at the top of the window. */
export const barEnd = (frame) => {
  const bar = frame.querySelector('header');
  return bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
};

/**
 * The preview as a sheet over a folded list (ADR tapestry-explorer-finish/0009 Decision 4). The panel and the page's
 * content share one cell of a grid (explorer.css), so the panel's upper margin is all that says where it stands: at the
 * lower edge of the row whose `opener` was pressed. It is measured again whenever the content changes size. When the
 * sheet opens, moves or takes its answer (`held`), the window scrolls if the row and the sheet are not both in view.
 *
 * Focus goes to `close` for each press of a "Preview" while `on`, and never for a window that turns narrow by itself.
 */
export default function useSheet({ on, preview, opener, held }) {
  const panel = useRef(null);
  const close = useRef(null);
  const sheet = useRef(on);
  sheet.current = on;

  useLayoutEffect(() => {
    const node = panel.current;
    const row = opener && opener.closest('tr');
    if (!on || !node || !node.style || !row) return undefined;
    const content = row.closest('main');
    const place = () => {
      node.style.marginTop = `${Math.max(0, row.getBoundingClientRect().bottom - content.getBoundingClientRect().top)}px`;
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
    if (preview && sheet.current && close.current) close.current.focus({ preventScroll: true });
  }, [preview]);

  return { panel, close };
}
