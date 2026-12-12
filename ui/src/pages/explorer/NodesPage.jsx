import { useOutletContext } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import GraphTabs from './GraphTabs';
import KindLine from './KindLine';
import NodesTable from './NodesTable';

/**
 * /explorer/nodes: K1's head, the whole graph's tabs, and the Nodes table (story tapestry-explorer-nodes/1; ADR
 * tapestry-explorer-nodes/0001 Decision 7). The outlet's context passes onReadStatus, so a 401 or a 403 from the
 * table's reads goes to the gate, as on the Concepts page.
 */
export default function NodesPage() {
  const { onReadStatus } = useOutletContext();
  return (
    <>
      <div className="explorer-head">
        <KindLine kind={WORDS.K1.kind} />
        <h1 className="h2">{WORDS.K1.title}</h1>
      </div>
      <GraphTabs />
      <NodesTable onReadStatus={onReadStatus} />
    </>
  );
}
