import { useState } from 'react';
import { WORDS, fill, within } from '@tapestry/explorerWords';
import { Button } from './ds/Button';

/**
 * What a change that did not happen shows (story tapestry-explorer-change #4, AC5 and AC7; ADR
 * tapestry-explorer-change/0004 Decisions 7 and 8): the failure panel's look, inside the form, with the role alert.
 *
 *   fields     "Not saved" (CH43), then CH44 for a new element with the count (CH44one for one), then each problem that
 *              stands under no input, by its line. `fieldsWords` [many, one] replaces CH44's, such as CH73 for an add
 *              (story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005 Decision 6)
 *   held       CH43, then CH47 with the concept
 *   unreached  CH43, then CH52 and "Try again" (X33), which sends the same change again
 *   refused    CH43, then CH54 and "Show the technical details" (CH53), which opens the refusal's code alone
 *
 * No panel shows the operation's own message, a design number or a command name: answerOf never hands them on.
 * ProblemLines and TechnicalDetails are the pieces a form puts under an input with a problem.
 *
 * `title` (default CH43) heads the panel, its bold marks as strong, such as CH69 when the offer under a required
 * Description is refused; ProblemLines' `tail` ends its last line (story tapestry-explorer-change #6; ADR
 * tapestry-explorer-change/0006 Decisions 6 and 7).
 *
 * `sentence` (default null), given with a `refused` answer, takes CH54's place and drops the CH53 disclosure, such as
 * CH156 for key-in-use in the form of a new concept (story tapestry-explorer-change #15; ADR
 * tapestry-explorer-change/0015 Decision 9).
 */

/** A string's words with its bold marks as strong, nothing filled: a line built by rule may hold any text. */
export const boldWords = (s) => String(s).split('**').map((text, i) => (i % 2 === 1 ? <strong key={i}>{text}</strong> : <span key={i}>{text}</span>));

/** "Show the technical details" (CH53): opens `detail` in mono, and reads "Hide the technical details" while open. */
export function TechnicalDetails({ detail }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? WORDS.CH53[1] : WORDS.CH53[0]}
      </button>
      {open ? <code className="mono explorer-change-code">{detail}</code> : null}
    </>
  );
}

/**
 * The lines of one place's problems: each "Needs a change: …" (CH45, its words built by explorerChange.problemLine),
 * and for a problem the Explorer has no rule for, "Show the technical details" with its keyword and field. `id` names
 * the lines for the input's aria-describedby.
 */
export function ProblemLines({ id, lines, tail = null }) {
  if (!lines || !lines.length) return null;
  return (
    <div id={id} className="explorer-problems">
      {lines.map(({ problem, line }, i) => (
        <p key={i} className="explorer-problem body-small">
          {boldWords(within(WORDS.CH45, 'what the JSON Schema requires', line.line))}
          {line.known ? null : <> <TechnicalDetails detail={`${problem.keyword || 'no keyword'} ${problem.field || problem.path || ''}`.trim()} /></>}
          {tail && i === lines.length - 1 ? <> {tail}</> : null}
        </p>
      ))}
    </div>
  );
}

export default function ChangeFailure({ answer, concept, name, count, panelLines, onTryAgain, fieldsWords = null, title = WORDS.CH43, sentence: given = null }) {
  if (!answer) return null;
  let sentence = null;
  let more = null;
  if (answer.kind === 'fields') {
    const [many, one] = fieldsWords || [WORDS.CH44[1], WORDS.CH44one];
    const template = count === 1 ? one : many;
    sentence = boldWords(fill(template, { n: count, concept, name }));
    more = <ProblemLines lines={panelLines} />;
  } else if (answer.kind === 'held') {
    sentence = boldWords(fill(WORDS.CH47[0], { concept }));
  } else if (answer.kind === 'unreached') {
    sentence = WORDS.CH52[0];
    more = <Button variant="secondary" type="button" onClick={onTryAgain}>{WORDS.X33}</Button>;
  } else if (given !== null) {
    sentence = given;
  } else {
    sentence = WORDS.CH54;
    more = <TechnicalDetails detail={answer.code || 'unknown'} />;
  }
  return (
    <div role="alert" className="explorer-failure explorer-change-failure">
      <p className="explorer-failure-title body">{boldWords(title)}</p>
      <p className="body-small">{sentence}</p>
      {more}
    </div>
  );
}
