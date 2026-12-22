import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * The hint of a set tag in the sets workspace's list (story concept-sets-workspace #4; ADR concept-sets-workspace/0004
 * Decision 8): the guide's hint ("Term button and hint"), as the count's hint in SetOutline is. It opens on pointing at
 * the tag's name or moving focus to it, stays open while the pointer is over the tag or the hint, and Esc closes it.
 * It opens clear of every box that clips: fixed in the window's frame, placed from the tag's box, under it, or over it
 * when the window has no room under it. It is placed after every render while it is open, and on every scroll, resize
 * and change of the list's scroll box's size, written straight onto it. Each time, it then asks whether the middle of
 * the tag shows, inside the window and the list's scroll box and not under something that stands over it; where it
 * doesn't, the hint doesn't open, or closes. A focused tag's hint is only hidden by a render's check, until the next
 * frame: a browser may scroll a focused tag into view after its focus event.
 *
 * This follows SetOutline.jsx's count hint rule for rule; the two copies are to be merged later (ADR 0004,
 * Consequences). One hint is open at a time: `bind(id)` gives a tag's { open, anchorRef, hintRef, onMouseEnter,
 * onMouseLeave, onFocus, onBlur, onKeyDown }. The anchor is the tag's box, which holds the hint, so the pointer may move
 * onto the hint; the pointer and focus handlers go on the tag's name.
 */

function tagShows(anchor, r) {
  const middle = (r.top + r.bottom) / 2;
  if (middle <= 0 || middle >= window.innerHeight) return false;
  const box = typeof anchor.closest === 'function' ? anchor.closest('.explorer-set-scroll') : null;
  if (box && typeof box.getBoundingClientRect === 'function') {
    const b = box.getBoundingClientRect();
    if (middle <= b.top || middle >= b.bottom) return false;
  }
  if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'function' && typeof anchor.contains === 'function') {
    const at = document.elementFromPoint((r.left + r.right) / 2, middle);
    if (!at || !anchor.contains(at)) return false;
  }
  return true;
}

export default function useTagHint() {
  const [hint, setHint] = useState(null);
  const anchorRef = useRef(null);
  const hintRef = useRef(null);
  // The hint as last committed, whose tag the anchor ref holds; and the tag whose name holds focus.
  const shownRef = useRef(null);
  const focusRef = useRef(null);

  // Esc closes an open hint wherever focus is.
  useEffect(() => {
    if (hint === null || typeof document === 'undefined') return undefined;
    const onKey = (e) => { if (e && e.key === 'Escape') setHint(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hint]);

  // Placed first, so it never stands over its own tag while the check reads the tag's middle; then the check, which
  // takes only this tag's hint with it.
  const place = useCallback((mayWait) => {
    const a = anchorRef.current;
    const id = shownRef.current;
    if (!a || id === null || typeof a.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    const r = a.getBoundingClientRect();
    const h = hintRef.current;
    if (h && h.style) {
      const height = h.offsetHeight || 0;
      const width = h.offsetWidth || 0;
      const top = r.bottom + height <= window.innerHeight || r.top - height < 0 ? r.bottom : r.top - height;
      const left = Math.max(0, Math.min(r.left, window.innerWidth - width));
      h.style.top = `${top}px`;
      h.style.left = `${left}px`;
    }
    if (tagShows(a, r)) {
      if (h && h.style) h.style.visibility = '';
      return;
    }
    if (mayWait && focusRef.current === id && typeof window.requestAnimationFrame === 'function') {
      if (h && h.style) h.style.visibility = 'hidden';
      window.requestAnimationFrame(() => { if (shownRef.current === id) place(false); });
      return;
    }
    setHint((cur) => (cur === id ? null : cur));
  }, []);
  useLayoutEffect(() => {
    shownRef.current = hint;
    if (hint !== null) place(true);
  });
  useEffect(() => {
    if (hint === null || typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const again = () => place(false);
    document.addEventListener('scroll', again, true);
    window.addEventListener('resize', again);
    const a = anchorRef.current;
    const box = a && typeof a.closest === 'function' ? a.closest('.explorer-set-scroll') : null;
    const watch = box && typeof ResizeObserver === 'function' ? new ResizeObserver(again) : null;
    if (watch) watch.observe(box);
    return () => {
      document.removeEventListener('scroll', again, true);
      window.removeEventListener('resize', again);
      if (watch) watch.disconnect();
    };
  }, [hint, place]);

  const bind = (id) => ({
    open: hint === id,
    anchorRef: hint === id ? anchorRef : undefined,
    hintRef,
    onMouseEnter: () => setHint(id),
    onMouseLeave: () => setHint((h) => (h === id ? null : h)),
    onFocus: () => { focusRef.current = id; setHint(id); },
    onBlur: () => {
      if (focusRef.current === id) focusRef.current = null;
      setHint((h) => (h === id ? null : h));
    },
    onKeyDown: (e) => { if (e && e.key === 'Escape') setHint(null); },
  });
  return { bind };
}
