import { useLayoutEffect, useRef, useState } from 'react';

/**
 * The box a table wider than its room scrolls sideways in, so the page does not (ADR tapestry-explorer-finish/0010
 * Decision 7). While there is something to scroll to it takes focus, so the arrow keys scroll it, and is a region named
 * `label`, the heading over the table. With no `label` it is a plain box.
 */
export default function ScrollBox({ label = null, className = 'explorer-scroll', boxRef = null, children }) {
  const own = useRef(null);
  const box = boxRef || own;
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const node = box.current;
    if (!label || !node) return undefined;
    const measure = () => setScrolls(node.scrollWidth > node.clientWidth + 1);
    measure();
    if (typeof ResizeObserver !== 'function') return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    if (node.firstElementChild) watch.observe(node.firstElementChild);
    return () => watch.disconnect();
  }, [label, box]);
  const region = label && scrolls ? { role: 'region', 'aria-label': label, tabIndex: 0 } : {};
  return <div ref={box} className={className} {...region}>{children}</div>;
}
