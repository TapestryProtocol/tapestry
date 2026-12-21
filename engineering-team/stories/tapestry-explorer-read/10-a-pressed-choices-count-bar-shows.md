# Story 10: A pressed choice's count bar shows while its count reads

**Status:** Done
**Created:** 2026-12-20
**Type:** Bug

## Background
A choice button above an Explorer table shows its count once the count arrives. Until then a small skeleton bar, 24 by 12 px, stands in the count's place (design guide, Choice button, "Empty / loading / error"). Two tables have choices whose counts can still be reading: the Concepts table (its choices other than "All", through the shared table's `ChoiceButton`, `ExplorerTable.jsx:113`) and the Nodes tab (its mark choices' "All", also through `ChoiceButton`, and its label buttons, `NodesTable.jsx:147`). The Elements table's choices take their counts from rows it already holds, so they never wait.

When the choice is **pressed**, that bar can't be seen. The pressed choice fills with `--surface-muted` (`ui/src/pages/explorer/explorer.css:598-603`, `.explorer .explorer-choice[aria-pressed="true"]`), and every skeleton bar is drawn in the same token (`explorer.css:483-488`, `.explorer .explorer-bar`). On staging (57dbb69c2), a pressed "All" choice held while its count read measured rgb(240, 241, 239) for both fill and bar in Light, and rgb(42, 52, 65) for both in Dark: a contrast of 1.00:1. An unpressed choice has no ground, so its bar stands on the card at 1.14:1 in Light and 1.36:1 in Dark, the design guide's row 60, and shows.

The bug dates from `d04c79bd8` (this epic's story 2, 2026-12-10), which gave the pressed choice its muted ground. The design guide's Skeleton piece says bars stand on a card only, and its Choice button piece puts a bar inside a pressed choice, so the guide never drew this case. It turned up on 2026-12-20 during the Light and Dark check of the Nodes tab's validation column (PR #527), which did not cause it.

Affected: the owner and admins of every Tapestry instance, the only people who can open the Explorer, whenever a count is slow to read. Staging's graph holds millions of nodes, so its Nodes tab counts are slow.

## User-facing description
As an instance's owner or admin using the Explorer, I want to see that a pressed choice's count is still coming, so that I don't read the empty space as "no count".

## Acceptance criteria
- [ ] **The bar shows in a pressed choice.** Given a pressed choice whose count is still reading, in Light and in Dark, then its skeleton bar stands apart from the choice's ground by at least as much as an unpressed choice's bar stands apart from the card (1.14:1 in Light, 1.36:1 in Dark, the design guide's row 60).
- [ ] **From a design-system token.** The bar's colour in a pressed choice comes from one of the design system's tokens in `explorer-tokens.css`, with no colour literal (ADR `tapestry-explorer-read/0001` Decision 7; the header comment of `explorer.css`).
- [ ] **Nothing else changes.** An unpressed choice's bar, every other skeleton bar, and the pressed choice itself (its ground, edge, words and weight) look as before, in Light and in Dark. The bar keeps its size, 24 by 12 px, and stays hidden from assistive technology. Nothing moves, so the change needs no reduced-motion handling.
- [x] **Seen on staging.** After the merge to staging, a pressed choice held while its count reads shows its bar, checked by eye in Light and in Dark.

## Concepts touched
None. This story changes only how the Explorer page looks. It reads and writes nothing in the concept graph.

## Out of scope
- **The graph picker's pointed-at row.** `GraphPicker.jsx:143` draws the same bar in a kind's row while the kinds are counted. The row a reader points at, the tapestry row when the picker opens, takes the selection tint, `--tone-brand-bg`, and the bar measures 1.01:1 against it in Light (1.22:1 in Dark). It is a different rule and a different ground, so a fix for the pressed choice does not reach it. OPEN.md row `2026-12-20-picker-pointed-row-bar-unseen` holds it as a follow-up.
- Any change to the skeleton's look elsewhere, to the choice button's look, or to when a count reads.
- The product team's design documents. If the fix departs from them, the departure goes to the product team through an OPEN.md row, since engineering does not write into `product-team/`.

## Open questions
1. **Path.** Under Standard strictness a bug skips Architecture when the fix is obvious (`engineering-team/workflows/0-intake.md` step 3). This one is a single colour in one new rule, so this draft skips it: Planning, then Test Design, Implementation and Review.
2. **Book.** This epic's book, `tapestry-explorer-first-version`, closed on 2026-12-13. As with story 9, this story is listed in the epic and opens no book of its own.

## Linked artifacts
- ADR: none (Architecture skipped, Open question 1)
- Test plan: `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md`

## Deviations

- **The fix is one rule, `.explorer .explorer-choice[aria-pressed="true"] .explorer-bar { background: var(--surface-card); }`,** after the pressed choice's rule in `explorer.css`. It sets the colour alone, so the bar keeps its size, its radius and `aria-hidden`. Of the design system's grounds and edges, only the card ground stands apart from the muted ground in both looks: the card ground measures 1.13:1 in Light and 1.35:1 in Dark, the hairline 1.25:1 and 1.00:1, the page ground 1.02:1 and 1.52:1. These figures come from the tokens rounded to 8-bit channels, which are the guide's own hex values. The guide's row 60 gives the card-ground pair as 1.14:1 and 1.36:1, from the unrounded values (review round 1, finding 1). `--text-muted` would stand at 4.42:1 and 4.92:1, which draws a placeholder as heavily as text.
- **A departure from the product team's design guide, carried to them by OPEN.md row `2026-12-20-pressed-choice-bar-takes-card-ground`.** The guide's Skeleton piece draws every bar in `--surface-muted` and says that bars stand on a card only (`product-team/guides/tapestry-explorer-design-guide.md:950`), yet its Choice button piece puts a bar inside a pressed choice, on the muted ground (`:805`, `:807`). This epic's book closed on 2026-12-13, so its close cannot carry the row.
- **The fourth criterion, the check by eye on staging, passed on 2026-12-20,** after TapestryProtocol/tapestry#533 merged (`9f269e39e`) and deploy run 50691460339 finished. Staging then served `index-CWptTFD3.css`, which carries the rule; before the merge it served `index-CABtOSXO.css`, without it. In Chrome, signed in, on the Nodes tab with "GraphChange" pressed, a `graph/list-labels` request was held by a `window.fetch` wrapper after leaving the tab and coming back, so every label button showed its bar. The look was switched through `data-appearance` alone, so the held read stayed held. Measured with `getComputedStyle`:
  - Light: the pressed button's ground rgb(240, 241, 239) and its bar rgb(255, 255, 255); an unpressed button's bar rgb(240, 241, 239) on the card's rgb(255, 255, 255).
  - Dark: the pressed button's ground rgb(42, 52, 65) and its bar rgb(21, 28, 41); an unpressed button's bar rgb(42, 52, 65) on the card's rgb(21, 28, 41).
  - The bar measured 24 by 12 px and carried `aria-hidden="true"`. By eye, the pressed button's bar showed in both looks, faint in Light as the unpressed bars are, and the unpressed bars looked as before.
  - Once the read was released, the counts arrived and no bar was left. A reload logged no console error.
  The pressed button was a label button. The marks' "All" choice was not seen, since its four choices stand only after "Check every word" runs over the whole graph. OPEN.md row `2026-12-20-pressed-choice-bar-staging-check` closed with this record.
