# The Node reduction book closed on its unmerged branch, with hand merges and checks owed at or after the merge

**Id:** 2026-12-21-node-reduction-close-awaits-staging
**Type:** cleanup
**Opened:** 2026-12-20 (book close `node-reduction-checklist`)
**Status:** DONE
**Done:** 2026-12-21. Merged into `staging` via TapestryProtocol/tapestry#546 (`5a3e8f4e6`) and into `main` via #550 (`e1ced147a`). The look by eye and the live check were done on staging (below).

Story `node-reduction` #1 and the book's close are on `feat/explorer-node-reduction-tab`. That branch reaches `staging` as one pull request. At the close the branch was on this machine only, not pushed, with no pull request, because the owner said no staging yet. The book closed first, as `test-gate-speed`, `publish-switch` and `tapestry-explorer-nodes-validation` did (row `2026-12-03-book-close-before-merge-unwritten`). Until the merge, a session reading `staging` sees no book, no epic and no checklist.

**At the merge.** Merge `origin/staging` into the branch before opening the pull request. A trial merge on 2026-12-20 (`git merge-tree`, `origin/staging` at `05252d941`, 58 commits ahead) found the following.
- **Three conflicts. Keep both sides in each:**
  - `docs/GRAPH_OPERATIONS_CATALOG.md`'s "Graph reads (45)" line: staging added `concept-integration`, this branch `check-reduction-readiness`.
  - `product-team/guides/tapestry-explorer-design-words.md`'s table of string families: this branch's X row ("X1 to X268, X270 to X282") sits beside staging's CH row (CH400 and on).
  - `ui/vite.config.js`'s `commonjsOptions.include` line: staging added `explorerHeadersPicture`, this branch `explorerReduction`.
- **Two counts that git keeps wrong without a conflict:**
  - **The catalog's "At a glance" heading** reads "(109 operations)" on both sides. After the merge it must read **110 operations** and **Graph reads (46)**, with both names in the list. `catalog-counts` CC1 and CC5 catch a total raised only once.
  - **`docs/STACK.md:32`**. This branch never updated it, and it still reads "89 operations are built: graph 71 … plans 108". Staging's reads "90 … graph 72 … plans 109", and the merge takes that silently. After the merge it must read **91 operations are built, graph 73**, and **plans 110**. No suite checks this line (row `2026-12-13-stack-md-built-count-unchecked`).
- **`explorer.css` auto-merges.** Staging grew it by 188 lines. In the trial merge its braces balance (752 and 752). After the real merge, count them again, rebuild the UI, and look for new `:is(` nesting (row `2026-12-13-merge-resolution-broke-staging-css`).
- **No id collides.** Staging's word ids stop at X268 and its guide at 5.21, so X270 to X282 and 5.22 stand as they are.
- **Run the scoped gate again on the merged tree,** through the safe wrapper. Include:
  - the story's three suites;
  - `catalog-counts`, `help-matches-answers` (HM23), `tapestry-explorer-wiring`, and the two Advanced suites;
  - every suite that reads a file the merge changed.

  Eight suites need a `node_modules` in the worktree, and `mcp-server` needs `clients/mcp/node_modules` (row `2026-11-16-route-walk-needs-node-modules`).
- **CI's run on the pull request is the first full gate** for this book. `npm test` never ran on this Mac, and the worktree has no gate record (audit § 5). Read CI's result before merging.

**Before or at the merge: Light and Dark, by eye.** Nobody has seen the tab yet. The local instance runs its own built image, not this branch, and the Reviewer has no browser (audit § 7 F7). Do it wide and narrow, from a build served by a fake that reaches no instance, or on staging after the deploy. It covers:
- "Checking…" with its bars;
- the checklist with each mark: "Passes", "Fails", "Could not be checked";
- a failing row's "Show details" fold, closed and open;
- row 3's fold of its own checks;
- the property tree rows;
- "Check again", and how it looks while disabled;
- the failure panel, the not-found card, and "No JSON Schema has a validation thread to this node."

**After the deploy, with the owner's yes:** open the tab on a word on staging, or on david.tapestry.ninja after its nightly roll, signed in as the owner or an admin. Check two things:
- The entries match that word's card "Validation nodes".
- Row 3 finds a JSON Schema node of its own on each entry. The Architect checked that `json-schema`'s header has one only on the local instance (ADR Constraints).

The graph may differ from the fakes, so read what differs before calling it a fault.

Then set this row DONE with the merge commit and what the look and the live check showed.

**Pointer:** `engineering-team/audits/node-reduction-checklist/audit.md` § 4, § 5 and § 6; `engineering-team/reviews/done/node-reduction/1-readiness-checklist.md`, non-blocking finding 1.

