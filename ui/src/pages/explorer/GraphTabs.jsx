import { NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { CONCEPTS_PATH, NODES_PATH } from '@tapestry/explorerAddress';

/**
 * The whole graph's tabs (story tapestry-explorer-nodes/1; ADR tapestry-explorer-nodes/0001 Decision 7; design guide
 * B24): X172's first two, "Concepts" and "Nodes", each a router link to its own address, so a press adds an entry to the
 * browser's history. They stand in a nav named by L4 with the page's title, as a concept's tabs do (Tabs.jsx), and the
 * tab in view carries aria-current="page". The Concepts page and the Nodes page each draw them under the title.
 */
const PATHS = [CONCEPTS_PATH, NODES_PATH];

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
