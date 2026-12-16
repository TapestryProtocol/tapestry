import { useCallback, useEffect, useState } from 'react';
import { IN, readAll } from './readAll';

/**
 * What the set writes would say of each of a concept's sets (tapestry-explorer-change #9; ADR
 * tapestry-explorer-change/0009 Decision 2): list-set-links, read once for a reader who may write and again with each
 * refresh. Each row is { tapestryKey, kind, core, deleteRefused, links }. → { links, refresh }: links is the rows once the
 * read is in, and null while it reads, after it failed, and for a reader who may not write, so no row takes a control
 * until the operations' own answer is in. A refresh keeps the last rows until the new ones are in. A 401 or a 403 goes
 * to the gate, as every read's does.
 */

const LINKS = '/api/tapestry/graph/list-set-links';

export default function useSetLinks(conceptKey, writes, onReadStatus) {
  const [links, setLinks] = useState(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!writes) { setLinks(null); return undefined; }
    let live = true;
    (async () => {
      const read = [];
      const end = await readAll(LINKS, { concept: conceptKey, limit: '200' }, 'sets', () => live, (page) => { read.push(...page); });
      if (end === null) return;
      if (end && end.refused) { onReadStatus(end.refused); return; }
      setLinks(end === IN ? read : null);
    })();
    return () => { live = false; };
  }, [conceptKey, writes, run, onReadStatus]);
  const refresh = useCallback(() => { setRun((n) => n + 1); }, []);
  return { links: writes ? links : null, refresh };
}
