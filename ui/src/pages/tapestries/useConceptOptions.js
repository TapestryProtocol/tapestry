import { useState, useEffect } from 'react';
import { useConfig } from '../../context/ConfigContext';
import { queryRelay } from '../../api/relay';
import { fetchConceptHeaders } from '../../api/conceptHeaders';
import { mergeConceptOptions } from './conceptOptions.mjs';

/**
 * The ONE shared concept-picker loader (ADR tapestries/0005 Decision 4) — the create form,
 * the add-a-concept affordance and the take-a-concept-out control read the same options and
 * the same typeahead data, with no second copy to drift.
 *
 * The options are the instance's own concepts, read from two sources (ADR tapestries/0008
 * Decision 1-A, superseding the relay-only read of ADR tapestries/0003 Decision 1): the
 * graph's concept headers — the definitive copy, which includes concepts with no event
 * behind them (BIBLE §30) — and the relay's kind-39998 header events, so a header only the
 * relay holds is still offered. The merge and the option shape live in conceptOptions.mjs.
 */
export default function useConceptOptions() {
  const { taPubkey } = useConfig();
  const [concepts, setConcepts] = useState([]);
  const [conceptsLoading, setConceptsLoading] = useState(true);
  const [conceptsError, setConceptsError] = useState(null);

  useEffect(() => {
    if (!taPubkey) return; // wait for the runtime-resolved TA pubkey (never hardcode)
    let cancelled = false;

    (async () => {
      setConceptsLoading(true);
      setConceptsError(null);
      try {
        // Each load settles on its own: one source failing leaves the other's concepts pickable.
        const [graph, relay] = await Promise.allSettled([
          fetchConceptHeaders(),
          queryRelay({ kinds: [39998], authors: [taPubkey] }),
        ]);
        if (cancelled) return;
        if (graph.status === 'rejected' && relay.status === 'rejected') {
          setConceptsError(graph.reason?.message || relay.reason?.message || 'Failed to load concepts');
        } else {
          setConcepts(mergeConceptOptions({
            graphHeaders: graph.status === 'fulfilled' ? graph.value : undefined,
            relayEvents: relay.status === 'fulfilled' ? relay.value : undefined,
            taPubkey,
          }));
        }
      } catch (err) {
        // Building the options threw: say so, as the relay-only loader did, and never leave the picker loading.
        if (!cancelled) setConceptsError(err?.message || 'Failed to load concepts');
      } finally {
        if (!cancelled) setConceptsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [taPubkey]);

  return { concepts, conceptsLoading, conceptsError };
}
