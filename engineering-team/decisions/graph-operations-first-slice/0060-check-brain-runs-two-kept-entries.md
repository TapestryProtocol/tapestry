# ADR 0060: `rules check-brain` runs two kept entries, `enumerated-value-allowed` and `word-types-hold-concept-keys`

**Status:** Proposed
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/60-check-brain-runs-two-kept-entries.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command), 0058 (the cursor's version), 0059 (the walk's `countLeftOut`, `key-shared`)
**Amends:** ADR graph-operations-first-slice/0057 Decision 1, for one file (Decision 1 below)

## Context

1. **word-types-hold-concept-keys is built, in the old rulebook.** `src/operations/rules/word-types-hold-concept-keys.js` (ADR 0047, its repair ADR 0054) has a scan over the graph, a concept or a node, and `violations` that read each node's JSON and the concepts that reach it. Its findings carry a `fix` when `rules repair` may give the node its key, else a `choice`. A finding's id hangs on the rule's name, the node, the code, the key and the concept (`_rules.js`'s `idOf`), so `rules repair` takes any finding of that name by its id.
2. **The folder stands apart from the old rulebook.** ADR 0057 Decision 1 keeps `brain-rules/` out of `src/operations/rules/`, because three readers watch that folder (its loader, the firmware's graph-rule items, the install). The test CB13 asserts no file of `brain-rules/` requires `../rules`, for the reason the folder's header gives: nothing here joins the old rulebook, its guards or an install. The point is that taking the old rulebook out shouldn't break `check-brain`.
3. **enumerated-value-allowed is a guard, with no scan.** On staging the rule is 43 lines: items `{ concept, json }`, the JSON a write is about to store, judged by `_enumerations.js`'s `enumeratedFieldsOf` and `check`. An unmerged story of the old rulebook built a scan for it: a read of the concepts with an enumerated field, starting from the `ENUMERATES`; a read of their elements a page at a time; and `judgeNodes`, which reads each node's JSON as word-types reads it and hands it to the guard's `check`. Its proofs on Neo4j 5.26 found that `F.conceptsOfNodes`, given `tapestryKey IN $keys`, was planned from every `Superset` down to every element, about 2 million db hits a page on 800,000 nodes, and 6 ms once it started from the keys.
4. **What a value must be.** `_enumerations.js`'s `REF` takes `tapestry:` and a key in lower case in the UUID's 8-4-4-4-12 form, and nothing else: no name, slug, address, `nostr:` link, bare key or key in upper case (`refOf`). `JUDGE` then asks whether the key names a `TapestryNode` that isn't a tag or a change entry, whether the source's superset reaches it by `IS_A_SUPERSET_OF*0..` then `HAS_ELEMENT`, and whether it counts from the owner's point of view (`reads.js`'s trust test). A null, and a field left out, aren't judged.
5. **Rule 12's walks wait on a ruling.** Ledger row `2026-12-03-rule-12-scan-walks-every-element` holds a cheaper read for the old rule's scan, left as it was at the answers on pull request #248.

## Options considered

### Option A — word-types: the entry requires the old rule when it runs
*Pros:* One definition of the rule, its findings, ids and repair. *Cons:* `brain-rules/` reaches into the old rulebook for one file until that rulebook goes.

### Option B — word-types: copy the rule into `brain-rules/`
*Cons:* Two definitions of about 200 lines that drift, and two kinds of id for one finding.

### Option C — word-types: move the rule into `brain-rules/` and have the old rulebook require it
*Cons:* Changes `src/operations/rules/`, which stays as it is until it is taken out (ADR 0057 Decision 1).

### For enumerated-value-allowed
Salvage the unmerged scan into `brain-rules/`, judging through the guard's `check` (chosen); or write a check of its own (two readings of one rule).

## Decision

We chose **Option A** for word-types, and the salvaged scan for enumerated-value-allowed.

### Decision 1 — word-types' entry, and the one require

