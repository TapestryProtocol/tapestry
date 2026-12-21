# ADR 0006: The CLI's writes of config.json take a lock

**Status:** Accepted
**Date:** 2026-12-21
**Story:** `engineering-team/stories/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.md`
**Amended:** Amendment 1 (2026-12-21, after review round 1), below.
**Amends:** ADR graph-operations-first-slice/0090: its Consequences bullet on writing `config.json` with no lock, and "A lock on `config.json`" under Not decided here, which this ADR decides.

## Context

The external CLI (`clients/cli/`) keeps a home, `TAPESTRY_HOME`, readable only by its user (ADR graph-operations-foundation/0006 Decision 3). Two commands write its `config.json`, each by reading the file, changing it in memory and writing it back whole (a temporary file, then a rename, in `writePrivate`, `clients/cli/src/identity.js:55`):

- `tapestry key new --profile <name>` adds `profiles.<name>` (`addProfile`, `identity.js:364`, called from `newProfileKey`, `identity.js:404`);
- `tapestry use <url>` sets `instance` (`use`, `clients/cli/src/main.js:106`, through `writeConfig`, `identity.js:72`).

Nothing stops two runs from writing at once. A run that read the file before another run's write landed, and renames its own copy after, drops what the other run wrote. ADR 0090's Consequences accepted this and covered `key new --profile` with timing: after its write a run reads its entry back, waits `SETTLE_MS` (100 ms, `identity.js:356`), "by when such a run has written", reads it again, and merges its entry in again up to `ADD_TRIES` (5) times. `tapestry use` has no check at all. ADR 0090 said "A lock is not added here".

Ledger row `2026-12-21-np11b-profile-dropped-under-load` has the evidence that this fails:
- NP11b failed CI run 50724360019: a run exited 0 and its profile was not in `config.json`.
- The race happens on most trials. On this Mac, idle, 52 of 90 runs had to write their entry again. The read-back hid it because every rival finished its write inside 100 ms: a read-to-rename window of 0.64 ms at most idle, and 67 ms at most under heavy CPU and disk load.
- With one run held 150 ms before its rename, 19 of 20 trials failed, every dropped profile from a run that exited 0.

Any settle time is a bet on the slowest machine the CLI will run on. The read-back can't make the promise either, since a rival's write can land after the last check. Only keeping every other writer out between a run's read and its rename can.

Constraints:
- **No new dependency, no native module.** The CLI's dependencies are `ajv` and `nostr-tools`, and the project is JS without a build (CLAUDE.md). Node has no `flock`.
- **Synchronous code.** `identity.js` does its file work synchronously, and already blocks without giving up the thread with `pause` (`Atomics.wait`, `identity.js:44`).
- **Readers never wait.** Every write is already whole (a rename), so a reader sees one whole file or another. Signing in, `key show`, `key list`, picking the instance and `keyFilesOf` read with no lock, and stay so (story AC6).
- **A run that is killed must not block the home** (AC4), and **a run must never wait forever** (AC5).
- **Platforms.** The CLI runs on macOS and Linux, and its code allows for Windows (`process.platform !== 'win32'` around mode checks). A home is one OS user's on one machine.

No concept in the graph is touched.

## Options considered

### Option A: a lock file around every CLI write of `config.json` (chosen)

`<home>/config.json.lock`, made exclusively before a run reads `config.json` to change it, and removed after its rename. It holds who made it, so a lock left by a run that died can be told from one that is still writing. The read-back, `SETTLE_MS` and `ADD_TRIES` go.

- Pros: no time decides whether a run keeps its entry. It covers `tapestry use` too. Readers are untouched. It's a few dozen lines in `identity.js`, with no dependency.
- Cons: a new file in the home while a run writes; rules for a lock whose maker died; a bound on how long a run waits.

### Option B: a longer settle time, or more tries

Raise `SETTLE_MS` to, say, 1 s, and `ADD_TRIES`.

- Pros: a two-line change.
- Cons: still a bet on the slowest runner, which is how NP11b failed. Every `key new --profile` run pays the wait, however idle the machine. `tapestry use` stays uncovered. OPERATIONS.md §15 and the story ask for a fix at the root, and this isn't one.

