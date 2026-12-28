'use strict';
/**
 * tapestry-explorer-read #1: the Explorer's wiring. Its two routes, the aliases of its three pure modules, its place in
 * the design family, the boundaries every Explorer file keeps, the ledger row that asks for the design system's sync, and
 * the design system's three pieces.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md
 *
 * Classes (source and unit level; stack-free: no request, no child process, no write):
 *   S1 - ui/src/App.jsx, read through the root `typescript` parser: /explorer/concepts (or EXPLORER_PATH) opens
 *        <ExplorerPage /> at top level, outside /tapestry, and /explorer sends there with <Navigate>.
 *                                                                                   [Entry; ADR Decision 4]
 *   S2 - ui/vite.config.js declares @tapestry/explorerGate, @tapestry/explorerConcepts and @tapestry/explorerWords, each
 *        resolving ../src/lib/<name>.js, and build.commonjsOptions.include covers each.  [ADR Implementation notes]
 *   S3 - /explorer joins the design family in src/lib/appearance.js and in ui/index.html's pre-render script, so the
 *        ground is painted before the page mounts, in both looks.     [Top bar and account menu; ADR Decision 7]
 *   S4 - boundaries over every code file under ui/src/pages/explorer/ and every src/lib/explorer*.js: no point of view,
 *        no 64-character hex literal, no alert of the top bar, GET alone to the two addresses, and (the source half of
 *        P30) no class or attribute set on the document element.                  [ADR Decisions 2, 3, 5, 7; D3]
 *   S5 - an OPEN ledger row under ledger/ asks to sync ui/src/pages/explorer/ds/ from the brand repository.
 *                                                                                   [ADR Decision 7, Consequences]
 *   S6 - the Explorer takes Button and Card from ./ds/, mounts no Wordmark (ADR 0009), builds no stand-in. [ADR Decision 7]
 *   S7 - the pages take their words from src/lib/explorerWords.js: every Explorer file outside ds/ that shows words
 *        imports it, the page or the frame among them, and no such file retypes a string WORDS or FILLS holds.
 *                                                                                              [ADR Decision 8]
 *
 * A boundary test over a folder or a module that does not exist fails and names what is missing: an empty folder
 * proves nothing. S4's address check reads every '/api/' address written in an Explorer file, so each must be one of the
 * two addresses in full; a request built from a shared prefix fails it. S4 reads a method only where a request can take
 * one (a `method` key or member), so a word such as 'Delete' or 'Post' elsewhere is no method. P30's source half bars
 * setting a class, an attribute or a style on the document element, directly or through a variable that holds it;
 * reading it (a size, an attribute, a comparison, getComputedStyle) is allowed. The files in ds/ are Explorer files
 * and are scanned too: taken unedited, they trip S4 only by a real breach, which the Implementer raises (Decision 7).
 * S7 skips ds/, whose files are the design system's own. It reads WORDS and FILLS from the words file as the lib suite
 * does and retypes none. A WORDS or FILLS string of 8 characters or more, each {slot} matching anything, must stand in
 * no string literal, template text or JSX text (a template's substitutions and an element's expressions stand where a
 * slot may be). The match is case-sensitive and stops at word edges, so a CSS class such as "explorer", an aria value
 * such as "page", a name such as "ExplorerFrame" and a module path are no words. A file shows words when it holds JSX
 * text with a letter (an HTML entity such as &ndash; is no letter), a letter in a literal aria-label, title, alt,
 * placeholder or label, or names WORDS or FILLS. A file takes its words from the module by importing it, or by
 * importing a file under the Explorer's folder that only passes the module's names on (`export ... from`).
 *
 * EXPECTED NOW (pre-implementation, at 811d08642): every test here FAILS. App.jsx has no /explorer route; vite.config.js
 * declares none of the three aliases; /explorer is in no pre-render family; ui/src/pages/explorer/ and
 * src/lib/explorer*.js do not exist; no ledger row names ui/src/pages/explorer/ds/; S7 has no page and no words module
 * to read. No test is a guard that passes now.
 * Story tapestry-explorer-read #2 adds explorerTable to S2's aliases, so S2 fails until ui/vite.config.js declares
 * @tapestry/explorerTable and its CommonJS include covers it (ADR tapestry-explorer-read/0002 Implementation notes).
 * Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 5) rewrites S1 for one route /explorer
 * whose children are explorerRoutes, adds explorerAddress and explorerConcept to S2's aliases, and adds the four reads
 * its page sends to S4's addresses. S1 and S2 fail until App.jsx and ui/vite.config.js change.
 * Inside S3, three checks hold today and must keep holding: /explorerx and /tapestry/explorer get no family, and
 * ui/src/styles.css paints the design family's ground in Light and in Dark. S3 still fails now, on /explorer.
 * Story tapestry-explorer-read #4 (ADR tapestry-explorer-read/0004 Decision 5) adds the three reads its tables send,
 * list-properties, list-core-nodes and list-concept-relationships, to S4's addresses. S4's address test also asks that
 * an Explorer file name each address, so a list entry with no file behind it fails. EXPECTED NOW (story 4,
 * pre-implementation): that test fails and names the three addresses no file names yet; the other ten pass.
 * Story tapestry-explorer-read #5 (ADR tapestry-explorer-read/0005 Decisions 2 to 4 and 7) adds the word page's three
 * reads, list-validation-nodes, check-node and list-node-concepts, to S4's addresses. EXPECTED NOW (story 5,
 * pre-implementation): S4's address test fails and names those three addresses, which no Explorer file names yet; the
 * other ten pass.
 * Story tapestry-explorer-nodes #1 (ADR tapestry-explorer-nodes/0001 Decision 7 and Implementation notes) adds
 * explorerNodes to S2's aliases and the Nodes table's two reads, list-nodes and list-labels, to S4's addresses.
 * EXPECTED NOW (nodes #1, pre-implementation): S2 fails on the missing alias '@tapestry/explorerNodes' and its CommonJS
 * include, and S4's address test names list-nodes and list-labels, which no Explorer file names yet; the other nine pass.
 * Story tapestry-explorer-read #7 (ADR tapestry-explorer-read/0007 Decisions 2 and 3) adds the Elements table's marks
 * read, check-elements, which ui/src/pages/explorer/useMarks.js sends, to S4's addresses. EXPECTED NOW (story 7,
 * pre-implementation): S4's address test fails and names /api/tapestry/graph/check-elements, which no Explorer file
 * names yet; the other ten pass.
 * Story tapestry-explorer-connections #1 (ADR tapestry-explorer-connections/0001 Implementation notes) adds explorerTrail,
 * the trail's rules, to S2's aliases. Its reads are ones S4 already lists (list-validation-nodes, now with place, and
 * resolve). EXPECTED NOW (connections #1, pre-implementation): S2 fails on the missing alias '@tapestry/explorerTrail'
 * and its CommonJS include; the other tests pass.
 * Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Decisions 2 and 6) adds the box's read,
 * lookup-name, and the add's write, add-to-concept, to S4's addresses. EXPECTED NOW (change #5, pre-implementation):
 * S4's address test fails and names those two addresses, which no Explorer file names yet; the other tests pass.
 * Story tapestry-explorer-change #6 (ADR tapestry-explorer-change/0006 Decisions 1 and 4) adds the offer's write,
 * update-property, to S4's addresses (its read, describe-properties, Advanced already sends). EXPECTED NOW (change #6,
 * pre-implementation): S4's address test fails and names /api/tapestry/graph/update-property, which no Explorer file
 * names yet; the other tests pass.
 * Story tapestry-explorer-change #8 (ADR tapestry-explorer-change/0008) adds list-relationship-types, add-relationship,
 * remove-relationship and batch to S4's addresses. EXPECTED NOW (change #8, pre-implementation): S4's address test
 * fails and names those four, which no Explorer file names yet; the other tests pass.
 * Story tapestry-explorer-change #18 (ADR tapestry-explorer-change/0018) adds add-property and remove-property to S4's
 * addresses (update-property is there since change #6). Added during implementation: Test Design left them out.
 * Story tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016 Decision 8) adds enumerate and unenumerate.
 * Added during implementation: Test Design left them out.
 * Story tapestry-explorer-change #9 (ADR tapestry-explorer-change/0009) adds list-set-links, create-set, link-set,
 * unlink-set and delete-set to S4's addresses. EXPECTED NOW (change #9, pre-implementation): S4's address test fails
 * and names those five, which no Explorer file names yet; the other tests pass.
 * Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010) adds list-element-moves and move-element to S4's
 * addresses. EXPECTED NOW (change #10, pre-implementation): S4's address test fails and names those two, which no
 * Explorer file names yet; the other tests pass.
 * Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 1 and Implementation notes; its plan, the wiring
 * row) re-aims S4's address test: /api/firmware-safety, GET and PUT, is allowed from
 * ui/src/pages/explorer/FirmwareSafetyContext.jsx alone. Any other Explorer file that names the address, or sets PUT,
 * fails S4, and only useChange.js may POST, as before. The address is kept out of ADDRESSES, whose every entry an
 * Explorer file must name, so the re-aim asks nothing of a file that doesn't exist yet. EXPECTED NOW (story 3,
 * pre-implementation): every test passes. S4 is a guard here: no Explorer file names the address or sets PUT today, and
 * it fails only if one other than FirmwareSafetyContext.jsx comes to.
 * Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decisions 1, 2 and 4, and Amendment 1,
 * point 1) adds explorerNodeMarks, the Nodes tab's mark rules, to S2's aliases, and the reads useNodeMarks.js sends,
 * list-words and check-nodes, to S4's addresses. EXPECTED NOW (validation #1, pre-implementation): S2 fails on the
 * missing alias '@tapestry/explorerNodeMarks' and its CommonJS include, and S4's address test fails and names
 * /api/tapestry/graph/list-words and /api/tapestry/graph/check-nodes, which no Explorer file names yet; the other tests
 * pass.
 * Story node-reduction #1 (ADR node-reduction/0001 Decision 6) adds check-reduction-readiness, the read the Advanced tab
 * "Node reduction" sends, to S4's addresses. Added at implementation, when the test plan was found to have missed it.
 * Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decisions 4 and 5) adds explorerWordAtoms to S2's
 * aliases and describe-atoms, the read a word's tab "Graphical View" sends, to S4's addresses. EXPECTED NOW (story 3,
 * pre-implementation): S2 fails on the missing alias '@tapestry/explorerWordAtoms' and its CommonJS include, and S4's
 * address test fails and names /api/tapestry/graph/describe-atoms, which no Explorer file names yet; the rest pass.
 * Story graph-graphical-view #1 (ADR graph-graphical-view/0001, Implementation notes) adds explorerIntegrationGraph to S2's
 * aliases. EXPECTED NOW (pre-implementation): S2 fails on the missing alias '@tapestry/explorerIntegrationGraph' and its
 * CommonJS include; the rest pass.
 * Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 §§ 3a and 4a, and Implementation notes, "A word's
 * page"; its plan, engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md,
 * "Existing suites") re-aims S4's address test: ADDRESSES gains GET /api/tapestry/lifecycle/firmware-edits, the read a
 * word's page sends for the owner, and /api/tapestry/lifecycle/seed-firmware, the restore, a POST sent through
 * useChange.js (WRITER) alone, as every change is. EXPECTED NOW (story 4, pre-implementation): S4's address test fails
 * and names those two addresses, which no Explorer file names yet; the other tests pass.
 * Story concept-health-audit #1 (ADR concept-health-audit/0001 Decision 4) adds check-concept, the read a concept's tab
 * "Health Audit" sends, to S4's addresses. EXPECTED NOW (pre-implementation): S4's address test fails and names it; the
 * other tests pass.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const APP = path.join(ROOT, 'ui/src/App.jsx');
const VITE = path.join(ROOT, 'ui/vite.config.js');
const MENU_MODULE = path.join(ROOT, 'ui/src/config/avatarMenuLinks.js');
const APPEARANCE_LIB = path.join(ROOT, 'src/lib/appearance.js');
const INDEX_HTML = path.join(ROOT, 'ui/index.html');
const STYLES = path.join(ROOT, 'ui/src/styles.css');
const EXPLORER_DIR = path.join(ROOT, 'ui/src/pages/explorer');
const DS_DIR = path.join(EXPLORER_DIR, 'ds');
const PAGE = path.join(EXPLORER_DIR, 'ExplorerPage.jsx');
const SRC_LIB = path.join(ROOT, 'src/lib');
const LEDGER = path.join(ROOT, 'ledger');

const ADR = 'ADR tapestry-explorer-read/0001';
const PURE_MODULES = ['explorerGate', 'explorerConcepts', 'explorerWords'];
// Story tapestry-explorer-read #2 adds src/lib/explorerTable.js, aliased like the three (ADR tapestry-explorer-read/0002
// Implementation notes; its test plan, "Story 1's suites"). Only S2 names it, so no other test here waits on it.
// Story tapestry-explorer-read #3 adds explorerAddress and explorerConcept (ADR tapestry-explorer-read/0003 Implementation notes).
// Story tapestry-explorer-nodes #1 adds explorerNodes (ADR tapestry-explorer-nodes/0001 Implementation notes).
// Story tapestry-explorer-search-tapestries #3 adds explorerPicture (ADR tapestry-explorer-search-tapestries/0001 Implementation notes),
// and tapestry-explorer-connections #1 explorerTrail (ADR tapestry-explorer-connections/0001 Implementation notes),
// and tapestry-explorer-connections #5 explorerWordRelationships (ADR tapestry-explorer-connections/0002 Implementation notes),
// and tapestry-explorer-connections #7 explorerRelationship (ADR tapestry-explorer-connections/0003 Implementation notes),
// and tapestry-explorer-connections #4 explorerLinks (ADR tapestry-explorer-connections/0004 Decision 2),
// and tapestry-explorer-nodes #4 explorerAdvanced (ADR tapestry-explorer-nodes/0004 Decision 7),
// and tapestry-explorer-validation #1 explorerNodeMarks (ADR tapestry-explorer-validation/0001 Amendment 1, point 1).
// and tapestry-explorer-concept-headers-only #1 explorerHeadersPicture (ADR tapestry-explorer-concept-headers-only/0001 Decision 4).
// and graph-graphical-view #1 explorerIntegrationGraph (ADR graph-graphical-view/0001, Implementation notes).
const ALIASED_MODULES = [...PURE_MODULES, 'explorerTable', 'explorerAddress', 'explorerConcept', 'explorerNodes', 'explorerTrail', 'explorerPicture', 'explorerWordRelationships', 'explorerRelationship', 'explorerLinks', 'explorerNonWord', 'explorerPart', 'explorerPanels', 'explorerAdvanced', 'explorerSearch', 'explorerGraphPicker', 'explorerTapestry', 'explorerFailure', 'explorerFloating', 'explorerHeadersPicture', 'explorerIntegrationGraph', 'explorerNodeMarks', 'explorerWordAtoms'];
const EXPLORER_PATH_VALUE = '/explorer/concepts';
// Story tapestry-explorer-read #3 reads four more (ADR tapestry-explorer-read/0003 Decisions 6 and 7). Story #4 reads
// three more, one for each new table (ADR tapestry-explorer-read/0004 Decision 5).
const ADDRESSES = [
  '/api/auth/user-classification', '/api/tapestry/graph/list-concepts', '/api/tapestry/graph/list-elements', '/api/tapestry/graph/list-sets',
  '/api/tapestry/graph/list-tapestries', '/api/tapestry/graph/resolve',
  '/api/tapestry/graph/list-properties', '/api/tapestry/graph/list-core-nodes', '/api/tapestry/graph/list-concept-relationships',
  // Story 5 (ADR tapestry-explorer-read/0005 Decisions 2 to 4): the word page's three reads.
  '/api/tapestry/graph/list-validation-nodes', '/api/tapestry/graph/check-node', '/api/tapestry/graph/list-node-concepts',
  // Story 6 (ADR tapestry-explorer-read/0006 Decisions 1 and 6): the word page's fourth read, its fields card's.
  '/api/tapestry/graph/list-node-fields',
  // Story tapestry-explorer-nodes #1 (ADR tapestry-explorer-nodes/0001 Decision 7): the Nodes table's two reads.
  '/api/tapestry/graph/list-nodes', '/api/tapestry/graph/list-labels',
  // Story tapestry-explorer-read #7 (ADR tapestry-explorer-read/0007 Decisions 2 and 3): the Elements table's marks.
  '/api/tapestry/graph/check-elements',
  // The Findings page (ADR fibercode-v2/0001).
  '/api/tapestry/rules/check-wire',
  // Its wefts (ADR fibercode-v2/0002).
  '/api/tapestry/lifecycle/list-wefts',
  // The Set up page of a first install, which /explorer opens while the graph is blank: its state, and each step.
  '/api/tapestry/lifecycle/setup-status', '/api/tapestry/lifecycle/install-setup',
  // Its demo panel, on a demo stand-up alone (docs/fibercode-v2/DEMO.md): whether it shows, and the raw Cypher it sends.
  '/api/fiber-demo', '/api/neo4j/query',
  // Story tapestry-explorer-search-tapestries #3 (ADR tapestry-explorer-search-tapestries/0001 Decision 1): the graph picture read.
  '/api/tapestry/graph/picture',
  // Story tapestry-explorer-concept-headers-only #1 (ADR tapestry-explorer-concept-headers-only/0001 Decision 5): the
  // picture "Concept headers only" reads its concept headers and lines.
  '/api/tapestry/graph/concept-integration',
  // Story tapestry-explorer-connections #5 (ADR tapestry-explorer-connections/0002 Decision 1): a word's Relationships tab read.
  '/api/tapestry/graph/list-node-relationships',
  // Story tapestry-explorer-connections #7 (ADR tapestry-explorer-connections/0003 Decision 1): a relationship's page reads.
  '/api/tapestry/graph/describe-relationship', '/api/tapestry/graph/find-relationship-record',
  // Story tapestry-explorer-connections #4 (ADR tapestry-explorer-connections/0004 Decision 1): links by key in a word.
  '/api/tapestry/graph/list-node-links',
  // Story tapestry-explorer-nodes #2 (ADR tapestry-explorer-nodes/0002): a node that is not a word.
  '/api/tapestry/graph/describe-non-word', '/api/tapestry/graph/lookup-nodes', '/api/tapestry/graph/list-relationships',
  // Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decision 5): a word's tab "Graphical View".
  '/api/tapestry/graph/describe-atoms',
  // Story tapestry-explorer-connections #6 (ADR tapestry-explorer-connections/0007): concept parts.
  '/api/tapestry/graph/describe-part',
  // Story tapestry-explorer-nodes #4 (ADR tapestry-explorer-nodes/0004 Decision 2): Advanced, "Neo4j properties".
  '/api/tapestry/graph/describe-properties',
  // Story tapestry-explorer-nodes #5 (ADR tapestry-explorer-nodes/0005 Decision 2): Advanced, "Stored JSON".
  '/api/tapestry/graph/describe-stored-json',
  // Story tapestry-explorer-search-tapestries #1 (ADR tapestry-explorer-search-tapestries/0003 Decision 1): Explorer search.
  '/api/tapestry/graph/search-explorer',
  // Story tapestry-explorer-search-tapestries #2 (ADR tapestry-explorer-search-tapestries/0004 Decision 1): graph picker.
  '/api/tapestry/graph/list-graphs',
  // Story tapestry-explorer-search-tapestries #4 (ADR tapestry-explorer-search-tapestries/0005 Decision 1): tapestry page.
  '/api/tapestry/graph/describe-tapestry',
  // Story tapestry-explorer-change #4 (ADR tapestry-explorer-change/0004 Decisions 3 and 6): the new-element form's read,
  // and the Explorer's first write, create-element, sent by useChange.js alone (WRITER).
  '/api/tapestry/graph/describe-concept', '/api/tapestry/graph/create-element',
  // Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Decisions 2 and 6): the box under Name reads
  // lookup-name; "Add this {name} to {concept}" sends add-to-concept, through useChange.js (WRITER) as every change is.
  '/api/tapestry/graph/lookup-name', '/api/tapestry/graph/add-to-concept',
  // Story tapestry-explorer-change #6 (ADR tapestry-explorer-change/0006 Decisions 1 and 4): the offer under a required
  // Description sends update-property, through useChange.js (WRITER); its author read, describe-properties, is listed above.
  '/api/tapestry/graph/update-property',
  // Story tapestry-explorer-change #7 (ADR tapestry-explorer-change/0007 Decisions 1 and 5): a word's page asks
  // delete-node's dry run whether "Delete {name}…" shows, and the confirm card sends it, both through useChange.js (WRITER).
  '/api/tapestry/graph/delete-node',
  // Story tapestry-explorer-change #8 (ADR tapestry-explorer-change/0008 Decisions 1 and 5 to 8): a word's Relationships
  // tab reads list-relationship-types for which rows take a control, the chooser over the whole graph reads
  // search-explorer (listed above), and the tab sends add-relationship, remove-relationship and a move's batch through
  // useChange.js (WRITER).
  '/api/tapestry/graph/list-relationship-types', '/api/tapestry/graph/add-relationship', '/api/tapestry/graph/remove-relationship',
  '/api/tapestry/graph/batch',
  // Story tapestry-explorer-change #9 (ADR tapestry-explorer-change/0009 Decisions 1 to 9): a concept's Sets tab reads
  // list-set-links for which rows take a control, and sends create-set, link-set, unlink-set and delete-set (its dry run
  // and the delete) through useChange.js (WRITER).
  '/api/tapestry/graph/list-set-links', '/api/tapestry/graph/create-set', '/api/tapestry/graph/link-set',
  '/api/tapestry/graph/unlink-set', '/api/tapestry/graph/delete-set',
  // Story tapestry-explorer-change #15 (ADR tapestry-explorer-change/0015 Decisions 5 and 8): "New concept" on the whole
  // graph's Concepts table sends create-concept, through useChange.js (WRITER); its box reads lookup-name, listed above.
  '/api/tapestry/graph/create-concept',
  // Story tapestry-explorer-change #18 (ADR tapestry-explorer-change/0018 Decisions 4, 7 and 9): a concept's Properties
  // tab reads list-properties, describe-concept and describe-properties (listed above); its form sends add-property, a
  // row's card update-property (listed above), and the confirm card remove-property's dry run and the removal, each
  // through useChange.js (WRITER).
  '/api/tapestry/graph/add-property', '/api/tapestry/graph/remove-property',
  // Story tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016 Decision 8): a row's values control sends
  // enumerate and unenumerate through useChange.js (WRITER); the chooser's read, list-concepts, is listed above.
  '/api/tapestry/graph/enumerate', '/api/tapestry/graph/unenumerate',
  // Story tapestry-explorer-change #19 (ADR tapestry-explorer-change/0019 Decisions 6, 7 and 9): a word's card "Concepts
  // {name} is an element of" sends add-to-concept (listed above) and remove-from-concept through useChange.js (WRITER);
  // its reads, list-concepts with takes, list-sets, describe-concept and list-node-concepts, are listed above.
  '/api/tapestry/graph/remove-from-concept',
  // Story tapestry-explorer-change #20 (ADR tapestry-explorer-change/0020 Decisions 3, 4 and 6): a word's Fields card
  // reads describe-section, for the owner and an admin alone, whether "Edit {name}'s fields" shows; the form sends
  // update-node, through useChange.js (WRITER); its other reads, describe-concept and lookup-nodes, are listed above.
  '/api/tapestry/graph/describe-section', '/api/tapestry/graph/update-node',
  // Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010 Decisions 2 and 5): a writer's word page reads
  // list-element-moves for which concept lines take "Move {name} to another set", and sends move-element through
  // useChange.js (WRITER).
  '/api/tapestry/graph/list-element-moves', '/api/tapestry/graph/move-element',
  // Story tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011 Decisions 6 and 8): a concept's rename form sends
  // update-concept, and its confirm card delete-concept's dry run and delete, through useChange.js (WRITER).
  '/api/tapestry/graph/update-concept', '/api/tapestry/graph/delete-concept',
  // Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decisions 1, 2 and 4): the Nodes tab's
  // marks. useNodeMarks.js reads list-words for "Check every word" and check-nodes for the page in view and the batches.
  '/api/tapestry/graph/list-words', '/api/tapestry/graph/check-nodes',
  // Story node-reduction #1 (ADR node-reduction/0001 Decision 6): Advanced, "Node reduction". NodeReductionTab.jsx reads
  // check-reduction-readiness on opening and on "Check again".
  '/api/tapestry/graph/check-reduction-readiness',
  // Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decision 8): the tab's "Create its Atoms…", its dry run and
  // the change, both through useChange.js (WRITER).
  '/api/tapestry/graph/create-atoms',
  // Story concept-health-audit #1 (ADR concept-health-audit/0001 Decision 4): a concept's tab "Health Audit".
  // ConceptHealthAudit.jsx reads check-concept on opening and on "Check again".
  '/api/tapestry/graph/check-concept',
  // Story graph-health-audit #1 (ADR graph-health-audit/0001 Decision 5): the whole graph's sub-tab "JSON Schemas and
  // Property Trees". JsonSchemasAudit.jsx reads every page of check-json-schemas on opening.
  '/api/tapestry/graph/check-json-schemas',
  // Story graph-health-overview #2 (ADR graph-health-overview/0002 Decision 5): the sub-tab "Node Status". useNodeStatus.js
  // reads list-node-status on opening, then check-validation, 100 words at a time.
  '/api/tapestry/graph/list-node-status', '/api/tapestry/graph/check-validation',
  // Story graph-node-reduction #1 (ADR graph-node-reduction/0001 Decision 4): the sub-tab "Node Reduction".
  // useNodeReduction.js reads list-node-status on opening, then check-reduction-states, 100 words at a time.
  '/api/tapestry/graph/check-reduction-states',
  // Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 §§ 3a and 4a): a word's page reads
  // lifecycle firmware-edits for the owner (GET, ?node=<key>), and "Restore firmware's version" sends seed-firmware
  // through useChange.js (WRITER), which alone POSTs.
  '/api/tapestry/lifecycle/firmware-edits', '/api/tapestry/lifecycle/seed-firmware',
];
// Phase 2 of the Explorer changes the graph (story tapestry-explorer-change #4, ADR tapestry-explorer-change/0004
// Decision 6): one file sends every change, as a POST, and no other file names a method but GET.
const WRITER = 'ui/src/pages/explorer/useChange.js';
// Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 1, and its Implementation notes' "Test-file
// changes"): the switch's read and its change, GET and PUT /api/firmware-safety, sent by FirmwareSafetyContext.jsx
// alone. The address is not in ADDRESSES, so no other Explorer file may name it, and PUT is a method that file alone may
// set. The rule that only WRITER POSTs stands: this is a PUT, and FirmwareSafetyContext.jsx may set no POST.
const SAFETY_ADDRESS = '/api/firmware-safety';
const SAFETY_FILE = 'ui/src/pages/explorer/FirmwareSafetyContext.jsx';
const SAFETY_ADR = 'ADR firmware-safety-switch/0003 § 1';
const DS_PIECES = ['Button', 'Card', 'Wordmark'];
// The pieces the page mounts. The top bar's wordmark is the design shell's home link, so the page mounts no Wordmark
// (ADR tapestry-explorer-read/0009 Decisions 2 and 4); a Wordmark of its own is still a stand-in.
const DS_MOUNTED = ['Button', 'Card'];
const CODE_FILE = /\.(jsx?|mjs|cjs|tsx?)$/;
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const unique = (xs) => [...new Set(xs)];
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }

/** Source with comments blanked out, line breaks kept so line numbers still hold; `https://` inside strings survives. */
function codeOnly(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .split(NL)
    .map((line) => line.replace(/(^|[^:'"`\\])\/\/.*$/, '$1'))
    .join(NL);
}
const lineAt = (src, index) => src.slice(0, index).split(NL).length;

// -- Reading source structure (the root `typescript` dependency's parser: a library call, not a lint step) ----------

let tsLib = null;
function ts() {
  if (!tsLib) {
    try { tsLib = require('typescript'); } catch (err) {
      throw new Error(`test/tapestry-explorer-wiring.test.js reads source with the root "typescript" dependency and could not load it (${err.message})`);
    }
  }
  return tsLib;
}
function parse(file) {
  const src = safeRead(file);
  assert(src, `${rel(file)} could not be read`);
  const kind = /\.tsx?$/.test(file) ? ts().ScriptKind.TSX : ts().ScriptKind.JSX;
  return ts().createSourceFile(file, src, ts().ScriptTarget.Latest, true, kind);
}
function walk(node, visit) { visit(node); ts().forEachChild(node, (child) => walk(child, visit)); }
/** The name of a property assignment, whether written as an identifier or a string. */
function propName(p) {
  if (!p || !p.name) return null;
  const n = p.name;
  if (ts().isIdentifier(n) || ts().isStringLiteral(n) || ts().isNoSubstitutionTemplateLiteral(n)) return n.text;
  return null;
}
function prop(obj, name) {
  return obj.properties.find((p) => ts().isPropertyAssignment(p) && propName(p) === name) || null;
}
/** Every property assignment reached by a chain of names, such as ['build', 'commonjsOptions', 'include']. */
function propsAt(sf, chain) {
  const found = [];
  walk(sf, (n) => {
    if (!ts().isPropertyAssignment(n) || propName(n) !== chain[chain.length - 1]) return;
    let cur = n;
    for (let i = chain.length - 2; i >= 0; i--) {
      const owner = cur.parent && cur.parent.parent;
      if (!owner || !ts().isPropertyAssignment(owner) || propName(owner) !== chain[i]) return;
      cur = owner;
    }
    found.push(n);
  });
  return found;
}
/** Local name to { from, imported } for every import of a file ('default' for a default import). */
function importsOf(sf) {
  const out = new Map();
  for (const st of sf.statements) {
    if (!ts().isImportDeclaration(st) || !st.importClause) continue;
    const from = st.moduleSpecifier.text;
    const c = st.importClause;
    if (c.name) out.set(c.name.text, { from, imported: 'default' });
    const nb = c.namedBindings;
    if (nb && ts().isNamedImports(nb)) for (const el of nb.elements) out.set(el.name.text, { from, imported: (el.propertyName || el.name).text });
    if (nb && ts().isNamespaceImport(nb)) out.set(nb.name.text, { from, imported: '*' });
  }
  return out;
}
const isStringy = (n) => n && (ts().isStringLiteral(n) || ts().isNoSubstitutionTemplateLiteral(n));

// -- Explorer files -------------------------------------------------------------------------------------------------

function filesUnder(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') out.push(...filesUnder(p)); } else if (e.isFile()) out.push(p);
  }
  return out.sort();
}
const isUnder = (file, dir) => file.startsWith(dir + path.sep);

/** Fails, naming what is missing, while the Explorer's folder or its three pure modules do not exist. */
function needExplorerFolder() {
  assert(fs.existsSync(EXPLORER_DIR) && fs.statSync(EXPLORER_DIR).isDirectory(),
    `the folder ui/src/pages/explorer/ does not exist, so there is nothing to check, and an empty folder proves nothing (${ADR}, Implementation notes: UI)`);
  assert(fs.existsSync(PAGE), `ui/src/pages/explorer/ holds no ExplorerPage.jsx, so there is no page to check yet (plan, "The page and its pieces")`);
}
function explorerCodeFiles() {
  const missing = [];
  if (!fs.existsSync(EXPLORER_DIR) || !fs.statSync(EXPLORER_DIR).isDirectory()) missing.push('the folder ui/src/pages/explorer/ does not exist');
  else if (!fs.existsSync(PAGE)) missing.push('ui/src/pages/explorer/ holds no ExplorerPage.jsx');
  const absent = PURE_MODULES.filter((m) => !fs.existsSync(path.join(SRC_LIB, `${m}.js`))).map((m) => `src/lib/${m}.js`);
  if (absent.length) missing.push(`${absent.join(', ')} ${absent.length > 1 ? 'do' : 'does'} not exist`);
  assert(missing.length === 0, `nothing to check yet, and an empty folder proves nothing: ${missing.join('; ')} (${ADR}, Implementation notes)`);
  const ui = filesUnder(EXPLORER_DIR).filter((f) => CODE_FILE.test(f));
  const lib = fs.readdirSync(SRC_LIB, { withFileTypes: true })
    .filter((e) => e.isFile() && /^explorer.*\.js$/.test(e.name)).map((e) => path.join(SRC_LIB, e.name));
  return [...ui, ...lib];
}

// =================================================================================================================
// S1: the routes
// =================================================================================================================

function topLevelRoutes(sf) {
  let arr = null;
  walk(sf, (n) => {
    if (arr || !ts().isCallExpression(n) || n.expression.getText() !== 'createBrowserRouter') return;
    const a = n.arguments[0];
    if (a && ts().isArrayLiteralExpression(a)) arr = a;
  });
  assert(arr, `${rel(APP)}: no createBrowserRouter([...]) call with an array of routes was found`);
  return arr.elements.filter((e) => ts().isObjectLiteralExpression(e));
}
function pathOf(obj) {
  const p = prop(obj, 'path');
  if (!p) return null;
  const i = p.initializer;
  if (isStringy(i)) return { literal: i.text, text: i.getText() };
  if (ts().isIdentifier(i)) return { name: i.text, text: i.getText() };
  return { text: i.getText() };
}
function jsxOf(expr) {
  let e = expr;
  while (e && ts().isParenthesizedExpression(e)) e = e.expression;
  if (e && ts().isJsxSelfClosingElement(e)) return { tag: e.tagName.getText(), attrs: e.attributes };
  if (e && ts().isJsxElement(e)) return { tag: e.openingElement.tagName.getText(), attrs: e.openingElement.attributes };
  return null;
}
function jsxAttr(attrs, name) {
  return attrs.properties.find((a) => ts().isJsxAttribute(a) && a.name.getText() === name) || null;
}
function elementOf(obj) {
  const el = prop(obj, 'element');
  return el ? el.initializer : null;
}

test('S1: App.jsx mounts one top-level route /explorer: <ExplorerPage /> with explorerRoutes as its children, outside /tapestry; the page is mounted nowhere else and no other route names an explorer path', async () => {
  // Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 5) replaces story 1's two routes with one,
  // whose children ui/src/pages/explorer/explorerRoutes.jsx gives; test/tapestry-explorer-concept.test.js tests them.
  const ADR3 = 'ADR tapestry-explorer-read/0003';
  const sf = parse(APP);
  const imports = importsOf(sf);
  const pageImport = [...imports].find(([, v]) => /^\.\/pages\/explorer\/ExplorerPage(\.jsx)?$/.test(v.from) && v.imported === 'default');
  assert(pageImport, `${rel(APP)} imports no default export from './pages/explorer/ExplorerPage' (${ADR} Decision 4)`);
  const pageName = pageImport[0];
  const routesImport = [...imports].find(([, v]) => /^\.\/pages\/explorer\/explorerRoutes(\.jsx)?$/.test(v.from) && (v.imported === 'default' || v.imported === 'explorerRoutes'));
  const wrong = [];
  if (!routesImport) wrong.push(`${rel(APP)} imports no explorerRoutes (default or named) from './pages/explorer/explorerRoutes'`);
  const routes = topLevelRoutes(sf);
  const mine = routes.filter((r) => { const p = pathOf(r); return p && p.literal === '/explorer'; });
  if (mine.length !== 1) {
    wrong.push(`want one top-level route whose path is '/explorer'; found ${mine.length}`);
  } else {
    const r = mine[0];
    const jsx = jsxOf(elementOf(r));
    if (!jsx || jsx.tag !== pageName) wrong.push(`the route '/explorer' renders ${elementOf(r) ? flat(elementOf(r).getText()) : 'no element'}, want <${pageName} />`);
    const kids = prop(r, 'children');
    const init = kids && kids.initializer;
    if (!init || !ts().isIdentifier(init) || !routesImport || init.text !== routesImport[0]) wrong.push(`the route '/explorer' takes ${init ? flat(init.getText()) : 'no children'} as its children, want the imported explorerRoutes`);
  }
  const pageRoute = mine.length === 1 ? mine[0] : null;
  walk(sf, (n) => {
    const tag = ts().isJsxSelfClosingElement(n) ? n.tagName.getText() : ts().isJsxOpeningElement(n) ? n.tagName.getText() : null;
    if (tag !== pageName) return;
    let inside = false;
    for (let up = n.parent; up; up = up.parent) if (up === pageRoute) inside = true;
    if (!inside) wrong.push(`<${pageName} /> is mounted at line ${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}, outside the one route '/explorer'`);
  });
  walk(sf, (n) => {
    if (!ts().isObjectLiteralExpression(n) || n === pageRoute) return;
    const p = pathOf(n);
    if (p && p.literal !== undefined && /(^|\/)explorer(\/|$)/.test(p.literal)) wrong.push(`another route names an explorer path: ${p.text}`);
    if (p && p.name === 'EXPLORER_PATH') wrong.push(`another route takes EXPLORER_PATH as its path: ${p.text}`);
  });
  let mod = null;
  try { mod = await import(`${pathToFileURL(MENU_MODULE).href}?t=${Date.now()}`); } catch (err) {
    wrong.push(`ui/src/config/avatarMenuLinks.js could not be loaded in Node to read EXPLORER_PATH: ${err.message}`);
  }
  if (mod && mod.EXPLORER_PATH !== EXPLORER_PATH_VALUE) wrong.push(`EXPLORER_PATH is ${show(mod.EXPLORER_PATH)}, want ${show(EXPLORER_PATH_VALUE)} (${ADR3} Decision 5: it keeps its value)`);
  assert(wrong.length === 0, `${ADR3} Decision 5 (one route /explorer, <ExplorerPage /> with the inner route table as its children, outside the /tapestry layout); plan S1: ${unique(wrong).join('; ')}`);
});

// =================================================================================================================
// S2: the aliases
// =================================================================================================================

test('S2: vite.config.js declares @tapestry/explorerGate, explorerConcepts, explorerWords, explorerTable, explorerAddress, explorerConcept, explorerNodes and explorerTrail, each resolving ../src/lib/<name>.js, and its CommonJS include covers each', () => {
  const sf = parse(VITE);
  const decls = new Map();
  walk(sf, (n) => { if (ts().isVariableDeclaration(n) && ts().isIdentifier(n.name) && n.initializer) decls.set(n.name.text, n.initializer); });
  const aliasObjects = propsAt(sf, ['resolve', 'alias']).map((p) => p.initializer).filter((i) => i && ts().isObjectLiteralExpression(i));
  assert(aliasObjects.length === 1, `${rel(VITE)}: want one resolve.alias object; found ${aliasObjects.length}`);
  const includes = propsAt(sf, ['build', 'commonjsOptions', 'include']).map((p) => p.initializer).filter((i) => i && ts().isArrayLiteralExpression(i));
  assert(includes.length === 1, `${rel(VITE)}: want one build.commonjsOptions.include array; found ${includes.length}`);
  const patterns = includes[0].elements.filter((e) => e.kind === ts().SyntaxKind.RegularExpressionLiteral).map((e) => {
    const m = e.getText().match(/^\/([\s\S]*)\/([a-z]*)$/);
    return new RegExp(m[1], m[2]);
  });
  const wrong = [];
  for (const name of ALIASED_MODULES) {
    const key = `@tapestry/${name}`;
    const alias = prop(aliasObjects[0], key);
    if (!alias) { wrong.push(`no alias '${key}'`); } else {
      let init = alias.initializer;
      if (ts().isIdentifier(init)) init = decls.get(init.text) || null;
      const text = init ? flat(init.getText()) : `(${alias.initializer.getText()} is not declared in the file)`;
      // Any of the three quotes: a template literal with no substitution names the same file.
      const want = new RegExp(`^fileURLToPath\\(\\s*new URL\\(\\s*(['"\`])\\.\\./src/lib/${name}\\.js\\1\\s*,\\s*import\\.meta\\.url\\s*\\)\\s*\\)$`);
      if (!want.test(text)) wrong.push(`'${key}' resolves to ${text}, want fileURLToPath(new URL('../src/lib/${name}.js', import.meta.url))`);
    }
    // A fixed path, so where the repository is checked out cannot decide the answer.
    const sample = `/repo/src/lib/${name}.js`;
    if (!patterns.some((re) => re.test(sample))) wrong.push(`build.commonjsOptions.include holds no pattern that matches ${sample}`);
  }
  assert(wrong.length === 0, `${ADR} Implementation notes (each module gets an alias named after its file and a build.commonjsOptions.include entry, as @tapestry/appearance has); plan S2: ${wrong.join('; ')}`);
});

// =================================================================================================================
// S3: the design family
// =================================================================================================================

test('S3: /explorer joins the design family in src/lib/appearance.js and in ui/index.html, so the ground is painted before the page mounts, in both looks', () => {
  delete require.cache[require.resolve(APPEARANCE_LIB)];
  const L = require(APPEARANCE_LIB);
  const H = require('./appearance-setting.test.js').helpers;
  const wrong = [];
  if (!L.DESIGN_SHELL_PATH_PREFIXES.includes('/explorer')) wrong.push(`DESIGN_SHELL_PATH_PREFIXES is ${show(L.DESIGN_SHELL_PATH_PREFIXES)}, with no '/explorer'`);
  const family = [['/explorer', 'design'], ['/explorer/', 'design'], ['/explorer/concepts', 'design'], ['/explorerx', null], ['/tapestry/explorer', null]];
  for (const [p, want] of family) {
    const got = L.preloadFamily(p);
    if (got !== want) wrong.push(`preloadFamily(${show(p)}) is ${show(got)}, want ${show(want)}`);
  }
  const code = H.inlineHeadScripts(safeRead(INDEX_HTML)).scripts.map((s) => s.code).join(NL);
  if (!code.trim()) wrong.push('ui/index.html holds no inline pre-render script');
  else {
    for (const stored of [undefined, 'system', 'light', 'dark']) {
      for (const osDark of [false, true]) {
        const a = H.runPreRender(code, { stored, osDark, pathname: EXPLORER_PATH_VALUE });
        const look = stored === 'light' || stored === 'dark' ? stored : (osDark ? 'dark' : 'light');
        const where = `stored=${show(stored)}, computer ${osDark ? 'dark' : 'light'}`;
        if (a['data-preload-family'] !== 'design') wrong.push(`the pre-render script gives ${EXPLORER_PATH_VALUE} data-preload-family=${show(a['data-preload-family'])} (${where}), want "design"`);
        if (a['data-appearance'] !== look) wrong.push(`the pre-render script gives ${EXPLORER_PATH_VALUE} data-appearance=${show(a['data-appearance'])} (${where}), want ${show(look)}`);
      }
    }
    for (const p of ['/explorerx', '/tapestry/explorer']) {
      const a = H.runPreRender(code, { pathname: p });
      if (a['data-preload-family'] === 'design') wrong.push(`the pre-render script gives ${p} the design ground`);
    }
  }
  // The ground itself: styles.css paints the design family's body in each look (holds today; must keep holding).
  const rules = H.parseCss(safeRead(STYLES));
  const ground = (dark) => rules.some((r) => !r.context
    && /\[data-preload-family=["']?design["']?\]/.test(r.selector) && /\bbody$/.test(r.selector)
    && /\[data-appearance=["']?dark["']?\]/.test(r.selector) === dark
    && r.decls.some(([p]) => p === 'background' || p === 'background-color'));
  if (!ground(false)) wrong.push('ui/src/styles.css paints no Light ground for [data-preload-family="design"] body');
  if (!ground(true)) wrong.push('ui/src/styles.css paints no Dark ground for [data-appearance="dark"][data-preload-family="design"] body');
  assert(wrong.length === 0, `${ADR} Decision 7 (/explorer joins the design family of the pre-render script, in src/lib/appearance.js and the matching list in ui/index.html); plan S3: ${wrong.slice(0, 12).join('; ')}`);
});

// =================================================================================================================
// S4: the boundaries
// =================================================================================================================

test('S4: no Explorer file names PovContext or usePov, so "Searching as" changes no row and no count', () => {
  const hits = [];
  for (const f of explorerCodeFiles()) {
    const src = codeOnly(safeRead(f));
    for (const m of src.matchAll(/\b(PovContext|usePov)\b/g)) hits.push(`${rel(f)}:${lineAt(src, m.index)} names ${m[1]}`);
  }
  assert(hits.length === 0, `${ADR} Decision 2 (no Explorer module reads PovContext; every Explorer read sends pov=everyone); plan S4: ${unique(hits).join('; ')}`);
});

test('S4: no Explorer file holds a 64-character hex literal, so no key is hardcoded', () => {
  const hits = [];
  for (const f of explorerCodeFiles()) {
    const src = codeOnly(safeRead(f));
    for (const m of src.matchAll(/(^|[^0-9a-fA-F])([0-9a-fA-F]{64})(?![0-9a-fA-F])/g)) {
      hits.push(`${rel(f)}:${lineAt(src, m.index + m[1].length)} holds ${m[2].slice(0, 8)}... (64 hex characters)`);
    }
  }
  assert(hits.length === 0, `house rule (never hardcode the assistant key; ${ADR}, Constraints); plan S4: ${unique(hits).join('; ')}`);
});

test('S4: no Explorer file renders SetupAlert or TopBarAlert, so no alert sits in the top bar', () => {
  const hits = [];
  for (const f of explorerCodeFiles()) {
    const src = codeOnly(safeRead(f));
    for (const m of src.matchAll(/\b(SetupAlert|TopBarAlert)\b/g)) hits.push(`${rel(f)}:${lineAt(src, m.index)} names ${m[1]}`);
  }
  assert(hits.length === 0, `${ADR} Decision 5 (the Explorer passes showAlerts false, so no alert sits in the top bar; B1); plan S4: ${unique(hits).join('; ')}`);
});

/**
 * Every request an Explorer file could send that is not a GET of one of the listed addresses, a POST from WRITER, or
 * firmware safety's GET or PUT from SAFETY_FILE.
 */
function requestFindings(file) {
  const sf = parse(file);
  const out = [];
  const at = (n) => `${rel(file)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const safetyFile = rel(file) === SAFETY_FILE;
  walk(sf, (n) => {
    let text = null;
    if (isStringy(n) || ts().isTemplateHead(n) || ts().isTemplateMiddle(n) || ts().isTemplateTail(n)) text = n.text;
    if (text !== null) {
      for (const m of text.matchAll(/\/api\/[^\s'"`?#]*/g)) {
        if (ADDRESSES.includes(m[0]) || (safetyFile && m[0] === SAFETY_ADDRESS)) continue;
        out.push(m[0] === SAFETY_ADDRESS
          ? `${at(n)} names the address ${m[0]}, which ${SAFETY_FILE} alone may name (${SAFETY_ADR})`
          : `${at(n)} names the address ${m[0]}`);
      }
    }
    // A request's method can only be named through a `method` key or member, so a bare word such as 'Delete' (a key's
    // name) or 'Post' (a label) is no method. GET alone may be written, but for WRITER's POST and SAFETY_FILE's PUT.
    const isGet = (i) => isStringy(i) && (/^get$/i.test(i.text) || (rel(file) === WRITER && i.text === 'POST') || (safetyFile && i.text === 'PUT'));
    if (ts().isPropertyAssignment(n) && propName(n) === 'method' && !isGet(n.initializer)) out.push(`${at(n)} sets method: ${flat(n.initializer.getText())}`);
    if (ts().isShorthandPropertyAssignment(n) && n.name.text === 'method') out.push(`${at(n)} sets a method`);
    if (ts().isBinaryExpression(n) && n.operatorToken.kind === ts().SyntaxKind.EqualsToken) {
      const l = n.left;
      const member = ts().isPropertyAccessExpression(l) ? l.name.text
        : ts().isElementAccessExpression(l) && isStringy(l.argumentExpression) ? l.argumentExpression.text : null;
      if (member === 'method' && !isGet(n.right)) out.push(`${at(n)} sets method: ${flat(n.getText())}`);
    }
    if (ts().isIdentifier(n) && /^(XMLHttpRequest|EventSource|WebSocket|sendBeacon|axios)$/.test(n.text)) out.push(`${at(n)} uses ${n.text}`);
    if (ts().isCallExpression(n) && /(^|\.)fetch$/.test(n.expression.getText())) {
      const a = n.arguments[0];
      let head = null;
      if (isStringy(a)) head = a.text;
      else if (a && ts().isTemplateExpression(a)) head = a.head.text;
      // A template that opens with a substitution (`${LIST}?...`) has an empty head: the address lives in the
      // constant, which the /api/ check above reads.
      const allowed = safetyFile ? [...ADDRESSES, SAFETY_ADDRESS] : ADDRESSES;
      if (head && !allowed.some((x) => head === x || head.startsWith(`${x}?`))) out.push(`${at(n)} fetches ${show(head)}`);
    }
  });
  return out;
}

/** Every '/api/' address an Explorer file writes in a string or a template's text. */
function addressesNamed(file) {
  const sf = parse(file);
  const out = new Set();
  walk(sf, (n) => {
    if (isStringy(n) || ts().isTemplateHead(n) || ts().isTemplateMiddle(n) || ts().isTemplateTail(n)) {
      for (const m of n.text.matchAll(/\/api\/[^\s'"`?#]*/g)) out.add(m[0]);
    }
  });
  return out;
}

test('S4: the Explorer sends GET alone, and only to /api/auth/user-classification and the graph reads its pages read (list-concepts; story 3 adds list-elements, list-sets, list-tapestries and resolve; story 4 adds list-properties, list-core-nodes and list-concept-relationships; story 5 adds list-validation-nodes, check-node and list-node-concepts; story 7 adds check-elements), and an Explorer file names each of them; firmware safety\'s GET and PUT /api/firmware-safety come from FirmwareSafetyContext.jsx alone', () => {
  const hits = [];
  const files = explorerCodeFiles();
  for (const f of files) hits.push(...requestFindings(f));
  assert(hits.length === 0, `${ADR} Decisions 2 and 3, and D3 (the Explorer reads and changes nothing: one role check, GET ${ADDRESSES[0]}, and the pages' reads, GET ${ADDRESSES.slice(1).join(', ')}; ADR tapestry-explorer-read/0003 Decisions 6 and 7 add four, ADR tapestry-explorer-read/0004 Decision 5 adds three, ADR tapestry-explorer-read/0005 Decisions 2 to 4 add three, and ADR tapestry-explorer-read/0007 Decisions 2 and 3 add check-elements; ${SAFETY_ADR} lets ${SAFETY_FILE} alone send GET and PUT ${SAFETY_ADDRESS}, and WRITER alone POSTs); plan S4: ${unique(hits).join('; ')}`);
  // An address no file names is a list entry with nothing behind it (story 4's plan, "The earlier stories' suites").
  const named = new Set(files.flatMap((f) => [...addressesNamed(f)]));
  const unread = ADDRESSES.filter((a) => !named.has(a));
  assert(unread.length === 0, `no Explorer file names ${unread.join(', ')}; each part sends its own read (ADR tapestry-explorer-read/0004 Decision 5: PropertiesTable.jsx, CoreNodesTable.jsx and RelationshipsTable.jsx read list-properties, list-core-nodes and list-concept-relationships; ADR tapestry-explorer-read/0005 Decision 7: the word page reads list-validation-nodes, check-node and list-node-concepts; ADR tapestry-explorer-read/0007 Decision 3: useMarks.js reads check-elements)`);
});

/**
 * Every place an Explorer file sets a class, an attribute or a style on the document element, or hands the element on
 * where this check cannot follow it. A read (an attribute, a size, a comparison, getComputedStyle) is no write: the
 * plan's P30 bars setting a class or an attribute, and the product itself reads the element (for example
 * `a === document.documentElement`). The element is reached as `documentElement`, `querySelector('html' or ':root')`
 * or `getElementsByTagName('html')[i]`, or through a variable that holds one of those.
 */
const ATTRIBUTE_WRITES = new Set(['setAttribute', 'removeAttribute', 'toggleAttribute', 'setAttributeNS', 'removeAttributeNS', 'setAttributeNode', 'removeAttributeNode']);
const MEMBER_WRITES = new Set(['add', 'remove', 'toggle', 'replace', 'setProperty', 'removeProperty', 'setNamedItem', 'removeNamedItem', 'setNamedItemNS', 'removeNamedItemNS']);
const COLLECTIONS = new Set(['classList', 'style', 'dataset', 'attributes', 'attributeStyleMap']);
const READ_CALLS = new Set(['getComputedStyle', 'contains', 'compareDocumentPosition', 'isSameNode', 'isEqualNode', 'observe']);
const SCROLLS = new Set(['scrollTop', 'scrollLeft']);
const ROOT_SELECTOR = /^\s*(html|:root)\s*$/i;
function documentElementWrites(file) {
  const sf = parse(file);
  const out = [];
  const at = (n) => `${rel(file)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const T = ts();
  const memberName = (n) => (T.isPropertyAccessExpression(n) ? n.name.text
    : T.isElementAccessExpression(n) && isStringy(n.argumentExpression) ? n.argumentExpression.text : null);
  const calleeName = (call) => {
    const e = call.expression;
    return T.isIdentifier(e) ? e.text : memberName(e);
  };
  const aliases = new Set();
  const isRoot = (n) => {
    if (memberName(n) === 'documentElement') return true;
    if (T.isCallExpression(n) && calleeName(n) === 'querySelector' && isStringy(n.arguments[0]) && ROOT_SELECTOR.test(n.arguments[0].text)) return true;
    if (T.isElementAccessExpression(n) && T.isCallExpression(n.expression) && /^(getElementsByTagName|querySelectorAll)$/.test(calleeName(n.expression) || '')
      && isStringy(n.expression.arguments[0]) && ROOT_SELECTOR.test(n.expression.arguments[0].text)) return true;
    if (!T.isIdentifier(n) || !aliases.has(n.text)) return false;
    // An alias in an expression, not a name that merely matches it (a member, a key, a declaration, a parameter).
    const p = n.parent;
    const named = (T.isPropertyAccessExpression(p) && p.name === n) || (T.isPropertyAssignment(p) && p.name === n)
      || ((T.isVariableDeclaration(p) || T.isBindingElement(p) || T.isParameter(p) || T.isFunctionDeclaration(p)
        || T.isJsxAttribute(p) || T.isMethodDeclaration(p)) && p.name === n)
      || (T.isBindingElement(p) && p.propertyName === n) || T.isImportSpecifier(p) || T.isImportClause(p);
    return !named;
  };
  // Climb over wrappers and over the operands of ?:, ||, ?? and &&, which pass the element on unchanged.
  const PASS_ON = new Set([T.SyntaxKind.BarBarToken, T.SyntaxKind.QuestionQuestionToken, T.SyntaxKind.AmpersandAmpersandToken]);
  const climb = (n) => {
    let e = n;
    for (;;) {
      const p = e.parent;
      if (!p) return e;
      if (T.isParenthesizedExpression(p) || T.isNonNullExpression(p) || T.isAsExpression(p) || (T.isSatisfiesExpression && T.isSatisfiesExpression(p))) { e = p; continue; }
      if (T.isConditionalExpression(p) && p.condition !== e) { e = p; continue; }
      if (T.isBinaryExpression(p) && PASS_ON.has(p.operatorToken.kind)) { e = p; continue; }
      return e;
    }
  };
  const isAssignedTo = (n) => {
    const p = n.parent;
    if (T.isBinaryExpression(p) && p.left === n && p.operatorToken.kind >= T.SyntaxKind.FirstAssignment && p.operatorToken.kind <= T.SyntaxKind.LastAssignment) return true;
    if ((T.isPrefixUnaryExpression(p) || T.isPostfixUnaryExpression(p)) && [T.SyntaxKind.PlusPlusToken, T.SyntaxKind.MinusMinusToken].includes(p.operator)) return true;
    return T.isDeleteExpression(p);
  };
  // The aliases: a variable or a destructured name that takes the element. Repeated so an alias of an alias counts.
  const boundKey = (el) => (el.propertyName ? (T.isIdentifier(el.propertyName) || isStringy(el.propertyName) ? el.propertyName.text : null)
    : (T.isIdentifier(el.name) ? el.name.text : null));
  for (let size = -1; size !== aliases.size;) {
    size = aliases.size;
    walk(sf, (n) => {
      // const { documentElement } = document; const { documentElement: root } = document
      if (T.isVariableDeclaration(n) && T.isObjectBindingPattern(n.name)) {
        for (const el of n.name.elements) if (boundKey(el) === 'documentElement' && T.isIdentifier(el.name)) aliases.add(el.name.text);
      }
      if (!isRoot(n)) return;
      const e = climb(n);
      const p = e.parent;
      if (p && T.isVariableDeclaration(p) && p.initializer === e && T.isIdentifier(p.name)) aliases.add(p.name.text);
      if (p && T.isBinaryExpression(p) && p.right === e && p.operatorToken.kind === T.SyntaxKind.EqualsToken && T.isIdentifier(p.left)) aliases.add(p.left.text);
    });
  }
  walk(sf, (n) => {
    if (!isRoot(n)) return;
    const e = climb(n);
    const p = e.parent;
    if (!p) return;
    // A variable that takes the element is followed as an alias; any other place that keeps it cannot be followed.
    if (T.isVariableDeclaration(p) && p.initializer === e) {
      if (T.isIdentifier(p.name)) return;
      // const { clientWidth } = root reads; const { classList } = root takes a member that writes.
      const writable = T.isObjectBindingPattern(p.name)
        ? p.name.elements.filter((el) => { const k = boundKey(el); return !k || COLLECTIONS.has(k) || ATTRIBUTE_WRITES.has(k); })
        : [p.name];
      if (writable.length) out.push(`${at(n)} keeps the document element's members in ${flat(p.name.getText())}`);
      return;
    }
    if (T.isBinaryExpression(p) && p.right === e && p.operatorToken.kind === T.SyntaxKind.EqualsToken) {
      if (!T.isIdentifier(p.left)) out.push(`${at(n)} keeps the document element in ${flat(p.left.getText())}`);
      return;
    }
    if (memberName(p) !== null && p.expression === e) {
      const member = memberName(p);
      // root.setAttribute(...), root.className = ..., root.id = ...
      if (ATTRIBUTE_WRITES.has(member) && T.isCallExpression(p.parent) && p.parent.expression === p) { out.push(`${at(n)}: ${flat(p.parent.getText()).slice(0, 80)}`); return; }
      // Scrolling the page is no class and no attribute.
      if (isAssignedTo(p) && !SCROLLS.has(member)) { out.push(`${at(n)}: ${flat(p.parent.getText()).slice(0, 80)}`); return; }
      // root.classList.add(...), root.style.color = ..., root.dataset.x = ..., delete root.dataset.x, Object.assign(root.style, ...)
      if (COLLECTIONS.has(member)) {
        for (let c = p; c.parent; c = c.parent) {
          if (isAssignedTo(c)) { out.push(`${at(n)}: ${flat(c.parent.getText()).slice(0, 80)}`); return; }
          const pp = c.parent;
          if (memberName(pp) !== null && pp.expression === c) {
            if (MEMBER_WRITES.has(memberName(pp)) && T.isCallExpression(pp.parent) && pp.parent.expression === pp) { out.push(`${at(n)}: ${flat(pp.parent.getText()).slice(0, 80)}`); return; }
            continue;
          }
          if (T.isCallExpression(pp) && pp.arguments.includes(c) && /^(assign|defineProperty|defineProperties|set)$/.test(calleeName(pp) || '')) {
            out.push(`${at(n)}: ${flat(pp.getText()).slice(0, 80)}`); return;
          }
          if (c === p && (T.isVariableDeclaration(pp) || (T.isBinaryExpression(pp) && pp.right === c))) { out.push(`${at(n)} keeps the document element's ${member} in a variable`); return; }
          return;
        }
      }
      return; // a read: an attribute, a size, a method that changes nothing
    }
    if (T.isElementAccessExpression(p) && p.expression === e) { // root[name] with a name this check cannot read
      if (isAssignedTo(p)) out.push(`${at(n)}: ${flat(p.parent.getText()).slice(0, 80)}`);
      return;
    }
    if (T.isCallExpression(p) && p.arguments.includes(e)) {
      const callee = calleeName(p);
      if (READ_CALLS.has(callee)) return;
      out.push(`${at(n)} hands the document element to ${callee || flat(p.expression.getText())}()`);
      return;
    }
    if (T.isReturnStatement(p) || T.isArrowFunction(p) || T.isPropertyAssignment(p) || T.isShorthandPropertyAssignment(p)
      || T.isArrayLiteralExpression(p) || T.isJsxExpression(p) || T.isSpreadElement(p)) {
      out.push(`${at(n)} hands the document element on (${flat(p.getText()).slice(0, 60)})`);
    }
    // Anything else is a read: a comparison, a test, typeof.
  });
  return out;
}

test('S4: no Explorer file sets a class or an attribute on the document element, so the Explorer follows Appearance through CSS alone', () => {
  const hits = [];
  for (const f of explorerCodeFiles()) hits.push(...documentElementWrites(f));
  assert(hits.length === 0, `${ADR} Decision 7 (the Explorer follows <html data-appearance> through CSS alone and puts no class on the document); plan S4, the source half of the plan's P30 row: ${unique(hits).join('; ')}`);
});

// =================================================================================================================
// S5: the ledger row
// =================================================================================================================

test('S5: an OPEN ledger row under ledger/ asks to sync ui/src/pages/explorer/ds/ from the brand repository', () => {
  assert(fs.existsSync(LEDGER), 'the folder ledger/ does not exist');
  const rows = fs.readdirSync(LEDGER).filter((n) => n.endsWith('.md')).map((n) => ({ n, text: safeRead(path.join(LEDGER, n)) }));
  const status = (t) => ((t.match(/^\*\*Status:\*\*\s*(\S+)/m) || [])[1] || '').replace(/[^A-Za-z]/g, '').toUpperCase();
  const naming = rows.filter((r) => r.text.includes('ui/src/pages/explorer/ds'));
  const asking = naming.filter((r) => /\bsync/i.test(r.text) && /\bbrand\b/i.test(r.text));
  const open = asking.filter((r) => status(r.text) === 'OPEN');
  const why = `${ADR} Decision 7 (a ledger row asks for the sync) and Consequences (the row stays open until the sync replaces the files); plan S5`;
  assert(naming.length > 0, `${why}: no row under ledger/ names ui/src/pages/explorer/ds/`);
  assert(asking.length > 0, `${why}: ${naming.map((r) => `ledger/${r.n}`).join(', ')} name ui/src/pages/explorer/ds/ but none asks to sync it from the brand repository`);
  assert(open.length > 0, `${why}: ${asking.map((r) => `ledger/${r.n} (Status ${status(r.text) || 'missing'})`).join(', ')} ask for the sync, but none has Status OPEN`);
});

// =================================================================================================================
// S6: the design system's pieces
// =================================================================================================================

test('S6: the Explorer takes Button and Card from ./ds/, imports no ./ds/Wordmark (ADR tapestry-explorer-read/0009), and builds no stand-in', () => {
  needExplorerFolder();
  const outside = filesUnder(EXPLORER_DIR).filter((f) => CODE_FILE.test(f) && !isUnder(f, DS_DIR));
  const fromDs = new Set();
  const wrong = [];
  for (const f of outside) {
    const sf = parse(f);
    for (const st of sf.statements) {
      if (!ts().isImportDeclaration(st)) continue;
      const spec = st.moduleSpecifier.text;
      const target = spec.startsWith('.') ? path.resolve(path.dirname(f), spec).replace(/\.jsx?$/, '') : null;
      const piece = target ? DS_PIECES.find((p) => target === path.join(DS_DIR, p)) : null;
      const c = st.importClause;
      const names = [];
      if (c && c.name) names.push(c.name.text);
      if (c && c.namedBindings && ts().isNamedImports(c.namedBindings)) {
        for (const el of c.namedBindings.elements) names.push(el.name.text, (el.propertyName || el.name).text);
      }
      if (piece) {
        fromDs.add(piece);
        if (!fs.existsSync(path.join(DS_DIR, `${piece}.jsx`))) wrong.push(`${rel(f)} imports ${show(spec)}, but ui/src/pages/explorer/ds/${piece}.jsx does not exist`);
      } else {
        for (const nm of unique(names)) if (DS_PIECES.includes(nm)) wrong.push(`${rel(f)} takes ${nm} from ${show(spec)}, not from ./ds/`);
      }
    }
    walk(sf, (n) => {
      const declared = (ts().isFunctionDeclaration(n) || ts().isClassDeclaration(n) || ts().isVariableDeclaration(n))
        && n.name && ts().isIdentifier(n.name) && DS_PIECES.includes(n.name.text);
      if (declared) wrong.push(`${rel(f)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} declares its own ${n.name.text}`);
    });
  }
  const missing = DS_MOUNTED.filter((p) => !fromDs.has(p));
  if (missing.length) wrong.push(`no Explorer file imports ${missing.map((p) => `./ds/${p}`).join(', ')}`);
  if (fromDs.has('Wordmark')) wrong.push('an Explorer file imports ./ds/Wordmark, but the top bar mounts the design shell\'s home link and no Wordmark (ADR tapestry-explorer-read/0009 Decisions 2 and 4)');
  assert(wrong.length === 0, `${ADR} Decision 7 as ADR tapestry-explorer-read/0009 Decision 4 leaves it (the page mounts Button and Card from ds/ as they are, and builds no stand-in); plan S6 and "The page and its pieces": ${unique(wrong).join('; ')}`);
});

// =================================================================================================================
// S7: the words module
// =================================================================================================================

const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_MODULE = path.join(SRC_LIB, 'explorerWords.js');
const WORDS_ALIAS = '@tapestry/explorerWords';
const FRAME = path.join(EXPLORER_DIR, 'ExplorerFrame.jsx');
const MIN_WORDS = 8;
// Where a template's substitution or an element's expression stands: a {slot} may match it, a word may not.
const SUB = String.fromCharCode(1);

// The words file, parsed as test/tapestry-explorer-lib.test.js parses it: each table row under an "Id" header, keyed
// by its id; a cell's strings are the ones in double quotes.
let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  assert(fs.existsSync(WORDS_MD), `${rel(WORDS_MD)} is missing; S7 reads every string from it`);
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows (lines ${rows.get(cells[0]).line} and ${i + 1})`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quotedIn = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function wordsOf(id, column = 'Exact text') {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  const q = quotedIn(r.cells[column]);
  assert(q.length > 0, `the words file's row ${id} (line ${r.line}) holds no quoted string in its "${column}" column`);
  return q;
}
/** Every string WORDS holds, by its place in WORDS, as the plan names them and the lib suite's W1 reads them. */
function wordsStrings() {
  const out = [
    ['K1.kind', wordsOf('K1', 'Kind line')[0]], ['K1.title', wordsOf('K1', 'Title')[0]], ['CP1', wordsOf('CP1', 'Caption')[0]],
    ['X33', wordsOf('X33')[0]], ['X40', wordsOf('X40')[0]], ['X85', wordsOf('X85')[0]],
    ...wordsOf('X86').slice(0, 4).map((s, i) => [`X86[${i}]`, s]),
    ['L16.title', wordsOf('L16')[0]], ['L16.body', wordsOf('L16')[1]],
  ];
  for (const id of ['X1', 'X2', 'X3', 'X5', 'X6', 'X21', 'X212', 'X22', 'X24', 'X25', 'X26', 'X27', 'X28', 'X29', 'X43']) out.push([id, wordsOf(id)[0]]);
  return out;
}
/**
 * Every string FILLS holds, as the plan names them and the lib suite's W3 reads them: X85's first string without
 * "Reading " and its closing character, B34's second string, L16's first fill. Decision 8 lists B34's among the strings
 * the module holds, so a page that fills a slot with its own copy lets it drift as a retyped WORDS string would.
 */
function fillsStrings() {
  const x85 = wordsOf('X85')[0];
  assert(x85.startsWith('Reading '), `the words file's X85 first string should start with "Reading "; it reads ${show(x85)}`);
  return [['FILLS.concepts', x85.slice('Reading '.length, -1)], ['FILLS.counts', wordsOf('B34', 'Words')[1]], ['FILLS.graph', wordsOf('L16', 'Fill slots')[0]]];
}

const squash = (s) => String(s).replace(/\s+/g, ' ');
const WORD_CHAR = /[\p{L}\p{N}_]/u;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);
/** A WORDS string as a pattern: each {slot} matches anything, and a word at either end stops at a word edge. */
function wordsPattern(value) {
  const v = squash(value).trim();
  const body = v.split(/\{[^{}]+\}/).map(escapeRe).join('[\\s\\S]*?');
  const before = WORD_CHAR.test(v[0]) ? '(?<![\\p{L}\\p{N}_])' : '';
  const after = WORD_CHAR.test(v[v.length - 1]) ? '(?![\\p{L}\\p{N}_])' : '';
  return new RegExp(`${before}${body}${after}`, 'u');
}
// JSX text keeps HTML entities as written; these are the ones a sentence of the words file could be written with.
const ENTITIES = { amp: 38, lt: 60, gt: 62, quot: 34, apos: 39, nbsp: 160, hellip: 8230, middot: 183, lsquo: 8216, rsquo: 8217, ldquo: 8220, rdquo: 8221 };
const decodeEntities = (s) => s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);/g, (m, e) => {
  const code = e[0] !== '#' ? ENTITIES[e] : e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return code === undefined || !Number.isFinite(code) ? m : String.fromCodePoint(code);
});

