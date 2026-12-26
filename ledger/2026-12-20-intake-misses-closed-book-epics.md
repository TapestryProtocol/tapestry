# Intake has no path for a story that lands in an epic whose book has closed

**Id:** 2026-12-20-intake-misses-closed-book-epics
**Type:** meta
**Opened:** 2026-12-20 (`tapestry-explorer-read` #9, review)
**Status:** OPEN
**Done:** —

Step 4 of `engineering-team/workflows/0-intake.md` brackets every request with a book. It has four cases: the request joins an open book, it starts a PRD-backed book, it starts a book with no PRD, or it is a doc, typo or one-liner and needs no book. None of them says what to do when the story's own epic belongs to a book that has closed. Story `tapestry-explorer-read` #9 (the Explorer's top bar), a bug fix to a shipped feature, was such a story: its epic's book, `tapestry-explorer-first-version`, closed on 2026-12-13, while an open book of the same PRD, `tapestry-explorer-change-the-graph`, could have taken the story had it been filed in that book's epic. With no path to follow, it went wrong in two ways, both caught at review:

- Its ADR and Deviations sent design-guide departures "to the book's close", which had already happened, so nothing would have carried them to the product team.
- The epic file kept "Done (all 8 stories…)" and did not list the new story. The epic can't simply be reopened, either: L2 (`scripts/harness-lint.sh`) fails any epic of a closed book that is not Done.

**Fix shape:** a fifth case under step 4. *Lands in an epic whose book is Closed* → no book. Add the story to the epic's list, with its Status kept `Done`. Anything the product team should learn goes in an OPEN.md row, the return edge for a closed book. Or, when an open book realizes the same PRD, the story is filed in that book's epic, as story 9 could have been in `tapestry-explorer-change`, and that book's close carries what the product team should learn. Or the owner opens a new small book for it. The owner picks among the three. Mirror the rule in `workflows/5-review.md` § "Completion detection", where a closed book has nothing to offer.

**Seen from the close's side, 2026-12-20 (book `node-reduction-checklist`, audit § 7 F4).** The owner is building node reduction one step at a time, and this book was only the first step. L2 made the close retire epic `node-reduction`, though more of its stories are planned, and a later book can't list a retired epic. So the next step, whether a node is already reduced, will be exactly this row's case unless it opens a new epic in a new book. That is what the close recorded (epic file, audit § 6). The old epic's guardrails then have to be carried into the new epic file by hand. A fix here would serve features built step by step as well as bug fixes to shipped ones.

**Again from the close's side, 2026-12-26 (book `node-reduction-verdict`, audit § 7 F10).** Epic `node-reduction-verdict` was retired with a fourth story proposed and not planned. Its home is now that audit's § 6, and it needs a new epic.

**Pointer:** `engineering-team/reviews/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md` (non-blocking findings 2 and 3, and harness friction 1; round 2's finding 4); OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide`.
