import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { isNonWordKind, opensNothing } from '@tapestry/explorerNonWord';
import { LABELS, SPEC, kindWords, shownName, nameCaption, labelTags, conceptsCell, labelsTail } from '@tapestry/explorerNodes';
import { readView, withView } from '@tapestry/explorerTable';
import { filterTapestryNodes, graphPhrase, inByLabel, missingLabel, tapestryNodesTotal } from '@tapestry/explorerTapestry';
import { tapestryNodeThreads } from '@tapestry/threads';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import MoreList from './MoreList';
import NothingToShow from './NothingToShow';
import Skeleton from './Skeleton';
import SquareTag from './SquareTag';
import { useGraph } from './GraphContext';
import { usePanels } from './PanelsContext';
import { useTrailLinks } from './useTrail';

const NOUN = { one: WORDS.L20[3], many: WORDS.L20[2], thing: FILLS.nodeThing, things: FILLS.nodeThings };
const descriptionOf = (row) => (row && !row._missing && typeof row.description === 'string' && row.description !== '' ? row.description : null);

function TapestryLabelButton({ label, meaning, pressed, onPress }) {
  const [lead, tail] = WORDS.L22.split('{label}');
  return (
    <button
      type="button"
      className="explorer-choice body-small"
      aria-pressed={pressed}
      onClick={onPress}
    >
      {lead}
      <code className="mono">{label}</code>
      {fill(tail, { meaning })}
    </button>
  );
}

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

/**
 * The Nodes table when viewing a single tapestry (`CP9`, `L22`, `X173`–`X176`, `L17`; B29).
 * Shows every held node from `describe-tapestry` plus any unresolved listed entry (`X175`) with no link or Preview.
 * A value whose key is no UUID has neither too (ADR node-reduction-verdict/0002 Decision 8).
 *
 * The first thread is over a node the tapestry's list names, the second over one a concept's graph lists (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 */
