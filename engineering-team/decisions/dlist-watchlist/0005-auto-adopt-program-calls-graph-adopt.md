# ADR 0005: Automatic adopt runs as its own supervised program that calls `graph adopt` on each arrival and in a sweep, with its switch and results record on the data volume

**Status:** Accepted
**Date:** 2026-12-09
**Story:** `engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md`

## Context

Story 5 makes `graph adopt` (story 4, ADR 0004) run with no person or LLM involved. Its acceptance criteria:

- **AC1:** with the trigger on, an item (kind 9999 or 39999) z-tagged with a watched header goes through `graph adopt` within a minute of reaching the relay. The outcome is the same as a manual `graph adopt --item`.
- **AC2:** every watched DList is swept on a schedule, hourly by default and changeable by the owner. A sweep retries rank skips, catches items that came while the trigger was off or the instance was down, leaves adopted items alone, and follows `next` until the list is covered.
- **AC3:** the Watchlist is read as it is now. An added header is watched from the next sweep at the latest. A removed one is no longer acted on. `watched-twice` stays as story 4 has it.
- **AC4:** the owner or an admin reads the trigger's recent results: on or off, last arrival, last sweep, next sweep, each item's outcome newest first, one line for a repeated skip, and any error that stops it. At least 30 days kept. A record of what it did, not a stored judgement.
- **AC5:** owner or admin only, the shell with no sign-in. Off on a new instance. Off stops arrivals and sweeps; on starts both, the first sweep at once. Survives a restart and a redeploy. On an instance that isn't set up, turning it on works and the results say `not-set-up`.
- **AC6:** a manual adopt beside the trigger never makes two elements or two external sources. `/docs` and catalog rows for the switch and the results. A live check on the owner's instance.

**Orientation.** This session is on AGENTS.md §2's stack-absent branch: the local container is the agent-memory instance, so no `localhost` calls were made. The concepts are the owner's data, not firmware, so the firmware ladder has nothing for them. ADR 0004's orientation table (read on david.tapestry.ninja on 2026-12-09) stands. I re-read the public `/api/concept-graph/summaries` there on 2026-12-09: `39998:<TA>:watchlist-for-dlists`, `39998:<TA>:external-source`, `39998:<TA>:source-type` and `39998:<TA>:rabbit-breed` are all present. The trigger reads only the Watchlist, through story 4's own helpers, and writes only through `graph adopt`. No concept changes, and no new handle needs checking.

**What the code already has:**

- **`graph adopt`** (`src/operations/catalog/graph/adopt.js`; ADR 0004 with Amendments 1 to 4).
  - An `item` call judges one item. A `list` call judges a watched DList newest first, at most `MAX_ITEMS` (200) items or `BUDGET_MS` (40 s) a call, and answers `next: { until, after }` when it stopped partway.
  - Refusals the trigger can meet: `not-set-up` (409), `not-watched-list` (409), and 500 `failed` when the own relay can't be reached.
  - Each item is one write transaction through `applyWrite`. It locks the watched concept's header and checks `already-adopted` again under the lock (Decision 7.1). AD43 (`test/operations/graph/adopt.test.js`) pins two adopts of one item at once: exactly one adopts.
  - `_adopt.js` exports `setUp(read)` and `watchlistOf(read, watchlist)`. Only the instance's own Watchlist entries count (Decision 3).
- **Calling an operation in-process.** `callOperation(op, raw, context, { source })` (`src/operations/index.js:132`) runs any operation. The command calls it with `{ via: 'cli', caller: { role: 'local', pubkey: null } }` (`src/operations/cli.js:27`, `:131`) and then runs `runAfterAnswer`.
- **Nothing reacts to arrivals today** (story-5 findings, 2026-12-09):
  - the Redis push covers kinds 3, 10000 and 1984 only;
  - the write-policy plugin isn't enabled in Docker;
  - a router stream's `pluginDown` runs only on what that stream brings.
- **The precedent: the tagging-edges real-time path** (ADR tagging-edges/0003 D1-A, D2-A and D8-A; ADR tagging-edges/0005).
  - It is a supervisord program (`docker/supervisord.conf:72–88`).
  - Its bash wrapper (`src/pipeline/tagging-edges/realtime/run.sh`) idles while `switch.json` lacks `"on":true` and runs one Node process while it has it.
  - The Node process holds a live REQ with `limit: 0` on `ws://127.0.0.1:7777` (`realtime/subscription.js`, `subscribe({ url, filters, onEvent, onEose, onClose })`) and catches up after each connect.
  - `src/pipeline/tagging-edges/state.js` has `writeAtomic(file, text)` and `lockHeld(fd)`.
  - It is paired with a daily BullMQ task, `reconcileTaggingEdges`.
- **The scheduler.** BullMQ job schedulers (ADR task-queue-scheduler/0019) need `TASK_QUEUE_ENABLED`. A registry task inherits a 30-minute time-out with `forceKill` (ADR relay-stream-gaps/0003 Amendment 1).
- **Hosted instances.** A brain such as david.tapestry.ninja runs the same tapestry image (`deploy/templates/brain.compose.yml`).
  - So it runs the same supervisord programs: `Dockerfile:135` copies `docker/supervisord.conf` into the image.
  - Its `/etc/brainstorm.conf` is rendered from `config/brainstorm.conf.template` at each start, with `TASK_QUEUE_ENABLED=true` (`:100`).
  - Its `/var/lib/brainstorm` is the brain's `data` volume. Its tapestry container has `mem_limit: 2g`.
  - On 2026-12-09 its public `GET /api/tagging-edges/realtime/status` answered, switched off.
  - A brain gets a new program at its next image roll, with no setup of its own (AC5).
