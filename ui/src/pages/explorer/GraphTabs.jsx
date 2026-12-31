import { useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { FINDINGS, WEFTS, WORDS, fill } from '@tapestry/explorerWords';
import { FINDINGS_PATH, WEFTS_PATH, conceptsPath, nodesPath, picturePath, healthAuditPath } from '@tapestry/explorerAddress';
import { tabScroll } from '@tapestry/explorerPanels';
import { useGraph } from './GraphContext';
import { useOnV2 } from './useSetup';

/**
 * The graph's tabs, in the bar's second row (ADR tapestry-explorer-finish/0007 Decision 1): Concepts, Nodes, Picture, Health Audit —
 * shared between the whole graph (`K1`) and a tapestry (`K2`, P4: no Relationships tab).
 * On firmware v2 the whole graph has two more: Findings, since the firmware's rules judge the graph whole (ADR fibercode-v2/0001), and
 * Wefts, the .weft files it is loaded from (ADR fibercode-v2/0002).
 * Uses conceptsPath / nodesPath / picturePath / healthAuditPath so clicking any tab preserves `?graph={tapestryKey}`.
 * Health Audit matches without `end`, so it stays current on each of its sub-tabs.
 * On a phone the tabs are one row that scrolls sideways (explorer.css), and the row, never the page, moves to show the
 * current one (ADR tapestry-explorer-finish/0009 Decision 2).
 */

const TAB_PATHS = [conceptsPath, nodesPath, picturePath, healthAuditPath];
const tabClass = ({ isActive }) => (isActive ? 'explorer-tab explorer-tab-current body-small' : 'explorer-tab body-small');

export default function GraphTabs() {
  const { graphKey, tapestryName, tapestryData } = useGraph();
  const v2 = useOnV2();
  const { pathname } = useLocation();
  const row = useRef(null);
  const show = (tab) => {
    const node = row.current;
    if (!tab || node.scrollWidth <= node.clientWidth) return;
    const [box, at] = [node.getBoundingClientRect(), tab.getBoundingClientRect()];
    node.scrollLeft = tabScroll({ width: box.width, content: node.scrollWidth, left: at.left - box.left + node.scrollLeft, tab: at.width });
  };
  const noTabs = !!graphKey && tapestryData.status === 'not-found';
  useLayoutEffect(() => {
    const node = noTabs ? null : row.current;
    const current = node && node.querySelector ? node.querySelector('[aria-current="page"]') : null;
    if (!current) return undefined;
    show(current);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const sizes = new ResizeObserver(() => show(current));          // the window turned, or the fonts came in
    sizes.observe(node);
    sizes.observe(current);
    return () => sizes.disconnect();
  }, [pathname, v2, graphKey, noTabs]);
  // A tab reached by keyboard is shown whole. A pressed one is not moved from under the finger.
  const onFocus = (e) => { if (e.target.matches(':focus-visible')) show(e.target); };
  if (noTabs) return null;
  const labelName = graphKey ? (tapestryName || graphKey.slice(0, 8)) : WORDS.K1.title;

  return (
    <nav ref={row} onFocus={onFocus} className="explorer-tabs" aria-label={fill(WORDS.L4, { name: labelName })}>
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
