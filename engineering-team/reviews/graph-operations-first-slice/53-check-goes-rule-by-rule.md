# Review: Story 53 — `rules check` goes rule by rule

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-03
**Diff:** `git diff 7bd66b14e..298aa180c`. The commits after it hold the findings' fixes.

## Quality gates

- [ ] `npm test`: not run here. The machine runs other Tapestry instances. The pull request's CI runs it.
- [x] The reviewer read the diff, and profiled the scans' reads on a database of its own.

Run by the builder, on the fixed code: every file under `test/operations/`, 126 of 126, 1,680 passed, 0 failed, 20 skipped. Before the story, at `7bd66b14e`: 123 of 123, 1,653 passed, 0 failed, 20 skipped. Nine suites outside `test/operations/` whose names hold rule, firmware or seed: all passing. `scripts/harness-lint.sh`: clean.

## Spec and ADR adherence

- [x] AC1 to AC10 are met, with AC1's wording corrected (finding 7).
- [x] The ids of rules 11 and 12 are what they were.
- [x] `docs/GRAPH_RULES.md` and the firmware's files don't change.

## Findings

### Blocking

None.

### Non-blocking (fixed after `298aa180c`)

1. Rule 11's scan still listed a property that has a key and lacks the label `TapestryNode`, which its judging reads now skip. The node was counted in `judged` and got no finding. Two writers can leave such a node. All four of the scan's reads now ask for the label, so the node is neither listed nor counted. ADR 0053 Decision 8 names the writers. Test BR13.
2. A check of a concept listed the whole concept again for each 500 items. The walk now lists a concept's or a node's items once for a rule in a call, and cuts them in memory. On the builder's large concept, 6 calls went from 66 seconds to 11. Test BR14.
3. ADR 0053 said a call's work is bounded. Each read of rule 12's graph scan grows with the graph. The Consequences now say so, and ledger row `2026-12-03-rule-12-scan-walks-every-element` holds a cheaper read. The read itself is left: the answers on the pull request asked that what rule 12 reads stay.
4. No test used a cursor with the same rules named in another order, and none pinned the install's count of judged against a node no rule could judge. BR9 and SR4 now do.
5. `rules repair` had no test for an id of the second form, and it narrowed a whole rule's items to one subject. A whole rule is now given every item. Test BR16.
6. Two findings of one subject with one id went through, though a place in the walk is a subject and an id. They are now the rule's error. Rule 11 kept an empty key. A read's condition now leaves out an empty key, so a read can't come back short before the rule's end. Test BR15.
7. A comment in `_rules.js` said nothing had timed the limits. AC1 said a call stops when the page holds `limit` findings, where the code goes on to the next finding that doesn't fit. ADRs 0037, 0045, 0047 and 0050 had no line pointing at 0053. All are corrected.

### Left

1. Rule 12's graph scan, as finding 3 says.
2. SR4 calls `judgeNodes` with made-up rules. No test installs a firmware that holds a node no rule can judge, since every firmware node is judged by some rule.
3. The time limit was measured on a database before these fixes, and not again after them.
4. Nothing was run through HTTP or the CLI against a real database. The fakes cover those paths.
5. No graph near a million nodes was tried, and no server under load.

### Harness friction

1. none

## Verdict

**PASS WITH FIXES**

## On PASS

- [x] Story `**Status:**` flipped to `Done`, the fixes above being made. They haven't been read by a second reviewer, and the pull request's CI is still to come.
