import { Navigate, NavLink, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { HEALTH_AUDIT_PARTS, healthAuditPath } from '@tapestry/explorerAddress';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { WORDS, fill } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import GraphFailurePanel from './GraphFailurePanel';
import GraphHead from './GraphHead';
import PageColumns from './PageColumns';
import PageLine from './PageLine';
import HealthAuditOverview from './HealthAuditOverview';
import JsonSchemasAudit from './JsonSchemasAudit';
import NodeReduction from './NodeReduction';
import NodeStatus from './NodeStatus';
import NoNode from './NoNode';

/**
 * /explorer/health-audit (with optional `?graph={tapestryKey}`): GraphHead in the left column and a card whose top row holds
 * the Health Audit's sub-tabs, "Overview", "Node Status", "JSON Schemas and Property Trees" and "Node Reduction" (HA2),
 * and under it the sub-tab in view, through <Outlet>. For the whole graph, "Overview" (HealthAuditOverview.jsx), "Node
 * Status" (NodeStatus.jsx), "JSON Schemas and Property Trees" (JsonSchemasAudit.jsx) and "Node Reduction"
 * (NodeReduction.jsx) are built. Every sub-tab of a tapestry is a placeholder until it is designed.
 * The page reads nothing of its own, so a tapestry that is not found, or a graph the Explorer cannot reach, shows what
 * the other graph tabs show.
 */
export default function HealthAuditPage() {
  const { graphKey, tapestryData, retryTapestry } = useGraph();
  const context = useOutletContext();

  if (graphKey && tapestryData.status === 'not-found') {
    return <div className="explorer-phone-page" data-explorer-phone=""><PageLine /><NoNode tapestryKey={graphKey} /></div>;
  }
  if (graphKey && tapestryData.status === 'error' && isGraphFailure(tapestryData.failure)) {
    return <div className="explorer-phone-page" data-explorer-phone=""><PageLine /><GraphFailurePanel failure={tapestryData.failure} onTryAgain={retryTapestry} /></div>;
  }

  const tabs = (
    <nav className="explorer-tabs explorer-health-audit-tabs" aria-label={fill(WORDS.L4, { name: WORDS.X172[3] })}>
      {HEALTH_AUDIT_PARTS.map((part, i) => (
        <NavLink
          key={part}
          to={healthAuditPath(graphKey, part)}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          <span className="explorer-tab-words">{WORDS.HA2[i]}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <PageColumns head={<GraphHead title={WORDS.X172[3]} />} controls={tabs} title={WORDS.X172[3]} phone>
      <div className="explorer-health-audit-panel explorer-picture-card">
        <Outlet context={context} />
      </div>
    </PageColumns>
  );
}

// The sub-tabs whose plan is one line, under HA1.
const PLAN_LINES = { 'node-status': WORDS.HA8, 'json-schemas': WORDS.HA10, 'node-reduction': WORDS.HA9 };

/**
 * One sub-tab of the Health Audit, a placeholder: its name as the card's title, then HA1. A tapestry's "Overview" then says what it
 * will show: the checks (HA3, HA4, the fourth holding HA5) and the stats (HA6, HA7). Each other sub-tab says what it
 * will show in one line: "Node Status" HA8, "JSON Schemas and Property Trees" HA10, "Node Reduction" HA9.
 */
export function HealthAuditPart({ part }) {
  const i = HEALTH_AUDIT_PARTS.indexOf(part);
  return (
    <>
      <div className="explorer-health-audit-head">
        <h2 className="h4">{WORDS.HA2[i < 0 ? 0 : i]}</h2>
        <p className="body-small">{WORDS.HA1}</p>
      </div>
      {part === 'overview' && <HealthAuditOverviewPlan />}
      {PLAN_LINES[part] && (
        <div className="explorer-health-audit-plan body-small">
          <p>{PLAN_LINES[part]}</p>
        </div>
      )}
    </>
  );
}

/** What the Overview will show, as two lists: the checks, then the stats. */
function HealthAuditOverviewPlan() {
  return (
    <div className="explorer-health-audit-plan body-small">
      <p>{WORDS.HA3}</p>
      <ul>
        {WORDS.HA4.map((check, i) => (
          <li key={check}>
            <span>{check}</span>
            {i === 3 && (
              <ul>
                <li>{WORDS.HA5}</li>
              </ul>
            )}
          </li>
        ))}
      </ul>
      <p>{WORDS.HA6}</p>
      <ul>
        {WORDS.HA7.map((stat) => <li key={stat}>{stat}</li>)}
      </ul>
    </div>
  );
}

/** "Overview": the checks and their results for the whole graph, and the placeholder with a tapestry in view. */
export function HealthAuditOverviewTab() {
  const { graphKey } = useGraph();
  const { onReadStatus } = useOutletContext();
  return graphKey ? <HealthAuditPart part="overview" /> : <HealthAuditOverview onReadStatus={onReadStatus} />;
}

/** "Node Status": every word and orphan for the whole graph, and the placeholder with a tapestry in view. */
export function HealthAuditNodeStatus() {
  const { graphKey } = useGraph();
  const { onReadStatus } = useOutletContext();
  return graphKey ? <HealthAuditPart part="node-status" /> : <NodeStatus onReadStatus={onReadStatus} />;
}

/** "JSON Schemas and Property Trees": the audit for the whole graph, and the placeholder with a tapestry in view. */
export function HealthAuditJsonSchemas() {
  const { graphKey } = useGraph();
  const { onReadStatus } = useOutletContext();
  return graphKey ? <HealthAuditPart part="json-schemas" /> : <JsonSchemasAudit onReadStatus={onReadStatus} />;
}

/** "Node Reduction": every word for the whole graph, and the placeholder with a tapestry in view. */
export function HealthAuditNodeReduction() {
  const { graphKey } = useGraph();
  const { onReadStatus } = useOutletContext();
  return graphKey ? <HealthAuditPart part="node-reduction" /> : <NodeReduction onReadStatus={onReadStatus} />;
}

/** Any other path under /explorer/health-audit opens "Overview", the query (and so ?graph=) kept, with replace. */
export function HealthAuditToOverview() {
  const { search } = useLocation();
  return <Navigate to={`${healthAuditPath()}${search}`} replace />;
}
