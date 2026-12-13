import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { isNonWordKind } from '@tapestry/explorerNonWord';
import { NonWordRelationships } from './NonWordPage';
import {
  kindLabel,
  neighborName,
  readRelView,
  requestOf,
  settleRelView,
  tableState,
  tagFooterLines,
  toggleRelType,
  withRelView,
} from '@tapestry/explorerWordRelationships';
import FailurePanel from './FailurePanel';
import Skeleton from './Skeleton';
import { Card } from './ds/Card';
import { readPage } from './readAll';
import { useTrailLinks } from './useTrail';
import { usePanels } from './PanelsContext';

/**
 * /explorer/node/{key}/relationships: a word's "Relationships" tab (tapestry-explorer-connections #5;
 * ADR tapestry-explorer-connections/0002 Decision 4; design guide B26, B8, B4, B34).
 */

const LIST = '/api/tapestry/graph/list-node-relationships';
const countText = (n) => Number(n || 0).toLocaleString('en-US');

function GoToPage({ pages, onPage, disabled }) {
  const id = useId();
  const [entry, setEntry] = useState('');
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || disabled) return;
    e.preventDefault();
    const target = e.currentTarget || e.target;
    const raw = (target && typeof target.value === 'string' ? target.value : entry).trim();
    if (!/^[1-9][0-9]*$/.test(raw)) return;
    const p = Number(raw);
    if (p >= 1 && p <= pages) onPage(p);
  };
  return (
    <span className="explorer-go-to">
      <label htmlFor={id} className="body-small">{WORDS.X76}</label>
      <input
        id={id}
        className="explorer-input body-small"
        inputMode="numeric"
        value={entry}
        disabled={disabled}
        onChange={(e) => setEntry(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </span>
  );
}

function OtherNodeCell({ node, link }) {
  const { text, workedOut } = neighborName(node);
  const label = text !== null ? text : <span className="caption">{WORDS.X84}</span>;
  const content = node && (node.isWord || isNonWordKind(node.kind))
    ? <Link {...link({ node: node.tapestryKey }, { name: text })} className="explorer-link">{label}</Link>
    : label;
  return (
    <div className="explorer-word-rel-other">
      <span>{content}</span>
      {workedOut && <span className="caption">{WORDS.X84}</span>}
    </div>
  );
}

function DirectionCard({ direction, title, bucket, view, reading, asked, onPage, link }) {
  const { openPreview, selectedPreviewKey } = usePanels();
  const state = tableState(direction, bucket, view, reading, asked, WORDS);
  let body;
  if (state.mode !== 'rows') {
    body = (
      <div className="explorer-nothing">
        <p className="body-small">{state.message}</p>
      </div>
    );
  } else {
    const rows = Array.isArray(bucket && bucket.relationships) ? bucket.relationships : [];
    const prevOff = reading || state.page <= 1;
    const nextOff = reading || state.page >= state.pages;
    body = (
      <>
        <div className="explorer-scroll">
          <table className="explorer-table">
            <thead>
              <tr>
                <th className="body-small" style={{ width: '30%' }}>{WORDS.X138[2]}</th>
                <th className="body-small" style={{ width: '45%' }}>{WORDS.X138[3]}</th>
                <th className="body-small" style={{ width: '25%' }}>{WORDS.X138[4]}</th>
                <th scope="col" className="caption explorer-col-preview" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const selected = selectedPreviewKey === `rel:${row.type}:${row.from}:${row.to}`;
                return (
                  <tr key={`${row.type}-${row.from}-${row.to}-${idx}`} className={selected ? 'explorer-row-selected' : undefined}>
                    <th scope="row" className="body-small"><Link {...link({ relationship: { type: row.type, from: row.from, to: row.to } }, { table: 'relationships' })} className="explorer-link mono">{row.type}</Link></th>
                    <td className="body-small"><OtherNodeCell node={row.node} link={link} /></td>
                    <td className="body-small">{kindLabel(row.node && row.node.kind, WORDS)}</td>
                    <td className="body-small explorer-cell-control explorer-cell-preview">
                      <button
                        type="button"
                        className="explorer-text-control body-small"
                        aria-label={fill(WORDS.AN1, { name: row.type })}
                        onClick={() => openPreview({ kind: 'relationship', relationship: { type: row.type, from: row.from, to: row.to }, name: row.type })}
                      >
                        {WORDS.X69}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="explorer-foot">
          <p className="body-small explorer-total">{state.totalLine}</p>
          {state.pages > 1 && (
            <span className="explorer-pager">
              <button
                type="button"
                className="explorer-text-control body-small"
                aria-disabled={prevOff}
                disabled={prevOff}
                onClick={prevOff ? undefined : () => onPage(state.page - 1)}
              >
                {WORDS.X71[0]}
              </button>
              <button
                type="button"
                className="explorer-text-control body-small"
                aria-disabled={nextOff}
                disabled={nextOff}
                onClick={nextOff ? undefined : () => onPage(state.page + 1)}
              >
                {WORDS.X71[1]}
              </button>
              {state.showGoTo && <GoToPage pages={state.pages} onPage={onPage} disabled={reading} />}
            </span>
          )}
        </div>
      </>
    );
  }

  return (
    <Card className="explorer-table-card">
      <div className="explorer-card-head explorer-word-rel-head">
        <h2 className="h4 explorer-word-rel-heading">{title}</h2>
      </div>
      {body}
    </Card>
  );
}

export default function WordRelationships() {
  const ctx = useOutletContext();
  if (ctx.nonWord && ctx.nonWord.kind !== 'outside') return <NonWordRelationships />;
  return <WordRelationshipsView />;
}

export function WordRelationshipsView({ nodeKey: propNodeKey, onReadStatus: propOnReadStatus } = {}) {
  const ctx = useOutletContext() || {};
  const nodeKey = propNodeKey || ctx.nodeKey;
  const onReadStatus = propOnReadStatus || ctx.onReadStatus;
  const { link } = useTrailLinks();
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const view = useMemo(() => readRelView(search), [search]);
  const allUnpressed = Array.isArray(view.types) && view.types.length === 0;

  const [state, setState] = useState({ status: 'reading', answer: null, reading: true, failedLater: false, asked: view });
  const [run, setRun] = useState(1);
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const answerRef = useRef(null);
  answerRef.current = state.answer;
  const searchRef = useRef(search);
  searchRef.current = search;

  // Query string to send to the server. When all types are unpressed *after* initial load, omit fetch if answer exists.
  const requestQuery = useMemo(() => requestOf(nodeKey, view).toString(), [nodeKey, view]);
  const skipFetch = allUnpressed && Boolean(answerRef.current);

  useEffect(() => {
    if (skipFetch) {
      setState((prev) => ({ ...prev, reading: false, failedLater: false, asked: view }));
      return undefined;
    }
    let live = true;
    const hasAnswer = Boolean(answerRef.current);
    setState((prev) => ({
      ...prev,
      status: hasAnswer ? 'in' : 'reading',
      reading: true,
      failedLater: false,
      asked: view,
    }));

    (async () => {
      const data = await readPage(LIST, new URLSearchParams(requestQuery), null);
      if (!live) return;
      if (data && data.refused) {
        onReadStatus(data.refused);
        setState((prev) => ({ ...prev, reading: false }));
        return;
      }
      if (!data || !data.out || !data.in || !Array.isArray(data.types)) {
        setState((prev) => (prev.answer
          ? { ...prev, status: 'in', reading: false, failedLater: true }
          : { ...prev, status: 'failed', reading: false, failedLater: false }));
        return;
      }

      setState({ status: 'in', answer: data, reading: false, failedLater: false, asked: view });
      const settled = settleRelView(view, data);
      const nextParams = withRelView(searchRef.current, settled);
      if (nextParams.toString() !== searchRef.current.toString()) {
        setSearch(nextParams, { replace: true, state: location.state });
      }
    })();

    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestQuery, run, skipFetch, nodeKey, onReadStatus]);

  const retry = useCallback(() => {
    setRun((n) => n + 1);
  }, []);

  const updateView = useCallback((nextView) => {
    setSearch(withRelView(searchRef.current, nextView), { replace: true, state: location.state });
  }, [setSearch, location.state]);

  const answer = state.answer;

  if (state.status === 'reading' && !answer) {
    return (
      <div className="explorer-word-rel">
        <p role="status" className="explorer-status body-small">
          {captionOn ? fill(WORDS.X85[3], { name: FILLS.wordRelationships }) : null}
        </p>
        <Card className="explorer-table-card"><Skeleton /></Card>
      </div>
    );
  }

  if (state.status === 'failed' && !answer) {
    return (
      <div className="explorer-word-rel">
        <p role="status" className="explorer-status body-small">{null}</p>
        <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordRelationships })} onTryAgain={retry} />
      </div>
    );
  }

  if (!answer) return null;

  const totalAll = (answer.out.total || 0) + (answer.in.total || 0);
  const footerLines = tagFooterLines(answer.tagCount, answer.hasAuthor, WORDS);

  if (totalAll === 0) {
    return (
      <div className="explorer-word-rel">
        <p role="status" className="explorer-status body-small">{null}</p>
        <p className="body-small explorer-word-rel-caption">{WORDS.CP8}</p>
        <Card className="explorer-table-card">
          <div className="explorer-nothing">
            <p className="body-small">{WORDS.X141}</p>
          </div>
        </Card>
        <div className="explorer-word-rel-foot-note">
          {footerLines.map((line, i) => <p key={i} className="body-small">{line}</p>)}
        </div>
      </div>
    );
  }

  const allTypeNames = answer.types.map((t) => t.type);
  const chosenSet = new Set(view.types === null ? allTypeNames : view.types);

  return (
    <div className="explorer-word-rel">
      <p role="status" className="explorer-status body-small">{null}</p>
      <div className="explorer-filter-row">
        <span className="explorer-choices">
          {answer.types.map((t) => (
            <button
              key={t.type}
              type="button"
              className="explorer-choice body-small"
              aria-pressed={chosenSet.has(t.type)}
              onClick={() => updateView(toggleRelType(view, t.type, allTypeNames))}
            >
              <code className="mono">{t.type}</code>
              {' '}
              <span className="explorer-choice-count">{countText(t.count)}</span>
            </button>
          ))}
        </span>
      </div>
      <p className="body-small explorer-word-rel-caption">{WORDS.CP8}</p>
      {state.failedLater && (
        <div role="alert" className="explorer-failure explorer-strip">
          <span className="body-small">{WORDS.X35}</span>
          <button type="button" className="explorer-text-control body-small" onClick={retry}>{WORDS.X33}</button>
        </div>
      )}
      <DirectionCard
        direction="out"
        title={WORDS.X138[0]}
        bucket={answer.out}
        view={view}
        reading={state.reading}
        asked={state.asked}
        onPage={(outPage) => updateView({ ...view, outPage })}
        link={link}
      />
      <DirectionCard
        direction="in"
        title={WORDS.X138[1]}
        bucket={answer.in}
        view={view}
        reading={state.reading}
        asked={state.asked}
        onPage={(inPage) => updateView({ ...view, inPage })}
        link={link}
      />
      <div className="explorer-word-rel-foot-note">
        {footerLines.map((line, i) => <p key={i} className="body-small">{line}</p>)}
      </div>
    </div>
  );
}
