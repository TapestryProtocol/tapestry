# Test Plan: Story 8, Set up says when it does not know whether an install ran

**Story:** `engineering-team/stories/tapestry-explorer-finish/8-set-up-says-when-it-does-not-know.md`
**ADR:** none
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

All in `test/tapestry-explorer-setup.test.js`, which draws the page over a stand-in for the server.

| Criterion | Test | Before the change |
|---|---|---|
| No readable answer, and no job; "Check again" only looks | J1-g, once for a 504 page and once for a request that threw | both fail: "Nothing was installed." |
| An earlier error stays with its own press | J1-g, a second press | fails: the first press's error shows |
| A refusal reads as before | J1-e | passes |
| A part in the graph reads "Installed" | J1-h | passes |
| An error beside "Installed" stays | J1-a, J1-b | passes |
| The state cannot be read after sending | J1-d | passes |

## Not covered
- A running instance, and a restart of the server during an install.

## How to run

```
node test/tapestry-explorer-setup.test.js
```
