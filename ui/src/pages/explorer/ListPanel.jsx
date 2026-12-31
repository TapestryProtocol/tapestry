import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import {
  isCurrentListRow,
  listHeadText,
  listRegionLabel,
  listRowAddress,
  sliceListRows,
} from '@tapestry/explorerPanels';
import { opensNothing, valueText } from '@tapestry/explorerNonWord';
import { Button } from './ds/Button';
import FailurePanel from './FailurePanel';
import { Status } from './Reading';
import { FAILED, IN, READING, readAll } from './readAll';
import { usePanels } from './PanelsContext';
import useSheet from './useSheet';

const LIST_ENDPOINTS = {
  concepts: { path: '/api/tapestry/graph/list-concepts', field: 'concepts', word: WORDS.X172[0] },
  nodes: { path: '/api/tapestry/graph/list-nodes', field: 'nodes', word: WORDS.X172[1] },
  elements: { path: '/api/tapestry/graph/list-elements', field: 'elements', word: WORDS.X177[1] },
  sets: { path: '/api/tapestry/graph/list-sets', field: 'sets', word: WORDS.X177[2] },
  properties: { path: '/api/tapestry/graph/list-properties', field: 'properties', word: WORDS.X177[3] },
  core: { path: '/api/tapestry/graph/list-core-nodes', field: 'coreNodes', word: WORDS.X177[4] },
  relationships: { path: '/api/tapestry/graph/list-concept-relationships', field: 'relationships', word: WORDS.X177[5] },
};

const NODE_RELS_PATH = '/api/tapestry/graph/list-node-relationships';
const EMPTY_NAMES = {};

// A value node's row shows its value and opens nothing, so its row and a relationship's to it have no target (ADR
// node-reduction-verdict/0002 Decision 8).
function normalizeFetchedRow(table, row, conceptKey) {
  if (!row) return null;
  if (table === 'concepts') {
    const name = row.name || WORDS.X84;
    return { rowKey: row.tapestryKey, name, lines: [name], target: { concept: row.tapestryKey } };
  }
  if (table === 'relationships') {
    const fromName = (row.from && row.from.name) || valueText(row.from) || WORDS.X84;
    const toName = (row.to && row.to.name) || valueText(row.to) || WORDS.X84;
    return {
      rowKey: `${row.type}:${row.from.tapestryKey}:${row.to.tapestryKey}`,
      name: `${fromName} ${row.type} ${toName}`,
      lines: [fromName, row.type, toName],
      relationship: true,
      target: opensNothing(row.from) || opensNothing(row.to) ? null : { relationship: { type: row.type, from: row.from.tapestryKey, to: row.to.tapestryKey } },
    };
  }
  const name = row.name || row.workedOutName || valueText(row) || WORDS.X84;
  return {
    rowKey: row.tapestryKey,
    name,
    lines: [name],
    target: opensNothing(row) ? null : { node: row.tapestryKey, from: table === 'elements' ? conceptKey : null },
  };
}

/**
 * The list of neighbours, where `listPlace` puts it (PanelsContext.jsx; ADR tapestry-explorer-finish/0010 Decision 6):
 * ListPanel (story tapestry-explorer-finish/1; ADR tapestry-explorer-finish/0001; design guide B14, B34).
 */
