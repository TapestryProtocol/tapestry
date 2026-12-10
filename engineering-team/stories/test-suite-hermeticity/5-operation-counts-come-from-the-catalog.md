# Story 5: The suites take the number of graph operations from the catalog's rows, so two branches that each add one can't merge into a wrong count

**Status:** Done
**Created:** 2026-12-09
**Type:** Refactor

## Background

`docs/GRAPH_OPERATIONS_CATALOG.md` lists every graph operation, built or planned, as a row in its sections 1 to 8. Its "At a glance" section states the total, "At a glance (68 operations)", and a count for each group, such as "Graph reads (11)" and "Graph writes (30)", followed by the names in that group.

Six suites pin those numbers as literals, each one to prove that its own story's operation was counted:

| Test | Its story's operation | What it pins |
|---|---|---|
| DS14, `test/operations/graph/declare-shared.test.js` | declare-shared, wire-to-shared, defer-sharing | the total (68) and graph writes (30) |
| EN29, `test/operations/graph/enumerate.test.js` | unenumerate | the total (68) |
| MF15, `test/operations/graph/mark-field.test.js` | mark-field, unmark-field, map-fields | the total (68) |
| LM23, `test/operations/graph/list-misfits.test.js` | list-misfits | the total (68) and graph reads (11) |
| CB15, `test/operations/rules/check-brain.test.js` | check-brain | the total (68) and the rules line, "Rules (4): list-rules, check, check-brain, repair." |
| AD40, `test/operations/graph/adopt.test.js` | adopt | the total (68) and graph writes (30) |

No other test under `test/` pins these counts (searched 2026-12-09).

**The bug the literals hide.** Two branches that each add an operation both change "At a glance (68 operations)" to 69, and each changes the six literals to 69. Git merges the two identical edits cleanly. The merged catalog then has 70 rows, says 69, and every suite still passes. The same holds for a group's count when the two branches add their names on different lines. The total has been raised by hand in every pinning suite four times since story `graph-operations-first-slice` #19 set it at 62; the comments in EN29 and MF15 carry that history.

**Why this is pressing now.** Planned Tapestry Explorer stories are to run on parallel branches, and several of them add operations. The first of them already adds a seventh literal (LC20, in a `graph list-concepts` suite not yet on staging).

**The catch.** "At a glance" counts rows, built and planned alike. Of the 68 rows, 20 name operations nothing registers yet: `orient`, `class-thread-path`, `copy-node`, `merge-nodes`, all six of §3 Raw, three imports, three exports, all of §7 Cache, and `lifecycle wipe`. So the right count can't come from the registered operations (51 declaration files today). It has to come from the catalog's own rows.

**What the check turned up.** Three registered operations have no row in the catalog: `lifecycle list-backups`, `download-backup` and `upload-backup` (ADR `graph-operations-foundation/0002`). See Open questions.

This story joins the `honest-test-gate` book's frame item "the known lying assertion patterns are gone from the suite; each replacement is shown to fail on a deliberately broken build before it is kept". OPEN.md row 143 fixed the same kind of pin, a route count, in another suite.

## User-facing description

As anyone merging a branch that adds a graph operation, I want the suites to fail when the catalog's stated counts don't match its rows, so that a merge that miscounts the operations goes red instead of green.

## Acceptance criteria

- [ ] **AC1 — No literal counts.** No test under `test/` states the catalog's total or a group's count as a number. Each of DS14, EN29, MF15, LM23, CB15 and AD40 takes the counts from the catalog itself.
- [ ] **AC2 — The stated counts match the rows.**
  - Given the catalog, the total in "At a glance (N operations)" equals the number of operation rows in sections 1 to 8.
  - Each group's count in "At a glance" equals the number of rows in that group's section, and the names it lists are exactly that section's operations.
  - When they differ, a suite fails and its message gives both numbers, or names the missing or extra operation.
- [ ] **AC3 — The merge is caught.** Given a copy of the catalog as the two branches above would merge it (two new rows, the total raised by one), the check fails. Each replaced assertion is also shown to fail on a broken copy (its operation's row removed, or its name dropped from "At a glance") before it is kept.
- [ ] **AC4 — Every registered operation has a row.** Given each operation the loader registers from `src/operations/catalog/<group>/`, the catalog has a row for it in its group's section. When one has none, a suite fails, naming its group and name. Planned rows with no registered operation still count, and no check compares the number registered with the stated total.
- [ ] **AC5 — Each suite keeps its own purpose.** Each of the six still fails if its own operations lose their rows, or drop out of their line in "At a glance". CB15 still requires check-brain in the rules line.

## Concepts touched

None. This changes tests, and adds three rows to the catalog (Open questions, 1). No concept in the concept graph is affected.

## Out of scope

- The other literals in these suites, such as page sizes and rule counts.
- The Explorer branch's LC20. That branch converts it when it next merges staging.
- Any change to the loader, the routes or `/docs`.
- Whether the catalog should list planned operations at all.

## Open questions

None open.

1. **The three backup-file operations with no row** (resolved 2026-12-09, at the planning gate: option (a)). `list-backups`, `download-backup` and `upload-backup` are registered and documented in their ADR, but the catalog had no row for them. The owner chose to add the three rows to §8 Lifecycle, which makes "Lifecycle (9)" and "At a glance (71 operations)". The alternative, naming them as exceptions in the check, was turned down because it puts a hand-kept list back into the tests.

## Linked artifacts
- ADR: `engineering-team/decisions/test-suite-hermeticity/0003-operation-counts-come-from-the-catalog.md`
- Test plan: `engineering-team/stories/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.test-plan.md` (written under the ADR template's test-change carve-out, ADR 0003 Context)
- Review: `engineering-team/reviews/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.md`

Link by path only. Never record verdicts or round history in this file (bare `KICK_BACK`/`CHANGES_REQUESTED` tokens in gate/round context trip harness-lint L14; backticked mentions are exempt). Outcomes live in the review file and, in Direction mode, the run journal. (ADR harness-gate-integrity/0002.)
