import { SETUP, fill } from '@tapestry/explorerWords';

/** A running step's bar: what it is doing in words, how far it is, and the bar itself. */
export default function SetupProgress({ name, phase, percent }) {
  const says = SETUP.phases[phase] || SETUP.installing;
  return (
    <div className="explorer-setup-progress">
      <div className="explorer-setup-progress-line body-small">
        <span>{says}</span>
        <span className="explorer-setup-percent">{percent}%</span>
      </div>
      <div
        className="explorer-setup-track"
        role="progressbar"
        aria-label={fill(SETUP.progress, { name })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%, ${says}`}
      >
        <div className="explorer-setup-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
