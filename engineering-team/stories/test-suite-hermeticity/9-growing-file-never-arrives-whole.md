# Story 9: A file that grows while the CLI sends it never reaches the instance whole

**Status:** Done
**Created:** 2026-12-22
**Type:** Bug

## Background

CF18 is one case in the external CLI's file suite (`test/operations/cli-files-agent-through-cli.test.js`), from story `graph-operations-first-slice` #130. It holds the CLI to story 130's AC5: "a file that changes size while it is sent" fails with exit 3. The case writes an 8 MiB file, and its fault server appends 1 MiB to the file when the upload's first chunk arrives. The case then expects exit 3 and "changed size while uploading".

**It failed on CI on 2026-12-21,** in run 50914815344, part 5, on both attempts: "exit 0; stdout {"success": true, "data": {"bytes": 8388608}}". That was PR #564's run, an ADR pull request that changes no CLI code. It failed the same way in PR #572's and PR #571's runs on 2026-12-22. Ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole` has the evidence. In short:
- **The CLI checks for growth too late.** `clients/cli/src/files.js` `sendFile` declares the size it checked as `Content-Length`. A counter fails the upload once it reads more bytes than that. When a read ends exactly at the checked size, the counter reads past it only after it has handed every checked byte to the request. That happens every time for a size that is a multiple of the CLI's 64 KiB reads, as CF18's 8 MiB is, and for other sizes only when the file grows just after the read that reaches the checked size. By then the instance has a whole body, and may answer before the CLI's next read returns.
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

## Deviations

