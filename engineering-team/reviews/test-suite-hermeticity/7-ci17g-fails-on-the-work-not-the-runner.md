# Review: Story 7 — CI17g fails when a search runs past its part, not when the runner is slow

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff origin/staging...HEAD` (HEAD `44294a982`, base `4f7892928`). Five commits:
- story `acf30a04f`;
- ADR 0005 `f13751161`;
- failing tests `d54428bec`;
- implementation `8abaf2ea6`;
- records `44294a982`, which updates two commit ids after the rebase onto staging.

## Quality gates (run by reviewer, not trusted)

This machine never runs the full `npm test`, because its local container is a live instance. Every run below went through the safe wrapper (`safe-run22.sh`):
- stub `curl` and `docker` first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

`grep -c safebin:` gave 0 on every log. My scripts and logs are in the session scratchpad's `review7/`. My mutants ran in a scratch copy, the worktree's git-ignored `tmp/ci17g/review-copy/`, never in the worktree. The working tree was clean after every run.

- [x] **The scoped gate**, through the checkout's own engine (`runGate`, via the main checkout's `tmp/ste4/gate-entries.js`). It ran the Implementer's 13 suites, plus `live-link-checks` (whose E1 reads OPERATIONS.md §15) and `operations/graph/memberships-shared` (which reads the ledger folder). `npm run gate:status -- --run 20261221T031033Z-32028-5ba9` (record path omitted):
  `20261221T031033Z-32028-5ba9 [ste7-review] started 2026-12-21T03:10:33.944Z on 44294a98 — PASS, exit 0, 411 passed, 0 failed, 41 skipped, 15/15 suites`
  - The Implementer's cited record reads back as `20261221T022928Z-59225-f9f7 [ste7-impl] … on 6d36e330+dirty — PASS, exit 0, 358 passed, 0 failed, 41 skipped, 13/13 suites`. My 411 is that 358, plus 26 from `live-link-checks` and 27 from `memberships-shared`.
  - That record was made before the rebase. Staging's only change between the two bases (`05252d941..4f7892928`) is one ledger file, and `git diff 1b7e68aae 8abaf2ea6 -- src test` is empty. So the Implementer's runs hold for HEAD.
- [x] **The suite alone at HEAD, idle:** 32 passed, 0 failed, in 9 s.
- [x] **AC1 on busy efficiency cores.** I ran the suite under `taskpolicy -c background`, with eight busy loops at the same policy (this Mac has 20 performance and 8 efficiency cores). I killed the loops afterwards and checked none were left.
  - **First, CI17g's call alone, three times,** as its child makes it (an accessor-backed `counts`, `countsAtMost` 1,004,000, a 256 MB heap). It took 1,824, 1,792 and 1,735 ms, with 478,130 search entries each time. Those times are past CI's failing 1,236 ms and past the old 1 s bound.
  - **Then the suite, three times:** 32 of 32 each time, in 64, 65 and 60 s. CI17g and CI17k passed in all three.
- [x] **AC2, the stop removed.** I used my own mutation script (`review7/mutate.py`) on the committed rule, not the Implementer's:
  - **idle:** 30 passed, 2 failed. CI17g says "the searches ran past their budget: they had added 1,004,001 search entries, past 1,004,000, the budget's 1,000,000 steps plus 2 for each of the 2,000 lines, when the child stopped the read there". CI17k counted 41 and 91.
  - **busy efficiency cores:** the same two failures with the same figures, in 67 s.
- [x] **The committed failure.** HEAD's suite against staging's rule gave 30 passed and 2 failed. CI17g said "it counted null", and CI17k "it counted null on a budget of 81 and null on the default", as the test plan's Verification quotes.
- [x] **`bash scripts/harness-lint.sh`** at HEAD: `harness-lint: clean (0 violations)`.
  - With this review file in the tree and the story not yet flipped, it reports one L1: "review … is PASS-final but story status is 'In Progress'". That is expected. It clears when the main session sets the story's `**Status:** Done` in the same commit as this review.
- [x] **`git diff --check origin/staging...HEAD`:** clean.
- [ ] **The whole registry, and AC5,** are not run here. The pull request's own stack-free CI run is AC5's verdict, and §15 says it is not run again.
- [x] _Playwright: not applicable._
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

## Spec adherence

- [x] **AC1, a slow, busy machine doesn't fail it.** CI17g reads `searchEntries` (`test/operations/graph/concept-integration.test.js:2084–2096`) and never reads `res.ms`. The only time left in its verdict is the child's 10 s stop (`runRule`, `:897–907`). On busy efficiency cores, where the call took 1.7 to 1.8 s, it passed three runs of three.
- [x] **AC2, it still catches the stop removed.**
  - It fails on idle performance cores and on busy efficiency cores, at 1,004,001, with the message AC2 asks for. That is well before the 10 s stop, because the child's setter throws once the count passes the bound (`:854–866`).
  - Removed and left to run to the end, the stop-removed rule adds 40,002,550 entries and gives the same answer: 2,000 lines, 11 of them keeping 25 routes. So the answer alone can't show the stop, as the story says.
- [x] **AC3, it still checks the answer.** `sharedChecks` (`:2007–2023`), `answeredInTime` (`:2026–2030`), `HEAP_MB` and `LIMIT_MS` don't appear in the diff. CI17g still calls `sharedChecks` with the same arguments (`:2085–2087`), and runs it before any count assert.
- [x] **AC4, nothing else changes.**
  - **The answer.** In the rule, `counts` is only written: `:361` and `:82`, each under `if (counts)`. The operation never passes it (`concept-integration.js:234`), and no other caller exists (`git grep integrationLines`). CI17k checks that an answer with `counts` equals one without it, on two budgets.
  - **Other checks.** The diff touches only `RULE_RUN`, `BATCH_RUN`, CI17g, CI17k and the header. With no `counts`, `RULE_RUN` and `BATCH_RUN` call the rule exactly as before: second argument `undefined`, or `{ stepBudget }` alone. No other check's bound moves. The other 30 tests pass.
- [ ] **AC5, CI passes it.** This waits on the pull request's own run, as the story says (`7-…md:113`).
- [x] **AC6, the records.** The ledger row is DONE, with its cause and the fix. Its Done line still holds `#PR-NUMBER`, which is known and recorded in the story's Deviations. The other records:
  - OPERATIONS.md §15's flake list names CI17g, with its row and its fix (`OPERATIONS.md:1196`);
  - ADR 0001 has Amendment 3, and a bracketed pointer in Amendment 1's sentence (`0001-…md:261`, `:267–274`);
  - the rule's header names `counts` (`_integration.js:7`, `:16–18`);
  - the suite's header and CI17g's comment say what it now checks (`:79–81`, `:2054–2070`).