`brain-rules/word-types-hold-concept-keys.js` is the entry. Its `scan` and `violations` require `../rules/word-types-hold-concept-keys` inside the call that runs them, never at load, and hand on to the old rule. This amends ADR 0057 Decision 1 for that one file: CB13 now allows exactly that file to require exactly that path, and fails on any other file of the folder, read to its depth, that names `../rules` in a require, and on that file requiring anything else there. A fresh process that requires the folder loads nothing of `src/operations/rules/`. Two more fresh processes run each built rule's `canRun`, `scan` over the graph, a concept and a node, `countLeftOut` and `violations` of what the scans listed, over a toy graph on the test engine with one bad value, so each function of each rule runs, then look in `require.cache`: R0, R1, R2, R8 and enumerated-value-allowed load nothing of `src/operations/rules/`; word-types loads its rule and what that rule loads itself, `rules/index.js` for `pagedKeys` and `pageClauses`, and nothing else there. Neither loads anything of `catalog/rules/`, the walk that runs them. So a require that reaches the old rulebook by another path, `../catalog/rules/_rules` (which loads `rules/index.js`) or one built with `path.join`, fails CB13 too. When the old rulebook is taken out, the rule's file moves into `brain-rules/` and the entry requires it there.

Findings, ids, fixes, ways on, `no-json` and `unreadable-json` are the old rule's, so `rules check-brain` and `rules check` give the same findings with the same ids over the same scope, and `rules repair --violation <id>` takes either. A finding's `fix` says what `rules repair` would do; `rules check-brain` reads only and never runs it.

### Decision 2 — word-types' scope, shared keys and counts

The old rule lists over the graph, a concept (its header, its superset and sets, the nodes its class thread reaches, its core nodes) or a node (that node). Those are the three scopes `rules check-brain` parses, so `canRun` answers null for each and a reason for anything else. Over a concept or a node the walk lists once a call and cuts, as it does for `rules check`.

Before handing a page to the old rule, the entry reads, in one `UNWIND` by key on `TapestryNode`, which keys more than one node that isn't a tag or a change entry holds. Each such key is left unjudged, `key-shared`, and not handed on: the old rule reads one row a key and would judge whichever came last. This is R1's reading (ADR 0059 Decision 2); which node the key names is R0's question. It costs one read a page.

`countLeftOut`, over the graph only: `no-key`, each node a class thread reaches (`(h)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(e)`, `h` a `ConceptHeader` or `ListHeader`, as the old scan reads it) that isn't a tag or a change entry and that the old scan can't list: no label `TapestryNode`, or a `tapestryKey` that isn't text other than `''`. One read, down from the headers, each set once (`WITH DISTINCT`). A read from every node up the class thread was planned with the walk before the filter, 10 million db hits on the graph of Measured, against 1.6 million. A key of `'{}'` is listed by the old scan, so it isn't counted; when nodes share it, it is `key-shared`.

### Decision 3 — enumerated's scan, from the unmerged story

`brain-rules/enumerated-value-allowed.js`, requiring nothing of `src/operations/rules/`. Over the graph, a read of the concepts with an enumerated field, from the `ENUMERATES` (`ENUMERATED`, the unmerged story's text); with none, nothing after that read. Then a page of their elements, by one of two reads that list the same keys in the same order, each ordered by key and cut to the page by `LIMIT`:

- from the key's index (`LISTED`): each `TapestryNode` past `after`, tags and change entries aside, with an `EXISTS` up its class thread to one of those concepts, as R1's scan reads (ADR 0059 Decision 2) and as the ledger row of Context 5 proposes for rule 12;
- down from the concepts' headers (`ELEMENTS`, the unmerged story's text): every element, each set once (`WITH DISTINCT s`), then the cut.

