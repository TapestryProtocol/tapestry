# Review: Story 1 — The whole graph's Node Reduction

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-26
**Diff:** `git diff origin/staging...HEAD` (commit ca6477920)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test` — pass: `20261226T040314Z-19529-62f4 [node-reduction-1b] started 2026-12-26T04:03:14.263Z on ca647792 — PASS, exit 0, 15148 passed, 0 failed, 657 skipped, 846/846 suites`. The run before it, on 7b613f3d, failed `tapestry-explorer-picker-pointed-bar` PP3 and PP4: that suite's stylesheet reader can't read a space inside `:is()`. ca6477920 writes the selector out, and the page is pixel for pixel the same.
- [ ] `npm run test:playwright` — not run. The built page was driven in Chromium instead, over stand-in answers made from the owner's real rows.
- [x] `scripts/harness-lint.sh` — clean.
- [x] `vite build` — passes.

## Spec adherence
- [x] Every acceptance criterion has a passing test, as the plan's coverage map says. AC9 is a timing, measured below.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

**On the owner's instance, read-only, with the finished code** (the ADR asks for this at review):

- **AC2.** All 3,253 words have the state that `check-reduction-readiness` gave on 2026-12-25. For 41 words (the reduced one, and a random 8 ready, 24 not ready and 8 parts) today's live one-word answer gives the same entry in full: state, part, Atoms, and every reason with its names.
- **AC9.** 10.2 s for all, in 33 requests, three at once: median 0.9 s, slowest 1.2 s. The limit is 30 s. The operation ran in a container over the instance's graph, so its time on the instance is still to be seen.
- **AC1, AC3.** 1 reduced, 48 ready, 1,696 not ready, 1,508 parts, and the story's table of reasons, number for number.

## ADR adherence
- [x] Files changed match the ADR's implementation notes.
- [x] Layering respected: one copy of the rules, in `_readiness.js`. Its default facts send the statements it sent before, in the same order, and the `create-atoms` and `describe-atoms` suites pass with no change to them.
- [x] No new dependencies.

## Concept-graph integrity
- [x] No handle is hardcoded; no concept definition changed, so no firmware reinstall.

## Things tests can't catch
- [x] No secrets, debug logging or commented-out code.
- [x] Error paths: a failed first read, a failed batch, a 401 or 403, and leaving the page midway.
- [x] Concurrency: three requests at once, each answer added to what has arrived; nothing lands after the page is left.
- [x] Security: owner and admins only; 1 to 100 keys, passed as parameters; it opens no write transaction.
- [x] By eye beside the mockup: light and dark, 1360 and 760 px. Below 760 px the page scrolls sideways, as every Explorer page does (`explorer.css:10`).

## House rules check
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking
None.

### Non-blocking
1. **src/lib/explorerNodeReduction.js:68** — a word deleted between the list and the check reads "The Explorer can't check it", with the note "It has no tapestryKey that the check can use.", which isn't its reason. It takes a deletion within seconds, and reloading mends it. No change asked.
2. **src/operations/catalog/graph/_readinessFacts.js:99** — Atoms are read word by word, as the ADR accepts. Join those reads before several hundred words are reduced.
3. **Staging has moved on,** by tests and book records alone. It merges with no conflict.

### Harness friction
None.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed; the result is in the chat.
