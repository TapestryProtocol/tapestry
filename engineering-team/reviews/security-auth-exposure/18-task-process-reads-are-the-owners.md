# Review: story 18, the task reads that answer process command lines are the owner's side's

**Verdict:** PASS WITH FIXES (2026-12-10). The change is right; the fixes were wording.

## What was checked

- **Closure.** Each handler is registered once (`src/api/index.js`), and nothing in `bin/control-panel.js` or a static mount serves the same data. `resolveRouteAccess` gives `owner` for HEAD, a trailing slash, a double slash, mixed case, other methods and encoded spellings; an unmatched spelling fails closed.
- **Pages.** The owner's pages fetch same-origin, so the session cookie goes with the request and they work for the owner. `task-watchdog-dashboard.html` is linked from the visitor navigation: a visitor now sees its orphaned-processes panel fail to load while the other panels load. Accepted.
- **Tests.** The new suite and the four route-table suites pass (6, 9, 13, 6, 14). 23 mutations, 21 caught, among them reverting either entry, signed-in or owner-only access, the wrong kind, a trailing-slash key, deleted entries, P6's routes, the fixture re-adding a read, and changes to the middleware's branches. Two survived: removing the suite's registry line (no suite checks the registry for any suite) and a resolver change that lets the weakest match win (outside this story).
- **The gate.** `node test/test.js`: 10355 passed, 3 failed, all three in `router-stream-limit-on-connect`, which fails on macOS on unchanged code (it needs GNU sed). `node test/operations.test.js`: 2400 passed, 0 failed.

## Fixes

1. The story's background said "keys of the people a job is about"; it now says public keys.
2. A sentence describing what a request starts when the state file is missing was cut; story 14 decides that behaviour.
3. The registry comment used a dash where its neighbours' style allows a colon.
4. The handler's stale "TODO: Add owner authentication check" now says the route table gives it `OWNER_READ`.

## For story 14 or later

Other public reads worth a look, none found answering command lines: one reads the Neo4j JVM's command line and answers only parsed values but logs the arguments; a public read answers the service log; two task reads answer stored event metadata. Recorded in story 14's audit.
