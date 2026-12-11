import { useState, useEffect } from 'react';
import { fetchConceptHeaders } from '../../api/conceptHeaders';
import { conceptOptionsFromHeaders } from './conceptOptions.mjs';

/**
 * The ONE shared concept-picker loader (ADR tapestries/0005 Decision 4) — the create form,
 * the add-a-concept affordance and the take-a-concept-out control read the same options and
 * the same typeahead data, with no second copy to drift.
 *
 * The options are the instance's own concepts, read from the graph's concept headers alone
 * (ADR graph-operations-first-slice/0113 Decision 2): the graph is the definitive copy (BIBLE
 * §30), and the server marks which headers are the instance's own. A concept with no letter is
 * offered; one that only an old letter names is not. The option shape lives in conceptOptions.mjs.
 */
export default function useConceptOptions() {
  const [concepts, setConcepts] = useState([]);
  const [conceptsLoading, setConceptsLoading] = useState(true);
  const [conceptsError, setConceptsError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setConceptsLoading(true);
      setConceptsError(null);
      try {
        const headers = await fetchConceptHeaders();
        if (cancelled) return;
        setConcepts(conceptOptionsFromHeaders({ graphHeaders: headers }));
      } catch (err) {
        // The read failed, or building the options threw: say so, and never leave the picker loading.
        if (!cancelled) setConceptsError(err?.message || 'Failed to load concepts');
      } finally {
        if (!cancelled) setConceptsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  return { concepts, conceptsLoading, conceptsError };
}
