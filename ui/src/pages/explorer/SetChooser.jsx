import { useMemo, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { ChooserFrame, ChooserShell } from './Chooser';
import { boldWords } from './ChangeFailure';

/**
 * The set chooser (tapestry-explorer-change #9; ADR tapestry-explorer-change/0009 Decision 6): the shared chooser's
 * button and card, over the choices explorerChange.setChoices gives, the concept's superset first with "superset"
 * (X183) under its name, then the concept's own sets by name, each with its tapestryKey cut to 8 in mono, and the
 * caption CH143. The filter keeps a choice whose name holds the text, case aside. A choice closes the card, with focus
 * back on the button, and hands the choice to onChoose.
 *
 * `label` is what the button reads; `name`, when given, names the button before it, as "Put it directly in" (CH104)
 * does in the form of a new set. `off` holds the button aria-disabled while a call goes: a press opens nothing, and
 * focus stays on it, as it would not on a disabled button.
 */

const nameOf = (c) => c.name || WORDS.X84;

function Choices({ choices, conceptName, current, onChoose, onClose }) {
  const [filter, setFilter] = useState('');
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return choices.filter((c) => !q || nameOf(c).toLowerCase().includes(q));
  }, [choices, filter]);
  return (
    <ChooserShell filter={filter} onFilter={setFilter} onClose={onClose} caption={boldWords(fill(WORDS.CH143, { concept: conceptName }))}>
      <ul className="explorer-chooser-rows">
        {shown.map((c) => (
          <li key={c.tapestryKey}>
            <button
              type="button"
              className={c.tapestryKey === current ? 'explorer-chooser-row explorer-chooser-row-current body-small' : 'explorer-chooser-row body-small'}
              onClick={() => onChoose(c)}
            >
              <span>{nameOf(c)}</span>
              {c.superset ? <span className="caption">{WORDS.X183[1]}</span> : null}
              <span className="mono explorer-chooser-key">{String(c.tapestryKey).slice(0, 8)}</span>
            </button>
          </li>
        ))}
      </ul>
    </ChooserShell>
  );
}

const NOTHING = () => {};

export default function SetChooser({ label, name = null, choices, conceptName, current = null, onChoose, disabled = false, off = false, buttonProps }) {
  const props = off ? { ...(buttonProps || {}), 'aria-disabled': true, onClick: NOTHING } : buttonProps;
  return (
    <ChooserFrame
      label={label}
      name={name}
      disabled={disabled}
      buttonProps={props}
      card={(close) => (
        <Choices
          choices={choices}
          conceptName={conceptName}
          current={current}
          onClose={close}
          onChoose={(c) => { close(); onChoose(c); }}
        />
      )}
    />
  );
}
