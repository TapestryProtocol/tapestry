import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { isNonWordKind } from '@tapestry/explorerNonWord';
import {
  PAGE, FILTER_PAUSE, LABELS, SPEC, requestOf, pagedOf, labelsTail, kindWords, shownName, nameCaption, labelTags,
  conceptsCell, settleLabels, overOf, labelOff,
} from '@tapestry/explorerNodes';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import GraphFailurePanel from './GraphFailurePanel';
import MoreList from './MoreList';
import NothingToShow from './NothingToShow';
import Skeleton from './Skeleton';
import SquareTag from './SquareTag';
import { IN, READING, readPageResult, useReadOne } from './readAll';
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
 * The view lives in the address (useTableView), with the pressed labels. Once the counts are in, a pressed label whose
 * count is 0 leaves the address. An answer for a page past the end names the last page, which the address then takes.
 *
 * A graph too large to list at once (Amendment 3). When list-labels' counts are stored counts, X246 stands under the
 * buttons, and a button whose count is above the bound cannot be pressed unless it is pressed. When the answer on screen
 * says listed false, X244 (no label pressed) or X245 (labels pressed) stands where the filter box, the total line, the
 * table and the pager would; a read from that state shows the skeleton under X85, and a failure there X43's panel.
 */

const LIST = '/api/tapestry/graph/list-nodes';
const COUNTS = '/api/tapestry/graph/list-labels';
const NOUN = { one: WORDS.L20[3], many: WORDS.L20[2], thing: FILLS.nodeThing, things: FILLS.nodeThings };

const countText = (n) => n.toLocaleString('en-US');
const descriptionOf = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);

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
  const { openPreview, selectedPreviewKey } = usePanels();
  const labelsRead = useReadOne(COUNTS, { pov: 'everyone' }, (data) => (Array.isArray(data.labels)
    ? { labels: data.labels, bound: data.bound, stored: data.stored === true }
    : null), onReadStatus);
  const counts = labelsRead.state === IN ? labelsRead.value.labels : null;
  // The bound and whether the counts are stored counts, for the buttons' rule and X246 (Amendment 3).
  const counted = labelsRead.state === IN ? { bound: labelsRead.value.bound, stored: labelsRead.value.stored } : null;

  // The last answer shown: { answer, asked, key, view }. `asked` is the request sent, `key` the same request with the
  // offset the answer holds, and `view` the view it was read for, on the page it holds.
  const [shown, setShown] = useState(null);
  const shownKey = useRef(null);
  // The request whose read failed, until the next read starts.
  const [failed, setFailed] = useState(null);
  const [listFailure, setListFailure] = useState(null);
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
      const held = new URLSearchParams(key);
      held.set('offset', String(data.offset));
      shownKey.current = held.toString();
      setShown({ answer: data, asked: key, key: held.toString(), view: { ...asked, page: data.offset / PAGE + 1 } });
    })();
    return () => { live = false; };
  }, [key, run, onReadStatus]);
  const retry = useCallback(() => {
    setFailed(null);
    setListFailure(null);
    setRun((n) => n + 1);
  }, []);

  const failedNow = key !== null && failed === key;
  const reading = pending || (key !== null && !failedNow && (!shown || key !== shown.key));
  // The answer on screen holds too many nodes to list (Amendment 3): X244 or X245 in the table's place.
  const over = shown ? overOf(shown.answer, shown.view, WORDS) : null;
  // A read from that state, or its failure, shows as a first read does.
  const firstRead = !shown || (over !== null && (reading || failedNow));
  const initialGraphFail = firstRead && failedNow && isGraphFailure(listFailure) ? listFailure : null;
  useEffect(() => {
    if (onGraphFailure) onGraphFailure(initialGraphFail);
  }, [initialGraphFail, onGraphFailure]);
  const paged = shown && !over ? pagedOf(shown.answer, view, reading, shown.view) : null;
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
        cell: (row) => (row.kind === 'word' || isNonWordKind(row.kind)
          ? nameWords(row, link({ node: row.tapestryKey }, { route: false, name: row.name || row.workedOutName }))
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
  }, [wordKey, link]);

  const buttons = (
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
              counted={counted}
              onPress={() => pressLabel(label)}
            />
          ))}
        </span>
      </div>
      {counted && counted.stored && <p className="caption explorer-choices-caption">{WORDS.X246}</p>}
    </>
  );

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
        <NothingToShow title={over.title} body={over.body} />
      </>
    );
  } else if (shown.answer.total === 0 && shown.view.labels.length === 0) {
    body = <NothingToShow title={WORDS.L17[0]} body={fill(WORDS.L17[1], { graph: FILLS.graph })} />;
  } else {
    body = (
      <>
        {buttons}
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
          selectedKey={selectedPreviewKey}
          previewKey={(row) => `node:${row.tapestryKey}`}
          onPreview={(row) => openPreview({
            kind: row.kind === 'outside' ? 'word' : row.kind,
            key: row.tapestryKey,
            name: shownName(row) || WORDS.X84,
            route: false,
            ...(row.kind === 'word' ? { row } : {}),
          })}
        />
      </>
    );
  }

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head body-small">{WORDS.CP2}</p>
      <p role="status" className="explorer-status body-small">{captionOn && firstRead && !failedNow ? WORDS.X85[1] : null}</p>
      {body}
    </Card>
  );
}
