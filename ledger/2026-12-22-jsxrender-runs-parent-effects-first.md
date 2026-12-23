# The page suites' renderer runs a parent's effects before its child's, the reverse of React, so effect-order code is written for the harness

**Id:** 2026-12-22-jsxrender-runs-parent-effects-first
**Type:** meta
**Opened:** 2026-12-22 (concept-sets-workspace #4, Loom A12.16.e, review round 1)
**Status:** OPEN
**Done:** —

`test/helpers/jsxRender.js` pushes each `useEffect` onto one list in render order and runs the list first in, first out (`:137`, `:300-301`). A parent renders before its children, so its effects run first. React runs a child's effects before its parent's.

The sets workspace's change story met this in Implementation. A move chooser that closes on the same answer that opens a refusal panel puts focus back on its button in its own effect. The workspace focuses the panel's title in another. In React the parent's effect runs last and the title keeps focus; under jsxRender the child's runs last and the button took it, so WC9 failed. Phase 4 deferred the panel's focus by one render (`ui/src/pages/explorer/useWorkspaceChange.js:224-231`), which works in both, but the code now carries a workaround for the harness, and a page suite can pass code that React would order differently.

Fix shape: run each render's effects children first (collect them per instance and flush in post-order), as React's commit does, then check the Explorer's page suites still pass. Until then, a focus or order bug that only one of the two orders shows needs a browser run to settle.

**Pointer:** `engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md` (Harness friction 1); `engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md` (Amendment 2, "After implementation")

**Another way the renderer differs from a browser, noted at the book's close (audit `concept-sets-workspace` § 7 F4).** It finds the node that holds focus by its child indexes, and drops empty children. So a sibling that comes or goes before that node shifts its place, and the harness then counts focus as lost where a browser would keep it. No case hits this today (story 3, review round 8; story 4, review rounds 3 and 4, § Harness friction).
