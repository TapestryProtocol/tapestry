import { useId, useRef, useEffect, useLayoutEffect } from 'react';
import { FONT_SPECS, normalizeLook } from '@tapestry/look';
import { useLook } from '../context/LookContext';
import '../pages/brain-home/brain.css';

/**
 * The Look control: Linen or Kilim (story brain-home #4, ADR brain-home/0002).
 *
 * Reuses AppearanceControl's card classes so existing stylesheets style both controls alike.
 *   - One tab stop on the checked option; arrow keys move, choose, and wrap.
 *   - Does nothing and cancels nothing while Alt, Ctrl, Meta, or Shift is held.
 *   - Asks for both looks' faces once it is drawn, and waits up to 120 ms for one that is still on its way, so that the
 *     first switch draws in the right face.
 *   - Preserves the control's viewport top within 1 px across the switch and secondary font reflow.
 */

const OPTIONS = [
  { value: 'linen', label: 'Linen' },
  { value: 'kilim', label: 'Kilim' },
];

const FONT_WAIT_MS = 120;
const warmedFonts = new Map();

function warmLookFont(choice) {
  const spec = FONT_SPECS[choice];
  const fonts = typeof document !== 'undefined' ? document.fonts : null;
  if (!spec || !fonts || typeof fonts.load !== 'function') return null;
  if (warmedFonts.get(choice) === true) return null;
  try {
    if (typeof fonts.check === 'function' && fonts.check(spec)) {
      warmedFonts.set(choice, true);
      return null;
    }
  } catch { /* fall through to load */ }
  if (warmedFonts.has(choice)) return warmedFonts.get(choice);
  let loading;
  try {
    loading = Promise.resolve(fonts.load(spec))
      .then(() => { warmedFonts.set(choice, true); }, () => { warmedFonts.delete(choice); });
  } catch {
    return null;
  }
  warmedFonts.set(choice, loading);
  return loading;
}

function keepInPlace(el, beforeTop) {
  if (beforeTop === null || beforeTop === undefined) return;
  if (!el || typeof el.getBoundingClientRect !== 'function') return;
  if (typeof window === 'undefined' || typeof window.scrollBy !== 'function') return;
  const shift = el.getBoundingClientRect().top - beforeTop;
  if (Math.abs(shift) > 0.5) window.scrollBy(0, shift);
}

export default function LookControl() {
  const { look, setLook } = useLook();
  const labelId = useId();
  const groupRef = useRef(null);
  const refs = useRef([]);
  const wantedRef = useRef(look);
  const changeIdRef = useRef(0);
  const mountedRef = useRef(true);
  const timerRef = useRef(null);
  const pendingPinRef = useRef(null);

  useEffect(() => {
    wantedRef.current = look;
  }, [look]);

  useEffect(() => {
    mountedRef.current = true;
    warmFonts();
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    const pin = pendingPinRef.current;
    if (!pin) return;
    keepInPlace(groupRef.current, pin.beforeTop);
    pendingPinRef.current = null;
  }, [look]);

  function warmFonts() {
    OPTIONS.forEach(({ value }) => warmLookFont(value));
  }

  function commitChoice(next, id, focusIndex) {
    if (!mountedRef.current || id !== changeIdRef.current) return;
    const beforeTop = groupRef.current && typeof groupRef.current.getBoundingClientRect === 'function'
      ? groupRef.current.getBoundingClientRect().top
      : null;
    pendingPinRef.current = beforeTop === null ? null : { id, beforeTop };
    setLook(next);
    if (focusIndex !== null && refs.current[focusIndex] && typeof refs.current[focusIndex].focus === 'function') {
      refs.current[focusIndex].focus({ preventScroll: true });
    }
    keepInPlace(groupRef.current, beforeTop);
    const fonts = typeof document !== 'undefined' ? document.fonts : null;
    if (beforeTop !== null && fonts && fonts.ready && typeof fonts.ready.then === 'function') {
      fonts.ready.then(() => {
        if (!mountedRef.current || id !== changeIdRef.current) return;
        keepInPlace(groupRef.current, beforeTop);
      });
    }
  }

  function choose(value, focusIndex = null) {
    const next = normalizeLook(value);
    wantedRef.current = next;
    const id = ++changeIdRef.current;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const loading = next !== look ? warmLookFont(next) : null;
    if (!loading) {
      commitChoice(next, id, focusIndex);
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      commitChoice(next, id, focusIndex);
    };
    timerRef.current = setTimeout(finish, FONT_WAIT_MS);
    loading.then(finish, finish);
  }

  function onKeyDown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const current = Math.max(0, OPTIONS.findIndex((o) => o.value === wantedRef.current));
    const next = (current + step + OPTIONS.length) % OPTIONS.length;
    choose(OPTIONS[next].value, next);
  }

  return (
    <div className="brain-look-control">
      <span id={labelId} className="brain-look-label">Look</span>
      <div
        ref={groupRef}
        className="bs-appearance bs-appearance-card"
        role="radiogroup"
        aria-labelledby={labelId}
        onPointerEnter={warmFonts}
        onPointerDown={warmFonts}
        onFocus={warmFonts}
        onKeyDown={onKeyDown}
      >
        {OPTIONS.map(({ value, label }, i) => {
          const checked = look === value;
          return (
            <button
              key={value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              className={`bs-appearance-option${checked ? ' is-active' : ''}`}
              onClick={() => choose(value)}
            >
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
