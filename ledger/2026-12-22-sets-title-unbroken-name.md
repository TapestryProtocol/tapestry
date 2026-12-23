# In the sets workspace, a set name with no space in it runs past the list card, in the card's title and the line under it

**Id:** 2026-12-22-sets-title-unbroken-name
**Type:** bug
**Opened:** 2026-12-22 (concept-sets-workspace #6, review round 2)
**Status:** OPEN
**Done:** —

**What was seen.** On the built page in Chromium, with a set selected whose name has 100 characters and no place to break (such as an `naddr1…`):

| Window | The title runs past the card by | The line under it (CH413) |
|---|---|---|
| 1440 px | 315 px | inside |
| 1024 px | 571 px | 228 px past |
| 760 px | 459 px, and the page scrolls sideways | 116 px past |

At 1024 px and over the card cuts what runs past it, so the end of the name can't be read there. The rows' choosers don't break such a set name in their own lists either. Nor do the refusal's panel and the take-out card under a row (the independent check of review round 3). It is the same on staging, so story 6 neither caused it nor fixes it. That story covers the rows' tags and buttons.

**The fix** is likely `overflow-wrap: anywhere` on `.explorer-set-list-title`, `.explorer-set-list-line`, the chooser's rows, the refusal's panel and the take-out card, with a check in the browser. The Explorer's other titles may need the same, and weren't looked at.

**Pointer:** `ui/src/pages/explorer/SetsList.jsx:272`; `ui/src/pages/explorer/explorer.css`; `engineering-team/reviews/concept-sets-workspace/6-set-tags-hold-long-names.md` (Round 2)
