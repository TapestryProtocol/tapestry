import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { isNonWordKind, opensNothing } from '@tapestry/explorerNonWord';
import {
  PAGE, FILTER_PAUSE, LABELS, SPEC, requestOf, pagedOf, labelsTail, kindWords, shownName, nameCaption, labelTags,
  conceptsCell, settleLabels, overOf, labelOff,
} from '@tapestry/explorerNodes';
import { markCountsOf, markOfEntry, markPage, nodeCell, stitchPage } from '@tapestry/explorerNodeMarks';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { markThreads } from '@tapestry/threads';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import ExplorerTable, { ChoiceButton } from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import GraphFailurePanel from './GraphFailurePanel';
import MarkCell from './MarkCell';
import MoreList from './MoreList';
import NothingToShow from './NothingToShow';
import Skeleton from './Skeleton';
import SquareTag from './SquareTag';
import { IN, READING, readPageResult, useReadOne } from './readAll';
import useNodeMarks from './useNodeMarks';
import useTableView from './useTableView';
import { useTrailLinks } from './useTrail';
import { usePanels } from './PanelsContext';

/**
 * The Nodes table: every node of the whole graph, seen from everyone's point of view, one page at a time (story
 * tapestry-explorer-nodes/1; ADR tapestry-explorer-nodes/0001 Decision 7).
 *
 * Two reads. graph list-labels gives each label's count once, for the twelve label buttons. graph list-nodes gives the
 * page the view asks for, built by requestOf: a label press, a sort and a page change ask at once, and a filter
 * FILTER_PAUSE after its last keystroke. Leaving a view drops the answer of its read, so an older answer never replaces
 * a newer one. While a read runs after rows show, the rows stay and ExplorerTable reads X77; a failed read keeps them
 * under the strip X35, whose "Try again" repeats that read. A first read shows the skeleton under X85, or X43 when it
 * fails. A graph with no node shows L17. A 401 or a 403 from either read goes to the gate.
 *
 * The first thread is over a word that reads "Passes", the second over one that reads "Fails" (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 *
 * The view lives in the address (useTableView), with the pressed labels. Once the counts are in, a pressed label whose
 * count is 0 leaves the address. An answer for a page past the end names the last page, which the address then takes.
 *
 * A graph too large to list at once (Amendment 3). When list-labels' counts are stored counts, X246 stands under the
 * buttons, and a button whose count is above the bound cannot be pressed unless it is pressed. When the answer on screen
 * says listed false, X244 (no label pressed) or X245 (labels pressed) stands where the filter box, the total line, the
 * table and the pager would; a read from that state shows the skeleton under X85, and a failure there X43's panel.
 *
 * The marks (story tapestry-explorer-validation/1; ADR tapestry-explorer-validation/0001 Decision 4, Amendment 1). A
 * fifth column, VN1, holds each word's mark from useNodeMarks' entries (explorerNodeMarks.js's nodeCell), worked out for
 * the page in view on every visit. VN2 in the card's head checks every word, with X104's progress beside it; once every
 * word is checked X103's four choices stand there too, and the marks column sorts as `marks`. The rows come from one of
 * three sources: the server (today's read, held to name order while a mark view waits for the check), the marks held in
 * the page for a mark choice (markPage, its {n} the list-nodes count for the labels, read with limit=1 when no answer on
 * screen gives it), or, under "All" with the marks sort, the words by mark stitched to list-nodes' words=false read
 * (stitchPage). "All" counts every node: the answer on screen when it was read with no labels, else one more read with
 * limit=1 and no labels (Decision 4). A failed count read shows X35 with "Try again", as a failed tail read does. An
 * address naming a mark choice or the marks sort starts the check on mount; a failed check settles the view to "All"
 * and away from the marks sort, and once every word is checked a mark choice whose count is 0 opens "All", the sort
 * kept (ADR tapestry-explorer-read/0002 Decision 5). Its strips: X36 with X37 (the page in view, or every word when no
 * listed word has a mark), or with VN3 (every word).
 */

