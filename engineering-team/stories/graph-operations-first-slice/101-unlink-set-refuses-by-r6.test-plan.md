# Test Plan: Story 101, unlink-set refuses by R6, and set-has-a-parent leaves rules check

**Story:** `engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md`
**Date:** 2026-12-10

Stack-free. Two new suites found by `test/operations.test.js`, each of which also runs alone with `node`: `test/operations/graph/sets-reached.test.js` (RS) and `test/operations/rules/check-retired.test.js` (RT). They run the real catalog through the harness (`test/helpers/graphOpsSuite.js`, `operationsHarness.js` with the spy on) over `test/helpers/graphFake.js`. Existing suites that hold the old refusal or the old count of rules change; the section "Existing tests" lists each test and what it becomes.

**Not checked while this plan was written:**

- Whether `graphFake.js` runs ADR 0101's level read (each key's parents and `EXISTS { ()-[:INIT]->(n) }` in one statement) and `holdsOf` as written. If it needs a line, the test designer adds it and says so here.
- Whether `rules check-brain` with `rules: ['r6']` runs over a `classThreadSeed.js` graph in this harness. `check-brain.test.js` runs it over its own toy graphs. If the seed needs more of firmware than `addFirmware` gives, RS6 and RS9 build their graphs with that suite's helper and say so.
- `failures.meanwhile`. The fake refuses a transaction that wrote before its first statement on the named node (`graphFake.js:742-748`). create-element, add-to-concept and move-element take another lock first, and a lock is a statement that sets a property. Whether the fake counts that as a write was not tried. If it does, the designer teaches the fake that a lock leaves nothing to merge, or moves RS21 (a) to (c) to the by-hand list and says so.

## The engine's cases

The firmware specification's engine (`engine.js`, its `check`) was run on 2026-12-10 over the specification's own graph with a concept `cat` added. ADR 0101's Context 3 holds each answer. The engine isn't in this repository, so no test loads it. Each test below names the case it takes its expectation from, and RS6 and RS9 hold that `rules check-brain`'s R6, this repository's reading of the same rule, agrees.

| Case | The graph a call would leave | The engine | So the call is |
|---|---|---|---|
| O1 | a set with no parent, holding nothing | no rule broken | allowed |
| O2, O2b | a set with no parent and an element | R6 on the set | refused |
| O3, O16 | a set with no parent and a subset | R6 on the set | refused |
| O4 | a set under one of its two parents, with an element | no rule broken | allowed |
| O5 | a loop of two sets, one still under a superset, with an element | no rule broken | allowed |
| O6 | a loop of two sets under nothing else | R6 on both | refused |
| O7 | a set under itself alone | R6 on it | refused |
| O9 | a concept's superset under no parent, with an element | R6 holds (R10 is story 104's) | allowed |
| O10, O11 | a set with no parent given a subset, an empty set or a concept's superset | R6 on the parentless one | refused |
| O12 | a set whose only parent is an element, holding an element | R6 on the set | refused |
| O12b | the same, holding nothing | R6 on the element above it, as before the call | allowed |
| O13 | a set fourteen sets below a superset, with an element | no rule broken | allowed |
| O14 | a parentless empty set linked under a superset again, then given an element | no rule broken | allowed |

## The graphs

**REACH, a new builder in `test/helpers/classThreadSeed.js`, `reachGraph()`.** Every node is the assistant's unless said. "A ─▶ B" is `(A)-[:IS_A_SUPERSET_OF]->(B)`. Each set is an element of firmware's set concept's superset, as create-set leaves one. Loops are seeded, as an old route could make them, since link-set refuses one until story 102.

