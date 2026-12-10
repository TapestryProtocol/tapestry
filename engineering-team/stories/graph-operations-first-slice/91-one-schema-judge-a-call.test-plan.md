# Test Plan: Story 91, one schema judge for each call of `graph list-misfits`

**Story:** `engineering-team/stories/graph-operations-first-slice/91-one-schema-judge-a-call.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0091-one-schema-judge-a-call.md`
**Date:** 2026-12-10

Stack-free, in one new suite found by `test/operations.test.js`: `test/operations/graph/one-judge-a-call.test.js`. It also runs alone with `node`. The existing suites keep holding the answers: `list-misfits.test.js` a named concept, `list-misfits-whole-graph.test.js` the walk with no concept, `describe-node-fits.test.js` a node's concepts.

## How the reads are counted

Each test runs in a child process, as LW8's does (`list-misfits-whole-graph.test.js:433` to `:455`). The child wraps `G.readerOver(G.readState(file))` from `test/helpers/graphFake.js` in a `read` that keeps each statement's text and parameters before passing it on. Three kinds of read are counted:

- **a schema read:** the text holds `(js:JSONSchema)` and `jt.value AS json` (`_schemas.js:100` to `:105`), counted by `params.key`, and marked by where it falls in its chunk: a judging read comes after the chunk's JSON read and before rule 10's first fields read, a sorting read after the chunk's page read, and `unsort`'s after the fields reads (review 91, finding 5: no stack trace is read);
- **a fields read:** the text starts as `_enumerations.js`'s `FIELDS` does (`_enumerations.js:147`), counted by `params.concept`;
- **a JSON read:** the text starts `UNWIND $keys AS key` and holds `n.tapestryOwnSections AS own`, one for each chunk, as LW8 counts it.

Compiles are counted by replacing `Sch.judge` with a function that calls the real one and counts the distinct judges it answers, as LW8 replaces it; the rule requires `_schemas.js` when it runs, so it sees the replacement. With a shared `read` the rule still calls `Sch.judge` once a chunk and gets the one judge back.

Chunks are made small with the walks' own `bounds` option, `{ read: 2, items: 20000, ms: 1e9 }`, so a concept with five elements is judged in three chunks.

## The graphs

- **SEED:** `test/helpers/wholeMisfitsGraph.js`'s, with firmware's nodes added in the child, as LW8's run has it. Gadget and beagle are usable, scroll has no schema node, broken's schema doesn't compile.
- **ENUM:** `test/helpers/enumerationGraph.js`'s linked seed, where bot has enumerated fields and more than two elements.
- **CHANGE:** SEED, with a `read` that changes the state when it is asked for a chosen read, as LW29's run does (`list-misfits-whole-graph.test.js:583` to `:589`).

## Tests

Each line says what the test holds and what it does on the code as it is today.

