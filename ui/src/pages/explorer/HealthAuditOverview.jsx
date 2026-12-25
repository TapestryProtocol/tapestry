import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { healthAuditPath } from '@tapestry/explorerAddress';
import { overviewOf } from '@tapestry/explorerGraphHealth';
import { auditOf } from '@tapestry/explorerJsonSchemas';
import { WORDS, fill } from '@tapestry/explorerWords';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import { Bars, Status } from './Reading';
import { FAILED, IN } from './readAll';
import { useJsonSchemas } from './useJsonSchemas';

/**
 * The whole graph's Health Audit sub-tab "Overview" (story graph-health-overview #1; ADR graph-health-overview/0001
 * Decision 4): a row for each of the audit's checks, on the look of a concept's own Health Audit tab, then the database
 * stats planned (HA39, HA7). overviewOf (src/lib/explorerGraphHealth.js) gives the rows.
 *
 * One check is built, "JSON Schemas and Property Trees". Its row shows the sub-tab's own sentence and counts, and each
 * kind of problem links to its rows there. Until every page of the read is in, the row says that it reads; a failed read
 * shows the failure panel in the row. Neither shows a mark or a count, and the rest of the tab stands meanwhile. A 401 or
 * a 403 goes to the gate. It only reads, and keeps nothing.
 */

const SUBJECT = WORDS.HA36[3];
const TABLE = healthAuditPath(null, 'json-schemas');

function Result({ row }) {
  return (
    <>
      {row.line && <p className="body-small">{row.line}</p>}
      {row.links.length > 0 && (
        <p className="explorer-health-links body-small">
          {row.links.map((l) => <Link key={l.words} to={l.choice ? `${TABLE}?choice=${l.choice}` : TABLE} className="explorer-link">{l.words}</Link>)}
        </p>
      )}
    </>
  );
}

/** The built check's row in its three states. Its status region stands in each, so a screen reader hears a retry. */
function JsonSchemas({ read, row }) {
  const reading = read.state !== IN && read.state !== FAILED;
  return (
    <>
      <Status caption={reading ? fill(WORDS.X85[3], { name: SUBJECT }) : null} />
      {reading && <Bars />}
      {read.state === FAILED && <FailurePanel title={fill(WORDS.X43, { name: SUBJECT })} onTryAgain={read.retry} />}
      {read.state === IN && <Result row={row} />}
    </>
  );
}

export default function HealthAuditOverview({ onReadStatus }) {
  const read = useJsonSchemas(onReadStatus);
  const isIn = read.state === IN;
  const rows = useMemo(() => overviewOf(isIn ? auditOf(read.rows, WORDS) : null, WORDS), [isIn, read.rows]);
  return (
    <div className="explorer-audit-overview">
      <h2 className="h4">{WORDS.HA2[0]}</h2>
      <ol className="explorer-reduction-rows explorer-health-rows">
        {rows.map((row) => (
          <li key={row.id} className={row.id === 'jsonSchemas' && !row.mark ? 'explorer-reduction-row explorer-audit-row-stacked' : 'explorer-reduction-row'}>
            {row.mark && <Mark mark={row.mark} />}
            <h3 className="body-small explorer-reduction-label">{row.label}</h3>
            <div className={row.mark ? 'explorer-reduction-under explorer-health-entry' : 'explorer-health-entry'}>
              {row.id === 'jsonSchemas' ? <JsonSchemas read={read} row={row} /> : <Result row={row} />}
            </div>
          </li>
        ))}
      </ol>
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
