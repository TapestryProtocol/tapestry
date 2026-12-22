# The sets workspace places its two hints with two copies of one rule

**Id:** 2026-12-21-sets-hint-placement-two-copies
**Type:** cleanup
**Opened:** 2026-12-21 (concept-sets-workspace #4, Loom A12.16.e, from its ADR's Consequences; review round 1, non-blocking 8)
**Status:** OPEN
**Done:** —

The sets workspace shows two hints:
- **The count's hint** in the outline. Story 3 placed it in `ui/src/pages/explorer/SetOutline.jsx` (`placeHint`, from line 94).
- **The tag's hint** in the list (CH450). Story 4 placed it in `ui/src/pages/explorer/useTagHint.js` (`place`, from line 53).

Both follow one rule. The hint is fixed in the window's frame, placed from the box of the column that clips it. It stands under its anchor, or over it when the window has no room below. The rule is written twice.

Story 4 left the count's copy where it was. Moving it onto the new hook would have reopened story 3's settled hint behaviour inside story 4 (ADR `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md`, Consequences).

Fix shape:
- Move `SetOutline.jsx`'s count hint onto `useTagHint`, or onto a shared hook both use.
- Then run story 3's hint cases (WP10 in `test/tapestry-explorer-sets-workspace.test.js`) and story 4's (WC11 in `test/tapestry-explorer-sets-workspace-changes.test.js`) unchanged.
- Check both hints in the browser near the window's bottom edge.

**Pointer:** `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md` (Consequences; "Out of scope"); `engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md` (non-blocking 8)
