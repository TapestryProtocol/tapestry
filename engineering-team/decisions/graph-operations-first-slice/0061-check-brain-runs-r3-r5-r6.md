# ADR 0061: `rules check-brain` runs R3, R5 and R6

**Status:** Proposed
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/61-check-brain-runs-r3-r5-r6.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command), 0058 (the cursor's version), 0059 (R1's reading of a class thread, `key-shared`, the walk's `countLeftOut`), 0060 (a scan that picks the cheaper of two reads)

## Context

1. **The engine.** The firmware's engine (`check()`) derives everything from four link types: ι `IS_THE_CONCEPT_FOR`, π `IS_A_SUPERSET_OF`, ε `HAS_ELEMENT`, β `IS_THE_JSON_SCHEMA_FOR`. Its `supersets` are the nodes an ι link ends at; its `sets` are those and every node π reaches from them; a concept's instances are the elements of its superset and of each set below it. It reads no labels.
   - R3: each node an ι link starts at whose instances aren't empty is an instance of κ.
   - R5: each instance of κ has exactly one ι target (the engine keeps a triple once, so two links between the same two nodes are one); each ι target is an instance of σ; each instance of σ is in `sets`.
   - R6: the first node of each ε and π triple is in `sets`.
2. **The mapping.** κ is this instance's `concept-header` concept and σ its `superset` concept, each at `_concepts.js`'s `firmwareUuid(slug)`. A fresh install makes each concept header an element of concept-header's superset and each superset an element of superset's or of set's (the graph operations' `MEMBERSHIPS` do the same for a new concept). ε, ι and π are `_concepts.js`'s `rel()` `TERM`, `INIT` and `PROP`.
3. **A fresh install of firmware v1.0.0** gives nothing for R3 or R6, and nine findings for R5 (b): firmware's own supersets of superset, word, validation-tool and six more are elements of set's superset and of no set on superset's class thread. Superset's own superset is one of them. The other supersets of the install are elements of superset's superset. The install's prune step is the likely cause: it takes out a link to a set that is also reachable another way, and set's superset is below superset's. `graph add-to-concept` refuses the superset concept (`made-elsewhere`), so no graph operation puts them back; reinstalling makes the same graph (Measured).
4. **Sizes.** These rules' items are concepts, supersets and the nodes that hold elements: thousands, in a graph of millions. ADR 0059 Consequences left R1's case open, where a read of the key's index passes every node for the few it judges.
5. **The test engine** (`test/helpers/cypherEngine.js`) refuses `UNION`.

## Options considered

### Option A — One read per kind of item, from the link's type, merged in JavaScript
*Pros:* Each read starts from the few links that make an item, never from the key's index. The test engine runs each. *Cons:* A rule with three kinds of item makes three reads a page; R6's `HAS_ELEMENT` links are as many as the graph's elements.

### Option B — R1's read of the key's index, with an `EXISTS` for each kind
*Cons:* A page passes the index until it has found a page of items; with thousands of items among millions of nodes the first read passes the whole index (ADR 0060's 33.9 million db hits at 923,888 nodes for 100 items).

### Option C — One rule for R3, R5 and R6 together
*Cons:* Three sentences, three ids, three ways to break; the list has one entry each.

## Decision

We chose **Option A**, with R6's `HAS_ELEMENT` read bounded as Decision 5 says.

### Decision 1 — What they share: `brain-rules/_thread.js`

A new file holds what the three read, as `_rho.js` holds R2's and R8's ρ:

- `handle(slug)`: `_concepts.js`'s `firmwareUuid(slug)`, or null. Each rule's `handles()` gives its addresses, and a suite may replace it.
- `present(read, at)`: R1's one-row read: a `TapestryNode` whose `uuid` is `at` and that starts an `IS_THE_CONCEPT_FOR` link.
- Two Cypher fragments, each an `EXISTS` from the node up, which stops at the first path: `inst(n, $h)`, n is an element of a set on the class thread of the `TapestryNode` at `$h` (`HAS_ELEMENT` up, `IS_A_SUPERSET_OF*0..12` up, `IS_THE_CONCEPT_FOR` up); `isSet(n)`, `IS_A_SUPERSET_OF*0..12` up from n reaches the end of an `IS_THE_CONCEPT_FOR` link. The bound of 12 sets is R1's, R2's and R8's.
- The kinds of item (`starts(type)`, `ends(type)`, `instancesOf(param)`), each with a `MATCH` that lists them and an `EXISTS` that tests one; `scan`, one read per kind, merged; `countNoKey`; `judge`, the judging read; `whoOf`, the node in a message, as R1 writes it; `cannotRun`.

R1 keeps its own copies of the fragment and of `whoOf`: moving R1 onto this file is a change to a rule this story doesn't touch.

### Decision 2 — Items, order and counts

A kind's read is `MATCH <the kind> WHERE a is keyed AND a.tapestryKey > $after AND not a tag or a change entry RETURN DISTINCT a.tapestryKey AS key ORDER BY key LIMIT <page>`, keyed meaning a `TapestryNode` whose key is text other than `''` and `'{}'`, as R1 lists. A rule with several kinds makes one read for each and keeps the first page of their keys together, each once (`_keys.js`'s `pagedKeys`): each kind's read is cut to a page past `after`, so the first page of the union is among them. `UNION` would do it in one read; the test engine refuses it (Context 5).

