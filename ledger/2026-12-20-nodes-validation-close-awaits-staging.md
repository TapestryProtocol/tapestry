# The Nodes-tab validation book closed on its unmerged branch, with three checks owed at or after the merge

**Id:** 2026-12-20-nodes-validation-close-awaits-staging
**Type:** cleanup
**Opened:** 2026-12-20 (book close `tapestry-explorer-nodes-validation`)
**Status:** OPEN
**Done:** —

Story `tapestry-explorer-validation` #1 and the book's close are on `feat/explorer-nodes-validation`. That branch reaches `staging` as one pull request. The book closed before the pull request was opened, as `test-gate-speed` and `publish-switch` did (row `2026-12-03-book-close-before-merge-unwritten`). Until the merge, a session reading `staging` sees no book, no epic and no marks column.

At the close, the branch merged cleanly into `origin/staging` at `2082b537a` (`git merge-tree`, 2026-12-20). `docs/STACK.md`'s built-count line was unchanged on `staging` then. If another branch adds an operation first, whichever lands second recounts (`catalog-counts`).

Before or at the merge:
- **Light and Dark, by eye.** Do it wide and narrow, from a build served by a fake that reaches no instance, or on staging after the deploy. It covers:
  - "Check every word", including that it no longer dims while a check runs;
  - the progress line, the four choices, and "All"'s skeleton bar while its count reads;
  - the column;
  - the three strips, with X35 over X244 or X245 among them;
  - the held and failed states.

  Story criterion 5's last sentence asks for it. No review round could make it, because the Reviewer has no browser. (Audit § 7 F6.)

After the merge, each with the owner's yes:
- **Time "Check every word" on staging**, signed in (ADR `tapestry-explorer-validation/0001` Decision 8). Note that the mark views list words there with no label pressed, and that "All" stands with no count (audit § 6).
- **The check figures on david.tapestry.ninja** after its nightly roll, signed in. The story's figures are:
  - "All 29,708", "Passes 2,426", "Fails 610", "Could not be checked 0";
  - the first page with 24 passes and one fail;
  - "Fails 610" over 25 pages.

  The graph may have moved since 2026-12-19; read what differs before calling it a fault.

Then set this row DONE with the merge commit and the three results.

**Pointer:** `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md` § 5, § 6 and § 7; `engineering-team/reviews/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`, round 4, "Manual checks still open".