**Progress, 2026-12-21.** The branch reached `staging` via TapestryProtocol/tapestry#546, merge commit `5a3e8f4e6`, deployed by run 50724384295 in 1 min 34 s.
- **At the merge,** everything above was done:
  - the three conflicts kept both sides;
  - the catalog reads 110 operations and Graph reads (46);
  - `docs/STACK.md` reads 91 built, graph 73, plans 110;
  - `explorer.css` has 752 opening and 752 closing braces, the UI build passed, and `:is(` was unchanged.
- **The scoped gate on the merged tree,** 646 suites through the safe wrapper: 9,951 passed. A further 95 suites that run only when called gave 2,039 passed. Only the two suites that always fail on macOS failed.
- **CI's first full gate** failed on one check, in a suite this branch doesn't touch: `concept-integration`'s CI17g, a 1 s timing budget, under load. That check's fix, TapestryProtocol/tapestry#545, landed on `staging` 17 minutes before #546 merged, after #546's head had merged `staging`; so the merged tree carries the fix (row `2026-12-21-ci17g-wall-clock-bound-flake`). It was not run again. `stack-free` is advisory on `staging`, and the owner chose to merge.
- **The smoke test** passed all five tiers. Staging's served API docs list the new read, a signed-out call answers 401, and the bundle carries the new words without X269.
- **Seen in Chrome on staging, Dark, at desktop width,** on "JSON schema for the concept of dogs" (`a09bb14f-fc34-422b-8a0b-1b24940ff642`):
  - The first row "Fails" ("It fails 1 of its 3 JSON Schemas").
  - The three entries are json schema, validation tool and word, the same nodes and order the Stored JSON tab checks.
  - Row 3 found JSON Schema nodes of its own on every entry.
  - Both folds opened, and "Check again" ran again.
  - The console showed no errors, and the two neighbouring tabs still render.
  - The disagreement of the owner's answer 8 shows here. The Stored JSON tab reads the json tag and fails the node against word's JSON Schema ("graphContext is missing"). This tab reads Tapestry JSON and passes it.

**Still owed before DONE:**
- Light, and a narrow width.
- "Checking…" with its bars, and "Check again" while disabled.
- The failure panel, the not-found card, and "No JSON Schema has a validation thread to this node."
- The tab on david.tapestry.ninja after its nightly roll.

**On production, 2026-12-21.** The story reached `main` through TapestryProtocol/tapestry#550, at 04:42 UTC as `e1ced147a`, with every required check green. The production deploy ran in 1 min 47 s, and the smoke test passed. The tab shows the same marks on production's "JSON schema for the concept of dogs" as on staging's. The look by eye and the david.tapestry.ninja check above are still owed. The story's Evidence section has the details.

**Look by eye and live check, 2026-12-21 (staging, Chrome, signed in).** Everything owed above is done, on "JSON schema for the concept of dogs" (`a09bb14f-fc34-422b-8a0b-1b24940ff642`). The live check ran on staging, which this row allows in place of david.tapestry.ninja.
- **Light and Dark, wide (1809 px) and at the Explorer's 760 px minimum.** Every item read clearly in both appearances, and at 760 px nothing overflows sideways:
  - the checklist with all three marks;
  - both kinds of "Show details" fold, closed and open (a failing "This node fits it", and row 3's own checks);
  - the property tree rows;
  - "Check again".

  The narrow width was a same-origin 760 px frame of the page, since the window couldn't be resized.
- **The other states, inside that frame.** Only the tab's own read was held or answered in the page; nothing reached the instance but ordinary reads. Each state read clearly in both appearances:
  - "Checking…" with its bars, and "Check again" greyed out and disabled;
  - the failure panel ("The Explorer could not read this node."), whose "Try again" read again;
  - "No JSON Schema has a validation thread to this node.";
  - the not-found card.
- **The live check.**
  - The tab's three entries are the word card "Validation nodes" entries, in the same order, with the same verdicts: json schema fails ("The field jsonSchema.definitions is missing."), validation tool and word pass.
  - Row 3 found JSON Schema nodes of its own on each entry: json schema and validation tool pass, and word fails 1 of its 3.
- **Two observations, neither a defect against the ADR:**
  - With no JSON Schema, X274 shows twice: as the first row's reason (cause `no-schemas`), and again under the heading. This is as the ADR and `rowsOf` specify, but it reads as repetition. Whether to keep one is the owner's call, at the next step.
  - "Show details" sits 8 px right of the reason above it. That is the shared `.explorer-text-control` padding, and the not-found card's "Search the whole graph" shows the same indent, so it isn't this story's.

The appearance choice was set back to the owner's "dark".

