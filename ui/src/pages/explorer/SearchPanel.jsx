import { Link } from 'react-router-dom';
import { nodePath, searchPath, withGraph } from '@tapestry/explorerAddress';
import { MIN_CHARS, PANEL_LIMIT } from '@tapestry/explorerSearch';
import { graphPhrase } from '@tapestry/explorerTapestry';
import { WORDS, fill } from '@tapestry/explorerWords';
import FailurePanel from './FailurePanel';
import { useGraph } from './GraphContext';
import SearchResultRow from './SearchResultRow';

/**
 * Floating search panel below the context-row search box (B15, B34; 560 px wide, z-index 30).
 */
export default function SearchPanel({
  trimmed,
  keyMatch,
  results,
  terms,
  loading,
  error,
  marked,
  onTryAgain,
  onNavigate,
}) {
  const { graphKey, tapestryName } = useGraph();
  const activeGraph = graphPhrase(graphKey ? (tapestryName || graphKey.slice(0, 8)) : null, WORDS);
  const label = fill(WORDS.L6, { words: trimmed });
  const visible = results.slice(0, PANEL_LIMIT);
  const offset = keyMatch ? 1 : 0;

  return (
    <div role="region" aria-label={label} className="explorer-search-panel">
      {!keyMatch && trimmed.length < MIN_CHARS && (
        <p className="body-small explorer-search-msg">{WORDS.X56}</p>
      )}

      {(keyMatch || trimmed.length >= MIN_CHARS) && (
        <>
          {(keyMatch || visible.length > 0) && (
            <ul className="explorer-search-rows">
              {keyMatch && (
                <li
                  className={marked === 0 ? 'explorer-search-row explorer-search-row-key explorer-search-row-marked' : 'explorer-search-row explorer-search-row-key'}
                  aria-selected={marked === 0 ? 'true' : undefined}
                >
                  <Link
                    to={withGraph(nodePath(keyMatch), graphKey)}
                    className="body explorer-search-row-name"
                    onClick={onNavigate}
                  >
                    {WORDS.X55}
                  </Link>
                  <span className="mono explorer-search-row-keytext">{keyMatch}</span>
                </li>
              )}
              {visible.map((item, i) => (
                <SearchResultRow
                  key={item.tapestryKey}
                  item={item}
                  terms={terms}
                  marked={marked === i + offset}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          )}

          {loading && !keyMatch && (
            <div className="explorer-search-loading">
              <div role="status" className="caption explorer-search-loading-caption">
                {fill(WORDS.X57, { graph: activeGraph })}
              </div>
              <div className="explorer-search-skeletons" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="explorer-search-skeleton-row">
                    <span className="explorer-bar explorer-search-bar-title" />
                    <span className="explorer-bar explorer-search-bar-sub" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && !loading && !keyMatch && (
            <FailurePanel strip title={WORDS.X42} onTryAgain={onTryAgain} />
          )}

          {!loading && !error && !keyMatch && visible.length === 0 && (
            <div className="explorer-search-empty">
              <p className="body-small explorer-search-msg">
                {fill(WORDS.X58, { graph: activeGraph, term: trimmed })}
              </p>
              {graphKey && (
                <p className="explorer-search-whole">
                  <Link to={searchPath(trimmed, 1)} className="body-small explorer-search-more" onClick={onNavigate}>
                    {WORDS.X59}
                  </Link>
                </p>
              )}
            </div>
          )}

          {trimmed.length >= MIN_CHARS && !keyMatch && (
            <div className="explorer-search-foot">
              <Link to={searchPath(trimmed, 1, graphKey)} className="body-small explorer-search-more" onClick={onNavigate}>
                {WORDS.X213}
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
