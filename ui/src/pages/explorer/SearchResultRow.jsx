import { Link } from 'react-router-dom';
import { withGraph } from '@tapestry/explorerAddress';
import { WORDS, fill } from '@tapestry/explorerWords';
import { highlightPassage, resultHref, resultKindParts } from '@tapestry/explorerSearch';
import { useGraph } from './GraphContext';
import Parts from './Parts';

/**
 * One search result row (B15, P12): name link (44 px high, no route), kind line (K3-K6),
 * "Found in: {places}" (X54), and passage with word-start matches in semibold + underline.
 * Carries no "Preview" control.
 */
export default function SearchResultRow({ item, terms, marked = false, onNavigate }) {
  const { graphKey } = useGraph();
  const href = withGraph(resultHref(item), graphKey);
  const kindParts = resultKindParts(item, WORDS);
  const placesText = Array.isArray(item.places) && item.places.length
    ? fill(WORDS.X54, { places: item.places.join(', ') })
    : '';
  const runs = highlightPassage(item.passage || '', terms);
  const cls = marked ? 'explorer-search-row explorer-search-row-marked' : 'explorer-search-row';

  return (
    <li className={cls} aria-selected={marked ? 'true' : undefined}>
      <Link to={href} className="body explorer-search-row-name" onClick={onNavigate}>
        {item.name || WORDS.X84}
      </Link>
      <div className="caption explorer-search-row-meta">
        <Parts of={kindParts} />
      </div>
      {placesText && <div className="caption explorer-search-row-meta">{placesText}</div>}
      {runs.length > 0 && (
        <p className="body-small explorer-search-row-passage">
          {runs.map((r, i) => (r.hit
            ? <mark key={i} className="explorer-search-hit">{r.text}</mark>
            : <span key={i}>{r.text}</span>))}
        </p>
      )}
    </li>
  );
}
