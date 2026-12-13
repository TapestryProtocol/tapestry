import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CONCEPTS_PATH, conceptsPath } from '@tapestry/explorerAddress';
import {
  DEFAULT_KIND, KINDS, countForKind, pickerButtonLabel, rightPaneModel,
} from '@tapestry/explorerGraphPicker';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import FailurePanel from './FailurePanel';
import { useGraph } from './GraphContext';

/**
 * The graph picker (B1, B3, B34; story tapestry-explorer-search-tapestries #2; ADR
 * tapestry-explorer-search-tapestries/0004): trigger button in the context row ("Whole graph" X8 or "Tapestry: {tapestry}"
 * X9), adjacent "Whole graph" shortcut link inside a tapestry, and a 560 px two-pane floating dialog ("Choose a graph"
 * L14) with Escape and outside-click close.
 */

export default function GraphPicker() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { graphKey, tapestryName, status, counts, tapestries, loadGraphs, retry, clearLeftTapestry } = useGraph();

  const [open, setOpen] = useState(false);
  const [activeKind, setActiveKind] = useState(DEFAULT_KIND);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const closeAndClear = useCallback(() => {
    clearLeftTapestry();
    setOpen(false);
  }, [clearLeftTapestry]);

  // Close the picker if the route changes underneath (e.g. Back/Forward or another link).
  useEffect(() => {
    setOpen(false);
  }, [pathname, search]);

  useEffect(() => onOtherFloatingOpen('graph-picker', () => setOpen(false)), []);

  useEffect(() => {
    if (!open) return undefined;
    announceFloatingOpen('graph-picker');
    loadGraphs();
    const onDocDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (e.preventDefault) e.preventDefault();
        setOpen(false);
        if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
          triggerRef.current.focus();
        }
      }
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, loadGraphs]);

  const toggleOpen = useCallback(() => {
    setOpen((prev) => {
      if (!prev) setActiveKind(graphKey ? DEFAULT_KIND : DEFAULT_KIND);
      return !prev;
    });
  }, [graphKey]);

  const chooseWhole = useCallback(() => {
    clearLeftTapestry();
    setOpen(false);
    navigate(CONCEPTS_PATH);
  }, [clearLeftTapestry, navigate]);

  const rightModel = useMemo(
    () => rightPaneModel(activeKind, { counts, tapestries }, graphKey, WORDS, conceptsPath),
    [activeKind, counts, tapestries, graphKey],
  );

  const buttonText = pickerButtonLabel(graphKey, tapestryName, WORDS, fill);
  const reading = status === 'idle' || status === 'loading';

  return (
    <div ref={wrapRef} className="explorer-picker-wrap">
      <div className="explorer-picker-controls">
        <button
          ref={triggerRef}
          type="button"
          className="explorer-text-control explorer-picker-btn body-small"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={toggleOpen}
        >
          {buttonText}
        </button>
        {graphKey && (
          <Link to={CONCEPTS_PATH} className="explorer-link explorer-picker-whole-link body-small" onClick={close}>
            {WORDS.X8}
          </Link>
        )}
      </div>

      {open && (
        <div role="dialog" aria-label={WORDS.L14} className="explorer-picker-panel">
          <div className="explorer-picker-pane explorer-picker-left">
            <h2 className="body-small explorer-picker-heading">{WORDS.L12}</h2>
            <ul className="explorer-picker-kinds">
              {KINDS.map((kind) => {
                const pointed = activeKind === kind.id;
                const count = countForKind(kind, counts);
                const cls = pointed
                  ? 'explorer-picker-kind explorer-picker-kind-active body-small'
                  : 'explorer-picker-kind body-small';
                return (
                  <li key={kind.id}>
                    <button
                      type="button"
                      className={cls}
                      aria-current={kind.id === 'whole' && !graphKey ? 'true' : undefined}
                      onMouseEnter={() => setActiveKind(kind.id)}
                      onFocus={() => setActiveKind(kind.id)}
                      onClick={() => {
                        if (kind.id === 'whole') chooseWhole();
                        else setActiveKind(kind.id);
                      }}
                    >
                      <span className="explorer-picker-kind-label">{WORDS.X60[kind.index]}</span>
                      <span className="explorer-picker-kind-meta">
                        {kind.id === 'whole' && !graphKey && (
                          <span className="caption explorer-picker-inview">{WORDS.X66}</span>
                        )}
                        {kind.counted && (
                          reading
                            ? <span className="explorer-bar explorer-bar-choice explorer-picker-count-bar" aria-hidden="true" />
                            : (status === 'loaded' && count !== null
                              ? <span className="caption explorer-picker-count">{count}</span>
                              : null)
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="explorer-picker-pane explorer-picker-right">
            <h2 className="body-small explorer-picker-heading">{rightModel.heading}</h2>

            {reading && (
              <div className="explorer-picker-reading">
                <div role="status" className="body-small explorer-picker-reading-caption">
                  {fill(WORDS.X195[0], { name: FILLS.listOfGraphs })}
                </div>
                <div className="explorer-card-bars" aria-hidden="true">
                  <span className="explorer-bar explorer-bar-medium" />
                  <span className="explorer-bar explorer-bar-medium" />
                  <span className="explorer-bar explorer-bar-short" />
                </div>
              </div>
            )}

            {status === 'error' && !reading && (
              <FailurePanel strip title={WORDS.X44} onTryAgain={retry} />
            )}

            {status === 'loaded' && (
              <>
                {rightModel.items.length > 0 && (
                  <ul className="explorer-picker-items">
                    {rightModel.items.map((item) => {
                      const state = item.key !== 'whole' && item.rawName
                        ? { names: { [item.key]: item.rawName } }
                        : undefined;
                      return (
                        <li key={item.key}>
                          <Link
                            to={item.href}
                            state={state}
                            className="explorer-link explorer-picker-item body-small"
                            aria-current={item.inView ? 'true' : undefined}
                            onClick={closeAndClear}
                          >
                            <span className="explorer-picker-item-name">{item.name}</span>
                            {item.inView && <span className="caption explorer-picker-inview">{WORDS.X66}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {rightModel.lines.length > 0 && (
                  <div className="explorer-picker-lines">
                    {rightModel.lines.map((line, i) => (
                      <p key={i} className="body-small explorer-picker-line">{line}</p>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
