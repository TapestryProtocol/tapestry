import { useCallback, useEffect, useState } from 'react';
import { FAILED, IN, READING, readAll } from './readAll';

/**
 * The sets workspace's three reads (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decision 3): every
 * set the concept's walk reaches (list-sets), every element with its direct sets (list-elements), and the sets' facts of
 * structure (list-set-links, read without a point of view). They start together when the workspace mounts, each read
 * to its last page, and nothing else reads: selecting, filtering, opening rows and scrolling work on what they hold.
 *
 * Each read gives { state, rows, read, retrying, failure, retry }:
 *   state     reading, in or failed
 *   rows      the rows read so far. They stay after a failure. While a retry runs they stay as they were, and the new
 *             rows take their place when its last page is in
 *   read      how many rows the run in progress has read, for CH416
 *   retrying  true while a retry runs over rows already shown
 *   retry     reads again from the first page
 * A 401 or 403 goes to onReadStatus, as every Explorer read does.
 */

function useKeptRead(path, query, field, onReadStatus) {
  const asked = new URLSearchParams(query).toString();
  const [run, setRun] = useState(1);
  const [st, setSt] = useState({ state: READING, rows: [], read: 0, retrying: false, failure: null });
  useEffect(() => {
    let live = true;
    const got = [];
    let failure = null;
    const again = run > 1;
    setSt((s) => ({ ...s, state: READING, read: 0, retrying: again && s.rows.length > 0, failure: null }));
    (async () => {
      const end = await readAll(
        path,
        Object.fromEntries(new URLSearchParams(asked)),
        field,
        () => live,
        (page) => {
          got.push(...page);
          setSt((s) => (s.retrying ? { ...s, read: got.length } : { ...s, rows: got.slice(), read: got.length }));
        },
        (f) => { failure = f; },
      );
      if (end === null || !live) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      if (end === FAILED) {
        setSt((s) => ({ state: FAILED, rows: s.retrying ? s.rows : got.slice(), read: got.length, retrying: false, failure }));
        return;
      }
      setSt({ state: IN, rows: got.slice(), read: got.length, retrying: false, failure: null });
    })();
    return () => { live = false; };
  }, [path, asked, field, run, onReadStatus]);
  const retry = useCallback(() => setRun((n) => n + 1), []);
  return { ...st, retry };
}

export default function useWorkspaceReads(conceptKey, onReadStatus) {
  const sets = useKeptRead('/api/tapestry/graph/list-sets', { concept: conceptKey, pov: 'everyone', limit: '200' }, 'sets', onReadStatus);
  const elements = useKeptRead('/api/tapestry/graph/list-elements', { concept: conceptKey, sets: 'true', pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  const links = useKeptRead('/api/tapestry/graph/list-set-links', { concept: conceptKey, limit: '200' }, 'sets', onReadStatus);
  return { sets, elements, links };
}
