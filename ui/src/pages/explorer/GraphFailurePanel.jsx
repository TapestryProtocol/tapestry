import { useState } from 'react';
import { WORDS, SHOW_DETAILS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';

/**
 * The whole-page graph failure panel of P15 (R3-FailureGraph; ADR tapestry-explorer-finish/0002):
 * stands in place of the page's title and content while keeping the top bar and context row intact.
 * Uses X30 as the page's h1 heading, X31 + X32 for unreachable Neo4j (or X34 for timeout),
 * secondary "Try again" (X33), and an accessible "Show details" toggle (SHOW_DETAILS / AN10)
 * displaying sanitized diagnostic details without any host, path, or key.
 */
export default function GraphFailurePanel({ failure, onTryAgain }) {
  const [open, setOpen] = useState(false);
  const isTimeout = Boolean(failure && failure.kind === 'timeout');
  const detail = (failure && failure.detail) || WORDS.X31;

  return (
    <section role="alert" className="explorer-failure explorer-graph-failure">
      <h1 className="explorer-failure-title body">{WORDS.X30}</h1>
      {isTimeout ? (
        <p className="body-small">{WORDS.X34}</p>
      ) : (
        <>
          <p className="body-small">{WORDS.X31}</p>
          <p className="body-small">{WORDS.X32}</p>
        </>
      )}
      <div className="explorer-failure-actions">
        <Button variant="secondary" onClick={onTryAgain}>{WORDS.X33}</Button>
        <button
          type="button"
          className="explorer-text-control body-small"
          aria-label={WORDS.AN10}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {SHOW_DETAILS}
        </button>
      </div>
      {open && <p className="mono explorer-failure-detail">{detail}</p>}
    </section>
  );
}
