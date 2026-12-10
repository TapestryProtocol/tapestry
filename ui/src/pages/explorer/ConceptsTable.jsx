import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import {
  NAMES, COUNTS, namesDone, cellState, sitsState, stripShows, countText, mergeCounts, mergePlacement, choiceOf, choiceCounts,
  sitsUnderParts, sitsUnderText,
} from '@tapestry/explorerConcepts';
import { readView, withView } from '@tapestry/explorerTable';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import Parts from './Parts';
import Skeleton from './Skeleton';
import FailurePanel from './FailurePanel';
import NothingToShow from './NothingToShow';

/**
 * The Concepts table: every concept header of the whole graph, seen from everyone's point of view
 * (tapestry-explorer-read #1 and #2; ADR tapestry-explorer-read/0001 Decision 2, ADR tapestry-explorer-read/0002
 * Decisions 3 and 5, and States as the page shows them).
 *
 * Three reads. The names read follows its cursor to the end. Once the names are in, the placement read and the counts
 * read start side by side, each follows its own cursor, and each merges its pages onto the rows by tapestryKey. A read
 * that answers 401 or 403 goes to the gate, which then leaves the table, so the table drops every answer that arrives
 * after it left the page. Each "Try again" repeats its own read: the names, then the other two; or the placement read
 * or the counts read alone.
 *
 * The view lives in the address (Decision 5): ExplorerTable draws it, and every change is written back with replace,
 * each part of the address outside the view kept. The router applies a write in a transition, so the address shows
 * it late: a write is weighed against the last one sent until the address shows that one. The table's filter box
 * takes the address's key, which is new for every navigation, so it can tell a late render from an address that
 * moved. The first read follows the address: the rows show once every read its view needs has ended.
 */

const LIST = '/api/tapestry/graph/list-concepts';
const NAMES_QUERY = { pov: 'everyone', limit: '200' };
const PLACEMENT_QUERY = { placement: 'true', pov: 'everyone', limit: '200' };
const COUNTS_QUERY = { counts: 'true', pov: 'everyone', limit: '50' };
const COUNT_KEYS = ['sets', 'properties', 'elements'];
const CHOICES = ['all', 'word', 'outside', 'no-superset'];
const VIEW = { choices: CHOICES, sorts: ['name', ...COUNT_KEYS, 'sits-under'] };
const NOUN = { one: WORDS.L20[1], many: WORDS.L20[0], thing: FILLS.thing, things: FILLS.things };

// One page of a read: the answer's data, { refused: status } for a 401 or a 403, or null when the read failed.
async function readPage(query, cursor) {
  try {
    const res = await fetch(`${LIST}?${new URLSearchParams(cursor ? { ...query, cursor } : query)}`);
    if (res.status === 401 || res.status === 403) return { refused: res.status };
    if (!res.ok) return null;
    const body = await res.json();
    return body && body.success === true && body.data ? body.data : null;
  } catch {
    return null;
  }
}

/**
 * Follows one read's cursor to the end while `live()` holds, handing each page's rows to `onRows`. Answers 'in',
 * 'failed', { refused } or null when the table left the page.
 */
async function readAll(query, live, onRows) {
  let cursor = null;
  do {
    const page = await readPage(query, cursor);
    if (!live()) return null;
    if (page && page.refused) return page;
    if (!page) return COUNTS.failed;
    onRows(page.concepts);
    cursor = page.cursor;
  } while (cursor);
  return COUNTS.in;
}

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const descriptionOf = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);

