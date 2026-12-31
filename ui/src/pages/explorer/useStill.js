import { useCallback, useLayoutEffect, useRef } from 'react';

/** A picture moves its own parts, so what is held is the whole of it, in a table the row, and elsewhere the control itself. */
const WHOLE = '.explorer-picture-scroll';
const ROW = 'tr';
const MAIN = '.explorer-main';

const scrolls = (e) => e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY);

const partOf = (e) => e.closest(WHOLE) || e.closest(ROW) || e;

/** Whether some of `e` shows in the window and in every box of the page that scrolls around it. */
function inView(e, main) {
  let { top, bottom } = e.getBoundingClientRect();
  for (let up = e.parentElement; up && up !== main; up = up.parentElement) {
    if (scrolls(up)) {
      const box = up.getBoundingClientRect();
      top = Math.max(top, box.top);
      bottom = Math.min(bottom, box.bottom);
    }
  }
  return Math.min(bottom, window.innerHeight) > Math.max(top, 0);
}

const mainNow = () => (typeof document === 'undefined' || !document.querySelector ? null : document.querySelector(MAIN));

/**
 * Where the page stands before its content changes width: the upper edge of the pressed row and of everything it is in, from
 * the row outwards. When no control is known, or its row is out of view, it is the row in the middle of the window.
 */
export function marksOf(pressed) {
  const main = mainNow();
  if (!main) return [];
  let part = pressed && pressed.isConnected && main.contains(pressed) ? partOf(pressed) : null;
  if (!part || !inView(part, main)) {
    const { left, width } = main.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, window.innerHeight / 2);
    part = hit && main.contains(hit) ? partOf(hit) : null;
  }
  const marks = [];
  for (let e = part; e && main.contains(e); e = e.parentElement) marks.push({ e, top: e.getBoundingClientRect().top });
  return marks;
}

/** Scrolls the boxes around the marked row, then the window, until it stands where it stood. */
export function putBack(marks) {
  const at = marks.findIndex(({ e }) => e.isConnected);
  if (at < 0) return;
  const { e: part, top } = marks[at];
  for (const { e, top: was } of marks.slice(at + 1)) {
    if (!e.isConnected || !scrolls(e)) continue;
    e.scrollTop += (part.getBoundingClientRect().top - e.getBoundingClientRect().top) - (top - was);
    // The box itself can get lower. Its last rows then move up into it, and the window makes up for that below.
    const under = part.getBoundingClientRect().bottom - e.getBoundingClientRect().bottom;
    if (under > 0) e.scrollTop += under;
  }
  const off = () => part.getBoundingClientRect().top - top;
  if (off()) window.scrollBy(0, off());
  // A page that ends too soon to scroll that far gets the room it lacks at its end, until the preview closes.
  const left = off();
  const main = part.closest(MAIN);
  if (left > 1 && main) {
    main.style.paddingBottom = `${Math.ceil(left + Math.max(0, window.innerHeight - main.parentElement.getBoundingClientRect().bottom))}px`;
    window.scrollBy(0, left);
  }
}

/**
 * A preview that opens or closes beside the page changes the width of the content and nothing else a reader sees (ADR
 * tapestry-explorer-finish/0011 Decision 2). `mark(pressed)` is called just before the change; once the page is drawn
 * again, the marked row is put back on the line it was on.
 */
export default function useStill(preview) {
  const marks = useRef(null);
  useLayoutEffect(() => {
    const held = marks.current;
    marks.current = null;
    const main = mainNow();
    if (main && main.style) main.style.paddingBottom = '';
    if (held) putBack(held);
  }, [preview]);
  return useCallback((pressed) => { marks.current = marksOf(pressed); }, []);
}
