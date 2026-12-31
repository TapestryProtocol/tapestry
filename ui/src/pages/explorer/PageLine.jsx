import { useContext } from 'react';
import { WORDS } from '@tapestry/explorerWords';
import CopyLink from './CopyLink';
import { usePanels } from './PanelsContext';
import Trail from './Trail';
import { TrailLineContext } from './useTrail';

/**
 * Where the page is: the trail "Where you are", "Copy link", and "Show list" where the page has a list to show (ADR
 * tapestry-explorer-finish/0007 Decision 5). It heads the left column of a page that has one (PageColumns.jsx), and
 * stands over the content of every other page. A page drawn with no trail around it has no line.
 */
export default function PageLine() {
  const trail = useContext(TrailLineContext);
  const { canList, listOpen, toggleList, listToggle } = usePanels();
  if (!trail) return null;
  return (
    <div className="explorer-page-line">
      <Trail items={trail.items} onMore={trail.onMore} />
      <CopyLink />
      {canList ? (
        <button ref={listToggle} type="button" className="explorer-text-control explorer-list-toggle body-small" aria-expanded={listOpen} onClick={toggleList}>
          {listOpen ? WORDS.X16[1] : WORDS.X16[0]}
        </button>
      ) : null}
    </div>
  );
}
