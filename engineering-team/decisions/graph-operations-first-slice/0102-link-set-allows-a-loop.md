# ADR 0102: link-set allows a loop in a class thread

**Status:** Accepted under the owner's standing instruction of 2026-12-10; its three open questions take the design's defaults, listed for his review
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.md`
**Builds on:** ADR graph-operations-first-slice/0028 (Decision 3, the rule; Decision 6, firmware's prune; Decision 8, the walks; Decision 9, the run after the write; Amendment 2, the lock), 0072 (Question 4: the concepts a link brings nodes into, and the note), 0101 (Decisions 2, 4 and 11: the reach, unlink-set's steps, the locks; Decision 22, which hands this story the race), 0061 (`rules check-brain`'s bound of 12 sets), 0078 (the walk that reads every concept's thread)

## Context

1. **The rule that was dropped.** The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. `class-thread-acyclic`, the old rule 5, isn't among them. It said no set or superset is below itself. The fifteen say nothing against a set under one of its own subsets.
2. **Where the old rule still runs.** `graph link-set` names it as its guard and runs it again after its MERGE (`link-set.js:24`, `:104`, `:129-131`). Nothing else runs it: it has no scan, so `rules check` names it `no-scan`, and `lifecycle seed-firmware` doesn't list it.
3. **What the firmware specification's engine says.** Its `check` was run on 2026-12-10 over the specification's own graph (165 nodes, 326 triples, no rule broken) with concepts `cat`, `dog` and `pet` added and the cases below. Each line is the engine's whole answer.

   | Case | The graph | The engine |
   |---|---|---|
   | L1 | two sets under each other, one under cat's superset, an element in each | no rule broken; both elements are instances of cat |
   | L2 | a set under itself and under cat's superset | no rule broken |
   | L3 | cat's superset under one of its own sets | no rule broken |
   | L3b | cat's superset under itself | no rule broken |
   | L4 | cat's and dog's supersets under each other, an element in each | no rule broken; cat and dog have the same two instances |
   | L4b | the same loop made through a set of each | no rule broken; the same instances |
   | L5 | word's superset under cat's superset, which is under word's | no rule broken |
   | L6 | three sets in a loop under cat, a fourth set under one of them | no rule broken; the fourth set's element is an instance of cat |
   | L7 | L1 with the link that closed it taken out | no rule broken |
   | L8 | two sets under each other, each cut from cat's superset, an element in one | R6 on both sets, R1 and R10 on the element |
   | L8b | the same with one of the two links to cat's superset left | no rule broken |
   | L9 | three empty sets in a loop under nothing else | R6 on all three |
   | L12 | L1 with the other link of the loop taken out, the one from the set under cat's superset | no rule broken: what is left is a chain |
   | L13 | pet's and cat's supersets under each other, only pet's under word's | no rule broken |

4. **How the engine reads a loop.** Its sets are everything a superset reaches by `IS_A_SUPERSET_OF`, found with a visited set, so a loop ends the walk. A concept's instances are the elements of every set its superset reaches. So every set on a loop is below every other set on it and below itself, each holds the others' elements, and two concepts whose supersets are on one loop have the same instances (L4).
5. **No reader hangs on a loop today.** Each reader of a class thread was read at this story's base, and each ends:

   | Reader | Where | It ends because |
   |---|---|---|
   | `ancestors`, `isAbove`, `chain`, `reachedBySuperset` | `graph/_sets.js` | a visited set, one read a level |
   | the placement read | `graph/_conceptParts.js:104`, `:186-260` | each node once in the read, a `before` map in the walk |
   | the sets, elements and concepts of a thread | `graph/_walk.js:44`, `:81`, `:90`, `:153`; `_conceptParts.js:66`; `list-elements.js:38`, `:45`; `list-misfits.js:192` | a variable-length path uses a relationship once |
   | where an element goes, and what reaches a set | `graph/_elements.js:264`, `:323` | the same |
   | memberships | `graph/_memberships.js:508`, `:527`, `:670` | the same |
   | fields, enumerations, search | `graph/_fields.js:266`, `:436`, `:441`; `_enumerations.js:166`, `:171`; `search.js:39` | the same |
   | removal | `graph/_removal.js:438`, `:496`, `:542` | the same; its property walk goes a level at a time |
   | the generic walk | `src/operations/walk.js` | it never steps onto a node twice |
   | export's scope | `export/_scope.js:154`, `:205`, `:297`, `:356` | 6 levels at most, then strongly connected groups sent by tapestryKey |
   | the fifteen rules | `brain-rules/_thread.js`, `_rho.js`, `r1.js`, `r3.js`, `r6.js`, `_sorts.js` (12 levels); `word-types-hold-concept-keys.js:33`, `enumerated-value-allowed.js` (no bound) | a bound, or a relationship once a path |
   | the old rules | `rules/word-types-hold-concept-keys.js`, `relationship-type-allowed.js`, `set-has-a-parent.js` | a relationship once a path |
   | the installed firmware's relationship types (F1) | `src/lib/installedFirmware.js:137` | the same |
   | the installed firmware's rulebook (F3, which story 111 added after this ADR was written) | `src/lib/installedFirmware.js`, `RULE_ELEMENTS` | the same: it is F1's statement, with the node's name as one more column, over the graph-rule concept's class thread. It is kept as F1 is, and the sweep reads the twelve rules through a loop with it (SW27) |
   | the install | `lifecycle/_seed.js:273` (5 levels), `src/firmware/install.js:846`, `:872` (12 and 10) | a bound |
   | the class-thread pull | `src/api/concept/pullClassThread.js:144-155` | a visited set, 16 levels, 2,000 fetches |
   | the derive step | `src/lib/derivers/set.js:139-179`, `word.js:119` | 10 levels |

6. **What a walk costs is another matter.** A variable-length path that Neo4j can't prune is tried along every route that uses each link once. On one loop that is one route more than on a chain. Where several sets are each under several of the others, the routes multiply: five sets each under the other four have 30,962,482 routes from their superset. Measured on Neo4j 5.26 (the section Measured), Neo4j prunes every statement that keeps each end node once (`WITH DISTINCT`, `RETURN DISTINCT`), and those cost the same on a loop as on a chain. It doesn't prune two shapes: `count(*)` over the paths, and an `EXISTS` test. `M.reaches` (`_memberships.js:524-532`) is the first shape, and with five such sets it took 30 seconds; with six it was ended at 60. An `EXISTS` that finds nothing took 22 seconds with five. An `EXISTS` that finds its superset is quick.
7. **The suites' fakes can't show this.** `test/helpers/cypherEngine.js:902-913` walks every route for every statement and prunes none, so in the fake a dense loop is slow everywhere and a single loop nowhere. What Neo4j prunes is seen only on Neo4j.
8. **The old install's prune on a loop through a superset.** `POST /api/firmware/install` prunes, for each firmware concept whose folder has a `manifest.json`, a direct link from its superset that it also finds by a longer path (`src/firmware/install.js:846-892`). A longer path may use the direct link itself. With superset F under its own set A, F ─▶ A ─▶ F ─▶ B is a longer path to B, and F ─▶ A ─▶ F ─▶ e one to an element e. Tried on Neo4j 5.26 on 2026-12-10 with F over A, B and C, F under A, and e directly in F: the prune's two tests answer that e, B and C are each found again, so a reinstall would delete F's link to each and leave them under nothing. A loop below F that doesn't pass through F changes nothing the prune did before. Firmware 1.0.0 has 35 such concepts, `word`, `set` and `superset` among them. `lifecycle seed-firmware` has no prune.
9. **`S.firmwarePrunes` doesn't see that case.** It asks whether the superset is above a direct child through another parent (`_sets.js:434-455`). In the case above F is above B through no other parent.
10. **The race ADR 0101 left.** Two sets under each other, each also under a superset. One `graph unlink-set` takes the first out from under the superset and another the second, at once. Each locks its own set, each finds its set still reached through the other, and both commit, which leaves L8. ADR 0101 Decision 22 hands it to this story, to close before link-set allows a loop.
11. **What Neo4j does with two locks taken in opposite orders.** Tried on Neo4j 5.26 on 2026-12-10: two transactions each set a property on one node, then on the other's. Neo4j ended one with its deadlock error and the other went through. The write path runs a write inside `session.executeWrite`, which runs the work again after such an error (`src/operations/graph.js:42-63`), and a write does nothing outside its transaction, so the caller of the ended one gets the answer of the second run.
12. **The fake's `failures.meanwhile`.** It stands for another write that commits while this one waits for a lock, and it throws when this transaction has written before the lock (`test/helpers/graphFake.js:742-748`): the fake can't merge two writes.
13. **What may not change.** The owner ruled that this epic leaves `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `lifecycle/_seed.js` as they are. No suite holds a later branch to this; the review of this story's diff does.
14. **Line numbers.** They were read at `9747ff11f`, story 101's design on staging `35e6e8b03`. Story 101's code isn't on that commit, and this ADR is written against its story and ADR 0101 as if built.

