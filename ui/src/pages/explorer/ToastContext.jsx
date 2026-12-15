import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Toast from './Toast';

/**
 * The Explorer's one toast (tapestry-explorer-change #4; ADR tapestry-explorer-change/0004 Decision 9; design guide,
 * "The toast"). ExplorerPage wraps its outlet in ToastProvider, so every change screen shows its answer the same way:
 * useToast() gives { show(toast, { path }), clear() }; `path`, when given, is the page the toast belongs to. One toast
 * at a time: a new one replaces it. It never times out; it goes on "Close", when the next change starts (useChange
 * clears it), or when the reader leaves the page (the path changes).
 *
 * The toast stands in its own live region, role status, polite and atomic, so assistive technology reads it once when
 * it arrives. The region stands only while a toast does: the Explorer leaves no empty element outside aria-hidden
 * (tapestry-explorer-read #1's page suite, P16).
 * A toast may also name its page as `at`, which `path` names when given (story tapestry-explorer-change #15; ADR
 * tapestry-explorer-change/0015 Decision 8), and `tick: false` draws it without its tick.
 * A toast is { template, name, open, change, values, closeLabel }: the words (CH35, CH37, CH72, CH66 or CH68), the node's
 * name, the words' other slots (values, such as { concept }), the link props of "Open {name}" and "See the change", which
 * the screen that changed builds through its trail links, and "Close"'s accessible name when not CH64's (CH67).
 */

const ToastContext = createContext(null);
const NONE = { show: () => {}, clear: () => {} };

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const { pathname } = useLocation();
  const shownAt = useRef(pathname);
  useEffect(() => {
    if (shownAt.current !== pathname) { shownAt.current = pathname; setToast(null); }
  }, [pathname]);
  // A toast shown as the screen moves to another page names that page's path, so the move keeps it (ADR
  // tapestry-explorer-change/0007 Decision 6: after a delete, the concept's page shows the toast).
  const show = useCallback((t, { path } = {}) => {
    const at = typeof path === 'string' && path !== '' ? path : t && typeof t.at === 'string' && t.at !== '' ? t.at : null;
    if (at) shownAt.current = at;
    setToast(t);
  }, []);
  const clear = useCallback(() => setToast(null), []);
  const value = useMemo(() => ({ show, clear }), [show, clear]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="explorer-toast-region" role="status" aria-live="polite" aria-atomic="true">
          <Toast toast={toast} onClose={clear} tick={toast.tick !== false} />
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext) || NONE;
}

export default ToastContext;
