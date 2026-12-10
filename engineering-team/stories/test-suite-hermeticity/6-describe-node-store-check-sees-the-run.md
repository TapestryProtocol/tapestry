# Story 6: describe-node's store check looks at the run, not at the developer's home folder

**Status:** Approved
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

So on CI, where the home folder is clean, the checks pass whatever describe-node does with a store. They protect nothing, and they fail where they shouldn't.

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
- **DN13 and DN18 each call `S.strayStores` in their own bodies,** with the same two lines, rather than through a helper local to the suite. SC3 looks for the call in each body, and a local wrapper named, say, `noStrayStores(` wouldn't match it.

## Linked artifacts

- ADR: `engineering-team/decisions/test-suite-hermeticity/0004-describe-node-store-check-reads-the-runs-folder.md`
- Test plan: `engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.test-plan.md`
- Review: (filled in after Review phase)
- Ledger: `ledger/2026-12-09-describe-node-home-lmdb-absence-check.md`