## Options considered

### How the two unlink-sets are kept apart

**Option A. One lock for every unlink-set,** on a node every instance has, as each concept write locks the concept-header concept's header. It is the simplest to argue. It needs firmware installed, which unlink-set doesn't ask for today, and it queues every unlink-set of the instance behind every other.

**Option B. A lock on each superset above the set.** Two sets on one loop have the same supersets above them, so they would meet. The supersets have to be read before they can be locked, and a link-set between the read and the lock can put the set under a superset that wasn't locked.

**Option C. A lock on each node of the path by which the set is still reached,** taken after the delete, with the path read again once they are held. This is ADR 0101 Decision 22's sketch.

**Option D. The same locks taken before the delete.** The path would be read with the link left out, which ADR 0101 chose against when it chose one judging after the delete.

C is chosen. An unlink-set that takes a link away locks the set at the link's lower end first (ADR 0028 Amendment 2). So a lock on each node of the path keeps every link of the path where it is until this call commits. It needs no firmware and no node that isn't on the set's own thread, and a set directly under a superset takes no lock more than today. Its cost is Context 11: two calls whose locks cross can each hold the lock the other wants, on a loop or on a plain chain (Decision 10), and Neo4j ends one, which the write path runs again.

### The cost on a dense loop

**Option A. Leave every statement,** and record what a loop costs.

