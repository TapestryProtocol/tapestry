import { useEffect, useRef, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { fillRuns, lostEnd, moveSteps, propertyNames, relationshipEnds, relationshipOutcome, endName } from '@tapestry/explorerChange';
import ChangeForm from './ChangeForm';
import ChangeFailure, { Runs } from './ChangeFailure';
import FailurePanel from './FailurePanel';
import GraphChooser from './GraphChooser';
import failureOf from './relationshipFailure';
import { useReadOne, IN, FAILED } from './readAll';

/**
 * A row's move card (story tapestry-explorer-change #8, AC6; ADR tapestry-explorer-change/0008 Decision 8): a row of
 * its own under the row, one cell across every column, titled CH96. It reads the relationship's properties with
 * describe-relationship, so CH102 says they go with it; the filled button waits on that read. CH97 opens the chooser
 * over the whole graph and takes focus when the card opens; once a node is chosen, CH98 says what the relationship
 * becomes and the filled button reads CH99. It sends one batch: the row's removal, then its addition with the other end
 * moved, the word keeping its end, so both land or neither. Refused, the card turns into the failure panel titled CH101,
 * the row holding the panel alone, as the drawing's "Move refused" has it, and the panel takes focus. When the node
 * chosen is no longer in the graph (CH90 asks for another), the panel keeps the chooser CH97, and choosing again turns
 * the panel back into the card with that node chosen (review 1, Blocking 3). `batch` is the tab's one useChange for
 * batch, so the row's controls know a move is going; `removing` is true while a removal of the tab goes, and the filled
 * button and "Try again" wait on it as the row's controls do (review 1, NB6).
 */

const DESCRIBE = '/api/tapestry/graph/describe-relationship';
const pickProperties = (answer) => (answer && typeof answer === 'object' ? (answer.properties || {}) : null);

export default function MoveRelationship({ row, wordKey, wordName, known, colSpan, batch, removing = false, onDone, onUnknown, onCancel, onReadStatus }) {
  const [other, setOther] = useState(null);
  const [failure, setFailure] = useState(null);
  const sent = useRef(null);
  const choose = useRef(null);
  const card = useRef(null);
  // CH97 takes focus when the card opens and when a refused move's panel turns back into the card; the panel takes it
  // when the card turns into it, since the control that had it is gone.
  useEffect(() => {
    if (failure && card.current) card.current.focus();
    else if (!failure && choose.current) choose.current.focus();
  }, [failure]);
  const read = useReadOne(DESCRIBE, { type: row.type, from: row.from, to: row.to, pov: 'everyone' }, pickProperties, onReadStatus);
  const was = relationshipEnds(row, wordName);
  const atFrom = row.from === wordKey;
  const moved = other ? { from: atFrom ? wordName : endName(other), type: row.type, to: atFrom ? endName(other) : wordName } : null;
  const names = read.state === IN ? propertyNames(read.value) : [];

  const send = async (body, these) => {
    sent.current = { body, these };
    const answer = await batch.send(body);
    if (answer === null) return;
    const o = relationshipOutcome(answer);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'moved') { onDone(o, these); return; }
    if (o.kind === 'unknown') onUnknown();
    if (lostEnd(o, these.otherEnd)) { setFailure({ answer: o, lost: these.newName }); return; }
    setFailure(await failureOf(o, these.known));
  };
  const submit = () => {
    if (!other || removing) return;
    const newName = endName(other);
    send({ steps: moveSteps(row, wordKey, other.tapestryKey) }, {
      moved,
      old: was.other,
      newName,
      otherEnd: atFrom ? 'to' : 'from',
      known: [...(known || []), ...(Array.isArray(other.concepts) ? other.concepts : [])],
    });
  };
  const retry = () => { if (sent.current && !removing) send(sent.current.body, sent.current.these); };
  const chooseAgain = (node) => { setOther(node); setFailure(null); };

  const busy = batch.sending;
  const panel = failure ? (
    <ChangeFailure
      answer={failure.answer}
      concept={failure.concept}
      onTryAgain={retry}
      title={fillRuns(WORDS.CH101, { from: was.from, type: row.type, to: was.to }, ['type'])}
      sentence={failure.lost !== undefined ? fill(WORDS.CH90, { name: failure.lost }) : null}
    >
      {failure.lost !== undefined ? (
        <GraphChooser label={WORDS.CH97} chosen={null} onChoose={chooseAgain} disabled={busy} onReadStatus={onReadStatus} />
      ) : null}
    </ChangeFailure>
  ) : null;
  const label = other ? fill(WORDS.CH99, { new: endName(other) }) : '';
  return (
    <tr className="explorer-rel-move-row">
      <td colSpan={colSpan} className="explorer-row-under">
        <section className="explorer-rel-move" tabIndex={-1} ref={card}>
          {panel || (
          <ChangeForm
            title={<Runs of={fillRuns(WORDS.CH96, { ...was, type: row.type }, ['type'])} />}
            failure={null}
            submitLabel={label}
            busyLabel={label}
            busy={busy}
            submitShown={!!other}
            ready={read.state === IN && !removing}
            onSubmit={submit}
            onCancel={onCancel}
          >
            {names.length ? <p className="body-small"><Runs of={fillRuns(WORDS.CH102, { properties: names }, ['properties'])} /></p> : null}
            {read.state === FAILED ? <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.thisRelationship })} onTryAgain={read.retry} /> : null}
            <GraphChooser label={WORDS.CH97} chosen={other} onChoose={setOther} disabled={busy} buttonProps={{ ref: choose }} onReadStatus={onReadStatus} />
            {moved ? <p className="body-small"><Runs of={fillRuns(WORDS.CH98, moved, ['type'])} /></p> : null}
          </ChangeForm>
          )}
        </section>
      </td>
    </tr>
  );
}
