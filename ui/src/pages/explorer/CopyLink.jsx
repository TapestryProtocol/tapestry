import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';

/**
 * "Copy link" (tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decision 5): a secondary button
 * that writes the screen's whole address with the browser's clipboard. Once the write resolves it reads X14 for two
 * seconds, then X13 again. A refusal, or a browser with no clipboard, shows X15 beside it until the next press or until
 * the address changes.
 */
const COPIED_FOR = 2000;

export default function CopyLink() {
  const { pathname, search } = useLocation();
  const address = `${pathname}${search}`;
  const [copied, setCopied] = useState(false);
  // The address a press could not copy at: X15 stands while the address is still that one.
  const [refusedAt, setRefusedAt] = useState(null);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async () => {
    clearTimeout(timer.current);
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null;
    if (!clipboard || typeof clipboard.writeText !== 'function') { setCopied(false); setRefusedAt(address); return; }
    try {
      await clipboard.writeText(window.location.href);
    } catch {
      setCopied(false);
      setRefusedAt(address);
      return;
    }
    setRefusedAt(null);
    setCopied(true);
    timer.current = setTimeout(() => setCopied(false), COPIED_FOR);
  }, [address]);

  return (
    <div className="explorer-copy-link">
      <Button variant="secondary" size="sm" onClick={copy}>{copied ? WORDS.X14 : WORDS.X13}</Button>
      <span role="status" className="explorer-copy-refused body-small">{refusedAt === address ? WORDS.X15 : null}</span>
    </div>
  );
}