**Option B. Rewrite `M.reaches` alone.** It counts paths to answer yes or no, so it is slow on every call, found or not.

**Option C. Rewrite each statement this story may change that Neo4j doesn't prune:** `M.reaches` and three `EXISTS` tests.

C is chosen. The epic is done when every operation that walks a class thread answers on a graph that has a loop, and a read that runs for a minute hasn't answered. Each rewrite gives the same rows. The statements under `src/operations/brain-rules/` and `src/operations/rules/` can't change in this epic and stay as a named stopgap (Decision 15).

### A loop through a firmware superset that the prune covers

**Option A. Allow it.** A firmware reinstall through the old route then deletes that superset's direct elements and its other direct sets (Context 8).

**Option B. Refuse it with `firmware-prunes`,** the refusal link-set already gives a link a reinstall would undo.

**Option C. Refuse it with a new code.**

B is chosen. The cause is the same prune and the way on is the same, so a caller that switches on the code needs no new case. It is a loop the fifteen allow and link-set refuses, which is why it is under Open questions.

### Whether the answer says a loop was closed

**Option A. Say nothing.** A call that was refused `cycle` now answers `linked` like any other.

**Option B. Name the loop in the answer.**

B is chosen. An agent that puts a set under its own subset by mistake would otherwise learn it from `graph delete-set` refusing a set that looks empty. The read is the one the rule made.

## Decision

1. **link-set runs no rule.** It declares `guards: []`. `RULE`, `findRule` and the run after the MERGE go. `cycle` is no longer one of its refusals, and no refusal of link-set carries `rule`.
2. **What it now takes.** A `parent` that is `set` itself, and a `parent` at or below `set`, are linked as any other pair: a set under itself, a set under one of its subsets however far down, a concept's superset under one of its own sets, and two concepts' supersets under each other. Its other steps are as story 101 leaves them, in the same order: the lock on `parent`, `unknown-node`, `not-a-set`, `not-a-parent`, the `already-linked` repeat, `unreached-parent`, the MERGE, `firmware-prunes`.
3. **The answer names the loop.** link-set's result gains `loop`, required: null when the link closed none, and on `already-linked`. Otherwise `{ length, sets }`: how many sets are on the shortest chain from `set` down to `parent`, both counted, and the first twelve of them in that order, each `{ tapestryKey, name }`. A set under itself answers `{ length: 1, sets: [the set] }`. It is read before the MERGE with `S.ancestors` above `parent`, `S.isAbove` and `S.chain`, the walk and the order the rule's message used.
4. **The note says what a loop means.** When `loop` isn't null, `note` holds a sentence that says the link closed a loop, that every set on it is now below every other and holds its elements, and that `graph unlink-set` with the same `set` and `parent` takes the link out again. When no superset reached `set` before the link, that unlink-set is refused `not-empty`, since the link is then what reaches `set`: the sentence says so instead, and names `graph link-set` of `set` under another parent a superset reaches as the way on. link-set reads `S.reachedBySuperset` of `set` before the MERGE for it, only when the link closes a loop of two sets or more. It comes after the sentence on `concepts` when there is one. `note` is null only when `concepts` is empty and `loop` is null.
5. **`concepts` is read as before:** the concepts that reach `parent` less those that reach `set`. A link that closes a loop inside one concept brings none. A link that closes a loop of two concepts names the one the elements weren't in (L4).
6. **A loop through a superset the prune covers is refused.** After the MERGE, where `S.firmwarePrunes` reads again, link-set reads each superset at or above `parent` whose firmware concept's folder has a `manifest.json` and asks whether the link put it below itself: it is `set`, or `set` is above it. One that was below itself before the link doesn't count, as a redundancy already in the graph doesn't count today. Any that does refuses the call `firmware-prunes` (409) and rolls the link back. The words name the superset and say that a firmware reinstall would take out every element directly in it and every other set directly under it. `FIRMWARE_PRUNES`' `when` gains the case. `_sets.js` holds the read, as `firmwareLoops(read, { parent, set, before })`.
7. **The reach says its path.** `S.reachedBySuperset` answers `{ reached }` since story 101, and this story adds `path`, so it answers `{ reached, path }`. `path` is the tapestryKeys of the nodes between the node and the superset the walk found, nearest first, neither end among them: empty for a superset and for a node directly under one, null when no superset reaches it. The walk is ADR 0101 Decision 2's. Of several ways up it answers the one found first, each level's keys taken in tapestryKey order, so the same graph gives the same path.
8. **unlink-set locks the path it relies on.** After its delete, in place of ADR 0101 Decision 4's one read of the reach:
   - it reads `reachedBySuperset` of the set;
   - when no superset reaches the set, it goes on as ADR 0101 has it: `holdsOf`, then `not-empty` or `reached: false`;
   - when one does, it locks each node of `path` it doesn't hold yet, in tapestryKey order, with `S.lockNodes`, and reads the reach again;
   - it is done when a read's `path` holds no node it hasn't locked. That read was made with every node of its path locked.

   Each round locks at least one node more, so the rounds end. A set that is a superset, or directly under one, has an empty path and takes no lock and no second read.
