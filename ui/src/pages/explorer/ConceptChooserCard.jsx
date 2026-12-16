import { useId, useMemo, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { sourceChoices } from '@tapestry/explorerChange';
import { ChooserShell } from './Chooser';
import { boldWords } from './ChangeFailure';
import { useReadAll, IN, FAILED } from './readAll';
import Skeleton from './Skeleton';

/**
 * Where a property's values come from: the card "Choose a concept" (CH200) opens under its row (story
 * tapestry-explorer-change #16, AC2; ADR tapestry-explorer-change/0016 Decision 7; Properties.dc.html state 15, lines
 * 329 to 349). A section in the look of a row's card, titled CH202 in an h4, holding the chooser as the card's content
 * (ChooserShell inline): the filter box (CH30), focused as the card opens; one row for each concept graph enumerate
 * takes as a source (list-concepts' asSource null, explorerChange.sourceChoices), its name then its tapestryKey cut to 8
 * in mono; and the caption CH203. list-concepts is read when the card opens, never before. Esc closes the card
 * (onClose, focus back on the control); a choice calls onChoose with the row, and the table closes the card and sends.
 */

const LIST = '/api/tapestry/graph/list-concepts';
const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : WORDS.X84);

export default function ConceptChooserCard({ property, onChoose, onClose, onReadStatus }) {
  const titleId = useId();
  const read = useReadAll(LIST, { pov: 'everyone', limit: '200' }, 'concepts', onReadStatus);
  const [filter, setFilter] = useState('');
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return sourceChoices(read.rows).filter((r) => !q || nameOf(r).toLowerCase().includes(q));
  }, [read.rows, filter]);
  return (
    <section className="explorer-change-form explorer-row-card-box explorer-row-chooser" aria-labelledby={titleId}>
      <h4 id={titleId} className="body explorer-change-title">{fill(WORDS.CH202, { property })}</h4>
      <ChooserShell inline filter={filter} onFilter={setFilter} onClose={onClose} caption={boldWords(fill(WORDS.CH203, { property }))}>
        {read.state === IN ? (
          <ul className="explorer-chooser-rows">
            {rows.map((r) => (
              <li key={r.tapestryKey}>
                <button type="button" className="explorer-chooser-row body-small" onClick={() => onChoose(r)}>
                  <span className="body-small">{nameOf(r)}</span>
                  <span className="mono explorer-chooser-key">{String(r.tapestryKey).slice(0, 8)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : read.state === FAILED ? (
          <p className="body-small">{fill(WORDS.X43, { name: FILLS.concepts })}</p>
        ) : <Skeleton />}
      </ChooserShell>
    </section>
  );
}
