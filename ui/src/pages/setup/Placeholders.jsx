import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TopBar from '../../components/TopBar';
import { FOLLOW_STEP, ACTIVATE_STEP } from './steps';
import ActivateMove from './ActivateMove';
import { activateView } from './moveScores';
import { useSetupStatus } from '../../context/SetupStatusContext';
import { useAuth } from '../../context/AuthContext';

/**
 * Placeholder pages for /setup's steps 2 and 3 (setup-page-scaffold #1).
 *
 * Each says plainly that it is a placeholder and what the page will do. Building them is queued
 * (engineering-team/stories/_intake.md, entry dated 2026-09-20; ngit issues 98821708 and 64a5f7bf).
 * Replace an export with a real page file when its step is built, as setup-create-account #1 did for
 * step 1 (./CreateAccount.jsx).
 *
 * The activate page is real for one owner only: one who has asked for a Tapestry Assistant of their own. While their Map
 * still names the SBA for their scores they get the move (./ActivateMove.jsx), and once it names their own Tapestry
 * Assistant, the step's done line (owner-assistant #3, ADR owner-assistant/0006 decision 4; review round 1). Everyone
 * else still sees the placeholder. activateView (./moveScores.js) decides.
 */

function SetupStepPlaceholder({ step }) {
  return (
    <div className="bsp-page">
      <TopBar />
      <main className="bsp-content bs-setup-main">
        <Link to="/setup" className="bs-setup-back">← Back to setup</Link>
        <h1 className="bs-setup-title">{step.label}</h1>
        <div className="bs-setup-placeholder">
          <p><strong>Placeholder page.</strong></p>
          <p>{step.placeholder}</p>
        </div>
      </main>
    </div>
  );
}

/** The activate step done, for an owner who has asked: their Map names their own Tapestry Assistant (round 1). */
function SetupActivateDone() {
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

export function SetupFollow() {
  return <SetupStepPlaceholder step={FOLLOW_STEP} />;
}

export function SetupActivate() {
  const { steps } = useSetupStatus();
  const { user } = useAuth();
  // The page holds the press, not /setup: the press's own publish announces the Map right after the local write, and
  // that makes /setup read again while the outside relays are still answering. Meanwhile the step reads as not
  // answered. So the move view holds while a press is in flight, on the last moving step it had, and the done line from
  // the press's success on (review rounds 2 and 3). Both are forgotten when the person signs out or changes.
  const [signed, setSigned] = useState(false);
  const [pressing, setPressing] = useState(false);
  const lastMoving = useRef(null);
  const who = user ? user.pubkey : null;
  useEffect(() => { setSigned(false); setPressing(false); }, [who]);
  const activate = steps && steps.activate;
  if (activate && activate.moving === true) lastMoving.current = activate;
  const view = activateView({ activate, user, signed, pressing });
  if (view === 'move') {
    return (
      <ActivateMove
        activate={pressing && lastMoving.current ? lastMoving.current : activate}
        onPressing={setPressing}
        onSigned={() => setSigned(true)}
      />
    );
  }
  if (view === 'done') return <SetupActivateDone />;
  return <SetupStepPlaceholder step={ACTIVATE_STEP} />;
}
