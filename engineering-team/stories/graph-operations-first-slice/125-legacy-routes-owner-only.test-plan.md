# Test Plan: Story 125, the legacy routes that write the concept graph, run code or sign, owner-only

**Story:** `engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0125-legacy-routes-owner-only.md`
**Date:** 2026-12-11

Stack-free. One new suite, `test/legacy-routes-owner-only.test.js`, registered in `test/registry.js`. It runs the real `authMiddleware` in front of marker handlers in a child process, through `test/helpers/accessHarness.js`, as the admin-action sweep does, with an owner, an admin and a direct-local caller. The write-Cypher cases run `queryPost` with the Bolt driver stubbed through the require cache, as `neo4j-query-public-reads.test.js` does.

## The routes

The suite names each route of ADR 0125 Decisions 1 and 3, and the two reads of Amendment 2, as a literal, so a route that drops out of the list fails the suite. They are owner-only now, so naming them shows nothing still open. "The 74" below is those 72, the backup download and a customer's relay keys.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | LR1 (each of the 51 is `owner-only` in the table), LR2 (an admin's call of each is 403 "Only the owner can do this.", the marker never runs), LR3 (the owner's session and a direct-local caller reach each) |
| AC2 | LR4 (an admin's write is 403, the driver's write is never called), LR5 (the owner's write and a direct-local write run), LR7 (a visitor's write is refused as today), LR19 (a session with the owner's pubkey that isn't authenticated is not the owner's: its write is 403, and `isOwnerSession` answers false) |
| AC3 | LR8 (each of the 21 is `owner-only`), LR9 (an admin is refused on each), LR10 (the owner's session reaches each; a direct-local caller reaches each but `USE /admin/queues`) |
| AC4 | LR11 (every key of the table before this change is still a key, and every entry outside the 74 has the access and kind it had: a snapshot fixture taken from staging) |
| AC5 | LR12 (a direct-local POST to an `/api/normalize/` route passes the central check) |
| AC6 | LR13 (no operation's description or refusal names one of the 74 routes in a sentence that doesn't say "only the owner", or that names an admin or the owner's side, but for a rule's own words), LR20 (each of the 74 the API description describes names no admin as a caller, and its 403 is `NotOwner` or says "Signed in, but not the owner") |
| AC7 | LR14 (`GET /api/backups/download` and `GET /api/get-customer-relay-keys` are owner-only reads in the table; `GET /api/backups` stays `owner`), LR15 (an admin's call of either is 403 "Only the owner can do this." and the marker never runs; the owner's session and a direct-local caller reach it) |
| AC8 | LR6 (an admin's plain read is planned and runs; an admin's `apoc.load.json` and `LOAD CSV` are 403 and nothing runs), LR16 (the owner's session and a direct-local caller read without the plan check, a procedure call included), LR22 (the route's API description documents params as an object, and its 403) |
| AC9 | LR17 (a cypher that is an array, an object, a number or true is refused with 400 and reaches no driver call, for a visitor and for the owner; a body with no cypher gets 400 as before), LR18 (params that is a string, an array, a number, `0`, `false` or `''` is refused with 400; absent, null or an object, it is read as before), LR21 (the route's API description says an admin's read is planned, and its 400 names a cypher that isn't a string and params that isn't an object) |

The admin-action sweep suites (`admin-action-sweep*.test.js`) derive their routes from the table, so they cover the new entries with no change. Any test that called one of these routes as an admin and expected it to pass changes to the owner.
