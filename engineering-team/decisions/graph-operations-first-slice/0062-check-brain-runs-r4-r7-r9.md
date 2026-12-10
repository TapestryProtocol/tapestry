# ADR 0062: `rules check-brain` runs R4, R7 and R9

**Status:** Accepted (the owner, 2026-12-10, with Amendment 1)
**Date:** 2026-12-08
**Amended:** 2026-12-09, Amendment 1: R7 holds each concept to exactly one intension, with a new code, `validated-many`; the cursor goes to `brain-rules-8`.
**Story:** `engineering-team/stories/graph-operations-first-slice/62-check-brain-runs-r4-r7-r9.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command), 0058 (the cursor's version), 0059 (R1's reading of a class thread, `key-shared`, the walk's `countLeftOut`), 0061 (`brain-rules/_thread.js`, the items read a kind at a time, the way on by node)

## Context

1. **The engine.** The firmware's engine (`check()`) reads four link types: ι `IS_THE_CONCEPT_FOR`, π `IS_A_SUPERSET_OF`, ε `HAS_ELEMENT`, β `IS_THE_JSON_SCHEMA_FOR`. Its sets are the ι targets and every node π reaches from them; a concept's instances are the elements of its sets. It reads no labels.
   - R4: its four sorts are the instances of κ (concepts), the instances of ρ (relationship types), the sets, and the instances of ν (intensions). A node in two of them breaks the rule.
   - R7: (a) each instance of κ is the target of some β triple; (b) the source of each β triple is an instance of ν and the source of exactly one β triple. The engine keeps a triple once, so two links between the same two nodes are one. A concept with two intensions breaks nothing in the code, though the rule's sentence says "one".
   - R9: only when the graph holds a node named `set`, each set is an instance of τ, that node.
2. **The mapping.** κ, ρ, ν and τ are this instance's `concept-header`, `relationship-type`, `validation-tool` and `set` concepts, each at `_concepts.js`'s `firmwareUuid(slug)`. β is `rel()`'s `SCHEMA`.
3. **A fresh install of firmware v1.0.0** breaks none of the three (Measured). Each of its 41 concepts has one JSON schema, an element of the JSON schema concept, whose superset is one set below ν's. Set's superset is above superset's and properties-set's, so each superset and each properties set is an instance of τ.
4. **Diamonds.** `_thread.js`'s `inst()` and `isSet()` walk up from a node path by path, as R3's, R5's and R6's judging reads do. A ladder of sets two wide and twelve deep under κ's superset has 4,096 paths from its bottom to the top; with 141 items, a judging read of `inst()` for κ, ρ and ν and `isSet()` took 8,207,595 database hits (Measured). The scans don't have the problem: `RETURN DISTINCT` lets Neo4j read each set once.
5. **The test engine** (`test/helpers/cypherEngine.js`) refuses `UNION` and a `WITH` inside `EXISTS { … }`.

## Options considered

### A. The judging read of story 61, with `inst()` and `isSet()` as columns

The least code. Its cost grows with the paths above each item, and a ladder of sets makes that 2 to the depth (Context 4).

### B. Each item's sets above it read once, in a second read

For the items a judging read keeps, a second read collects the sets above each item with `collect(DISTINCT …)`, which Neo4j reads breadth first, each set once, and answers whether a node is a set and which of the concepts asked for reach it. Two reads a page where story 61 has one.

### C. Each concept's sets read once at the head of the judging read

The sets on κ's, ρ's, ν's and τ's class threads, collected once a read, and each item's parents tested against them. Cheap for those four, but "is a set" needs every set of the graph in that list, which grows with the graph.

## Decision

Option B, in a file of its own, so that `_thread.js` stays as story 61 left it.

### Decision 1. `brain-rules/_sorts.js`, what the three share

`sortsOf(read, keys, params, { set })` reads, for each key, the node's class-thread concepts among those `params` names and, with `set`, whether it is a set: `OPTIONAL MATCH` up from the node's parents by ε then π at most 12 sets, `collect(DISTINCT …)`, then a test of each set collected for an ι link from the concept at each address. A key two nodes share answers a row for each, and the rule uses neither, as `_thread.js`'s `judge()` has already left it unjudged. Each rule judges with `_thread.js`'s `judge()` for the node and its own columns, then this read for the sorts. `inst()` and `isSet()` stay in `_thread.js` for R3, R5 and R6.

### Decision 2. Items, order and counts

As in story 61: `_thread.js`'s kinds of item, read a kind at a time and merged, each key once; `countNoKey()` once a check.
- R4: the instances of κ, of ρ and of ν. Every pair of the engine's four sorts holds one of these three, so a node in two sorts is an instance of one of them; the ι and π targets, the design's fourth and fifth kinds, would add reads and no finding.
- R7: the instances of κ and the nodes a β link starts at.
- R9: the nodes an ι or a π link ends at, which are all the sets and the π targets that aren't sets.

### Decision 3. Meanings and codes

- R4, `two-sorts`: a node of two sorts or more. The message names each sort in the engine's order: concept, relationship type, set, intension.
- R7, `not-validated`: an instance of κ that no β link ends at. `not-an-intension`: a node a β link starts at that is no instance of ν. `validates-many`: one whose β links end at more than one node. A node can have the last two. A concept two intensions validate holds, as in the engine's code; the sentence's "one" is for the team to rule on. *(Superseded by Amendment 1: a concept two nodes validate is `validated-many`.)*
- R9, `not-in-set-concept`: a set that is no instance of τ. A π target that isn't a set holds here; its parent is R6's finding.

### Decision 4. The way on

As in story 61, by the first that fits: one of firmware's own nodes; another author's; a node another graph operation makes with its wiring; the instance's own. The third is read by labels as `_elements.js`'s `changedElsewhere` reads them, which `graph add-to-concept` and `graph remove-from-concept` ask: a concept header, a `JSONSchema`, a `Superset`, a `Property`, or a `Set` with an address. `changedElsewhere` reads a node's concepts before its labels, so a node with none of those labels can still be refused as an element of the JSON schema concept or another whose elements another operation makes; the instance's own texts say so, since `wayOf` reads no concepts. Each text was checked against what the graph operations answer on Neo4j (Measured), and against the code where marked:
- `graph add-to-concept` and `graph remove-from-concept` put a plain node into, and take it out of, the relationship type and validation tool concepts, and take a concept header out of the relationship type concept.
- `graph add-to-concept` refuses the concept for concepts and the set concept (`made-elsewhere`), and refuses a concept's JSON schema or superset in any concept. `graph remove-from-concept` refuses to take any node out of the concept for concepts.
- `graph add-relationship` and `graph remove-relationship` refuse `IS_THE_JSON_SCHEMA_FOR` (`reserved-type`), so no graph operation adds or takes out a β link.
- `graph delete-concept` refuses a concept whose JSON schema also validates another, and one whose JSON schema has lost its link (`shared-part`).
- `graph set-schema` refuses a concept with no linked JSON schema (`no-schema`). By the code, not run: `POST /api/normalize/skeleton` with `node: "schema"` makes a JSON schema node and its `IS_THE_JSON_SCHEMA_FOR` link for a concept that has none linked. It tests for a linked schema, so where a link was cut it makes a second schema and leaves the first unlinked. R7's `not-validated` text for the instance's own concept names both. Whether the route's schema lands in the JSON schema concept wasn't checked; if it doesn't, R7 gives it `not-an-intension`.
- By the code: `graph unlink-set` takes a class-thread link out only from a node `_sets.js`'s `kindOf` reads as a set, a `Superset`, or a `Set` with an address, and refuses any other (`not-a-set`). The texts that say a class-thread link stays name it beside `graph remove-relationship`.
- `graph create-set` makes a set that is an instance of the set concept, so R9 finds nothing on it. `graph add-to-concept` refuses a set into the set concept (`made-elsewhere`), and `graph link-set` refuses a node that isn't a set yet (`not-a-set`).
- For one of firmware's own nodes, `graph add-to-concept` and `graph remove-from-concept` put it into the validation tool concept and take that membership out again, and refuse to take out a membership the install made (`firmware-membership`). Installing the firmware again (`lifecycle seed-firmware`, 460 unchanged) puts back no link taken out since and takes out no link added since: β links and ε links both.
- For another author's node, `graph remove-from-concept` takes out a membership the instance made, and refuses one the author's own letter claims (`author-claim`). `graph add-to-concept` puts it into a concept only if it fits that concept's schema (`invalid-fields` otherwise).

### Decision 5. When they can't run

All three judge the whole graph only.
- R4 needs κ, ρ and ν; R7 needs κ and ν. With no address for one, or no concept at its address, the rule is `cannot-run`, as in story 61. R7 without ν could run its part (a) alone; it doesn't, as R5 doesn't run without σ, since a rule that runs is read as judged whole.
- R9 follows the engine's gate. With no address for τ, it is `cannot-run`. With no `TapestryNode` at τ's address, it is in `notRun` as `no-set-concept: <reason>`: the engine wouldn't run it either, and the graph breaks nothing. With a node there that starts no ι link, it is `cannot-run`, since every set would be a finding.
- `canRun` answers `{ why, reason }` for a gate, and `rules check-brain` writes `<why>: <reason>` into `notRun` where it writes `cannot-run: <reason>` for a string. `complete` stays false while anything is in `notRun`.

### Decision 6. The cursor

`CURSOR_VERSION` goes to `brain-rules-6`.

## Consequences

- `rules check-brain` runs twelve rules: R0 to R9 and the two kept entries. Three answer `not-built`: R10, R11 and `tapestry-link-names-a-node`.
- A brain without a set concept at τ's address has R9 in `notRun` (`no-set-concept`), so its check is never `complete`.
- A concept with two intensions passes R7 until the team rules on the sentence. *(Superseded by Amendment 1.)*
- R3's, R5's and R6's judging reads still walk up path by path (`inst()` in R3 and R5, `isSet()` in R5 and R6), so a ladder of sets under a concept costs them 2 to its depth. Measured has R5's read on the ladder and the `isSet()` walk on the headless ladder, which is R6's case: a node that isn't a set has no ι link above it, so the walk tries every path. R3's cost is by reading and wasn't measured; on the ladder as built R3 lists none of the bottom nodes. Moving them onto `_sorts.js` is a change to story 61's rules, left for a story of its own (ledger row `2026-12-09-r3-r5-reads-walk-every-path`).
- The `no-key` count's `NOT EXISTS` of an earlier kind is `_thread.js`'s `inst()`, read only for nodes with no key.
- A node at τ's address without the label `TapestryNode` reads as no set concept.

## Measured

On a throwaway `neo4j:5.26` container (2 GB, heap 768 MB, page cache 512 MB), with firmware v1.0.0 installed by `lifecycle seed-firmware`, then `lifecycle migrate tapestry-keys`, the setup's constraints and indexes, and ADR 0059's large graph. Each read was profiled once with the parameters the check gave it.

**A fresh install** (3,245 nodes, 3,714 links). R4, R7 and R9 to their end: one call, 241 items judged, no finding, nothing in `notJudged`, 0.8 s, 51,270 database hits over every read. The engine's `check()`, run on the same graph's four link types, fails none of the three either. All twelve rules: 1,302 judged, 9 findings, each R5's (ADR 0061's nine supersets).

**A large graph** (1,146,115 nodes, 604,392 links). R4, R7 and R9 to their end: one call, 253 judged, no finding, 34,025 database hits, 1.4 s with a cold cache and 0.16 s after.

| Read | Hits | ms |
|---|---|---|
| Items: κ's, ρ's and ν's instances; β starts; ι ends; π ends | 243, 199, 292; 216; 216; 251 | 5 to 11 |
| `no-key` counts, one a kind | 132 to 224 | 5 to 14 |
| The node, R4 and R9 (100 keys) / R7 with its β columns (86) | 900 / 1,960 | 10 to 12 |
| The sorts, R4 with sets (100 keys) / R7 (86) / R9 (67) | 12,329 / 6,768 / 8,122 | 11 to 23 |
| R9's gate; each concept's handle | 3; 18 | 7 to 9 |

**A ladder of sets** under κ's superset, two wide and twelve deep, 50 own nodes in each bottom set (124 nodes, 4,096 paths from each bottom node to κ's superset), on the large graph. One call, 477 judged, 124 findings: `not-validated` for the 100 own nodes, which are instances of κ that nothing validates, and `not-in-set-concept` for the 24 sets of the ladder. The largest read was R4's sorts read, 59,529 hits for 200 keys, 29 ms, where story 61's form took 8,207,595 hits for 141 (Context 4). Three wide (531,441 paths from each bottom node): 589 judged, 186 findings, the largest read 153,479 hits, 18 ms. On the two-wide ladder, R5's judging read took 4,118,318 hits for 186 keys, 331 ms. The ladder was dropped after.

**A headless ladder** of sets, two wide and twelve deep, with no ι link above it. R9: 89 judged, nothing found; its sorts read 10,226 hits for 89 keys. For four of its nodes, `_thread.js`'s `isSet()`, the walk in R5's and R6's judging reads, took 73,700 hits.

**The way on, followed.** Each case was made on the fresh install, checked, and put right by the operation its way on names, then checked again:

| Case | Finding | The way on followed | After |
|---|---|---|---|
| A concept header put in the relationship type concept | R4 `two-sorts` | `graph remove-from-concept` | nothing |
| A plain node put in the relationship type and validation tool concepts | R4 `two-sorts` | `graph remove-from-concept` from one | nothing |
| A plain node given a β link by Cypher | R7 `not-an-intension` | `graph add-to-concept` into the validation tool concept | nothing |
| A set made by `graph create-set` | none | | |
| A plain node put under a superset by a π link, by Cypher | R9 `not-in-set-concept` | `graph add-to-concept` into the set concept: `made-elsewhere`; `graph link-set`: `not-a-set` | the finding stays |
| A concept's JSON schema given a second β link, by Cypher | R7 `validates-many` | `graph delete-concept`: `shared-part` | the finding stays |
| A concept's β link taken out, by Cypher | R7 `not-validated` | `graph delete-concept`: `shared-part` | the finding stays |

The last three are the cases the way on says no graph operation mends: "the finding stays" holds for the graph operations only. For the last, `POST /api/normalize/skeleton` (Decision 4) wasn't run.

## Amendment 1 (2026-12-09)

1. **The ruling.** The firmware's rule sentence, agreed on the 7 December firmware call, reads "Every concept is validated by one intension". Decision 3 followed the engine's code, under which a concept with two intensions passes, and left the sentence's "one" for the team. After that call, on 2026-12-09, Avi ruled that "one" means exactly one. R10, "the intension of each other concept", depends on it: with two intensions, the engine's R10 answer depends on the order of its triples.
2. **What changes.** R7 gets a fourth code, `validated-many`: an instance of κ that β links from more than one node end at. It counts the nodes the links start at, each once, so two links from one node are one, as the engine keeps a triple once. Whether those nodes are instances of ν doesn't matter here: one that isn't also gets its own `not-an-intension`. A node that validates two concepts that each have their own intension gives `validates-many` on it and `validated-many` on each concept. `not-validated`, `not-an-intension` and `validates-many` are unchanged. The judging read gets one more column, each item's β sources as a list, counted in `r7.js` as `targets` is. It is a pattern comprehension, which the test engine runs (Context 5).
3. **What it supersedes.** Decision 3's sentence "A concept two intensions validate holds, as in the engine's code; the sentence's "one" is for the team to rule on", and the Consequences line "A concept with two intensions passes R7 until the team rules on the sentence". Context 1 still describes the engine's code as it was when this ADR was written.
4. **Outside this repo.** Avi's firmware-spec artifact engine and the kernel spec get the same reading, so the engine's `check()` and this rule agree on R7 again. That change is not in this repo.
5. **The way on.** `validated-many` gets three texts, chosen by the concept as Decision 4 chooses: one of firmware's own concepts, another author's, the instance's own. The extra node can be anyone's, so each text says what `graph delete-node` does with it. Each claim was checked against the code. Only the first was run, under Decision 4; the rest are by the code:
   - `graph remove-relationship` refuses `IS_THE_JSON_SCHEMA_FOR` (`reserved-type`): Measured, Decision 4.
   - By the code: `graph delete-node` (`delete-node.js`) deletes one of this instance's own elements with every relationship it has, so its β link goes with it. It refuses a node `changedElsewhere` names (`made-elsewhere`), which takes in a `JSONSchema` by its label and an element of the JSON schema concept. It also refuses one of firmware's own elements (`firmware-node`), another author's node (`not-own-node`), a node no concept reaches (`not-an-element`) and one a class-thread link runs from (`holds-elements`). So an extra intension that is a plain element of the validation tool concept, the instance's own, can go. A JSON schema can't.
   - By the code: `graph delete-concept` takes every β source as the concept's JSON schema (`_removal.js`'s `conceptParts`, whose read asks for no label), deletes them all with the concept, and lists the role in `doubled`. `sharedPart` refuses (`shared-part`) when one of them isn't a JSON schema by `changedElsewhere`, or when it has a β link to another concept. It refuses a firmware concept (`firmware-concept`) and a concept with a node that isn't the instance's own (`not-own-node`).
   - By the code: `graph set-schema` refuses a concept with more than one β source labelled `JSONSchema` (`no-schema`, from `_properties.js`'s `load` through `_schemas.js`'s `schemaOf`). It reads only those, so with one `JSONSchema` and one node without the label it works on the first and leaves the other link as it is.
   - By the code: `lifecycle seed-firmware`'s `plan` (`_seed.js`) marks a link that the firmware doesn't make and the last install didn't list as `others`, and writes nothing for it, with `--takeAll` or without. So no run takes out a β link added since. The firmware text says installing the firmware again keeps a link added since the install, which CB66 holds for every form.
6. **The cursor.** Decision 6 set `CURSOR_VERSION` to `brain-rules-6`, and story 63 raised it to `brain-rules-7`. ADR 0058 raises it with each rule built, since a cursor made before would carry on past the new rule's place. ADR 0064 kept it because only texts moved. Here a finding moves. A cursor made under `brain-rules-7` and stopped inside R7 would carry on with `validated-many` for the items after its place and none for those before, so `found` would mix the two readings. One stopped after R7 would give no `validated-many` at all, and the last page could still say `complete`. One stopped before R7 would read R7 the new way throughout. So `CURSOR_VERSION` goes to `brain-rules-8`, and a cursor of `brain-rules-7` or before is refused, `invalid-cursor`.
7. **A fresh install.** Measured gave each of firmware v1.0.0's 41 concepts one JSON schema, so a fresh install should give no `validated-many`. This was not measured again on Neo4j: the suite runs on the test engine only. Measured's row for a concept's JSON schema given a second β link would now also give `validated-many` on the second concept. Its row for a plain node given a β link would now also give `validated-many` on the concept the link ends at, which already had its JSON schema. Its way on, `graph add-to-concept`, clears `not-an-intension` and leaves `validated-many`, so its "After" would no longer be nothing; `validated-many`'s way on, `graph delete-node` for the instance's own plain node, is the step after. Neither row was run again.
8. **Tests.** CB54 adds two intensions for one concept, two links from each of two intensions, two nodes where one is no intension, and two intensions that end at a node that is no instance of κ (nothing, added in review), and its earlier cases now expect `validated-many` where a concept has two sources. CB58 adds the three ways on, CB11 the version, CB15 the description and the catalog's row, and CB66 the firmware text's kind of case.
