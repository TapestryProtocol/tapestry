# Review of Story 10, a new brain on firmware v2

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-28
**Diff:** `git diff 69c455a08..2e35a983a`
**Story:** `engineering-team/stories/brains-launcher/10-a-new-brain-on-firmware-v2.md`
**Test plan:** `engineering-team/stories/brains-launcher/10-a-new-brain-on-firmware-v2.test-plan.md`
**ADR:** none. The firmware is one of the choices in `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`

## Verdict

**PASS**. An existing brain stays on v1 with its data and restarts once, at its next update. The app reads what a v2 brain is given.

One condition stays: the full gate in CI passes on the pull request.

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] `node --test "deploy/launcher/test/*.test.js"`: 272 passed, 0 failed.
- [x] `node test/operations/lifecycle/setup-files.test.js`: 7 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] `test/brains-launcher-repo.test.js` and `test/read-access-switch.test.js`: not run by the reviewer.
- [ ] `integration.sh`: not run. It needs Docker.

## Acceptance criteria

| Criterion | State |
|---|---|
| AC-1 the config names it | Met. A bad value is refused by its key, and a failed reload keeps the last good settings |
| AC-2 a brain takes it when its data starts empty | Met. One place sets it, after the old data is deleted |
| AC-3 the files follow the record | Met. The app reads v1 with four empty addresses as it reads none of them set |
| AC-4 a hand edit is replaced | Met. The single restart is by reading, since no test starts a container |
| AC-5 the launch says what is true | Met by its test. The time a v2 launch takes was not measured |
| AC-6 the list shows it | Met |

## What was tried

- A config with seven wefts, one of which the app does not carry, and no packs or texts. The launcher took it, and the app's own reader gave back all seven in order.
- The readiness check with an empty graph: ready on v2, not ready on v1.
- 27 kinds of value on each of the four address settings. Each was refused by its key or stayed on its own line of `.env`.
- The new tests against the code before the change. All 14, and the changed template test, fail there. Their names match the plan.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Should fix | The runbook says that the launcher does not start with a wrong key. It should also say that brains stop answering while the launcher is down. `deploy/RUNBOOK.md:228` |
| 2 | Should fix | The runbook should say not to go back to an earlier launcher while there is a v2 brain. An earlier one doesn't know the setting and would start that brain as v1 at its next update. `deploy/RUNBOOK.md:228` |
| 3 | Should fix | No test fails when the comparison with `.env` stops reading a record without a firmware as v1. Each update would then print a notice that isn't true. A second update in the existing test would catch it. `deploy/launcher/backends/compose.js:126` |
| 4 | Note | No test holds that the firmware is set after the old data is deleted. `deploy/launcher/lib/brains.js:145` |
| 5 | Note | The address check lets control characters through. They stay on their line, and refusing them would be tidier. `deploy/launcher/lib/config.js:32` |
| 6 | Note | A reload that clears the addresses while a v2 launch is starting can leave that brain without them. The next update with addresses mends it |
| 7 | Note | A weft added to `setupWefts` later sends an installed v2 brain back to its Set up page until the owner installs it |
| 8 | Note | A restore of a v2 brain says that it waits for firmware. It waits for Neo4j only. `deploy/launcher/backends/compose.js:180` |

## Breaks tried

16 changes were made to the code, one at a time, and run against five launcher test files. The tests caught 14. The two that passed are findings 3 and 4.

## Not checked

- A host, Docker, compose, and a v2 brain set up from its page.
- The launcher's page in a browser.
- CI on the pull request.

## In the same commit

- [ ] The story's `**Status:**` and `Review:` line are set. The `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.

## After the review

Written by the author's side, not by a reviewer.

- The commits were replayed onto `3fe7c8f1e` after the review, with no change to their content. The reviewed head is `d0dbc2f53` there.
- The two findings on `deploy/RUNBOOK.md` are made at `2afbb6e21`, as one sentence each in the row "Make new brains on firmware v2". No separate reviewer read that commit. Run on it: all launcher suites and `scripts/harness-lint.sh`.
- The finding on a test for a second update of a record with no firmware goes to a later change.
- The story's `**Status:**` and `Review:` line are set in the commit that adds this file.