/** Each string literal (module paths aside), template text and element's JSX text of a file, with its line. */
function textsOf(sf) {
  const T = ts();
  const out = [];
  const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  const isModulePath = (n) => {
    const p = n.parent;
    if ((T.isImportDeclaration(p) || T.isExportDeclaration(p)) && p.moduleSpecifier === n) return true;
    return T.isCallExpression(p) && p.arguments[0] === n
      && (p.expression.kind === T.SyntaxKind.ImportKeyword || (T.isIdentifier(p.expression) && p.expression.text === 'require'));
  };
  walk(sf, (n) => {
    if (isStringy(n)) {
      if (!isModulePath(n)) out.push({ line: line(n), kind: 'a string literal', text: squash(n.text) });
    } else if (T.isTemplateExpression(n)) {
      out.push({ line: line(n), kind: 'template text', text: squash(n.head.text + n.templateSpans.map((s) => SUB + s.literal.text).join('')) });
    } else if (T.isJsxElement(n) || T.isJsxFragment(n)) {
      const text = n.children.map((c) => {
        if (T.isJsxText(c)) return decodeEntities(c.text);
        if (T.isJsxExpression(c)) return !c.expression ? '' : isStringy(c.expression) ? c.expression.text : SUB;
        return SUB;
      }).join('');
      if (/\p{L}/u.test(text)) out.push({ line: line(n), kind: 'JSX text', text: squash(text) });
    }
  });
  return out;
}

