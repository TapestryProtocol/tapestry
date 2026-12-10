# Story 6: describe-node's store check looks at the run, not at the developer's home folder

**Status:** Done
**Created:** 2026-12-09
**Type:** Bug

## Background

Two cases in describe-node's suite (`graph-operations-first-slice` #66) end by checking that describe-node opened no store outside the run's own folder:

- **DN13** ("it changes nothing, records nothing and signs nothing");
- **DN18** (an LMDB reference too long for the store is unreadable-json, not a failure).

Both checks look for `.tapestry/lmdb` in the home folder of the process running the suite. That is where the store lived before ADR `tapestry-lmdb-protocol/0003`, and where a store still opens when nothing names another place. The checks are wrong in two ways.

**1. They fail on a machine that already holds a store there,** whatever the branch. Ledger row `2026-12-09-describe-node-home-lmdb-absence-check` records it:
- On one development machine the folder had been there since months before the suite existed.
- In story #5's scoped gate, DN13 and DN18 were the only two failures (2,392 passed, 2 failed).
- The same suite, run with its home folder set to an empty one, passed 18 of 18.
- Reproduced on 2026-12-09 from `origin/staging`: 16 passed, DN13 and DN18 failed.

So every local gate on such a machine goes red for a reason that has nothing to do with the change, and someone has to judge each time that it is "the usual two".

**2. They can't see a store the run makes.** The suite runs describe-node in a child process, and that child's home folder is the run's own temporary folder, not the developer's. The checks look at the developer's.
- Probe, 2026-12-09: the suite was run with an empty home folder, as on CI, and every child process it started was made to create `.tapestry/lmdb` in its own home folder. Five such stores were made. The suite passed 18 of 18.

So on CI, where the home folder is clean, the checks pass whatever describe-node does with a store in its own home folder. They protect almost nothing, and they fail where they shouldn't. *(Review round 1: the one case they could catch is a child that found the developer's home folder some way other than `HOME`, such as the system's user record. Nothing does that today; ADR 0004 Amendment 1.7.)*

**Who it hurts:**
- **Anyone who runs the gate on a machine that once ran Tapestry outside Docker:** two red tests on every run.
- **Reviewers of every such run,** who must decide each time whether the two reds are the known ones.
- **The guarantee itself,** that describe-node is a read and opens no store but the one it is given (ADR `graph-operations-first-slice/0066` Decision 9). Today nothing checks it.

## User-facing description

As anyone who runs describe-node's suite, I want its store check to look at what the run did, so that it fails when describe-node opens a store it shouldn't, and never because of a store my machine already had.

## Acceptance criteria

- [ ] **AC1 — A store already in the home folder doesn't fail the suite.**
  - **Given** a home folder that already holds `.tapestry/lmdb`,
  - **when** describe-node's suite runs,
  - **then** DN13 and DN18 pass, with the suite at 18 of 18.
  - The folder is left as it was: not opened, moved, written or removed. Its entries and their modification times are the same after the run as before.
- [ ] **AC2 — The check catches a store the run makes.**
  - **Given** describe-node run in a way that opens a store in the home folder of the process that runs it (the old default place), instead of the store the run was given,
  - **when** the suite runs,
  - **then** DN13 and DN18 fail, and their messages name the store that was made.
  - Today both pass.
- [ ] **AC3 — A clean machine is unchanged.** Given a home folder with no `.tapestry/lmdb`, as on CI, the suite passes 18 of 18, as it does now.
- [ ] **AC4 — Only the check changes.** What DN13 and DN18 assert about describe-node's answers, the graph, change entries and signing is unchanged. No other case of the suite is weakened, and nothing under `src/` changes.
- [ ] **AC5 — The record is closed.** Ledger row `2026-12-09-describe-node-home-lmdb-absence-check` is DONE, with the cause and the fix.

## Concepts touched

