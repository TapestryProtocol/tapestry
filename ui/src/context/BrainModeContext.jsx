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

// The server answers within about 5 s, "starting" if its graph database hasn't. After twice that no answer is coming, and
// the read counts as failed, so a page that waits for it says so or goes back to what it was.
const ANSWER_LIMIT_MS = 10000;

async function fetchSetupStatus() {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), ANSWER_LIMIT_MS);
  try {
    const res = await fetch(STATUS_URL, { credentials: 'same-origin', signal: limit.signal });
    const body = await res.json().catch(() => null);
    if (res.ok && body && body.success === true && body.data) return { data: body.data };
    return { error: (body && body.error) || `HTTP ${res.status}`, status: res.status };
  } catch (err) {
    return { error: String((err && err.message) || err), status: null };
  } finally {
    clearTimeout(timer);
  }
}

function sameSetupData(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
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
  const sameTickPromiseRef = useRef(null);
  const lastFailureRef = useRef(null);
  const firmwareRef = useRef(firmware);
  const authLoadingRef = useRef(authLoading);
  const roleAllowedRef = useRef(roleAllowed);

  firmwareRef.current = firmware;
  authLoadingRef.current = authLoading;
  roleAllowedRef.current = roleAllowed;

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const refreshSetup = useCallback(() => {
    if (authLoadingRef.current || !roleAllowedRef.current) return Promise.resolve({});
    // Share one request only among callers in the same synchronous tick (for example
    // provider mount and Home mount). Any later call starts a fresh read that supersedes
    // earlier still-open reads.
    if (sameTickPromiseRef.current) return sameTickPromiseRef.current;

    const mine = ++reqIdRef.current;
    const p = (async () => {
      const got = await fetchSetupStatus();
      if (!mountedRef.current || mine !== reqIdRef.current) return got;

      if (got.data && typeof got.data.on === 'boolean') {
        lastFailureRef.current = null;
        writeBrainCache(getStorage(), getHost(), got.data.on);
        setState((prev) => {
          if (
            prev.onBrain === got.data.on &&
            prev.cachedYes === got.data.on &&
            prev.settled === true &&
            prev.setupError === null &&
            sameSetupData(prev.setupData, got.data)
          ) {
            return prev;
          }
          return {
            onBrain: got.data.on,
            cachedYes: got.data.on,
            settled: true,
            setupData: got.data,
            setupError: null,
          };
        });
        return got;
      }

      const errMsg = got.error || 'error';
      lastFailureRef.current = errMsg;
      const fw = firmwareRef.current;
      const cached = readBrainCache(getStorage(), getHost());
      if (fw === 'v2' || (cached === true && fw !== 'v1')) {
        setState({ onBrain: true, cachedYes: cached === true, settled: true, setupData: null, setupError: errMsg });
      } else {
        setState({ onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null });
      }
      return got;
    })();

    sameTickPromiseRef.current = p;
    Promise.resolve().then(() => {
      if (sameTickPromiseRef.current === p) sameTickPromiseRef.current = null;
    });
    return p;
  }, []);

  useEffect(() => {
    const cached = readBrainCache(getStorage(), host);
    if (authLoading) {
      lastFailureRef.current = null;
      setState((prev) => (
        prev.settled === false && prev.cachedYes === (cached === true) && prev.onBrain === false
          ? prev
          : { onBrain: false, cachedYes: cached === true, settled: false, setupData: null, setupError: null }
      ));
      return;
    }
    if (!roleAllowed) {
      reqIdRef.current += 1;
      sameTickPromiseRef.current = null;
      lastFailureRef.current = null;
      setState({ onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null });
      return;
    }
    refreshSetup();
  }, [authLoading, roleAllowed, user?.pubkey, host, refreshSetup]);

  useEffect(() => {
    if (firmware !== 'v2' || authLoading || !roleAllowed || !lastFailureRef.current) return;
    const errMsg = lastFailureRef.current;
    setState((prev) => (
      prev.onBrain === true && prev.settled === true && prev.setupError === errMsg && prev.setupData === null
        ? prev
        : { onBrain: true, cachedYes: prev.cachedYes, settled: true, setupData: null, setupError: errMsg }
    ));
  }, [firmware, authLoading, roleAllowed]);

  const checking = state.cachedYes && !state.settled;

  return (
    <BrainModeContext.Provider value={{ ...state, checking, refreshSetup }}>
      {children}
    </BrainModeContext.Provider>
  );
}

export default BrainModeProvider;
