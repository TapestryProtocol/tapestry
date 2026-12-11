# Test Plan: Story 100, the owner's protected concepts are held on the write path

**Story:** `engineering-team/stories/graph-operations-first-slice/100-protected-concepts-guard.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0100-protected-concepts-guard.md`
**Date:** 2026-12-10

Stack-free. One new suite, `test/operations/graph/protected-concepts.test.js`, found by `test/operations.test.js` and by the gate through the registry's `{ file: 'operations.test.js', expand: 'operations' }` entry, so it needs no line in `test/registry.js`. It exports `{ run }` from `graphOpsSuite.js`'s `makeSuite`. One new helper, `test/helpers/protectedGraph.js`.

## The graphs

Every statement runs on the Cypher engine (`graphFake: { stateFile, engine: 'cypher' }`), which runs the guard's reads as Neo4j would, the relationship-uniqueness rule within one pattern included.

- **WORLD** (`protectedGraph.js`'s `world()`): `conceptGraph.js`'s `seedConcepts()` (firmware's twelve concepts a new concept's nodes join), the relationship type concept with one admin's type, CITES, added by hand, and then, made by the real operations as the owner: the concepts `protected`, `ruling`, `toy`, `ball` and `shelf`; ball's superset linked under toy's with `graph link-set`; toy's header added to `protected` with `graph add-to-concept`; four elements of `ruling` (toyRuling naming toy, ballRuling naming ball, shelfRuling naming shelf, emptyRuling naming nothing); and the elements Teddy (toy), Red (ball) and Oak (shelf). So toy is marked, ball is protected below it, and shelf is free.
- **PLAIN** (`plain()`): the same seed and CITES, with shelf and Oak, and neither a `protected` nor a `ruling` concept.

Each test runs the harness over a fresh copy of one, and reads the state file afterwards. "Nothing kept" means the node and relationship counts and the number of change entries are as they began.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | PC2, PC9, PC20, PC22, PC23 |
| AC2 | PC4, PC9, PC25 |
| AC3 | PC5, PC7, PC21, PC25 |
| AC4 | PC6, PC15, PC20, PC21, PC30, PC31 |
| AC5 | PC3, PC24, PC28 |
| AC6 | PC8 |
| AC7 | PC10, PC11, PC12, PC20, PC26, PC27 |
| AC8 | PC13 |
| AC9 | PC1, PC14 |
| AC10 | PC18, PC26, PC28, PC29, and the catalog's and help's suites unchanged |
| AC11 | PC19 |
| ADR Decision 4, item 7 | PC16 |
| ADR Decision 4, item 3 | PC17, PC20 |
| ADR Decision 4, items 4 and 5 | PC21, PC27, PC30, PC31 |
| ADR Decision 5, `graph adopt` | `graph/adopt.test.js`'s AD69 |

## Tests

- **PC1** Over PLAIN, an admin's `create-element` in shelf and `add-relationship` from Oak to shelf's header answer 200. The entry is the admin's, by role and pubkey, and holds no `ruling` key; no stored entry holds one.
- **PC2** Over WORLD, an admin's `create-element` in toy answers 403 `protected-concept` with `concepts` `[toy]`. Its words name "toy" and its key, say it cites no ruling, and say to ask the owner for a ruling that names it and send the write again with `ruling` set to that ruling's tapestryKey. No element was made and no entry recorded.
- **PC3** The same write by the owner and by a local caller answers 200, and so does the owner's citing a random key as `ruling`. None of the three entries holds `ruling`; the local one is recorded as `local`.
- **PC4** An admin's `create-element` in ball, and an admin's `update-node` of Red's ball section, are refused, each naming ball among `concepts`.
- **PC5** An admin's `create-element` in toy citing toyRuling answers 200. Its entry, as answered and as stored, holds `ruling` toyRuling. `graph history` with the new element as `node` answers that entry with `ruling`, and the element's other entries have no `ruling` key.
- **PC6** An admin's `create-element` in toy citing a random key, Teddy's key (an element, no ruling), shelfRuling and emptyRuling: each is refused with `concepts` `[toy]`. The first two say the key is no ruling of the owner's; the last two say the ruling cited doesn't name it. Nothing was recorded.
- **PC7** toyRuling lets an admin's `create-element` in ball through; ballRuling lets one in ball through and not one in toy (refused, `concepts` `[toy]`). An admin's `update-concept` of ball's description is refused with no ruling and passes with toyRuling, its entry naming it.
- **PC8** An admin's `add-relationship` from Oak to Teddy, and from Oak to toy's superset, answer 200 with no ruling, and the entry names none. One from Teddy to Oak is refused with `concepts` `[toy]`.
- **PC9** An admin's `delete-node` of Red is refused naming ball. After the owner deletes Red, an admin's `delete-concept` of ball is refused, and ball's header and superset are still there. (With Red in it, delete-concept's own `not-empty` answers first: ADR Decision 4, item 8.)
- **PC10** Citing a good ruling each time, an admin's: `add-to-concept` of shelf's header into `protected`; `remove-from-concept` of toy's header from `protected`; `create-element` in `ruling`; `update-node` of shelfRuling's `concepts`; `delete-node` of toyRuling; `update-concept` of `protected`'s description. Each is refused, names its control concept in `concepts`, and says only the owner changes them and no ruling opens them. Nothing was kept.
- **PC11** Over PLAIN, an admin's `create-concept` named `protected`, and one named `ruling`, are refused with the owner-only words; the owner's `create-concept` named `protected` answers 200, and its entry is the only one added.
- **PC12** Over WORLD, in order: an admin's write into shelf passes; the owner adds shelf's header to `protected` (200); an admin's write into shelf is then refused with `concepts` `[shelf]` and passes citing shelfRuling, its entry naming it; the owner takes toy's header out of `protected` (200); an admin's writes into toy and into ball then pass with no ruling.
- **PC13** An admin's `graph batch`:
  - an outside step then a step into toy, with no ruling: refused with `concepts` `[toy]` and `step` `{ index: 1, op: 'create-element', as: null }`, and the batch answers no data;
  - the same with toyRuling in the second step's inputs: 200, step 0's entry holds no `ruling`, step 1's holds toyRuling and `batch.index` 1;
  - a step into ball and one into toy, with toyRuling as the batch's `ruling`: 200, each step's entry holds toyRuling;
  - one step into toy citing shelfRuling, with toyRuling as the batch's: refused, so a step's own ruling stands over the batch's.
  Afterwards Pine, the outside step's element, exists once (made by the second batch), and the last batch's element doesn't exist.
