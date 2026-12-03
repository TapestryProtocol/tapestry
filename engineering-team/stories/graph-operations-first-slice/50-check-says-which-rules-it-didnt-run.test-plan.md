# Test Plan: Story 50 — what `rules check` didn't run

**Story:** `engineering-team/stories/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0050-check-says-which-rules-it-didnt-run.md`
**Date:** 2026-12-02

Stack-free. The whole catalog runs in a child process over a fake graph, as `check.test.js` does, and the pure parts are called in this process.

| Criterion | Tests |
|---|---|
| AC1 | **CR1** the whole graph: the ten rules not run, by number, each with why. **CR2** a call that names a rule: the other checkable rule is `not-asked`. **CR3** every page has them. **CR4** the pure part: `not-loaded`, a retired rule, a rule the book lacks, the order |
| AC2 | **CR1**, **CR2** false. **CR4** true when nothing is missing, false for what wasn't judged and for a book that couldn't be read. **CR5** a folder that can't be read, and a file that isn't JSON. **CR9** (from the review) an unjudged item, a rule file that failed to load and a list that couldn't be read, in the answer itself; and that it can be true |
| AC3 | `check.test.js`, `repair.test.js`, `word-types-check-and-repair.test.js`, `word-types-agent-through-cli.test.js` and `lifecycle/seed-firmware.test.js`, unchanged. `rules-agent-through-cli.test.js`, with CR8 added. **CR6** the book is the rulebook: every entry of `docs/GRAPH_RULES.md` that isn't retired |
| AC4 | **CR7** the schema, the description, the command, and the catalog's row. **CR8** an admin agent through the external CLI |

Not covered: a live instance. Nothing here reads the graph differently.
