# ADR 0005: CI17g counts the read's search entries instead of timing the call

**Status:** Accepted
**Date:** 2026-12-21
**Story:** `engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.md`

## Context

The story asks for a CI17g that:
- passes on a slow, busy machine: this Mac's efficiency cores with all of them busy, where the call took 1,043 to 1,483 ms. Its verdict must depend on no time but the child's existing 10 s stop (AC1);
- still fails with the stop inside a search's expansion removed, on a fast machine as well as a slow one, and says the searches ran past their budget, with the figure it saw (AC2);
- keeps its checks on the answer (AC3);
- changes nothing else: the read's answers and every other check's bound (AC4);
- passes in the pull request's own CI run (AC5);
- leaves records of what happened (AC6).

No concept in the graph is touched: this is test infrastructure, so there is no Concept Graph orientation to do.

**What CI17g pins.** ADR `tapestry-explorer-concept-headers-only/0001` Amendment 1 says CI17g "pins the stop inside a search's expansion". Its budget of 1,000,000 steps covers "each search entry added", among others. In the rule, `src/operations/catalog/graph/_integration.js`:
- `firstRoutes` (`:266–315`) is the best-first search.
- It adds entries to its heap at three places, each followed by `spend(1)`:
  - a far end (`:277–278`);
  - a route found, marked done (`:296`);
  - a child under the entry just taken (`:309–310`).
- The stop is the check after the third, `if (budget.spent) return out;` (`:311`). It ends the search in the middle of one entry's children.
- The heap itself is `makeHeap` (`:73–108`). Every entry of every search passes through its `push` (`:78`).

**Why CI17g can't read the stop from the answer.** Without the stop, a search that runs past its part is still charged only its part (the charge cap, `makeBudget`'s `part`, `:121–126`). So every later line gets the same steps, and the answer comes out the same. Measured on CI17g's shape (2,000 concepts sharing SA, SA over 20,000 sets, each over b's superset), in a scratch copy of the rule that counts each `push`:

