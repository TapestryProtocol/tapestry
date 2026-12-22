import { useCallback, useEffect, useRef, useState } from 'react';
import { FAILED, IN, READING, readAll } from './readAll';

/**
 * The sets workspace's three reads (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decision 3): every
 * set the concept's walk reaches (list-sets), every element with its direct sets (list-elements), and the sets' facts of
 * structure (list-set-links, read without a point of view). They start together when the workspace mounts, each read
 * to its last page, and nothing else reads: selecting, filtering, opening rows and scrolling work on what they hold.
 *
 * Each read gives { state, rows, read, retrying, failure, retry, refresh }:
 *   state     reading, in or failed
 *   rows      the rows read so far. They stay after a failure. While a retry runs they stay as they were, and the new
 *             rows take their place when its last page is in
 *   read      how many rows the run in progress has read, for CH416
 *   retrying  true while a retry runs over rows already shown
 *   retry     reads again from the first page
 *   refresh   reads again quietly (story concept-sets-workspace #4; ADR concept-sets-workspace/0004 Decision 3): the read
 *             keeps its state, its rows and so its counts until the new run's last page is in, and the new rows then
 *             take their place in one render. A page that fails takes the failed state, as a retry's does, the rows
 *             staying. It returns a promise that settles when that run has ended, or when a later run that replaced it
 *             has. A refresh started while another runs replaces it.
 * A 401 or 403 goes to onReadStatus, as every Explorer read does.
 *
 * The elements read also gives `addRefused` from each run's first page (ADR 0004 Decision 3): what stops every add to the
 * concept, or null; undefined until a first page is in. A run in progress keeps the last one.
 * refreshAll(which) refreshes the reads named ('sets', 'elements', 'links') and settles when all of them have.
 */

function useKeptRead(path, query, field, onReadStatus) {
  const asked = new URLSearchParams(query).toString();
  const [run, setRun] = useState({ n: 1, quiet: false });
  const [st, setSt] = useState({ state: READING, rows: [], read: 0, retrying: false, failure: null, first: undefined });
  // The refreshes waiting for a run to end: each settles when the run in progress, or the one that replaced it, ends.
  const waiting = useRef([]);
  useEffect(() => {
    let live = true;
    const got = [];
    let failure = null;
    let first = true;
    const { quiet } = run;
    const again = run.n > 1;
    const settle = () => { for (const done of waiting.current.splice(0)) done(); };
    if (!quiet) setSt((s) => ({ ...s, state: READING, read: 0, retrying: again && s.rows.length > 0, failure: null }));
    (async () => {
      const end = await readAll(
        path,
        Object.fromEntries(new URLSearchParams(asked)),
        field,
        () => live,
        (page, data) => {
          got.push(...page);
          const head = first ? { first: data } : {};
          first = false;
          if (quiet) { if (head.first !== undefined) setSt((s) => ({ ...s, ...head })); return; }
          setSt((s) => (s.retrying ? { ...s, ...head, read: got.length } : { ...s, ...head, rows: got.slice(), read: got.length }));
        },
        (f) => { failure = f; },
      );
      if (end === null || !live) return;
      if (end.refused) { onReadStatus(end.refused); settle(); return; }
      if (end === FAILED) {
        setSt((s) => ({ ...s, state: FAILED, rows: s.retrying || quiet ? s.rows : got.slice(), read: got.length, retrying: false, failure }));
        settle();
        return;
      }
      setSt((s) => ({ ...s, state: IN, rows: got.slice(), read: got.length, retrying: false, failure: null }));
      settle();
    })();
    return () => { live = false; };
  }, [path, asked, field, run, onReadStatus]);
  const retry = useCallback(() => setRun((r) => ({ n: r.n + 1, quiet: false })), []);
  const refresh = useCallback(() => new Promise((resolve) => {
    waiting.current.push(resolve);
    setRun((r) => ({ n: r.n + 1, quiet: true }));
  }), []);
  return { ...st, retry, refresh };
}

export default function useWorkspaceReads(conceptKey, onReadStatus) {
  const sets = useKeptRead('/api/tapestry/graph/list-sets', { concept: conceptKey, pov: 'everyone', limit: '200' }, 'sets', onReadStatus);
  const kept = useKeptRead('/api/tapestry/graph/list-elements', { concept: conceptKey, sets: 'true', pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  const links = useKeptRead('/api/tapestry/graph/list-set-links', { concept: conceptKey, limit: '200' }, 'sets', onReadStatus);
  const head = kept.first;
  const elements = { ...kept, addRefused: head === undefined ? undefined : (head && typeof head.addRefused === 'string' ? head.addRefused : null) };
  const reads = { sets, elements, links };
  const refreshers = useRef(null);
  refreshers.current = { sets: sets.refresh, elements: kept.refresh, links: links.refresh };
  const refreshAll = useCallback((which = ['sets', 'elements', 'links']) => Promise.all(which.map((k) => refreshers.current[k]())), []);
  return { ...reads, refreshAll };
}
