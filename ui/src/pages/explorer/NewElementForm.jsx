import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { fieldsOf, formFields, problemLine, problemTargets, slugOf } from '@tapestry/explorerChange';
import ChangeFailure, { ProblemLines } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import FailurePanel from './FailurePanel';
import FieldInput from './FieldInput';
import Skeleton from './Skeleton';
import { readAnswer, useReadOne, FAILED, IN } from './readAll';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The form of a new element of a concept, in place at the top of its Elements card (story tapestry-explorer-change #4;
 * ADR tapestry-explorer-change/0004 Decisions 3 to 9). The only piece of story 1 that knows about elements: the form,
 * the inputs, the chooser, sending, the toast and the failure panel are the shared pieces.
 *
 * It reads describe-concept once, for the concept's properties, its JSON Schema and the key its section is filed under,
 * and the name of each concept a chooser lists. The Name input (X127, required) comes first with the slug the name gives
 * (CH17), then one input for each field (explorerChange.formFields). "Make {name}" sends create-element: on created the
 * toast says "Saved. {name} was made." with "Open {name}" and "See the change", on already-exists "Nothing changed."
 * (CH37), and the form closes (onClose tells the table whether to read again). Fields that need a change stand under
 * their inputs, the first takes focus; any other answer shows its panel; a 401 or a 403 goes to the gate.
 */

const DESCRIBE = '/api/tapestry/graph/describe-concept';
const CREATE = '/api/tapestry/graph/create-element';
const CONCEPT_ROW = '/api/tapestry/graph/list-concepts';

const pick = (d) => (d && typeof d === 'object' ? d : null);
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ');

/** The name of each concept a chooser lists, by key, read from list-concepts as the concept page reads its row. */
function useSourceNames(keys) {
  const [names, setNames] = useState({});
  const asked = keys.join(' ');
  useEffect(() => {
    let live = true;
    const want = asked ? asked.split(' ') : [];
    for (const key of want) {
      (async () => {
        const { status, body } = await readAnswer(CONCEPT_ROW, { concept: key, pov: 'everyone' });
        const row = status === 200 && body && body.data && Array.isArray(body.data.concepts) ? body.data.concepts[0] : null;
        if (live && row && typeof row.name === 'string' && row.name) setNames((n) => ({ ...n, [key]: row.name }));
      })();
    }
    return () => { live = false; };
  }, [asked]);
  return names;
}

