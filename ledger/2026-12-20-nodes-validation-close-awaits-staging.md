# The Nodes-tab validation book closed on its unmerged branch, with three checks owed at or after the merge

**Id:** 2026-12-20-nodes-validation-close-awaits-staging
**Type:** cleanup
**Opened:** 2026-12-20 (book close `tapestry-explorer-nodes-validation`)
**Status:** DONE
**Done:** 2026-12-22. Merged into `staging` via TapestryProtocol/tapestry#527 (`57dbb69c2`) and into `main` via #530 (`09f6751e8`). All three checks are done (below). The time on the owner's instance missed its bound, which row `2026-12-22-check-every-word-slow-owner-instance` carries.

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

**Progress (2026-12-20):** two of the three checks are done. The figures on david.tapestry.ninja keep the row open. The details are in the story's Evidence.
- **The merge:** TapestryProtocol/tapestry#527 merged into staging as `57dbb69c2`, then reached production through #530, merged as `09f6751e8`.
- **Light and Dark, by eye:** done on staging, in both appearances. Covered:
  - checking, done, and the column;
  - every check failing, failing partway, and "Try again";
  - the Explorer's 760 px minimum width.

  It found one defect, from before this story: a pressed choice's skeleton bar can't be seen, so "All"'s bar never shows while its count reads. The pressed fill and `.explorer-bar` share `--surface-muted`. The fix is tapestry-explorer-read story 10.
- **Timed on staging:** 537 words, no label pressed. Every mark arrived in 1.36 s on the first press and 0.71 s warm, and "All" stood with no count. The first three `check-nodes` requests after the deploy took 570–718 ms, over the 500 ms bound; every later one took 225–301 ms.

**Closed (2026-12-22, UTC):** the figures were read on david.tapestry.ninja, signed in, once its nightly roll had brought this code.
- **They match, given one change to the graph.** "All 29,737", "Passes 2,429", "Fails 611" over 25 pages, "Could not be checked 0"; the first page with 24 passes and one fail.
- **The 29 extra nodes are one addition,** made about an hour before the reading: a set, "relationship types for reduction", and its three elements. That is 4 words, 4 change entries and 21 tag nodes. The three elements pass. The set fails, rightly: the Tapestry LMDB holds no Tapestry JSON for it.
- **"Check every word" took 9.5 s, then 9.1 s,** over the 4 s bound of ADR `tapestry-explorer-validation/0001` Decision 8.

**Pointer:** `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md` § 5, § 6 and § 7; `engineering-team/reviews/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`, round 4, "Manual checks still open".
