import { useId } from 'react';
import { ChooserCard, ChooserFrame } from './Chooser';

/**
 * A labelled choice in the card that places a word in a concept (story tapestry-explorer-change #19; ADR
 * tapestry-explorer-change/0019 Decision 6): its label, then a secondary button reading the choice, which opens the
 * chooser card under it (ChooserCard, with the rows the caller read). ChooserFrame keeps one floating thing open at a
 * time, closes the card on Esc and on a choice, and returns focus to the button. The button's accessible name is the
 * label followed by what it reads. `text` is what the button reads; `card` holds ChooserCard's props.
 */
export default function PickButton({ label, text, disabled = false, buttonRef = null, card }) {
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  return (
    <div className="explorer-place-pick">
      <span id={labelId} className="body-small explorer-field-label">{label}</span>
      <ChooserFrame
        label={<span id={valueId}>{text}</span>}
        disabled={disabled}
        buttonProps={{ ref: buttonRef, 'aria-labelledby': `${labelId} ${valueId}` }}
        card={(close) => <ChooserCard {...card} onClose={close} onChoose={(r) => { card.onChoose(r); close(); }} />}
      />
    </div>
  );
}
