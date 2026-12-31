import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isOwnerOrAdmin, readBrainCache, wearTabIcon, writeBrainCache } from '@tapestry/brainHome';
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

function startSetupStatusRead(externalSignal) {
  if (externalSignal && externalSignal.aborted) {
    return {
      abort: () => {},
      promise: Promise.resolve({ error: 'aborted', status: null }),
    };
  }
  const limit = new AbortController();
  let timer = null;
  let onExternalAbort = null;
  let onLimitAbort = null;

  const abort = () => {
    if (!limit.signal.aborted) limit.abort();
  };

  if (externalSignal) {
    onExternalAbort = () => abort();
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const onAbort = new Promise((_, reject) => {
    onLimitAbort = () => reject(new Error('aborted'));
    limit.signal.addEventListener('abort', onLimitAbort, { once: true });
  });
  onAbort.catch(() => {});

  timer = setTimeout(abort, ANSWER_LIMIT_MS);

  const promise = (async () => {
    try {
      const res = await Promise.race([
        fetch(STATUS_URL, { credentials: 'same-origin', signal: limit.signal }),
        onAbort,
      ]);
      const body = await Promise.race([
        res.json().catch(() => null),
        onAbort,
      ]);
      if (res.ok && body && body.success === true && body.data) return { data: body.data };
      return { error: (body && body.error) || `HTTP ${res.status}`, status: res.status };
    } catch (err) {
      return { error: String((err && err.message) || err), status: null };
    } finally {
      if (timer !== null) clearTimeout(timer);
      if (externalSignal && onExternalAbort) externalSignal.removeEventListener('abort', onExternalAbort);
      if (onLimitAbort) limit.signal.removeEventListener('abort', onLimitAbort);
    }
  })();

  return { abort, promise };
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
  const activeAbortsRef = useRef(new Set());
  const lastFailureRef = useRef(null);
  const firmwareRef = useRef(firmware);
  const authLoadingRef = useRef(authLoading);
  const roleAllowedRef = useRef(roleAllowed);

  firmwareRef.current = firmware;
  authLoadingRef.current = authLoading;
  roleAllowedRef.current = roleAllowed;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const abort of activeAbortsRef.current) abort();
      activeAbortsRef.current.clear();
    };
  }, []);

  const refreshSetup = useCallback((opts) => {
    if (authLoadingRef.current || !roleAllowedRef.current) return Promise.resolve({});
    const signal = opts && opts.signal ? opts.signal : null;
    // Share one request only among callers in the same synchronous tick (for example
    // provider mount and Home mount). Any later call starts a fresh read that supersedes
    // earlier still-open reads.
    if (!signal && sameTickPromiseRef.current) return sameTickPromiseRef.current;

    const mine = ++reqIdRef.current;
    const { abort, promise } = startSetupStatusRead(signal);
    activeAbortsRef.current.add(abort);
    const p = (async () => {
      let got;
      try {
        got = await promise;
      } finally {
        activeAbortsRef.current.delete(abort);
      }
      if (!mountedRef.current || mine !== reqIdRef.current || (signal && signal.aborted)) return got;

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
      setState((prev) => {
        const wasOnBrain = prev.onBrain || prev.cachedYes;
        if (fw === 'v2' || ((cached === true || wasOnBrain) && fw !== 'v1')) {
          return { onBrain: true, cachedYes: cached === true || prev.cachedYes, settled: true, setupData: null, setupError: errMsg };
        }
        return { onBrain: false, cachedYes: false, settled: true, setupData: null, setupError: null };
      });
      return got;
    })();

    if (!signal) {
      sameTickPromiseRef.current = p;
      Promise.resolve().then(() => {
        if (sameTickPromiseRef.current === p) sameTickPromiseRef.current = null;
      });
    }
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

  // Until there is an answer the tab keeps the icon the page came with: the server has put the brain's there for whoever
  // may know (ADR brain-home/0006).
  useEffect(() => {
    if (state.settled) wearTabIcon(document, state.onBrain);
  }, [state.settled, state.onBrain]);

  const checking = state.cachedYes && !state.settled;

  return (
    <BrainModeContext.Provider value={{ ...state, checking, refreshSetup }}>
      {children}
    </BrainModeContext.Provider>
  );
}

export default BrainModeProvider;
