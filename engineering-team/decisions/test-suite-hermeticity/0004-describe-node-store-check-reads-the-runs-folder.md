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
- **Against:** it can't see a store a run opens by an absolute path outside its folder, such as `/var/lib/brainstorm/tapestry-lmdb`. The old check couldn't either, and a run only gets there by ignoring both `TAPESTRY_LMDB_PATH` and `BRAINSTORM_BASE_DIR`.
- **Against:** the check depends on `childEnv`'s contract, that a run's home folder is its own folder. The guard pins that contract (Decision 3, SC2).

## Decision

We chose **Option C**: options A and B both leave the check unable to see the run, so neither meets AC2.

### Decision 1. One helper names the stray stores

`test/helpers/graphOpsSuite.js` gets `strayStores(dir)`, exported beside `childEnv`. It returns the path, relative to `dir`, of every folder under `dir`, at any depth, that holds a file named `data.mdb`, except `lmdb` itself, sorted.
- It only lists folders and file names. It opens nothing and stats nothing.
- It follows no symbolic links, so it can't wander outside `dir`.
- A missing `dir` is an error, not an empty list. A check over a folder that isn't there proves nothing.

### Decision 2. DN13 and DN18 check the runs they make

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
- **E1 (AC2):** run with a preload that makes each child the suite starts open a real LMDB store at its own home folder's `.tapestry/lmdb`. DN13 and DN18 fail, each naming `.tapestry/lmdb`, and the other 16 pass. Before the fix, all 18 pass.
- **E2 (AC1):** run with `HOME` set to a folder that already holds a store at `.tapestry/lmdb`. 18 of 18 pass, and that store's files keep their names, sizes and modification times. Before the fix, DN13 and DN18 fail.

They run in Phase 3, against the unfixed suite, and again in Phases 4 and 5. Their commands go in the test plan and their output in the story's Evidence.

They stay out of the gate. Each run of describe-node's suite takes about 17 s on this machine, so they would add about 35 s to every gate run (Alternative below). SC1–SC3 pin the three facts E1 and E2 rest on: the helper finds a stray store, a run's home folder is inside the folder the helper reads, and the two cases use it on their own runs and read nothing from the developer's home folder.

**The alternative, for the owner at this gate:** put E1 and E2 into the guard suite as SC4 and SC5. That gives an end-to-end proof in every gate, for about 35 s more each run (up to about 70 s on a slow CI runner, given its 1.9× spread). An environmental skip is not an option either way: the epic counts skips that mask a test among the faults it removes (story #2, row 59).

## Consequences

- **AC1–AC3:** on a machine that holds a store in its home folder, the suite passes 18 of 18. On CI the check can fail for the first time, and only when the run opens a store it wasn't given.
- **The developer's store is never read,** not even to check whether it exists.
- **Other suites can use `strayStores`.** Any suite that runs `runHarness` in a folder of its own can ask the same question. None is changed here.
- **Not covered:** CAPS's child (`describe-node.test.js:229`), DN15's docs child (`:559`) and the seed's runs aren't checked. The old check meant to cover the two runs DN13 and DN18 make, and this keeps that scope.
- **Debt:** SC3 reads source text, so renaming DN13 or DN18 means updating the guard. Its message says which test it looked for.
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
- **Checking every child the suite starts,** such as CAPS, DN15's and the seed's. That would need `graphOpsSuite`'s temporary folders exposed to the suites, which is a change to every suite's helper.
- **The store's legacy move,** and `TAPESTRY_LMDB_LEGACY_PATH` (ADR `graph-operations-first-slice/0068` Decision 6).
