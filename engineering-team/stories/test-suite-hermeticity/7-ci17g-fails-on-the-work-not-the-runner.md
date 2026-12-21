# Story 7: CI17g fails when a search runs past its part, not when the runner is slow

**Status:** Done
**Created:** 2026-12-21
**Type:** Bug

## Background

CI17g is one check in `graph concept-integration`'s suite, from story `tapestry-explorer-concept-headers-only` #1, review round 4. ADR `tapestry-explorer-concept-headers-only/0001` Amendment 1 says what it is for: it "pins the stop inside a search's expansion". That stop is part of the read's one budget of steps. A search stops once its part is spent, even while it is still adding one set's children.

CI17g builds 2,000 concepts that share one superset, which sits over 20,000 sets. With the stop, the read's searches add about half a million entries. Without it, each of the 2,000 searches adds all 20,000 children first: 40 million entries. **The answer is the same either way**, so CI17g can't tell the two apart by the answer. It has used the clock instead: the call must finish within 1 s. That bound was set on this Mac, where the prototype took 159 to 177 ms, and the call without the stop took 5.6 to 7.3 s.

**It failed on CI on 2026-12-21**, in run 50706614825, part 4, at 1,236 ms. That was PR #539's run, which changes only markdown. Ledger row `2026-12-21-ci17g-wall-clock-bound-flake` has the evidence. In short:
- **CI runs this suite 3.5 to 5 times slower than this Mac.** Each part runs four suites at once on four CPUs, so V8's background threads (garbage collection and the optimizing compiler) get no spare CPU.
- **The call takes about 245 ms here today,** so on an ordinary CI run it takes about 860 to 1,030 ms. The bound had no margin there.
- **The failing run's runner was about 1.3 times slower than the three passing runs'.** That was enough.
- **It reproduces on this Mac.** On the efficiency cores, with all of them busy, the call took 1,043 to 1,483 ms.

**Who it hurts:**
- **Everyone whose pull request runs the gate.** A red run on any change, markdown included, says nothing about that change.
- **The owner.** OPERATIONS.md §15 forbids running a failed check again, so each hit costs the owner a decision. PR #539 is held for this fix now.
- **Promotions.** `stack-free` is a required check on `main`, so a promotion that hits CI17g is blocked.
- **The check itself.** A check that fails at random gets discounted, and then the regression it guards against goes unseen.

## User-facing description

As anyone whose pull request runs the gate, I want CI17g to fail only when the read's searches really run past their budget, so that a red CI17g means the code is wrong, not that the runner was slow or busy.

## Acceptance criteria

- [ ] **AC1 — A slow, busy machine doesn't fail it.**
  - **Given** CI17g's shape, unchanged,
  - **when** the suite runs on this Mac's efficiency cores while every one of them is busy, where the call took 1,043 to 1,483 ms today,
  - **then** CI17g passes, three runs out of three.
  - Its verdict depends on no time, apart from the child's existing 10 s stop.
- [ ] **AC2 — It still catches what it was written for.**
  - **Given** the rule with the stop inside a search's expansion removed (the change Amendment 1 says CI17g pins), whose answer is unchanged,
  - **when** CI17g runs, on this Mac's idle performance cores as well as on a slow machine,
  - **then** it fails, and its message says the searches ran past their budget, with the figure it saw.
- [ ] **AC3 — It still checks the answer.** CI17g keeps the checks it has on the answer:
  - one SUBSUMES line into b from each of the 2,000 concepts, in order;
  - each line keeps the first of its 20,000 routes in order, at most 25, and its routes kept plus its `routesLeftOut` make 20,000;
  - the answer lists at most 50,000 relationships, and at least one line keeps 25 routes;
  - the read answers within the child's 256 MB heap and its 10 s.
- [ ] **AC4 — Nothing else changes.**
  - `graph concept-integration` answers as before, for every input.
  - The rest of the suite passes as before.
  - No other check's bound moves.
- [ ] **AC5 — CI passes it.** The pull request's own CI run passes CI17g, in whichever part runs concept-integration's suite. That run is the verdict, as §15 says; no run is repeated.
- [ ] **AC6 — The records say what happened.**
  - Ledger row `2026-12-21-ci17g-wall-clock-bound-flake` is closed, with its cause and the fix.
  - OPERATIONS.md §15's list of the stack-free flakes found names CI17g, with its row and its fix at the root.
  - Wherever ADR `tapestry-explorer-concept-headers-only/0001` and the suite say how CI17g pins the stop, they say the new way.

## Concepts touched

None in the concept graph: this is test infrastructure. The read under test is `graph concept-integration`. Its rule is ADR `tapestry-explorer-concept-headers-only/0001` Decision 2 and Amendment 1.

## Out of scope

- **The suite's other time bounds** (CI9, CI10a and CI10b, CI12, CI14, CI16c, CI17a, CI17h). Under the same load they keep about five times their measured time or more: CI17h's call took about 200 ms on the fully busy efficiency cores against its 1 s bound. One that fails on CI gets its own row.
- **Making the read faster.** Slow is not flaky (epic Out of scope).
- **Running fewer suites at once, or asking for bigger runners.** The gate's side-by-side running is ADR `test-gate-speed/0001`'s.
- **OPERATIONS.md §15's quarantine file.** It isn't needed if CI17g is fixed at its root.
- **PR #539.** Whether it merges is the owner's call. Once this fix is on `staging`, `staging` merged into that branch gives it a fresh run.
- **The book `tapestry-explorer-concept-headers-only`.** Its close, on branch `book-close/tapestry-explorer-concept-headers-only`, touches none of this story's files and doesn't mention the flake.

