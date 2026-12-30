import { useId, useRef, useState } from 'react';
import { boxFollows, openBox, typeInBox } from '@tapestry/explorerTable';

/**
 * A table's filter box: the text typed, and each change of the table's view, which carries that text because the address
 * follows a write late (openBox in explorerTable.js). ExplorerTable runs one of its own. A page that draws the box and
 * the choices somewhere else runs it and hands it to the table, so both change one view (ADR tapestry-explorer-finish/0007
 * Decision 4).
 *
 *   id, input   the input's id and ref
 *   text        what the box shows
 *   typing      whether the address has still to catch up with it
 *   change(next)  writes the view with `next` and the box's text
 *   put(text)   the box's text alone, for a change that writes the filter itself
 *   type(text)  the box's text and the filter, back on page 1
 *   clear()     an empty filter, and focus in the box
 */
export default function useFilterBox({ view, onView, address }) {
  const id = useId();
  const input = useRef(null);
  // The box's own text. It takes the address's filter only when the address changes from outside.
  const [box, setBox] = useState(() => openBox(view.filter, address));
  const followed = boxFollows(box, view.filter, address);
  if (followed !== box) setBox(followed);

  const change = (next) => onView({ ...view, filter: box.text, ...next });
  const put = (text) => setBox((b) => typeInBox(b, text));
  const type = (text) => {
    put(text);
    change({ filter: text, page: 1 });
  };
  const clear = () => {
    type('');
    if (input.current) input.current.focus();
  };
  return { id, input, text: box.text, typing: box.text !== view.filter, change, put, type, clear };
}
