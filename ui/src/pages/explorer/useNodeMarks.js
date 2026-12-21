import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { nextBatch } from '@tapestry/explorerConcept';
import { readAnswer } from './readAll';

/**
 * The Nodes table's marks (story tapestry-explorer-validation/1; ADR tapestry-explorer-validation/0001 Decision 4 and
 * Amendment 1): a Map from tapestryKey to graph check-nodes' entry, held for the visit and dropped when the Nodes table
 * unmounts (D57). It does two jobs, under one limit of AT_ONCE requests on their way.
 *
 * The page in view. Whenever the rows on screen change (onShown, with their word keys in row order), one request asks
 * for those keys that have no entry and no request on its way, at most one page of them. A page with no such key sends
 * none. A failed page request sends what waits for a place, and pageFailed holds while a word on screen has no mark
 * because a failed page request asked for it (review round 2, R2-N1); retryPage asks again for the shown keys with no
 * entry.
 *
 * "Check every word" (checkAll). It drops every entry, then reads graph list-words, PAGE_OF_WORDS keys a page, one page
 * after another by its cursor; each page's keys join the queue as they arrive, and the first answer's total is
 * `total`. Meanwhile it asks check-nodes for batches of up to BATCH keys with no entry and no request on its way, the
 * keys on screen first, then the queue in list order (explorerConcept.js's nextBatch). A request that fails, or answers
 * anything but a success, ends the job as useMarks.js does: nothing new starts for it, those on their way still land,
 * and what arrived stays; its place goes to the page in view's request if one waits (review round 2, R2-B1). retry()
 * goes on from there, asking only for the keys with no entry. A 401 or a 403 on either read goes
 * to the gate through onReadStatus, and no request follows. Each request carries the run it was sent in: a request sent
 * before "Check every word" was pressed again that fails ends nothing, and frees its place (review round 1, NB6).
 *
 * useNodeMarks(onReadStatus) returns
 * { state, entries, missed, arrived, total, pageFailed, checkAll, retry, retryPage, onShown }:
 *   state    'idle' (no full check), 'checking', 'in' (every listed word answered) or 'failed'
 *   entries  the Map from tapestryKey to entry; a key the answer held no entry for maps to null
 *   missed   the keys whose last request failed and that are not asked again: their cells read "No mark" (NB4)
 *   arrived  the listed words with an entry; total list-words' total, null until its first answer
 */

const CHECK = '/api/tapestry/graph/check-nodes';
const LIST_WORDS = '/api/tapestry/graph/list-words';
const BATCH = 100;
const AT_ONCE = 3;
const PAGE_ROWS = 25;
const PAGE_OF_WORDS = 200;

const ok = (status, body) => status >= 200 && status <= 299 && body && body.success === true && body.data;

