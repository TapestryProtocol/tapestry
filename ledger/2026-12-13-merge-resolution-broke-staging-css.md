# A merge resolution broke staging's CSS, and nothing builds the UI or checks that its stylesheets parse

**Id:** 2026-12-13-merge-resolution-broke-staging-css
**Type:** meta
**Opened:** 2026-12-13 (tapestry-explorer-nodes #4's smoke test on staging; TapestryProtocol/tapestry#450, fixed by #452)
**Status:** OPEN
**Done:** —

**What was seen.** Merging staging into the Advanced "Neo4j properties" branch gave a conflict in `ui/src/pages/explorer/explorer.css`, where both sides added a block at the end of the file. Git counted the final `}` of both blocks as shared and moved it out of the conflict. Keeping both sides then left staging's `.explorer .explorer-col-preview, .explorer .explorer-cell-preview` rule unclosed.

Vite bundles every stylesheet into one file, so every rule after it nested inside it: 74% of staging's served CSS (458 KB of 618 KB). That took in all four `@font-face` rules and the shared `app-`, `btn-`, `nav-`, `header-` and `form-` styles, so most of staging rendered unstyled for about 35 minutes. Production was never affected.

**Why nothing caught it.**
- The scoped gate on the merged tree passed: no test read the stylesheet's structure.
- CI passed: its gate doesn't build the UI either.
- Nothing in `cycle-staging` or the merge steps asks for a `vite build` after resolving a conflict under `ui/`.
- The browser's CSS parser and Vite's minifier accept an unclosed block silently, by nesting what follows it.

The smoke test's Tier 4 found it, after the deploy.

**What guards it now.** AP10 (`test/tapestry-explorer-advanced.test.js`) checks that explorer.css closes every block it opens. No other stylesheet under `ui/src` has a check.

**Fix shapes, not decided.**
- A test that every `.css` file under `ui/src` closes every block it opens, the same walk as AP10's: comments and strings skipped, the line of an unclosed block named.
- A step in `cycle-staging` (or in the Implementer's merge of staging): after resolving a conflict under `ui/`, run `vite build` and read the bundled CSS for `:is(` nesting it didn't have before.
- A CI job that builds the UI.

**Pointer:** the story's Evidence (`engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.md`); the review's "After the review"; TapestryProtocol/tapestry#452.
