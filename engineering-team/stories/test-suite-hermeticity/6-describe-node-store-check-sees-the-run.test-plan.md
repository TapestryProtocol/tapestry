# Test Plan: Story 6 — describe-node's store check looks at the run, not at the developer's home folder

**Story:** `engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.md`
**ADR:** `engineering-team/decisions/test-suite-hermeticity/0004-describe-node-store-check-reads-the-runs-folder.md`
**Date:** 2026-12-09

This story's deliverable is a test change, so the ADR template's carve-out applies. This phase writes the guard suite,
`test/operations/graph/describe-node-store-check.test.js`. Phase 4 adds `strayStores` to
`test/helpers/graphOpsSuite.js` and changes DN13 and DN18 in `test/operations/graph/describe-node.test.js`. Phase 4 doesn't
touch the guard suite.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC2 — the check catches a store the run makes | SC1: `strayStores` names `.tapestry/lmdb`, `tapestry-lmdb`, a deeper folder and a nested `lmdb`, sorted, and not the run's own `lmdb`. Since Amendment 2, also each file X with an X-lock beside it, whatever its extension (`.mdb`, `.db`, `.lmdb`; one inside the run's own `lmdb` included), and since Amendment 1 a store at the folder itself as `.` | `test/operations/graph/describe-node-store-check.test.js` | unit (fabricated folders) |
| AC1 — the check opens nothing | SC1: every file under the folder keeps its name, size and modification time across `strayStores` | same | unit |
| AC1, AC3 — no false red | SC1: a folder holding only the run's own `lmdb`, beside its other files, gives `[]` | same | unit |
| AC2 | SC2: a child started with `childEnv(dir)` has `os.homedir() === dir`. Of the real LMDB stores it opens, `strayStores(dir)` names the one at its home folder's `.tapestry/lmdb` and the file pairs at `.tapestry/pair.mdb` (since Amendment 1) and `.tapestry/pair.db` (since Amendment 2), and not the one it was given | same | integration (a child process, real `lmdb`) |
| AC1, AC2 — DN13 and DN18 use it | SC3, since Amendment 1: DN13 takes `file` from `await mainRun()` and DN18 from its long-ref `copyOf`, and each awaits `assertNoStrayStores(file, <its run>)`, which the suite defines; since Amendment 3, DN18's call after its own `runOn(file`. The suite has no `homedir` and no `process.env.HOME`. Since Amendment 2 it no longer reads inside the function; SC4 runs it | same | unit (source scan) |
| AC1, AC2 — what the check does | SC4, since Amendment 2: the suite's `assertNoStrayStores`, built from its own source with `S`, `assert`, `path`, `fs` and a stand-in `seed` (named `HANDED`; since Amendment 3, a function that uses another name fails SC4 with a message saying to add it there), run over made seed and run folders. It resolves when each holds only its own store. It rejects for a store only in the run's folder (message starts with the run's name), only in the seed's (names the seed's runs), a `.db` file pair in the run's, and a store in each (names the seed's runs, checked first) | same | unit (the function's own code, made folders) |
| AC2, end to end | E1-main and E1-longref (Amendment 1.6): a real store opened at `.tapestry/lmdb` in MAIN's run's folder only, then in the long-ref run's only. E1-seed: in the seed's only, for the message. E1 (every run) shows only that the old check missed every store | describe-node's suite | manual, recorded in the story's Evidence |
| AC1, end to end | E2: describe-node's suite with a home folder that already holds a real store | same | manual, recorded |
| AC3, end to end | E3: describe-node's suite with a clean home folder, as on CI | same | manual, recorded |
| AC4 — only the check changes | The Reviewer reads the diff of `describe-node.test.js`: only DN13's and DN18's home-folder lines are replaced, plus the `file` DN13 reads from `mainRun()`, and, since Amendment 1.1, the suite gains `assertNoStrayStores`, which both call. Then the suite runs 18 of 18 under E2 and E3 | — | review |
| AC5 — the record is closed | The Reviewer reads ledger row `2026-12-09-describe-node-home-lmdb-absence-check` | — | review |

## Edge cases

- [x] **A store named `lmdb` that isn't the run's own.** Only `<dir>/lmdb` is the run's. `nested/lmdb` is a stray (SC1).
- [x] **A folder with no `data.mdb`.** `empty/.tapestry/lmdb` with nothing in it is not a store, and neither is a file named `lmdb-notes` (SC1).
- [x] **Half a file pair** (Amendment 2.1). An `.mdb` file with no `-lock` beside it is not a store, and neither is an `-lock` file alone (SC1).
- [x] **A file pair with another extension** (Amendment 2.1). `lmdb` keeps any path with an extension as a pair; SC1 fabricates `.db` and `.lmdb` pairs, and SC2's child opens a real `.db` one.
- [x] **A link out of the run's folder.** A link to a store outside, and a link to a folder holding one, are not followed (SC1).
- [x] **A folder that isn't there.** `strayStores` throws, and the error names the folder (SC1). A check over a missing folder would prove nothing.
- [x] **A vacuous source scan.** SC3 first checks that it found DN13's and DN18's bodies, by a line each holds of its own.
- [x] **A check that's there but checks nothing** (review round 2, N1). SC4 runs the function rather than reading it, so a second call on the seed's folder again, or an `|| true` on either assertion, fails it.
- [x] **The suite's own process stays clean.** SC2 makes its real stores in a child, so the guard's process loads no `lmdb` module. E1's preload acts only in a process whose `TAPESTRY_LMDB_PATH` is set, which only `childEnv` sets.
- [ ] **Runs the ADR leaves out.** CAPS's child and DN15's docs child aren't checked (ADR 0004, Consequences). E1 opens a store in each of them too, so E1 shows them; they aren't asserted.
- [x] **The seed's runs** are checked, through the seed's folder, which `copyOf` copies into every run's (Amendment 1.1–1.2). A store found there fails DN13 and DN18 with a message naming the seed's runs (E1-seed).

## Test infrastructure

- Test framework: the repo's own suite runner (`S.makeSuite`). The guard suite is found by `test/helpers/discoverSuites.js` under `test/operations/`, so it needs no registry line.
- Concept Graph API: not used. Every suite here is stack-free.
- Firmware state: none.
- Fixtures: SC1's folders are fabricated with empty `data.mdb` and `lock.mdb` files. SC2's and E1/E2's stores are real, made with the repo's `lmdb`.

## How to run

**Never the full `npm test` on the machine whose Docker stack is a live instance.** Run the chosen suites through a safe wrapper. It puts `curl` and `docker` stubs first on `PATH`, gives a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints, and unsets `TAPESTRY_CONTAINER`. `safe-run` below is that wrapper running `node` in the worktree.

```
safe-run test/operations/graph/describe-node-store-check.test.js
safe-run test/operations/graph/describe-node.test.js
```

**The end-to-end runs, E1–E3.** Each runs describe-node's suite through the safe wrapper, with `HOME` set to a fresh temporary folder, never the developer's, and `TAPESTRY_LMDB_PATH` unset in the suite's own process. The scripts are in the worktree's git-ignored `tmp/dn-store-check/`, and are copied to the main checkout's `tmp/` at the end:
- `run-e.sh E1|E1-seed|E1-main|E1-longref|E2|E3 <label>`. The three E1 variants give the preload a pattern its run's folder name must match (`E1_ONLY`);
- `e1-preload.js`: given as `NODE_OPTIONS=--require …`. In a process whose `TAPESTRY_LMDB_PATH` is set, it opens a real store at `os.homedir()/.tapestry/lmdb`, writes one entry and closes it.
- `make-store.js`: E2's store, `<home>/.tapestry/lmdb` with one entry.
- `snapshot.js`: E2's before-and-after names, sizes and modification times, read with `lstat` only.

| Run | Unfixed (expected, and seen at Phase 3) | Fixed (expected) |
|---|---|---|
| E1 | 18 of 18: the check misses five stores | DN13 and DN18 fail, each naming `.tapestry/lmdb`; the other 16 pass. Since Amendment 1 they name the seed's runs, which are checked first |
| E1-main | — | DN13 alone fails, naming MAIN's run |
| E1-longref | — | DN18 alone fails, naming the long-ref run |
| E1-seed | — | DN13 and DN18 fail, naming the seed's runs |
| E2 | DN13 and DN18 fail; the store is unchanged | 18 of 18; the store is unchanged |
| E3 | 18 of 18 | 18 of 18 |

**On this machine, with the real home folder.** In Phase 4 and Phase 5, the suite also runs with the developer's own home folder. It should pass 18 of 18. The real `~/.tapestry/lmdb` is compared before and after with `snapshot.js` only, which reads with `lstat`. Nothing opens, moves or writes it.

## Verification

Confirmed on 2026-12-09 at commit `c16fed873` (the ADR), with the guard suite uncommitted.

**The guard suite, against the unfixed code:** all three fail, each for its own reason.

```
=== operations: describe-node store check (test-suite-hermeticity #6) ===
  FAIL  SC1 [AC1, AC2, Decision 1]: strayStores names every folder under a run's folder that holds a store, but the run's own lmdb; it reads names only, follows no link, and throws for a folder that isn't there
        test/helpers/graphOpsSuite.js exports strayStores(dir) (ADR test-suite-hermeticity/0004 Decision 1); it has none
  FAIL  SC2 [AC2, Decision 3]: a run's home folder is its own folder, so a store the run opens at its home folder's old default place is named, and the store it was given is not
        test/helpers/graphOpsSuite.js exports strayStores(dir) (ADR test-suite-hermeticity/0004 Decision 1); it has none
  FAIL  SC3 [AC1, AC2, Decision 2]: DN13 and DN18 each call strayStores, and describe-node's suite reads nothing from its own process's home folder
        DN13 checks the folder of the run it makes with strayStores (ADR test-suite-hermeticity/0004 Decision 2); its body has no strayStores call

operations: describe-node store check (test-suite-hermeticity #6): 0 passed, 3 failed, 0 skipped
```

**The guard can pass.** This check used a throwaway reference `strayStores`, injected from outside the repo with `NODE_OPTIONS=--require`, never committed.
- **SC1 and SC2** passed against it.
- **SC3's logic** was run over a scratch copy of describe-node's suite:
  - unchanged, it finds both bodies, no `strayStores` call, and the home-folder reads at lines 443 and 529;
  - with those two lines replaced by a `strayStores` assertion, it finds both calls and no home-folder read.

**E1 and E2, against the unfixed suite** (each with a fresh temporary home folder):

```
== E1 unfixed  commit=c16fed873
operations: graph describe-node: 18 passed, 0 failed, 0 skipped
stores the preload opened: 5
  (in the seed's folder and the main, caps, docs and longref runs' folders, each at .tapestry/lmdb)

== E2 unfixed  commit=c16fed873
  FAIL  DN18 [AC3, review finding 1]: … no store is opened outside the run's folder
  FAIL  DN13 [AC6, Decision 9]: … no store is opened outside the run's own folder
operations: graph describe-node: 16 passed, 2 failed, 0 skipped
store unchanged: yes
```

So today the check misses a store each run opens (E1), and fails on a store that was already there (E2).

## Deviations from the ADR

- **The real store moved from SC1 to SC2.** ADR Decision 3 put "one store made by a real `lmdb` `open()`, in a child process" in SC1, and kept SC2 to `childEnv`'s contract. SC2 now makes both of its real stores in one child: the one it was given, and the one at its home folder. That ties the contract and the helper together in one case, so SC2 fails before Phase 4 too, as the ADR says it should. SC1 stays with fabricated folders, which are fast.
- **SC1 adds three cases the ADR implies but doesn't list:** a nested `lmdb`, a folder with no `data.mdb`, and the error naming the missing folder.

## Review round 1 (ADR 0004 Amendment 1, 2026-12-10)

Review round 1 found that `copyOf` copies the seed's folder into every run's. E1 couldn't isolate a run, and the message could blame describe-node for a store the seed's runs left. The guard changed first:
- **SC1:** a file pair, `.tapestry/store.mdb` and `lmdb/extra.mdb` each with its `-lock`; a `lock.mdb` alone, which is no store; and a store at the folder itself, named `.`.
- **SC2:** the child opens a third real store at `.tapestry/pair.mdb`, which `lmdb` keeps as a file pair. `strayStores` must name it beside `.tapestry/lmdb`.
- **SC3:** pins each test's `file`, the `assertNoStrayStores(file, <its run>)` call, the seed's folder checked before the run's, two `length === 0` assertions, and the two messages.

**Against round 1's code** (`3cb6378ed`), all three failed for the new reasons:

```
  FAIL  SC1 … got [".tapestry/lmdb","backups/one/two","nested/lmdb","tapestry-lmdb"], want [".tapestry/lmdb",".tapestry/store.mdb","backups/…
  FAIL  SC2 … strayStores names the two stores at the run's home folder, and not the one the run was given; got [".tapestry/lmdb"]
  FAIL  SC3 … DN13 awaits assertNoStrayStores(file, <MAIN's run>) (Amendment 1.1); got null
operations: describe-node store check (test-suite-hermeticity #6): 0 passed, 3 failed, 0 skipped
```

**After the Implementer's fixes** (`92de63445`): 3 of 3. The end-to-end runs are in the story's Evidence, under "Review round 1's fixes".

## Review round 2 (ADR 0004 Amendment 2, 2026-12-10)

Review round 2 found that `lmdb` keeps *any* path with an extension as a file pair, `<path>` and `<path>-lock`, while `strayStores` named only files ending `.mdb`. It also found that SC3, reading the function's source, passed a copy whose run check was emptied. The owner chose the X-lock rule. The guard changed first:
- **SC1:** file pairs `cache/b.db` and `c.lmdb`; an `.mdb` with no `-lock` (`notes/old.mdb`); an `-lock` alone (`stale/x.db-lock`).
- **SC2:** the child opens a fourth real store at `.tapestry/pair.db`, and the guard checks `lmdb` wrote it as `pair.db` and `pair.db-lock` before asking `strayStores`.
- **SC3:** the wiring only.
- **SC4:** new; runs `assertNoStrayStores` (see the coverage map).

**Against round 1's fixes** (`12add0017`), three failed, each for its new reason, and SC3 passed:

```
  FAIL  SC1 … got [".tapestry/lmdb",".tapestry/store.mdb","backups/one/two","lmdb/extra.mdb","nested/lmdb","notes/old.mdb","tapestry-lmdb"], want [".tapestry/lmdb",".tapestry…
  FAIL  SC2 … strayStores names the three stores at the run's home folder, and not the one the run was given; got [".tapestry/lmdb",".tapestry/pair.mdb"]
  PASS  SC3 …
  FAIL  SC4 … a file-pair store only in the run's folder: it rejects, naming the run and .tapestry/pair.db; got null
operations: describe-node store check (test-suite-hermeticity #6): 1 passed, 3 failed, 0 skipped
```

**After the Implementer's fix** (`8e6b36c37`): 4 of 4.

**Mutations,** each made in a scratch copy of describe-node's suite, with a copy of the guard pointed at it. SC4 fails each one, and the other three tests pass:

| Mutation | SC4's failure |
|---|---|
| the run's check reads the seed's folder again | a store only in the run's folder: it resolved |
| `\|\| true` on the run's assertion | the same |
| `\|\| true` on the seed's assertion | a store only in the seed's folder: it resolved |
| the run's folder checked before the seed's | a store in each: the message named the run, not the seed's runs |

## Review round 3 (ADR 0004 Amendment 3, 2026-12-10)

Review round 3 passed, with three non-blocking findings. Two are about the guard:
- **R3-N1:** nothing checked that DN18's store check comes after its own run.
- **R3-N2:** SC4's fixed set of names surfaced as a fault in the function.

The code already does what the new pins ask, so the guard passes 4 of 4 as soon as they're in (`2ac452c8f`). Each pin is checked instead against mutated copies of describe-node's suite, with a copy of the guard pointed at each:

| Mutation | Result |
|---|---|
| M6: DN18's `await assertNoStrayStores(file, …)` moved above its `runOn(file, …)` | SC3 fails: "DN18 checks for stray stores after its own run, runOn(file, …), not before it (Amendment 3.1)". It passed 4 of 4 at round 3 |
| M9: a valid edit; the run's message uses `show(stray)` | SC4 fails: "assertNoStrayStores used a name SC4 doesn't hand it (show is not defined). SC4 hands it only S, assert, path, fs, seed: if describe-node's suite defines that name, add it to SC4's HANDED (Amendment 3.2)" |
| M1 to M4, as at round 2 | SC4 fails each, as before |
| M10, at round 4: the run's `const runDir` read before its line | SC4 fails with the function's own message, "Cannot access 'runDir' before initialization", since round 4 relabels only a `ReferenceError` ending "is not defined" (R4-N2) |
