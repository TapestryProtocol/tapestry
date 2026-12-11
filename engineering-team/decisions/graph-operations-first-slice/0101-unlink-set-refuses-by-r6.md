# ADR 0101: unlink-set refuses by R6, and set-has-a-parent leaves rules check

**Status:** Accepted (the owner, 2026-12-10)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.md`
**Builds on:** ADR graph-operations-first-slice/0028 (Decisions 4, 5 and 9, Amendments 2 and 3: unlink-set, its guard, its lock), 0027 (Decision 4, the parent create-set takes; Decision 5, its lock), 0050 (the reasons in `notRun`), 0053 (Decision 6, the scan of rule 6; Decision 7, the install's own list of rules), 0061 (R6 in `rules check-brain`, and its bound of 12 sets), 0020 and 0022 (where an element goes), 0023 (move-element)

## Context

1. **The rule that was dropped.** The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. `set-has-a-parent`, the old rule 6, isn't among them. It asked that every set be directly under a superset or a set. R6 asks something else: every `HAS_ELEMENT` and `IS_A_SUPERSET_OF` link starts at a set, where a set is a superset or a node below one by `IS_A_SUPERSET_OF`. A node with no parent that holds nothing breaks no rule of the fifteen.
2. **Where the old rule still runs.** `graph unlink-set` names it as its guard and runs it again after its delete (`unlink-set.js:20`, `:65`, `:99-103`). `rules check` runs its scan with the two other rules that have one (`_rules.js:86-100`). `rules repair` takes its violations and leaves each with a way on (`repair.js:74`). `lifecycle seed-firmware` runs it over the nodes it installs (`_seed.js:743`, `:779`).
3. **What the firmware specification's engine says.** Its `check` was run on 2026-12-10 over the specification's own graph (165 nodes, 326 triples, no rule broken) with a concept `cat` added and the cases below. Each line is the engine's whole answer.

   | Case | The graph | The engine |
   |---|---|---|
   | O1 | a set with no parent, holding nothing | no rule broken |
   | O2 | a set with no parent and one element | R1 and R10 on the element, R6 on the set |
   | O2b | the same, the element also an element of cat's superset | R6 on the set |
   | O3 | a set with no parent and one subset | R6 on the set |
   | O4 | a set that kept one of two parents, with an element | no rule broken |
   | O5 | two sets in a loop, one under cat's superset, with an element | no rule broken |
   | O6 | two sets in a loop, under nothing else | R6 on both |
   | O7 | a set under itself and under nothing else | R6 on it |
   | O8 | a set under itself and under cat's superset | no rule broken |
   | O9 | a concept's superset under no parent, with an element | R10 on the element; R6 holds |
   | O10 | a set with no parent given an empty set as its subset | R6 on the parentless one |
   | O11 | a set with no parent put over a concept's superset | R6 on the parentless one |
   | O12 | a set whose only parent is an element, holding an element | R1 and R10 on the element, R6 on the parent and the set |
   | O12b | the same, holding nothing | R6 on the parent alone |
   | O13 | a set fourteen sets below cat's superset, with an element | no rule broken |
   | O14 | a parentless empty set linked under cat's superset again, then given an element | no rule broken |
   | O16 | a set P cut from its only parent while it holds a set that holds an element | R1 and R10 on the element, R6 on P and the set under it |

   The engine reads no labels. A superset is a node an `IS_THE_CONCEPT_FOR` link ends at, and its sets are everything below one, however far and around whatever loop.
4. **The parentless empty node in the engine.** In O1 the node is still an element of the set concept's superset, so R1 holds for it. R9 judges only the sets the engine derives, and a node no superset reaches isn't one of them, so R9 says nothing of it. Nothing in the fifteen asks that every instance of the set concept be a set: R5 asks that of the superset concept's instances alone.
5. **How the operations tell a set.** `S.kindOf` reads labels and the address: `Superset`, or `Set`, on a node that has a `uuid` (`_sets.js:138-144`). `S.requireEnds` and `S.requireParent` refuse on `kindOf` and read no parent (`_sets.js:250-261`, `:495-507`). Read on staging `13e1a99ae`: a node labelled `Set` with an address and no parent is accepted as `set` and as `parent` by both.
6. **How the delete works on such a node.** `graph delete-set` takes a node when `kindOf` says `set` and one of its concepts, read through `HAS_ELEMENT`, is firmware's set concept (`delete-set.js:106-112`). It reads the node's parents only to list them. A parentless empty set is deleted as any other.
7. **Which writes put something under a set.** Read from the code:
   - `graph create-set` reads its parent with `requireParent`, by label. It takes a parent in no class thread, and `create-set.test.js` CS8 holds that it does.
   - `graph link-set` reads its parent with `requireEnds`, by label.
   - `graph move-element` reads `to` by label (`move-element.js:213-219`), then asks for a concept, other than word and graphContext, whose class thread reaches both `from` and `to`, and refuses `different-concepts` when there is none (`:222-259`). No concept's class thread reaches a node no superset reaches, so such a `to` is refused there.
   - `graph create-element` and `graph add-to-concept` take a `set` only when the named concept's class thread reaches it: `X.whereTo` refuses `not-in-class-thread` (`_elements.js:283-296`), and `M.anchorOf` reads the same (`_memberships.js:327-341`). With no `set` the element goes under the concept's superset, found through its header's `IS_THE_CONCEPT_FOR` link. So neither can put an element under a node no superset reaches. All three of these reads go through `X.conceptsReaching`, which walks up from the set to a node labelled `Superset` that a concept header points to.
   - `graph add-relationship` refuses both class-thread types (`relationship-type-allowed.js:39`, `:53`).
   - `import nostr` records a letter's claims as they stand (`import/_letters.js:574-576`, `:631-632`). An `n` tag makes a `HAS_ELEMENT` link from the set it names, an `s` tag a class-thread link from the parent it names, and a newer version of a letter takes out the links its older tags claimed and its own don't. It asks nothing about reach and takes no set's lock. So a letter can put an element under a node no superset reaches, and a newer version can take a set's last parent away whatever the set holds. This ADR leaves it as it is (Consequences).
8. **The locks today.** unlink-set locks its set before it reads (ADR 0028 Amendment 2). create-set locks its parent (ADR 0027 Decision 5). link-set takes no lock. create-element locks the concept's header, add-to-concept the node and the header, move-element the node.
9. **The reasons `rules check` gives.** `coverageOf` names each rule a check didn't run as `not-loaded`, `no-code`, `no-scan` or `not-asked` (`_rules.js:380-390`, ADR 0050). A rulebook entry whose status is `retired` is left out of `notRun` altogether; no entry has that status today.
10. **What may not change.** The owner ruled that this epic leaves `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `lifecycle/_seed.js` as they are, and that the install goes on running `set-has-a-parent` until the rulebook is rewritten. No suite holds a later branch to this: `firmware-set-links.test.js` FL15 judges the merge of the story that wrote it and no other. The review of this story's diff does.
11. **The owner's rulings this ADR works from** (2026-12-10): unlink-set's refusal code becomes `not-empty`; create-element, create-set, add-to-concept and link-set refuse a parent no superset reaches; `rules check` gives `retired` as the reason it didn't run a dropped rule.
12. **The owner's rulings on this ADR** (2026-12-10, after it was proposed). Each point it raised was ruled as proposed: create-set and link-set get the new refusal, and create-element and add-to-concept keep theirs and gain a lock, which meets the ruling on the four writes; `rules repair` retires `set-has-a-parent` in this story; unlink-set's answer gains `reached`; the race of two unlink-sets on one loop is story 102's; another author's element counts as held. The two stopgaps under Consequences are accepted until the rulebook is rewritten.
13. **Line numbers.** They were read at staging `13e1a99ae`. None of the files cited changed up to `35e6e8b03`, the commit this story's branch now stands on.

