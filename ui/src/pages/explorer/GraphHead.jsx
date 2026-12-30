import { useLayoutEffect, useRef, useState } from 'react';
import { WORDS, parts } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import Parts from './Parts';
import TemporaryFileControls from './TemporaryFileControls';

const overflows = (node) => !!node && node.scrollHeight > node.clientHeight;

function ClampedDescription({ text }) {
  const [full, setFull] = useState(false);
  const [long, setLong] = useState(false);
  const box = useRef(null);

  useLayoutEffect(() => {
    if (full) return undefined;
    const node = box.current;
    setLong(overflows(node));
    if (!node || typeof ResizeObserver !== 'function') return undefined;
    const watch = new ResizeObserver(() => setLong(overflows(node)));
    watch.observe(node);
    return () => watch.disconnect();
  }, [full, text]);

  return (
    <div className="explorer-head-description">
      <p ref={box} className={full ? 'body-small explorer-description' : 'body-small explorer-description explorer-clamp-six'}>
        {text}
      </p>
      {(long || full) && (
        <button
          type="button"
          className="explorer-text-control explorer-show-all body-small"
          aria-expanded={full}
          onClick={() => setFull((v) => !v)}
        >
          {full ? WORDS.X70[1] : WORDS.X70[0]}
        </button>
      )}
    </div>
  );
}

/**
 * The head of a graph's page, in its left column (PageColumns.jsx): the line that names the graph, `title`, which is the
 * name of the page's tab, and `lead`, what the page says of its table, for a page that says anything (`leadRef` is for a
 * page that sends focus there). Inside a tapestry its description follows, six lines of it (P4, B32). While the
 * tapestry's name is read the line has the first 8 characters of its key, and X84 when it has none (ADR
 * tapestry-explorer-finish/0007 Decision 3).
 */
export default function GraphHead({ title, lead = null, leadRef }) {
  const { graphKey, tapestryName, tapestryDescription, tapestryData } = useGraph();
  if (graphKey && tapestryData.status === 'not-found') return null;

  const name = tapestryName
    || (graphKey && tapestryData.status === 'loading' ? graphKey.slice(0, 8) : WORDS.X84);

  const line = (graphKey ? parts(WORDS.K2, { name }) : parts(WORDS.K1.kind)).filter((p) => p.text !== '');

  return (
    <div className="explorer-head">
      <p className="body-small explorer-graph-line"><Parts of={line} /></p>
      <h1 className="h2">{title}</h1>
      {lead && <p ref={leadRef} tabIndex={leadRef ? -1 : undefined} className="explorer-lead body-small">{lead}</p>}
      {graphKey && tapestryDescription && <ClampedDescription text={tapestryDescription} />}
      {/* TEMPORARY (owner request 2026-12-15): remove once the Explorer has a designed export/import. */}
      <TemporaryFileControls />
    </div>
  );
}
