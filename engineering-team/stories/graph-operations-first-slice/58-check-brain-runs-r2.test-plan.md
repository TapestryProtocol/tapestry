# Test Plan: Story 58 — `rules check-brain` runs R2

**Story:** `engineering-team/stories/graph-operations-first-slice/58-check-brain-runs-r2.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0058-check-brain-runs-r2.md`
**Date:** 2026-12-08

Stack-free, in story 57's suite, `test/operations/rules/check-brain.test.js`: the operation runs in this process through `callOperation`, with `src/operations/graph.js`'s read replaced by `test/helpers/cypherEngine.js` over a graph built in the test. The engine now runs `CALL db.relationshipTypes()` and a backtick written twice inside a quoted name. The toy graph declares each type its links have, `HAS_TAG` among them, so R2 finds nothing in it until a test adds a type or moves π. The toy cases restate the firmware engine's R2: each type on a triple that isn't an instance of ρ is a finding.

| Criterion | Tests |
|---|---|
| AC1 | **CB1** R0, R2 and R8 alone have a rule. **CB2** over the whole graph it runs those three and names the other 12 `not-built`. **CB11** with π missing, the whole check finds R0's eight, R2's one (`IS_A_SUPERSET_OF`) and R8's one, in that order, in one call, in pages of 2 and read by read |
| AC2 | **CB20** a clean graph: four types judged, nothing found. **CB25** six types whose names hold a backtick, a space, `:`, `+` and a letter outside ASCII come in the order of their encoded text, in one call, in pages of 1 and two at a time inside a call; each id parses |
| AC3 | **CB22** a type declared by an element 1, 3 and 12 sets below ρ's superset holds; 13 sets below, by an element of no set, by an element of another concept, and by an element whose json has no `relationshipType` are `not-declared` |
| AC4 | **CB21** three links of an undeclared type: one finding about `{ kind: type, key }`, with the count, ρ's concept and a link's ends by key in its message, no node, no fix, a way on; three links from three nodes name one or two; one link says `1 link has`. **CB24** ρ's concept missing, or its header without `ConceptHeader`: each type in use is `not-declared`, the message says the graph declares no type, and the way on is to install the firmware again. **CB28** a type the database lists with no link is judged, with no finding |
| AC5 | **CB23** links of each of the eleven types the software writes, and one more: twelve findings; each of the eleven names what writes it, the other names nothing; `TAGS` declared like any type holds |
| AC6 | **CB26** the declaring element's json held in the LMDB store, as an object or as text: the type holds; beside it a tag that isn't json, whose reference the store throws on, is not read; a store that throws, or has no entry for the declaring element, leaves the undeclared type unjudged, `json-unreadable`, and the four declared types judged. **CB17** a store with no entry for π's element leaves π unjudged |
| AC7 | **CB9** a concept's and a node's key as the scope: R2 is `cannot-run`, naming the whole graph. **CB16** its scan alone throws over a scope that isn't the graph. **CB27** no assistant key: R2 `cannot-run`, R0 and R8 run; no address for ρ: R2 and R8 `cannot-run`; behind `canRun`, R2's violations leave a type unjudged, `no-address` |
| AC8 | **CB6** to **CB8**, **CB17** to **CB19**: R8, now reading ρ through `_rho.js`, answers as before. **CB13** the old rulebook and the install's list are as they were. The rules suites (`firmware-element-sync.test.js`, `list-rules.test.js`, `check-not-run.test.js`, `rules-agent-through-cli.test.js`, `check.test.js`, `repair.test.js`) pass unchanged |
| AC9 | **CB15** the description names R2, `not-declared`, `db.relationshipTypes` and `TAGS`; the catalog's row names R2, ADR 0058 and `not-declared`. **CB14** the new files make no lookup by key outside `TapestryNode` |

Not covered here: a live instance. R2's reads (`CALL db.relationshipTypes()`, the count and examples of one type in backticks) and a fresh firmware install's answer are run against a throwaway Neo4j 5.26 by hand; ADR 0058's section Measured says what that showed.
