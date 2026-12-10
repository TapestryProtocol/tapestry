# Story 78: `graph list-misfits` over the whole graph

**Status:** Draft
**Created:** 2026-12-10
**Type:** Feature

## Background

ADR 0072, Question 4, answered that a node that is an instance of two concepts must fit each concept's schema, each concept judging its own section of the node's JSON. A misfit is reported, and no link is refused for one. Its open question 3 asked where that is checked over the whole graph. The epic's spec answered it: `graph list-misfits` judges every concept when no concept is named. It is an operation, it reads what `list-misfits` reads today, and it touches no rule.

Today `graph list-misfits` needs `concept` (`list-misfits.js:42`). It judges that concept's elements by two rules, `element-fits-schema` and `enumerated-value-allowed`, in their write forms, and pages them in tapestryKey order under `WALK`'s bounds (`_rules.js:104`): 500 a read, 20,000 items and 20 seconds a call. ADR dlist-watchlist/0003 is its design.

Two things can't be seen with it:

- **A node linked under a second concept.** After `graph link-set` puts `pet dog`'s superset under `pet`'s, each `pet dog` instance is an instance of `pet` and has no `pet` section. An agent finds that only if it runs `list-misfits` on `pet`. Nothing tells it which concepts to run.
- **Firmware's own nodes.** A check of a fresh install of firmware 1.0.0 found 247 pairs of a firmware element and a concept whose schema it fails: 132 under `graph`, 44 under `validation tool`, 44 under `core nodes graph`, 22 under `relationship`, 3 under `concept graph` and 2 under `json schema`. Counting nodes, this read finds 51 of firmware's own failing a concept and 22 with no JSON (ADR 0078 Measured). Until they are diagnosed they will show in any read over the whole graph. A person's five misfits must not sit among them.

Story 77 adds `fits` to `graph describe-node`. For that it gives `_misfits.js` a function, `judgePairs(read, pairs)`, that judges a list of (node, concept) pairs and reads each node's JSON once. This story's walk calls it.

## User-facing description

As an agent or the owner, I want one read that names every node that doesn't fit a concept that reaches it, with firmware's own nodes counted and listed apart, so that after a link I can find and mend each node that lacks a section, without knowing which concepts to ask about.

## Acceptance criteria