- **What survives.** `/var/lib/brainstorm` survives a recreated container. A lifecycle backup holds the Neo4j dump, the assistant's identity and the admins (ADR graph-operations-foundation/0002 Decision 2), not settings or pipeline state.

**Constraints.**

- **Principles 1 to 3.** The trigger acts for the instance's owner only: his Watchlist and his rank provider, both read by `graph adopt` at each call. Anyone may publish an item z-tagged with a watched header. The trigger hands every arrival to `adopt`, which decides by the owner's rank at that moment. The record logs what happened and is never read back to decide anything.
- **Principle 4.** The graph is written only by `graph adopt`, one transaction per item, each with its change entry. The trigger deletes nothing. Its switch and record are operational state on the data volume, not part of the graph.
- **The SBA pubkey** is never named. `setUp` builds the handles from `K.assistant()` at each call.
- **`graph adopt` doesn't change** (story, Out of scope).
- **Show and Tell.** The only trust decision is story 4's: an author's rank of 5 or more from the owner's provider. The trigger adds none.

## Standing rules checked

Each rule this design touches, where it is set, and the test that holds it:

| Rule | Set by | Held by | How this design meets it |
|---|---|---|---|
| An operation's group is one of `groups.js`'s. A new group is a design change. | ADR graph-operations-foundation/0001 Decision 1 | the loader (`declaration.js`); L1 in `test/operations.test.js` (the catalog loads with no problems) | Both new operations are in `lifecycle`. No new group. Only the group's description line changes. |
| Every graph write declares `apply` and no `run`. `graph adopt` is the one named exception. | ADR graph-operations-foundation/0004 Decision 1 and Amendment 2; ADR 0004 Amendment 2 | W1 in `test/operations/write-path.test.js` | No graph operation is added or changed. The switch writes no node, so it is not a graph write. A lifecycle write keeps `run`, which W1's `lifecycle/keeps-run.js` fixture allows. |
| `apply` does nothing outside its transaction. | ADR graph-operations-foundation/0004 Decision 2 | the write path's suite | Not used. This is why the switch isn't an `apply` write: its value is a file. |
| Two access values. The shell is a `local` caller with no sign-in. | ADR graph-operations-foundation/0001 Decision 3 | H5, H6 and C5 in `test/operations.test.js` | Both operations are `owner-and-admins`. `tapestry lifecycle auto-adopt --on true` works from a shell in the container. |
| Loading the catalog opens nothing. | ADR graph-operations-foundation/0001 Decision 10 | L4 in `test/operations.test.js` | The declarations require their store and `reads.js` inside `run`. |
| A JSON write with another Content-Type is refused 415. | ADR graph-operations-foundation/0004 Decision 8 | W11 and W11b in `test/operations/write-path.test.js` | Built in for every write, the switch included. |
| Graph operations never sign. | ADR graph-operations-foundation/0004 Decision 10 | per-operation checks such as CE41 and DC15 | The program calls only `graph adopt`, which signs nothing. Neither new operation signs or reads a key. |
| A change entry's `byRole` is `owner`, `admin` or `local`. | ADR graph-operations-foundation/0004 Decision 5 | the `CHANGE_ENTRY` schema (`src/operations/changes.js:138`) | The program calls as `local`. No new role. (For the owner, question 2.) |
| One adopt into a concept at a time, re-checked under the lock. | ADR 0004 Decision 7.1 | AD43 | The two lanes and a manual adopt all go through it (Decision 6). |
| Each operation's suite is `test/operations/<group>/<name>.test.js`. | ADR graph-operations-foundation/0001 Decision 12 | T1 in `test/operations.test.js` | The Tester's lane. |
| The catalog's "At a glance" count is pinned. | the catalog-count pins | DS14 (`declare-shared`), `enumerate`, AD40 (`adopt`), `list-misfits`, `mark-field`, `check-brain` | 68 becomes 70. The Tester's lane. |
| A registry task gets a 30-minute time-out unless set. | ADR relay-stream-gaps/0003 Amendment 1 | — | No registry task is added (Option C is rejected). |
| The server's outbound connections: which addresses, and how long each may take. | ledger `2026-10-09-architecture-misses-outbound-connections` | — | One websocket, to the fixed `ws://127.0.0.1:7777` only, with `subscription.js`'s handshake, ping and pong time-outs. `adopt`'s outside rank reads are its own: the public-host guard, 8 s. |
| The SBA pubkey is read at runtime. | CLAUDE.md | — | Never named. The wrapper sources `/etc/brainstorm.conf`, so `getOwnerAssistantPubkey()` and `ownerKey()` find their values, as tagging-edges' wrapper does. |
| A switch the bash wrapper reads is canonical compact JSON, and only its own route writes it. | ADR tagging-edges/0003 D8-A, ADR tagging-edges/0005 D1 | `test/tagging-edges-realtime-wrapper.test.js` (for its own switch) | The same form, written only by `lifecycle auto-adopt` (Decision 2). |

## Options considered

### Where the trigger runs

#### Option A — its own supervised program, a bash wrapper that idles while off and one Node process while on (chosen)

A `[program:auto-adopt]` beside `tagging-edges-realtime`. While the switch is on, its Node process holds a live subscription for watched items and calls `graph adopt` in-process for each one. It also sweeps on its own timer.

- **Pros:**
  - It hears every item that reaches the relay within a second or two, however it got there.
  - It costs nothing while off, which is the default: the idle wrapper is about 3 MB and runs no Node.
  - A defect or a flood can't stall the control panel, which is how the owner turns it off.
  - Operators already know the pattern: a log under `/var/log/supervisor/`, `supervisorctl status`, a switch file on the volume.
  - Brains run it with no setup, since the program is in the image.
