import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { graphOf } from '@tapestry/explorerAddress';
import { graphsUrl } from '@tapestry/explorerGraphPicker';

/**
 * GraphContext (B3, B24; story tapestry-explorer-search-tapestries #2; ADR tapestry-explorer-search-tapestries/0004):
 * reads the active graph in view from ?graph={tapestryKey} in the address and loads graph counts + kept tapestries on
 * demand from GET /api/tapestry/graph/list-graphs?pov=everyone (or automatically while inside a named tapestry so its
 * name resolves for the picker trigger, trail root, and search box label).
 */

const EMPTY_CTX = {
  graphKey: null,
  tapestryName: null,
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

  // If the reader opens a tapestry URL directly or via Back, resolve its name automatically.
  useEffect(() => {
    if (active && graphKey && state.status === 'idle') fetchGraphs(false);
  }, [active, graphKey, state.status, fetchGraphs]);

  const tapestryName = useMemo(() => {
    if (!graphKey) return null;
    const match = state.tapestries.find((t) => t && t.tapestryKey === graphKey);
    return match && typeof match.name === 'string' && match.name !== '' ? match.name : null;
  }, [graphKey, state.tapestries]);

  const value = useMemo(() => ({
    graphKey,
    tapestryName,
    status: state.status,
    counts: state.counts,
    tapestries: state.tapestries,
    loadGraphs,
    retry,
  }), [graphKey, tapestryName, state.status, state.counts, state.tapestries, loadGraphs, retry]);

  return <GraphContext.Provider value={value}>{children}</GraphContext.Provider>;
}

export function useGraph() {
  return useContext(GraphContext) || EMPTY_CTX;
}
