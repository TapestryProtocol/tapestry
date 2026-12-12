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
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerAddress` alias in ui/vite.config.js.
 */

'use strict';

const CONCEPTS_PATH = '/explorer/concepts';
const CONCEPT_PATH = '/explorer/concept';
const TABS = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships'];
const NODE_PATH = '/explorer/node';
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

function nodePath(key, from) {
  const base = `${NODE_PATH}/${key}`;
  return typeof from === 'string' && from !== '' ? `${base}?from=${from}` : base;
}

module.exports = { CONCEPTS_PATH, TABS, conceptPath, tabOf, NODE_PATH, nodePath, NODES_PATH, PICTURE_PATH };
