import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { fillRuns, lostEnd, newRelationship, relationshipOutcome } from '@tapestry/explorerChange';
import ChangeForm from './ChangeForm';
import ChangeFailure, { Runs, boldWords } from './ChangeFailure';
import { ChooserFrame, ChooserShell } from './Chooser';
import FailurePanel from './FailurePanel';
import GraphChooser from './GraphChooser';
import Skeleton from './Skeleton';
import useChange from './useChange';
import failureOf from './relationshipFailure';
import { IN, FAILED } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * The form of a new relationship (story tapestry-explorer-change #8, AC2 to AC4; ADR tapestry-explorer-change/0008
 * Decisions 4 to 6): its title (CH78); which way it runs (CH79, CH80 chosen and focused, CH81); the chooser of types
 * (CH82), or CH84 and "New element" (CH1) when the graph declares no type the operations take; the chooser over the
 * whole graph (CH85); once both are chosen, the line CH86 and the filled button CH87, before then CH141, disabled. It
 * sends add-relationship's { from, to, type } alone. Added or already there, it hands the outcome to `onDone`; refused,
 * the failure panel stands at its top, titled CH43, and the form keeps its choices.
 */

const ADD = '/api/tapestry/graph/add-relationship';
const typeName = (t) => (t.element && typeof t.element.name === 'string' && t.element.name !== '' ? t.element.name : WORDS.X84);

function TypeChoices({ types, current, onChoose, onClose }) {
  const [filter, setFilter] = useState('');
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return types.filter((t) => !q || typeName(t).toLowerCase().includes(q) || String(t.type).toLowerCase().includes(q));
  }, [types, filter]);
  return (
    <ChooserShell filter={filter} onFilter={setFilter} onClose={onClose} caption={boldWords(WORDS.CH83)}>
      <ul className="explorer-chooser-rows">
        {rows.map((t) => (
          <li key={`${t.type}-${t.element && t.element.tapestryKey}`}>
            <button
              type="button"
              className={t.type === current ? 'explorer-chooser-row explorer-chooser-row-current body-small' : 'explorer-chooser-row body-small'}
              onClick={() => onChoose(t)}
            >
              <span>{typeName(t)}</span>
              <span className="mono explorer-chooser-key">{t.type}</span>
            </button>
          </li>
        ))}
      </ul>
    </ChooserShell>
  );
}

function TypePart({ types, type, onType, disabled }) {
  const { link } = useTrailLinks();
  if (types.state === FAILED) {
    return <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.graph })} onTryAgain={types.retry} />;
  }
  if (types.state !== IN || !types.controls) return <Skeleton />;
  const { types: list, conceptKey } = types.controls;
  if (!list.length) {
    const to = conceptKey ? link({ concept: conceptKey, tab: 'elements' }) : null;
    return (
      <div className="explorer-rel-no-type">
        <p className="body-small"><Runs of={fillRuns(WORDS.CH84)} /></p>
        {to ? <Link to={to.to} state={{ ...(to.state || {}), open: 'new-element' }} className="explorer-link body-small">{WORDS.CH1}</Link> : null}
      </div>
    );
  }
  return (
    <ChooserFrame
      label={type ? <code className="mono">{type}</code> : WORDS.CH82}
      name={type ? WORDS.CH82 : null}
      disabled={disabled}
      card={(close) => <TypeChoices types={list} current={type} onClose={close} onChoose={(t) => { onType(t.type); close(); }} />}
    />
  );
}

export default function NewRelationshipForm({ word, wordName, known, types, onDone, onUnknown, onCancel, onReadStatus }) {
  const [direction, setDirection] = useState('out');
  const [type, setType] = useState(null);
  const [other, setOther] = useState(null);
  const [failure, setFailure] = useState(null);
  const add = useChange(ADD);
  const name = useId();
  const first = useRef(null);
  const sent = useRef(null);
  useEffect(() => { if (first.current) first.current.focus(); }, []);

  const ready = !!type && !!other;
  const planned = ready ? newRelationship(direction, { tapestryKey: word, name: wordName }, type, other) : null;
  const ends = planned ? { from: planned.from, type, to: planned.to } : null;
  const otherEnd = direction === 'in' ? 'from' : 'to';
  const knownNow = [...(known || []), ...(other && Array.isArray(other.concepts) ? other.concepts : [])];

  const send = async (inputs, these) => {
    sent.current = { inputs, these };
    const answer = await add.send(inputs);
    if (answer === null) return;
    const o = relationshipOutcome(answer);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'added' || o.kind === 'there') { onDone(o, these); return; }
    if (o.kind === 'unknown') onUnknown();
    if (lostEnd(o, these.otherEnd)) { setFailure({ answer: o, lost: these.otherName }); return; }
    setFailure(await failureOf(o, these.known));
  };
  const submit = () => {
    if (!planned) return;
    send(planned.inputs, { ends, otherEnd, otherName: direction === 'in' ? planned.from : planned.to, known: knownNow });
  };
  const retry = () => { if (sent.current) send(sent.current.inputs, sent.current.these); };

  const busy = add.sending;
  const panel = failure ? (
    <ChangeFailure
      answer={failure.answer}
      concept={failure.concept}
      onTryAgain={retry}
      sentence={failure.lost !== undefined ? fill(WORDS.CH90, { name: failure.lost }) : null}
    />
  ) : null;
  const label = ends ? fill(WORDS.CH87, ends) : WORDS.CH141;
  return (
    <ChangeForm
      title={fill(WORDS.CH78, { name: wordName })}
      failure={panel}
      submitLabel={label}
      busyLabel={label}
      busy={busy}
      ready={ready}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <fieldset className="explorer-rel-direction">
        <legend className="body-small">{WORDS.CH79}</legend>
        {[['out', WORDS.CH80], ['in', WORDS.CH81]].map(([value, words], i) => (
          <span key={value} className="explorer-rel-direction-choice">
            <input
              id={`${name}-${value}`}
              type="radio"
              name={name}
              value={value}
              checked={direction === value}
              disabled={busy}
              onChange={() => setDirection(value)}
              ref={i === 0 ? first : undefined}
            />
            <label htmlFor={`${name}-${value}`} className="body-small">{fill(words, { name: wordName })}</label>
          </span>
        ))}
      </fieldset>
      <TypePart types={types} type={type} onType={setType} disabled={busy} />
      <GraphChooser label={WORDS.CH85} chosen={other} onChoose={setOther} disabled={busy} onReadStatus={onReadStatus} />
      {ends ? <p className="body-small"><Runs of={fillRuns(WORDS.CH86, ends, ['type'])} /></p> : null}
    </ChangeForm>
  );
}
