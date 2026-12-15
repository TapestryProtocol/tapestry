import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { failureOf } from '@tapestry/explorerFailure';
import { conceptsPath, graphOf, pageOf } from '@tapestry/explorerAddress';
import { graphsUrl } from '@tapestry/explorerGraphPicker';
import { describeTapestryUrl, heldKeySets, isOutsideTapestry } from '@tapestry/explorerTapestry';

/**
 * GraphContext (B3, B24, B28; stories tapestry-explorer-search-tapestries #2, #4, #5; ADRs
 * tapestry-explorer-search-tapestries/0004, 0005, 0006):
 * reads the active graph in view from ?graph={tapestryKey} in the address, loads graph counts + kept tapestries on
 * demand from GET /api/tapestry/graph/list-graphs?pov=everyone, loads GET /api/tapestry/graph/describe-tapestry
 * while a tapestry is active (`tapestryData`), and tracks automatic widening (`leftTapestry`) when a reader follows a
 * link, opens an address, pastes a tapestryKey, or picks an outside concept in Seen from.
 */

const EMPTY_TAPESTRY = { status: 'idle', key: null, data: null };

const EMPTY_CTX = {
  graphKey: null,
  tapestryName: null,
  tapestryDescription: null,
  tapestryData: EMPTY_TAPESTRY,
  heldNodeKeys: null,
  heldConceptKeys: null,
  leftTapestry: null,
  leaveTapestry: () => {},
  clearLeftTapestry: () => {},
  reportGone: () => {},
  retryTapestry: () => {},
  status: 'idle',
  counts: null,
  tapestries: [],
  loadGraphs: () => {},
  retry: () => {},
};

const GraphContext = createContext(EMPTY_CTX);

export function GraphProvider({ active = true, onReadStatus, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const graphKey = graphOf(location.search);
  const page = useMemo(() => pageOf(location.pathname, location.search), [location.pathname, location.search]);
  const [state, setState] = useState({ status: 'idle', counts: null, tapestries: [] });
  const [tapState, setTapState] = useState(EMPTY_TAPESTRY);
  const [tapTick, setTapTick] = useState(0);
  const [leftTapestry, setLeftTapestry] = useState(null);
  const lastInTapestryRef = useRef(null);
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
          setTapState({ status: 'error', key: graphKey, data: null, failure: failureOf(res.status, body, null) });
          return;
        }
        setTapState({ status: 'loaded', key: graphKey, data: body.data, failure: null });
      } catch (err) {
        if (!alive || !mounted.current) return;
        setTapState({ status: 'error', key: graphKey, data: null, failure: failureOf(0, null, err && err.message ? String(err.message) : 'Network error') });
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

  const { nodes: heldNodeKeys, concepts: heldConceptKeys } = useMemo(
    () => heldKeySets(tapestryData),
    [tapestryData],
  );

  // Track last confirmed in-tapestry URL and detect outside-tapestry node/concept routes (B28 / X67).
  const isEntityRoute = (page.kind === 'node' || page.kind === 'concept') && typeof page.key === 'string' && page.key !== '';
  const entityOutside = Boolean(graphKey && isEntityRoute && heldNodeKeys && isOutsideTapestry(heldNodeKeys, page.key));

  useEffect(() => {
    if (graphKey && !entityOutside && (!isEntityRoute || (heldNodeKeys && heldNodeKeys.has(page.key)))) {
      lastInTapestryRef.current = {
        tapestryKey: graphKey,
        href: `${location.pathname}${location.search}`,
      };
      if (leftTapestry) setLeftTapestry(null);
    }
  }, [graphKey, entityOutside, isEntityRoute, heldNodeKeys, page.key, location.pathname, location.search, leftTapestry]);

  useEffect(() => {
    if (!active || !entityOutside) return;
    const prev = lastInTapestryRef.current;
    const backHref = prev && prev.tapestryKey === graphKey ? prev.href : conceptsPath(graphKey);
    const broughtName = location.state && location.state.names && typeof location.state.names[page.key] === 'string'
      ? location.state.names[page.key]
      : null;
    setLeftTapestry({
      tapestryKey: graphKey,
      tapestryName: tapestryName || graphKey.slice(0, 8),
      nodeKey: page.key,
      nodeName: broughtName,
      backHref,
    });
    const nextParams = new URLSearchParams(location.search);
    nextParams.delete('graph');
    const qs = nextParams.toString();
    const widenedTo = qs ? `${location.pathname}?${qs}` : location.pathname;
    navigate(widenedTo, { replace: true, state: location.state });
  }, [active, entityOutside, graphKey, tapestryName, page.key, location.pathname, location.search, location.state, navigate]);

  // While on the whole graph after widening, keep the notice only on the departed entity's routes.
  useEffect(() => {
    if (graphKey || !leftTapestry) return;
    if ((page.kind !== 'node' && page.kind !== 'concept') || (page.key && page.key !== leftTapestry.nodeKey)) {
      setLeftTapestry(null);
    }
  }, [graphKey, leftTapestry, page.kind, page.key]);

  const leaveTapestry = useCallback(({ tapestryKey, tapestryName: tName, nodeKey, nodeName, backHref }) => {
    setLeftTapestry({
      tapestryKey,
      tapestryName: tName || tapestryKey.slice(0, 8),
      nodeKey,
      nodeName: nodeName || null,
      backHref: backHref || conceptsPath(tapestryKey),
    });
  }, []);

  const clearLeftTapestry = useCallback(() => {
    setLeftTapestry(null);
  }, []);

  const reportGone = useCallback((goneKey) => {
    setLeftTapestry((prev) => (prev && prev.nodeKey === goneKey ? null : prev));
  }, []);

  const value = useMemo(() => ({
    graphKey,
    tapestryName,
    tapestryDescription,
    tapestryData,
    heldNodeKeys,
    heldConceptKeys,
    leftTapestry,
    leaveTapestry,
    clearLeftTapestry,
    reportGone,
    retryTapestry,
    status: state.status,
    counts: state.counts,
    tapestries: state.tapestries,
    loadGraphs,
    retry,
  }), [
    graphKey,
    tapestryName,
    tapestryDescription,
    tapestryData,
    heldNodeKeys,
    heldConceptKeys,
    leftTapestry,
    leaveTapestry,
    clearLeftTapestry,
    reportGone,
    retryTapestry,
    state.status,
    state.counts,
    state.tapestries,
    loadGraphs,
    retry,
  ]);

  return <GraphContext.Provider value={value}>{children}</GraphContext.Provider>;
}

export function useGraph() {
  return useContext(GraphContext);
}
