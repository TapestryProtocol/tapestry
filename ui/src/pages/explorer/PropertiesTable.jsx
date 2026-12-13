import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, parts, within } from '@tapestry/explorerWords';
import { byName, moreWords, typeCell, requiredWords, valuesFromParts, propertyNotes } from '@tapestry/explorerConcept';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import MoreList from './MoreList';
import Parts from './Parts';
import { useTrailLinks } from './useTrail';
import { buildTableListSnapshot, usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { FAILED, IN, useReadAll } from './readAll';
import useTableView from './useTableView';

/**
 * A concept's "Properties" tab (tapestry-explorer-read #4; ADR tapestry-explorer-read/0004 Decisions 5, 6 and 10; design
 * guide B9): every property node under the concept's primary property, to any depth, the primary property included,
 * under the caption CP5. The read follows its cursor to the end; the table shows once every page is in, and then runs
 * story 2's rules through ExplorerTable, with no filter choice but "all".
 *
 * "Field name" reads the node's name, with its description under the triangle. "JSON type" reads X117's plain word,
 * then the stored word in mono; a stored word outside X117 reads in mono alone, and none leaves the cell empty.
 * "Required" reads X118's "Yes" or "No", or nothing when the read could not tell. "Parent property" names the parents
 * as story 3's cells name a list (X82). "Takes its values from" links each source's concept to its Overview, names a
 * set with no concept as plain text, or reads "No concept". Each column sorts by the words its cells read. Under the
 * table stand the notes X120 and X119, which stand with no row too, where no table and no total line stand. While it
 * reads, X85 over still skeleton rows; a failed read shows X43 with "Try again", which repeats that read alone.
 */

const LIST = '/api/tapestry/graph/list-properties';
const VIEW = { choices: ['all'], sorts: ['name', 'type', 'required', 'parent', 'values'] };
const NOUN = { one: WORDS.W6[1], many: WORDS.X94[1], thing: FILLS.propertyThing, things: FILLS.propertyThings };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const parentNames = (row) => (Array.isArray(row.parents) ? row.parents.map((p) => p.name) : []);
const describe = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);
// A cell that reads no words has no value to sort by, so it comes last either way (story 2's rule).
const orNone = (s) => (s === '' ? null : s);

/** "JSON type": X117's words with the stored word in mono, or the stored word alone in mono, or nothing. */
function TypeWords({ type }) {
  const cell = typeCell(type, WORDS);
  if (cell.stored === null) return null;
  const at = cell.text.lastIndexOf(cell.stored);
  return (
    <>
      {cell.text.slice(0, at)}
      <code className="mono">{cell.stored}</code>
      {cell.text.slice(at + cell.stored.length)}
    </>
  );
}

/** "Takes its values from": each concept a link to its Overview, a set with no concept as plain text, or "No concept". */
function ValuesFrom({ row }) {
  const { link } = useTrailLinks();
  return valuesFromParts(row.valuesFrom, WORDS).parts.map((p, i) => (
    <span key={i}>
      {i > 0 ? ', ' : null}
      {p.key ? <Link {...link({ concept: p.key }, { table: 'properties', name: p.text })} className="explorer-link">{p.text}</Link> : p.text}
    </span>
  ));
}

export default function PropertiesTable() {
  const { concept, onReadStatus } = useOutletContext();
  const { link } = useTrailLinks();
  const { openListFromTable, openPreview, selectedPreviewKey } = usePanels();
  const name = concept.name || WORDS.X84;
  const read = useReadAll(LIST, { concept: concept.key, pov: 'everyone', limit: '200' }, 'properties', onReadStatus);
  const rows = useMemo(() => byName(read.rows), [read.rows]);
  const shows = read.state === IN && rows.length > 0;
  const { view, onView, address } = useTableView(VIEW, shows);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);
  const propertiesOf = within(WORDS.X85[3], 'name', FILLS.propertiesOf);

  const spec = useMemo(() => ({
    name: nameOf,
    choice: () => 'all',
    columns: {
      name: { kind: 'text', value: nameOf },
      type: { kind: 'text', value: (row) => orNone(typeCell(row.type, WORDS).text) },
      required: { kind: 'text', value: (row) => orNone(requiredWords(row.required, WORDS)) },
      parent: { kind: 'text', value: (row) => orNone(moreWords(parentNames(row), WORDS)) },
      values: { kind: 'text', value: (row) => valuesFromParts(row.valuesFrom, WORDS).text },
    },
  }), []);
  const columns = useMemo(() => {
    const openPropsList = () => openListFromTable(buildTableListSnapshot({
      table: 'properties',
      conceptKey: concept.key,
      conceptName: name,
      rows,
      view,
      spec,
      mapRow: (r) => ({ rowKey: r.tapestryKey, name: nameOf(r) || WORDS.X84, lines: [nameOf(r) || WORDS.X84], target: { node: r.tapestryKey } }),
    }));
    return [
      {
        key: 'name',
        term: WORDS.X116[0],
        width: '24%',
        cell: (row) => (
          <Link {...link({ node: row.tapestryKey }, { table: 'properties', name: nameOf(row) })} onClick={openPropsList} className="explorer-link">
            {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
          </Link>
        ),
      },
      { key: 'type', term: WORDS.X116[1], width: '18%', cell: (row) => <TypeWords type={row.type} /> },
      { key: 'required', term: WORDS.X116[2], width: '12%', cell: (row) => requiredWords(row.required, WORDS) },
      {
        key: 'parent',
        term: WORDS.X116[3],
        width: '23%',
        control: (row) => parentNames(row).length > 2,
        cell: (row) => <MoreList items={(Array.isArray(row.parents) ? row.parents : []).map((p) => ({ name: p.name, linkProps: p.tapestryKey ? link({ node: p.tapestryKey }, { table: 'properties', name: p.name }) : null }))} />,
      },
      { key: 'values', term: WORDS.X116[4], width: '23%', cell: (row) => <ValuesFrom row={row} /> },
    ];
  }, [link, openListFromTable, concept.key, name, rows, view, spec]);

  let body = null;
  let notes = [];
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.propertiesOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else {
    notes = propertyNotes(rows, read.data && read.data.schemaFields, name, WORDS);
    if (rows.length) {
      body = (
        <ExplorerTable
          rows={rows}
          view={view}
          onView={onView}
          spec={spec}
          columns={columns}
          filterLabel={WORDS.X79[4]}
          noun={NOUN}
          rowKey={(row) => row.tapestryKey}
          rowName={(row) => nameOf(row) || WORDS.X84}
          describe={describe}
          address={address}
          selectedKey={selectedPreviewKey}
          previewKey={(row) => `node:${row.tapestryKey}`}
          onPreview={(row) => openPreview({ kind: 'property', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, conceptKey: concept.key, row })}
        />
      );
    }
  }

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head body-small"><Parts of={parts(WORDS.CP5, { concept: name })} /></p>
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(propertiesOf, { concept: name })} /> : null}
      </p>
      {body}
      {notes.length > 0 && (
        <div className="explorer-notes">
          {notes.map((note, i) => <p key={i} className="body-small"><Parts of={note} /></p>)}
        </div>
      )}
    </Card>
  );
}
