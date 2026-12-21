# CI's first run of list-elements-lock-reasons failed LR3: one harness run of the oracle's list-element-moves calls passed the harness's 100-second limit

**Id:** 2026-12-20-lock-reasons-ci-harness-timeout
**Type:** bug
**Opened:** 2026-12-20 (PR #534, story concept-sets-workspace #2, CI run 50695137032)
**Status:** DONE
**Done:** 2026-12-20 (#534, the parts sized by cost)

PR #534's first CI run failed `stack-free-part (5)` on one test: `test/operations/graph/list-elements-lock-reasons.test.js` LR3, "request o-lm-0 never ran". The suite took 261 s there, against 115 s locally beside five other suites.

The cause was the suite, not the code. MAIN sent its read-only requests to the harness in parts of 80. One part held 65 of the oracle's `list-element-moves` calls, each about 0.8 s on the suite's graph against 0.05 s for a dry run, so that part took 52 s locally and passed the harness's 100-second limit on CI's slower runner. The message named no error, because a request in no part was looked up in the last part, which hadn't stopped.

Fix, at its root, in #534: parts are sized by cost (a `list-element-moves` call counts as 16, a part holds at most 160), so the longest takes 9 s locally. A request no part answered names each part that stopped, and why. No assertion changed. Per OPERATIONS.md §15, the failed run was not run again; the fix's own CI run is the verdict.

**Pointer:** `engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.test-plan.md` § Changed after Test Design
