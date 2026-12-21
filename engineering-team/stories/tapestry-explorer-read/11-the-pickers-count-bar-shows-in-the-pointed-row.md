# Story 11: The graph picker's count bar shows in the row a reader points at

**Status:** Done
**Created:** 2026-12-20
**Type:** Bug

## Background
The graph picker lists five kinds of graph. Four of them, Tapestry, Brain, One concept's own graph and Other, carry a count. While the Explorer reads the list of graphs, a skeleton bar of 24 by 12 px stands in place of each count (design guide, Graph picker, "Empty / loading / error", `product-team/guides/tapestry-explorer-design-guide.md:1267`). The Explorer reads that list the first time the picker opens on a page, or as the page opens when a tapestry is in view, and again after "Try again". The bar is drawn in `--surface-muted`, like every skeleton bar.

The kind a reader points at takes the selection tint, `--tone-brand-bg` with the edge `--tone-brand-border` (the guide's colour table, `:169`). A reader points at a kind by moving the pointer over it or by moving focus to it, and the picker opens pointed at Tapestry. So the first bar a reader sees, Tapestry's, stands on the tint. Against the tint the bar measures 1.01:1 in Light (`#f0f1ef` on `#eef2ff`) and 1.22:1 in Dark (the tint there is 10% of `rgb(99 102 241)` over the picker's card). In Light it can't be seen. The other kinds' rows have no ground, so their bars stand on the picker's card at 1.14:1 in Light and 1.36:1 in Dark, the design guide's row 60, and show.

The bug dates from `26014539d` (story `tapestry-explorer-search-tapestries` #2, 2026-12-13), which built the picker. The design guide's Skeleton piece says bars stand on a card only (`:950`), while its Graph picker piece puts a bar in every count's place, the pointed-at kind's included, so the guide never drew this case. Story 10 of this epic found it beside the pressed choice's bar, the same fault on another ground, and left it out of its scope. OPEN.md row `2026-12-20-picker-pointed-row-bar-unseen` holds it, and this story closes that row.

At planning the owner kept story 10's floor in both looks, although neither token the ledger row measured reaches it in Dark (`--border-hairline` 1.22:1, `--surface-card` 1.11:1, against 1.36:1). Design-system tokens that clear both looks exist, so the floor stands.

Affected: the owner and admins of every Tapestry instance, the only people who can open the Explorer, whenever the list of graphs is slow to read.

## User-facing description
As an instance's owner or admin using the Explorer, I want to see that the counts in the graph picker are still coming, in the row I point at as well as the others, so that I don't read the empty space as "no count".

## Acceptance criteria
- [ ] **The bar shows in the pointed-at row.** Given the graph picker open while it reads the list of graphs, in Light and in Dark, then the count bar in the row a reader points at stands apart from the selection tint by at least as much as a bar in a row nobody points at stands apart from the picker's card (1.14:1 in Light, 1.36:1 in Dark, the design guide's row 60).
- [ ] **From a design-system token.** The bar's colour in the pointed-at row comes from one of the design system's tokens in `explorer-tokens.css`, with no colour literal (ADR `tapestry-explorer-read/0001` Decision 7; the header comment of `explorer.css`).
- [ ] **Nothing else changes.** A bar in a row nobody points at, the three bars in the picker's right pane, every other skeleton bar (a pressed choice's included, story 10), and the pointed-at row itself (its tint, its edge, its words) look as before, in Light and in Dark. The bar keeps its size, 24 by 12 px, and stays hidden from assistive technology. Nothing moves, so the change needs no reduced-motion handling.
- [ ] **Seen on staging.** After the merge to staging, with the graph picker open while its counts read, the pointed-at row's bar shows, checked by eye in Light and in Dark.

## Concepts touched
None. This story changes only how the Explorer page looks. It reads and writes nothing in the concept graph.

## Out of scope
- Any change to the selection tint, to how a reader points at a kind, to which kind the picker opens on, or to when the list of graphs reads.
- Any change to the skeleton's look elsewhere.
- The product team's design documents. The fix departs from the guide's Skeleton piece ("Bars stand on a card only"), so the departure goes to the product team through an OPEN.md row in this story's pull request, since engineering does not write into `product-team/`. Story 10's row `2026-12-20-pressed-choice-bar-takes-card-ground` carries the same gap for a pressed choice; the product team may answer both at once.

## Open questions
1. **Path.** Under Standard strictness a bug skips Architecture when the fix is obvious (`engineering-team/workflows/0-intake.md` step 3). This one is a single colour in one new rule, as story 10 was, so this draft skips it: Planning, then Test Design, Implementation and Review.
2. **Epic.** The picker was built in the epic `tapestry-explorer-search-tapestries` (#2), but the bug is in the skeleton bar, which this epic built, and it is story 10's sibling. Both epics belong to the book `tapestry-explorer-first-version`, which closed on 2026-12-13. This draft files it here, after story 10, and like stories 9 and 10 it opens no book of its own.

## Linked artifacts
- ADR: none (Architecture skipped, Open question 1)
- Test plan: `engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.md`

## Deviations

- **The fix is one rule, `.explorer .explorer-picker-kind-active .explorer-picker-count-bar { background: var(--button-outline); }`,** after the pointed-at row's rule in `explorer.css`. It sets the colour alone, so the bar keeps its size, its radius and `aria-hidden`. It is written on the picker's own bar class, so story 10's PB3 (8) stands unchanged.
- **Why `--button-outline`.** It is the design system's neutral shade, 10% black in Light and 10% white in Dark. Laid over the tint it gives `rgb(214, 218, 230)` in Light and `rgb(52, 57, 80)` in Dark. That is the tint itself a step darker in Light and a step lighter in Dark, just as the muted bar is the card a step darker in Light and a step lighter in Dark. It stands 1.25:1 from the tint in Light, well above the floor of 1.13:1. In Dark it stands 1.36:1, which equals the floor within rounding: 1.358 against 1.354 with the tokens rounded to 8-bit channels as the browser paints them, and 1.357 against 1.360 unrounded (row 60; story 10's test plan explains the rounding; review round 1, finding 1). So in Dark the pointed-at row's bar shows as plainly as the others, and no more. The other design-system tokens that clear both looks carry a hue of their own: `--tone-blue-border` (1.27, 1.41), `--tone-fuchsia-border` (1.22, 1.38), `--tone-orange-border` (1.21, 1.45), `--tone-sky-border` (1.19, 1.52), `--tone-emerald-border` (1.15, 1.55) and `--tone-accent-border` (1.16, 1.96). On the brand tint they would read as a coloured mark, not a placeholder. `--tone-slate-border` (1.27, 2.32) draws the bar almost twice as hard in Dark as row 60 does. Every other token that clears both looks is a foreground colour (text, link, icon, dot, status or trust) or a raw palette step that keeps one value in both looks, and each stands at least 3.79:1 in one look or the other (the lowest, `--tone-violet-dot`, stands 3.79:1 in Light and 3.65:1 in Dark), so it would draw a placeholder as heavily as text. Of the two candidates the ledger row measured, `--border-hairline` stands only 1.22:1 in Dark, where it is the muted ground's own colour, and `--surface-card` stands 1.12:1 and 1.11:1.
- **A departure from the product team's design guide, carried to them by OPEN.md row `2026-12-20-picker-pointed-bar-takes-button-outline`.** The guide's Skeleton piece draws every bar in `--surface-muted` and says bars stand on a card only (`product-team/guides/tapestry-explorer-design-guide.md:950`). Its Graph picker piece puts a bar in every count's place (`:1267`), the pointed-at kind's included, and that kind takes the selection tint (`:1262`, `:169`). The guide's token block does not list `--button-outline`.
- **The fourth criterion, the check by eye on staging, is owed after the merge,** since no review round has a browser. This story's session makes the check and records it here in a records pull request. That pull request also closes OPEN.md row `2026-12-20-picker-pointed-row-bar-unseen`, so the row stays open until the fix has been seen on staging. Unlike story 10, the story needs no separate staging-check row.