| | Search entries added | Lines keeping 25 routes / none | Every routes-plus-`routesLeftOut` 20,000 | The call |
|---|---|---|---|---|
| The rule as it is | 478,130 | 11 / 1,989 | yes | 225–255 ms on this Mac |
| The stop at `:311` removed | 40,002,550 | 11 / 1,989 | yes | 5.6–7.3 s (the test's comment) |

So round 4 used the clock. CI17g (`test/operations/graph/concept-integration.test.js:2021`) asserts `res.ms < 1000`, where `res.ms` times the call alone in a child started with a 256 MB heap and stopped at 10 s (`RULE_RUN`, `:830`; `runRule`, `:868`). CI runs that call 3.5 to 5 times slower than this Mac (ledger row `2026-12-21-ci17g-wall-clock-bound-flake`). So it ran at about 860 to 1,030 ms on an ordinary run, and failed at 1,236 ms on a slow one.

**What bounds the entries, from Amendment 1's own terms.**
- Each line's search spends from a part of its own. A part is charged what it spent, never more than its steps.
- So the charges of all the parts together are at most the budget, `STEP_BUDGET` (1,000,000, exported at `:553`).
- Every entry added costs its search at least 1 step. While the search's part has steps left, it adds at most that many entries.
- Once the part is spent, at most two more come:
  - a route marked done, at `:296`, which checks nothing before it adds;
  - then one child, at `:309`, whose `:311` check ends the search.
- So one line's search adds at most its charge plus 2 entries. **The whole read adds at most `STEP_BUDGET` plus 2 for each line**: on CI17g's shape, 1,000,000 + 2 × 2,000 = 1,004,000.
- Without the stop, the read adds 40,002,550.

**And what the answer says the count must at least be.**
- A line that keeps a route has taken its far end SA from the heap. It added SA (1) and then all 20,000 of SA's children: the stop returns from `firstRoutes` with nothing, so a search cut short in that expansion keeps no route.
- So the count is at least 20,001 for each line that keeps a route: 11 × 20,001 = 220,011 here.
- A count that isn't wired to the searches fails this if it stays under that, as zero does. A constant at or above it would pass; CI17k, which pins the count by hand (Amendment 1), catches that.

**What the read passes today.** `concept-integration.js:234` calls `integrationLines(...)` with one argument. The second argument, `{ stepBudget }`, is the tests' alone (Amendment 1: "`integrationLines` takes a second argument, `{ stepBudget }`, so that tests can work out the shares by hand on a small budget; the operation never passes it").

**Rules the fix must keep.**
- The carve-out in `templates/adr.md`, for a story whose deliverable is a test change, doesn't apply here. The count needs a change in `src/`, so the usual order holds: Phase 3 changes CI17g so that it fails, Phase 4 changes only `src/`, and Phase 4's `test/` diff is empty.
- OPERATIONS.md §15: no retry, and no move out of the gate.

## Options considered

### Option A — The rule counts its search entries, through the tests' second argument (chosen)

`integrationLines(input, { stepBudget, counts })`. When a test passes a `counts` object, the rule sets `counts.searchEntries` to 0 and adds 1 for each entry any search adds to its heap. CI17g's child passes one and gives the count back. CI17g then asserts 220,011 ≤ count ≤ 1,004,000 in place of `ms < 1000`, worked out as above from the answer and the budget.

- **For:** it counts the very thing Amendment 1 names, "each search entry added", in its own unit. Its bound comes from the budget the amendment states, not from a machine.
- **For:** it is exact and the same on every machine. The two cases are 40 times apart above the bound and twice below it.
- **For:** it counts where entries are added, not where steps are charged. A stop removed leaves every `push` and every `spend` in place, so it shows as 40 million.
- **For:** it is one more key on a second argument the tests already have. The read never passes one.
- **Against:** the read's code gains a test-only key. The cost is one `if` on each entry added, with nothing passed; Phase 4 measures it.
- **Against:** it counts only entries that go through the heap's `push`. A later change that added entries some other way would go uncounted. The lower bound catches such a change on this shape, since lines that keep routes would then show too few entries. The count also sits in the heap itself, which every search uses.

### Option B — Count from outside: the reads of each IS_A_SUPERSET_OF row's `to` during the call

CI17g's child wraps each row of `upEdges` so that reading its `to` adds to a counter, and bounds the count. Nothing in `src/` changes.
- Measured on CI17g's shape: 555,855 reads with the stop, 40,080,275 without.

- **For:** no change to the read's code. It sees the rule's work from outside.
- **Against:** it counts how the code happens to be written, not anything the amendment defines. The rule reads a row's `to` once for each child a search looks at, but also a fixed few times in the walks (about 77,700 reads here). So no bound follows from Amendment 1's terms. Any bound would be a figure read off one run.
- **Against:** a refactor that keeps child keys in the walks would make the count stay small with or without the stop, and the check would pass without guarding anything. It could also fail with nothing wrong, if a walk came to read each row more often.
- **Against:** the getters slow the call about 1.7 times. That matters only because the stop-removed run then takes 25 s and hits the 10 s stop, which still fails the check.

### Option C — Keep the clock, at a bound that fits the slowest runner (3 s, say), or measure CPU time

- **For:** one constant changes.
- **Against:** it is still a clock, which AC1 rules out. The fully busy efficiency cores reached 1.48 s, and CI's runners vary about 1.9 times, so a slow enough runner can still fail it.
- **Against:** it loosens the guard on a fast machine. The regression took 5.6 s here, so 3 s leaves less than 2 times between them.
- **Against, for CPU time:** it doesn't count time spent waiting for a CPU, but a slower CPU still takes longer: 1.4 to 1.8 s of CPU on the efficiency cores. It also counts V8's background threads.

### Option D — A clock measured against a reference run in the same child

Time the call against a calibration call of known work, and bound the ratio.
- **Against:** load changes between the two calls, so the ratio still moves with the machine. It is more code, and its verdict is still not exact.

## Decision

We chose **Option A**.
- It is the only option whose verdict is exact and the same on every machine (AC1).
- Its bound comes from Amendment 1's own budget, not from a run.
- It fails the regression CI17g exists for by 40 times, on any machine (AC2).

What it costs: a test-only key in the read's code, and a CI17g that no longer notices slowness outside the searches in its shape, short of the child's 10 s stop. The walks and direct routes on this shape are not the stop CI17g pins. Other shapes in the suite time them, with about five times their measured time or more in hand.

### Decision 1. `integrationLines` counts search entries into `counts`, when given

- The second argument becomes `{ stepBudget = STEP_BUDGET, counts } = {}`.
- When `counts` is an object, the rule sets `counts.searchEntries = 0` before it serves any line, and adds 1 for each entry pushed onto a search's heap.
- The count goes into `makeHeap`'s `push`, which every search entry passes through: `makeHeap(less, counts)`. `firstRoutes` gains the parameter and passes it to `makeHeap`, and `serve` passes the read's `counts` to `firstRoutes`.
- Nothing else reads or changes it.
- With no `counts`, the rule behaves and answers exactly as today. The operation never passes one, as with `stepBudget`.

### Decision 2. CI17g checks the count, and no time

CI17g keeps its shape, its child, its 256 MB heap and 10 s stop (`answeredInTime`), and every check in `sharedChecks` (AC3). In place of `res.ms < 1000` it asserts, with `lines` the answer's lines:
- **at most `STEP_BUDGET + 2 × lines.length`** search entries: 1,004,000. The message names Amendment 1's budget ("each search entry added") and the figure seen.
- **at least `20,001 ×` the lines that keep a route**: 220,011 on today's answer. The message says the count isn't counting the searches.
- `STEP_BUDGET` is read from the rule's exports, not written in the test.

A missing count, from a rule with no `counts`, fails with its own message. That is the failure Phase 3 commits.

### Decision 3. The records

- **ADR `tapestry-explorer-concept-headers-only/0001`:**
  - gains **Amendment 3**, after Amendment 2. It says that the second argument takes `counts` as well as `stepBudget`, and that CI17g pins the stop by the count and its bound, no longer within 1 s. It cites this ADR and the ledger row.
  - Amendment 1's sentence "A fan-out of 10,000 sets answers within its time, which pins the stop inside a search's expansion" gets a bracketed pointer to Amendment 3. The amendment's other text stands.
- **The rule's header** (`_integration.js:7`, `:15`) names `counts` beside `stepBudget`.
- **The suite's header** (CI17's line g, `:76`) and **CI17g's own comment** (`:2013–2020`) say what it now checks and why.
- **OPERATIONS.md §15** adds CI17g to the stack-free flakes found so far: its row, its cause, and its fix at the root in this story.
- **Ledger row `2026-12-21-ci17g-wall-clock-bound-flake`** is closed, its Done naming the pull request.
- **The book's test plan** (`stories/tapestry-explorer-concept-headers-only/1-…test-plan.md:412`, `:436`) is left as written: it records round 4 as designed, and that book is closed. Amendment 3 is the pointer forward.

