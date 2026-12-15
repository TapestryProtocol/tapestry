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
 * placeRef, heldConcept }. phase is reading, confirm, sending or failed; outcome is deleteOutcome's reading of the last
 * answer.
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
  const last = useRef('dry');
  const run = useRef(0);
  const titleRef = useRef(null);
  const controlRef = useRef(null);
  const placeRef = useRef(null);

  // The check: once for the word as the page read it, again when the page reads it again. OneWord is keyed by the node,
  // so every answer is this word's; one still out when the page reads again is its answer (a second send waits on it,
  // as useChange sends one call at a time, and gives null).
  const sendCheck = check.send;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!asks) return;
    sendCheck({ node: nodeKey, dryRun: true }).then((a) => {
      if (!mounted.current || !a) return;
      if (a.kind === 'gate') { onReadStatus(a.status); return; }
      setChecked({ shown: deleteShown(a) });
    });
  }, [asks, nodeKey, data, sendCheck, onReadStatus]);
  const shown = asks && !!checked && checked.shown;

  // Focus goes to the card's title when it opens, to the panel in its place, and back to the control when it closes:
  // the render that draws the target moves it.
  const setFocus = (to) => { focusNext.current = to; };
  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    const target = { title: titleRef, place: placeRef, control: controlRef }[to];
    if (target && target.current && typeof target.current.focus === 'function') {
      focusNext.current = null;
      target.current.focus();
    }
  });

  const after = useCallback((o) => {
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
    show(toast, { path });
    navigate(target.to, { state: { ...(target.state || {}), ...(c ? { focus: 'elements-head' } : {}) } });
  }, [link, graphKey, name, show, navigate]);

  // An answer of the press's dry run or of the delete: the card's list, the blocked panel, a failure, or the move.
  const settle = useCallback((a, mine) => {
    if (mine !== run.current) return;
    const o = deleteOutcome(a);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'deleted' || o.kind === 'gone') { after(o); return; }
    setOutcome(o);
    if (o.kind === 'confirm') setPhase('confirm');
    else { setPhase('failed'); setFocus('place'); }
  }, [after, onReadStatus]);

  const sendDry = dry.send;
  const runDry = useCallback(async () => {
    run.current += 1;
    const mine = run.current;
    last.current = 'dry';
    setPhase('reading');
    setOutcome(null);
    settle(await sendDry({ node: nodeKey, dryRun: true }), mine);
  }, [sendDry, nodeKey, settle]);

  const sendDelete = del.send;
  const confirm = useCallback(async () => {
    run.current += 1;
    const mine = run.current;
    last.current = 'delete';
    setPhase('sending');
    settle(await sendDelete({ node: nodeKey }), mine);
  }, [sendDelete, nodeKey, settle]);

  const keep = useCallback(() => {
    if (phase === 'sending') return;
    run.current += 1;
    setOpen(false);
    setOutcome(null);
    setPhase('reading');
    setFocus('control');
  }, [phase]);

  const press = useCallback(() => {
    if (open) { keep(); return; }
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

  return { shown, open, press, keep, phase, outcome, retry, confirm, titleRef, controlRef, placeRef, heldConcept };
}
