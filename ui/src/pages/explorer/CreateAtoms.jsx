import { useEffect, useId, useRef, useState } from 'react';
import { atomsOutcome, atomsRefusal } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import ChangeFailure from './ChangeFailure';
import { Bars } from './Reading';
import { useToast } from './ToastContext';
import { Button } from './ds/Button';
import failureOf from './relationshipFailure';
import useChange from './useChange';

/**
 * "Create its Atoms…" (CH360): the one control that makes a word's Atoms, on two tabs, Advanced's "Node reduction" (story
 * node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decisions 8 and 9) and the word's "Graphical View" (story #5;
 * ADR node-reduction-verdict/0004). A change here reaches both, and each has a suite of its own.
 *
 * Pressed, it sends graph create-atoms' dry run and a card takes its place: CH361, the dry run's three counts (CH362),
 * CH363, then the filled "Create its Atoms" (CH364), which can't be pressed before the counts are in or while the Atoms are
 * made, and "Cancel" (CH27), as Esc. Created, or there already, the tab reads again, and focus goes to a heading of the
 * tab's once that is in; only a creation shows the toast (CH365). A refusal or no answer shows CH366 over ChangeFailure's
 * sentence or atomsRefusal's, with "Create its Atoms…" under it to ask again.
 */

const CREATE = '/api/tapestry/graph/create-atoms';

/**
 * What the control is doing: { card, settling, ask, create, close, drop, titleRef, buttonRef, headingRef }. `card` is null
 * while closed, else its `phase` with what that phase shows: counting, confirm and sending (the dry run's `counts`), or
 * failed (the `outcome`, the protected `concept`'s name, and `retry`, which sends the call that failed again). `known` are
 * the concepts the tab can name, `again` reads the tab again. useChange sends one call at a time, so a second press while a
 * closed card's dry run is out waits for that same answer. Focus goes to the card's title as it opens and to the panel's
 * as it fails, and back to the button as the card closes, but for `drop`, "Check again"'s, which leaves it where it is.
 * Once the word has Atoms the button is gone, so focus goes to the tab's heading (`headingRef`) as the next answer of the
 * read comes in (`answer`). `settling` is true until then, for a tab that keeps its old answer drawn meanwhile.
 */
export function useCreateAtoms({ nodeKey, name, known, onReadStatus, again, answer: readiness }) {
  const { send } = useChange(CREATE);
  const { show } = useToast();
  const [card, setCard] = useState(null);
  const counting = useRef(null);
  // The press the card belongs to: a dry run's answer that comes once its card has closed is dropped.
  const press = useRef(0);
  const titleRef = useRef(null);
  const buttonRef = useRef(null);
  const headingRef = useRef(null);
  const toHeading = useRef(false);
  const [settling, setSettling] = useState(false);
  const phase = card ? card.phase : null;
  const last = useRef(null);
  useEffect(() => {
    const closed = phase === null && last.current !== null && !toHeading.current;
    const target = phase === 'counting' || phase === 'failed' ? titleRef.current : closed ? buttonRef.current : null;
    last.current = phase;
    if (target) target.focus();
  }, [phase]);
  useEffect(() => {
    if (!readiness || !toHeading.current) return;
    toHeading.current = false;
    setSettling(false);
    if (headingRef.current) headingRef.current.focus();
  }, [readiness]);

  const close = () => { press.current += 1; setCard(null); };
  const drop = () => { last.current = null; close(); };
  const settle = async (answer, retry) => {
    const outcome = atomsOutcome(answer);
    if (outcome.kind === 'gate') { onReadStatus(outcome.status); return; }
    if (outcome.kind === 'confirm') { setCard({ phase: 'confirm', counts: outcome.counts }); return; }
    if (outcome.kind === 'created' || outcome.kind === 'already') {
      if (outcome.kind === 'created') show({ template: WORDS.CH365, name });
      toHeading.current = true;
      setSettling(true);
      close();
      again();
      return;
    }
    const mine = press.current;
    const failure = await failureOf(outcome, known);
    if (mine === press.current) setCard({ phase: 'failed', outcome: failure.answer, concept: failure.concept, retry });
  };
  const ask = async () => {
    press.current += 1;
    const mine = press.current;
    setCard({ phase: 'counting' });
    if (!counting.current) counting.current = send({ node: nodeKey, dryRun: true });
    const answer = await counting.current;
    counting.current = null;
    if (mine === press.current) settle(answer, ask);
  };
  const create = async (counts) => {
    setCard({ phase: 'sending', counts });
    settle(await send({ node: nodeKey }), () => create(counts));
  };
  return { card, settling, ask, create, close, drop, titleRef, buttonRef, headingRef };
}

/**
 * The panel, the button and the card. `offered`: the word can be reduced, has no Atoms, and the reader may make them.
 * `covers`, a node, stands in the card between the counts and CH363. `notReducible`, { sentence, action }, takes the place
 * of CH368, which names a button of "Node reduction".
 */
export function CreateAtoms({ making, name, offered, covers = null, notReducible = null }) {
  const titleId = useId();
  const { card, settling, ask, create, close, titleRef, buttonRef } = making;
  const failed = !!card && card.phase === 'failed';
  const ready = !!card && card.phase === 'confirm';
  const sending = !!card && card.phase === 'sending';
  const own = failed && card.outcome.code === 'not-reducible' ? notReducible : null;
  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (!sending) close();
  };
  return (
    <>
      {failed && (
        <ChangeFailure answer={card.outcome} concept={card.concept} name={name} onTryAgain={card.retry} title={fill(WORDS.CH366, { name })} sentence={own ? own.sentence : atomsRefusal(card.outcome, name, WORDS)} action={own ? own.action : null} titleRef={titleRef} />
      )}
      {offered && !settling && (!card || failed) && (
        <div><Button ref={buttonRef} variant="secondary" type="button" onClick={ask}>{WORDS.CH360}</Button></div>
      )}
      {card && !failed && (
        <div className="explorer-reduction-create" role="group" aria-labelledby={titleId} onKeyDown={onKeyDown}>
          <p id={titleId} ref={titleRef} tabIndex={-1} className="explorer-reduction-create-title body">{fill(WORDS.CH361, { name })}</p>
          {card.counts
            ? <ul className="explorer-confirm-list">{card.counts.map((n, i) => <li key={i} className="body-small">{fill(WORDS.CH362[i], { n: Number(n).toLocaleString('en-US') })}</li>)}</ul>
            : <Bars />}
          {covers && <p className="body-small">{covers}</p>}
          <p className="body-small">{fill(WORDS.CH363, { name })}</p>
          <div className="explorer-confirm-actions">
            <Button type="button" disabled={!ready} onClick={() => create(card.counts)}>{WORDS.CH364}</Button>
            <button type="button" className="explorer-text-control body-small" disabled={sending} onClick={close}>{WORDS.CH27}</button>
          </div>
        </div>
      )}
    </>
  );
}
