import { Fragment } from 'react';
import { lockFollow } from '@tapestry/explorerSafety';
import { WORDS } from '@tapestry/explorerWords';
import { Runs, boldWords } from './ChangeFailure';
import { useFirmwareSafety } from './FirmwareSafetyContext';

/**
 * A lock sentence and what follows it (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 6; design
 * guide, "With safety on: the lock line" and "A lock that refuses"): the sentence, then explorerSafety.lockFollow's
 * parts. Those are CH340 when the change was sent while the page read safety off (`sentOff`), then for the owner the text
 * control CH330, which opens the account menu with focus on the switch (openSwitch), or for an admin CH331 as text.
 *
 * `sentence` is runs ({ text, bold, mono }: explorerSafety.lockSentence, explorerChange.fillRuns) or a string whose
 * **bold** marks stand as strong. The role comes from the safety context, so a place passes only the sentence, and
 * `sentOff` from a refusal's `lock` (useChange.js). A line on a page passes no `sentOff`. The root is inline, so the line
 * stands inside a panel's sentence or a caption, and CH330 follows on the sentence's line where it fits and falls under
 * it where it doesn't.
 */
export default function LockLine({ sentence, sentOff = false }) {
  const { role, openSwitch } = useFirmwareSafety();
  return (
    <span className="explorer-lock-line">
      {Array.isArray(sentence) ? <Runs of={sentence} /> : boldWords(sentence)}
      {lockFollow({ role, sentOff }, WORDS).map((part, i) => (
        <Fragment key={i}>
          {' '}
          {part.control
            ? <button type="button" className="explorer-text-control body-small" onClick={() => openSwitch()}>{part.control}</button>
            : <span>{part.text}</span>}
        </Fragment>
      ))}
    </span>
  );
}
