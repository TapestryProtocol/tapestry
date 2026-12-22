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