- [x] No criterion is silently dropped.
- [x] No behaviour is added that isn't in the story.

**The phases kept to their files.** `d54428bec` (Phase 3) touches `test/` and records, and no `src/`. `8abaf2ea6` (Phase 4) touches `src/operations/catalog/graph/_integration.js` and records, and no `test/`. `44294a982` touches two records lines. So Phase 4's `test/` diff is empty, as ADR 0005's Rules require. The carve-out for test-deliverable stories doesn't apply.

## ADR adherence

- [x] **Decision 1.** The code matches the ADR line for line:
  - `{ stepBudget = STEP_BUDGET, counts } = {}` (`:360`);
  - `counts.searchEntries = 0` before any line is served (`:361`);
  - `+= 1` in `makeHeap`'s `push` (`:82`);
  - `makeHeap(less, counts)` (`:277`);
  - `firstRoutes(…, counts)` (`:270`), passed by `serve` (`:433`).
  
  Nothing else in the rule reads `counts`.
- [x] **Decision 2.** CI17g has the two bounds and the missing-count assert. It reads `STEP_BUDGET` from the rule's exports (`:2073`), and its bound is `STEP_BUDGET + 2 × them.length` (`:2080`). Amendment 1's `countsAtMost` and CI17k are there too.
- [x] **Decision 3.** Every record it lists is written. The book's test plan is left as written.
- [x] **No new dependencies.** The rule still has no imports.
- [x] **The Context's line references** match the files the ADR was written against, staging's:
  - the rule: `:7`, `:15`, `:73–108`, `:78`, `:121–126`, `:266–315`, `:277–278`, `:296`, `:309–311`, `:553`;
  - the operation: `concept-integration.js:234`;
  - the suite: `:76`, `:830`, `:868`, `:2013–2021`;
  - the book's test plan: `:412`, `:436`.
  
  `git cat-file -e origin/main:src/operations/catalog/graph/_integration.js` fails, so the Branches note holds.

### The upper bound, worked out again from the rule

