import { usePanels } from './PanelsContext';
import PageLine from './PageLine';

const STANDS = {
  beside: 'explorer-columns',
  over: 'explorer-columns explorer-columns-over',
  one: 'explorer-columns explorer-columns-over explorer-columns-one',
};

/**
 * A page in two columns (ADR tapestry-explorer-finish/0007 Decision 4): at the left where the page is and what it says of
 * itself (`head`), with the filter of its table (`field`) and what else changes the table (`controls`); beside it the
 * content. In the room a window of 1300 px or less leaves a page, the column goes over the content, `controls` at its
 * right, and in the room of 860 px or less it is one column in this same order. A docked panel takes from that room
 * (pageArrangement in src/lib/explorerPanels.js), so the classes say how the page stands and no rule reads the window.
 */
export default function PageColumns({ head, field = null, controls = null, children }) {
  const { arrangement } = usePanels();
  return (
    <div className={STANDS[arrangement]}>
      <div className={controls ? 'explorer-side explorer-side-controlled' : 'explorer-side'}>
        <div className="explorer-side-head">
          <PageLine />
          {head}
          {field}
        </div>
        {controls ? <div className="explorer-side-controls">{controls}</div> : null}
      </div>
      <div className="explorer-columns-main">{children}</div>
    </div>
  );
}
