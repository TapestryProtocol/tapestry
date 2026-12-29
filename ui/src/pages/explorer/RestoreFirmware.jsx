import { WORDS } from '@tapestry/explorerWords';
import ChangeFailure, { Runs } from './ChangeFailure';
import { Button } from './ds/Button';
import { Card } from './ds/Card';

/**
 * "Restore firmware's version…" and its confirm (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 4a;
 * design guide, 'Story 4: "Restore firmware's version"'). The state is useRestoreFirmware's.
 *
 *   RestoreControl  CH348, a text control in the word's title row before "Delete {name}…", reading as open while its
 *                   card is
 *   RestoreCard     the confirm card's look, under the title row: the h2 CH349 (focused), CH350, then restoreCard's
 *                   lines (CH357, CH358), the filled "Restore {name}" (CH351, "Restoring {name}…" while it goes, when
 *                   both buttons are disabled) and "Keep this version" (CH352). Esc keeps. Refused or not reached,
 *                   ChangeFailure stands in its place, titled CH43. No red but that panel.
 */

export function RestoreControl({ open, onPress, controlRef }) {
  return (
    <button
      ref={controlRef}
      type="button"
      className={`explorer-text-control body-small explorer-restore-control${open ? ' explorer-control-open' : ''}`}
      aria-expanded={open}
      onClick={onPress}
    >
      {WORDS.CH348}
    </button>
  );
}

export default function RestoreCard({ name, card, phase, failure, titleRef, placeRef, onRestore, onKeep, onTryAgain, onReload = null }) {
  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onKeep();
  };
  if (phase === 'failed' && failure) {
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <ChangeFailure answer={failure} name={name} onTryAgain={onTryAgain} onReload={onReload} />
      </div>
    );
  }
  const sending = phase === 'sending';
  return (
    <Card className="explorer-confirm-card" onKeyDown={sending ? undefined : onKeyDown}>
      <h2 ref={titleRef} tabIndex={-1} className="h4">{card.title}</h2>
      <p className="body-small">{card.sentence}</p>
      {card.lines.map((runs, i) => <p key={i} className="body-small"><Runs of={runs} /></p>)}
      <div className="explorer-confirm-actions">
        <Button type="button" disabled={sending} onClick={() => { onRestore(); }}>{sending ? card.confirm[1] : card.confirm[0]}</Button>
        <button type="button" className="explorer-text-control body-small" disabled={sending} onClick={onKeep}>{card.keep}</button>
      </div>
    </Card>
  );
}
