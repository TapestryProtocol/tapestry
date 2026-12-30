# Test Plan: Story 16, A waiting step has an off button

**Story:** `engineering-team/stories/tapestry-explorer-finish/16-a-waiting-step-has-an-off-button.md`
**ADR:** none
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

| Criterion | Test | Before the change |
|---|---|---|
| Kilim's fill, words and edge | S9 in `test/tapestry-explorer-setup.test.js`; KM11 in `test/tapestry-explorer-kilim.test.js` for the words at 4.5:1 and a fill that is not the ground's | both fail: no such rule |
| Linen's weight, and the rest as it was | S9 | fails: no weight is set |
| Disabled, with its reason under the name | S9 | holds before and after |
| Every other control that is off | KM11 | holds before and after |

## Changed tests
- KM11 asks one shared look of every boxed control that is off, with a fill or an edge at 3:1. It now leaves out this one rule by name and checks it apart.
- KM2's list of selectors that only Kilim has gains this one, with its reason.

## Not covered
- The size of the button, and how it looks, in a browser.

## How to run

```
node test/tapestry-explorer-setup.test.js
node test/tapestry-explorer-kilim.test.js
```
