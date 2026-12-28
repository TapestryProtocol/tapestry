import { Navigate, useLocation, useParams } from 'react-router-dom';
import { CONCEPTS_PATH, conceptPath, nodePath } from '@tapestry/explorerAddress';
import ConceptsPage from './ConceptsPage';
import ConceptPage from './ConceptPage';
import ConceptOverview from './ConceptOverview';
import ElementsTable from './ElementsTable';
import SetsTab from './SetsTab';
import PropertiesTable from './PropertiesTable';
import CoreNodesTable from './CoreNodesTable';
import RelationshipsTable from './RelationshipsTable';
import ConceptPictures from './ConceptPictures';
import ConceptGraphical from './ConceptGraphical';
import ConceptHealthAudit from './ConceptHealthAudit';
import WordPage from './WordPage';
import WordOverview from './WordOverview';
import WordGraphical from './WordGraphical';
import WordRelationships from './WordRelationships';
import NodesPage from './NodesPage';
import PicturePage from './PicturePage';
import FindingsPage from './FindingsPage';
import WeftsPage from './WeftsPage';
import SetupPage from './SetupPage';
import ExplorerStart from './ExplorerStart';
import HealthAuditPage, { HealthAuditJsonSchemas, HealthAuditNodeReduction, HealthAuditNodeStatus, HealthAuditOverviewTab, HealthAuditPart, HealthAuditToOverview } from './HealthAuditPage';
import RelationshipPage from './RelationshipPage';
import SearchResultsPage from './SearchResultsPage';

/**
 * The Explorer's child routes (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4;
 * ADR tapestry-explorer-read/0005 Decision 6; ADR tapestry-explorer-nodes/0001 Decision 7). App.jsx mounts them under
 * one route, { path: '/explorer', element: <ExplorerPage />, children: explorerRoutes }, whose page keeps the gate and
 * the frame and renders the matched child through <Outlet>.
 *
 *   /explorer                          the Concepts table, with replace; the Set up page while the graph is blank
 *   /explorer/concepts                 the Concepts page: K1's head and the Concepts table
 *   /explorer/nodes                    the Nodes page: K1's head and the Nodes table
 *   /explorer/picture                  the Picture page: K1's head and the whole graph's picture
 *   /explorer/findings                 the Findings page: where the graph breaks the firmware's rules
 *   /explorer/wefts                    the Wefts page: the loaded .weft files, to load and export
 *   /explorer/setup                    the Set up page: a first install, step by step
 *   /explorer/health-audit             the Health Audit page on "Overview": K1's head and the audit's checks;
 *                                      /node-status, /json-schemas and /node-reduction open its other sub-tabs; any
 *                                      other path under it opens "Overview", with replace and the query kept
 *   /explorer/concept/{key}            one concept on "Overview"; /elements, /sets, /properties, /core and
 *                                      /relationships open its tables. /sets opens on Tree, the sets workspace;
 *                                      ?view=table opens the Sets table (ADR concept-sets-workspace/0003 Decision 1).
 *                                      /pictures opens its three pictures, and /graphical the concept drawn whole (ADR
 *                                      concept-graphical-view/0001); /health-audit says whether the concept is put
 *                                      together properly (ADR concept-health-audit/0001)
 *   /explorer/concept/{key}/...        any other path under a concept: its "Overview", with replace
 *   /explorer/node/{key}               one word's page on "Overview"; ?from={concept key} names the concept it is
 *                                      seen from; /relationships opens its Relationships tab
 *   /explorer/node/{key}/...           any other path under a word: the word page's guard reads it first. With no
 *                                      other key, it moves it to the word's "Overview", or its tab in other letters
 *                                      to the tab, with replace and the query kept; a second key shows the
 *                                      not-found card (ADR tapestry-explorer-connections/0005 Decision 2 and
 *                                      Amendment 3)
 *   /explorer/...                      any other path: the Concepts table, with replace
 *
 * Every address comes from src/lib/explorerAddress.js; a redirect inside a splat route gives an absolute one.
 */

// Any other path under a concept opens that concept's "Overview", the address's query kept, its route among it (ADR
// tapestry-explorer-connections/0001 Decision 6).
function ToOverview() {
  const { key } = useParams();
  const { search } = useLocation();
  return <Navigate to={`${conceptPath(key)}${search}`} replace />;
}

function ToWordOverview() {
  const { key } = useParams();
  const { search } = useLocation();
  return <Navigate to={`${nodePath(key)}${search}`} replace />;
}

const explorerRoutes = [
  { index: true, element: <ExplorerStart /> },
  { path: 'concepts', element: <ConceptsPage /> },
  {
    path: 'concept/:key',
    element: <ConceptPage />,
    children: [
      { index: true, element: <ConceptOverview /> },
      { path: 'elements', element: <ElementsTable /> },
      { path: 'sets', element: <SetsTab /> },
      { path: 'properties', element: <PropertiesTable /> },
      { path: 'core', element: <CoreNodesTable /> },
      { path: 'relationships', element: <RelationshipsTable /> },
      { path: 'pictures', element: <ConceptPictures /> },
      { path: 'graphical', element: <ConceptGraphical /> },
      { path: 'health-audit', element: <ConceptHealthAudit /> },
      { path: '*', element: <ToOverview /> },
    ],
  },
  {
    path: 'node/:key',
    element: <WordPage />,
    children: [
      { index: true, element: <WordOverview /> },
      { path: 'relationships', element: <WordRelationships /> },
      { path: 'graphical', element: <WordGraphical /> },
      // Any other path: WordPage's guard reads it first and, before the page reads, moves it or shows the not-found card
      // (ADR tapestry-explorer-connections/0005 Decision 2 and Amendment 3), so nothing this story opens reaches here.
      { path: '*', element: <ToWordOverview /> },
    ],
  },
  { path: 'nodes', element: <NodesPage /> },
  { path: 'picture', element: <PicturePage /> },
  { path: 'findings', element: <FindingsPage /> },
  { path: 'wefts', element: <WeftsPage /> },
  { path: 'setup', element: <SetupPage /> },
  {
    path: 'health-audit',
    element: <HealthAuditPage />,
    children: [
      { index: true, element: <HealthAuditOverviewTab /> },
      { path: 'node-status', element: <HealthAuditNodeStatus /> },
      { path: 'json-schemas', element: <HealthAuditJsonSchemas /> },
      { path: 'node-reduction', element: <HealthAuditNodeReduction /> },
      { path: '*', element: <HealthAuditToOverview /> },
    ],
  },
  { path: 'search', element: <SearchResultsPage /> },
  { path: 'relationship/:type/:from/:to', element: <RelationshipPage /> },
  { path: '*', element: <Navigate to={CONCEPTS_PATH} replace /> },
];

export default explorerRoutes;
export { explorerRoutes };
