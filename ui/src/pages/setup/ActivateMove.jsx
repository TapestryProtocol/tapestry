import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TopBar from '../../components/TopBar';
import { useAuth } from '../../context/AuthContext';
import { useSetupStatus } from '../../context/SetupStatusContext';
import { getActiveSignerOrThrow, assertSignerMatches } from '../../utils/signerGuard';
import { publishEverywhere } from '../../utils/nostrPublish';
import { ACTIVATE_STEP } from './steps';
import { pressMove } from './moveScores';

/**
 * The activate page's move (owner-assistant #3, Loom G5.9.c, ADR owner-assistant/0006 decision 4): for an owner who has
 * asked for a Tapestry Assistant of their own and whose Treasure Map still names the instance's SBA for their scores.
 *
 * Until their own Tapestry Assistant has landed scores here, it says so and links to the Scores page, where a
 * recalculation can be started; the Map is never pointed at a key with no scores. Then one press, pressMove
 * (./moveScores.js): the server builds the Map, the owner signs it, and it is published. Once signed, the page shows
 * the step's done line, never the button again, while /setup's answer is read again (review round 1, blocking 1).
 * Every word comes from ACTIVATE_STEP (steps.js).
 */

/** Once signed: the step's done line, while /setup's answer is read again. */
function ActivateDone() {
  return (
    <div className="bsp-page">
      <TopBar />
      <main className="bsp-content bs-setup-main">
        <Link to="/setup" className="bs-setup-back">← Back to setup</Link>
        <h1 className="bs-setup-title">{ACTIVATE_STEP.label}</h1>
        <p className="bs-assistant-note">{ACTIVATE_STEP.doneText}</p>
      </main>
    </div>
  );
}

export default function ActivateMove({ activate }) {
  const { user } = useAuth();
  const { refresh } = useSetupStatus();
  const [phase, setPhase] = useState('idle'); // idle | working | failed | signed
  const [reason, setReason] = useState('');
  const running = useRef(false);
  const words = ACTIVATE_STEP.move;

  async function press() {
    if (running.current || !user) return;
    running.current = true;
    setPhase('working');
    setReason('');
    const out = await pressMove({
      viewer: user.pubkey,
      ownAssistantPubkey: user.ownAssistantPubkey,
      fetch: (url, init) => fetch(url, init),
      getActiveSignerOrThrow,
      signEvent: (unsigned) => window.nostr.signEvent(unsigned),
      assertSignerMatches,
      publishEverywhere,
    });
    running.current = false;
    if (out.ok) {
      setPhase('signed');
      refresh();
    } else {
      setReason(out.reason);
      setPhase('failed');
    }
  }

  if (phase === 'signed') return <ActivateDone />;

  return (
    <div className="bsp-page">
      <TopBar />
      <main className="bsp-content bs-setup-main">
        <Link to="/setup" className="bs-setup-back">← Back to setup</Link>
        <h1 className="bs-setup-title">{ACTIVATE_STEP.label}</h1>
        {activate && activate.ownScoresLanded === true ? (
          <div>
            <p className="bs-assistant-note">{words.line}</p>
            <button type="button" className="bs-link-btn" onClick={press} disabled={phase === 'working'}>
              {phase === 'working' ? words.busy : words.button}
            </button>
            {phase === 'failed' && (
              <p className="bs-error" role="alert" style={{ margin: '0.75rem 0 0' }}>{words.failure}{reason}</p>
            )}
          </div>
        ) : (
          <div>
            <p className="bs-assistant-note">{words.notYetLine}</p>
            <p><Link to="/assistant/trusted-assertions">{words.scoresLink}</Link></p>
          </div>
        )}
      </main>
    </div>
  );
}
