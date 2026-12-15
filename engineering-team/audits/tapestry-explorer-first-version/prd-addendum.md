# PRD Addendum: Tapestry Explorer, first version ("Read the graph")

**Reconciles:** `product-team/prd/tapestry-explorer.md` *(never edited)*
**Build audit:** `engineering-team/audits/tapestry-explorer-first-version/audit.md`
**Date:** 2026-12-13
**Authored by:** engineering (at book close)

## 1. Summary

The Tapestry Explorer first version (§8.1 — read-only graph browsing across concepts, words, validation marks, relationships, non-word nodes, search, tapestries, pictures, panels, P15/B34 failure states, and Light/Dark/a11y) is complete across all 5 epics (`tapestry-explorer-read`, `connections`, `nodes`, `search-tapestries`, `finish`) and merged into `staging`. Queue story 26 ("The terms panel and hints") was formally deferred per PRD D58.

## 2. Deviations from the PRD

### 2.1 Intentional changes (owner-ratified)
- **Strict LMDB boundary (`D59`, `D61`):** Word validation marks (`check-node`, `check-elements`) and field cards read strictly from the Tapestry LMDB store rather than falling back to Neo4j properties, keeping validation verdicts faithful to stored JSON.
- **`RL2` + Firmware reinstall (`D57`, call 20):** Owners gain a confirmed Settings → Firmware reinstall control, enabling Explorer line `RL2` when an older `word` schema triggers `RS6`.

### 2.2 Deferred to later phases
- **Terms panel & hints (`D58`, queue story 26):** Held until terms live inside each instance's graph rather than static words files.
- **Phone layout `< 760 px` (`D57`, call 87):** Explorer keeps the desktop `1440 px` and `< 1024 px` narrow layout down to `760 px` with horizontal scroll below `760 px`.

## 3. Recommended scope for the next phase

1. **Terms panel & graph-stored definitions (`D58`):** Populate glossary concepts/elements in graph and add `"What the terms mean"` (`X4`) plus term hints.
2. **Design system upstream alignment:** Upstream WCAG-compliant focus outline (`--text-link` / `3:1+`), 44 px input/control tokens, and mark pill variants into the shared design system so Explorer custom overrides shrink.
3. **Phase 2+ capabilities (`PRD` §8.3):** Editing/moving words & concepts, tapestry membership edits, `Stored JSON` editing, change log views, public tapestry view, brain graph views, and legacy Explorer page retirement.
