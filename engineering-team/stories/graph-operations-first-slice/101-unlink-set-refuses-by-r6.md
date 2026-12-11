# Story 101: unlink-set refuses by R6, and set-has-a-parent leaves rules check

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. `rules check-brain` judges a graph by them. The write guards inside the graph operations still enforce five rules of the old rulebook that the fifteen dropped. This story takes out the first, `set-has-a-parent`, the old rule 6.

The old rule asks that every set be directly under a superset or a set, so `graph unlink-set` refuses a set's last parent whatever the set holds (`last-parent`), and `rules check` lists every set with no parent as a violation. The fifteen ask less. R6 says every `HAS_ELEMENT` and `IS_A_SUPERSET_OF` link starts at a set, and a set is a superset or a node below one. A node with no parent that holds nothing breaks none of them: the firmware specification's engine answers no rule broken for it, and R6 once it holds an element or a subset (ADR 0101, Context 3).

So an empty set can't be moved by taking it out and linking it elsewhere, and `rules check` flags what the firmware allows. Once an empty set may stand under no parent, the writes that put something under a set have to refuse one no superset reaches, or those writes break R6 in its place. The owner ruled on 2026-12-10 that unlink-set's refusal code becomes `not-empty`, that the writes refuse a parent no superset reaches, and that `rules check` names a dropped rule as `retired`.

ADR 0101 raised five more points, and the owner ruled on each the same day, as proposed: create-element and add-to-concept refuse such a set already and gain only a lock, `rules repair` retires the rule in this story too, unlink-set's answer says whether the set is still reached, another author's element counts as held, and the race of two unlink-sets on one loop is story 102's to close.

The rule's file, the rulebook and the install's own list of rules stay as they are: the owner ruled that they change with the task that rewrites the rulebook.

## User-facing description

As an agent or the owner, I want `graph unlink-set` to refuse only a removal that would leave elements or sets under a node no superset reaches, and `rules check` to stop listing sets with no parent, so that the operations hold me to the rules the firmware states and to no others.

## Acceptance criteria

