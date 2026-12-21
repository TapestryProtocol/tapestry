import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { changeAsked, changeDone, changeKept, changeSent, gateStatus, locked as lockedOf, safetyRead, safetyStart } from '@tapestry/explorerSafety';

/**
 * Firmware safety, read once for the whole Explorer (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 1
 * and Amendment 1). The only Explorer file that sends GET and PUT /api/firmware-safety.
 *
 * FirmwareSafetyProvider reads the switch when `active` turns true, again as each Explorer page opens (a change of
 * location.pathname), and on recheck(). A re-read keeps the state drawn until it answers, and an answer that arrives
 * after a newer read started, or after a PUT answered, is dropped. It sends the owner's PUT on confirm(), at once for
 * a press that asks no confirm (turning safety on), and on "Try again", one call at a time. A 401 or a 403 goes to
 * onReadStatus, as every read's does.
 * explorerSafety holds every rule; this file only sends the calls and keeps the state.
 *
 * The value: the state (status, on, version, change, failure), `locked`, `role`, and ask(to), keep(), confirm(),
 * tryAgain(), recheck(), openSwitch(), with `openRequest`, which openSwitch() raises, and `focusHandled`, a ref holding
 * the last request the menu group answered (ADR § 2, "Opening on request").
 *
 * DEFAULT_SAFETY is the value with no provider: in, on, locked, version 0, and every function a no-op. That is today's
 * Explorer, so a page rendered without the provider behaves as before. useSafetyFollow(fn) calls fn each time `version`
 * rises after the hook mounted, never on mount: a switch-following read re-reads quietly then (ADR § 4).
 */

const SAFETY = '/api/firmware-safety';
const noop = () => {};

export const DEFAULT_SAFETY = {
  status: 'in',
  on: true,
  locked: true,
  version: 0,
  change: null,
  failure: null,
  role: null,
  ask: noop,
  keep: noop,
  confirm: noop,
  tryAgain: noop,
  recheck: noop,
  openSwitch: noop,
  openRequest: 0,
  focusHandled: { current: 0 },
};

export const FirmwareSafetyContext = createContext(DEFAULT_SAFETY);

/** One call's raw result, as explorerSafety reads it: { status, body, networkError }. */
async function call(init) {
  try {
    const res = await fetch(SAFETY, { credentials: 'same-origin', ...init });
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    return { status: res.status, body, networkError: null };
  } catch (err) {
    return { status: 0, body: null, networkError: (err && err.message) || 'Network error' };
  }
}

export function FirmwareSafetyProvider({ active = true, role = null, onReadStatus, children }) {
  const { pathname } = useLocation();
  const [state, setState] = useState(safetyStart);
  const [openRequest, setOpenRequest] = useState(0);
  const focusHandled = useRef(0);
  const current = useRef(state);
  current.current = state;
  const readStatus = useRef(onReadStatus);
  readStatus.current = onReadStatus;
  const readSeq = useRef(0);
  const sending = useRef(false);
  const lastTo = useRef(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const read = useCallback(async () => {
    readSeq.current += 1;
    const seq = readSeq.current;
    const answer = await call({ method: 'GET' });
    if (!mounted.current || seq !== readSeq.current) return;
    const gate = gateStatus(answer);
    if (gate) {
      if (readStatus.current) readStatus.current(gate);
      return;
    }
    setState((s) => safetyRead(s, answer));
  }, []);

  useEffect(() => {
    if (active) read();
  }, [active, pathname, read]);

  const send = useCallback(async (to) => {
    if (sending.current) return;
    sending.current = true;
    lastTo.current = to;
    // The PUT answers with the switch as the graph now holds it, so a read sent before it answers from before it. A read
    // sent while it is out may too, so its answer drops every read still out.
    readSeq.current += 1;
    const answer = await call({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: to }) });
    readSeq.current += 1;
    sending.current = false;
    if (!mounted.current) return;
    const gate = gateStatus(answer);
    if (gate && readStatus.current) readStatus.current(gate);
    setState((s) => changeDone(s, answer));
  }, []);

  // Only the owner changes the switch (ADR firmware-safety-switch/0002 § 1, OWNER_ONLY_ACTION); an admin's is disabled.
  const ask = useCallback((to) => {
    if (role !== 'owner') return;
    const s = current.current;
    const want = typeof to === 'boolean' ? to : !s.on;
    const next = changeAsked(s, want);
    if (next === s) return;
    setState((cur) => changeAsked(cur, want));
    if (next.change.phase === 'sending') send(want);
  }, [role, send]);

  const keep = useCallback(() => {
    setState((cur) => changeKept(cur));
  }, []);

  const confirm = useCallback(() => {
    const s = current.current;
    if (role !== 'owner' || !s.change || s.change.phase !== 'confirm') return;
    const { to } = s.change;
    setState((cur) => changeSent(cur));
    send(to);
  }, [role, send]);

  // "Try again": after a failed read, the read again; after a change not made, the same change with no second confirm.
  const tryAgain = useCallback(() => {
    const s = current.current;
    if (s.status === 'failed') {
      read();
      return;
    }
    const to = lastTo.current;
    if (role !== 'owner' || !s.failure || typeof to !== 'boolean') return;
    if (changeSent(changeAsked(s, to)) === s) return;
    setState((cur) => changeSent(changeAsked(cur, to)));
    send(to);
  }, [role, read, send]);

  const openSwitch = useCallback(() => {
    setOpenRequest((n) => n + 1);
  }, []);

  const value = useMemo(() => ({
    ...state,
    locked: lockedOf(state),
    role,
    ask,
    keep,
    confirm,
    tryAgain,
    recheck: read,
    openSwitch,
    openRequest,
    focusHandled,
  }), [state, role, ask, keep, confirm, tryAgain, read, openSwitch, openRequest]);

  return <FirmwareSafetyContext.Provider value={value}>{children}</FirmwareSafetyContext.Provider>;
}

export function useFirmwareSafety() {
  return useContext(FirmwareSafetyContext);
}

export function useSafetyFollow(fn) {
  const { version } = useFirmwareSafety();
  const seen = useRef(version);
  useEffect(() => {
    const rose = version > seen.current;
    seen.current = version;
    if (rose) fn();
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
}
