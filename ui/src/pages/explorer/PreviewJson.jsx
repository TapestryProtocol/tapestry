import { WORDS, fill } from '@tapestry/explorerWords';
import { GRAPHICAL_WORDS } from '@tapestry/explorerConceptGraph';
import FailurePanel from './FailurePanel';
import { Status } from './Reading';
import { FAILED, IN, READING, useReadOne } from './readAll';

const STORED = '/api/tapestry/graph/describe-stored-json';
const pickStored = (data) => (data && data.tapestryJson) || null;

/**
 * The preview panel's tab "Tapestry JSON" (ledger row 2026-12-26-graphical-view-panel-shows-json): the node's Tapestry
 * JSON as the Tapestry LMDB holds it, read when the tab is first shown. Long lines wrap, and a long text scrolls inside its
 * own box, so the picture beside it stays in view. Advanced, "Stored JSON", also checks it and compares the other places.
 */
export default function PreviewJson({ nodeKey, name, onReadStatus }) {
  const read = useReadOne(STORED, { node: nodeKey, place: 'tapestry-json' }, pickStored, onReadStatus);
  const place = WORDS.X205[2];
  const held = read.state === IN ? read.value : null;
  const hasText = held && held.holds !== 'nothing' && typeof held.text === 'string';
  return (
    <>
      <Status caption={read.state === READING ? fill(WORDS.L15, { place }) : null} />
      {read.state === READING && (
        <div className="explorer-panel-skeleton" aria-hidden="true">
          <span className="explorer-bar explorer-preview-bar-1" />
          <span className="explorer-bar explorer-preview-bar-2" />
          <span className="explorer-bar explorer-preview-bar-3" />
        </div>
      )}
      {read.state === FAILED && <FailurePanel title={GRAPHICAL_WORDS.unread} onTryAgain={read.retry} />}
      {held && !hasText && <p className="body-small">{GRAPHICAL_WORDS.noJson}</p>}
      {hasText && held.holds === 'non-json' && <p className="body-small">{WORDS.RA2[1]}</p>}
      {hasText && (
        <pre role="region" aria-label={fill(WORDS.L7, { place, name })} tabIndex={0} className="explorer-preview-json mono">{held.text}</pre>
      )}
    </>
  );
}