- [x] **AC1: Reached.** A node is reached when an `IS_THE_CONCEPT_FOR` link ends at it or at a node above it by `IS_A_SUPERSET_OF` links, however many. `_sets.js` has one read for it, `reachedBySuperset`, which walks up a level at a time with a visited set and reads no label. A loop cut off from every superset is unreached, and the walk over it ends (ADR 0101 Decisions 1 and 2).
- [x] **AC2: unlink-set takes out an empty set's last parent.** The call answers `unlinked` with `reached: false` and its change entry. The node stays, with its labels, its address and its place in the set concept. `graph link-set` then puts it under a parent, and `graph delete-set` deletes it.
- [x] **AC3: unlink-set refuses when the set would hold something unreached.** After the removal, when no superset reaches the set and at least one `HAS_ELEMENT` or `IS_A_SUPERSET_OF` link starts at it, whoever wrote the node at its end, the call is refused `not-empty` (409) and nothing changes. The refusal names the set, the parent it stays under, how many elements and sets it holds and the first five, and the way on. It carries no `rule`. This covers a set with an element, a set with a subset, a set under itself, a set whose other parent is on a loop nothing else reaches, and a set whose other parent is an element or a card set under nothing.
- [x] **AC4: unlink-set allows what stays reached.** A set that keeps another path up to a superset is taken out whatever it holds: under a second parent, through a loop that a superset still reaches, and fourteen sets down. A concept's superset is taken out from under its last parent as today.
- [x] **AC5: One judging, after the delete.** unlink-set declares no guard and names no rule. It judges once, after its delete, in the same transaction and under the set's lock, and a refusal rolls the delete back. A removal that another write turned into the last one while this call waited for the lock is refused the same way. `last-parent` is no longer one of its refusals.
- [x] **AC6: The answer says `reached`.** unlink-set's result declares `reached`, a boolean, required, on both outcomes. A repeat of the call that left a set unreached answers `already-unlinked` with `reached: false`.
- [x] **AC7: create-set and link-set refuse a parent no superset reaches.** Each is refused `unreached-parent` (409), naming the parent and the way on, and nothing changes. A repeat of a call made before the parent lost its place answers `already-exists` or `already-linked` as today. link-set takes an unreached node as `set`.
- [x] **AC8: create-element, add-to-concept and move-element still refuse one.** A `set`, or a `to`, that no superset reaches is refused as today: `not-in-class-thread` by the first two, `different-concepts` by move-element. Their refusals and their words don't change.
- [x] **AC9: The locks.** link-set locks its `parent` before it reads. create-element and add-to-concept lock `set`, when one is given and isn't the concept's superset, after the locks they take today and before they read where the element goes. move-element locks `to` after the node. An unlink-set that took the set's last parent while one of these waited for that lock is seen by it: the write is refused. None of the six set writes (create-set, link-set, unlink-set, create-element, add-to-concept, move-element) leaves anything under an unreached node. `import nostr` records a letter's claims whatever reaches the node, and this story leaves it so (ADR 0101 Context 7 and Consequences).
- [x] **AC10: `rules check` no longer runs `set-has-a-parent`.** With no `rules`, it runs `property-has-one-parent` and `word-types-hold-concept-keys`. `notRun` names `set-has-a-parent`, number 6, with `why: 'retired'`, on every call and every page. A call that names it in `rules` is refused `not-checkable`, with words that say the firmware's rules dropped it and name `rules check-brain`. A parentless set is no violation in any scope.
- [x] **AC11: `rules repair` and `rules list-rules`.** `rules repair` refuses `rule: 'set-has-a-parent'`, and a violation id of that rule, `not-checkable`. `rules list-rules` answers `checked: false` for it.
- [x] **AC12: One list.** The retired rules are named in one place, `RETIRED` in `catalog/rules/_rules.js`. Adding a second rule's name to it is all that retires that rule from `rules check`, `rules repair` and `checked`.
- [x] **AC13: The install is as it was.** `_rules.js`'s `rulesNamed` answers the same rules, or the same refusal code, as today for every argument. One sentence of one refusal changes: `not-checkable` for a rule with no scan lists the rules a check runs, less the retired ones (ADR 0101 Decision 13). `lifecycle seed-firmware` runs its three rules, `set-has-a-parent` among them, and answers them in `rulesCheck.rules`. No suite under `test/operations/lifecycle/` changes.
- [x] **AC14: The words reach agents.** unlink-set's description says what it refuses and why, and what `reached: false` means, and names neither the old rule nor `last-parent`. link-set's and create-set's say a parent must be reached. `rules check`'s says it runs two rules, counts the ten it doesn't by reason, and says what `retired` means. `rules repair`'s no longer speaks of `set-has-a-parent`'s violations. `why`'s declared values are five. The catalog's rows for unlink-set, link-set, create-set, check and repair say the same. No text added or changed names a task id or a person.
- [x] **AC15: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `test/operations/rules/set-has-a-parent.test.js`, which tests the rule's file, passes untouched. `rules check-brain` answers as before. The reviewer holds this on the story's diff; no suite does, since a test of a branch's diff fails the later story that may change those paths.
- [x] **AC16: The cases are the engine's.** Each allowed and each refused case in the test plan cites the engine's answer for the graph the call would leave, as ADR 0101's Context 3 records it, and `rules check-brain`'s R6 over that graph agrees.
- [x] **AC17: Earlier ADRs are amended.** Once ADR 0101 is accepted, ADRs 0027, 0028, 0050 and 0053 each have an Amendment section that points to it and says what it replaces. Their text above the amendment is unchanged.
- [x] **AC18: Measured.** ADR 0101's Measured holds the reads unlink-set makes for a set 1, 5 and 15 levels below its superset and for one on a loop of 50 sets nothing reaches, counted in the suites' harness.

## Out of scope

