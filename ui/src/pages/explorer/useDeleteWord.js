import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { conceptsPath } from '@tapestry/explorerAddress';
import { deleteAsks, deleteOutcome, deleteShown } from '@tapestry/explorerChange';
import { WORDS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * Deleting a word from its page (tapestry-explorer-change #7; ADR tapestry-explorer-change/0007 Decisions 1, 2, 5, 6
 * and 8). For a writer on one of the instance's own words whose place is an element (deleteAsks), the page asks
 * delete-node's dry run once, as a check that leaves the toast, and shows "Delete {name}…" only when it answers
 * would-delete or blocked (deleteShown). Pressing the control opens the confirm card and sends a fresh dry run, whose
 * answer the card lists; "Delete {name}" sends the delete. Deleted or already gone, the Explorer opens the Elements tab
 * of the first concept the answer names, with the toast, and focus on that card's head.
 *
 * It returns what the head draws: { shown, open, press, keep, phase, outcome, retry, confirm, titleRef, controlRef,
 * placeRef, heldConcept }. open is true only while the card stands under a shown control. phase is reading, confirm,
 * sending or failed; outcome is deleteOutcome's reading of the last answer.
 *
 * useChange sends one call at a time and answers null to a send made while its call is out; null is never an answer
 * here. A press made while the last press's dry run is still out takes that dry run's answer (dryOut), and a second
 * "Delete {name}" while the delete is out does nothing (delOut). Once the page has gone, an answer moves no one: a
 * delete's toast still shows where the reader is, without the move and the focus; any other answer is dropped.
 */

const DELETE = '/api/tapestry/graph/delete-node';

export default function useDeleteWord({ nodeKey, data, role, name, onReadStatus }) {
  const asks = deleteAsks(role, data);
  const check = useChange(DELETE, { keepToast: true });
  const dry = useChange(DELETE);
  const del = useChange(DELETE);
  const { link } = useTrailLinks();
  const { graphKey } = useGraph();
  const { show } = useToast();
  const navigate = useNavigate();
  // The check's last answer. A re-read of the word sends the check again; the control stays as it was till that answers.
  const [checked, setChecked] = useState(null);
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

  // The check: once for the word as the page read it, again when the page reads it again. OneWord is keyed by the node,
  // so every answer is this word's; one still out when the page reads again is its answer (a second send waits on it,
  // as useChange sends one call at a time, and gives null).
  const sendCheck = check.send;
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
  useEffect(() => {
    if (!asks) return;
    sendCheck({ node: nodeKey, dryRun: true }).then((a) => {
      if (!mounted.current || !a) return;
      if (a.kind === 'gate') { onReadStatus(a.status); return; }
      const s = deleteShown(a);
      setChecked({ shown: s });
      // A re-read that hides the control closes an open card, unless its delete is out: that answer still decides.
      if (!s && phaseNow.current !== 'sending') closeCard();
    });
    // The word read again, or the reader's role changed: a card still open belongs to the last reading, so it closes.
    return () => { if (phaseNow.current !== 'sending') closeCard(); };
  }, [asks, nodeKey, data, sendCheck, onReadStatus, closeCard]);
  const shown = asks && !!checked && checked.shown;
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

  // Deleted or already gone: the toast, and unless the page has gone, the move to the concept's page and its focus.
  const after = useCallback((o, { move = true } = {}) => {
    const c = o.concept;
    const target = c ? link({ concept: c.concept, tab: 'elements' }, { name: c.name }) : { to: conceptsPath(graphKey), state: undefined };
    const path = String(target.to).split('?')[0];
    const toast = o.kind === 'deleted'
      ? {
        template: o.letterRemains ? `${WORDS.CH138} ${WORDS.CH139}` : WORDS.CH138,
        name,
        change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null,
      }
      : { template: WORDS.CH140, name };
    if (!move) { show(toast); return; }
    show(toast, { path });
    navigate(target.to, { state: { ...(target.state || {}), ...(c ? { focus: 'elements-head' } : {}) } });
  }, [link, graphKey, name, show, navigate]);

  // An answer of the press's dry run or of the delete: the card's list, the blocked panel, a failure, or the move.
  // null is no answer (a send made while a call was out), and a later press or a close has made an answer stale.
  const settle = useCallback((a, mine) => {
    if (a === null || mine !== run.current) return;
    const o = deleteOutcome(a);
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
  }, [after, onReadStatus, closeCard, toPhase]);

  // One dry run out at a time: a press while one is out waits for it and takes its answer.
  const sendDry = dry.send;
  const runDry = useCallback(async () => {
    run.current += 1;
    const mine = run.current;
    last.current = 'dry';
    toPhase('reading');
    setOutcome(null);
    if (!dryOut.current) {
      const out = sendDry({ node: nodeKey, dryRun: true });
      dryOut.current = out;
      out.then(() => { if (dryOut.current === out) dryOut.current = null; });
    }
    settle(await dryOut.current, mine);
  }, [sendDry, nodeKey, settle, toPhase]);

  const sendDelete = del.send;
  const confirm = useCallback(async () => {
    if (delOut.current) return;
    run.current += 1;
    const mine = run.current;
    last.current = 'delete';
    toPhase('sending');
    const out = sendDelete({ node: nodeKey });
    delOut.current = out;
    const a = await out;
    delOut.current = null;
    settle(a, mine);
  }, [sendDelete, nodeKey, settle, toPhase]);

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

  // CH47's concept: the first protected concept the refusal names that the word is an element of, else its first.
  const concepts = data && Array.isArray(data.concepts) ? data.concepts : [];
  const held = outcome && outcome.kind === 'held' && Array.isArray(outcome.concepts)
    ? outcome.concepts.map((k) => concepts.find((c) => c.tapestryKey === k)).find(Boolean)
    : null;
  const heldConcept = (held || concepts[0] || {}).name || WORDS.X84;

  return { shown, open: open && shown, press, keep, phase, outcome, retry, confirm, titleRef, controlRef, placeRef, heldConcept };
}
