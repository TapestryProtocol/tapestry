import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { readAdvancedCache, writeAdvancedCache } from '@tapestry/brainHome';
import { useAuth } from './AuthContext';

const DEFAULT_VALUE = {
  showAdvanced: false,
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
  const { user } = useAuth() || {};
  const pubkey = user && typeof user.pubkey === 'string' ? user.pubkey : null;

  const [showAdvanced, setShowAdvancedState] = useState(() => (
    pubkey ? readAdvancedCache(getStorage(), pubkey) : false
  ));
  const userChangedRef = useRef(false);

  useEffect(() => {
    userChangedRef.current = false;
    if (!pubkey) {
      setShowAdvancedState(false);
      return;
    }
    setShowAdvancedState(readAdvancedCache(getStorage(), pubkey));
    let live = true;
    (async () => {
      try {
        const res = await fetch('/api/user-prefs', { credentials: 'same-origin' });
        const data = await res.json();
        if (!live || userChangedRef.current) return;
        if (data && data.success && data.preferences) {
          const val = data.preferences.showAdvancedTools === true;
          setShowAdvancedState(val);
          writeAdvancedCache(getStorage(), pubkey, val);
        }
      } catch {
        // Keep cached value on transient read error.
      }
    })();
    return () => { live = false; };
  }, [pubkey]);

  const setShowAdvanced = useCallback((next) => {
    const val = Boolean(next);
    userChangedRef.current = true;
    setShowAdvancedState(val);
    if (!pubkey) return;
    writeAdvancedCache(getStorage(), pubkey, val);
    fetch('/api/user-prefs', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showAdvancedTools: val }),
    }).catch(() => {});
  }, [pubkey]);

  return (
    <AdvancedToolsContext.Provider value={{ showAdvanced, setShowAdvanced }}>
      {children}
    </AdvancedToolsContext.Provider>
  );
}

export default AdvancedToolsProvider;
