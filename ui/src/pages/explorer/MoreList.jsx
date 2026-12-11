import { useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { moreWords } from '@tapestry/explorerConcept';

/**
 * A list of names in a table cell (ADR tapestry-explorer-read/0003 Decision 8): the first two names, then "and {n} more"
 * (X82) as a text button. A press shows every name, and the button then reads "Show less" (X70). Which cells are open
 * is the page's own state and stays out of the address. Each name stands as plain text; a name the read could not
 * give reads X84. The names come in the read's order, and moreWords gives the words, so the cell reads what its sort
 * compares. Past two names the table gives the cell the Table card's control padding, through its column's
 * control(row), and the names take the button's own side padding on each line, so the names and the button's words
 * both start 16 px from the edge of the cell.
 */
export default function MoreList({ names }) {
  const [open, setOpen] = useState(false);
  const list = names || [];
  const rest = list.length - 2;
  if (rest <= 0) return <span>{moreWords(list, WORDS)}</span>;
  return (
    <span className="explorer-more">
      <span className="explorer-more-names">{open ? list.map((name) => moreWords([name], WORDS)).join(', ') : moreWords(list.slice(0, 2), WORDS)}</span>
      {' '}
      <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? WORDS.X70[1] : fill(WORDS.X82, { n: rest.toLocaleString('en-US') })}
      </button>
    </span>
  );
}
