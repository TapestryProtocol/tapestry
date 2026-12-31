import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { isNonWordKind, opensNothing } from '@tapestry/explorerNonWord';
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
import { wordRelationshipThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import ScrollBox from './ScrollBox';
import Skeleton from './Skeleton';
import TabHead from './TabHead';
import TypeName from './TypeName';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import { readPage, IN } from './readAll';
import { useTrailLinks } from './useTrail';
import { usePanels } from './PanelsContext';
import { canChange, endName, fillRuns, relationshipEnds, relationshipOutcome } from '@tapestry/explorerChange';
import ChangeFailure from './ChangeFailure';
import MoveRelationship from './MoveRelationship';
import NewRelationshipForm from './NewRelationshipForm';
import failureOf from './relationshipFailure';
import useChange from './useChange';
import useRelationshipTypes from './useRelationshipTypes';
import { useToast } from './ToastContext';

/**
 * /explorer/node/{key}/relationships: a word's "Relationships" tab (tapestry-explorer-connections #5;
 * ADR tapestry-explorer-connections/0002 Decision 4; design guide B26, B8, B4, B34).
 *
 * Changing a word's relationships (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008 Decisions 2, 3,
 * 7 and 8). For a reader the operations let write, on a word's own route alone (`change`; a concept's Relationships tab
 * passes none), the caption line is the head row, with "Add a relationship" (CH8) at its right end, and the tab reads
 * graph list-relationship-types once. Each row of a type the operations take ends with "Move" (CH95) and "Remove"
 * (CH9), in a last cell after "Preview"; CH74 stands under the caption while a row of a reserved type shows. The form
 * of a new relationship opens under the head row. Remove asks nothing: while it goes, it reads "Removing…" (CH91),
 * muted, and the row's controls are aria-disabled; a refused removal stands at the top of the row's card, titled CH94.
 * "Move" opens the row's move card in a row of its own under it. After a change the tables read again, the toast
 * says what changed, and focus goes to CH8 after an add and to the head row after a remove or a move.
 *
 * A value node whose value is no UUID has no page, and nor has a relationship to it (story node-reduction-verdict #2; ADR
 * node-reduction-verdict/0002 Decision 8): the value and the type stand as plain text, with no "Preview". An Atom's
 * page has this tab as a node outside every concept does, reading alone.
 */

const LIST = '/api/tapestry/graph/list-node-relationships';
const REMOVE = '/api/tapestry/graph/remove-relationship';
const BATCH = '/api/tapestry/graph/batch';
// The kinds of node that is no word whose tab lists every relationship; the others read one type (relationshipQuery).
const LISTS_EVERY = ['outside', 'atom', 'tapestry-value'];
const keyOf = (row) => `${row.type}:${row.from}:${row.to}`;
const endsText = (e) => `${e.from} ${e.type} ${e.to}`;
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
  const content = node && (node.isWord || isNonWordKind(node.kind)) && !opensNothing(node)
    ? <Link {...link({ node: node.tapestryKey }, { name: text })} className="explorer-link">{label}</Link>
    : label;
  return (
    <div className="explorer-word-rel-other">
      <span>{content}</span>
      {workedOut && <span className="caption">{WORDS.X84}</span>}
    </div>
  );
}

