import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import {
  NAMES, COUNTS, namesDone, cellState, sitsState, stripShows, countText, mergeCounts, mergePlacement, choiceOf, choiceCounts,
  sitsUnderParts, sitsUnderText,
} from '@tapestry/explorerConcepts';
import { FILTER_FROM, readView, withView } from '@tapestry/explorerTable';
import { conceptThreads } from '@tapestry/threads';
import { canChange } from '@tapestry/explorerChange';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import ExplorerTable, { ChoiceList, FilterBox } from './ExplorerTable';
import GraphHead from './GraphHead';
import PageColumns from './PageColumns';
import useFilterBox from './useFilterBox';
import { FoldedCount, FoldedSits, FoldedUnread, noCounts } from './FoldedCell';
import Parts from './Parts';
import { useTrailLinks } from './useTrail';
import Skeleton from './Skeleton';
import { isGraphFailure } from '@tapestry/explorerFailure';
import FailurePanel from './FailurePanel';
import GraphFailurePanel from './GraphFailurePanel';
import NewConceptForm from './NewConceptForm';
import NothingToShow from './NothingToShow';
import { readAll } from './readAll';
import { buildTableListSnapshot, usePanels } from './PanelsContext';

const previewKeyOf = (row) => `concept:${row.tapestryKey}`;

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
 *
 * Story tapestry-explorer-read/3 (ADR tapestry-explorer-read/0003 Decisions 6 and 9): the reads go through readAll.js.
 * A Name cell is a link to the concept's "Overview" when its row has a superset. In a "Sits under" cell each bold
 * concept name is a link to that concept's "Overview", and the bold "word" a link to the word's, through the
 * placement answer's `word`.
 *
 * Making a concept (tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decisions 5 and 10). For a reader
 * the operations let write (canChange: the owner and an admin), the left column ends with "New concept" (CH2), in every
 * body state. Pressed, the form (NewConceptForm) opens at the head of the card, above the status line and the body, and the control hides until it closes; Cancel returns focus to it. An empty table reads CH158 in L16's body for
 * that reader; any other reader keeps L16. ConceptsPage renders this table for the whole graph alone, so no tapestry
 * shows the control.
 */

const LIST = '/api/tapestry/graph/list-concepts';
const NAMES_QUERY = { pov: 'everyone', limit: '200' };
const PLACEMENT_QUERY = { placement: 'true', pov: 'everyone', limit: '200' };
const COUNTS_QUERY = { counts: 'true', pov: 'everyone', limit: '50' };
const COUNT_KEYS = ['sets', 'properties', 'elements'];
const CHOICES = ['all', 'word', 'outside', 'no-superset'];
const VIEW = { choices: CHOICES, sorts: ['name', ...COUNT_KEYS, 'sits-under'] };
const NOUN = { one: WORDS.L20[1], many: WORDS.L20[0], thing: FILLS.thing, things: FILLS.things };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const descriptionOf = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);

