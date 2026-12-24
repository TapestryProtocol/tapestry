import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { alsoInsideLine, countHintParts, outlineRows } from '@tapestry/explorerSetsWorkspace';
import { Button } from './ds/Button';
import FailurePanel from './FailurePanel';
import Parts from './Parts';

/**
 * The tree card's outline (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decisions 5, 6, 7 and 8;
 * design guide, "A concept's sets workspace (A12.16)"). The superset's row, the no-set row, then the sets as the graph
 * nests them, from explorerSetsWorkspace.outlineRows. Each row: its disclosure triangle (CH408) on a set with sets
 * inside (the superset's own sets always show), and none while the filter holds text, since the filter then decides
 * what is open; its set button (pressed while selected; its accessible name ends with its count's sentence, CH405, and
 * its caption is its description); "Open {other}" under the name, for another concept's superset (CH406); its count;
 * and "∩" (CH407) on a set's row, an empty space of the same width on the superset's and the no-set rows, so every
 * count lines up. A set under several holders shows CH403; a loop row CH404, its sentence through aria-describedby.
 * Counts wait for every element: a still bar until then, X40 when the elements could not all be read. No row is a tab
 * stop of its own.
 *
 * The count's hint is the guide's hint: it opens on pointing at the set button or moving focus to it, stays open while
 * the pointer is over the button, "Open {other}" under it, or the hint, and Esc closes it. It opens clear of every box
 * that clips (the guide's "Term button and hint"): fixed in the window's frame, placed from the box of the column that
 * holds the button and "Open {other}", under it, or over it when the window has no room under it. It is placed after
 * every render while it is set (it may just have come in with the counts, or its row may have moved), and on every
 * scroll, resize and change of the outline's box's size, written straight onto it. Each time, it then asks whether
 * the middle of that column shows; where it doesn't, the hint doesn't open, or closes. A focused set's hint is only
 * hidden by a render's check, until the next frame: a browser may scroll a focused set into view after its focus event.
 * "Clear the filter" empties the box and moves focus to it, as the tables' does.
 *
 * It draws two parts of the tree card: the strip CH410 and the filter box, which stay, then the card's scroll box,
 * which holds the outline. The caller holds what is open, the filter text and the selection: `open` (a Set of places),
 * `onToggleOpen(place)`, `filter`, `onFilter(text)`, `showFilter`, `selection`, `onPress(row, event)`,
 * `onToggleSet(key)`, `tally` (null until the counts are in), `countState` (reading, in or failed), `conceptName`,
 * `link` (the trail's), and `linksFailed` with `onLinksRetry` for CH410. Each row names its place (`data-set-place`), and
 * `rowClass(row, selected)`, when given, adds a class to it: the drag's (SetDropTree, story concept-sets-workspace #5).
 */

const textOf = (ps) => ps.map((p) => p.text).join('');

/**
 * Whether the middle of a set's column still shows: inside the window and the outline's scroll box, and, where the
 * browser can say, not under something that stands over it, such as the top bar while the window scrolls under 1024 px.
 */
function rowShows(anchor, r) {
  const middle = (r.top + r.bottom) / 2;
  if (middle <= 0 || middle >= window.innerHeight) return false;
  const box = typeof anchor.closest === 'function' ? anchor.closest('.explorer-set-scroll') : null;
  if (box && typeof box.getBoundingClientRect === 'function') {
    const b = box.getBoundingClientRect();
    if (middle <= b.top || middle >= b.bottom) return false;
  }
  if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'function' && typeof anchor.contains === 'function') {
    const at = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    if (!at || !anchor.contains(at)) return false;
  }
  return true;
}

