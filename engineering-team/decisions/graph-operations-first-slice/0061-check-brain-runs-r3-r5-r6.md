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
3. **A fresh install of firmware v1.0.0** gives nothing for R3 or R6, and nine findings for R5 (b): nine of firmware's own supersets, superset's own among them, are elements of set's superset alone, and set's superset is above superset's (`IS_A_SUPERSET_OF`), so no class thread of σ reaches them. The install's other 32 supersets are elements of superset's superset, 31 of them of set's as well. The install's prune step is the likely cause. `graph add-to-concept` refuses the superset concept (`made-elsewhere`), so no graph operation puts them back, and installing again changes nothing (Measured).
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

1. One of firmware's own (`isFirmwareNode` on its address). For R5's `superset-not-in-superset-concept`: `graph add-to-concept` refuses the superset concept (`made-elsewhere`); installing the firmware again makes the memberships the install makes, and for the supersets a fresh install of v1.0.0 leaves out (the ledger row, named in the text) the way on is a change to the install. The text holds no count of them, which is a fact about one firmware version. For the rest: install the firmware again (`lifecycle seed-firmware`).
2. For R5's and R6's `not-a-set`, a `Superset` or `Set` with an address, as `graph link-set` takes one, whoever wrote it: `graph link-set` puts it under a superset or set, and `graph delete-set` deletes one of this instance's own once it is empty. A node with the label and no address isn't one `graph link-set` takes, and gets the next that fits.
3. Another author's node (`own` false, from the judging read): what is this instance's to change and what isn't.
4. For R3, a concept header (`ConceptHeader` or `ListHeader`): `graph add-to-concept` refuses the concept for concepts (`made-elsewhere`) and `graph create-concept` makes a header with its place. Then the instance's own, by code.

