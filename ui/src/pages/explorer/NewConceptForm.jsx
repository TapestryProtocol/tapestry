import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { badNameLine, conceptBox, conceptInputs, conceptRefusalPlace, conceptToast, nameKey } from '@tapestry/explorerChange';
import { cleanName, nameReason, previewOf } from '@tapestry/conceptNames';
import ChangeFailure, { TechnicalDetails } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import NameTaken from './NameTaken';
import { useToast } from './ToastContext';
import useChange from './useChange';
import useNameLookup from './useNameLookup';
import { useTrailLinks } from './useTrail';

/**
 * The form of a new concept, in place at the top of the whole graph's Concepts card (story tapestry-explorer-change #15;
 * ADR tapestry-explorer-change/0015 Decisions 6 to 9; design guide, "Making a concept"; NewConcept.dc.html). It sits
 * on the shared pieces: ChangeForm, the box under Name (NameTaken, from explorerChange.conceptBox over lookup-name's
 * concept mode), useChange, the toast and the failure panel.
 *
 * Name (X127, required) with the slug create-concept will make (CH17); Plural (CH144) with the plural it makes when
 * Plural is left empty (CH145); Description (X127) with the description it makes when left empty (CH146). Every value
 * those lines show comes from @tapestry/conceptNames' previewOf, the operation's own rules, never story 4's element
 * slug. "Make {concept}" sends create-concept with Plural and Description only when not blank (conceptInputs). On
 * created or already-exists the concept's Elements tab opens with { focus: 'new-element' }, and the toast
 * (conceptToast) names that page, so the move keeps it. bad-name and bad-description stand under the input they are
 * about (CH154, CH155), by the reason the operation's own check finds; key-in-use (CH156) and not-installed (CH157) in
 * the panel with no control; any other answer as ChangeFailure shows it. Everything typed stays.
 */

const CREATE = '/api/tapestry/graph/create-concept';

/** A template's words, each {slot} filled from `values` (those named in `mono` in mono), bold between "**"; typed text is never read for marks. */
function Words({ of, values = {}, mono = [] }) {
  return String(of).split('**').map((seg, i) => {
    const pieces = seg.split(/(\{\w+\})/).filter((p) => p !== '').map((p, j) => {
      const slot = /^\{(\w+)\}$/.exec(p);
      if (!slot || !(slot[1] in values)) return p;
      const v = String(values[slot[1]]);
      return mono.includes(slot[1]) ? <span key={j} className="mono">{v}</span> : v;
    });
    return i % 2 === 1 ? <strong key={i}>{pieces}</strong> : <span key={i}>{pieces}</span>;
  });
}

/** The lines of a problem under an input: one "Needs a change" line, with "Show the technical details" when the reason is unknown. */
function Problem({ id, problem }) {
  if (!problem) return null;
  return (
    <div id={id} className="explorer-problems">
      <p className="explorer-problem body-small">
        <Words of={problem.line} />
        {problem.known ? null : <> <TechnicalDetails detail={problem.code} /></>}
      </p>
    </div>
  );
}

