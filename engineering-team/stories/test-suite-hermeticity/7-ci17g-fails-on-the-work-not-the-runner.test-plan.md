# Test Plan: Story 7 — CI17g fails on the work, not on the runner

**Story:** `engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.md`
**ADR:** `engineering-team/decisions/test-suite-hermeticity/0005-ci17g-counts-the-search-entries.md` (Decisions 1 to 3, and Amendment 1, written at this phase)
**Date:** 2026-12-21

## Coverage map

All the tests are in `test/operations/graph/concept-integration.test.js`, which runs the rule in a child process.

| Criterion | Test | Level |
|---|---|---|
| AC1 | **CI17g (changed):** its verdict reads the count of search entries and no time. The 1 s bound is gone. The child keeps its 256 MB heap and its 10 s stop. **Then, at Implementation,** the suite runs three times on this Mac's efficiency cores with all eight kept busy (`tmp/ci17g/scripts/ecore-busy.sh`), and CI17g passes in all three. | suite; verification |
| AC2 | **CI17g:** at most `STEP_BUDGET + 2 × 2,000` = 1,004,000 search entries. Its child stops the read as soon as the count passes that, so a rule without the stop fails with "the searches ran past their budget" and the count it reached, before the 10 s stop. **CI17k** fails on that rule too: 41 on a budget of 81, where 32 is right. **Then, at Implementation and Review,** the mutation run with the stop removed, on idle performance cores and on busy efficiency cores. | suite; verification (mutation) |
| AC3 | **CI17g** keeps `answeredInTime` (256 MB, 10 s) and `sharedChecks` unchanged: 2,000 SUBSUMES lines into b in order, the first routes in key order, at most 25, routes plus `routesLeftOut` 20,000, at most 50,000 relationships listed, and at least one line keeping 25. | suite |
| AC4 | **CI17k:** an answer with `counts` equals the answer without it, on a budget of 81 and on the default budget. **The rest of the suite:** its 30 other tests pass as before. **The diff:** no other test's bound moves. Only `RULE_RUN`, `BATCH_RUN`, CI17g, CI17k and the header change. | suite; review |
| AC5 | The pull request's own CI run, part by part, not run again whatever it says (OPERATIONS.md §15). | CI |
| AC6 | No test. The records are written at Implementation (ADR 0005 Decision 3) and audited at Review: ledger row closed, OPERATIONS.md §15 bullet, ADR `tapestry-explorer-concept-headers-only/0001` Amendment 3, the rule's header. | review |

**How the new checks are built:**
- **`RULE_RUN`'s `counts` option** passes a fresh `counts` object as `integrationLines`' second argument, and gives back `searchEntries`. It gives back `null` when the rule counted nothing.
  - The object holds the count behind an accessor. With `countsAtMost`, its setter throws once the count passes that bound. The child catches that one throw, and gives back the count, `stoppedPast: true` and no lines.
  - So a rule that writes its count once at the end is checked too. Its single write past the bound throws.
- **`BATCH_RUN`** takes `counts: true` on an input, alongside `stepBudget`, and gives back `searchEntries` for each input. CI17k uses it to run four inputs in one child.
- **CI17g's bounds come from the shape and the rule's export.** `STEP_BUDGET` is read from the rule, not written in the test. The 2,000 lines are the concepts the shape builds. The lower bound, 20,001 for each line that keeps a route, is counted from the answer: 220,011 today.
- **CI17k's figures are worked out by hand on CI17d's graph,** and its comment shows the working:
  - On a budget of 81: SA0 and 31 of its 40 children, which is 32 entries. The search spends 62 steps on them, so the count is of entries, not of steps.
  - On the default budget: SA0 (1), its 40 children (40), and two entries for each of the 25 routes kept (50), which is 91.
  - It also checks the shape against CI17d's own figures first, so a wrong graph fails as itself.

## Edge cases