## Consequences

- **Enables:** CI17g gives the same verdict on every runner, so a red one means the searches ran past the budget.
- **Enables:** the same count is there for any later check that wants a search's work without a clock. CI9, CI10a, CI10b, CI14, CI16c, CI17a and CI17h stay on their clocks, out of this story's scope.
- **Constrains:** the rule must keep counting entries in `makeHeap`'s `push`. A rule that adds search entries any other way must count them too, or CI17g's lower bound fails.
- **Constrains:** a change to the budget's terms (what an entry costs, or how far past its part a search may go) moves CI17g's bound, as it would move CI17b to CI17e's hand-worked figures.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Phase 3 (Tester), in `test/operations/graph/concept-integration.test.js` only:**
- `RULE_RUN` (`:830`): a `counts` option. When set, the child calls `integrationLines(input…, { counts })` with `counts = {}`, and adds `searchEntries: counts.searchEntries` to its output. (Amendment 1: `counts` holds the count behind an accessor, and `countsAtMost` stops the read.)
  - Every other option and check is unchanged. CI17g's child call stays the one it times, and the `ms` it reports goes unread by CI17g.
- CI17g (`:2021`): `runRule(g.input, { keys: true, counts: true })`; the asserts of Decision 2 replace `res.ms < 1000`. The test's title and comment say what it now checks.
- The suite's header line for CI17g, and a note under "EXPECTED NOW" for this story: CI17g fails until the rule counts.
- **The failing run:** CI17g fails on the missing count. Every other test passes.

