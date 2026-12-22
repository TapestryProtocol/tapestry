# Test Plan: Story 9 — A file that grows while the CLI sends it never reaches the instance whole

**Story:** `engineering-team/stories/test-suite-hermeticity/9-growing-file-never-arrives-whole.md`
**ADR:** none. Architecture was skipped as obvious, and the owner approved that at the planning gate.
**Date:** 2026-12-22

## Coverage map

CF18 stays in the external CLI's file suite (`test/operations/cli-files-agent-through-cli.test.js`) under its name, which story 130's test plan cites. It changes in three ways:
- **Where the change happens.** The fault server no longer changes the file when the first chunk arrives. A preload in the CLI's own process, `test/helpers/cliFileBodyChange.js`, changes it once the CLI's first read of the file has returned bytes, before the CLI sees them. The change therefore always lands after the CLI checked the size and before it reaches the end, on any machine.
- **What it checks.** The fault server's upload mode, now `answer-when-whole`, answers as soon as it holds the whole declared body, as an instance does. Whatever the outcome, it reports how many bytes arrived and whether the body was whole. CF18 requires that it never was.
- **A shrink case,** which the case's name already promised and its body never checked.

| Criterion | Test | Level |
|---|---|---|
| AC1 | **CF18, `grows`:** an 8 MiB file grows by 1 MiB right after the CLI's first read, uploaded to `fault ul --mode answer-when-whole`. Four checks, in this order:<br>1. The preload's marker says the change was made after a first read of more than 0 and fewer than 8 MiB bytes, and the file is now 9 MiB.<br>2. The upload reached the server, declaring 8,388,608 bytes, with some bytes received.<br>3. The server's request ended without the whole body (`whole` false, fewer than 8,388,608 bytes).<br>4. The CLI exited 3 with nothing on stdout, saying "changed size while uploading (read more than the 8,388,608 bytes it held when checked)".<br>Checks 1 and 2 show the path ran, so check 3's "never whole" can't pass because nothing happened (`3-test-design.md`, Common pitfalls). No verdict reads a clock: the server reports from its request's `close` event, which the suite awaits. | suite (child process) |
| AC2 | **CF18, `shrinks`:** the same file cut to 4 MiB right after the first read. The same four checks, with the file now 4 MiB and the message "changed size while uploading (sent 4,194,304 of 8,388,608 bytes)". | suite |
| AC3 | **No new test.** CF1 to CF17 and CF19, unchanged, cover a file that doesn't change, as do the suites that send a file with the CLI: exact bytes and SHA-256 (CF1, CF16), the 200 MB stream in constant memory (CF16), the 401 retry, which opens the file again (CF5), refusals in the middle of an upload (CF11), drops (CF9) and silence (CF13). Standard input and pipes take the chunked path (CF2, CF13's trickle), which the fix doesn't touch. `test/external-cli.test.js` runs at Implementation. The "after N bytes" count is read at Review (no case reaches it with bytes held). | suite; verification |
| AC4 | CF18's change point is the CLI's first read, made by the preload, never the server's timing. Evidence below: today's CLI fails CF18 in every run, and the candidate passes in every run, on this Mac and in a Linux container. | suite; verification |
| AC5 | The pull request's own CI run, part by part, never run again whatever it says (OPERATIONS.md §15). | CI |
| AC6 | **No test.** The records are written at Implementation and audited at Review: the ledger row closed, OPERATIONS.md §15's bullet, story 130's test plan, and `files.js`'s comments. CF17 reads `files.js` for operation names and its exports, so the comment edits must name no operation. | review |

## Edge cases