- **Cons:**
  - It changes the image, so a brain gets it only at its next roll. Locally, `docker/supervisord.conf` changes only when the image is rebuilt.
  - About 60 MB more while on, on a brain whose container is capped at 2 GB.
  - A switch change takes up to about 2 s to reach it (the file is polled).

#### Option B — inside the control panel process, started at boot

- **Pros:** no image change. No extra process. A switch change can reach it at once.
- **Cons:**
  - The adopt work shares the API's process. A flood of z-tagged items, which anyone can publish, or a defect in the trigger, slows or stops the routes the owner uses to turn it off.
  - Every `supervisorctl restart brainstorm` interrupts it.
  - ADR tagging-edges/0003 D2-B rejected this for the same reasons.

#### Option C — a scheduled task each minute that runs `graph adopt --list` per watched header

- **Pros:** no live connection. It reuses the scheduler and BullBoard.
- **Cons:**
  - Each run covers every watched list again, so its cost grows with the lists, every minute.
  - Queue waits can break "within a minute".
  - It needs `TASK_QUEUE_ENABLED` and a registry time-out.
  - The switch would have to add and remove the schedule.

#### Option D — a `pluginDown` program on the router stream

- **Pros:** it runs at the moment an item arrives.
- **Cons:**
  - It sees only what that one stream brings, not an item that reaches the relay some other way (story: "however it got there").
  - Each of the owner's streams would need it, and the story leaves router streams alone.
  - It runs inside strfry router's process, per event.

### Where the sweep runs

- **In the program, on its own timer (chosen).**
  - One switch stops and starts both (AC5).
  - The first sweep can follow the first connection at once.
  - The interval lives in the switch file.
  - It needs no task queue.
- **A BullMQ scheduled task, paired as `reconcileTaggingEdges` is.**
  - The owner could change the cadence on the Scheduled Tasks panel.
  - But off would have to remove the schedule, and "the first sweep at once" would need a manual enqueue.
  - It depends on `TASK_QUEUE_ENABLED`, and it inherits the 30-minute `forceKill` default unless that is set.

### Where the switch and the record live, and in which group

- **Files on the data volume, read and written by two `lifecycle` operations (chosen).**
  - The bash wrapper can read the switch.
  - Lifecycle writes keep `run`.
  - The group already holds operations that manage the instance's own files (backup, restore).
- **Graph nodes, through `graph` operations.**
  - A switch node would give a change entry for each change.
  - But it would be a node of no concept (ADR graph-operations-foundation/0004 Debt 1), and every read that means the graph's content would have to leave it out, as it leaves `GraphChange` out.
  - The idle wrapper couldn't read it without starting Node.
  - A switch written in a file from `apply` would break Decision 2's "nothing outside the transaction". A `graph` write with `run` would need a second W1 exception.
- **A new group, for example `auto`.** A design change to D1 for two operations. (For the owner, question 1.)

## Decision

We chose **Option A**, with **the sweep on the program's own timer** and **the switch and the record as files on the data volume, behind two `lifecycle` operations**. Only Option A hears every arrival within the minute while leaving the API's process alone. The program owns both arrivals and sweeps, so one switch governs both. Every write still goes through `graph adopt` unchanged.

### Decisions

1. **The program.**
   - `docker/supervisord.conf` gains `[program:auto-adopt]`. Its command is `/bin/bash /usr/local/lib/node_modules/brainstorm/src/pipeline/auto-adopt/run.sh`, with `autostart`, `autorestart`, `startsecs=2`, `startretries=100`, `stopasgroup`, `killasgroup`, `stopwaitsecs=10` and `priority=36`. Its logs are `/var/log/supervisor/auto-adopt.log` and `auto-adopt-error.log`, 5 MB with 2 backups each.
   - **`run.sh`** follows tagging-edges' wrapper:
     - it takes `flock -n` on `<dir>/daemon.lock` (fd 8);
     - it idles while `switch.json`'s first line lacks `"on":true`, polling every 2 s (`AUTO_ADOPT_POLL_SECONDS`);
     - while on, it sources `/etc/brainstorm.conf` in a subshell and runs `node --max-old-space-size=256 src/pipeline/auto-adopt/index.js`;
     - it never exits by itself.

     One difference: it backs off (1 s doubling to 30 s) only after a non-zero exit. The engine exits 0 when it sees the switch off, so an off followed by an on starts again within a poll.
   - **`index.js`** refuses to start unless the wrapper's lock is held on fd 8 (`lockHeld` from `src/pipeline/tagging-edges/state.js`), so one engine runs at a time.
   - **Off.** The engine reads the switch every 2 s. When it is off, the engine closes the subscription, writes the record and the status, and exits 0.
   - **An adopt in flight when the process ends** is committed or rolled back whole by Neo4j. Each item is one transaction (ADR 0004 Decision 7), so no item is left half-adopted.
2. **The switch.**
   - **Where.** `<dir>/switch.json`. `<dir>` is `AUTO_ADOPT_STATE_DIR`, else `/var/lib/brainstorm/auto-adopt`. The folder is 0700 and the files 0600.
   - **Its form.** Canonical compact JSON, in this key order:
     `{"version":1,"on":true,"sweepMinutes":60,"onSince":"<ISO>","changedAt":"<ISO>","by":{"role":"owner","pubkey":"<hex>"}}`.
     `onSince` is null while off. `by.pubkey` is null for `local`. No other value can hold the text `"on":true`.
   - **Missing** means off, with `sweepMinutes` 60. That is a new instance (AC5).
   - **Unreadable** means off, and the results read reports `switch-unreadable`.
   - **Written only by `lifecycle auto-adopt`**, atomically (`writeAtomic`).
   - **It is on the data volume**, so it survives a restart and a redeploy (AC5). It is not in a backup (For the owner, question 7).
