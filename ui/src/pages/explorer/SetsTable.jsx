import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, parts, within } from '@tapestry/explorerWords';
import { byName, moreWords } from '@tapestry/explorerConcept';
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
 * A concept's "Sets" tab (tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decisions 6 and 8): every set the
 * concept's thread reaches, once, under the caption CP4. This concept's superset carries the caption "superset" (X183)
 * under its name. "Sits inside" names the sets that hold it directly, or reads "No set" (X148); "Elements directly in
 * it" counts the elements in it directly. The read follows its cursor to the end; the table shows once every page is
 * in, and then runs story 2's rules through ExplorerTable, with no filter choice but "all" and no description. While it
 * reads, X85 over still skeleton rows; a failed read shows X43 with "Try again", which repeats that read alone.
 */

const LIST = '/api/tapestry/graph/list-sets';
const VIEW = { choices: ['all'], sorts: ['name', 'inside', 'elements'] };
const NOUN = { one: WORDS.W6[0], many: WORDS.X94[0], thing: FILLS.setThing, things: FILLS.setThings };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const holders = (row) => (Array.isArray(row.inside) ? row.inside.map((s) => s.name) : []);
const insideWords = (row) => (holders(row).length ? moreWords(holders(row), WORDS) : WORDS.X148);
const elementsOf = (row) => (typeof row.elements === 'number' ? row.elements : null);
const noDescription = () => null;

export default function SetsTable() {
  const { concept, onReadStatus } = useOutletContext();
  const { link } = useTrailLinks();
  const { openListFromTable, openPreview, selectedPreviewKey } = usePanels();
  const name = concept.name || WORDS.X84;
  const read = useReadAll(LIST, { concept: concept.key, pov: 'everyone', limit: '200' }, 'sets', onReadStatus);
  const rows = useMemo(() => byName(read.rows), [read.rows]);
  const shows = read.state === IN && rows.length > 0;
  const { view, onView, address } = useTableView(VIEW, shows);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);
  const setsOf = within(WORDS.X85[3], 'name', FILLS.setsOf);

  const spec = useMemo(() => ({
    name: nameOf,
    choice: () => 'all',
    columns: {
      name: { kind: 'text', value: nameOf },
      inside: { kind: 'text', value: insideWords },
      elements: { kind: 'number', value: elementsOf },
    },
  }), []);
  const columns = useMemo(() => {
    const openSetsList = () => openListFromTable(buildTableListSnapshot({
      table: 'sets',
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
        term: WORDS.X121[0],
        width: '40%',
        cell: (row) => (
          <span className="explorer-set-name">
            <span>
              <Link {...link({ node: row.tapestryKey }, { table: 'sets', name: nameOf(row) })} onClick={openSetsList} className="explorer-link">
                {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
              </Link>
            </span>
            {row.superset === true && <span className="caption explorer-under-name">{WORDS.X183[1]}</span>}
          </span>
        ),
      },
      {
        key: 'inside',
        term: WORDS.X121[1],
        width: '40%',
        control: (row) => holders(row).length > 2,
        cell: (row) => (Array.isArray(row.inside) && row.inside.length
          ? <MoreList items={row.inside.map((s) => ({ name: s.name, linkProps: s.tapestryKey ? link({ node: s.tapestryKey }, { table: 'sets', name: s.name }) : null }))} />
          : WORDS.X148),
      },
      { key: 'elements', term: WORDS.X121[2], numeric: true, width: '20%', cell: (row) => (elementsOf(row) === null ? null : elementsOf(row).toLocaleString('en-US')) },
    ];
  }, [link, openListFromTable, concept.key, name, rows, view, spec]);

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.setsOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else {
    body = (
      <ExplorerTable
        rows={rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        filterLabel={WORDS.X79[3]}
        noun={NOUN}
        rowKey={(row) => row.tapestryKey}
        rowName={(row) => nameOf(row) || WORDS.X84}
        describe={noDescription}
        address={address}
        selectedKey={selectedPreviewKey}
        previewKey={(row) => `node:${row.tapestryKey}`}
        onPreview={(row) => openPreview({ kind: 'set', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, conceptKey: concept.key, row })}
      />
    );
  }

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head body-small"><Parts of={parts(WORDS.CP4, { concept: name })} /></p>
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(setsOf, { concept: name })} /> : null}
      </p>
      {body}
    </Card>
  );
}