- cat "Cats", a concept with its header and superset, and firmware's `set`, `superset` and `word` concepts (`addFirmware`).
- Cats ─▶ Empties, which holds nothing.
- Cats ─▶ Holders; Tom, an element of Holders, by two copies of one link, as older paths could make.
- Cats ─▶ Keepers ─▶ Kittens, which holds nothing.
- Cats ─▶ Crowd, with seven elements, C1 to C7, and no subset.
- Cats ─▶ Shelf; Cats ─▶ Twice and Shelf ─▶ Twice; Felix, an element of Twice.
- Cats ─▶ Ring A ─▶ Ring B ─▶ Ring A; Rex, an element of Ring B.
- Cats ─▶ Knot A ─▶ Knot B ─▶ Knot A, and Cats ─▶ Knot B; Max, an element of Knot B.
- Cats ─▶ Self ─▶ Self.
- Cats ─▶ D01 ─▶ D02 … ─▶ D14; Cats ─▶ Side ─▶ D14; Deep, an element of D14.
- Old note, an element of Cats; Old note ─▶ Hybrid and Old note ─▶ Ghost, as an old route left them; Cats ─▶ Hybrid, which holds nothing; Cats ─▶ Ghost; Casper, an element of Ghost.
- Card set C, a trust-pipeline card set with no address, under nothing; Card set C ─▶ House cats; Cats ─▶ House cats; Mittens, an element of House cats.
- Strays, Drift and Flotsam, each a set under nothing that holds nothing.
- Lost, a set under nothing; Waif, an element of Lost; Lost ─▶ Lost child, the assistant's own set named "Lost child". Old data.
- Adrift A ─▶ Adrift B ─▶ Adrift A, under nothing else.
- Headless, a node labelled `Superset` with an address that no header points to, under nothing.
- dog "Dogs", a concept; Cats' superset ─▶ Dogs' superset, its only parent; Fido, an element of Dogs.
- Bin, Solo, Spare and Extra, each under Cats alone and holding nothing; Pair, under Cats and under Shelf, with Luna as its element.
- A firmware set whose one parent is a link firmware's definition makes, with an element the instance added.
- bird "Birds", a peer's concept; Birds ─▶ Songbirds, the peer's lettered set, whose event names Birds, its only parent; Robin, an element of Songbirds.
- Cats ─▶ Nest; Wren, a peer's node, an element of Nest.
- U, a NostrUser, and G, a change entry.

A test that changes a set has that set to itself: Empties is RS3's and RS4's, Spare and Flotsam RS5's, Extra RS15's, Drift RS17's. Strays is only read and refused.

**RULES, `classThreadSeed.js`'s `ruleGraph()`,** as `set-has-a-parent-check.test.js` runs it: three sets under no superset or set (Strays among them).

