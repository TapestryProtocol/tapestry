/**
 * The Explorer's addresses (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4;
 * ADR tapestry-explorer-read/0005 Decision 6; ADR tapestry-explorer-nodes/0001 Decision 7): the Concepts table's, the
 * Nodes table's, a concept's page with each of its tabs, and a word's page. Every link the Explorer draws takes its
 * address from here, so a later grammar changes this module and the route table alone.
 *
 *   CONCEPTS_PATH        the Concepts table: /explorer/concepts
 *   NODES_PATH           the Nodes table: /explorer/nodes
 *   PICTURE_PATH         the Picture tab: /explorer/picture
 *   FINDINGS_PATH        the Findings tab, of the whole graph alone: /explorer/findings
 *   WEFTS_PATH           the Wefts tab, of the whole graph alone: /explorer/wefts
 *   SETUP_PATH           the Set up page of a first install: /explorer/setup
 *   pictureChoiceOf(search)  the Picture tab's picture: headers for picture=headers, else supersets
 *   picturePath(graphKey, choice)  the Picture tab's address, with graph when a tapestry is in view and picture=headers
 *                        for "Concept headers only" (ADR tapestry-explorer-concept-headers-only/0001 Decision 5)
 *   HEALTH_AUDIT_PATH    the Health Audit tab: /explorer/health-audit
 *   HEALTH_AUDIT_PARTS   its sub-tabs, in order: overview, node-status, json-schemas ("JSON Schemas and Property
 *                        Trees"), node-reduction
 *   healthAuditPath(graphKey, part)  /explorer/health-audit for overview (or no part), /explorer/health-audit/{part}
 *                        for the rest, ?graph= kept as the graph's other tabs keep it
 *   TABS                 a concept page's tabs, in order: overview, elements, sets, properties, core, relationships, pictures,
 *                        graphical (ADR concept-graphical-view/0001 Decision 1), health-audit (ADR concept-health-audit/0001
 *                        Decision 4)
 *   conceptPath(key, tab)  /explorer/concept/{key} for overview (or no tab), /explorer/concept/{key}/{tab} for the rest
 *   tabOf(segment)       the tab an address's last segment names: overview for none, the tab for any other entry of
 *                        TABS, null for anything else
 *   SETS_VIEWS           the Sets tab's views, in order: tree (the default) and table (ADR concept-sets-workspace/0003
 *                        Decision 2)
 *   setsViewOf(search)   table for view=table, tree for anything else
 *   setsSelectionOf(search)  the select parameter's tokens, split on ".", in order: a set's tapestryKey each, or none
 *                        for the no-set row; an empty list for no select
 *   setsPath(key, { view, select }, search)  the Sets tab's address: view=table for Table and no view for Tree; select
 *                        the tokens joined by ".", and none for the superset's selection (an empty list). Both are
 *                        written where they stood in search, and every other parameter of search is kept in its place
 *   NODE_PATH            a word's page: /explorer/node
 *   nodePath(key, from)  /explorer/node/{key}, then ?from={from} when from, the key of the concept the word is seen
 *                        from, is a nonempty string
 *
 * The route (ADR tapestry-explorer-connections/0001 Decision 1). An address with a route keeps its path and gains one
 * parameter, route: the steps between the graph step and the page in view, joined by "." (a character URLSearchParams
 * leaves as it is). A step is one of four forms:
 *   a table step       one of TABLE_STEPS, a table on the graph's page or a concept's      → { table }
 *   a concept step     c- and the concept's tapestryKey, the concept's page                 → { concept }
 *   a node step        the node's tapestryKey alone, its word page                         → { node }
 *   ~                  steps the address did not keep (X18)                                 → { cut: true }
 * A tapestryKey is a UUID, or on firmware v2 a warp node's number (99004) or a weft node's name and number
 * (nostr#200000), so c- never begins one, and a concept's page and its header's word page, which share a key, stay
 * two steps.
 *
 *   TABLE_STEPS          the table steps' words, B24's
 *   readRoute(text)      the steps, or null for no route: an absent or empty text, or one with a part of none of the forms
 *   writeRoute(steps)    the steps joined by "."
 *   pageOf(pathname, search)  the page an address names: { kind, key, tab, from, route }, kind concepts, nodes,
 *                        picture, health-audit, concept, node or null; tab a concept page's (overview when the path
 *                        names none); from a word page's; part a Health Audit page's (overview when the path names
 *                        none); route read by readRoute. The graph's four tabs carry no route (picture:
 *                        ADR tapestry-explorer-connections/0001 Amendment 3). A node page also carries
 *                        advanced: advancedOf(search).
 *
 * Advanced (ADR tapestry-explorer-nodes/0004 Decision 1). A node's Advanced keeps the node's own path and adds the
 * parameter advanced={tab}, so the routes, the address guard and the trail read it as the node's page.
 *   ADVANCED_TABS        Advanced's tabs: properties ("Neo4j properties"), stored ("Stored JSON") and reduction
 *                        ("Node reduction", a word's readiness checklist; story node-reduction #1)
 *   advancedOf(search)   null when the query has no advanced parameter; its value when that is one of ADVANCED_TABS;
 *                        otherwise ADVANCED_TABS[0], so an address the Explorer cannot read opens what it names first
 *
 * A node's address as it arrives (ADR tapestry-explorer-connections/0005 Decision 1, as its Amendments 1 and 2 change
 * it). A link that a chat or a mail hands on can come with marks around its key, in capital letters, or with more path.
 * The rest is the path's segments after /explorer/node, empty ones dropped. In each, a run of percent escapes decodes
 * as one; a run that is not UTF-8 decodes character by character, and an escape that does not decode stays as it
 * arrived. A tapestryKey in the rest is a run of hex digits and hyphens that is the UUID shape as a whole, in either
 * case, so {key}. and "{key}" hold one and {key}a holds none; an escape left as it arrived bounds a run, as a mark
 * does; a key found twice is one key.
 *
 *   nodeAddressOf(pathname)  null when the first two segments, decoded, are not explorer and node (in either case, as
 *                        the router matches them), else one of:
 *                          { form: 'open', key }   the routes take it as they are (Amendment 3): one segment
 *                                                  holding no tapestryKey, alone or before a word's tab in either
 *                                                  case; or the key in small letters under /explorer/node written
 *                                                  so, alone or before /relationships or /graphical written so
 *                          { form: 'more', key, tab }  that key written so, then other path holding no other key:
 *                                                  the Explorer moves to the word's address, on tab when the path is
 *                                                  that tab in other letters, the query kept (Amendment 3, round 4)
 *                          { form: 'found', key }  one tapestryKey in any other way, in small letters: the Explorer
 *                                                  moves to its short address
 *                          { form: 'none', held }  more than one segment and no key (but a tab), or two keys or more:
 *                                                  the rest, its segments joined by "/", for the not-found card
 *                          { form: 'empty' }       nothing after /explorer/node
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerAddress` alias in ui/vite.config.js.
 */

