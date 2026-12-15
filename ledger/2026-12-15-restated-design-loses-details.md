# An ADR and a test plan that restate a story's design in their own words can lose details, and a test then pins the lost version

**Id:** 2026-12-15-restated-design-loses-details
**Type:** meta
**Opened:** 2026-12-15 (tapestry-explorer-change, review 1 of "the name is taken")
**Status:** OPEN
**Done:** —

Story 5 of the change epic binds the NameTaken wireframe, and its "Looks and reach" criterion says the rows stack at 760 px. ADR 0005 restated the layout without the box's frame (border, radius, padding, 640 px limit) and wrote "under 760 px". The test plan copied the ADR, and its style check (NT10) accepted 759 px and asked for no frame. The build followed the ADR, passed every test, and still missed the criterion and the drawing. Only the Reviewer's comparison of screenshots with the drawing caught it.

The same shape can recur on any story whose look is bound to a drawing: each restatement is a chance to drop a detail, and a test written from the restatement makes the loss look verified.

The fix shape, for the owner to choose: the Architect and the Tester cite the drawing and the criterion for layout and looks instead of restating them; or the test plan template asks, for each looks criterion, which drawing values a test pins, quoted from the drawing; or the Implementer's checklist includes a side-by-side look at the drawing before handing over.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/5-the-name-is-taken.md`, blocking items 2 and 3 and the process note; `engineering-team/decisions/tapestry-explorer-change/0005-the-name-is-taken.md`, Decision 4.

**Second example, same day (review 1 of "make a required description optional", tapestry-explorer-change #6).** ADR 0006 gave the line under the Description input the CSS class `explorer-field-note`, which the Word page's Fields card already used with side padding. The build inherited that padding, so the line sat 16 px in from the input, where the drawing has it flush. Every test passed, because none checks that padding; only a side-by-side look at the drawing caught it. A cheap check would have prevented it: search the stylesheet for a class before an ADR names it. Pointer: `engineering-team/reviews/tapestry-explorer-change/6-make-a-required-description-optional.md`, blocking item 1.
