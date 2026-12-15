import { blockedFills, deleteRows } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import ChangeFailure from './ChangeFailure';
import { Bars } from './Reading';
import SquareTag from './SquareTag';
import { Button } from './ds/Button';
import { Card } from './ds/Card';

/**
 * The confirm card before a delete, and the panel that takes its place (tapestry-explorer-change #7; ADR
 * tapestry-explorer-change/0007 Decisions 2 to 5; design guide, "Confirm before a destructive change"). It knows a
 * node by its name and delete-node's answer alone, so deleting a set (A12.11) and a concept (A12.13) can use it too.
 *
 *   DeleteControl   "Delete {name}…" (CH14), a text control that reads as open while its card is
 *   ConfirmDelete   the card: CH55 over still bars while the dry run reads; then CH56, the list (deleteRows), CH58,
 *                   the filled "Delete {name}" (CH59) and "Keep {name}" (CH60); the tags row is CH142. Blocked: a
 *                   failure panel, CH50 with one CH137 row in its form for one node or for more, and no delete
 *                   button. Refused: ChangeFailure under CH50's title. Esc keeps the node.
 *
 * A concept's delete (tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 8) gives DeleteControl
 * its `label` (CH13), and ConfirmDelete `rows` (conceptDeleteRows, whose node rows read CH292 "{role}: {name}"),
 * `blocked` (the rows drawn in the blocked panel in place of CH137's) and `refusedSentence` (ChangeFailure's sentence
 * for a refusal it words). A word's page gives none of them.
 */

const cut8 = (s) => `${String(s || '').slice(0, 8)}…`;

export function DeleteControl({ name, open, onPress, controlRef, label = null }) {
  return (
    <button
      ref={controlRef}
      type="button"
      className={`explorer-text-control body-small explorer-delete-control${open ? ' explorer-control-open' : ''}`}
      aria-expanded={open}
      onClick={onPress}
    >
      {label === null ? fill(WORDS.CH14, { name }) : label}
    </button>
  );
}

/** One end of a row: the node itself, another node by name (or its key cut to 8, in mono), or a tag by its type. */
function End({ end, name }) {
  if (end.self) return <span>{name}</span>;
  if (end.tag !== undefined) return <SquareTag>{end.tag}</SquareTag>;
  if (end.name !== null) return <span>{end.name}</span>;
  return <span className="mono">{cut8(end.key)}</span>;
}

/** CH292's role words, by the dry run's role. */
const ROLE_WORDS = { superset: 1, jsonSchema: 2, primaryProperty: 3, properties: 4, propertyTreeGraph: 5, conceptGraph: 6, coreNodesGraph: 7, property: 8 };

function Row({ row, name }) {
  if (row.kind === 'node') {
    const role = ROLE_WORDS[row.role] ? WORDS.CH292[ROLE_WORDS[row.role]] : row.role;
    const [before, after] = WORDS.CH292[0].split('{name}');
    return <li className="body-small">{fill(before, { role })}{row.name !== null ? row.name : <span className="mono">{cut8(row.key)}</span>}{after}</li>;
  }
  if (row.kind === 'tags') return <li className="body-small">{row.n === 1 ? WORDS.CH142[0] : fill(WORDS.CH142[1], { n: row.n.toLocaleString('en-US') })}</li>;
  return (
    <li className="body-small">
      <End end={row.from} name={name} />
      {' '}
      <span className="mono">{row.type}</span>
      {' '}
      <End end={row.to} name={name} />
    </li>
  );
}

export default function ConfirmDelete({ name, phase, outcome, heldConcept, titleRef, placeRef, onDelete, onKeep, onTryAgain, rows: rowsOf = deleteRows, blocked = null, refusedSentence = null }) {
  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onKeep();
  };
  if (phase === 'failed' && outcome && outcome.kind === 'blocked' && blocked) {
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <div role="alert" className="explorer-failure explorer-change-failure explorer-blocked-panel">
          <p className="explorer-failure-title body">{fill(WORDS.CH50[0], { name })}</p>
          <p className="body-small">{fill(WORDS.CH50[1], { name })}</p>
          {blocked}
        </div>
      </div>
    );
  }
  if (phase === 'failed' && outcome && outcome.kind === 'blocked') {
    const fills = blockedFills(outcome.reason);
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <div role="alert" className="explorer-failure explorer-change-failure">
          <p className="explorer-failure-title body">{fill(WORDS.CH50[0], { name })}</p>
          <p className="body-small">{fill(WORDS.CH50[1], { name })}</p>
          <ul className="explorer-confirm-list">
            <li className="body-small">{fills.one ? fill(WORDS.CH137[0], { first: fills.first, name }) : fill(WORDS.CH137[1], { count: fills.count, name, first: fills.first })}</li>
          </ul>
        </div>
      </div>
    );
  }
  if (phase === 'failed' && outcome) {
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <ChangeFailure answer={outcome} concept={heldConcept} name={name} onTryAgain={onTryAgain} title={fill(WORDS.CH50[0], { name })} sentence={refusedSentence} />
      </div>
    );
  }
  const sending = phase === 'sending';
  const listed = (phase === 'confirm' || sending) && outcome && outcome.kind === 'confirm';
  const { rows, more } = listed ? rowsOf(outcome.data) : { rows: [], more: 0 };
  return (
    <Card className="explorer-confirm-card" onKeyDown={sending ? undefined : onKeyDown}>
      <h2 ref={titleRef} tabIndex={-1} className="h4">{fill(WORDS.CH55, { name })}</h2>
      {listed ? (
        <>
          <p className="body-small">{fill(WORDS.CH56, { name })}</p>
          <ul className="explorer-confirm-list">
            {rows.map((row, i) => <Row key={i} row={row} name={name} />)}
            {more ? <li className="body-small">{fill(WORDS.CH57, { n: more.toLocaleString('en-US') })}</li> : null}
          </ul>
          <p className="body-small">{WORDS.CH58}</p>
          <div className="explorer-confirm-actions">
            <Button type="button" disabled={sending} onClick={() => { onDelete(); }}>{fill(WORDS.CH59, { name })}</Button>
            <button type="button" className="explorer-text-control body-small" disabled={sending} onClick={onKeep}>{fill(WORDS.CH60, { name })}</button>
          </div>
        </>
      ) : <Bars />}
    </Card>
  );
}
