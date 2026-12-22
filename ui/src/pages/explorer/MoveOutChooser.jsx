import { useEffect, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { moveChoices } from '@tapestry/explorerSetsWorkspace';
import { ChooserCard, ChooserFrame } from './Chooser';
import { boldWords } from './ChangeFailure';
import { FAILED, IN, READING, readPageResult } from './readAll';

/**
 * "Move out of {set}…" on an element's row of the sets workspace, or "Move into a set…" from the superset (story
 * concept-sets-workspace #4; ADR concept-sets-workspace/0004 Decision 5): the shared chooser's button, its accessible
 * name CH127, and its card. Opening it reads graph list-element-moves { node } once: CH424's first form while it reads,
 * its third with "Try again" when the read fails, then the sets the move can go to (explorerSetsWorkspace.moveChoices):
 * the superset first with "superset" (X183) under its name, then A to Z, less the set it leaves, captioned CH424's
 * second form, and CH425 when the filter keeps none. A row the graph refuses closes the card and hands its code (and the
 * author of an author's claim) to onRefused, for the move's panel. A choice closes the card and hands the set to
 * onChoose, which sends the move at once. `off` and `buttonRef` as AddToSetChooser's.
 */

const MOVES = '/api/tapestry/graph/list-element-moves';
const NOTHING = () => {};
const nameOf = (r) => r.name || WORDS.X84;

/** The author of the refused row for `from`, as list-element-moves names it, else null. */
function authorOf(data, conceptKey, from) {
  const entry = data && Array.isArray(data.concepts) ? data.concepts.find((c) => c && c.concept === conceptKey) : null;
  const row = entry && Array.isArray(entry.moves) ? entry.moves.find((m) => m && m.from === from) : null;
  return row && typeof row.author === 'string' ? row.author : null;
}

function MoveCard({ node, from, fromName, name, conceptKey, conceptName, onChoose, onRefused, onClose, onReadStatus }) {
  const [read, setRead] = useState({ state: READING, data: null });
  const [run, setRun] = useState(1);
  useEffect(() => {
    let live = true;
    setRead({ state: READING, data: null });
    (async () => {
      const res = await readPageResult(MOVES, { node }, null);
      if (!live) return;
      if (res.refused) { onClose(); onReadStatus(res.refused); return; }
      setRead(res.data ? { state: IN, data: res.data } : { state: FAILED, data: null });
    })();
    return () => { live = false; };
  }, [node, run]); // eslint-disable-line react-hooks/exhaustive-deps
  const choices = read.state === IN ? moveChoices(read.data, conceptKey, from) : null;
  const refused = choices ? choices.refused : null;
  useEffect(() => {
    if (!refused) return;
    onClose();
    onRefused(refused, authorOf(read.data, conceptKey, from));
  }, [refused]); // eslint-disable-line react-hooks/exhaustive-deps
  if (refused) return null;
  return (
    <ChooserCard
      state={read.state}
      rows={choices ? choices.rows : []}
      rowName={nameOf}
      rowNote={(r) => (r.superset ? <span className="caption">{WORDS.X183[1]}</span> : null)}
      caption={boldWords(fill(WORDS.CH424[1], { name, concept: conceptName, set: fromName }))}
      nothingCaption={(words) => fill(WORDS.CH425, { words })}
      readingCaption={fill(WORDS.CH424[0], { name })}
      failedTitle={fill(WORDS.CH424[2], { name })}
      onTryAgain={() => setRun((n) => n + 1)}
      onChoose={(r) => { onClose(); onChoose({ tapestryKey: r.tapestryKey, name: nameOf(r) }); }}
      onClose={onClose}
    />
  );
}

export default function MoveOutChooser({ node, name, from, fromName, label, conceptKey, conceptName, off = false, onChoose, onRefused, onReadStatus, buttonRef }) {
  const props = { 'aria-label': fill(WORDS.CH127, { name, set: fromName }), ref: buttonRef };
  if (off) Object.assign(props, { 'aria-disabled': true, onClick: NOTHING });
  return (
    <ChooserFrame
      label={label}
      buttonProps={props}
      card={(close) => (
        <MoveCard
          node={node}
          from={from}
          fromName={fromName}
          name={name}
          conceptKey={conceptKey}
          conceptName={conceptName}
          onChoose={onChoose}
          onRefused={onRefused}
          onClose={close}
          onReadStatus={onReadStatus}
        />
      )}
    />
  );
}
