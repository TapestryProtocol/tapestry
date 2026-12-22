import { WORDS } from '@tapestry/explorerWords';
import { isChooser } from '@tapestry/explorerChange';
import Chooser, { ListChooser } from './Chooser';
import { ProblemLines } from './ChangeFailure';

/**
 * One field of a change form (story tapestry-explorer-change #4, AC2 and AC5; ADR tapestry-explorer-change/0004
 * Decisions 3, 4 and 7; design guide, "The edit form"). Its label is the field's name, with "· required" (CH16) when
 * the concept's JSON Schema requires it. What the field holds decides its input: a text input, a text area for a
 * description, a text input that takes digits for a number, a text input with "Written like 2021-04-02." (CH28) under
 * it for a date, "Yes" and "No" (X118) for yes or no, and the chooser for a field whose values are a concept's
 * elements, or the chooser of several for a list of them. Under it, its problems' lines; the input then carries aria-invalid and names them by aria-describedby.
 *
 * `note` and `tail` (story tapestry-explorer-change #6; ADR tapestry-explorer-change/0006 Decision 7): with no problem
 * lines, `note` stands as one line under the input with `tail` after it; with problem lines, `tail` ends the last one.
 * The input names the line by aria-describedby whenever one stands; aria-invalid stays with the problem lines alone.
 *
 * FieldControl (story tapestry-explorer-change #20; ADR tapestry-explorer-change/0020 Decision 9) is the control, CH28's
 * hint and the lines under it, with no label around them: FieldInput draws it under its label, and the edit of a word's
 * fields in a table row whose th holds the label. `group`, given, names Yes and No's radio group by aria-labelledby.
 */

const RequiredLabel = ({ text, required }) => (
  <>{text}{required ? <> <span className="explorer-field-required">{WORDS.CH16[0]}</span></> : null}</>
);

const linesOf = (id, lines, note) => {
  const has = Array.isArray(lines) && lines.length > 0;
  return { has, linesId: `${id}-problems`, lined: has || !!note };
};

export function FieldControl({ entry, id, value, valueName, onChange, disabled, lines, inputRef, conceptName, onReadStatus, note = null, tail = null, labelId = `${id}-label`, group = null }) {
  const { has, linesId, lined } = linesOf(id, lines, note);
  const invalid = { ...(has ? { 'aria-invalid': 'true' } : {}), ...(lined ? { 'aria-describedby': linesId } : {}) };
  const under = has
    ? <ProblemLines id={linesId} lines={lines} tail={tail} />
    : note ? <p id={linesId} className="body-small explorer-field-note">{note}{tail ? <> {tail}</> : null}</p> : null;
  const cls = has ? 'explorer-input explorer-input-invalid' : 'explorer-input';

  if (entry.input === 'yesno') {
    return (
      <>
        <div className="explorer-change-radios" {...(group ? { role: 'radiogroup', 'aria-labelledby': group } : {})}>
          {['yes', 'no'].map((v, i) => (
            <label key={v} className="explorer-radio body-small">
              <input
                type="radio"
                name={id}
                value={v}
                checked={value === v}
                disabled={disabled}
                onChange={(e) => { if (!e.target || e.target.checked !== false) onChange(v); }}
                ref={i === 0 ? inputRef : undefined}
                {...(has ? { 'aria-invalid': 'true' } : {})}
              />
              {' '}{WORDS.X118[i]}
            </label>
          ))}
        </div>
        {under}
      </>
    );
  }

  let control;
  if (isChooser(entry.input)) {
    const Picks = entry.input === 'choosers' ? ListChooser : Chooser;
    control = (
      <Picks
        entry={entry}
        conceptName={conceptName}
        value={value}
        {...(entry.input === 'choosers' ? { names: valueName } : { valueName })}
        disabled={disabled}
        onReadStatus={onReadStatus}
        onChange={(v, name) => onChange(v, name)}
        buttonProps={{ id, 'aria-labelledby': `${labelId} ${id}`, ref: inputRef, ...invalid, className: has ? 'explorer-chooser-button explorer-input-invalid body-small' : 'explorer-chooser-button body-small' }}
      />
    );
  } else if (entry.input === 'textarea') {
    control = <textarea id={id} className={`${cls} explorer-textarea`} rows={3} value={value || ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} ref={inputRef} {...invalid} />;
  } else {
    const inputMode = entry.input === 'number' ? 'decimal' : entry.input === 'integer' ? 'numeric' : undefined;
    control = <input id={id} type="text" className={cls} inputMode={inputMode} value={value || ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} ref={inputRef} autoComplete="off" {...invalid} />;
  }
  return (
    <>
      {control}
      {entry.input === 'date' ? <p className="caption explorer-field-hint">{WORDS.CH28}</p> : null}
      {under}
    </>
  );
}

export default function FieldInput(props) {
  const { entry, id, note = null, lines } = props;
  const { linesId, lined } = linesOf(id, lines, note);
  const labelId = `${id}-label`;

  if (entry.input === 'yesno') {
    return (
      <fieldset className="explorer-change-row explorer-change-yesno" {...(lined ? { 'aria-describedby': linesId } : {})}>
        <legend className="body-small explorer-field-label"><RequiredLabel text={entry.label} required={entry.required} /></legend>
        <FieldControl {...props} />
      </fieldset>
    );
  }
  return (
    <div className="explorer-change-row">
      <label id={labelId} htmlFor={isChooser(entry.input) ? undefined : id} className="body-small explorer-field-label">
        <RequiredLabel text={entry.label} required={entry.required} />
      </label>
      <div className="explorer-change-control">
        <FieldControl {...props} labelId={labelId} />
      </div>
    </div>
  );
}
