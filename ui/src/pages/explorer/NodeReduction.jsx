import { useCallback, useId, useMemo, useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { isNodeKey } from '@tapestry/explorerAddress';
import { reasonWords, reductionOf, tableOf } from '@tapestry/explorerNodeReduction';
import { readView, withView } from '@tapestry/explorerTable';
import { WORDS, fill } from '@tapestry/explorerWords';
import { reductionReasonThreads, reductionThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import { usePanels } from './PanelsContext';
import { Bars, Status } from './Reading';
import ScrollBox from './ScrollBox';
import { FAILED, IN } from './readAll';
import { useNodeReduction } from './useNodeReduction';
import { useTrailLinks } from './useTrail';

/**
 * The whole graph's Health Audit sub-tab "Node Reduction" (story graph-node-reduction #1; ADR graph-node-reduction/0001
 * Decisions 4 to 6): how many words are reduced and can be, what is in the way of the rest, then a table with a row for each
 * word. reductionOf (src/lib/explorerNodeReduction.js) gives all of it.
 *
 * It shows nothing of the graph until list-node-status is in. Then every word has its row, and the counts go on as
 * check-reduction-states answers; no row moves, and no filter reads a state or a reason, until the last word is in. When a
 * request fails, what arrived stays, and "Try again" asks for the rest. A status region says the headline once it is done.
 * A 401 or a 403 goes to the gate. It only reads, and keeps nothing.
 *
 * A count in "What is in the way", and "Show them", show those words alone: every other filter goes. The table's view stands
 * in the address. A row's name opens the word's Advanced tab "Node reduction"; a ready or reduced word's row links to its
 * Graphical View too. A word whose tapestryKey is missing, or is no UUID, has no page and no link.
 *
 * The first thread is over a word that is reduced and not out of date, the second over one that is ready (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 */

const [OPEN, HIDE, FILTERS_ON, FILTER_ON, , ALL_CONCEPTS] = WORDS.HA34;
const [SORT_BY, , ORDER, ROWS, , , CLEAR] = WORDS.HA34.slice(8);
const [TABLE, REASON, ANY, , COUNT, READY_FIRST, READY_LAST, FEWEST, MOST, NOTHING] = WORDS.HA73;
const [MANY, ONE, THINGS, SUBJECT, READING] = WORDS.HA74;
const [WAY, , , ...WAY_HEADS] = WORDS.HA62;
const NONE = WAY_HEADS.pop();
const [PICTURE, PICTURE_OF] = WORDS.HA72;
const [WORD, STATE, IN_THE_WAY] = WORDS.HA68;
const ORDERS = { state: [READY_FIRST, READY_LAST], name: [WORDS.X78[1], WORDS.X78[2]], reasons: [FEWEST, MOST] };
const SORTS = [['state', STATE], ['name', WORD], ['reasons', COUNT]];
const COLUMNS = [['name', WORD, '36%'], ['state', STATE, '18%'], ['reasons', IN_THE_WAY, '46%']].map(([key, term, width]) => ({ key, term, width, sortWords: ORDERS[key] }));
const PANEL_WORDS = { toggle: [OPEN, HIDE], filtersOn: [FILTERS_ON, FILTER_ON], clear: CLEAR, nothing: NOTHING };
const NOUN = { many: MANY, one: ONE, things: THINGS };
/** Every word, in the order of the table at first. */
const ALL = { filter: '', choice: 'all', which: 'all', also: 'all', page: 1 };

const nameOf = (row) => row.name || WORDS.X84;
const noDescription = () => null;
const number = (n) => n.toLocaleString('en-US');

function Select({ label, value, options, onChange, off, describedBy }) {
  const id = useId();
  return (
    <span className="explorer-filter">
      <label htmlFor={id} className="body-small">{label}</label>
      <select id={id} className="explorer-input body-small" value={value} disabled={off} aria-describedby={off ? describedBy : undefined} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, words]) => <option key={v} value={v}>{words}</option>)}
      </select>
    </span>
  );
}

function NameCell({ row }) {
  const { advanced } = useTrailLinks();
  const name = nameOf(row);
  return (
    <span className="explorer-reduction-name">
      {isNodeKey(row.node) ? <Link to={advanced(row.node, null, 'reduction')} className="explorer-link">{name}</Link> : <span>{name}</span>}
      {row.under && <span className="caption explorer-reduction-note">{row.under}</span>}
    </span>
  );
}

