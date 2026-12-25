# Three list pages are to show the reason when a firmware lock refuses a write

**Id:** 2026-12-24-list-pages-show-refusal-reasons
**Type:** feature
**Opened:** 2026-12-24 (PR #633)
**Status:** OPEN
**Done:** —

When a firmware lock refuses a write, the server answers 409 with a `code` and the reason in `error`. `DListItemNeo4j`, `DListRatings` and `DListItemRatings` are to show that reason beside the button that was pressed, as `DListOverview` does after a full import.

The fix: each page reads `error` from the answer and shows it, with a test for a refused write on each page in `test/firmware-refusal-pages.test.js`.

**Pointer:** `ui/src/pages/events/DListItemNeo4j.jsx`, `ui/src/pages/events/DListItemRatings.jsx` and `ui/src/pages/lists/DListRatings.jsx`; `engineering-team/decisions/firmware-safety-switch/0006-internal-install-mark-and-write-routes.md`