export default function ConceptsTable({ onReadStatus }) {
  const [names, setNames] = useState(NAMES.reading);
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState(COUNTS.pending);
  const [placement, setPlacement] = useState(COUNTS.pending);
  const [namesRun, setNamesRun] = useState(1);
  const [countsRun, setCountsRun] = useState(0);
  const [placementRun, setPlacementRun] = useState(0);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  // Whether the rows have shown since the names were last read: until then the table follows the address's first read.
  const [opened, setOpened] = useState(false);
  // The caption's status region stands in the card from its first render and takes X85 a render later, so a screen
  // reader hears X85 when the table opens and each time the first read starts again.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const read = [];
      const end = await readAll(NAMES_QUERY, () => live, (page) => { read.push(...page); });
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      if (end === COUNTS.failed) { setNames(NAMES.failed); return; }
      setRows(read);
      setNames(namesDone(read));
      if (read.length) {
        setPlacementRun((n) => n + 1);
        setCountsRun((n) => n + 1);
      }
    })();
    return () => { live = false; };
  }, [namesRun, onReadStatus]);

  useEffect(() => {
    if (!placementRun) return undefined;
    let live = true;
    (async () => {
      const end = await readAll(PLACEMENT_QUERY, () => live, (page) => { setRows((before) => mergePlacement(before, page)); });
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      setPlacement(end);
    })();
    return () => { live = false; };
  }, [placementRun, onReadStatus]);

  useEffect(() => {
    if (!countsRun) return undefined;
    let live = true;
    (async () => {
      const end = await readAll(COUNTS_QUERY, () => live, (page) => { setRows((before) => mergeCounts(before, page)); });
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      setCounts(end);
    })();
    return () => { live = false; };
  }, [countsRun, onReadStatus]);

  const readNames = useCallback(() => {
    setOpened(false);
    setNames(NAMES.reading);
    setNamesRun((n) => n + 1);
  }, []);
  const readPlacement = useCallback(() => {
    setPlacement(COUNTS.pending);
    setPlacementRun((n) => n + 1);
  }, []);
  const readCounts = useCallback(() => {
    setCounts(COUNTS.pending);
    setCountsRun((n) => n + 1);
  }, []);

  // The view the address names. A choice whose count is 0 opens "All".
  const asked = readView(params, VIEW);
  const counted = choiceCounts(rows);
  const view = asked.choice !== 'all' && placement === COUNTS.in && counted[asked.choice] === 0 ? { ...asked, choice: 'all' } : asked;

  // The first read: the names, the placement for a choice or a sort by "Sits under", the counts for a sort by a count.
  const needsPlacement = asked.choice !== 'all' || asked.sort === 'sits-under';
  const needsCounts = COUNT_KEYS.includes(asked.sort);
  const choiceUnread = asked.choice !== 'all' && placement === COUNTS.failed;
  if (names === NAMES.in && !opened && !choiceUnread
    && (!needsPlacement || placement !== COUNTS.pending) && (!needsCounts || counts !== COUNTS.pending)) {
    setOpened(true);
  }
  const shows = names === NAMES.in && opened;

  // Once the rows show, the address says what the table shows.
  const wanted = withView(params, view, VIEW).toString();
  const current = params.toString();
  useEffect(() => {
    if (shows && wanted !== current) setParams(new URLSearchParams(wanted), { replace: true });
  }, [shows, wanted, current, setParams]);
  const sent = useRef(null);
  useEffect(() => {
    if (sent.current === current) sent.current = null;
  });
  const onView = useCallback((next) => {
    const s = withView(params, next, VIEW).toString();
    if (s === (sent.current === null ? current : sent.current)) return;
    sent.current = s;
    setParams(new URLSearchParams(s), { replace: true });
  }, [params, current, setParams]);

  const spec = useMemo(() => ({
    name: nameOf,
    choice: choiceOf,
    columns: {
      name: { kind: 'text', value: nameOf },
      ...Object.fromEntries(COUNT_KEYS.map((k) => [k, { kind: 'number', value: (row) => (row.counts ? row.counts[k] : null), waiting: counts === COUNTS.pending }])),
      'sits-under': { kind: 'text', value: (row) => (row.placement ? sitsUnderText(row.placement, WORDS) : null), waiting: placement === COUNTS.pending },
    },
  }), [counts, placement]);

  const columns = useMemo(() => {
    const countCell = (k) => (row) => {
      const state = cellState(row, counts);
      if (state === COUNTS.in) return countText(row.counts[k]);
      if (state === COUNTS.pending) return <span className="explorer-bar explorer-bar-count" aria-hidden="true" />;
      return WORDS.X40[0];
    };
    const sitsCell = (row) => {
      const state = sitsState(row, placement);
      if (state === COUNTS.in) return <Parts of={sitsUnderParts(row.placement, WORDS)} />;
      if (state === COUNTS.pending) return <span className="explorer-bar explorer-bar-sits" aria-hidden="true" />;
      return WORDS.X40[1];
    };
    return [
      { key: 'name', term: WORDS.X86[0], width: '30%', cell: (row) => nameOf(row) || <span className="caption">{WORDS.X84}</span> },
      ...COUNT_KEYS.map((k, i) => ({ key: k, term: WORDS.X86[i + 1], numeric: true, width: '11%', cell: countCell(k) })),
      { key: 'sits-under', term: WORDS.X86[4], width: '37%', oneLine: true, cell: sitsCell },
    ];
  }, [counts, placement]);

  const choices = CHOICES.map((key, i) => {
    let count = counted[key];
    if (key !== 'all') count = placement === COUNTS.in ? counted[key] : placement === COUNTS.pending ? 'pending' : null;
    return { key, template: WORDS.X87[i], count };
  });

  const countsFailed = stripShows(rows, counts);
  const placementFailed = rows.some((row) => sitsState(row, placement) === COUNTS.failed);
  const tryStrip = useCallback(() => {
    if (countsFailed) readCounts();
    if (placementFailed) readPlacement();
  }, [countsFailed, placementFailed, readCounts, readPlacement]);

  let body;
  if (names === NAMES.failed) {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.concepts })} onTryAgain={readNames} />;
  } else if (names === NAMES.empty) {
    body = <NothingToShow title={WORDS.L16.title} body={fill(WORDS.L16.body, { graph: FILLS.graph })} />;
  } else if (names === NAMES.in && !shows && choiceUnread) {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.counts })} onTryAgain={readPlacement} />;
  } else if (!shows) {
    body = <Skeleton />;
  } else {
    body = (
      <ExplorerTable
        rows={rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        choices={choices}
        filterLabel={WORDS.X79}
        noun={NOUN}
        rowKey={(row) => row.tapestryKey}
        rowName={(row) => nameOf(row) || WORDS.X84}
        describe={descriptionOf}
        strip={stripShows(rows, counts, placement)
          ? <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.counts })} onTryAgain={tryStrip} />
          : null}
        wide
        address={location.key}
      />
    );
  }
  const reading = names === NAMES.reading || (names === NAMES.in && !shows && !choiceUnread);

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head body-small">{WORDS.CP1}</p>
      <p role="status" className="explorer-status body-small">{captionOn && reading ? WORDS.X85 : null}</p>
      {body}
    </Card>
  );
}