1. **Every push is followed at once by `spend(1)`:** the far end (`:281–282`), a route marked done (`:300`) and a child (`:313–314`). `less` can spend more inside `push` and `pop`. So a search's pushes are at most what it spent.
2. **Once its part is spent, a search adds at most two more entries:**
   - no far end, since `:279` checks first;
   - the `while` at `:285` checks before each pop;
   - in the one iteration under way, at most one route marked done (`:300`, unchecked) and one child, after which `:315` returns;
   - a looped child is refused by `affords` at `:307`.
3. **So a line's search adds at most its part's charge plus 2.** `part` charges `min(lent, spent)`. Each part's `lent` is at most its parent's `left` (`:539`, `:541`), so no budget goes negative. The charges of all the lines' parts add up to at most `STEP_BUDGET`.
4. **Each line searches at most once** (`:433`). Lines that don't search add nothing. So the read adds at most `STEP_BUDGET + 2 × lines`, 1,004,000 on CI17g's shape. The bound is sound, and it comes from the rule's terms, not from a machine.

### The lower bound, worked out again from the rule

- On CI17g's shape, a search pushes SA, pops it, and pushes its 20,000 children (each has `least` Infinity, so none takes the loop branch). If its part runs out during that expansion, `:315` returns an empty `out`.
- So a line that keeps any route has added at least 20,001 entries.
- The bound can't come out as 0: `sharedChecks` fails unless some line keeps 25 routes, and it runs before the count asserts. So at least 20,001 is asserted. On today's answer that is 11 × 20,001 = 220,011.

### My mutants (idle, then the stop-removed one again on busy efficiency cores)

| Mutant of the committed rule | Suite | CI17g | CI17k |
|---|---|---|---|
| none | 32 of 32 | passes | passes |
| the stop at `:315` removed | 30 of 32 | fails at 1,004,001 | 41 and 91 |
| the stop moved to after the whole expansion | 30 of 32 | fails at 1,004,001 | 41 and 91 |
| the `+= 1` dropped | 30 of 32 | "it gave 0, under 220,011" | 0 and 0 |
| the `+= 1` dropped, `searchEntries = 500000` written once at the end | 31 of 32 | **passes** | 500,000 and 500,000 |

The last row is Non-blocking 1. CI17k is what catches a count that isn't wired to the searches but falls between CI17g's bounds.

**CI17k's hand figures, checked by hand.** On a budget of 81:
- concepts a0 and a1 have no lines;
- b's part is lent 81 and its floor is 20, so a0's line is lent 61;
- the far end costs 1 and the first child 1;
- each later child costs 2: one `bySequence` step in `push`, since the siblings compare by node, and its `spend(1)`;
- the 31st child takes the part to −1.

That is 32 entries for 62 steps. On the default budget: 1 + 40 + 2 × 25 = 91. a1's line keeps 1 of its 3 direct routes from the 20 left. All of these match the suite's figures.

## Records checked

| Claim | Where | Checked by | Holds |
|---|---|---|---|
| 478,130 entries as built; 11 lines keep 25, 1,989 none | ADR 0005 table, ledger, Amendment 3, suite `:2067` | my call script, idle and on busy efficiency cores | yes |
| 40,002,550 with the stop removed, the same answer | ADR 0005 table, ledger, Amendment 3, `ranPast` message | stop-removed copy, run to the end | yes |
| stopped at 1,004,001 | story Evidence, ledger, test plan | suite and call, idle and busy | yes |
| 220,011 lower bound | ADR 0005, test plan | 11 × 20,001 from the answer | yes |
| failed at 1,236 ms, run 50706614825, part 4; 2,035 passed, 1 failed | story, ledger, §15 | `tmp/ci17g/fail-job.log` | yes |
| suite 43.8 s against 30.4, 36.2 and 32.0 s; the same EPYC 9V74 as two of the passing runs | ledger | the four CI logs | yes |
| 3.5 to 4.2 times, and 5.1 times | ledger | those times over `suite-alone-22.time`'s 8.64 s | yes |
| the count's cost: 235–250 ms before, 238–252 ms after | story Evidence | `tmp/ci17g/cost-runs.log` | yes |
| AC1: 32 of 32 three times, in 77, 66 and 64 s | story Evidence | `tmp/ci17g/ac1-ecore-busy-{1,2,3}.log`, `ac1-ecore-busy.txt` | yes. The count isn't in those logs (Non-blocking 2) |
| scoped gate `20261221T022928Z-59225-f9f7`, PASS, 358/0/41, 13 suites | story Evidence | `gate:status` | yes, on the pre-rebase tree, with identical `src/` and `test/` |
| child-only mutant: 31 and 65 | test plan | `tmp/ci17g/mutant-childonly.log` | yes |