export default function useNodeMarks(onReadStatus) {
  const [entries, setEntries] = useState(() => new Map());
  const [job, setJob] = useState('idle');
  const [listed, setListed] = useState([]);
  const [listDone, setListDone] = useState(false);
  const [total, setTotal] = useState(null);
  const [pageFailed, setPageFailed] = useState(false);
  const [missed, setMissed] = useState(() => new Set());
  const [shownKeys, setShownKeys] = useState([]);
  // onReadStatus is read when an answer lands, so a new one on a render restarts nothing.
  const refused = useRef(onReadStatus);
  refused.current = onReadStatus;
  const got = useRef(entries);
  const S = useRef(null);
  if (S.current === null) {
    S.current = {
      live: true, open: 0, onWay: new Set(), shown: [], pageWant: false,
      run: 0, full: false, failing: false, halted: false, queue: [], cursor: null, listDone: false, listing: 0, total: null,
      missed: new Set(),
    };
  }
  useEffect(() => {
    S.current.live = true;
    return () => { S.current.live = false; };
  }, []);

  const send = useCallback(() => {
    const s = S.current;
    const asked = { has: (k) => got.current.has(k) || s.onWay.has(k) };
    while (s.live && !s.halted && s.open < AT_ONCE) {
      let batch = s.full && !s.failing ? nextBatch(s.queue, s.shown, asked, BATCH) : [];
      let page = false;
      if (!batch.length && s.pageWant) {
        s.pageWant = false;
        batch = nextBatch([], s.shown, asked, PAGE_ROWS);
        page = true;
      }
      if (!batch.length) return;
      if (page) setPageFailed(false);
      ask(batch, page);
    }
  }, []);

  // The keys whose last request failed: a request's keys leave it when they are asked again, and join it when it fails.
  const miss = (batch, on) => {
    const s = S.current;
    const next = new Set(s.missed);
    batch.forEach((k) => (on ? next.add(k) : next.delete(k)));
    if (next.size === s.missed.size) return;
    s.missed = next;
    setMissed(next);
  };

  const ask = useCallback(async (batch, page) => {
    const s = S.current;
    const run = s.run;
    batch.forEach((k) => s.onWay.add(k));
    s.open += 1;
    miss(batch, false);
    const query = new URLSearchParams();
    batch.forEach((k) => query.append('nodes', k));
    query.append('pov', 'everyone');
    const { status, body } = await readAnswer(CHECK, query);
    s.open -= 1;
    batch.forEach((k) => s.onWay.delete(k));
    if (!s.live) return;
    if (status === 401 || status === 403) { s.halted = true; refused.current(status); return; }
    const data = ok(status, body) && Array.isArray(body.data.entries) ? body.data : null;
    if (!data) {
      if (run !== s.run) { send(); return; }
      miss(batch, true);
      if (page) setPageFailed(true);
      else { s.failing = true; setJob('failed'); }
      send();
      return;
    }
    const answered = new Map(data.entries.filter((e) => e && typeof e.node === 'string').map((e) => [e.node, e]));
    const next = new Map(got.current);
    batch.forEach((k) => next.set(k, answered.get(k) || null));
    got.current = next;
    setEntries(next);
    send();
  }, [send]);

  const list = useCallback(async (run) => {
    const s = S.current;
    s.listing = run;
    try {
      while (s.live && s.run === run && !s.listDone && !s.failing && !s.halted) {
        const query = new URLSearchParams();
        query.set('limit', String(PAGE_OF_WORDS));
        query.set('pov', 'everyone');
        if (s.cursor) query.set('cursor', s.cursor);
        const { status, body } = await readAnswer(LIST_WORDS, query);
        if (!s.live || s.run !== run) return;
        if (status === 401 || status === 403) { s.halted = true; refused.current(status); return; }
        const data = ok(status, body) && Array.isArray(body.data.words) ? body.data : null;
        if (!data) { s.failing = true; setJob('failed'); return; }
        if (s.total === null && typeof data.total === 'number') { s.total = data.total; setTotal(data.total); }
        const keys = data.words.map((w) => w && w.tapestryKey).filter((k) => typeof k === 'string' && k !== '');
        s.queue = s.queue.concat(keys);
        setListed(s.queue);
        s.cursor = typeof data.cursor === 'string' && data.cursor !== '' ? data.cursor : null;
        if (s.cursor === null) { s.listDone = true; setListDone(true); }
        send();
      }
    } finally {
      if (s.listing === run) s.listing = 0;
    }
  }, [send]);

  const checkAll = useCallback(() => {
    const s = S.current;
    if (!s.live) return;
    s.run += 1;
    s.full = true;
    s.failing = false;
    s.halted = false;
    s.queue = [];
    s.cursor = null;
    s.listDone = false;
    s.total = null;
    s.pageWant = false;
    s.missed = new Set();
    setMissed(s.missed);
    got.current = new Map();
    setEntries(got.current);
    setListed([]);
    setListDone(false);
    setTotal(null);
    setPageFailed(false);
    setJob('checking');
    list(s.run);
    send();
  }, [list, send]);

  const retry = useCallback(() => {
    const s = S.current;
    if (!s.live || !s.failing) return;
    s.failing = false;
    setJob('checking');
    if (!s.listDone && s.listing !== s.run) list(s.run);
    send();
  }, [list, send]);

  const retryPage = useCallback(() => {
    S.current.pageWant = true;
    send();
  }, [send]);

  const onShown = useCallback((keys) => {
    const s = S.current;
    s.shown = keys;
    setShownKeys(keys);
    s.pageWant = true;
    send();
  }, [send]);

  const arrived = useMemo(() => listed.reduce((n, k) => n + (entries.has(k) ? 1 : 0), 0), [listed, entries]);
  let state = 'idle';
  if (job === 'failed') state = 'failed';
  else if (job === 'checking') state = listDone && arrived >= listed.length ? 'in' : 'checking';
  const pageMissing = useMemo(() => pageFailed && shownKeys.some((k) => missed.has(k)), [pageFailed, shownKeys, missed]);
  return { state, entries, missed, arrived, total, pageFailed: pageMissing, checkAll, retry, retryPage, onShown };
}
