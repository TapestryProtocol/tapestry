# ADR 0091: one schema judge for each call of `graph list-misfits`

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/91-one-schema-judge-a-call.md`
**Builds on:** ADR graph-operations-first-slice/0078 (its section Measured and its open question 2), 0077 (`judgePairs`), ADR dlist-watchlist/0003 (`graph list-misfits`), ADR graph-operations-first-slice/0020 Decision 12 (one schema read and compile for each concept in a call of the rule)

## Context

1. **What ADR 0078 measured.** On a graph the size of the largest hosted instance with a schema on every concept header (shape B), a pass with no concept at `limit` 200 took 31.4 s over three calls and 19,248 reads. 10,863 of the reads were of one concept's header and schema (9.1 s) and 8,331 were of one concept's enumerated properties (4.0 s). The slowest call took 15.2 s, 6.7 s of it in reads and most of the rest compiling and running schemas. Its open question 2 asked whether `judgePairs` should take a judge, so a call reads each schema once.
2. **Where the judge is made today.** `judgePairs(read, pairs)` (`_misfits.js:73`) runs each rule through `Sch.findingsOf` (`_misfits.js:114`, `:115`), which calls `rule.violations(items, read)` (`_schemas.js:342`). `element-fits-schema` makes a judge inside that call (`element-fits-schema.js:63`), and the judge reads and compiles each concept's schema once for as long as it lives (`_schemas.js:284` to `:302`). `enumerated-value-allowed` reads each concept's enumerated fields inside its call (`enumerated-value-allowed.js:38`). Both are dropped when `violations` returns. So a schema is read and compiled, and a concept's fields read, once for each `judgePairs` call that holds one of the concept's nodes.
3. **Who calls `judgePairs`.**
   - The walk with no concept, once for each chunk of up to 500 nodes (`_allMisfits.js:191`).
   - The walk of a named concept, once for each chunk, through `judgeChunk` (`_misfits.js:137`, `:187`).
   - `graph describe-node`, once a call, over the node's listed concepts (`describe-node.js:450`). One call already reads each schema once, so it has nothing to gain.
4. **The walk with no concept has a second judge.** It sorts each concept the first time a chunk names it, with one `Sch.judge(read)` kept for the call (`_allMisfits.js:130`, `:135`). That judge reads and compiles the concept's schema too, and holds the compiled schema until the call ends.
5. **Where the reads went.** The measurement's own read log (kept outside the repository) gives the two counts in item 1 and no split between sorting and judging. Rule 7 and rule 10 each read once for each distinct usable concept in a chunk, so rule 7's reads are close to rule 10's 8,331, and the sorting made about 2,532: nearly every one of the 1,157 headers in each of the two long calls, and the rest in the short last one. That split is arithmetic, not a measurement.
6. **A test that changes a schema inside a call.** LW29 (`list-misfits-whole-graph.test.js:1115`) changes gadget's schema at the walk's first read of the nodes' JSON, which is after the sorting and before rule 7's read in the same chunk. It holds that a schema that no longer compiles joins `conceptsNotJudged` in rule 7's words, and that one whose node is gone doesn't. The walk's `unsort` (`_allMisfits.js:147`) is the code it holds.
7. **Two tests that read the source.** LW24 holds that `_misfits.js` contains `async function judgePairs(read, pairs)` and `async function judgeChunk(read, concept, rows)`, letter for letter (`list-misfits-whole-graph.test.js:1047`), and that `_allMisfits.js` contains `judgePairs(` and no `findingsOf(` (`:1044`, `:1045`). DF8 holds that `judgeChunk`'s body contains `judgePairs(` and that `describe-node.js` calls it (`describe-node-fits.test.js:391` to `:394`).
8. **The `read` a call judges with.** `list-misfits.js` makes a new function for each call (`list-misfits.js:170`). The suites and the derive step hold one `read` for much longer (`schema-verdicts.js:36` takes a judge as an option for that reason).
9. **Where each rule gets what it keeps.** Both rules live under `src/operations/rules/`, which this story must not change. Neither builds its own judge or reads its own fields: `element-fits-schema` asks `X.judge(read)` (`element-fits-schema.js:63`), where `X` is `catalog/graph/_schemas.js` (`element-fits-schema.js:61`), and `enumerated-value-allowed` asks `E.enumeratedFieldsOf(read, concept)` (`enumerated-value-allowed.js:38`), where `E` is `catalog/graph/_enumerations.js` (`enumerated-value-allowed.js:35`). Each hands the helper the `read` it was given and nothing else. `_enumerations.js` already requires `_schemas.js` (`_enumerations.js:36`).
10. **The bounds.** `WALK` is 500 nodes a read, 20,000 nodes and 20 seconds a call (`_rules.js:104`). Both walks look at the last two between reads (`_misfits.js:181`, `_allMisfits.js:177`).

## Decisions

### Decision 1. Who makes the judge, and how it reaches the two rules

**Who makes it.** The options:

- **A. `judgePairs(read, pairs, judge)`, the third argument optional.** The smallest change to the callers. It breaks LW24's letter-for-letter check of `judgePairs`' first line, and `judgeChunk` needs the argument too.
- **B. A factory: `callJudge(read)` answers `{ judgePairs(pairs) }`.** The caller makes one where its call starts and judges every chunk with it. `judgePairs(read, pairs)` stays, with its first line as it is, as the form for one batch: it makes a judge and uses it once. `judgeChunk` takes the judge in place of `read`.
- **C. A memory keyed on whatever `read` a caller passes,** in `Sch.judge`. No signature changes. But whether two calls share a judge then depends on whether they were handed the same function, which no caller can see from its own code. The suites and the derive step hold one `read` across many calls (Context 8), so they would share schemas across calls without asking to.
- **D. C, asked for by the walk: the walk wraps its `read` once a call and passes the wrapped one to `judgePairs(read, pairs)`.** No signature changes. The same call would then judge differently by a mark on its first argument.
- **E. A `read` that remembers its answers for the two statements.** It saves the reads and none of the compiling, and it matches statements by their text.
- **F. `judgePairs` stops calling the rules** and calls the schema judge and rule 10's check itself. The words of a finding would then be written in two places, and `findingsOf` exists so they aren't (`_schemas.js:333` to `:337`).

**Chosen: B.** From the walk's first line to `findingsOf`, the judge is an object a reader can follow. It costs one changed assertion, which is accepted: LW24's check that `judgeChunk`'s first line reads `(read, concept, rows)`. Every other assertion of Context 7 holds as it is: `judgePairs(read, pairs)` keeps its first line, `judgeChunk`'s body still calls `judgePairs(`, and `_allMisfits.js` still calls `judgePairs(`, now as the judge's method.

**What the judge holds.** `callJudge(read)` makes, once:

- a schema judge: each concept's schema, read and compiled the first time a pair names the concept;
- each concept's enumerated fields, read the first time a pair names the concept.

Both are keyed on the concept header's tapestryKey, as `Sch.judge` keys its own (`_schemas.js:287`). Keying on the schema's text was weighed and left: it would need the read it is meant to save.

**How it reaches the rules, with no change under `src/operations/rules/`.** A rule's `violations(items, read)` takes two arguments, and the rules can't be edited to take a third. What a rule does pass on, untouched, is its `read` (Context 9). So the judge's own `read` is the carrier:

- `Sch.sharing(read)`, new in `_schemas.js`, answers a new function that reads exactly as `read` does, and files a store for it, `{ judge, fields }`, in a `WeakMap` private to `_schemas.js`. `Sch.sharedOf(r)` answers the store of a function `sharing` made, else null.
- `Sch.judge(r)` answers the store's judge when `r` has one, and a new judge otherwise, as today.
- `enumeratedFieldsOf(r, concept)` in `_enumerations.js` answers from the store's fields when `r` has one, reading once for each concept and dropping a read that failed; otherwise it reads, as today.
- `callJudge(read)` calls `Sch.sharing(read)` once and keeps the answer to itself. Its `judgePairs(pairs)` passes that function to `findingsOf` as the rules' `read`, for both rules. `findingsOf` and both rules are unchanged.

**How far this is explicit.** From the walk to `findingsOf` it is: the judge is made in one place and handed down by name. Across the two rules it is not: for that one hop the sharing rides on which function the rule was given, the mechanism D uses, because the rules pass nothing else through. Three things keep it from being D's hidden mark:

- Only `callJudge` calls `Sch.sharing`, and the function it gets never leaves the judge. No caller can be handed one by accident, and the walks' own reads use the plain `read`.
- `judgePairs(read, pairs)` never shares by its argument. It makes a new judge, which makes a new store, whatever `read` it is given, even one that `sharing` made. OJ6 holds that.
- A plain `read`, which is what every other caller of either rule holds, has no store, so the write path, `rules check` and the derive step read as they do today.

A third argument of `violations` would be plainer. It needs a change to the rules, and is left for whoever next opens them (open question 1).

**What isn't shared.** Each node's JSON is read for each chunk, as now. Rule 10's second read, which judges the values, runs for each chunk, as does its read of the owner's point of view: the allowed values are the source's elements at the time of the check (`enumerated-value-allowed.js:16` to `:18`), and the log of Context 5 shows three such reads in a pass.

### Decision 2. The walk's sorting keeps its own judge

The walk with no concept would then hold two judges: the one that sorts (Context 4) and the one that judges pairs.

- **A. Two judges.** A usable concept's schema is read and compiled twice a call: at the sorting, and when its first pair is judged. LW29 holds as it is, since the second read comes after the sorting.
- **B. One judge for both.** One read and one compile for each concept a call. A schema changed after the sorting is then never seen by that call, `unsort` can't run, and LW29's two cases answer as its unchanged case does. LW29 and ADR 0078's paragraph on a `no-schema` outcome from `judgePairs` would both change.

**Chosen: A.** This story changes no answer, and B changes one. By Context 5's split, A takes shape B's pass at `limit` 200 from 10,863 schema reads to at most 5,064 and from 8,331 field reads to at most 2,532; B would take the schema reads to at most 2,532. B is open question 2, to be weighed with the builder's figures.

### Decision 3. What a call sees when a schema changes while it runs

Today a call reads a concept's schema again for each chunk, so a change made while a call runs is judged from the next chunk that holds one of the concept's nodes. The call's earlier chunks were judged by the old schema, so one answer mixes the two.

**After this story** a call judges every pair of a concept by the schema, and the enumerated fields, it read when it judged the concept's first pair. A change made after that is seen by the next call. Each outcome of a first read is kept the same way:

- **The schema node gone, unreadable, or not compiling at the first pair.** Rule 7 answers `no-schema` for every pair of the concept in that chunk, as now. The walk with no concept then drops the concept for the rest of the call (`_allMisfits.js:147`, `:189`), so the judge is never asked about it again. The walk of a named concept refuses the call (`_misfits.js:140`).
- **`no-json`, `unreadable-json` and a node that is gone** are facts of the node, read for each chunk, and the judge holds nothing about them.
- **A read that throws** is not kept: `Sch.judge` drops a failed read (`_schemas.js:297` to `:299`), and the judge's fields do the same. The throw ends the call as it does now.

No test changes a schema between two chunks of one call (the two list-misfits suites were searched for one; LW29's change falls inside the first chunk). OJ9 holds the new behaviour.

### Decision 4. Memory and the time bound

**Memory.** The judge holds one compiled schema and one list of fields for each usable concept the call has judged. A call walks at most 20,000 nodes, and the concepts that reach them are at most the graph's concept headers: 1,157 on the measured graph. The walk with no concept already holds one compiled schema for each concept it has sorted until the call ends (Context 4), so this judge at most doubles what a call keeps. `MAX_CONCEPTS` caps what a node's `concepts` lists (`_allMisfits.js:248`), not the pairs judged (`:189`), so it doesn't bound the judge. This story adds no bound. The size of one compiled schema was not measured; the builder reports the process's heap before and after a pass.

**The time bound stays as it is.** It is 20 seconds by the clock, looked at between reads. Time the judge saves isn't counted apart: a call gets further in its 20 seconds. In shape B no call stopped at `time-limit`, so the pass keeps its three calls at `limit` 200 and each gets shorter.

### Decision 5. Nothing is kept between calls

A judge lives from the first line of one `walk` or `walkAll` call to its answer. Keeping schemas between calls was weighed and left:

- A schema, a property node or an enumerating link can change between two calls, by a graph operation, a firmware install or an imported letter. A cache between calls would need each of those writers to clear it, and no list of them exists (not verified beyond the three named).
- The read's promise is that it judges now. Rule 10 says of itself that it keeps nothing (`enumerated-value-allowed.js:18`).
- A cache that outlives a call has no natural end, so it would need a size bound and an age of its own.

The judge is made inside `walk` and `walkAll`, never at module level. Its store is reachable only through the function `Sch.sharing` made for it, so it goes when the judge does. OJ5 and OJ6 hold that.

### Decision 6. How the saving is measured

ADR 0078's Measured describes the container and the graph. Its scripts were the builder's own and are not in the repository. This story's builder commits them under `scripts/measure/list-misfits/`, with a short README: every path relative to the repository or taken from the environment, no absolute path, no instance and no person named. They do these steps:

1. Start a throwaway `neo4j:5.26` container: the plain image, 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt published on 127.0.0.1 only. The Tapestry image is not built for this.
2. Point a Node process at it by environment (`NEO4J_URI`, a `BRAINSTORM_CONF_PATH` file with an owner key, `TA_PUBKEY`, `TAPESTRY_LMDB_PATH` and `TAPESTRY_BACKUPS_DIR` in a scratch folder) and call operations with `callOperation` from `src/operations/index.js`.
3. Apply `setup/neo4jConstraintsAndIndexes.sh`'s statements with `scripts/run-from-checkout/schema.js`, then by hand the `tapestry_key` uniqueness rule, `tapestry_node_uuid`, `graph_change_at` and `graph_change_by`. Run `lifecycle seed-firmware`.
4. Make proto with `graph create-concept` and Proto One with `graph create-element`, and copy them by Cypher as Measured describes: 1,115 headers, 6,160 elements, 3,993 of them in a second concept, filler to 117,318 nodes and 135,936 links, a section lacking `description` for one concept in 23 and for the second in 31. Add a schema node to every header for shape B.
5. Wrap `graph.read` to count and time each read by the first 60 characters of its text, and follow the cursors of `graph list-misfits` with no concept at `limit` 50 and at `limit` 200, each pass run twice so the second is warm.
6. Remove the container.

The builder runs step 5 on the branch's base and on the branch, on one graph, and adds a section Measured to this ADR with, for each: the calls, the stops, the slowest call, the pass, the reads, the two read groups of Context 1 by count and time, and the heap before and after. The totals (`judged`, `misfits`, both `notJudged`, firmware's four) must be the same on both.

## Consequences

- **A pass makes fewer reads and compiles.** By Context 5's arithmetic, shape B's pass at `limit` 200 loses about 5,800 schema reads, as many field reads and as many compiles. The measured figures replace this estimate.
- **A named concept's walk reads its schema once a call,** where it read it once for each chunk, up to 40 times.
- **One call judges a concept by one schema.** A change made while a call runs waits for the next call (Decision 3).
- **`graph describe-node` is untouched.** It calls `judgePairs(read, pairs)` as before.
- **Nothing under `src/operations/rules/` changes.** The two rules share through the `read` they are handed (Decision 1).
- **`Sch.judge` and `enumeratedFieldsOf` answer from a store for one kind of `read`,** the one a call's judge made. Every other `read` gets today's behaviour.
- **One existing assertion changes on purpose:** LW24's check of `judgeChunk`'s first line.
- **The measurement can be run again** from `scripts/measure/list-misfits/`.
- **Firmware reinstall required?** No.

## Measured

On a throwaway container of the plain `neo4j:5.26` image (2 GB, heap 768 MB, page cache 384 MB, auth off, bolt on 127.0.0.1 only), on 2026-12-10, with the scripts in `scripts/measure/list-misfits/` (Decision 6) and the real `graph.read` through `callOperation`. One graph served both runs: ADR 0078's shape B, built by `setup.js` and `gen.js base`, `filler` and `allschema`, 119,344 nodes and 137,962 links, all 1,157 headers with a schema. `lifecycle seed-firmware` took 20.7 s. The base is this story's first commit, 7c0a5a298, whose code is the code before the story; the branch is bdd642606, the commit that adds the judge. Each figure below is from the warm pass, the second of two; the cold passes differ by at most 1.7 s a call. The container was removed after.

| Code | `limit` | Calls | Slowest call | Pass | Reads | Schema reads | Fields reads |
|---|---|---|---|---|---|---|---|
| base | 50 | 9 | 7.7 s | 60.4 s | 26,208 | 16,661 in 20.6 s | 9,469 in 6.2 s |
| branch | 50 | 9 | 6.8 s | 53.9 s | 21,638 | 14,376 in 18.7 s | 7,184 in 5.2 s |
| base | 200 | 3 | 21.1 s | 42.1 s | 19,059 | 10,729 in 14.2 s | 8,276 in 5.7 s |
| branch | 200 | 3 | 10.0 s | 21.1 s | 7,409 | 4,904 in 7.1 s | 2,451 in 2.2 s |

A schema read is one of `schemaOf`'s statement, from the sorting, the judging or the named concept's probe; a fields read is one of rule 10's `FIELDS`. Every pass stopped `page-full` on each call but its last, as on the base.

**The totals are the same on both,** at both limits and in both runs: `judged` 6,170, `misfits` 392, `notJudged` 22 with no JSON and none unreadable; firmware's `judged` 416, `misfits` 51, 22 with no JSON and none unreadable; `conceptsNotJudged` empty.

**At `limit` 200** the pass takes half the time. Its three calls took 19.7, 21.1 and 1.4 s on the base and 10.0, 9.6 and 1.5 s on the branch, and the reads in them 9.6, 10.5 and 0.7 s against 4.9, 4.6 and 0.8 s. The schema reads fell to 4,904, under Decision 2's bound of 5,064, and the fields reads to 2,451, under its 2,532: about one read each to sort and to judge each concept in each of the two long calls. The base's counts are within 2 % of ADR 0078's 10,863 and 8,331. This machine ran the base's pass in 42.1 s where ADR 0078 measured 31.4 s, so the times compare between the two rows here and not with ADR 0078's.

**At `limit` 50** the saving is a tenth: 60.4 s to 53.9 s, 16,661 schema reads to 14,376. Each call stops `page-full` after one or two chunks, so most concepts meet a call's judge once anyway, and each call sorts the concepts it meets again. A judge for a call can't save what is read across calls (Decision 5).

**The heap,** read after a collection before and after each pass, was 26 to 27 MB on both. A judge is dropped with its call's answer, so nothing it held is left after a pass. The heap inside a call, while the judge holds its compiled schemas, was not measured: `measure.js` reads the heap only between passes. It is bounded all the same. A call's judge holds one compiled schema and one list of fields for each usable concept the call judges, so at most one of each for every concept header in the graph, 1,157 here, and the sorting's judge already held one compiled schema for each of those before this story (Decision 4). The judge at most doubles what a call keeps, and it keeps it for at most 20 seconds and one chunk.

**The base's slowest call,** 21.1 s at `limit` 200, ran past the 20-second bound and still stopped `page-full`: the bound is looked at between reads, so a call can pass it by one chunk's work (ADR 0078, The bounds).

## Out of scope

- One judge for the sorting and the judging (open question 2).
- A cache between calls.
- A bound on pairs or on concepts in a call (ADR 0078, open question 5).
- The named concept's check of its schema before the walk (`list-misfits.js:209`), which reads the schema once more a call.
- Sharing rule 10's read of the owner's point of view.
- `graph describe-node`, `docs/GRAPH_RULES.md`, the declaration's words, the answer's shape.

## Open questions

1. **A third argument for `violations`.** It would carry the judge across the rules by name and let the store in `_schemas.js` go. For the rules' owner.
2. **One judge for sorting and judging.** It halves the schema reads and compiles that remain, and changes what LW29 holds. For the owner of ADR 0078, with this ADR's Measured in hand. Until then: two judges, and LW29 as it is.
3. **A `no-json` node of a concept unsorted in its chunk.** Older than this story; the base's code answers the same (review 91, finding 2). When a schema stops compiling inside a call, a node with no JSON whose only usable concept is that one is counted in `notJudged.noJson` and named in the chunk where the concept is unsorted, since `judgePairs` answers `no-json` before rule 7 runs and `fold` counts it. In a later chunk the concept is no longer usable, so the same node is passed over. One chunk and many chunks then give different counts. A fix changes an answer, so it is a story of its own: after the `unsort` loop, treat the entries of a concept no longer usable as `no-schema` before `fold`.

## Implementation notes

- **`src/operations/catalog/graph/_schemas.js`:**
  - `sharing(read)` and `sharedOf(r)`, with a module-private `WeakMap` from the function `sharing` answers to its store, `{ judge, fields }`. The store's judge is today's judge, made over the plain `read`; `fields` is a `Map` from a concept's key to the promise of its fields.
  - `judge(r)` answers `sharedOf(r).judge` when there is one. Today's body moves to a function of its own, which both paths call.
  - `findingsOf` is unchanged.
- **`src/operations/catalog/graph/_enumerations.js`:** `enumeratedFieldsOf(r, concept)` answers from `X.sharedOf(r).fields` when there is a store, keeping the promise and dropping it when it rejects; otherwise today's read. Today's body moves to a function of its own.
- **`src/operations/catalog/graph/_misfits.js`:**
  - `callJudge(read)`: calls `Sch.sharing(read)` once and answers `{ judgePairs(pairs) }`. Exported, and named in the header's list.
  - Today's body of `judgePairs` becomes the judge's method. It reads the nodes' JSON with the plain `read` and passes the shared one to its two `findingsOf` calls.
  - `judgePairs(read, pairs)` keeps its first line and becomes `callJudge(read).judgePairs(pairs)`.
  - `judgeChunk(judge, concept, rows)` calls `judge.judgePairs(...)`.
  - `walk` makes one `callJudge(read)` before its loop.
- **`src/operations/catalog/graph/_allMisfits.js`:** one `W.callJudge(read)` beside the sorting judge, which stays `Sch.judge(read)` over the plain `read`, and `:191` calls the new judge's `judgePairs(pairs)`. The header says each concept is read at most twice a call.
- **`test/operations/graph/list-misfits-whole-graph.test.js`:** LW24's second assertion on `_misfits.js` asks for `async function judgeChunk(judge, concept, rows)`.
- **`scripts/measure/list-misfits/`:** the measurement's scripts and a README (Decision 6).
- **Tests are in the test plan.** A new suite, `test/operations/graph/one-judge-a-call.test.js`.
- **Not touched:** everything under `src/operations/rules/`, `describe-node.js`, `list-misfits.js`, `_walk.js`, `src/operations/brain-rules/`, `docs/`, `firmware/`.
