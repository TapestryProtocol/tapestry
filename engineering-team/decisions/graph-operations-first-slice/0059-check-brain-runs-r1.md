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

`MATCH (n:TapestryNode) WHERE n.tapestryKey > $after AND n.tapestryKey <> '{}' AND <not a tag, a change entry or a left-out kind> RETURN DISTINCT n.tapestryKey AS key ORDER BY key LIMIT <page>`

with `>=` on an inclusive page. A key that isn't text compares to nothing and is left out of the read. `DISTINCT` makes a key two nodes share one item, so it can't fall on two reads, where the second would start past it, or twice in one, which the walk refuses. The judging read then finds more than one node for that key, and `violations` leaves the key unjudged, `key-shared`, counted once in `notJudged` whatever kinds the nodes are: which node the key names is R0's question, and R0 doesn't yet list shared keys. A node of a left-out kind on a shared key is also counted under its kind. The walk refuses a scan whose subjects don't rise, so an order of Neo4j's that JavaScript's doesn't share fails the call loudly; random UUIDs are plain ASCII.

### Decision 3 — What it counts and doesn't judge

A node that isn't a tag or a change entry is, by the first kind it fits:

- `no-key`: not a `TapestryNode` with a text `tapestryKey` other than `''` and `'{}'`. R0 names each by its element id, and `lifecycle migrate --migration tapestry-keys` gives it a key and the label;
- `person-node`: a `NostrUser`;
- `placeholder`: no `created_at`, and a `NostrEvent`, or a node with an address and no label but `TapestryNode` (Context 4). An address is a `uuid` that is text other than `''`, in the Cypher (`coalesce(n.uuid > '', false)`) and in `violations` alike, so a node whose `uuid` is `''` or a number is judged;
- `trust-pipeline-node`: a `SetOfNostrUserWotMetricsCards` or a `NostrUserWotMetricsCard`;
- else it is listed and judged.

`countLeftOut(read, scope)` reads each kind's count, four reads, and the walk adds them to `notJudged` when R1 ends: in the call that reads past its last item. A call that stops inside R1 adds nothing, so a check counts them once. The hook is the unmerged story's, unchanged; no rule of `rules check` has one, so `rules check` answers as before. `violations` reads each node's labels and `created_at` too, and marks a node of a left-out kind unjudged with its kind, so a node handed to it from elsewhere is never a finding.

### Decision 4 — Findings and the way on

A finding has `node` (the node as reads answer one, from the same read), no fix, and a message naming the node, its address and its labels. `choice.why` says that `rules check-brain` only reports and that the node's concept is the owner's call. `choice.wayOn`, by the first that fits:

- a concept header, superset, set, JSON schema or property (`ConceptHeader`, `ListHeader`, `Superset`, `Set`, `JSONSchema`, `Property`): `graph add-to-concept` refuses the concepts these belong to (`made-elsewhere`), since `graph create-concept`, `create-set` and `add-property` make them with that wiring; install the firmware again if it is firmware's;
- one of firmware's own nodes, by `_concepts.js`'s `isFirmwareNode` on its address (an element that declares a relationship type, say): `graph delete-node` refuses it (`firmware-node`), so install the firmware again (`lifecycle seed-firmware`), which makes it again as its file says;
- another author's node: add it to one of this instance's concepts; `graph delete-node` leaves it as its author wrote it;
- this instance's own, `only-word`: add it to a concept other than word, or delete it;
- this instance's own, `no-concept`: add it to a concept; `graph delete-node` refuses a node no concept's class thread reaches at any depth (`not-an-element`). R1 looks 12 sets down and `delete-node` at any depth, so the text says what `delete-node` refuses and leaves it there.

### Decision 5 — When it can't run

`canRun` asks for the whole graph, an address for word, and a concept at that address in the graph: a `TapestryNode` whose `uuid` is word's address and that starts an `IS_THE_CONCEPT_FOR` link. With no address, `notRun` says `cannot-run` and why: without it an `only-word` node would pass. With no concept at the address, it says the same and names the address and `lifecycle seed-firmware`: the graph's word may sit at another address (firmware installed under an earlier assistant key, or a graph restored from another instance), and the judging read would then take it for any other concept, so an `only-word` node would hold. A header at the address without the label `TapestryNode` counts as none, which refuses rather than passes. This costs one more read each call, a lookup of one row by word's address. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.

