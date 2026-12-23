import { NavLink } from 'react-router-dom';
import { FINDINGS, RECENT, WEFTS, WORDS, fill } from '@tapestry/explorerWords';
import { FINDINGS_PATH, RECENT_PATH, WEFTS_PATH, conceptsPath, nodesPath, picturePath, healthAuditPath } from '@tapestry/explorerAddress';
import { useGraph } from './GraphContext';
import { useOnV2 } from './useSetup';

/**
 * Concepts, Nodes, Picture, Health Audit — shared between the whole graph (`K1`) and a tapestry (`K2`, P4: no Relationships tab).
 * The whole graph has Recent before them: the change entries it is made of tell no tapestry apart.
 * On firmware v2 the whole graph has two more: Findings, since the firmware's rules judge the graph whole (ADR fibercode-v2/0001), and
 * Wefts, the .weft files it is loaded from (ADR fibercode-v2/0002).
 * Uses conceptsPath / nodesPath / picturePath / healthAuditPath so clicking any tab preserves `?graph={tapestryKey}`.
 * Health Audit matches without `end`, so it stays current on each of its sub-tabs.
 */

const TAB_PATHS = [conceptsPath, nodesPath, picturePath, healthAuditPath];
const tabClass = ({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small');

export default function GraphTabs() {
  const { graphKey, tapestryName, tapestryData } = useGraph();
  const v2 = useOnV2();
  if (graphKey && tapestryData.status === 'not-found') return null;
  const labelName = graphKey ? (tapestryName || graphKey.slice(0, 8)) : WORDS.K1.title;

  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: labelName })}>
      {graphKey ? null : <NavLink to={RECENT_PATH} end className={tabClass}>{RECENT.tab}</NavLink>}
      {TAB_PATHS.map((buildPath, i) => (
        <NavLink
          key={i}
          to={buildPath(graphKey)}
          end={buildPath !== healthAuditPath}
          className={tabClass}
        >
          {WORDS.X172[i]}
        </NavLink>
      ))}
      {graphKey || !v2 ? null : <NavLink to={FINDINGS_PATH} end className={tabClass}>{FINDINGS.tab}</NavLink>}
      {graphKey || !v2 ? null : <NavLink to={WEFTS_PATH} end className={tabClass}>{WEFTS.tab}</NavLink>}
    </nav>
  );
}
