# Review: Story 5 — Adopt automatically when an item of a watched DList arrives

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-09
**Diff:** `git diff origin/staging...HEAD` (merge base `36d2cbb93`, HEAD `515792b93`), branch `feat/dlist-watchlist`. The story `5a63410cd` and ADR `8eb46a5aa` commits were approved at their gates. Two commits are under review:
- `1cc7bb4fe`: the test plan, the five new suites (AS1–AS17, AE1–AE32, AW1–AW10, AA1–AA13, AR1–AR13), the six catalog-count pins moved to 70, and three `test/registry.js` lines. ADR Amendment 1 was ratified in `f6e3dbf8e`.
- `515792b93`: the implementation. `src/pipeline/auto-adopt/{run.sh,index.js,store.js}`, `src/operations/catalog/lifecycle/{_autoAdopt.js,auto-adopt.js,auto-adopt-results.js}`, the `subscriptionId` option on `src/pipeline/tagging-edges/realtime/subscription.js`, the lifecycle line in `groups.js`, `[program:auto-adopt]` in `docker/supervisord.conf`, the catalog rows, OPERATIONS.md § 12.10, and the story's 12 Deviations.

**Against:**
- story [`5-adopt-automatically-when-an-item-arrives.md`](../../stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md): AC1–AC6 and its 12 `## Deviations`;
- ADR [`dlist-watchlist/0005`](../../decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md): Decisions 1–11, the owner's seven ratified answers, and Amendment 1 (Test Design, ratified);
- test plan [`5-…test-plan.md`](../../stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.test-plan.md).

