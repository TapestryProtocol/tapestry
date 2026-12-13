# The Explorer's preview column is left-aligned, although its rule says right

**Id:** 2026-12-13-explorer-preview-cell-align-overridden
**Type:** bug
**Opened:** 2026-12-13 (seen in passing during tapestry-explorer-nodes #4's smoke test on staging)
**Status:** OPEN
**Done:** —

**What was seen.** On staging after TapestryProtocol/tapestry#452, the preview cells of the Explorer's tables (`.explorer-col-preview`, `.explorer-cell-preview`) compute `white-space: nowrap` as their rule says, but `text-align: left`. The rule `.explorer .explorer-col-preview, .explorer .explorer-cell-preview { text-align: right }` (specificity 0,2,0) loses to `.explorer .explorer-table th, .explorer .explorer-table td { text-align: left }` (0,2,1).

The rule came with the list and preview panels (`e07d17184`). This is not from the brace lost in #450: it is the same with the rule closed.

**Fix shape.** Raise the preview rule's specificity, e.g. `.explorer .explorer-table .explorer-col-preview`, if right alignment is what the design wants. Check the design first: if left is what it wants, drop the declaration instead.

**Pointer:** `ui/src/pages/explorer/explorer.css` (the preview rule, just before the Advanced block); `ui/src/pages/explorer/ExplorerTable.jsx:376`, `CoreNodesTable.jsx:90`.