'use strict';

const CONCEPTS_PATH = '/explorer/concepts';
const CONCEPT_PATH = '/explorer/concept';
const TABS = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships', 'pictures', 'graphical', 'health-audit'];
const NODE_PATH = '/explorer/node';
const NODE_TABS = ['overview', 'relationships', 'graphical'];
const ADVANCED_TABS = ['properties', 'stored', 'reduction'];
const CONCEPT_PICTURES = ['main', 'property-tree', 'set-tree'];

function pictureViewOf(search) {
  const value = new URLSearchParams(search || '').get('picture');
  if (value === 'property-tree' || value === 'set-tree') return value;
  return 'main';
}

function conceptPicturePath(key, view = 'main', search = '') {
  const base = conceptPath(key, 'pictures');
  const current = new URLSearchParams(search || '');
  const next = new URLSearchParams();
  const g = graphOf(search);
  if (g) next.set('graph', g);
  const route = current.get('route');
  if (route) next.set('route', route);
  if (view === 'property-tree' || view === 'set-tree') next.set('picture', view);
  const qs = next.toString();
  return qs ? `${base}?${qs}` : base;
}
const RELATIONSHIP_PATH = '/explorer/relationship';
const NODES_PATH = '/explorer/nodes';
const PICTURE_PATH = '/explorer/picture';
const FINDINGS_PATH = '/explorer/findings';
const WEFTS_PATH = '/explorer/wefts';
const SETUP_PATH = '/explorer/setup';
const HEALTH_AUDIT_PATH = '/explorer/health-audit';
const HEALTH_AUDIT_PARTS = ['overview', 'node-status', 'json-schemas', 'node-reduction'];
const SEARCH_PATH = '/explorer/search';

function graphOf(search) {
  const raw = new URLSearchParams(search || '').get('graph');
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  return KEY.test(trimmed) ? trimmed : null;
}