- **PC14** An admin's `create-element` of Teddy in toy again, with no ruling, answers 200 `already-exists` with `change` null.
- **PC15** An admin's write into toy citing toyRuling passes; the owner deletes toyRuling with `delete-node` (200); the same citation is then refused as no ruling of the owner's.
- **PC16** A preload replaces `protected.js`'s `stateOf` so its second call in the child throws (the read after `apply`). An admin's write into toy citing toyRuling answers 500 `failed` with the read's words, and nothing was kept.
- **PC17** In process, `changedKeys` over one change of each kind: relationship-added and relationship-removed give `from` alone; element-created gives `node`, `from` and `concept`; membership-added gives `from` and `concept`, not `to`; set-linked and set-unlinked give `from` and `to`; node-deleted gives `node` and its `nodes`; concept-created gives `concept` and its `nodes`; copies-set gives `concept` and its `nodes`; field-changed gives `node`; a change with `node` and `to` gives `node`. Two changes sharing keys give each once; nothing, or entries that aren't changes, give none.
- **PC18** Over the shipped catalog, loaded clean: each of the 29 operations with `apply` has the input `ruling` (text, optional) and lists `protected-concept` at 403, its declaration names no `ruling`, and its list entry shows `ruling`; every other operation has neither. A fixture write declaration with its own `ruling` input breaks a rule; the same input on an operation with `run` doesn't; a declaration that lists `protected-concept` itself repeats a built-in code.
- **PC19** The external CLI's skill has one heading "A concept the owner protects", after "Find and call an operation" and before "Answers, refusals and exit codes" (HM18 in `help-matches-answers.test.js` keeps the headings from there to "Never" together). In it come, in order: `protected-concept`, `concepts`, Stop, ask for a ruling, and `--ruling <key>`; and it says no ruling opens the owner's list and rulings. The CLI's README names `protected-concept`, ask the owner and `--ruling <key>`.

