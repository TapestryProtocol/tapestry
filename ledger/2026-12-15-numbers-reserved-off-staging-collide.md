# Story, ADR and words numbers reserved on unmerged branches collide with work merged first

**Id:** 2026-12-15-numbers-reserved-off-staging-collide
**Type:** meta
**Opened:** 2026-12-15 (tapestry-explorer-change: three clashes in one day)
**Status:** OPEN
**Done:** —

In the `tapestry-explorer-change` epic, numbers were reserved for in-flight stories on their own branches and in a Loom memo. A parallel line of work took the next number after what staging held, three times in one day: relationships took story 8 / ADR 0008, sets took 9 / 0009 and words CH159–CH160, and move-an-element took 10 / 0010. Each clash cost a renumber, a fresh staging merge and, once, a duplicate words key that git merged with no conflict (two `CH160:` keys; JavaScript keeps the later one). Canvas board numbers clashed the same way.

The fix shape, for the owner: claim story, ADR, words and board numbers on staging first, for example a one-line reservation in the epic file merged straight to staging before a branch uses the number; and a lint check (`scripts/harness-lint.sh`) that fails on a duplicate words id or a duplicate key in `src/lib/explorerWords.js`.

**Pointer:** Loom A12 memos 201, 211, 216 and 217; `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md`, harness friction 1.
