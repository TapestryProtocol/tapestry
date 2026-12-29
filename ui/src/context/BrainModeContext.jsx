import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isOwnerOrAdmin, readBrainCache, writeBrainCache } from '@tapestry/brainHome';
import { useAuth } from './AuthContext';
import { useConfig } from './ConfigContext';

const STATUS_URL = '/api/tapestry/lifecycle/setup-status';

const DEFAULT_VALUE = {
  onBrain: false,
  checking: false,
  setupData: null,
  setupError: null,
  refreshSetup: async () => ({}),
};

const BrainModeContext = createContext(DEFAULT_VALUE);

function getHost() {
  try {
    return typeof window !== 'undefined' && window.location ? window.location.host : '';
  } catch {
    return '';
  }
}

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

async function fetchSetupStatus() {
  try {
    const res = await fetch(STATUS_URL, { credentials: 'same-origin' });
    const body = await res.json().catch(() => null);
    if (res.ok && body && body.success === true && body.data) return { data: body.data };
    return { error: (body && body.error) || `HTTP ${res.status}`, status: res.status };
  } catch (err) {
    return { error: String((err && err.message) || err), status: null };
  }
}

export function useBrainMode() {
  return useContext(BrainModeContext) || DEFAULT_VALUE;
}

export function useSearchHref() {
  const { onBrain } = useBrainMode();
  return onBrain ? '/search' : '/';
}

export function BrainModeProvider({ children }) {
  const { user, loading: authLoading } = useAuth() || {};
  const { firmware } = useConfig() || {};
  const host = getHost();
  const initialCached = readBrainCache(getStorage(), host);
  const roleAllowed = isOwnerOrAdmin(user);

  const [state, setState] = useState(() => {
    if (authLoading) {
      if (initialCached === false || firmware === 'v1') {
        return { onBrain: false, checking: false, setupData: null, setupError: null };
      }
      return { onBrain: false, checking: true, setupData: null, setupError: null };
    }
    if (!roleAllowed) {
      return { onBrain: false, checking: false, setupData: null, setupError: null };
    }
    if (initialCached === false || (initialCached === null && firmware === 'v1')) {
      return { onBrain: false, checking: false, setupData: null, setupError: null };
    }
    if (initialCached === true) {
      return { onBrain: true, checking: false, setupData: null, setupError: null };
    }
    return { onBrain: false, checking: true, setupData: null, setupError: null };
  });

  const mountedRef = useRef(true);
  const reqIdRef = useRef(0);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const refreshSetup = useCallback(async () => {
    const mine = ++reqIdRef.current;
    const got = await fetchSetupStatus();
    if (!mountedRef.current || mine !== reqIdRef.current) return got;
    const cached = readBrainCache(getStorage(), getHost());
    if (got.data && typeof got.data.on === 'boolean') {
      writeBrainCache(getStorage(), getHost(), got.data.on);
      setState({
        onBrain: got.data.on,
        checking: false,
        setupData: got.data,
        setupError: null,
      });
      return got;
    }
    if (cached === false || firmware === 'v1') {
      setState({ onBrain: false, checking: false, setupData: null, setupError: null });
    } else {
      setState({ onBrain: true, checking: false, setupData: null, setupError: got.error || 'error' });
    }
    return got;
  }, [firmware]);

  useEffect(() => {
    const cached = readBrainCache(getStorage(), host);
    if (authLoading) {
      if (cached === false || firmware === 'v1') {
        setState({ onBrain: false, checking: false, setupData: null, setupError: null });
      } else {
        setState((prev) => (prev.checking ? prev : { onBrain: false, checking: true, setupData: null, setupError: null }));
      }
      return;
    }
    if (!roleAllowed) {
      setState({ onBrain: false, checking: false, setupData: null, setupError: null });
      return;
    }
    refreshSetup();
  }, [authLoading, roleAllowed, user?.pubkey, host, firmware, refreshSetup]);

  return (
    <BrainModeContext.Provider value={{ ...state, refreshSetup }}>
      {children}
    </BrainModeContext.Provider>
  );
}

export default BrainModeProvider;
