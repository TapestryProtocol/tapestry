import { useLayoutEffect, useRef, useState } from 'react';
import { WORDS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import KindLine from './KindLine';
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
 * Page head for Concepts, Nodes, Picture and Health Audit tabs (`K1` on whole graph, `K2` + tapestry title + 6-line clamped
 * description inside a tapestry; P4, B32).
 */
export default function GraphHead() {
  const { graphKey, tapestryName, tapestryDescription, tapestryData } = useGraph();

  if (!graphKey) {
    return (
      <div className="explorer-head">
        <KindLine kind={WORDS.K1.kind} />
        <h1 className="h2">{WORDS.K1.title}</h1>
        {/* TEMPORARY (owner request 2026-12-15): remove once the Explorer has a designed export/import. */}
        <TemporaryFileControls />
      </div>
    );
  }

  if (tapestryData.status === 'not-found') return null;

  const title = tapestryName
    || (tapestryData.status === 'loading' ? graphKey.slice(0, 8) : WORDS.X84);

  return (
    <div className="explorer-head">
      <KindLine kind={WORDS.K2} />
      <h1 className="h2">{title}</h1>
      {tapestryDescription && <ClampedDescription text={tapestryDescription} />}
      {/* TEMPORARY (owner request 2026-12-15): remove once the Explorer has a designed export/import. */}
      <TemporaryFileControls />
    </div>
  );
}