## Open questions

- None that block.
- **Architecture should run** although this is a Bug. Under Standard, a Bug may skip Architecture only if the fix is obvious. Here there is more than one way to see a search's work, and the choice may touch the read's own code and Amendment 1's text. That is the Architect's call.

## Linked artifacts

- ADR: `engineering-team/decisions/test-suite-hermeticity/0005-ci17g-counts-the-search-entries.md`
- Test plan: `engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.test-plan.md`
- Review: `engineering-team/reviews/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.md` (PASS)
- Ledger row: `2026-12-21-ci17g-wall-clock-bound-flake`

## Deviations

- None at Implementation. Test Design's changes (CI17g's child stops the read once the count passes the bound, and the new CI17k) are ADR `test-suite-hermeticity/0005` Amendment 1, ratified at the Test Design gate.
- The ledger row is closed in the implementation commit, before the pull request exists. Its **Done** line got the pull request's number, #545, when it opened.

## Evidence

### Implementation (2026-12-21)

The fix is the implementation commit, on the failing tests' `d54428bec`. It changes `src/operations/catalog/graph/_integration.js` alone in `src/`, and nothing in `test/`. Every run below went through a safe wrapper:
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

None ran the full `npm test`. Logs and scripts are in the worktree's `tmp/ci17g/`, which git ignores.

- **The suite alone, idle performance cores:** 32 of 32, against 30 passed and CI17g and CI17k failing before the change (`phase4-before.log`, `phase4-after.log`). The count CI17g reads is 478,130.
- **AC1, a slow, busy machine:** the suite three times under `taskpolicy -c background`, with eight busy loops at the same policy, so every efficiency core was busy (`tmp/ci17g/scripts/ecore-suite.sh`). 32 of 32 each time, in 77, 66 and 64 s (`ac1-ecore-busy-{1,2,3}.log`). CI17g's verdict reads the count and no time. The suite doesn't print the count on a pass. The rule is deterministic, and the call alone counted 478,130 on idle performance cores (`cost-runs.log`), and again on busy efficiency cores in Review round 1's runs.
- **AC2, the stop removed:** the implementation with `if (budget.spent) return out;` after the child push removed, in a scratch copy of the branch (`tmp/ci17g/copy/`), never in the worktree (`tmp/ci17g/scripts/mutate-real.py`, `run-real-mutants.sh`):
  - **idle performance cores:** CI17g fails with "the searches ran past their budget: they had added 1,004,001 search entries, past 1,004,000 … when the child stopped the read there", in a suite run of 8 s. CI17k fails too, counting 41 where 32 is right (`real-nostop.log`).
  - **busy efficiency cores:** the same failure and the same figures, in 69 s (`real-nostop-ecore-busy.log`).
  - **the count wired to nothing** (the `+= 1` dropped): CI17g fails with "it gave 0, under 220,011", and CI17k with 0 and 0 (`real-unwired.log`).
- **AC3:** CI17g's answer checks, 256 MB heap and 10 s stop are unchanged from Test Design, and pass in every run above.
- **AC4:**
  - **The answer:** CI17k checks that an answer with `counts` equals the answer without it, on two budgets. On CI17g's shape the call gives 2,000 lines, 11 keeping 25 routes, before and after the change.
  - **The count's cost:** CI17g's call with no `counts`, five runs each on idle performance cores: 235 to 250 ms before the change, 238 to 252 ms after (`cost-runs.log`).
  - **The scoped gate,** through the checkout's own engine (the main checkout's `tmp/ste4/gate-entries.js`), on the working tree whose `src/` and `test/` are the implementation commit's; only this Evidence and the ledger row's **The tests** line were filled in after it. Its 13 suites: `operations/graph/concept-integration`; `operations/graph/loops-sweep` and the three `tapestry-explorer` suites that read ADR 0001 (`-wiring`, `-headers-picture-lib`, `-headers-picture`); `ci-test-job`, `gate-side-by-side`, `llms-txt` and `information-for-agents`, which read OPERATIONS.md; and `harness-lint`, `session-start`, `ledger-row-ids` and `rollup-scanners`. Its record, `20261221T022928Z-59225-f9f7 [ste7-impl]`: **PASS**, 358 passed, 0 failed, 41 skipped, across 13 suites (`scoped-gate.log`, `safebin:` 0).
- **AC6, the records:**
  - ledger row `2026-12-21-ci17g-wall-clock-bound-flake` is DONE, with the fix;
  - OPERATIONS.md §15's list of flakes found names CI17g, its row and its fix;
  - ADR `tapestry-explorer-concept-headers-only/0001` has Amendment 3, and a pointer to it in Amendment 1's sentence on the stop;
  - the rule's header names `counts`.
- **AC5** waits on the pull request's own CI run (see CI, below).

### CI (2026-12-21)

- **AC5:** PR #545's own CI run, 50720635959, on its head `3edcf1e47`, passed all six `stack-free-part` jobs. Part 4 ran concept-integration's suite, and CI17g and CI17k passed there. Part 4's verdict: 2,037 passed, 0 failed, 124 skipped, across 127 suites.
- **No run was repeated.** The run on the PR's first head, `79b4c254e`, was cancelled by the workflow's `cancel-in-progress` when the ledger row's push started run 50720635959.
- **The merge:** PR #545 merged into `staging` on 2026-12-21 as `202bd6e3d`, pinned to the head CI tested. Staging's deploy of it, run 50722488705, succeeded.