`LISTED` costs about 37 db hits for each node of the index it passes, and a page passes about `nodes × limit / held` of them; `ELEMENTS` costs about 5 for each element held, whatever the page (Measured). So each page first reads two sizes (`SIZES`, about 30 db hits and 1 ms): the `TapestryNode`s in the graph, from the count store, and the `HAS_ELEMENT` links out of the concepts' supersets and the sets below them, each set once, from each node's degree. Neither touches an element. The page is read with `ELEMENTS` while `held² ≤ 8 × nodes × limit`, else with `LISTED`. Either way a read costs at most about 5 × √(8 × nodes × limit) db hits, about 300,000 at 923,688 nodes and pages of 500, and it grows with the root of the graph's size, not the size: the walk checks its 20 seconds only between reads, so no read may run long. `held` is an estimate from above (a node held twice is counted twice, a tag, a change entry or an unkeyed element held is counted), which leans to `LISTED`; Consequences say what that costs. Over a concept, its elements when it is one of them, by `ELEMENTS`; over a node, that node, with no read.

The unmerged story's scan read the graph with `ELEMENTS` alone: with 200,000 elements each read walked them all, about a million db hits a page and 78 seconds for the check, where `LISTED` took 12.5. A first build of this story read it with `LISTED` alone: with 100 elements in a graph of 923,888 nodes its first read passed the whole index, 33.9 million db hits and 2.1 s in one read, and the read grows with the graph (Measured). A capped stretch of the index for each read was weighed and not taken: a read that lists less than its page tells the walk the rule has ended, so the scan would have to loop inside one call over the whole index, which the walk's time limit can't stop either. The reads live in this file, since no other code reads them. The page's clauses and the cut of a listed scope (`_keys.js`) are copies of the old rulebook's `pageClauses` and `pagedKeys`, which are pure.

### Decision 4 — enumerated's judging: the guard's check

For a page: the enumerated concepts (`ENUMERATED` again); for each key, the nodes on it and the enumerated concepts that reach each, in one read that starts from the keys by `TapestryNode` and walks up (Context 3); for each such concept, `E.enumeratedFieldsOf`, the guard's first read; the owner's point of view; the nodes' JSON; then `E.check`, the guard's own check, given every node's JSON for every reaching concept. A key on more than one node is `key-shared`. The JSON read and `viewOf` are a copy of the old word-types rule's (its json tag, the owner's sections kept beside it laid over, two that differ not guessed between); the copy also catches a store that throws, as `unreadable-json`, where the old rule's would throw.

`E.check` gains two options, both off unless asked for: `headers`, a Map it fills with the headers it reads and reads none already there, so the finding names its concept with no read of its own; and `codes`, which adds each bad value's reason, `not-a-reference`, `names-no-node`, `not-in-source` or `not-counted`, as `reasons`. The guard asks for neither, so it refuses what it refused with the same findings.

### Decision 5 — enumerated's findings and the way on

One finding for each node, concept and field: `value-not-allowed`, about `{ kind: node, key }`, with `key` the field's place (`bot.team.lead`), `concepts` the concept, `node` the node, the guard's message (each value and why), no fix. A field judged at two supersets is one finding, its messages one after the other, each source once. The id hangs on the node, the code, the field and the concept, not the values, so it holds while the field stays wrong.

`choice.why`: `rules check-brain` only reports, and which element a value means is the owner's to say. `choice.wayOn`: first by the node, by the first that fits:

- the concept's section is kept beside the node (`tapestryOwnSections` holds the concept's key), whatever the node: the view reads the value from there, and `graph update-node --fields` changes that section for another author's node, a person node, a placeholder and one of firmware's own;
- one of firmware's own (`isFirmwareNode`): its JSON is firmware's; install the firmware again;
- a person node or a placeholder the import made, the instance's author's or another's: `graph update-node` refuses its JSON (`person-node`, `placeholder-node`); `graph add-to-concept` with `--fields` gives it the instance's section beside it, which `graph update-node --fields` then changes; or `graph unenumerate`;
- the instance's own: `graph update-node --fields` with a reference;
- another author's node whose letter holds the section: `graph update-node` refuses it; its author's next letter, or `graph unenumerate`;

then a sentence for each reason the finding holds, in this order: `not-a-reference` (`graph resolve`), `names-no-node`, `not-in-source` (`graph add-to-concept`), `not-counted`.

