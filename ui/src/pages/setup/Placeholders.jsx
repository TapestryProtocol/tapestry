import { Link } from 'react-router-dom';
import TopBar from '../../components/TopBar';
import { FOLLOW_STEP, ACTIVATE_STEP } from './steps';
import ActivateMove from './ActivateMove';
import { useSetupStatus } from '../../context/SetupStatusContext';

/**
 * Placeholder pages for /setup's steps 2 and 3 (setup-page-scaffold #1).
 *
 * Each says plainly that it is a placeholder and what the page will do. Building them is queued
 * (engineering-team/stories/_intake.md, entry dated 2026-09-20; ngit issues 98821708 and 64a5f7bf).
 * Replace an export with a real page file when its step is built, as setup-create-account #1 did for
 * step 1 (./CreateAccount.jsx).
 *
 * The activate page is real for one case only: an owner who has asked for a Tapestry Assistant of their own and whose
 * Map still names the SBA for their scores gets the move (./ActivateMove.jsx; owner-assistant #3, ADR
 * owner-assistant/0006 decision 4). Everyone else still sees the placeholder.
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

export function SetupFollow() {
  return <SetupStepPlaceholder step={FOLLOW_STEP} />;
}

export function SetupActivate() {
  const { steps } = useSetupStatus();
  const activate = steps && steps.activate;
  if (activate && activate.moving === true) return <ActivateMove activate={activate} />;
  return <SetupStepPlaceholder step={ACTIVATE_STEP} />;
}
