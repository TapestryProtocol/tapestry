# ADR 0132: `graph create-concept` makes the new concept's property tree, and stores its JSON

**Status:** Accepted (the owner, 2026-12-23: "Approve and build")
**Date:** 2026-12-23
**Story:** `132-a-new-concept-starts-with-its-property-tree.md` (approved by the owner, 2026-12-23: "Design the fix")
**Builds on:** ADR graph-operations-first-slice/0016 (create-concept), 0018 (the property writes), 0127 (the Properties Set); ADR word-property-nodes/0001 Decision 5 (property writes refresh the Tapestry LMDB); ADR concept-health-audit/0001
**Read at:** staging 859f33c5

## Context

1. `create-concept` writes a JSON Schema with `name`, `slug` and `description`, and no property node for them. ADR 0065 fact 6 records it.
2. It has no `afterCommit`, so the Tapestry LMDB gets no entry for any node it makes. `graph check-concept` reads the JSON Schema and the property nodes from there, so a new concept fails on both counts.
3. `describe-concept`'s `properties` lists property nodes only, and the Explorer's "New element" form draws its inputs from that list. So for a new concept it shows no Description input today, though the JSON Schema takes one.
4. `conceptNodes` is shared with the firmware installer's target (`src/firmware/target.js`) and with `renameRows`.
5. `commit` in `_properties.js` holds everything a property write does. The parts that build a node's JSON (`planFor`, `jsonFor`, `treeGraphJson`) read no graph.

## Options considered

### Option A: run the property write inside create-concept
After the eight nodes, call `load` and `commit` with the concept's own JSON Schema.
- For: no new code path.
- Against: it reads back what the same transaction just wrote, rewrites two nodes it just made, and brings `set-schema`'s refusals into create-concept. An instance whose *property* concept has no usable JSON Schema could then make no concept at all, which breaks AC6. `load` also refuses a concept at a firmware address while firmware safety is on.

### Option B: build the tree in memory with the property writes' own builders (chosen)
Before writing, work out the three nodes and the final JSON of the primary property and the property tree graph with `planFor`, `jsonFor` and `treeGraphJson`. Then write everything once.
- For: one definition of a property node, no new refusal, nothing written twice.
- Against: two small pieces of `commit` move into functions both use.

### Option C: change `conceptNodes`
- Against: it changes what a firmware install makes, which AC6 rules out.

## Decision

**Option B.**

