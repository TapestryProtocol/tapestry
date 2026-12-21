import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { conceptsPath } from '@tapestry/explorerAddress';
import { conceptDeleteOutcome } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import { useToast } from './ToastContext';
import useConfirmDelete from './useConfirmDelete';
import { useTrailLinks } from './useTrail';

/**
 * Deleting a concept from its page (tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decisions 8 and
 * 10). useConfirmDelete's card over delete-concept: the control shows by the page read's facts (`shown`, from
 * conceptControls), so no check is sent as the page opens. Deleted, the Explorer opens the Concepts page of the graph
 * in view with the toast CH297 (CH298 after it when letters stay), and focus on that card's head; already gone, the same
 * page with CH299, "Close" alone and no tick (the ADR's owner decision 3). It never sends withLinks (decision 19).
 *
 * The card closes when its control goes, as a word's does (story firmware-safety-switch #3, review round 1; ADR
 * firmware-safety-switch/0003 § 4), unless its delete is out: that answer still decides. So it never comes back holding
 * an old dry run. A card that shows a lock refusal, or the panel its delete's answer brought once the control had gone,
 * stays until the reader closes it, and focus then goes to the title, `pageTitleRef`, as its control is not drawn
 * (review round 2; ADR firmware-safety-switch/0003 Amendment 2). It closes through closeWithControl, so a later press
 * runs a new dry run rather than take the answer of one this card left out (Amendment 2, item 3; review round 10,
 * finding 31).
 */

const DELETE = '/api/tapestry/graph/delete-concept';

export default function useDeleteConcept({ conceptKey, name, shown, onReadStatus, pageTitleRef = null }) {
  const { link } = useTrailLinks();
  const { graphKey } = useGraph();
  const { show } = useToast();
  const navigate = useNavigate();

  const after = useCallback((o, { move = true } = {}) => {
    const to = conceptsPath(graphKey);
    const closeLabel = fill(WORDS.CH153, { concept: name });
    const toast = o.kind === 'deleted'
      ? {
        template: o.letters ? `${WORDS.CH297} ${WORDS.CH298}` : WORDS.CH297,
        name,
        values: { concept: name },
        change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null,
        closeLabel,
      }
      : { template: WORDS.CH299, name, values: { concept: name }, change: null, closeLabel, tick: false };
    if (!move) { show(toast); return; }
    show(toast, { path: to });
    navigate(to, { state: { focus: 'concepts-head' } });
  }, [link, graphKey, name, show, navigate]);

  const card = useConfirmDelete({ path: DELETE, input: { concept: conceptKey }, outcomeOf: conceptDeleteOutcome, shown, after, onReadStatus, fallbackRef: pageTitleRef });
  const { open, closeWithControl, staysNow } = card;
  useEffect(() => {
    if (!shown && open && !staysNow()) closeWithControl();
  }, [shown, open, closeWithControl, staysNow]);
  return { ...card, shown, open: card.open && (shown || card.stays) };
}