const LIST = '/api/tapestry/graph/list-nodes';
const COUNTS = '/api/tapestry/graph/list-labels';
const NOUN = { one: WORDS.L20[3], many: WORDS.L20[2], thing: FILLS.nodeThing, things: FILLS.nodeThings };
const MARK_CHOICES = ['passes', 'fails', 'unchecked'];

const countText = (n) => n.toLocaleString('en-US');
const descriptionOf = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);
const labelsIn = (view) => (view && Array.isArray(view.labels) ? view.labels : []);
const sameLabels = (a, b) => a.length === b.length && a.every((l, i) => l === b[i]);
/** A view that names a mark choice or the marks sort. */
const markView = (view) => view.choice !== 'all' || view.sort === 'marks';
/** The stitched page's tail read: list-nodes with words=false, name A to Z, the view's labels and filter, the tail's
 *  offset and limit (ADR tapestry-explorer-validation/0001 Decision 4, "Stitched"). */
function tailRequest(view, tail) {
  const q = requestOf(view, { held: true, words: false });
  q.set('offset', String(tail.offset));
  q.set('limit', String(tail.limit));
  return q.toString();
}
/** A tail read with its offset and limit left out: what tail reads for one view share. */
function tailBase(key) {
  const q = new URLSearchParams(key);
  q.delete('offset');
  q.delete('limit');
  return q.toString();
}
/** A count read: how many nodes carry `labels`, with limit=1 and no filter (Amendment 1, point 6; Decision 4's "All",
 *  with no labels). */
function countRequest(view, labels) {
  const q = requestOf({ ...view, labels, filter: '', page: 1 }, { held: true });
  q.set('limit', '1');
  return q.toString();
}
/**
 * A count read for `key` (null: none): { total, failed, retry }. `total` is the answer's total, null on a graph too large
 * to list, undefined while it reads; `failed` holds from a failed read until `retry` reads it again.
 */
