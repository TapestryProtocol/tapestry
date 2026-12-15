import { useCallback, useEffect, useRef, useState } from 'react';
import { LOOKUP_PAUSE, nameKey } from '@tapestry/explorerChange';
import { readAnswer } from './readAll';

/**
 * Look a typed name up with graph lookup-name (story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005
 * Decision 2): LOOKUP_PAUSE after the last keystroke, from everyone's point of view, as every Explorer page reads.
 * lookNow() looks at once, clearing the pause (Name's onBlur and the submit guard call it), and resolves to the answer
 * for the current name, `{ key, data }`, `data` null when the lookup failed; or null on a 401 or a 403, which goes to
 * onReadStatus.
 *
 * Answers are keyed by explorerChange.nameKey. An answer shows only while it is for the current key and its echoed
 * name has that key too, so an older lookup's late answer is dropped, and a new name withdraws the box at once. No abort
 * is sent. Any failure but the gate's shows no box: the lookup is an aid, and create-element decides its own repeat.
 *
 * `extra` (optional) is a query merged into the read, such as { of: 'concepts' } for the box under a new concept's Name
 * (story tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decision 7).
 *
 * → { answer, answered, lookNow }: `answer` the lookup-name data for the current name, or null; `answered` whether a
 * lookup for the current name has come back.
 */

const LOOKUP = '/api/tapestry/graph/lookup-name';
const LIMIT = 50;

export default function useNameLookup(conceptKey, name, onReadStatus, extra = null) {
  const key = nameKey(name);
  const [result, setResult] = useState(null);
  const latest = useRef({ key, name });
  latest.current = { key, name };
  const timer = useRef(null);
  const pending = useRef(null);
  const live = useRef(true);
  // The concept and the gate are read through refs, so a parent that passes a new onReadStatus each render reschedules
  // nothing: the pause runs from the last change of the name alone.
  const given = useRef({ conceptKey, onReadStatus, extra });
  given.current = { conceptKey, onReadStatus, extra };
  useEffect(() => () => { live.current = false; }, []);

  const look = useCallback((k, text) => {
    if (pending.current && pending.current.key === k) return pending.current.promise;
    const promise = (async () => {
      const query = { name: text, pov: 'everyone', limit: LIMIT };
      if (given.current.conceptKey) query.concept = given.current.conceptKey;
      if (given.current.extra) Object.assign(query, given.current.extra);
      const { status, body } = await readAnswer(LOOKUP, query);
      if (pending.current && pending.current.key === k) pending.current = null;
      if (status === 401 || status === 403) { given.current.onReadStatus(status); return null; }
      const ok = status >= 200 && status <= 299 && body && body.success === true && body.data && typeof body.data === 'object';
      const data = ok && nameKey(body.data.name) === k ? body.data : null;
      const found = { key: k, data };
      if (live.current && latest.current.key === k) setResult(found);
      return found;
    })();
    pending.current = { key: k, promise };
    return promise;
  }, []);

  useEffect(() => {
    if (!key) return undefined;
    let current = true;
    timer.current = setTimeout(() => {
      timer.current = null;
      if (current) look(key, latest.current.name);
    }, LOOKUP_PAUSE);
    return () => {
      current = false;
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [key, conceptKey, look]);

  const answered = !!result && result.key === key;

  const lookNow = useCallback(() => {
    const now = latest.current;
    if (!now.key) return Promise.resolve(null);
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (result && result.key === now.key) return Promise.resolve(result);
    return look(now.key, now.name);
  }, [look, result]);

  return { answer: answered ? result.data : null, answered, lookNow };
}
