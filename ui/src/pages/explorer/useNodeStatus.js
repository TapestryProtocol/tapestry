import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { wordKeys } from '@tapestry/explorerNodeStatus';
import { IN, readPageResult, useReadOne } from './readAll';

/**
 * What the Health Audit's "Node Status" and "Overview" both read, so neither can say what the other doesn't (stories
 * graph-health-overview #2 and #3; ADRs graph-health-overview/0002 Decision 5 and graph-health-overview/0003 Decision 1):
 * graph list-node-status once, then its words' keys to graph check-validation, BATCH a request and AT_ONCE requests on
 * their way. A failed request stops new ones; those on their way still land, and what arrived stays. retryWords asks for
 * the rest. A 401 or a 403 goes to the gate, and no request follows. Leaving the page starts no more.
 *
 * useNodeStatus(onReadStatus) → { read, checked, state, retryWords }: read, the first read as useReadOne gives it; checked,
 * a Map from tapestryKey to its entry; state, 'checking', 'in' or 'failed'.
 */

const ROWS = '/api/tapestry/graph/list-node-status';
const CHECK = '/api/tapestry/graph/check-validation';
const EVERYONE = { pov: 'everyone' };
const BATCH = 100;
const AT_ONCE = 3;

const whole = (data) => (Array.isArray(data.rows) ? data : null);

export function useNodeStatus(onReadStatus) {
  const read = useReadOne(ROWS, EVERYONE, whole, onReadStatus);
  const answer = read.state === IN ? read.value : null;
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
      const res = await readPageResult(CHECK, [...nodes.map((k) => ['nodes', k]), ['pov', 'everyone']], null);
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
  }, [answer, run]);

  const retryWords = useCallback(() => { setState('checking'); setRun((n) => n + 1); }, []);
  return useMemo(() => ({ read, checked, state, retryWords }), [read, checked, state, retryWords]);
}

