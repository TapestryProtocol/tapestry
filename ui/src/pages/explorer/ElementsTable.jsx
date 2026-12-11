import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, parts, within } from '@tapestry/explorerWords';
import { byName, moreWords } from '@tapestry/explorerConcept';
import { nodePath } from '@tapestry/explorerAddress';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import MoreList from './MoreList';
import NothingToShow from './NothingToShow';
import Parts from './Parts';
import Skeleton from './Skeleton';
import { FAILED, IN, useReadAll } from './readAll';
import useTableView from './useTableView';

/**
 * A concept's "Elements" tab (tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decisions 6 and 8): every
 * element the concept reaches, once, whoever wrote it, with the sets each sits in directly. The read follows its
 * cursor to the end; the table shows once every page is in, and then runs story 2's rules through ExplorerTable, with
 * no filter choice but "all" and no description. While it reads, X85 over still skeleton rows; a failed read shows X43
 * with "Try again", which repeats that read alone; a concept with no elements shows X107 and X108 in the table's place.
 * Each element's name opens its word page, seen from this concept (ADR tapestry-explorer-read/0005 Decision 6).
 */

const LIST = '/api/tapestry/graph/list-elements';
const VIEW = { choices: ['all'], sorts: ['name', 'sets'] };
const NOUN = { one: WORDS.W6[2], many: WORDS.X94[2], thing: FILLS.elementThing, things: FILLS.elementThings };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const setNames = (row) => (Array.isArray(row.sets) ? row.sets.map((s) => s.name) : []);
const noDescription = () => null;

export default function ElementsTable() {
  const { concept, onReadStatus } = useOutletContext();
  const name = concept.name || WORDS.X84;
  const read = useReadAll(LIST, { concept: concept.key, sets: 'true', pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  const rows = useMemo(() => byName(read.rows), [read.rows]);
  const shows = read.state === IN && rows.length > 0;
  const { view, onView, address } = useTableView(VIEW, shows);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const spec = useMemo(() => ({
    name: nameOf,
    choice: () => 'all',
    columns: {
      name: { kind: 'text', value: nameOf },
      sets: { kind: 'text', value: (row) => moreWords(setNames(row), WORDS) },
    },
  }), []);
  const columns = useMemo(() => [
    {
      key: 'name',
      term: WORDS.X102[0],
      width: '45%',
      cell: (row) => (
        <Link to={nodePath(row.tapestryKey, concept.key)} className="explorer-link">
          {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
        </Link>
      ),
    },
    { key: 'sets', term: WORDS.X102[1], width: '55%', control: (row) => setNames(row).length > 2, cell: (row) => <MoreList names={setNames(row)} /> },
  ], [concept.key]);

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.elementsOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else if (!rows.length) {
    body = <NothingToShow title={WORDS.X107} body={<Parts of={parts(WORDS.X108, { concept: name })} />} />;
  } else {
    body = (
      <ExplorerTable
        rows={rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        filterLabel={WORDS.X79[2]}
        noun={NOUN}
        rowKey={(row) => row.tapestryKey}
        rowName={(row) => nameOf(row) || WORDS.X84}
        describe={noDescription}
        address={address}
      />
    );
  }

  return (
    <Card className="explorer-table-card">
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(WORDS.X85[2], { concept: name })} /> : null}
      </p>
      {body}
    </Card>
  );
}
