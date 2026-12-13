import { useCallback, useEffect, useRef, useState } from 'react';
import { WORDS } from '@tapestry/explorerWords';

/**
 * A copy button (ADR tapestry-explorer-nodes/0004 Decision 5; the clipboard logic of "Copy link", ADR
 * tapestry-explorer-connections/0001 Decision 5 and Amendment 2): the text control of B1, 44 px high with no ground and
 * no edge, that writes `text` with the browser's clipboard. `text` is a string, or a function called at the press.
 * Once the write resolves it reads X14 for two seconds, then `label` again. A refusal, or a browser with no clipboard,
 * shows X15 beside it until the next press or until `at` changes.
 */
const COPIED_FOR = 2000;

export default function CopyText({ label, text, at, className = 'explorer-copy-link' }) {
  const [copied, setCopied] = useState(false);
  // X15 belongs to the `at` a press could not copy at. The refusal is forgotten on the first render at another `at`,
  // so Back to that address does not bring it back (Amendment 2, item 4). With no refusal there is nothing to forget,
  // so a change of `at` renders once.
  const [refusedAt, setRefusedAt] = useState(null);
  if (refusedAt !== null && refusedAt !== at) setRefusedAt(null);
  const timer = useRef(null);
  // A press whose writeText settles after the button has gone sets nothing.
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    return () => { live.current = false; clearTimeout(timer.current); };
  }, []);

  const copy = useCallback(async () => {
    clearTimeout(timer.current);
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null;
    if (!clipboard || typeof clipboard.writeText !== 'function') { setCopied(false); setRefusedAt(at); return; }
    try {
      await clipboard.writeText(typeof text === 'function' ? text() : text);
    } catch {
      if (!live.current) return;
      setCopied(false);
      setRefusedAt(at);
      return;
    }
    if (!live.current) return;
    setRefusedAt(null);
    setCopied(true);
    timer.current = setTimeout(() => setCopied(false), COPIED_FOR);
  }, [at, text]);

  return (
    <div className={className}>
      <button type="button" className="explorer-text-control body-small" onClick={copy}>{copied ? WORDS.X14 : label}</button>
      <span role="status" className="explorer-copy-refused body-small">{refusedAt === at ? WORDS.X15 : null}</span>
    </div>
  );
}
