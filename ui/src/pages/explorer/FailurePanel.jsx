import { useState } from 'react';
import { WORDS, SHOW_DETAILS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import Parts from './Parts';

/**
 * The failure panel, hand-built from tokens with the design system's Button secondary for "Try again"
 * (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001, States as the page shows them).
 *
 * It stands inside the part that failed and assistive technology announces it as an alert. The panel's title is the
 * page's one heading where the failure fills the main area (X212). The strip is the form for a part that keeps what it
 * already shows: one sentence and "Try again" on one line. The title is a string, or a list of parts ({ text, bold }) for
 * a sentence that holds a name in bold (ADR tapestry-explorer-read/0003 Implementation notes). Supports optional `timeout`
 * (X34) and sanitized diagnostic `detail` toggle (SHOW_DETAILS / AN10).
 * With `quiet` it is no alert: for a panel that says what another on the page already does (ADR graph-health-overview/0003).
 */
export default function FailurePanel({ title, onTryAgain, pageTitle = false, strip = false, timeout = false, detail = null, quiet = false }) {
  const [open, setOpen] = useState(false);
  const Title = pageTitle ? 'h1' : 'p';
  const heading = timeout ? WORDS.X34 : title;
  const hasDetail = !strip && typeof detail === 'string' && detail !== '';

  return (
    <div role={quiet ? undefined : 'alert'} className={strip ? 'explorer-failure explorer-strip' : 'explorer-failure'}>
      <Title className={strip ? 'body-small' : 'explorer-failure-title body'}>
        {Array.isArray(heading) ? <Parts of={heading} /> : heading}
      </Title>
      {hasDetail ? (
        <>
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
        </>
      ) : (
        <Button variant="secondary" onClick={onTryAgain}>{WORDS.X33}</Button>
      )}
    </div>
  );
}
