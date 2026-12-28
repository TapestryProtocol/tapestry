# Test Plan: Story 6: The edge asks before the database's root address

**Story:** `engineering-team/stories/brains-launcher/6-the-edge-asks-before-the-root-address.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | 204 lets the WebSocket through; any other answer gives 401, and the stand-in database records no request | `test/read-access-doors.test.js` | integration |
| AC-1 | the root address's matcher and its checked route are the expected blocks, token for token | `test/read-access-doors.test.js` | unit |
| AC-1 | every upstream in the edge's file is on the list, and the database's port is only behind the check | `test/read-access-doors.test.js` | unit |
| AC-2 | no answer from the brain keeps it shut | `test/read-access-doors.test.js` | integration |
| AC-3 | the edge question carries the caller's own headers, unchanged | `test/read-access-doors.test.js` | integration |
| AC-4 | any other request goes to the web server, and the edge asks nothing | `test/read-access-doors.test.js` | integration |
| AC-4 | E3: Neo4j Browser reaches Bolt through Caddy, a websocket at the root of a brain and nothing else | `test/brains-launcher-repo.test.js` | unit |
| AC-5 | two brains behind one edge are each asked their own question | `test/read-access-doors.test.js` | integration |
| AC-5 | the file names no brain and reads no read-access setting | `test/read-access-doors.test.js` | unit |
| AC-6 | a fetched file that Caddy refuses stops the update before the checkout moves | `test/brains-roll-script.test.js` | integration |
| AC-6 | a fetched commit without the file stops the update before the checkout moves | `test/brains-roll-script.test.js` | integration |
| AC-6 | a fetched file with no site in it stops the update before the checkout moves | `test/brains-roll-script.test.js` | integration |
| AC-6 | a file with no site in it is never given to the running Caddy | `test/brains-roll-script.test.js` | integration |
| AC-6 | the fetched file is validated before compose brings the edge up | `test/brains-roll-script.test.js` | integration |
| AC-6 | H3: the roll script takes the lock, brings the checkout and the timer up to date, then the edge, then rolls and prunes | `test/brains-roll-script.test.js` | integration |
| AC-6 | H4: the roll script stops at the first failure, and a roll that stops leaves the old images for a retry | `test/brains-roll-script.test.js` | integration |
| AC-6 | a failed validation or a failed reload after the roll fails the run and never restarts the edge | `test/brains-roll-script.test.js` | integration |
| AC-6 | an edge that serves nothing after a reload that worked fails the run | `test/brains-roll-script.test.js` | integration |
| AC-6 | a night with the same file reloads it and restarts nothing | `test/brains-roll-script.test.js` | integration |
| AC-6 | an edge that is not running is started by the update, and checked after it | `test/brains-roll-script.test.js` | integration |
| AC-6 | the script holds no command that stops the edge | `test/brains-roll-script.test.js` | unit |

## Edge cases

- Two brains, one private and one public, behind one edge. Each is asked its own question.
- The edge is not running when an update starts. The update starts it, then checks and loads the file.

## Test infrastructure

- Caddy, when it is installed; otherwise the integration tests are skipped, and the run says so. The checks on the file's text always run.
- The roll script runs whole against stand-ins for every command it calls. A real reload of a real Caddy, and what it does to an
  open WebSocket, is checked by hand on loopback.
- `deploy/launcher/test/integration.sh` runs by hand against real Docker. It holds no session, so it checks the refusals only.

## How to run

```
node test/read-access-doors.test.js
node test/brains-roll-script.test.js
node -e "require('./test/brains-launcher-repo.test.js').run().then((r) => process.exit(r.fail ? 1 : 0))"
npm --prefix deploy/launcher test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