### Option C: one file per profile

`key new --profile` makes `<home>/profiles/<name>.json` with flag `wx`, so it never rewrites a shared file.

- Pros: no shared read-modify-write for `key new --profile`, so no lock.
- Cons: it reverses ADR 0090 Decision 1 (profiles live in `config.json`, and a person writes one there by hand), so lookup, `key list` and the README change. Existing homes need both places read. `tapestry use` still rewrites `config.json` with no lock.

### Option D: optimistic concurrency

Before its rename, a run checks that `config.json`'s inode and mtime haven't changed since its read, and starts again if they have.

- Pros: no lock file.
- Cons: neither POSIX nor Node offers an atomic compare-and-rename, so another write can still land between the check and the rename. The window shrinks, but the race stays.

### Option E: an operating-system lock

`flock` or `fcntl` on `config.json`.

- Pros: the kernel releases it when its process dies, so there is nothing stale to judge.
- Cons: Node has neither, and it would need a native module, which the constraints rule out.

### How the lock file is made (within Option A)

- **A1, chosen:** write the holder's record whole to a temporary file in the home, then `fs.linkSync(tmp, lock)`. `link` fails with `EEXIST` when the lock is there. The lock appears with its whole record, or not at all.
- **A2:** `fs.writeFileSync(lock, record, { flag: 'wx' })`. That is an exclusive open, then a write. A run killed between the two leaves an empty lock, which no rule can judge without a clock.
- **A3:** `fs.symlinkSync(record, lock)`, with the record as a dangling link's target, as Emacs's lock files do. It needs no temporary file, but making a symlink on Windows needs a privilege most users lack.

### How a lock whose maker died is told (within Option A)

- **By its process, chosen:** the lock names its maker's pid and host. A lock from this host whose pid is gone is stale.
- **By its age:** a lock older than some time is stale. That takes a live run that stalls past the time for a dead one, and its lock away from it: the failure this story fixes.

## Decision

We chose **Option A, made as in A1, with staleness by process**, because it is the only option in which no time decides whether a run keeps its entry, and it covers both writers. Time decides only when a waiting run gives up, and a run that gives up exits 3 and says why, never 0.

### Decision 1. One function writes `config.json`, under the lock

`updateConfig(home, change)` is the only code that writes `config.json`:

1. make the home if it isn't there (`ensureHome`), since the lock lies in it;
2. take the lock (Decision 2);
3. read `config.json` (`readConfig`), and call `change(config)`, which returns the next whole config, or `null` to write nothing, or throws;
4. write the result with `writePrivate`, unless `change` returned `null`;
5. release the lock (Decision 4), in a `finally`, whatever steps 3 and 4 did.

`writeConfig(home, patch)` keeps its signature and becomes `updateConfig(home, (c) => ({ ...c, ...patch }))`, so `tapestry use` takes the lock with no change in `main.js`.

`addProfile(home, file, name, entry)` becomes one `updateConfig` call whose `change`:
- writes nothing when `profiles.<name>` is there already and names the same `keyFile`;
- throws today's Usage, "Profile '<name>' was put in <file> by something else while key new ran, so it wasn't added.", when it is there and names anything else;
- otherwise returns the config with `profiles.<name> = entry` added, keeping every other key and profile, as Decision 7 of ADR 0090 says.

A non-`CliError` from `updateConfig` is turned into today's Failed, "<file> can't be written (<code>), so profile '<name>' wasn't added.", and `newProfileKey` removes the key file it made, as it does today (`identity.js:418-423`). `holdsProfile`, `ADD_TRIES`, `SETTLE_MS` and the retry loop go. `newProfileKey`'s read before it makes the key file stays, as a quick refusal with no lock; the check inside `change` is the one that counts.

### Decision 2. Taking the lock

The lock is `<home>/config.json.lock`. Its record is one line of JSON:

```json
{"pid":12345,"host":"<os.hostname()>","token":"<16 random hex characters>","since":"<ISO time>"}
```

