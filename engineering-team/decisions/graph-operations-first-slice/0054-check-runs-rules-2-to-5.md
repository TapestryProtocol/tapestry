# ADR 0054: `rules check` runs rules 2, 3, 4 and 5, a finding carries `details`, and a whole rule has a ceiling

**Status:** Proposed (Avi approved building it on 2026-12-04; David reviews the decision in the pull request)
**Date:** 2026-12-04
**Story:** `engineering-team/stories/graph-operations-first-slice/54-check-runs-rules-2-to-5.md`
**Amends:** ADR graph-operations-first-slice/0053 Decision 7 (the install's lists) and its Out of scope (a scan for any other rule); 0045 Decision 5 and Amendment 1 (a finding's fields)

## Context

1. **Rules 2 to 5 have no scan.** Each is a guard: `violations(items, read)` judges a write's items. ADR 0053's walk runs a rule only when it has a scan, so a check names them in `notRun`, why `no-scan`.
2. **Rule 1 has no rule file.** The database's uniqueness rule `tapestry_key` enforces it. `src/firmware/graph-rules.js` checks that each rule file is named in its rulebook entry's "Enforced by", and writes each rule's `file`, `summary`, `refuses` and `refusals` into its firmware item, `firmware/active/concepts/graph-rule/elements/<name>.json`. Entry 1's item has `code: null`. `lifecycle status` already reports the uniqueness rule, its index, and how many nodes have no key.
3. **`answerOf` (`_rules.js`) answers a fixed list of fields.** A field a rule adds to its finding, such as a count, is dropped.
4. **The walk ends a rule when a scan answers fewer items than it was asked for.** So a paged scan can't drop an item after its `LIMIT`: each row it reads must be an item.
5. **A concept header and a property node are nodes.** `rules repair` and the install's `judgeNodes` hand a rule `{ kind: 'node', key }`, so a rule whose subject is one node must answer a node scope, a header's key included.
6. **Every graph uses reserved relationship types.** Firmware's install makes them, and nothing records who made a link.
7. **The guards' items:** rule 2's `{ type, from, to }`, rule 3's `{ concept, field }`, rule 4's `{ slug, key, repeat }` or `{ concept, slug }`, rule 5's `{ set, parent }`. Rule 4 already judges a `{ concept }` item as a check, and rule 5 a list of links.
8. **`graph remove-relationship` is guarded by rule 2.** It refuses to take out a link of an undeclared type.

## Options considered

### Option A: a scan for each of the four, a field for what a finding counts, and a ceiling on a whole rule
*Pros:* A check covers seven of the twelve rules. Each rule keeps one definition. *Cons:* Rule 2 reads a count for each undeclared type, and two of the rules are read whole.

### Option B: also give rule 1 a rule file now
*Pros:* Rule 1 is checked four stories sooner. *Cons:* Entry 1 of `docs/GRAPH_RULES.md` gains a line, and its firmware item is made again with `code` filled. Every brain's installed item then differs from its firmware until a reinstall, and the rulebook's wording story changes entry 1 and needs a reinstall anyway.

### Option C: a check of its own for each rule, beside its guard
*Cons:* Two definitions of one rule, which design D3 forbids.

## Decision

We chose **Option A**.

### Decision 1: Rule 1 waits for the rulebook's wording story

- No rule file for `tapestry-key-unique` in this story, and no change to `docs/GRAPH_RULES.md` or `firmware/` (Context 2). A check names it in `notRun`, why `no-code`.
- Until then, `lifecycle status` reports what its check would: whether the rule and its index are in place, and how many nodes have no key.

### Decision 2: A finding carries `details`

- A finding as the check answers it gains `details`, an object or null. It is null unless the rule gives one. It isn't part of the id.
- Rule 2 gives `{ count, examples }`. Rule 5 gives `{ from, type, to }`.

### Decision 3: Subjects and ids

| Rule | Item | Subject | Id |
|---|---|---|---|
| 2 | `{ type }` | `type=<TYPE>` | second form |
| 3 | `{ mark }`, the marked node's key | the marked node | first form, `node` filled |
| 4 | `{ concept }`, the header's key | the header | first form, `node` filled |
| 5 | `{ set, parent }` | `link=<parent>+<TYPE>+<set>` | second form |

