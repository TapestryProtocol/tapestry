import { NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { TABS, conceptPath } from '@tapestry/explorerAddress';

/**
 * A concept's tabs (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4; design
 * guide B24): X177's first six, one for each entry of TABS, each a router link to its own address, so a press adds an
 * entry to the browser's history. They stand in a nav named by L4 with the page's title. The tab in view carries
 * aria-current="page"; "Overview" matches its own address alone.
 */
export default function Tabs({ conceptKey, title }) {
  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: title })}>
      {TABS.map((tab, i) => (
        <NavLink
          key={tab}
          to={conceptPath(conceptKey, tab)}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          {WORDS.X177[i]}
        </NavLink>
      ))}
    </nav>
  );
}
