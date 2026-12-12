import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';

/**
 * "Copy link" (tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decision 5, Amendment 2): the
 * text control of B1, 44 px high with no ground and no edge, that writes the screen's whole address with the browser's
 * clipboard. Once the write resolves it reads X14 for two
 * seconds, then X13 again. A refusal, or a browser with no clipboard, shows X15 beside it until the next press or until
 * the address changes.
 */
const COPIED_FOR = 2000;

export default function CopyLink() {
  const { pathname, search } = useLocation();
  const address = `${pathname}${search}`;
  const [copied, setCopied] = useState(false);
  // X15 belongs to the address a press could not copy at. The refusal is forgotten on the first render at another
  // address, so Back to that address does not bring it back (Amendment 2, item 4).
  const [refused, setRefused] = useState({ at: null, seen: address });
  if (refused.seen !== address) setRefused({ at: null, seen: address });
  const timer = useRef(null);
  // A press whose writeText settles after "Copy link" has gone sets nothing.
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    return () => { live.current = false; clearTimeout(timer.current); };
  }, []);

  const copy = useCallback(async () => {
    clearTimeout(timer.current);
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null;
    if (!clipboard || typeof clipboard.writeText !== 'function') { setCopied(false); setRefused({ at: address, seen: address }); return; }
    try {
      await clipboard.writeText(window.location.href);
    } catch {
      if (!live.current) return;
      setCopied(false);
      setRefused({ at: address, seen: address });
      return;
    }
    if (!live.current) return;
    setRefused({ at: null, seen: address });
    setCopied(true);
    timer.current = setTimeout(() => setCopied(false), COPIED_FOR);
  }, [address]);

  return (
    <div className="explorer-copy-link">
      <button type="button" className="explorer-text-control body-small" onClick={copy}>{copied ? WORDS.X14 : WORDS.X13}</button>
      <span role="status" className="explorer-copy-refused body-small">{refused.at === address && refused.seen === address ? WORDS.X15 : null}</span>
    </div>
  );
}
