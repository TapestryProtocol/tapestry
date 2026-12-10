# Story 77: `graph describe-node` says whether the node fits each of its concepts

**Status:** In Progress
**Created:** 2026-12-10
**Type:** Feature

## Background

ADR 0072, Question 4, accepted as written: a node that is an instance of two concepts must fit each concept's schema, each schema judging its own section of the node's JSON. A misfit is reported, and no link is refused for one. Its section "Where the answers are written" names this story: each entry of `graph describe-node`'s `concepts` says whether the node's JSON fits that concept.

Today `describe-node` lists the concepts whose class thread reaches a node (`_walk.js`'s `conceptsOf`), each by key and name, with no verdict. An agent that links `pet dog`'s superset under `pet`'s has no way to see, from the node, that each `pet dog` instance now lacks its `pet` section. It has to run `graph list-misfits` on each concept the node is in and look for the node in each list.

`graph list-misfits` already judges a concept's elements now (story dlist-watchlist #3, ADR dlist-watchlist/0003). `_misfits.js`'s `judgeChunk` reads each node's JSON as the element writes read it (`nodesWithJson`, `jsonFrom`), never the derived cache, and runs rule 7 (`element-fits-schema`, in its write form) and rule 10 (`enumerated-value-allowed`) over it. It judges one concept at a time and isn't exported.

## User-facing description

As an agent or the owner, I want `graph describe-node` to say, for each concept a node is in, whether its JSON fits that concept and, when it doesn't, what is wrong, so that I see a missing section after a link without a list read for each concept.

## Acceptance criteria

- [ ] **AC1: A verdict for each concept.** Each entry of `concepts` gains `fits`, `problems`, `problemsMore` and `problem`. `fits` is `true` when the node's JSON fits the concept, `false` when it doesn't, and `null` when it can't be judged. `problems`, for `false`, holds the first five problems, each `{ path, message }` as the element writes' `concepts` entries name them (the field and what is wrong), rule 7's first, then rule 10's. `problemsMore` counts the problems past those five. `problem` says why `fits` is null, and is null otherwise.
- [ ] **AC2: Two concepts, one link.** On an instance with concepts `pet` and `pet dog`, an element of `pet dog` and `pet dog`'s superset linked under `pet`'s by `graph link-set`: `describe-node` on the element answers `fits: false` for `pet`, with a problem naming its missing `pet` section, and `fits: true` for `pet dog`.
- [ ] **AC3: It agrees with `graph list-misfits`.** For each node `list-misfits` names, or passes over as fitting, from the owner's point of view, `describe-node` gives the same verdict for that concept, and the same problems in the same order. For the node of AC2, `list-misfits` on `pet` names it, and on `pet dog` doesn't. A misfit by rule 10 (a value an enumerated field doesn't allow) is `fits: false` in both. A node `list-misfits` names `no-json` or `unreadable-json` has `fits: null` for every concept, with that outcome's words in `problem`.
- [ ] **AC4: One judge.** `describe-node` and `list-misfits` call the same function in `_misfits.js` to judge a node. Neither reads a node's JSON for judging, or runs rule 7 or rule 10, any other way.
- [ ] **AC5: No schema to judge by.** A concept whose schema is missing, can't be read or doesn't compile has `fits: null`, with rule 7's no-schema words in `problem`. The rest of the answer is given, and the read refuses nothing new. `list-misfits` still refuses `no-schema` for that concept, in the same words.
- [ ] **AC6: Unchanged otherwise.** `concepts` keeps its order, its cap of 50 and `conceptsMore`; only the concepts listed are judged. The rest of `describe-node`'s answer is as before. `list-misfits` answers exactly as before. The description and the declared result say what `fits` judges, by which rules and from which JSON, and that `graph list-misfits` lists a concept's misfits in full.

## Concepts touched

None of firmware's. The tests make `pet` and `pet dog` on the test graph.

## Out of scope

- A report in `problems` for a node that doesn't fit a concept. `concepts[].fits` carries it.
- Any write. Giving a node the section it lacks stays `graph add-to-concept`'s.
- Judging the derived cache (`tapestryJson`), which is rule 7's check form and `rules check`'s.
- `graph list-misfits` over the whole graph (story 78), and `graph link-set`'s answer (story 76).

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0077-describe-node-judges-each-concept-as-list-misfits-does.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/77-describe-node-says-whether-a-node-fits.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/77-describe-node-says-whether-a-node-fits.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md`, Question 4
