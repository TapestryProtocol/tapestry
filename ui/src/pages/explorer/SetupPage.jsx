import { useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { SETUP, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import SetupProgress from './SetupProgress';
import useSetup from './useSetup';

/**
 * /explorer/setup: a first install, one button a step. The firmware, then the foundation, then any knowledge packs, and
 * the way into the Explorer once the first two are in. Each step is one install-setup; useSetup.js sends and follows it.
 * The page never learns where the files come from: the server's environment names them, and no answer holds an address.
 *
 * Later all of it may be one button, or run by itself on a first start: the server's side is the same three steps.
 */

const nodesOf = (n) => fill(SETUP.nodes[n === 1 ? 0 : 1], { n: Number(n).toLocaleString('en-US') });
/** The step to act on has the brand's edge; every other card a hairline. */
const edge = (on) => ({ border: `1px solid ${on ? 'rgb(var(--brand-link) / 0.55)' : 'hsl(var(--border))'}` });
/** What an item says when the page cannot tell what became of the step it sent, by useSetup's `why`. */
const UNKNOWN = { unread: SETUP.unreadAfter, unanswered: SETUP.unanswered };
const packWords = (name) => SETUP.packs[name] || [name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), null];

function Done({ nodes }) {
  return (
    <p className="explorer-setup-done body-small">
      <svg className="explorer-setup-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" /></svg>
      <span>{SETUP.installed}</span>
      <span className="explorer-setup-count">{nodesOf(nodes)}</span>
    </p>
  );
}

/** One thing to install: its words beside its button or its tick, then its bar while it runs or why it failed. */
function Item({ heading: Heading, look, name, says, state, nodes, action, onInstall, onCheckAgain, job, failure }) {
  return (
    <>
      <div className="explorer-setup-row">
        <div className="explorer-setup-words">
          <Heading className={look}>{name}</Heading>
          {says && <p className="body-small explorer-setup-says">{says}</p>}
        </div>
        {state === 'installed' && <Done nodes={nodes} />}
        {(state === 'waiting' || (state === 'ready' && !failure)) && (
          <Button variant={state === 'ready' ? 'primary' : 'outline'} disabled={state === 'waiting'} aria-label={`${action} ${name}`} onClick={onInstall}>{action}</Button>
        )}
      </div>
      {job && <SetupProgress name={name} phase={job.phase} percent={job.percent} />}
      {failure && failure.detail && !job && state === 'installed' && (
        <div role="alert" className="explorer-failure">
          <p className="explorer-failure-title body">{fill(SETUP.installedError, { name, why: failure.detail })}</p>
        </div>
      )}
      {failure && failure.unknown && !job && state !== 'installed' && (
        <div role="alert" className="explorer-failure">
          <p className="explorer-failure-title body">{fill(failure.unknown, { name })}</p>
          <Button variant="secondary" onClick={onCheckAgain}>{SETUP.checkAgain}</Button>
        </div>
      )}
      {failure && !failure.unknown && !job && state !== 'installed' && (
        <FailurePanel title={fill(SETUP.failed, { name, why: failure.detail || SETUP.noAnswer })} onTryAgain={onInstall} />
      )}
    </>
  );
}

function Message({ words: [title, says] }) {
  return (
    <div className="explorer-setup-message" role="status">
      <h2 className="h4">{title}</h2>
      <p className="body-small">{says}</p>
    </div>
  );
}

export default function SetupPage() {
  const { onReadStatus } = useOutletContext();
  const navigate = useNavigate();
  const { data, error, status, busy, refused, refresh, checkAgain, install } = useSetup();
  useEffect(() => { if (status === 401 || status === 403) onReadStatus(status); }, [status, onReadStatus]);

  if (!data) {
    return error
      ? <FailurePanel pageTitle title={SETUP.unread} detail={error} onTryAgain={refresh} />
      : <p role="status" className="body-small">{SETUP.reading}</p>;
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

  return (
    <div className="explorer-setup">
      <header className="explorer-setup-head">
        <h1 className="h2">{SETUP.title}</h1>
        {problem ? null : <p className="body">{ready ? SETUP.introReady : SETUP.intro}</p>}
        {!mayInstall && data.on && <p className="body-small">{SETUP.ownerOnly}</p>}
      </header>
      {problem ? <Message words={problem} /> : (
        <>
          <ol className="explorer-setup-steps">
            {steps.map((s) => {
              const state = stateOf(s);
              const [name, says] = SETUP.steps[s.step];
              return (
                <li key={s.step}>
                  <Card style={edge(state === 'ready' || state === 'running')} padding="var(--pad-card)" className="explorer-setup-card">
                    <Item
                      heading="h2"
                      look="h4"
                      name={name}
                      says={says}
                      state={state}
                      nodes={s.nodes}
                      action={s.action || SETUP.install}
                      onInstall={() => install(s.step)}
                      onCheckAgain={checkAgain}
                      job={jobOf(s.step)}
                      failure={failureOf(s.step)}
                    />
                    {state === 'waiting' && s.note && <p className="body-small explorer-setup-note">{s.note}</p>}
                  </Card>
                </li>
              );
            })}
            <li>
              <Card style={edge(ready)} padding="var(--pad-card)" className="explorer-setup-card">
                <div className="explorer-setup-words">
                  <h2 className="h4">{SETUP.steps.packs[0]}</h2>
                  <p className="body-small explorer-setup-says">{SETUP.steps.packs[1]}</p>
                </div>
                {packs.length ? (
                  <ul className="explorer-setup-packs">
                    {packs.map((p) => {
                      const [name, says] = packWords(p.name);
                      return (
                        <li key={p.name}>
                          <Item
                            heading="h3"
                            look="body explorer-setup-pack-name"
                            name={name}
                            says={says}
                            state={stateOf({ installed: p.installed, open: ready, step: 'pack', pack: p.name })}
                            nodes={p.nodes}
                            action={SETUP.install}
                            onInstall={() => install('pack', p.name)}
                            onCheckAgain={checkAgain}
                            job={jobOf('pack', p.name)}
                            failure={failureOf('pack', p.name)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="body-small explorer-setup-note">{SETUP.noPacks}</p>}
                {packs.length > 0 && !ready && <p className="body-small explorer-setup-note">{SETUP.after.packs}</p>}
              </Card>
            </li>
          </ol>
          {ready && (
            <div className="explorer-setup-end">
              <Button size="lg" onClick={() => navigate('/')}>{SETUP.open}</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
