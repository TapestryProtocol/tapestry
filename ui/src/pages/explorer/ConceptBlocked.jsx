import { Link } from 'react-router-dom';
import { conceptBlockedRows } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import { TechnicalDetails } from './ChangeFailure';
import { useTrailLinks } from './useTrail';

/**
 * The rows of a concept's blocked panel (tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 9;
 * design guide, "Blocked"), drawn inside ConfirmDelete's failure panel in place of CH137's row. One row a reason, in the
 * dry run's order (explorerChange.conceptBlockedRows): its sentence, bold between "**", with {first} holding the first
 * one or two nodes it names, each a link to its page and joined by "and"; then, for elements and sets, the control that
 * opens the concept's Elements or Sets tab (CH294). A reason the Explorer has no words for reads CH54 with "Show the
 * technical details" and its code. ul.explorer-blocked-reasons is the drawing's .rdc-reasons.
 */

const TABS = { elements: 0, sets: 1 };

export default function ConceptBlocked({ reasons, concept, conceptKey }) {
  const { link } = useTrailLinks();
  const rows = conceptBlockedRows(reasons, concept, WORDS);
  const firstOf = (row, at) => row.first.map((n, i) => (
    <span key={`${at}-${i}`}>
      {i ? ' and ' : null}
      {n.tapestryKey ? <Link {...link({ node: n.tapestryKey }, { name: n.name })}>{n.name}</Link> : n.name}
    </span>
  ));
  const sentence = (row) => String(row.template).split('**').map((seg, b) => {
    const pieces = seg.split(/(\{\w+\})/).filter((p) => p !== '').map((p, j) => {
      const slot = /^\{(\w+)\}$/.exec(p);
      if (!slot) return p;
      if (slot[1] === 'first') return firstOf(row, `${b}-${j}`);
      return slot[1] in row.values ? String(row.values[slot[1]]) : p;
    });
    return b % 2 === 1 ? <strong key={b}>{pieces}</strong> : <span key={b}>{pieces}</span>;
  });
  return (
    <ul className="explorer-blocked-reasons">
      {rows.map((row, i) => (
        <li key={i} className="body-small">
          <span>{sentence(row)}{row.code ? <> <TechnicalDetails detail={row.code} /></> : null}</span>
          {row.control ? (
            <Link {...link({ concept: conceptKey, tab: row.control }, { name: concept })} className="explorer-text-control body-small">
              {fill(WORDS.CH294[TABS[row.control]], { concept })}
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