**The race runs.** REACH with `failures.meanwhile` set on one node, its graph the state another write would have committed: built by running that other write over a copy of REACH first, as `move-element.test.js`'s `meanwhileAt` does.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1 | **RS1** `S.reachedBySuperset` over REACH, called directly, answering `{ reached }` and nothing else: `true` for Empties, Holders, Twice, Ring B, Knot A, Self, D14 and House cats, and for Ghost and Hybrid, whose first parent, Old note, leads nowhere, so a walk that follows one parent a level reads them wrong; `true` for Cats' superset and for Dogs' superset; `false` for Strays, Lost, Lost child, Adrift A, Adrift B, Card set C, Old note and Headless (its label isn't read); `false` for a key that names no node and for G. Fails today: the function doesn't exist. **RS2** `S.holdsOf`: Holders one element and no set, naming Tom, though two copies of its link run to Tom; Keepers no element and one set; Crowd seven elements, the first five by tapestryKey named; Self one set, itself; Empties nothing; a link to a change entry isn't counted. Fails today: the function doesn't exist. **RS23** the walk's reads, by the spy: for Adrift A at most one read for each node of the loop and one more; for D14 at most fifteen; for Cats' superset one. It ends on Ring A, Knot A and Self. Fails today: the function doesn't exist. **RS25** `S.holdsOf` over a graph whose firmware names the element link `HOLDS`, the reader loaded: a set with one `HOLDS` link and one class-thread link holds one element and one set. Fails on a `holdsOf` that writes `HAS_ELEMENT` out. |
| AC2 | **RS3** (O1) the owner unlinks Empties from Cats: `outcome: 'unlinked'`, `reached: false`, a `set-unlinked` change entry. Empties is in the graph with the labels, address, key and tags it had, and its `HAS_ELEMENT` link from the set concept's superset. Fails today: refused `last-parent`. **RS4** (O14) then `graph link-set` puts Empties under Shelf: `linked`; `graph create-element` of cat with `set` Empties then makes an element. Fails today: RS3's call is refused, so Empties never leaves Cats. **RS5** `graph delete-set` deletes Flotsam, and deletes Spare after `graph unlink-set` took it out from under Cats. The first half is a **guard**, passing today; the second fails today with RS3. |
| AC2, AC16 | **RS6** `rules check-brain` with `rules: ['r6', 'r9', 'r1']` over the state RS3 leaves: no finding names Empties. Over REACH as seeded, R6 names Lost, Adrift A, Adrift B, Old note, Card set C and D13, and none of the seed's other sets. D13 is thirteen sets below Cats' superset, past the twelve `rules check-brain` reads (ADR 0061); D14 is two below it through Side. Fails today: RS3's state can't be reached. |
| AC3 | **RS24** (ADR 0101 Decision 21) Nest, a set under Cats alone whose one element is a peer's node: refused `not-empty` from Cats, naming that element. Fails today: `last-parent`. **RS7** each of these is refused 409 `not-empty`, with `input: 'set'` and no `rule`; the message names the set, the parent it stays under, the count of elements and of sets and each held node's name; the graph and the history are as they were: Holders from Cats (O2); Keepers from Cats (O3); Self from Cats (O7), naming Self as the set it holds; Ring A from Cats (O6), naming Ring B; Ghost from Cats (O12), naming Casper; House cats from Cats, naming Mittens. Fails today: Holders, Keepers, Ghost and House cats are refused `last-parent` with `rule: 'set-has-a-parent'`; Self and Ring A are unlinked, since each has another parent that is a set. **RS8** Crowd from Cats: the message says seven elements, names C1 to C5 and not C6 or C7, and says these are the first 5 by tapestryKey. Fails today: `last-parent`, naming none. |
| AC3, AC16 | **RS9** for each refused case of RS7, the link is taken out of a copy of REACH's state by hand, and `rules check-brain` with `rules: ['r6']` over the copy names the set, `not-a-set`. Over REACH itself it doesn't. Fails today only where the harness can't run R6 over the seed (Not checked, above); it is the proof that RS7 refuses what R6 forbids and nothing else. |
| AC4 | **RS10** each is `unlinked`: Twice from Cats, `reached: true`, Felix still under it (O4); Knot A from Cats, `reached: true` through Knot B (O5); D14 from Side, `reached: true` (O13); Dogs' superset from Cats' superset, `reached: true`, Fido still its element (O9); Hybrid from Cats, `reached: false`, Old note ─▶ Hybrid still there (O12b). Fails today: no answer has `reached`, and Hybrid is refused `last-parent`. |
| AC5 | **RS11** the declaration, as the operations list answers it for an admin: no guard; `refusals` are `unknown-node`, `not-a-set`, `not-a-parent`, `firmware-link`, `peer-link` and `not-empty`, and no `last-parent`; `repeatKey` is `['set', 'parent']`. Fails today: the guard is `set-has-a-parent`. **RS12** by the spy, over RS7's Holders call: the first statement is the lock on Holders; the `DELETE` comes before the read of whether Holders is reached; the transaction is rolled back and Holders' properties are as they were. Over RS3's call: no read of what Empties holds comes before the `DELETE`. Fails today: the rule's read of the parents comes before the lock. **RS13** the race: `graph unlink-set` of Pair from Cats, with `failures.meanwhile` at Pair holding the state after another call took Pair out from under Shelf. Refused `not-empty`, naming Luna and Cats; Pair is still under Cats, and under nothing else. Fails today: the code is `last-parent`. **RS14** the firmware set's one link is refused `firmware-link`, though it holds an element and the link is its last. Songbirds from Birds, a peer's claimed link and the set's last, is refused `peer-link`. Fails today: the guard answers `last-parent` first. |
| AC6 | **RS15** the result schema declares `reached`, a boolean, required. `graph unlink-set` of Strays from Cats (no such link): `already-unlinked`, `reached: false`. Of Twice from Side (no such link): `already-unlinked`, `reached: true`. Extra from Cats: `unlinked`, `reached: false`; the same call again: `already-unlinked`, `reached: false`, `change: null`. Lost from Cats (no such link), which holds Waif and Lost child: `already-unlinked`, `reached: false`. Fails today: no `reached`. |
| AC7 | **RS16** (O10) `graph create-set` with `parent` Strays, and with `parent` Adrift A: each 409 `unreached-parent`, `input: 'parent'`, the message naming the parent, `graph link-set` and `graph delete-set`; no node, link or entry is made. Fails today: the set is made. **RS17** `graph link-set` of Bin under Strays (O10), and of Dogs' superset under Strays (O11): each `unreached-parent`, nothing changed. `graph link-set` of Drift under Cats' superset: `linked` (O14; this half is a **guard**). Fails today: both links are made. **RS18** (**guard**) the repeats: `graph link-set` of Lost child under Lost answers `already-linked`; `graph create-set` named "Lost child" under Lost answers `already-exists`. Passes today. It stops a build that asks whether the parent is reached before it looks for the repeat. |
| AC8 | **RS19** (**guard**) `graph create-element` of cat with `set` Strays, and `graph add-to-concept` of Tom to cat with `set` Strays: each `not-in-class-thread`, naming `set`. `graph move-element` of Felix from Twice to Strays: `different-concepts`, naming `to`. Each refusal's code, status, `input` and message are what the same call gives before the build, held by a snapshot taken on the tests commit. Passes today. It stops a build that puts `unreached-parent` in front of them or drops them. |
| AC9 | **RS20** by the spy: `graph link-set`'s first statement is the lock on `parent`. `graph create-element` with `set` Bin locks the concept's header, then Bin, then reads; with no `set`, or with `set` the concept's superset, it locks the header alone. `graph add-to-concept` with `set` Bin locks the node, the header, then Bin. `graph move-element` locks the node, then `to`. Each lock leaves the node's properties as they were. Fails today: none of these locks is taken. **RS21** the races, each with `failures.meanwhile` at Solo holding the state after `graph unlink-set` took Solo out from under Cats: (a) `graph create-element` of cat with `set` Solo is refused `not-in-class-thread`; (b) `graph add-to-concept` with `set` Solo the same; (c) `graph move-element` of Felix to Solo is refused `different-concepts`; (d) `graph link-set` of Bin under Solo is refused `unreached-parent`; (e) `graph create-set` under Solo is refused `unreached-parent`. After each, nothing is under Solo. And (f) the other way round: `graph unlink-set` of Solo from Cats with `failures.meanwhile` at Solo holding the state after a create-element put an element under it: refused `not-empty`. Fails today: (a) to (d) take no lock on Solo, so the other write is never seen and the element or link is made; (e) makes the set; (f) is refused `last-parent`. |
| AC10 | **RT1** `rules check` over RULES, scope `graph`, no `rules`: `rules` is `['property-has-one-parent', 'word-types-hold-concept-keys']`; no violation has `rule: 'set-has-a-parent'`; `notRun` holds `{ rule: 'set-has-a-parent', number: 6, why: 'retired' }` in its place by number; `complete` is false. Fails today: it runs three and lists the three parentless sets. **RT2** a call that names `property-has-one-parent` alone gives `set-has-a-parent` as `retired` and `word-types-hold-concept-keys` as `not-asked`; every page of a paged call gives the same `notRun`; scope Strays gives no violation of `set-has-a-parent`. Fails today: `not-asked`, and Strays is a violation. **RT3** `rules: ['set-has-a-parent']` is refused 409 `not-checkable`, `input: 'rules'`; the words name the rule, say the firmware's rules dropped it, name `rules check-brain`, hold the sentence "Today a check runs property-has-one-parent, word-types-hold-concept-keys.", and hold no task id. Named beside another rule, the same. Fails today: it runs. |
| AC10, AC12 | **RT4** the pure part. `X.RETIRED` is frozen and equals `['set-has-a-parent']`. `coverageOf` with `retired: ['c']`: a loaded rule `c` with a scan that didn't run is `retired`, whether or not other rules were named; one whose file failed to load is `not-loaded`; one the book has and the code lacks is `no-code`; with no `retired` argument it reads `RETIRED`. `rulesAsked()` equals `rulesNamed()` less `RETIRED`; `rulesAsked(['property-has-one-parent'])` equals `rulesNamed(['property-has-one-parent'])`; an unknown name is still `unknown-rule` and a rule with no scan still `not-checkable`. Fails today: neither exists. **RT9** one list: `rulesAsked`, `coverageOf` and list-rules' `listed` each take the retired list as an argument that defaults to `RETIRED`. Given `['word-types-hold-concept-keys']`, each treats that rule as retired and `set-has-a-parent` as not, with no other change: `rulesAsked` with that list refuses `['word-types-hold-concept-keys']` `not-checkable` and runs `['set-has-a-parent']`. Fails today: none takes one. |
| AC11 | **RT6** `rules repair` over RULES with `rule: 'set-has-a-parent'` and `scope: 'graph'`, and with `violation` an id of that rule for Strays in the form `rules check` gave before: each 409 `not-checkable`, naming `rule` or `violation` as the input; nothing changes and nothing is recorded. Fails today: each answers `left`. **RT7** `rules list-rules`: `checked` is false for `set-has-a-parent` and true for the two others alone. Its `refuses` is still true and its `refusals` still hold `last-parent`, from the rule's file (this half is a **guard**, for AC15). Fails today: `checked` is true. |
| AC13 | **RT5** (**guard**) `X.rulesNamed()` names the three rules with a scan. `X.rulesNamed([...SEED_RULES])` answers the three, `set-has-a-parent` first as `_seed.js` lists them, each with its scan. `SEED_RULES` is as it was. Passes today. It stops a build that retires a rule inside `rulesNamed`, which would make the install's check throw `not-checkable`, run no rule and report a problem. The suites under `test/operations/lifecycle/` pass untouched: `seed-firmware-rules.test.js` SR1 to SR4, `seed-firmware.test.js` SF12, SF20 and SF40 among them. |
| AC14 | **RS22** unlink-set's description names `not-empty` and `reached`, says a set may leave its last parent once it holds nothing, and holds neither `set-has-a-parent` nor `last-parent`; link-set's and create-set's name `unreached-parent`; `NOT_EMPTY`'s and `UNREACHED_PARENT`'s `when`, and the messages of RS7 and RS16, hold no task id (the suite's usual pattern). The catalog's rows for `unlink-set`, `link-set` and `create-set` name the new codes, and unlink-set's row no longer names the rule. unlink-set's description and its result's `reached` say that `false` means it holds nothing after `unlinked`, and that a set an old route left unreached may hold something, which `graph link-set` mends. `clients/cli/skill/SKILL.md` holds neither `last-parent` nor `set-has-a-parent` (this last is a **guard**). Fails today: unlink-set's description names the rule. **RT8** `rules check`'s result declares `why` with five values, `retired` last; its description has a sentence with `` `retired` `` that counts one rule and names `set-has-a-parent`, counts the rules run as two and those not run as ten, and says `rules check-brain` judges the fifteen; `rules repair`'s description doesn't name `set-has-a-parent`; `NOT_CHECKABLE`'s `when` names `rules check-brain` and a retired rule; the catalog's `check` and `repair` rows say the same. Fails today: four values, three rules. |
| AC15 | By the reviewer: `git diff --name-only` of the story's branch against its merge-base with staging names no path under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `lifecycle/_seed.js`. No suite holds it: `firmware-set-links.test.js` FL15 was re-aimed on staging at its own story's merge, because a test of a branch's diff fails the later story that may change those paths. `test/operations/rules/set-has-a-parent.test.js` SP1 to SP12 pass untouched. `test/operations/rules/check-brain.test.js` passes untouched, its line that holds `rulesNamed()` at three rules included. |
| AC17 | By the reviewer: ADRs 0027, 0028, 0050 and 0053 each have an Amendment section that points to ADR 0101, and `git diff` shows no line above an amendment changed. |
| AC18 | By hand, in the harness; see below. RS23 holds the bounds. |

