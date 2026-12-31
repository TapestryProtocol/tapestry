import { useOutletContext } from 'react-router-dom';
import { NonWordOverview } from './NonWordPage';
import Split from './Split';
import ValidationNodes from './ValidationNodes';
import WordConcepts from './WordConcepts';
import WordFields from './WordFields';
import WordPartBlock from './WordPartBlock';

/**
 * A word's or non-word node's "Overview" index tab (ADR tapestry-explorer-connections/0002 Decision 4;
 * ADR tapestry-explorer-nodes/0002 Decision 5). A word's fields and the concepts it belongs to are its facts, beside its
 * validation nodes (Split.jsx; ADR tapestry-explorer-finish/0010 Decision 5).
 */
export default function WordOverview() {
  const ctx = useOutletContext();
  if (ctx.nonWord) return <NonWordOverview />;
  const { nodeKey, data, seen, check, onReadStatus, role, placing, refresh, deleteWord, version, refreshWord, firmwareEdits, refreshEdits } = ctx;
  const facts = (
    <>
      <WordFields nodeKey={nodeKey} data={data} seen={seen} check={check} onReadStatus={onReadStatus} role={role} version={version} refreshWord={refreshWord} />
      <WordConcepts
        nodeKey={nodeKey}
        name={data.node && data.node.name}
        order={data.concepts}
        onReadStatus={onReadStatus}
        role={role}
        place={data.place}
        node={data.node}
        placing={placing}
        refreshPage={refresh}
        deleteWord={deleteWord}
        firmwareEdits={firmwareEdits}
        refreshEdits={refreshEdits}
        author={data.node && data.node.author}
      />
    </>
  );
  return (
    <Split facts={facts}>
      <WordPartBlock nodeKey={nodeKey} data={data} onReadStatus={onReadStatus} />
      <ValidationNodes nodes={data.validationNodes} concepts={data.concepts} seen={seen} check={check} />
    </Split>
  );
}
