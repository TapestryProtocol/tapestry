import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ADVANCED_TABS, pageOf, readRoute, writeRoute } from '@tapestry/explorerAddress';
import { addressOf, cut, dropGone, fold, keep, linkTo, ruleF, stepLabel, stepLinks, tabTo } from '@tapestry/explorerTrail';
import { WORDS } from '@tapestry/explorerWords';
import { readAnswer } from './readAll';

/**
 * The trail "Where you are" (tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decisions 2, 4, 5
 * and 6). ExplorerPage runs useTrail and wraps its outlet in TrailContext, so every page and table builds its links
 * with useTrailLinks().
 *
 * useTrail({ active, onReadStatus }) → { items, onMore, links }:
 *   items    the trail's items as the context row draws them, folded by rule (e) unless pressed open: each
 *            { label, whole, href, current, cut, key }, or { more: n } for "… {n} more". `whole` is a cut name's
 *            whole form, for the link's accessible name; `key` says the label is the step's key cut to 8, its name
 *            not yet read (B1, set in mono).
 *   onMore   shows every item, until the route or the page changes (a tab or a view changes neither). The press
 *            belongs to the trail it was made on and is forgotten on the first render with another, so coming back
 *            to that trail, by Back or by rule (a), finds it folded (Amendment 2, item 2).
 *   links    the context's value: { link, tab, here }
 *     link(target, { table, name, route })  { to, state }, the props of the router Link to a concept ({ concept, tab? })
 *              or a node ({ node, from? }): rules (a), (b) and (i) from the trail (explorerTrail.js's linkTo), or no
 *              route at all with route: false; state carries { names: { [key]: name } } when name is given, so the
 *              new step shows its name while its page reads
 *     tab(tab, conceptKey)  rule (g): the concept in view on another tab, its route kept
 *     advanced(nodeKey, from, tab)  a node's Advanced on tab (ADVANCED_TABS[0] by default): the node's own path with
 *              from, advanced and the route kept when it is the node in view, else with no route (ADR
 *              tapestry-explorer-nodes/0004 Decision 1)
 *     here(report)  a page reports its own node once its read answers: { key, name, place } from a word page,
 *              { key, name } from a concept page, { key, gone: true } for X49
 *
 * The names live in one cache as long as ExplorerPage does: a link's state adds the name it showed, a page's report its
 * own name and its place's concept, and the steps whose name the cache still lacks are read with graph resolve, all at
 * once, only while `active` (the gate open). A candidate gives the name; no candidate means the graph does not hold the
 * node, and the step becomes X18; a failed read leaves the key. A 401 or a 403 goes to the gate.
 *
 * The trail is spelled as a route (writeRoute, then readRoute), so a page whose key is no tapestryKey, which no node
 * has, has the trail "Whole graph" alone, and its links carry no route, as an address the Explorer cannot read opens
 * with none (B24).
 */

const RESOLVE = '/api/tapestry/graph/resolve';

const EMPTY = { names: new Map(), places: new Map(), gone: new Set(), seenByNode: new Map() };

function withNames(names, entries) {
  const fresh = entries.filter(([k, v]) => !names.has(k) || names.get(k) !== v);
  if (!fresh.length) return names;
  const out = new Map(names);
  for (const [k, v] of fresh) out.set(k, v);
  return out;
}

