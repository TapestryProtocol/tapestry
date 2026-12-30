# Story 13: Set up in two columns, and on a phone

**Epic:** `engineering-team/epics/tapestry-explorer-finish.md`
**Status:** In Progress
**ADR:** [0008-setup-arrangement-and-per-page-width-floor.md](../../decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md) (Proposed)
**Test Plan:** [13-set-up-in-two-columns-and-on-a-phone.test-plan.md](./13-set-up-in-two-columns-and-on-a-phone.test-plan.md)

## Summary

Set up (`/explorer/setup`) is the first page an owner opens inside a new brain, including on a phone. Today it wears both looks (Kilim, `data-skin="1"`, and Linen, `data-skin="2"`), yet it keeps a single stacked column of cards, draws a running step's progress as a thin track inside the card's text, places failures inside the card, and inherits the Explorer's 760 px minimum width floor. This story gives Set up the approved two-column arrangement with steps as bars, a progress fill across the running bar, failures under their step, packs outside a card, and a phone layout down to 320 px with no sideways scroll, while turning the 760 px floor into a rule individual Explorer pages can opt out of.

No word on the page is added or changed. No server route or request timing changes.

## Acceptance criteria

1. **Two columns.** On wide windows, the title, the intro sentence, and (when shown) the owner-only sentence stand in a left column. The steps and packs stand in a right column. Below 1300 px the left column stacks above the right.
2. **Steps as bars with a thread.** Primary steps (Firmware, Foundation) and knowledge packs render as bars in both looks without wrapping card borders. In Kilim the bars lean on the page ground; in Linen the right column is a single sheet and rows use the Linen bar and dashed outline shapes. A single thread runs through completed and running steps, drawn from the active look without changing `src/lib/threads.js` or `ui/src/skins/Loom.jsx`. Every step's state is also written in words inside the step.
3. **Progress fills the bar.** A running step shows its figure and phase sentence and fills its bar from the left in place of the thin track. One visually hidden `role="progressbar"` carries `aria-label`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, and `aria-valuetext`. Nothing animates or transitions.
4. **Failure under its step.** Any failure, installed-with-error alert, or lost-answer / unread-after alert stands directly under its step bar inside the same list item, never inside the step bar. Long server text wraps and never widens the page.
5. **Knowledge packs leave their card.** The packs heading and sentence stand on the page (or on Linen's right-column sheet). Each pack is a smaller step bar supporting waiting, ready, running, installed, and failed states. When no packs are offered, no packs section renders.
6. **Every existing state keeps a place.** Reading (waiting bars), read failed (full failure panel with details toggle), graph database starting (waiting with its two sentences and bars), graph already holds something (notice), setup not for this instance (notice), unconfigured source (waiting step note), part-done foundation (Finish installing), not owner (owner-only sentence in left column and disabled install buttons), installing, installed with error, lost answer or unread after install (Check again), failed step (Try again), and ready (Go to Home).
7. **Phone layout and per-page width floor.** `.explorer` keeps `min-width: 760px` by default so every other Explorer page stays unchanged. `.explorer:has([data-explorer-phone])` sets `min-width: 0`, and Set up sets `data-explorer-phone` on its root in every state. Set up draws down to 320 px with no sideways scroll at 320, 390, or 700 px. Under 700 px the page title is 28 px, section and step headings are 20 px, and buttons are at least 44 px tall.
8. **Top bar holds on a phone.** `BrainTopBar.jsx` markup does not change. Its narrow responsive rules in `kilim-brain.css` and `linen-brain.css` extend to `.explorer:has([data-explorer-phone])`, and Home, Connect, Settings, and Advanced do not change.
9. **No second row.** Set up continues to render without graph tabs, graph picker, or search.
10. **Words unchanged.** Every user-visible string comes from the existing `SETUP`, `WORDS.X33`, and `SHOW_DETAILS` entries. No word is added or modified.
11. **Keyboard focus and forced colors.** State transitions triggered from a step preserve focus on the step or its new alert panel instead of losing focus to `document.body`. In forced-colors mode, the decorative thread layer and Kilim clip-path mirror hide cleanly.

## Out of scope

- Every other Explorer page (frame, tabs, picker, search, trail, concepts list, page width).
- `BrainTopBar.jsx` markup and the appearance of Home, Connect, Settings, and Advanced.
- Server routes, operations, and `useSetup.js` fetch behavior.
- Adding or changing any sentence in `src/lib/explorerWords.js`.
