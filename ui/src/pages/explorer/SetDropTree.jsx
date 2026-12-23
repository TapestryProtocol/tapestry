import { useEffect, useRef, useState } from 'react';
import { altHeld, dragLine, dragLines, dragMuted, dropKind, edgeStep, outlineRows } from '@tapestry/explorerSetsWorkspace';
import Parts from './Parts';
import SetOutline from './SetOutline';
import { DRAG_TYPE } from './useSetDrag';

/**
 * The tree card's outline as the place an element's row is dropped (story concept-sets-workspace #5; ADR
 * concept-sets-workspace/0005 Decisions 2 and 4; design guide, "Drag and drop (story f)"): the drag line, then
 * SetOutline, which takes the rest of the props. `facts` are the drag's (explorerSetsWorkspace.dragFacts), or null with no
 * drag; then it is SetOutline with an empty status region over it.
 *
 * It alone holds whether {alt} is held and which row the pointer is over, so moving over the tree draws the tree again
 * and not the list. While a drag goes it listens on the document, since a browser sends dragover over the whole page and
 * goes on while the pointer rests: the line follows the key wherever the pointer is. A row takes a drop only where
 * explorerSetsWorkspace.dropKind says what it does, and never while the browser allows no copy (⌘ held on a Mac): the
 * drop effect is always "copy", the one that Chrome and Safari take on a Mac with ⌥ and without. A drag that isn't an
 * element's row, such as a link or a file, is left alone.
 *
 *   onDrop(kind, row)  a drop on a row that takes it: dropKind's word, and the row of outlineRows
 *   onEnd()            the drag is over: at a drop anywhere, or at a press, should the browser have missed the dragend
 *
 * The line's region is on the page, empty, before any drag, so a screen reader hears its first words. Every line the drag
 * could show stands hidden in the same grid cell, so the block has the tallest one's height from the start and the rows
 * don't move under the pointer, unless what a move can do changes during the drag (Amendment 1). Safari has its scrolling
 * near an edge turned off for drags, so there this does it, for the outline's scroll box and the window.
 */

const REST = { alt: false, place: null, copy: false };
const APPLE = /^Apple/;

/** The nearest box of `selector` around an event's target, which may be a text node or the document: neither has closest. */
function boxAt(e, selector) {
  const el = e.target.nodeType === 1 ? e.target : e.target.parentElement;
  return el ? el.closest(selector) : null;
}

/** Safari only: a step for the outline's scroll box, with the pointer over it, and for the window. */
function scrollNearEdge(e) {
  const box = boxAt(e, '.explorer-set-tree .explorer-set-scroll');
  if (box) {
    const { top, bottom } = box.getBoundingClientRect();
    box.scrollTop += edgeStep(e.clientY, top, bottom);
  }
  const step = edgeStep(e.clientY, 0, window.innerHeight);
  if (step) window.scrollBy(0, step);
}

export default function SetDropTree({ facts, onDrop, onEnd, ...outline }) {
  const dragging = facts !== null;
  const [at, setAt] = useState(REST);
  const rows = dragging ? outlineRows(outline.index, outline.open, outline.filter) : [];
  // What the latest render knows, for the listeners.
  const now = useRef(null);
  now.current = { facts, rows, onDrop, onEnd };

  useEffect(() => {
    if (!dragging) return undefined;
    const { vendor } = navigator;
    /** What an event of this drag says: the key, the row under the pointer, whether a copy is allowed, and the drop. */
    const read = (e) => {
      const el = boxAt(e, '[data-set-place]');
      const row = el ? now.current.rows.find((r) => r.place === el.getAttribute('data-set-place')) || null : null;
      const alt = altHeld(e, vendor);
      const copy = /copy/i.test(e.dataTransfer.effectAllowed);
      return { alt, row, copy, kind: row && copy ? dropKind(now.current.facts, row, alt) : null };
    };
    const ours = (e) => now.current.facts !== null && Array.from(e.dataTransfer.types).includes(DRAG_TYPE);
    const onDragOver = (e) => {
      if (!ours(e)) return;
      const { alt, row, copy, kind } = read(e);
      if (kind) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
      const place = row ? row.place : null;
      setAt((was) => (was.alt === alt && was.place === place && was.copy === copy ? was : { alt, place, copy }));
      if (APPLE.test(vendor)) scrollNearEdge(e);
    };
    const onDropped = (e) => {
      if (!ours(e)) return;
      const { row, kind } = read(e);
      const { onDrop: send, onEnd: finish } = now.current;
      finish();
      if (!kind) return;
      e.preventDefault();
      send(kind, row);
    };
    const onPress = () => now.current.onEnd();
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('drop', onDropped);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('drop', onDropped);
      document.removeEventListener('pointerdown', onPress);
      setAt(REST);
    };
  }, [dragging]);

  const over = rows.find((r) => r.place === at.place) || null;
  const rowClass = (row, selected) => {
    if (row.place === at.place && at.copy && dropKind(facts, row, at.alt)) return 'explorer-set-row-target';
    return dragMuted(facts, row, at.alt, selected) ? 'explorer-set-row-muted' : null;
  };
  return (
    <>
      <div className={dragging ? 'explorer-set-drag explorer-set-drag-on' : 'explorer-set-drag'}>
        <p role="status" className="body-small">
          {dragging ? <Parts of={dragLine(facts, at.alt, over !== null && over.kind === 'superset')} /> : null}
        </p>
        {dragging ? dragLines(facts).map((line, i) => (
          <p key={i} aria-hidden="true" className="body-small explorer-set-drag-room"><Parts of={line} /></p>
        )) : null}
      </div>
      <SetOutline {...outline} rowClass={dragging ? rowClass : null} />
    </>
  );
}