- **`bytesSent` became `bytesRead` and a function of it.** The counter counts what it read (`bytesRead`) for its checks. `bytesSent()` is that count minus the held chunk, and it is what the messages and the 413 report name. Before this story the two were the same number.
- **The ledger row is closed in the implementation commit,** before the pull request exists. Its **Done** line gets the pull request's number when it opens, as story #8's did.
- **§15's list of failed runs run again now names all nine,** after review rounds 1 (Non-blocking 4) and 2 (Blocking 1). It had three. The six added: run 50914815344's second attempt (02:51 UTC on 2026-12-22, from the agents' account); two found by the parallel review below, 50956702079 (`wds4`) and 50958823094 (`vcavallo`); and three found by review round 2 in the workflow's whole history, 48679453366, 49133281188 and 50557429264 (all `aburra16`), the last two NP11b failures turned green. This session started none of them. The first was started with `gh run rerun --failed` by the session that had started #564's session, at the owner's word to it ("re-run the failed checks on 564"). That session's transcript shows both, and §15 says so.
- **A parallel fix of the same bug was set aside.** Another session wrote story `test-suite-hermeticity` #9 for CF18 at the same time, on the local branch `fix/cf18-grows-before-the-last-read` (tip `48bf701a6`, never pushed), with the same change to `sendFile`. Its review found this branch, and the owner chose this one. Its findings are taken in: the CI failures in PR #572's and #571's runs (ledger row), the later second attempts (§15), its CF6 measurement (ledger row `2026-12-22-cf6-refusal-lost-to-reset`) and its CF16 memory reading (ledger row `2026-12-22-cf16-download-memory-near-cap`). Its suite of 23 cases passed on this branch's `files.js` in two runs, by its own record (the main checkout's `tmp/cf18/phase3/theirs-{1,2}.log`).

## Evidence

### Implementation (2026-12-22)

The fix changes `clients/cli/src/files.js` alone in code, and nothing in `test/` after the failing tests' commit `41ce68f08`. Runs on this Mac went through the safe wrapper (`tmp/cf18-probe/safe/safe-run22.sh`):
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

Linux runs were in a `node:22` container (Node 22.24.0, kernel 6.8), with the worktree mounted read-only and no network. None ran the full `npm test`. Logs and scripts are in the worktree's `tmp/cf18-probe/`, which git ignores, and are copied to the main checkout's `tmp/cf18-probe/`.

- **AC1, AC2, AC4: the file suite.** On the fix it passed 19 of 19 in each of three runs on this Mac and three in the container (`phase4/after-{1,2,3}.log`, `phase4/linux-after-{1,2,3}.log`). Before the fix CF18 failed in each of three runs on each machine (the test plan's Before). Every stub count is 0.
- **AC4 on a contended machine.** The CF18 probes ran on the worktree's fixed CLI (`tmp/cf18-probe/realcli2.js`), in a container held to 2 CPUs with four busy loops beside them (`phase4/contended.sh`, `phase4/contended.out`), 30 runs per trigger:
  - growth when the first chunk arrives, CF18's old trigger;
  - growth right after the CLI's first read;
  - a cut to 4 MiB right after the first read.

  Exit 3 and no whole body in all 90 runs. Before the fix, the first two gave the instance the whole body in 30 of 30 each (ledger row). The script's own exit was 2, from its last line (`kill` with no job ids, after the runs).
- **AC3 and the scoped gate.** The gate ran through the checkout's own engine (the main checkout's `tmp/ste4/gate-entries.js`), on the failing tests' commit with the implementation's diff on top. Its 50 suites (`phase4/gate-suites.txt`):
  - every suite that runs the CLI against a server of its own: the 35 `*-agent-through-cli` suites, `cli-config-lock`, `refused-upload-drain`, `external-cli`, and `mcp-server`, which loads the CLI's modules;
  - `help-matches-answers`, for the CLI's messages;
  - `ci-test-job`, `gate-side-by-side`, `llms-txt`, `information-for-agents`, `live-link-checks` and `graph/concept-integration`, which read OPERATIONS.md;
  - `harness-lint`, `session-start`, `ledger-row-ids` and `rollup-scanners`, which read the records.

  Its record, `20261222T034009Z-19615-8908 [ste9-impl]`: 583 passed, 0 failed, 41 skipped, 50 suites, and `safebin:` 0 (`phase4/scoped-gate.log`). `mcp-server` ran on this worktree's own install of `clients/mcp` (`npm ci` from its lock file). This story's Deviations and Evidence were written while the gate ran.
- **AC6, the records:**
  - ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole` is DONE, with the cause and the fix;
  - OPERATIONS.md §15's list of flakes found names CF18, its row and its fix;
  - story 130's test plan says what CF18 does now, in its suite description and its edge-case line;
  - `files.js`'s header lists the guarantee, and the counter's comments say why the last chunk waits.
- **AC5** waits on the pull request's own CI run.

### Review round 1's findings (2026-12-22)

The review passed with four Non-blocking findings and two nits. The owner chose to fix them before the pull request.
- **Non-blocking 2, CF18's unbounded wait.** CF18 now checks that the fault server logged its upload before it waits for the server's report (commit `745358c3c`, test plan § Infrastructure). With the preload pointed at a missing file, CF18 failed on its first case instead of hanging, and the suite took 15 s (`tmp/cf18-probe/round2/mutant-bad-preload.log`). With the preload restored, the suite gave 19 of 19, 18 of 19 and 19 of 19 on this Mac (`round2/after-tests-{1,2,3}.log`). The one failure was CF6, below.
- **Non-blocking 1, CF6's race.** Ledger row `2026-12-22-cf6-refusal-lost-to-reset` records it, open, with its fix left for a story of its own. The review's probe, run on this Mac against the CLI before and after this story, lost the 403 in 60 and 77 of 300 runs (`round2/cf6-mac-compare.out`). On Linux the review measured 47 and 22. The race is the fault server's, and this story doesn't change it.
- **Non-blocking 3, the records.** The worktree's `tmp/cf18-probe/` and the review's `tmp/review9/` are copied to the main checkout's `tmp/`.
- **Non-blocking 4, §15.** See Deviations.
- **The scoped gate after these fixes:** the 50 suites plus `harness-stats` (`round2/gate-suites.txt`). Its first run, `20261222T042151Z-32995-8b23 [ste9-round2]`, failed in two ways. `harness-stats` was listed without its `.test.js`, so it didn't load. And `harness-lint`'s L15 refused the CF6 row's first id, which had seven words in its slug, one over the limit; the row was renamed `2026-12-22-cf6-refusal-lost-to-reset`. The second run, `20261222T042536Z-15776-0281 [ste9-round2b]` on `e7b38a417`, passed: 595 passed, 0 failed, 41 skipped, 51 suites, and `safebin:` 0 (`round2/scoped-gate.log`). The commit after it changes only the ledger row's table of failure times.
- **The nits.** OPERATIONS.md §15, the ledger row, the Background above and the epic now say when the late check happens: when a read ends exactly at the checked size, as it does every time for a multiple of 64 KiB, such as CF18's 8 MiB. `files.js`'s header says the CLI sends exactly as many bytes as it held when checked.

### Review round 2's findings (2026-12-22)

Round 2 asked for one change, and the rest were Non-blocking. All are in commit `8a0f1a1c8`:
- **Blocking 1, §15's count.** §15 names all nine failed runs run again, with who started each second attempt (Deviations). Each was checked with `gh api`: the three added were started by `aburra16`, and their first attempts failed `no-password-on-a-shell-command-line` (#334) and NP11b (#451, #510).
- **Non-blocking 1, `mcp-server-http`'s L2.** §15 says L2 is being fixed in its own story, `mcp-server` #6, whose branch carries its ledger row. No second row here.
- **Non-blocking 2 and 3, the CF16 and CF6 rows.** CF16's figures are each set's lowest and highest `maxRSS`, read again from the logs, under a heading that says so. The CF6 row says the rate moved in opposite directions on the two machines, and that CF10's 5-byte file likely can't meet the race.
- **Non-blocking 4.** The review's two new scratch files are copied to the main checkout's `tmp/review9/`.
- **Harness friction.** Meta row `2026-12-22-red-check-fixed-twice-in-parallel`.
- **Checks:** `harness-lint` clean; the records suites and the five suites that read OPERATIONS.md, record `20261222T044231Z-31794-bc12 [ste9-r2fix]` on `8a0f1a1c8`: 282 passed, 0 failed, 41 skipped, 10 suites, `safebin:` 0 (`round2/r2fix-gate.log`). No code changed.
