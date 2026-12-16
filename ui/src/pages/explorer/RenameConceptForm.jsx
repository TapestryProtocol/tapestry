import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { conceptsPath } from '@tapestry/explorerAddress';
import { badNameLine, keyLine, renameBox, renameDiff, renameLabel, renameRefusalPlace } from '@tapestry/explorerChange';
import { cleanName, nameReason, previewOf } from '@tapestry/conceptNames';
import ChangeFailure, { TechnicalDetails } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import NameTaken from './NameTaken';
import { useGraph } from './GraphContext';
import useChange from './useChange';
import useNameLookup from './useNameLookup';
import { useTrailLinks } from './useTrail';

/**
 * The rename form of a concept, in place under its title block (story tapestry-explorer-change #11; ADR
 * tapestry-explorer-change/0011 Decisions 4 to 7; design guide, "Renaming a concept"; RenameDeleteConcept.dc.html).
 * It sits on ChangeForm, the name box (NameTaken over explorerChange.renameBox), useChange and ChangeFailure.
 *
 * Name and Plural, both required, filled with the concept's names; under Plural the line of what stays (keyLine, CH281),
 * from the page read's facts, so it does not change as the reader types. A concept whose JSON holds no concept key is
 * offered its Plural alone, under CH303 (the ADR's owner decision 1), and sends no name. The filled button reads
 * CH282 by what differs (renameDiff, renameLabel), and stays disabled while nothing does. The box under Name reads
 * lookup-name's concept mode once the name differs, and blocks nothing.
 *
 * "Rename …" sends update-concept { concept, name, plural }. An empty Name or Plural stands its line with no call.
 * bad-name stands under the input it names, name-keyed under Name (CH288); key-in-use (CH289), unknown-concept (CH290
 * with CH291) and every other refusal in the panel at the top of the form. Everything typed stays. Esc does not close
 * the form (design guide, "Renaming a concept": "Esc does not close the form").
 *
 *   concept      the page read's row, with its identity facts
 *   onRenamed(a) updated or unchanged: the answer's data; the page patches its head, shows the toast and moves focus
 *   onCancel     Cancel: the page closes the form and returns focus to "Rename {concept}"
 */

const UPDATE = '/api/tapestry/graph/update-concept';

/** A template's words, each {slot} filled from `values` (those named in `mono` in mono), bold between "**". */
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

/** A problem's line under an input, with "Show the technical details" when the reason is unknown. */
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

