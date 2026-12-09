# ADR 0059: `rules check-brain` runs R1, every node an instance of some concept

**Status:** Proposed
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/59-check-brain-runs-r1.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command), ADR graph-operations-first-slice/0058 (the cursor's version, R2's reading of ρ)

## Context

1. **R1.** "Every node is an instance of some node." The firmware's engine takes every concept, which is every node with an `IS_THE_CONCEPT_FOR` link, and its instances: the elements of its superset and of each set below it by `IS_A_SUPERSET_OF`, at any depth. Each node of the graph that is an instance of none breaks R1. The engine puts no label on the concept or the set.
2. **Word.** Firmware's word concept sits above the others: each concept's superset is under word's superset, so word's class thread reaches nearly every element. The old rulebook's `node-has-a-concept` didn't count word for that reason, and asked for a concept other than word. The firmware's engine counts word like any concept. The team kept both readings, as two findings: `no-concept`, the engine's, and `only-word`, the stricter one.
3. **What isn't judged.** The team's scope leaves tags (`NostrEventTag`) and change entries (`GraphChange`) out of R1, neither listed nor counted; change entries stay out until the firmware has a concept for them, which is deferred. Person nodes (`NostrUser`), placeholders and the trust pipeline's card sets and cards are counted in `notJudged`: no concept is meant to reach them yet.
4. **Placeholders today.** Two shapes. The import makes a `NostrEvent` with no `created_at` at an address whose letter it doesn't hold, and the graph operations call such a node a placeholder (`_nodes.js`'s `factsOf`). `lifecycle seed-firmware` makes, for a `b` tag's claim on an address it doesn't hold, a node with that address, a key, the label `TapestryNode` and nothing else; its comment calls it a placeholder the import takes over when the curator's letter arrives. A fresh install of firmware v1.0.0 makes six of the second shape.
5. **Size.** Every node gets a random v4 UUID as its tapestryKey (`src/lib/tapestry-key-cypher.js`), so nodes of every kind are spread evenly through the key's order. A brain can hold millions of nodes, most of them tags and person nodes.
6. **The walk.** `catalog/rules/_rules.js`'s walk counts in `notJudged` only what a rule's `violations` marks unjudged, one item at a time. An unmerged story of the old rulebook added a hook, `countLeftOut`, for what a scan leaves out.

## Options considered

### Option A — List the keyed nodes, leave out the uncounted and the counted kinds in the read, and count the latter once with `countLeftOut`
*Pros:* A read returns at most a page of keys, straight from the key's index. Millions of person nodes cost one count read, not one item each. *Cons:* The walk gains a hook. A read skips the left-out kinds as it goes, so its work is a page divided by the share of nodes it judges.

### Option B — List every keyed node, and mark the left-out kinds unjudged one by one
*Pros:* Each read's work is one page. The walk stays as it is. *Cons:* A brain with two million person nodes takes a hundred calls to count them, each 20,000 items, and the tags would have to be listed to be skipped.

### Option C — Judge only `no-concept`, as the engine does
*Cons:* The team asked for both findings. A node only word reaches would pass.

## Decision

We chose **Option A**.

### Decision 1 — Meaning

A concept reaches a node when `(h)-[:IS_THE_CONCEPT_FOR]->()-[:IS_A_SUPERSET_OF*0..12]->()-[:HAS_ELEMENT]->(n)`, the types from `_concepts.js`'s `rel()`. `h` is any node, as in the engine; so is the node `IS_THE_CONCEPT_FOR` reaches. The bound of 12 sets is R2's and R8's (ADR 0057 Decision 5), and keeps a read over a ladder of diamonds bounded. The word concept is the node whose `uuid` is `_concepts.js`'s `firmwareUuid('word')`.

For each node: some concept other than word reaches it, and it holds; only word reaches it, `only-word`; nothing reaches it, `no-concept`. Each is read with an `EXISTS` subquery that starts from the node and stops at the first path it finds.

### Decision 2 — Items and order

R1 judges the whole graph only. Its items are `{ node: <tapestryKey> }`, its subject the walk's default, `{ kind: node, key }`, whose text is the key. Its scan reads

`MATCH (n:TapestryNode) WHERE n.tapestryKey > $after AND n.tapestryKey <> '{}' AND <not a tag, a change entry or a left-out kind> RETURN n.tapestryKey AS key ORDER BY key LIMIT <page>`

with `>=` on an inclusive page. A key that isn't text compares to nothing and is left out of the read. The walk refuses a scan whose subjects don't rise, so an order of Neo4j's that JavaScript's doesn't share fails the call loudly; random UUIDs are plain ASCII.

### Decision 3 — What it counts and doesn't judge

A node that isn't a tag or a change entry is, by the first kind it fits:

- `no-key`: not a `TapestryNode` with a text `tapestryKey` other than `''` and `'{}'`. R0 names each by its element id, and `lifecycle migrate --migration tapestry-keys` gives it a key and the label;
- `person-node`: a `NostrUser`;
- `placeholder`: no `created_at`, and a `NostrEvent`, or a node with an address and no label but `TapestryNode` (Context 4);
- `trust-pipeline-node`: a `SetOfNostrUserWotMetricsCards` or a `NostrUserWotMetricsCard`;
- else it is listed and judged.

`countLeftOut(read, scope)` reads each kind's count, four reads, and the walk adds them to `notJudged` when R1 ends: in the call that reads past its last item. A call that stops inside R1 adds nothing, so a check counts them once. The hook is the unmerged story's, unchanged; no rule of `rules check` has one, so `rules check` answers as before. `violations` reads each node's labels and `created_at` too, and marks a node of a left-out kind unjudged with its kind, so a node handed to it from elsewhere is never a finding.

### Decision 4 — Findings and the way on

A finding has `node` (the node as reads answer one, from the same read), no fix, and a message naming the node, its address and its labels. `choice.why` says that `rules check-brain` only reports and that the node's concept is the owner's call. `choice.wayOn`, by the first that fits:

- a concept header, superset, set, JSON schema or property (`ConceptHeader`, `ListHeader`, `Superset`, `Set`, `JSONSchema`, `Property`): `graph add-to-concept` refuses the concepts these belong to (`made-elsewhere`), since `graph create-concept`, `create-set` and `add-property` make them with that wiring; install the firmware again if it is firmware's;
- another author's node: add it to one of this instance's concepts; `graph delete-node` leaves it as its author wrote it;
- this instance's own, `only-word`: add it to a concept other than word, or delete it;
- this instance's own, `no-concept`: add it to a concept; `graph delete-node` takes only a node some concept reaches.

### Decision 5 — When it can't run

`canRun` asks for the whole graph and an address for word. With none, `notRun` says `cannot-run` and why: without word's address an `only-word` node would pass. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.

## Consequences

- `rules check-brain` runs four rules: R0, R1, R2 and R8. Eleven answer `not-built`.
- A brain with person nodes, placeholders or trust-pipeline nodes is never `complete`: they are counted in `notJudged` on every check.
- The walk's `countLeftOut` hook is shared with `rules check`, which has no rule that uses it.
- The cursor's version goes from `brain-rules-2` to `brain-rules-3`.
- A node 13 sets below its concept's superset is `no-concept` here, though the engine counts it.
- A concept header that no concept reaches is a finding, as the engine has it (every concept is an instance of κ), and no graph operation can add it to the concept-header concept.

## Measured

To come.
