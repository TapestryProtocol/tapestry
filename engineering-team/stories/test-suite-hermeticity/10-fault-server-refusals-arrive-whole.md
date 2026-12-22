# Story 10: The file suite's fault server reads a refused upload before it closes, so CF6's 403 always arrives

**Status:** Done
**Created:** 2026-12-22
**Type:** Bug

## Background

CF6 is one case in the external CLI's file suite (`test/operations/cli-files-agent-through-cli.test.js`), from story `graph-operations-first-slice` #130. Among other things it checks that an owner-only refusal stays readable. Its last step sends a 128 KiB + 37 byte file to the suite's fault server in mode `forbidden-403`. It expects exit 1, with the 403 JSON on stdout.

**Sometimes the 403 never reaches the CLI.** The CLI then exits 3 with "the instance closed the connection while the file was being sent … its answer, if it gave one, was lost". Ledger row `2026-12-22-cf6-refusal-lost-to-reset` has the evidence. In short:
- **The fault server refuses differently from the instance.** In mode `forbidden-403` it answers at once and closes the connection, while the CLI is still sending. Closing a connection that still has unread bytes makes the kernel reset it, and the reset can throw away the 403 before the CLI reads it.
- **The instance doesn't do this.** Story `graph-operations-first-slice` #131 (ADR 0131) fixed the same race in the instance. When the instance refuses an upload, it keeps reading the body, up to 8 MiB and 2 seconds, before it closes, so its answer arrives cleanly. The fault server wasn't changed to match. CF10's 415 and 413 modes, and the upload `redirect` mode CF12 uses, close the same way.
- **So CF6 is testing the CLI against something no instance does.** The CLI behaves as designed, and its message says the answer may have been lost.
- **Measured with the review's probe,** which sends only this upload, 100 times a block, with the real CLI:
  - Linux, Node 22: 47 of 300 lost before story #9, 22 of 300 after (the review of story #9).
  - This Mac, Node 22: 60 and 77 of 300, before and after #9 (`tmp/cf18-probe/round2/cf6-mac-compare.out`). On 2026-12-22 for this story: 0 of 100 on Node 22, 10 of 100 on Node 24, and 2 of 100 on Node 26.
  - CF6 also failed in whole-suite runs on 2026-12-22: 2 of 4 on this Mac and 1 of 3 in a Linux container (the ledger row). No CI run is known to have failed on it.
- **Story #9 neither causes nor cures it.** The rate moved in opposite directions on the two machines after #9's change to the CLI.

This is the opposite kind of flake from #9 and NP11b (#8). There the flaw was in the CLI. Here the CLI is right, and the test's stand-in for an instance is wrong.

**Who it hurts:**
- **Everyone whose pull request runs the gate.** A red CF6 says nothing about their change.
- **The owner.** OPERATIONS.md §15 forbids running a failed check again, so each hit costs the owner a decision.
- **Anyone relying on the file suite.** A fault server that behaves unlike any instance means CF6, CF10 and CF12 test the CLI against conditions it will never meet, and can miss the ones it will.

## User-facing description

As anyone whose pull request runs the gate, I want CF6 to fail only when the CLI really loses a refusal, not when the fault server cuts the connection under it.

As a maintainer of the file suite, I want the fault server to refuse an upload the way an instance does. That way CF6, CF10 and CF12 test the CLI against what it will actually meet.

## Acceptance criteria

- [ ] **AC1: Each fault-server upload mode that answers early reads the whole body before it closes.** These are the modes that answer before reading the body: `forbidden-403`, `wrong-ct-415`, `proxy-413-html` and `redirect`.
  - **Given** a sender that declares a body, sends only part of it, and reads the mode's whole answer,
  - **when** it then pauses without sending more,
  - **then** the connection is still open after the pause, held within the instance's time bound (2 seconds).
  - **And when** it sends the rest of the body, the connection ends cleanly: no reset, and the answer it already has is whole.
  - Today this fails every time, for every one of the four modes: the server closes right after its answer. The verdict doesn't depend on timing.
- [ ] **AC2: Refusals keep the instance's bounds.** The fault server stops reading where the instance would: at 8 MiB or 2 seconds, whichever comes first, as ADR 0131 sets. No refused upload keeps a connection open longer than an instance would.
- [ ] **AC3: CF6's 403 is never lost.**
  - The review's probe sends CF6's upload (128 KiB + 37 bytes, mode `forbidden-403`, with the real CLI) 100 times a block.
  - Pointed at the fault server's own refusal handling, not a copy of it, it keeps the 403 in every run. That means three blocks on this Mac on each of Node 22, 24 and 26, and three blocks in a Linux `node:22` container.
  - Today the same probe loses some on Node 24 and 26 here, and on Linux (Background).
- [ ] **AC4: Nothing else in the suite changes.**
  - CF6, CF10 and CF12 assert exactly what they assert today, and pass.
  - The whole file suite passes, and so does the instance's own drain suite, `test/operations/refused-upload-drain.test.js`.
  - The CLI and the instance don't change.
  - The suite takes no noticeably longer: the CLI exits as soon as it has the answer.
