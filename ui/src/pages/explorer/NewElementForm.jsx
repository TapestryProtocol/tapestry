import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { authorWords, fieldsOf, formFields, isChooser, keepOrder, nameBox, nameKey, problemLine, problemTargets, slugOf, withoutRequired } from '@tapestry/explorerChange';
import ChangeFailure, { ProblemLines, boldWords } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import FailurePanel from './FailurePanel';
import FieldInput from './FieldInput';
import LockLine from './LockLine';
import NameTaken from './NameTaken';
import Skeleton from './Skeleton';
import { readAnswer, useReadOne, FAILED, IN } from './readAll';
import { useToast } from './ToastContext';
import useChange from './useChange';
import useDescriptionOffer from './useDescriptionOffer';
import useNameLookup from './useNameLookup';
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
 *
 * Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Decisions 2, 5 and 6) looks the typed name up
 * (useNameLookup) and, when the graph has nodes of that name, shows the box under Name (NameTaken): "Open this {name}"
 * for a node in this concept, "Add this {name} to {concept}" for one in another (add-to-concept; the toast CH72), and
 * "Make a new {name}". Until that last is chosen for the name, the slug line, the fields and the filled button are
 * hidden, not unmounted, so their values stay. When this instance's own element of the concept has the name (CH42),
 * there is no new one. A make sent before an answer for the name looks first, and sends nothing when there are matches
 * or when the name changed to another during the wait.
 *
 * Story tapestry-explorer-change #6 (ADR tapestry-explorer-change/0006 Decisions 4 to 7 and 10) puts the offer under a
 * required Description (useDescriptionOffer): CH18 with CH19, CH70 or CH332 after it, or after the problem line CH45.
 * While it goes the filled button and "Cancel" are locked; once made optional the form draws from the fresh answer in
 * the order it opened with, the problems recount without the description's, and focus goes to Description. Its refusal
 * shows in the one panel, until the next Make or Add.
 *
 * For a concept that comes with the firmware, while the safety context reads `locked` (story firmware-safety-switch #3;
 * ADR firmware-safety-switch/0003 §§ 3 and 6), CH332 stands in the offer's place in a LockLine, followed by CH330 for
 * the owner or CH331 for an admin. With safety off the offer shows, as for the instance's own concept.
 */

const DESCRIBE = '/api/tapestry/graph/describe-concept';
const CREATE = '/api/tapestry/graph/create-element';
const ADD = '/api/tapestry/graph/add-to-concept';
const CONCEPT_ROW = '/api/tapestry/graph/list-concepts';

const pick = (d) => (d && typeof d === 'object' ? d : null);
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ');

