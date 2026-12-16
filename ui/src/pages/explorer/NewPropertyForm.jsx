import { useEffect, useId, useRef, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { addInputs, propertyFailure } from '@tapestry/explorerChange';
import ChangeFailure, { boldWords } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import PropertyTypeChoice, { RadioChoice } from './PropertyTypeChoice';
import useChange from './useChange';

/**
 * The form of a new property, at the top of a concept's Properties card, above the table (story
 * tapestry-explorer-change #18, AC2; ADR tapestry-explorer-change/0018 Decision 7; Properties.dc.html states 4 and 12).
 * It sits on ChangeForm, titled "New property of {concept}" (CH166), its filled button "Add a property to {concept}"
 * (CH172), disabled until a name is typed, then "Add {property} to {concept}".
 *
 * Its rows, in the drawing's order: Name (X127, required) with CH167 under it; what the property holds (CH168), text
 * chosen; what each item of the list holds (CH169) while a list is chosen; required (CH170), No chosen; Description;
 * and where the property goes (CH171), only when the concept has a group property, the top level chosen. It sends
 * add-property with explorerChange.addInputs. On added or already-exists, onDone(outcome, data, name) closes it; a
 * refusal stands under Name or Description (bad-name CH193, name-in-use CH194, bad-description CH109) or in the panel
 * (explorerChange.propertyFailure). Everything typed stays.
 */

const ADD = '/api/tapestry/graph/add-property';

/** A refusal's line under an input, named by `id` for the input's aria-describedby. */
export function FieldProblem({ id, line }) {
  if (!line) return null;
  return (
    <div id={id} className="explorer-problems">
      <p className="explorer-problem body-small">{boldWords(line)}</p>
    </div>
  );
}

export default function NewPropertyForm({ concept, groups, onDone, onClose, onReadStatus, onReread }) {
  const [values, setValues] = useState({ name: '', type: 'string', itemsType: 'string', required: false, description: '', parent: '' });
  const [failure, setFailure] = useState(null);
  const [sent, setSent] = useState(0);
  const last = useRef(null);
  const refs = { name: useRef(null), description: useRef(null) };
  const baseId = useId();
  const add = useChange(ADD);
  const sending = add.sending;
  const typed = values.name.trim();
  const set = (k) => (v) => setValues((cur) => ({ ...cur, [k]: v }));

  // Focus goes to Name when the form opens.
  useEffect(() => { if (refs.name.current) refs.name.current.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // After a refusal under an input, focus goes to that input.
  useEffect(() => {
    if (!sent || !failure || !failure.field) return;
    const to = refs[failure.field];
    if (to && to.current) to.current.focus();
  }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(inputs, ctx) {
    last.current = { inputs, ctx };
    setFailure(null);
    const a = await add.send(inputs);
    if (!a) return;
    if (a.kind === 'done') {
      onDone(a.data && a.data.outcome === 'already-exists' ? 'already-exists' : 'added', a.data, ctx.property);
      return;
    }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    const f = propertyFailure(a, 'add', ctx, WORDS);
    setFailure({ ...f, answer: a });
    setSent((n) => n + 1);
    if (f.reread) onReread();
  }

  function submit() {
    if (!typed) return;
    const group = groups.find((g) => g.property === values.parent);
    const place = group ? fill(FILLS.propertyUnder, { group: group.name }) : FILLS.propertyTopLevel;
    send(addInputs(values, concept.key), { property: typed, concept: concept.name, place });
  }

  const id = (part) => `${baseId}-${part}`;
  const lineAt = (field) => (failure && failure.field === field ? failure.line : null);
  const describedBy = (...ids) => ids.filter(Boolean).join(' ') || undefined;
  const inputProps = (field) => ({
    id: id(field),
    ref: refs[field],
    disabled: sending,
    className: `${field === 'description' ? 'explorer-input explorer-textarea' : 'explorer-input'}${lineAt(field) ? ' explorer-input-invalid' : ''}`,
    ...(lineAt(field) ? { 'aria-invalid': 'true' } : {}),
  });
  const panel = failure && !failure.field ? (
    <ChangeFailure
      answer={failure.answer}
      concept={concept.name}
      title={failure.title}
      sentence={failure.sentence ? boldWords(failure.sentence) : null}
      onTryAgain={() => { if (last.current) send(last.current.inputs, last.current.ctx); }}
    />
  ) : null;

  return (
    <ChangeForm
      className="explorer-property-form"
      title={fill(WORDS.CH166, { concept: concept.name })}
      failure={panel}
      busy={sending}
      submitOff={!typed}
      submitLabel={typed ? fill(WORDS.CH172[0], { property: typed, concept: concept.name }) : fill(WORDS.CH172[1], { concept: concept.name })}
      busyLabel={fill(WORDS.CH173, { property: typed, concept: concept.name })}
      onSubmit={submit}
      onCancel={onClose}
    >
      <div className="explorer-change-row">
        <label htmlFor={id('name')} className="body-small explorer-field-label">
          {WORDS.X127[0]} <span className="explorer-field-required">{WORDS.CH16[0]}</span>
        </label>
        <div className="explorer-change-control">
          <input
            type="text"
            {...inputProps('name')}
            value={values.name}
            autoComplete="off"
            onChange={(ev) => set('name')(ev.target.value)}
            aria-describedby={describedBy(lineAt('name') && id('name-problem'), id('name-line'))}
          />
          <FieldProblem id={id('name-problem')} line={lineAt('name')} />
          <p id={id('name-line')} className="body-small explorer-field-note">{boldWords(fill(WORDS.CH167, { concept: concept.name }))}</p>
        </div>
      </div>
      <PropertyTypeChoice legend={WORDS.CH168} value={values.type} onChange={set('type')} disabled={sending} />
      {values.type === 'array' ? <PropertyTypeChoice legend={WORDS.CH169} value={values.itemsType} onChange={set('itemsType')} disabled={sending} /> : null}
      <RadioChoice
        legend={boldWords(fill(WORDS.CH170, { concept: concept.name }))}
        options={[{ value: 'yes', label: WORDS.X118[0] }, { value: 'no', label: WORDS.X118[1] }]}
        value={values.required ? 'yes' : 'no'}
        onChange={(v) => set('required')(v === 'yes')}
        disabled={sending}
      />
      <div className="explorer-change-row">
        <label htmlFor={id('description')} className="body-small explorer-field-label">{WORDS.X127[1]}</label>
        <div className="explorer-change-control">
          <textarea
            {...inputProps('description')}
            rows={3}
            value={values.description}
            onChange={(ev) => set('description')(ev.target.value)}
            aria-describedby={describedBy(lineAt('description') && id('description-problem'))}
          />
          <FieldProblem id={id('description-problem')} line={lineAt('description')} />
        </div>
      </div>
      {groups.length ? (
        <RadioChoice
          legend={WORDS.CH171[0]}
          options={[
            { value: '', label: boldWords(fill(WORDS.CH171[1], { concept: concept.name })) },
            ...groups.map((g) => ({ value: g.property, label: fill(WORDS.CH171[2], { group: g.name }) })),
          ]}
          value={values.parent}
          onChange={set('parent')}
          disabled={sending}
        />
      ) : null}
    </ChangeForm>
  );
}
