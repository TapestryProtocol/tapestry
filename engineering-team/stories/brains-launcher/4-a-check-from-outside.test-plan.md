# Test Plan: Story 4: A check from outside says whether a brain is private

**Story:** `engineering-team/stories/brains-launcher/4-a-check-from-outside.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | with one address, every named door is asked once and has a line | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | each line says closed, open or unknown, and a timeout or server error is unknown | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | any other answer is unknown, fails the check, and is named with its address and status | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | the exit code and the last line agree, for both expected modes | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | no ready brain at the address gives its own code | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-4 | a brain whose health check or sign-in page is shut fails the check | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | as the owner every door answers | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | the owner's session is refused with a foreign `Origin`, with a cross-site `Sec-Fetch-Site`, and with both | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | the owner's mode with no session gives the code of a check that couldn't start | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | the session is in no output, also after an error | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-6 | it leaves nothing stored on the brain, follows no redirect and asks no other host | `deploy/launcher/test/read-access-script.test.js` | integration |

## Edge cases

- A brain where one door only is open. The check names it and fails.
- An address with a path or a trailing slash.

## Test infrastructure

- A small web server in the test plays the brain, once closed, once open, once broken.

## How to run

```
node deploy/launcher/test/read-access-script.test.js
npm --prefix deploy/launcher test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
