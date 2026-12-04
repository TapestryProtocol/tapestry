# Review: Story 54 — `rules check` runs rules 2, 3, 4 and 5

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-04
**Diff:** `git diff origin/staging...b1343a506`. The commits after it hold the findings' fixes.

## Quality gates

- [ ] `npm test`: not run here. The machine runs other Tapestry instances. The pull request's CI runs it.
- [x] The reviewer read the diff, ran the rules over the fake graph, and tried 62 mutations on a worktree of its own. It started no database: the builder's proofs on a throwaway Neo4j 5.26 are in the pull request.

Run by the reviewer at `b1343a506`: every file under `test/operations/`, 128 of 128, 1,702 passed, 0 failed, 20 skipped. Run by the builder on the fixed code, at `5aff5727c`: 128 of 128, 1,708 passed, 0 failed, 20 skipped. Before the story, at `2dac868c1`: 127 of 127, 1,686 passed, 0 failed, 20 skipped. `scripts/harness-lint.sh`: clean.

## Spec and ADR adherence

- [x] AC1 to AC10 are met, with AC3's order and AC5's reach corrected (findings 1 and 2 below).
- [x] Each guard refuses what it refused: no guard's suite changed, and all pass.
- [x] The seven suites changed with the behaviour (CK5, RP13, CR1, WC6, LR2, LR3, SC1) each needed the change, and none proves less than it did.
- [x] `docs/GRAPH_RULES.md` and the firmware's files don't change. `install.js` doesn't change, so ST33's digest stands.

## Findings

### Blocking (fixed after `b1343a506`)

1. A check over a set that is under itself answered 500. Rule 5's scan over a node listed the link from the node to itself twice, once among its parents and once among its sets, and the walk refuses a subject named twice. `rules repair` by rule and scope answered the finding twice. The scan now reads the links into the node and out of it in two reads and lists each link once. Test QR16.

### Non-blocking (fixed after `b1343a506`)

1. The ceiling of 20,000 held for a whole rule's scan of the graph only. Rule 5's scan of a concept read every link under its superset. Its reads over a concept and over a node now stop at 20,001, and past 20,000 it lists one item, as over the graph. Rule 4 over a concept or a node lists one header at most. ADR 0054 Decision 9 says so. Test QR17.
2. Rule 4 named the other holders in the order the database read them, where AC3 and Decision 7 say by key. They are now sorted by tapestryKey, in `concepts` and in the message. Test QR20.
3. Rule 3's check held its own copy of the guard's four tests of a mark, and rule 2's its own copy of "reserved, then declared", against design D3. Each rule now has one function for the verdict, `verdictOf`, which its guard and its check both call. The guard suites pass unchanged.
4. A mark on a concept whose header has no key was reported as `mark-without-field`, with a way on that didn't fit. It now gets the guard's verdict, `unknown-field`, with a way on that names the missing key. Test QR19.
5. Ten mutations no suite caught now have tests: the ceiling at exactly 20,000, and rule 4's item past it judged for nothing else (QR17); a type that reaches a node or a concept only by an incoming link, and a type no link uses (QR18); a marked node that isn't a property (QR19); a loop of three found from one of its nodes, which needs the walk above to go past one level (QR16); `details` that isn't an object, and rule 4's holders read out of order (QR20); and the install's `judged` when two nodes list one link (SR5). Each test was seen to fail with its mutation applied.
6. Story 54 named Decision 8 for `complete`, which is Decision 11. The test plan's QR4 ran two cases together. ADR 0054 Decision 7 named `ownConcepts` for a scan that has its own read. All are corrected, and ADR 0054 Amendment 2 lists the corrections.
7. Nits fixed: `ceilingOf` counts the rows before it leaves out a row with no key; the schema and the description say an example's end with no tapestryKey is null; rule 3's check finds a node's marks in a map built once; `_seed.js` says what the install's findings are about; rules 2 and 5 say in their code how a guard's item keeps its shape.

### Left

1. `quoted()` doubles a backtick in a type's name and doesn't treat the text ```, which Neo4j 5 may read as one. No route makes such a type. Tried on 5.26 after the review, with eight names made from a parameter that hold three or more backticks, at either end or inside. Over the graph and over a node, rule 2 gave each a finding whose count and two examples are the type's own, and whose id reads back to the name. A CREATE quoted as `quoted()` quotes made no new type. `quoted()` stays as it is.
2. A check's item is told from a guard's by the fields it lacks (ADR 0054 Decision 4). A guard that passed rule 2 an item with no ends, or rule 5 two links not yet made, would be judged as a check. No caller does, and the code now says so.
3. `rules repair` says nothing of items a rule didn't judge, the ceiling's included, as it says nothing of rule 12's.
4. Rule 5's message as a check's finding keeps the guard's words ("or choose another parent."). The guard and the check share one finding, and the guard's refusal text stays as it was.
5. Rule 5's scan leaves out the design's `NOT p:GraphChange`. Its condition already asks for a set or a superset with an address, which a change entry never is.
6. The builder proved the fix for rule 2's order (ADR 0054 Amendment 1) on the fake graph, and didn't run it again on Neo4j. The reads that the review's fixes changed, rule 5's over a concept and over a node, ran on Neo4j 5.26 after the review: each found a set under itself once and loops of two and of three, and each held the ceiling at 20,000 and 20,001.
7. Nothing was run through HTTP or the CLI against a real database. The fakes cover those paths.

### Follow-up

1. The second round on Neo4j measured the risk ADR 0054's Consequences name for rule 5's scan over a concept, a thread with many paths to one set. The walk is planned as `VarLengthExpand(All)`, which makes a row for each path. On a thread of diamonds 22 levels high (86 links), one read took 12.8 s. `WITH DISTINCT` after the walk took that read to 81 ms, and gave the same rows wherever the two were compared. Rules 2, 6 and 12 and `_concepts.js` walk the thread the same way, and rule 12's read stays as built at David's decision (the answers on pull request #248). So the change is a later story's: one change for every such walk.

### Harness friction

1. none

## Verdict

**PASS WITH FIXES**

## On PASS

- [x] Story `**Status:**` flipped to `Done`, the fixes above being made. They haven't been read by a second reviewer, and the pull request's CI is still to come.
