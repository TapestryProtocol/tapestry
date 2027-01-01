import { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { searchPath } from '@tapestry/explorerAddress';
import { MIN_CHARS, PAGE_SIZE, searchUrl } from '@tapestry/explorerSearch';
import { graphPhrase } from '@tapestry/explorerTapestry';
import { WORDS, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import { useGraph } from './GraphContext';
import PageColumns from './PageColumns';
import SearchResultRow from './SearchResultRow';

/**
 * The search results page P12 (/explorer/search?q=...&page=...):
 * kind line K25, h1 X52 and total X53 in the left column, mounted Card with 25 rows/page and Previous/Next (X71),
 * plus B34 reading/error/empty states. Carries no tabs, no list toggle, and no Preview control.
 */
export default function SearchResultsPage() {
  const outlet = useOutletContext() || {};
  const onReadStatus = outlet.onReadStatus;
  const { graphKey, tapestryName } = useGraph();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeGraph = graphPhrase(graphKey ? (tapestryName || graphKey.slice(0, 8)) : null, WORDS);

  const q = (searchParams.get('q') || '').trim();
  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const [results, setResults] = useState([]);
  const [terms, setTerms] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(q.length >= MIN_CHARS);
  const [error, setError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (q.length < MIN_CHARS) {
      setResults([]);
      setTerms([]);
      setTotal(0);
      setLoading(false);
      setError(false);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setError(false);
    (async () => {
      try {
        const res = await fetch(searchUrl(q, { limit: PAGE_SIZE, offset, tapestry: graphKey || undefined }));
        if (!alive) return;
        if (res.status === 401 || res.status === 403) {
          if (onReadStatus) onReadStatus(res.status);
          return;
        }
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok || !body || body.success !== true || !body.data) {
          setError(true);
          setLoading(false);
          return;
        }
        setResults(Array.isArray(body.data.results) ? body.data.results : []);
        setTerms(Array.isArray(body.data.words) ? body.data.words : []);
        setTotal(typeof body.data.total === 'number' ? body.data.total : 0);
        setLoading(false);
      } catch {
        if (!alive) return;
        setError(true);
        setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [q, offset, graphKey, retryTick, onReadStatus]);

  const pageCount = total && total > 0 ? Math.ceil(total / PAGE_SIZE) : 1;
  const start = results.length ? offset + 1 : 0;
  const end = offset + results.length;

  const goPage = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete('page');
    else next.set('page', String(nextPage));
    setSearchParams(next);
  };

  return (
    <div className="explorer-phone-page explorer-search-page" data-explorer-phone="">
      <PageColumns
        head={(
          <div className="explorer-title-block">
            <div className="caption explorer-kind">{fill(WORDS.K25, { graph: activeGraph })}</div>
            <h1 className="h1 explorer-title">{fill(WORDS.X52, { words: q })}</h1>
            {total !== null && !error && (
              <p className="body-small explorer-search-total">
                {fill(WORDS.X53, { n: total, graph: activeGraph })}
              </p>
            )}
          </div>
        )}
      >
        <Card className="explorer-mounted-card explorer-search-card">
          {q.length < MIN_CHARS && (
            <p className="body-small explorer-search-msg">{WORDS.X56}</p>
          )}

          {q.length >= MIN_CHARS && (
            <>
              {results.length > 0 && (
                <ul className="explorer-search-rows">
                  {results.map((item) => (
                    <SearchResultRow key={item.tapestryKey} item={item} terms={terms} />
                  ))}
                </ul>
              )}

              {loading && (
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

              {error && !loading && (
                <FailurePanel title={WORDS.X42} onTryAgain={() => setRetryTick((n) => n + 1)} />
              )}

              {!loading && !error && results.length === 0 && (
                <div className="explorer-search-empty">
                  <p className="body-small explorer-search-msg">
                    {fill(WORDS.X58, { graph: activeGraph, term: q })}
                  </p>
                  {graphKey && (
                    <p className="explorer-search-whole">
                      <Link to={searchPath(q, 1)} className="body-small explorer-search-more">
                        {WORDS.X59}
                      </Link>
                    </p>
                  )}
                </div>
              )}

              {!error && total > PAGE_SIZE && (
                <div className="explorer-card-foot explorer-search-pager">
                  <span className="body-small explorer-pager-range">
                    {fill(WORDS.X72, { a: start, b: end, n: total })}
                  </span>
                  <div className="explorer-pager-buttons">
                    <Button variant="secondary" disabled={page <= 1} onClick={() => goPage(page - 1)}>
                      {WORDS.X71[0]}
                    </Button>
                    <Button variant="secondary" disabled={page >= pageCount} onClick={() => goPage(page + 1)}>
                      {WORDS.X71[1]}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </PageColumns>
    </div>
  );
}