const TEXT_ATTRIBUTES = new Set(['aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'aria-placeholder', 'title', 'alt', 'placeholder', 'label']);
/** Why a file shows words: JSX text with a letter, a literal text attribute with a letter, or WORDS or FILLS named. */
function wordsShown(sf) {
  const T = ts();
  const out = [];
  const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  walk(sf, (n) => {
    // An entity the decoder does not know (&ndash;, &times;) is one character on screen, not a word.
    if (T.isJsxText(n) && /\p{L}/u.test(decodeEntities(n.text).replace(/&[A-Za-z][A-Za-z0-9]*;/g, ' '))) out.push(`line ${line(n)} shows the JSX text ${show(squash(decodeEntities(n.text)).trim())}`);
    if (T.isJsxAttribute(n) && TEXT_ATTRIBUTES.has(n.name.getText()) && n.initializer) {
      const v = T.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer;
      if (isStringy(v) && /\p{L}/u.test(v.text)) out.push(`line ${line(n)} shows ${n.name.getText()}=${show(v.text)}`);
    }
    if (T.isIdentifier(n) && (n.text === 'WORDS' || n.text === 'FILLS')) out.push(`line ${line(n)} names ${n.text}`);
  });
  return out;
}
/** Whether a module path, written in `file`, names the words module: its alias, or a path to src/lib/explorerWords. */
function namesWordsModule(file, spec) {
  if (spec === WORDS_ALIAS) return true;
  if (spec.startsWith('.')) return path.resolve(path.dirname(file), spec).replace(/\.js$/, '') === WORDS_MODULE.replace(/\.js$/, '');
  return /(^|\/)src\/lib\/explorerWords(\.js)?$/.test(spec);
}
const LOCAL_EXTENSIONS = ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx'];
/** The file among `known` that a relative module path written in `file` names, as written, with an extension, or as a folder's index; else null. */
function localFile(file, spec, known) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(file), spec);
  const tries = [base, ...LOCAL_EXTENSIONS.map((e) => base + e), ...LOCAL_EXTENSIONS.map((e) => path.join(base, `index${e}`))];
  return tries.find((p) => known.has(p)) || null;
}
/**
 * The Explorer files (outside ds/) that only pass the words module's names on: every statement is an `export ... from`
 * of the module, or of another such file. Such a file holds nothing of its own, so taking names from it is taking them
 * from the module.
 */
