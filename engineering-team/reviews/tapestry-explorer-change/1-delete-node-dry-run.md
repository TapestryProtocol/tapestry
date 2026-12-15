# Review: Story 1 — `delete-node` says first what a delete would take: `dryRun`

**Reviewer:** Claude (acting as Reviewer), with an independent read-only check by a second Claude agent given the diff, story, ADR and test plan and not the implementer's account
**Date:** 2026-12-14
**Diff:** `git diff 2b2b1d3cd...HEAD` (implementation commit 59209ed10)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`: run `20261214T205958Z-11383-1bf5` on 59209ed1: FAIL, exit 1, 12615 passed, 4 failed, 670 skipped, 697/697 suites; failed: harness-lint, router-stream-limit-on-connect. harness-lint's one violation was L1 on this review itself, then uncommitted (PASS beside a story still Approved); this commit sets the story Done, and `bash scripts/harness-lint.sh` then reports 0 violations. router-stream-limit-on-connect's P1 to P3 fail on macOS: the strfry patch script's `sed -i` takes the next argument as BSD sed's backup suffix (`invalid command code f`). The diff touches nothing under `patches/`, `docker/` or `scripts/`; the suite runs on Linux in CI.
- [x] `node test/operations/graph/delete-node-dry-run.test.js`: 13 of 13. `node test/operations/graph/delete-node.test.js`: 40 of 40. `node test/operations/graph/delete-node-agent-through-cli.test.js`: 1 of 1.
- [ ] `npm run test:playwright`: not applicable; no screen changes.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test: AC1 DR1, DR3, DR8; AC2 DR2; AC3 DR4, DR0; AC4 DR5, DR6, DR7; AC5 DR9 and DN0 to DN39; AC6 DR10, DR11, DR12, DN13.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story. The real call's answer gains `reasons: []` (AC5 says so); nothing else on the real path changes.

## ADR adherence
- [x] Files changed match the ADR's implementation notes: `delete-node.js`, the catalog's §2 row, SKILL.md; the CLI needed no change (DR12). The fake graph needed no change: it already ran the new `D2` (DR0 passed before the code).
- [x] Decision 1: `dryRun` declared word for word; no `withLinks`; `repeatKey` stays `['node']`.
- [x] Decision 2: both `S.lockNode` calls sit behind `!dryRun`; on a dry run every graph call is a `tx.read`; `blocked` is answered where the real call refuses `holds-elements`, before the header locks and the cap check; `too-many-relationships` still refuses on both counts; both dry answers return `changes: []`, so `write.js` records no entry.
- [x] Decision 3: one reason with `_removal.js`'s six fields, `code` and `kind` declared by `delete-node` itself, `nodes` from `R.nodeOf` over the new `R.nodeColumns('m')`. The message adds ", the first five by tapestryKey" before the colon when more than five nodes are below, as the refusal words it; the ADR's template shows the colon form alone. Within the decision's "as the refusal names them".
- [x] Decision 4: the note's letter, cache and entry sentences are step 9's, in "would" form.
- [x] Decision 5: outcome enum of four, `reasons` required, descriptions updated.
- [x] Decision 6: without `dryRun`, unchanged but for `reasons: []`.
- [x] Layering: the change stays inside the declaration; no new module.
- [x] No new dependencies.

## Concept-graph integrity
- [x] Handles: no handle forms touched.
- [x] Firmware reinstall: not needed; no concept definitions changed.
- [x] No BIBLE.md or firmware JSON reads added.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging or `console.log`.
- [x] No commented-out code.
- [x] Error paths: a dry run is refused every identity refusal as the delete is (DR5, DR6, DR7); `dryRun` of the wrong type is refused `invalid-input` (DR10).
- [x] Concurrency: a dry run takes no lock by design, so it may read a node another transaction is deleting; it answers either `would-delete` or the absence, and either is right for a preview. The confirm card's real call still locks and checks again.
- [x] Security: the input is a declared boolean, checked by the operations module; no new Cypher is built from input.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] No screen copy in this story; the confirm card's copy is A12.1's (PR #465) and A12.5's.

## Findings

### Blocking
None.

### Non-blocking
The independent check raised nine; each was taken up before this review committed, in 59209ed10:
1. **delete-node.js, `blockedOf`**: the message had an extra clause ("by a class-thread link from it"). Dropped; the message now reads as Decision 3, with the refusal's "first five by tapestryKey" where more than five are below.
2. **delete-node.js, `wouldDelete`**: the letter and cache sentences were shortened from step 9's. Now step 9's, in "would" form, the re-import clause, the JSON page and `GET /api/tapestry-key/<key>` included.
3. **delete-node.js, step 9**: worked out `letterRemains` and `cacheRemains` inline beside the new `remainsOf`. Step 9 now uses it; its dead `!!n` guard is gone; the first-five naming is one helper, `firstFive`, used by the refusal and the reason.
4. **delete-node.js, `blockedOf`**: `n` held the count and `n0` the node, where the rest of the file uses `n` for the node. Renamed `total` and `node`.
5. **DR3**: checked for no write on the `would-delete` run only. It now checks the first three dry runs of DRY too, `blocked` among them. DR8 could not catch a lock there, since a lock sets a property and clears it.
6. **DR2**: now asserts the dry run's `letterRemains` and `cacheRemains` are the delete's.
7. **Test plan**: more than 10,000 nodes below (count 10,001, "More than 10,000") has no test; named under "Not covered" with the reason.
8. **SKILL.md and the description**: said each tag is listed, where the answer counts tags and shows each through `relationships[].tag`. Reworded: "each relationship that would go, its tags' included, and how many tags".
9. **Prose scan**: run on the doc lines and the test plan's new sections with the `llm-tic-taxonomy` scanner; two hits fixed ("exactly", "carries"), the rest literal (code, schema, ADR names).

### Harness friction
1. The worktree had no `node_modules`; `npm ci` was needed before any suite ran. A fresh `git worktree add` always will; worth a line in the harness README's worktree notes.

## Verdict

**PASS.**

The book (`audits/tapestry-explorer-change-the-graph/book.md`) is not complete: A12's other stories (A12.3 onward) are still to come, so no close is offered. The epic stays open.
