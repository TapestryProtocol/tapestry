import { createContext, useContext, useState } from 'react';
import { lockSentence } from '@tapestry/explorerSafety';
import { FINDINGS, WORDS, fill, within } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import BrokenEnds from './BrokenEnds';
import LockLine from './LockLine';
import { Runs, boldWords } from './Runs';

/**
 * What a change that did not happen shows (story tapestry-explorer-change #4, AC5 and AC7; ADR
 * tapestry-explorer-change/0004 Decisions 7 and 8): the failure panel's look, inside the form, with the role alert.
 *
 *   fields     "Not saved" (CH43), then CH44 for a new element with the count (CH44one for one), then each problem that
 *              stands under no input, by its line. `fieldsWords` [many, one] replaces CH44's, such as CH73 for an add
 *              (story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005 Decision 6)
 *   held       CH43, then CH47 with the concept
 *   unreached  CH506, then CH52 and "Reload" (CH507), which reloads the page without sending a write
 *   broken     a refusal broken-end, whatever `sentence` says: what the change would have broken, rule by rule, each node
 *              by name with its link (ADR fibercode-v2/0001)
 *   refused    CH43, then CH54 and "Show the technical details" (CH53), which opens the refusal's code alone
 *
 * No panel shows the operation's own message, a design number or a command name: answerOf never hands them on.
 * ProblemLines and TechnicalDetails are the pieces a form puts under an input with a problem.
 *
 * `title` (default CH43) heads the panel, its bold marks as strong, such as CH69 when the offer under a required
 * Description is refused; ProblemLines' `tail` ends its last line (story tapestry-explorer-change #6; ADR
 * tapestry-explorer-change/0006 Decisions 6 and 7).
 *
 * Story tapestry-explorer-change #8 (ADR tapestry-explorer-change/0008 Decision 9): `title` may be runs, such as CH94
 * with its type in mono, and `sentence`, when given, stands in the panel's sentence's place with nothing after it, such
 * as CH90 when the node chosen as the other end is no longer in the graph. `children` stand at the panel's end, such as
 * the chooser a refused move keeps so the reader can choose another node (review 1, Blocking 3).
 *
 * The form of a new concept gives `sentence` with a `refused` answer, so it takes CH54's place and drops the CH53 disclosure, such as
 * CH156 for key-in-use (story tapestry-explorer-change #15; ADR
 * tapestry-explorer-change/0015 Decision 9).
 *
 * `ways`, the controls a panel with words of its own offers, stand in a row under its sentence, such as "Open the other
 * {name}" (CH234); `titleRef` makes the title take focus (story tapestry-explorer-change #19; ADR
 * tapestry-explorer-change/0019 Decisions 8 and 10).
 *
 * `action` (a node, default null) stands after the sentence, such as CH291 when a concept was deleted after its rename
 * form opened; a given `sentence` may be a node, such as one with a key in mono (story tapestry-explorer-change #11; ADR
 * tapestry-explorer-change/0011 Decision 6).
 * `onSaveAnyway`, given with a `fields` answer, draws "Save anyway" (CH46) as a secondary button at the panel's end, as
 * FieldProblems.dc.html draws it: the edit of a word's fields resends its change with tolerate (story
 * tapestry-explorer-change #20; ADR tapestry-explorer-change/0020 Decision 8).
 * `off` holds "Try again" aria-disabled while the call it sent is out, so a reader hears that it is going and focus stays
 * on it (story tapestry-explorer-change #10, review 1); the caller still ignores the press. Off by default.
 *
 * A firmware lock (story firmware-safety-switch #3, review round 1; ADR firmware-safety-switch/0003 § 5's table): a
 * refusal useChange marked with `lock` for firmware-node or firmware-concept, given no `sentence`, takes CH339 in a
 * LockLine in CH54's place, filled with `name` and `concept`, with CH340 when `lock.sentOff`; no CH53 and no "Try again".
 */

export { Runs, boldWords };

export function defaultReload() {
  if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function') {
    window.location.reload();
  }
}

export const ReloadContext = createContext(defaultReload);

export function useReload(onReload) {
  const fromContext = useContext(ReloadContext);
  return typeof onReload === 'function' ? onReload : fromContext;
}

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

// The codes ADR firmware-safety-switch/0003 § 5's table gives ChangeFailure: CH339's two forms.
const LOCKS = ['firmware-node', 'firmware-concept'];

export default function ChangeFailure({ answer, concept, name, count, panelLines, onTryAgain, onReload = null, fieldsWords = null, title = WORDS.CH43, sentence: given = null, action = null, ways = null, titleRef = null, children = null, onSaveAnyway = null, off = false, dryRun = false }) {
  const reload = useReload(onReload);
  if (!answer) return null;
  let effectiveTitle = title;
  let sentence = null;
  let more = null;
  if (answer.kind === 'unknown') {
    effectiveTitle = 'Outcome unknown';
    sentence = answer.message || 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';
    more = <TechnicalDetails detail={answer.code || 'outcome-unknown'} />;
  } else if (answer.kind === 'unreached') {
    if (dryRun) {
      sentence = WORDS.CH509;
      more = ways && ways.length ? null : (onTryAgain ? <Button variant="secondary" type="button" aria-disabled={off || undefined} onClick={onTryAgain}>{WORDS.X33}</Button> : null);
    } else {
      effectiveTitle = WORDS.CH506;
      sentence = WORDS.CH52[0];
      more = ways && ways.length ? null : <Button variant="secondary" type="button" onClick={reload}>{WORDS.CH507}</Button>;
    }
  } else if (answer.code === 'broken-end') {
    const ends = answer.brokenEnds || [];
    sentence = ends.length
      ? FINDINGS.refused[new Set(ends.map((e) => e.rule)).size === 1 ? 0 : 1]
      : FINDINGS.refusedMissing;
    more = <BrokenEnds ends={ends} />;
  } else if (given !== null) {
    sentence = given;
  } else if (answer.kind === 'fields') {
    const [many, one] = fieldsWords || [WORDS.CH44[1], WORDS.CH44one];
    const template = count === 1 ? one : many;
    sentence = boldWords(fill(template, { n: count, concept, name }));
    more = <ProblemLines lines={panelLines} />;
  } else if (answer.kind === 'held') {
    sentence = boldWords(fill(WORDS.CH47[0], { concept }));
  } else if (answer.lock && LOCKS.includes(answer.lock.code)) {
    sentence = <LockLine sentence={lockSentence(answer.lock.code, null, { name, concept }, WORDS)} sentOff={answer.lock.sentOff} />;
  } else {
    sentence = WORDS.CH54;
    more = <TechnicalDetails detail={answer.code || 'unknown'} />;
  }
  return (
    <div role="alert" className="explorer-failure explorer-change-failure">
      <p className="explorer-failure-title body" ref={titleRef} tabIndex={titleRef ? -1 : undefined}>{Array.isArray(effectiveTitle) ? <Runs of={effectiveTitle} /> : boldWords(effectiveTitle)}</p>
      <p className="body-small">{sentence}</p>
      {action}
      {more}
      {ways && ways.length ? <div className="explorer-failure-actions">{ways}</div> : null}
      {onSaveAnyway && answer.kind === 'fields' ? <div><Button variant="secondary" type="button" onClick={onSaveAnyway}>{WORDS.CH46}</Button></div> : null}
      {children}
    </div>
  );
}
