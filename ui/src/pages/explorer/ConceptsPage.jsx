import { useOutletContext } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import ConceptsTable from './ConceptsTable';
import KindLine from './KindLine';

/**
 * /explorer/concepts: K1's head and the Concepts table (tapestry-explorer-read #1 and #2; ADR
 * tapestry-explorer-read/0003 Decision 5, which moves both here out of ExplorerPage). The outlet's context passes
 * onReadStatus, so a 401 or a 403 from the table's reads goes to the gate.
 */
export default function ConceptsPage() {
  const { onReadStatus } = useOutletContext();
  return (
    <>
      <div className="explorer-head">
        <KindLine kind={WORDS.K1.kind} />
        <h1 className="h2">{WORDS.K1.title}</h1>
      </div>
      <ConceptsTable onReadStatus={onReadStatus} />
    </>
  );
}