export default function NewElementForm({ concept, onReadStatus, onClose }) {
  const conceptName = concept.name || WORDS.X84;
  const describe = useReadOne(DESCRIBE, { concept: concept.key, pov: 'everyone' }, pick, onReadStatus);
  const data = describe.state === IN ? describe.value : null;
  const sectionKey = data && data.concept && typeof data.concept.key === 'string' ? data.concept.key : null;
  const entries = useMemo(() => (data ? formFields(data.properties, data.schema && data.schema.document, sectionKey) : []), [data, sectionKey]);
  const sources = useSourceNames(entries.filter((e) => e.input === 'chooser').map((e) => e.enumerates.concept));
  const sourceName = (e) => (e && e.enumerates && sources[e.enumerates.concept]) || WORDS.X84;

  const [name, setName] = useState('');
  const [values, setValues] = useState({});
  const [chosen, setChosen] = useState({});
  const [answer, setAnswer] = useState(null);
  const [noName, setNoName] = useState(false);
  const last = useRef(null);
  const refs = useRef({});
  const nameRef = useRef(null);
  const baseId = useId();
  const { send, sending } = useChange(CREATE);
  const toast = useToast();
  const { link } = useTrailLinks();
  const typed = clean(name);

  // Focus goes to Name, the form's first input, when the form opens.
  useEffect(() => { if (nameRef.current) nameRef.current.focus(); }, []);

  const targets = answer && answer.kind === 'fields' ? problemTargets(answer.problems, entries, sectionKey) : null;
  const entryOf = (p) => {
    const field = typeof p.field === 'string' && sectionKey && p.field.startsWith(`${sectionKey}.`) ? p.field.slice(sectionKey.length + 1).split('.')[0] : null;
    return entries.find((e) => e.field === field) || null;
  };
  const lineOf = (p) => {
    const entry = entryOf(p);
    return { problem: p, line: problemLine(p, { concept: conceptName, entry, sectionKey, source: entry && entry.input === 'chooser' ? sourceName(entry) : null }) };
  };
  const nameProblem = { keyword: 'required', field: `${sectionKey || 'name'}.name`, path: sectionKey || '', params: { missingProperty: 'name' } };
  const nameLines = [...(noName ? [lineOf(nameProblem)] : []), ...((targets && targets.name) || []).map(lineOf)];
  const panelLines = ((targets && targets.panel) || []).map(lineOf);
  // CH44 counts the fields that do not fit, not the problems: the JSON Schema check reports every error, so one field
  // can carry several. Each input with a problem counts once, and each line the panel holds counts once (review 1 of
  // story #4, blocking 2).
  const placesWithProblems = (nameLines.length ? 1 : 0) + Object.keys((targets && targets.fields) || {}).length + panelLines.length;

  // Focus moves to the first input with a problem, in the form's order.
  useEffect(() => {
    if (noName) { if (nameRef.current) nameRef.current.focus(); return; }
    if (!targets) return;
    if (targets.name.length && nameRef.current) { nameRef.current.focus(); return; }
    const first = entries.find((e) => targets.fields[e.field]);
    if (first && refs.current[first.field]) refs.current[first.field].focus();
  }, [answer, noName]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendChange(inputs) {
    last.current = inputs;
    setNoName(false);
    const a = await send(inputs);
    if (!a) return;
    if (a.kind === 'done') {
      const d = a.data || {};
      const el = d.element || {};
      const shown = el.name || inputs.name;
      toast.show({
        template: d.outcome === 'already-exists' ? WORDS.CH37 : WORDS.CH35,
        name: shown,
        open: el.tapestryKey ? link({ node: el.tapestryKey, from: concept.key }, { name: shown }) : null,
        change: d.change && d.change.id ? link({ node: d.change.id }, { name: WORDS.CH34 }) : null,
      });
      onClose({ made: d.outcome === 'created' });
      return;
    }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    setAnswer(a);
  }

  function submit() {
    if (!typed) { setAnswer(null); setNoName(true); return; }
    sendChange({ concept: concept.key, name: typed, fields: fieldsOf(entries, values) });
  }

  let fields;
  if (describe.state === FAILED) {
    fields = <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisConcept })} onTryAgain={describe.retry} />;
  } else if (!data) {
    fields = <Skeleton />;
  } else {
    fields = entries.map((e) => (
      <FieldInput
        key={e.field}
        entry={e}
        id={`${baseId}-${e.field}`}
        value={values[e.field]}
        valueName={chosen[e.field]}
        conceptName={sourceName(e)}
        disabled={sending}
        onReadStatus={onReadStatus}
        inputRef={(node) => { refs.current[e.field] = node; }}
        lines={((targets && targets.fields[e.field]) || []).map(lineOf)}
        onChange={(v, label) => {
          setValues((vs) => ({ ...vs, [e.field]: v }));
          if (label !== undefined) setChosen((c) => ({ ...c, [e.field]: label }));
        }}
      />
    ));
  }

  const nameId = `${baseId}-name`;
  const nameLinesId = `${nameId}-problems`;
  return (
    <ChangeForm
      title={fill(WORDS.CH15[0], { concept: conceptName })}
      busy={sending}
      submitLabel={fill(WORDS.CH26[0], { name: typed })}
      busyLabel={fill(WORDS.CH32[1], { name: typed })}
      onSubmit={submit}
      onCancel={() => onClose({ made: false })}
      failure={answer ? (
        <ChangeFailure
          answer={answer}
          concept={conceptName}
          name={typed}
          count={answer.kind === 'fields' ? placesWithProblems : 0}
          panelLines={panelLines}
          onTryAgain={() => { if (last.current) sendChange(last.current); }}
        />
      ) : null}
    >
      <div className="explorer-change-row">
        <label htmlFor={nameId} className="body-small explorer-field-label">
          {WORDS.X127[0]} <span className="explorer-field-required">{WORDS.CH16}</span>
        </label>
        <div className="explorer-change-control">
          <input
            id={nameId}
            type="text"
            className={nameLines.length ? 'explorer-input explorer-input-invalid' : 'explorer-input'}
            value={name}
            disabled={sending}
            autoComplete="off"
            onChange={(ev) => setName(ev.target.value)}
            ref={nameRef}
            {...(nameLines.length ? { 'aria-invalid': 'true', 'aria-describedby': nameLinesId } : {})}
          />
          <p className="caption explorer-field-hint">
            {WORDS.CH17[0].split('{slug}')[0]}<span className="mono">{slugOf(name)}</span>{WORDS.CH17[0].split('{slug}')[1]}
          </p>
          <ProblemLines id={nameLinesId} lines={nameLines} />
        </div>
      </div>
      {fields}
    </ChangeForm>
  );
}
