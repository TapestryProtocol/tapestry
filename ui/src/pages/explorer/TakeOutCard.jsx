import { useEffect, useId, useRef } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import { Runs } from './Runs';

/**
 * The confirm card of a take-out (story concept-sets-workspace #4; ADR concept-sets-workspace/0004 Decision 6; design
 * guide, "A concept's sets workspace (A12.16)" and "Confirm before a destructive change"), under the element's row:
 * the title CH426, which takes focus as the card opens; CH427 over a list of the other sets the element leaves and the
 * concept (explorerSetsWorkspace.takeOutRows); CH428 for the values that go with the concept's section
 * (explorerSetsWorkspace.valuesLine); CH429; then the filled button "Take {name} out of {set}" (CH430), which reads its
 * second form while the take-out goes, and the text control "Keep {name} in {set}". "Keep" or Esc closes the card and
 * sends nothing. `off` holds both buttons aria-disabled while the take-out goes. No red.
 *
 * markRuns reads a filled string's marks: **bold** and `mono`, as runs for Runs (a field's name stands in mono).
 */

export function markRuns(s) {
  const out = [];
  String(s).split('`').forEach((piece, i) => {
    if (i % 2 === 1) { if (piece) out.push({ text: piece, bold: false, mono: true }); return; }
    piece.split('**').forEach((text, j) => { if (text) out.push({ text, bold: j % 2 === 1, mono: false }); });
  });
  return out;
}

export default function TakeOutCard({ name, set, rows, values, going, off, onTake, onKeep }) {
  const titleId = useId();
  const titleRef = useRef(null);
  useEffect(() => {
    if (titleRef.current && typeof titleRef.current.focus === 'function') titleRef.current.focus();
  }, []);
  const v = { name, set };
  const onKeyDown = (e) => {
    if (!e || e.key !== 'Escape') return;
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
    if (!off) onKeep();
  };
  return (
    <div className="explorer-set-takeout" role="group" aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <p id={titleId} ref={titleRef} tabIndex={-1} className="explorer-set-takeout-title body">{fill(WORDS.CH426, v)}</p>
      {rows.length ? (
        <>
          <p className="body-small">{fill(WORDS.CH427[0], v)}</p>
          <ul className="explorer-confirm-list explorer-set-takeout-list body-small">
            {rows.map((r, i) => <li key={i}><Runs of={markRuns(r)} /></li>)}
          </ul>
        </>
      ) : null}
      {values ? <p className="body-small"><Runs of={markRuns(values)} /></p> : null}
      <p className="body-small">{WORDS.CH429}</p>
      <div className="explorer-confirm-actions explorer-set-takeout-actions">
        <Button variant="primary" type="button" aria-disabled={off || undefined} onClick={() => { if (!off) onTake(); }}>
          {fill(going ? WORDS.CH430[1] : WORDS.CH430[0], v)}
        </Button>
        <button type="button" className="explorer-text-control body-small" aria-disabled={off || undefined} onClick={() => { if (!off) onKeep(); }}>
          {fill(WORDS.CH430[2], v)}
        </button>
      </div>
    </div>
  );
}
