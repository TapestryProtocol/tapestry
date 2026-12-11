# ADR 0078: `graph list-misfits` with no concept judges every concept, firmware's own nodes apart

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/78-list-misfits-over-the-whole-graph.md`
**Builds on:** ADR dlist-watchlist/0003 (`graph list-misfits`, Decisions 1 to 9 and Amendment 1), ADR graph-operations-first-slice/0072 (Question 4 and open question 3), 0066 (how `graph describe-node` marks firmware's nodes), 0053 (the walk's bounds), 0011 (the read conventions)

## Context

1. **What was decided.** ADR 0072, Question 4, answer B: a node that is an instance of two concepts must fit each concept's schema, each in its own section, and a misfit is reported, never refused. Its open question 3 asked where that is checked over the whole graph. The epic's spec chose this read: with no concept named, `graph list-misfits` judges every concept. It adds no rule and no `scan`.
2. **The read today.** `list-misfits.js` requires `concept` (`list-misfits.js:42`), refuses a concept whose schema can't be judged against (`list-misfits.js:123`), and hands the walk to `_misfits.js` (`_misfits.js:157`). The walk pages the concept's elements with `_walk.js`'s `pageOf` (`_walk.js:56`), 500 at a time, and judges each chunk with `judgeChunk` (`_misfits.js:137`). Its cursor's scope is `R.scopeOf([key, pov.name])` (`list-misfits.js:129`).
3. **The judging, from story 77.** Story 77 gives `_misfits.js` an exported `judgePairs(read, pairs)` (`_misfits.js:73`), each pair `{ row, concept }`, `concept` a header's tapestryKey. It reads each node's JSON once (`nodesWithJson` over the pairs' keys, `_memberships.js:475`), runs `element-fits-schema` and `enumerated-value-allowed` over all pairs in one `findingsOf` call each, and answers one entry a pair, in the pairs' order: `{ row, concept, keptIn, outcome, findings, problem }`, or `{ row, concept, gone: true }` for a node no longer there. `outcome` is null for a pair that fits, or `misfit`, `no-json`, `unreadable-json` or `no-schema`. A `no-schema` entry has rule 7's words in `problem` and no findings, and nothing is thrown. `no-json` and `unreadable-json` are the node's, so every pair of that node has the same one. `judgeChunk` is now a wrapper that still throws `no-schema` (`_misfits.js:137`). That commit is on this story's branch, cherry-picked from story 77's. This story changes neither function.
4. **Where a section is kept.** `M.keptIn(facts)` reads the node's own facts and nothing of a concept (`_memberships.js:241`): another author's node, a firmware element file and a firmware concept's header are `beside`, and every other node is `json-tag`. A node has one JSON and one `tapestryOwnSections`, and every concept's section sits in the same one. So `keptIn` can't differ by concept.
5. **What rule 7 and rule 10 read in a call.** `element-fits-schema` makes one judge a call (`element-fits-schema.js:63`), which reads and compiles each concept's schema once in that call (`_schemas.js:284`). `enumerated-value-allowed` reads each concept's enumerated fields once a call (`enumerated-value-allowed.js:38`), then judges every reference in one `UNWIND`. Neither keeps anything between calls, so a walk of many chunks reads a concept's schema once for each chunk that holds one of its nodes.
6. **Firmware's own nodes.** `graph describe-node` marks a node `firmware` when `K.isFirmware(uuid) || K.isFirmwareNode(uuid)` (`describe-node.js:323`). `isFirmware` is true for a firmware concept's header (`_concepts.js:94`). `isFirmwareNode` is true for every node the active firmware's install leaves under this instance's assistant: headers, core nodes, elements and sets (`_concepts.js:110`, `_concepts.js:130`). With no assistant key, or a firmware folder that can't be read, its set is empty and `problems` says why.
7. **Firmware's misfits.** A check of a fresh install of firmware 1.0.0 found 247 pairs of a firmware element and a concept whose schema it fails: `graph` 132, `validation tool` 44, `core nodes graph` 44, `relationship` 22, `concept graph` 3, `json schema` 2. This read counts nodes, and on a fresh install it finds 51 of firmware's own nodes failing a concept, in 51 pairs, and 22 with no JSON (Measured). They aren't diagnosed yet, and this read will show them until they are.
8. **The largest hosted instance.** Read on 2026-12-10 through an instance's public read-only query API: 117,318 nodes and 135,936 links; 1,115 concept headers; 6,160 distinct nodes reached through class threads; 10,153 pairs of a concept and a node it reaches. The next two instances hold 68,103 and 29,356 nodes. About one node in nineteen is reached by a class thread, and a reached node has 1.65 concepts on average.
9. **Keys and the index.** A tapestryKey is a random UUID, so tapestryKey order scatters a concept's nodes across the walk. The uniqueness rule `tapestry_key` on `TapestryNode.tapestryKey` gives Neo4j an index it can read in key order.
10. **What the existing suite pins.** `test/operations/graph/list-misfits.test.js` holds the declared result's `required` list to today's ten keys and an element's `required` list to today's nine, and an element's `outcome` enum to today's three values (LM22, `list-misfits.test.js:758`, `:764`, `:769`), and each named-concept answer to those keys and no others (`:434`, `:442`). It also holds that `concept` is required (`:709`), that a call with no concept is refused `missing-input` (`:618`), the summary (`:732`), and a task id in the description and /docs (`:724`, `:746`).
11. **The fakes.** `test/helpers/graphFake.js` sends every read that names a relationship to `test/helpers/pathCypherFake.js` (`graphFake.js:660`), which runs `MATCH`, `OPTIONAL MATCH`, `WITH`, aggregates, variable-length paths and `EXISTS { MATCH … WHERE … }` (`pathCypherFake.js:42`).

## Decisions

### Decision 1. What "every concept" walks

**The headers.** A concept is a node labelled `ConceptHeader` or `ListHeader`, as `_walk.js`'s statements take one (`_walk.js:35`, `_walk.js:83`).

**The nodes.** Every node with a tapestryKey (not null, not `'{}'`) that is no change entry and that some header's class thread reaches: header, class-thread initiation, a superset, zero or more propagations, termination, the node. That is the walk `walkOf` and `conceptsOf` already make, taken over every header at once. Sets and their elements are reached through the propagations, as in the single-concept walk. Each node is walked once, in tapestryKey order, when the point of view keeps it.

**The point of view picks the nodes, never the concepts.** It is applied to the nodes walked, and to `kept` and `leftOut`. Every concept whose thread reaches a node it keeps judges that node, whoever wrote the concept's header and whoever wrote the links on the thread, as a named concept is judged today whoever wrote it. With a concept named this costs nothing, since the caller picks the concept. With none, a header by an author the point of view leaves out still adds its concept to each node its thread reaches. Whether another author's letter can put a person's node under that author's superset is the import's policy, not this read's. The description says it in one sentence, and LW25 holds it: gadget's header by an author who is neither the instance's own nor scored, and each answer as before, from both points of view (review 78, finding 1).

**A node's concepts.** For each chunk of nodes, `conceptsOf(read, keys, T)` names the concepts whose threads reach each node (`_walk.js:83`). It is the statement `graph search` and `graph describe-node` use, so the three reads agree on a node's concepts.

**A concept with no usable schema.** In single-concept mode such a concept refuses the call. Here it can't: one broken schema would close the read for the whole graph. The options:

- **A. Leave those concepts out without a word.** An agent can't tell a concept that fits from one that was never judged.
- **B. Send every pair to `judgePairs` and list every `no-schema` concept.** On an instance where most headers are imported lists with no schema, the list is most of the headers on every page, and every node of those lists has its JSON read for nothing.
- **C. Sort the concepts first, with one judge for the call.** The walk keeps one `Sch.judge(read)` for the call and asks it about each concept the first time a chunk names it: `check(concept, {}, { writing: true })`. `fits === null` with `waiting` false means rule 7 can't judge against it, in the same words rule 7 would use, since rule 7 is built on the same judge. Then:
  - **no JSON schema node** (`nodes` is empty): the concept is out of the read's scope. Its pairs are dropped before `judgePairs`. It is counted, across the whole graph, by one read (Decision 5, `concepts`).
  - **a schema that is there and can't be used** (two schema nodes, JSON that can't be read or isn't an object, a schema that doesn't compile): its pairs are dropped too, and the concept is named in `conceptsNotJudged` with the judge's `problem`.
  - **usable:** its pairs go to `judgePairs`.

**Chosen: C.** The spec's sentence is "every concept with a schema". A concept with no schema node is not an error and gets a count. A broken schema is an error someone can mend and gets a name. The cost is one schema read for each concept a call meets, at most once a call.

**A node none of whose concepts can be judged against** is counted in `kept`, read no further and named nowhere. Its JSON is not read.

**A `no-schema` outcome from `judgePairs`,** for a schema that changed between the sorting and the judging, is treated as the dropped pairs are: the pair isn't judged, and the concept joins `conceptsNotJudged` when it has a schema node.

**Each pair.** `judgePairs` gets `{ row, concept }` for every remaining pair of the chunk. Rule 7 and rule 10 judge each pair, each concept reading its own section of the node's JSON. The node's JSON is read once, whatever the number of its concepts (Context 3).

**`keptIn` is the node's.** It is answered once on the node, never per concept (Context 4).

**A node gone between reads.** A node the walk read that `conceptsOf` or `judgePairs` no longer finds is passed over and named nowhere, as today.

### Decision 2. The walk and paging

**Node-first.** The walk is over nodes in tapestryKey order, and a node's concepts are judged together. So a node and all its concepts land on one page, and the cursor is one key.

**The statement.** Two shapes were weighed:

- **A. The union of every concept's elements, sorted, a chunk at a time.** `pageOf` with no header key: every header's walk, `WITH DISTINCT e`, `ORDER BY`, `LIMIT`. Each chunk expands every pair in the graph and sorts every reached node to return 500. The work for a pass grows with the square of the graph.
- **B. Nodes in key order, with a test that some thread reaches each.** The statement walks `TapestryNode` by tapestryKey from the cursor and keeps a node when a thread from some header reaches it. With the `tapestry_key` index Neo4j can read the keys in order and stop at the limit, so a chunk costs the nodes it passes, and a pass costs each node once.

**Chosen: B.** WG1, where `T` is `_walk.js`'s `types()`:

```
MATCH (e:TapestryNode)
WHERE e.tapestryKey > $after AND e.tapestryKey <> '{}'
  AND NOT e:GraphChange
  AND EXISTS { MATCH (e)<-[:TERM]-()<-[:PROP*0..]-(:Superset)<-[:INIT]-(h) WHERE h:ConceptHeader OR h:ListHeader }
