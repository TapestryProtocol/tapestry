import { useState, useEffect } from 'react';
import { fetchFirmwareConcept } from '../../api/firmwareConcept';

/**
 * The tapestry concept's place on this instance, as the server answers it (ADR
 * graph-operations-first-slice/0113 Decision 12): { loading, error, installed, address }.
 * The directory scans by the address and the create form tags a new Tapestry with it; neither
 * builds it.
 */
export default function useTapestryConcept() {
  const [state, setState] = useState({ loading: true, error: null, installed: false, address: null });

  useEffect(() => {
    let cancelled = false;
    fetchFirmwareConcept('tapestry')
      .then(({ installed, address }) => {
        if (!cancelled) setState({ loading: false, error: null, installed, address });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err?.message || 'Failed to read the tapestry concept', installed: false, address: null });
      });
    return () => { cancelled = true; };
  }, []);

  return state;
}
