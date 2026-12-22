import { useCallback, useEffect, useState } from 'react';
import { canChange } from '@tapestry/explorerChange';
import { readPageResult } from './readAll';

/**
 * Whether firmware's version of a word was changed on this graph (story firmware-safety-switch #4; ADR
 * firmware-safety-switch/0004 § 3a and Amendment 1, item 2): lifecycle firmware-edits for the node, read for the owner
 * on any word whose head reads `node.own === true`, once the page read has answered. `data` is the page read's answer, so
 * each read of the page (a save, a restore, a change of the switch) sends it again; `refresh` sends it again after a
 * change the page does not read again for, such as a move.
 *
 * Gives { answer, refresh }: `answer` is the read's data once it is in, and null while the first read goes, after a read
 * failed, and for any other reader or word. Nothing shows for null (design decision 76): no skeleton, no panel, and a
 * failure, even a 401 or a 403, goes to no gate, since the read is the page's own question.
 */

const EDITS = '/api/tapestry/lifecycle/firmware-edits';

export default function useFirmwareEdits({ nodeKey, data, role }) {
  const asks = canChange('owner-only', role) && !!data && !!data.node && data.node.own === true;
  const [answer, setAnswer] = useState(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!asks || !nodeKey) { setAnswer(null); return undefined; }
    let live = true;
    (async () => {
      const res = await readPageResult(EDITS, { node: nodeKey }, null);
      if (!live) return;
      setAnswer(res.data && Array.isArray(res.data.first) ? res.data : null);
    })();
    return () => { live = false; };
  }, [asks, nodeKey, data, run]);
  const refresh = useCallback(() => setRun((n) => n + 1), []);
  return { answer: asks ? answer : null, refresh };
}
