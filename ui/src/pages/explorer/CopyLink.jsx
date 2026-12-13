import { useLocation } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import CopyText from './CopyText';

/**
 * "Copy link" (tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decision 5, Amendment 2): the
 * screen's whole address, written with the browser's clipboard by CopyText (ADR tapestry-explorer-nodes/0004
 * Decision 5). It reads X14 for two seconds after a write that resolves, then X13 again. A refusal, or a browser with
 * no clipboard, shows X15 beside it until the next press or until the address changes.
 */
const href = () => window.location.href;

export default function CopyLink() {
  const { pathname, search } = useLocation();
  return <CopyText label={WORDS.X13} text={href} at={`${pathname}${search}`} />;
}
