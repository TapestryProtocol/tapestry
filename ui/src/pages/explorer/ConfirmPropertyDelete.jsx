import { useEffect, useId, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { confirmRows, oneForm, propertyFailure } from '@tapestry/explorerChange';
import ChangeFailure, { boldWords } from './ChangeFailure';
import { Button } from './ds/Button';
import { Bars } from './Reading';
import useChange from './useChange';

/**
 * A property's confirm card, in a row of its own under the property's row (story tapestry-explorer-change #18, AC5 and
 * AC6; ADR tapestry-explorer-change/0018 Decision 9; Properties.dc.html state 9). It opens by sending remove-property's
 * dry run, and stands while it is out as its title, "Delete {name}?" (CH55), over still bars; the title takes focus.
 *
 * From would-remove (explorerChange.confirmRows): CH56 and each property under it (CH182, ten at most, then CH57); CH183
 * in its form for none, one or many; CH58; "Delete {name}" (CH59), the design system's Button, and "Keep {name}" (CH60).
 * While the delete goes, the button reads CH184 and both are disabled. Esc in the card keeps, as "Keep" does. removed or
 * already-gone, from the dry run or the delete, goes to onDone(outcome, data). A refusal stands in the card's place
 * under CH50's title (explorerChange.propertyFailure), where focus goes; Esc there keeps too.
 *
 * onPhase(phase, lock) tells PropertiesTable the card's phase as it changes: 'reading', 'confirm', 'deleting' or
 * 'failed', with `lock` true for a firmware lock's refusal (story firmware-safety-switch #3, review round 2, finding 17;
 * ADR firmware-safety-switch/0003 Amendment 2, items 1 and 2). It is told with the state it follows, not after a render,
 * so the table never draws a render that pairs a control just gone with the card's old phase.
 */

const REMOVE = '/api/tapestry/graph/remove-property';

export default function ConfirmPropertyDelete({ property, propertyKey, concept, onDone, onKeep, onReadStatus, onReread, onPhase }) {
  const dry = useChange(REMOVE);
  const del = useChange(REMOVE);
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const asked = useRef(null);
  const last = useRef(null);
  const titleRef = useRef(null);
  const placeRef = useRef(null);
  const sending = del.sending;
  const titleId = useId();
  const tell = (phase, lock = false) => { if (onPhase) onPhase(phase, lock); };

  // `back` is the phase the card goes back to when the answer is a gate: still reading for the dry run, the confirm for
  // the delete.
  function answer(a, back = 'reading', dryRun = false) {
    if (!a) return;
    if (a.kind === 'done') {
      const outcome = a.data && a.data.outcome;
      if (outcome === 'would-remove') { setData(a.data); tell('confirm'); return; }
      onDone(outcome === 'already-gone' ? 'already-gone' : 'removed', a.data);
      return;
    }
    if (a.kind === 'gate') { tell(back); onReadStatus(a.status); return; }
    const f = propertyFailure(a, 'delete', { property, concept: concept.name }, WORDS, { dryRun });
    setFailure({ ...f, answer: a, dryRun: !!dryRun });
    tell('failed', !!a.lock);
    if (f.reread) onReread();
  }

  // The dry run goes once, when the card opens; a second mount of the same card waits on the same call.
  useEffect(() => {
    let live = true;
    if (!asked.current) {
      last.current = { deleting: false, inputs: { property: propertyKey, dryRun: true } };
      asked.current = dry.send(last.current.inputs);
    }
    asked.current.then((a) => { if (live) answer(a, 'reading', true); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (titleRef.current) titleRef.current.focus(); }, []);
  useEffect(() => { if (failure && placeRef.current) placeRef.current.focus(); }, [failure]);

  // `deleting` says which call goes: the delete, or the dry run. A retry repeats it with this render's call, since
  // useChange gives a new object each render (review round 5, finding 24).
  async function send(deleting, inputs) {
    last.current = { deleting, inputs };
    setFailure(null);
    tell(deleting ? 'deleting' : 'reading');
    answer(await (deleting ? del : dry).send(inputs), deleting ? 'confirm' : 'reading', !deleting);
  }

  const onKeyDown = (e) => {
    if (e.key !== 'Escape' || sending) return;
    e.stopPropagation();
    onKeep();
  };

  if (failure) {
    return (
      <section ref={placeRef} tabIndex={-1} className="explorer-change-form explorer-row-card-box explorer-row-confirm" onKeyDown={onKeyDown}>
        <ChangeFailure
          answer={failure.answer}
          concept={concept.name}
          title={failure.title}
          sentence={failure.sentence ? boldWords(failure.sentence) : null}
          dryRun={!!failure.dryRun}
          onTryAgain={() => { if (last.current) send(last.current.deleting, last.current.inputs); }}
        />
      </section>
    );
  }

  let body = <Bars />;
  if (data) {
    const { rows, more, held } = confirmRows(data, WORDS);
    let line = fill(WORDS.CH183[0], { n: held.toLocaleString('en-US'), concept: concept.name, property });
    if (held === 0) line = fill(WORDS.CH183[2], { concept: concept.name, property });
    else if (held === 1) line = fill(oneForm(WORDS.CH183[1], WORDS.CH183[0]), { concept: concept.name, property });
    body = (
      <>
        {rows.length ? (
          <>
            <p className="body-small">{fill(WORDS.CH56, { name: property })}</p>
            <ul className="explorer-confirm-list">
              {rows.map((row, i) => <li key={i} className="body-small">{fill(WORDS.CH182, { name: row.name, parent: row.parent })}</li>)}
              {more ? <li className="body-small">{fill(WORDS.CH57, { n: more.toLocaleString('en-US') })}</li> : null}
            </ul>
          </>
        ) : null}
        <p className="body-small">{boldWords(line)}</p>
        <p className="body-small">{WORDS.CH58}</p>
        <div className="explorer-confirm-actions">
          <Button type="button" disabled={sending} onClick={() => { send(true, { property: propertyKey }); }}>
            {sending ? fill(WORDS.CH184, { property }) : fill(WORDS.CH59, { name: property })}
          </Button>
          <button type="button" className="explorer-text-control body-small" disabled={sending} onClick={onKeep}>{fill(WORDS.CH60, { name: property })}</button>
        </div>
      </>
    );
  }

  return (
    <section className="explorer-change-form explorer-row-card-box explorer-row-confirm" aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <h4 id={titleId} ref={titleRef} tabIndex={-1} className="h4">{fill(WORDS.CH55, { name: property })}</h4>
      {body}
    </section>
  );
}