export default function SetOutline({
  index, open, onToggleOpen, filter, onFilter, showFilter, selection, onPress, onToggleSet, tally, countState,
  conceptName, link, linksFailed, onLinksRetry, rowClass = null,
}) {
  const id = useId();
  const [hint, setHint] = useState(null);
  const anchorRef = useRef(null);
  const hintRef = useRef(null);
  // The hint as last committed, whose column the anchor ref holds; and the set whose button holds focus.
  const shownRef = useRef(null);
  const focusRef = useRef(null);
  const filterRef = useRef(null);
  const rows = outlineRows(index, open, filter);
  const counted = countState === 'in' && tally;
  const nameOf = (r) => (r.kind === 'none' ? WORDS.CH402 : r.name || WORDS.X84);
  const isSelected = (r) => (r.kind === 'superset' ? selection.kind === 'superset'
    : r.kind === 'none' ? selection.kind === 'none'
      : selection.kind === 'sets' && selection.keys.includes(r.key));
  const countOf = (r) => (r.kind === 'superset' ? tally.all : r.kind === 'none' ? tally.none : tally.total(r.key));
  const noSets = !(index.kids.get(index.superset.tapestryKey) || []).length;

  // Esc closes an open hint wherever focus is, as the guide's hint does.
  useEffect(() => {
    if (hint === null || typeof document === 'undefined') return undefined;
    const onKey = (e) => { if (e && e.key === 'Escape') setHint(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hint]);

  // The hint's place in the window's frame, written straight onto it: under its anchor, or over it when the window has
  // no room under it, and inside the window's width. It is placed first, so it never stands over its own column while
  // the check reads that column's middle. Then the check: a set whose column's middle no longer shows takes its hint
  // with it, and only that hint, so a check made for one set never closes the next set's hint before React commits it.
  // `mayWait` is for the render's check: a focused set's hint is hidden instead, and the next frame decides, since a
  // browser may scroll a focused set into view after its focus event (WebKit does).
  const placeHint = useCallback((mayWait) => {
    const a = anchorRef.current;
    const place = shownRef.current;
    if (!a || place === null || typeof a.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    const r = a.getBoundingClientRect();
    // While the counts are read, a hint is set but not drawn: the check still runs.
    const h = hintRef.current;
    if (h && h.style) {
      const height = h.offsetHeight || 0;
      const width = h.offsetWidth || 0;
      const top = r.bottom + height <= window.innerHeight || r.top - height < 0 ? r.bottom : r.top - height;
      const left = Math.max(0, Math.min(r.left, window.innerWidth - width));
      h.style.top = `${top}px`;
      h.style.left = `${left}px`;
    }
    if (rowShows(a, r)) {
      if (h && h.style) h.style.visibility = '';
      return;
    }
    if (mayWait && focusRef.current === place && typeof window.requestAnimationFrame === 'function') {
      if (h && h.style) h.style.visibility = 'hidden';
      window.requestAnimationFrame(() => { if (shownRef.current === place) placeHint(false); });
      return;
    }
    setHint((cur) => (cur === place ? null : cur));
  }, []);
  // After every render while a hint is set, before the paint: it may just have mounted, the counts in under a resting
  // pointer or a focused button, or its row may have moved (a press, the links read, the strip CH410, the fold button).
  // Whether its set's column shows is asked here too, so a hint over a hidden column never paints.
  useLayoutEffect(() => {
    shownRef.current = hint;
    if (hint !== null) placeHint(true);
  });
  // While it is open, a scroll anywhere, a resize, or the outline's box changing size with nothing scrolled (the strip
  // CH410 coming in over it) places it again, or closes it once the middle of its set's column no longer shows.
  useEffect(() => {
    if (hint === null || typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const again = () => placeHint(false);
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
  }, [hint, placeHint]);
  const clearFilter = () => {
    onFilter('');
    if (filterRef.current) filterRef.current.focus();
  };

  return (
    <>
      {linksFailed || showFilter ? (
        <div className="explorer-set-pad">
          {linksFailed ? <FailurePanel strip title={WORDS.CH410} onTryAgain={onLinksRetry} /> : null}
          {showFilter ? (
            <span className="explorer-filter explorer-set-outline-filter">
              <label htmlFor={`${id}-filter`} className="body-small">{WORDS.X79[3]}</label>
              <input ref={filterRef} id={`${id}-filter`} className="explorer-input body-small" value={filter} onChange={(e) => onFilter(e.target.value)} />
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="explorer-set-scroll">
        <ul className="explorer-set-outline">
          {rows.map((r, i) => {
            const name = nameOf(r);
            const hintParts = counted ? countHintParts({ ...r, name }, tally, conceptName) : null;
            const sentence = hintParts ? textOf(hintParts) : null;
            const loopId = r.loop ? `${id}-loop-${i}` : undefined;
            const captionId = `${id}-caption-${i}`;
            const selected = isSelected(r);
            let caption = null;
            if (r.kind === 'superset') caption = WORDS.X183[1];
            else if (r.loop) caption = WORDS.CH404[0];
            else if (r.other) caption = <Parts of={parts(WORDS.CH406[0], { other: r.other.name || WORDS.X84 })} />;
            else if (r.alsoInside.length) caption = alsoInsideLine(r.alsoInside.map((n) => n || WORDS.X84));
            const describedBy = [caption ? captionId : null, loopId].filter(Boolean).join(' ') || undefined;
            return (
              <li
                key={r.place}
                data-set-place={r.place}
                className={['explorer-set-row', selected ? 'explorer-set-row-selected' : null, rowClass ? rowClass(r, selected) : null].filter(Boolean).join(' ')}
                style={{ '--set-level': r.level }}
              >
                {r.kind === 'set' && r.hasKids && !filter ? (
                  <button
                    type="button"
                    className="explorer-triangle explorer-set-triangle"
                    aria-expanded={r.isOpen}
                    aria-label={fill(r.isOpen ? WORDS.CH408[1] : WORDS.CH408[0], { set: name })}
                    onClick={() => onToggleOpen(r.place)}
                  >
                    <span className={r.isOpen ? 'explorer-triangle-shape explorer-triangle-open' : 'explorer-triangle-shape'} aria-hidden="true" />
                  </button>
                ) : <span className="explorer-triangle-space" aria-hidden="true" />}
                <span
                  ref={hint === r.place ? anchorRef : undefined}
                  className="explorer-set-name-col"
                  onMouseLeave={() => setHint((h) => (h === r.place ? null : h))}
                >
                  <button
                    type="button"
                    className="explorer-set-button"
                    aria-pressed={selected}
                    aria-label={sentence ? `${name}, ${sentence}` : name}
                    aria-describedby={describedBy}
                    onClick={(e) => onPress(r, e)}
                    onFocus={() => { focusRef.current = r.place; setHint(r.place); }}
                    onBlur={() => {
                      if (focusRef.current === r.place) focusRef.current = null;
                      setHint((h) => (h === r.place ? null : h));
                    }}
                    onMouseEnter={() => setHint(r.place)}
                    onKeyDown={(e) => { if (e && e.key === 'Escape') setHint(null); }}
                  >
                    <span className="explorer-set-row-name body-small">{name}</span>
                    {caption ? <span id={captionId} className="explorer-set-caption caption">{caption}</span> : null}
                  </button>
                  {r.other ? (
                    <Link className="explorer-set-open body-small" {...link({ concept: r.other.tapestryKey, tab: 'sets' }, { table: 'sets', name: r.other.name || WORDS.X84 })}>
                      {fill(WORDS.CH406[1], { other: r.other.name || WORDS.X84 })}
                    </Link>
                  ) : null}
                  {hint === r.place && hintParts ? (
                    <span
                      ref={hintRef}
                      role="tooltip"
                      className="explorer-set-hint body-small"
                    >
                      <Parts of={hintParts} />
                    </span>
                  ) : null}
                </span>
                <span className="explorer-set-count body-small">
                  {counted ? countOf(r).toLocaleString('en-US') : countState === 'failed' ? WORDS.X40[0] : <span className="explorer-bar explorer-set-count-bar" aria-hidden="true" />}
                </span>
                {r.kind === 'set' ? (
                  <button
                    type="button"
                    className="explorer-set-also"
                    aria-pressed={selected}
                    aria-label={fill(WORDS.CH407[1], { set: name })}
                    onClick={() => onToggleSet(r.key)}
                  >
                    {WORDS.CH407[0]}
                  </button>
                ) : <span className="explorer-set-also-space" aria-hidden="true" />}
                {loopId ? <span id={loopId} hidden>{fill(WORDS.CH404[1], { set: name })}</span> : null}
              </li>
            );
          })}
        </ul>
        {noSets && !filter ? <p className="body-small explorer-set-pad explorer-set-outline-note"><Parts of={parts(WORDS.CH409, { concept: conceptName })} /></p> : null}
        {filter && rows.length <= 2 ? (
          <div className="explorer-nothing">
            <p className="body-small">{fill(WORDS.X80, { thing: FILLS.setThing, text: filter })}</p>
            <span><Button variant="secondary" onClick={clearFilter}>{WORDS.B34}</Button></span>
          </div>
        ) : null}
      </div>
    </>
  );
}
