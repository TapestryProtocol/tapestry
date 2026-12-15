import { useCallback, useEffect, useState } from 'react';
import { readPageResult } from './readAll';

/**
 * Where a word's page may move the word (story tapestry-explorer-change #10; ADR tapestry-explorer-change/0010 Decision
 * 2): graph list-element-moves for the node, read once for a reader who may change the graph (`writes`), and again on
 * `refresh`. Gives { answer, refresh }: `answer` is the read's answer once it is in, and null while it reads, after it
 * failed, and for a reader who may not write, so the card draws no control then. A 401 or a 403 goes to the gate.
 */

const MOVES = '/api/tapestry/graph/list-element-moves';

export default function useElementMoves(nodeKey, writes, onReadStatus) {
  const [answer, setAnswer] = useState(null);
  const [run, setRun] = useState(1);
  useEffect(() => {
    if (!writes || !nodeKey) { setAnswer(null); return undefined; }
    let live = true;
    (async () => {
      const res = await readPageResult(MOVES, { node: nodeKey }, null);
      if (!live) return;
      if (res.refused) { setAnswer(null); onReadStatus(res.refused); return; }
      const d = res.data;
      setAnswer(d && Array.isArray(d.concepts) ? d : null);
    })();
    return () => { live = false; };
  }, [nodeKey, writes, run, onReadStatus]);
  const refresh = useCallback(() => setRun((n) => n + 1), []);
  return { answer, refresh };
}
