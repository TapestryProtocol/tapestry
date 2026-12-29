import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { conceptsPath } from '@tapestry/explorerAddress';
import { deleteAsks, deleteOutcome, deleteShown } from '@tapestry/explorerChange';
import { WORDS } from '@tapestry/explorerWords';
import { useSafetyFollow } from './FirmwareSafetyContext';
import { useGraph } from './GraphContext';
import { useToast } from './ToastContext';
import useChange from './useChange';
import useConfirmDelete from './useConfirmDelete';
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
 * placeRef, heldConcept, pageTitleRef, titleTakesFocus }. open is true only while the card stands under a shown control,
 * or stays without it. phase is reading, confirm, sending or failed; outcome is deleteOutcome's reading of the last
 * answer. pageTitleRef is for the word's title, where focus goes when a card kept without its control closes;
 * titleTakesFocus says the title takes focus then (tabIndex -1), since the check hides the control.
 *
 * The card's state machine (one dry run and one delete out at a time, stale answers dropped, the focus moves, an
 * answer after the page has gone) is useConfirmDelete's, which a concept's delete shares (tapestry-explorer-change #11;
 * ADR tapestry-explorer-change/0011 Decision 8).
 *
 * A change of firmware safety reads the word's page again, and so sends the check again (story firmware-safety-switch
 * #3; ADR firmware-safety-switch/0003 § 4). That re-read keeps an open card open, unless the new check hides the control.
 * A card whose delete is out, that shows a lock refusal, or that shows the panel its delete's answer brought once the
 * control had gone, stays even then, and through a re-read of the word, until the reader closes it (review round 2; ADR
 * firmware-safety-switch/0003 Amendment 2).
 *
 * The check sends acceptBreaking: true, as the press's dry run does (story firmware-safety-switch #4; ADR
 * firmware-safety-switch/0004 § 1a): a load-bearing delete answers would-delete naming `loadBearing`, so the control
 * shows, and the card asks first.
 */

const DELETE = '/api/tapestry/graph/delete-node';

export default function useDeleteWord({ nodeKey, data, role, name, onReadStatus }) {
  const asks = deleteAsks(role, data);
  const check = useChange(DELETE, { keepToast: true });
  const { link } = useTrailLinks();
  const { graphKey } = useGraph();
  const { show } = useToast();
  const navigate = useNavigate();
  // The check's last answer. A re-read of the word sends the check again; the control stays as it was till that answers.
  const [checked, setChecked] = useState(null);
  const shown = asks && !!checked && checked.shown;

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

  const pageTitleRef = useRef(null);
  const card = useConfirmDelete({ path: DELETE, input: { node: nodeKey }, outcomeOf: deleteOutcome, shown, after, onReadStatus, fallbackRef: pageTitleRef });
  const { closeCard, staysNow } = card;

  // The check: once for the word as the page read it, again when the page reads it again. OneWord is keyed by the node,
  // so every answer is this word's; one still out when the page reads again is its answer (a second send waits on it,
  // as useChange sends one call at a time, and gives null).
  const sendCheck = check.send;
  const mounted = useRef(true);
  // Set by a change of the switch, and spent by the re-read of the word that change sends.
  const followed = useRef(false);
  useSafetyFollow(() => { followed.current = true; });
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    followed.current = false;
    if (!asks) return;
    sendCheck({ node: nodeKey, dryRun: true, acceptBreaking: true }).then((a) => {
      if (!mounted.current || !a) return;
      if (a.kind === 'gate') { onReadStatus(a.status); return; }
      const s = deleteShown(a);
      setChecked({ shown: s });
      // A re-read that hides the control closes an open card, unless it stays: its delete is out (that answer still
      // decides), or it shows a lock refusal or its delete's answer.
      if (!s && !staysNow()) closeCard();
    });
    // The word read again, or the reader's role changed: a card still open belongs to the last reading, so it closes.
    // A re-read a change of the switch sent leaves it to the new check. A card that stays is left as it is.
    return () => { if (!followed.current && !staysNow()) closeCard(); };
  }, [asks, nodeKey, data, sendCheck, onReadStatus, closeCard, staysNow]);

  // CH47's concept: the first protected concept the refusal names that the word is an element of, else its first.
  const { outcome } = card;
  const concepts = data && Array.isArray(data.concepts) ? data.concepts : [];
  const held = outcome && outcome.kind === 'held' && Array.isArray(outcome.concepts)
    ? outcome.concepts.map((k) => concepts.find((c) => c.tapestryKey === k)).find(Boolean)
    : null;
  const heldConcept = (held || concepts[0] || {}).name || WORDS.X84;

  return {
    shown,
    open: card.open && (shown || card.stays),
    press: card.press,
    keep: card.keep,
    phase: card.phase,
    outcome,
    dryRun: card.dryRun,
    retry: card.retry,
    confirm: card.confirm,
    titleRef: card.titleRef,
    controlRef: card.controlRef,
    placeRef: card.placeRef,
    heldConcept,
    pageTitleRef,
    titleTakesFocus: asks && !!checked && !checked.shown,
  };
}
