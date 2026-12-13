import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { graphOf } from '@tapestry/explorerAddress';
import { graphsUrl } from '@tapestry/explorerGraphPicker';
import { describeTapestryUrl } from '@tapestry/explorerTapestry';

/**
 * GraphContext (B3, B24; stories tapestry-explorer-search-tapestries #2 and #4; ADRs
 * tapestry-explorer-search-tapestries/0004 and 0005):
 * reads the active graph in view from ?graph={tapestryKey} in the address, loads graph counts + kept tapestries on
 * demand from GET /api/tapestry/graph/list-graphs?pov=everyone, and loads GET /api/tapestry/graph/describe-tapestry
 * while a tapestry is active (`tapestryData`).
 */

const EMPTY_TAPESTRY = { status: 'idle', key: null, data: null };

const EMPTY_CTX = {
  graphKey: null,
  tapestryName: null,
  tapestryDescription: null,
  tapestryData: EMPTY_TAPESTRY,
  retryTapestry: () => {},
  status: 'idle',
  counts: null,
  tapestries: [],
  loadGraphs: () => {},
  retry: () => {},
};

const GraphContext = createContext(EMPTY_CTX);

export function GraphProvider({ active = true, onReadStatus, children }) {
  const { search } = useLocation();
  const graphKey = graphOf(search);
  const [state, setState] = useState({ status: 'idle', counts: null, tapestries: [] });
  const [tapState, setTapState] = useState(EMPTY_TAPESTRY);
  const [tapTick, setTapTick] = useState(0);
  const inflight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const fetchGraphs = useCallback(async (force = false) => {
    if (!active) return;
    if (inflight.current && !force) return;
    inflight.current = true;
    setState((prev) => ({ ...prev, status: 'loading' }));
    try {
      const res = await fetch(graphsUrl());
      if (!mounted.current) return;
      if (res.status === 401 || res.status === 403) {
        inflight.current = false;
        if (onReadStatus) onReadStatus(res.status);
        return;
      }
      const body = await res.json().catch(() => null);
      if (!mounted.current) return;
      if (!res.ok || !body || body.success !== true || !body.data) {
        setState((prev) => ({ ...prev, status: 'error' }));
        inflight.current = false;
        return;
      }
      setState({
        status: 'loaded',
        counts: body.data.counts || { tapestry: 0, brain: 0, conceptGraph: 0, other: 0 },
        tapestries: Array.isArray(body.data.tapestries) ? body.data.tapestries : [],
      });
    } catch {
      if (!mounted.current) return;
      setState((prev) => ({ ...prev, status: 'error' }));
    } finally {
      inflight.current = false;
    }
  }, [active, onReadStatus]);

  const loadGraphs = useCallback(() => {
    if (state.status === 'idle') fetchGraphs(false);
  }, [state.status, fetchGraphs]);

  const retry = useCallback(() => {
    fetchGraphs(true);
  }, [fetchGraphs]);

  // Load describe-tapestry whenever a tapestry is in view (or retried).
  useEffect(() => {
    if (!active || !graphKey) {
      setTapState(EMPTY_TAPESTRY);
      return undefined;
    }
    let alive = true;
    setTapState({ status: 'loading', key: graphKey, data: null });
    (async () => {
      try {
        const res = await fetch(describeTapestryUrl(graphKey));
        if (!alive || !mounted.current) return;
        if (res.status === 401 || res.status === 403) {
          if (onReadStatus) onReadStatus(res.status);
          return;
        }
        const body = await res.json().catch(() => null);
        if (!alive || !mounted.current) return;
        if (res.status === 404 || (body && body.error && body.error.code === 'unknown-node')) {
          setTapState({ status: 'not-found', key: graphKey, data: null });
          return;
        }
        if (!res.ok || !body || body.success !== true || !body.data) {
          setTapState({ status: 'error', key: graphKey, data: null });
          return;
        }
        setTapState({ status: 'loaded', key: graphKey, data: body.data });
      } catch {
        if (!alive || !mounted.current) return;
        setTapState({ status: 'error', key: graphKey, data: null });
      }
    })();
    return () => { alive = false; };
  }, [active, graphKey, tapTick, onReadStatus]);

  const retryTapestry = useCallback(() => {
    setTapTick((n) => n + 1);
  }, []);

  // Keep list-graphs cache warmed when a tapestry is opened directly (e.g. for the picker).
  useEffect(() => {
    if (active && graphKey && state.status === 'idle') fetchGraphs(false);
  }, [active, graphKey, state.status, fetchGraphs]);

  const tapestryData = useMemo(() => {
    if (!graphKey) return EMPTY_TAPESTRY;
    if (tapState.key !== graphKey) return { status: 'loading', key: graphKey, data: null };
    return tapState;
  }, [graphKey, tapState]);

  const tapestryName = useMemo(() => {
    if (!graphKey) return null;
    const loadedTap = tapestryData.data && tapestryData.data.tapestry;
    if (loadedTap && typeof loadedTap.name === 'string' && loadedTap.name !== '') return loadedTap.name;
    const match = state.tapestries.find((t) => t && t.tapestryKey === graphKey);
    return match && typeof match.name === 'string' && match.name !== '' ? match.name : null;
  }, [graphKey, tapestryData, state.tapestries]);

  const tapestryDescription = useMemo(() => {
    if (!graphKey) return null;
    const loadedTap = tapestryData.data && tapestryData.data.tapestry;
    return loadedTap && typeof loadedTap.description === 'string' && loadedTap.description !== ''
      ? loadedTap.description
      : null;
  }, [graphKey, tapestryData]);

  const value = useMemo(() => ({
    graphKey,
    tapestryName,
    tapestryDescription,
    tapestryData,
    retryTapestry,
    status: state.status,
    counts: state.counts,
    tapestries: state.tapestries,
    loadGraphs,
    retry,
  }), [graphKey, tapestryName, tapestryDescription, tapestryData, retryTapestry, state.status, state.counts, state.tapestries, loadGraphs, retry]);

  return <GraphContext.Provider value={value}>{children}</GraphContext.Provider>;
}

export function useGraph() {
  return useContext(GraphContext);
}