**Safety.** This Mac's `tapestry` container is the live agent-memory instance, and port 7777 is a live tunnel. I ran no full `npm test`, made no curl to localhost, ran no docker, ran neither `run.sh` nor `index.js` for real, and touched nothing under `/var/lib/brainstorm`. Every node process went through `tmp/dlist-watchlist-4/safe-run.sh`, one suite per process. No run printed a `safebin:` line. My probes ran in the session scratchpad. They used a stub `node` and `flock` for the wrapper, and fake deps, a fake clock and a temp `AUTO_ADOPT_STATE_DIR` for the engine and store, with `net.connect` replaced by a thrower. Nothing in the repository was edited except this file.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, 27 suites, each in its own process through the wrapper. There is no `gate:status` line, because the gate runner wasn't used: the brief asked for one suite per process with the given command line. The result is **785 passed, 0 failed, 1 skipped**. The suites, chosen from the diff:
  - **The five new suites:** `auto-adopt-store` 17/0, `auto-adopt-engine` 32/0, `auto-adopt-wrapper` 10/0, `operations/lifecycle/auto-adopt` 13/0, `operations/lifecycle/auto-adopt-results` 13/0.
  - **The six re-aimed count pins:** `graph/adopt` 68/0, `graph/declare-shared` 14/0, `graph/enumerate` 31/0, `graph/list-misfits` 25/0, `graph/mark-field` 17/0, `rules/check-brain` 66/0.
  - **Standing rules:** `operations/write-path` 13/0 (W1: the new lifecycle write keeps `run`; W11), `test/operations.test.js` with `{ discovered: 'separately' }` 49/0 (L1, L4, H5, H6, C5, T1), `operations/lifecycle/status` 9/0 (the group's line changed).
  - **The shared `subscription.js` and `state.js`:** `tagging-edges-realtime-subscription` 8/0 (the RSUB pins, unchanged), `-engine` 83/0, `-wrapper` 25/0, `-resilience` 30/0, `-routes` 64/0, `tagging-edges-state-routes` 64/0.
  - **New routes and admin writes:** `openapi-coverage` 13/0, `admin-action-sweep` 9/0, `admin-action-sweep-access` 13/0, `admin-action-sweep-named` 6/0, `external-cli` 53/0.
  - **Registry and test files:** `stack-free-npm-test` 6/0/1, `gate-result-record` 34/0.
  - **The one skip** is `stack-free-npm-test` G2, which needs a reachable control panel. The wrapper's dead endpoints make it skip by design.
- [x] **Reviewer probes**, each run through the wrapper:
  - **Wrapper, a switch the engine refuses.** The first line of `switch.json` held `"on":true` with `"sweepMinutes":0`, using a stub `node` that exits 0. The wrapper started node **496 times in 3 s**. The real engine, given that file, read it as unreadable and off and ended `done 0` after **62 ms**, having rewritten `results.json` and `status.json` (Blocking 1).
  - **Engine, a subscription refused before EOSE** (`filter refused (NOTICE)`, every time), fake clock, 3 h. There were **721 subscribes and 0 adopt calls**. `problem: null`, `lastSweep: null`, `nextSweepDueAt: null`, and `problems: []` (Blocking 2).
  - **Engine, an arrival refused 400.** An item whose d tag is longer than adopt's 2,000-character `item` input set `status.problem` to `adopt-failed` until the next covered sweep, an hour later (Non-blocking 1).
  - **Store, the record at scale.** 10,000 adopted items and one sweep gave **20,000 lines** (each adoption plus a `skipped already-adopted` line), 10.5 MB on disk. With 12,000 adopted items, every sweep dropped 4,001 lines and re-added as many at the top. The 50 newest lines were all `already-adopted` skips, the newest adoption sat at index 7,999, and `dropped` rose 4,001 a sweep (Non-blocking 2).
  - **Deviation 4:** a covered sweep's next due was 13:00; switching to 15 minutes re-timed it to 12:15. As stated.
  - **Deviation 5:** a Watchlist read that throws mid-sweep ended it `covered: false`, `adopt-failed` "the sweep failed: Neo4j down", with the next due 5 minutes later. As stated.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`, run with `safebin` first on PATH, before and after this file was written.
- [ ] `npm run test:playwright`: not applicable (no UI).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] **AC1 (on arrival):** AE3, AE5–AE7, AE23, AE29, AE32. The engine passes only the ref, `keyOf(e).address || e.id` (`index.js:157–160`), and calls `graph adopt { item }` in-process as `local` (`index.js:345–352`). So the outcome is a manual `--item`'s.
- [~] **AC2 (sweeps on a schedule):** AE4, AE8–AE10, AE12, AE21, AE22. Gap: with watched headers, the first sweep, and every sweep after it, waits for the live subscription's first EOSE (`index.js:132`, `:328–332`). A subscription that never reaches EOSE means no sweep ever runs (Blocking 2).
- [x] **AC3 (the Watchlist as it is now):** AE13–AE15, AE30, AE32. The headers are re-read at each sweep's start, and the engine re-subscribes when they change (`index.js:247–257`).
- [~] **AC4 (what it did):** AR3–AR5, AR9–AR12, AS6–AS15, AE11, AE16–AE20, AE27, AE28. Two gaps:
  - the fourth bullet, "an error that stops the trigger shows with its words", fails for a subscription refused before EOSE (Blocking 2);
  - the third bullet's aim, that hourly sweeps don't bury the adoptions, fails past 10,000 adopted items (Non-blocking 2).
- [x] **AC5 (on and off):** AA2–AA10, AR2, AE2, AE16, AE17, AE25, AW1–AW6. Off on a new instance, the setting kept in a file on the volume, and not-set-up writing nothing all hold.
- [x] **AC6 (beside manual adopts, written down):** AD43 together with AE29 (the same in-process `graph adopt`, whose lock re-checks), AA12, AR13 and AA13. **The live check is outstanding.** As the story says, it waits for the owner's image roll and his published rank recalculation. It is a post-deploy step, not something this diff can show.
- [x] **No behaviour beyond the story,** except as the Deviations record.

## ADR adherence

- [x] **Files match the Implementation notes.** `adopt.js`, `_adopt.js`, `_rank.js`, `write.js` and `changes.js` are unchanged (`git diff --stat` is empty for them). No registry task. No router-stream change.
- [x] **Decision 1, the program.**
  - The supervisord block has exactly Decision 1's keys (AW10).
  - `run.sh` takes `flock -n 8`, idles while the switch's first line lacks `"on":true`, sources the conf only in the subshell (`run.sh:50`), caps the heap at 256 MB, puts no secret on any argv, and has no `set -e`. It is Bash 3.2-compatible (AW9).
  - `main()` refuses unless `lockHeld(8)` (`index.js:375`).
  - **The backoff rule** ("only after a non-zero exit") is Decision 1's own, and it is what Blocking 1 is about.
- [x] **Decision 2, the switch.** Canonical compact form (`store.js:55–65`), written through `writeAtomic`, folder 0700 and files 0600 (AA3). Missing reads as off at 60; unreadable reads as off with `unreadable` (`store.js:84–89`).
- [~] **Decision 3, arrivals.** The subscription and filter (AE3), refs only, the queue as a set, the 1→15 s reconnect and re-subscribing on a header change are as stated. A1.5 raises `relay-unreachable` only for `connection refused` (`index.js:139`). The implementation follows A1.5, but that leaves every other close before EOSE silent (Blocking 2).
- [x] **Decision 4, sweeps.**
  - Never two at once (`index.js:207–212`, `:281–287`).
  - `next` is followed with `after` when given (`index.js:235–237`).
  - `not-watched-list` ends only that header (`:224`), and `crowded` goes to `problems` only (`:231–233`).
  - The next is due at start plus `sweepMinutes`, or finish plus `min(5, sweepMinutes)` after a problem (`:279`).
- [x] **Decision 5, the call.** `findOperation` / `callOperation(…, { via: 'cli', caller: { role: 'local', pubkey: null } }, { source: 'body' })` / `runAfterAnswer` (`index.js:346–351`), reached through the module's exports (AE29). `graph adopt` registers no after-answer work today (no `afterAnswer` in `adopt.js` or `_adopt.js`). So an exit between the answer and `runAfterAnswer` loses nothing.
- [x] **Decision 6, two lanes.** The arrival lane (`index.js:177–198`) and the sweep (`:240–290`) run independently (AE23). `ARRIVAL_LANES = 1` is a constant.
- [x] **Decision 7, bounds.** `QUEUE_MAX` 1,000; a ref past it is counted and asks for a sweep (`index.js:166–172`; AE26). One websocket, to the fixed URL (AE3, AE31).
- [~] **Decision 8, the record.** The collapse, the order, the 30 days and the cap are implemented as written (AS6–AS15). The ADR's reasoning for the cap doesn't hold (Non-blocking 2).
- [x] **Decision 9, status and problems.** The twelve fields (AE27). `not-set-up` uses adopt's wording (`index.js:250`).
- [x] **Decision 10, the two operations.**
  - Both are `lifecycle` and `owner-and-admins`.
  - The switch is a write with `run` and no `apply`. W1 passes, since a lifecycle write keeps `run`; story 4's "every graph write declares apply" is untouched, as neither operation is in `graph`.
  - `nothing-asked` is a 400. `sweepMinutes` must be 5–1440. `changed: false` writes nothing. An unreadable file is overwritten (`auto-adopt.js:59`).
  - The read's cursor is scoped by `outcome` (`auto-adopt-results.js:127–131`). It reads only the three files.
- [x] **Decision 11, where it is written down.** The group line, the two § 8 rows, "At a glance (70 operations)", "Lifecycle (8)" and § 12.10 are all present (AA13). The counts add up: 11 + 30 + 6 + 4 + 4 + 4 + 3 + 8 = 70.
- [x] **The shared `subscription.js`.** `subscriptionId` defaults to `'tagging-edges-realtime'` when not given or empty (`subscription.js:64`). Messages and the CLOSE use the effective id. The tagging-edges engine passes none. Its six suites pass unchanged (274 tests).
- [x] **No new dependencies.**

## Concept-graph integrity

- [x] **Handles.** No handle is built in the new code. The Watchlist is read through `_adopt.js`'s `setUp` and `watchlistOf`, which build `39998:<TA>:…` from `K.assistant()` at each call. The added lines hold no 64-hex literal and no `82b75e47`.
- [x] **No firmware reinstall.** No concept definition changed.
- [x] **Orientation.** The ADR records orienting on david.tapestry.ninja's public `/summaries` (stack-absent branch), and the concepts are the owner's data. Sound.

## Things tests can't catch

- [x] **No secrets.** No commented-out code and no leftover debug output. `console.log` at `index.js:365` is the engine's logger into the supervisor log, by design.
- [x] **CLAUDE.md principles.**
  - 1–3: the trigger decides nothing. `graph adopt` reads the owner's Watchlist and rank at each call. The record is read back only to collapse lines (`store.js:125–137`), never to skip an item (AE12).
  - 4: the graph is written only through `graph adopt`, one transaction per item. The trigger deletes nothing. Its files are operational state, not the graph.
- [x] **Access.** Both operations are `owner-and-admins` (AA9, AR12). `by.pubkey` is null for `local` (`auto-adopt.js:63, 70`).
- [x] **Atomic writes.** Every write goes through `writeAtomic` (`store.js:93, 206, 223`).
- [ ] **The wrapper and the engine disagree on what "on" is:** a respawn loop (Blocking 1).
- [ ] **A subscription that never reaches EOSE:** silent (Blocking 2).
- [~] **The sweep's `next` loop has no bound of its own** (Non-blocking 3).
- [~] **A refused arrival** raises the status's stopping `problem` (Non-blocking 1).
- [x] **Shutdown.** `finish()` (`index.js:308–319`):
  - clears the three intervals, the sweep timer and the reconnect timer;
  - closes the subscription, then writes the record and the status;
  - is idempotent.

  Every `await` in both lanes is followed by a `stopped` check (`index.js:185, 223, 248, 260, 265`). So nothing is written after it.

## House rules check

- [x] **Concept Graph API authority respected.** Concept data isn't re-derived from source.
- [x] **No new lint, typecheck or build tooling.**

## The Implementer's deviations: audit

There are twelve. Each is judged against the ADR.

1. **`auto-adopt-results` requires `reads.js` at load:** **accept.** At load, `reads.js` requires only `./refusal` (`reads.js:55`). Its other requires are inside functions (`:75, :127, :142, :148`). L4 passes (49/0). `store.js` is required inside `run` (`_autoAdopt.js:23`).
2. **`_autoAdopt.js` holds the shared fields and the lazy require:** **accept.** The Implementation notes allow it.
3. **A `sweepMinutes` outside 5 to 1440 isn't a switch:** **accept the parse rule.** But it widens the set of files the wrapper reads as on and the engine reads as off, and that is Blocking 1. No AS test pins the rule (Non-blocking 4).
4. **A new `sweepMinutes` moves the sweep already due:** **accept.** The probe confirms it (13:00 → 12:15). A retry keeps its time (`index.js:301`). Untested (Non-blocking 4).
5. **`adopt-failed` for a sweep ended by a throw:** **accept.** The probe confirms it: not covered, the words "the sweep failed: …", the next due 5 minutes later. A failed Watchlist read at start falls through to a sweep at once (`index.js:326, 334`). Untested (Non-blocking 4).
6. **A refused arrival is a problem, not a line:** **accept for the record's `problems`; reject for `status.problem`.** A 400 on an arrival is caused by the item, not by the trigger, and anyone may publish such an item (Non-blocking 1).
7. **An adopt in flight at off isn't waited for:** **accept.** It is Decision 1's order. Each item is one transaction, and `graph adopt` leaves no after-answer work to lose.
8. **Status writes for arrivals are coalesced:** **accept.** A zero-delay timer (`index.js:101–103`), cleared by any direct write (`:93`). Untested (Non-blocking 4).
9. **The answer's `dropped` is the status's:** **accept.** As a consequence, the record's own `dropped` (lines the cap took) appears in no answer. That matters once Non-blocking 2's churn starts.
10. **An empty Watchlist raises no problem:** **accept.** A1.7 leaves the code open, and AE17 pins `watching: []`.
11. **A second wrapper waits 30 s and exits 75:** **accept.** It is identical to tagging-edges' wrapper (`realtime/run.sh:17`). AW8 shows node never starts.
12. **OPERATIONS.md § 12.10:** **accept.** See Non-blocking 5 for one gap in it.

## Findings

### Blocking

1. **`src/pipeline/auto-adopt/run.sh:57` with `run.sh:40–45`, `store.js:68–76` and `index.js:323`: when the wrapper reads the switch as on and the engine reads it as off, the wrapper restarts node in a tight loop, with no pause.**
   - **The cause.**
     - The wrapper treats any first line containing `"on":true` as on.
     - The engine's `parseSwitch` refuses more than that: a version other than 1, a `sweepMinutes` outside 5–1440 (Deviation 3), a missing or non-string `by.role`, and so on. The engine then reads the switch as off, runs `finish()` and exits 0.
     - The wrapper treats exit 0 as clean: `backoff=1; continue` (`:57`), with no nap. It reads the same file, sees on, and starts node again.
     - tagging-edges' wrapper, which this one follows, guards against exactly this with `HEALTHY` (`realtime/run.sh:59–62`): a run shorter than 60 s backs off whatever its exit code. Decision 1 dropped that guard.
   - **The failure.** `switch.json` reads `{"version":1,"on":true,"sweepMinutes":0,…}`. That could come from a hand edit, from an image rolled back after a newer one wrote `"version":2`, or from any text `parseSwitch` refuses.
     - The probe: **496 node starts in 3 s** with a stub node.
     - With the real engine, each start sources the conf, boots Node, rewrites `results.json` (up to 10 MB at the cap, fsynced) and `status.json`, and logs a line. That continues until someone rewrites the file.
     - On a brain whose container is capped at 2 GB, that is a CPU and disk loop.
     - The results read does say `switch-unreadable`. But nothing stops the loop, and `running` reads true throughout.
   - **Asked change.** Never restart node immediately after a clean exit. Two ways:
     - **(a)** `run.sh:57` naps one poll before it continues: `if [ "$rc" -eq 0 ]; then backoff=1; nap "$POLL"; continue; fi`. Off-then-on still starts again "within a poll". AW5 allows poll sleeps ("only poll sleeps (3)"), so it should still pass.
     - **(b)** The engine exits non-zero when the switch reads as unreadable (as opposed to a valid off), so the wrapper's backoff applies.
     - **I recommend (a).** It closes every disagreement, present and future, in one line, and it keeps the engine's exit code meaning what Decision 1 says. Then amend Decision 1's "one difference" sentence and OPERATIONS.md § 12.10's matching sentence (`OPERATIONS.md:1038`).
   - **Test.** Add a wrapper test: node exiting 0 at once while the first line holds `"on":true` starts no more than about once a poll.

2. **`src/pipeline/auto-adopt/index.js:134–143` and `:126–133`, `:328–332`: a subscription that closes before its EOSE, for any reason but `connection refused`, stops both lanes, and the results read says nothing is wrong.**
   - **The cause.**
     - `onClose` raises a problem only for `reason === 'connection refused'` (`:139`). That follows A1.5.
     - `subscription.js` has four other fixed reasons: `connection dropped`, `filter refused (CLOSED)`, `filter refused (NOTICE)` and `no pong` (`subscription.js:16–18`).
     - With watched headers, the first sweep is asked only from `onEose` (`:132`), and a sweep schedules the next. So if EOSE never comes, no sweep ever runs.
   - **The failure.** The relay accepts the connection but refuses the REQ every time. The subscription suite's own fixture is strfry's `NOTICE` "ERROR: bad req: could not connect to redis:6379", a stack-local failure.
     - The probe ran 3 h: **721 re-subscribes, 0 adopt calls**, `problem: null`, `lastSweep: null`, `nextSweepDueAt: null`, and `problems: []`.
     - The owner's results read shows on, running, no problem. Nothing is adopted on arrival or by sweep.
     - That contradicts AC4's fourth bullet ("an error that stops the trigger … shows with its words") and AC2's schedule.
   - **Asked change.** Two ways:
     - **(a)** Raise `relay-unreachable` for any close that comes before that subscription's EOSE. Use the fixed reason in its words, for example "this instance's own relay, ws://127.0.0.1:7777, refused the subscription: filter refused (NOTICE)". It clears at the next EOSE, as A1.5 already says.
     - **(b)** Do (a), and also don't let the sweep schedule depend on the live subscription. When a close comes before the first EOSE and no sweep is scheduled, schedule one, at once or after `RETRY_MINUTES`. `graph adopt`'s list reads use their own connection, and may work when the live filter is refused. If they don't, the sweep records the 500 as Decision 9 says.
     - **I recommend (b).** (a) alone makes the stop visible but leaves AC2's sweeps stopped.
     - Record either as an ADR amendment to A1.5 and Decision 4's "when one runs".
   - **Test.** An engine test whose fake subscription closes with each of the four reasons before EOSE: the status shows the problem, and (for (b)) a sweep runs within `RETRY_MINUTES`.

### Non-blocking

1. **`index.js:190–192` (with `problemOf`, `:53–59`): an arrival that `graph adopt` refuses with a 400 sets `status.problem`, "what stops the trigger now", to `adopt-failed`, and it stays until the next covered sweep, up to `sweepMinutes` later.**
   - Anyone may publish an item z-tagged with a watched header (principle 2). A kind 39999 item whose d tag pushes its address past adopt's `item` `maxLength: 2000` (`adopt.js:73`) is refused `invalid-input` on arrival. The probe shows `status.problem` set to that until the next sweep.
   - The trigger isn't stopped: the sweep's list call judges the same item without that input check.
   - **Asked:** a 4xx answer to an arrival (other than `not-set-up`) goes into the record's `problems` only, as `crowded` does, and leaves `status.problem` alone. Amend Deviation 6's text to match.
2. **`store.js:125–137`, `index.js:227–228`, ADR Decision 8 "Capped" (`0005-…md:239`): every sweep answers `already-adopted` for every item already adopted. That answer differs from the item's newest line (`adopted`), so each adopted item gains a second line, which every sweep refreshes and which never ages out.**
   - The record holds about two lines per adopted item of every watched list, permanently. The ADR's "a line younger than 30 days is dropped only when 20,000 or more lines fall within 30 days, as in a flood" is wrong. The cap is reached in steady state at 10,000 adopted items.
   - The probes:
     - 10,000 adoptions and one sweep: 20,000 lines, 10.5 MB, rewritten every 10 s while a sweep runs.
     - 12,000 adoptions: each sweep drops 4,001 skip lines and re-adds as many at the top. The 50 newest lines are all `already-adopted`, the newest adoption sits at index 7,999, and `dropped` grows 4,001 a sweep. That is the burying AC4's third bullet exists to prevent.
   - Even at small scale, the first page after the first sweep is mostly `already-adopted` lines.
   - **Two fixes:**
     - **(a)** In `addResult`, treat a `skipped already-adopted` answer for an item whose newest line is `adopted` as a repeat of that line: update `lastTriedAt` and `tries`, add no line.
     - **(b)** Don't record a sweep's `already-adopted` answers at all. They stay in `lastSweep.counts.skipped`.
     - **I recommend (a).** It keeps AC4's "each item it acted on" literally true, and it gives one line per adopted item.
   - Either way, correct Decision 8's cap rationale in an amendment, and pin it with an AS test.
3. **`index.js:221–238`: the `next` loop has no bound of its own.**
   - `graph adopt` promises progress when it has answered an item (Amendment 4.3). But one path returns `next` with nothing answered: a full first page whose only second is `until`, where the re-read of that second goes unanswered (`adopt.js:308–311`, `stopAt(s)` after `sweep()` returns null).
   - If the relay keeps answering the page read but not the per-second read, the engine calls `{ list, until: s, after }` with the same inputs forever. Each call costs a relay round trip and its time-out. That sweep never ends, so no later sweep runs, and the status shows `sweepRunning: true` with a stale `lastSweep`.
   - **Asked:** when an answer's `next` equals the inputs just sent (same `until` and `after`) and no item was answered, end that header's part with `adopt-failed`, in words naming the header and the second. The next sweep then retries it in 5 minutes.
4. **Deviations 3, 4, 5, 6 and 8 have no test.**
   - The out-of-range `sweepMinutes` parse rule (`store.js:72`).
   - The re-timed sweep (`index.js:299–302`).
   - The thrown sweep and the failed Watchlist read at start (`index.js:264–266, 326`).
   - The refused arrival (`index.js:190–192`).
   - The coalesced status write (`index.js:101–103`).
   - My probes confirm 4 and 5 behave as stated. **Asked:** the Tester pins each, with the round-2 tests, so a later change can't silently undo them.
5. **`OPERATIONS.md:1038`: § 12.10 says "Locally, `docker/supervisord.conf` changes only when the image is rebuilt" but doesn't give the no-rebuild install that § 12.9 gives (`OPERATIONS.md:1007–1015`).** **Asked:** point to § 12.9's "Installing it locally" recipe, which applies unchanged, so a developer can install `auto-adopt` without a rebuild.

### Harness friction

1. None new. One echo of story 4's `meta` row `ledger/2026-12-09-architect-misses-standing-write-rules.md`: Blocking 1 comes from the ADR copying a precedent (tagging-edges' wrapper) and dropping one of its safety properties (`HEALTHY`) without saying why. The Standing-rules table lists the wrapper's switch form, but not its backoff rule. I note it so the parent can decide whether that row's scope should include "a precedent's safeguards a copy drops". I don't write the row.

## Verdict

**CHANGES_REQUESTED**

There are two blocking issues.
- **Blocking 1:** the wrapper restarts node with no pause when it and the engine disagree that the switch is on. The probe gave 496 starts in 3 s.
- **Blocking 2:** a subscription refused before EOSE silently stops both arrivals and sweeps, and the results read shows no problem. The probe ran 3 h with 0 adopt calls and `problem: null`.

Both are confirmed by probes. Each has a small fix, named above.

The rest of the diff conforms to the ADR and Amendment 1:
- `graph adopt` and the other write paths are unchanged;
- tagging-edges is unaffected by the shared `subscription.js` change;
- W1, L1, L4 and the access rules hold;
- the store's writes are atomic;
- shutdown writes nothing after `finish()`.

The scoped gate is green: 27 suites, 785 passed, 0 failed, 1 skipped (G2, by design), and no `safebin:` line. AC6's live check remains a post-deploy step, as the story states.

## Round 2

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-09
**Diff:** `git diff e2a52ac82...72afc3f12`, three commits since round 1:
- `20e548706`: ADR 0005 **Amendment 2** (`0005-…md:417–431`), the chosen fix for each round-1 finding. The owner ratifies it at this gate.
- `13ce15ce3`: 17 new tests (AS18–AS20, AE33–AE42, AW11–AW13, AR14) and the test plan's § "Review round 1". No source touched; no existing test changed.
- `72afc3f12`: the fixes in `run.sh`, `index.js` and `store.js`, OPERATIONS.md § 12.10, and the story's Deviations (Deviation 6 corrected, two added). No test touched.

**Safety.** As in round 1: no `npm test`, no curl to localhost, no docker, neither `run.sh` nor `index.js` run for real, nothing under `/var/lib/brainstorm` touched. Every node process went through `tmp/dlist-watchlist-4/safe-run.sh`, one suite per process, and no run printed a `safebin:` line. The probes ran in the session scratchpad with a temp `AUTO_ADOPT_STATE_DIR`: the wrapper with a stub `node` and `flock`, the engine and store with fake deps and a fake clock, and `net.connect` replaced by a thrower. Nothing in the repository was edited except this file.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, 16 suites, each in its own process through the wrapper. There is no `gate:status` line, because the gate runner wasn't used (the brief asks for one suite per process). The result is **470 passed, 3 failed, 41 skipped**, and the 3 failures are the known ones.
  - **The five auto-adopt suites:** `auto-adopt-store` 20/0, `auto-adopt-engine` 42/0, `auto-adopt-wrapper` 13/0, `operations/lifecycle/auto-adopt` 13/0, `operations/lifecycle/auto-adopt-results` 14/0. All 17 new tests pass; AW5, AE12, AE20–AE22, AS8 and AS9 still pass, as the test plan says they would.
  - **Standing rules:** `operations/write-path` 13/0; `test/operations.test.js` with `{ discovered: 'separately' }` 49/0.
  - **The shared `subscription.js`:** `tagging-edges-realtime-subscription` 8/0, `-engine` 83/0, `-wrapper` 25/0.
  - **Registry:** `stack-free-npm-test` 6/0/1. The skip is G2, by design with dead endpoints.
  - **`router-stream-limit-on-connect`** 23/3. P1–P3 fail; they are known on this Mac and not a regression.
  - **OPERATIONS.md readers:** `tagging-edges-wiring` 87/0 (it reads § 12.8), `operations/lifecycle/store-on-volume` 30/0, `information-for-agents` 32/0/25, `llms-txt` 12/0/15. The 40 skips are their live-link and live-route checks, which skip with dead endpoints.
- [x] **Round 1's probes, run again against the fixed code** (results below, finding by finding).
- [x] **harness-lint:** `harness-lint: clean (0 violations)`, with `safebin` first on PATH, before and after this section was written. `awk -f scripts/lib/review-verdict.awk` on this file: see the Verdict.
- [ ] `npm run test:playwright`: not applicable (no UI).
- [ ] _Lint, typecheck, build: not configured._

### Round 1's findings

| Finding | Status | Evidence |
|---|---|---|
| **B1**, the wrapper's tight restart loop | **Closed** | `run.sh:59` naps `$POLL` after exit 0, as A2.1 says. Round 1's probe again (stub node exiting 0, `"on":true` with `sweepMinutes` 0, default 2 s poll): **5 starts in 10 s**, one every 2 s (round 1: 496 in 3 s). AW11 pins it (2–5 starts in 3.5 s at a 1 s poll, poll sleeps only). OPERATIONS.md:1038 says so, and AW12 pins that. The engine's exit codes are unchanged. See round-2 N1 for what each of those starts still costs. |
| **B2**, a subscription refused before EOSE is silent and stops sweeps | **Closed** | `index.js:129` marks a subscription's EOSE; `index.js:143–146` raises `relay-unreachable` for any close before it, in words naming `ws://127.0.0.1:7777` and the reason, and schedules a sweep `min(RETRY_MINUTES, sweepMinutes)` later when none is running or due, as A2.2 says. Round 1's probe again (`filter refused (NOTICE)` at every REQ, 3 h): 721 subscribes, **3 sweeps** (12:05, 13:05, 14:05, each covered), `problem` `relay-unreachable` "… refused the subscription: filter refused (NOTICE)", next due 15:05 (round 1: 0 adopt calls, `problem: null`). The first sweep comes 5 minutes after the first close and isn't pushed back by later closes, since a timer is then due. AE33 covers all five reasons; AE34 and AE35 cover a reconnect's close and the schedule. The problem still clears only at an EOSE (`index.js:132`, `:290`). |
| **N1**, a refused arrival raises `status.problem` | **Closed** | `index.js:197–200`: a 4xx other than `not-set-up` goes to `store.addProblem` only. The only 4xx answers an item call can get are `bad-item`, `invalid-input` and `not-set-up` (`adopt.js:26–32`; the others need a list or no inputs), so only item-caused refusals take this path. Round 1's probe again (400 `invalid-input`): `status.problem` **null**, both before and after the next sweep (round 1: `adopt-failed` until the next sweep). AE36 and AE37 pin both sides. Deviation 6 (story:93) is corrected to match. |
| **N2**, an adopted item gets a second line every sweep | **Closed** | `store.js:131–136` collapses `skipped already-adopted` into an `adopted` newest line (tries and lastTriedAt only), as A2.4 says. Round 1's probes again: 10,000 adoptions and two sweeps give **10,000 lines** (round 1: 20,000), 4.5 MB (round 1: 10.5 MB); 12,000 adoptions and three sweeps give 12,001 lines, `dropped` 0, top 50 all adopted, the newest adoption at index 0 (round 1: churn of 4,001 a sweep, newest adoption at index 7,999). AS18 and AS19 pin it. See round-2 N2 on the amendment's wording of the cap. |
| **N3**, the `next` loop has no bound | **Closed** | `index.js:247–251` ends the header's part with `adopt-failed` naming the header and the second when the answer answered no item and its `next` equals the `{ until, after }` just sent, as A2.5 says. That matches adopt's only no-progress return: `stopAt(s)` after a failed re-read of `from`'s second with nothing counted (`adopt.js:303–305`, `:265`). An answer that moves `mark` or `until` isn't caught, so no false stop. AE38 (a)–(c) pin it, with a guard that ends the fake list after 20 calls so the old code fails rather than hangs. |
| **N4**, Deviations 3, 4, 5, 6 and 8 untested | **Closed** | AS20, AE39 and AR14 (Deviation 3), AE40 (4), AE41 (5), AE36 and AE37 (6), AE42 (8). They pass on the fixed code, and they pin behaviour that held before it, as A2.6 allows. Round 1's Deviation 4 and 5 probes, run again, give the same results (13:00 → 12:15; uncovered, "the sweep failed: Neo4j down", retry 12:05). |
| **N5**, § 12.10 lacks the no-rebuild install | **Closed** | OPERATIONS.md:1038 now ends "§ 12.9's "Installing it locally" steps install `auto-adopt` without a rebuild, unchanged." I checked the claim rather than taking my own round-1 wording on trust: § 12.9's recipe (OPERATIONS.md:1007–1015) copies the whole `docker/supervisord.conf`, which holds `[program:auto-adopt]`, then runs `reread` and `update`. So it installs `auto-adopt` unchanged. AW13 pins the pointer. |

### The new tests

They are sound. Each failed on the round-1 code for the stated reason (the test plan quotes the failures, and its throwaway reference caught two mutants). Each passes on the fixed code, and none was changed by the fix commit. Notes:
- **AW11** can't tell a first backoff sleep from a poll sleep, since both are `1` at a 1 s poll. The start cap (≤ 5 in 3.5 s) is what catches a tight loop, and the stub never exits non-zero, so the gap doesn't matter. No ask.
- **AE35** checks the timing against the *first* close, which is what catches a fix that schedules afresh on every close (the plan's mutant).
- **AE42** wraps the store's `writeStatus` through the new `wrapStore` option, and the other three `engine()` options are used only by the new tests. Existing tests' fixtures are unchanged.

### The two new deviations

- **A refused arrival's entry in the record's `problems` carries `adopt-failed`** (story:100): **accept.** Decision 9 (ADR:247) defines `adopt-failed` for a 500, but `problemOf` (`index.js:54–60`) has given it to every non-`not-set-up` refusal since round 1, and A2.3 leaves the record's code open. The record's `problems` already holds a code that stops nothing (`crowded`), and the status's `problem` is the field that answers "what stops it now". A distinct code would be clearer, but it would be a Decision 9 vocabulary change, and nothing breaks without it.
- **A header's part that makes no progress ends the whole sweep** (story:101): **accept.** It is what Decision 4 already does for a 500 or `not-set-up` on any header (ADR:200–201, `index.js:277`). One consequence, shared with that existing rule: a header stuck every time keeps the headers sorted after it from being swept, retried every 5 minutes, while arrivals for them still work and the status names the stuck header. Changing that would be a change to Decision 4 as a whole, not to this fix.

### Anything the fixes broke or introduced

- No source outside `run.sh`, `index.js` and `store.js`. `graph adopt`, `subscription.js` and the lifecycle operations are unchanged (`git diff e2a52ac82 72afc3f12 --stat`).
- `mine.eosed` lives on each subscription's own object, so a header change's `closeSubscription(); subscribe()` (`index.js:271–272`) starts a fresh, not-yet-EOSE'd subscription, and an old subscription's late close is ignored (`index.js:137`).
- A close before EOSE after `finish()` can't schedule anything: `closeSubscription` clears `sub` first, so `onClose` returns at `:137`, and `:145` also checks `stopped`.
- The `already-adopted` collapse keeps the adoption's `via`, `detail` and `rank` (AS18), which is what the line records.
- Concept-graph integrity, secrets, debug output, house rules: unchanged from round 1. No handle, no 64-hex literal, no new tooling, no new dependency.

### Findings (round 2)

#### Blocking

None.

#### Non-blocking

1. **`src/pipeline/auto-adopt/index.js:331` (`finish()`), with `:339` and `:71`: every start the wrapper makes on a switch the engine refuses still reads, prunes and rewrites the whole record, now once every poll instead of hundreds of times a second.**
   - B1's fix bounds the rate, as A2.1 says. But `finish()` calls `flushRecord()` whatever `recordDirty` says, and the engine started on an unreadable switch reaches `finish()` at once.
   - The probe: a 20,000-line record (13.9 MB) and a `sweepMinutes` 0 switch. The engine ends `done 0` in 100 ms, and `results.json` is rewritten (fsynced) every time. At one start per 2 s poll, that is about 7 MB/s of writes until someone fixes the file. The results read says `switch-unreadable` throughout, so it is visible. A disagreeing switch needs a hand edit or an image rolled back past a newer switch version, which is rare.
   - **Two fixes:**
     - **(a)** `finish()` writes the record only when `recordDirty` (`if (recordDirty) flushRecord();`). An engine that saw the switch off at start then writes only `status.json`. Prune's drops on read are persisted at the next real flush.
     - **(b)** The engine exits non-zero when the switch reads as `unreadable` at start, so the wrapper's backoff (to 30 s) applies.
     - **I recommend (a).** It is one line, keeps A2.1's exit-code meaning, and also saves a full rewrite on every ordinary off.
   - **Test:** an AE test that starts the engine on an unreadable switch over an existing `results.json` and asserts the file isn't written.
2. **ADR `0005-…md:428` (Amendment 2.4, Decision 8's corrected cap rationale): "the 20,000-line cap is reached only when 20,000 or more items were acted on within 30 days" is true only if "acted on" counts every item each sweep answers.**
   - Every sweep answers every item of every watched DList, and each answer refreshes its line's `lastTriedAt`. So the record holds one line per item in the watched DLists, and the cap is reached when they hold 20,000 items in all, flood or not.
   - Past that, round 1's churn comes back at the higher threshold. The probe: 2,000 adopted and 20,000 rank-skipped items, three sweeps. Lines stay 20,000, and `dropped` rises 2,000 a sweep. Each sweep drops the 2,000 skip lines refreshed least recently and re-adds them at the top, and the top 50 lines are all skips.
   - **Asked:** word the rationale plainly when the owner ratifies Amendment 2: "the cap is reached when the watched DLists hold 20,000 items in all; past that, each sweep drops the overflow's oldest skip lines and adds them again at the top". Changing the behaviour, for example by not re-adding a line the cap took, is a later story if the owner wants it. A doc-only change.

#### Harness friction

1. None new.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done`: **left to the parent session.** The brief for this round said not to flip the status and not to commit. The parent does both, in the review commit, once the owner has ratified Amendment 2 at this gate.
- [x] Completion detection performed. The result goes to the chat, not this file.

## Verdict

**PASS**

All seven round-1 findings are closed, each as Amendment 2 says and each confirmed by round 1's own probes run against the fixed code:
- **B1:** 5 starts in 10 s (was 496 in 3 s).
- **B2:** sweeps run every hour under a refused subscription, and the status names the refusal (was 0 adopt calls and `problem: null`).

The 17 new tests are sound, and the two new deviations are accepted. The scoped gate is green apart from the known router-stream P1–P3: 16 suites, 470 passed, 3 failed (known), 41 skipped by design, no `safebin:` line. The two round-2 findings are non-blocking: the record rewrite on a refused start, and the wording of Decision 8's cap. AC6's live check remains a post-deploy step, as the story states.

## Round 3

**Date:** 2026-12-09. **Reviewer:** the parent session, in the Reviewer role. The Reviewer subagent stopped on an API spend limit before writing anything, and the owner asked for the round to be done here.

**Since round 2:**
- `849f3c11c`: ADR 0005 Amendment 2 marked ratified. Amendment 3: 3.1, the engine writes the record at exit only when it changed; 3.2, the cap's rationale corrected and the churn past about 20,000 watched items accepted as Debt.
- `dbe70d5fd`: AE43 and AE45, which fail on `c31f5663e`'s parent, and the guard AE44; the test plan's "Review round 2" section.
- `c31f5663e`: the fix, `src/pipeline/auto-adopt/index.js:331`. `finish()` calls `flushRecord()` only when `recordDirty`.

### Quality gates (run by reviewer, not trusted)

Each suite in its own process through `tmp/dlist-watchlist-4/safe-run.sh`, `test/operations.test.js` with `{ discovered: 'separately' }`. No `safebin:` line in any log.

| Suite | Passed | Failed |
|---|---|---|
| auto-adopt-store | 20 | 0 |
| auto-adopt-engine | 45 | 0 |
| auto-adopt-wrapper | 13 | 0 |
| lifecycle auto-adopt | 13 | 0 |
| lifecycle auto-adopt-results | 14 | 0 |
| write-path | 13 | 0 |
| operations.test.js (separately) | 49 | 0 |
| tagging-edges-realtime subscription / engine / wrapper | 8 / 83 / 25 | 0 |

### Round 2's findings

- **R2-1: closed.** `finish()` (`index.js:323–336`) now writes `results.json` only when `recordDirty`, and still writes `status.json`. Every path that changes the record sets `recordDirty`:
  - an arrival's lines (`index.js:195–196`);
  - a refused arrival's problem (`:199–200`);
  - a sweep's lines and `crowded` problems (`:239–245`);
  - `raise` (`:110–114`), which every other problem goes through.

  `flushRecord` (`:105–109`) clears it. So no change can be lost at exit. A start that reads the switch as off writes no record, whatever its size, which AE43 pins for three switch texts.
- **R2-2: closed.** Amendment 3.2 replaces Amendment 2.4's last sentence. It now says the cap is reached when the watched DLists hold about 20,000 items in all, because every sweep refreshes every item's line. That matches `store.js`'s collapse and prune, and round 2's 22,000-item probe. Decision 8's own sentence (`0005-…md:239`) and the owner's question 3 (`:345`) are superseded by the amendments rather than edited, as ADR 0004 handled its amendments.

### The new tests

- AE43 and AE45 each pair "the record isn't written" with proof that the exit path ran: `done` settled 0, and `status.json` was written at the exit time. So neither can pass by never reaching `finish()`.
- AE44 guards the other side: a record changed after its last timed write is still written at exit. That closes the obvious wrong fix, never writing the record at exit.
- The fix commit changed no test, and the test commit changed no source.

### Anything the fix broke or introduced

Nothing found. One observation, not a finding: the in-memory prune at start (`index.js:71`) isn't written when nothing changes, so the file can keep lines older than 30 days until the next change or the next sweep's write. The results read then shows them. "At least the last 30 days" still holds; the record shows more, never less.

### Findings (round 3)

None.

### Harness friction

1. The Reviewer subagent stopped on the account's spend limit partway through, before writing anything. The round was then done by the parent session. Nothing was lost, since the subagent writes only at the end; recorded here so the round's authorship is clear.

## Verdict

**PASS**

Both round-2 findings are closed as Amendment 3 says. The scoped gate is green: 10 suites, 283 passed, 0 failed, no `safebin:` line. There are no round-3 findings. AC6's live check remains a post-deploy step, as the story states.