The answer's fields don't change: no `details`. The message names each value and why.

### Decision 6 — enumerated's counts and scope

`countLeftOut`, over the graph only: `no-key`, each element of an enumerated concept that the scan can't list (no `TapestryNode`, or a key that isn't text other than `''`), tags and change entries aside. One read for the concepts, one for the count, down their class threads as `ELEMENTS` walks. `canRun` answers null over the graph, a concept or a node.

### Decision 7 — The cursor

`CURSOR_VERSION` goes to `brain-rules-4`.

## Consequences

- `rules check-brain` runs six rules; nine answer `not-built`. Over a concept or a node it runs the two kept entries, and R0, R1, R2 and R8 are `cannot-run`.
- `brain-rules/` requires one file of the old rulebook, at run time. Taking the old rulebook out moves that file into `brain-rules/`; CB13 fails on any other require.
- word-types costs what it costs in `rules check`, plus one read a page for shared keys and one count a check. Its scan walks every element of every concept on each read (Context 5), and its judging read is `F.conceptsOfNodes` with `IN $keys` (Context 3), which the planner starts from every superset. This story changes neither; Measured says what they cost, and ledger row `2026-12-08-word-types-judging-read-slow` holds the judging read's.
- `enumerated-value-allowed`'s check and guard share one reading; a change to `check` changes both.
- The bound of about 5 × √(8 × nodes × limit) db hits a read holds while `held` is about the number of elements the scan can list. Duplicates, tags, change entries and unkeyed elements held raise `held` and not that number, so a `LISTED` read can pass up to held ÷ listable times the index the bound allows; with none listable, one read passes the whole index, as `LISTED` alone did. Nothing bounds that case yet.
- enumerated-value-allowed's graph scan reads two sizes before each page, one more read a page, and picks its read from them; the rate of 8 is Neo4j 5.26's, measured on one graph, and a planner that changes the reads' costs moves the point where the choice turns, not what is listed.
- `_enumerations.js`'s `check` takes two options the guard doesn't use.
- An enumerated finding's values and reasons are in its message, not in a field of their own.
- A node whose JSON the old word-types rule reads from a store that throws fails the call, as it does in `rules check`.

## Measured

On a throwaway Neo4j 5.26 (the plain `neo4j:5.26` image, 2 GB, a 768 MB heap, a 512 MB page cache), 2026-12-08, through `callOperation` with the real `graph.read`:

