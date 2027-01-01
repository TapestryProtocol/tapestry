# ADR 0016: Page insides for one relationship, non-word nodes, Advanced, remaining floor states, and Wefts

**Status:** Proposed
**Date:** 2027-01-01
**Story:** `engineering-team/stories/tapestry-explorer-finish/26-relationship-non-word-advanced-states-and-wefts.md`

## Context
After the shared list pages, several detail and state views still sit on the Explorer's 760 px minimum-width floor or render inside bordered cards: one relationship, non-word nodes and their Advanced, a word's Advanced tabs (`Neo4j properties`, `Stored JSON`, `Node reduction`), the gate / start / bad node address states, and Wefts.

This record proposes how these views use existing design-system parts across Kilim and Linen from 320 px up, without changing any words, server calls, or routes, and without editing shared `WeftFiles.jsx`.

## Decisions

### Decision 1: One relationship in two columns
`ExplorerPage.jsx` adds `relationship` to `COLUMNS`. `RelationshipPage.jsx` wraps early returns (`reading`, `failed`, `not-found`) in `.explorer-phone-page[data-explorer-phone=""]` with `<PageLine />`, keeps `refused` returning `null`, renders loaded content inside `<PageColumns head={head} title={data.type} phone>`, uses `TypeName` in both `h1` and the Type cell so long underscore types wrap cleanly, and scopes the optional properties card to `.explorer-rel-props`. Both `.explorer-rel-dl` and `.explorer-rel-props` use `Facts` styling (one column at 860 px and under).

### Decision 2: Non-word nodes and their Advanced together
`WordPage.jsx` drops the duplicate `<PageLine />` on non-word routes and renders `NonWordShell` inside `PageColumns` (`phone`). A change entry's solo "Advanced" link sits outside any `<nav>` to preserve existing semantics; other non-word kinds keep `WordTabs` with `word={false}` and hide `.explorer-spacer` in CSS without editing `WordTabs.jsx`. `AdvancedPage.jsx` renders non-word `AdvancedShell` inside `PageColumns` with `column` true and no tabs. `NonWordPage.jsx` places `KindLine` after `h1` in column mode, wraps `.explorer-change-table` in a named `ScrollBox` styled as plain lines on the fact's own ground, and reserves height on touched-node rows while names load.

### Decision 3: Word's Advanced isolation and keyboard scrolling
`StoredJsonTab.jsx` passes `heading={false}` to `NoNode` when `GONE` and adds `tabIndex={0}` on `JsonViewer`'s region so keyboard users can scroll stored JSON both ways. `NodeReductionTab.jsx` adds `explorer-node-reduction-tab` so all Stage C reduction-tab rules stay isolated from `ConceptHealthAudit.jsx`. `ValidationNodes.jsx` and `CreateAtoms.jsx` remain untouched.

### Decision 4: Remaining 760 px floor states
`ExplorerPage.jsx` wraps both `status` and `body` in a single `.explorer-phone-page[data-explorer-phone=""]` while `!open`, keeping `status` at the same tree position between `failed` and `checking`. `.explorer-refusal` allows long host and account names to wrap. `ExplorerStart.jsx` and `WordPage.jsx` (`at.form === 'none'`) each wrap their state in `.explorer-phone-page[data-explorer-phone=""]`.

### Decision 5: Wefts via CSS only
`WeftsPage.jsx` opts out of the 760 px floor and styles `.explorer .explorer-weft-files` and `.explorer .tsm-dialog` via CSS only, with zero edits to `ui/src/pages/tapestries/WeftFiles.jsx` and zero `!important` rules, so `/tapestry/tapestries` remains pixel-identical. Unreachable inline styles and the dialog's existing Escape/focus behavior are noted without changing `WeftFiles.jsx`.

## Open questions for the owners
1. Whether `WeftFiles.jsx` should later gain `tabIndex` on its horizontal `<section>` scroll boxes and Escape/focus-trap handling for the Load `.weft` dialog.
2. Whether `ExplorerPage`'s `relationship` layout should keep the late-arriving record row at the bottom of the facts list.
3. Whether the three places in `Stored JSON` should remain side by side on wide windows and stack under 1024 px.

## Consequences
- All detail and state views covered by this story fit down to 320 px in both Kilim and Linen without horizontal overflow.
- `ConceptHealthAudit.jsx`, `WordTabs.jsx`, `WeftFiles.jsx`, and `/tapestry/tapestries` remain unchanged.
- All new rules sit at the end of `explorer.css`, `kilim.css`, and `linen.css` and are held by exact-selector assertions in `test/tapestry-explorer-detail-page-insides.test.js`.
