# Story 7: CI17g fails when a search runs past its part, not when the runner is slow

**Status:** Approved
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
- Review: (filled in after Review phase)
- Ledger row: `2026-12-21-ci17g-wall-clock-bound-flake`
