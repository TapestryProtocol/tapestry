# Story 125: the legacy routes that write the concept graph, run code or sign, owner-only

**Status:** In progress
**Created:** 2026-12-11
**Type:** Feature

## Background

Story 124 made three lifecycle operations owner-only and put the guard on `import nostr` and `export nostr`. The routes under `/api` were left open (ADR 0124 Out of scope): the route table gives 134 actions to the owner, admins and direct-local callers, and none goes through the operations, so the guard holds none of them. `POST /api/neo4j/query`, public for reads, lets an admin write Cypher. The owner chose which routes become owner-only, and ADR 0125 records the choice.

## User-facing description

As the owner, I want an agent's admin key to write the concept graph only through the operations, where the guard holds it, and never to run code, control services, sign, wipe or read customers' keys through the legacy routes, so that the guard has no way around it.

## Acceptance criteria

- [x] **AC1: The concept-graph routes are owner-only.** The 51 entries of ADR 0125 Decision 1 are `owner-only` in `ROUTE_ACCESS`. An admin gets 403 "Only the owner can do this." and the handler never runs. The owner's session and a direct-local caller reach the handler.
- [x] **AC2: Write Cypher is the owner's and a local caller's.** On `POST /api/neo4j/query`, an admin's write gets 403 and nothing runs. The owner's session and a direct-local caller write as today. A read answers every caller as today, an admin's included.
- [x] **AC3: The other routes the owner named are owner-only.** The 21 entries of ADR 0125 Decision 3 are `owner-only`. An admin gets 403 and the handler never runs; the owner's session and a direct-local caller reach it, except `USE /admin/queues`, whose own guard still refuses a direct-local caller.
- [x] **AC4: Nothing else moves.** Every other entry in `ROUTE_ACCESS` keeps its access and kind. The table has the same keys as before.
- [x] **AC5: The firmware install still installs.** Its in-process bridge calls the `/api/normalize/` routes as a direct-local caller and passes the central check.
- [x] **AC6: The words.** An operation's description or refusal that sends its caller to one of these routes says that only the owner can call it.

## Approach

ADR 0125 Decisions 1 to 4. The table's entries change from `OWNER_ACTION` to `OWNER_ONLY_ACTION`. `auth.js` exports the owner's-session check its `owner-only` branch makes, and `queryPost` uses it for a write.

## Out of scope

ADR 0125 Out of scope.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0125-legacy-routes-owner-only.md`
- ADR 0124: `engineering-team/decisions/graph-operations-first-slice/0124-writes-outside-the-write-path.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.test-plan.md`
- Tests: `test/legacy-routes-owner-only.test.js` (LR1 to LR13), with the snapshot `test/fixtures/legacy-routes-owner-only/route-table-before.json`
