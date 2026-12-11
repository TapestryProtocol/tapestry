# Test Plan: Story 118, no brain rule gives a way on for a firmware set-link node on a fresh install

**Story:** `engineering-team/stories/graph-operations-first-slice/118-brain-rules-and-firmware-set-links.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0095-firmware-set-links-are-firmwares.md` (Consequences, open question 2)
**Date:** 2026-12-10

Stack-free. One new suite found by `test/operations.test.js`: `test/operations/rules/check-brain-set-links.test.js`, which also runs alone with `node`. No existing suite changes, and no code does, so every case passes before and after: each is a guard, and the row says what change it stops. The suite exports `run()` and, run alone, exits 1 when a case fails (review 118, finding 1).

## The graphs

**INSTALLED.** `test/helpers/seedFirmwareFixtures.js`'s `runSeed`: a first `lifecycle seed-firmware` run over a copy of `firmware/active`, on an empty graph, over the cypher engine, as `firmware-set-links.test.js`'s FL17 builds it. Its set-link nodes are the live nodes, not labelled `Set`, that hold each of the `nodeFrom`, `nodeTo` and `relationshipType` tags.

**DAMAGED.** INSTALLED with every `HAS_ELEMENT` link that ends at the first set-link node taken out, so no concept's class thread reaches it.

**The child.** Each case runs in a child with the install's environment (its assistant key and firmware folder): `src/operations/graph.js`'s `read` is `test/helpers/cypherEngine.js` over the graph's file, `SHOW CONSTRAINTS` answers the key rule `lifecycle migrate` makes, and `K.isFirmwareNode` on the `_concepts.js` module is wrapped so that each address a reader asks about is recorded. The seven readers call it through that module (`concepts().isFirmwareNode`, `Kc.isFirmwareNode`), so the wrap sees every call. `rules check-brain` is called through `callOperation` as the owner, with `scope` graph, following each cursor to the end.

## Tests

| Case | What it holds | The change it stops |
|---|---|---|
| **BS1** [AC3] | INSTALLED holds one set-link node for each of firmware's set files (22 on v1.0.0), each with a key, an address and a name holding ` IS_A_SUPERSET_OF `. `K.isFirmwareSetLink` and `K.isFirmwareOwn` mark each from its own properties, and `K.isFirmwareNode` marks none. | An install or a mark that changes so the rest of the suite would test nothing: no set-link nodes, or `isFirmwareNode` seeing them, which would hide a reached one. |
| **BS2** [AC2, AC3] | `rules check-brain` at `limit` 200 runs the 13 built rules to its last page; no finding names a set-link node; the wrapped `K.isFirmwareNode` is asked about none of their addresses; at least one finding of the seven readers' rules names a node (R5's nine on v1.0.0), and for each of those rules the wrap holds an ask from that rule's own reader file about one of its findings' nodes; no reader file asked about a set-link node. | A change to a rule, to the install or to the firmware that hands a set-link node to a reader, which would then give the instance's own way on for firmware's node. The per-file check stops a wrap that is never called, or a reader of a rule with findings that stops asking the module: `word-types-hold-concept-keys`' copy under `src/operations/rules/` asks about every judged node with JSON, so an ask by address alone can't tell the readers apart (review 118, finding 2). The readers of rules that find nothing on a fresh install (R1, R3, R4, R6, R7, R9 and the two kept entries) ask nothing here, so only BS5 sees R1's ask, and the others' asks are held by review. |
| **BS3** [AC4] | Each built rule alone, `canRun` then its `scan` over the whole graph with no page, then its `violations` of the set-link nodes among its items: R1, `tapestry-link-names-a-node` and `word-types-hold-concept-keys` list all of them and find nothing on them; R1 and `tapestry-link-names-a-node` leave none unjudged; `word-types-hold-concept-keys` counts each `no-json`; every other rule lists none; the wrap is asked about none. | A rule that starts to list them, or one of the three that starts to find something on them. It says which rule moved, where BS2 says only that one did. |
| **BS4** [AC3] | At `limit` 5 the check takes more than one call and gives BS2's findings in BS2's order, the same set of addresses asked about, and none of a set-link node. | A reader reached only on a later page, or a cursor that skips a rule's findings. |
| **BS5** [AC5] | Over DAMAGED, R1 names the first set-link node, `no-concept`; its address is among those the wrap was asked about, from `brain-rules/r1.js`; its way on is the instance's own node's, "Add it to a concept (graph add-to-concept)". | A suite that can't see a reached node: if R1 stopped asking `isFirmwareNode`, or the wrap stopped recording, BS2 would pass with a node reached. It also records today's way on for that case, the one ADR 0095's Consequences describe. |

## Run

- `node test/operations/rules/check-brain-set-links.test.js`
- `node test/operations/rules/check-brain.test.js`, `node test/operations/graph/firmware-set-links.test.js`
- `bash scripts/harness-lint.sh`
