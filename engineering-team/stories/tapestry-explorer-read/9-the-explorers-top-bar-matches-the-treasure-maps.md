# Story 9: The Explorer's top bar matches the Treasure Map's, and its wordmark goes home

**Status:** Done
**Created:** 2026-12-19
**Type:** Bug

## Background
The Explorer (`/explorer/…`) has its own top bar. The pages built in the Brainstorm design, such as Manage your Treasure Map (`/treasure-map`), share another one. On those pages the Brainstorm wordmark at the top left is a link to the landing page. On the Explorer it looks the same but goes nowhere when clicked. The owner reported this on david.tapestry.ninja on 2026-12-19: the wordmark should take him to the landing page, and the Explorer's bar should look like the Treasure Map's.

The two bars differ in look as well as in the link:

- **The wordmark:** the Treasure Map shows the purple-to-cyan Brainstorm wordmark in both Light and Dark. The Explorer shows a black one in Light and a white one in Dark, a little smaller.
- **The bar:** the Treasure Map's bar is a translucent strip of the page's own colour, with the page blurred behind it as it scrolls, no line under it, and its contents in a centred column. The Explorer's bar is a solid card-coloured strip with a hairline under it, and its contents run from edge to edge.

Story 1 of this epic built the Explorer's bar as it is now (its ADR, `tapestry-explorer-read/0001`, Decisions 4 and 7), and `tapestry-explorer-finish` #4 gave it the white wordmark in Dark. So this story changes behavior that those records describe, and the Architect will need to amend them.

Affected: the owner and admins of every Tapestry instance, the only people who can open the Explorer.

## User-facing description
As an instance's owner or admin using the Explorer, I want the Brainstorm wordmark at the top left to take me to the landing page, and the Explorer's top bar to look like the rest of Brainstorm's, so that I can get home in one click and the Explorer feels like part of the same product.

## Acceptance criteria
- [ ] **The wordmark goes home.** Given any Explorer address, and whatever state the page is in (the role check running, the check failed, signed out, or the graph open), when the reader clicks the wordmark at the top left, then the browser opens the landing page at `/`. The wordmark is a link named "Brainstorm home", the same name `/treasure-map` gives its wordmark. Tab reaches it, and Enter follows it.
- [ ] **The same wordmark.** Given Light or Dark, then the top bar shows exactly one wordmark: the purple-to-cyan image `/treasure-map` shows, at the same height.
- [ ] **The same bar.** Given Light or Dark, then the bar has `/treasure-map`'s look: the same translucent ground with the page blurred behind it as the page scrolls, no line under it, the same height and padding, and its contents in a centred column no wider than the Explorer's main area. The bar still stays at the top of the window as the page scrolls, and the Explorer's menus and floating panels still open over the page as before.
- [ ] **The Explorer's own items stay.** Given the bar, then to the right of the wordmark it still reads "Explorer", the web address, the role line (only while the reader is the owner or an admin), then the account menu at the right edge, in that order and with the same words. Below 1024 px the web address still moves into the open menu. No alert or setup alert is added to the bar.
- [ ] **Nothing else changes.** The bars of `/treasure-map`, `/dictionary` and `/assistants` look and behave as before. The Explorer's context row (the trail, "Copy link" and search), its panels and its main area keep their places and behavior.

## Concepts touched
None. This story changes only how the Explorer page looks. It reads and writes nothing in the concept graph.

## Out of scope
- The attention pill `/treasure-map` shows in the middle of its bar ("Manage your Tapestry Assistant …"). The Explorer keeps leaving it out, as story 1 decided.
- The account menu's own look and its contents.
- Any change to the Brainstorm-design pages' shared bar.
- The Explorer's other parts: the context row, the tables, the panels and the pictures.

## Open questions
1. Should the bar keep "Explorer", the web address and the role line ("Your instance")? This draft keeps them. They name the page and the instance, and the Treasure Map's bar has nothing in their place.
2. Should the Explorer keep leaving out the attention pill? This draft keeps it out (Out of scope, above).

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md` (supersedes in part `tapestry-explorer-read/0001` Decisions 4 and 7, and `tapestry-explorer-finish/0003`'s Dark wordmark)
- Test plan: `engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md`

## Deviations

- **The wordmark image carries `aria-hidden="true"`,** which the design shell's does not. AA6 asks it of every Explorer image. ADR 0009 Amendment 1 records it. What a screen reader hears is unchanged.
- **Six departures from the product team's design documents, carried to the product team by OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide`.** The design guide's Top bar section (`product-team/guides/tapestry-explorer-design-guide.md:1180-1195`) draws the bar with the design system's Wordmark, 24 px high, black in Light and white in Dark, on `--surface-card` with a 1 px hairline line. So do the guide's V23 (`:453`) and two other lines, the PRD (`product-team/prd/tapestry-explorer.md:747`, `:774`), the queue's appearance story and the canvas, including every Phase 2 wireframe. The words file has no entry for "Brainstorm home". ADR 0009 Consequences lists all six departures and where each is drawn. This epic's book closed on 2026-12-13, before this story, so its close cannot carry them. The open book `tapestry-explorer-change-the-graph` still binds the same guide, words file and wireframes at review, so its epic's guardrails now point to ADR 0009 for the top bar.
- **The look was checked in a browser,** as the test plan's one open edge case asked. A preview of this branch's build (`vite build`, then `vite preview`), signed out, measured on 2026-12-19:
  - At 1024 px in Dark: the bar is 64 px, on `--surface-page` at 0.78 with a 12 px blur and no line. The 26 px purple-to-cyan wordmark stands at x 24, the main area's own left edge. The link is named "Brainstorm home" with href `/`.
  - At 1600 px in Light: the inner column is 1280 px at x 160, and the wordmark is at x 184, the main area's left edge. `/treasure-map`'s wordmark in the same preview is at x 184 too, at the same 26 px.
  - A click on the wordmark opened `/`, the landing page.
  - Signed out, `/treasure-map`'s bar is 62 px, since its "Sign in" button is shorter than an avatar. Signed in, it is 64 px (measured on david.tapestry.ninja), the Explorer's height in every state.

