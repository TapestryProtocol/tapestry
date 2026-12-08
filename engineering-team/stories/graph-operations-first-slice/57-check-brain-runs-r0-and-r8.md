# Story 57: `rules check-brain` runs the firmware's rules, R0 and R8 first

**Status:** In progress
**Created:** 2026-12-08
**Type:** Feature

## Background

On 7 December 2026 the team replaced the old rulebook's 12 entries with the firmware's rules, R0 to R11, and kept three of the old entries beside them: `tapestry-link-names-a-node`, `enumerated-value-allowed` and `word-types-hold-concept-keys`. Nothing checks the new rules yet.

`rules check` is tied to the old rulebook. It picks its rules with `loadRules()`, numbers them from the firmware's twelve graph-rule element files, and names what it didn't run from the same files (`_rules.js`: `rulesNamed`, `inOrder`, `coverageOf`). Three things read the old rule folder, `src/operations/rules/`: its loader, the firmware's graph-rule items (`src/firmware/graph-rules.js`, which wants an entry in `docs/GRAPH_RULES.md` for each file) and `lifecycle seed-firmware` (`SEED_RULES`). A scan added to that folder would join the old rulebook, its guards and every install.

## User-facing description

As an agent or the owner, I want to check the graph against the firmware's rules, and see which of them the check could not run yet, so that I know what holds and what is still unchecked.

## Acceptance criteria

- [ ] **AC1 — The list.** `src/operations/brain-rules/index.js` holds 15 rules in a fixed order: R0 to R11, then the three kept entries. Each has an id (`graph-rule/R0` … `graph-rule/word-types-hold-concept-keys`), a lower-case name (`r0` … `r11`, or the kept entry's name), the rule as the firmware states it, a rule the walk can run or none, and `canRun(read, scope)`.
- [ ] **AC2 — The command.** `rules check-brain` takes `scope`, `rules?`, `limit?` and `cursor?`, and pages its findings as `rules check` does, with its own cursor. Its answer has `rules` (the names run), `judged`, `found`, `notJudged`, `notRun`, `complete`, `violations`, `stopped` and `cursor`.
- [ ] **AC3 — What didn't run.** `notRun` names each of the 15 it didn't run, in the list's order, as `{ id, name, why }`. `why` is `not-built`, `cannot-run: <reason>` or `not-asked`. A rule not built says `not-built` whether or not it was named. `complete` is true only on the last page of a check that ran all 15 and counted nothing in `notJudged`, so it is false in this story.
- [ ] **AC4 — R0.** Over the whole graph, R0 reports a missing uniqueness rule on `TapestryNode.tapestryKey` (`no-key-rule`), each node whose `tapestryKey` is missing, empty or `'{}'` (`no-key`, named by its Neo4j element id) and a graph with no node (`no-node`). A uniqueness rule of another name that holds the keys passes.
- [ ] **AC5 — R8.** Over the whole graph, R8 reports one finding when no element of a set on the class thread of this instance's relationship type concept declares `IS_A_SUPERSET_OF`: `no-concept` when that concept isn't in the graph, `not-an-instance` otherwise. With no assistant key it can't run, and `notRun` says so.
- [ ] **AC6 — Scope.** R0 and R8 judge the whole graph. Over a concept or a node, each is in `notRun` as `cannot-run`.
- [ ] **AC7 — Refusals.** A name in `rules` that is none of the 15 is refused `unknown-rule`, naming them. A cursor made for another call is refused `invalid-cursor`.
- [ ] **AC8 — The old rulebook stands.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes. `loadRules()`, the firmware's graph-rule items and the install's list don't see the new folder. `rules check` answers as before.
- [ ] **AC9 — It reaches agents.** The declaration, its description and the catalog's row say all of this. The catalog counts 67 operations.

## Out of scope

- Scans for R1 to R7, R9 to R11 and the three kept entries. Later stories build them in this folder.
- Any repair. `rules repair` doesn't know these rules.
- Pointing `rules check` at the new list. That waits for the old rulebook's removal.
- A node that has a key and lacks the label `TapestryNode`. R0 here reads the key alone.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0057-check-brain-runs-r0-and-r8.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.test-plan.md`
