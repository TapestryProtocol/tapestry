import { useEffect, useRef, useState } from 'react';
import { canDrag, dragFacts } from '@tapestry/explorerSetsWorkspace';
import { FAILED, IN, READING, readPageResult } from './readAll';

/**
 * The sets workspace's drag (story concept-sets-workspace #5; ADR concept-sets-workspace/0005 Decisions 1, 2 and 6):
 * which element is dragged, and the one read of where it can move.
 *
 *   dragProps(element)  what makes an element's row draggable, for .explorer-set-list-row; {} where no drop could work
 *                       (explorerSetsWorkspace.canDrag) and while `off`. As a press begins, the row's `draggable` is set
 *                       by where it landed: a press on a control or in an open chooser drags nothing, so text can still
 *                       be selected there
 *   element, facts      the element dragged, from the latest rows, and explorerSetsWorkspace.dragFacts for it; null with
 *                       no drag
 *   end()               ends the drag
 *
 * The drag carries the element's key under a type of its own (DRAG_TYPE) and no text. It allows a copy and a move, so
 * that {alt} can narrow it. Nothing on the page changes inside dragstart, where a change can end the drag in Safari:
 * the drag shows a timer later. list-element-moves is read once, as the drag starts, and only when the drag could
 * move the element; an answer for a drag that has ended is dropped. A drag that starts locked asks nothing, so should
 * a reread lift the lock, where the element can move counts as not known. The drag ends at the row's own dragend,
 * which it hears even after it has left the page, and when the element is gone from the rows.
 */

export const DRAG_TYPE = 'application/x-tapestry-element';
const MOVES = '/api/tapestry/graph/list-element-moves';
const CONTROLS = 'button, input, .explorer-chooser';

const onPointerDown = (e) => { e.currentTarget.draggable = !e.target.closest(CONTROLS); };

export default function useSetDrag({ rows, selection, ctx, off, onReadStatus }) {
  // One drag is one { key, asked }: `held` from its dragstart to its end, `drag` once the page may show it. asked: its
  // list-element-moves was sent.
  const held = useRef(null);
  const [drag, setDrag] = useState(null);
  const [answer, setAnswer] = useState(null);

  const end = (one = held.current) => {
    if (held.current !== one) return;
    held.current = null;
    setDrag(null);
    setAnswer(null);
  };

  const start = (e, element) => {
    // Text selected in the row drags as text.
    if (e.target !== e.currentTarget) return;
    const one = { key: element.tapestryKey, asked: dragFacts(element, selection, ctx, null).mode === 'move' };
    held.current = one;
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData(DRAG_TYPE, one.key);
    e.currentTarget.addEventListener('dragend', () => end(one), { once: true });
    setTimeout(() => { if (held.current === one) setDrag(one); }, 0);
    if (!one.asked) return;
    readPageResult(MOVES, { node: one.key }, null).then((res) => {
      if (held.current !== one) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      setAnswer({ of: one, state: res.data ? IN : FAILED, data: res.data || null });
    });
  };

  const element = drag ? rows.find((r) => r.tapestryKey === drag.key) || null : null;
  const gone = drag !== null && element === null;
  useEffect(() => { if (gone) end(); }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps

  const read = answer && answer.of === drag ? answer : { state: drag && drag.asked ? READING : FAILED, data: null };
  return {
    element,
    facts: element ? dragFacts(element, selection, ctx, read) : null,
    end: () => end(),
    dragProps: (e) => (off || !canDrag(e, selection, ctx) ? {} : { draggable: true, onPointerDown, onDragStart: (ev) => start(ev, e) }),
  };
}
