# ADR 0004: describe-node's store check reads each run's own folder, which is that run's home folder

**Status:** Accepted
**Date:** 2026-12-09
**Story:** `engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.md`

## Context

The story asks for a store check in describe-node's suite that:
- passes when the home folder already holds `.tapestry/lmdb`, and leaves that folder as it was (AC1);
- fails, naming the store, when describe-node opens a store in the home folder of the process that runs it, instead of the store it was given (AC2);
- still passes on a clean machine (AC3);
- changes nothing else (AC4).

No concept in the graph is touched: this is test infrastructure, so there is no Concept Graph orientation to do.

**The check today.** `test/operations/graph/describe-node.test.js` ends DN18 (`:443`) and DN13 (`:529`) with:

```js
assert(!fs.existsSync(path.join(require('os').homedir(), '.tapestry', 'lmdb')), …)
```

`os.homedir()` is read in the suite's own process. Under ADR `test-gate-speed/0001`, each suite runs in a process of its own, with the gate's environment, so this is the developer's home folder (or CI's).

**Where describe-node really runs.** Every run of the operation is a child process that `test/helpers/graphOpsSuite.js` starts with `childEnv(dir)` (`:43–72`), where `dir` is that run's own temporary folder:
- `TAPESTRY_LMDB_PATH: <dir>/lmdb` (`:58`), the store the run is given. The seed puts its entries there (`test/helpers/propertyGraph.js:208–215`), and `copyOf` copies it into each run's folder (`describe-node.test.js:102–107`).
- `BRAINSTORM_BASE_DIR: <dir>` (`:57`), so the store's default place, `<base>/tapestry-lmdb` (`src/lib/tapestry-store.js:49–53`), is in the folder too.
- `HOME: <dir>` (`:68`). Node's `os.homedir()` reads `HOME` on macOS and Linux, and the store's old default place is `$HOME/.tapestry/lmdb` (`src/lib/tapestry-store.js:59–63`). So for the child, "the home folder's `.tapestry/lmdb`" is `<dir>/.tapestry/lmdb`.

So the check reads a folder no run of describe-node can reach through its home folder. That explains both of the story's findings:
- **A false red:** where the developer's folder exists, it fails whatever the run does (story, reproduction from `origin/staging`: 16 passed, DN13 and DN18 failed).
- **No protection:** the probe made each child the suite started create `.tapestry/lmdb` in its own home folder. The suite, run with an empty home folder as on CI, passed 18 of 18.

**What an LMDB store is on disk.** `lmdb`'s `open({ path })` on a folder writes `data.mdb` and `lock.mdb` into it (probe, 2026-12-09, with the `lmdb` the repo installs). The developer's store on the machine that showed the bug holds the same two files.

**Rules the fix must keep:**
- ADR `test-suite-hermeticity/0002`: the gate fails a suite that leaves `process.env` changed.
- The carve-out in `templates/adr.md`, ratified at `test-suite-hermeticity` #1: when the deliverable is a test change, the Tester writes a guard suite that fails against the suites under repair, and Phase 4 edits those suites and never the guard suite.

## Options considered

### Option A — Compare the developer's home folder before and after (the ledger row's first shape)

Record at load whether `<home>/.tapestry/lmdb` exists, and its `data.mdb` modification time. Fail if the run made the folder or changed it.

- **For:** small. It ends the false red (AC1).
- **Against:** it still reads a folder no run reaches, so a store the run makes is still invisible, and AC2 fails.
- **Against:** comparing modification times adds a new false red. Any process that uses that store during the gate (a Tapestry run outside Docker, on that machine) would fail the suite.

### Option B — Point `HOME` at a folder of the suite's own (the ledger row's second shape)

Set `process.env.HOME` to a temporary folder for the suite, so `os.homedir()` names a folder only this suite uses. Put it back at the end.

- **For:** the false red goes away (AC1).
- **Against:** the children already have a home folder of their own, `childEnv`'s `HOME: dir`, which wins over the suite's. So the check would read a fresh, empty folder that nothing writes to. It would pass whatever happens, and AC2 fails.
- **Against:** the suite would have to change `process.env` and put it back, which is what ADR 0002's check watches for.

### Option C — Read each run's own folder: every LMDB store in it must be the one the run was given (chosen)

After the run, DN13 and DN18 list every LMDB store under that run's folder (a folder holding `data.mdb`), and require there be none but `<dir>/lmdb`. The run's folder is also its home folder, so the old default place, `<dir>/.tapestry/lmdb`, is one of the places looked at. So are `<dir>/tapestry-lmdb` and any other folder under it. The suite no longer reads the developer's home folder at all.

