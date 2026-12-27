# Test Plan: Story 6: The edge asks before the database's root address

**Story:** `engineering-team/stories/brains-launcher/6-the-edge-asks-before-the-root-address.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | 204 lets the WebSocket through; any other answer gives 401, and the stand-in database records no request | `test/read-access-doors.test.js` | integration |
| AC-2 | no answer from the brain keeps it shut | `test/read-access-doors.test.js` | integration |
| AC-3 | the question carries the caller's own headers, unchanged | `test/read-access-doors.test.js` | integration |
| AC-4 | any other request goes to the web server, and the edge asks nothing | `test/read-access-doors.test.js` | integration |
| AC-4 | E3: Neo4j Browser reaches Bolt through Caddy, a websocket at the root of a brain and nothing else | `test/brains-launcher-repo.test.js` | unit |
| AC-5 | two brains behind one edge are each asked their own question | `test/read-access-doors.test.js` | integration |
| AC-5 | the file names no brain and reads no read-access setting | `test/read-access-doors.test.js` | unit |
| AC-6 | a changed and valid file restarts the edge after an update that succeeded | `test/brains-launcher-repo.test.js` | integration |
| AC-6 | an unchanged file, a file that is not valid, and an update that failed cause no restart | `test/brains-launcher-repo.test.js` | integration |

## Edge cases

- Two brains, one private and one public, behind one edge. Each is asked its own question.

## Test infrastructure

- Caddy, when it is installed; otherwise the integration tests are skipped, and the run says so. The checks on the file's text always run.

## How to run

```
node test/read-access-doors.test.js
node test/brains-launcher-repo.test.js
npm --prefix deploy/launcher test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
