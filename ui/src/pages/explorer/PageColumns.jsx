import { useLayoutEffect } from 'react';
import { usePanels } from './PanelsContext';
import PageLine from './PageLine';

const STANDS = {
  beside: 'explorer-columns',
  over: 'explorer-columns explorer-columns-over',
  one: 'explorer-columns explorer-columns-over explorer-columns-one',
};

/**
 * A page in two columns (ADR tapestry-explorer-finish/0007 Decision 4): at the left where the page is and what it says of
 * itself (`head`), with the filter of its table (`field`) and what else changes the content (`controls`, a table's
 * choices or the page's tabs); beside it the content. In the room a window of 1300 px or less leaves a page, the column
 * goes over the content, `controls` at its right, and in the room of 860 px or less it is one column in this same order. A
 * docked panel takes from that room (pageArrangement in src/lib/explorerPanels.js), so the classes say how the page stands
 * and no rule reads the window.
 *
 * The list of neighbours takes the place of the whole column (ADR tapestry-explorer-finish/0010 Decision 6). `title`, the
 * page's name, then stays as a heading out of view. `phone` is for the page of a concept or a word: its controls are its
 * tabs, it may go below 760 px, and it stands as the window alone has it: a docked preview narrows its content and moves
 * nothing (ADR tapestry-explorer-finish/0010 Decision 2).
 */
export default function PageColumns({ head, field = null, controls = null, title = null, phone = false, children }) {
  const { arrangement, alone, listOpen, listPlace, holdColumns } = usePanels();
  useLayoutEffect(() => holdColumns(), [holdColumns]);
  const listed = listOpen && listPlace === 'column';
  const page = (
    <div className={`${listed ? 'explorer-columns explorer-columns-listed' : STANDS[phone ? alone : arrangement]}${phone ? ' explorer-columns-tabs' : ''}`}>
      {listed ? null : (
        <div className={controls ? 'explorer-side explorer-side-controlled' : 'explorer-side'}>
          <div className="explorer-side-head">
            <PageLine />
            {head}
            {field}
          </div>
          {controls ? <div className="explorer-side-controls">{controls}</div> : null}
        </div>
      )}
      <div className="explorer-columns-main">
        {listed && title ? <h1 className="explorer-sr-only">{title}</h1> : null}
        {children}
      </div>
    </div>
  );
  return phone ? <div className="explorer-phone-page" data-explorer-phone="">{page}</div> : page;
}
