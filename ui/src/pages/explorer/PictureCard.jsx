import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import NothingToShow from './NothingToShow';
import { Status } from './Reading';

/**
 * Reusable card shell for a picture of a graph or a concept (story tapestry-explorer-search-tapestries/3; ADR
 * tapestry-explorer-search-tapestries/0001 Decision 4; design guide Picture card and B34).
 *
 * Keeps the card head visible across reading, failed, empty, and ready states, and mounts the status live region once
 * right under the head so screen readers hear reading announcements across retries.
 *
 * A graph's picture gives no title: the page draws it, with the choice of picture and the filter (ADR
 * tapestry-explorer-finish/0017 Decision 1). `className` goes on the card.
 *
 * `titleRef` (ADR node-reduction-verdict/0004, Settled here, 3) makes the title able to take the focus from code.
 */
export default function PictureCard({
  title = null,
  className = '',
  state,
  readingCaption,
  failedText,
  openTableLabel,
  tablePath,
  onTryAgain,
  emptyTitle,
  emptyBody,
  emptyNode = null,
  children = null,
  foot = null,
  titleRef = null,
}) {
  const isReading = state === 'reading';
  const isFailed = state === 'failed';
  const isEmpty = state === 'empty';
  const isReady = state === 'ready';

  return (
    <Card className={className ? `explorer-picture-card ${className}` : 'explorer-picture-card'}>
      {title && (
        <div className="explorer-picture-head">
          <h2 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="h4">{title}</h2>
        </div>
      )}

      <div className={isReading ? 'explorer-picture-reading' : 'explorer-picture-status-holder'}>
        <Status caption={isReading ? readingCaption : null} />
        {isReading && (
          <div className="explorer-picture-skeleton" aria-hidden="true">
            <span className="explorer-bar explorer-picture-bar" />
            <span className="explorer-bar explorer-picture-bar" />
            <span className="explorer-bar explorer-picture-bar" />
          </div>
        )}
      </div>

      {isFailed && (
        <div className="explorer-picture-state">
          <div role="alert" className="explorer-failure">
            <p className="explorer-failure-title body">{failedText}</p>
            <div className="explorer-picture-failure-actions">
              {tablePath && openTableLabel && (
                <Link to={tablePath} className="explorer-picture-table-link body-small">
                  {openTableLabel}
                </Link>
              )}
              <Button variant="secondary" onClick={onTryAgain}>
                {WORDS.X33}
              </Button>
            </div>
          </div>
        </div>
      )}

      {isEmpty && (
        <div className="explorer-picture-empty">
          {emptyNode || <NothingToShow title={emptyTitle} body={emptyBody} />}
          {tablePath && openTableLabel && (
            <p className="explorer-picture-empty-link body-small">
              <Link to={tablePath} className="explorer-picture-table-link">
                {openTableLabel}
              </Link>
            </p>
          )}
        </div>
      )}

      {isReady && (
        <>
          {children}
          {foot}
        </>
      )}
    </Card>
  );
}
