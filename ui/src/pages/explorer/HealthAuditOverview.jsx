import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { healthAuditPath } from '@tapestry/explorerAddress';
import { overviewOf } from '@tapestry/explorerGraphHealth';
import { auditOf } from '@tapestry/explorerJsonSchemas';
import { statusOf } from '@tapestry/explorerNodeStatus';
import { WORDS, fill } from '@tapestry/explorerWords';
import { markThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import { Bars, Status } from './Reading';
import { FAILED, IN } from './readAll';
import { useJsonSchemas } from './useJsonSchemas';
import { useNodeStatus } from './useNodeStatus';

/**
 * The whole graph's Health Audit sub-tab "Overview" (stories graph-health-overview #1 and #3; ADRs
 * graph-health-overview/0001 Decision 4 and graph-health-overview/0003): one line for all the checks, a row for each, on
 * the look of a concept's own Health Audit tab, then the database stats planned (HA39, HA7). overviewOf
 * (src/lib/explorerGraphHealth.js) gives the line and the rows.
 *
 * It sends what "JSON Schemas and Property Trees" and "Node Status" send, side by side, and counts as they do. A row shows
 * its result as soon as it is in, and links each kind of row to its place in the sub-tab. Until then it says that it reads;
 * a failed read shows the failure panel in each row that needs it. The line is a status region, "Checking…" until every
 * check has ended. A 401 or a 403 goes to the gate. It only reads, and keeps nothing.
 */

const SCHEMAS = WORDS.HA36[3];
const NODES = WORDS.HA52[3];
const pathOf = ({ part, choice }) => `${healthAuditPath(null, part)}${choice ? `?choice=${choice}` : ''}`;

function Result({ row }) {
  return (
    <>
      <p className="body-small">{row.line}</p>
      {row.links.length > 0 && (
        <p className="explorer-health-links body-small">
          {row.links.map((l) => <Link key={l.words} to={pathOf(l)} className="explorer-link">{l.words}</Link>)}
        </p>
      )}
    </>
  );
}

/** The JSON Schemas' row in its three states. Its status region stands in each, so a screen reader hears a retry. */
function JsonSchemas({ read, row }) {
  const reading = row.state === 'reading';
  return (
    <>
      <Status caption={reading ? fill(WORDS.X85[3], { name: SCHEMAS }) : null} />
      {reading && <Bars />}
      {row.state === 'failed' && <FailurePanel title={fill(WORDS.X43, { name: SCHEMAS })} onTryAgain={read.retry} />}
      {row.state === 'in' && <Result row={row} />}
    </>
  );
}

/** A row of Node Status's. One read answers all four, so one of them alone is an alert when it fails. */
function NodeCheck({ row, onReadAgain, onCheckAgain }) {
  if (row.state === 'reading') return <p className="body-small">{fill(WORDS.X85[3], { name: NODES })}</p>;
  if (row.state === 'failed') return <FailurePanel strip quiet={row.id !== 'orphans'} title={fill(WORDS.X43, { name: NODES })} onTryAgain={onReadAgain} />;
  return (
    <>
      <Result row={row} />
      {row.state === 'stopped' && <FailurePanel strip title={WORDS.HA54} onTryAgain={onCheckAgain} />}
    </>
  );
}

const stateOf = (read) => (read.state === IN || read.state === FAILED ? read.state : 'reading');

export default function HealthAuditOverview({ onReadStatus }) {
  const schemas = useJsonSchemas(onReadStatus);
  const { read: nodes, checked, state: words, retryWords } = useNodeStatus(onReadStatus);
  const audit = useMemo(() => (schemas.state === IN ? auditOf(schemas.rows, WORDS) : null), [schemas.state, schemas.rows]);
  const status = useMemo(() => (nodes.state === IN ? statusOf(nodes.value, checked, words, WORDS) : null), [nodes.state, nodes.value, checked, words]);
  const { line, rows } = overviewOf({ schemas: { state: stateOf(schemas), audit }, nodes: { state: stateOf(nodes), status, words } }, WORDS);
  return (
    <div className="explorer-audit-overview">
      <h2 className="h4">{WORDS.HA2[0]}</h2>
      <Status look="body explorer-audit-line" caption={line} />
      <div className="explorer-woven explorer-woven-list">
        <Loom rows=":scope > ol > li" {...markThreads(rows.map((row) => row.mark))} tone={rows.map(() => 'white')} />
        <ol className="explorer-reduction-rows explorer-health-rows">
          {rows.map((row) => (
            <li key={row.id} className={row.mark ? 'explorer-reduction-row' : 'explorer-reduction-row explorer-audit-row-stacked'}>
              {row.mark && <Mark mark={row.mark} />}
              <h3 className="body-small explorer-reduction-label">{row.label}</h3>
              <div className={row.mark ? 'explorer-reduction-under explorer-health-entry' : 'explorer-health-entry'}>
                {row.id === 'jsonSchemas' ? <JsonSchemas read={schemas} row={row} /> : <NodeCheck row={row} onReadAgain={nodes.retry} onCheckAgain={retryWords} />}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <h3 className="body-small">{WORDS.HA39}</h3>
      <div className="explorer-health-audit-plan body-small">
        <p>{WORDS.HA15}</p>
        <ul>
          {WORDS.HA7.map((stat) => <li key={stat}>{stat}</li>)}
        </ul>
      </div>
    </div>
  );
}