function passOnFiles(parsed) {
  const known = new Set(parsed.keys());
  const found = new Set();
  for (let grew = true; grew;) {
    grew = false;
    for (const [f, sf] of parsed) {
      if (found.has(f) || !sf.statements.length) continue;
      const passesOn = sf.statements.every((st) => ts().isExportDeclaration(st) && st.moduleSpecifier && isStringy(st.moduleSpecifier)
        && (namesWordsModule(f, st.moduleSpecifier.text) || found.has(localFile(f, st.moduleSpecifier.text, known))));
      if (passesOn) { found.add(f); grew = true; }
    }
  }
  return found;
}
/**
 * Whether a file takes words from the words module: an import that binds a name, or an `export ... from` that passes
 * the module's names on, of the module itself or of an Explorer file that only passes its names on.
 */
function importsWordsModule(file, sf, passOn = new Set(), known = new Set()) {
  return sf.statements.some((st) => {
    const takes = ts().isImportDeclaration(st) ? !!st.importClause : ts().isExportDeclaration(st);
    if (!takes || !st.moduleSpecifier || !isStringy(st.moduleSpecifier)) return false;
    const spec = st.moduleSpecifier.text;
    return namesWordsModule(file, spec) || passOn.has(localFile(file, spec, known));
  });
}

