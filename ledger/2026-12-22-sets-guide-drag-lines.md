# The design guide's drag and drop needs five lines the story and its ADR settled

**Id:** 2026-12-22-sets-guide-drag-lines
**Type:** docs
**Opened:** 2026-12-22 (concept-sets-workspace #5, Loom A12.16.f; the ADR's gate)
**Status:** OPEN
**Done:** —

The approved design of the sets workspace's drag and drop (`product-team/guides/tapestry-explorer-design-guide.md`, "Drag and drop (story f)") leaves five cases open. David settled them on 2026-12-22, with story 5 and ADR 0005. The guide doesn't have them yet, and engineering doesn't write into `product-team/`, so the design side adds them:

1. **A locked membership.** With {alt} held on an element whose membership of the selected set refuses a move, no row takes the drop. The drag line gives the reason in CH450's words, then CH453's last form. CH450's and CH453's rows in the words file name this new place.
2. **The superset's row without {alt}.** The line reads CH453's fourth form only when {alt} would move the element there. Otherwise it reads the first form.
3. **A set that already holds the element directly** takes no plain drop and is muted, as "Add to a set…" leaves it out.
4. **CH424's first form and CH453's fifth form** show only while {alt} is held.
5. **What drags.** The guide says "any part that is not a control". The name is a link, and it drags the row too.

**Pointer:** `engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md` (Open questions); `engineering-team/decisions/concept-sets-workspace/0005-sets-workspace-drag-and-drop.md` (Decision 3, Departures)
