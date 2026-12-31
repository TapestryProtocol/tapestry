import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { byName, moreWords, cellCheck, markRank, markCounts, stripLine } from '@tapestry/explorerConcept';
import { canChange } from '@tapestry/explorerChange';
import { opensNothing, valueText } from '@tapestry/explorerNonWord';
import { markThreads } from '@tapestry/threads';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import MarkCell from './MarkCell';
import MoreList from './MoreList';
import NewElementForm from './NewElementForm';
import NothingToShow from './NothingToShow';
import Parts from './Parts';
import TabHead from './TabHead';
import { useTrailLinks } from './useTrail';
import { buildTableListSnapshot, usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { FAILED, IN, useReadAll } from './readAll';
import useMarks, { CHECKING, NONE } from './useMarks';
import useTableView from './useTableView';

/**
 * A concept's "Elements" tab (tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decisions 6 and 8): every
 * element the concept reaches, once, whoever wrote it, with the sets each sits in directly. The read follows its
 * cursor to the end; the table shows once every page is in, and then runs story 2's rules through ExplorerTable, with
 * no description. While it reads, X85 over still skeleton rows; a failed read shows X43 with "Try again", which repeats
 * that read alone; a concept with no elements shows X107 and X108 in the table's place. Each element's name opens its
 * word page, seen from this concept (ADR tapestry-explorer-read/0005 Decision 6).
 *
 * The marks (tapestry-explorer-read #7; ADR tapestry-explorer-read/0007 Decision 4). Under the caption CP3, a third
 * column holds each element's mark against the concept's JSON Schema (MarkCell), which useMarks works out once the
 * rows show. The choices are X103's four, each count over every element; the marks column sorts by markRank, its
 * button reading X243. While the marks arrive, the cells read "Checking…", the status region X111 for the rows on
 * screen whose marks have not arrived, "Checked {m} of {n}" follows the choices, and the three mark choices and the
 * marks sort cannot be used yet, each described by X105 in one visually hidden element. A mark choice or the marks sort
 * in the address is held until every mark is in: the rows keep name order under X77; then a mark choice whose count
 * is 0 opens "All". If the marks fail, the rows stay, the strip (X36, then X37 or X38, and "Try again") stands over
 * the table, the mark choices cannot be used, the marks sort can, and a mark choice in the address settles to "all".
 * A concept with no JSON Schema shows X110 in CP3's place, with no marks column, no choice row and no strip, and the
 * address settles away from a mark choice and the marks sort.
 *
 * Making a new element (tapestry-explorer-change #4; ADR tapestry-explorer-change/0004 Decision 2). For a reader the
 * operations let write (canChange: the owner and an admin), the card's head holds "New element" (CH1) at its right end.
 * Pressed, the form (NewElementForm) opens at the top of the card, above the table, and the control hides until it
 * closes; focus then returns to it, and when an element was made the table reads the graph again. An empty concept reads
 * CH63 in X108's place for that reader; any other reader keeps X108.
 *
 * After a delete (tapestry-explorer-change #7; ADR tapestry-explorer-change/0007 Decision 6) the Explorer opens this
 * tab with { focus: 'elements-head' } in the location's state: the card's head takes focus once, when it mounts.
 *
 * After a concept is made (tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decision 8) the Explorer
 * opens this tab with { focus: 'new-element' }: "New element" takes focus once for that location, for a reader who sees it.
 *
 * The threads beside the rows follow the marks (story tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013):
 * the first is over a row that reads "Passes", the second over one that reads "Fails".
 *
 * A value node among the elements (story node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decision 8) shows its
 * value as its name, with no link and no "Preview" unless its value is a UUID. Nothing checks it: its key is never asked
 * for, and its cell reads "No mark" (X39). With no other element, one request for the concept's own key says whether the
 * concept has a JSON Schema, so X110 shows as for any concept with none; nothing reads "Checking…" meanwhile.
 */

const LIST = '/api/tapestry/graph/list-elements';
const VIEW = { choices: ['all', 'passes', 'fails', 'unchecked'], sorts: ['name', 'sets', 'marks'] };
const NOUN = { one: WORDS.W6[2], many: WORDS.X94[2], thing: FILLS.elementThing, things: FILLS.elementThings };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : valueText(row));
const setNames = (row) => (Array.isArray(row.sets) ? row.sets.map((s) => s.name) : []);
const keyOf = (row) => row.tapestryKey;
const noDescription = () => null;
const countText = (n) => n.toLocaleString('en-US');
const plainText = (list) => list.map((p) => p.text).join('');