To take it, a run:
1. writes its record to `<home>/.config.json.lock.<token>.tmp`, mode 0600, flag `wx`;
2. tries `fs.linkSync(tmp, lock)`. On success it holds the lock. On `EEXIST` it goes to step 3. On `EPERM`, `ENOTSUP`, `EOPNOTSUPP` or `ENOSYS` (a filesystem with no hard links), it tries `fs.writeFileSync(lock, record, { flag: 'wx', mode: 0o600 })` instead, for this attempt and every later one in the run; that one's `EEXIST` also goes to step 3. Any other error is thrown;
3. reads the lock's record. A lock that has gone (`ENOENT`) sends it back to step 2 at once. A stale record (Decision 3) is taken over (Decision 3), and then step 2 again at once. Otherwise:
4. it waits 10 to 40 ms, chosen at random each time, with `pause`, and goes back to step 2, until `LOCK_WAIT_MS` (10,000 ms) has passed since step 2 first met a lock. Then it throws a Failed (Decision 5).

The temporary file is removed in a `finally`, once the run holds the lock or has given up. A run that holds the lock keeps it only for step 3 of Decision 1 to step 5: one read, one write and one rename of `config.json`. Making a key and its file happen before it, so a run holds the lock for well under a millisecond on an idle machine.

### Decision 3. A stale lock, and taking it over

A lock's record is stale when it parses, names this machine's `os.hostname()`, and either:
- its pid is not alive: `process.kill(pid, 0)` throws `ESRCH`. `EPERM` means a process that is alive and someone else's, so the lock isn't stale; or
- its pid is this run's own and its token isn't: a run that died with this pid, which the system has since given to this run.

A lock that doesn't parse, has no positive integer pid, or names another host is never stale. A run waits for it, and gives up as in Decision 5.

To take a stale lock over, a run:
1. renames the lock to `<home>/config.json.lock.stale.<its own token>`. On `ENOENT` another run moved it first, and this run goes back to taking the lock;
2. reads the moved file's record. If its token is the stale one's, it removes the moved file and goes back to taking the lock;
3. otherwise it moved a lock that another run had just taken, between its read and its rename. It puts that lock back the way Decision 2 step 2 makes one (`link`, else `wx`), removes the moved file, and goes back to taking the lock.

**What is left.** In step 3, if a third run takes the lock between the move and the putting back, the putting back fails with `EEXIST`, and two runs hold the lock at once. That needs a run that died holding the lock, two runs that judge it stale together, and a third that takes the lock inside the few microseconds between another run's rename and its link. The CLI doesn't guard further against it. [Amendment 1 names more such cases, under More that is left.]

### Decision 4. Releasing the lock

A run reads the lock's record, and removes the lock only if the token is its own. A lock that has gone, or holds another token, is left. A live run's lock can't be taken over by a run on its machine (Decision 3), so between that read and the removal it stays this run's. [Amendment 1: except when another run has moved it aside by mistake.]

### Decision 5. A run that gives up

After `LOCK_WAIT_MS` a run throws:

> `<home>/config.json` is being written by another run (process <pid> on <host>, since <since>), which didn't finish within 10 seconds. If no tapestry run is writing it, remove `<home>/config.json.lock` and run this again.

When the lock's record doesn't parse, the parenthesis reads "(its lock doesn't say which)". `key new --profile` adds what it adds today, "… so profile '<name>' wasn't added. The key made for it was removed.", prints no npub, and exits 3. `tapestry use` exits 3 with the message. Nothing is written to `config.json`.

10 s is far beyond any wait this needs. On CI's busiest runs six runs would queue behind each other, each holding the lock for at most tens of milliseconds. The bound decides only when a run says it gave up. It never decides whether a run that exits 0 kept its entry.

## Consequences

