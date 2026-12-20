import { useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { cellCheck } from '@tapestry/explorerConcept';
import { linesOf, markOf, reasonsOf, sentenceOf } from '@tapestry/explorerWord';
import Mark from './Mark';
import { Reason, Sentence } from './ValidationNodes';

/**
 * A cell of the Elements table's marks column (tapestry-explorer-read #7; ADR tapestry-explorer-read/0007 Decision 4;
 * design guide B7 and The three marks). The check it shows is cellCheck's over the element's entry from graph
 * check-elements, and its reasons are reasonsOf's with that entry as the answer, so the cell reads what the word page's
 * row reads for this concept.
 *
 *   not answered yet    "Checking…" (X104), plain text, no pill; after a failure "No mark" (X39)
 *   no mark             an entry that is no element, or holds no check of this concept: "No mark"
 *   Passes              the mark alone
 *   Could not be checked  the mark, its reason and its line
 *   Fails               the mark and its first reason, with no line; with more, X106 as a text button. Pressed, every
 *                       reason with its line where linesOf puts it, and the button reads "Show less" (X70). Which cells
 *                       are open is the page's own state, as MoreList's is
 *
 * A reason renders through ValidationNodes.jsx's Reason, so RS8 carries "Show details" as on the word page.
 *
 * Props: entry (the answer's entry, or null when it held none), answered (whether the key has an answer), checking
 * (whether the marks are still being worked out), conceptKey (the table's concept).
 *
 * The Nodes table's marks column (story tapestry-explorer-validation/1; ADR tapestry-explorer-validation/0001 Decision 4)
 * comes in a second way: `cell`, explorerNodeMarks.js's nodeCell, { mark, reasons, lines } or null (no mark), drawn as a
 * check is. A caller that passes `cell` passes no entry or conceptKey.
 */
export default function MarkCell({ entry, answered, checking, conceptKey, cell }) {
  const [open, setOpen] = useState(false);
  if (!answered) return <span>{checking ? WORDS.X104[0] : WORDS.X39}</span>;
  let mark;
  let reasons;
  let lines;
  if (cell !== undefined) {
    if (!cell) return <span>{WORDS.X39}</span>;
    ({ mark, reasons, lines } = cell);
    if (mark === 'passes') return <Mark mark={mark} />;
  } else {
    const check = entry && entry.element === true ? cellCheck(entry.checks, conceptKey) : null;
    mark = markOf(check);
    if (!mark) return <span>{WORDS.X39}</span>;
    if (mark === 'passes') return <Mark mark={mark} />;
    reasons = reasonsOf(check, entry, WORDS);
    lines = linesOf(reasons);
  }
  const every = mark === 'unchecked' || open;
  const more = mark === 'fails' ? reasons.length - 1 : 0;
  let toggle = null;
  if (more > 0) toggle = open ? WORDS.X70[1] : more === 1 ? WORDS.X106[0] : fill(WORDS.X106[1], { n: more.toLocaleString('en-US') });
  return (
    <div className="explorer-mark-cell">
      <Mark mark={mark} />
      {(every ? reasons : reasons.slice(0, 1)).map((r, i) => (
        <div key={i} className="explorer-reason">
          <Reason reason={r} />
          {every && lines[i] && <p className="body-small"><Sentence of={sentenceOf({ id: lines[i], fills: {} }, WORDS)} /></p>}
        </div>
      ))}
      {toggle && (
        <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
          {toggle}
        </button>
      )}
    </div>
  );
}
