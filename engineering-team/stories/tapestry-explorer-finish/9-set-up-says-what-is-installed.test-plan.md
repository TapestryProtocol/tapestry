# Test Plan: Story 9, Set up says what is installed

**Story:** `engineering-team/stories/tapestry-explorer-finish/9-set-up-says-what-is-installed.md`
**ADR:** none
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

All in `test/tapestry-explorer-setup.test.js`.

| Criterion | Test | Before the change |
|---|---|---|
| Both pieces in | J1-i, a pack offered and no pack offered; J1-f for the sentence | fails: "ready to use" |
| A pack installing | J1-i, a pack installing | fails: "ready to use" |
| No pack offered | J1-j, before the two pieces are in and after | both fail: the card shows |
| A pack with no words | J1-k | fails: nothing under its name |
| The Dogs pack | J1-k | its description shows before and after |

## Not covered
- A running instance.

## How to run

```
node test/tapestry-explorer-setup.test.js
```
