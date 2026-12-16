import { useEffect, useId, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { typeCell } from '@tapestry/explorerConcept';
import { changeInputs, oneForm, propertyFailure } from '@tapestry/explorerChange';
import ChangeFailure, { boldWords } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import { FieldProblem } from './NewPropertyForm';
import PropertyTypeChoice, { RadioChoice, TypeWords } from './PropertyTypeChoice';
import useChange from './useChange';

/**
 * A property's change card, in a row of its own under the property's row (story tapestry-explorer-change #18, AC3; ADR
 * tapestry-explorer-change/0018 Decision 8; Properties.dc.html states 5 to 7): ChangeForm with an h4 title, "Changing
 * the property {property}" (CH176), then CH177, opened with what the graph holds (`model.current`).
 *
 * What it holds (CH168), with CH169 for a list; for a group with properties under it or a marked field, the type as
 * plain text with CH178 or CH179 under it in place of the radio buttons (`model.locked`). Required (CH170) and
 * Description stay open. Focus goes to the chosen radio button of the first group drawn. "Save {name}" (CH26) sends
 * update-property with explorerChange.changeInputs: only what differs; with nothing different it sends nothing and
 * onDone('unchanged') closes the card. The typed values live in the table's state (`values`, `onValues`), so a sort, a
 * filter or a page that hides the row keeps them.
 *
 * A property that takes its values from a concept (story tapestry-explorer-change #16; ADR tapestry-explorer-change/0016
 * Decision 10; owner decision 3): `locked.why` 'source' shows the type as plain text with CH219, naming `source`, the
 * row's "Takes its values from" words. A late enumerated-field refusal reads CH310 in the card's panel
 * (explorerChange.propertyFailure).
 */

const UPDATE = '/api/tapestry/graph/update-property';

/** The values a card opens with: what the graph holds. */
export function valuesOf(current) {
  return { type: current.type, itemsType: current.itemsType || 'string', required: current.required === true, description: current.description || '' };
}

export default function ChangePropertyCard({ property, source, concept, model, values, onValues, onDone, onCancel, onReadStatus, onReread }) {
  const [failure, setFailure] = useState(null);
  const [sent, setSent] = useState(0);
  const last = useRef(null);
  const first = useRef(null);
  const description = useRef(null);
  const baseId = useId();
  const update = useChange(UPDATE);
  const sending = update.sending;
  const { current, locked } = model;
  const set = (k) => (v) => onValues((cur) => ({ ...cur, [k]: v }));

  // Focus goes to the chosen radio button of the first group drawn.
  useEffect(() => { if (first.current) first.current.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (sent && failure && failure.field === 'description' && description.current) description.current.focus();
  }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(inputs) {
    last.current = inputs;
    setFailure(null);
    const a = await update.send(inputs);
    if (!a) return;
    if (a.kind === 'done') { onDone(a.data && a.data.outcome === 'unchanged' ? 'unchanged' : 'updated', a.data); return; }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    const f = propertyFailure(a, 'change', { property, concept: concept.name }, WORDS);
    setFailure({ ...f, answer: a });
    setSent((n) => n + 1);
    if (f.reread) onReread();
  }

  function submit() {
    const inputs = changeInputs(current, values);
    if (Object.keys(inputs).length === 1) { onDone('nothing', null); return; }
    send(inputs);
  }

  const id = (part) => `${baseId}-${part}`;
  const problem = failure && failure.field === 'description' ? failure.line : null;
  const panel = failure && !failure.field ? (
    <ChangeFailure
      answer={failure.answer}
      concept={concept.name}
      title={failure.title}
      sentence={failure.sentence ? boldWords(failure.sentence) : null}
      onTryAgain={() => { if (last.current) send(last.current); }}
    />
  ) : null;
  let lockedLine = null;
  if (locked && locked.why === 'marked') lockedLine = fill(WORDS.CH179, { property, concept: concept.name });
  else if (locked && locked.why === 'source') lockedLine = fill(WORDS.CH219, { property, source, type: typeCell(current.type, WORDS).text });
  else if (locked) lockedLine = locked.n === 1 ? fill(oneForm(WORDS.CH178[1], WORDS.CH178[0]), { property }) : fill(WORDS.CH178[0], { n: locked.n.toLocaleString('en-US'), property });

  return (
    <ChangeForm
      className="explorer-row-card-box"
      titleTag="h4"
      title={fill(WORDS.CH176, { property })}
      failure={panel}
      busy={sending}
      submitLabel={fill(WORDS.CH26[2], { name: property })}
      busyLabel={fill(WORDS.CH32[0], { name: property })}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <p className="body-small explorer-field-note">{boldWords(fill(WORDS.CH177, { concept: concept.name, property }))}</p>
      {locked ? (
        <div className="explorer-change-row">
          <span className="body-small explorer-field-label">{WORDS.CH168}</span>
          <span className="body-small"><TypeWords type={current.type} /></span>
          <p className="body-small explorer-field-note">{boldWords(lockedLine)}</p>
        </div>
      ) : (
        <>
          <PropertyTypeChoice legend={WORDS.CH168} value={values.type} onChange={set('type')} disabled={sending} focusRef={first} />
          {values.type === 'array' ? <PropertyTypeChoice legend={WORDS.CH169} value={values.itemsType} onChange={set('itemsType')} disabled={sending} /> : null}
        </>
      )}
      <RadioChoice
        legend={boldWords(fill(WORDS.CH170, { concept: concept.name }))}
        options={[{ value: 'yes', label: WORDS.X118[0] }, { value: 'no', label: WORDS.X118[1] }]}
        value={values.required ? 'yes' : 'no'}
        onChange={(v) => set('required')(v === 'yes')}
        disabled={sending}
        focusRef={locked ? first : null}
      />
      <div className="explorer-change-row">
        <label htmlFor={id('description')} className="body-small explorer-field-label">{WORDS.X127[1]}</label>
        <div className="explorer-change-control">
          <textarea
            id={id('description')}
            ref={description}
            className={`explorer-input explorer-textarea${problem ? ' explorer-input-invalid' : ''}`}
            {...(problem ? { 'aria-invalid': 'true' } : {})}
            rows={3}
            value={values.description}
            disabled={sending}
            onChange={(ev) => set('description')(ev.target.value)}
            aria-describedby={problem ? id('description-problem') : undefined}
          />
          <FieldProblem id={id('description-problem')} line={problem} />
        </div>
      </div>
    </ChangeForm>
  );
}
