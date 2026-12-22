# Two points of the sets workspace's drag and drop are for the design side, and one sentence reads badly with no name

**Id:** 2026-12-22-sets-drag-design-points
**Type:** docs
**Opened:** 2026-12-22 (concept-sets-workspace #5, Loom A12.16.f; review round 1, "For David")
**Status:** OPEN
**Done:** —

The build follows the approved design (`product-team/guides/tapestry-explorer-design-guide.md`, "Drag and drop (story f)") on each of these. The review and David's hand check found them in use:

1. **The tree has little room during a drag.** The drag line takes its height from the outline. On a concept with 18 sets and the filter box showing, at 1440 px wide, the outline shrinks from 217 to 153 px in a window 900 px high, and from 185 to 121 px at 800, 760 and 700 px. At its top the only whole rows are then the superset's and the no-set row. Neither takes a plain drop, so the reader scrolls to reach any set.
2. **An add in place of a move reads as a fault.** With no single set selected that holds the element, a drop with ⌥ held adds, and the line and the toast (CH432) say so. In the hand check, David's first four ⌥ drags did this and were taken for a bug. Clearer words, or more weight for them, may help.
3. **CH453's last form begins with the set's name.** For a set with none it reads "no name of its own itself and the sets in muted text take no drop." It is rare, since a firmware install has no such set.

**Pointer:** `engineering-team/reviews/concept-sets-workspace/5-sets-workspace-drag-and-drop.md` (round 1, "For David"); `ledger/2026-12-22-sets-guide-drag-lines.md` (the guide's other lines from this story)