export default function ElementsTable() {
  const { concept, onReadStatus, role, onCounts } = useOutletContext();
  // Only graph create-atoms makes the elements of atom and tapestry value, so no reader makes one here.
  const canWrite = canChange('owner-and-admins', role) && !concept.atomsOnly;
  // A retired concept takes nothing new (ADR fibercode-v2/0013).
  const canMake = canWrite && !concept.retired;
  const location = useLocation();
  // A relationship's form sends a reader here to declare a type with { open: 'new-element' } in the location's state,
  // and the form of a new element opens at once for a reader who may write (story tapestry-explorer-change #8; ADR
  // tapestry-explorer-change/0008 Decision 4). It opens once: the state is then taken off the history entry in place, so
  // Back to this entry or a reload does not open the form again (review 1, NB7).
  const [formOpen, setFormOpen] = useState(() => canMake && !!location.state && location.state.open === 'new-element');
  const navigate = useNavigate();
  useEffect(() => {
    if (!location.state || location.state.open !== 'new-element') return;
    const { open, ...kept } = location.state;
    navigate(`${location.pathname}${location.search}${location.hash || ''}`, { replace: true, state: Object.keys(kept).length ? kept : null });
    // Once, on the state the tab was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [focusBack, setFocusBack] = useState(false);
  const newControl = useRef(null);
  const head = useRef(null);
  const focusHead = !!location.state && location.state.focus === 'elements-head';
  const headFocused = useRef(false);
  useEffect(() => {
    if (!focusHead || headFocused.current || !head.current) return;
    headFocused.current = true;
    head.current.focus();
  }, [focusHead]);
  const focusNew = canMake && !!location.state && location.state.focus === 'new-element';
  const newFocusedFor = useRef(null);
  useEffect(() => {
    if (!focusNew || newFocusedFor.current === location.key || !newControl.current) return;
    newFocusedFor.current = location.key;
    newControl.current.focus();
  }, [focusNew, location.key]);
  const { link } = useTrailLinks();
  const { saveSnapshot, openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const name = concept.name || WORDS.X84;
  const read = useReadAll(LIST, { concept: concept.key, sets: 'true', pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  useEffect(() => { if (read.state === IN) onCounts({ elements: read.rows.length }); }, [read.state, read.rows.length, onCounts]);
  const rows = useMemo(() => byName(read.rows), [read.rows]);
  const shows = read.state === IN && rows.length > 0;
  // check-elements takes the keys of words, so a value node's is left out: one would fail its whole request. With value
  // nodes alone, the concept's own key is asked for: its answer still says whether the concept has a JSON Schema.
  const keys = useMemo(() => rows.filter((row) => valueText(row) === null).map(keyOf), [rows]);
  const unasked = shows && !keys.length;
  const marks = useMarks(concept.key, unasked ? [concept.key] : keys, onReadStatus);
  const checking = marks.state === CHECKING && !unasked;
  const failed = marks.state === FAILED;
  const none = marks.state === NONE;
  // Each row's mark, from the check its cell shows.
  const markOfKey = useMemo(() => {
    const out = new Map();
    for (const [k, entry] of marks.marks) {
      const check = entry && entry.element === true ? cellCheck(entry.checks, concept.key) : null;
      if (check) out.set(k, check.outcome);
    }
    return out;
  }, [marks.marks, concept.key]);
  const counts = useMemo(() => markCounts(rows, markOfKey), [rows, markOfKey]);
  const allIn = marks.state === IN || unasked;

  // After a failure a mark choice settles to "all", and so does one whose count turns out 0 once every mark is in (ADR
  // 0002 Decision 5, ADR 0007 Amendment 3); with no JSON Schema the marks sort settles to the name too.
  const settle = useCallback((v) => {
    const mark = v.choice !== VIEW.choices[0];
    const choice = mark && (none || failed || (allIn && counts[v.choice] === 0)) ? VIEW.choices[0] : v.choice;
    const away = none && v.sort === 'marks';
    if (choice === v.choice && !away) return v;
    return { ...v, choice, ...(away ? { sort: VIEW.sorts[0], dir: 'asc' } : {}) };
  }, [none, failed, allIn, counts]);
  const { view, onView, address } = useTableView(VIEW, shows, settle);

  // The keys of the rows on screen: the next marks request starts from them, and X111 counts those still waiting.
  const [onScreen, setOnScreen] = useState([]);
  const { onShown: marksShown } = marks;
  const onShown = useCallback((shown) => {
    const ks = shown.filter((row) => valueText(row) === null).map(keyOf);
    setOnScreen(ks);
    marksShown(ks);
  }, [marksShown]);
  const waiting = checking ? onScreen.filter((k) => !marks.marks.has(k)).length : 0;
  // The one description of every control that cannot be used yet (Q2: screen readers only).
  const describedBy = useId();
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const spec = useMemo(() => ({
    name: nameOf,
    choice: (row) => markOfKey.get(row.tapestryKey) || null,
    columns: {
      name: { kind: 'text', value: nameOf },
      sets: { kind: 'text', value: (row) => moreWords(setNames(row), WORDS) },
      // While the marks arrive the column waits, so a marks sort in the address keeps the rows in name order.
      marks: { kind: 'number', value: (row) => (checking ? null : markRank(markOfKey.get(row.tapestryKey))), waiting: checking },
    },
  }), [markOfKey, checking]);
  const columns = useMemo(() => {
    const choiceLabel = { all: null, passes: WORDS.W3[0], fails: WORDS.W3[1], unchecked: WORDS.W3[2] }[view.choice] || null;
    const keepList = () => saveSnapshot(buildTableListSnapshot({
      table: 'elements',
      conceptKey: concept.key,
      conceptName: name,
      choiceLabel,
      rows,
      view,
      spec,
      mapRow: (r) => ({ rowKey: r.tapestryKey, name: nameOf(r) || WORDS.X84, lines: [nameOf(r) || WORDS.X84], target: opensNothing(r) ? null : { node: r.tapestryKey, from: concept.key }, from: concept.key }),
    }));
    const heading = parts(WORDS.X102[2], { concept: name });
    const setsCell = (row) => <MoreList items={(Array.isArray(row.sets) ? row.sets : []).map((s) => ({ name: s.name, linkProps: s.tapestryKey ? link({ node: s.tapestryKey }, { table: 'elements', name: s.name }) : null }))} />;
    return [
      {
        key: 'name',
        term: WORDS.X102[0],
        width: none ? '45%' : '35%',
        cell: (row) => (opensNothing(row) ? nameOf(row) : (
          <Link {...link({ node: row.tapestryKey, from: concept.key }, { table: 'elements', name: nameOf(row) })} onClick={keepList} className="explorer-link">
            {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
          </Link>
        )),
      },
      {
        key: 'sets',
        term: WORDS.X102[1],
        width: none ? '55%' : '25%',
        control: (row) => setNames(row).length > 2,
        cell: setsCell,
        fold: (row) => <FoldedNamed term={WORDS.X102[1]}>{setsCell(row)}</FoldedNamed>,
        foldLine: true,
      },
      ...(none ? [] : [{
        key: 'marks',
        term: plainText(heading),
        label: <Parts of={heading} />,
        width: '40%',
        sortWords: WORDS.X243,
        sortOff: checking,
        describedBy,
        foldLine: true,
        cell: (row) => (
          <MarkCell entry={marks.marks.get(row.tapestryKey) || null} answered={valueText(row) !== null || marks.marks.has(row.tapestryKey)} checking={checking} conceptKey={concept.key} />
        ),
      }]),
    ];
  }, [concept.key, name, none, checking, describedBy, marks.marks, link]);

  const off = checking || failed;
  const choices = none ? null : [
    { key: 'all', template: WORDS.X103[0], count: rows.length },
    ...['passes', 'fails', 'unchecked'].map((k, i) => ({ key: k, template: WORDS.X103[i + 1], count: off ? null : counts[k], off, describedBy })),
  ];
  const note = checking ? <span className="body-small">{fill(WORDS.X104[1], { m: countText(marks.arrived), n: countText(marks.total) })}</span> : null;
  let strip = null;
  if (failed) {
    const second = stripLine(marks.total, marks.total - marks.arrived);
    const words = second.id === 'X37' ? WORDS.X37 : fill(WORDS.X38, { m: countText(second.fills.m), n: countText(second.fills.n) });
    const title = <><span className="explorer-strip-line explorer-failure-title">{WORDS.X36}</span> <span className="explorer-strip-line">{words}</span></>;
    strip = <FailurePanel strip title={title} onTryAgain={marks.retry} />;
  }

  // Focus returns to "New element" once the form has closed.
  useEffect(() => {
    if (focusBack && !formOpen && newControl.current) { newControl.current.focus(); setFocusBack(false); }
  }, [focusBack, formOpen]);
  const closeForm = useCallback(({ made } = {}) => {
    setFormOpen(false);
    setFocusBack(true);
    if (made) read.retry();
  }, [read.retry]);

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.elementsOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else if (!rows.length) {
    body = <NothingToShow title={WORDS.X107} body={<Parts of={parts(canMake ? WORDS.CH63 : WORDS.X108, { concept: name })} />} />;
  } else {
    body = (
      <ExplorerTable
        label={WORDS.X177[1]}
        rows={rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        rowThreads={(shown) => markThreads(shown.map((row) => markOfKey.get(row.tapestryKey)))}
        folded={folded}
        onMoved={dropSheet}
        choices={choices}
        choicesNote={note}
        holdChoice={checking && view.choice !== VIEW.choices[0]}
        onShown={onShown}
        strip={strip}
        filterLabel={WORDS.X79[2]}
        noun={NOUN}
        rowKey={keyOf}
        rowName={(row) => nameOf(row) || WORDS.X84}
        describe={noDescription}
        address={address}
        selectedKey={selectedPreviewKey}
        previewKey={(row) => `node:${row.tapestryKey}`}
        canPreview={(row) => !opensNothing(row)}
        onPreview={(row, opener) => openPreview({ kind: 'word', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, fromConceptKey: concept.key, fromConceptName: name, row }, opener)}
      />
    );
  }

  let status = null;
  if (captionOn && read.state !== IN && read.state !== FAILED) status = <Parts of={parts(WORDS.X85[2], { concept: name })} />;
  else if (waiting) status = fill(WORDS.X111, { n: countText(waiting) });

  return (
    <Card className="explorer-table-card">
      <TabHead headRef={head} title={WORDS.X177[1]} lead={<Parts of={parts(none ? WORDS.X110 : WORDS.CP3, { concept: name })} />}>
        {canMake && !formOpen ? <Button ref={newControl} variant="primary" onClick={() => setFormOpen(true)}>{WORDS.CH1}</Button> : null}
      </TabHead>
      {formOpen ? <NewElementForm concept={{ key: concept.key, name: concept.name }} onReadStatus={onReadStatus} onClose={closeForm} /> : null}
      <p role="status" className="explorer-status body-small">{status}</p>
      {shows && off && <span id={describedBy} className="explorer-sr-only" hidden>{WORDS.X105}</span>}
      {body}
    </Card>
  );
}