test('S7: every Explorer file outside ds/ that shows words imports the words module, the page or the frame among them, and none retypes a string of 8 characters or more that WORDS or FILLS holds', () => {
  const why = `${ADR} Decision 8 (src/lib/explorerWords.js holds every string this story shows, and the pages take their words from it, so a string cannot drift from the words file); plan S7`;
  // The matcher itself, on made-up strings no words file holds: a slot takes a substitution, and a word matches itself
  // alone, case-sensitive, at word edges, so a CSS class, a component's name and a class list are no words.
  const probeSlot = wordsPattern('Held for {owner name}.');
  const probeWord = wordsPattern('Gazetteer');
  assert(probeSlot.test(`Held for ${SUB}.`) && probeSlot.test('Held for {owner name}.') && probeWord.test('Gazetteer')
    && !probeWord.test('gazetteer') && !probeWord.test('GazetteerFrame') && !probeWord.test('useGazetteer') && !probeWord.test('gazetteer-top-bar'),
  'S7: the suite\'s own matcher is wrong: a slot must take a substitution, and a word must match itself alone, case-sensitive, at word edges');
  needExplorerFolder();
  assert(fs.existsSync(WORDS_MODULE), `${why}: src/lib/explorerWords.js does not exist yet, so no page can take its words from it`);
  const strings = [...wordsStrings().map(([id, v]) => [`WORDS.${id}`, v]), ...fillsStrings()]
    .filter(([, v]) => [...v].length >= MIN_WORDS).map(([id, v]) => ({ id, v, re: wordsPattern(v) }));
  const parsed = new Map(filesUnder(EXPLORER_DIR).filter((f) => CODE_FILE.test(f) && !isUnder(f, DS_DIR)).map((f) => [f, parse(f)]));
  const known = new Set(parsed.keys());
  const passOn = passOnFiles(parsed);
  const wrong = [];
  const importers = new Set();
  for (const [f, sf] of parsed) {
    if (importsWordsModule(f, sf, passOn, known)) importers.add(f);
    const shown = wordsShown(sf);
    if (shown.length && !importers.has(f)) wrong.push(`${rel(f)} shows words (${shown.slice(0, 3).join('; ')}) but imports nothing from '${WORDS_ALIAS}', src/lib/explorerWords or a file that only passes their names on`);
    for (const t of textsOf(sf)) {
      for (const s of strings) {
        if (s.re.test(t.text)) wrong.push(`${rel(f)}:${t.line} holds ${s.id} (${show(s.v)}) as ${t.kind}, ${show(t.text.split(SUB).join('${...}').trim().slice(0, 90))}; take it from the words module`);
      }
    }
  }
  const entries = [PAGE, FRAME].filter((f) => fs.existsSync(f));
  if (!entries.some((f) => importers.has(f))) wrong.push(`neither ui/src/pages/explorer/ExplorerPage.jsx nor ExplorerFrame.jsx imports the words module; want an import from '${WORDS_ALIAS}' (or a path to src/lib/explorerWords, or a file that only passes their names on) in the page or the frame`);
  assert(wrong.length === 0, `${why}: ${unique(wrong).join('; ')}`);
});

async function run() {
  console.log(`${NL}=== tapestry-explorer-wiring (tapestry-explorer-read #1) ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}tapestry-explorer-wiring: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
