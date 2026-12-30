# ADR 0008: Set up's two-column arrangement and a per-page 760 px floor opt-out

**Status:** Proposed
**Date:** 2026-12-30
**Epic:** `tapestry-explorer-finish`
**Story:** [13-set-up-in-two-columns-and-on-a-phone.md](../../stories/tapestry-explorer-finish/13-set-up-in-two-columns-and-on-a-phone.md)

## Context

The Explorer enforces a 760 px minimum width on `.explorer` so pages that were not designed for phone widths scroll sideways rather than collapsing. Set up (`/explorer/setup`) is the first page an owner opens in a new brain, often on a phone. Today it inherits the 760 px floor and keeps an earlier stacked-card layout: a title above bordered cards, a thin progress bar inside the card text, and failures inside the card.

The approved drawings for Kilim (`data-skin="1"`) and Linen (`data-skin="2"`) place Set up in two columns (title and lead on the left, steps on the right), render steps as bars with one thread through completed and running steps, fill the running bar with progress, place failures directly under their step, remove the enclosing card around knowledge packs, and define a phone form down to 320 px.

## Decision 1: Set up's arrangement in both looks

Set up uses one shared markup structure for Kilim and Linen:

- Two columns via CSS grid (`332px` left with `36px` gap in Kilim; `300px` left with `64px` gap in Linen, where the right column is a single white sheet). Below 1300 px the left column stacks above the right. Below 860 px each step's right-side action, figure, or status stacks below its words.
- Steps and knowledge packs render without `Card` borders. A dedicated `SetupLoom.jsx` layer draws the step bar slabs, dashed outlines for waiting steps whose turn has not come, progress fill slabs, and a single thread (lane geometry matching `src/lib/threads.js`) by reading `wornSkin` and `onSkinChange` from `ui/src/skins/worn.js`. `src/lib/threads.js` and `ui/src/skins/Loom.jsx` are not changed.
- Running progress fills the step bar itself. In Kilim, a duplicate `aria-hidden="true"` `.explorer-setup-flip` layer clipped to the fill width flips text ink on the filled side; it contains no headings, buttons, or progressbars. In Linen, a `--tp-wash` rounded slab sits behind the dark text. One visually hidden `role="progressbar"` holds the accessible progress attributes. Nothing animates or transitions.
- Failures, installed-with-error notices, and lost-answer / unread-after alerts stand as siblings immediately after `.explorer-setup-step` inside the same list item so they never sit inside the step bar. Long server text wraps and never widens the page. In Kilim, `.explorer-setup .explorer-failure .explorer-failure-detail` clears the card background so error details read cleanly on `--tp-fail` in `--tp-on-fail`.
- Sizes follow the calm scale across both looks: 32 px page name (28 px under 700 px), 22 px step and section headings (20 px under 700 px), 20 px pack names and progress figures (18 px under 700 px), and buttons at least 44 px tall under 700 px.
- `SetupPage.jsx` keeps the existing `ds/Button` JSX for Install controls so Kilim's disabled outline button rule continues to match with square borders and intact focus rings.
- All words come unchanged from `SETUP`, `WORDS.X33`, and `SHOW_DETAILS`. Set up shows no graph tabs, picker, or search.
- Focus moves cleanly to the step container or its alert container when a user-triggered action changes a step's state.

## Decision 2: The 760 px floor as a per-page opt-out rule

`.explorer` keeps `min-width: 760px` so every other Explorer page retains its exact current layout and floor. One rule lets individual pages opt out as their phone layouts land:

```css
.explorer:has([data-explorer-phone]) {
  min-width: 0;
}
```

Set up is the first page to carry `data-explorer-phone=""` on its root element in every state (including reading and read-failed). Neither `ExplorerFrame.jsx` nor `ExplorerPage.jsx` needs to change for this opt-out mechanism; future pages can opt out one by one by adding the same attribute once their phone layout is ready.

Because Set up now draws narrower than 760 px inside a brain, the narrow responsive rules for `BrainTopBar` in `ui/src/skins/linen-brain.css` and `ui/src/skins/kilim-brain.css` extend their scope from `:is(.brain-page, .bss-page)` to `:is(.brain-page, .bss-page, .explorer:has([data-explorer-phone]))`, without changing `BrainTopBar.jsx` markup or affecting Home, Connect, Settings, or Advanced. On opted-out Explorer pages, `.brain-top-bar-note` hides below 700 px (and below 780 px when four nav links are shown) so the bar fits cleanly at 320, 390, and 700 px.

## Consequences

- Set up renders at phone widths down to 320 px in both Kilim and Linen with zero sideways scroll, while all other Explorer pages keep their 760 px floor unchanged.
- Later Explorer pages can adopt phone widths independently by adding `data-explorer-phone` after their own layouts are ready, with no frame rewrite required.
- The thread drawing for Set up lives in `SetupLoom.jsx` rather than extending `src/lib/threads.js`, keeping the existing two-thread list helper and `brain-threads` contract untouched.
- `kilim.css` and `linen.css` share the same Set up class names and breakpoints (1300, 860, 699), with `test/tapestry-explorer-kilim.test.js` tracking any skin-only rules.
- Because `SetupPage.jsx` keeps `ds/Button` and adds no new words, any copy shown in the approved drawings that does not exist in `src/lib/explorerWords.js` remains omitted.
- No server behavior, request timing, or privacy boundary changes.
