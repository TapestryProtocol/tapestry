import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { nextBatch } from '@tapestry/explorerConcept';
import { FAILED, IN, readAnswer } from './readAll';

/**
 * The marks of a concept's Elements table (tapestry-explorer-read #7; ADR tapestry-explorer-read/0007 Decision 3): each
 * element's check against the concept's JSON Schema, read with graph check-elements once the Elements read is in and
 * the concept has elements. Nothing is kept between visits (D57).
 *
 * Each request asks for up to BATCH keys that have no answer and no request on its way: first those of the rows on
 * screen, then the rest in the table's name order (explorerConcept.js's nextBatch). At most AT_ONCE requests are on their
 * way at once, and each answer lets the next one go, from the rows then on screen. A request sends concept, then one
 * nodes value for each key, then pov=everyone.
 *
 * An answer gives each of its keys its entry, which the cell reads with explorerConcept.js's cellCheck and hands to
 * explorerWord.js's reasonsOf as the answer. A key the answer holds no entry for is answered with none, and reads
 * "No mark". An answer that lists no JSON Schema says the concept has none, and no request follows. A request that
 * fails, or answers anything but a success, ends the checking: no request starts, those on their way still land, and
 * the marks that arrived stay. `retry` then asks again for the keys with no answer, by the same schedule. A 401 or a 403
 * goes to the gate through onReadStatus, and no request follows. A new concept or leaving the page drops every answer
 * still on its way.
 *
 * useMarks(conceptKey, keys, onReadStatus): `keys` are the tapestryKeys to ask for, in name order, none until the rows
 * show: every row's but a value node's. When every row is a value node, the Elements tab gives the concept's own.
 * Returns { state, marks, arrived, total, retry, onShown }:
 *   state    CHECKING, IN (every key answered), FAILED or NONE (the concept has no JSON Schema); IN and FAILED are
 *            readAll.js's
 *   marks    a Map from each answered key to its entry, or to null when the answer held none
 *   arrived  the keys answered; total every key
 *   onShown(keys)  the keys of the rows on screen, which the next request starts from
 */

export const CHECKING = 'checking';
export const NONE = 'none';

const CHECK = '/api/tapestry/graph/check-elements';
const BATCH = 100;
const AT_ONCE = 3;
const NL = String.fromCharCode(10);

/** The answer's data when it is a success, else null. */
function dataOf(status, body) {
  if (status < 200 || status > 299 || !body || body.success !== true || !body.data) return null;
  const { schemas, elements } = body.data;
  return Array.isArray(schemas) && Array.isArray(elements) ? body.data : null;
}

export default function useMarks(conceptKey, keys, onReadStatus) {
  const [marks, setMarks] = useState(() => new Map());
  const [failed, setFailed] = useState(false);
  const [none, setNone] = useState(false);
  const got = useRef(marks);
  const shown = useRef([]);
  const again = useRef(() => {});
  // onReadStatus reads the answer alone, so a new one on a render restarts no request.
  const refused = useRef(onReadStatus);
  refused.current = onReadStatus;
  // The keys are read through their text, so a caller may build the list on each render.
  const sig = keys.join(NL);

  useEffect(() => {
    const list = sig ? sig.split(NL) : [];
    if (!list.length) return undefined;
    let live = true;
    let open = 0;
    let halted = false;
    let failing = false;
    // Every key answered or on its way. A failed request's keys leave it, so "Try again" asks for them.
    const asked = new Set(list.filter((k) => got.current.has(k)));

    const send = () => {
      while (live && !halted && !failing && open < AT_ONCE) {
        const batch = nextBatch(list, shown.current, asked, BATCH);
        if (!batch.length) return;
        batch.forEach((k) => asked.add(k));
        open += 1;
        check(batch);
      }
    };

    const check = async (batch) => {
      const query = new URLSearchParams();
      query.append('concept', conceptKey);
      batch.forEach((k) => query.append('nodes', k));
      query.append('pov', 'everyone');
      const { status, body } = await readAnswer(CHECK, query);
      open -= 1;
      if (!live) return;
      if (status === 401 || status === 403) { halted = true; refused.current(status); return; }
      const data = dataOf(status, body);
      if (!data) {
        batch.forEach((k) => asked.delete(k));
        failing = true;
        setFailed(true);
        return;
      }
      if (!data.schemas.length) { halted = true; setNone(true); return; }
      const entries = new Map(data.elements.filter((e) => e && typeof e.node === 'string').map((e) => [e.node, e]));
      const next = new Map(got.current);
      batch.forEach((k) => next.set(k, entries.get(k) || null));
      got.current = next;
      setMarks(next);
      send();
    };

    again.current = () => {
      if (!live || !failing) return;
      failing = false;
      setFailed(false);
      send();
    };
    send();
    return () => { live = false; };
  }, [conceptKey, sig]);

  const total = keys.length;
  const arrived = useMemo(() => keys.filter((k) => marks.has(k)).length, [keys, marks]);
  let state = CHECKING;
  if (none) state = NONE;
  else if (failed) state = FAILED;
  else if (total > 0 && arrived >= total) state = IN;
  const retry = useCallback(() => again.current(), []);
  const onShown = useCallback((list) => { shown.current = list; }, []);
  return { state, marks, arrived, total, retry, onShown };
}
