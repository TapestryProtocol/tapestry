import { SETUP, fill } from '@tapestry/explorerWords';

/**
 * A running step's figure and phase line, plus the visually hidden progressbar (omitted on the clipped colour mirror).
 * The visual fill itself is drawn behind the step bar by SetupLoom.jsx and mirrored on slanted bars by SetupPage.jsx.
 */
export default function SetupProgress({ name, phase, percent, mirror = false }) {
  const says = SETUP.phases[phase] || SETUP.installing;
  return (
    <div className="explorer-setup-progress-side">
      <span className="explorer-setup-pct">{percent}%</span>
      <span className="explorer-setup-phase body-small">{says}</span>
      {!mirror && (
        <div
          className="explorer-sr-only"
          role="progressbar"
          aria-label={fill(SETUP.progress, { name })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={`${percent}%, ${says}`}
        />
      )}
    </div>
  );
}