- A `key new --profile` run that exits 0 has its profile in `config.json` when it ends, and no later `key new --profile` or `tapestry use` run drops it, however slow the machine. A person's editor or another program writing `config.json` still can, as ADR 0090 says today.
- `tapestry use` keeps what other CLI runs wrote. Two `tapestry use` runs at once still leave one instance: the later one's, which is what `use` means.
- A `key new --profile` run no longer waits 100 ms after its write. Alone, it writes `config.json` once and reads it twice (once before making its key, once under the lock), where today it reads it four times.
- While a run writes, the home holds `config.json.lock`, and for a moment `.config.json.lock.<token>.tmp`. A run killed with the lock held leaves the lock, which the next writer takes over. A run killed between writing its temporary file and removing it leaves that file, as a run killed inside `writePrivate` leaves `writePrivate`'s today. Both lie in the home, which ADR 0115 guards whole, so no file form sends them.
- A home on a filesystem with no hard links takes the lock with `wx` (Decision 2). A run killed in the instant between that open and its write leaves an empty lock, which later writers wait for and then name in the message of Decision 5.
- `tapestry use` on a home it can't write still fails with a stack trace, as today. Making that message plain is a separate change.
- **Firmware reinstall required?** No.

## Implementation notes

- `clients/cli/src/identity.js`:
  - add `updateConfig(home, change)` (Decision 1), and under it the lock's helpers: `takeConfigLock(home)`, which returns the token, `releaseConfigLock(home, token)`, a record reader, the stale test and the takeover (Decisions 2 to 4);
  - `LOCK_WAIT_MS = 10000`; the wait between tries is `pause(10 + Math.floor(Math.random() * 31))`, as `addProfile`'s is today;
  - the deadline is measured with `process.hrtime.bigint()`, which wall-clock changes don't move;
  - `writeConfig` becomes the one-line call of Decision 1, and `addProfile` the single `updateConfig` call. `holdsProfile`, `ADD_TRIES` and `SETTLE_MS` are removed;
  - the header comment over `addProfile`, and the module's header where it speaks of agents sharing a home, say what the lock does, citing this ADR;
  - export `updateConfig` beside `writeConfig`, for the tests.
- `clients/cli/src/main.js`: no change. `use` calls `writeConfig`.
- `clients/cli/src/sessions.js`: no change (story Out of scope).
- `clients/cli/README.md`, "What it keeps": one line, `config.json.lock`, while a run writes `config.json`: who is writing it. A lock left by a run that has gone is taken over by the next one.
- Records, at Implementation:
  - ADR graph-operations-first-slice/0090 gains, under its Status, `**Amended by:** test-suite-hermeticity ADR 0006 (2026-12-21): …`. Its Consequences bullet on the lockless write says what the CLI does now, and its "A lock on `config.json`" under Not decided here points here.
  - Story graph-operations-first-slice #90's Out of scope line on the lock says the same.
  - Its review is history and is not edited.
- **For the Tester.** Story AC1, AC3 and AC4 need a run held between its read and its rename. A preload given only to the CLI child under test through `NODE_OPTIONS=--require <helper>` can wrap `fs.renameSync` for a rename onto `config.json`, since the CLI calls it through the `fs` module's object. It holds the run until the suite releases it, with a marker file each way. A run's wait for the lock shows as `fs.linkSync` (or a `wx` write) failing with `EEXIST` on `config.json.lock`, which the same preload can mark. So the suite can release the held run once the other run has ended, or has met the lock. Before the fix the other run never meets a lock, and the check fails every time. After it, the check passes, and neither verdict reads a clock. AC5's second case is a lock file whose record names the suite's own process and host, which stays alive. That case waits the whole `LOCK_WAIT_MS`. Which suites pin the README's "What it keeps" list, and how the new cases sit beside NP11b, is the Tester's call.

## Amendment 1 (2026-12-21, after review round 1): three changes to taking the lock, and what else is left

**Why.** Review round 1 (`engineering-team/reviews/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.md`) asked for two tests, which the test plan now has. It also found, without blocking, small departures from this ADR in the code, and races this ADR didn't name. The owner chose to fix the findings before the pull request. Where a finding could be met by a change to the code or by saying so here, the Architect chose as below. These choices are ratified at the round-2 review gate.

