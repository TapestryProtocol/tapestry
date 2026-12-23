# Nothing in the harness asks how a page shows a name longer than its space, and an Explorer page closed 15 review rounds with set tags that print over each other

**Id:** 2026-12-22-long-names-left-out-of-checks
**Type:** meta
**Opened:** 2026-12-22 (book close `concept-sets-workspace`, retro F1)
**Status:** OPEN
**Done:** —

**What was seen.** Stories 3, 4 and 5 of `concept-sets-workspace` had 15 review rounds between them, with browser checks at several widths, on stand-in reads or on a scratch stack seeded for the story. The seeds covered the graph's shapes: nested sets, a set with two parents, a loop, and 2,929 elements in 269 sets.
- No round records a set name longer than its tag. The book's close opened the page on david.tapestry.ninja, and on one ordinary concept long set names spilled out of their tags on 36 of 55 rows (row `2026-12-22-sets-long-tag-names-overlap`, fixed by story 6 before the close).
- Story 6 showed that one long name isn't enough. Its round 1 found the buttons out of place with a long-named set selected. Its round 2 found them past the row's left edge with a long name that has no space or hyphen, which round 1's name, with hyphens, had hidden.
- Long names were tried twice elsewhere, and each time showed a fault: in the Table view's name cell (story 3, round 1, non-blocking 3) and in the drag line (story 5, round 1, non-blocking 1, now pinned by WD17).

**Why it matters.** Text length is a dimension of the data, as size and shape are. No harness document asks for it. The design guide had no rule for a long name in a tag either, so neither the ADR nor a test could have pinned one.

**Fix shapes, not decided:**
- **(a)** The test-plan template asks, for a story that changes a screen: what does each name on it do when it is longer than its space? Then the seeds hold a long name with spaces, and one with no space or hyphen.
- **(b)** The Reviewer's browser check includes one read-only look at an instance with real data before the build PR, where one can be reached.
- **(c)** The product team's Experience Design phase gives each new component a rule for text longer than its space.

Each touches harness-definition paths, so whichever is picked owes a CHANGELOG row.

**Ports to Direction mode:** yes, (a) and (c) as they stand. (b) only where the book's frame allows a look at that instance.

Related: `2026-12-21-ui-close-unseen-in-browser`, where the page was not looked at in a browser at all.

**Pointer:** `engineering-team/audits/concept-sets-workspace/audit.md` § 7 F1
