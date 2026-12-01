# owner-assistant #8's linked /setup row: two mutants the render suite can't kill, and a stylesheet comment now half true

**Id:** 2026-12-01-setup-ask-link-soft-spots
**Type:** cleanup
**Opened:** 2026-12-01 (owner-assistant #8 review, findings 1 and 3)
**Status:** OPEN
**Done:** —

The review passed and found these, neither blocking:
- **Two mutants survive** `test/owner-assistant-setup-ask-link.test.js`. The shipped code has neither fault.
  - An `aria-label` on step 1's link would drop "Done: " from what a screen reader says.
  - `tabIndex={-1}` would take the row out of keyboard reach.

  The render harness computes neither. Fix shape: W1 and W2 assert that the link carries no `aria-label`, `aria-labelledby` or `tabIndex`.
- **`ui/src/styles.css:8793`** says "A done step is not a link". That stays true of rows carrying `is-done`, but the linked done row leaves that class off. A future rule on `.bs-setup-step.is-done` would miss it. `Index.jsx`'s `DoneStep` comment records why. Before rewording the comment, check that a comment-only edit keeps the appearance suites green (OPEN.md row `2026-12-01-appearance-suites-freeze-stylesheet`).

**Pointer:** `engineering-team/reviews/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.md` findings 1 and 3; `ui/src/pages/setup/Index.jsx` (`DoneStep`).