**What changes in the code.** Decisions 1, 4 and 5 are unchanged.
- **A run that finds its own token in the lock holds it** (Decision 2, step 3, review Non-blocking 6). On a filesystem that can report `EEXIST` for a `link` that in fact succeeded, as NFS can on a retried call, a run would otherwise wait the whole `LOCK_WAIT_MS` for its own lock and then name itself. So after `EEXIST`, a lock whose record holds this run's token is held. No other run places that token: it is this run's random one, and a takeover moves a lock aside under the taker's own token and puts back only the record it moved. So a lock holding it while the run is still taking the lock is one the run's own `link` made. This rule can't help a `wx` open that reports `EEXIST` though it succeeded: that open throws before its write, so the lock it made holds no record (More that is left).
- **The temporary record is written inside the `try`** (Decision 2, review Non-blocking 4). A write of it that fails after the file was made, as with `ENOSPC`, then has it removed by the `finally`, as Decision 2 says.
- **A takeover reads the moved lock once** (Decision 3, step 2, review Non-blocking 4). The text read is the one parsed and, if the lock was moved by mistake, the one put back. That shortens the window What is left describes.

**What the code does, said here** (review Non-blocking 4). None of these changes:
- **A record holds a positive whole-number `pid`, and a `host` and a `token` that are strings.** A record without them reads as one that doesn't parse (Decision 3): never stale, and named in Decision 5's message as "(its lock doesn't say which)". A lock with no token can't be told from another with none in step 2 of a takeover, so none is taken over.
- **Decision 5's message leaves out ", since <since>"** when the record has no `since` string.
- **A run that can't read the lock when it releases it leaves the lock** (Decision 4). Its process ends with the run, so the next writer finds the lock stale and takes it over.

**More that is left** (review Non-blocking 3, 5, 6 and 7). None of these can drop an entry from a run that exits 0, beyond the two-holder cases, which are What is left's kind:
- **Two holders, more ways than What is left says.** Decision 4's "between that read and the removal it stays this run's" fails when a lock is moved aside by mistake. Holder C reads its token. Run A moves C's lock aside. Run D takes the lock. C's removal then deletes D's lock, so a fifth run can take it while D holds it. A run killed between such a move and its putting back also leaves the live holder with no lock file. The first needs, as What is left does, a lock left by a run that died, two runs judging it stale together, and a third run inside microseconds; the second needs the same lock and judging, and a kill inside those microseconds.
- **An empty lock that never clears, with no hard links.** On such a filesystem a lock is made by a `wx` open and then a write. A run that moves aside, by mistake, a lock opened but not yet written puts back the empty text it read. The holder's record goes into the moved file, which is removed. An empty lock is never stale, so later writers wait and give up, naming it (Decision 5), until it is removed by hand. A `wx` write that fails with `ENOSPC` after its open leaves the same, and so does a `wx` open that a filesystem reports as `EEXIST` though it succeeded, as NFS can on a retried call.
- **A host name that changes.** A lock left by a run that died is never stale once `os.hostname()` changes, as it can on macOS when joining another network with no HostName set, or when a container over a home kept on a volume is made again. Every write then waits and gives up, naming the lock and how to remove it. Out of scope already names a home shared by machines or containers with different host names.
- **Files a killed run leaves.** Beside the lock and the temporary record (Consequences), a run killed between moving a lock aside and removing it leaves `config.json.lock.stale.<token>`. It lies in the home, which ADR 0115 guards whole.
- **An empty `keys/`.** A `key new --profile` run that gives up in a home with no `keys/` leaves the empty `keys/` it made, as ADR 0090's other failure paths do. Removing it could race another run that has made `keys/` and not yet written its key there.

**Tests** (review Blocking 1 and 2, Non-blocking 1). The test plan maps each:
- CL3 reads the killed run's pid only once its marker holds one;
- a new case holds a run at its takeover so that it moves a live lock, which it must put back;
- a new case has a link that succeeds report `EEXIST`;
- a new case has the temporary record's write fail after the file is made;
- CL5 checks a run leaves a lock holding another token.

## Out of scope

- **`sessions.json`** (story Out of scope). `updateConfig`'s lock is for `config.json` alone. A follow-up could give `sessions.js` the same helpers with its own lock file.
- **A home shared by two machines,** or by containers with different hostnames. A lock from another host is never stale, so a run there waits and then names the lock (Decision 5).
- **Making `tapestry use`'s failure on an unwritable home plain** (Consequences).
- **NP11b's shape,** and the suite's other cases (story Out of scope).
