import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { readAdvancedCache, syncAdvancedCache, writeAdvancedCache } from '@tapestry/brainHome';
import { useAuth } from './AuthContext';

const DEFAULT_VALUE = {
  showAdvanced: false,
  loading: false,
  saveError: false,
  setShowAdvanced: () => {},
};

const AdvancedToolsContext = createContext(DEFAULT_VALUE);

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function useAdvancedTools() {
  return useContext(AdvancedToolsContext) || DEFAULT_VALUE;
}

export function AdvancedToolsProvider({ children }) {
  const { user, loading: authLoading } = useAuth() || {};
  const pubkey = user && typeof user.pubkey === 'string' ? user.pubkey : null;

  const [showAdvanced, setShowAdvancedState] = useState(() => (
    pubkey ? readAdvancedCache(getStorage(), pubkey) : false
  ));
  const [loading, setLoading] = useState(() => Boolean(authLoading || pubkey));
  const [saveError, setSaveError] = useState(false);
  const showAdvancedRef = useRef(showAdvanced);
  const userChangedRef = useRef(false);
  const saveSeqRef = useRef(0);

  showAdvancedRef.current = showAdvanced;

  useEffect(() => {
    userChangedRef.current = false;
    setSaveError(false);
    if (authLoading) {
      setLoading(true);
      return undefined;
    }
    if (!pubkey) {
      setShowAdvancedState(false);
      showAdvancedRef.current = false;
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    let live = true;
    (async () => {
      try {
        const res = await fetch('/api/user-prefs', { credentials: 'same-origin' });
        const data = await res.json();
        if (!live || userChangedRef.current) return;
        if (data && data.success && data.preferences) {
          const val = data.preferences.showAdvancedTools === true;
          setShowAdvancedState(val);
          showAdvancedRef.current = val;
          syncAdvancedCache(getStorage(), pubkey, val);
        } else {
          const fallback = readAdvancedCache(getStorage(), pubkey);
          setShowAdvancedState(fallback);
          showAdvancedRef.current = fallback;
        }
      } catch {
        if (!live || userChangedRef.current) return;
        const fallback = readAdvancedCache(getStorage(), pubkey);
        setShowAdvancedState(fallback);
        showAdvancedRef.current = fallback;
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, [authLoading, pubkey]);

  const setShowAdvanced = useCallback(async (next) => {
    const val = Boolean(next);
    const prev = showAdvancedRef.current;
    const seq = ++saveSeqRef.current;
    userChangedRef.current = true;
    setSaveError(false);
    setShowAdvancedState(val);
    showAdvancedRef.current = val;
    if (!pubkey) return;
    writeAdvancedCache(getStorage(), pubkey, val);
    let saved = false;
    try {
      const res = await fetch('/api/user-prefs', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showAdvancedTools: val }),
      });
      const body = await res.json().catch(() => null);
      saved = Boolean(res.ok && body && body.success === true);
    } catch {
      saved = false;
    }
    if (!saved && seq === saveSeqRef.current) {
      setShowAdvancedState(prev);
      showAdvancedRef.current = prev;
      writeAdvancedCache(getStorage(), pubkey, prev);
      setSaveError(true);
    }
  }, [pubkey]);

  return (
    <AdvancedToolsContext.Provider value={{ showAdvanced, loading, saveError, setShowAdvanced }}>
      {children}
    </AdvancedToolsContext.Provider>
  );
}

export default AdvancedToolsProvider;
