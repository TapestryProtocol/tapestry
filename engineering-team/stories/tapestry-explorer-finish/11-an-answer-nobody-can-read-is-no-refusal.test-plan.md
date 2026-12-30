# Test Plan: Story 11, An answer nobody can read is no refusal

**Story:** `engineering-team/stories/tapestry-explorer-finish/11-an-answer-nobody-can-read-is-no-refusal.md`
**ADR:** `engineering-team/decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md`, Amendment 3
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

| Criterion | Test | Before the change |
|---|---|---|
| An unreadable body, a 2xx that says nothing, a refusal, the gate | J2-h in `test/tapestry-explorer-unreached.test.js` | fails: "refused" for the first two |
| A success with an outcome the page does not know | J2-i in the same suite; one row each in CL25, CL31, CL40 and CL46 of `test/tapestry-explorer-change-lib.test.js` | each fails: "refused" |
| The panel on every form, with "Reload" | J2-c in the same suite | passes for the forms |
| The switch's panel stands alone | J2-c in the same suite; FL9 in `test/tapestry-explorer-firmware-safety-lib.test.js`; SG7 in `test/tapestry-explorer-firmware-safety-menu.test.js` | each fails: the switch still shows |
| Firmware's own items stay locked | FL6 in the lib suite | fails |
| A read gives the switch back | FL9b in the lib suite | fails |
| Nothing sends the change again | SG7, turning on | fails: the switch could be pressed |
| Focus on the panel's title | SG7, turning off | added with the change |

## Not covered
- A running instance behind a proxy.

## How to run

```
node test/tapestry-explorer-unreached.test.js
node test/tapestry-explorer-firmware-safety-lib.test.js
node test/tapestry-explorer-firmware-safety-menu.test.js
```