## Consequences

- `rules check-brain` runs four rules: R0, R1, R2 and R8. Eleven answer `not-built`.
- A brain with person nodes, placeholders or trust-pipeline nodes is never `complete`: they are counted in `notJudged` on every check.
- The walk's `countLeftOut` hook is shared with `rules check`, which has no rule that uses it.
- The cursor's version goes from `brain-rules-2` to `brain-rules-3`.
- R1 doesn't run on a graph with no word concept at this instance's address for it: a graph restored from another instance, or installed under another assistant key, needs the firmware installed again first. Each call makes one read to find out.
- A node 13 sets below its concept's superset is `no-concept` here, though the engine counts it.
- A concept header that no concept reaches is a finding, and `graph add-to-concept` refuses to add it to the concept-header concept; its way on says so.
- A read of the scan passes over the nodes it leaves out on its way to a page: on a graph where R1 judges a quarter of the nodes, about four index rows a node judged.
- The four counts grow with the graph: `no-key` scans every node, the other three every keyed node. They run after R1's last read, and the walk doesn't look at the call's time limit between them. No run on a graph where R1 judges under 1% of the nodes has been measured, so whether one read of the scan, or the counts, stay inside a call's 20 seconds there is not known.

## Measured

On a throwaway Neo4j 5.26 (the plain `neo4j:5.26` image, 2 GB, a 768 MB heap), 2026-12-08, through `callOperation` with the real `graph.read`:

- **A fresh install** of firmware v1.0.0 by `lifecycle seed-firmware` (3,245 nodes, 3,714 links; no `lifecycle migrate` yet). R1 judged 461 nodes and found nothing; it counted 6 placeholders, the nodes the install makes for six `b` tags' claims on another author's concepts (Context 4), and nothing else. The 2,777 json tags and the install's change entry were neither listed nor counted. 13 nodes are reached by a firmware concept and not by word; none is reached by word alone. All four rules in one call: 14 reads, 964 ms; R0 found the missing uniqueness rule.
- **A large graph.** After `lifecycle migrate --migration tapestry-keys` and the brain's constraints and indexes, the same install grown in bulk to 1,146,020 nodes and 604,298 links: a concept made by `graph create-concept` and `create-set` with 300,000 elements, each with a json tag; 500,000 person nodes; 20,000 placeholders (`NostrEvent`, no `created_at`); 20,000 card sets; 2,000 own nodes in no concept; 500 elements of word's superset alone; 200 nodes with no key and no `TapestryNode`.
  - R1 alone, pages of 200: 16 calls, 6.6 s in all, the slowest call 1.1 s (the first). 302,970 nodes judged; 2,000 `no-concept` and 500 `only-word`, each the node built for it; `notJudged` `no-key` 200, `person-node` 500,000, `placeholder` 20,006, `trust-pipeline-node` 20,000, the same on the last page whatever the page size. Pages of 50: 50 calls, 5.4 s. All four rules: 17 calls, 6.1 s.
  - The scan, 608 reads: 2.0 s in all, at most 320 ms. Its plan seeks the key's index by range and filters before the limit; a page of 500 passed about 1,900 index rows and made about 7,000 db hits, since R1 judges about a quarter of the nodes.
  - The judging read, 606 reads of up to 500 keys: 3.5 s in all, at most 42 ms, about 11,000 db hits a page. Its plan starts from each key by the unique index and runs the class-thread walk as a semi-apply that stops at the first concept it finds. The read asks for word's walk only when that one found nothing (a `CASE`); the profile didn't show it apart.
  - The four counts, once a check: 442 ms for `no-key` (a scan of every node), 304 ms for `person-node` (the planner seeks the key's index over every keyed node rather than the `NostrUser` label), about 400 ms for `placeholder` and 33 ms for `trust-pipeline-node`.

A read's work grows with a page and the share of nodes R1 leaves out, never with the graph's links. The counts grow with the graph's nodes, once a check. Not measured: a ladder of diamonds under a superset, which the bound of 12 sets keeps finite, and a graph where R1 judges under a few percent of the nodes.