function WayCell({ row }) {
  const { nodeTab } = useTrailLinks();
  if (row.why.length) {
    return (
      <ul className="explorer-reasons">
        {row.why.map((w) => <li key={w.key}>{w.words}{w.names && <span className="explorer-reduction-note">: {w.names}</span>}</li>)}
      </ul>
    );
  }
  return (
    <span>
      <span className={row.state.key === 'reduced' ? undefined : 'explorer-reduction-note'}>{row.line}</span>
      {row.picture && isNodeKey(row.node) && (
        <>{' '}<Link to={nodeTab('graphical', row.node)} className="explorer-link explorer-reduction-picture" aria-label={fill(PICTURE_OF, { name: nameOf(row) })}>{PICTURE}</Link></>
      )}
    </span>
  );
}

/** The headline, the words out of date, how far the check is, and the four states. */
function Summary({ reduction, state, onShow, onTryAgain }) {
  const { headline, outOfDate, progress, states } = reduction;
  const every = states.reduce((n, s) => n + s.count, 0);
  return (
    <div className="explorer-reduction-summary">
      <p className="h2">{headline}</p>
      {outOfDate && (
        <p className="body-small">
          {outOfDate.line}{' '}
          <button type="button" className="explorer-text-control body-small" disabled={state === 'checking'} onClick={() => onShow({ choice: 'old' })}>{outOfDate.show}</button>
        </p>
      )}
      {progress && (
        <p className="body-small">
          {progress.line}{state === 'checking' && <>{' '}<progress max={progress.total} value={progress.done} aria-label={WORDS.HA59[1]} /></>}
        </p>
      )}
      {state === 'failed' && <FailurePanel strip title={WORDS.HA54} onTryAgain={onTryAgain} />}
      {states.length > 0 && (
        <>
          <div className="explorer-reduction-split" aria-hidden="true">
            {states.filter((s) => s.count).map((s) => <span key={s.key} className={`explorer-reduction-is-${s.key}`} style={{ width: `${(100 * s.count) / every}%` }} />)}
          </div>
          <ul className="explorer-reduction-key">
            {states.map((s) => (
              <li key={s.key}>
                <span className="h4"><span className={`explorer-reduction-dot explorer-reduction-is-${s.key}`} aria-hidden="true" />{number(s.count)}</span>
                <span className="body-small explorer-reduction-state">{s.words}</span>
                <span className="caption explorer-reduction-note">{s.note}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function CountCell({ n, words, onPress }) {
  return (
    <td className="body-small explorer-reduction-count">
      {!n ? <span className="explorer-reduction-note">{NONE}</span> : onPress ? <button type="button" className="explorer-text-control body-small" aria-label={words} onClick={onPress}>{number(n)}</button> : number(n)}
    </td>
  );
}

function InTheWay({ way, checking, onShow }) {
  const heading = useId();
  return (
    <div className="explorer-reduction-way">
      <h3 id={heading} className="body">{WAY}</h3>
      <p className="body-small explorer-reduction-note">{way.lines.join(' ')}</p>
      <ScrollBox label={WAY} className="explorer-scroll explorer-woven">
        <Loom rows=":scope > table > tbody > tr" {...reductionReasonThreads(way.reasons)} tone={way.reasons.map(() => 'white')} />
        <table className="explorer-table" aria-labelledby={heading}>
          <thead><tr>{WAY_HEADS.map((h) => <th key={h} scope="col" className="caption">{h}</th>)}</tr></thead>
          <tbody>
            {way.reasons.map((r) => (
              <tr key={r.key}>
                <th scope="row" className="body-small"><span className="explorer-reduction-name"><span>{r.words}</span><span className="caption explorer-reduction-note">{r.note}</span></span></th>
                <CountCell n={r.count} words={r.show} onPress={checking ? null : () => onShow({ also: r.key })} />
                <CountCell n={r.only} words={r.showOnly} onPress={checking ? null : () => onShow({ also: `only-${r.key}` })} />
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
    </div>
  );
}

function Shown({ answer, checked, state, retryWords }) {
  const describedBy = useId();
  const words = useRef(null);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const { folded } = usePanels();
  const reduction = useMemo(() => reductionOf(answer, checked, state, WORDS), [answer, checked, state]);
  const spec = useMemo(() => tableOf(reduction), [reduction]);
  const view = useMemo(() => readView(params, spec), [params, spec]);
  const onView = useCallback((next) => setParams((prev) => withView(prev, next, spec), { replace: true }), [setParams, spec]);
  const onShow = useCallback((next) => {
    onView({ ...view, ...ALL, ...next });
    if (words.current && words.current.focus) words.current.focus();
  }, [onView, view]);
  const columns = useMemo(() => {
    const cells = { name: (row) => <NameCell row={row} />, state: (row) => <span className="explorer-reduction-state">{row.state.words}</span>, reasons: (row) => <WayCell row={row} /> };
    return COLUMNS.map((c) => {
      if (c.key === 'name') return { ...c, cell: cells[c.key] };
      return { ...c, cell: cells[c.key], fold: (row) => <FoldedNamed term={c.term}>{cells[c.key](row)}</FoldedNamed>, foldLine: c.key === 'reasons' };
    });
  }, []);
  const checking = state === 'checking';
  // Until every word is in, what reads a state or a reason waits, and a view that asks for one shows every row.
  const choices = useMemo(() => reduction.choices.map((c) => (c.off ? { ...c, describedBy } : c)), [reduction.choices, describedBy]);
  const reasons = [['all', ANY], ...reduction.reasons.map((r) => [r.key, r.words])];
  if (!reasons.some(([key]) => key === view.also)) reasons.push([view.also, reasonWords(view.also, WORDS)]);
  const controls = (change) => (
    <>
      <Select label={WORDS.HA51[0]} value={view.which} options={[['all', ALL_CONCEPTS], ...reduction.concepts.map((c) => [c.key, c.words])]} onChange={(which) => change({ which, page: 1 })} />
      <Select label={REASON} value={view.also} options={reasons} off={checking} describedBy={describedBy} onChange={(also) => change({ also, page: 1 })} />
      <Select label={SORT_BY} value={view.sort} options={SORTS} onChange={(sort) => change({ sort, dir: 'asc', page: 1 })} />
      <Select label={ORDER} value={view.dir} options={['asc', 'desc'].map((v, i) => [v, ORDERS[view.sort][i]])} onChange={(dir) => change({ dir, page: 1 })} />
      <Select label={ROWS} value={String(view.size)} options={spec.sizes.map((n) => [String(n), String(n)])} onChange={(size) => change({ size: Number(size), page: 1 })} />
    </>
  );
  return (
    <>
      <p role="status" className="explorer-sr-only">{state === 'in' ? reduction.headline : null}</p>
      <Summary reduction={reduction} state={reduction.rows.length ? state : 'in'} onShow={onShow} onTryAgain={retryWords} />
      {reduction.way && <InTheWay way={reduction.way} checking={checking} onShow={onShow} />}
      {reduction.rows.length > 0 && (
        <>
          <h3 ref={words} tabIndex={-1} className="body explorer-reduction-words">{TABLE}</h3>
          {checking && <span id={describedBy} className="explorer-sr-only" hidden>{WORDS.HA55}</span>}
          <ExplorerTable
            rows={reduction.rows}
            view={view}
            onView={onView}
            spec={spec}
            columns={columns}
            rowThreads={reductionThreads}
            choices={choices}
            holdChoice={checking && (view.choice !== 'all' || view.also !== 'all')}
            filterLabel={WORDS.X79[1]}
            noun={NOUN}
            rowKey={(row) => row.id}
            rowName={nameOf}
            describe={noDescription}
            folded={folded}
            address={location.key}
            panel={{ ...PANEL_WORDS, controls }}
          />
        </>
      )}
    </>
  );
}

export default function NodeReduction({ onReadStatus }) {
  const { read, checked, state, retryWords } = useNodeReduction(onReadStatus);
  const reading = read.state !== IN && read.state !== FAILED;
  return (
    <div className="explorer-audit">
      <h2 className="h4 explorer-audit-title">{WORDS.HA2[3]}</h2>
      <Status caption={reading ? READING : null} />
      {reading && <Bars />}
      {read.state === FAILED && <FailurePanel title={fill(WORDS.X43, { name: SUBJECT })} onTryAgain={read.retry} />}
      {read.state === IN && <Shown answer={read.value} checked={checked} state={state} retryWords={retryWords} />}
    </div>
  );
}
