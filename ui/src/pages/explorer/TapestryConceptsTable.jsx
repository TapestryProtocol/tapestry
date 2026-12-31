import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { choiceOf, choiceCounts, countText, sitsUnderParts, sitsUnderText } from '@tapestry/explorerConcepts';
import { FILTER_FROM, readView, withView } from '@tapestry/explorerTable';
import { conceptThreads } from '@tapestry/threads';
import { graphPhrase } from '@tapestry/explorerTapestry';
import { Card } from './ds/Card';
import ExplorerTable, { ChoiceList, FilterBox } from './ExplorerTable';
import GraphHead from './GraphHead';
import PageColumns from './PageColumns';
import useFilterBox from './useFilterBox';
import FailurePanel from './FailurePanel';
import NothingToShow from './NothingToShow';
import { FoldedCount, FoldedSits, FoldedUnread, noCounts } from './FoldedCell';
import Parts from './Parts';
import Skeleton from './Skeleton';
import { buildTableListSnapshot, usePanels } from './PanelsContext';
import { useGraph } from './GraphContext';
import { useTrailLinks } from './useTrail';

const COUNT_KEYS = ['sets', 'properties', 'elements'];
const CHOICES = ['all', 'word', 'outside', 'no-superset'];
const VIEW = { choices: CHOICES, sorts: ['name', ...COUNT_KEYS, 'sits-under'] };
const NOUN = { one: WORDS.L20[1], many: WORDS.L20[0], thing: FILLS.thing, things: FILLS.things };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const descriptionOf = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);

/**
 * The Concepts table when viewing a single tapestry (`K2`, `L16`, `L20`, `X87`; P4).
 * Lists only concept headers named in the tapestry's own list (`describe-tapestry`'s `concepts`).
 */
export default function TapestryConceptsTable() {
  const { tapestryData, tapestryName, retryTapestry } = useGraph();
  const { link } = useTrailLinks();
  const { saveSnapshot, openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  // A concept deleted from its page opens this page with { focus: 'concepts-head' }: the text under the title takes focus once for that
  // move (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 10).
  const head = useRef(null);
  const headFor = useRef(null);
  const focusHead = !!location.state && location.state.focus === 'concepts-head';
  useEffect(() => {
    if (!focusHead || headFor.current === location.key || !head.current) return;
    headFor.current = location.key;
    head.current.focus();
  });
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const rows = useMemo(
    () => (tapestryData.status === 'loaded' && tapestryData.data && Array.isArray(tapestryData.data.concepts)
      ? tapestryData.data.concepts
      : []),
    [tapestryData],
  );
  const word = tapestryData.data ? (tapestryData.data.wordKey || tapestryData.data.word || null) : null;

  const asked = readView(params, VIEW);
  const counted = useMemo(() => choiceCounts(rows), [rows]);
  const loaded = tapestryData.status === 'loaded';
  const view = asked.choice !== 'all' && loaded && counted[asked.choice] === 0 ? { ...asked, choice: 'all' } : asked;

  const spec = useMemo(() => ({
    name: nameOf,
    choice: choiceOf,
    columns: {
      name: { kind: 'text', value: nameOf },
      ...Object.fromEntries(COUNT_KEYS.map((k) => [k, { kind: 'number', value: (row) => (row.counts ? row.counts[k] : null) }])),
      'sits-under': { kind: 'text', value: (row) => (row.placement ? sitsUnderText(row.placement, WORDS) : null) },
    },
  }), []);

  const onView = (next) => {
    const s = withView(params, next, VIEW).toString();
    if (s !== params.toString()) setParams(new URLSearchParams(s), { replace: true });
  };

  const filter = useFilterBox({ view, onView, address: location.key });

  const columns = useMemo(() => {
    const countCell = (k) => (row) => (row.counts ? countText(row.counts[k]) : WORDS.X40[0]);
    const sitsCell = (row) => (row.placement
      ? <Parts of={sitsUnderParts(row.placement, WORDS, word)} table="concepts" />
      : WORDS.X40[1]);
    const foldCount = (k) => (row) => <FoldedCount which={k} n={row.counts ? row.counts[k] : null} none={noCounts(row.counts)} />;
    const foldSits = (row) => (row.placement ? <FoldedSits placement={row.placement}>{sitsCell(row)}</FoldedSits> : <FoldedUnread term={WORDS.X86[4]} words={WORDS.X40[1]} />);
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
      return <Link {...link({ concept: row.tapestryKey }, { table: 'concepts', name: nameOf(row) })} onClick={keepList} className="explorer-link">{name}</Link>;
    };
    return [
      { key: 'name', term: WORDS.X86[0], width: '30%', cell: nameCell },
      ...COUNT_KEYS.map((k, i) => ({ key: k, term: WORDS.X86[i + 1], numeric: true, width: '11%', cell: countCell(k), fold: foldCount(k) })),
      { key: 'sits-under', term: WORDS.X86[4], width: '37%', oneLine: true, cell: sitsCell, fold: foldSits },
    ];
  }, [rows, view, spec, word, link, saveSnapshot]);

  const choices = CHOICES.map((key, i) => ({
    key,
    template: WORDS.X87[i],
    count: counted[key],
  }));

  const shows = loaded && rows.length > 0;
  const isLoading = tapestryData.status === 'loading' || tapestryData.status === 'idle';
  let body;
  if (tapestryData.status === 'error') {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisTapestry })} onTryAgain={retryTapestry} />;
  } else if (isLoading) {
    body = <Skeleton />;
  } else if (rows.length === 0) {
    body = (
      <NothingToShow
        title={WORDS.L16.title}
        body={fill(WORDS.L16.body, { graph: graphPhrase(tapestryName, WORDS) })}
      />
    );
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
        wide
        folded={folded}
        onMoved={dropSheet}
        address={location.key}
        selectedKey={selectedPreviewKey}
        previewKey={(row) => `concept:${row.tapestryKey}`}
        tableClass="explorer-concepts-table"
        onPreview={(row, opener) => openPreview({ kind: 'concept', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, hasSuperset: row.hasSuperset, row }, opener)}
      />
    );
  }

  return (
    <PageColumns
      head={<GraphHead title={WORDS.X172[0]} lead={WORDS.CP1} leadRef={head} />}
      field={shows && rows.length >= FILTER_FROM ? <FilterBox label={WORDS.X79[0]} box={filter} /> : null}
      controls={shows ? <ChoiceList choices={choices} view={view} box={filter} threads={conceptThreads} stacked /> : null}
    >
      <Card className="explorer-table-card explorer-table-card-woven">
        <p role="status" className="explorer-status body-small">
          {captionOn && isLoading ? fill(WORDS.X85[3], { name: FILLS.thisTapestry }) : null}
        </p>
        {body}
      </Card>
    </PageColumns>
  );
}