9. **Why those locks are enough.** A class-thread link into a node goes only three ways through the operations. `graph unlink-set` with that node as `set` locks it first. `graph delete-set` of the node above it is refused while that node holds a set. `graph delete-concept` is refused while its superset holds one. So while this call holds a path's nodes, no other call can take a link of that path, and the set is reached when this call commits. The superset at the top isn't locked: the link from it to the path's last node is that node's to lose, and that node is locked.
10. **Two calls on one loop, or on a chain.** In Context 10's race each call holds its own set and asks for the other's. Neo4j ends one, and the write path runs it again once the other has committed. The second run finds its set reached by nothing and holding the other set, and is refused `not-empty`. The loop stays under one of its two supersets (L8b). When one call takes the other's lock first, the other waits and reads what the first committed.

    The same can happen with no loop at all. A call locks its own set first and the path after it, in tapestryKey order, so two calls cross whenever one's set is on the other's path. Take Cats' superset over P, P over Q and Q over A, with A and Q each under one more parent. An unlink-set of A from its other parent holds A and asks for P and Q; an unlink-set of Q from its other parent holds Q and asks for P. When P's key is below Q's, the first can hold P and wait for Q while the second holds Q and waits for P. Neo4j ends one and the write path runs it again, as in the race above, and each caller gets the answer it would have had with the calls one after the other (Measured). A later round of a call's locks is out of key order with the round before it too, since the path it reads next isn't known before. So any two unlink-sets whose locks cross may be ended and run again, loop or no loop.
11. **A write this doesn't cover.** The old routes, `import nostr` and the class-thread pull write and delete class-thread links without these locks. A loop they leave under no superset breaks R6 as it does today, and `rules check-brain` names it. `graph link-set` with one of its sets as `set` under a reached parent mends it.
12. **Undoing a loop.** `graph unlink-set` takes out any link of a loop whose removal leaves every set that holds something reached. In L1 that is the link that closed the loop (L7). The other link, from the set under the superset down to the second set, is refused `not-empty`: the second set would hold the first and be reached by nothing. A set under itself loses its link to itself and keeps its other parent. This is ADR 0101's judging and needs no change.
13. **What each answer says on a loop.** Every read answers by Context 4: each node once, every set on a loop below every other. No answer changes shape. In particular:

    | Operation | On a loop it answers |
    |---|---|
    | `graph walk` | each set once, at its distance from the nearest start; a link back to a node already met goes no further |
    | `graph list-elements` | by concept, each element once; by set, for any set on the loop, the elements of every set on it and of the sets below them; `direct` gives the set's own |
    | `graph list-sets` | each set once; `inside` names each node that holds it directly, itself when it is under itself |
    | `graph describe-concept` | its count of elements takes each once; the sets directly under its superset, and what the superset is directly under, each once. Two concepts on a loop answer the same elements |
    | `graph describe-node` | a set's or an element's concepts each once; a set's link to itself once among its outgoing relationships and once among its incoming ones, as any link from a node to itself is both |
    | `graph list-misfits` | each element judged once for each concept that reaches it |
    | `graph search` with a concept | an element in a set on the loop is found once |
    | `graph list-concepts` with `placement` | a concept that sits only under concepts that sit under it reads `outside`, its chain to the last concept reached, as written today |
    | `graph create-element`, `graph add-to-concept` with a `set` on the loop | the set is in the concept's class thread, and the element is made or added |
    | `graph create-set` with a `parent` on the loop | the set is made under it, and `threads` names each concept that reaches it once |
    | `graph move-element` | between two sets of a loop the node's concepts stay, and it moves. Where two concepts on a loop both reach both sets, the one with the lower tapestryKey is the concept it answers, as today |
    | `graph remove-from-concept` with a `set` on the loop | the links into the node from every set on the loop go, since each is below the one named |
    | `graph remove-from-concept` from one of two concepts on a loop | the node leaves both, and the answer names both |
    | `graph delete-set` of a set on a loop | on a loop of two sets or more, refused `not-empty`: it holds the next set on the loop. A dry run answers `blocked`. A set under itself is judged by what else it holds: its link to itself goes with it, so delete-set doesn't count it. Empty but for that link, it is deleted, and a dry run answers `would-delete` |
    | `graph delete-concept` of one of two concepts on a loop | refused `not-empty`: its superset holds the other's |
    | `graph link-set` | Decisions 2 to 6 |
    | `graph unlink-set` | Decisions 8 and 12 |
    | `rules check-brain` | no finding on a set of a loop a superset reaches; R6 for each set of a loop none reaches (L8, L9). After a loop of two concepts, `word-types-hold-concept-keys` names each element whose wordTypes lack the other concept's key, as `rules check` does |
    | `rules check` | each node judged once. After a loop of two concepts, `word-types-hold-concept-keys` names each element that lacks the other concept's key, as after any link between two concepts |
    | `export nostr` | each letter once; the sets of a loop name each other, so they go out together, by tapestryKey |
    | the class-thread pull | each of a peer's sets fetched once, the loop's links merged, `truncated: false` |
    | the derive step's cached JSON | a set on a loop lists itself among its indirect sets and its indirect parents |

