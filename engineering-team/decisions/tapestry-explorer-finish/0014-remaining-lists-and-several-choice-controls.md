# ADR 0014: Bars and threads on the remaining lists, and several-choice controls

**Status:** Proposed
**Date:** 2026-12-31
**Stories:** `engineering-team/stories/tapestry-explorer-finish/22-bars-and-threads-on-the-remaining-lists.md`, `engineering-team/stories/tapestry-explorer-finish/23-several-choice-controls.md`

## Context
ADR 0013 brought bars and threads to the ten Explorer lists built on the shared `ExplorerTable`, leaving nine hand-made lists without them. Meanwhile, seven controls that accept several choices at once share the same appearance as choices of one.

## Decisions (proposed, waiting for the owners' approval)

### Decision 1: Proposed thread meanings on the nine remaining lists
All rules live in `src/lib/threads.js` using `facts(...)` (with `always: true`, so both threads run down every list and a thread passes over a row only when the row's own words say the fact). The four check lists reuse `markThreads`. All meanings below are proposals for the owners to judge.

| List | Left thread is over a row that says | Right thread is over a row that says | When it is known |
|---|---|---|---|
| A concept's Core nodes | the name of a node under "Name" (not "Not set") | none | With the rows |
| A word's Relationships ("From this word" and "To this word", and a concept with no superset) | "word" under "Its kind" | "set" or "superset" under "Its kind" | With the rows |
| Relationships of a node that is no word | none | none | Neither column states a consistent fact (heading "Its kind" stands over `"in"`/`"out"`) |
| A JSON Schema word's "Fields it names" | "Yes" under "Required" | "Yes" under "Has a property node" | With the rows |
| Health Audit, Node Reduction, "What is in the way" | 1 or more under "Words with no other reason" (not "None") | none | Counts grow while words are checked |
| A concept's Health Audit checks | "Passes" | "Fails" | With the rows |
| Health Audit, Overview checks | "Passes" | "Fails" | Each row when its own answer is in |
| Health Audit, Node Status checks | "Passes" | "Fails" | Validation after the others |
| A word's "Validation nodes" | "Passes" | "Fails" | After the rows; under them until then |

No column mismatch is mended here: the non-word Relationships table keeps its heading and values untouched and runs both threads under every row via `nonWordRelationshipThreads = facts(null, null)`.

### Decision 2: Direct folding in Lists 1–4 and wrapping in narrow tabs
Lists 1–4 (`CoreNodesTable`, `WordRelationships`, `NonWordPage`'s `NonWordRelationships`, and `WordPartBlock`'s `SchemaBlock`) fold directly when `usePanels().folded` is true, reusing `explorer-table-folded`, `explorer-scroll-folded`, ARIA table roles, and `FoldedNamed` rather than reshaping `ExplorerTable`. Unsorted folded tables add `explorer-table-unsorted` so inert column headings stay available to screen readers without taking visual space on a phone.

Health Audit pages keep their 760 px minimum width and do not fold. Inside a concept's or word's single-column tabs (`.explorer-columns-tabs.explorer-columns-one`), `.explorer-woven-list .explorer-reduction-row` stacks to one column and lets marks wrap so rows fit at 320 px. In `ValidationNodes.jsx`, marks are computed once above the rows and passed down so `Loom` and `Row` share one answer.

### Decision 3: Distinct form for several-choice controls
Containers holding several-choice toggle buttons carry `explorer-several`, leaving choices of one, link choices, and single-select tabs untouched. Every button keeps its existing classes, `aria-pressed`, words, counts, disabled rules, and actions.

- In Kilim (`data-skin="1"`): buttons lean by `--tp-slant`, overlap by 8 px, stand at least 46 px tall, carry no border, keep `:focus-visible` inset at `-6px`, and restore an unclipped `2px` border under `forced-colors: active`.
- In Linen (`data-skin="2"`): buttons sit 8 px apart, stand at least 44 px tall, and keep a 1 px border.
- In `PictureFoot.jsx`, the heading "Relationship types" stands above a `span.explorer-choices.explorer-several` wrapping the type buttons.

## Open questions for the owners
1. In Kilim, unpressed buttons on a pale card (Graphical View line kinds) take `--tp-wash` so they stand apart from the card's own ground, matching `Picks` on a pale popup. Confirm whether to keep `--tp-wash`.
2. Hidden line kinds in Graphical View currently drop `text-decoration: line-through` while keeping their faded sample and unpressed state. Confirm whether to drop the line-through.
3. The two trust controls under the whole picture stay pressed buttons with their existing words ("Shade by trust", "Only concepts by trusted authors") because switches would need "On" and "Off". Those two words already exist for the firmware safety switch (`CH320` in `src/lib/explorerWords.js`, `FirmwareSafetyGroup.jsx`). Decide whether these two controls may use "On" and "Off" as switches.

## Consequences
- Every remaining Explorer list shares the same left-hand thread lane and bar styling across both skins.
- No word is added or changed anywhere in `src/lib/explorerWords.js`; folded cells only repeat existing column headings.
- Rows in Lists 1–4 duplicate the compact folding attributes directly rather than adding abstraction to `ExplorerTable`.
- **Firmware reinstall required?** No.

## Implementation notes
- `src/lib/threads.js`, `ui/src/pages/explorer/{CoreNodesTable,WordRelationships,NonWordPage,WordPartBlock,NodeReduction,ConceptHealthAudit,HealthAuditOverview,NodeStatus,ValidationNodes,ExplorerTable,NodesTable,TapestryNodesTable,GraphGraphical,PictureFoot,TrustLens}.jsx`.
- `ui/src/pages/explorer/{explorer.css,explorer-graphical.css}`, `ui/src/skins/{kilim.css,linen.css}`.
- `test/tapestry-explorer-lists-and-choices.test.js`, `test/brain-threads.test.js`, `test/tapestry-explorer-kilim.test.js`, `test/registry.js`.
