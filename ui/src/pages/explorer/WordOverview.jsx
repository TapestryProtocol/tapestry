import { useOutletContext } from 'react-router-dom';
import ValidationNodes from './ValidationNodes';
import WordConcepts from './WordConcepts';
import WordFields from './WordFields';

/**
 * A word's "Overview" index tab (ADR tapestry-explorer-connections/0002 Decision 4):
 * renders WordFields, ValidationNodes and WordConcepts identically to Stories 5 and 6
 * without sending any relationships read.
 */
export default function WordOverview() {
  const { nodeKey, data, seen, check, onReadStatus } = useOutletContext();
  return (
    <>
      <WordFields nodeKey={nodeKey} data={data} seen={seen} check={check} onReadStatus={onReadStatus} />
      <div className="explorer-word-cards">
        <ValidationNodes nodes={data.validationNodes} concepts={data.concepts} seen={seen} check={check} />
        <WordConcepts nodeKey={nodeKey} order={data.concepts} onReadStatus={onReadStatus} />
      </div>
    </>
  );
}
