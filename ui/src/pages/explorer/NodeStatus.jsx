import { useCallback, useId, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { isNodeKey } from '@tapestry/explorerAddress';
import { WORDS, fill } from '@tapestry/explorerWords';
import { statusOf, tableOf } from '@tapestry/explorerNodeStatus';
import { readView, withView } from '@tapestry/explorerTable';
import { markThreads, statusThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import Mark from './Mark';
import { usePanels } from './PanelsContext';
import { Bars, Status } from './Reading';
import { FAILED, IN } from './readAll';
import { useNodeStatus } from './useNodeStatus';
import { useTrailLinks } from './useTrail';

/**
 * The whole graph's Health Audit sub-tab "Node Status" (story graph-health-overview #2; ADR graph-health-overview/0002
 * Decision 5): four checks, then a table with a row for each word and orphan. statusOf (src/lib/explorerNodeStatus.js)
 * gives the checks, the lines, the choices and the rows.
 *
 * It shows nothing of the graph until list-node-status is in. Then three checks and the table stand, and Validation counts
 * on as check-validation answers; no row moves until the last word is in. When a request fails, what arrived stays, and
 * "Try again" asks for the rest. A status region says Validation's sentence once it is done, for a screen reader. A 401 or
 * a 403 goes to the gate. It only reads, and keeps nothing.
 *
 * The table's view stands in the address, as the JSON Schemas table's does. A row's one link is its name, to the node's own
 * page; a node whose tapestryKey is missing, or is no UUID, has no such page and no link.
 *
 * The first thread is over a word that passes its checks, the second over one that is reduced (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 */

const [OPEN, HIDE, FILTERS_ON, FILTER_ON, , ALL_CONCEPTS] = WORDS.HA34;
const [SORT_BY, ANY_PROBLEM, ORDER, ROWS, PROBLEMS_FIRST, PROBLEMS_LAST, CLEAR] = WORDS.HA34.slice(8);
const [CONCEPT, REDUCED_FIRST, REDUCED_LAST, NOTHING] = WORDS.HA51;
const [MANY, ONE, THINGS, SUBJECT] = WORDS.HA52;
const PROBLEMS = [PROBLEMS_FIRST, PROBLEMS_LAST];
const ORDERS = { problem: PROBLEMS, name: [WORDS.X78[1], WORDS.X78[2]], orphan: PROBLEMS, validation: PROBLEMS, key: PROBLEMS, reduced: [REDUCED_FIRST, REDUCED_LAST] };
const KEYS = ['name', 'orphan', 'validation', 'key', 'reduced'];
const COLUMNS = KEYS.map((key, i) => ({ key, term: WORDS.HA48[i], width: ['34%', '12%', '26%', '15%', '13%'][i], sortWords: ORDERS[key] }));
const PANEL_WORDS = { toggle: [OPEN, HIDE], filtersOn: [FILTERS_ON, FILTER_ON], clear: CLEAR, nothing: NOTHING };
const NOUN = { many: MANY, one: ONE, things: THINGS };

const nameOf = (row) => row.name || WORDS.X84;
const noDescription = () => null;

function Select({ label, value, options, onChange }) {
  const id = useId();
  return (
    <span className="explorer-filter">
      <label htmlFor={id} className="body-small">{label}</label>
      <select id={id} className="explorer-input body-small" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, words]) => <option key={v} value={v}>{words}</option>)}
      </select>
    </span>
  );
}

function Cell({ cell }) {
  return (
    <span className="explorer-mark-cell">
      {cell.mark ? <Mark mark={cell.mark} words={cell.words} /> : <span className="caption">{cell.words}</span>}
      {cell.line && <span>{cell.line}</span>}
    </span>
  );
}

function NameCell({ row, link }) {
  const name = row.name || <span className="caption">{WORDS.X84}</span>;
  return (
    <span className="explorer-mark-cell">
      {row.node && isNodeKey(row.node) ? <Link {...link({ node: row.node }, { name: row.name })} className="explorer-link">{name}</Link> : <span>{name}</span>}
      {row.under && <span className="caption">{row.under}</span>}
    </span>
  );
}