None in the concept graph: this is test infrastructure. The operation under test is graph describe-node (`graph-operations-first-slice` #66).

## Out of scope

- **describe-node itself, and the store code.** Neither is known to be wrong. If the new check finds a store opened where it shouldn't be, that is a new bug, with its own row.
- **How the store finds and takes in its old location** (ADR `tapestry-lmdb-protocol/0003` Decision 2, and ADR `graph-operations-first-slice/0068` Decision 6).
- **Other suites.** On 2026-12-09 no other suite looks for `.tapestry` in the home folder. Other couplings to the machine running the gate get their own rows.
- **The developer's own store.** It is never moved, copied, opened or deleted to make the suite pass.

## Open questions

- None that block. Whether the check also guards the developer's real home folder, and how, is the Architect's call, within AC1.

## Deviations

- **The real store moved from SC1 to SC2,** at Test Design. The test plan's "Deviations from the ADR" says why.
- ~~**DN13 and DN18 each call `S.strayStores` in their own bodies,** with the same two lines, rather than through a helper local to the suite. SC3 looks for the call in each body, and a local wrapper named, say, `noStrayStores(` wouldn't match it.~~ *(Struck at review round 2: since ADR 0004 Amendment 1.1 they go through `assertNoStrayStores`, a helper local to the suite, and the guard pins that call.)*

## Evidence

### Implementation (2026-12-09)

The fix is commit `89ce43b90`, on the guard suite's `7a48f8ed3`. Every run below went through a safe wrapper:
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset.

None ran the full `npm test`.

- **The guard suite:** 3 of 3 (SC1–SC3).
- **describe-node with the developer's real home folder,** on a machine whose `~/.tapestry/lmdb` has held a store since before the suite existed: 18 of 18. Before the fix, it ran 16 passed with DN13 and DN18 failing.
  - That store's files were read with `lstat` only, before and after. Their names, sizes and modification times were the same.
  - They were also the same before and after the scoped gate below.
- **The end-to-end runs,** each with a fresh temporary home folder:

  | Run | Before the fix (`c16fed873`) | After the fix |
  |---|---|---|
  | E1, every run opens a store at its home folder's `.tapestry/lmdb` | 18 of 18: five stores, none seen | 16 passed. DN13 and DN18 fail, each with `describe-node opened a store other than the one the run was given (<run>/lmdb): .tapestry/lmdb`, naming its own run's folder. *(Review round 1, blocking 1: this doesn't show which run made the store, since every run's folder starts as a copy of the seed's. See the next section.)* |
  | E2, the home folder already holds a store | 16 passed, DN13 and DN18 failed; the store unchanged | 18 of 18; the store unchanged |
  | E3, a clean home folder, as on CI | 18 of 18 | 18 of 18 |

- **The scoped gate,** through the gate engine on the committed, clean tree at `89ce43b90`. It ran every suite under `test/operations/` (150 files, the guard suite among them) and seven registered suites:
  - the seven: `harness-lint`, `session-start`, `ledger-row-ids`, `rollup-scanners`, `suite-env-changes` and `firmware-nodes-hold-their-concepts-keys`, which load `graphOpsSuite`, and `operations.test.js` itself;
  - its record, `20261210T044909Z-78750-7f30 [dn6-impl]`: **PASS**, 2,343 passed, 0 failed, 20 skipped, across 157 suites;
  - the 20 skips are the live suites, which skip when every endpoint is dead: `shared-keys` (4), `seed-firmware-live` (4), `export/nostr-live` (6) and `import/nostr-live` (6);
  - `describe-node` passed 18 of 18, `describe-node-store-check` 3 of 3.
- **`bash scripts/harness-lint.sh`** on the committed tree: clean.

The scripts and logs are in the main checkout's `tmp/dn-store-check/` (git ignores it).

### Review round 1's fixes (2026-12-10)

Review round 1 found that `copyOf` copies the seed's folder into every run's folder before the run. So E1 couldn't tell which run made the store DN13 and DN18 saw, and their message could blame describe-node for a store the seed's graph writes left. ADR 0004 Amendment 1 sets the fixes. The owner chose to fix all six findings before the pull request.

- **The guard first:** `3cb6378ed` passed 0 of 3, each failing for its new reason:
  - SC1 and SC2: no file-pair store named. SC2 also shows that the repo's `lmdb` really writes `pair.mdb` as a file.
  - SC3: no `assertNoStrayStores` call.
- **Then the fix,** `92de63445`: the guard passes 3 of 3. describe-node passes 18 of 18 with the developer's real home folder, whose store's files kept their names, sizes and modification times.
- **The end-to-end runs at `92de63445`,** each with a fresh temporary home folder. Each E1 run opens a real store at `.tapestry/lmdb` in the folders it names, and nowhere else:

  | Run | Stores opened | Result |
  |---|---|---|
  | E1-main (AC2) | MAIN's run's folder only | 17 passed. DN13 alone fails: `MAIN's run opened a store other than the one it was given (<main>/lmdb): .tapestry/lmdb` |
  | E1-longref (AC2) | the long-ref run's folder only | 17 passed. DN18 alone fails: `the long-ref run opened a store other than the one it was given (<longref>/lmdb): .tapestry/lmdb` |
  | E1-seed | the seed's folder only | 16 passed. DN13 and DN18 fail: `the seed's runs opened a store other than the one they were given (<seed>/lmdb): .tapestry/lmdb. Every run's folder starts as a copy of the seed's, so it holds that store too` |
  | E1 | all five folders | 16 passed. DN13 and DN18 fail, naming the seed's runs, which are checked first |
  | E2 (AC1) | none; the home folder already holds one | 18 of 18; that store unchanged |
  | E3 (AC3) | none; a clean home folder | 18 of 18 |

  At round 1, before these fixes (`ebeb6789d`), the reviewer's E1-seed run failed DN13 and DN18 with "describe-node opened a store…". That message was false.

- **The scoped gate,** on the committed, clean tree at `2b3cf23f9`, with the same 157 suites as at implementation: record `20261210T061225Z-93040-8633 [dn6-r1-fixes]`, **PASS**, 2,343 passed, 0 failed, 20 skipped (the same four live suites). `describe-node` passed 18 of 18, and `describe-node-store-check` 3 of 3. The real home folder's store was unchanged across it.
- **`bash scripts/harness-lint.sh`** on that tree: clean.

### Review round 2's fixes (2026-12-10)

Review round 2 found two things wrong with the file-pair rule. `lmdb` keeps *any* path with an extension as a pair of files, `<path>` and `<path>-lock`, but `strayStores` named only files ending `.mdb`. And SC3, reading the function's source, passed a copy whose run check was emptied. ADR 0004 Amendment 2 sets the fixes. The owner chose the X-lock rule, and to fix all five non-blocking findings too.

- **The guard first:** `12add0017` passed 1 of 4.
  - SC1 failed: `.db` and `.lmdb` pairs unnamed, and an `.mdb` with no `-lock` named.
  - SC2 failed: the real `.tapestry/pair.db` was unnamed, though `lmdb` had written it as a file pair.
  - SC4 failed: a `.db` pair in the run's folder went unseen.
  - SC3 passed: its wiring was already in place.
- **Then the fix,** `8e6b36c37`. `strayStores` names each file X with an `X-lock` beside it.
  - **The guard:** passes 4 of 4.
  - **Real home folder:** describe-node passes 18 of 18 with the developer's real home folder, whose store kept its files' names, sizes and modification times.
  - **The extension probe:** rerun on the fix, it opens real stores at `a.mdb`, `b.db` and `c.lmdb` and a folder store, `noext`, and `strayStores` names all four. The Reviewer's own probe in round 3 adds `d.json`, a file store with no extension, a folder whose name has an extension, and a store whose `-lock` was removed; each is named.
- **SC4 against round 2's mutations.** Each mutation was made in a scratch copy of describe-node's suite, with the guard pointed at it, and SC4 fails each one:
  - the run's check reads the seed's folder again;
  - `|| true` on either assertion;
  - the run's folder checked before the seed's.

  The test plan's "Review round 2" gives each failure.
- **The end-to-end runs at `8e6b36c37`** give the same results as at round 1's fixes:
  - E1-main: DN13 alone fails, naming MAIN's run.
  - E1-longref: DN18 alone fails, naming the long-ref run.
  - E1-seed and E1: DN13 and DN18 fail, naming the seed's runs.
  - E2: 18 of 18, with that store unchanged.
  - E3: 18 of 18.
- **The scoped gate,** on the committed, clean tree at `3e67f7297`, with the same 157 suites: record `20261210T142744Z-54145-307a [dn6-r2-fixes]`, **PASS**, 2,344 passed, 0 failed, 20 skipped (the same four live suites). `describe-node` passed 18 of 18 and `describe-node-store-check` 4 of 4; the one test more than round 1's gate is SC4. The real home folder's store was unchanged across it.
- **`bash scripts/harness-lint.sh`** on that tree: clean.

### Review round 3's findings (2026-12-10)

Review round 3 passed, with three non-blocking findings. The owner chose to fix them before the pull request. ADR 0004 Amendment 3 sets the fixes.

- **The guard,** `2ac452c8f`, changes in two places:
  - SC3 now requires DN18's check to come after its own `runOn(file` (R3-N1).
  - SC4 builds the function from a named set, `S`, `assert`, `path`, `fs` and `seed`. When the function uses another name, SC4 fails with a message naming that set (R3-N2).
- **No code changes,** since the code already met both pins. A pin that passes straight away proves little, so each was checked against mutated copies of describe-node's suite instead. The test plan's "Review round 3" gives each mutant's failure.
  - The new pins catch two mutations: DN18's check above its run fails SC3, and a valid edit using `show` fails SC4 with the new message.
  - Round 2's four mutants still fail SC4.
- **The story's probe line** names what each probe opened (R3-N3).
- **The scoped gate,** on the committed, clean tree at `768b2349e`, with the same 157 suites: record `20261210T171051Z-86170-4fe1 [dn6-r3-fixes]`, **PASS**, 2,344 passed, 0 failed, 20 skipped (the same four live suites). `describe-node` passed 18 of 18 and `describe-node-store-check` 4 of 4. The real home folder's store was unchanged across it.
- **`bash scripts/harness-lint.sh`** on that tree: clean.

### Review round 4's nits (2026-12-10)

Round 4 passed, with two non-blocking findings. The owner chose to fix them before the pull request.
- **R4-N1:** this story's "Linked artifacts" heading had slipped to the end of the file, so it is moved back above its links.
- **R4-N2:** SC4 now relabels only a `ReferenceError` that ends "is not defined". Any other, such as a `const` read before its line, fails SC4 with the function's own message.
- **Checked by:** the guard, 4 of 4, and the mutants of the test plan's "Review round 3", each still caught. A new one, M10, moves the run's `const runDir` below its use; it fails SC4 with "Cannot access 'runDir' before initialization", unrelabelled.

## Linked artifacts

- ADR: `engineering-team/decisions/test-suite-hermeticity/0004-describe-node-store-check-reads-the-runs-folder.md`
- Test plan: `engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.test-plan.md`
- Review: `engineering-team/reviews/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.md`
- Ledger: `ledger/2026-12-09-describe-node-home-lmdb-absence-check.md`