function cacheReducer(cache, action) {
  if (action.type === 'names') {
    const names = withNames(cache.names, Object.entries(action.names));
    return names === cache.names ? cache : { ...cache, names };
  }
  if (action.type === 'read') {
    const names = withNames(cache.names, Object.entries(action.names));
    const newGone = action.gone.filter((k) => !cache.gone.has(k));
    if (names === cache.names && !newGone.length) return cache;
    return { ...cache, names, gone: newGone.length ? new Set([...cache.gone, ...newGone]) : cache.gone };
  }
  if (action.type === 'here') {
    const r = action.report;
    if (!r || typeof r.key !== 'string') return cache;
    if (r.gone) return cache.gone.has(r.key) ? cache : { ...cache, gone: new Set([...cache.gone, r.key]) };
    const entries = [[r.key, typeof r.name === 'string' && r.name !== '' ? r.name : null]];
    if (r.place && r.place.concept && typeof r.place.concept.tapestryKey === 'string') {
      entries.push([r.place.concept.tapestryKey, typeof r.place.concept.name === 'string' && r.place.concept.name !== '' ? r.place.concept.name : null]);
    }
    const names = withNames(cache.names, entries);
    const hasPlace = Object.prototype.hasOwnProperty.call(r, 'place');
    const places = hasPlace && cache.places.get(r.key) !== r.place ? new Map(cache.places).set(r.key, r.place) : cache.places;
    const hasSeen = typeof r.seen === 'string' && r.seen !== '';
    const seenByNode = hasSeen && cache.seenByNode.get(r.key) !== r.seen
      ? new Map(cache.seenByNode).set(r.key, r.seen)
      : cache.seenByNode;
    const gone = cache.gone.has(r.key) ? new Set([...cache.gone].filter((k) => k !== r.key)) : cache.gone;
    if (names === cache.names && places === cache.places && seenByNode === cache.seenByNode && gone === cache.gone) return cache;
    return { names, places, seenByNode, gone };
  }
  return cache;
}

const keyOf = (s) => s.concept || s.node || null;

const REL_TYPE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const UUID_TEXT = /^(?:[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))$/;

// The page's own step joins the trail only when its key reads back as one step of its own kind: a key part holding two
// keys joined by "." would read as two, with links and a read of a name, and a node's key such as concepts or c-{key}
// as a step of another kind (ADR tapestry-explorer-connections/0005 Amendment 2, items 1 and 6).
function oneStep(step) {
  const read = readRoute(writeRoute([step]));
  if (!read || read.length !== 1) return null;
  return read[0].node === step.node && read[0].concept === step.concept ? step : null;
}

function pageStepOf(page) {
  if (page.kind === 'concepts' || page.kind === 'nodes' || page.kind === 'picture' || page.kind === 'health-audit') return { table: page.kind };
  if (page.kind === 'concept') return oneStep({ concept: page.key });
  if (page.kind === 'node') return oneStep({ node: page.key });
  if (page.kind === 'relationship') {
    if (REL_TYPE.test(page.type || '') && UUID_TEXT.test(page.from || '') && UUID_TEXT.test(page.to || '')) {
      return { relationship: { type: page.type, from: page.from, to: page.to } };
    }
    return null;
  }
  return null;
}

/** The answer's name for the key, or { gone } when the graph holds no node of that key; null when the read failed. */
async function readName(key, onReadStatus) {
  const { status, body } = await readAnswer(RESOLVE, { ref: key, pov: 'everyone', limit: '1' });
  if (status === 401 || status === 403) { onReadStatus(status); return null; }
  if (status < 200 || status > 299 || !body || body.success !== true || !body.data || !Array.isArray(body.data.candidates)) return null;
  const c = body.data.candidates.find((x) => x && x.tapestryKey === key);
  if (!c) return { key, gone: true };
  return { key, name: typeof c.name === 'string' && c.name !== '' ? c.name : null };
}

