# Review: Story 9 — A file that grows while the CLI sends it never reaches the instance whole

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff 3a0772b46 9ec094a0c`. The base, `3a0772b46`, is the staging commit the branch started from. Three commits:
- story `b5313bbaf`: the story, the ledger row and the epic's line;
- failing tests `41ce68f08`: CF18 rewritten, the preload `test/helpers/cliFileBodyChange.js` and the test plan;
- implementation `9ec094a0c`: `clients/cli/src/files.js`, OPERATIONS.md §15, story 130's test plan, the ledger row closed, and the story's Deviations and Evidence.

The branch then merged `origin/staging` (`a8024dd87`). That merge changes none of the story's files. Its only change under `clients/` is to two doc lines, in `clients/cli/README.md` and `skill/SKILL.md`, which add `firmware-edits` to the owner-only lists. Neither is about uploads. The gate below ran on `a8024dd87`.

**Independent check:** not applied (it's optional for a code story).

## Quality gates (run by reviewer, not trusted)

This machine never runs the full `npm test`, because its local container is a live instance. Every run here went through the safe wrapper (`tmp/cf18-probe/safe/safe-run22.sh`):
- stub `curl` and `docker` first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

The Linux runs were in a `node:22` container (Node 22.24.0, kernel 6.8), with the worktree mounted read-only and `--network none`. For the old code, the base commit's `files.js` was mounted read-only over `clients/cli/src/files.js` inside the container, so nothing in the worktree changed. That copy is `tmp/cf18-probe/phase3/files.js.orig`, and its SHA-256 matches `git show 3a0772b46:clients/cli/src/files.js`. My scripts and logs are in the session scratchpad. My one probe, which needs a place Docker can see, is in the worktree's git-ignored `tmp/review9/cf6probe.js`.

- [x] **The scoped gate:** the Implementer's 50 suites plus `harness-stats`, whose real-repo smoke reads the stories and the commit subjects. It ran through the checkout's own engine, via the main checkout's `tmp/ste4/gate-entries.js`.

  `npm run gate:status -- --run 20261222T035905Z-94459-682d` (record path omitted):
  `20261222T035905Z-94459-682d [ste9-review] started 2026-12-22T03:59:05.576Z on a8024dd8 — PASS, exit 0, 595 passed, 0 failed, 41 skipped, 51/51 suites`
  - **`safebin:`** appears 0 times.
  - **The suites this story is about:**
    - `operations/cli-files-agent-through-cli` 19 of 19, `external-cli` 69 of 69;
    - `operations/refused-upload-drain` 6 of 6, `operations/cli-config-lock` 8 of 8;
    - `mcp-server` 55 of 55, `operations/help-matches-answers` 24 of 24;
    - `live-link-checks` 26 of 26 and `ci-test-job` 15 of 15, which read §15;
    - `harness-lint` 85 of 85, `ledger-row-ids` 6 of 6, `rollup-scanners` 33 of 33, `session-start` 32 of 32, `harness-stats` 12 of 12.
  - **Why this list.** I checked which suites read what the diff touches:
    - Every suite whose code reads §15's flake list is in it. Four more suites matched words like "rerun", but they read other sections of OPERATIONS.md.
    - `gate-result-record` and `stack-free-npm-test` scan only the top-level `test/*.test.js`, so they see neither the new helper nor the suite.
    - `suite-env-changes` watches `process.env` around suites. CF18 sets its variables only on the CLI child, whose env `cli()` builds from scratch.
- [x] **The file suite on the fixed code** passed CF18 in all four runs:
  - this Mac, one run: 19 of 19;
  - Linux, three runs: 19 of 19 twice. The third run gave 18 of 19, with CF6 failing, a race that predates the story (Non-blocking 1).
  - `safebin:` appears 0 times.
- [x] **The file suite on the old code** (Linux, three runs) gave 18 of 19 each time.
  - CF18 failed on `grows`, for the reason it names: "it got 8388608 of 8388608 bytes, whole true".
  - Run 2 also exited 0 and printed `{"success": true, "data": {"bytes": 8388608}}`, which is CI's failure.
  - `shrinks` passed every time, as AC2 says it should.
- [x] **The ledger's probe, rerun against the old code** on Linux (`tmp/cf18-probe/realcli2.js`, 30 runs per trigger):
  - with both triggers, the whole body reached the server in 30 of 30 runs;
  - the CLI exited 0 in 5 of 30 when the file grew after the first read, and in 2 of 30 when it grew at the first chunk.

  That matches the ledger's "30 of 30" and "5 of those".
- [x] **The Implementer's and Tester's records reproduce.**
  - `gate:status --run 20261222T034009Z-19615-8908` reads back "PASS, exit 0, 583 passed, 0 failed, 41 skipped, 50/50 suites" on `41ce68f0+dirty`, as the story says. Its log has no `safebin:`.
  - The test plan's runs match their logs:
    - `before-{1,2,3}` and `linux-before-{1,2,3}` give 18 of 19 with CF18 failing, and `linux-before-1` exited 0;
    - `baseline` and `prototype` give 19 of 19;
    - `mutant-never-released` gives 15 of 19, failing CF1, CF5, CF11 and CF16.
  - The story's runs match:
    - `after-{1,2,3}` and `linux-after-{1,2,3}` give 19 of 19;
    - `contended.out` shows exit 3 and no whole body in 90 of 90 runs. The server stopped at 8,323,072 bytes for `grows`, the checked size minus the one held 64 KiB chunk, and at 4,194,304 for `shrinks`.
  - The CI logs (`job5-attempt{1,2}.log`) show CF18's failure as the ledger quotes it: at 22:37 UTC, and again in an attempt that started at 02:51 UTC.
- [x] **`git diff --check 3a0772b46 9ec094a0c`:** clean.
- [x] **`bash scripts/harness-lint.sh`** on this commit's tree, run before the commit was made: `harness-lint: clean (0 violations)`.
- [ ] **AC5, CI,** waits on the pull request's own run, which §15 says is never run again.
- [x] _Playwright: not applicable._
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

## Spec adherence

- [x] **AC1, growth part-way never reaches the instance whole.** CF18's `grows` case makes four checks:
  1. the preload changed the file after a first read of more than 0 and fewer than 8 MiB bytes;
  2. the upload reached the server, declaring 8,388,608 bytes;
  3. the request ended without the whole body;
  4. the CLI exited 3 with nothing on stdout and the exact message.

  Checks 1 and 2 stop check 3 from passing when nothing happened. The case passes on the fix and fails on the old code, where the body arrives whole.
- [x] **AC2, a shrink fails as before.** `shrinks` checks the same four things and the message "sent 4,194,304 of 8,388,608 bytes". It passes on both the old code and the fix.
- [x] **AC3, an unchanged file is sent as before.**
  - **The rest of the suite** passes, and so do `external-cli` and every agent-through-cli suite in the gate.
  - **Standard input and other files with no fixed size** have no `contentLength` (`main.js:209`). With none, nothing is ever held, so `bytesSent()` equals `bytesRead`, and the chunked path and its `maxBytes` check are unchanged (`files.js:343–360`).
  - **Only one count changes.** The 413 report (`files.js:321`) uses `contentLength` whenever one is set. The flush message (`:362–363`) can only fire with nothing held, because a read that went past the checked size already failed at `:343`. That leaves the "after N bytes" count (`:288`), which now excludes the held chunk. The test plan left that count to Review, since no case reaches it with bytes held. My CF6 probe did reach it: on the fixed code its failures say "after 131,072 bytes", which is CF6's 131,109-byte file minus the 37 bytes held.
- [x] **AC4, CF18 is deterministic.** The change happens in the CLI's own read callback, before the CLI sees the first chunk. On the fix, the held chunk can't reach the request once the file has grown or shrunk. So `whole` can't be true, the server can't answer, and the CLI's exit and message follow from its own counter. The server must have received bytes by then, because the CLI hands over 127 chunks before it reads past the checked size.

  On the old code the failure is measured, not built in: the old CLI's `req.destroy()` could in principle drop bytes still buffered in its process. It failed in every run measured, though: 9 of 9 suite runs across both machines, and 30 of 30 probe runs.
- [ ] **AC5, CI passes it.** This waits on the pull request's own run.
- [x] **AC6, the records.**
  - The ledger row is DONE, with its cause and the fix.
  - §15 names CF18, its row and its fix (`OPERATIONS.md:1198`).
  - Story 130's test plan describes the new CF18, in its suite description (`:9`) and its edge-case line (`:40`).
  - `files.js`'s header (`:18–22`) and the counter's comments (`:250`, `:352–353`, `:367`) say when the last checked bytes go.
  - Non-blocking 3 and 4, and the Nits, list where the records are less exact.
- [x] No criterion is silently dropped.
- [x] No behaviour is added that isn't in the story.

**The phases kept to their files.**
- `b5313bbaf` touches records only.
- `41ce68f08` touches `test/` and the test plan, and nothing under `clients/`.
- `9ec094a0c` touches `clients/cli/src/files.js` and records, and nothing under `test/`.

## ADR adherence

There is no ADR for this story: Architecture was skipped as obvious, which the owner approved at the planning gate. Against ADR `graph-operations-first-slice/0130`:
- [x] **"Regular files send exact `Content-Length`."** Unchanged: the header is still the checked size. What changed is only when the last chunk goes.
- [x] **"Single retry on 401 by reopening the file."** Each send is a fresh `sendFile` call (`operations.js:205–216`), so `held` starts as null on a retry, and `open()` re-checks the device and inode (`main.js:259–269`).
- [x] **Standard input and files of no fixed size** still stream chunked and check `maxBytes` on the fly.
- [x] **Constant memory.** At most one 64 KiB chunk is held. CF16's 200 MB stream passes, and its file is a multiple of 64 KiB, so its last chunk is the one held.
- [x] **The silence timer** resets when the held chunk is read and again at the end (`files.js:351`, `:366`). "Reset on every chunk sent or received" still holds in effect.
- [x] **No new dependency.** One file changed in code.

## Concept-graph integrity
- [x] No concept handles are touched.
- [x] **Firmware reinstall:** not needed. Nothing in the concept graph changed.
- [x] **Orienting via `/summaries`:** not applicable. The change is the external CLI's upload counter.

## Things tests can't catch
- [x] **No secrets.** The new preload reads only `CLI_CHANGE_*` variables, and CF18 uses the suite's own fixture key.
- [x] **No debug logging, no commented-out code, no TODOs** in the lines added.
- [x] **Error paths while a chunk is held:**
  - **An answer that arrives first** (CF11's mid-upload 422, or a 401) runs `stopUpload`, which destroys the counter, so the chunk is dropped and flush never runs.
  - **A timeout** does the same.
  - **A source error** destroys the request.
  - **An empty file** never gets this far: it is refused before any send (`main.js:253`).
  - **A short last chunk is still released.** CF1's 128 KiB + 37 B file passes, and its last chunk is the one held.
- [ ] **Concurrency.** The fix adds no race. My runs found an older race in CF6 (Non-blocking 1).
- [x] **Security.** No new input crosses a boundary. The preload is test-only, and only CF18's child gets it.

## House rules check
- [x] **Concept Graph API authority:** not applicable.
- [x] **No new tooling.** No lint, typecheck or build tooling is added.

## Product-guide adherence
Not applicable. The story doesn't trace to a PRD.

## Findings

### Blocking

None.

### Non-blocking

1. **CF6's direct-403 upload loses its 403 on Linux, before and after this story** (`test/operations/cli-files-agent-through-cli.test.js:917–918`, fault server `:560–565`).
   - **Seen:** one of my three Linux suite runs on the fix failed CF6 with "direct 403 upload; exit 3 … the instance closed the connection while the file was being sent (EPIPE, after 131,072 bytes)". No ledger row or log records CF6 failing before.
   - **Measured.** `tmp/review9/cf6probe.js` runs CF6's upload alone, 100 runs per block, alternating the two versions:
     - old code: 14, 24 and 9 failures, 47 of 300;
     - fixed code: 11, 7 and 4 failures, 22 of 300;
     - a 131,072-byte file: 0 of 100 on each version.

     So the fix didn't cause it. It makes it rarer here.
   - **Why it happens.** The fault server's `forbidden-403` mode answers at once with `Connection: close` and reads none of the body first. ADR 0131's instance drains the body before it closes; the fault server doesn't. When a CLI write lands after the server has closed, it gets EPIPE before the 403 is parsed. The CLI then takes its documented exit-3 path, "its answer, if it gave one, was lost".
   - **Why it matters:** CI runs Linux, and §15 forbids running a failed check again, so each hit costs the owner a decision. It is outside this story, whose Out of scope keeps CF1 to CF17 as they are.
   - **Asked:** a ledger row for it, as §15 says every flake found gets, before this pull request's CI run if possible, so that a red CF6 there is already explained. The fix belongs in its own story: the Tester could make `forbidden-403` drain the body before it answers, as the instance does, or give CF6 a file the CLI sends in one write.
2. **CF18 waits with no bound for the server's report** (`test/operations/cli-files-agent-through-cli.test.js:1352`, `:1357`).
   - **The gap:** `await ended` resolves only when an `answer-when-whole` upload's request closes. If the CLI never reaches that route, nothing resolves it, and the suite's servers keep the process alive. The CLI could miss the route because the preload's path is wrong and Node exits at `--require`, or because sign-in or the listing broke.
   - **The effect:** the gate has no time bound per suite, so CI's part would run until the job's 40-minute limit (`.github/workflows/test.yml:31`), with no CF18 message. The old CF18 was bounded by `cli()`'s 60 s.
   - **Optional:** after `cli()` returns, check that `FAULT.requests()` holds this case's `fault/ul` request, and fail with `said(r)` if it doesn't, before awaiting `ended`. Or settle the wait when the CLI exits without having reached the route. Neither needs a clock.
3. **The story's Evidence says the probes "are copied to the main checkout's `tmp/cf18-probe/`"** (`9-growing-file-never-arrives-whole.md:93`). That folder doesn't exist yet. The ledger row's pointer line says "to be copied", which is right.
   - The ledger's measured figures (2 of 40, 30 of 30, 5 of 30, 10 of 10, 40 of 40) also have scripts in `tmp/cf18-probe/` but no saved output. My reruns reproduce the Linux ones.
   - **Asked:** copy the worktree's `tmp/cf18-probe/` to the main checkout before the worktree goes. Optionally, save the probes' outputs with it.
4. **§15's list of re-run runs is now stale, and the owner's decision has nowhere to stay open.**
   - The new CF18 bullet says the run failed "on both attempts" (`OPERATIONS.md:1198`). Two lines down, "Three failed runs were run again on request" (`:1200`) doesn't name run 50914815344, whose second attempt the ledger row says the agents' account started.
   - The story's Deviations (`:81`) leave it to the owner, saying "the ledger row records it". But that row is DONE, so `/whats-open` never shows the question.
   - **Asked:** put the question where the owner will see it while it is open, such as a ledger row of its own, or the pull request's description for the merge gate. Or add the run to the list with what is known: the account, the time, and that who asked is unknown.

### Nits

1. **The cause is stated more generally than it holds** (`OPERATIONS.md:1198`; ledger row title and `:11`; story `:12`; epic `:75`). "Caught growth only by reading past that size, which it did after handing every checked byte to the request" holds only when a read ends exactly at the checked size.
   - That happens when the size is a multiple of the CLI's 64 KiB read, as CF18's 8 MiB is, or when the growth lands just after the read that reaches the checked size.
   - For any other size, the read that reaches the checked size crosses it, and the old counter refused that chunk unsent. I checked this with a read stream like the CLI's: a 131,109-byte file read 131,072 → 196,608, while 8 MiB read 8,323,072 → 8,388,608.
   - The fix covers both cases, and the story's "Who it hurts" is right about who, though a hit is rarer than it reads.
   - Optional: add a clause to that effect.
2. **"Sends exactly the bytes it held when checked"** (`clients/cli/src/files.js:18`) reads as the content. The story's Out of scope says a file rewritten in place at the same size isn't caught. "Sends exactly as many bytes as it held when checked" says what the code does.

Checked and not a finding: the files.js comments name no operation, so CF17 passes. The story 130 test plan's history line (`:61`) still holds.

### Harness friction
1. None new. The gate list is still built by hand: I added `harness-stats` to the Implementer's 50. Ledger row `2026-11-21-scoped-gate-lists-built-by-hand` already records that.

## Verdict

- **The root cause is right.** The old counter handed over the chunk that completed the checked size before it read whether the file ended there. For CF18's 8 MiB that is every checked byte, so the instance held a whole body. Against the old code on Linux I reproduced it: the whole body arrived in 30 of 30 probe runs, and the CLI printed success in some.
- **The fix closes it without breaking an unchanged upload.** Holding that one chunk until the end-of-file read makes the end-of-file read itself the check. Standard input, the 401 retry, mid-upload refusals and timeouts are unchanged, and only the "after N bytes" count differs, as AC3 says.
- **CF18 is deterministic on the fix** and fails for the right reason on the old code.
- **The gate is clean.** Every record that can be checked reproduces.
- **Nothing blocks.** Non-blocking 1 is an older CF6 race found in this review, which needs its own ledger row. Non-blocking 2 to 4 and the Nits are optional or about the records.

**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed; the result is in the chat, not this file.

## Round 2

**Date:** 2026-12-22
**Diff:** `git diff c7fbb8aa5 03458dfa1`, after the round-1 review. Four commits:
- `745358c3c`, tests: CF18 checks that the fault server logged its upload before it waits for the server's report (Non-blocking 2);
- `1cc2a8111`: the nits, OPERATIONS.md §15's list of re-run runs, the CF6 ledger row (Non-blocking 1), and the story's "Review round 1's findings";
- `e7b38a417`: the set-aside parallel branch's findings, namely CF18's three later CI failures, two more second attempts in §15 and a CF16 ledger row; the CF6 row is renamed for L15;
- `03458dfa1`: the failure times in the ledger table, from the job logs, and round 2's gate in the story.

Under `clients/`, only one comment line changes (`files.js:18`). The working tree was clean at `03458dfa1`.

**Story status.** Round 1 set the story to Done. With this round's verdict it goes back to `**Status:** In Progress` in this commit, until a round passes.

## Round 2: quality gates (run by reviewer, not trusted)

Same safe wrapper and the same Linux container as round 1. My new scratch files are `tmp/review9/throwing-preload.js` and `tmp/review9/cf-suite-before-round2.js`, in the worktree.

- [x] **The scoped gate on the tip:** the same 51 suites as round 1, which are also the coordinator's round-2 list.

  `npm run gate:status -- --run 20261222T043120Z-61859-26fc` (record path omitted):
  `20261222T043120Z-61859-26fc [ste9-review-r2] started 2026-12-22T04:31:20.382Z on 03458dfa — PASS, exit 0, 595 passed, 0 failed, 41 skipped, 51/51 suites`
  - **`safebin:`** appears 0 times.
  - **The suites this round touches:**
    - `operations/cli-files-agent-through-cli` 19 of 19 (CF6 passed this time);
    - `harness-lint` 85 of 85, which checks the new rows' ids;
    - `ledger-row-ids` 6 of 6, `rollup-scanners` 33 of 33, `session-start` 32 of 32;
    - `live-link-checks` 26 of 26 and `ci-test-job` 15 of 15, which read §15;
    - `harness-stats` 12 of 12, `external-cli` 69 of 69, `mcp-server` 55 of 55.
- [x] **The new CF18 check, made to fire.** In the Linux container I mounted, over `test/helpers/cliFileBodyChange.js`, a preload that throws when it loads, so CF18's CLI child dies at `--require`:
  - **the round-2 suite:** CF18 fails at the new check with "the CLI sent the upload of the file that grows; exit 1" and Node's load error. The suite ends in 22 s with 18 of 19.
  - **the suite as it was at round 1** (`c7fbb8aa5`'s copy, mounted over the suite): it passed CF1 to CF17, then waited on CF18 until I killed it at 77 s.

  That is the coordinator's missing-preload check, reproduced another way, on Linux.
- [x] **The file suite on Linux at the tip:** 19 of 19, twice.
- [x] **The coordinator's records reproduce.**
  - The three gate records read back as the story and the coordinator say, and their logs have no `safebin:`:
    - `20261222T042151Z-32995-8b23`: FAIL on `1cc2a811`, failed `harness-lint` and `harness-stats`;
    - `20261222T042536Z-15776-0281` on `e7b38a41`: exit 0, 595 passed, 0 failed, 41 skipped, 51 of 51 suites;
    - `20261222T042752Z-38550-abcd` on `03458dfa`: exit 0, 168 passed, 5 of 5 suites.
  - `round2/mutant-bad-preload.log`: CF18 fails at the new check, with `MODULE_NOT_FOUND`, and CF6 is its other failure. `round2/after-tests-{1,2,3}.log` give 19, 18 (CF6) and 19.
  - `round2/cf6-mac-compare.out`: 60 of 300 refusals lost on the old CLI, 77 of 300 on the fixed one. `round2/cli-old/` is the current `clients/cli/` with the base commit's `files.js` (same SHA-256); nothing else in it differs.
  - The parallel session's `tmp/cf18/phase3/theirs-{1,2}.log` give 23 of 23 each.
- [x] **The CI facts, checked against GitHub** (`gh api repos/TapestryProtocol/tapestry/…`).
  - **The failure table.** Each of its four jobs is `stack-free-part (5)`, failed, in the run and attempt the table names. Each job log's CF18 line is at the time the table gives: 22:37, 02:44, 02:53 and 03:00 UTC.
  - **The three second attempts §15 adds** were started as §15 says:
    - 50914815344 by `nousclawds4` at 02:51:22 UTC, which failed;
    - 50956702079 by `wds4` at 03:02:26, which passed;
    - 50958823094 by `vcavallo` at 03:14:31, which passed. Its first attempt failed one case of `mcp-server-http` and nothing else (job 157316026749).
  - **But the workflow's history has three more failed runs that were run again** (Blocking 1).
- [x] **The copies.** The main checkout's `tmp/review9/` matches the worktree's as it was before this round. Its `tmp/cf18-probe/` matches too, apart from:
  - the wrapper, which is repointed on purpose and refuses to run without its stubs;
  - two records-gate files made after the copy, which no record cites.
- [x] **`git diff --check c7fbb8aa5 03458dfa1`:** clean.
- [x] **`bash scripts/harness-lint.sh`** on this commit's tree, run before the commit was made: `harness-lint: clean (0 violations)`.
- [ ] **AC5** still waits on the pull request's own CI run.

## Round 2: each round-1 finding

| Round 1 | What answers it | Checked by |
|---|---|---|
| Non-blocking 1: CF6's race | Ledger row `2026-12-22-cf6-refusal-lost-to-reset`, open, with its fix left for a story of its own | Its figures, against my Linux probe and the coordinator's Mac log. Its "32 of 300" is the parallel session's, credited to it, with no saved output; that session's review says so |
| Non-blocking 2: CF18's unbounded wait | After `cli()` returns, CF18 checks the fault server's log for this case's upload (`test/operations/cli-files-agent-through-cli.test.js:1352–1353`, `:1361`) | The throwing-preload runs above: it now fails in 22 s, where before it waited until killed |
| Non-blocking 3: the copies | Copied | `diff -rq` |
| Non-blocking 4: §15's list of re-run runs | Rewritten with three more runs | GitHub's run history: still incomplete (Blocking 1) |
| Nit 1: the cause stated too generally | §15, the ledger row's title and cause, the story's Background, the epic | Reading each against round 1's read-stream check. The ledger row's added sentence, that a file which grew earlier is caught by the read crossing the checked size, unsent, is what that check showed |
| Nit 2: `files.js:18` | "exactly as many bytes as it held when checked" | The diff |

**The new check, read.**
- It counts the matching requests in the log before and after `cli()`, so each of CF18's two cases needs a request of its own.
- The fault server logs a request when its headers are parsed. The CLI sends its headers with its first chunk, long before it exits, so a CLI that sent the upload is logged by the time `cli()` returns.
- The CLI's exit closes that request, so `ended` then settles.
- It adds no wait and no clock.

**The parallel branch's findings are taken in.** That branch's review (`48bf701a6`) asked, in its Blocking 1, for the four-failure table, and its Harness friction asked for the later second attempts. Its Outcome says the owner chose this branch. All of that is here. Its Non-blocking 1 concerns a helper this branch doesn't have, and its Non-blocking 2 concerns a count this branch's code already gets right (round 1, AC3).

## Round 2: findings

### Blocking

1. **`OPERATIONS.md:1200` says "Six failed runs were run again"; nine were.**
   - **The evidence.** The test workflow's history holds 765 runs (`gh api repos/TapestryProtocol/tapestry/actions/workflows/test.yml/runs`, every run whose `run_attempt` is above 1). It has three more failed runs run again, none named in §15. Each first attempt failed in `stack-free-part (1)`, and `aburra16` started each second attempt:
     - **run 48679453366,** PR #334 (`A10.66-firmware-set-links`), 2026-12-11. It failed `no-password-on-a-shell-command-line`, two AC-2 cases. Its second attempt, at 00:43 UTC, was cancelled.
     - **run 49133281188,** PR #451 (`A11.19-search-and-results`), 2026-12-13. It failed NP11b. Its second attempt, at 16:27 UTC, passed.
     - **run 50557429264,** PR #510 (`feat/mcp-server-writes`), 2026-12-20. It failed NP11b. Its second attempt, at 00:28 UTC, passed.
   - **Why it blocks:**
     - The line is new in this round, and it answers round 1's Non-blocking 4.
     - It states a total and who started each second attempt. One API call disproves both.
     - It is the record of how often §15's rule was broken. The two NP11b runs show NP11b failing on CI, and turned green by a second attempt, a week before the 2026-12-21 failure that §15's NP11b bullet names. That is what §15's no-retry policy exists to stop.
   - **Asked change:**
     - name all nine runs, with the three above and their account, and correct the count and the sentence about who started them; or say plainly which period the list covers;
     - bring the story's Deviations line (`9-growing-file-never-arrives-whole.md:81`) into line with it.

     Optional: add the two earlier NP11b failures to that flake's ledger row, `2026-12-21-np11b-profile-dropped-under-load`.

### Non-blocking

1. **The `mcp-server-http` failure that §15 now names has no ledger row.**
   - Run 50958823094's first attempt failed one case, "L2: every POST body is capped: 16 KiB on the OAuth routes, 1 MiB on /mcp (H2)" (job 157316026749). Its second attempt passed at the same commit.
   - §15 says every flake found gets a ledger row. No row or OPEN.md line names this one. It isn't this story's flake.
   - **Asked:** a row for it, or the owner's word that it needs none.
2. **The CF16 row's ranges** (`ledger/2026-12-22-cf16-download-memory-near-cap.md:13–15`) are slightly off.
   - **"Story #9's runs: 119 to 148 MiB."** The cited logs give 118.6 to 143.5 MiB of peak RSS, or 119.0 to 143.7 of max RSS. No story #9 log reaches 148; the highest, 146.6, is in `phase3/before-1.log` and `before-3.log`, which the row doesn't cite.
   - **The CI and Linux ranges** ("110 to 116", "105 to 107") are max RSS, rounded. Their peak RSS is 108.9 to 114.3 and 104.7 to 105.3, while the list's heading says peak RSS.
   - The row's conclusion doesn't change. Optional: correct the numbers or the label.
3. **The CF6 row's wording** (`ledger/2026-12-22-cf6-refusal-lost-to-reset.md`):
   - **"About the same rate before and after #9"** (`:15`). On Linux the losses halved, 47 to 22 of 300, and on the Mac they rose, 60 to 77. The numbers are given, and "not caused by #9" holds, because neither change is consistent. Optional: say that instead.
   - **CF10's modes, "not measured"** (`:21`). CF10 sends `wrong-ct-415` and `proxy-413-html` a 5-byte file. With #9's CLI the whole request goes out in one write, after the CLI's last read, and before #9 the 5 bytes went out with the headers. Either way the server can't answer before the CLI's last write, so these modes likely can't hit the race. Optional: say so, so the next story doesn't chase them.
4. **My two files from this round aren't in the main checkout's copy yet:** `tmp/review9/throwing-preload.js` and `cf-suite-before-round2.js`. Copy them with the rest when the worktree goes.

### Harness friction
1. **Two sessions wrote story `test-suite-hermeticity` #9 for the same red check at once.** Each wrote its own ledger row and the same fix, and only the second branch's review caught it. That is the second such collision in a day, after CI17g. I found no ledger row on duplicate work on a shared red check; `2026-09-22-parallel-books-no-shared-line-recheck` is the nearest, and it is about two books' designs. It warrants a `meta` row.

## Round 2: verdict

- **Round 1's findings are answered,** and the new CF18 check does what it says. It turns a hang into a failure within seconds, without a clock.
- **The code is unchanged** apart from a comment, and the gate is clean on the tip.
- **One records line blocks.** §15's count of failed runs run again misses three, two of them NP11b failures turned green by a second attempt. It is a short fix, and nothing else needs to change for this story.
- **The story goes back to In Progress** until a round passes.

**CHANGES_REQUESTED**

## Round 3

**Date:** 2026-12-22
**Diff:** `git diff 61187279f 5b454025b`, after the round-2 review. Two commits:
- `8a0f1a1c8`: §15 names all nine failed runs run again (Blocking 1); §15 points `mcp-server-http`'s L2 at story `mcp-server` #6; the CF16 and CF6 rows' wording; a new meta row, `2026-12-22-red-check-fixed-twice-in-parallel`, for round 2's Harness friction; the story's Deviations line;
- `5b454025b`: the story's "Review round 2's findings".

No code or test changed: `git diff 61187279f 5b454025b -- clients test` is empty.

## Round 3: quality gates (run by reviewer, not trusted)

Same safe wrapper as before.
- [x] **The scoped gate on the tip,** the same 51 suites as rounds 1 and 2.

  `npm run gate:status -- --run 20261222T044539Z-62335-9710` (record path omitted):
  `20261222T044539Z-62335-9710 [ste9-review-r3] started 2026-12-22T04:45:39.470Z on 5b454025 — FAIL, exit 1, 594 passed, 1 failed, 41 skipped, 51/51 suites; failed: operations/cli-files-agent-through-cli`
  - **The one failure is CF6,** the open race in ledger row `2026-12-22-cf6-refusal-lost-to-reset`: "direct 403 upload; exit 3 … (EPIPE, after 131,109 bytes)". CF18 passed in the same run.
  - **Nothing it could judge has changed.** No code or test has changed since round 2's gate (`20261222T043120Z-61859-26fc` on `03458dfa`: 595 passed, 0 failed), and round 2 measured this race on both machines both before and after this story's code.
  - **The other 50 suites pass,** among them every suite that reads what this round changed:
    - `harness-lint` 85 of 85, which reads the new meta row's id and fields;
    - `ledger-row-ids` 6 of 6, `rollup-scanners` 33 of 33, `session-start` 32 of 32;
    - `live-link-checks` 26 of 26, `ci-test-job` 15 of 15, `gate-side-by-side` 29 of 29, `llms-txt` 12 of 12, `information-for-agents` 32 of 32 and `operations/graph/concept-integration` 32 of 32, which read OPERATIONS.md;
    - `harness-stats` 12 of 12.
  - **`safebin:`** appears 0 times.
- [x] **The coordinator's record reads back as stated.** `20261222T044231Z-31794-bc12 [ste9-r2fix]` on `8a0f1a1c`: exit 0, 282 passed, 0 failed, 41 skipped, 10 of 10 suites. Its log has no `safebin:`.
- [x] **The copies.** The main checkout's `tmp/review9/` matches the worktree's, including round 2's two files.
- [x] **`git diff --check 61187279f 5b454025b`:** clean.
- [x] **`bash scripts/harness-lint.sh`** on this commit's tree, run before the commit was made: `harness-lint: clean (0 violations)`.
- [ ] **AC5** still waits on the pull request's own CI run.

## Round 3: each round-2 finding

| Round 2 | What answers it | Checked by |
|---|---|---|
| Blocking 1: §15's count | "Nine failed runs were run again … by GitHub's history of the test workflow on 2026-12-22" (`OPERATIONS.md:1200`), with three new bullets and the accounts: `nousclawds4` four, `aburra16` three, `wds4` one, `vcavallo` one | The workflow's run history, queried again for this round: nine runs with a second attempt, the same nine, each started by the account §15 gives. The three new bullets match round 2's job logs: #334 failed two `no-password-on-a-shell-command-line` cases and its second attempt was cancelled; #451 and #510 failed NP11b and their second attempts passed |
| Non-blocking 1: `mcp-server-http`'s L2 | §15 says L2 is being fixed in story `mcp-server` #6 (`:1207`) | `origin/fix/mcp-http-oversized-body-drain` carries `engineering-team/stories/mcp-server/6-oversized-body-413-arrives.md` and ledger row `2026-12-22-mcp-http-oversized-body-reset`, which is about this L2 case ("every POST body is capped …") |
| Non-blocking 2: the CF16 row's ranges | Every range is now `maxRSS`, under a heading that says so | Recomputed from the cited logs: the parallel session's Mac runs 120.5 to 179.6, story #9's Mac runs 119.0 to 143.7, Linux 105.1 to 106.7, CI 109.5 to 115.5 MiB |
| Non-blocking 3: the CF6 row's wording | "The rate moved in opposite directions on the two machines … so #9 neither causes nor cures it"; CF10's 5-byte file "likely can't meet the race" | Reading it against round 2's figures |
| Non-blocking 4: the copies | Copied | `diff -rq` |
| Harness friction | Meta row `2026-12-22-red-check-fixed-twice-in-parallel`, open | Its two related rows exist. Its CI17g account holds: the dropped branch's tip, `28ff91747` (in the main checkout's `tmp/pruned-branches-2026-12-21.txt`), holds a story #7, an ADR 0005 and a review, and #545 merged. Its CF18 account matches the parallel review's Blocking 2 |

## Round 3: findings

### Blocking

None.

### Non-blocking

None.

### Nits

1. **The meta row tells CF18's collision from one side** (`ledger/2026-12-22-red-check-fixed-twice-in-parallel.md:11`). It says the first session's checks found nothing because the second branch was never pushed. But neither branch was pushed, and the case on record is the other way round: the second session checked open pull requests, remote branches and the ledger at each gate, and missed this unpushed branch. Optional: "Neither branch was pushed, so neither session's checks of open pull requests, remote branches and staging's ledger could find the other."
2. **§15 now names a story that isn't on staging yet** (`OPERATIONS.md:1207`). `mcp-server` #6 is on a pushed branch with no pull request. If this pull request merges first, the pointer leads nowhere on staging until #6 merges. No change asked. Keep it in mind if #6 is dropped.

### Harness friction
1. None new.

## Round 3: verdict

- **Round 2's blocking finding is answered.** §15 names all nine failed runs run again, with the right accounts, as of the date it gives. The new NP11b sentence is true.
- **Every non-blocking item is answered** in the records. The meta row stands up against the repository and the pruned-branch record.
- **The gate's one failure is CF6's recorded race,** on a tree whose code and tests haven't changed since round 2's clean gate. CF18 passed.
- **Two nits are optional.** The story goes back to Done.
- **AC5,** the pull request's own CI run, is still the last check. Under §15 a CF6 failure there gets no second attempt; it goes to the owner with its row.

**PASS**
