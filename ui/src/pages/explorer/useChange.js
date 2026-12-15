import { useCallback, useEffect, useRef, useState } from 'react';
import { answerOf } from '@tapestry/explorerChange';
import { useToast } from './ToastContext';

/**
 * Send one change through an operation's web route (ADR tapestry-explorer-change/0004 Decision 6): a POST with a JSON
 * body and the session's cookie, as src/operations/http.js requires. One call at a time. Starting a change takes the
 * toast away (design guide, "The toast": the next change). send resolves to explorerChange.answerOf's reading of the
 * answer, which never carries the operation's own words.
 */
export default function useChange(path) {
  const [state, setState] = useState('idle');
  const busy = useRef(false);
  const live = useRef(true);
  const { clear } = useToast();
  useEffect(() => () => { live.current = false; }, []);
  const send = useCallback(async (inputs) => {
    if (busy.current) return null;
    busy.current = true;
    clear();
    setState('sending');
    let status = 0;
    let body = null;
    let failed = null;
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(inputs),
      });
      status = res.status;
      try { body = await res.json(); } catch { body = null; }
    } catch (err) {
      failed = (err && err.message) || 'Network error';
    }
    busy.current = false;
    if (live.current) setState('idle');
    return answerOf(status, body, failed);
  }, [path, clear]);
  return { state, sending: state === 'sending', send };
}
