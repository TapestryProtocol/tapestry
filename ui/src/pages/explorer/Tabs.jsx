import { NavLink } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { TABS } from '@tapestry/explorerAddress';
import { GRAPHICAL_WORDS } from '@tapestry/explorerConceptGraph';
import { useTrailLinks } from './useTrail';

/**
 * A concept's tabs (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4; design
 * guide B24): X177's first six, one for each entry of TABS, each a router link to its own address, so a press adds an
 * entry to the browser's history. They stand in a nav named by L4 with the page's title. The tab in view carries
 * aria-current="page"; "Overview" matches its own address alone. Each tab keeps the trail's route (rule g; ADR
 * tapestry-explorer-connections/0001 Decision 6). "Graphical View" stands after X177's seven, with its own word until the
 * words file has it (ADR concept-graphical-view/0001 Decision 1), and "Health Audit" (HA11) comes last (ADR
 * concept-health-audit/0001 Decision 4).
 */
export default function Tabs({ conceptKey, title, noSuperset = false }) {
  const { tab: tabAddress } = useTrailLinks();
  const items = noSuperset ? ['overview', 'relationships'] : TABS;
  const labels = noSuperset ? WORDS.X178 : [...WORDS.X177, GRAPHICAL_WORDS.tab, WORDS.HA11];
  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: title })}>
      {items.map((tab, i) => (
        <NavLink
          key={tab}
          to={tabAddress(tab, conceptKey)}
          end
          className={({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small')}
        >
          {labels[i]}
        </NavLink>
      ))}
    </nav>
  );
}
