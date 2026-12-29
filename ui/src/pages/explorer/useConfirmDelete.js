import { useCallback, useEffect, useRef, useState } from 'react';
import { loadBearingBlock } from '@tapestry/explorerChange';
import { WORDS } from '@tapestry/explorerWords';
import { useToast } from './ToastContext';
import useChange from './useChange';

/**
 * The confirm card's state machine before a delete (tapestry-explorer-change #7, ADR tapestry-explorer-change/0007
 * Decisions 2, 5 and 6; moved here unchanged from useDeleteWord by tapestry-explorer-change #11, ADR
 * tapestry-explorer-change/0011 Decision 8, so a word and a concept share it). Pressing the control opens the card and
 * sends a fresh dry run of `input` to `path`, whose answer the card lists; "Delete {name}" sends the delete.
 *
 *   path         the operation's web route
 *   input        what the dry run (with dryRun: true) and the delete send
 *   outcomeOf    what an answer means: explorerChange's deleteOutcome or conceptDeleteOutcome
 *   shown        whether the control stands; a dry run's answer while it no longer does closes the card
 *   after(o, { move })  deleted or already gone: the toast, and unless move is false, the move to another page
 *   onReadStatus a 401 or a 403 goes to the gate
 *   fallbackRef  where focus goes when the card closes and its control is not drawn: the page's title (optional)
 *
 * It returns { open, press, keep, phase, outcome, retry, confirm, titleRef, controlRef, placeRef, closeCard, phaseNow,
 * stays, staysNow }. phase is reading, confirm, sending or failed; outcome is outcomeOf's reading of the last answer.
 *
 * A card that stays when its control goes (story firmware-safety-switch #3, review round 2; ADR firmware-safety-switch/0003
 * Amendment 2, items 1 and 2): one whose delete is out, one that shows a lock refusal (failed, its outcome carrying
 * `lock`), and one that shows a panel its delete's answer brought once the control had gone, until the reader closes it.
 * `stays` says so for the render, staysNow() for an effect or an answer. A dry run's answer that comes once the control
 * has gone closes the card, unless it is a lock refusal.
 *
 * useChange sends one call at a time and answers null to a send made while its call is out; null is never an answer
 * here. Every press sends a fresh dry run (ADR tapestry-explorer-change/0007 Decision 2): one made while an earlier
 * press's dry run is still out (dryOut) waits for it, drops its answer, then sends its own, so the card never lists an
 * answer sent for a page that may have changed since, as the Sets tab's does (story firmware-safety-switch #3, review
 * rounds 10 and 11, findings 31 and 33; ADR firmware-safety-switch/0003 Amendment 2, item 3). A press whose page has
 * gone by then sends nothing (finding 32). The press is the next change, so it takes the toast away as it is pressed;
 * the dry run it sends, at once or once the wait ends, leaves the toast as it is, so one shown while it waited stays
 * (review round 12, finding 35). A second "Delete {name}" while the delete is out does nothing (delOut). Once
 * the page has gone, an answer moves no one: a delete's toast still shows where the reader is, without the move and the
 * focus; any other answer is dropped.
 *
 * A delete answered outcome-unknown may or may not be saved. The panel says so, and one more dry run looks: when it
 * finds nothing left to delete, `after` gets that answer; else the panel stands.
 *
 * The load-bearing confirm (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a): every dry run sends
 * acceptBreaking: true, since a dry run writes nothing, so a load-bearing delete answers would-delete naming
 * `loadBearing`, and the card shows its block. The delete sends acceptBreaking: true only when the dry run the card
 * lists named a case the card words (explorerChange.loadBearingBlock gives its block), and "Try again" after it sends
 * the same; a case with no words meets the operation's refusal, CH54 with its code (review round 1, finding 4). Still
 * one dry run per press.
 */