A part of a subject passes through `encodeURIComponent` (ADR 0053 Decision 1), so a type named with `:`, `+`, a space or a backtick reads back from its id.

### Decision 4: A check's item and a guard's

- A check's item is told from a guard's by its shape: rule 2's has no `from` or `to`, rule 3's is `{ mark }`, rule 4's is `{ concept }` alone. Rule 5's items have one shape for both: its findings always carry the fields below, and its guard reads only `code` and `message`.
- A finding from a check carries `fix: null` and a `choice`, `{ why, wayOn }`. No rule here plans a fix.
- A code that only a check gives isn't added to the rule's `refusals`, as rules 11 and 12 have it. So the rules' firmware items don't change.
- Each guard refuses what it refused. Its own suite passes unchanged.

### Decision 5: Rule 2, `relationship-type-allowed`, paged by type

- **Scan.** Over the graph, `CALL db.relationshipTypes() YIELD relationshipType AS key WHERE key > $after RETURN key ORDER BY key LIMIT <n>`. Over a concept, the types on the links of the nodes rule 12 lists for it, read through one helper both rules use. Over a node, the types on its links. Items `{ type }`. Amendment 1 replaces this read and orders the types in memory.
- **Judging a page.** The two reads of the declared types, once. The guard and the check call one function for a type's verdict, `verdictOf`: reserved, then declared. For each type that is neither reserved nor declared, one count, `MATCH ()-[r:<TYPE>]->() RETURN count(r)`, and one read of two links, `MATCH (a)-[r:<TYPE>]->(b) RETURN a.tapestryKey AS from, b.tapestryKey AS to LIMIT 2`. The type is written into the text between backticks, each backtick in it doubled. The reads grow with the undeclared types in use, and never with links or nodes.
- **Finding.** `undeclared-type`, with `details: { count, examples: [{ from, to }] }`. Over a concept or a node, the graph's count. A type no link uses any more gives none.
- **Not judged.** A reserved type in use, counted with why `reserved-type`: no link records who made it, so the rule can't say whether its maker was the operation that may.
- **Way on.** Declare the type as an element of the relationship type concept. `graph remove-relationship` takes its links out once it is declared (Context 8).

### Decision 6: Rule 3, `field-mark-allowed`, paged by the marked node

- **Scan.** Over the graph, every element of the first set, whether or not it leads back to a concept: `MATCH (s:TapestryNode {uuid: $set})-[:HAS_ELEMENT]->(p:TapestryNode)`, paged by `p.tapestryKey`. Over a concept, the elements of the first set in its property tree. Over a node, the node when the first set holds it. With no first set there are no marks, and nothing is listed.
- **Judging a page.** `marksOf` once, which costs one read and one for each marked concept, as the guard's does. Then the guard's own verdict, `verdictOf`, which the guard and the check both call, in memory: the mark names its node, so `propertyNodeOf`'s read for each mark isn't made. A marked field isn't looked for on elements, as the guard skips it.
- **Findings.** `mark-without-field`, new and given only by a check: the node hangs on no concept's section, so the mark yields nothing. Otherwise the guard's `unknown-field`, `not-plain`, `unusable-name` or `property-taken`. Each carries `key`, the property name, and `concepts`, its concept, so a node on two concepts' sections gives two findings with two ids, as rule 12's are told apart. A mark on a concept whose header names no key gets the guard's verdict, `unknown-field`, with no `key`.
- **Way on.** `graph unmark-field`, then `graph map-fields`.

### Decision 7: Rule 4, `concept-slug-unique`, whole

- **Scan.** Over the graph, the instance's own concept headers, by key alone, in a read of its own: `ownConcepts` reads each header's tags too, which a list of 20,000 doesn't need. Over a concept or a node, that header when it is the instance's own. Items `{ concept }`.
- **Judging.** The own concepts read once more, then two maps in memory, by slug and by key.
- **Findings.** `slug-in-use` and `key-in-use`, one for each concept of a clash, with every other holder in `concepts`, by tapestryKey. Another author's concept isn't the rule's (design D4), and isn't counted.
- **Way on.** `graph update-concept --slug` for a slug. A key never changes, and no operation gives a concept another one yet.

### Decision 8: Rule 5, `class-thread-acyclic`, whole

