import { useCallback, useEffect, useRef, useState } from 'react';
import { answerOf } from '@tapestry/explorerChange';
import { useToast } from './ToastContext';

/**
 * Send one change through an operation's web route (ADR tapestry-explorer-change/0004 Decision 6): a POST with a JSON
 * body and the session's cookie, as src/operations/http.js requires. One call at a time. Starting a change takes the
 * toast away (design guide, "The toast": the next change). send resolves to explorerChange.answerOf's reading of the
 * answer, which never carries the operation's own words.
 *
 * A send made while this instance's call is still out sends nothing and resolves to null. null is not an answer: a
 * caller returns on it and reads nothing into it (NewElementForm, useDescriptionOffer). A caller that must have the
 * answer of the call already out keeps that call's promise and awaits it again (useDeleteWord).
 *
 * With { keepToast: true } the call is a check, not a change (ADR tapestry-explorer-change/0007 Decision 8): a word's
 * page asks delete-node's dry run whether "Delete {name}…" shows, and that leaves the toast as it is.
 */
export default function useChange(path, { keepToast = false } = {}) {
  const [state, setState] = useState('idle');
  const busy = useRef(false);
  const live = useRef(true);
  const { clear } = useToast();
  useEffect(() => () => { live.current = false; }, []);
  const send = useCallback(async (inputs) => {
    if (busy.current) return null;
    busy.current = true;
    if (!keepToast) clear();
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
  }, [path, clear, keepToast]);
  return { state, sending: state === 'sending', send };
}
