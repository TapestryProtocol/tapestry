# Story 102: link-set allows a loop in a class thread

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. The old rule 5, `class-thread-acyclic`, isn't one of them. It said no set is below itself. `graph link-set` still runs it as a guard and refuses `cycle`, so it refuses a link the fifteen allow: a set under one of its own subsets.

The firmware specification's engine was run over that link in fourteen shapes (ADR 0102, Context 3). It finds no rule broken by a loop that a superset reaches. It reads a loop as every set on it being below every other, so each holds the others' elements.

No reader of a class thread hangs on a loop: each was read, and each keeps a visited set, has a bound, or walks paths that use a link once. What a loop costs was measured on Neo4j 5.26. One loop costs what a chain costs. Several sets each under several of the others cost a minute or more on the few statements Neo4j can't prune, and this story rewrites the four of those it may change.

Story 101 left one thing for this story to close first. Two sets under each other, each also under a superset: two `graph unlink-set` calls at once, one for each set's link to the superset, can both go through and leave the pair under nothing (ADR 0101 Decision 22).

## User-facing description

An agent or an owner can put a set under one of its own subsets with `graph link-set`. The answer says a loop was closed and names the sets on it. From then on every read counts each set and each element once, and each set on the loop holds what the others hold. `graph unlink-set` with the same set and parent takes the loop out again.

One loop stays refused: one through the superset of a firmware concept that the old install prunes, because a firmware reinstall would then delete what sits directly under that superset.

## Acceptance criteria

- [x] **AC1: link-set runs no rule.** Its definition declares no guard, `cycle` isn't among its refusals, and no refusal it gives carries `rule`. `src/operations/rules/class-thread-acyclic.js` isn't changed.
- [x] **AC2: A loop is linked.** `graph link-set` answers `linked` for a set under itself, a set under its direct subset, a set under a subset two or more sets down, a concept's superset under one of its own sets, and two concepts' supersets under each other. Each link is in the graph afterwards.
- [x] **AC3: The answer names the loop.** The result has `loop`: null when the link closed none and on `already-linked`; otherwise `length` and `sets`, the shortest chain from `set` down to `parent`, at most twelve named. A set under itself answers length 1 and itself.
- [x] **AC4: The note.** When a loop closed, `note` says so, says each set on it now holds the others' elements, and names `graph unlink-set` with the same `set` and `parent`: as what takes the link out again, or, when no superset reached `set` before the link, as refused until `set` is under another parent, with `graph link-set` as the way on. `note` is null only when the link brought no concepts and closed no loop.
- [x] **AC5: `concepts`.** A loop inside one concept brings no concepts. A loop of two concepts' supersets names the concept the nodes below `set` weren't in.
- [x] **AC6: The other refusals hold.** `unknown-node`, `not-a-set`, `not-a-parent`, `unreached-parent` and the `already-linked` repeat answer as after story 101, in the same order, for a pair that would close a loop too.
- [x] **AC7: A loop through a pruned firmware superset is refused.** A link that puts the superset of a firmware concept whose folder has a `manifest.json` below itself is refused `firmware-prunes` (409), and nothing is written. The words name the superset. The same loop through a firmware concept without a manifest, and a loop below such a superset that doesn't pass through it, are linked.
- [x] **AC8: The reach says its path.** `S.reachedBySuperset` answers `path`: empty for a superset and for a node directly under one, the keys between otherwise, null when nothing reaches the node. The same graph gives the same path.
- [x] **AC9: unlink-set locks the path it relies on.** When a set is still reached after its delete, unlink-set locks each node of the path, in tapestryKey order, and reads the reach again before it answers. A set directly under a superset takes no lock and no read beyond story 101's.
- [x] **AC10: The two unlink-sets.** With two sets under each other and each under a superset, an unlink-set of one set's link to the superset, run while the other set's link to the superset is taken out by another write, is refused `not-empty` and writes nothing. Run on Neo4j by hand, the two calls at once leave the loop under one superset, and one caller is refused.
- [x] **AC11: Undoing a loop.** `graph unlink-set` with the `set` and `parent` that closed a loop answers `unlinked`, `reached: true`. The loop's other link is refused `not-empty` and names the set that would be left holding. A set under itself is unlinked from itself.
- [x] **AC12: The sweep.** One suite makes loops with `graph link-set` and calls every operation in ADR 0102 Decision 13's table over them. Each call returns the answer the test plan names for it. The suite fails, and names the call in flight, when one doesn't return inside the plan's time bound.
- [x] **AC13: No reader is left out.** A test reads the source and fails when a file that walks a class thread isn't on the sweep's list, when a listed file's count of variable-length class-thread paths changes, or when an operation on that list has no call in the sweep. Its header says what it can't see.
- [x] **AC14: Four statements keep each node once.** `M.reaches`, `reachedBy` in `_walk.js`, `graph search`'s concept test and the enumeration reads' test give the rows they gave before, on every existing test. The ADR's Measured section records each one's operator and database hits on Neo4j 5.26, on a ring of 50 sets and on six sets each under the other five.
- [x] **AC15: `rules check-brain` on a loop.** It names no set of a loop a superset reaches. For two sets under each other that no superset reaches, it names R6 on each. After a loop of two concepts, `word-types-hold-concept-keys` names each element whose wordTypes lack the other concept's key.
- [x] **AC16: The words.** link-set's description, the catalog's `link-set` and `unlink-set` rows and the CLI skill say a set may go under its own subset, what `loop` says and how to undo it. None says link-set refuses a cycle. No new text names a task id or a person.
- [x] **AC17: What isn't touched.** The diff changes nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, and neither `docs/GRAPH_RULES.md` nor `src/operations/catalog/lifecycle/_seed.js`. `test/operations/rules/class-thread-acyclic.test.js` passes unchanged.
- [x] **AC18: The earlier ADRs.** ADR 0028, 0072 and 0101 each gain an Amendment section that points to ADR 0102.