**Phase 4 (Implementer), `src/` only, with Phase 4's `test/` diff empty:**
- `src/operations/catalog/graph/_integration.js`: Decision 1, and the header's lines 7 and 15. No other change.
- Then the records of Decision 3.

**Evidence the story asks for.** Recorded in the story's Evidence, gate records cited. Through the safe wrapper; never the whole `npm test` on this Mac.
- **AC1.** The suite three times under `taskpolicy -c background`, with eight busy loops at the same policy so that every efficiency core is busy. CI17g passes in all three. Give the count seen; it is the same each run.
- **AC2.** The stop at `_integration.js:311` removed, in a scratch copy of the rule and never in the worktree. CI17g fails with the count it saw, on the idle performance cores and on the busy efficiency cores.
  - Also the count wired to nothing (Decision 1 with the `+= 1` dropped): CI17g fails on its lower bound.
- **AC4.**
  - The suite passes all its tests alone: 32 of 32, with Amendment 1's CI17k.
  - A scoped gate covers the suites that read this rule or this ADR's records: `operations/graph/concept-integration`, `harness-lint`, `ledger-row-ids`, `ci-test-job`, `rollup-scanners`, and any suite a grep for `_integration` or the ADR path finds.
  - The cost of the count: CI17g's call timed with no `counts`, before and after the change, a few runs each on the idle performance cores. They should be within the runs' own spread.
- **AC5.** The pull request's CI run, part by part. It is not run again whatever it says (§15).

**Branches.** `staging` only. The rule isn't on `main` yet (`git cat-file -e origin/main:src/operations/catalog/graph/_integration.js` fails). It reaches `main` with the next promotion that takes concept-integration, so nothing is ported.

## Amendment 1 (2026-12-21, at Test Design): CI17g's child stops the read once the count passes the bound, and CI17k checks the count by hand

**Why.** At Test Design, the rule with the stop at `:311` removed took 6.6 s alone on this Mac's idle performance cores, and ran past the child's 10 s stop inside the suite. So on any machine slower than this one, CI17g would fail on time, with "the child was still working when stopped at 10 s", and never give the count AC2 asks for.

**What changes.** Decision 1 is unchanged: the rule only adds to `counts.searchEntries`.
- **The child stops the read.** `RULE_RUN`'s `counts` object holds `searchEntries` behind an accessor. With a `countsAtMost` option, the setter throws once the count passes it. The child catches that throw alone, and gives back the count it reached, `stoppedPast: true` and no lines. Any other error still fails the child.
- **CI17g checks the stop first.** It passes `countsAtMost` = `STEP_BUDGET + 2 × 2,000`, the 2,000 lines its shape must answer. So the bound is known before the call; `sharedChecks` then holds the answer to those 2,000 lines. A stopped read fails first, with "the searches ran past their budget" and the count. Then come the answer's checks, and then Decision 2's two bounds.
- **CI17k, a new check, pins what Decision 1 counts.** It counts by hand on CI17d's graph: 32 on CI17d's budget of 81, where the search spends 62 steps, and 91 on the default budget. It also checks that passing `counts` changes no answer (AC4). Without CI17k, a count of children alone (leaving out far ends and routes marked done) would pass CI17g's bounds on its shape.

Measured at Test Design: the stop removed fails CI17g with "had added 1,004,001 search entries, past 1,004,000", both on idle performance cores and on busy efficiency cores.

## Out of scope

- The suite's other time bounds. They keep about five times their measured time or more under the same load; one that fails on CI gets its own row.
- Counting the walks or the gathering of direct routes, which Amendment 1 leaves unbounded ("What stays unbounded").
- Making the read faster, running fewer suites at once, or a bigger runner.
- The book's test plan, left as its record (Decision 3).
