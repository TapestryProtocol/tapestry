# The name box's second line in each row is muted grey, while both drawings draw it in the body colour

**Id:** 2026-12-15-name-box-second-line-muted
**Type:** ui
**Opened:** 2026-12-15 (tapestry-explorer-change, review 1 of "make a concept", non-blocking 3)
**Status:** OPEN
**Done:** —

Story 5's rule for the name box ("The name is taken") styles each row's second line with the muted text colour: the kind line, such as "Concept · persons (plural) · made by you · …". `NameTaken.dc.html:71` and `NewConcept.dc.html:136` both draw that line in the body colour. Story 15's review found it; the rule is story 5's, so it is outside story 15.

The fix: drop the muted colour from that rule, then re-run story 5's and story 15's looks tests.

**Pointer:** `ui/src/pages/explorer/explorer.css:2884`; `engineering-team/reviews/tapestry-explorer-change/15-make-a-concept.md`.