<R.trust('e')>
WHERE counts
RETURN <R.nodeColumns('e')>
ORDER BY tapestryKey
LIMIT <size>
```

`$after` is `''` for the first chunk, never null: no key is `''`, every text key sorts after it, and the range alone lets Neo4j seek the key index (Measured).

WG0, the count across the whole graph, walks down from the headers to the same nodes, each once:

```
MATCH (h)-[:INIT]->(:Superset)-[:PROP*0..]->()-[:TERM]->(e:TapestryNode)
WHERE (h:ConceptHeader OR h:ListHeader)
  AND e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}' AND NOT e:GraphChange
WITH DISTINCT e
<R.trust('e')>
RETURN count(e) AS seen, count(CASE WHEN counts THEN 1 END) AS kept
```

It answers as `countOf` does for one concept (`_walk.js:47`). Both statements live in `_walk.js` beside `walkOf`, as `reachedPageOf(T, limit)` and `reachedCountOf(T)`, so every text of the class-thread walk stays in one module. The limit is a checked whole number written into the text, as `pageOf` writes it.

Whether Neo4j plans WG1 as an ordered index read that stops at the limit was checked with `PROFILE` in the measurement (Decision 4). As first written, with `($after IS NULL OR e.tapestryKey > $after)`, it scanned every node and sorted, and WG0, then the same match with no `$after`, scanned every node too; the plans and costs are in Measured. The two statements above are what replaced them.

**The fakes need nothing new.** WG0, WG1 and WG2 (Decision 5) were run as first written on `graphFake.js` over `test/helpers/misfitsGraph.js`'s seed while this ADR was drafted, and each answered; the forms above answer there too. `conceptsOf` already runs there. Test helpers may gain seeds; `pathCypherFake.js` needs no new clause.

**The bounds.** `WALK`, required from `rules/_rules.js` as today: 500 nodes a read, 20,000 nodes and 20 seconds a call, the last two looked at between reads. The bounds are looked at between reads, so a call can run past 20 seconds by up to one chunk's work, about 2 seconds a chunk on a graph where every header has a schema (Measured). The bounds count nodes walked, whether or not any concept of theirs can be judged against. A node with many concepts costs more than one of the 20,000; the time bound is what holds such a graph.

**The cursor.** `R.encodeCursor('graph list-misfits', scope, position)`:

- `scope` is `R.scopeOf(['every-concept', pov.name])`. The first part can't be a tapestryKey, so it differs from every single-concept scope `R.scopeOf([key, pov.name])`. `R.decodeCursor` refuses a cursor whose scope differs (`reads.js:87`), so each mode refuses the other's cursor, and each point of view the other's.
- `position` is `{ after, judged, misfits, noJson, unreadable, firmware: { judged, misfits, noJson, unreadable } }`: the last node handled, and both sets of counts so far. A new `isWholePosition` checks that shape, key for key. A single-concept position has no `firmware` key, so the shape check is a second guard. `after` may be any text that isn't empty. It is the last key the walk handled, and WG1 only compares it, so a node whose key isn't a UUID doesn't stop the pass (review 78, finding 10; LW17, LW33). The named walk's `isPosition` (`_misfits.js:56`) still asks for a UUID. It is older than this story and out of its scope.

`stopped` takes today's three values and null. A page may hold fewer than `limit` in either list, or nothing, and still have a cursor.

### Decision 3. Firmware's own nodes

**The mark.** A walked node is firmware's own when `K.isFirmware(address) || K.isFirmwareNode(address)`, the test `graph describe-node` uses (Context 6). It is a fact about the node. Firmware's own nodes are its concepts' headers and the nodes its install definition lists. The nodes it installs for the links between its sets aren't on that list yet (open question 6), so they come in the top-level list, as `no-json` while they have no JSON; the description says so, and LW26 holds it (review 78, finding 2). A person's node that fails a firmware concept's schema is the person's misfit and is listed with the person's.

**How they are reported.** The options:

- **A. One list, each node flagged.** With firmware's 51 misfits and 22 no-json nodes on a fresh install and a page of 50, the first pages are mostly firmware's, and one set of counts mixes both.
- **B. An input that picks whose nodes to walk.** Two walks and two cursors to see both, and the spec asks for one call.
- **C. Two lists and two sets of counts in one answer, from one walk and one cursor.** `limit` is the size of each list. The walk stops `page-full` when the next node it names has no room in its own list.
- **D. C, and firmware's list never stops the walk.** Once firmware's list is full, later firmware misfits are counted and not listed. A person's misfits arrive sooner, and some of firmware's are never listed by any page.

**Chosen: C.** Every misfit of both kinds is listed once by following the cursors, and a firmware misfit never takes a place in the other list. The top-level `judged`, `misfits`, `notJudged` and `elements` hold the nodes that aren't firmware's own; `firmware` holds the same four for firmware's.

**The cost of C.** A page holds up to twice `limit` nodes. A full firmware list ends a call while the other list has room, so on a fresh install, where firmware's list holds 73 nodes, a pass at `limit` 50 takes at least two calls, and at `limit` 200 one (Decision 4, Measured). Open question 1 keeps an input for an agent that wants firmware's nodes counted and unlisted.

**When firmware's nodes can't be told apart.** `K.firmwareNodeAddresses().problems` is non-empty with no assistant key or an unreadable firmware folder. `isFirmwareNode` is then false for every node, and firmware's elements would sit unmarked in the other list. `firmware.problem` gives the first of those problems, and null otherwise. With no assistant key `K.isFirmware` is false too, so every node is in the top-level list, firmware's concepts' headers with the rest, and the owner's point of view keeps none of the assistant's nodes (LW27). With a folder that can't be installed, `K.isFirmware` still marks the headers, which stay under `firmware` (LW10). `firmware.problem`'s description gives both (review 78, finding 3).

### Decision 4. Its time on the largest hosted instance

**The cost model.** Before the walk a call resolves the point of view and runs WG0 and WG2. WG0 walks down every header's thread, once for each pair, and takes each node once.

Each chunk of up to 500 walked nodes then costs:

| Step | Reads | Other work |
|---|---|---|
| WG1 | 1 | seeks `tapestry_key` from `$after` and stops at the limit, passing about 16 nodes for each one it keeps on the largest instance's shape (Measured) |
| `conceptsOf` | 1 | one walk up from each node |
| Sorting concepts (Decision 1) | 1 for each concept not yet met in this call | no compile for a concept with no schema node |
| `judgePairs`: the nodes' JSON | 1 | an LMDB get for each offloaded JSON |
| `judgePairs`: rule 7 | 1 for each distinct usable concept in the chunk | one ajv compile for each of those, one validation a pair |
| `judgePairs`: rule 10 | 1 for each distinct usable concept in the chunk, 1 for the point of view, 1 `UNWIND` | |

**On the largest hosted instance.** 6,160 reached nodes are 13 chunks, under the 20,000-node bound, so no call stops at `item-limit`. A pass with no stop for a full page makes about 13 × 5 reads for the walk, at most 1,115 reads to sort concepts, and, for rules 7 and 10, at most two reads and one compile for each usable pair. Because keys scatter a concept's nodes (Context 9), a chunk of 500 nodes can hold several hundred distinct concepts, so the worst case is every pair: 20,306 small reads and 10,153 compiles in a pass, when every header has a usable schema. Where most headers are imported lists with no schema node, the pass is the walk, the sorting and little else. Which of the two the 20-second bound cuts into calls is what the measurement answers.

**How many calls at the default limit.** With P misfits among the other nodes and F among firmware's, and `limit` 50, a pass takes at least the larger of ⌈P/50⌉ and ⌈F/50⌉ calls and at most their sum, plus one for each time the time bound stops it. With a fresh install's 73 firmware entries (51 misfits, 22 with no JSON) and none of a person's, that is two calls, and one at `limit` 200 (Measured). Each call that stops at a full page has judged its whole last chunk and names only part of it; the rest is judged again by the next call, so a pass of many small pages judges up to one chunk more for each call.

**The builder measures it,** as ADRs 0053, 0066 and tapestry-explorer-read/0001 did:

- on a throwaway `neo4j:5.26` container: 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt on 127.0.0.1 only, removed afterwards;
- with the setup's constraints and indexes, `tapestry_key` among them, and firmware v1.0.0 installed by `lifecycle seed-firmware`;
- with a synthetic graph at least the largest hosted instance's size: 117,318 nodes, 135,936 links, 1,115 concept headers, 6,160 reached nodes and 10,153 pairs, made by Cypher, with a known number of misfits put in;
- in two shapes: most headers with no schema node, and every header with a usable schema;
- reporting, for a full pass at `limit` 50 and at `limit` 200: the calls, why each stopped, the slowest call, the reads, and `PROFILE`'s plan and hits for WG0 and WG1.

No hosted instance is used for measurement, and none is named in the repository.

### Decision 5. The answer with no concept

**One shape or two.** The options:

- **A. A second top-level shape for the whole graph,** with the declared result a choice of two. The existing suite holds the result's `required` list to today's ten keys (Context 10), so that suite would change for a reason that has nothing to do with a named concept, and a client would need two readers.
- **B. Today's ten keys in both modes, `concept` null with no concept, and the new parts as properties the result doesn't require.** One schema validates both modes. A client that reads a single-concept answer reads a whole-graph answer with the same code and finds more in it.

**Chosen: B.** The result's `required` list and an element's `required` list don't change. `concept` becomes nullable. A named concept's answer has none of the new keys, so it is byte for byte today's. The schema alone can't say that the new keys are present when `concept` is null and absent otherwise; the new suite holds that.

**The answer, with no concept:**

| Field | What it holds |
|---|---|
| `concept` | null |
| `pov` | `R.POV`, as today |
| `kept`, `leftOut` | the nodes some concept's thread reaches, across the whole graph, kept and left out by the point of view (WG0) |
| `judged`, `misfits`, `notJudged` | so far, over the nodes that aren't firmware's own. `judged`: nodes judged against at least one concept. `misfits`: those that fail at least one. `notJudged`: `{ noJson, unreadable }` |
| `elements` | this page of those nodes that don't fit or can't be judged, in tapestryKey order, at most `limit` |
| `firmware` | `{ judged, misfits, notJudged, elements, problem }`: the same four over firmware's own nodes, and Decision 3's `problem` |
| `concepts` | `{ seen, withSchema }`: the concept headers in the graph, and how many have exactly one JSON schema node (WG2) |
| `conceptsNotJudged` | the concepts this call met whose schema is there and can't be used, each `{ tapestryKey, name, problem }`, by tapestryKey, at most 50 |
| `conceptsNotJudgedMore` | true when this call met more than 50 |
| `stopped`, `cursor` | as today |

WG2:

```
MATCH (h:TapestryNode)
WHERE (h:ConceptHeader OR h:ListHeader) AND NOT h:GraphChange
OPTIONAL MATCH (h)<-[:IS_THE_JSON_SCHEMA_FOR]-(js:JSONSchema)
WITH h, count(DISTINCT js) AS schemas
RETURN count(h) AS seen, count(CASE WHEN schemas = 1 THEN 1 END) AS withSchema
```

Its relationship type comes from `_schemas.js`, as `schemaOf` takes it (`_schemas.js:97`). It counts schema nodes, not links, as `schemaOf` takes them by key: one schema node linked twice to its header is one (review 78, finding 12; LW32). `conceptsNotJudged` is what one call met, so a concept can appear on more than one page; the cursor would have to hold every key to make it a running list. `kept`, less both `judged` and both `notJudged` on the last page, is the nodes none of whose concepts could be judged against.

**Each node named,** in either list, is today's element and two properties more:

- `R.NODE`'s five facts, from `R.nodeOf`;
- `keptIn`, the node's (Decision 1);
- `outcome`: `misfit`, `no-json` or `unreadable-json`, today's three values;
- `findings`: every finding of every concept the node fails, rule 7's before rule 10's within a concept, concepts in `concepts`' order. Each is `Sch.TOLERATED_ITEM` and names its concept in `concept`. Empty unless a misfit;
- `problem`: why it wasn't judged, for `no-json` and `unreadable-json`; null for a misfit;
- `concepts`: the concepts that reach it, in `conceptsOf`'s order (by name, then key), each `{ tapestryKey, name, outcome }`. `outcome` is `fits`, `misfit`, `no-schema` for a concept that can't be judged against, or `not-judged` for a usable concept of a node whose JSON couldn't be read. At most 50;
- `conceptsMore`: true when more than 50 reach it. Its `findings` still name every concept it fails.

The findings sit on the node, where an element's findings sit today, and each names its concept. Repeating them under each concept would double the answer and give a client two places to read. The whole-graph element schema is `_misfits.js`'s `elementSchema()` with the two properties added and its `required` list as it is.

**A node is named** when at least one usable concept reaches it and it fails one, or its JSON can't be judged. A node that fits every usable concept isn't named. `no-json` and `unreadable-json` are counted in `notJudged`, never as misfits, as today.

### Decision 6. The words

**The input.** `concept` is no longer required. Its description: "A concept header's tapestryKey: list that concept's elements that don't fit it now. Leave it out to judge every concept, each node against every concept that reaches it".

**The summary.** "The nodes that don't fit their concepts now, by a concept's schema or by the values its enumerated fields allow, each with its problems, from a point of view: one concept's elements, or with no concept every concept's, firmware's own nodes apart".

**The description.** Today's first four paragraphs stay, with three edits: the first opens "With `concept`, the elements of that concept", its task id after "cache rebuild" goes, and the fourth says the cursor is passed "with the same concept, or none, and the same pov". Today's last paragraph, which leaves the whole graph to a task named by its id, is replaced by two:

> With no `concept`, every concept is judged in one walk. Each node that some concept's class thread reaches is judged against every concept that reaches it and has a schema, each concept reading its own section of the node's JSON, which is read once. A node that fails any of them is named once, with `concepts` (each concept that reaches it, and whether the node fits it, is a misfit of it, or the concept has no schema to judge against) and its findings, each naming its concept. Firmware's own nodes, those the active firmware installs, are counted and listed apart under `firmware`, so a person's misfits aren't lost among them; `firmware.problem` says when they couldn't be told apart. `limit` is the size of each of the two lists, and the call stops page-full when the next node it names has no room in its own list. `concepts` counts the graph's concepts and how many have a JSON schema; a concept with none is judged against nothing. `conceptsNotJudged` names the concepts this call met whose schema is there and can't be used, at most 50. A cursor works only in the mode that gave it: a call with no concept refuses one from a call with a concept, and the other way round.
>
> This read is where the two rules are run over the graph: rules check has no scan for either. After graph link-set, one call with no concept finds every node the link brought into a concept whose section it lacks, and graph add-to-concept gives a node that section.

**The result's descriptions** say "nodes" where both modes are meant, say that `concept` is null when none was named, and describe each new property as Decision 5's table does.

**No task ids and no names of people** in the summary, the description, the inputs, the result or the catalog's row. The catalog's row loses its task id too.

## Consequences

- **One call finds what a link left behind.** After `graph link-set`, an agent needs no list of concepts: a call with no concept names each node that lacks a section, and says which concept.
- **Firmware's own misfits are in plain sight and out of the way.** They are counted on every pass, in their own block, until they are diagnosed.
- **A pass costs more calls than its misfits alone would.** A full firmware list ends a call. `limit` 200 is the fast way through a fresh install.
- **A named concept is untouched.** Its code path, its answers and its refusals stay as they are. Four assertions of its suite change on purpose (Implementation notes).
- **Schemas are read again for each chunk.** `judgePairs` makes its judge a call, so a concept's schema is read and compiled once for each chunk that holds one of its nodes, and once more by the walk's sorting. If Measured shows that this is the cost of a pass, the mend is for `judgePairs` to take a judge (open question 2). This story doesn't change it.
- **Three readers still can disagree,** as ADR dlist-watchlist/0003 said: this read and the element writes read the graph, and the derived cache lags it.
- **The rulebook's text lags.** The Check fields of rules 7 and 10 in `docs/GRAPH_RULES.md` say this read judges one concept's elements. That file is its owner's (open question 3).
- **Firmware reinstall required?** No. No firmware file changes.

## Measured

On a throwaway `neo4j:5.26` container (Neo4j 5.26.35, the plain image; 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt on 127.0.0.1 only), on 2026-12-10, through `callOperation` with the real `graph.read`. The setup's 26 constraints and indexes were applied, and the `tapestry-keys` migration's rule `tapestry_key` and index `tapestry_node_uuid` and the change entries' two indexes were made by hand, as ADR 0066 did. Firmware v1.0.0 was installed by `lifecycle seed-firmware` (18 to 23 s; 3,245 nodes, 3,714 links). Each container was removed after.

**The synthetic graph.** One concept, proto, was made with `graph create-concept`, and one element in it with `graph create-element`. Their header, superset, JSON schema node, element and tags were then copied by Cypher: 1,115 headers, each with a superset and the header's four tags; 6,160 elements, each with three tags, in one concept's superset, and 3,993 of them in a second concept's as well, so 10,153 pairs; keyed `NostrUser` nodes and `FOLLOWS` links to bring the graph to 117,318 nodes and 135,936 links. Each element's section lacks `description` for one concept in 23 and, for the second concept, one in 31. With the firmware's own and proto's, WG2 counts 1,157 headers, and WG0 counts 6,630 reached nodes in 11,372 pairs, all kept from the owner's point of view.

- **Shape A:** one header in eleven has a schema, 144 of the 1,157 with the firmware's. Expected: 884 of the copied elements judged, 35 misfits.
- **Shape B:** a schema node added to every other header, 1,013 more (119,344 nodes, 137,962 links); all 1,157 have one. Expected: 6,160 judged, 391 misfits.

**WG1 as first written** did not read `tapestry_key` in order. Each chunk was a `SubtractionNodeByLabelsScan` of every `TapestryNode` that isn't a change entry (117,315 rows), the `EXISTS` test on each, the trust test on the 6,630 that pass, then `Top` sorting them to keep 500: about 700,000 hits and 120 to 150 ms a chunk, and every node passed once a chunk. `$after IS NULL OR e.tapestryKey > $after` was the cause. With `e.tapestryKey > $after` alone, and `''` for the first chunk (every key is a UUID, so none is `''`), the plan is a `NodeUniqueIndexSeekByRange` on `tapestry_key` with `Limit`, as Decision 2 chose: a chunk of 500 passes 7,994 keys, takes 51,145 to 56,769 hits and 20 to 36 ms warm. Decision 2's statement is now that one.

**WG0 as first written** ran the same scan with no sort: 700,431 hits (708,535 in shape B), 133 to 310 ms. Walking down from the headers, `WITH DISTINCT e`, counts the same 6,630 in 244,081 hits and 31 to 54 ms, and WG0 is now that form. WG2 takes 6 to 42 ms and 14,537 hits (16,563 in shape B).

**Full passes** with both statements as they now are, warm, every read timed:

| Shape | `limit` | Calls | Stops | Slowest call | Pass | Reads |
|---|---|---|---|---|---|---|
| A | 50 | 2 | `page-full`, end | 3.5 s | 5.9 s | 4,190 |
| A | 200 | 1 | end | 4.4 s | 4.4 s | 3,012 |
| B | 50 | 9 | 8 `page-full`, end | 8.9 s | 51.4 s | 27,626 |
| B | 200 | 3 | 2 `page-full`, end | 15.2 s | 31.4 s | 19,248 |

With the first statements, shape B's slowest call at `limit` 200 was 19.8 s and its pass 38.8 s; shape A's pass at `limit` 200 was 5.6 s. In shape A, judged was 894 and misfits 36; in shape B, 6,170 and 392. Every pass named every misfit put in, and one more, and gave the same totals at both limits. The ten more judged and the one more misfit are proto's and the firmware's nodes that aren't firmware's own (below).

Where the reads go, in shape B at `limit` 200: 10,863 reads of one concept's header and schema (9.1 s in all, at most 12 ms each), 8,331 reads of one concept's enumerated properties for rule 10 (4.0 s), 15 WG1 chunks (0.26 s), 15 reads of the nodes' JSON and 15 of their concepts (0.4 s), 3 of WG0 (0.12 s). The slowest call spent 6.7 s in reads and the rest of its 15.2 s in the process, most of it compiling and running schemas. In shape A the same reads were 2,053 and 914. Most of a pass is `judgePairs` reading and compiling one concept at a time, once for each concept in each chunk (Open question 2).

**Firmware 1.0.0's own figures**, the same in both shapes: `firmware.judged` 416, `firmware.misfits` 51, `firmware.notJudged.noJson` 22. The 51 nodes fail 51 pairs: `core nodes graph` 41, `graph type` 4, `json schema` 2, `validation tool type` 2, `node type` 2. They are listed in 73 entries with the 22 no-json.

**What the model above got wrong.** The text above now says what was measured; this is what changed.

- Context 7's 247 counted pairs, by a check whose `graph` 132 and `validation tool` 44 aren't misfits here; this read finds 51 nodes. So a fresh install's pass at `limit` 50 takes two calls (shape A), not five, and one at `limit` 200.
- WG1 sorted the reached nodes instead of reading them in key order, and WG0 scanned every node; both statements changed (above).
- The 20-second bound is looked at between reads, so a call can pass it by up to one chunk's work, about 2 s a chunk in shape B. With the first statements, a call of `limit` 200 in shape B took 19.8 s and stopped `page-full`.
- A pass of small pages costs more than Decision 4 put it: each call that stops `page-full` judges its last chunk again, so shape B's pass at `limit` 50 made 27,626 reads in 51.4 s, against 19,248 in 31.4 s at `limit` 200.
- The firmware installs 22 nodes for its sets' links (`superset for the concept of nostr kinds IS_A_SUPERSET_OF regular kinds` and the like, from `concepts/*/sets/*.json`, each with `installed` and `cameFrom`) that `K.firmwareNodeAddresses()` doesn't hold. They aren't firmware's own by Decision 3's mark, so they sit in the top-level list as `no-json`, judged against `relationship` (Open question 6).
- The one misfit beyond those put in is proto's core nodes graph, made by `graph create-concept`: firmware's `core nodes graph` schema requires `coreNodesGraph.slug`, which it lacks. Every concept `graph create-concept` makes adds one such misfit (Open question 7).

## Out of scope

- A `scan` for either rule, and any entry in `rules check-brain`.
- Diagnosing firmware's misfits.
- A write that gives a section to many nodes at once.
- Changes to `judgeChunk`, `judgePairs` or the single-concept walk.
- Judging from the derived cache.
- The skill's text.

## Open questions

1. **An input for firmware's nodes.** Whether a call may ask for firmware's nodes to be counted and not listed, so a full firmware list never ends a call. It would be part of the cursor's scope. Left until agents have used the two lists.
2. **A judge shared across chunks.** Whether `judgePairs` should take a judge, so a call reads each schema once. For story 77's owner, with Measured in hand.
3. **Rules 7 and 10's Check fields.** Whether `docs/GRAPH_RULES.md` should say that this read, with no concept, judges the whole graph. For the rulebook's owner.
4. **Marking a firmware concept.** Whether each entry of a node's `concepts` should say that the concept is firmware's. `conceptsOf` doesn't return a header's address today.
5. **A bound on pairs.** Whether a call should also stop after a number of pairs, for a graph where nodes have many concepts each. The time bound holds it today.
6. **Firmware's nodes for its sets' links.** Firmware 1.0.0 installs 22 nodes for the links between its sets (from `concepts/*/sets/*.json`, each with `installed` and `cameFrom`) that `K.firmwareNodeAddresses()` doesn't hold. Decision 3's mark doesn't count them as firmware's own, so they come in the top-level list as `no-json`. Whether the firmware's address list should hold them is for the firmware's owner. Answered by ADR graph-operations-first-slice/0095 (Amendment 1).
7. **The core nodes graph `graph create-concept` makes.** Each concept `graph create-concept` makes has a core nodes graph that fails firmware's `core nodes graph` schema, which requires `coreNodesGraph.slug`. This read names one such misfit for every concept made that way. Whether `graph create-concept` or the schema changes is for their owners.

## Implementation notes

- **Story 77's commit is already here.** The commit on story 77's branch that adds `judgePairs` to `_misfits.js` is cherry-picked onto this branch, and the build starts from it. The build changes nothing in `_misfits.js`. One later commit on this branch does change it, by one comment in `judgePairs` ("docs: _misfits.js's viewOf comment names the install record a view carries"): that is story 77's own commit, taken so both branches hold the same file. It moves `judgeChunk` and `walk` down a line, and the line numbers here are after it (review 78, finding 14). If story 77 merges first, this branch is rebased on it and the cherry-picked commit drops out.
- **`src/operations/catalog/graph/_walk.js`:** add `reachedCountOf(T)` (WG0) and `reachedPageOf(T, limit)` (WG1), export them, and add them to the header's list. Nothing there changes otherwise.
- **New `src/operations/catalog/graph/_allMisfits.js`:**
  - `conceptsCountOf()`, WG2's text;
  - `isWholePosition(p)`;
  - `nodeSchema()`: `elementSchema()` with `concepts` and `conceptsMore`;
  - `walkAll(read, { pov, limit, from }, { bounds = WALK, now = Date.now })`, answering `{ page, firmwarePage, counts, firmwareCounts, conceptsNotJudged, conceptsNotJudgedMore, stopped, next }`. For each chunk:
    1. read WG1 after the last node handled (`''` at the start), with `Math.max(1, Math.min(bounds.read, bounds.items - handled))` as its size;
    2. `conceptsOf` for the chunk's keys;
    3. sort each concept not yet met in this call with the call's one `Sch.judge(read)` (Decision 1);
    4. build the pairs of usable concepts and call `judgePairs`;
    5. fold each node's entries into one: passed over when they are `gone`; `unreadable-json` or `no-json`, with that entry's `problem`, when its entries say so; `misfit` when any entry is one; else unnamed. `keptIn` is any entry's, since all of a node's entries have the same one. Its findings are the failing entries' findings, in `concepts`' order. An entry that comes back `no-schema` is handled as Decision 1 says;
    6. for each node in order: pick its list by Decision 3's test; stop `page-full` when it is named and that list holds `limit`; else count it and add it.

    The bounds are looked at between chunks, as `_misfits.js:181` and `:182` do. It opens nothing when it loads.
- **`src/operations/catalog/graph/list-misfits.js`:**
  - `concept` not required; the summary, the description and the result as Decisions 5 and 6 give them;
  - `run` branches first: with `inputs.concept` undefined it resolves the point of view, decodes the cursor with the whole-graph scope and `isWholePosition`, runs WG0 and WG2, calls `walkAll`, and answers Decision 5's shape. With a concept it runs today's steps, unchanged;
  - the declared refusals stay as they are; `unknown-node`, `not-a-concept` and `no-schema` are a named concept's.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** the row's inputs become `concept?`, `pov?`, `limit?`, `cursor?`, its text says what a call with no concept answers and names this ADR, and its task id goes. LM23 looks for the input written `` `concept` `` in the row (`list-misfits.test.js:813`), so the row's text names it that way once.
- **The existing suite, four assertions changed on purpose:**
  - LM14 (`list-misfits.test.js:618`): a call with no concept is no longer `missing-input`. The assertion goes; the new suite holds what such a call answers.
  - LM20 (`:709`, `:724`): `concept.required` is false, and /docs is no longer asked for a task id.
  - LM21 (`:732`, `:746`): the summary is Decision 6's, and the description is no longer asked for a task id. Its check for the words "rules check" (`:745`) still passes on Decision 6's last paragraph.
  - Nothing else in LM1 to LM25 changes. LM22's three lists hold as they are (Context 10).
- **Other suites that read the declaration** (`list-misfits-agent-through-cli.test.js`, `describe-concept.test.js:598`, `catalog-counts.test.js`): run them; none pins the summary or that `concept` is required.
- **Tests are in the test plan.** A new suite, `test/operations/graph/list-misfits-whole-graph.test.js`, and a seed helper, `test/helpers/wholeMisfitsGraph.js`.
- **Not touched:** `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js`, `clients/cli`.

## Amendment 1 (2026-12-10, after ADR 0095 was accepted): firmware's nodes for its sets' links

ADR graph-operations-first-slice/0095 (story 95) answers open question 6, and its fix doesn't add the 22 nodes to the firmware's address list. It marks them by their install record.

**Decision 3's mark.** A walked node is firmware's own when `K.isFirmwareOwn(row)` holds: `K.isFirmware(address) || K.isFirmwareNode(address)`, as before, or `K.isFirmwareSetLink(row)`. That last test takes a relationship letter (not a `Set`, with `nodeFrom`, `nodeTo` and `relationshipType` tags) whose author is the assistant, whose `installed` record names a digest and parts within the size `graph describe-node` reads, and whose `cameFrom` names a set file of the active firmware (ADR 0095 Decisions 1 and 2). `graph describe-node` marks a node the same way (ADR 0095 Decision 4), so the two still agree. The walk's read, WG1, returns the columns the test needs (ADR 0095 Decision 5).

**What changes in the answer.** On a fresh install of v1.0.0 the 22 nodes move from the top-level list to `firmware.elements`: firmware's list holds 95 entries (51 misfits and 44 with no JSON) where it held 73 (22), and `firmware.notJudged.noJson` is 44. A pass at `limit` 50 still takes two calls and at `limit` 200 one (ADR 0095, Measured). Decision 3 says these nodes come in the top-level list; that no longer holds, and story 95 reworded LW26, which held it.

**What it doesn't change.** An instance installed before `seed-firmware` wrote install records has no record on these nodes, so they stay in the top-level list until it runs again. With no assistant key, or a firmware folder that can't be read, no node is marked by its record either, as Decision 3's last paragraph says of the address mark.

**The other open questions.** Question 2 is answered by ADR graph-operations-first-slice/0091 (one judge for each call), question 3 by story graph-operations-first-slice #97 (rules 7 and 10's Check fields), and question 7 by ADR graph-operations-first-slice/0089 (`coreNodesGraph.slug`). Questions 1, 4 and 5 stay open.