export default function RenameConceptForm({ concept, onReadStatus, onRenamed, onCancel }) {
  const names = concept.names || {};
  const conceptName = names.singular || concept.name;
  const pluralOnly = concept.keyFollowsName === true;
  const [name, setName] = useState(names.singular || '');
  const [plural, setPlural] = useState(names.plural || '');
  // The refusal in the panel, and the one under an input: { place, line, known, code }.
  const [answer, setAnswer] = useState(null);
  const [problem, setProblem] = useState(null);
  const [sent, setSent] = useState(0);
  const last = useRef(null);
  const refs = { name: useRef(null), plural: useRef(null), go: useRef(null) };
  const baseId = useId();
  const update = useChange(UPDATE);
  const { link } = useTrailLinks();
  const { graphKey } = useGraph();
  const typed = { name: pluralOnly ? names.singular : name, plural };
  const diff = renameDiff(names, typed);
  const lookup = useNameLookup(null, !pluralOnly && diff.name ? cleanName(name) : '', onReadStatus, { of: 'concepts' });
  const box = !pluralOnly && diff.name ? renameBox(lookup.answer, { typed: name, self: concept.tapestryKey, concept: conceptName }, WORDS) : null;
  const line = pluralOnly ? null : keyLine(concept, conceptName, typed, null, WORDS);
  const sending = update.sending;
  const gone = !!answer && answer.code === 'unknown-concept';

  // Focus goes to the form's first input when it opens: Name, or Plural when it stands alone.
  useEffect(() => {
    const first = pluralOnly ? refs.plural : refs.name;
    if (first.current) first.current.focus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // After an answer, focus moves to the input a problem stands under, to Name for key-in-use, or to CH291.
  useEffect(() => {
    if (!sent) return;
    let to = null;
    if (problem) to = refs[problem.place];
    else if (answer && answer.code === 'key-in-use') to = refs.name;
    else if (gone) to = refs.go;
    if (to && to.current) to.current.focus();
  }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

  const stand = (p) => { setAnswer(null); setProblem(p); setSent((n) => n + 1); };

  function lineFor(a, inputs) {
    const place = renameRefusalPlace(a);
    if (a.code === 'name-keyed') return { place, line: fill(WORDS.CH288, { name: cleanName(inputs.name || '') }), known: true, code: a.code };
    const value = typeof inputs[place] === 'string' ? cleanName(inputs[place]) : null;
    const reason = value === null ? null : nameReason(value);
    return { place, ...badNameLine(place, reason, value === null ? 0 : value.length, WORDS), code: a.code };
  }

  async function sendChange(inputs) {
    last.current = inputs;
    setAnswer(null);
    setProblem(null);
    const a = await update.send(inputs);
    if (!a) return;
    if (a.kind === 'done') { onRenamed(a.data || {}); return; }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    if (renameRefusalPlace(a) === 'panel') setAnswer(a);
    else setProblem(lineFor(a, inputs));
    setSent((n) => n + 1);
  }

  function submit() {
    if (!pluralOnly && !cleanName(name)) { stand({ place: 'name', ...badNameLine('name', 'empty', 0, WORDS), code: 'bad-name' }); return; }
    if (!cleanName(plural)) { stand({ place: 'plural', line: WORDS.CH287, known: true, code: 'bad-name' }); return; }
    sendChange(pluralOnly ? { concept: concept.tapestryKey, plural } : { concept: concept.tapestryKey, name, plural });
  }

  function retry() {
    if (last.current) sendChange(last.current);
  }

  // The panel speaks of the name that was sent, which the reader may have changed since.
  let failure = null;
  const sentName = last.current && typeof last.current.name === 'string' ? cleanName(last.current.name) : cleanName(name);
  if (answer && answer.code === 'key-in-use') {
    const holder = answer.holder && typeof answer.holder.name === 'string' ? answer.holder : null;
    const sentence = holder
      ? <Words of={WORDS.CH289[1]} values={{ holder: holder.name, key: holder.key || previewOf(sentName).key, name: sentName, concept: conceptName }} mono={['key']} />
      : <Words of={WORDS.CH289[2]} values={{ key: previewOf(sentName).key, name: sentName, concept: conceptName }} mono={['key']} />;
    failure = <ChangeFailure answer={answer} title={fill(WORDS.CH289[0], { concept: conceptName })} sentence={sentence} />;
  } else if (gone) {
    const action = (
      <Link ref={refs.go} to={conceptsPath(graphKey)} className="explorer-text-control body-small">{WORDS.CH291}</Link>
    );
    failure = <ChangeFailure answer={answer} title={fill(WORDS.CH290[0], { concept: conceptName })} sentence={<Words of={WORDS.CH290[1]} values={{ concept: conceptName }} />} action={action} />;
  } else if (answer) {
    failure = <ChangeFailure answer={answer} concept={conceptName} name={conceptName} count={0} panelLines={[]} onTryAgain={retry} />;
  }

  const id = (part) => `${baseId}-${part}`;
  const problemAt = (place) => (problem && problem.place === place ? problem : null);
  const describedBy = (...ids) => ids.filter(Boolean).join(' ') || undefined;
  const inputProps = (place) => {
    const p = problemAt(place);
    return {
      type: 'text',
      id: id(place),
      className: `explorer-input${p ? ' explorer-input-invalid' : ''}`,
      disabled: sending || gone,
      ref: refs[place],
      autoComplete: 'off',
      ...(p ? { 'aria-invalid': 'true' } : {}),
    };
  };

  return (
    <ChangeForm
      className="explorer-rename-form"
      titleAs="h2"
      titleClassName="h4"
      title={fill(WORDS.CH280, { concept: conceptName })}
      busy={sending}
      submitDisabled={gone || !(diff.name || diff.plural)}
      submitLabel={renameLabel(conceptName, typed, diff, WORDS)}
      busyLabel={fill(WORDS.CH32[0], { name: conceptName })}
      onSubmit={submit}
      onCancel={onCancel}
      failure={failure}
    >
      {pluralOnly ? (
        <p id={id('why')} className="body-small explorer-field-note">
          <Words of={WORDS.CH303} values={{ concept: conceptName, key: concept.key || conceptName }} mono={['key']} />
        </p>
      ) : (
        <div className="explorer-change-row">
          <label htmlFor={id('name')} className="body-small explorer-field-label">
            {WORDS.X127[0]} <span className="explorer-field-required">{WORDS.CH16[0]}</span>
          </label>
          <div className="explorer-change-control">
            <input
              {...inputProps('name')}
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              onBlur={() => { if (diff.name) lookup.lookNow(); }}
              aria-describedby={describedBy(problemAt('name') && id('name-problem'), box && id('box'))}
            />
            <Problem id={id('name-problem')} problem={problemAt('name')} />
            <NameTaken
              id={id('box')}
              model={box}
              onOpen={(row) => link({ concept: row.key }, { name: row.name })}
              onAdd={() => {}}
              chosen={false}
              onToggleNew={() => {}}
              busy={sending}
            />
          </div>
        </div>
      )}
      <div className="explorer-change-row">
        <label htmlFor={id('plural')} className="body-small explorer-field-label">
          {WORDS.CH144} <span className="explorer-field-required">{WORDS.CH16[0]}</span>
        </label>
        <div className="explorer-change-control">
          <input
            {...inputProps('plural')}
            value={plural}
            onChange={(ev) => setPlural(ev.target.value)}
            aria-describedby={describedBy(problemAt('plural') && id('plural-problem'), pluralOnly ? id('why') : line && id('plural-line'))}
          />
          <Problem id={id('plural-problem')} problem={problemAt('plural')} />
          {line ? (
            <p id={id('plural-line')} className="body-small explorer-field-note">
              <Words of={line.template} values={line.values} mono={['slug', 'key']} />
            </p>
          ) : null}
        </div>
      </div>
    </ChangeForm>
  );
}
