import { useCallback, useEffect, useRef, useState } from 'react';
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
 *   shown        whether the control stands; an answer while it no longer does closes the card
 *   after(o, { move })  deleted or already gone: the toast, and unless move is false, the move to another page
 *   onReadStatus a 401 or a 403 goes to the gate
 *
 * It returns { open, press, keep, phase, outcome, retry, confirm, titleRef, controlRef, placeRef, closeCard, phaseNow }.
 * phase is reading, confirm, sending or failed; outcome is outcomeOf's reading of the last answer.
 *
 * useChange sends one call at a time and answers null to a send made while its call is out; null is never an answer
 * here. A press made while the last press's dry run is still out takes that dry run's answer (dryOut), and a second
 * "Delete {name}" while the delete is out does nothing (delOut). Once the page has gone, an answer moves no one: a
 * delete's toast still shows where the reader is, without the move and the focus; any other answer is dropped.
 */
export default function useConfirmDelete({ path, input, outcomeOf, shown, after, onReadStatus }) {
  const dry = useChange(path);
  const del = useChange(path);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState('reading');
  const [outcome, setOutcome] = useState(null);
  const focusNext = useRef(null);
  const phaseNow = useRef('reading');
  const dryOut = useRef(null);
  const delOut = useRef(null);
  const last = useRef('dry');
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
  // The card closes with nothing pending: its answers still out are dropped, and no focus move waits for it.
  const closeCard = useCallback(() => {
    run.current += 1;
    focusNext.current = null;
    setOpen(false);
    setOutcome(null);
    toPhase('reading');
  }, [toPhase]);
  const shownNow = useRef(shown);
  useEffect(() => { shownNow.current = shown; }, [shown]);

  // Focus goes to the card's title when it opens, to the panel in its place, and back to the control when it closes:
  // the render that draws the target moves it.
  const setFocus = (to) => { focusNext.current = to; };
  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    const back = opener.current && opener.current.isConnected !== false ? opener : controlRef;
    const target = { title: titleRef, place: placeRef, control: back }[to];
    if (target && target.current && typeof target.current.focus === 'function') {
      focusNext.current = null;
      target.current.focus();
    }
  });

  // An answer of the press's dry run or of the delete: the card's list, the blocked panel, a failure, or the move.
  // null is no answer (a send made while a call was out), and a later press or a close has made an answer stale.
  const settle = useCallback((a, mine) => {
    if (a === null || mine !== run.current) return;
    const o = outcomeOf(a);
    if (!mounted.current) {
      if (last.current === 'delete' && (o.kind === 'deleted' || o.kind === 'gone')) after(o, { move: false });
      return;
    }
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'deleted' || o.kind === 'gone') { after(o); return; }
    if (!shownNow.current) { closeCard(); return; }
    setOutcome(o);
    if (o.kind === 'confirm') toPhase('confirm');
    else { toPhase('failed'); setFocus('place'); }
  }, [outcomeOf, after, onReadStatus, closeCard, toPhase]);

  // One dry run out at a time: a press while one is out waits for it and takes its answer.
  const sendDry = dry.send;
  const runDry = useCallback(async () => {
    run.current += 1;
    const mine = run.current;
    last.current = 'dry';
    toPhase('reading');
    setOutcome(null);
    if (!dryOut.current) {
      const out = sendDry({ ...inputNow.current, dryRun: true });
      dryOut.current = out;
      out.then(() => { if (dryOut.current === out) dryOut.current = null; });
    }
    settle(await dryOut.current, mine);
  }, [sendDry, settle, toPhase]);

  const sendDelete = del.send;
  const confirm = useCallback(async () => {
    if (delOut.current) return;
    run.current += 1;
    const mine = run.current;
    last.current = 'delete';
    toPhase('sending');
    const out = sendDelete({ ...inputNow.current });
    delOut.current = out;
    const a = await out;
    delOut.current = null;
    settle(a, mine);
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

  return { open, press, keep, phase, outcome, retry, confirm, titleRef, controlRef, placeRef, closeCard, phaseNow };
}
