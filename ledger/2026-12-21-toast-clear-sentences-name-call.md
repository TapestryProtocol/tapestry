# Three sentences still say the change's call clears the Explorer's toast, though a delete press now clears it itself

**Id:** 2026-12-21-toast-clear-sentences-name-call
**Type:** docs
**Opened:** 2026-12-21 (Loom A12.15.c, story firmware-safety-switch #3, review round 13, finding 42)
**Status:** OPEN
**Done:** —

**What was seen.** Story 3 (review round 12, finding 35) made a delete press take the toast away itself, at the press, and made the delete hook's and the Sets tab's dry-run calls `keepToast`, so a toast shown while the press waits stays. The behaviour is right, and `useChange.js`'s comment explains the second use of `keepToast`. Three sentences still name the call:
- `ui/src/pages/explorer/ToastContext.jsx`, header: the toast goes "when the next change starts (useChange clears it)". A live comment.
- `engineering-team/decisions/tapestry-explorer-change/0007-delete-a-node.md`, Decision 8: "The press's dry run and the delete clear it, as every change does." The press still clears it in the same click; its call now keeps it. Not a contradiction, but no longer exact.
- The story 3 test plan's round 12 section: "Each delete's dry-run call is made with `keepToast`". The delete hook's and the Sets tab's are; a property's is not (`ConfirmPropertyDelete.jsx`), and needs no wait, since each property card sends its own as it opens.

**Fix shape:** ToastContext reads "(useChange clears it, or the control that starts it)"; a dated note under ADR 0007 Decision 8, like story 7's notes; the plan's sentence names the delete hook's and the Sets tab's calls. Docs and a comment only.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`, round 13, finding 42.