So R3's order is firmware's own, another author's, a header, the rest; R5's and R6's for `not-a-set` is firmware's own, a set `graph link-set` takes, another author's, the rest. R1 puts a structural node first. Here firmware's own comes first because a reinstall makes its links as its file says, and the labels of a header choose an operation that changes the node, which another author's node isn't this instance's to have changed. A set is different: `graph link-set` has no refusal for another author's set (`_sets.js`'s `requireEnds` asks only that each end is a set or superset with an address). It adds this instance's `IS_A_SUPERSET_OF` link and leaves the node as its author wrote it, and that link is what makes the node a set, so it mends `not-a-set` for another author's set too, and that node gets the set's way on.

Where no graph operation mends a finding (a second `IS_THE_CONCEPT_FOR` link, or an element link from a node that isn't a set: `graph remove-relationship` refuses class-thread links), the way on says so and names the refusal, rather than send the owner to an operation that would refuse.

### Decision 5 — R6's `HAS_ELEMENT` read

`MATCH (a)-[:HAS_ELEMENT]->()` walks every element link of the graph on each read, and so does its `no-key` count. Each R6 scan and count first reads three sizes: the `HAS_ELEMENT` links and the `IS_A_SUPERSET_OF` links in the graph, each from the count store, and the sum of each type's links out of every set (`MATCH ()-[ι]->()-[π*0..12]->(s) WITH DISTINCT s`, the degrees from each node), which touches the sets and no element. When the sums equal the counts, every link of both types starts at a set, so the items are the sets that start one, and both the page and the count are read down from the sets (`FROM_SETS`). Otherwise both are read from the links (`FROM_LINKS`), as Option A reads them. The two list the same keys whenever every link starts at a set; when one doesn't, only `FROM_LINKS` runs. A link from a tag or a change entry, which neither lists, sends R6 to `FROM_LINKS` and changes nothing it lists.

So on a graph where R6 finds nothing a read costs about the sets and their degrees, whatever the graph's size; a graph with a finding pays a walk of the links on each page and on its count, for as long as the finding lasts (Consequences), and R6 has few pages (its items are the sets and the nodes that break it).

### Decision 6 — When they can't run

All three judge the whole graph only. R3 needs κ; R5 needs κ and σ. For each: with no address, `cannot-run` and why ("this instance has no assistant key, or its firmware has no <slug> concept, so that concept has no address to look up"); with no concept at the address in the graph (`present`), `cannot-run`, naming the address and `lifecycle seed-firmware`, in R1's words, and what would be misjudged (for κ in R3, every concept with an element would be a finding; in R5, no concept would be judged for its supersets; for σ, every superset would be a finding). R6 needs neither. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.

### Decision 7 — The cursor

`CURSOR_VERSION` goes to `brain-rules-5`.

## Consequences

- `rules check-brain` runs nine rules: R0, R1, R2, R3, R5, R6, R8 and the two kept entries. Six answer `not-built`: R4, R7, R9, R10, R11 and `tapestry-link-names-a-node`.
- Every brain installed from firmware v1.0.0 has nine R5 findings until the install changes (Context 3). They are reported as found, with no exception for them; whether the install or the rule changes is open with the team, and ledger row `2026-12-08-install-leaves-supersets-outside-sigma` holds it.
- With R1, a node made to point at itself by `IS_THE_CONCEPT_FOR` and `HAS_ELEMENT`, which R1 lets hold (story 59 review, Left 2), is now R3's finding unless κ reaches it.
- A set 13 sets below a superset is no set here, so its links are R6's findings and an instance of σ there is R5's, though the engine counts it. R1 says the same of its elements.
- R3 reads the same bound both ways. A concept whose only elements are 13 sets below its superset has no instance here, so R3 holds where the engine finds. A concept header that is an element 13 sets below κ's superset is no instance of κ here, so R3 finds it where the engine holds, and R5 doesn't list it as a concept.
- A concept header imported from another author with its superset and elements is R3's finding unless something puts it in this instance's concept for concepts; no graph operation does today.
- R6 reads three sizes before each page and its count. On a graph where some element link starts at a node that isn't a set, each R6 page and its count walk every element link, on every check, for as long as that finding lasts. The finding lasts until its links go, and R6's ways on say that no graph operation takes them out for the instance's own node or another author's. A link from a tag or a change entry, or from a set 13 deep, keeps R6 on the links the same way. The walk looks at its clock between reads, so one such read runs to its end however long it takes.
- `_thread.js` and R1 each have a class-thread fragment and a `whoOf`; R1 can move onto `_thread.js` later.
- The cursor's version goes to `brain-rules-5`.

## Measured

On a throwaway `neo4j:5.26` container (2 GB, heap 768 MB, page cache 512 MB), with firmware v1.0.0 installed by `lifecycle seed-firmware`, then `lifecycle migrate tapestry-keys`, the setup's constraints and indexes, and ADR 0059's large graph. Each read was profiled once with the parameters the check gave it.

**A fresh install** (3,245 nodes, 3,714 links). R3, R5 and R6 to their end: one call, 166 items judged, 9 findings, nothing in `notJudged`. R3 and R6 find nothing. R5 finds `superset-not-in-superset-concept` on nine of firmware's own supersets, each with the install's way on:

| Superset | Address slug |
|---|---|
| superset for the concept of supersets | `superset-superset` |
| superset for the concept of words | `word-superset` |
| superset for the concept of validation tools | `validation-tool-superset` |
| superset for the concept of validation tool types | `validation-tool-type-superset` |
| superset for the concept of tapestries | `tapestry-superset` |
| superset for the concept of webs of trust | `web-of-trust-superset` |
| superset for the concept of tags | `tag-superset` |
| superset for the concept of tag pinnings | `tag-pinning-superset` |
| superset for the concept of taggings with specific tags | `tagging-with-specific-tag-superset` |

Each is an element of set's superset alone. Installing the firmware again (460 unchanged, nothing added or changed) leaves the same nine. R6 reads from the sets there. All nine rules built, before the migration: 1,060 judged, 10 findings (these nine and R0's `no-key-rule`, as the migration hadn't run).

**A large graph** (1,146,020 nodes, 604,298 links: 300,000 elements of one concept with their json tags, 500,000 person nodes, 20,000 placeholders, 20,000 card sets, 2,000 own nodes in no concept, 500 elements of word alone, 200 nodes with no key). R3, R5 and R6 to their end: one call, 171 judged, the same nine findings, 23,671 database hits over every read of the check, 1.5 s with a cold cache and 0.18 s after.

| Read | Hits | ms |
|---|---|---|
| R3's items (`IS_THE_CONCEPT_FOR` starts) | 211 | 21 |
| R5's three kinds (κ's instances, `IS_THE_CONCEPT_FOR` ends, σ's instances) | 238, 211, 237 | 11 to 15 |
| `no-key` counts, R3 and R5 | 169; 196, 169, 95 | 12 to 19 |
| Judging read, R3 (42 keys) / R5 (84) / R6 (45) | 2,567 / 11,334 / 1,329 | 20 to 34 |
| R6's sizes: the two link counts / the sums from the sets, each read twice (for the page and for the count) | 1 each / 1,655 | 6 to 14 |
| R6's page, from the sets / its count | 1,796 / 1,751 | 14, 15 |
| R6's page, from the links, `HAS_ELEMENT` / its count | 4,883,250 / 1,204,245 | 670, 169 |

Each read counted once, the table adds to 21,960 hits. R6's three sizes are read again for its count, 1,657 more, which gives 23,617; the rest of the 23,671 is the three `present` reads (18 each), which run once in each rule's `canRun`.

The read from the links grows with the graph's element links; the read from the sets doesn't (Decision 5). With one node that isn't a set given an element link, R6 read from the links: one call, 46 judged, that node's `not-a-set`, 935 ms, 578 ms of it the page's `HAS_ELEMENT` read and 150 ms its count. That is the bound's cost where R6 has a finding: every element link, once for the page and once for the count. R6's items are few, so a check has one page of them.