function useCount(key, onReadStatus) {
  const [got, setGot] = useState(null);
  const [failed, setFailed] = useState(null);
  const have = key !== null && got !== null && got.key === key;
  useEffect(() => {
    if (key === null || have || failed === key) return undefined;
    let live = true;
    (async () => {
      const res = await readPageResult(LIST, new URLSearchParams(key), null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      const data = res.data;
      if (data && data.listed === false) setGot({ key, total: null });
      else if (data && typeof data.total === 'number') setGot({ key, total: data.total });
      else setFailed(key);
    })();
    return () => { live = false; };
  }, [key, have, failed, onReadStatus]);
  const retry = useCallback(() => setFailed(null), []);
  return { total: have ? got.total : undefined, failed: key !== null && failed === key, retry };
}
/** A strip of two lines, X36 then `second`, with "Try again". */
function marksStrip(second, onTryAgain) {
  const title = <><span className="explorer-strip-line explorer-failure-title">{WORDS.X36}</span> <span className="explorer-strip-line">{second}</span></>;
  return <FailurePanel strip title={title} onTryAgain={onTryAgain} />;
}

/**
 * A label button: X170 split at its slots, as ChoiceButton splits a choice's template. The label in mono, then
 * " · {meaning} · ", then the count: a figure, a still bar while the counts read, or nothing when they could not be
 * read. It cannot be pressed while its count reads, when its count is 0, when the counts could not be read, or when its
 * stored count is above the bound, unless it is pressed (labelOff).
 */
function LabelButton({ label, meaning, count, pressed, counted, onPress }) {
  const [lead, rest] = WORDS.X170.split('{label}');
  const [middle, tail] = rest.split('{count}');
  const off = labelOff(count, pressed, counted);
  return (
    <button
      type="button"
      className="explorer-choice body-small"
      aria-pressed={pressed}
      disabled={off}
      onClick={off ? undefined : onPress}
    >
      {lead}
      <code className="mono">{label}</code>
      {fill(middle, { meaning })}
      {typeof count === 'number' && <span className="explorer-choice-count">{countText(count)}</span>}
      {count === 'pending' && <span className="explorer-bar explorer-bar-choice" aria-hidden="true" />}
      {tail}
    </button>
  );
}

/** A row's name: its own, or its worked-out name with X84 as a caption under it, or X84 alone. */
function nameWords(row, to = null) {
  const name = shownName(row);
  const caption = nameCaption(row, WORDS);
  const linked = (label) => (to ? <Link {...to} className="explorer-link">{label}</Link> : label);
  if (name === null) return <span className="caption">{linked(caption)}</span>;
  if (caption === null) return linked(name);
  return (
    <span className="explorer-worked-name">
      <span>{linked(name)}</span>
      <span className="caption explorer-under-name">{caption}</span>
    </span>
  );
}

export default function NodesTable({ onReadStatus, onGraphFailure }) {
  const { link } = useTrailLinks();
  const { openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const labelsRead = useReadOne(COUNTS, { pov: 'everyone' }, (data) => (Array.isArray(data.labels)
    ? { labels: data.labels, bound: data.bound, stored: data.stored === true }
    : null), onReadStatus);
  const counts = labelsRead.state === IN ? labelsRead.value.labels : null;
  // The bound and whether the counts are stored counts, for the buttons' rule and X246 (Amendment 3).
  const counted = labelsRead.state === IN ? { bound: labelsRead.value.bound, stored: labelsRead.value.stored } : null;

  // The marks of the visit (ADR tapestry-explorer-validation/0001 Decision 4), and where a view's rows come from: the
  // marks held in the page for a mark choice, the words by mark and the tail for the marks sort under "All", else the
  // server. Until every word is checked, a mark view is read from the server in name order (held).
  const marks = useNodeMarks(onReadStatus);
  const full = marks.state;
  const sourceOf = (v) => (full !== 'in' ? 'server' : v.choice !== 'all' ? 'marks' : v.sort === 'marks' ? 'stitched' : 'server');
  const heldOf = (v) => full !== 'in' && markView(v);
  const serverRequest = (v) => requestOf(v, heldOf(v) ? { held: true } : undefined).toString();

  // The last answer shown: { answer, asked, key, view }. `asked` is the request sent, `key` the same request with the
  // offset the answer holds, and `view` the view it was read for, on the page it holds.
  const [shown, setShown] = useState(null);
  const shownKey = useRef(null);
  // The request whose read failed, until the next read starts.
  const [failed, setFailed] = useState(null);
  const [listFailure, setListFailure] = useState(null);
  const [run, setRun] = useState(0);
  // The stitched page's last tail answer, { base, key, answer }, and the tail read that failed.
  const [tailShown, setTailShown] = useState(null);
  const [tailFailed, setTailFailed] = useState(null);
  const [tailRun, setTailRun] = useState(0);

  const markCounts = full === 'in' ? markCountsOf(marks.entries) : null;
  const tailOf = (v) => {
    const base = tailBase(tailRequest(v, { offset: 0, limit: 1 }));
    return tailShown && tailShown.base === base ? tailShown : null;
  };
  // A page past the end names the last page, which the address then takes; a failed check of every word settles the
  // view to "All" and away from the marks sort; once every word is checked, a mark choice whose count is 0 opens "All".
  const settle = (v) => {
    let s = settleLabels(v, counts);
    if (full === 'failed' && markView(s)) s = s.sort === 'marks' ? { ...s, choice: 'all', sort: 'name', dir: 'asc' } : { ...s, choice: 'all' };
    if (markCounts && s.choice !== 'all' && markCounts[s.choice] === 0) s = { ...s, choice: 'all' };
    const source = sourceOf(s);
    let page = null;
    if (source === 'server') {
      if (shown && shown.asked === serverRequest(s)) page = shown.view.page;
    } else if (source === 'marks') {
      page = markPage(marks.entries, s, null).offset / PAGE + 1;
    } else {
      const t = tailOf(s);
      const st = t ? stitchPage(s, marks.entries, t.answer) : null;
      if (st && st.paged && t.key === tailRequest(s, st.tail)) page = st.paged.offset / PAGE + 1;
    }
    return page !== null && page !== s.page ? { ...s, page } : s;
  };
  const { view, onView, address } = useTableView(SPEC, shown !== null, settle);
  const source = sourceOf(view);
  const held = heldOf(view);

  // An address that names a mark choice or the marks sort starts the check of every word on mount.
  const opening = useRef(view);
  const startAll = marks.checkAll;
  useEffect(() => {
    if (markView(opening.current)) startAll();
  }, [startAll]);

  // The filter the reads take: the address's at first, then each new one FILTER_PAUSE after it last changed.
  const [readFilter, setReadFilter] = useState(view.filter);
  const pending = view.filter !== readFilter;
  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => setReadFilter(view.filter), FILTER_PAUSE);
    return () => clearTimeout(timer);
  }, [pending, view.filter]);

  const key = source !== 'server' || pending ? null : serverRequest(view);
  const asking = useRef(view);
  asking.current = view;
  useEffect(() => {
    if (key === null) return undefined;
    setFailed(null);
    setListFailure(null);
    if (key === shownKey.current) return undefined;
    const asked = asking.current;
    let live = true;
    (async () => {
      const res = await readPageResult(LIST, new URLSearchParams(key), null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      const data = res.data;
      if (!data || !Array.isArray(data.nodes) || typeof data.offset !== 'number') {
        setListFailure(res.failure || null);
        setFailed(key);
        return;
      }
      setListFailure(null);
      const kept = new URLSearchParams(key);
      kept.set('offset', String(data.offset));
      shownKey.current = kept.toString();
      setShown({ answer: data, asked: key, key: kept.toString(), view: { ...asked, page: data.offset / PAGE + 1 } });
    })();
    return () => { live = false; };
  }, [key, run, onReadStatus]);
  const retry = useCallback(() => {
    setFailed(null);
    setListFailure(null);
    setRun((n) => n + 1);
  }, []);

  // The stitched page: the words by mark, then the rows of the tail read stitchPage asks for. A tail answer for the same
  // labels and filter clamps a page past the end; the page shows once the very tail it asks for is in.
  const stitchView = source === 'stitched' && !pending ? view : null;
  const tailNow = stitchView ? tailOf(stitchView) : null;
  const stitched = stitchView ? stitchPage(stitchView, marks.entries, tailNow ? tailNow.answer : null) : null;
  const tailKey = stitched ? tailRequest(stitchView, stitched.tail) : null;
  const stitchedPage = stitched && tailNow && tailNow.key === tailKey ? stitched.paged : null;
  const tailShownKey = useRef(null);
  useEffect(() => {
    if (tailKey === null) return undefined;
    setTailFailed(null);
    if (tailKey === tailShownKey.current) return undefined;
    let live = true;
    (async () => {
      const res = await readPageResult(LIST, new URLSearchParams(tailKey), null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      const data = res.data;
      if (!data || !Array.isArray(data.nodes) || typeof data.offset !== 'number') { setTailFailed(tailKey); return; }
      tailShownKey.current = tailKey;
      setTailShown({ base: tailBase(tailKey), key: tailKey, answer: data });
    })();
    return () => { live = false; };
  }, [tailKey, tailRun, onReadStatus]);
  const retryTail = useCallback(() => {
    setTailFailed(null);
    setTailRun((n) => n + 1);
  }, []);

  // How many nodes carry the view's labels ({n} of a mark choice's total line), and how many nodes there are ("All"): the
  // total of the server answer on screen when it was read for those labels, else a count read. With no label pressed the
  // two are one read, held by everyRead, whose key does not change as labels are pressed or lifted: so lifting the last
  // label reads nothing again (review round 2, R2-N2). On a graph too large to list, none (null).
  const labels = labelsIn(view);
  const totalOn = (want) => (shown && sameLabels(labelsIn(shown.view), want) ? (shown.answer.listed === false ? null : shown.answer.total) : undefined);
  const nKey = source === 'marks' && totalOn(labels) === undefined ? countRequest(view, labels) : null;
  const everyKey = full === 'in' && totalOn([]) === undefined ? countRequest(view, []) : null;
  const oneRead = nKey !== null && nKey === everyKey;
  const nRead = useCount(oneRead ? null : nKey, onReadStatus);
  const everyRead = useCount(everyKey, onReadStatus);
  const countOr = (shownTotal, read) => {
    const t = shownTotal === undefined ? read.total : shownTotal;
    return typeof t === 'number' ? t : null;
  };
  const nTotal = countOr(totalOn(labels), oneRead ? everyRead : nRead);
  const all = countOr(totalOn([]), everyRead);
  // While the read behind "All" runs, a skeleton bar stands in its count's place; a count that could not be read, or a
  // graph too large to list, shows none (design guide line 805; review round 3, R3-N1).
  const allReading = everyKey !== null && everyRead.total === undefined && !everyRead.failed;
  const countFailed = nRead.failed || everyRead.failed;
  const retryN = nRead.retry;
  const retryEvery = everyRead.retry;
  const retryCount = useCallback(() => { retryN(); retryEvery(); }, [retryN, retryEvery]);

  const failedNow = key !== null && failed === key;
  const tailFailedNow = tailKey !== null && tailFailed === tailKey;
  const reading = source === 'server' && (pending || (key !== null && !failedNow && (!shown || key !== shown.key)));
  // The answer on screen holds too many nodes to list (Amendment 3): X244 or X245 in the table's place.
  const over = source === 'server' && shown ? overOf(shown.answer, shown.view, WORDS) : null;
  // A read from that state, or its failure, shows as a first read does.
  const firstRead = source === 'server' && (!shown || (over !== null && (reading || failedNow)));
  const initialGraphFail = firstRead && failedNow && isGraphFailure(listFailure) ? listFailure : null;
  useEffect(() => {
    if (onGraphFailure) onGraphFailure(initialGraphFail);
  }, [initialGraphFail, onGraphFailure]);
  const wordKey = shown ? shown.answer.wordKey : null;

  // The page on screen: { rows, paged, labels }. A mark view's page shows at once; while the stitched page waits for its
  // tail, the rows last shown stay under X77.
  const lastScreen = useRef(null);
  let screen = null;
  if (source === 'server') {
    if (shown && !over) {
      screen = { rows: shown.answer.nodes, paged: pagedOf(shown.answer, view, reading, shown.view), labels: labelsIn(shown.view) };
      if (!reading) lastScreen.current = { rows: shown.answer.nodes, answer: shown.answer, view: shown.view };
    }
  } else {
    const page = source === 'marks' ? markPage(marks.entries, view, nTotal) : stitchedPage;
    if (page) {
      screen = { rows: page.rows, paged: pagedOf(page, view, false, view), labels };
      lastScreen.current = { rows: page.rows, answer: page, view };
    } else if (lastScreen.current) {
      const last = lastScreen.current;
      screen = { rows: last.rows, paged: pagedOf(last.answer, view, !tailFailedNow, last.view), labels: labelsIn(last.view) };
    }
  }

  // The caption's status region stands in the card from its first render and takes X85 a render later, so a screen
  // reader hears it when the table opens.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const countOf = (label) => {
    if (labelsRead.state === READING) return 'pending';
    if (!counts) return null;
    const hit = counts.find((c) => c.label === label);
    return hit ? hit.count : 0;
  };
  // A press turns a label on or off and goes to page 1; the labels keep the order of the twelve.
  const pressLabel = (label) => {
    const on = view.labels.includes(label);
    onView({ ...view, labels: SPEC.labels.filter((l) => (l === label ? !on : view.labels.includes(l))), page: 1 });
  };

  const markShown = marks.onShown;
  const onShown = useCallback((rows) => markShown(rows.filter((row) => row.kind === 'word').map((row) => row.tapestryKey)), [markShown]);
  const entries = marks.entries;
  const missed = marks.missed;
  const columns = useMemo(() => {
    const conceptNames = (row) => (row.kind === 'word' ? conceptsCell(row.concepts, wordKey).map((c) => c.name) : []);
    return [
      {
        key: 'name',
        term: WORDS.X168[0],
        width: '28%',
        // A value whose key is no UUID opens nothing, so it stands as plain text (ADR node-reduction-verdict/0002 Decision 8).
        cell: (row) => ((row.kind === 'word' || isNonWordKind(row.kind)) && !opensNothing(row)
          ? nameWords(row, link({ node: row.tapestryKey }, { route: false, name: row.name || row.workedOutName }))
          : nameWords(row)),
      },
      {
        key: 'kind',
        term: WORDS.X168[1],
        width: '12%',
        sortable: false,
        cell: (row) => kindWords(row.kind, WORDS),
        fold: (row) => <FoldedNamed term={WORDS.X168[1]}>{kindWords(row.kind, WORDS)}</FoldedNamed>,
      },
      {
        key: 'labels',
        term: WORDS.X168[2],
        width: '20%',
        foldLine: true,
        cell: (row) => <span className="explorer-square-tags">{labelTags(row.labels).map((l) => <SquareTag key={l}>{l}</SquareTag>)}</span>,
        fold: (row) => {
          const tags = labelTags(row.labels);
          return tags.length ? <FoldedNamed term={WORDS.X168[2]}><span className="explorer-square-tags">{tags.map((l) => <SquareTag key={l}>{l}</SquareTag>)}</span></FoldedNamed> : null;
        },
      },
      {
        key: 'concepts',
        term: WORDS.X168[3],
        width: '16%',
        sortable: false,
        foldLine: true,
        control: (row) => conceptNames(row).length > 2,
        cell: (row) => (row.kind === 'word' ? <MoreList names={conceptNames(row)} /> : null),
        fold: (row) => (row.kind === 'word' && conceptNames(row).length ? <FoldedNamed term={WORDS.X168[3]}><MoreList names={conceptNames(row)} /></FoldedNamed> : null),
      },
      {
        key: 'marks',
        term: WORDS.VN1,
        width: '24%',
        sortable: full === 'in',
        sortWords: WORDS.X243,
        foldLine: true,
        // A word whose entry holds no check has no validation node: its cell is empty (Decision 6). A word with no entry
        // reads "Checking..." until its mark arrives, "No mark" once its request failed (NB4).
        cell: (row) => {
          if (row.kind !== 'word') return null;
          const entry = entries.get(row.tapestryKey);
          if (entry && entry.word === true && Array.isArray(entry.checks) && entry.checks.length === 0) return null;
          const answered = entries.has(row.tapestryKey);
          return <MarkCell answered={answered} checking={!missed.has(row.tapestryKey)} cell={answered ? nodeCell(entry, WORDS) : null} />;
        },
      },
    ];
  }, [wordKey, link, full, entries, missed]);

  // The head's second row: VN2, then X104's progress while every word is checked, then X103's four choices once they are.
  const checking = full === 'checking';
  const choices = markCounts ? [
    { key: 'all', template: WORDS.X103[0], count: allReading ? 'pending' : all, pressable: true },
    ...MARK_CHOICES.map((k, i) => ({ key: k, template: WORDS.X103[i + 1], count: markCounts[k] })),
  ] : null;
  const progress = marks.total === null ? WORDS.X104[0] : fill(WORDS.X104[1], { m: countText(marks.arrived), n: countText(marks.total) });

  const buttons = (
    <>
      <div className="explorer-filter-row">
        <span className="explorer-choices explorer-several">
          {LABELS.map(({ label, meaning }) => (
            <LabelButton
              key={label}
              label={label}
              meaning={meaning}
              count={countOf(label)}
              pressed={view.labels.includes(label)}
              counted={counted}
              onPress={() => pressLabel(label)}
            />
          ))}
        </span>
      </div>
      {counted && counted.stored && <p className="caption explorer-choices-caption">{WORDS.X246}</p>}
      <div className="explorer-filter-row">
        <Button variant="secondary" aria-disabled={checking || undefined} onClick={checking ? undefined : marks.checkAll}>{WORDS.VN2}</Button>
        {checking && <span className="body-small">{progress}</span>}
        {choices && (
          <span className="explorer-choices">
            {choices.map((c) => (
              <ChoiceButton key={c.key} choice={c} pressed={view.choice === c.key} onPress={() => onView({ ...view, choice: c.key, page: 1 })} />
            ))}
          </span>
        )}
      </div>
    </>
  );

  // The strips over the table: the failed read of the rows, the tail or a count (X35), the page in view's marks (X36, X37)
  // and every word's (X36, VN3: {m} the listed words with no mark, {n} the listed words; X37 when no total came or no
  // listed word has a mark, as the Elements table's stripLine).
  let markStrip = null;
  if (full === 'failed') {
    const n = marks.total === null ? marks.arrived : marks.total;
    const none = marks.total === null || marks.arrived === 0;
    markStrip = marksStrip(none ? WORDS.X37 : fill(WORDS.VN3, { m: countText(Math.max(0, n - marks.arrived)), n: countText(n) }), marks.retry);
  } else if (marks.pageFailed) {
    markStrip = marksStrip(WORDS.X37, marks.retryPage);
  }
  const readStrip = (failedNow && <FailurePanel strip title={WORDS.X35} onTryAgain={retry} />)
    || (tailFailedNow && <FailurePanel strip title={WORDS.X35} onTryAgain={retryTail} />)
    || (countFailed && <FailurePanel strip title={WORDS.X35} onTryAgain={retryCount} />) || null;
  const strip = readStrip || markStrip ? <>{readStrip}{markStrip}</> : null;

  let body;
  if (firstRead) {
    if (failedNow) {
      body = isGraphFailure(listFailure)
        ? <GraphFailurePanel failure={listFailure} onTryAgain={retry} />
        : <FailurePanel title={fill(WORDS.X43, { name: FILLS.theNodes })} onTryAgain={retry} />;
    } else {
      body = <Skeleton />;
    }
  } else if (over) {
    body = (
      <>
        {buttons}
        {strip}
        <NothingToShow title={over.title} body={over.body} />
      </>
    );
  } else if (source === 'server' && shown.answer.total === 0 && shown.view.labels.length === 0) {
    body = <NothingToShow title={WORDS.L17[0]} body={fill(WORDS.L17[1], { graph: FILLS.graph })} />;
  } else if (!screen) {
    body = (
      <>
        {buttons}
        {strip}
        <Skeleton />
      </>
    );
  } else {
    body = (
      <>
        {buttons}
        <ExplorerTable
          rows={screen.rows}
          view={view}
          onView={onView}
          spec={SPEC}
          columns={columns}
          rowThreads={(shownRows) => markThreads(shownRows.map((row) => (row.kind === 'word' ? markOfEntry(entries.get(row.tapestryKey)) : null)))}
          filterLabel={WORDS.X79[1]}
          noun={NOUN}
          rowKey={(row) => row.tapestryKey}
          rowName={(row) => shownName(row) || WORDS.X84}
          describe={descriptionOf}
          strip={strip}
          wide
          folded={folded}
          onMoved={dropSheet}
          tableClass="explorer-table-close"
          address={address}
          paged={screen.paged}
          totalTail={labelsTail(screen.labels, WORDS)}
          holdChoice={held}
          onShown={onShown}
          selectedKey={selectedPreviewKey}
          canPreview={(row) => !opensNothing(row)}
          previewKey={(row) => `node:${row.tapestryKey}`}
          onPreview={(row, pressed) => openPreview({
            kind: row.kind === 'outside' ? 'word' : row.kind,
            key: row.tapestryKey,
            name: shownName(row) || WORDS.X84,
            route: false,
            ...(row.kind === 'word' ? { row } : {}),
          }, pressed)}
        />
      </>
    );
  }

  return (
    <Card className="explorer-table-card explorer-nodes-card">
      <p role="status" className="explorer-status body-small">{captionOn && firstRead && !failedNow ? WORDS.X85[1] : null}</p>
      {body}
    </Card>
  );
}
