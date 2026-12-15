import { useCallback, useEffect, useState } from 'react';
import { relationshipControls } from '@tapestry/explorerChange';
import { readPage, READING, IN, FAILED } from './readAll';

/**
 * Which relationship types a word's Relationships tab may change (story tapestry-explorer-change #8; ADR
 * tapestry-explorer-change/0008 Decisions 1 and 2): one read of graph list-relationship-types, for a reader who may
 * write alone. { state, controls, retry }: controls is explorerChange.relationshipControls' reading of the answer, null
 * until it is in. A 401 or a 403 goes to the gate.
 */

const TYPES = '/api/tapestry/graph/list-relationship-types';

export default function useRelationshipTypes(enabled, onReadStatus) {
  const [state, setState] = useState(READING);
  const [controls, setControls] = useState(null);
  const [run, setRun] = useState(1);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    (async () => {
      const data = await readPage(TYPES, {}, null);
      if (!live) return;
      if (data && data.refused) { onReadStatus(data.refused); return; }
      const c = relationshipControls(data);
      if (!c) { setControls(null); setState(FAILED); return; }
      setControls(c);
      setState(IN);
    })();
    return () => { live = false; };
  }, [enabled, run, onReadStatus]);
  const retry = useCallback(() => {
    setState(READING);
    setControls(null);
    setRun((n) => n + 1);
  }, []);
  return { state, controls, retry };
}