## Existing tests

Each test that holds the old refusal, the old guard, the old count of rules or a lock this story adds, and what it becomes. A test not named here passes untouched.

**`test/operations/graph/unlink-set.test.js`**

| Test | Today | Becomes |
|---|---|---|
| UL1, UL5, UL6, UL7, UL13, UL14, UL15, UL16 | an answer compared whole, or by its fields | the same, with `reached: true` where the answer is compared whole |
| UL3 | `already-unlinked`, `letters: []`, `change: null` | the same, with `reached` |
| UL4 | no link from that parent is `already-unlinked`, not `last-parent` | the same answer, its name without `last-parent`; Strays answers `reached: false`, the set under another parent `true` |
| UL8 | Siamese from Felines, its last parent, is refused `last-parent` by `set-has-a-parent` | Siamese holds nothing, so it is `unlinked` with `reached: false` (O1). The refusal moves to RS7 |
| UL9 | a concept's superset leaves its last parent | the same, with `reached: true` |
| UL11, UL12 | `firmware-link`, and the sweep | untouched: `firmware-link` now comes before the reach is read |
| UL17 | listed with its guard, repeatKey, inputs and refusals | no guard; `not-empty` among the refusals and no `last-parent`; `reached` in the result |
| UL18 | the lock leaves nothing behind; refused inside apply, after the lock | untouched |
| UL21 | House cats, whose other parent is a card set, is refused `last-parent` | refused `not-empty`, naming Mittens, with no `rule` |

