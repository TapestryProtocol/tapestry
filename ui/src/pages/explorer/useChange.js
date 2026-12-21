import { useCallback, useEffect, useRef, useState } from 'react';
import { answerOf } from '@tapestry/explorerChange';
import { LOCK_CODES } from '@tapestry/explorerSafety';
import { useFirmwareSafety } from './FirmwareSafetyContext';
import { useToast } from './ToastContext';

/**
 * Send one change through an operation's web route (ADR tapestry-explorer-change/0004 Decision 6): a POST with a JSON
 * body and the session's cookie, as src/operations/http.js requires. One call at a time. Starting a change takes the
 * toast away (design guide, "The toast": the next change). send resolves to explorerChange.answerOf's reading of the
 * answer, which never carries the operation's own words.
 *
 * A send made while this instance's call is still out sends nothing and resolves to null. null is not an answer: a
 * caller returns on it and reads nothing into it (NewElementForm, useDescriptionOffer). A caller that must not lose a
 * press keeps the promise of the call out, waits for it, then sends its own (useConfirmDelete, SetsTable).
 *
 * With { keepToast: true } starting the call leaves the toast as it is. Either the call is a check, not a change (ADR
 * tapestry-explorer-change/0007 Decision 8: a word's page asks delete-node's dry run whether "Delete {name}…" shows), or
 * its caller takes the toast away itself when the reader acts, since the call may go later: a delete press is the next
 * change, and the dry run it sends once an earlier one has answered leaves a toast shown meanwhile (useConfirmDelete,
 * SetsTable; story firmware-safety-switch #3, review round 12, finding 35).
 *
 * A firmware lock's refusal (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 5) resolves to the
 * answer with `lock: { code, sentOff }`: `sentOff` says the page read firmware safety off when the change was sent, so
 * the panel adds CH340. Then the switch has moved since the page read it, so the safety state is read again, and the
 * page follows its new version. A lock refusal sent while the page read safety on is expected, and reads nothing again.
 */
export default function useChange(path, { keepToast = false } = {}) {
  const [state, setState] = useState('idle');
  const busy = useRef(false);
  const live = useRef(true);
  const { clear } = useToast();
  // Read through a ref, so send keeps its identity when the switch moves and no caller's effect runs again for it.
  const safety = useRef(null);
  safety.current = useFirmwareSafety();
  useEffect(() => () => { live.current = false; }, []);
  const send = useCallback(async (inputs) => {
    if (busy.current) return null;
    busy.current = true;
    if (!keepToast) clear();
    setState('sending');
    const sentOff = !safety.current.locked;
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
    const answer = answerOf(status, body, failed);
    if (answer.kind !== 'refused' || !LOCK_CODES.includes(answer.code)) return answer;
    if (sentOff) safety.current.recheck();
    return { ...answer, lock: { code: answer.code, sentOff } };
  }, [path, clear, keepToast]);
  return { state, sending: state === 'sending', send };
}
