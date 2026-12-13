import { Link, NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { NODE_TABS } from '@tapestry/explorerAddress';
import { useTrailLinks } from './useTrail';

/**
 * A word's tab bar (ADR tapestry-explorer-connections/0002 Decisions 2 and 4; design guide P7, B10):
 * left-to-right "Overview" and "Relationships" router links, a flexible gap, and "Advanced" (X126[2]), a quiet router
 * link to the node's Advanced, its route and from kept (ADR tapestry-explorer-nodes/0004 Decision 8). It is a Link, not
 * a NavLink: Advanced keeps the node's own path, so a NavLink would read as current on Overview.
 */
export default function WordTabs({ nodeKey, title, from }) {
  const { nodeTab, advanced } = useTrailLinks();
  const label = fill(WORDS.L4, { name: typeof title === 'string' && title !== '' ? title : WORDS.X84 });
  return (
    <nav className="explorer-tabs" aria-label={label}>
      {NODE_TABS.map((tab, i) => (
        <NavLink
          key={tab}
          to={nodeTab(tab, nodeKey, from)}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          {WORDS.X126[i]}
        </NavLink>
      ))}
      <span className="explorer-spacer" />
      <Link to={advanced(nodeKey, from)} className="explorer-tab body-small">{WORDS.X126[2]}</Link>
    </nav>
  );
}