- **A fresh install** of firmware v1.0.0 by `lifecycle seed-firmware` (3,245 nodes, 3,714 links). All six rules in one call: 23 reads, 1,110 ms; R0 found the missing uniqueness rule, as before. Firmware v1.0.0 has no `ENUMERATES`, so enumerated-value-allowed read the concepts once for its scan and once for its count, and listed nothing. word-types judged 417 nodes, found nothing and left 44 `no-json`; `rules check` over the same graph judged 417, found nothing and left the same 44.
- **A large graph.** After `lifecycle migrate --migration tapestry-keys` and the brain's constraints and indexes, the install grown to 923,688 nodes and 824,189 links. Through the catalog: proof project, proof bot with a set under its superset, a `project` field (`graph set-schema`) linked from proof project (`graph enumerate`), and proof thing. In bulk: 10,000 project elements and one by a peer the owner's web of trust scores 0.01; 200,000 bot elements, half under the set, each with a json tag, 1,000 of them with a bad `project` (250 for each reason) and 500 lacking the bot's key in their wordTypes; 200,000 thing elements with json tags; 100,000 person nodes; 200 bot elements with no key and no `TapestryNode`; word's superset above the three concepts' supersets, as above firmware's.
  - enumerated-value-allowed alone, pages of 200, before the scan chose its read (`LISTED` alone): 11 calls, 12.5 s, the slowest 1.6 s, each stopping at 20,000 items. 200,000 judged, 1,000 `value-not-allowed`, each a bad value built, and `no-key` 200. The scan (`LISTED`), 401 reads: 2.2 s in all, at most 43 ms, about 55,000 db hits a page of 500. The judging of a page of 500: the reaching read 43,000 hits and at most 10 ms; the shared keys 2,000 hits; the JSON 9,500; the guard's judging read 6,000; the fields, the point of view and the headers under 200 each. The count, once: 136 ms, 800,000 hits.
  - The salvaged scan (`ELEMENTS` over the graph) on the same graph: about 1,000,000 db hits a page whatever its place, 210 to 300 ms; the check took 78 s, the slowest call 9.5 s. Decision 3 replaces it.
  - Over proof bot alone: 11 calls, 16.7 s; each call lists the concept whole (`ELEMENTS`), 600 ms for its 200,000 elements.
  - The same graph with the read chosen by `SIZES` (923,488 `TapestryNode`s, 200,200 held): `LISTED` on every page; 11 calls, 13.1 to 13.6 s, the slowest 1.8 s; the same 200,000 judged, 1,000 found and `no-key` 200. `SIZES`: 401 reads, 245 ms in all, 32 db hits each. On a page of 500, `LISTED` 54,000 to 64,000 hits and 17 to 28 ms, `ELEMENTS` 800,000 to 1,000,000 hits and 163 to 208 ms.
  - word-types alone, pages of 200: each call stopped at 20 seconds having judged about 6,000 nodes, in 60 reads. Profiled on a page of 500 from the start and one from key 8: its scan 11 to 19 million db hits, 1.1 to 1.3 s; its judging read (`conceptsOfNodes`) 1.67 million hits, 590 to 700 ms, planned from every superset down; the shared-keys read 2,000 hits, 9 ms. Over the first two calls `rules check` gave the same 13 findings, with the same ids, and the same counts. To its end: 55 calls, 18.9 minutes; 410,446 judged, the 500 `missing-concept-key` built, `no-json` 45 and `no-key` 200. Timed through the run, the scan took 709 s in 822 reads, 0.86 s a read on average, and the judging read 404 s in 821, 0.49 s on average and 702 ms at most: the profiled pages cost more than the run's average.
  - word-types' `no-key` count, once: down from the headers 1.6 million hits, 280 ms. The first form, from every node up, was planned with the walk first: 10.3 million hits, 1.3 s.

- **A small enumerated concept in a large graph.** A fresh container, built the same way with 100 bot elements and 400,000 thing elements: 923,888 nodes, 824,389 links; `SIZES` 923,688 nodes, 300 held (the 200 with no key among them).
  - With `LISTED` alone, the first build: the scan's first read passed the whole index, 33,906,077 db hits and 2.1 to 2.3 s for 100 keys; from key 8, 16.9 million hits and 1.0 s for 51. The check: 1 call, 2.0 s, 1.8 s of it that one read.
  - With the read chosen: `ELEMENTS`, 1,336 db hits and 3 to 19 ms; the check, 1 call, 170 ms, 100 judged, the 1 bad value found, `no-key` 200.
- **Near the turn.** A third container with 50,000 bot elements and 350,000 thing elements (923,688 nodes; 50,200 held, under the turn of about 60,800): `ELEMENTS`, 200,000 to 250,000 hits and 49 to 61 ms a page of 500, where `LISTED` took 300,000 to 311,000 hits and 27 to 37 ms. The check: 3 calls, 8.2 s, 50,000 judged, 250 found.

The rates are from these runs: `LISTED` 33.9 million hits over 923,688 nodes passed, about 37 a node, and 32 near the turn; `ELEMENTS` 1,000,836 hits for 200,200 held, about 5 an element. A read of enumerated-value-allowed's costs at most about 5 × √(8 × nodes × limit) db hits, and a check's pages pass over the index or the elements in step, so a check's work grows with the graph. word-types' reads each grow with the graph's elements, so a check grows with its square, as in `rules check`; ledger rows `2026-12-03-rule-12-scan-walks-every-element` and `2026-12-08-word-types-judging-read-slow` hold the cheaper reads. Not measured: a graph of many millions of nodes, where the bound above is about 1 million db hits a read at 10 million nodes.
