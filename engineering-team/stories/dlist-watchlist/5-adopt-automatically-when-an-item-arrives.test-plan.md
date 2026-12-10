# Test Plan: Story 5 — adopt automatically when an item of a watched DList arrives

**Story:** `engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md` (with Amendment 1, Test Design, for the owner to ratify at this gate)
**Date:** 2026-12-09

## Coverage map

There are five new suites, all stack-free and connection-free:

| Suite | Tests | What it drives | Registered |
|---|---|---|---|
| `test/auto-adopt-store.test.js` | AS1–AS17 (17) | `src/pipeline/auto-adopt/store.js`, in-process, over a temp `AUTO_ADOPT_STATE_DIR` | `test/registry.js` |
| `test/auto-adopt-engine.test.js` | AE1–AE32 (32) | `src/pipeline/auto-adopt/index.js`'s `start(deps)`, every dep faked, on a fake clock | `test/registry.js` |
| `test/auto-adopt-wrapper.test.js` | AW1–AW10 (10) | `src/pipeline/auto-adopt/run.sh` in child processes, with a stub `node`; and the `[program:auto-adopt]` block | `test/registry.js` |
| `test/operations/lifecycle/auto-adopt.test.js` | AA1–AA13 (13) | the switch operation, through the operations harness (route and command) | found by `test/operations.test.js` |
| `test/operations/lifecycle/auto-adopt-results.test.js` | AR1–AR13 (13) | the results read, through the operations harness | found by `test/operations.test.js` |

That makes 85 new tests. The six existing catalog-count pins move from 68 to 70 (see "Existing suites").

### AC1 — a new item is adopted on arrival

| Test | What it pins | Level |
|---|---|---|
| AE3 | One subscription: `ws://127.0.0.1:7777`, id `auto-adopt`, kinds 9999 and 39999, `#z` the watched headers sorted, no `since` (Decision 3) | unit (fakes) |
| AE5 | A kind 39999 arrival goes to graph adopt with exactly `{ item: <address> }`, within a minute of simulated time. Its record line has via `arrival`, list null, and the answer's outcome, path, element, externalSource, rank and change id. `lastArrivalAt` is set (Decisions 3, 5, 8) | unit |
| AE6 | A kind 9999 arrival goes by its event id | unit |
| AE7 | The arrival queue is a set. A ref that arrives again while it is being judged is judged again (Decision 3) | unit |
| AE23 | Two lanes: an arrival is judged while a sweep's list call is still held (Decision 6, "within a minute") | unit |
| AE29 | `defaultDeps().adopt` calls graph adopt in-process as the command does: `callOperation(<graph adopt>, inputs, { via: 'cli', caller: { role: 'local', pubkey: null } }, { source: 'body' })`, then `runAfterAnswer(after, op)`. So the outcome is a manual `graph adopt --item`'s: same element, external source, link and change entry (AC1's last sentence; Decision 5) | unit (swapped exports) |
| AE32 | An item two of the owner's entries watch is recorded as adopt answered it: skipped `not-watched`, `watched-twice` | unit |

### AC2 — items are swept again on a schedule

| Test | What it pins | Level |
|---|---|---|
| AE4 | The first sweep runs at once after the first EOSE, not before. It calls `{ list: header }` for each header, sorted. `lastSweep` records startedAt, finishedAt, covered, counts and headers | unit |
| AE8 | A sweep follows `next`: `{ list, until, after }` when next has `after`, `{ list, until }` when it doesn't, and stops at `next: null`. Covered, with all three calls' counts | unit |
| AE9 | The next sweep is `sweepMinutes` after the previous one started. That is 60 by default, or 15 when the switch says 15. It doesn't come a minute early | unit |
| AE10 | An item skipped `rank-too-low` is adopted by the next sweep. Its adopted line (via sweep, list the header) is the newest, above the skip (first bullet) | unit |
| AE12 | Nothing is skipped because of the record. An arrival the record shows adopted goes to graph adopt again, which answers `already-adopted` (third bullet; principle 3) | unit |
| AE21 | A later connection's EOSE asks for a sweep. This catches items stored between connections, and items that came while the instance was down (second bullet) | unit |
| AE22 | Never two sweeps at once. Two asks during a held sweep make exactly one more sweep after it | unit |

