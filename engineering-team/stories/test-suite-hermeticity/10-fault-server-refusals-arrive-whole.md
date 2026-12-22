# Story 10: The file suite's fault server reads a refused upload before it closes, so CF6's 403 always arrives

**Status:** Approved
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
  - CF6 also failed in 3 of about 8 whole-suite runs on this Mac on 2026-12-22. No CI run has failed on it yet.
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