**`test/operations/graph/sets-agent-through-cli.test.js`**

| Test | Today | Becomes |
|---|---|---|
| X3 | the agent is refused Novels' last parent: exit 1, `last-parent`, `rule: 'set-has-a-parent'` | `agentGraph()` gains an element of Novels. The agent is refused exit 1, `not-empty`, with no `rule`, the message naming the element. Its name says "refused while it holds an element" |

**`test/operations/graph/create-set.test.js`**

| Test | Today | Becomes |
|---|---|---|
| CS8 | a set under a set no class thread reaches is made, with no threads | that call is refused `unreached-parent`; the three other parents are as they were |
| CS16 | listed with every refusal | `unreached-parent` among them |
| CS18 | the catalog's row | the row names `unreached-parent` |
| CS34 | create-set reads a parent as link-set does, the same refused in the same words | still holds: both refuse the orphan set, in `requireReached`'s words |

**`test/operations/graph/link-set.test.js`**

| Test | Today | Becomes |
|---|---|---|
| LS19 | listed with its guard and refusals | `unreached-parent` among the refusals; the guard, `class-thread-acyclic`, stays |
| LS22, LS23 | a failure placed at a statement of the write | the lock is a new first statement; the placement follows |
| LS31 | the write walks up from parent and from set, and reads nothing below set | the same, with the lock first and the walk above `parent` that asks whether it is reached; the reads before the lock are the guard's three, and none of `apply`'s |

