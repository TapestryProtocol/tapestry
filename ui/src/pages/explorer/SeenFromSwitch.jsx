import { useEffect, useRef, useState } from 'react';
import { orderSeenFromConcepts } from '@tapestry/explorerTapestry';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { WORDS, fill } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';

/**
 * The "Seen from" switch in a multi-concept word's head (tapestry-explorer-connections #3 and
 * tapestry-explorer-search-tapestries #5; ADRs tapestry-explorer-connections/0006 and
 * tapestry-explorer-search-tapestries/0006; design guide B10, B11, B28, B35, R3-DecentralizedLists).
 * Inside a tapestry, outside concepts sort last with caption `"outside {tapestry}"` (`X68`).
 */

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

export default function SeenFromSwitch({ concepts, seen, onChoose }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const { graphKey, tapestryName, heldConceptKeys } = useGraph();

  useEffect(() => onOtherFloatingOpen('seen-from', () => setOpen(false)), []);

  useEffect(() => {
    if (!open) return undefined;
    announceFloatingOpen('seen-from');
    const onKeyDown = (e) => {
      if (e && e.key === 'Escape') {
        const el = typeof document !== 'undefined' ? document.activeElement : null;
        const inside = !el || (typeof document !== 'undefined' && el === document.body)
          || (wrapRef.current && typeof wrapRef.current.contains === 'function' && wrapRef.current.contains(el));
        setOpen(false);
        if (inside && triggerRef.current && typeof triggerRef.current.focus === 'function') {
          triggerRef.current.focus();
        }
      }
    };
    const onMouseDown = (e) => {
      if (wrapRef.current && typeof wrapRef.current.contains === 'function' && wrapRef.current.contains(e && e.target)) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open]);

  const ordered = orderSeenFromConcepts(concepts, graphKey ? heldConceptKeys : null);
  const active = ordered.find((c) => c.tapestryKey === seen) || ordered[0];
  const activeName = named(active && active.name);
  const tapDisplay = graphKey ? (tapestryName || graphKey.slice(0, 8)) : null;

  return (
    <div ref={wrapRef} className="explorer-seen-switch">
      <span className="explorer-seen-term body-small">{WORDS.W2}</span>
      <span className="body-small" aria-hidden="true">:</span>
      <button
        ref={triggerRef}
        type="button"
        className="explorer-seen-button body-small"
        aria-expanded={open}
        aria-label={fill(WORDS.X124, { concept: activeName })}
        onClick={() => setOpen((x) => !x)}
      >
        {activeName}
      </button>
      {open && (
        <div className="explorer-seen-menu">
          <ul className="explorer-seen-list">
            {ordered.map((c) => {
              const label = named(c.name);
              const isCurrent = c.tapestryKey === seen;
              return (
                <li key={c.tapestryKey}>
                  <button
                    type="button"
                    className={isCurrent
                      ? 'explorer-seen-item explorer-seen-item-current body-small'
                      : 'explorer-seen-item body-small'}
                    aria-current={isCurrent ? 'true' : undefined}
                    onClick={() => {
                      setOpen(false);
                      onChoose(c.tapestryKey);
                    }}
                  >
                    <span>{label}</span>
                    {c.outside && tapDisplay && (
                      <span className="caption explorer-seen-outside">
                        {fill(WORDS.X68, { tapestry: tapDisplay })}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
