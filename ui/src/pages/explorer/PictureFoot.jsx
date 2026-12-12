import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { legendLines } from '@tapestry/explorerPicture';

/**
 * Reusable foot of a picture card (story tapestry-explorer-search-tapestries/3; ADR
 * tapestry-explorer-search-tapestries/0001 Decision 4; design guide Picture card).
 *
 * Order: two-line X182 legend, X181 instruction sentence, X180 zoom and view controls, optional L9 + X186
 * relationship-type choice buttons, and X188 with the "Open {table}" link.
 */
export default function PictureFoot({
  mode = 'reading',
  canZoomIn = true,
  canZoomOut = true,
  onZoomIn,
  onZoomOut,
  onModeChange = null,
  showModeControls = true,
  showTypes = true,
  pressedTypes = [],
  onToggleType = null,
  tableName,
  tablePath,
}) {
  const [solidLegend, dashedLegend] = legendLines(WORDS.X182);

  return (
    <div className="explorer-picture-foot">
      <ul className="explorer-picture-legend">
        <li className="explorer-picture-legend-item body-small">
          <svg
            aria-hidden="true"
            className="explorer-picture-legend-sample"
            width="40"
            height="8"
            viewBox="0 0 40 8"
          >
            <path d="M 1 4 L 34 4" />
            <path className="explorer-picture-arrow" d="M 34 0 L 40 4 L 34 8 Z" />
          </svg>
          <span>{solidLegend}</span>
        </li>
        {dashedLegend && (
          <li className="explorer-picture-legend-item body-small">
            <svg
              aria-hidden="true"
              className="explorer-picture-legend-sample explorer-picture-line-dashed"
              width="40"
              height="8"
              viewBox="0 0 40 8"
            >
              <path d="M 1 4 L 39 4" />
            </svg>
            <span>{dashedLegend}</span>
          </li>
        )}
      </ul>

      <p className="body-small">{WORDS.X181}</p>

      <div className="explorer-picture-controls">
        <button
          type="button"
          className="explorer-text-control body-small"
          disabled={!canZoomIn}
          onClick={onZoomIn}
        >
          {WORDS.X180[0]}
        </button>
        <button
          type="button"
          className="explorer-text-control body-small"
          disabled={!canZoomOut}
          onClick={onZoomOut}
        >
          {WORDS.X180[1]}
        </button>
        {showModeControls && onModeChange && (
          mode === 'reading' ? (
            <>
              <button
                type="button"
                className="explorer-text-control body-small"
                onClick={() => onModeChange('fit')}
              >
                {WORDS.X180[2]}
              </button>
              <span className="explorer-picture-mode-current body-small" aria-current="true">
                {WORDS.X180[3]}
              </span>
            </>
          ) : (
            <>
              <span className="explorer-picture-mode-current body-small" aria-current="true">
                {WORDS.X180[2]}
              </span>
              <button
                type="button"
                className="explorer-text-control body-small"
                onClick={() => onModeChange('reading')}
              >
                {WORDS.X180[3]}
              </button>
            </>
          )
        )}
      </div>

      {showTypes && onToggleType && (
        <div className="explorer-picture-types">
          <h3 className="explorer-picture-types-head body-small">{WORDS.L9}</h3>
          {WORDS.X186.map((type) => (
            <button
              key={type}
              type="button"
              className="explorer-choice mono"
              aria-pressed={pressedTypes.includes(type)}
              onClick={() => onToggleType(type)}
            >
              {type}
            </button>
          ))}
        </div>
      )}

      {tableName && tablePath && (
        <p className="body-small">
          {fill(WORDS.X188, { table: tableName })}
          {' '}
          <Link to={tablePath} className="explorer-picture-table-link">
            {fill(WORDS.X45[1], { table: tableName })}
          </Link>
        </p>
      )}
    </div>
  );
}