export default function NewConceptForm({ onReadStatus, onClose }) {
  const [name, setName] = useState('');
  const [plural, setPlural] = useState('');
  const [description, setDescription] = useState('');
  // The refusal that stands in the panel, and the one that stands under an input: { place, line, known, code }.
  const [answer, setAnswer] = useState(null);
  const [problem, setProblem] = useState(null);
  // Raised by each answer, so focus moves then.
  const [sent, setSent] = useState(0);
  // The name key "Make a new concept {name}" was chosen for (ADR 0005 Decision 5, as the new-element form keeps it).
  const [chosenFor, setChosenFor] = useState(null);
  const last = useRef(null);
  const now = useRef({ name, plural, description });
  now.current = { name, plural, description };
  const refs = { name: useRef(null), plural: useRef(null), description: useRef(null) };
  const baseId = useId();
  const create = useChange(CREATE);
  const toast = useToast();
  const navigate = useNavigate();
  const { link } = useTrailLinks();
  const typed = cleanName(name);
  const key = nameKey(name);
  const preview = previewOf(name);
  const lookup = useNameLookup(null, typed, onReadStatus, { of: 'concepts' });
  const box = conceptBox(lookup.answer, { typed }, WORDS);
  const newChosen = !!box && !box.taken && chosenFor === key;
  // The slug line, Plural, Description and the filled button show with no box, or once "Make a new concept" is chosen.
  const makeShown = !box || newChosen;
  const sending = create.sending;

  // Focus goes to Name, the form's first input, when the form opens.
  useEffect(() => { if (refs.name.current) refs.name.current.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // After an answer, focus moves to the input a problem stands under, or to Name for key-in-use.
  useEffect(() => {
    if (!sent) return;
    const to = problem ? refs[problem.place] : answer && answer.code === 'key-in-use' ? refs.name : null;
    if (to && to.current) to.current.focus();
  }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

  function lineFor(a, inputs) {
    const place = conceptRefusalPlace(a);
    if (place === 'description') return { place, line: WORDS.CH155, known: true, code: a.code };
    // bad-name: the operation's own check, run on the value it refused; no input named, no reason told.
    const value = a.input === 'name' || a.input === 'plural' ? cleanName(inputs[a.input]) : null;
    const reason = value === null ? null : nameReason(value);
    return { place, ...badNameLine(place, reason, value === null ? 0 : value.length, WORDS), code: a.code };
  }

  async function sendChange(inputs) {
    last.current = inputs;
    setAnswer(null);
    setProblem(null);
    const a = await create.send(inputs);
    if (!a) return;
    if (a.kind === 'done') {
      const d = a.data || {};
      const c = d.concept || {};
      const t = conceptToast(d, WORDS);
      const to = link({ concept: c.conceptHeader, tab: 'elements' }, { name: t.name });
      toast.show({
        ...t,
        change: t.change ? link({ node: t.change.id }, { name: WORDS.CH34 }) : null,
        className: d.outcome === 'already-exists' ? 'explorer-concept-toast-same' : 'explorer-concept-toast-made',
        at: String(to.to).split('?')[0],
      });
      navigate(to.to, { state: { ...(to.state || {}), focus: 'new-element' } });
      return;
    }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    if (conceptRefusalPlace(a) === 'panel') setAnswer(a);
    else setProblem(lineFor(a, inputs));
    setSent((n) => n + 1);
  }

  async function submit() {
    if (!typed) {
      setAnswer(null);
      setProblem({ place: 'name', ...badNameLine('name', 'empty', 0, WORDS), code: 'bad-name' });
      setSent((n) => n + 1);
      return;
    }
    // The submit guard: with no answer yet for this name, look first; matches show the box and send nothing.
    if (!lookup.answered && chosenFor !== key) {
      const found = await lookup.lookNow();
      if (!found) return; // a 401 or a 403, which went to the gate
      const d = found.data;
      if (d && ((Array.isArray(d.matches) && d.matches.length) || d.repeat)) return;
      if (nameKey(now.current.name) !== found.key) return;
    }
    sendChange(conceptInputs(now.current));
  }

  function retry() {
    if (last.current) sendChange(last.current);
  }

  // The panel: key-in-use names the concept that holds the key, or says another does; not-installed says what is missing.
  // It speaks of the name that was sent, which the reader may have changed since.
  let failure = null;
  const sentName = answer && last.current ? cleanName(last.current.name) : typed;
  const sentKey = previewOf(sentName).key;
  if (answer && answer.code === 'key-in-use') {
    const holder = answer.holder && typeof answer.holder.name === 'string' ? answer.holder : null;
    const sentence = holder
      ? <Words of={WORDS.CH156[1]} values={{ holder: holder.name, key: holder.key || sentKey, name: sentName }} mono={['key']} />
      : <Words of={WORDS.CH156[2]} values={{ key: sentKey, name: sentName }} mono={['key']} />;
    failure = <ChangeFailure answer={answer} title={fill(WORDS.CH156[0], { name: sentName })} sentence={sentence} />;
  } else if (answer && answer.code === 'not-installed') {
    failure = <ChangeFailure answer={answer} title={fill(WORDS.CH156[0], { name: sentName })} sentence={<Words of={WORDS.CH157} values={{ name: sentName }} />} />;
  } else if (answer) {
    failure = <ChangeFailure answer={answer} concept={sentName} name={sentName} count={0} panelLines={[]} onTryAgain={retry} />;
  }

  const id = (part) => `${baseId}-${part}`;
  const problemAt = (place) => (problem && problem.place === place ? problem : null);
  const describedBy = (...ids) => ids.filter(Boolean).join(' ') || undefined;
  const inputProps = (place) => {
    const p = problemAt(place);
    return {
      id: id(place),
      className: `${place === 'description' ? 'explorer-input explorer-textarea' : 'explorer-input'}${p ? ' explorer-input-invalid' : ''}`,
      disabled: sending,
      ref: refs[place],
      ...(p ? { 'aria-invalid': 'true' } : {}),
    };
  };
  const [slugBefore, slugAfter] = WORDS.CH17[0].split('{slug}');
  // CH146 quotes the description create-concept writes when none is given: the preview's, filled whole.
  const descriptionLine = WORDS.CH146.replace('{Name} is a concept.', '{description}');
  const regionId = id('region');

  return (
    <ChangeForm
      className="explorer-concept-form"
      title={WORDS.CH15[2]}
      busy={sending}
      submitShown={makeShown}
      submitLabel={fill(WORDS.CH26[3], { concept: typed })}
      busyLabel={fill(WORDS.CH32[1], { name: typed })}
      onSubmit={submit}
      onCancel={onClose}
      failure={failure}
    >
      <div className="explorer-change-row">
        <label htmlFor={id('name')} className="body-small explorer-field-label">
          {WORDS.X127[0]} <span className="explorer-field-required">{WORDS.CH16[0]}</span>
        </label>
        <div className="explorer-change-control">
          <input
            type="text"
            {...inputProps('name')}
            value={name}
            autoComplete="off"
            onChange={(ev) => setName(ev.target.value)}
            onBlur={() => { lookup.lookNow(); }}
            aria-describedby={describedBy(problemAt('name') && id('name-problem'), makeShown && id('name-line'), box && id('box'))}
          />
          <Problem id={id('name-problem')} problem={problemAt('name')} />
          <p id={id('name-line')} className="body-small explorer-field-note" hidden={!makeShown}>
            {slugBefore}<span className="mono">{preview.slug}</span>{slugAfter}
          </p>
          <NameTaken
            id={id('box')}
            model={box}
            onOpen={(row) => link({ concept: row.key }, { name: row.name })}
            onAdd={() => {}}
            chosen={newChosen}
            onToggleNew={() => setChosenFor(newChosen ? null : key)}
            controls={regionId}
            busy={sending}
          />
        </div>
      </div>
      <div id={regionId} className="explorer-name-taken-fields" hidden={!makeShown}>
        <div className="explorer-change-row">
          <label htmlFor={id('plural')} className="body-small explorer-field-label">{WORDS.CH144}</label>
          <div className="explorer-change-control">
            <input
              type="text"
              {...inputProps('plural')}
              value={plural}
              autoComplete="off"
              onChange={(ev) => setPlural(ev.target.value)}
              aria-describedby={describedBy(problemAt('plural') && id('plural-problem'), id('plural-line'))}
            />
            <Problem id={id('plural-problem')} problem={problemAt('plural')} />
            <p id={id('plural-line')} className="body-small explorer-field-note"><Words of={WORDS.CH145} values={{ plural: preview.plural }} /></p>
          </div>
        </div>
        <div className="explorer-change-row">
          <label htmlFor={id('description')} className="body-small explorer-field-label">{WORDS.X127[1]}</label>
          <div className="explorer-change-control">
            <textarea
              {...inputProps('description')}
              rows={3}
              value={description}
              onChange={(ev) => setDescription(ev.target.value)}
              aria-describedby={describedBy(problemAt('description') && id('description-problem'), id('description-line'))}
            />
            <Problem id={id('description-problem')} problem={problemAt('description')} />
            <p id={id('description-line')} className="body-small explorer-field-note"><Words of={descriptionLine} values={{ description: preview.description }} /></p>
          </div>
        </div>
      </div>
    </ChangeForm>
  );
}
