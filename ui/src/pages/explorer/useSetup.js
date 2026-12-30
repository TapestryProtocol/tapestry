import { useCallback, useEffect, useRef, useState } from 'react';
import useChange from './useChange';
import { useConfig } from '../../context/ConfigContext';

/**
 * The first install's state and its one action, for the Set up page (lifecycle setup-status and install-setup).
 *
 *   readSetup()        one read → { data } or { error, status }
 *   needsSetup(data)   whether the reader belongs on the Set up page: nothing, or only part of the bottom, is installed
 *   useOnV2()          whether the instance runs firmware v2, for what only it has
 *   useSetup()         { data, error, status, busy, refused, refresh, checkAgain, install }
 *                        busy      the step this page sent, { step, pack }, until its answer is in and read
 *                        refused   the last one sent, { step, pack, why }, or null. A step that ran and failed says why in
 *                                  data.job. `why` is 'refused' when the server answered that it did not run, 'unread'
 *                                  when the state read after sending returned no data, and 'unanswered' when no readable
 *                                  answer came and the state has no job of this press: it may have started or not
 *                        checkAgain  reads the state once, and drops `refused` when it answers
 *
 * The install is sent once and followed by reading the state twice a second: how far it is, and at its end whether the graph
 * holds it. So a page opened again halfway shows the running step, and an answer lost on the way (a proxy that gave up
 * waiting) is no failure.
 */

const STATUS = '/api/tapestry/lifecycle/setup-status';
const INSTALL = '/api/tapestry/lifecycle/install-setup';
const WHILE_RUNNING = 500;
const WHILE_STARTING = 2000;

export async function readSetup() {
  try {
    const res = await fetch(STATUS, { credentials: 'same-origin' });
    const body = await res.json().catch(() => null);
    if (res.ok && body && body.success === true && body.data) return { data: body.data };
    return { error: (body && body.error) || `HTTP ${res.status}`, status: res.status };
  } catch (err) {
    return { error: String((err && err.message) || err), status: null };
  }
}

export function needsSetup(data) {
  if (!data || !data.on) return false;
  if (data.graph === 'blank' || data.graph === 'starting') return true;
  return data.graph === 'ready' && data.foundation.configured && !data.foundation.installed;
}

/** Whether the instance runs firmware v2; false until it is known. The app's shared configuration says it, so no page asks again. */
export function useOnV2() {
  return useConfig().firmware === 'v2';
}

export default function useSetup() {
  const [answer, setAnswer] = useState({});
  const [busy, setBusy] = useState(null);
  const [refused, setRefused] = useState(null);
  const { send } = useChange(INSTALL);
  const mounted = useRef(true);
  const latest = useRef(0);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const refresh = useCallback(async () => {
    const mine = ++latest.current;
    const got = await readSetup();
    // A read that fails once while a step runs keeps what the page shows; the next one is half a second away.
    if (mounted.current && mine === latest.current) {
      setAnswer((was) => (got.data ? got : { ...got, data: was.data }));
      if (got.data) setRefused((was) => (was && was.why === 'unread' ? null : was));
    }
    return got;
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const checkAgain = useCallback(async () => {
    const got = await refresh();
    if (mounted.current && got.data) setRefused(null);
  }, [refresh]);

  const { data } = answer;
  // The job the page knew when a step is sent: the same one after it is an earlier press's.
  const lastJob = useRef(null);
  lastJob.current = (data && data.job) || null;
  const running = !!busy || !!(data && data.job && data.job.running);
  const every = running ? WHILE_RUNNING : data && data.graph === 'starting' ? WHILE_STARTING : null;
  useEffect(() => {
    if (!every) return undefined;
    let timer;
    let live = true;
    const next = () => { timer = setTimeout(async () => { await refresh(); if (live) next(); }, every); };
    next();
    return () => { live = false; clearTimeout(timer); };
  }, [every, refresh]);

  const install = useCallback(async (step, pack = null) => {
    setRefused(null);
    setBusy({ step, pack });
    const was = lastJob.current && lastJob.current.startedAt;
    const said = await send(pack ? { step, pack } : { step });
    // The state says whether the step ran, is running still, or why it failed. The answer is needed only when the state
    // has no job of this press: a refusal means it did not run, and no readable answer means nobody here knows.
    const { data: now } = await refresh();
    if (!mounted.current) return;
    if (!now) {
      setRefused({ step, pack, why: 'unread' });
    } else {
      const { job } = now;
      const unanswered = !said || said.kind === 'unreached' || said.kind === 'unknown';
      const mine = !!job && job.step === step && job.pack === pack && !(unanswered && job.startedAt === was);
      if (!mine) setRefused({ step, pack, why: unanswered ? 'unanswered' : 'refused' });
    }
    setBusy(null);
  }, [refresh, send]);

  return { ...answer, busy, refused, refresh, checkAgain, install };
}
