import { atomsBlock, blockedFills, deleteRows, loadBearingBlock } from '@tapestry/explorerChange';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import ChangeFailure from './ChangeFailure';
import { Bars } from './Reading';
import { Runs } from './Runs';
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
 * A set's delete (tapestry-explorer-change #9; ADR tapestry-explorer-change/0009 Decision 9) passes four things, each
 * off by default: DeleteControl's `words` (CH111 in place of CH14); ConfirmDelete's `titleTag` ('h3' for a card inside
 * a table's row), `listRows` (explorerChange.setDeleteRows in place of deleteRows) and `blockedLines`, the blocked
 * panel's lines (explorerChange.setBlockedLines) in place of CH137's one.
 *
 * A concept's delete (tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 8) passes `words`
 * (CH13, filled), `listRows` (explorerChange.conceptDeleteRows, whose node rows read CH292 "{role}: {name}") and
 * `blockedLines` as one element (ConceptBlocked's list of reasons), which the blocked panel draws as it stands, no wider
 * than prose; and `refusedSentence`, ChangeFailure's sentence for a refusal the concept's delete words itself (CH300 to
 * CH302). A word's page gives none of them.
 *
 * A delete of one of firmware's own items (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 6 and
 * Amendment 1 item 2): when the dry run's data says `firmware`, the card adds CH341 after the list and before CH58.
 * `firmwareWords` is its first form, for a node or a set, by default; a concept's delete passes its second form,
 * WORDS.CH341[1], whose concept stands bold. With safety on the dry run is refused first, so CH341 shows only with
 * safety off.
 *
 * A load-bearing delete (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a): when the dry run's data
 * names `loadBearing`, the block (.explorer-load-bearing) stands under the title, before CH56: CH342, then CH343 by case
 * (explorerChange.loadBearingBlock), each a p in body-small, 12 px apart, and the filled button reads CH344 in CH59's
 * place. A concept's block names it in CH342's second form, the concept bold. No red.
 *
 * A node with Atoms (story node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decisions 5 and 9): the blocked
 * panel says so in CH369, a word's here and a set's or a concept's in `blockedLines`. Nothing takes the Atoms out yet, so
 * a panel that says it (explorerChange.atomsBlock) leaves out CH50's second string, which says each item can be cleared.
 */

const cut8 = (s) => `${String(s || '').slice(0, 8)}…`;

export function DeleteControl({ name, open, onPress, controlRef, words = WORDS.CH14 }) {
  return (
    <button
      ref={controlRef}
      type="button"
      className={`explorer-text-control body-small explorer-delete-control${open ? ' explorer-control-open' : ''}`}
      aria-expanded={open}
      onClick={onPress}
    >
      {fill(words, { name })}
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

export default function ConfirmDelete({ name, phase, outcome, heldConcept, titleRef, placeRef, onDelete, onKeep, onTryAgain, onReload = null, dryRun = false, titleTag = 'h2', listRows = deleteRows, blockedLines = null, refusedSentence = null, firmwareWords = WORDS.CH341[0] }) {
  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onKeep();
  };
  if (phase === 'failed' && outcome && outcome.kind === 'blocked' && blockedLines) {
    // A list of lines (a set's) stands as the card's list; one element (a concept's reasons) stands as it is.
    const own = !Array.isArray(blockedLines);
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <div role="alert" className={own ? 'explorer-failure explorer-change-failure explorer-blocked-panel' : 'explorer-failure explorer-change-failure'}>
          <p className="explorer-failure-title body">{fill(WORDS.CH50[0], { name })}</p>
          {atomsBlock(outcome) ? null : <p className="body-small">{fill(WORDS.CH50[1], { name })}</p>}
          {own ? blockedLines : (
            <ul className="explorer-confirm-list">
              {blockedLines.map((line, i) => <li key={i} className="body-small">{line}</li>)}
            </ul>
          )}
        </div>
      </div>
    );
  }
  if (phase === 'failed' && outcome && outcome.kind === 'blocked') {
    const fills = outcome.reason ? blockedFills(outcome.reason) : null;
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <div role="alert" className="explorer-failure explorer-change-failure">
          <p className="explorer-failure-title body">{fill(WORDS.CH50[0], { name })}</p>
          {atomsBlock(outcome) ? null : <p className="body-small">{fill(WORDS.CH50[1], { name })}</p>}
          <ul className="explorer-confirm-list">
            {outcome.atoms ? <li className="body-small">{fill(WORDS.CH369, { name })}</li> : null}
            {fills ? <li className="body-small">{fills.one ? fill(WORDS.CH137[0], { first: fills.first, name }) : fill(WORDS.CH137[1], { count: fills.count, name, first: fills.first })}</li> : null}
          </ul>
        </div>
      </div>
    );
  }
  if (phase === 'failed' && outcome) {
    return (
      <div ref={placeRef} tabIndex={-1} className="explorer-confirm-place" onKeyDown={onKeyDown}>
        <ChangeFailure answer={outcome} concept={heldConcept} name={name} onTryAgain={onTryAgain} onReload={onReload} dryRun={dryRun} title={fill(WORDS.CH50[0], { name })} sentence={refusedSentence} />
      </div>
    );
  }
  const sending = phase === 'sending';
  const listed = (phase === 'confirm' || sending) && outcome && outcome.kind === 'confirm';
  const { rows, more } = listed ? listRows(outcome.data) : { rows: [], more: 0 };
  const firmware = listed && outcome.data && outcome.data.firmware === true;
  const block = listed && outcome.data ? loadBearingBlock(outcome.data.loadBearing, { name, concept: name }, WORDS) : null;
  const Title = titleTag;
  return (
    <Card className="explorer-confirm-card" onKeyDown={sending ? undefined : onKeyDown}>
      <Title ref={titleRef} tabIndex={-1} className="h4">{fill(WORDS.CH55, { name })}</Title>
      {listed ? (
        <>
          {block ? (
            <div className="explorer-load-bearing">
              {block.lines.map((line, i) => <p key={i} className="body-small"><Runs of={line} /></p>)}
            </div>
          ) : null}
          <p className="body-small">{fill(WORDS.CH56, { name })}</p>
          <ul className="explorer-confirm-list">
            {rows.map((row, i) => <Row key={i} row={row} name={name} />)}
            {more ? <li className="body-small">{fill(WORDS.CH57, { n: more.toLocaleString('en-US') })}</li> : null}
          </ul>
          {firmware ? (
            <p className="body-small">
              {parts(firmwareWords, { name, concept: name }).map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
            </p>
          ) : null}
          <p className="body-small">{WORDS.CH58}</p>
          <div className="explorer-confirm-actions">
            <Button type="button" disabled={sending} onClick={() => { onDelete(); }}>{block ? block.button : fill(WORDS.CH59, { name })}</Button>
            <button type="button" className="explorer-text-control body-small" disabled={sending} onClick={onKeep}>{fill(WORDS.CH60, { name })}</button>
          </div>
        </>
      ) : <Bars />}
    </Card>
  );
}
