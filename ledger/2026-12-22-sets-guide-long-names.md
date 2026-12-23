# The design guide has no rule for a set name longer than its tag or its button

**Id:** 2026-12-22-sets-guide-long-names
**Type:** docs
**Opened:** 2026-12-22 (concept-sets-workspace #6, review round 1)
**Status:** OPEN
**Done:** —

The design of the sets workspace (`product-team/guides/tapestry-explorer-design-guide.md`, "The set tag" and the element's row) gives a set tag "a box 28 px high" and says nothing of a name that doesn't fit. The code followed it, and long names printed over each other (row `2026-12-22-sets-long-tag-names-overlap`). David settled the rules on 2026-12-22, with story 6. The guide doesn't have them yet, and engineering doesn't write into `product-team/`, so the design side adds them:

1. **A tag is as wide as its set's name.** With no room for it, it goes to the next line; it is never squeezed.
2. **A name wider than the whole row wraps inside its tag, and the box grows with it.** 28 px is the height for one line. The line before the × is as tall as the box. The bar of selected sets keeps the same rules.
3. **"Add to a set…", "Move out of {set}…" and "Preview" go to the next line together,** at the row's right end. When the set's name is too long for the three to share a line, they take as many lines as they need, each at the right. Under 1024 px the first two stay at the left edge, as the guide has them.
4. **A name with no space in it breaks where it must,** in a tag and in "Move out of {set}…".

**Pointer:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.md` (AC1 to AC5, Open questions)