**`test/operations/graph/move-element.test.js`, `create-element.test.js`, `add-to-concept.test.js`**

| Test | Today | Becomes |
|---|---|---|
| ME20 | the node's lock comes before any read, and no other is taken | the node's, then `to`'s, before any read of `to` |
| ME21 to ME24 | races placed by `failures.meanwhile` on the node | untouched if the fake takes a second lock; else the placement follows |
| CE12 | each transaction takes the lock first | the same; with a `set` that isn't the superset, a second lock on it before the reads |
| AT20 | the node's lock, then the header's, before any read but the node's labels | the same; with a `set`, a third lock on it |

**`test/operations/rules/set-has-a-parent-check.test.js`**

| Test | Today | Becomes |
|---|---|---|
| SC1, SC2, SC3 | `rules check` naming the rule lists the parentless sets, over the graph, a concept and a node | each call is refused `not-checkable`. What the scan lists is still held by SC5 and SC6, which call the rule's file |
| SC4 | the finding as answered, and `rules repair` leaves it | the finding is no longer answered by `rules check`; `rules repair` refuses it. RT3 and RT6 hold both. The test goes |
| SC5, SC6 | the scan's pages and the judging, called on the rule's file | untouched |

**The other suites under `test/operations/rules/`**

| Test | Today | Becomes |
|---|---|---|
| `check.test.js` CK5 | left out, `rules` is the three with a scan; `not-checkable` names each | the two; `not-checkable` names the two the check runs |
| `word-types-check-and-repair.test.js` WC6 | left out, both rules with a scan and `set-has-a-parent` | the two |
| `check-not-run.test.js` CR1, CR3 | three rules ran; the other nine are `no-scan` or `no-code` | two ran; ten are named, `set-has-a-parent` as `retired`. `RAN` loses it |
| `check-not-run.test.js` CR2 | naming one rule gives the two others `not-asked` | `word-types-hold-concept-keys` `not-asked`, `set-has-a-parent` `retired` |
| `check-not-run.test.js` CR4 | the pure part, with a rulebook entry of status `retired` left out | untouched: that is the rulebook's status. RT4 holds the new reason |
| `check-not-run.test.js` CR7 | `why`'s four values | five |
| `check-by-rule.test.js` BR1, BR5, BR6, BR7 | made-up rules named `set-has-a-parent`, and `idOf` for one | untouched: they call `walk`, `idOf` and `answerOf`, which don't read `RETIRED` |
| `check-by-rule.test.js` BR11 | the description and the catalog's row name `set-has-a-parent` | they name it as retired |
| `list-rules.test.js` LR2 | `checked` is true when the rule has a scan; three are | `checked` is true when it has a scan and isn't retired; two are |
| `list-rules.test.js` LR3 | three graphs break every rule the check runs, one by a call naming `set-has-a-parent` | two graphs, two rules |
| `repair.test.js` RP13 | `not-checkable` names the three rules a check runs | the two |
| `check-brain.test.js` | `rulesNamed()` is three rules; `SEED_RULES` is as it was | untouched |

