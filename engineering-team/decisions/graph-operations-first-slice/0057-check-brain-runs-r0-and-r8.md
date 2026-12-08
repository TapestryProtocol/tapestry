# ADR 0057: The firmware's rules get their own folder and command, `rules check-brain`, starting with R0 and R8

**Status:** Proposed (Avi approved the design on 2026-12-08; David reviews the decision in the pull request)
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.md`
**Amends:** ADR graph-operations-first-slice/0053 Decision 4 (the walk takes an order)

## Context

1. **The rules changed on 7 December 2026.** The firmware states 12 rules, R0 to R11, and keeps three entries of the old rulebook beside them: `tapestry-link-names-a-node`, `enumerated-value-allowed` and `word-types-hold-concept-keys`. The old rulebook (`docs/GRAPH_RULES.md`, `src/operations/rules/`, the firmware's graph-rule element files) stays until it is taken out.
2. **Three readers watch the old rule folder.** The loader (`src/operations/rules/index.js`, `loadRules`), the firmware's graph-rule items (`src/firmware/graph-rules.js`, which refuses a rule file with no entry in `docs/GRAPH_RULES.md`) and the install (`catalog/lifecycle/_seed.js`, `SEED_RULES` and `SEED_LEFT_OUT`). Each reads only the top level of `src/operations/rules/`.
3. **`rules check` is built on the old rulebook.** `rulesNamed`, `inOrder` and `coverageOf` in `catalog/rules/_rules.js` read `loadRules()` and the twelve element files. The walk itself (ADR 0053 Decision 4) uses only a rule's `name`, `scan`, `violations`, `subjectOf` and `whole`, and sorts its rules by the old rulebook's numbers.
4. **The firmware's symbols, read in the graph.** ρ is the relationship type concept, the `ConceptHeader` at `39998:<assistant>:relationship-type`. π is the type `IS_A_SUPERSET_OF`, the alias of `CLASS_THREAD_PROPAGATION`; ι is `IS_THE_CONCEPT_FOR`; ε is `HAS_ELEMENT`. An instance of a concept is an element (ε) of its superset (ι) or of a set under it (π, at any depth). Firmware installs each relationship type as an element of ρ, with its alias in the element's json tag. A node's identifier is its `tapestryKey`; `lifecycle migrate --migration tapestry-keys` gives every node a key and the label `TapestryNode`, and makes the uniqueness rule `tapestry_key` on `TapestryNode.tapestryKey` (`src/lib/tapestry-key-cypher.js`).
5. **The firmware's engine is the reference for each rule's meaning.** For R0 it reports only a graph with no node, since its nodes are their identifiers. For R8 it reports π when π is not an instance of ρ.

## Options considered

### Option A — A new folder and a new command beside `rules check`
*Pros:* The old rulebook, its guards, the firmware's items and the install don't change. *Cons:* Two check commands for a while.

### Option B — Add the new rules to `src/operations/rules/` and run them from `rules check`
*Cons:* Each file needs an entry in `docs/GRAPH_RULES.md`, becomes a firmware graph-rule item and is weighed by the install's list. That changes the old rulebook, which stays as it is until it is taken out.

### Option C — Point `rules check` at the new list now
*Cons:* It changes the answer of a command the old rulebook's reviewers rely on, before that rulebook is gone.

## Decision

We chose **Option A**.

### Decision 1 — Their own folder and command

The scans live in `src/operations/brain-rules/` and run from `rules check-brain`. Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `_seed.js` changes, so the old rulebook and the firmware's files stay as they are until the old rulebook is removed. Then `rules check` points at the new folder and `check-brain` goes. Both commands report only.

### Decision 2 — The list

`brain-rules/index.js` exports `RULES`, a frozen list of 15 frozen entries, in this order: R0 to R11, then `tapestry-link-names-a-node`, `enumerated-value-allowed`, `word-types-hold-concept-keys`. Each entry is `{ id, name, says, rule, canRun }`: the id `graph-rule/<R0 … R11 or the kept name>`; the name in lower case, which fits a finding id's rule part; the rule as the firmware states it; the rule the walk runs, or null while no scan is built; and `canRun(read, scope)`, null or the reason it can't run. `named(names)` picks entries in the list's order and refuses a name that is none of the 15 with `unknown-rule`.

### Decision 3 — The command

`rules check-brain` takes the inputs `rules check` takes, and its answer has the same fields with one change: `notRun` holds `{ id, name, why }` for each of the 15 it didn't run, in the list's order. `why` is `not-built` (no scan yet, whether or not the call named it), then `not-asked` (the call named other rules), then `cannot-run: <reason>` from `canRun`. `complete` is true only on the last page of a check that ran all 15 and counted nothing in `notJudged`.

It runs the walk of ADR 0053 with the new option `order`: a function from the rules to the order they run in. `rules check-brain` passes the list's own order. Left out, the walk sorts as it did, so `rules check` answers as before. The cursor's fingerprint holds the version `brain-rules-1`, the scope and the names asked for, and a place must name a rule that runs in this call; anything else is `invalid-cursor`.

### Decision 4 — R0

R0 judges the whole graph, and can't run over a concept or a node. Its items, each its own subject, in the order of their text:

- `constraint=TapestryNode.tapestryKey`: the database has a uniqueness rule, whatever its name, of type `UNIQUENESS`, `NODE_PROPERTY_UNIQUENESS` or `NODE_KEY`, on the label `TapestryNode` and the property `tapestryKey` alone. Read with `SHOW CONSTRAINTS`. Finding: `no-key-rule`.
- `element-id=<id>`: each node whose `tapestryKey` is missing, `''` or `'{}'`, named by its Neo4j element id, since it has no key. The read orders by the id with `:` written `%3A`, which is the subject's text; the scan fails loudly if an id holds anything else that encoding changes. Finding: `no-key`.
- `graph=graph`: the graph holds a node, as the firmware's engine asks. Finding: `no-node`.

Its scan pages: the rule item, then the nodes a read at a time, then the graph item once the nodes are done. Each finding's `choice` names `lifecycle migrate --migration tapestry-keys` (or `lifecycle seed-firmware` for an empty graph).

### Decision 5 — R8

R8 judges the whole graph, and can't run over a concept or a node, or when ρ has no address: no assistant key, or no relationship type concept in the active firmware. The rule finds ρ and the relationship types the way the graph operations do, through `firmwareUuid` and `rel` in `_concepts.js`, so a change in how firmware's nodes are found carries over to it. Its one item is the type π, `type=IS_A_SUPERSET_OF`, read from the active firmware. It holds when some element of a set on ρ's class thread has a json tag whose `relationshipType.alias` is π. The json is text, or an LMDB reference to an object or to text, read as the graph operations read a json tag (`_concepts.js`, `readJson`). Findings: `no-concept` when ρ's header isn't in the graph, `not-an-instance` otherwise. When a read of the LMDB store throws for some element and no other element names π, the item is left unjudged, `json-unreadable`, and counted in `notJudged`, since R8 can't tell whether that element names π. The read follows `IS_THE_CONCEPT_FOR`, `IS_A_SUPERSET_OF*0..12` and `HAS_ELEMENT`, by the firmware's aliases. The bound keeps a wide or looped set tree under ρ from costing an unbounded walk; Cypher lists paths, not nodes. Twelve sets down is as deep as the install's own reads of a class thread go (10 or 12 hops, `src/firmware/install.js`). π in a set deeper than that isn't read, and R8 reports `not-an-instance`.

### Decision 6 — Lookups by key

A lookup by key in the new files goes through `TapestryNode`, as ADR 0053 Decision 8 has it for rule files. R0's read of nodes with no key matches every node on purpose, and tests the key with `coalesce`.

## Consequences

- An agent can check R0 and R8 today, and sees the other 13 named `not-built`.
- Later stories add scans to the folder, one rule or a few at a time, with no change to the old rulebook.
- Two check commands exist until the old rulebook is removed.
- The catalog counts 67 operations.
- A node with a key and no `TapestryNode` label is outside the uniqueness rule's reach and R0 doesn't report it yet. Nor does R0 list the keys two nodes already share when the rule is missing; ledger row `2026-12-08-r0-lists-no-shared-keys` holds a read for them. The command's description says both.

## Measured

On a throwaway Neo4j 5.26.10, 2026-12-08, through `callOperation` with the real `graph.read` (a READ session), on graphs of a few nodes:

- `SHOW CONSTRAINTS YIELD name, type, entityType, labelsOrTypes, properties RETURN …` runs in a READ session. The rule `tapestry_key` comes back with type `UNIQUENESS`, entity `NODE`, `["TapestryNode"]` and `["tapestryKey"]`.
- A clean graph: R0 and R8 run, three items judged, nothing found.
- Six nodes with a missing, `''` or `'{}'` key: six `no-key` findings. Element ids look like `4:<database id>:<number>`, so the order is by text (`…:10` before `…:5`), and Neo4j's order of the encoded text matched JavaScript's. Pages of 2 gave the one call's findings, in three pages.
- The rule dropped: `no-key-rule`. The same rule made under another name: nothing found for the rule.
- π an element of no set of ρ's: `not-an-instance`. ρ's header gone: `no-concept`. An empty graph: `no-node` and `no-concept`.

After the review, on a second throwaway Neo4j 5.26, R8 with the bound `*0..12`: π 12 sets below ρ's superset holds; 13 sets below is `not-an-instance`; a loop from the deepest set back to the first, with π 12 or 5 sets down, holds and the read ends.

No timing was taken. R0's read of nodes with no key has no index to use and reads every node, as the tapestry-keys migration's counts do.
