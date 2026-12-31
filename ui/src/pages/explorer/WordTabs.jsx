import { Link, NavLink } from 'react-router-dom';
import { GRAPHICAL_WORDS } from '@tapestry/explorerConceptGraph';
import { WORDS, fill } from '@tapestry/explorerWords';
import { NODE_TABS } from '@tapestry/explorerAddress';
import { useTrailLinks } from './useTrail';

/**
 * A word's tab bar (ADR tapestry-explorer-connections/0002 Decisions 2 and 4; design guide P7, B10):
 * left-to-right "Overview", "Relationships" and "Graphical View" router links and "Advanced" (X126[2]), a quiet router
 * link to the node's Advanced, its route and from kept (ADR tapestry-explorer-nodes/0004 Decision 8). It is a Link, not
 * a NavLink: Advanced keeps the node's own path, so a NavLink would read as current on Overview.
 *
 * "Graphical View" draws a word's Atoms (ADR node-reduction-verdict/0003 Decision 5), so a node that is no word gets
 * `word={false}` and no such tab. Its tabs stand in a row, with a flexible gap before "Advanced".
 */
const LABELS = { overview: WORDS.X126[0], relationships: WORDS.X126[1], graphical: GRAPHICAL_WORDS.tab };

export default function WordTabs({ nodeKey, title, from, word = true }) {
  const { nodeTab, advanced } = useTrailLinks();
  const label = fill(WORDS.L4, { name: typeof title === 'string' && title !== '' ? title : WORDS.X84 });
  return (
    <nav className="explorer-tabs" aria-label={label}>
      {NODE_TABS.filter((tab) => word || tab !== 'graphical').map((tab) => (
        <NavLink
          key={tab}
          to={nodeTab(tab, nodeKey, from)}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          <span className="explorer-tab-words">{LABELS[tab]}</span>
        </NavLink>
      ))}
      {word ? null : <span className="explorer-spacer" />}
      <Link to={advanced(nodeKey, from)} className="explorer-tab body-small"><span className="explorer-tab-words">{WORDS.X126[2]}</span></Link>
    </nav>
  );
}