**`test/operations/help-matches-answers.test.js`**

| Test | Today | Becomes |
|---|---|---|
| the suite's `loaded()` | `ran` is every rule with a scan | `ran` is `rulesAsked()`'s names, and `coverage` is `coverageOf`'s with the retired list |
| HM9 | each reason in `notRun` has a sentence that counts and names its rules | untouched in its code: the new help has the `retired` sentence, and the counts are read from `coverage` |
| HM10 | `complete`'s description says "no scan or no code" | the description still holds those words and adds the retired rule; the test's pattern is untouched |
| HM12 | `NOT_CHECKABLE`'s `when` names `rules check-brain` | untouched |

**`test/helpers/classThreadSeed.js`:** `reachGraph()` is added and `agentGraph()` gains one element. `unlinkSetGraph()` and `ruleGraph()` don't change.

## Mutation targets for the review

1. `reachedBySuperset` reading the `Superset` label in place of the `IS_THE_CONCEPT_FOR` link: RS1 (Headless).
2. The walk with no visited set: RS23, RS1 (Adrift A, Self).
3. The walk stopped at twelve levels: RS1 and RS10 (D14).
4. A direct parent counted as reaching, as the old rule counted one: RS7 (Self, Ring A, Ghost, House cats).
5. `holdsOf` without the subsets, or without the elements: RS7 (Keepers, Self, Ring A; Holders, Ghost). Counting only the instance's own elements: RS24.
6. The judging moved before the delete with no link left out: RS3 and RS10, which would be refused or allowed wrongly; RS12.
7. The judging before the lock: RS13.
8. `not-empty` given a `rule`, or `last-parent` kept as its code: RS7, RS11.
9. `firmware-link` or `peer-link` after the reach is read: RS14.
10. `reached` left out of `already-unlinked`: RS15.
11. `requireReached` before the repeat: RS18.
12. `requireReached` on link-set's `set` as well: RS17's second half.
13. link-set, create-element, add-to-concept or move-element without its new lock: RS20, RS21.
14. create-element's or add-to-concept's own refusal replaced by `unreached-parent`: RS19.
15. The retired rule dropped from `notRun`, or named `not-asked`: RT1, RT2.
16. A named retired rule run: RT3, RT6.
17. The rule retired inside `rulesNamed`: RT5, and every seed-firmware suite.
18. A second list of retired names in `check.js`, `repair.js` or `list-rules.js`: RT9.
19. `checked` left true: RT7.

## Not covered here

- **A live instance.** No test runs on Neo4j. The locks the writes take, and Neo4j's answer when two calls take two locks in opposite orders, aren't tried. ADR 0101's Consequences names the three pairs read from the code and what each needs to happen. `writeTransaction` runs a transaction Neo4j ends on a deadlock again, through `session.executeWrite`, so the caller should see a slower answer, not an error; that is untried. The story that lets link-set close a loop, which already measures on a throwaway Neo4j, makes the trial.
- **Two unlink-sets on one loop** (ADR 0101, Consequences and Decision 22). The fake can't hold two transactions open, and by the owner's ruling the race is story 102's to close before link-set allows a loop.
- **A `rules check` cursor made before the build.** It is refused `invalid-cursor` because its fingerprint was made over three rule names. No test can make such a cursor after the build; the fingerprint's code doesn't change.
- **Measured (AC18).** The reads unlink-set makes for a set 1, 5 and 15 levels down and for a loop of 50 sets nothing reaches are counted in the harness on the build and written into ADR 0101.
- **A set more than twelve sets down in `rules check-brain`,** which reads it as no set (ADR 0061). RS10 holds that unlink-set allows it, as the engine does.