### AC3 — the Watchlist is read as it is now

| Test | What it pins | Level |
|---|---|---|
| AE13 | A header added to the Watchlist is swept by the next sweep. The old subscription closes and a new one watches both headers. No restart | unit |
| AE14 | A header removed is no longer subscribed or swept | unit |
| AE15 | `not-watched-list` mid-sweep ends that header's part. Nothing is recorded for it, the other header goes on, and no problem is raised | unit |
| AE30 | `defaultDeps().readWatchlist` calls `setUp(read)`, then `watchlistOf(read, set.watchlist)`. With a piece missing, it calls only `setUp` and answers `watchlist: null` | unit (swapped exports) |
| AE32 | `watched-twice` stays as story 4 has it (above) | unit |

### AC4 — the owner sees what it did

| Test | What it pins | Level |
|---|---|---|
| AR3 | With the trigger on and running, the answer shows: on, sweepMinutes, onSince, by, running; the last arrival; the last sweep (started, finished) and the next; what it watches; each item newest first, by firstAt then item, with outcome, reason, detail, via, list, element and change (first and second bullets) | integration (harness) |
| AR4, AS8, AE11 | A repeated skip is one line, with lastTriedAt and tries. firstAt is kept (third bullet) | integration / unit |
| AR5, AE16, AE18, AE19, AE20 | A problem that stops it shows with its words: `not-set-up`, `adopt-failed`, `relay-unreachable` (fourth bullet; Decision 9; Amendment 1.5) | integration / unit |
| AS12–AS15 | At least 30 days are kept. The 20,000-line cap drops skipped lines first, then the oldest of the rest, and counts each in `dropped`. Problems are kept 30 days, at most 200 | unit |
| AS7, AS9, AS10 | A line's exact fields. A new answer starts a new line. Order: newest first, and a repeating line stays where it began | unit |
| AE27 | `status.json` holds Decision 9's twelve fields. `seenAt` is refreshed every 30 s. `nextSweepDueAt` = last sweep's start + 60 min | unit |
| AE28 | An arrival's outcome reaches `results.json` within 10 s | unit |
| AR9, AR10, AR11 | Paging by limit and cursor. A cursor this read didn't give is refused `invalid-cursor`. `outcome` narrows the items. A limit outside 1–200 is refused `invalid-input` | integration |
| AR12 | The owner, an admin and the CLI can read it. A visitor is refused 401 and a stranger 403 | integration |

### AC5 — the owner turns it on and off

| Test | What it pins | Level |
|---|---|---|
| AA9 | A visitor 401 and a stranger 403. `tapestry lifecycle auto-adopt --on true` works from the shell with no sign-in, as `local` with no pubkey (first bullet) | integration |
| AS4, AR2, AW1, AA2 | On a new instance it starts off. With no `switch.json`: off, 60 minutes, not running, no node started (second bullet) | unit / integration / process |
| AE2, AE25, AW6 | Off stops arrivals and sweeps. The engine closes the subscription, writes the record and status, and exits 0 within 2 s. The wrapper doesn't start node again until the switch is on (second bullet) | unit / process |
| AE4, AW3, AW4 | On starts both: node starts within a poll or two, and the first sweep runs at once after the first EOSE (second bullet) | unit / process |
| AA10, AS5 | The setting survives a restart. It is a file in `AUTO_ADOPT_STATE_DIR`, and a new process reads it as left. A redeploy keeps `/var/lib/brainstorm` (Decision 2) | integration |
| AE16, AE17 | On an instance that isn't set up, turning it on works: there is no subscription, and a sweep runs at once that calls nothing. The problem is `not-set-up`, in adopt's words, naming the missing piece, and nothing is written (fourth bullet) | unit |
| AA2–AA8 | The switch's answer; its canonical file (0600 in 0700). onSince is set, kept and cleared. `changed: false` writes nothing. `nothing-asked` is 400. `sweepMinutes` must be 5–1440. An unreadable file is overwritten (Decisions 2, 10) | integration |

### AC6 — it runs beside manual adopts, and is written down

