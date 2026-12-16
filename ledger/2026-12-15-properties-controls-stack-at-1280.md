# On a concept's Properties tab at 1280 px, "Change" and "Delete" stack on two lines in every writer's row

**Id:** 2026-12-15-properties-controls-stack-at-1280
**Type:** ui
**Opened:** 2026-12-15 (tapestry-explorer-change story 18 build and review 1; the owner chose to log it, not fix it now)
**Status:** OPEN
**Done:** —

The drawing (Properties.dc.html) gives the controls column 256 px, so "Change breed" and "Delete breed…" sit on one 44 px line. Built, the column is 194 px and the two controls stack, so each writer's row is about 92 px tall. The cause: the guide's column widths (design decision 25) add up to 100%, and the Preview column the owner kept (ADR 0018 owner decision 4) takes its 82 px out of that.

The fix: the product team re-states decision 25's widths with Preview counted, and the build follows, re-pinning the looks test.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md`, pending owner 1; `product-team/guides/tapestry-explorer-design-guide.md` decision 25.