- [ ] **AC5: CI passes it.** The pull request's own CI run passes the file suite in whichever part runs it. That run is the verdict, as §15 says. No run is repeated.
- [ ] **AC6: The records say what happened.**
  - Ledger row `2026-12-22-cf6-refusal-lost-to-reset` is DONE, with its cause and the fix.
  - OPERATIONS.md §15's list of stack-free flakes found names CF6, with its row and its fix at the root.
  - The suite's header says the fault server refuses uploads as an instance does.

## Concepts touched

None in the concept graph. This is the test fixture standing in for an instance in the external CLI's file suite, measured against the instance's refused-body drain (ADR `graph-operations-first-slice/0131`).

## Out of scope

- **The CLI.** Its handling of a connection closed mid-send is as designed (ADR 0130, story 131). Its message already says the answer may have been lost.
- **The instance.** Its drain is ADR 0131's, and this story only makes the fault server match it.
- **Fault modes that drop the connection on purpose.** CF9's `drop-mid` cuts the upload off part-way by design. That is the fault it tests.
- **Download modes.** A download's request has no body to drain.
- **Modes that already read the whole body before answering:** `stall-response`, `answer-when-whole` (CF18), `slow-ok`, the unknown-mode answer and the sign-in routes.

## Open questions

- None that block.
- **Architecture is skipped as obvious** (Bug, Standard: `engineering-team/workflows/0-intake.md` step 3). The owner approved this story and that path at the planning gate on 2026-12-22:
  - the change stays inside the suite's fault server, a test fixture;
  - ADR 0131 already decides how a refused upload is drained, with its bounds, and this story copies that decision rather than making a new one;
  - no flag, interface, protocol or message changes. No ADR changes.

## Linked artifacts

