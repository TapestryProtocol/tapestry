import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// The event-tagging core (src/lib/event-tagging) is a dependency-free CJS tree —
// the single source of truth for the wire shape + publish sequence (ADR
// event-tagging/0001, 0005). The UI imports it through this alias so the hook
// never re-inlines the wire shape. `server.fs.allow: ['..']` lets the dev server
// read it outside ui/; `build.commonjsOptions.include` lets the prod build
// transform the CJS tree (it lives outside node_modules). First cross-ui-boundary
// CJS import — verify the build resolves it via cycle-local.
const eventTaggingCore = fileURLToPath(new URL('../src/lib/event-tagging', import.meta.url))
// The broadcast-outcome core (story shared-concepts-seeding/1) is the single
// owner of what a publishToRelays result MEANS. Same cross-boundary CJS treatment
// as the event-tagging tree above, for the same reason: it must be unit-testable
// by the node runner, which cannot execute anything under ui/src.
const broadcastOutcomeCore = fileURLToPath(new URL('../src/lib/broadcastOutcome.js', import.meta.url))
// The identification-tags library (src/lib/identification-tags): the four required taggings and their canonical
// author, one definition for the server's check and the Identification Tags page (ADR
// assistant-identification-tags/0001 sub-decision 1). Same cross-boundary CJS treatment as the two above.
const identificationTagsCore = fileURLToPath(new URL('../src/lib/identification-tags', import.meta.url))
// Editing a Dictionary concept's header (src/lib/conceptHeaderEdit.js): the server's edit endpoint and the edit
// page's preview compose with the same code. Same cross-boundary CJS treatment as the three above.
const conceptHeaderEditCore = fileURLToPath(new URL('../src/lib/conceptHeaderEdit.js', import.meta.url))
// Create New Concept from the finder copies the shared header's tags (src/lib/conceptHeaderCopy.js): the server
// and the page's preview compose with the same code, as above.
const conceptHeaderCopyCore = fileURLToPath(new URL('../src/lib/conceptHeaderCopy.js', import.meta.url))
// The NIP-65 relay-list library (src/lib/relay-list): the server's outbox check and relay-list publish, and the Outbox
// Relays page's draft rules, compare relays by the same one spelling (ADR assistant-outbox-relays/0001 sub-decision 1).
// Same cross-boundary CJS treatment as the ones above.
const relayListCore = fileURLToPath(new URL('../src/lib/relay-list', import.meta.url))
// The profile checklist's items (src/lib/assistant-profile-items): one list for the server's check and the
// /assistant/profile page (ADR assistant-profile-checklist/0001 sub-decision 1). Same cross-boundary CJS treatment.
const assistantProfileItemsCore = fileURLToPath(new URL('../src/lib/assistant-profile-items', import.meta.url))
// The Appearance setting (src/lib/appearance.js): the choices, how one resolves, and the design-shell paths, also hand
// copied into index.html's pre-render script (ADR appearance-setting/0001). Same cross-boundary CJS treatment.
const appearanceCore = fileURLToPath(new URL('../src/lib/appearance.js', import.meta.url))
// The Look setting (src/lib/look.js): Linen or Kilim, site-storage-then-cookie read precedence, and bar logo rule
// (ADR brain-home/0002). Same cross-boundary CJS treatment.
const lookCore = fileURLToPath(new URL('../src/lib/look.js', import.meta.url))
// The Explorer's pure modules (ADR tapestry-explorer-read/0001): its role check, its Concepts table's states and its
// words. Node suites drive them without rendering. Same cross-boundary CJS treatment.
const explorerGateCore = fileURLToPath(new URL('../src/lib/explorerGate.js', import.meta.url))
const explorerConceptsCore = fileURLToPath(new URL('../src/lib/explorerConcepts.js', import.meta.url))
const explorerDemoCore = fileURLToPath(new URL('../src/lib/explorerDemo.js', import.meta.url))
const explorerWordsCore = fileURLToPath(new URL('../src/lib/explorerWords.js', import.meta.url))
// The rules every Explorer table shares (ADR tapestry-explorer-read/0002 Decision 4). Same cross-boundary CJS treatment.
const explorerTableCore = fileURLToPath(new URL('../src/lib/explorerTable.js', import.meta.url))
// The concept page's addresses and rules (ADR tapestry-explorer-read/0003 Decisions 5 and 10). Same CJS treatment.
const explorerAddressCore = fileURLToPath(new URL('../src/lib/explorerAddress.js', import.meta.url))
const explorerConceptCore = fileURLToPath(new URL('../src/lib/explorerConcept.js', import.meta.url))
// One word's page: its marks, reasons and lines (ADR tapestry-explorer-read/0005 Decision 5). Same CJS treatment.
const explorerWordCore = fileURLToPath(new URL('../src/lib/explorerWord.js', import.meta.url))
// The Nodes table's request, paged state and cells (ADR tapestry-explorer-nodes/0001 Implementation notes). Same CJS
// treatment.
const explorerNodesCore = fileURLToPath(new URL('../src/lib/explorerNodes.js', import.meta.url))
const explorerNodeMarksCore = fileURLToPath(new URL('../src/lib/explorerNodeMarks.js', import.meta.url))
// The trail "Where you are": its rules (ADR tapestry-explorer-connections/0001 Decision 2). Same CJS treatment.
const explorerTrailCore = fileURLToPath(new URL('../src/lib/explorerTrail.js', import.meta.url))
// The graph picture's geometry, orthogonal routing and state rules (ADR tapestry-explorer-search-tapestries/0001).
const explorerPictureCore = fileURLToPath(new URL('../src/lib/explorerPicture.js', import.meta.url))
// The picture "Concept headers only": folds, layout, line targets and lights (ADR tapestry-explorer-concept-headers-only/0001
// Decision 4). Same CJS treatment.
const explorerHeadersPictureCore = fileURLToPath(new URL('../src/lib/explorerHeadersPicture.js', import.meta.url))
// A concept drawn whole: what the tab "Graphical View" draws and where (ADR concept-graphical-view/0001). Same CJS treatment.
const explorerConceptGraphCore = fileURLToPath(new URL('../src/lib/explorerConceptGraph.js', import.meta.url))
// A graph's concept headers arranged by how they are integrated: a graph's picture "Graphical View" (ADR
// graph-graphical-view/0001). Same CJS treatment.
const explorerIntegrationGraphCore = fileURLToPath(new URL('../src/lib/explorerIntegrationGraph.js', import.meta.url))
// A word's Atoms beside a concept's property tree: what a word's tab "Graphical View" draws and says (ADR node-reduction-verdict/0003). Same CJS treatment.
const explorerWordAtomsCore = fileURLToPath(new URL('../src/lib/explorerWordAtoms.js', import.meta.url))
// A word's Relationships tab rules, URL view state, totals and neighbor kinds (ADR tapestry-explorer-connections/0002).
const explorerWordRelationshipsCore = fileURLToPath(new URL('../src/lib/explorerWordRelationships.js', import.meta.url))
// A relationship's page rules, sentences and property formatting (ADR tapestry-explorer-connections/0003).
const explorerRelationshipCore = fileURLToPath(new URL('../src/lib/explorerRelationship.js', import.meta.url))
// Links by key parsing, accessible names and caption rules (ADR tapestry-explorer-connections/0004).
const explorerLinksCore = fileURLToPath(new URL('../src/lib/explorerLinks.js', import.meta.url))
// Non-word node helpers: tag nodes, change entries, person nodes, placeholders (ADR tapestry-explorer-nodes/0002).
const explorerNonWordCore = fileURLToPath(new URL('../src/lib/explorerNonWord.js', import.meta.url))
// Concept part helpers (ADR tapestry-explorer-connections/0007).
const explorerPartCore = fileURLToPath(new URL('../src/lib/explorerPart.js', import.meta.url))
const explorerAdvancedCore = fileURLToPath(new URL('../src/lib/explorerAdvanced.js', import.meta.url))
// Advanced, "Node reduction": a word's readiness checklist as marks and words (ADR node-reduction/0001 Decision 6).
const explorerReductionCore = fileURLToPath(new URL('../src/lib/explorerReduction.js', import.meta.url))
// A concept's Health Audit: graph check-concept's answer as marks, words and links (ADR concept-health-audit/0001). Same CJS treatment.
const explorerConceptHealthCore = fileURLToPath(new URL('../src/lib/explorerConceptHealth.js', import.meta.url))
// The whole graph's JSON Schemas and Property Trees: graph check-json-schemas' answer as rows (ADR graph-health-audit/0001). Same CJS treatment.
const explorerJsonSchemasCore = fileURLToPath(new URL('../src/lib/explorerJsonSchemas.js', import.meta.url))
const explorerGraphHealthCore = fileURLToPath(new URL('../src/lib/explorerGraphHealth.js', import.meta.url))
const explorerNodeStatusCore = fileURLToPath(new URL('../src/lib/explorerNodeStatus.js', import.meta.url))
const explorerNodeReductionCore = fileURLToPath(new URL('../src/lib/explorerNodeReduction.js', import.meta.url))
// List panel and preview panel rules (ADR tapestry-explorer-finish/0001).
const explorerPanelsCore = fileURLToPath(new URL('../src/lib/explorerPanels.js', import.meta.url))
// Search and the results page helpers (ADR tapestry-explorer-search-tapestries/0003).
const explorerSearchCore = fileURLToPath(new URL('../src/lib/explorerSearch.js', import.meta.url))
// The graph picker helpers (ADR tapestry-explorer-search-tapestries/0004).
const explorerGraphPickerCore = fileURLToPath(new URL('../src/lib/explorerGraphPicker.js', import.meta.url))
// Tapestry-as-graph helpers (ADR tapestry-explorer-search-tapestries/0005).
const explorerTapestryCore = fileURLToPath(new URL('../src/lib/explorerTapestry.js', import.meta.url))
// Whole-page & part failure classification and detail redaction (ADR tapestry-explorer-finish/0002).
const explorerFailureCore = fileURLToPath(new URL('../src/lib/explorerFailure.js', import.meta.url))
// Where the sign-in page sends a visitor afterwards (ADR security-auth-exposure/0012). Same CJS treatment.
const signInReturnCore = fileURLToPath(new URL('../src/lib/signInReturn.js', import.meta.url))
// Single-open floating surface coordinator (ADR tapestry-explorer-finish/0003).
const explorerFloatingCore = fileURLToPath(new URL('../src/lib/explorerFloating.js', import.meta.url))
// The rules every change in the Explorer shares (ADR tapestry-explorer-change/0004).
const explorerChangeCore = fileURLToPath(new URL('../src/lib/explorerChange.js', import.meta.url))
// Firmware safety's state, the menu group's view and the lock line's words (ADR firmware-safety-switch/0003 § 1 and
// Amendment 1). Same CJS treatment.
const explorerSafetyCore = fileURLToPath(new URL('../src/lib/explorerSafety.js', import.meta.url))
// The trust lens on the graph picture (ADR explorer-trust-lens/0001).
const explorerTrustCore = fileURLToPath(new URL('../src/lib/explorerTrust.js', import.meta.url))
// A concept's name rules, run by graph create-concept and the new-concept form (ADR tapestry-explorer-change/0015
// Decision 1). It requires src/lib/slug.js, which the build must read too. Same CJS treatment.
const conceptNamesCore = fileURLToPath(new URL('../src/lib/conceptNames.js', import.meta.url))
// How a query finds a concept's primary property, in either shape of its link (ADR graph-operations-first-slice/0139).
const primaryPropertyLinkCore = fileURLToPath(new URL('../src/lib/primaryPropertyLink.js', import.meta.url))
// The sets workspace's rules: the tree, the counts, the selection and its words (ADR concept-sets-workspace/0003
// Decision 5). It requires explorerConcept and explorerWords, which the build already reads. Same CJS treatment.
const explorerSetsWorkspaceCore = fileURLToPath(new URL('../src/lib/explorerSetsWorkspace.js', import.meta.url))
// Brain front page: words, pure helpers, the threads beside its list, and Advanced page link groups (zero-require CJS).
const brainHomeWordsCore = fileURLToPath(new URL('../src/lib/brainHomeWords.js', import.meta.url))
const brainHomeCore = fileURLToPath(new URL('../src/lib/brainHome.js', import.meta.url))
const threadsCore = fileURLToPath(new URL('../src/lib/threads.js', import.meta.url))
const brainAdminsCore = fileURLToPath(new URL('../src/lib/brainAdmins.js', import.meta.url))
// What the pages for a passkey make of the server's answers (ADR security-auth-exposure/0016). Same CJS treatment.
const passkeyPagesCore = fileURLToPath(new URL('../src/lib/passkeyPages.js', import.meta.url))
const brainAdvancedLinksCore = fileURLToPath(new URL('../src/lib/brainAdvancedLinks.js', import.meta.url))