## Concept-graph integrity
- [x] No concept handles are touched.
- [x] **Firmware reinstall:** not needed. No concept definition changes. ADR 0005's Consequences says so.
- [x] **Orienting via `/summaries`:** not applicable. The change is test infrastructure and a pure function.

## Things tests can't catch
- [x] **No secrets.** No keys, hostnames or home-folder paths appear in the committed files.
- [x] **No debug logging, no commented-out code, no TODOs** in the `src/` or `test/` lines added.
- [x] **Edge cases.** These all behave as they should:
  - a rule that writes its count once past the bound throws at that write;
  - any other error in the child is rethrown and reported as a crash (`:864`);
  - a falsy `counts` is ignored.
- [x] **Concurrency.** None: a synchronous pure function in its own child process.
- [x] **Security.** No input boundary. `counts` is a test-only key that the operation never passes.
- [x] **What CI17g gives up.** It no longer notices slowness outside the searches on its shape, short of the 10 s stop. ADR 0005's Decision states this trade, and other shapes keep their clocks. It is a design trade, not a finding.

## House rules check
- [x] **Concept Graph API authority:** not applicable.
- [x] **No new tooling.** No lint, typecheck or build tooling is added.

## Product-guide adherence
Not applicable. The story doesn't trace to a PRD.

## Findings

### Blocking
None.

### Non-blocking

1. **`engineering-team/decisions/test-suite-hermeticity/0005-ci17g-counts-the-search-entries.md:50`** says "A count that isn't wired to the searches (zero, or a constant) fails this", meaning the lower bound.
   - Only a constant under 220,011 fails it. My mutant that writes 500,000 once at the end passes CI17g; CI17k catches it (500,000 and 500,000).
   - The suite is covered, but the sentence gives the lower bound credit that belongs to CI17k.
   - Optional: "zero, or a constant under 220,011; CI17k catches any other constant".
2. **`engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.md:98`** says "CI17g's verdict reads the count, 478,130 in every run".
   - The cited logs, `ac1-ecore-busy-{1,2,3}.log`, can't show the count, because a passing CI17g prints none. In `tmp/ci17g/`, 478,130 appears only in `cost-runs.log`, one idle run.
   - The figure is right: the rule is deterministic, and my three calls on busy efficiency cores printed 478,130 each time.
   - Similarly, the test plan's idle row for the stop-removed mutant (`…test-plan.md:48`) has no surviving log. The busy-core rerun used the same file name and was then renamed `mutant-nostop-ecore-busy.log`.
   - Optional: say where the count was seen, or that it is deterministic.
3. **`engineering-team/decisions/test-suite-hermeticity/0005-ci17g-counts-the-search-entries.md:156`** says "The suite passes 31 of 31 alone". That was true before Amendment 1 added CI17k; it is now 32 of 32, as the story's Evidence says. Optional: update, or mark it superseded by Amendment 1.
4. **`engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.test-plan.md:77`** says the red run was "on the ADR commit `f13751161`".
   - `phase3-red.log` was written at 21:16, before the 21:57 rebase, so it ran on `8b375a4e6`. `44294a982` swapped the id.
   - The two commits' `src/` and `test/` are identical, so the result holds.
   - Optional: "on `8b375a4e6`, rebased since as `f13751161` with `src/` and `test/` unchanged".
5. **`engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md:261`** says "A fan-out of 10,000 sets", but CI17g's fan-out is 20,000 (`test/…/concept-integration.test.js:2077`; the book's test plan `:412`).
   - This text predates this story. ADR 0005 quotes it correctly, and the new pointer sits right after it.
   - Optional: correct it in whichever amendment next touches ADR 0001.

### Harness friction
1. None.

## Verdict
**PASS**

- **CI17g now reads the work, not the clock.** It counts the search entries the rule adds, held between two bounds:
  - the upper bound follows from Amendment 1's budget and the rule's code, and I worked it out again;
  - the lower bound can't come out as 0, because `sharedChecks` runs first.
- **AC1 holds.** On busy efficiency cores, where the call took 1.7 to 1.8 s, past the old bound and past CI's failure, it passed three runs of three.
- **AC2 holds.** With the stop removed, or moved after the expansion, it fails at 1,004,001, on idle and busy cores alike, well before the 10 s stop.
- **The answers don't change.** The operation never passes `counts`.
- **Phase 4 changed nothing under `test/`.**
- **The records' figures reproduce.** The scoped gate and harness-lint are clean.

