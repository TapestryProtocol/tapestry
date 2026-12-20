# Intake has no path for a story that lands in an epic whose book has closed

**Id:** 2026-12-20-intake-misses-closed-book-epics
**Type:** meta
**Opened:** 2026-12-20 (`tapestry-explorer-read` #9, review)
**Status:** OPEN
**Done:** —

Step 4 of `engineering-team/workflows/0-intake.md` brackets every request with a book. It has four cases: the request joins an open book, it starts a PRD-backed book, it starts a book with no PRD, or it is a doc, typo or one-liner and needs no book. A bug fix to a shipped feature whose book has closed fits none of them. Story `tapestry-explorer-read` #9 (the Explorer's top bar) was such a story, filed in `tapestry-explorer-read`, whose book `tapestry-explorer-first-version` closed on 2026-12-13. With no path to follow, it went wrong in two ways, both caught at review:

- Its ADR and Deviations sent design-guide departures "to the book's close", which had already happened, so nothing would have carried them to the product team.
- The epic file kept "Done (all 8 stories…)" and did not list the new story. The epic can't simply be reopened, either: L2 (`scripts/harness-lint.sh`) fails any epic of a closed book that is not Done.

**Fix shape:** a fifth case under step 4. *Lands in an epic whose book is Closed* → no book. Add the story to the epic's list, with its Status kept `Done`. Anything the product team should learn goes in an OPEN.md row, the return edge for a closed book. Alternatively, the owner may choose to open a new small book for it. Mirror the rule in `workflows/5-review.md` § "Completion detection", where a closed book has nothing to offer.

**Pointer:** `engineering-team/reviews/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md` (findings 2 to 4); `ledger/2026-12-20-explorer-top-bar-departs-design-guide.md`.
