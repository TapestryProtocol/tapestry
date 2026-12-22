# The graph picker's pointed-at count bar now takes `--button-outline`, a case the Explorer design guide never drew

**Id:** 2026-12-20-picker-pointed-bar-takes-button-outline
**Type:** docs
**Opened:** 2026-12-20 (`tapestry-explorer-read` #11, the fix for OPEN.md row `2026-12-20-picker-pointed-row-bar-unseen`)
**Status:** DONE
**Done:** 2026-12-21, by the design-guide PR that names the ground of each skeleton bar: the Skeleton, Choice button and Graph picker pieces, the colour table, the token block, and Contrast rows 73 to 75

While the graph picker reads the list of graphs, the design guide's Graph picker piece puts a 24 by 12 px skeleton bar in place of each count (`product-team/guides/tapestry-explorer-design-guide.md:1267`). The kind a reader points at takes the selection tint (`:1262`, and the colour table at `:169`). The guide's Skeleton piece draws every bar in `--surface-muted` and says that bars stand on a card only (`:950`). So the pointed-at kind's bar stood on the tint at 1.01:1 in Light (1.22:1 in Dark), and in Light it could not be seen. Story `tapestry-explorer-read` #11 fixed it: that bar takes `--button-outline`, the design system's neutral 10% shade (`ui/src/pages/explorer/explorer.css`, the rule after `.explorer .explorer-picker-kind-active`). Over the tint it stands 1.25:1 in Light, above the guide's row 60, and 1.36:1 in Dark, equal to row 60 within rounding. The story's Deviations give the other tokens it weighed.

| | Design guide | As built (story 11) |
|---|---|---|
| 1 | Skeleton, Visual (`:950`): "A bar is `--surface-muted`" and "Bars stand on a card only" | The pointed-at kind's count bar stands on the selection tint and takes `--button-outline` |
| 2 | Token block and colour table: `--button-outline` is not listed | The Explorer uses it for that bar |
| 3 | Contrast, Decoration (`:395`): row 60 measures a bar against a card only | The pointed-at kind's bar against the tint, 1.25:1 and 1.36:1, has no row |

OPEN.md row `2026-12-20-pressed-choice-bar-takes-card-ground` carries the same gap for a pressed choice's bar, which takes `--surface-card` on the muted ground. The two can be answered together: the Skeleton piece could name the ground each bar stands on, and the colour it takes there.

The epic `tapestry-explorer-read` belongs to the book `tapestry-explorer-first-version`, which closed on 2026-12-13, so its close cannot carry this. The open book `tapestry-explorer-change-the-graph` binds the same guide at review, and its epic says every earlier rule of the guide still binds (`engineering-team/epics/tapestry-explorer-change.md:7`), so until the guide answers, a review there could count this bar against a story. Engineering does not write into `product-team/`.

**Fix shape:** the product team adds the case to the Skeleton piece (a bar on the selection tint takes `--button-outline`) and to the Graph picker piece's loading line, lists `--button-outline` in the token block and the colour table, and adds a decoration row for the bar against the tint. Close this row with the PR that does it, or when the owner decides the guide stays as it is.

**Pointer:** `engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.md` § Deviations.