Review round 1 (`engineering-team/reviews/graph-operations-first-slice/100-protected-concepts-guard.md`) added:

- **PC20** (finding 1) Over WORLD with shelf marked too, citing shelfRuling: `create-element` in toy, `link-set` of toy's superset under shelf's and `create-element` in toy again are each refused naming toy, and `link-set` of `ruling`'s superset under shelf's is refused naming `ruling`; nothing is linked or recorded. Over WORLD with shelf free, no ruling: toy's superset under shelf's is refused naming toy, `ruling`'s naming `ruling`, shelf's under toy's naming toy and shelf; citing shelfRuling, shelf's under toy's is refused naming toy; citing toyRuling it passes, its entry naming the ruling. After the owner links toy's superset under shelf's, an admin's `unlink-set` of it is refused naming toy with no ruling and with shelfRuling, and passes with toyRuling.
- **PC21** (finding 2) Shelf marked, and a ruling the owner makes naming toy and shelf: `add-to-concept` of Oak into toy citing toyRuling is refused naming shelf, with the words that the ruling doesn't name it; Teddy into shelf citing shelfRuling is refused naming toy; Oak into toy citing the ruling on both passes, its entry naming it. Over WORLD: Teddy into ball citing ballRuling is refused naming toy; `update-node` of Red citing ballRuling passes; Teddy into ball citing toyRuling passes.
- **PC22** (finding 3) The owner marks a seed `widget` header, which has no superset: an admin's relationship out of it is refused naming it, and one into it passes.
- **PC23** (finding 4) Over WORLD with a set under toy's superset and a property, wheels, under toy's primary property, both built by hand (`protectedGraph.js`'s `withParts`): an admin's relationship out of toy's JSON schema node, its superset, the set and wheels is each refused naming toy, and out of wheels citing toyRuling passes.
- **PC24** (finding 5) In process, `isGuarded`: `owner` and `local` pass; `admin`, `signed-in`, `{}`, `null` and `undefined` are held.
- **PC25** (finding 9) The owner makes marble and links it under ball: an admin's `create-element` in marble passes citing ballRuling and citing toyRuling, and is refused naming marble citing shelfRuling.
- **PC26** (finding 9) An admin's relationship out of toyRuling, citing it, is refused naming `ruling`; `create-element` in free shelf citing shelfRuling passes with no `ruling` in its entry; `ruling: "x"` is 400 `invalid-input` naming `ruling`.
- **PC27** (finding 9) In process, `judge` over hand-made states: a node only the state before holds, one only the state after holds, and a control node only the state before holds are each refused; a concept only the state after puts below c1 is opened by a ruling on c1 and refused for a ruling on another; a node of ball and toy, ball below toy, is opened by a ruling on ball, and with none the refusal names ball alone; a node of no protected concept opens nothing. Then, over WORLD after the owner deletes the four rulings, an admin's `delete-concept` of `ruling` is refused naming it.
- **PC28** (finding 9) In process, `writeStep` with a fixture write and an admin caller: the declared guard's `items` and `apply` get the inputs without `ruling`; `apply`'s context holds the ruling cited.
- **PC29** (finding 9) In process, `recordChange` with a fake transaction refuses a ruling of 5, `''`, `{}` and a list before it writes; with a key it answers it, and every key of the entry it answers is in `ENTRY`'s properties.
- **AD69** in `graph/adopt.test.js` (finding 8): the owner makes `protected` and marks beagle; an admin's adoption of Lionhead fails with reason `protected-concept` and records nothing; a local caller's adopts it.

Review round 2 added:

- **PC30** (finding 10) Over WORLD, the owner links toy's superset under free shelf's, makes crate, marks it and writes a ruling naming crate alone. Citing it, an admin's `create-element` in toy, `link-set` of shelf's superset under crate's, `create-element` in toy again and `update-concept` of toy are each refused naming toy, and shelf is not linked. With no ruling, shelf's superset under a new free concept's passes, and so does ball's under it with ball's ruling. Citing a ruling on toy and crate, shelf's superset goes under crate's. Then `unlink-set` of it from crate's is refused naming toy with crate's ruling, refused naming toy among others with none, and passes with the ruling on both.
- **PC31** (finding 11) Shelf marked, and the owner puts Oak in toy too: an admin's relationship out of Oak is refused naming shelf citing toy's ruling, and naming toy citing shelf's.

After the rebase onto staging (ADR Amendment 3):

- **SW28** in `test/operations/graph/loops-sweep.test.js`, over `loopGraph()` with the six loops made, `protected` and `ruling` seeded by hand, cat and bird marked and a ruling naming fish. An admin's `create-element` in cat's Ring B is refused naming cat. `move-element` of Nemo from Fish to Reef is refused naming bird and fish: before the fix it named fish alone, since each of the two is below the other. `link-set` of Box under Fish is refused naming bird, fish and toy, whose superset is under Box. The same move citing the fish ruling is refused naming bird, and citing a ruling on bird and fish passes. A `link-set` that closes a loop in rope passes. Each call answers inside 5 seconds, and the run is killed at 60.
- **SW29** in the same suite: each of the guard's four class-thread walks is followed by `WITH DISTINCT`.

Review round 4 added (ADR Amendment 3, items 1 to 3):

- **PC32** (finding 13) Over WORLD, an admin's `link-set` of toy's superset under ball's, closing a loop, is refused naming ball with toy's ruling and naming toy with ball's, and passes with a ruling on both, whose key the entry holds.
- **PC33** (finding 13) The owner loops toy under ball. With ball's ruling, `update-concept` of toy, `create-element` in toy and a relationship out of Teddy are each refused naming toy; with toy's ruling, `create-element` in ball and `update-concept` of ball are refused naming ball; a ruling on both opens `create-element` in toy.
- **PC34** (finding 13) The owner loops marked toy with free shelf. With shelf's ruling, `create-element` in shelf, `update-concept` of toy and a relationship out of Teddy are refused naming toy; with toy's ruling, `create-element` in shelf is refused naming shelf.
- **PC35** (finding 15) Toy and ball on one loop, under free shelf, under marked crate: `unlink-set` of shelf from crate moves both, and neither is in a changed key's concepts. Citing crate's ruling it is refused naming ball and toy; citing a ruling on crate, toy and ball it passes. With the moved check's old skip (below, not strictly below) it passes with crate's ruling, so mutation L3 dies.
- **FH7** (finding 14) in `firmware-from-list.test.js`, as story 110's test plan now says.

## Existing suites

`write-path.test.js`, `change-entry-fields.test.js`, `help-matches-answers.test.js`, `catalog-counts.test.js`, `graph-fake.test.js`, `external-cli.test.js`, and every suite under `test/operations/graph/` and `test/operations/rules/`, pass. Their graphs hold no `protected` or `ruling` concept, so an admin's write there costs the guard's first read and nothing more. `graph/batch.test.js`'s GB10 holds `keyInputsOf` to `concept` and `set` for create-element, which is why `ruling` is left out of it. Fourteen of them changed (ADR, "What was checked", item 4): CE12 and CS14 leave out the guard's first read, known by its own statement, when it comes first, and nothing else, so a write that reads the own concepts before its lock still fails them; twelve compare a write's listed inputs without `ruling`. After the rebase onto staging, two more compare a write's listed inputs without `ruling` (`graph/slug-may-repeat.test.js` SR6 and `rules/retired-rules.test.js` RF8). `graph/firmware-from-list.test.js` held story 110's branch scope: GT7 no longer checks that `src/operations/write.js` is unchanged against the merge base, and FH7 checks `firmware-unlisted`'s answered words and the `when` of the firmware codes for the word `protected` in place of every line added under `src/`.

## Not covered here

- A live instance. By hand on a throwaway instance after the build: the owner makes `protected` and `ruling`, marks a concept, and an agent signed in with its own key (local trust off) is refused, then passes with a ruling.
- The guard's cost on a large protected concept.
- Writes outside the write path (ADR Decision 5).
