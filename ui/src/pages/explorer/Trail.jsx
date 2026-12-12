import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';

/**
 * The trail "Where you are" (tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decision 5): a nav
 * named X12 around an ordered list of useTrail's items. Each step but the last is a router link; a cut one carries its
 * whole name as its accessible name. The last is plain text with aria-current="page", in its cut form. The separators
 * are "›" hidden from screen readers. "… {n} more" (X17) is a text button that shows every step; X18 is plain text.
 */
export default function Trail({ items, onMore }) {
  return (
    <nav className="explorer-trail" aria-label={WORDS.X12}>
      <ol className="explorer-trail-list">
        {items.map((item, i) => (
          <li key={i} className="explorer-trail-step body-small">
            {i > 0 && <span className="explorer-trail-separator" aria-hidden="true">›</span>}
            <Step item={item} onMore={onMore} />
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Step({ item, onMore }) {
  if (item.more !== undefined) {
    return <button type="button" className="explorer-text-control body-small" onClick={onMore}>{fill(WORDS.X17, { n: item.more })}</button>;
  }
  if (item.current) return <span className="explorer-trail-current" aria-current="page">{item.label}</span>;
  if (item.href) return <Link to={item.href} className="explorer-link" aria-label={item.whole || undefined}>{item.label}</Link>;
  return <span>{item.label}</span>;
}