| Test | What it pins | Level |
|---|---|---|
| AD43 (existing, `test/operations/graph/adopt.test.js`) + AE29 | A manual adopt beside the trigger never makes two elements or two external sources. The trigger calls the same in-process `graph adopt` (AE29), whose lock re-checks `already-adopted` (AD43, two at once: exactly one adopts). Decision 6 rests AC6's first bullet on these two | integration + unit |
| AA12, AR13 | Each description says what the trigger does, when it acts, and that it uses the owner's Watchlist and rank through graph adopt (Amendment 1.10) | unit |
| AA13 | The catalog's § 8 has rows for both, naming ADR dlist-watchlist/0005. "At a glance (70 operations)". "Lifecycle (8)" lists both. The lifecycle group's line is Decision 11's. OPERATIONS.md's section names `supervisorctl status auto-adopt`, `/var/lib/brainstorm/auto-adopt`, `auto-adopt.log` and the image roll | unit |
| — | The `/docs` entry for each is generated from the declaration by the loader. That is pinned for every operation by `test/operations.test.js`. AA1 and AR1 pin that both declarations load with no problems | — |
| Live check | See "Live check" below. It is manual, on the owner's brain, after its image rolls | manual |

### ADR Decisions not already mapped above

| Decision | Tests |
|---|---|
| 1. The program (supervisord block; run.sh; index.js's lock; off) | AW10 (the block, exact keys), AW1–AW9 (the wrapper: flock -n 8, idle, `--max-old-space-size=256` and `index.js` beside it, the conf sourced in the subshell, the 1→30 s backoff only after a non-zero exit, no restart after exit 0 while off, bash 3.2, no `set -e`), AE31 (static: `lockHeld(8)`, no other relay URL), AE1, AE2, AE25 |
| 2. The switch (where, form, missing, unreadable, written only by the operation) | AS2–AS5, AA2, AA3, AA8, AR8, AW2, AS17 (the folder) |
| 3. Arrivals | AE3, AE5–AE7, AE13, AE14, AE17, AE20, AE21 |
| 4. Sweeps | AE4, AE8, AE9, AE15, AE18, AE22, AE24 (crowded is a problem in the record; the sweep goes on) |
| 5. How the engine calls graph adopt | AE5, AE8 (exact inputs, no dryRun), AE29 |
| 6. Two lanes | AE23, AE7 |
| 7. Bounds | AE26 (at most 1,000 queued; the rest are counted in `dropped` and a sweep is asked for), AE3 (one websocket, the fixed URL). The 256 MB heap is AW3 |
| 8. The results record | AS6–AS15, AE10, AE11, AE28 |
| 9. Status and problems | AE16, AE18–AE20, AE27, AR5, AR6 |
| 10. The two operations | AA1–AA12, AR1–AR13 |
| 11. Where it is written down | AA13 |
| Standing rules | AA1 (L1: loads with no problems; lifecycle write with run, W1), AA11 (L4: loading the catalog loads nothing of `src/pipeline/auto-adopt/`; the spy sees no signing, no key read and no strfry), AA9 and AR12 (H5, H6, C5's access), the six count pins, T1 (each operation has `test/operations/lifecycle/<name>.test.js`) |

## Edge cases

- [x] **Concurrent work.** Two asks during a held sweep (AE22). An arrival while a sweep is held (AE23). A ref re-arriving while it is judged (AE7). A manual adopt beside the trigger rests on AD43.
- [x] **A flood.** 1,005 refs while the lane is held (AE26).
- [x] **The relay unreachable.** Seven refusals in a row, with the reconnect wait rising from 1 s to 15 s (AE20). Adopt's own 500 for the relay (AE19).
- [x] **Not set up, and an empty Watchlist** (AE16, AE17).
- [x] **An unreadable switch** for the wrapper (AW2), the operation (AA8) and the read (AR8).
- [x] **Retention and the cap at their edges.** 29 days and 31 days, and a line first tried 35 days ago but retried yesterday (AS12). 20,005 lines (AS13). 20,003 lines with the skips newest (AS14).
- [x] **`sweepMinutes` at its bounds**: 4, 5, 1440, 1441 and 7.5 (AA7).
- [x] **The switch off while the engine starts** (AE2).
- [ ] **Concept Graph API unavailable.** Not applicable. No suite touches the graph: the engine reaches it only through `deps.adopt` and `deps.readWatchlist`.
- [ ] **SIGTERM to the engine.** Not pinned. The ADR leaves it to supervisord's `stopasgroup` and to Neo4j's per-item transactions (Decision 1).

## Existing suites

**Re-aimed in this phase: the catalog count pins.** Each pinned "At a glance (68 operations)". The two new operations make 70, so each now pins 70 and its comment says why:
- `test/operations/graph/declare-shared.test.js` **DS14**: 68 → 70.
- `test/operations/graph/enumerate.test.js` **EN29**: 68 → 70 (its title too).
- `test/operations/graph/mark-field.test.js` **MF15**: 68 → 70.
- `test/operations/graph/list-misfits.test.js` **LM23**: 68 → 70 (its "Graph reads (11)" pin is unchanged).
- `test/operations/rules/check-brain.test.js` **CB15**: 68 → 70.
- `test/operations/graph/adopt.test.js` **AD40**: 68 → 70 (its title too; "Graph writes (30)" is unchanged).

**Changed: `test/registry.js`.** It gains three lines: `auto-adopt-store`, `auto-adopt-engine` and `auto-adopt-wrapper`. `test/stack-free-npm-test.test.js` G5 needs every `test/*.test.js` registered, and it passes with them.

**These must stay green once the feature lands, and are green now:**
- `test/operations/write-path.test.js`: W1 (a lifecycle write keeps `run`), W11 (415).
- `test/operations.test.js`'s own tests: L1 (the catalog loads with no problems, and every operation is `owner-and-admins` or `owner-only`), L4 (loading opens nothing), H5, H6, C5, T1.
- `test/stack-free-npm-test.test.js`.
- `test/tagging-edges-realtime-subscription.test.js`: the RSUB pins. The ADR makes `subscriptionId` optional, with its default `'tagging-edges-realtime'`, so these must pass unchanged once `subscription.js` takes it.
- `test/tagging-edges-realtime-engine.test.js` and `test/tagging-edges-realtime-wrapper.test.js`, since `state.js` now serves two programs.

No helper changed. `test/helpers/lifecycleFakes.js` and `test/helpers/operationsHarness.js` are used as they are: each instance's `AUTO_ADOPT_STATE_DIR` goes through the kit's `env` option.

## Test infrastructure

- **Test framework:** Node's built-in runner, hand-rolled in the repo's suite style. The two operation suites use `lifecycleFakes.suite()`.
- **Concept Graph API:** not used. Every suite is stack-free by design.
- **Firmware state:** none. The concepts are the owner's data, and the engine reaches them only through `graph adopt`.
- **No real connection, by construction:**
  - The engine suite replaces `net.connect`, `net.createConnection`, `net.Socket.prototype.connect` and `tls.connect` before anything loads. Any attempt fails the test and is recorded. An engine that ignored `deps.subscribe` or `deps.adopt` and reached for `ws://127.0.0.1:7777`, which is live on this Mac, fails instead of connecting.
  - The wrapper suite runs with a stub `node` first on PATH. It also sets `NODE_OPTIONS=--require <guard>`, so even a wrapper that ran a real node by an absolute path couldn't open a socket.
  - The operation suites' harness children have every service endpoint dead, and the operations read only files.
- **No `/var/lib/brainstorm`:** every suite sets `AUTO_ADOPT_STATE_DIR` to a temp folder of its own. AS17 checks the default path statically.
- **Fixtures:**
  - **The engine's fakes, in the suite:** a fake clock whose `advance(ms)` fires due timers in order and lets promises settle after each; a fake `subscribe` whose subscriptions the test answers with EOSE, events and closes; a scripted `adopt` that answers as `callOperation` does and can hold a call until released; and a `readWatchlist` over a header list the test changes.
  - **The real `store.js`,** required fresh against each test's folder. Tests read `status.json` and `results.json` directly.
  - **The operations' fixtures** are the three files, written in the ADR's shapes.
- **The contract the Implementer must meet** (Amendment 1):
  - the engine waits only through `deps.timers` and reads the time only through `deps.now`;
  - `start(deps)` returns `{ done }`;
  - `defaultDeps()` reaches `callOperation`, `runAfterAnswer`, `setUp` and `watchlistOf` through their modules' exports;
  - `run.sh` honours `BRAINSTORM_CONF` and `AUTO_ADOPT_POLL_SECONDS`, and runs `node`, `flock` and `sleep` through PATH.

## How to run

On this Mac, only through the wrapper, one suite per process. Never with `test/operations.test.js` running the discovered suites as well:

```bash
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/auto-adopt-store.test.js').run()"
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/auto-adopt-engine.test.js').run()"
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/auto-adopt-wrapper.test.js').run()"
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/operations/lifecycle/auto-adopt.test.js').run()"
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/operations/lifecycle/auto-adopt-results.test.js').run()"
```

For the scoped gate, add the six count-pin suites, `test/operations/write-path.test.js`, `test/operations.test.js` with `{ discovered: 'separately' }`, `test/stack-free-npm-test.test.js` and the tagging-edges suites listed above. The whole gate is `npm test`, which must never run on this Mac. In CI, read its result with `npm run gate:status`.

## Live check

The ADR's two live preconditions were checked read-only on 2026-12-09:
- **The owner's brain runs an image with the program:** not yet. The program isn't built. Once it is deployed and turned on, `lifecycle auto-adopt-results` must answer `running: true`.
- **His rank recalculation is published:** not yet.
  - The shared rabbit breed header on wss://dcosl.brainstorm.world is `39998:f23a1ed7d076dd22cca570accc1255f3a86d416005aec920ac3125f3d74ca5d5:rabbit-breed` (Vinney's Assistant). A second `rabbit-breed` header is Avi's Assistant's, `81b2ba844c985a953d3e08f2d41b68ab74daaacb6ea4053f98f2424f6262ffb9`.
  - The provider the owner's Map names, `600f4551…5839` on wss://scores.brainstorm.world, still ranks Avi's Assistant **2** (its assertion is dated 2026-12-05). It has **no assertion** for Vinney's.

So, as the story says, the live check is for now a dry run and a test item by an author ranked 5 or more. The check after the image roll:
1. Turn it on: `tapestry lifecycle auto-adopt --on true` in the brain's container.
2. Read `lifecycle auto-adopt-results` and confirm `running: true` and a first `lastSweep`.
3. Publish or route a test item, by an author ranked 5 or more, z-tagged with the shared header.
4. Within a minute, read the results again. The item should show `adopted` with `via: arrival`, and its change entry should appear in `graph history`.

## Verification

Run on 2026-12-09 at `8eb46a5aa`, with this phase's files uncommitted. Each suite ran through `tmp/dlist-watchlist-4/safe-run.sh` in its own process. No run printed a `safebin:` line. Every new failure is the feature not existing yet.

| Suite | Result | Why |
|---|---|---|
| `test/auto-adopt-store.test.js` | 0 passed, **17 failed** | `src/pipeline/auto-adopt/store.js not implemented yet` |
| `test/auto-adopt-engine.test.js` | 0 passed, **32 failed** | `src/pipeline/auto-adopt/index.js not implemented yet` |
| `test/auto-adopt-wrapper.test.js` | 0 passed, **10 failed** | 9: `run.sh not implemented yet`. AW10: no `[program:auto-adopt]` block |
| `test/operations/lifecycle/auto-adopt.test.js` | 0 passed, **13 failed** | 12: the declaration doesn't exist. AA13: no § 8 row |
| `test/operations/lifecycle/auto-adopt-results.test.js` | 0 passed, **13 failed** | the declaration doesn't exist |
| `declare-shared`, `enumerate`, `mark-field`, `list-misfits`, `check-brain`, `adopt` | each: all passed but 1 | DS14, EN29, MF15, LM23, CB15 and AD40 only: the catalog still counts 68 |
| `test/operations/write-path.test.js` | 13 passed, 0 failed | |
| `test/operations.test.js` (its own tests) | 49 passed, 0 failed | |
| `test/stack-free-npm-test.test.js` | 6 passed, 0 failed | G5: the three new suites are registered |
| `test/tagging-edges-realtime-subscription.test.js` | 8 passed, 0 failed | the RSUB pins `subscriptionId` must keep |
| `test/tagging-edges-realtime-engine.test.js` | 83 passed, 0 failed | |
| `test/tagging-edges-realtime-wrapper.test.js` | 25 passed, 0 failed | |

Representative lines:

```
  FAIL  AS1 [Implementation notes]: store.js exports parseSwitch, canonicalSwitch, readSwitch, writeSwitch, readRecord, addResult, addProblem, prune, writeRecord, readStatus and writeStatus
        src/pipeline/auto-adopt/store.js not implemented yet (ADR dlist-watchlist/0005 Implementation notes; ENOENT: no such file or directory, access '…/src/pipeline/auto-adopt/store.js')
auto-adopt-store: 0 passed, 17 failed, 0 skipped

  FAIL  AE1 [Implementation notes, A1.1]: index.js exports start, main and defaultDeps
        src/pipeline/auto-adopt/index.js not implemented yet (ADR dlist-watchlist/0005 Decision 1; ENOENT: no such file or directory, access '…/src/pipeline/auto-adopt/index.js')
auto-adopt-engine: 0 passed, 32 failed, 0 skipped

  FAIL  AW1 [AC5 "on a new instance it starts off", Decision 1]: with no switch.json, no node is started, and the wrapper keeps running
        src/pipeline/auto-adopt/run.sh not implemented yet (ADR dlist-watchlist/0005 Decision 1; ENOENT: …)
  FAIL  AW10 [Decision 1]: docker/supervisord.conf has [program:auto-adopt] as Decision 1 gives it
        docker/supervisord.conf has a [program:auto-adopt] block
auto-adopt-wrapper: 0 passed, 10 failed, 0 skipped

  FAIL  AA1 [Decision 10, Standing rules]: the declaration is a lifecycle write with run and no apply, …
        src/operations/catalog/lifecycle/auto-adopt.js does not exist yet (ADR dlist-watchlist/0005 Decision 10)
  FAIL  AA13 [AC6, Decision 11]: written down — § 8 rows for both naming ADR dlist-watchlist/0005, …
        § 8 has a row for auto-adopt naming ADR dlist-watchlist/0005; got ""
operations: lifecycle auto-adopt: 0 passed, 13 failed, 0 skipped

  FAIL  AR1 [Decision 10]: the declaration is a lifecycle read for the owner and admins: …
        src/operations/catalog/lifecycle/auto-adopt-results.js does not exist yet (ADR dlist-watchlist/0005 Decision 10)
operations: lifecycle auto-adopt-results: 0 passed, 13 failed, 0 skipped

  FAIL  AD40 [AC5, Decision 10]: the catalog has an adopt row in § 2, …
        "At a glance" counts 70 operations (67 until this story; 68 until story dlist-watchlist #5); got "At a glance (68 operations)"
```

**The suites were checked against a reference before they were committed.** I wrote a throwaway reference implementation in the session scratchpad, never under `src/`:
- `store.js`, `index.js`, `run.sh`, the two declarations, and the doc lines.

It ran in two scratch trees. The first symlinked the real `src/operations`, `src/pipeline/tagging-edges` and `node_modules`. The second was a full copy of `src/`, since the catalog loader reads from its own folder. Against it, all 85 tests passed:
- AS 17/17, AE 32/32, AW 10/10 (AW10 with a scratch copy of `supervisord.conf` that has the block), AA 13/13, AR 13/13.

That run found one test bug, which is fixed: AE3 sorted the kinds as strings.

Then I made mutants of the reference, each caught by the test named:
- the queue as a list rather than a set (AE7);
- a reconnect wait that never rises (AE20);
- a sweep before the first EOSE (AE4, AE8–AE10, AE15, AE18, AE20, AE24);
- two sweeps at once (AE22);
- `next.after` dropped (AE8);
- `sweepMinutes` ignored (AE9);
- a switch written when nothing changed (AA5, AA10);
- onSince reset while on (AA4);
- a pubkey given to `local` (AA9).

## Open questions for the Implementer and Reviewer

- **Amendment 1.5 tells adopt's relay-unreachable 500 from the others by adopt's error text.** If the Implementer would rather give adopt's relay failure a code of its own, that changes `graph adopt`, which the story leaves unchanged. So the text match stands unless the owner says otherwise.
- **The status `problem` for an empty Watchlist isn't pinned** (Amendment 1.7). A code such as `nothing-watched` would be welcome, but it isn't required.
