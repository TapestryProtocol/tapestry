import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isOwnerOrAdmin, readBrainCache, writeBrainCache } from '@tapestry/brainHome';
import { useAuth } from './AuthContext';
import { useConfig } from './ConfigContext';

const STATUS_URL = '/api/tapestry/lifecycle/setup-status';

const DEFAULT_VALUE = {
  onBrain: false,
  checking: false,
  cachedYes: false,
  settled: true,
  setupData: null,
  setupError: null,
  refreshSetup: async () => ({}),
  consumeFreshSetup: () => false,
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
      return { onBrain: false, cachedYes: initialCached === true, settled: false, setupData: null, setupError: null };
    }
    if (!roleAllowed) {
      return { onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null };
    }
    return { onBrain: false, cachedYes: initialCached === true, settled: false, setupData: null, setupError: null };
  });

  const mountedRef = useRef(true);
  const reqIdRef = useRef(0);
  const freshForHomeMountRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const consumeFreshSetup = useCallback(() => {
    if (freshForHomeMountRef.current) {
      freshForHomeMountRef.current = false;
      return true;
    }
    return false;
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
        cachedYes: got.data.on,
        settled: true,
        setupData: got.data,
        setupError: null,
      });
      return got;
    }
    if (cached === false || firmware === 'v1') {
      setState({ onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null });
    } else if (cached === true || firmware === 'v2') {
      setState({ onBrain: true, cachedYes: cached === true, settled: true, setupData: null, setupError: got.error || 'error' });
    } else {
      setState({ onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null });
    }
    return got;
  }, [firmware]);

  useEffect(() => {
    const cached = readBrainCache(getStorage(), host);
    if (authLoading) {
      setState((prev) => (
        prev.settled === false && prev.cachedYes === (cached === true) && prev.onBrain === false
          ? prev
          : { onBrain: false, cachedYes: cached === true, settled: false, setupData: null, setupError: null }
      ));
      return;
    }
    if (!roleAllowed) {
      writeBrainCache(getStorage(), host, false);
      setState({ onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null });
      return;
    }
    let isHome = false;
    try {
      isHome = typeof window !== 'undefined' && window.location && window.location.pathname === '/';
    } catch {
      isHome = false;
    }
    freshForHomeMountRef.current = isHome;
    refreshSetup();
  }, [authLoading, roleAllowed, user?.pubkey, host, firmware, refreshSetup]);

  const checking = state.cachedYes && !state.settled;

  return (
    <BrainModeContext.Provider value={{ ...state, checking, refreshSetup, consumeFreshSetup }}>
      {children}
    </BrainModeContext.Provider>
  );
}

export default BrainModeProvider;
