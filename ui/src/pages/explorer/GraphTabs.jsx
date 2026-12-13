import { NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { CONCEPTS_PATH, NODES_PATH, PICTURE_PATH } from '@tapestry/explorerAddress';

/**
 * The whole graph's tabs (story tapestry-explorer-nodes/1; story tapestry-explorer-search-tapestries/3; design guide
 * B24): X172's three links, "Concepts", "Nodes" and "Picture", each a router link to its own address, so a press adds
 * an entry to the browser's history. They stand in a nav named by L4 with the page's title, as a concept's tabs do
 * (Tabs.jsx), and the tab in view carries aria-current="page".
 */
const PATHS = [CONCEPTS_PATH, NODES_PATH, PICTURE_PATH];

export default function GraphTabs() {
  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: WORDS.K1.title })}>
      {PATHS.map((to, i) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          {WORDS.X172[i]}
        </NavLink>
      ))}
    </nav>
  );
}