export default defineConfig({
  plugins: [react()],
  base: '/',
  resolve: {
    alias: {
      '@tapestry/event-tagging': eventTaggingCore,
      '@tapestry/broadcast-outcome': broadcastOutcomeCore,
      '@tapestry/identification-tags': identificationTagsCore,
      '@tapestry/concept-header-edit': conceptHeaderEditCore,
      '@tapestry/concept-header-copy': conceptHeaderCopyCore,
      '@tapestry/relay-list': relayListCore,
      '@tapestry/assistant-profile-items': assistantProfileItemsCore,
      '@tapestry/appearance': appearanceCore,
      '@tapestry/look': lookCore,
      '@tapestry/explorerGate': explorerGateCore,
      '@tapestry/explorerConcepts': explorerConceptsCore,
      '@tapestry/explorerWords': explorerWordsCore,
      '@tapestry/explorerDemo': explorerDemoCore,
      '@tapestry/explorerTable': explorerTableCore,
      '@tapestry/explorerAddress': explorerAddressCore,
      '@tapestry/explorerConcept': explorerConceptCore,
      '@tapestry/explorerWord': explorerWordCore,
      '@tapestry/explorerNodes': explorerNodesCore,
      '@tapestry/explorerNodeMarks': explorerNodeMarksCore,
      '@tapestry/explorerTrail': explorerTrailCore,
      '@tapestry/explorerPicture': explorerPictureCore,
      '@tapestry/explorerHeadersPicture': explorerHeadersPictureCore,
      '@tapestry/explorerConceptGraph': explorerConceptGraphCore,
      '@tapestry/explorerIntegrationGraph': explorerIntegrationGraphCore,
      '@tapestry/explorerWordRelationships': explorerWordRelationshipsCore,
      '@tapestry/explorerWordAtoms': explorerWordAtomsCore,
      '@tapestry/explorerRelationship': explorerRelationshipCore,
      '@tapestry/explorerLinks': explorerLinksCore,
      '@tapestry/explorerNonWord': explorerNonWordCore,
      '@tapestry/explorerPart': explorerPartCore,
      '@tapestry/explorerAdvanced': explorerAdvancedCore,
      '@tapestry/explorerReduction': explorerReductionCore,
      '@tapestry/explorerJsonSchemas': explorerJsonSchemasCore,
      '@tapestry/explorerGraphHealth': explorerGraphHealthCore,
      '@tapestry/explorerNodeStatus': explorerNodeStatusCore,
      '@tapestry/explorerNodeReduction': explorerNodeReductionCore,
      '@tapestry/explorerConceptHealth': explorerConceptHealthCore,
      '@tapestry/explorerPanels': explorerPanelsCore,
      '@tapestry/explorerSearch': explorerSearchCore,
      '@tapestry/explorerGraphPicker': explorerGraphPickerCore,
      '@tapestry/explorerTapestry': explorerTapestryCore,
      '@tapestry/explorerFailure': explorerFailureCore,
      '@tapestry/explorerFloating': explorerFloatingCore,
      '@tapestry/explorerChange': explorerChangeCore,
      '@tapestry/explorerSafety': explorerSafetyCore,
      '@tapestry/explorerTrust': explorerTrustCore,
      '@tapestry/conceptNames': conceptNamesCore,
      '@tapestry/primaryPropertyLink': primaryPropertyLinkCore,
      '@tapestry/signInReturn': signInReturnCore,
      '@tapestry/explorerSetsWorkspace': explorerSetsWorkspaceCore,
      '@tapestry/brainHomeWords': brainHomeWordsCore,
      '@tapestry/brainHome': brainHomeCore,
      '@tapestry/threads': threadsCore,
      '@tapestry/brainAdmins': brainAdminsCore,
      '@tapestry/passkeyPages': passkeyPagesCore,
      '@tapestry/brainAdvancedLinks': brainAdvancedLinksCore,
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    commonjsOptions: {
      include: [/src\/lib\/event-tagging/, /src\/lib\/broadcastOutcome/, /src\/lib\/identification-tags/, /src\/lib\/conceptHeaderEdit/, /src\/lib\/conceptHeaderCopy/, /src\/lib\/relay-list/, /src\/lib\/assistant-profile-items/, /src\/lib\/appearance/, /src\/lib\/look\.js/, /src\/lib\/explorerGate/, /src\/lib\/explorerConcepts/, /src\/lib\/explorerWords/, /src\/lib\/explorerDemo\.js/, /src\/lib\/tapestry-key-cypher\.js/, /src\/lib\/explorerTable/, /src\/lib\/explorerAddress/, /src\/lib\/explorerConcept\.js/, /src\/lib\/explorerWord\.js/, /src\/lib\/explorerNodes\.js/, /src\/lib\/explorerNodeMarks\.js/, /src\/lib\/explorerTrail\.js/, /src\/lib\/explorerPicture\.js/, /src\/lib\/explorerHeadersPicture\.js/, /src\/lib\/explorerConceptGraph\.js/, /src\/lib\/explorerIntegrationGraph\.js/, /src\/lib\/explorerWordRelationships\.js/, /src\/lib\/explorerRelationship\.js/, /src\/lib\/explorerLinks\.js/, /src\/lib\/explorerNonWord\.js/, /src\/lib\/explorerPart\.js/, /src\/lib\/explorerPanels\.js/, /src\/lib\/explorerAdvanced\.js/, /src\/lib\/explorerSearch\.js/, /src\/lib\/explorerGraphPicker\.js/, /src\/lib\/explorerTapestry\.js/, /src\/lib\/explorerFailure\.js/, /src\/lib\/explorerFloating\.js/, /src\/lib\/explorerChange\.js/, /src\/lib\/explorerTrust\.js/, /src\/lib\/explorerSafety\.js/, /src\/lib\/conceptNames\.js/, /src\/lib\/primaryPropertyLink\.js/, /src\/lib\/slug\.js/, /src\/lib\/explorerSetsWorkspace\.js/, /src\/lib\/explorerReduction\.js/, /src\/lib\/explorerConceptHealth\.js/, /src\/lib\/explorerJsonSchemas\.js/, /src\/lib\/explorerGraphHealth\.js/, /src\/lib\/explorerNodeStatus\.js/, /src\/lib\/explorerWordAtoms\.js/, /src\/lib\/explorerWay\.js/, /src\/lib\/explorerNodeReduction\.js/, /src\/lib\/signInReturn\.js/, /src\/lib\/brainHomeWords\.js/, /src\/lib\/brainHome\.js/, /src\/lib\/threads\.js/, /src\/lib\/brainAdmins\.js/, /src\/lib\/passkeyPages\.js/, /src\/lib\/brainAdvancedLinks\.js/, /node_modules/],
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: ['..'],
    },
    proxy: {
      '/api': {
        // Local control panel: default `docker compose` maps host :7778 (and :80 via nginx).
        // :8080 is the PRODUCTION remap only (OPERATIONS.md sed "80:80"→"127.0.0.1:8080:80"),
        // absent on a default local stack.
        target: 'http://localhost:7778',
        changeOrigin: true,
      },
    },
  },
})
