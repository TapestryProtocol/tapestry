import { WORDS } from '@tapestry/explorerWords';
import Chooser from './Chooser';
import { ProblemLines } from './ChangeFailure';

/**
 * One field of a change form (story tapestry-explorer-change #4, AC2 and AC5; ADR tapestry-explorer-change/0004
 * Decisions 3, 4 and 7; design guide, "The edit form"). Its label is the field's name, with "· required" (CH16) when
 * the concept's JSON Schema requires it. What the field holds decides its input: a text input, a text area for a
 * description, a text input that takes digits for a number, a text input with "Written like 2021-04-02." (CH28) under
 * it for a date, "Yes" and "No" (X118) for yes or no, and the chooser for a field whose values are a concept's
 * elements. Under it, its problems' lines; the input then carries aria-invalid and names them by aria-describedby.
 *
 * `note` and `tail` (story tapestry-explorer-change #6; ADR tapestry-explorer-change/0006 Decision 7): with no problem
 * lines, `note` stands as one line under the input with `tail` after it; with problem lines, `tail` ends the last one.
 * The input names the line by aria-describedby whenever one stands; aria-invalid stays with the problem lines alone.
 */

const RequiredLabel = ({ text, required }) => (
  <>{text}{required ? <> <span className="explorer-field-required">{WORDS.CH16}</span></> : null}</>
);

export default function FieldInput({ entry, id, value, valueName, onChange, disabled, lines, inputRef, conceptName, onReadStatus, note = null, tail = null }) {
  const has = Array.isArray(lines) && lines.length > 0;
  const linesId = `${id}-problems`;
  const lined = has || !!note;
  const invalid = { ...(has ? { 'aria-invalid': 'true' } : {}), ...(lined ? { 'aria-describedby': linesId } : {}) };
  const under = has
    ? <ProblemLines id={linesId} lines={lines} tail={tail} />
    : note ? <p id={linesId} className="body-small explorer-field-note">{note}{tail ? <> {tail}</> : null}</p> : null;
  const cls = has ? 'explorer-input explorer-input-invalid' : 'explorer-input';
  const labelId = `${id}-label`;

  if (entry.input === 'yesno') {
    return (
      <fieldset className="explorer-change-row explorer-change-yesno" {...(lined ? { 'aria-describedby': linesId } : {})}>
        <legend className="body-small explorer-field-label"><RequiredLabel text={entry.label} required={entry.required} /></legend>
        <div className="explorer-change-radios">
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
      </fieldset>
    );
  }

  let control;
  if (entry.input === 'chooser') {
    control = (
      <Chooser
        entry={entry}
        conceptName={conceptName}
        value={value}
        valueName={valueName}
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
    <div className="explorer-change-row">
      <label id={labelId} htmlFor={entry.input === 'chooser' ? undefined : id} className="body-small explorer-field-label">
        <RequiredLabel text={entry.label} required={entry.required} />
      </label>
      <div className="explorer-change-control">
        {control}
        {entry.input === 'date' ? <p className="caption explorer-field-hint">{WORDS.CH28}</p> : null}
        {under}
      </div>
    </div>
  );
}