function withGraph(url, graphKey) {
  if (typeof graphKey !== 'string' || !KEY.test(graphKey.trim())) return url;
  const key = graphKey.trim().toLowerCase();
  const idx = url.indexOf('?');
  const path = idx >= 0 ? url.slice(0, idx) : url;
  const params = new URLSearchParams(idx >= 0 ? url.slice(idx + 1) : '');
  params.set('graph', key);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

const conceptsPath = (graphKey = null) => withGraph(CONCEPTS_PATH, graphKey);
const nodesPath = (graphKey = null) => withGraph(NODES_PATH, graphKey);
// The Picture tab's three pictures: picture=headers opens "Concept headers only" (ADR
// tapestry-explorer-concept-headers-only/0001 Decision 5) and picture=graphical "Graphical View" (ADR
// graph-graphical-view/0001 Decision 1); an address with no picture, or another, opens "Concepts with their supersets".
const PICTURE_CHOICES = ['supersets', 'headers', 'graphical'];
const inAddress = (choice) => choice !== 'supersets' && PICTURE_CHOICES.includes(choice);
function pictureChoiceOf(search) {
  const choice = new URLSearchParams(search || '').get('picture');
  return inAddress(choice) ? choice : 'supersets';
}
function picturePath(graphKey = null, choice = 'supersets') {
  const base = withGraph(PICTURE_PATH, graphKey);
  if (!inAddress(choice)) return base;
  return `${base}${base.includes('?') ? '&' : '?'}picture=${choice}`;
}
function healthAuditPath(graphKey = null, part = 'overview') {
  const sub = part !== 'overview' && HEALTH_AUDIT_PARTS.includes(part) ? `/${part}` : '';
  return withGraph(`${HEALTH_AUDIT_PATH}${sub}`, graphKey);
}

function searchPath(q, page = 1, graphKey = null) {
  const params = new URLSearchParams();
  const g = typeof graphKey === 'string' && KEY.test(graphKey.trim()) ? graphKey.trim().toLowerCase() : null;
  if (g) params.set('graph', g);
  if (typeof q === 'string' && q !== '') params.set('q', q);
  if (Number.isInteger(page) && page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${SEARCH_PATH}?${qs}` : SEARCH_PATH;
}

// A key stands in the address as it is, but a weft node's #, which would begin a fragment.
const keyInAddress = (key) => String(key).replace(/#/g, '%23');

const SETS_VIEWS = ['tree', 'table'];
function setsViewOf(search) {
  return new URLSearchParams(search || '').get('view') === 'table' ? 'table' : 'tree';
}
function setsSelectionOf(search) {
  const value = new URLSearchParams(search || '').get('select');
  return value ? value.split('.').filter(Boolean) : [];
}
function setsPath(key, { view = 'tree', select = [] } = {}, search = '') {
  const want = { view: view === 'table' ? 'table' : null, select: select && select.length ? select.join('.') : null };
  const written = { view: false, select: false };
  const pairs = [];
  for (const [k, v] of new URLSearchParams(search || '')) {
    if (k === 'view' || k === 'select') {
      if (want[k] !== null && !written[k]) pairs.push([k, want[k]]);
      written[k] = true;
    } else {
      pairs.push([k, v]);
    }
  }
  for (const k of ['view', 'select']) if (want[k] !== null && !written[k]) pairs.push([k, want[k]]);
  const qs = new URLSearchParams(pairs).toString();
  const base = conceptPath(key, 'sets');
  return qs ? `${base}?${qs}` : base;
}

function conceptPath(key, tab) {
  const base = `${CONCEPT_PATH}/${keyInAddress(key)}`;
  return !tab || tab === 'overview' ? base : `${base}/${tab}`;
}

function tabOf(segment) {
  if (segment === undefined || segment === null || segment === '') return 'overview';
  return segment !== 'overview' && TABS.includes(segment) ? segment : null;
}

function nodePath(key, from, tab) {
  const base = !tab || tab === 'overview' ? `${NODE_PATH}/${keyInAddress(key)}` : `${NODE_PATH}/${keyInAddress(key)}/${tab}`;
  return typeof from === 'string' && from !== '' ? `${base}?from=${keyInAddress(from)}` : base;
}

function relationshipPath(type, from, to) {
  return `${RELATIONSHIP_PATH}/${type}/${keyInAddress(from)}/${keyInAddress(to)}`;
}

const TABLE_STEPS = ['concepts', 'nodes', 'elements', 'sets', 'properties', 'core', 'relationships'];
const KEY = /^(?:[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))$/;
// The UUID first: one can begin with eight digits, which alone are a number.
const REL_STEP = /^r-([A-Za-z0-9_]+)-([0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[0-9]{1,16})-([0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[0-9]{1,16})$/;
const TYPE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

function readRelStep(part) {
  // r-{TYPE}-{from}-{to}: `-` never appears in TYPE, and a key is a UUID or a firmware v2 node's number, with its weft's name before it or none.
  const m = REL_STEP.exec(part);
  if (!m || !TYPE.test(m[1]) || !KEY.test(m[2]) || !KEY.test(m[3])) return null;
  return { relationship: { type: m[1], from: m[2], to: m[3] } };
}

function readStep(part) {
  if (TABLE_STEPS.includes(part)) return { table: part };
  if (part === '~') return { cut: true };
  if (part.startsWith('r-')) return readRelStep(part);
  if (part.startsWith('c-') && KEY.test(part.slice(2))) return { concept: part.slice(2) };
  if (KEY.test(part)) return { node: part };
  return null;
}

function readRoute(text) {
  if (typeof text !== 'string' || text === '') return null;
  const steps = [];
  for (const part of text.split('.')) {
    const step = readStep(part);
    if (!step) return null;
    steps.push(step);
  }
  return steps;
}

function writeStep(step) {
  if (step.cut) return '~';
  if (step.table) return step.table;
  if (step.relationship) return `r-${step.relationship.type}-${step.relationship.from}-${step.relationship.to}`;
  if (step.concept) return `c-${step.concept}`;
  return step.node;
}

function writeRoute(steps) {
  return (steps || []).map(writeStep).join('.');
}

function advancedOf(search) {
  const params = new URLSearchParams(search || '');
  if (!params.has('advanced')) return null;
  const tab = params.get('advanced');
  return ADVANCED_TABS.includes(tab) ? tab : ADVANCED_TABS[0];
}

function pageOf(pathname, search) {
  const segs = String(pathname || '').split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  const params = new URLSearchParams(search || '');
  const page = { kind: null, key: null, tab: null, from: null, route: null, graph: graphOf(search) };
  if (segs[0] !== 'explorer') return page;
  if (segs.length === 2 && segs[1] === 'concepts') return { ...page, kind: 'concepts' };
  if (segs.length === 2 && segs[1] === 'nodes') return { ...page, kind: 'nodes' };
  if (segs.length === 2 && segs[1] === 'picture') return { ...page, kind: 'picture', picture: pictureChoiceOf(search) };
  if (segs.length === 2 && segs[1] === 'health-audit') return { ...page, kind: 'health-audit', part: 'overview' };
  if (segs.length === 3 && segs[1] === 'health-audit' && segs[2] !== 'overview' && HEALTH_AUDIT_PARTS.includes(segs[2])) {
    return { ...page, kind: 'health-audit', part: segs[2] };
  }
  if (segs.length === 2 && segs[1] === 'search') {
    const rawPage = Number(params.get('page'));
    return {
      ...page,
      kind: 'search',
      q: params.get('q') || '',
      page: Number.isInteger(rawPage) && rawPage > 1 ? rawPage : 1,
    };
  }
  const route = readRoute(params.get('route'));
  if (segs[1] === 'concept' && segs.length >= 3 && segs.length <= 4) {
    const tab = tabOf(segs[3]);
    const out = { ...page, kind: 'concept', key: segs[2], tab, route };
    if (tab === 'pictures') out.picture = pictureViewOf(search);
    return out;
  }
  if (segs[1] === 'node' && segs.length >= 3 && segs.length <= 4) {
    if (segs.length === 4 && !NODE_TAB_SEGMENTS.includes(segs[3])) return page;
    const from = params.get('from');
    return {
      ...page,
      kind: 'node',
      key: segs[2],
      tab: segs.length === 4 ? segs[3] : null,
      from: typeof from === 'string' && from !== '' ? from : null,
      route,
      advanced: advancedOf(search),
    };
  }
  if (segs[1] === 'relationship' && segs.length === 5) {
    return {
      ...page,
      kind: 'relationship',
      type: segs[2],
      from: segs[3],
      to: segs[4],
      route,
    };
  }
  return page;
}

// A weft node's key whole, else a run a UUID or a number could be.
const KEY_RUN = /[a-z][a-z0-9-]{0,62}#[1-9][0-9]{0,15}(?![0-9A-Za-z-])|[0-9A-Fa-f-]+/g;
// A word's tabs as path segments: "Overview" is the word's own address, so "relationships" and "graphical" follow a key.
const NODE_TAB_SEGMENTS = NODE_TABS.filter((t) => t !== 'overview');
const tabOfSegment = (segment) => NODE_TAB_SEGMENTS.find((t) => t === String(segment).toLowerCase()) || null;
const ESCAPES = /(?:%[0-9A-Fa-f]{2})+/g;
const ESCAPE = /%[0-9A-Fa-f]{2}/g;

function decodedOrNull(text) {
  try { return decodeURIComponent(text); } catch { return null; }
}

// Each run of escapes decodes as one, so a character of several bytes decodes. A run that does not decodes character
// by character: the longest group of escapes, at most four (UTF-8's longest), that decodes, else the escape as it
// arrived, or `kept` in its place when the caller asks for one (Amendment 2, item 4).
function decodedRun(run, kept) {
  const whole = decodedOrNull(run);
  if (whole !== null) return whole;
  const parts = run.match(ESCAPE);
  let out = '';
  for (let i = 0; i < parts.length;) {
    let n = Math.min(4, parts.length - i);
    let d = null;
    for (; n > 0; n--) { d = decodedOrNull(parts.slice(i, i + n).join('')); if (d !== null) break; }
    if (n === 0) { out += kept === undefined ? parts[i] : kept; i += 1; } else { out += d; i += n; }
  }
  return out;
}

function decoded(segment, kept) {
  return segment.replace(ESCAPES, (run) => decodedRun(run, kept));
}

function nodeAddressOf(pathname) {
  const segs = String(pathname || '').split('/').filter(Boolean);
  // The prefix is matched as decoded and in either case, as the router matches it. The short address is written
  // explorer/node; under any other prefix a key moves to it (Amendment 2, items 2 and 7).
  if (segs.length < 2 || decoded(segs[0]).toLowerCase() !== 'explorer' || decoded(segs[1]).toLowerCase() !== 'node') return null;
  const short = segs[0] === 'explorer' && segs[1] === 'node';
  const rest = segs.slice(2).map((seg) => decoded(seg));
  if (rest.length === 0) return { form: 'empty' };
  const held = rest.join('/');
  // An escape left as it arrived bounds a run of hex digits, as a mark does; a % that an escape decodes to is a mark
  // already (Amendment 2, item 4).
  const scanned = segs.slice(2).map((seg) => decoded(seg, ' ')).join('/');
  const keys = [...new Set((scanned.match(KEY_RUN) || []).filter((run) => KEY.test(run)).map((k) => k.toLowerCase()))];
  // Open as the routes take it (Amendment 3, item 2): one segment holding no key (Amendment 1), alone or before a word's
  // tab in either case, as the router matches it; or the key first, written as the short address writes it, alone or
  // before its tab written so. Other path after that key is more: the guard moves it before the page reads, to the tab
  // written so when the path is the tab in other letters, else to the word's own address.
  if (keys.length === 0 && (rest.length === 1 || (rest.length === 2 && tabOfSegment(rest[1])))) return { form: 'open', key: rest[0] };
  if (short && keys.length === 1 && rest[0] === keys[0]) {
    if (rest.length === 1 || (rest.length === 2 && NODE_TAB_SEGMENTS.includes(rest[1]))) return { form: 'open', key: rest[0] };
    return { form: 'more', key: keys[0], tab: rest.length === 2 ? tabOfSegment(rest[1]) : null };
  }
  if (keys.length === 1) return { form: 'found', key: keys[0] };
  return { form: 'none', held };
}

/** Whether `key` is a tapestryKey a node's page can be opened by, as KEY reads one. */
const isNodeKey = (key) => typeof key === 'string' && KEY.test(key);

module.exports = { isNodeKey, nodeAddressOf, CONCEPTS_PATH, TABS, SETS_VIEWS, setsViewOf, setsSelectionOf, setsPath, NODE_TABS, ADVANCED_TABS, advancedOf, CONCEPT_PICTURES, conceptPath, tabOf, conceptPicturePath, pictureViewOf, NODE_PATH, nodePath, RELATIONSHIP_PATH, relationshipPath, NODES_PATH, PICTURE_PATH, PICTURE_CHOICES, pictureChoiceOf, FINDINGS_PATH, WEFTS_PATH, SETUP_PATH, HEALTH_AUDIT_PATH, HEALTH_AUDIT_PARTS, SEARCH_PATH, searchPath, graphOf, withGraph, conceptsPath, nodesPath, picturePath, healthAuditPath, TABLE_STEPS, readRoute, writeRoute, pageOf };
