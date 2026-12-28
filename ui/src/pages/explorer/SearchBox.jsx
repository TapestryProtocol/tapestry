import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { nodePath, searchPath, withGraph } from '@tapestry/explorerAddress';
import { MIN_CHARS, PANEL_LIMIT, moveMark, parseKeyInput, resultHref, searchUrl } from '@tapestry/explorerSearch';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { searchBoxLabel } from '@tapestry/explorerGraphPicker';
import { WORDS, fill } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';
import { useSearchFocus } from './SearchFocusContext';
import SearchPanel from './SearchPanel';
import { useOnV2 } from './useSetup';

/**
 * Context-row search box (B15): visible label X10, no placeholder attribute, floating panel with up to 8 results,
 * arrow/Enter/Esc keyboard handling, and pasted tapestryKey support.
 */
export default function SearchBox({ onReadStatus }) {
  const navigate = useNavigate();
  const { graphKey, tapestryName } = useGraph();
  const { inputRef, setClearSearch } = useSearchFocus();
  const boxRef = useRef(null);
  const reqRef = useRef(0);

  const v2 = useOnV2();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [marked, setMarked] = useState(-1);
  const [retryTick, setRetryTick] = useState(0);

  const trimmed = value.trim();
  const keyMatch = useMemo(() => parseKeyInput(value, { v2 }), [value, v2]);

  const clearAndClose = useCallback(() => {
    reqRef.current += 1;
    setValue('');
    setOpen(false);
    setResults([]);
    setTerms([]);
    setLoading(false);
    setError(false);
    setMarked(-1);
  }, []);

  useEffect(() => {
    if (setClearSearch) setClearSearch(() => clearAndClose);
  }, [setClearSearch, clearAndClose]);

  useEffect(() => {
    if (keyMatch) {
      reqRef.current += 1;
      setResults([]);
      setTerms([]);
      setLoading(false);
      setError(false);
      return undefined;
    }
    if (trimmed.length < MIN_CHARS) {
      reqRef.current += 1;
      setResults([]);
      setTerms([]);
      setLoading(false);
      setError(false);
      return undefined;
    }
    const id = ++reqRef.current;
    let alive = true;
    setLoading(true);
    setError(false);
    (async () => {
      try {
        const res = await fetch(searchUrl(trimmed, { limit: PANEL_LIMIT, offset: 0, tapestry: graphKey || undefined }));
        if (!alive || id !== reqRef.current) return;
        if (res.status === 401 || res.status === 403) {
          if (onReadStatus) onReadStatus(res.status);
          return;
        }
        const body = await res.json().catch(() => null);
        if (!alive || id !== reqRef.current) return;
        if (!res.ok || !body || body.success !== true || !body.data) {
          setError(true);
          setLoading(false);
          return;
        }
        setResults(Array.isArray(body.data.results) ? body.data.results : []);
        setTerms(Array.isArray(body.data.words) ? body.data.words : []);
        setLoading(false);
        setMarked(-1);
      } catch {
        if (!alive || id !== reqRef.current) return;
        setError(true);
        setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [trimmed, keyMatch, graphKey, retryTick, onReadStatus]);

  useEffect(() => {
    const onDocDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
        setMarked(-1);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  useEffect(() => onOtherFloatingOpen('search-panel', () => {
    setOpen(false);
    setMarked(-1);
  }), []);

  useEffect(() => {
    if (open) announceFloatingOpen('search-panel');
  }, [open]);

  const navTargets = useMemo(() => {
    const list = [];
    if (keyMatch) list.push(withGraph(nodePath(keyMatch), graphKey));
    for (const r of results.slice(0, PANEL_LIMIT)) list.push(withGraph(resultHref(r), graphKey));
    return list;
  }, [keyMatch, results, graphKey]);

  const onChange = (e) => {
    const next = e.target.value;
    setValue(next);
    setMarked(-1);
    setOpen(next.trim().length > 0);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (e.preventDefault) e.preventDefault();
      setOpen(false);
      setMarked(-1);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (e.preventDefault) e.preventDefault();
      if (!open && trimmed.length > 0) setOpen(true);
      setMarked((cur) => moveMark(cur, navTargets.length, e.key));
      return;
    }
    if (e.key === 'Enter') {
      if (e.preventDefault) e.preventDefault();
      if (marked >= 0 && navTargets[marked]) {
        setOpen(false);
        setMarked(-1);
        navigate(navTargets[marked]);
        return;
      }
      if (keyMatch) {
        setOpen(false);
        setMarked(-1);
        navigate(withGraph(nodePath(keyMatch), graphKey));
        return;
      }
      if (trimmed.length >= MIN_CHARS) {
        setOpen(false);
        setMarked(-1);
        navigate(searchPath(trimmed, 1, graphKey));
      }
    }
  };

  const closePanel = useCallback(() => {
    setOpen(false);
    setMarked(-1);
  }, []);

  const label = searchBoxLabel(graphKey, tapestryName, WORDS, fill);

  return (
    <div ref={boxRef} className="explorer-search-wrap">
      <div className="explorer-search-field">
        <label htmlFor="explorer-search-input" className="body-small explorer-search-label">
          {label}
        </label>
        <input
          ref={inputRef}
          id="explorer-search-input"
          type="search"
          className="explorer-input explorer-search-input body-small"
          value={value}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onFocus={() => { if (trimmed.length > 0) setOpen(true); }}
        />
      </div>
      {open && (
        <SearchPanel
          trimmed={trimmed}
          keyMatch={keyMatch}
          results={results}
          terms={terms}
          loading={loading}
          error={error}
          marked={marked}
          onTryAgain={() => setRetryTick((n) => n + 1)}
          onNavigate={closePanel}
        />
      )}
    </div>
  );
}
