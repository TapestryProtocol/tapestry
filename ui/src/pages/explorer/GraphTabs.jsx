import { NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { conceptsPath, nodesPath, picturePath } from '@tapestry/explorerAddress';
import { useGraph } from './GraphContext';

/**
 * The whole graph's tabs (story tapestry-explorer-nodes/1; story tapestry-explorer-search-tapestries/3; design guide
 * B24): X172's three links, "Concepts", "Nodes" and "Picture", each a router link to its own address, so a press adds
 * an entry to the browser's history. They stand in a nav named by L4 with the page's title, as a concept's tabs do
 * (Tabs.jsx), and the tab in view carries aria-current="page".
 */
const TAB_PATHS = [conceptsPath, nodesPath, picturePath];

export default function GraphTabs() {
  const { graphKey } = useGraph();
  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: WORDS.K1.title })}>
      {TAB_PATHS.map((buildPath, i) => (
        <NavLink
          key={i}
          to={buildPath(graphKey)}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          {WORDS.X172[i]}
        </NavLink>
      ))}
    </nav>
  );
}
