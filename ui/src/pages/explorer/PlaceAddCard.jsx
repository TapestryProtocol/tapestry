import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { addChoices, addLine, addRefusal, fieldsOf, fillRuns, placeSetChoices } from '@tapestry/explorerChange';
import ChangeFailure, { Runs, TechnicalDetails, boldWords, useReload } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import ConceptFieldInputs from './ConceptFieldInputs';
import PickButton from './PickButton';
import { Button } from './ds/Button';
import { FAILED, IN, useReadAll } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * The card that adds a word to another concept, under the head of the word's card "Concepts {name} is an element of"
 * (story tapestry-explorer-change #19; ADR tapestry-explorer-change/0019 Decisions 6 to 8; PlaceInConcept.dc.html).
 * Top to bottom: CH220; CH221 for another author's word; "The concept" (CH222) over the concept chooser's button, which
 * reads CH223 until a concept is chosen and takes focus when the card opens; once a concept is chosen, "{name} goes
 * directly in" (CH227) over the set chooser's button, the superset at first, the concept's fields after a refusal for
 * them, and the line CH228; then the filled button, CH229 (CH230 while it sends), and Cancel.
 *
 * The concept chooser lists list-concepts' concepts that take elements and are not one of the card's lines
 * (explorerChange.addChoices), read once as the card opens; with none, CH225 stands in the button's place, alone with
 * Cancel. The set chooser lists list-sets' rows for the concept chosen, the superset first (placeSetChoices). Choosing
 * another concept resets the set and clears the fields and the panel of an earlier refusal.
 *
 * The filled button sends add-to-concept through `send` (the card's useChange): node and concept, the set only when it
 * is not the superset, the fields only after a refusal for fields. Added or already an element, `onAdded` closes the
 * card. Any other answer stands in the panel at the top (explorerChange.addRefusal), with focus on its title, or on the
 * first input with a problem for fields; a 401 or a 403 goes to the gate. When the add may or may not be saved,
 * `onUnknown` also reads the word again.
 */

const CONCEPTS = '/api/tapestry/graph/list-concepts';
const SETS = '/api/tapestry/graph/list-sets';
// The page size the Concepts table reads its names with.
const CONCEPTS_QUERY = { takes: 'true', pov: 'everyone', limit: '200' };

const named = (n) => (typeof n === 'string' && n !== '' ? n : WORDS.X84);
const rowName = (r) => named(r.name);
const NO_PROBLEMS = [];
const bar = <span className="explorer-bar explorer-bar-medium" aria-hidden="true" />;

/** The set chooser, the concept's fields when they were refused, and CH228, for the concept chosen. */
function ChosenConcept({ concept, name, current, set, onSet, disabled, onReadStatus, fields }) {
  const read = useReadAll(SETS, { concept: concept.tapestryKey, pov: 'everyone' }, 'sets', onReadStatus);
  const rows = placeSetChoices(read.rows);
  const superset = rows.find((r) => r.superset === true) || null;
  const conceptName = named(concept.name);
  let text = bar;
  if (set) text = named(set.name);
  else if (read.state === IN) text = superset ? named(superset.name) : WORDS.X84;
  else if (read.state === FAILED) text = fill(WORDS.X43, { name: fill(FILLS.setsOf, { concept: conceptName }) }).split('**').join('');
  const setName = set ? named(set.name) : read.state === IN && superset ? named(superset.name) : null;
  return (
    <>
      <PickButton
        label={fill(WORDS.CH227, { name })}
        text={text}
        disabled={disabled}
        card={{
          state: read.state,
          rows,
          current: set ? set.tapestryKey : superset && superset.tapestryKey,
          rowName,
          rowNote: (r) => (r.superset === true ? <span className="caption explorer-under-name">{WORDS.X183[1]}</span> : null),
          caption: boldWords(fill(WORDS.CH143, { concept: conceptName })),
          readingCaption: boldWords(fill(WORDS.X85[3], { name: fill(FILLS.setsOf, { concept: conceptName }) })),
          failedTitle: boldWords(fill(WORDS.X43, { name: fill(FILLS.setsOf, { concept: conceptName }) })),
          onTryAgain: read.retry,
          onChoose: (r) => onSet(r.superset === true ? null : r),
        }}
      />
      {fields}
      {setName && current.length ? <p className="body-small">{boldWords(addLine({ name, concept: conceptName, set: setName, current }))}</p> : null}
    </>
  );
}

export default function PlaceAddCard({ nodeKey, name, node, lineKeys, current, send, sending, locked, onAdded, onUnknown, onCancel, onReadStatus, onReload = null }) {
  const reload = useReload(onReload);
  const read = useReadAll(CONCEPTS, CONCEPTS_QUERY, 'concepts', onReadStatus);
  const choices = addChoices(read.rows, lineKeys);
  const none = read.state === IN && choices.length === 0;
  const [concept, setConcept] = useState(null);
  const [set, setSet] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [asked, setAsked] = useState(false);
  const [values, setValues] = useState({});
  const [labels, setLabels] = useState({});
  const [info, setInfo] = useState(null);
  const [sent, setSent] = useState(0);
  const last = useRef(null);
  const conceptRef = useRef(null);
  const panelRef = useRef(null);
  const { link } = useTrailLinks();
  const off = sending || locked;
  const conceptName = concept ? named(concept.name) : null;

  // Focus goes to the concept button when the card opens.
  useEffect(() => { if (conceptRef.current) conceptRef.current.focus(); }, []);
  // A refusal's panel takes focus at its title; fields take it at their first problem (ConceptFieldInputs).
  useEffect(() => {
    if (answer && answer.kind !== 'fields' && panelRef.current) panelRef.current.focus();
  }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (r) => {
    setConcept(r);
    setSet(null);
    setAnswer(null);
    setAsked(false);
    setValues({});
    setLabels({});
    setInfo(null);
  };

  // A press while the card is locked (another change of the word's card goes) or while the add goes does nothing.
  const go = async (inputs) => {
    if (off) return;
    last.current = inputs;
    const a = await send(inputs);
    if (!a) return;
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    if (a.kind === 'done') { onAdded(a.data, concept); return; }
    if (a.kind === 'unknown') onUnknown();
    if (a.kind === 'fields') setAsked(true);
    setAnswer(a);
    setSent((n) => n + 1);
  };
  const submit = () => {
    if (!concept) return;
    go({
      node: nodeKey,
      concept: concept.tapestryKey,
      ...(set ? { set: set.tapestryKey } : {}),
      ...(asked && info ? { fields: fieldsOf(info.entries, values) } : {}),
    });
  };

  let failure = null;
  if (answer && answer.kind === 'fields') {
    const count = info ? info.count : new Set(answer.problems.map((p) => p.field)).size;
    failure = <ChangeFailure answer={answer} concept={conceptName} name={name} count={count} panelLines={info ? info.panelLines : []} fieldsWords={WORDS.CH73} />;
  } else if (answer) {
    const p = addRefusal(answer, { name, concept: conceptName });
    const ways = p.ways.map((w) => {
      if (w.do === 'open') return <Link key="open" {...link({ node: w.node }, { name })} className="explorer-text-control body-small">{fill(WORDS.CH234, { name })}</Link>;
      if (w.do === 'reload') return <Button key="reload" variant="secondary" type="button" onClick={reload}>{WORDS.CH507}</Button>;
      if (w.do === 'try-again') return <Button key="retry" variant="secondary" type="button" aria-disabled={off || undefined} onClick={() => { go(last.current); }}>{WORDS.X33}</Button>;
      return <TechnicalDetails key="details" detail={w.code} />;
    });
    failure = <ChangeFailure answer={answer} title={p.title} sentence={<Runs of={fillRuns(p.sentence)} />} ways={ways} titleRef={panelRef} onReload={onReload} />;
  }

  const own = node && node.own === true;
  const author = node && typeof node.author === 'string' && node.author ? `${node.author.slice(0, 8)}…` : null;
  return (
    <ChangeForm
      className="explorer-place-form"
      title={fill(WORDS.CH220, { name })}
      failure={failure}
      submitLabel={concept ? fill(WORDS.CH229[0], { name, concept: conceptName }) : fill(WORDS.CH229[1], { name })}
      busyLabel={fill(WORDS.CH230, { name, concept: conceptName || '' })}
      busy={sending}
      locked={locked}
      ready={!!concept}
      submitShown={!none}
      onSubmit={submit}
      onCancel={onCancel}
    >
      {!own && author ? <p className="body-small"><Runs of={fillRuns(WORDS.CH221, { name, 'public key': author }, ['public key'])} /></p> : null}
      {none ? (
        <div className="explorer-place-pick">
          <span className="body-small explorer-field-label">{WORDS.CH222}</span>
          <p className="body-small">{fill(WORDS.CH225, { name })}</p>
        </div>
      ) : (
        <PickButton
          label={WORDS.CH222}
          text={conceptName || WORDS.CH223}
          disabled={off}
          buttonRef={conceptRef}
          card={{
            state: read.state,
            rows: choices,
            current: concept ? concept.tapestryKey : null,
            rowName,
            caption: boldWords(fill(WORDS.CH224, { name })),
            nothingCaption: (words) => fill(WORDS.CH226, { words }),
            readingCaption: WORDS.X85[0],
            failedTitle: fill(WORDS.X43, { name: FILLS.concepts }),
            onTryAgain: read.retry,
            onChoose: choose,
          }}
        />
      )}
      {concept ? (
        <ChosenConcept
          key={concept.tapestryKey}
          concept={concept}
          name={name}
          current={current}
          set={set}
          onSet={setSet}
          disabled={off}
          onReadStatus={onReadStatus}
          fields={asked ? (
            <ConceptFieldInputs
              conceptKey={concept.tapestryKey}
              conceptName={conceptName}
              name={name}
              problems={answer && answer.kind === 'fields' ? answer.problems : NO_PROBLEMS}
              values={values}
              chosen={labels}
              disabled={off}
              sent={sent}
              onReadStatus={onReadStatus}
              onReady={setInfo}
              onChange={(field, v, label) => {
                setValues((vs) => ({ ...vs, [field]: v }));
                if (label !== undefined) setLabels((c) => ({ ...c, [field]: label }));
              }}
            />
          ) : null}
        />
      ) : null}
    </ChangeForm>
  );
}
