import { conceptThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';

/**
 * Where a thing sits, as bars one under the other: the top concept first, the thing itself last (ADR
 * tapestry-explorer-finish/0012 Decision 2). `names` and `choices` are explorerPanels.previewBars's. The thread that
 * passes over the bars is the one the concept's row has in the list, and a screen reader hears the names alone. In a
 * skin without threads they are a plain list.
 */
export default function PreviewBars({ names, choices, label }) {
  const last = names.length - 1;
  const { over, threads } = conceptThreads(choices);
  return (
    <div className="explorer-preview-path">
      <Loom rows=".explorer-preview-bars > li" over={over} threads={threads} tone={names.map((_, i) => (i === last ? 'black' : 'white'))} />
      <ol className={`explorer-preview-bars body${threads.some(Boolean) ? '' : ' explorer-preview-bars-bare'}`} aria-label={label}>
        {names.map((name, i) => <li key={i}>{name}</li>)}
      </ol>
    </div>
  );
}
