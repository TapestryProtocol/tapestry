import { useState, useEffect } from 'react';
import { fetchFirmwareConcept } from '../../api/firmwareConcept';

/**
 * The tapestry concept's place on this instance, as the server answers it (ADR
 * graph-operations-first-slice/0113 Decision 12): { loading, error, installed, address,
 * relayAddress }. The directory scans by the address and the create form tags a new Tapestry
 * with it; neither builds it. When the read fails, `relayAddress` is the address the server's
 * failed answer still gave (Amendment 2): the directory lists the own Tapestries the relay holds
 * there. It is null when the answer gave none.
 */
export default function useTapestryConcept() {
  const [state, setState] = useState({ loading: true, error: null, installed: false, address: null, relayAddress: null });

  useEffect(() => {
    let cancelled = false;
    fetchFirmwareConcept('tapestry')
      .then(({ installed, address }) => {
        if (!cancelled) setState({ loading: false, error: null, installed, address, relayAddress: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err?.message || 'Failed to read the tapestry concept', installed: false, address: null, relayAddress: err?.address || null });
      });
    return () => { cancelled = true; };
  }, []);

  return state;
}