14. **Four statements are rewritten so that Neo4j takes each node once.** Each gives the rows it gives today:
    - `M.reaches` (`_memberships.js:524-532`): the anchor taken once (`WITH DISTINCT a`) before it is counted. `graph add-to-concept`, `graph remove-from-concept` and `graph move-element` call it.
    - `reachedBy` (`_walk.js:80-82`), `graph list-misfits`' test that some concept reaches a node; `graph search`'s test that a concept reaches a node (`search.js:39`); and `_enumerations.js:166`'s test that a superset's thread holds a value. Each `EXISTS` over a variable-length path becomes a subquery that takes each superset or set once and then tests it, the form measured in Measured.

    The build profiles each on Neo4j 5.26 and records the operator and the hits. One that can't be brought to the pruning expand with the same rows stays as it is and is named in Measured.
15. **A named stopgap: the statements this epic may not change.** `rules check-brain` reads with `EXISTS` over 12 levels (`brain-rules/_thread.js`, `r1.js`, `r3.js`) and with no bound (`enumerated-value-allowed.js:57`, `:99`), and the old `word-types-hold-concept-keys` likewise. On a hit they are quick. On a miss under five sets that are each under the other four, the bounded one read 15 million times and took a second for one node; the unbounded one is Context 6's 22 seconds. They are replaced when the task that may change those folders rewrites them as Decision 14 does. Until then `rules check-brain` is slow on a graph that has such a loop and a node under it that no concept reaches.
16. **The sweep.** One suite makes loops with link-set and calls every operation of Decision 13 over them, each with its expected answer, inside a time bound. A second test reads the source: every file under `src/operations/` (the two rules folders aside), `src/api/concept/pullClassThread.js` and `src/lib/installedFirmware.js` that holds a variable-length class-thread path, or calls `S.ancestors`, `S.parentsOf`, `S.reachedBySuperset`, `S.childrenOf` or `_elements.js`'s `conceptsReaching`, must be on the suite's list with the operations that run it and its count of such paths, and each of those operations must have a call in the sweep. A path is seen with or without a variable, with one type or a list of them, and with the class thread's type given as its name or as any expression that ends in `PROP`. A reader added later fails that test until it joins, and a listed file that gains a path fails it until its count changes. `src/lib/installedFirmware.js` holds two such paths, F1 and F3, and the sweep runs F3 by `rules list-rules` over a rulebook on a loop.

    The test's header names what it can't see: a walk written another way (a loop of its own over one-hop reads, a type from a name that doesn't end in `PROP`, a statement put together from text kept elsewhere), and any file outside the three places it reads, such as the derive step under `src/lib/derivers/` (which the sweep runs), the old routes under `src/api/` and `src/firmware/`. The count says how many paths a file holds, not which: a path swapped for another leaves it unchanged.
17. **The rule's file stays, loaded and unused.** `src/operations/rules/class-thread-acyclic.js` isn't touched, and its suite passes as it is. It requires `S.ancestors`, `S.isAbove` and `S.chain`, which stay in `_sets.js` and which Decision 3 uses. `rules check` goes on naming the rule `no-scan`, which is still true of its file, and a call that names it is refused `not-checkable` as today. `rules list-rules` and `docs/GRAPH_RULES.md` go on saying rule 5 refuses with `cycle` and that link-set's guard enforces it. That is the stopgap the owner accepted for rule 6 (ADR 0101 Decision 23), and the task that rewrites the rulebook ends it.
18. **The words.** link-set's description drops its sentence on a cycle and gains one that says a set may go under one of its own subsets, what `loop` and `note` then say, and what a loop means. Its header comment and `_sets.js`'s first lines stop naming the rule as a guard. The catalog's `link-set` row says the same and no longer says "Refuses by the rule". The CLI skill's paragraph on `graph link-set` gains two sentences: a link may close a loop, which the answer's `loop` names, and `graph unlink-set` takes it out. unlink-set's description says that on a loop the link to take out is the one whose removal leaves each set reached. No new or changed text names a task id or a person.
19. **Earlier ADRs.** Once this ADR is accepted, the story adds an Amendment section to ADR 0028 (Decision 3 and the rule's part of Decision 9 are replaced by Decision 1 here; Decision 6 gains Decision 6 here), to ADR 0072 (the answer gains `loop`, and `note` is null only without both) and to ADR 0101 (Decision 2 gains `path`; Decision 4's read after the delete becomes Decision 8 here; Decision 22 is closed). Each points here, and the text above each amendment stays.

## Consequences

- **A set may go under one of its own subsets.** Every set on the loop then holds the others' elements, and every concept that reached one reaches all. This is what the firmware's rules allow, and the answer says it happened.
- **`cycle` is gone from link-set.** A caller that switched on it sees `linked`, with `loop` not null. No link-set refusal carries `rule` any more.
- **A loop can't be deleted set by set.** `graph delete-set` refuses each set of a loop of two sets or more, since each holds another. The loop comes apart with `graph unlink-set` first. A set under itself and holding nothing else is deleted, its link to itself with it.
- **A loop of two concepts makes them one extension.** Each element must fit both schemas, `rules check` asks each for both keys, and `graph remove-from-concept` from either takes the node out of both. `graph delete-concept` of either is refused until the loop is unlinked.
- **A loop through `word`'s superset, or any firmware superset whose folder has a manifest, is refused,** by Decision 6. Before story 104 no user concept is under word's superset, so word's superset under a user's is no loop and is taken as today. After story 104 it is one, and is refused.
- **Two link-sets at once that together close a loop through such a superset** aren't seen by either: each reads a graph without the other's link. The same was true of the rule's run after the write, which saw only a link that shared an end. No pair of calls is known to do this.
- **unlink-set takes more locks.** A set two or more sets below its superset locks each set between. Two unlink-sets whose paths cross wait for each other, and when their locks cross, on a loop or on a plain chain (Decision 10), Neo4j may end one and the write path run it again. The caller sees one answer, later.
- **Depth.** `rules check-brain` reads a set as at most 12 sets below a superset. A loop doesn't change that: the nearest way down from the superset counts.
- **Cost.** A single loop costs a read what a chain of the same sets costs. After Decision 14 the operations' own reads stay so on a dense loop, as far as Neo4j prunes them. The reads that undo a loop (`graph unlink-set`, `graph link-set`, `graph describe-node`, `graph list-sets`) walk a level at a time or keep each node once, and were never slow. Decision 15's reads stay slow on a miss.
- **The rulebook and the rule's file are out of step with link-set,** as Decision 17 says, until the rulebook is rewritten.
- **Firmware reinstall required?** No. No firmware file changes.

## Measured

On 2026-12-10, on a stock Neo4j 5.26.35 container with a 512 MB heap (the instance pins 5.26.10). Each shape hangs under a concept of its own, one element in each set. `chain 50` is 50 sets each under the one before. `ring 50` is the same with the last set over the first. `two-way 20` is 20 sets in a row, each also under the next. `dense n` is n sets each under every other, the first under the superset. The figures are database hits from `PROFILE`. "Routes" is how many paths from the superset use each link once, counted outside Neo4j.

| Shape | Routes | A concept's sets, each once | Its elements, each once | An element's concepts | `EXISTS`, found | `EXISTS`, not found | `M.reaches` today |
|---|---|---|---|---|---|---|---|
| chain 50 | 51 | 207 | 409 | 262 | 160 | 160 | 158 |
| ring 50 | 52 | 209 | 413 | 264 | 161 | 164 | 162 |
| two-way 20 | 211 | 125 | 245 | 150 | 477 | 830 | 828 |
| dense 4 | 5,252 | 41 | 77 | 50 | 26 | 33,854 | 27,348 |
| dense 5 | 30,962,482 | | | | | 221,421,893 (22.7 s) | 190,867,323 (30.0 s) |
| dense 6 | over 200,000,000 | 81 | 157 | 92 | 32 | ended at 60 s | ended at 60 s |

The three columns that keep each node once ran as `VarLengthExpand(Pruning,BFS,All)`. The last three ran as `VarLengthExpand(All)`.

| Statement | dense 4 | dense 5 |
|---|---|---|
| `M.reaches` with the anchor taken once | 47 | 66 |
| the `EXISTS` up from an element, as a subquery that takes each superset once | 49 | 68 |
| `EXISTS` over 12 levels, not found, as `rules check-brain` reads | 67,281 | 15,229,662 (1.1 s) |
| the same, found, on dense 6 | | 62 |

The build measured the rest on 2026-12-11, on a stock `neo4j:5.26` community container (5.26.35), started for the trial and removed after it.

**Decision 14's four statements as rewritten.** `ring 50` and `dense 6` as above, each with a copy under no superset for the case that finds nothing. All four ran as `VarLengthExpand(Pruning,BFS,All)` on both shapes, each answered under 300 ms, and each gave the answer its case calls for. The figures are database hits from `PROFILE`, from the run saved in `engineering-team/audits/link-set-allows-a-loop/profile-2026-12-11.txt` (a fresh container, 2026-12-11, after the review).

| Statement | ring 50, found | ring 50, not found | dense 6, found | dense 6, not found |
|---|---|---|---|---|
| `M.reaches` | 438 | 434 | 310 | 306 |
| `reachedBy` (`graph list-misfits`) | 263 | 254 | 91 | 82 |
| `graph search`'s concept test | 264 | 254 | 92 | 82 |
| the enumeration reads' `held` | 166 | 306 | 96 | 90 |

The build's own run, whose output wasn't kept, gave the same figures but for `M.reaches`, which read 227 hits more on each case (665, 661, 537, 533) with the same operators. A second run on the fresh container gave the saved figures again, `graph search`'s test one hit more on two cases. What the build's database held beyond the two shapes isn't known, and the difference wasn't traced further. On dense 6 the old `M.reaches` and an `EXISTS` that finds nothing were each ended at 60 s. On ring 50 the rewritten `M.reaches` reads 438 hits where the old one read 162 in the table above. This run's graph held both copies of each shape and an index on tapestryKey, and the old statement wasn't run on it, so the two figures are left uncompared.

**unlink-set's reads and locks**, counted at the write path's transaction on Neo4j: a set `x` under Cats' superset and under a second parent, unlinked from Cats.

| Where the second parent leaves `x` | Reads after the delete | Lock statements after it | Nodes locked after it |
|---|---|---|---|
| directly under another superset (1 level below) | 2 | 0 | 0 |
| 5 levels below Cats' superset | 12 | 2 | 4 |
| 15 levels below it | 32 | 2 | 14 |

Before its delete each call made 6 reads and the two statements of the lock on `x`. A reach of a set k levels below reads k + 1 times (ADR 0101's Measured), and a set with a path reads the reach twice, 2(k + 1) in all.

**Two calls that take two locks in opposite orders.** Each pair was started together through `callOperation` and the write path, on the story suites' loop seed: the first four pairs ten times each, five with 150 ms before each statement, so that each call held its first lock when the other asked for it, and five with no wait; Context 10's race twenty times, ten of each.

| Pair | Runs | One call ended by `DeadlockDetected` and run again | What the callers saw |
|---|---|---|---|
| two `graph add-to-concept`, each naming the other's set as `node` | 10 | 10 | both `made-elsewhere` (409) |
| `graph create-element` with `set` S beside `graph add-to-concept` with `node` S | 10 | 10 | `created`, and `made-elsewhere` |
| `graph create-element` with `set` S beside `graph remove-from-concept` with `node` S | 10 | 9 | `created`, and `made-elsewhere` |
| `graph move-element` of A to B beside B to A, each `to` an element | 10 | 10 | both `not-a-set` (409) |
| Context 10's race: two `graph unlink-set` on Knot, Knot A and Knot B each from Cats | 20 | 20 | one `unlinked` with `reached: true`, the other `not-empty`; the loop stayed under Cats by the other link |

No caller saw an error or a 500. The run that wasn't ended had calls that didn't overlap. A call that was run again answered about a second later than the other (0.9 to 1.3 s with no wait, against 40 to 110 ms), the driver's wait before it retries. In the race the call run again found its set reached by nothing and holding the other, and was refused, as Decision 10 has it.

**Two unlink-sets on a chain with no loop** (Decision 10's second paragraph), tried after the review on 2026-12-11 on a fresh `neo4j:5.26` community container (5.26.35), removed after it. The story suites' loop seed, with Cats' superset over P, P over Q and Q over A, Cats' superset over X1 and X1 over X, X over Q, and Dogs' superset over A; P's key below Q's. One call takes A from Dogs' superset, so its path after the delete is Q then P, which it locks as P then Q; the other takes Q from X, so its path is P. The output is saved in `engineering-team/audits/link-set-allows-a-loop/chain-pair-2026-12-11.txt`.

| Timing | Runs | One call ended by `DeadlockDetected` and run again | What the callers saw |
|---|---|---|---|
| 150 ms before each statement of the first call, 300 ms before each of the second, so the first holds P when the second asks for it | 5 | 5, the second each time | both `unlinked` with `reached: true`; A under Q and Q under P |
| 150 ms before each statement of both | 10 | 0 | the same; the second call's walk is one read shorter, so it held P first and the first waited |
| no wait | 10 | 0 | the same |

So a plain chain deadlocks too, as the code reads, and it ends as on a loop: Neo4j ends one call and the write path runs it again. Both callers got the answer they would have had one after the other.

## Out of scope

- Any change under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, to `docs/GRAPH_RULES.md` or to `src/operations/catalog/lifecycle/_seed.js`.
- The old install's prune itself (Context 8). Decision 6 keeps link-set from making the graph it harms.
- R10, and link-set's `firmware-prunes` when a link from word's superset becomes redundant: story 104.
- The old routes, `import nostr` and the class-thread pull, which can make a loop under no superset.
- Putting `class-thread-acyclic` on the list of retired rules. It has no scan, and `no-scan` is what `rules check` says of it.
- The derive step's cached JSON and `cache rebuild`.

## Open questions

Three points are new and are the owner's to rule on. Under his standing instruction of 2026-12-10 the story builds each as proposed, and each is listed here for his review.

1. **Decision 6.** link-set refuses a loop through a firmware superset the old install's prune covers. The fifteen allow that loop, and the breakdown says link-set accepts a loop. Proposed: refuse, since the other choice lets one reinstall delete the superset's direct elements and sets.
2. **Decision 3.** link-set's answer gains `loop`. Proposed: yes.
3. **Decisions 14 and 15.** This story rewrites four statements in files of `graph add-to-concept`, `remove-from-concept`, `move-element`, `list-misfits`, `search` and the enumeration reads, and leaves the like statements of `rules check-brain` slow on a dense loop until the folders it may not touch are opened. Proposed: as decided. The narrower choice is `M.reaches` alone.

## Implementation notes

- **`src/operations/catalog/graph/link-set.js`:** `guards: []`; `RULE` and the `findRule` import go; lines 129-131 go; `loop` in the result schema, required and nullable; the loop read before the MERGE, with an `S.ancestors(read, parent, { nodes })` of its own; `noteOf` takes the loop; `S.firmwareLoops` before the MERGE for `before` and after it beside `firmwarePrunes`; the description's third paragraph. As built, the transaction walks above `parent` with `S.ancestors` five times, three before the MERGE (the loop, `firmwarePrunes` and `firmwareLoops`) and two after it; no walk is shared.
- **`src/operations/catalog/graph/_sets.js`:** `firmwareLoops`; `reachedBySuperset`'s `path`, kept in the walk as a map from each node to the child it was found through; the header comment. `ancestors`, `isAbove` and `chain` stay.
- **`src/operations/catalog/graph/unlink-set.js`:** Decision 8's rounds after the delete; the description's sentence on a loop. Both `already-unlinked` returns read the reach once and lock nothing, since they write nothing.
- **`src/operations/catalog/graph/_memberships.js`, `_walk.js`, `search.js`, `_enumerations.js`:** Decision 14, one statement each.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** rows `link-set` and `unlink-set`.
- **`clients/cli/skill/SKILL.md`:** the paragraph that begins "To put one concept under a broader one".
- **The fake graph.** Whether `graphFake.js` runs `S.lockNodes` after a DELETE in one transaction, and whether `failures.meanwhile` can be given a graph that already holds this transaction's delete, was not checked. The test designer adds what is missing and says so in the plan.

## Amendment 1 (2026-12-11, story graph-operations-first-slice #104): word's superset

The consequence on word's superset holds, by ADR graph-operations-first-slice/0104 Decision 8. With create-concept's link, every concept made since is under word's superset, so word's superset under a concept's superset is a loop through word's, and link-set refuses it `firmware-prunes` through `S.firmwareLoops`, which is unchanged. The Out of scope line on `firmware-prunes` for a link from word's superset is closed by ADR graph-operations-first-slice/0104 Decision 7. The text above stays as it was written.
