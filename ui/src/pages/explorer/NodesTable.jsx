import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { nodePath } from '@tapestry/explorerAddress';
import {
  PAGE, FILTER_PAUSE, LABELS, SPEC, requestOf, pagedOf, labelsTail, kindWords, shownName, nameCaption, labelTags,
  conceptsCell, settleLabels,
} from '@tapestry/explorerNodes';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import MoreList from './MoreList';
import NothingToShow from './NothingToShow';
import Skeleton from './Skeleton';
import SquareTag from './SquareTag';
import { IN, READING, readPage, useReadOne } from './readAll';
import useTableView from './useTableView';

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
 * The view lives in the address (useTableView), with the pressed labels. Once the counts are in, a pressed label whose
 * count is 0 leaves the address. An answer for a page past the end names the last page, which the address then takes.
 */

const LIST = '/api/tapestry/graph/list-nodes';
const COUNTS = '/api/tapestry/graph/list-labels';
const NOUN = { one: WORDS.L20[3], many: WORDS.L20[2], thing: FILLS.nodeThing, things: FILLS.nodeThings };

const countText = (n) => n.toLocaleString('en-US');
const descriptionOf = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);

/**
 * A label button: X170 split at its slots, as ChoiceButton splits a choice's template. The label in mono, then
 * " · {meaning} · ", then the count: a figure, a still bar while the counts read, or nothing when they could not be
 * read. It cannot be pressed while its count reads, when its count is 0, or when the counts could not be read and it
 * is not pressed.
 */
function LabelButton({ label, meaning, count, pressed, onPress }) {
  const [lead, rest] = WORDS.X170.split('{label}');
  const [middle, tail] = rest.split('{count}');
  const off = count === 'pending' || count === 0 || (count === null && !pressed);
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
function nameWords(row) {
  const name = shownName(row);
  const caption = nameCaption(row, WORDS);
  if (name === null) return <span className="caption">{caption}</span>;
  if (caption === null) return name;
  return (
    <span className="explorer-worked-name">
      <span>{name}</span>
      <span className="caption explorer-under-name">{caption}</span>
    </span>
  );
}

export default function NodesTable({ onReadStatus }) {
  const labelsRead = useReadOne(COUNTS, { pov: 'everyone' }, (data) => (Array.isArray(data.labels) ? data.labels : null), onReadStatus);
  const counts = labelsRead.state === IN ? labelsRead.value : null;

  // The last answer shown: { answer, asked, key, view }. `asked` is the request sent, `key` the same request with the
  // offset the answer holds, and `view` the view it was read for, on the page it holds.
  const [shown, setShown] = useState(null);
  const shownKey = useRef(null);
  // The request whose read failed, until the next read starts.
  const [failed, setFailed] = useState(null);
  const [run, setRun] = useState(0);

  const settle = (v) => {
    const s = settleLabels(v, counts);
    if (shown && shown.asked === requestOf(s).toString() && shown.view.page !== s.page) return { ...s, page: shown.view.page };
    return s;
  };
  const { view, onView, address } = useTableView(SPEC, shown !== null, settle);

  // The filter the reads take: the address's at first, then each new one FILTER_PAUSE after it last changed.
  const [readFilter, setReadFilter] = useState(view.filter);
  const pending = view.filter !== readFilter;
  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => setReadFilter(view.filter), FILTER_PAUSE);
    return () => clearTimeout(timer);
  }, [pending, view.filter]);

  const key = pending ? null : requestOf(view).toString();
  const asking = useRef(view);
  asking.current = view;
  useEffect(() => {
    if (key === null) return undefined;
    setFailed(null);
    if (key === shownKey.current) return undefined;
    const asked = asking.current;
    let live = true;
    (async () => {
      const data = await readPage(LIST, new URLSearchParams(key), null);
      if (!live) return;
      if (data && data.refused) { onReadStatus(data.refused); return; }
      if (!data || !Array.isArray(data.nodes) || typeof data.offset !== 'number') { setFailed(key); return; }
      const held = new URLSearchParams(key);
      held.set('offset', String(data.offset));
      shownKey.current = held.toString();
      setShown({ answer: data, asked: key, key: held.toString(), view: { ...asked, page: data.offset / PAGE + 1 } });
    })();
    return () => { live = false; };
  }, [key, run, onReadStatus]);
  const retry = useCallback(() => {
    setFailed(null);
    setRun((n) => n + 1);
  }, []);

  const failedNow = key !== null && failed === key;
  const reading = pending || (key !== null && !failedNow && (!shown || key !== shown.key));
  const paged = shown ? pagedOf(shown.answer, view, reading, shown.view) : null;
  const wordKey = shown ? shown.answer.wordKey : null;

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

  const columns = useMemo(() => {
    const conceptNames = (row) => (row.kind === 'word' ? conceptsCell(row.concepts, wordKey).map((c) => c.name) : []);
    return [
      {
        key: 'name',
        term: WORDS.X168[0],
        width: '34%',
        cell: (row) => (row.kind === 'word'
          ? <Link to={nodePath(row.tapestryKey)} className="explorer-link">{nameWords(row)}</Link>
          : nameWords(row)),
      },
      { key: 'kind', term: WORDS.X168[1], width: '16%', sortable: false, cell: (row) => kindWords(row.kind, WORDS) },
      {
        key: 'labels',
        term: WORDS.X168[2],
        width: '26%',
        cell: (row) => <span className="explorer-square-tags">{labelTags(row.labels).map((l) => <SquareTag key={l}>{l}</SquareTag>)}</span>,
      },
      {
        key: 'concepts',
        term: WORDS.X168[3],
        width: '24%',
        sortable: false,
        control: (row) => conceptNames(row).length > 2,
        cell: (row) => (row.kind === 'word' ? <MoreList names={conceptNames(row)} /> : null),
      },
    ];
  }, [wordKey]);

  let body;
  if (!shown) {
    body = failedNow ? <FailurePanel title={fill(WORDS.X43, { name: FILLS.theNodes })} onTryAgain={retry} /> : <Skeleton />;
  } else if (shown.answer.total === 0 && shown.view.labels.length === 0) {
    body = <NothingToShow title={WORDS.L17[0]} body={fill(WORDS.L17[1], { graph: FILLS.graph })} />;
  } else {
    body = (
      <>
        <div className="explorer-filter-row">
          <span className="explorer-choices">
            {LABELS.map(({ label, meaning }) => (
              <LabelButton
                key={label}
                label={label}
                meaning={meaning}
                count={countOf(label)}
                pressed={view.labels.includes(label)}
                onPress={() => pressLabel(label)}
              />
            ))}
          </span>
        </div>
        <ExplorerTable
          rows={shown.answer.nodes}
          view={view}
          onView={onView}
          spec={SPEC}
          columns={columns}
          filterLabel={WORDS.X79[1]}
          noun={NOUN}
          rowKey={(row) => row.tapestryKey}
          rowName={(row) => shownName(row) || WORDS.X84}
          describe={descriptionOf}
          strip={failedNow ? <FailurePanel strip title={WORDS.X35} onTryAgain={retry} /> : null}
          wide
          address={address}
          paged={paged}
          totalTail={labelsTail(shown.view.labels, WORDS)}
        />
      </>
    );
  }

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head body-small">{WORDS.CP2}</p>
      <p role="status" className="explorer-status body-small">{captionOn && !shown && !failedNow ? WORDS.X85[1] : null}</p>
      {body}
    </Card>
  );
}
