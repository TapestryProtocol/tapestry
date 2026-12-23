import { useEffect, useId, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { setOutcome, slugOf } from '@tapestry/explorerChange';
import ChangeFailure, { boldWords } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import SetChooser from './SetChooser';
import failureOf from './relationshipFailure';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The form of a new set, in place under the Sets tab's head row (tapestry-explorer-change #9; ADR
 * tapestry-explorer-change/0009 Decision 5): "New set of {concept}" (CH103), Name (X127, required) with the slug its
 * name gives (CH17), Description, a text area, and the set chooser "Put it directly in" (CH104), on the concept's
 * superset until another set is chosen. "Make the set {name}" (CH105) sends create-set { parent, name } with the
 * description when one is typed, and reads "Making {name}…" (CH32) with every control off while it goes.
 *
 * Created, the toast CH106 with "Open {name}" and "See the change"; already-exists, CH107 with "Open {name}"; either
 * way the form closes and onDone reads the tab again. An empty name sends nothing and stands as CH108 under Name;
 * bad-name and bad-description stand as CH108 and CH109 under their fields, which take focus. Any other refusal shows
 * the panel at the form's top: CH47 for a held change, CH52 with "Try again" (the same inputs again) when the graph was
 * not reached, CH54 with the code otherwise. A 401 or a 403 goes to the gate.
 *
 * The sets workspace's form (story concept-sets-workspace #4; ADR concept-sets-workspace/0004 Decision 9) gives `start`,
 * the parent the chooser opens on (the superset when unset), and reads onDone's argument, the set made or found as
 * { tapestryKey, name }; `onSending(on)` hears when the form's call goes and comes back, since that call is the
 * workspace's one change, and hears false as the form goes, so a form folded away while its call goes holds nothing;
 * `held` holds "Make the set" aria-disabled while another change goes (ChangeForm's held). Unset, the Table's form is
 * as it was.
 */

const CREATE = '/api/tapestry/graph/create-set';
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ');

export default function NewSetForm({ concept, conceptName, choices, superset, start = null, onDone, onCancel, onReadStatus, onSending = null, held = false }) {
  const create = useChange(CREATE);
  const toast = useToast();
  const { link } = useTrailLinks();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [parent, setParent] = useState(start || superset);
  const [problem, setProblem] = useState(null);
  const [failure, setFailure] = useState(null);
  const [focusTo, setFocusTo] = useState('name');
  const last = useRef(null);
  const nameRef = useRef(null);
  const descRef = useRef(null);
  const nameId = useId();
  const descId = useId();
  const nameLineId = useId();
  const descLineId = useId();
  const busy = create.sending;
  useEffect(() => { if (onSending) onSending(busy); }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (onSending) onSending(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!focusTo) return;
    const target = focusTo === 'description' ? descRef.current : nameRef.current;
    if (target && typeof target.focus === 'function') target.focus();
    setFocusTo(null);
  }, [focusTo]);

  async function send(inputs, parentName) {
    last.current = { inputs, parentName };
    setProblem(null);
    setFailure(null);
    const a = await create.send(inputs);
    if (a === null) return;
    const o = setOutcome(a);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'created' || o.kind === 'exists') {
      const shown = o.set.name || inputs.name;
      toast.show({
        template: o.kind === 'created' ? WORDS.CH106 : WORDS.CH107,
        name: shown,
        values: { parent: parentName },
        open: o.set.tapestryKey ? link({ node: o.set.tapestryKey }, { name: shown }) : null,
        change: o.kind === 'created' && o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null,
      });
      onDone({ tapestryKey: o.set.tapestryKey, name: shown });
      return;
    }
    if (o.kind === 'refused' && o.code === 'bad-name') { setProblem('name'); setFocusTo('name'); return; }
    if (o.kind === 'refused' && o.code === 'bad-description') { setProblem('description'); setFocusTo('description'); return; }
    setFailure(await failureOf(o, [{ tapestryKey: concept.key, name: conceptName }]));
  }

  const submit = () => {
    const n = clean(name);
    if (!n) { setProblem('name'); setFailure(null); setFocusTo('name'); return; }
    const inputs = { parent: parent.tapestryKey, name: n };
    if (description.trim()) inputs.description = description;
    send(inputs, parent.name || WORDS.X84);
  };
  const retry = () => { if (last.current && !busy) send(last.current.inputs, last.current.parentName); };
  const shownName = clean(name);

  return (
    <ChangeForm
      title={fill(WORDS.CH103, { concept: conceptName })}
      failure={failure ? <ChangeFailure answer={failure.answer} concept={failure.concept} name={shownName} onTryAgain={retry} /> : null}
      submitLabel={fill(WORDS.CH105, { name: shownName })}
      busyLabel={fill(WORDS.CH32[1], { name: shownName })}
      busy={busy}
      held={held}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <div className="explorer-change-row">
        <label htmlFor={nameId} className="body-small explorer-field-label">
          {WORDS.X127[0]} <span className="explorer-field-required">{WORDS.CH16[0]}</span>
        </label>
        <div className="explorer-change-control">
          <input
            id={nameId}
            type="text"
            className={problem === 'name' ? 'explorer-input explorer-input-invalid' : 'explorer-input'}
            value={name}
            disabled={busy}
            autoComplete="off"
            onChange={(ev) => setName(ev.target.value)}
            ref={nameRef}
            {...(problem === 'name' ? { 'aria-invalid': 'true', 'aria-describedby': nameLineId } : {})}
          />
          <p className="caption explorer-field-hint">
            {WORDS.CH17[0].split('{slug}')[0]}<span className="mono">{slugOf(name)}</span>{WORDS.CH17[0].split('{slug}')[1]}
          </p>
          {problem === 'name' ? <p id={nameLineId} className="explorer-problem body-small">{boldWords(WORDS.CH108)}</p> : null}
        </div>
      </div>
      <div className="explorer-change-row">
        <label htmlFor={descId} className="body-small explorer-field-label">{WORDS.X127[1]}</label>
        <div className="explorer-change-control">
          <textarea
            id={descId}
            className={problem === 'description' ? 'explorer-input explorer-textarea explorer-input-invalid' : 'explorer-input explorer-textarea'}
            value={description}
            disabled={busy}
            rows={3}
            onChange={(ev) => setDescription(ev.target.value)}
            ref={descRef}
            {...(problem === 'description' ? { 'aria-invalid': 'true', 'aria-describedby': descLineId } : {})}
          />
          {problem === 'description' ? <p id={descLineId} className="explorer-problem body-small">{boldWords(WORDS.CH109)}</p> : null}
        </div>
      </div>
      <div className="explorer-change-row">
        {/* The words stand beside the button for the eye; the button's own name says them (ChooserFrame). */}
        <span className="body-small explorer-field-label" aria-hidden="true">{WORDS.CH104}</span>
        <SetChooser
          label={parent.name || WORDS.X84}
          name={WORDS.CH104}
          choices={choices}
          conceptName={conceptName}
          current={parent.tapestryKey}
          disabled={busy}
          onChoose={(c) => setParent({ tapestryKey: c.tapestryKey, name: c.name })}
        />
      </div>
    </ChangeForm>
  );
}