3. **Arrivals.**
   - **The headers.** At start, the engine reads the Watchlist with `setUp(read)` and then `watchlistOf(read, set.watchlist)`. Only the owner's own entries count. The headers are the map's keys, sorted.
   - **No headers.** When the instance isn't set up or the Watchlist is empty, there is no subscription. The status says why (Decision 9).
   - **The subscription.** Otherwise there is one: `subscribe({ url: 'ws://127.0.0.1:7777', subscriptionId: 'auto-adopt', filters: [{ kinds: [9999, 39999], '#z': headers }] })`, live only (`limit: 0`). Back-dated items are delivered too, since the filter has no `since`.
   - **Each event gives only its ref:**
     - for kind 39999, its address (`keyOf` from `import/_letters.js`);
     - for kind 9999, its id.

     `graph adopt` reads the item from the relay again and verifies it. Nothing else in the event is trusted.
   - **The arrival queue.** The ref joins it. The queue is a set, so a ref already waiting isn't added twice. A ref being judged that arrives again (a newer version) is queued again.
   - **A dropped connection.** The engine subscribes again after 1 s, rising to 15 s (tagging-edges' `reconnectDelay`). Each later connection's EOSE asks for a sweep, since items stored between two connections reached no subscription.
   - **A Watchlist change** (AC3). At each sweep's start the Watchlist is read again. If the headers changed, the subscription is closed and opened with the new ones.
     - A removed header is no longer acted on at once: `graph adopt` reads the Watchlist at each call and answers `not-watched`.
     - An added header is watched from the next sweep at the latest. Turning the switch off and on applies it at once. (For the owner, question 6.)
4. **Sweeps.**
   - **When one runs:**
     - at once after the first connection's EOSE, or at once after start when there are no headers. This is AC5's first sweep "at once", and AC2's catch-up after a time off or down;
     - then `sweepMinutes` after the previous sweep started;
     - after a later connection's EOSE;
     - 5 minutes after a sweep that a problem ended (`RETRY_MINUTES`), or sooner when `sweepMinutes` is shorter.
   - **Never two at once.** Asks that come during a sweep make one more sweep after it. A sweep that takes longer than the interval delays the next.
   - **A sweep:**
     1. reads the Watchlist (Decision 3);
     2. for each header, sorted, calls `graph adopt { list: header }`;
     3. while the answer's `next` isn't null, calls again with `{ list, until: next.until }`, plus `after: next.after` when `next` has one. So a sweep covers the whole list (AC2).
   - **What ends part or all of a sweep:**
     - `not-watched-list` (the entry was removed meanwhile) ends that header's part. Nothing is recorded for it;
     - `not-set-up` ends the sweep with that problem;
     - a 500 ends the sweep with a problem (Decision 9).
   - **`crowded` seconds** in an answer are recorded as a `crowded` problem with `adopt`'s note. They don't end the sweep.
   - **Its status.** At its end, the sweep writes `lastSweep: { startedAt, finishedAt, covered, counts: { adopted, skipped, failed }, headers }`. `covered` is false when a problem ended it.
   - **It never skips an item because of the record.** Every item is judged by `graph adopt` again (principle 3; AC4's last sentence).
5. **How the engine calls `graph adopt`.**
   - **In-process, as the command does.**
     - It takes `findOperation('graph', 'adopt')` from `loadOperations()`.
     - It calls `callOperation(op, inputs, { via: 'cli', caller: { role: 'local', pubkey: null } }, { source: 'body' })`, so typed inputs are checked without coercion.
     - It then runs `runAfterAnswer(answer.after, op)`, as `cli.js` does before it exits.
   - **The outcome** is exactly a manual `graph adopt --item` from the instance's shell: the same element, external source, link and change entry (AC1). Graph history shows the entry's `byRole` as `local`, as it does for the command. Each line of the record names its entry's id (Decision 8). (For the owner, question 2.)
   - **`graph adopt` reads the rank, the cutoff and the Watchlist at each call.** The trigger reads none of them itself, except the Watchlist's headers, which it needs to subscribe and to sweep.
   - **Nothing signs.** The engine signs nothing, publishes nothing and reads no secret key. It reads the graph only through `src/operations/graph.js`.
6. **Two lanes.**
   - **The arrival lane** takes refs from the queue one at a time and calls `{ item: ref }`.
   - **The sweep lane** runs sweeps.
   - **They run side by side**, so an arrival never waits behind a sweep's list call, which can take 40 s (ADR 0004's `BUDGET_MS`).
   - **Two adopts of one item**, from the two lanes or from a manual adopt, go one at a time through `adopt`'s lock on the concept's header. The second finds the first's link: one element, one external source (ADR 0004 Decision 7.1, AD43). AC6's first bullet rests on this.
   - **Within a minute (AC1).**
     - When the lane is idle, an arrival is judged a second or two after it reaches the relay.
     - In a burst, each arrival waits for those before it.
     - An author with no assertion on the local relay can cost an outside read of up to about 8 s (ADR 0004, Debt).
     - `ARRIVAL_LANES = 1` is a constant, so a later story can raise it. (For the owner, question 5.)
7. **Bounds.**
   - **The arrival queue** holds at most 1,000 refs (`QUEUE_MAX`). A ref past that isn't queued. It is counted in the status's `dropped`, and a sweep is asked for, which reaches it. A flood costs bounded memory and loses nothing.
   - **One websocket**, to the fixed local URL only, with `subscription.js`'s handshake (10 s), ping (30 s) and pong (10 s) time-outs. `graph adopt`'s outside reads keep their own bounds.
   - **The heap** is capped at 256 MB.
   - **The record** has its own cap (Decision 8).
8. **The results record.**
   - **Where and when.** `<dir>/results.json`, written only by the engine, atomically. It is written at most every 10 s while something has changed, at the end of each sweep, and at exit. A crash loses at most the last 10 s of the record. The adoptions themselves are in graph history.
   - **Its shape:** `{ version: 1, items, problems, dropped }`.
   - **A line** is `{ item, author, via, list, outcome, reason, detail, path, element, externalSource, change, rank, firstAt, lastTriedAt, tries }`:
     - `via` is `arrival` or `sweep`;
     - `list` is the header for a sweep, null for an arrival;
     - `outcome`, `reason`, `detail`, `path`, `element`, `externalSource` and `rank` are as `graph adopt` answered them (ADR 0004 Decision 9, Amendment 1.6);
     - `change` is the entry's id, or null.
   - **Repeats collapse.** When `adopt` answers an item with the same `outcome` and `reason` as that item's newest line, the line's `lastTriedAt`, `tries`, `via`, `detail` and `rank` are updated and no line is added (AC4, third bullet). Any other answer starts a new line.
   - **Order.** Newest first by `firstAt`, then by `item`. A line that only repeats stays where it began, so hourly sweeps never push repeated skips above newer adoptions.
   - **Kept.** Every line whose `lastTriedAt` falls in the last 30 days (`RETAIN_DAYS`). Older lines are dropped at each write.
   - **Capped.** At most 20,000 lines (`LINES_MAX`). Past that, the oldest skipped lines go first, then the oldest of the rest, and each counts in `dropped`. So a line younger than 30 days is dropped only when 20,000 or more lines fall within 30 days, as in a flood. (For the owner, question 3.)
   - **A problem** is `{ code, words, firstAt, lastAt, tries }`. Problems collapse the same way, by code and words, are kept 30 days, and are capped at 200.
   - **It is a log** (principle 3). The engine reads it only to collapse its own lines, never to decide whether to try an item.
9. **Status and problems.**
   - **`<dir>/status.json`** is written by the engine at start, on each change, and every 30 s. It holds `{ version: 1, startedAt, seenAt, connected, watching, lastArrivalAt, lastSweep, sweepRunning, nextSweepDueAt, queued, dropped, problem }`.
   - **`problem`** is the one that stops the trigger now, or null once it works again. Its codes are:
     - `not-set-up`. The words are `setUp`'s missing pieces, worded as `adopt` words them ("graph adopt can't run on this instance yet: …");
     - `relay-unreachable`, when the subscription or `adopt` can't reach the own relay;
     - `adopt-failed`, a 500 from `adopt`, with its error's words.

     `crowded` goes into `problems` only.
   - **Not set up** (AC5, last bullet). Turning the trigger on succeeds. The engine runs with no subscription. Each sweep records `not-set-up` and calls nothing, so nothing is written to the graph.
10. **The two operations,** in `src/operations/catalog/lifecycle/`, both `owner-and-admins`:
    - **`auto-adopt.js`**, a write with `run`.
      - **Inputs:** `on` (boolean) and `sweepMinutes` (integer, 5 to 1440). Both are optional, but at least one must be given, or the call is refused `nothing-asked` (400). (For the owner, question 4.)
      - **What it does:**
        - it reads `switch.json` (missing or unreadable means off, 60);
        - it applies the inputs. `onSince` is set when off turns to on, kept while on, and null when off;
        - it sets `changedAt` and `by` from the caller, with a null pubkey for `local`;
        - it writes the file atomically.
      - **An unreadable file is overwritten**, so turning it off always works.
      - **A call that changes nothing** writes nothing and answers `changed: false`.
      - **The answer:** `{ on, sweepMinutes, onSince, changedAt, by, changed }`.
      - **Its description** says that the program sees a change within about 2 s; that turning it on starts the first sweep at once; what the trigger does and when; and that it uses the owner's Watchlist and rank through `graph adopt` (AC6). It points to `lifecycle auto-adopt-results`.
    - **`auto-adopt-results.js`**, a read.
      - **Inputs:** `limit` (1 to 200, default 50), `cursor` and `outcome` (`adopted`, `skipped` or `failed`, optional).
      - **Its cursor** is `reads.js`'s `encodeCursor` and `decodeCursor`, at the position `[firstAt, item]`. It is refused `invalid-cursor` (400) when it isn't one this read gave.
      - **The answer:** `{ on, sweepMinutes, onSince, changedAt, by, running, startedAt, seenAt, watching, lastArrivalAt, lastSweep, nextSweepDueAt, queued, dropped, problem, problems, items, cursor }`.
      - **`running`** is true when `seenAt` is within the last 90 s.
      - **On, but not running**, answers `problem: { code: 'not-running', … }`. Its words say the program isn't running, that this instance's image may be older than the trigger, and that `supervisorctl status auto-adopt` in the container shows why.
      - **`nextSweepDueAt`** is null while off.
      - **It reads the three files only**, never Neo4j or a relay, so it answers when Neo4j is down.
    - Both require `store.js` and `reads.js` inside `run` (L4).
11. **Where it is written down.**
    - `src/operations/groups.js`: lifecycle's line becomes "The instance's lifecycle: backup, restore, firmware, migrations, status, and the work it does by itself."
    - `docs/GRAPH_OPERATIONS_CATALOG.md`:
      - two rows in § 8, each naming this ADR;
      - "At a glance (70 operations)" and "Lifecycle (8)", adding auto-adopt and auto-adopt-results.
    - `OPERATIONS.md`: a section for the program beside the tagging-edges real-time path's. It covers its files, its log, `supervisorctl status auto-adopt`, and that a brain gets it at its next image roll.

## Consequences

- **What this enables.**
  - The book's fourth bullet: a watched item is adopted with no one involved, and a skipped one is retried every sweep until it qualifies.
  - Loom G6.4 (alerts on a trusted author's new item) could later share this program's subscription and record. That is not decided here.
- **What it constrains.**
  - `tapestry graph history` can't tell the trigger's adoptions from the shell's. The trigger's record can: each line names its entry.
  - A change to `graph adopt`'s answer shape reaches the record. The program's suite pins the fields it copies.
  - `src/pipeline/tagging-edges/realtime/subscription.js` and `state.js` now serve two programs. Their suites stay their own.
- **Debt.**
  - An added header waits for the next sweep (Decision 3).
  - One arrival lane (Decision 6).
  - The record lives on the volume and isn't in a backup, so it doesn't move with a restore to another instance (question 7).
  - Each sweep reads the rank again for every still-skipped author. An author with no local assertion costs one outside read per `list` call (ADR 0004 Debt). A large list of unranked authors makes a long sweep, though it never overlaps the next.
- **Live preconditions** for AC6's live check (checked read-only in Test Design, not assumed):
  - the owner's brain runs an image with the program: `auto-adopt-results` answers `running: true` once it is on;
  - his rank recalculation is published.

  Until then, the live check is a dry run and a test item by an author ranked 5 or more, as the story says.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **New: `src/pipeline/auto-adopt/run.sh`.** The wrapper (Decision 1). Bash 3.2-compatible, no `set -e`, no secret on any argv, as tagging-edges' is.
- **New: `src/pipeline/auto-adopt/index.js`.** The engine.
  - `start(deps)` holds the two lanes, the queue, the sweep timer, the switch poll and the status heartbeat.
  - `deps` has `subscribe`, `adopt(inputs)` (which calls `callOperation` and `runAfterAnswer`), `readWatchlist()` (`setUp` then `watchlistOf`, through `src/operations/graph.js`'s `read`), `now`, timers and `store`. Suites replace them.
  - A `main()` runs it under the wrapper after `lockHeld(8)`.
  - It requires `_adopt.js`'s `setUp` and `watchlistOf`, and `import/_letters.js`'s `keyOf`.
- **New: `src/pipeline/auto-adopt/store.js`.**
  - the folder (`AUTO_ADOPT_STATE_DIR`);
  - `parseSwitch`, `canonicalSwitch`, `readSwitch` and `writeSwitch`;
  - `readRecord`, `addResult(record, answerItem, { via, list, at })` (the collapse), `addProblem`, `prune(record, now)` (30 days, then the cap) and `writeRecord`;
  - `readStatus` and `writeStatus`.

  Every write goes through `writeAtomic` from `src/pipeline/tagging-edges/state.js`. It requires only `fs`, `path` and that module.
- **New: `src/operations/catalog/lifecycle/auto-adopt.js` and `auto-adopt-results.js`** (Decision 10), with `_autoAdopt.js` if they share code. Both reach the files only through `store.js`, required inside `run`.
- **Changed: `src/pipeline/tagging-edges/realtime/subscription.js`.** `subscribe` takes an optional `subscriptionId`, defaulting to `'tagging-edges-realtime'`, so its RSUB pins and the tagging-edges engine are unchanged.
- **Changed:** `docker/supervisord.conf` (the program), `src/operations/groups.js` (the line), `docs/GRAPH_OPERATIONS_CATALOG.md` and `OPERATIONS.md` (Decision 11).
- **Unchanged:** `adopt.js`, `_adopt.js`, `_rank.js`, `write.js`, `changes.js`, the task registry and router streams.
- **Tester's lane, not the Implementer's.**
  - The suites under `test/operations/lifecycle/` for the two operations.
  - The engine's and the wrapper's suites, registered in `test/registry.js`, as `tagging-edges-realtime-*` are.
  - The six catalog-count pins, from 68 to 70.
  - The scoped gate only. No full `npm test` on this Mac (memory `local-tapestry-container-is-agent-memory`). Each suite sets `AUTO_ADOPT_STATE_DIR` to a temporary folder.
- **Live checks** run on the owner's brain after its image rolls, never on this Mac's container.
- **Branches.** `feat/dlist-watchlist` from `staging` only. No sandbox branch serves these operations or this program.

## Out of scope

- Trust per followed list, a Following page and per-list schedules (P-177). Alerts and the adopt Pin (G5.6, G6.4).
- Any change to `graph adopt`'s checks, outcomes, caps or cutoff.
- Setting up or changing router streams.
- A control-panel page for the switch or the record.
- A history of switch changes beyond the last one.
- Putting the switch or the record into a lifecycle backup.
- A newer version of an adopted item, deletions and retractions (story 4's Out of scope, unchanged).

## Ratified by the owner

The owner ratified all seven as recommended at the Architecture gate, on 2026-12-09.

1. **The group and the names.** I recommend `lifecycle auto-adopt` and `lifecycle auto-adopt-results`.
   - A `graph` operation would need a second W1 exception for a write that changes no node.
   - A new group (for example `auto`) is a design change to D1 for two operations. It is worth it only if more automatic work (G6.4) is planned soon.
2. **Graph history names the trigger's adoptions `local`,** as it names the shell's. I recommend this. A new role would change `CHANGE_ENTRY`'s `byRole` enum and history's `by` filter. The trigger's record links each adoption to its entry.
3. **A cap of 20,000 lines on the record,** oldest skips dropped first and counted. I recommend this. "At least 30 days" then holds unless a flood brings 20,000 or more items in 30 days.
4. **`sweepMinutes` from 5 to 1440,** default 60. I recommend this.
5. **"Within a minute" as Decision 6 states it.** It holds while the arrival lane is idle. In a burst, or behind an unranked author's 8 s outside read, it can take longer. I recommend accepting this, with `ARRIVAL_LANES` kept as a constant.
6. **An added Watchlist header is watched from the next sweep** (AC3's floor), or at once after an off and on. I recommend this over polling the Watchlist every minute.
7. **The switch and the record aren't in a backup,** so a restore onto another instance starts with the trigger off. I recommend this.

The Product Owner's four details (within a minute; hourly by default, changeable; at least 30 days, one line per repeated skip; the first sweep at once) are met as Decision 6, Decisions 4 and 10, Decision 8 and Decision 4 state them.

## Amendment 1 (Test Design, 2026-12-09): the points the tests had to pin

> **Added in Test Design; the owner ratified it at the Test Design gate on 2026-12-09, point 5's text match included.** The Decisions above are unchanged.

Writing the tests found these points this ADR left open. Each is settled here as the tests now pin it. Test ids are in the test plan, `engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.test-plan.md`.

1. **The engine's seam** (Implementation notes; AE1, AE2, AE25).
   - `index.js` exports `start`, `main` and `defaultDeps`.
   - `start(deps)` returns `{ done }`, or a promise that is `done`. `done` settles with 0 once the engine has ended after seeing the switch off.
   - The engine never calls `process.exit`. `main()` does, after `lockHeld(8)`.
   - Started with the switch already off, the engine ends within 2 s and adopts nothing.
2. **What each of `deps` is** (AE3–AE28).
   - `subscribe({ url, subscriptionId, filters, onEvent, onEose, onClose })` → `{ close() }`: `subscription.js`'s contract, with the new `subscriptionId`.
   - `adopt(inputs)` → a promise of `{ status, body }`, as `callOperation` answers, with `runAfterAnswer` already run.
   - `readWatchlist()` → a promise of `{ missing, watchlist }`. `missing` is `setUp`'s list. `watchlist` is `watchlistOf`'s map, or null when something is missing.
   - `now()` → milliseconds.
   - `timers` is `{ setTimeout, clearTimeout, setInterval, clearInterval }`, with Node's signatures. The engine waits only through these and reads the time only through `now`.
   - `store` is `store.js`. The engine reaches the three files only through it.
   - `log(line)`.
   - The arrival lane calls `adopt` with exactly `{ item }`. A sweep calls it with exactly `{ list }`, then `{ list, until }` or `{ list, until, after }`. It never passes `dryRun`.
3. **`defaultDeps()`** (AE29, AE30). Its `adopt` calls `findOperation('graph', 'adopt')`, `callOperation` and `runAfterAnswer` from `src/operations/index.js`'s exports. Its `readWatchlist` calls `setUp` and `watchlistOf` from `_adopt.js`'s exports. That way a suite that swaps those exports reaches them. With anything missing, `watchlistOf` isn't called.
4. **`store.js`'s signatures** (AS1–AS17).
   - `canonicalSwitch(switch)` → text.
   - `parseSwitch(text)` → the switch, or null for text that isn't one.
   - `readSwitch()` → the switch. Missing or unreadable reads as off, `sweepMinutes` 60, `onSince` null.
   - `writeSwitch(switch)`.
   - `readRecord()` → `{ version: 1, items: [], problems: [], dropped: 0 }` when there is no file.
   - `addResult(record, answerItem, { via, list, at })` and `addProblem(record, { code, words }, { at })` each return the record. `at` is ISO text.
   - `prune(record, now)` takes `now` in milliseconds and returns the record.
   - `readStatus()` → null when there is no file. `writeStatus(status)`.
   - A line's `change` is the answer's `change.id`.
   - "That item's newest line" (Decision 8) is the item's line with the latest `firstAt`.
   - A tie in `firstAt` is ordered by `item`, ascending. The results read's cursor uses the same order.
   - The cap drops the oldest by `lastTriedAt`, skipped lines first. Only lines dropped by the cap count in `dropped`. Lines older than 30 days go without counting.
5. **Which problem is which** (AE19, AE20, AR8).
   - `relay-unreachable` is raised in two cases:
     - the subscription closes with `connection refused`;
     - `adopt` answers 500 with words saying its own relay couldn't be reached. The engine tells these apart by adopt's error text ("couldn't be reached").
   - Any other 500 is `adopt-failed`. Its words hold adopt's error.
   - `relay-unreachable` clears at the next EOSE. A sweep that ends with no problem clears the rest.
   - `switch-unreadable` (Decision 2) is the results read's `problem` when `switch.json` can't be read. The switch then reads as off, so `not-running` doesn't apply.
6. **The wrapper's seams** (AW1–AW9), as tagging-edges' wrapper has them:
   - `BRAINSTORM_CONF`, default `/etc/brainstorm.conf`;
   - `AUTO_ADOPT_POLL_SECONDS`, default 2;
   - `node`, `flock` and `sleep` by their bare names, found through PATH;
   - `index.js` found beside `run.sh`;
   - `<dir>` made 0700.

   A second wrapper on the same folder never starts node. What it does instead (wait and exit, as tagging-edges' does) is the Implementer's choice.
7. **An empty Watchlist** (Decision 3 "the status says why"; AE17). There is no subscription. A sweep runs at once and calls nothing. The status says `watching: []` and `connected: false`. No `problem` code is pinned for it.
8. **When the next sweep is due** (Decision 4; AE9, AE18, AE27).
   - After a covered sweep, `nextSweepDueAt` is exactly that sweep's `startedAt` plus `sweepMinutes`.
   - After a sweep a problem ended, the next is due `min(5, sweepMinutes)` minutes after that sweep finished.
9. **The status's counts** (AE26, AE27).
   - `connected` is true after the subscription's EOSE and false after its `onClose`.
   - `queued` counts the refs waiting, not the one being judged.
   - `lastArrivalAt` is when `adopt` answered an arrival.
10. **The operations' words** (AA12, AR13). Each description must say, in words the tests match:
    - `lifecycle auto-adopt`: graph adopt; the owner's Watchlist and rank; arrivals; sweeps; that the program sees a change within about "2 s"; that turning it on starts the "first sweep … at once"; that it starts off; and `auto-adopt-results`.
    - `lifecycle auto-adopt-results`: graph adopt; the Watchlist and rank; arrivals; sweeps; "30 days"; "newest first"; that a repeated skip shows once; and how to turn the trigger on and off.
11. **The results answer while off or unseen** (AR2, AR6, AR7).
    - `running` is false when there is no `status.json`.
    - `not-running` is the problem only while the switch is on.
    - The record stays readable while off.

## Amendment 2 (Review round 1, 2026-12-09; the owner's ruling): the seven round-1 findings

Review round 1 (`engineering-team/reviews/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md`) found two blocking and five non-blocking problems. The owner ruled on 2026-12-09 that all seven be fixed before the PR, with the recommended fix wherever there were two. The Lead recorded the fixes below; the owner ratified them at the round-2 Review gate, on 2026-12-09, with 2.4's cap rationale corrected by Amendment 3.2.

1. **B1: the wrapper never starts node again at once after a clean exit.** After exit 0, `run.sh` naps one poll (`AUTO_ADOPT_POLL_SECONDS`) before it reads the switch again. A switch the wrapper reads as on and the engine reads as off, for example `sweepMinutes` 0, then starts node at most once a poll, not hundreds of times a second. An off and then an on still starts again within a poll or two. This replaces Decision 1's "one difference" sentence; OPERATIONS.md § 12.10 says the same. The engine's exit codes keep their meaning.
2. **B2: a subscription closed before its EOSE is a problem, and sweeps don't wait for EOSE.**
   - A close that comes before that subscription's EOSE, for any of `subscription.js`'s reasons (`connection refused`, `connection dropped`, `filter refused (CLOSED)`, `filter refused (NOTICE)`, `no pong`), sets `relay-unreachable`. Its words name the own relay and the reason. It clears at the next EOSE (Amendment 1.5).
   - When such a close comes and no sweep is running or scheduled, a sweep is scheduled `min(RETRY_MINUTES, sweepMinutes)` later. `graph adopt`'s list reads use their own connection; if they fail too, that sweep records the 500 as Decision 9 says. So AC2's sweeps go on while the live subscription is refused.
   - This amends Amendment 1.5 and Decision 4's "When one runs".
3. **N1: an item refused on arrival doesn't mark the trigger as failing.** A 4xx answer to an arrival, other than `not-set-up`, goes into the record's `problems` only, as `crowded` does, and leaves `status.problem` alone. `not-set-up` and 500s are as before. Deviation 6's text is corrected to match.
4. **N2: an adopted item keeps one line.** In `addResult`, an answer `skipped` `already-adopted` for an item whose newest line is `adopted` is a repeat of that line: its `lastTriedAt` and `tries` are updated, and no line is added. So a sweep never adds a line for an item already adopted and recorded. Decision 8's cap rationale is corrected: the record holds about one line per item the trigger acted on in the last 30 days, plus one per distinct repeated skip, so the 20,000-line cap is reached only when 20,000 or more items were acted on within 30 days.
5. **N3: a sweep that makes no progress ends.** When a `list` answer's `next` equals the inputs just sent (the same `until` and `after`) and it answered no item, that header's part of the sweep ends with the problem `adopt-failed`, in words naming the header and the second. The sweep is then not covered, so the next is due `min(RETRY_MINUTES, sweepMinutes)` later (Amendment 1.8).
6. **N4: Deviations 3, 4, 5, 6 and 8 are pinned by tests**, with the round-2 tests: the out-of-range `sweepMinutes` read as unreadable; the re-timed sweep after a new `sweepMinutes`; the thrown sweep and the failed Watchlist read ending as `adopt-failed`; the refused arrival (as 3 above); and the coalesced status write.
7. **N5: OPERATIONS.md § 12.10 points to § 12.9's "Installing it locally" steps,** which install `auto-adopt` without a rebuild unchanged.

## Amendment 3 (Review round 2, 2026-12-09; the owner's ruling): the two round-2 findings

Review round 2 passed with two findings that don't block (R2-1 and R2-2 in the review). The owner ruled on 2026-12-09 that both be fixed before the PR, with the recommended fix, and ratified this amendment at the round-3 Review gate, on 2026-12-09.

1. **R2-1: the engine writes the record at exit only when it changed.** `finish()` writes `results.json` only when a line or a problem was added or updated since it was last written. So a start that reads the switch as off and exits at once (the wrapper and the engine disagreeing, Amendment 2.1) rewrites no record, whatever its size. The status is still written at exit, so the results read shows when the engine last ran. The engine's exit codes keep their meaning.
2. **R2-2: the cap's rationale, corrected.** Amendment 2.4's last sentence is replaced by this. Every sweep answers every item of every watched DList, and each answer refreshes that item's line, so a line ages out only when its item has left the watched DLists or the trigger has been off for 30 days. The record therefore holds about one line per item of the watched DLists, plus one per arrival and distinct repeated skip in the last 30 days. The 20,000-line cap is reached when the watched DLists hold about 20,000 items in all, or when a flood brings that many. Past that, each sweep drops the oldest skip lines and adds them back, and the newest adoptions can fall below them in the first page. That is accepted as Debt: the owner's watched DLists hold a few dozen items today. A later story can raise the cap or stop recording a sweep's repeats.
