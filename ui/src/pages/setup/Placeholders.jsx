import { useState } from 'react';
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
  // The page remembers a press that succeeded: the press's own announcement makes /setup read again, and while it
  // does (or if that read fails) the step reads as not answered. So the done line holds from the press on (review
  // round 2).
  const [signed, setSigned] = useState(false);
  const activate = steps && steps.activate;
  const view = activateView({ activate, user, signed });
  if (view === 'move') return <ActivateMove activate={activate} onSigned={() => setSigned(true)} />;
  if (view === 'done') return <SetupActivateDone />;
  return <SetupStepPlaceholder step={ACTIVATE_STEP} />;
}
