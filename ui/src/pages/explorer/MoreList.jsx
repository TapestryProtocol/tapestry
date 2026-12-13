import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { moreWords } from '@tapestry/explorerConcept';

/**
 * A list of names (or linked items `{ name, linkProps }`) in a table cell (ADR tapestry-explorer-read/0003
 * Decision 8; ADR tapestry-explorer-connections/0007 Decision 3).
 */
function RenderItems({ items }) {
  return items.map((item, i) => {
    const label = moreWords([item.name], WORDS);
    return (
      <span key={i}>
        {i > 0 ? ', ' : null}
        {item.linkProps ? <Link {...item.linkProps} className="explorer-link">{label}</Link> : label}
      </span>
    );
  });
}

export default function MoreList({ names, items }) {
  const [open, setOpen] = useState(false);
  if (Array.isArray(items)) {
    const rest = items.length - 2;
    if (rest <= 0) return <span><RenderItems items={items} /></span>;
    return (
      <span className="explorer-more">
        <span className="explorer-more-names"><RenderItems items={open ? items : items.slice(0, 2)} /></span>
        {' '}
        <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? WORDS.X70[1] : fill(WORDS.X82, { n: rest.toLocaleString('en-US') })}
        </button>
      </span>
    );
  }
  const list = names || [];
  const rest = list.length - 2;
  if (rest <= 0) return <span>{moreWords(list, WORDS)}</span>;
  return (
    <span className="explorer-more">
      <span className="explorer-more-names">{open ? list.map((name) => moreWords([name], WORDS)).join(', ') : moreWords(list.slice(0, 2), WORDS)}</span>
      {' '}
      <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? WORDS.X70[1] : fill(WORDS.X82, { n: rest.toLocaleString('en-US') })}
      </button>
    </span>
  );
}
