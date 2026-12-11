import { WORDS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import Parts from './Parts';

/**
 * The failure panel, hand-built from tokens with the design system's Button secondary for "Try again"
 * (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001, States as the page shows them).
 *
 * It stands inside the part that failed and assistive technology announces it as an alert. The panel's title is the
 * page's one heading where the failure fills the main area (X212). The strip is the form for a part that keeps what it
 * already shows: one sentence and "Try again" on one line. The title is a string, or a list of parts ({ text, bold }) for
 * a sentence that holds a name in bold (ADR tapestry-explorer-read/0003 Implementation notes).
 */
export default function FailurePanel({ title, onTryAgain, pageTitle = false, strip = false }) {
  const Title = pageTitle ? 'h1' : 'p';
  return (
    <div role="alert" className={strip ? 'explorer-failure explorer-strip' : 'explorer-failure'}>
      <Title className={strip ? 'body-small' : 'explorer-failure-title body'}>{Array.isArray(title) ? <Parts of={title} /> : title}</Title>
      <Button variant="secondary" onClick={onTryAgain}>{WORDS.X33}</Button>
    </div>
  );
}
