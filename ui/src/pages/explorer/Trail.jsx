import { useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';

/**
 * The trail "Where you are" (tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decision 5): a nav
 * named X12 around an ordered list of useTrail's items. Each step but the last is a router link; a cut one carries its
 * whole name as its accessible name. The last is plain text with aria-current="page", in its cut form. The separators
 * are "›" hidden from screen readers. "… {n} more" (X17) is a text button that shows every step; X18 is plain text.
 *
 * Each step's name stands 44 px high (explorer-trail-name), as each step of R3-WordNoRoute does; a key whose name has
 * not arrived is set in mono (B1). The press of "… {n} more" moves focus to the first step it shows, once: the press
 * notes that step's place, and the callback ref of the element at that place in the next commit focuses it and clears
 * the note. A plain step takes tabIndex -1, so it can take that focus (Amendment 2, items 1, 3 and 5).
 */
export default function Trail({ items, onMore }) {
  const pending = useRef(null);
  const more = useCallback((i) => { pending.current = i; onMore(); }, [onMore]);
  const grab = (i) => (el) => {
    if (el && pending.current === i) {
      pending.current = null;
      el.focus();
    }
  };
  return (
    <nav className="explorer-trail" aria-label={WORDS.X12}>
      <ol className="explorer-trail-list">
        {items.map((item, i) => (
          <li key={i} className="explorer-trail-step body-small">
            {i > 0 && <span className="explorer-trail-separator" aria-hidden="true">›</span>}
            <Step item={item} onMore={() => more(i)} grab={grab(i)} />
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Step({ item, onMore, grab }) {
  if (item.more !== undefined) {
    return <button type="button" className="explorer-text-control body-small" onClick={onMore}>{fill(WORDS.X17, { n: item.more })}</button>;
  }
  const name = item.key || item.mono ? 'explorer-trail-name mono' : 'explorer-trail-name';
  if (item.current) return <span className={`${name} explorer-trail-current`} aria-current="page">{item.label}</span>;
  if (item.href) return <Link ref={grab} to={item.href} className={`${name} explorer-link`} aria-label={item.whole || undefined}>{item.label}</Link>;
  return <span ref={grab} tabIndex={-1} className={name}>{item.label}</span>;
}