export default function useConfirmDelete({ path, input, outcomeOf, shown, after, onReadStatus, fallbackRef = null }) {
  // The press clears the toast itself (runDry), so its dry run, which may go later, leaves the toast as it is.
  const dry = useChange(path, { keepToast: true });
  const { clear: clearToast } = useToast();
  const del = useChange(path);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState('reading');
  const [outcome, setOutcome] = useState(null);
  const [failedDry, setFailedDry] = useState(false);
  const outcomeNow = useRef(null);
  // Whether the outcome is the answer of a delete, or a lock refusal, that came once the control had gone: it stays.
  const [lateAnswer, setLateAnswer] = useState(false);
  const lateNow = useRef(false);
  const focusNext = useRef(null);
  const phaseNow = useRef('reading');
  const dryOut = useRef(null);
  const delOut = useRef(null);
  const last = useRef('dry');
  // Whether the dry run the card lists named a loadBearing case the card words: the delete then accepts (ADR
  // firmware-safety-switch/0004 § 1a; review round 1, finding 4).
  const breaking = useRef(false);
  const run = useRef(0);
  const titleRef = useRef(null);
  const controlRef = useRef(null);
  const placeRef = useRef(null);
  // The control that opened the card when it is not the title row's, such as the last concept's "Delete {name}…" (story
  // tapestry-explorer-change #19; ADR tapestry-explorer-change/0019 Decision 11): Keep returns focus to it.
  const opener = useRef(null);
  const inputNow = useRef(input);
  inputNow.current = input;

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const toPhase = useCallback((to) => { phaseNow.current = to; setPhase(to); }, []);
  const toOutcome = useCallback((o, late = false, dryRun = false) => {
    outcomeNow.current = o;
    lateNow.current = late;
    setOutcome(o);
    setLateAnswer(late);
    setFailedDry(!!dryRun);
  }, []);
  const staysNow = useCallback(() => phaseNow.current === 'sending'
    || (phaseNow.current === 'failed' && (lateNow.current || (!!outcomeNow.current && !!outcomeNow.current.lock))), []);
  const stays = phase === 'sending' || (phase === 'failed' && (lateAnswer || (!!outcome && !!outcome.lock)));
  // The card closes with nothing pending: its answers still out are dropped, and no focus move waits for it.
  const closeCard = useCallback(() => {
    run.current += 1;
    focusNext.current = null;
    setOpen(false);
    toOutcome(null);
    toPhase('reading');
  }, [toPhase, toOutcome]);
  const shownNow = useRef(shown);
  useEffect(() => { shownNow.current = shown; }, [shown]);

  // Focus goes to the card's title when it opens, to the panel in its place, and back to the control when it closes:
  // the render that draws the target moves it. A card kept when its control went sends it to fallbackRef instead.
  const setFocus = (to) => { focusNext.current = to; };
  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    const back = opener.current && opener.current.isConnected !== false ? opener : controlRef;
    const control = !back.current && fallbackRef ? fallbackRef : back;
    const target = { title: titleRef, place: placeRef, control }[to];
    if (target && target.current && typeof target.current.focus === 'function') {
      focusNext.current = null;
      target.current.focus();
    }
  });

  // An answer of the press's dry run or of the delete: the card's list, the blocked panel, a failure, or the move.
  // null is no answer (a send made while a call was out), and a later press or a close has made an answer stale.
  const sendDry = dry.send;
  const settle = useCallback(async (a, mine, wasDry = false) => {
    if (a === null || mine !== run.current) return;
    const o = outcomeOf(a);
    if (!mounted.current) {
      if (last.current === 'delete' && (o.kind === 'deleted' || o.kind === 'gone')) after(o, { move: false });
      return;
    }
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'deleted' || o.kind === 'gone') { after(o); return; }
    // Once the control has gone, a dry run's answer closes the card (Amendment 2, item 3); a delete's answer and a lock
    // refusal stay until the reader closes it (items 1 and 2).
    const controlGone = !shownNow.current;
    if (controlGone && last.current !== 'delete' && !o.lock) { closeCard(); return; }
    toOutcome(o, controlGone, wasDry);
    if (o.kind === 'confirm') {
      breaking.current = !!o.data && loadBearingBlock(o.data.loadBearing, {}, WORDS) !== null;
      toPhase('confirm');
    } else { toPhase('failed'); setFocus('place'); }
    // A delete that may or may not be saved: one more dry run looks. Already gone ends the card as `gone` does; with
    // any other answer the panel stands. A press made meanwhile waits for it, as for any dry run (dryOut).
    if (o.kind === 'unknown' && last.current === 'delete') {
      const look = sendDry({ ...inputNow.current, dryRun: true, acceptBreaking: true });
      dryOut.current = look;
      const seen = await look;
      if (dryOut.current === look) dryOut.current = null;
      if (seen === null || mine !== run.current || !mounted.current) return;
      const now = outcomeOf(seen);
      if (now.kind === 'gate') onReadStatus(now.status);
      else if (now.kind === 'gone') after(now);
    }
  }, [outcomeOf, after, onReadStatus, closeCard, toPhase, toOutcome, sendDry]);

  // One dry run out at a time (useChange): a press while one is out waits for it, then sends its own; the earlier
  // press's answer is dropped by settle, its run being stale. Nothing goes once the page has gone. The press takes the
  // toast away as it is pressed, the next change, whether or not it waits.
  const runDry = useCallback(async () => {
    run.current += 1;
    const mine = run.current;
    last.current = 'dry';
    breaking.current = false;
    clearToast();
    toPhase('reading');
    toOutcome(null);
    while (dryOut.current) {
      await dryOut.current; // eslint-disable-line no-await-in-loop
      if (mine !== run.current || !mounted.current) return;
    }
    const out = sendDry({ ...inputNow.current, dryRun: true, acceptBreaking: true });
    dryOut.current = out;
    out.then(() => { if (dryOut.current === out) dryOut.current = null; });
    settle(await out, mine, true);
  }, [sendDry, settle, toPhase, toOutcome, clearToast]);

  const sendDelete = del.send;
  const confirm = useCallback(async () => {
    if (delOut.current) return;
    run.current += 1;
    const mine = run.current;
    last.current = 'delete';
    toPhase('sending');
    const out = sendDelete(breaking.current ? { ...inputNow.current, acceptBreaking: true } : { ...inputNow.current });
    delOut.current = out;
    const a = await out;
    delOut.current = null;
    settle(a, mine, false);
  }, [sendDelete, settle, toPhase]);

  const keep = useCallback(() => {
    if (phase === 'sending') return;
    closeCard();
    setFocus('control');
  }, [phase, closeCard]);

  // `from`, when it is an element, is the control pressed; an event or nothing means the title row's.
  const press = useCallback((from) => {
    if (open) { keep(); return; }
    opener.current = from && typeof from.focus === 'function' ? from : null;
    setOpen(true);
    setFocus('title');
    runDry();
  }, [open, keep, runDry]);

  const retry = useCallback(() => {
    if (last.current === 'delete') confirm();
    else runDry();
  }, [confirm, runDry]);

  return { open, press, keep, phase, outcome, dryRun: failedDry, retry, confirm, titleRef, controlRef, placeRef, closeCard, phaseNow, stays, staysNow };
}
