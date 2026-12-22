# The design guide keeps the sets workspace's tree card at the window's height, but the form of a new set grows it

**Id:** 2026-12-21-sets-guide-forming-card-exception
**Type:** docs
**Opened:** 2026-12-21 (concept-sets-workspace #4, Loom A12.16.e; review round 2, Blocking 1, David's pick)
**Status:** OPEN
**Done:** —

The guide gives each card of the sets workspace the window's height under the tabs, with its own scroll box. That's the subsection "A concept's sets workspace (A12.16)" in `product-team/guides/tapestry-explorer-design-guide.md`, line 4035.

Story 4's review round 1 found the form of a new set cut off by the tree card. David then chose a fix: while the form is open, the tree card grows to hold it and its "Put it directly in" chooser, and the page scrolls. The outline keeps a scroll box of 352 px at most, and the card goes back to the window's height once the form closes. ADR 0004's Amendment 2 records this as an exception to ADR 0003 Decision 10.

The guide doesn't have the exception yet. Engineering doesn't write into `product-team/`, so the design side adds it: one sentence after line 4035. The wireframe needs it too, if it draws the form.

Proposed wording, to go after line 4035's "Each scrolls inside its own scroll box, …" sentence:

> While the form of a new set is open, the tree card grows to hold the form and its "Put it directly in" chooser, and the page scrolls to them. The outline keeps a scroll box of its own, 352 px high at most, and the card is back at the window's height once the form closes.

(Review round 2 cited this sentence as the guide's line 2066. It's line 4035, in the subsection that starts at line 4010.)

**Pointer:** `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md` (Amendment 2); `engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md` (round 2, Blocking 1)