- **Scan.** Over the graph, each class-thread link between two sets or supersets that have an address, once. Over a concept, the links under its superset. Over a node, the links into it and out of it, in two reads, each link once: a set under itself is in both. Items `{ set, parent }`.
- **Judging more than one item.** The ends in one read (`S.nodesOf`), then the class thread above all the parents together, a level at a time (`S.parentsOf`), 5,000 keys a read. The reads grow with the thread's depth. A link is on a loop when its two ends fall in one strongly connected group of that map, found in one pass. The chain the message names comes from the same map. One item is judged as the guard judges it, with the guard's reads.
- **Finding.** `cycle`, one for each link on a loop, naming the chain (twelve nodes at most), with `details: { from, type, to }`.
- **Not judged.** A link with an end that has no address, or that isn't a set or a superset, isn't listed, as rule 6 leaves out card sets.
- **Way on.** `graph unlink-set` on one link of the chain.

### Decision 9: A ceiling for a whole rule

- A whole rule's scan reads at most 20,001 items, in every scope. Past 20,000 it lists one item, which `violations` counts as not judged, why `too-many-to-compare`. So one call never holds more than 20,000 of a rule's items in memory. The number matches the walk's item limit.
- Rule 5's two reads over a node are each read to 20,001 and counted together. Rule 4 over a concept or a node lists one header at most.
- The rows are counted before any row with no key is left out, so such a row can't hide the ceiling.

### Decision 10: The install's lists

- `SEED_RULES` gains rules 3, 4 and 5. Firmware ships no marks, so rule 3 lists nothing today and catches a bad mark if firmware ever ships one. Firmware's 46 concepts have 46 slugs and 46 keys. Firmware's class threads have no loop.
- `SEED_LEFT_OUT` gains rule 2: every type firmware makes is reserved, so it can judge nothing on firmware's own nodes.
- The install's `judged` stays a number of firmware nodes. Rule 5's items over a node are the node's links, so `judgeNodes` counts a node once some rule has judged an item its scan of that node listed. For rules 6, 11 and 12 that item is the node itself, so their count is as before.

### Decision 11: `complete`

- `complete` keeps its meaning (ADR 0050). A check that runs rule 2 counts the reserved types in use in `notJudged`, so it isn't complete. It isn't anyway while rule 7 has no scan.

## Consequences

- A check runs seven rules. `notRun` names 1 (`no-code`), 7, 8 and 10 (`no-scan`), and 9 (`no-code`).
- Each check of the graph counts the reserved types in use under rule 2 in `notJudged`.
- **Rule 2's examples can differ between two calls.** The id doesn't cover them, so a finding keeps its id.
- **A whole rule is one read with no time limit,** as ADR 0053 says. The ceiling bounds its size, and nothing bounds its time.
- **Rule 5's scan over a concept follows a path of any length,** as rule 6's does. A thread with many paths to one set could be slow.
- **Rule 3 makes one read for each marked concept.** Marks are the owner's own acts, so there are few.
- **The install makes four more reads for each firmware node,** one for each of rules 3 and 4 and two for rule 5, and one call of each rule's `violations`.
- **The rulebook lags further.** Entries 2 to 5 say the check will run them, until the rules' wording changes in one pass.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/rules/relationship-type-allowed.js`, `field-mark-allowed.js`, `concept-slug-unique.js`, `class-thread-acyclic.js`: a scan, `subjectOf`, `whole` for rules 4 and 5, and the check's path in `violations`.
- `src/operations/rules/index.js`: the ceiling, `WHOLE_LIMIT`, and `ceilingOf`, which counts the rows a scan read.
- `relationship-type-allowed.js` and `field-mark-allowed.js`: `verdictOf`, which the guard and the check both call.
- `src/operations/rules/word-types-hold-concept-keys.js` and `src/operations/catalog/graph/_concepts.js`: rule 12's list of a concept's nodes moves into a helper, `conceptNodeKeys`, which rule 2 uses too.
- `src/operations/catalog/graph/_fields.js`: `marksOf` can share its concepts with the caller, and keeps a keyless concept's marks for the check when asked. `_sets.js`: the walk above many nodes, `above`, and the strongly connected groups, `loopsOf`.
- `src/operations/catalog/rules/_rules.js`: `details` in `answerOf` and `FINDING`, and `judgeNodes` counting nodes. `check.js` and `repair.js`: their descriptions.
- `src/operations/catalog/lifecycle/_seed.js`: the two lists.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the `check` and `repair` rows.
- `test/helpers/cypherEngine.js`: `CALL db.relationshipTypes()` and a doubled backtick in a quoted name. `test/helpers/graphFake.js` hands rule 2's reads to it.

