import { useEffect, useId, useRef } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { SETUP, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import FailurePanel from './FailurePanel';
import SetupLoom from './SetupLoom';
import SetupProgress from './SetupProgress';
import useSetup from './useSetup';

/**
 * /explorer/setup: a first install in two columns (title and intro on the left, step bars and packs on the right).
 * Progress fills the running step bar, and any failure or alert sits directly under its step bar. Each step is one
 * install-setup; useSetup.js sends and follows it. The page never learns where the files come from: the server's
 * environment names them, and no answer holds an address.
 */

const nodesOf = (n) => fill(SETUP.nodes[n === 1 ? 0 : 1], { n: Number(n).toLocaleString('en-US') });
/** What an item says when the page cannot tell what became of the step it sent, by useSetup's `why`. */
const UNKNOWN = { unread: SETUP.unreadAfter, unanswered: SETUP.unanswered };
const packWords = (name) => SETUP.packs[name] || [name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), SETUP.packUnknown];
const visualOf = ({ state, open, job }) => (job ? 'running' : state === 'installed' ? 'done' : !open ? 'later' : 'ready');
const idOf = (step, pack = null) => `${step}:${pack || ''}`;

function Done({ nodes }) {
  return (
    <p className="explorer-setup-done body-small">
      <span className="explorer-setup-mark">
        <svg className="explorer-setup-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" /></svg>
        <span>{SETUP.installed}</span>
      </span>
      <span className="explorer-setup-count">{nodesOf(nodes)}</span>
    </p>
  );
}

function WaitingBars() {
  return (
    <div className="explorer-setup-ghosts" aria-hidden="true">
      <div className="explorer-setup-ghost"><i /><i /></div>
      <div className="explorer-setup-ghost"><i /><i /></div>
    </div>
  );
}

/** One step bar with any failure, installed-with-error notice, or lost-answer alert directly beneath it. */
function StepItem({
  heading: Heading,
  look,
  name,
  says,
  state,
  visual,
  nodes,
  action,
  note,
  small = false,
  onInstall,
  onCheckAgain,
  job,
  failure,
  setStepRef,
  setAlertRef,
}) {
  const showButton = state === 'waiting' || (state === 'ready' && !failure);
  const face = (mirror) => (
    <div className="explorer-setup-face">
      <div className="explorer-setup-words">
        {mirror ? <div className={`${look} explorer-setup-name`}>{name}</div> : <Heading className={`${look} explorer-setup-name`}>{name}</Heading>}
        {says && <p className="body-small explorer-setup-says">{says}</p>}
        {state === 'waiting' && note && (
          <p className="body-small explorer-setup-note"><strong>{note}</strong></p>
        )}
      </div>
      <div className="explorer-setup-right">
        {job && <SetupProgress name={name} phase={job.phase} percent={job.percent} mirror={mirror} />}
        {!job && state === 'installed' && <Done nodes={nodes} />}
        {!mirror && !job && showButton && (
          <Button variant={state === 'ready' ? 'primary' : 'outline'} disabled={state === 'waiting'} aria-label={`${action} ${name}`} onClick={onInstall}>{action}</Button>
        )}
      </div>
    </div>
  );
  const stepStyle = job ? { '--setup-p': Math.max(0, Math.min(1, Number(job.percent || 0) / 100)) } : undefined;
  return (
    <li className="explorer-setup-item">
      <div
        ref={setStepRef}
        tabIndex={-1}
        className={`explorer-setup-step explorer-setup-step-${visual}${small ? ' explorer-setup-step-small' : ''}`}
        style={stepStyle}
      >
        {face(false)}
        {job && (
          <div className="explorer-setup-flip" aria-hidden="true">
            {face(true)}
          </div>
        )}
      </div>
      {failure && failure.detail && !job && state === 'installed' && (
        <div ref={setAlertRef} tabIndex={-1} role="alert" className="explorer-failure explorer-setup-alert">
          <p className="explorer-failure-title body">{fill(SETUP.installedError, { name, why: failure.detail })}</p>
        </div>
      )}
      {failure && failure.unknown && !job && state !== 'installed' && (
        <div ref={setAlertRef} tabIndex={-1} role="alert" className="explorer-failure explorer-setup-alert">
          <p className="explorer-failure-title body">{fill(failure.unknown, { name })}</p>
          <Button variant="secondary" onClick={onCheckAgain}>{SETUP.checkAgain}</Button>
        </div>
      )}
      {failure && !failure.unknown && !job && state !== 'installed' && (
        <div ref={setAlertRef} tabIndex={-1} className="explorer-setup-alert">
          <FailurePanel title={fill(SETUP.failed, { name, why: failure.detail || SETUP.noAnswer })} onTryAgain={onInstall} />
        </div>
      )}
    </li>
  );
}