- [x] **A file that grows before the CLI reaches its end:** CF18 `grows`.
- [x] **A file that shrinks before the CLI reaches its end:** CF18 `shrinks`.
- [x] **A file that doesn't change** (the held bytes must still be sent): CF1, CF5, CF11 and CF16 each fail when the held bytes are never released (mutants below).
- [x] **A file read again after a 401** (a fresh send, holding afresh): CF5.
- [x] **An instance that refuses part-way and drains the rest before it answers:** CF11's mid-upload 422. The drain needs the held bytes, so CF11 fails when they're never released.
- [ ] **A file that grows after the CLI has read its end:** out of scope (story). No test can place a change there and still call it "while it is sent".
- [ ] **A file whose checked size isn't a multiple of the 64 KiB read size:** not covered separately. The CLI's last read is then shorter, and the counter checks bytes, not reads. CF1's 128 KiB + 37 B file sends whole, which shows that a last short chunk is still released.

## Before: today's CLI fails, for the reason it names

Runs went through the safe wrapper (`tmp/cf18-probe/safe/safe-run22.sh`):
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

Linux runs were in a `node:22` container (Node 22.24.0), with the worktree mounted read-only and no network. Logs are in `tmp/cf18-probe/phase3/`.

- **This Mac, three runs:** 18 passed, 1 failed each, CF18 on `grows`: "it got 8388608 of 8388608 bytes, whole true; exit 3". The CLI said the file changed, yet the instance held the whole body. Every stub count is 0 (`before-{1,2,3}.log`).
- **Linux, three runs:** the same, CF18 on `grows` each time. Run 1 also exited 0 and printed the instance's success, CI's failure (`linux-before-{1,2,3}.log`).
- **`shrinks` passes today,** as AC2 says it should.
- **Baseline:** the suite before any test change gave 19 of 19 here (`baseline.log`).

## The candidate and the mutants (Tester's check, not the implementation)

A candidate fix was put in `clients/cli/src/files.js`, run and taken out again (`tmp/cf18-probe/phase3/prototype-files.diff`): the counter holds the chunk that completes the checked size, and its end-of-file step sends it. It doesn't bind the Implementer.

| Change | Result | Fails |
|---|---|---|
| The candidate | 19 of 19 (`prototype.log`) | — |
| No chunk held (today's code) | 18 of 19 | CF18 |
| The held chunk never released | 15 of 19 (`mutant-never-released.log`) | CF1, CF5, CF11, CF16 |

## Test infrastructure

- Test framework: the repo's own suite runner (`makeSuite` in `test/helpers/graphOpsSuite.js`), as every suite under `test/operations/` uses.
- **`test/helpers/cliFileBodyChange.js`,** a preload given to one CLI child only, through `NODE_OPTIONS=--require`, as story #8's `cliConfigWriteHold.js` is. It wraps `fs.read` on the `fs` module's object, which the CLI's file stream reads through. It reads only `CLI_CHANGE_FILE` (the file, told by device and inode) and `CLI_CHANGE_BYTES` (added when positive, cut when negative). It changes the file once, after the first read of that file returns bytes. Then it writes `<file>.changed`, whole, with `{ afterBytes, size }`.
  - If the CLI ever reads the file another way, the preload stops changing it. The marker check then fails CF18 loudly, so it can't pass by doing nothing.
- **The fault server** loses its first-chunk hook (`onFirstUploadChunk`) and its 50 ms pause. Mode `grow` becomes `answer-when-whole`, and `FAULT.uploadEnded()` returns a promise of `{ declared, bytes, whole }` for the next such upload.
  - **The suite never waits on that promise for an upload that wasn't sent** (review round 1, Non-blocking 2). Once the CLI has exited, CF18 first checks that the fault server logged this case's `POST /api/tapestry/fault/ul?mode=answer-when-whole`. A CLI that never sent it, because its preload failed to load or sign-in broke, fails the case there with the CLI's output, instead of leaving the suite to hang until CI's job limit. The CLI's exit closes any request it sent, so the promise always settles after a logged request. Checked by pointing `CHANGE` at a missing file: CF18 failed on its first case, `grows`, with "the CLI sent the upload of the file that grows; exit 1" and the preload's load error, and the whole suite took 15 s (`tmp/cf18-probe/round2/mutant-bad-preload.log`; that run's other failure was CF6, the separate race in ledger row `2026-12-22-cf6-direct-403-upload-loses-its-refusal`).
- **Prerequisites:** none beyond the suite's own. It is stack-free, as before.