function DirectionCard({ direction, title, bucket, view, reading, asked, onPage, link, change = null }) {
  const { openPreview, selectedPreviewKey, folded } = usePanels();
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
    const seen = new Map();
    const drawn = wordRelationshipThreads(rows);
    const role = (name) => (folded ? name : undefined);
    body = (
      <>
        <ScrollBox label={title} className={folded ? 'explorer-scroll explorer-scroll-folded explorer-woven' : 'explorer-scroll explorer-woven'}>
          <Loom
            rows={change ? ':scope > table > tbody > tr[data-row]' : ':scope > table > tbody > tr'}
            moves={change ? ':scope > table' : null}
            {...drawn}
            tone={rows.map((row) => (selectedPreviewKey === `rel:${row.type}:${row.from}:${row.to}` ? 'black' : 'white'))}
          />
          <table role={role('table')} className={['explorer-table', 'explorer-table-close', 'explorer-word-rel-table', change && 'explorer-rel-change-table', folded && 'explorer-table-folded explorer-table-unsorted'].filter(Boolean).join(' ')}>
            <thead role={role('rowgroup')}>
              <tr role={role('row')}>
                <th scope="col" role={role('columnheader')} className="body-small" style={folded ? undefined : { width: '30%' }}>{WORDS.X138[2]}</th>
                <th scope="col" role={role('columnheader')} className="body-small" style={folded ? undefined : { width: '45%' }}>{WORDS.X138[3]}</th>
                <th scope="col" role={role('columnheader')} className="body-small" style={folded ? undefined : { width: '25%' }}>{WORDS.X138[4]}</th>
                <th scope="col" role={role('columnheader')} className="caption explorer-col-preview" />
                {change ? <th scope="col" role={role('columnheader')} className="caption explorer-col-controls" /> : null}
              </tr>
            </thead>
            <tbody role={role('rowgroup')}>
              {rows.map((row) => {
                const selected = selectedPreviewKey === `rel:${row.type}:${row.from}:${row.to}`;
                // A row's key is its relationship and, for a second one of the same type and ends, its count among
                // them, not its place: a row that goes from above keeps an open move card's state (review 1, NB6).
                const id = `${row.type}-${row.from}-${row.to}`;
                const opens = !opensNothing(row.node);
                const nth = (seen.get(id) || 0) + 1;
                seen.set(id, nth);
                const typeNode = opens ? <Link {...link({ relationship: { type: row.type, from: row.from, to: row.to } }, { table: 'relationships' })} className="explorer-link mono"><TypeName type={row.type} /></Link> : <span className="mono"><TypeName type={row.type} /></span>;
                const otherNode = <OtherNodeCell node={row.node} link={link} />;
                const kindText = kindLabel(row.node && row.node.kind, WORDS);
                return (
                  <Fragment key={`${id}-${nth}`}>
                    <tr role={role('row')} data-row={change ? '' : undefined} className={selected ? 'explorer-row-selected' : undefined}>
                      <th scope="row" role={role('rowheader')} className={folded ? 'body-small explorer-name' : 'body-small'}>
                        {folded ? <span className="explorer-name-line">{typeNode}</span> : typeNode}
                      </th>
                      <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                        {folded ? <FoldedNamed term={WORDS.X138[3]}>{otherNode}</FoldedNamed> : otherNode}
                      </td>
                      <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                        {folded ? <FoldedNamed term={WORDS.X138[4]}>{kindText}</FoldedNamed> : kindText}
                      </td>
                      <td role={role('cell')} className="body-small explorer-cell-control explorer-cell-preview">
                        {opens ? (
                          <button
                            type="button"
                            className="explorer-text-control body-small"
                            aria-label={fill(WORDS.AN1, { name: row.type })}
                            onClick={(ev) => openPreview({ kind: 'relationship', relationship: { type: row.type, from: row.from, to: row.to }, name: row.type }, ev ? ev.currentTarget : null)}
                          >
                            {WORDS.X69}
                          </button>
                        ) : null}
                      </td>
                      {change ? <td role={role('cell')} className="body-small explorer-cell-control explorer-rel-controls">{change.controls(row)}</td> : null}
                    </tr>
                    {change ? change.move(row, 5) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </ScrollBox>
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
      {change ? change.failure(direction) : null}
      {body}
    </Card>
  );
}

export default function WordRelationships() {
  const ctx = useOutletContext();
  if (ctx.nonWord && !LISTS_EVERY.includes(ctx.nonWord.kind)) return <NonWordRelationships />;
  return <WordRelationshipsView change={!ctx.nonWord && canChange('owner-and-admins', ctx.role)} />;
}

export function WordRelationshipsView({ nodeKey: propNodeKey, onReadStatus: propOnReadStatus, change = false } = {}) {
  const ctx = useOutletContext() || {};
  const nodeKey = propNodeKey || ctx.nodeKey;
  const onReadStatus = propOnReadStatus || ctx.onReadStatus;
  const { link } = useTrailLinks();
  const word = change && ctx.data ? ctx.data : null;
  const wordName = endName({ tapestryKey: nodeKey, name: word && word.node ? word.node.name : null, workedOutName: word ? word.workedOutName : null });
  const known = word && Array.isArray(word.concepts) ? word.concepts : [];
  const types = useRelationshipTypes(change, onReadStatus);
  const controls = change && types.state === IN ? types.controls : null;
  const toast = useToast();
  const remove = useChange(REMOVE);
  const batch = useChange(BATCH);
  const [formOpen, setFormOpen] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removal, setRemoval] = useState(null);
  const [moving, setMoving] = useState(null);
  const head = useRef(null);
  const addControl = useRef(null);
  const moveControls = useRef(new Map());
  // Where focus goes after a change, given once the page has drawn it (review 1, NB5 and NB8): 'add' for CH8, which
  // is not drawn while the form is open, and 'head' for the head row. The head row keeps its place in the tree in the
  // empty view and in the tables' view alike, so a re-read that moves between them keeps the focus it was given.
  const [focusTo, setFocusTo] = useState(null);
  useEffect(() => {
    if (!focusTo) return;
    const r = focusTo === 'add' ? addControl : head;
    if (r.current) r.current.focus();
    setFocusTo(null);
  }, [focusTo]);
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

  // ── the changes (story tapestry-explorer-change #8) ──
  const changeToast = (template, ends, values, o, closeEnds) => toast.show({
    runs: fillRuns(template, { ...ends, ...values }, ['type']),
    open: null,
    change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null,
    closeLabel: fill(WORDS.CH64[1], { name: endsText(closeEnds || ends) }),
  });
  const rowBusy = removing !== null || batch.sending;
  const closeForm = () => { setFormOpen(false); setFocusTo('add'); };
  const added = (o, these) => {
    setFormOpen(false);
    setRemoval(null);
    retry();
    changeToast(o.kind === 'added' ? WORDS.CH88 : WORDS.CH89, these.ends, {}, o);
    setFocusTo('add');
  };
  const sendRemove = async (inputs, these) => {
    setRemoving(these.key);
    const answer = await remove.send(inputs);
    if (answer === null) return;
    setRemoving(null);
    const o = relationshipOutcome(answer);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'removed' || o.kind === 'gone') {
      setRemoval(null);
      retry();
      changeToast(o.kind === 'removed' ? WORDS.CH92 : WORDS.CH93, these.ends, {}, o);
      setFocusTo('head');
      return;
    }
    // The removal may be saved: the tables are read again, with the panel over them.
    if (o.kind === 'unknown') retry();
    setRemoval({ ...these, inputs, shown: await failureOf(o, known) });
  };
  const onRemove = (row) => {
    if (rowBusy) return;
    const e = relationshipEnds(row, wordName);
    sendRemove({ from: row.from, to: row.to, type: row.type }, { key: keyOf(row), direction: row.direction === 'in' ? 'in' : 'out', ends: { from: e.from, type: row.type, to: e.to } });
  };
  const onMove = (row) => {
    if (rowBusy) return;
    const k = keyOf(row);
    setMoving((m) => (m === k ? null : k));
  };
  const cancelMove = (row) => {
    setMoving(null);
    const b = moveControls.current.get(keyOf(row));
    if (b) b.focus();
  };
  const moved = (o, these) => {
    setMoving(null);
    setRemoval(null);
    retry();
    changeToast(WORDS.CH100, { from: wordName, type: these.moved.type }, { old: these.old, new: these.newName }, o, these.moved);
    setFocusTo('head');
  };
  const rowChange = change ? {
    controls: (row) => {
      if (!controls || !controls.takes(row.type)) return null;
      const k = keyOf(row);
      const e = relationshipEnds(row, wordName);
      const ends = { from: e.from, type: row.type, to: e.to };
      const open = moving === k;
      const going = removing === k;
      return (
        <>
          <button
            type="button"
            ref={(n) => { if (n) moveControls.current.set(k, n); else moveControls.current.delete(k); }}
            className={open ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
            aria-label={fill(WORDS.CH95[1], { ...ends, other: e.other })}
            aria-expanded={open}
            aria-disabled={rowBusy || undefined}
            onClick={() => onMove(row)}
          >
            {WORDS.CH95[0]}
          </button>
          {' '}
          <button
            type="button"
            className={going ? 'explorer-text-control body-small explorer-text-control-going' : 'explorer-text-control body-small'}
            aria-label={fill(WORDS.CH9[1], ends)}
            aria-disabled={rowBusy || undefined}
            onClick={() => onRemove(row)}
          >
            {going ? WORDS.CH91 : WORDS.CH9[0]}
          </button>
        </>
      );
    },
    move: (row, colSpan) => (moving === keyOf(row) && controls && controls.takes(row.type) ? (
      <MoveRelationship
        row={row}
        wordKey={nodeKey}
        wordName={wordName}
        known={known}
        colSpan={colSpan}
        batch={batch}
        removing={removing !== null}
        onDone={moved}
        onUnknown={retry}
        onCancel={() => cancelMove(row)}
        onReadStatus={onReadStatus}
      />
    ) : null),
    failure: (direction) => (removal && removal.direction === direction ? (
      <ChangeFailure
        answer={removal.shown.answer}
        concept={removal.shown.concept}
        title={fillRuns(WORDS.CH94, removal.ends, ['type'])}
        onTryAgain={() => { if (!rowBusy) sendRemove(removal.inputs, removal); }}
      />
    ) : null),
  } : null;
  const addButton = change && !formOpen
    ? <Button variant="primary" aria-expanded={false} ref={addControl} onClick={() => setFormOpen(true)}>{WORDS.CH8}</Button>
    : null;
  // Under the tabs of a node that is no word the caption stands by itself, as it did; a word's tab has a heading.
  const heading = (button = null) => <TabHead headRef={change ? head : null} title={WORDS.X126[1]} lead={WORDS.CP8}>{button}</TabHead>;
  const headRow = ctx.nonWord ? <p className="body-small explorer-word-rel-caption">{WORDS.CP8}</p> : heading(addButton);
  const form = change && formOpen ? (
    <NewRelationshipForm
      word={nodeKey}
      wordName={wordName}
      known={known}
      types={types}
      onDone={added}
      onUnknown={retry}
      onCancel={closeForm}
      onReadStatus={onReadStatus}
    />
  ) : null;

  const updateView = useCallback((nextView) => {
    setSearch(withRelView(searchRef.current, nextView), { replace: true, state: location.state });
  }, [setSearch, location.state]);

  const answer = state.answer;

  if (state.status === 'reading' && !answer) {
    return (
      <div className="explorer-word-rel">
        {ctx.nonWord ? null : heading()}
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
        {ctx.nonWord ? null : heading()}
        <p role="status" className="explorer-status body-small">{null}</p>
        <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordRelationships })} onTryAgain={retry} />
      </div>
    );
  }

  if (!answer) return null;

  const totalAll = (answer.out.total || 0) + (answer.in.total || 0);
  const footerLines = tagFooterLines(answer.tagCount, answer.hasAuthor, WORDS);

  const empty = totalAll === 0;
  // CH74 stands while a row of a reserved type is drawn: rows a card shows, not the last answer's (review 1, NB4).
  const drawn = (direction, bucket) => (tableState(direction, bucket, view, state.reading, state.asked, WORDS).mode === 'rows'
    ? (bucket.relationships || []) : []);
  const shownRows = empty ? [] : [...drawn('out', answer.out), ...drawn('in', answer.in)];
  const reservedShown = !!controls && shownRows.some((r) => controls.reserved(r.type));
  const allTypeNames = (answer.types || []).map((t) => t.type);
  const chosenSet = new Set(view.types === null ? allTypeNames : view.types);

  const typeRow = empty ? null : (
    <div className="explorer-filter-row">
      <span className="explorer-choices explorer-several">
        {answer.types.map((t) => (
          <button
            key={t.type}
            type="button"
            className="explorer-choice body-small"
            aria-pressed={chosenSet.has(t.type)}
            onClick={() => updateView(toggleRelType(view, t.type, allTypeNames))}
          >
            <code className="mono"><TypeName type={t.type} /></code>
            {' '}
            <span className="explorer-choice-count">{countText(t.count)}</span>
          </button>
        ))}
      </span>
    </div>
  );

  return (
    <div className="explorer-word-rel">
      {ctx.nonWord ? null : headRow}
      <p role="status" className="explorer-status body-small">{null}</p>
      {ctx.nonWord ? null : form}
      {typeRow}
      {ctx.nonWord ? headRow : null}
      {reservedShown ? <p className="body-small explorer-word-rel-reserved">{WORDS.CH74}</p> : null}
      {!empty && state.failedLater && (
        <div role="alert" className="explorer-failure explorer-strip">
          <span className="body-small">{WORDS.X35}</span>
          <button type="button" className="explorer-text-control body-small" onClick={retry}>{WORDS.X33}</button>
        </div>
      )}
      {empty ? (
        <Card className="explorer-table-card">
          <div className="explorer-nothing">
            <p className="body-small">{WORDS.X141}</p>
          </div>
        </Card>
      ) : null}
      {empty ? null : (
      <DirectionCard
        direction="out"
        title={WORDS.X138[0]}
        bucket={answer.out}
        view={view}
        reading={state.reading}
        asked={state.asked}
        onPage={(outPage) => updateView({ ...view, outPage })}
        link={link}
        change={rowChange}
      />
      )}
      {empty ? null : (
      <DirectionCard
        direction="in"
        title={WORDS.X138[1]}
        bucket={answer.in}
        view={view}
        reading={state.reading}
        asked={state.asked}
        onPage={(inPage) => updateView({ ...view, inPage })}
        link={link}
        change={rowChange}
      />
      )}
      <div className="explorer-word-rel-foot-note">
        {footerLines.map((line, i) => <p key={i} className="body-small">{line}</p>)}
      </div>
    </div>
  );
}
