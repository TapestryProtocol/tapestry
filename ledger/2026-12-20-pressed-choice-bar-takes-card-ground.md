# A pressed choice's count bar now takes the card's ground, a case the Explorer design guide never drew

**Id:** 2026-12-20-pressed-choice-bar-takes-card-ground
**Type:** docs
**Opened:** 2026-12-20 (`tapestry-explorer-read` #10, a bug found in the Light and Dark check of PR #527)
**Status:** DONE
**Done:** 2026-12-21, by the design-guide PR that names the ground of each skeleton bar: the Skeleton, Choice button and Graph picker pieces, the colour table, the token block, and Contrast rows 73 to 75

The design guide's Choice button piece puts a 24 by 12 px skeleton bar in a choice's count place while the count reads (`product-team/guides/tapestry-explorer-design-guide.md:807`), and its pressed choice has the ground `--surface-muted` (`:805`). Its Skeleton piece draws every bar in `--surface-muted` and says that bars stand on a card only (`:950`). A pressed choice's bar therefore stood on its own colour, at 1.00:1 in Light and in Dark, and could not be seen. Story `tapestry-explorer-read` #10 fixed it: the bar inside a pressed choice takes `--surface-card` (`ui/src/pages/explorer/explorer.css`, the rule after `.explorer .explorer-choice[aria-pressed="true"]`). That is the unpressed bar's two colours swapped, at the same contrast as the guide's row 60 (1.14:1 in Light, 1.36:1 in Dark).

| | Design guide | As built (story 10) |
|---|---|---|
| 1 | Skeleton, Visual (`:950`): "A bar is `--surface-muted`" and "Bars stand on a card only" | A pressed choice's count bar stands on the muted ground and takes `--surface-card` |
| 2 | Color palette (`:162`, `:163`): the card ground's uses list no skeleton bar; the muted ground's list "a skeleton bar" without exception | The card ground also serves a pressed choice's count bar |
| 3 | Contrast, Decoration (`:395`): row 60 measures a bar against a card only | The pressed choice's bar against the muted ground, 1.14:1 and 1.36:1, has no row |

The guide's token block comments the muted ground as "a skeleton bar" too (`:470`).

The epic `tapestry-explorer-read` belongs to the book `tapestry-explorer-first-version`, which closed on 2026-12-13, so its close cannot carry this. The open book `tapestry-explorer-change-the-graph` binds the same guide at review. Engineering does not write into `product-team/`.

**Fix shape:** the product team adds the case to the Skeleton piece (a bar inside a pressed choice takes `--surface-card`) and to the Choice button piece's loading line, lists it under the card ground's uses in the colour table, and adds a decoration row for the bar against the muted ground. Close this row with the PR that does it, or when the owner decides the guide stays as it is.

**Pointer:** `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md` § Deviations.
