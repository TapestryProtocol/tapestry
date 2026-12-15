# Build Audit: Tapestry Explorer, first version ("Read the graph")

**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md`
**Date:** 2026-12-13
**Branch / commit range:** `staging` through merge commit `3abf699d2`
**Provenance:** PRD-backed
**Confidence:** high

> As-built record for the Tapestry Explorer v1 block (`product-team/prd/tapestry-explorer.md` §8.1), decomposed into 28 queue stories across 5 blocks (`product-team/stories-queue.md`). All 27 active v1 stories shipped and merged into `staging` across 5 epics (plus follow-up story `#8` in `tapestry-explorer-read`), while queue story 26 ("The terms panel and hints") was deferred to a later phase per PRD D58.

## 1. What shipped

- **Frame, role gate, Concepts table & overview (`tapestry-explorer-read` #1–#3, #4):** Owner/admin role gate, account menu integration, Light/Dark/System token sheet, Concepts table with D7 counts, and single-concept overview, Elements, Sets, Properties, Core nodes, and Relationships tables (`engineering-team/epics/tapestry-explorer-read.md`).
- **Strict word checking, tiers, failing-word inspection & firmware reinstall (`tapestry-explorer-read` #5–#8):** Strict word validation (`Passes` / `Fails` / `Could not be checked`) from Tapestry LMDB (D59/D61), Tier 1 / Tier 2 field inspection, Elements mark column, and Settings → Firmware owner-only reinstall enabling `RL2` (`engineering-team/epics/tapestry-explorer-read.md`).
- **Route-carrying addresses, keys, `"Seen from"`, links & relationships (`tapestry-explorer-connections` #1–#7):** Trail breadcrumbs with route encoding and `"Copy link"`, direct `tapestryKey` lookup and P14 Not Found card, multi-concept `"Seen from"` switch, inline links-by-key hints/captions, word Relationships tab, part pages (set, property, JSON Schema node, graph node), and relationship pages (`engineering-team/epics/tapestry-explorer-connections.md`).
- **Nodes table, non-word nodes, orphan nodes & Advanced (`tapestry-explorer-nodes` #1–#5):** Label-filtered Nodes table (`list-nodes`, `list-labels`), tag-node / change-entry / person / placeholder pages (`describe-non-word`), outside-concept words (`X134`), `"Neo4j properties"` (`describe-properties`), and `"Stored JSON"` (`describe-stored-json`) comparing `json tag node`, `tapestryValue`, and `Tapestry JSON` (`engineering-team/epics/tapestry-explorer-nodes.md`).
- **Search, Graph Picker, Pictures & Tapestry views (`tapestry-explorer-search-tapestries` #1–#6):** Context-row Search box & P12 Results page (`search-explorer`), Graph Picker (`list-tapestries`, `list-graphs`), orthogonal whole-graph and concept Pictures + Fit All (`picture`), tapestry-as-graph pages (`describe-tapestry`), tapestry boundary notices (`"Back to {tapestry}"`, `"outside {tapestry}"`), and concept three-picture switcher (`engineering-team/epics/tapestry-explorer-search-tapestries.md`).
- **Panels, P15 / three-state resilience & narrow/a11y polish (`tapestry-explorer-finish` #1, #3, #4):** Docked/floating List and Preview panels, P15 whole-page outage/timeout screens with redacted details (`explorerFailure.js`), uniform `B34` three states across all parts, unified `< 1024 px` / `760 px` narrow layout (`B23`), single-open floating coordination (`explorerFloating.js`), visible filter labels, and WCAG Light/Dark + ARIA/keyboard audit (`engineering-team/epics/tapestry-explorer-finish.md`).

## 2. Epics & stories rolled up

### Epic: `tapestry-explorer-read`
| Story | Delivered | Status |
|---|---|---|
| `#1` `1-open-the-explorer-and-see-every-concept.md` | Frame, role gate, token script, Concepts read | Done |
| `#2` `2-the-concepts-table-in-full-and-the-rules-every-table-shares.md` | Concepts filters, sorts, paging, table card | Done |
| `#3` `3-one-concept-its-overview-elements-and-sets.md` | Concept overview, Elements, Sets tabs | Done |
| `#4` `4-one-concept-its-properties-core-nodes-and-relationships.md` | Properties, Core nodes, Relationships tabs | Done |
| `#5` `5-one-word-each-validation-nodes-mark-and-its-reason.md` | Strict LMDB word check, three marks, reasons | Done |
| `#6` `6-one-word-its-fields-at-its-tier.md` | Tier 1 / Tier 2 field card | Done |
| `#7` `7-the-failing-words-of-a-concept.md` | Elements mark column (`check-elements`) | Done |
| `#8` `8-reinstall-installed-firmware-and-rl2.md` | Owner-only firmware reinstall control + `RL2` | Done |

### Epic: `tapestry-explorer-connections`
| Story | Delivered | Status |
|---|---|---|
| `#1` `1-addresses-that-carry-the-route-the-trail-and-copy-link.md` | Route-encoded trail (`Where you are`) & Copy link | Done |
| `#2` `2-opening-a-node-from-its-tapestrykey-and-not-found.md` | Direct `tapestryKey` entry, normalization, P14 | Done |
| `#3` `3-seen-from.md` | Multi-concept `"Seen from"` switch | Done |
| `#4` `4-links-by-key-in-a-word.md` | Inline `list-node-links` tooltips & captions | Done |
| `#5` `5-a-words-relationships-tab.md` | Word Relationships tab (`list-node-relationships`) | Done |
| `#6` `6-a-set-a-property-a-json-schema-node-and-a-graph-node.md` | Set, Property, JSON Schema, graph node parts (`describe-part`) | Done |
| `#7` `7-a-relationships-page.md` | Relationship page (`describe-relationship`, `find-relationship-record`) | Done |

### Epic: `tapestry-explorer-nodes`
| Story | Delivered | Status |
|---|---|---|
| `#1` `1-the-nodes-table.md` | Bounded label-filtered Nodes table (`list-nodes`, `list-labels`) | Done |
| `#2` `2-a-node-that-is-not-a-word.md` | Tag node, change entry, person, placeholder pages (`describe-non-word`) | Done |
| `#3` `3-nodes-outside-every-concept.md` | Outside-concept word overview & `X134` | Done |
| `#4` `4-advanced-neo4j-properties.md` | Advanced `"Neo4j properties"` (`describe-properties`) | Done |
| `#5` `5-advanced-stored-json.md` | Advanced `"Stored JSON"` (`describe-stored-json`) | Done |

### Epic: `tapestry-explorer-search-tapestries`
| Story | Delivered | Status |
|---|---|---|
| `#1` `1-search-and-the-results-page.md` | Context-row search panel & P12 results page (`search-explorer`) | Done |
| `#2` `2-the-graph-picker.md` | Two-pane Graph Picker (`list-tapestries`, `list-graphs`) | Done |
| `#3` `3-the-picture-of-a-graph.md` | Whole-graph Picture & Fit All (`picture`) | Done |
| `#4` `4-a-tapestry-as-the-graph-in-view-and-its-page.md` | Tapestry-scoped Explorer views & page (`describe-tapestry`) | Done |
| `#5` `5-the-edge-of-a-tapestry.md` | Outside-tapestry notices, back-links, switch ordering | Done |
| `#6` `6-one-concepts-three-pictures.md` | Concept Pictures tab (tree, main picture, fit all) | Done |

### Epic: `tapestry-explorer-finish`
| Story | Delivered | Status |
|---|---|---|
| `#1` `1-the-list-panel-and-the-preview-panel.md` | Docked/floating List & Preview panels | Done |
| `#2` *(queue story 26)* | Terms panel & hints | Deferred (PRD D58) |
| `#3` `3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.md` | P15 outage/timeout screen & `B34` three-state completion | Done |
| `#4` `4-appearance-narrow-window-keyboard-and-accessibility.md` | Light/Dark, `< 1024 px`/`760 px` layout, single-floating, a11y audit | Done |

## 3. As-built inventory

- **User-facing (`/explorer/*`):** Frame, top bar with account menu, context row (list toggle, Graph Picker, Trail, Copy link, Search box), Concepts table (P1), Nodes table (P2), Picture & Fit All (P3), Tapestry-scoped pages (P4), Concept tabs (P5–P6), Word pages across tiers/relationships/fields (P7), Part pages (P8), Relationship page (P9), Non-word node pages (P10), Advanced `"Neo4j properties"` & `"Stored JSON"` (P11), Search results (P12), Refusal (P13), Not Found (P14), and Graph Failure (P15).
- **UI implementation (`ui/src/pages/explorer/`):** 64 components/stylesheets, token generator (`scripts/explorer-tokens.js`), `explorer-tokens.css`, `explorer-own-tokens.css`, zero-motion token-driven `explorer.css`, and standalone `ds/` primitives.
- **Pure shared modules (`src/lib/`):** 20 dependency-free CJS modules aliased into Vite (`@tapestry/explorer*`: `Address`, `Advanced`, `Concept`, `Concepts`, `Failure`, `Floating`, `Gate`, `GraphPicker`, `Links`, `Nodes`, `NonWord`, `Panels`, `Part`, `Picture`, `Relationship`, `Search`, `Table`, `Tapestry`, `Trail`, `Word`, `WordRelationships`, `Words` — 22 `src/lib/explorer*.js` files total).
- **Read-only graph operations (`src/operations/catalog/graph/`):** `list-concepts`, `describe-concept`, `list-elements`, `list-sets`, `list-properties`, `list-core-nodes`, `list-concept-relationships`, `list-validation-nodes`, `check-node`, `check-elements`, `list-node-concepts`, `list-node-fields`, `list-node-links`, `list-node-relationships`, `list-nodes`, `list-labels`, `describe-non-word`, `describe-part`, `describe-properties`, `describe-stored-json`, `describe-relationship`, `find-relationship-record`, `search-explorer`, `list-tapestries`, `list-graphs`, `describe-tapestry`, `picture`, and `resolve`.
- **Invariants held:** Read-only (D3), POV-first / `pov=everyone` on Explorer reads without author attribution (D2), Neo4j-first with LMDB strictly for word Tapestry JSON comparison/validation (D59/D61), runtime TA resolution, zero hardcoded pubkeys, zero CSS color literals or motion in `explorer.css`.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Queue story 26 (`PRD` §5.2): terms panel and hints | Omitted in v1 (`X4`, term buttons, and hints absent; table headings/labels plain) | deferred | Deferred by owner decision on 2026-12-11 (PRD D58) so terms live in each instance's graph later | No glossary panel/hints in v1 | §6 item 1 |
| 2 | PRD §5.20 / `B23` phone layout | Desktop `1440 px` + narrow `< 1024 px` down to `760 px` floor with horizontal scroll below `760 px` | deferred | Confirmed at design review call 87 (PRD D57); phones scheduled for a later phase | Viewports `< 760 px` scroll sideways | §6 item 2 |
| 3 | PRD §5.3 / `check-node` & fields source | LMDB JSON store used exclusively for validation & field tiers (rather than falling back to node properties) | intentional-change | Owner decisions PRD D59 & D61 during story 4 & 5 planning | Missing LMDB JSON yields `Could not be checked` cleanly rather than silent fallback | — |
| 4 | Queue story 3 scope split | Delivered as two stories (`tapestry-explorer-read` #3 and #4) plus firmware reinstall / `RL2` (`#8`) | constraint-discovered | Size split at story 3 planning; missing reinstall UI found at D57 canvas review (`ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`) | Same shipped capability + Settings Firmware reinstall button | — |
| 5 | Design system (`ds/`) hand-built tokens & controls | Explorer maintains scoped `explorer-tokens.css` / `explorer-own-tokens.css` & accessible controls until DS upstream updates | constraint-discovered | DS focus ring contrast (`1.45:1` Light) and badge contrast failed `3:1`/`4.5:1` targets (PRD D57, calls 69/70/78) | Compliant contrast in Light & Dark under `.explorer` | §6 item 3 |
| 6 | NodePage `NoNode` inside `AdvancedPage` | Optional `heading={false}` renders `<h2>` under `AdvancedHead` `<h1>` | added-beyond-scope | Single-`<h1>` accessibility check caught duplicate `<h1>` when `describe-properties` 404s mid-read | Preserves landmark/heading structure on mid-read 404 | — |

## 5. Quality state at close

- Every Explorer test suite (`56` `test/tapestry-explorer-*.test.js` files), `stack-free-npm-test.test.js`, `npm --prefix ui run build`, `test/harness-lint.test.js`, and `bash scripts/harness-lint.sh` (0 violations) green on `staging` at merge commit `3abf699d2`, with 7/7 GitHub Actions checks green on the final PR.
- No open bugs or skipped assertions introduced by Explorer stories.

## 6. Carry-forward register

- [ ] Terms panel & hints stored inside each instance's graph (`PRD D58`, queue story 26).
- [ ] Phone responsive layout `< 760 px` (`PRD D57`, design call 87).
- [ ] Upstream design system (`ds/`) contrast/focus/badge fixes to retire `explorer-own-tokens.css` overrides (`design calls 69, 70, 78`).
- [ ] Phase 2+ Explorer write/curation actions, change log, public tapestry showcase, brain/Tier-3 views, and legacy page retirement (`PRD` §8.3).

## 7. Process findings (harness)

| Finding | Source | Terminal state |
|---|---|---|
| Explorer pure-logic CJS aliases (`@tapestry/explorer*` + `test/helpers/jsxRender.js`) enabled 100% stack-free unit and JSX integration testing without browser flakes | `test/helpers/jsxRender.js`, `ui/vite.config.js` | Retained in `staging` (`3abf699d2`) |
| `stack-free` CI runner validates exact `{ pass, fail }` return shape on registered suites (`test/run.js`) | `tapestry-explorer-appearance-a11y.test.js` fix commit `6974a33ba` | Resolved in commit `6974a33ba` |