## Options considered

### How unlink-set judges

**Option A. A guard before the write and a second run after it, as today.** The guard would need the walk above the set with one link left out, and the run after the delete the same walk without that argument. Two judgings, one of them before the lock.

**Option B. One judging, after the delete, under the lock.** The operation takes the link out, then asks whether a superset still reaches the set. If none does and the set holds anything, it refuses, and the transaction rolls the delete back, as the second run does today.

B is chosen. It reads the graph as the call would leave it, so there is no link to leave out of a walk and no second answer that could differ from the first. The guard ran before the lock, which is why ADR 0028 Decision 9 added the second run.

### How the walk is read

**Option A. One Cypher statement,** a variable-length path up from the set to the end of an `IS_THE_CONCEPT_FOR` link. On a graph with no loop it is one read. On a set that nothing reaches it must try every path above the set before it answers, and a dense loop has many.

**Option B. A level at a time, with a visited set,** as `S.ancestors` walks today. One read a level, each node read once.

B is chosen. Story 102 lets link-set make loops, and the case this guard exists for, a set nothing reaches, is the one where A is slowest.

### The code for a parent no superset reaches

**Option A. `not-a-parent`,** which create-set and link-set give a node that isn't a set by its labels. By the firmware's rules a node no superset reaches is no set, so the code would be true. Its words tell the caller to pass a set or a superset, and here the caller did: the way on is to link the node under a parent first.

