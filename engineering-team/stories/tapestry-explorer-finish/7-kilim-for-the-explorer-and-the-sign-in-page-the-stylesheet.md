# Story 7: Kilim for the Explorer and the sign-in page: the stylesheet

**Status:** Built, waiting for the owners' approval. The story, the tests and the ADR were written together with the code, and none of them has passed a gate.
**Created:** 2026-12-29
**Updated:** 2026-12-29
**Type:** Feature

## Background
The launch page carries two looks of the Tapestry design system: Linen (skin 2) and Kilim (skin 1). Story 6 brought Linen to the Explorer and the sign-in page. Kilim is the bold counterpart: one strong field of colour (yellow in Light, near black in Dark), warm-white or dark-slate bars for items, inverted high-contrast blocks (black in Light, yellow in Dark) for the top bar, preview panel, selected rows, active choices and buttons, square corners, 3 px rules, and Commissioner paired with Red Hat Mono.

This first slice of Kilim adds the stylesheet, self-hosts Commissioner, lets the font gate serve it before sign-in, and tests every selector, token, font and contrast pair. Nothing imports or activates the stylesheet in this slice; `brain-home` 4 brings it in and adds the choice of look.

## User-facing description
As an instance's owner or admin, I want Kilim's stylesheet and typeface in place for the Explorer and the sign-in page, so that a follow-up slice can wire in a choice of look without changing any markup or words.

## Acceptance criteria
- [ ] **Scoped to `data-skin="1"`.** Given `ui/src/skins/kilim.css`, every rule selector starts with `[data-skin="1"]` (including inside `@media`), and the file carries no `@import` or `@layer`, so without the attribute nothing in it matches.
- [ ] **Full coverage of Linen's selectors.** Given every selector in `ui/src/skins/linen.css`, each either has a Kilim counterpart in `kilim.css` or stands in the test suite's left-out table with a reason; every additional selector in `kilim.css` stands in a second table with a reason.
- [ ] **Token parity and exact Explorer mappings.** Given Kilim's `--tp-*` custom properties in Light and in Dark, the same set of names as Linen is defined, and all 13 bare-number Explorer HSL/RGB tokens match the Kilim tokens they represent.
- [ ] **Self-hosted Commissioner font.** Given Kilim is loaded, its typeface is served from `/fonts/commissioner-latin.woff2` by the instance itself, including before sign-in on a private brain, with no request to any other host, and declared under `"Commissioner"`, used nowhere else under `ui/src/`. Red Hat Mono is shared with Linen at `/fonts/red-hat-mono-500-latin.woff2`.
- [ ] **Readable contrast.** Given Kilim in Light or in Dark, text reaches 4.5:1 or more on every Kilim ground it stands on, and control edges and focus indicators reach 3:1 or more.
- [ ] **Unused in this slice.** Given the built app, nothing imports `kilim.css` and nothing sets `data-skin="1"`; existing pages and Linen draw unchanged.

## Concepts touched
None. The story adds an unused stylesheet, a font file and tests; it reads and writes nothing in the graph.

## Out of scope
- Wiring `kilim.css` into `ui/src/skins/skin.js`, `ExplorerFrame.jsx`, or `SignIn.jsx`, or adding a user-facing choice of look.
- The slanted bars (`clip-path`) and the two woven threads behind a list. On the launch page those are drawn by script and need markup the Explorer does not have.
- Any other page of the app (Home, Connect, Advanced, Settings, or Brainstorm pages).
- Colours for the kinds of node and line in the drawn pictures (kept as in ADR 0004 Decision 6).
- Browser rendering checks, which wait until this draft is drawn in a browser.

## Linked artifacts
- ADR: [`0005-kilim-stylesheet-and-shared-rules-follow-up.md`](../../decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md)
- Test plan: [`7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.test-plan.md`](./7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.test-plan.md)
