import { NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { conceptsPath, nodesPath, picturePath, healthAuditPath } from '@tapestry/explorerAddress';
import { useGraph } from './GraphContext';

/**
 * Concepts, Nodes, Picture, Health Audit — shared between the whole graph (`K1`) and a tapestry (`K2`, P4: no Relationships tab).
 * Uses conceptsPath / nodesPath / picturePath / healthAuditPath so clicking any tab preserves `?graph={tapestryKey}`.
 * Health Audit matches without `end`, so it stays current on each of its sub-tabs.
 */

const TAB_PATHS = [conceptsPath, nodesPath, picturePath, healthAuditPath];

export default function GraphTabs() {
  const { graphKey, tapestryName, tapestryData } = useGraph();
  if (graphKey && tapestryData.status === 'not-found') return null;
  const labelName = graphKey ? (tapestryName || graphKey.slice(0, 8)) : WORDS.K1.title;

  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: labelName })}>
      {TAB_PATHS.map((buildPath, i) => (
        <NavLink
          key={i}
          to={buildPath(graphKey)}
          end={buildPath !== healthAuditPath}
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          {WORDS.X172[i]}
        </NavLink>
      ))}
    </nav>
  );
}