/** The name of each concept a chooser lists, by key, read from list-concepts as the concept page reads its row. */
export function useSourceNames(keys) {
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
  const described = describe.state === IN ? describe.value : null;
  const sectionKey = described && described.concept && typeof described.concept.key === 'string' ? described.concept.key : null;
  const offer = useDescriptionOffer({ concept: { key: concept.key, name: conceptName }, data: described, sectionKey, onReadStatus });
  const data = offer.data;
  const drawn = useMemo(() => (data ? formFields(data.properties, data.schema && data.schema.document, sectionKey) : []), [data, sectionKey]);
  // The fields keep the order the form opened with, so Description does not move as it stops being required.
  const opened = useRef(null);
  if (!opened.current && drawn.length) opened.current = drawn;
  const entries = useMemo(() => keepOrder(opened.current, drawn), [drawn]);
  const sources = useSourceNames(entries.filter((e) => isChooser(e.input)).map((e) => e.enumerates.concept));
  const sourceName = (e) => (e && e.enumerates && sources[e.enumerates.concept]) || WORDS.X84;

  const [name, setName] = useState('');
  const [values, setValues] = useState({});
  const [chosen, setChosen] = useState({});
  const [answer, setAnswer] = useState(null);
  const [noName, setNoName] = useState(false);
  // Raised by each answer of a Make or an Add, so the first problem takes focus then, and not when the answer is
  // recounted after the offer (ADR 0006 Decision 5).
  const [sent, setSent] = useState(0);
  // The name key "Make a new {name}" was chosen for, and the add refused for its fields: { key, node } (ADR 0005
  // Decisions 5 and 6). Each holds only while the name keeps that key.
  const [chosenFor, setChosenFor] = useState(null);
  const [addFor, setAddFor] = useState(null);
  const last = useRef(null);
  // The name and the values as they stand now, for the submit guard, which reads them after its lookup's wait.
  const now = useRef({ name, values });
  now.current = { name, values };
  const refs = useRef({});
  const nameRef = useRef(null);
  const baseId = useId();
  const create = useChange(CREATE);
  const add = useChange(ADD);
  const elementSending = create.sending || add.sending;
  const toast = useToast();
  const { link } = useTrailLinks();
  const typed = clean(name);
  const key = nameKey(name);
  const lookup = useNameLookup(concept.key, typed, onReadStatus);
  const box = nameBox(lookup.answer, { conceptKey: concept.key, conceptName, typed }, WORDS);
  const newChosen = !!box && !box.taken && chosenFor === key;
  const adding = !!addFor && addFor.key === key;
  // The slug line and the filled button show with no box, or once "Make a new {name}" is chosen; the fields too, and
  // for an add refused for its fields.
  const makeShown = !box || newChosen;
  const fieldsShown = makeShown || adding;

  // Focus goes to Name, the form's first input, when the form opens.
  useEffect(() => { if (nameRef.current) nameRef.current.focus(); }, []);

  let targets = answer && answer.kind === 'fields' ? problemTargets(answer.problems, entries, sectionKey) : null;
  // An add's name and slug problems belong to the node being added, not to the Name input: they stand in the panel.
  if (targets && answer.via === 'add') targets = { fields: targets.fields, name: [], panel: [...targets.panel, ...targets.name] };
  const entryOf = (p) => {
    const field = typeof p.field === 'string' && sectionKey && p.field.startsWith(`${sectionKey}.`) ? p.field.slice(sectionKey.length + 1).split('.')[0] : null;
    return entries.find((e) => e.field === field) || null;
  };
  const lineOf = (p) => {
    const entry = entryOf(p);
    return { problem: p, line: problemLine(p, { concept: conceptName, entry, sectionKey, source: entry && isChooser(entry.input) ? sourceName(entry) : null }) };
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
  }, [sent, noName]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the offer is answered, focus goes to Description; made optional, the problems recount without the
  // description's required one, and the panel goes when none is left.
  useEffect(() => {
    if (!offer.settled) return;
    if (offer.outcome) {
      setAnswer((a) => {
        if (!a || a.kind !== 'fields') return a;
        const problems = withoutRequired(a.problems, sectionKey, 'description');
        return problems.length ? { ...a, problems } : null;
      });
    }
    if (refs.current.description) refs.current.description.focus();
  }, [offer.settled]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendChange(inputs) {
    last.current = { via: 'make', inputs };
    setNoName(false);
    offer.clearFailure();
    const a = await create.send(inputs);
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
    setAnswer({ ...a, via: 'make' });
    setSent((n) => n + 1);
  }

  /** "Add this {name} to {concept}": add-to-concept, with the fields once that row's add was refused for them. */
  async function sendAdd(inputs, shownName) {
    last.current = { via: 'add', inputs, name: shownName };
    setNoName(false);
    offer.clearFailure();
    const a = await add.send(inputs);
    if (!a) return;
    if (a.kind === 'done') {
      const d = a.data || {};
      const node = d.node || {};
      const shown = node.name || shownName;
      const nodeKey = node.tapestryKey || inputs.node;
      toast.show({
        template: d.outcome === 'already-element' ? WORDS.CH37 : WORDS.CH72,
        name: shown,
        values: { concept: conceptName },
        open: link({ node: nodeKey, from: concept.key }, { name: shown }),
        change: d.change && d.change.id ? link({ node: d.change.id }, { name: WORDS.CH34 }) : null,
      });
      // On already-element too the table reads again: the box offered Add, so the table was likely stale (review 1 of
      // story #5, non-blocking 3).
      onClose({ made: true });
      return;
    }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    if (a.kind === 'fields') setAddFor({ key, node: inputs.node });
    setAnswer({ ...a, via: 'add', name: shownName });
    setSent((n) => n + 1);
  }

  function addRow(row) {
    const inputs = { node: row.key, concept: concept.key };
    if (adding && addFor.node === row.key) inputs.fields = fieldsOf(entries, values);
    sendAdd(inputs, row.name);
  }

  async function submit() {
    if (!typed) { setAnswer(null); offer.clearFailure(); setNoName(true); return; }
    // The submit guard: with no answer yet for this name, look first; matches show the box and send nothing.
    if (!lookup.answered && chosenFor !== key) {
      const found = await lookup.lookNow();
      if (!found) return; // a 401 or a 403, which went to the gate
      const d = found.data;
      if (d && ((Array.isArray(d.matches) && d.matches.length) || d.repeat)) return;
      // Name stays editable during the wait. A name changed to another key has not been looked up: send nothing, and
      // its own lookup follows (review 1 of story #5, non-blocking 4).
      if (nameKey(now.current.name) !== found.key) return;
    }
    // The name and the values as they stand when it sends, not as they stood before the wait.
    sendChange({ concept: concept.key, name: clean(now.current.name), fields: fieldsOf(entries, now.current.values) });
  }

  function retry() {
    const l = last.current;
    if (!l) return;
    if (l.via === 'add') sendAdd(l.inputs, l.name);
    else sendChange(l.inputs);
  }

  // The line under a required Description: CH18 (or CH45 after a refusal), then the control CH19, or CH70, or CH332 in a
  // LockLine.
  const om = offer.model;
  const descriptionNote = om ? boldWords(fill(WORDS.CH18, { concept: conceptName })) : null;
  let descriptionTail = null;
  if (om && om.show === 'offer') {
    descriptionTail = (
      <button
        type="button"
        className="explorer-text-control body-small explorer-field-offer"
        aria-disabled={offer.going ? 'true' : undefined}
        disabled={elementSending}
        onClick={() => { if (!offer.going) offer.press(); }}
      >
        {fill(offer.going ? WORDS.CH65 : WORDS.CH19, { concept: conceptName })}
      </button>
    );
  } else if (om && om.show === 'not-own') {
    // The key cut to 8 in mono, as the drawing sets it; "The instance's owner" in the sans face.
    const [before, after] = WORDS.CH70.split('{author}');
    const key = !(offer.author && offer.author.as === 'owner');
    descriptionTail = (
      <span>
        {boldWords(fill(before, { concept: conceptName }))}
        <span className={key ? 'mono' : undefined}>{authorWords(offer.author, WORDS)}</span>
        {boldWords(fill(after, { concept: conceptName }))}
      </span>
    );
  } else if (om && om.show === 'firmware') {
    descriptionTail = <LockLine sentence={fill(WORDS.CH332, { concept: conceptName })} />;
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
        disabled={elementSending}
        onReadStatus={onReadStatus}
        inputRef={(node) => { refs.current[e.field] = node; }}
        lines={((targets && targets.fields[e.field]) || []).map(lineOf)}
        note={e.field === 'description' ? descriptionNote : null}
        tail={e.field === 'description' ? descriptionTail : null}
        onChange={(v, label) => {
          setValues((vs) => ({ ...vs, [e.field]: v }));
          if (label !== undefined) setChosen((c) => ({ ...c, [e.field]: label }));
        }}
      />
    ));
  }

  const nameId = `${baseId}-name`;
  const nameLinesId = `${nameId}-problems`;
  const boxId = `${nameId}-box`;
  const regionId = `${baseId}-fields`;
  const describedBy = [nameLines.length ? nameLinesId : null, box ? boxId : null].filter(Boolean).join(' ');
  const failureName = answer && answer.via === 'add' ? answer.name : typed;
  return (
    <ChangeForm
      title={fill(WORDS.CH15[0], { concept: conceptName })}
      busy={elementSending}
      locked={offer.going}
      submitShown={makeShown}
      submitLabel={fill(WORDS.CH26[0], { name: typed })}
      busyLabel={fill(WORDS.CH32[1], { name: typed })}
      onSubmit={submit}
      onCancel={() => onClose({ made: false })}
      failure={offer.failure ? (
        <ChangeFailure
          answer={offer.failure}
          concept={conceptName}
          name={typed}
          count={0}
          panelLines={[]}
          title={fill(WORDS.CH69, { concept: conceptName })}
          onTryAgain={offer.tryAgain}
        />
      ) : answer ? (
        <ChangeFailure
          answer={answer}
          concept={conceptName}
          name={failureName}
          count={answer.kind === 'fields' ? placesWithProblems : 0}
          panelLines={panelLines}
          fieldsWords={answer.via === 'add' ? WORDS.CH73 : null}
          onTryAgain={retry}
        />
      ) : null}
    >
      <div className="explorer-change-row">
        <label htmlFor={nameId} className="body-small explorer-field-label">
          {WORDS.X127[0]} <span className="explorer-field-required">{WORDS.CH16[0]}</span>
        </label>
        <div className="explorer-change-control">
          <input
            id={nameId}
            type="text"
            className={nameLines.length ? 'explorer-input explorer-input-invalid' : 'explorer-input'}
            value={name}
            disabled={elementSending}
            autoComplete="off"
            onChange={(ev) => setName(ev.target.value)}
            onBlur={() => { lookup.lookNow(); }}
            ref={nameRef}
            {...(nameLines.length ? { 'aria-invalid': 'true' } : {})}
            {...(describedBy ? { 'aria-describedby': describedBy } : {})}
          />
          <p className="caption explorer-field-hint" hidden={!makeShown}>
            {WORDS.CH17[0].split('{slug}')[0]}<span className="mono">{slugOf(name)}</span>{WORDS.CH17[0].split('{slug}')[1]}
          </p>
          <ProblemLines id={nameLinesId} lines={nameLines} />
          <NameTaken
            id={boxId}
            model={box}
            onOpen={(row) => link({ node: row.key, from: concept.key }, { name: row.name })}
            onAdd={addRow}
            chosen={newChosen}
            onToggleNew={() => setChosenFor(newChosen ? null : key)}
            controls={regionId}
            busy={elementSending || offer.going}
          />
        </div>
      </div>
      <div id={regionId} className="explorer-name-taken-fields" hidden={!fieldsShown}>
        {fields}
      </div>
    </ChangeForm>
  );
}
