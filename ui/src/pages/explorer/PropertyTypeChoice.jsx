import { useId } from 'react';
import { WORDS } from '@tapestry/explorerWords';
import { typeCell } from '@tapestry/explorerConcept';

/**
 * The radio buttons of a property's forms (story tapestry-explorer-change #18; ADR tapestry-explorer-change/0018
 * Decisions 7 and 8; Properties.dc.html's .pp-group, .pp-radios and .pp-radio): a fieldset whose legend names the
 * choice, its options in a row that wraps.
 *
 *   RadioChoice          { legend, options: [{ value, label }], value, onChange(value), disabled, focusRef }:
 *                        focusRef goes to the chosen option, where focus lands when a card opens. A label's words
 *                        stand in one span, so the label's gap falls between the button and its words alone
 *   PropertyTypeChoice   the seven JSON types in X117's words, each with its stored word in mono, for "What the
 *                        property holds" (CH168) and "What each item of the list holds" (CH169)
 */

export const TYPES = ['string', 'number', 'integer', 'boolean', 'array', 'object', 'null'];

/** A type in X117's words, its stored word in mono. */
export function TypeWords({ type }) {
  const cell = typeCell(type, WORDS);
  if (cell.stored === null) return null;
  const at = cell.text.lastIndexOf(cell.stored);
  return (
    <>
      {cell.text.slice(0, at)}
      <code className="mono">{cell.stored}</code>
      {cell.text.slice(at + cell.stored.length)}
    </>
  );
}

export function RadioChoice({ legend, options, value, onChange, disabled = false, focusRef = null }) {
  const name = useId();
  return (
    <fieldset className="explorer-change-row explorer-change-yesno">
      <legend className="body-small explorer-field-label">{legend}</legend>
      <div className="explorer-change-radios explorer-change-radios-wrap">
        {options.map((o) => {
          const chosen = o.value === value;
          return (
            <label key={o.value} className="explorer-radio body-small">
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={chosen}
                disabled={disabled}
                ref={chosen ? focusRef : undefined}
                onChange={() => onChange(o.value)}
              />
              <span>{o.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function PropertyTypeChoice({ legend, value, onChange, disabled = false, focusRef = null }) {
  const options = TYPES.map((t) => ({ value: t, label: <TypeWords type={t} /> }));
  return <RadioChoice legend={legend} options={options} value={value} onChange={onChange} disabled={disabled} focusRef={focusRef} />;
}