export default function TapestryNodesTable() {
  const { tapestryData, tapestryName, retryTapestry } = useGraph();
  const { link } = useTrailLinks();
  const { openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const hintId = useId();
  const [showHint, setShowHint] = useState(false);
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const heldNodes = useMemo(
    () => (tapestryData.status === 'loaded' && tapestryData.data && Array.isArray(tapestryData.data.nodes)
      ? tapestryData.data.nodes
      : []),
    [tapestryData],
  );
  const missing = useMemo(
    () => (tapestryData.status === 'loaded' && tapestryData.data && Array.isArray(tapestryData.data.missing)
      ? tapestryData.data.missing
      : []),
    [tapestryData],
  );
  const heldLabelSet = useMemo(() => {
    const raw = tapestryData.status === 'loaded' && tapestryData.data && Array.isArray(tapestryData.data.labels)
      ? tapestryData.data.labels
      : [];
    return new Set(raw.map((l) => l && l.label).filter(Boolean));
  }, [tapestryData]);
  const availableLabels = useMemo(
    () => LABELS.filter((l) => heldLabelSet.has(l.label)),
    [heldLabelSet],
  );
  const wordKey = tapestryData.data ? (tapestryData.data.wordKey || tapestryData.data.word || null) : null;

  const tapSpec = useMemo(() => ({
    ...SPEC,
    labels: availableLabels.map((l) => l.label),
  }), [availableLabels]);

  const view = readView(params, tapSpec);
  const onView = (next) => {
    const s = withView(params, next, tapSpec).toString();
    if (s !== params.toString()) setParams(new URLSearchParams(s), { replace: true });
  };

  const pressLabel = (label) => {
    const current = Array.isArray(view.labels) ? view.labels : [];
    const on = current.includes(label);
    const nextLabels = tapSpec.labels.filter((l) => (l === label ? !on : current.includes(l)));
    onView({ ...view, labels: nextLabels, page: 1 });
  };

  const filtered = useMemo(() => filterTapestryNodes(heldNodes, missing, {
    labels: view.labels,
    filter: '',
    sort: view.sort,
    dir: view.dir,
    WORDS,
  }), [heldNodes, missing, view.labels, view.sort, view.dir]);

  const tableSpec = useMemo(() => ({
    name: (row) => (row._missing ? missingLabel(row, WORDS) : (shownName(row) || null)),
    choice: () => true,
    columns: {
      name: { kind: 'text', value: (row) => (row._missing ? missingLabel(row, WORDS) : (shownName(row) || null)) },
      labels: { kind: 'text', value: (row) => (row._missing ? '' : labelTags(row.labels).join(' ')) },
    },
  }), []);

  const columns = useMemo(() => {
    const conceptNames = (row) => (row && !row._missing && row.kind === 'word'
      ? conceptsCell(row.concepts, wordKey).map((c) => c.name)
      : []);
    const inByTerm = (
      <button
        type="button"
        className="caption explorer-inby-btn"
        aria-expanded={showHint}
        aria-controls={showHint ? hintId : undefined}
        onClick={() => setShowHint((v) => !v)}
      >
        {WORDS.X173[0]}
      </button>
    );
    return [
      {
        key: 'name',
        term: WORDS.X168[0],
        width: '26%',
        cell: (row) => {
          if (row._missing) return <span>{missingLabel(row, WORDS)}</span>;
          return (row.kind === 'word' || isNonWordKind(row.kind)) && !opensNothing(row)
            ? nameWords(row, link({ node: row.tapestryKey }, { route: false, name: row.name || row.workedOutName }))
            : nameWords(row);
        },
      },
      {
        key: 'kind',
        term: WORDS.X168[1],
        width: '10%',
        sortable: false,
        cell: (row) => (row._missing ? null : kindWords(row.kind, WORDS)),
        fold: (row) => (row._missing ? null : <FoldedNamed term={WORDS.X168[1]}>{kindWords(row.kind, WORDS)}</FoldedNamed>),
      },
      {
        key: 'labels',
        term: WORDS.X168[2],
        width: '22%',
        foldLine: true,
        cell: (row) => (row._missing
          ? null
          : <span className="explorer-square-tags">{labelTags(row.labels).map((l) => <SquareTag key={l}>{l}</SquareTag>)}</span>),
        fold: (row) => {
          if (row._missing) return null;
          const tags = labelTags(row.labels);
          return tags.length ? <FoldedNamed term={WORDS.X168[2]}><span className="explorer-square-tags">{tags.map((l) => <SquareTag key={l}>{l}</SquareTag>)}</span></FoldedNamed> : null;
        },
      },
      {
        key: 'concepts',
        term: WORDS.X168[3],
        width: '22%',
        sortable: false,
        foldLine: true,
        control: (row) => conceptNames(row).length > 2,
        cell: (row) => (!row._missing && row.kind === 'word' ? <MoreList names={conceptNames(row)} /> : null),
        fold: (row) => (!row._missing && row.kind === 'word' && conceptNames(row).length ? <FoldedNamed term={WORDS.X168[3]}><MoreList names={conceptNames(row)} /></FoldedNamed> : null),
      },
      {
        key: 'inBy',
        term: WORDS.X173[0],
        label: inByTerm,
        width: '20%',
        sortable: false,
        foldLine: true,
        cell: (row) => (row._missing ? WORDS.X173[1] : inByLabel(row.inBy, WORDS)),
        fold: (row) => <FoldedNamed term={WORDS.X173[0]}>{row._missing ? WORDS.X173[1] : inByLabel(row.inBy, WORDS)}</FoldedNamed>,
      },
    ];
  }, [wordKey, link, showHint, hintId]);

  const isLoading = tapestryData.status === 'loading' || tapestryData.status === 'idle';
  const totalOverride = !view.filter && (!view.labels || view.labels.length === 0) && missing.length > 0
    ? tapestryNodesTotal(heldNodes.length, missing.length, WORDS)
    : null;

  let body;
  if (tapestryData.status === 'error') {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisTapestry })} onTryAgain={retryTapestry} />;
  } else if (isLoading) {
    body = <Skeleton />;
  } else if (heldNodes.length === 0 && missing.length === 0) {
    body = (
      <NothingToShow
        title={WORDS.L17[0]}
        body={fill(WORDS.L17[1], { graph: graphPhrase(tapestryName, WORDS) })}
      />
    );
  } else {
    body = (
      <>
        {availableLabels.length > 0 && (
          <div className="explorer-filter-row">
            <span className="explorer-choices explorer-several">
              {availableLabels.map(({ label, meaning }) => (
                <TapestryLabelButton
                  key={label}
                  label={label}
                  meaning={meaning}
                  pressed={(view.labels || []).includes(label)}
                  onPress={() => pressLabel(label)}
                />
              ))}
            </span>
          </div>
        )}
        {showHint && (
          <p id={hintId} className="body-small explorer-inby-hint">
            {WORDS.X174}
          </p>
        )}
        <ExplorerTable
          rows={filtered.rows}
          view={view}
          onView={onView}
          spec={tableSpec}
          columns={columns}
          rowThreads={tapestryNodeThreads}
          filterLabel={WORDS.X79[1]}
          noun={NOUN}
          rowKey={(row) => (row._missing ? `missing:${row._index}:${row.uuid || row.slug || ''}` : row.tapestryKey)}
          rowName={(row) => (row._missing ? missingLabel(row, WORDS) : (shownName(row) || WORDS.X84))}
          describe={descriptionOf}
          wide
          folded={folded}
          onMoved={dropSheet}
          tableClass="explorer-table-close"
          address={location.key}
          totalTail={labelsTail(view.labels || [], WORDS)}
          totalOverride={totalOverride}
          canPreview={(row) => !row._missing && !opensNothing(row)}
          selectedKey={selectedPreviewKey}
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
      <p role="status" className="explorer-status body-small">
        {captionOn && isLoading ? fill(WORDS.X85[3], { name: FILLS.thisTapestry }) : null}
      </p>
      {body}
    </Card>
  );
}