The five non-blocking findings are wording in the records. AC5 is still open: the pull request's own CI run decides it, and it is not to be run again.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done`: left to the main session, at the coordinator's instruction. This file isn't committed either, for the same reason.
- [x] Completion detection: left to the main session, and reported in the chat, not here.

---

## Round 2

**Date:** 2026-12-21
**Diff:** `git show 196258ef6`, one commit on top of round 1's `fd5ced1eb`. It changes four record files and nothing in `src/` or `test/` (`git diff --stat 196258ef6^ 196258ef6 -- src test` is empty). So I ran no suite, apart from one mutant to check a new claim (below).

### Round 1's findings, checked

| Round 1 | The line that now addresses it | Holds |
|---|---|---|
| **1,** "zero, or a constant" fails the lower bound | ADR 0005 `:50`: such a count fails the lower bound "if it stays under that, as zero does. A constant at or above it would pass; CI17k … catches that" | **Yes.** In its paragraph, "pass" means the lower bound, and that is right. The test plan's new edge case that goes with it overstates (R2-N1) |
| **2,** the AC1 logs don't show 478,130 | Story `:98`: "The suite doesn't print the count on a pass. The rule is deterministic, and the call alone counted 478,130 on idle performance cores (`cost-runs.log`), and again on busy efficiency cores in Review round 1's runs." Test plan `:49`: the idle log "was overwritten by the busy run after it, which used the same name", and points to `real-nostop.log` | **Yes.** `cost-runs.log` has one `"searchEntries":478130`, and my `ecore-call.log` has three. `ac1-ecore-busy-1.log` has none. `run-mutants.sh` writes `mutant-$mode.log` whatever the cores, so the overwrite account fits the script. `real-nostop.log` is the idle stop-removed run on the committed code |
| **3,** "31 of 31" | ADR 0005 `:156`: "32 of 32, with Amendment 1's CI17k" | **Yes** |
| **4,** the red run's commit | Test plan `:78`: "on the ADR commit `8b375a4e6` … (after the branch was rebased onto `staging`, that commit is `f13751161`, with the same `src/` and `test/`)" | **Yes.** `8b375a4e6` is the pre-rebase ADR commit (`adr: 0005 …`), and `git diff 8b375a4e6 f13751161 -- src test` is empty |
| **5,** "A fan-out of 10,000 sets" | ADR 0001 `:261`: the bracket now reads "[Amendment 3: CI17g, whose fan-out is 20,000 sets, now pins that stop …]" | **Yes.** CI17g builds SA over 20,000 sets (`concept-integration.test.js:2077`). The old sentence stands, annotated, as Decision 3 does for the rest of Amendment 1 |

### Quality gates

- [x] **`bash scripts/harness-lint.sh`** at `196258ef6`: `harness-lint: clean (0 violations)`. The round-1 L1 cleared once the story was set to Done (story `:3`).
- [x] **One mutant,** to test the new edge case (R2-N1): the `+= 1` dropped, and `searchEntries = 2000000` written once at the end. It ran in the same scratch copy, through the safe wrapper, with `safebin:` 0. Result: 30 passed, 2 failed. CI17g says "the searches ran past their budget: they had added 2,000,000 search entries, past 1,004,000 … when the child stopped the read there", and CI17k counted 2,000,000 and 2,000,000. The copy's rule was restored to HEAD's afterwards.

### Findings (round 2)

#### Blocking
None.

#### Non-blocking

1. **R2-N1 — The new edge case covers too many constants.** `engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.test-plan.md:35` says: "A constant count at or above 220,011: CI17g's bounds pass, so CI17g alone can't tell it from a real count."
   - That is true only up to 1,004,000. Above that, the child's setter throws on the single write, and CI17g fails with "ran past their budget" (my 2,000,000 mutant, above).
   - Optional: "A constant count from 220,011 to 1,004,000".

#### Harness friction
1. None.

### Verdict (round 2)
**PASS**

All five round-1 findings are fixed, and each fix's new claims check out. One new wording slip came in: the test plan's edge case covers constants above the upper bound, which CI17g in fact fails. It is non-blocking. No code changed, and harness-lint is clean. AC5 still waits on the pull request's own CI run.

**After round 2 (main session):** R2-N1 was fixed in the commit that records this section, with the wording above: the test plan's edge case now reads "A constant count from 220,011 to 1,004,000", and notes that a constant above that fails CI17g. Nothing else changed.
