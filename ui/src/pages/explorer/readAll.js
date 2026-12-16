import { useCallback, useEffect, useRef, useState } from 'react';
import { failureOf } from '@tapestry/explorerFailure';

/**
 * How every Explorer table and card reads (ADR tapestry-explorer-read/0003 Decision 6): one answer, one page, or every
 * page of a read. Each caller passes the read's whole address, and this file holds none.
 *
 *   readAnswer(path, query)                       { status, body, error }: status 0 when the request failed, body null when
 *                                                 the answer holds no JSON
 *   readPageResult(path, query, cursor)           { data } | { refused: status } | { failure }
 *   readPage(path, query, cursor)                 the answer's data, { refused: status } for a 401 or a 403, or null
 *                                                 when the read failed
 *   readAll(path, query, field, live, onRows, onFailure?) follows the cursor to the end while `live()` holds
 *   useReadAll(path, query, field, onReadStatus)  every page of a read: { state, rows, data, failure, retry, refresh }
 *                                                 retry reads again from nothing; refresh reads again keeping the rows
 *                                                 shown until the new ones are in (tapestry-explorer-change #9: a change
 *                                                 on the Sets tab reads it again with its cards still open)
 *   useReadOne(path, query, pick, onReadStatus, { again })
 *                                                 one answer of a read: { state, value, failure, retry, refresh }. A
 *                                                 path of null reads nothing. `again`, when it changes, reads again and
 *                                                 keeps the old value until the new one comes (ADR tapestry-explorer-change/
 *                                                 0020 Decision 7: a page shown again after a save, with no skeleton).
 *                                                 refresh reads again keeping the value shown (tapestry-explorer-change
 *                                                 #10: the card a move changes)
 */

export const READING = 'reading';
export const IN = 'in';
export const FAILED = 'failed';
export { failureOf };

export async function readAnswer(path, query) {
  try {
    const res = await fetch(`${path}?${new URLSearchParams(query)}`);
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    return { status: res.status, body, error: null };
  } catch (err) {
    return { status: 0, body: null, error: err && err.message ? String(err.message) : 'Network error' };
  }
}

export async function readPageResult(path, query, cursor) {
  const { status, body, error } = await readAnswer(path, cursor ? { ...query, cursor } : query);
  if (status === 401 || status === 403) return { refused: status };
  if (status >= 200 && status <= 299 && body && body.success === true && body.data) {
    return { data: body.data };
  }
  return { data: null, failure: failureOf(status, body, error) };
}

export async function readPage(path, query, cursor) {
  const res = await readPageResult(path, query, cursor);
  if (res.refused) return res;
  return res.data || null;
}

export async function readAll(path, query, field, live, onRows, onFailure) {
  let cursor = null;
  do {
    const res = await readPageResult(path, query, cursor);
    if (!live()) return null;
    if (res.refused) return res;
    if (!res.data || !Array.isArray(res.data[field])) {
      if (onFailure) onFailure(res.failure || failureOf(0, null, null));
      return FAILED;
    }
    onRows(res.data[field], res.data);
    cursor = res.data.cursor;
  } while (cursor);
  return IN;
}

// `query` is read through its string, so a caller may build it on each render.
export function useReadAll(path, query, field, onReadStatus) {
  const [state, setState] = useState(READING);
  const [rows, setRows] = useState([]);
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [run, setRun] = useState(1);
  const asked = new URLSearchParams(query).toString();
  useEffect(() => {
    let live = true;
    (async () => {
      const read = [];
      let last = null;
      let lastFailure = null;
      const end = await readAll(
        path,
        Object.fromEntries(new URLSearchParams(asked)),
        field,
        () => live,
        (page, answer) => { read.push(...page); last = answer; },
        (f) => { lastFailure = f; },
      );
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      if (end === FAILED) { setFailure(lastFailure); setState(FAILED); return; }
      setRows(read);
      setData(last);
      setFailure(null);
      setState(IN);
    })();
    return () => { live = false; };
  }, [path, asked, field, run, onReadStatus]);
  const retry = useCallback(() => {
    setState(READING);
    setRows([]);
    setData(null);
    setFailure(null);
    setRun((n) => n + 1);
  }, []);
  const refresh = useCallback(() => { setRun((n) => n + 1); }, []);
  return { state, rows, data, failure, retry, refresh };
}

export function useReadOne(path, query, pick, onReadStatus, { again = null } = {}) {
  const [state, setState] = useState(READING);
  const [value, setValue] = useState(null);
  const [failure, setFailure] = useState(null);
  const [run, setRun] = useState(1);
  const asked = new URLSearchParams(query).toString();
  // `pick` reads the answer alone, so a new one on each render asks for no new read.
  const picker = useRef(pick);
  picker.current = pick;
  useEffect(() => {
    if (!path) return undefined;
    let live = true;
    (async () => {
      const res = await readPageResult(path, Object.fromEntries(new URLSearchParams(asked)), null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      const picked = res.data ? picker.current(res.data) : null;
      if (picked === null || picked === undefined) {
        setFailure(res.failure || failureOf(200, res.data, 'Invalid response'));
        setState(FAILED);
        return;
      }
      setValue(picked);
      setFailure(null);
      setState(IN);
    })();
    return () => { live = false; };
  }, [path, asked, run, again, onReadStatus]);
  const retry = useCallback(() => {
    setState(READING);
    setValue(null);
    setFailure(null);
    setRun((n) => n + 1);
  }, []);
  // The same read again with the card kept drawn: the value stays until the answer lands (ADR
  // tapestry-explorer-change/0019 Decision 5; ADR tapestry-explorer-change/0010 Decision 6). A failure shows as it does on
  // a first read.
  const refresh = useCallback(() => { setRun((n) => n + 1); }, []);
  return { state, value, failure, retry, refresh };
}