export function useTrail({ active, onReadStatus, graphKey: givenGraph = null, tapestryName = null, leftTapestry = null, onGone = null }) {
  const location = useLocation();
  const [cache, dispatch] = useReducer(cacheReducer, EMPTY);
  const page = useMemo(() => pageOf(location.pathname, location.search), [location.pathname, location.search]);
  const graphKey = givenGraph || page.graph || null;
  const effectiveGraphKey = graphKey || (leftTapestry ? leftTapestry.tapestryKey : null);
  const effectiveTapestryName = tapestryName || (leftTapestry ? leftTapestry.tapestryName : null);

  useEffect(() => {
    if (effectiveGraphKey && typeof effectiveTapestryName === 'string' && effectiveTapestryName !== '') {
      dispatch({ type: 'names', names: { [effectiveGraphKey]: effectiveTapestryName } });
    }
  }, [effectiveGraphKey, effectiveTapestryName]);

  // A link's state brings the name it showed; it counts at once, and joins the cache.
  const brought = location.state && location.state.names && typeof location.state.names === 'object' ? location.state.names : null;
  useEffect(() => { if (brought) dispatch({ type: 'names', names: brought }); }, [brought]);
  const names = useMemo(() => (brought ? withNames(cache.names, Object.entries(brought).filter(([k]) => !cache.names.has(k))) : cache.names), [cache.names, brought]);

  // The route: the address's, else rule (f)'s; twelve steps at most, gone steps dropped.
  const relKey = page.kind === 'relationship' ? `rel:${page.type}:${page.from}:${page.to}` : null;
  const ownGone = !!(relKey ? cache.gone.has(relKey) : (page.key && cache.gone.has(page.key)));
  const placeKey = page.kind === 'relationship' ? page.from : page.key;
  const place = placeKey ? cache.places.get(placeKey) : undefined;
  const route = page.route || ruleF(page, place);
  const pageStep = pageStepOf(page);
  const keptText = route ? writeRoute(dropGone(keep(route), cache.gone)) : '';
  const trailText = pageStep ? writeRoute([...(readRoute(keptText) || []), pageStep]) : '';
  // B24's address words have none for the picture, so readRoute reads no "picture": the Picture page's step joins its
  // trail here, after the route is read, not through it (Amendment 3, item 4). Similarly, search results read Whole graph > Search "{words}".
  const picture = page.kind === 'picture';
  const healthAudit = page.kind === 'health-audit'; // its step joins as the Picture page's does
  const isSearch = page.kind === 'search';
  const trail = useMemo(() => {
    if (isSearch) return [{ search: page.q || '' }];
    if (picture) return [{ table: 'picture' }];
    if (healthAudit) return [{ table: 'health-audit' }];
    return readRoute(trailText) || [];
  }, [isSearch, page.q, picture, healthAudit, trailText]);
  const kept = useMemo(() => trail.slice(0, -1), [trail]);

  // The names to read: each step of the route the cache lacks, once, while the gate is open.
  const missing = [...new Set(kept.map(keyOf).filter((k) => k && !names.has(k) && !cache.gone.has(k)))].sort().join(',');
  const inflight = useRef(new Set());
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!active || !missing) return;
    const todo = missing.split(',').filter((k) => !inflight.current.has(k));
    if (!todo.length) return;
    for (const k of todo) inflight.current.add(k);
    Promise.all(todo.map((k) => readName(k, onReadStatus).finally(() => inflight.current.delete(k)))).then((results) => {
      if (!mounted.current) return;
      const found = {};
      const gone = [];
      for (const r of results) {
        if (!r) continue;
        if (r.gone) gone.push(r.key);
        else found[r.key] = r.name;
      }
      dispatch({ type: 'read', names: found, gone });
    });
  }, [active, missing, onReadStatus]);

  // Rule (e): pressed open until the route or the page changes. The press is kept with the trail it was made on and
  // forgotten on the first render with another trail, as React's "storing information from previous renders" does.
  // With no press open there is nothing to forget, so a change of trail renders once.
  const foldKey = `${graphKey || ''}|${trailText}|${ownGone}`;
  const [press, setPress] = useState({ on: foldKey, open: false });
  if (press.open && press.on !== foldKey) setPress({ on: foldKey, open: false });
  const onMore = useCallback(() => setPress({ on: foldKey, open: true }), [foldKey]);

  const open = press.on === foldKey && press.open;
  const [narrow, setNarrow] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    try { return !!window.matchMedia('(max-width: 1023px)').matches; } catch { return false; }
  });
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    let mql;
    try { mql = window.matchMedia('(max-width: 1023px)'); } catch { return undefined; }
    const onChange = (e) => setNarrow(!!(e && e.matches));
    setNarrow(!!mql.matches);
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);
  const items = useMemo(() => {
    const graphStep = effectiveGraphKey ? { graph: true, tapestry: effectiveGraphKey } : { graph: true };
    const steps = ownGone || !trail.length ? [graphStep] : [graphStep, ...trail];
    const hrefs = steps.length === 1 ? [null] : stepLinks(trail, cache.seenByNode, effectiveGraphKey);
    const all = steps.map((step, i) => {
      const k = step.graph ? (step.tapestry || null) : keyOf(step);
      const name = k && names.has(k) ? names.get(k) : null;
      const label = stepLabel(step, names, WORDS);
      const whole = typeof name === 'string' && cut(name) !== name ? name.trim() : null;
      // stepLabel shows the key cut to 8 while the cache lacks the step's name.
      const key = !step.cut && !step.table && (step.graph ? !!step.tapestry && !names.has(step.tapestry) : !!k && !names.has(k));
      return { label, whole, href: hrefs[i] || null, current: i === steps.length - 1, cut: !!step.cut, key, mono: !!step.relationship };
    });
    return fold(all, open, narrow);
  }, [trail, ownGone, names, open, narrow, cache.seenByNode, effectiveGraphKey]);

  const link = useCallback((target, opts = {}) => {
    const targetGraph = opts.graph !== undefined ? opts.graph : graphKey;
    const to = opts.route === false || !trail.length ? addressOf(target, [], targetGraph) : linkTo(trail, target, { table: opts.table, graph: targetGraph });
    const key = target.concept || target.node;
    const state = key && Object.prototype.hasOwnProperty.call(opts, 'name') ? { names: { [key]: typeof opts.name === 'string' ? opts.name : null } } : undefined;
    return { to, state };
  }, [trail, graphKey]);
  const tab = useCallback((t, conceptKey) => (page.kind === 'concept' && page.key === conceptKey
    ? tabTo(page, t)
    : addressOf({ concept: conceptKey, tab: t }, [], graphKey)), [page, graphKey]);
  const nodeTab = useCallback((t, nodeKey, from) => (page.kind === 'node' && page.key === nodeKey
    ? tabTo({ ...page, from: typeof from === 'string' && from !== '' ? from : page.from }, t)
    : addressOf({ node: nodeKey, from, tab: t }, [], graphKey)), [page, graphKey]);
  const advanced = useCallback((nodeKey, from, t = ADVANCED_TABS[0]) => (page.kind === 'node' && page.key === nodeKey
    ? addressOf({ node: nodeKey, from: typeof from === 'string' && from !== '' ? from : page.from, advanced: t }, page.route || [], graphKey)
    : addressOf({ node: nodeKey, from, advanced: t }, [], graphKey)), [page, graphKey]);
  const here = useCallback((report) => {
    if (report && report.gone && onGone) onGone(report.key);
    dispatch({ type: 'here', report });
  }, [onGone]);
  const links = useMemo(() => ({ link, tab, nodeTab, advanced, here }), [link, tab, nodeTab, advanced, here]);

  return { items, onMore, links, names };
}

export const TrailContext = createContext(null);
/** { items, onMore }: the trail itself, for the line that shows it (PageLine.jsx). */
export const TrailLineContext = createContext(null);

// Outside ExplorerPage, as a page rendered alone: today's addresses, no route, and no report.
const PLAIN = {
  link: (target) => ({ to: addressOf(target, []), state: undefined }),
  tab: (t, conceptKey) => addressOf({ concept: conceptKey, tab: t }, []),
  nodeTab: (t, nodeKey, from) => addressOf({ node: nodeKey, from, tab: t }, []),
  advanced: (nodeKey, from, t = ADVANCED_TABS[0]) => addressOf({ node: nodeKey, from, advanced: t }, []),
  here: () => {},
};

export function useTrailLinks() {
  return useContext(TrailContext) || PLAIN;
}
