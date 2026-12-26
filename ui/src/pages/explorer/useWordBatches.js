import { useCallback, useEffect, useRef, useState } from 'react';
import { wordKeys } from '@tapestry/explorerNodeStatus';
import { readPageResult } from './readAll';

/**
 * Sends a graph's words to a read that takes up to 100 of them, for the Health Audit's sub-tabs that check every word (ADRs
 * graph-health-overview/0002 Decision 5 and graph-node-reduction/0001 Decision 4): BATCH a request and AT_ONCE requests on
 * their way. A failed request stops new ones; those on their way still land, and what arrived stays. retryWords asks for
 * the rest. A 401 or a 403 goes to the gate, and no request follows. Leaving the page starts no more.
 *
 * useWordBatches(answer, address, onReadStatus) → { checked, state, retryWords }: answer, graph list-node-status' data, or null until
 * it is in; checked, a Map from tapestryKey to its entry; state, 'checking', 'in' or 'failed'.
 */

const BATCH = 100;
const AT_ONCE = 3;

export function useWordBatches(answer, address, onReadStatus) {
  const [checked, setChecked] = useState(() => new Map());
  const [state, setState] = useState('checking');
  const [run, setRun] = useState(0);
  const got = useRef(checked);
  const refused = useRef(onReadStatus);
  refused.current = onReadStatus;

  useEffect(() => {
    if (!answer) return undefined;
    let live = true;
    let stopped = false;
    let onWay = 0;
    const queue = wordKeys(answer).filter((k) => !got.current.has(k));
    const send = async () => {
      const nodes = queue.splice(0, BATCH);
      onWay += 1;
      const res = await readPageResult(address, [...nodes.map((k) => ['nodes', k]), ['pov', 'everyone']], null);
      onWay -= 1;
      if (!live) return;
      if (res.refused) { live = false; refused.current(res.refused); return; }
      if (res.data && Array.isArray(res.data.entries)) {
        got.current = new Map([...got.current, ...res.data.entries.map((e) => [e.node, e])]);
        setChecked(got.current);
      } else stopped = true;
      if (!stopped && queue.length) send();
      else if (!onWay) setState(stopped ? 'failed' : 'in');
    };
    setState(queue.length ? 'checking' : 'in');
    for (let i = 0; i < AT_ONCE && queue.length; i++) send();
    return () => { live = false; };
  }, [answer, address, run]);

  const retryWords = useCallback(() => { setState('checking'); setRun((n) => n + 1); }, []);
  return { checked, state, retryWords };
}
