/**
 * The Explorer's addresses (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4;
 * ADR tapestry-explorer-read/0005 Decision 6; ADR tapestry-explorer-nodes/0001 Decision 7): the Concepts table's, the
 * Nodes table's, a concept's page with each of its tabs, and a word's page. Every link the Explorer draws takes its
 * address from here, so a later grammar changes this module and the route table alone.
 *
 *   CONCEPTS_PATH        the Concepts table: /explorer/concepts
 *   NODES_PATH           the Nodes table: /explorer/nodes
 *   PICTURE_PATH         the Picture tab: /explorer/picture
 *   TABS                 a concept page's tabs, in order: overview, elements, sets, properties, core, relationships
 *   conceptPath(key, tab)  /explorer/concept/{key} for overview (or no tab), /explorer/concept/{key}/{tab} for the rest
 *   tabOf(segment)       the tab an address's last segment names: overview for none, the tab for any other entry of
 *                        TABS, null for anything else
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
 * A tapestryKey is a UUID, so c- never begins one, and a concept's page and its header's word page, which share a key,
 * stay two steps.
 *
 *   TABLE_STEPS          the table steps' words, B24's
 *   readRoute(text)      the steps, or null for no route: an absent or empty text, or one with a part of none of the forms
 *   writeRoute(steps)    the steps joined by "."
 *   pageOf(pathname, search)  the page an address names: { kind, key, tab, from, route }, kind concepts, nodes,
 *                        picture, concept, node or null; tab a concept page's (overview when the path names none);
 *                        from a word page's; route read by readRoute. The graph's three tabs carry no route (picture:
 *                        ADR tapestry-explorer-connections/0001 Amendment 3).
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerAddress` alias in ui/vite.config.js.
 */

'use strict';

const CONCEPTS_PATH = '/explorer/concepts';
const CONCEPT_PATH = '/explorer/concept';
const TABS = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships'];
const NODE_PATH = '/explorer/node';
const NODE_TABS = ['overview', 'relationships'];
const RELATIONSHIP_PATH = '/explorer/relationship';
const NODES_PATH = '/explorer/nodes';
const PICTURE_PATH = '/explorer/picture';

// A tapestryKey is a UUID, so it stands in the address as it is.
function conceptPath(key, tab) {
  const base = `${CONCEPT_PATH}/${key}`;
  return !tab || tab === 'overview' ? base : `${base}/${tab}`;
}

function tabOf(segment) {
  if (segment === undefined || segment === null || segment === '') return 'overview';
  return segment !== 'overview' && TABS.includes(segment) ? segment : null;
}

function nodePath(key, from, tab) {
  const base = !tab || tab === 'overview' ? `${NODE_PATH}/${key}` : `${NODE_PATH}/${key}/${tab}`;
  return typeof from === 'string' && from !== '' ? `${base}?from=${from}` : base;
}

function relationshipPath(type, from, to) {
  return `${RELATIONSHIP_PATH}/${type}/${from}/${to}`;
}

const TABLE_STEPS = ['concepts', 'nodes', 'elements', 'sets', 'properties', 'core', 'relationships'];
const KEY = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;
const TYPE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

function readRelStep(part) {
  // r-{TYPE}-{36-char-from}-{36-char-to}: `-` never appears in TYPE, and UUIDs are fixed 36 chars.
  if (!part.startsWith('r-') || part.length < 77) return null;
  const to = part.slice(-36);
  const dashTo = part.charAt(part.length - 37);
  const from = part.slice(-73, -37);
  const dashFrom = part.charAt(part.length - 74);
  const type = part.slice(2, -74);
  if (dashTo !== '-' || dashFrom !== '-' || !TYPE.test(type) || !KEY.test(from) || !KEY.test(to)) return null;
  return { relationship: { type, from, to } };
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

function pageOf(pathname, search) {
  const segs = String(pathname || '').split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  const params = new URLSearchParams(search || '');
  const page = { kind: null, key: null, tab: null, from: null, route: null };
  if (segs[0] !== 'explorer') return page;
  if (segs.length === 2 && segs[1] === 'concepts') return { ...page, kind: 'concepts' };
  if (segs.length === 2 && segs[1] === 'nodes') return { ...page, kind: 'nodes' };
  if (segs.length === 2 && segs[1] === 'picture') return { ...page, kind: 'picture' };
  const route = readRoute(params.get('route'));
  if (segs[1] === 'concept' && segs.length >= 3 && segs.length <= 4) {
    return { ...page, kind: 'concept', key: segs[2], tab: tabOf(segs[3]), route };
  }
  if (segs[1] === 'node' && segs.length >= 3 && segs.length <= 4) {
    if (segs.length === 4 && segs[3] !== 'relationships') return page;
    const from = params.get('from');
    return {
      ...page,
      kind: 'node',
      key: segs[2],
      tab: segs.length === 4 ? 'relationships' : null,
      from: typeof from === 'string' && from !== '' ? from : null,
      route,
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

module.exports = { CONCEPTS_PATH, TABS, NODE_TABS, conceptPath, tabOf, NODE_PATH, nodePath, RELATIONSHIP_PATH, relationshipPath, NODES_PATH, PICTURE_PATH, TABLE_STEPS, readRoute, writeRoute, pageOf };
