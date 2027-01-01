# 26. Page insides for one relationship, non-word nodes, Advanced, remaining floor states, and Wefts

**Status:** Proposed
**Date:** 2027-01-01
**Epic:** `engineering-team/epics/tapestry-explorer-finish.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0016-relationship-non-word-advanced-states-and-wefts.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-finish/26-relationship-non-word-advanced-states-and-wefts.test-plan.md`

## Summary
Put together one relationship, non-word nodes and their Advanced, a word's Advanced (`Neo4j properties`, `Stored JSON`, `Node reduction`), the remaining states still on the 760 px floor (gate, `/explorer` start, bad node addresses), and Wefts (CSS-only without editing `ui/src/pages/tapestries/WeftFiles.jsx` or using `!important`) from existing design-system parts in both looks from 320 px up.

## Rules
- No words in `src/lib/explorerWords.js`, server calls, or routes change.
- `ConceptHealthAudit.jsx` stays unchanged by scoping Node Reduction tab styles to `.explorer-node-reduction-tab`.
- `ui/src/pages/tapestries/WeftFiles.jsx` and `/tapestry/tapestries` stay unchanged.
- `ds/Card.jsx`, `ds/Button.jsx`, `PageColumns.jsx`, `WordTabs.jsx`, `ValidationNodes.jsx`, `CreateAtoms.jsx`, and `kilim-brain.css` stay unchanged.
- `explorer.css` keeps plain selectors without `:is(...)` or combinators/spaces inside pseudo-class parentheses.
