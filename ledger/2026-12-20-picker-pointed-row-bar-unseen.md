# The graph picker's count bar can't be seen in the row a reader points at, in Light

**Id:** 2026-12-20-picker-pointed-row-bar-unseen
**Type:** bug
**Opened:** 2026-12-20 (`tapestry-explorer-read` #10, found beside its bug and left out of its scope)
**Status:** DONE
**Done:** 2026-12-20, by the records PR after TapestryProtocol/tapestry#538 (story `tapestry-explorer-read` #11); the check by eye is in the story's Deviations

While the graph picker counts its kinds, each counted kind's row shows a 24 by 12 px skeleton bar in its count's place (`ui/src/pages/explorer/GraphPicker.jsx:143`, classes `explorer-bar explorer-bar-choice explorer-picker-count-bar`). The bar takes `--surface-muted`, the colour of every skeleton bar (`explorer.css`, `.explorer .explorer-bar`).

The row a reader points at takes the selection tint: `.explorer .explorer-picker-kind-active` sets `--tone-brand-bg` with the edge `--tone-brand-border`. The tapestry row is pointed at when the picker opens (`DEFAULT_KIND` is `'tapestry'` in `src/lib/explorerGraphPicker.js`). Against that tint the bar measures 1.01:1 in Light (`#f0f1ef` on `#eef2ff`) and 1.22:1 in Dark (on 10% of `rgb(99 102 241)` over the panel's `--surface-card`). So in Light the pointed-at row's bar can't be seen, the same fault story 10 fixed for a pressed choice. Story 10's rule reaches only a bar inside a pressed `.explorer-choice`, and the picker's row is not a choice.

The design guide's Skeleton piece says bars stand on a card only (`product-team/guides/tapestry-explorer-design-guide.md:950`), so the guide does not draw this case either.

**Fix shape:** one rule that colours the bar inside `.explorer-picker-kind-active` from a design-system token that stands apart from the selection tint in both looks. Measured on 2026-12-20: `--border-hairline` gives 1.27:1 in Light and 1.22:1 in Dark. `--surface-card` gives 1.12:1 and 1.11:1. `--surface-muted`, as now, gives 1.01:1 and 1.22:1. Either the product team picks the token, or a bug story picks it and carries the choice to them, as story 10 did through OPEN.md row `2026-12-20-pressed-choice-bar-takes-card-ground`. Test it the way `test/tapestry-explorer-pressed-choice-bar.test.js` PB1 tests a pressed choice: resolve the tint in each look, then compare the result with an unpressed bar on a card. Write the rule on the picker's own bar class, as in `.explorer .explorer-picker-kind-active .explorer-picker-count-bar`. A selector that ends in `.explorer-bar` fails that suite's PB3 (8), which lets only the base bar's rule and the pressed choice's rule colour a selector ending in `.explorer-bar` or `.explorer-bar-choice`. To use such a selector anyway, widen PB3 (8) in the same story.

**Fixed by `tapestry-explorer-read` #11** (2026-12-20): the bar in the pointed-at row takes `--button-outline`, 1.25:1 from the tint in Light and 1.36:1 in Dark. This row stays open until that story's fourth criterion, the check by eye on staging, is recorded; the records pull request that records it closes this row. The design guide's side of the gap moved to OPEN.md row `2026-12-20-picker-pointed-bar-takes-button-outline`.

**Pointer:** `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md` § Out of scope (where it was found); `engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.md` (the fix).