**Option B. `not-in-class-thread`,** which create-element gives a set outside the named concept's class thread. create-set and link-set name no concept.

**Option C. A new code, `unreached-parent`.**

C is chosen. A caller that switches on the code learns what to do next: link the node under a parent, or delete it. The other two codes would each send it the wrong way.

### What `rules check` does when a call names the retired rule

**Option A. Run it.** The check would then flag, at the caller's asking, a node the fifteen allow, with a way on that tells the caller to link it.

**Option B. Refuse `not-checkable`,** as it refuses a rule with no scan, with words that say the firmware's rules dropped it and name `rules check-brain`.

B is chosen.

## Decision

1. **Reached.** A node is reached when an `IS_THE_CONCEPT_FOR` link ends at it, or at a node above it by `IS_A_SUPERSET_OF` links, any number of them. This is the engine's reading and `rules check-brain`'s `isSet` (`brain-rules/_thread.js`), with no bound on the depth. Labels aren't read: a node labelled `Superset` that no header points to isn't a superset for this, and the walk passes through whatever node a class-thread link starts at, as `S.parentsOf` reads one today (never a change entry).
2. **One shared read.** `_sets.js` gains `reachedBySuperset(read, key)`, which answers `{ reached }`: whether the node is reached. No operation reads which superset the walk met, so the answer doesn't say. It walks up a level at a time over the keys not yet visited. Each level is one read, which gives each key's parents and whether an `IS_THE_CONCEPT_FOR` link ends at the key. It stops at the first such key. The visited set ends it on a loop, so a loop cut off from every superset answers `reached: false` after each of its nodes is read once.
3. **What a node holds.** `_sets.js` gains `holdsOf(read, key)`: how many nodes the node's `HAS_ELEMENT` links run to and how many its `IS_A_SUPERSET_OF` links run to (change entries left out), and the first five of each by tapestryKey, with their names. A node counts once, though older paths could make two copies of one link, so the count and the names agree. Every such node counts, whoever wrote it (Decision 21), and a link from the node to itself counts as a subset (O7). Both relationship types are the names the reader gives them (ADR 0093).
4. **unlink-set.** It has no guard and names no rule. Its steps, in order: the lock on the set; `unknown-node`, `not-a-set`, `not-a-parent`; `already-unlinked` when no link runs from the parent; `firmware-link`; `peer-link`; the delete; `already-unlinked` when a racing call took the link first; then `reachedBySuperset` of the set. When the set is reached the call is done. When it isn't, `holdsOf` is read, and a set that holds anything is refused `not-empty` (409), which rolls the delete back.
5. **The refusal's words.** `not-empty` names the set, the parent it stays under, how many elements and how many sets it holds and the first five, and the way on: link it under another parent first with `graph link-set`, or empty it. It carries `input: 'set'` and no `rule`. `last-parent` is no longer one of unlink-set's codes.
6. **The answer says whether the set is still reached** (the owner's ruling). unlink-set's answer gains `reached`, a boolean, on both outcomes. Without it a caller would learn that its set is no longer a set only from the next write that refuses it. `false` after `unlinked` means no superset reaches the set now and it holds nothing: no class thread reaches it, `graph link-set` puts it under a parent again and `graph delete-set` deletes it. A repeat of the call that left it so answers `already-unlinked` with `reached: false`. On `already-unlinked`, `false` can also be a set an old route left unreached that holds elements or sets; `graph link-set` under a parent a superset reaches mends it.
7. **A concept's superset.** An `IS_THE_CONCEPT_FOR` link ends at it, so it is reached with no step, and unlink-set takes it out from under its last parent whatever it holds (O9, as today). R10 is story 104's.
8. **What the node is afterwards.** A set taken out from under its last parent keeps its labels, its address, its key and its `HAS_ELEMENT` link from the set concept's superset. It is an instance of the set concept and no set by the firmware's rules, which the fifteen allow (Context 4). `S.kindOf`, `S.requireEnds` and `S.requireParent` don't change, so it is still accepted as `set` by link-set and unlink-set and deleted by delete-set. As a `parent` it is refused by Decision 9.
9. **Writes under a node no superset reaches.** `_sets.js` gains the refusal `UNREACHED_PARENT`, code `unreached-parent`, 409, and `requireReached(read, node, input)`, which calls `reachedBySuperset` and refuses with it, naming the node, saying no superset reaches it, and giving the way on: `graph link-set` to put it under a superset or a set one reaches, or `graph delete-set`. Two writes call it:
   - `graph create-set`, on `parent`, after the repeat is looked for, so a repeat answers `already-exists` as today;
   - `graph link-set`, on `parent`, after the `already-linked` repeat, so a repeat never refuses, as ADR 0028 Decision 1 has it. An unreached node as `set` is taken: linking it under a reached parent is how it becomes a set again.
10. **create-element, add-to-concept and move-element** (the owner's ruling: this meets the ruling on the four writes). They refuse such a set already, by the reads described in Context 7: the first two with `not-in-class-thread`, move-element with `different-concepts`. Their refusals don't change and they don't call `requireReached`: a call would add a read whose refusal can never be given, since a set some concept's class thread reaches is reached. The story's tests hold the three refusals for a set no superset reaches.
11. **The locks.** A write that puts something directly under a node takes that node's lock before it reads whether the node is reached, so that it and an unlink-set of the same node go one after the other:
    - link-set locks `parent`, its first lock, before anything in `apply` reads. Its guard, `class-thread-acyclic`, reads before `apply` runs: it judges cycles, which the lock doesn't bear on;
    - create-set locks `parent` already;
    - create-element and add-to-concept lock `set`, when one is given and isn't the concept's superset, after the locks they take today and before `whereTo` or `anchorOf` reads;
    - move-element locks `to` after the node's lock and before it reads `to`.
    unlink-set's own lock is unchanged.
12. **The retired rules, in one place.** `catalog/rules/_rules.js` gains `RETIRED`, a frozen list of the rules the fifteen dropped that `rules check` and `rules repair` no longer run. This story puts `set-has-a-parent` on it. Story 106 adds `property-has-one-parent` to the same list, and changes nothing else to retire it from the check.
13. **`rulesNamed` answers the same rules.** `_rules.js` gains `rulesAsked(names, input)`, which `rules check` and `rules repair` call where they call `rulesNamed` today. With no names it answers `rulesNamed()` less the retired rules. A name on `RETIRED` is refused `not-checkable`, with words that say the firmware's rules dropped the rule, that neither the check nor the repair runs it, and that `rules check-brain` judges the fifteen. Any other name goes to `rulesNamed`. One sentence of `rulesNamed` changes, and no answer: its `not-checkable` refusal for a rule with no scan lists the rules a check runs, and that list leaves the retired rules out. The install names three rules that each have a scan, so it never meets that sentence.
14. **`retired` in `notRun`.** `coverageOf` takes the retired list (`RETIRED` when none is passed) and gives `retired` as the reason for a rule on it that has code and didn't run. `not-loaded` and `no-code` come first, as they say more about the file. `NOT_RUN`'s `why` gains the value. So `rules check` names `set-has-a-parent`, number 6, `retired`, on every call, also when the call named other rules.
15. **`rules repair`** (the owner's ruling: in this story, where the breakdown left it out). Left as it was, it would go on listing parentless empty sets with a way on that says to link them. A `violation` whose rule is retired, or `rule: 'set-has-a-parent'`, is refused `not-checkable` through `rulesAsked`. An id of a `set-has-a-parent` violation taken before this change is refused the same way.
16. **`rules list-rules`.** `checked` is false for a rule on `RETIRED`. Its other fields come from the rule's file and the rulebook, which this story leaves alone.
17. **The install's check.** `lifecycle seed-firmware` calls `X.rulesNamed([...SEED_RULES])` (`_seed.js:779`). `rulesNamed` doesn't read `RETIRED`, so the call answers the same three rules and the install runs `set-has-a-parent` over its own nodes as before. `_seed.js` doesn't change, and no seed test changes.
18. **The cursor.** `rules check`'s cursor version stays. A cursor from a call that named no rules was made over three rules, so its fingerprint no longer matches and it is refused `invalid-cursor`, as a cursor for other rules is.
19. **The words.** unlink-set's description, its header comment and `_sets.js`'s say R6 and no longer name the rule. `rules check`'s description counts two rules run and ten not run, one of them `retired`, and says what `retired` means. `rules repair`'s description drops its sentence on `set-has-a-parent`. `NOT_CHECKABLE`'s `when` covers a retired rule and still names `rules check-brain`. The catalog's rows for unlink-set, link-set, create-set, check and repair follow. Comments in `remove-from-concept.js:9` and `delete-set.js:8` that describe the old refusal are reworded. No new or changed text names a task id or a person.
20. **Earlier ADRs.** Once this ADR is accepted, the story adds an Amendment section to ADR 0028 (Decisions 4 and 9 and Amendment 3 item 2 are replaced by Decisions 4 to 6 here), to ADR 0027 (Decision 4: a parent no superset reaches is refused), to ADR 0050 (a fifth reason) and to ADR 0053 (Decision 6: the check no longer runs rule 6's scan). Each points here, and the text above each amendment stays.
21. **Another author's element counts as held** (the owner's ruling). A peer's claim under the owner's set keeps the owner from taking that set out from under its last parent. R6 reads no author, and the way on is to link the set under another parent first.
22. **The loop race is story 102's** (the owner's ruling). Two unlink-sets on one loop can together leave it unreached (Consequences). Story 102 closes that before link-set allows a loop, and its ADR says how. One way: after its delete, unlink-set locks each node on the path by which its set is still reached, in key order, and reads the path again. This story doesn't build it, since the lock order needs the loop cases story 102 seeds.
23. **Two stopgaps, accepted until the rulebook is rewritten** (the owner's ruling). `rules list-rules` and `docs/GRAPH_RULES.md` go on saying rule 6 refuses with `last-parent`, and the install's `rulesCheck.rules` goes on naming a rule `rules check` calls `retired`. Consequences says what each looks like and what ends it.

## Consequences

- **An empty set can leave its last parent.** It can then be linked under another parent or deleted. Before, the only way to move a set with one parent was to link it under the new one first.
- **A set that holds anything can't be left unreached.** The refusal names what it holds.
- **`last-parent` is gone from unlink-set.** A caller that switched on it sees `not-empty` in the cases that are still refused, and a success in the cases that were refused for an empty set. The refusal no longer carries `rule`.
- **create-set no longer takes a parent in no class thread.** ADR 0027's AC4 allowed it and CS8 tested it. Such a parent is refused `unreached-parent`.
- **Old data.** A set an old route left under no parent, holding elements, breaks R6 today and still does. No call here mends it by itself. `graph link-set` with that node as `set` under a reached parent does, and is taken. unlink-set of a link that isn't its last answers by the same test as any other.
- **An element an old route put above a set** (O12, O12b). The walk passes through it and finds no superset, so a set whose only other parent is such a node is unreached without its real parent. With an element it is refused; empty, it is taken out, and R6's finding on the element above it is what it was before the call.
- **A trust-pipeline card set as a parent** counts the same way: the walk passes through it, and one with no parent reaches nothing. UL21's set holds an element and stays refused.
- **Depth.** The walk has no bound. `rules check-brain` reads a set as at most 12 sets below a superset (ADR 0061). An element under a set 13 or more sets down is allowed by this guard, as the engine allows it (O13), and R6 in `rules check-brain` names it. That difference exists today for every write and is the bound's, recorded in ADR 0061.
- **Cost.** unlink-set makes one read a level above the set, until a superset is met, and one more read when none is. Today it reads one level, twice. link-set and create-set each make the same walk above the parent. Not measured; the build measures a set 15 levels down and a loop of 50 sets, in the suites' harness, and writes the figures under Measured.
- **More locks, and three pairs of calls that take two in opposite orders.** link-set now takes one lock, and create-element, add-to-concept and move-element one more each. Read from the code, three pairs of calls can each take two locks in opposite orders:
  - two add-to-concept calls that each name the other's node as `set`: a set added to a concept under another set, and the reverse;
  - create-element of a concept C with `set` S, which locks C's header and then S (`create-element.js:110`, `:129`), beside add-to-concept or remove-from-concept with `node` S and `concept` C, which lock S and then the header (`add-to-concept.js:123-124`, `remove-from-concept.js:98`);
  - move-element of A to B beside move-element of B to A: each locks its node, then `to` (`move-element.js:204-205`), before any read.

  For any of them to meet, both calls run at once, each holding its first lock when the other asks for it, and one call of the pair at least is a mistaken one, which its operation refuses after it has taken its locks: an element given as `set` or `to`, or a set given as `node`. No such pair is known in use. The other set writes make none, read from the code: delete-set and delete-concept take a header before a set, as create-element does, update-node and delete-node refuse a set before they lock a header, and create-set, link-set and unlink-set take one lock each. When Neo4j ends one call of a pair with a deadlock, `writeTransaction` (`src/operations/graph.js`) runs it through `session.executeWrite`, which runs the transaction again on a transient error such as a deadlock, so the caller should see a slower answer, not an error. That is untried on Neo4j: the suites run no database. This is a stopgap. The story that lets link-set close a loop replaces it with a trial on Neo4j: that story already measures on a throwaway Neo4j and changes unlink-set's lock path, and it runs these pairs there and records what the caller sees.
- **A race this story leaves open, on loops alone.** Two sets in a loop, each also under a superset: one unlink-set takes the first out from under its superset, another the second, at once. Each locks its own set, each finds its set still reached through the other, and both commit, which leaves a loop nothing reaches (O6). With no loop, a set's remaining path never runs through a link another unlink-set may take, since that call's set holds the path and would be refused. link-set refuses a loop until story 102, so only a loop an old route made can meet this. Story 102 closes it before link-set allows one (Decision 22).
- **`import nostr` records a letter's claims whatever reaches the node** (Context 7). A letter whose `n` tag names a set no superset reaches puts an element under it, and a newer version of a letter can take a set's last parent away while the set holds something. Before this story only an old route left a set under no parent; now unlink-set leaves an empty one at its address, and a letter can name it. So AC9's promise, that the graph holds nothing under an unreached node, is the six set writes' (create-set, link-set, unlink-set, create-element, add-to-concept and move-element), not the import's. `rules check-brain`'s R6 is what finds such a node. No story takes it up yet: the import records each author's claims as they made them, for this rule as for the others.
- **The reads that walk down from a superset** (`graph list-sets`, `graph list-elements`, `graph walk`) don't list a set no superset reaches. `graph describe-node` by its key, and unlink-set's `reached: false`, are how a caller finds one.
- **`rules check` runs two rules.** `complete` stays false. A parentless empty set is no longer a violation of anything `rules check` runs, and `rules check-brain` has nothing to say of it either.
- **The rulebook and the rule's file are now out of step with the operations.** `rules list-rules` still answers rule 6 with `refuses: true` and the refusal `last-parent`, from the file, and `docs/GRAPH_RULES.md` still says unlink-set's guard enforces it. Both are under paths this epic may not change. This is a stopgap the owner accepted (Decision 23), and the task that rewrites the rulebook replaces it: it retires the entry, deletes the file and removes the rule from `RETIRED`.
- **The install and the check disagree about one rule.** `lifecycle seed-firmware`'s `rulesCheck.rules` goes on naming `set-has-a-parent` while `rules check` names it `retired`. Firmware's own sets each have a parent, so the install's run finds nothing. If it ever did find one, `rules check` and `rules repair` would refuse to look at it by name. The owner accepted this too (Decision 23), and the same task ends it when it changes `_seed.js:743`.
- **Firmware reinstall required?** No. No firmware file changes.

## Measured

Measured 2026-12-10 on the fake graph (`test/helpers/graphFake.js`'s `readerOver`), counting each call of `read` that `reachedBySuperset` makes. One chain of sets 15 deep under one concept's superset, and a loop of 50 sets with no IS_THE_CONCEPT_FOR link above any of them:

| Node | reached | Reads |
|---|---|---|
| the superset itself | true | 1 |
| a set 1 level below it | true | 2 |
| a set 5 levels below | true | 6 |
| a set 15 levels below | true | 16 |
| a set on the loop of 50 | false | 50 |

A set k levels below its superset costs k + 1 reads, as Decision 2 has it. On the loop each set is read once, and the walk stops when a level brings no node it hasn't read. unlink-set adds one read, `holdsOf`, only when the set is left unreached. RS23 in `test/operations/graph/sets-reached.test.js` holds the same rule over the story's seed. Neo4j wasn't measured: the harness runs no database.

## Out of scope

- Any change under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, to `docs/GRAPH_RULES.md` or to `src/operations/catalog/lifecycle/_seed.js`.
- Loops made by link-set, and `class-thread-acyclic`: story 102.
- R10: whether unlink-set may take a concept's superset out from under word's, which story 104 decides with the link it adds.
- `property-has-one-parent` in `rules check` and `rules repair`: story 106.
- Mending a set an old route left unreached with elements under it.
- The ledger entries that name the old rule (`ledger/2026-11-15-card-sets-carry-the-set-label.md`, `ledger/2026-11-16-rule-seven-awaits-firmware-reinstall.md`), which record what was true when they were written.

## Open questions

None. The five this ADR raised were put to the owner, who ruled on each on 2026-12-10 as proposed: Decisions 6, 9 and 10, 15, 21 and 22.

## Implementation notes

- **`src/operations/catalog/graph/_sets.js`:** `reachedBySuperset`, `holdsOf`, `UNREACHED_PARENT`, `requireReached`, each exported and named in the header comment, whose first lines stop naming `set-has-a-parent`. The level read is one statement over `$keys`: each key's parents by `PROP`, as `parentsOf` reads them, and `EXISTS { ()-[:INIT]->(n) }` for the key. `ancestors`, `isAbove` and `chain` stay for link-set.
- **`src/operations/catalog/graph/unlink-set.js`:** `guards: []`; `RULE` and `findRule` go; `NOT_EMPTY` is its own frozen refusal, code `not-empty`, 409, declared in `refusals`; the result schema gains `reached`, required; both `already-unlinked` returns read `reachedBySuperset` first.
- **`src/operations/catalog/graph/link-set.js`:** `S.lockNode(ctx.tx, parent)` first; `S.requireReached(read, parentNode, 'parent')` after the `isLinked` repeat; `S.UNREACHED_PARENT` in `refusals`. Its guard, `class-thread-acyclic`, stays until story 102.
- **`src/operations/catalog/graph/create-set.js`:** `S.requireReached` after step 5's repeat; the refusal declared.
- **`src/operations/catalog/graph/move-element.js`:** the lock on `to` after the node's, and nothing else. ME20 holds that it takes no lock but the node's, and changes.
- **`src/operations/catalog/graph/create-element.js`, `add-to-concept.js`:** the lock on `set`, and nothing else.
- **`src/operations/catalog/rules/_rules.js`:** `RETIRED`, `rulesAsked`, `coverageOf`'s `retired` argument, `NOT_RUN`'s enum and description, `NOT_CHECKABLE`'s `when`; all exported.
- **`src/operations/catalog/rules/check.js`, `repair.js`, `list-rules.js`:** `rulesAsked` where `rulesNamed` is called; the descriptions; `checked`.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** rows `unlink-set`, `link-set`, `create-set`, `check`, `repair`.
- **`clients/cli/skill/SKILL.md`:** read on staging, it describes neither the old refusal nor the rule, so nothing in it changes. The test plan holds that it names neither `last-parent` nor `set-has-a-parent`.
- **The fake graph.** Whether `test/helpers/graphFake.js` runs the level read and `holdsOf` as written, and whether `failures.meanwhile` fires on a second lock taken later in a transaction, was not checked. The test designer adds what is missing and says so in the plan.

## Amendment 1 (2026-12-11, story graph-operations-first-slice #102): the path, the locks after the delete, and the trial on Neo4j

1. **Decision 2.** `S.reachedBySuperset` answers `{ reached, path }`: `path` is the tapestryKeys between the node and the superset the walk found, nearest first, or null when none reaches it (ADR graph-operations-first-slice/0102 Decision 7).
2. **Decision 4.** Its one read of the reach after the delete becomes ADR 0102 Decision 8. unlink-set locks each node of `path` it doesn't hold yet, in tapestryKey order, and reads the reach again, until a read's path holds no node it hasn't locked.
3. **Decision 22** is closed by ADR 0102 Decisions 8 to 10.
4. **The stopgap under Consequences** ("More locks, and three pairs of calls that take two in opposite orders") is replaced by the trial it named. On 2026-12-11, on a throwaway `neo4j:5.26` community container, each pair ran ten times through `callOperation` and the write path, the two calls started together; the second pair ran once with add-to-concept and once with remove-from-concept. In five runs of each, every statement waited 150 ms first, so that each call held its first lock when the other asked for it. In 39 of the 40 runs Neo4j ended one call of the pair with `DeadlockDetected`, `session.executeWrite` ran it again, and its caller got the answer its operation gives: both `made-elsewhere` for two add-to-concepts, `created` and `made-elsewhere` for the second pair, both `not-a-set` for two move-elements. No caller saw an error. The run again cost about a second, the driver's wait before it retries. In the run that wasn't ended the calls didn't overlap. ADR 0102's Measured has the table. The three pairs stay as they are.

The text above stays as it was written.

## Amendment 2 (2026-12-11, story graph-operations-first-slice #106): the list holds five

Decision 12 said story 106 would add `property-has-one-parent` to `RETIRED` and change nothing else to retire it. Under the owner's ruling of 2026-12-10, ADR graph-operations-first-slice/0106 adds four names, so the list holds the five rules the firmware's rules dropped, in the rulebook's order. It also takes rule 11's fix out of `rules repair` (ADR 0106 Decision 7), and gives `rules list-rules` a `retired` field, with `repaired` false for a retired rule (ADR 0106 Decision 8). `rulesAsked`, `coverageOf` and `rulesNamed` read the list as this ADR left them. The text above stays as it was decided.

## Amendment 3 (2026-12-11, story graph-operations-first-slice #104): R10

The Out of scope line on R10 is closed by ADR graph-operations-first-slice/0104 Decisions 9 to 11. unlink-set refuses `word-link` to take a concept's superset out from under word's, and gives the link back when a removal leaves an owed superset outside word's. R6's judging here is unchanged and comes first. The text above stays as it was written.