function Checks({ checks, state, onTryAgain }) {
  return (
    <div className="explorer-woven explorer-woven-list explorer-status-checks-box">
      <Loom rows=":scope > ol > li" {...markThreads(checks.map((c) => c.mark))} tone={checks.map(() => 'white')} />
      <ol className="explorer-reduction-rows explorer-health-rows explorer-status-checks">
        {checks.map((c) => (
          <li key={c.id} className={c.mark ? 'explorer-reduction-row' : 'explorer-reduction-row explorer-audit-row-stacked'}>
            {c.mark && <Mark mark={c.mark} />}
            <h3 className="body-small explorer-reduction-label">{c.label}</h3>
            <div className={c.mark ? 'explorer-reduction-under explorer-health-entry' : 'explorer-health-entry'}>
              <p className="body-small">{c.line}</p>
              {c.id === 'validation' && state === 'failed' && <FailurePanel strip title={WORDS.HA54} onTryAgain={onTryAgain} />}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Nodes({ status }) {
  const describedBy = useId();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const { link } = useTrailLinks();
  const { folded } = usePanels();
  const spec = useMemo(() => tableOf(status), [status]);
  const view = useMemo(() => readView(params, spec), [params, spec]);
  const onView = useCallback((next) => setParams((prev) => withView(prev, next, spec), { replace: true }), [setParams, spec]);
  const columns = useMemo(() => {
    const cells = {
      name: (row) => <NameCell row={row} link={link} />,
      key: (row) => <Cell cell={row.unique} />,
      reduced: (row) => row.reduced.words,
    };
    return COLUMNS.map((c) => {
      const cell = cells[c.key] || ((row) => <Cell cell={row[c.key]} />);
      if (c.key === 'name') return { ...c, cell };
      return { ...c, cell, fold: (row) => <FoldedNamed term={c.term}>{cell(row)}</FoldedNamed>, foldLine: c.key === 'validation' };
    });
  }, [link]);
  // Until every word is in, the choices that read validation wait, and a view that asks for one shows every row.
  const choices = useMemo(() => status.choices.map((c) => (c.off ? { ...c, describedBy } : c)), [status.choices, describedBy]);
  const waits = choices.some((c) => c.off);
  const controls = (change) => (
    <>
      <Select label={CONCEPT} value={view.which} options={[['all', ALL_CONCEPTS], ...status.concepts.map((c) => [c.key, c.words])]} onChange={(which) => change({ which, page: 1 })} />
      <Select label={SORT_BY} value={view.sort} options={spec.sorts.map((v, i) => [v, i ? WORDS.HA48[i - 1] : ANY_PROBLEM])} onChange={(sort) => change({ sort, dir: 'asc', page: 1 })} />
      <Select label={ORDER} value={view.dir} options={['asc', 'desc'].map((v, i) => [v, ORDERS[view.sort][i]])} onChange={(dir) => change({ dir, page: 1 })} />
      <Select label={ROWS} value={String(view.size)} options={spec.sizes.map((n) => [String(n), String(n)])} onChange={(size) => change({ size: Number(size), page: 1 })} />
    </>
  );
  return (
    <>
      {waits && <span id={describedBy} className="explorer-sr-only" hidden>{WORDS.HA55}</span>}
      <ExplorerTable
        rows={status.rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        rowThreads={statusThreads}
        choices={choices}
        holdChoice={choices.some((c) => c.off && c.key === view.choice)}
        filterLabel={WORDS.X79[1]}
        noun={NOUN}
        rowKey={(row) => row.id}
        rowName={nameOf}
        describe={noDescription}
        wide
        folded={folded}
        address={location.key}
        panel={{ ...PANEL_WORDS, controls }}
      />
    </>
  );
}

function Shown({ answer, checked, state, retryWords }) {
  const status = useMemo(() => statusOf(answer, checked, state, WORDS), [answer, checked, state]);
  return (
    <>
      <p role="status" className="explorer-sr-only">{answer.listed && state === 'in' ? status.checks[1].line : null}</p>
      <Checks checks={status.checks} state={state} onTryAgain={retryWords} />
      {status.lines.map((line) => <p key={line} className="body-small explorer-audit-without">{line}</p>)}
      {answer.listed && <Nodes status={status} />}
    </>
  );
}

export default function NodeStatus({ onReadStatus }) {
  const { read, checked, state, retryWords } = useNodeStatus(onReadStatus);
  const reading = read.state !== IN && read.state !== FAILED;
  return (
    <div className="explorer-audit">
      <h2 className="h4 explorer-audit-title">{WORDS.HA2[1]}</h2>
      <Status caption={reading ? fill(WORDS.X85[3], { name: SUBJECT }) : null} />
      {reading && <Bars />}
      {read.state === FAILED && <FailurePanel title={fill(WORDS.X43, { name: SUBJECT })} onTryAgain={read.retry} />}
      {read.state === IN && <Shown answer={read.value} checked={checked} state={state} retryWords={retryWords} />}
    </div>
  );
}
