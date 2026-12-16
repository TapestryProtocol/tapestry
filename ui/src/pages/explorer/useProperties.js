import { useCallback, useEffect, useRef, useState } from 'react';
import { canChange } from '@tapestry/explorerChange';
import { IN, READING, readPageResult, useReadAll } from './readAll';

/**
 * What a concept's Properties tab reads (story tapestry-explorer-change #18; ADR tapestry-explorer-change/0018 Decision 4):
 *
 *   read     list-properties, every page, as the tab read it before this story ({ state, rows, data, failure, retry })
 *   facts    describe-concept's answer for the concept, from everyone's point of view, or null while it reads, after it
 *            failed, and for a reader who may not write
 *   author   describe-properties' header author ({ as, pubkey }), read once, or null as facts is
 *   reread() list-properties and describe-concept again, after each change answer of the tab and after a refusal the
 *            same press would meet again
 *
 * Only the owner and an admin (canChange) read the facts and the author; any other reader reads the list alone. A 401
 * or a 403 from any read goes to onReadStatus. While a reread is out the tab keeps what it read last, so the table, its
 * controls and a card open in it stay where they are; a facts read that fails leaves the facts unknown.
 */

const LIST = '/api/tapestry/graph/list-properties';
const FACTS = '/api/tapestry/graph/describe-concept';
const AUTHOR = '/api/tapestry/graph/describe-properties';

export default function useProperties(concept, role, onReadStatus) {
  const writes = canChange('owner-and-admins', role);
  const key = concept.key;
  const list = useReadAll(LIST, { concept: key, pov: 'everyone', limit: '200' }, 'properties', onReadStatus);
  const last = useRef(null);
  if (list.state === IN) last.current = list;
  const read = list.state === READING && last.current ? { ...last.current, retry: list.retry } : list;

  const [facts, setFacts] = useState(null);
  const [factsRun, setFactsRun] = useState(1);
  useEffect(() => {
    if (!writes) return undefined;
    let live = true;
    (async () => {
      const res = await readPageResult(FACTS, { concept: key, pov: 'everyone' }, null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      setFacts(res.data && Array.isArray(res.data.properties) ? { key, value: res.data } : null);
    })();
    return () => { live = false; };
  }, [writes, key, factsRun, onReadStatus]);

  const [author, setAuthor] = useState(null);
  useEffect(() => {
    if (!writes) return undefined;
    let live = true;
    (async () => {
      const res = await readPageResult(AUTHOR, { node: key }, null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      const a = res.data && res.data.author;
      setAuthor(a && typeof a.as === 'string' ? { key, value: a } : null);
    })();
    return () => { live = false; };
  }, [writes, key, onReadStatus]);

  const retry = list.retry;
  const reread = useCallback(() => {
    retry();
    setFactsRun((n) => n + 1);
  }, [retry]);

  return {
    read,
    facts: writes && facts && facts.key === key ? facts.value : null,
    author: writes && author && author.key === key ? author.value : null,
    reread,
  };
}
