import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { legendLines } from '@tapestry/explorerPicture';
import { ThreadSample } from './PictureThread';
import PictureZoom from './PictureZoom';
import TypeName from './TypeName';

/**
 * Reusable foot of a picture card (story tapestry-explorer-search-tapestries/3; ADR
 * tapestry-explorer-search-tapestries/0001 Decision 4; design guide Picture card).
 *
 * Order (ADR tapestry-explorer-finish/0017 Decision 2): two-line X182 legend, X180 zoom and view controls, optional L9 +
 * X186 relationship-type choice buttons, `children`, which are the trust controls of a graph's picture, the X181
 * instruction sentence, and X188 with the "Open {table}" link. `outlined` is the Picture tab: the zoom's look there,
 * and the legend's line for the thread, which only those pictures have (ADR 0018).
 *
 * The picture "Concept headers only" (ADR tapestry-explorer-concept-headers-only/0001 Decision 5) passes `legend`, the
 * items of X250 each with the dash of its sample line or none, `types`, X251, and `tableWords`, X263, in place of X182,
 * X186 and X188.
 */
const DASH = { SUBSUMES: null, HAS_INSTANCE: '2 4', PROVIDES_VALUES_FOR: '6 6' };

function KindSample({ type }) {
  return (
    <svg aria-hidden="true" className="explorer-picture-legend-sample explorer-headers-legend-sample" width="40" height="8" viewBox="0 0 40 8">
      <path d="M 1 4 L 30 4" strokeDasharray={DASH[type] || undefined} />
      <path className="explorer-picture-arrow" d="M 30 0 L 39 4 L 30 8 Z" />
    </svg>
  );
}

function ThreadLine() {
  return <li className="explorer-picture-legend-item body-small"><ThreadSample /><span>{WORDS.X305}</span></li>;
}

export default function PictureFoot({
  mode = 'reading',
  canZoomIn = true,
  canZoomOut = true,
  onZoomIn,
  onZoomOut,
  onModeChange = null,
  showTypes = true,
  pressedTypes = [],
  onToggleType = null,
  tableName,
  tablePath,
  legend = null,
  types = WORDS.X186,
  tableWords = WORDS.X188,
  outlined = false,
  children = null,
}) {
  const [solidLegend, dashedLegend] = legendLines(WORDS.X182);

  return (
    <div className="explorer-picture-foot">
      {legend ? (
        <ul className="explorer-picture-legend">
          {legend.map((item) => (
            <li key={item.text} className="explorer-picture-legend-item body-small">
              {item.type && <KindSample type={item.type} />}
              <span>{item.text}</span>
            </li>
          ))}
          {outlined && <ThreadLine />}
        </ul>
      ) : (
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
        {outlined && <ThreadLine />}
      </ul>
      )}

      <PictureZoom
        outlined={outlined}
        items={[
          { label: WORDS.X180[0], onPress: onZoomIn, disabled: !canZoomIn },
          { label: WORDS.X180[1], onPress: onZoomOut, disabled: !canZoomOut },
          ...(onModeChange ? [
            { label: WORDS.X180[2], onPress: () => onModeChange('fit'), current: mode === 'fit' },
            { label: WORDS.X180[3], onPress: () => onModeChange('reading'), current: mode === 'reading' },
          ] : []),
        ]}
      />

      {showTypes && onToggleType && (
        <div className="explorer-picture-types">
          <h3 className="explorer-picture-types-head body-small">{WORDS.L9}</h3>
          <span className="explorer-choices explorer-several">
            {types.map((type) => (
              <button
                key={type}
                type="button"
                className="explorer-choice mono"
                aria-pressed={pressedTypes.includes(type)}
                onClick={() => onToggleType(type)}
              >
                <span><TypeName type={type} /></span>
              </button>
            ))}
          </span>
        </div>
      )}

      {children}

      <p className="body-small">{WORDS.X181}</p>

      {tableName && tablePath && (
        <p className="body-small">
          {fill(tableWords, { table: tableName })}
          {' '}
          <Link to={tablePath} className="explorer-picture-table-link">
            {fill(WORDS.X45[1], { table: tableName })}
          </Link>
        </p>
      )}
    </div>
  );
}