export default function SetupPage() {
  const { onReadStatus } = useOutletContext();
  const navigate = useNavigate();
  const packsHeadingId = useId();
  const { data, error, status, busy, refused, refresh, checkAgain, install } = useSetup();
  const stepRefs = useRef(new Map());
  const alertRefs = useRef(new Map());
  const acted = useRef(null);

  useEffect(() => { if (status === 401 || status === 403) onReadStatus(status); }, [status, onReadStatus]);

  const setStepRef = (id) => (el) => {
    if (el) stepRefs.current.set(id, el);
    else stepRefs.current.delete(id);
  };
  const setAlertRef = (id) => (el) => {
    if (el) alertRefs.current.set(id, el);
    else alertRefs.current.delete(id);
  };

  // Preserve keyboard focus when a user-triggered install or Check again changes a step's state.
  const allItems = data ? (() => {
    const running = data.job && data.job.running ? data.job : null;
    const now = running || (busy && { ...busy, phase: 'download', percent: 0 });
    const jobOf = (step, pack = null) => (now && now.step === step && now.pack === pack ? now : null);
    const failureOf = (step, pack = null) => {
      if (refused && refused.step === step && refused.pack === pack) return { detail: null, unknown: UNKNOWN[refused.why] || null };
      return data.job && !data.job.running && data.job.error && data.job.step === step && data.job.pack === pack ? { detail: data.job.error, unknown: null } : null;
    };
    const stateOf = ({ installed, open, step, pack }) => {
      if (jobOf(step, pack)) return 'running';
      if (installed) return 'installed';
      return open && !now && data.mayInstall ? 'ready' : 'waiting';
    };
    const ready = data.firmware.installed && data.foundation.installed && !jobOf('foundation');
    return [
      { id: idOf('firmware'), state: stateOf({ installed: data.firmware.installed, open: data.firmware.configured, step: 'firmware' }), job: jobOf('firmware'), failure: failureOf('firmware') },
      { id: idOf('foundation'), state: stateOf({ installed: data.foundation.installed, open: data.firmware.installed && data.foundation.configured, step: 'foundation' }), job: jobOf('foundation'), failure: failureOf('foundation') },
      ...data.packs.map((p) => ({
        id: idOf('pack', p.name),
        state: stateOf({ installed: p.installed, open: ready, step: 'pack', pack: p.name }),
        job: jobOf('pack', p.name),
        failure: failureOf('pack', p.name),
      })),
    ];
  })() : [];

  useEffect(() => {
    const pending = acted.current;
    if (!pending || typeof document === 'undefined') return;
    const cur = allItems.find((item) => item.id === pending.id);
    if (!cur) return;
    const hasFailure = !!cur.failure;
    if (cur.state === pending.state && hasFailure === pending.hadFailure) return;
    const stepEl = stepRefs.current.get(cur.id);
    const alertEl = alertRefs.current.get(cur.id);
    const active = document.activeElement;
    const mayMove = !active || active === document.body || (stepEl && stepEl.contains(active)) || (alertEl && alertEl.contains(active));
    if (mayMove) {
      const focus = (el) => { if (el && typeof el.focus === 'function') el.focus({ preventScroll: true }); };
      if (!cur.job && hasFailure) focus(alertEl);
      else if (cur.state === 'ready' && pending.hadFailure) focus((stepEl && typeof stepEl.querySelector === 'function' && stepEl.querySelector('button:not(:disabled)')) || stepEl);
      else focus(stepEl);
    }
    if ((cur.state === 'installed' || cur.state === 'ready') && !hasFailure) acted.current = null;
    else acted.current = { id: cur.id, state: cur.state, hadFailure: hasFailure };
  });

  if (!data) {
    if (error) {
      return (
        <div className="explorer-setup explorer-setup-single" data-explorer-phone="">
          <FailurePanel pageTitle title={SETUP.unread} detail={error} onTryAgain={refresh} />
        </div>
      );
    }
    return (
      <div className="explorer-setup" data-explorer-phone="">
        <header className="explorer-setup-side">
          <h1 className="h2 explorer-setup-title">{SETUP.title}</h1>
        </header>
        <div className="explorer-setup-main">
          <div className="explorer-setup-wait">
            <p role="status" className="body-small">{SETUP.reading}</p>
            <WaitingBars />
          </div>
        </div>
      </div>
    );
  }

  const { firmware, foundation, packs, job, mayInstall } = data;
  const running = job && job.running ? job : null;
  const now = running || (busy && { ...busy, phase: 'download', percent: 0 });
  const jobOf = (step, pack = null) => (now && now.step === step && now.pack === pack ? now : null);
  const failureOf = (step, pack = null) => {
    if (refused && refused.step === step && refused.pack === pack) return { detail: null, unknown: UNKNOWN[refused.why] || null };
    return job && !job.running && job.error && job.step === step && job.pack === pack ? { detail: job.error, unknown: null } : null;
  };
  const stateOf = ({ installed, open, step, pack }) => {
    if (jobOf(step, pack)) return 'running';
    if (installed) return 'installed';
    return open && !now && mayInstall ? 'ready' : 'waiting';
  };

  const problem = !data.on ? SETUP.off : data.graph === 'other' ? SETUP.other : data.graph === 'starting' && !now ? SETUP.starting : null;
  const started = foundation.parts.some((p) => p.installed);
  const steps = [
    { step: 'firmware', ...firmware, open: firmware.configured, note: firmware.configured ? null : SETUP.unconfigured },
    {
      step: 'foundation',
      ...foundation,
      open: firmware.installed && foundation.configured,
      note: !foundation.configured ? SETUP.unconfigured : firmware.installed ? null : SETUP.after.foundation,
      action: started ? SETUP.goOn : SETUP.install,
    },
  ];
  // Its last weft is in the graph a while before its nodes are prepared, so the step is over only when it stops running.
  const ready = firmware.installed && foundation.installed && !jobOf('foundation');

  const actInstall = (step, pack, state, failure) => () => {
    acted.current = { id: idOf(step, pack), state, hadFailure: !!failure };
    install(step, pack);
  };
  const actCheck = (step, pack, state, failure) => () => {
    acted.current = { id: idOf(step, pack), state, hadFailure: !!failure };
    checkAgain();
  };

  const stepEntries = steps.map((s) => {
    const state = stateOf(s);
    const stepJob = jobOf(s.step);
    const failure = failureOf(s.step);
    const visual = visualOf({ state, open: s.open, job: stepJob });
    return { ...s, state, stepJob, failure, visual };
  });
  const packEntries = packs.map((p) => {
    const state = stateOf({ installed: p.installed, open: ready, step: 'pack', pack: p.name });
    const packJob = jobOf('pack', p.name);
    const failure = failureOf('pack', p.name);
    const visual = visualOf({ state, open: ready, job: packJob });
    return { ...p, state, packJob, failure, visual };
  });

  return (
    <div className="explorer-setup" data-explorer-phone="">
      <header className="explorer-setup-side">
        <h1 className="h2 explorer-setup-title">{SETUP.title}</h1>
        {!problem && <p className="body explorer-setup-lead">{ready ? SETUP.introReady : SETUP.intro}</p>}
        {!mayInstall && data.on && <p className="body-small explorer-setup-owner">{SETUP.ownerOnly}</p>}
      </header>
      <div className="explorer-setup-main">
        {problem ? (
          data.graph === 'starting' && !now ? (
            <div className="explorer-setup-wait" role="status">
              <h2 className="h4">{problem[0]}</h2>
              <p className="body-small">{problem[1]}</p>
              <WaitingBars />
            </div>
          ) : (
            <div className="explorer-setup-notice" role="status">
              <h2 className="h4">{problem[0]}</h2>
              <p className="body-small">{problem[1]}</p>
            </div>
          )
        ) : (
          <>
            <ol className="explorer-setup-steps explorer-setup-woven">
              <SetupLoom
                rows=":scope > li > .explorer-setup-step"
                states={stepEntries.map((s) => s.visual)}
                parts={stepEntries.map((s) => (s.stepJob ? Number(s.stepJob.percent || 0) / 100 : 0))}
              />
              {stepEntries.map((s) => {
                const [name, says] = SETUP.steps[s.step];
                const id = idOf(s.step);
                return (
                  <StepItem
                    key={s.step}
                    heading="h2"
                    look="h4"
                    name={name}
                    says={says}
                    state={s.state}
                    visual={s.visual}
                    nodes={s.nodes}
                    action={s.action || SETUP.install}
                    note={s.note}
                    onInstall={actInstall(s.step, null, s.state, s.failure)}
                    onCheckAgain={actCheck(s.step, null, s.state, s.failure)}
                    job={s.stepJob}
                    failure={s.failure}
                    setStepRef={setStepRef(id)}
                    setAlertRef={setAlertRef(id)}
                  />
                );
              })}
            </ol>
            {packEntries.length > 0 && (
              <section className="explorer-setup-packs-section" aria-labelledby={packsHeadingId}>
                <h2 id={packsHeadingId} className="h4 explorer-setup-packs-title">{SETUP.steps.packs[0]}</h2>
                <p className="body-small explorer-setup-packs-lead">{SETUP.steps.packs[1]}</p>
                <ul className="explorer-setup-packs explorer-setup-woven">
                  <SetupLoom
                    rows=":scope > li > .explorer-setup-step"
                    states={packEntries.map((p) => p.visual)}
                    parts={packEntries.map((p) => (p.packJob ? Number(p.packJob.percent || 0) / 100 : 0))}
                    small
                  />
                  {packEntries.map((p) => {
                    const [name, says] = packWords(p.name);
                    const id = idOf('pack', p.name);
                    return (
                      <StepItem
                        key={p.name}
                        heading="h3"
                        look="body explorer-setup-pack-name"
                        name={name}
                        says={says}
                        state={p.state}
                        visual={p.visual}
                        nodes={p.nodes}
                        action={SETUP.install}
                        note={!ready ? SETUP.after.packs : null}
                        small
                        onInstall={actInstall('pack', p.name, p.state, p.failure)}
                        onCheckAgain={actCheck('pack', p.name, p.state, p.failure)}
                        job={p.packJob}
                        failure={p.failure}
                        setStepRef={setStepRef(id)}
                        setAlertRef={setAlertRef(id)}
                      />
                    );
                  })}
                </ul>
              </section>
            )}
            {ready && (
              <div className="explorer-setup-end">
                <Button size="lg" onClick={() => navigate('/')}>{SETUP.open}</Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