1. **The nodes.** `name`, `slug` and `description` each get a node as `graph add-property` makes one: labels `ListItem` and `Property`, no event, the assistant as author, `IS_A_PROPERTY_OF` the primary property, and an element of *property*'s superset. The addresses follow the same rule (`<field>-<hash of the parent's address>`, then the next free nonce).
2. **The primary property and the property tree graph** are written once, with the JSON a property write would leave: the primary property gains `property.schema`, and the graph lists the three nodes and their links. Every other core node is exactly as today.
3. **The Properties Set** holds four nodes: the primary property and the three.
4. **All in the one transaction,** under the concept lock.
5. **The change entry** keeps `concept-created` with its eight nodes and `count` 8, and gains three `property-added` changes in `add-property`'s shape.
6. **The answer** gains `properties` (the three, as `set-schema` answers them), `cacheOutOfDate` and `cacheNotRebuilt`. `concept.nodes` stays the eight. `already-exists` answers empty lists and `false`.
7. **After the commit** the Tapestry LMDB gets each node's entry through `refreshedList`, in this order: the Properties Set, the primary property, the three, the other six core nodes, the Properties Set again, then *property*'s superset. The set goes twice because its entry and its elements' entries name each other's slugs. Each node is named at most once in `cacheNotRebuilt`.
8. **A repeat** still changes nothing and refreshes nothing. If a refresh failed, `graph set-schema` with the concept's own JSON Schema retries the nodes the Health Audit reads.

## Checked before writing this

Run in memory, on a copy of staging's code, with no graph:
- The three nodes and the primary property, read back, need no change from the JSON Schema: `treeInLine` would be true.
- The JSON Schema rebuilt from them is the same text.
- Each of the three fits firmware 1.0.0's *property* JSON Schema, and the primary property fits *property* and *primary property*.
- Odd names work the same: `c++`, `web 3`, `naïve Café`, a 200-character name and `__proto__`.

## Consequences

- A new concept passes its Health Audit from the start.
- **The Explorer shows more for a new concept, with no Explorer change and no new wording:** three fields on Properties, the property tree in its pictures, and an optional Description input on "New element".
- Making a concept takes longer: three more nodes, and 13 entries built after the commit. Not measured; the review measures it on a scratch stack.
- **A rename still leaves the property nodes behind,** as it does today for every concept that has them. `update-concept` rewrites the concept's name in the JSON Schema's field descriptions and not in the property nodes. `treeInLine` turns false until the next property write. The Health Audit still passes, since it compares fields, places and types. `update-concept` also leaves the Tapestry LMDB as it was. This needs a story of its own.
- The entries of the firmware sets that gain an element, other than *property*'s superset, are not rebuilt, as after `create-element`.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/catalog/graph/_properties.js`: move two pieces of `commit` into functions it calls, with no change in what it does: `freeAddresses` (the address loop) and `makeProperty` (the node, its tags and its two links). Add `newTree({ nodes, oKey, ids })`, which returns the plan, the three nodes' JSON, and the final JSON of the primary property and the property tree graph.
- `src/operations/catalog/graph/create-concept.js`: use them between `conceptNodes` and the writes; pass the four keys to `alignPropertiesSet`; add the changes, the answer's fields and `afterCommit`. The description's paragraph on the JSON Schema says the property nodes are made.
- `clients/mcp/src/firmware-guard.js`: its reason for `create-concept` says "eight new nodes"; correct the words. The rule doesn't change.
- Docs: BIBLE §29 "What a write does after it commits"; the `create-concept` row of `docs/GRAPH_OPERATIONS_CATALOG.md`; the CLI skill's line on a new concept; a dated note on ADR 0065 fact 6.
- Not touched: `conceptNodes`, `src/firmware/`, `firmware/`, `ui/`, the older signed route.

## Out of scope

As the story says. Also: a rename's effect on property nodes and stored JSON.

## Amendment 1: what the build and its review changed (2026-12-24)

Reported to the owner with the build, who answered "Approve and open the PR" (2026-12-24).

1. **Names.** `freeAddresses` is `giveAddresses`, and `newTree` is `planNewTree`. `madeProperty` and `notYetRebuilt` are shared too.
2. **A first refresh that fails.** Decision 7 refreshes the Properties Set twice. When only the first of the two fails, the primary property's and the three property nodes' entries name the set without its slug, and nothing said so. `afterCommit` now refreshes those four again (NP23).
3. **What puts a failed refresh right.** Decision 8's `set-schema` retries the primary property, the property nodes, the JSON Schema node, the property tree graph, the Properties Set and *property*'s superset. It does not retry the header, the superset, the concept graph or the core nodes graph. `cacheNotRebuilt`'s description on this operation says so.
4. **A rename leaves the stored JSON behind, and a derive no longer mends it.** Consequences says `update-concept` leaves the Tapestry LMDB as it was. Before this change a new concept had no entry there, so a derive after a rename built one from the graph. Now it has one, and a derive (the Dashboard's, or a node's own) builds on the `word` it finds stored, so the old names stay. Concepts already derived behave this way today. `update-concept` needs an `afterCommit` of its own; that belongs to the story on renames, and should come next.
5. **An instance whose *property* concept asks for more.** If its JSON Schema requires a field these nodes don't have, the concept is made all the same (no new refusal), and the next property write on it is refused `invalid-fields`.
6. **`__proto__`.** A concept with this name has its tree in line in the graph. The Tapestry LMDB's encoder can't hold a key of that name, so `check-concept` can't find its section. That was so before.
7. **Deleting.** `delete-concept` names the entries it leaves in the Tapestry LMDB, as before; a new concept now leaves eleven.
8. **Not timed on a real Neo4j.** In one transaction, making a concept went from 41 write statements and 10 reads to 56 and 12, and from no store writes to 13 after the commit (counted over the test graph).
