# Story 9: A file that grows while the CLI sends it never reaches the instance whole

**Status:** Approved
**Created:** 2026-12-22
**Type:** Bug

## Background

CF18 is one case in the external CLI's file suite (`test/operations/cli-files-agent-through-cli.test.js`), from story `graph-operations-first-slice` #130. It holds the CLI to story 130's AC5: "a file that changes size while it is sent" fails with exit 3. The case writes an 8 MiB file, and its fault server appends 1 MiB to the file when the upload's first chunk arrives. The case then expects exit 3 and "changed size while uploading".

**It failed on CI on 2026-12-21,** in run 50914815344, part 5, on both attempts: "exit 0; stdout {"success": true, "data": {"bytes": 8388608}}". That was PR #564's run, an ADR pull request that changes no CLI code. Ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole` has the evidence. In short:
- **The CLI checks for growth too late.** `clients/cli/src/files.js` `sendFile` declares the size it checked as `Content-Length`. A counter fails the upload once it reads more bytes than that. But the counter reads past the checked size only after it has handed every checked byte to the request. By then the instance has a whole body, and may answer before the CLI's next read returns.
- **So the instance gets the old size whole, every time.** With the real CLI on Linux, as on CI, the fault server held the whole 8 MiB body in 30 of 30 runs:
  - in most runs the CLI still exited 3, so CF18 passed, though the instance had acted on the body;
  - in the rest the instance's answer came first, and the CLI printed it and exited 0. That is CF18's failure: 2 of 40 runs here, and both attempts on CI.
  - On this Mac CF18 passed 40 of 40.
- **The test's timing isn't the cause.** The appended bytes land long before the CLI reaches the 8 MiB mark: the server held only 32 to 64 KiB when it appended, and in every miss the CLI had not reached the file's end.

This is the same kind of flake as NP11b (story #8): the flaw is in the CLI, not the test, so the CLI's behaviour changes. Unlike RW7 (#3) and CI17g (#7), no clock is involved. Two orders of events race on every machine, and only Linux's timing lets the wrong one win often enough to see.

**Who it hurts:**
- **A person or agent uploading a file that something is still writing,** such as a backup tar. The instance stores, restores or imports the first part of the file as if it were whole. Sometimes the CLI says it failed, and sometimes it prints the instance's success.
- **Everyone whose pull request runs the gate.** A red CF18 says nothing about their change. PR #564 is red on it now.
- **The owner.** OPERATIONS.md §15 forbids running a failed check again, so each hit costs the owner a decision.

## User-facing description

As a person or agent sending a file with `--file-body`, I want a file that changes size while the CLI sends it to be refused before the instance holds it whole. That way the instance never acts on a cut-off copy, and the CLI's exit says what happened.

As anyone whose pull request runs the gate, I want CF18 to fail only when the CLI really lets a changed file through, not when the runner's timing differs.

## Acceptance criteria

- [ ] **AC1: A file that grows part-way through its send never reaches the instance whole.**
  - **Given** an 8 MiB regular file given as `--file-body`, which grows by 1 MiB after the CLI's first read of it and before its second,
  - **when** the CLI sends it to an instance that answers as soon as it holds the whole declared body,
  - **then** the CLI exits 3 with nothing on stdout, its message says the file changed size while uploading, and the instance's request ends without the whole body.
  - Today this fails in every run measured, on Linux and on this Mac. Its verdict depends on no time.
- [ ] **AC2: A file that shrinks part-way fails as before.** The same file cut to 4 MiB after the CLI's first read: the CLI exits 3 with nothing on stdout, and says "changed size while uploading (sent 4,194,304 of 8,388,608 bytes)". The instance's request ends without the whole body. This passes today. It guards the end-of-file check, which the fix touches.
- [ ] **AC3: A file that doesn't change is sent as before.**
  - Every other case in the file suite passes unchanged, and so does `test/external-cli.test.js`. That covers exact bytes and SHA-256 (CF1, CF16), the 200 MB stream in constant memory (CF16), the 401 retry (CF5), refusals in the middle of an upload (CF11), drops (CF9) and silence timeouts (CF13).
  - Standard input and other files of no fixed size are sent as before: chunked, with `maxBytes` checked on the fly.
  - Nothing the CLI prints changes, except one count. The "closed the connection while the file was being sent … after N bytes" message counts only bytes handed to the request.
- [ ] **AC4: CF18 is deterministic.** CF18 makes the change at a point the CLI is known to have reached and not passed: its first read of the file. It never depends on when the server sees the upload, or on the runner's speed. It passes every run on this Mac and in a Linux container, and fails on today's CLI every run.
- [ ] **AC5: CI passes it.** The pull request's own CI run passes CF18 in whichever part runs the file suite. That run is the verdict, as §15 says; no run is repeated.
- [ ] **AC6: The records say what happened.**
  - Ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole` is closed, with its cause and the fix.
  - OPERATIONS.md §15's list of stack-free flakes found names CF18, with its row and its fix at the root.
  - Story 130's test plan says what CF18 does now, and `files.js`'s comments say when the CLI sends the last checked bytes.

## Concepts touched

None in the concept graph. This is the external CLI, `clients/cli/`, sending a file body (ADR `graph-operations-first-slice/0130`, Decision "Regular files send exact `Content-Length`").

## Out of scope

- **A file that grows after the CLI has read its end.** When the CLI reads the file's end, the file holds exactly the checked size. The instance then gets a whole copy of the file as it was at that moment. Later changes are after the send, as the CLI sees it.
- **A file rewritten in place at the same size.** No size changes, so no size check can see it. Nothing promises otherwise.
- **The instance's side.** What a route does with a body cut off part-way is already its own (story 131, ADR 0131). This story only stops the CLI from sending a whole body it knows is out of date.
- **Downloads.** `receiveFile` checks its bytes against the answer's `Content-Length` already (CF3, CF9).
- **The other cases' shapes.** CF1 to CF17 and CF19 stay as they are.

## Open questions

- None that block.
- **Architecture is skipped as obvious** (Bug, Standard: `engineering-team/workflows/0-intake.md` step 3). The owner approved this story and that path at the planning gate on 2026-12-22.
  - The change stays inside `sendFile`'s counter, in one file. No flag, interface, protocol or message changes, beyond AC3's count.
  - It keeps a promise story 130 already made, and ADR 0130 says nothing about how growth is caught, so no ADR changes.
  - The intended shape holds back the last checked chunk until the file's read finds its end. The read that finds the end is then the check itself, and the instance can't hold a whole body before it.

## Linked artifacts

- Ledger row: `2026-12-22-cf18-grown-file-reaches-instance-whole`
- Test plan: `engineering-team/stories/test-suite-hermeticity/9-growing-file-never-arrives-whole.test-plan.md` (Test Design)
- Review: `engineering-team/reviews/test-suite-hermeticity/9-growing-file-never-arrives-whole.md` (Review)
