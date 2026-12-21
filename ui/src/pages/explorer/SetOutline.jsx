import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { alsoInsideLine, countHint, outlineRows } from '@tapestry/explorerSetsWorkspace';
import FailurePanel from './FailurePanel';
import Parts from './Parts';

/**
 * The tree card's outline (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decisions 5, 6, 7 and 8;
 * design guide, "A concept's sets workspace (A12.16)"). The superset's row, the no-set row, then the sets as the graph
 * nests them, from explorerSetsWorkspace.outlineRows. Each row: its disclosure triangle (CH408) on a set with sets
 * inside (the superset's own sets always show), its set button (pressed while selected; its accessible name ends with its count's sentence, CH405), "Open
 * {other}" under another concept's superset (CH406), its count, and "∩" (CH407) on a set's row. A set under several
 * holders shows CH403; a loop row CH404, its sentence through aria-describedby. Counts wait for every element: a still
 * bar until then, X40 when the elements could not all be read. No row is a tab stop of its own.
 *
 * The caller holds what is open, the filter text and the selection: `open` (a Set of places), `onToggleOpen(place)`,
 * `filter`, `onFilter(text)`, `showFilter`, `selection`, `onPress(row, event)`, `onToggleSet(key)`, `tally` (null until
 * the counts are in), `countState` (reading, in or failed), `conceptName`, `link` (the trail's), and `linksFailed` with
 * `onLinksRetry` for CH410.
 */

const plain = (text) => String(text).replace(/\*\*/g, '');

export default function SetOutline({
  index, open, onToggleOpen, filter, onFilter, showFilter, selection, onPress, onToggleSet, tally, countState,
  conceptName, link, linksFailed, onLinksRetry,
}) {
  const id = useId();
  const [hint, setHint] = useState(null);
  const rows = outlineRows(index, open, filter);
  const counted = countState === 'in' && tally;
  const nameOf = (r) => (r.kind === 'none' ? WORDS.CH402 : r.name || WORDS.X84);
  const isSelected = (r) => (r.kind === 'superset' ? selection.kind === 'superset'
    : r.kind === 'none' ? selection.kind === 'none'
      : selection.kind === 'sets' && selection.keys.includes(r.key));
  const countOf = (r) => (r.kind === 'superset' ? tally.all : r.kind === 'none' ? tally.none : tally.total(r.key));
  const noSets = !(index.kids.get(index.superset.tapestryKey) || []).length;

  return (
    <>
      {linksFailed ? <FailurePanel strip title={WORDS.CH410} onTryAgain={onLinksRetry} /> : null}
      {showFilter ? (
        <span className="explorer-filter explorer-set-outline-filter">
          <label htmlFor={`${id}-filter`} className="body-small">{WORDS.X79[3]}</label>
          <input id={`${id}-filter`} className="explorer-input body-small" value={filter} onChange={(e) => onFilter(e.target.value)} />
        </span>
      ) : null}
      <ul className="explorer-set-outline">
        {rows.map((r, i) => {
          const name = nameOf(r);
          const sentence = counted ? plain(countHint({ ...r, name }, tally, conceptName)) : null;
          const loopId = r.loop ? `${id}-loop-${i}` : undefined;
          const selected = isSelected(r);
          let caption = null;
          if (r.kind === 'superset') caption = WORDS.X183[1];
          else if (r.loop) caption = WORDS.CH404[0];
          else if (r.other) caption = <Parts of={parts(WORDS.CH406[0], { other: r.other.name || WORDS.X84 })} />;
          else if (r.alsoInside.length) caption = alsoInsideLine(r.alsoInside.map((n) => n || WORDS.X84));
          return (
            <li
              key={r.place}
              className={selected ? 'explorer-set-row explorer-set-row-selected' : 'explorer-set-row'}
              style={{ '--set-level': r.level }}
            >
              {r.kind === 'set' && r.hasKids ? (
                <button
                  type="button"
                  className="explorer-triangle explorer-set-triangle"
                  aria-expanded={r.isOpen}
                  aria-label={fill(r.isOpen ? WORDS.CH408[1] : WORDS.CH408[0], { set: name })}
                  onClick={() => onToggleOpen(r.place)}
                >
                  <span className={r.isOpen ? 'explorer-triangle-shape explorer-triangle-open' : 'explorer-triangle-shape'} aria-hidden="true" />
                </button>
              ) : <span className="explorer-triangle-space" aria-hidden="true" />}
              <button
                type="button"
                className="explorer-set-button"
                aria-pressed={selected}
                aria-label={sentence ? `${name}, ${sentence}` : name}
                aria-describedby={loopId}
                onClick={(e) => onPress(r, e)}
                onFocus={() => setHint(r.place)}
                onBlur={() => setHint(null)}
                onMouseEnter={() => setHint(r.place)}
                onMouseLeave={() => setHint(null)}
              >
                <span className="explorer-set-name body-small">{name}</span>
                {caption ? <span className="explorer-set-caption caption">{caption}</span> : null}
              </button>
              {r.other ? (
                <Link className="explorer-set-open body-small" {...link({ concept: r.other.tapestryKey, tab: 'sets' }, { table: 'sets', name: r.other.name || WORDS.X84 })}>
                  {fill(WORDS.CH406[1], { other: r.other.name || WORDS.X84 })}
                </Link>
              ) : null}
              <span className="explorer-set-count body-small">
                {counted ? countOf(r).toLocaleString('en-US') : countState === 'failed' ? WORDS.X40[0] : <span className="explorer-bar explorer-set-count-bar" aria-hidden="true" />}
              </span>
              {r.kind === 'set' ? (
                <button
                  type="button"
                  className="explorer-set-also"
                  aria-pressed={selected}
                  aria-label={fill(WORDS.CH407[1], { set: name })}
                  onClick={() => onToggleSet(r.key)}
                >
                  {WORDS.CH407[0]}
                </button>
              ) : null}
              {hint === r.place && sentence ? <span role="tooltip" className="explorer-set-hint caption">{sentence}</span> : null}
              {loopId ? <span id={loopId} hidden>{fill(WORDS.CH404[1], { set: name })}</span> : null}
            </li>
          );
        })}
      </ul>
      {noSets && !filter ? <p className="body-small explorer-set-outline-note"><Parts of={parts(WORDS.CH409, { concept: conceptName })} /></p> : null}
      {filter && rows.length <= 2 ? <p className="body-small explorer-set-outline-note">{fill(WORDS.X80, { thing: FILLS.setThing, text: filter })}</p> : null}
    </>
  );
}