- **For:** it checks what the run did, in the folder the run was given (AC2). It looks at no folder outside the suite's own temporary folders (AC1, AC3).
- **For:** it is wider than the old check meant to be. It catches a store opened in any place under the run's folder, not only `.tapestry/lmdb`.
- **Against:** it can't see a store a run opens by an absolute path outside its folder, such as `/var/lib/brainstorm/tapestry-lmdb`. The old check couldn't either, and a run only gets there by ignoring both `TAPESTRY_LMDB_PATH` and `BRAINSTORM_BASE_DIR`. *(Amendment 1.7 narrows this: the old check could see one case the new one can't.)*
- **Against:** the check depends on `childEnv`'s contract, that a run's home folder is its own folder. The guard pins that contract (Decision 3, SC2).

## Decision

We chose **Option C**: options A and B both leave the check unable to see the run, so neither meets AC2.

### Decision 1. One helper names the stray stores

*(Amendment 1.3 and 1.4 add the file-pair form of a store and the name `.`.)*

`test/helpers/graphOpsSuite.js` gets `strayStores(dir)`, exported beside `childEnv`. It returns the path, relative to `dir`, of every folder under `dir`, at any depth, that holds a file named `data.mdb`, except `lmdb` itself, sorted.
- It only lists folders and file names. It opens nothing and stats nothing.
- It follows no symbolic links, so it can't wander outside `dir`.
- A missing `dir` is an error, not an empty list. A check over a folder that isn't there proves nothing.

### Decision 2. DN13 and DN18 check the runs they make

*(Amendment 1.1 replaces the two lines below with a check of the seed's folder, then the run's, each with a message that names whose run opened the store.)*

- **DN13** checks MAIN's run, the folder of `mainRun()`'s `file` (`describe-node.test.js:116`). It already returns `file`.
- **DN18** checks its long-ref run, the folder of its `copyOf('describe-node-longref-')` (`:432`).

Each asserts that `strayStores(<that folder>)` is empty. Its message names each stray store with the run's folder, for example: `describe-node opened a store other than the one the run was given (<dir>/lmdb): .tapestry/lmdb`.

The assertion replaces the line that reads `os.homedir()`. Nothing else in DN13 or DN18 changes (AC4), and no line of the suite reads the home folder of its own process any more.

### Decision 3. The guard suite (Phase 3, under the carve-out)

A new suite, `test/operations/graph/describe-node-store-check.test.js`, is found by `test/helpers/discoverSuites.js`, so it needs no registry line. Phase 4 is barred from editing it. It is fast: it doesn't run describe-node.
- **SC1 — `strayStores` names every store but the given one.** Over fabricated folders:
  - with only `lmdb/data.mdb`: `[]`;
  - with `.tapestry/lmdb`, `tapestry-lmdb` and a deeper folder each holding `data.mdb`: those three, sorted;
  - with one store made by a real `lmdb` `open()`, in a child process: found.

  The store files' names, sizes and modification times are the same before and after, and a missing folder throws.
- **SC2 — a run's home folder is inside the folder that is checked.** For a temporary folder `dir`, `childEnv(dir)` gives `HOME === dir` and `TAPESTRY_LMDB_PATH === <dir>/lmdb`. So a store a run opens at its home folder's old default place lands where `strayStores` looks.
- **SC3 — DN13 and DN18 use it on their own run.**
  - In `describe-node.test.js`, DN13's body and DN18's body each call `strayStores(`.
  - The file has no `homedir` and no `process.env.HOME`.

  This reads the source, as the repo's structural checks do, for example `relationship-primitives` S1.

Before Phase 4, SC1 and SC2 fail because `strayStores` doesn't exist, and SC3 fails on the `homedir` lines.

### Decision 4. The end-to-end proof is recorded, not run in every gate

Two runs of the whole describe-node suite prove the change end to end:
- **E1 (AC2):** run with a preload that makes each child the suite starts open a real LMDB store at its own home folder's `.tapestry/lmdb`. DN13 and DN18 fail, each naming `.tapestry/lmdb`, and the other 16 pass. Before the fix, all 18 pass. *(Amendment 1.6: E1 can't tell which run made the store, so AC2's proof is three runs that each open a store in one folder only.)*
- **E2 (AC1):** run with `HOME` set to a folder that already holds a store at `.tapestry/lmdb`. 18 of 18 pass, and that store's files keep their names, sizes and modification times. Before the fix, DN13 and DN18 fail.

They run in Phase 3, against the unfixed suite, and again in Phases 4 and 5. Their commands go in the test plan and their output in the story's Evidence.

They stay out of the gate. Each run of describe-node's suite takes about 17 s on this machine, so they would add about 35 s to every gate run (Alternative below). SC1–SC3 pin the three facts E1 and E2 rest on: the helper finds a stray store, a run's home folder is inside the folder the helper reads, and the two cases use it on their own runs and read nothing from the developer's home folder.

**The alternative, for the owner at this gate:** put E1 and E2 into the guard suite as SC4 and SC5. That gives an end-to-end proof in every gate, for about 35 s more each run (up to about 70 s on a slow CI runner, given its 1.9× spread). An environmental skip is not an option either way: the epic counts skips that mask a test among the faults it removes (story #2, row 59).

## Consequences

- **AC1–AC3:** on a machine that holds a store in its home folder, the suite passes 18 of 18. On CI the check can fail for the first time, and only when the run opens a store it wasn't given.
- **The developer's store is never read,** not even to check whether it exists.
- **Other suites can use `strayStores`.** Any suite that runs `runHarness` in a folder of its own can ask the same question. None is changed here.
- **Not covered:** CAPS's child (`describe-node.test.js:229`), DN15's docs child (`:559`) and the seed's runs aren't checked. The old check meant to cover the two runs DN13 and DN18 make, and this keeps that scope. *(Amendment 1.2 corrects this: the seed's runs are checked, through the seed's folder.)*
- **Debt:** SC3 reads source text, so renaming DN13 or DN18 means updating the guard. Its message says which test it looked for. *(Amendment 3.2 adds: SC4 builds `assertNoStrayStores` with a fixed set of the suite's names, so an edit that uses another name means adding it to that set. SC4's message says so.)*
- **Firmware reinstall required?** No. No concept changes, and nothing under `src/` changes.

## Implementation notes

**Phase 3 (Tester):**
- Write `test/operations/graph/describe-node-store-check.test.js` (SC1–SC3), using `S.makeSuite` and `S.tmp`.
  - SC1 makes its real store in a child process run with `S.childEnv(dir)`, so the suite's own process loads no `lmdb` module.
  - SC1 fabricates the other stores with empty `data.mdb` files.
- Run E1 and E2 against the unfixed suite, and record their commands and output.
  - E1's preload acts only in a process whose `TAPESTRY_LMDB_PATH` is set, which only `childEnv` sets, so the suite's own process is left alone.
  - E1 opens the store with the repo's `lmdb`, then closes it.
  - E2's home folder is a temporary folder holding a store made the same way. It is never the developer's.

**Phase 4 (Implementer):**
- `test/helpers/graphOpsSuite.js`: add `strayStores(dir)` (Decision 1) and export it.
- `test/operations/graph/describe-node.test.js`: in DN13 and DN18, replace the `os.homedir()` line with the `strayStores` assertion (Decision 2).
  - DN18 needs its run's folder: `path.dirname(file)`, with `file` from its `copyOf`.
  - DN13 reads `file` from `mainRun()`.
- Phase 4 doesn't touch the guard suite.
- Close ledger row `2026-12-09-describe-node-home-lmdb-absence-check`: DONE, with the cause and the fix.

**Gating on this machine:** never the full `npm test`. Run the guard suite, describe-node's suite, `test/operations.test.js` and the other operations suites through the safe wrapper: `curl` and `docker` stubbed first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints, `TAPESTRY_CONTAINER` unset.

## Out of scope

- **describe-node and the store code** (story, Out of scope).
- **Checking every child the suite starts,** such as CAPS, DN15's and the seed's. That would need `graphOpsSuite`'s temporary folders exposed to the suites, which is a change to every suite's helper. *(Amendment 1.2 corrects this for the seed's runs: they are checked, through the seed's folder. CAPS's and DN15's children still aren't.)*
- **The store's legacy move,** and `TAPESTRY_LMDB_LEGACY_PATH` (ADR `graph-operations-first-slice/0068` Decision 6).

## Amendment 1 (2026-12-10, at review round 1; the owner chose to fix all six findings before the pull request): the seed's folder first, true messages, file-form stores, and an end-to-end proof that isolates each run

Review round 1 (`engineering-team/reviews/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.md`) found two blocking and four non-blocking things. Both come from a fact this ADR missed: `copyOf` (`test/operations/graph/describe-node.test.js:103–108`) copies the seed's whole folder into each run's folder before the run starts. So a store the seed's runs leave there is in every run's folder too. Where a finding left the fix open, the Architect chose it here, for the owner to ratify at the next gate.

1. **DN13 and DN18 check the seed's folder, then their run's (Decision 2; blocking 2).** The review offered two fixes: reword the message, or check the seed's folder as well and say which run the store came from. This takes the second.
   - A function local to the suite, `assertNoStrayStores(file, who)`, runs `S.strayStores` on the seed's folder, `path.dirname((await seed()).file)`, and then on the run's folder, `path.dirname(file)`, requiring each to be empty.
   - A store in the seed's folder fails with a message that names the seed's runs: `the seed's runs opened a store other than the one they were given (<seed>/lmdb): <stray>`, and that says every run's folder starts as a copy of it.
   - Only then is the run's folder checked, so a store found there was opened by that run: `<who> opened a store other than the one it was given (<run>/lmdb): <stray>`.
   - `who` is the run, not the operation. MAIN's run also calls graph list-relationships, graph history and the operations list, so "describe-node opened" could be false there. DN13 passes `MAIN's run`, and DN18 `the long-ref run`, which calls only describe-node.
   - DN13's and DN18's bodies each call `await assertNoStrayStores(file, '<who>')`. Decision 2's two inline lines are replaced by that call.
2. **Consequences, "Not covered" (blocking 2).** The seed's runs *are* checked, through the seed's folder. CAPS's child and DN15's docs child still aren't.
3. *(Amendment 2.1 replaces this item's rule: the file-pair form is any file with an `-lock` file beside it, whatever its extension.)* **`strayStores` also names a store kept as a pair of files (Decision 1; non-blocking 2).** `lmdb` opens a path with an extension as two files, `<name>.mdb` and `<name>.mdb-lock`, with no folder of its own.
   - `strayStores` adds each file whose name ends in `.mdb`, other than `data.mdb` and `lock.mdb`, at its path relative to `dir`.
   - It adds them wherever they are, `<dir>/lmdb` included: the store the run was given is the folder form, never a file inside it.
   - A `lock.mdb` with no `data.mdb` beside it is still not a store.
4. **A store at the run's folder itself is named `.` (Decision 1; non-blocking 3),** not the empty string.
5. **SC3 pins the argument and the assertion (Decision 3; non-blocking 1).** SC3 checks that:
   - DN13's body takes `file` from `await mainRun()`, DN18's from `copyOf('describe-node-longref-')`, and each calls `assertNoStrayStores(file, …)`;
   - `assertNoStrayStores` calls `S.strayStores(` on the seed's folder before the run's, and asserts each list's `length === 0`;
   - the suite still reads nothing from its own process's home folder.

   It stays a source scan (Debt, in Consequences). SC1 adds the file-pair case and the `.` case. SC2 opens a real file-pair store too, so the rule is tied to what the repo's `lmdb` really writes. *(Amendment 2.2 moves the checks of what `assertNoStrayStores` does into SC4, which runs it.)*
6. **The end-to-end proof isolates each run (Decision 4; blocking 1).** E1, with every child opening a store, can't tell which run made the store DN13 and DN18 see, since the seed's copy carries one into each run's folder. So E1 shows only that the old check missed every store. AC2's proof is three runs whose preload acts in one folder only:
   - **E1-main,** only in MAIN's run: DN13 alone fails, naming MAIN's run.
   - **E1-longref,** only in the long-ref run: DN18 alone fails, naming the long-ref run.
   - **E1-seed,** only in the seed's runs: DN13 and DN18 both fail, naming the seed's runs.

   E1 itself stays in the records for what it does show: under the old check, every run opened a store, and the suite stayed at 18 of 18.
7. **What the old check could see (Option C, and Consequences; non-blocking 4).** Option C's "The old check couldn't either" is narrowed. The old check, on a machine with a clean home folder, would have caught a child that took its home folder from the system's user record (`os.userInfo().homedir`) instead of `HOME`, since that is the developer's real one. The new check never looks there.
   - Nothing does this today: the store reads `process.env.HOME` (`src/lib/tapestry-store.js:59–63`), and `os.homedir()` reads `HOME`.
   - It is given up knowingly: looking at the developer's home folder is what made the check fail on a machine that holds a store. A run that reaches the real home folder some other way is outside what a per-run check can see.

## Amendment 2 (2026-12-10, at review round 2; the owner chose to fix all five findings and the blocking one with the X-lock rule): any file pair, and a guard that runs `assertNoStrayStores`

Review round 2 (the same review file, "Round 2") found one blocking thing and five non-blocking ones. The owner chose the review's first fix for the blocking one.

1. **A file-pair store is any file with an `-lock` file beside it (Decision 1, Amendment 1.3; blocking R2-B1).**
   - **Amendment 1.3 stated a false fact.** `lmdb` keeps any path with an extension as a pair of files, `<path>` and `<path>-lock`, not only one ending in `.mdb`. A probe opened real stores at `a.mdb`, `b.db` and `c.lmdb`, and each became such a pair. `strayStores` named only `a.mdb`.
   - **The new rule:** `strayStores` names each file `X` whose folder also holds a file `X-lock`, at `X`'s path relative to `dir`, `<dir>/lmdb` included.
   - **It replaces Amendment 1.3's `.mdb` rule.** A file ending in `.mdb` with no `-lock` beside it is not a store, and neither is an `-lock` file on its own.
   - **Unchanged:** a folder holding `data.mdb` is a store (Decision 1), and a store at the run's folder itself is named `.` (Amendment 1.4).
   - **The guard first:** SC1 adds file pairs with other extensions (`cache/b.db`, `c.lmdb`), an `.mdb` file with no `-lock` and an `-lock` file alone. SC2's child also opens a real store at `.tapestry/pair.db`, so the rule is tied to what the repo's `lmdb` writes for an extension other than `.mdb`.
2. **SC4 runs `assertNoStrayStores` itself (Decision 3, Amendment 1.5; R2-N1).**
   - **Why SC3 wasn't enough:** SC3 read the function's source, so it passed a copy whose second call read the seed's folder again, and one whose assertion ended `|| true`.
   - **What SC4 does:** it takes the function's source from describe-node's suite and builds it with the suite's names it uses: `S`, `assert`, `path`, `fs` and a stand-in `seed` that answers a folder SC4 made. Then it runs it over five pairs of folders:
     - both clean: it resolves;
     - a store only in the run's folder: it rejects, the message starting with the run's name and naming the store;
     - a store only in the seed's folder: it rejects, naming the seed's runs and the store;
     - a file-pair store only in the run's folder: it rejects, naming that file;
     - a store in each: it rejects, naming the seed's runs, which are checked first.
   - **SC3 keeps only the wiring:** where each test's `file` comes from, its `assertNoStrayStores(file, <its run>)` call, that the function is defined, and that nothing reads the home folder of the suite's process. Its pins on the function's inside are dropped, since SC4 checks what the function does.
3. **The records (R2-N2 to R2-N5):**
   - the story's Deviations line on the two inline calls is struck, citing Amendment 1.1;
   - "failed 0 of 3" reads "passed 0 of 3";
   - this ADR's Out of scope is annotated as Consequences was;
   - the test plan's AC4 row names `assertNoStrayStores`.

Amendments 1 and 2 are for the owner's ratification at the next gate. *(Ratified 2026-12-10: see "Ratification" below.)*

## Amendment 3 (2026-12-10, at review round 3, which passed with three non-blocking findings; the owner chose to fix them before the pull request): DN18's check after its run, and SC4's set of names said out loud

1. **SC3 requires DN18's check to come after its own run (Decision 2, Amendment 1.5; R3-N1).**
   - **The gap:** SC3 checked that DN18 calls `await assertNoStrayStores(file, …)`, but not where. Moved above DN18's `runOn(file, …)`, the call checks the folder before the run can open anything, and the guard still passed 4 of 4.
   - **The pin:** in DN18's body, the call must come after the last `runOn(file`.
   - **DN13 needs no pin:** its `file` comes from `await mainRun()`, whose run has finished before the line that reads it.
2. **SC4 says which names it hands the function (Amendment 2.2; R3-N2).**
   - **The set:** SC4 builds `assertNoStrayStores` with a named set of the suite's names: `S`, `assert`, `path`, `fs` and the stand-in `seed`.
   - **The message:** if the function throws a `ReferenceError`, SC4 fails with a message that names that set and says to add the missing name to it, if the suite defines it. *(Narrowed by R4-N2 to a `ReferenceError` that ends "is not defined": see "Ratification".)*
   - **The coupling stays,** and Consequences' Debt line records it.
3. **The story's probe line names what each probe opened (R3-N3).**

Amendments 1 to 3 are for the owner's ratification at the next gate. *(Ratified 2026-12-10: see "Ratification" below.)*

## Ratification (2026-12-10)

The owner ratified Amendments 1 to 3 at review round 4's gate. Round 4 passed, and the owner chose to fix its two non-blocking findings and open the pull request: #307, merged into staging as `d5f8dc852`.

One of those fixes, R4-N2, narrowed Amendment 3.2's message.
- **Now:** SC4 names its set of the suite's names only for a `ReferenceError` that ends "is not defined".
- **Any other `ReferenceError`,** such as a `const` read before its line, is the function's own failure, and SC4 reports it as it stands.
