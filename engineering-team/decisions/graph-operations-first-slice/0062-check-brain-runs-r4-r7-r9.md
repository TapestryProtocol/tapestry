# ADR 0062: `rules check-brain` runs R4, R7 and R9

**Status:** Proposed
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/62-check-brain-runs-r4-r7-r9.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command), 0058 (the cursor's version), 0059 (R1's reading of a class thread, `key-shared`, the walk's `countLeftOut`), 0061 (`brain-rules/_thread.js`, the items read a kind at a time, the way on by node)

## Context

1. **The engine.** The firmware's engine (`check()`) reads four link types: ι `IS_THE_CONCEPT_FOR`, π `IS_A_SUPERSET_OF`, ε `HAS_ELEMENT`, β `IS_THE_JSON_SCHEMA_FOR`. Its sets are the ι targets and every node π reaches from them; a concept's instances are the elements of its sets. It reads no labels.
   - R4: its four sorts are the instances of κ (concepts), the instances of ρ (relationship types), the sets, and the instances of ν (intensions). A node in two of them breaks the rule.
   - R7: (a) each instance of κ is the target of some β triple; (b) the source of each β triple is an instance of ν and the source of exactly one β triple. The engine keeps a triple once, so two links between the same two nodes are one. A concept with two intensions breaks nothing in the code, though the rule's sentence says "one".
   - R9: only when the graph holds a node named `set`, each set is an instance of τ, that node.
2. **The mapping.** κ, ρ, ν and τ are this instance's `concept-header`, `relationship-type`, `validation-tool` and `set` concepts, each at `_concepts.js`'s `firmwareUuid(slug)`. β is `rel()`'s `SCHEMA`.
3. **A fresh install of firmware v1.0.0** breaks none of the three (Measured). Each of its 41 concepts has one JSON schema, an element of the JSON schema concept, whose superset is one set below ν's. Set's superset is above superset's and properties-set's, so each superset and each properties set is an instance of τ.
4. **Diamonds.** `_thread.js`'s `inst()` and `isSet()` walk up from a node path by path, as R3's and R5's judging reads do. A ladder of sets two wide and twelve deep under κ's superset has 4,096 paths from its bottom to the top; with 141 items, a judging read of `inst()` for κ, ρ and ν and `isSet()` took 8,207,595 database hits (Measured). The scans don't have the problem: `RETURN DISTINCT` lets Neo4j read each set once.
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

`sortsOf(read, keys, params, { set })` reads, for each key, the node's class-thread concepts among those `params` names and, with `set`, whether it is a set: `OPTIONAL MATCH` up from the node's parents by ε then π at most 12 sets, `collect(DISTINCT …)`, then a test of each set collected for an ι link from the concept at each address. A key two nodes share answers two rows, and the rule uses neither, as `_thread.js`'s `judge()` has already left it unjudged. Each rule judges with `_thread.js`'s `judge()` for the node and its own columns, then this read for the sorts. `inst()` and `isSet()` stay in `_thread.js` for R3 and R5.

### Decision 2. Items, order and counts

As in story 61: `_thread.js`'s kinds of item, read a kind at a time and merged, each key once; `countNoKey()` once a check.
- R4: the instances of κ, of ρ and of ν. Every pair of the engine's four sorts holds one of these three, so a node in two sorts is an instance of one of them; the ι and π targets, the design's fourth and fifth kinds, would add reads and no finding.
- R7: the instances of κ and the nodes a β link starts at.
- R9: the nodes an ι or a π link ends at, which are all the sets and the π targets that aren't sets.

### Decision 3. Meanings and codes

- R4, `two-sorts`: a node of two sorts or more. The message names each sort in the engine's order: concept, relationship type, set, intension.
- R7, `not-validated`: an instance of κ that no β link ends at. `not-an-intension`: a node a β link starts at that is no instance of ν. `validates-many`: one whose β links end at more than one node. A node can have the last two. A concept two intensions validate holds, as in the engine's code; the sentence's "one" is for the team to rule on.
- R9, `not-in-set-concept`: a set that is no instance of τ. A π target that isn't a set holds here; its parent is R6's finding.

### Decision 4. The way on

As in story 61, by the first that fits: one of firmware's own nodes; another author's; a node another graph operation makes with its wiring (a concept header, a concept's JSON schema, or a set or superset with an address); the instance's own. Each text was checked against what the graph operations answer on Neo4j (Measured):
- `graph add-to-concept` and `graph remove-from-concept` put a plain node into, and take it out of, the relationship type and validation tool concepts, and take a concept header out of the relationship type concept.
- `graph add-to-concept` refuses the concept for concepts and the set concept (`made-elsewhere`), and refuses a concept's JSON schema or superset in any concept. `graph remove-from-concept` refuses to take any node out of the concept for concepts.
- `graph add-relationship` and `graph remove-relationship` refuse `IS_THE_JSON_SCHEMA_FOR` (`reserved-type`), so no graph operation adds or takes out a β link.
- `graph delete-concept` refuses a concept whose JSON schema also validates another, and one whose JSON schema has lost its link (`shared-part`).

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
- A concept with two intensions passes R7 until the team rules on the sentence.
- R3's and R5's judging reads still walk up path by path, and a ladder of sets under a concept costs them 2 to its depth. Moving them onto `_sorts.js` is a change to story 61's rules, left for a story of its own.
- The `no-key` count's `NOT EXISTS` of an earlier kind is `_thread.js`'s `inst()`, read only for nodes with no key.
- A node at τ's address without the label `TapestryNode` reads as no set concept.

## Measured

To be written once measured.