## Out of scope

- The old install's prune, and any change to the folders AC17 names.
- The `EXISTS` reads of `rules check-brain` and of the old `word-types-hold-concept-keys`, which stay slow on a dense loop (ADR 0102 Decision 15).
- R10 and the link from word's superset to each concept's: story 104.
- The old routes, `import nostr` and the class-thread pull as writers of loops.
- `rules list-rules` and the rulebook's entry for rule 5, which go on describing the guard.
- The derive step's cached JSON.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0102-link-set-allows-a-loop.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md` (Decisions 3, 6, 8 and 9, Amendment 2); ADR `engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md` (Question 4); ADR `engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md` (Decisions 2, 4, 11 and 22); story 101

## Notes

Where the build parted from the test plan, and why. Each is the smallest change that kept the planned check.

- **LP8.** The seed already links Adrift A under Adrift B, so the case that would close a loop under no superset is Adrift A under itself. Its repeat check reads the first two transactions that lock Ring B, since the harness logs more of them than the plan counted: the first makes one MERGE and the second none.
- **LP13** adds `lp13-over`: Over, a set over json-data-type's superset, linked under one of that superset's sets. The loop passes through a superset above `parent` that isn't `set`. In each of the plan's cases the superset was `set` itself, so a `firmwareLoops` that checked only `set` passed them all.
- **LS8 to LS10** each run on a harness run of their own, since one run installs one graph fake. LS31's count of link-set's statements is 25.
- **SW15.** delete-set doesn't count a set's link to itself as something it holds, since that link goes with the set. Self is refused `not-empty` for Felix, its element, and an empty set under itself is deleted; ADR 0102 Decision 13's table said "for itself" until the review, and now says this. delete-set is unchanged. Ring A's refusal is checked by its code only: by then sw11 has put Nemo in it.
- **SW16 and SW19.** A node the seed builder makes has no `created_at`, which `graph delete-concept` and `rules check-brain` both read as a placeholder. The sweep's copy of the seed gives each NostrEvent node one.
- **SW19.** The plan expects R1 and R10 on Stray. R10 isn't built, and check-brain names it `not-built` in `notRun`; the test checks R1 on Stray and that line.
- **SW18** finds the call's DELETE as the last one in the log and checks that no lock follows it before the commit.
- **SW21 to SW23.** Export's scope, the class-thread pull and the derive step aren't served by the harness, so each runs in a child process over the same graph, with the network, the driver and the event sync stubbed, and the derive step's judge given as an object with `check`.
- **SW24** lists `_concepts.js` and `lifecycle/_seed.js` with no operation: each matches the source pattern in a sentence of text, and neither walks a thread for an operation in the sweep.
- **The seed.** Each concept superset in `loopGraph` is now an element of firmware's superset concept and of firmware's set concept, as firmware's install makes it, so R5 and R9 find nothing on them. Since the review it also has Lower, between Mid and Low, and Top, Mid, Lower and Low have fixed tapestryKeys, so cat has thirteen sets and the lock order LP22 and LP15 read is neither Low's path nor its reverse. The sweep's copy adds firmware's JSON schema for the set concept, which `graph create-set`'s guard reads (SW26), and the graph-rule concept with its twelve rules in two sets on a loop, which the installed firmware's reader reads with F3 before `rules list-rules` answers (SW27). F3 came with story 111, after this story's review, and is F1's statement with one more column, so it is kept as F1 is; SW24 counts two paths in `src/lib/installedFirmware.js`.
- **The fakes.** `test/helpers/cypherEngine.js` and `pathCypherFake.js` read an `EXISTS { MATCH … WITH [DISTINCT] … }`, which ADR 0102's Implementation notes left unchecked. `graphFake.js`'s `meanwhile` takes an `after`, so another write can land after this transaction's own delete.
- **HM19.** The skill's paragraph names `loop` and `graph unlink-set`, so `help-matches-answers` has a row for each. It says "with the same set and parent" in plain words, since a backticked flag would need a row of its own.
- **unlink-set's reads and locks** for a set 1, 5 and 15 levels below its superset were counted at the write path's transaction on Neo4j, during the trial, where the plan said the harness's spy. The figures are in ADR 0102's Measured.
- **Tests first.** The code was written before the tests were committed. Each new and changed suite was then run against the design commit, `4d752f77b`, in a separate worktree: loops 23 of 25 failed, the sweep 24 of 24, link-set 8, sets-agent-through-cli 1, sets-reached 1 and help-matches-answers 2, each for the old cycle refusal, the missing `loop` or `path`, or the missing words. LP20 and LP23 hold before and after.
