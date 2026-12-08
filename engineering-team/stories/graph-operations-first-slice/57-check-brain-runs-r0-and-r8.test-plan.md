# Test Plan: Story 57 — `rules check-brain` runs the firmware's rules, R0 and R8 first

**Story:** `engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0057-check-brain-runs-r0-and-r8.md`
**Date:** 2026-12-08

Stack-free. `check-brain.test.js` calls the operation in this process through `callOperation`, with `src/operations/graph.js`'s read replaced by `test/helpers/cypherEngine.js` over a graph built in the test. `SHOW CONSTRAINTS`, which the engine doesn't run, answers rows the test gives. The toy graphs restate the firmware engine's cases: a graph with no node breaks R0; R8 holds when π is an element of a set on ρ's class thread, at any depth, and breaks otherwise.

| Criterion | Tests |
|---|---|
| AC1 | **CB1** 15 rules, frozen, in order, with ids, names and sentences; R0 and R8 alone have a rule |
| AC2 | **CB2** the answer's fields over the whole graph, and the walk is given the list's order. **CB11** pages of 2 give one call's findings, in its order, with the totals on the last page; the scan read 1, 2 or 9 at a time, and a walk stopped at 3 items and carried on, give the same; the cursor's fingerprint is pinned; the same rules named in another order carry on |
| AC3 | **CB2** the 13 others `not-built`, in order, and `complete` false. **CB10** a named list: built rules left out are `not-asked`, unbuilt ones `not-built` |
| AC4 | **CB3** a clean graph: nothing found, two items judged. **CB4** three nodes with a missing, empty and `'{}'` key, by element id in rising order, with ids of the second form; nodes whose ids' text doesn't rise in the order they were made; an empty graph gives `no-node`. **CB5** no rule; rules on another label, property, type or on relationships; the same rule under another name, under the type name `NODE_PROPERTY_UNIQUENESS`, and as a `NODE_KEY`. **CB16** R0's scan alone refuses an element id whose text encodes more than `:` |
| AC5 | **CB6** π under ρ's superset, and under a set below it. **CB7** π missing, loose, under another concept, ρ's concept missing, a node at ρ's address that isn't a `ConceptHeader`, and a first hop to a node that isn't a `Superset`. **CB8** no assistant key: `cannot-run`, and R0 still runs. **CB17** the json tag held in the LMDB store, as an object or as text; a store that throws leaves π `json-unreadable` unless another element names it. **CB18** ρ is looked up where `_concepts.js`'s `firmwareUuid` says it is. **CB19** π 12 sets below ρ's superset holds; 13 sets below is `not-an-instance` |
| AC6 | **CB9** a concept header's key and an element's key as the scope. **CB16** each scan alone throws over a scope that isn't the graph |
| AC7 | **CB10** `r12` and an old rule's name are refused `unknown-rule`. **CB11** a cursor for another rules list, text that isn't a cursor, a `rules check` cursor, and a place changed by hand (a rule not running, no rule, a count below 0, `notJudged` as text) are refused |
| AC8 | **CB12** the walk keeps a given order, and with none sorts as before. **CB13** `loadRules()` reads its own folder alone, `SEED_RULES` and `rules check`'s rules are as they were, and `rules check` doesn't know `r0`. The rules suites (`check.test.js`, `check-by-rule.test.js`, `check-not-run.test.js`, `list-rules.test.js`, `repair.test.js`, `rules-agent-through-cli.test.js`) pass unchanged |
| AC9 | **CB15** the declaration, the description, the result's fields and the catalog's row. **CB14** each lookup by key in the new files goes through `TapestryNode`. `declare-shared.test.js` DS14, `enumerate.test.js` EN29, `list-misfits.test.js` and `mark-field.test.js` count 67 operations |

Not covered here: a live instance. The new reads (`SHOW CONSTRAINTS … YIELD … RETURN`, R0's read of nodes with no key in a read transaction, R8's class thread read) are run against a throwaway Neo4j 5.26 by hand; ADR 0057's section Measured says what that showed.
