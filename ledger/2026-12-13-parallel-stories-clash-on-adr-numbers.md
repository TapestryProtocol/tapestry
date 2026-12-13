# Stories of one epic built in parallel take the same ADR number, so the later one renumbers its ADR at merge time

**Id:** 2026-12-13-parallel-stories-clash-on-adr-numbers
**Type:** meta
**Opened:** 2026-12-13 (tapestry-explorer-connections #2, TapestryProtocol/tapestry#439)
**Status:** OPEN
**Done:** —

**What happened.** ADRs are numbered within their epic's folder, by the next free number at Architecture (`.claude/commands/design-architecture.md`, engineering-team/README.md § "Epic-scoped docs"). Stories 2, 4, 5 and 7 of `tapestry-explorer-connections` were built at the same time in separate sessions, and each took the next number its branch could see. Story 2's ADR was 0002 on its branch. Story 5's 0002 reached staging first, so the first merge of staging moved story 2's to 0004. Story 4's 0004 reached staging during story 2's review, so the second merge moved it again, to 0005.

**What it cost.** Each move meant renaming the ADR file and changing every citation in story 2's own files. The citations were in code comments, tests, the test plan, the review, the catalog and the skill. Each sweep also had to leave the other stories' citations of their own numbers alone, because the same string, `tapestry-explorer-connections/0004`, then named two ADRs. An escaped citation in a test's regex (`connections\/0004`) slipped past the first sweep and failed LK2. A reviewer found three citations in the review's earlier rounds left pointing at story 4's ADR. Each merge took a review round of its own.

**Fix shapes, not decided.**
- Reserve a story's ADR number when the story is promoted, in the epic file's story list. Two sessions could then never take the same number.
- Name ADRs by date and slug, as the ledger's rows are named since `ledger-row-identity` #1.
- Until one of these is chosen: before Architecture writes an ADR, fetch `origin/staging` and look for open PRs that add an ADR to the same folder, then take the next number after all of them.

**Pointer:** `engineering-team/decisions/tapestry-explorer-connections/0005-the-short-address-the-key-in-a-mangled-address-and-the-not-found-card.md` (Amendment 3, item 1); commits `f2a36fad4` and `fa4696a8f`; OPEN.md row 151 (the same class of collision, for ledger rows, closed by date and slug ids).