export default function ConceptsTable({ onReadStatus, onGraphFailure, role }) {
  const { link } = useTrailLinks();
  const canWrite = canChange('owner-and-admins', role);
  const [formOpen, setFormOpen] = useState(false);
  const [focusBack, setFocusBack] = useState(false);
  const newControl = useRef(null);
  // Focus returns to "New concept" once the form has closed.
  useEffect(() => {
    if (focusBack && !formOpen && newControl.current) { newControl.current.focus(); setFocusBack(false); }
  }, [focusBack, formOpen]);
  const closeForm = useCallback(() => {
    setFormOpen(false);
    setFocusBack(true);
  }, []);
  const { saveSnapshot, openPreview, dropSheet, selectedPreviewKey, tellPreview, folded } = usePanels();
  const [names, setNames] = useState(NAMES.reading);
  const [namesFailure, setNamesFailure] = useState(null);
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState(COUNTS.pending);
  const [placement, setPlacement] = useState(COUNTS.pending);
  const [namesRun, setNamesRun] = useState(1);
  const [countsRun, setCountsRun] = useState(0);
  const [placementRun, setPlacementRun] = useState(0);
  // The concept word's tapestryKey, as the placement read answers it: the link of each bold "word".
  const [word, setWord] = useState(null);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  // A concept deleted from its page opens this card with { focus: 'concepts-head' }: the text under the title takes focus once for that
  // move (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 10).
  const head = useRef(null);
  const headFor = useRef(null);
  const focusHead = !!location.state && location.state.focus === 'concepts-head';
  useEffect(() => {
    if (!focusHead || headFor.current === location.key || !head.current) return;
    headFor.current = location.key;
    head.current.focus();
  });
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
      let lastFailure = null;
      const end = await readAll(LIST, NAMES_QUERY, 'concepts', () => live, (page) => { read.push(...page); }, (f) => { lastFailure = f; });
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      if (end === COUNTS.failed) {
        setNamesFailure(lastFailure);
        setNames(NAMES.failed);
        if (onGraphFailure && isGraphFailure(lastFailure)) onGraphFailure(lastFailure);
        return;
      }
      setNamesFailure(null);
      if (onGraphFailure) onGraphFailure(null);
      setRows(read);
      setNames(namesDone(read));
      if (read.length) {
        setPlacementRun((n) => n + 1);
        setCountsRun((n) => n + 1);
      }
    })();
    return () => { live = false; };
  }, [namesRun, onReadStatus, onGraphFailure]);

  useEffect(() => {
    if (!placementRun) return undefined;
    let live = true;
    (async () => {
      const end = await readAll(LIST, PLACEMENT_QUERY, 'concepts', () => live, (page, data) => {
        setRows((before) => mergePlacement(before, page));
        if (typeof data.word === 'string' && data.word !== '') setWord(data.word);
      });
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
      const end = await readAll(LIST, COUNTS_QUERY, 'concepts', () => live, (page) => { setRows((before) => mergeCounts(before, page)); });
      if (end === null) return;
      if (end.refused) { onReadStatus(end.refused); return; }
      setCounts(end);
    })();
    return () => { live = false; };
  }, [countsRun, onReadStatus]);

  const readNames = useCallback(() => {
    setOpened(false);
    setNamesFailure(null);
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

  // The open preview of a row gets the row's counts and place as they come in.
  const previewed = selectedPreviewKey ? rows.find((row) => previewKeyOf(row) === selectedPreviewKey) || null : null;
  useLayoutEffect(() => {
    if (!previewed) return undefined;
    tellPreview({ key: previewed.tapestryKey, row: previewed, counts: cellState(previewed, counts), placement: sitsState(previewed, placement) });
    return () => tellPreview(null);
  }, [previewed, counts, placement, tellPreview]);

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

  const filter = useFilterBox({ view, onView, address: location.key });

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
      if (state === COUNTS.in) return <Parts of={sitsUnderParts(row.placement, WORDS, word)} table="concepts" />;
      if (state === COUNTS.pending) return <span className="explorer-bar explorer-bar-sits" aria-hidden="true" />;
      return WORDS.X40[1];
    };
    const foldCount = (k) => (row) => {
      const state = cellState(row, counts);
      return <FoldedCount which={k} n={state === COUNTS.in ? row.counts[k] : state === COUNTS.pending ? 'pending' : null} none={state !== COUNTS.in || noCounts(row.counts)} />;
    };
    const foldSits = (row) => {
      const state = sitsState(row, placement);
      return state === COUNTS.in || state === COUNTS.pending ? <FoldedSits placement={row.placement}>{sitsCell(row)}</FoldedSits> : <FoldedUnread term={WORDS.X86[4]} words={WORDS.X40[1]} />;
    };
    const choiceLabel = view.choice === 'all'
      ? null
      : fill(WORDS.X87[CHOICES.indexOf(view.choice)], { n: '' }).replace(/\*\*/g, '').trim();
    const keepList = () => saveSnapshot(buildTableListSnapshot({
      table: 'concepts',
      choiceLabel,
      rows,
      view,
      spec,
      mapRow: (r) => ({ rowKey: r.tapestryKey, name: nameOf(r) || WORDS.X84, lines: [nameOf(r) || WORDS.X84], target: { concept: r.tapestryKey } }),
    }));
    const nameCell = (row) => {
      const name = nameOf(row) || <span className="caption">{WORDS.X84}</span>;
      const to = <Link {...link({ concept: row.tapestryKey }, { table: 'concepts', name: nameOf(row) })} onClick={keepList} className="explorer-link">{name}</Link>;
      return typeof row.retired === 'string' ? <>{to} <span className="caption">{WORDS.CH505}</span></> : to;
    };
    return [
      { key: 'name', term: WORDS.X86[0], width: '30%', cell: nameCell },
      ...COUNT_KEYS.map((k, i) => ({ key: k, term: WORDS.X86[i + 1], numeric: true, width: '11%', cell: countCell(k), fold: foldCount(k) })),
      { key: 'sits-under', term: WORDS.X86[4], width: '37%', oneLine: true, cell: sitsCell, fold: foldSits },
    ];
  }, [counts, placement, word, link]);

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
    body = isGraphFailure(namesFailure)
      ? <GraphFailurePanel failure={namesFailure} onTryAgain={readNames} />
      : <FailurePanel title={fill(WORDS.X43, { name: FILLS.concepts })} onTryAgain={readNames} />;
  } else if (names === NAMES.empty) {
    body = <NothingToShow title={WORDS.L16.title} body={canWrite ? WORDS.CH158 : fill(WORDS.L16.body, { graph: FILLS.graph })} />;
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
        threads={conceptThreads}
        filter={filter}
        noun={NOUN}
        rowKey={(row) => row.tapestryKey}
        rowName={(row) => nameOf(row) || WORDS.X84}
        describe={descriptionOf}
        strip={stripShows(rows, counts, placement)
          ? <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.counts })} onTryAgain={tryStrip} />
          : null}
        wide
        folded={folded}
        onMoved={dropSheet}
        address={location.key}
        selectedKey={selectedPreviewKey}
        previewKey={previewKeyOf}
        tableClass="explorer-concepts-table"
        onPreview={(row, opener) => openPreview({ kind: 'concept', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, hasSuperset: row.hasSuperset, row }, opener)}
      />
    );
  }
  const reading = names === NAMES.reading || (names === NAMES.in && !shows && !choiceUnread);

  const newConcept = canWrite && !formOpen;

  return (
    <PageColumns
      head={<GraphHead title={WORDS.X172[0]} lead={WORDS.CP1} leadRef={head} />}
      field={shows && rows.length >= FILTER_FROM ? <FilterBox label={WORDS.X79[0]} box={filter} /> : null}
      controls={shows || newConcept ? (
        <>
          {shows ? <ChoiceList choices={choices} view={view} box={filter} threads={conceptThreads} stacked /> : null}
          {newConcept ? <Button ref={newControl} variant="primary" onClick={() => setFormOpen(true)}>{WORDS.CH2}</Button> : null}
        </>
      ) : null}
    >
      <Card className="explorer-table-card explorer-table-card-woven">
        {formOpen ? <NewConceptForm onReadStatus={onReadStatus} onClose={closeForm} /> : null}
        <p role="status" className="explorer-status body-small">{captionOn && reading ? WORDS.X85[0] : null}</p>
        {body}
      </Card>
    </PageColumns>
  );
}