- [x] **The rule takes no `counts`** (today): CI17g and CI17k fail with "it counted null", naming Decision 1.
- [x] **A count wired to nothing** (always 0): CI17g fails on its lower bound, with "the count isn't counting the searches". CI17k fails too, with 0 and 0.
- [x] **A constant count from 220,011 to 1,004,000:** CI17g's bounds pass, so CI17g alone can't tell it from a real count. CI17k fails it. Found at Review round 1, whose mutant reporting 500,000 failed CI17k only. Above 1,004,000, the child's setter throws on the write and CI17g fails (Review round 2's mutant writing 2,000,000).
- [x] **A count of children alone**, leaving out far ends and routes marked done: CI17g's bounds pass (the count is lower but still above 220,011). CI17k fails with 31 and 65. That's why CI17k exists.
- [x] **The stop removed:** CI17g fails at 1,004,001, both on idle performance cores and on busy efficiency cores, well before the 10 s stop. CI17k fails with 41 against 32.
- [x] **A slow, busy machine:** CI17g reads no time, so its verdict is the same on any machine short of the 10 s stop. With the candidate count, the suite passed 32 of 32 on busy efficiency cores in 65 s.
- [x] **Another error inside the rule:** the child rethrows it, so the run fails as a crash with its stderr (`ruleAnswered`), not as a count.
- [x] **The read's own answer:** CI17k checks that passing `counts` changes no answer. The operation never passes one (ADR 0005 Decision 1).

## The candidate and the mutants (Tester's check, not the implementation)

To show that the tests can pass and that they catch what they're for, `tmp/ci17g/scripts/candidate.py` applies Decision 1 to a scratch copy of the branch (`tmp/ci17g/copy/`, which git ignores), never to the worktree. `tmp/ci17g/scripts/run-mutants.sh` runs the suite from that copy for each change, through the safe wrapper (`safebin:` 0 in every log):

| Change | Result | CI17g says | CI17k says |
|---|---|---|---|
| The candidate: Decision 1 as written | 32 of 32; 32 of 32 again on busy efficiency cores | passes | passes |
| The stop at `_integration.js:311` removed (the idle run's log was overwritten by the busy run after it, which used the same name; Implementation's idle run on the committed code is `real-nostop.log`) | 30 of 32 | "had added 1,004,001 search entries, past 1,004,000 … when the child stopped the read there" | counted 41 and 91 |
| The count wired to nothing | 30 of 32 | "it gave 0, under 220,011" | counted 0 and 0 |
| Only children counted | 31 of 32 | passes | counted 31 and 65 |

Before Amendment 1, the child had no stopping setter. With the stop removed, CI17g ran into the 10 s stop inside the suite (6.6 s alone on idle performance cores), and failed with "the child was still working". That's why the child now stops the read itself.

## Test infrastructure

- **Framework:** the suite's own runner, run directly by Node, or by the gate engine.
- **Stack-free.** No live API: the rule runs in a child process on inputs the suite builds.
- **The safe wrapper:** curl and docker stubbed first on PATH, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints, Node 22 (`~/.hermes/node/bin/node`, as on CI). **Never the full `npm test` on this Mac.**
- **Efficiency-core runs:** `taskpolicy -c background` for the suite, with eight busy loops at the same policy.
- **Firmware state:** none.
- **Fixtures:** none new. CI17g's shape is unchanged, and CI17k rebuilds CI17d's graph under its own prefix.

## How to run

```
node test/operations/graph/concept-integration.test.js
```

through the safe wrapper. The mutants:
```
zsh tmp/ci17g/scripts/run-mutants.sh candidate nostop unwired childonly
zsh tmp/ci17g/scripts/ecore-busy.sh candidate nostop
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-21, on the ADR commit `8b375a4e6` with this phase's test diff (after the branch was rebased onto `staging`, that commit is `f13751161`, with the same `src/` and `test/`), through the safe wrapper on Node 22 (`tmp/ci17g/phase3-red.log`, `safebin:` 0):

```
  FAIL  CI17g (review round 4, Amendment 1 revised at round 4; changed by test-suite-hermeticity #7): …
        2,000 concepts sharing one superset over 20,000 sets over b's superset: the rule counts the search entries it adds into its second argument's `counts` (ADR test-suite-hermeticity/0005 Decision 1: "When `counts` is an object, the rule sets `counts.searchEntries = 0` before it serves any line, and adds 1 for each entry pushed onto a search's heap"); it counted null
  FAIL  CI17k (test-suite-hermeticity #7): …
        the rule counts the search entries it adds into its second argument's `counts` (ADR test-suite-hermeticity/0005 Decision 1); it counted null on a budget of 81 and null on the default

operations: graph concept-integration: 30 passed, 2 failed, 0 skipped
```

Both fail because the rule counts nothing, not because of an import or a typo. CI17g's answer checks and CI17k's shape and same-answer checks run before the failing asserts, and pass.
