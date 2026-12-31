import { useLayoutEffect } from 'react';
import { dockedPreview } from '@tapestry/explorerPanels';
import { barEnd } from './useSheet';

const GAP = 16; // under the bar: --space-4, the gap between the panel and the page

/**
 * A preview that stands beside the page, or over it in a narrower window, stays in the window as the page moves (ADR tapestry-explorer-finish/0011
 * Decision 1). explorer.css makes it sticky, so its column and its width come from the page's own layout. What the sheet
 * can't know is the bar's height, which grows when its links wrap, and how much of the window is left under it: both are
 * measured here, again whenever the page scrolls, the window changes or the bar does.
 *
 * Each new `preview` starts at its top.
 */
export default function useDocked({ on, panel, preview = null }) {
  useLayoutEffect(() => {
    const node = panel.current;
    const body = node && node.parentElement;
    if (!on || !node || !node.style || !body || !body.closest) return undefined;
    const frame = body.closest('.explorer');
    const pad = getComputedStyle(body);
    const place = () => {
      const { top, room } = dockedPreview({
        start: body.getBoundingClientRect().top + parseFloat(pad.paddingTop), bar: barEnd(frame), gap: GAP, foot: parseFloat(pad.paddingBottom), height: window.innerHeight,
      });
      node.style.top = `${top}px`;
      node.style.maxHeight = `${room}px`;
    };
    place();
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place);
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    const bar = frame.querySelector('header');
    if (sizes && bar) sizes.observe(bar);
    return () => {
      window.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
      if (sizes) sizes.disconnect();
      node.style.top = '';
      node.style.maxHeight = '';
    };
  }, [on, panel]);

  useLayoutEffect(() => {
    if (on && panel.current) panel.current.scrollTop = 0;
  }, [on, panel, preview]);
}
