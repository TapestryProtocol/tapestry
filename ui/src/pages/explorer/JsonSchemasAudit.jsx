import { useCallback, useId, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { auditOf, TABLE } from '@tapestry/explorerJsonSchemas';
import { readView, withView } from '@tapestry/explorerTable';
import { schemaThreads } from '@tapestry/threads';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import Mark from './Mark';
import { usePanels } from './PanelsContext';
import { Bars, Status } from './Reading';
import { FAILED, IN } from './readAll';
import { useJsonSchemas } from './useJsonSchemas';
import { useTrailLinks } from './useTrail';

/**
 * The whole graph's Health Audit sub-tab "JSON Schemas and Property Trees" (story graph-health-audit #1; ADR
 * graph-health-audit/0001 Decision 5, Amendment 1): how many JSON Schemas match their property trees, then a table with
 * one row for each. auditOf (src/lib/explorerJsonSchemas.js) gives the summary, the choices and the rows.
 *
 * It reads graph check-json-schemas to the end when it opens, and shows no count and no row until every page is in, so no
 * count is ever of part of the graph. A failed page shows the failure panel, and "Try again" reads from the first page. A
 * 401 or a 403 goes to the gate. It only reads, and keeps nothing: opening it again checks again.
 *
 * The table's view stands in the address. Its panel, closed at first, holds the filters, the sort, the order and the rows
 * a page. A row's one link is its concept's name, to that concept's own Health Audit tab, or to its Overview when it has
 * no superset and so no such tab.
 *
 * The first thread is over a JSON Schema that matches its property tree, the second over one that differs (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 */

const [OPEN, HIDE, FILTERS_ON, FILTER_ON, WHICH, ...PANEL] = WORDS.HA34;
const WHICH_WORDS = PANEL.slice(0, 3);
const [SORT_BY, ANY_PROBLEM, ORDER, ROWS, PROBLEMS_FIRST, PROBLEMS_LAST, CLEAR] = PANEL.slice(3);
const [, A_TO_Z, Z_TO_A, LOW_TO_HIGH, HIGH_TO_LOW] = WORDS.X78;
const [MANY, ONE, THINGS, SUBJECT] = WORDS.HA36;

const PROBLEMS = [PROBLEMS_FIRST, PROBLEMS_LAST];
/** Each sort's two orders in words. */
const ORDERS = { problem: PROBLEMS, name: [A_TO_Z, Z_TO_A], schema: PROBLEMS, primary: PROBLEMS, tree: [LOW_TO_HIGH, HIGH_TO_LOW], match: PROBLEMS };
/** The columns, HA29's words in order, each a sort of the table's after the first, "Any problem". */
const COLUMNS = TABLE.sorts.slice(1).map((key, i) => ({ key, term: WORDS.HA29[i], width: ['28%', '14%', '16%', '17%', '25%'][i], sortWords: ORDERS[key] }));
const PANEL_WORDS = { toggle: [OPEN, HIDE], filtersOn: [FILTERS_ON, FILTER_ON], clear: CLEAR, nothing: WORDS.HA35 };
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

function Controls({ view, change }) {
  return (
    <>
      <Select label={WHICH} value={view.which} options={TABLE.which.values.map((v, i) => [v, WHICH_WORDS[i]])} onChange={(which) => change({ which, page: 1 })} />
      <Select label={SORT_BY} value={view.sort} options={TABLE.sorts.map((v, i) => [v, i ? WORDS.HA29[i - 1] : ANY_PROBLEM])} onChange={(sort) => change({ sort, dir: 'asc', page: 1 })} />
      <Select label={ORDER} value={view.dir} options={['asc', 'desc'].map((v, i) => [v, ORDERS[view.sort][i]])} onChange={(dir) => change({ dir, page: 1 })} />
      <Select label={ROWS} value={String(view.size)} options={TABLE.sizes.map((n) => [String(n), String(n)])} onChange={(size) => change({ size: Number(size), page: 1 })} />
    </>
  );
}

function Cell({ cell }) {
  return (
    <span className="explorer-mark-cell">
      <Mark mark={cell.mark} words={cell.words} />
      {cell.line && <span>{cell.line}</span>}
    </span>
  );
}

function NameCell({ row, link }) {
  const to = link({ concept: row.concept, tab: row.hasSuperset ? 'health-audit' : 'overview' }, { name: row.name });
  return (
    <span className="explorer-mark-cell">
      <span>
        <Link {...to} className="explorer-link">{row.name || <span className="caption">{WORDS.X84}</span>}</Link>
        {row.of && <span className="caption explorer-row-of">{` ${row.of}`}</span>}
      </span>
      {row.of && <Mark mark="fails" words={WORDS.HA30[4]} />}
    </span>
  );
}

function Audit({ concepts }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const { link } = useTrailLinks();
  const { folded } = usePanels();
  const view = useMemo(() => readView(params, TABLE), [params]);
  const onView = useCallback((next) => setParams((prev) => withView(prev, next, TABLE), { replace: true }), [setParams]);
  const { summary, choices, without, rows } = useMemo(() => auditOf(concepts, WORDS), [concepts]);
  const columns = useMemo(() => {
    const cells = {
      name: (row) => <NameCell row={row} link={link} />,
      tree: (row) => row.tree.words,
    };
    return COLUMNS.map((c) => {
      const cell = cells[c.key] || ((row) => <Cell cell={row[c.key]} />);
      if (c.key === 'name') return { ...c, cell };
      return { ...c, cell, fold: (row) => <FoldedNamed term={c.term}>{cell(row)}</FoldedNamed>, foldLine: c.key === 'match' };
    });
  }, [link]);
  return (
    <>
      <p className="h2 explorer-audit-summary">{summary}</p>
      <ExplorerTable
        rows={rows}
        view={view}
        onView={onView}
        spec={TABLE}
        columns={columns}
        rowThreads={schemaThreads}
        choices={choices}
        choicesNote={without && <p className="body-small explorer-audit-without">{without}</p>}
        filterLabel={WORDS.X79[0]}
        noun={NOUN}
        rowKey={(row) => row.key}
        rowName={nameOf}
        describe={noDescription}
        wide
        folded={folded}
        address={location.key}
        panel={{ ...PANEL_WORDS, controls: (change) => <Controls view={view} change={change} /> }}
      />
    </>
  );
}

export default function JsonSchemasAudit({ onReadStatus }) {
  const read = useJsonSchemas(onReadStatus);
  const reading = read.state !== IN && read.state !== FAILED;
  return (
    <div className="explorer-audit">
      <h2 className="h4 explorer-audit-title">{WORDS.HA2[2]}</h2>
      <Status caption={reading ? fill(WORDS.X85[3], { name: SUBJECT }) : null} />
      {reading && <Bars />}
      {read.state === FAILED && <FailurePanel title={fill(WORDS.X43, { name: SUBJECT })} onTryAgain={read.retry} />}
      {read.state === IN && <Audit concepts={read.rows} />}
    </div>
  );
}