| Criterion | Test |
|---|---|
| AC1 | **OJ1** `walkAll` over SEED with two nodes a read: every usable concept has two schema reads in the call, one from the sorting and one from the judging; scroll and broken have one, the sorting's. **Fails today:** gadget has one for the sorting and one more for each chunk that holds a gadget node. |
| AC1 | **OJ2** `walkAll` over ENUM with two nodes a read: each usable concept has one fields read in the call. **Fails today:** one for each chunk that holds one of its nodes. |
| AC1 | **OJ3** in one `walkAll` call of many chunks, `Sch.judge` answers two distinct judges: the sorting's, and one for every chunk's judging. **Fails today:** the sorting's, and a new one for each chunk. |
| AC2 | **OJ4** `walk` over SEED for gadget with two nodes a read: one schema read for gadget in the call, and one judge answered by `Sch.judge`. Over ENUM for bot: one fields read. **Fails today:** one of each for every chunk. |
| AC3 | **OJ5** two `walkAll` calls one after the other, the second from the first's `next`: each call makes its own schema reads, so a concept judged in both has reads in both. Then gadget's schema is given a new required field between two whole passes: the second pass names the gadget elements that lack it, and the first didn't. The same for `walk`. **Passes today.** It fails on a judge kept at module level or on `read` (mutations 3 and 4). |
| AC3 | **OJ6** `judgePairs(read, pairs)` called twice with one `read` function and the same pairs: each call reads gadget's schema once and its fields once. The same when the `read` passed is one `Sch.sharing` made. **Passes today** for a plain `read`. It fails on a store that `judgePairs` takes from its argument, or one kept between calls (mutations 4 and 16). |
| AC4 | **OJ7** both walks over SEED and over ENUM, as one chunk (`read: 500`) and as chunks of two: the pages, the counts, the stops and `next` are equal, entry for entry. Then with `limit` 1, following `next`: the nodes named are the one-chunk pass's, each once. **Passes today.** It guards the judge against carrying a finding or an outcome from one chunk into another (mutations 5, 6 and 9). |
| AC4 | **OJ8** for every pair the one-chunk pass judged, `judgePairs(read, [pair])` alone gives the outcome and findings the walk gave it. **Passes today.** It fails when a shared judge answers one concept's schema for another (mutation 7). |
| AC5 | **OJ9** CHANGE, `walk` for gadget with two nodes a read, gadget's schema given a new required field at the second JSON read: the whole call judges by the first schema, so the elements of the later chunks that lack the new field aren't named, and the next call names them. The same with the schema made one that doesn't compile at the second JSON read: the call answers, and the next call is refused `no-schema` by the walk. **Fails today:** the later chunks are judged by the new schema, and the broken schema throws `no-schema` in the middle of the call. |
| AC5 | **OJ10** CHANGE, `walkAll` with two nodes a read, gadget's schema made one that doesn't compile at the first JSON read: the answers are LW29's, and after that chunk the call makes no more schema reads for gadget than `unsort`'s one. It makes no comparison with one chunk: a `no-json` node of a concept unsorted in its chunk is counted in one chunk and passed over in many, on the base's code too (ADR 0091, open question 3). **Passes today.** It guards the dropping of a `no-schema` concept once the judge is shared (mutation 8). |
| AC5 | **OJ11** `callJudge(read)` with a `read` that throws on the first schema read and answers after: the first `judgePairs` rejects with that error, and the second, on the same judge, judges. The same for a throw on the first fields read. **Fails today:** `callJudge` doesn't exist. |
| AC6 | **OJ12** `graph describe-node` on SEED's node in two concepts: one schema read and one fields read for each listed concept in the call, and the same again in a second call. **Passes today.** With the describe-node suites it guards AC6. |
| AC7 | **OJ13** `Sch.judge(r)` over a plain `read` answers a new judge each time. Over `s = Sch.sharing(read)` it answers one judge however often it is asked, and `Sch.sharing(read)` called again answers a function with a judge of its own. `s` reads what `read` reads, for any statement. **Fails today:** `sharing` doesn't exist. |
| AC7 | **OJ14** `enumeratedFieldsOf(r, concept)` over a plain `read` reads each time. Over a shared one it reads once for each concept and answers equal fields after. `element-fits-schema`'s and `enumerated-value-allowed`'s `violations(items, s)`, run twice, give the findings `violations(items, read)` gives, word for word, with one schema read and one fields read in all. **Fails today:** `sharing` doesn't exist. |
| AC7 | **OJ15** no file under `src/operations/rules/` names `sharing` or `sharedOf`; each rule's `violations` takes two arguments; under `src/`, only `_misfits.js` calls `sharing(`, and only `_schemas.js` and `_enumerations.js` call `sharedOf(` (review 91, finding 1, in place of a diff against a pinned commit). The rules' own suites, `rules check`'s and the write suites run as they are. |
| AC8 | **OJ16** both walks with a moved clock and with `items: 3` stop `time-limit` and `item-limit` after the same node as today. The existing LM and LW16 runs hold this; OJ16 adds only that the judge is made once in a call that stops early and carries on. **Fails today** on the judge count, as OJ3 does. |
| AC5 | **OJ17** ENUM, bot's walk with two nodes a read, every `ENUMERATES` removed at the second JSON read: the call answers as the unchanged pass does, rule 10's findings and all, and the next call finds no value for those fields (review 91, finding 3). |
| AC5 | **OJ18** gadget's walk carried on from just before Firmware No Json, so its chunk's first row has no JSON, gadget's schema broken: refused `no-schema` (review 91, finding 4; kills `judgeChunk` looking at its first row only). |
| AC4 | **LW24, changed on purpose:** its second assertion on `_misfits.js` asks for `async function judgePairs(read, pairs)` and `async function judgeChunk(judge, concept, rows)`. Every other assertion of the two list-misfits suites and the describe-node suites is run as it is. |
| AC9 | Not a test. ADR 0091's section Measured is filled as its Decision 6 says, and the review reads it against ADR 0078's. |
| AC10 | The existing LW23 and the named suite's read checks, as they are. |

## Mutation targets for the review

Each line is one mutation, with the test expected to fail. Line numbers come with the build.

1. `walk` makes its judge inside the loop: OJ4.
2. `walkAll` makes its judge inside the loop: OJ1, OJ3.
3. The judge kept at module level in `_misfits.js`: OJ5.
4. `callJudge` takes a store from the `read` it is given, in place of making one: OJ6.
5. The judge keeps the items or the findings of a chunk: OJ7.
6. The fields memory keyed on nothing, so every concept gets the first concept's fields: OJ7 over ENUM, OJ8.
7. The schema judge asked with the wrong concept: OJ8.
8. `walkAll` keeps a `no-schema` concept's pairs for later chunks: OJ10, LW29.
9. The judge keeps each node's JSON between chunks: OJ7 with `limit` 1 (a node judged again by the next call is read again), LW8's JSON read count.
10. A failed schema read kept: OJ11.
11. A failed fields read kept: OJ11.
12. `callJudge` passes the plain `read` to `findingsOf`: OJ1, OJ2, OJ4.
13. `Sch.judge` ignores the store: OJ1, OJ13.
14. `enumeratedFieldsOf` ignores the store: OJ2, OJ14.
15. `Sch.sharing` files one store for every function it makes, or files it on the plain `read`: OJ13, OJ5.
16. `judgePairs(read, pairs)` reuses a judge from the last call: OJ6.
17. The sorting judge handed to `callJudge` as its schema judge (one judge for both): LW29, OJ1's count of two.
18. `describe-node.js` given a judge kept between calls: OJ12.
19. The function `sharing` answers drops its parameters, or reads through a different `read`: OJ13, OJ7.
20. The fields store keeps a promise that rejected: OJ11.

## Not covered here

The time a pass takes. ADR 0091's section Measured holds it, from a throwaway `neo4j:5.26` container. The size of a compiled schema in memory is reported there too, since the fake compiles the same schemas and holds no graph of that size.
