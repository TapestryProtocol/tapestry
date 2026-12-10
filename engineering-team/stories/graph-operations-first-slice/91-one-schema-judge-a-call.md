# Story 91: one schema judge for each call of `graph list-misfits`

**Status:** Draft
**Created:** 2026-12-10
**Type:** Performance

## Background

`graph list-misfits` walks nodes a chunk at a time, up to 500 a read, and judges each chunk with `judgePairs` (`_misfits.js:73`). Each `judgePairs` call runs two rules, and each rule makes what it needs inside the call: `element-fits-schema` a judge that reads and compiles each concept's schema (`element-fits-schema.js:63`), `enumerated-value-allowed` each concept's enumerated fields (`enumerated-value-allowed.js:38`). Both are gone when the chunk is done. So a concept's schema is read and compiled again for every chunk that holds one of its nodes.

Keys are random, so a concept's nodes are spread over the whole walk. ADR 0078 measured what that costs on a graph the size of the largest hosted instance with a schema on every concept: a pass with no concept at `limit` 200 took 31.4 s in three calls, and 13.1 s of it went to 10,863 reads of a concept's schema and 8,331 reads of a concept's enumerated fields. The graph holds 1,157 concept headers. ADR 0078's open question 2 left the mend to a later story.

## User-facing description

As an agent or the owner, I want a pass of `graph list-misfits` over a large graph to read each concept's schema once in a call and not once for each chunk, so that a pass takes less time and gives the answers it gives today.

## Acceptance criteria

- [ ] **AC1: With no concept, one judge for a call's pairs.** A call judges every chunk with one judge. For each concept it judges, it reads the schema once and compiles it once for the judging, and reads the concept's enumerated fields once, however many chunks hold the concept's nodes. The walk's sorting of concepts keeps its own read, so a usable concept's schema is read at most twice a call.
- [ ] **AC2: With a concept, the same.** A call that names a concept reads that concept's schema once and its enumerated fields once for the judging, however many chunks it walks.
- [ ] **AC3: Never across calls.** Each call makes its own judge and drops it with its answer. A second call reads each schema again, and a schema changed between two calls is judged as changed by the second. Two `judgePairs(read, pairs)` calls with one `read` share nothing.
- [ ] **AC4: Every answer as today.** Both walks answer the same pages, counts, stops and cursors whether a pass is one chunk or many. `test/operations/graph/list-misfits.test.js`, `test/operations/graph/list-misfits-whole-graph.test.js` and the describe-node suites pass, with one assertion changed on purpose: LW24's check of `judgeChunk`'s first line (ADR 0091 Decision 1). LW29 passes as it is.
- [ ] **AC5: A change while a call runs.** A call judges every pair of a concept by the schema and the fields it read at the concept's first pair. A schema that is gone or broken at that read gives `no-schema`, handled as today: with no concept the concept is dropped for the rest of the call, and a named concept's call is refused. A read that throws is not kept.
- [ ] **AC6: `graph describe-node` is untouched.** It calls `judgePairs(read, pairs)` and makes the reads it makes today.
- [ ] **AC7: The rules are untouched, and answer as today to every other caller.** Nothing under `src/operations/rules/` changes. The two rules share through the `read` the call's judge hands them: `Sch.judge` and `enumeratedFieldsOf` answer from the judge's store for that `read`, and for every other `read` they read and answer as before. Only `callJudge` makes such a `read`, and it never leaves the judge.
- [ ] **AC8: The bounds stay.** `WALK`'s 500 nodes a read, 20,000 nodes and 20 seconds a call are looked at as today. No new bound and no new input.
- [ ] **AC9: The saving is measured.** ADR 0091 gains a section Measured: the same pass on the branch's base and on the branch, on one synthetic graph at least the largest hosted instance's size, on a throwaway `neo4j:5.26` container, with the reads of a concept's schema and of its fields by count and time, the slowest call, the pass, and the heap. The totals are the same on both. No hosted instance is used and none is named. The measurement's scripts are committed under `scripts/measure/list-misfits/` with a short README, with no absolute path and no name in them.
- [ ] **AC10: A read still.** The operation opens no write transaction, writes nothing and signs nothing. Its declaration, its words and the shape of its answer don't change.

## Out of scope

- A third argument for a rule's `violations`, which would need a change under `src/operations/rules/` (ADR 0091, open question 1).
- One judge shared by the sorting and the judging, which would change what LW29 holds (ADR 0091, open question 2).
- Any cache that outlives a call.
- A bound on the pairs or the concepts of a call.
- The named concept's check of its schema before the walk, one more schema read a call.
- `graph describe-node`'s reads.
- The declaration, the catalog's row, `docs/GRAPH_RULES.md`, firmware.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0091-one-schema-judge-a-call.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/91-one-schema-judge-a-call.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md` (Measured, open question 2); ADR `engineering-team/decisions/graph-operations-first-slice/0077-describe-node-judges-each-concept-as-list-misfits-does.md`
