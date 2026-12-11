import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * How every Explorer table and card reads (ADR tapestry-explorer-read/0003 Decision 6): one answer, one page, or every
 * page of a read. Each caller passes the read's whole address, and this file holds none.
 *
 *   readAnswer(path, query)                       { status, body }: status 0 when the request failed, body null when
 *                                                 the answer holds no JSON
 *   readPage(path, query, cursor)                 the answer's data, { refused: status } for a 401 or a 403, or null
 *                                                 when the read failed
 *   readAll(path, query, field, live, onRows)     follows the cursor to the end while `live()` holds, handing each
 *                                                 page's `field` list and the page's data to `onRows`. Answers 'in',
 *                                                 'failed', { refused } or null when the reader left the page
 *   useReadAll(path, query, field, onReadStatus)  every page of a read, for a table or a card: { state, rows, data,
 *                                                 retry }, state 'reading', 'in' or 'failed', data the last page's
 *                                                 answer once every page is in, for a value each page carries (ADR
 *                                                 tapestry-explorer-read/0004 Decisions 1 and 2). A 401 or a 403 goes
 *                                                 to the gate
 *   useReadOne(path, query, pick, onReadStatus)   one answer of a read, for a part that shows one value: { state,
 *                                                 value, retry }, value what pick(data) gives; a null pick fails
 *
 * Each `retry` repeats its own read alone, from its first page.
 */

export const READING = 'reading';
export const IN = 'in';
export const FAILED = 'failed';

export async function readAnswer(path, query) {
  try {
    const res = await fetch(`${path}?${new URLSearchParams(query)}`);
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    return { status: res.status, body };
  } catch {
    return { status: 0, body: null };
  }
}

export async function readPage(path, query, cursor) {
  const { status, body } = await readAnswer(path, cursor ? { ...query, cursor } : query);
  if (status === 401 || status === 403) return { refused: status };
  if (status < 200 || status > 299) return null;
  return body && body.success === true && body.data ? body.data : null;
}

export async function readAll(path, query, field, live, onRows) {
  let cursor = null;
  do {
    const page = await readPage(path, query, cursor);
    if (!live()) return null;
    if (page && page.refused) return page;
    if (!page || !Array.isArray(page[field])) return FAILED;
    onRows(page[field], page);
    cursor = page.cursor;
  } while (cursor);
  return IN;
}

// `query` is read through its string, so a caller may build it on each render.
export function useReadAll(path, query, field, onReadStatus) {
  const [state, setState] = useState(READING);
  const [rows, setRows] = useState([]);
  const [data, setData] = useState(null);
  const [run, setRun] = useState(1);
  const asked = new URLSearchParams(query).toString();
  useEffect(() => {
    let live = true;
    (async () => {
      const read = [];
      let last = null;
      const end = await readAll(path, Object.fromEntries(new URLSearchParams(asked)), field, () => live, (page, answer) => { read.push(...page); last = answer; });
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      if (end === FAILED) { setState(FAILED); return; }
      setRows(read);
      setData(last);
      setState(IN);
    })();
    return () => { live = false; };
  }, [path, asked, field, run, onReadStatus]);
  const retry = useCallback(() => {
    setState(READING);
    setRows([]);
    setData(null);
    setRun((n) => n + 1);
  }, []);
  return { state, rows, data, retry };
}

export function useReadOne(path, query, pick, onReadStatus) {
  const [state, setState] = useState(READING);
  const [value, setValue] = useState(null);
  const [run, setRun] = useState(1);
  const asked = new URLSearchParams(query).toString();
  // `pick` reads the answer alone, so a new one on each render asks for no new read.
  const picker = useRef(pick);
  picker.current = pick;
  useEffect(() => {
    let live = true;
    (async () => {
      const data = await readPage(path, Object.fromEntries(new URLSearchParams(asked)), null);
      if (!live) return;
      if (data && data.refused) { onReadStatus(data.refused); return; }
      const picked = data ? picker.current(data) : null;
      if (picked === null || picked === undefined) { setState(FAILED); return; }
      setValue(picked);
      setState(IN);
    })();
    return () => { live = false; };
  }, [path, asked, run, onReadStatus]);
  const retry = useCallback(() => {
    setState(READING);
    setValue(null);
    setRun((n) => n + 1);
  }, []);
  return { state, value, retry };
}
