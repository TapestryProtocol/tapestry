# Test Plan: Story 15, Set up in plain words

**Story:** `engineering-team/stories/tapestry-explorer-finish/15-set-up-in-plain-words.md`
**ADR:** none
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

All in `test/tapestry-explorer-setup.test.js`.

| Criterion | Test | Before the change |
|---|---|---|
| The line under Firmware, and its name | J1-f | fails: the old line |
| The last phase of an install | J1-f for the words; S3 for the page and the progress bar's text | both fail: "Preparing each node…" |
| No count on a finished row | J1-l for two steps and a pack, with 1 node and with 1,234,567; J1-a, J1-b, J1-d and J1-h where an install ended in an error or without an answer | all fail: the count shows |
| Both pieces in | J1-i, a pack offered, a pack installing and no pack offered; S2 for its place on the page | all fail: the old line |
| Every other word | J1-f for the other words it lists | the listed words hold before and after |

## Changed tests
- `test/fiber/setup.ui.e2e.js` waited for a count of nodes to know a step was in. It waits for "Installed" now. It needs a running instance and was not run for this change.

## Not covered
- A running instance.

## How to run

```
node test/tapestry-explorer-setup.test.js
```