- Ledger row: `2026-12-22-cf6-refusal-lost-to-reset`
- ADR: none (Architecture skipped as obvious; the drain is ADR `graph-operations-first-slice/0131`'s)
- Test plan: `engineering-team/stories/test-suite-hermeticity/10-fault-server-refusals-arrive-whole.test-plan.md` (Test Design)
- Review: `engineering-team/reviews/test-suite-hermeticity/10-fault-server-refusals-arrive-whole.md` (Review)

## Deviations

- **The 413 and 302 answers now say their length.** Test Design found that they were sent with no Content-Length, so their end was the connection's close (test plan, "An answer must say its length"). AC1 needs a sender to hold the whole answer while the server still reads, so each refusal now carries a Content-Length, as the instance's do. No case's assertion changed.
- **The suite exports `startFaultServer`,** beside `run`, so the probe can run the suite's own fault server (test plan, Test infrastructure). Requiring the suite runs nothing.
- **The ledger row is closed in the implementation commit,** before the pull request exists. Its **Done** line gets the pull request's number when it opens, as stories #8 and #9 did.
- **This worktree had no `node_modules`.** Runs used story #9's worktree's install through a symlink, `node_modules` → `../suspicious-golick-8830ed/node_modules`, never committed. Its lock file is the same as this branch's: `git diff origin/staging fix/cf18-growth-before-answer -- package-lock.json package.json` is empty. The symlink is removed once the work is done.

## Evidence

### Implementation (2026-12-22)

The fix is one function in the suite's fault server, `refuseUpload` (`test/operations/cli-files-agent-through-cli.test.js`), which the four early-answer upload modes call. It answers as `answerJson` in `src/operations/http.js` does:
- the whole answer, saying its length, with `Connection: close`;
- then the rest of the body read with the instance's own `drainRequestBody`, so with its bounds;
- then `res.end()`, or the socket destroyed if a bound was passed.

An empty answer, the 302's, flushes its head before the drain. Nothing in `clients/` or `src/` changed. No test changed in Implementation, after the failing tests' commit `a8349dfc7`; review round 1 changed only CF20's failure messages (below).

Runs on this Mac went through the safe wrapper (`tmp/cf6/safe/safe-run22.sh`, and `safe-run.sh`, the same with the Node binary as `NODE_BIN`):
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset.

Linux runs were in a `node:22` container (Node 22.24.0, kernel 6.8), with no network, run as uid 501, with the worktree mounted read-only and story #9's `node_modules` mounted read-only where the symlink points. None ran the full `npm test`. Logs and scripts are in the worktree's `tmp/cf6/`, which git ignores, and are copied to the main checkout's `tmp/cf6/`.

- **AC1, AC2: the file suite.**
  - On the fix it passed 20 of 20 in three runs on this Mac, on Node 22.23.1 (`phase4/after-{1,2,3}.log`), and in one run in the container (`phase4/linux-suite.log`). Every stub count is 0.
  - Before the fix CF20 failed in each of three runs (the test plan's Before).
- **AC3: the probe** (`tmp/cf6/cf6probe.js`, `HANDLER=suite`), CF6's upload with the real CLI, 100 runs a block:

  | Where | Blocks | 403 kept | Control, the old handler (`HANDLER=copy`) |
  |---|---|---|---|
  | This Mac, Node 22.23.1 | 3 | 300 of 300 | 0 of 100 lost earlier the same day (`before-copy-probe.out`) |
  | This Mac, Node 24.18.0 | 3 | 300 of 300 | 14 of 100 lost, run between the blocks and the container (`phase4/probe-mac-control-copy.out`) |
  | This Mac, Node 26.13.1 | 3 | 300 of 300 | 2 of 100 lost earlier the same day (`before-copy-probe-node26.out`) |
  | Linux `node:22`, Node 22.24.0 | 3 | 300 of 300 | 4 of 100 lost, in the same container run (`phase4/probe-linux.out`) |

  The Mac blocks are in `phase4/probe-mac.out`.
- **AC4: nothing else changes.**
  - CF6, CF10 and CF12 assert what they did, and pass.
  - The suite took 19.2 to 19.3 s in the three runs on the fix, against 16.5 to 19.9 s before (`phase3/before-{1,2,3}.log`). CF20 itself adds about 2.5 s, most of it the time bound's wait.
  - **The CLI exits as soon as it has the answer.** A probe block of 100 CLI runs took 13 to 20 s, about 0.15 s a run. A CLI that waited out the 2 s bound would take over 200 s a block.
  - `refused-upload-drain` is in the scoped gate below.
- **The scoped gate** ran through the checkout's own engine (the main checkout's `tmp/ste4/gate-entries.js`), on the failing tests' commit merged with `origin/staging` (`cf0ccfd76`), with the implementation's diff on top. Its suites (`phase4/gate-suites.txt`):
  - the changed suite, `operations/cli-files-agent-through-cli`, and the instance's drain suite, `operations/refused-upload-drain`;
  - the suites that read OPERATIONS.md's §15: `ci-test-job`, `gate-side-by-side`, `live-link-checks`, `llms-txt`, `information-for-agents`, `router-stream-limit-on-connect`, `container-apt-refresh` and `operations/graph/concept-integration`;
  - the suites that read the records: `harness-lint`, `session-start`, `ledger-row-ids`, `rollup-scanners` and `harness-stats`.

  Its record is `20261222T055411Z-91354-b5a4 [ste10-impl]`: 386 passed, 3 failed, 45 skipped, 15 suites, and `safebin:` 0 (`phase4/scoped-gate.log`).
  - **The 3 failures are P1 to P3 of `router-stream-limit-on-connect`,** which run the strfry router patch with GNU `sed -i`. This Mac's BSD sed refuses it: "invalid command code f". That is open ledger row `2026-10-09-router-patch-sed-macos`, and this story doesn't touch the script.
  - The suite's OPERATIONS.md cases (O, B) passed. The whole suite passed 26 of 26 in the Linux container (`phase4/linux-router-stream-limit.log`).
  - Every other suite passed.
- **AC6, the records:**
  - ledger row `2026-12-22-cf6-refusal-lost-to-reset` is DONE, with the fix and what was found while fixing it;
  - OPERATIONS.md §15's list of flakes found names CF6, its row and its fix;
  - the suite's header says its fault server refuses an upload as an instance does, and lists CF20.
- **AC5** waits on the pull request's own CI run.
- **Review round 1** (no blocking findings) was fixed before the pull request:
  - **CF20's messages** (`a4b7a8eaa`, Non-blocking 2 and Nit 3). The endless sender's message now names the time since the answer and says when the time bound came before 8 MiB. A slow runner then reads apart from a missing byte bound. The clean-end message names the time too, and CF20 reads the bounds through `HTTP_OPS`. Two scratch mutants of the fault server show the difference (`tmp/cf6/round2/`). One reads the endless sender in bursts 50 ms apart: it was cut at about 4 MiB after 2,000 ms, "so here the time bound came first". The other has no byte bound: it was cut at the 64 MiB cap after 2,000 ms, with no such note. The suite then passed 20 of 20 twice on this Mac and once in the Linux container (`round2/after-{1,2}.log`, `round2/linux-suite.log`). Round 2's one nit: the note also appeared when the suite's own guard ended a server that never closes. It now appears only when the server closed (`round2/nit-mutant-{stuck,slow-reader}.log`), and the suite passed 20 of 20 again (`round2/after-3.log`).
  - **The records.** The ledger row's fix direction now gives the instance's order, answer first and then the drain (Non-blocking 1). §15's bullet gives both Linux probe figures and says no CI run is *known* to have failed (Nit 1). The before times above match their logs (Nit 2). §15's bullet and this story also said CF6 failed "3 of about 8 whole-suite runs on this Mac", a figure from this story's brief; they now give the ledger row's 2 of 4 on this Mac and 1 of 3 on Linux.
  - **The scoped gate again,** on the round's commits merged with `origin/staging` (`937b833f8`, which brings in #577, #582 and #580): record `20261222T124922Z-21437-3f2f [ste10-round1]`, the same 386 passed, 3 failed and 45 skipped, with the same three macOS `sed` failures and `safebin:` 0 (`round2/scoped-gate.log`).