- The rule's file, its rulebook entry, its firmware element and the install's list of rules, which the task that rewrites the rulebook changes. Until then `rules list-rules` still shows rule 6 as refusing with `last-parent`, and the install still runs it. The owner accepted both stopgaps (ADR 0101 Decision 23).
- link-set allowing a loop, and the race two unlink-sets on one loop can run (story 102, by the owner's ruling; ADR 0101 Decision 22).
- R10 and unlink-set of a concept's superset from under word's (story 104).
- `property-has-one-parent` in `rules check` and `rules repair` (story 106).
- Mending a set an old route left under no parent with elements in it. `graph link-set` with it as `set` does that today.
- Any change to `rules check-brain`.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md` (Decisions 4 and 9, Amendments 2 and 3); ADR `engineering-team/decisions/graph-operations-first-slice/0027-create-set.md` (Decisions 4 and 5); ADR `engineering-team/decisions/graph-operations-first-slice/0050-check-says-which-rules-it-didnt-run.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0053-check-goes-rule-by-rule.md` (Decisions 6 and 7); ADR `engineering-team/decisions/graph-operations-first-slice/0061-check-brain-runs-r3-r5-r6.md`

## Notes

Where the build parted from the test plan, and why. Each is the smallest change that kept the planned check.

- **One graph per harness run.** A harness run installs one fake graph, so `sets-reached.test.js` gives each state file its own run: the main file, RS6's, RS5's, RS20's spied file, each race of RS13 and RS21, and the other writes each race waits on.
- **RS5 runs on the Cypher engine.** `graph delete-set` reads an undirected relationship the path fake can't run, so RS5's file sets `engine: 'cypher'`.
- **The seed.** `reachGraph()` installs the `concept-header` concept beside the plan's four, since delete-set refuses `not-installed` without it. Its `set` concept has no JSON schema, so before the build RS16's create-set under Strays was refused `no-schema`; after it, `unreached-parent` comes first. `Kittens` gets a HAS_ELEMENT to the change entry `G`, which RS2 needs to show a change entry isn't counted.
- **RS20 reads one spied file.** The plan's five writes run in one harness run, in order, and the test matches the i-th locking transaction to the i-th write. add-to-concept's six locks are compared as the first six of its `copies` writes, since its mark copies, a write of the same shape, come later.
- **RS12's reach read.** The plan found it as the first read of IS_THE_CONCEPT_FOR. `requireEnds` and the firmware-link check read that type before the DELETE, so the test finds the reach as the first read of IS_THE_CONCEPT_FOR and IS_A_SUPERSET_OF together.
- **`holdsOf`'s answer** is `{ elements: { count, first }, sets: { count, first } }`, `first` the first five `{ tapestryKey, name }` by tapestryKey. `count` is of distinct nodes, so a node two copies of one link run to counts once; REACH seeds a second copy of Holders' link to Tom, and RS2 and RS7 count one element.
- **`reachedBySuperset` answers `{ reached }`.** It answered the superset the walk met too, until the review found that no operation read it (ADR 0101 Decision 2).
- **RS25** runs `holdsOf` over the Cypher engine in a child of its own, with a firmware that names the element link `HOLDS`, since the reader has to load that firmware fresh.
- **`rulesNamed`'s sentence.** Its `not-checkable` refusal for a rule with no scan now lists the rules a check runs less the retired ones, as CK5 and RP13 ask. It is the one change to `rulesNamed`, and no seed-firmware suite meets it (ADR 0101 Decision 13).
- **link-set's lock** is the first statement of `apply`. Its guard, `class-thread-acyclic`, reads before `apply` runs, so LS31 checks that only reads come before the lock.
- **create-element** locks `set` only when it isn't the concept's superset, which it knows after reading the concept; CE12 checks that no read naming the set comes before its lock. **add-to-concept** locks `set` after the node's and the header's locks, unless it is one of them.
- **UL16.** Its command line now unlinks `House cats` and is compared with UL21's route answer, since the set it used holds nothing and is now unlinked.
- **create-element's CE12** passed before the build as well: before it there was no second lock to check.
- **CR9 and BR10**, which the plan didn't name, failed after the build. Each shows that a check can be `complete`, over a stubbed book in which every rule has a scan, and with `set-has-a-parent` now `retired` no such book is complete. Each now leaves the rules on `RETIRED` out of its stubbed book and its stubbed rules, so the path to `complete: true` is still shown.

- After the story that lets a concept's slug repeat merged first, its test SR16 counted three rules that `rules check` runs. With `set-has-a-parent` retired here, `rules check` runs two, and SR16 now says so.
