# Story 140: `graph batch` makes a concept and puts it under another

**Status:** Draft: built on a local branch, and none of its gates approved yet
**Created:** 2026-12-31
**Type:** Feature
**Asked for by:** the maintainer of the operations, after a request from the people building brains with them (2026-12-31)
**Builds on:** `graph-operations-first-slice` #79 (graph batch), #16 (create-concept), #28 (link-set), #132 (a new concept's property tree)

## Background

A concept takes two calls today: `graph create-concept`, then `graph link-set` to put it under a broader one. Neither can be a step of `graph batch`. In a recent build a large share of all the calls were these two, one concept at a time. Each call has a cost that doesn't depend on what it writes: the check wire reads the graph before and after it, and an agent sends its whole context again.

ADR 0079 didn't rule these steps out. Its Decision 5 says the batch's references were made so that "a kind added later, one that makes a set or a concept, needs no change here".

## User-facing description

As an agent building a graph, I want to make several concepts and put each in its place in one call, so that a build takes fewer calls and either all of a group lands or none does.

## Acceptance criteria

- [ ] **AC1: Make and place in one call.** Given a batch with a `create-concept` step labelled `car` and a later `link-set` step whose `set` is `{ "ref": "car" }`, when the owner or an admin sends it, then the concept is made as its own call makes it and is under the parent named. The parent may be a concept made earlier in the batch, or one already there, named by its header's key or its superset's. A `create-element` step may take the same label as its `concept`.
- [ ] **AC2: All or nothing.** Given any step is refused, then nothing of the batch is kept, and the refusal is the one the step's own call gives, with `step`.
- [ ] **AC3: Safe to repeat.** Given the same batch is sent again, then each step answers `already-exists` or `already-linked`, the labels name the same nodes, and nothing changes.
- [ ] **AC4: A short answer.** Given a `create-concept` step, then its answer holds what a builder needs next (the outcome, the header, the superset, the names, what differs, the close concepts, and what is behind in the Tapestry LMDB), each where the single call has it. Its change entry is in `graph history`.
- [ ] **AC5: The stored JSON is in line.** Given a batch made several concepts, then the Tapestry LMDB agrees with the graph for every node made, and a node that several steps owe is built once. When it can't be, each step that owed it says so.
- [ ] **AC6: It says so.** The operation's words, the operations catalog and the CLI skill name the two steps, how a label is used, and about how many concepts to make in one call.
- [ ] **AC7: Nothing else changes.** The other step kinds, and `create-concept` and `link-set` called alone, answer as they did, but for a concept header given to `link-set` or `unlink-set`, which now stands for its superset.
- [ ] **AC8: Stop at a taken name, when asked** (added 2027-01-01, after a review by the people who would use it). Given a `create-concept` call or step with `ifExists` at `refuse`, when the name is one it would answer `already-exists` for, then it is refused `concept-exists`, naming the concept there, and a batch keeps nothing. Left out, it answers as before.
- [ ] **AC9: See it first** (added 2027-01-01). Given a batch with `dryRun`, then each step answers what it would do, close names included, and nothing is written. A step that would be refused refuses the dry run.
- [ ] **AC10: A refusal says what was kept** (added 2027-01-01). Given a step is refused, then the words say that no step of the batch was kept.

## Out of scope

- `create-set` as a step, and a concept header as `create-set`'s `parent`: the owner settled that one on 2026-11-16 (story 27, open question 3).
- A lighter concept, with fewer than eleven nodes.
- The wording of any assistant kit kept outside this repo.

## Linked artifacts
- ADR: engineering-team/decisions/graph-operations-first-slice/0140-a-batch-makes-and-places-a-concept.md
- Test plan: engineering-team/stories/graph-operations-first-slice/140-a-batch-makes-and-places-a-concept.test-plan.md
