# Review: Story 10 — The file suite's fault server reads a refused upload before it closes, so CF6's 403 always arrives

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff 9c9ab125d a9a31a9ff`. The base, `9c9ab125d`, is the `origin/staging` commit merged in at `cf0ccfd76`. Four commits:
- story `945433821`: the story and the epic's item 10;
- failing tests `a8349dfc7`: CF20, `rawUpload`, the `startFaultServer` export and the test plan;
- merge of staging `cf0ccfd76`: `git diff 9c9ab125d cf0ccfd76` holds only the two commits above, so the merge brings in nothing else;
- implementation `a9a31a9ff`: `refuseUpload` and the four modes that call it, the suite's header, OPERATIONS.md §15's CF6 bullet, the ledger row closed, and the story's Deviations and Evidence.

The implementation commit changes no test. `git diff a8349dfc7 a9a31a9ff` on the suite touches only the header comment, `HTTP_OPS`, `refuseUpload` and the four fault-server modes. CF20 and `rawUpload` are as the Tester committed them.

**Architecture:** skipped as obvious at the planning gate. The behaviour copied is ADR `graph-operations-first-slice/0131`'s, Option A: answer first, then drain within the bounds.
**Independent check:** not applied (it's optional for a code story).

## Quality gates (run by reviewer, not trusted)

This machine never runs the full `npm test`, because its local container is a live instance. Every run on the Mac went through the safe wrapper (`tmp/cf6/safe/safe-run22.sh`, or `safe-run.sh` with `NODE_BIN`):
- stub `curl` and `docker` first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset.

The Linux runs used a `node:22` container (Node 22.24.0, kernel 6.8), with `--network none`, uid 501, the worktree mounted read-only, and story #9's `node_modules` mounted read-only where the symlink points. My harness and logs are in the session scratchpad. The harness runs only the suite cases I name, optionally from an older commit's copy of the suite, compiled at the suite's own path. Inside a container it was fed on stdin, so nothing was written to the worktree except the gate engine's own record under the git-ignored `tmp/gate-runs/`.

- [x] **The scoped gate:** the Implementer's 15 suites (`tmp/cf6/phase4/gate-suites.txt`), through the checkout's own engine via `tmp/cf6/phase4/scoped-gate.sh ste10-review`.

  `npm run gate:status -- --run 20261222T064754Z-59566-7d08` (record path omitted):
  `20261222T064754Z-59566-7d08 [ste10-review] started 2026-12-22T06:47:54.595Z on a9a31a9f+dirty — FAIL, exit 1, 386 passed, 3 failed, 45 skipped, 15/15 suites; failed: router-stream-limit-on-connect`
  - **`+dirty`** comes only from the uncommitted `node_modules` symlink (the story's Deviations). `git status --short` shows nothing else.
  - **The 3 failures** are P1 to P3 of `router-stream-limit-on-connect`. Each gives "sed: 1: … invalid command code f", from this Mac's BSD `sed`. That is open ledger row `2026-10-09-router-patch-sed-macos`. The diff doesn't touch the patch script, and the Implementer's Linux run passed that suite 26 of 26 (`tmp/cf6/phase4/linux-router-stream-limit.log`). It matches the Implementer's record `20261222T055411Z-91354-b5a4` count for count.
  - **Every other suite passed:** among them `operations/cli-files-agent-through-cli` 20 of 20 and `operations/refused-upload-drain` 6 of 6. §15's readers passed (`ci-test-job`, `gate-side-by-side`, `live-link-checks`, `llms-txt`, `information-for-agents`, `container-apt-refresh` and `operations/graph/concept-integration`), and so did the records' readers (`harness-lint`, `session-start`, `ledger-row-ids`, `rollup-scanners` and `harness-stats`).
  - **`safebin:`** appears 0 times.
  - **The list is complete for what the diff touches.** I grepped every suite that reads OPERATIONS.md for flake or re-run wording. Of the eight that matched but are left out, five read `docs/GRAPH_OPERATIONS_CATALOG.md`, `reconciliation-rearchitecture` reads a different OPERATIONS.md section (its T11), and the two `tagging-edges-*` suites match only on words in their test names. None reads §15. `operations.test.js`'s T1 requires only that a suite under `test/operations/` export `run()`, and an extra export doesn't change that.
- [x] **The file suite alone at HEAD** (Mac, Node 22.23.1): 20 of 20, 17.3 s, `safebin:` 0.
- [x] **`refused-upload-drain` alone** (Mac): 6 of 6.
- [x] **Before: CF20 against the failing-tests commit's fault server.** I ran `a8349dfc7`'s suite through the harness, with CF6 and CF20 only.
  - CF20 failed in every part, for every mode: the 413 and 302 had no Content-Length, each mode closed 0 to 1 ms after its answer with 16,384 of 131,109 bytes sent, each stalled sender was closed 0 to 1 ms after its answer, and each endless sender was cut off after 327,680 bytes.
  - CF6 lost its 403 in the same run ("EPIPE, after 131,109 bytes"), which is the flake itself.
- [x] **AC3, the probe at HEAD** (`tmp/cf6/cf6probe.js`, `HANDLER=suite`, the real CLI, CF6's 131,109-byte upload):
  - Mac: Node 22.23.1, 100 of 100 in 12 s; Node 24.18.0, 100 of 100 in 11 s and then 200 of 200; Node 26.13.1, 100 of 100 in 16 s.
  - Linux `node:22`, using `tmp/cf6/phase4/linux-probe.sh`: 300 of 300.
  - Control, the old handler (`HANDLER=copy`): Node 24 on the Mac lost 19 and 21 of 100 in two blocks, and Linux lost 2 of 100.

  So on the platforms where the old handler loses the 403, the suite's server lost none in 800 runs (500 on Node 24, 300 on Linux). A block of 100 takes 11 to 16 s, so the CLI never waits out the 2 s bound.
- [x] **CF20 under load** (Mac; Linux with a CPU cap):
  - Mac, 16 CF20-only copies side by side: 16 of 16 passed, 3.1 s each, instance start included.
  - Linux with `--cpus=2`, six copies side by side, three rounds: 18 of 18 passed, 5.3 to 5.7 s each.
  - Linux with `--cpus=1`, two busy-loop burners and the whole file suite running beside them, four copies side by side, two rounds: 8 of 8 passed, 12.4 to 12.8 s each. The whole suite passed 20 of 20 under that load, CF6, CF10 and CF12 included.
- [x] **The Implementer's and Tester's records reproduce.**
  - The probe outputs give the story's table exactly. In `phase4/probe-mac.out`, each Node's three blocks are 100 of 100, taking 13 to 20 s. The controls are 0 of 100 lost (`before-copy-probe.out`), 14 of 100 (13 + 1, `probe-mac-control-copy.out`), 2 of 100 (`before-copy-probe-node26.out`), and 4 of 100 on Linux (`probe-linux.out`). The Linux suite blocks are 300 of 300.
  - `phase4/after-{1,2,3}.log`: 20 of 20, in 19.16, 19.31 and 19.28 s. `linux-suite.log`: 20 of 20.
  - `phase3/before-{1,2,3}.log`: CF20 fails in each run, and CF6 also fails in run 3. Each mutant log fails only CF20, and `prototype.log` gives 20 of 20.
  - No log has a `safebin:` line.
- [x] **`bash scripts/harness-lint.sh`:** clean (0 violations) at HEAD. With this review file in place it reports one violation, which is expected: L1, "review … is PASS-final but story status is 'In Progress'". The story's `**Status:** Done`, flipped in the review commit, clears it (On PASS, below).
- [ ] **AC5, CI,** waits on the pull request's own run, which §15 says is never run again.
- [ ] _Playwright: not applicable (no browser or UI change)._
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] **AC1, each early-answer mode reads the whole body before it closes.** CF20's first part (`test/operations/cli-files-agent-through-cli.test.js:1537–1559`) covers all four modes, each on its own connection:
  - it reads the whole answer by its Content-Length and checks that it is the mode's own;
  - after 16 KiB and a 250 ms pause, nothing has ended, closed or errored;
  - after the rest, the connection ends with a FIN and no error.

  Step 1 makes step 2 non-vacuous, since the handler must have answered. It fails on the old server and passes on the fix (my before-run, and HEAD).
- [x] **AC2, the instance's bounds.** CF20 reads `REFUSED_BODY_DRAIN_BYTES` and `REFUSED_BODY_DRAIN_MS` from `src/operations/http.js` itself (`:1532`), so it follows the instance if the bounds move.
  - **Time:** close 1.5 to 4.5 s after the answer, the same window RD4 holds the instance to (`test/operations/refused-upload-drain.test.js:553`).
  - **Bytes:** at least 8 MiB and under 32 MiB written. Linux loopback buffers here are at most 6 MiB to receive and 4 MiB to send, so a correct server leaves about 14 MiB to spare.
  - The Tester's mutants for an unbounded drain and for no byte bound each fail CF20.
- [x] **AC3, CF6's 403 is never lost.** The probe ran against the suite's own server through the export, not against a copy. The Implementer's 1,200 runs reproduce from the logs, and I added 800 of my own, 500 of them on the Mac and 300 on Linux. None was lost (Quality gates).
- [x] **AC4, nothing else changes.**
  - CF6, CF10 and CF12 are untouched (`git diff` shows no change to them) and pass.
  - `clients/` and `src/` are untouched.
  - Only the four early-answer upload modes changed. Download modes, `drop-mid`, `stall-response`, `answer-when-whole`, `slow-ok` and the sign-in routes are as they were.
  - The 403 and 415 keep their headers (`Content-Type: application/json`, Content-Length, `Connection: close`). Only the 413 and the 302 gain a Content-Length, as the Deviations say.
  - Suite time: 17.3 to 19.3 s on the fix, against 16.5 to 19.9 s in the before logs. CF20 alone takes about 3 s with the instance start.
- [ ] **AC5, CI passes it.** This waits on the pull request's own run.
- [x] **AC6, the records.** The ledger row is DONE, and its Done line states the fix accurately. §15 names CF6, its row and its fix at the root. The suite's header (`:15–17`, `:43–45`) says the fault server refuses as an instance does. See Non-blocking 1 for a stale paragraph in the ledger row, and Nit 1 for §15's figures.
- [x] **No behaviour beyond the story.** The `startFaultServer` export is a recorded Deviation, used by the probe, and requiring the suite still runs nothing (`require.main` guards `runAll`).

## ADR adherence

- [x] **Matches ADR 0131's Decision, Option A.** `refuseUpload` (`:439–459`) mirrors `answerJson` (`src/operations/http.js:134–159`):
  - the whole answer, with its length and `Connection: close`;
  - then the instance's own exported `drainRequestBody`, with its default bounds;
  - then `res.end()`, or the socket destroyed once a bound is passed.

  It doesn't copy `answerJson`'s `hasUnreadBody` short-circuit, but `drainRequestBody` returns at once for a request that's already whole, so the behaviour is the same.
- [x] **Layering:** a test fixture requiring `src/operations/http.js` in-process, as `refused-upload-drain`, `operationsHarness` and several lifecycle suites already do. `http.js` and its config modules do nothing when loaded (I checked `lib/config.js` and `src/utils/config.js`).
- [x] **No new dependencies:** `net` is a Node built-in.

## Concept-graph integrity

- [x] No concept, handle or firmware is touched.
- [x] No firmware reinstall is needed.
- [x] Not applicable: there is no domain code to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets. The raw request's `Cookie: connect.sid=fault-ok` is the fault server's fixture value, which the upload route doesn't read.
- [x] No debug logging or `console.log` added.
- [x] No commented-out code.
- [x] **Error paths:** `req.on('error')` is swallowed, as in `answerJson`. A failed answer write skips the drain. `res.end()` and `res.destroy()` are guarded against an already-closed response. A peer that closes after reading the answer, as the real CLI does, ends the drain at once through its `socket-end` and `socket-close` handlers, which the probe's timing confirms. Every `rawUpload` socket has a guard (8 s by default, 64 MiB on the pump), so no CF20 failure can hang the suite.
- [x] **Concurrency and timing:** CF20's verdicts hold a wide margin, not a timing-free one. See Non-blocking 2. Load runs down to one CPU with burners passed every time.
- [x] **Security:** test-only code, bound to `127.0.0.1`.

## House rules check

- [x] Concept Graph API authority respected (not applicable: nothing domain-level).
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence *(when the story traces to a PRD)*

- [x] Not applicable: no PRD and no UI.

## Findings

### Blocking

None.

### Non-blocking

1. **The ledger row's "Fix direction" paragraph is now labelled done, but it describes the order this story rejects** (`ledger/2026-12-22-cf6-refusal-lost-to-reset.md:21`).
   - **It says:** "Fix direction (done in story #10; see Done). Have the fault server's `forbidden-403` mode drain the body **before it answers**, as the instance's drain helper does."
   - **What's true:** the instance answers first and drains after. Draining first is ADR 0131's rejected Option B (`0131-instance-drains-refused-upload-body.md:27`), and it is the Tester's mutant that CF20 fails ("Drain before answering", test plan `:60`).
   - The same paragraph also asks for "a check that repeats the upload enough times". The story instead used a deterministic raw-socket case (CF20), with the repeated upload as an off-suite probe.
   - The Done line above it (`:7`) is accurate, but a reader who stops at "done in story #10" takes away the wrong order, and a wrong claim about the instance.
   - **Where it came from:** the wording is the "Asked" of the story #9 review (`engineering-team/reviews/test-suite-hermeticity/9-growing-file-never-arrives-whole.md:154`). A reviewer's phrase went into the record, and is now endorsed as done (`roles/reviewer.md` step 10).
   - **Asked:** either mark the paragraph as the direction first written, superseded by the Done line, or correct it to "answer first, then read the rest of the body within the instance's bounds before closing". Optionally note that the check became CF20 plus the probe.
2. **CF20 leaves a wide margin on timing, but its verdict still depends on timing** (`test/operations/cli-files-agent-through-cli.test.js:1555`, `:1582–1583`).
   - The byte-bound part fails at `written < BOUND_BYTES` if the server's 2 s time bound fires before 8 MiB cross loopback.
   - The first part's clean-end check fails if the rest of the body doesn't arrive within 2 s of the answer.
   - RD3, the instance's own byte-bound case, asserts no lower bound, so it doesn't depend on that race; CF20 does.
   - The margin is large: 8 of 8 passed on one CPU with two busy-loop burners and the whole suite running beside them. So this isn't a flake I could produce.
   - Under §15, though, a red CF20 on CI gets no second attempt, and today's message (`:1583`) doesn't say which bound cut the sender off.
   - **Optional:** put the milliseconds since the answer into the endless-sender message. A slow runner's cut by the time bound would then read differently from a broken byte bound.

### Nits

1. **§15's CF6 bullet quotes the larger, older figure, and puts the CI history more firmly than the ledger does** (`OPERATIONS.md:1200`).
   - "A probe of only that upload lost 47 of 300 on Linux" is the figure with the CLI before story #9. With #9's CLI, now on staging, it was 22 of 300 (story `:16`, and the ledger row's "Not caused by story #9").
   - "It never failed a CI run" is stronger than the ledger's "No ledger row records a CI run failing on it" (`:9`).
   - Optional: "lost 47 of 300 on Linux with the CLI before story #9, 22 with #9's", and "No CI run is known to have failed on it".
2. **"15.4 to 19.9 s before" has no log** (test plan `:55`, story `:125`). The three before logs show 19.9, 17.4 and 16.5 s.
3. **`:1532` builds `path.join(ROOT, 'src/operations/http.js')` again,** though `:67` already names it `HTTP_OPS`.

Checked and not a finding:
- The nginx claim in `refuseUpload`'s comment holds: nginx's 413 carries a Content-Length, and its lingering close reads on before closing.
- The 302's empty answer flushes its head before the drain (`:454`).
- No test changed after `a8349dfc7`.
- The epic's item 10 is accurate.

### Harness friction

1. None new. The scoped gate list was again built by hand, and I checked it (Quality gates). Ledger row `2026-11-21-scoped-gate-lists-built-by-hand` already records that.

## Verdict

- **The root cause is right.** The fault server closed with the body unread, so the kernel's reset could discard the answer. The instance stopped doing this in story #131, and the fault server never followed. On the old server I reproduced both CF20's failure and CF6's lost 403.
- **The fix copies the instance, not an approximation of it.** It uses the instance's own `drainRequestBody` and its bounds, in ADR 0131's order. The 413 and 302 now say their length, as the instance's refusals and a proxy's do.
- **CF20 tests what the story asks and can't pass vacuously.** Each part first proves the handler answered. It fails on the old server in every part, and the Tester's five mutants each fail it. Its timing margin held down to one loaded CPU.
- **AC3 holds.** The suite's server lost none of 2,000 probe runs between the Implementer and me, where the old handler loses up to 21 in 100.
- **Nothing else changed.** CF6, CF10, CF12, the CLI and the instance are untouched, and the rest of the suite passes.
- **The gate matches the Implementer's record,** and its only failures are the known BSD `sed` row.
- **Nothing blocks.** Non-blocking 1 is a stale record paragraph, Non-blocking 2 an optional diagnostic, and the nits are optional. AC5 is the pull request's own CI run, which under §15 gets no second attempt.

**PASS**

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Not done here: the session that launched this review asked me to write only this file and not to commit. The status flip and the review commit are left to it.
- [x] Completion detection performed; the result is in the chat, not this file.

## Round 2

**Date:** 2026-12-22
**Diff:** `git diff 3dae828a5 37fd54c7e`, after the round-1 review commit `3dae828a5`. Four commits:
- `a4b7a8eaa`, test: CF20's failure messages (Non-blocking 2, Nit 3);
- `fcddedc1c`, records: the ledger row's fix direction (Non-blocking 1), §15's CF6 bullet (Nit 1), and the before times in the story and test plan (Nit 2). It also corrects the whole-suite figure in §15 and the story, which the Implementer found;
- `937b833f8`, merge of `origin/staging` at `3a3e6c303` (#577, #582, #580);
- `37fd54c7e`, records: one story bullet for the scoped gate's rerun.

The merge changes none of this story's files. `git diff fcddedc1c 937b833f8` is empty for the suite, `refused-upload-drain`, `src/operations/http.js`, `clients/cli/src` and `bin`, the suite helpers, OPERATIONS.md, the ledger row, and the story, epic and review folders. Its one change near the CLI is two doc lines in `clients/cli/skill/SKILL.md` about graph operations, and the file suite passes on the merged tree (below).

## Round 2: quality gates (run by reviewer, not trusted)

The same safe wrapper as round 1. My mutants were compiled from scratchpad copies of HEAD's suite, so the worktree was never changed. `git status --short` shows only the `node_modules` symlink before and after.

- [x] **The scoped gate on HEAD,** with the same 15 suites, via `tmp/cf6/phase4/scoped-gate.sh ste10-review2`.

  `npm run gate:status -- --run 20261222T125503Z-73762-de5f` (record path omitted):
  `20261222T125503Z-73762-de5f [ste10-review2] started 2026-12-22T12:55:03.481Z on 37fd54c7+dirty — FAIL, exit 1, 386 passed, 3 failed, 45 skipped, 15/15 suites; failed: router-stream-limit-on-connect`
  - The 3 failures are P1 to P3 again, each from BSD `sed`'s "invalid command code f", under open ledger row `2026-10-09-router-patch-sed-macos`.
  - Every other suite passed, `safebin:` appears 0 times, and `+dirty` is again the `node_modules` symlink.
- [x] **The Implementer's gate record reads back as the story says.** `gate:status --run 20261222T124922Z-21437-3f2f` gives "[ste10-round1] … on 937b833f+dirty — FAIL, exit 1, 386 passed, 3 failed, 45 skipped, 15/15 suites".
  - Its log, `round2/scoped-gate.log`, is exactly as long as round 1's. Comparing the two, though, they differ only in the run id, temp-folder names and timings, so it is a separate run.
- [x] **The file suite at HEAD** (Mac, Node 22.23.1): 20 of 20, 16.7 s, `safebin:` 0.
- [x] **The round's own logs:** `round2/after-1.log` and `after-2.log` give 20 of 20 in 16.66 and 16.65 s, and `round2/linux-suite.log` gives 20 of 20. None has a `safebin:` line.
- [x] **The new messages, checked with my own mutants** of HEAD's fault server, CF20 only, each affecting the endless sender only:
  - **Slow reader,** with reads paused 100 ms apart: cut off after 2.36 to 3.15 MiB, 2,001 to 2,002 ms after the answer, each with ", so here the time bound came first".
  - **No byte bound:** cut off after 67,108,864 bytes, the 64 MiB cap, 2,001 to 2,002 ms after the answer, with no such note.
  - **Stuck,** where the server stops reading and never closes: see Nit 1.

  The Implementer's two mutant logs show the same split, at about 4 MiB and at the 64 MiB cap.
- [x] **`bash scripts/harness-lint.sh`** with this section in place: clean (0 violations). The story is `**Status:** Done` from the round-1 review commit, so round 1's expected L1 is gone.
- [ ] **AC5, CI,** still waits on the pull request's own run, which §15 says is never run again.

## Round 2: each round-1 finding

1. **Non-blocking 1, the ledger row's fix direction: fixed** (`ledger/2026-12-22-cf6-refusal-lost-to-reset.md:21`).
   - It now says "answer first, then read the rest of the body within the instance's bounds before closing", and that draining before answering is ADR 0131's rejected option. That is Option B at `0131-instance-drains-refused-upload-body.md:27`, and the test plan's failing "Drain before answering" mutant (`:60`).
   - Its note on where the old wording came from is accurate: the story #9 review's "Asked", `9-growing-file-never-arrives-whole.md:154`.
   - It now names CF20 as the check and the probe as kept outside the suite, which is what happened.
2. **Non-blocking 2, CF20's messages: fixed** (`test/operations/cli-files-agent-through-cli.test.js:1588`, and the clean-end message at `:1560`).
   - The endless sender's message gives the bytes, the milliseconds since the answer, both bounds, and the time-bound note when it applies. My slow-reader and no-byte-bound mutants read apart as asked.
   - The assertions are unchanged: the diff changes only the two `problems.push` strings and adds a `const ms` beside one of them.
3. **Nit 1, §15's figures: fixed** (`OPERATIONS.md:1200`). It now says "No CI run is known to have failed on it", and "47 of 300 on Linux with the CLI before story #9, 22 of 300 with #9's". Both match the ledger row's "Not caused by story #9".
4. **Nit 2, the before times: fixed.** Story `:125` and test plan `:55` now say 16.5 to 19.9 s, matching `phase3/before-{1,2,3}.log` (16.543, 17.367 and 19.904 s).
5. **Nit 3, `HTTP_OPS`: fixed** (`:1532`).
6. **The Implementer's own find, the whole-suite figure: correct as fixed.**
   - §15 (`OPERATIONS.md:1200`) and the story (`:18`) now say 2 of 4 on this Mac and 1 of 3 on Linux. That is exactly what the ledger row's "What was seen" records (`ledger/2026-12-22-cf6-refusal-lost-to-reset.md:9–12`): "Linux (`node:22` container): 1 of the review's 3 runs. This Mac: 2 of 4 runs on 2026-12-22."
   - "3 of about 8" had no source in the row, and I didn't flag it in round 1, so this catch is the Implementer's.
7. **§15 after the merge** keeps both L2 (`OPERATIONS.md:1199`, from #581) and CF6 (`:1200`), in that order, after RW7, CI17g, NP11b and CF18. §15's lead-in carries no count that the new bullet would make stale.
8. **The story's "Review round 1" bullet** (story `:142–145`) matches the commits and logs:
   - the mutants were cut at about 4 MiB and at the 64 MiB cap, each about 2,000 ms after the answer;
   - the after logs give 20 of 20;
   - the gate record is as quoted above;
   - the reworded line at `:101`, "review round 1 changed only CF20's failure messages", is true.

## Round 2: findings

### Blocking

None.

### Non-blocking

None.

### Nits

1. **The time-bound note also prints when the suite's guard, not the server, ended the sender** (`test/operations/cli-files-agent-through-cli.test.js:1588`).
   - My "stuck" mutant stops reading and never closes. It printed "cut off after 917,504 bytes written, 7,998 ms after its answer (by the suite's guard); … or stops at 2,000 ms, so here the time bound came first".
   - The server's time bound never fired there. The note's condition, `ms >= BOUND_MS - 500 && up.st.written < BOUND_BYTES`, is also true at the guard's 8 s.
   - "(by the suite's guard)" in the same message still tells the reader the truth, and the slow-runner case the fix is for reads correctly. So this is a corner of the message, not of the check.
   - Optional: add `!up.st.guard &&` to the note's condition.

### Harness friction

1. None new.

## Round 2: verdict

- **Every round-1 finding is fixed, and each fix holds as a fresh claim.** That includes the ledger sentence, whose wrong wording came from a review, and the Implementer's own correction of the whole-suite figure, which I checked against the ledger row.
- **CF20 checks what it checked before.** Only its failure messages changed, and the new messages tell a slow runner apart from a missing byte bound, as asked.
- **The staging merge leaves this story's files alone,** and §15 keeps both L2 and CF6.
- **My own gate on HEAD matches the Implementer's** count for count, with only the known BSD `sed` failures.
- **Nothing blocks.** The one nit is an optional one-token change to a message.
- AC5 is still the pull request's own CI run, with no second attempt under §15.

**PASS**

## Round 2 fix check

**Date:** 2026-12-22
**Diff:** `git diff 967329dc7 d56180115`: one commit, `d56180115`, after the round-2 review commit.
- `test/operations/cli-files-agent-through-cli.test.js:1588`: the time-bound note's condition now begins `!up.st.guard &&`.
- The story's "Review round 1" bullet (`:143`) gains one sentence about the change.

Nothing else changed. The change is inside the message template, so the assertion's condition (`:1586`) is untouched.

- [x] **Round 2's Nit 1: fixed.** I reran my own mutants on HEAD, built from scratchpad copies with CF20 only, through the safe wrapper. The worktree didn't change.
  - **Stuck,** where the server stops reading and never closes: cut off after 1.0 to 1.6 MiB, 7,997 to 8,000 ms after the answer. Each message says "(by the suite's guard)" with no time-bound note. Before the fix, this same mutant printed the note, because it stayed under 8 MiB.
  - **Slow reader,** with reads paused 100 ms apart: cut off after 2.3 to 3.1 MiB, 2,000 to 2,002 ms after the answer, and still gets ", so here the time bound came first".
- [x] **The Implementer's evidence:** `round2/nit-mutant-slow-reader.log` keeps the note. `round2/nit-mutant-stuck.log` drops it, but that mutant wrote 11.7 to 12.6 MB, over 8 MiB, so it wouldn't have shown the note before the fix either, as the coordinator noted. My stuck mutant, which stayed under 8 MiB, is the one that tells the fix apart from the old code.
- [x] **The file suite at HEAD** (Mac, Node 22.23.1): 20 of 20, 16.6 s, `safebin:` 0. `round2/after-3.log` also gives 20 of 20.
- [x] **The story's new sentence** says what the commit does and cites the right logs.
- [x] **`bash scripts/harness-lint.sh`** with this section in place: clean (0 violations).
- [ ] **AC5, CI,** still waits on the pull request's own run.

No new findings. The round-2 verdict stands.

**PASS**
