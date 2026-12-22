import { WORDS, fill } from '@tapestry/explorerWords';
import { runsOf } from '@tapestry/explorerSetsWorkspace';
import { ChooserCard, ChooserFrame } from './Chooser';
import { IN } from './readAll';
import { Runs } from './Runs';

/**
 * "Add to a set…" on an element's row of the sets workspace (story concept-sets-workspace #4; ADR
 * concept-sets-workspace/0004 Decision 5): the shared chooser's button, its accessible name CH420's second form, and its
 * card over `choices` (explorerSetsWorkspace.addChoices: the concept's own sets that don't hold the element directly,
 * A to Z), captioned CH423 with the name as written, and CH425 when the filter keeps none. A choice closes the card, with focus back on the
 * button, and hands the set to onChoose, which sends the add at once. `off` holds the button aria-disabled while a
 * change goes: a press opens nothing and focus stays on it. `buttonRef` is the button's ref, for focus after a change.
 */

const NOTHING = () => {};
const nameOf = (r) => r.name || WORDS.X84;

export default function AddToSetChooser({ name, choices, conceptName, off = false, onChoose, buttonRef }) {
  const props = { 'aria-label': fill(WORDS.CH420[1], { name }), ref: buttonRef };
  if (off) Object.assign(props, { 'aria-disabled': true, onClick: NOTHING });
  return (
    <ChooserFrame
      label={WORDS.CH420[0]}
      buttonProps={props}
      card={(close) => (
        <ChooserCard
          state={IN}
          rows={choices}
          rowName={nameOf}
          caption={<Runs of={runsOf(WORDS.CH423, { concept: conceptName, name })} />}
          nothingCaption={(words) => fill(WORDS.CH425, { words })}
          onChoose={(r) => { close(); onChoose({ tapestryKey: r.tapestryKey, name: nameOf(r) }); }}
          onClose={close}
        />
      )}
    />
  );
}
