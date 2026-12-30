import { createContext, useContext, useState, useInsertionEffect, useCallback } from 'react';
import { DEFAULT_CHOICE, normalizeLook, writeStoredLook } from '@tapestry/look';
import { readBrowserLook, applyLook } from '../skins/skin';

/**
 * The Look setting (story brain-home #4, ADR brain-home/0002): Linen or Kilim, kept in this browser only.
 *
 * Reads this site's storage first, else the server-wide cookie set by the launch page, else Linen. Writes this site's
 * storage only and never writes a cookie. Delegates attribute updates to skins/skin.js.
 */

const LookContext = createContext({ look: DEFAULT_CHOICE, setLook: () => {} });

export function useLook() {
  return useContext(LookContext);
}

// Reaching window.localStorage itself throws when storage is blocked.
function browserStorage() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}

export function LookProvider({ children }) {
  const [look, setLookState] = useState(readBrowserLook);

  useInsertionEffect(() => {
    applyLook(look);
  }, [look]);

  const setLook = useCallback((value) => {
    const next = normalizeLook(value);
    applyLook(next); // immediately, before React re-renders
    writeStoredLook(browserStorage(), next); // site storage only; never writes cookies
    setLookState(next);
  }, []);

  return (
    <LookContext.Provider value={{ look, setLook }}>
      {children}
    </LookContext.Provider>
  );
}
