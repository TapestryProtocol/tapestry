import { useEffect, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';

/**
 * The "Seen from" switch in a multi-concept word's head (tapestry-explorer-connections #3,
 * ADR tapestry-explorer-connections/0006, design guide B10, B11, B35, R3-DecentralizedLists).
 * `W2` ("Seen from") stands as plain text until interactive hints ship (PRD D58).
 */

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

export default function SeenFromSwitch({ concepts, seen, onChoose }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e && e.key === 'Escape') setOpen(false);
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

  const active = (concepts || []).find((c) => c.tapestryKey === seen) || (concepts && concepts[0]);
  const activeName = named(active && active.name);

  return (
    <div ref={wrapRef} className="explorer-seen-switch">
      <span className="explorer-seen-term body-small">{WORDS.W2}</span>
      <span className="body-small" aria-hidden="true">:</span>
      <button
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
            {(concepts || []).map((c) => {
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
                    {label}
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
