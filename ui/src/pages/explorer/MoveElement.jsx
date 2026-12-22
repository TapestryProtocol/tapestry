import { useId, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import SetChooser from './SetChooser';

/**
 * The card "Move {name} out of {set}" (story tapestry-explorer-change #10; ADR tapestry-explorer-change/0010 Decision
 * 4), under its line of the card "Concepts {name} is an element of": its title (CH128), the set chooser over the sets
 * list-element-moves offers, reading "Choose the set it moves to" (CH129) until a choice, then the set's name; once a set
 * is chosen, CH130 and the filled "Move {name} to {to}" (CH131), then "Cancel" (CH27). It is not a form: it holds no
 * input of its own, and the chooser's Esc stops at the chooser.
 *
 * `off` holds every button aria-disabled while the move goes, so a press does nothing and focus stays. `chooserRef`
 * is the chooser's button, where focus goes when the card opens. onMove sends the set chosen; onCancel closes the card.
 * `initial`, one of `to`, is the set chosen as the card opens: "Move it back" opens it with firmware's set chosen (story
 * firmware-safety-switch #4; design decision 73). The reader can still choose another.
 */

const NOTHING = () => {};

export default function MoveElement({ name, set, to, conceptName, off, chooserRef, onMove, onCancel, initial = null }) {
  const [chosen, setChosen] = useState(initial);
  const titleId = useId();
  const busy = off ? { 'aria-disabled': true } : {};
  return (
    <section className="explorer-move-element" aria-labelledby={titleId}>
      <h3 id={titleId} className="h4 explorer-move-element-title">{fill(WORDS.CH128, { name, set })}</h3>
      <SetChooser
        label={chosen ? chosen.name || WORDS.X84 : WORDS.CH129}
        name={chosen ? WORDS.CH129 : null}
        choices={to}
        conceptName={conceptName}
        current={chosen ? chosen.tapestryKey : null}
        off={off}
        buttonProps={{ ref: chooserRef }}
        onChoose={(c) => setChosen(c)}
      />
      {chosen ? <p className="body-small">{fill(WORDS.CH130, { name, set, to: chosen.name || WORDS.X84, concept: conceptName })}</p> : null}
      <div className="explorer-move-element-actions">
        {chosen ? (
          <Button variant="primary" type="button" {...busy} onClick={off ? NOTHING : () => { onMove(chosen); }}>
            {fill(WORDS.CH131, { name, to: chosen.name || WORDS.X84 })}
          </Button>
        ) : null}
        <button type="button" className="explorer-text-control body-small" {...busy} onClick={off ? NOTHING : onCancel}>
          {WORDS.CH27}
        </button>
      </div>
    </section>
  );
}
