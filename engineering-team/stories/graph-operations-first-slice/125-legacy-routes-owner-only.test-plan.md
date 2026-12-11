# Test Plan: Story 125, the legacy routes that write the concept graph, run code or sign, owner-only

**Story:** `engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0125-legacy-routes-owner-only.md`
**Date:** 2026-12-11

Stack-free. One new suite, `test/legacy-routes-owner-only.test.js`, registered in `test/registry.js`. It runs the real `authMiddleware` in front of marker handlers in a child process, through `test/helpers/accessHarness.js`, as the admin-action sweep does, with an owner, an admin and a direct-local caller. The write-Cypher cases run `queryPost` with the Bolt driver stubbed through the require cache, as `neo4j-query-public-reads.test.js` does.

## The routes

The suite names each route of ADR 0125 Decisions 1 and 3 as a literal, so a route that drops out of the list fails the suite. They are owner-only now, so naming them shows nothing still open.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | LR1 (each of the 51 is `owner-only` in the table), LR2 (an admin's call of each is 403 "Only the owner can do this.", the marker never runs), LR3 (the owner's session and a direct-local caller reach each) |
| AC2 | LR4 (an admin's write is 403, the driver's write is never called), LR5 (the owner's write and a direct-local write run), LR6 (an admin's read runs as today), LR7 (a visitor's write is refused as today) |
| AC3 | LR8 (each of the 21 is `owner-only`), LR9 (an admin is refused on each), LR10 (the owner's session reaches each; a direct-local caller reaches each but `USE /admin/queues`) |
| AC4 | LR11 (every key of the table before this change is still a key, and every entry outside the 72 has the access and kind it had: a snapshot fixture taken from staging) |
| AC5 | LR12 (a direct-local POST to an `/api/normalize/` route passes the central check) |
| AC6 | LR13 (no operation's description or refusal names one of the 72 routes without saying it is the owner's) |

The admin-action sweep suites (`admin-action-sweep*.test.js`) derive their routes from the table, so they cover the new entries with no change. Any test that called one of these routes as an admin and expected it to pass changes to the owner.