- [ ] **AC1: With no concept, every concept is judged.** `GET /api/tapestry/graph/list-misfits` with no `concept` answers the ten fields it answers today, with `concept: null`, and four more: `firmware`, `concepts`, `conceptsNotJudged` and `conceptsNotJudgedMore`. It walks every keyed node that some concept header's class thread reaches (a header labelled `ConceptHeader` or `ListHeader`), each node once, in tapestryKey order, those the point of view keeps. `kept` and `leftOut` count those nodes across the whole graph.
- [ ] **AC2: Each node against every concept that reaches it.** A node is judged against each concept whose class thread reaches it and whose schema can be judged against, by `element-fits-schema` and `enumerated-value-allowed` in their write forms, with its JSON read once. A node that fails at least one is named once. It has list-elements' five facts, `keptIn`, `outcome: misfit`, its `findings` (each naming its concept, in tolerate's words and shape) and `concepts`: each concept that reaches it, by key and name, with `fits`, `misfit` or `no-schema`. On an instance where `pet dog`'s superset is linked under `pet`'s by `graph link-set`, one call names each `pet dog` instance that has no `pet` section, with `pet` a misfit and `pet dog` fitting. An instance given its `pet` section by `graph add-to-concept` is no longer named.
- [ ] **AC3: Firmware's own nodes apart.** A node is firmware's own when its address is a firmware concept's or one of the nodes the active firmware installs (`K.isFirmware` or `K.isFirmwareNode`, as `graph describe-node` marks one). Those nodes are counted and listed under `firmware`: `judged`, `misfits`, `notJudged`, `elements` and `problem`. The top-level `judged`, `misfits`, `notJudged` and `elements` hold every other node. No firmware node is in the top-level list, and no other node is under `firmware`. Firmware's own nodes are those its install definition lists and its concepts' headers; the nodes it installs for the links between its sets aren't among them yet (ADR 0078 open question 6), so they come in the top-level list, and the description says so. When firmware's own nodes can't be told apart (no assistant key, or a firmware folder that can't be read), `firmware.problem` says why, and what each cause leaves in the top-level list.
- [ ] **AC4: A concept that can't be judged against refuses nothing.** A concept with no JSON schema node is judged against nothing, and a node reached only by such concepts is not named. `concepts` counts the concept headers and how many have one JSON schema node. A concept whose schema is there and can't be used (two schema nodes, JSON that can't be read or isn't an object, a schema that doesn't compile) is named in `conceptsNotJudged` with why, at most 50 a call, with `conceptsNotJudgedMore` when more were met. The call never answers `no-schema`.
- [ ] **AC5: What can't be judged is named apart.** A node with no json tag and no section kept beside it (`no-json`), or JSON that can't be read (`unreadable-json`), is named with its `problem` and no findings, and counted in `notJudged`, never as a misfit. It is named only when at least one concept that can be judged against reaches it.
- [ ] **AC6: Paged as today, one walk and one cursor for both lists.** `limit` is the size of each list. The call stops `page-full` when the next node it names has no room in its own list, `item-limit` after 20,000 nodes, and `time-limit` after 20 seconds, looked at between reads. Both sets of counts run from the first page to the end of this one and are the totals on the last, whose `stopped` and `cursor` are null. Following the cursors names every misfit once. A cursor from a call with a concept is refused `invalid-cursor` by a call without one, and the other way round, as is a cursor from another point of view.
- [ ] **AC7: The point of view.** The owner's by default, or everyone's with `pov=everyone`, applied to the nodes walked. It picks nodes, never concepts: every concept whose thread reaches a kept node judges it, whoever wrote the concept's header, and the description says so. A value an enumerated field holds is judged from the owner's point of view whatever `pov` is.
- [ ] **AC8: A named concept answers as today.** With `concept`, every answer and refusal is byte for byte what it is today, and has none of the four new fields. `test/operations/graph/list-misfits.test.js` passes, apart from four assertions this story changes on purpose: the summary and the two mentions of the task that was to check the whole graph (LM20, LM21), that `concept` is required (LM20), and that a call with no concept is refused `missing-input` (LM14).
- [ ] **AC9: The words reach agents.** The summary and the description say what the read does with and without a concept, what `firmware`, `concepts` and `conceptsNotJudged` hold, how `limit` applies to two lists, and that a cursor works only in the mode that made it. The description's last paragraph no longer defers the whole graph to another task. The declaration, the catalog's row and /docs name no task id and no person. The declared result validates every answer of both modes.
- [ ] **AC10: A read.** For the owner and admins. It opens no write transaction, writes nothing, records no change entry and signs nothing. The internal command and /docs come from the declaration, and the external CLI needs no change.
- [ ] **AC11: Its time is measured.** ADR 0078's section Measured holds what one full pass costs on a throwaway Neo4j 5.26 with firmware v1.0.0 installed and a synthetic graph at least the size of the largest hosted instance. No hosted instance is used.
- [ ] **AC12: What doesn't change.** `judgeChunk` and `judgePairs` in `_misfits.js` are used as story 77 leaves them. The one change to `_misfits.js` on this branch, a comment in `judgePairs`, is story 77's own commit, taken so both branches hold the same file. Nothing changes under `src/operations/rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Out of scope

- A `scan` for either rule under `src/operations/rules/`, and an entry in `rules check-brain`.
- Diagnosing or mending firmware's own misfits. This read shows them.
- A write that gives a section to many nodes at once. Each misfit is mended by one `graph add-to-concept` or `graph update-node` call.
- An input that leaves firmware's nodes counted and unlisted (ADR 0078, open question 1).
- The skill's text. The skill's own story says when an agent runs this read.
- The Check fields of rules 7 and 10 in `docs/GRAPH_RULES.md`, which still say this read judges one concept's elements (ADR 0078, open question 3).
- Judging from the derived cache.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/78-list-misfits-over-the-whole-graph.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md` (Question 4, open question 3); ADR `engineering-team/decisions/dlist-watchlist/0003-list-misfits-judges-a-concepts-elements-now.md`
