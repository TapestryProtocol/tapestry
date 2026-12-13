import { useOutletContext } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import GraphPicture from './GraphPicture';
import GraphTabs from './GraphTabs';
import KindLine from './KindLine';

/**
 * /explorer/picture: K1's head, the whole graph's tabs, and the whole graph's picture (story
 * tapestry-explorer-search-tapestries/3; ADR tapestry-explorer-search-tapestries/0001 Decision 4). The outlet's
 * context passes onReadStatus, so a 401 or a 403 from the picture read goes to the gate.
 */
export default function PicturePage() {
  const { onReadStatus } = useOutletContext();
  return (
    <>
      <div className="explorer-head">
        <KindLine kind={WORDS.K1.kind} />
        <h1 className="h2">{WORDS.K1.title}</h1>
      </div>
      <GraphTabs />
      <GraphPicture scope="whole" onReadStatus={onReadStatus} />
    </>
  );
}