export default function ListPanel({ onReadStatus, conceptNames = EMPTY_NAMES }) {
  const { listSource, page, getSnapshot, closeList, layoutMode, renames, listPlace, listToggle, arrangement } = usePanels();
  const filterId = useId();
  const snapshot = useMemo(() => getSnapshot(listSource), [getSnapshot, listSource]);

  const [filterText, setFilterText] = useState(() => (snapshot && snapshot.filterText) || '');
  const [listPage, setListPage] = useState(() => (snapshot && snapshot.page) || 1);
  const [fetchState, setFetchState] = useState(() => (snapshot ? { state: IN, rows: snapshot.rows, conceptName: snapshot.conceptName } : { state: READING, rows: [], conceptName: '' }));
  const [run, setRun] = useState(1);

  useEffect(() => {
    if (snapshot) {
      setFilterText(snapshot.filterText || '');
      setListPage(snapshot.page || 1);
      setFetchState({ state: IN, rows: snapshot.rows, conceptName: snapshot.conceptName || '' });
      return undefined;
    }
    if (!listSource) return undefined;

    let live = true;
    setFetchState((prev) => ({ ...prev, state: READING }));

    (async () => {
      const table = listSource.table;
      const spec = LIST_ENDPOINTS[table];
      const endpoint = listSource.nodeKey && table === 'relationships' ? NODE_RELS_PATH : spec.path;
      const query = { pov: 'everyone', limit: '200' };
      if (listSource.conceptKey) query.concept = listSource.conceptKey;
      if (listSource.nodeKey) query.node = listSource.nodeKey;

      const collected = [];
      const end = await readAll(endpoint, query, spec.field, () => live, (chunk) => collected.push(...chunk));
      if (!live) return;
      if (end && end.refused) {
        onReadStatus(end.refused);
        return;
      }
      if (end === FAILED) {
        setFetchState({ state: FAILED, rows: [], conceptName: '' });
        return;
      }
      const normalized = collected.map((r) => normalizeFetchedRow(table, r, listSource.conceptKey)).filter(Boolean);
      setFetchState({
        state: IN,
        rows: normalized,
        conceptName: (listSource.conceptKey && conceptNames[listSource.conceptKey]) || '',
      });
    })();

    return () => { live = false; };
  }, [snapshot, listSource, run, onReadStatus, conceptNames]);

  const retry = useCallback(() => setRun((n) => n + 1), []);
  // In the column's place, or over the page as a sheet, the list takes focus as it opens.
  const { panel, close } = useSheet({ on: listPlace === 'sheet', takesFocus: listPlace !== 'panel', opener: listToggle, held: fetchState.state });
  if (!listSource) return null;

  const spec = LIST_ENDPOINTS[listSource.table] || LIST_ENDPOINTS.concepts;
  const tableLabel = spec.word;
  const conceptName = (snapshot && snapshot.conceptName)
    || fetchState.conceptName
    || (listSource.conceptKey && conceptNames[listSource.conceptKey])
    || '';
  const choiceLabel = (snapshot && snapshot.choiceLabel) || null;
  const headText = listHeadText({ conceptName, tableLabel, choiceLabel, WORDS, fill });
  const regionLabel = listRegionLabel({ conceptName, tableLabel, WORDS, fill });
  const filterIdx = { concepts: 0, nodes: 1, core: 1, elements: 2, sets: 3, properties: 4, relationships: 5 }[listSource.table];
  const filterLabel = filterIdx !== undefined ? WORDS.X79[filterIdx] : regionLabel;

  // A word renamed on its page shows its new name here at once (ADR tapestry-explorer-change/0020 Decision 7).
  const rows = renames && renames.size
    ? fetchState.rows.map((r) => (r && !r.relationship && renames.has(r.rowKey) ? { ...r, name: renames.get(r.rowKey), lines: [renames.get(r.rowKey)] } : r))
    : fetchState.rows;
  const sliced = sliceListRows(rows, filterText, listPage);
  const cls = [
    'explorer-card', 'explorer-list-panel', layoutMode.listFloat && 'explorer-panel-floating', listPlace === 'sheet' && 'explorer-list-sheet',
    listPlace === 'column' && 'explorer-list-column', listPlace === 'column' && arrangement === 'over' && 'explorer-list-column-over',
  ].filter(Boolean).join(' ');

  return (
    <aside ref={panel} role="region" aria-label={regionLabel} className={cls}>
      <div className="explorer-panel-head">
        <span className="explorer-list-head-title body-small">{headText}</span>
        <button
          ref={close}
          type="button"
          className="explorer-text-control body-small"
          aria-label={WORDS.AN6}
          onClick={closeList}
        >
          {WORDS.X194[1]}
        </button>
      </div>

      {fetchState.state === READING && (
        <div className="explorer-panel-body">
          <Status caption={fill(WORDS.X195[1], { table: tableLabel })} />
          <div className="explorer-panel-skeleton" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className="explorer-bar explorer-list-bar" />
            ))}
          </div>
        </div>
      )}

      {fetchState.state === FAILED && (
        <div className="explorer-panel-body">
          <FailurePanel title={fill(WORDS.X43, { name: tableLabel })} onTryAgain={retry} />
        </div>
      )}

      {fetchState.state === IN && (
        <>
          <div className="explorer-list-filter-wrap">
            <label htmlFor={filterId} className="body-small explorer-list-filter-label">{filterLabel}</label>
            <input
              id={filterId}
              className="explorer-input explorer-list-filter body-small"
              value={filterText}
              onChange={(e) => { setFilterText(e.target.value); setListPage(1); }}
            />
          </div>

          {sliced.emptyFilter ? (
            <div className="explorer-panel-body explorer-list-empty">
              <p className="body-small">{fill(WORDS.X193, { text: filterText.trim() })}</p>
              <Button variant="secondary" onClick={() => { setFilterText(''); setListPage(1); }}>
                {WORDS.B34}
              </Button>
            </div>
          ) : (
            <ul className="explorer-list-rows">
              {sliced.rows.map((row) => {
                const current = isCurrentListRow(row, page);
                if (current || !row.target) {
                  return (
                    <li key={row.rowKey} className="explorer-list-item">
                      <div className={`explorer-list-row${current ? ' explorer-list-row-current' : ''} body-small`}>
                        {row.relationship ? (
                          <span className="explorer-list-rel">
                            <span>{row.lines[0]}</span>
                            <code className="mono">{row.lines[1]}</code>
                            <span>{row.lines[2]}</span>
                          </span>
                        ) : (
                          <span className="explorer-list-name">{row.name}</span>
                        )}
                        {current && <span className="explorer-list-here caption">{WORDS.X20}</span>}
                      </div>
                    </li>
                  );
                }
                const href = listRowAddress(row, listSource, page);
                return (
                  <li key={row.rowKey} className="explorer-list-item">
                    <Link
                      to={href}
                      className="explorer-list-row explorer-list-link body-small"
                      aria-label={row.name}
                    >
                      {row.relationship ? (
                        <span className="explorer-list-rel">
                          <span>{row.lines[0]}</span>
                          <code className="mono">{row.lines[1]}</code>
                          <span>{row.lines[2]}</span>
                        </span>
                      ) : (
                        <span className="explorer-list-name">{row.name}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {sliced.matched > 25 && (
            <div className="explorer-list-pager">
              <button
                type="button"
                className="explorer-text-control body-small"
                aria-disabled={sliced.page <= 1}
                disabled={sliced.page <= 1}
                onClick={() => setListPage((p) => Math.max(1, p - 1))}
              >
                {WORDS.X192[0]}
              </button>
              <button
                type="button"
                className="explorer-text-control body-small"
                aria-disabled={sliced.page >= sliced.pages}
                disabled={sliced.page >= sliced.pages}
                onClick={() => setListPage((p) => Math.min(sliced.pages, p + 1))}
              >
                {WORDS.X192[1]}
              </button>
            </div>
          )}
        </>
      )}
    </aside>
  );
}
