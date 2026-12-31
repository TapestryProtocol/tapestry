import { useLayoutEffect, useRef } from 'react';
import { drawing } from '@tapestry/threads';
import { onSkinChange, wornSkin } from './worn';

/**
 * The threads beside a list, and in the skin that has them the bars behind it (story brain-home #8). It goes first in the
 * box that holds the rows, takes no room and no pointer, and a screen reader is not told of it: what a thread says, the
 * row says in words. The skins' sheets place it and give it its colours, so Light and Dark need no new drawing.
 *
 * `rows` is the selector of the rows, looked for in the box, and `over`, `threads` and `tone` are as threads.js has them.
 * `always` keeps both threads beside a list where one passes over no row. `moves` is the selector of what else in the box
 * can move the rows by its size, such as a form open between two of them.
 * `asKey` draws each row by itself, for buttons that stand side by side. The sheets say where the threads are drawn
 * narrow, with --tp-narrow, in the places where they narrow --tp-lane: a narrow window, and beside a docked panel.
 *
 * The drawing is made whole each time, in one go before the browser paints: after every render of the list, when a row
 * or the box changes size, and when the skin changes. Without a skin it is empty.
 */
const LAYER = { position: 'absolute', top: 0, left: 0, width: 1, height: 1, overflow: 'visible', pointerEvents: 'none' };

export default function Loom({ rows, over, threads, tone, asKey = false, always = false, moves = null }) {
  const layer = useRef(null);
  const watch = useRef(null);
  const draw = useRef(() => {});

  useLayoutEffect(() => {
    const again = () => draw.current();
    const stop = onSkinChange(again);
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    watch.current = sizes && { sizes, seen: new Set() };
    return () => { stop(); if (sizes) sizes.disconnect(); };
  }, []);

  // After every render, with the rows and the facts of that render.
  useLayoutEffect(() => {
    draw.current = () => {
      const svg = layer.current;
      const box = svg && svg.parentElement;
      if (!box) return;
      const skin = wornSkin();
      const from = skin ? svg.getBoundingClientRect() : null;
      const px = (name) => (skin ? parseFloat(getComputedStyle(svg).getPropertyValue(name)) || 0 : 0);
      const boxes = !skin ? [] : [...box.querySelectorAll(rows)].map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top - from.top, bottom: r.bottom - from.top, left: r.left - from.left, width: r.width };
      });
      svg.innerHTML = drawing(skin, {
        rows: boxes,
        over,
        threads,
        tone,
        slant: px('--tp-slant'),
        lane: px('--tp-lane'),
        small: px('--tp-narrow') === 1,
        key: asKey,
        always,
      });
    };
    const box = layer.current && layer.current.parentElement;
    if (box && watch.current) {
      const { sizes, seen } = watch.current;
      const now = new Set([box, ...box.querySelectorAll(rows), ...(moves ? box.querySelectorAll(moves) : [])]);
      for (const el of seen) if (!now.has(el)) sizes.unobserve(el);
      for (const el of now) if (!seen.has(el)) sizes.observe(el);
      watch.current.seen = now;
    }
    draw.current();
  });

  return <svg ref={layer} className="skin-loom" style={LAYER} aria-hidden="true" focusable="false" />;
}
