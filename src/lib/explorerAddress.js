/**
 * The Explorer's addresses (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4):
 * the Concepts table's, and a concept's page with each of its tabs. Every link the Explorer draws takes its address from here, so a later grammar changes this
 * module and the route table alone.
 *
 *   CONCEPTS_PATH        the Concepts table: /explorer/concepts
 *   TABS                 a concept page's tabs, in order: overview, elements, sets, properties, core, relationships
 *   conceptPath(key, tab)  /explorer/concept/{key} for overview (or no tab), /explorer/concept/{key}/{tab} for the rest
 *   tabOf(segment)       the tab an address's last segment names: overview for none, the tab for any other entry of
 *                        TABS, null for anything else
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerAddress` alias in ui/vite.config.js.
 */

'use strict';

const CONCEPTS_PATH = '/explorer/concepts';
const CONCEPT_PATH = '/explorer/concept';
const TABS = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships'];

// A tapestryKey is a UUID, so it stands in the address as it is.
function conceptPath(key, tab) {
  const base = `${CONCEPT_PATH}/${key}`;
  return !tab || tab === 'overview' ? base : `${base}/${tab}`;
}

function tabOf(segment) {
  if (segment === undefined || segment === null || segment === '') return 'overview';
  return segment !== 'overview' && TABS.includes(segment) ? segment : null;
}

module.exports = { CONCEPTS_PATH, TABS, conceptPath, tabOf };