## To prove on Neo4j 5.26

1. `CALL db.relationshipTypes()` runs through `graph.read`, and through `tx.read` inside a write transaction, which is how repair calls a scan.
2. It stops listing a type once the type's last link is deleted. If it doesn't, the scan can't tell a type in use, and a reserved type needs a count.
3. A type's count comes from the count store (`PROFILE`), and the read of examples stops at two, on a graph with a million links.
4. A type named with a backtick, a space, `:` or `+`, in both reads.
5. Rule 3's scan starts from the set by its address index.
6. Rule 5 on 20,000 links beside 370,000 address-less `Set` nodes: the scan's time, `parentsOf` with 5,000 keys using the key's index, and the whole call's time and memory. Each loop of the test plan's QR6 is found.
7. Rule 4 with 5,000 own concepts: the time.
8. A fresh firmware install: its rules check finds nothing, a check of the whole graph shows what rule 2 says of it, and the install takes about as long as before.

## Out of scope

- Rule 1 (Decision 1).
- A repair for any finding of rules 2 to 5.
- The rulebook's wording, and the firmware's rule items.
- What `complete` means (Decision 11).

## Amendment 1 (2026-12-04, at the proofs on Neo4j 5.26) — rule 2 orders its types by subject text, in memory

The proofs on a throwaway Neo4j 5.26 found that Decision 5's read can't page the way the walk does. The walk orders a rule's items, and pages them, by their subjects' text (ADR 0053 Decision 3). A type's subject text is `type=` and its name through `encodeURIComponent` (Decision 3), and the encoding changes the order of some names: ``BACK`TICK`` becomes `BACK%60TICK`, which sorts before `BACK_TICK`, though the bare name sorts after it. With both in use, a check of rule 2 over the graph threw: "its scan listed type=BACK%60TICK after type=BACK_TICK, where its subjects rise". Other pairs flip too: `:` against a digit in the same place, `[` against a letter, a space against `!`, a letter against a character outside ASCII.

1. **This replaces Decision 5's scan.** Over the graph, `CALL db.relationshipTypes() YIELD relationshipType AS key RETURN key`: every type in use, with no page in Cypher. Over a concept or a node, the same reads of types as before. In every scope the scan orders the types by their subjects' text in memory, and lists those past the subject the walk gives, at most the page's limit.
2. **It stays bounded.** `db.relationshipTypes()` lists only the types in use, so the read grows with the number of types in use, tens or hundreds on a brain, and never with links or nodes.
3. **What doesn't change.** The judging, the findings, their ids and `details`, and the guard. Test plan QR15 checks the pair above: each scope's order, a page of one at a time, and the walk, whole and paged.

**Ratification:** with the rest of this ADR, at review.

## Amendment 2 (2026-12-04, at review) — the text corrected to match the code

The review of story 54 found five places where the code fell short of the decisions above. The code now does what they say, and their text is corrected in place:

1. **Rule 5 over a node** listed a set under itself twice, and a check over it failed. Decision 8 now says it reads the node's links in two reads, each link once.
2. **The ceiling** held for the graph scope only. Decision 9 now says it holds in every scope, and that rows are counted before any is left out.
3. **Rule 4's other holders** followed the database's order. They are sorted by tapestryKey, as Decision 7 says. Decision 7 also names the scan's own read, which isn't `ownConcepts`.
4. **Rules 2 and 3** each kept a copy of their guard's tests in the check. Each now has one verdict function, which the guard and the check both call (Decisions 5 and 6).
5. **A mark on a concept whose header names no key** was reported as hanging on no section. It now gets the guard's verdict, `unknown-field` (Decision 6).

None of these changes a decision. The install makes one more read for each firmware node than the Consequences first said, as rule 5 reads a node's links in two reads.

**Ratification:** with the rest of this ADR, at review.
