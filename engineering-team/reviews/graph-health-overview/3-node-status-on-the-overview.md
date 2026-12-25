# Review: Story 3 — The Overview shows Node Status's results, and one line for all the checks

**Reviewer:** Claude (acting as Reviewer), with an independent reader who saw the diff, the story, the ADR and the plan, and not this review
**Date:** 2026-12-25
**Diff:** `git diff 14e07bc1f...HEAD`. Round 1 at `0d309d114`; round 2 with the small fixes and staging merged in

## Quality gates (run by reviewer, not trusted)

- `npm test`, on `c857e21d4`, with the round 2 fixes and staging: `20261225T045517Z-18424-3796 [overview-story-3-final] PASS, exit 0, 14737 passed, 0 failed, 665 skipped, 814/814 suites`
- Round 1, on `0d309d114`: `20261225T040226Z-26259-d6bb [overview-story-3] PASS, exit 0, 14716 passed, 0 failed, 665 skipped, 814/814 suites`
- `npm run test:playwright`: not applicable, no suite covers the Explorer's Health Audit
- In Chromium, on the built app over the owner's saved rows: every link opened its sub-tab with the matching count; reading, checking, stopped, failed and dark states; no overflow at 760 px; every request a GET. Every Explorer page is at least 760 px wide, so 390 px scrolls sideways as before.
- Lint, typecheck, build: not configured. `vite build` succeeds

## Spec adherence
- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] Files changed match the implementation notes. `useNodeStatus.js`, `useJsonSchemas.js`, `NodeStatus.jsx` and every server file are unchanged.
- [x] Layering respected: the marks, sentences and counts are `statusOf`'s and `auditOf`'s own.
- [x] No new dependencies.
- One small deviation, non-blocking 1.

## Concept-graph integrity
- [x] No concept definition changed; no firmware reinstall.

## Things tests can't catch
- [x] No secrets, debug logging or commented-out code.
- [x] Error paths: each mix of the two reads' states was traced. A retry clears the old answer first, and the overall line can't say "All 0 checks pass."
- [x] Races: either read may be retried while the other is out. A refused read sends no more.
- [x] Security: no new input, read or permission.

## Product-guide adherence
- [x] HA56 is the same in the code, the words file and the ADR.
- One bullet of the design guide is untrue: non-blocking 3.

## Findings

### Blocking
None.

### Non-blocking
1. **`ui/src/pages/explorer/HealthAuditOverview.jsx`, the overall line**: the status region first stands with "Checking…" already in it, and screen readers generally don't announce that. ADR Decision 4 says it is heard. `Status` in `Reading.jsx` waits one render for this reason. The JSON Schemas row still announces that it reads, and the result lands in a standing region. Suggested: hold the line's first text back a render too.
2. **`ui/src/pages/explorer/HealthAuditOverview.jsx`, the `statusOf` memo**: each answer of validation rebuilds and sorts every row. Timed in Node: 0.17 s in all for 3,253 words, 27 ms at most at a time; for 20,000 words, 7.9 s in all, spread over 200 answers. Node Status costs the same already. No instance is near that size. Suggested: a ledger row.
3. **`product-team/guides/tapestry-explorer-design-guide.md`, the Overview's fifth bullet**: "with no mark and no count" is untrue of Validation, which counts on while it runs and keeps its count after a stop, as AC4 and AC5 ask.
4. **Comments and words that name one user of two**: `useNodeStatus.js`'s header names Node Status alone, and X104's row in the words file doesn't name the overall line.
5. **`test/graph-health-overview.test.js`**: no test notices if the panel of a stopped validation, or of the JSON Schemas row, stops being an alert. OU16's line in the header claims a check that OU9 makes. The code is right in both.

### Harness friction
None.

## Round 2: the small fixes

The owner approved them after the verdict. The session that wrote them also made this re-check; the independent reader saw round 1 only.

| Finding | Now | Test |
|---|---|---|
| 1 | The line stands empty for a render, then says "Checking…". It draws `Status`, which takes its classes. | OU17 |
| 2 | Ledger row `2026-12-25-validation-recounts-every-row` | |
| 3 | The design guide says that Validation counts on and keeps its count. | |
| 4 | The header of `useNodeStatus.js` and X104's row name both users. | |
| 5 | OU7 and OU15 want the alert. OU16 wants no request after a refusal, and its header line says what it checks. | OU7, OU15, OU16 |

Each fix or guarded behavior was undone in turn, four in all, and a test failed each time.

**Not checked:** a real screen reader, and a live instance, since the change isn't deployed.

## Verdict

**PASS**

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done`, its criteria ticked, and its "Review:" link filled in.
- [x] Completion detection. This was the last bullet of the book's acceptance frame, so the book looks complete. The owner is offered its close.
