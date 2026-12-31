import { useRef, useState } from 'react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import { setsPath, setsSelectionOf, setsViewOf } from '@tapestry/explorerAddress';
import Parts from './Parts';
import SetsTable from './SetsTable';
import SetsWorkspace from './SetsWorkspace';
import TabHead from './TabHead';

/**
 * A concept's Sets tab (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decision 1; design guide, "A
 * concept's sets workspace (A12.16)"). Under its heading, the switch "Show the sets as" with "Tree" and "Table"
 * (CH400), two links in the choice button's look, the current one marked current. Tree, the default, is the sets
 * workspace; Table is the Sets table as it stands. Each view has its own address (explorerAddress.setsPath): a switch
 * link changes only the view, so the selection and Table's own parameters stay for the way back.
 */
export default function SetsTab() {
  const { concept } = useOutletContext();
  const { search } = useLocation();
  const view = setsViewOf(search);
  const select = setsSelectionOf(search);
  const to = (v) => setsPath(concept.key, { view: v, select }, search);
  // "New set" stands in the head, which is over the switch and so outside the view that opens the form.
  const head = useRef(null);
  const [slot, setSlot] = useState(null);
  return (
    <>
      <TabHead headRef={head} slot={setSlot} title={WORDS.X177[2]} lead={<Parts of={parts(WORDS.CP4, { concept: concept.name || WORDS.X84 })} />} />
      <div role="group" className="explorer-sets-switch" aria-label={fill(WORDS.CH400[3], { concept: concept.name || WORDS.X84 })}>
        <span className="body-small explorer-sets-switch-label">{WORDS.CH400[0]}</span>
        <Link to={to('tree')} className="explorer-choice body-small" aria-current={view === 'tree' ? 'page' : undefined}>{WORDS.CH400[1]}</Link>
        <Link to={to('table')} className="explorer-choice body-small" aria-current={view === 'table' ? 'page' : undefined}>{WORDS.CH400[2]}</Link>
      </div>
      {view === 'table' ? <SetsTable head={head} slot={slot} /> : <SetsWorkspace slot={slot} />}
    </>
  );
}