Tags and change entries are neither listed nor counted, as in R1 (ADR 0059 Context 3). A placeholder, a person node and a trust-pipeline node are listed and judged: a placeholder that starts a class-thread link is the case these rules look for, and R1's reason for leaving them out (no concept is meant to reach them yet) isn't R3's, R5's or R6's.

`countLeftOut`, over the graph only and once a check: `no-key`, each node of a kind that isn't keyed. One read for each kind, each leaving out the nodes an earlier kind counted (`AND NOT <that kind's EXISTS>`), so a node of two kinds is counted once and no read returns more than a number.

The judging read starts from each key by `TapestryNode` and the key's index, tags and change entries aside, as R1's does (`UNWIND $keys … MATCH (n:TapestryNode {tapestryKey: key})`). A key with more than one row is `key-shared`, left unjudged and counted once (ADR 0059 Decision 2). A key with no row is counted as judged, as in R1.

### Decision 3 — Meanings and codes

- **R3** (`r3.js`), items `starts(IS_THE_CONCEPT_FOR)`. Judged: `EXISTS { (n)-[ι]->()-[π*0..12]->()-[ε]->() }` and `inst(n, $kappa)`. `not-a-concept` when the first holds and the second doesn't.
- **R5** (`r5.js`), items `instancesOf($kappa)`, `ends(IS_THE_CONCEPT_FOR)` and `instancesOf($sigma)`. Judged: `inst(n, $kappa)`, the element ids of n's ι targets (a pattern comprehension, counted distinct in JavaScript, Context 1), whether an ι link ends at n, `inst(n, $sigma)`, `isSet(n)`. Codes, in this order for one node: `no-superset` and `many-supersets` (part a), `superset-not-in-superset-concept` (part b), `not-a-set` (part c). The codes hang on the node whatever kind listed it, since each part is read for every item.
- **R6** (`r6.js`), items `starts(HAS_ELEMENT)` and `starts(IS_A_SUPERSET_OF)`. Judged: `isSet(n)`, and, for a node that isn't one, how many links of each type start at it. `not-a-set`. Like the engine, R6 judges a node, not each link: one finding a node.

Each finding has `node` (from the judging read, as reads answer one), no fix, and a message naming the node, its address and its labels in the order of their text, as R1's do.

### Decision 4 — The way on

`choice.why`: `rules check-brain` only reports. `choice.wayOn`, by the first that fits the node:

1. One of firmware's own (`isFirmwareNode` on its address). For R5's `superset-not-in-superset-concept`: `graph add-to-concept` refuses the superset concept (`made-elsewhere`), and installing the firmware again doesn't put the superset there today, a change to the install does. For the rest: install the firmware again (`lifecycle seed-firmware`).
2. Another author's node (`own` false, from the judging read): what is this instance's to change and what isn't.
3. A node with the labels of what another operation makes with its wiring. For R3, a concept header (`ConceptHeader` or `ListHeader`): `graph add-to-concept` refuses the concept for concepts (`made-elsewhere`) and `graph create-concept` makes a header with its place. For R5's and R6's `not-a-set`, a `Superset` or `Set` with an address, as `graph link-set` takes one: `graph link-set` puts it under a superset or set, and `graph delete-set` deletes an empty one. A node with the label and no address isn't one `graph link-set` takes, and gets the next.
4. The instance's own: by code.

Firmware's own and another author's come before the labels, where R1 puts a structural node first: here the labels choose an operation to run, and a node of firmware's or of another author's is one no operation of this instance should be sent to change, whatever its labels.

Where no graph operation mends a finding (a second `IS_THE_CONCEPT_FOR` link, or an element link from a node that isn't a set: `graph remove-relationship` refuses class-thread links), the way on says so and names the refusal, rather than send the owner to an operation that would refuse.

### Decision 5 — R6's `HAS_ELEMENT` read

`MATCH (a)-[:HAS_ELEMENT]->()` walks every element link of the graph on each read, and so does its `no-key` count. Each R6 scan and count first reads three sizes: the `HAS_ELEMENT` links and the `IS_A_SUPERSET_OF` links in the graph, each from the count store, and the sum of each type's links out of every set (`MATCH ()-[ι]->()-[π*0..12]->(s) WITH DISTINCT s`, the degrees from each node), which touches the sets and no element. When the sums equal the counts, every link of both types starts at a set, so the items are the sets that start one, and both the page and the count are read down from the sets (`FROM_SETS`). Otherwise both are read from the links (`FROM_LINKS`), as Option A reads them. The two list the same keys whenever every link starts at a set; when one doesn't, only `FROM_LINKS` runs. A link from a tag or a change entry, which neither lists, sends R6 to `FROM_LINKS` and changes nothing it lists.

So on a graph where R6 finds nothing a read costs about the sets and their degrees, whatever the graph's size; a graph with a finding pays a walk of the links on each page, and R6 has few pages (its items are the sets and the nodes that break it).

### Decision 6 — When they can't run

All three judge the whole graph only. R3 needs κ; R5 needs κ and σ. For each: with no address, `cannot-run` and why ("this instance has no assistant key, or its firmware has no <slug> concept, so that concept has no address to look up"); with no concept at the address in the graph (`present`), `cannot-run`, naming the address and `lifecycle seed-firmware`, in R1's words, and what would be misjudged (for κ in R3, every concept with an element would be a finding; in R5, no concept would be judged for its supersets; for σ, every superset would be a finding). R6 needs neither. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.

### Decision 7 — The cursor

`CURSOR_VERSION` goes to `brain-rules-5`.

## Consequences

- `rules check-brain` runs nine rules: R0, R1, R2, R3, R5, R6, R8 and the two kept entries. Six answer `not-built`: R4, R7, R9, R10, R11 and `tapestry-link-names-a-node`.
- Every brain installed from firmware v1.0.0 has nine R5 findings until the install changes (Context 3). They are reported as found, with no exception for them; whether the install or the rule changes is open with the team, and ledger row `2026-12-08-install-leaves-supersets-out-of-superset-concept` holds it.
- With R1, a node made to point at itself by `IS_THE_CONCEPT_FOR` and `HAS_ELEMENT`, which R1 lets hold (story 59 review, Left 2), is now R3's finding unless κ reaches it.
- A set 13 sets below a superset is no set here, so its links are R6's findings and an instance of σ there is R5's, though the engine counts it. R1 says the same of its elements.
- A concept header imported from another author with its superset and elements is R3's finding unless something puts it in this instance's concept for concepts; no graph operation does today.
- R6 reads three sizes before each page and its count. On a graph where some element link starts at a node that isn't a set, each R6 page walks every element link.
- `_thread.js` and R1 each have a class-thread fragment and a `whoOf`; R1 can move onto `_thread.js` later.
- The cursor's version goes to `brain-rules-5`.

## Measured

To come: a fresh install and a large graph, on a throwaway Neo4j 5.26.
