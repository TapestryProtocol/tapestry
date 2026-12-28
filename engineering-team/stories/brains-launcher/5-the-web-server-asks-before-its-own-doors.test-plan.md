# Test Plan: Story 5: The web server asks before the doors it serves itself

**Story:** `engineering-team/stories/brains-launcher/5-the-web-server-asks-before-its-own-doors.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | each door asks before it opens, for WebSocket and plain HTTP | `test/read-access-doors.test.js` | integration |
| AC-1 | a refused caller gets 401, and the stand-in behind the door records no request | `test/read-access-doors.test.js` | integration |
| AC-1 | path variants and the internal check path cannot bypass a closed door | `test/read-access-doors.test.js` | integration |
| AC-1 | the question goes to the app's own port from an internal location, with no body and with time limits | `test/read-access-doors.test.js` | unit |
| AC-1 | the app in the same tree has the check route | `test/read-access-doors.test.js` | unit |
| AC-1 | the backend stand-in closes cleanly after an upgraded connection | `test/read-access-doors.test.js` | unit |
| AC-2 | the door stays shut when the app is down, slow, or answers 500 | `test/read-access-doors.test.js` | integration |
| AC-2 | a refusal that names a path is still a refusal, at every door | `test/read-access-doors.test.js` | integration |
| AC-2 | the check location ignores a redirect named in the app's answer | `test/read-access-doors.test.js` | unit |
| AC-3 | the question carries the caller's own headers, unchanged | `test/read-access-doors.test.js` | integration |
| AC-3 | every location that passes a request to the app adds the forwarding header | `test/read-access-doors.test.js` | unit |
| AC-4 | on a public brain each door answers, and an error from behind it is unchanged | `test/read-access-doors.test.js` | integration |
| AC-4 | a yes that names a path opens the door that was asked, not the one named | `test/read-access-doors.test.js` | integration |
| AC-5 | the file reads no read-access setting, and every path that goes past the app asks | `test/read-access-doors.test.js` | unit |
| AC-5 | no service publishes a port | `deploy/launcher/test/render.test.js` | unit |
| AC-6 | pulling a class thread works on a private brain | `test/read-access-doors.test.js` | integration |
| AC-6 | the template gives the brain's own jobs the app's port | `deploy/launcher/test/render.test.js` | unit |
| AC-6 | the runbook says what the search service can't do on a private brain | `test/brains-launcher-repo.test.js` | unit |

## Edge cases

- A path that differs in case or carries a query.
- A made-up path that goes past the app and does not ask fails the test for AC-5.
- An answer from the app that names another path.

## Test infrastructure

- The integration tests run nginx, when it is installed; otherwise skipped, and the run says so. The checks on the file's text always run.
- Stand-ins for the app, the relay and the database that record what reaches them.

## How to run

```
node test/read-access-doors.test.js
npm --prefix deploy/launcher test
npm test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
