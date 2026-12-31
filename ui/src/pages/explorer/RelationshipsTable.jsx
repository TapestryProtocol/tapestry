import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, parts, within } from '@tapestry/explorerWords';
import { listedByWords, openingTypes } from '@tapestry/explorerConcept';
import { opensNothing, valueText } from '@tapestry/explorerNonWord';
import { settleTypes } from '@tapestry/explorerTable';
import { relationshipThreads } from '@tapestry/threads';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import Parts from './Parts';
import TabHead from './TabHead';
import { useTrailLinks } from './useTrail';
import { buildTableListSnapshot, usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { FAILED, IN, useReadAll } from './readAll';
import useTableView from './useTableView';
import { WordRelationshipsView } from './WordRelationships';

/**
 * A concept's "Relationships" tab (tapestry-explorer-read #4; ADR tapestry-explorer-read/0004 Decisions 5, 8 and 10;
 * design guide B8): one row for each relationship the concept's own graphs list and each one along its class thread,
 * under the caption CP7. The read follows its cursor to the end; the table shows once every page is in, and then runs
 * story 2's rules through ExplorerTable, with no filter choice but "all".
 *
 * "From" and "To" read each end's name, and "Relationship type" the type as the graph holds it, in mono. An end that
 * is an element of this concept, or its concept header, links to its word page (ADR tapestry-explorer-read/0005
 * Decision 6); every other end and every type stay plain text until the stories that build their pages. "Listed by" reads X113's words, a further graph's own name, or "the
 * class thread". The table opens sorted by "From", and each column sorts by the words its cells read. The filter box
 * keeps a row by the name at either end. The type buttons stand above the table and open with every type on but
 * HAS_ELEMENT; the chosen types live in the address, and once the rows show, a type the table does not hold leaves it.
 * While it reads, X85 over still skeleton rows and no type buttons; a failed read shows X43 with "Try again", which
 * repeats that read alone.
 *
 * The first thread is over a relationship along the class thread; the second is over none (story tapestry-explorer-finish
 * #21; ADR tapestry-explorer-finish/0013).
 *
 * An end that is a value node shows its value in plain text, and its relationship has no page either, so the row has no
 * link on its type and no "Preview" (story node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decision 8).
 */

const LIST = '/api/tapestry/graph/list-concept-relationships';
const typeOf = (row) => row.type;
const VIEW = { choices: ['all'], sorts: ['from', 'type', 'to', 'listed'], typeOf, opening: openingTypes };
const NOUN = { one: WORDS.L20[5], many: WORDS.L20[4], thing: FILLS.relationshipThing, things: FILLS.relationshipThings };

const endName = (end) => (end && typeof end.name === 'string' && end.name !== '' ? end.name : valueText(end));
const opens = (row) => !opensNothing(row.from) && !opensNothing(row.to);
// An end the read marks as an element of this concept opens its word page seen from this concept, and the concept
// header's end opens its word page (ADR tapestry-explorer-read/0005 Decision 6). Every other end stays plain text. Each
// link goes through the trail (ADR tapestry-explorer-connections/0001 Decision 6).
function endCell(end, conceptKey, link) {
  const words = endName(end) || <span className="caption">{WORDS.X84}</span>;
  if (opensNothing(end)) return words;
  if (end && end.element === true) return <Link {...link({ node: end.tapestryKey, from: conceptKey }, { table: 'relationships', name: endName(end) })} className="explorer-link">{words}</Link>;
  if (end && end.tapestryKey) return <Link {...link({ node: end.tapestryKey }, { table: 'relationships', name: endName(end) })} className="explorer-link">{words}</Link>;
  return words;
}
const listed = (row) => listedByWords(row.listedBy, WORDS);
// The filter box keeps a row when the name in "From" or in "To" holds the text, which arrange gives lowercased.
const eitherEnd = (row, text) => [row.from, row.to].some((end) => {
  const name = endName(end);
  return name !== null && name.toLowerCase().includes(text);
});
const noDescription = () => null;
const rowKey = (row) => `${row.type} ${row.from && row.from.tapestryKey} ${row.to && row.to.tapestryKey}`;

export default function RelationshipsTable() {
  const { concept, onReadStatus } = useOutletContext();
  if (concept && concept.hasSuperset === false) {
    return <WordRelationshipsView nodeKey={concept.key} onReadStatus={onReadStatus} />;
  }
  return <ConceptRelationshipsTable concept={concept} onReadStatus={onReadStatus} />;
}

function ConceptRelationshipsTable({ concept, onReadStatus }) {
  const { link } = useTrailLinks();
  const { saveSnapshot, openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const name = concept.name || WORDS.X84;
  const read = useReadAll(LIST, { concept: concept.key, pov: 'everyone', limit: '200' }, 'relationships', onReadStatus);
  const rows = read.rows;
  const shows = read.state === IN && rows.length > 0;
  const settle = useCallback((view) => settleTypes(view, rows, VIEW), [rows]);
  const { view, onView, address } = useTableView(VIEW, shows, shows ? settle : null);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);
  const relationshipsOf = within(WORDS.X85[3], 'name', FILLS.relationshipsOf);

  const spec = useMemo(() => ({
    name: (row) => endName(row.from),
    choice: () => 'all',
    typeOf,
    opening: openingTypes,
    matches: eitherEnd,
    columns: {
      from: { kind: 'text', value: (row) => endName(row.from) },
      type: { kind: 'text', value: typeOf },
      to: { kind: 'text', value: (row) => endName(row.to) },
      listed: { kind: 'text', value: listed },
    },
  }), []);
  const columns = useMemo(() => {
    const keepList = () => saveSnapshot(buildTableListSnapshot({
      table: 'relationships',
      conceptKey: concept.key,
      conceptName: name,
      rows,
      view,
      spec,
      mapRow: (r) => ({
        rowKey: rowKey(r),
        name: `${endName(r.from) || WORDS.X84} ${r.type} ${endName(r.to) || WORDS.X84}`,
        lines: [endName(r.from) || WORDS.X84, r.type, endName(r.to) || WORDS.X84],
        relationship: true,
        target: opens(r) ? { relationship: { type: r.type, from: r.from.tapestryKey, to: r.to.tapestryKey } } : null,
      }),
    }));
    return [
      { key: 'from', term: WORDS.X112[0], width: '28%', cell: (row) => endCell(row.from, concept.key, link) },
      { key: 'type', term: WORDS.X112[1], width: '24%', foldLine: true, cell: (row) => (opens(row) ? <Link {...link({ relationship: { type: row.type, from: row.from.tapestryKey, to: row.to.tapestryKey } }, { table: 'relationships' })} onClick={keepList} className="explorer-link mono">{row.type}</Link> : <span className="mono">{row.type}</span>) },
      { key: 'to', term: WORDS.X112[2], width: '28%', foldLine: true, cell: (row) => endCell(row.to, concept.key, link), fold: (row) => <FoldedNamed term={WORDS.X112[2]}>{endCell(row.to, concept.key, link)}</FoldedNamed> },
      { key: 'listed', term: WORDS.X112[3], width: '20%', foldLine: true, cell: listed, fold: (row) => <FoldedNamed term={WORDS.X112[3]}>{listed(row)}</FoldedNamed> },
    ];
  }, [concept.key, link, saveSnapshot, name, rows, view, spec]);

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.relationshipsOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else if (!rows.length) {
    body = <div className="explorer-nothing"><p className="body-small">{WORDS.X115}</p></div>;
  } else {
    body = (
      <ExplorerTable
        label={WORDS.X177[5]}
        rows={rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        rowThreads={relationshipThreads}
        folded={folded}
        tableClass="explorer-table-close"
        onMoved={dropSheet}
        filterLabel={WORDS.X79[5]}
        noun={NOUN}
        rowKey={rowKey}
        rowName={(row) => endName(row.from) || WORDS.X84}
        describe={noDescription}
        address={address}
        selectedKey={selectedPreviewKey}
        canPreview={opens}
        previewKey={(row) => `rel:${row.type}:${row.from.tapestryKey}:${row.to.tapestryKey}`}
        onPreview={(row, opener) => openPreview({ kind: 'relationship', relationship: { type: row.type, from: row.from.tapestryKey, to: row.to.tapestryKey }, name: row.type, row }, opener)}
      />
    );
  }

  return (
    <Card className="explorer-table-card">
      <TabHead title={WORDS.X177[5]} lead={<Parts of={parts(WORDS.CP7, { concept: name })} />} />
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(relationshipsOf, { concept: name })} /> : null}
      </p>
      {body}
    </Card>
  );
}
