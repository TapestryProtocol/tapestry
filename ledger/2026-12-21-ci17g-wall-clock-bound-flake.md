# CI17g, a 1 s bound on one call in concept-integration's suite, failed CI at 1,236 ms on a markdown-only pull request: the bound was set on this Mac, and CI runs the call 3.5 to 5 times slower

**Id:** 2026-12-21-ci17g-wall-clock-bound-flake
**Type:** bug
**Opened:** 2026-12-21 (PR #539's CI run 50706614825; the side session fixing it, story test-suite-hermeticity #7)
**Status:** DONE
**Done:** 2026-12-21. Fixed at its root in story `test-suite-hermeticity` #7 (ADR `test-suite-hermeticity/0005`), PR into staging #545.
- **The fix:** `integrationLines` takes a test-only `counts` in its second argument, and counts each entry any search adds to its heap. The operation never passes it. CI17g reads that count and no time. It holds the count between 20,001 for each line that keeps a route and the budget plus 2 for each line, 1,004,000. Its child stops the read once the count passes 1,004,000.
- **What it reads:** 478,130 as built. With the stop inside a search's expansion removed, the child stops the read at 1,004,001, on idle performance cores and on busy efficiency cores alike.
- **The tests:** CI17g passed on this Mac's efficiency cores with all eight busy, three runs of three, where the call took 1,043 to 1,483 ms before. CI17k counts by hand on CI17d's graph.

**What was seen.** `test/operations/graph/concept-integration.test.js` CI17g failed `stack-free-part (4)` of CI run 50706614825 (job 156467458763), with "took 1236 ms" against its 1 s bound. It was PR #539's run, which changes only a story file and a ledger file. Every other test passed: 2,035 passed and 1 failed in part 4, and parts 1, 2, 3, 5 and 6 were green. CI17g came from story `tapestry-explorer-concept-headers-only` #1, review round 4, under ADR `tapestry-explorer-concept-headers-only/0001` Amendment 1, which says it "pins the stop inside a search's expansion". Its comment gives the r5 prototype's time on this Mac, 159 to 177 ms. Per OPERATIONS.md §15 the run was not run again.

**The cause: the bound has no margin on CI.** It is not the change, and not the 256 MB heap.
- **The same part, the same neighbours.** Part 4 passed in runs 50697878951, 50701294596 and 50704168447. In all four runs the suite ran 4 at a time on 4 CPUs, beside the same three suites: `tapestry-explorer-relationships-change`, `tapestry-explorer-fields` and `operations/graph/list-nodes`. The failing run's runner had the same CPU model as two of the passing ones (AMD EPYC 9V74). It ran concept-integration's suite in 43.8 s, against 30.4, 36.2 and 32.0 s, and each of the three neighbours 1.2 to 1.4 times slower too. So that runner was slower all round.
- **CI runs this suite 3.5 to 5 times slower than this Mac.** On this Mac (M3 Ultra, Node 22.23.1, as CI's Node 22), the suite alone takes 8.6 s. That makes CI 3.5 to 4.2 times slower in the passing runs, and 5.1 times in the failing one.
- **CI17g's call takes about 245 ms here.** The suite times `integrationLines` alone, in a child process with a 256 MB heap, so process start and parsing are not counted. The call takes 243 to 255 ms under Node 22 and 225 to 243 ms under Node 24. It takes 221 to 238 ms with a 2 GB heap, so the heap's size makes no difference.
- **So CI17g runs at about 860 to 1,030 ms on an ordinary CI run.** That is 245 ms times 3.5 to 4.2: already at its bound. The failing run's 5.1 times gives about 1,250 ms, against 1,236 measured.
- **Why CI is slower here than its CPU alone explains.**
  - **V8's background threads lose their spare CPUs.** The call's CPU time is about 1.8 times its wall time, because V8's background threads (concurrent marking, parallel scavenges, the optimizing compiler) work beside it. With them off (`--single-threaded`) the call takes 340 to 350 ms; with all 28 of this Mac's cores busy, 307 to 339 ms. On a 4-CPU runner running 4 suites at once they have no spare CPU.
  - **GC pauses are small:** about 25 ms of the call.
  - **The reproduction.** On this Mac's efficiency cores the call takes 831 to 1,002 ms alone, 931 to 1,027 ms beside three busy loops, and 1,043 to 1,483 ms with all eight of them busy. That last range covers CI's 1,236 ms. The suite run three times on the efficiency cores alone still passed.
- **Why one run took 7 times the prototype's time.** 1,236 ms is about 7.3 times 170 ms, which is two factors multiplied:
  - the code as shipped takes about 245 ms here, against the prototype's 159 to 177 ms;
  - that CI run was 5.1 times slower than this Mac: a slower CPU, shared by 4 suites at once, with V8's background threads starved, on a runner 1.3 times slower than the other three runs'.
- **The answer cannot show what CI17g pins; only the work can.** A copy of the rule with the stop inside a search's expansion removed gives the same answer: 11 lines keep 25 routes, 1,989 keep none, and every count is exact. Only the work differs. The search entries added go from 478,130 to 40,002,550, and the call took 5.6 to 7.3 s here (the test's own comment). Wall-clock time was the test's stand-in for that work.
- **The suite's other time bounds keep their margin.** CI17h's call takes 33 ms idle and about 200 ms on fully busy efficiency cores, about a fifth of its 1 s bound. ADR 0001 measured the other timed checks at 4 to 79 ms.

**Fix shape.** Story `test-suite-hermeticity` #7 makes CI17g's verdict independent of the runner. It still fails when a search runs past its part, and it changes no other check's bound. The fix is never a retry, and never a move out of the gate.

**Pointer:** `engineering-team/stories/test-suite-hermeticity/7-ci17g-fails-on-the-work-not-the-runner.md`. The measurements, scripts and CI logs are in the worktree's `tmp/ci17g/`, to be copied to the main checkout's `tmp/ci17g/`.

**Seen again, 2026-12-21 (TapestryProtocol/tapestry#546).** CI17g failed `stack-free-part (4)` of run 50722226030 (job 156516883768) at 1,139 ms, the only failure in that part. That run predates the fix. #546's head, `2851ebc66`, merged `staging` before #545 landed at 03:37 UTC, so the run had the old wall-clock check. #546 merged at 03:54 UTC as `5a3e8f4e6`, which carries the fix. The occurrence was first filed as a new row, `2026-12-21-concept-integration-ci17g-timing-flake`, which is closed as a duplicate of this one.
